// The cloak, the scarf and any ribbons: cloth, worked out on the CPU every frame in the
// Seeker's own frame. A 13 x 11 net of points hangs from under the mantle; it is pulled by
// weight, wind and the air we move through, held to its lengths, and pushed out of the body,
// the pack and the ground. What is drawn is finer: 61 x 20, smoothed through the net, with
// pipe folds that deepen where the cloth is gathered and vanish where it is stretched, so
// the same cloth hangs heavy at rest and opens flat like a wing. One draw call for all of it.
import * as THREE from '../three.js';
import { clamp, lerp, smooth, TAU } from '../core/math.js';
import { mix } from '../core/color.js';
import { B, BIND } from './rig.js';
import { mantle, mantleW, GOLD, GOLD1, GOLD2, GOLD3, GOLD4 } from './model.js';

const NU = 13, NV = 11, N = NU * NV, SU = 5, SV = 2, CU = (NU - 1) * SU + 1, J0 = 1, CV = (NV - 1 - J0) * SV + 1, ROWS = CV + 1;
const TH0 = 0.36, OPEN = 1.02, FOLDS = 10.5, H = 1 / 120;
const RXB = [0.170, 0.240, 0.284, 0.300, 0.306, 0.308, 0.310, 0.313, 0.318, 0.325, 0.334], RZB = [0.110, 0.148, 0.168, 0.178, 0.186, 0.194, 0.203, 0.212, 0.222, 0.232, 0.243];
const FULL = [1.0, 1.02, 1.06, 1.12, 1.18, 1.25, 1.32, 1.38, 1.44, 1.50, 1.56];          // more cloth than body, toward the hem
const NC = 7, NR = 10, RIBV = NR * 2 - 1;                      // up to seven ribbons of ten points
const len = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);        // Math.hypot is slow
const wave = (t, a, b, c) => Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.2;

// the ribbons: where they are tied (bone, place in the bind pose), segment length, width, colour, how light they are
export const SCARF = [
  { bone: 'chest', at: [0.080, 1.392, -0.142], seg: 0.080, w: 0.036, color: GOLD, end: GOLD2, light: 1.0 },
  { bone: 'chest', at: [0.030, 1.396, -0.150], seg: 0.047, w: 0.032, color: GOLD1, end: GOLD2, light: 1.1 },
];

