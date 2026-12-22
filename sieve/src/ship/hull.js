// The ship's one shape. Hull, cabin walls, windows, roots and glass are all drawn from the
// same functions, so the inside fits the outside everywhere.
//
// Ship frame: +z nose, +y up, +x to the left (port); y = 0 is the ground when landed.
// A point on the hull is (s, k): s runs along the body (equal to z until the nose bends
// down), k runs round it in COLS steps of even length: 0 left, 12 top, 24 right, 36 bottom.
import { clamp, lerp } from '../core/math.js';

export const FLOOR = 1.6, WALL = 0.2, COLS = 48;
//          s      z      y     half w half h tilt  power
const T = [
  [-8.45, -8.45, 3.34, 0.72, 0.68, 0, 2],
  [-7.4, -7.4, 3.20, 1.56, 1.34, 0, 2.1],
  [-6.0, -6.0, 3.04, 2.48, 1.84, 0, 2.3],
  [-4.0, -4.0, 2.95, 3.16, 2.08, 0, 2.45],
  [-1.5, -1.5, 2.92, 3.46, 2.16, 0, 2.55],
  [1.0, 1.0, 2.92, 3.50, 2.17, 0, 2.55],
  [3.2, 3.2, 2.90, 3.42, 2.10, 0, 2.5],
  [4.8, 4.8, 2.88, 3.12, 1.98, 0, 2.4],
  [6.1, 6.1, 2.70, 2.64, 1.83, 0.15, 2.2],
  [7.2, 7.2, 2.28, 1.98, 1.44, 0.42, 2.05],
  [8.0, 8.0, 1.84, 1.24, 0.94, 0.70, 2],
  [8.5, 8.46, 1.55, 0.60, 0.48, 0.86, 2],
  [8.72, 8.62, 1.46, 0.05, 0.05, 0.92, 2],
];
export const S0 = T[0][0], S1 = T[T.length - 1][0];

