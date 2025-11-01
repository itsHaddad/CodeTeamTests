const CONTROL_IDS = {
  seed: 'seed-input',
  width: 'width-input',
  height: 'height-input',
  speed: 'speed-input',
  play: 'play-button',
  pause: 'pause-button',
  step: 'step-button',
  reset: 'reset-button'
};

const createEmitter = () => {
  const listeners = new Map();

  return {
    on(event, handler) {
      if (!listeners.has(event)) {
        listeners.set(event, new Set());
      }
      listeners.get(event).add(handler);
    },
    off(event, handler) {
      listeners.get(event)?.delete(handler);
    },
    emit(event, payload) {
      listeners.get(event)?.forEach((handler) => handler(payload));
    }
  };
};

export function createControls({ form = document.getElementById('control-form') } = {}) {
  const emitter = createEmitter();
  if (!form) {
    return {
      on: emitter.on,
      off: emitter.off,
      emit: emitter.emit,
      readValues: () => ({})
    };
  }

  form.addEventListener('submit', (event) => event.preventDefault());

  const get = (id) => form.querySelector(`#${CONTROL_IDS[id]}`);

  const wireButton = (id, eventName) => {
    const element = get(id);
    element?.addEventListener('click', () => emitter.emit(eventName));
  };

  wireButton('play', 'play');
  wireButton('pause', 'pause');
  wireButton('step', 'step');
  wireButton('reset', 'reset');

  const speedInput = get('speed');
  speedInput?.addEventListener('input', (event) => {
    emitter.emit('speed', Number(event.target.value));
  });

  return {
    on: emitter.on,
    off: emitter.off,
    emit: emitter.emit,
    readValues() {
      return {
        seed: Number(get('seed')?.value ?? 0),
        width: Number(get('width')?.value ?? 0),
        height: Number(get('height')?.value ?? 0),
        speed: Number(get('speed')?.value ?? 1)
      };
    }
  };
}
