// Этап 3: исследования, боты-фракции, союзы игроков, артефакт и итоги партии
import { W, O, VILLAGES, CENTER } from './world.js';
import { walkable } from './path.js';
import { DT } from './const.js';
import { RECIPES } from './crafts.js';

// ---------- исследования ----------
export const TECH = {
  tools: { name: 'Инструменты', cost: 60, need: [], text: 'добыча и стройка быстрее на четверть' },
  agro: { name: 'Агрономия', cost: 80, need: [], text: 'урожай зреет в полтора раза быстрее' },
  bows: { name: 'Луки', cost: 50, need: [], text: 'луки на верстаке' },
  medicine: { name: 'Медицина', cost: 90, need: [], text: 'раны и болезни проходят вдвое быстрее' },
  smith: { name: 'Кузнечное дело', cost: 120, need: [], text: 'Кузня I: мечи и винтовки; турели' },
  gunsmith: { name: 'Оружейное дело', cost: 160, need: ['smith'], text: 'Кузня II: дробовики и снайперские винтовки' },
  artillery: { name: 'Артиллерия', cost: 160, need: ['smith'], text: 'пушки и мины' },
  laser: { name: 'Лазеры', cost: 220, need: ['gunsmith'], text: 'Кузня III: лазеры' },
  robots: { name: 'Боевые дроны', cost: 260, need: ['laser'], text: 'дроны на Кузне III' },
};
// что открывает наука: постройки и задания
export const NEEDS_TECH = { turret: 'smith', cannon: 'artillery', mine_: 'artillery', forge1: 'smith', forge2: 'gunsmith', forge3: 'laser', bow: 'bows', drone: 'robots' };
const BENCH_TECH = { [O.FORGE1]: 'smith', [O.FORGE2]: 'gunsmith', [O.FORGE3]: 'laser' };

export const has = (c, tech) => !tech || c.tech.done.has(tech);
export function lockedBy(c, thing) {
  for (const t of [NEEDS_TECH[thing], Object.hasOwn(RECIPES, thing) && BENCH_TECH[RECIPES[thing].bench]]) {
    if (t && !has(c, t)) return `Нужно исследование: ${TECH[t].name}`;
  }
  return null;
}

export function pickTech(g, c, id) {
  const t = TECH[id];
  if (!Object.hasOwn(TECH, id) || c.tech.done.has(id)) return;
  if (!t.need.every((n) => c.tech.done.has(n))) return `Сначала: ${t.need.map((n) => TECH[n].name).join(', ')}`;
  c.tech.current = id;
}

export function research(g, c, amount) {
  const id = c.tech.current;
  if (!id) return;
  c.tech.points[id] = (c.tech.points[id] || 0) + amount;
  if (c.tech.points[id] < TECH[id].cost) return;
  c.tech.done.add(id);
  c.tech.current = null;
  g.say(c, `Исследовано: ${TECH[id].name}`);
}

// ---------- боты-фракции ----------
export const FACTION_KINDS = {
  traders: {
    base: 10, offers: [
      { text: 'Продать 10 металла за 15 монет', give: { metal: 10 }, get: { coins: 15 } },
      { text: 'Продать 30 дерева за 12 монет', give: { wood: 30 }, get: { coins: 12 } },
      { text: 'Купить 15 металла за 25 монет', give: { coins: 25 }, get: { metal: 15 } },
      { text: 'Купить 5 компонентов за 20 монет', give: { coins: 20 }, get: { parts: 5 } },
      { text: 'Купить 12 ткани за 15 монет', give: { coins: 15 }, get: { cloth: 12 } },
      { text: 'Продать 20 металлолома за 10 монет', give: { scrap: 20 }, get: { coins: 10 } },
      { text: 'Купить винтовку за 50 монет', give: { coins: 50 }, weapon: 'rifle' },
      { text: 'Купить лазер за 110 монет', give: { coins: 110 }, weapon: 'laser' },
      { text: 'Купить протез за 45 монет', give: { coins: 45 }, prosthesis: 1 },
    ],
  },
  farmers: {
    base: 20, offers: [
      { text: 'Продать 20 дерева за 8 монет', give: { wood: 20 }, get: { coins: 8 } },
      { text: 'Продать 20 камня за 8 монет', give: { stone: 20 }, get: { coins: 8 } },
      { text: 'Купить 10 сырой еды за 6 монет', give: { coins: 6 }, get: { raw: 10 } },
      { text: 'Купить 6 блюд за 10 монет', give: { coins: 10 }, get: { meal: 6 } },
      { text: 'Купить 8 ткани за 8 монет', give: { coins: 8 }, get: { cloth: 8 } },
    ],
  },
  raiders: {
    base: -40, minTrade: 30, offers: [
      { text: 'Купить винтовку за 40 монет', give: { coins: 40 }, weapon: 'rifle' },
      { text: 'Купить 6 компонентов за 30 монет', give: { coins: 30 }, get: { parts: 6 } },
      { text: 'Продать 10 блюд за 15 монет', give: { meal: 10 }, get: { coins: 15 } },
    ],
  },
};
const FACTION_LIST = [
  { name: 'Гильдия Сорго', kind: 'traders' },
  { name: 'Общинники долины', kind: 'farmers' },
  { name: 'Ржавые братья', kind: 'raiders' },
];
// подарок и сколько он прибавляет к отношениям
export const GIFTS = { wood: [20, 4], stone: [20, 4], metal: [10, 6], parts: [3, 7], meal: [6, 6], coins: [10, 8] };

