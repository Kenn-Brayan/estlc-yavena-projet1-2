'use strict';
const { createHash } = require('node:crypto');
const { Policy } = require('../common/policy/policy');

// Vérifie que la politique reçue correspond à l'annonce de server-hello,
// contrôle le condensat SHA-256 du texte source puis charge le moteur Datalog.
async function verifyAndLoadPolicy(announced, publication) {
  if (!announced || typeof announced.id !== 'string' || typeof announced.fingerprint !== 'string') {
    return { ok: false, code: 'no-announcement', message: 'Aucune politique annoncée par le serveur.' };
  }

  if (
    !publication ||
    typeof publication.id !== 'string' ||
    typeof publication.fingerprint !== 'string' ||
    typeof publication.sha256 !== 'string' ||
    typeof publication.source !== 'string' ||
    !publication.domain ||
    !Array.isArray(publication.domain.predicates) ||
    !Array.isArray(publication.domain.atoms)
  ) {
    return { ok: false, code: 'invalid-publication', message: 'Publication de politique incomplète ou invalide.' };
  }

  if (publication.id !== announced.id || publication.fingerprint !== announced.fingerprint) {
    return {
      ok: false,
      code: 'announcement-mismatch',
      message: 'La version ou l’empreinte publiée ne correspond pas à celle annoncée.',
    };
  }

  const computedSha256 = createHash('sha256').update(publication.source, 'utf8').digest('hex');
  if (computedSha256 !== publication.sha256) {
    return {
      ok: false,
      code: 'sha256-mismatch',
      message: 'Le condensat SHA-256 du texte Datalog ne correspond pas au fichier reçu.',
    };
  }

  let policy;
  try {
    policy = await Policy.load(publication.domain, publication.source, publication.id);
  } catch (error) {
    return {
      ok: false,
      code: 'load-failed',
      message: `Échec du chargement de la politique : ${error.message}`,
    };
  }

  if (policy.fingerprint !== announced.fingerprint) {
    policy.close();
    return {
      ok: false,
      code: 'fingerprint-mismatch',
      message: 'L’empreinte calculée par le moteur diffère de l’empreinte annoncée.',
    };
  }

  return { ok: true, policy, domain: publication.domain };
}

module.exports = { verifyAndLoadPolicy };
