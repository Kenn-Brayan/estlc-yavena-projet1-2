'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : cgroupe', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { policy.close(); });

  it('autorise la création quand le nom du groupe est libre', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'cgroupe', group: 'projet' },
      [],
    );
    assert.equal(verdict.allowed, true);
  });

  it('refuse la création quand le groupe existe déjà', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'cgroupe', group: 'projet' },
      [fact('group', 'projet')],
    );
    assert.equal(verdict.allowed, false);
  });
});