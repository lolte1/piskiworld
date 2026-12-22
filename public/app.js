import { S, GROUND, OBJ, COLORS, FOE, ICON, ARTIFACT, person, drone, animal } from './sprites.js';
import { stopMenuMusic } from './menu.js';

const VERSION = { n: 5, note: 'наука, фракции, союзы, артефакт' };
const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

// вкладки нижнего меню и их инструменты
const TABS = {
  'Приказы': [['select', 'Выбор', ''], ['mark', 'Добыть или снести', ''], ['hunt', 'Охота', ''], ['cancel', 'Отменить', ''], ['draft', 'Все в бой', ''], ['undraft', 'Отбой', '']],
  'Постройки': [['wall', 'Стена', '4 дерева'], ['swall', 'Каменная стена', '4 камня'], ['door', 'Дверь', '6 дерева'], ['floor', 'Пол', '1 дерево'], ['torch', 'Факел', '3 дерева'],
    ['bed', 'Кровать', '15 дерева'], ['table', 'Стол', '12 дерева'], ['game', 'Досуг', '10 дерева, 2 металла'], ['workshop', 'Мастерская', '20 дерева, 10 камня'], ['bench', 'Стол исследований', '25 дерева, 5 металла']],
  'Еда': [['farm', 'Грядка', 'бесплатно'], ['stove', 'Плита', '15 камня, 5 металла']],
  'Оборона': [['sandbag', 'Укрытие', '3 камня'], ['trap', 'Ловушка', '8 дерева'], ['mine_', 'Мина', '8 металла'], ['turret', 'Турель', '25 металла, 10 камня'], ['cannon', 'Пушка', '40 металла, 30 камня']],
  'Оружие': [],
  'Наука': [],
  'Работа': [],
  'Фракции': [],
};
const WORKS = { build: 'Стройка', chop: 'Рубка', mine: 'Копка', farm: 'Урожай', cook: 'Готовка', hunt: 'Охота', craft: 'Ремесло', research: 'Наука' };
// что закрыто наукой
const NEEDS = { turret: 'smith', cannon: 'artillery', mine_: 'artillery', bow: 'bows', rifle: 'smith', laser: 'laser', drone: 'robots' };
let techs = [], winTime = 300;
const SKILLS = { ...WORKS, fight: 'Бой' };

