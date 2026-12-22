import { S, COLORS, ICON, ORDER_ICON, OBJ, person, drone } from './sprites.js';
import { Renderer, effect, shot, EXTRA, ITEM_R } from './render.js';
import { play, playFx, playShot, setCamera, setWorld, setVolume, getVolume, gameMusic, toggleMusic, musicEnabled } from './sound.js';
import { stopMenuMusic } from './menu.js';

const VERSION = { n: 9, note: 'комнаты, температура и одежда' };
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

// ---------- справочники ----------
const BNAME = {
  wall: 'Деревянная стена', swall: 'Каменная стена', door: 'Дверь', floor: 'Деревянный пол', tile: 'Каменная плитка', mfloor: 'Металлический настил',
  bed: 'Кровать', table: 'Обеденный стол', torch: 'Факел', grave: 'Могила', stove: 'Плита на дровах', estove: 'Электроплита', farm: 'Грядки',
  game: 'Игровой стол', horseshoe: 'Подкова', tv: 'Телевизор', workshop: 'Верстак', forge1: 'Кузня I', forge2: 'Кузня II', forge3: 'Кузня III',
  recycler: 'Станок переработки', bench: 'Стол исследований', sandbag: 'Баррикада', trap: 'Ловушка', mine_: 'Мина', turret: 'Турель', cannon: 'Пушка',
  solar: 'Солнечная панель', wind: 'Ветряк', gen: 'Дровяной генератор', battery: 'Аккумулятор', lamp: 'Лампа', wire: 'Провод', hwire: 'Скрытый провод', wwire: 'Подводный провод',
  campfire: 'Костёр', heater: 'Обогреватель', tailor: 'Швейный стол',
  cancel: 'Отменить', mark: 'Добыть', remove: 'Снести', hunt: 'Охота', haul: 'Перенести', forbid: 'Запретить', allow: 'Разрешить',
  zone: 'Склад', unzone: 'Убрать склад', roof: 'Крыша', unroof: 'Убрать крышу',
};
const DESC = {
  stove: 'тратит дерево', estove: 'нужен ток', solar: 'ток днём', wind: 'ток всегда, в грозу больше', gen: 'ток, сжигает дерево', battery: 'запасает ток',
  lamp: 'свет ночью, нужен ток', hwire: 'можно класть под постройки', wwire: 'только по воде', turret: 'нужен ток', tv: 'нужен ток', forge3: 'нужен ток',
  campfire: 'греет комнату, жжёт дерево', heater: 'греет комнату, нужен ток', tailor: 'куртки и парки из ткани',
  mark: 'рубить, копать, собирать ягоды', haul: 'отнести на склад в первую очередь', grave: 'для погибших',
};
const ARCH = {
  'Приказы': ['cancel', 'mark', 'remove', 'hunt', 'haul', 'forbid', 'allow'],
  'Защита': ['sandbag', 'trap', 'mine_', 'turret', 'cannon'],
  'Электричество': ['solar', 'wind', 'gen', 'battery', 'lamp', 'heater', 'wire', 'hwire', 'wwire'],
  'Области': ['zone', 'unzone', 'farm', 'roof', 'unroof'],
  'Постройка': ['wall', 'swall', 'door'],
  'Покрытия': ['floor', 'tile', 'mfloor'],
  'Развлечения': ['game', 'horseshoe', 'tv'],
  'Производство': ['workshop', 'tailor', 'forge1', 'forge2', 'forge3', 'recycler', 'bench', 'stove', 'estove'],
  'Разное': ['bed', 'table', 'torch', 'campfire', 'grave'],
};
const ORDERS = new Set(['cancel', 'mark', 'remove', 'hunt', 'haul', 'forbid', 'allow', 'zone', 'unzone', 'roof', 'unroof']);
const OUTLINE = new Set(['wall', 'swall']);
const LINE = new Set(['wire', 'hwire', 'wwire']);
const ELECTRIC = new Set([23, 35, 37, 38, 39, 40, 41, 42, 43, 50]);
const WORKS = { doctor: 'Лечение', build: 'Стройка', chop: 'Рубка', mine: 'Копка', farm: 'Урожай', cook: 'Готовка', hunt: 'Охота', craft: 'Ремесло', research: 'Наука', haul: 'Переноска' };
const SKILLS = { ...WORKS, fight: 'Бой' };
delete SKILLS.haul;
const RES = [['wood', 'Дерево'], ['stone', 'Камень'], ['metal', 'Металл'], ['parts', 'Компоненты'], ['scrap', 'Металлолом'], ['cloth', 'Ткань'], ['raw', 'Сырая еда'], ['meal', 'Блюда'], ['coins', 'Монеты']];
const RES_NAMES = Object.fromEntries(RES.map(([k, v]) => [k, v.toLowerCase()]));
const COST_NAME = { wood: 'дерева', stone: 'камня', metal: 'металла', parts: 'комп.', scrap: 'лома', cloth: 'ткани', raw: 'еды', meal: 'блюд', coins: 'монет' };
const costText = (cost) => Object.entries(cost || {}).map(([r, n]) => `${n} ${COST_NAME[r]}`).join(', ') || 'бесплатно';

