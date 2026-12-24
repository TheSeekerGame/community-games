// The bodies of the three artefacts (artefacts.js draws them). Pure maths, for a worker and for node: the same kind and
// seed grow the same body for everybody. Every body has a radius of 1 and is made the same way:
//   skeleton   sheets, cords and triangles out of the mathematics below, thin as paper, each point knowing how thick it
//              is there and how far it is from the lines of its own growth (seams: signed, zero on the line)
//   volume     that skeleton given flesh in a grid; grooves along the seams, chips, bites; pieces cut out and set adrift
//   skin       surface nets over the grid, coarser copies for afar, and for each corner which part of the sky it sees
// grow(kind, seed) -> { lods: [{ index, pos, nor, vis, seam, tris }], parts, dist }   see pack() and drift()
import { Rng } from '../core/hash.js';

export const KINDS = ['hopf', 'calabi', 'strange', 'milnor', 'breather'];
export const PARTS = 40, BOX = 1.12, SPREAD = 1.5;               // pieces at most (0 is the body); half the grid's width; positions are kept as shares of SPREAD
const TAU = Math.PI * 2, { sin, cos, abs, sqrt, floor, ceil, min, max, hypot, exp, log, pow, PI } = Math;
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- noise that repeats every 32, from the seed
class Noise {
  constructor(rng) { this.T = Float32Array.from({ length: 32768 }, () => rng.next()); }
  at(x, y, z) {
    const T = this.T, X = floor(x), Y = floor(y), Z = floor(z); let u = x - X, v = y - Y, w = z - Z; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
    const i = X & 31, j = (Y & 31) << 5, k = (Z & 31) << 10, a = (X + 1) & 31, b = ((Y + 1) & 31) << 5, c = ((Z + 1) & 31) << 10, p = T[i + j + k], q = T[i + b + k], r = T[i + j + c], s = T[i + b + c], e = p + (T[a + j + k] - p) * u, f = q + (T[a + b + k] - q) * u, g = r + (T[a + j + c] - r) * u, h = s + (T[a + b + c] - s) * u, m = e + (f - e) * v; return m + (g + (h - g) * v - m) * w;
  }
  // the plate a place is in: scattered points, each with what is nearest to it. this.p: that point, this.e: how far from the border of the plate
  plate(x, y, z) {
    const T = this.T, X = floor(x), Y = floor(y), Z = floor(z), P = this.p || (this.p = [0, 0, 0]); let best = 9, next = 9; for (let c = Z - 1; c <= Z + 1; c++) for (let b = Y - 1; b <= Y + 1; b++) for (let a = X - 1; a <= X + 1; a++) { const o = (a & 31) + ((b & 31) << 5) + ((c & 31) << 10), dx = a + T[o] - x, dy = b + T[(o + 7919) & 32767] - y, dz = c + T[(o + 15731) & 32767] - z, d = dx * dx + dy * dy + dz * dz; if (d < best) { next = best; best = d; P[0] = x + dx; P[1] = y + dy; P[2] = z + dz; } else if (d < next) next = d; } this.e = sqrt(next) - sqrt(best); return P;
  }
}

