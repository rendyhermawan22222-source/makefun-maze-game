// World state and rules: the run itself. Movement, the tide clock, breath,
// brass keys and tide gates, sluices, carry-or-bank relics, keeper escorts,
// warden catches, perks between districts, feats and the season log.

import { DISTRICTS, DIFFICULTIES, PERKS, FEATS, SCORE, PLAYER } from './config.js';
import { makeRng, districtSeed, rngShuffle } from './random.js';
import { buildDistrict, findPath, cellKey, isFloor } from './maze.js';
import { Tide } from './flood.js';
import { spawnWardens } from './wardens.js';
import { sfx, setDroneTension } from './audio.js';

export function loadProfile() {
  const fresh = {
    cleared: 0, bestScore: 0, metrics: {}, featsDone: [], seasonLog: [], difficulty: 1,
  };
  try {
    const raw = localStorage.getItem('tidemark-labyrinth-v1');
    if (raw) return Object.assign(fresh, JSON.parse(raw));
  } catch (e) { /* storage may be unavailable; the run still works */ }
  return fresh;
}

export function saveProfile(profile) {
  try { localStorage.setItem('tidemark-labyrinth-v1', JSON.stringify(profile)); } catch (e) { /* ignore */ }
}

export class Game {
  constructor(baseSeed) {
    this.baseSeed = baseSeed;
    this.profile = loadProfile();
    this.screen = 'title'; // title | play | perk | results
    this.paused = false;
    this.helpOpen = false;
    this.districtIndex = 0;
    this.endlessRound = 0;
    this.perks = new Set();
    this.perkChoices = [];
    this.message = '';
    this.messageUntil = 0;
    this.now = 0;
    this.newFeats = [];
    this.resetRunTotals();
    this.startDistrict(0, true);
  }

  resetRunTotals() {
    this.totalScore = 0;
    this.ledger = [];
    this.runStats = { keys: 0, gates: 0, sluices: 0, banked: 0, keepers: 0, escapes: 0, steps: 0, time: 0 };
  }

  get difficulty() { return DIFFICULTIES[this.profile.difficulty]; }
  get spec() { return DISTRICTS[this.districtIndex]; }

  startDistrict(index, previewOnly) {
    this.districtIndex = index;
    const spec = this.spec;
    const seed = districtSeed(this.baseSeed, index, this.endlessRound);
    this.rng = makeRng(seed);
    this.district = buildDistrict(this.rng, spec);
    const tideSeconds = spec.tide / this.difficulty.tideMul;
    this.tide = new Tide(this.district, tideSeconds);
    this.wardens = spawnWardens(this.district, this.rng);
    this.player = {
      x: this.district.start[0], y: this.district.start[1],
      facing: 1, moving: false, flooded: false, invulnUntil: 0, trail: [],
    };
    this.hearts = PLAYER.hearts + (this.perks.has('heart') ? 1 : 0);
    this.breath = this.maxBreath();
    this.keysHeld = 0;
    this.carried = 0;
    this.clickPath = [];
    this.timeInDistrict = 0;
    this.stepsInDistrict = 0;
    this.floodSeconds = 0;
    this.lastCell = cellKey(this.district.start[0], this.district.start[1]);
    this.explored = Array.from({ length: spec.rows }, () => new Array(spec.cols).fill(false));
    this.exploredCount = 0;
    this.districtLedger = [];
    this.alarmPlayed = false;
    this.revealAroundPlayer();
    if (!previewOnly) {
      this.screen = 'play';
      this.say(spec.name + ' — find the coral beacon. The tide is coming.');
    }
  }

  maxBreath() {
    return PLAYER.breathSeconds * (this.perks.has('gills') ? 1.6 : 1);
  }

  carryMultiplier() {
    return 1 + this.carried + (this.perks.has('satchel') && this.carried > 0 ? 1 : 0);
  }

  carriedValue() {
    return this.carried * SCORE.shrineBankPerRelic * this.carryMultiplier();
  }

  liveScore() {
    return Math.round((this.totalScore + this.carriedValue()) * this.difficulty.scoreMul);
  }

