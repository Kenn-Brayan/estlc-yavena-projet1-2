'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : block', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('autorise bob à bloquer alice', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'block', group: '-', dest: 'alice' },
      [],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse bob qui veut se bloquer lui-même', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'block', group: '-', dest: 'bob' },
      [],
    );
    assert.equal(verdict.allowed, false);
  });

  it('autorise la répétition : bob a déjà bloqué alice', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'block', group: '-', dest: 'alice' },
      [fact('blocked', 'bob', 'alice')],
    );
    assert.equal(verdict.allowed, true);
  });
});