// ---- the skeleton: points with a place, a normal (none: a cord), half a thickness, two seams, and for a cord the way to its first seam and the way it runs
const W = 13;
class Bones {
  constructor() { this.a = new Float32Array(W * 65536); this.n = 0; }
  put(x, y, z, nx, ny, nz, t, s1, s2, cord, tx = 0, ty = 0, tz = 0) { if (t < -0.05) return; if ((this.n + 1) * W > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } const a = this.a, o = this.n++ * W; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = nx; a[o + 4] = ny; a[o + 5] = nz; a[o + 6] = t; a[o + 7] = s1; a[o + 8] = s2; a[o + 9] = cord; a[o + 10] = tx; a[o + 11] = ty; a[o + 12] = tz; }
}
// a sheet given by P(u, v) over a grid of nu by nv; o: n1, n2 how many seams over u and over v (0..1); between two seams over u runs a rib.
// t(x, y, z, u, v, rib, own) half thickness, or less than 0 where it is gone; rib: 0 in the seam .. 1 on the crest; own: a number of that rib's own
function sheet(B, P, nu, nv, h, o) {
  const C = new Float32Array((nu + 1) * (nv + 1) * 3); for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k += 3) { const p = P(i / nu, j / nv); C[k] = p[0]; C[k + 1] = p[1]; C[k + 2] = p[2]; }
  const at = (i, j) => (j * (nu + 1) + i) * 3, w1 = PI * o.n1, w2 = PI * o.n2, own = Float32Array.from({ length: o.n1 + 2 }, () => o.R.next());
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = at(i, j), b = a + 3, c = at(i, j + 1), d = c + 3, L = (p, q) => hypot(C[q] - C[p], C[q + 1] - C[p + 1], C[q + 2] - C[p + 2]), lu = max(L(a, b), L(c, d)), lv = max(L(a, c), L(b, d)); if (!(lu < 0.5 && lv < 0.5)) continue; const su = max(1, ceil(lu / h)), sv = max(1, ceil(lv / h)), g1 = lu * nu / w1, g2 = lv * nv / w2; if (lu < 1e-5 || lv < 1e-5) continue;
    for (let q = 0; q < sv; q++) for (let p = 0; p < su; p++) {
      const x = (p + 0.5) / su, y = (q + 0.5) / sv, v = [0, 1, 2].map((k) => (C[a + k] * (1 - x) + C[b + k] * x) * (1 - y) + (C[c + k] * (1 - x) + C[d + k] * x) * y), e = [0, 1, 2].map((k) => (C[b + k] - C[a + k]) * (1 - y) + (C[d + k] - C[c + k]) * y), f = [0, 1, 2].map((k) => (C[c + k] - C[a + k]) * (1 - x) + (C[d + k] - C[b + k]) * x);
      const nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0], l = hypot(nx, ny, nz) || 1, U = (i + x) / nu, V = (j + y) / nv; B.put(v[0], v[1], v[2], nx / l, ny / l, nz / l, o.t(v[0], v[1], v[2], U, V, abs(sin(w1 * U)), own[floor(U * o.n1 + 1e-6)]), sin(w1 * U) * g1, sin(w2 * V) * g2, 0);
    }
  }
}
// a cord through points; o: t(s, x, y, z) half thickness at s 0..1, closed, strands, twist (turns a unit), rings (seams across, a unit)
function cord(B, pts, h, o) {
  const n = pts.length, Q = [], step = h * 0.8; let L = 0; const len = [0]; for (let i = 1; i < n; i++) len.push(L += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const m = max(2, ceil(L / step)); for (let i = 0, k = 0; i <= m; i++) { const s = L * i / m; while (k < n - 2 && len[k + 1] < s) k++; const f = (s - len[k]) / (len[k + 1] - len[k] || 1), a = pts[k], b = pts[k + 1]; Q.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); }
  let f = null; const S = o.strands || 0, rings = o.rings || 5;
  for (let i = 0; i <= m; i++) {
    const p = Q[i], a = Q[max(0, i - 1)], b = Q[min(m, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; if (!f) f = abs(tx) < 0.8 ? [1, 0, 0] : [0, 1, 0]; const d = f[0] * tx + f[1] * ty + f[2] * tz; f = [f[0] - tx * d, f[1] - ty * d, f[2] - tz * d]; const k = hypot(...f) || 1; f = f.map((v) => v / k); const g = [ty * f[2] - tz * f[1], tz * f[0] - tx * f[2], tx * f[1] - ty * f[0]], s = i / m, t = o.t(s, p[0], p[1], p[2]), w = L * s; if (t <= 0) continue;
    const ring = sin(w * PI * rings) / (PI * rings), turn = (a, r) => [0, 1, 2].map((q) => (f[q] * cos(a) + g[q] * sin(a)) * r), A = w * TAU * (o.twist ?? 1.2), e = turn(A, 1);
    if (!S) { B.put(p[0], p[1], p[2], e[0], e[1], e[2], t, ring, 0, 1, tx, ty, tz); continue; }
    for (let q = 0; q < S; q++) { const v = turn(A + q * TAU / S, t * 0.56), r = o.fray ? o.fray(q, s) : 1; if (r > 0) B.put(p[0] + v[0], p[1] + v[1], p[2] + v[2], v[0] / t / 0.56, v[1] / t / 0.56, v[2] / t / 0.56, t * 0.56 * r, ring, 0, 1, tx, ty, tz); }
  }
}
// triangles with two numbers at each corner whose lines are the seams
function facets(B, M, h, t) {
  const { V, I, q } = M; for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ex = V[b] - V[a], ey = V[b + 1] - V[a + 1], ez = V[b + 2] - V[a + 2], fx = V[c] - V[a], fy = V[c + 1] - V[a + 1], fz = V[c + 2] - V[a + 2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = hypot(nx, ny, nz); if (l < 1e-12) continue; nx /= l; ny /= l; nz /= l;
    const m = max(1, ceil(sqrt(max(ex * ex + ey * ey + ez * ez, fx * fx + fy * fy + fz * fz)) / h)); for (let u = 0; u < m; u++) for (let v = 0; v < m - u; v++) { const x = (u + 0.33) / m, y = (v + 0.33) / m, w = 1 - x - y, X = V[a] + ex * x + fx * y, Y = V[a + 1] + ey * x + fy * y, Z = V[a + 2] + ez * x + fz * y, A = I[i] * 2, D = I[i + 1] * 2, E = I[i + 2] * 2; B.put(X, Y, Z, nx, ny, nz, t(X, Y, Z), q[A] * w + q[D] * x + q[E] * y, q[A + 1] * w + q[D + 1] * x + q[E + 1] * y, 0); }
  }
}

// ---- surface nets over F (inside: less than 0), dims n: { V: places in cells, I: triangles }
function nets(F, nx, ny, nz) {
  const V = [], I = [], id = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny, E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], c = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0, o = z * sz + y * sy; x < nx - 1; x++, o++) {
    if (F[o] > 0.2) continue; let m = 0; for (let k = 0; k < 8; k++) if ((c[k] = F[o + (k & 1) + (k & 2 ? sy : 0) + (k & 4 ? sz : 0)]) < 0) m |= 1 << k; if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0; for (const [a, b] of E) { if ((m >> a & 1) === (m >> b & 1)) continue; const f = c[a] / (c[a] - c[b]), g = 1 - f; X += (a & 1) * g + (b & 1) * f; Y += (a >> 1 & 1) * g + (b >> 1 & 1) * f; Z += (a >> 2) * g + (b >> 2) * f; n++; } id[o] = V.length / 3; V.push(x + X / n, y + Y / n, z + Z / n);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1, o = z * sz + y * sy + 1; x < nx - 1; x++, o++) {
    const a = F[o] < 0; if (id[o] < 0 && id[o - sy - sz] < 0 && id[o - 1 - sz] < 0 && id[o - 1 - sy] < 0) continue;
    for (let k = 0; k < 3; k++) { const d = k === 0 ? sx : k === 1 ? sy : sz; if ((F[o + d] < 0) === a) continue; const u = k === 0 ? sy : k === 1 ? sz : sx, v = k === 0 ? sz : k === 1 ? sx : sy, p = id[o - u - v], q = id[o - v], r = id[o], s = id[o - u]; if (p < 0 || q < 0 || r < 0 || s < 0) continue; if (a) I.push(p, q, r, p, r, s); else I.push(p, r, q, p, s, r); }
  }
  return { V, I };
}