export class Cloak {
  constructor(rig) {
    this.rig = rig; const F = Float32Array;
    this.x = new F(N * 3); this.q = new F(N * 3); this.nrm = new F(N * 3); this.amp = new F(N); this.tgt = new F(N * 3); this.bellA = new F(N * 3); this.bellB = new F(N * 3); this.bell = new F(N * 3); this.lv = new F(N); this.lu = new F(NV);
    this.pin = new F(N); this.free = new Uint8Array(N); this.acc = 0; this.openL = 0; this.openR = 0; this.left = 0; this.pulse = 0; this.cap = new F(13 * 9); this.nc = 0; this.first = true; this.grab = 0; this.vz = 0; this.vx = 0; this.vy = 0; this.pulseT = 9; this.W = new F(3); this.wavy = 1; this.t = 0;
    // the rest shape, closed and thrown open, and how the top is carried by the shoulders
    const th = (i, l, r) => lerp(TH0 + l * OPEN, TAU - TH0 - r * OPEN, i / (NU - 1)), VT = [0.24, 0.55, 0.88];
    this.top = []; const put = (list) => (b, w) => { if (w > 0.01) list.push([b, w]); };
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const k = j * NU + i, v = j / (NV - 1);
      for (const [arr, o] of [[this.bellA, 0], [this.bellB, 1]]) { const a = th(i, o, o), c = Math.cos(a); arr[k * 3] = Math.sin(a) * RXB[j]; arr[k * 3 + 1] = 1.315 - v * (0.985 + 0.055 * -c) + 0.012 * v * Math.sin(a * 2 + 1); arr[k * 3 + 2] = c * RZB[j] - 0.012; }
      if (j < 3) { const A = mantle(th(i, 0, 0), VT[j], -0.016), C = mantle(th(i, 1, 1), VT[j], -0.016), w = []; mantleW(A, put(w)); this.top.push({ A, C, w }); }
      this.pin[k] = j < 2 ? 1 : j === 2 ? 0.80 : 0;
    }
    for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NU; i++) { const k = j * NU + i; if (j < 2) { const a = this.top[k].A, b = this.top[k + NU].A; this.lv[k] = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } else this.lv[k] = (0.101 + 0.006 * -Math.cos(th(i, 0, 0))); }
    for (let j = 0; j < NV; j++) { let s = 0; for (let i = 0; i < NU - 1; i++) { const a = (j * NU + i) * 3, b = this.bellA; s += Math.hypot(b[a] - b[a + 3], b[a + 2] - b[a + 5]); } this.lu[j] = s / (NU - 1) * FULL[j]; }
    this.x.set(this.bellA); this.q.set(this.bellA);
    // ribbons
    this.rib = []; this.rx = new F(NC * NR * 3); this.rq = new F(NC * NR * 3);
    this.geometry = this._geometry(); this.setRibbons(SCARF);
  }

  _geometry() {
    const nv = CU * ROWS + NC * RIBV * 3, F = Float32Array, g = new THREE.BufferGeometry();
    this.P = new F(nv * 3); this.Nn = new F(nv * 3); this.C = new F(nv * 3); this.M = new Uint8Array(nv * 4); this.A = new F(nv * 2);
    // catmull-rom weights between net points, and the folds, once
    const cr = (n, s, from) => { const len = (n - 1 - from) * s + 1, I = new Uint8Array(len * 4), W = new F(len * 4); for (let a = 0; a < len; a++) { const x = from + a / s, i = Math.min(n - 2, Math.floor(x)), f = x - i, f2 = f * f, f3 = f2 * f, w = [(-f + 2 * f2 - f3) / 2, (2 - 5 * f2 + 3 * f3) / 2, (f + 4 * f2 - 3 * f3) / 2, (f3 - f2) / 2]; for (let k = 0; k < 4; k++) { I[a * 4 + k] = clamp(i - 1 + k, 0, n - 1); W[a * 4 + k] = w[k]; } } return [I, W]; };
    [this.ui, this.uw] = cr(NU, SU, 0); [this.vi, this.vw] = cr(NV, SV, J0); this.mid = new F(CU * NV * 7); this.fold = new F(CU * CV);
    const h = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
    for (let r = 0; r < CV; r++) for (let c = 0; c < CU; c++) {
      const u = c / (CU - 1), v = (r / SV + J0) / (NV - 1), x = u * FOLDS + 0.26 * Math.sin(u * 9 + 1) + 0.10 * Math.sin(v * 5 + u * 14), id = Math.floor(x), f = x - id - 0.5, big = lerp(h(id) > 0.45 ? 1 : 0.15, 0.70 + 0.5 * h(id + 9), smooth(0.35, 0.95, v)), edge = smooth(0, 0.03, u) * smooth(0, 0.03, 1 - u);
      this.fold[r * CU + c] = (1 - 4 * f * f) * big * edge * smooth(0.12, 0.62, v) + 0.05 * Math.sin(u * 61 + v * 9) * v;
    }
    const col = (o, c) => { this.C[o * 3] = c[0]; this.C[o * 3 + 1] = c[1]; this.C[o * 3 + 2] = c[2]; };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < CU; c++) {
      const o = r * CU + c, u = c / (CU - 1), rr = Math.min(r, CV - 1), v = (rr / SV + J0) / (NV - 1), f = this.fold[rr * CU + c]; let k = mix(GOLD, GOLD1, clamp(0.75 - f * 1.1, 0, 0.8));
      k = mix(k, GOLD3, 0.62 * smooth(0.62, 1.02, v + 0.05 * Math.sin(u * 23) + 0.04 * Math.sin(u * 51 + 2))); if (r >= CV - 2) k = mix(k, GOLD4, 0.35); if (c < 1 || c > CU - 2) k = mix(k, GOLD2, 0.6); if (r === ROWS - 1) k = GOLD4;
      col(o, k); this.A[o * 2] = u; this.A[o * 2 + 1] = r === ROWS - 1 ? 1.001 : v; this.M[o * 4] = 0; this.M[o * 4 + 1] = 0; this.M[o * 4 + 2] = 0; this.M[o * 4 + 3] = 255;
    }
    const idx = []; for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < CU - 1; c++) { const a = r * CU + c, b = a + 1, d = a + CU, e = d + 1; idx.push(a, d, e, a, e, b); }       // u runs left to right round the back: outward is counter-clockwise from outside
    this.cloakIdx = idx.length;
    for (let n = 0; n < NC; n++) for (let r = 0; r < RIBV - 1; r++) for (let c = 0; c < 2; c++) { const a = CU * ROWS + (n * RIBV + r) * 3 + c, b = a + 1, d = a + 3, e = d + 1; idx.push(a, e, d, a, b, e); }
    const at = (n, arr, s, norm = false) => { const t = new THREE.BufferAttribute(arr, s, norm); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t; };
    this.aP = at('position', this.P, 3); this.aN = at('normal', this.Nn, 3); this.aM = at('mat', this.M, 4, true); this.aC = at('color', this.C, 3); this.aA = at('aux', this.A, 2); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
    return g;
  }
  // replace the ribbons (the scarf's two ends first). Rebuilds only colours.
  setRibbons(list) {
    const keep = this.rib.length; this.rib = list.slice(0, NC).map((r) => ({ ...r, b: B[r.bone] }));
    this.rib.forEach((r, n) => { for (let i = 0; i < RIBV; i++) for (let c = 0; c < 3; c++) { const o = CU * ROWS + (n * RIBV + i) * 3 + c, k = mix(r.color, r.end || r.color, smooth(0.55, 1, i / (RIBV - 1))); this.C.set(c === 1 ? k : mix(k, GOLD4, 0.12), o * 3); this.A[o * 2] = 2.5; this.A[o * 2 + 1] = 0.3; this.M[o * 4 + 3] = 235; this.M[o * 4] = (r.glow || 0) * 64; } if (n >= keep) { this.first = true; } });
    this.aC.needsUpdate = this.aA.needsUpdate = this.aM.needsUpdate = true; this.geometry.setDrawRange(0, this.cloakIdx + this.rib.length * (RIBV - 1) * 12);
  }
  reset() { this.first = true; }
  // the note goes out through the cloth from the chest
  ring(k = 1) { this.pulse = k; this.pulseT = 0; }

  _caps() {                                                    // what the cloth lies on: capsules [a, b, radius, first row that meets it]
    const p = this.rig.p, q = this.cap, t = CT; let n = 0; const add = (ax, ay, az, bx, by, bz, r, row) => { q[n++] = ax; q[n++] = ay; q[n++] = az; q[n++] = bx - ax; q[n++] = by - ay; q[n++] = bz - az; q[n++] = r; q[n++] = row; q[n++] = 1 / ((bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2 + 1e-9); };
    const bone = (a, b, r, row, k = 1) => { a *= 3; b *= 3; add(p[a], p[a + 1], p[a + 2], p[a] + (p[b] - p[a]) * k, p[a + 1] + (p[b + 1] - p[a + 1]) * k, p[a + 2] + (p[b + 2] - p[a + 2]) * k, r, row); };
    for (const s of [0.055, -0.055]) { this.rig.at(t, 0, B.hips, s, 0.76, -0.005); this.rig.at(t, 3, B.chest, s * 1.1, 1.22, -0.012); add(t[0], t[1], t[2], t[3], t[4], t[5], 0.146, 1); }
    bone(B.thighL, B.shinL, 0.104, 3); bone(B.thighR, B.shinR, 0.104, 3); bone(B.shinL, B.footL, 0.082, 4); bone(B.shinR, B.footR, 0.082, 4); bone(B.footL, B.toeL, 0.062, 7); bone(B.footR, B.toeR, 0.062, 7);
    bone(B.armL, B.foreL, 0.082, 3); bone(B.armR, B.foreR, 0.082, 3); bone(B.foreL, B.handL, 0.084, 3, 1.58); bone(B.foreR, B.handR, 0.084, 3, 1.58);
    if (!this.rig.hide[B.pack]) { this.rig.at(t, 0, B.pack, 0.13, 1.03, -0.224); this.rig.at(t, 3, B.pack, -0.13, 1.03, -0.224); add(t[0], t[1], t[2], t[3], t[4], t[5], 0.060, 4); }
    this.nc = n / 9;
  }

  // env: { vel [x, z], vy, turn, wind [x,y,z], mode, groundY(x, z), seat (height or -1), open, grab, sub }
  update(dt, t, env) {
    this.t = t; const { x, q, top, rig, bell } = this, wat = env.mode === 'swim', W = this.W, k1 = 1 - Math.exp(-dt * 7);
    this.openL += ((env.openL ?? env.open) - this.openL) * k1; this.openR += (env.open - this.openR) * k1; this.grab += (env.grab - this.grab) * k1;
    for (let k = 0; k < top.length; k++) {                     // the top, carried by the shoulders
      const T = top[k], i = k % NU, o = i < NU / 2 ? this.openL : this.openR, a = T.A, c = T.C, px = a[0] + (c[0] - a[0]) * o, py = a[1] + (c[1] - a[1]) * o, pz = a[2] + (c[2] - a[2]) * o; let X = 0, Y = 0, Z = 0; const m = rig.m;
      for (const [b, w] of T.w) { const j = b * 16; X += w * (m[j] * px + m[j + 4] * py + m[j + 8] * pz + m[j + 12]); Y += w * (m[j + 1] * px + m[j + 5] * py + m[j + 9] * pz + m[j + 13]); Z += w * (m[j + 2] * px + m[j + 6] * py + m[j + 10] * pz + m[j + 14]); }
      this.tgt[k * 3] = X; this.tgt[k * 3 + 1] = Y; this.tgt[k * 3 + 2] = Z;
    }
    for (let k = 0; k < N; k++) { const o = k % NU < NU / 2 ? this.openL : this.openR, a = k * 3; for (let j = 0; j < 3; j++) bell[a + j] = this.bellA[a + j] + (this.bellB[a + j] - this.bellA[a + j]) * o; }
    if (env.mode === 'sit' || env.mode === 'knocked') { const g = env.open; for (let j = 3; j < NV; j++) { const f = Math.min(1, (j - 2) / 5), R = lerp(0.31, 0.47, f) + 0.018 * Math.max(0, j - 7); for (let i = 0; i < NU; i++) { const a = (j * NU + i) * 3, th = lerp(TH0 + 0.25 + g * 0.9 * f, TAU - TH0 - 0.25 - g * 0.9 * f, i / (NU - 1)); bell[a] = Math.sin(th) * R; bell[a + 2] = Math.cos(th) * R * 0.92 - 0.02 + 0.06 * f; } } }
    this._caps(); const fresh = this.first;
    if (fresh) { this.vx = env.vel[0]; this.vz = env.vel[1]; this.vy = env.vy; const h = rig.p, i = B.hips * 3; for (let k = 0; k < N; k++) { x[k * 3] = bell[k * 3] + h[i]; x[k * 3 + 1] = Math.max(0.02, bell[k * 3 + 1] + h[i + 1] - 0.88); x[k * 3 + 2] = bell[k * 3 + 2] + h[i + 2]; } for (let k = 0; k < top.length * 3; k++) x[k] = this.tgt[k]; q.set(x); this.rib.forEach((r, n) => { rig.at(CT, 0, r.b, ...r.at); for (let i = 0; i < NR; i++) { const o = (n * NR + i) * 3; this.rx[o] = CT[0]; this.rx[o + 1] = CT[1] - i * r.seg * 0.7; this.rx[o + 2] = CT[2] - i * r.seg * 0.7; } }); this.rq.set(this.rx); this.first = false; }
    // steps of 1/120 s: at most four, whatever the frame took
    this.left = Math.min(this.left + dt, H * 4.5); let steps = Math.floor(this.left / H); this.left -= steps * H; if (fresh) steps = 60; if (!steps) return this._draw(t, env);
    const ds = fresh ? 1e9 : steps * H, ax = clamp((env.vel[0] - this.vx) / ds, -30, 30), az = clamp((env.vel[1] - this.vz) / ds, -30, 30), ay = clamp((env.vy - this.vy) / ds, -40, 40); this.vx = env.vel[0]; this.vz = env.vel[1]; this.vy = env.vy; this.pulseT += steps * H;
    for (let s = 0; s < steps; s++) { const T = t - (steps - 1 - s) * H, g = 0.72 + 0.42 * wave(T, 1.13, 2.71, 0.47); W[0] = env.wind[0] * g - env.vel[0]; W[1] = (env.wind[1] || 0) * g - (wat ? env.vy : clamp(env.vy * 0.55, -4.2, 4.2)); W[2] = env.wind[2] * g - env.vel[1]; this._step(T, env, wat, ax, ay, az); this._ribbons(T, env, wat, ax, ay, az); }
    this._draw(t, env);
  }

  _step(t, env, wat, ax, ay, az) {
    const { x, q, nrm, pin, tgt, lv, lu, cap, W, bell, free } = this, hh = H * H, ws = len(W[0], W[1], W[2]), turn = env.turn * H, c0 = Math.cos(turn), s0 = Math.sin(turn);
    // the air: along the cloth it drags, against its face it pushes
    const kt = (wat ? 5 : 1.15) * Math.pow(ws, 0.35), kn = wat ? 6 : 2.1, G = wat ? (env.sub ? -0.2 : -0.6) : -9.8, dm = wat ? 0.975 : 0.9925, stand = env.mode === 'foot', hp = this.rig.p, hi = B.hips * 3, bx = hp[hi], by = hp[hi + 1] - 0.88, bz = hp[hi + 2], low = env.mode === 'sit' || env.mode === 'seat' || env.mode === 'knocked', KB = env.mode === 'sit' ? 22 : env.mode === 'knocked' ? 12 : stand ? 15 * (1 - smooth(1.2, 4.0, ws)) + 1.0 : env.mode === 'climb' ? 5 : 0, fl = Math.min(ws, 14) * (wat ? 0.25 : env.mode === 'glide' ? 0.40 : 0.95), puff = env.mode === 'fall' ? clamp(W[1], 0, 5) * 2.2 : 0, pu = this.pulseT < 1.2 ? this.pulse : 0;
    for (let j = 1; j < NV; j++) for (let i = 0; i < NU; i++) {
      const k = j * NU + i, a = k * 3; let X = x[a], Y = x[a + 1], Z = x[a + 2], QX = q[a], QY = q[a + 1], QZ = q[a + 2];
      if (turn) { let u = X * c0 - Z * s0; Z = X * s0 + Z * c0; X = u; u = QX * c0 - QZ * s0; QZ = QX * s0 + QZ * c0; QX = u; }                         // the frame turns: the cloth does not, until it is pulled
      const vx = X - QX, vy = Y - QY, vz = Z - QZ, rx = W[0] - vx / H, ry = W[1] - vy / H, rz = W[2] - vz / H, nx = nrm[a], ny = nrm[a + 1], nz = nrm[a + 2], v = j / (NV - 1), dn = rx * nx + ry * ny + rz * nz, sh = 0.35 + 0.65 * v, f = clamp(dn, -9, 9) * kn * sh * (0.25 + 0.085 * Math.abs(dn));
      const flap = fl * v * (Math.sin(t * (6.2 + ws * 0.55) - v * 5.2 + i * 0.55) * 0.75 + Math.sin(t * 9.7 - v * 8 + i * 1.3) * 0.35);
      let fx = f * nx + rx * kt * sh * 0.92 + flap * nx - ax * 0.85, fy = f * ny + ry * kt * sh * 0.92 + flap * ny + G - ay * 0.85, fz = f * nz + rz * kt * sh * 0.92 + flap * nz - az * 0.85;
      if (KB > 4) { const ex = bell[a] + bx - X, ey = low ? 0 : bell[a + 1] + by - Y, ez = bell[a + 2] + bz - Z, d2 = ex * ex + ey * ey + ez * ez; if (d2 > 0.15 && ws < 3) free[k] = 1; else if (d2 < 0.04) free[k] = 0; } else free[k] = 0;
      if (KB) { fx += (bell[a] + bx - X) * KB; fy += (bell[a + 1] + by - Y) * KB * 0.3 * (low ? 0 : 1); fz += (bell[a + 2] + bz - Z) * KB; }
      if (puff) { const l = len(X - bx, Z - bz) || 1; fx += (X - bx) / l * puff * v; fz += (Z - bz) / l * puff * v; }
      if (pu) { const w = this.pulseT * 3.2 - v, e = Math.exp(-w * w * 26) * 27 * pu, l = len(X, Z) || 1; fx += X / l * e; fz += Z / l * e; }
      if (wat) { const l = len(X - bx, Z - bz) || 1, u = Math.sin(t * 1.3 + i * 0.7 + v * 3) * 0.8; fx += (X - bx) / l * (0.9 + u); fz += (Z - bz) / l * 0.5; fy += u * 0.7; if (!env.sub && Y > 1.25) fy -= (Y - 1.25) * 60; }
      x[a] = X + vx * dm + clamp(fx, -70, 70) * hh; x[a + 1] = Y + vy * dm + clamp(fy, -70, 70) * hh; x[a + 2] = Z + vz * dm + clamp(fz, -70, 70) * hh; q[a] = X; q[a + 1] = Y; q[a + 2] = Z;
    }
    for (let a = 0; a < NU * 3; a++) { q[a] = x[a]; x[a] = tgt[a]; }
    for (let it = 0; it < 3; it++) {
      for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NU; i++) {                        // down the cloth: a fixed length
        const k = j * NU + i, a = k * 3, b = a + NU * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, l = lv[k]; let e = (d - l) / d; if (d < l) { if (low) continue; e *= 0.5; } const w = j === 0 ? 0 : 0.42, u = j === 0 ? 1 : 0.58;
        x[a] += dx * e * w; x[a + 1] += dy * e * w; x[a + 2] += dz * e * w; x[b] -= dx * e * u; x[b + 1] -= dy * e * u; x[b + 2] -= dz * e * u;
      }
      for (let j = 1; j < NV; j++) { const L = lu[j], S = L * 0.42; for (let i = 0; i < NU - 1; i++) {   // across it: may gather, may not stretch
        const a = (j * NU + i) * 3, b = a + 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; if (d < L && d > S) continue; const e = d > L ? (d - L) / d * 0.5 : (d - S) / d * 0.12;
        x[a] += dx * e; x[a + 1] += dy * e; x[a + 2] += dz * e; x[b] -= dx * e; x[b + 1] -= dy * e; x[b + 2] -= dz * e;
      } }
      if (it === 1) {
        if (!low) for (let j = 0; j < NV - 2; j++) for (let i = 0; i < NU; i++) { const a = (j * NU + i) * 3, b = a + NU * 6, L = lv[j * NU + i] * 1.62, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; if (d > L) continue; const e = (d - L) / d * 0.22; if (j) { x[a] += dx * e; x[a + 1] += dy * e; x[a + 2] += dz * e; } x[b] -= dx * e; x[b + 1] -= dy * e; x[b + 2] -= dz * e; }          // it is thick: it will not fold sharply
        for (let j = 1; j < NV; j++) for (let i = 1; i < NU - 1; i++) { const a = (j * NU + i) * 3, s = 0.05; for (let c = a; c < a + 3; c++) x[c] += ((x[c - 3] + x[c + 3]) * 0.5 - x[c]) * s; }
      }
    }
    // shoulders, pack, hands. (Cloth that has been thrown over an arm and hangs far from where it belongs slips back through it.)
    for (let k = NU; k < NU * 3; k++) { const a = k * 3, p = pin[k]; for (let j = 0; j < 3; j++) x[a + j] += (tgt[a + j] - x[a + j]) * p; }
    if (this.grab > 0.01) for (let sd = 0; sd < 2; sd++) { const h = (sd ? B.handR : B.handL) * 3, g = this.grab * 0.8; for (let j = 5; j < 7; j++) { const a = (j * NU + (sd ? NU - 1 : 0)) * 3, w = j === 5 ? g : g * 0.5; for (let c = 0; c < 3; c++) x[a + c] += (hp[h + c] - x[a + c]) * w; } }
    const nc = this.nc; for (let j = 1; j < NV; j++) for (let i = 0; i < NU; i++) {
      const k = j * NU + i, a = k * 3; let X = x[a], Y = x[a + 1], Z = x[a + 2], hit = 0;
      if (j > 1 || pin[k] < 0.8) for (let c = 0; c < nc; c++) {
        const o = c * 9; if (j < cap[o + 7] || (free[k] && c > 7 && c < 12)) continue; const dx = X - cap[o], dy = Y - cap[o + 1], dz = Z - cap[o + 2], ex = cap[o + 3], ey = cap[o + 4], ez = cap[o + 5], r = cap[o + 6]; let s = (dx * ex + dy * ey + dz * ez) * cap[o + 8]; s = s < 0 ? 0 : s > 1 ? 1 : s; const mx = dx - ex * s, my = dy - ey * s, mz = dz - ez * s, d2 = mx * mx + my * my + mz * mz;
        if (d2 < r * r) { const d = Math.sqrt(d2) + 1e-6, e = (r - d) / d; X += mx * e; Y += my * e; Z += mz * e; hit = 1; }
      }
      const gy = env.groundY(X, Z) + 0.014; if (Y < gy) { Y = gy; hit = 2; }
      if (env.seat > 0) { if (Z < 0.24 && Y < env.seat + 0.012) { Y = env.seat + 0.012; hit = 2; } if (Z < -0.215) { Z = -0.215; hit = 1; } }
      x[a] = X; x[a + 1] = Y; x[a + 2] = Z; if (hit) { const f = hit === 2 ? 0.5 : 0.12; q[a] += (X - q[a]) * f; q[a + 1] += (Y - q[a + 1]) * f; q[a + 2] += (Z - q[a + 2]) * f; }
    }
    // which way each point faces, and how gathered it is
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const k = j * NU + i, a = k * 3, l = (i ? k - 1 : k) * 3, r = (i < NU - 1 ? k + 1 : k) * 3, u = (j ? k - NU : k) * 3, d = (j < NV - 1 ? k + NU : k) * 3, ex = x[r] - x[l], ey = x[r + 1] - x[l + 1], ez = x[r + 2] - x[l + 2], fx = x[d] - x[u], fy = x[d + 1] - x[u + 1], fz = x[d + 2] - x[u + 2];
      let nx = fy * ez - fz * ey, ny = fz * ex - fx * ez, nz = fx * ey - fy * ex; const n = len(nx, ny, nz) + 1e-9; nrm[a] = nx / n; nrm[a + 1] = ny / n; nrm[a + 2] = nz / n;
      const c = clamp(len(ex, ey, ez) / (lu[j] * (i && i < NU - 1 ? 2 : 1)), 0.45, 1), A = Math.min(0.046, 0.062 * Math.sqrt(1 / c - 1)); this.amp[k] += (A - this.amp[k]) * 0.12;
    }
  }

  _ribbons(t, env, wat, ax, ay, az) {
    const x = this.rx, q = this.rq, W = this.W, ws = len(W[0], W[1], W[2]), hh = H * H, turn = env.turn * H, c0 = Math.cos(turn), s0 = Math.sin(turn), cap = this.cap, p = this.rig;
    p.at(CT, 6, B.chest, 0, 1.24, -0.22); p.at(CT, 9, B.head, 0, 1.52, -0.02);
    for (let n = 0; n < this.rib.length; n++) {
      const r = this.rib[n], o = n * NR * 3; p.at(CT, 0, r.b, r.at[0], r.at[1], r.at[2]); const kt = (wat ? 5 : 1.55 * r.light) * Math.pow(ws, 0.4), G = wat ? 0.3 : -9.8, lift = r.lift || 0;
      for (let i = 1; i < NR; i++) {
        const a = o + i * 3; let X = x[a], Y = x[a + 1], Z = x[a + 2], QX = q[a], QY = q[a + 1], QZ = q[a + 2]; if (turn) { let u = X * c0 - Z * s0; Z = X * s0 + Z * c0; X = u; u = QX * c0 - QZ * s0; QZ = QX * s0 + QZ * c0; QX = u; }
        const vx = X - QX, vy = Y - QY, vz = Z - QZ, s = i / (NR - 1), fw = Math.min(ws, 12) * s, a1 = Math.sin(t * (7.1 + n) - s * 7 + n * 2.1) * fw * 1.5, a2 = Math.sin(t * (5.3 + n * 0.7) - s * 5.5 + n) * fw * 1.4;
        q[a] = X; q[a + 1] = Y; q[a + 2] = Z; x[a] = X + vx * 0.985 + (clamp((W[0] - vx / H) * kt, -60, 60) + 0.9 * Math.sin(s * 6 + n * 2) + a1 * (Math.abs(W[2]) / (ws + 0.1)) - ax * 0.8) * hh; x[a + 1] = Y + vy * 0.985 + (G + lift + clamp((W[1] - vy / H) * kt, -60, 60) + a2 - ay * 0.8) * hh; x[a + 2] = Z + vz * 0.985 + (clamp((W[2] - vz / H) * kt, -60, 60) + a1 * (Math.abs(W[0]) / (ws + 0.1)) - az * 0.8) * hh;
      }
      x[o] = CT[0]; x[o + 1] = CT[1]; x[o + 2] = CT[2]; q[o] = x[o]; q[o + 1] = x[o + 1]; q[o + 2] = x[o + 2];
      for (let it = 0; it < 3; it++) for (let i = 1; i < NR; i++) {
        const a = o + i * 3, b = a - 3, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, e = (d - r.seg) / d, w = i === 1 ? 0 : 0.4, u = 1 - w; x[b] += dx * e * w; x[b + 1] += dy * e * w; x[b + 2] += dz * e * w; x[a] -= dx * e * u; x[a + 1] -= dy * e * u; x[a + 2] -= dz * e * u;
      }
      for (let i = 1; i < NR; i++) {                            // over the pack and the back, not through them
        const a = o + i * 3; for (let c = 0; c < 2; c++) { const k = c ? 9 : 6, R = c ? 0.17 : p.hide[B.pack] ? 0.05 : 0.185, dx = x[a] - CT[k], dy = x[a + 1] - CT[k + 1], dz = x[a + 2] - CT[k + 2], d = len(dx, dy, dz) + 1e-6; if (d < R) { const e = (R - d) / d; x[a] += dx * e; x[a + 1] += dy * e; x[a + 2] += dz * e; } }
        for (let c = 0; c < 2; c++) { const k = c * 9, dx = x[a] - cap[k], dy = x[a + 1] - cap[k + 1], dz = x[a + 2] - cap[k + 2], ex = cap[k + 3], ey = cap[k + 4], ez = cap[k + 5], s = clamp((dx * ex + dy * ey + dz * ez) / (ex * ex + ey * ey + ez * ez), 0, 1), mx = dx - ex * s, my = dy - ey * s, mz = dz - ez * s, d = len(mx, my, mz) + 1e-6, R = 0.19; if (d < R) { const e = (R - d) / d; x[a] += mx * e; x[a + 1] += my * e; x[a + 2] += mz * e; } }
        const g = env.groundY(x[a], x[a + 2]) + 0.03; if (x[a + 1] < g) x[a + 1] = g;
      }
    }
  }

  // the net to the drawn cloth
  _draw(t, env) {
    const { x, nrm, amp, mid, ui, uw, vi, vw, P, Nn, fold, M } = this;
    for (let j = 0; j < NV; j++) for (let c = 0; c < CU; c++) {
      const w = c * 4, o = (j * CU + c) * 7; let X = 0, Y = 0, Z = 0, A = 0, B1 = 0, C1 = 0, D = 0;
      for (let k = 0; k < 4; k++) { const n = j * NU + ui[w + k], a = n * 3, f = uw[w + k]; X += x[a] * f; Y += x[a + 1] * f; Z += x[a + 2] * f; A += nrm[a] * f; B1 += nrm[a + 1] * f; C1 += nrm[a + 2] * f; D += amp[n] * f; }
      mid[o] = X; mid[o + 1] = Y; mid[o + 2] = Z; mid[o + 3] = A; mid[o + 4] = B1; mid[o + 5] = C1; mid[o + 6] = D;
    }
    let k = 0, n = 0; for (let r = 0; r < CV; r++) {
      const w = r * 4, wa = vw[w], wb = vw[w + 1], wc = vw[w + 2], wd = vw[w + 3], sh = (0.42 + 0.58 * smooth(0.02, 0.26, r / (CV - 1))) * 255; let a = vi[w] * CU * 7, b = vi[w + 1] * CU * 7, c = vi[w + 2] * CU * 7, d = vi[w + 3] * CU * 7;
      for (let i = 0; i < CU; i++) {
        const f = fold[n], D = mid[a + 6] * wa + mid[b + 6] * wb + mid[c + 6] * wc + mid[d + 6] * wd, h = f * D * 1.15; let ao = (0.55 - f) * D * 26; ao = ao < 0 ? 0 : ao > 0.6 ? 0.6 : ao;
        P[k] = (mid[a] + mid[a + 3] * h) * wa + (mid[b] + mid[b + 3] * h) * wb + (mid[c] + mid[c + 3] * h) * wc + (mid[d] + mid[d + 3] * h) * wd;
        P[k + 1] = (mid[a + 1] + mid[a + 4] * h) * wa + (mid[b + 1] + mid[b + 4] * h) * wb + (mid[c + 1] + mid[c + 4] * h) * wc + (mid[d + 1] + mid[d + 4] * h) * wd;
        P[k + 2] = (mid[a + 2] + mid[a + 5] * h) * wa + (mid[b + 2] + mid[b + 5] * h) * wb + (mid[c + 2] + mid[c + 5] * h) * wc + (mid[d + 2] + mid[d + 5] * h) * wd;
        M[n * 4 + 3] = (1 - ao) * sh; k += 3; n++; a += 7; b += 7; c += 7; d += 7;
      }
    }
    for (let r = 0; r < CV; r++) for (let i = 0; i < CU; i++) {
      const k = r * CU + i, l = (i ? k - 1 : k) * 3, q = (i < CU - 1 ? k + 1 : k) * 3, u = (r ? k - CU : k) * 3, d = (r < CV - 1 ? k + CU : k) * 3, ex = P[q] - P[l], ey = P[q + 1] - P[l + 1], ez = P[q + 2] - P[l + 2], fx = P[d] - P[u], fy = P[d + 1] - P[u + 1], fz = P[d + 2] - P[u + 2];
      const nx = fy * ez - fz * ey, ny = fz * ex - fx * ez, nz = fx * ey - fy * ex, n = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9), a = k * 3; Nn[a] = nx * n; Nn[a + 1] = ny * n; Nn[a + 2] = nz * n;
    }
    for (let i = 0; i < CU; i++) { const a = ((CV - 1) * CU + i) * 3, b = a - CU * 3, o = a + CU * 3; for (let c = 0; c < 3; c++) { P[o + c] = P[a + c] - Nn[a + c] * 0.011 + (P[b + c] - P[a + c]) * 0.14; Nn[o + c] = Nn[a + c] * 0.3 + (P[a + c] - P[b + c]) * 14; } M[((CV) * CU + i) * 4 + 3] = 120; }
    // ribbons: a strip whose width is carried down the chain from the shoulders
    const R = this.rx, X0 = CT; this.rig.at(X0, 0, B.chest, 1, 1.2, 0); this.rig.at(X0, 3, B.chest, 0, 1.2, 0);
    for (let n = 0; n < this.rib.length; n++) {
      const rb = this.rib[n], o = n * NR * 3; let sx = X0[0] - X0[3], sy = X0[1] - X0[4], sz = X0[2] - X0[5];
      for (let i = 0; i < RIBV; i++) {
        const h = i >> 1, odd = i & 1, a = o + h * 3, b = Math.min(NR - 1, h + 1) * 3 + o, z = Math.max(0, h - 1) * 3 + o, e = Math.min(NR - 1, h + 2) * 3 + o; let px, py, pz, tx, ty, tz;
        if (odd) { px = (R[a] + R[b]) * 0.5625 - (R[z] + R[e]) * 0.0625; py = (R[a + 1] + R[b + 1]) * 0.5625 - (R[z + 1] + R[e + 1]) * 0.0625; pz = (R[a + 2] + R[b + 2]) * 0.5625 - (R[z + 2] + R[e + 2]) * 0.0625; tx = R[b] - R[a]; ty = R[b + 1] - R[a + 1]; tz = R[b + 2] - R[a + 2]; } else { px = R[a]; py = R[a + 1]; pz = R[a + 2]; tx = R[b] - R[z]; ty = R[b + 1] - R[z + 1]; tz = R[b + 2] - R[z + 2]; }
        let l = 1 / (len(tx, ty, tz) + 1e-9); tx *= l; ty *= l; tz *= l; let d = sx * tx + sy * ty + sz * tz; sx -= tx * d; sy -= ty * d; sz -= tz * d; l = 1 / (len(sx, sy, sz) + 1e-9); sx *= l; sy *= l; sz *= l;
        const s = i / (RIBV - 1), tw = (0.55 * Math.sin(t * 1.7 - s * 4.5 + n * 2) + 0.75 * Math.sin(s * 5.5 + n * 1.3)) * s, ct = Math.cos(tw), st = Math.sin(tw), nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx, ux = sx * ct + nx * st, uy = sy * ct + ny * st, uz = sz * ct + nz * st, mx = nx * ct - sx * st, my = ny * ct - sy * st, mz = nz * ct - sz * st;
        const w = rb.w * (rb.feather ? Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + s * 0.94)), 0.7) : (0.62 + 0.38 * smooth(0, 0.25, s)) * (1 - 0.18 * s)), cup = w * (rb.feather ? 0.28 : 0.55 + 0.25 * Math.sin(s * 9 + n)); let v = CU * ROWS + (n * RIBV + i) * 3;
        for (let c = -1; c <= 1; c++, v++) { const k = v * 3, u = c * w, q = c ? -cup * 0.5 : cup * 0.5; P[k] = px + ux * u + mx * q; P[k + 1] = py + uy * u + my * q + (i === RIBV - 1 && c ? c * 0.012 : 0); P[k + 2] = pz + uz * u + mz * q; Nn[k] = mx + ux * c * 0.45; Nn[k + 1] = my + uy * c * 0.45; Nn[k + 2] = mz + uz * c * 0.45; }
      }
    }
    this.aP.needsUpdate = this.aN.needsUpdate = this.aM.needsUpdate = true;
  }
  // a place on the hem (0..1 round it), for what falls from it
  hem(u, o, i = 0, v = 1) { const c = Math.round(clamp(u, 0, 1) * (CU - 1)), r = Math.round(clamp(v, 0, 1) * (CV - 1)), a = (r * CU + c) * 3; o[i] = this.P[a]; o[i + 1] = this.P[a + 1]; o[i + 2] = this.P[a + 2]; return o; }
}
const CT = new Float64Array(12);
