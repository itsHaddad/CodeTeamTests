import test from 'node:test';
import assert from 'node:assert/strict';

import { createGridworld } from '../src/env/gridworld.js';

const makeDescriptor = () => ({
  width: 3,
  height: 3,
  tiles: [
    ['empty', 'reward', 'empty'],
    ['empty', 'empty', 'wall'],
    ['empty', 'hazard', 'empty']
  ],
  agentStart: { x: 1, y: 1 }
});

test('gridworld rejects wall moves and applies tile effects a single time', () => {
  const world = createGridworld();
  world.reset({ descriptor: makeDescriptor(), maxSteps: 20 });

  const initial = world.getState();
  const legalActions = world.getLegalActions();

  assert.ok(!legalActions.includes('east'), 'wall cell should not allow eastward move');

  const blocked = world.step(null, 'east');
  assert.strictEqual(blocked.action, 'stay');
  assert.deepStrictEqual(world.getState().agentPosition, initial.agentPosition);

  const firstReward = world.step(null, 'north');
  assert.strictEqual(firstReward.action, 'north');
  assert.strictEqual(firstReward.reward, 1);

  const backToCenter = world.step(null, 'south');
  assert.strictEqual(backToCenter.reward, 0);

  const rewardConsumed = world.step(null, 'north');
  assert.strictEqual(rewardConsumed.reward, 0);

  world.step(null, 'south');

  const firstHazard = world.step(null, 'south');
  assert.strictEqual(firstHazard.reward, -1);

  world.step(null, 'north');

  const hazardConsumed = world.step(null, 'south');
  assert.strictEqual(hazardConsumed.reward, 0);
});
