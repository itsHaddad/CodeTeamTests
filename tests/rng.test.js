import test from 'node:test';
import assert from 'node:assert/strict';

import { createRng, DEFAULT_SEED } from '../src/engine/rng.js';

test('createRng generates repeatable sequences for the same seed', () => {
  const seed = DEFAULT_SEED + 42;
  const buildSequence = () => {
    const rng = createRng(seed);
    return Array.from({ length: 6 }, () => rng.random());
  };

  assert.deepStrictEqual(buildSequence(), buildSequence());
});

test('createRng.nextInt remains deterministic after reseeding', () => {
  const rngA = createRng(9999);
  const rngB = createRng(DEFAULT_SEED);

  rngA.setSeed(2025);
  rngB.setSeed(2025);

  const resultsA = Array.from({ length: 5 }, (_, index) => rngA.nextInt(10 + index));
  const resultsB = Array.from({ length: 5 }, (_, index) => rngB.nextInt(10 + index));

  assert.deepStrictEqual(resultsA, resultsB);
});
