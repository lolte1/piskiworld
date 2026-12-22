// Задания на станках: оружие, дроны, переработка металлолома
import { O } from './world.js';

export const BENCH_NAME = {
  [O.WORKSHOP]: 'Верстак',
  [O.FORGE1]: 'Кузня I',
  [O.FORGE2]: 'Кузня II',
  [O.FORGE3]: 'Кузня III',
  [O.RECYCLER]: 'Станок переработки',
  [O.TAILOR]: 'Швейный стол',
};

// bench: на каком станке; tech: что нужно изучить сверх самого станка; work: сколько секунд работы при навыке 3
export const RECIPES = {
  spear: { name: 'Копьё', bench: O.WORKSHOP, cost: { wood: 10 }, work: 8 },
  bow: { name: 'Лук', bench: O.WORKSHOP, tech: 'bows', cost: { wood: 15 }, work: 10 },
  sword: { name: 'Меч', bench: O.FORGE1, cost: { metal: 15, parts: 1 }, work: 14 },
  rifle: { name: 'Винтовка', bench: O.FORGE1, cost: { metal: 20, wood: 5, parts: 2 }, work: 18 },
  shotgun: { name: 'Дробовик', bench: O.FORGE2, cost: { metal: 25, parts: 4 }, work: 20 },
  sniper: { name: 'Снайперская винтовка', bench: O.FORGE2, cost: { metal: 30, wood: 5, parts: 4 }, work: 24 },
  laser: { name: 'Лазер', bench: O.FORGE3, cost: { metal: 30, parts: 6 }, work: 26 },
  drone: { name: 'Боевой дрон', bench: O.FORGE3, tech: 'robots', cost: { metal: 60, parts: 15 }, work: 34, unit: true },
  jacket: { name: 'Куртка', bench: O.TAILOR, cost: { cloth: 6 }, work: 14, clothes: true },
  parka: { name: 'Парка', bench: O.TAILOR, cost: { cloth: 12 }, work: 22, clothes: true },
  vest: { name: 'Бронежилет', bench: O.FORGE1, cost: { metal: 12, parts: 2 }, work: 18, clothes: true },
  prosthesis: { name: 'Протез', bench: O.FORGE2, cost: { metal: 15, parts: 4 }, work: 20, prosthesis: true },
  recycle: { name: 'Переработать 10 металлолома', bench: O.RECYCLER, cost: { scrap: 10 }, work: 8, out: { metal: 3, parts: 2 } },
};
