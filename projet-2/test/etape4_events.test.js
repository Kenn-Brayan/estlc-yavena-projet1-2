'use strict';
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { scenario } = require('../scenario');
const { createClientState } = require('../src/client/client_core');

describe('Étape 4 : contrôle local des événements reçus', () => {
  it('applique muted par alice et signale kicked par bob comme incohérent sans retirer carol', async () => {
    const [hello, publication, snapshot, mute, kick] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      await client.handleMessage(publication);
      await client.handleMessage(snapshot);

      const rMute = await client.handleMessage(mute);
      assert.equal(rMute.ok, true);
      assert.equal(rMute.status, 'applied');
      assert.equal(client.state.groups.get('atelier').revision, 2);

      const rKick = await client.handleMessage(kick);
      assert.equal(rKick.ok, false);
      assert.equal(rKick.status, 'inconsistent');
      assert.equal(client.state.groups.get('atelier').revision, 2);
      const carolStillHere = client.state.groups
        .get('atelier')
        .facts.some(f => f.predicate === 'member' && f.terms[1] === 'carol');
      assert.equal(carolStillHere, true);
    } finally {
      client.close();
    }
  });

  it('applique une exclusion légitime demandée par la propriétaire alice et retire carol', async () => {
    const [hello, publication, snapshot, mute, kick] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      await client.handleMessage(publication);
      await client.handleMessage(snapshot);
      await client.handleMessage(mute);

      const validKick = { ...kick, by: 'alice' };
      const res = await client.handleMessage(validKick);
      assert.equal(res.ok, true);
      assert.equal(res.status, 'applied');
      assert.equal(client.state.groups.get('atelier').revision, 3);
      const carolPresent = client.state.groups
        .get('atelier')
        .facts.some(f => f.predicate === 'member' && f.terms[1] === 'carol');
      assert.equal(carolPresent, false);
    } finally {
      client.close();
    }
  });

  it('charge une politique tierce conforme au contrat et signale un type d’événement inconnu', async () => {
    const { Policy } = require('../src/common/policy/policy');
    const customDomain = {
      name: 'chat',
      predicates: [
        ['request', 4, 'edb'],
        ['member', 2, 'edb'],
        ['allow', 4, 'query'],
        ['deliver', 1, 'query'],
      ],
      atoms: ['-', 'gbroadcast'],
    };
    const customSource = 'allow(U, "gbroadcast", G, "-") :- request(U, "gbroadcast", G, "-"), member(G, U).\ndeliver(D) :- request(U, "gbroadcast", G, "-"), member(G, D), U != D.';
    const p = await Policy.load(customDomain, customSource, 'team-b.v1');
    const fp = p.fingerprint;
    p.close();

    const sha256 = createHash('sha256').update(customSource, 'utf8').digest('hex');
    const client = createClientState();
    try {
      await client.handleMessage({ sender: 'bob', action: 'server-hello', policy: { id: 'team-b.v1', fingerprint: fp } });
      const pubRes = await client.handleMessage({
        action: 'policy-ok',
        id: 'team-b.v1',
        fingerprint: fp,
        sha256,
        source: customSource,
        domain: customDomain,
      });
      assert.equal(pubRes.ok, true);

      await client.handleMessage({
        action: 'facts-ok',
        group: 'atelier',
        revision: 1,
        policy: fp,
        facts: [{ predicate: 'member', terms: ['atelier', 'bob'] }],
      });
      assert.equal(client.why('why;gbroadcast;atelier').allowed, true);

      const unknownEv = await client.handleMessage({
        action: 'event',
        group: 'atelier',
        revision: 2,
        policy: fp,
        type: 'pinned',
        by: 'bob',
      });
      assert.equal(unknownEv.ok, false);
      assert.equal(unknownEv.status, 'unknown-event-type');
      assert.equal(unknownEv.needResync, true);
    } finally {
      client.close();
    }
  });
});
