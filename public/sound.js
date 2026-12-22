// Звуки синтезируются на лету (Web Audio): удары, выстрелы, взрывы, интерфейс и фон природы
let ctx = null, master = null, sfx = null, amb = null, noiseBuf = null;
let volume = 1;
try { volume = Number(localStorage.getItem('piski-volume') ?? 1); } catch { /* нет хранилища */ }

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.connect(master);
  sfx = ctx.createGain(); sfx.gain.value = 0.7; sfx.connect(comp);
  amb = ctx.createGain(); amb.gain.value = 0.25; amb.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  startAmbient();
  return true;
}
addEventListener('pointerdown', () => { init(); if (ctx?.state === 'suspended') ctx.resume(); });
addEventListener('keydown', () => { init(); if (ctx?.state === 'suspended') ctx.resume(); });

export function setVolume(v) {
  volume = v;
  try { localStorage.setItem('piski-volume', String(v)); } catch { /* нет хранилища */ }
  if (master) master.gain.value = v;
}
export const getVolume = () => volume;

// ---------- кирпичики ----------
function out(gain, pan) {
  const g = ctx.createGain(); g.gain.value = gain;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(sfx); }
  else g.connect(sfx);
  return g;
}
function noise(dest, t, dur, { type = 'bandpass', f = 1000, f2 = f, q = 1, a = 1, attack = 0.003 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const flt = ctx.createBiquadFilter(); flt.type = type; flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t); flt.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(a, t + attack); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt); flt.connect(env); env.connect(dest);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
function tone(dest, t, dur, { type = 'sine', f = 440, f2 = f, a = 0.5, attack = 0.004 } = {}) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(a, t + attack); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(env); env.connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
}
const vary = (v, k = 0.08) => v * (1 + (Math.random() - 0.5) * k * 2);

