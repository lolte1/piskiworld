// Симуляция: колонии, колонисты, нужды, работы, стройка
import { W, H, T, O, makeWorld, rng, SPAWNS, VILLAGES, solid } from './world.js';
import { findPath, walkable } from './path.js';

import { DT } from './const.js';
import { WEAPONS, BUILDING_HP, fight, hurt, declareWar, tickCombat, hostile } from './combat.js';
import { OFFERS, tickStory } from './events.js';
import { has, lockedBy, pickTech, research, makeFactions, factionCommand, playerCommand, allied, tickDiplo } from './diplo.js';
export { DT };
export const DAY = 240, SEASON = 600;  // длина дня и сезона
export const SEASONS = ['Весна', 'Лето', 'Осень', 'Зима'];
export const WEATHER = { clear: 'Ясно', clouds: 'Облачно', rain: 'Дождь', storm: 'Гроза', fog: 'Туман', snow: 'Снег' };
const SKY = [['clear', 'clouds', 'rain', 'fog'], ['clear', 'clear', 'clouds', 'storm'], ['clouds', 'rain', 'fog', 'clear'], ['snow', 'clouds', 'clear', 'snow']];
const TEMP = [12, 25, 9, -9];
const CROP_TIME = 240;
export const WORKS = ['build', 'chop', 'mine', 'farm', 'cook', 'hunt', 'craft', 'research'];
const SKILLS = [...WORKS, 'fight'];
export const MATCH = 3600;

