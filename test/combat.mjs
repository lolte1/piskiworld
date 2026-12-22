import assert from 'node:assert';
import { Game, DT } from '../game/sim.js';
import { EVENTS } from '../game/events.js';
import { W, O } from '../game/world.js';

const run = (g, s) => { for (let n = 0; n < s / DT; n++) { g.tick(); g.changed.clear(); g.shots = []; } };
const fresh = () => { const g = new Game(['a', 'b'], 7); for (const c of g.colonies) c.nextEvent = 1e9; return g; };

// набег доходит и отбивается вооружёнными
let g = fresh(), c = g.colonies[0];
for (const p of c.colonists) p.weapon = 'rifle';
EVENTS.raid(g, c);
const n = g.foes.length;
run(g, 130);
console.log('набег:', n, 'осталось врагов', g.foes.length, 'живых', c.colonists.filter((p) => !p.dead).length);
assert(n > 0 && g.foes.length === 0 && c.colonists.some((p) => !p.dead));

// война начинается только через 2 минуты
g = fresh(); const [a, b] = g.colonies;
g.command(0, { t: 'war', target: 1 });
const v = b.colonists[0];
const ids = a.colonists.map((p) => p.id);
for (const p of a.colonists) { p.weapon = 'rifle'; p.x = v.x - 4; p.y = v.y; }
g.command(0, { t: 'draft', ids, on: true });
run(g, 60);
assert(b.colonists.every((p) => p.hp === 100), 'бой до конца предупреждения');
for (const p of a.colonists) { p.x = v.x - 4; p.y = v.y; }
run(g, 90);
console.log('война: у защитника здоровье', b.colonists.map((p) => p.hp | 0 + (p.dead ? 0 : 0)));
assert(b.colonists.some((p) => p.hp < 100 || p.dead) || a.colonists.some((p) => p.hp < 100));

// пленение лежачего
g = fresh(); g.wars.set('0-1', { at: 0, until: 999, a: 0, b: 1 });
const [x, y] = g.colonies; const hero = x.colonists[0], foe = y.colonists[0];
for (const q of y.colonists.slice(1)) q.x += 40;
foe.downed = true; foe.hp = 15; hero.x = foe.x - 1; hero.y = foe.y;
g.command(0, { t: 'draft', ids: [hero.id], on: true });
g.command(0, { t: 'attack', ids: [hero.id], unit: foe.id });
run(g, 2);
assert(x.colonists.includes(foe) && !y.colonists.includes(foe), 'пленный не взят');
run(g, 95);
assert(foe.prisoner === 0);

// все события 8 колоний на протяжении часа без падений
for (const seed of [1, 2]) {
  g = new Game(Array.from({ length: 8 }, (_, i) => `p${i}`), seed);
  let sum = 0, max = 0, steps = 3600 / DT;
  for (let i = 0; i < steps; i++) { const t = performance.now(); g.tick(); const d = performance.now() - t; sum += d; max = Math.max(max, d); g.changed.clear(); g.shots = []; }
  console.log(`час, 8 колоний: тик ${(sum / steps).toFixed(2)} мс, максимум ${max.toFixed(0)} мс; живые`, g.colonies.map((k) => k.colonists.filter((p) => !p.dead).length).join(' '));
}
for (const k of Object.keys(EVENTS)) EVENTS[k](g, g.colonies[0]);
run(g, 30);
console.log('OK');
