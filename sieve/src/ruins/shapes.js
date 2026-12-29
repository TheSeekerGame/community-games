// What stands elsewhere: things with one direction more than they should have. Each is a few
// points in four coordinates (x, y up, z, and w, the one you cannot point at), the lines
// between them and the faces they hold. Turned through w they swell, double and go through
// themselves. Pure data: the world draws it (elsewhere.js), and so does the book (codex.js).
//
//   shapeOf(form, seed, tone) -> { V: [[x,y,z,w]], E: [[i,j,bright]], F: [[i,j,k,l]], free }   standing things: y 0..1. free ones: about 0, radius 1
//   turning(form, seed, t, out16) the 4 x 4 turn at time t, column by column     flat(p, M) -> [x,y,z] as it is seen
//   formNow(form): older saves know some of them by other names
//   nameOfEcho(form)
import { HARMONIC } from '../essence/tones.js';
import { Rng, unit, hash2 } from '../core/hash.js';
import { TAU } from '../core/math.js';

export const FAR4 = 2.4;                                         // how far off, in w, the eye is
class Shape {
  constructor() { this.V = []; this.E = []; this.F = []; }
  v(x, y, z, w = 0) { return this.V.push([x, y, z, w]) - 1; }
  e(i, j, b = 1) { this.E.push([i, j, b]); return this; }
  path(P, close = false, b = 1) { const n = P.map((p) => (typeof p === 'number' ? p : this.v(...p))); for (let i = 1; i < n.length; i++) this.e(n[i - 1], n[i], b); if (close) this.e(n[n.length - 1], n[0], b); return n; }
  box(x0, y0, z0, x1, y1, z1, b = 1) {
    const n = []; for (const y of [y0, y1]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) n.push(this.v(x, y, z));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.e(n[i], n[j], b).e(n[i + 4], n[j + 4], b).e(n[i], n[i + 4], b); this.F.push([n[i], n[j], n[j + 4], n[i + 4]]); } this.F.push([n[0], n[1], n[2], n[3]], [n[4], n[5], n[6], n[7]]); return n;
  }
  ring(n, r, y, { z = 0, x = 0, b = 1, squash = 1 } = {}) { return this.path(Array.from({ length: n }, (_, i) => [x + Math.sin(i / n * TAU) * r, y, z + Math.cos(i / n * TAU) * r * squash]), true, b); }
  // rings one over the other, joined
  turned(n, P, o = {}) { let was = null; for (const [r, y, z] of P) { const q = this.ring(n, r, y, { ...o, z: z ?? o.z ?? 0 }); if (was) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.e(was[i], q[i], (o.b ?? 1) * 0.6); this.F.push([was[i], was[j], q[j], q[i]]); } was = q; } return was; }
  // the same thing twice, a step apart in w, and faint lines between
  doubled(k = 0.17) { const n = this.V.length, E = this.E.slice(), F = this.F.slice(); for (const p of this.V) p[3] = -k; for (let i = 0; i < n; i++) { const p = this.V[i]; this.v(p[0], p[1], p[2], k); this.e(i, i + n, 0.22); } for (const [i, j, b] of E) this.e(i + n, j + n, b * 0.55); for (const f of F) this.F.push(f.map((i) => i + n)); return this; }
}
const near = (S, d, b = 1) => { const n = S.V.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = S.V[i], c = S.V[j], q = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2], a[3] - c[3]); if (Math.abs(q - d) < 0.02) S.e(i, j, b); } return S; };

