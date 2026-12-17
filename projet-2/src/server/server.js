'use strict';
const { createServer } = require('node:net');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { Policy } = require('../common/policy/policy');
const { DOMAIN } = require('../common/policy/domain');
const { createLineParser } = require('../client/framing');

const PARTICIPANTS = ['alice', 'bob', 'carol', 'dave'];

const CHAMPS = {
  policy: ['sender'],
  facts: ['sender', 'group'],
  join: ['sender', 'group'],
  gbroadcast: ['sender', 'group', 'msg'],
  mute: ['sender', 'group', 'dest'],
  unmute: ['sender', 'group', 'dest'],
  kick: ['sender', 'group', 'dest'],
  can: ['sender', 'group', 'what'],
};

function createInitialGroups() {
  const groups = new Map();
  groups.set('atelier', {
    owner: 'alice',
    members: new Set(['alice', 'bob', 'carol']),
    roles: new Map([['alice', 'owner'], ['bob', 'member'], ['carol', 'member']]),
    muted: new Set(),
    revision: 1,
    messages: [],
    events: [],
  });
  return groups;
}

// Extrait uniquement les faits publics d'un groupe (jamais les blocages privés).
function publicFactsFor(groupName, groups) {
  const g = groups.get(groupName);
  if (!g) return [];
  const facts = [];
  for (const user of g.members) {
    facts.push({ predicate: 'member', terms: [groupName, user] });
    const role = g.roles.get(user);
    if (role && role !== 'member') {
      facts.push({ predicate: 'role', terms: [groupName, user, role] });
    }
  }
  for (const user of g.muted) {
    facts.push({ predicate: 'muted', terms: [groupName, user] });
  }
  return facts;
}