// значки для приказов, областей и проводов
function icon(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  draw((x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); });
  return c;
}
const cross = (px) => { for (let i = 0; i < 8; i++) { px(7 + i, 7 + i, 2, 1, '#e0524d'); px(14 - i, 7 + i, 2, 1, '#e0524d'); } };
const crate = (px) => { px(2, 4, 12, 10, '#a97746'); px(2, 4, 12, 2, '#c9955a'); px(2, 9, 12, 1, '#7a5432'); px(7, 4, 2, 10, '#7a5432'); };
const roofIc = (px) => { for (let i = 0; i < 7; i++) px(1 + i, 8 - i, 14 - i * 2, 1, '#9a6b3f'); px(3, 9, 10, 5, '#6b4a2b'); };
const EXTRA_ICON = {
  remove: icon((px) => { px(2, 6, 9, 7, '#9a6b3f'); px(2, 6, 9, 2, '#b98a57'); cross(px); }),
  haul: icon((px) => { crate(px); px(9, 0, 6, 2, '#57b560'); px(13, 0, 2, 6, '#57b560'); }),
  forbid: icon((px) => { for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; px(8 + Math.cos(t) * 6, 8 + Math.sin(t) * 6, 1.5, 1.5, '#e0524d'); } for (let i = 0; i < 9; i++) px(4 + i, 4 + i, 2, 2, '#e0524d'); }),
  allow: icon((px) => { for (let i = 0; i < 4; i++) px(2 + i, 8 + i, 2, 2, '#57b560'); for (let i = 0; i < 8; i++) px(5 + i, 11 - i, 2, 2, '#57b560'); }),
  zone: icon(crate),
  unzone: icon((px) => { crate(px); cross(px); }),
  roof: icon(roofIc),
  unroof: icon((px) => { roofIc(px); cross(px); }),
  farm: OBJ[16],
  wire: icon((px) => { px(0, 7, 16, 2, '#3a2f28'); px(6, 5, 4, 6, '#9aa3ad'); }),
  hwire: icon((px) => { px(0, 7, 16, 2, '#ffd86099'); px(6, 5, 4, 6, '#9aa3ad'); }),
  wwire: icon((px) => { px(0, 0, 16, 16, '#33679e'); px(0, 7, 16, 2, '#3a2f28'); }),
};
const thumbs = new Map();
function thumb(kind) {
  if (thumbs.has(kind)) return thumbs.get(kind);
  let img = EXTRA_ICON[kind] || ORDER_ICON[kind];
  if (!img && builds[kind]?.o) img = EXTRA[builds[kind].o] || OBJ[builds[kind].o];
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (img) { const k = Math.min(32 / img.width, 32 / img.height); g.drawImage(img, (32 - img.width * k) / 2, 32 - img.height * k, img.width * k, img.height * k); }
  const url = c.toDataURL();
  thumbs.set(kind, url);
  return url;
}

// ---------- состояние ----------
let ws, me = 0, st = null, W = 0, H = 0, names = [];
let techs = [], recipes = [], builds = {};
const world = { obj: null, owner: null, zone: null, roof: null, wire: null, items: new Map() };
let tool = null, cat = 'Приказы', tab = null, sel = null, group = new Set(), cardTab = 'Персона', drag = null, pan = null, hover = null;
const cam = { x: 80, y: 80, z: 2, tz: 2 };
const keys = new Set();
const cv = $('view');
const renderer = new Renderer(cv);
renderer.onThunder = () => play('thunder');
const mini = $('mini'), mg = mini.getContext('2d');

const send = (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m));
let toastT;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  play('error');
  clearTimeout(toastT);
  toastT = setTimeout(() => ($('toast').hidden = true), 2500);
}
const saved = () => { try { return JSON.parse(sessionStorage.getItem('piski') || 'null'); } catch { return null; } };

function connect(first) {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => {
    const s = saved();
    if (first) send(first);
    else if (s) send({ t: 'join', code: s.code, token: s.token });
  };
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = () => {
    if (!saved()) return;
    toast('Связь потеряна, переподключаюсь');
    setTimeout(() => connect(), 1500);
  };
}

function applyTiles(t) {
  for (let i = 0; i < t.length; i += 6) {
    const k = t[i];
    world.obj[k] = t[i + 1]; world.owner[k] = t[i + 2]; world.zone[k] = t[i + 3]; world.roof[k] = t[i + 4]; world.wire[k] = t[i + 5];
  }
}
function applyItems(t) {
  for (let i = 0; i < t.length; i += 4) {
    if (t[i + 1]) world.items.set(t[i], { r: t[i + 1], n: t[i + 2], f: t[i + 3] });
    else world.items.delete(t[i]);
  }
}

let lastLog = 0, lastAlarm = '';
function handle(m) {
  if (m.t === 'token') {
    try { sessionStorage.setItem('piski', JSON.stringify(m)); } catch { /* без сохранения */ }
  } else if (m.t === 'err') {
    toast(m.text);
    if (m.text === 'Комната не найдена') { sessionStorage.removeItem('piski'); if (world.obj) location.reload(); }
  } else if (m.t === 'lobby') {
    $('lobby').hidden = false;
    $('home').hidden = true;
    $('roomcode').textContent = m.code;
    const slots = [];
    for (let i = 0; i < 8; i++) {
      const p = m.players[i];
      if (!p) { slots.push(el('div', 'свободно', 'slot empty')); continue; }
      const slot = el('div', null, 'slot'), face = el('canvas');
      face.width = 16; face.height = 20;
      face.getContext('2d').drawImage(person(i, i * 7 + 3), 0, 0);
      const name = el('b', p.name);
      name.style.color = COLORS[i];
      slot.style.borderColor = COLORS[i];
      slot.append(face, name, el('small', i === m.host ? 'хозяин' : p.on ? (i === m.me ? 'это вы' : 'в комнате') : 'не в сети'));
      slots.push(slot);
    }
    $('players').replaceChildren(...slots);
    $('start').hidden = m.me !== m.host;
    $('wait').hidden = m.me === m.host;
  } else if (m.t === 'start') {
    ({ W, H, me, names, techs, recipes, builds } = m);
    const terrain = Int8Array.from(m.terrain, (ch) => +ch);
    world.obj = new Uint8Array(W * H); world.owner = new Int8Array(W * H).fill(-1);
    world.zone = new Int8Array(W * H).fill(-1); world.roof = new Int8Array(W * H).fill(-1); world.wire = new Uint8Array(W * H);
    world.terrain = terrain;
    world.items.clear();
    applyTiles(m.tiles);
    applyItems(m.items);
    renderer.setTerrain(terrain, W, H);
    miniBase = null;
    cam.x = m.spawn.x; cam.y = m.spawn.y;
    $('menu').hidden = true;
    $('game').hidden = false;
    stopMenuMusic();
    gameMusic();
    resize();
    openCat(cat);
  } else if (m.t === 's') {
    const first = !st;
    st = m;
    applyTiles(m.tiles);
    applyItems(m.items);
    world.fires = new Map();
    for (let i = 0; i < m.fires.length; i += 2) world.fires.set(m.fires[i], m.fires[i + 1] / 10);
    const now = performance.now();
    for (const s of m.shots) { shot(s, now); playShot(s); }
    for (const e of m.fx) {
      effect(e);
      playFx(e);
      if (e[0] === 'boom') renderer.boom(e[1], e[2], cam);
    }
    // треск огня, если рядом с камерой костры и факелы
    let fires = 0;
    for (let y = Math.max(0, Math.round(cam.y) - 8); y <= Math.min(H - 1, Math.round(cam.y) + 8); y++) for (let x = Math.max(0, Math.round(cam.x) - 12); x <= Math.min(W - 1, Math.round(cam.x) + 12); x++) {
      const o = world.obj[y * W + x];
      if (o === 28 || o === 18) fires++;
      if (world.fires.has(y * W + x)) fires += 2;
    }
    setWorld(m.sky, m.night, fires);
    for (const l of m.log) {
      if (l.n <= lastLog) continue;
      lastLog = l.n;
      $('log').append(el('div', l.text));
      if (!first) play(l.text.startsWith('Исследовано') ? 'research' : 'ding');
    }
    while ($('log').children.length > 7) $('log').firstChild.remove();
    hud();
  } else if (m.t === 'over') {
    showResults(m.results);
  } else if (m.t === 'chat') {
    const d = el('div');
    const who = el('b', `${m.name}: `);
    who.style.color = COLORS[m.from];
    d.append(who, document.createTextNode(m.text));
    $('log').append(d);
    while ($('log').children.length > 8) $('log').firstChild.remove();
    play('chat');
  }
}

