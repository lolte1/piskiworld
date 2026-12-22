// Симуляция: колонии, колонисты, нужды, работы, стройка
import { W, H, T, O, makeWorld, rng, SPAWNS, solid } from './world.js';
import { findPath, walkable } from './path.js';

export const DT = 0.1;                 // шаг симуляции, секунды
export const DAY = 240, SEASON = 600;  // длина дня и сезона
export const SEASONS = ['Весна', 'Лето', 'Осень', 'Зима'];
export const WORKS = ['build', 'chop', 'mine', 'farm', 'cook', 'hunt'];
export const MATCH = 3600;

export const BUILD = {
  wall: { o: O.WALL, cost: { wood: 4 }, work: 3 },
  swall: { o: O.WALL, cost: { stone: 4 }, work: 5 },
  door: { o: O.DOOR, cost: { wood: 6 }, work: 4 },
  floor: { o: O.FLOOR, cost: { wood: 1 }, work: 1.5 },
  bed: { o: O.BED, cost: { wood: 15 }, work: 8 },
  table: { o: O.TABLE, cost: { wood: 12 }, work: 6 },
  stove: { o: O.STOVE, cost: { stone: 15, metal: 5 }, work: 10 },
  farm: { o: O.FARM, cost: {}, work: 3 },
  game: { o: O.GAME, cost: { wood: 10, metal: 2 }, work: 6 },
  torch: { o: O.TORCH, cost: { wood: 3 }, work: 2 },
};
const BUILT = new Set(Object.values(BUILD).map((b) => b.o));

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
    this.animals = [];
    this.colonies = players.map((name, i) => this.makeColony(name, i));
    for (let k = 0; k < 60; k++) this.spawnAnimal();
  }

  makeColony(name, i) {
    const s = SPAWNS[i];
    const c = {
      id: i, name, spawn: s, colonists: [],
      stock: { wood: 60, stone: 20, metal: 10, raw: 10, meal: 8 },
      jobs: new Map(),                 // клетка -> {type, kind?, done, by}
      explored: new Uint8Array(W * H), fresh: [], visible: new Uint8Array(W * H),
      log: [], nextArrival: 300,
    };
    for (let k = 0; k < 3; k++) this.addColonist(c, s.x - 1 + k, s.y);
    this.see(c);
    return c;
  }

  pick(a) { return a[(this.r() * a.length) | 0]; }

  addColonist(c, x, y) {
    const skills = {};
    for (const w of WORKS) skills[w] = 1 + ((this.r() * 5) | 0);
    const prio = {};
    for (const w of WORKS) prio[w] = 2;
    const p = {
      id: this.nextId++, name: this.pick(NAMES), past: this.pick(PAST), trait: this.pick(Object.keys(TRAITS)),
      x, y, path: [], food: 80, rest: 90, fun: 70, comfort: 50, mood: 70, hp: 100,
      skills, xp: {}, prio, job: null, order: null, state: 'свободен', timer: 0, breakT: 0, dead: false, skip: new Map(),
    };
    c.colonists.push(p);
    return p;
  }

  say(c, text) {
    c.log.push({ t: Math.round(this.time), text });
    if (c.log.length > 30) c.log.shift();
  }

  set(i, o, owner = this.owner[i]) {
    this.obj[i] = o;
    this.owner[i] = o ? owner : -1;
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
      let foreign = false;
      for (const i of cells) {
        if (!c.explored[i] || this.terrain[i] === T.WATER) continue;
        const o = this.obj[i];
        const onFloor = o === O.FLOOR && this.owner[i] === pid && m.kind !== 'floor';
        if (o && !onFloor) continue;
        if (m.kind === 'farm' && (this.terrain[i] === T.SNOW || this.terrain[i] === T.SAND)) continue;
        if (this.nearForeign(pid, i)) { foreign = true; continue; }
        c.jobs.set(i, { type: 'build', kind: m.kind, done: 0, by: 0 });
      }
      if (foreign) return 'Слишком близко к чужим постройкам';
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
      if (!p || !inMap(m.to)) return;
      if (p.breakT > 0) return `${p.name} сейчас никого не слушает`;
      const path = this.route(c, p, m.to, false, 20000);
      if (!path) return 'Туда не пройти';
      this.drop(c, p);
      p.order = { t: 30 };
      p.path = path;
    } else if (m.t === 'prio') {
      const p = c.colonists.find((q) => q.id === m.id);
      if (p && WORKS.includes(m.work)) {
        p.prio[m.work] = Math.max(0, Math.min(3, m.value | 0));
        this.drop(c, p);
      }
    }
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
    return (i) => walkable(this.terrain, this.obj, i) && !(this.obj[i] === O.DOOR && this.owner[i] !== c.id);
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
    if (step % 100 === 0) {
      if (this.animals.length < 60) this.spawnAnimal();
      this.regrow();
    }
  }

  get season() { return Math.floor(this.time / SEASON) % 4; }
  get night() { return (this.time % DAY) / DAY > 0.7; }

  regrow() {
    if (this.season === 3) return;
    for (let k = 0; k < 40; k++) {
      const i = (this.r() * W * H) | 0;
      if (this.obj[i] === O.BUSH_EMPTY) this.set(i, O.BUSH);
      else if (!this.obj[i] && this.terrain[i] === T.FOREST && k < 6) this.set(i, O.TREE);
    }
  }

  tickColony(c) {
    // урожай растёт сам, когда поле построено; зимой и на чужом не растёт
    const alive = c.colonists.filter((p) => !p.dead).length;
    if (this.time >= c.nextArrival) {
      c.nextArrival = this.time + 300;
      let beds = 0;
      for (let i = 0; i < W * H; i++) if (this.obj[i] === O.BED && this.owner[i] === c.id) beds++;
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
      c.colonists = [];
      c.stock.meal += 5;
      for (let k = 0; k < 2; k++) this.addColonist(c, c.spawn.x + k, c.spawn.y);
    }
  }

  tickColonist(c, p, step) {
    const tr = TRAITS[p.trait];
    const sleeping = p.state === 'спит';
    p.food = clamp(p.food - DT * 0.28 * (tr.hunger ?? 1) * (sleeping ? 0.5 : 1));
    if (!sleeping) p.rest = clamp(p.rest - DT * 0.3 * (tr.tired ?? 1) * (this.night ? 1.6 : 1));
    p.fun = clamp(p.fun - DT * 0.15);
    p.comfort = clamp(p.comfort - DT * 0.12);
    const target = clamp((p.food + p.rest + p.fun + p.comfort) / 4 + 10 + tr.mood - (this.season === 3 ? 8 : 0));
    p.mood += (target - p.mood) * DT * 0.05;
    if (p.food <= 0) p.hp -= DT * 1.5;
    else if (p.hp < 100 && p.food > 30) p.hp = clamp(p.hp + DT * 0.4);
    if (p.hp <= 0) {
      p.dead = true;
      this.drop(c, p);
      this.say(c, `${p.name} умирает от голода`);
      for (const q of c.colonists) if (!q.dead) q.mood = clamp(q.mood - 25);
      return;
    }
    if (p.breakT <= 0 && p.mood < 20 && this.r() < DT * 0.03) {
      p.breakT = 30;
      this.drop(c, p);
      p.order = null;
      this.say(c, `${p.name}: нервный срыв`);
    }

    if (p.path.length) return this.walk(c, p, tr);

    if (p.breakT > 0) {
      p.breakT -= DT;
      p.state = 'нервный срыв';
      if (p.breakT <= 0) p.mood = 45;
      else if (this.r() < DT) {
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
    if (this.obj[next] === O.FLOOR) v *= 1.2;
    if (this.terrain[next] === T.SNOW) v *= 0.75;
    if (p.food < 10 || p.rest < 10) v *= 0.7;
    p.state = p.job ? p.state : 'идёт';
    if (d <= v) { p.x = nx; p.y = ny; p.path.shift(); }
    else { p.x += (dx / d) * v; p.y += (dy / d) * v; }
  }

  // найти ближайшую клетку своего объекта
  nearest(c, p, o, taken) {
    let best = -1, bd = 1e9;
    for (let i = 0; i < W * H; i++) {
      if (this.obj[i] !== o || this.owner[i] !== c.id || taken?.has(i)) continue;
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
    p.fun = clamp(p.fun + 1);
    if (this.r() < 0.1) {
      const to = Math.round(p.y + this.r() * 6 - 3) * W + Math.round(p.x + this.r() * 6 - 3);
      p.path = this.route(c, p, to, false, 100) || [];
    }
  }

  findWork(c, p) {
    const list = [];
    const dist = (i) => Math.abs((i % W) - p.x) + Math.abs(((i / W) | 0) - p.y);
    const workOf = { build: 'build', remove: 'build', chop: 'chop', mine: 'mine', gather: 'farm' };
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

  afford(c, kind) {
    return Object.entries(BUILD[kind].cost).every(([r, n]) => c.stock[r] >= n);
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
    const speed = tr.work * (0.7 + p.skills[j.work] * 0.1) * (p.mood < 35 ? 0.7 : 1);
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
    const need = job.type === 'build' ? BUILD[job.kind].work : job.type === 'gather' ? 3 : job.type === 'remove' ? 2 : 6;
    if (job.done < need) return;
    if (job.type === 'chop' && o === O.TREE) { this.set(i, 0); c.stock.wood += 12; }
    else if (job.type === 'mine' && (o === O.ROCK || o === O.ORE)) {
      this.set(i, 0);
      if (o === O.ORE) c.stock.metal += 8; else c.stock.stone += 6;
    } else if (job.type === 'gather' && o === O.BUSH) { this.set(i, O.BUSH_EMPTY); c.stock.raw += 4; }
    else if (job.type === 'remove' && this.owner[i] === c.id) { this.set(i, 0); c.stock.wood += 1; }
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

  harvest() {
    if (this.season === 3) return;
    for (let i = 0; i < W * H; i++) {
      // в среднем одна порция с клетки поля за 250 секунд
      if (this.obj[i] === O.FARM && this.r() < 0.004) this.colonies[this.owner[i]].stock.raw++;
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
    if (Math.round(this.time / DT) % 10 === 0) this.harvest();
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
    const r = this.night ? 8 : 11;
    for (const p of c.colonists) if (!p.dead) look(Math.round(p.x), Math.round(p.y), r);
    for (let i = 0; i < W * H; i++) if (this.obj[i] === O.TORCH && this.owner[i] === c.id) look(i % W, (i / W) | 0, 7);
  }
}

const p0 = (id) => id % 10;
const LABEL = { build: 'строит', remove: 'разбирает', chop: 'рубит', mine: 'копает', gather: 'собирает' };
