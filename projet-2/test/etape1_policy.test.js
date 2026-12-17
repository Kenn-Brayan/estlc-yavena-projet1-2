'use strict';
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { scenario } = require('../scenario');
const { createClientState } = require('../src/client/client_core');

describe('Étape 1 : vérification de la politique annoncée', () => {
  it('accepte la publication intacte et fait correspondre nom et empreinte', async () => {
    const [hello, publication] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      const res = await client.handleMessage(publication);
      assert.equal(res.ok, true);
      assert.equal(res.status, 'policy-loaded');
      assert.equal(client.state.policy.id, hello.policy.id);
      assert.equal(client.state.policy.fingerprint, hello.policy.fingerprint);
    } finally {
      client.close();
    }
  });

  it('refuse une source modifiée sans mise à jour du SHA-256', async () => {
    const [hello, publication] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      const tampered = { ...publication, source: `${publication.source}\n% modif` };
      const res = await client.handleMessage(tampered);
      assert.equal(res.ok, false);
      assert.equal(res.code, 'sha256-mismatch');
      assert.equal(client.state.policy, null);
    } finally {
      client.close();
    }
  });

  it('refuse un autre texte valide avec son SHA-256 recalculé mais ancienne annonce', async () => {
    const [hello, publication] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      const altSource = `${publication.source}\nallow(U, "facts", G, "-") :- request(U, "facts", G, "-"), member(G, U).`;
      const altSha = createHash('sha256').update(altSource, 'utf8').digest('hex');
      const res = await client.handleMessage({
        ...publication,
        source: altSource,
        sha256: altSha,
      });
      assert.equal(res.ok, false);
      assert.equal(res.code, 'fingerprint-mismatch');
      assert.equal(client.state.policy, null);
    } finally {
      client.close();
    }
  });

  it('refuse un domaine incomplet et laisse les décisions indisponibles', async () => {
    const [hello, publication, snapshot] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      const badDomain = {
        ...publication.domain,
        predicates: publication.domain.predicates.filter(([name]) => name !== 'muted'),
      };
      const res = await client.handleMessage({ ...publication, domain: badDomain });
      assert.equal(res.ok, false);
      assert.equal(res.code, 'load-failed');
      assert.equal(client.state.policy, null);

      await client.handleMessage(snapshot);
      assert.equal(client.why('why;gbroadcast;atelier').available, false);
    } finally {
      client.close();
    }
  });

  it('suspend les décisions si une nouvelle annonce change l’empreinte', async () => {
    const [hello, publication, snapshot] = await scenario();
    const client = createClientState();
    try {
      await client.handleMessage(hello);
      await client.handleMessage(publication);
      await client.handleMessage(snapshot);
      assert.equal(client.why('why;gbroadcast;atelier').available, true);

      await client.handleMessage({
        ...hello,
        policy: { id: 'chat.v2', fingerprint: 'autre-empreinte' },
      });
      assert.equal(client.state.policy, null);
      assert.equal(client.why('why;gbroadcast;atelier').available, false);
    } finally {
      client.close();
    }
  });
});
