// The mesh kit: every model in the game is built with this, in code. Meters, +y up, +z
// the way a thing faces. Colours are linear [r,g,b] (core/color.js).
//
// Every vertex carries: position, normal, color (rgb) and `mat` = (glow, sway, gloss, ao)
//   glow  0..1+  light of its own (1 = its colour at full, lights bloom above ~1)
//   sway  0..1   how much wind moves it (0 at the root, 1 at the tips)
//   gloss 0..1   0 chalk, .5 wet stone, 1 glass
//   ao    0..1   1 open to the sky, 0 buried. Darken creases, undersides, inner folds.
//
//   const b = new Mesher();
//   b.paint(color, { glow, sway, gloss, ao });      // current brush for what follows
//   b.push().translate(0, 1, 0).rotateY(a).scale(s); ... b.pop();      b.at(0, 1, 0) is push and translate in one: ... b.pop();
//   b.around(6, (i) => ..., a0);                    // six times round the y axis, the first turned by a0
//   b.tube(points, radii, { sides, cap }); b.lathe(profile, { sides }); b.box(w, h, d);
//   const geometry = b.build({ crease: 40 });        // smooth where flatter than 40 degrees
//
// `shade` hooks: every primitive takes opts.color as a colour or a function (u, v, p) -> colour
// and opts.mat as an object or function (u, v, p) -> partial { glow, sway, gloss, ao }.

import * as THREE from '../three.js';
import { TAU, sub, cross } from '../core/math.js';

const V = (a) => (a.isVector3 ? [a.x, a.y, a.z] : a);
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0]; };

