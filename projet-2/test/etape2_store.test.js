'use strict';
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { scenario } = require('../scenario');
const { applySnapshot, checkEventOrder, applyTransition } = require('../src/client/group_store');
const { createClientState } = require('../src/client/client_core');

describe('Étape 2 : copie locale de l’état du groupe', () => {
  it('initialise la copie avec les 3 membres et applique muted sans doublon', async () => {
    const [, , snapshot, mute] = await scenario();
    const groups = new Map();
    applySnapshot(groups, snapshot);

    const atelier = groups.get('atelier');
    assert.equal(atelier.revision, 1);
    const members = atelier.facts.filter(f => f.predicate === 'member').map(f => f.terms[1]);
    assert.deepEqual(members.sort(), ['alice', 'bob', 'carol']);

    const t1 = applyTransition(atelier.facts, mute);
    assert.equal(t1.ok, true);
    const t2 = applyTransition(t1.facts, mute);
    const mutedBob = t2.facts.filter(f => f.predicate === 'muted' && f.terms[1] === 'bob');
    assert.equal(mutedBob.length, 1);
  });

  it('ignore un doublon et suspend en cas de révision manquante, puis reprend sur snapshot', async () => {
    const [hello, publication, snapshot, mute] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      await client.handleMessage(publication);
      await client.handleMessage(snapshot);

      const first = await client.handleMessage(mute);
      assert.equal(first.status, 'applied');

      const dup = await client.handleMessage(mute);
      assert.equal(dup.status, 'duplicate');
      assert.equal(client.state.groups.get('atelier').revision, 2);

      const gap = await client.handleMessage({ ...mute, revision: 4 });
      assert.equal(gap.status, 'revision-gap');
      assert.equal(gap.needResync, true);
      assert.equal(client.state.groups.get('atelier').synced, false);

      await client.handleMessage({ ...snapshot, revision: 4 });
      assert.equal(client.state.groups.get('atelier').synced, true);
      assert.equal(client.state.groups.get('atelier').revision, 4);
    } finally {
      client.close();
    }
  });

  it('isole les modifications entre deux groupes distincts', async () => {
    const [, , snapshot, mute] = await scenario();
    const groups = new Map();
    applySnapshot(groups, snapshot);
    applySnapshot(groups, { ...snapshot, group: 'projet', facts: [{ predicate: 'member', terms: ['projet', 'bob'] }] });

    const gAtelier = groups.get('atelier');
    gAtelier.facts = applyTransition(gAtelier.facts, mute).facts;
    assert.equal(groups.get('projet').facts.some(f => f.predicate === 'muted'), false);
  });

  it('rejette un événement reçu avant le premier instantané ou avec une autre empreinte', () => {
    const ev = { action: 'event', group: 'atelier', revision: 2, policy: 'fp1', type: 'muted', by: 'alice', dest: 'bob' };
    assert.equal(checkEventOrder(undefined, ev, 'fp1').status, 'no-snapshot');

    const groups = new Map();
    applySnapshot(groups, { group: 'atelier', revision: 1, policy: 'fp1', facts: [] });
    const mismatch = checkEventOrder(groups.get('atelier'), { ...ev, policy: 'fp2' }, 'fp1');
    assert.equal(mismatch.status, 'policy-mismatch');
    assert.equal(groups.get('atelier').synced, false);
  });

  it('gère les transitions unmuted, joined, left, kicked, invited, banned, unbanned, promoted, demoted, setting', () => {
    let facts = [
      { predicate: 'member', terms: ['atelier', 'alice'] },
      { predicate: 'role', terms: ['atelier', 'alice', 'owner'] },
    ];
    facts = applyTransition(facts, { group: 'atelier', type: 'invited', dest: 'dave' }).facts;
    assert.ok(facts.some(f => f.predicate === 'invited' && f.terms[1] === 'dave'));

    facts = applyTransition(facts, { group: 'atelier', type: 'joined', by: 'dave' }).facts;
    assert.ok(facts.some(f => f.predicate === 'member' && f.terms[1] === 'dave'));
    assert.ok(!facts.some(f => f.predicate === 'invited' && f.terms[1] === 'dave'));

    facts = applyTransition(facts, { group: 'atelier', type: 'promoted', dest: 'dave' }).facts;
    assert.ok(facts.some(f => f.predicate === 'role' && f.terms[1] === 'dave' && f.terms[2] === 'admin'));

    facts = applyTransition(facts, { group: 'atelier', type: 'demoted', dest: 'dave' }).facts;
    assert.ok(facts.some(f => f.predicate === 'role' && f.terms[1] === 'dave' && f.terms[2] === 'member'));

    facts = applyTransition(facts, { group: 'atelier', type: 'muted', dest: 'dave' }).facts;
    facts = applyTransition(facts, { group: 'atelier', type: 'unmuted', dest: 'dave' }).facts;
    assert.ok(!facts.some(f => f.predicate === 'muted' && f.terms[1] === 'dave'));

    facts = applyTransition(facts, { group: 'atelier', type: 'banned', dest: 'dave' }).facts;
    assert.ok(facts.some(f => f.predicate === 'banned' && f.terms[1] === 'dave'));
    assert.ok(!facts.some(f => f.predicate === 'member' && f.terms[1] === 'dave'));

    facts = applyTransition(facts, { group: 'atelier', type: 'unbanned', dest: 'dave' }).facts;
    assert.ok(!facts.some(f => f.predicate === 'banned' && f.terms[1] === 'dave'));

    facts = applyTransition(facts, { group: 'atelier', type: 'setting', key: 'send', value: 'admins' }).facts;
    assert.ok(facts.some(f => f.predicate === 'setting' && f.terms[1] === 'send' && f.terms[2] === 'admins'));

    facts = applyTransition(facts, { group: 'atelier', type: 'joined', by: 'bob' }).facts;
    facts = applyTransition(facts, { group: 'atelier', type: 'left', by: 'bob' }).facts;
    assert.ok(!facts.some(f => f.predicate === 'member' && f.terms[1] === 'bob'));

    facts = applyTransition(facts, { group: 'atelier', type: 'joined', by: 'carol' }).facts;
    facts = applyTransition(facts, { group: 'atelier', type: 'kicked', dest: 'carol' }).facts;
    assert.ok(!facts.some(f => f.predicate === 'member' && f.terms[1] === 'carol'));
  });
});
