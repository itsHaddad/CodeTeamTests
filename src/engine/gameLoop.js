const TARGET_FPS = 60;
const FRAME_BUDGET = 1000 / TARGET_FPS;
const MIN_SPEED = 0.1;

const getNow = () =>
  typeof globalThis?.performance?.now === 'function' ? globalThis.performance.now() : Date.now();

const requestFrame = (callback) => {
  if (typeof globalThis?.requestAnimationFrame === 'function') {
    return globalThis.requestAnimationFrame(callback);
  }
  return globalThis.setTimeout(() => callback(getNow()), FRAME_BUDGET);
};

const cancelFrame = (handle) => {
  if (handle == null) {
    return;
  }

  if (typeof globalThis?.cancelAnimationFrame === 'function') {
    globalThis.cancelAnimationFrame(handle);
  } else {
    globalThis.clearTimeout(handle);
  }
};

const coerceAction = (value) => {
  if (value == null) {
    return undefined;
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'object') {
    if (typeof value.action === 'string') {
      return value.action;
    }
    if (typeof value.detail?.action === 'string') {
      return value.detail.action;
    }
  }

  return undefined;
};

const createEventHub = () => {
  const listeners = new Map();

  const on = (event, handler) => {
    if (typeof handler !== 'function') {
      return () => {};
    }

    let subs = listeners.get(event);
    if (!subs) {
      subs = new Set();
      listeners.set(event, subs);
    }

    subs.add(handler);
    return () => {
      subs.delete(handler);
      if (subs.size === 0) {
        listeners.delete(event);
      }
    };
  };

  const off = (event, handler) => {
    const subs = listeners.get(event);
    if (!subs) {
      return;
    }

    subs.delete(handler);
    if (subs.size === 0) {
      listeners.delete(event);
    }
  };

  const emit = (event, payload) => {
    const subs = listeners.get(event);
    if (!subs?.size) {
      return;
    }

    for (const handler of Array.from(subs)) {
      try {
        handler(payload);
      } catch (error) {
        console.error('[gameLoop] listener error', error);
      }
    }
  };

  return { on, off, emit };
};

const composePayload = (transition, reason, grid, playing, speed) => {
  const state =
    transition?.state ?? (typeof grid?.getState === 'function' ? grid.getState() : undefined);
  const legalActions =
    transition?.legalActions ??
    (typeof grid?.getLegalActions === 'function' ? grid.getLegalActions() : undefined);
  const base = transition ? { ...transition } : {};

  return {
    ...base,
    reason,
    state,
    legalActions,
    playing,
    speed,
    timestamp: getNow()
  };
};

export function createGameLoop({ grid, agent, renderer, controls, telemetry } = {}) {
  const hub = createEventHub();
  let isPlaying = false;
  let speedMultiplier = 1;
  let frameHandle = null;
  let stepBudget = 0;
  let lastSnapshot = null;

  const broadcast = (transition, reason) => {
    const payload = composePayload(transition, reason, grid, isPlaying, speedMultiplier);
    lastSnapshot = payload;
    renderer?.render?.(payload);
    telemetry?.update?.(payload);
    hub.emit('snapshot', payload);
    return payload;
  };

  const pause = () => {
    const wasPlaying = isPlaying;
    isPlaying = false;
    stepBudget = 0;

    if (frameHandle != null) {
      cancelFrame(frameHandle);
      frameHandle = null;
    }

    if (wasPlaying) {
      hub.emit('pause', lastSnapshot);
    }
  };

  const runStep = (overrideAction, reason = 'tick') => {
    if (typeof grid?.step !== 'function') {
      return null;
    }

    const transition = grid.step(agent, overrideAction);
    const payload = broadcast(transition, reason);

    hub.emit(reason, payload);

    if (transition?.done) {
      pause();
      hub.emit('complete', payload);
    }

    return payload;
  };

  const frame = () => {
    if (!isPlaying) {
      return;
    }

    frameHandle = requestFrame(frame);

    stepBudget += speedMultiplier;
    let stepsThisFrame = 0;
    const maxSteps = Math.max(1, Math.ceil(speedMultiplier * 4));

    while (stepBudget >= 1 && isPlaying) {
      stepBudget -= 1;
      stepsThisFrame += 1;

      const payload = runStep(undefined, 'tick');
      if (!payload || payload.done) {
        break;
      }

      if (stepsThisFrame >= maxSteps) {
        stepBudget = 0;
        break;
      }
    }
  };

  const play = () => {
    if (isPlaying) {
      return;
    }

    if (typeof grid?.isDone === 'function' && grid.isDone()) {
      reset();
    }

    isPlaying = true;
    stepBudget = 0;
    frameHandle = requestFrame(frame);
    hub.emit('play', lastSnapshot);
  };

  const step = (payload) => {
    const overrideAction = coerceAction(payload);
    return runStep(overrideAction, 'step');
  };

  const reset = (options = {}) => {
    pause();

    const state =
      typeof grid?.reset === 'function' ? grid.reset(options) : grid?.getState?.(options);
    const legalActions =
      typeof grid?.getLegalActions === 'function' ? grid.getLegalActions() : [];
    const observation = state ? { ...state, legalActions } : null;

    if (typeof agent?.init === 'function') {
      agent.init({ observation, options });
    } else if (observation && typeof agent?.sense === 'function') {
      agent.sense(observation);
    }

    const transition = {
      action: 'reset',
      reward: 0,
      tile: null,
      done: Boolean(state?.done),
      legalActions,
      previousLegalActions: legalActions,
      state,
      previousState: state,
      observation
    };

    const payload = broadcast(transition, 'reset');
    hub.emit('reset', payload);
    return payload;
  };

  const setSpeed = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      return;
    }

    speedMultiplier = Math.max(MIN_SPEED, numeric);
    hub.emit('speed', { speed: speedMultiplier, snapshot: lastSnapshot });
  };

  controls?.on?.('play', play);
  controls?.on?.('pause', pause);
  controls?.on?.('step', step);
  controls?.on?.('reset', reset);
  controls?.on?.('speed', setSpeed);

  return {
    play,
    pause,
    step,
    reset,
    setSpeed,
    on: hub.on,
    off: hub.off,
    emit: hub.emit,
    isPlaying: () => isPlaying,
    getSpeed: () => speedMultiplier,
    getSnapshot: () => lastSnapshot
  };
}
