// Land that hangs in the air, on about one world in twelve (universe/idea.js aloft): one body, made of the shape family of the world, many times over the plains, always in
// the same places, larger and smaller by the world's own rhythm. It hangs still, higher than anything grows, and nobody can stand on it. One draw call, one geometry.
//   const a = new Aloft({ stage, world, terra }); a.update(eye); a.dispose()      bodyOf(world) -> its geometry (radius about 1)
//   a.gap(pos, out) -> metres from there to the nearest of it, below 0 inside (out: which way leads off it)      a.push(pos, r): moves pos off it, for the ship
//   a.way: [{ pos, r }] to fly round      a.throw(pipe): its shadow on the land (moments/shade.js)
import * as THREE from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { lit } from '../gfx/materials.js';
import { Rng, hash4, hash2, unit } from '../core/hash.js';
import { beatOf } from '../universe/idea.js';
import { mix } from '../core/color.js';
import { dirOf, faceOf } from './cube.js';
import { Shade } from '../moments/shade.js';

export function bodyOf(world) {
  const I = world.idea, P = I.aloft, p = world.pal, r = new Rng(world.seed, 'aloft'), b = new Mesher(), n = r.int(5, 9), rock = p.rock, top = mix(p.g1, p.f0, 0.3), deep = mix(p.rock, p.g0, 0.4), wob = (a) => 1 + 0.22 * Math.sin(a * 2 + P.turn) + 0.12 * Math.sin(a * 5 + P.turn * 3), ring = (R, y, s = 0) => Array.from({ length: n }, (_, i) => { const a = (i + s) / n * 6.28318, k = R * wob(a) * r.range(0.93, 1.07); return [Math.cos(a) * k, y + r.gauss() * 0.02, Math.sin(a) * k]; });
  const skin = (A, B, c, m) => { b.paint(c, m); for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.tri(A[i], B[j], B[i]); b.tri(A[i], A[j], B[j]); } }, lid = (A, y, c, up, m) => { b.paint(c, m); for (let i = 0; i < n; i++) { const j = (i + 1) % n, o = [0, y, 0]; up ? b.tri(o, A[j], A[i]) : b.tri(o, A[i], A[j]); } }, lamp = P.glow ? { glow: 0.9 } : {};
  const stack = (L, c0, y0, c1, y1) => { const S = L.map(([R, y], i) => ring(R, y, P.twist * i)); lid(S[0], y0, c0, true); for (let i = 1; i < S.length; i++) skin(S[i - 1], S[i], L[i][2] || rock, L[i][3]); lid(S[S.length - 1], y1, c1, false); };
  switch (I.family) {
    case 'plate': for (let i = 0; i < P.parts; i++) { const y = -i * 0.3, R = 1 - i * 0.22; stack([[R, y], [R * 0.98, y - 0.07], [R * 0.6, y - 0.17, deep]], i ? rock : top, y + 0.01, deep, y - 0.2); } break;      // slabs, one under another
    case 'orb': stack([[0.42, 0.86], [0.84, 0.45], [1, 0], [0.8, -0.5, deep, lamp], [0.4, -0.88, deep]], top, 0.98, deep, -1); break;
    case 'spire': stack([[0.5, 0.16], [0.42, 0.05], [0.24, -0.7], [0.1, -1.5, deep]], top, 0.24, P.glow ? p.accent : deep, -2.1); break;                                  // an upturned mountain
    case 'shard': stack([[0.18, 1.0], [0.46, 0.25], [0.34, -0.4, deep, lamp], [0.1, -1.3, deep]], rock, 1.5, deep, -1.8); break;
    case 'blade': b.push().scale(1, 1, 0.16); stack([[0.5, 1.2], [0.62, 0.3], [0.4, -0.8, deep], [0.16, -1.5, deep]], rock, 1.6, deep, -1.9); b.pop(); break;
    case 'column': for (let i = 0; i < P.parts + 3; i++) { const a = i * 2.4, k = 0.34 * Math.sqrt(i), h = beatOf(I.beat, i); b.push().translate(Math.cos(a) * k, 0.15 * h, Math.sin(a) * k); stack([[0.2, 0], [0.2, -0.5 - 1.5 * h, i % 2 ? rock : deep]], top, 0.01, P.glow ? p.accent : deep, -0.52 - 1.5 * h); b.pop(); } break;
    default: {      // coil and lace: a hoop, whole or open, flat, on edge or aslant
      const N = 22, m = I.family === 'lace' ? 3 : 1, on = r.range(0.62, 1), th = r.range(0.07, 0.15); for (let q = 0; q < m; q++) { b.push().rotateX(P.lean + q * 1.05).rotateY(q * 0.8).scale(1 - q * 0.24); const at = (i) => { const a = i / N * 6.28318 * on, w = th * (0.7 + 0.5 * beatOf(I.beat, i)), c = Math.cos(a), s = Math.sin(a); return [[c * (1 - w), w * 0.7, s * (1 - w)], [c * (1 + w), w * 0.7, s * (1 + w)], [c * (1 + w), -w * 0.7, s * (1 + w)], [c * (1 - w), -w * 0.7, s * (1 - w)]]; };
        for (let i = 0; i < N; i++) { const A = at(i), B = at(i + 1); for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; b.paint(k === 0 ? top : k === 3 && P.glow ? p.accent : rock, k === 3 ? lamp : {}); b.tri(A[k], B[l], A[l]); b.tri(A[k], B[k], B[l]); } } for (const [A, f] of [[at(0), 1], [at(N), 0]]) { b.paint(deep); const o = f ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; b.tri(A[o[0]], A[o[1]], A[o[2]]); b.tri(A[o[3]], A[o[4]], A[o[5]]); } b.pop(); }
    }
  }
  return b.build({ crease: 20 });
}