export function makeFactions(g) {
  g.factions = FACTION_LIST.map((f, id) => ({
    id, ...f, at: VILLAGES[id], rel: g.colonies.map(() => FACTION_KINDS[f.kind].base), help: g.colonies.map(() => 0),
  }));
}

export const ALLY_REL = 60;
const relText = (v) => (v >= ALLY_REL ? 'союзники' : v >= 0 ? 'нейтральны' : v > -40 ? 'недовольны' : 'враги');
export const canTrade = (f, v) => v >= (FACTION_KINDS[f.kind].minTrade ?? 0);
export const raidersHostile = (g, c) => g.factions.some((f) => f.kind === 'raiders' && f.rel[c.id] < -20);

function shift(f, cid, n) { f.rel[cid] = Math.max(-100, Math.min(100, f.rel[cid] + n)); }

export function factionCommand(g, c, m) {
  const f = Number.isInteger(m.f) ? g.factions[m.f] : null;
  if (!f) return;
  const rel = f.rel[c.id];
  if (m.t === 'fgift') {
    const gift = Object.hasOwn(GIFTS, m.res) ? GIFTS[m.res] : null;
    if (!gift) return;
    if (c.stock[m.res] < gift[0]) return 'Не хватает на подарок';
    g.take(c, { [m.res]: gift[0] });
    shift(f, c.id, gift[1]);
    g.say(c, `${f.name}: ${relText(f.rel[c.id])} (${f.rel[c.id]})`);
  } else if (m.t === 'ftrade') {
    const o = Number.isInteger(m.offer) ? FACTION_KINDS[f.kind].offers[m.offer] : null;
    if (!o || !canTrade(f, rel)) return;
    if (!Object.entries(o.give).every(([r, n]) => c.stock[r] >= n)) return 'Не хватает на сделку';
    g.take(c, o.give);
    g.receive(c, o.get || {});
    if (o.weapon) c.weapons.push(o.weapon);
    if (o.prosthesis) c.prosthetics++;
    shift(f, c.id, 1);
  } else if (m.t === 'fhelp') {
    if (f.help[c.id] > g.time) return `Помощь будет через ${Math.ceil(f.help[c.id] - g.time)} с`;
    if (rel < ALLY_REL) return 'Помогают только союзники';
    f.help[c.id] = g.time + 300;
    shift(f, c.id, -15);
    for (let k = 0; k < 3; k++) g.addBot(c, 'merc');
    g.say(c, `${f.name} прислали наёмников на 2 минуты`);
  }
}

function tickFactions(g) {
  // раз в минуту отношения понемногу возвращаются к обычным
  if (Math.round(g.time / DT) % 600 !== 0) return;
  for (const f of g.factions) {
    const base = FACTION_KINDS[f.kind].base;
    f.rel.forEach((v, i) => { if (v !== base) f.rel[i] = v + Math.sign(base - v); });
  }
}

