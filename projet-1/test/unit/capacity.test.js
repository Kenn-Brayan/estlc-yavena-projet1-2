'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : capacité du groupe', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('autorise carol à prendre la dernière place (2 membres, mode invite)', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('invited', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse dave quand le groupe est plein (3 membres), même invité', function () {
    const verdict = policy.decide(
      { user: 'dave', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('member', 'atelier', 'carol'), fact('invited', 'atelier', 'dave')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse dave quand le groupe est plein en mode open', function () {
    const verdict = policy.decide(
      { user: 'dave', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'open'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('member', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('autorise dave en mode open quand il reste une place', function () {
    const verdict = policy.decide(
      { user: 'dave', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'open'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse dave en mode invite sans invitation, même avec une place', function () {
    const verdict = policy.decide(
      { user: 'dave', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse dave banni, même avec une place et une invitation', function () {
    const verdict = policy.decide(
      { user: 'dave', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('invited', 'atelier', 'dave'), fact('banned', 'atelier', 'dave')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('autorise dave après le départ d’un membre (même demande, une place libérée)', function () {
    const verdict = policy.decide(
      { user: 'dave', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('invited', 'atelier', 'dave')],
    );
    assert.equal(verdict.allowed, true);
  });
});
