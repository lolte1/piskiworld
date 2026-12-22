// Бой: оружие, выстрелы, ранения, чужие отряды, турели, ловушки, войны игроков
import { W, H, O, solid } from './world.js';
import { findPath, walkable } from './path.js';
import { DT } from './const.js';
import { armor } from './climate.js';

// melee: ближний бой; цена и станок — в crafts.js
export const WEAPONS = {
  fist: { name: 'Кулаки', dmg: 5, range: 1.5, cd: 1.2, tier: 0, melee: true },
  spear: { name: 'Копьё', dmg: 12, range: 1.6, cd: 1.2, tier: 1, melee: true },
  bow: { name: 'Лук', dmg: 9, range: 7, cd: 1.8, tier: 1 },
  sword: { name: 'Меч', dmg: 20, range: 1.6, cd: 1.1, tier: 2, melee: true },
  rifle: { name: 'Винтовка', dmg: 16, range: 10, cd: 2, tier: 2 },
  shotgun: { name: 'Дробовик', dmg: 28, range: 5, cd: 1.8, tier: 3 },
  sniper: { name: 'Снайперская винтовка', dmg: 34, range: 14, cd: 3.6, tier: 3 },
  laser: { name: 'Лазер', dmg: 24, range: 11, cd: 1.4, tier: 4 },
  relic: { name: 'Клинок предтеч', dmg: 48, range: 1.7, cd: 0.9, tier: 5, melee: true },
  claw: { name: 'Лазерный резак', dmg: 14, range: 8, cd: 1.4, tier: 3 },
};

export const FOES = {
  bandit: { w: 'spear', name: 'Бандит', hp: 60, speed: 2.2, dmg: 8, range: 1.5, cd: 1.3, wall: 8 },
  archer: { w: 'bow', name: 'Бандит с луком', hp: 50, speed: 2.2, dmg: 7, range: 7, cd: 2.2, wall: 4 },
  cutter: { w: 'sword', name: 'Резак', hp: 80, speed: 2.8, dmg: 12, range: 1.5, cd: 1.3, wall: 8, robot: true },
  hulk: { w: 'shotgun', name: 'Бронеход', hp: 220, speed: 1.1, dmg: 14, range: 5, cd: 2.6, wall: 14, robot: true },
  sniper: { w: 'laser', name: 'Стрелец', hp: 60, speed: 1.6, dmg: 12, range: 11, cd: 3, wall: 3, robot: true },
  ram: { w: 'fist', name: 'Таран', hp: 120, speed: 1.6, dmg: 9, range: 1.5, cd: 1.5, wall: 45, robot: true },
  beast: { w: 'bite', name: 'Бешеный зверь', hp: 35, speed: 3, dmg: 6, range: 1.5, cd: 1.2, wall: 2 },
};

export const BUILDING_HP = { [O.WALL]: 100, [O.SWALL]: 220, [O.DOOR]: 80, [O.SANDBAG]: 90, [O.TURRET]: 120, [O.CANNON]: 150 };
const PARTS = ['голова', 'торс', 'левая рука', 'правая рука', 'левая нога', 'правая нога'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cellOf = (u) => Math.round(u.y) * W + Math.round(u.x);
const pos = (i) => ({ x: i % W, y: (i / W) | 0 });

export const warKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const hostile = (g, a, b) => {
  if (a === b || g.allies.has(warKey(a, b))) return false;
  const w = g.wars.get(warKey(a, b));
  return !!w && g.time >= w.at;
};

export function declareWar(g, pid, target) {
  const a = g.colonies[pid], b = g.colonies[target];
  if (!b || pid === target) return;
  if (g.wars.has(warKey(pid, target))) return 'Война уже объявлена';
  if (g.allies.has(warKey(pid, target))) return 'Сначала разорвите союз';
  g.wars.set(warKey(pid, target), { at: g.time + 120, until: g.time + 120 + 480, a: pid, b: target });
  g.say(b, `${a.name} нападёт через 2 минуты`);
  g.say(a, `Вы объявили нападение на ${b.name}: начало через 2 минуты`);
}

// стены между стрелком и целью закрывают выстрел
function clear(g, a, b) {
  const n = Math.ceil(dist(a, b) * 2);
  for (let k = 1; k < n; k++) {
    const i = Math.round(a.y + ((b.y - a.y) * k) / n) * W + Math.round(a.x + ((b.x - a.x) * k) / n);
    if (i !== cellOf(a) && i !== cellOf(b) && (g.obj[i] === O.WALL || g.obj[i] === O.SWALL || g.obj[i] === O.ROCK || g.obj[i] === O.ORE || g.obj[i] === O.DOOR)) return false;
  }
  return true;
}

function covered(g, u) {
  const x = Math.round(u.x), y = Math.round(u.y);
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.obj[(y + dy) * W + x + dx] === O.SANDBAG);
}

