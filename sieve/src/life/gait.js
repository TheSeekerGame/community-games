// How living things carry themselves: bones without objects, legs that plant their feet, and
// the timing of steps. All in the creature's own space (feet at y = 0, facing +z), in flat
// arrays, nothing allocated once a creature exists.
//
// A bone is twelve numbers: its x, y and z axes and its origin. z runs along the bone.
//   Rig   the bones as they were when the skin was grown (shared by a species)
//   Pose  where they are now, and the small texture the shader reads them from
//   Walk  the legs: when each lifts, where it lands, what the body does meanwhile
import * as THREE from '../three.js';
import { clamp, TAU } from '../core/math.js';

export const MAX_BONES = 62;                                   // bones 62 and 63 of the texture carry the creature's state

export class Rig {
  constructor() { this.bind = []; this.parent = []; this.n = 0; }
  // origin p, along z, y as near as it can to `up`
  add(parent, p, z, up = [0, 1, 0]) {
    const l = Math.hypot(z[0], z[1], z[2]) || 1, zx = z[0] / l, zy = z[1] / l, zz = z[2] / l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx, k = Math.hypot(xx, xy, xz);
    if (k < 1e-4) { xx = 1; xy = 0; xz = 0; const d = zx; xx -= zx * d; xy -= zy * d; xz -= zz * d; k = Math.hypot(xx, xy, xz) || 1; }
    xx /= k; xy /= k; xz /= k;
    this.bind.push(xx, xy, xz, zy * xz - zz * xy, zz * xx - zx * xz, zx * xy - zy * xx, zx, zy, zz, p[0], p[1], p[2]); this.parent.push(parent);
    if (this.n >= MAX_BONES) throw new Error('too many bones'); return this.n++;
  }
  finish() {                                                   // rel: each bone as its parent sees it
    this.bind = new Float32Array(this.bind); this.rel = new Float32Array(this.n * 12); const B = this.bind, R = this.rel;
    for (let i = 0; i < this.n; i++) {
      const o = i * 12, q = this.parent[i] * 12; if (q < 0) { for (let k = 0; k < 12; k++) R[o + k] = B[o + k]; continue; }
      for (let c = 0; c < 4; c++) { const x = B[o + c * 3] - (c === 3 ? B[q + 9] : 0), y = B[o + c * 3 + 1] - (c === 3 ? B[q + 10] : 0), z = B[o + c * 3 + 2] - (c === 3 ? B[q + 11] : 0); for (let r = 0; r < 3; r++) R[o + c * 3 + r] = B[q + r * 3] * x + B[q + r * 3 + 1] * y + B[q + r * 3 + 2] * z; }
    }
    return this;
  }
}

