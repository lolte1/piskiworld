// A* по клеткам, 8 направлений
import { W, H, T, O, solid } from './world.js';

const N = W * H;
const gScore = new Float32Array(N), from = new Int32Array(N), mark = new Uint32Array(N), closed = new Uint32Array(N);
let stamp = 0;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];

// canPass(i) решает, можно ли встать на клетку; near = достаточно подойти вплотную
export function findPath(start, goal, canPass, near = false, limit = 6000) {
  const gx = goal % W, gy = (goal / W) | 0;
  const done = (i) => (near ? Math.max(Math.abs((i % W) - gx), Math.abs(((i / W) | 0) - gy)) <= 1 : i === goal);
  if (done(start)) return [];
  if (!near && !canPass(goal)) return null;
  stamp++;
  const heap = [];
  const push = (i, f) => {
    let c = heap.length;
    heap.push([f, i]);
    while (c) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let p = 0;
      for (;;) {
        let c = p * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[p][0] <= heap[c][0]) break;
        [heap[p], heap[c]] = [heap[c], heap[p]];
        p = c;
      }
    }
    return top[1];
  };
  gScore[start] = 0; mark[start] = stamp; push(start, 0);
  let seen = 0;
  while (heap.length && seen < limit) {
    const cur = pop();
    if (closed[cur] === stamp) continue;
    closed[cur] = stamp; seen++;
    if (done(cur)) {
      const path = [];
      for (let i = cur; i !== start; i = from[i]) path.push(i);
      return path.reverse();
    }
    const x = cur % W, y = (cur / W) | 0;
    for (const [dx, dy, cost] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const i = ny * W + nx;
      if (!canPass(i)) continue;
      if (dx && dy && (!canPass(y * W + nx) || !canPass(ny * W + x))) continue;
      const g = gScore[cur] + cost;
      if (mark[i] === stamp && g >= gScore[i]) continue;
      mark[i] = stamp; gScore[i] = g; from[i] = cur;
      const ax = Math.abs(nx - gx), ay = Math.abs(ny - gy);
      push(i, g + Math.max(ax, ay) + 0.41 * Math.min(ax, ay));
    }
  }
  return null;
}

export const walkable = (terrain, obj, i) => terrain[i] !== T.WATER && !solid(obj[i]);
export const isDoor = (o) => o === O.DOOR;
