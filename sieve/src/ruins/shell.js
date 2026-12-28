// The skin of a dome: a net of flat sheets over its outline (craft/design.js), with doors, tubes and windows of any shape cut out of it, and strips laid along it.
// Everything is laid out flat first, as a (the angle, from +z towards +x) and y, and then bent: all of it meets, whatever is cut.
//   new Skin(D, openings, { hole })      openings: angles; hole: { cy, r } the round hole of a door
//   skin.at(a, y, off) -> [x, y, z]      a place on it, off meters out of it
//   skin.sheets(b, g, windows, cell)     cell(a, y) -> { col, mat, glass }     windows: [[[a, y], ...]] seen from outside against the clock; their panes go to g
//   skin.strip(b, line, { w, out, col, mat, side, deep })       line: [[a, y], ...]. side: 1 outside, -1 inside, 0 both; deep: through to the other side
//   splitBy(poly, windowPoly) -> { inside, rest }
import { radiusAt, turnTo } from '../craft/dome.js';
import { planAt, STEPS } from '../craft/design.js';
import { TAU } from '../core/math.js';

export const THICK = 0.1; const E = 1e-6, ease = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const side = (p, q, x) => (q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0]), area = (P) => { let s = 0; for (let i = 1; i < P.length - 1; i++) s += side(P[0], P[i], P[i + 1]); return s / 2; };
function cutBy(P, p, q) { const L = [], R = [], S = P.map((x) => side(p, q, x)); for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, s = S[i], t = S[j]; if (s >= -E) L.push(P[i]); if (s <= E) R.push(P[i]); if ((s > E && t < -E) || (s < -E && t > E)) { const k = s / (s - t), m = [P[i][0] + (P[j][0] - P[i][0]) * k, P[i][1] + (P[j][1] - P[i][1]) * k]; L.push(m); R.push(m); } } return [L.length > 2 && area(L) > 1e-5 ? L : null, R.length > 2 && area(R) > 1e-5 ? R : null]; }
export function splitBy(P, W) { const rest = []; let cur = P; for (let i = 0; i < W.length && cur; i++) { const [a, b] = cutBy(cur, W[i], W[(i + 1) % W.length]); if (b) rest.push(b); cur = a; } return cur ? { inside: cur, rest } : { inside: null, rest: [P] }; }
function hull(P) { const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (L) => { const H = []; for (const p of L) { while (H.length > 1 && side(H[H.length - 2], H[H.length - 1], p) <= E) H.pop(); H.push(p); } H.pop(); return H; }; return [...half(S), ...half(S.reverse())]; }
const boxOf = (P) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of P) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return { P, a, b, c, d, m: (a + b) / 2 }; };

