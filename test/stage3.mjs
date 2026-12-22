import assert from 'node:assert';
import { Game, DT } from '../game/sim.js';
import { ARTIFACT_AT, results, FACTION_KINDS } from '../game/diplo.js';
import { W, O } from '../game/world.js';

const run = (g, s) => { for (let n = 0; n < s / DT; n++) { g.tick(); g.changed.clear(); g.shots = []; } };
const fresh = (n = 3) => { const g = new Game(Array.from({ length: n }, (_, i) => `p${i}`), 5); for (const c of g.colonies) c.nextEvent = 1e9; return g; };

// наука: закрытое не строится, стол исследований двигает прогресс, исследованное открывается
let g = fresh(); let c = g.colonies[0];
assert.match(g.command(0, { t: 'build', kind: 'turret', cells: [c.spawn.y * W + c.spawn.x + 3] }), /Кузнечное/);
assert.match(g.command(0, { t: 'tech', id: 'gunsmith' }), /Кузнечное/);
g.command(0, { t: 'tech', id: 'bows' });
g.set((c.spawn.y - 2) * W + c.spawn.x, O.BENCH, 0);
for (const p of c.colonists) for (const w of Object.keys(p.prio)) p.prio[w] = w === 'research' ? 1 : 0;
run(g, 90);
assert(c.tech.done.has('bows'), 'луки не изучены');
console.log('наука: OK, очков', c.tech.points);

// дрон: только после науки, собирается в мастерской, сражается и не ест
assert.match(g.command(0, { t: 'craft', kind: 'drone' }), /исследование/);
g.time = 0;
for (const t of ['smith', 'gunsmith', 'laser', 'robots']) c.tech.done.add(t);
g.receive(c, { metal: 100, parts: 20 });
g.set((c.spawn.y - 2) * W + c.spawn.x + 2, O.FORGE3, 0);
g.set((c.spawn.y - 2) * W + c.spawn.x + 3, O.SOLAR, 0);
for (const p of c.colonists) p.prio.craft = 1;
g.command(0, { t: 'craft', kind: 'drone' });
run(g, 90);
const drone = c.colonists.find((p) => p.bot === 'drone');
assert(drone, 'дрон не собран');
run(g, 30);
assert.equal(drone.food, 100);
console.log('дрон: OK', drone.name, drone.weapon);

// союз: оба согласны, война запрещена, общий обзор, передача ресурсов
g = fresh(); const [a, b, x] = g.colonies;
g.command(0, { t: 'ally', target: 1 });
assert(!g.allies.size);
g.command(1, { t: 'ally', target: 0 });
assert(g.allies.size === 1);
assert.match(g.command(0, { t: 'war', target: 1 }), /союз/);
run(g, 2);
g.command(0, { t: 'give', target: 1, res: 'wood', n: 25 });
assert.equal(b.stock.wood, 105);
g.command(0, { t: 'give', target: 1, res: 'wood', n: 1e9 });
g.command(0, { t: 'give', target: 1, res: '__proto__', n: 5 });
assert.equal(a.stock.wood, 55);
g.command(0, { t: 'unally', target: 1 });
assert(!g.allies.size);
console.log('союз и передача: OK');

// фракции: подарки, торговля, наёмники уходят через 2 минуты
g = fresh(); c = g.colonies[0];
const guild = g.factions[0];
c.stock.coins = 200;
for (let k = 0; k < 7; k++) g.command(0, { t: 'fgift', f: 0, res: 'coins' });
assert(guild.rel[0] >= 60, `отношения ${guild.rel[0]}`);
g.command(0, { t: 'ftrade', f: 0, offer: FACTION_KINDS.traders.offers.findIndex((o) => o.weapon === 'rifle') });
assert(c.weapons.includes('rifle'));
g.command(0, { t: 'fhelp', f: 0 });
assert.equal(c.colonists.filter((p) => p.bot === 'merc').length, 3);
assert.match(g.command(0, { t: 'fhelp', f: 0 }), /через/);
run(g, 125);
assert.equal(c.colonists.filter((p) => p.bot === 'merc' && !p.dead).length, 0);
assert.match(g.command(0, { t: 'ftrade', f: 2, offer: 0 }) ?? 'нет торговли', /нет торговли/);
console.log('фракции: OK, отношения с гильдией', guild.rel[0]);

// артефакт: Клинок предтеч падает в центре, поднявший получает оружие, раненый роняет
g = fresh(); const [a2] = g.colonies;
g.time = ARTIFACT_AT - 1;
run(g, 2);
assert(g.artifact);
const hero = a2.colonists[0];
hero.weapon = 'spear';
for (const q of a2.colonists) q.order = { t: 1e9 };
hero.x = g.artifact.x; hero.y = g.artifact.y; hero.path = [];
run(g, 1);
assert.equal(hero.weapon, 'relic');
assert(a2.weapons.includes('spear') || a2.colonists.some((q) => q.weapon === 'spear'), 'старое оружие пропало');
hero.downed = true; hero.hp = 10;
run(g, 1);
assert.equal(g.artifact.colony, -1, 'клинок не упал');
assert.equal(hero.weapon, 'fist');
console.log('артефакт: OK, итоги', results(g).map((r) => `${r.name}:${r.score}`).join(', '));

// переработка металлолома и добыча деталей
g = fresh(); c = g.colonies[0];
g.receive(c, { scrap: 20 });
g.set((c.spawn.y - 2) * W + c.spawn.x + 2, O.RECYCLER, 0);
for (const p of c.colonists) for (const w of Object.keys(p.prio)) p.prio[w] = w === 'craft' ? 1 : 0;
g.command(0, { t: 'craft', kind: 'recycle' }); g.command(0, { t: 'craft', kind: 'recycle' });
const parts0 = c.stock.parts;
for (const p of c.colonists) p.prio.haul = 1;
run(g, 90);
assert.equal(c.stock.scrap, 0); assert.equal(c.stock.parts, parts0 + 4);
console.log('переработка: OK, компоненты', parts0, '->', c.stock.parts);

// час игры на 8 колоний со всеми системами
g = new Game(Array.from({ length: 8 }, (_, i) => `p${i}`), 9);
let sum = 0, max = 0;
for (let i = 0; i < 3600 / DT; i++) { const t = performance.now(); g.tick(); const d = performance.now() - t; sum += d; max = Math.max(max, d); g.changed.clear(); g.shots = []; }
console.log(`час со всеми системами: тик ${(sum / 36000).toFixed(2)} мс, максимум ${max.toFixed(0)} мс`);
console.log('OK');