// ---------- нижние вкладки и «Постройки» ----------
const TABS = ['Постройки', 'Производство', 'Наука', 'Работа', 'Фракции'];
for (const name of TABS) {
  const b = el('button', name);
  b.onclick = () => openTab(name);
  $('tabs').append(b);
}
function openTab(name) {
  tab = tab === name ? null : name;
  play('click');
  for (const b of $('tabs').children) b.classList.toggle('on', b.textContent === tab);
  $('panel').hidden = !tab;
  $('arch').hidden = tab !== 'Постройки';
  $('work').hidden = tab !== 'Работа';
  $('list').hidden = !['Производство', 'Наука', 'Фракции'].includes(tab);
  listKey = '';
  workFor = '';
  if (tab !== 'Постройки') setTool(null);
  else openCat(cat);
  if (st) hud();
}
function openCat(name) {
  cat = name;
  $('cats').replaceChildren(...Object.keys(ARCH).map((c) => {
    const b = el('button', c);
    b.classList.toggle('on', c === cat);
    b.onclick = () => { play('click'); openCat(c); };
    return b;
  }));
  $('tools').replaceChildren(...ARCH[cat].map((kind) => {
    const b = el('button', null, 'tool');
    b.dataset.t = kind;
    const img = el('img');
    img.src = thumb(kind);
    img.alt = '';
    const b2 = builds[kind];
    const lock = b2?.tech && st && !st.tech.done.includes(b2.tech);
    b.append(img, el('span', BNAME[kind]), el('small', lock ? `нужно: ${techName(b2.tech)}` : ORDERS.has(kind) ? '' : costText(b2?.cost)));
    if (lock) b.classList.add('locked');
    b.title = [BNAME[kind], DESC[kind]].filter(Boolean).join(': ');
    b.onclick = () => { play('click'); setTool(tool === kind ? null : kind); };
    return b;
  }));
  if (cat === 'Электричество') $('tools').append(el('div', '', 'powerline'));
  setTool(tool && ARCH[cat].includes(tool) ? tool : null);
}
function setTool(t) {
  tool = t;
  for (const b of $('tools').querySelectorAll('.tool')) b.classList.toggle('on', b.dataset.t === t);
  cv.style.cursor = t ? 'crosshair' : 'default';
}

// ---------- верхняя панель, портреты, тревоги ----------
const ICONS = Object.fromEntries(RES.map(([k]) => [k, ICON[k].toDataURL()]));
const color = (v) => (v < 25 ? '#e0524d' : v < 50 ? '#e0b23c' : '#57b560');
const ORD = ['', 'Первый', 'Второй', 'Третий', 'Четвёртый', 'Пятый', 'Шестой', 'Седьмой', 'Восьмой', 'Девятый', 'Десятый'];
const SEASON_OF = { 'Весна': 'весны', 'Лето': 'лета', 'Осень': 'осени', 'Зима': 'зимы' };
const techName = (id) => techs.find((t) => t.id === id)?.name ?? id;
const faces = new Map();

function hud() {
  const t = Math.floor(st.time);
  const left = Math.max(0, 3600 - t);
  $('clock').textContent = [`Снаружи ${st.temp > 0 ? '+' : ''}${st.temp}°`, st.weather, `${st.hour}ч`, `${ORD[st.day]} день ${SEASON_OF[st.season]}`, `До конца партии ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`].join('\n');
  if (!$('stock').children.length) $('stock').replaceChildren(...RES.map(([k, label]) => {
    const row = el('div', null, 'res'), img = el('img');
    img.src = ICONS[k]; img.alt = '';
    row.title = label;
    row.append(img, el('span'));
    return row;
  }));
  RES.forEach(([k], n) => ($('stock').children[n].lastChild.textContent = st.stock[k]));
  $('pause').classList.toggle('on', !!st.paused);
  $('pause').lastChild.textContent = st.paused ? `${st.paused} с` : st.votes ? `голосов: ${st.votes}` : '';
  for (const [id, b] of faces) if (!st.mine.some((p) => p.id === id)) { b.remove(); faces.delete(id); }
  for (const p of st.mine) {
    let b = faces.get(p.id);
    if (!b) {
      b = el('button', null, 'who');
      const face = el('canvas'), track = el('i');
      face.width = 16; face.height = 20;
      face.getContext('2d').drawImage(p.bot === 'drone' ? drone(me) : person(me, p.id), 0, 0);
      track.append(el('b'));
      b.append(face, el('span', p.name), track);
      b.onclick = (e) => {
        play('click');
        if (e.shiftKey) { group.add(p.id); return; }
        group = new Set([p.id]); sel = p.id;
        const q = st.mine.find((k) => k.id === p.id);
        if (e.detail > 1) { cam.x = q.x; cam.y = q.y; }
        if (tab) openTab(tab);
        card();
      };
      $('people').insertBefore(b, $('draftall'));
      faces.set(p.id, b);
    }
    b.classList.toggle('on', group.has(p.id));
    b.classList.toggle('drafted', p.drafted);
    b.title = `${p.name}: ${p.state}`;
    const fill = b.querySelector('b');
    fill.style.width = `${p.bot ? p.hp : p.mood}%`;
    fill.style.background = color(p.bot ? p.hp : p.mood);
  }
  card();
  workTable();
  lists();
  alerts();
  const pl = $('tools').querySelector('.powerline');
  if (pl) pl.textContent = `Сеть: выработка ${st.power.prod}, расход ${st.power.use}, запас ${st.power.stored} из ${st.power.cap}`;
  drawMini();
}

