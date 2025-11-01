const MODULUS = 2 ** 31 - 1;
const MULTIPLIER = 48271;
export const DEFAULT_SEED = 1234;

const normalizeSeed = (seed) => {
  const value = Number(seed);
  if (!Number.isFinite(value) || value <= 0) {
    return DEFAULT_SEED;
  }

  return Math.floor(value) % MODULUS || DEFAULT_SEED;
};

export function createRng(seed = DEFAULT_SEED) {
  let state = normalizeSeed(seed);

  const nextState = () => {
    state = (state * MULTIPLIER) % MODULUS;
    return state;
  };
  const nextFraction = () => nextState() / MODULUS;

  return {
    get seed() {
      return state;
    },
    setSeed(newSeed) {
      state = normalizeSeed(newSeed);
      return state;
    },
    random() {
      return nextFraction();
    },
    nextInt(maxExclusive) {
      if (maxExclusive <= 0) {
        throw new Error('nextInt requires a positive bound');
      }

      return Math.floor(nextFraction() * maxExclusive);
    },
    randomRange(min = 0, max = 1) {
      if (!Number.isFinite(min) || !Number.isFinite(max)) {
        throw new Error('randomRange requires finite bounds');
      }

      if (max < min) {
        throw new Error('randomRange requires max >= min');
      }

      return min + (max - min) * nextFraction();
    }
  };
}

const singleton = createRng();

export const getSeed = () => singleton.seed;
export const setSeed = (seed) => singleton.setSeed(seed);
export const random = () => singleton.random();
export const nextInt = (maxExclusive) => singleton.nextInt(maxExclusive);
export const randomRange = (min, max) => singleton.randomRange(min, max);
