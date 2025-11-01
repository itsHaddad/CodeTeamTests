const PATTERN_MAP = Object.freeze({
  play: [/play|resume|start|run/i],
  pause: [/pause|stop|halt/i],
  step: [/step|advance|tick/i],
  reset: [/reset|restart|init/i],
  seed: [/seed|random/i],
  size: [/size|dimension|map|grid/i],
  speed: [/speed|rate|tempo/i]
});

const MIN_DIMENSION = 4;
const MAX_DIMENSION = 64;
const MIN_SPEED = 0.1;
const MAX_SPEED = 8;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const toNumber = (value, fallback) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

const findMatch = (handlers, patterns) => {
  for (const [name, fn] of Object.entries(handlers)) {
    if (typeof fn !== 'function') {
      continue;
    }
    if (patterns.some((pattern) => pattern.test(name))) {
      return fn;
    }
  }
  return null;
};

const requiredById = (id) => {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`[controls] missing element #${id}`);
  }
  return element;
};

const requiredByAction = (action) => {
  const element = document.querySelector(`[data-action="${action}"]`);
  if (!element) {
    throw new Error(`[controls] missing control button [data-action="${action}"]`);
  }
  return element;
};

const formatReward = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return '0.00';
  }
  return numeric.toFixed(2);
};

const formatAction = (value) => {
  if (value == null) {
    return '—';
  }
  return String(value);
};

