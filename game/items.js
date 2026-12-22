// Вещи на земле, склады и переноска. Запасы колонии — это то, что лежит на её складах (монеты — отдельно, в казне).
import { W, H, T, O, solid } from './world.js';

export const STACK = 75;
export const CARRY = 50;
export const PHYSICAL = ['wood', 'stone', 'metal', 'parts', 'scrap', 'cloth', 'raw', 'meal'];
const FLOORS = new Set([0, O.FLOOR, O.TILE, O.MFLOOR]);

export function initItems(g) {
  g.items = new Map();          // клетка -> { r, n, by, forbid, urgent, res, name?, colony? }
  g.zone = new Int8Array(W * H).fill(-1);   // чей склад
  g.roof = new Int8Array(W * H).fill(-1);   // чья крыша
  g.itemsChanged = new Set();
}

const counts = (g, i, it) => it && it.r !== 'corpse' && g.zone[i] >= 0 && g.colonies[g.zone[i]];

// поставить вещь на клетку (или убрать, если it пустая), поправив запасы хозяина склада
export function setItem(g, i, it) {
  const old = g.items.get(i);
  const was = counts(g, i, old);
  if (was) was.stock[old.r] -= old.n;
  if (it && it.n > 0) g.items.set(i, it); else g.items.delete(i);
  const now = counts(g, i, it && it.n > 0 ? it : null);
  if (now) now.stock[it.r] += it.n;
  g.itemsChanged.add(i);
}

// можно ли положить вещь на клетку
export function freeFor(g, i, r) {
  if (g.terrain[i] === T.WATER || solid(g.obj[i]) || g.obj[i] === O.DOOR) return false;
  const it = g.items.get(i);
  if (it) return it.r === r && r !== 'corpse' && it.n < STACK;
  return true;
}

// выложить n штук рядом с точкой: сначала докладывает в такие же стопки, потом на свободные клетки
export function place(g, r, n, x, y, by = -1, extra = null) {
  if (r === 'coins') { if (by >= 0) g.colonies[by].stock.coins += n; return 0; }
  x = Math.round(x); y = Math.round(y);
  for (let rad = 0; rad <= 6 && n > 0; rad++) {
    for (let dy = -rad; dy <= rad && n > 0; dy++) for (let dx = -rad; dx <= rad && n > 0; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const i = ny * W + nx;
      if (!freeFor(g, i, r)) continue;
      if (g.zone[i] >= 0 && by >= 0 && g.zone[i] !== by) continue;
      const it = g.items.get(i);
      const put = Math.min(n, r === 'corpse' ? 1 : STACK - (it?.n || 0));
      setItem(g, i, it ? { ...it, n: it.n + put } : { r, n: put, by, forbid: false, urgent: false, res: 0, ...extra });
      n -= put;
    }
  }
  return n;
}

export const canPay = (c, cost) => Object.entries(cost).every(([r, n]) => (c.stock[r] || 0) >= n);

// списать со складов; вызывать после canPay
export function take(g, c, cost) {
  for (let [r, n] of Object.entries(cost)) {
    if (r === 'coins') { c.stock.coins -= n; continue; }
    for (const i of c.zoneCells) {
      if (n <= 0) break;
      const it = g.items.get(i);
      if (!it || it.r !== r) continue;
      const k = Math.min(n, it.n);
      setItem(g, i, { ...it, n: it.n - k });
      n -= k;
    }
  }
}

// добавить в запасы сразу на склад (торговля, подарки), а что не влезло — рядом с поселением
export function receive(g, c, goods) {
  for (const [r, n] of Object.entries(goods)) {
    if (r === 'coins') { c.stock.coins += n; continue; }
    let left = n;
    for (const i of c.zoneCells) {
      if (left <= 0) break;
      if (!freeFor(g, i, r)) continue;
      const it = g.items.get(i);
      const put = Math.min(left, STACK - (it?.n || 0));
      setItem(g, i, it ? { ...it, n: it.n + put } : { r, n: put, by: c.id, forbid: false, urgent: false, res: 0 });
      left -= put;
    }
    if (left > 0) place(g, r, left, c.spawn.x, c.spawn.y, c.id);
  }
}

// области: склад и крыша
export function setZone(g, c, cells, on) {
  for (const i of cells) {
    if (on) {
      if (g.zone[i] >= 0 || g.terrain[i] === T.WATER || solid(g.obj[i]) || !FLOORS.has(g.obj[i]) && g.obj[i] !== O.BED) continue;
      const it = g.items.get(i);
      if (it?.r === 'corpse') continue;
      g.zone[i] = c.id;
      c.zoneCells.add(i);
      if (it) { c.stock[it.r] += it.n; }
    } else if (g.zone[i] === c.id) {
      const it = g.items.get(i);
      if (it) c.stock[it.r] -= it.n;
      g.zone[i] = -1;
      c.zoneCells.delete(i);
    } else continue;
    g.changed.add(i);
  }
}