const OCT = [[0.15, 0], [0.28, 0.15], [0.28, 0.85], [0.15, 1], [-0.15, 1], [-0.28, 0.85], [-0.28, 0.15], [-0.15, 0]];      // the outline of an airlock
const BUILD = {
  // ---- free in the air
  room(S) { for (let i = 0; i < 16; i++) S.v(...[0, 1, 2, 3].map((k) => ((i >> k) & 1 ? 0.5 : -0.5))); near(S, 1); for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) for (let i = 0; i < 16; i++) if (!((i >> a) & 1) && !((i >> b) & 1)) S.F.push([i, i | 1 << a, i | 1 << a | 1 << b, i | 1 << b]); },
  tent(S) { const q = 1 / Math.sqrt(5); for (const [x, y, z] of [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]) S.v(x * 0.559, y * 0.559, z * 0.559, -q * 0.56); S.v(0, 0, 0, 1); for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { S.e(i, j); for (let k = j + 1; k < 5; k++) S.F.push([i, j, k, k]); } },
  star(S) { for (let k = 0; k < 4; k++) for (const s of [-1, 1]) S.v(...[0, 1, 2, 3].map((i) => (i === k ? s : 0))); near(S, Math.SQRT2); for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) for (let c = b + 1; c < 8; c++) if (a >> 1 !== b >> 1 && b >> 1 !== c >> 1 && a >> 1 !== c >> 1) S.F.push([a, b, c, c]); },
  odd(S) { for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) for (const s of [-1, 1]) for (const t of [-1, 1]) S.v(...[0, 1, 2, 3].map((i) => (i === a ? s : i === b ? t : 0) * Math.SQRT1_2)); near(S, 1, 0.8); },
  wheel(S, r, h) { const p = Math.max(3, h), q = r.int(3, 6), id = (i, j) => (i % p) * q + (j % q); for (let i = 0; i < p; i++) for (let j = 0; j < q; j++) S.v(Math.cos(i / p * TAU) * 0.72, Math.cos(j / q * TAU) * 0.69, Math.sin(i / p * TAU) * 0.72, Math.sin(j / q * TAU) * 0.69); for (let i = 0; i < p; i++) for (let j = 0; j < q; j++) { S.e(id(i, j), id(i + 1, j)).e(id(i, j), id(i, j + 1), 0.7); S.F.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]); } },
  // circles that all go through one another and never touch
  rings(S, r, h) { const n = Math.max(5, Math.min(13, h)), m = 44; for (const [lat, k, b] of [[r.range(0.55, 0.8), n, 1], [1.2, 3, 0.45]]) for (let i = 0; i < k; i++) S.path(Array.from({ length: m }, (_, j) => { const t = j / m * TAU, a = i / k * TAU + t; return [Math.cos(lat) * Math.cos(a), Math.cos(lat) * Math.sin(a), Math.sin(lat) * Math.cos(t), Math.sin(lat) * Math.sin(t)]; }), true, b); },
  rope(S, r, h) { const p = r.int(2, 3), q = [3, 5, 7, 9, 11].find((x) => x >= Math.min(h, 11) && x % p) || 5, m = 40 * p, R = 0.74; for (const d of [0, 0.26]) S.path(Array.from({ length: m }, (_, j) => { const t = j / m * TAU; return [R * Math.cos(p * t), R * Math.sin(p * t), Math.sqrt(1 - R * R) * Math.cos(q * t + d), Math.sqrt(1 - R * R) * Math.sin(q * t + d)]; }), true, d ? 0.5 : 1); const n = m; for (let j = 0; j < n; j += 2) S.e(j, j + n, 0.4); },
  // ---- standing on the ground. +z is the way they face
  // an airlock: eight-sided, its lid swung out on a hinge
  hatch(S, r) { const O = OCT, f = S.path(O.map(([x, y]) => [x, y, 0.035]), true), k = S.path(O.map(([x, y]) => [x, y, -0.035]), true, 0.6), q = S.path(O.map(([x, y]) => [x * 0.84, 0.5 + (y - 0.5) * 0.92, 0.035]), true, 0.7); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; S.e(f[i], k[i], 0.4); S.F.push([f[i], f[j], k[j], k[i]], [f[i], f[j], q[j], q[i]]); }
    const a = r.range(0.7, 1.3), c = Math.cos(a), s = Math.sin(a), P = (x, y, z = 0) => [-0.24 + c * (x + 0.24) - s * z, y, 0.05 + s * (x + 0.24) + c * z], l = S.path(O.map(([x, y]) => P(x * 0.84, 0.5 + (y - 0.5) * 0.92)), true); S.F.push([l[0], l[1], l[2], l[3]], [l[0], l[3], l[4], l[7]], [l[4], l[5], l[6], l[7]]); S.path(Array.from({ length: 8 }, (_, i) => P(Math.sin(i / 8 * TAU) * 0.075, 0.5 + Math.cos(i / 8 * TAU) * 0.075, 0.03)), true, 1.3); for (const y of [0.24, 0.76]) S.path([P(-0.17, y), P(0.17, y)], false, 0.5); },
  // a lattice mast, thin at the top, with crossbars to listen with
  mast(S, r) { const n = r.int(6, 8), w = (y) => 0.115 * (1 - y * 0.82), at = (i, y) => [Math.sin((i / 3 + 0.5) * TAU) * w(y), y, Math.cos((i / 3 + 0.5) * TAU) * w(y)]; for (let i = 0; i < 3; i++) S.path([at(i, 0), at(i, 0.84)]); for (let k = 0; k <= n; k++) { const y = 0.84 * k / n, y2 = 0.84 * (k + 1) / n; S.path([at(0, y), at(1, y), at(2, y)], true, 0.5); if (k < n) for (let i = 0; i < 3; i++) S.path([at(i, y), at((i + 1) % 3, y2)], false, 0.35); } S.path([[0, 0.84, 0], [0, 1, 0]], false, 1.4); for (const [y, l] of [[0.87, 0.11], [0.915, 0.08], [0.96, 0.05]]) S.path([[-l, y, 0], [l, y, 0]], false, 1.2); S.turned(6, [[0.012, 0.985], [0.022, 1], [0.004, 1.015]], { b: 2.4 }); },
  // the seat of somebody who flew: leaned back, on one foot
  couch(S) { const w = 0.2, L = [[0.44, 0.13], [0.24, 0.44], [-0.1, 0.36], [-0.34, 0.8], [-0.37, 0.99]], q = [-1, 1].map((s) => S.path(L.map(([z, y]) => [s * w, y, z]))), u = [-1, 1].map((s) => S.path(L.map(([z, y], i) => [s * w * 0.92, y - 0.055, z - (i > 2 ? 0.055 : 0)]), false, 0.4)); for (let i = 0; i < 5; i++) { S.e(q[0][i], q[1][i], i === 0 || i === 4 ? 1 : 0.4); if (i < 4) { S.F.push([q[0][i], q[1][i], q[1][i + 1], q[0][i + 1]], [u[0][i], u[1][i], u[1][i + 1], u[0][i + 1]]); } }
    for (const s of [-1, 1]) { S.path([[s * 0.24, 0.5, -0.17], [s * 0.26, 0.52, 0.16], [s * 0.24, 0.4, 0.17]]); S.path([[s * 0.2, 0.99, -0.37], [s * 0.23, 0.96, -0.25], [s * 0.2, 0.8, -0.34]], false, 0.8); } S.turned(8, [[0.17, 0], [0.15, 0.03], [0.045, 0.06], [0.045, 0.34]], { b: 0.7 }); },
  // two wings of glass panels on a pole, turned toward a sun that is not there
  panel(S) { S.path([[0, 0, 0], [0, 0.72, 0]], false, 1.2); S.turned(6, [[0.09, 0], [0.03, 0.04]], { b: 0.7 }); S.path([[-0.48, 0.72, 0], [0.48, 0.72, 0]]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x0 = s * (0.07 + i * 0.14), x1 = s * (0.195 + i * 0.14), n = S.path([[x0, 0.5, 0.13], [x1, 0.5, 0.13], [x1, 0.94, -0.13], [x0, 0.94, -0.13]], true, 0.95); S.F.push(n); S.path([[x0, 0.72, 0], [x1, 0.72, 0]], false, 0.5); S.path([[(x0 + x1) / 2, 0.5, 0.13], [(x0 + x1) / 2, 0.94, -0.13]], false, 0.4); } },
  // a round window out of a hull, bolts and all
  port(S) { const n = 12, R = (r, z, b) => S.path(Array.from({ length: n }, (_, i) => [Math.sin((i + 0.5) / n * TAU) * r, 0.67 + Math.cos((i + 0.5) / n * TAU) * r, z]), true, b), a = R(0.31, 0.03, 1), c = R(0.25, 0.045, 0.9), d = R(0.31, -0.03, 0.4); for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.F.push([a[i], a[j], c[j], c[i]], [a[i], a[j], d[j], d[i]]); if (i % 2) { const x = Math.sin((i + 0.5) / n * TAU) * 0.28, y = 0.67 + Math.cos((i + 0.5) / n * TAU) * 0.28; S.path([[x - 0.012, y, 0.05], [x + 0.012, y, 0.05]], false, 1.4); } } S.path([[-0.24, 0.6, 0.02], [0.24, 0.6, 0.02]], false, 0.4); },
  // three legs and a light: somebody marked this place
  beacon(S) { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; S.path([[Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15], [Math.sin(a) * 0.03, 0.3, Math.cos(a) * 0.03]]); S.path([[Math.sin(a) * 0.09, 0.15, Math.cos(a) * 0.09], [0, 0.22, 0]], false, 0.5); } S.turned(6, [[0.035, 0.28], [0.022, 0.8], [0.06, 0.82], [0.06, 0.84]], { b: 0.8 }); S.turned(4, [[0.004, 0.85], [0.055, 0.915], [0.004, 0.98]], { b: 2.6 }); S.ring(8, 0.085, 0.915, { b: 0.7 }); },
  // what one sleeps in on the long way, upright, its lid open
  pod(S) { const n = 10; S.turned(n, [[0.11, 0], [0.13, 0.05], [0.08, 0.09]], { b: 0.8 }); S.turned(n, [[0.06, 0.09], [0.19, 0.17], [0.22, 0.34], [0.22, 0.74], [0.17, 0.9], [0.05, 0.97]], { b: 0.8, squash: 0.8 }); const lid = (o, k, z) => S.path([[-0.12, 0.24], [0.12, 0.24], [0.16, 0.42], [0.16, 0.72], [0.1, 0.86], [-0.1, 0.86], [-0.16, 0.72], [-0.16, 0.42]].map(([x, y]) => [o + (x - 0.16) * k, y, z + (x - 0.16) * (k < 0.9 ? -0.9 : 0)]), true, 1.3); lid(0.16, 1, 0.19); const l = lid(0.2, 0.45, 0.2); S.F.push([l[0], l[1], l[2], l[7]], [l[7], l[2], l[3], l[6]], [l[6], l[3], l[4], l[5]]); S.path([[-0.05, 0.5, 0.2], [0.05, 0.5, 0.2]], false, 0.6); },
  // a black slab with a dial in the top of it
  dial(S, r) { S.box(-0.14, 0, -0.05, 0.14, 1, 0.07, 0.9); S.path([[-0.11, 0.06, 0.071], [-0.11, 0.6, 0.071]], false, 0.5); for (let i = 0; i < 7; i++) S.path([[-0.09, 0.1 + i * 0.075, 0.071], [-0.09 + r.range(0.03, 0.17), 0.1 + i * 0.075, 0.071]], false, 0.5); const c = 0.81; S.path(Array.from({ length: 16 }, (_, i) => [Math.sin(i / 16 * TAU) * 0.115, c + Math.cos(i / 16 * TAU) * 0.115, 0.085]), true, 1.2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.path([[Math.sin(a) * 0.115, c + Math.cos(a) * 0.115, 0.085], [Math.sin(a) * 0.1, c + Math.cos(a) * 0.1, 0.085]], false, 0.8); } const h = r.pick([0.5, 1.7, 3.3, 4.4]); S.path([[0, c, 0.086], [Math.sin(h) * 0.08, c + Math.cos(h) * 0.08, 0.086]], false, 1.6); S.path([[0, c, 0.086], [Math.sin(h * 5.1) * 0.05, c + Math.cos(h * 5.1) * 0.05, 0.086]], false, 1.6); },
  // a small machine sent to look, down on its four feet
  probe(S) { const n = 8; S.turned(n, [[0.12, 0.3], [0.25, 0.36], [0.27, 0.52], [0.2, 0.62], [0.07, 0.68]]); for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, x = Math.sin(a), z = Math.cos(a); S.path([[x * 0.2, 0.36, z * 0.2], [x * 0.4, 0.2, z * 0.4], [x * 0.46, 0.02, z * 0.46]]); S.path([[x * 0.12, 0.3, z * 0.12], [x * 0.4, 0.2, z * 0.4]], false, 0.5); const p = S.path([[-0.06, 0], [0, 0.06], [0.06, 0], [0, -0.06]].map(([u, v]) => [x * 0.46 + u, 0.015, z * 0.46 + v]), true, 0.7); S.F.push(p); } S.path([[0, 0.68, 0], [0.02, 1, -0.03]], false, 1.2); S.path(Array.from({ length: 8 }, (_, i) => [Math.sin(i / 8 * TAU) * 0.06, 0.47 + Math.cos(i / 8 * TAU) * 0.06, 0.265]), true, 1.7); S.path([[-0.27, 0.56, 0], [-0.46, 0.76, 0.05]], false, 0.7); S.path([[0.27, 0.56, 0], [0.46, 0.76, 0.05]], false, 0.7); },
  // an ear for the sky
  dish(S) { const n = 12, t = 0.62, c = Math.cos(t), s = Math.sin(t), P = (a, r, h) => { const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, 0.55 + h * c - z * s, h * s + z * c]; }; let was = null; for (const [r, h] of [[0.03, 0], [0.17, 0.035], [0.31, 0.12], [0.41, 0.22]]) { const q = S.path(Array.from({ length: n }, (_, i) => P(i / n * TAU, r, h)), true, r > 0.4 ? 1.1 : 0.45); if (was) for (let i = 0; i < n; i++) { const j = (i + 1) % n; S.e(was[i], q[i], i % 2 ? 0.25 : 0.55); S.F.push([was[i], was[j], q[j], q[i]]); } was = q; } const f = S.v(...P(0, 0, 0.42)); for (let i = 0; i < 3; i++) S.e(was[i * 4], f, 0.7); S.path([P(0, 0, 0.42), P(0, 0, 0.35)], false, 2.2); S.turned(8, [[0.15, 0], [0.13, 0.03], [0.04, 0.08], [0.035, 0.5]], { b: 0.8 }); S.path([[-0.06, 0.4, 0], [0, 0.56, 0], [0.06, 0.4, 0]], false, 0.8); },
  // a ring on its edge, and one inside it that does not touch
  coil(S) { const R = (n, r, z, b) => S.path(Array.from({ length: n }, (_, i) => [Math.sin(i / n * TAU) * r, 0.53 + Math.cos(i / n * TAU) * r, z]), true, b), n = 18, a = R(n, 0.47, 0.05, 1), b = R(n, 0.47, -0.05, 0.6), c = R(n, 0.39, 0.03, 0.9), d = R(n, 0.39, -0.03, 0.5); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (i % 3 === 0) S.e(a[i], b[i], 0.7).e(a[i], c[i], 0.9); S.F.push([a[i], a[j], b[j], b[i]], [a[i], a[j], c[j], c[i]], [c[i], c[j], d[j], d[i]]); } R(12, 0.27, 0, 1.5); S.box(-0.2, 0, -0.1, 0.2, 0.09, 0.1, 0.8); },
  // something with wings that was never alive
  glider(S) { const nose = S.v(0, 0.56, 0.5), top = S.v(0, 0.63, 0.02), low = S.v(0, 0.51, 0), tail = S.v(0, 0.57, -0.34); S.e(nose, top).e(top, tail, 0.8).e(nose, low, 0.6).e(low, tail, 0.5); for (const s of [-1, 1]) { const a = S.v(s * 0.16, 0.565, 0.1), tip = S.v(s * 0.96, 0.6, -0.36), in_ = S.v(s * 0.2, 0.56, -0.26), up = S.v(s * 0.94, 0.72, -0.46), fin = S.v(s * 0.17, 0.74, -0.42); S.e(nose, a).e(a, tip).e(tip, in_).e(in_, tail, 0.8).e(tip, up, 1.2).e(a, in_, 0.4).e(in_, fin, 0.8).e(fin, tail, 0.8); S.F.push([nose, a, in_, top], [a, tip, in_, in_], [top, in_, tail, tail], [nose, a, in_, low], [low, in_, tail, tail], [in_, fin, tail, tail]); S.path([[s * 0.06, 0.58, -0.32], [s * 0.1, 0.58, -0.32]], false, 2.4); } },
  // somebody in a suit. Its nought is the seat; the ground is half a meter under it
  sitter(S) {
    const n = 9; S.turned(n, [[0.22, 0.0, 0.02], [0.2, 0.18, 0.0], [0.23, 0.42, 0.01], [0.18, 0.52, 0.02], [0.12, 0.55, 0.03]], { squash: 0.75, b: 0.8 }); S.turned(n, [[0.12, 0.555, 0.04], [0.165, 0.63, 0.04], [0.175, 0.73, 0.04], [0.14, 0.84, 0.03], [0.03, 0.895, 0.03]], { b: 0.7 });
    S.path([[-0.11, 0.66], [0.11, 0.66], [0.135, 0.73], [0.1, 0.81], [-0.1, 0.81], [-0.135, 0.73]].map(([x, y]) => [x, y, 0.2 - Math.abs(x) * 0.45]), true, 1.5); S.box(-0.14, 0.12, -0.3, 0.14, 0.52, -0.17, 0.7);
    for (const s of [-1, 1]) { S.path([[s * 0.1, 0.07, 0.1], [s * 0.1, 0.07, 0.45], [s * 0.1, -0.42, 0.47], [s * 0.1, -0.45, 0.6]]); S.path([[s * 0.15, 0.0, 0.08], [s * 0.17, 0.0, 0.42], [s * 0.15, -0.42, 0.42], [s * 0.15, -0.46, 0.58]], false, 0.6); S.path([[s * 0.22, 0.44, 0.02], [s * 0.27, 0.2, 0.1], [s * 0.12, 0.1, 0.36]]); S.path([[s * 0.1, 0.5, 0.17], [s * 0.19, 0.3, 0.1], [s * 0.15, 0.2, -0.17]], false, 0.6); }
  },
};
const FREE = ['room', 'tent', 'star', 'odd', 'wheel', 'rings', 'rope'], STAND = Object.keys(BUILD).filter((k) => !FREE.includes(k) && k !== 'sitter');
export const FORMS = { free: FREE, stand: STAND, all: [...FREE, ...STAND, 'sitter'] };
// what older saves call them
const WAS = { door: 'hatch', stairs: 'mast', chair: 'couch', ladder: 'panel', window: 'port', lamp: 'beacon', cage: 'pod', clock: 'dial', cup: 'probe', umbrella: 'dish', bell: 'coil', bird: 'glider' };
export const formNow = (form) => WAS[form] || form;
const memo = new Map();
export function shapeOf(form, seed, tone = 0) {
  form = formNow(form); const key = `${form}|${seed}|${tone}`; let S = memo.get(key); if (S) return S; S = new Shape(); const free = FREE.includes(form); (BUILD[form] || BUILD.room)(S, new Rng(seed, 'shape'), HARMONIC[tone]); if (!free) S.doubled(form === 'sitter' ? 0.12 : 0.16); S.free = free; if (memo.size > 80) memo.clear(); memo.set(key, S); return S;
}
// the turn: a slow roll through w, each at its own pace; what stands only leans out of the world and back
export function turning(form, seed, t, M = new Float32Array(16)) {
  const free = FREE.includes(form), u = unit(hash2(seed, 1)), v = unit(hash2(seed, 2)), a = free ? t * (0.16 + 0.16 * u) : 0.42 * Math.sin(t * (0.3 + 0.2 * u) + v * 6), b = free ? t * (0.11 + 0.12 * v) + 1 : 0.3 * Math.sin(t * 0.23 + u * 6), c = free ? t * (0.05 + 0.1 * u) : 0;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  // x with w by a, then z with w by b, then x with z by c. Rows of the turn are r[to][from]
  const X = [ca, 0, 0, -sa], W1 = [sa, 0, 0, ca], Z = [0, 0, cb, 0], W = [0, 0, sb, 0]; for (let i = 0; i < 4; i++) { Z[i] -= sb * W1[i]; W[i] += cb * W1[i]; }
  for (let i = 0; i < 4; i++) { M[i * 4] = cc * X[i] + sc * Z[i]; M[i * 4 + 1] = i === 1 ? 1 : 0; M[i * 4 + 2] = cc * Z[i] - sc * X[i]; M[i * 4 + 3] = W[i]; } return M;
}
export function flat(p, M, o = [0, 0, 0]) { let w = 0; for (let k = 0; k < 4; k++) w += M[k * 4 + 3] * p[k]; const s = FAR4 / (FAR4 - w); for (let i = 0; i < 3; i++) { let q = 0; for (let k = 0; k < 4; k++) q += M[k * 4 + i] * p[k]; o[i] = q * s; } return o; }

// ---------------------------------------------------------------- what they are called: what one sees
const SAID = { room: 'Room', tent: 'Pyramid', star: 'Star', odd: 'Crystal', wheel: 'Wheel', rings: 'Rings', rope: 'Rope', hatch: 'Door', mast: 'Antenna', couch: 'Pilot Seat', panel: 'Solar Panel', port: 'Window', beacon: 'Lamp', pod: 'Sleeping Pod', dial: 'Clock', probe: 'Robot', dish: 'Dish', coil: 'Ring', glider: 'Glider', sitter: 'Pilot' };
export const nameOfEcho = (form) => `Strange ${SAID[formNow(form)] || SAID.room}`;