export function damageBuilding(g, i, n) {
  const o = g.obj[i];
  const max = BUILDING_HP[o] ?? 60;
  const left = (g.hp.get(i) ?? max) - n;
  if (left > 0) return void g.hp.set(i, left);
  g.hp.delete(i);
  const owner = g.owner[i];
  g.set(i, 0);
  if (owner >= 0) g.say(g.colonies[owner], 'Постройка разрушена');
}

export function hurt(g, c, p, n) {
  if (p.dead) return;
  n *= 1 - armor(p);
  p.hp -= n;
  if (p.bot) { if (p.hp <= 0) g.kill(c, p, 'уничтожен'); return; }
  if (g.r() < 0.35 && p.injuries.length < 6) {
    const part = PARTS[(g.r() * PARTS.length) | 0];
    const limb = part.endsWith('рука') || part.endsWith('нога');
    // тяжёлый удар может оторвать руку или ногу; второй раз ту же часть не теряют
    if (limb && n >= 14 && g.r() < 0.25 && !p.injuries.some((w) => w.part === part && (w.lost || w.prosthetic))) {
      p.injuries.push({ part, lost: true, left: Infinity, tended: true });
      g.say(c, `${p.name} теряет: ${part}`);
    } else p.injuries.push({ part, left: 60 + n * 4, tended: false });
  }
  if (p.hp <= 0) return g.kill(c, p, 'погибает в бою');
  if (p.hp <= 20 && !p.downed) {
    p.downed = true;
    p.drafted = false;
    g.drop(c, p);
    g.say(c, `${p.name} тяжело ранен`);
  }
}

// w — чем бьют: по нему клиент выбирает звук, трассер и вспышку
function hit(g, from, target, dmg, w) {
  from.shotAt = g.time;
  if (target.x !== from.x) from.face = Math.sign(target.x - from.x);
  g.shots.push([from.x, from.y, target.x, target.y, w]);
  if (target.cell != null) { g.fx.push(['hit', target.x, target.y, 'wall']); return damageBuilding(g, target.cell, dmg); }
  if (covered(g, target.u) && dist(from, target.u) > 2 && g.r() < 0.5) return g.fx.push(['hit', target.x, target.y, 'cover']);
  const metal = target.u.bot || FOES[target.u.kind]?.robot;
  g.fx.push(['hit', target.x, target.y, metal ? 'oil' : 'blood']);
  if (target.c) hurt(g, target.c, target.u, dmg);
  else target.u.hp -= dmg;
}

// ближайшая видимая цель для колонии cid
function enemyOf(g, cid, from, range) {
  let best = null, bd = range;
  for (const f of g.foes) {
    const d = dist(from, f);
    if (f.target === cid && f.hp > 0 && d <= bd && clear(g, from, f)) { bd = d; best = { x: f.x, y: f.y, u: f }; }
  }
  for (const k of g.colonies) {
    if (k.id === cid || !hostile(g, cid, k.id)) continue;
    for (const p of k.colonists) {
      const d = dist(from, p);
      if (!p.dead && !p.downed && !p.prisoner && d <= bd && clear(g, from, p)) { bd = d; best = { x: p.x, y: p.y, u: p, c: k }; }
    }
  }
  return best;
}

function capture(g, c, victimColony, v) {
  victimColony.colonists.splice(victimColony.colonists.indexOf(v), 1);
  Object.assign(v, { x: c.spawn.x, y: c.spawn.y, prisoner: 90, downed: false, drafted: false, hp: Math.max(v.hp, 40), path: [], job: null });
  c.colonists.push(v);
  g.say(c, `${v.name} взят в плен`);
  g.say(victimColony, `${v.name} в плену у ${c.name}`);
}

