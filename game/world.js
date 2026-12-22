// Генерация карты
export const W = 160, H = 160;
export const T = { GRASS: 0, FOREST: 1, DIRT: 2, SNOW: 3, SAND: 4, WATER: 5, MOUNTAIN: 6 };
// объекты на клетке
export const O = { NONE: 0, TREE: 1, BUSH: 2, ROCK: 3, ORE: 4, BUSH_EMPTY: 5, WALL: 10, DOOR: 11, FLOOR: 12, BED: 13, TABLE: 14, STOVE: 15, FARM: 16, GAME: 17, TORCH: 18, SWALL: 19, SANDBAG: 20, TRAP: 21, MINE: 22, TURRET: 23, CANNON: 24, WORKSHOP: 25, CROP: 26, HUT: 27, FIRE: 28, BENCH: 29, SCRAP: 30, DEPOSIT: 31, RUIN: 32, FORGE1: 33, FORGE2: 34, FORGE3: 35, RECYCLER: 36,
  SOLAR: 37, WIND: 38, GEN: 39, BATTERY: 40, LAMP: 41, ESTOVE: 42, TV: 43, HORSESHOE: 44, GRAVE: 45, GRAVE_FULL: 46, TILE: 47, MFLOOR: 48, CAMPFIRE: 49, HEATER: 50, TAILOR: 51 };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(r, cell) {
  const n = Math.ceil(W / cell) + 2;
  const g = Array.from({ length: n * n }, r);
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x / cell, gy = y / cell, ix = gx | 0, iy = gy | 0, fx = s(gx - ix), fy = s(gy - iy);
    const a = g[iy * n + ix], b = g[iy * n + ix + 1], c = g[(iy + 1) * n + ix], d = g[(iy + 1) * n + ix + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

// 8 стартовых точек по кругу
export const SPAWNS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return { x: Math.round(W / 2 + Math.cos(a) * 60), y: Math.round(H / 2 + Math.sin(a) * 60) };
});

// деревни ботов-фракций и центр, где падает артефакт
export const CENTER = { x: W / 2, y: H / 2 };
export const VILLAGES = [30, 150, 270].map((deg) => {
  const a = (deg / 180) * Math.PI;
  return { x: Math.round(W / 2 + Math.cos(a) * 34), y: Math.round(H / 2 + Math.sin(a) * 34) };
});

export function makeWorld(seed) {
  const r = rng(seed);
  const height = noise(r, 22), wet = noise(r, 28), cold = noise(r, 36), fine = noise(r, 7);
  const terrain = new Uint8Array(W * H), obj = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const h = height(x, y) * 0.8 + fine(x, y) * 0.2;
    const m = wet(x, y), c = cold(x, y) * 0.7 + (1 - y / H) * 0.3;
    let t = T.GRASS;
    if (h < 0.29) t = T.WATER;
    else if (h > 0.71) t = T.MOUNTAIN;
    else if (h < 0.33) t = T.SAND;
    else if (c > 0.64) t = T.SNOW;
    else if (m > 0.58) t = T.FOREST;
    else if (m < 0.34) t = T.DIRT;
    terrain[i] = t;
    const p = r();
    if (t === T.MOUNTAIN) obj[i] = p < 0.02 ? O.DEPOSIT : p < 0.11 ? O.ORE : O.ROCK;
    else if (t === T.FOREST) obj[i] = p < 0.28 ? O.TREE : p < 0.31 ? O.BUSH : 0;
    else if (t === T.GRASS) obj[i] = p < 0.04 ? O.TREE : p < 0.055 ? O.BUSH : 0;
    else if (t === T.SNOW) obj[i] = p < 0.06 ? O.TREE : 0;
    else if (t === T.DIRT) obj[i] = p < 0.015 ? O.ROCK : 0;
  }
  // у каждой стартовой точки чистая поляна и гарантированные дерево, камень, металл и ягоды
  for (const s of SPAWNS) {
    for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
      const i = (s.y + dy) * W + s.x + dx, d = Math.hypot(dx, dy);
      if (d < 9) { terrain[i] = T.GRASS; obj[i] = 0; }
      else if (d < 12 && (terrain[i] === T.WATER || terrain[i] === T.MOUNTAIN)) { terrain[i] = T.GRASS; obj[i] = 0; }
    }
    const patch = (ox, oy, kind, n) => {
      for (let k = 0; k < n; k++) obj[(s.y + oy + ((k / 4) | 0)) * W + s.x + ox + (k % 4)] = kind;
    };
    patch(-8, -6, O.TREE, 16);
    patch(5, -6, O.ROCK, 8);
    patch(5, -4, O.ORE, 4);
    patch(-7, 4, O.BUSH, 8);
    patch(5, -2, O.DEPOSIT, 2);
    patch(6, 4, O.SCRAP, 3);
  }
  // руины: обломки стен, внутри металлолом и детали
  const far = (x, y, d) => [...SPAWNS, ...VILLAGES, CENTER].every((s) => Math.hypot(s.x - x, s.y - y) > d);
  for (let n = 0, placed = 0; n < 400 && placed < 9; n++) {
    const x = 8 + ((r() * (W - 16)) | 0), y = 8 + ((r() * (H - 16)) | 0), w = 5 + ((r() * 4) | 0), h = 4 + ((r() * 4) | 0);
    if (!far(x, y, 16)) continue;
    let ok = true;
    for (let dy = 0; dy <= h && ok; dy++) for (let dx = 0; dx <= w; dx++) { const t = terrain[(y + dy) * W + x + dx]; if (t === T.WATER || t === T.MOUNTAIN) { ok = false; break; } }
    if (!ok) continue;
    placed++;
    for (let dy = 0; dy <= h; dy++) for (let dx = 0; dx <= w; dx++) {
      const i = (y + dy) * W + x + dx, edge = dx === 0 || dy === 0 || dx === w || dy === h;
      terrain[i] = T.DIRT;
      obj[i] = edge ? (r() < 0.62 ? O.RUIN : 0) : r() < 0.22 ? O.SCRAP : r() < 0.03 ? O.DEPOSIT : 0;
    }
  }
  const clearing = (s, r) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.hypot(dx, dy) > r) continue;
      const i = (s.y + dy) * W + s.x + dx;
      terrain[i] = T.GRASS; obj[i] = 0;
    }
  };
  clearing(CENTER, 4);
  for (const v of VILLAGES) {
    clearing(v, 7);
    for (const [ox, oy] of [[-4, -3], [3, -3], [-4, 3], [3, 3]]) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) obj[(v.y + oy + dy) * W + v.x + ox + dx] = O.HUT;
    obj[v.y * W + v.x] = O.FIRE;
  }
  return { terrain, obj };
}

export const solid = (o) => o === O.TREE || o === O.ROCK || o === O.ORE || o === O.WALL || o === O.SWALL || o === O.TURRET || o === O.CANNON || o === O.HUT || o === O.DEPOSIT || o === O.RUIN
  || o === O.SOLAR || o === O.WIND || o === O.GEN || o === O.BATTERY;
