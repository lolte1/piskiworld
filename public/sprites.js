// Весь пиксель-арт рисуется кодом. Клетка 16x16, высокие объекты растут вверх от нижнего края клетки.
export const S = 16;

function make(w, h, draw, seed = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  let a = seed;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  const px = (x, y, ww, hh, color) => { g.fillStyle = color; g.fillRect(x, y, ww, hh); };
  draw(px, r, g);
  return c;
}
const sq = (draw, seed) => make(16, 16, draw, seed);

// ---------- земля ----------
// порядок как T в world.js: трава, лес, грунт, снег, песок, вода, скальный пол
const GROUND_SPEC = [
  { base: '#5b8a43', dots: ['#6b9b4e', '#4e7a3a', '#76a858'], blades: '#82b35f' },
  { base: '#3f6634', dots: ['#4a7440', '#355a2c', '#5a5233'], blades: '#557f44' },
  { base: '#8a704d', dots: ['#9a805b', '#78613f', '#a08a68'], pebbles: '#6c5a40' },
  { base: '#dde4ea', dots: ['#ffffff', '#c8d3dc', '#eef3f7'] },
  { base: '#d2bb80', dots: ['#e0cb93', '#bea56b', '#c9b175'], ripples: '#c1a86e' },
  { base: '#33679e', dots: ['#3c74ae', '#2c5c90', '#4581bd'] },
  { base: '#59554f', dots: ['#67625b', '#4a4742', '#6f6a62'] },
];
export const GROUND = GROUND_SPEC.map((t, ti) => [1, 2, 3, 4].map((v) => sq((px, r) => {
  px(0, 0, 16, 16, t.base);
  for (let i = 0; i < 34; i++) px((r() * 16) | 0, (r() * 16) | 0, 1, 1, t.dots[i % 3]);
  if (t.blades) for (let i = 0; i < 7; i++) { const x = (r() * 15) | 0, y = 2 + ((r() * 13) | 0); px(x, y, 1, 2, t.blades); px(x + 1, y - 1, 1, 1, t.blades); }
  if (t.pebbles) for (let i = 0; i < 4; i++) { const x = (r() * 14) | 0, y = (r() * 14) | 0; px(x, y, 2, 1, t.pebbles); px(x, y + 1, 2, 1, t.dots[2]); }
  if (t.ripples) for (let i = 0; i < 3; i++) { const y = 2 + ((r() * 12) | 0), x = (r() * 8) | 0; px(x, y, 6, 1, t.ripples); }
}, ti * 131 + v * 977)));
export const TERRAIN_RGB = GROUND_SPEC.map((t) => t.base);

// ---------- объёмные блоки: верх 16x16 приподнят на 6 px, ниже видна передняя грань ----------
export const LIFT = 6;
function block(top, front, decor) {
  return make(16, 16 + LIFT, (px, r, g) => {
    px(0, 0, 16, 16, top[0]);
    px(0, 0, 16, 1, top[1]);
    px(0, 15, 16, 1, top[2]);
    px(0, 16, 16, LIFT, front[0]);
    px(0, 16, 16, 1, front[1]);
    px(0, 15 + LIFT, 16, 1, front[2]);
    decor?.(px, r, g);
  });
}

const rockBlock = (spots) => block(['#7d776d', '#958e82', '#615c55'], ['#4e4a45', '#5c5751', '#3a3733'], (px, r) => {
  for (let i = 0; i < 5; i++) { const x = (r() * 12) | 0, y = 2 + ((r() * 10) | 0); px(x, y, 3, 2, '#8a8478'); px(x, y + 2, 3, 1, '#6a655d'); }
  for (let i = 0; i < 3; i++) px(((r() * 14) | 0) + 1, 17 + ((r() * 3) | 0), 2, 1, '#5f5a53');
  spots?.(px, r);
});

const planks = (c1, c2, c3) => block([c1, '#b98a57', c3], [c2, '#6b4a2b', '#3d2a17'], (px) => {
  for (let y = 3; y < 16; y += 4) px(0, y, 16, 1, c3);
  for (let x = 2; x < 16; x += 5) px(x, 17, 1, LIFT - 1, '#4a3320');
});