let alertKey = '';
function alerts() {
  const out = [];
  const add = (text, bad, who) => out.push({ text, bad, who });
  const people = st.mine.filter((p) => p.state !== 'в плену' && !p.bot);
  const art = st.artifact;
  if (art.in > 0 && art.in <= 300) add(`Капсула упадёт через ${Math.floor(art.in / 60)}:${String(art.in % 60).padStart(2, '0')}`, false, { x: W / 2, y: H / 2 });
  if (art.x != null) add(art.colony === me ? 'Клинок предтеч у вас' : art.colony >= 0 ? `Клинок предтеч у ${names[art.colony]}` : 'Клинок предтеч лежит на земле', art.colony >= 0 && art.colony !== me, art);
  for (const w of st.wars) if (w.asks && !w.ally) add(`${names[w.id]} предлагает союз`, false);
  const mineFoes = st.foes.filter((f) => f.t === me);
  if (mineFoes.length) add(`Враги: ${mineFoes.length}`, true, mineFoes[0]);
  for (const w of st.wars) if (w.in > 0) add(`${names[w.id]} нападёт через ${w.in} с`, true);
  else if (w.in === 0) add(`Война: ${names[w.id]}`, true);
  for (const p of people) if (p.downed) add(`${p.name} ранен и лежит`, true, p);
  for (const p of people) if (p.state === 'нервный срыв') add(`${p.name}: нервный срыв`, true, p);
  for (const p of people) if (p.food < 10) add(`${p.name} голодает`, true, p);
  for (const p of people) if (p.cold) add(`${p.name} ${p.cold === 2 ? 'замерзает' : 'мёрзнет'}`, p.cold === 2, p);
  for (const p of people) if (p.injuries.some((w) => w[1] > 0 && !w[2])) add(`${p.name}: кровотечение`, true, p);
  let fire = null;
  for (const i of world.fires.keys()) { const x = i % W, y = Math.floor(i / W); if (Math.hypot(x - st.mine[0]?.x, y - st.mine[0]?.y) < 30 || world.owner[i] === me) { fire = { x, y }; break; } }
  if (fire) add('Пожар', true, fire);
  if (st.stock.meal + st.stock.raw < people.length * 2) add('Мало еды', false);
  let beds = 0, store = 0, corpse = null;
  for (let i = 0; i < W * H; i++) { if (world.obj[i] === 13 && world.owner[i] === me) beds++; if (world.zone[i] === me) store++; }
  for (const [i, it] of world.items) if (ITEM_R[it.r] === 'corpse') { corpse = { x: i % W, y: Math.floor(i / W) }; break; }
  if (!store) add('Нет склада', true);
  if (beds < people.length) add('Нужны кровати', false);
  if (corpse) add('Тела не похоронены', false, corpse);
  if (st.nopower.length) add('Не хватает тока', false, { x: st.nopower[0] % W, y: Math.floor(st.nopower[0] / W) });
  const idle = people.filter((p) => p.state === 'свободен');
  if (idle.length) add(`Без дела: ${idle.length}`, false, idle[0]);
  if (people.some((p) => p.sick)) add('Болезнь', false, people.find((p) => p.sick));
  if (st.offers.length) add(`Караван ещё ${st.caravan} с`, false);
  const key = JSON.stringify(out.map((a) => [a.text, a.bad]));
  if (key === alertKey) return;
  // новая тревога о врагах — сирена
  const red = out.filter((a) => a.bad && /^(Враги|Война|Пожар)/.test(a.text)).map((a) => a.text.replace(/\d+/g, '')).join('|');
  if (red && red !== lastAlarm) play('alarm');
  lastAlarm = red;
  alertKey = key;
  $('alerts').replaceChildren(...out.map((a) => {
    const d = el('div', a.text, a.bad ? 'bad' : '');
    d.onclick = () => {
      play('click');
      if (a.who) { cam.x = a.who.x; cam.y = a.who.y; }
      if (/нападёт|Война|Караван|союз/.test(a.text) && tab !== 'Фракции') openTab('Фракции');
    };
    return d;
  }));
}

// ---------- карточка колониста ----------
let cardKey = '';
function bar(label, v) {
  const row = el('div', null, 'bar'), track = el('i'), fill = el('b');
  fill.style.width = `${v}%`;
  fill.style.background = color(v);
  track.append(fill);
  row.append(el('span', label), track);
  return row;
}
const line = (a, b) => { const d = el('div', null, 'line'); d.append(el('span', a), el('span', b)); return d; };
function card() {
  const p = st?.mine.find((q) => q.id === sel);
  const box = $('card');
  box.hidden = !p || !!tab;
  if (!p) { cardKey = ''; return; }
  if (cardKey !== `${p.id}`) {
    cardKey = `${p.id}`;
    const nav = el('div', null, 'cardtabs'), draft = el('button', null, 'draft');
    for (const name of ['Персона', 'Нужды', 'Здоровье']) {
      const b = el('button', name);
      b.onclick = () => { play('click'); cardTab = name; card(); };
      nav.append(b);
    }
    draft.onclick = () => {
      const q = st.mine.find((x) => x.id === sel);
      if (q) { play('click'); send({ t: 'draft', ids: group.size ? [...group] : [q.id], on: !q.drafted }); }
    };
    box.replaceChildren(el('h3', p.name), nav, el('div', null, 'body'), draft);
    nav.hidden = !!p.bot;
  }
  for (const b of box.querySelectorAll('.cardtabs button')) b.classList.toggle('on', b.textContent === cardTab);
  box.querySelector('.draft').textContent = p.drafted ? 'Отбой' : 'В бой';
  const body = box.querySelector('.body');
  if (p.bot) body.replaceChildren(el('div', p.past), line('Оружие', p.weapon), line('Занятие', p.state), bar('Прочность', p.hp));
  else if (cardTab === 'Персона') {
    body.replaceChildren(el('div', p.past), line('Черта', p.trait), line('Оружие', p.weapon), line('Одежда', p.wear.join(', ') || 'нет'), line('Занятие', p.state),
      ...Object.entries(SKILLS).map(([k, label]) => line(label, p.skills[k])));
  } else if (cardTab === 'Нужды') {
    body.replaceChildren(bar('Сытость', p.food), bar('Бодрость', p.rest), bar('Досуг', p.fun), bar('Комфорт', p.comfort), bar('Настроение', p.mood),
      line('Температура', p.temp == null ? '—' : `${p.temp}°${p.cold === 2 ? ', замерзает' : p.cold ? ', холодно' : p.hot ? ', жарко' : ''}`));
  } else {
    const wounds = p.injuries.map(([part, left, tended]) => line(part[0].toUpperCase() + part.slice(1), left === -1 ? 'потеряна' : left === -2 ? 'протез' : `рана${tended ? ', перевязана' : ', кровоточит'} (${left} с)`));
    if (p.sick) wounds.push(line('Болезнь', p.sickTended ? 'лечится' : 'без лечения'));
    if (p.downed) wounds.push(el('div', 'Без сознания'));
    body.replaceChildren(bar('Здоровье', p.hp), ...(wounds.length ? wounds : [el('div', 'Травм нет')]));
  }
}