export class Skin {
  constructor(D, open, { cy, r }, coarse = false) {
    this.D = D; this.open = open; const w = Math.asin(r / radiusAt(D, cy)); this.w = w;
    // rows where the outline bends, and never far apart
    const V = [...Array(STEPS + 1)].map((_, i) => [i / STEPS * D.H, D.prof[i]]), keep = new Set([0, STEPS]), bend = (i, j) => { let m = 0, k = -1; const l = Math.hypot(V[j][0] - V[i][0], V[j][1] - V[i][1]); for (let q = i + 1; q < j; q++) { const d = Math.abs(side(V[i], V[j], V[q])) / l; if (d > m) { m = d; k = q; } } if (k > 0 && m > D.R * (coarse ? 0.03 : 0.012)) { keep.add(k); bend(i, k); bend(k, j); } }; bend(0, STEPS); if (D.plan.kind === 'rings') for (let y = D.plan.wave; y < D.H * 0.95; y += D.plan.wave) { keep.add(Math.round(y / D.H * STEPS)); keep.add(Math.max(1, Math.round(y / D.H * STEPS) - 1)); } if (D.plan.kind === 'eaves') for (const y of [2.1, 2.4, 2.72, 3.05, 3.4]) if (y < D.H * 0.9) keep.add(Math.round(y / D.H * STEPS));
    let Y = [...keep].sort((a, b) => a - b).map((i) => V[i][0]); const most = coarse ? 2 : D.plan.kind === 'twist' ? 0.7 : 1.15; Y = Y.flatMap((y, i) => { if (i + 1 >= Y.length) return [y]; const n = Math.ceil((Y[i + 1] - y) / most); return Array.from({ length: n }, (_, k) => y + (Y[i + 1] - y) * k / n); });
    const n = D.plan.n, least = coarse ? 20 : D.gores * 3, N = n ? n * Math.max(D.plan.kind === 'flats' ? 3 : D.plan.kind === 'pleats' ? 2 : 4, Math.ceil(least / n)) : least; this.N = N; this.da = TAU / N; this.Y = Y; const M = Y.length - 1; this.M = M;
    const soft = Array.from({ length: N }, (_, i) => { let k = 1; for (const o of open) k = Math.min(k, ease(w + 0.06, w + 0.42, Math.abs(turnTo(i * this.da, o)))); return k; });
    this.P = Y.map((y) => Array.from({ length: N }, (_, i) => { const a = i * this.da, r = Math.max(D.R * 0.08, y >= D.H ? D.prof[STEPS] : radiusAt(D, y)) * (1 + (planAt(D, a, y) - 1) * soft[i]); return [Math.sin(a) * r, y, Math.cos(a) * r]; }));
    this.Q = this.P.map((row, j) => row.map((p, i) => { const l = row[(i + N - 1) % N], r = row[(i + 1) % N], d = this.P[Math.max(0, j - 1)][i], u = this.P[Math.min(M, j + 1)][i], A = [r[0] - l[0], r[1] - l[1], r[2] - l[2]], B = [u[0] - d[0], u[1] - d[1], u[2] - d[2]], c = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], q = Math.hypot(...c) || 1; return [c[0] / q, c[1] / q, c[2] / q]; }));
    // the holes of doors and tubes, laid out flat
    this.holes = open.map((o) => boxOf(hull(Array.from({ length: 25 }, (_, i) => { const f = i / 24 * TAU, y = Math.max(0, cy + Math.cos(f) * r), x = Math.sin(f) * r; return [o + Math.asin(Math.max(-1, Math.min(1, x / radiusAt(D, Math.max(0.02, y))))), y]; }))));
  }
  _row(y) { const Y = this.Y; let j = 0; while (j < this.M - 1 && y > Y[j + 1]) j++; return j; }
  at(a, y, off = 0) {
    const N = this.N, v = ((a / this.da) % N + N) % N, i = Math.min(N - 1, Math.floor(v)), k = v - i, j = this._row(y), h = Math.min(1, Math.max(0, (y - this.Y[j]) / (this.Y[j + 1] - this.Y[j]))), n = (i + 1) % N, P = this.P, Q = this.Q, A = (1 - k) * (1 - h), B = k * (1 - h), C = k * h, D = (1 - k) * h, out = [0, 0, 0];
    for (let q = 0; q < 3; q++) out[q] = P[j][i][q] * A + P[j][n][q] * B + P[j + 1][n][q] * C + P[j + 1][i][q] * D + (off ? (Q[j][i][q] * A + Q[j][n][q] * B + Q[j + 1][n][q] * C + Q[j + 1][i][q] * D) * off : 0); return out;
  }
  // how far it is round at that height, per radian
  round(y) { return Math.max(0.2, radiusAt(this.D, Math.min(y, this.D.H - 0.01))); }
  sheets(b, g, windows, cell) {
    const { N, M, da, Y } = this, W = windows.map(boxOf), all = new Map(), near = (B, i) => { const m = (i + 0.5) * da, s = Math.round((m - B.m) / TAU) * TAU; return s; };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a0 = i * da, a1 = a0 + da, y0 = Y[j], y1 = Y[j + 1], c = cell((a0 + a1) / 2, (y0 + y1) / 2), hits = (B) => { const s = near(B, i); return B.b + s > a0 + E && B.a + s < a1 - E && B.d > y0 + E && B.c < y1 - E ? (s ? B.P.map(([a, y]) => [a + s, y]) : B.P) : null; }; let L = [[[a0, y0], [a1, y0], [a1, y1], [a0, y1]]], cut = false; const T = [];
      for (const H of this.holes) { const P = hits(H); if (P) { cut = true; L = L.flatMap((p) => splitBy(p, P).rest); } } for (const w of W) { const P = hits(w); if (!P) continue; cut = true; L = L.flatMap((p) => { const r = splitBy(p, P); if (r.inside) T.push(r.inside); return r.rest; }); }
      all.set(j * N + i, { i, j, c, cut, L, T });
    }
    const dots = new Map(), list = (i, j) => { if (j < 0 || j >= M) return null; const o = all.get(j * N + (i + N) % N); if (!o.cut) return null; let d = dots.get(o); if (!d) { d = []; for (const P of [...o.L, ...o.T]) for (const p of P) if (!d.some((q) => Math.abs(q[0] - p[0]) < E && Math.abs(q[1] - p[1]) < E)) d.push(p); dots.set(o, d); } return d; };
    for (const o of all.values()) {
      const V = []; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const d = list(o.i + x, o.j + y); if (!d) continue; const s = o.i + x < 0 ? -TAU : o.i + x >= N ? TAU : 0; for (const p of d) V.push(s ? [p[0] + s, p[1]] : p); }
      // corners of the neighbours that lie on an edge belong to it too, or light would come through
      const full = (P) => { if (!V.length) return P; const out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); out.push(p); if (l < 1e-5) continue; const on = []; for (const x of V) { const k = ((x[0] - p[0]) * (q[0] - p[0]) + (x[1] - p[1]) * (q[1] - p[1])) / (l * l); if (k > 1e-4 && k < 1 - 1e-4 && Math.abs(side(p, q, x)) / l < 2e-6 && !on.some((y) => Math.abs(y[0] - k) < 1e-4)) on.push([k, x]); } on.sort((a, b) => a[0] - b[0]); for (const x of on) out.push(x[1]); } return out; };
      const lay = (P0, m, off, back) => { const P = full(P0), p = P.map(([a, y]) => this.at(a >= TAU ? a - TAU + 1e-12 : a, y, off)); if (p.length === 4) { back ? m.quad(p[3], p[2], p[1], p[0]) : m.quad(...p); return; } if (p.length === 3) { back ? m.tri(p[2], p[1], p[0]) : m.tri(...p); return; } const c = [0, 1, 2].map((i) => p.reduce((s, q) => s + q[i], 0) / p.length); for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; back ? m.tri(c, q, p[i]) : m.tri(c, p[i], q); } };
      const pane = (P, col, mat) => { g.paint(col, mat); lay(P, g, -0.04, false); lay(P, g, -0.04, true); }, { c } = o; for (const P of o.T) pane(P, c.pane, c.paneMat); for (const P of o.L) { if (c.glass) { pane(P, c.col, c.mat); continue; } b.paint(c.col, c.mat); lay(P, b, 0, false); b.paint(c.back, { gloss: 0.25 }); lay(P, b, -THICK, true); }
    }
  }
  // the parts of a line that no door takes away, cut where the sheets below it bend
  _parts(p, q) {
    const T = [0, 1], da = q[0] - p[0], dy = q[1] - p[1]; if (Math.abs(da) > 1e-9) { const u = p[0] / this.da, v = q[0] / this.da; for (let i = Math.ceil(Math.min(u, v)); i <= Math.max(u, v); i++) T.push((i - u) / (v - u)); } if (Math.abs(dy) > 1e-9) for (const y of this.Y) { const k = (y - p[1]) / dy; if (k > 0 && k < 1) T.push(k); }
    const gone = []; for (const H of this.holes) { const s = Math.round(((p[0] + q[0]) / 2 - H.m) / TAU) * TAU; let a = 0, b = 1; for (let i = 0; i < H.P.length && a < b; i++) { const A = H.P[i], B = H.P[(i + 1) % H.P.length], x = side([A[0] + s, A[1]], [B[0] + s, B[1]], p), y = side([A[0] + s, A[1]], [B[0] + s, B[1]], q); if (x < 0 && y < 0) { a = 1; b = 0; } else if (x < 0) a = Math.max(a, x / (x - y)); else if (y < 0) b = Math.min(b, x / (x - y)); } if (a < b) { gone.push([a, b]); T.push(a, b); } }
    T.sort((x, y) => x - y); const out = []; for (let i = 0; i < T.length - 1; i++) { const u = T[i], v = T[i + 1], m = (u + v) / 2; if (v - u < 1e-4 || gone.some(([a, b]) => m > a && m < b)) continue; out.push([[p[0] + da * u, p[1] + dy * u], [p[0] + da * v, p[1] + dy * v]]); } return out;
  }
  strip(b, line, { w = 0.035, out = 0.02, col, mat, side: s = 0, deep = false }) {
    b.paint(col, mat); for (let i = 0; i < line.length - 1; i++) for (const [p, q] of this._parts(line[i], line[i + 1])) {
      const lay = (off, back, low) => { const A = this.at(p[0], p[1], off), B = this.at(q[0], q[1], off), Z = this.at(p[0], p[1], off + 0.1), t = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], n = [Z[0] - A[0], Z[1] - A[1], Z[2] - A[2]], c = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]], l = Math.hypot(...c) || 1, k = w / l, f = (P, m) => [P[0] + c[0] * k * m, P[1] + c[1] * k * m, P[2] + c[2] * k * m], Q = [f(A, -1), f(A, 1), f(B, 1), f(B, -1)]; back ? b.quad(Q[3], Q[2], Q[1], Q[0]) : b.quad(...Q); if (low === null) return; const A2 = this.at(p[0], p[1], low), B2 = this.at(q[0], q[1], low); b.quad(f(A2, 1), f(B2, 1), Q[2], Q[1]).quad(f(B2, -1), f(A2, -1), Q[0], Q[3]); };
      if (s >= 0) lay(out, false, deep ? -THICK - 0.03 : out > 0.03 ? -0.01 : null); if (s <= 0) lay(-THICK - 0.03, true, null);
    }
  }
}
