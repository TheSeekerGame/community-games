// What an upgrade looks like on a thing: whatever has been made of a refined material wears the marks of what was done to it, and
// more of them each time. Hard: steel plates round it. Light: holes. Springy: a coil. Electric: glowing veins. Clear: panes of light.
//
//   const m = new Marked()        a Mesher that remembers which faces were painted in whose colour. A colour that carries `of` (a stuff() with `up`) will be marked
//   dress(m, from = 0, most)      lays the marks on what has been painted since m.seg.length was `from`. The same shape, always the same marks.
//     most: where the marks would come to more triangles than that, the smaller bodies stay plain. The largest is always marked, and with all it has
//   dressDome(b, skin, D, S, y0, y1)      the same on a dome
//   mark(S, colours)              says that these colours are S's. tone(c, up) -> the colour itself, changed the way its icon is (ui/icons.js)
//   MARK[prop] -> its colour, linear
//   matter(kind, ...colours)      what is painted in these is of that kind, and ruins/surface.js draws its grain. Gives the first of them back
import { Mesher } from '../gfx/kit.js';
import { mix } from '../core/color.js';
import { TAU } from '../core/math.js';
import { PROPS } from './matter.js';

export const MARK = { hard: [0.5, 0.58, 0.74], light: [0.86, 0.82, 0.68], springy: [0.2, 0.66, 0.36], live: [1, 0.46, 0.07], clear: [0.42, 0.86, 1] };
const TONE = { hard: [[0.1, 0.125, 0.17], 0.5], light: [[0.6, 0.56, 0.47], 0.42], springy: [[0.06, 0.15, 0.1], 0.3], live: [[0.035, 0.024, 0.018], 0.66], clear: [[0.36, 0.62, 0.7], 0.5] };
export const most = (up) => PROPS.reduce((a, p) => ((up[p] || 0) > (up[a] || 0) ? p : a));
export const tone = (c, up) => { const [to, k] = TONE[most(up)]; return mix(c, to, k); };
export const mark = (S, L) => { for (const c of L) if (c) c.of = S; return S; };

const KINDS = ['wood', 'heart', 'stone', 'metal', 'crystal', 'fibre', 'scrap'], coded = (v) => v > 0.18 && v < 0.7;
export const matter = (kind, ...L) => { const k = KINDS.indexOf(kind); for (const c of L) c.grain = k < 0 ? 0 : 0.2 + k * 0.06; return L[0]; };

export class Marked extends Mesher {
  constructor() { super(); this.seg = []; }
  paint(c, o) { super.paint(c, o); if (c && (c.grain ? !this.b.sway || coded(this.b.sway) : coded(this.b.sway))) this.b = { ...this.b, sway: c.grain || 0 }; if (c) { const L = this.seg, l = L[L.length - 1]; if (l && l.at === this.count) l.c = c; else if (!l || l.c !== c) L.push({ at: this.count, c }); } return this; }
}

