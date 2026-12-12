// Rendering: the drowned city in canvas vector art. Left panel = tide gauge,
// score formula and counters; centre = the maze itself with flood, wardens and
// the coral exit beacon; right panel = the fog-of-war minimap that fills as
// you explore, plus legend and feats. Screens: district chart, perk choice,
// results ledger, help and pause overlays.

import { VIEW_W, VIEW_H, MAZE_X, MAZE_W, COLORS, DISTRICTS, DIFFICULTIES, FEATS, TOTALS, SCORE } from './config.js';
import { WALL } from './maze.js';

export function mazeGeometry(game) {
  const cell = Math.min(MAZE_W / game.spec.cols, VIEW_H / game.spec.rows);
  const w = cell * game.spec.cols, h = cell * game.spec.rows;
  return { cell, ox: MAZE_X + (MAZE_W - w) / 2, oy: (VIEW_H - h) / 2, w, h };
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || '600') + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, color, back) {
  ctx.fillStyle = back || '#07252f';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  const fw = Math.max(0, Math.min(1, fraction)) * w;
  if (fw > 2) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, fw, h, h / 2); ctx.fill();
  }
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#082a36');
  grad.addColorStop(1, '#04161e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // faint tide-lines drifting behind the panels
  ctx.strokeStyle = 'rgba(80,180,200,0.07)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 32) {
      const y = 40 + i * 68 + Math.sin(x / 140 + game.now * 0.4 + i) * 7;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawMaze(ctx, game) {
  const { district, tide } = game;
  const { cell, ox, oy } = mazeGeometry(game);
  const hue = game.spec.hue;
  const px = (x) => ox + x * cell;
  const py = (y) => oy + y * cell;

  // floors and flood
  for (let y = 0; y < district.rows; y++) {
    for (let x = 0; x < district.cols; x++) {
      if (district.grid[y][x] === WALL) continue;
      ctx.fillStyle = (x + y) % 2 ? COLORS.floor : COLORS.floorAlt;
      ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
      const depth = tide.depthAt(x, y);
      if (depth > 0) {
        ctx.fillStyle = 'rgba(27,127,168,' + (0.35 + depth * 0.5) + ')';
        ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
        ctx.strokeStyle = 'rgba(190,240,255,0.5)';
        ctx.lineWidth = 1;
        const wy = py(y) + cell * (0.35 + 0.18 * Math.sin(game.now * 2.4 + x * 1.3 + y));
        ctx.beginPath();
        ctx.moveTo(px(x) + 2, wy);
        ctx.quadraticCurveTo(px(x) + cell / 2, wy - 3, px(x) + cell - 2, wy);
        ctx.stroke();
      } else if (game.perks.has('tideglass') && tide.willFloodSoon(x, y, 8)) {
        ctx.fillStyle = 'rgba(255,122,89,0.16)';
        ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
      }
    }
  }

  // click-path preview: dotted brass route
  if (game.clickPath.length) {
    ctx.fillStyle = 'rgba(255,217,122,0.85)';
    for (const [x, y] of game.clickPath) {
      ctx.beginPath();
      ctx.arc(px(x) + cell / 2, py(y) + cell / 2, Math.max(1.6, cell * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // walls: stone blocks with a lit top edge, tinted per district
  for (let y = 0; y < district.rows; y++) {
    for (let x = 0; x < district.cols; x++) {
      if (district.grid[y][x] !== WALL) continue;
      ctx.fillStyle = 'hsl(' + hue + ',38%,' + (17 + ((x * 7 + y * 13) % 5)) + '%)';
      ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
      ctx.fillStyle = 'hsl(' + hue + ',42%,30%)';
      ctx.fillRect(px(x), py(y), cell + 0.5, Math.max(2, cell * 0.16));
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px(x) + 0.5, py(y) + 0.5, cell - 1, cell - 1);
    }
  }

  // inlets: where the sea gets in
  for (const [x, y] of district.inlets) {
    ctx.fillStyle = COLORS.water;
    ctx.beginPath();
    ctx.arc(px(x) + cell / 2, py(y) + cell / 2, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '≋', px(x) + cell / 2, py(y) + cell / 2 + 1, cell * 0.7, '#dff6ff', 'center', '700');
  }

  drawShrines(ctx, game, px, py, cell);
  drawGatesAndSluices(ctx, game, px, py, cell);
  drawPickups(ctx, game, px, py, cell);
  drawExitBeacon(ctx, game, px, py, cell);
  for (const keeper of district.keepers) if (keeper.state !== 'rescued') drawKeeper(ctx, game, keeper, px, py, cell);
  for (const warden of game.wardens) drawWarden(ctx, game, warden, px, py, cell);
  drawPlayer(ctx, game, px, py, cell);

  // fog of the unexplored: the maze is visible, but only explored streets are lit
  for (let y = 0; y < district.rows; y++) {
    for (let x = 0; x < district.cols; x++) {
      if (game.explored[y][x]) continue;
      ctx.fillStyle = 'rgba(3,14,20,0.40)';
      ctx.fillRect(px(x), py(y), cell + 0.5, cell + 0.5);
    }
  }

  // lantern glow around the player
  const gx = px(game.player.x) + cell / 2, gy = py(game.player.y) + cell / 2;
  const glowR = cell * (game.perks.has('lantern') ? 5.4 : 4.2);
  const glow = ctx.createRadialGradient(gx, gy, cell * 0.4, gx, gy, glowR);
  glow.addColorStop(0, 'rgba(255,205,110,0.20)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(gx - glowR, gy - glowR, glowR * 2, glowR * 2);
}

function drawShrines(ctx, game, px, py, cell) {
  for (const shrine of game.district.shrines) {
    const cx = px(shrine.x) + cell / 2, cy = py(shrine.y) + cell / 2;
    ctx.strokeStyle = COLORS.mint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + cell * 0.18, cell * 0.34, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.34, cy + cell * 0.42);
    ctx.lineTo(cx + cell * 0.34, cy + cell * 0.42);
    ctx.stroke();
    const pulse = 0.6 + 0.4 * Math.sin(game.now * 3 + shrine.x);
    ctx.fillStyle = 'rgba(127,227,177,' + pulse + ')';
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'SHRINE', cx, cy - cell * 0.52, Math.max(7, cell * 0.34), COLORS.mint, 'center', '700');
  }
}

function drawGatesAndSluices(ctx, game, px, py, cell) {
  for (const gate of game.district.gates) {
    const x = px(gate.x), y = py(gate.y);
    if (gate.open) {
      ctx.strokeStyle = 'rgba(233,180,76,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
      continue;
    }
    ctx.fillStyle = '#5a3d16';
    ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = Math.max(2, cell * 0.1);
    for (let i = 0; i < 3; i++) {
      const bx = x + cell * (0.25 + i * 0.25);
      ctx.beginPath(); ctx.moveTo(bx, y + 2); ctx.lineTo(bx, y + cell - 2); ctx.stroke();
    }
    ctx.fillStyle = COLORS.brassBright;
    ctx.beginPath();
    ctx.arc(x + cell / 2, y + cell / 2, cell * 0.16, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '⚿', x + cell / 2, y + cell / 2 + 1, cell * 0.5, '#3a2708', 'center', '700');
  }
  for (const sluice of game.district.sluices) {
    const cx = px(sluice.x) + cell / 2, cy = py(sluice.y) + cell / 2;
    ctx.strokeStyle = sluice.closed ? COLORS.coral : COLORS.mint;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + (sluice.closed ? 0.4 : 0);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * cell * 0.34, cy + Math.sin(a) * cell * 0.34);
      ctx.stroke();
    }
    text(ctx, sluice.closed ? 'SHUT' : 'E·SLUICE', cx, cy - cell * 0.55,
      Math.max(7, cell * 0.32), sluice.closed ? COLORS.coral : COLORS.mint, 'center', '700');
  }
}

function drawPickups(ctx, game, px, py, cell) {
  for (const key of game.district.keys) {
    if (key.taken) continue;
    const cx = px(key.x) + cell / 2, cy = py(key.y) + cell / 2 + Math.sin(game.now * 3 + key.x) * 1.5;
    ctx.strokeStyle = COLORS.brassBright;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx - cell * 0.12, cy, cell * 0.16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cell * 0.34, cy);
    ctx.moveTo(cx + cell * 0.24, cy); ctx.lineTo(cx + cell * 0.24, cy + cell * 0.16);
    ctx.moveTo(cx + cell * 0.34, cy); ctx.lineTo(cx + cell * 0.34, cy + cell * 0.2);
    ctx.stroke();
  }
  for (const relic of game.district.relics) {
    if (relic.taken) continue;
    const cx = px(relic.x) + cell / 2, cy = py(relic.y) + cell / 2 + Math.sin(game.now * 2.4 + relic.y * 2) * 1.5;
    ctx.fillStyle = COLORS.violet;
    ctx.beginPath();
    ctx.moveTo(cx, cy - cell * 0.3);
    ctx.lineTo(cx + cell * 0.22, cy);
    ctx.lineTo(cx, cy + cell * 0.3);
    ctx.lineTo(cx - cell * 0.22, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#efe9ff';
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.07, 0, Math.PI * 2); ctx.fill();
  }
}

