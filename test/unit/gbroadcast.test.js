'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : gbroadcast', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('autorise alice, qui est membre', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'gbroadcast', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'send', 'all'),
       fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'),
       fact('role', 'atelier', 'alice', 'owner'), fact('role', 'atelier', 'bob', 'member')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse carol, qui n’est pas membre', function () {
    const verdict = policy.decide(
      { user: 'carol', action: 'gbroadcast', group: 'atelier' },
      [fact('group', 'atelier'), fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob')],
    );
    assert.equal(verdict.allowed, false);
  });
});