const DEFAULT_ACTION = 'stay';
const DEFAULT_ACTIONS = [DEFAULT_ACTION, 'north', 'east', 'south', 'west'];

const normalizeRng = (rng) => {
  if (!rng || typeof rng.nextInt !== 'function') {
    throw new Error('createRandomAgent requires an rng with nextInt(max).');
  }
  return rng;
};

const resolveLegalMoves = (observation) => {
  if (!observation) {
    return DEFAULT_ACTIONS;
  }

  const candidates =
    (Array.isArray(observation.legalMoves) && observation.legalMoves.length > 0
      ? observation.legalMoves
      : null) ??
    (Array.isArray(observation.legalActions) && observation.legalActions.length > 0
      ? observation.legalActions
      : null);

  return candidates ?? DEFAULT_ACTIONS;
};

export function createRandomAgent({ rng } = {}) {
  const randomSource = normalizeRng(rng);
  let lastObservation = null;

  const chooseAction = (observation) => {
    const legalMoves = resolveLegalMoves(observation);
    if (legalMoves.length === 0) {
      return DEFAULT_ACTION;
    }

    const index = randomSource.nextInt(legalMoves.length);
    return legalMoves[index];
  };

  return {
    init(context = {}) {
      lastObservation = context.observation ?? null;
    },
    sense(observation) {
      lastObservation = observation;
      return observation;
    },
    decide(context = {}) {
      const observation = context.observation ?? lastObservation;
      return chooseAction(observation);
    },
    learn() {
      // Intentionally a no-op for the MVP scaffold.
    },
    debug() {
      return { lastObservation };
    },
    assumptions: {
      observationIncludesLegalMoves: true
    }
  };
}
