// Симуляция: колонии, колонисты, нужды, работы, стройка
import { W, H, T, O, makeWorld, rng, SPAWNS, VILLAGES, solid } from './world.js';
import { findPath, walkable } from './path.js';

import { DT } from './const.js';
import { WEAPONS, BUILDING_HP, fight, hurt, declareWar, tickCombat, hostile } from './combat.js';
import { OFFERS, tickStory } from './events.js';
import { RECIPES } from './crafts.js';
import { initItems, setItem, place, canPay, take, receive, setZone, setRoof, haulTargets, pickUp, putDown, dropCarry, itemOrder, tickItems, CARRY } from './items.js';
import { initPower, tickPower, needsPower } from './power.js';
import { tickFire, burnUnits, homeFires, igniteAround } from './fire.js';
import { initClimate, tickClimate, tempAt, comfortRange, dress, CLOTHES } from './climate.js';
import { has, lockedBy, pickTech, research, makeFactions, factionCommand, playerCommand, allied, tickDiplo } from './diplo.js';
export { DT };
export const DAY = 240, SEASON = 600;  // длина дня и сезона
export const SEASONS = ['Весна', 'Лето', 'Осень', 'Зима'];
export const WEATHER = { clear: 'Ясно', clouds: 'Облачно', rain: 'Дождь', storm: 'Гроза', fog: 'Туман', snow: 'Снег' };
const SKY = [['clear', 'clouds', 'rain', 'fog'], ['clear', 'clear', 'clouds', 'storm'], ['clouds', 'rain', 'fog', 'clear'], ['snow', 'clouds', 'clear', 'snow']];
const TEMP = [12, 25, 9, -9];
const CROP_TIME = 240;
export const WORKS = ['doctor', 'build', 'chop', 'mine', 'farm', 'cook', 'hunt', 'craft', 'research', 'haul'];
const SKILLS = [...WORKS, 'fight'];
export const MATCH = 3600;

// layer: wire — провод в отдельном слое; water — только по воде
export const BUILD = {
  wall: { o: O.WALL, cost: { wood: 4 }, work: 3 },
  swall: { o: O.SWALL, cost: { stone: 4 }, work: 5 },
  door: { o: O.DOOR, cost: { wood: 6 }, work: 4 },
  floor: { o: O.FLOOR, cost: { wood: 1 }, work: 1.5 },
  tile: { o: O.TILE, cost: { stone: 2 }, work: 2.5 },
  mfloor: { o: O.MFLOOR, cost: { metal: 1 }, work: 2 },
  bed: { o: O.BED, cost: { wood: 15 }, work: 8 },
  table: { o: O.TABLE, cost: { wood: 12 }, work: 6 },
  torch: { o: O.TORCH, cost: { wood: 3 }, work: 2 },
  grave: { o: O.GRAVE, cost: {}, work: 6 },
  stove: { o: O.STOVE, cost: { stone: 15, metal: 5 }, work: 10 },
  estove: { o: O.ESTOVE, cost: { metal: 25, parts: 2 }, work: 12 },
  farm: { o: O.FARM, cost: {}, work: 3 },
  game: { o: O.GAME, cost: { wood: 10, metal: 2 }, work: 6 },
  horseshoe: { o: O.HORSESHOE, cost: { metal: 4 }, work: 3 },
  tv: { o: O.TV, cost: { metal: 20, parts: 3 }, work: 10 },
  workshop: { o: O.WORKSHOP, cost: { wood: 20, stone: 10 }, work: 10 },
  forge1: { o: O.FORGE1, cost: { stone: 30, metal: 20, parts: 2 }, work: 16 },
  forge2: { o: O.FORGE2, cost: { stone: 20, metal: 40, parts: 6 }, work: 22 },
  forge3: { o: O.FORGE3, cost: { metal: 60, parts: 12 }, work: 30 },
  recycler: { o: O.RECYCLER, cost: { stone: 20, metal: 10 }, work: 12 },
  bench: { o: O.BENCH, cost: { wood: 25, metal: 5 }, work: 10 },
  sandbag: { o: O.SANDBAG, cost: { stone: 3 }, work: 2 },
  trap: { o: O.TRAP, cost: { wood: 8 }, work: 4 },
  mine_: { o: O.MINE, cost: { metal: 8, parts: 1 }, work: 5 },
  turret: { o: O.TURRET, cost: { metal: 25, stone: 10, parts: 3 }, work: 14 },
  cannon: { o: O.CANNON, cost: { metal: 40, stone: 30, parts: 6 }, work: 22 },
  solar: { o: O.SOLAR, cost: { metal: 20, parts: 3 }, work: 14 },
  wind: { o: O.WIND, cost: { wood: 30, metal: 10, parts: 2 }, work: 14 },
  gen: { o: O.GEN, cost: { metal: 25, parts: 2 }, work: 12 },
  battery: { o: O.BATTERY, cost: { metal: 15, parts: 3 }, work: 10 },
  lamp: { o: O.LAMP, cost: { metal: 3, parts: 1 }, work: 3 },
  heater: { o: O.HEATER, cost: { metal: 15, parts: 2 }, work: 8 },
  campfire: { o: O.CAMPFIRE, cost: { wood: 10 }, work: 4 },
  tailor: { o: O.TAILOR, cost: { wood: 20, metal: 3 }, work: 10 },
  wire: { wire: 1, cost: { metal: 1 }, work: 1 },
  hwire: { wire: 2, cost: { metal: 2 }, work: 2 },
  wwire: { wire: 3, cost: { metal: 3 }, work: 3, water: true },
};
const BUILT = new Set([...Object.values(BUILD).map((b) => b.o).filter(Boolean), O.CROP, O.GRAVE_FULL]);
const FLOOR_TYPES = new Set([O.FLOOR, O.TILE, O.MFLOOR]);
const FUN = { [O.GAME]: 8, [O.HORSESHOE]: 5, [O.TV]: 11 };
// что добывается киркой и что даёт
const MINED = new Map([[O.ROCK, { stone: 6 }], [O.ORE, { metal: 8 }], [O.DEPOSIT, { parts: 3, stone: 2 }], [O.SCRAP, { scrap: 6 }], [O.RUIN, { stone: 3 }]]);
const KIND_OF = Object.fromEntries(Object.entries(BUILD).filter(([, b]) => b.o).map(([k, b]) => [b.o, k]));
KIND_OF[O.GRAVE_FULL] = 'grave';
KIND_OF[O.CROP] = 'farm';