// ---- the five. Each fills the bones, in any size; h: how close together its points should be, in shares of its radius
const cm = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], cpow = (z, p) => { const r = pow(hypot(z[0], z[1]), p), a = Math.atan2(z[1], z[0]) * p; return [r * cos(a), r * sin(a)]; };
const fit = (list) => { let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const p of list) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], p[i]); hi[i] = max(hi[i], p[i]); } const c = lo.map((v, i) => (v + hi[i]) / 2); let r = 0; for (const p of list) r = max(r, hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])); return (p) => [(p[0] - c[0]) / r, (p[1] - c[1]) / r, (p[2] - c[2]) / r]; };
const MAKE = {
  // Every point of a sphere is a circle in space, each linked with each other one. The circles over a few of its parallels: shells within shells, seen from the fourth dimension
  hopf(B, R, N, h) {
    const til = R.range(0.12, 0.3), ct = cos(til), st = sin(til), T = tear(N, R), n = 4, ph = R.next() * TAU, raw = (e, p, x) => { const a = cos(e), b = sin(e), X0 = a * cos(x + p), Y = a * sin(x + p), Z = b * cos(x), W0 = b * sin(x), X = X0 * ct - W0 * st, w = X0 * st + W0 * ct, d = 1 / (1 - w * 0.96), l = hypot(X, Y, Z) * d, s = d / (1 + 0.13 * l); return [X * s, Y * s, Z * s]; };
    const rings = Array.from({ length: 3 }, (_, i) => ({ i, e: [0.24, 0.5, 0.78][i] + R.range(-0.03, 0.03), from: ph + i * 1.9 + R.range(-0.3, 0.3), arc: TAU * [1, 0.6, 0.36][i] * R.range(0.92, 1), ribs: [14, 22, 24][i] })), free = Array.from({ length: 9 }, (_, i) => [0.86 + 0.05 * (i % 3) + R.range(-0.04, 0.04), ph + rings[2].from + rings[2].arc + 0.25 + i * 0.3 + R.range(-0.1, 0.1), R.next(), i % 3 ? R.range(0.014, 0.022) : 0.034]), ring = ([e, p]) => Array.from({ length: 161 }, (_, j) => raw(e, p, j / 160 * TAU)), L = []; for (const r of rings) for (let i = 0; i <= 30; i++) for (let j = 0; j < 40; j++) L.push(raw(r.e, r.from + r.arc * i / 30, j / 40 * TAU)); for (const f of free) L.push(...ring(f)); const F = fit(L);
    for (const r of rings) sheet(B, (u, v) => F(raw(r.e, r.from + r.arc * u, v * TAU)), r.ribs * 6, 140, h, { R, n1: r.ribs, n2: 14, t: (x, y, z, u, v, rib, own) => T(x, y, z, rib, own, [0.42, 0.47, 0.54][r.i], [0.2, 0.26, 0.28][r.i]) });
    for (const f of free) { const g = R.range(0, 0.12); cord(B, ring(f).map(F), h, { strands: f[3] > 0.03 ? 3 : 0, twist: 0.6, rings: 3, t: (s) => ((s + f[2]) % 1 < g ? 0 : f[3]) }); }
  },
  // x^5 + y^5 = 1 over the complex numbers, a slice of a space of six dimensions: twenty-five leaves, meeting in fives
  calabi(B, R, N, h) {
    const n = 5, al = R.range(0.6, 0.95), ca = cos(al), sa = sin(al), T = tear(N, R), lost = new Set([R.int(0, 24), R.int(0, 24)]), top = R.range(0.96, 1.1);
    const raw = (a, b, u, v) => { const x = (u * 2 - 1) * top, y = v * PI / 2, z1 = cpow([Math.cosh(x) * cos(y), Math.sinh(x) * sin(y)], 2 / n), z2 = cpow([Math.cosh(x) * sin(y), -Math.sinh(x) * cos(y)], 2 / n), A = cm(z1, [cos(TAU * a / n), sin(TAU * a / n)]), C = cm(z2, [cos(TAU * b / n), sin(TAU * b / n)]); return [A[0], C[0], ca * A[1] + sa * C[1]]; };
    const L = []; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) L.push(raw(a, b, i / 8, j / 8)); const F = fit(L);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (lost.has(a * n + b)) continue; const e0 = R.next() * 30; sheet(B, (v, u) => F(raw(a, b, u, v)), 40, 48, h, { R, n1: 12, n2: 6, t: (x, y, z, v, u, rib, own) => { const r = min(u, 1 - u), worn = 0.10 * own * own + 0.06 * N.at(v * 5 + e0, e0, u * 2); return r < worn ? -1 : T(x, y, z, rib, own, 0.40, 0.24); } }); }
  },
  // A path that never closes and never leaves (Thomas'): one cord grown along it, and thinner ones that keep it company
  strange(B, R, N, h) {
    let b = 0.19; const dt = 0.03, run = (p, n) => { const f = (q) => [sine(q[1]) - b * q[0], sine(q[2]) - b * q[1], sine(q[0]) - b * q[2]], ad = (u, v, k) => [u[0] + v[0] * k, u[1] + v[1] * k, u[2] + v[2] * k], out = []; for (let i = 0; i < n; i++) { const k1 = f(p), k2 = f(ad(p, k1, dt / 2)), k3 = f(ad(p, k2, dt / 2)), k4 = f(ad(p, k3, dt)); p = [0, 1, 2].map((q) => p[q] + dt / 6 * (k1[q] + 2 * k2[q] + 2 * k3[q] + k4[q])); if (i > 3000 && i % 3 === 0) out.push(p); } return out; };
    let P = null, most = 0; for (let i = 0; i < 6; i++) { b = R.range(0.165, 0.205); const A = run([1.1 + R.next(), 1.1, -0.01 - R.next()], 24000), Q = A.map(fit(A)), been = new Set(Q.map((q) => q.reduce((s, v) => s * 11 + floor(v * 5 + 5), 0))).size; if (been > most) { most = been; P = Q; } }      /* the path that goes to the most places */ const n = P.length; for (let c = 0; c < 20; c++) { const big = c < 3, l = floor(big ? R.range(1500, 1900) : R.range(500, 1200)), s0 = floor(big ? c * (n - l) / 2 : R.next() * (n - l)), T = big ? R.range(0.034, 0.044) : R.range(0.011, 0.02), br = R.next() * 30; cord(B, P.slice(s0, s0 + l), h, { strands: big ? 4 : 0, twist: 0.7, rings: big ? 2.5 : 5, fray: (q, s) => (min(s, 1 - s) < 0.06 * N.at(q * 4.3 + br, 1.5, 1.5) ? 0 : 1), t: (s, x, y, z) => { const p = N.plate(x * 6, y * 6, z * 6 + br); return N.at(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5) < 0.24 ? 0 : T * (0.8 + 0.4 * N.at(p[0], p[1], p[2])) * (0.5 + 0.5 * smooth(0, 0.06, min(s, 1 - s))); } }); }
  },
  // The skin a knot on a torus holds up in the three-sphere, two leaves of the book it opens into, and the knot itself
  milnor(B, R, N, h) {
    const [p, q] = R.pick([[2, 5], [3, 4], [3, 5]]), M = 116, Lm = 3.1, th = R.range(-0.25, 0.25), re = new Float32Array(M ** 3), im = new Float32Array(M ** 3), at = (i) => (i / (M - 1) * 2 - 1) * Lm, T = tear(N, R);
    const f = (x, y, z) => { const r2 = x * x + y * y + z * z, d = 1 / (1 + r2), a = cpow([2 * x * d, 2 * y * d], p), b = cpow([2 * z * d, (r2 - 1) * d], q); return [a[0] + b[0], a[1] + b[1]]; };      // the pole: b = i^q
    for (let k = 0, o = 0; k < M; k++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++, o++) { const w = f(at(i), at(j), at(k)); re[o] = w[0]; im[o] = w[1]; }
    const pole = q % 4 === 1 ? PI / 2 : q % 4 === 3 ? -PI / 2 : 0; let r1 = 0.6; for (let i = 0; i < 60; i++) { const r2 = sqrt(1 - r1 * r1); r1 += (pow(r2, q) - pow(r1, p)) * 0.2; r1 = min(0.99, max(0.05, r1)); } const r2 = sqrt(1 - r1 * r1), knot = []; for (let i = 0; i <= 700; i++) { const t = i / 700 * TAU, x = r1 * cos(q * t), y = r1 * sin(q * t), z = r2 * cos(p * t + PI / q), w = r2 * sin(p * t + PI / q), d = 1 / (1 - w); knot.push([x * d, y * d, z * d]); }
    const leaves = [], pts = knot.slice(); for (const off of [2.75 + th, 3.75 + th]) {
      const c = cos(pole + off), s = sin(pole + off), G = new Float32Array(M ** 3); for (let o = 0; o < G.length; o++) { const a = re[o] * c + im[o] * s, b = -re[o] * s + im[o] * c; G[o] = b * 0.19; if (a < 0) G[o] = abs(G[o]) + 1e-3; }
      const S = nets(G, M, M, M), V = S.V.map((v) => (v / (M - 1) * 2 - 1) * Lm), I = [], ok = (i) => { const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2], w = f(x, y, z); return w[0] * c + w[1] * s > 0.004 && hypot(x, y, z) < Lm * 0.93; }; for (let i = 0; i < S.I.length; i += 3) if (ok(S.I[i]) && ok(S.I[i + 1]) && ok(S.I[i + 2])) I.push(S.I[i], S.I[i + 1], S.I[i + 2]); leaves.push({ V, I }); for (let i = 0; i < I.length; i += 9) pts.push([V[I[i] * 3], V[I[i] * 3 + 1], V[I[i] * 3 + 2]]);
    }
    const F = fit(pts), sc = hypot(...F([1, 0, 0]).map((v, i) => v - F([0, 0, 0])[i])), g = (x, y, z) => [Math.atan2(y, x) * 4 * p / PI, log(hypot(...f(x, y, z)) + 1e-4) * 1.6], own = Array.from({ length: 64 }, () => R.next());      // ribs: planes about the axis; across them, how far from the knot
    leaves.forEach((M, n) => {
      const nv = M.V.length / 3, q = new Float32Array(nv * 2), G = new Float32Array(nv * 2), D = (v, a) => { let r = v - a; if (r > 4 * p) r -= 8 * p; if (r < -4 * p) r += 8 * p; return r; }; for (let i = 0; i < nv; i++) { const x = M.V[i * 3], y = M.V[i * 3 + 1], z = M.V[i * 3 + 2], e = 0.01, a = g(x, y, z), b = g(x + e, y, z), c = g(x, y + e, z), d = g(x, y, z + e); for (let k = 0; k < 2; k++) { const l = hypot(D(b[k], a[k]), D(c[k], a[k]), D(d[k], a[k])) / e * PI; G[i * 2 + k] = a[k]; q[i * 2 + k] = sin(a[k] * PI) / max(l, 0.6) * sc; } }
      const X = Float32Array.from(M.V); for (let i = 0; i < M.V.length; i += 3) { const v = F([M.V[i], M.V[i + 1], M.V[i + 2]]); M.V[i] = v[0]; M.V[i + 1] = v[1]; M.V[i + 2] = v[2]; } M.q = q; const O = F([0, 0, 0]);
      facets(B, M, h, (x, y, z) => { const a = Math.atan2(y - O[1], x - O[0]) * 4 * p / PI; return T(x, y, z + n * 3, abs(sin(a * PI)), own[(floor(a) + 32 + n * 7) & 63], n ? 0.3 : 0.41, n ? 0.44 : 0.21); }); void X; void G;
    });
    const br = R.next(); cord(B, knot.map(F), h, { strands: 4, twist: 0.7, rings: 2.5, fray: (q, s) => (abs(s - br) < 0.03 * (1 + q) ? 0 : 1), t: (s) => (abs(s - br) < 0.02 ? 0 : 0.036 * (0.85 + 0.3 * N.at(s * 20, 2, br * 9))) });
  },
  // A wave that breathes in place, on a surface bent like a saddle everywhere: Lamb's breather
  breather(B, R, N, h) {
    const [a, turns] = R.pick([[0.6, 5], [5 / 13, 13]]), w = sqrt(1 - a * a), U = a > 0.5 ? 6.4 : 8.6, V = turns * PI, T = tear(N, R);
    const raw = (u, v) => { const c = Math.cosh(a * u), s = Math.sinh(a * u), d = a * ((w * c) ** 2 + (a * sin(w * v)) ** 2), k = 2 * w * c / d; return [-u + 2 * w * w * c * s / d, k * (-w * cos(v) * cos(w * v) - sin(v) * sin(w * v)), k * (-w * sin(v) * cos(w * v) + cos(v) * sin(w * v))]; };
    const L = []; for (let i = 0; i <= 80; i++) for (let j = 0; j <= 400; j++) L.push(raw((i / 40 - 1) * U, (j / 200 - 1) * V)); const F = fit(L);
    sheet(B, (u, v) => F(raw((u * 2 - 1) * U, (v * 2 - 1) * V)), 150, turns * 90, h, { R, n1: 34, n2: turns * 8, t: (x, y, z, u, v, rib, own) => (min(u, 1 - u) < 0.03 * N.at(y * 9, z * 9, x) ? -1 : T(x, y, z, rib, own, 0.40, 0.24)) });
  },
};
// how a sheet wears: first the skin between the ribs, then the ribs, each to a place of its own. a, b: how much of the skin and of the ribs is gone
// It goes plate by plate, so its edges are broken, not melted, and the plates that are left do not lie quite even
function tear(N, R) {
  const o = R.range(0, 30), W = 9.5; return (x, y, z, rib, own, a, b) => {
    const p = N.plate(x * W + o, y * W, z * W), X = p[0] / W, Y = p[1] / W, Z = p[2] / W, m = N.at(X * 1.7 + 3, Y * 1.7, Z * 1.7) * 0.8 + N.at(X * 7, Y * 7 + 5, Z * 7) * 0.2, k = 0.0085 + 0.021 * (1 - sqrt(max(0, 1 - rib * rib))) + 0.006 * (N.at(X * 23, Y * 23, Z * 23) - 0.4); return m > a || (rib > 0.6 && m + (own - 0.5) * 0.24 > b) ? k : -1; };
}
// A sine out of sums and products alone: Math.sin may differ in its last digit from one browser to the next, and on a path like
// Thomas' that would soon be another path. Here everybody walks the same one
function sine(x) { const k = floor(x / PI + 0.5), r = x - k * PI, q = r * r, s = r * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156)))))); return k % 2 ? -s : s; }
const GRID = { hopf: 138, calabi: 140, strange: 176, milnor: 128, breather: 152 };