// ---------- деревья ----------
const leafy = make(16, 28, (px) => {
  px(7, 18, 3, 10, '#5e3f24'); px(7, 18, 1, 10, '#7a5432');
  px(2, 6, 12, 11, '#2f5a2a'); px(1, 9, 14, 6, '#2f5a2a'); px(4, 3, 8, 4, '#2f5a2a'); px(5, 16, 7, 3, '#2a5025');
  px(4, 5, 5, 4, '#41783a'); px(3, 9, 4, 3, '#41783a'); px(9, 7, 3, 3, '#3a6c33'); px(5, 4, 2, 1, '#5a9550');
  px(11, 12, 3, 3, '#264a22'); px(2, 13, 3, 2, '#264a22');
});
const pine = (snow) => make(16, 30, (px) => {
  px(7, 22, 2, 8, '#5e3f24');
  const tiers = [[7, 1, 2], [5, 5, 6], [4, 9, 8], [3, 13, 10], [2, 17, 12]];
  for (const [x, y, w] of tiers) { px(x, y, w, 5, '#24452a'); px(x + 1, y, Math.max(1, w / 2 - 1), 4, '#2f5a33'); if (snow) px(x, y, w, 1, '#f2f6f8'); }
});
export const TREES = [leafy, pine(false), pine(true)];

// ---------- остальные объекты ----------
const bush = (berries) => make(16, 16, (px) => {
  px(2, 7, 12, 7, '#355f2c'); px(4, 5, 8, 3, '#355f2c'); px(4, 6, 4, 3, '#4a7d3d'); px(9, 8, 3, 2, '#4a7d3d');
  if (berries) for (const [x, y] of [[4, 8], [9, 6], [11, 10], [6, 11], [8, 9], [3, 11]]) { px(x, y, 2, 2, '#c4455a'); px(x, y, 1, 1, '#ef8a99'); }
});

const furniture = (h, draw) => make(16, h, draw);

