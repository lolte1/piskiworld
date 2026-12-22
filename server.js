import http from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { Game, DT, DAY, MATCH, SEASONS, WEATHER } from './game/sim.js';
import { W, H, O } from './game/world.js';
import { WEAPONS, FOES, warKey } from './game/combat.js';
import { OFFERS, EVENTS } from './game/events.js';
import { TECH, FACTION_KINDS, canTrade, allied, results, ARTIFACT_AT, NEEDS_TECH } from './game/diplo.js';
import { RECIPES, BENCH_NAME } from './game/crafts.js';
import { needsPower } from './game/power.js';
const ITEM_R = ['', 'wood', 'stone', 'metal', 'parts', 'scrap', 'raw', 'meal', 'corpse', 'cloth'];
import { CLOTHES } from './game/climate.js';
import { BUILD } from './game/sim.js';
const TECH_LIST = Object.entries(TECH).map(([id, t]) => ({ id, name: t.name, cost: t.cost, need: t.need, text: t.text }));

const PORT = process.env.PORT || 3000;
// для тестов партию можно укоротить
const MATCH_TIME = Number(process.env.MATCH_SECONDS) || MATCH;
const FILES = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/menu.js': ['menu.js', 'text/javascript'], '/render.js': ['render.js', 'text/javascript'], '/sound.js': ['sound.js', 'text/javascript'], '/sprites.js': ['sprites.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
const rooms = new Map();

// профили: сколько сыграно, побед, лучший счёт; хранятся в data/profiles.json
const PROFILES = new URL('data/profiles.json', import.meta.url);
let profiles = {};
try { profiles = JSON.parse(await readFile(PROFILES, 'utf8')); } catch { profiles = {}; }
async function record(room) {
  if (room.recorded) return;
  room.recorded = true;
  for (const r of results(room.game)) {
    const key = r.name.toLowerCase();
    const p = profiles[key] ??= { name: r.name, games: 0, wins: 0, best: 0, total: 0 };
    p.games++; p.total += r.score; p.best = Math.max(p.best, r.score);
    if (r.win && room.game.colonies.length > 1) p.wins++;
  }
  try {
    await mkdir(new URL('data/', import.meta.url), { recursive: true });
    const tmp = new URL('data/profiles.tmp', import.meta.url);
    await writeFile(tmp, JSON.stringify(profiles));
    await rename(tmp, PROFILES);
  } catch (e) { console.error('Профили не сохранены', e); }
}
const audio = new Map();

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/busy') {
    const busy = [...rooms.values()].some((r) => r.game && !r.over && r.players.some((p) => p.ws));
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ busy }));
  }
  if (url === '/api/top') {
    const top = Object.values(profiles).sort((a, b) => b.wins - a.wins || b.best - a.best).slice(0, 10);
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify(top));
  }
  if (url === '/api/rooms') {
    const list = [...rooms.values()].filter((r) => !r.over && r.players.some((p) => p.ws)).map((r) => ({
      code: r.code, host: r.players[Math.max(0, host(r))].name, n: r.players.length, started: !!r.game,
    }));
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify(list));
  }
  // звуки и музыка: только файлы вида /sfx/имя.mp3
  if (/^\/sfx\/[a-z_]+\.mp3$/.test(url)) {
    try {
      if (!audio.has(url)) audio.set(url, await readFile(new URL(`public${url}`, import.meta.url)));
      res.writeHead(200, { 'content-type': 'audio/mpeg', 'cache-control': 'max-age=86400' });
      return res.end(audio.get(url));
    } catch { res.writeHead(404); return res.end(); }
  }
  const f = FILES[url];
  if (!f) { res.writeHead(404); return res.end(); }
  const body = gzipSync(await readFile(new URL(`public/${f[0]}`, import.meta.url)));
  res.writeHead(200, { 'content-type': `${f[1]}; charset=utf-8`, 'content-encoding': 'gzip', 'cache-control': 'no-cache' });
  res.end(body);
});

const send = (ws, m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));

// хозяин комнаты — первый игрок, который сейчас в сети
const host = (room) => room.players.findIndex((p) => p.ws);
function lobby(room) {
  for (const [i, p] of room.players.entries()) {
    send(p.ws, { t: 'lobby', code: room.code, me: i, host: host(room), players: room.players.map((q) => ({ name: q.name, on: !!q.ws })) });
  }
}

// справочники, которые клиенту нужны один раз
const RECIPE_LIST = Object.entries(RECIPES).map(([id, r]) => ({ id, name: r.name, bench: r.bench, benchName: BENCH_NAME[r.bench], cost: r.cost, tech: r.tech || null }));
const BUILD_COST = Object.fromEntries(Object.entries(BUILD).map(([k, b]) => [k, { cost: b.cost, o: b.o, tech: NEEDS_TECH[k] || null }]));

