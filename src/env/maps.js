import { createRng, DEFAULT_SEED } from '../engine/rng.js';

export const TILE_TYPES = Object.freeze({
  EMPTY: 'empty',
  WALL: 'wall',
  REWARD: 'reward',
  HAZARD: 'hazard'
});

export const DEFAULT_MAP_OPTIONS = Object.freeze({
  width: 15,
  height: 10,
  wallDensity: 0.18,
  rewardDensity: 0.06,
  hazardDensity: 0.05,
  minRewardCount: 3,
  minHazardCount: 2,
  borderWalls: true,
  ensureReachableFraction: 0.5
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const pointKey = (x, y) => `${x},${y}`;

const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const createEmptyTiles = (width, height, fill = TILE_TYPES.EMPTY) =>
  Array.from({ length: height }, () => Array.from({ length: width }, () => fill));

const isBorder = (width, height, x, y) => x === 0 || y === 0 || x === width - 1 || y === height - 1;

const isWalkableTile = (tile) => tile !== TILE_TYPES.WALL;

const clonePoint = ({ x, y }) => ({ x, y });

const cloneTiles = (tiles) => tiles.map((row) => [...row]);

const applyBorderWalls = (tiles) => {
  const height = tiles.length;
  const width = height ? tiles[0].length : 0;

  if (height === 0 || width === 0) {
    return;
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isBorder(width, height, x, y)) {
        tiles[y][x] = TILE_TYPES.WALL;
      }
    }
  }
};

const collectAvailablePositions = (tiles) => {
  const positions = [];
  for (let y = 0; y < tiles.length; y += 1) {
    for (let x = 0; x < tiles[y].length; x += 1) {
      if (tiles[y][x] !== TILE_TYPES.WALL) {
        positions.push({ x, y });
      }
    }
  }
  return positions;
};

const placeTiles = (rng, tiles, availablePositions, tileType, requestedCount) => {
  if (requestedCount <= 0) {
    return [];
  }

  const placed = [];
  let remaining = Math.min(requestedCount, availablePositions.length);

  while (remaining > 0 && availablePositions.length > 0) {
    const index = rng.nextInt(availablePositions.length);
    const [position] = availablePositions.splice(index, 1);
    tiles[position.y][position.x] = tileType;
    placed.push(position);
    remaining -= 1;
  }

  return placed;
};

const countTiles = (tiles) => {
  const counts = {
    [TILE_TYPES.EMPTY]: 0,
    [TILE_TYPES.WALL]: 0,
    [TILE_TYPES.REWARD]: 0,
    [TILE_TYPES.HAZARD]: 0
  };

  for (const row of tiles) {
    for (const tile of row) {
      if (counts[tile] !== undefined) {
        counts[tile] += 1;
      }
    }
  }

  return counts;
};

export function floodFillReachableTiles(tiles, start) {
  const height = tiles.length;
  const width = height ? tiles[0].length : 0;

  const reachable = new Set();

  if (
    width === 0 ||
    height === 0 ||
    !start ||
    start.x < 0 ||
    start.x >= width ||
    start.y < 0 ||
    start.y >= height
  ) {
    return { reachable, reachableCount: 0, freeCount: 0, ratio: 1 };
  }

  const freeCount = tiles.reduce(
    (total, row) => total + row.reduce((rowTotal, tile) => rowTotal + (isWalkableTile(tile) ? 1 : 0), 0),
    0
  );

  if (!isWalkableTile(tiles[start.y][start.x])) {
    return { reachable, reachableCount: 0, freeCount, ratio: freeCount === 0 ? 1 : 0 };
  }

  const queue = [{ x: start.x, y: start.y }];
  reachable.add(pointKey(start.x, start.y));

  while (queue.length > 0) {
    const { x, y } = queue.shift();
    const neighbours = [
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 }
    ];

    for (const neighbour of neighbours) {
      if (
        neighbour.x < 0 ||
        neighbour.x >= width ||
        neighbour.y < 0 ||
        neighbour.y >= height ||
        !isWalkableTile(tiles[neighbour.y][neighbour.x])
      ) {
        continue;
      }

      const key = pointKey(neighbour.x, neighbour.y);
      if (reachable.has(key)) {
        continue;
      }

      reachable.add(key);
      queue.push(neighbour);
    }
  }

  const reachableCount = reachable.size;
  const ratio = freeCount === 0 ? 1 : reachableCount / freeCount;

  return { reachable, reachableCount, freeCount, ratio };
}

