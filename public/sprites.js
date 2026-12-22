// Весь пиксель-арт рисуется кодом, клетка 16x16
export const S = 16;

function make(draw, seed = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  let a = seed;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  const px = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  draw(px, r);
  return c;
}

const ground = (base, a, b, seed) => make((px, r) => {
  px(0, 0, 16, 16, base);
  for (let i = 0; i < 26; i++) px((r() * 16) | 0, (r() * 16) | 0, 1, 1, i % 2 ? a : b);
}, seed);

// варианты земли в порядке T из world.js
export const GROUND = [
  ['#5d8c46', '#6c9c50', '#507c3c'], ['#46703a', '#547f44', '#3b6131'], ['#8d7350', '#9c825c', '#7c6445'],
  ['#d8e0e6', '#ffffff', '#c3ced8'], ['#cdb67c', '#dcc88f', '#b9a26a'], ['#3a6ea5', '#4a80b8', '#306092'],
  ['#5a5650', '#68635c', '#4b4843'],
].map(([base, a, b], i) => [1, 2, 3].map((v) => ground(base, a, b, i * 31 + v * 977)));

const tree = make((px) => {
  px(7, 10, 2, 5, '#6b4a2b');
  px(4, 3, 8, 8, '#2f5a2a'); px(3, 5, 10, 4, '#2f5a2a'); px(6, 1, 4, 3, '#2f5a2a');
  px(5, 3, 3, 3, '#437a37'); px(9, 6, 2, 2, '#437a37');
});
const bush = (berries) => make((px) => {
  px(3, 7, 10, 6, '#3f6e33'); px(5, 5, 6, 3, '#3f6e33');
  if (berries) for (const [x, y] of [[5, 7], [9, 6], [11, 10], [6, 11], [8, 9]]) px(x, y, 2, 2, '#c4455a');
});
const rock = (ore) => make((px) => {
  px(0, 0, 16, 16, '#77726a'); px(0, 0, 16, 2, '#8d877d'); px(0, 14, 16, 2, '#55514b');
  px(3, 4, 4, 3, '#8d877d'); px(9, 9, 5, 3, '#605c55');
  if (ore) for (const [x, y] of [[4, 9], [9, 3], [11, 7], [6, 12]]) px(x, y, 2, 2, '#c9a15a');
});

