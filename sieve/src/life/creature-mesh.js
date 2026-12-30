// Skin for living things. Like gfx/kit.js, but every vertex is laid down once with its own
// weights on two bones, so limbs bend cleanly, and a whole beast is built in a few
// milliseconds. Attributes: position normal color mat (as in kit.js), skinIndex skinWeight, and
//   aSkin = (thin, pattern, along, flutter)
//     thin     light comes through it (sails, bells, fins); above .6 it is also seen through
//     pattern  how much the species' markings show here       along  0 tail .. 1 nose, for bands
//     flutter  ripples along its own normal, without bones
//   aLine = (which way out from its middle, half as long where a strip has run out to nothing; how thin: below 0 a tube, above 0 a strip), only if skin.fine: what is thinner than a point of the
//     picture is drawn that thin and no thinner (creature-mat.js LINE), else threads and far legs break up into dots that flicker
//
// A node of a skin is a flat array [x, y, z, w, up, down, s]: a place on the axis, the half
// width, the reach above and below the axis there, and s, the place in the control list.
import * as THREE from '../three.js';
import { clamp, cross, norm, TAU } from '../core/math.js';

const ZERO = [0, 0, 0];
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Catmull-Rom through control nodes of any width; at(s) with s in 0 .. n - 1
export function at(ctrl, s, out = []) {
  const n = ctrl.length, i = clamp(Math.floor(s), 0, n - 2), t = clamp(s - i, 0, 1), t2 = t * t, t3 = t2 * t;
  const a = ctrl[Math.max(0, i - 1)], b = ctrl[i], c = ctrl[i + 1], d = ctrl[Math.min(n - 1, i + 2)];
  for (let j = 0; j < b.length; j++) out[j] = 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
  for (let j = 3; j < 6 && j < b.length; j++) out[j] = Math.max(Math.min(b[j], c[j]) * 0.7, out[j], 1e-4);
  return out;
}
// rings along the control nodes: `per` between each pair (a number or a function of the pair)
export function rings(ctrl, per) {
  const o = [];
  for (let i = 0; i < ctrl.length - 1; i++) { const k = Math.max(1, Math.round(typeof per === 'function' ? per(i) : per)); for (let j = 0; j < k; j++) { const s = i + j / k, r = at(ctrl, s); r[6] = s; o.push(r); } }
  const l = ctrl[ctrl.length - 1].slice(0, 6); l[6] = ctrl.length - 1; o.push(l); return o;
}

export class Skin {
  constructor(q = 1, low = q < 1) { this.q = q; this.low = low; this.pos = []; this.col = []; this.mat = []; this.skn = []; this.bi = []; this.bw = []; this.idx = []; this.n = 0; this.fine = false; this.lin = []; }
  // how many of something at this level of detail
  k(n, min = 3) { return this.q === 1 ? n : Math.max(min, Math.round(n * this.q)); }   // low: leave the small things out
  get triangles() { return this.idx.length / 3; }

  // one vertex. m: { glow, sway, gloss, ao, thin, pat, along, flut }; b: a bone, or [bone, bone, share of the second]
  v(p, c, m, b) {
    this.pos.push(p[0], p[1], p[2]); this.col.push(c[0], c[1], c[2]);
    this.mat.push(m.glow || 0, m.sway || 0, m.gloss || 0, m.ao === undefined ? 1 : m.ao); this.skn.push(m.thin || 0, m.pat || 0, m.along || 0, m.flut || 0);
    if (typeof b === 'number') { this.bi.push(b, b); this.bw.push(1, 0); } else { this.bi.push(b[0], b[1]); this.bw.push(1 - b[2], b[2]); }
    if (this.fine) this.lin.push(0, 0, 0, 0);
    return this.n++;
  }
  t(a, b, c) { this.idx.push(a, b, c); }
  // the last vertex stands (x, y, z) off the middle of something w thick (half of it). kind: -1 a tube, 1 a strip
  _line(x, y, z, w, kind, k = 1) { const l = Math.hypot(x, y, z) / (.5 + .5 * k); if (!this.fine || l < 1e-9) return; const o = this.lin.length - 4; this.lin[o] = x / l; this.lin[o + 1] = y / l; this.lin[o + 2] = z / l; this.lin[o + 3] = kind * clamp((Math.log2(Math.max(w, 1e-6)) + 14) / 16, .008, 1); }

