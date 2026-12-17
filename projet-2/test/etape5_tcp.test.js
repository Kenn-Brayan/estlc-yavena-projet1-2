'use strict';
const { createConnection } = require('node:net');
const { writeFile, unlink } = require('node:fs/promises');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { scenario } = require('../scenario');
const { createInteractiveServer } = require('../src/server/server');
const { connectInteractive, replayFile } = require('../src/client/client');
const { createLineParser } = require('../src/client/framing');

function sendRawAndWait(socket, payload) {
  return new Promise((resolve, reject) => {
    const parser = createLineParser(line => {
      socket.off('data', onData);
      resolve(JSON.parse(line));
    });
    function onData(chunk) { parser.push(chunk); }
    socket.on('data', onData);
    socket.once('error', reject);
    socket.write(payload);
  });
}

describe('Étape 5 : dialogue TCP interactif et cadrage NDJSON', () => {
  it('exige client-hello, rejette un sender incohérent et refuse facts aux non-membres sans fuite privée', async () => {
    const srv = await createInteractiveServer({ port: 0 });
    try {
      // 1. Avant client-hello -> invalid-request
      const rawSock = createConnection(srv.port, '127.0.0.1');
      await new Promise(r => rawSock.once('connect', r));
      const beforeHello = await sendRawAndWait(rawSock, `${JSON.stringify({ sender: 'bob', action: 'policy' })}\n`);
      assert.equal(beforeHello.status, 'invalid-request');
      rawSock.destroy();

      // 2. Bob se connecte, récupère policy-ok et facts-ok (sans faits blocked privés)
      const bob = connectInteractive({ sender: 'bob', port: srv.port });
      const bobInit = await bob.init();
      assert.equal(bobInit.status, 'snapshot-applied');
      const bobFacts = bob.client.state.groups.get('atelier').facts;
      assert.equal(bobFacts.some(f => f.predicate === 'blocked'), false);

      // Sender différent de la session -> invalid-request
      const spoofP = bob.waitFor(m => m.status === 'invalid-request');
      bob.send({ sender: 'alice', action: 'facts', group: 'atelier' });
      assert.equal((await spoofP).msg.status, 'invalid-request');
      bob.close();

      // 3. Dave (extérieur) reçoit facts-denied, rejoint atelier, puis reçoit facts-ok
      const dave = connectInteractive({ sender: 'dave', port: srv.port });
      const daveInit = await dave.init();
      assert.equal(daveInit.status, 'facts-denied');

      const joinP = dave.waitFor(m => m.status === 'ok');
      dave.send({ sender: 'dave', action: 'join', group: 'atelier' });
      assert.equal((await joinP).msg.status, 'ok');

      const factsP = dave.waitFor(m => m.action === 'facts-ok');
      dave.send({ sender: 'dave', action: 'facts', group: 'atelier' });
      const daveFacts = await factsP;
      assert.equal(daveFacts.res.status, 'snapshot-applied');
      assert.ok(dave.client.state.groups.get('atelier').facts.some(f => f.predicate === 'member' && f.terms[1] === 'dave'));
      dave.close();
    } finally {
      await srv.close();
    }
  });

  it('gère une ligne coupée en deux morceaux et deux messages collés en un envoi, avec état identique au rejeu fichier', async () => {
    const tmpNdjson = join(__dirname, 'tmp_scenario.ndjson');
    const msgs = await scenario();
    await writeFile(tmpNdjson, msgs.map(m => JSON.stringify(m)).join('\n') + '\n', 'utf8');

    const { client: fileClient } = await replayFile(tmpNdjson);
    const srv = await createInteractiveServer({ port: 0 });
    const sock = createConnection(srv.port, '127.0.0.1');
    try {
      await new Promise(r => sock.once('connect', r));
      const received = [];
      const parser = createLineParser(line => received.push(JSON.parse(line)));
      sock.on('data', chunk => parser.push(chunk));

      // Ligne coupée en deux morceaux
      const helloLine = `${JSON.stringify({ sender: 'bob', action: 'client-hello' })}\n`;
      const half = Math.floor(helloLine.length / 2);
      sock.write(helloLine.slice(0, half));
      await new Promise(r => setTimeout(r, 20));
      sock.write(helloLine.slice(half));
      await new Promise(r => setTimeout(r, 50));

      // Deux commandes JSON collées dans un même envoi
      const twoLines =
        `${JSON.stringify({ sender: 'bob', action: 'policy' })}\n` +
        `${JSON.stringify({ sender: 'bob', action: 'facts', group: 'atelier' })}\n`;
      sock.write(twoLines);
      await new Promise(r => setTimeout(r, 100));

      assert.equal(received.length, 3);
      assert.equal(received[0].action, 'server-hello');
      assert.equal(received[1].action, 'policy-ok');
      assert.equal(received[2].action, 'facts-ok');
      assert.equal(received[2].revision, 1);

      // Après muted par Alice, l'état final rejoint celui du rejeu fichier (révision 2)
      const alice = connectInteractive({ sender: 'alice', port: srv.port });
      await alice.init();
      alice.send({ sender: 'alice', action: 'mute', group: 'atelier', dest: 'bob' });
      await new Promise(r => setTimeout(r, 100));
      alice.close();

      assert.equal(received[3].action, 'event');
      assert.equal(received[3].type, 'muted');
      assert.equal(received[3].revision, fileClient.state.groups.get('atelier').revision);
    } finally {
      fileClient.close();
      sock.destroy();
      await srv.close();
      await unlink(tmpNdjson).catch(() => {});
    }
  });
});
