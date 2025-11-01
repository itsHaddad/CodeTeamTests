#!/usr/bin/env node

import process from 'node:process';

import { DEFAULT_SEED, createRng } from '../src/engine/rng.js';
import { createMapFactory } from '../src/env/maps.js';
import { createGridworld } from '../src/env/gridworld.js';
import { createRandomAgent } from '../src/agent/randomAgent.js';
import { createGameLoop } from '../src/engine/gameLoop.js';

// Minimal deterministic replay harness executed via `npm run replay`.
// It exercises the existing game loop twice with the same seed/steps and
// asserts that both runs produce identical snapshots, printing PASS/FAIL
// plus the final snapshot for QA evidence.

const DEFAULT_WIDTH = 12;
const DEFAULT_HEIGHT = 10;
const DEFAULT_SPEED = 1;
const DEFAULT_STEPS = 180;

const deepClone = (value) => JSON.parse(JSON.stringify(value ?? null));

const sanitizeSnapshot = (snapshot) => {
  const clone = deepClone(snapshot);
  if (clone && typeof clone === 'object') {
    delete clone.timestamp;
  }
  return clone;
};

const sanitizeTelemetry = (payload) => {
  const clone = deepClone(payload);
  if (clone && typeof clone === 'object') {
    delete clone.timestamp;
  }
  return clone;
};

const createControlsStub = () =>
  new Proxy(
    {},
    {
      get() {
        return (...args) => {
          if (args.length > 0 && typeof args[0] === 'function') {
            return () => {};
          }
          return undefined;
        };
      }
    }
  );

const createTelemetryCollector = (log) => ({
  update(payload) {
    log.push(sanitizeTelemetry(payload));
  }
});

const parseArgs = (argv) => {
  const options = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      continue;
    }

    const [flag, inlineValue] = token.split('=', 2);
    const key = flag.slice(2);

    if (inlineValue !== undefined) {
      options[key] = inlineValue;
      continue;
    }

    const next = argv[index + 1];
    if (next && !next.startsWith('--')) {
      options[key] = next;
      index += 1;
    } else {
      options[key] = true;
    }
  }

  return options;
};

const toInteger = (value, fallback) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.floor(numeric);
};

const toPositiveInteger = (value, fallback, label) => {
  const integer = toInteger(value, fallback);
  if (integer <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }
  return integer;
};

const toNumber = (value, fallback) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return numeric;
};

const runEpisode = ({ seed, width, height, steps, speed }) => {
  const rng = createRng(seed);
  const mapFactory = createMapFactory(rng);
  const grid = createGridworld({ maps: mapFactory, rng });
  const agent = createRandomAgent({ rng });

  const frames = [];
  const telemetryLog = [];
  let finalSnapshot = null;

  const renderer = {
    render(snapshot) {
      finalSnapshot = sanitizeSnapshot(snapshot);
      frames.push(finalSnapshot);
    }
  };

  const telemetry = createTelemetryCollector(telemetryLog);
  const controls = createControlsStub();

  const loop = createGameLoop({ grid, agent, renderer, controls, telemetry });

  if (typeof loop.setSpeed === 'function') {
    loop.setSpeed(speed);
  }

  loop.reset({ seed, width, height, speed });

  for (let index = 0; index < steps; index += 1) {
    if (finalSnapshot?.done) {
      break;
    }
    loop.step();
  }

  if (typeof loop.pause === 'function') {
    loop.pause();
  }

  return { frames, telemetry: telemetryLog, finalSnapshot };
};

const main = () => {
  const args = parseArgs(process.argv.slice(2));

  const seed = toInteger(args.seed ?? DEFAULT_SEED, DEFAULT_SEED);
  const width = toPositiveInteger(args.width ?? DEFAULT_WIDTH, DEFAULT_WIDTH, 'Width');
  const height = toPositiveInteger(args.height ?? DEFAULT_HEIGHT, DEFAULT_HEIGHT, 'Height');
  const steps = toPositiveInteger(args.steps ?? DEFAULT_STEPS, DEFAULT_STEPS, 'Steps');
  const speed = toNumber(args.speed ?? DEFAULT_SPEED, DEFAULT_SPEED);

  const first = runEpisode({ seed, width, height, steps, speed });
  const second = runEpisode({ seed, width, height, steps, speed });

  const deterministic = JSON.stringify(first.frames) === JSON.stringify(second.frames);

  const lastTelemetry = first.telemetry[first.telemetry.length - 1] ?? null;

  const summary = {
    status: deterministic ? 'PASS' : 'FAIL',
    deterministic,
    parameters: { seed, width, height, steps, speed },
    stepsExecuted: first.frames.length,
    finalSnapshot: first.finalSnapshot,
    telemetrySample: lastTelemetry
  };

  console.log(JSON.stringify(summary, null, 2));

  if (!deterministic) {
    process.exitCode = 1;
  }
};

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error('Deterministic replay failed:', message);
  process.exitCode = 1;
}
