'use strict';
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { scenario } = require('../scenario');
const { createClientState } = require('../src/client/client_core');
const { createInteractiveServer } = require('../src/server/server');
const { connectInteractive } = require('../src/client/client');

describe('Étape 3 : commande locale why et comparaison avec can', () => {
  it('répond autorisé puis refusé avec explication de la sourdine sans appel réseau', async () => {
    const [hello, publication, snapshot, mute] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      await client.handleMessage(publication);
      await client.handleMessage(snapshot);

      const before = client.why('why;gbroadcast;atelier');
      assert.equal(before.available, true);
      assert.equal(before.allowed, true);
      assert.equal(before.output, 'Autorisé (révision 1)');

      await client.handleMessage(mute);
      const after = client.why('why;gbroadcast;atelier');
      assert.equal(after.available, true);
      assert.equal(after.allowed, false);
      assert.match(after.output, /^Refusé \(révision 2\) : .*sourdine/);
    } finally {
      client.close();
    }
  });

  it('retourne décision indisponible pour une action nécessitant des données privées absentes', async () => {
    const [hello, publication, snapshot] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      await client.handleMessage(publication);
      await client.handleMessage(snapshot);

      const priv = client.why('why;deliver;atelier');
      assert.equal(priv.available, false);
      assert.match(priv.output, /Décision indisponible/);

      const block = client.why('why;block;atelier;alice');
      assert.equal(block.available, false);
      assert.match(block.output, /Décision indisponible/);
    } finally {
      client.close();
    }
  });

  it('donne la même décision que can côté serveur et n’envoie rien sur la socket', async () => {
    const srv = await createInteractiveServer({ port: 0 });
    const conn = connectInteractive({ sender: 'bob', port: srv.port });
    try {
      await conn.init();

      let writeCalls = 0;
      const originalWrite = conn.socket.write.bind(conn.socket);
      conn.socket.write = (...args) => {
        writeCalls += 1;
        return originalWrite(...args);
      };

      const localBefore = conn.why('why;gbroadcast;atelier');
      assert.equal(writeCalls, 0);

      const canBeforeP = conn.waitFor(m => typeof m.allowed === 'boolean');
      conn.send({ sender: 'bob', action: 'can', what: 'gbroadcast', group: 'atelier', msg: 'Bonjour' });
      const canBefore = await canBeforeP;
      assert.equal(localBefore.allowed, canBefore.msg.allowed);

      const aliceConn = connectInteractive({ sender: 'alice', port: srv.port });
      await aliceConn.init();
      const evP = conn.waitFor(m => m.action === 'event' && m.type === 'muted');
      aliceConn.send({ sender: 'alice', action: 'mute', group: 'atelier', dest: 'bob' });
      await evP;
      aliceConn.close();

      writeCalls = 0;
      const localAfter = conn.why('why;gbroadcast;atelier');
      assert.equal(writeCalls, 0);

      const canAfterP = conn.waitFor(m => typeof m.allowed === 'boolean');
      conn.send({ sender: 'bob', action: 'can', what: 'gbroadcast', group: 'atelier', msg: 'Bonjour' });
      const canAfter = await canAfterP;
      assert.equal(localAfter.allowed, false);
      assert.equal(localAfter.allowed, canAfter.msg.allowed);
    } finally {
      conn.close();
      await srv.close();
    }
  });
});
