// What plants and stones are woven from. A Loom is a small, fast sibling of gfx/kit.js Mesher
// (same attributes out of build(), but corners are shared as they are laid, so there is no
// welding to pay for: a 2600 triangle giant takes a few ms instead of a hundred).
//
// Every shape here is handed a number of triangles and makes the best of them: one gives a
// sliver, two a kite, forty a feathered frond. That is how the three levels of detail stay
// the same plant: the same parts are drawn again with less.
//
// Plants are modelled one unit tall, +x is downwind, and scaled to meters in build().
import * as THREE from '../three.js';
import { toLab, fromLab } from '../core/color.js';
import { clamp, lerp, smooth, TAU, cross, norm, dot } from '../core/math.js';

export const GOLD = 2.399963;
export const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mad2 = (a, b, k, c, l) => [a[0] + b[0] * k + c[0] * l, a[1] + b[1] * k + c[1] * l, a[2] + b[2] * k + c[2] * l];
export const ray = (az, el) => { const c = Math.cos(el); return [Math.sin(az) * c, Math.sin(el), Math.cos(az) * c]; };   // bearing, height angle
export const UP = [0, 1, 0];
export const across = (d, u = UP) => { const s = cross(u, d), l = Math.hypot(s[0], s[1], s[2]); return l > 1e-4 ? [s[0] / l, s[1] / l, s[2] / l] : [1, 0, 0]; };   // to the side of d, level
export const facing = (d, u = UP) => norm(cross(d, across(d, u)));      // the face of a leaf that grows along d and looks up
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// a run of colours, mixed cleanly once: ramp([dark, mid, pale])(t)
export function ramp(stops, N = 24) {
  const L = stops.map(toLab), T = [];
  for (let i = 0; i <= N; i++) { const x = i / N * (L.length - 1), k = Math.min(L.length - 2, x | 0), f = x - k; T.push(fromLab([0, 1, 2].map((j) => lerp(L[k][j], L[k + 1][j], f)))); }
  return (t) => T[t <= 0 ? 0 : t >= 1 ? N : (t * N + 0.5) | 0];
}

