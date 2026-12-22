import { S, GROUND, OBJ, COLORS, person, animal } from './sprites.js';

const VERSION = { n: 1, note: 'первый этап: карта, стройка, колонисты' };
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

// вкладки нижнего меню и их инструменты
const TABS = {
  'Приказы': [['select', 'Выбор', ''], ['mark', 'Добыть или снести', ''], ['hunt', 'Охота', ''], ['cancel', 'Отменить', '']],
  'Постройки': [['wall', 'Стена', '4 дерева'], ['swall', 'Каменная стена', '4 камня'], ['door', 'Дверь', '6 дерева'], ['floor', 'Пол', '1 дерево'], ['torch', 'Факел', '3 дерева']],
  'Мебель': [['bed', 'Кровать', '15 дерева'], ['table', 'Стол', '12 дерева'], ['game', 'Досуг', '10 дерева, 2 металла']],
  'Еда': [['farm', 'Грядка', 'бесплатно'], ['stove', 'Плита', '15 камня, 5 металла']],
  'Работа': [],
};
const HINTS = {
  select: '',
  mark: 'Выделите деревья, камни, кусты или свои постройки',
  hunt: 'Выделите зверей', cancel: 'Выделите задания, которые не нужны',
};
const WORKS = { build: 'Стройка', chop: 'Рубка', mine: 'Копка', farm: 'Сбор', cook: 'Готовка', hunt: 'Охота' };

let ws, me = 0, st = null, W = 0, H = 0, names = [];
let terrain, objects, owner;
let tool = 'select', sel = null, drag = null, pan = null;
const cam = { x: 80, y: 80, z: 2 };
const keys = new Set();
const cv = $('view'), g = cv.getContext('2d');
const mini = $('mini'), mg = mini.getContext('2d');

const send = (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m));
let toastT;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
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

function handle(m) {
  if (m.t === 'token') {
    try { sessionStorage.setItem('piski', JSON.stringify(m)); } catch { /* без сохранения */ }
  } else if (m.t === 'err') {
    toast(m.text);
    if (m.text === 'Комната не найдена' && $('lobby').hidden) sessionStorage.removeItem('piski');
  } else if (m.t === 'lobby') {
    $('lobby').hidden = false;
    $('roomcode').textContent = m.code;
    $('players').replaceChildren(...m.players.map((p, i) => {
      const li = el('li', p.name + (p.on ? '' : ' (не в сети)'));
      li.style.color = COLORS[i];
      return li;
    }));
    $('start').hidden = m.me !== 0;
    $('wait').hidden = m.me === 0;
  } else if (m.t === 'start') {
    ({ W, H, me, names } = m);
    terrain = new Int8Array(W * H).fill(-1);
    objects = new Uint8Array(W * H);
    owner = new Int8Array(W * H).fill(-1);
    apply(m.tiles);
    cam.x = m.spawn.x; cam.y = m.spawn.y;
    $('menu').hidden = true;
    $('game').hidden = false;
    resize();
  } else if (m.t === 's') {
    st = m;
    apply(m.tiles);
    for (let i = 0; i < m.vis.length; i += 3) { objects[m.vis[i]] = m.vis[i + 1]; owner[m.vis[i]] = m.vis[i + 2]; }
    hud();
  } else if (m.t === 'over') {
    $('banner').textContent = 'Партия окончена';
    $('banner').hidden = false;
  }
}

function apply(t) {
  for (let i = 0; i < t.length; i += 4) {
    const k = t[i];
    terrain[k] = t[i + 1]; objects[k] = t[i + 2]; owner[k] = t[i + 3];
  }
}

// ---------- интерфейс ----------
let tab = null;
function setTool(t) {
  tool = t;
  for (const b of $('tools').children) b.classList.toggle('on', b.dataset.t === t);
  $('hint').textContent = HINTS[t] ?? 'Выделите место для постройки. Esc: отмена';
}
function openTab(name) {
  tab = tab === name ? null : name;
  for (const b of $('tabs').children) b.classList.toggle('on', b.textContent === tab);
  $('panel').hidden = !tab;
  $('work').hidden = tab !== 'Работа';
  $('tools').replaceChildren(...(TABS[tab] || []).map(([id, label, cost]) => {
    const b = el('button', label);
    b.dataset.t = id;
    if (cost) b.append(el('small', cost));
    b.onclick = () => setTool(id);
    return b;
  }));
  setTool('select');
  if (st) hud();
}
for (const name of Object.keys(TABS)) {
  const b = el('button', name);
  b.onclick = () => openTab(name);
  $('tabs').append(b);
}