// ---------- набор звуков ----------
const SOUNDS = {
  chop: (d, t) => { noise(d, t, 0.12, { f: 900, f2: 300, q: 2, a: 0.9 }); tone(d, t, 0.1, { type: 'triangle', f: vary(160), f2: 80, a: 0.6 }); },
  mine: (d, t) => { tone(d, t, 0.18, { type: 'square', f: vary(1900), f2: 1700, a: 0.18 }); tone(d, t, 0.25, { type: 'sine', f: vary(2900), a: 0.12 }); noise(d, t, 0.08, { f: 3000, q: 1, a: 0.5 }); },
  build: (d, t) => { noise(d, t, 0.06, { f: 1400, q: 3, a: 0.8 }); tone(d, t, 0.08, { type: 'triangle', f: vary(320), f2: 200, a: 0.5 }); },
  remove: (d, t) => SOUNDS.build(d, t),
  craft: (d, t) => { tone(d, t, 0.5, { type: 'triangle', f: vary(1250), a: 0.25 }); tone(d, t, 0.4, { type: 'sine', f: vary(2620), a: 0.12 }); noise(d, t, 0.05, { f: 4000, a: 0.5 }); },
  harvest: (d, t) => noise(d, t, 0.18, { f: 2500, f2: 4000, q: 0.8, a: 0.4, attack: 0.03 }),
  gather: (d, t) => SOUNDS.harvest(d, t),
  cook: (d, t) => noise(d, t, 0.5, { type: 'highpass', f: 3000, a: 0.15, attack: 0.05 }),
  fist: (d, t) => { noise(d, t, 0.08, { f: 400, f2: 200, q: 1, a: 0.9 }); },
  bite: (d, t) => { noise(d, t, 0.12, { f: 700, f2: 300, q: 4, a: 0.7 }); tone(d, t, 0.15, { type: 'sawtooth', f: 180, f2: 90, a: 0.15 }); },
  spear: (d, t) => noise(d, t, 0.16, { f: 600, f2: 2400, q: 2, a: 0.6, attack: 0.02 }),
  sword: (d, t) => { noise(d, t, 0.18, { f: 800, f2: 3500, q: 3, a: 0.6, attack: 0.02 }); tone(d, t + 0.1, 0.25, { type: 'triangle', f: 1800, a: 0.06 }); },
  relic: (d, t) => { noise(d, t, 0.2, { f: 900, f2: 5000, q: 4, a: 0.6, attack: 0.02 }); tone(d, t, 0.35, { type: 'sine', f: 880, f2: 1760, a: 0.15 }); },
  bow: (d, t) => { tone(d, t, 0.18, { type: 'sawtooth', f: vary(220), f2: 110, a: 0.25 }); noise(d, t, 0.15, { f: 2000, f2: 800, q: 1, a: 0.2 }); },
  rifle: (d, t) => { noise(d, t, 0.25, { type: 'lowpass', f: 3500, f2: 300, q: 0.7, a: 1 }); tone(d, t, 0.15, { type: 'sine', f: 120, f2: 45, a: 0.8 }); },
  shotgun: (d, t) => { noise(d, t, 0.4, { type: 'lowpass', f: 2500, f2: 200, q: 0.7, a: 1 }); tone(d, t, 0.25, { type: 'sine', f: 90, f2: 35, a: 1 }); },
  sniper: (d, t) => { noise(d, t, 0.08, { type: 'highpass', f: 2000, a: 1 }); noise(d, t, 0.7, { type: 'lowpass', f: 1800, f2: 150, a: 0.6 }); tone(d, t, 0.2, { type: 'sine', f: 140, f2: 40, a: 0.8 }); },
  laser: (d, t) => { tone(d, t, 0.22, { type: 'square', f: vary(1600), f2: 300, a: 0.18 }); tone(d, t, 0.22, { type: 'sawtooth', f: vary(1620), f2: 310, a: 0.1 }); },
  claw: (d, t) => tone(d, t, 0.15, { type: 'square', f: vary(1300), f2: 400, a: 0.14 }),
  turret: (d, t) => { noise(d, t, 0.08, { type: 'lowpass', f: 3000, f2: 600, a: 0.7 }); tone(d, t, 0.06, { type: 'square', f: 300, f2: 120, a: 0.15 }); },
  cannon: (d, t) => { noise(d, t, 0.9, { type: 'lowpass', f: 900, f2: 60, a: 1 }); tone(d, t, 0.5, { type: 'sine', f: 70, f2: 30, a: 1 }); },
  trap: (d, t) => { tone(d, t, 0.12, { type: 'square', f: 900, f2: 300, a: 0.2 }); noise(d, t, 0.1, { f: 2500, a: 0.6 }); },
  boom: (d, t) => { noise(d, t, 1.4, { type: 'lowpass', f: 1400, f2: 40, q: 0.5, a: 1 }); tone(d, t, 0.8, { type: 'sine', f: 60, f2: 22, a: 1 }); noise(d, t + 0.05, 0.6, { f: 300, f2: 100, a: 0.5 }); },
  hit_blood: (d, t) => noise(d, t, 0.1, { f: 500, f2: 250, q: 2, a: 0.5 }),
  hit_oil: (d, t) => { tone(d, t, 0.12, { type: 'square', f: vary(700), f2: 500, a: 0.1 }); noise(d, t, 0.06, { f: 3500, a: 0.4 }); },
  hit_wall: (d, t) => noise(d, t, 0.12, { f: 300, f2: 150, q: 1, a: 0.7 }),
  hit_cover: (d, t) => noise(d, t, 0.1, { f: 1200, q: 1, a: 0.3 }),
  tree: (d, t) => { noise(d, t, 0.6, { f: 400, f2: 120, q: 1, a: 0.6, attack: 0.15 }); noise(d, t + 0.55, 0.4, { type: 'lowpass', f: 500, f2: 80, a: 1 }); },
  rock: (d, t) => { noise(d, t, 0.4, { type: 'lowpass', f: 1500, f2: 200, a: 0.8 }); tone(d, t, 0.2, { type: 'triangle', f: 110, f2: 60, a: 0.4 }); },
  scrap: (d, t) => { for (let k = 0; k < 4; k++) tone(d, t + k * 0.05, 0.12, { type: 'square', f: vary(600 + k * 300, 0.3), a: 0.08 }); },
  done_build: (d, t) => { tone(d, t, 0.15, { type: 'triangle', f: 520, a: 0.15 }); tone(d, t + 0.08, 0.2, { type: 'triangle', f: 780, a: 0.12 }); },
  done_craft: (d, t) => { tone(d, t, 0.6, { type: 'triangle', f: 1050, a: 0.2 }); tone(d, t, 0.6, { type: 'sine', f: 1580, a: 0.12 }); },
  die: (d, t) => { tone(d, t, 0.5, { type: 'sawtooth', f: 220, f2: 70, a: 0.15 }); noise(d, t + 0.25, 0.3, { type: 'lowpass', f: 600, f2: 100, a: 0.6 }); },
  die_bot: (d, t) => { noise(d, t, 0.6, { f: 3000, f2: 300, a: 0.7 }); for (let k = 0; k < 5; k++) tone(d, t + k * 0.06, 0.1, { type: 'square', f: vary(1500, 0.5), a: 0.06 }); },
  thunder: (d, t) => { noise(d, t + 0.3, 2.5, { type: 'lowpass', f: 400, f2: 40, q: 0.4, a: 1, attack: 0.08 }); },
  // интерфейс
  click: (d, t) => tone(d, t, 0.05, { type: 'square', f: 900, f2: 700, a: 0.05 }),
  place: (d, t) => { tone(d, t, 0.06, { type: 'triangle', f: 500, f2: 650, a: 0.12 }); },
  error: (d, t) => { tone(d, t, 0.12, { type: 'square', f: 180, a: 0.08 }); tone(d, t + 0.13, 0.15, { type: 'square', f: 140, a: 0.08 }); },
  ding: (d, t) => { tone(d, t, 0.35, { type: 'sine', f: 1320, a: 0.12 }); tone(d, t + 0.09, 0.4, { type: 'sine', f: 1760, a: 0.1 }); },
  alarm: (d, t) => { for (let k = 0; k < 3; k++) { tone(d, t + k * 0.42, 0.2, { type: 'sawtooth', f: 620, a: 0.09 }); tone(d, t + k * 0.42 + 0.2, 0.2, { type: 'sawtooth', f: 480, a: 0.09 }); } },
  chat: (d, t) => tone(d, t, 0.1, { type: 'sine', f: 1100, f2: 1400, a: 0.08 }),
  research: (d, t) => { [660, 880, 1100, 1320].forEach((f, k) => tone(d, t + k * 0.09, 0.3, { type: 'triangle', f, a: 0.1 })); },
};
const KEYS = { hit: (k) => 'hit_' + k, done: (k) => (k === 'build' ? 'done_build' : k === 'craft' ? 'done_craft' : k), die: (k) => (k === 'bot' ? 'die_bot' : 'die') };

