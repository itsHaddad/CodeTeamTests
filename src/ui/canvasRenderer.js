const DEFAULT_TILE_SIZE = 32;
const DEFAULT_BACKGROUND = '#050505';
const TILE_COLORS = Object.freeze({
  empty: '#1a1a1a',
  wall: '#39424e',
  reward: '#2ecc71',
  hazard: '#e74c3c',
  agent: '#f1c40f',
  unknown: '#7f8c8d'
});
const GRID_COLOR = 'rgba(255, 255, 255, 0.08)';

const normalizeState = (payload) => {
  if (!payload) {
    return null;
  }

  if (payload.state && typeof payload.state === 'object') {
    return payload.state;
  }

  return payload;
};

const getTiles = (state) => {
  if (Array.isArray(state.tiles)) {
    return state.tiles;
  }

  return [];
};

const getDimensions = (state, tiles) => {
  const height = state.height ?? tiles.length;
  const width = state.width ?? (tiles[0]?.length ?? 0);
  return { width, height };
};

const ensureCanvasSize = (canvas, width, height, tileSize, cache) => {
  const ratio = globalThis.devicePixelRatio ?? 1;

  if (cache.width === width && cache.height === height && cache.ratio === ratio) {
    return { cellWidth: canvas.width / width, cellHeight: canvas.height / height };
  }

  const cssWidth = Math.max(1, width * tileSize);
  const cssHeight = Math.max(1, height * tileSize);

  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  canvas.width = Math.max(1, Math.round(cssWidth * ratio));
  canvas.height = Math.max(1, Math.round(cssHeight * ratio));

  cache.width = width;
  cache.height = height;
  cache.ratio = ratio;

  return { cellWidth: canvas.width / width, cellHeight: canvas.height / height };
};

const drawGrid = (ctx, width, height, cellWidth, cellHeight) => {
  ctx.save();
  ctx.strokeStyle = GRID_COLOR;
  ctx.lineWidth = Math.max(1, Math.min(cellWidth, cellHeight) * 0.08);

  for (let x = 0; x <= width; x += 1) {
    const px = Math.round(x * cellWidth) + 0.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, height * cellHeight);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += 1) {
    const py = Math.round(y * cellHeight) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(width * cellWidth, py);
    ctx.stroke();
  }

  ctx.restore();
};

export function createCanvasRenderer(canvas, options = {}) {
  if (!canvas) {
    throw new Error('[canvasRenderer] canvas element is required');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('[canvasRenderer] unable to obtain 2d context');
  }

  ctx.imageSmoothingEnabled = false;
  canvas.style.imageRendering = 'pixelated';

  const tileSize = Math.max(8, Number(options.tileSize) || DEFAULT_TILE_SIZE);
  const background = options.background ?? DEFAULT_BACKGROUND;
  const showGrid = options.drawGrid !== false;

  let destroyed = false;
  const sizeCache = {
    width: 0,
    height: 0,
    ratio: globalThis.devicePixelRatio ?? 1
  };

  const clear = () => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  };

  const renderState = (payload) => {
    if (destroyed) {
      return;
    }

    const state = normalizeState(payload);
    if (!state) {
      clear();
      return;
    }

    const tiles = getTiles(state);
    if (!tiles.length) {
      clear();
      return;
    }

    const { width, height } = getDimensions(state, tiles);
    if (width <= 0 || height <= 0) {
      clear();
      return;
    }

    const { cellWidth, cellHeight } = ensureCanvasSize(canvas, width, height, tileSize, sizeCache);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < height; y += 1) {
      const row = tiles[y] ?? [];
      for (let x = 0; x < width; x += 1) {
        const tileType = row[x] ?? 'empty';
        ctx.fillStyle = TILE_COLORS[tileType] ?? TILE_COLORS.unknown;
        ctx.fillRect(
          Math.floor(x * cellWidth),
          Math.floor(y * cellHeight),
          Math.ceil(cellWidth),
          Math.ceil(cellHeight)
        );
      }
    }

    if (showGrid) {
      drawGrid(ctx, width, height, cellWidth, cellHeight);
    }

    const agent = state.agent ?? state.player ?? state.agentPosition ?? { x: 0, y: 0 };
    const agentX = ((agent.x ?? 0) + 0.5) * cellWidth;
    const agentY = ((agent.y ?? 0) + 0.5) * cellHeight;
    const radius = Math.min(cellWidth, cellHeight) * 0.35;

    ctx.fillStyle = TILE_COLORS.agent;
    ctx.beginPath();
    ctx.arc(agentX, agentY, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  const destroy = () => {
    destroyed = true;
    clear();
  };

  const api = {
    render: renderState,
    update: renderState,
    sync: renderState,
    prepare: renderState,
    reset: renderState,
    clear,
    destroy
  };

  return api;
}
