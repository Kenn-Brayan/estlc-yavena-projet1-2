'use strict';
const { verifyAndLoadPolicy } = require('./verify_policy');
const { applySnapshot, checkEventOrder, applyTransition } = require('./group_store');
const { reasonsFor } = require('./reasons');

const EVENT_TO_ACTION = {
  muted: 'mute',
  unmuted: 'unmute',
  kicked: 'kick',
  joined: 'join',
  left: 'leave',
  invited: 'invite',
  banned: 'ban',
  unbanned: 'unban',
  promoted: 'promote',
  demoted: 'demote',
  setting: 'set',
};

// Actions qui exigent des données privées connues uniquement du serveur.
const PRIVATE_ONLY_ACTIONS = new Set(['deliver', 'block', 'unblock']);

function filterFactsForDomain(facts, domain) {
  if (!domain || !Array.isArray(domain.predicates)) return [];
  const allowedPredicates = new Map(
    domain.predicates
      .filter(([, , kind]) => kind === 'edb')
      .map(([name, arity]) => [name, arity])
  );
  return facts.filter(f => allowedPredicates.get(f.predicate) === f.terms.length);
}

function buildEventRequest(event, action) {
  if (event.type === 'joined' || event.type === 'left' || event.type === 'setting') {
    return { user: event.by, action, group: event.group, dest: '-' };
  }
  return { user: event.by, action, group: event.group, dest: event.dest ?? '-' };
}

