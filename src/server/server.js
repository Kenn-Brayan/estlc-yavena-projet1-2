'use strict';
const { createServer } = require('node:net');
const { createInterface } = require('node:readline');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { Policy } = require('../common/policy/policy');
const { DOMAIN } = require('../common/policy/domain');
const { reasonsFor } = require('../common/policy/reasons');

const groups = new Map();

groups.set('atelier', {
  owner: 'alice',
members: new Set(['alice', 'bob', 'carol']),
roles: new Map([
  ['alice', 'owner'],
  ['bob', 'member'],
  ['carol', 'member'],
]),
  invited: new Set(),
  banned: new Set(),
  muted: new Set(['bob']),
  settings: {
    join: 'invite',
    send: 'all',
    invite: 'all',
  },
  messages: [],
  events: [],
});
const PARTICIPANTS = ['alice', 'bob', 'carol'];
const received = [];

// Blocages personnels : "bob>alice" veut dire "bob a bloqué alice"
const blocks = new Set();


function factsFor(groupName, groups) {
  const group = groups.get(groupName);

  if (!group) {
    return [];
  }

  const facts = [
    { predicate: 'group', terms: [groupName] },
  ];

  for (const user of group.members) {
    facts.push({ predicate: 'member', terms: [groupName, user] });

    const role = group.roles.get(user);

    if (role) {
      facts.push({
        predicate: 'role',
        terms: [groupName, user, role],
      });
    }
  }

  for (const user of group.invited) {
    facts.push({ predicate: 'invited', terms: [groupName, user] });
  }

  for (const user of group.banned) {
    facts.push({ predicate: 'banned', terms: [groupName, user] });
  }

  for (const user of group.muted) {
    facts.push({ predicate: 'muted', terms: [groupName, user] });
  }

  for (const [key, value] of Object.entries(group.settings)) {
    facts.push({
      predicate: 'setting',
      terms: [groupName, key, value],
    });
  }

  return facts;
}
const CHAMPS = {
  gbroadcast: ['sender', 'group', 'msg'],
  cgroupe: ['sender', 'group'],
  join: ['sender', 'group'],
  leave: ['sender', 'group'],
  members: ['sender', 'group'],
  msgs: ['sender', 'group'],
  states: ['sender', 'group'],
  invite: ['sender', 'group', 'dest'],
  kick: ['sender', 'group', 'dest', 'reason'],
  ban: ['sender', 'group', 'dest', 'reason'],
  unban: ['sender', 'group', 'dest'],
  promote: ['sender', 'group', 'dest'],
  demote: ['sender', 'group', 'dest'],
  mute: ['sender', 'group', 'dest'],
  unmute: ['sender', 'group', 'dest'],
  set: ['sender', 'group', 'key', 'value'],
  can: ['sender', 'group', 'what'],
  block: ['sender', 'dest'],
  unblock: ['sender', 'dest'],
  };