// ---------- производство, наука, фракции ----------
let listKey = '';
const GIFT = { wood: '20 дерева', stone: '20 камня', metal: '10 металла', parts: '3 компонента', meal: '6 блюд', coins: '10 монет' };
const REL = (v) => (v >= 60 ? 'союзники' : v >= 0 ? 'нейтральны' : v > -40 ? 'недовольны' : 'враги');
let giveRes = 'wood', giftRes = 'wood';
function entry(label, ...buttons) {
  const row = el('div', null, 'entry');
  row.append(typeof label === 'string' ? el('span', label) : label);
  const box = el('span', null, 'btns');
  for (const [text, onclick, off] of buttons) {
    if (!text) continue;
    const b = el('button', text);
    b.onclick = (e) => { play('click'); onclick?.(e); };
    if (off) b.disabled = true;
    box.append(b);
  }
  row.append(box);
  return row;
}
function select(options, value, onchange) {
  const s = el('select');
  for (const [k, label] of Object.entries(options)) { const o = el('option', label); o.value = k; s.append(o); }
  s.value = value;
  s.onchange = () => onchange(s.value);
  return s;
}
const confirmThen = (fn) => (e) => {
  if (e.target.textContent !== 'Точно?') return void (e.target.textContent = 'Точно?');
  fn();
};
const BENCH_TECH = { 33: 'smith', 34: 'gunsmith', 35: 'laser' };
function lists() {
  if (!['Производство', 'Наука', 'Фракции'].includes(tab)) return;
  const key = JSON.stringify(tab === 'Производство' ? [st.crafts, st.weapons, st.tech.done, st.prosthetics, st.clothes] : tab === 'Наука' ? st.tech : [st.wars, st.offers, st.caravan, st.factions]);
  if (key === listKey) return;
  listKey = key;
  const done = new Set(st.tech.done);
  if (tab === 'Производство') {
    const out = [];
    const benches = [...new Set(recipes.map((r) => r.bench))];
    for (const bench of benches) {
      const list = recipes.filter((r) => r.bench === bench);
      let have = false;
      for (let i = 0; i < W * H; i++) if (world.obj[i] === bench && world.owner[i] === me) { have = true; break; }
      const need = BENCH_TECH[bench] && !done.has(BENCH_TECH[bench]) ? techName(BENCH_TECH[bench]) : null;
      const head = el('div', null, 'sect');
      head.append(el('span', list[0].benchName), el('small', need ? `  нужно исследование «${need}»` : have ? '' : '  не построен'));
      out.push(head);
      for (const r of list) {
        const lock = need || (r.tech && !done.has(r.tech) && techName(r.tech));
        const queued = st.crafts.filter((k) => k.kind === r.id).length;
        out.push(entry(`${r.name}: ${lock ? `нужно «${lock}»` : costText(r.cost)}${queued ? `  (в очереди ${queued})` : ''}`, [lock ? null : '+1', () => send({ t: 'craft', kind: r.id })]));
      }
    }
    out.push(el('div', 'Очередь заданий', 'sect'));
    if (!st.crafts.length) out.push(el('small', 'пусто'));
    for (const k of st.crafts) {
      const r = recipes.find((x) => x.id === k.kind);
      const label = el('span');
      const barEl = el('i', null, 'prog'); const fill = el('b'); fill.style.width = `${k.p}%`; barEl.append(fill);
      label.append(el('span', `${r.name} `), barEl);
      out.push(entry(label, ['Убрать', () => send({ t: 'uncraft', id: k.id })]));
    }
    out.push(el('div', 'Оружие на складе', 'sect'), el('small', st.weapons.join(', ') || 'пусто'));
    out.push(el('div', 'Одежда на складе', 'sect'), el('small', st.clothes.join(', ') || 'пусто'));
    out.push(el('div', 'Протезы', 'sect'), el('small', st.prosthetics ? `готово: ${st.prosthetics}, врач поставит сам` : 'нет'));
    $('list').replaceChildren(...out);
  } else if (tab === 'Наука') {
    $('list').replaceChildren(...techs.map((t) => {
      const got = done.has(t.id), open = t.need.every((n) => done.has(n)), cur = st.tech.current === t.id;
      const pts = st.tech.points[t.id] || 0;
      const label = el('span');
      label.append(el('b', t.name), el('small', ` ${t.text}`));
      const state = got ? 'изучено' : cur || pts ? `${Math.floor((pts / t.cost) * 100)}%` : !open ? `нужно: ${t.need.map(techName).join(', ')}` : `${t.cost} очков`;
      const row = entry(label, [state, null, true], [!got && open && !cur ? 'Изучать' : null, () => send({ t: 'tech', id: t.id })]);
      if (cur) row.classList.add('cur');
      if (got) row.classList.add('done');
      return row;
    }));
  } else {
    const people = st.wars.map((w) => {
      const name = el('b', names[w.id]);
      name.style.color = COLORS[w.id];
      const label = el('span');
      label.append(name, el('small', ` ${w.ally ? 'союз' : w.in < 0 ? 'мир' : w.in ? `война через ${w.in} с` : 'война'}${w.asks ? ', предлагает союз' : ''}`));
      return entry(label,
        [w.ally ? 'Разорвать союз' : w.in >= 0 ? null : w.asks ? 'Принять союз' : w.sent ? 'Союз предложен' : 'Союз', () => send({ t: w.ally ? 'unally' : 'ally', target: w.id }), w.sent && !w.ally],
        [!w.ally && w.in < 0 ? 'Напасть' : null, confirmThen(() => send({ t: 'war', target: w.id }))],
        [w.in < 0 ? 'Передать 20' : null, () => send({ t: 'give', target: w.id, res: giveRes, n: 20 })]);
    });
    const villages = st.factions.flatMap((f) => {
      const label = el('span');
      label.append(el('b', f.name), el('small', ` ${REL(f.rel)} (${f.rel})`));
      return [entry(label,
        ['Подарок', () => send({ t: 'fgift', f: f.id, res: giftRes })],
        [f.rel >= 60 ? (f.help ? `Помощь через ${f.help} с` : 'Позвать помощь') : null, () => send({ t: 'fhelp', f: f.id }), f.help > 0]),
      ...f.offers.map((text, offer) => entry(el('small', `  ${text}`), ['Сделка', () => send({ t: 'ftrade', f: f.id, offer })]))];
    });
    const giveSel = entry(el('small', 'что передавать игрокам'));
    giveSel.lastChild.append(select(RES_NAMES, giveRes, (v) => (giveRes = v)));
    const giftSel = entry(el('small', 'что дарить деревням'));
    giftSel.lastChild.append(select(GIFT, giftRes, (v) => (giftRes = v)));
    $('list').replaceChildren(el('div', 'Игроки', 'sect'), giveSel, ...people, el('div', 'Деревни', 'sect'), giftSel, ...villages,
      ...(st.offers.length ? [el('div', `Караван, ещё ${st.caravan} с`, 'sect'), ...st.offers.map((text, offer) => entry(text, ['Сделка', () => send({ t: 'trade', offer })]))] : []));
  }
}