const cache = new Map();
export function section(s) {                                    // -> [z, y, w, h, tilt, power]
  s = clamp(s, S0, S1); const key = Math.round(s * 4096); let r = cache.get(key); if (r) return r;
  let i = 0; while (i < T.length - 2 && s > T[i + 1][0]) i++;
  const a = T[i], b = T[i + 1], p = T[Math.max(0, i - 1)], n = T[Math.min(T.length - 1, i + 2)], d = b[0] - a[0], t = (s - a[0]) / d, t2 = t * t, t3 = t2 * t;
  r = [];
  for (let j = 1; j < 7; j++) {
    const m0 = i ? (b[j] - p[j]) / (b[0] - p[0]) : (b[j] - a[j]) / d, m1 = i < T.length - 2 ? (n[j] - a[j]) / (n[0] - a[0]) : (b[j] - a[j]) / d;
    r.push((2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * d * m0 + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * d * m1);
  }
  cache.set(key, r); return r;
}

// even steps round the reference section
const ARC = (() => {
  const n = 600, a = [0], w = 3.5, h = 2.08, e = 2 / 2.6; let L = 0, px = w, py = 0;
  for (let i = 1; i <= n; i++) { const t = i / n * Math.PI / 2, x = Math.pow(Math.cos(t), e) * w, y = Math.pow(Math.sin(t), e) * h; L += Math.hypot(x - px, y - py); px = x; py = y; a.push(L); }
  return a.map((v) => v / L);
})();
function quarter(f) { const v = f / 12; let lo = 0, hi = 600; while (hi - lo > 1) { const m = (lo + hi) >> 1; ARC[m] <= v ? (lo = m) : (hi = m); } return (lo + (v - ARC[lo]) / (ARC[hi] - ARC[lo] || 1)) / 600 * Math.PI / 2; }
function unquarter(a) { const v = clamp(a / (Math.PI / 2), 0, 1) * 600, i = Math.min(599, Math.floor(v)); return lerp(ARC[i], ARC[i + 1], v - i) * 12; }
export function angle(k) { k = ((k % COLS) + COLS) % COLS; const q = Math.floor(k / 12), f = k - q * 12; return q % 2 ? (q + 1) * Math.PI / 2 - quarter(12 - f) : q * Math.PI / 2 + quarter(f); }
export function column(a) { const P = Math.PI / 2; a = ((a % (P * 4)) + P * 4) % (P * 4); const q = Math.floor(a / P), f = a - q * P; return q % 2 ? (q + 1) * 12 - unquarter(P - f) : q * 12 + unquarter(f); }

const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
export function point(s, k, inset = 0) {
  const [z, y, w, h, t, p] = section(s), a = angle(k), e = 2 / p, v = pw(Math.sin(a), e) * Math.max(0.01, h - inset);
  return [pw(Math.cos(a), e) * Math.max(0.01, w - inset), y + v * Math.cos(t), z + v * Math.sin(t)];
}
export function normal(s, k) {                                  // outward
  const a = point(s - 0.04, k), b = point(s + 0.04, k), c = point(s, k - 0.12), d = point(s, k + 0.12);
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
  const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}
export function off(s, k, d) { const p = point(s, k), n = normal(s, k); return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; }

// the hoop that has height y at z (they lean in the nose)
function hoopAt(z, y) { let s = z; for (let i = 0; i < 6; i++) { const q = section(s); s = clamp(s + (z - q[0] - (y - q[1]) * Math.tan(q[4])) * 0.8, S0, S1); } return s; }
// half the width of the ship at height y and place z, `inset` in from the skin
export function halfWidth(z, y, inset = WALL) {
  const [, yc, w, h, t, p] = section(hoopAt(z, y)), v = Math.abs((y - yc) / Math.cos(t)) / Math.max(0.01, h - inset);
  return v >= 1 ? 0 : Math.pow(1 - Math.pow(v, p), 1 / p) * Math.max(0, w - inset);
}
export function ceiling(z, x = 0, inset = WALL) {
  const [, yc, w, h, , p] = section(z), u = Math.abs(x) / (w - inset);
  return u >= 1 ? yc : yc + Math.pow(1 - Math.pow(u, p), 1 / p) * (h - inset);
}
export function kAt(s, y, side = 1, inset = 0) {                // the column at height y, on the left (1) or right (-1)
  const [, yc, , h, t, p] = section(s), v = clamp((y - yc) / Math.cos(t) / (h - inset), -1, 1), a = Math.asin(pw(v, p / 2)), k = column(a);
  return side > 0 ? (k > 24 ? k - 48 : k) : 24 - (k > 24 ? k - 48 : k);
}

// ---- openings. cell: the patch of the grid [s0, s1, k0, k1]; hole: the opening in it; n: how square
export const OPEN = [
  { id: 'table', cell: [-0.35, 3.15, -3, 5], hole: [-0.17, 2.97, -2.62, 4.75], n: 5 },
  { id: 'garden', cell: [-3.3, -0.9, -2, 4], hole: [-3.08, -1.12, -1.1, 3.7], n: 4 },
  { id: 'galley', cell: [0.15, 2.65, 22, 25], hole: [0.33, 2.47, 22.16, 24.84], n: 4.5 },
  { id: 'port', cell: [-5.3, -4.1, 21, 24], hole: [-5.13, -4.27, 21.78, 23.86], n: 2.2 },
  { id: 'port2', cell: [-5.3, -4.1, 0, 3], hole: [-5.13, -4.27, 0.14, 2.22], n: 2.2 },
  { id: 'sky', cell: [-2.9, -1.3, 10, 14], hole: [-2.78, -1.42, 10.35, 13.65], n: 2.4 },
  { id: 'door', cell: [3.15, 4.35, 21, 28], hole: null, n: 9 },
  { id: 'w0', cell: [4.9, 8.3, -2, 3], hole: [5.06, 8.26, -1.75, 2.8], n: 7 },
  { id: 'w1', cell: [4.9, 8.3, 3, 8], hole: [5.06, 8.26, 3.2, 7.8], n: 7 },
  { id: 'w2', cell: [4.9, 8.3, 8, 16], hole: [5.42, 8.26, 8.2, 15.8], n: 6 },
  { id: 'w3', cell: [4.9, 8.3, 16, 21], hole: [5.06, 8.26, 16.2, 20.8], n: 7 },
  { id: 'w4', cell: [4.9, 8.3, 21, 26], hole: [5.06, 8.26, 21.2, 25.75], n: 7 },
];
export const DOOR = { z0: 3.27, z1: 4.23, zm: 3.75, y0: FLOOR, y1: FLOOR + 2.12 };
const DW = OPEN.find((o) => o.id === 'door'); DW.hole = [DOOR.z0, DOOR.z1, kAt(DOOR.zm, DOOR.y1, -1), kAt(DOOR.zm, DOOR.y0, -1)];
export const open = (id) => OPEN.find((o) => o.id === id);

// a point of the opening: q on the unit square's border (or inside, scaled), -> [s, k]
export function holeAt(o, q, grow = 1) {
  const [a, b, c, d] = o.hole, r = !q[0] && !q[1] ? 1 : Math.pow(Math.pow(Math.abs(q[0]), o.n) + Math.pow(Math.abs(q[1]), o.n), -1 / o.n) * Math.max(Math.abs(q[0]), Math.abs(q[1]));
  return [(a + b) / 2 + q[0] * r * grow * (b - a) / 2, (c + d) / 2 + q[1] * r * grow * (d - c) / 2];
}
export function inHole(s, k, m = 0) {                           // m: margin in meters
  for (const o of OPEN) { const [a, b, c, d] = o.hole, kk = k + (c < 0 && k > 30 ? -48 : 0); if (s > a - m && s < b + m && kk > c - m / 0.39 && kk < d + m / 0.39) return o; }
  return null;
}

// ---- the grid both skins share
const uniq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((x, y) => x - y);
const run = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
export const S_LINES = uniq([...run(-8.45, -7.4, 3), ...run(-7.4, -5.3, 4), ...run(-5.3, -4.1, 4), ...run(-4.1, -3.3, 2), ...run(-3.3, -0.9, 6), ...run(-0.9, -0.35, 1), -0.35, 0.15, 0.65, 1.15, 1.65, 2.15, 2.65, 3.15, ...run(3.15, 4.35, 3), 4.9, 5.4, 5.9, 6.4, 6.9, 7.35, 7.75, 8.05, 8.3, 8.5, 8.62, 8.72]);
export const K_LINES = [...run(-3, 28, 31), 30, 32, 34, 36, 38, 40, 42, 44, 45];
const inCell = (o, s, k) => s > o.cell[0] && s < o.cell[1] && k > o.cell[2] && k < o.cell[3];

// the border of an opening's cell, counter-clockwise seen from outside: [{ s, k, q }]
export function border(o) {
  if (o._b) return o._b; const [a, b, c, d] = o.cell, S = S_LINES.filter((s) => s >= a - 1e-6 && s <= b + 1e-6), K = K_LINES.filter((k) => k >= c - 1e-6 && k <= d + 1e-6), out = [];
  for (const k of K) out.push([a, k]); for (const s of S.slice(1)) out.push([s, d]); for (const k of K.slice(0, -1).reverse()) out.push([b, k]); for (const s of S.slice(1, -1).reverse()) out.push([s, c]);
  return (o._b = out.map(([s, k]) => ({ s, k, q: [(s - (a + b) / 2) * 2 / (b - a), (k - (c + d) / 2) * 2 / (d - c)] })));
}

// the same border twice as fine, for the edge of the opening itself: [q]
export function rim(o) { if (o._r) return o._r; const B = border(o), out = [], fine = !/^(w|door)/.test(o.id); B.forEach((v, i) => { const w = B[(i + 1) % B.length]; out.push(v.q); if (fine) out.push([(v.q[0] + w.q[0]) / 2, (v.q[1] + w.q[1]) / 2]); }); return (o._r = out); }

// one skin of the hull, openings left open. o: { inset, flip, color(s, k, p, [middle s, k]), mat(same), skip(points) }
export function skin(b, { inset = 0, flip = false, color, mat, skip = null, s0 = S0, s1 = S1 }) {
  const face = (P) => {
    const V = P.map(([s, k]) => point(s, k, inset)); if (skip && skip(V, P)) return; const four = P.length > 3;
    const mid = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2], pick = (fn) => (fn ? (u, v, p) => { const i = V.indexOf(p); return fn(P[i][0], P[i][1], p, mid); } : undefined), o = { color: pick(color), mat: pick(mat) };
    const same = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) < 1e-5;
    const T = !four || same(V[2], V[3]) ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]];
    for (const t of T) { const [x, y, z] = flip ? [t[0], t[2], t[1]] : t; b.tri(V[x], V[y], V[z], o); }
  };
  for (let i = 0; i < S_LINES.length - 1; i++) {
    const a = S_LINES[i], c = S_LINES[i + 1]; if (a < s0 - 1e-6 || c > s1 + 1e-6) continue;
    for (let j = 0; j < K_LINES.length - 1; j++) { const k = K_LINES[j], l = K_LINES[j + 1]; if (OPEN.some((o) => inCell(o, (a + c) / 2, (k + l) / 2))) continue; face([[a, k], [a, l], [c, l], [c, k]]); }
  }
  for (const o of OPEN) {
    if (o.cell[0] < s0 - 1e-6 || o.cell[1] > s1 + 1e-6) continue;
    const B = border(o), H = rim(o).map((q) => holeAt(o, q, inset ? 1.03 : 1)), P = (v) => [v.s, v.k];
    for (let i = 0; i < B.length; i++) { const j = (i + 1) % B.length, a = P(B[i]), c = P(B[j]); if (H.length === B.length) { face([a, c, H[j], H[i]]); continue; } const h = H[i * 2], n = H[i * 2 + 1], e = H[(i * 2 + 2) % H.length]; face([a, c, n]); face([a, n, h]); face([c, e, n]); }
  }
}
// the outline of an opening on a skin, as points
export const outline = (o, inset = 0, grow = 1) => rim(o).map((q) => { const [s, k] = holeAt(o, q, grow); return point(s, k, inset); });