  // a closed skin over nodes. a = 0 is up, a quarter turn is toward +side. col, mat (u, a, node, cos) ; bone (node, u)
  // e: how square it is (2 round, 4 a slab). warp(a, u) -> radius multiplier. cap0, cap1: how round the ends are.
  loft(N, { sides = 8, side = [1, 0, 0], e = 2, warp = null, col, mat, bone, cap0 = 0.55, cap1 = 0.55 }) {
    const n = N.length, first = this.n; let s = side, t0 = null, t1 = null;
    for (let i = 0; i < n; i++) {
      const A = N[Math.max(0, i - 1)], B = N[Math.min(n - 1, i + 1)], c = N[i], t = norm([B[0] - A[0], B[1] - A[1], B[2] - A[2]]);
      const d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2]; s = norm([s[0] - t[0] * d, s[1] - t[1] * d, s[2] - t[2] * d]);
      const up = cross(t, s), u = i / (n - 1), b = typeof bone === 'function' ? bone(c, u) : bone, ex = typeof e === 'function' ? e(u) : e;
      if (!i) t0 = t; t1 = t;
      for (let j = 0; j < sides; j++) {
        const a = j / sides * TAU; let sa = Math.sin(a), ca = Math.cos(a), k = 1;
        if (ex > 2.01) k = Math.pow(Math.pow(Math.abs(sa), ex) + Math.pow(Math.abs(ca), ex), -1 / ex);
        if (warp) k *= warp(a, u);
        const x = sa * k * c[3], y = ca * k * (ca > 0 ? c[4] : c[5]);
        this.v([c[0] + s[0] * x + up[0] * y, c[1] + s[1] * x + up[1] * y, c[2] + s[2] * x + up[2] * y], typeof col === 'function' ? col(u, a, c, ca) : col, typeof mat === 'function' ? mat(u, a, c, ca) : mat || ZERO, b);
        if (this.fine) this._line(s[0] * sa + up[0] * ca, s[1] * sa + up[1] * ca, s[2] * sa + up[2] * ca, Math.min(c[3], (c[4] + c[5]) / 2), -1);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides, A = first + i * sides, B = A + sides; this.t(A + j, B + j, B + k); this.t(A + j, B + k, A + k); }
    const end = (i, t, sg, cap, u) => {
      if (cap === null) return; const c = N[i], r = Math.min(c[3], (c[4] + c[5]) / 2) * cap, y = (c[4] - c[5]) / 2, b = typeof bone === 'function' ? bone(c, u) : bone;
      const up = cross(t, i ? s : side), o = this.v([c[0] + t[0] * r * sg + up[0] * y, c[1] + t[1] * r * sg + up[1] * y, c[2] + t[2] * r * sg + up[2] * y], typeof col === 'function' ? col(u, Math.PI / 2, c, 0) : col, typeof mat === 'function' ? mat(u, Math.PI / 2, c, 0) : mat || ZERO, b), A = first + i * sides;
      for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; sg > 0 ? this.t(A + j, o, A + k) : this.t(A + j, A + k, o); }
    };
    end(0, t0, -1, cap0, 0); end(n - 1, t1, 1, cap1, 1);
    return this;
  }
  // a skin turned about y through `center`: profile [[radius, y], ...], outward when it runs upward
  turn(profile, { sides = 10, warp = null, center = ZERO, col, mat, bone = 0, arc = TAU, start = 0 }) {
    const n = profile.length, first = this.n, full = arc >= TAU - 1e-6, S = full ? sides : sides + 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) {
      const a = start + j / sides * arc, u = i / (n - 1), [r, y] = warp ? warp(a, profile[i][0], profile[i][1], u) : profile[i], p = [center[0] + Math.sin(a) * r, center[1] + y, center[2] + Math.cos(a) * r];
      this.v(p, typeof col === 'function' ? col(u, a, p) : col, typeof mat === 'function' ? mat(u, a, p) : mat || ZERO, typeof bone === 'function' ? bone(u, a, p) : bone);
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const k = full ? (j + 1) % S : j + 1, A = first + i * S, B = A + S; if (profile[i][0] > 1e-5) this.t(A + j, A + k, B + k); if (profile[i + 1][0] > 1e-5) this.t(A + j, B + k, B + j); }
    return this;
  }
  // something thin, seen from both sides: rows of points, rows[r][c]
  sheet(rows, { col, mat, bone }) {
    const R = rows.length, C = rows[0].length;
    for (let f = 0; f < 2; f++) {
      const first = this.n;
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const v = r / (R - 1), u = C > 1 ? c / (C - 1) : 0, p = rows[r][c]; this.v(p, typeof col === 'function' ? col(u, v, p, r, c) : col, typeof mat === 'function' ? mat(u, v, p, r, c) : mat || ZERO, typeof bone === 'function' ? bone(u, v, p, r, c) : bone); }
      for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) { const a = first + r * C + c, b = a + 1, d = a + C, e = d + 1; if (f) { this.t(a, e, b); this.t(a, d, e); } else { this.t(a, b, e); this.t(a, e, d); } }
    }
    return this;
  }
  // one side only: rows of points, rows forward, columns toward +x, seen from above
  patch(rows, { col, mat, bone }) {
    const R = rows.length, C = rows[0].length, first = this.n;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const v = r / (R - 1), u = c / (C - 1), p = rows[r][c]; this.v(p, typeof col === 'function' ? col(u, v, p, r, c) : col, typeof mat === 'function' ? mat(u, v, p, r, c) : mat || ZERO, typeof bone === 'function' ? bone(u, v, p, r, c) : bone); }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) { const a = first + r * C + c, b = a + 1, d = a + C, e = d + 1; this.t(a, d, e); this.t(a, e, b); }
    return this;
  }
  // a tapering strip: hair, thread, feather, leaf. widths at each point; side: its width direction
  blade(P, W, side, o) {
    const n = P.length, tip = W[n - 1] < 1e-5 && !this.fine, R = tip ? n - 1 : n; let most = 0; if (this.fine) for (const w of W) most = Math.max(most, w);      // fine: a tip is two corners in one place, which can part
    for (let f = 0; f < 2; f++) {
      const first = this.n, m = (u, p) => (typeof o.mat === 'function' ? o.mat(u, p) : o.mat || ZERO), c = (u, p) => (typeof o.col === 'function' ? o.col(u, p) : o.col), b = (u, p) => (typeof o.bone === 'function' ? o.bone(u, p) : o.bone);
      for (let i = 0; i < R; i++) { const p = P[i], u = i / (n - 1), w = this.fine ? Math.max(W[i], most * .004) : W[i]; for (const g of [-1, 1]) { this.v([p[0] + side[0] * w * g, p[1] + side[1] * w * g, p[2] + side[2] * w * g], c(u, p), m(u, p), b(u, p)); if (this.fine) this._line(side[0] * g, side[1] * g, side[2] * g, most, 1, most > 0 ? w / most : 0); } }
      if (tip) this.v(P[n - 1], c(1, P[n - 1]), m(1, P[n - 1]), b(1, P[n - 1]));
      for (let i = 0; i < R - 1; i++) { const a = first + i * 2; if (f) { this.t(a, a + 1, a + 3); this.t(a, a + 3, a + 2); } else { this.t(a, a + 3, a + 1); this.t(a, a + 2, a + 3); } }
      if (tip) { const a = first + (R - 1) * 2; f ? this.t(a, a + 1, a + 2) : this.t(a, a + 2, a + 1); }
    }
    return this;
  }
  // a small round thing. r: a radius or [x, y, z]
  bead(p, r, o, sides = 6, rows = 4) {
    if (typeof r === 'number') r = [r, r, r]; const prof = []; for (let i = 0; i <= rows; i++) { const a = i / rows * Math.PI; prof.push([i === 0 || i === rows ? 0 : Math.sin(a), -Math.cos(a)]); }
    return this.turn(prof, { sides, col: o.col, mat: o.mat, bone: o.bone }).moveLast((rows + 1) * sides, p, r);
  }
  moveLast(count, p, r) { for (let i = (this.n - count) * 3; i < this.n * 3; i += 3) { this.pos[i] = this.pos[i] * r[0] + p[0]; this.pos[i + 1] = this.pos[i + 1] * r[1] + p[1]; this.pos[i + 2] = this.pos[i + 2] * r[2] + p[2]; } return this; }
  // a crystal: flat faces, widest at `mid`, along dir
  shard(p, dir, len, r, { sides = 5, mid = 0.3, turn = 0, ...o }) {
    const t = norm(dir), s = norm(cross(Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], t)), up = cross(t, s), i0 = this.idx.length, first = this.n;
    const put = (h, k, u) => { for (let j = 0; j < sides; j++) { const a = turn + j / sides * TAU, x = Math.sin(a) * k, y = Math.cos(a) * k; const q = [0, 1, 2].map((d) => p[d] + t[d] * h + s[d] * x + up[d] * y); this.v(q, typeof o.col === 'function' ? o.col(u) : o.col, typeof o.mat === 'function' ? o.mat(u) : o.mat || ZERO, o.bone); } };
    put(0, r * 0.55, 0); put(len * mid, r, mid); const tip = [0, 1, 2].map((d) => p[d] + t[d] * len);
    const top = this.v(tip, typeof o.col === 'function' ? o.col(1) : o.col, typeof o.mat === 'function' ? o.mat(1) : o.mat || ZERO, o.bone);
    for (let j = 0; j < sides; j++) { const k = (j + 1) % sides, A = first, B = first + sides; this.t(A + j, B + j, B + k); this.t(A + j, B + k, A + k); this.t(B + j, top, B + k); }
    return this.facet(i0);
  }
  // a worn slab of stone: w across, d deep, its top cut askew
  slab(p, dir, h, w, d, cut, o) {
    const t = norm(dir), s = norm(cross([0.3 + cut, 0, 1], t)), u = cross(t, s), i0 = this.idx.length, first = this.n, put = (x, y, z, v) => this.v([0, 1, 2].map((k) => p[k] + s[k] * x * w + t[k] * y * h + u[k] * z * d), typeof o.col === 'function' ? o.col(v) : o.col, typeof o.mat === 'function' ? o.mat(v) : o.mat || ZERO, o.bone);
    for (const [k, y, v] of [[1.05, 0, 0], [1, .55, .55], [.78, 1, 1]]) for (const [x, z] of [[-1, -1], [1, -1], [1.1, .2], [.9, 1], [-1, 1]]) put(x * k * .5, y + (v === 1 ? x * cut * .35 - Math.abs(z) * .03 : 0), z * k * .5, v);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const j = (i + 1) % 5, a = first + r * 5; this.t(a + i, a + 5 + i, a + 5 + j); this.t(a + i, a + 5 + j, a + j); } const a = first + 10; this.t(a, a + 2, a + 1); this.t(a, a + 3, a + 2); this.t(a, a + 4, a + 3);
    return this.facet(i0);
  }
  // give every triangle laid since index i0 its own corners: flat faces, hard edges
  facet(i0) {
    for (let i = i0; i < this.idx.length; i++) {
      const k = this.idx[i]; this.pos.push(this.pos[k * 3], this.pos[k * 3 + 1], this.pos[k * 3 + 2]); this.col.push(this.col[k * 3], this.col[k * 3 + 1], this.col[k * 3 + 2]);
      for (let j = 0; j < 4; j++) { this.mat.push(this.mat[k * 4 + j]); this.skn.push(this.skn[k * 4 + j]); } this.bi.push(this.bi[k * 2], this.bi[k * 2 + 1]); this.bw.push(this.bw[k * 2], this.bw[k * 2 + 1]); if (this.fine) for (let j = 0; j < 4; j++) this.lin.push(this.lin[k * 4 + j]); this.idx[i] = this.n++;
    }
    return this;
  }

  // -> THREE.BufferGeometry
  build() {
    const n = this.n, P = this.pos, I = this.idx, N = new Float64Array(n * 3);
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2];
      const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2;
      N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
    }
    // drop corners nothing uses any more (facet leaves some behind)
    const map = new Int32Array(n).fill(-1); let m = 0; for (let i = 0; i < I.length; i++) if (map[I[i]] < 0) map[I[i]] = m++;
    const pos = new Float32Array(m * 3), nor = new Int8Array(m * 4), col = new Float32Array(m * 3), mat = new Uint8Array(m * 4), skn = new Uint8Array(m * 4), si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4), b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) {
      const o = map[i]; if (o < 0) continue; if (!N[i * 3] && !N[i * 3 + 1] && !N[i * 3 + 2]) N[i * 3 + 1] = 1; /* a corner of nothing: any way out is better than none */ const l = 127 / (Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1);
      for (let j = 0; j < 3; j++) { const v = P[i * 3 + j]; pos[o * 3 + j] = v; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; nor[o * 4 + j] = Math.round(N[i * 3 + j] * l); col[o * 3 + j] = this.col[i * 3 + j]; }
      for (let j = 0; j < 4; j++) { mat[o * 4 + j] = b8(j ? this.mat[i * 4 + j] : this.mat[i * 4] / 3.984); skn[o * 4 + j] = b8(this.skn[i * 4 + j]); }
      si[o * 4] = this.bi[i * 2]; si[o * 4 + 1] = this.bi[i * 2 + 1]; sw[o * 4 + 1] = b8(this.bw[i * 2 + 1]); sw[o * 4] = 255 - sw[o * 4 + 1];
    }
    const g = new THREE.BufferGeometry(), A = (k, a, s, nrm) => g.setAttribute(k, new THREE.BufferAttribute(a, s, nrm));
    A('position', pos, 3); A('normal', nor, 4, true); A('color', col, 3); A('mat', mat, 4, true); A('aSkin', skn, 4, true); A('skinIndex', si, 4); A('skinWeight', sw, 4, true);
    if (this.fine) { const L = new Int8Array(m * 4); for (let i = 0; i < n; i++) if (map[i] >= 0) for (let j = 0; j < 4; j++) L[map[i] * 4 + j] = Math.round(this.lin[i * 4 + j] * 127); A('aLine', L, 4, true); }
    const idx = m < 65536 ? new Uint16Array(I.length) : new Uint32Array(I.length); for (let i = 0; i < I.length; i++) idx[i] = map[I[i]]; g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return g;
  }
}