export class Mesher {
  constructor() {
    this.pos = []; this.col = []; this.mat = []; this.bone = null; this.count = 0;
    this.m = new THREE.Matrix4(); this.stack = []; this._t = new THREE.Matrix4(); this._v = new THREE.Vector3();
    this.c = [0.5, 0.5, 0.5]; this.b = { glow: 0, sway: 0, gloss: 0, ao: 1 }; this.curBone = 0;
  }
  // ---- brush and transform
  paint(color, mat) { if (color) this.c = color; if (mat) this.b = { glow: 0, sway: 0, gloss: 0, ao: 1, ...mat }; return this; }
  setBone(i) { if (!this.bone) this.bone = new Array(this.count).fill(0); this.curBone = i; return this; }   // rigid skinning: following faces belong to bone i
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  apply(m) { this.m.multiply(m); return this; }
  translate(x, y, z) { return this.apply(this._t.makeTranslation(x, y, z)); }
  rotateX(a) { return this.apply(this._t.makeRotationX(a)); }
  rotateY(a) { return this.apply(this._t.makeRotationY(a)); }
  rotateZ(a) { return this.apply(this._t.makeRotationZ(a)); }
  scale(x, y = x, z = x) { return this.apply(this._t.makeScale(x, y, z)); }
  at(x, y = 0, z = 0) { return this.push().translate(x, y, z); }
  around(n, f, a0 = 0) { for (let i = 0; i < n; i++) { this.push().rotateY(a0 + i / n * TAU); f(i); this.pop(); } return this; }
  // aim +y along dir (unit or not), at p
  aim(p, dir) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...norm(V(dir)))); p = V(p); return this.translate(p[0], p[1], p[2]).apply(new THREE.Matrix4().makeRotationFromQuaternion(q)); }

  // ---- faces. Counter-clockwise seen from outside.
  _vert(p, c, m) {
    const v = this._v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
    this.pos.push(v.x, v.y, v.z); this.col.push(c[0], c[1], c[2]); this.mat.push(m.glow, m.sway, m.gloss, m.ao);
    if (this.bone) this.bone.push(this.curBone);
    this.count++;
  }
  // takes out what was made between two counts: [[from, to], ..]
  drop(L) { const keep = [], cut = (a, n) => { const o = []; for (const i of keep) for (let k = 0; k < n; k++) o.push(a[i * n + k]); return o; }; const off = new Uint8Array(this.count); for (const [a, b] of L) off.fill(1, a, b); for (let i = 0; i < this.count; i++) if (!off[i]) keep.push(i); this.pos = cut(this.pos, 3); this.col = cut(this.col, 3); this.mat = cut(this.mat, 4); if (this.bone) this.bone = cut(this.bone, 1); this.count = keep.length; return this; }
  _c(o, u, v, p) { const c = o && o.color; return c ? (typeof c === 'function' ? c(u, v, p) || this.c : c) : this.c; }
  _m(o, u, v, p) { const m = o && o.mat; if (!m) return this.b; const x = typeof m === 'function' ? m(u, v, p) : m; return x ? { ...this.b, ...x } : this.b; }
  tri(a, b, c, o) {
    a = V(a); b = V(b); c = V(c);
    this._vert(a, this._c(o, 0, 0, a), this._m(o, 0, 0, a)); this._vert(b, this._c(o, 1, 0, b), this._m(o, 1, 0, b)); this._vert(c, this._c(o, 1, 1, c), this._m(o, 1, 1, c));
    return this;
  }
  quad(a, b, c, d, o) {
    a = V(a); b = V(b); c = V(c); d = V(d);
    const P = [a, b, c, d], U = [[0, 0], [1, 0], [1, 1], [0, 1]], C = P.map((p, i) => this._c(o, U[i][0], U[i][1], p)), M = P.map((p, i) => this._m(o, U[i][0], U[i][1], p));
    for (const i of [0, 1, 2, 0, 2, 3]) this._vert(P[i], C[i], M[i]);
    return this;
  }
  // a skin over rows of points: grid[row][col]; wrap joins the last column to the first.
  // Rows run along v, columns along u. Outward if columns turn counter-clockwise seen from the row direction's tip.
  grid(rows, { wrap = false, flip = false, ...o } = {}) {
    const R = rows.length - 1, n = rows[0].length, C = wrap ? n : n - 1;
    for (let r = 0; r < R; r++) for (let i = 0; i < C; i++) {
      const j = (i + 1) % n, a = V(rows[r][i]), b = V(rows[r][j]), c = V(rows[r + 1][j]), d = V(rows[r + 1][i]);
      const u0 = i / C, u1 = (i + 1) / C, v0 = r / R, v1 = (r + 1) / R;
      const q = [[a, u0, v0], [b, u1, v0], [c, u1, v1], [d, u0, v1]].map(([p, u, v]) => [p, this._c(o, u, v, p), this._m(o, u, v, p)]);
      const same = (x, y) => Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 1e-9;
      const T = [];
      if (!same(a, b)) T.push([0, 1, 2]);
      if (!same(c, d)) T.push([0, 2, 3]);
      for (const t of T) for (const k of (flip ? [t[0], t[2], t[1]] : t)) this._vert(...q[k]);
    }
    return this;
  }
  // profile: [[radius, y], ...] bottom to top, turned about y. warp(angle, r, y) -> [r, y] for lobes and dents
  lathe(profile, { sides = 10, warp = null, arc = Math.PI * 2, start = 0, ...o } = {}) {
    const rows = profile.map(([r, y]) => { const row = []; const n = arc >= Math.PI * 2 - 1e-6 ? sides : sides + 1; for (let i = 0; i < n; i++) { const a = start + arc * i / sides, [rr, yy] = warp ? warp(a, r, y) : [r, y]; row.push([Math.sin(a) * rr, yy, Math.cos(a) * rr]); } return row; });
    return this.grid(rows, { wrap: arc >= Math.PI * 2 - 1e-6, ...o });
  }
  // a tube along points with a radius at each (number or array); ends closed unless cap = false.
  // section: optional array of [x, z] multipliers for a non-round cross-section
  tube(points, radii, { sides = 6, cap = true, section = null, twist = 0, ...o } = {}) {
    const P = points.map(V), n = P.length, R = (i) => (typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)]);
    const T = P.map((p, i) => norm(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])));
    let U = norm(cross(Math.abs(T[0][1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], T[0]));
    const S = section || Array.from({ length: sides }, (_, i) => [Math.sin(i / sides * Math.PI * 2), Math.cos(i / sides * Math.PI * 2)]);
    const rows = P.map((p, i) => {
      if (i) { const d = U[0] * T[i][0] + U[1] * T[i][1] + U[2] * T[i][2]; U = norm([U[0] - T[i][0] * d, U[1] - T[i][1] * d, U[2] - T[i][2] * d]); }
      let A = U, B = cross(T[i], U); const r = R(i), tw = twist * i / (n - 1 || 1);
      if (tw) { const c = Math.cos(tw), s = Math.sin(tw), A2 = A.map((v, k) => v * c + B[k] * s); B = B.map((v, k) => v * c - A[k] * s); A = A2; }
      return S.map(([x, z]) => [p[0] + (A[0] * x + B[0] * z) * r, p[1] + (A[1] * x + B[1] * z) * r, p[2] + (A[2] * x + B[2] * z) * r]);
    });
    // our S turns clockwise about T, so flip to face outward; a section given the other way round is not flipped, or it would show its inside
    let turn = 0; for (let i = 0; i < S.length; i++) { const a = S[i], b = S[(i + 1) % S.length]; turn += a[0] * b[1] - b[0] * a[1]; } const flip = turn <= 0;
    this.grid(rows, { wrap: true, flip, ...o });
    if (cap) { this._fan(rows[0], P[0], flip, 0, o); this._fan(rows[n - 1], P[n - 1], !flip, 1, o); }
    return this;
  }
  _fan(ring, c, flip, v, o) {
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; for (const p of flip ? [c, a, b] : [c, b, a]) this._vert(p, this._c(o, 0.5, v, p), this._m(o, 0.5, v, p)); }
  }
  // boxes centred on x and z, standing on y = 0 unless centre is set. bevel: cut corners; edge: a colour of their own for these, as where paint has worn off
  box(w, h, d, { y = 0, bevel = 0, center = false, edge = null, ...o } = {}) {
    const x = w / 2, z = d / 2, y0 = center ? -h / 2 + y : y, y1 = y0 + h, b = Math.min(bevel, x, z, h / 2);
    if (b > 0) {
      const ring = (yy, k) => [[x - k, z], [x, z - k], [x, -z + k], [x - k, -z], [-x + k, -z], [-x, -z + k], [-x, z - k], [-x + k, z]].map(([a, c]) => [a, yy, c]);
      const inset = (yy) => [[x - b, z - b], [x - b, z - b], [x - b, -z + b], [x - b, -z + b], [-x + b, -z + b], [-x + b, -z + b], [-x + b, z - b], [-x + b, z - b]].map(([a, c]) => [a, yy, c]);
      const rows = [inset(y0), ring(y0 + b, b), ring(y1 - b, b), inset(y1)];
      if (edge) { const e = { ...o, color: edge }; for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, k = r === 1 && i & 1 ? o : e; if (r === 0 && !(i & 1)) this.tri(rows[0][i], rows[1][j], rows[1][i], k); else if (r === 2 && !(i & 1)) this.tri(rows[2][i], rows[2][j], rows[3][i], k); else this.quad(rows[r][i], rows[r][j], rows[r + 1][j], rows[r + 1][i], k); } }
      else this.grid(rows, { wrap: true, ...o });
      const cap = (yy, up) => { const q = [[x - b, yy, z - b], [x - b, yy, -z + b], [-x + b, yy, -z + b], [-x + b, yy, z - b]]; up ? this.quad(...q, o) : this.quad(q[3], q[2], q[1], q[0], o); };
      cap(y1, true); cap(y0, false);
      return this;
    }
    const p = (a, c, e) => [a * x, c ? y1 : y0, e * z];
    this.quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1), o); this.quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1), o);
    this.quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1), o); this.quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1), o);
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), o); this.quad(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1), o);
    return this;
  }
  // a ball: icosphere of radius r; warp(p unit) -> radius multiplier or [x,y,z]
  ball(r, { detail = 1, warp = null, ...o } = {}) {
    const [vs, fs] = ico(detail);
    const pts = vs.map((v) => { if (!warp) return [v[0] * r, v[1] * r, v[2] * r]; const k = warp(v); return typeof k === 'number' ? [v[0] * r * k, v[1] * r * k, v[2] * r * k] : k; });
    for (const f of fs) for (const i of f) { const v = vs[i], p = pts[i]; this._vert(p, this._c(o, Math.atan2(v[0], v[2]) / 6.2831853 + 0.5, v[1] * 0.5 + 0.5, p), this._m(o, Math.atan2(v[0], v[2]) / 6.2831853 + 0.5, v[1] * 0.5 + 0.5, p)); }
    return this;
  }
  disc(r, { sides = 12, y = 0, inner = 0, ...o } = {}) { return this.lathe(inner > 0 ? [[r, y], [inner, y]] : [[r, y], [0, y]], { sides, ...o }); }
  // a flat blade or leaf seen from both sides: a strip through points, half-width at each, `side` its width direction
  blade(points, widths, side, { fold = 0, ...o } = {}) {
    const P = points.map(V), s = norm(V(side)), n = P.length;
    const L = [], M = [], R = [];
    P.forEach((p, i) => { const w = widths[Math.min(i, widths.length - 1)], t = norm(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), up = norm(cross(s, t)); L.push([p[0] - s[0] * w, p[1] - s[1] * w, p[2] - s[2] * w]); R.push([p[0] + s[0] * w, p[1] + s[1] * w, p[2] + s[2] * w]); M.push([p[0] - up[0] * w * fold, p[1] - up[1] * w * fold, p[2] - up[2] * w * fold]); });
    const rows = P.map((_, i) => (fold ? [L[i], M[i], R[i]] : [L[i], R[i]]));
    this.grid(rows, o); this.grid(rows, { ...o, flip: true });
    return this;
  }
  // another mesher's faces, through this one's current transform
  add(other) {
    const v = new THREE.Vector3();
    for (let i = 0; i < other.count; i++) { v.set(other.pos[i * 3], other.pos[i * 3 + 1], other.pos[i * 3 + 2]).applyMatrix4(this.m); this.pos.push(v.x, v.y, v.z); this.col.push(other.col[i * 3], other.col[i * 3 + 1], other.col[i * 3 + 2]); this.mat.push(other.mat[i * 4], other.mat[i * 4 + 1], other.mat[i * 4 + 2], other.mat[i * 4 + 3]); if (this.bone) this.bone.push(other.bone ? other.bone[i] : this.curBone); }
    this.count += other.count; return this;
  }
  get triangles() { return this.count / 3; }

  // -> THREE.BufferGeometry, indexed. crease: degrees; faces meeting flatter than this share a smooth normal.
  build({ crease = 40 } = {}) {
    const n = this.count, pos = this.pos, col = this.col, mat = this.mat, bone = this.bone, faceN = new Float32Array(n), cosC = Math.cos(crease * Math.PI / 180) - 1e-6;
    // corners that share a place (to 1/2048), found in a table of whole numbers: at[i] is the first corner there, next[] chains the faces in order
    let size = 1024; while (size < n * 2) size *= 2; const T = new Int32Array(size).fill(-1), mask = size - 1, at = new Int32Array(n), head = new Int32Array(n).fill(-1), last = new Int32Array(n), next = new Int32Array(n).fill(-1), Q = new Int32Array(n * 3), R = Math.round;
    for (let i = 0; i < n; i++) {
      const x = Q[i * 3] = R(pos[i * 3] * 2048), y = Q[i * 3 + 1] = R(pos[i * 3 + 1] * 2048), z = Q[i * 3 + 2] = R(pos[i * 3 + 2] * 2048); let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ h >>> 15) & mask;
      for (;; h = (h + 1) & mask) { const q = T[h]; if (q < 0) { T[h] = at[i] = i; head[i] = last[i] = i; break; } if (Q[q * 3] === x && Q[q * 3 + 1] === y && Q[q * 3 + 2] === z) { at[i] = q; next[last[q]] = i; last[q] = i; break; } }
    }
    for (let f = 0; f < n; f += 3) {
      const o = f * 3, ax = pos[o], ay = pos[o + 1], az = pos[o + 2], ux = pos[o + 3] - ax, uy = pos[o + 4] - ay, uz = pos[o + 5] - az, vx = pos[o + 6] - ax, vy = pos[o + 7] - ay, vz = pos[o + 8] - az;
      faceN[f] = uy * vz - uz * vy; faceN[f + 1] = uz * vx - ux * vz; faceN[f + 2] = ux * vy - uy * vx;      // length = twice the area: larger faces weigh more
    }
    const P = [], Nn = [], C = [], M = [], B = bone ? [] : null, idx = new Uint32Array(n), K = 11, W = new Int32Array(n * K), k = new Int32Array(K); T.fill(-1); let out = 0;
    for (let i = 0; i < n; i++) {
      const f = i - i % 3, fx = faceN[f], fy = faceN[f + 1], fz = faceN[f + 2], fl = Math.hypot(fx, fy, fz) || 1; let x = 0, y = 0, z = 0;
      for (let e = head[at[i]]; e >= 0; e = next[e]) { const g = e - e % 3, gx = faceN[g], gy = faceN[g + 1], gz = faceN[g + 2], gl = Math.hypot(gx, gy, gz) || 1; if ((gx * fx + gy * fy + gz * fz) / (gl * fl) >= cosC) { x += gx; y += gy; z += gz; } }
      const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      k[0] = at[i]; k[1] = R(x * 100); k[2] = R(y * 100); k[3] = R(z * 100); k[4] = R(col[i * 3] * 1000); k[5] = R(col[i * 3 + 1] * 1000); k[6] = R(col[i * 3 + 2] * 1000); k[7] = R(mat[i * 4] * 100); k[8] = R(mat[i * 4 + 1] * 100); k[9] = R(mat[i * 4 + 2] * 100); k[10] = R(mat[i * 4 + 3] * 100) * 65536 + (B ? bone[i] : 0);
      let h = 7; for (let j = 0; j < K; j++) h = Math.imul(h ^ k[j], 16777619); h = (h ^ h >>> 15) & mask; let q;
      for (;; h = (h + 1) & mask) { q = T[h]; if (q < 0) { q = T[h] = out++; for (let j = 0; j < K; j++) W[q * K + j] = k[j]; P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); Nn.push(x, y, z); C.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); M.push(mat[i * 4], mat[i * 4 + 1], mat[i * 4 + 2], mat[i * 4 + 3]); if (B) B.push(bone[i]); break; } let same = true; for (let j = 0; j < K; j++) if (W[q * K + j] !== k[j]) { same = false; break; } if (same) break; }
      idx[i] = q;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(Nn.map((v) => Math.round(v * 127))), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
    g.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(M.map((v, i) => Math.max(0, Math.min(255, Math.round(v * (i % 4 === 0 ? 64 : 255)))))), 4, true));   // glow is stored /4: up to 3.98
    if (B) { const si = new Uint16Array(out * 4), sw = new Float32Array(out * 4); for (let i = 0; i < out; i++) { si[i * 4] = B[i]; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    g.setIndex(new THREE.BufferAttribute(out < 65536 ? new Uint16Array(idx) : idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

const icoCache = [];
export function ico(detail) {
  if (icoCache[detail]) return icoCache[detail];
  const t = (1 + Math.sqrt(5)) / 2;
  let vs = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let fs = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < detail; s++) {
    const cache = new Map(), next = [];
    const mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = cache.get(k); if (m === undefined) { m = vs.length; vs.push(norm([vs[a][0] + vs[b][0], vs[a][1] + vs[b][1], vs[a][2] + vs[b][2]])); cache.set(k, m); } return m; };
    for (const [a, b, c] of fs) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    fs = next;
  }
  return (icoCache[detail] = [vs, fs]);
}

// helpers for organic paths
export function bezier(a, b, c, d, n) {                          // n + 1 points on a cubic
  const o = []; a = V(a); b = V(b); c = V(c); d = V(d);
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; o.push([0, 1, 2].map((j) => a[j] * k[0] + b[j] * k[1] + c[j] * k[2] + d[j] * k[3])); }
  return o;
}
export function spline(points, per = 4) {                        // Catmull-Rom through points
  const P = points.map(V), o = [];
  for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; o.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  o.push(P[P.length - 1]); return o;
}
