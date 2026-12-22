// Комнаты и температура. Комната — участок, со всех сторон закрытый стенами, дверями и скалами и целиком под крышей.
import { W, H, T, O, solid } from './world.js';

export const CLOTHES = {
  jacket: { name: 'Куртка', warm: 12, slot: 'body', tier: 1 },
  parka: { name: 'Парка', warm: 26, slot: 'body', tier: 2 },
  vest: { name: 'Бронежилет', warm: 2, armor: 0.3, slot: 'armor', tier: 1 },
};
const COMFORT_LOW = 10, COMFORT_HIGH = 30;
const MAX_ROOM = 160;

const wallLike = (o) => solid(o) || o === O.DOOR;

export function initClimate(g) {
  g.roomOf = new Int32Array(W * H).fill(-1);
  g.rooms = [];
}

// раз в несколько секунд: разметить комнаты и посчитать в них тепло
export function tickClimate(g) {
  g.roomOf.fill(-1);
  g.rooms = [];
  const seen = new Uint8Array(W * H);
  const stack = [];
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || g.roof[s] < 0 || wallLike(g.obj[s]) || g.terrain[s] === T.WATER) continue;
    // заливка: если вышли за крышу, на край карты или слишком далеко — это улица
    const cells = [];
    let open = false;
    stack.push(s); seen[s] = 1;
    while (stack.length) {
      const i = stack.pop();
      cells.push(i);
      if (g.roof[i] < 0) open = true;
      const x = i % W, y = (i / W) | 0;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) open = true;
      if (cells.length > MAX_ROOM) open = true;
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= W * H || seen[j] || wallLike(g.obj[j])) continue;
        if (Math.abs((j % W) - x) > 1) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    if (open) continue;
    const id = g.rooms.length;
    let heat = 0;
    for (const i of cells) {
      g.roomOf[i] = id;
      const o = g.obj[i];
      if (o === O.CAMPFIRE && (g.fuel.get(i) || 0) > 0) heat += 10;
      if (o === O.HEATER && g.powered[i]) heat += 14;
    }
    const out = g.temp;
    // стены держат часть тепла, обогрев поднимает, но не выше 24
    const base = out + (16 - out) * 0.45;
    g.rooms.push({ size: cells.length, temp: Math.round(Math.min(24, base + heat * Math.min(1, 25 / cells.length))) });
  }
  // костры жгут дерево со склада, пока снаружи холоднее 15
  for (const c of g.colonies) for (const i of c.places.get(O.CAMPFIRE) || []) {
    const left = g.fuel.get(i) || 0;
    if (left > 0) g.fuel.set(i, left - 1);
    else if (g.temp < 15 && c.stock.wood >= 1) { g.take(c, { wood: 1 }); g.fuel.set(i, 6); }
  }
}

export function tempAt(g, x, y) {
  const i = Math.round(y) * W + Math.round(x);
  const r = g.roomOf[i];
  if (r >= 0) return g.rooms[r].temp;
  // у открытого костра теплее
  let t = g.temp - (g.terrain[i] === T.SNOW ? 4 : 0);
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const j = i + dy * W + dx;
    if (j >= 0 && j < W * H && (g.obj[j] === O.CAMPFIRE && (g.fuel.get(j) || 0) > 0)) { t += 16 - Math.max(Math.abs(dx), Math.abs(dy)) * 2; dy = dx = 4; }
  }
  return t;
}

// во что одет и насколько тепло
export const warmth = (p) => (CLOTHES[p.wear?.body]?.warm || 0) + (CLOTHES[p.wear?.armor]?.warm || 0);
export const armor = (p) => CLOTHES[p.wear?.armor]?.armor || 0;
export const comfortRange = (p) => [COMFORT_LOW - warmth(p), COMFORT_HIGH];

// раздать одежду со склада: тёплое — тем, кому холоднее, бронежилеты — всем по очереди
export function dress(g, c) {
  if (!c.clothes.length) return;
  c.clothes.sort((a, b) => CLOTHES[b].tier - CLOTHES[a].tier);
  for (const p of c.colonists) {
    if (p.dead || p.bot || p.prisoner) continue;
    p.wear ??= {};
    for (let k = 0; k < c.clothes.length; k++) {
      const kind = c.clothes[k], it = CLOTHES[kind];
      const cur = p.wear[it.slot];
      if (cur && CLOTHES[cur].tier >= it.tier) continue;
      c.clothes.splice(k, 1);
      if (cur) c.clothes.push(cur);
      p.wear[it.slot] = kind;
      return;
    }
  }
}