export const OBJ = {
  1: leafy,
  2: bush(true),
  3: rockBlock(),
  4: rockBlock((px, r) => { for (let i = 0; i < 5; i++) { const x = 2 + ((r() * 11) | 0), y = 2 + ((r() * 11) | 0); px(x, y, 2, 2, '#d9ad5c'); px(x, y, 1, 1, '#ffe3a0'); } }),
  5: bush(false),
  10: planks('#9a6b3f', '#7a5432', '#6b4a2b'),
  11: make(16, 16 + LIFT, (px) => {
    px(0, 0, 16, 16, '#5e3f24'); px(1, 1, 14, 14, '#7a5432');
    px(0, 16, 16, LIFT, '#3d2a17'); px(3, 6, 10, 16, '#a97746'); px(3, 6, 10, 1, '#c9955a'); px(8, 6, 1, 16, '#6b4a2b'); px(11, 14, 1, 2, '#e8c060');
  }),
  12: sq((px) => {
    px(0, 0, 16, 16, '#a98a62');
    for (let y = 0; y < 16; y += 4) { px(0, y, 16, 1, '#8f7351'); px((y * 3) % 16, y, 1, 4, '#8f7351'); }
    px(1, 1, 6, 1, '#b99a72');
  }),
  13: furniture(18, (px) => {
    px(2, 1, 12, 17, '#5e3f24'); px(3, 2, 10, 4, '#ece6d8'); px(3, 2, 10, 1, '#fff');
    px(3, 6, 10, 10, '#4a6fa0'); px(3, 6, 10, 2, '#6d92c0'); px(3, 15, 10, 1, '#36547c'); px(2, 17, 2, 1, '#3d2a17'); px(12, 17, 2, 1, '#3d2a17');
  }),
  14: furniture(18, (px) => {
    px(1, 4, 14, 8, '#9c6b3f'); px(1, 4, 14, 2, '#b8844f'); px(1, 11, 14, 1, '#6b4a2b');
    px(2, 12, 2, 6, '#5e3f24'); px(12, 12, 2, 6, '#5e3f24'); px(6, 6, 4, 2, '#d8d4cc');
  }),
  15: furniture(20, (px) => {
    px(1, 4, 14, 15, '#6d6a66'); px(1, 4, 14, 2, '#8d8a85'); px(3, 11, 10, 6, '#2b2826'); px(4, 14, 8, 3, '#e8742c'); px(6, 13, 4, 2, '#f6c343');
    px(3, 7, 3, 2, '#2b2826'); px(10, 7, 3, 2, '#2b2826'); px(12, 0, 2, 5, '#4b4844');
  }),
  16: sq((px) => {
    px(0, 0, 16, 16, '#6e5236');
    for (let y = 1; y < 16; y += 4) px(0, y, 16, 1, '#5a4229');
    for (let x = 1; x < 16; x += 5) for (let y = 2; y < 16; y += 5) { px(x + 1, y, 1, 3, '#5f8f2f'); px(x, y, 3, 1, '#7fb04a'); }
  }),
  17: furniture(18, (px) => {
    px(2, 6, 12, 8, '#3b6e4a'); px(2, 6, 12, 1, '#5a9a6a'); px(2, 13, 12, 1, '#2a4d34'); px(3, 14, 2, 4, '#5e3f24'); px(11, 14, 2, 4, '#5e3f24');
    px(5, 8, 2, 2, '#e8e4da'); px(9, 9, 2, 2, '#c4455a'); px(7, 11, 2, 2, '#f6d94a');
  }),
  18: furniture(24, (px) => { px(7, 8, 2, 16, '#6b4a2b'); px(7, 8, 1, 16, '#8a5f38'); px(5, 6, 6, 3, '#4b4844'); }),
  19: block(['#8f8a82', '#a8a298', '#6d6962'], ['#5f5b55', '#6e6962', '#45423e'], (px) => {
    for (let y = 0; y < 16; y += 5) { px(0, y, 16, 1, '#6d6962'); px(y % 10 ? 5 : 11, y, 1, 5, '#6d6962'); }
    px(4, 17, 1, LIFT - 1, '#4c4945'); px(11, 17, 1, LIFT - 1, '#4c4945');
  }),
  20: furniture(18, (px) => {
    for (const [x, y] of [[0, 10], [8, 10], [4, 5]]) { px(x, y, 8, 5, '#b59f6b'); px(x, y, 8, 1, '#cdb985'); px(x, y + 4, 8, 1, '#8a774c'); px(x + 3, y + 1, 1, 3, '#a08b5c'); }
  }),
  21: sq((px) => { px(2, 12, 12, 2, '#5e3f24'); for (const x of [3, 7, 11]) { px(x, 7, 2, 5, '#cfd3d8'); px(x, 5, 1, 2, '#eef1f4'); } }),
  22: sq((px) => { px(4, 9, 8, 4, '#3d4a35'); px(5, 8, 6, 1, '#56684a'); px(7, 7, 2, 2, '#e0524d'); }),
  23: furniture(26, (px) => {
    px(2, 18, 12, 8, '#4b515c'); px(2, 18, 12, 1, '#6a7280'); px(4, 9, 8, 10, '#77808f'); px(4, 9, 8, 2, '#98a1af');
    px(7, 0, 2, 11, '#2b2f36'); px(6, 13, 4, 2, '#e0b23c');
  }),
  24: furniture(26, (px) => {
    px(0, 19, 6, 6, '#5e3f24'); px(10, 19, 6, 6, '#5e3f24'); px(1, 20, 4, 4, '#7a5432'); px(11, 20, 4, 4, '#7a5432');
    px(3, 13, 10, 8, '#3a3d44'); px(3, 13, 10, 1, '#55595f'); px(6, 1, 4, 13, '#2b2f36'); px(5, 0, 6, 2, '#55595f');
  }),
  25: furniture(20, (px) => {
    px(0, 6, 16, 8, '#7a5634'); px(0, 6, 16, 2, '#a97746'); px(1, 14, 2, 6, '#5e3f24'); px(13, 14, 2, 6, '#5e3f24');
    px(2, 3, 5, 3, '#9aa3ad'); px(10, 1, 2, 5, '#5e3f24'); px(9, 1, 4, 2, '#9aa3ad'); px(3, 9, 3, 1, '#c9955a');
  }),
  26: make(16, 20, (px) => {
    px(0, 4, 16, 16, '#6e5236');
    for (let x = 1; x < 16; x += 5) for (let y = 6; y < 20; y += 5) { px(x + 1, y - 4, 1, 6, '#5f8f2f'); px(x, y - 5, 3, 2, '#e3c24a'); px(x + 1, y - 6, 1, 1, '#f6dd7a'); }
  }),
  27: block(['#8c6a35', '#a8844a', '#6e5228'], ['#6b4a2b', '#7a5634', '#3d2a17'], (px) => { for (let y = 2; y < 16; y += 3) px(0, y, 16, 1, '#9c7a3c'); px(5, 17, 4, LIFT - 1, '#2b1d10'); }),
  29: furniture(20, (px) => {
    px(0, 7, 16, 8, '#6d5a7a'); px(0, 7, 16, 2, '#8c78a0'); px(1, 15, 2, 5, '#3a3048'); px(13, 15, 2, 5, '#3a3048');
    px(2, 2, 5, 5, '#cfe8ff'); px(3, 3, 3, 3, '#5ad7ff'); px(9, 4, 5, 3, '#e8e4da'); px(9, 5, 5, 1, '#9aa3ad');
  }),
  30: sq((px) => {
    px(2, 9, 12, 5, '#6a6e74'); px(3, 7, 5, 3, '#8a8f96'); px(8, 6, 5, 4, '#7b5d4a'); px(4, 10, 2, 2, '#b06a3c'); px(10, 11, 3, 2, '#9aa3ad'); px(1, 13, 14, 1, '#45484d');
  }),
  31: rockBlock((px) => { for (const [x, y] of [[3, 4], [9, 3], [6, 9], [11, 10]]) { px(x, y, 3, 3, '#4a7f9a'); px(x + 1, y + 1, 1, 1, '#9be3ff'); } }),
  32: block(['#7e7a72', '#948f85', '#5f5b55'], ['#4e4b46', '#5c5852', '#34322f'], (px, r) => {
    for (let i = 0; i < 6; i++) px((r() * 14) | 0, (r() * 14) | 0, 2, 1, '#57534d');
    px(0, 0, 4, 3, '#59554f'); px(12, 0, 4, 2, '#59554f'); px(6, 17, 2, 4, '#2b2926');
  }),
  33: furniture(22, (px) => {
    px(0, 8, 16, 9, '#5c5852'); px(0, 8, 16, 2, '#78736b'); px(2, 11, 6, 5, '#2b2826'); px(3, 13, 4, 2, '#e8742c');
    px(9, 4, 6, 4, '#3a3d44'); px(10, 3, 4, 1, '#55595f'); px(1, 17, 3, 5, '#3a3733'); px(12, 17, 3, 5, '#3a3733');
  }),
  34: furniture(22, (px) => {
    px(0, 8, 16, 9, '#4b515c'); px(0, 8, 16, 2, '#6a7280'); px(2, 3, 12, 5, '#3a3d44'); px(3, 4, 4, 3, '#5ad7ff'); px(9, 4, 4, 1, '#e0b23c');
    px(2, 11, 12, 2, '#2b2f36'); px(1, 17, 3, 5, '#2b2f36'); px(12, 17, 3, 5, '#2b2f36');
  }),
  35: furniture(24, (px) => {
    px(0, 9, 16, 10, '#d8dde4'); px(0, 9, 16, 2, '#f4f6f8'); px(3, 0, 10, 9, '#9aa3ad'); px(4, 1, 8, 6, '#16202b');
    px(5, 3, 6, 2, '#5ad7ff'); px(2, 13, 12, 2, '#5ad7ff'); px(1, 19, 3, 5, '#6a7280'); px(12, 19, 3, 5, '#6a7280');
  }),
  36: furniture(22, (px) => {
    px(0, 6, 16, 12, '#6a6152'); px(0, 6, 16, 2, '#857a68'); px(3, 2, 10, 5, '#4b4844'); px(5, 9, 6, 6, '#2b2826');
    for (let i = 0; i < 3; i++) px(6 + i * 2, 10, 1, 4, '#9aa3ad'); px(1, 18, 3, 4, '#3a3733'); px(12, 18, 3, 4, '#3a3733');
  }),
};
// хижины деревень и костёр рисуются отдельно, грядки и пол — плоские
export const FLAT = new Set([12, 16, 21, 22]);
export const BLOCKS = new Set([3, 4, 10, 11, 19, 27, 31, 32]);