let workFor = '';
function workTable() {
  if (tab !== 'Работа') return;
  const table = $('work');
  const crew = st.mine.filter((p) => !p.bot);
  const key = crew.map((p) => p.id).join();
  if (key !== workFor) {
    workFor = key;
    const head = el('tr');
    head.append(el('th', ''), ...Object.values(WORKS).map((w) => el('th', w)));
    table.replaceChildren(head, ...crew.map((p) => {
      const tr = el('tr');
      tr.append(el('td', p.name), ...Object.keys(WORKS).map((k) => {
        const td = el('td'), btn = el('button');
        btn.dataset.id = p.id;
        btn.dataset.work = k;
        btn.onclick = () => {
          play('click');
          const q = st.mine.find((x) => x.id === p.id);
          if (q) send({ t: 'prio', id: p.id, work: k, value: (q.prio[k] + 1) % 4 });
        };
        td.append(btn);
        return td;
      }));
      return tr;
    }));
  }
  for (const b of table.querySelectorAll('button')) {
    const p = st.mine.find((q) => q.id === +b.dataset.id);
    if (!p) continue;
    b.textContent = p.prio[b.dataset.work] || '-';
    b.title = p.skills[b.dataset.work] != null ? `Навык ${p.skills[b.dataset.work]}` : '';
  }
}

function showResults(list) {
  if (!$('results').hidden) return;
  const box = $('results');
  const rows = list.map((r, n) => {
    const tr = el('tr');
    const name = el('td', `${n + 1}. ${r.name}`);
    name.style.color = COLORS[r.id];
    tr.append(name, el('td', r.relic ? 'клинок' : ''), el('td', r.people), el('td', r.tech), el('td', r.score));
    if (r.id === me) tr.classList.add('me');
    return tr;
  });
  const head = el('tr');
  head.append(...['Колония', '', 'Людей', 'Наука', 'Очки'].map((t) => el('th', t)));
  const table = el('table');
  table.append(head, ...rows);
  const back = el('button', 'В меню', 'big');
  back.onclick = () => { sessionStorage.removeItem('piski'); location.reload(); };
  const win = list[0];
  box.replaceChildren(el('h2', win.id === me ? 'Победа' : `Победил ${win.name}`), table, back);
  box.hidden = false;
  play('research');
}

// ---------- кадр ----------
function resize() { cv.width = innerWidth; cv.height = innerHeight; }
addEventListener('resize', resize);
const toWorld = (sx, sy) => { const s = S * cam.z; return [(sx - cv.width / 2) / s + cam.x, (sy - cv.height / 2) / s + cam.y]; };
const cellAt = (sx, sy) => { const [x, y] = toWorld(sx, sy); return [Math.max(0, Math.min(W - 1, Math.floor(x + 0.5))), Math.max(0, Math.min(H - 1, Math.floor(y + 0.5)))]; };

