// Отрисовка мира: земля (заранее), тени, объекты и люди по рядам (объём), частицы, свет и погода
import { S, GROUND, OBJ, TREES, LIFT, FLAT, BLOCKS, COLORS, FOE, FOE_SIZE, ANIMAL, TOOL, WEAPON, ARROW, ARTIFACT, ZZZ, ICON, ORDER_ICON, person, drone } from './sprites.js';

const T_WATER = 5, T_MOUNTAIN = 6, T_SNOW = 3;
const O = { TREE: 1, BUSH: 2, ROCK: 3, ORE: 4, WALL: 10, DOOR: 11, FLOOR: 12, BED: 13, STOVE: 15, FARM: 16, TORCH: 18, SWALL: 19, TRAP: 21, MINE: 22, TURRET: 23, CANNON: 24, CROP: 26, HUT: 27, FIRE: 28, SCRAP: 30, FORGE1: 33, FORGE3: 35, SOLAR: 37, WIND: 38, GEN: 39, BATTERY: 40, LAMP: 41, ESTOVE: 42, TV: 43, HORSESHOE: 44, GRAVE: 45, GRAVE_FULL: 46, TILE: 47, MFLOOR: 48, CAMPFIRE: 49, HEATER: 50, TAILOR: 51 };
export const ITEM_R = ['', 'wood', 'stone', 'metal', 'parts', 'scrap', 'raw', 'meal', 'corpse', 'cloth'];
const TALL_SHADOW = new Set([O.TREE, O.TURRET, O.CANNON, O.TORCH, O.SOLAR, O.WIND, O.GEN, O.BATTERY, O.LAMP, O.HEATER]);

// ---------- спрайты, которые проще нарисовать здесь ----------
function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g);
  return c;
}
export const EXTRA = {
  [O.SOLAR]: canvas(16, 20, (px) => { px(0, 6, 16, 12, '#1f3550'); for (let x = 0; x < 16; x += 4) px(x, 6, 1, 12, '#5d7fa6'); px(0, 11, 16, 1, '#5d7fa6'); px(0, 6, 16, 1, '#8fb3d9'); px(2, 18, 2, 2, '#55595f'); px(12, 18, 2, 2, '#55595f'); }),
  [O.WIND]: canvas(16, 32, (px) => { px(7, 8, 2, 24, '#d8dde4'); px(7, 8, 1, 24, '#ffffff'); px(5, 28, 6, 4, '#9aa3ad'); }),
  [O.GEN]: canvas(16, 22, (px) => { px(1, 6, 14, 14, '#5c6a3a'); px(1, 6, 14, 2, '#7a8a4e'); px(3, 10, 6, 6, '#2b2826'); px(11, 2, 3, 6, '#3a3d44'); px(4, 12, 4, 3, '#e8742c'); px(10, 12, 3, 1, '#e0b23c'); }),
  [O.BATTERY]: canvas(16, 20, (px) => { px(2, 4, 12, 15, '#3a6e4a'); px(2, 4, 12, 2, '#57b560'); px(5, 2, 2, 2, '#d8dde4'); px(9, 2, 2, 2, '#d8dde4'); px(4, 8, 8, 8, '#244a32'); }),
  [O.LAMP]: canvas(16, 26, (px) => { px(7, 8, 2, 18, '#55595f'); px(4, 4, 8, 5, '#3a3d44'); px(5, 8, 6, 2, '#fff3c0'); }),
  [O.ESTOVE]: canvas(16, 20, (px) => { px(1, 4, 14, 15, '#d8dde4'); px(1, 4, 14, 2, '#ffffff'); px(3, 7, 4, 3, '#2b2f36'); px(9, 7, 4, 3, '#2b2f36'); px(3, 12, 10, 5, '#9aa3ad'); px(12, 13, 1, 1, '#5ad7ff'); }),
  [O.TV]: canvas(16, 20, (px) => { px(1, 3, 14, 11, '#2b2f36'); px(2, 4, 12, 9, '#16202b'); px(4, 14, 8, 2, '#3a3d44'); px(3, 16, 10, 3, '#7a5432'); }),
  [O.HORSESHOE]: canvas(16, 16, (px) => { px(7, 3, 2, 9, '#7a5432'); px(4, 12, 8, 2, '#6b4a2b'); px(10, 6, 4, 1, '#9aa3ad'); px(10, 9, 4, 1, '#9aa3ad'); px(13, 6, 1, 4, '#9aa3ad'); }),
  [O.GRAVE]: canvas(16, 16, (px) => { px(3, 2, 10, 13, '#4a3626'); px(4, 3, 8, 11, '#2b1d10'); }),
  [O.GRAVE_FULL]: canvas(16, 20, (px) => { px(3, 6, 10, 13, '#6b4a2b'); px(3, 6, 10, 2, '#8a5f38'); px(6, 0, 4, 9, '#9aa3ad'); px(4, 2, 8, 2, '#9aa3ad'); px(6, 0, 4, 1, '#cfd3d8'); }),
  [O.CAMPFIRE]: canvas(16, 16, (px) => { for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2; px(7 + Math.cos(t) * 6, 9 + Math.sin(t) * 4, 3, 2, '#6d6a66'); } px(4, 9, 8, 2, '#5e3f24'); px(6, 7, 4, 4, '#3a2a1e'); }),
  [O.HEATER]: canvas(16, 20, (px) => { px(2, 4, 12, 15, '#9aa3ad'); px(2, 4, 12, 2, '#c9d1da'); for (let y = 8; y < 17; y += 3) px(4, y, 8, 1, '#e8742c'); px(12, 2, 2, 3, '#55595f'); }),
  [O.TAILOR]: canvas(16, 20, (px) => { px(0, 7, 16, 8, '#7a5634'); px(0, 7, 16, 2, '#a97746'); px(1, 15, 2, 5, '#5e3f24'); px(13, 15, 2, 5, '#5e3f24'); px(3, 3, 6, 4, '#c9b08a'); px(10, 2, 2, 6, '#9aa3ad'); px(9, 4, 4, 1, '#cfd3d8'); }),
  [O.TILE]: canvas(16, 16, (px) => { px(0, 0, 16, 16, '#8f8a82'); for (const [x, y] of [[0, 0], [8, 8], [8, 0], [0, 8]]) { px(x + 1, y + 1, 6, 6, (x + y) % 16 ? '#a29c93' : '#99938a'); } }),
  [O.MFLOOR]: canvas(16, 16, (px) => { px(0, 0, 16, 16, '#6c747e'); for (let i = 0; i < 16; i += 4) px(i, 0, 1, 16, '#5b626b'); px(0, 0, 16, 1, '#87909b'); for (const x of [2, 10]) px(x, 6, 2, 2, '#9aa3ad'); }),
};
const objSprite = (o) => EXTRA[o] || OBJ[o];
// лопасти ветряка
function drawRotor(g, x, y, s, t) {
  g.save(); g.translate(x, y); g.rotate(t * 2.4);
  g.fillStyle = '#e8edf2';
  for (let k = 0; k < 3; k++) { g.rotate((Math.PI * 2) / 3); g.fillRect(-s * 0.06, 0, s * 0.12, s * 0.62); }
  g.restore();
}