const NAMES = ['Арт', 'Вера', 'Глеб', 'Дина', 'Егор', 'Жанна', 'Захар', 'Инга', 'Кир', 'Лада', 'Марк', 'Нина', 'Олег', 'Рита', 'Саша', 'Тимур', 'Уля', 'Фёдор', 'Эля', 'Юра', 'Яна', 'Борис', 'Клим', 'Мила'];
const PAST = ['бывший повар космолайнера', 'шахтёр с астероида', 'лесник', 'инженер-недоучка', 'садовод', 'грузчик орбитального порта', 'охотник за скидками', 'библиотекарь'];
const TRAITS = {
  'трудяга': { speed: 1, work: 1.25, mood: 0 },
  'лентяй': { speed: 1, work: 0.8, mood: 5 },
  'быстроногий': { speed: 1.25, work: 1, mood: 0 },
  'оптимист': { speed: 1, work: 1, mood: 10 },
  'ворчун': { speed: 1, work: 1.05, mood: -8 },
  'обжора': { speed: 1, work: 1, mood: 0, hunger: 1.4 },
  'соня': { speed: 1, work: 1, mood: 0, tired: 1.4 },
};

const clamp = (v) => Math.max(0, Math.min(100, v));
// насколько мешают руки или ноги: потеряна — сильно, протез — чуть-чуть, рана — немного
function limbFactor(p, kind) {
  let k = 1;
  for (const w of p.injuries) {
    if (!w.part.endsWith(kind)) continue;
    k = Math.min(k, w.lost ? 0.55 : w.prosthetic ? 0.92 : 0.8);
  }
  return k;
}

export class Game {
  constructor(players, seed = Date.now()) {
    const w = makeWorld(seed);
    this.terrain = w.terrain;
    this.obj = w.obj;
    this.r = rng(seed ^ 0x5f3759df);
    this.owner = new Int8Array(W * H).fill(-1);
    this.time = 0;
    this.nextId = 1;
    this.changed = new Set();
    this.hp = new Map();           // прочность повреждённых построек
    this.devices = new Map();      // ловушки, мины, турели, пушки
    this.foes = [];
    this.shots = [];
    this.fx = [];                  // события для звуков и частиц у игроков
    this.wars = new Map();
    this.allies = new Set();
    this.artifact = null;
    this.fuel = new Map();
    this.fires = new Map();        // клетка -> { heat, burn }
    initItems(this);
    initPower(this);
    initClimate(this);
    this.crops = new Map();        // клетка грядки -> сколько выросло, 0..1
    this.weather = 'clear';
    this.nextWeather = 90;
    this.animals = [];
    this.colonies = players.map((name, i) => this.makeColony(name, i, Math.floor((i * SPAWNS.length) / players.length)));
    makeFactions(this);
    // стартовый склад 4x3 с припасами
    for (const c of this.colonies) {
      const cells = [];
      for (let dy = 2; dy <= 4; dy++) for (let dx = -2; dx <= 1; dx++) cells.push((c.spawn.y + dy) * W + c.spawn.x + dx);
      setZone(this, c, cells, true);
      receive(this, c, { wood: 80, stone: 30, metal: 20, parts: 4, cloth: 6, raw: 12, meal: 10 });
    }
    for (let k = 0; k < 60; k++) this.spawnAnimal();
  }

  makeColony(name, i, at) {
    const s = SPAWNS[at];
    const c = {
      id: i, name, spawn: s, colonists: [],
      stock: { wood: 0, stone: 0, metal: 0, parts: 0, scrap: 0, cloth: 0, raw: 0, meal: 0, coins: 20 }, clothes: [], zoneCells: new Set(), power: { prod: 0, use: 0, stored: 0, cap: 0 },
      tech: { done: new Set(), current: null, points: {} }, proposals: new Set(), drones: 0, prosthetics: 0,
      crafts: [], weapons: [], nextEvent: 240 + i * 7, frost: 0, flare: 0, caravan: 0,
      jobs: new Map(),                 // клетка -> {type, kind?, done, by}
      log: [], nextArrival: 300, places: new Map(),  // тип постройки -> клетки
    };
    for (let k = 0; k < 3; k++) this.addColonist(c, s.x - 1 + k, s.y);
    this.colonyStart = this.colonyStart || [];
    this.colonyStart.push(c);
    return c;
  }

  pick(a) { return a[(this.r() * a.length) | 0]; }
  take(c, cost) { take(this, c, cost); }
  igniteAround(x, y, r, chance) { igniteAround(this, x, y, r, chance); }
  // чего ещё не хватает на стройплощадке
  missing(job) {
    const out = [];
    for (const [r, n] of Object.entries(BUILD[job.kind].cost)) if ((job.got?.[r] || 0) < n) out.push([r, n - (job.got?.[r] || 0)]);
    return out;
  }
  // снять задание; принесённое на стройку остаётся лежать рядом
  cancelJob(c, i) {
    const j = c.jobs.get(i);
    if (!j) return;
    c.jobs.delete(i);
    for (const [r, n] of Object.entries(j.got || {})) if (n > 0) place(this, r, n, i % W, (i / W) | 0, c.id);
  }
  // урон без ранения (огонь, голод)
  hurtRaw(c, p, n) {
    p.hp -= n;
    if (p.hp <= 0) return this.kill(c, p, 'погибает в огне');
    if (p.hp <= 20 && !p.downed && !p.bot) { p.downed = true; p.drafted = false; this.drop(c, p); }
  }
  receive(c, goods) { receive(this, c, goods); }
  place(r, n, x, y, by, extra) { return place(this, r, n, x, y, by, extra); }
  isRoofed(x, y) { return this.roof[Math.round(y) * W + Math.round(x)] >= 0; }

  addColonist(c, x, y) {
    const skills = {};
    for (const w of SKILLS) skills[w] = 1 + ((this.r() * 5) | 0);
    const prio = {};
    for (const w of WORKS) prio[w] = 2;
    const p = {
      id: this.nextId++, name: this.pick(NAMES), past: this.pick(PAST), trait: this.pick(Object.keys(TRAITS)),
      x, y, path: [], food: 80, rest: 90, fun: 70, comfort: 50, mood: 70, hp: 100,
      skills, xp: {}, prio, weapon: 'fist', cool: 0, drafted: false, goal: null, downed: false, prisoner: 0, sick: 0, injuries: [], job: null, order: null, state: 'свободен', timer: 0, breakT: 0, dead: false, skip: new Map(),
    };
    c.colonists.push(p);
    return p;
  }

  // боевые дроны и наёмники: без нужд и настроения, только сражаются
  addBot(c, kind) {
    const p = this.addColonist(c, c.spawn.x, c.spawn.y);
    p.bot = kind;
    if (kind === 'drone') { c.drones++; p.name = `Дрон-${c.drones}`; p.weapon = 'claw'; p.skills.fight = 8; p.past = 'боевая машина колонии'; p.trait = 'не спит и не ест'; }
    else { p.name = `Наёмник ${p.name}`; p.weapon = 'rifle'; p.skills.fight = 6; p.expire = this.time + 120; p.past = 'наёмник'; p.trait = 'работает за деньги'; }
    p.builtin = true;
    for (const w of WORKS) p.prio[w] = 0;
    return p;
  }