function welcome(room, i) {
  const p = room.players[i], g = room.game, c = g.colonies[i];
  const tiles = [];
  for (let k = 0; k < W * H; k++) if (g.obj[k] || g.zone[k] >= 0 || g.roof[k] >= 0 || g.wire[k]) tiles.push(...tile(g, i, k));
  const items = [];
  for (const k of g.items.keys()) items.push(...itemOf(g, k));
  send(p.ws, { t: 'start', W, H, me: i, code: room.code, spawn: c.spawn, names: g.colonies.map((k) => k.name), terrain: Array.from(g.terrain).join(''), tiles, items, techs: TECH_LIST, recipes: RECIPE_LIST, builds: BUILD_COST });
  if (room.over) send(p.ws, { t: 'over', results: results(g) });
}

function start(room) {
  room.game = new Game(room.players.map((p) => p.name), randomBytes(4).readUInt32LE());
  // для тестов можно начать с другого времени суток
  if (process.env.START_TIME) room.game.time = Number(process.env.START_TIME);
  // для тестов: пожар у первой колонии
  if (process.env.TEST_FIRE) {
    const c = room.game.colonies[0];
    room.game.igniteAround(c.spawn.x - 7, c.spawn.y - 5, 2, 1);
  }
  // для тестов: сразу набег на первую колонию
  if (process.env.TEST_RAID) {
    const c = room.game.colonies[0];
    for (const p of c.colonists) p.weapon = ['rifle', 'laser', 'sword'][p.id % 3];
    EVENTS.robots(room.game, c); EVENTS.raid(room.game, c);
  }
  room.players.forEach((_, i) => welcome(room, i));
}

// чужие ловушки и мины не видны
// клетка: объект, хозяин, чей склад, чья крыша, провод (скрытый провод видит только хозяин)
function tile(g, i, k) {
  const hidden = (g.obj[k] === O.TRAP || g.obj[k] === O.MINE) && g.owner[k] !== i;
  const wire = g.wire[k] === 2 && g.wireOwner[k] !== i ? 0 : g.wire[k];
  return [k, hidden ? 0 : g.obj[k], hidden ? -1 : g.owner[k], g.zone[k], g.roof[k], wire];
}
// вещь: тип, количество, флаги (1 запрещено, 2 срочно)
function itemOf(g, k) {
  const it = g.items.get(k);
  return it ? [k, ITEM_R.indexOf(it.r), it.n, (it.forbid ? 1 : 0) | (it.urgent ? 2 : 0)] : [k, 0, 0, 0];
}

const r1 = (v) => Math.round(v * 10) / 10;

// чем занят человек: по этому клиент рисует анимацию
function act(p) {
  if (p.downed) return 'down';
  if (p.path.length) return 'walk';
  if (p.job && p.job.at >= 0) return p.job.type;
  if (p.job) return p.job.type;
  if (p.shotAt && p.shotAt > p.lastTick - 0.4) return 'shoot';
  return 'idle';
}
const unit = (g, p, c) => ({ id: p.id, name: p.name, x: r1(p.x), y: r1(p.y), c, downed: p.downed, bot: p.bot || '', a: act(p), f: p.face || 1, w: p.weapon, d: p.drafted ? 1 : 0, k: p.carry ? ITEM_R.indexOf(p.carry.r) : 0 });