// ---------- люди ----------
export const COLORS = ['#e0524d', '#4d8be0', '#e0b23c', '#57b560', '#a366d6', '#e07fb0', '#3cc0c0', '#e8883a'];
const SKIN = ['#e8b98f', '#c98f66', '#f0cba6', '#96684a', '#d9a27a'];
const HAIR = ['#3a2a1e', '#c99a45', '#1e1e22', '#8c3f28', '#d8d4cc', '#5a3a22'];
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

// кадры: 0 стоит, 1 и 2 шаг, 3 рабочий наклон
function personFrame(colony, id, frame) {
  return make(16, 20, (px) => {
    const skin = SKIN[id % SKIN.length], hair = HAIR[(id * 7) % HAIR.length], shirt = COLORS[colony];
    const pants = ['#33303a', '#3a3a52', '#4a3b2c'][id % 3], dark = shade(shirt, 0.72);
    const lean = frame === 3 ? 1 : 0;
    const l = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    px(5, 15 + Math.min(0, l), 2, 4 - Math.abs(Math.min(0, l)), pants); px(9, 15 + Math.min(0, -l), 2, 4 - Math.abs(Math.min(0, -l)), pants);
    px(5 + (l < 0 ? 1 : 0), 19, 2, 1, '#22201f'); px(9 + (l > 0 ? 1 : 0), 19, 2, 1, '#22201f');
    px(4 + lean, 8, 8, 8, shirt); px(4 + lean, 14, 8, 2, dark); px(4 + lean, 13, 8, 1, '#3d2a17');
    px(3 + lean, 9, 1, 5, skin); px(12 + lean, 9, 1, 5, skin); px(12 + lean, 9, 1, 2, dark);
    px(5 + lean, 2, 6, 6, skin); px(10 + lean, 4, 1, 1, '#1e1e22'); px(8 + lean, 4, 1, 1, '#1e1e22'); px(9 + lean, 6, 1, 1, shade(skin, 0.8));
    const style = id % 4;
    px(5 + lean, 1, 6, 2, hair); px(4 + lean, 2, 1, style === 1 ? 5 : 3, hair);
    if (style === 2) px(5 + lean, 0, 5, 1, hair);
    if (style === 3) { px(4 + lean, 2, 2, 6, hair); }
  });
}
const cache = new Map();
export function person(colony, id, frame = 0) {
  const key = (colony * 100000 + id) * 4 + frame;
  if (!cache.has(key)) cache.set(key, personFrame(colony, id, frame));
  return cache.get(key);
}