function drawExitBeacon(ctx, game, px, py, cell) {
  const [ex, ey] = game.district.exit;
  const cx = px(ex) + cell / 2, cy = py(ey) + cell / 2;
  const beam = ctx.createLinearGradient(cx, 0, cx, cy);
  beam.addColorStop(0, 'rgba(255,122,89,0)');
  beam.addColorStop(1, 'rgba(255,122,89,0.55)');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cell * 0.22, 0, cell * 0.44, cy);
  ctx.fillStyle = COLORS.coral;
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.42);
  ctx.lineTo(cx + cell * 0.3, cy + cell * 0.3);
  ctx.lineTo(cx - cell * 0.3, cy + cell * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff1e8';
  ctx.beginPath(); ctx.arc(cx, cy, cell * 0.13, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EXIT ▲', cx, cy - cell * 0.72, Math.max(9, cell * 0.46), COLORS.coral, 'center', '800');
}

function drawKeeper(ctx, game, keeper, px, py, cell) {
  const cx = px(keeper.x) + cell / 2, cy = py(keeper.y) + cell / 2;
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.arc(cx, cy - cell * 0.18, cell * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5c2e';
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.2, cy + cell * 0.4);
  ctx.lineTo(cx, cy - cell * 0.05);
  ctx.lineTo(cx + cell * 0.2, cy + cell * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLORS.brassBright;
  ctx.fillRect(cx + cell * 0.2, cy - cell * 0.05, cell * 0.16, cell * 0.22);
  if (keeper.state === 'waiting') {
    text(ctx, '!', cx, cy - cell * 0.62 + Math.sin(game.now * 4) * 2, cell * 0.55, COLORS.brassBright, 'center', '800');
  }
}

function drawWarden(ctx, game, warden, px, py, cell) {
  const cx = px(warden.x) + cell / 2, cy = py(warden.y) + cell / 2;
  const bob = Math.sin(game.now * 6 + warden.phase) * cell * 0.04;
  ctx.fillStyle = warden.state === 'chase' ? '#6e1428' : '#33424f';
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.3, cy + cell * 0.44);
  ctx.lineTo(cx - cell * 0.22, cy - cell * 0.1 + bob);
  ctx.lineTo(cx + cell * 0.22, cy - cell * 0.1 + bob);
  ctx.lineTo(cx + cell * 0.3, cy + cell * 0.44);
  ctx.closePath(); ctx.fill();
  // brass mask
  ctx.fillStyle = COLORS.brass;
  ctx.beginPath();
  ctx.ellipse(cx, cy - cell * 0.24 + bob, cell * 0.2, cell * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = warden.state === 'chase' ? COLORS.danger : '#12303c';
  ctx.beginPath(); ctx.arc(cx - cell * 0.08, cy - cell * 0.26 + bob, cell * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + cell * 0.08, cy - cell * 0.26 + bob, cell * 0.045, 0, Math.PI * 2); ctx.fill();
  if (warden.notice > 0.05 && warden.state !== 'chase') {
    bar(ctx, cx - cell * 0.3, cy - cell * 0.72, cell * 0.6, 4, warden.notice, COLORS.danger);
    text(ctx, '?', cx, cy - cell * 0.88, cell * 0.5, COLORS.danger, 'center', '800');
  }
  if (warden.state === 'chase') {
    text(ctx, '!', cx, cy - cell * 0.78, cell * 0.6, COLORS.danger, 'center', '800');
  }
}

function drawPlayer(ctx, game, px, py, cell) {
  const p = game.player;
  const cx = px(p.x) + cell / 2, cy = py(p.y) + cell / 2;
  const bob = p.moving ? Math.abs(Math.sin(game.now * 11)) * cell * 0.07 : 0;
  if (game.now < p.invulnUntil && Math.floor(game.now * 8) % 2 === 0) ctx.globalAlpha = 0.45;
  // cloak
  ctx.fillStyle = '#0f7a6d';
  ctx.beginPath();
  ctx.moveTo(cx - cell * 0.28, cy + cell * 0.44);
  ctx.lineTo(cx - cell * 0.16, cy - cell * 0.12 - bob);
  ctx.lineTo(cx + cell * 0.16, cy - cell * 0.12 - bob);
  ctx.lineTo(cx + cell * 0.28, cy + cell * 0.44);
  ctx.closePath(); ctx.fill();
  // hood + face
  ctx.fillStyle = '#0a5c52';
  ctx.beginPath(); ctx.arc(cx, cy - cell * 0.26 - bob, cell * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6d7b0';
  ctx.beginPath(); ctx.arc(cx + p.facing * cell * 0.05, cy - cell * 0.24 - bob, cell * 0.15, 0, Math.PI * 2); ctx.fill();
  // lantern in hand
  const lx = cx + p.facing * cell * 0.36, ly = cy + cell * 0.08 - bob;
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 2;
  ctx.strokeRect(lx - cell * 0.1, ly - cell * 0.14, cell * 0.2, cell * 0.28);
  ctx.fillStyle = COLORS.brassBright;
  ctx.fillRect(lx - cell * 0.06, ly - cell * 0.09, cell * 0.12, cell * 0.18);
  ctx.globalAlpha = 1;
  if (p.flooded) {
    ctx.strokeStyle = 'rgba(220,245,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + cell * 0.34, cell * 0.4, cell * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawLeftHud(ctx, game) {
  const x = 12, w = 228;
  panel(ctx, x, 10, w, VIEW_H - 20);
  text(ctx, 'TIDEMARK', x + w / 2, 34, 27, COLORS.brassBright, 'center', '800');
  text(ctx, 'L A B Y R I N T H', x + w / 2, 58, 15, COLORS.ink, 'center', '700');
  text(ctx, 'flood the channels · ride the tide home', x + w / 2, 76, 10.5, COLORS.dim, 'center', '400');

  text(ctx, 'DISTRICT ' + (game.districtIndex + 1) + ' / 12' + (game.endlessRound ? ' · ENDLESS ' + game.endlessRound : ''),
    x + 14, 100, 11, COLORS.dim, 'left', '700');
  text(ctx, game.spec.name, x + 14, 118, 16, COLORS.ink, 'left', '700');
  text(ctx, game.difficulty.name + ' · ×' + game.difficulty.scoreMul + ' score', x + 14, 136, 11, COLORS.coral, 'left', '600');

  // tide gauge
  const frac = game.tide.fraction;
  text(ctx, '🌊 TIDE ' + Math.round(frac * 100) + '% flooded', x + 14, 160, 12, COLORS.ink, 'left', '700');
  text(ctx, formatTime(game.tide.secondsLeft()) + ' to full flood', x + w - 14, 160, 11, COLORS.dim, 'right', '600');
  bar(ctx, x + 14, 170, w - 28, 14, frac, frac > 0.75 ? COLORS.danger : COLORS.water);
  text(ctx, game.tide.floodedCount() + ' streets under water · sluices redraw the flood',
    x + 14, 194, 10, COLORS.dim, 'left', '400');

  // breath + hearts
  text(ctx, '♥'.repeat(Math.max(0, game.hearts)) + '♡'.repeat(Math.max(0, 3 - game.hearts)),
    x + 14, 214, 16, COLORS.danger, 'left', '700');
  text(ctx, 'BREATH', x + 96, 214, 10, COLORS.dim, 'left', '700');
  bar(ctx, x + 140, 208, w - 154, 10, game.breath / game.maxBreath(),
    game.player.flooded ? COLORS.coral : COLORS.mint);

  // score with the formula on screen
  text(ctx, 'SCORE ' + game.liveScore().toLocaleString('en-US'), x + 14, 240, 20, COLORS.brassBright, 'left', '800');
  text(ctx, '= (banked ' + game.totalScore + ' + carried ' + game.carried + '×' + SCORE.shrineBankPerRelic +
    '×' + game.carryMultiplier() + ') ×' + game.difficulty.scoreMul, x + 14, 258, 10.5, COLORS.dim, 'left', '400');
  text(ctx, 'escape +' + SCORE.escapeBase + ' · tide-left +' + SCORE.timeBonusPerSecondLeft +
    '/s · keeper +' + SCORE.keeper, x + 14, 272, 10.5, COLORS.dim, 'left', '400');

  // counted run
  const rows = [
    ['⏱ time', formatTime(game.timeInDistrict), '👣 steps', String(game.stepsInDistrict)],
    ['⚿ keys held', String(game.keysHeld), '⛩ gates shut', String(game.district.gates.filter((g) => !g.open).length)],
    ['◆ relics carried', String(game.carried), '🏮 keepers', game.runStats.keepers + ' saved'],
    ['🗺 revealed', game.revealPercent() + '%', '🌊 flood time', formatTime(game.floodSeconds)],
  ];
  let ry = 296;
  for (const [a, av, b, bv] of rows) {
    text(ctx, a, x + 14, ry, 11, COLORS.dim, 'left', '600');
    text(ctx, av, x + 112, ry, 12, COLORS.ink, 'right', '700');
    text(ctx, b, x + 122, ry, 11, COLORS.dim, 'left', '600');
    text(ctx, bv, x + w - 14, ry, 12, COLORS.ink, 'right', '700');
    ry += 19;
  }

  // objective + message
  panel(ctx, x + 10, 378, w - 20, 44, '#0d3a47');
  wrapText(ctx, '▸ ' + game.objectiveLine(), x + 18, 392, w - 36, 12, COLORS.mint, 15);
  if (game.now < game.messageUntil) {
    wrapText(ctx, game.message, x + 14, 436, w - 28, 11, COLORS.brassBright, 14);
  } else {
    text(ctx, 'WASD/arrows or click-to-path · E sluice', x + 14, 436, 10.5, COLORS.dim, 'left', '400');
    text(ctx, 'P pause · H help · M mute · R restart', x + 14, 452, 10.5, COLORS.dim, 'left', '400');
  }
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = '600 ' + size + 'px Georgia, serif';
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, ly, size, color, 'left', '600');
      line = word; ly += lineH;
      if (ly > y + lineH * 2) break;
    } else line = test;
  }
  if (line) text(ctx, line, x, ly, size, color, 'left', '600');
}

function drawRightHud(ctx, game) {
  const x = VIEW_W - 240, w = 228;
  panel(ctx, x, 10, w, VIEW_H - 20);
  text(ctx, 'CHART OF ' + game.spec.name.toUpperCase(), x + w / 2, 30, 11, COLORS.brassBright, 'center', '700');
  text(ctx, 'fills as you explore · ' + game.revealPercent() + '% charted', x + w / 2, 47, 10.5, COLORS.dim, 'center', '400');
  drawMinimap(ctx, game, x + 14, 58, w - 28, 150);

  const legend = [
    [COLORS.coral, '▲ exit beacon — get out'],
    [COLORS.brassBright, '⚿ brass key → ⛩ tide gate'],
    [COLORS.mint, '◎ sluice (E) · shrine banks ◆'],
    [COLORS.violet, '◆ relic: carry = ×score, lose = gone'],
    [COLORS.danger, '🎭 warden — sight fills, then hunts'],
    [COLORS.water, '≋ inlet — the sea enters here'],
  ];
  let ly = 228;
  for (const [color, label] of legend) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 20, ly, 4, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, x + 32, ly, 11, COLORS.ink, 'left', '500');
    ly += 18;
  }

  text(ctx, 'PERKS HELD', x + 14, ly + 4, 11, COLORS.dim, 'left', '700');
  const perkNames = [...game.perks];
  text(ctx, perkNames.length ? perkNames.join(' · ') : 'none yet — escape a district to choose',
    x + 14, ly + 20, 10.5, COLORS.mint, 'left', '500');
  ly += 44;
  text(ctx, 'FEATS ' + game.profile.featsDone.length + ' / ' + FEATS.length +
    ' · best ' + game.profile.bestScore.toLocaleString('en-US'), x + 14, ly, 11, COLORS.dim, 'left', '700');
  ly += 16;
  for (const feat of FEATS.slice(0, 4)) {
    const done = game.profile.featsDone.includes(feat.id);
    const prog = Math.min(game.profile.metrics[feat.metric] || 0, feat.target);
    text(ctx, (done ? '★ ' : '☆ ') + feat.name + '  ' + prog + '/' + feat.target,
      x + 14, ly, 10.5, done ? COLORS.brassBright : COLORS.dim, 'left', '500');
    ly += 15;
  }
  text(ctx, '12 districts · ' + TOTALS.keys + ' keys · ' + TOTALS.gates + ' gates · ' +
    TOTALS.relics + ' relics', x + w / 2, VIEW_H - 24, 10.5, COLORS.dim, 'center', '500');
}