function snapshot(room, i) {
  const g = room.game, c = g.colonies[i];
  const tiles = [];
  for (const k of g.changed) tiles.push(...tile(g, i, k));
  const items = [];
  for (const k of g.itemsChanged) items.push(...itemOf(g, k));
  // свет: все запитанные лампы; свои приборы без тока
  const lit = [], nopower = [];
  for (const k of g.colonies) for (const o of [O.LAMP]) for (const j of k.places.get(o) || []) if (g.powered[j]) lit.push(j);
  for (const k of g.colonies) for (const j of k.places.get(O.CAMPFIRE) || []) if ((g.fuel.get(j) || 0) > 0) lit.push(j);
  for (const [o, set] of c.places) if (needsPower(o)) for (const j of set) if (!g.powered[j]) nopower.push(j);
  const progress = (j) => {
    const need = j.type === 'build' ? BUILD[j.kind].work : j.type === 'gather' || j.type === 'harvest' ? 3 : j.type === 'remove' ? 2 : 6;
    return Math.round(Math.min(1, j.done / need) * 20) / 20;
  };
  // доля принесённых материалов
  const supplied = (j) => {
    if (j.type !== 'build') return 1;
    const cost = Object.entries(BUILD[j.kind].cost);
    if (!cost.length) return 1;
    return Math.round((cost.reduce((s, [r, n]) => s + Math.min(n, j.got?.[r] || 0), 0) / cost.reduce((s, [, n]) => s + n, 0)) * 20) / 20;
  };
  return {
    t: 's', time: r1(g.time), day: 1 + (Math.floor(g.time / DAY) % 10), season: SEASONS[g.season], night: g.night, hour: g.hour, temp: g.temp, weather: WEATHER[g.weather], sky: g.weather, tiles, items, lit, nopower,
    power: { prod: r1(c.power.prod), use: r1(c.power.use), stored: Math.round(c.power.stored), cap: c.power.cap },
    stock: c.stock, prosthetics: c.prosthetics,
    fires: [...g.fires].flatMap(([k, f]) => [k, Math.round(f.heat * 10)]),
    mine: c.colonists.filter((p) => !p.dead).map((p) => ({
      ...unit(g, p, i),
      drafted: p.drafted, weapon: WEAPONS[p.weapon].name, sick: p.sick > 0, injuries: p.injuries.map((w) => [w.part, w.lost ? -1 : w.prosthetic ? -2 : Math.ceil(w.left), w.tended ? 1 : 0]), sickTended: !!p.sickTended,
      temp: p.temp ?? null, cold: p.cold || 0, hot: p.hot || 0, wear: Object.values(p.wear || {}).map((k) => CLOTHES[k].name),
      state: p.state, past: p.past, trait: p.trait, skills: p.skills, prio: p.prio,
      food: p.food | 0, rest: p.rest | 0, fun: p.fun | 0, comfort: p.comfort | 0, mood: p.mood | 0, hp: p.hp | 0,
    })),
    others: g.colonies.filter((k) => k !== c).flatMap((k) => k.colonists.filter((p) => !p.dead).map((p) => unit(g, p, k.id))),
    foes: g.foes.map((f) => ({ id: f.id, kind: f.kind, name: FOES[f.kind].name, x: r1(f.x), y: r1(f.y), hp: Math.round((f.hp / FOES[f.kind].hp) * 100), t: f.target, f: f.face || 1 })),
    shots: room.shots.map((s) => [r1(s[0]), r1(s[1]), r1(s[2]), r1(s[3]), s[4]]),
    fx: room.fx,
    wars: g.colonies.filter((k) => k !== c).map((k) => {
      const w = g.wars.get(warKey(i, k.id));
      return { id: k.id, in: w ? Math.max(0, Math.ceil(w.at - g.time)) : -1, ally: allied(g, i, k.id), asks: c.proposals.has(k.id), sent: k.proposals.has(i) };
    }),
    tech: { done: [...c.tech.done], current: c.tech.current, points: Object.fromEntries(Object.entries(c.tech.points).map(([k, v]) => [k, Math.floor(v)])) },
    factions: g.factions.map((f) => ({
      id: f.id, name: f.name, kind: f.kind, rel: f.rel[i], x: f.at.x, y: f.at.y, help: Math.max(0, Math.ceil(f.help[i] - g.time)),
      offers: canTrade(f, f.rel[i]) ? FACTION_KINDS[f.kind].offers.map((o) => o.text) : [],
    })),
    artifact: g.artifact ? { x: r1(g.artifact.x), y: r1(g.artifact.y), colony: g.artifact.colony } : { in: Math.max(0, Math.ceil(ARTIFACT_AT - g.time)) },
    crafts: c.crafts.map((k) => ({ id: k.id, kind: k.kind, p: Math.round(Math.min(1, k.done / RECIPES[k.kind].work) * 100) })),
    weapons: c.weapons.map((k) => WEAPONS[k].name), clothes: c.clothes.map((k) => CLOTHES[k].name),
    offers: c.caravan > g.time ? OFFERS.map((o) => o.text) : [], caravan: Math.max(0, Math.ceil(c.caravan - g.time)),
    animals: g.animals.map((a) => ({ id: a.id, x: r1(a.x), y: r1(a.y), m: a.hunter === i ? 1 : 0 })),
    jobs: [...c.jobs].map(([k, j]) => [k, j.type, j.kind || '', progress(j), supplied(j)]),
    log: c.log.slice(-6),
    paused: room.pause ? Math.ceil(room.pause.left) : 0,
    votes: room.votes.size,
  };
}