export function createControls({ defaults = {} } = {}) {
  const seedInput = requiredById('seed-input');
  const widthInput = requiredById('width-input');
  const heightInput = requiredById('height-input');
  const speedInput = requiredById('speed-input');

  const playButton = requiredByAction('play');
  const pauseButton = requiredByAction('pause');
  const stepButton = requiredByAction('step');
  const resetButton = requiredByAction('reset');

  const telemetryStep = requiredById('telemetry-step');
  const telemetryReward = requiredById('telemetry-reward');
  const telemetryAction = requiredById('telemetry-action');
  const telemetryTickRate = requiredById('telemetry-tick-rate');

  const listenerCleanup = [];

  const addListener = (element, type, handler) => {
    element.addEventListener(type, handler);
    listenerCleanup.push(() => element.removeEventListener(type, handler));
  };

  const fallbackDefaults = {
    seed: Math.floor(Number(defaults.seed ?? seedInput.value ?? 1234)),
    width: Math.floor(Number(defaults.width ?? widthInput.value ?? 12)),
    height: Math.floor(Number(defaults.height ?? heightInput.value ?? 8)),
    speed: Number(defaults.speed ?? speedInput.value ?? 1)
  };

  const clampDimension = (value, fallback) =>
    clamp(Math.floor(toNumber(value, fallback)), MIN_DIMENSION, MAX_DIMENSION);
  const clampSpeed = (value) => clamp(Number(value) || fallbackDefaults.speed, MIN_SPEED, MAX_SPEED);

  const current = {
    seed: clamp(Math.floor(fallbackDefaults.seed), Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
    width: clampDimension(fallbackDefaults.width, 12),
    height: clampDimension(fallbackDefaults.height, 8),
    speed: clampSpeed(fallbackDefaults.speed)
  };

  seedInput.value = current.seed;
  widthInput.value = current.width;
  heightInput.value = current.height;
  speedInput.value = current.speed;

  const updateTickRate = (value) => {
    const numeric = Number(value);
    telemetryTickRate.textContent = Number.isFinite(numeric) ? `${numeric.toFixed(1)}x` : '1.0x';
  };

  updateTickRate(current.speed);

  let handlers = {};
  let fallbackHandlers = {};
  let loopRef = null;
  let playing = false;
  const legalActions = new Set();

  const setPlayingState = (nextPlaying) => {
    playing = Boolean(nextPlaying);
    playButton.disabled = playing;
    pauseButton.disabled = !playing;
    stepButton.disabled = playing || legalActions.size === 0;
    playButton.setAttribute('aria-pressed', playing ? 'true' : 'false');
    pauseButton.setAttribute('aria-pressed', playing ? 'false' : 'true');
  };

  const setLegalActions = (actions) => {
    legalActions.clear();
    if (Array.isArray(actions)) {
      actions.forEach((entry) => {
        if (typeof entry === 'string') {
          legalActions.add(entry);
        } else if (entry && typeof entry.action === 'string') {
          legalActions.add(entry.action);
        }
      });
    }
    if (!playing) {
      stepButton.disabled = legalActions.size === 0;
    }
  };

  const updateTelemetry = (payload = {}) => {
    telemetryStep.textContent = String(payload.step ?? payload.turn ?? payload.state?.step ?? 0);
    telemetryReward.textContent = formatReward(
      payload.cumulativeReward ?? payload.totalReward ?? payload.reward ?? 0
    );
    telemetryAction.textContent = formatAction(
      payload.action ??
        payload.lastAction ??
        payload.detail?.action ??
        payload.transition?.action ??
        '—'
    );
    const speed = payload.speed ?? current.speed;
    current.speed = clampSpeed(speed);
    speedInput.value = current.speed;
    updateTickRate(current.speed);
  };

  const updateFromPayload = (payload = {}) => {
    const state = payload.state ?? payload.snapshot ?? null;

    if (payload.seed != null) {
      const numeric = Math.floor(Number(payload.seed));
      if (Number.isFinite(numeric)) {
        current.seed = numeric;
        seedInput.value = numeric;
      }
    } else if (state?.seed != null) {
      const numeric = Math.floor(Number(state.seed));
      if (Number.isFinite(numeric)) {
        current.seed = numeric;
        seedInput.value = numeric;
      }
    }

    if (payload.mapOptions?.width != null) {
      current.width = clampDimension(payload.mapOptions.width, current.width);
      widthInput.value = current.width;
    } else if (state?.width != null) {
      current.width = clampDimension(state.width, current.width);
      widthInput.value = current.width;
    }

    if (payload.mapOptions?.height != null) {
      current.height = clampDimension(payload.mapOptions.height, current.height);
      heightInput.value = current.height;
    } else if (state?.height != null) {
      current.height = clampDimension(state.height, current.height);
      heightInput.value = current.height;
    }

    if (payload.legalActions) {
      setLegalActions(payload.legalActions);
    }

    if (payload.speed != null) {
      current.speed = clampSpeed(payload.speed);
      speedInput.value = current.speed;
      updateTickRate(current.speed);
    }

    if (payload.playing != null) {
      setPlayingState(payload.playing);
    }

    updateTelemetry(payload);
  };

  const callHandler = (type, payload) => {
    const patterns = PATTERN_MAP[type] ?? [];
    const handler = findMatch(handlers, patterns);

    if (handler) {
      return handler(payload);
    }

    const fallback = fallbackHandlers[type];
    if (typeof fallback === 'function') {
      return fallback(payload);
    }

    if (!loopRef) {
      return undefined;
    }

    const loopFallbacks = {
      play: ['play', 'start', 'resume'],
      pause: ['pause', 'stop'],
      step: ['step', 'advance', 'tick'],
      reset: ['reset', 'restart', 'initialize', 'start'],
      seed: ['reset', 'restart'],
      size: ['reset', 'restart'],
      speed: ['setSpeed', 'updateSpeed', 'speed']
    };

    const candidates = loopFallbacks[type];
    if (!Array.isArray(candidates)) {
      return undefined;
    }

    for (const name of candidates) {
      if (typeof loopRef[name] === 'function') {
        return loopRef[name](payload);
      }
    }

    return undefined;
  };

  const makeSettings = () => ({
    seed: current.seed,
    width: current.width,
    height: current.height,
    speed: current.speed
  });

  addListener(playButton, 'click', (event) => {
    event.preventDefault();
    callHandler('play');
  });

  addListener(pauseButton, 'click', (event) => {
    event.preventDefault();
    callHandler('pause');
  });

  addListener(stepButton, 'click', (event) => {
    event.preventDefault();
    callHandler('step');
  });

  addListener(resetButton, 'click', (event) => {
    event.preventDefault();
    callHandler('reset', makeSettings());
  });

  addListener(seedInput, 'change', () => {
    current.seed = Math.floor(Number(seedInput.value)) || current.seed;
    callHandler('seed', current.seed);
  });

  const syncSize = () => {
    current.width = clampDimension(widthInput.value, current.width);
    current.height = clampDimension(heightInput.value, current.height);
    widthInput.value = current.width;
    heightInput.value = current.height;
    callHandler('size', { width: current.width, height: current.height });
  };

  addListener(widthInput, 'change', syncSize);
  addListener(heightInput, 'change', syncSize);

  const handleSpeed = () => {
    current.speed = clampSpeed(speedInput.value);
    speedInput.value = current.speed;
    updateTickRate(current.speed);
    callHandler('speed', current.speed);
  };

  addListener(speedInput, 'input', handleSpeed);
  addListener(speedInput, 'change', handleSpeed);

  const registerHandlers = (incoming = {}) => {
    handlers = { ...incoming };
    return () => {
      if (handlers === incoming) {
        handlers = {};
      }
    };
  };

  const destroy = () => {
    while (listenerCleanup.length) {
      const remove = listenerCleanup.pop();
      remove();
    }
    handlers = {};
    fallbackHandlers = {};
    loopRef = null;
  };

  const controlApi = {};
  const telemetry = {
    update: updateFromPayload,
    sync: updateFromPayload,
    reset: () =>
      updateFromPayload({
        step: 0,
        cumulativeReward: 0,
        action: '—',
        playing: false,
        speed: current.speed
      }),
    destroy
  };

  ['bind', 'bindHandlers', 'setHandlers', 'configure', 'register', 'attach'].forEach((name) => {
    controlApi[name] = registerHandlers;
  });

  ['sync', 'update', 'render', 'display', 'setSnapshot', 'setState', 'prepare'].forEach((name) => {
    controlApi[name] = (payload) => {
      updateFromPayload(payload);
      return payload;
    };
  });

  ['setPlaying', 'playing', 'setStatus', 'setPlayState'].forEach((name) => {
    controlApi[name] = (value) => {
      setPlayingState(Boolean(value));
    };
  });

  ['setLegalActions', 'legal', 'legalActions'].forEach((name) => {
    controlApi[name] = setLegalActions;
  });

  ['setSeed', 'seed'].forEach((name) => {
    controlApi[name] = (value) => {
      const numeric = Math.floor(Number(value));
      if (Number.isFinite(numeric)) {
        current.seed = numeric;
        seedInput.value = numeric;
      }
    };
  });

  ['setSize', 'setMapSize', 'setDimensions'].forEach((name) => {
    controlApi[name] = (value = {}) => {
      if (value.width != null) {
        current.width = clampDimension(value.width, current.width);
        widthInput.value = current.width;
      }
      if (value.height != null) {
        current.height = clampDimension(value.height, current.height);
        heightInput.value = current.height;
      }
    };
  });

  ['setSpeed', 'updateSpeed', 'speed'].forEach((name) => {
    controlApi[name] = (value) => {
      current.speed = clampSpeed(value);
      speedInput.value = current.speed;
      updateTickRate(current.speed);
    };
  });

  controlApi.getSettings = () => ({ ...makeSettings() });
  controlApi.settings = controlApi.getSettings;
  controlApi.destroy = destroy;
  controlApi.dispose = destroy;
  controlApi.teardown = destroy;

  setPlayingState(false);
  telemetry.reset();

  return {
    api: controlApi,
    telemetry,
    setLoop(loop) {
      loopRef = loop;
    },
    setFallbackHandlers(fallbacks = {}) {
      fallbackHandlers = { ...fallbacks };
    },
    getSettings: () => ({ ...makeSettings() }),
    syncSettings(next = {}) {
      if (next.seed != null) {
        const numeric = Math.floor(Number(next.seed));
        if (Number.isFinite(numeric)) {
          current.seed = numeric;
          seedInput.value = numeric;
        }
      }
      if (next.width != null) {
        current.width = clampDimension(next.width, current.width);
        widthInput.value = current.width;
      }
      if (next.height != null) {
        current.height = clampDimension(next.height, current.height);
        heightInput.value = current.height;
      }
      if (next.speed != null) {
        current.speed = clampSpeed(next.speed);
        speedInput.value = current.speed;
        updateTickRate(current.speed);
      }
    },
    destroy
  };
}