function drawMinimap(ctx, game, x, y, w, h) {
  const { district, tide } = game;
  const cell = Math.min(w / district.cols, h / district.rows);
  const ox = x + (w - cell * district.cols) / 2;
  const oy = y + (h - cell * district.rows) / 2;
  ctx.fillStyle = '#05202a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  for (let cy = 0; cy < district.rows; cy++) {
    for (let cx = 0; cx < district.cols; cx++) {
      if (!game.explored[cy][cx]) continue;
      const mx = ox + cx * cell, my = oy + cy * cell;
      if (district.grid[cy][cx] === WALL) {
        ctx.fillStyle = '#2c6a7a';
        ctx.fillRect(mx, my, cell, cell);
      } else if (tide.isFlooded(cx, cy)) {
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(mx, my, cell, cell);
      } else {
        ctx.fillStyle = '#14505f';
        ctx.fillRect(mx, my, cell, cell);
      }
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r || Math.max(2, cell * 0.55), 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of district.keys) if (!key.taken && game.explored[key.y][key.x]) dot(key.x, key.y, COLORS.brassBright, 2);
  for (const gate of district.gates) if (!gate.open) dot(gate.x, gate.y, COLORS.brass, 2.4);
  for (const shrine of district.shrines) dot(shrine.x, shrine.y, COLORS.mint, 2.6);
  for (const keeper of district.keepers) if (keeper.state === 'waiting') dot(keeper.x, keeper.y, '#f2d492', 2.4);
  const [ex, ey] = district.exit;
  dot(ex, ey, COLORS.coral, 3.6);
  text(ctx, 'EXIT', ox + (ex + 0.5) * cell, oy + ey * cell - 7, 8, COLORS.coral, 'center', '800');
  for (const warden of game.wardens) dot(warden.x, warden.y, COLORS.danger, 2.6);
  dot(game.player.x, game.player.y, '#ffffff', 3.2);
  ctx.strokeStyle = COLORS.mint;
  ctx.beginPath();
  ctx.arc(ox + (game.player.x + 0.5) * cell, oy + (game.player.y + 0.5) * cell, 5.5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTitleScreen(ctx, game) {
  ctx.fillStyle = 'rgba(3,16,22,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'TIDEMARK LABYRINTH', VIEW_W / 2, 44, 40, COLORS.brassBright, 'center', '800');
  text(ctx, 'Flood the channels, ride the tide home — 12 flooded districts · ' + TOTALS.keys +
    ' brass keys · ' + TOTALS.gates + ' tide gates · ' + TOTALS.sluices + ' sluices · ' +
    TOTALS.relics + ' relics · ' + TOTALS.keepers + ' keepers · ' + TOTALS.wardens + ' wardens',
    VIEW_W / 2, 74, 14, COLORS.ink, 'center', '600');
  text(ctx, 'Outrun the flood cell by cell: work sluices to redraw it, spend keys on tide gates, ' +
    'carry relics for ×score or bank them safe at shrines, escort keepers, dodge the wardens.',
    VIEW_W / 2, 96, 12.5, COLORS.dim, 'center', '400');

  game.clickRegions = [];
  const cols = 4, cardW = 292, cardH = 62, gap = 12;
  const startX = (VIEW_W - cols * cardW - (cols - 1) * gap) / 2;
  DISTRICTS.forEach((d, i) => {
    const cx = startX + (i % cols) * (cardW + gap);
    const cy = 118 + Math.floor(i / cols) * (cardH + gap);
    const unlocked = i <= game.profile.cleared;
    const cleared = i < game.profile.cleared;
    panel(ctx, cx, cy, cardW, cardH, unlocked ? '#0d3a47' : '#07222c');
    text(ctx, (i + 1) + '. ' + d.name + (cleared ? '  ★' : unlocked ? '' : '  🔒'),
      cx + 12, cy + 17, 14, unlocked ? COLORS.ink : COLORS.dim, 'left', '700');
    text(ctx, d.cols + '×' + d.rows + ' maze · ' + d.wardens + ' wardens · ' + d.keys + ' keys · ' +
      d.gates + ' gates · ' + d.relics + ' relics · tide ' + formatTime(d.tide),
      cx + 12, cy + 38, 11, COLORS.dim, 'left', '500');
    if (unlocked) game.clickRegions.push({ x: cx, y: cy, w: cardW, h: cardH, action: 'district', data: i });
  });

  const dy = 118 + 3 * (cardH + gap) + 8;
  text(ctx, 'TIDE:', startX + 40, dy + 14, 13, COLORS.dim, 'center', '700');
  DIFFICULTIES.forEach((d, i) => {
    const bx = startX + 90 + i * 250;
    const active = game.profile.difficulty === i;
    panel(ctx, bx, dy, 238, 30, active ? '#14505f' : '#07222c');
    text(ctx, d.name + ' ×' + d.scoreMul + ' — ' + d.blurb, bx + 119, dy + 15, 11.5,
      active ? COLORS.brassBright : COLORS.dim, 'center', '700');
    game.clickRegions.push({ x: bx, y: dy, w: 238, h: 30, action: 'difficulty', data: i });
  });
  text(ctx, 'Click a district (or press ENTER for district 1) · WASD/arrows + mouse · E works sluices · H help',
    VIEW_W / 2, dy + 52, 12, COLORS.mint, 'center', '600');
}

function drawPerkScreen(ctx, game) {
  ctx.fillStyle = 'rgba(3,16,22,0.86)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'THE TIDE GIVES BACK', VIEW_W / 2, 70, 34, COLORS.brassBright, 'center', '800');
  text(ctx, 'You escaped ' + (game.lastResult ? game.lastResult.district : '') +
    ' — choose 1 of 3 perks before the next district (keys 1–3 or click)',
    VIEW_W / 2, 104, 14, COLORS.ink, 'center', '600');
  game.clickRegions = [];
  game.perkChoices.forEach((perk, i) => {
    const cx = VIEW_W / 2 - 470 + i * 320, cy = 150, w = 300, h = 190;
    panel(ctx, cx, cy, w, h, '#0d3a47');
    text(ctx, perk.icon, cx + w / 2, cy + 52, 44, COLORS.mint, 'center', '800');
    text(ctx, perk.name, cx + w / 2, cy + 98, 19, COLORS.ink, 'center', '700');
    wrapText(ctx, perk.blurb, cx + 24, cy + 128, w - 48, 13, COLORS.dim, 17);
    text(ctx, 'press ' + (i + 1), cx + w / 2, cy + h - 18, 12, COLORS.brassBright, 'center', '700');
    game.clickRegions.push({ x: cx, y: cy, w, h, action: 'perk', data: i });
  });
  text(ctx, 'Score so far ' + game.liveScore().toLocaleString('en-US') + ' · perks held: ' +
    ([...game.perks].join(', ') || 'none'), VIEW_W / 2, 392, 13, COLORS.dim, 'center', '500');
}

function drawResultsScreen(ctx, game) {
  ctx.fillStyle = 'rgba(3,16,22,0.9)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const final = game.finalResult;
  const last = game.lastResult;
  text(ctx, final ? (final.won ? '🏆 VESSKAR RELEASES YOU' : '🌊 THE CITY KEEPS YOU') : '▲ DISTRICT ESCAPED',
    VIEW_W / 2, 42, 32, COLORS.brassBright, 'center', '800');
  text(ctx, final ? final.epitaph : (last ? last.district + ' in ' + formatTime(last.time) +
    ' · ' + last.steps + ' steps · map ' + last.reveal + '% charted' : ''),
    VIEW_W / 2, 72, 14, COLORS.ink, 'center', '600');

  // ledger, left
  const lx = 90, lw = 560;
  panel(ctx, lx, 96, lw, 300, '#0a2e3a');
  text(ctx, 'SCORE LEDGER — every point accounted', lx + 18, 118, 13, COLORS.brassBright, 'left', '700');
  const lines = (last && last.ledger.length ? last.ledger : game.ledger).slice(-13);
  let ly = 142;
  for (const line of lines) {
    text(ctx, line.label, lx + 18, ly, 12.5, COLORS.ink, 'left', '500');
    text(ctx, '+' + line.points, lx + lw - 18, ly, 12.5, COLORS.mint, 'right', '700');
    ly += 19;
  }
  text(ctx, 'TOTAL ×' + game.difficulty.scoreMul + ' (' + game.difficulty.name + ')',
    lx + 18, 372, 14, COLORS.ink, 'left', '700');
  text(ctx, game.liveScore().toLocaleString('en-US'), lx + lw - 18, 372, 20, COLORS.brassBright, 'right', '800');

  // run summary + season log, right
  const rx = 690, rw = 500;
  panel(ctx, rx, 96, rw, 300, '#0a2e3a');
  text(ctx, 'THE RUN, COUNTED', rx + 18, 118, 13, COLORS.brassBright, 'left', '700');
  const stats = [
    ['Districts escaped', game.runStats.escapes + ' / 12'],
    ['Time in the labyrinth', formatTime(game.runStats.time)],
    ['Steps taken', String(game.runStats.steps)],
    ['Brass keys / gates opened', game.runStats.keys + ' / ' + game.runStats.gates],
    ['Sluices worked', String(game.runStats.sluices)],
    ['Relics banked', String(game.runStats.banked)],
    ['Keepers rescued', String(game.runStats.keepers)],
    ['Feats earned', game.profile.featsDone.length + ' / ' + FEATS.length +
      (game.newFeats.length ? ' (new: ' + game.newFeats.join(', ') + ')' : '')],
  ];
  ly = 142;
  for (const [label, value] of stats) {
    text(ctx, label, rx + 18, ly, 12.5, COLORS.dim, 'left', '500');
    text(ctx, value, rx + rw - 18, ly, 12.5, COLORS.ink, 'right', '700');
    ly += 20;
  }
  text(ctx, 'SEASON LOG', rx + 18, ly + 6, 12, COLORS.brassBright, 'left', '700');
  ly += 26;
  for (const entry of game.profile.seasonLog.slice(0, 3)) {
    text(ctx, entry.when + ' · ' + entry.district + ' · ' + entry.escapes + ' escapes · ' +
      entry.score.toLocaleString('en-US') + ' · ' + entry.difficulty + (entry.won ? ' · WON' : ''),
      rx + 18, ly, 11.5, COLORS.dim, 'left', '500');
    ly += 17;
  }

  game.clickRegions = [];
  const label = final ? 'ENTER — new run from the Saltmarket Steps'
    : 'ENTER — choose a perk, then district ' + (game.districtIndex + 2 > 12 ? '1 (endless)' : game.districtIndex + 2);
  panel(ctx, VIEW_W / 2 - 300, 416, 600, 40, '#14505f');
  text(ctx, label, VIEW_W / 2, 436, 15, COLORS.brassBright, 'center', '700');
  game.clickRegions.push({ x: VIEW_W / 2 - 300, y: 416, w: 600, h: 40, action: 'continue', data: 0 });
}

function drawHelpOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(3,16,22,0.92)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'HOW TO RIDE THE TIDE', VIEW_W / 2, 52, 30, COLORS.brassBright, 'center', '800');
  const lines = [
    ['GOAL', 'Cross each flooded district to the coral EXIT beacon before the tide fills every street. 12 districts, then endless.'],
    ['MOVE', 'WASD / arrow keys, or click any corridor and the brass dotted path walks you there. Steps and time are counted.'],
    ['THE FLOOD', 'Water spreads cell by cell from the ≋ inlets. Flooded streets slow you and drain breath; empty breath costs a lantern heart and your carried relics.'],
    ['SLUICES', 'Stand by a ◎ wheel and press E to shut it: water cannot pass, so you redraw which streets drown. Shut the right one and the beacon stays dry.'],
    ['KEYS + GATES', 'Brass keys open tide gates (one key each). The gate barring the escape route always has keys on your side of it.'],
    ['RELICS', 'Carried relics multiply: n relics bank for n × 120 × (n+1). Bank at a mint SHRINE, or carry them out the exit — but a warden or the flood sinks the lot.'],
    ['KEEPERS', 'Touch a waiting lantern-keeper and they follow your trail. Deliver them to a shrine or the beacon for +300.'],
    ['WARDENS', 'Brass-masked patrols. Their ? bar fills in your lantern light; full means they hunt by the corridors. Flood slows them too — lure them into deep water.'],
    ['PERKS + FEATS', 'Escape a district, choose 1 of 3 perks. Twelve feats track the season; the chart (right) fills as you explore.'],
    ['KEYS', 'P pause · H help · M mute · R restart district · 1–3 choose perk · ENTER continue'],
  ];
  let ly = 96;
  for (const [head, body] of lines) {
    text(ctx, head, 150, ly, 13, COLORS.mint, 'left', '800');
    wrapText(ctx, body, 300, ly, 830, 12.5, COLORS.ink, 16);
    ly += 36;
  }
  text(ctx, 'press H to return', VIEW_W / 2, VIEW_H - 24, 13, COLORS.brassBright, 'center', '700');
}

export function render(ctx, game) {
  drawBackground(ctx, game);
  drawMaze(ctx, game);
  drawLeftHud(ctx, game);
  drawRightHud(ctx, game);
  if (game.screen === 'title') drawTitleScreen(ctx, game);
  else if (game.screen === 'perk') drawPerkScreen(ctx, game);
  else if (game.screen === 'results') drawResultsScreen(ctx, game);
  else game.clickRegions = [];
  if (game.helpOpen) drawHelpOverlay(ctx, game);
  if (game.paused && game.screen === 'play') {
    ctx.fillStyle = 'rgba(3,16,22,0.7)';
    ctx.fillRect(MAZE_X, 0, MAZE_W, VIEW_H);
    text(ctx, '⏸ PAUSED — the tide holds its breath', MAZE_X + MAZE_W / 2, VIEW_H / 2, 22, COLORS.brassBright, 'center', '800');
    text(ctx, 'press P to resume', MAZE_X + MAZE_W / 2, VIEW_H / 2 + 34, 14, COLORS.ink, 'center', '600');
  }
}