// ---------- воспроизведение с громкостью по расстоянию от камеры ----------
const last = new Map();
let cam = { x: 0, y: 0, z: 2, w: 40 };
export function setCamera(c) { cam = c; }
export function play(name, x, y) {
  if (!ctx || ctx.state !== 'running' || !SOUNDS[name] || volume <= 0) return;
  const now = ctx.currentTime;
  // одинаковые звуки не чаще 25 раз в секунду
  if (now - (last.get(name) || 0) < 0.04) return;
  last.set(name, now);
  let gain = 1, pan = 0;
  if (x != null) {
    const d = Math.hypot(x - cam.x, y - cam.y), half = cam.w / 2;
    if (d > half * 1.6) return;
    gain = Math.max(0, 1 - Math.max(0, d - half * 0.4) / (half * 1.2));
    pan = (x - cam.x) / half;
    gain *= Math.min(1, 0.45 + cam.z * 0.25);
  }
  if (gain <= 0.02) return;
  SOUNDS[name](out(gain, pan), now + 0.005);
}
export function playFx(e) { const [type, x, y, k] = e; const key = KEYS[type]?.(k) ?? type; play(key, x, y); }
export function playShot(s) { play(s[4], s[0], s[1]); }

// ---------- фон: ветер, дождь, птицы днём, сверчки ночью ----------
let wind, rain, weatherNow = 'clear', night = false;
function loop(f, q, type, gain) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(flt); flt.connect(g); g.connect(amb); src.start();
  return { g, flt };
}
function startAmbient() {
  wind = loop(400, 0.5, 'lowpass', 0.25);
  rain = loop(2500, 0.3, 'bandpass', 0);
  setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    wind.flt.frequency.setTargetAtTime(250 + Math.random() * 400, t, 1.5);
    wind.g.gain.setTargetAtTime((weatherNow === 'storm' ? 0.6 : 0.18) + Math.random() * 0.1, t, 1.5);
    rain.g.gain.setTargetAtTime(weatherNow === 'rain' ? 0.35 : weatherNow === 'storm' ? 0.55 : 0, t, 1);
    if (weatherNow === 'rain' || weatherNow === 'storm' || weatherNow === 'snow') return;
    if (!night && Math.random() < 0.35) {
      // щебет птиц
      const base = 2200 + Math.random() * 1600;
      for (let k = 0; k < 2 + ((Math.random() * 4) | 0); k++) tone(amb, t + k * 0.12, 0.09, { type: 'sine', f: base * (1 + Math.random() * 0.3), f2: base * 1.4, a: 0.12 });
    } else if (night && Math.random() < 0.6) {
      for (let k = 0; k < 3; k++) tone(amb, t + k * 0.07, 0.04, { type: 'square', f: 4200, a: 0.03 });
    }
  }, 1200);
}
export function setWorld(weather, isNight) { weatherNow = weather; night = isNight; }