// ---------- союзы и передачи между игроками ----------
export const allied = (g, a, b) => a !== b && g.allies.has(a < b ? `${a}-${b}` : `${b}-${a}`);
const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function playerCommand(g, c, m) {
  const k = Number.isInteger(m.target) ? g.colonies[m.target] : null;
  if (!k || k === c) return;
  if (m.t === 'ally') {
    if (g.wars.has(key(c.id, k.id))) return 'Сейчас между вами война';
    if (allied(g, c.id, k.id)) return;
    if (c.proposals.has(k.id)) {
      c.proposals.delete(k.id);
      g.allies.add(key(c.id, k.id));
      g.say(c, `Союз с ${k.name}`);
      g.say(k, `Союз с ${c.name}`);
    } else {
      k.proposals.add(c.id);
      g.say(k, `${c.name} предлагает союз`);
      g.say(c, `Предложение союза отправлено: ${k.name}`);
    }
  } else if (m.t === 'unally') {
    k.proposals.delete(c.id);
    if (!g.allies.delete(key(c.id, k.id))) return;
    g.say(c, `Союз с ${k.name} разорван`);
    g.say(k, `${c.name} разорвал союз`);
  } else if (m.t === 'give') {
    const n = Math.floor(Number(m.n));
    if (!Object.hasOwn(c.stock, m.res) || !(n > 0) || n > 1000) return;
    if (g.wars.has(key(c.id, k.id))) return 'Нельзя передавать врагу';
    if (c.stock[m.res] < n) return 'Не хватает';
    g.take(c, { [m.res]: n });
    g.receive(k, { [m.res]: n });
    g.say(k, `${c.name} передал вам: ${RES_NAME[m.res]} ${n}`);
    g.say(c, `Передано ${k.name}: ${RES_NAME[m.res]} ${n}`);
  }
}
export const RES_NAME = { wood: 'дерево', stone: 'камень', metal: 'металл', parts: 'компоненты', scrap: 'металлолом', cloth: 'ткань', raw: 'сырая еда', meal: 'блюда', coins: 'монеты' };

// ---------- артефакт: Клинок предтеч, сильнейшее оружие ближнего боя ----------
export const ARTIFACT_AT = 2400;

function everyone(g, text) { for (const c of g.colonies) g.say(c, text); }

function tickArtifact(g) {
  if (!g.artifact) {
    if (Math.abs(g.time - (ARTIFACT_AT - 120)) < DT / 2) everyone(g, 'Через 2 минуты в центре карты упадёт капсула предтеч');
    if (g.time < ARTIFACT_AT) return;
    let at = CENTER.y * W + CENTER.x;
    for (let r = 0; r < 10 && !walkable(g.terrain, g.obj, at); r++) at += 1;
    g.artifact = { x: at % W, y: (at / W) | 0, holder: 0, colony: -1 };
    g.fx.push(['boom', at % W, (at / W) | 0]);
    everyone(g, 'В центре карты упала капсула. Внутри Клинок предтеч');
    return;
  }
  const a = g.artifact;
  if (a.holder) {
    let owner = null, p = null;
    for (const c of g.colonies) for (const q of c.colonists) if (q.id === a.holder) { owner = c; p = q; }
    if (!p || p.dead || p.downed || p.prisoner || p.weapon !== 'relic') {
      if (p) { a.x = Math.round(p.x); a.y = Math.round(p.y); if (p.weapon === 'relic') p.weapon = 'fist'; }
      a.holder = 0;
      a.colony = -1;
      everyone(g, 'Клинок предтеч упал на землю');
      return;
    }
    a.x = p.x; a.y = p.y; a.colony = owner.id;
    return;
  }
  for (const c of g.colonies) for (const p of c.colonists) {
    if (p.dead || p.downed || p.prisoner || p.bot || Math.hypot(p.x - a.x, p.y - a.y) > 0.9) continue;
    if (p.weapon !== 'fist') c.weapons.push(p.weapon);
    p.weapon = 'relic';
    a.holder = p.id;
    a.colony = c.id;
    everyone(g, `${p.name} (${c.name}) поднял Клинок предтеч`);
    return;
  }
}

export function tickDiplo(g) {
  tickFactions(g);
  tickArtifact(g);
}

// ---------- итоги ----------
export function results(g) {
  return g.colonies.map((c) => {
    const people = c.colonists.filter((p) => !p.dead && !p.prisoner && !p.bot).length;
    let built = 0;
    for (const set of c.places.values()) built += set.size;
    const stock = Object.values(c.stock).reduce((a, b) => a + b, 0);
    const relic = g.artifact?.colony === c.id ? 100 : 0;
    const score = people * 50 + built * 2 + c.tech.done.size * 30 + relic + Math.floor(stock / 10);
    return { id: c.id, name: c.name, score, people, tech: c.tech.done.size, relic: !!relic };
  }).sort((a, b) => b.score - a.score).map((r, n) => ({ ...r, win: n === 0 }));
}