  say(c, text) {
    c.logN = (c.logN || 0) + 1;
    c.log.push({ n: c.logN, text });
    if (c.log.length > 30) c.log.shift();
  }

  set(i, o, owner = this.owner[i]) {
    const was = this.owner[i] >= 0 && this.colonies[this.owner[i]];
    if (was) was.places.get(this.obj[i])?.delete(i);
    this.obj[i] = o;
    this.hp.delete(i);
    if (o === O.TRAP || o === O.MINE || o === O.TURRET || o === O.CANNON) this.devices.set(i, { cool: 0 });
    else this.devices.delete(i);
    if (o === O.FARM) { if (!this.crops.has(i)) this.crops.set(i, 0); } else if (o !== O.CROP) this.crops.delete(i);
    this.owner[i] = o && owner >= 0 && BUILT.has(o) ? owner : -1;
    const now = this.owner[i] >= 0 && this.colonies[this.owner[i]];
    if (now) {
      if (!now.places.has(o)) now.places.set(o, new Set());
      now.places.get(o).add(i);
    }
    this.changed.add(i);
  }

  spawnAnimal() {
    for (let n = 0; n < 30; n++) {
      const x = (this.r() * W) | 0, y = (this.r() * H) | 0, i = y * W + x;
      if (walkable(this.terrain, this.obj, i) && !this.obj[i]) {
        this.animals.push({ id: this.nextId++, x, y, path: [] });
        return;
      }
    }
  }

  // ---------- команды игрока ----------
  command(pid, m) {
    const c = this.colonies[pid];
    if (!c) return 'нет колонии';
    const inMap = (i) => Number.isInteger(i) && i >= 0 && i < W * H;
    const cells = Array.isArray(m.cells) ? m.cells.slice(0, 400).filter(inMap) : [];
    if (m.t === 'build' && Object.hasOwn(BUILD, m.kind)) {
      const lock = lockedBy(c, m.kind);
      if (lock) return lock;
      let foreign = false;
      const b = BUILD[m.kind];
      for (const i of cells) {
        if ((this.terrain[i] === T.WATER) !== !!b.water) continue;
        const o = this.obj[i];
        if (b.wire) {
          if (this.wire[i] || (this.owner[i] >= 0 && this.owner[i] !== pid) || (o && !BUILT.has(o) && solid(o))) continue;
          if (c.jobs.get(i)?.got) continue;
          c.jobs.set(i, { type: 'build', kind: m.kind, done: 0, by: 0, got: {} });
          continue;
        }
        const onFloor = FLOOR_TYPES.has(o) && this.owner[i] === pid && !FLOOR_TYPES.has(b.o);
        if (o && !onFloor) continue;
        if (solid(b.o) && this.items.has(i)) continue;
        if (m.kind === 'farm' && (this.terrain[i] === T.SNOW || this.terrain[i] === T.SAND)) continue;
        if (this.nearForeign(pid, i) || VILLAGES.some((v) => Math.hypot(v.x - (i % W), v.y - ((i / W) | 0)) < 9)) { foreign = true; continue; }
        if (Object.keys(c.jobs.get(i)?.got || {}).length) continue;
        c.jobs.set(i, { type: 'build', kind: m.kind, done: 0, by: 0, got: {} });
      }
      if (foreign) return 'Слишком близко к чужим постройкам или деревне';
    } else if (m.t === 'mark') {
      for (const i of cells) {
        const o = this.obj[i];
        const type = o === O.TREE ? 'chop' : MINED.has(o) ? 'mine' : o === O.BUSH ? 'gather' : null;
        if (type) c.jobs.set(i, { type, done: 0, by: 0 });
      }
    } else if (m.t === 'remove') {
      for (const i of cells) {
        if ((BUILT.has(this.obj[i]) && this.owner[i] === pid) || (this.wire[i] && this.wireOwner[i] === pid)) c.jobs.set(i, { type: 'remove', done: 0, by: 0 });
      }
    } else if (m.t === 'zone' || m.t === 'unzone') {
      setZone(this, c, cells, m.t === 'zone');
    } else if (m.t === 'roof' || m.t === 'unroof') {
      setRoof(this, c, cells, m.t === 'roof');
    } else if (m.t === 'forbid' || m.t === 'allow' || m.t === 'haul') {
      itemOrder(this, c, cells, m.t);
    } else if (m.t === 'cancel') {
      for (const i of cells) this.cancelJob(c, i);
    } else if (m.t === 'hunt') {
      for (const a of this.animals) if (cells.includes(Math.round(a.y) * W + Math.round(a.x))) a.hunter = pid;
    } else if (m.t === 'move') {
      const p = c.colonists.find((q) => q.id === m.id && !q.dead);
      if (!p || !inMap(m.to) || p.downed || p.prisoner) return;
      if (p.breakT > 0) return `${p.name} сейчас никого не слушает`;
      const path = this.route(c, p, m.to, false, 20000);
      if (!path) return 'Туда не пройти';
      this.drop(c, p);
      p.order = null;
      p.goal = null;
      p.path = path;
    } else if (m.t === 'draft' && Array.isArray(m.ids)) {
      for (const p of c.colonists) {
        if (!m.ids.includes(p.id) || p.dead || p.downed || p.prisoner || p.breakT > 0) continue;
        this.drop(c, p);
        p.order = null; p.goal = null;
        p.drafted = !!m.on;
      }
    } else if (m.t === 'attack' && Array.isArray(m.ids)) {
      const goal = Number.isInteger(m.unit) ? { unit: m.unit } : inMap(m.cell) ? { cell: m.cell } : null;
      for (const p of c.colonists) if (goal && p.drafted && m.ids.includes(p.id)) { p.goal = goal; p.path = []; p.repath = 0; }
    } else if (m.t === 'craft' && Object.hasOwn(RECIPES, m.kind)) {
      const lock = lockedBy(c, m.kind);
      if (lock) return lock;
      if (c.crafts.length >= 20) return 'Очередь заданий заполнена';
      c.crafts.push({ kind: m.kind, done: 0, by: 0, id: this.nextId++ });
    } else if (m.t === 'uncraft') {
      const k = c.crafts.findIndex((q) => q.id === m.id);
      if (k >= 0) c.crafts.splice(k, 1);
    } else if (m.t === 'war' && Number.isInteger(m.target) && m.target >= 0 && m.target < this.colonies.length) {
      return declareWar(this, pid, m.target);
    } else if (m.t === 'trade') {
      const o = Number.isInteger(m.offer) ? OFFERS[m.offer] : null;
      if (!o || c.caravan < this.time) return;
      if (!canPay(c, o.give)) return 'Не хватает на сделку';
      take(this, c, o.give);
      receive(this, c, o.get || {});
      if (o.weapon) c.weapons.push(o.weapon);
    } else if (m.t === 'tech') {
      return pickTech(this, c, m.id);
    } else if (m.t === 'ally' || m.t === 'unally' || m.t === 'give') {
      return playerCommand(this, c, m);
    } else if (m.t === 'fgift' || m.t === 'ftrade' || m.t === 'fhelp') {
      return factionCommand(this, c, m);
    } else if (m.t === 'prio') {
      const p = c.colonists.find((q) => q.id === m.id);
      if (p && !p.bot && WORKS.includes(m.work)) {
        p.prio[m.work] = Math.max(0, Math.min(3, m.value | 0));
        this.drop(c, p);
      }
    }
  }