export class Pose {
  constructor(rig) {
    this.rig = rig; this.cur = new Float32Array(rig.bind); this.sc = new Float32Array(rig.n * 3).fill(1);
    this.data = new Float32Array(16 * 16 * 4); this.info = this.data.subarray(62 * 16);
    this.tex = new THREE.DataTexture(this.data, 16, 16, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const me = this; this.skeleton = { boneTexture: this.tex, bones: [], update() {}, computeBoneTexture() {}, dispose() { me.tex.dispose(); } };
  }
  // bone i follows its parent, turned by yaw (toward +x), pitch (nose down) and roll
  turn(i, yaw, pitch, roll = 0) {
    const C = this.cur, R = this.rig.rel, o = i * 12, q = this.rig.parent[i] * 12;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    // Ry * Rx * Rz, columns
    const a0 = cy * cr + sy * sp * sr, a1 = cp * sr, a2 = -sy * cr + cy * sp * sr, b0 = -cy * sr + sy * sp * cr, b1 = cp * cr, b2 = sy * sr + cy * sp * cr, c0 = sy * cp, c1 = -sp, c2 = cy * cp;
    for (let r = 0; r < 3; r++) {                              // rel * rotation
      const x = R[o + r], y = R[o + 3 + r], z = R[o + 6 + r]; T[r] = x * a0 + y * a1 + z * a2; T[3 + r] = x * b0 + y * b1 + z * b2; T[6 + r] = x * c0 + y * c1 + z * c2; T[9 + r] = R[o + 9 + r];
    }
    if (q < 0) { for (let k = 0; k < 12; k++) C[o + k] = T[k]; return; }
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) C[o + c * 3 + r] = C[q + r] * T[c * 3] + C[q + 3 + r] * T[c * 3 + 1] + C[q + 6 + r] * T[c * 3 + 2] + (c === 3 ? C[q + 9 + r] : 0);
  }
  scale(i, x, y, z) { const S = this.sc; S[i * 3] = x; S[i * 3 + 1] = y; S[i * 3 + 2] = z; }
  // the bones' matrices into the texture
  write() {
    const C = this.cur, B = this.rig.bind, S = this.sc, D = this.data, n = this.rig.n;
    for (let i = 0; i < n; i++) {
      const o = i * 12, d = i * 16, s = i * 3, x = S[s], y = S[s + 1], z = S[s + 2], bx = B[o + 9], by = B[o + 10], bz = B[o + 11];
      for (let r = 0; r < 3; r++) {
        const X = C[o + r] * x, Y = C[o + 3 + r] * y, Z = C[o + 6 + r] * z, m0 = X * B[o] + Y * B[o + 3] + Z * B[o + 6], m1 = X * B[o + 1] + Y * B[o + 4] + Z * B[o + 7], m2 = X * B[o + 2] + Y * B[o + 5] + Z * B[o + 8];
        D[d + r] = m0; D[d + 4 + r] = m1; D[d + 8 + r] = m2; D[d + 12 + r] = C[o + 9 + r] - m0 * bx - m1 * by - m2 * bz;
      }
      D[d + 15] = 1;
    }
    this.rig.after?.(this); this.tex.needsUpdate = true;      // after: parts that were changed or doubled (beasts/graft.js)
  }
  // a point fixed to bone i in the bind pose (x, y, z), where it is now
  point(i, p, out) { const D = this.data, d = i * 16; for (let r = 0; r < 3; r++) out[r] = D[d + r] * p[0] + D[d + 4 + r] * p[1] + D[d + 8 + r] * p[2] + D[d + 12 + r]; return out; }
}
const T = new Float32Array(12);

// One leg: upper, lower and foot, three bones from `b`. The foot stands at F, the hip is given;
// knees bend toward `pole`. up3: which way the foot bone rises from the ground at rest.
// Writes the three bones into C (a rig's bind or a pose's cur).
export function solveLeg(C, b, hx, hy, hz, fx, fy, fz, leg, curl = 0) {
  const { l1, l2, l3, pole, up3 } = leg; let ax = hx - fx, ay = hy - fy, az = hz - fz, k = Math.hypot(ax, ay, az) || 1; const f = leg.follow;
  // the foot bone leans a little after the hip; curl folds it back as the foot is carried
  ax = up3[0] * (1 - f) + ax / k * f - leg.fwd[0] * curl; ay = up3[1] * (1 - f) + ay / k * f; az = up3[2] * (1 - f) + az / k * f - leg.fwd[2] * curl; k = l3 / (Math.hypot(ax, ay, az) || 1);
  ax = fx + ax * k; ay = fy + ay * k; az = fz + az * k;
  let dx = ax - hx, dy = ay - hy, dz = az - hz, d = Math.hypot(dx, dy, dz) || 1e-6; dx /= d; dy /= d; dz /= d;
  const far = (l1 + l2) * 0.9995, near = Math.abs(l1 - l2) + (l1 + l2) * 0.04; if (d > far) { d = far; ax = hx + dx * d; ay = hy + dy * d; az = hz + dz * d; } else if (d < near) d = near;
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c), q = pole[0] * dx + pole[1] * dy + pole[2] * dz;
  let nx = pole[0] - dx * q, ny = pole[1] - dy * q, nz = pole[2] - dz * q; k = Math.hypot(nx, ny, nz) || 1; nx /= k; ny /= k; nz /= k;
  const kx = hx + (dx * c + nx * s) * l1, ky = hy + (dy * c + ny * s) * l1, kz = hz + (dz * c + nz * s) * l1;
  const X = dy * nz - dz * ny, Y = dz * nx - dx * nz, Z = dx * ny - dy * nx;         // the hinge
  seg(C, b, hx, hy, hz, kx, ky, kz, X, Y, Z); seg(C, b + 1, kx, ky, kz, ax, ay, az, X, Y, Z); seg(C, b + 2, ax, ay, az, fx, fy, fz, X, Y, Z);
}
function seg(C, b, x0, y0, z0, x1, y1, z1, X, Y, Z) {
  let x = x1 - x0, y = y1 - y0, z = z1 - z0, k = Math.hypot(x, y, z) || 1; x /= k; y /= k; z /= k; const d = X * x + Y * y + Z * z; X -= x * d; Y -= y * d; Z -= z * d; k = Math.hypot(X, Y, Z) || 1; X /= k; Y /= k; Z /= k;
  const o = b * 12; C[o] = X; C[o + 1] = Y; C[o + 2] = Z; C[o + 3] = y * Z - z * Y; C[o + 4] = z * X - x * Z; C[o + 5] = x * Y - y * X; C[o + 6] = x; C[o + 7] = y; C[o + 8] = z; C[o + 9] = x0; C[o + 10] = y0; C[o + 11] = z0;
}

