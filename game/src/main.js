// Boot, input and the fixed-step loop. Keyboard (WASD/arrows, E, P, H, M, R,
// 1–3, ENTER) and mouse (click-to-path in the maze, click cards on screens).

import { VIEW_W, VIEW_H } from './config.js';
import { Game, saveProfile } from './world.js';
import { render, mazeGeometry } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, setMuted, isMuted, sfx, startTideDrone } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261212) >>> 0;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const game = new Game(seed);
if (shot) {
  stageShot(game, shot);
  const caption = document.querySelector('p');
  if (caption) caption.style.display = 'none';
}

const keys = new Set();
function inputVector() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  return { x, y };
}

function continueFlow() {
  if (game.screen === 'results') {
    if (game.finalResult) {
      game.newRun(0);
    } else {
      game.offerPerks();
    }
  } else if (game.screen === 'title') {
    game.newRun(0);
    ensureAudio();
    startTideDrone();
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  ensureAudio();
  keys.add(key);
  if (key === 'h') game.helpOpen = !game.helpOpen;
  else if (key === 'p' && game.screen === 'play') game.paused = !game.paused;
  else if (key === 'm') { setMuted(!isMuted()); game.say(isMuted() ? 'Muted.' : 'Sound on.'); }
  else if (key === 'e' && game.screen === 'play' && !game.paused) game.workSluice();
  else if (key === 'r' && game.screen === 'play') {
    const index = game.districtIndex;
    game.startDistrict(index, false);
    game.say('District restarted — the tide resets, your perks stay.');
  } else if (key === 'enter') continueFlow();
  else if (game.screen === 'perk' && ['1', '2', '3'].includes(key)) {
    game.choosePerk(Number(key) - 1);
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
  const y = ((event.clientY - rect.top) / rect.height) * VIEW_H;

  if (game.screen !== 'play') {
    for (const region of game.clickRegions || []) {
      if (x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) {
        sfx.click();
        if (region.action === 'district') { game.newRun(region.data); startTideDrone(); }
        else if (region.action === 'difficulty') {
          game.profile.difficulty = region.data;
          saveProfile(game.profile);
          game.startDistrict(game.districtIndex, true);
        } else if (region.action === 'perk') game.choosePerk(region.data);
        else if (region.action === 'continue') continueFlow();
        return;
      }
    }
    return;
  }

  // In the maze: click a sluice beside you to work it, otherwise click-to-path.
  const { cell, ox, oy } = mazeGeometry(game);
  const cellX = Math.floor((x - ox) / cell);
  const cellY = Math.floor((y - oy) / cell);
  const sluice = game.district.sluices.find((s) => s.x === cellX && s.y === cellY);
  if (sluice && Math.hypot(sluice.x - game.player.x, sluice.y - game.player.y) < 1.6) {
    game.workSluice();
    return;
  }
  if (game.setClickTarget(cellX, cellY)) sfx.click();
  else game.say('No dry route there — a gate, a wall, or the water says no.');
});

// Fixed-step simulation (120 Hz) decoupled from the display refresh.
let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;
function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  accumulator += dt;
  while (accumulator >= STEP) {
    if (!shot) game.update(STEP, inputVector());
    else game.now += STEP; // staged screenshots: animate water/glow, freeze rules
    accumulator -= STEP;
  }
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
