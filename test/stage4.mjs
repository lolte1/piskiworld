import assert from 'node:assert';
import { Game, DT } from '../game/sim.js';
import { hurt } from '../game/combat.js';
import { ignite } from '../game/fire.js';
import { W, O } from '../game/world.js';

const run = (g, s) => { for (let n = 0; n < s / DT; n++) { g.tick(); g.changed.clear(); g.itemsChanged.clear(); g.shots = []; g.fx = []; } };
const fresh = () => { const g = new Game(['a', 'b'], 41); for (const c of g.colonies) c.nextEvent = 1e9; g.weather = 'clear'; g.nextWeather = 1e9; return g; };

// врач перевязывает раны, кровотечение останавливается
let g = fresh(); let c = g.colonies[0];
const [pat, doc] = c.colonists;
pat.injuries.push({ part: 'торс', left: 200, tended: false }, { part: 'левая нога', left: 200, tended: false });
pat.order = null;
for (const w of Object.keys(doc.prio)) doc.prio[w] = w === 'doctor' ? 1 : 0;
run(g, 25);
assert(pat.injuries.every((w) => w.tended), 'раны не перевязаны');
console.log('перевязка: OK, здоровье', Math.round(pat.hp));

// без врача неперевязанный лежачий истекает кровью
g = fresh(); c = g.colonies[0];
for (const q of c.colonists) for (const w of Object.keys(q.prio)) q.prio[w] = 0;
const v = c.colonists[0];
v.hp = 15; v.downed = true; v.injuries.push({ part: 'торс', left: 999, tended: false });
const hp0 = v.hp;
run(g, 20);
assert(v.hp < hp0, 'лежачий не теряет кровь');
console.log('кровотечение: OK', hp0, '->', v.hp.toFixed(1));

// потеря ноги замедляет, протез почти возвращает скорость
g = fresh(); c = g.colonies[0];
const leg = c.colonists[0];
leg.injuries.push({ part: 'левая нога', lost: true, left: Infinity, tended: true });
c.prosthetics = 1;
const surgeon = c.colonists[1];
for (const w of Object.keys(surgeon.prio)) surgeon.prio[w] = w === 'doctor' ? 1 : 0;
leg.order = null;
run(g, 30);
assert(leg.injuries.some((w) => w.prosthetic) && c.prosthetics === 0, 'протез не поставлен');
console.log('протез: OK');

// тяжёлые удары иногда отрывают конечность
g = fresh(); c = g.colonies[0];
let lost = 0;
for (let k = 0; k < 400; k++) { const q = c.colonists[1]; q.hp = 100; q.downed = false; q.injuries = []; hurt(g, c, q, 20); lost += q.injuries.filter((w) => w.lost).length; }
assert(lost > 5 && lost < 80, `потерь ${lost}`);
console.log('потери конечностей: OK', lost, 'из 400');

// пожар: деревья горят и сгорают, колонисты тушат у дома, дождь гасит
g = fresh(); c = g.colonies[0];
const trees = [];
for (let i = 0; i < W * W; i++) if (g.obj[i] === O.TREE && Math.hypot((i % W) - c.spawn.x, ((i / W) | 0) - c.spawn.y) < 10) trees.push(i);
for (const q of c.colonists) q.order = null;
ignite(g, trees[0]);
let put = 0;
for (let n = 0; n < 60 / DT; n++) { g.tick(); put += g.fx.filter((e) => e[2] != null && e[3] === 'steam').length; g.changed.clear(); g.itemsChanged.clear(); g.shots = []; g.fx = []; }
const near = [...g.fires.keys()].filter((i) => Math.hypot((i % W) - c.spawn.x, ((i / W) | 0) - c.spawn.y) < 26).length;
console.log('тушение: потушено', put, 'осталось очагов', near, 'деревьев было', trees.length, 'стало', trees.filter((i) => g.obj[i] === O.TREE).length);
assert(put >= 3, 'колонисты не тушат');
// далёкий лес горит, пока не пойдёт дождь
g = fresh();
const far = [];
for (let i = 0; i < W * W; i++) if (g.obj[i] === O.TREE && g.colonies.every((k) => Math.hypot((i % W) - k.spawn.x, ((i / W) | 0) - k.spawn.y) > 35)) far.push(i);
for (const i of far.slice(0, 5)) ignite(g, i);
run(g, 20);
const burning = g.fires.size;
g.weather = 'rain';
run(g, 30);
assert(g.fires.size < burning / 3, `дождь не тушит: ${burning} -> ${g.fires.size}`);
console.log('дождь гасит: OK', burning, '->', g.fires.size);
console.log('OK');