export const BUILD = {
  wall: { o: O.WALL, cost: { wood: 4 }, work: 3 },
  swall: { o: O.SWALL, cost: { stone: 4 }, work: 5 },
  door: { o: O.DOOR, cost: { wood: 6 }, work: 4 },
  floor: { o: O.FLOOR, cost: { wood: 1 }, work: 1.5 },
  bed: { o: O.BED, cost: { wood: 15 }, work: 8 },
  table: { o: O.TABLE, cost: { wood: 12 }, work: 6 },
  stove: { o: O.STOVE, cost: { stone: 15, metal: 5 }, work: 10 },
  farm: { o: O.FARM, cost: {}, work: 3 },
  game: { o: O.GAME, cost: { wood: 10, metal: 2 }, work: 6 },
  torch: { o: O.TORCH, cost: { wood: 3 }, work: 2 },
  workshop: { o: O.WORKSHOP, cost: { wood: 20, stone: 10 }, work: 10 },
  sandbag: { o: O.SANDBAG, cost: { stone: 3 }, work: 2 },
  trap: { o: O.TRAP, cost: { wood: 8 }, work: 4 },
  mine_: { o: O.MINE, cost: { metal: 8 }, work: 5 },
  turret: { o: O.TURRET, cost: { metal: 25, stone: 10 }, work: 14 },
  cannon: { o: O.CANNON, cost: { metal: 40, stone: 30 }, work: 22 },
  bench: { o: O.BENCH, cost: { wood: 25, metal: 5 }, work: 10 },
};
const BUILT = new Set([...Object.values(BUILD).map((b) => b.o), O.CROP]);
const KIND_OF = Object.fromEntries(Object.entries(BUILD).map(([k, b]) => [b.o, k]));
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
    this.wars = new Map();
    this.allies = new Set();
    this.artifact = null;
    this.winner = null;
    this.crops = new Map();        // клетка грядки -> сколько выросло, 0..1
    this.weather = 'clear';
    this.nextWeather = 90;
    this.animals = [];
    this.colonies = players.map((name, i) => this.makeColony(name, i, Math.floor((i * SPAWNS.length) / players.length)));
    for (const c of this.colonies) this.see(c);
    this.held = this.colonies.map(() => 0);
    makeFactions(this);
    for (let k = 0; k < 60; k++) this.spawnAnimal();
  }

  makeColony(name, i, at) {
    const s = SPAWNS[at];
    const c = {
      id: i, name, spawn: s, colonists: [],
      stock: { wood: 60, stone: 20, metal: 10, raw: 10, meal: 8, coins: 20 },
      tech: { done: new Set(), current: null, points: {} }, proposals: new Set(), drones: 0,
      crafts: [], weapons: [], nextEvent: 240 + i * 7, frost: 0, flare: 0, caravan: 0,
      jobs: new Map(),                 // клетка -> {type, kind?, done, by}
      explored: new Uint8Array(W * H), fresh: [], visible: new Uint8Array(W * H),
      log: [], nextArrival: 300, places: new Map(),  // тип постройки -> клетки
    };
    for (let k = 0; k < 3; k++) this.addColonist(c, s.x - 1 + k, s.y);
    return c;
  }

  pick(a) { return a[(this.r() * a.length) | 0]; }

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
      for (const i of cells) {
        if (!c.explored[i] || this.terrain[i] === T.WATER) continue;
        const o = this.obj[i];
        const onFloor = o === O.FLOOR && this.owner[i] === pid && m.kind !== 'floor';
        if (o && !onFloor) continue;
        if (m.kind === 'farm' && (this.terrain[i] === T.SNOW || this.terrain[i] === T.SAND)) continue;
        if (this.nearForeign(pid, i) || VILLAGES.some((v) => Math.hypot(v.x - (i % W), v.y - ((i / W) | 0)) < 9)) { foreign = true; continue; }
        c.jobs.set(i, { type: 'build', kind: m.kind, done: 0, by: 0 });
      }
      if (foreign) return 'Слишком близко к чужим постройкам или деревне';
    } else if (m.t === 'mark') {
      for (const i of cells) {
        if (!c.explored[i]) continue;
        const o = this.obj[i];
        const type = o === O.TREE ? 'chop' : o === O.ROCK || o === O.ORE ? 'mine' : o === O.BUSH ? 'gather' : null;
        if (type) c.jobs.set(i, { type, done: 0, by: 0 });
        else if (BUILT.has(o) && this.owner[i] === pid) c.jobs.set(i, { type: 'remove', done: 0, by: 0 });
      }
    } else if (m.t === 'cancel') {
      for (const i of cells) c.jobs.delete(i);
    } else if (m.t === 'hunt') {
      for (const a of this.animals) if (cells.includes(Math.round(a.y) * W + Math.round(a.x))) a.hunter = pid;
    } else if (m.t === 'move') {
      const p = c.colonists.find((q) => q.id === m.id && !q.dead);
      if (!p || !inMap(m.to) || p.downed || p.prisoner) return;
      if (p.breakT > 0) return `${p.name} сейчас никого не слушает`;
      const path = this.route(c, p, m.to, false, 20000);
      if (!path) return 'Туда не пройти';
      this.drop(c, p);
      p.order = p.drafted ? null : { t: 30 };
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
    } else if (m.t === 'craft' && Object.hasOwn(WEAPONS, m.kind) && WEAPONS[m.kind].cost) {
      const lock = lockedBy(c, m.kind);
      if (lock) return lock;
      if (c.crafts.length < 10) c.crafts.push({ kind: m.kind, done: 0, by: 0 });
    } else if (m.t === 'uncraft') {
      c.crafts.pop();
    } else if (m.t === 'war' && Number.isInteger(m.target) && m.target >= 0 && m.target < this.colonies.length) {
      return declareWar(this, pid, m.target);
    } else if (m.t === 'trade') {
      const o = Number.isInteger(m.offer) ? OFFERS[m.offer] : null;
      if (!o || c.caravan < this.time) return;
      if (!Object.entries(o.give).every(([r, n]) => c.stock[r] >= n)) return 'Не хватает на сделку';
      for (const [r, n] of Object.entries(o.give)) c.stock[r] -= n;
      for (const [r, n] of Object.entries(o.get || {})) c.stock[r] += n;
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
      if (step % 10 === p0(c.id)) this.see(c);
      if (step % 10 === 0) this.tickColony(c);
    }
    this.tickAnimals();
    tickCombat(this);
    tickDiplo(this);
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
  // сутки начинаются в 6 утра, ночь с 22 до 5
  get hour() { return Math.floor(6 + ((this.time % DAY) / DAY) * 24) % 24; }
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
    this.loot(c);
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
      c.stock.meal += 5;
      for (let k = 0; k < 2; k++) this.addColonist(c, c.spawn.x + k, c.spawn.y);
    }
  }

  tickColonist(c, p, step) {
    const tr = TRAITS[p.trait] ?? { speed: 1.1, work: 1, mood: 0 };
    const med = has(c, 'medicine') ? 2 : 1;
    if (p.sick > 0) p.sick -= DT * med * (p.state === 'спит' ? 2 : 1);
    for (const w of p.injuries) w.left -= DT * med * (p.state === 'спит' || p.downed ? 2 : 1);
    if (p.injuries.some((w) => w.left <= 0)) p.injuries = p.injuries.filter((w) => w.left > 0);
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
      p.hp = clamp(p.hp + DT * 0.4);
      p.food = clamp(p.food - DT * 0.1);
      if (p.hp > 35) p.downed = false;
      return;
    }
    const sleeping = p.state === 'спит';
    p.food = clamp(p.food - DT * 0.28 * (tr.hunger ?? 1) * (sleeping ? 0.5 : 1));
    if (!sleeping) p.rest = clamp(p.rest - DT * 0.3 * (tr.tired ?? 1) * (this.night ? 1.6 : 1));
    p.fun = clamp(p.fun - DT * 0.15);
    p.comfort = clamp(p.comfort - DT * (this.temp < 0 && this.obj[Math.round(p.y) * W + Math.round(p.x)] !== O.FLOOR ? 0.3 : 0.12));
    const target = clamp((p.food + p.rest + p.fun + p.comfort) / 4 + 10 + tr.mood - (this.season === 3 ? 8 : 0));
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
    if (p.injuries.some((w) => w.part.endsWith('нога'))) v *= 0.7;
    if (this.obj[next] === O.FLOOR) v *= 1.2;
    if (this.terrain[next] === T.SNOW) v *= 0.75;
    if (p.food < 10 || p.rest < 10) v *= 0.7;
    p.state = p.job ? p.state : p.breakT > 0 ? 'нервный срыв' : p.drafted ? 'в бою' : 'идёт';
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
    if (p.fun < 30) {
      const g = this.nearest(c, p, O.GAME);
      if (g >= 0 && this.go(c, p, { type: 'play', at: g, label: 'отдыхает' }, true)) return;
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
      if (j.type === 'build' && !this.afford(c, j.kind)) continue;
      const work = workOf[j.type];
      add(work, i, { type: j.type, at: i, ref: j, work, label: LABEL[j.type] }, true);
    }
    if (c.stock.raw > 0 && c.stock.meal < 30) {
      const s = this.nearest(c, p, O.STOVE);
      if (s >= 0) add('cook', s, { type: 'cook', at: s, work: 'cook', label: 'готовит' }, true);
    }
    const craft = c.crafts.find((k) => this.canPay(c, WEAPONS[k.kind].cost) && !c.colonists.some((q) => !q.dead && q.id === k.by && q.job?.ref === k));
    if (craft) {
      const at = this.nearest(c, p, O.WORKSHOP);
      if (at >= 0) add('craft', at, { type: 'craft', at, ref: craft, work: 'craft', label: 'мастерит' }, true);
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
      for (let i = 0; i < W * H; i++) if (this.obj[i] === O.BUSH && c.explored[i] && !c.jobs.has(i) && dist(i) < bd) { bd = dist(i); best = i; }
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
    return Object.entries(cost).every(([r, n]) => c.stock[r] >= n);
  }

  afford(c, kind) {
    return this.canPay(c, BUILD[kind].cost);
  }

  kill(c, p, how) {
    p.dead = true;
    this.drop(c, p);
    if (p.bot) return this.say(c, `${p.name} ${how}`);
    if (p.weapon !== 'fist') c.weapons.push(p.weapon);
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

  // грабёж: боец стоит у чужой мебели, а защитников рядом нет
  loot(c) {
    for (const p of c.colonists) {
      if (p.dead || p.downed || !p.drafted) continue;
      for (const k of this.colonies) {
        if (k === c || !hostile(this, c.id, k.id)) continue;
        if (k.colonists.some((q) => !q.dead && !q.downed && Math.hypot(q.x - p.x, q.y - p.y) < 8)) continue;
        const x = Math.round(p.x), y = Math.round(p.y);
        const near = [-W - 1, -W, -W + 1, -1, 0, 1, W - 1, W, W + 1].some((d) => {
          const i = y * W + x + d;
          return this.owner[i] === k.id && (this.obj[i] === O.BED || this.obj[i] === O.STOVE || this.obj[i] === O.TABLE || this.obj[i] === O.WORKSHOP);
        });
        if (!near) continue;
        for (const r of Object.keys(k.stock)) {
          const n = Math.min(k.stock[r], 3);
          k.stock[r] -= n; c.stock[r] += n;
        }
        p.state = 'грабит';
      }
    }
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
    const finish = () => this.drop(c, p);
    if (j.type === 'sleep') {
      p.rest = clamp(p.rest + DT * (j.bed ? 3 : 1.8));
      p.comfort = clamp(p.comfort + DT * (j.bed ? 1.5 : -0.3));
      if (p.rest >= 99 || (!this.night && p.rest > 85) || p.food < 15) finish();
      return;
    }
    if (j.type === 'eat') {
      if (p.timer < 3) return;
      if (c.stock.meal > 0) { c.stock.meal--; p.food = clamp(p.food + 60); p.fun = clamp(p.fun + 5); }
      else if (c.stock.raw > 0) { c.stock.raw--; p.food = clamp(p.food + 30); p.mood = clamp(p.mood - 4); }
      if (j.table) p.comfort = clamp(p.comfort + 30);
      return finish();
    }
    if (j.type === 'play') {
      p.fun = clamp(p.fun + DT * 8);
      if (p.fun >= 90 || this.obj[j.at] !== O.GAME) finish();
      return;
    }
    const speed = tr.work * (0.7 + p.skills[j.work] * 0.1) * (p.mood < 35 ? 0.7 : 1)
      * (p.sick > 0 ? 0.5 : 1) * (p.injuries.some((w) => w.part.endsWith('рука')) ? 0.7 : 1)
      * (has(c, 'tools') && (j.work === 'build' || j.work === 'chop' || j.work === 'mine') ? 1.25 : 1);
    if (j.type === 'research') {
      if (this.obj[j.at] !== O.BENCH || !c.tech.current) return finish();
      research(this, c, DT * speed);
      // раз в 20 секунд отрывается, чтобы поесть и поспать вовремя
      if (p.timer > 20) { this.gain(p, 'research'); finish(); }
      return;
    }
    if (j.type === 'craft') {
      const craft = j.ref;
      if (!c.crafts.includes(craft) || this.obj[j.at] !== O.WORKSHOP || !this.canPay(c, WEAPONS[craft.kind].cost)) return finish();
      craft.done += DT * speed;
      if (craft.done < WEAPONS[craft.kind].work) return;
      for (const [r, n] of Object.entries(WEAPONS[craft.kind].cost)) c.stock[r] -= n;
      c.crafts.splice(c.crafts.indexOf(craft), 1);
      if (WEAPONS[craft.kind].unit) { const d = this.addBot(c, 'drone'); this.say(c, `Собран ${d.name}`); }
      else c.weapons.push(craft.kind);
      this.gain(p, 'craft');
      return finish();
    }
    if (j.type === 'cook') {
      if (this.obj[j.at] !== O.STOVE || c.stock.raw < 1) return finish();
      if (p.timer * speed < 5) return;
      c.stock.raw--; c.stock.meal++; this.gain(p, 'cook');
      return finish();
    }
    if (j.type === 'hunt') {
      const a = this.animals.find((q) => q.id === j.prey);
      if (!a || Math.hypot(a.x - p.x, a.y - p.y) > 2.5) return finish();
      if (p.timer * speed < 4) return;
      this.animals.splice(this.animals.indexOf(a), 1);
      c.stock.raw += 8; this.gain(p, 'hunt');
      return finish();
    }
    // работы по клетке
    const i = j.at, job = c.jobs.get(i);
    if (job !== j.ref) return finish();
    job.done += DT * speed;
    const o = this.obj[i];
    const need = job.type === 'build' ? BUILD[job.kind].work : job.type === 'gather' || job.type === 'harvest' ? 3 : job.type === 'remove' ? 2 : 6;
    if (job.done < need) return;
    if (job.type === 'chop' && o === O.TREE) { this.set(i, 0); c.stock.wood += 12; }
    else if (job.type === 'mine' && (o === O.ROCK || o === O.ORE)) {
      this.set(i, 0);
      if (o === O.ORE) c.stock.metal += 8; else c.stock.stone += 6;
    } else if (job.type === 'gather' && o === O.BUSH) { this.set(i, O.BUSH_EMPTY); c.stock.raw += 4; }
    else if (job.type === 'remove' && this.owner[i] === c.id) {
      for (const [r, n] of Object.entries(BUILD[KIND_OF[o]]?.cost || {})) c.stock[r] += Math.floor(n / 2);
      this.set(i, 0);
    } else if (job.type === 'harvest' && o === O.CROP) {
      this.set(i, O.FARM, c.id);
      this.crops.set(i, 0);
      c.stock.raw += 2;
    }
    else if (job.type === 'build') {
      const b = BUILD[job.kind];
      const occupied = solid(b.o) && this.colonies.some((k) => k.colonists.some((q) => !q.dead && Math.round(q.x) === i % W && Math.round(q.y) === ((i / W) | 0)));
      if (occupied) { p.skip.set(i, this.time + 3); return finish(); }
      if (this.obj[i] && this.obj[i] !== O.FLOOR) { c.jobs.delete(i); return finish(); }
      if (!this.afford(c, job.kind) || this.nearForeign(c.id, i)) return finish();
      for (const [r, n] of Object.entries(b.cost)) c.stock[r] -= n;
      this.set(i, b.o, c.id);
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

  // туман войны: что видят колонисты и факелы
  see(c) {
    c.visible.fill(0);
    const look = (x, y, r) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || dx * dx + dy * dy > r * r) continue;
        const i = ny * W + nx;
        c.visible[i] = 1;
        if (!c.explored[i]) { c.explored[i] = 1; c.fresh.push(i); }
      }
    };
    const r = (this.night ? 8 : 11) - (this.weather === 'fog' ? 4 : this.weather === 'rain' || this.weather === 'snow' ? 2 : 0);
    for (const k of this.colonies) {
      if (k !== c && !allied(this, c.id, k.id)) continue;
      for (const p of k.colonists) if (!p.dead) look(Math.round(p.x), Math.round(p.y), r);
      for (const i of k.places.get(O.TORCH) || []) look(i % W, (i / W) | 0, 7);
    }
  }
}

const p0 = (id) => id % 10;
const LABEL = { build: 'строит', remove: 'разбирает', chop: 'рубит', mine: 'копает', gather: 'собирает', harvest: 'собирает урожай' };