  someoneAt(i) {
    const x = i % W, y = (i / W) | 0;
    return this.colonies.some((c) => c.colonists.some((p) => !p.dead && Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1));
  }

  nearForeign(pid, i) {
    const x = i % W, y = (i / W) | 0;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const o = this.owner[ny * W + nx];
      if (o >= 0 && o !== pid) return true;
    }
    return false;
  }

  // чужие двери закрыты
  passFor(c) {
    return (i) => walkable(this.terrain, this.obj, i) && !(this.obj[i] === O.DOOR && this.owner[i] !== c.id && !allied(this, c.id, this.owner[i]));
  }

  route(c, p, goal, near, limit) {
    return findPath(Math.round(p.y) * W + Math.round(p.x), goal, this.passFor(c), near, limit);
  }

  drop(c, p) {
    if (p.job?.ref && p.job.ref.by === p.id) p.job.ref.by = 0;
    if (p.job?.type === 'haul') { const it = this.items.get(p.job.at); if (it?.res === p.id) setItem(this, p.job.at, { ...it, res: 0 }); }
    if (p.carry) dropCarry(this, p);
    p.job = null;
    p.path = [];
    p.timer = 0;
  }

  // ---------- шаг ----------
  tick() {
    this.time += DT;
    const step = Math.round(this.time / DT);
    for (const c of this.colonies) {
      for (const p of c.colonists) if (!p.dead) this.tickColonist(c, p, step);
      if (step % 10 === 0) this.tickColony(c);
    }
    this.tickAnimals();
    tickCombat(this);
    burnUnits(this);
    if (step % 10 === 7) tickFire(this);
    tickDiplo(this);
    if (step % 10 === 5) { tickPower(this); tickItems(this); }
    if (step % 50 === 3) tickClimate(this);
    if (step % 10 === 0) this.grow();
    if (step % 100 === 0) {
      if (this.animals.length < 60) this.spawnAnimal();
      this.regrow();
    }
    if (this.time >= this.nextWeather) {
      this.nextWeather = this.time + 60 + this.r() * 90;
      this.weather = this.pick(SKY[this.season]);
    }
  }

  get season() { return Math.floor(this.time / SEASON) % 4; }
  // сутки начинаются в 8 утра, ночь с 22 до 5
  get hour() { return Math.floor(8 + ((this.time % DAY) / DAY) * 24) % 24; }
  get night() { return this.hour >= 22 || this.hour < 5; }
  get temp() {
    const t = TEMP[this.season] + (this.night ? -6 : 3) + (this.weather === 'rain' || this.weather === 'storm' ? -3 : 0);
    return Math.round(t);
  }

  regrow() {
    if (this.season === 3) return;
    for (let k = 0; k < 40; k++) {
      const i = (this.r() * W * H) | 0;
      if (this.obj[i] === O.BUSH_EMPTY) this.set(i, O.BUSH);
      else if (!this.obj[i] && this.terrain[i] === T.FOREST && k < 6 && !this.nearForeign(-1, i) && !this.someoneAt(i)) this.set(i, O.TREE);
    }
  }

  tickColony(c) {
    // урожай растёт сам, когда поле построено; зимой и на чужом не растёт
    const alive = c.colonists.filter((p) => !p.dead && !p.prisoner && !p.bot).length;
    tickStory(this, c);
    this.arm(c);
    dress(this, c);
    if (this.time >= c.nextArrival) {
      c.nextArrival = this.time + 300;
      const beds = c.places.get(O.BED)?.size ?? 0;
      if (alive < 8 && beds > alive && c.stock.meal + c.stock.raw >= 5) {
        const p = this.addColonist(c, c.spawn.x, c.spawn.y);
        this.say(c, `К колонии прибился человек: ${p.name}`);
      }
    }
    if (!alive && !c.restart) {
      c.restart = this.time + 30;
      this.say(c, 'Колония погибла. Новые поселенцы прибудут через 30 секунд');
    }
    if (c.restart && this.time >= c.restart) {
      c.restart = 0;
      c.colonists = c.colonists.filter((p) => !p.dead && !p.bot);
      receive(this, c, { meal: 5 });
      for (let k = 0; k < 2; k++) this.addColonist(c, c.spawn.x + k, c.spawn.y);
    }
  }

  tickColonist(c, p, step) {
    p.lastTick = this.time;
    const tr = TRAITS[p.trait] ?? { speed: 1.1, work: 1, mood: 0 };
    const med = has(c, 'medicine') ? 2 : 1;
    const resting = p.state === 'спит' || p.downed ? 2 : 1;
    if (p.sick > 0) p.sick -= DT * med * resting * (p.sickTended ? 2 : 1);
    if (p.sick <= 0) p.sickTended = false;
    let bleeding = 0;
    for (const w of p.injuries) {
      if (w.lost || w.prosthetic) continue;
      w.left -= DT * med * resting * (w.tended ? 2 : 1);
      if (!w.tended) bleeding++;
    }
    if (p.injuries.some((w) => w.left <= 0 && !w.lost && !w.prosthetic)) p.injuries = p.injuries.filter((w) => w.left > 0 || w.lost || w.prosthetic);
    // кровотечение из неперевязанных ран
    if (bleeding && !p.bot && !p.prisoner) {
      p.hp -= DT * 0.03 * bleeding * (p.downed ? 2 : 1);
      if (p.hp <= 0) return this.kill(c, p, 'истёк кровью');
    }
    if (p.prisoner > 0) {
      p.prisoner -= DT;
      p.state = 'в плену';
      if (p.prisoner <= 0) { p.prisoner = 0; this.say(c, `${p.name} теперь в вашей колонии`); }
      return;
    }
    if (p.bot) {
      if (p.expire && this.time >= p.expire) {
        p.dead = true;
        this.drop(c, p);
        this.say(c, `${p.name} уходит`);
        return;
      }
      p.food = p.rest = p.fun = p.comfort = p.mood = 100;
      p.cool = Math.max(0, p.cool);
      const busy = fight(this, c, p);
      if (p.path.length) return this.walk(c, p, tr);
      if (busy || p.drafted) return;
      p.state = 'охраняет';
      if (this.r() < DT * 0.2) {
        const to = Math.round(c.spawn.y + this.r() * 10 - 5) * W + Math.round(c.spawn.x + this.r() * 10 - 5);
        p.path = this.route(c, p, to, false, 400) || [];
      }
      return;
    }
    if (p.downed) {
      p.state = 'ранен, не может встать';
      if (!p.injuries.some((w) => !w.tended && !w.lost && !w.prosthetic)) p.hp = clamp(p.hp + DT * 0.4);
      p.food = clamp(p.food - DT * 0.1);
      if (p.hp > 35) p.downed = false;
      return;
    }
    const sleeping = p.state === 'спит';
    p.food = clamp(p.food - DT * 0.28 * (tr.hunger ?? 1) * (sleeping ? 0.5 : 1));
    if (!sleeping) p.rest = clamp(p.rest - DT * 0.3 * (tr.tired ?? 1) * (this.night ? 1.6 : 1));
    p.fun = clamp(p.fun - DT * 0.15);
    const outside = !this.isRoofed(p.x, p.y);
    const wet = outside && (this.weather === 'rain' || this.weather === 'storm' || this.weather === 'snow');
    if (step % 10 === p.id % 10) {
      p.temp = tempAt(this, p.x, p.y);
      const [lo, hi] = comfortRange(p);
      p.cold = p.temp < lo - 12 ? 2 : p.temp < lo ? 1 : 0;
      p.hot = p.temp > hi ? 1 : 0;
    }
    p.comfort = clamp(p.comfort - DT * (0.12 + (wet ? 0.2 : 0) + (p.cold ? 0.3 : 0) + (p.hot ? 0.25 : 0)));
    // сильный холод: переохлаждение
    if (p.cold === 2) { p.hp -= DT * 0.05; if (p.hp <= 0) return this.kill(c, p, 'замёрз насмерть'); }
    // непогребённые свои рядом давят на настроение
    if (step % 20 === p.id % 20) p.grief = [...this.items].some(([i, it]) => it.r === 'corpse' && it.colony === c.id && Math.hypot((i % W) - p.x, ((i / W) | 0) - p.y) < 10) ? 1 : 0;    const target = clamp((p.food + p.rest + p.fun + p.comfort) / 4 + 10 + tr.mood - (this.season === 3 ? 4 : 0) - (p.grief ? 15 : 0) - (p.cold ? 8 : 0));
    p.mood += (target - p.mood) * DT * 0.05;
    if (p.food <= 0) p.hp -= DT * 1.5;
    else if (p.hp < 100 && p.food > 30) p.hp = clamp(p.hp + DT * 0.4);
    if (p.hp <= 0) return this.kill(c, p, 'умирает от голода');
    if (p.breakT <= 0 && !p.drafted && p.mood < 20 && this.r() < DT * 0.03) {
      p.breakT = 30;
      this.drop(c, p);
      p.order = null;
      this.say(c, `${p.name}: нервный срыв`);
    }

    if (p.breakT > 0) {
      p.breakT -= DT;
      if (p.breakT <= 0) { p.breakT = 0; p.mood = 45; }
    }
    const busy = p.breakT <= 0 && fight(this, c, p);
    if (p.path.length) return this.walk(c, p, tr);
    if (busy || p.drafted) return;

    if (p.breakT > 0) {
      p.state = 'нервный срыв';
      if (this.r() < DT) {
        const to = Math.round(p.y + this.r() * 10 - 5) * W + Math.round(p.x + this.r() * 10 - 5);
        p.path = this.route(c, p, to, false, 300) || [];
      }
      return;
    }
    if (p.order) {
      p.state = 'ждёт по приказу';
      p.order.t -= DT;
      if (p.order.t <= 0 || p.food < 15 || p.rest < 10) p.order = null;
      return;
    }
    if (p.job) return this.work(c, p, tr);
    if ((step + p.id) % 5 === 0) this.think(c, p);
  }

  walk(c, p, tr) {
    const next = p.path[0];
    if (!this.passFor(c)(next)) { this.drop(c, p); p.order = null; return; }
    const nx = next % W, ny = (next / W) | 0;
    const dx = nx - p.x, dy = ny - p.y, d = Math.hypot(dx, dy);
    let v = 3 * tr.speed * DT;
    v *= limbFactor(p, 'нога');
    if (FLOOR_TYPES.has(this.obj[next])) v *= 1.2;
    if (this.terrain[next] === T.SNOW) v *= 0.75;
    if (p.food < 10 || p.rest < 10) v *= 0.7;
    p.state = p.job ? p.state : p.breakT > 0 ? 'нервный срыв' : p.drafted ? 'в бою' : 'идёт';
    if (Math.abs(dx) > 0.05) p.face = Math.sign(dx);
    if (d <= v) { p.x = nx; p.y = ny; p.path.shift(); }
    else { p.x += (dx / d) * v; p.y += (dy / d) * v; }
  }

  // найти ближайшую клетку своего объекта
  nearest(c, p, o, taken) {
    let best = -1, bd = 1e9;
    for (const i of c.places.get(o) || []) {
      if (taken?.has(i)) continue;
      const d = Math.abs((i % W) - p.x) + Math.abs(((i / W) | 0) - p.y);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  go(c, p, job, near = false) {
    const path = this.route(c, p, job.at, near);
    if (!path) return false;
    p.job = job;
    p.path = path;
    p.timer = 0;
    p.state = job.label;
    if (job.ref) job.ref.by = p.id;
    if (job.type === 'haul') { const it = this.items.get(job.at); if (it) it.res = p.id; }
    if (job.type === 'tend') { const q = c.colonists.find((k) => k.id === job.patient); if (q) q.tendBy = p.id; }
    return true;
  }

  think(c, p) {
    // сначала нужды
    if (p.food < 35) {
      if (c.stock.meal > 0 || c.stock.raw > 0) {
        const table = this.nearest(c, p, O.TABLE);
        if (table >= 0 && this.go(c, p, { type: 'eat', at: table, label: 'ест', table: true }, true)) return;
        p.job = { type: 'eat', at: -1, label: 'ест' };
        p.state = 'ест';
        return;
      }
    }
    if (p.rest < 25 || (this.night && p.rest < 70)) {
      const used = new Set(c.colonists.filter((q) => q !== p && q.job?.type === 'sleep').map((q) => q.job.at));
      const bed = this.nearest(c, p, O.BED, used);
      if (bed >= 0 && this.go(c, p, { type: 'sleep', at: bed, label: 'спит', bed: true })) return;
      p.job = { type: 'sleep', at: -1, label: 'спит' };
      p.state = 'спит';
      return;
    }
    // мёрзнет: к горящему костру или в тёплую комнату
    if (p.cold && !(p.warmUntil > this.time)) {
      const lo = comfortRange(p)[0];
      let best = -1, bd = 40;
      for (const i of c.places.get(O.CAMPFIRE) || []) {
        if (!(this.fuel.get(i) > 0)) continue;
        const d = Math.abs((i % W) - p.x) + Math.abs(((i / W) | 0) - p.y);
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) for (let i = 0; i < W * H; i += 1) {
        const r = this.roomOf[i];
        if (r < 0 || this.rooms[r].temp < lo || this.roof[i] !== c.id) continue;
        const d = Math.abs((i % W) - p.x) + Math.abs(((i / W) | 0) - p.y);
        if (d < bd) { bd = d; best = i; }
      }
      p.warmUntil = this.time + 20;
      if (best >= 0 && this.go(c, p, { type: 'warm', at: best, label: 'греется' }, true)) return;
    }
    if (p.fun < 30) {
      let best = -1, bd = 1e9;
      for (const o of [O.GAME, O.HORSESHOE, O.TV]) {
        const at = this.nearest(c, p, o);
        if (at < 0 || (o === O.TV && !this.powered[at])) continue;
        const d = Math.abs((at % W) - p.x) + Math.abs(((at / W) | 0) - p.y) - FUN[o];
        if (d < bd) { bd = d; best = at; }
      }
      if (best >= 0 && this.go(c, p, { type: 'play', at: best, label: 'отдыхает' }, true)) return;
    }
    // пожар у дома тушат все, кто не в бою
    let tries = 0;
    for (const fire of homeFires(this, c, p)) {
      if ((p.skip.get(fire) ?? 0) > this.time) continue;
      if (this.go(c, p, { type: 'fire', at: fire, label: 'тушит пожар', work: 'haul' }, true)) return;
      p.skip.set(fire, this.time + 5);
      if (++tries >= 4) break;
    }
    if (this.findWork(c, p)) return;
    p.state = 'свободен';
    p.fun = clamp(p.fun + 0.1);
    if (p.skip.size > 100) p.skip.clear();
    if (this.r() < 0.1) {
      const to = Math.round(p.y + this.r() * 6 - 3) * W + Math.round(p.x + this.r() * 6 - 3);
      p.path = this.route(c, p, to, false, 100) || [];
    }
  }

  findWork(c, p) {
    const list = [];
    const dist = (i) => Math.abs((i % W) - p.x) + Math.abs(((i / W) | 0) - p.y);
    const workOf = { build: 'build', remove: 'build', chop: 'chop', mine: 'mine', gather: 'farm', harvest: 'farm' };
    const add = (work, at, job, near) => {
      if (!p.prio[work] || (p.skip.get(at) ?? 0) > this.time) return;
      list.push({ score: p.prio[work] * 1000 + dist(at), at, job, near });
    };
    for (const [i, j] of c.jobs) {
      if (j.by && c.colonists.some((q) => !q.dead && q.id === j.by && q.job?.ref === j)) continue;
      const work = workOf[j.type];
      if (j.type === 'build') {
        const lack = this.missing(j);
        if (lack.length) {
          // сначала принести материалы: ближайшая подходящая стопка на своём складе
          const [r, n] = lack[0];
          let best = -1, bd = 1e9;
          for (const k of c.zoneCells) {
            const it = this.items.get(k);
            if (!it || it.r !== r || it.forbid || it.res) continue;
            const d = dist(k);
            if (d < bd) { bd = d; best = k; }
          }
          if (best >= 0) add(work, best, { type: 'deliver', at: best, site: i, r, n, ref: j, work, label: 'несёт материалы' }, false);
          continue;
        }
      }
      add(work, i, { type: j.type, at: i, ref: j, work, label: LABEL[j.type] }, true);
    }
    if (c.stock.raw > 0 && c.stock.meal < 30) {
      for (const o of [O.ESTOVE, O.STOVE]) {
        const s = this.nearest(c, p, o);
        if (s < 0 || (o === O.ESTOVE && !this.powered[s]) || (o === O.STOVE && c.stock.wood < 1)) continue;
        add('cook', s, { type: 'cook', at: s, work: 'cook', label: 'готовит' }, true);
        break;
      }
    }
    for (const h of haulTargets(this, c, p, hostile)) {
      const before = list.length;
      add('haul', h.at, { type: 'haul', at: h.at, dest: h.dest, work: 'haul', label: 'переносит' }, false);
      if (h.urgent && list.length > before) list[before].score -= 2000;
    }
    // пациенты: раны, болезнь, ампутация при наличии протеза
    for (const q of c.colonists) {
      if (q.dead || q.bot || (q.tendBy && q.tendBy !== p.id && c.colonists.some((d) => d.id === q.tendBy && d.job?.type === 'tend'))) continue;
      const wound = q.injuries.some((w) => !w.tended && !w.lost && !w.prosthetic) || (q.sick > 0 && !q.sickTended);
      const surgery = c.prosthetics > 0 && q.injuries.some((w) => w.lost);
      if (!wound && !surgery) continue;
      const at = Math.round(q.y) * W + Math.round(q.x);
      add('doctor', at, { type: 'tend', at, patient: q.id, surgery: !wound && surgery, work: 'doctor', label: wound ? 'лечит' : 'ставит протез' }, true);
      if (q.downed) list[list.length - 1] && list[list.length - 1].job.patient === q.id && (list[list.length - 1].score -= 500);
    }
    // первое задание из очереди, для которого есть станок, ресурсы и свободные руки
    for (const k of c.crafts) {
      const rec = RECIPES[k.kind];
      if (!this.canPay(c, rec.cost) || c.colonists.some((q) => !q.dead && q.id === k.by && q.job?.ref === k)) continue;
      const at = this.nearest(c, p, rec.bench);
      if (at < 0 || (needsPower(rec.bench) && !this.powered[at])) continue;
      add('craft', at, { type: 'craft', at, ref: k, work: 'craft', label: k.kind === 'recycle' ? 'перерабатывает' : 'куёт' }, true);
      break;
    }
    if (c.tech.current) {
      const at = this.nearest(c, p, O.BENCH);
      if (at >= 0) add('research', at, { type: 'research', at, work: 'research', label: 'исследует' }, true);
    }
    for (const a of this.animals) {
      if (a.hunter !== c.id) continue;
      const at = Math.round(a.y) * W + Math.round(a.x);
      add('hunt', at, { type: 'hunt', at, prey: a.id, work: 'hunt', label: 'охотится' }, true);
    }
    // мало еды: собирают ягоды без приказа
    if (c.stock.meal + c.stock.raw < 6 && p.prio.farm) {
      let best = -1, bd = 40;
      for (let i = 0; i < W * H; i++) if (this.obj[i] === O.BUSH && !c.jobs.has(i) && dist(i) < bd) { bd = dist(i); best = i; }
      if (best >= 0) c.jobs.set(best, { type: 'gather', done: 0, by: 0 });
    }
    list.sort((a, b) => a.score - b.score);
    for (const k of list.slice(0, 4)) {
      if (this.go(c, p, k.job, k.near)) return true;
      p.skip.set(k.at, this.time + 15);
    }
    return false;
  }

  canPay(c, cost) {
    return canPay(c, cost);
  }

  afford(c, kind) {
    return this.canPay(c, BUILD[kind].cost);
  }

  kill(c, p, how) {
    p.dead = true;
    this.drop(c, p);
    if (p.bot) { this.fx.push(['die', p.x, p.y, 'bot']); return this.say(c, `${p.name} ${how}`); }
    if (p.weapon !== 'fist' && p.weapon !== 'relic') c.weapons.push(p.weapon);
    this.fx.push(['die', p.x, p.y]);
    if (!p.prisoner) place(this, 'corpse', 1, p.x, p.y, -1, { name: p.name, colony: c.id, born: this.time });
    this.say(c, `${p.name} ${how}`);
    for (const q of c.colonists) if (!q.dead) q.mood = clamp(q.mood - 20);
  }

  // лучшее оружие со склада достаётся тому, у кого хуже всех
  arm(c) {
    if (!c.weapons.length) return;
    c.weapons.sort((a, b) => WEAPONS[b].tier - WEAPONS[a].tier);
    const ready = c.colonists.filter((p) => !p.dead && !p.prisoner && !p.bot).sort((a, b) => WEAPONS[a.weapon].tier - WEAPONS[b.weapon].tier || b.skills.fight - a.skills.fight);
    const p = ready[0];
    if (!p || WEAPONS[p.weapon].tier >= WEAPONS[c.weapons[0]].tier) return;
    const old = p.weapon;
    p.weapon = c.weapons.shift();
    if (old !== 'fist') c.weapons.push(old);
  }

  gain(p, work) {
    p.xp[work] = (p.xp[work] ?? 0) + 1;
    if (p.xp[work] >= p.skills[work] * 3 && p.skills[work] < 20) {
      p.skills[work]++;
      p.xp[work] = 0;
    }
  }

  work(c, p, tr) {
    const j = p.job;
    p.state = j.label;
    p.timer += DT;
    if (j.at >= 0 && (j.at % W) !== Math.round(p.x)) p.face = Math.sign((j.at % W) - p.x);
    const finish = () => this.drop(c, p);
    if (j.type === 'sleep') {
      p.rest = clamp(p.rest + DT * (j.bed ? 3 : 1.8));
      p.comfort = clamp(p.comfort + DT * (j.bed ? 1.5 : -0.3) + (this.isRoofed(p.x, p.y) ? 0 : -DT * 0.5) - (p.cold ? DT * 0.6 : 0));
      if (p.rest >= 99 || (!this.night && p.rest > 85) || p.food < 15) finish();
      return;
    }
    if (j.type === 'eat') {
      if (p.timer < 3) return;
      if (c.stock.meal > 0) { take(this, c, { meal: 1 }); p.food = clamp(p.food + 60); p.fun = clamp(p.fun + 5); }
      else if (c.stock.raw > 0) { take(this, c, { raw: 1 }); p.food = clamp(p.food + 30); p.mood = clamp(p.mood - 4); }
      if (j.table) p.comfort = clamp(p.comfort + 30);
      return finish();
    }
    if (j.type === 'warm') {
      if (!p.cold || p.timer > 25) finish();
      return;
    }
    if (j.type === 'play') {
      const o = this.obj[j.at];
      p.fun = clamp(p.fun + DT * (FUN[o] || 0));
      if (p.fun >= 90 || !FUN[o] || (o === O.TV && !this.powered[j.at])) finish();
      return;
    }
    const speed = tr.work * (0.7 + p.skills[j.work] * 0.1) * (p.mood < 35 ? 0.7 : 1)
      * (p.sick > 0 ? 0.5 : 1) * limbFactor(p, 'рука')
      * (has(c, 'tools') && (j.work === 'build' || j.work === 'chop' || j.work === 'mine') ? 1.25 : 1);
    if (j.type === 'research') {
      if (this.obj[j.at] !== O.BENCH || !c.tech.current) return finish();
      research(this, c, DT * speed);
      // раз в 20 секунд отрывается, чтобы поесть и поспать вовремя
      if (p.timer > 20) { this.gain(p, 'research'); finish(); }
      return;
    }
    if (j.type === 'craft') {
      const craft = j.ref, rec = RECIPES[craft.kind];
      if (!c.crafts.includes(craft) || this.obj[j.at] !== rec.bench || !this.canPay(c, rec.cost) || (needsPower(rec.bench) && !this.powered[j.at])) return finish();
      craft.done += DT * speed;
      if (craft.done < rec.work) return;
      take(this, c, rec.cost);
      for (const [r, n] of Object.entries(rec.out || {})) place(this, r, n, j.at % W, ((j.at / W) | 0) + 1, c.id);
      c.crafts.splice(c.crafts.indexOf(craft), 1);
      if (rec.unit) { const d = this.addBot(c, 'drone'); this.say(c, `Собран ${d.name}`); }
      else if (rec.prosthesis) { c.prosthetics++; this.say(c, 'Готов протез'); }
      else if (rec.clothes) { c.clothes.push(craft.kind); this.say(c, `Готово: ${rec.name}`); }
      else if (!rec.out && !rec.prosthesis && !rec.clothes) { c.weapons.push(craft.kind); this.say(c, `Готово: ${rec.name}`); }
      this.fx.push(['done', j.at % W, (j.at / W) | 0, 'craft']);
      this.gain(p, 'craft');
      return finish();
    }
    if (j.type === 'fire') {
      const f = this.fires.get(j.at);
      if (!f) return finish();
      if (p.timer * speed < 1 + f.heat * 2) return;
      this.fires.delete(j.at);
      this.fx.push(['done', j.at % W, (j.at / W) | 0, 'steam']);
      return finish();
    }
    if (j.type === 'tend') {
      const q = c.colonists.find((k) => k.id === j.patient && !k.dead);
      if (!q || Math.hypot(q.x - p.x, q.y - p.y) > 1.8) return finish();
      const self = q === p ? 0.6 : 1;
      if (p.timer * speed * self < (j.surgery ? 8 : 4)) return;
      if (j.surgery) {
        const w = q.injuries.find((k) => k.lost);
        if (w && c.prosthetics > 0) { c.prosthetics--; w.lost = false; w.prosthetic = true; this.say(c, `${q.name}: протез на месте (${w.part})`); }
      } else {
        for (const w of q.injuries) w.tended = true;
        if (q.sick > 0) q.sickTended = true;
      }
      this.gain(p, 'doctor');
      return finish();
    }
    if (j.type === 'deliver') {
      const site = c.jobs.get(j.site);
      if (site !== j.ref) return finish();
      if (!p.carry) {
        const it = this.items.get(j.at);
        if (!it || it.r !== j.r || it.forbid) return finish();
        const n = Math.min(it.n, j.n, CARRY);
        setItem(this, j.at, { ...it, n: it.n - n });
        p.carry = { r: j.r, n, by: c.id };
        const path = this.route(c, p, j.site, true);
        if (!path) return finish();
        p.path = path;
        p.timer = 0;
        return;
      }
      site.got[j.r] = (site.got[j.r] || 0) + p.carry.n;
      p.carry = null;
      return finish();
    }
    if (j.type === 'haul') {
      if (!p.carry) {
        const it = this.items.get(j.at);
        if (!it || it.forbid || (it.res && it.res !== p.id)) return finish();
        pickUp(this, p, j.at);
        const path = this.route(c, p, j.dest, false);
        if (!path) return finish();
        p.path = path;
        p.timer = 0;
        return;
      }
      putDown(this, c, p, j.dest);
      this.gain(p, 'haul');
      return finish();
    }
    if (j.type === 'cook') {
      const electric = this.obj[j.at] === O.ESTOVE;
      if ((!electric && this.obj[j.at] !== O.STOVE) || (electric && !this.powered[j.at]) || c.stock.raw < 1 || (!electric && c.stock.wood < 1)) return finish();
      if (p.timer * speed < (electric ? 3.5 : 5)) return;
      take(this, c, electric ? { raw: 1 } : { raw: 1, wood: 1 });
      place(this, 'meal', 1, j.at % W, ((j.at / W) | 0) + 1, c.id);
      this.gain(p, 'cook');
      return finish();
    }
    if (j.type === 'hunt') {
      const a = this.animals.find((q) => q.id === j.prey);
      if (!a || Math.hypot(a.x - p.x, a.y - p.y) > 2.5) return finish();
      if (p.timer * speed < 4) return;
      this.animals.splice(this.animals.indexOf(a), 1);
      place(this, 'raw', 8, a.x, a.y, c.id); place(this, 'cloth', 4, a.x, a.y, c.id); this.gain(p, 'hunt');
      return finish();
    }
    // работы по клетке
    const i = j.at, job = c.jobs.get(i);
    if (job !== j.ref) return finish();
    if (job.type === 'build' && this.missing(job).length) return finish();
    job.done += DT * speed;
    const o = this.obj[i];
    const need = job.type === 'build' ? BUILD[job.kind].work : job.type === 'gather' || job.type === 'harvest' ? 3 : job.type === 'remove' ? 2 : 6;
    if (job.done < need) return;
    if (job.type === 'chop' && o === O.TREE) { this.set(i, 0); place(this, 'wood', 12, i % W, (i / W) | 0, c.id); this.fx.push(['done', i % W, (i / W) | 0, 'tree']); }
    else if (job.type === 'mine' && MINED.has(o)) {
      this.set(i, 0);
      for (const [r, n] of Object.entries(MINED.get(o))) place(this, r, n, i % W, (i / W) | 0, c.id);
      this.fx.push(['done', i % W, (i / W) | 0, o === O.SCRAP ? 'scrap' : 'rock']);
    } else if (job.type === 'gather' && o === O.BUSH) { this.set(i, O.BUSH_EMPTY); place(this, 'raw', 4, i % W, (i / W) | 0, c.id); }
    else if (job.type === 'remove' && this.wire[i] && this.wireOwner[i] === c.id && !(this.owner[i] === c.id && BUILT.has(o))) {
      this.wire[i] = 0; this.wireOwner[i] = -1; this.changed.add(i);
    } else if (job.type === 'remove' && this.owner[i] === c.id) {
      for (const [r, n] of Object.entries(BUILD[KIND_OF[o]]?.cost || {})) if (n >= 2) place(this, r, Math.floor(n / 2), i % W, (i / W) | 0, c.id);
      this.set(i, 0);
    } else if (job.type === 'harvest' && o === O.CROP) {
      this.set(i, O.FARM, c.id);
      this.crops.set(i, 0);
      place(this, 'raw', 2, i % W, (i / W) | 0, c.id);
    }
    else if (job.type === 'build') {
      const b = BUILD[job.kind];
      if (this.missing(job).length) { job.done = need - 0.01; return finish(); }
      if (b.wire) {
        this.wire[i] = b.wire; this.wireOwner[i] = c.id; this.changed.add(i);
        this.gain(p, j.work); c.jobs.delete(i); return finish();
      }
      const occupied = solid(b.o) && this.colonies.some((k) => k.colonists.some((q) => !q.dead && Math.round(q.x) === i % W && Math.round(q.y) === ((i / W) | 0)));
      if (occupied) { p.skip.set(i, this.time + 3); return finish(); }
      if (this.obj[i] && !FLOOR_TYPES.has(this.obj[i])) { this.cancelJob(c, i); return finish(); }
      if (solid(b.o) && this.items.has(i)) { const it = this.items.get(i); setItem(this, i, null); place(this, it.r, it.n, i % W, ((i / W) | 0) + 1, it.by, it.r === 'corpse' ? { name: it.name, colony: it.colony, born: it.born } : null); }
      if (this.nearForeign(c.id, i)) { this.cancelJob(c, i); return finish(); }
      this.set(i, b.o, c.id);
      this.fx.push(['done', i % W, (i / W) | 0, 'build']);
    }
    this.gain(p, j.work);
    c.jobs.delete(i);
    finish();
  }

  // грядки зреют сами, собирают колонисты; зимой и в заморозки не растут
  grow() {
    if (this.season === 3) return;
    for (const [i, v] of this.crops) {
      if (this.obj[i] !== O.FARM) continue;
      const c = this.colonies[this.owner[i]];
      if (!c || c.frost > this.time) continue;
      const next = v + (has(c, 'agro') ? 1.5 : 1) / CROP_TIME;
      this.crops.set(i, next);
      if (next >= 1) {
        this.set(i, O.CROP, c.id);
        c.jobs.set(i, { type: 'harvest', done: 0, by: 0 });
      }
    }
  }

  tickAnimals() {
    for (const a of this.animals) {
      if (a.path.length) {
        const next = a.path[0], nx = next % W, ny = (next / W) | 0;
        const dx = nx - a.x, dy = ny - a.y, d = Math.hypot(dx, dy), v = 0.8 * DT;
        if (d <= v) { a.x = nx; a.y = ny; a.path.shift(); }
        else { a.x += (dx / d) * v; a.y += (dy / d) * v; }
      } else if (this.r() < DT * 0.1) {
        const x = Math.round(a.x + this.r() * 8 - 4), y = Math.round(a.y + this.r() * 8 - 4);
        if (x >= 0 && y >= 0 && x < W && y < H) {
          a.path = findPath(Math.round(a.y) * W + Math.round(a.x), y * W + x, (i) => walkable(this.terrain, this.obj, i) && this.obj[i] !== O.DOOR, false, 100) || [];
        }
      }
    }
  }
}

const LABEL = { build: 'строит', remove: 'разбирает', chop: 'рубит', mine: 'копает', gather: 'собирает', harvest: 'собирает урожай' };
