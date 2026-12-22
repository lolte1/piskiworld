// Звуки: готовые файлы из /sfx (их делает tools/make_sounds.py), фон природы и музыка в партии
let ctx = null, master = null, sfx = null, amb = null, music = null;
const buffers = new Map();
let volume = 1;
try { volume = Number(localStorage.getItem('piski-volume') ?? 1); } catch { /* нет хранилища */ }

const NAMES = ['chop', 'mine', 'build', 'remove', 'craft', 'harvest', 'gather', 'cook', 'fist', 'bite', 'spear', 'sword', 'relic', 'bow', 'rifle', 'shotgun', 'sniper',
  'laser', 'claw', 'turret', 'cannon', 'trap', 'boom', 'hit_blood', 'hit_oil', 'hit_wall', 'hit_cover', 'tree', 'rock', 'scrap', 'done_build', 'done_craft', 'die', 'die_bot',
  'thunder', 'click', 'place', 'error', 'ding', 'alarm', 'chat', 'research', 'loop_wind', 'loop_rain', 'loop_fire', 'music_game'];
// громкость отдельных звуков относительно друг друга
const GAIN = { chop: 0.8, mine: 0.9, build: 0.8, remove: 0.8, craft: 0.7, harvest: 0.6, gather: 0.6, cook: 0.5, click: 0.35, place: 0.5, error: 0.5, ding: 0.45,
  chat: 0.5, alarm: 0.6, research: 0.6, hit_blood: 0.7, hit_cover: 0.6, turret: 0.7, rifle: 0.9, shotgun: 1, sniper: 1, cannon: 1, boom: 1, thunder: 0.9 };
// чем часто звучащее, тем шире разброс высоты, чтобы не надоедало
const PITCH = { chop: 0.12, mine: 0.1, build: 0.12, remove: 0.12, rifle: 0.06, turret: 0.08, hit_blood: 0.15, hit_oil: 0.12, hit_wall: 0.12, bow: 0.08, spear: 0.1, sword: 0.08, fist: 0.15, click: 0.04, harvest: 0.15, gather: 0.15 };

function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.connect(master);
  sfx = ctx.createGain(); sfx.gain.value = 0.8; sfx.connect(comp);
  amb = ctx.createGain(); amb.gain.value = 0.5; amb.connect(comp);
  music = ctx.createGain(); music.gain.value = 0; music.connect(master);
  for (const n of NAMES) {
    fetch(`/sfx/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buf) => {
      buffers.set(n, buf);
      if (n.startsWith('loop_')) startLoop(n);
      if (n === 'music_game' && wantMusic) startMusic();
    }).catch(() => {});
  }
  setInterval(nature, 1300);
}
const wake = () => { init(); if (ctx?.state === 'suspended') ctx.resume(); };
addEventListener('pointerdown', wake);
addEventListener('keydown', wake);

export function setVolume(v) {
  volume = v;
  try { localStorage.setItem('piski-volume', String(v)); } catch { /* нет хранилища */ }
  if (master) master.gain.value = v;
}
export const getVolume = () => volume;

let cam = { x: 0, y: 0, z: 2, w: 40 };
export function setCamera(c) { cam = c; }

const last = new Map();
export function play(name, x, y) {
  if (!ctx || ctx.state !== 'running' || volume <= 0) return;
  const buf = buffers.get(name);
  if (!buf) return;
  const now = ctx.currentTime;
  if (now - (last.get(name) || 0) < 0.035) return;
  last.set(name, now);
  let gain = GAIN[name] ?? 0.8, pan = 0;
  if (x != null) {
    const d = Math.hypot(x - cam.x, y - cam.y), half = cam.w / 2;
    if (d > half * 1.6) return;
    gain *= Math.max(0, 1 - Math.max(0, d - half * 0.4) / (half * 1.2)) * Math.min(1, 0.45 + cam.z * 0.2);
    pan = Math.max(-1, Math.min(1, (x - cam.x) / half)) * 0.7;
  }
  if (gain <= 0.02) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const k = PITCH[name] ?? 0.05;
  src.playbackRate.value = 1 + (Math.random() - 0.5) * 2 * k;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(g);
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(sfx); } else g.connect(sfx);
  src.start();
}
const KEYS = { hit: (k) => 'hit_' + k, done: (k) => (k === 'build' ? 'done_build' : k === 'craft' ? 'done_craft' : k === 'steam' ? 'cook' : k), die: (k) => (k === 'bot' ? 'die_bot' : 'die'), bolt: () => 'thunder' };
export function playFx(e) { const [type, x, y, k] = e; play(KEYS[type]?.(k) ?? type, x, y); }
export function playShot(s) { play(s[4], s[0], s[1]); }

// ---------- фон ----------
const loops = new Map();
function startLoop(name) {
  const src = ctx.createBufferSource(); src.buffer = buffers.get(name); src.loop = true;
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(g); g.connect(amb); src.start(0, Math.random() * src.buffer.duration);
  loops.set(name, g);
}
let weatherNow = 'clear', night = false, fireNear = 0;
export function setWorld(weather, isNight, fires = 0) {
  weatherNow = weather; night = isNight; fireNear = fires;
  if (!ctx) return;
  const t = ctx.currentTime;
  const set = (n, v) => loops.get(n)?.gain.setTargetAtTime(v, t, 0.8);
  set('loop_wind', weather === 'storm' ? 0.9 : weather === 'snow' ? 0.5 : 0.3);
  set('loop_rain', weather === 'rain' ? 0.5 : weather === 'storm' ? 0.8 : 0);
  set('loop_fire', Math.min(0.6, fires * 0.15));
}
// птицы днём, сверчки ночью — короткие синтезированные звуки
function chirp(t, f, f2, d, a, type = 'sine') {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(amb); o.start(t); o.stop(t + d + 0.02);
}
function nature() {
  if (!ctx || ctx.state !== 'running' || ['rain', 'storm', 'snow'].includes(weatherNow)) return;
  const t = ctx.currentTime;
  if (!night && Math.random() < 0.35) {
    const base = 2200 + Math.random() * 1600;
    for (let k = 0; k < 2 + ((Math.random() * 4) | 0); k++) chirp(t + k * 0.12, base * (1 + Math.random() * 0.3), base * 1.4, 0.09, 0.05);
  } else if (night && Math.random() < 0.6) {
    for (let k = 0; k < 3; k++) chirp(t + k * 0.07, 4200, 4100, 0.04, 0.015, 'square');
  }
}

// ---------- музыка в партии ----------
let wantMusic = false, musicSrc = null;
let musicOn = true;
try { musicOn = localStorage.getItem('piski-music') !== 'off'; } catch { /* нет хранилища */ }
function startMusic() {
  if (musicSrc || !buffers.has('music_game')) return;
  musicSrc = ctx.createBufferSource(); musicSrc.buffer = buffers.get('music_game'); musicSrc.loop = true;
  musicSrc.connect(music); musicSrc.start();
  music.gain.setTargetAtTime(musicOn ? 0.28 : 0, ctx.currentTime, 2);
}
export function gameMusic() { wantMusic = true; init(); if (ctx) startMusic(); }
export function toggleMusic() {
  musicOn = !musicOn;
  try { localStorage.setItem('piski-music', musicOn ? 'on' : 'off'); } catch { /* нет хранилища */ }
  if (music) music.gain.setTargetAtTime(musicOn ? 0.28 : 0, ctx.currentTime, 0.5);
  return musicOn;
}
export const musicEnabled = () => musicOn;