function dispatch(user, input, policy) {

  
  // Verification de la demande
  

  // Vérifier que la demande existe et que sender correspond à l'utilisateur connecté
  if (!input || input.sender !== user) {
    return { status: 'invalid-request' };
  }

  // Vérifier que l'action existe
  const champs = CHAMPS[input.action];

  if (!champs) {
    return { status: 'invalid-request' };
  }

  if (input.action === 'can') {
  const actionsAutorisees = Object.keys(CHAMPS).filter(
    action => action !== 'can'
  );

  if (!actionsAutorisees.includes(input.what)) {
    return { status: 'invalid-request' };
  }
}

  // Vérifier que tous les champs obligatoires sont présents

let champsAVerifier = champs;

if (input.action === 'can') {
  champsAVerifier = CHAMPS[input.what];
}

for (const nom of champsAVerifier) {
  if (
    typeof input[nom] !== 'string' ||
    !input[nom].trim()
  ) {
    return { status: 'invalid-request' };
  }
}

  if (input.action === 'block' || input.action === 'unblock') {
    if (!PARTICIPANTS.includes(input.dest)) {
      return { status: 'invalid-request' };
    }
  }

  if (input.action === 'set') {
    const valeursAutorisees = {
      join: ['open', 'invite'],
      send: ['all', 'admins'],
      invite: ['all', 'admins'],
    };

    if (!valeursAutorisees[input.key]?.includes(input.value)) {
      return { status: 'invalid-request' };
    }
  }


  
  // verification de l' autorisation de la demande
  

  // Construire la demande à transmettre au moteur Datalog
const request = {
  user: user,
  action: input.action === 'can' ? input.what : input.action,
  group: input.group ?? '-',
  dest: input.dest ?? '-'
};

// Récupérer les faits correspondant au groupe demandé
const facts = factsFor(input.group, groups);

// Pour un envoi, ajouter les blocages qui visent l'expéditeur
if (request.action === 'gbroadcast') {
  for (const b of blocks) {
    const [par, cible] = b.split('>');
    if (cible === user) {
      facts.push({ predicate: 'blocked', terms: [par, cible] });
    }
  }
}

// Récupérer uniquement les faits que l'utilisateur peut connaître
const visibleFacts = facts.filter(fact =>
  fact.predicate === 'muted' &&
  fact.terms[1] === user
);

// Demander au moteur Datalog si l'action est autorisée
const verdict = policy.decide(request, facts);

console.log({
  action: request.action,
  user: request.user,
  group: request.group,
  decision: verdict.allowed ? 'allowed' : 'denied',
  policy: policy.id,
  fingerprint: policy.fingerprint,
});


if (input.action === 'can') {
  return {
    status: 'ok',
    what: input.what,
    allowed: verdict.allowed,
    reasons: verdict.allowed
      ? []
      : reasonsFor(request, verdict.obstacles, visibleFacts)
  };
}

  // Si l'action est refusée, on arrête immédiatement
if (!verdict.allowed) {
  return {
    status: 'denied',
    code: 'not-allowed',
    policy: policy.fingerprint,
    reasons: reasonsFor(request, verdict.obstacles, visibleFacts)
  };
}


  
  // verification de l'execution

  // CRÉER UN GROUPE
if (input.action === 'cgroupe') {

  groups.set(input.group, {
    owner: user,
    members: new Set([user]),
    roles: new Map([[user, 'owner']]),
    invited: new Set(),
    banned: new Set(),
    muted: new Set(),
    messages: [],
    events: [],
    settings: {
  join: 'invite',
  send: 'all',
  invite: 'all',
},
  });

  return { status: 'ok' };
}

  // BLOQUER UN COMPTE (préférence privée, hors des groupes)
if (input.action === 'block') {
  blocks.add(`${user}>${input.dest}`);
  return { status: 'ok' };
}

// DÉBLOQUER UN COMPTE
if (input.action === 'unblock') {
  blocks.delete(`${user}>${input.dest}`);
  return { status: 'ok' };
}

  // Récupérer le groupe concerné
  const g = groups.get(input.group);
  if (!g) {
  return { status: 'invalid-request' };
}

  if (input.action === 'set') {
  g.settings[input.key] = input.value;

  g.events.push({
    type: 'setting',
    by: user,
    key: input.key,
    value: input.value,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}

  // PROMOUVOIR UN MEMBRE
if (input.action === 'promote') {

  g.roles.set(input.dest, 'admin');

  g.events.push({
    type: 'promoted',
    user: input.dest,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}

// RÉTROGRADER UN ADMINISTRATEUR
if (input.action === 'demote') {

  g.roles.set(input.dest, 'member');

  g.events.push({
    type: 'demoted',
    user: input.dest,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}

// METTRE UN MEMBRE EN SOURDINE
if (input.action === 'mute') {

  g.muted.add(input.dest);

  g.events.push({
    type: 'muted',
    user: input.dest,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}

// RETIRER LA SOURDINE
if (input.action === 'unmute') {

  g.muted.delete(input.dest);

  g.events.push({
    type: 'unmuted',
    user: input.dest,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}

  // ENVOYER UN MESSAGE À TOUS LES MEMBRES
  if (input.action === 'gbroadcast') {

    // Enregistrer le message dans le groupe
    g.messages.push({
      sender: user,
      msg: input.msg
    });

    // Enregistrer les destinataires du message
    received.push({
      sender: user,
      msg: input.msg,
      recipients: verdict.recipients,
      group: input.group
    });

    return { status: 'delivered' };
  }


  // REJOINDRE UN GROUPE
if (input.action === 'join') {

  g.members.add(user);
  g.roles.set(user, 'member');
  g.invited.delete(user);

  g.events.push({
    type: 'joined',
    user: user,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}

  // QUITTER UN GROUPE
if (input.action === 'leave') {

  g.members.delete(user);
  g.roles.delete(user);
  g.muted.delete(user);

  g.events.push({
    type: 'left',
    user: user,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}

  // CONSULTER LES MEMBRES
 if (input.action === 'members') {

  return {
    status: 'ok',
    members: [...g.members].map(user => ({
      name: user,
      role: g.roles.get(user)
    }))
  };
}


  // CONSULTER LES MESSAGES
  if (input.action === 'msgs') {

    return {
      status: 'ok',
      messages: g.messages
    };
  }


  // CONSULTER LES ÉVÉNEMENTS DU GROUPE
if (input.action === 'states') {

  return {
    status: 'ok',
    policy: {
      id: policy.id,
      fingerprint: policy.fingerprint,
    },
    events: g.events
  };
}

  // INVITER UN UTILISATEUR
  if (input.action === 'invite') {

    g.invited.add(input.dest);

    g.events.push({
      type: 'invited',
      user: input.dest,
      policy: policy.fingerprint
    });

    return { status: 'ok' };
  }


  // EXCLURE UN MEMBRE
if (input.action === 'kick') {

  g.members.delete(input.dest);
  g.roles.delete(input.dest);
  g.muted.delete(input.dest);

  g.events.push({
    type: 'kicked',
    user: input.dest,
    reason: input.reason,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}


  // BANNIR UN UTILISATEUR
if (input.action === 'ban') {

  g.banned.add(input.dest);
  g.members.delete(input.dest);
  g.invited.delete(input.dest);
  g.roles.delete(input.dest);
  g.muted.delete(input.dest);

  g.events.push({
    type: 'banned',
    user: input.dest,
    reason: input.reason,
    policy: policy.fingerprint
  });

  return { status: 'ok' };
}


  // ANNULER UN BANNISSEMENT
  if (input.action === 'unban') {

    g.banned.delete(input.dest);

    g.events.push({
      type: 'unbanned',
      user: input.dest,
      policy: policy.fingerprint
    });

    return { status: 'ok' };
  }


  // Action non reconnue
  return { status: 'invalid-request' };
}

async function main() {
  const source = await readFile(join(__dirname, '../common/policy/chat.dl'), 'utf8');
const policy = await Policy.load(DOMAIN, source);

console.log('POLICY ID:', policy.id);
console.log('POLICY FINGERPRINT:', policy.fingerprint);

const server = createServer(socket => {
    socket.on('error', () => socket.destroy());
    const lines = createInterface({ input: socket, crlfDelay: Infinity });
    const reply = value => socket.write(`${JSON.stringify(value)}\n`);
    let user;
    lines.on('line', line => {
      let input;
      try { input = JSON.parse(line); } catch { reply({ status: 'invalid-json' }); return; }
      if (!user) {
        // Le banc associe à la connexion un nom parmi les comptes fictifs.
        if (input?.action !== 'client-hello' || !PARTICIPANTS.includes(input.sender)) {
          reply({ status: 'invalid-request' });
          return;
        }
        user = input.sender;
        reply({
          sender: user,
          action: 'server-hello',
          msg: `Bienvenue ${user}`,
          policy: {
            id: policy.id,
            fingerprint: policy.fingerprint,
          },
        });
        return;
      }
      try { reply(dispatch(user, input, policy)); } catch {
        reply({ status: 'policy-error' });
      }
    });
  });
  server.on('close', () => policy.close());
  server.listen(Number(process.env.PORT ?? 7011), '127.0.0.1', () => {
    console.log(`Banc TCP local sur le port ${server.address().port}`);
  });
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