const RES = [['wood', 'Дерево', '#8a5f38'], ['stone', 'Камень', '#8d877d'], ['metal', 'Металл', '#9fb4c8'], ['raw', 'Сырая еда', '#c4455a'], ['meal', 'Блюда', '#e0b23c']];
const color = (v) => (v < 25 ? '#e0524d' : v < 50 ? '#e0b23c' : '#57b560');

// кнопки создаются один раз, потом обновляется только содержимое, чтобы нажатия не терялись
const faces = new Map();
function hud() {
  const t = Math.floor(st.time);
  $('clock').textContent = `День ${st.day}, ${st.season}, ${st.night ? 'ночь' : 'день'}\nПартия идёт ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('stock').replaceChildren(...RES.map(([k, label, c]) => {
    const row = el('div', null, 'res'), icon = el('i');
    icon.style.background = c;
    row.append(icon, el('span', `${label}: ${st.stock[k]}`));
    return row;
  }));
  $('pause').textContent = st.paused ? `Пауза ${st.paused} с` : st.votes ? `Пауза: голосов ${st.votes}` : 'Пауза';
  for (const [id, b] of faces) if (!st.mine.some((p) => p.id === id)) { b.remove(); faces.delete(id); }
  for (const p of st.mine) {
    let b = faces.get(p.id);
    if (!b) {
      b = el('button', null, 'who');
      const face = el('canvas'), track = el('i');
      face.width = face.height = 16;
      face.getContext('2d').drawImage(person(me, p.id), 0, 0);
      track.append(el('b'));
      b.append(face, el('span', p.name), track);
      b.onclick = () => { sel = p.id; const q = st.mine.find((k) => k.id === p.id); cam.x = q.x; cam.y = q.y; setTool('select'); card(); };
      $('people').append(b);
      faces.set(p.id, b);
    }
    b.classList.toggle('on', sel === p.id);
    b.title = `${p.name}: ${p.state}`;
    const fill = b.querySelector('b');
    fill.style.width = `${p.mood}%`;
    fill.style.background = color(p.mood);
  }
  card();
  workTable();
  $('log').replaceChildren(...st.log.map((l) => el('div', l.text)));
  drawMini();
}

let cardFor = null;
function card() {
  const p = st?.mine.find((q) => q.id === sel);
  const box = $('card');
  box.hidden = !p || !!tab;
  if (!p) { cardFor = null; return; }
  if (cardFor !== p.id) {
    cardFor = p.id;
    box.replaceChildren(el('h3', p.name), el('div', `${p.past}, ${p.trait}`), el('div', null, 'state'));
    for (const [k, label] of [['hp', 'Здоровье'], ['food', 'Сытость'], ['rest', 'Бодрость'], ['fun', 'Досуг'], ['comfort', 'Комфорт'], ['mood', 'Настроение']]) {
      const row = el('div', null, 'bar'), track = el('i'), fill = el('b');
      fill.dataset.need = k;
      track.append(fill);
      row.append(el('span', label), track);
      box.append(row);
    }
    box.append(el('small', 'Правая кнопка: идти сюда'));
  }
  box.querySelector('.state').textContent = `Сейчас: ${p.state}`;
  for (const f of box.querySelectorAll('[data-need]')) {
    f.style.width = `${p[f.dataset.need]}%`;
    f.style.background = color(p[f.dataset.need]);
  }
}

let workFor = '';
function workTable() {
  if (tab !== 'Работа') return;
  const table = $('work');
  const key = st.mine.map((p) => p.id).join();
  if (key !== workFor) {
    workFor = key;
    const head = el('tr');
    head.append(el('th', '1 важнее, 3 в конце'), ...Object.values(WORKS).map((w) => el('th', w)));
    table.replaceChildren(head, ...st.mine.map((p) => {
      const tr = el('tr');
      tr.append(el('td', p.name), ...Object.keys(WORKS).map((k) => {
        const td = el('td'), btn = el('button');
        btn.dataset.id = p.id;
        btn.dataset.work = k;
        btn.onclick = () => {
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
    b.title = `Навык ${p.skills[b.dataset.work]}`;
  }
}

// ---------- отрисовка ----------
function resize() { cv.width = innerWidth; cv.height = innerHeight; }
addEventListener('resize', resize);

const scale = () => S * cam.z;
const toScreen = (x, y) => [Math.round((x - cam.x) * scale() + cv.width / 2), Math.round((y - cam.y) * scale() + cv.height / 2)];
const toWorld = (sx, sy) => [(sx - cv.width / 2) / scale() + cam.x, (sy - cv.height / 2) / scale() + cam.y];
const cellAt = (sx, sy) => {
  const [x, y] = toWorld(sx, sy);
  return [Math.max(0, Math.min(W - 1, Math.floor(x + 0.5))), Math.max(0, Math.min(H - 1, Math.floor(y + 0.5)))];
};
function area(a, b) {
  const out = [];
  for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) out.push(y * W + x);
  return out;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!terrain) return;
  const v = (600 / scale()) * dt;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) cam.x -= v;
  if (keys.has('KeyD') || keys.has('ArrowRight')) cam.x += v;
  if (keys.has('KeyW') || keys.has('ArrowUp')) cam.y -= v;
  if (keys.has('KeyS') || keys.has('ArrowDown')) cam.y += v;
  cam.x = Math.max(0, Math.min(W, cam.x));
  cam.y = Math.max(0, Math.min(H, cam.y));

  g.imageSmoothingEnabled = false;
  g.fillStyle = '#0b0c0f';
  g.fillRect(0, 0, cv.width, cv.height);
  const s = scale();
  const draw = (img, x, y) => { const [sx, sy] = toScreen(x - 0.5, y - 0.5); g.drawImage(img, sx, sy, Math.ceil(s), Math.ceil(s)); };
  const [x0, y0] = cellAt(0, 0), [x1, y1] = cellAt(cv.width, cv.height);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x;
    if (terrain[i] < 0) continue;
    draw(GROUND[terrain[i]][(x * 7 + y * 13) % 3], x, y);
    const o = objects[i];
    if (!o) continue;
    draw(OBJ[o], x, y);
    if (owner[i] >= 0 && (o === 11 || o === 13)) {
      const [sx, sy] = toScreen(x - 0.5, y - 0.5);
      g.fillStyle = COLORS[owner[i]];
      g.fillRect(sx, sy + s - cam.z * 2, s, cam.z * 2);
    }
  }
  if (st) {
    for (const [i, type, kind] of st.jobs) {
      const [sx, sy] = toScreen((i % W) - 0.5, Math.floor(i / W) - 0.5);
      if (type === 'build') {
        g.globalAlpha = 0.45;
        g.drawImage(OBJ[{ wall: 10, swall: 10, door: 11, floor: 12, bed: 13, table: 14, stove: 15, farm: 16, game: 17, torch: 18 }[kind]], sx, sy, s, s);
        g.globalAlpha = 1;
        g.strokeStyle = '#8fd0ff';
      } else g.strokeStyle = type === 'remove' ? '#ff7a70' : '#ffd860';
      g.strokeRect(sx + 1.5, sy + 1.5, s - 3, s - 3);
    }
    for (const a of st.animals) {
      draw(animal, a.x, a.y);
      if (a.m) { const [sx, sy] = toScreen(a.x - 0.5, a.y - 0.5); g.strokeStyle = '#ffd860'; g.strokeRect(sx, sy, s, s); }
    }
    g.textAlign = 'center';
    g.font = '12px system-ui';
    const people = [...st.mine.map((p) => ({ ...p, c: me })), ...st.others];
    for (const p of people) {
      draw(person(p.c, p.id), p.x, p.y);
      const [sx, sy] = toScreen(p.x, p.y - 0.6);
      g.fillStyle = '#000a';
      g.fillText(p.name, sx + 1, sy + 1);
      g.fillStyle = p.c === me ? '#fff' : COLORS[p.c];
      g.fillText(p.name, sx, sy);
      if (p.id === sel) { const [a, b] = toScreen(p.x - 0.5, p.y - 0.5); g.strokeStyle = '#fff'; g.strokeRect(a, b, s, s); }
    }
    if (st.night) { g.fillStyle = 'rgba(10,16,50,.35)'; g.fillRect(0, 0, cv.width, cv.height); }
  }
  if (drag) {
    const [ax, ay] = toScreen(Math.min(drag.a[0], drag.b[0]) - 0.5, Math.min(drag.a[1], drag.b[1]) - 0.5);
    g.strokeStyle = '#fff';
    g.strokeRect(ax, ay, (Math.abs(drag.a[0] - drag.b[0]) + 1) * s, (Math.abs(drag.a[1] - drag.b[1]) + 1) * s);
  }
  g.textAlign = 'left';
  g.fillStyle = '#fff8';
  g.fillText(`v${VERSION.n}: ${VERSION.note}`, 8, 140);
}
requestAnimationFrame(frame);

const MINI = ['#5d8c46', '#46703a', '#8d7350', '#d8e0e6', '#cdb67c', '#3a6ea5', '#5a5650'];
function drawMini() {
  mg.fillStyle = '#0b0c0f';
  mg.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H; i++) {
    if (terrain[i] < 0) continue;
    mg.fillStyle = owner[i] >= 0 ? COLORS[owner[i]] : MINI[terrain[i]];
    mg.fillRect(i % W, (i / W) | 0, 1, 1);
  }
  for (const p of [...st.mine.map((q) => ({ ...q, c: me })), ...st.others]) {
    mg.fillStyle = p.c === me ? '#fff' : COLORS[p.c];
    mg.fillRect(p.x - 1, p.y - 1, 3, 3);
  }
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
  if (tool === 'select') {
    const [x, y] = toWorld(e.clientX, e.clientY);
    const p = st?.mine.find((q) => Math.abs(q.x - x) < 0.7 && Math.abs(q.y - y) < 0.7);
    sel = p ? p.id : null;
    if (st) hud();
  } else drag = { a: cell, b: cell };
};
cv.onpointermove = (e) => {
  if (pan) {
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (pan.moved || Math.abs(dx) + Math.abs(dy) > 5) {
      cam.x -= dx / scale(); cam.y -= dy / scale();
      pan = { x: e.clientX, y: e.clientY, moved: true };
    }
  }
  if (drag) drag.b = cellAt(e.clientX, e.clientY);
};
cv.onpointerup = (e) => {
  if (pan) {
    if (!pan.moved) {
      const [x, y] = cellAt(e.clientX, e.clientY);
      if (sel) send({ t: 'move', id: sel, to: y * W + x });
      else setTool('select');
    }
    pan = null;
    return;
  }
  if (!drag) return;
  const cells = area(drag.a, drag.b);
  drag = null;
  if (cells.length > 400) return toast('Слишком большая область, не больше 400 клеток');
  if (['mark', 'hunt', 'cancel'].includes(tool)) send({ t: tool, cells });
  else send({ t: 'build', kind: tool, cells });
};
cv.onwheel = (e) => { cam.z = Math.max(1, Math.min(4, cam.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keys.add(e.code);
  if (e.code === 'Escape') { sel = null; if (tab) openTab(tab); else if (st) { setTool('select'); hud(); } }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// ---------- меню ----------
const myName = () => $('name').value.trim() || 'Игрок';
function enter(msg) {
  sessionStorage.removeItem('piski');
  if (ws) { ws.onclose = null; ws.close(); }
  connect(msg);
}
$('create').onclick = () => enter({ t: 'create', name: myName() });
$('join').onclick = () => enter({ t: 'join', code: $('code').value, name: myName() });
$('start').onclick = () => send({ t: 'start' });
$('pause').onclick = () => send({ t: 'pause' });
if (saved()) connect();
