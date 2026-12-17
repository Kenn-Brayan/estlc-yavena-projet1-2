'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : invite', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('autorise bob (membre) à inviter carol', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'invite', group: 'atelier', dest: 'carol' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'invite', 'all'), fact('member', 'atelier', 'bob')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse si carol est déjà invitée', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'invite', group: 'atelier', dest: 'carol' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'invite', 'all'), fact('member', 'atelier', 'bob'), fact('invited', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse si carol est bannie', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'invite', group: 'atelier', dest: 'carol' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'invite', 'all'), fact('member', 'atelier', 'bob'), fact('banned', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse si carol est déjà membre', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'invite', group: 'atelier', dest: 'carol' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'invite', 'all'), fact('member', 'atelier', 'bob'), fact('member', 'atelier', 'carol')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse si bob n’est pas membre', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'invite', group: 'atelier', dest: 'carol' },
      [fact('group', 'atelier')],
    );
    assert.equal(verdict.allowed, false);
  });
});