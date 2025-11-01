import test from 'node:test';
import assert from 'node:assert/strict';

import { createRng } from '../src/engine/rng.js';
import { createMapFactory, floodFillReachableTiles } from '../src/env/maps.js';

test('map factory enforces minimum reachable fraction of free tiles', () => {
  const rng = createRng(2024);
  const factory = createMapFactory(rng);

  const descriptor = factory.create({
    width: 12,
    height: 8,
    wallDensity: 0.55,
    ensureReachableFraction: 0.5,
    seed: 2024
  });

  const { reachableCount, freeCount, ratio } = floodFillReachableTiles(descriptor.tiles, descriptor.agentStart);

  const computedRatio = freeCount === 0 ? 1 : reachableCount / freeCount;
  assert.ok(computedRatio >= 0.5, `Expected reachable ratio ≥ 0.5, received ${computedRatio}`);
  assert.ok(ratio >= 0.5, `Metadata reachable ratio should also meet the threshold (received ${ratio})`);
});