// общий цикл всех комнат
setInterval(() => {
  for (const [code, room] of rooms) {
    if (room.players.every((p) => !p.ws)) {
      room.idle = (room.idle || 0) + DT;
      if (room.idle > (room.game ? 600 : 60)) rooms.delete(code);
      continue;
    }
    room.idle = 0;
    const g = room.game;
    if (!g || room.over) continue;
    room.n++;
    if (room.pause) {
      room.pause.left -= DT;
      if (room.pause.left <= 0) room.pause = null;
    } else {
      try {
        g.tick();
      } catch (e) {
        // ошибка в одной комнате не должна ронять остальные
        console.error('Ошибка в комнате', code, e);
        room.over = true;
        room.players.forEach((p) => send(p.ws, { t: 'err', text: 'Ошибка на сервере, партия остановлена' }));
      }
      room.shots.push(...g.shots);
      room.fx.push(...g.fx.map((e) => e.map((v) => (typeof v === 'number' ? r1(v) : v))));
      g.shots = [];
      g.fx = [];
    }
    if (g.time >= MATCH_TIME) room.over = true;
    if (room.n % 2 === 0) {
      room.players.forEach((p, i) => p.ws && p.ws.bufferedAmount < 500000 && send(p.ws, snapshot(room, i)));
      g.changed.clear();
      g.itemsChanged.clear();
      room.shots = [];
      room.fx = [];
    }
    if (room.over) {
      record(room);
      const res = results(g);
      room.players.forEach((p) => send(p.ws, { t: 'over', results: res }));
    }
  }
}, DT * 1000);

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024, perMessageDeflate: { threshold: 2048 } });
const clean = (s) => String(s || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16) || 'Игрок';

wss.on('connection', (ws) => {
  let room = null, me = -1, budget = 40, last = Date.now();
  const join = (r, i) => {
    room = r; me = i;
    const p = r.players[i];
    p.ws?.close();
    p.ws = ws;
    send(ws, { t: 'token', code: r.code, token: p.token });
    if (r.game) welcome(r, i); else lobby(r);
  };
  ws.on('message', (data) => {
    budget = Math.min(40, budget + (Date.now() - last) / 50);
    last = Date.now();
    if (budget < 1) return;
    budget--;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'create' && !room) {
      if (rooms.size >= 4) return send(ws, { t: 'err', text: 'Сервер занят, попробуйте позже' });
      let code;
      do code = randomBytes(3).toString('hex').slice(0, 4).toUpperCase(); while (rooms.has(code));
      const r = { code, players: [{ name: clean(m.name), token: randomBytes(12).toString('hex') }], votes: new Set(), used: {}, shots: [], fx: [], n: 0 };
      rooms.set(code, r);
      join(r, 0);
    } else if (m.t === 'join' && !room) {
      const r = rooms.get(String(m.code || '').toUpperCase());
      if (!r) return send(ws, { t: 'err', text: 'Комната не найдена' });
      let i = m.token ? r.players.findIndex((p) => p.token === m.token) : -1;
      if (i < 0) {
        if (r.game) return send(ws, { t: 'err', text: 'Партия уже идёт' });
        if (r.players.length >= 8) return send(ws, { t: 'err', text: 'Комната заполнена' });
        i = r.players.push({ name: clean(m.name), token: randomBytes(12).toString('hex') }) - 1;
      }
      join(r, i);
    } else if (!room) return;
    else if (m.t === 'leave' && !room.game) {
      room.players.splice(me, 1);
      if (!room.players.length) rooms.delete(room.code);
      else lobby(room);
      room = null; me = -1;
      return;
    }
    else if (m.t === 'chat') {
      const text = String(m.text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 140);
      if (!text) return;
      for (const p of room.players) send(p.ws, { t: 'chat', from: me, name: room.players[me].name, text });
    }
    else if (m.t === 'start' && !room.game && me === host(room)) start(room);
    else if (m.t === 'pause' && room.game) {
      if (room.pause) return;
      if ((room.used[me] || 0) >= 2) return send(ws, { t: 'err', text: 'Ваши две паузы уже использованы' });
      room.votes.add(me);
      const online = room.players.filter((p) => p.ws).length;
      if (room.votes.size > online / 2) {
        for (const v of room.votes) room.used[v] = (room.used[v] || 0) + 1;
        room.votes.clear();
        room.pause = { left: 60 };
      }
    } else if (room.game && !room.pause && !room.over) {
      let err;
      try { err = room.game.command(me, m); } catch (e) { console.error('Ошибка команды', m.t, e); }
      if (err) send(ws, { t: 'err', text: err });
    }
  });
  ws.on('close', () => {
    if (!room) return;
    const p = room.players[me];
    if (p?.ws !== ws) return;
    p.ws = null;
    room.votes.delete(me);
    if (!room.game) lobby(room);
  });
  ws.on('error', () => {});
});

server.listen(PORT, () => console.log(`PiskiWorld: http://localhost:${PORT}`));