let ws, me = 0, st = null, W = 0, H = 0, names = [];
let terrain, objects, owner;
let tool = 'select', sel = null, group = new Set(), cardTab = 'Персона', drag = null, pan = null;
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
    if (m.text === 'Комната не найдена') { sessionStorage.removeItem('piski'); if (terrain) location.reload(); }
  } else if (m.t === 'lobby') {
    $('lobby').hidden = false;
    $('home').hidden = true;
    $('roomcode').textContent = m.code;
    const slots = [];
    for (let i = 0; i < 8; i++) {
      const p = m.players[i];
      if (!p) { slots.push(el('div', 'свободно', 'slot empty')); continue; }
      const slot = el('div', null, 'slot'), face = el('canvas');
      face.width = face.height = 16;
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
    ({ W, H, me, names, techs } = m);
    winTime = m.win;
    terrain = new Int8Array(W * H).fill(-1);
    objects = new Uint8Array(W * H);
    owner = new Int8Array(W * H).fill(-1);
    apply(m.tiles);
    cam.x = m.spawn.x; cam.y = m.spawn.y;
    $('menu').hidden = true;
    $('game').hidden = false;
    stopMenuMusic();
    resize();
  } else if (m.t === 's') {
    st = m;
    apply(m.tiles);
    for (let i = 0; i < m.vis.length; i += 3) { objects[m.vis[i]] = m.vis[i + 1]; owner[m.vis[i]] = m.vis[i + 2]; }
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
}
function openTab(name) {
  tab = tab === name ? null : name;
  for (const b of $('tabs').children) b.classList.toggle('on', b.textContent === tab);
  $('panel').hidden = !tab;
  $('work').hidden = tab !== 'Работа';
  $('list').hidden = !['Оружие', 'Фракции', 'Наука'].includes(tab);
  listKey = '';
  $('tools').replaceChildren(...(TABS[tab] || []).map(([id, label, cost]) => {
    const b = el('button', label);
    b.dataset.t = id;
    const lock = NEEDS[id] && st && !st.tech.done.includes(NEEDS[id]);
    if (lock) { b.classList.add('locked'); b.append(el('small', `нужно: ${techName(NEEDS[id])}`)); }
    else if (cost) b.append(el('small', cost));
    b.onclick = () => {
      if (id === 'draft' || id === 'undraft') {
        const ids = st.mine.map((p) => p.id);
        send({ t: 'draft', ids, on: id === 'draft' });
        group = new Set(id === 'draft' ? ids : []);
      } else setTool(id);
    };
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

const RES = [['wood', 'Дерево'], ['stone', 'Камень'], ['metal', 'Металл'], ['raw', 'Сырая еда'], ['meal', 'Блюда'], ['coins', 'Монеты']];
const ICONS = Object.fromEntries(RES.map(([k]) => [k, ICON[k].toDataURL()]));
const color = (v) => (v < 25 ? '#e0524d' : v < 50 ? '#e0b23c' : '#57b560');
const ORD = ['', 'Первый', 'Второй', 'Третий', 'Четвёртый', 'Пятый', 'Шестой', 'Седьмой', 'Восьмой', 'Девятый', 'Десятый'];
const SEASON_OF = { 'Весна': 'весны', 'Лето': 'лета', 'Осень': 'осени', 'Зима': 'зимы' };

// тревоги справа, как в RimWorld: красные — срочные; нажатие показывает, о ком речь
function alerts() {
  const out = [];
  const add = (text, bad, who) => out.push({ text, bad, who });
  const people = st.mine.filter((p) => p.state !== 'в плену' && !p.bot);
  const art = st.artifact;
  if (art.in > 0 && art.in <= 300) add(`Артефакт упадёт через ${Math.floor(art.in / 60)}:${String(art.in % 60).padStart(2, '0')}`, false, { x: W / 2, y: H / 2 });
  if (art.x != null) {
    const left = (c) => { const v = Math.max(0, winTime - st.held[c]); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
    if (art.colony === me) add(`Артефакт у вас, до победы ${left(me)}`, false, art);
    else if (art.colony >= 0) add(`Артефакт у ${names[art.colony]}, до победы ${left(art.colony)}`, true, art);
    else add('Артефакт лежит на земле', false, art);
  }
  for (const w of st.wars) if (w.asks && !w.ally) add(`${names[w.id]} предлагает союз`, false);
  if (st.foes.length) add('Враги рядом', true, st.foes[0]);
  for (const w of st.wars) if (w.in > 0) add(`${names[w.id]} нападёт через ${w.in} с`, true);
  else if (w.in === 0) add(`Война: ${names[w.id]}`, true);
  for (const p of people) if (p.downed) add(`${p.name} ранен и лежит`, true, p);
  for (const p of people) if (p.state === 'нервный срыв') add(`${p.name}: нервный срыв`, true, p);
  for (const p of people) if (p.food < 10) add(`${p.name} голодает`, true, p);
  if (st.stock.meal + st.stock.raw < people.length * 2) add('Мало еды', false);
  let beds = 0;
  for (let i = 0; i < W * H; i++) if (objects[i] === 13 && owner[i] === me) beds++;
  if (beds < people.length) add('Нужны кровати', false);
  const idle = people.filter((p) => p.state === 'свободен');
  if (idle.length) add(`Без дела: ${idle.length}`, false, idle[0]);
  if (people.some((p) => p.sick)) add('Болезнь', false, people.find((p) => p.sick));
  if (st.offers.length) add(`Караван ещё ${st.caravan} с`, false);
  const key = JSON.stringify(out.map((a) => [a.text, a.bad]));
  if (key === alertKey) return;
  alertKey = key;
  $('alerts').replaceChildren(...out.map((a) => {
    const d = el('div', a.text, a.bad ? 'bad' : '');
    d.onclick = () => {
      if (a.who) { cam.x = a.who.x; cam.y = a.who.y; }
      if (a.text.includes('нападёт') || a.text.startsWith('Война') || a.text.startsWith('Караван') || a.text.includes('союз')) openTab('Фракции');
    };
    return d;
  }));
}
let alertKey = '';
let lastLog = 0;

// кнопки создаются один раз, потом обновляется только содержимое, чтобы нажатия не терялись
const faces = new Map();
function hud() {
  const t = Math.floor(st.time);
  const left = Math.max(0, 3600 - t);
  $('clock').textContent = [`Снаружи ${st.temp > 0 ? '+' : ''}${st.temp}°`, st.weather, `${st.hour}ч`, `${ORD[st.day]} день ${SEASON_OF[st.season]}`, `До конца партии ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`].join('\n');
  if (!$('stock').children.length) $('stock').replaceChildren(...RES.map(([k, label]) => {
    const row = el('div', null, 'res'), icon = el('img');
    icon.src = ICONS[k];
    icon.alt = '';
    row.title = label;
    row.append(icon, el('span'));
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
      face.width = face.height = 16;
      face.getContext('2d').drawImage(p.bot === 'drone' ? drone(me) : person(me, p.id), 0, 0);
      track.append(el('b'));
      b.append(face, el('span', p.name), track);
      b.onclick = (e) => {
        if (e.shiftKey) { group.add(p.id); return; }
        group = new Set([p.id]); sel = p.id; const q = st.mine.find((k) => k.id === p.id); cam.x = q.x; cam.y = q.y;
        if (tab) openTab(tab); else { setTool('select'); card(); }
      };
      $('people').append(b);
      faces.set(p.id, b);
    }
    b.classList.toggle('on', group.has(p.id));
    b.classList.toggle('drafted', p.drafted);
    b.title = `${p.name}: ${p.state}`;
    const fill = b.querySelector('b');
    fill.style.width = `${p.mood}%`;
    fill.style.background = color(p.mood);
  }
  card();
  workTable();
  lists();
  alerts();
  // новые сообщения всплывают слева и тают
  for (const l of st.log) {
    if (l.n <= lastLog) continue;
    lastLog = l.n;
    $('log').append(el('div', l.text));
  }
  while ($('log').children.length > 6) $('log').firstChild.remove();
  drawMini();
}

// карточка колониста: три вкладки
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
      b.onclick = () => { cardTab = name; card(); };
      nav.append(b);
    }
    draft.onclick = () => {
      const q = st.mine.find((x) => x.id === sel);
      if (q) send({ t: 'draft', ids: [...group], on: !q.drafted });
    };
    box.replaceChildren(el('h3', p.name), nav, el('div', null, 'body'), draft);
    nav.hidden = !!p.bot;
  }
  for (const b of box.querySelectorAll('.cardtabs button')) b.classList.toggle('on', b.textContent === cardTab);
  box.querySelector('.draft').textContent = p.drafted ? 'Отбой' : 'В бой';
  const body = box.querySelector('.body');
  if (p.bot) {
    body.replaceChildren(el('div', p.past), line('Оружие', p.weapon), line('Занятие', p.state), bar('Прочность', p.hp));
  } else if (cardTab === 'Персона') {
    body.replaceChildren(el('div', p.past), line('Черта', p.trait), line('Оружие', p.weapon), line('Занятие', p.state),
      ...Object.entries(SKILLS).map(([k, label]) => line(label, p.skills[k])));
  } else if (cardTab === 'Нужды') {
    body.replaceChildren(bar('Сытость', p.food), bar('Бодрость', p.rest), bar('Досуг', p.fun), bar('Комфорт', p.comfort), bar('Настроение', p.mood));
  } else {
    const wounds = p.injuries.map(([part, left]) => line(`Ранение: ${part}`, `${left} с`));
    if (p.sick) wounds.push(el('div', 'Болезнь'));
    if (p.downed) wounds.push(el('div', 'Без сознания'));
    body.replaceChildren(bar('Здоровье', p.hp), ...(wounds.length ? wounds : [el('div', 'Травм нет')]));
  }
}

// оружие, наука, игроки и деревни; перерисовываются только при изменениях
let listKey = '';
const techName = (id) => techs.find((t) => t.id === id)?.name ?? id;
const CRAFTS = [['spear', 'Копьё', '10 дерева'], ['bow', 'Лук', '15 дерева'], ['rifle', 'Винтовка', '20 металла, 5 дерева'], ['laser', 'Лазер', '35 металла, 15 монет'], ['drone', 'Боевой дрон', '60 металла']];
const RES_NAMES = { wood: 'дерево', stone: 'камень', metal: 'металл', raw: 'сырая еда', meal: 'блюда', coins: 'монеты' };
const GIFT = { wood: '20 дерева', stone: '20 камня', metal: '10 металла', meal: '6 блюд', coins: '10 монет' };
const REL = (v) => (v >= 60 ? 'союзники' : v >= 0 ? 'нейтральны' : v > -40 ? 'недовольны' : 'враги');
let giveRes = 'wood', giftRes = 'wood';
function entry(label, ...buttons) {
  const row = el('div', null, 'entry');
  row.append(typeof label === 'string' ? el('span', label) : label);
  const box = el('span', null, 'btns');
  for (const [text, onclick, off] of buttons) {
    if (!text) continue;
    const b = el('button', text);
    b.onclick = onclick;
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
function lists() {
  if (!['Оружие', 'Фракции', 'Наука'].includes(tab)) return;
  const key = JSON.stringify(tab === 'Оружие' ? [st.crafts, st.weapons, st.tech.done] : tab === 'Наука' ? st.tech : [st.wars, st.offers, st.caravan, st.factions]);
  if (key === listKey) return;
  listKey = key;
  const done = new Set(st.tech.done);
  if (tab === 'Оружие') {
    $('list').replaceChildren(
      ...CRAFTS.map(([kind, label, cost]) => {
        const need = NEEDS[kind] && !done.has(NEEDS[kind]) && NEEDS[kind];
        return entry(`${label}: ${need ? `нужно исследование «${techName(need)}»` : cost}`, [need ? null : 'Сделать', () => send({ t: 'craft', kind })]);
      }),
      entry(`Очередь: ${st.crafts.join(', ') || 'пусто'}`, [st.crafts.length ? 'Убрать' : null, () => send({ t: 'uncraft' })]),
      entry(`На складе: ${st.weapons.join(', ') || 'пусто'}`));
  } else if (tab === 'Наука') {
    $('list').replaceChildren(...techs.map((t) => {
      const got = done.has(t.id), open = t.need.every((n) => done.has(n)), cur = st.tech.current === t.id;
      const pts = st.tech.points[t.id] || 0;
      const label = el('span');
      label.append(el('b', t.name), el('small', ` ${t.text}`));
      const state = got ? 'изучено' : cur ? `${Math.floor((pts / t.cost) * 100)}%` : !open ? `нужно: ${t.need.map(techName).join(', ')}` : pts ? `${Math.floor((pts / t.cost) * 100)}%` : `${t.cost} очков`;
      const row = entry(label, [state, null, true], [!got && open && !cur ? 'Изучать' : null, () => send({ t: 'tech', id: t.id })]);
      if (cur) row.classList.add('cur');
      if (got) row.classList.add('done');
      return row;
    }), el('small', st.tech.current ? 'Исследуют колонисты у стола исследований' : 'Выберите исследование'));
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
    const villages = st.factions.map((f) => {
      const label = el('span');
      label.append(el('b', f.name), el('small', ` ${REL(f.rel)} (${f.rel})`));
      return [entry(label,
        ['Подарок', () => send({ t: 'fgift', f: f.id, res: giftRes })],
        [f.rel >= 60 ? (f.help ? `Помощь через ${f.help} с` : 'Позвать помощь') : null, () => send({ t: 'fhelp', f: f.id }), f.help > 0]),
      ...f.offers.map((text, offer) => entry(el('small', `  ${text}`), ['Сделка', () => send({ t: 'ftrade', f: f.id, offer })]))];
    }).flat();
    $('list').replaceChildren(
      entry(el('div', 'Игроки', 'sect'), [null]), entry(el('small', 'что передавать'), [null]),
      ...people,
      el('div', 'Деревни', 'sect'), entry(el('small', 'что дарить'), [null]),
      ...villages,
      ...(st.offers.length ? [el('div', `Караван, ещё ${st.caravan} с`, 'sect'), ...st.offers.map((text, offer) => entry(text, ['Сделка', () => send({ t: 'trade', offer })]))] : []));
    const rows = $('list').querySelectorAll('.entry');
    rows[1].lastChild.append(select(RES_NAMES, giveRes, (v) => (giveRes = v)));
    rows[2 + people.length].lastChild.append(select(GIFT, giftRes, (v) => (giftRes = v)));
  }
}

// итоги партии
function showResults(list) {
  if (!$('results').hidden) return;
  const box = $('results');
  const rows = list.map((r, n) => {
    const tr = el('tr');
    const name = el('td', `${n + 1}. ${r.name}`);
    name.style.color = COLORS[r.id];
    tr.append(name, el('td', r.win ? 'артефакт' : ''), el('td', r.people), el('td', r.tech), el('td', r.score));
    if (r.id === me) tr.classList.add('me');
    return tr;
  });
  const head = el('tr');
  head.append(...['Колония', '', 'Людей', 'Наука', 'Очки'].map((t) => el('th', t)));
  const table = el('table');
  table.append(head, ...rows);
  const back = el('button', 'В меню', 'big');
  back.onclick = () => { sessionStorage.removeItem('piski'); location.reload(); };
  const win = list.find((r) => r.win) ?? list[0];
  box.replaceChildren(el('h2', win.id === me ? 'Победа' : `Победил ${win.name}`), table, back);
  box.hidden = false;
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
    if (owner[i] >= 0 && (o === 11 || o === 13 || o === 23 || o === 24)) {
      const [sx, sy] = toScreen(x - 0.5, y - 0.5);
      g.fillStyle = COLORS[owner[i]];
      g.fillRect(sx, sy + s - cam.z * 2, s, cam.z * 2);
    }
  }
  if (st) {
    for (const [i, type, kind] of st.jobs) {
      const [sx, sy] = toScreen((i % W) - 0.5, Math.floor(i / W) - 0.5);
      if (type === 'harvest') continue;
      if (type === 'build') {
        g.globalAlpha = 0.45;
        g.drawImage(OBJ[{ wall: 10, swall: 10, door: 11, floor: 12, bed: 13, table: 14, stove: 15, farm: 16, game: 17, torch: 18, workshop: 25, harvest: 26, sandbag: 20, trap: 21, mine_: 22, turret: 23, cannon: 24 }[kind]], sx, sy, s, s);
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
      if (p.downed) {
        const [hx, hy] = toScreen(p.x, p.y);
        g.save(); g.translate(hx, hy); g.rotate(Math.PI / 2); g.drawImage(person(p.c, p.id), -s / 2, -s / 2, s, s); g.restore();
      } else draw(p.bot === 'drone' ? drone(p.c) : person(p.c, p.id), p.x, p.y);
      const [sx, sy] = toScreen(p.x, p.y - 0.6);
      g.fillStyle = '#000a';
      g.fillText(p.name, sx + 1, sy + 1);
      g.fillStyle = p.c === me ? '#fff' : COLORS[p.c];
      g.fillText(p.name, sx, sy);
      if (p.c === me && group.has(p.id)) { const [a, b] = toScreen(p.x - 0.5, p.y - 0.5); g.strokeStyle = '#fff'; g.strokeRect(a, b, s, s); }
    }
    for (const f of st.factions) {
      if (terrain[f.y * W + f.x] < 0) continue;
      const [sx, sy] = toScreen(f.x, f.y - 5);
      g.fillStyle = '#000a'; g.fillText(f.name, sx + 1, sy + 1);
      g.fillStyle = f.rel >= 60 ? '#9be08f' : f.rel < -20 ? '#ff8a80' : '#f6d9a8';
      g.fillText(f.name, sx, sy);
    }
    if (st.artifact.x != null) {
      const bob = Math.sin(now / 200) * 0.15;
      const held = st.artifact.colony >= 0;
      draw(ARTIFACT, st.artifact.x + (held ? 0.35 : 0), st.artifact.y - (held ? 0.7 : 0) + bob);
    }
    for (const f of st.foes) {
      draw(FOE[f.kind], f.x, f.y);
      const [sx, sy] = toScreen(f.x - 0.4, f.y - 0.65);
      g.fillStyle = '#000a'; g.fillRect(sx, sy, s * 0.8, 3);
      g.fillStyle = '#e0524d'; g.fillRect(sx, sy, (s * 0.8 * f.hp) / 100, 3);
    }
    g.strokeStyle = '#ffe9a0';
    g.lineWidth = 2;
    for (const [x1, y1, x2, y2] of st.shots) { g.beginPath(); g.moveTo(...toScreen(x1, y1)); g.lineTo(...toScreen(x2, y2)); g.stroke(); }
    g.lineWidth = 1;
    if (st.sky === 'rain' || st.sky === 'storm' || st.sky === 'snow') {
      const snow = st.sky === 'snow';
      g.fillStyle = snow ? '#ffffffcc' : '#a8c4e899';
      for (let k = 0; k < 160; k++) {
        const x = (k * 97 + now * (snow ? 0.02 : 0.25)) % cv.width, y = (k * 211 + now * (snow ? 0.05 : 0.9)) % cv.height;
        g.fillRect(x, y, snow ? 3 : 1, snow ? 3 : 8);
      }
    }
    if (st.sky === 'fog') { g.fillStyle = 'rgba(200,205,210,.18)'; g.fillRect(0, 0, cv.width, cv.height); }
    if (st.night) { g.fillStyle = 'rgba(10,16,50,.35)'; g.fillRect(0, 0, cv.width, cv.height); }
  }
  if (drag) {
    const [ax, ay] = toScreen(Math.min(drag.a[0], drag.b[0]) - 0.5, Math.min(drag.a[1], drag.b[1]) - 0.5);
    g.strokeStyle = '#fff';
    g.strokeRect(ax, ay, (Math.abs(drag.a[0] - drag.b[0]) + 1) * s, (Math.abs(drag.a[1] - drag.b[1]) + 1) * s);
  }
  g.textAlign = 'left';
  g.fillStyle = '#fff8';
  g.fillText(`v${VERSION.n}`, 8, cv.height - 46);
}
requestAnimationFrame(frame);

const MINI = ['#5d8c46', '#46703a', '#8d7350', '#d8e0e6', '#cdb67c', '#3a6ea5', '#5a5650'];
const HEX = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const MINI_RGB = MINI.map(HEX), COLOR_RGB = COLORS.map(HEX);
let miniImg;
function drawMini() {
  miniImg ??= mg.createImageData(W, H);
  const d = miniImg.data;
  for (let i = 0; i < W * H; i++) {
    const rgb = terrain[i] < 0 ? [11, 12, 15] : owner[i] >= 0 ? COLOR_RGB[owner[i]] : MINI_RGB[terrain[i]];
    d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = 255;
  }
  mg.putImageData(miniImg, 0, 0);
  for (const p of [...st.mine.map((q) => ({ ...q, c: me })), ...st.others]) {
    mg.fillStyle = p.c === me ? '#fff' : COLORS[p.c];
    mg.fillRect(p.x - 1, p.y - 1, 3, 3);
  }
  mg.fillStyle = '#e0524d';
  for (const f of st.foes) mg.fillRect(f.x - 1, f.y - 1, 3, 3);
  mg.fillStyle = '#f6d9a8';
  for (const f of st.factions) if (terrain[f.y * W + f.x] >= 0) mg.fillRect(f.x - 2, f.y - 2, 5, 5);
  if (st.artifact.x != null) { mg.fillStyle = '#5ad7ff'; mg.fillRect(st.artifact.x - 2, st.artifact.y - 2, 5, 5); }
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
  drag = { a: cell, b: cell, at: toWorld(e.clientX, e.clientY), add: e.shiftKey };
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
// правая кнопка по врагу или чужой постройке: атаковать, иначе идти
function command(e) {
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  const [x, y] = cellAt(e.clientX, e.clientY);
  const squad = st.mine.filter((p) => group.has(p.id));
  if (!squad.length) return setTool('select');
  const near = (u) => Math.abs(u.x - wx) < 0.8 && Math.abs(u.y - wy) < 0.8;
  const enemy = st.foes.find(near) || st.others.find(near);
  const at = y * W + x;
  const drafted = squad.filter((p) => p.drafted).map((p) => p.id);
  if (drafted.length && enemy) return send({ t: 'attack', ids: drafted, unit: enemy.id });
  if (drafted.length && owner[at] >= 0 && owner[at] !== me) return send({ t: 'attack', ids: drafted, cell: at });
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
  if (tool === 'select') {
    if (!st) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const inBox = (p) => p.x >= Math.min(at[0], wx) - 0.6 && p.x <= Math.max(at[0], wx) + 0.6 && p.y >= Math.min(at[1], wy) - 0.6 && p.y <= Math.max(at[1], wy) + 0.6;
    const found = st.mine.filter(inBox).map((p) => p.id);
    group = new Set(add ? [...group, ...found] : found);
    sel = found[0] ?? null;
    if (found.length && tab === 'Приказы') openTab(tab);
    hud();
    return;
  }
  const cells = area(a, b);
  if (cells.length > 400) return toast('Слишком большая область');
  if (['mark', 'hunt', 'cancel'].includes(tool)) send({ t: tool, cells });
  else send({ t: 'build', kind: tool, cells });
};
cv.onwheel = (e) => { cam.z = Math.max(1, Math.min(4, cam.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); };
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
  }
  if (e.code === 'Space') { e.preventDefault(); send({ t: 'pause' }); }
  if (e.code === 'Escape') { sel = null; group.clear(); if (tab) openTab(tab); else if (st) { setTool('select'); hud(); } }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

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
$('create').onclick = () => enter({ t: 'create', name: myName() });
$('join').onclick = () => enter({ t: 'join', code: $('code').value, name: myName() });
$('code').onkeydown = (e) => e.key === 'Enter' && $('join').click();
$('start').onclick = () => send({ t: 'start' });
$('pause').onclick = () => send({ t: 'pause' });
$('copy').onclick = () => navigator.clipboard?.writeText($('roomcode').textContent).then(() => toast('Код скопирован'), () => {});
$('leave').onclick = () => {
  send({ t: 'leave' });
  sessionStorage.removeItem('piski');
  $('lobby').hidden = true;
  $('home').hidden = false;
};

// список комнат обновляется, пока открыто меню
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
if (saved()) connect();