// How far a point is from the body, on a grid over the box it fills, below 0 inside it: worked out once, a slice in each frame. A hoop is open in the middle here too
const G3 = 15;
export function hullOf(g) {
  const P = g.attributes.position.array, I = g.index?.array, n = I ? I.length : P.length / 3, T = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], p = [0, 0, 0]; for (let i = 0; i < n; i += 3) { const t = []; for (let k = 0; k < 3; k++) { const v = (I ? I[i + k] : i + k) * 3; for (let c = 0; c < 3; c++) { t.push(P[v + c]); lo[c] = Math.min(lo[c], P[v + c]); hi[c] = Math.max(hi[c], P[v + c]); } } T.push(t); }
  for (let c = 0; c < 3; c++) { const m = 0.2 + (hi[c] - lo[c]) * 0.05; lo[c] -= m; hi[c] += m; } const st = lo.map((v, c) => (hi[c] - v) / (G3 - 1)), D = new Float32Array(G3 * G3 * G3);
  const near = (t) => {
    const ax = t[3] - t[0], ay = t[4] - t[1], az = t[5] - t[2], bx = t[6] - t[0], by = t[7] - t[1], bz = t[8] - t[2], x = p[0] - t[0], y = p[1] - t[1], z = p[2] - t[2], a = ax * ax + ay * ay + az * az, b = ax * bx + ay * by + az * bz, c = bx * bx + by * by + bz * bz, d = ax * x + ay * y + az * z, e = bx * x + by * y + bz * z, q = a * c - b * b || 1e-12;
    const off = (u, v) => (x - ax * u - bx * v) ** 2 + (y - ay * u - by * v) ** 2 + (z - az * u - bz * v) ** 2, u = (c * d - b * e) / q, v = (a * e - b * d) / q, one = (w) => Math.min(1, Math.max(0, w || 0)); if (u >= 0 && v >= 0 && u + v <= 1) return off(u, v); const s = one((e - d + a - b) / (a + c - 2 * b)); return Math.min(off(one(d / a), 0), off(0, one(e / c)), off(1 - s, s));
  };
  // a line straight up from the point: how much more often it goes out through the skin than in. Not at all: the point is outside
  const wind = (t) => { const x = p[0] + 1.3e-4, z = p[2] + 2.1e-4, e = (a, b) => (t[b] - t[a]) * (z - t[a + 2]) - (t[b + 2] - t[a + 2]) * (x - t[a]), q = e(0, 3), r = e(3, 6), s = e(6, 0), A = q + r + s; if (!A || ((q < 0 || r < 0 || s < 0) && (q > 0 || r > 0 || s > 0))) return 0; return (t[1] * r + t[4] * s + t[7] * q) / A > p[1] ? (A > 0 ? 1 : -1) : 0; };
  let ii = 0; const step = () => { if (ii >= G3) return true; const i = ii++; let o = i * G3 * G3; for (let j = 0; j < G3; j++) for (let k = 0; k < G3; k++, o++) { p[0] = lo[0] + st[0] * i; p[1] = lo[1] + st[1] * j; p[2] = lo[2] + st[2] * k; let d = 1e9, w = 0; for (const t of T) { d = Math.min(d, near(t)); w += wind(t); } D[o] = w ? -Math.sqrt(d) : Math.sqrt(d); } return ii >= G3; };
  const c = [0, 0, 0], f = [0, 0, 0], at = (x, y, z) => { let out = 0; for (let k = 0; k < 3; k++) { const v = ((k ? k > 1 ? z : y : x) - lo[k]) / st[k], w = Math.min(G3 - 1.001, Math.max(0, v)); out += ((v - w) * st[k]) ** 2; c[k] = Math.floor(w); f[k] = w - c[k]; } let s = 0; for (let m = 0; m < 8; m++) { const i = m & 1, j = m >> 1 & 1, k = m >> 2; s += D[((c[0] + i) * G3 + c[1] + j) * G3 + c[2] + k] * (i ? f[0] : 1 - f[0]) * (j ? f[1] : 1 - f[1]) * (k ? f[2] : 1 - f[2]); } return s + Math.sqrt(out); }; at.step = step; return at;      // step: one slice of the grid; true when all is there
}