// клетки, на которые ляжет инструмент: прямоугольник, контур (стены) или линия буквой Г (провода)
function shape(a, b, kind) {
  const out = [];
  if (LINE.has(kind)) {
    const sx = Math.sign(b[0] - a[0]) || 1, sy = Math.sign(b[1] - a[1]) || 1;
    for (let x = a[0]; ; x += sx) { out.push(a[1] * W + x); if (x === b[0]) break; }
    for (let y = a[1]; y !== b[1]; ) { y += sy; out.push(y * W + b[0]); }
    return out;
  }
  const [xa, xb] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [ya, yb] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    if (OUTLINE.has(kind) && xb - xa > 1 && yb - ya > 1 && x > xa && x < xb && y > ya && y < yb) continue;
    out.push(y * W + x);
  }
  return out;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!st || !world.obj) return;
  const v = (700 / (S * cam.z)) * dt;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) cam.x -= v;
  if (keys.has('KeyD') || keys.has('ArrowRight')) cam.x += v;
  if (keys.has('KeyW') || keys.has('ArrowUp')) cam.y -= v;
  if (keys.has('KeyS') || keys.has('ArrowDown')) cam.y += v;
  cam.x = Math.max(0, Math.min(W, cam.x));
  cam.y = Math.max(0, Math.min(H, cam.y));
  setCamera({ x: cam.x, y: cam.y, z: cam.z, w: cv.width / (S * cam.z) });
  const ui = {
    me, group, builds, power: tab === 'Постройки' && cat === 'Электричество', roof: tool === 'roof' || tool === 'unroof',
    sound: (a, x, y) => play(a, x, y), powerAt: (i) => ELECTRIC.has(world.obj[i]),
  };
  const { ox, oy, s } = renderer.draw(cam, world, st, now, dt, ui);
  // предпросмотр инструмента
  const g = cv.getContext('2d');
  const cells = drag && tool ? shape(drag.a, drag.b, tool) : hover && tool ? [hover[1] * W + hover[0]] : [];
  const b = builds[tool];
  const img = b?.o ? EXTRA[b.o] || OBJ[b.o] : null;
  const red = ['cancel', 'remove', 'unzone', 'unroof', 'forbid'].includes(tool);
  for (const i of cells) {
    const x = ox + ((i % W) - 0.5) * s, y = oy + (Math.floor(i / W) - 0.5) * s;
    if (img) { g.globalAlpha = 0.5; g.drawImage(img, x, y + s - img.height * cam.z, s, img.height * cam.z); g.globalAlpha = 1; }
    g.fillStyle = ORDERS.has(tool) ? (red ? 'rgba(224,82,77,.25)' : 'rgba(255,216,96,.22)') : 'rgba(143,208,255,.18)';
    g.fillRect(x, y, s, s);
  }
  if (drag && !tool) {
    const [ax, ay] = drag.at, [bx, by] = toWorld(drag.sx, drag.sy);
    g.strokeStyle = '#ffffff'; g.lineWidth = 1;
    g.strokeRect(ox + (Math.min(ax, bx) + 0.5) * s - s / 2, oy + (Math.min(ay, by) + 0.5) * s - s / 2, Math.abs(bx - ax) * s, Math.abs(by - ay) * s);
  }
  g.textAlign = 'left';
  g.font = '11px system-ui';
  g.fillStyle = '#fff6';
  g.fillText(`v${VERSION.n}`, 8, cv.height - 46);
}
requestAnimationFrame(frame);

// мини-карта: земля один раз, сверху постройки и люди
const MINI = ['#5d8c46', '#46703a', '#8d7350', '#d8e0e6', '#cdb67c', '#3a6ea5', '#5a5650'];
const HEX = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const MINI_RGB = MINI.map(HEX), COLOR_RGB = COLORS.map(HEX);
let miniImg, miniBase;
function drawMini() {
  miniImg ??= mg.createImageData(W, H);
  if (!miniBase) { miniBase = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const c = MINI_RGB[world.terrain[i]]; miniBase.set([c[0], c[1], c[2], 255], i * 4); } }
  const d = miniImg.data;
  d.set(miniBase);
  for (let i = 0; i < W * H; i++) {
    const o = world.obj[i];
    if (world.owner[i] >= 0) { const c = COLOR_RGB[world.owner[i]]; d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; }
    else if (o === 3 || o === 4 || o === 31) { d[i * 4] = 110; d[i * 4 + 1] = 104; d[i * 4 + 2] = 96; }
    else if (o === 1) { d[i * 4] = 40; d[i * 4 + 1] = 80; d[i * 4 + 2] = 36; }
  }
  mg.putImageData(miniImg, 0, 0);
  for (const p of [...st.mine.map((q) => ({ ...q, c: me })), ...st.others]) { mg.fillStyle = p.c === me ? '#fff' : COLORS[p.c]; mg.fillRect(p.x - 1, p.y - 1, 3, 3); }
  mg.fillStyle = '#e0524d';
  for (const f of st.foes) mg.fillRect(f.x - 1, f.y - 1, 3, 3);
  mg.fillStyle = '#f6d9a8';
  for (const f of st.factions) mg.fillRect(f.x - 2, f.y - 2, 5, 5);
  if (st.artifact.x != null) { mg.fillStyle = '#5ad7ff'; mg.fillRect(st.artifact.x - 2, st.artifact.y - 2, 5, 5); }
  const vw = cv.width / (S * cam.z), vh = cv.height / (S * cam.z);
  mg.strokeStyle = '#ffffffaa'; mg.strokeRect(cam.x - vw / 2, cam.y - vh / 2, vw, vh);
}
mini.onpointerdown = (e) => {
  const r = mini.getBoundingClientRect();
  cam.x = ((e.clientX - r.left) / r.width) * W;
  cam.y = ((e.clientY - r.top) / r.height) * H;
};