  say(text, seconds) {
    this.message = text;
    this.messageUntil = this.now + (seconds || 4);
  }

  addScore(label, points) {
    if (!points) return;
    this.totalScore += points;
    this.districtLedger.push({ label, points });
  }

  bumpMetric(name, by) {
    const m = this.profile.metrics;
    m[name] = Math.max(m[name] || 0, (m[name] || 0) + (by || 0));
    if (name === 'maxCarry' || name === 'bestReveal') m[name] = Math.max(m[name] || 0, by || 0);
    for (const feat of FEATS) {
      if ((m[feat.metric] || 0) >= feat.target && !this.profile.featsDone.includes(feat.id)) {
        this.profile.featsDone.push(feat.id);
        this.newFeats.push(feat.name);
        this.say('FEAT — ' + feat.name + ': ' + feat.goal, 5);
      }
    }
  }

  revealAroundPlayer() {
    const radius = PLAYER.revealRadiusCells + (this.perks.has('lantern') ? 1.2 : 0);
    const px = Math.round(this.player.x), py = Math.round(this.player.y);
    const r = Math.ceil(radius);
    for (let y = py - r; y <= py + r; y++) {
      for (let x = px - r; x <= px + r; x++) {
        if (!this.explored[y] || this.explored[y][x] === undefined) continue;
        if (Math.hypot(x - this.player.x, y - this.player.y) > radius) continue;
        if (!this.explored[y][x]) { this.explored[y][x] = true; this.exploredCount++; }
      }
    }
  }

  revealPercent() {
    return Math.round((100 * this.exploredCount) / (this.spec.cols * this.spec.rows));
  }

  solidAt(x, y) {
    const cx = Math.round(x), cy = Math.round(y);
    if (!isFloor(this.district.grid, cx, cy)) return true;
    return this.district.gates.some((g) => !g.open && g.x === cx && g.y === cy);
  }

