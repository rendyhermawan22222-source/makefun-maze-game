// Maze generation and pathfinding: a braided recursive-backtracker labyrinth
// per district, with the exit, brass keys, tide gates, sluices, relics, shrines,
// keepers and flood inlets placed by BFS distance so every run is solvable —
// the keys for the gate on the escape route always lie before that gate.

import { rngInt, rngShuffle } from './random.js';

export const WALL = 1;
export const FLOOR = 0;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function cellKey(x, y) { return x + ',' + y; }
export function inBounds(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid[0].length && y < grid.length;
}
export function isFloor(grid, x, y) {
  return inBounds(grid, x, y) && grid[y][x] === FLOOR;
}

export function generateMaze(rng, cols, rows, braidChance) {
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = DIRS
      .map(([dx, dy]) => [cx + dx * 2, cy + dy * 2])
      .filter(([x, y]) => x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && grid[y][x] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny] = options[Math.floor(rng() * options.length)];
    grid[(cy + ny) / 2][(cx + nx) / 2] = FLOOR;
    grid[ny][nx] = FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: knock through some dead-end walls so loops give the flood — and the
  // player — more than one way around. A wrong turn should cost time, not end a run.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== WALL) continue;
      const horiz = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
      const vert = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR;
      if ((horiz || vert) && rng() < braidChance) grid[y][x] = FLOOR;
    }
  }
  return grid;
}

// BFS distances over floor cells. `blocked` is an optional Set of "x,y" keys
// (closed tide gates) treated as walls.
export function bfsDistances(grid, sx, sy, blocked) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  if (!isFloor(grid, sx, sy)) return dist;
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!isFloor(grid, nx, ny) || dist[ny][nx] !== -1) continue;
      if (blocked && blocked.has(cellKey(nx, ny))) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest path as a list of cells (start excluded, goal included), or null.
export function findPath(grid, sx, sy, gx, gy, blocked) {
  if (!isFloor(grid, gx, gy)) return null;
  if (blocked && blocked.has(cellKey(gx, gy))) return null;
  const rows = grid.length, cols = grid[0].length;
  const prev = new Map();
  const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const queue = [[sx, sy]];
  seen[sy][sx] = true;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!isFloor(grid, nx, ny) || seen[ny][nx]) continue;
      if (blocked && blocked.has(cellKey(nx, ny)) && !(nx === gx && ny === gy)) continue;
      seen[ny][nx] = true;
      prev.set(cellKey(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!seen[gy][gx]) return null;
  const path = [];
  let cur = [gx, gy];
  while (!(cur[0] === sx && cur[1] === sy)) {
    path.push(cur);
    cur = prev.get(cellKey(cur[0], cur[1]));
    if (!cur) return null;
  }
  return path.reverse();
}

export function lineOfSight(grid, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if (!isFloor(grid, x, y)) return false;
  }
  return true;
}

function floorCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++)
      if (grid[y][x] === FLOOR) cells.push([x, y]);
  return cells;
}