const drones = new Map();
export function drone(colony, frame = 0) {
  const key = colony * 4 + frame;
  if (!drones.has(key)) drones.set(key, make(16, 20, (px) => {
    const hover = frame % 2;
    px(3, 7 - hover, 10, 8, '#5c6470'); px(3, 7 - hover, 10, 1, '#8a94a2'); px(4, 11 - hover, 8, 2, COLORS[colony]);
    px(5, 3 - hover, 6, 5, '#3a4048'); px(8, 4 - hover, 3, 2, '#5ad7ff'); px(1, 9 - hover, 2, 4, '#3a4048'); px(13, 9 - hover, 2, 4, '#3a4048');
    px(5, 16, 6, 1, 'rgba(90,215,255,.6)'); px(6, 17, 4, 1, 'rgba(90,215,255,.3)');
  }));
  return drones.get(key);
}

// ---------- враги ----------
const bandit = (bow, frame) => make(16, 20, (px) => {
  const l = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  px(5, 15 + Math.min(0, l), 2, 4, '#2b2826'); px(9, 15 + Math.min(0, -l), 2, 4, '#2b2826');
  px(4, 8, 8, 8, '#4d3b33'); px(4, 13, 8, 1, '#7a2e2e'); px(3, 9, 1, 5, '#c98f66'); px(12, 9, 1, 5, '#c98f66');
  px(5, 2, 6, 6, '#c98f66'); px(4, 1, 8, 3, '#7a2e2e'); px(10, 4, 1, 1, '#000'); px(8, 4, 1, 1, '#000'); px(5, 5, 6, 3, '#7a2e2e');
  if (bow) px(3, 8, 2, 6, '#5e3f24');
});
const robot = (w, h, body, eye, frame) => make(24, 24, (px) => {
  const x = 12 - w / 2, y = 22 - h, step = frame === 1 ? 1 : 0;
  px(x, y, w, h - 4, body); px(x, y, w, 1, shade(body, 1.4)); px(x, y + h - 6, w, 2, shade(body, 0.7));
  px(x + 1, y + h - 4, 3, 4 - step, '#2e2826'); px(x + w - 4, y + h - 4 + step, 3, 4 - step, '#2e2826');
  px(x + 2, y + 2, w - 4, 3, '#1b1817'); px(x + w - 5, y + 3, 2, 1, eye); px(x + w - 5, y + 2, 1, 1, shade(eye, 1.3));
  px(x - 1, y + 4, 2, h - 9, shade(body, 0.8));
});
const beast = (frame) => make(16, 16, (px) => {
  const l = frame === 1 ? 1 : 0;
  px(2, 6, 10, 5, '#6b4233'); px(10, 3, 5, 5, '#6b4233'); px(13, 4, 1, 1, '#ff5a4a'); px(14, 7, 2, 1, '#e8e4da');
  px(3, 11, 2, 3 + l, '#4a2d23'); px(9, 11, 2, 3 - l, '#4a2d23'); px(1, 6, 2, 2, '#4a2d23'); px(3, 5, 8, 1, '#7d5040');
});
const frames = (fn) => [0, 1, 2].map(fn);
export const FOE = {
  bandit: frames((f) => bandit(false, f)),
  archer: frames((f) => bandit(true, f)),
  cutter: frames((f) => robot(10, 13, '#8c5a3c', '#ff5a4a', f % 2)),
  hulk: frames((f) => robot(20, 20, '#6f5243', '#ffb03a', f % 2)),
  sniper: frames((f) => robot(8, 16, '#7d6a5a', '#5ad7ff', f % 2)),
  ram: frames((f) => robot(16, 12, '#9a4f32', '#ffe25a', f % 2)),
  beast: frames((f) => beast(f % 2)),
};
export const FOE_SIZE = { cutter: 24, hulk: 24, sniper: 24, ram: 24 };

