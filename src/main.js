import { DEFAULT_SEED, createRng } from './engine/rng.js';
import { createMapFactory } from './env/maps.js';
import { createGridworld } from './env/gridworld.js';
import { createRandomAgent } from './agent/randomAgent.js';
import { createGameLoop } from './engine/gameLoop.js';
import { createCanvasRenderer } from './ui/canvasRenderer.js';
import { createControls } from './ui/controls.js';

const DEFAULT_WIDTH = 12;
const DEFAULT_HEIGHT = 10;
const DEFAULT_SPEED = 1;
const MIN_DIMENSION = 4;
const MAX_DIMENSION = 64;
const MIN_SPEED = 0.1;
const MAX_SPEED = 8;

const clampNumber = (value, min, max, fallback) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.min(Math.max(numeric, min), max);
};

const normalizeSeed = (value, fallback) => {
  const numeric = Math.floor(Number(value));
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return numeric;
};

const findLoopMethod = (loop, candidates) => {
  for (const name of candidates) {
    if (typeof loop?.[name] === 'function') {
      return loop[name].bind(loop);
    }
  }
  return undefined;
};

const canvas = document.getElementById('grid-canvas');
if (!canvas) {
  throw new Error('[main] missing #grid-canvas element');
}

const rng = createRng(DEFAULT_SEED);
const mapFactory = createMapFactory(rng);
const grid = createGridworld({ maps: mapFactory, rng });
const agent = createRandomAgent({ rng });
const renderer = createCanvasRenderer(canvas);
const controlsRuntime = createControls({
  defaults: {
    seed: DEFAULT_SEED,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    speed: DEFAULT_SPEED
  }
});

const loop = createGameLoop({
  grid,
  agent,
  renderer,
  controls: controlsRuntime.api,
  telemetry: controlsRuntime.telemetry
});

controlsRuntime.setLoop(loop);

const play = findLoopMethod(loop, ['play', 'start', 'resume']);
const pause = findLoopMethod(loop, ['pause', 'stop']);
const step = findLoopMethod(loop, ['step', 'advance', 'tick']);
const setSpeed = findLoopMethod(loop, ['setSpeed', 'updateSpeed', 'speed']);
const getSpeed = findLoopMethod(loop, ['getSpeed', 'speed', 'currentSpeed']);
const resetLoop = findLoopMethod(loop, ['reset', 'restart', 'initialize', 'start']);

const collectSettings = (overrides = {}) => {
  const base = controlsRuntime.getSettings?.() ?? {
    seed: DEFAULT_SEED,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    speed: DEFAULT_SPEED
  };

  const seed = normalizeSeed(overrides.seed ?? base.seed ?? DEFAULT_SEED, DEFAULT_SEED);
  const width = clampNumber(
    overrides.width ?? base.width ?? DEFAULT_WIDTH,
    MIN_DIMENSION,
    MAX_DIMENSION,
    DEFAULT_WIDTH
  );
  const height = clampNumber(
    overrides.height ?? base.height ?? DEFAULT_HEIGHT,
    MIN_DIMENSION,
    MAX_DIMENSION,
    DEFAULT_HEIGHT
  );
  const speed = clampNumber(
    overrides.speed ?? base.speed ?? DEFAULT_SPEED,
    MIN_SPEED,
    MAX_SPEED,
    DEFAULT_SPEED
  );

  return { seed, width, height, speed };
};

const applySpeed = (value) => {
  const nextSpeed = clampNumber(value, MIN_SPEED, MAX_SPEED, DEFAULT_SPEED);
  controlsRuntime.syncSettings({ speed: nextSpeed });
  if (typeof setSpeed === 'function') {
    setSpeed(nextSpeed);
  }
  controlsRuntime.telemetry.update({ speed: nextSpeed, playing: false });
  return nextSpeed;
};

const buildResetPayload = (settings) => ({
  seed: settings.seed,
  mapOptions: {
    width: settings.width,
    height: settings.height,
    seed: settings.seed
  },
  size: {
    width: settings.width,
    height: settings.height
  },
  dimensions: {
    width: settings.width,
    height: settings.height
  },
  speed: settings.speed
});

const fallbackReset = (settings) => {
  const payload = buildResetPayload(settings);
  if (typeof grid.reset === 'function') {
    grid.reset(payload);
  }
  renderer.render({
    state: grid.getState ? grid.getState() : null,
    step: 0,
    cumulativeReward: 0,
    playing: false,
    speed: settings.speed
  });
  controlsRuntime.telemetry.update({
    step: 0,
    cumulativeReward: 0,
    action: '—',
    playing: false,
    speed: settings.speed
  });
};

const resetSimulation = (overrides = {}) => {
  const settings = collectSettings(overrides);
  rng.setSeed(settings.seed);
  const payload = buildResetPayload(settings);

  if (typeof resetLoop === 'function') {
    const result = resetLoop(payload);
    controlsRuntime.syncSettings(settings);
    controlsRuntime.telemetry.update({ playing: false, speed: settings.speed });
    return result;
  }

  fallbackReset(settings);
  controlsRuntime.syncSettings(settings);
  return undefined;
};

controlsRuntime.setFallbackHandlers({
  play: () => (typeof play === 'function' ? play() : undefined),
  pause: () => (typeof pause === 'function' ? pause() : undefined),
  step: () => (typeof step === 'function' ? step() : undefined),
  reset: (payload) => resetSimulation(payload),
  seed: (seed) => resetSimulation({ seed }),
  size: (size) => resetSimulation(size),
  speed: (speed) => applySpeed(speed)
});

const initialSettings = collectSettings({
  seed: DEFAULT_SEED,
  width: DEFAULT_WIDTH,
  height: DEFAULT_HEIGHT,
  speed: DEFAULT_SPEED
});

controlsRuntime.syncSettings(initialSettings);
applySpeed(initialSettings.speed);
resetSimulation(initialSettings);

if (typeof pause === 'function') {
  pause();
}