export const OBJ = {
  1: tree,
  2: bush(true),
  3: rock(false),
  4: rock(true),
  5: bush(false),
  10: make((px) => {
    px(0, 0, 16, 16, '#8a5f38');
    for (let y = 0; y < 16; y += 4) { px(0, y, 16, 1, '#5e3f24'); px(y % 8 ? 4 : 11, y, 1, 4, '#5e3f24'); }
  }),
  11: make((px) => {
    px(1, 0, 14, 16, '#5e3f24'); px(3, 2, 10, 13, '#a97746'); px(8, 2, 1, 13, '#5e3f24'); px(10, 8, 2, 2, '#e0c060');
  }),
  12: make((px) => {
    px(0, 0, 16, 16, '#a98a62');
    for (let y = 3; y < 16; y += 4) px(0, y, 16, 1, '#927551');
  }),
  13: make((px) => {
    px(3, 1, 10, 14, '#5e3f24'); px(4, 2, 8, 4, '#e8e4da'); px(4, 6, 8, 8, '#4a6fa0'); px(4, 6, 8, 1, '#6d92c0');
  }),
  14: make((px) => {
    px(2, 4, 12, 8, '#9c6b3f'); px(2, 4, 12, 2, '#b8844f'); px(3, 12, 2, 3, '#5e3f24'); px(11, 12, 2, 3, '#5e3f24');
  }),
  15: make((px) => {
    px(2, 3, 12, 11, '#6d6a66'); px(4, 8, 8, 5, '#2b2826'); px(5, 10, 6, 3, '#e8742c'); px(7, 9, 2, 2, '#f6c343'); px(4, 4, 3, 2, '#2b2826'); px(9, 4, 3, 2, '#2b2826');
  }),
  16: make((px) => {
    px(0, 0, 16, 16, '#6e5236');
    for (let x = 2; x < 16; x += 5) for (let y = 2; y < 16; y += 5) { px(x, y, 2, 3, '#7fb04a'); px(x - 1, y, 4, 1, '#9ac95c'); }
  }),
  17: make((px) => {
    px(7, 2, 2, 12, '#8a5f38'); px(4, 13, 8, 2, '#5e3f24'); px(4, 5, 3, 3, '#c4455a'); px(9, 8, 3, 3, '#4a6fa0');
  }),
  19: make((px) => {
    px(0, 0, 16, 16, '#8b877f');
    for (let y = 0; y < 16; y += 5) { px(0, y, 16, 1, '#5d5a54'); px(y % 10 ? 5 : 11, y, 1, 5, '#5d5a54'); }
  }),
  20: make((px) => {
    for (const [x, y] of [[1, 9], [8, 9], [4, 5]]) { px(x, y, 7, 4, '#b59f6b'); px(x, y + 3, 7, 1, '#8a774c'); }
  }),
  21: make((px) => {
    px(2, 12, 12, 2, '#5e3f24');
    for (const x of [3, 7, 11]) { px(x, 8, 2, 4, '#cfd3d8'); px(x, 6, 1, 2, '#cfd3d8'); }
  }),
  22: make((px) => {
    px(4, 9, 8, 4, '#3d4a35'); px(6, 7, 4, 2, '#56684a'); px(7, 8, 2, 2, '#e0524d');
  }),
  23: make((px) => {
    px(3, 10, 10, 5, '#4b515c'); px(5, 6, 6, 5, '#77808f'); px(7, 0, 2, 7, '#2b2f36'); px(7, 8, 2, 2, '#e0b23c');
  }),
  24: make((px) => {
    px(1, 10, 5, 5, '#5e3f24'); px(10, 10, 5, 5, '#5e3f24'); px(4, 7, 8, 6, '#3a3d44'); px(6, 0, 4, 9, '#55596200'); px(6, 1, 4, 8, '#2b2f36'); px(5, 0, 6, 2, '#55595f');
  }),
  25: make((px) => {
    px(1, 6, 14, 7, '#7a5634'); px(1, 6, 14, 2, '#a97746'); px(2, 13, 2, 3, '#5e3f24'); px(12, 13, 2, 3, '#5e3f24');
    px(3, 3, 5, 3, '#9aa3ad'); px(10, 2, 2, 4, '#5e3f24'); px(9, 2, 4, 2, '#9aa3ad');
  }),
  26: make((px) => {
    px(0, 0, 16, 16, '#6e5236');
    for (let x = 1; x < 16; x += 5) for (let y = 1; y < 16; y += 5) { px(x + 1, y + 1, 1, 4, '#5f8f2f'); px(x, y, 3, 2, '#e3c24a'); px(x + 2, y + 2, 2, 1, '#9ac95c'); }
  }),
  27: make((px) => {
    px(0, 0, 16, 16, '#7a5a2e'); for (let y = 1; y < 16; y += 3) px(0, y, 16, 1, '#9c7a3c'); px(0, 0, 16, 1, '#5e4220'); px(0, 15, 16, 1, '#4a3418');
  }),
  28: make((px) => {
    px(3, 11, 10, 3, '#5e3f24'); px(5, 6, 6, 6, '#e8742c'); px(6, 4, 4, 4, '#f6c343'); px(7, 2, 2, 3, '#fff1b0');
  }),
  29: make((px) => {
    px(1, 5, 14, 8, '#6d5a7a'); px(1, 5, 14, 2, '#8c78a0'); px(2, 13, 2, 3, '#3a3048'); px(12, 13, 2, 3, '#3a3048');
    px(3, 2, 4, 4, '#cfe8ff'); px(4, 3, 2, 2, '#5ad7ff'); px(9, 3, 4, 3, '#e8e4da'); px(9, 4, 4, 1, '#9aa3ad');
  }),
  18: make((px) => {
    px(7, 6, 2, 9, '#6b4a2b'); px(6, 2, 4, 5, '#e8742c'); px(7, 3, 2, 3, '#f6c343');
  }),
};

export const COLORS = ['#e0524d', '#4d8be0', '#e0b23c', '#57b560', '#a366d6', '#e07fb0', '#3cc0c0', '#e8883a'];
const SKIN = ['#e8b98f', '#c98f66', '#f0cba6', '#96684a'];
const HAIR = ['#3a2a1e', '#c99a45', '#1e1e22', '#8c3f28', '#d8d4cc'];

const cache = new Map();
export function person(colony, id) {
  const key = colony * 100000 + id;
  if (!cache.has(key)) cache.set(key, make((px) => {
    const skin = SKIN[id % 4], hair = HAIR[(id * 7) % 5], shirt = COLORS[colony];
    px(4, 14, 8, 2, 'rgba(0,0,0,.25)');
    px(5, 12, 2, 3, '#33303a'); px(9, 12, 2, 3, '#33303a');
    px(4, 7, 8, 6, shirt); px(3, 8, 1, 4, skin); px(12, 8, 1, 4, skin);
    px(5, 2, 6, 5, skin); px(5, 1, 6, 2, hair); px(4, 2, 1, id % 3 ? 2 : 4, hair); px(11, 2, 1, id % 3 ? 2 : 4, hair);
    px(6, 4, 1, 1, '#1e1e22'); px(9, 4, 1, 1, '#1e1e22');
  }));
  return cache.get(key);
}

