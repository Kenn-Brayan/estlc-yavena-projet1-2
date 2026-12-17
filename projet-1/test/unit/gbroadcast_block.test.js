'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Policy } = require('../../src/common/policy/policy');
const { DOMAIN } = require('../../src/common/policy/domain');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/common/policy/chat.dl'), 'utf8');
const fact = (predicate, ...terms) => ({ predicate, terms });

describe('Politique : gbroadcast avec blocages', function () {
  let policy;

  before(async function () { policy = await Policy.load(DOMAIN, SOURCE); });
  after(function () { if (policy) policy.close(); });

  it('livre à bob et carol quand personne ne bloque alice', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'gbroadcast', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'send', 'all'),
     fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'), fact('member', 'atelier', 'carol'),
     fact('role', 'atelier', 'alice', 'owner'), fact('role', 'atelier', 'bob', 'member'),
     fact('role', 'atelier', 'carol', 'member')],
    );
    assert.equal(verdict.allowed, true);
    assert.deepEqual([...verdict.recipients].sort(), ['bob', 'carol']);
  });

  it('livre seulement à carol quand bob a bloqué alice', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'gbroadcast', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'send', 'all'),
     fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'), fact('member', 'atelier', 'carol'),
     fact('role', 'atelier', 'alice', 'owner'), fact('role', 'atelier', 'bob', 'member'),
     fact('role', 'atelier', 'carol', 'member'),
     fact('blocked', 'bob', 'alice')],
    );
    assert.equal(verdict.allowed, true);
    assert.deepEqual(verdict.recipients, ['carol']);
  });

  it('alice peut toujours publier quand bob l’a bloquée', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'gbroadcast', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'send', 'all'),
     fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'), fact('member', 'atelier', 'carol'),
     fact('role', 'atelier', 'alice', 'owner'), fact('role', 'atelier', 'bob', 'member'),
     fact('role', 'atelier', 'carol', 'member'),
     fact('blocked', 'bob', 'alice')],
    );
    assert.equal(verdict.allowed, true);
  });

  it('bob peut écrire à alice même s’il l’a bloquée (le blocage est à sens unique)', function () {
    const verdict = policy.decide(
      { user: 'bob', action: 'gbroadcast', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'send', 'all'),
     fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'), fact('member', 'atelier', 'carol'),
     fact('role', 'atelier', 'alice', 'owner'), fact('role', 'atelier', 'bob', 'member'),
     fact('role', 'atelier', 'carol', 'member'),
     fact('blocked', 'bob', 'alice')],
    );
    assert.equal(verdict.allowed, true);
    assert.deepEqual([...verdict.recipients].sort(), ['alice', 'carol']);
  });

  it('livre de nouveau à bob après le déblocage (le fait blocked a disparu)', function () {
    const verdict = policy.decide(
      { user: 'alice', action: 'gbroadcast', group: 'atelier' },
      [fact('group', 'atelier'), fact('setting', 'atelier', 'send', 'all'),
     fact('member', 'atelier', 'alice'), fact('member', 'atelier', 'bob'), fact('member', 'atelier', 'carol'),
     fact('role', 'atelier', 'alice', 'owner'), fact('role', 'atelier', 'bob', 'member'),
     fact('role', 'atelier', 'carol', 'member')],
    );
    assert.deepEqual([...verdict.recipients].sort(), ['bob', 'carol']);
  });
});