// Build one district: maze plus every placed thing, all reachable by design.
export function buildDistrict(rng, spec) {
  const grid = generateMaze(rng, spec.cols, spec.rows, 0.16);
  const start = [1, 1];
  const distFromStart = bfsDistances(grid, start[0], start[1], null);
  const cells = floorCells(grid).filter(([x, y]) => distFromStart[y][x] > 0);

  // Exit: among the farthest cells, prefer a corner-ish one so the run crosses the map.
  const byFar = cells.slice().sort((a, b) => distFromStart[b[1]][b[0]] - distFromStart[a[1]][a[0]]);
  const exit = byFar[rngInt(rng, 0, Math.min(6, byFar.length - 1))];
  const escapePath = findPath(grid, start[0], start[1], exit[0], exit[1], null) || [];
  const onEscape = new Set(escapePath.map(([x, y]) => cellKey(x, y)));

  const taken = new Set([cellKey(...start), cellKey(...exit)]);
  const claim = (cell) => { taken.add(cellKey(cell[0], cell[1])); return cell; };
  const free = (pool) => pool.filter(([x, y]) => !taken.has(cellKey(x, y)));

  // The one tide gate that bars the escape route, about 60% along it; its keys
  // are placed strictly before it. The other gates guard side passages.
  const gates = [];
  if (escapePath.length > 12) {
    const gateCell = escapePath[Math.floor(escapePath.length * 0.6)];
    gates.push({ x: gateCell[0], y: gateCell[1], open: false, onEscape: true });
    taken.add(cellKey(gateCell[0], gateCell[1]));
  }
  const gateDist = gates.length ? distFromStart[gates[0].y][gates[0].x] : Infinity;

  const shuffled = rngShuffle(rng, cells);
  const spread = (pool, count, minGap) => {
    const chosen = [];
    for (const cell of pool) {
      if (chosen.length >= count) break;
      if (taken.has(cellKey(cell[0], cell[1]))) continue;
      if (chosen.some(([x, y]) => Math.abs(x - cell[0]) + Math.abs(y - cell[1]) < minGap)) continue;
      chosen.push(claim(cell));
    }
    return chosen;
  };

  // Brass keys: at least two before the escape gate, the rest anywhere.
  const beforeGate = shuffled.filter(([x, y]) => distFromStart[y][x] < gateDist - 2 && distFromStart[y][x] > 4);
  const keys = spread(beforeGate, Math.min(2, spec.keys), 5)
    .concat(spread(shuffled.filter(([x, y]) => distFromStart[y][x] > 4), spec.keys - 2, 4))
    .map(([x, y]) => ({ x, y, taken: false }));

  // Extra tide gates on side corridors (never sealing the only route: the escape
  // path stays passable with every closed gate treated as a wall, bar its own).
  const sideCells = shuffled.filter(([x, y]) => !onEscape.has(cellKey(x, y)) && distFromStart[y][x] > 8);
  for (const [x, y] of spread(sideCells, spec.gates - gates.length, 7)) {
    gates.push({ x, y, open: false, onEscape: false });
  }

  // Sluices: chokepoint-ish corridor cells the player can close against the flood.
  const sluices = spread(shuffled.filter(([x, y]) => distFromStart[y][x] > 5), spec.sluices, 8)
    .map(([x, y]) => ({ x, y, closed: false }));

  // Shrines: one mid-map, one late — where carried relics are banked.
  const shrinePool = shuffled.filter(([x, y]) => {
    const d = distFromStart[y][x];
    return d > escapePath.length * 0.3 && d < escapePath.length * 1.15;
  });
  const shrines = spread(shrinePool, 2, 10).map(([x, y]) => ({ x, y }));

  // Relics favour dead ends and far corners: worth the detour, risky to carry.
  const deadEnds = cells.filter(([x, y]) =>
    DIRS.filter(([dx, dy]) => isFloor(grid, x + dx, y + dy)).length === 1);
  const relicPool = rngShuffle(rng, deadEnds).concat(shuffled.filter(([x, y]) => distFromStart[y][x] > 10));
  const relics = spread(relicPool, spec.relics, 4).map(([x, y]) => ({ x, y, taken: false }));

  // Lantern-keepers wait off the escape route; escort them to a shrine or the exit.
  const keepers = spread(shuffled.filter(([x, y]) => distFromStart[y][x] > 9), spec.keepers, 9)
    .map(([x, y]) => ({ x, y, state: 'waiting', trailIndex: 0 }));

  // Flood inlets: floor cells touching the outer wall, spread around the rim.
  const inlets = [];
  const rim = shuffled.filter(([x, y]) =>
    x === 1 || y === 1 || x === spec.cols - 2 || y === spec.rows - 2);
  for (const [x, y] of rim) {
    if (inlets.length >= 4) break;
    if (Math.abs(x - start[0]) + Math.abs(y - start[1]) < 6) continue;
    if (inlets.some(([ix, iy]) => Math.abs(ix - x) + Math.abs(iy - y) < 9)) continue;
    inlets.push([x, y]);
  }
  if (!inlets.length) inlets.push([spec.cols - 2, 1]);

  // Warden posts: far from the start, spread out.
  const wardenPosts = spread(shuffled.filter(([x, y]) => distFromStart[y][x] > escapePath.length * 0.45), spec.wardens, 8);

  return {
    grid, cols: spec.cols, rows: spec.rows, start, exit, escapePath,
    keys, gates, sluices, shrines, relics, keepers, inlets, wardenPosts,
    floorCount: cells.length + 1,
  };
}
