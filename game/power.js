// Электросеть: провода и электроприборы, соединённые по сторонам клеток, образуют сеть
import { W, H, O } from './world.js';

// выработка и потребление в условных единицах
export const PRODUCERS = new Set([O.SOLAR, O.WIND, O.GEN]);
export const USE = { [O.HEATER]: 0.6, [O.LAMP]: 0.1, [O.ESTOVE]: 0.5, [O.TV]: 0.3, [O.TURRET]: 0.4, [O.FORGE3]: 0.8 };
const BATTERY_CAP = 100;
const SUN = { clear: 1, clouds: 0.6, rain: 0.4, storm: 0.3, fog: 0.5, snow: 0.4 };

export function initPower(g) {
  g.wire = new Uint8Array(W * H);          // 0 нет, 1 обычный, 2 скрытый, 3 подводный
  g.wireOwner = new Int8Array(W * H).fill(-1);
  g.powered = new Uint8Array(W * H);       // есть ли ток у прибора на клетке
  g.charge = new Map();                    // клетка аккумулятора -> заряд
  g.wind = 0.6;
}

const electric = (o) => PRODUCERS.has(o) || o === O.BATTERY || Object.hasOwn(USE, o);

function produce(g, c, o, i) {
  if (o === O.SOLAR) return g.night ? 0 : 1.2 * SUN[g.weather];
  if (o === O.WIND) return g.wind * (g.weather === 'storm' ? 1.6 : 1);
  if (o === O.GEN) {
    // дровяной генератор: одно бревно на 20 секунд
    const fuel = g.fuel.get(i) || 0;
    if (fuel > 0) { g.fuel.set(i, fuel - 1); return 1.5; }
    if (c.stock.wood >= 1) { g.take(c, { wood: 1 }); g.fuel.set(i, 19); return 1.5; }
    return 0;
  }
  return 0;
}

// раз в секунду: собрать сети каждой колонии и посчитать баланс
export function tickPower(g) {
  g.wind = Math.max(0.2, Math.min(1.3, g.wind + (g.r() - 0.5) * 0.2));
  g.powered.fill(0);
  const seen = new Uint8Array(W * H);
  for (const c of g.colonies) {
    c.power = { prod: 0, use: 0, stored: 0, cap: 0 };
    for (const set of [...[...PRODUCERS].map((o) => c.places.get(o)), c.places.get(O.BATTERY), ...Object.keys(USE).map((o) => c.places.get(+o))]) {
      for (const start of set || []) {
        if (seen[start]) continue;
        // обход сети
        const net = [], stack = [start];
        seen[start] = 1;
        while (stack.length) {
          const i = stack.pop();
          net.push(i);
          const x = i % W, y = (i / W) | 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (seen[j]) continue;
            const conducts = (g.wire[j] && g.wireOwner[j] === c.id) || (g.owner[j] === c.id && electric(g.obj[j]));
            // прибор соединяется с соседями только через провод или другой прибор
            if (!conducts) continue;
            seen[j] = 1;
            stack.push(j);
          }
        }
        let prod = 0, use = 0;
        const batteries = [];
        for (const i of net) {
          if (g.owner[i] !== c.id) continue;
          const o = g.obj[i];
          if (PRODUCERS.has(o)) prod += produce(g, c, o, i);
          else if (o === O.BATTERY) batteries.push(i);
          else if (Object.hasOwn(USE, o)) use += USE[o];
        }
        let net_ = prod - use, ok = true;
        for (const b of batteries) {
          const v = g.charge.get(b) || 0;
          if (net_ > 0) { const add = Math.min(net_, BATTERY_CAP - v); g.charge.set(b, v + add); net_ -= add; }
          else if (net_ < 0) { const out = Math.min(-net_, v); g.charge.set(b, v - out); net_ += out; }
        }
        if (net_ < -1e-9) ok = false;
        if (ok) for (const i of net) if (g.owner[i] === c.id && Object.hasOwn(USE, g.obj[i])) g.powered[i] = 1;
        c.power.prod += prod;
        c.power.use += use;
        for (const b of batteries) { c.power.stored += g.charge.get(b) || 0; c.power.cap += BATTERY_CAP; }
      }
    }
  }
}

export const needsPower = (o) => Object.hasOwn(USE, o);