// one body of the thing: its triangles, its long axis A, and what is round that axis; of a hoop, the way round it is its length. slice(t) cuts across it,
// on(t, a, off) is a place on its skin
class Body {
  constructor(P, T) {
    this.P = P; this.T = T; const c = [0, 0, 0], C = [0, 0, 0, 0, 0, 0]; let w = 0; this.area = 0;
    for (const i of T) { const o = i * 9, u = [0, 1, 2].map((k) => P[o + 3 + k] - P[o + k]), v = [0, 1, 2].map((k) => P[o + 6 + k] - P[o + k]), s = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; this.area += s; for (let q = 0; q < 9; q++) c[q % 3] += P[o + q] * s / 3; w += s; } for (let k = 0; k < 3; k++) c[k] /= w || 1;
    for (const i of T) for (let q = 0; q < 9; q += 3) { const x = P[i * 9 + q] - c[0], y = P[i * 9 + q + 1] - c[1], z = P[i * 9 + q + 2] - c[2]; C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
    let A = [0.31, 0.37, 0.87]; for (let i = 0; i < 40; i++) { const [x, y, z] = A, B = [C[0] * x + C[1] * y + C[2] * z, C[1] * x + C[3] * y + C[4] * z, C[2] * x + C[4] * y + C[5] * z], l = Math.hypot(...B) || 1; A = B.map((v) => v / l); }
    const big = A.reduce((a, v, i) => (Math.abs(v) > Math.abs(A[a]) ? i : a), 0); if (A[big] < 0) A = A.map((v) => -v); const y = Math.abs(A[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], d = y[0] * A[0] + y[1] * A[1] + y[2] * A[2]; let U = y.map((v, k) => v - A[k] * d); const l = Math.hypot(...U); U = U.map((v) => v / l);
    this.c = c; this.A = A; this.U = U; this.V = [A[1] * U[2] - A[2] * U[1], A[2] * U[0] - A[0] * U[2], A[0] * U[1] - A[1] * U[0]]; this.lo = 1e9; this.hi = -1e9; this.Q = new Map(); for (const i of T) for (let q = 0; q < 9; q += 3) { const t = this._t(i * 9 + q, A); this.lo = Math.min(this.lo, t); this.hi = Math.max(this.hi, t); }
    this.l = this.hi - this.lo; this.hoop = false; {      // a hoop: as wide as it is long, and nothing in the middle of it
      const { V } = this; let a = 0, b = 0, e = 0; for (const i of T) for (let q = 0; q < 9; q += 3) { const u = this._t(i * 9 + q, this.U), v = this._t(i * 9 + q, V); a += u * u; b += u * v; e += v * v; } const f = Math.atan2(2 * b, a - e) / 2, cs = Math.cos(f), sn = Math.sin(f), B2 = this.U.map((x, k) => x * cs + V[k] * sn), Z = V.map((x, k) => x * cs - this.U[k] * sn); let r0 = 1e9, r1 = 0, way = 0;      // (and with something of it on every side: the corners of a long box are as far off as those of a hoop)
      for (const i of T) for (let q = 0; q < 9; q += 3) { const y = this._t(i * 9 + q, this.A), x = this._t(i * 9 + q, B2), r = Math.hypot(y, x); way |= 1 << (Math.floor((Math.atan2(y, x) / TAU + 1) * 8 + 0.5) & 7); r0 = Math.min(r0, r); r1 = Math.max(r1, r); } if (r0 > r1 * 0.45 && way === 255) { this.hoop = true; this.X = this.A; this.Y = B2; this.Z = Z; this.l = TAU * (r0 + r1) / 2; } }
    let g = 0, n = 0; for (const t of [0.3, 0.5, 0.7]) for (let a = 0; a < 8; a++) { const h = this._hit(t, a / 8 * TAU); if (h) { g += h.r; n++; } } this.g = n ? g / n : 0; this.open = n < 18; this.in = false; this.k = this.hoop && this.g > 0.02 ? 4 : 1; this.fine = this.g > 0.012;      // a sheet, open to one side: it is seen from both
  }
  _t(o, A) { const P = this.P, c = this.c; return (P[o] - c[0]) * A[0] + (P[o + 1] - c[1]) * A[1] + (P[o + 2] - c[2]) * A[2]; }
  // where one cuts at t: how far along A, and the axes there
  _at(k) { const t = k / 512 + 1e-5; if (!this.hoop) return { A: this.A, U: this.U, V: this.V, h: this.lo + this.l * t }; const c = Math.cos(t * TAU), s = Math.sin(t * TAU); return { A: this.X.map((x, i) => this.Y[i] * c - x * s), U: this.X.map((x, i) => x * c + this.Y[i] * s), V: this.Z, h: 0 }; }
  along(t) { return this._at(Math.round(t * 512)).A; }
  slice(t) {
    const k = Math.round(t * 512); let S = this.Q.get(k); if (S) return S; const F = this._at(k), { h } = F, L = [], b = [1e9, -1e9, 1e9, -1e9]; for (const i of this.T) { const p = []; for (let q = 0; q < 3; q++) { const o = i * 9 + q * 3, e = i * 9 + (q + 1) % 3 * 3, s = this._t(o, F.A) - h, f = this._t(e, F.A) - h; if (s < 0 === f < 0) continue; const m = s / (s - f); for (const X of [F.U, F.V]) p.push(this._t(o, X) * (1 - m) + this._t(e, X) * m); } if (p.length === 4 && !(this.hoop && p[0] + p[2] < 0)) { p.i = i; L.push(p); for (let q = 0; q < 4; q++) { const j = q % 2 * 2; b[j] = Math.min(b[j], p[q]); b[j + 1] = Math.max(b[j + 1], p[q]); } } }
    S = { L, u: (b[0] + b[1]) / 2, v: (b[2] + b[3]) / 2, F }; this.Q.set(k, S); return S;
  }
  _hit(t, a) { const S = this.slice(t), x = Math.cos(a), y = Math.sin(a); let out = null; const I = this.in; for (const E of S.L) { const [a0, b0, a1, b1] = E; const p = (a0 - S.u) * y - (b0 - S.v) * x, q = (a1 - S.u) * y - (b1 - S.v) * x; if (p < 0 === q < 0) continue; const m = p / (p - q), r = ((a0 - S.u) * (1 - m) + (a1 - S.u) * m) * x + ((b0 - S.v) * (1 - m) + (b1 - S.v) * m) * y; if (r > 1e-5 && (!out || (I ? r < out.r : r > out.r))) { let nx = b1 - b0, ny = a0 - a1; const l = Math.hypot(nx, ny) || 1; if (nx * x + ny * y < 0 !== I) { nx = -nx; ny = -ny; } out = { r, nx: nx / l, ny: ny / l, i: E.i }; } } return out; }
  on(t, a, off = 0) { const H = this._hit(t, a); if (!H) return null; const S = this.slice(t), { F } = S, u = S.u + Math.cos(a) * H.r + H.nx * off, v = S.v + Math.sin(a) * H.r + H.ny * off, n = [0, 0, 0], p = [0, 0, 0]; for (let k = 0; k < 3; k++) { p[k] = this.c[k] + F.A[k] * F.h + F.U[k] * u + F.V[k] * v; n[k] = F.U[k] * H.nx + F.V[k] * H.ny; } return { p, n, i: H.i }; }
  // which sides of it are drawn at all: materials have one side, and what is laid on the other is never seen
  sides() {
    if (!this.open) return [false]; let a = 0, b = 0; this.in = false; for (const t of [0.12, 0.31, 0.5, 0.69, 0.88]) for (let k = 0; k < 8; k++) { const q = this.on(t, k / 8 * TAU); if (!q) continue; const P = this.P, o = q.i * 9, u = [0, 1, 2].map((j) => P[o + 3 + j] - P[o + j]), v = [0, 1, 2].map((j) => P[o + 6 + j] - P[o + j]); (u[1] * v[2] - u[2] * v[1]) * q.n[0] + (u[2] * v[0] - u[0] * v[2]) * q.n[1] + (u[0] * v[1] - u[1] * v[0]) * q.n[2] > 0 ? a++ : b++; }
    return b * 5 < a ? [false] : a * 5 < b ? [true] : [false, true];
  }
  // k places round it, the i-th: all the way round, or along what there is of a sheet
  turn(t, i, k) { if (!this.open) return i / k * TAU; const G = []; for (let q = 0; q < 48; q++) if (this._hit(t, q / 48 * TAU)) G.push(q); if (!G.length) return 0; let s = 0; for (let q = 1; q < G.length; q++) if (G[q] - G[q - 1] > 6) s = q; const L = [...G.slice(s), ...G.slice(0, s).map((q) => q + 48)]; return L[Math.min(L.length - 1, Math.floor((i + 0.5) / k * L.length))] / 48 * TAU; }
  // the angles its outline bends at, and enough between them
  round(t) { const S = this.slice(t), Q = S.L.flatMap(([a, b, c, d]) => [Math.atan2(b - S.v, a - S.u), Math.atan2(d - S.v, c - S.u)]).map((a) => (a + TAU) % TAU).sort((a, b) => a - b), out = []; for (const a of Q) if (!out.length || a - out[out.length - 1] > 0.12) out.push(a); const R = []; out.forEach((a, i) => { const b = i + 1 < out.length ? out[i + 1] : out[0] + TAU, n = Math.ceil((b - a) / 0.6); for (let k = 0; k < n; k++) R.push(a + (b - a) * k / n); }); return R; }
}
function bodiesOf(m, S) {      // what hangs together is one
  const P = [], K = new Map(), up = [], find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, T = []; for (const [a, b] of S) for (let i = a; i < b; i += 3) { const id = []; for (let q = 0; q < 3; q++) { const o = (i + q) * 3, x = m.pos[o], y = m.pos[o + 1], z = m.pos[o + 2], k = `${Math.round(x * 4096)},${Math.round(y * 4096)},${Math.round(z * 4096)}`; P.push(x, y, z); let j = K.get(k); if (j === undefined) { K.set(k, j = up.length); up.push(j); } id.push(j); } up[find(id[1])] = find(id[0]); up[find(id[2])] = find(id[0]); T.push(id[0]); }
  const G = new Map(); T.forEach((v, i) => { const r = find(v); if (!G.has(r)) G.set(r, []); G.get(r).push(i); }); const B = [...G.values()].filter((L) => L.length > 5).map((L) => new Body(P, L)).filter((b) => b.g > 0 && b.l > 0).sort((a, b) => b.area - a.area); return B.filter((b) => b.area > B[0].area * 0.3).slice(0, 6);
}
const ZIG = [0, 1, 2, 1, 0, -1, -2, -1];
const line = (m, B, L, r, sides = 4) => { let run = []; const end = () => { if (run.length > 1) m.tube(run, r, { sides, cap: false }); run = []; }; for (const [t, a, off] of L) { const q = B.on(t, a, off); if (!q) end(); else run.push(q.p); } end(); };
// a flat shape laid on the skin: x along the body, y across
function patch(m, B, t, a, x, y, off, n) { const q = B.on(t, a, off); if (!q) return; const N = q.n, A = B.along(t), C = [N[1] * A[2] - N[2] * A[1], N[2] * A[0] - N[0] * A[2], N[0] * A[1] - N[1] * A[0]], at = (i) => { const f = i / n * TAU, u = Math.cos(f) * x, v = Math.sin(f) * y; return [0, 1, 2].map((k) => q.p[k] + A[k] * u + C[k] * v); }; for (let i = 0; i < n; i++) { const a0 = at(i), a1 = at(i + 1), e = [0, 1, 2].map((k) => a0[k] - q.p[k]), f = [0, 1, 2].map((k) => a1[k] - q.p[k]), s = (e[1] * f[2] - e[2] * f[1]) * N[0] + (e[2] * f[0] - e[0] * f[2]) * N[1] + (e[0] * f[1] - e[1] * f[0]) * N[2]; if (s > 0) m.tri(q.p, a0, a1); else m.tri(q.p, a1, a0); } }
const LAY = {
  hard(m, B, n, w, c) { const k = (n + 1) * B.k, h = Math.min(0.09, 0.26 / k, B.g * 0.7 / B.l); m.paint(c, { gloss: 0.8, glow: 0.12 }); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k * 0.84 + 0.08, R = B.round(t); if (R.length < 3) continue; const rows = [[t - h / 2, 0], [t - h / 2, w * 0.8], [t + h / 2, w * 0.8], [t + h / 2, 0]].map(([s, o]) => R.map((a) => B.on(s, a, o)?.p)); for (let j = 0; j < R.length; j++) { const e = (j + 1) % R.length; for (let q = 0; q < 3; q++) { const a = rows[q][j], b = rows[q][e], d = rows[q + 1][e], f = rows[q + 1][j]; if (a && b && d && f && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < B.g * 2.4) B.hoop === B.in ? m.quad(a, b, d, f) : m.quad(b, a, f, d); } } } },
  springy(m, B, n, w, c) { m.paint(c, { gloss: 0.5, glow: 0.3 }); const N = (2 + 2 * n) * B.k, e = B.few ? 8 : 11, s = N * e; line(m, B, Array.from({ length: s + 1 }, (_, i) => [0.07 + 0.86 * i / s, i / e * TAU, w * 0.5]), w * 0.75, 3); },
  live(m, B, n, w, c) { m.paint(c, { glow: 1.7 }); const N = n + 2, s = 14 * B.k; for (let k = 0; k < N; k++) line(m, B, Array.from({ length: s + 1 }, (_, i) => [0.06 + 0.88 * i / s, B.turn(0.06 + 0.88 * i / s, k, N) + (B.open ? 0 : 0.5 / N * TAU) + ZIG[(i + k * 3) % 8] * (B.open ? 0.3 : 0.7) / N, w * 0.3]), w * 0.9, 3); },
  light(m, B, n, w, c) { const N = (2 * n + 1) * B.k, r = Math.min(B.g * 0.36, B.l * 0.84 / N * 0.36); for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const t = (i + 0.5) / N * 0.84 + 0.08, a = B.turn(t, k + (B.open ? 0 : (i & 1) / 2), 4); m.paint(c, { glow: 0.25 }); patch(m, B, t, a, r * 1.32, r * 1.32, w * 0.12, B.fine ? 9 : 5); m.paint(mix([0.006, 0.007, 0.01], c, 0.02), {}); patch(m, B, t, a, r, r, w * 0.24, B.fine ? 9 : 5); } },
  clear(m, B, n, w, c) { const N = n * B.k; for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const t = (i + 0.5) / N * 0.8 + 0.1, a = B.turn(t, k + (B.open ? 0 : 0.5), 4), x = B.l * 0.33 / N, y = B.g * 0.34; m.paint(mix(c, [1, 1, 1], 0.6), { glow: 0.6, gloss: 1 }); patch(m, B, t, a, x, y, w * 0.12, 6); m.paint(c, { glow: 0.4, gloss: 1 }); patch(m, B, t, a, x * 0.8, y * 0.7, w * 0.24, 6); } },
};
// the same on the skin of a dome (ruins/shell.js), between two heights of it
export function dressDome(b, skin, D, S, y0, y1) {
  for (const p of PROPS) {
    const n = S.up[p], c = MARK[p], h = y1 - y0, at = (k) => y0 + h * k; if (!n) continue; const strip = (L, w, out, col, mat) => skin.strip(b, L, { w, out, col, mat, side: 1 }), ring = (a, y, r, w, out, col, mat) => { const R = skin.round(y); strip(Array.from({ length: 13 }, (_, i) => [a + Math.sin(i / 12 * TAU) * r / R, y + Math.cos(i / 12 * TAU) * r]), w, out, col, mat); };
    if (p === 'hard') for (let i = 0; i <= n; i++) strip(Array.from({ length: 13 }, (_, k) => [k / 12 * TAU, at((i + 0.5) / (n + 1))]), 0.1, 0.09, c, { gloss: 0.8, glow: 0.1 });
    else if (p === 'springy') { const s = 16 * (n + 1); strip(Array.from({ length: s + 1 }, (_, i) => [i / 16 * TAU, at(i / s)]), 0.055, 0.1, c, { gloss: 0.5, glow: 0.3 }); }
    else if (p === 'live') { const N = 3 + 3 * n; for (let k = 0; k < N; k++) strip(Array.from({ length: 13 }, (_, i) => [(k + 0.5) / N * TAU + ZIG[(i + k * 3) % 8] * 0.5 / N, at(i / 12)]), 0.04, 0.05, c, { glow: 1.7 }); }
    else if (p === 'light') for (let i = 0; i <= n; i++) { const y = at((i + 0.5) / (n + 1)), r = Math.min(0.24, h / (n + 1) * 0.36), N = Math.max(5, Math.round(TAU * skin.round(y) / (r * 5))); for (let k = 0; k < N; k++) { const a = (k + (i & 1) / 2) / N * TAU; ring(a, y, r * 0.5, r * 0.5, 0.05, [0.01, 0.011, 0.015], {}); ring(a, y, r, 0.03, 0.06, c, { glow: 0.25 }); } }
    else for (let i = 0; i < n; i++) { const N = 9, y = at((i + 0.5) / n), l = Math.min(0.7, h / n * 0.36); for (let k = 0; k < N; k++) { const a = (k + (i & 1) / 2) / N * TAU; strip([[a, y - l], [a, y + l]], 0.17, 0.05, mix(c, [1, 1, 1], 0.6), { glow: 0.6, gloss: 1 }); strip([[a, y - l * 0.86], [a, y + l * 0.86]], 0.11, 0.06, c, { glow: 0.4, gloss: 1 }); } }
  }
}
export function dress(m, from = 0, most = Infinity) {
  const by = new Map(), L = m.seg, N = m.count; for (let i = from; i < L.length; i++) { const S = L[i].c.of, e = i + 1 < L.length ? L[i + 1].at : N; if (!S || e <= L[i].at) continue; if (!by.has(S)) by.set(S, new Map()); const M = by.get(S); if (!M.has(L[i].c)) M.set(L[i].c, []); M.get(L[i].c).push([L[i].at, e]); } if (!by.size) return m;
  m.push(); m.m.identity(); for (const [S, M] of by) { const c = [S.body, S.main, S.c, S.dark, S.pale, S.edge, S.glow].find((x) => M.has(x)); if (!c) continue; const n0 = m.count; let was = n0, last = 0; for (const B of bodiesOf(m, M.get(c))) { last = m.count - was; was = m.count; if (last && m.count - n0 + last > most * 3) break; if (most < Infinity) { B.k = Math.min(B.k, most < 600 ? 1 : 2); B.fine = false; B.few = true; } const w = Math.min(0.03, Math.min(B.g * 2, B.l) * 0.075); const both = B.sides(); for (const p of PROPS) if (S.up[p]) for (const i of both) { B.in = i; LAY[p](m, B, S.up[p], w, mix(MARK[p], c, 0.07)); } } } m.pop(); return m;
}
