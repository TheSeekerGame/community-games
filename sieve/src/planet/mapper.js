// A map of some ground as seen from straight above, for the window `map` (ui/map.js). Runs in a worker of its own (this same file).
//   drawMap(world, { c, n: which way is up, span: meters across, size: pixels across }) -> { size, rgb: Uint8 x4, a = 0 where the world ends, step: meters between two lines of equal height }
//   cell: 0: ore is dots of one pixel; more: round dots so many pixels apart, larger where there is more of it
// Distances from the middle are true, in every direction. In the colours of a map (ink.js). Hills are lit from the upper left. Dots of ore lie where rocky() says there is some.
import { Terrain, rocky } from './terrain.js';
import { Ink } from './ink.js';
import { cross } from '../core/math.js';
import { coatsOf, coatAt } from './coats.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const ORE = [255, 184, 119];
let T = null, ink = null, of = '';
export function drawMap(world, q) { const g = steps(world, q); for (;;) { const s = g.next(); if (s.done) return s.value; } }
// the same a few rows at a time, so that whoever waits for another one need not wait for this
const NICE = [5, 10, 20, 50, 100, 200, 500];
function* steps(world, { c, n, span, size, cell = 0 }) {
  const id = `${world.seed}.${world.gen || 0}`; if (of !== id) { T = new Terrain(world); of = id; ink = new Ink(world); } const R = world.radius, sea = world.land.sea, px = span / size, e = cross(n, c), rgb = new Uint8Array(size * size * 4), H = new Float32Array(size * size), A = new Float32Array(size * size), K = new Uint8Array(size * size), W = new Uint8Array(size * size), C = new Float32Array(size * size * 3), coats = coatsOf(T.world), oc = {};
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
    if (!i && j && j % 24 === 0) yield; const x = (i + 0.5 - size / 2) * px, y = (size / 2 - j - 0.5) * px, l = Math.hypot(x, y) || 1, a = l / R; if (a > Math.PI / 2) { H[k] = NaN; continue; }
    const s = Math.sin(a) / l, q = Math.cos(a), X = c[0] * q + (e[0] * x + n[0] * y) * s, Y = c[1] * q + (e[1] * x + n[1] * y) * s, Z = c[2] * q + (e[2] * x + n[2] * y) * s, o = T.sample(X, Y, Z, px * 1.2, !!coats), wet = ink.at(o, T, X, Y, Z, coats && coatAt(T.world, o, oc));
    H[k] = sea === null ? o.alt : Math.max(o.alt, sea); A[k] = o.alt; W[k] = wet * 255; K[k] = wet > 0.5 || (sea !== null && o.alt < sea) ? 0 : (rocky(o, world.kind) || 0) * 255; C[k * 3] = ink.r; C[k * 3 + 1] = ink.g; C[k * 3 + 2] = ink.b;
  }
  // light from the upper left, softly bounded and stretched the coarser it is; steep ground a little darker whichever way it lies; lines of equal height, every fifth stronger; and a line along the shore
  const steep = 1.5 * Math.pow(Math.max(1, px / 6), 0.3), step = NICE.find((v) => v >= px * 5) || 500, fine = size > 260, pix = fine ? size / 560 : 1; const at = (i, j) => H[Math.max(0, Math.min(size - 1, j)) * size + Math.max(0, Math.min(size - 1, i))];
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
    if (!i && j && j % 100 === 0) yield; if (Number.isNaN(H[k])) continue; const h = H[k], or = (v) => (Number.isNaN(v) ? h : v), gx = (or(at(i + 1, j)) - or(at(i - 1, j))) / (2 * px), gy = (or(at(i, j + 1)) - or(at(i, j - 1))) / (2 * px), g = Math.hypot(gx, gy), far = 3, open = h - (or(at(i + far, j)) + or(at(i - far, j)) + or(at(i, j + far)) + or(at(i, j - far))) / 4, dry = 1 - W[k] / 255, up = (gx + gy) * 0.8 * steep, lit = (1 + dry * ((up > 0 ? 0.5 : 0.62) * up / (1 + Math.abs(up)) * 1.35 - 0.16 * S(0.25, 1, g) + 0.22 * Math.max(-1, Math.min(1, open / (px * 2.2 + 3))))), cool = Math.max(0, 1 - lit) * 0.35;
    let ore = 0; if (!cell) ore = K[k] / 255 > 0.25 + B[(j & 3) * 4 + (i & 3)] / 16 * 1.6 ? 1 : 0; else if (K[k]) { const a = (i + j) / (cell * 1.414), b = (i - j) / (cell * 1.414), o = K[k] / 255, r = cell * 0.27 * Math.sqrt(S(0.2, 1, o)); ore = cell < 3.5 ? 0 : Math.max(0, Math.min(1, r - Math.hypot(a - Math.floor(a) - 0.5, b - Math.floor(b) - 0.5) * cell + 0.5)) * Math.min(1, r) * 0.9; }
    let ln = 0; if (fine && dry > 0.5 && g > 0.012) { const v = h / step, d = Math.abs(v - Math.round(v)) * step / (g * px); ln = Math.max(0, Math.min(1, pix * 0.75 - d + 0.5)) * (Math.round(v) % 5 === 0 ? 0.42 : 0.2) * S(0.012, 0.04, g); }
    if (sea !== null && fine) { const ax = i > 0 && i < size - 1 ? A[k + 1] - A[k - 1] : 0, ay = j > 0 && j < size - 1 ? A[k + size] - A[k - size] : 0, d = Math.abs(A[k] - sea) * 2 / (Math.hypot(ax, ay) || 1e9); ln = Math.max(ln, Math.max(0, Math.min(1, pix * 1.1 - d + 0.5)) * 0.6); }
    const tint = [1 - cool, 1 - cool * 0.55, 1 + cool * 0.25]; for (let q = 0; q < 3; q++) { const v = Math.sqrt(Math.min(1, Math.max(0, C[k * 3 + q] * lit * tint[q]))) * 252 * (1 - ln), O = ORE[q] * Math.min(1, 0.72 + lit * 0.28); rgb[k * 4 + q] = v + (O - v) * ore; } rgb[k * 4 + 3] = 255;
  }
  return { size, rgb, step };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let last = 0; self.onmessage = async (e) => { const { world, job, ...q } = e.data, g = steps(world, q); last = job; let t = performance.now(); for (;;) { const s = g.next(); if (s.done) { self.postMessage({ job, ...s.value }, [s.value.rgb.buffer]); return; } if (performance.now() - t > 25) { await new Promise((f) => setTimeout(f, 0)); if (last !== job) return; t = performance.now(); } } };          // a newer question ends an older one
}