// ---------- земля: рисуется один раз целиком, с переходами между типами и берегами ----------
function buildGround(terrain, W, H) {
  const c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const g = c.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = terrain[y * W + x];
    g.drawImage(GROUND[t][(x * 7 + y * 13 + ((x * y) % 5)) % 4], x * S, y * S);
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : terrain[y * W + x]);
  // порядок «кто на кого наползает»
  const rank = [3, 2, 1, 5, 0, -1, 4];
  const base = ['#5b8a43', '#3f6634', '#8a704d', '#dde4ea', '#d2bb80', '#33679e', '#59554f'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = at(x, y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = at(x + dx, y + dy);
      if (n < 0 || n === t) continue;
      const X = x * S, Y = y * S;
      if (t === T_WATER) {
        // пена у берега
        g.fillStyle = 'rgba(220,235,245,.55)';
        for (let k = 0; k < 16; k += 2) {
          const px = dx === 1 ? 15 - ((k / 2) % 2) : dx === -1 ? (k / 2) % 2 : k, py = dy === 1 ? 15 - ((k / 2) % 2) : dy === -1 ? (k / 2) % 2 : k;
          g.fillRect(X + (dx ? px : k), Y + (dy ? py : k), 1, 1);
        }
        continue;
      }
      if (n === T_WATER) {
        // мокрый берег
        g.fillStyle = 'rgba(40,30,20,.28)';
        if (dx) g.fillRect(X + (dx > 0 ? 13 : 0), Y, 3, 16); else g.fillRect(X, Y + (dy > 0 ? 13 : 0), 16, 3);
        continue;
      }
      if (rank[n] <= rank[t]) continue;
      // соседний тип наползает зубчатой кромкой
      g.fillStyle = base[n];
      for (let k = 0; k < 16; k++) {
        const depth = 1 + (((x * 31 + y * 17 + k * 7) % 5) > 2 ? 2 : 0) + ((k * 13 + x) % 3 === 0 ? 1 : 0);
        if (dx === 1) g.fillRect(X + 16 - depth, Y + k, depth, 1);
        else if (dx === -1) g.fillRect(X, Y + k, depth, 1);
        else if (dy === 1) g.fillRect(X + k, Y + 16 - depth, 1, depth);
        else g.fillRect(X + k, Y, 1, depth);
      }
    }
  }
  // глубина воды: чем дальше от берега, тем темнее
  const dist = new Uint8Array(W * H).fill(9);
  for (let pass = 0; pass < 4; pass++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (terrain[i] !== T_WATER) { dist[i] = 0; continue; }
    let m = 9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at(x + dx, y + dy); if (n >= 0) m = Math.min(m, dist[(y + dy) * W + x + dx] + 1); }
    dist[i] = Math.min(dist[i], m);
  }
  for (let i = 0; i < W * H; i++) if (terrain[i] === T_WATER && dist[i] > 1) {
    g.fillStyle = `rgba(10,25,60,${Math.min(0.35, (dist[i] - 1) * 0.1)})`;
    g.fillRect((i % W) * S, ((i / W) | 0) * S, S, S);
  }
  return c;
}

// ---------- частицы и следы ----------
const parts = [], decals = [], tracers = [], ghosts = [], lights = [], bolts = [];
function puff(x, y, n, col, opt = {}) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, v = (opt.v ?? 2) * (0.4 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opt.up ?? 1.5), g: opt.g ?? 6, life: 0, max: (opt.life ?? 0.6) * (0.6 + Math.random() * 0.8), col: Array.isArray(col) ? col[k % col.length] : col, s: opt.s ?? 1 });
  }
}
export function effect(e) {
  const [type, x, y, k] = e;
  if (type === 'hit') {
    if (k === 'blood') { puff(x, y - 0.4, 6, ['#a3202a', '#7a161e'], { v: 2.5, life: 0.5 }); decals.push({ x: x + (Math.random() - 0.5) * 0.5, y: y + 0.2, r: 2 + Math.random() * 2, col: 'rgba(110,15,20,.55)', life: 25 }); }
    else if (k === 'oil') { puff(x, y - 0.4, 7, ['#ffd860', '#ffffff', '#3a3330'], { v: 3, life: 0.4 }); }
    else if (k === 'wall') puff(x, y - 0.2, 6, ['#9a8f80', '#6b6157'], { v: 2, life: 0.6 });
    else if (k === 'cover') puff(x, y, 4, ['#cdb985'], { v: 1.5, life: 0.5 });
    else if (k === 'trap') puff(x, y, 6, ['#cfd3d8', '#a3202a'], { v: 2 });
  } else if (type === 'boom') {
    puff(x, y, 26, ['#fff1b0', '#f6c343', '#e8742c', '#5a5550', '#3a3733'], { v: 6, up: 2, life: 0.9, s: 2 });
    puff(x, y, 10, ['#6a655d', '#4a4742'], { v: 2, up: 3, g: -1, life: 1.6, s: 3 });
    decals.push({ x, y, r: 9, col: 'rgba(25,20,18,.5)', life: 40 });
    lights.push({ x, y, r: 9, life: 0.35, max: 0.35, col: '255,200,120' });
  } else if (type === 'done') {
    if (k === 'tree') { ghosts.push({ kind: 'tree', x, y, t: 0 }); puff(x, y, 10, ['#355f2c', '#4a7d3d', '#7a5432'], { v: 2.5 }); }
    else if (k === 'rock' || k === 'scrap') puff(x, y, 14, k === 'scrap' ? ['#8a8f96', '#b06a3c', '#5a5e64'] : ['#8a8478', '#6a655d', '#a39d92'], { v: 3, s: 2 });
    else if (k === 'build') puff(x, y + 0.3, 12, ['#cbbfa8', '#a99a80'], { v: 2.2, up: 0.5, g: 1, life: 0.8, s: 2 });
    else if (k === 'craft') puff(x, y - 0.3, 12, ['#ffd860', '#ffffff', '#e8742c'], { v: 3.5, life: 0.4 });
    else if (k === 'steam') puff(x, y - 0.3, 10, ['#e8edf2', '#c8d3dc'], { v: 1.2, up: 1.5, g: -1, life: 1.2, s: 3 });
  } else if (type === 'bolt') {
    bolts.push({ x, y, t: 0 });
    lights.push({ x, y, r: 14, life: 0.3, max: 0.3, col: '220,230,255' });
    puff(x, y, 16, ['#ffffff', '#cfe8ff', '#f6c343'], { v: 4, life: 0.5 });
  } else if (type === 'die') {
    ghosts.push({ kind: k === 'bot' ? 'wreck' : 'fall', x, y, t: 0 });
    if (k === 'bot') puff(x, y - 0.4, 14, ['#ffd860', '#3a3330', '#8a8f96'], { v: 3.5, s: 2 });
    else decals.push({ x, y: y + 0.2, r: 5, col: 'rgba(110,15,20,.6)', life: 60 });
  }
}
export function shot(s, now) {
  tracers.push({ x1: s[0], y1: s[1] - 0.45, x2: s[2], y2: s[3] - 0.4, w: s[4], t0: now });
  if (!['spear', 'sword', 'fist', 'relic', 'bite', 'trap'].includes(s[4])) lights.push({ x: s[0], y: s[1] - 0.5, r: s[4] === 'cannon' ? 5 : 2.5, life: 0.08, max: 0.08, col: s[4] === 'laser' || s[4] === 'claw' ? '255,90,110' : '255,220,150' });
}