// боевое поведение колониста; true, если он занят боем
export function fight(g, c, p) {
  const w = WEAPONS[p.weapon];
  p.cool = Math.max(0, p.cool - DT);
  if (p.drafted) p.state = 'в бою';
  const goal = p.drafted ? p.goal : null;
  // приказ атаковать конкретную цель
  if (goal) {
    let target = null;
    if (goal.cell != null) {
      const owner = g.owner[goal.cell];
      if (owner >= 0 && owner !== c.id && hostile(g, c.id, owner)) target = { ...pos(goal.cell), cell: goal.cell };
    } else {
      const f = g.foes.find((q) => q.id === goal.unit && q.hp > 0);
      if (f) target = { x: f.x, y: f.y, u: f };
      for (const k of g.colonies) {
        const v = k !== c && hostile(g, c.id, k.id) && k.colonists.find((q) => q.id === goal.unit && !q.dead);
        if (v) target = { x: v.x, y: v.y, u: v, c: k };
      }
    }
    if (!target) p.goal = null;
    else if (target.u?.downed && dist(p, target) <= 1.6) { capture(g, c, target.c, target.u); p.goal = null; return true; }
    else if (dist(p, target) <= (target.u?.downed ? 1.6 : w.range) && (target.cell != null || clear(g, p, target))) {
      p.path = [];
      if (!p.cool && !target.u?.downed) { hit(g, p, target, w.dmg * (0.8 + p.skills.fight * 0.06), p.weapon); p.cool = w.cd; g.gain(p, 'fight'); }
      return true;
    } else if (!p.path.length && g.time >= (p.repath || 0)) {
      p.repath = g.time + 1;
      p.path = g.route(c, p, Math.round(target.y) * W + Math.round(target.x), true, 8000) || [];
    }
  }
  if (p.drafted && !goal && p.path.length) return false;
  const range = p.drafted ? w.range : Math.min(w.range, 6);
  const t = enemyOf(g, c.id, p, Math.max(range, p.drafted ? 0 : 5));
  if (!t) return false;
  if (dist(p, t) <= w.range) {
    if (!p.drafted) { g.drop(c, p); p.state = 'защищается'; }
    else p.path = [];
    if (!p.cool) { hit(g, p, t, w.dmg * (0.8 + p.skills.fight * 0.06), p.weapon); p.cool = w.cd; g.gain(p, 'fight'); }
    return true;
  }
  return false;
}

export function spawnFoes(g, c, kinds) {
  const a = g.r() * Math.PI * 2;
  const cx = c.spawn.x + Math.cos(a) * 22, cy = c.spawn.y + Math.sin(a) * 22;
  for (const kind of kinds) {
    for (let n = 0; n < 40; n++) {
      const x = Math.max(1, Math.min(W - 2, Math.round(cx + g.r() * 8 - 4)));
      const y = Math.max(1, Math.min(H - 2, Math.round(cy + g.r() * 8 - 4)));
      if (!walkable(g.terrain, g.obj, y * W + x)) continue;
      g.foes.push({ id: g.nextId++, kind, x, y, hp: FOES[kind].hp, target: c.id, path: [], cool: 0, think: 0, leave: g.time + 180 });
      break;
    }
  }
}

function tickFoe(g, f) {
  const k = FOES[f.kind], c = g.colonies[f.target];
  f.cool = Math.max(0, f.cool - DT);
  if (g.time > f.leave) { f.gone = true; return void (f.hp = 0); }
  let goal = null, bd = 1e9;
  for (const p of c.colonists) if (!p.dead && !p.downed && !p.prisoner && dist(f, p) < bd) { bd = dist(f, p); goal = p; }
  if (!goal) return void (f.leave = Math.min(f.leave, g.time + 5));
  if (bd <= k.range && clear(g, f, goal)) {
    f.path = [];
    if (!f.cool) { hit(g, f, { x: goal.x, y: goal.y, u: goal, c }, k.dmg, k.w); f.cool = k.cd; }
    return;
  }
  // сначала обход, а если база закрыта — путь сквозь постройки, их ломают по дороге
  const free = (i) => walkable(g.terrain, g.obj, i) && g.obj[i] !== O.DOOR;
  const breach = (i) => free(i) || (g.owner[i] >= 0 && g.terrain[i] !== 5);
  if (!f.path.length && g.time >= f.think) {
    f.think = g.time + 2 + g.r();
    f.path = findPath(cellOf(f), cellOf(goal), free, true, 2500) || findPath(cellOf(f), cellOf(goal), breach, true, 4000) || [];
  }
  const next = f.path[0];
  if (next == null) return;
  if (g.obj[next] === O.DOOR || solid(g.obj[next])) {
    if (g.owner[next] < 0) return void (f.path = []);
    if (!f.cool) { damageBuilding(g, next, k.wall); g.fx.push(['hit', next % W, (next / W) | 0, 'wall']); f.cool = k.cd; }
    return;
  }
  const t = pos(next), dx = t.x - f.x, dy = t.y - f.y, d = Math.hypot(dx, dy), v = k.speed * DT;
  if (Math.abs(dx) > 0.05) f.face = Math.sign(dx);
  if (d <= v) { f.x = t.x; f.y = t.y; f.path.shift(); }
  else { f.x += (dx / d) * v; f.y += (dy / d) * v; }
}

