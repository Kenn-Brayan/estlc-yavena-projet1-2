'use strict';

const EXPLANATIONS = {
  muted: {
    code: 'muted',
    message: 'Vous êtes en sourdine dans ce groupe.',

    visible: (request, obstacle, visibleFacts) =>
      request.action === 'gbroadcast' &&
      obstacle.kind === 'negative-contradicted' &&
      visibleFacts.some(fact =>
        fact.predicate === 'muted' &&
        fact.terms[0] === request.group &&
        fact.terms[1] === request.user
      ),
  },

  above: {
    code: 'rank-required',
    message: 'Votre rang ne permet pas cette action sur cette cible.',

visible: (request, obstacle) =>
  request.action === 'kick' &&
  obstacle.kind === 'positive-no-match' &&
  obstacle.terms[0] === request.group &&
  obstacle.terms[1] === request.user &&
  obstacle.terms[2] === request.dest,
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