function createClientState() {
  const state = {
    user: null,
    announced: null,
    policy: null,
    domain: null,
    groups: new Map(),
    logs: [],
  };

  function closePolicy() {
    if (state.policy) {
      state.policy.close();
      state.policy = null;
      state.domain = null;
    }
  }

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') {
      return { ok: false, status: 'invalid-message', message: 'Message invalide.' };
    }

    if (msg.action === 'server-hello') {
      state.user = msg.sender ?? null;
      state.announced = msg.policy ?? null;
      if (state.policy && (!state.announced || state.policy.fingerprint !== state.announced.fingerprint)) {
        closePolicy();
      }
      return { ok: true, status: 'welcomed', user: state.user, policy: state.announced };
    }

    if (msg.action === 'policy-ok') {
      const check = await verifyAndLoadPolicy(state.announced, msg);
      if (!check.ok) {
        closePolicy();
        state.logs.push({ level: 'error', code: check.code, message: check.message });
        return { ok: false, status: 'policy-rejected', code: check.code, message: check.message };
      }
      closePolicy();
      state.policy = check.policy;
      state.domain = check.domain;
      return { ok: true, status: 'policy-loaded', id: state.policy.id, fingerprint: state.policy.fingerprint };
    }

    if (msg.action === 'facts-ok') {
      if (!state.policy) {
        return { ok: false, status: 'policy-unavailable', message: 'Politique non vérifiée ou indisponible.' };
      }
      if (msg.policy !== state.policy.fingerprint) {
        return { ok: false, status: 'policy-mismatch', message: 'Empreinte de l’instantané incompatible avec la politique.' };
      }
      applySnapshot(state.groups, msg);
      return { ok: true, status: 'snapshot-applied', group: msg.group, revision: msg.revision };
    }

    if (msg.action === 'facts-denied') {
      return { ok: false, status: 'facts-denied', code: msg.code ?? 'not-allowed', message: 'Consultation du groupe refusée.' };
    }

    if (msg.action === 'event') {
      if (!state.policy || !state.announced || state.policy.fingerprint !== state.announced.fingerprint) {
        return { ok: false, status: 'policy-unavailable', needResync: true, message: 'Vérification impossible : politique indisponible.' };
      }

      const groupState = state.groups.get(msg.group);
      const order = checkEventOrder(groupState, msg, state.policy.fingerprint);
      if (order.status === 'duplicate') {
        return { ok: true, status: 'duplicate', ignored: true, revision: groupState.revision };
      }
      if (order.status !== 'ok') {
        return { ok: false, status: order.status, needResync: true, message: order.reason };
      }

      const action = EVENT_TO_ACTION[msg.type];
      if (!action || !state.domain.atoms.includes(action)) {
        groupState.synced = false;
        return {
          ok: false,
          status: 'unknown-event-type',
          needResync: true,
          message: `Type d’événement inconnu (${msg.type}) ; resynchronisation nécessaire.`,
        };
      }

      const request = buildEventRequest(msg, action);
      const facts = filterFactsForDomain(groupState.facts, state.domain);
      // On évalue l'événement sur la copie ANTÉRIEURE au changement.
      const verdict = state.policy.decide(request, facts);

      if (!verdict.allowed) {
        const message = `Incohérence détectée sur l’événement #${msg.revision} (${msg.type} par ${msg.by} sur ${msg.dest ?? '-'}) : refusé par la politique locale.`;
        state.logs.push({ level: 'warn', code: 'inconsistent-event', message });
        return { ok: false, status: 'inconsistent', message, revision: groupState.revision };
      }

      const transition = applyTransition(groupState.facts, msg);
      if (!transition.ok) {
        groupState.synced = false;
        return { ok: false, status: transition.code, needResync: true, message: 'Transition non supportée.' };
      }

      groupState.facts = transition.facts;
      groupState.revision = msg.revision;
      return { ok: true, status: 'applied', revision: groupState.revision };
    }

    // Accusés simples retournés par le serveur interactif lors de commandes TCP
    if (msg.status) {
      return { ok: msg.status === 'ok' || msg.status === 'delivered', status: msg.status, raw: msg };
    }

    return { ok: false, status: 'unknown-message', message: 'Message non reconnu.' };
  }

  // Évalue une commande locale de type "why;action;groupe" ou "why;action;groupe;cible"
  // sans jamais envoyer de message sur le réseau.
  function why(commandLine) {
    const parts = String(commandLine).trim().split(';');
    if (parts[0] !== 'why' || parts.length < 3 || !parts[1] || !parts[2]) {
      return { available: false, allowed: false, output: 'Commande attendue : why;action;groupe[;cible]' };
    }

    const action = parts[1].trim();
    const group = parts[2].trim();
    const dest = (parts[3] ?? '-').trim() || '-';

    if (!state.user || !state.policy || !state.announced || state.policy.fingerprint !== state.announced.fingerprint) {
      return { available: false, allowed: false, output: 'Décision indisponible (politique non chargée ou non vérifiée).' };
    }

    if (PRIVATE_ONLY_ACTIONS.has(action) || !state.domain?.atoms?.includes(action)) {
      return { available: false, allowed: false, output: 'Décision indisponible (donnée privée absente ou action hors politique).' };
    }

    const groupState = state.groups.get(group);
    if (!groupState || !groupState.synced || groupState.policy !== state.policy.fingerprint) {
      return { available: false, allowed: false, output: 'Décision indisponible (copie du groupe absente ou désynchronisée).' };
    }

    const request = { user: state.user, action, group, dest };
    const facts = filterFactsForDomain(groupState.facts, state.domain);
    const verdict = state.policy.decide(request, facts);

    if (verdict.allowed) {
      return {
        available: true,
        allowed: true,
        revision: groupState.revision,
        output: `Autorisé (révision ${groupState.revision})`,
      };
    }

    const reasons = reasonsFor(request, verdict.obstacles, facts);
    const detail = reasons.map(r => r.message).join(' ');
    return {
      available: true,
      allowed: false,
      revision: groupState.revision,
      reasons,
      output: detail
        ? `Refusé (révision ${groupState.revision}) : ${detail}`
        : `Refusé (révision ${groupState.revision}).`,
    };
  }

  return {
    state,
    handleMessage,
    why,
    close: closePolicy,
  };
}

module.exports = { createClientState, filterFactsForDomain };