async function createInteractiveServer({ port = Number(process.env.PORT ?? 7012), host = '127.0.0.1' } = {}) {
  const source = await readFile(join(__dirname, '../common/policy/chat.dl'), 'utf8');
  const policy = await Policy.load(DOMAIN, source);
  const groups = createInitialGroups();
  // Préférences privées conservées côté serveur uniquement.
  const blocks = new Set(['bob>alice']);
  const connections = new Set();

  function broadcastEvent(groupName, event, extraUser) {
    const g = groups.get(groupName);
    const payload = `${JSON.stringify(event)}\n`;
    for (const conn of connections) {
      if (!conn.user) continue;
      if ((g && g.members.has(conn.user)) || conn.user === extraUser) {
        conn.socket.write(payload);
      }
    }
  }

  function dispatch(user, input) {
    if (!input || input.sender !== user) {
      return { status: 'invalid-request' };
    }
    const champs = CHAMPS[input.action];
    if (!champs) {
      return { status: 'invalid-request' };
    }
    if (input.action === 'can' && !CHAMPS[input.what]) {
      return { status: 'invalid-request' };
    }
    const toCheck = input.action === 'can' ? CHAMPS[input.what] : champs;
    for (const field of toCheck) {
      if (typeof input[field] !== 'string' || !input[field].trim()) {
        return { status: 'invalid-request' };
      }
    }

    if (input.action === 'policy') {
      return {
        action: 'policy-ok',
        id: policy.id,
        fingerprint: policy.fingerprint,
        sha256: policy.sha256,
        source: policy.source,
        domain: DOMAIN,
      };
    }

    const request = {
      user,
      action: input.action === 'can' ? input.what : input.action,
      group: input.group ?? '-',
      dest: input.dest ?? '-',
    };
    const facts = publicFactsFor(input.group, groups);
    if (request.action === 'gbroadcast') {
      for (const b of blocks) {
        const [par, cible] = b.split('>');
        if (cible === user) {
          facts.push({ predicate: 'blocked', terms: [par, cible] });
        }
      }
    }

    const verdict = policy.decide(request, facts);

    if (input.action === 'can') {
      return { status: 'ok', what: input.what, allowed: verdict.allowed };
    }

    if (!verdict.allowed) {
      if (input.action === 'facts') {
        return { action: 'facts-denied', status: 'denied', code: 'not-allowed', policy: policy.fingerprint };
      }
      return { status: 'denied', code: 'not-allowed', policy: policy.fingerprint };
    }

    const g = groups.get(input.group);
    if (!g) return { status: 'invalid-request' };

    if (input.action === 'facts') {
      return {
        action: 'facts-ok',
        group: input.group,
        revision: g.revision,
        policy: policy.fingerprint,
        facts: publicFactsFor(input.group, groups),
      };
    }

    if (input.action === 'gbroadcast') {
      g.messages.push({ sender: user, msg: input.msg });
      return { status: 'delivered' };
    }

    if (input.action === 'join') {
      g.members.add(user);
      g.roles.set(user, 'member');
      g.revision += 1;
      const event = {
        action: 'event',
        group: input.group,
        revision: g.revision,
        policy: policy.fingerprint,
        type: 'joined',
        by: user,
      };
      g.events.push(event);
      broadcastEvent(input.group, event);
      return { status: 'ok', revision: g.revision };
    }

    if (input.action === 'mute') {
      g.muted.add(input.dest);
      g.revision += 1;
      const event = {
        action: 'event',
        group: input.group,
        revision: g.revision,
        policy: policy.fingerprint,
        type: 'muted',
        by: user,
        dest: input.dest,
      };
      g.events.push(event);
      broadcastEvent(input.group, event);
      return { status: 'ok', revision: g.revision };
    }

    if (input.action === 'unmute') {
      g.muted.delete(input.dest);
      g.revision += 1;
      const event = {
        action: 'event',
        group: input.group,
        revision: g.revision,
        policy: policy.fingerprint,
        type: 'unmuted',
        by: user,
        dest: input.dest,
      };
      g.events.push(event);
      broadcastEvent(input.group, event);
      return { status: 'ok', revision: g.revision };
    }

    if (input.action === 'kick') {
      g.members.delete(input.dest);
      g.roles.delete(input.dest);
      g.muted.delete(input.dest);
      g.revision += 1;
      const event = {
        action: 'event',
        group: input.group,
        revision: g.revision,
        policy: policy.fingerprint,
        type: 'kicked',
        by: user,
        dest: input.dest,
      };
      g.events.push(event);
      broadcastEvent(input.group, event, input.dest);
      return { status: 'ok', revision: g.revision };
    }

    return { status: 'invalid-request' };
  }

  const server = createServer(socket => {
    const conn = { socket, user: null };
    connections.add(conn);
    const reply = value => socket.write(`${JSON.stringify(value)}\n`);

    const parser = createLineParser(line => {
      let input;
      try {
        input = JSON.parse(line);
      } catch {
        reply({ status: 'invalid-json' });
        return;
      }

      if (!conn.user) {
        if (input?.action !== 'client-hello' || !PARTICIPANTS.includes(input.sender)) {
          reply({ status: 'invalid-request' });
          return;
        }
        conn.user = input.sender;
        reply({
          sender: conn.user,
          action: 'server-hello',
          msg: `Bienvenue ${conn.user}`,
          policy: { id: policy.id, fingerprint: policy.fingerprint },
        });
        return;
      }

      try {
        reply(dispatch(conn.user, input));
      } catch {
        reply({ status: 'policy-error' });
      }
    });

    socket.on('data', chunk => parser.push(chunk));
    socket.on('end', () => parser.end());
    socket.on('close', () => connections.delete(conn));
    socket.on('error', () => {
      connections.delete(conn);
      socket.destroy();
    });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });

  return {
    server,
    port: server.address().port,
    policy,
    groups,
    blocks,
    async close() {
      for (const conn of connections) conn.socket.destroy();
      await new Promise(resolve => server.close(resolve));
      policy.close();
    },
  };
}

if (require.main === module) {
  createInteractiveServer()
    .then(({ port, policy }) => {
      console.log(`POLICY ID: ${policy.id} (${policy.fingerprint})`);
      console.log(`Serveur interactif TCP sur 127.0.0.1:${port}`);
    })
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
}

module.exports = { createInteractiveServer, publicFactsFor };
