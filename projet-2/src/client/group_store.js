'use strict';

function sameFact(a, b) {
  if (a.predicate !== b.predicate || a.terms.length !== b.terms.length) {
    return false;
  }
  return a.terms.every((t, i) => t === b.terms[i]);
}

function addFactUnique(facts, predicate, terms) {
  const candidate = { predicate, terms };
  if (facts.some(f => sameFact(f, candidate))) {
    return facts;
  }
  return [...facts, candidate];
}

function removeFacts(facts, predicate, matchTerms) {
  return facts.filter(f => !(f.predicate === predicate && matchTerms(f.terms)));
}

// Remplace ou initialise la copie locale d'un groupe à partir d'un instantané facts-ok.
function applySnapshot(groups, msg) {
  const seen = [];
  for (const fact of msg.facts || []) {
    if (!seen.some(f => sameFact(f, fact))) {
      seen.push({ predicate: fact.predicate, terms: [...fact.terms] });
    }
  }
  groups.set(msg.group, {
    revision: msg.revision,
    policy: msg.policy,
    synced: true,
    facts: seen,
  });
}

// Contrôle l'ordre, les doublons et l'empreinte de politique d'un événement reçu.
function checkEventOrder(groupState, event, expectedPolicy) {
  if (!groupState) {
    return { status: 'no-snapshot', reason: 'Aucun instantané reçu pour ce groupe.' };
  }
  if (!groupState.synced) {
    return { status: 'unsynced', reason: 'Copie du groupe suspendue ; resynchronisation requise.' };
  }
  if (expectedPolicy && (event.policy !== expectedPolicy || groupState.policy !== expectedPolicy)) {
    groupState.synced = false;
    return { status: 'policy-mismatch', reason: 'Empreinte de politique différente de la copie locale.' };
  }
  if (typeof event.revision !== 'number' || event.revision <= groupState.revision) {
    return { status: 'duplicate', reason: 'Événement déjà appliqué ou obsolète.' };
  }
  if (event.revision > groupState.revision + 1) {
    groupState.synced = false;
    return { status: 'revision-gap', reason: 'Révision manquante détectée ; copie suspendue.' };
  }
  return { status: 'ok' };
}

// Applique une transition validée sur la liste des faits d'un groupe.
function applyTransition(facts, event) {
  const g = event.group;
  let next = facts.map(f => ({ predicate: f.predicate, terms: [...f.terms] }));

  switch (event.type) {
    case 'muted':
      next = addFactUnique(next, 'muted', [g, event.dest]);
      return { ok: true, facts: next };

    case 'unmuted':
      next = removeFacts(next, 'muted', ([grp, usr]) => grp === g && usr === event.dest);
      return { ok: true, facts: next };

    case 'joined': {
      next = addFactUnique(next, 'member', [g, event.by]);
      next = removeFacts(next, 'invited', ([grp, usr]) => grp === g && usr === event.by);
      const hasRole = next.some(f => f.predicate === 'role' && f.terms[0] === g && f.terms[1] === event.by);
      if (!hasRole) {
        next = addFactUnique(next, 'role', [g, event.by, 'member']);
      }
      return { ok: true, facts: next };
    }

    case 'left':
      next = removeFacts(next, 'member', ([grp, usr]) => grp === g && usr === event.by);
      next = removeFacts(next, 'role', ([grp, usr]) => grp === g && usr === event.by);
      next = removeFacts(next, 'muted', ([grp, usr]) => grp === g && usr === event.by);
      return { ok: true, facts: next };

    case 'kicked':
      next = removeFacts(next, 'member', ([grp, usr]) => grp === g && usr === event.dest);
      next = removeFacts(next, 'role', ([grp, usr]) => grp === g && usr === event.dest);
      next = removeFacts(next, 'muted', ([grp, usr]) => grp === g && usr === event.dest);
      return { ok: true, facts: next };

    case 'invited':
      next = addFactUnique(next, 'invited', [g, event.dest]);
      return { ok: true, facts: next };

    case 'banned':
      next = addFactUnique(next, 'banned', [g, event.dest]);
      next = removeFacts(next, 'member', ([grp, usr]) => grp === g && usr === event.dest);
      next = removeFacts(next, 'role', ([grp, usr]) => grp === g && usr === event.dest);
      next = removeFacts(next, 'muted', ([grp, usr]) => grp === g && usr === event.dest);
      next = removeFacts(next, 'invited', ([grp, usr]) => grp === g && usr === event.dest);
      return { ok: true, facts: next };

    case 'unbanned':
      next = removeFacts(next, 'banned', ([grp, usr]) => grp === g && usr === event.dest);
      return { ok: true, facts: next };

    case 'promoted':
      next = removeFacts(next, 'role', ([grp, usr]) => grp === g && usr === event.dest);
      next = addFactUnique(next, 'role', [g, event.dest, 'admin']);
      return { ok: true, facts: next };

    case 'demoted':
      next = removeFacts(next, 'role', ([grp, usr]) => grp === g && usr === event.dest);
      next = addFactUnique(next, 'role', [g, event.dest, 'member']);
      return { ok: true, facts: next };

    case 'setting':
      next = removeFacts(next, 'setting', ([grp, k]) => grp === g && k === event.key);
      next = addFactUnique(next, 'setting', [g, event.key, event.value]);
      return { ok: true, facts: next };

    default:
      return { ok: false, code: 'unknown-event-type' };
  }
}

module.exports = {
  applySnapshot,
  checkEventOrder,
  applyTransition,
};