export function grow(kind, seed, o = {}) {
  const R = new Rng(seed, `artefact ${kind}`), N = new Noise(R.fork('noise')), n = o.grid || GRID[kind], cell = 2 * BOX / n, B = new Bones(); MAKE[kind](B, R, N, cell * 0.85);
  // flesh: the distance to the nearest bone less its thickness
  const F = new Float32Array(n ** 3).fill(9), id = new Int32Array(n ** 3).fill(-1), A = B.a, to = (v) => (v + BOX) / cell, pos = (i) => i * cell - BOX, band = 2.6 * cell;
  for (let i = 0; i < B.n; i++) {
    const s = i * W, x = A[s], y = A[s + 1], z = A[s + 2], t = A[s + 6], r = t + band, flat = !A[s + 9], a0 = max(1, ceil(to(x - r))), a1 = min(n - 2, floor(to(x + r))), b0 = max(1, ceil(to(y - r))), b1 = min(n - 2, floor(to(y + r))), c0 = max(1, ceil(to(z - r))), c1 = min(n - 2, floor(to(z + r))), nx = A[s + 3], ny = A[s + 4], nz = A[s + 5], ux = A[s + 10], uy = A[s + 11], uz = A[s + 12], lap = cell * (flat ? 0.75 : 0.6);
    for (let c = c0; c <= c1; c++) { const dz = pos(c) - z; for (let b = b0; b <= b1; b++) { const dy = pos(b) - y, yz = dy * dy + dz * dz; if (yz > r * r) continue; for (let a = a0, k = (c * n + b) * n + a0; a <= a1; a++, k++) { const dx = pos(a) - x, d2 = dx * dx + yz; let d; if (flat) { const e = dx * nx + dy * ny + dz * nz; d = max(abs(e) - t, sqrt(max(0, d2 - e * e)) - lap); } else { const e = dx * ux + dy * uy + dz * uz; d = max(sqrt(max(0, d2 - e * e)) - t, abs(e) - lap); }      /* cut square: what is broken has an edge */ if (d < F[k]) { F[k] = d; id[k] = i; } } } }
  }
  // worn: grooves along some of the seams, a rough skin, bowls knocked out of it
  for (let c = 1, k; c < n - 1; c++) for (let b = 1; b < n - 1; b++) for (let a = 1; a < n - 1; a++) {
    k = (c * n + b) * n + a; const d = F[k]; if (d > band) continue; const x = pos(a), y = pos(b), z = pos(c), s = id[k] * W, m = N.at(x * 1.9 + 17, y * 1.9, z * 1.9), g = max(smooth(cell * 1.6, 0, abs(A[s + 7])), smooth(cell * 1.3, 0, abs(A[s + 8])) * (A[s + 9] ? 0 : 0.7)), rough = smooth(0.45, 0.7, m);
    F[k] = d + g * 0.007 * (1 - rough) + ((N.at(x * 13, y * 13, z * 13) - 0.5) * 0.010 + (N.at(x * 29, y * 29, z * 29) - 0.5) * 0.008) * (0.12 + rough);
  }
  // pieces: a crooked stone's shape cut out of the body; most stay close by, some are gone
  const parts = new Float32Array(PARTS * 8), P = [], X = [], bits = []; let count = 1;
  const pick = () => { let best = null, far = -1; for (let i = 0; i < 6; i++) { const s = floor(R.next() * B.n) * W, l = hypot(A[s], A[s + 1], A[s + 2]) + R.next() * 0.5; if (A[s + 6] > 0 && l > far) { far = l; best = [A[s], A[s + 1], A[s + 2]]; } } return best || [0.5, 0, 0]; }, way = () => { const z = R.range(-1, 1), a = R.next() * TAU, r = sqrt(1 - z * z); return [r * cos(a), r * sin(a), z]; };
  for (let i = 0; i < 20; i++) {
    const c = pick(), r = i < 4 ? R.range(0.15, 0.24) : R.range(0.06, 0.14), planes = Array.from({ length: 9 }, () => [...way(), r * R.range(0.6, 1)]), G = (x, y, z) => { let m = -9; for (const p of planes) m = max(m, p[0] * (x - c[0]) + p[1] * (y - c[1]) + p[2] * (z - c[2]) - p[3]); return m + (N.at(x * 16, y * 16, z * 16 + i) - 0.5) * 0.05; };
    const q = ceil(r * 1.9 / cell), O = c.map((v) => max(1, min(n - 3, floor(to(v)) - q))), D = O.map((v) => min(n - 2, v + 2 * q) - v), S = new Float32Array(D[0] * D[1] * D[2]).fill(1); let has = 0; const keep = i % 4 !== 3 && count < 16;
    for (let z = 0; z < D[2]; z++) for (let y = 0; y < D[1]; y++) for (let x = 0; x < D[0]; x++) { const k = ((O[2] + z) * n + O[1] + y) * n + O[0] + x, f = F[k]; if (f > band) continue; const g = G(pos(O[0] + x), pos(O[1] + y), pos(O[2] + z)), e = (x === 0 || y === 0 || z === 0 || x === D[0] - 1 || y === D[1] - 1 || z === D[2] - 1) ? 1 : 0; if (keep) { const v = e || max(f, g + 0.4 * cell); S[(z * D[1] + y) * D[0] + x] = v; if (v < 0) has++; } if (!e) F[k] = max(f, -g); }
    if (!keep || has < 60) continue; const l = hypot(...c) || 1, w = way(), dir = c.map((v, j) => v / l + w[j] * 0.7), dl = hypot(...dir) || 1, far = r * R.range(0.5, 1.5), id = count++; parts.set([...c, R.range(0.1, 0.5) * R.sign(), ...dir.map((v) => v / dl * far), R.next()], id * 8); X.push({ M: nets(S, ...D), O, part: id }); bits.push([c, dir.map((v) => v / dl), far, r]);
  }
  X.unshift({ M: whole(nets(F, n, n, n), 90), O: [0, 0, 0], part: 0 });
  // crumbs: small stones in swarms near what broke off, each swarm drifting as one
  for (const [c, d, far, r] of bits) { if (count >= PARTS) break; const id = count++, V = [], I = [], m = R.int(5, 11); parts.set([...c, R.range(0.1, 0.4) * R.sign(), ...d.map((v) => v * far * 1.2), R.next()], id * 8); for (let i = 0; i < m; i++) { const w = way(), k = r * R.range(0.5, 2.2), s = R.range(0.004, 0.019) * (i ? 1 : 1.5), at = c.map((v, j) => to(v + w[j] * k + d[j] * R.next() * far)); stone(R, V, I, at, s / cell, way); } X.push({ M: { V, I }, O: [0, 0, 0], part: id }); }
  // corners of all of them together
  let nv = 0, ni = 0; for (const x of X) { x.at = nv; nv += x.M.V.length / 3; ni += x.M.I.length; } const S = { n: nv, V: new Float32Array(nv * 3), N: new Float32Array(nv * 3), I: new Uint32Array(ni), part: new Uint8Array(nv), core: new Float32Array(nv), s1: new Float32Array(nv), s2: new Float32Array(nv), dep: new Float32Array(nv), vis: new Float32Array(nv * 4) }; let e = 0;
  for (const { M, O, part, at } of X) { for (let i = 0; i < M.V.length / 3; i++) { S.part[at + i] = part; for (let j = 0; j < 3; j++) S.V[(at + i) * 3 + j] = pos(M.V[i * 3 + j] + O[j]); } for (const i of M.I) S.I[e++] = i + at; }
  { const { V, N, I } = S; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ex = V[b] - V[a], ey = V[b + 1] - V[a + 1], ez = V[b + 2] - V[a + 2], fx = V[c] - V[a], fy = V[c + 1] - V[a + 1], fz = V[c + 2] - V[a + 2], x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } } for (let i = 0; i < nv * 3; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } }
  for (let i = 0; i < nv; i++) {                                // what it knows of the bone below it
    const x = S.V[i * 3], y = S.V[i * 3 + 1], z = S.V[i * 3 + 2], a = floor(to(x)), b = floor(to(y)), c = floor(to(z)); let k = -1, best = 9; for (let q = 0; q < 8; q++) { const o = ((min(n - 1, max(0, c + (q >> 2)))) * n + min(n - 1, max(0, b + (q >> 1 & 1)))) * n + min(n - 1, max(0, a + (q & 1))); if (id[o] < 0) continue; const s = id[o] * W, d = hypot(x - A[s], y - A[s + 1], z - A[s + 2]) - A[s + 6]; if (d < best) { best = d; k = s; } }
    if (k < 0) { S.core[i] = 0.5; S.s1[i] = S.s2[i] = 0.1; continue; } const dx = x - A[k], dy = y - A[k + 1], dz = z - A[k + 2], e = dx * A[k + 3] + dy * A[k + 4] + dz * A[k + 5], d = A[k + 9] ? hypot(dx, dy, dz) : abs(e); S.dep[i] = d; S.core[i] = 1 - sat(d / max(0.004, A[k + 6])); S.s1[i] = A[k + 7]; S.s2[i] = A[k + 9] ? e : A[k + 8];
  }
  relax(S, ['s1', 's2', 'core', 'dep'], 1, 2);
  sight(S, F, n, cell, parts); relax(S, ['vis'], 4, 1);
  const L1 = coarser(S, 0.041), L2 = coarser(L1, 0.078), far = room(F, n);
  return { kind, seed, parts, dist: far, lods: [lump(pack(S), S), pack(L1), pack(L2)] };
}

