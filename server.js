import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { Game, DT, DAY, MATCH, SEASONS, WEATHER } from './game/sim.js';
import { W, H, O } from './game/world.js';
import { WEAPONS, FOES, warKey } from './game/combat.js';
import { OFFERS } from './game/events.js';
import { TECH, FACTION_KINDS, canTrade, allied, results, ARTIFACT_AT, ARTIFACT_WIN } from './game/diplo.js';
const TECH_LIST = Object.entries(TECH).map(([id, t]) => ({ id, name: t.name, cost: t.cost, need: t.need, text: t.text }));

const PORT = process.env.PORT || 3000;
// для тестов партию можно укоротить
const MATCH_TIME = Number(process.env.MATCH_SECONDS) || MATCH;
const FILES = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/menu.js': ['menu.js', 'text/javascript'], '/sprites.js': ['sprites.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
const rooms = new Map();

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/busy') {
    const busy = [...rooms.values()].some((r) => r.game && !r.over && r.players.some((p) => p.ws));
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ busy }));
  }
  if (url === '/api/rooms') {
    const list = [...rooms.values()].filter((r) => !r.over && r.players.some((p) => p.ws)).map((r) => ({
      code: r.code, host: r.players[Math.max(0, host(r))].name, n: r.players.length, started: !!r.game,
    }));
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify(list));
  }
  if (url === '/music.mp3') {
    try {
      const body = await readFile(new URL('public/music.mp3', import.meta.url));
      res.writeHead(200, { 'content-type': 'audio/mpeg', 'cache-control': 'max-age=86400' });
      return res.end(body);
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

function welcome(room, i) {
  const p = room.players[i], g = room.game, c = g.colonies[i];
  const tiles = [];
  for (let k = 0; k < W * H; k++) if (c.explored[k]) tiles.push(...tile(g, i, k));
  send(p.ws, { t: 'start', W, H, me: i, code: room.code, spawn: c.spawn, names: g.colonies.map((k) => k.name), tiles, techs: TECH_LIST, win: ARTIFACT_WIN });
  c.fresh = [];
  if (room.over) send(p.ws, { t: 'over', results: results(g) });
}

function start(room) {
  room.game = new Game(room.players.map((p) => p.name), randomBytes(4).readUInt32LE());
  room.players.forEach((_, i) => welcome(room, i));
}

// чужие ловушки и мины не видны
function tile(g, i, k) {
  const hidden = (g.obj[k] === O.TRAP || g.obj[k] === O.MINE) && g.owner[k] !== i;
  return hidden ? [k, g.terrain[k], 0, -1] : [k, g.terrain[k], g.obj[k], g.owner[k]];
}

const r1 = (v) => Math.round(v * 10) / 10;

function snapshot(room, i) {
  const g = room.game, c = g.colonies[i];
  const tiles = [];
  for (const k of c.fresh) tiles.push(...tile(g, i, k));
  c.fresh = [];
  for (const k of g.changed) if (c.visible[k]) tiles.push(...tile(g, i, k));
  const seen = (e) => c.visible[Math.round(e.y) * W + Math.round(e.x)];
  const vis = [];
  // видимые области, которые могли измениться, пока их не видели
  if (room.n % 10 === i % 10) for (let k = 0; k < W * H; k++) if (c.visible[k]) { const t = tile(g, i, k); vis.push(k, t[2], t[3]); }
  return {
    t: 's', time: r1(g.time), day: 1 + (Math.floor(g.time / DAY) % 10), season: SEASONS[g.season], night: g.night, hour: g.hour, temp: g.temp, weather: WEATHER[g.weather], sky: g.weather, tiles, vis,
    stock: c.stock,
    mine: c.colonists.filter((p) => !p.dead).map((p) => ({
      bot: p.bot || '', drafted: p.drafted, downed: p.downed, weapon: WEAPONS[p.weapon].name, sick: p.sick > 0, injuries: p.injuries.map((w) => [w.part, Math.ceil(w.left)]),
      id: p.id, name: p.name, x: r1(p.x), y: r1(p.y), state: p.state, past: p.past, trait: p.trait, skills: p.skills, prio: p.prio,
      food: p.food | 0, rest: p.rest | 0, fun: p.fun | 0, comfort: p.comfort | 0, mood: p.mood | 0, hp: p.hp | 0,
    })),
    others: g.colonies.filter((k) => k !== c).flatMap((k) => k.colonists.filter((p) => !p.dead && seen(p)).map((p) => ({ id: p.id, name: p.name, x: r1(p.x), y: r1(p.y), c: k.id, downed: p.downed, bot: p.bot || '' }))),
    foes: g.foes.filter(seen).map((f) => ({ id: f.id, kind: f.kind, name: FOES[f.kind].name, x: r1(f.x), y: r1(f.y), hp: Math.round((f.hp / FOES[f.kind].hp) * 100) })),
    shots: room.shots.filter(([x1, y1, x2, y2]) => seen({ x: x1, y: y1 }) || seen({ x: x2, y: y2 })).map((s) => s.map(r1)),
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
    held: g.held.map(Math.floor),
    crafts: c.crafts.map((k) => WEAPONS[k.kind].name), weapons: c.weapons.map((k) => WEAPONS[k].name),
    offers: c.caravan > g.time ? OFFERS.map((o) => o.text) : [], caravan: Math.max(0, Math.ceil(c.caravan - g.time)),
    animals: g.animals.filter(seen).map((a) => ({ id: a.id, x: r1(a.x), y: r1(a.y), m: a.hunter === i ? 1 : 0 })),
    jobs: [...c.jobs].map(([k, j]) => [k, j.type, j.kind || '']),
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
      g.shots = [];
    }
    if (g.time >= MATCH_TIME || g.winner != null) room.over = true;
    if (room.n % 2 === 0) {
      room.players.forEach((p, i) => p.ws && p.ws.bufferedAmount < 500000 && send(p.ws, snapshot(room, i)));
      g.changed.clear();
      room.shots = [];
    }
    if (room.over) {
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
      const r = { code, players: [{ name: clean(m.name), token: randomBytes(12).toString('hex') }], votes: new Set(), used: {}, shots: [], n: 0 };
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