export function setRoof(g, c, cells, on) {
  for (const i of cells) {
    if (on && g.roof[i] < 0 && g.terrain[i] !== T.WATER) g.roof[i] = c.id;
    else if (!on && g.roof[i] === c.id) g.roof[i] = -1;
    else continue;
    g.changed.add(i);
  }
}

// куда положить вещь: ближайшая клетка своего склада (тела — в пустую могилу)
function destination(g, c, r, from, reserved) {
  const fx = from % W, fy = (from / W) | 0;
  let best = -1, bd = 1e9;
  const cells = r === 'corpse' ? c.places.get(O.GRAVE) || [] : c.zoneCells;
  for (const i of cells) {
    if (reserved.has(i)) continue;
    if (r !== 'corpse' && !freeFor(g, i, r)) continue;
    const d = Math.abs((i % W) - fx) + Math.abs(((i / W) | 0) - fy);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// что колонист может отнести: своё и ничьё рядом с домом, а у врага — со склада во время войны
export function haulTargets(g, c, p, hostile) {
  const out = [];
  const reserved = new Set();
  for (const k of c.colonists) if (k !== p && k.job?.type === 'haul') reserved.add(k.job.dest);
  for (const [i, it] of g.items) {
    if (it.forbid || it.res || g.zone[i] === c.id) continue;
    if (it.r === 'corpse' && it.colony !== c.id) continue;
    const enemyStore = g.zone[i] >= 0 && g.zone[i] !== c.id;
    // с вражеского склада уносят только то, что рядом: грабят те, кто дошёл до чужой базы
    if (enemyStore && (!hostile(g, c.id, g.zone[i]) || Math.hypot((i % W) - p.x, ((i / W) | 0) - p.y) > 12)) continue;
    if (!enemyStore && it.by !== c.id && Math.hypot((i % W) - c.spawn.x, ((i / W) | 0) - c.spawn.y) > 30) continue;
    const dest = destination(g, c, it.r, i, reserved);
    if (dest < 0) continue;
    out.push({ at: i, dest, urgent: it.urgent });
  }
  return out;
}

// забрать вещь с клетки в руки
export function pickUp(g, p, i) {
  const it = g.items.get(i);
  if (!it || it.forbid) return false;
  const n = Math.min(it.n, it.r === 'corpse' ? 1 : CARRY);
  p.carry = { r: it.r, n, name: it.name, colony: it.colony, by: it.by };
  setItem(g, i, { ...it, n: it.n - n, res: 0 });
  return true;
}

// положить то, что в руках, на клетку назначения; что не влезло — рядом
export function putDown(g, c, p, i) {
  const k = p.carry;
  if (!k) return;
  p.carry = null;
  if (k.r === 'corpse') {
    if (g.obj[i] === O.GRAVE && g.owner[i] === c.id) { g.set(i, O.GRAVE_FULL, c.id); g.say(c, `${k.name} похоронен`); return; }
    place(g, 'corpse', 1, p.x, p.y, -1, { name: k.name, colony: k.colony, born: g.time });
    return;
  }
  const it = g.items.get(i);
  let left = k.n;
  if (freeFor(g, i, k.r)) {
    const put = Math.min(left, STACK - (it?.n || 0));
    setItem(g, i, it ? { ...it, n: it.n + put } : { r: k.r, n: put, by: c.id, forbid: false, urgent: false, res: 0 });
    left -= put;
  }
  if (left > 0) place(g, k.r, left, p.x, p.y, c.id);
}

// уронить ношу там, где стоит
export function dropCarry(g, p) {
  const k = p.carry;
  if (!k) return;
  p.carry = null;
  place(g, k.r, k.n, p.x, p.y, k.by ?? -1, k.r === 'corpse' ? { name: k.name, colony: k.colony, born: g.time } : null);
}

// приказы для вещей
export function itemOrder(g, c, cells, what) {
  for (const i of cells) {
    const it = g.items.get(i);
    if (!it || (g.zone[i] >= 0 && g.zone[i] !== c.id)) continue;
    if (what === 'forbid') setItem(g, i, { ...it, forbid: true, urgent: false });
    else if (what === 'allow') setItem(g, i, { ...it, forbid: false });
    else if (what === 'haul') setItem(g, i, { ...it, forbid: false, urgent: true });
  }
}

// тела истлевают через 10 минут
export function tickItems(g) {
  for (const [i, it] of g.items) if (it.r === 'corpse' && g.time - (it.born || 0) > 600) setItem(g, i, null);
}