// without the bits that hang on nothing and have fewer than `least` corners
function whole(M, least) {
  const n = M.V.length / 3, up = new Int32Array(n).map((_, i) => i), I = M.I, root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < I.length; i += 3) { const a = root(I[i]); up[root(I[i + 1])] = a; up[root(I[i + 2])] = a; }
  const size = new Int32Array(n), to = new Int32Array(n).fill(-1), V = [], J = []; for (let i = 0; i < n; i++) size[root(i)]++; for (let i = 0; i < n; i++) if (size[root(i)] >= least) { to[i] = V.length / 3; V.push(M.V[i * 3], M.V[i * 3 + 1], M.V[i * 3 + 2]); } for (let i = 0; i < I.length; i += 3) if (to[I[i]] >= 0) J.push(to[I[i]], to[I[i + 1]], to[I[i + 2]]); return { V, I: J };
}
// a small stone, twenty sides knocked crooked
const G5 = (1 + sqrt(5)) / 2, ICO = [[-1, G5, 0], [1, G5, 0], [-1, -G5, 0], [1, -G5, 0], [0, -1, G5], [0, 1, G5], [0, -1, -G5], [0, 1, -G5], [G5, 0, -1], [G5, 0, 1], [-G5, 0, -1], [-G5, 0, 1]], ICI = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
function stone(R, V, I, at, s, way) { const o = V.length / 3, w = way(), k = R.range(0.35, 0.8); for (const p of ICO) { const d = p[0] * w[0] + p[1] * w[1] + p[2] * w[2], r = s * R.range(0.35, 0.65); for (let j = 0; j < 3; j++) V.push(at[j] + (p[j] - w[j] * d * k) * r); } for (const i of ICI) I.push(i + o); }
// numbers at the corners evened out along the edges
function relax(S, names, w, times) { const { I, n } = S; for (const name of names) for (let q = 0; q < times; q++) { const a = S[name], b = Float32Array.from(a), c = new Float32Array(n).fill(1); for (let i = 0; i < I.length; i++) { const u = I[i], v = I[i % 3 === 2 ? i - 2 : i + 1]; c[u]++; for (let k = 0; k < w; k++) b[u * w + k] += a[v * w + k]; } for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) b[i * w + k] /= c[i]; S[name] = b; } }
// how much of the dark around each corner sees, and toward where: light from a side is then vis.w + dot(vis.xyz, side)
function sight(S, F, n, cell, parts) {
  const q = 4, m = ceil(n / q), O = new Float32Array(m ** 3), D = []; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (F[(z * n + y) * n + x] < 0) O[((z >> 2) * m + (y >> 2)) * m + (x >> 2)] += 1 / 64; for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y || z) { const l = hypot(x, y, z); D.push([x / l, y / l, z / l]); }
  const steps = [1.3, 2.4, 3.8, 5.6, 8, 11, 15, 20], C = q * cell; for (let i = 0; i < S.n; i++) {
    const p = S.part[i] * 8, nx = S.N[i * 3], ny = S.N[i * 3 + 1], nz = S.N[i * 3 + 2], x = (S.V[i * 3] + parts[p + 4] + BOX) / C + nx * 0.9, y = (S.V[i * 3 + 1] + parts[p + 5] + BOX) / C + ny * 0.9, z = (S.V[i * 3 + 2] + parts[p + 6] + BOX) / C + nz * 0.9; let w = 0, a = 0, b = 0, c = 0;
    for (const d of D) { let t = 1; for (const s of steps) { const X = floor(x + d[0] * s), Y = floor(y + d[1] * s), Z = floor(z + d[2] * s); if (X < 0 || Y < 0 || Z < 0 || X >= m || Y >= m || Z >= m) break; t *= 1 - min(1, O[(Z * m + Y) * m + X] * (s < 2 ? 0.9 : 1.7)); if (t < 0.03) break; } w += t; a += d[0] * t; b += d[1] * t; c += d[2] * t; }
    S.vis[i * 4] = a * 3 / 26; S.vis[i * 4 + 1] = b * 3 / 26; S.vis[i * 4 + 2] = c * 3 / 26; S.vis[i * 4 + 3] = w / 26;
  }
}
// the same body with fewer corners: those in one cell that look the same way become one
function coarser(S, c) {
  const key = new Map(), to = new Uint32Array(S.n), acc = []; let n = 0; for (let i = 0; i < S.n; i++) { const k = `${floor((S.V[i * 3] + 2) / c)},${floor((S.V[i * 3 + 1] + 2) / c)},${floor((S.V[i * 3 + 2] + 2) / c)},${S.part[i]},${abs(S.N[i * 3]) > max(abs(S.N[i * 3 + 1]), abs(S.N[i * 3 + 2])) ? (S.N[i * 3] > 0 ? 0 : 1) : abs(S.N[i * 3 + 1]) > abs(S.N[i * 3 + 2]) ? (S.N[i * 3 + 1] > 0 ? 2 : 3) : S.N[i * 3 + 2] > 0 ? 4 : 5}`; let j = key.get(k); if (j === undefined) { key.set(k, j = n++); acc.push(0); } to[i] = j; acc[j]++; }
  const T = { n, V: new Float32Array(n * 3), N: new Float32Array(n * 3), part: new Uint8Array(n), core: new Float32Array(n), s1: new Float32Array(n), s2: new Float32Array(n), dep: new Float32Array(n), vis: new Float32Array(n * 4) }; for (let i = 0; i < S.n; i++) { const j = to[i], w = 1 / acc[j]; T.part[j] = S.part[i]; for (let k = 0; k < 3; k++) { T.V[j * 3 + k] += S.V[i * 3 + k] * w; T.N[j * 3 + k] += S.N[i * 3 + k]; } for (const k of ['core', 's1', 's2', 'dep']) T[k][j] += S[k][i] * w; for (let k = 0; k < 4; k++) T.vis[j * 4 + k] += S.vis[i * 4 + k] * w; }
  for (let i = 0; i < n * 3; i += 3) { const l = hypot(T.N[i], T.N[i + 1], T.N[i + 2]) || 1; T.N[i] /= l; T.N[i + 1] /= l; T.N[i + 2] /= l; } const I = []; for (let i = 0; i < S.I.length; i += 3) { const a = to[S.I[i]], b = to[S.I[i + 1]], d = to[S.I[i + 2]]; if (a !== b && b !== d && a !== d) I.push(a, b, d); } T.I = Uint32Array.from(I); return T;
}
// for the GPU: pos xyz of SPREAD and the piece; nor and how deep in the break (0 skin, 1 the middle); vis; seams and the depth, of 0.25
function pack(S) {
  const { n } = S, pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), vis = new Int8Array(n * 4), seam = new Int16Array(n * 4), b = (v) => Math.round(max(-1, min(1, v)) * 127), s = (v) => Math.round(max(-1, min(1, v)) * 32767);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 4 + k] = s(S.V[i * 3 + k] / SPREAD); nor[i * 4 + k] = b(S.N[i * 3 + k]); vis[i * 4 + k] = b(S.vis[i * 4 + k]); } pos[i * 4 + 3] = S.part[i] * 256; nor[i * 4 + 3] = b(S.core[i]); vis[i * 4 + 3] = b(S.vis[i * 4 + 3]); seam[i * 4] = s(S.s1[i] * 4); seam[i * 4 + 1] = s(S.s2[i] * 4); seam[i * 4 + 2] = s(S.dep[i] * 4); }
  return { index: n < 65536 ? Uint16Array.from(S.I) : S.I, pos, nor, vis, seam, tris: S.I.length / 3 };
}
// the triangles in the order of 5 x 5 x 5 boxes, so that only those in sight need be drawn. lumps: [first, how many, middle xyz, radius] each; the first are the loose pieces
function lump(p, S) {
  const n = p.tris, box = new Uint8Array(n), c = new Uint32Array(127), V = S.V, I = S.I, lo = new Float32Array(126 * 3).fill(9), hi = new Float32Array(126 * 3).fill(-9); for (let t = 0; t < n; t++) { const i = I[t * 3], g = (k) => min(4, max(0, floor((V[i * 3 + k] + 1.05) / 2.1 * 5))), b = S.part[i] ? 0 : 1 + (g(2) * 5 + g(1)) * 5 + g(0); box[t] = b; c[b + 1]++; for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) { const v = V[I[t * 3 + q] * 3 + k]; lo[b * 3 + k] = min(lo[b * 3 + k], v); hi[b * 3 + k] = max(hi[b * 3 + k], v); } }
  const L = [], J = new p.index.constructor(n * 3); for (let b = 0; b < 126; b++) { if (c[b + 1]) { const m = [0, 1, 2].map((k) => (lo[b * 3 + k] + hi[b * 3 + k]) / 2); L.push(c[b], c[b + 1], ...m, b ? hypot(...m.map((v, k) => hi[b * 3 + k] - v)) + 0.01 : 9); } c[b + 1] += c[b]; } for (let t = 0; t < n; t++) { const o = c[box[t]]++ * 3; J[o] = I[t * 3]; J[o + 1] = I[t * 3 + 1]; J[o + 2] = I[t * 3 + 2]; }
  p.index = J; p.lumps = Float32Array.from(L); return p;
}
// how far the nearest flesh is, on a coarse grid of its own (24 a side), in 1/100 of the radius
export const ROOM = 24;
function room(F, n) {
  const m = ROOM, D = new Float32Array(m ** 3).fill(9), c = 2 * BOX / m, H = 2 * BOX / n; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const f = F[(z * n + y) * n + x]; if (f > 0.05) continue; const a = min(m - 1, floor(x * H / c)), b = min(m - 1, floor(y * H / c)), e = min(m - 1, floor(z * H / c)), k = (e * m + b) * m + a, d = hypot(x * H - (a + 0.5) * c, y * H - (b + 0.5) * c, z * H - (e + 0.5) * c) + min(f, 0) * 0; if (d < D[k]) D[k] = d; }
  const O = []; for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y || z) O.push([x, y, z, hypot(x, y, z) * c]); for (let q = 0, more = true; more && q < 40; q++) { more = false; for (let z = 0; z < m; z++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const k = (z * m + y) * m + x; for (const [a, b, e, l] of O) { const X = x + a, Y = y + b, Z = z + e; if (X < 0 || Y < 0 || Z < 0 || X >= m || Y >= m || Z >= m) continue; const v = D[(Z * m + Y) * m + X] + l; if (v < D[k] - 1e-5) { D[k] = v; more = true; } } } }
  return Uint8Array.from(D, (v) => min(255, Math.round(v * 100)));
}
