const DEFAULT_COLORS = {
  empty: '#222',
  wall: '#555',
  reward: '#2ecc71',
  hazard: '#e74c3c',
  agent: '#f1c40f'
};

export function createCanvasRenderer({ canvas, colors = DEFAULT_COLORS } = {}) {
  const ctx = canvas?.getContext?.('2d') ?? null;

  const render = (state) => {
    if (!ctx || !state) {
      return;
    }

    const { descriptor } = state;
    const width = descriptor?.width ?? 1;
    const height = descriptor?.height ?? 1;
    const tileWidth = canvas.width / width;
    const tileHeight = canvas.height / height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const tile = descriptor?.tiles?.[y]?.[x] ?? 'empty';
        ctx.fillStyle = colors[tile] ?? colors.empty;
        ctx.fillRect(x * tileWidth, y * tileHeight, tileWidth, tileHeight);
      }
    }

    const { agentPosition = { x: 0, y: 0 } } = state;
    ctx.fillStyle = colors.agent;
    ctx.beginPath();
    ctx.arc(
      agentPosition.x * tileWidth + tileWidth / 2,
      agentPosition.y * tileHeight + tileHeight / 2,
      Math.min(tileWidth, tileHeight) / 3,
      0,
      Math.PI * 2
    );
    ctx.fill();
  };

  const resize = () => {
    if (!canvas) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
  };

  return {
    render,
    resize
  };
}