export class Loom {
  constructor(o = {}) {
    this.P = []; this.C = []; this.M = []; this.S = []; this.I = []; this.K = []; this.n = 0;
    this.bend = 0.3; this.low = 0.5; this.dark = 1; this.core = null; this.soft = 0; this.under = 0.3; this.fat = 1; this.tint = null; this.sink = 0.06; Object.assign(this, o);
  }
  get tris() { return this.I.length / 3; }
  // one corner. flex: how much it moves beyond the plant it hangs on
  v(p, c, ao = 1, flex = 0, gloss = 0, glow = 0) {
    let y = p[1], a = ao * this.dark; if (y < 0.003 && flex > 0) y = 0.003; else if (y < -this.sink) y = -this.sink; if (y < 0.12) a *= lerp(this.low, 1, y <= 0 ? 0 : y / 0.12);
    const q = this.core;
    if (q) { let x = p[0] - q[0], h = p[1] - q[1], z = p[2] - q[2]; const l = Math.hypot(x, h, z) || 1, k = this.soft / l; a *= 1 - this.under * (0.5 - 0.5 * h / l); this.S.push(x * k, h * k, z * k); } else this.S.push(0, 0, 0);
    this.P.push(p[0], y, p[2]); this.C.push(c[0], c[1], c[2]); this.M.push(glow, this.bend * Math.pow(y <= 0 ? 0 : y, 1.35) + flex, gloss, a);
    return this.n++;
  }
  t(a, b, c) { this.I.push(a, b, c); }
  q(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  // corner i is the edge of something thin: s, which way out from its middle, w, how far (0: it has run out to nothing there). Far off it is held as wide as a line can be seen (gfx/materials.js THREAD)
  edge(i, s, k, w, most) { if (!this.F) this.F = []; const l = (w > most * 0.05 ? 0.5 + 0.5 * w / most : 0.5) * k; this.F.push(i, s[0] * l, s[1] * l, s[2] * l, most); return i; }
  // a flat facet of its own (hard edges): points, one colour, ao per point or one
  facet(ps, c, ao = 1, gloss = 0, glow = 0, flex = 0) { const i = this.n; for (let k = 0; k < ps.length; k++) this.v(ps[k], c, ao.length ? ao[k] : ao, flex, gloss, glow); for (let k = 2; k < ps.length; k++) this.I.push(i, i + k - 1, i + k); }
  // -> THREE.BufferGeometry like Mesher.build(): position normal color mat, indexed. s scales x and z, sy y; drop sinks it.
  // thin: whatever is not wood gets normals half as long, by which the light knows a leaf (gfx/materials.js)
  build(s = 1, sy = s, drop = 0, thin = false, line = false) {
    const n = this.n, P = new Float32Array(this.P), I = this.I, N = new Float32Array(n * 3), S = this.S, Q = new Int8Array(n * 3), M = new Uint8Array(n * 4);
    for (let i = 0; i < P.length; i += 3) { P[i] *= s; P[i + 1] = P[i + 1] * sy - drop; P[i + 2] *= s; }
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
    }
    for (let i = 0; i < n * 3; i += 3) {
      let x = N[i], y = N[i + 1], z = N[i + 2], l = Math.hypot(x, y, z); if (l < 1e-20) { x = 0; y = 1; z = 0; l = 1; } x /= l; y /= l; z /= l;
      const k = x * S[i] + y * S[i + 1] + z * S[i + 2] < 0 ? -1 : 1; x += S[i] * k; y += S[i + 1] * k; z += S[i + 2] * k; l = (thin && !this.K[i / 3] ? 63 : 127) / (Math.hypot(x, y, z) || 1);   // leaves lean to the light of the whole crown
      Q[i] = Math.round(x * l); Q[i + 1] = Math.round(y * l); Q[i + 2] = Math.round(z * l);
    }
    for (let i = 0; i < n * 4; i++) { const v = this.M[i] * (i & 3 ? 255 : 64); M[i] = v < 0 ? 0 : v > 255 ? 255 : v + 0.5; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.tint ? this.C.map((v, i) => v * this.tint[i % 3]) : this.C), 3)); g.setAttribute('mat', new THREE.BufferAttribute(M, 4, true));
    if (line) { const F = this.F || [], T = new Int8Array(n * 4); for (let i = 0; i < F.length; i += 5) { const o = F[i] * 4; for (let j = 0; j < 3; j++) T[o + j] = Math.round(F[i + 1 + j] * 127); T[o + 3] = Math.round(clamp((Math.log2(F[i + 4] * s) + 14) / 16, 0.01, 1) * 127); } g.setAttribute('line', new THREE.BufferAttribute(T, 4, true)); }
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(I) : new Uint32Array(I), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  // what it looks like from afar: from two sides on a coarse grid, how much of the sky it hides, and its mean colour (dark folds count as dark)
  mass(h, w, G = 44) {
    const P = this.P, C = this.C, I = this.I, Z = new Float32Array(G * G), K = new Int32Array(G * G), k = (G - 2) / Math.max(h, w * 2), out = [0, 0, 0, 0];
    for (let side = 0; side < 2; side++) {
      Z.fill(-1e9); K.fill(-1); const ax = side ? 2 : 0, az = side ? 0 : 2, sg = side ? -1 : 1;
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x0 = P[a + ax] * k + G / 2, y0 = P[a + 1] * k + 1, x1 = P[b + ax] * k + G / 2, y1 = P[b + 1] * k + 1, x2 = P[c + ax] * k + G / 2, y2 = P[c + 1] * k + 1, A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (A < 1e-7 && A > -1e-7) continue;
        const z = (P[a + az] + P[b + az] + P[c + az]) * sg, xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), xb = Math.min(G - 1, Math.floor(Math.max(x0, x1, x2) - 0.5)), ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), yb = Math.min(G - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
        for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const q = y * G + x; if (z <= Z[q]) continue; const px = x + 0.5, py = y + 0.5, u = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / A, v = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / A; if (u >= 0 && v >= 0 && u + v <= 1) { Z[q] = z; K[q] = t; } }
      }
      for (const t of K) { if (t < 0) continue; out[3]++; for (let j = 0; j < 3; j++) { const i = I[t + j], a = this.M[i * 4 + 3] / 3; out[0] += C[i * 3] * a; out[1] += C[i * 3 + 1] * a; out[2] += C[i * 3 + 2] * a; } }
    }
    const n = out[3] || 1; return { cover: out[3], color: [out[0] / n, out[1] / n, out[2] / n] };
  }
  // how far it reaches: [top, widest from the axis]
  extent() { let h = 0, w = 0; const P = this.P; for (let i = 0; i < P.length; i += 3) { if (P[i + 1] > h) h = P[i + 1]; const q = P[i] * P[i] + P[i + 2] * P[i + 2]; if (q > w) w = q; } return [h, Math.sqrt(w)]; }
}