// ---------- ввод ----------
cv.oncontextmenu = (e) => e.preventDefault();
cv.onpointerdown = (e) => {
  cv.setPointerCapture(e.pointerId);
  if (e.button !== 0) { pan = { x: e.clientX, y: e.clientY, moved: false }; return; }
  const cell = cellAt(e.clientX, e.clientY);
  drag = { a: cell, b: cell, at: toWorld(e.clientX, e.clientY), sx: e.clientX, sy: e.clientY, add: e.shiftKey };
};
cv.onpointermove = (e) => {
  hover = cellAt(e.clientX, e.clientY);
  if (pan) {
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (pan.moved || Math.abs(dx) + Math.abs(dy) > 5) {
      cam.x -= dx / (S * cam.z); cam.y -= dy / (S * cam.z);
      pan = { x: e.clientX, y: e.clientY, moved: true };
    }
  }
  if (drag) { drag.b = hover; drag.sx = e.clientX; drag.sy = e.clientY; }
};
// правая кнопка: снять инструмент, иначе приказ выделенным: атаковать врага или идти
function command(e) {
  if (tool) { setTool(null); return; }
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  const [x, y] = cellAt(e.clientX, e.clientY);
  const squad = st.mine.filter((p) => group.has(p.id));
  if (!squad.length) return;
  const near = (u) => Math.abs(u.x - wx) < 0.8 && Math.abs(u.y - wy) < 0.8;
  const enemy = st.foes.find(near) || st.others.find(near);
  const at = y * W + x;
  const drafted = squad.filter((p) => p.drafted).map((p) => p.id);
  play('place');
  if (drafted.length && enemy) return send({ t: 'attack', ids: drafted, unit: enemy.id });
  if (drafted.length && world.owner[at] >= 0 && world.owner[at] !== me) return send({ t: 'attack', ids: drafted, cell: at });
  squad.forEach((p, i) => send({ t: 'move', id: p.id, to: at + (i % 3) + Math.floor(i / 3) * W }));
}
cv.onpointerup = (e) => {
  if (pan) {
    if (!pan.moved && st) command(e);
    pan = null;
    return;
  }
  if (!drag) return;
  const { a, b, at, add } = drag;
  drag = null;
  if (!tool) {
    if (!st) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const inBox = (p) => p.x >= Math.min(at[0], wx) - 0.6 && p.x <= Math.max(at[0], wx) + 0.6 && p.y >= Math.min(at[1], wy) - 0.8 && p.y <= Math.max(at[1], wy) + 0.6;
    const found = st.mine.filter(inBox).map((p) => p.id);
    group = new Set(add ? [...group, ...found] : found);
    sel = found[0] ?? null;
    if (found.length) play('click');
    hud();
    return;
  }
  const cells = shape(a, b, tool);
  if (cells.length > 400) return toast('Слишком большая область');
  play('place');
  if (ORDERS.has(tool)) send({ t: tool, cells });
  else send({ t: 'build', kind: tool, cells });
};
cv.onwheel = (e) => {
  const before = toWorld(e.clientX, e.clientY);
  cam.z = Math.max(1, Math.min(5, cam.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
  // приближать к курсору
  const s = S * cam.z;
  cam.x = before[0] - (e.clientX - cv.width / 2) / s;
  cam.y = before[1] - (e.clientY - cv.height / 2) / s;
};
$('chat').onkeydown = (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') { const text = $('chat').value.trim(); if (text) send({ t: 'chat', text }); $('chat').value = ''; $('chat').hidden = true; }
  if (e.key === 'Escape') { $('chat').value = ''; $('chat').hidden = true; }
};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === 'Enter' && !$('game').hidden) { $('chat').hidden = false; $('chat').focus(); e.preventDefault(); return; }
  keys.add(e.code);
  if (e.code === 'KeyR' && st && group.size) {
    const any = st.mine.some((p) => group.has(p.id) && !p.drafted);
    send({ t: 'draft', ids: [...group], on: any });
    play('click');
  }
  if (e.code === 'KeyB' && !$('game').hidden) openTab('Постройки');
  if (e.code === 'Space' && !$('game').hidden) { e.preventDefault(); send({ t: 'pause' }); }
  if (e.code === 'Escape') {
    if (tool) setTool(null);
    else if (tab) openTab(tab);
    else { sel = null; group.clear(); if (st) hud(); }
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
$('draftall').onclick = () => {
  if (!st) return;
  const crew = st.mine.filter((p) => !p.downed && p.state !== 'в плену');
  const on = crew.some((p) => !p.drafted);
  send({ t: 'draft', ids: crew.map((p) => p.id), on });
  group = new Set(on ? crew.map((p) => p.id) : []);
  play('click');
};
const VOL = [1, 0.5, 0];
const paintVol = () => { $('vol').className = 'vol' + Math.max(0, VOL.indexOf(getVolume())); $('vol').title = `Громкость ${Math.round(getVolume() * 100)}%`; };
$('vol').onclick = () => { setVolume(VOL[(VOL.indexOf(getVolume()) + 1) % 3] ?? 1); paintVol(); play('click'); };
paintVol();
const paintMus = () => $('mus').classList.toggle('off', !musicEnabled());
$('mus').onclick = () => { toggleMusic(); paintMus(); play('click'); };
paintMus();

// ---------- меню ----------
try { $('name').value = localStorage.getItem('piski-name') || ''; } catch { /* нет хранилища */ }
const myName = () => {
  const n = $('name').value.trim() || 'Колонист';
  try { localStorage.setItem('piski-name', n); } catch { /* нет хранилища */ }
  return n;
};
function enter(msg) {
  sessionStorage.removeItem('piski');
  if (ws) { ws.onclose = null; ws.close(); }
  connect(msg);
}
$('create').onclick = () => { play('click'); enter({ t: 'create', name: myName() }); };
$('join').onclick = () => { play('click'); enter({ t: 'join', code: $('code').value, name: myName() }); };
$('code').onkeydown = (e) => e.key === 'Enter' && $('join').click();
$('start').onclick = () => { play('click'); send({ t: 'start' }); };
$('pause').onclick = () => send({ t: 'pause' });
$('copy').onclick = () => navigator.clipboard?.writeText($('roomcode').textContent).then(() => toast('Код скопирован'), () => {});
$('leave').onclick = () => {
  send({ t: 'leave' });
  sessionStorage.removeItem('piski');
  $('lobby').hidden = true;
  $('home').hidden = false;
};
async function rooms() {
  if (!$('home').hidden && !$('menu').hidden) {
    try {
      const list = await (await fetch('/api/rooms')).json();
      $('rooms').replaceChildren(...(list.length ? list.map((r) => {
        const b = el('button', null, 'room');
        b.append(el('span', `${r.host}`), el('small', r.started ? 'партия идёт' : `${r.n} из 8, код ${r.code}`));
        b.disabled = r.started || r.n >= 8;
        b.onclick = () => enter({ t: 'join', code: r.code, name: myName() });
        return b;
      }) : [el('div', 'Пока никого. Создайте свою', 'none')]));
    } catch { /* сервер недоступен, попробуем позже */ }
  }
  setTimeout(rooms, 3000);
}
rooms();
async function top() {
  try {
    const list = await (await fetch('/api/top')).json();
    $('top').replaceChildren(...(list.length ? list.map((p, n) => {
      const row = el('div', null, 'toprow');
      row.append(el('span', `${n + 1}. ${p.name}`), el('small', `побед ${p.wins}, игр ${p.games}, рекорд ${p.best}`));
      return row;
    }) : [el('div', 'Пока никто не доиграл партию', 'none')]));
  } catch { /* сервер недоступен */ }
}
top();
if (saved()) connect();