const MOST = 96;
export class Aloft {
  constructor({ stage, world, terra }) {
    this.stage = stage; this.world = world; this.terra = terra; const P = this.P = world.idea.aloft; this.n = Math.max(4, Math.round(world.radius * Math.PI / 2 / P.apart)); this.at = [0, 0, 0]; this.was = null; this.d = [0, 0, 0]; this.F = [0, 0, 0]; this.way = []; this.all = []; this.o = [0, 0, 0]; this.reach = P.apart * 4.6 + P.size * 2;
    const g = bodyOf(world), G = this.G = new THREE.InstancedBufferGeometry(); G.index = g.index; for (const k in g.attributes) G.setAttribute(k, g.attributes[k]); this.pos = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.vari = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); G.setAttribute('iPos', this.pos); G.setAttribute('iVar', this.vari); G.instanceCount = 0;
    this.m = new THREE.Mesh(G, lit({ instanced: true, doubleSide: true })); this.m.frustumCulled = false; stage.add(this.m, this.at, true);
  }
  // asked every frame, but it only counts anew when the eye has gone a third of the way to the next one
  update(e) {
    const P = this.P, R = this.world.radius, l = Math.hypot(e[0], e[1], e[2]), far = l - R > 30000; this.m.visible = !far; if (far || (this.was && Math.hypot(e[0] - this.was[0], e[1] - this.was[1], e[2] - this.was[2]) < P.apart * 0.33)) return;
    this.was = [e[0], e[1], e[2]]; const F = faceOf([e[0] / l, e[1] / l, e[2] / l], this.F), f = F[0], ui = Math.floor((F[1] + 1) / 2 * this.n), vi = Math.floor((F[2] + 1) / 2 * this.n), n = this.n, d = this.d, A = this.pos.array, V = this.vari.array, T = this.terra, reach = P.apart * 4.6; for (let k = 0; k < 3; k++) this.at[k] = this.was[k]; this.way.length = 0; let c = 0, by = 1e9;
    for (let k = 0; k < 81 && c < MOST; k++) {      // the squares about the eye, on its own side of the cube the globe is made from
      const i = ui + (k % 9) - 4, j = vi + Math.floor(k / 9) - 4; if (i < 0 || j < 0 || i >= n || j >= n) continue; const h = hash4(this.world.seed, f, i, j), a = unit(h); if (a > P.share) continue;
      dirOf(f, (i + 0.5 + (unit(hash2(h, 1)) - 0.5) * P.loose) / n * 2 - 1, (j + 0.5 + (unit(hash2(h, 2)) - 0.5) * P.loose) / n * 2 - 1, d); const s = P.size * (0.35 + 0.65 * beatOf(this.world.idea.beat, h % 97)), y = R + Math.max(T.alt(d), T.sea ?? -1e9) + P.high * (0.8 + 0.9 * unit(hash2(h, 3))) + s * 1.6, x = d[0] * y - e[0], q = d[1] * y - e[1], z = d[2] * y - e[2]; if (Math.hypot(x, q, z) > reach) continue;
      A[c * 4] = x; A[c * 4 + 1] = q; A[c * 4 + 2] = z; A[c * 4 + 3] = s; V[c * 4] = P.even ? P.turn : unit(hash2(h, 4)) * 6.2832; V[c * 4 + 1] = unit(hash2(h, 5)); V[c * 4 + 2] = P.even ? 0.5 : unit(hash2(h, 6)); V[c * 4 + 3] = 1; const w = this.all[c] ||= { pos: [0, 0, 0], r: 0, s: 0 }; w.pos[0] = d[0] * y; w.pos[1] = d[1] * y; w.pos[2] = d[2] * y; w.r = s * 1.75 + 20; w.s = s; w.i = c; this.way.push(w); const near = Math.hypot(x, q, z); if (near < by) { by = near; this.low = y - R - s * 2.2; } c++;
    }
    this.G.instanceCount = c; this.pos.needsUpdate = this.vari.needsUpdate = true;
  }
  // the shader's own placing (gfx/materials.js PLACE), backwards
  _frame(w) {
    if (w.X && w.at === w.pos[0]) return w; w.at = w.pos[0]; const V = this.vari.array, i = w.i * 4, l = Math.hypot(...w.pos), u = w.pos.map((v) => v / l), t = Math.abs(u[1]) < 0.95, k = t ? Math.hypot(u[2], u[0]) : Math.hypot(u[1], u[2]), e = t ? [u[2] / k, 0, -u[0] / k] : [0, -u[2] / k, u[1] / k], f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]], c = Math.cos(V[i]), s = Math.sin(V[i]), h = V[i + 2], g = h * 7.31, a = (h - 0.5) * 0.14, b = (g - Math.floor(g) - 0.5) * 0.14;
    w.X = e.map((v, j) => v * c + f[j] * s); w.Z = f.map((v, j) => v * c - e[j] * s); const y = u.map((v, j) => v + w.X[j] * a + w.Z[j] * b), m = Math.hypot(...y); w.U = y.map((v) => v / m); w.a = a / m; w.b = b / m; return w;
  }
  _off(w, x, y, z) { const X = w.X, Z = w.Z, U = w.U; x -= w.pos[0]; y -= w.pos[1]; z -= w.pos[2]; const h = (x * U[0] + y * U[1] + z * U[2]) / w.s; return this.hull((x * X[0] + y * X[1] + z * X[2]) / w.s - h * w.a, h, (x * Z[0] + y * Z[1] + z * Z[2]) / w.s - h * w.b) * w.s; }
  gap(p, out = null) {
    if (!this.way.length || !(this.hull ||= hullOf(this.G)).step()) return 1e9; let best = 1e9, W = null; for (const w of this.way) { const d = Math.hypot(p[0] - w.pos[0], p[1] - w.pos[1], p[2] - w.pos[2]) - w.s * 2.2; if (d > 200 || d > best) continue; this._frame(w); const g = this._off(w, p[0], p[1], p[2]); if (g < best) { best = g; W = w; } }
    if (W && out) { const e = W.s * 0.06; for (let i = 0; i < 3; i++) { const x = [p[0], p[1], p[2]]; x[i] += e; const a = this._off(W, ...x); x[i] -= 2 * e; out[i] = a - this._off(W, ...x); } const l = Math.hypot(...out) || 1; for (let i = 0; i < 3; i++) out[i] /= l; } return best;
  }
  push(p, r) { const g = this.gap(p); if (g >= r) return g; this.gap(p, this.o); for (let i = 0; i < 3; i++) p[i] += this.o[i] * (r - g); return r; }
  throw(pipe) { const S = pipe.passing ||= new Shade(this.stage), q = S.base ||= {}; this.shade = S; q.mesh = this.m; q.at = this.at; q.r = this.reach; q.low = this.low ?? 0; q.k = this.way.length ? 0.8 : 0; }
  dispose() { if (this.shade) this.shade.base = null; this.stage.remove(this.m); this.G.dispose(); this.m.material.dispose(); }
}
