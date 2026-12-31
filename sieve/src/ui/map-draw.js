// What is written over the picture of the ground (ui/map.js), so that it can be read as a map: the way north, how long a piece of it is, and the names of the places. In both looks, over any ground.
//   overlay(P, map, marks)      P: the Pix of the top sheet; map: { S, span, R, c, n, world, z }; marks: [{ x, y, name, rank }] in our pixels, the ones shown. The lower the rank the sooner it gets its name
//   legendOf(world) -> [[colour, words]]      what the colours of the ground mean, the ones this world has
import { FINE, css, srgb } from './pix.js';
import { far } from './text.js';
import { cross, dot } from '../core/math.js';
import { Ink } from '../planet/ink.js';


const PALE = [240, 242, 232], VOID = [7, 8, 12], ROUND = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
const font = () => (FINE.on ? FINE.font(9.5) : "10px 'Seeker Pixel'");
let pen = null; const wide = (s) => { pen = pen || document.createElement('canvas').getContext('2d'); pen.font = font(); return pen.measureText(s).width; };
// letters with a dark edge, on whole pixels in the pixel look
function write(P, s, x, y, col = PALE) {
  if (FINE.on) { P.vec((g) => { g.font = font(); g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 2.6; g.strokeStyle = css(VOID, 0.86); g.strokeText(s, x, y); g.fillStyle = css(col); g.fillText(s, x, y); }); return; }
  const w = Math.ceil(wide(s)) + 2, h = 14, c = pen.canvas; c.width = w; c.height = h; pen.font = font(); pen.fillStyle = '#fff'; pen.textBaseline = 'alphabetic'; pen.fillText(s, 1, 10); const a = pen.getImageData(0, 0, w, h).data, on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && a[(j * w + i) * 4 + 3] > 120; x = Math.round(x) - 1; y = Math.round(y) - 10;
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if (on(i, j)) P.set(x + i, y + j, col); else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1) || on(i - 1, j - 1)) P.set(x + i, y + j, VOID, 0.8);
}
const line = (P, L, col = PALE, w = 1.1) => { if (FINE.on) P.vec((g) => { g.lineCap = g.lineJoin = 'round'; for (const [c, k, a] of [[VOID, w + 1.7, 0.82], [col, w, 1]]) { g.strokeStyle = css(c, a); g.lineWidth = k; g.beginPath(); L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } }); else for (const pass of [0, 1]) for (let i = 1; i < L.length; i++) { const [x0, y0] = L[i - 1], [x1, y1] = L[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); if (pass) P.set(x, y, col); else for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P.set(x + a, y + b, VOID, 0.8); } } };
// which way north lies on the sheet, in the middle of it: 0 is up. The sheet turns with whoever goes far over it
export function northOn(c, n) { const t = [-c[1] * c[0], 1 - c[1] * c[1], -c[1] * c[2]], l = Math.hypot(...t); if (l < 1e-3) return 0; const e = cross(n, c); return Math.atan2(dot(t, e), dot(t, n)); }

export function overlay(P, m, marks) {
  const { S } = m, taken = [];
  // how long
  const most = S * 0.3, per = m.span / S; let k = ROUND[0]; for (const r of ROUND) if (r / per <= most) k = r; const w = k / per, x0 = 9, y0 = S - 9; line(P, [[x0, y0 - 4], [x0, y0], [x0 + w, y0], [x0 + w, y0 - 4]]); if (w > 30) line(P, [[x0 + w / 2, y0 - 3], [x0 + w / 2, y0]]); write(P, far(k), x0 + 1, y0 - 7); taken.push([x0 - 3, y0 - 19, Math.max(w, wide(far(k))) + 8, 24]);
  // where north is
  const a = northOn(m.c, m.n), nx = S - 16, ny = 19, s = Math.sin(a), q = -Math.cos(a), at = (f, r) => [nx + s * f - q * r, ny + q * f + s * r]; line(P, [at(-8, 0), at(8, 0)]); line(P, [at(3.5, -3.2), at(8, 0), at(3.5, 3.2)]); { const [lx, ly] = at(-14, 0); write(P, 'N', lx - wide('N') / 2, ly + 3.5); } taken.push([nx - 14, ny - 14, 30, 34]);
  // names: each once where there is room for it, beside its sign and never over another
  const hits = (b) => taken.some((t) => b[0] < t[0] + t[2] && t[0] < b[0] + b[2] && b[1] < t[1] + t[3] && t[1] < b[1] + b[3]); taken.push([S / 2 - 11, S / 2 - 11, 22, 22]); for (const o of marks) taken.push([o.x - 5, o.y - 5, 10, 10]); let n = 0;
  for (const o of [...marks].sort((u, v) => u.rank - v.rank)) { if (!o.name || n >= 14) continue; const l = Math.ceil(wide(o.name)); for (const [dx, dy] of [[8, 3], [-8 - l, 3], [-l / 2, 15], [-l / 2, -8], [15, 3], [-15 - l, 3], [-l / 2, 22], [-l / 2, -15], [13, 17], [-13 - l, 17], [13, -11], [-13 - l, -11]]) { const b = [o.x + dx - 1, o.y + dy - 9, l + 2, 12]; if (b[0] < 3 || b[1] < 3 || b[0] + b[2] > S - 3 || b[1] + b[3] > S - 3 || hits(b)) continue; taken.push(b); write(P, o.name, o.x + dx, o.y + dy, o.col || PALE); n++; break; } }
}

export function legendOf(world) {
  const I = new Ink(world), L = [], land = world.land; if (land.sea !== null) L.push([I.deep, 'deep water'], [I.shelf, 'shallow water']); L.push([I.low, 'low ground'], [I.high, 'high ground']); if (I.skin) L.push([I.other, 'other ground']); if (world.kind === 'land') { L.push([I.rock, 'mountains']); if (world.life > 0.25) L.push([I.leaf[0], 'thick growth']); if (land.cap || land.snow < 700) L.push([I.snow, 'snow']); } if (land.sheet !== undefined) L.push([I.sheet, 'thin water']); return L.map(([c, w]) => [srgb(c), w]);
}

