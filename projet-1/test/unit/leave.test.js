'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : leave', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('autorise bob (membre) à quitter le groupe', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'leave', group: 'atelier' },
      [fact('group', 'atelier'), fact('member', 'atelier', 'bob')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse alice si elle est owner', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'leave', group: 'atelier' },
      [fact('group', 'atelier'), fact('member', 'atelier', 'alice'), fact('role', 'atelier', 'alice', 'owner')],
    );
    assert.equal(verdict.allowed, false);
  });

  it('refuse carol si elle n’est pas membre', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'leave', group: 'atelier' },
      [fact('group', 'atelier'), fact('member', 'atelier', 'bob')],
    );
    assert.equal(verdict.allowed, false);
  });
});