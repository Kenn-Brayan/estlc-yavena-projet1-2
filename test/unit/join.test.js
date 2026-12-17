'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : join', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('autorise carol si elle est invitée, ni membre ni bannie', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'), fact('member', 'atelier', 'alice'), fact('invited', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse carol si elle n’est pas invitée', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'), fact('member', 'atelier', 'alice')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse carol si elle est déjà membre', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'), fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'carol'),
       fact('invited', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse carol si elle est bannie, même avec une invitation', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'join', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'join', 'invite'), fact('member', 'atelier', 'alice'), fact('invited', 'atelier', 'carol'),
       fact('banned', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse carol si le groupe n’existe pas', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'join', group: 'atelier' },
      [fact('member', 'atelier', 'alice'), fact('invited', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, false);
  });
});