// ---------- плавное движение между снимками ----------
const track = new Map();
function lerpUnit(u, now, key) {
  let t = track.get(key);
  if (!t || Math.hypot(t.tx - u.x, t.ty - u.y) > 3) { t = { px: u.x, py: u.y, tx: u.x, ty: u.y, t0: now, moving: 0 }; track.set(key, t); }
  if (t.tx !== u.x || t.ty !== u.y) {
    const k = Math.min(1, (now - t.t0) / 200);
    t.px = t.px + (t.tx - t.px) * k; t.py = t.py + (t.ty - t.py) * k;
    t.tx = u.x; t.ty = u.y; t.t0 = now; t.moving = now;
  }
  const k = Math.min(1, (now - t.t0) / 200);
  t.seen = now;
  return { x: t.px + (t.tx - t.px) * k, y: t.py + (t.ty - t.py) * k, moving: now - t.moving < 260 };
}
const aim = new Map();

// ---------- главная отрисовка ----------
export class Renderer {
  constructor(cv) {
    this.cv = cv;
    this.g = cv.getContext('2d');
    this.dark = document.createElement('canvas');
    this.ground = null;
    this.shake = 0;
  }

  setTerrain(terrain, W, H) { this.ground = buildGround(terrain, W, H); this.W = W; this.H = H; this.terrain = terrain; }

