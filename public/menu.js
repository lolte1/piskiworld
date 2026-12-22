// Живой пиксельный фон меню: ночь на чужой планете, колония у костра
import { COLORS, person } from './sprites.js';

const BW = 320, BH = 180;
const cv = document.getElementById('bg');
const g = cv.getContext('2d');
cv.width = BW;
cv.height = BH;

let seed = 7;
const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const stars = Array.from({ length: 140 }, () => ({ x: r() * BW, y: r() * 110, s: r() < 0.15 ? 2 : 1, p: r() * 6 }));
// профили гор: дальние, средние, ближние холмы
const ridge = (n, amp, base, rough) => {
  const pts = [];
  let h = 0, v = 0;
  for (let i = 0; i < n; i++) { v += (r() - 0.5) * rough; v *= 0.9; h += v; h *= 0.97; pts.push(base + h * amp); }
  return pts;
};
const clampTo = (a, lo, hi) => a.map((v) => Math.max(lo, Math.min(hi, v)));
// концы профиля сводим, чтобы прокрутка шла без шва
const loop = (a) => a.map((v, i) => (i < 60 ? v + (a[a.length - 60 + i] - v) * (1 - i / 60) : v));
const far = loop(clampTo(ridge(640, 1.4, 112, 3), 92, 128)), mid = loop(clampTo(ridge(640, 1, 132, 2.4), 118, 146));
const trees = Array.from({ length: 40 }, () => ({ x: r() * 640, h: 6 + r() * 8 }));
const SKY = ['#120b25', '#1a1033', '#22163f', '#2b1c4a', '#332453', '#3b2c5a', '#45365f', '#514163'];

function px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }

function planet(t) {
  const cx = 248, cy = 42, R = 22;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = x * x + y * y;
    if (d > R * R) continue;
    const band = Math.floor((y + R + Math.sin((x + t * 2) * 0.15)) / 5) % 3;
    const lit = x + y * 0.4 < 6;
    px(cx + x, cy + y, 1, 1, lit ? ['#c97b52', '#b0603f', '#d99a68'][band] : ['#6e3a2c', '#5a2f25', '#7a4632'][band]);
  }
  // кольцо
  for (let a = 0; a < Math.PI * 2; a += 0.01) {
    const x = Math.cos(a) * 36, y = Math.sin(a) * 7;
    const back = Math.sin(a) < 0;
    if (back && x * x + (y * 1.6) ** 2 < R * R) continue;
    px(cx + x, cy + y - x * 0.18, 1, 1, back ? '#8a6f86' : '#d8c3b8');
  }
}