export const animal = make((px) => {
  px(3, 7, 9, 5, '#b59a74'); px(10, 4, 4, 5, '#b59a74'); px(10, 2, 1, 3, '#8f7755'); px(13, 2, 1, 3, '#8f7755');
  px(12, 5, 1, 1, '#1e1e22'); px(4, 12, 1, 3, '#8f7755'); px(10, 12, 1, 3, '#8f7755'); px(2, 7, 1, 2, '#e8e4da');
});

const bandit = (bow) => make((px) => {
  px(5, 12, 2, 3, '#2b2826'); px(9, 12, 2, 3, '#2b2826'); px(4, 7, 8, 6, '#4d3b33');
  px(5, 2, 6, 5, '#c98f66'); px(4, 1, 8, 3, '#7a2e2e'); px(6, 4, 1, 1, '#000'); px(9, 4, 1, 1, '#000'); px(5, 5, 6, 2, '#7a2e2e');
  if (bow) { px(13, 4, 1, 9, '#c99a45'); px(12, 3, 1, 1, '#c99a45'); px(12, 13, 1, 1, '#c99a45'); }
  else px(13, 4, 2, 8, '#cfd3d8');
});
const robot = (w, h, body, eye) => make((px) => {
  const x = 8 - w / 2, y = 14 - h;
  px(x, y, w, h - 3, body); px(x, y, w, 1, '#c9a58a'); px(x + 1, 11, 2, 4, '#3a3330'); px(x + w - 3, 11, 2, 4, '#3a3330');
  px(x + 2, y + 2, w - 4, 2, '#1e1b1a'); px(7, y + 2, 2, 2, eye);
});
export const FOE = {
  bandit: bandit(false),
  archer: bandit(true),
  cutter: robot(8, 11, '#8c5a3c', '#ff5a4a'),
  hulk: robot(14, 13, '#6f5243', '#ffb03a'),
  sniper: robot(6, 13, '#7d6a5a', '#5ad7ff'),
  ram: robot(12, 9, '#9a4f32', '#ffe25a'),
  beast: make((px) => {
    px(2, 7, 10, 5, '#6b4233'); px(10, 4, 5, 5, '#6b4233'); px(13, 5, 1, 1, '#ff5a4a'); px(3, 12, 2, 3, '#4a2d23'); px(9, 12, 2, 3, '#4a2d23'); px(14, 8, 2, 1, '#e8e4da');
  }),
};

// иконки ресурсов
export const ICON = {
  wood: make((px) => { px(2, 5, 12, 7, '#8a5f38'); px(2, 5, 12, 2, '#a97746'); px(12, 5, 2, 7, '#d8b07a'); px(13, 7, 1, 2, '#8a5f38'); }),
  stone: make((px) => { px(3, 6, 10, 7, '#8d877d'); px(5, 4, 6, 3, '#a39d92'); px(3, 11, 10, 2, '#6d6860'); px(6, 7, 2, 2, '#b8b2a6'); }),
  metal: make((px) => { px(2, 8, 12, 5, '#9fb4c8'); px(4, 6, 8, 2, '#c9d6e2'); px(2, 12, 12, 1, '#6c7f92'); }),
  raw: make((px) => { px(3, 5, 9, 7, '#c4455a'); px(4, 6, 4, 2, '#e07f8e'); px(11, 9, 3, 2, '#e8e4da'); px(13, 8, 1, 4, '#e8e4da'); }),
  meal: make((px) => { px(2, 10, 12, 3, '#d8d4cc'); px(4, 7, 8, 3, '#e0b23c'); px(5, 6, 3, 1, '#57b560'); px(9, 6, 2, 1, '#c4455a'); }),
  coins: make((px) => { px(4, 4, 8, 8, '#f6d94a'); px(5, 3, 6, 10, '#f6d94a'); px(3, 5, 10, 6, '#f6d94a'); px(6, 6, 4, 4, '#c9a62a'); px(7, 7, 2, 2, '#f6d94a'); }),
};

export const ARTIFACT = make((px) => {
  px(6, 1, 4, 2, '#e8fbff'); px(4, 3, 8, 4, '#7fe0ff'); px(3, 7, 10, 3, '#4ab8f0'); px(5, 10, 6, 3, '#2d86c8'); px(7, 13, 2, 2, '#1d5f99');
  px(5, 4, 2, 2, '#ffffff');
});

const drones = new Map();
export function drone(colony) {
  if (!drones.has(colony)) drones.set(colony, make((px) => {
    px(4, 14, 8, 2, 'rgba(0,0,0,.25)');
    px(3, 6, 10, 7, '#5c6470'); px(3, 6, 10, 1, '#8a94a2'); px(4, 9, 8, 2, COLORS[colony]);
    px(5, 3, 6, 4, '#3a4048'); px(6, 4, 4, 2, '#5ad7ff'); px(1, 8, 2, 3, '#3a4048'); px(13, 8, 2, 3, '#3a4048');
    px(4, 13, 2, 2, '#2b2f36'); px(10, 13, 2, 2, '#2b2f36');
  }));
  return drones.get(colony);
}