export const ANIMAL = [0, 1].map((f) => make(16, 16, (px) => {
  px(3, 7, 9, 5, '#b59a74'); px(3, 7, 9, 1, '#c9b08a'); px(10, 4, 4, 5, '#b59a74'); px(10, 2, 1, 3, '#8f7755'); px(13, 2, 1, 3, '#8f7755');
  px(12, 5, 1, 1, '#1e1e22'); px(4, 12, 1, 3 + f, '#8f7755'); px(10, 12, 1, 3 - f, '#8f7755'); px(6, 12, 1, 3 - f, '#8f7755'); px(2, 7, 1, 2, '#e8e4da');
}));

// ---------- предметы в руках ----------
// рисуются от точки хвата (0, середина) вправо
const item = (w, h, draw) => make(w, h, draw);
export const TOOL = {
  axe: item(10, 6, (px) => { px(0, 2, 8, 2, '#7a5432'); px(6, 0, 4, 4, '#b8c0ca'); px(9, 0, 1, 4, '#e8edf2'); }),
  pick: item(10, 8, (px) => { px(0, 3, 8, 2, '#7a5432'); px(6, 0, 2, 8, '#9aa3ad'); px(5, 0, 1, 2, '#9aa3ad'); px(5, 6, 1, 2, '#9aa3ad'); }),
  hammer: item(9, 6, (px) => { px(0, 2, 7, 2, '#7a5432'); px(6, 0, 3, 6, '#6a7280'); px(6, 0, 3, 1, '#9aa3ad'); }),
  sickle: item(9, 7, (px) => { px(0, 3, 4, 2, '#7a5432'); px(4, 1, 4, 1, '#cfd3d8'); px(7, 2, 2, 3, '#cfd3d8'); px(5, 5, 3, 1, '#cfd3d8'); }),
  ladle: item(9, 5, (px) => { px(0, 2, 6, 1, '#9aa3ad'); px(6, 1, 3, 3, '#9aa3ad'); }),
  book: item(6, 6, (px) => { px(0, 0, 6, 6, '#7a2e2e'); px(1, 1, 4, 4, '#e8e4da'); px(3, 1, 1, 4, '#9aa3ad'); }),
};
export const WEAPON = {
  spear: item(14, 3, (px) => { px(0, 1, 11, 1, '#7a5432'); px(11, 0, 3, 3, '#cfd3d8'); }),
  bow: item(5, 12, (px) => { px(2, 0, 1, 12, '#7a5432'); px(1, 1, 1, 2, '#7a5432'); px(1, 9, 1, 2, '#7a5432'); px(0, 1, 1, 10, '#e8e4da'); }),
  sword: item(11, 4, (px) => { px(0, 1, 3, 2, '#5e3f24'); px(3, 0, 1, 4, '#c9a15a'); px(4, 1, 7, 2, '#d8dde4'); px(4, 1, 7, 1, '#ffffff'); }),
  rifle: item(13, 4, (px) => { px(0, 1, 4, 3, '#6b4a2b'); px(4, 1, 9, 2, '#3a3d44'); px(6, 3, 2, 1, '#3a3d44'); }),
  shotgun: item(12, 4, (px) => { px(0, 1, 4, 3, '#6b4a2b'); px(4, 1, 8, 2, '#2b2f36'); px(4, 1, 8, 1, '#55595f'); }),
  sniper: item(16, 4, (px) => { px(0, 1, 4, 3, '#4a4f3a'); px(4, 1, 12, 1, '#2b2f36'); px(6, 0, 4, 1, '#5ad7ff'); }),
  laser: item(12, 5, (px) => { px(0, 1, 4, 3, '#d8dde4'); px(4, 1, 7, 2, '#9aa3ad'); px(10, 1, 2, 2, '#ff5a6a'); px(5, 3, 3, 1, '#5ad7ff'); }),
  relic: item(14, 5, (px) => { px(0, 1, 3, 3, '#3a2a4a'); px(3, 0, 1, 5, '#5ad7ff'); px(4, 1, 10, 3, '#9be3ff'); px(4, 2, 10, 1, '#ffffff'); px(13, 2, 1, 1, '#e8fbff'); }),
  claw: item(8, 4, (px) => { px(0, 1, 6, 2, '#5c6470'); px(6, 1, 2, 2, '#ff5a6a'); }),
};
export const ARROW = item(7, 3, (px) => { px(0, 1, 5, 1, '#c9a15a'); px(5, 0, 2, 3, '#cfd3d8'); px(0, 0, 1, 3, '#e8e4da'); });