  draw(view, w, st, now, dt, ui) {
    const { cv, g } = this;
    const W = this.W, H = this.H;
    const s = S * view.z;
    const shx = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 6 : 0, shy = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 6 : 0;
    this.shake = Math.max(0, this.shake - dt * 2);
    const ox = cv.width / 2 - view.x * s + shx, oy = cv.height / 2 - view.y * s + shy;
    const SX = (x) => Math.round(ox + (x - 0.5) * s), SY = (y) => Math.round(oy + (y - 0.5) * s);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#0b0c0f';
    g.fillRect(0, 0, cv.width, cv.height);
    const x0 = Math.max(0, Math.floor(view.x - cv.width / 2 / s) - 1), x1 = Math.min(W - 1, Math.ceil(view.x + cv.width / 2 / s) + 1);
    const y0 = Math.max(0, Math.floor(view.y - cv.height / 2 / s) - 1), y1 = Math.min(H - 1, Math.ceil(view.y + cv.height / 2 / s) + 3);
    // земля одним куском
    g.drawImage(this.ground, x0 * S, y0 * S, (x1 - x0 + 1) * S, (y1 - y0 + 1) * S, SX(x0), SY(y0), (x1 - x0 + 1) * s, (y1 - y0 + 1) * s);
    // блики на воде
    const t = now / 1000;
    g.fillStyle = 'rgba(200,225,255,.22)';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (this.terrain[y * W + x] !== T_WATER) continue;
      const ph = Math.sin(t * 1.3 + x * 0.9 + y * 1.7);
      if (ph > 0.55) g.fillRect(SX(x) + ((x * 5 + Math.floor(t * 2)) % 10) * view.z, SY(y) + ((y * 7) % 12) * view.z, 4 * view.z, view.z);
    }
    const flatImg = (img, x, y, a = 1) => { g.globalAlpha = a; g.drawImage(img, SX(x), SY(y) + s - img.height * view.z, img.width * view.z, img.height * view.z); g.globalAlpha = 1; };
    // плоский слой: полы, грядки, ловушки, склады, провода, вещи, следы
    for (const d of decals) {
      g.fillStyle = d.col;
      g.globalAlpha = Math.min(1, d.life / 5);
      g.beginPath(); g.ellipse(ox + d.x * s, oy + d.y * s, d.r * view.z, d.r * view.z * 0.6, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, o = w.obj[i];
      if (o && FLAT.has(o)) flatImg(objSprite(o), x, y);
      if (o === O.TILE || o === O.MFLOOR) flatImg(EXTRA[o], x, y);
      if (o === O.GRAVE) flatImg(EXTRA[o], x, y);
      if (w.zone[i] >= 0) {
        g.fillStyle = COLORS[w.zone[i]] + '22';
        g.fillRect(SX(x), SY(y), s, s);
        g.fillStyle = COLORS[w.zone[i]] + '88';
        const z = w.zone;
        if (z[i - W] !== z[i]) for (let k = 0; k < 16; k += 4) g.fillRect(SX(x) + k * view.z, SY(y), 2 * view.z, view.z);
        if (z[i + W] !== z[i]) for (let k = 0; k < 16; k += 4) g.fillRect(SX(x) + k * view.z, SY(y) + s - view.z, 2 * view.z, view.z);
        if (z[i - 1] !== z[i]) for (let k = 0; k < 16; k += 4) g.fillRect(SX(x), SY(y) + k * view.z, view.z, 2 * view.z);
        if (z[i + 1] !== z[i]) for (let k = 0; k < 16; k += 4) g.fillRect(SX(x) + s - view.z, SY(y) + k * view.z, view.z, 2 * view.z);
      }
      const wire = w.wire[i];
      if (wire && (wire !== 2 || ui.power)) {
        g.fillStyle = wire === 2 ? 'rgba(255,216,96,.55)' : wire === 3 ? 'rgba(60,40,30,.55)' : '#3a2f28';
        const cx = SX(x) + s / 2, cy = SY(y) + s / 2, th = Math.max(1, view.z * 1.5);
        g.fillRect(cx - th / 2, cy - th / 2, th, th);
        if (w.wire[i + 1] || ui.powerAt?.(i + 1)) g.fillRect(cx, cy - th / 2, s / 2, th);
        if (w.wire[i - 1] || ui.powerAt?.(i - 1)) g.fillRect(cx - s / 2, cy - th / 2, s / 2, th);
        if (w.wire[i + W] || ui.powerAt?.(i + W)) g.fillRect(cx - th / 2, cy, th, s / 2);
        if (w.wire[i - W] || ui.powerAt?.(i - W)) g.fillRect(cx - th / 2, cy - s / 2, th, s / 2);
      }
      const it = w.items.get(i);
      if (it) this.item(it, x, y, view, SX, SY, s);
    }
    // тени
    g.fillStyle = 'rgba(0,0,0,.22)';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const o = w.obj[y * W + x];
      if (!o || FLAT.has(o) || o === O.TILE || o === O.MFLOOR || o === O.GRAVE) continue;
      if (BLOCKS.has(o)) { g.fillRect(SX(x) + 4 * view.z, SY(y) + 3 * view.z, s, s - 2 * view.z); continue; }
      const tall = TALL_SHADOW.has(o);
      g.beginPath(); g.ellipse(SX(x) + s * (tall ? 0.65 : 0.55), SY(y) + s * 0.88, s * (tall ? 0.45 : 0.4), s * 0.16, 0, 0, Math.PI * 2); g.fill();
    }
    // люди, звери, враги — по рядам вместе с объектами
    const units = [];
    const add = (u, kind, key) => { const p = lerpUnit(u, now, key); units.push({ ...u, kind, rx: p.x, ry: p.y, moving: p.moving }); };
    for (const p of st.mine) add({ ...p, c: ui.me }, 'man', 'm' + p.id);
    for (const p of st.others) add(p, 'man', 'm' + p.id);
    for (const a of st.animals) add(a, 'animal', 'a' + a.id);
    for (const f of st.foes) add({ ...f, fk: f.kind }, 'foe', 'f' + f.id);
    const rows = new Map();
    for (const u of units) {
      g.fillStyle = 'rgba(0,0,0,.25)';
      if (!u.downed) { g.beginPath(); g.ellipse(ox + u.rx * s + s * 0.05, oy + u.ry * s + s * 0.42, s * 0.3, s * 0.12, 0, 0, Math.PI * 2); g.fill(); }
      const ry = Math.round(u.ry);
      if (!rows.has(ry)) rows.set(ry, []);
      rows.get(ry).push(u);
    }
    // стройплощадки: призрак будущей постройки и полоска готовности
    const jobsAt = new Map();
    for (const j of st.jobs) jobsAt.set(j[0], j);
    for (let y = y0; y <= y1 + 1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x, o = w.obj[i];
        if (o && !FLAT.has(o) && o !== O.TILE && o !== O.MFLOOR && o !== O.GRAVE) this.object(o, i, x, y, view, SX, SY, s, t, w, st);
        const heat = w.fires?.get(i);
        if (heat) this.flames(x, y, heat, view, SX, SY, s, t, o);
        const j = jobsAt.get(i);
        if (j) this.job(j, x, y, view, SX, SY, s, ui);
      }
      for (const u of (rows.get(y) || []).sort((a, b) => a.rx - b.rx)) this.unit(u, view, ox, oy, s, now, ui, st);
    }
    // артефакт
    if (st.artifact.x != null && st.artifact.colony < 0) {
      const bob = Math.sin(t * 3) * 2 * view.z;
      g.drawImage(ARTIFACT, SX(st.artifact.x), SY(st.artifact.y) - 6 * view.z + bob, 16 * view.z, 20 * view.z);
      lights.push({ x: st.artifact.x, y: st.artifact.y, r: 3, life: 0.02, max: 0.02, col: '120,220,255' });
    }
    // падающие деревья и тела
    for (let k = ghosts.length - 1; k >= 0; k--) {
      const gh = ghosts[k];
      gh.t += dt;
      if (gh.t > 1.6) { ghosts.splice(k, 1); continue; }
      g.save();
      g.globalAlpha = Math.max(0, 1 - Math.max(0, gh.t - 0.9) / 0.7);
      g.translate(ox + gh.x * s, oy + (gh.y + 0.5) * s);
      if (gh.kind === 'tree') { g.rotate(Math.min(1, gh.t * gh.t * 2.2) * 1.45); g.drawImage(TREES[0], -s / 2, -TREES[0].height * view.z, s, TREES[0].height * view.z); }
      else if (gh.kind === 'fall') { g.rotate(Math.min(1, gh.t * 4) * 1.5); g.fillStyle = '#5a1015'; g.fillRect(-s * 0.3, -s, s * 0.6, s); }
      else { g.fillStyle = '#3a3330'; g.fillRect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.4); }
      g.restore();
    }
    g.globalAlpha = 1;
    // молнии: ломаная линия с неба в точку удара
    for (let k = bolts.length - 1; k >= 0; k--) {
      const b = bolts[k];
      b.t += dt;
      if (b.t > 0.35) { bolts.splice(k, 1); continue; }
      const X = ox + b.x * s, Y = oy + b.y * s;
      g.strokeStyle = `rgba(235,245,255,${1 - b.t / 0.35})`; g.lineWidth = 3;
      g.beginPath(); g.moveTo(X + 40, 0);
      for (let q = 1; q <= 8; q++) g.lineTo(X + 40 * (1 - q / 8) + (Math.random() - 0.5) * 30, Y * q / 8);
      g.stroke(); g.lineWidth = 1;
      if (b.t < 0.08) { g.fillStyle = 'rgba(235,240,255,.5)'; g.fillRect(0, 0, cv.width, cv.height); }
    }
    this.effects(view, ox, oy, s, now, dt);
    this.weather(st, view, now, dt);
    this.light(view, ox, oy, s, st, w, t, dt, x0, x1, y0, y1);
    // подписи поверх всего
    g.font = `${Math.max(10, Math.round(5 * view.z + 2))}px system-ui`;
    g.textAlign = 'center';
    const taken = [];
    for (const u of units.filter((q) => q.kind === 'man').sort((a, b) => a.ry - b.ry || a.rx - b.rx)) {
      const x = ox + u.rx * s;
      let y = oy + (u.ry + 0.62) * s + 8;
      const w = g.measureText(u.name).width + 4, lh = Math.max(10, Math.round(5 * view.z + 2)) + 1;
      while (taken.some((r) => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - y) < lh)) y += lh;
      taken.push({ x, y, w });
      g.fillStyle = '#000b'; g.fillText(u.name, x + 1, y + 1);
      g.fillStyle = u.c === ui.me ? '#ffffff' : COLORS[u.c];
      g.fillText(u.name, x, y);
    }
    for (const f of st.factions) {
      const x = ox + f.x * s, y = oy + (f.y - 4.5) * s;
      g.fillStyle = '#000b'; g.fillText(f.name, x + 1, y + 1);
      g.fillStyle = f.rel >= 60 ? '#9be08f' : f.rel < -20 ? '#ff8a80' : '#f6d9a8';
      g.fillText(f.name, x, y);
    }
    // приборы без тока мигают значком молнии
    if (Math.floor(t * 2) % 2) for (const i of st.nopower) {
      const x = ox + ((i % W) + 0.2) * s, y = oy + (Math.floor(i / W) - 0.6) * s;
      g.fillStyle = '#ffd860';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3 * view.z, y + 5 * view.z); g.lineTo(x, y + 5 * view.z); g.lineTo(x - 2 * view.z, y + 10 * view.z); g.lineTo(x + 4 * view.z, y + 3 * view.z); g.lineTo(x + 1 * view.z, y + 3 * view.z); g.lineTo(x + 3 * view.z, y); g.fill();
    }
    // крыши видно, когда выбран их инструмент
    if (ui.roof) {
      g.fillStyle = 'rgba(90,160,255,.28)';
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.roof[y * W + x] >= 0) g.fillRect(SX(x), SY(y), s, s);
    }
    return { ox, oy, s };
  }

  // огонь: языки пламени, искры и дым
  flames(x, y, heat, view, SX, SY, s, t, o) {
    const g = this.g;
    const tall = o === O.TREE ? 20 : 12;
    // языки пламени: снизу широкие и красные, кверху узкие и жёлтые
    for (let k = 0; k < 4; k++) {
      const h = tall * (0.45 + heat * 0.55) * (0.55 + 0.45 * Math.abs(Math.sin(t * 7 + k * 2.3 + x * 1.7)));
      const cx = SX(x) + (3 + k * 3.3) * view.z, base = SY(y) + s - 2 * view.z;
      const layers = [['#c2401c', 3.2, 1], ['#e8742c', 2.4, 0.75], ['#f6c343', 1.6, 0.5], ['#fff1b0', 0.8, 0.25]];
      for (const [col, wdt, hh] of layers) { g.fillStyle = col; g.fillRect(cx - (wdt / 2) * view.z, base - h * hh * view.z, wdt * view.z, h * hh * view.z); }
    }
    if (Math.random() < 0.08 * heat) puff(x, y - 0.6, 1, '#4a4742', { v: 0.4, up: 1.3, g: -1, life: 2, s: 3 });
    if (Math.random() < 0.1 * heat) puff(x, y - 0.4, 1, '#f6c343', { v: 0.8, up: 2, g: -0.5, life: 0.8 });
  }

  item(it, x, y, view, SX, SY, s) {
    const g = this.g;
    const r = ITEM_R[it.r];
    if (r === 'corpse') { g.fillStyle = '#5a1015'; g.fillRect(SX(x) + 3 * view.z, SY(y) + 5 * view.z, 10 * view.z, 6 * view.z); g.fillStyle = '#7a6a5a'; g.fillRect(SX(x) + 3 * view.z, SY(y) + 5 * view.z, 10 * view.z, 2 * view.z); return; }
    const icon = ICON[r];
    if (!icon) return;
    const pile = Math.min(3, 1 + Math.floor(it.n / 25));
    for (let k = pile - 1; k >= 0; k--) g.drawImage(icon, SX(x) + (k * 2) * view.z, SY(y) - k * 2 * view.z, s * 0.85, s * 0.85);
    if (view.z >= 1.6) {
      g.font = `${Math.round(4 * view.z + 2)}px system-ui`;
      g.textAlign = 'right';
      g.fillStyle = '#000c'; g.fillText(it.n, SX(x) + s, SY(y) + s);
      g.fillStyle = '#fff'; g.fillText(it.n, SX(x) + s - 1, SY(y) + s - 1);
    }
    if (it.f & 1) { g.strokeStyle = '#e0524d'; g.lineWidth = view.z; g.beginPath(); g.moveTo(SX(x) + 2, SY(y) + 2); g.lineTo(SX(x) + s * 0.35, SY(y) + s * 0.35); g.moveTo(SX(x) + s * 0.35, SY(y) + 2); g.lineTo(SX(x) + 2, SY(y) + s * 0.35); g.stroke(); g.lineWidth = 1; }
    if (it.f & 2) { g.drawImage(ORDER_ICON.mark, SX(x), SY(y), s * 0.4, s * 0.4); }
  }

  object(o, i, x, y, view, SX, SY, s, t, w, st) {
    const g = this.g;
    if (o === O.TREE) {
      const img = this.terrain[i] === T_SNOW ? TREES[2] : (x * 3 + y) % 4 === 0 ? TREES[1] : TREES[0];
      const sway = Math.sin(t * 1.2 + x * 0.7 + y) * 0.03;
      g.save(); g.translate(SX(x) + s / 2, SY(y) + s); g.rotate(sway);
      g.drawImage(img, -s / 2, -img.height * view.z, s, img.height * view.z);
      g.restore();
      return;
    }
    if (o === O.FIRE) {
      g.fillStyle = '#5e3f24'; g.fillRect(SX(x) + 3 * view.z, SY(y) + 11 * view.z, 10 * view.z, 3 * view.z);
      for (let k = 0; k < 6; k++) {
        const h = (4 + (Math.sin(t * 9 + k * 1.7) + 1) * 3) * view.z;
        g.fillStyle = k % 3 ? '#e8742c' : '#f6c343';
        g.fillRect(SX(x) + (4 + k * 1.4) * view.z, SY(y) + 12 * view.z - h, view.z * 1.5, h);
      }
      if (Math.random() < 0.15) puff(x, y - 0.1, 1, '#f6c343', { v: 0.5, up: 1.5, g: -1, life: 1 });
      return;
    }
    const img = objSprite(o);
    if (!img) return;
    const lift = BLOCKS.has(o) ? LIFT : 0;
    // у стен и скал видна передняя грань, только если ниже нет такого же блока
    g.drawImage(img, SX(x), SY(y) + s - (img.height - lift) * view.z - lift * view.z, s, img.height * view.z);
    if (o === O.WIND) drawRotor(g, SX(x) + s / 2, SY(y) + s - 24 * view.z, s, t);
    if (o === O.TORCH || (o === O.LAMP && st.lit.includes(i))) {
      const fx = SX(x) + 8 * view.z, fy = SY(y) + s - (o === O.TORCH ? 20 : 18) * view.z;
      if (o === O.TORCH) {
        for (let k = 0; k < 3; k++) { g.fillStyle = k ? '#e8742c' : '#f6c343'; g.fillRect(fx - (2 - k) * view.z, fy - (4 + Math.sin(t * 12 + k) * 1.5) * view.z + k * view.z, (4 - k) * view.z, (5 - k) * view.z); }
      }
    }
    if (o === O.CAMPFIRE && st.lit.includes(i)) {
      for (let k = 0; k < 5; k++) {
        const h = (3 + (Math.sin(t * 9 + k * 1.7) + 1) * 2.5) * view.z;
        g.fillStyle = k % 3 ? '#e8742c' : '#f6c343';
        g.fillRect(SX(x) + (5 + k * 1.4) * view.z, SY(y) + 9 * view.z - h, view.z * 1.5, h);
      }
      if (Math.random() < 0.06) puff(x, y - 0.4, 1, '#6a655d', { v: 0.3, up: 1, g: -1, life: 1.6, s: 2 });
    }
    if (o === O.HEATER && !st.nopower.includes(i)) { g.fillStyle = `rgba(255,140,60,${0.25 + Math.sin(t * 3) * 0.1})`; g.fillRect(SX(x) + 3 * view.z, SY(y) + s - 13 * view.z, 10 * view.z, 9 * view.z); }
    if (o === O.TV && !st.nopower.includes(i)) { g.fillStyle = `rgba(${120 + Math.sin(t * 7) * 60},${180 + Math.sin(t * 5) * 50},255,.8)`; g.fillRect(SX(x) + 2 * view.z, SY(y) + s - 16 * view.z, 12 * view.z, 9 * view.z); }
    if (o === O.GEN && !st.nopower.includes(i) && Math.random() < 0.08) puff(x + 0.3, y - 1, 1, '#6a655d', { v: 0.4, up: 1, g: -1, life: 1.4, s: 2 });
    if ((o === O.STOVE || o === O.FORGE1) && Math.random() < 0.05) puff(x + 0.3, y - 0.9, 1, '#8a8478', { v: 0.3, up: 1, g: -1, life: 1.4, s: 2 });
    // повреждённые постройки темнеют снизу
    if (w.hp && w.hp.has(i)) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(SX(x), SY(y) + s * 0.5, s, s * 0.5); }
  }

  job(j, x, y, view, SX, SY, s, ui) {
    const g = this.g;
    const [, type, kind, prog, got = 1] = j;
    if (type === 'build') {
      const b = ui.builds[kind];
      const img = b?.o ? objSprite(b.o) : null;
      g.globalAlpha = 0.4;
      if (img) g.drawImage(img, SX(x), SY(y) + s - img.height * view.z, s, img.height * view.z);
      else { g.fillStyle = '#ffd860'; g.fillRect(SX(x) + s * 0.4, SY(y) + s * 0.4, s * 0.2, s * 0.2); }
      g.globalAlpha = 1;
      // леса стройки
      g.strokeStyle = 'rgba(143,208,255,.7)';
      g.lineWidth = Math.max(1, view.z * 0.6);
      g.strokeRect(SX(x) + 1, SY(y) + 1, s - 2, s - 2);
      // жёлтая полоска — сколько материалов принесли, голубая — сколько построено
      if (got < 1) {
        g.fillStyle = '#000a'; g.fillRect(SX(x) + 2, SY(y) + s - 4 * view.z, s - 4, 2 * view.z);
        g.fillStyle = '#e0b23c'; g.fillRect(SX(x) + 2, SY(y) + s - 4 * view.z, (s - 4) * got, 2 * view.z);
      } else if (prog > 0) {
        g.fillStyle = '#000a'; g.fillRect(SX(x) + 2, SY(y) + s - 4 * view.z, s - 4, 2 * view.z);
        g.fillStyle = '#8fd0ff'; g.fillRect(SX(x) + 2, SY(y) + s - 4 * view.z, (s - 4) * prog, 2 * view.z);
      }
      g.lineWidth = 1;
      return;
    }
    if (type === 'harvest') return;
    const icon = type === 'remove' ? ORDER_ICON.cancel : type === 'chop' ? TOOL.axe : type === 'mine' ? TOOL.pick : TOOL.sickle;
    g.globalAlpha = 0.85;
    g.drawImage(icon, SX(x) + 1, SY(y) + 1, icon.width * view.z * 0.7, icon.height * view.z * 0.7);
    g.globalAlpha = 1;
    if (prog > 0) { g.fillStyle = '#000a'; g.fillRect(SX(x) + 2, SY(y) + s - 4 * view.z, s - 4, 2 * view.z); g.fillStyle = '#ffd860'; g.fillRect(SX(x) + 2, SY(y) + s - 4 * view.z, (s - 4) * prog, 2 * view.z); }
  }

  unit(u, view, ox, oy, s, now, ui, st) {
    const g = this.g;
    const t = now / 1000;
    const cx = ox + u.rx * s, by = oy + (u.ry + 0.5) * s;
    const face = u.f < 0 ? -1 : 1;
    const step = u.moving ? 1 + (Math.floor(now / 140 + (u.id % 7)) % 2) : 0;
    let img, w = 16, h = 20;
    if (u.kind === 'animal') { img = ANIMAL[u.moving ? Math.floor(now / 200) % 2 : 0]; h = 16; }
    if (u.kind === 'foe') {
      img = FOE[u.fk][u.moving ? step : 0];
      w = FOE_SIZE[u.fk] || 16;
      h = FOE_SIZE[u.fk] ? 24 : u.fk === 'beast' ? 16 : 20;
    }
    if (u.kind === 'man') {
      const work = ['chop', 'mine', 'build', 'remove', 'harvest', 'gather', 'cook', 'craft'].includes(u.a);
      img = u.bot === 'drone' ? drone(u.c, Math.floor(now / 250) % 2) : person(u.c, u.id, work ? 3 : step);
    }
    if (!img) return;
    const bob = u.moving ? (step === 1 ? -1 : 0) * view.z : 0;
    g.save();
    if (u.downed || u.a === 'sleep') {
      g.translate(cx, by - s * 0.25);
      g.rotate(-Math.PI / 2 * face);
      g.drawImage(img, -w * view.z / 2, -h * view.z / 2, w * view.z, h * view.z);
      g.restore();
      if (u.a === 'sleep' && Math.random() < 0.01) puff(u.rx + 0.2, u.ry - 0.6, 1, '#ffffff', { v: 0.2, up: 0.8, g: -0.5, life: 1.6, s: 2 });
      return;
    }
    g.translate(cx, by + bob);
    if (face < 0) g.scale(-1, 1);
    g.drawImage(img, -w * view.z / 2, -h * view.z, w * view.z, h * view.z);
    // предмет в руке: инструмент при работе, оружие в бою
    if (u.kind === 'man') {
      const hx = (u.bot ? 3 : 4) * view.z, hy = -9 * view.z;
      const tool = { chop: 'axe', mine: 'pick', build: 'hammer', remove: 'hammer', craft: 'hammer', harvest: 'sickle', gather: 'sickle', cook: 'ladle', research: 'book' }[u.a];
      if (tool) {
        const period = u.a === 'build' || u.a === 'craft' ? 0.45 : u.a === 'cook' ? 0.9 : 0.65;
        const ph = (t + u.id * 0.37) % period / period;
        const ang = u.a === 'research' ? 0.2 : u.a === 'cook' ? Math.sin(ph * Math.PI * 2) * 0.5 : -1.5 + (ph < 0.7 ? ph / 0.7 : 1 - (ph - 0.7) / 0.3 * 1) * 2.2;
        g.translate(hx, hy); g.rotate(ang);
        const it = TOOL[tool];
        g.drawImage(it, 0, -it.height * view.z / 2, it.width * view.z, it.height * view.z);
        // удар: искры, щепки, пыль и звук
        const key = 'w' + u.id;
        const hitNow = u.a !== 'research' && u.a !== 'cook' && ph > 0.68 && ph < 0.76;
        if (hitNow && !aim.get(key)) {
          aim.set(key, 1);
          const px = u.rx + face * 0.6, py = u.ry - 0.2;
          if (u.a === 'chop') puff(px, py, 3, ['#c9955a', '#7a5432'], { v: 2 });
          else if (u.a === 'mine') puff(px, py, 3, ['#ffd860', '#a39d92'], { v: 2.5 });
          else if (u.a === 'craft') puff(px, py, 4, ['#ffd860', '#fff1b0'], { v: 3, life: 0.3 });
          else if (u.a === 'harvest' || u.a === 'gather') puff(px, py + 0.3, 2, ['#7fb04a', '#e3c24a'], { v: 1.5 });
          else puff(px, py + 0.3, 2, ['#cbbfa8'], { v: 1.2 });
          ui.sound?.(u.a, u.rx, u.ry);
        } else if (!hitNow) aim.delete(key);
        if (u.a === 'cook' && Math.random() < 0.04) puff(u.rx + face * 0.6, u.ry - 0.8, 1, '#e8e4da', { v: 0.3, up: 1, g: -1, life: 1.2, s: 2 });
        if (u.a === 'research' && Math.random() < 0.03) puff(u.rx, u.ry - 1, 1, '#5ad7ff', { v: 0.5, up: 0.6, g: -0.5, life: 1 });
      } else if ((u.d || u.a === 'shoot') && WEAPON[u.w]) {
        const it = WEAPON[u.w];
        const a = aim.get('a' + u.id);
        let ang = u.w === 'bow' ? 0 : 0.15;
        if (a && now - a.t < 500) ang = Math.atan2(a.dy, Math.abs(a.dx) || 0.01);
        const melee = ['spear', 'sword', 'relic'].includes(u.w);
        if (melee && a && now - a.t < 300) ang = -1.2 + (now - a.t) / 300 * 2.2;
        g.translate(hx, hy + 2 * view.z); g.rotate(ang);
        g.drawImage(it, -2 * view.z, -it.height * view.z / 2, it.width * view.z, it.height * view.z);
        if (u.w === 'relic') { g.fillStyle = 'rgba(155,227,255,.35)'; g.fillRect(2 * view.z, -3 * view.z, it.width * view.z, 6 * view.z); }
      }
      if (u.w === 'relic') lights.push({ x: u.rx, y: u.ry - 0.5, r: 2.5, life: 0.02, max: 0.02, col: '120,220,255' });
    }
    g.restore();
    // ноша над головой
    if (u.k) {
      const ic = ICON[ITEM_R[u.k]];
      if (ic) g.drawImage(ic, cx - 5 * view.z, by - 26 * view.z, 10 * view.z, 10 * view.z);
      else if (ITEM_R[u.k] === 'corpse') { g.fillStyle = '#5a1015'; g.fillRect(cx - 5 * view.z, by - 24 * view.z, 10 * view.z, 5 * view.z); }
    }
    // призванный: красная метка под ногами; выделенный: уголки
    if (u.kind === 'man' && u.d) { g.strokeStyle = '#e0524d'; g.lineWidth = view.z; g.beginPath(); g.ellipse(cx, by, s * 0.34, s * 0.13, 0, 0, Math.PI * 2); g.stroke(); g.lineWidth = 1; }
    if (u.kind === 'man' && u.c === ui.me && ui.group.has(u.id)) {
      const L = 4 * view.z, x0 = cx - s * 0.5, y0 = by - s * 1.3, x1 = cx + s * 0.5, y1 = by + 2;
      g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1, view.z * 0.7);
      g.beginPath();
      for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.moveTo(x + dx * L, y); g.lineTo(x, y); g.lineTo(x, y + dy * L); }
      g.stroke(); g.lineWidth = 1;
    }
    if (u.kind === 'foe' && u.hp < 100) {
      g.fillStyle = '#000a'; g.fillRect(cx - s * 0.4, by - (h + 3) * view.z, s * 0.8, 2 * view.z);
      g.fillStyle = '#e0524d'; g.fillRect(cx - s * 0.4, by - (h + 3) * view.z, s * 0.8 * u.hp / 100, 2 * view.z);
    }
  }

  effects(view, ox, oy, s, now, dt) {
    const g = this.g;
    for (let k = decals.length - 1; k >= 0; k--) if ((decals[k].life -= dt) <= 0) decals.splice(k, 1);
    for (let k = parts.length - 1; k >= 0; k--) {
      const p = parts[k];
      p.life += dt;
      if (p.life > p.max) { parts.splice(k, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = 1 - p.life / p.max;
      g.fillStyle = p.col;
      g.fillRect(ox + p.x * s, oy + p.y * s, p.s * view.z, p.s * view.z);
    }
    g.globalAlpha = 1;
    // выстрелы: стрелы летят, пули оставляют след, лазер светится, ближний бой — взмах
    for (let k = tracers.length - 1; k >= 0; k--) {
      const tr = tracers[k], age = (now - tr.t0) / 1000;
      const x1 = ox + tr.x1 * s, y1 = oy + tr.y1 * s, x2 = ox + tr.x2 * s, y2 = oy + tr.y2 * s;
      if (!tr.aimed) {
        tr.aimed = 1;
        // запомнить, куда целится стрелок, чтобы повернуть оружие
        for (const [key] of track) if (key[0] === 'm') { const p = track.get(key); if (Math.abs(p.tx - tr.x1) < 0.6 && Math.abs(p.ty - (tr.y1 + 0.45)) < 0.6) aim.set('a' + key.slice(1), { dx: tr.x2 - tr.x1, dy: tr.y2 - tr.y1, t: now }); }
      }
      const melee = ['spear', 'sword', 'fist', 'relic', 'bite'].includes(tr.w);
      const dur = tr.w === 'bow' ? 0.25 : tr.w === 'cannon' ? 0.5 : melee ? 0.2 : tr.w === 'laser' || tr.w === 'claw' ? 0.18 : 0.1;
      if (age > dur) { tracers.splice(k, 1); continue; }
      const p = age / dur;
      if (melee) {
        g.strokeStyle = tr.w === 'relic' ? 'rgba(155,227,255,.9)' : 'rgba(255,255,255,.75)';
        g.lineWidth = 2 * view.z;
        g.beginPath(); g.arc(x2, y2, s * 0.4, -1 + p * 2, 0.2 + p * 2); g.stroke();
      } else if (tr.w === 'bow') {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        g.save(); g.translate(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p - Math.sin(p * Math.PI) * s * 0.4); g.rotate(ang);
        g.drawImage(ARROW, -3 * view.z, -1.5 * view.z, 7 * view.z, 3 * view.z); g.restore();
      } else if (tr.w === 'cannon') {
        g.fillStyle = '#2b2f36';
        g.beginPath(); g.arc(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p - Math.sin(p * Math.PI) * s * 2, 2 * view.z, 0, Math.PI * 2); g.fill();
      } else if (tr.w === 'laser' || tr.w === 'claw') {
        g.strokeStyle = `rgba(255,90,110,${1 - p})`; g.lineWidth = 3 * view.z;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = `rgba(255,230,235,${1 - p})`; g.lineWidth = view.z;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      } else {
        const n = tr.w === 'shotgun' ? 3 : 1;
        for (let q = 0; q < n; q++) {
          const jx = (q - (n - 1) / 2) * s * 0.25;
          const a = Math.max(0, p - 0.4), b = p;
          g.strokeStyle = `rgba(255,236,170,${1 - p * 0.7})`; g.lineWidth = Math.max(1, view.z * 0.8);
          g.beginPath(); g.moveTo(x1 + (x2 - x1) * a + jx * a, y1 + (y2 - y1) * a + jx * a); g.lineTo(x1 + (x2 - x1) * b + jx * b, y1 + (y2 - y1) * b + jx * b); g.stroke();
        }
        if (age < 0.05) { g.fillStyle = '#fff1b0'; g.fillRect(x1 - 2 * view.z, y1 - 2 * view.z, 4 * view.z, 4 * view.z); }
      }
      g.lineWidth = 1;
    }
  }

  weather(st, view, now, dt) {
    const g = this.g, cv = this.cv, t = now / 1000;
    if (st.sky === 'rain' || st.sky === 'storm') {
      g.strokeStyle = 'rgba(170,200,235,.45)';
      g.lineWidth = 1;
      g.beginPath();
      const n = st.sky === 'storm' ? 320 : 200;
      for (let k = 0; k < n; k++) {
        const x = ((k * 97.3 + t * 260) % (cv.width + 100)) - 50, y = (k * 211.7 + t * 900) % cv.height;
        g.moveTo(x, y); g.lineTo(x - 5, y + 14);
      }
      g.stroke();
      if (st.sky === 'storm') {
        if (!this.bolt && Math.random() < dt * 0.12) { this.bolt = 0.35; this.onThunder?.(); }
        if (this.bolt > 0) { g.fillStyle = `rgba(235,240,255,${this.bolt * 0.9})`; g.fillRect(0, 0, cv.width, cv.height); this.bolt -= dt; }
        else this.bolt = 0;
      }
    } else if (st.sky === 'snow') {
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (let k = 0; k < 220; k++) {
        const x = (k * 97 + Math.sin(t + k) * 20 + t * 15) % cv.width, y = (k * 211 + t * 40 * (1 + (k % 3) * 0.3)) % cv.height;
        g.fillRect(x, y, 2 + (k % 2), 2 + (k % 2));
      }
    } else if (st.sky === 'fog') {
      for (let k = 0; k < 8; k++) {
        const x = ((k * 377 + t * 12) % (cv.width + 600)) - 300, y = (k * 233) % cv.height;
        const gr = g.createRadialGradient(x, y, 10, x, y, 320);
        gr.addColorStop(0, 'rgba(210,215,220,.22)'); gr.addColorStop(1, 'rgba(210,215,220,0)');
        g.fillStyle = gr; g.fillRect(x - 320, y - 320, 640, 640);
      }
    }
  }

  // ночь: тёмный слой, в котором источники света прорезают дыры
  light(view, ox, oy, s, st, w, t, dt, x0, x1, y0, y1) {
    const g = this.g, cv = this.cv;
    const h = st.hour + (st.time % 10) / 10;
    let dark = 0, warm = 0;
    if (h >= 22 || h < 5) dark = 0.62;
    else if (h >= 19) dark = ((h - 19) / 3) * 0.62, warm = 0.12 * (1 - Math.abs(h - 19.5) / 1.5);
    else if (h < 7) dark = ((7 - h) / 2) * 0.62, warm = 0.1 * (1 - Math.abs(h - 6) / 1);
    if (warm > 0) { g.fillStyle = `rgba(255,130,50,${warm})`; g.fillRect(0, 0, cv.width, cv.height); }
    for (let k = lights.length - 1; k >= 0; k--) if ((lights[k].life -= dt) <= 0) lights.splice(k, 1);
    const srcs = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * this.W + x, o = w.obj[i];
      if (o === O.TORCH) srcs.push([x, y - 1, 5 + Math.sin(t * 9 + x) * 0.3, '255,170,80']);
      else if (o === O.FIRE) srcs.push([x, y, 6.5 + Math.sin(t * 7 + y) * 0.4, '255,160,70']);
      else if (o === O.LAMP && st.lit.includes(i)) srcs.push([x, y - 1, 6.5, '255,245,210']);
      else if (o === O.CAMPFIRE && st.lit.includes(i)) srcs.push([x, y, 5 + Math.sin(t * 8 + x) * 0.3, '255,160,70']);
      else if (o === O.HEATER && !st.nopower.includes(i)) srcs.push([x, y, 1.8, '255,140,60']);
      else if (o === O.STOVE || o === O.FORGE1) srcs.push([x, y, 2.2, '255,150,60']);
      else if (o === O.TV && !st.nopower.includes(i)) srcs.push([x, y, 2.5, '150,200,255']);
      else if (o === O.HUT && x % 3 === 0) srcs.push([x, y, 1.5, '255,190,110']);
    }
    for (const l of lights) srcs.push([l.x, l.y, l.r * (l.life / l.max), l.col]);
    for (const [i, heat] of w.fires || []) { const x = i % this.W, y = Math.floor(i / this.W); if (x >= x0 && x <= x1 && y >= y0 && y <= y1) srcs.push([x, y, 2 + heat * 2.2 + Math.sin(t * 9 + x) * 0.3, '255,140,50', 0.35]); }
    if (dark <= 0.01) {
      // днём видны только вспышки
      g.globalCompositeOperation = 'lighter';
      for (const l of lights) { const r = l.r * s * (l.life / l.max), x = ox + l.x * s, y = oy + l.y * s; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${l.col},.5)`); gr.addColorStop(1, `rgba(${l.col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.globalCompositeOperation = 'source-over';
      return;
    }
    const d = this.dark;
    if (d.width !== cv.width || d.height !== cv.height) { d.width = cv.width; d.height = cv.height; }
    const dg = d.getContext('2d');
    dg.globalCompositeOperation = 'source-over';
    dg.clearRect(0, 0, d.width, d.height);
    dg.fillStyle = `rgba(6,10,32,${dark})`;
    dg.fillRect(0, 0, d.width, d.height);
    dg.globalCompositeOperation = 'destination-out';
    for (const [x, y, r] of srcs) {
      const X = ox + x * s, Y = oy + y * s, R = r * s;
      const gr = dg.createRadialGradient(X, Y, 0, X, Y, R);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      dg.fillStyle = gr; dg.fillRect(X - R, Y - R, R * 2, R * 2);
    }
    g.drawImage(d, 0, 0);
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, col, k = 1] of srcs) {
      const X = ox + x * s, Y = oy + y * s, R = r * s * 0.7;
      const gr = g.createRadialGradient(X, Y, 0, X, Y, R);
      gr.addColorStop(0, `rgba(${col},${0.22 * k * dark / 0.62})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(X - R, Y - R, R * 2, R * 2);
    }
    g.globalCompositeOperation = 'source-over';
  }

  boom(x, y, cam) { if (Math.hypot(x - cam.x, y - cam.y) < 25) this.shake = Math.min(1, this.shake + 0.6); }
}
