// Synthesised WebAudio: no audio files, every sound is a few oscillators.
// A low tide-drone under the run, brass for keys and gates, water for sluices.

let ctx = null;
let master = null;
let muted = false;
let droneNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain || 0.18, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 900;
  const g = ctx.createGain();
  g.gain.value = gain || 0.2;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  step() { noiseBurst(0.05, 0.03, 500); },
  splash() { noiseBurst(0.16, 0.12, 1400); },
  key() { tone(1320, 0.12, 'triangle', 0.16); tone(1980, 0.18, 'triangle', 0.12, null, 0.06); },
  gate() { tone(180, 0.5, 'sawtooth', 0.1, 90); noiseBurst(0.4, 0.1, 600); tone(880, 0.3, 'triangle', 0.1, null, 0.25); },
  sluice() { noiseBurst(0.5, 0.18, 1100); tone(240, 0.4, 'sine', 0.12, 140); },
  relic(carried) { const base = 660 * Math.pow(2, Math.min(carried, 8) / 12); tone(base, 0.16, 'sine', 0.16); tone(base * 1.5, 0.22, 'sine', 0.1, null, 0.05); },
  bank() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, null, i * 0.07)); },
  keeper() { tone(784, 0.2, 'sine', 0.14); tone(1175, 0.3, 'sine', 0.12, null, 0.1); },
  alarm() { tone(392, 0.18, 'square', 0.07); tone(392, 0.18, 'square', 0.07, null, 0.22); },
  caught() { tone(220, 0.6, 'sawtooth', 0.16, 55); noiseBurst(0.5, 0.16, 700); },
  escape() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.15, null, i * 0.1)); },
  perk() { tone(587, 0.2, 'triangle', 0.14); tone(880, 0.3, 'triangle', 0.14, null, 0.09); },
  click() { tone(740, 0.06, 'triangle', 0.08); },
  denied() { tone(196, 0.16, 'square', 0.08, 147); },
};

export function startTideDrone() {
  if (!ctx || droneNodes) return;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 55;
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 0.012;
  g.gain.value = 0.03;
  lfo.connect(lfoGain); lfoGain.connect(g.gain);
  osc.connect(g); g.connect(master);
  osc.start(); lfo.start();
  droneNodes = { osc, lfo, g };
}

export function setDroneTension(fraction) {
  if (droneNodes) droneNodes.osc.frequency.value = 55 + fraction * 40;
}
