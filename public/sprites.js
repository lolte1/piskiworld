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
