// 8 колоний играют 30 минут игрового времени: проверки и замер нагрузки
import assert from 'node:assert';
import { Game, DT } from '../game/sim.js';
import { W, O } from '../game/world.js';

for (const seed of [1, 2, 3]) {
  const g = new Game(Array.from({ length: 8 }, (_, i) => `p${i}`), seed);
  const at = (c, dx, dy) => (c.spawn.y + dy) * W + c.spawn.x + dx;
  const rect = (c, x0, y0, x1, y1) => {
    const out = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(at(c, x, y));
    return out;
  };
  for (const c of g.colonies) {
    g.command(c.id, { t: 'mark', cells: rect(c, -9, -7, 9, 7) });
    g.command(c.id, { t: 'build', kind: 'farm', cells: rect(c, -3, 2, 2, 5) });
    g.command(c.id, { t: 'build', kind: 'bed', cells: rect(c, -2, -3, 2, -3) });
    g.command(c.id, { t: 'build', kind: 'table', cells: [at(c, 0, -1)] });
    g.command(c.id, { t: 'build', kind: 'wall', cells: rect(c, -3, -4, 3, -4) });
  }
  const times = [];
  for (let n = 0; n < 1800 / DT; n++) {
    const a = performance.now();
    g.tick();
    times.push(performance.now() - a);
    g.changed.clear();
    if (n === 3000) for (const c of g.colonies) {
      g.command(c.id, { t: 'build', kind: 'stove', cells: [at(c, 2, -1)] });
      g.command(c.id, { t: 'build', kind: 'game', cells: [at(c, -2, -1)] });
    }
  }
  times.sort((a, b) => a - b);
  const count = (o) => g.obj.reduce((s, v) => s + (v === o), 0);
  const alive = g.colonies.map((c) => c.colonists.filter((p) => !p.dead).length);
  const avg = times.reduce((a, b) => a + b) / times.length;
  console.log(`seed ${seed}: живые ${alive}, кроватей ${count(O.BED)}, грядок ${count(O.FARM)}, плит ${count(O.STOVE)}, стен ${count(O.WALL)}`);
  console.log(`  тик: средний ${avg.toFixed(2)} мс, 99% ${times[(times.length * 0.99) | 0].toFixed(2)} мс, максимум ${times.at(-1).toFixed(1)} мс (лимит ${DT * 1000} мс)`);
  console.log('  склад колонии 0:', JSON.stringify(g.colonies[0].stock), 'настроение', g.colonies[0].colonists.map((p) => p.mood | 0).join(' '));
  assert(count(O.BED) >= 30, 'кровати не построены');
  assert(alive.every((n) => n > 0), 'колония вымерла при обычном уходе');
}
console.log('OK');
