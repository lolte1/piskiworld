// Рассказчик: следит за силой колонии и выбирает события
import { WEAPONS, spawnFoes } from './combat.js';
import { O, W } from './world.js';
import { raidersHostile } from './diplo.js';

export const OFFERS = [
  { text: 'Продать 20 дерева за 10 монет', give: { wood: 20 }, get: { coins: 10 } },
  { text: 'Продать 10 еды за 12 монет', give: { raw: 10 }, get: { coins: 12 } },
  { text: 'Купить 10 металла за 20 монет', give: { coins: 20 }, get: { metal: 10 } },
  { text: 'Купить 4 компонента за 16 монет', give: { coins: 16 }, get: { parts: 4 } },
  { text: 'Купить 5 блюд за 12 монет', give: { coins: 12 }, get: { meal: 5 } },
  { text: 'Купить винтовку за 60 монет', give: { coins: 60 }, weapon: 'rifle' },
];

export function strength(g, c) {
  let s = 0;
  for (const p of c.colonists) if (!p.dead && !p.prisoner) s += (p.hp / 100) * (1 + WEAPONS[p.weapon].tier * 0.6);
  for (const i of g.devices.keys()) if (g.owner[i] === c.id) s += g.obj[i] === O.TURRET || g.obj[i] === O.CANNON ? 1 : 0.2;
  return s;
}

const alive = (c) => c.colonists.filter((p) => !p.dead && !p.prisoner);
const size = (g, c) => Math.max(1, Math.min(8, Math.round(strength(g, c) * 0.4 + g.time / 1200)));

export const EVENTS = {
  raid(g, c) {
    const n = size(g, c);
    spawnFoes(g, c, Array.from({ length: n }, (_, i) => (i % 3 === 2 ? 'archer' : 'bandit')));
    return `Набег Ржавых братьев: ${n}`;
  },
  robots(g, c) {
    const n = size(g, c);
    const kinds = ['cutter', 'sniper', 'ram', 'hulk'];
    spawnFoes(g, c, Array.from({ length: Math.max(1, n - 1) }, (_, i) => kinds[i % kinds.length]));
    return 'Приближаются ржавые машины';
  },
  stampede(g, c) {
    spawnFoes(g, c, Array(2 + size(g, c)).fill('beast'));
    return 'Нашествие бешеных зверей';
  },
  epidemic(g, c) {
    const sick = alive(c).filter((_, i) => i % 2 === 0);
    for (const p of sick) p.sick = 90;
    return `Эпидемия, заболело: ${sick.length}`;
  },
  cold(g, c) {
    c.frost = g.time + 90;
    return g.season === 1 ? 'Засуха: грядки не растут' : 'Заморозки: грядки не растут';
  },
  flare(g, c) {
    c.flare = g.time + 60;
    return 'Солнечная вспышка: турели и пушки отключены';
  },
  caravan(g, c) {
    c.caravan = g.time + 90;
    return 'Прибыл караван';
  },
  drop(g, c) {
    g.receive(c, { meal: 6, metal: 10, wood: 20, parts: 3 });
    return 'Сброшены припасы: блюда, металл, дерево, компоненты';
  },
  refugee(g, c) {
    const p = g.addColonist(c, c.spawn.x, c.spawn.y);
    return `Беженец просится к вам: ${p.name}`;
  },
};

const BAD = ['raid', 'robots', 'stampede', 'epidemic', 'cold', 'flare', 'raid', 'robots'];
const GOOD = ['caravan', 'drop', 'refugee', 'caravan'];

export function tickStory(g, c) {
  if (g.time < c.nextEvent) return;
  c.nextEvent = g.time + 150 + g.r() * 90;
  const people = alive(c).length;
  if (!people) return;
  const weak = people < 2 || alive(c).reduce((s, p) => s + p.hp, 0) / people < 50;
  const list = weak || g.r() < 0.35 ? GOOD : BAD;
  let kind = list[(g.r() * list.length) | 0];
  if (kind === 'refugee' && people >= 8) kind = 'drop';
  if (kind === 'robots' && g.time < 600) kind = 'raid';
  if (kind === 'raid' && !raidersHostile(g, c)) kind = g.time < 600 ? 'stampede' : 'robots';
  g.say(c, EVENTS[kind](g, c));
}