const ensureReachability = (tiles, start, options, interiorWalls) => {
  const targetRatio = clamp(options.ensureReachableFraction, 0, 1);
  let analysis = floodFillReachableTiles(tiles, start);

  if (analysis.ratio >= targetRatio) {
    return analysis;
  }

  const mutableWalls = interiorWalls
    .filter((position) => !options.borderWalls || !isBorder(options.width, options.height, position.x, position.y))
    .sort((a, b) => manhattan(a, start) - manhattan(b, start));

  for (const wall of mutableWalls) {
    tiles[wall.y][wall.x] = TILE_TYPES.EMPTY;
    analysis = floodFillReachableTiles(tiles, start);
    if (analysis.ratio >= targetRatio) {
      return analysis;
    }
  }

  for (let y = 0; y < tiles.length; y += 1) {
    for (let x = 0; x < tiles[y].length; x += 1) {
      if (
        tiles[y][x] === TILE_TYPES.WALL &&
        (!options.borderWalls || !isBorder(options.width, options.height, x, y))
      ) {
        tiles[y][x] = TILE_TYPES.EMPTY;
      }
    }
  }

  analysis = floodFillReachableTiles(tiles, start);
  return analysis;
};

const normalizeOptions = (overrides = {}) => {
  const width = Math.max(3, Math.floor(overrides.width ?? DEFAULT_MAP_OPTIONS.width));
  const height = Math.max(3, Math.floor(overrides.height ?? DEFAULT_MAP_OPTIONS.height));
  const borderWalls = overrides.borderWalls ?? DEFAULT_MAP_OPTIONS.borderWalls;

  const rewardDensity = clamp(
    Number.isFinite(overrides.rewardDensity) ? overrides.rewardDensity : DEFAULT_MAP_OPTIONS.rewardDensity,
    0,
    1
  );
  const hazardDensity = clamp(
    Number.isFinite(overrides.hazardDensity) ? overrides.hazardDensity : DEFAULT_MAP_OPTIONS.hazardDensity,
    0,
    1
  );
  const wallDensity = clamp(
    Number.isFinite(overrides.wallDensity) ? overrides.wallDensity : DEFAULT_MAP_OPTIONS.wallDensity,
    0,
    0.6
  );

  const ensureReachableFraction = clamp(
    overrides.ensureReachableFraction ?? DEFAULT_MAP_OPTIONS.ensureReachableFraction,
    0,
    1
  );

  const minRewardCount = Math.max(
    0,
    Math.floor(overrides.minRewardCount ?? DEFAULT_MAP_OPTIONS.minRewardCount)
  );
  const minHazardCount = Math.max(
    0,
    Math.floor(overrides.minHazardCount ?? DEFAULT_MAP_OPTIONS.minHazardCount)
  );

  const interiorCells =
    borderWalls && width > 2 && height > 2 ? (width - 2) * (height - 2) : width * height;

  const rewardCount =
    overrides.rewardCount != null
      ? Math.max(0, Math.floor(overrides.rewardCount))
      : Math.max(minRewardCount, Math.round(interiorCells * rewardDensity));
  const hazardCount =
    overrides.hazardCount != null
      ? Math.max(0, Math.floor(overrides.hazardCount))
      : Math.max(minHazardCount, Math.round(interiorCells * hazardDensity));
  const wallCount =
    overrides.wallCount != null
      ? Math.max(0, Math.floor(overrides.wallCount))
      : Math.round(interiorCells * wallDensity);

  return {
    width,
    height,
    borderWalls,
    rewardCount,
    hazardCount,
    wallCount,
    rewardDensity,
    hazardDensity,
    wallDensity,
    minRewardCount,
    minHazardCount,
    ensureReachableFraction
  };
};

