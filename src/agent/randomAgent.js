const DEFAULT_ACTIONS = ['stay', 'north', 'east', 'south', 'west'];

export function createRandomAgent({ rng } = {}) {
  let lastObservation = null;

  return {
    init(context = {}) {
      lastObservation = context.observation ?? null;
    },
    sense(observation) {
      lastObservation = observation;
      return observation;
    },
    decide({ legalMoves = DEFAULT_ACTIONS } = {}) {
      if (legalMoves.length === 0) {
        return 'stay';
      }

      const index = rng?.nextInt?.(legalMoves.length) ?? 0;
      return legalMoves[index];
    },
    learn() {
      // Intentionally a no-op for the MVP scaffold.
    },
    debug() {
      return { lastObservation };
    }
  };
}