const FLAT = () => 0;
// The feet. legs: [{ bone, foot: [x, z], off, trot, l1.. }]; hip: height of the hips; stride: half of one; slow > 1 for what is huge.
// natural: seconds a step takes when it is in no hurry; walk, runs: speeds that suit these legs.
// ground(x, z) -> altitude of the ground there (creature space across, absolute height); alt: the creature's own.
export class Walk {
  constructor(legs, { hip, stride, slow = 1, lift = 0.16, g = 9 }) {
    const n = this.n = legs.length; this.legs = legs; this.hip = hip; this.stride = stride; this.lift = lift * hip; this.natural = 1.73 * Math.sqrt(hip / g) * slow; this.walk = 1.35 * stride / this.natural; this.runs = 4.2 * stride / this.natural; this.phase = 0;
    const A = () => new Float32Array(n); this.x = A(); this.z = A(); this.a = A(); this.sx = A(); this.sz = A(); this.sa = A(); this.ta = A(); this.t = A().fill(1); this.T = A().fill(1); this.up = A(); this.was = A(); this.last = A();
    this.down = 0; this.pitch = 0; this.roll = 0; this.bob = 0; this.lean = 0; this.steps = 0; this.landed = -1; this.placed = false;
  }
  place(ground = FLAT, spread = 0) { for (let i = 0; i < this.n; i++) { const f = this.legs[i].foot; this.x[i] = f[0]; this.z[i] = f[1] + (i % 2 ? -spread : spread); this.a[i] = this.ta[i] = ground(this.x[i], this.z[i]); this.t[i] = 1; } this.placed = true; }
  // v: m/s forward; w: turning, rad/s toward +x; tense 0..1 shortens the wait before a correction
  update(dt, v, w, alt = 0, ground = FLAT) {
    if (!this.placed) this.place(ground);
    const n = this.n, L = this.legs, sp = Math.abs(v) + Math.abs(w) * this.stride * 1.4, run = clamp((sp / (this.stride * 2 / this.natural) - 1.1) * 0.7, 0, 1), beta = n === 2 ? 0.62 - 0.14 * run : 0.70 - 0.2 * run;
    const half = this.stride * clamp(0.45 + sp * this.natural / (this.stride * 4), 0.45, 1), freq = sp > 1e-3 ? sp * beta / (2 * half) : 0, swing = freq > 0 ? clamp((1 - beta) / freq, this.natural * 0.22, this.natural * 0.62) : this.natural * 0.5, stand = freq > 0 ? Math.min(beta / freq * 0.5, this.natural * 2) : 0;
    this.phase = (this.phase + freq * dt) % 1; let air = 0; this.landed = -1;
    for (let i = 0; i < n; i++) if (this.t[i] < 1) air++;
    for (let i = 0; i < n; i++) {
      const F = L[i].foot, moving = freq > 0.02, p = (this.phase + L[i].off + (L[i].trot - L[i].off) * run) % 1, lifts = p >= beta && this.last[i] < beta; this.last[i] = p;
      // the ground slides back under a moving body
      let x = this.x[i], z = this.z[i];
      if (this.t[i] >= 1) { this.x[i] = x - w * z * dt; this.z[i] = z + w * x * dt - v * dt; }
      else { const a = this.sx[i], b = this.sz[i]; this.sx[i] = a - w * b * dt; this.sz[i] = b + w * a * dt - v * dt; }
      if (this.t[i] >= 1) {
        const ex = this.x[i] - F[0], ez = this.z[i] - F[1], e = Math.hypot(ex, ez), over = e > half * 1.7;
        if ((moving && lifts) || over || (!moving && e > this.stride * 0.22 && air < Math.max(1, n * 0.34))) {
          this.t[i] = 0; this.T[i] = swing * (over && !moving ? 0.6 : 1); this.sx[i] = this.x[i]; this.sz[i] = this.z[i]; this.sa[i] = this.a[i]; air++;
          this.ta[i] = ground(F[0] + w * F[1] * stand, F[1] + (v - w * F[0]) * stand);
        }
      }
      if (this.t[i] < 1) {
        const s = this.t[i] = Math.min(1, this.t[i] + dt / this.T[i]), k = s * s * (3 - 2 * s), tx = F[0] + w * F[1] * stand, tz = F[1] + (v - w * F[0]) * stand;
        this.x[i] = this.sx[i] + (tx - this.sx[i]) * k; this.z[i] = this.sz[i] + (tz - this.sz[i]) * k; const u = Math.sin(Math.PI * Math.pow(s, 0.8)); this.up[i] = u;
        this.a[i] = this.sa[i] + (this.ta[i] - this.sa[i]) * k + u * this.lift * (0.6 + 0.5 * run);
        if (s >= 1) { this.a[i] = this.ta[i] = ground(this.x[i], this.z[i]); this.up[i] = 0; this.steps++; this.landed = i; }
      } else this.up[i] = 0;
    }
    // what the body does: rides at the mean of its feet, tilts with them, rises over a standing leg
    let m = 0, fr = 0, bk = 0, fz = 0, bz = 0, fn = 0, bn = 0, lf = 0, rt = 0, u = 0, side = 0, wt = 0;
    for (let i = 0; i < n; i++) { const F = L[i].foot, y = this.ta[i] - alt; m += y; if (F[1] >= 0) { fr += y; fz += F[1]; fn++; } else { bk += y; bz += F[1]; bn++; } if (F[0] > 0) lf += y; else rt += y; u += this.up[i]; const on = 1 - this.up[i]; side += this.x[i] * on; wt += on; }
    const k = 1 - Math.exp(-dt * 3.5 / this.natural * 2), half2 = n / 2 || 1; this.down += (m / n - this.down) * k;
    const pitch = fn && bn ? -Math.atan2(fr / fn - bk / bn, Math.max(0.05, fz / fn - bz / bn)) : 0, roll = n > 1 ? Math.atan2(lf / half2 - rt / half2, Math.max(0.1, 2 * Math.abs(L[0].foot[0]) + this.hip * 0.1)) : 0;
    this.pitch += (clamp(pitch, -0.6, 0.6) - this.pitch) * k; this.roll += (clamp(roll, -0.3, 0.3) - this.roll) * k; this.bob += (u / n - this.bob) * Math.min(1, dt * 8 / this.natural); this.lean += ((wt > 0 ? side / wt : 0) - this.lean) * Math.min(1, dt * 5 / this.natural);
  }
}
export { TAU };