// ---- lines
// walk a line of n steps from p along d; bend(d, t, i) changes the direction in place
export function walk(p, d, len, n, bend) { const o = [p]; d = [d[0], d[1], d[2]]; for (let i = 0; i < n; i++) { if (bend) bend(d, i / n, i); d = norm(d); p = mad(p, d, len / n); o.push(p); } o.end = d; return o; }
export function curve(a, b, c, d, n) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * u, y = 3 * u * u * t, z = 3 * u * t * t, w = t * t * t; o.push([a[0] * x + b[0] * y + c[0] * z + d[0] * w, a[1] * x + b[1] * y + c[1] * z + d[1] * w, a[2] * x + b[2] * y + c[2] * z + d[2] * w]); } return o; }
export function along(p, t) { const x = clamp(t, 0, 1) * (p.length - 1), i = Math.min(p.length - 2, x | 0); return mix3(p[i], p[i + 1], x - i); }
export const heading = (p, t) => { const i = Math.min(p.length - 2, clamp(t, 0, 1) * (p.length - 1) | 0); return norm([p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1], p[i + 1][2] - p[i][2]]); };
// the k points that matter most for the shape of a line
function keep(p, k) {
  const n = p.length; if (k >= n) return p.map((_, i) => i);
  const on = [0, n - 1];
  while (on.length < k) {
    let best = -1, at = 0;
    for (let s = 0; s < on.length - 1; s++) { const a = p[on[s]], b = p[on[s + 1]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = dot(d, d) || 1e-9;
      for (let i = on[s] + 1; i < on[s + 1]; i++) { const q = [p[i][0] - a[0], p[i][1] - a[1], p[i][2] - a[2]], t = clamp(dot(q, d) / L, 0, 1), e = (q[0] - d[0] * t) ** 2 + (q[1] - d[1] * t) ** 2 + (q[2] - d[2] * t) ** 2 + L * 2e-3 * Math.min(i - on[s], on[s + 1] - i) / n; if (e > best) { best = e; at = i; } } }
    if (best < 0) break; on.push(at); on.sort((a, b) => a - b);
  }
  return on;
}

// ---- wood. ax: { p: points, r: radii, ridge: { k, amp, turn }, rough, flare, flareH, toes, tone, moss, glow, far, ribbon: flat below so many (15; more for what winds, which needs corners more than sides; 6 where a flat one would turn dark on the way) }; at most n triangles
export function limb(L, ax, n, st) {
  const { p, r } = ax, m = p.length, col = st.bark, t0 = ax.tone ?? 0.4, ao0 = ax.ao ?? 1;
  if (n < 6 || (n < (ax.ribbon || 15) && ax.far)) {                             // a ribbon, set aslant so it shows from most sides
    const on = keep(p, Math.min(m, Math.max(2, ((n + 1) >> 1) + 1))), K = on.length; let a = -1, b = -1;
    for (let j = 0; j < K; j++) { const i = on[j], A = p[on[Math.max(0, j - 1)]], B = p[on[Math.min(K - 1, j + 1)]], d = norm([B[0] - A[0], B[1] - A[1], B[2] - A[2]]), e = cross([0.7, 0.02, 0.71], d), s = Math.hypot(e[0], e[1], e[2]) > 0.2 ? norm(e) : [0.71, 0, -0.7], w = r[i] * 1.3, c = col(t0 + 0.25 * j / K); const top = r[0] * 1.3; if (j === K - 1) { if (ax.fine === 1 && n > 1) L.q(a, b, L.edge(L.v(p[i], c, ao0), s, 1, 0, top), L.edge(L.v(p[i], c, ao0), s, -1, 0, top)); else L.t(a, b, L.v(p[i], c, ao0)); break; } const x = L.v(mad(p[i], s, -w), c, ao0 * (j ? 1 : 0.8)), y = L.v(mad(p[i], s, w), c, ao0 * (j ? 1 : 0.8)); if (ax.fine) { L.edge(x, s, -1, w, top); L.edge(y, s, 1, w, top); } if (j) L.q(a, b, y, x); a = x; b = y; }
    return;
  }
  const rk = ax.ridge ? ax.ridge.k : 0; let sides = n < 14 ? 3 : n < 34 ? 4 : n < 64 ? 5 : n < 130 ? 6 : n < 240 ? 8 : n < 420 ? 10 : 14;
  if (rk && n > 80) sides = clamp(rk * 2, 6, sides + 2);
  const open = r[m - 1] > r[0] * 0.4 && !ax.point && n >= sides * 2, on = keep(p, clamp(open ? (n / sides / 2 | 0) + 1 : ((n / sides - 1) / 2 | 0) + 2, 2, m)), K = on.length;
  let U = norm(cross(heading(p, 0), [0.13, 0.05, 1])), prev = null; const turn = ax.ridge ? ax.ridge.turn : 0;
  for (let j = 0; j < K; j++) {
    const i = on[j], q = p[i], a = p[on[Math.max(0, j - 1)]], b = p[on[Math.min(K - 1, j + 1)]], T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), dd = dot(U, T), t = i / (m - 1);
    U = norm([U[0] - T[0] * dd, U[1] - T[1] * dd, U[2] - T[2] * dd]); const B = cross(T, U), c = t0 + 0.28 * t + (ax.band ? (j & 1 ? 0.16 : -0.1) : 0);
    if (j === K - 1 && !open) { const e = L.v(q, col(c), ao0); for (let k = 0; k < sides; k++) L.t(prev + k, prev + (k + 1) % sides, e); break; }
    const row = L.n, h = Math.max(0, q[1]), fl = ax.flare ? ax.flare * Math.pow(Math.max(0, 1 - h / (ax.flareH || 0.1)), 2) : 0;
    for (let k = 0; k < sides; k++) {
      const an = k / sides * TAU, x = Math.cos(an), y = Math.sin(an); let gl = 0, w = r[i], ao = ao0 * (ax.shade ? lerp(1, ax.shade, smooth(0.35, 0.95, t)) : 1), cc = c;
      if (rk) { const e = Math.cos(an * rk + turn * t * TAU); w *= 1 + ax.ridge.amp * e; ao *= 0.76 + 0.24 * e; cc += 0.13 * e; if (ax.glow && e < -0.2) gl = ax.glow * -e * 0.8 * smooth(0.02, 0.2, t) * smooth(0.1, 0.95, Math.sin(t * 12 + k * 2.3)); }
      cc += 0.1 * Math.sin(k * 12.9 + j * 4.13 + m); if (ax.moss && h < ax.moss) { const z = (1 - h / ax.moss) * (0.5 + 0.5 * Math.sin(an + 1)); if (z > 0.3) { L.v([q[0] + (U[0] * x + B[0] * y) * w, q[1] + (U[1] * x + B[1] * y) * w, q[2] + (U[2] * x + B[2] * y) * w], mix3(col(cc), st.leaf(0.2 + 0.2 * z), Math.min(0.75, z)), ao, 0, st.barkGloss); continue; } }
      if (ax.rough) { const e = Math.sin(k * 7.7 + j * 5.3) * 0.6 + Math.sin(k * 3.1 - j * 2.3) * 0.4; w *= 1 + ax.rough * e; cc += 0.12 * e; }
      if (fl) w *= 1 + fl * (0.55 + 0.45 * Math.cos(an * (ax.toes || 5) + 0.7));
      L.v([q[0] + (U[0] * x + B[0] * y) * w, q[1] + (U[1] * x + B[1] * y) * w, q[2] + (U[2] * x + B[2] * y) * w], gl > 0.02 ? mix3(col(cc), ax.gc, Math.min(1, gl * 1.4)) : col(cc), ao, 0, st.barkGloss, gl);
    }
    if (prev !== null) for (let k = 0; k < sides; k++) L.q(prev + k, prev + (k + 1) % sides, row + (k + 1) % sides, row + k);
    prev = row;
  }
}
// ---- sheets. st is a style: { leaf: ramp, c0, c1 (where on the ramp root and tip are), a0 (how dark the root), flex,
//   gloss, pk (widest at), w0 (width at the root), sharp, curl (arc, + up), fold (a valley along the middle), rim, vein, tipGlow, glow: colour }
// a leaf from p along d, its face toward u; at most n triangles
export function leaf(L, p, d, u, len, wid, n, st, dc = 0, ao = 1) {
  wid *= L.fat;   const S = norm(cross(u, d)), W = norm(cross(d, S)), kv = st.curl || 1e-3, C = st.leaf, c0 = st.c0 + dc, c1 = st.c1 + dc, pk = st.pk, g = st.gloss, fx = st.flex, ri = st.rim || 0, tg = st.tipGlow || 0, vg = st.vein || 0, a0 = st.a0 * ao;
  const at = (v) => mad2(p, d, len * Math.sin(kv * v) / kv, W, len * (1 - Math.cos(kv * v)) / kv);
  if (n < 2) { const i = L.v(mad(p, S, -wid * 0.55), C(c0), a0, 0, g), j = L.v(mad(p, S, wid * 0.55), C(c0), a0, 0, g); L.t(i, L.v(at(1), C(c1), ao, fx, g, tg), j); return; }
  const fold = st.fold || 0, mid = n >= 4 && (fold > 0.05 || vg), k = Math.max(1, mid ? n >> 2 : n >> 1), nx = (v) => { const a = kv * v; return mad2([0, 0, 0], W, Math.cos(a), d, -Math.sin(a)); };
  const tipc = tg ? mix3(C(c1), st.glow, Math.min(1, tg)) : C(c1), w0 = k > 1 ? st.w0 || 0 : 0; let pl = -1, pm = -1, pr = -1;
  if (w0 > 0.02) { const w = wid * w0; pl = L.v(mad(p, S, -w), C(c0), a0, 0, g); pr = L.v(mad(p, S, w), C(c0), a0, 0, g); pm = mid ? L.v(p, C(c0), a0, 0, g, vg) : -1; } else pm = L.v(p, C(c0), a0, 0, g, mid ? vg : 0);
  const rows = w0 > 0.02 ? k - 1 : k;
  for (let i = 0; i < rows; i++) {
    const v = rows === 1 ? pk : i < rows * pk ? pk * Math.pow((i + 1) / Math.ceil(rows * pk), 0.8) : lerp(pk, 1, (i + 1 - Math.ceil(rows * pk)) / (rows + 1 - Math.ceil(rows * pk)));
    const w = wid * (v < pk ? lerp(w0, 1, Math.sin(v / pk * 1.5708)) : Math.pow(Math.max(0, Math.cos((v - pk) / (1 - pk) * 1.5708)), st.sharp || 0.8)), q = at(v), N = nx(v), c = lerp(c0, c1, v), a = lerp(a0, ao, Math.sqrt(v)), f = fx * v, e = mad(q, N, w * fold);
    const l = L.v(mad(e, S, -w), C(c + ri), a, f, g), r = L.v(mad(e, S, w), C(c + ri), a, f, g);
    if (mid) { const m = L.v(q, vg ? mix3(C(c), st.glow, 0.6) : C(c - (st.rib ?? 0.1)), a * 0.86, f, g, vg * (1 - v * 0.5)); if (pl < 0) { L.t(pm, l, m); L.t(pm, m, r); } else { L.q(pl, l, m, pm); L.q(pm, m, r, pr); } pm = m; } else if (pl < 0) L.t(pm, l, r); else L.q(pl, l, r, pr);
    pl = l; pr = r;
  }
  const e = L.v(at(1), tipc, ao, fx, g, tg);
  if (mid) { L.t(pl, e, pm); L.t(pm, e, pr); } else L.t(pl, e, pr);
}
// a feathered leaf: a spine and barbs. cut 0..1: how separate the barbs are
export function frond(L, p, d, u, len, wid, n, st, dc = 0, ao = 1) {
  if (n < 9) return leaf(L, p, d, u, len, wid * 0.62, n, { ...st, pk: 0.42, w0: 0, fold: 0, vein: 0 }, dc, ao);
  const S = norm(cross(u, d)), W = norm(cross(d, S)), kv = st.curl || 1e-3, C = st.leaf, g = st.gloss, fx = st.flex, tg = st.tipGlow || 0, spine = n > 24 ? 6 : 3, m = ((n - spine) >> 1), cut = st.cut ?? 0.6, rake = st.rake ?? 0.7, sag = st.sag ?? 0.25, pk = st.pk;
  const at = (v) => mad2(p, d, len * Math.sin(kv * v) / kv, W, len * (1 - Math.cos(kv * v)) / kv), hd = (v) => { const a = kv * v; return mad2([0, 0, 0], d, Math.cos(a), W, Math.sin(a)); };
  const k = spine >> 1, sw = wid * 0.045; let a = L.v(mad(p, S, -sw), C(st.c0 - 0.1), st.a0 * ao, 0, g), b = L.v(mad(p, S, sw), C(st.c0 - 0.1), st.a0 * ao, 0, g);
  for (let i = 1; i <= k; i++) { const v = i / (k + 0.4), q = at(v), x = L.v(mad(q, S, -sw * (1 - v * 0.6)), C(st.c0), ao, fx * v, g, st.vein || 0), y = L.v(mad(q, S, sw * (1 - v * 0.6)), C(st.c0), ao, fx * v, g, st.vein || 0); L.q(a, x, y, b); a = x; b = y; }
  L.t(a, L.v(at(1), C(st.c1 + dc), ao, fx, g), b);
  const start = st.bare ?? 0.12, step = (1 - start) / m;
  for (let i = 0; i < m; i++) {
    const v = start + step * i, v2 = Math.min(1, v + step * lerp(1, 0.55, cut)), t = (v - start) / (1 - start), w = wid * (t < pk ? lerp(0.35, 1, Math.sin(t / pk * 1.5708)) : Math.pow(Math.cos((t - pk) / (1 - pk) * 1.5), 0.75)), q = at(v), q2 = at(v2), h = hd(v), f = fx * v, c = lerp(st.c0, st.c1, t) + dc, N = cross(h, S);
    for (const s of [-1, 1]) {
      const e = mad2(mad(q, S, s * w), h, w * rake, UP, -w * sag * (0.6 + t)), i0 = L.v(q, C(c - 0.12), ao * lerp(st.a0, 0.9, 0.4), f, g), i1 = L.v(q2, C(c - 0.06), ao * lerp(st.a0, 1, 0.5), f, g), i2 = L.v(e, tg && i % 3 === 0 ? mix3(C(c + 0.2), st.glow, 0.8) : C(c + 0.2 + (st.rim || 0)), ao, f + fx * 0.4, g, i % 3 === 0 ? tg : 0);
      s < 0 ? L.t(i0, i2, i1) : L.t(i0, i1, i2);
    }
  }
}
// a round thing seen from above: a fan with a ragged edge. rag 0..1, dome (+ falls at the edge), k sides
const WIDER = [1, 1, 1, 1.25, 1.12, 1.07, 1.04];                   // a triangle hides less than the circle it stands for
export function dish(L, c, u, r, k, st, { rag = 0.2, dome = 0.25, az = 0, dc = 0, ao = 1, lobes = 0, seed = 1, stretch = 1, glow = 0 } = {}) {
  const S = across(Math.abs(u[1]) > 0.98 ? [0, 0, 1] : [u[0], 0, u[2]], u), F = norm(cross(S, u)), C = st.leaf, m = L.v(mad(c, u, (r *= Math.sqrt(L.fat) * (k < 7 && !lobes ? WIDER[k] : 1)) * dome * 0.4), C(st.c0 + dc + 0.12), st.a0 * ao + 0.12, 0, st.gloss), i0 = L.n;
  for (let i = 0; i < k; i++) { const a = az + i / k * TAU, j = Math.abs(Math.sin((i + 1) * 12.9898 * seed)) , e = lobes ? (i & 1 ? 1 - rag : 1 - 0.22 * j) : 1 - rag * j, x = Math.sin(a) * r * e * stretch, z = Math.cos(a) * r * e; L.v(mad(mad2(c, S, x, F, z), u, -r * dome * (0.75 + 0.5 * j) * e), glow ? mix3(C(st.c1 + dc), st.glow, 0.7) : C(st.c1 + dc + (st.rim || 0) + 0.12 * (j - 0.5) - (lobes && i & 1 ? 0.2 : 0)), lobes && i & 1 ? ao * 0.8 : ao, st.flex, st.gloss, glow); }
  for (let i = 0; i < k; i++) L.t(m, i0 + i, i0 + (i + 1) % k);
}
// turned about its own axis: prof(v) -> [radius, height] in units of len, closed at both ends unless mouth. warp(v, a) -> radius factor
export function turned(L, p, d, len, prof, n, { C, c0 = 0.3, c1 = 0.8, a0 = 0.6, a1 = 1, gloss = 0.1, flex = 0, mouth = false, cone = false, sides = 0, warp = null, glow = null, col = null, foot = false }) {
  if (n < 6 && !cone) { const S = across(d), F = cross(d, S), q = prof(0.5), b = prof(0), t = prof(1); for (let i = 0; i < Math.min(2, Math.max(1, n >> 1)); i++) { const e = i ? F : S, x = L.v(mad(p, d, b[1] * len), C(c0), a0, 0, gloss), l = L.v(mad2(p, d, q[1] * len, e, -q[0] * len * 1.05), C((c0 + c1) / 2), 0.9, flex / 2, gloss), r = L.v(mad2(p, d, q[1] * len, e, q[0] * len * 1.05), C((c0 + c1) / 2), 0.9, flex / 2, gloss), y = L.v(mad(p, d, t[1] * len), C(c1), a1, flex, gloss, glow ? glow(1) : 0); L.q(x, r, y, l); } return; }
  len *= 1 + (L.fat - 1) * 0.3; const s = cone ? sides : sides ? Math.max(3, Math.min(sides, n >> 1)) : (n < 16 ? 3 : n < 28 ? 4 : n < 50 ? 5 : n < 90 ? 6 : n < 160 ? 8 : 10), ends = (mouth ? 0 : 1) + (foot ? 0 : 1), k = cone ? 1 : Math.max(mouth && foot ? 2 : 1, Math.floor((n / s - ends) / 2) + 1), S = across(d), F = cross(d, S);
  const Q = (v, a) => { const [r, y] = prof(v), w = r * (warp ? warp(v, a) : 1) * len * (s < 7 ? WIDER[s] : 1); return mad(mad2(p, S, Math.cos(a) * w, F, Math.sin(a) * w), d, y * len); }, cc = (v, a) => (col ? col(v, a) : C(lerp(c0, c1, v)));
  const tot = k - 1 + ends || 1; let prev = null;
  if (!foot) { const q = prof(0); prev = L.v(mad(p, d, q[1] * len), cc(0, 0), a0, 0, gloss, glow ? glow(0) : 0); }
  for (let j = 0; j < k; j++) {
    const v = (j + (foot ? 0 : 1)) / tot, row = L.n; for (let i = 0; i < s; i++) { const a = i / s * TAU; L.v(Q(v, a), cc(v, a), lerp(a0, a1, v), flex * v, gloss, glow ? glow(v, a) : 0); }
    if (prev !== null) { if (j === 0) for (let i = 0; i < s; i++) L.t(prev, row + (i + 1) % s, row + i); else for (let i = 0; i < s; i++) L.q(prev + i, prev + (i + 1) % s, row + (i + 1) % s, row + i); }
    prev = row;
  }
  if (!mouth) { const q = prof(1), e = L.v(mad(p, d, q[1] * len), cc(1, 0), a1, flex, gloss, glow ? glow(1, 0) : 0); for (let i = 0; i < s; i++) L.t(prev + i, prev + (i + 1) % s, e); }
}
// a hard crystal: flat faces, an uneven point. 3 triangles a side (or 2, or 1 when there are few)
export function shard(L, p, d, len, r, n, { C, c0 = 0.2, c1 = 0.9, a0 = 0.45, gloss = 0.8, sides = 6, tip = 0.25, glow = 0, gc = null, skew = 0.3, seed = 1, flex = 0, taper = 0.85, veil = 0 }) {
  const s = Math.min(sides, n >= 9 ? (n / 3) | 0 : 3), S = across(d), F = cross(d, S), end = mad(mad2(p, S, r * skew * Math.sin(seed * 5.1), F, r * skew * Math.cos(seed * 7.7)), d, len), A = [], B = [];
  const hard = n >= 9; for (let i = 0; i < s; i++) { const a = (i + 0.13 * Math.sin(seed * 3 + i * 2.1)) / s * TAU, w = r * (0.82 + 0.3 * Math.abs(Math.sin(seed * 9.1 + i * 1.7))), x = Math.cos(a) * w, z = Math.sin(a) * w, y = len * (1 - tip * (0.7 + 0.6 * Math.abs(Math.sin(seed * 2.3 + i * 2.9)))); A.push(mad2(p, S, x, F, z)); B.push(mad(mad2(p, S, x * taper, F, z * taper), d, y)); }
  for (let i = 0; i < s; i++) {
    const j = (i + 1) % s, f = 0.16 * Math.sin(seed * 11 + i * 2.6), g1 = glow * 0.5, base = gc ? mix3(C(c0 + f), gc, 0.4 * glow > 0.4 ? 0.4 : 0.4 * glow) : C(c0 + f);
    if (!hard) { L.facet([A[i], A[j], end], C((c0 + c1) / 2 + f), [a0, a0, 1], gloss, glow * 0.4, flex); continue; }
    const k = L.n; L.v(A[i], base, a0, 0, gloss, glow); L.v(A[j], base, a0, 0, gloss, glow); L.v(B[j], C(c1 - 0.15 + f), 0.95, flex, gloss, g1 * veil); L.v(B[i], C(c1 - 0.15 + f), 0.95, flex, gloss, g1 * veil); L.q(k, k + 1, k + 2, k + 3);
    L.facet([B[i], B[j], end], C(c1 + f * 0.6), 1, gloss, g1 * veil, flex);
  }
}
// a stem as a strip that bows, and stays seen from most sides: points along it, width at the foot and at the end
export function strip(L, P, w0, w1, st, c0, c1, glow = 0) { const K = P.length - 1; let a = -1, b = -1, was = null; for (let j = 0; j <= K; j++) { const t = j / K, A = P[Math.max(0, j - 1)], B = P[Math.min(K, j + 1)], S = norm(cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [0.71, 0.05, -0.7])), w = lerp(w0, w1, t), c = st.leaf(lerp(c0, c1, t)); if (was && S[0] * was[0] + S[1] * was[1] + S[2] * was[2] < 0) for (let i = 0; i < 3; i++) S[i] = -S[i]; was = S; if (j === K) { L.q(a, b, L.edge(L.v(P[j], c, 1, 0, 0, glow), S, 1, 0, w0), L.edge(L.v(P[j], c, 1, 0, 0, glow), S, -1, 0, w0)); break; } const x = L.edge(L.v(mad(P[j], S, -w), c, lerp(0.5, 1, t)), S, -1, w, w0), y = L.edge(L.v(mad(P[j], S, w), c, lerp(0.5, 1, t)), S, 1, w, w0); if (j) L.q(a, b, y, x); a = x; b = y; } }
// spend n triangles on parts by weight; each is { w, min, max, pri, draw(L, n) }. When there are too few to go round
// the least go without (lowest pri); what a part leaves over goes to the heavier ones after it.
export function spend(L, parts, n) {
  const on = parts.filter((p) => p.w > 0).sort((a, b) => (b.pri ?? 1) - (a.pri ?? 1) || b.w - a.w); let base = 0, W = 0, left = n; for (const p of on) base += p.min || 1;
  while (on.length > 1 && base > n) base -= on.pop().min || 1;
  on.sort((a, b) => (a.max || 1e9) / a.w - (b.max || 1e9) / b.w || a.w - b.w); for (const p of on) W += p.w;
  for (const p of on) { const m = p.min || 1, t = L.tris; base -= m; p.draw(L, Math.max(m, Math.min(p.max || 1e9, left - base, Math.floor(left * p.w / W)))); left -= L.tris - t; W -= p.w; while (L.K.length < L.n) L.K.push(p.wood ? 1 : 0); }
  return L;
}