export const ARTIFACT = make(16, 20, (px) => {
  px(7, 0, 2, 3, '#e8fbff'); px(6, 3, 4, 12, '#9be3ff'); px(7, 3, 1, 12, '#ffffff'); px(4, 15, 8, 2, '#5ad7ff'); px(7, 17, 2, 3, '#3a2a4a');
});
export const ZZZ = make(5, 5, (px) => { px(0, 0, 5, 1, '#fff'); px(3, 1, 1, 1, '#fff'); px(2, 2, 1, 1, '#fff'); px(1, 3, 1, 1, '#fff'); px(0, 4, 5, 1, '#fff'); });

// ---------- иконки интерфейса ----------
export const ICON = {
  wood: sq((px) => { px(1, 5, 14, 7, '#8a5f38'); px(1, 5, 14, 2, '#a97746'); px(12, 5, 3, 7, '#d8b07a'); px(13, 7, 1, 3, '#8a5f38'); px(1, 11, 14, 1, '#5e3f24'); }),
  stone: sq((px) => { px(2, 6, 12, 8, '#8d877d'); px(4, 4, 8, 3, '#a39d92'); px(2, 12, 12, 2, '#6d6860'); px(5, 7, 2, 2, '#b8b2a6'); }),
  metal: sq((px) => { px(1, 8, 14, 5, '#9fb4c8'); px(3, 6, 10, 2, '#c9d6e2'); px(1, 12, 14, 1, '#6c7f92'); px(4, 9, 6, 1, '#e8f0f8'); }),
  parts: sq((px) => {
    px(5, 1, 6, 14, '#c9a15a'); px(1, 5, 14, 6, '#c9a15a'); px(3, 3, 10, 10, '#c9a15a'); px(6, 6, 4, 4, '#3a3d44'); px(3, 3, 2, 2, '#e3c27a'); px(11, 11, 2, 2, '#8a6a30');
  }),
  scrap: sq((px) => { px(1, 9, 14, 5, '#6a6e74'); px(2, 6, 6, 4, '#8a8f96'); px(8, 5, 6, 5, '#7b5d4a'); px(4, 10, 3, 2, '#b06a3c'); px(10, 11, 3, 2, '#9aa3ad'); }),
  raw: sq((px) => { px(2, 5, 10, 7, '#c4455a'); px(3, 6, 5, 2, '#e07f8e'); px(11, 9, 3, 2, '#e8e4da'); px(13, 8, 2, 4, '#e8e4da'); }),
  meal: sq((px) => { px(1, 10, 14, 3, '#d8d4cc'); px(2, 12, 12, 1, '#a9a495'); px(3, 7, 10, 3, '#e0b23c'); px(5, 6, 3, 1, '#57b560'); px(9, 6, 2, 1, '#c4455a'); }),
  cloth: sq((px) => { px(2, 4, 12, 9, '#c9b08a'); px(2, 4, 12, 2, '#e3cfa8'); px(2, 8, 12, 1, '#a98e66'); px(10, 11, 4, 3, '#8a6f4c'); px(4, 6, 3, 1, '#a98e66'); }),
  coins: sq((px) => { px(3, 4, 10, 8, '#f6d94a'); px(4, 3, 8, 10, '#f6d94a'); px(5, 5, 6, 6, '#c9a62a'); px(6, 6, 4, 4, '#f6d94a'); px(4, 4, 2, 1, '#fff6c0'); }),
};
// значки приказов
export const ORDER_ICON = {
  select: sq((px) => { for (let i = 0; i < 10; i++) px(3, 2 + i, Math.max(1, i - 1), 1, '#ffffff'); px(6, 10, 2, 5, '#ffffff'); px(8, 12, 2, 3, '#ffffff'); }),
  mark: sq((px) => { px(2, 7, 9, 2, '#a97746'); px(9, 2, 2, 12, '#cfd3d8'); px(8, 2, 1, 2, '#cfd3d8'); px(8, 12, 1, 2, '#cfd3d8'); }),
  hunt: sq((px) => { px(7, 1, 2, 5, '#e0524d'); px(7, 10, 2, 5, '#e0524d'); px(1, 7, 5, 2, '#e0524d'); px(10, 7, 5, 2, '#e0524d'); px(7, 7, 2, 2, '#ffffff'); }),
  cancel: sq((px) => { for (let i = 0; i < 12; i++) { px(2 + i, 2 + i, 2, 2, '#e0524d'); px(13 - i, 2 + i, 2, 2, '#e0524d'); } }),
  draft: sq((px) => { for (let i = 0; i < 11; i++) { px(2 + i, 2 + i, 2, 1, '#d8dde4'); px(13 - i, 2 + i, 2, 1, '#d8dde4'); } px(2, 12, 3, 3, '#7a5432'); px(11, 12, 3, 3, '#7a5432'); }),
  undraft: sq((px) => { px(3, 6, 10, 7, '#7a5432'); px(3, 6, 10, 2, '#a97746'); px(6, 3, 4, 3, '#cfd3d8'); }),
};