  // Circle-vs-walls movement, axis separated so corridors feel forgiving.
  movePlayer(dx, dy) {
    const r = 0.32;
    const tryMove = (nx, ny) => {
      for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) {
        if (this.solidAt(nx + ox, ny + oy)) return false;
      }
      return true;
    };
    if (tryMove(this.player.x + dx, this.player.y)) this.player.x += dx;
    if (tryMove(this.player.x, this.player.y + dy)) this.player.y += dy;
    if (dx) this.player.facing = dx > 0 ? 1 : -1;
  }

  setClickTarget(cellX, cellY) {
    const blocked = new Set(this.district.gates.filter((g) => !g.open).map((g) => cellKey(g.x, g.y)));
    const path = findPath(this.district.grid, Math.round(this.player.x), Math.round(this.player.y), cellX, cellY, blocked);
    if (path) { this.clickPath = path; return true; }
    // Clicking a closed gate you can afford: walk to it and it opens on touch.
    const gate = this.district.gates.find((g) => !g.open && g.x === cellX && g.y === cellY);
    if (gate) {
      const near = findPath(this.district.grid, Math.round(this.player.x), Math.round(this.player.y), cellX, cellY, null);
      if (near) { this.clickPath = near; return true; }
    }
    return false;
  }

  nearestSluice() {
    let best = null, bestD = 1.6;
    for (const s of this.district.sluices) {
      const d = Math.hypot(s.x - this.player.x, s.y - this.player.y);
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  workSluice() {
    const sluice = this.nearestSluice();
    if (!sluice) { this.say('No sluice within reach — stand beside its brass wheel and press E.'); return; }
    sluice.closed = !sluice.closed;
    this.tide.recompute();
    this.runStats.sluices++;
    this.bumpMetric('sluices', 1);
    this.addScore(sluice.closed ? 'Sluice closed against the tide' : 'Sluice opened', SCORE.sluice);
    if (sluice.closed && this.perks.has('sluice')) this.tide.drain(6);
    sfx.sluice();
    this.say(sluice.closed
      ? 'Sluice CLOSED — the flood must find another street.'
      : 'Sluice OPEN — water rushes through.');
  }

  update(dt, input) {
    this.now += dt;
    if (this.screen !== 'play' || this.paused || this.helpOpen) return;
    this.timeInDistrict += dt;
    this.runStats.time += dt;
    this.tide.advance(dt);
    setDroneTension(this.tide.fraction);
    if (this.tide.fraction > 0.75 && !this.alarmPlayed) {
      this.alarmPlayed = true;
      sfx.alarm();
      this.say('THE TIDE IS AT THE ROOFTOPS — run for the beacon!', 5);
    }

    // --- movement: keys beat click-path; either counts steps the same way
    let mx = input.x, my = input.y;
    if (mx || my) this.clickPath = [];
    else if (this.clickPath.length) {
      const [tx, ty] = this.clickPath[0];
      const vx = tx - this.player.x, vy = ty - this.player.y;
      if (Math.hypot(vx, vy) < 0.08) this.clickPath.shift();
      else { const d = Math.hypot(vx, vy); mx = vx / d; my = vy / d; }
    }
    const pCell = [Math.round(this.player.x), Math.round(this.player.y)];
    this.player.flooded = this.tide.isFlooded(pCell[0], pCell[1]);
    let speed = PLAYER.speedCellsPerSecond * (this.perks.has('boots') ? 1.12 : 1);
    if (this.player.flooded) speed *= PLAYER.floodedSpeedMul;
    this.player.moving = !!(mx || my);
    if (this.player.moving) {
      const norm = Math.hypot(mx, my) || 1;
      this.movePlayer((mx / norm) * speed * dt, (my / norm) * speed * dt);
    }
    const nowCell = cellKey(Math.round(this.player.x), Math.round(this.player.y));
    if (nowCell !== this.lastCell) {
      this.lastCell = nowCell;
      this.stepsInDistrict++;
      this.runStats.steps++;
      if (this.player.flooded) sfx.splash(); else sfx.step();
      this.player.trail.push([this.player.x, this.player.y]);
      if (this.player.trail.length > 240) this.player.trail.shift();
      this.revealAroundPlayer();
    }

    // --- breath: the flood is swimmable, briefly
    if (this.player.flooded) {
      this.floodSeconds += dt;
      this.breath -= dt;
      if (this.breath <= 0) return this.drown();
    } else {
      this.breath = Math.min(this.maxBreath(), this.breath + dt * 2.2);
    }

    this.collectThings();
    this.updateKeepers(dt);

    // --- wardens
    const noticeMul = this.perks.has('quiet') ? 0.6 : 1;
    for (const warden of this.wardens) {
      const caught = warden.update(dt, {
        district: this.district, player: this.player, tide: this.tide,
        rng: this.rng, difficulty: this.difficulty, noticeMul,
      });
      if (caught && this.now > this.player.invulnUntil) return this.caughtByWarden();
    }

    // --- exit beacon
    const [ex, ey] = this.district.exit;
    if (Math.hypot(ex - this.player.x, ey - this.player.y) < 0.55) this.escapeDistrict();
  }

  collectThings() {
    const magnet = this.perks.has('magnet') ? 1.7 : 0.62;
    for (const key of this.district.keys) {
      if (!key.taken && Math.hypot(key.x - this.player.x, key.y - this.player.y) < magnet) {
        key.taken = true;
        this.keysHeld++;
        this.runStats.keys++;
        this.bumpMetric('keys', 1);
        this.addScore('Brass key', SCORE.key);
        sfx.key();
        this.say('Brass key — ' + this.keysHeld + ' held. Tide gates eat one each.');
      }
    }
    for (const relic of this.district.relics) {
      if (!relic.taken && Math.hypot(relic.x - this.player.x, relic.y - this.player.y) < magnet) {
        relic.taken = true;
        this.carried++;
        this.bumpMetric('maxCarry', this.carried);
        sfx.relic(this.carried);
        this.say('Relic carried ×' + this.carried + ' — worth ' + this.carriedValue() +
          ' banked, nothing if the water or a warden takes you.');
      }
    }
    // Tide gates open on touch when you hold a key.
    for (const gate of this.district.gates) {
      if (gate.open) continue;
      if (Math.hypot(gate.x - this.player.x, gate.y - this.player.y) < 1.05) {
        if (this.keysHeld > 0) {
          gate.open = true;
          this.keysHeld--;
          this.runStats.gates++;
          this.bumpMetric('gates', 1);
          this.addScore('Tide gate opened', SCORE.gate);
          sfx.gate();
          this.say('Tide gate grinds open. ' + this.keysHeld + ' keys left.');
        } else if (this.now > (gate.warnedUntil || 0)) {
          gate.warnedUntil = this.now + 3;
          sfx.denied();
          this.say('A tide gate — it wants a brass key. The map marks keys in gold.');
        }
      }
    }
    // Shrines bank carried relics at the carry multiplier.
    for (const shrine of this.district.shrines) {
      if (Math.hypot(shrine.x - this.player.x, shrine.y - this.player.y) < 0.8) {
        if (this.carried > 0) {
          const value = this.carriedValue();
          this.addScore('Banked ' + this.carried + ' relics ×' + this.carryMultiplier(), value);
          this.runStats.banked += this.carried;
          this.bumpMetric('banked', this.carried);
          this.carried = 0;
          sfx.bank();
          this.say('Shrine banks your relics: +' + value + '. Safe from the tide now.');
        }
        this.rescueKeepersAt(shrine.x, shrine.y);
      }
    }
  }

  updateKeepers(dt) {
    for (const keeper of this.district.keepers) {
      if (keeper.state === 'waiting') {
        if (Math.hypot(keeper.x - this.player.x, keeper.y - this.player.y) < 0.8) {
          keeper.state = 'following';
          keeper.trailIndex = Math.max(0, this.player.trail.length - 6);
          sfx.keeper();
          this.say('A lantern-keeper falls in behind you — escort them to a shrine or the beacon.');
        }
      } else if (keeper.state === 'following') {
        const trail = this.player.trail;
        const target = trail[Math.min(keeper.trailIndex, trail.length - 1)] || [this.player.x, this.player.y];
        const vx = target[0] - keeper.x, vy = target[1] - keeper.y;
        const d = Math.hypot(vx, vy);
        if (d > 0.05) {
          const step = Math.min(d, 4.6 * dt);
          keeper.x += (vx / d) * step;
          keeper.y += (vy / d) * step;
        }
        if (keeper.trailIndex < trail.length - 8) keeper.trailIndex++;
        const [ex, ey] = this.district.exit;
        if (Math.hypot(ex - keeper.x, ey - keeper.y) < 0.9) this.rescueKeepersAt(ex, ey);
      }
    }
  }

  rescueKeepersAt(x, y) {
    for (const keeper of this.district.keepers) {
      if (keeper.state === 'following' && Math.hypot(keeper.x - x, keeper.y - y) < 1.6) {
        keeper.state = 'rescued';
        this.runStats.keepers++;
        this.bumpMetric('keepers', 1);
        this.addScore('Lantern-keeper rescued', SCORE.keeper);
        sfx.keeper();
        this.say('Keeper rescued +' + SCORE.keeper + ' — their lantern joins the beacon.');
      }
    }
  }

  loseCarriedAndRespawn(reason) {
    const lost = this.carried;
    this.carried = 0;
    this.hearts--;
    this.clickPath = [];
    this.breath = this.maxBreath();
    this.player.invulnUntil = this.now + 2.5;
    if (this.hearts <= 0) {
      this.finishRun(false, reason + ' The last lantern goes out in ' + this.spec.name + '.');
      return;
    }
    const shrine = this.district.shrines[0] || { x: this.district.start[0], y: this.district.start[1] };
    this.player.x = shrine.x; this.player.y = shrine.y;
    this.tide.drain(12);
    this.say(reason + (lost ? ' ' + lost + ' carried relics sink. ' : ' ') +
      this.hearts + ' lantern hearts left — you wake at the shrine.', 5);
  }

  drown() {
    sfx.caught();
    this.loseCarriedAndRespawn('The flood takes your breath.');
  }

  caughtByWarden() {
    sfx.caught();
    this.loseCarriedAndRespawn('A warden’s brass hand closes on your collar.');
  }

  escapeDistrict() {
    const spec = this.spec;
    if (this.carried > 0) {
      this.addScore('Relics carried out ×' + this.carryMultiplier(), this.carriedValue());
      this.runStats.banked += this.carried;
      this.bumpMetric('banked', this.carried);
      this.carried = 0;
    }
    this.rescueKeepersAt(this.district.exit[0], this.district.exit[1]);
    this.addScore('Escaped ' + spec.name, SCORE.escapeBase);
    const timeBonus = Math.round(this.tide.secondsLeft()) * SCORE.timeBonusPerSecondLeft;
    this.addScore('Tide beaten by ' + Math.round(this.tide.secondsLeft()) + 's', timeBonus);
    if (this.floodSeconds < 0.5) { this.addScore('Never wet', SCORE.dryBonus); this.bumpMetric('dryRuns', 1); }
    if (this.timeInDistrict < 60) this.bumpMetric('swiftRuns', 1);
    this.addScore('Map revealed ' + this.revealPercent() + '%', this.revealPercent() * SCORE.revealPerPercent);
    this.bumpMetric('bestReveal', this.revealPercent());
    this.runStats.escapes++;
    this.bumpMetric('escapes', 1);
    this.profile.cleared = Math.max(this.profile.cleared, this.districtIndex + 1);
    this.ledger.push(...this.districtLedger);
    sfx.escape();
    this.lastResult = {
      escaped: true, district: spec.name, time: this.timeInDistrict,
      steps: this.stepsInDistrict, reveal: this.revealPercent(),
      ledger: this.districtLedger.slice(),
    };
    saveProfile(this.profile);
    const isLast = this.districtIndex >= DISTRICTS.length - 1;
    if (isLast && this.endlessRound === 0) {
      this.finishRun(true, 'The Tidemark Heart is behind you. Vesskar lets you go — this time.');
    } else {
      this.screen = 'results';
    }
  }

  offerPerks() {
    const pool = PERKS.filter((p) => !this.perks.has(p.id) || p.id === 'heart');
    this.perkChoices = rngShuffle(this.rng, pool).slice(0, 3);
    this.screen = 'perk';
  }

  choosePerk(index) {
    const perk = this.perkChoices[index];
    if (!perk) return;
    this.perks.add(perk.id);
    sfx.perk();
    let next = this.districtIndex + 1;
    if (next >= DISTRICTS.length) { next = 0; this.endlessRound++; }
    this.startDistrict(next, false);
    this.say(perk.name + ' — ' + perk.blurb + '. Now: ' + this.spec.name + '.');
  }

  finishRun(won, epitaph) {
    this.screen = 'results';
    this.finalResult = { won, epitaph };
    const score = this.liveScore();
    this.profile.bestScore = Math.max(this.profile.bestScore, score);
    this.profile.seasonLog.unshift({
      when: new Date().toISOString().slice(0, 10),
      district: this.spec.name, escapes: this.runStats.escapes,
      score, difficulty: this.difficulty.name, won,
    });
    this.profile.seasonLog = this.profile.seasonLog.slice(0, 12);
    saveProfile(this.profile);
  }

  newRun(fromDistrict) {
    this.resetRunTotals();
    this.perks = new Set();
    this.endlessRound = 0;
    this.finalResult = null;
    this.lastResult = null;
    this.startDistrict(fromDistrict || 0, false);
  }

  objectiveLine() {
    const keysLeft = this.district.keys.filter((k) => !k.taken).length;
    const gatesShut = this.district.gates.filter((g) => !g.open).length;
    const keepersWaiting = this.district.keepers.filter((k) => k.state === 'waiting').length;
    const following = this.district.keepers.filter((k) => k.state === 'following').length;
    if (following) return 'Escort the keeper to a shrine or the coral beacon';
    if (this.carried >= 3) return 'Carrying ' + this.carried + ' relics — bank at a shrine or risk the beacon';
    if (gatesShut && this.keysHeld === 0) return 'Find a brass key (' + keysLeft + ' in the district) for the tide gates';
    if (keepersWaiting) return 'Reach the coral beacon · ' + keepersWaiting + ' keeper(s) still waiting';
    return 'Reach the coral beacon before the tide fills the streets';
  }
}
