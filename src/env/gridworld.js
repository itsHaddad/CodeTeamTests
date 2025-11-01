import { createDefaultMapDescriptor } from './maps.js';

const DEFAULT_MAX_STEPS = 200;

const ACTION_DELTAS = {
  north: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: 1 },
  west: { x: -1, y: 0 },
  stay: { x: 0, y: 0 }
};

const ORDERED_ACTION_KEYS = ['north', 'east', 'south', 'west', 'stay'];

const TILE_REWARDS = {
  reward: 1,
  hazard: -1
};

const clonePoint = ({ x, y }) => ({ x, y });
const cloneTiles = (tiles) => tiles.map((row) => [...row]);

const resolveDescriptor = (maps, options = {}) => {
  if (options.descriptor) {
    return options.descriptor;
  }

  if (typeof maps?.create === 'function') {
    const mapOptions = options.mapOptions ? { ...options.mapOptions } : {};
    if (options.seed != null && mapOptions.seed == null) {
      mapOptions.seed = options.seed;
    }
    return maps.create(mapOptions);
  }

  if (typeof maps?.createDefaultDescriptor === 'function') {
    return maps.createDefaultDescriptor();
  }

  return createDefaultMapDescriptor();
};

const validateDescriptor = (descriptor) => {
  if (!descriptor || typeof descriptor !== 'object') {
    throw new Error('Gridworld descriptor is required');
  }

  const { width, height, tiles, agentStart } = descriptor;

  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error('Gridworld width and height must be positive integers');
  }

  if (
    !Array.isArray(tiles) ||
    tiles.length !== height ||
    tiles.some((row) => !Array.isArray(row) || row.length !== width)
  ) {
    throw new Error('Gridworld.tiles must be a height x width matrix');
  }

  if (!agentStart || !Number.isInteger(agentStart.x) || !Number.isInteger(agentStart.y)) {
    throw new Error('Gridworld.agentStart requires integer x and y');
  }

  if (agentStart.x < 0 || agentStart.x >= width || agentStart.y < 0 || agentStart.y >= height) {
    throw new Error('Gridworld.agentStart must be inside the map bounds');
  }

  return {
    ...descriptor,
    width,
    height,
    tiles: cloneTiles(tiles),
    agentStart: clonePoint(agentStart)
  };
};

const resolveMaxSteps = (descriptor, options = {}) => {
  const candidate = options.maxSteps ?? descriptor.maxSteps ?? DEFAULT_MAX_STEPS;
  const value = Number(candidate);

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error('Gridworld maxSteps must be a positive number');
  }

  return Math.floor(value);
};

const createInitialState = (descriptor, options = {}) => ({
  step: 0,
  totalReward: 0,
  maxSteps: resolveMaxSteps(descriptor, options),
  agentPosition: clonePoint(descriptor.agentStart),
  tiles: cloneTiles(descriptor.tiles),
  lastAction: 'stay',
  lastReward: 0,
  done: false
});

const cloneDescriptor = (descriptor) => ({
  ...descriptor,
  tiles: cloneTiles(descriptor.tiles),
  agentStart: clonePoint(descriptor.agentStart)
});

const createStateSnapshot = (descriptor, state) => ({
  descriptor: cloneDescriptor(descriptor),
  agentPosition: clonePoint(state.agentPosition),
  step: state.step,
  maxSteps: state.maxSteps,
  totalReward: state.totalReward,
  done: state.done,
  lastAction: state.lastAction,
  lastReward: state.lastReward,
  tiles: cloneTiles(state.tiles)
});

const isInBounds = (descriptor, position) =>
  position.x >= 0 &&
  position.x < descriptor.width &&
  position.y >= 0 &&
  position.y < descriptor.height;

const computeLegalActions = (descriptor, tiles, position) => {
  const actions = [];

  for (const key of ORDERED_ACTION_KEYS) {
    if (key === 'stay') {
      continue;
    }

    const delta = ACTION_DELTAS[key];
    const candidate = { x: position.x + delta.x, y: position.y + delta.y };

    if (!isInBounds(descriptor, candidate)) {
      continue;
    }

    if (tiles[candidate.y][candidate.x] === 'wall') {
      continue;
    }

    actions.push(key);
  }

  actions.push('stay');
  return actions;
};

const normalizeAction = (action, legalActions) => {
  if (typeof action === 'string') {
    const candidate = action.toLowerCase();
    if (legalActions.includes(candidate)) {
      return candidate;
    }
  }

  return 'stay';
};

const applyTileEffect = (tiles, position) => {
  const tile = tiles[position.y][position.x];
  const reward = TILE_REWARDS[tile] ?? 0;

  if (tile === 'reward' || tile === 'hazard') {
    tiles[position.y][position.x] = 'empty';
  }

  return { tile, reward };
};

const advanceState = (descriptor, state, action, legalActions) => {
  const canMove = action !== 'stay' && legalActions.includes(action);
  const delta = ACTION_DELTAS[action] ?? ACTION_DELTAS.stay;
  const candidate = canMove
    ? { x: state.agentPosition.x + delta.x, y: state.agentPosition.y + delta.y }
    : clonePoint(state.agentPosition);

  const destination = canMove && isInBounds(descriptor, candidate) ? candidate : clonePoint(state.agentPosition);
  const { tile, reward } = applyTileEffect(state.tiles, destination);

  state.agentPosition = clonePoint(destination);
  state.step += 1;
  state.totalReward += reward;
  state.lastAction = action;
  state.lastReward = reward;

  if (state.step >= state.maxSteps) {
    state.done = true;
  }

  const postLegalActions = computeLegalActions(descriptor, state.tiles, state.agentPosition);
  if (!state.done && postLegalActions.every((key) => key === 'stay')) {
    state.done = true;
  }

  return { tile, reward, postLegalActions };
};

export function createGridworld({ maps, rng: _rng } = {}) {
  void _rng;

  let descriptor = validateDescriptor(resolveDescriptor(maps));
  let state = createInitialState(descriptor);

  const getState = () => createStateSnapshot(descriptor, state);
  const getLegalActions = () => computeLegalActions(descriptor, state.tiles, state.agentPosition);

  const reset = (options = {}) => {
    descriptor = validateDescriptor(resolveDescriptor(maps, options));
    state = createInitialState(descriptor, options);
    return getState();
  };

  const step = (agent, overrideAction) => {
    if (state.done) {
      const snapshot = getState();
      return {
        action: 'stay',
        reward: 0,
        tile: state.tiles[state.agentPosition.y][state.agentPosition.x],
        done: true,
        legalActions: [],
        previousLegalActions: [],
        state: snapshot,
        previousState: snapshot,
        observation: null
      };
    }

    const previousState = getState();
    const legalActions = getLegalActions();
    const observation = { ...previousState, legalActions };
    const sensed = typeof agent?.sense === 'function' ? agent.sense(observation) ?? observation : observation;

    let chosenAction = overrideAction;
    if (chosenAction == null && typeof agent?.decide === 'function') {
      chosenAction = agent.decide(sensed);
    }

    const action = normalizeAction(chosenAction, legalActions);
    const { tile, reward, postLegalActions } = advanceState(descriptor, state, action, legalActions);
    const nextState = getState();

    const transition = {
      action,
      reward,
      tile,
      done: nextState.done,
      legalActions: postLegalActions,
      previousLegalActions: legalActions,
      state: nextState,
      previousState,
      observation: sensed
    };

    if (typeof agent?.learn === 'function') {
      agent.learn(transition);
    }

    return transition;
  };

  return {
    reset,
    step,
    getState,
    getLegalActions,
    isDone: () => state.done
  };
}
