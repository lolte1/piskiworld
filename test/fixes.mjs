// проверки найденных при ревью ошибок
import assert from 'node:assert';
import { Game, DT } from '../game/sim.js';
import { EVENTS } from '../game/events.js';
import { W, O, T } from '../game/world.js';

const run = (g, s) => { for (let n = 0; n < s / DT; n++) { g.tick(); g.changed.clear(); g.shots = []; } };
const fresh = (n = 2) => { const g = new Game(Array.from({ length: n }, (_, i) => `p${i}`), 11); for (const c of g.colonies) c.nextEvent = 1e9; return g; };

// 1. кривые команды не роняют игру
let g = fresh();
for (const m of [{ t: 'trade', offer: '__proto__' }, { t: 'trade', offer: 'constructor' }, { t: 'war', target: -1 }, { t: 'war', target: 99 },
  { t: 'build', kind: '__proto__', cells: [1] }, { t: 'craft', kind: 'toString' }, { t: 'prio', id: 1, work: 'constructor' }, { t: 'attack', ids: 'x' }, { t: 'move', id: 1, to: -5 }]) {
  g.command(0, m);
}
console.log('1. кривые команды: OK');

// 2. боец в бою отходит по приказу, даже если враг рядом
g = fresh();
const c = g.colonies[0], p = c.colonists[0];
for (const q of c.colonists) q.weapon = 'rifle';
g.command(0, { t: 'draft', ids: [p.id], on: true });
g.foes.push({ id: 999, kind: 'hulk', x: p.x + 4, y: p.y, hp: 9999, target: 0, path: [], cool: 99, think: 1e9, leave: 1e9 });
const to = (c.spawn.y) * W + c.spawn.x - 8;
g.command(0, { t: 'move', id: p.id, to });
run(g, 6);
assert(Math.abs(p.x - (c.spawn.x - 8)) < 1.5, `не отошёл: ${p.x}`);
console.log('2. отход в бою: OK');

// 3. закрытую стенами базу ломают, по воде не ходят
g = fresh();
const k = g.colonies[0];
const box = [];
for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === 3) box.push((k.spawn.y + dy) * W + k.spawn.x + dx);
for (const i of box) g.set(i, O.WALL, 0);
for (const q of k.colonists) { q.x = k.spawn.x; q.y = k.spawn.y; q.order = { t: 1e9 }; }
EVENTS.raid(g, k);
let wet = false;
for (let n = 0; n < 900; n++) { g.tick(); for (const f of g.foes) if (g.terrain[Math.round(f.y) * W + Math.round(f.x)] === T.WATER) wet = true; }
assert(!wet, 'враг прошёл по воде');
assert(box.some((i) => g.obj[i] !== O.WALL), 'стену не ломали');
console.log('3. штурм стен: OK');

// 4. урожай созревает и его собирают руками
g = fresh();
const h = g.colonies[0];
const farm = [-3, -2, -1].map((dx) => (h.spawn.y + 4) * W + h.spawn.x + dx);
for (const i of farm) g.set(i, O.FARM, 0);
const before = h.stock.raw;
run(g, 245);
assert(farm.some((i) => g.obj[i] === O.CROP) || h.stock.raw > before, 'не созрело');
run(g, 30);
assert(h.stock.raw > before - 3 && farm.every((i) => g.obj[i] === O.FARM || g.obj[i] === O.CROP));
console.log('4. урожай: OK', before, '->', h.stock.raw);

// 5. двое игроков стоят далеко друг от друга
g = fresh(2);
const [a, b] = g.colonies;
const d = Math.hypot(a.spawn.x - b.spawn.x, a.spawn.y - b.spawn.y);
assert(d > 100, `слишком близко: ${d}`);
console.log('5. старт двоих на расстоянии', Math.round(d), ': OK');

// 6. деревья не растут у построек
g = fresh();
const m = g.colonies[0];
for (let i = 0; i < W * W; i++) if (g.terrain[i] === T.FOREST && !g.obj[i] && Math.abs((i % W) - m.spawn.x) < 30 && Math.abs(((i / W) | 0) - m.spawn.y) < 30) { g.set(i, O.FLOOR, 0); }
const floors = m.places.get(O.FLOOR).size;
run(g, 600);
assert.equal(m.places.get(O.FLOOR).size, floors, 'дерево выросло на полу');
console.log('6. деревья на базе: OK');

// 7. снос возвращает половину
g = fresh();
const r = g.colonies[0], cell = (r.spawn.y + 2) * W + r.spawn.x + 2;
g.set(cell, O.BED, 0);
const wood = r.stock.wood;
g.command(0, { t: 'remove', cells: [cell] });
run(g, 45);
assert.equal(g.obj[cell], 0);
assert(r.stock.wood >= wood + 7, `${wood} -> ${r.stock.wood}`);
console.log('7. снос: OK');
console.log('OK');