// ловушки, мины, турели и пушки
function tickDefenses(g) {
  const units = [
    ...g.foes.filter((f) => f.hp > 0).map((u) => ({ u, c: null, side: -1, target: u.target })),
    ...g.colonies.flatMap((c) => c.colonists.filter((p) => !p.dead && !p.downed && !p.prisoner).map((u) => ({ u, c, side: c.id }))),
  ];
  const enemy = (owner, e) => (e.side < 0 ? e.target === owner : e.side !== owner && hostile(g, owner, e.side));
  for (const [i, d] of g.devices) {
    const o = g.obj[i], owner = g.owner[i];
    if (owner < 0) { g.devices.delete(i); continue; }
    const at = pos(i), c = g.colonies[owner];
    if (o === O.TRAP || o === O.MINE) {
      const step = units.find((e) => enemy(owner, e) && cellOf(e.u) === i);
      if (!step) continue;
      const hitAll = o === O.MINE ? units.filter((e) => enemy(owner, e) && dist(at, e.u) <= 2) : [step];
      if (o === O.MINE) { g.fx.push(['boom', at.x, at.y]); g.igniteAround(at.x, at.y, 1, 0.3); } else g.fx.push(['hit', at.x, at.y, 'trap']);
      for (const e of hitAll) hit(g, at, { x: e.u.x, y: e.u.y, u: e.u, c: e.c }, o === O.MINE ? 55 : 30, 'trap');
      g.set(i, 0);
      g.devices.delete(i);
      continue;
    }
    d.cool = Math.max(0, d.cool - DT);
    if (d.cool || c.flare > g.time || (o === O.TURRET && !g.powered[i])) continue;
    const cannon = o === O.CANNON, range = cannon ? 15 : 8;
    let best = null, bd = range;
    for (const e of units) if (enemy(owner, e) && e.u.hp > 0 && dist(at, e.u) < bd && (cannon || clear(g, at, e.u))) { bd = dist(at, e.u); best = e; }
    let target = best && { x: best.u.x, y: best.u.y, u: best.u, c: best.c };
    if (!target && cannon) {
      // пушка бьёт и по постройкам противника
      for (const k of g.colonies) {
        if (k.id === owner || !hostile(g, owner, k.id)) continue;
        for (const set of k.places.values()) for (const j of set) {
          const q = pos(j);
          if (dist(at, q) < bd) { bd = dist(at, q); target = { ...q, cell: j }; }
        }
      }
    }
    if (!target) { d.cool = 0.5; continue; }
    if (cannon) {
      if (c.stock.metal < 1) { d.cool = 2; continue; }
      g.take(c, { metal: 1 });
    }
    if (cannon) { g.fx.push(['boom', target.x, target.y]); g.igniteAround(target.x, target.y, 1, 0.25); }
    hit(g, at, target, cannon ? 45 : 8, cannon ? 'cannon' : 'turret');
    d.cool = cannon ? 6 : 1.4;
  }
}

export function tickCombat(g) {
  for (const [key, w] of g.wars) {
    if (g.time >= w.until) {
      g.wars.delete(key);
      for (const id of [w.a, w.b]) g.say(g.colonies[id], 'Перемирие');
    }
  }
  for (const f of g.foes) if (f.hp > 0) tickFoe(g, f);
  tickDefenses(g);
  for (const f of g.foes) {
    if (f.hp > 0 || f.gone) continue;
    const c = g.colonies[f.target];
    g.fx.push(['die', f.x, f.y, FOES[f.kind].robot ? 'bot' : '']);
    if (FOES[f.kind].robot) { g.place('scrap', 6, f.x, f.y, -1); g.place('parts', 2, f.x, f.y, -1); }
    else if (f.kind !== 'beast' && g.r() < 0.35) c.weapons.push(f.kind === 'archer' ? 'bow' : 'spear');
    else if (f.kind === 'beast') g.place('raw', 4, f.x, f.y, -1);
  }
  g.foes = g.foes.filter((f) => f.hp > 0);
}
