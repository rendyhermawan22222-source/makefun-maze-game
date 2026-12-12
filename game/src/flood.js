// The tide: flood water spreads cell by cell from the rim inlets through open
// corridors. A closed sluice is a wall to water (but not to the player), so
// working the sluices genuinely redraws which streets drown first. The tide
// front advances on a timer; the gauge and the blue creep on the minimap are
// this simulation, not decoration.

import { DIRS, isFloor, cellKey } from './maze.js';

// Distance (in cells) from the nearest inlet, water flowing only through floor
// cells that no closed sluice bars. Recomputed whenever a sluice is worked.
export function floodDistances(district) {
  const { grid, cols, rows, sluices, inlets } = district;
  const barred = new Set(sluices.filter((s) => s.closed).map((s) => cellKey(s.x, s.y)));
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [];
  for (const [x, y] of inlets) {
    if (isFloor(grid, x, y) && dist[y][x] === -1 && !barred.has(cellKey(x, y))) {
      dist[y][x] = 0;
      queue.push([x, y]);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!isFloor(grid, nx, ny) || dist[ny][nx] !== -1) continue;
      if (barred.has(cellKey(nx, ny))) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  let maxDist = 0;
  for (const row of dist) for (const d of row) if (d > maxDist) maxDist = d;
  return { dist, maxDist };
}

export class Tide {
  constructor(district, secondsToFullFlood) {
    this.district = district;
    this.secondsToFullFlood = secondsToFullFlood;
    this.elapsed = 0;
    this.recompute();
  }

  recompute() {
    const { dist, maxDist } = floodDistances(this.district);
    this.dist = dist;
    this.maxDist = Math.max(1, maxDist);
  }

  // 0 = dry city, 1 = every reachable corridor under water.
  get fraction() {
    return Math.min(1, this.elapsed / this.secondsToFullFlood);
  }

  // How far the water has crept, measured in flood-distance cells.
  get front() {
    return this.fraction * (this.maxDist + 2);
  }

  advance(dt) {
    this.elapsed += dt;
  }

  drain(seconds) {
    this.elapsed = Math.max(0, this.elapsed - seconds);
  }

  isFlooded(x, y) {
    const d = this.dist[y] && this.dist[y][x];
    return d !== undefined && d !== -1 && d < this.front;
  }

  // Depth 0..1 at a cell: just-wet at the front, deep well behind it.
  depthAt(x, y) {
    if (!this.isFlooded(x, y)) return 0;
    return Math.min(1, 0.35 + (this.front - this.dist[y][x]) / 14);
  }

  // Cells the tideglass perk warns about: dry now, wet within `cells` of front.
  willFloodSoon(x, y, cells) {
    const d = this.dist[y] && this.dist[y][x];
    return d !== undefined && d !== -1 && d >= this.front && d < this.front + cells;
  }

  floodedCount() {
    let n = 0;
    for (const row of this.dist) for (const d of row) if (d !== -1 && d < this.front) n++;
    return n;
  }

  secondsLeft() {
    return Math.max(0, this.secondsToFullFlood - this.elapsed);
  }
}
