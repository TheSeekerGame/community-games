// The dry river of a Blackwell: not noise but a short list of curves, so that one can follow it. Regions of the kind `river` that touch are one river: a main bed from one end
// of them to the other, and side beds that join it. Made once for each world and thread; asked by own.js.
//   riverOf(T, B) -> R      B: the regions (planet/biomes.js)      near(R, x, y, z) -> sets R.d (m to the middle of the bed, 1e9 far off) and R.w (half its width there); R.on 0..1: it ends in the sand where its region ends
import { Rng, hash2 } from '../../core/hash.js';
const VOX = 160, REACH = 150, STEP = 38, MADE = new WeakMap(), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), key = (i, j, k) => ((i + 400) * 800 + j + 400) * 800 + k + 400;
export function riverOf(T, B) { let r = MADE.get(T.world); if (!r) MADE.set(T.world, r = make(T, B)); return { ...r, d: 1e9, w: 1, on: 0 }; }
function make(T, B) {
  const R = T.R, id = B.ids.indexOf('river'), P = [], out = { lines: 0 }, r = new Rng(hash2(T.land.seed, 0x51), 'river'), mine = []; for (let i = 0; i < B.n; i++) if (B.of[i] === id) mine.push(i);
  const at = mine.map((i) => B.unbend([B.X[i * 4], B.X[i * 4 + 1], B.X[i * 4 + 2]])), left = new Set(mine.keys()), put = (p) => { const l = R / Math.hypot(...p); return p.map((v) => v * l); };
  // a bed through some points: a smooth curve that swings from side to side, wide swings and small ones
  const bed = (pts, w0, w1) => {
    const C = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)], n = Math.ceil(len(b, c) / STEP); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; C.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } C.push(pts[pts.length - 1]);
    const n = C.length, f1 = r.range(0, 6.28), f2 = r.range(0, 6.28), from = P.length; let a1 = f1, a2 = f2, side = null;
    for (let i = 0; i < n; i++) {
      const p = put(C[i]), q = C[Math.min(n - 1, i + 1)], o = C[Math.max(0, i - 1)], t = q.map((v, j) => v - o[j]), s = [t[1] * p[2] - t[2] * p[1], t[2] * p[0] - t[0] * p[2], t[0] * p[1] - t[1] * p[0]], l0 = Math.hypot(...s) || 1, now = s.map((v) => v / l0), ends = Math.min(1, i / 14, (n - 1 - i) / 14);
      side = side ? side.map((v, j) => v * 0.75 + now[j] * 0.25) : now; { const q = Math.hypot(...side) || 1; side = side.map((v) => v / q); }      /* turns slowly, or a bend in the way would tear the bed */ a1 += STEP / 1500 * 6.28 * (0.8 + 0.4 * Math.sin(i * 0.031 + f2)); a2 += STEP / 520 * 6.28 * (0.75 + 0.5 * Math.sin(i * 0.053 + f1)); const k = ends * (225 * Math.sin(a1) + 62 * Math.sin(a2)), e = put(p.map((v, j) => v + side[j] * k));
      P.push({ x: e[0], y: e[1], z: e[2], w: w0 + (w1 - w0) * i / n, on: B.of[B.nearest(B.bend(e[0], e[1], e[2], [0, 0, 0]))] === id ? 1 : 0, last: i === n - 1 });
    }
    for (let i = from, L = P.slice(from).map((p) => p.on); i < P.length; i++) { let s = 0, m = 0; for (let k = -6; k <= 6; k++) { const v = L[i - from + k]; if (v !== undefined) { s += v; m++; } } P[i].on = Math.max(0, Math.min(1, s / m * 1.4 - 0.2)); } out.lines++; return from;
  };
  while (left.size) {
    // those that touch, and the shortest net between them; its longest way is the river
    const g = [left.values().next().value], up = [-1]; left.delete(g[0]); for (;;) { let d0 = 6600, a = -1, b = -1; for (let i = 0; i < g.length; i++) for (const j of left) { const d = len(at[g[i]], at[j]); if (d < d0) { d0 = d; a = i; b = j; } } if (b < 0) break; g.push(b); up.push(a); left.delete(b); }
    const next = g.map(() => []); up.forEach((u, i) => { if (u >= 0) { next[u].push(i); next[i].push(u); } }); const far = (s) => { const from = new Array(g.length).fill(-2), d = new Array(g.length).fill(0), Q = [s]; from[s] = -1; let e = s; while (Q.length) { const i = Q.pop(); if (d[i] > d[e]) e = i; for (const j of next[i]) if (from[j] === -2) { from[j] = i; d[j] = d[i] + len(at[g[i]], at[g[j]]); Q.push(j); } } return [e, from]; };
    const [a] = far(0), [b, from] = far(a), way = []; for (let i = b; i !== -1; i = from[i]) way.push(i); const line = way.map((i) => at[g[i]]), e = (p, q) => put(p.map((v, j) => v + (v - q[j]) / (len(p, q) || 1) * 2600));
    if (line.length === 1) { const p = line[0], f = r.range(0, 6.28), t = put([p[0] + Math.cos(f) * 2600, p[1] + Math.sin(f) * 1800, p[2] + Math.sin(f * 1.7) * 2600]); bed([put(p.map((v, j) => 2 * v - t[j])), p, t], 17, 30); continue; }
    const m = line.length, from0 = bed([e(line[0], line[1]), ...line, e(line[m - 1], line[m - 2])], 16, 40), main = P.slice(from0), on = new Set(way), done = [...way];
    while (done.length) { const i = done.pop(); for (const j of next[i]) if (!on.has(j)) { on.add(j); done.push(j); const p = at[g[j]], c = at[g[i]]; let to = c; if (way.includes(i)) { let d0 = 1e9; for (const q of main) { const d = len([q.x, q.y, q.z], c); if (d < d0) { d0 = d; to = [q.x, q.y, q.z]; } } } bed([e(p, c), p, to], 11, 19); } }
  }
  // which points lie near which piece of ground
  const M = new Map(); P.forEach((p, i) => { if (!p.on) return; const lo = [p.x, p.y, p.z].map((v) => Math.floor((v - REACH) / VOX)), hi = [p.x, p.y, p.z].map((v) => Math.floor((v + REACH) / VOX)); for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const rr = Math.hypot((a + 0.5) * VOX, (b + 0.5) * VOX, (c + 0.5) * VOX); if (Math.abs(rr - R) > VOX) continue; const k = key(a, b, c), l = M.get(k); if (l) l.push(i); else M.set(k, [i]); } });
  const X = new Float64Array(P.length * 5), last = new Uint8Array(P.length); P.forEach((p, i) => { X.set([p.x, p.y, p.z, p.w, p.on], i * 5); last[i] = p.last ? 1 : 0; }); return Object.assign(out, { M, X, last, n: P.length });
}
export function near(Q, x, y, z) {
  const L = Q.M.get(key(Math.floor(x / VOX), Math.floor(y / VOX), Math.floor(z / VOX))); Q.d = 1e9; if (!L) return; const X = Q.X; let i0 = 0, d0 = 1e12;
  for (let a = 0; a < L.length; a++) { const j = L[a] * 5, p = X[j] - x, q = X[j + 1] - y, r = X[j + 2] - z, d = p * p + q * q + r * r; if (d < d0) { d0 = d; i0 = L[a]; } }
  let w = X[i0 * 5 + 3], on = X[i0 * 5 + 4];
  for (let k = i0 - 1; k <= i0; k++) { if (k < 0 || Q.last[k] || k + 1 >= Q.n) continue; const j = k * 5, ax = X[j], ay = X[j + 1], az = X[j + 2], bx = X[j + 5] - ax, by = X[j + 6] - ay, bz = X[j + 7] - az, px = x - ax, py = y - ay, pz = z - az; let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t; const cx = px - bx * t, cy = py - by * t, cz = pz - bz * t, d = cx * cx + cy * cy + cz * cz; if (d <= d0) { d0 = d; w = X[j + 3] + (X[j + 8] - X[j + 3]) * t; on = X[j + 4] + (X[j + 9] - X[j + 4]) * t; } }
  Q.d = Math.sqrt(d0); Q.w = w; Q.on = on;
}