const finaliseDescriptor = (tiles, agentStart, seed, options, reachability) => {
  const counts = countTiles(tiles);

  return {
    width: options.width,
    height: options.height,
    tiles: cloneTiles(tiles),
    agentStart: clonePoint(agentStart),
    seed,
    metadata: {
      origin: 'procedural',
      reachableFraction: reachability.ratio,
      reachableTiles: reachability.reachableCount,
      freeTiles: reachability.freeCount,
      tileCounts: counts,
      options
    }
  };
};

export function createMapFactory(rngInstance) {
  const fallbackRng = rngInstance ?? createRng(DEFAULT_SEED);

  const create = (overrides = {}) => {
    const options = normalizeOptions(overrides);
    const rng = overrides.rng ?? fallbackRng;

    if (!rng || typeof rng.nextInt !== 'function' || typeof rng.random !== 'function') {
      throw new Error('Map factory requires an RNG supporting nextInt/random');
    }

    let appliedSeed = null;
    if (overrides.seed != null && typeof rng.setSeed === 'function') {
      appliedSeed = rng.setSeed(overrides.seed);
    }

    const recordedSeed =
      appliedSeed ?? (typeof rng.seed === 'number' ? rng.seed : fallbackRng.seed ?? null);

    const tiles = createEmptyTiles(options.width, options.height);

    if (options.borderWalls) {
      applyBorderWalls(tiles);
    }

    const availablePositions = collectAvailablePositions(tiles);

    if (availablePositions.length === 0) {
      const safeStart = { x: 0, y: 0 };
      tiles[safeStart.y][safeStart.x] = TILE_TYPES.EMPTY;
      const reachability = floodFillReachableTiles(tiles, safeStart);
      return finaliseDescriptor(tiles, safeStart, recordedSeed, options, reachability);
    }

    const agentIndex = rng.nextInt(availablePositions.length);
    const agentStart = availablePositions.splice(agentIndex, 1)[0];

    let slots = availablePositions.length;

    const rewardCount = Math.min(options.rewardCount, Math.max(0, slots));
    slots -= rewardCount;
    const hazardCount = Math.min(options.hazardCount, Math.max(0, slots));
    slots -= hazardCount;
    const wallCount = Math.min(options.wallCount, Math.max(0, slots));

    const rewardPositions = placeTiles(rng, tiles, availablePositions, TILE_TYPES.REWARD, rewardCount);
    const hazardPositions = placeTiles(rng, tiles, availablePositions, TILE_TYPES.HAZARD, hazardCount);
    const wallPositions = placeTiles(rng, tiles, availablePositions, TILE_TYPES.WALL, wallCount);

    // Ensure the agent start tile remains walkable.
    tiles[agentStart.y][agentStart.x] = TILE_TYPES.EMPTY;

    const reachability = ensureReachability(tiles, agentStart, options, wallPositions);

    const descriptor = finaliseDescriptor(tiles, agentStart, recordedSeed, options, reachability);

    descriptor.metadata.features = {
      rewards: rewardPositions.length,
      hazards: hazardPositions.length,
      walls: descriptor.metadata.tileCounts[TILE_TYPES.WALL]
    };

    return descriptor;
  };

  return {
    create,
    getDefaultOptions: () => ({ ...DEFAULT_MAP_OPTIONS }),
    createDefaultDescriptor: () => create({ ...DEFAULT_MAP_OPTIONS, seed: DEFAULT_SEED })
  };
}

export function createDefaultMapDescriptor() {
  const factory = createMapFactory(createRng(DEFAULT_SEED));
  return factory.create({ ...DEFAULT_MAP_OPTIONS, seed: DEFAULT_SEED });
}
