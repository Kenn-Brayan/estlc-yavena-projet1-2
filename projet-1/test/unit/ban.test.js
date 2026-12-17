'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : ban', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('autorise alice (owner) à bannir bob', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'ban', group: 'atelier', dest: 'bob' },
      [fact('group', 'atelier'), fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('role', 'atelier', 'alice', 'owner'), fact('role', 'atelier', 'bob', 'member')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse si bob est déjà banni', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'ban', group: 'atelier', dest: 'bob' },
      [fact('group', 'atelier'), fact('member', 'atelier', 'alice'),
       fact('role', 'atelier', 'alice', 'owner'), fact('banned', 'atelier', 'bob')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse bob (pas owner) qui veut bannir alice', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'ban', group: 'atelier', dest: 'alice' },
      [fact('group', 'atelier'), fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('role', 'atelier', 'alice', 'owner')],
    );
    assert.equal(verdict.allowed, false);
  });
});