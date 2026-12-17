'use strict';

// Associe les obstacles Datalog lisibles à des messages simples côté client.
const EXPLANATIONS = {
  muted: {
    code: 'muted',
    message: 'vous êtes en sourdine dans ce groupe.',
    visible: (request, obstacle, visibleFacts) =>
      request.action === 'gbroadcast' &&
      obstacle.kind === 'negative-contradicted' &&
      visibleFacts.some(fact =>
        fact.predicate === 'muted' &&
        fact.terms[0] === request.group &&
        fact.terms[1] === request.user
      ),
  },

  member: {
    code: 'not-member',
    message: 'vous n’êtes pas membre de ce groupe.',
    visible: (request, obstacle) =>
      obstacle.kind === 'positive-no-match' &&
      obstacle.terms[0] === request.group &&
      obstacle.terms[1] === request.user,
  },

  can_moderate: {
    code: 'rank-required',
    message: 'votre rôle ne permet pas cette action sur cette cible.',
    visible: (request, obstacle) =>
      ['kick', 'mute', 'unmute'].includes(request.action) &&
      obstacle.kind === 'positive-no-match' &&
      obstacle.terms[0] === request.group &&
      obstacle.terms[1] === request.user &&
      obstacle.terms[2] === request.dest,
  },

  above: {
    code: 'rank-required',
    message: 'votre rôle ne permet pas cette action sur cette cible.',
    visible: (request, obstacle) =>
      ['kick', 'mute', 'unmute'].includes(request.action) &&
      obstacle.kind === 'positive-no-match' &&
      obstacle.terms[0] === request.group &&
      obstacle.terms[1] === request.user &&
      obstacle.terms[2] === request.dest,
  },

  banned: {
    code: 'banned',
    message: 'vous êtes banni de ce groupe.',
    visible: (request, obstacle, visibleFacts) =>
      obstacle.kind === 'negative-contradicted' &&
      visibleFacts.some(fact =>
        fact.predicate === 'banned' &&
        fact.terms[0] === request.group &&
        fact.terms[1] === request.user
      ),
  },
};

function reasonsFor(request, obstacles = [], visibleFacts = []) {
  const reasons = new Map();

  for (const obstacle of obstacles) {
    const explanation = EXPLANATIONS[obstacle.predicate];
    if (!explanation) continue;

    if (explanation.visible(request, obstacle, visibleFacts)) {
      reasons.set(explanation.code, {
        code: explanation.code,
        message: explanation.message,
      });
    }
  }

  return [...reasons.values()];
}

module.exports = { reasonsFor };
