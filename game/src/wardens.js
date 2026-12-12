// Wardens of the drowned city: brass-masked patrols that walk seeded beats,
// notice the lantern when it crosses their sight line, and hunt by BFS through
// the corridors (never through walls, never through a closed tide gate). Deep
// flood slows them too — the tide is a tool, not only a clock.

import { findPath, lineOfSight, cellKey } from './maze.js';
import { WARDEN } from './config.js';

export class Warden {
  constructor(x, y, rng) {
    this.x = x; this.y = y;           // continuous position, in cells
    this.homeX = x; this.homeY = y;
    this.state = 'patrol';            // patrol | chase | return
    this.path = [];
    this.repathIn = 0;
    this.notice = 0;                  // 0..1, fills in sight, drains out of it
    this.phase = rng() * Math.PI * 2;
    this.facing = 1;
  }

  cellX() { return Math.round(this.x); }
  cellY() { return Math.round(this.y); }

  update(dt, ctx) {
    const { district, player, tide, rng, difficulty, noticeMul } = ctx;
    const blocked = new Set(district.gates.filter((g) => !g.open).map((g) => cellKey(g.x, g.y)));
    const dx = player.x - this.x, dy = player.y - this.y;
    const distToPlayer = Math.hypot(dx, dy);
    const sees = distToPlayer < WARDEN.sightCells &&
      lineOfSight(district.grid, this.cellX(), this.cellY(), Math.round(player.x), Math.round(player.y));

    if (sees) this.notice = Math.min(1, this.notice + dt * 1.6 * noticeMul);
    else this.notice = Math.max(0, this.notice - dt * 0.35);
    if (this.notice >= 1) this.state = 'chase';
    else if (this.state === 'chase' && this.notice <= 0) this.state = 'return';

    this.repathIn -= dt;
    if (this.repathIn <= 0) {
      this.repathIn = this.state === 'chase' ? 0.45 : 1.4;
      let goal = null;
      if (this.state === 'chase') goal = [Math.round(player.x), Math.round(player.y)];
      else if (this.state === 'return') goal = [this.homeX, this.homeY];
      else if (!this.path.length) goal = this.pickBeat(district, rng);
      if (goal) {
        const path = findPath(district.grid, this.cellX(), this.cellY(), goal[0], goal[1], blocked);
        if (path) this.path = path;
      }
      if (this.state === 'return' && this.cellX() === this.homeX && this.cellY() === this.homeY) {
        this.state = 'patrol';
      }
    }

    let speed = (this.state === 'chase' ? WARDEN.chaseCellsPerSecond : WARDEN.patrolCellsPerSecond)
      * difficulty.wardenMul;
    if (tide.isFlooded(this.cellX(), this.cellY())) speed *= 0.55;

    let remaining = speed * dt;
    while (remaining > 0 && this.path.length) {
      const [tx, ty] = this.path[0];
      const vx = tx - this.x, vy = ty - this.y;
      const d = Math.hypot(vx, vy);
      if (d < 0.02) { this.path.shift(); continue; }
      const step = Math.min(d, remaining);
      this.x += (vx / d) * step;
      this.y += (vy / d) * step;
      if (Math.abs(vx) > 0.01) this.facing = vx > 0 ? 1 : -1;
      remaining -= step;
      if (step >= d) this.path.shift();
    }
    return distToPlayer < WARDEN.catchCells && this.state === 'chase';
  }

  pickBeat(district, rng) {
    // A patrol beat: a floor cell a short walk from home.
    for (let tries = 0; tries < 24; tries++) {
      const x = this.homeX + Math.round((rng() - 0.5) * 14);
      const y = this.homeY + Math.round((rng() - 0.5) * 10);
      if (district.grid[y] && district.grid[y][x] === 0) return [x, y];
    }
    return [this.homeX, this.homeY];
  }
}

export function spawnWardens(district, rng) {
  return district.wardenPosts.map(([x, y]) => new Warden(x, y, rng));
}
