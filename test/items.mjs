import assert from 'node:assert';
import { Game, DT } from '../game/sim.js';
import { W, O } from '../game/world.js';

const run = (g, s) => { for (let n = 0; n < s / DT; n++) { g.tick(); g.changed.clear(); g.itemsChanged.clear(); g.shots = []; g.fx = []; } };
const fresh = () => { const g = new Game(['a', 'b'], 21); for (const c of g.colonies) c.nextEvent = 1e9; return g; };
// запасы всегда равны сумме вещей на складах колонии
function check(g) {
  for (const c of g.colonies) {
    const sum = {};
    for (const i of c.zoneCells) { const it = g.items.get(i); if (it) sum[it.r] = (sum[it.r] || 0) + it.n; }
    for (const r of ['wood', 'stone', 'metal', 'parts', 'scrap', 'raw', 'meal']) assert.equal(c.stock[r], sum[r] || 0, `${c.name} ${r}: ${c.stock[r]} != ${sum[r] || 0}`);
  }
}

// срубленное падает на землю и уносится на склад
let g = fresh(); let c = g.colonies[0];
const trees = [];
for (let i = 0; i < W * W; i++) if (g.obj[i] === O.TREE && Math.hypot((i % W) - c.spawn.x, ((i / W) | 0) - c.spawn.y) < 9) trees.push(i);
const wood0 = c.stock.wood;
g.command(0, { t: 'mark', cells: trees.slice(0, 4) });
run(g, 90);
check(g);
assert(c.stock.wood >= wood0 + 40, `дерево ${wood0} -> ${c.stock.wood}`);
console.log('рубка и переноска: OK', wood0, '->', c.stock.wood);

// запрет: запрещённое не уносят
const drop = (c.spawn.y - 6) * W + c.spawn.x;
g.place('stone', 20, c.spawn.x, c.spawn.y - 6, 0);
const cell = [...g.items].find(([i, it]) => it.r === 'stone' && g.zone[i] < 0)[0];
g.command(0, { t: 'forbid', cells: [cell] });
run(g, 40);
assert(g.items.get(cell)?.forbid, 'запрещённое унесли');
g.command(0, { t: 'allow', cells: [cell] });
run(g, 40);
assert(!g.items.has(cell), 'разрешённое не унесли');
check(g);
console.log('запрет и разрешение: OK');

// стройка тратит со склада, снос возвращает на землю
const stone = c.stock.stone;
const wallCells = [0, 1, 2].map((k) => (c.spawn.y - 3) * W + c.spawn.x + 3 + k);
g.command(0, { t: 'build', kind: 'swall', cells: wallCells });
run(g, 40);
assert(wallCells.every((i) => g.obj[i] === O.SWALL));
assert.equal(c.stock.stone, stone - 12);
check(g);
console.log('стройка со склада: OK');

// материалы несут на площадку; при отмене они остаются лежать рядом
const site = (c.spawn.y - 8) * W + c.spawn.x + 1;
g.command(0, { t: 'build', kind: 'bed', cells: [site] });
let saw = false;
for (let n = 0; n < 300 && !saw; n++) { g.tick(); saw = c.colonists.some((q) => q.job?.type === 'deliver' && q.carry); }
assert(saw, 'никто не несёт материалы');
for (let n = 0; n < 200 && !(c.jobs.get(site)?.got?.wood >= 15); n++) g.tick();
const woodBefore = c.stock.wood;
g.command(0, { t: 'cancel', cells: [site] });
const dropped = [...g.items].filter(([i, it]) => it.r === 'wood' && g.zone[i] < 0 && Math.hypot((i % W) - (site % W), ((i / W) | 0) - ((site / W) | 0)) < 4).reduce((a, [, it]) => a + it.n, 0);
assert(dropped >= 15, `материалы пропали: ${dropped}`);
run(g, 40);
assert(c.stock.wood >= woodBefore + 15, 'брошенное не вернули на склад');
check(g);
console.log('материалы на стройку: OK');

// тело хоронят в могилу
const grave = (c.spawn.y - 5) * W + c.spawn.x - 3;
g.command(0, { t: 'build', kind: 'grave', cells: [grave] });
run(g, 20);
g.kill(c, c.colonists[2], 'погибает');
run(g, 60);
assert.equal(g.obj[grave], O.GRAVE_FULL, 'не похоронили');
console.log('похороны: OK');

// электросеть: солнце + провод + лампа; ночью без аккумулятора лампа гаснет
g = fresh(); c = g.colonies[0];
c.tech.done.add('smith');
g.receive(c, { metal: 60, parts: 10 });
const y = c.spawn.y - 7, x = c.spawn.x - 2;
g.set(y * W + x, O.SOLAR, 0);
for (let k = 1; k <= 3; k++) { g.wire[y * W + x + k] = 1; g.wireOwner[y * W + x + k] = 0; }
g.set(y * W + x + 4, O.LAMP, 0);
g.time = 10; run(g, 2);
assert.equal(g.powered[y * W + x + 4], 1, 'лампа без тока днём');
g.time = 240 * 0.7; run(g, 3);
assert(g.night && !g.powered[y * W + x + 4], 'лампа горит ночью без аккумулятора');
g.set(y * W + x + 5, O.BATTERY, 0); g.charge.set(y * W + x + 5, 50);
run(g, 2);
assert.equal(g.powered[y * W + x + 4], 1, 'аккумулятор не питает');
console.log('электросеть: OK', c.power);

// час игры: инвариант запасов не ломается
g = new Game(Array.from({ length: 6 }, (_, i) => `p${i}`), 33);
for (let k = 0; k < 12; k++) { run(g, 300); check(g); }
console.log('час игры, запасы сходятся: OK, вещей на карте', g.items.size);
console.log('OK');
