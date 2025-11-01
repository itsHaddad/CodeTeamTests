import { createRng } from './engine/rng.js';
import { createGameLoop } from './engine/gameLoop.js';
import { createGridworld } from './env/gridworld.js';
import { createMapFactory } from './env/maps.js';
import { createRandomAgent } from './agent/randomAgent.js';
import { createCanvasRenderer } from './ui/canvasRenderer.js';
import { createControls } from './ui/controls.js';

/**
 * Placeholder bootstrap wiring the future game systems together. The helper
 * functions return lightweight shims so imports succeed before the full
 * implementation lands.
 */
export function bootstrap() {
  const rng = createRng();
  const maps = createMapFactory(rng);
  const grid = createGridworld({ maps, rng });
  const renderer = createCanvasRenderer({ canvas: document.getElementById('grid-canvas') });
  const controls = createControls({ form: document.getElementById('control-form') });
  const agent = createRandomAgent({ rng });

  const loop = createGameLoop({ grid, agent, renderer, controls });
  loop.pause();

  console.info('Gridworld Agent Playground scaffold ready.');
  return { rng, maps, grid, renderer, controls, agent, loop };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    bootstrap();
  });
} else {
  bootstrap();
}
