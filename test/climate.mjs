import assert from 'node:assert';
import { Game, DT } from '../game/sim.js';
import { hurt } from '../game/combat.js';
import { tempAt } from '../game/climate.js';
import { W, O } from '../game/world.js';

const run = (g, s) => { for (let n = 0; n < s / DT; n++) { g.tick(); g.changed.clear(); g.itemsChanged.clear(); g.shots = []; g.fx = []; } };
const fresh = () => { const g = new Game(['a', 'b'], 51); for (const c of g.colonies) c.nextEvent = 1e9; g.weather = 'clear'; g.nextWeather = 1e9; return g; };

// комната 5x4 под крышей зимой теплее улицы, с обогревателем — ещё теплее
let g = fresh(); let c = g.colonies[0];
g.time = 1920;   // зима, 8 утра
const x0 = c.spawn.x + 3, y0 = c.spawn.y - 8;
const cells = [];
for (let y = y0; y <= y0 + 5; y++) for (let x = x0; x <= x0 + 6; x++) cells.push(y * W + x);
for (const i of cells) { const x = i % W, y = (i / W) | 0; if (g.obj[i]) g.set(i, 0); if (x === x0 || x === x0 + 6 || y === y0 || y === y0 + 5) g.set(i, x === x0 + 3 && y === y0 + 5 ? O.DOOR : O.SWALL, 0); }
g.command(0, { t: 'roof', cells });
run(g, 6);
const inside = tempAt(g, x0 + 2, y0 + 2), outside = tempAt(g, x0 - 3, y0 + 2);
assert(g.rooms.length >= 1 && inside > outside + 5, `в комнате ${inside}, снаружи ${outside}`);
g.set((y0 + 1) * W + x0 + 1, O.HEATER, 0);
g.set((y0 + 1) * W + x0 + 2, O.SOLAR, 0);
g.wire[(y0 + 1) * W + x0 + 2] = 0;
run(g, 6);
const heated = tempAt(g, x0 + 3, y0 + 3);
assert(heated > inside, `обогреватель не греет: ${heated} <= ${inside}`);
console.log(`комната: снаружи ${outside}°, внутри ${inside}°, с обогревателем ${heated}°: OK`);

// без одежды зимой ночью мёрзнут, в парке — нет
g = fresh(); c = g.colonies[0];
g.time = 1920 + 240 * 0.65;
const [bare, warm] = c.colonists;
warm.wear = { body: 'parka' };
run(g, 3);
assert(bare.cold && !warm.cold, `голый ${bare.temp}° cold=${bare.cold}, в парке cold=${warm.cold}`);
console.log(`холод: ${bare.temp}°, без одежды мёрзнет, в парке нет: OK`);

// шьют парку на швейном столе и надевают её сами
g = fresh(); c = g.colonies[0];
g.receive(c, { cloth: 20 });
g.set((c.spawn.y - 2) * W + c.spawn.x + 2, O.TAILOR, 0);
for (const p of c.colonists) p.prio.craft = 1;
g.command(0, { t: 'craft', kind: 'parka' });
run(g, 60);
assert(c.colonists.some((p) => p.wear?.body === 'parka'), 'парку не сшили или не надели');
console.log('швейный стол: OK');

// бронежилет снижает урон
g = fresh(); c = g.colonies[0];
const [a, b] = c.colonists;
b.wear = { armor: 'vest' };
a.hp = b.hp = 100;
hurt(g, c, a, 30); hurt(g, c, b, 30);
assert(b.hp > a.hp, 'броня не работает');
console.log('бронежилет: OK', Math.round(a.hp), Math.round(b.hp));
console.log('OK');