let shoot = null;
function frame(now) {
  requestAnimationFrame(frame);
  if (cv.offsetParent === null) return;
  const t = now / 1000;
  px(0, 0, BW, BH, SKY.at(-1));
  SKY.forEach((c, i) => px(0, i * 16, BW, 16, c));
  // мягкий переход между полосами неба
  for (let i = 1; i < SKY.length; i++) for (let x = (i % 2); x < BW; x += 2) px(x, i * 16 - 1, 1, 1, SKY[i - 1]);
  for (const s of stars) {
    const tw = Math.sin(t * 2 + s.p) > 0.6;
    px(s.x, s.y, s.s, s.s, tw ? '#ffffff' : '#a9a3c9');
  }
  if (!shoot && r() < 0.004) shoot = { x: r() * 200, y: r() * 40, l: 0 };
  if (shoot) {
    shoot.l += 1;
    for (let k = 0; k < 8; k++) px(shoot.x + shoot.l * 3 - k * 2, shoot.y + shoot.l - k * 0.7, 1, 1, k ? '#bcb6e8' : '#fff');
    if (shoot.l > 40) shoot = null;
  }
  planet(t);
  px(60, 30, 5, 5, '#cfd6e0'); px(61, 30, 4, 1, '#e8edf3'); px(63, 33, 2, 2, '#9ea8b6');
  px(130, 18, 3, 3, '#e0c9a6');
  const off = (t * 3) % 320, off2 = (t * 7) % 320;
  for (let x = 0; x < BW; x++) {
    const h1 = far[Math.floor(x + off) % 640];
    px(x, h1, 1, BH - h1, '#2a2350');
    const h2 = mid[Math.floor(x + off2) % 640];
    px(x, h2, 1, BH - h2, '#1d3a3a');
  }
  for (const tr of trees) {
    const x = (tr.x - off2 + 640) % 640;
    if (x > BW) continue;
    const base = mid[Math.floor(x + off2) % 640];
    px(x, base - tr.h, 3, tr.h, '#143030');
    px(x - 1, base - tr.h + 2, 5, tr.h - 4, '#143030');
  }
  // передний план: поляна колонии
  px(0, 150, BW, 30, '#22402c');
  for (let x = 0; x < BW; x += 3) px(x, 150 + ((x * 7) % 3), 1, 1, '#2f5a3a');
  // хижина
  px(30, 128, 40, 22, '#5e3f24'); px(32, 130, 36, 18, '#8a5f38');
  for (let y = 132; y < 148; y += 4) px(32, y, 36, 1, '#6b4a2b');
  px(26, 122, 48, 6, '#3a2a1e'); px(46, 138, 8, 12, '#3a2a1e');
  px(36, 134, 5, 4, (Math.floor(t * 2) % 7) ? '#f6c343' : '#e8742c');
  // турель
  px(262, 138, 12, 12, '#4b515c'); px(265, 132, 6, 7, '#77808f'); px(270, 128, 12, 2, '#2b2f36'); px(267, 134, 2, 2, '#e0b23c');
  // костёр
  const fx = 150, fy = 152;
  px(fx - 6, fy, 12, 2, '#5e3f24');
  for (let k = 0; k < 12; k++) {
    const h = 3 + ((Math.sin(t * 9 + k * 1.7) + 1) * 3);
    px(fx - 4 + (k % 8), fy - h, 1, h, k % 3 ? '#e8742c' : '#f6c343');
  }
  for (let k = 0; k < 5; k++) {
    const life = (t * 0.7 + k * 0.2) % 1;
    px(fx - 2 + Math.sin(k * 3 + t) * 4, fy - 8 - life * 28, 1, 1, life < 0.5 ? '#f6c343' : '#a8552a');
  }
  // свет костра
  g.fillStyle = 'rgba(246,160,67,.08)';
  g.beginPath(); g.ellipse(fx, fy, 60, 18, 0, 0, Math.PI * 2); g.fill();
  // колонисты у огня и один дозорный
  g.drawImage(person(0, 3), fx - 26, fy - 14);
  g.drawImage(person(3, 7), fx + 10, fy - 14);
  g.drawImage(person(1, 12), fx - 8, fy - 6);
  const walk = 190 + Math.abs(((t * 8) % 80) - 40);
  g.drawImage(person(4, 5), walk, fy - 14 + (Math.floor(t * 6) % 2));
}
requestAnimationFrame(frame);

// музыка меню: играет после первого нажатия (браузеры не дают включать звук сами)
const music = new Audio('/sfx/music_menu.mp3');
music.loop = true;
music.volume = 0.4;
const btn = document.getElementById('music');
let wanted = localStorage.getItem('piski-music') !== 'off';
music.addEventListener('error', () => (btn.hidden = true));
const paint = () => btn.classList.toggle('off', !wanted);
paint();
const play = () => { if (wanted && document.getElementById('game').hidden) music.play().catch(() => {}); };
addEventListener('pointerdown', play, { once: true });
btn.onclick = (e) => {
  e.stopPropagation();
  wanted = !wanted;
  try { localStorage.setItem('piski-music', wanted ? 'on' : 'off'); } catch { /* без сохранения */ }
  paint();
  if (wanted) music.play().catch(() => {}); else music.pause();
};
export function stopMenuMusic() { music.pause(); }
export { COLORS };
