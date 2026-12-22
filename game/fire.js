// Пожары: молнии в грозу и взрывы поджигают деревья и деревянные постройки, огонь ползёт к соседям,
// дождь и колонисты его тушат, люди в огне получают ожоги
import { W, H, O } from './world.js';
import { DT } from './const.js';

// сколько секунд горит объект, пока не сгорит дотла
export const FLAMMABLE = {
  [O.TREE]: 25, [O.BUSH]: 8, [O.BUSH_EMPTY]: 6, [O.WALL]: 18, [O.DOOR]: 14, [O.FLOOR]: 8, [O.BED]: 12, [O.TABLE]: 12, [O.FARM]: 6, [O.CROP]: 6,
  [O.GAME]: 12, [O.TORCH]: 6, [O.WORKSHOP]: 16, [O.HUT]: 20, [O.BENCH]: 14, [O.WIND]: 16, [O.HORSESHOE]: 6,
};
const MAX_FIRES = 160;

export function ignite(g, i) {
  if (g.fires.has(i) || !FLAMMABLE[g.obj[i]] || g.fires.size >= MAX_FIRES) return false;
  g.fires.set(i, { heat: 0.3, burn: 0 });
  return true;
}

// поджечь горючее вокруг точки (взрыв, удар молнии)
export function igniteAround(g, x, y, r, chance) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = Math.round(x) + dx, ny = Math.round(y) + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    if (g.r() < chance) ignite(g, ny * W + nx);
  }
}

export function tickFire(g) {
  const wet = g.weather === 'rain' || g.weather === 'storm' || g.weather === 'snow';
  // гроза: молния бьёт рядом с чьим-нибудь поселением
  if (g.weather === 'storm' && g.r() < 0.012) {
    const c = g.colonies[(g.r() * g.colonies.length) | 0];
    const x = Math.round(c.spawn.x + (g.r() - 0.5) * 50), y = Math.round(c.spawn.y + (g.r() - 0.5) * 50);
    if (x >= 0 && y >= 0 && x < W && y < H) {
      g.fx.push(['bolt', x, y]);
      igniteAround(g, x, y, 1, 0.6);
    }
  }
  const spread = [];
  for (const [i, f] of g.fires) {
    const o = g.obj[i];
    if (!FLAMMABLE[o] || (wet && g.r() < 0.18)) { g.fires.delete(i); continue; }
    f.heat = Math.min(1, f.heat + 0.12);
    f.burn += 1;
    if (f.burn >= FLAMMABLE[o]) {
      const owner = g.owner[i];
      g.set(i, 0);
      g.fires.delete(i);
      if (owner >= 0 && o !== O.FARM && o !== O.CROP) g.say(g.colonies[owner], 'Постройка сгорела');
      continue;
    }
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (g.r() < 0.045 * f.heat * (wet ? 0.3 : 1)) spread.push(ny * W + nx);
    }
  }
  for (const i of spread) ignite(g, i);
}

// ожоги тем, кто стоит в огне (каждый шаг симуляции)
export function burnUnits(g) {
  if (!g.fires.size) return;
  for (const c of g.colonies) for (const p of c.colonists) {
    if (p.dead || p.bot === 'drone') continue;
    const f = g.fires.get(Math.round(p.y) * W + Math.round(p.x));
    if (f) g.hurtRaw(c, p, DT * 4 * f.heat);
  }
  for (const f of g.foes) if (g.fires.has(Math.round(f.y) * W + Math.round(f.x))) f.hp -= DT * 4;
}

// пожары у своего поселения, ближние первыми
export function homeFires(g, c, p) {
  const out = [];
  for (const i of g.fires.keys()) {
    const x = i % W, y = (i / W) | 0;
    if (Math.hypot(x - c.spawn.x, y - c.spawn.y) >= 26 && g.owner[i] !== c.id) continue;
    out.push([Math.abs(x - p.x) + Math.abs(y - p.y), i]);
  }
  return out.sort((a, b) => a[0] - b[0]).map((e) => e[1]);
}
