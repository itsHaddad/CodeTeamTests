const FRAME_MS = 16;

export function createGameLoop({ grid, agent, renderer, controls } = {}) {
  let isPlaying = false;
  let speedMultiplier = 1;
  let frameHandle = null;

  const tick = () => {
    if (!isPlaying) {
      return;
    }

    if (typeof grid?.step === 'function') {
      const transition = grid.step(agent);
      renderer?.render?.(transition);
    }

    frameHandle = setTimeout(tick, FRAME_MS / speedMultiplier);
  };

  const play = () => {
    if (isPlaying) {
      return;
    }

    isPlaying = true;
    tick();
  };

  const pause = () => {
    isPlaying = false;
    if (frameHandle) {
      clearTimeout(frameHandle);
      frameHandle = null;
    }
  };

  const step = () => {
    if (typeof grid?.step === 'function') {
      const transition = grid.step(agent);
      renderer?.render?.(transition);
    }
  };

  const reset = () => {
    pause();
    grid?.reset?.();
    renderer?.render?.(grid?.getState?.());
  };

  const setSpeed = (value) => {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
      speedMultiplier = numeric;
    }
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
    isPlaying: () => isPlaying,
    getSpeed: () => speedMultiplier
  };
}
