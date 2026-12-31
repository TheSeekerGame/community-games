// The cracks in the ice as a picture that repeats every 42 m without a seam. Pure numbers, no THREE: the skin makes a texture of it, and a cave under the ice can look up at the same ones.
//   crackMap(size) -> Uint8Array, four values a point: [how far to the nearest deep crack: (v / 255) squared times FAR meters, v / 255 times FINE for a hairline, bubbles: 0 none .. 255 the middle of one, which crack: a number of its own]
// Cracks are grown, not strewn: a few run right through, the others begin on one of them, run nearly straight and end where they meet the next. So they meet as cracks in ice do, in T's
import { Rng } from '../../core/hash.js';

export const WIDE = 42.38, FAR = 2.5, FINE = 0.6;              // meters: the picture (512 over the length of 11, 5: see skin.js), and how far distances are told
let MAP = null;
export function crackMap(size = 1024) {
  if (MAP) return MAP; const out = new Uint8Array(size * size * 4), r = new Rng(0x1ce, 'cracks'), W = WIDE, px = W / size, mod = (v, m) => ((v % m) + m) % m;
  const near = new Float32Array(size * size).fill(FAR * FAR), fine = new Float32Array(size * size).fill(FINE * FINE);
  // where there is a crack already, in squares of 0.3 m: which one, 0 none
  const G = Math.round(W / 0.3), taken = new Uint16Array(G * G), at = (x, y) => Math.floor(mod(y, W) / W * G) % G * G + Math.floor(mod(x, W) / W * G) % G;
  const stroke = (F, x0, y0, x1, y1, far, id) => {      // the distance to one straight piece, drawn as far as it is told
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-9, i0 = Math.floor((Math.min(x0, x1) - far) / px), i1 = Math.ceil((Math.max(x0, x1) + far) / px), j0 = Math.floor((Math.min(y0, y1) - far) / px), j1 = Math.ceil((Math.max(y0, y1) + far) / px);
    for (let j = j0; j <= j1; j++) { const o = mod(j, size) * size, py = (j + 0.5) * px - y0; for (let i = i0; i <= i1; i++) { const qx = (i + 0.5) * px - x0; let t = (qx * dx + py * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = qx - dx * t, b = py - dy * t, d = a * a + b * b, k = o + mod(i, size); if (d < F[k]) { F[k] = d; if (id >= 0) out[k * 4 + 3] = id; } } }
  };
  let n = 0; const all = [], begin = () => { const c = { id: ++n, tone: r.int(0, 255), p: [] }; all.push(c); return c; };
  const line = (F, far, x, y, a, len, step, bend, stop) => {      // grows until it meets another, or is long enough
    const c = begin(), own = c.id; let l = 0; c.p.push([x, y, a]); while (l < len) { a += r.gauss() * bend; if (r.chance(0.12)) a += r.gauss() * bend * 5; const s = step * r.range(0.6, 1.4), u = x + Math.cos(a) * s, v = y + Math.sin(a) * s; stroke(F, x, y, u, v, far, F === near ? c.tone : -1); let hit = 0; const m = Math.ceil(s / 0.2); for (let q = 1; q <= m; q++) { const k = at(x + (u - x) * q / m, y + (v - y) * q / m), w = taken[k]; if (stop && w && w !== own && l + s * q / m > 0.7) { hit = w; break; } taken[k] = own; } x = u; y = v; l += s; c.p.push([x, y, a]); if (hit) break; } return c;
  };
  // those that run right through and come back where they began: whole numbers of the picture along x and y
  for (const [i, j, x, y] of [[1, 0, 0, 9], [1, 1, 5, 0], [-1, 2, 30, 0]]) { const c = begin(), m = 26 * (Math.abs(i) + Math.abs(j)), L = Math.hypot(i, j), w = Array.from({ length: 4 }, () => [r.gauss() * 0.9, r.range(0, 6.283)]), P = []; for (let k = 0; k <= m; k++) { const t = k / m; let o = 0; w.forEach(([a, b], q) => { o += a / (q + 1) * Math.sin(6.2832 * t * (q + 1) * 2 + b); }); const z = k === m ? P[0][2] : r.gauss() * 0.16; P.push([x + i * W * t - j / L * (o + z), y + j * W * t + i / L * (o + z), z]); } for (let k = 0; k < m; k++) { const [a, b] = P[k], [u, v] = P[k + 1]; stroke(near, a, b, u, v, FAR, c.tone); for (let q = 0; q < 9; q++) taken[at(a + (u - a) * q / 9, b + (v - b) * q / 9)] = c.id; c.p.push([a, b, Math.atan2(v - b, u - a)]); } }
  const from = (few) => { const c = all[r.int(0, Math.min(few, all.length) - 1)], q = c.p[r.int(0, c.p.length - 1)]; return [q[0], q[1], q[2] + r.sign() * r.range(0.75, 1.75)]; };
  for (let i = 0; i < 52; i++) line(near, FAR, ...from(i < 14 ? 3 : 999), r.range(3, i < 20 ? 26 : 14), 1.1, 0.045, true); const deep = n;
  for (let i = 0; i < 90; i++) line(fine, FINE, ...from(deep), r.range(1.5, 9), 0.6, 0.035, true);
  for (let i = 0; i < 3; i++) { const x = r.range(0, W), y = r.range(0, W), a = r.range(0, 6.283), m = r.int(4, 8); for (let q = 0; q < m; q++) line(fine, FINE, x, y, a + q / m * 6.283 + r.gauss() * 0.25, r.range(0.4, 2.6), 0.5, 0.05, true); }      // stars, where something struck it
  // bubbles that rose in strings and froze flat, one under the other: many in some places, none in most
  const B = new Float32Array(size * size); for (let g = 0; g < 26; g++) { const gx = r.range(0, W), gy = r.range(0, W), wide = r.range(0.5, 2.8), m = r.int(6, 34); for (let q = 0; q < m; q++) { const a = r.range(0, 6.283), d = wide * Math.sqrt(r.next()), x = gx + Math.cos(a) * d, y = gy + Math.sin(a) * d, R = 0.05 + 0.3 * r.next() ** 2.5, i0 = Math.floor((x - R) / px), i1 = Math.ceil((x + R) / px), j0 = Math.floor((y - R) / px), j1 = Math.ceil((y + R) / px), e = r.range(0.75, 1), t = r.range(0, 3.14), co = Math.cos(t), si = Math.sin(t); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = (i + 0.5) * px - x, v = (j + 0.5) * px - y, f = 1 - Math.hypot(u * co + v * si, (v * co - u * si) / e) / R, k = mod(j, size) * size + mod(i, size); if (f > B[k]) B[k] = f; } } }
  for (let k = 0; k < size * size; k++) { out[k * 4] = Math.sqrt(Math.sqrt(near[k]) / FAR) * 255; out[k * 4 + 1] = Math.sqrt(fine[k]) / FINE * 255; out[k * 4 + 2] = B[k] * 255; }
  return (MAP = out);
}
