// How the Seeker moves. Nothing is keyframed: a pose is ~70 numbers worked out every frame
// from what the body is doing, and the rig (rig.js) solves the limbs from them.
//  - Feet on the ground are planted: their place is kept in the world while the body passes
//    over them, so there is no skating at any speed, in turns or while stopping.
//  - When what the body is doing changes, the difference between the old pose and the new one
//    is kept and let die away on a critically damped spring: every change is smooth, and
//    nothing lags while it is not changing.
// Units: meters, radians. Arms are given from the shoulder as (out, up, forward).
import { clamp, lerp, smooth, damp, TAU } from '../core/math.js';
import { Rng } from '../core/hash.js';
import { B, NB, UP, FORE, THIGH, SHIN, ANKLE, BALL, BIND, orient } from './rig.js';

const SIDE_KEYS = ['x', 'y', 'z', 'px', 'py', 'pz', 'sh', 'rw', 'rx', 'ry', 'rz', 'gw', 'gx', 'gy', 'gz', 'c', 'fx', 'fy', 'fz', 'fp', 'ft', 'tb', 'kx', 'ky', 'kz'];
const NS = SIDE_KEYS.length, HEAD_KEYS = ['hx', 'hy', 'hz', 'hrx', 'hry', 'hrz', 'srx', 'sry', 'srz', 'nrx', 'nry', 'nrz', 'fw', 'open'];
const [hx, hy, hz, hrx, hry, hrz, srx, sry, srz, nrx, nry, nrz, fw, open] = HEAD_KEYS.map((_, i) => i);
const L = HEAD_KEYS.length, R = L + NS, NP = L + NS * 2;
// offsets within a side: hand x y z (from the shoulder), elbow pole, shoulder raise, hand in the root's frame (weight, out, y, z),
// grip axis (weight, out, up, forward; in the root's frame), finger curl, foot (out, height, forward, pitch, turned out, toe bend), knee pole
const [X, Y, Z, PX, PY, PZ, SH, RW, RX, RY, RZ, GW, GX, GY, GZ, CURL, FX, FY, FZ, FP, FT, TB, KX, KY, KZ] = SIDE_KEYS.map((_, i) => i);
export const outOf = (O, right) => { const o = right ? R : L; return Math.max(O[o + GW], O[o + RW]); };      // is this hand out from under the cloak, 0..1
export const WATERLINE = 1.28;                                   // in 'swim' the water's surface is this far above the root (unless motion.under)

// the blows of a fight (game/fight.js): from which angle to which the blade runs (0 ahead, + left), how the plane leans, when it lands and when the arc is
// drawn (parts of the whole time; fight/fx.js draws the same arc), how much of it the hips and the chest turn, how low, how far bent, both hands on it
const BLOWS = { strike1: { a: -1.3, b: 1.3, tilt: 0.3, land: 0.154, end: 0.39, hip: 0.32, chest: 0.44, low: 0.09, lean: 0.14 }, strike2: { a: 1.4, b: -1.4, tilt: -0.25, land: 0.154, end: 0.39, hip: 0.28, chest: 0.48, low: 0.06, lean: 0.10 }, strike3: { a: -1.85, b: 1.85, tilt: 0.05, land: 0.103, end: 0.315, hip: 0.52, chest: 0.40, low: 0.20, lean: 0.30, both: 1 } };
const FIGHT = { strike1: 60, strike2: 60, strike3: 60, shoot: 48, dash: 42 };   // how fast what came before is forgotten when one of these begins: the blow lands after 0.06 s

const sin = Math.sin, cos = Math.cos, seg = (a, b, t) => smooth(a, b, t);
const wave = (t, a, b, c) => sin(t * a) * 0.5 + sin(t * b + 1.7) * 0.3 + sin(t * c + 4.1) * 0.2;            // slow, never quite repeating
const _k = new Float64Array(8);
function track(T, K) {                                          // [[time, a, b, c, ...], ...] eased between; values left in _k
  let i = 0; while (i < K.length - 2 && T > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], f = smooth(a[0], b[0], T); for (let k = 1; k < a.length; k++) _k[k - 1] = a[k] + (b[k] - a[k]) * f; return _k;
}

export class Animator {
  constructor(rig) {
    this.rig = rig; this.P = new Float32Array(NP); this.out = new Float32Array(NP); this.prev = new Float32Array(NP); this.off = new Float32Array(NP); this.vel = new Float32Array(NP);
    this.w = 9; this.key = ''; this.mode = ''; this.phase = 0; this.speed = 0; this.vx = 0; this.vz = 0; this.acc = 0; this.turn = 0; this.lean = 0; this.moving = false; this.still = 0; this.tm = 0; this.ta = 0;
    this.feet = [1, -1].map((s) => ({ s, on: true, x: s * 0.09, z: s * 0.02, yaw: s * 0.12, u: 0, w: 1, fx: 0, fz: 0, fyaw: 0, y: 0, pitch: 0, T: 0.32, h: 0, lift: 0 }));
    this.crouch = 0; this.crouchV = 0; this.pulse = 0; this.pulseT = 9; this.rng = new Rng(77, 'idle'); this.gaze = [0, 0]; this.gazeTo = [0, 0]; this.gazeT = 2; this.fidget = null; this.fidgetT = 0; this.nextFidget = 14;
    this.lookYaw = 0; this.lookPitch = 0; this.pack = [0, 0, 0, 0]; this.tip = [0, 0, 0, 0]; this.charm = [0, 0, 0, 0]; this.slope = [0, 0]; this.wind = [0, 0]; this.lastHy = 0; this.vyPrev = 0; this.groundAt = null; this.steps = [];
    this.guard = 0; this.fore = 1; this.wince = 0; this.fp = false; this.lastT = 0; this.S1 = new Float32Array(NS * 2); this.first = true; this.cap = 0; this.T6 = new Float64Array(16);
  }
  groundY(x, z) { return this.groundAt ? this.groundAt(x, z) : Math.tan(this.slope[0]) * z + Math.tan(this.slope[1]) * x; }

  // ---- little helpers that write into this.P
  arm(o, swing, out, bend, sh = 0) {                             // a hanging arm: swing forward, away from the body, elbow bent
    const P = this.P, a = swing, b = swing + bend, co = cos(out), so = sin(out);
    P[o + X] = so * (UP + FORE); P[o + Y] = -co * (UP * cos(a) + FORE * cos(b)); P[o + Z] = co * (UP * sin(a) + FORE * sin(b)); P[o + PX] = 0.35; P[o + PY] = -0.15; P[o + PZ] = -1; P[o + SH] = sh; P[o + RW] = 0; P[o + GW] = 0; P[o + CURL] = 0.42;
  }
  hand(o, x, y, z, px = 0.7, py = -0.8, pz = -0.4) { const P = this.P; P[o + X] = x; P[o + Y] = y; P[o + Z] = z; P[o + PX] = px; P[o + PY] = py; P[o + PZ] = pz; P[o + RW] = 0; }
  place(o, x, y, z, px = 0.7, py = -0.5, pz = -0.5, w = 1) { const P = this.P; P[o + RW] = w; P[o + RX] = x; P[o + RY] = y; P[o + RZ] = z; P[o + PX] = px; P[o + PY] = py; P[o + PZ] = pz; }
  grip(o, x, y, z, curl = 1.25, w = 1) { const P = this.P; P[o + GW] = w; P[o + GX] = x; P[o + GY] = y; P[o + GZ] = z; P[o + CURL] = curl; }
  foot(o, x, y, z, pitch = 0, yaw = 0.1, kx = 0.12, ky = 0, kz = 1) { const P = this.P; P[o + FX] = x; P[o + FY] = y; P[o + FZ] = z; P[o + FP] = pitch; P[o + FT] = yaw; P[o + KX] = kx; P[o + KY] = ky; P[o + KZ] = kz; P[o + TB] = 0; }

  // where the ankle is, given that the foot rolls over its ball (or lands on its heel)
  ankle(i, s) {
    const P = this.P, F = this.feet[i], o = i ? R : L, p = F.pitch, cp = cos(p), sp = sin(p), piv = p > 0 ? BALL : -0.045, low = p > 0 ? ANKLE - 0.028 : ANKLE, ay = low * cp + piv * sp + (p > 0 ? 0.028 : 0), az = piv - (piv * cp - low * sp), cy = cos(F.yaw), sy = sin(F.yaw);
    P[o + FX] = s * (F.x + az * sy); P[o + FZ] = F.z + az * cy; P[o + FY] = this.groundY(F.x, F.z) + ay + F.h; P[o + FP] = p - Math.atan(this.gradZ || 0) * (F.on ? 1 : 0.5); P[o + FT] = s * F.yaw; P[o + TB] = F.on && p > 0 ? -p : 0; P[o + KX] = 0.10; P[o + KY] = 0; P[o + KZ] = 1;
  }
  // a planted foot is a promise: the heel lifts, and then the hips sink, until the leg can keep it
  keep(dt) {
    const P = this.P, max = (THIGH + SHIN) * 0.982; let cap = 9;
    for (let i = 0; i < 2; i++) {
      const F = this.feet[i], s = F.s, o = i ? R : L; if (!F.on) continue; const jx = P[hx] + s * 0.086 * cos(P[hrz]), jy = 0.845 + P[hy] + s * 0.086 * sin(P[hrz]), jz = P[hz] - s * 0.086 * sin(P[hry]) - 0.035 * sin(P[hrx]); let k = 0;
      for (; k < 12; k++) { const a = s * P[o + FX] - jx, b = P[o + FY] - jy, c = P[o + FZ] - jz; if (a * a + b * b + c * c <= max * max || F.pitch < -0.02 || F.pitch > 1.15 || F.z > jz) break; F.pitch += 0.09; this.ankle(i, s); }
      const a = s * P[o + FX] - jx, c = P[o + FZ] - jz, h = Math.sqrt(Math.max(0.05, max * max - a * a - c * c)); cap = Math.min(cap, P[o + FY] + h - jy + P[hy]);
    }
    this.cap = cap < this.cap ? cap : damp(this.cap, cap, this.moving ? 6 : 9, dt); P[hy] = Math.min(P[hy], this.cap);
  }

  // ---- on foot
  walk(dt, t, m) {
    const P = this.P, v = this.speed, vx = this.vx, vz = this.vz, moving = this.moving = this.moving ? v > 0.10 : v > 0.22; this.still = moving ? 0 : this.still + dt;
    const f = 0.62 + 0.42 * Math.pow(Math.max(v, 0.25), 0.62), duty = 0.17 + 0.47 * Math.exp(-Math.max(0, v - 1) / 2.6), Tst = duty / f, Tsw = (1 - duty) / f, run = smooth(1.9, 3.8, v), go = smooth(0.08, 1.1, v), c0 = cos(this.turn * dt), s0 = sin(this.turn * dt);
    // the ground goes by under us
    for (const F of this.feet) { F.x -= vx * dt; F.z -= vz * dt; const x = F.x * c0 - F.z * s0, z = F.x * s0 + F.z * c0; F.x = x; F.z = z; F.yaw -= this.turn * dt; if (!F.on) { F.fx -= vx * dt; F.fz -= vz * dt; const a = F.fx * c0 - F.fz * s0, b = F.fx * s0 + F.fz * c0; F.fx = a; F.fz = b; F.fyaw -= this.turn * dt; } }
    if (moving && !this.was) { const dir = vz >= 0 ? 1 : -1, back = (this.feet[0].z - this.feet[1].z) * dir <= 0 ? 0 : 1; this.phase = back === 0 ? duty : duty + 0.5; for (const F of this.feet) if (!F.on) { F.w0 = 0; } }
    this.was = moving; if (moving) this.phase = (this.phase + f * dt) % 1;
    for (let i = 0; i < 2; i++) {
      const F = this.feet[i], s = F.s, ph = (this.phase + i * 0.5) % 1;
      if (moving) {
        const st = ph < duty;
        if (F.on && !st) { F.on = false; F.fx = F.x; F.fz = F.z; F.fyaw = F.yaw; F.idle = false; F.p0 = F.pitch; }
        if (!F.on && st && ph < duty * 0.6 && !F.idle) { F.on = true; F.x = F.lx; F.z = F.lz; F.yaw = F.lyaw; this.steps.push(s > 0); }
        if (!F.on && F.idle) { F.idle = false; F.fx = F.x; F.fz = F.z; F.p0 = F.pitch; }
        const u = F.on ? clamp(ph / duty, 0, 1) : 1, w = F.on ? 0 : clamp((ph - duty) / (1 - duty), 0, 1);
        const lz = vz * Tst * 0.5 + (vz > 0 ? 0.03 + 0.03 * run : 0), lx = s * lerp(0.082, 0.05, smooth(1, 4, v)) + vx * Tst * 0.5; F.lx = lx; F.lz = lz; F.lyaw = s * 0.09 + this.turn * Tst * 0.5;
        if (F.on) { F.pitch = lerp(-0.30, -0.08, run) * (1 - seg(0, 0.16, u)) * go + lerp(0.72, 1.02, run) * Math.pow(seg(0.48, 1.04, u), 1.3) * go; F.h = 0; F.roll = 1; }
        else {
          const w2 = w * w, w3 = w2 * w, h00 = 2 * w3 - 3 * w2 + 1, h10 = w3 - 2 * w2 + w, h01 = -2 * w3 + 3 * w2, h11 = w3 - w2, k = -Tsw * lerp(1, 0.55, run);   // leaves and meets the ground at the ground's own speed
          F.x = h00 * F.fx + h10 * vx * k + h01 * lx + h11 * vx * k; F.z = h00 * F.fz + h10 * vz * k + h01 * lz + h11 * vz * k; F.yaw = lerp(F.fyaw, F.lyaw, h01);
          F.h = go * (lerp(0.045, 0.05, run) * sin(Math.PI * w) + run * lerp(0.16, 0.30, smooth(3, 8, v)) * Math.pow(sin(Math.PI * Math.pow(w, 0.72)), 1.5)); F.pitch = lerp(lerp(F.p0, F.p0 + 0.45 * run, sin(Math.PI * Math.min(1, w * 1.3))), lerp(-0.30, -0.08, run) * go, seg(0.25, 0.95, w));
        }
      } else {
        const G = this.guard, ahead = s * this.fore, rx = s * (0.092 + 0.085 * G) + (s > 0 ? 0.004 : -0.006), rz = s * 0.022 + 0.235 * G * ahead, ry = s * 0.16 + (ahead < 0 ? s * 0.55 * G : 0), other = this.feet[1 - i];
        if (!F.on && !F.idle) { F.idle = true; F.w = 0; F.fx = F.x; F.fz = F.z; F.fyaw = F.yaw; F.h0 = F.h; F.p0 = F.pitch; F.T = 0.26 - 0.10 * G; }
        if (F.on) { F.pitch = damp(F.pitch, 0, 12, dt); F.h = 0; const e = Math.hypot(F.x - rx, F.z - rz), a = Math.abs(F.yaw - ry), far = this.still < 0.9 ? 0.07 : 0.11; if (other.on && (e > far || a > 0.42)) { F.on = false; F.idle = true; F.w = 0; F.fx = F.x; F.fz = F.z; F.fyaw = F.yaw; F.h0 = 0; F.p0 = F.pitch; F.T = 0.34 - 0.17 * G; } }
        if (!F.on) {
          F.w += dt / F.T; const q = Math.min(1, F.w), e = q * q * (3 - 2 * q), lead = this.turn * 0.12; F.x = lerp(F.fx, rx, e); F.z = lerp(F.fz, rz, e); F.yaw = lerp(F.fyaw, ry + lead, e); F.h = lerp(F.h0, 0, e) + 0.05 * sin(Math.PI * q); F.pitch = lerp(F.p0, 0, e) + 0.25 * sin(Math.PI * q);
          if (q >= 1) { F.on = true; F.h = 0; this.steps.push(s > 0); }
        }
      }
      this.ankle(i, s);
    }
    // hips, back, head
    const a = TAU * this.phase, mid = TAU * (this.phase - duty / 2), bob = cos(2 * mid), q = go, idle = 1 - go, br = sin(t * 1.55), wv = wave(t, 0.31, 0.47, 0.19);
    const low = this.low = damp(this.low || 0, Math.min(this.groundY(this.feet[0].x, this.feet[0].z), this.groundY(this.feet[1].x, this.feet[1].z), 0), moving ? 2.5 : 8, dt);
    P[hx] = q * lerp(0.020, 0.008, run) * cos(mid) + idle * 0.030 * wv; P[hy] = -0.016 + low * 0.85 + q * (lerp(-0.020, -0.062, run) + bob * lerp(0.016, -0.034, run)) - idle * 0.006 * Math.abs(wv); P[hz] = q * 0.01;
    const lean = clamp(0.022 * v + 0.0016 * v * v, 0, 0.30) * (vz >= 0 ? 1 : -0.5) + clamp(this.acc * 0.030, -0.16, 0.16);
    P[hrx] = 0.01 + lean; P[hry] = -q * lerp(0.13, 0.16, run) * cos(a) + idle * 0.05 * wv; P[hrz] = q * lerp(0.045, 0.03, run) * cos(mid) + idle * 0.045 * wv;
    P[srx] = 0.07 + 0.6 * lean + 0.012 * br * idle + run * 0.03 * bob; P[sry] = q * lerp(0.24, 0.34, run) * cos(a) - idle * 0.05 * wv; P[srz] = -P[hrz] * 0.9;
    P[nrx] = 0.05 - (P[hrx] + P[srx]) * 0.72 - 0.006 * br * idle; P[nry] = -(P[hry] + P[sry]) * 0.85; P[nrz] = -P[srz] * 0.2;
    // arms hang; they swing against the legs, bent when running
    const A = lerp(0.30, 0.74, run) * q, be = lerp(0.26, 1.42, run);
    for (let i = 0; i < 2; i++) { const o = i ? R : L, c = -cos(a - 0.25) * (i ? -1 : 1), sw = 0.10 * idle + 0.03 + A * c - run * 0.22 + 0.012 * br * idle; this.arm(o, sw, lerp(0.05, 0.08, q) + 0.05 * run, be + 0.22 * q * Math.max(0, c) + idle * 0.03 * br, 0.012 * br * idle + 0.03 * run); if (run > 0.3) P[o + CURL] = 0.9; }
    // lean into the turn, the slope and the wind
    const bank = clamp(this.turn * v * 0.055, -0.30, 0.30); P[hrz] -= bank * 0.7; P[srz] -= bank * 0.3; P[hx] += bank * 0.12;
    P[hrx] += clamp(this.slope[0], -0.7, 0.7) * 0.34 - this.wind[1] * 0.10; P[hrz] += clamp(this.slope[1], -0.6, 0.6) * 0.12 + this.wind[0] * 0.10; P[srx] += clamp(-this.wind[1], 0, 1) * 0.16; P[nrx] += clamp(-this.wind[1], 0, 1) * 0.16; P[hy] -= Math.abs(this.slope[0]) * 0.05;
    P[fw] = 0; P[open] = 0; this.keep(dt);
    // left alone: looks about, settles the strap
    if (idle > 0.9 && this.still > 1.5) this.idle(dt, t); else { this.gazeTo[0] = this.gazeTo[1] = 0; this.fidget = null; this.nextFidget = 9; }
  }
  idle(dt, t) {
    const P = this.P, r = this.rng; this.gazeT -= dt; if (this.gazeT < 0) { this.gazeT = r.range(2.5, 7); if (r.chance(0.35)) { this.gazeTo[0] = this.gazeTo[1] = 0; } else { this.gazeTo[0] = r.range(-0.85, 0.85); this.gazeTo[1] = r.range(-0.32, 0.20); } }
    this.nextFidget -= dt; if (!this.fidget && this.nextFidget < 0) { this.fidget = r.pick(['strap', 'strap', 'stretch']); this.fidgetT = 0; }
    if (this.fidget) {
      this.fidgetT += dt; const T = this.fidgetT;
      if (this.fidget === 'strap') { const w = seg(0, 0.7, T) * (1 - seg(2.2, 3.0, T)), tug = seg(1.0, 1.25, T) * (1 - seg(1.4, 1.8, T)), o = R; if (!this.held) { P[o + X] = lerp(P[o + X], -0.02, w); P[o + Y] = lerp(P[o + Y], -0.075 - tug * 0.03, w); P[o + Z] = lerp(P[o + Z], 0.185, w); P[o + PX] = lerp(P[o + PX], 0.8, w); P[o + PY] = lerp(P[o + PY], -0.7, w); P[o + PZ] = lerp(P[o + PZ], -0.2, w); this.grip(o, -0.3, 0.9, 0.1, 1.3, w * 0.8); } P[srz] += 0.05 * tug; P[SH + R] += 0.08 * tug; if (T > 3) { this.fidget = null; this.nextFidget = r.range(16, 34); } }
      else { const w = seg(0, 1.1, T) * (1 - seg(2.0, 3.2, T)); P[srx] -= 0.20 * w; P[nrx] -= 0.22 * w; for (const o of [L, R]) { P[o + Z] -= 0.07 * w; P[o + SH] += 0.12 * w; } if (T > 3.3) { this.fidget = null; this.nextFidget = r.range(20, 40); } }
    }
  }

  // ---- off the ground, in water, sitting
  fall(dt, t, m) {
    const P = this.P, vy = m.vy || 0, up = clamp(vy / 5, 0, 1), dn = clamp(-vy / 9, 0, 1), k = wave(t, 5.1, 6.7, 3.3) * (0.3 + dn);
    P[hx] = 0; P[hy] = -0.02; P[hz] = 0; P[hrx] = 0.10 + 0.012 * this.speed + 0.06 * dn; P[hry] = 0; P[hrz] = 0; P[srx] = 0.16 - 0.18 * dn; P[sry] = 0.10 * up; P[srz] = 0; P[nrx] = -0.12 + 0.36 * dn; P[nry] = 0; P[nrz] = 0; P[fw] = 1; P[open] = 0;
    for (const [o, s] of [[L, 1], [R, -1]]) { this.hand(o, lerp(0.20, 0.40, dn) + 0.02 * k, lerp(-0.42, 0.02 + 0.03 * k * s, dn) + up * 0.14, lerp(0.10, 0.02, dn) + up * 0.12 * s, 0.3, -0.5, -0.9); P[o + SH] = 0.05 + 0.22 * dn; P[o + GW] = 0; P[o + CURL] = 0.35; }
    this.foot(L, 0.09, -0.50 - 0.14 * dn, 0.20 - 0.06 * dn + 0.05 * k, 0.55, 0.08); this.foot(R, 0.09, -0.66 + 0.10 * dn, -0.16 + 0.06 * dn - 0.05 * k, 0.95, 0.08); P[L + TB] = P[R + TB] = 0.25;
  }
  glide(dt, t, m) {
    const P = this.P, b = clamp(this.turn * 0.55 + (m.lean || 0) * 0.5, -0.75, 0.75), fl = wave(t, 1.1, 1.9, 0.7), v = clamp(this.speed / 16, 0, 1), dive = clamp(-(m.vy || 0) / 14, -0.3, 0.6);
    P[hx] = 0; P[hy] = 0.12 + 0.03 * fl; P[hz] = -0.10; P[hrx] = 0.98 + 0.22 * v + dive * 0.5; P[hry] = b * 0.12; P[hrz] = -b * 0.9; P[srx] = -0.30; P[sry] = b * 0.16; P[srz] = -b * 0.12; P[nrx] = -0.52 - 0.1 * v - dive * 0.3; P[nry] = b * 0.35; P[nrz] = 0; P[fw] = 1; P[open] = 0;
    for (const [o, s] of [[L, 1], [R, -1]]) { const w = 0.03 * wave(t + s, 1.7, 2.9, 1.1); this.hand(o, 0.460, 0.10 + w - 0.05 * b * s, -0.02 + 0.03 * v - 0.06 * w, 0.15, -0.25, -1); P[o + SH] = 0.20; P[o + GW] = 0; P[o + CURL] = 1.1; }
    this.foot(L, 0.075, -0.770, -0.085 + 0.02 * fl, 1.05, 0.05); this.foot(R, 0.075, -0.745, -0.155 - 0.02 * fl, 1.15, 0.05); P[L + TB] = P[R + TB] = 0.3;
  }
  swim(dt, t, m) {
    const P = this.P, sub = m.sub || m.under ? 1 : 0, v = this.speed, go = smooth(0.15, 1.0, v); this.phase = (this.phase + dt * lerp(0.55, 0.62 + 0.10 * v, go)) % 1; const p = this.phase, y0 = (sub ? 1.0 : WATERLINE - 0.88), fl = wave(t, 0.9, 1.37, 0.51), dive = sub ? clamp(-(m.vy || 0) / Math.max(1, v), -1, 1) * 0.9 : 0;
    // a slow breast stroke: glide with arms ahead, sweep, gather, reach
    const sweep = seg(0.10, 0.45, p) * (1 - seg(0.55, 0.80, p)), gather = seg(0.36, 0.56, p) * (1 - seg(0.62, 0.86, p)), kick = seg(0.45, 0.66, p) * (1 - seg(0.72, 0.86, p)), whip = seg(0.70, 0.95, p);
    P[hx] = 0; P[hy] = y0 - 0.12 * go + 0.03 * fl + go * 0.035 * sweep; P[hz] = -0.25 * go; P[hrx] = lerp(0.16, 1.30 + dive - 0.10 * sweep, go); P[hry] = 0; P[hrz] = 0.05 * fl - clamp(this.turn * 0.25, -0.4, 0.4); P[srx] = lerp(0.10, -0.22 - 0.16 * sweep, go); P[sry] = 0.05 * fl; P[srz] = 0; P[nrx] = lerp(-0.08, sub ? -0.45 : -0.72 - 0.15 * sweep, go); P[nry] = 0; P[nrz] = 0; P[fw] = 1; P[open] = 0.25 * go;
    const q = TAU * p;
    for (const [o, s] of [[L, 1], [R, -1]]) {
      const c = q * 1 + (s > 0 ? 0 : 1.2), tx = 0.30 + 0.11 * cos(c), ty = -0.22 + 0.04 * sin(c * 2), tz = 0.16 + 0.10 * sin(c);
      const bx = -0.10 + 0.50 * sweep - 0.02 * gather, by = 0.44 - 0.42 * sweep - 0.30 * gather, bz = 0.06 + 0.10 * sweep + 0.14 * gather;
      this.hand(o, lerp(tx, bx, go), lerp(ty, by, go), lerp(tz, bz, go), 0.8, lerp(-0.6, -0.1, go), -0.5); P[o + SH] = 0.05 + 0.18 * go * (1 - sweep); P[o + GW] = 0; P[o + CURL] = 0.12;
      const e = q * 1 + (s > 0 ? 0 : Math.PI), kf = 0.10 * (1 - kick) * sin(t * 5 + (s > 0 ? 0 : Math.PI)) * (sub ? 1 : 0.4);
      this.foot(o, lerp(0.14 + 0.05 * sin(e), 0.08 + 0.17 * kick, go), lerp(-0.60 + 0.07 * cos(e), -0.770 + 0.36 * kick, go), lerp(0.06 + 0.12 * sin(e), -0.05 - 0.05 * kick + kf, go), lerp(0.7, 1.35 - 0.8 * kick, go), 0.1 + 0.8 * kick, 0.25 + 1.1 * kick, 0, 1); P[o + TB] = 0.2;
    }
  }
  sit(dt, t, m) {
    const P = this.P, br = sin(t * 1.35), fl = wave(t, 0.23, 0.37, 0.13), cross = (m.sit || this.sitAs) === 'cross';
    P[hx] = 0.004 * fl; P[hz] = -0.06; P[hry] = 0.03 * fl; P[hrz] = 0.015 * fl; P[sry] = 0.05 * fl; P[srz] = -0.02 * fl; P[nry] = 0; P[nrz] = 0.02 * fl; P[fw] = 0;
    if (cross) {
      P[hy] = -0.775; P[hrx] = 0.02; P[srx] = 0.24 + 0.014 * br; P[nrx] = -0.10 - 0.008 * br; P[open] = 0.35;
      this.foot(L, -0.10, 0.075, 0.235, 0.55, -1.0, 1, 0.42, 0.45); this.foot(R, -0.075, 0.062, 0.33, 0.55, -1.0, 1, 0.34, 0.5);
      for (const o of [L, R]) { this.place(o, 0.20, 0.265, 0.17, 0.9, -0.25, -0.4); P[o + SH] = 0.01 * br; P[o + GW] = 0; P[o + CURL] = 0.5; } P[R + RZ] += 0.02;
    } else {
      P[hy] = -0.775; P[hrx] = -0.20; P[srx] = 0.52 + 0.014 * br; P[nrx] = -0.16 - 0.008 * br; P[open] = 0.12;
      this.foot(L, 0.105, ANKLE, 0.375, 0, 0.18, 0.10, 1, 0.5); this.foot(R, 0.125, ANKLE, 0.315, 0, 0.26, 0.22, 1, 0.5);
      this.place(L, 0.035, 0.395, 0.29, 0.9, -0.2, -0.3); this.place(R, -0.005, 0.375, 0.285, 0.9, -0.2, -0.3); for (const o of [L, R]) { P[o + SH] = 0.04 + 0.01 * br; P[o + GW] = 0; P[o + CURL] = 0.55; }
    }
  }
  seat(dt, t, m) {
    const P = this.P, br = sin(t * 1.4), fl = wave(t, 0.27, 0.41, 0.17), y = m.seatY ?? 0.42, b = clamp(this.turn * 0.3 + (m.lean || 0) * 0.3, -0.3, 0.3);
    P[hx] = 0; P[hy] = y + 0.105 - 0.88; P[hz] = 0; P[hrx] = -0.12; P[hry] = 0; P[hrz] = -b * 0.3; P[srx] = 0.13 + 0.013 * br; P[sry] = 0.02 * fl; P[srz] = -b * 0.4; P[nrx] = 0.03 - 0.007 * br; P[nry] = b * 0.4; P[nrz] = 0; P[fw] = 0; P[open] = 0.45;
    this.foot(L, 0.115, ANKLE, 0.44, 0, 0.12, 0.1, 1, 0.4); this.foot(R, 0.105, ANKLE + 0.004, 0.37, 0.06, 0.10, 0.06, 1, 0.4);
    for (const [o, s] of [[L, 1], [R, -1]]) { this.place(o, 0.215, y + 0.245 + 0.006 * br, 0.345 + b * 0.10 * s, 0.8, -0.8, -0.3); P[o + SH] = 0.01 * br; this.grip(o, -0.25, 0.92, 0.30, 0.95, 0.9); }
  }
  climb(dt, t, m) {
    const P = this.P, vy = m.vy || 0, v = Math.abs(vy) + Math.abs(this.vx), dir = vy < -0.05 ? -1 : 1; this.phase = (this.phase + dir * dt * (0.15 * smooth(0.02, 0.1, v) + 0.62 * Math.min(2.5, v)) + 1) % 1; const p = this.phase, D = 0.60, reach = 0.36, wall = m.wall ?? 0.30, go = smooth(0.02, 0.4, v);
    const at = (q) => { q = ((q % 1) + 1) % 1; return q < D ? [0.5 - q / D, 0] : [-0.5 + smooth(0, 1, (q - D) / (1 - D)), sin(Math.PI * (q - D) / (1 - D))]; };        // holds slide down past us; a free hand goes up in an arc
    const sh = sin(TAU * (p + 0.05));
    P[hx] = -0.035 * sh; P[hy] = -0.10 + 0.02 * sin(TAU * 2 * p) * go; P[hz] = wall - 0.30; P[hrx] = 0.04; P[hry] = 0.12 * sh; P[hrz] = 0.05 * sh; P[srx] = 0.02; P[sry] = 0.10 * sh; P[srz] = -0.07 * sh; P[nrx] = -0.38; P[nry] = -0.18 * sh; P[nrz] = 0; P[fw] = 0; P[open] = 0.55;
    for (const [o, i] of [[L, 0], [R, 0.5]]) { const [a, l] = at(p + i); this.place(o, 0.17 + 0.03 * l, 1.50 + reach * a, wall - 0.015 - 0.10 * l, 0.9, -0.7, -0.15); P[o + SH] = 0.16 + 0.2 * a; this.grip(o, -0.9, 0.35, 0, 0.9, 0.6); const [b, k] = at(p + i + 0.5 + 0.06); this.foot(o, 0.13 + 0.03 * k, 0.24 + reach * b * 0.62, wall - 0.12 - 0.07 * k, 0.12, 0.35, 0.9, 0.2, 0.7); P[o + TB] = -0.2; }
  }
  knocked(dt, t, m) {
    const P = this.P, br = sin(t * 3.1) * Math.exp(-this.tm * 0.3); P[hx] = 0; P[hy] = -0.765; P[hz] = -0.16; P[hrx] = -0.72; P[hry] = 0.10; P[hrz] = 0.10; P[srx] = 0.34 + 0.04 * br; P[sry] = 0.10; P[srz] = -0.05; P[nrx] = 0.34; P[nry] = 0.16; P[nrz] = 0.10; P[fw] = 0; P[open] = 0.7;
    this.foot(L, 0.13, ANKLE, 0.36, -0.05, 0.2, 0.25, 1, 0.3); this.foot(R, 0.17, 0.075, 0.56, -0.5, 0.5, 0.5, 1, 0.2);
    this.place(L, 0.32, 0.045, -0.46, 0.7, 0.5, -0.8); this.place(R, 0.30, 0.045, -0.40, 0.7, 0.5, -0.8); for (const o of [L, R]) { P[o + SH] = 0.22; P[o + GW] = 0; P[o + CURL] = 0.1; }
  }

  // ---- things in the hands: how they are carried
  // a potion in the middle of whatever else goes on: the left hand from the belt to the mouth, the head back, and the empty bottle thrown away ahead. The right hand and the legs know nothing of it
  gulp(T) {
    const P = this.P, w = seg(0, 0.12, T) * (1 - seg(0.84, 1, T)), up = seg(0.05, 0.28, T), tip = seg(0.24, 0.36, T) * (1 - seg(0.5, 0.58, T)), go = seg(0.54, 0.7, T), fp = this.fp ? 1 : 0, K = this.kept || (this.kept = new Float32Array(NS)); for (let i = 0; i < NS; i++) K[i] = P[L + i];
    const x = lerp(lerp(0.05, -0.085, up), 0.06, go), y = lerp(lerp(-0.34, 0.125 + 0.035 * tip, up), 0.16, go), z = lerp(lerp(0.10, 0.19 + 0.05 * fp, up), 0.46, go); this.hand(L, x, y, z, 0.95, -0.55, 0.05); this.grip(L, 0, lerp(lerp(1, -0.35, tip), 0.5, go), lerp(-0.95 * tip, 0.85, go), lerp(1.15, 0.15, seg(0.62, 0.68, T))); P[L + SH] = 0.10 * up;
    for (let i = 0; i < NS; i++) P[L + i] = lerp(K[i], P[L + i], w); P[nrx] -= 0.34 * tip * w; P[srx] -= 0.10 * tip * w; P[sry] += (0.16 * up - 0.42 * go) * w; P[open] = Math.max(P[open], 0.5 * w);
  }
  carry(tool, t, m) {
    const P = this.P, up = this.mode === 'sit' || this.mode === 'seat', free = this.mode === 'foot' || up; if (!free) { if (tool) P[R + CURL] = 1.3; return; } const run = smooth(2.5, 4.5, this.speed), br = sin(t * 1.4) * 0.004;
    if (tool === 'fork') { if (up) return; const w = 1 - run * 0.8; P[R + X] = lerp(P[R + X], 0.10, w); P[R + Y] = lerp(P[R + Y], -0.40, w); P[R + Z] = lerp(P[R + Z], 0.16, w); this.grip(R, 0.10, lerp(-0.25, 0.35, run), 0.95, 1.35); P[open] = Math.max(P[open], 0.16); }
    else if (tool === 'cup' && this.mode === 'sit') { const kn = (m.sit || '') !== 'cross', y = (kn ? 0.485 : 0.40) + br, z = kn ? 0.270 : 0.235; this.place(R, 0.050, y, z, 0.9, -0.55, -0.1); this.grip(R, 0, 1, 0.03, 1.05); this.place(L, 0.040, y - 0.010, z + 0.004, 0.9, -0.55, -0.1); this.grip(L, 0, 1, 0.03, 0.95); P[nrx] += 0.12; P[open] = Math.max(P[open], 0.30); }
    else if (tool === 'cup' || tool === 'thermos') { const y = up ? -0.150 : -0.165, k = tool === 'cup' ? 1 : 0; this.hand(R, -0.055, y + br, up ? 0.245 : 0.235, 0.75, -0.85, -0.15); this.grip(R, 0, 1, 0.03, 1.05); P[R + SH] = 0.02; if (k && !(m.speed > 1)) { this.hand(L, -0.070, y - 0.012 + br, up ? 0.250 : 0.240, 0.75, -0.85, -0.15); this.grip(L, 0, 1, 0.03, 0.95); } if (up && k) { P[nrx] += 0.10; } P[open] = Math.max(P[open], 0.30); }
    else if (tool === 'rod') { this.hand(R, -0.03, -0.215 + br, 0.285, 0.7, -0.8, -0.3); this.grip(R, -0.05, 0.62, 0.78, 1.35); if (!run) { this.hand(L, -0.115, -0.265 + br, 0.215, 0.7, -0.8, -0.3); this.grip(L, 0.1, 0.62, 0.78, 1.2); } P[open] = Math.max(P[open], 0.45); }
    else if (tool === 'lantern') { this.hand(R, 0.085, -0.140 + br, 0.330, 0.6, -0.85, -0.3); this.grip(R, -0.75, 0.35, 0.55, 1.4); P[R + SH] = 0.05; P[open] = Math.max(P[open], 0.35); }
    else if (tool === 'slate') { this.hand(L, -0.055, -0.225 + br, 0.255, 0.75, -0.85, -0.2); this.grip(L, -0.45, 0.55, 0.70, 0.9); P[open] = Math.max(P[open], 0.3); }
    else if (tool === 'specimen') { this.hand(R, -0.030, -0.235 + br, 0.335, 0.6, -1, -0.5); this.grip(R, 0.97, 0.10, -0.15, 0.40); P[nrx] += 0.14; P[nry] -= 0.12; P[open] = Math.max(P[open], 0.35); }
  }
  // something hostile is near: knees bent, side on, the blade out to the right; on the run it trails low behind. W 0..1 of it, laid over what the body does anyway
  ready(W, t) {
    const P = this.P, K = this.S1, run = smooth(2.2, 4.6, this.speed), still = W * (1 - run), br = sin(t * 2.3) * 0.006, sw = 0.05 * cos(TAU * this.phase) * run, air = this.mode === 'fall' ? 1 : 0; for (let i = 0; i < NS * 2; i++) K[i] = P[L + i];
    if (this.fp) { this.place(R, 0.225, 1.125 + br * 0.6, 0.46, 0.8, -0.8, -0.2); this.grip(R, -0.16, 0.60, 0.78, 1.4); } else { this.hand(R, lerp(0.20, 0.25, run), lerp(-0.315, -0.335, run) + br, lerp(0.215, -0.10, run) + sw, 0.9, -0.3, -0.7); this.grip(R, lerp(0.72, 0.34, run), lerp(0.30, 0.05, run), lerp(0.62, -0.94, run), 1.4); } P[R + SH] = 0.03; for (let i = 0; i < NS; i++) if (i < FX || i > TB) P[R + i] = lerp(K[NS + i], P[R + i], W);
    this.hand(L, 0.17, -0.225 - br, 0.265, 0.8, -0.6, -0.4); P[L + GW] = 0; P[L + CURL] = 0.7; for (let i = 0; i < NS; i++) if (i < FX || i > TB) P[L + i] = lerp(K[i], P[L + i], still);
    P[open] = Math.max(P[open], 0.5 * W); if (!air) P[hy] -= 0.10 * still; P[hz] -= 0.02 * still; P[hrx] += 0.05 * still + 0.05 * W * run; P[srx] += 0.10 * still; P[nrx] -= 0.12 * still; P[hry] -= 0.30 * still; P[sry] -= 0.16 * still; P[nry] += 0.42 * still;
  }
  // a blow: the hips begin it, the chest and the arm follow, the blade comes last and goes on longest
  blow(b, T, t) {
    const P = this.P, sg = b.b > b.a ? 1 : -1, k = clamp((T - b.land) / (b.end - b.land), 0, 1), past = smooth(b.end - 0.05, b.end + 0.30, T), wrap = smooth(b.end + 0.06, b.end + 0.55, T) * (b.both ? 0.6 : 0.85), a = lerp(b.a, b.b, k) + sg * 0.28 * past, lead = clamp((T + 0.05 - b.land) / (b.end - b.land), 0, 1), ah = lerp(b.a, b.b, lead) + sg * 0.2 * past, ct = cos(b.tilt), st = sin(b.tilt), run = smooth(1.5, 4, this.speed), air = this.mode === 'fall', two = b.both ? 1 : 0, ease = 1 - 0.45 * wrap;
    const hip = ah * b.hip * ease * (1 - 0.45 * run), chest = a * b.chest * (1 - 0.3 * wrap); P[hry] = P[hry] * run * 0.5 + hip; P[sry] = chest; P[nry] = -clamp(hip + chest, -1.15, 1.15) * 0.9; if (!air) P[hy] -= b.low * (0.55 + 0.45 * sin(Math.PI * clamp(T / (b.end + 0.25), 0, 1))) * (1 - 0.5 * run);
    P[hz] += 0.05 * k; P[hx] += 0.035 * sin(a); P[hrx] += b.lean * (0.5 + 0.5 * k); P[srx] += b.lean * (0.6 + 0.5 * k); P[hrz] -= 0.10 * sin(a) * ct; P[srz] -= 0.12 * sin(a) - st * 0.35 * sin(a); P[nrx] -= b.lean * 1.1;
    const lag = sg * lerp(0.34, -0.26, k), aH = a + lag * (1 - wrap) - sg * 0.1 * wrap, aB = a - lag * 0.25 + sg * 0.55 * wrap, reach = lerp(0.40, 0.58, smooth(0, b.land + 0.06, T)) - 0.17 * wrap, y = (this.fp ? 1.05 : 1.13) + P[hy], sh = sin(aH), sb = sin(aB);
    this.place(R, -(sh * ct * reach) + 0.02, y + sh * st * reach * 1.15 + 0.05 * wrap, cos(aH) * reach + 0.03, 0.75, -0.75, -0.35); this.grip(R, -sb * ct, sb * st + 0.16 + 0.25 * wrap, cos(aB), 1.45); P[R + SH] = 0.10;
    if (two) { this.place(L, sh * ct * reach + 0.035, y - 0.03 + sh * st * reach + 0.05 * wrap, cos(aH) * reach - 0.055, 0.75, -0.75, -0.35); this.grip(L, sb * ct, sb * st + 0.16, cos(aB), 1.4); P[L + SH] = 0.10; }
    else { const q = sg > 0 ? k : 1 - k * 0.6; this.hand(L, lerp(0.06, 0.40, q), lerp(-0.12, -0.16, q), lerp(0.32, -0.20, q), 0.6, -0.5, -0.9); P[L + GW] = 0; P[L + CURL] = 0.9; }
    if (!air && run < 0.5) { const o = sg > 0 ? R : L, F = this.feet[sg > 0 ? 1 : 0], q = k * (1 - 0.5 * wrap) * (1 - run * 2); if (F.on && ahead(F, this.fore) < 0) { P[o + FP] += 0.55 * q; P[o + FY] += 0.045 * q; P[o + TB] = -0.55 * q; P[o + KX] -= 0.22 * q; } } P[open] = 0.75;
  }
  act(name, T, t, dt, m) {
    if (BLOWS[name]) return this.blow(BLOWS[name], T, t);
    const P = this.P, low = this.mode === 'sit' || this.mode === 'seat', stand = this.mode === 'foot' && this.speed < 1.2; let k;
    if (name === 'ring') {
      const q = 0.0016 * sin(t * 88) * smooth(0.25, 0.9, this.ta); this.hand(R, -0.075 + q, 0.075 + 0.006 * sin(t * 1.3), 0.365, 0.8, -0.8, 0.1); this.grip(R, 0.02, 1, 0.10, 1.4); P[R + SH] = 0.10; this.hand(L, 0.20, -0.300, 0.215, 0.7, -0.7, -0.4); P[L + GW] = 0; P[L + CURL] = 0.12; P[srx] -= 0.05; P[sry] += 0.16; P[nry] -= 0.20; P[nrx] -= 0.04; P[open] = 0.55; if (!low) P[hy] -= 0.012;
    } else if (name === 'cut') {                                 // held out at what is in front of one, the other hand steadying it
      const q = 0.0022 * sin(t * 61) + 0.004 * sin(t * 2.1); this.hand(R, -0.02 + q, -0.045 + q, 0.430, 0.7, -0.75, 0.05); this.grip(R, -0.05, 0.30, 0.95, 1.4); P[R + SH] = 0.12; this.hand(L, -0.06, -0.120 + q, 0.300, 0.75, -0.8, -0.2); this.grip(L, -0.2, 0.35, 0.9, 1.2); P[srx] += 0.06; P[sry] += 0.10; P[nry] -= 0.10; P[open] = 0.6; if (!low) P[hy] -= 0.03;
    } else if (name === 'shoot') {                               // the arm thrown out at it, and thrown back by it
      const out = seg(0, 0.10, T), kick = seg(0.08, 0.24, T) * (1 - seg(0.34, 0.95, T)), v = m.pitch || 0, y = sin(v) * 0.5, run = smooth(1.5, 4, this.speed); this.hand(R, -0.06 + 0.05 * kick, -0.055 + y + 0.13 * kick, lerp(0.30, 0.50, out) * cos(v) - 0.17 * kick, 0.8, -0.7, -0.1); this.grip(R, -0.05, 0.26 + sin(v) + 0.75 * kick, cos(v), 1.45); P[R + SH] = 0.14; this.hand(L, 0.34, -0.20, -0.16 - 0.08 * kick, 0.6, -0.4, -0.9); P[L + GW] = 0; P[L + CURL] = 1.1;
      P[hry] = P[hry] * run + 0.34 * out - 0.16 * kick; P[sry] = 0.52 * out - 0.34 * kick; P[nry] = -(P[hry] + P[sry]) * 0.92; P[srx] += 0.12 * out - 0.24 * kick; P[hrx] += 0.05 - 0.07 * kick; P[nrx] -= 0.06 - 0.12 * kick; P[hz] -= 0.05 * kick; P[open] = 0.75; if (stand) P[hy] -= 0.07;
    } else if (name === 'dash') {                                // low, all of it leaning the way it goes, one leg left behind, the blade trailing
      const v = Math.max(0.6, this.speed), fx = clamp(this.vx / v, -1, 1), fz = clamp(this.vz / v, -1, 1), w = smooth(0, 0.18, T) * (1 - 0.35 * seg(0.72, 1, T)), f = Math.max(0, fz), air = this.mode === 'fall'; P[hry] *= 1 - w; P[hrx] += (fz > 0 ? 0.46 : 0.30) * fz * w; P[hrz] -= 0.50 * fx * w; P[srx] += (0.12 * f - 0.10 * (1 - f)) * w; P[srz] -= 0.12 * fx * w; P[sry] -= 0.34 * w; P[nrx] -= 0.60 * f * w; P[nry] += 0.30 * w; P[nrz] += 0.25 * fx * w; if (!air) P[hy] -= 0.27 * w; P[hz] += 0.05 * fz * w;
      this.hand(R, 0.30, -0.26, -0.24, 0.7, 0.1, -0.9); this.grip(R, 0.42, 0.12, -0.90, 1.45); this.hand(L, 0.06, -0.16, 0.34, 0.8, -0.6, -0.2); P[L + GW] = 0; P[L + CURL] = 1.2; P[R + SH] = 0.08; P[open] = 0.35;
      if (!air) { const g = 1 - w, o = fx > 0.3 ? L : R, q = o === L ? R : L, sx = Math.abs(fx); for (const [e, X_, Y_, Z_, p_] of [[q, 0.11, ANKLE + 0.01, 0.20 * fz + 0.05, 0.05], [o, 0.11 - 0.10 * sx + (sx > 0.3 ? -0.45 * sx : 0), 0.15, -0.60 * fz - 0.06, 0.95 * f + 0.35]]) { P[e + FX] = lerp(X_, P[e + FX], g); P[e + FY] = lerp(Y_, P[e + FY], g); P[e + FZ] = lerp(Z_, P[e + FZ], g); P[e + FP] = lerp(p_, P[e + FP], g); P[e + TB] = -0.5 * p_ * w; } }
    } else if (name === 'reach' || name === 'plant') {
      const w = name === 'plant' ? seg(0, 0.30, T) * (1 - seg(0.74, 1, T)) : seg(0, 0.42, T) * (1 - seg(0.60, 1, T)), press = name === 'plant' ? sin(clamp((T - 0.34) / 0.34, 0, 1) * Math.PI * 2) * 0.03 : 0;
      if (low) { this.place(R, 0.10, lerp(0.30, 0.09, w), lerp(0.30, 0.52, w), 0.8, -0.2, -0.4); P[srx] += 0.30 * w; P[nrx] -= 0.05 * w; }
      else { P[hy] -= 0.46 * w; P[hz] -= 0.12 * w; P[hrx] += 0.70 * w; P[srx] += 0.50 * w; P[nrx] -= 0.30 * w; P[sry] += (name === 'plant' ? 0 : 0.22) * w; const o = L; P[o + KX] += 0.25 * w; P[R + KX] += 0.35 * w; for (const F of this.feet) { const e = (F.s > 0 ? L : R); P[e + FP] += F.s < 0 ? 0.62 * w : 0; if (F.s < 0) { P[e + FY] += 0.052 * w; P[e + TB] = -0.62 * w; } } }
      if (!low) { this.place(R, 0.07, lerp(0.75, 0.105 - press, w), lerp(0.2, 0.40, w), 0.8, 0.1, -0.5, w); if (name === 'plant') this.place(L, 0.07, lerp(0.75, 0.105 + press, w), lerp(0.2, 0.40, w), 0.8, 0.1, -0.5, w); else this.place(L, 0.15, 0.40, 0.22, 0.9, -0.1, -0.4, w * 0.9); }
      P[R + CURL] = lerp(0.2, 1.0, seg(0.42, 0.56, T)); P[L + CURL] = 0.4; P[open] = Math.max(P[open], 0.7 * w);
    } else if (name === 'cast') {
      k = track(T, CAST); this.hand(R, k[0], k[1], k[2], 0.8, -0.4, -0.5); this.grip(R, 0, k[3], k[4], 1.4); P[sry] += k[5]; P[srx] += k[6]; P[R + SH] = 0.10; k = seg(0.42, 0.60, T); this.hand(L, lerp(0.02, 0.10, k), -0.25, lerp(0.26, 0.20, k), 0.7, -0.8, -0.3); P[L + GW] = 0; P[nry] -= P[sry] * 0.6; P[open] = 0.6;
    } else if (name === 'reel') {
      const a = t * 9, tug = wave(t, 2.3, 3.7, 1.1), r = 0.030; this.hand(R, -0.02 + 0.010 * tug, -0.13 + 0.03 * tug, 0.275, 0.8, -0.7, -0.4); this.grip(R, 0.10 * tug, 0.72 + 0.10 * tug, 0.69, 1.4); this.hand(L, -0.115 + 0, -0.165 + r * cos(a) + 0.03 * tug, 0.300 + r * sin(a), 0.8, -0.7, -0.3); this.grip(L, -0.9, 0.2, 0.2, 1.3); P[hrx] -= 0.10; P[srx] -= 0.06 + 0.03 * tug; P[sry] += 0.06 * tug; P[nrx] += 0.14; P[open] = 0.6; if (!low) P[hy] -= 0.035;
    } else if (name === 'drink') {
      const w = seg(0.04, 0.32, T) * (1 - seg(0.66, 0.96, T)), tip = seg(0.30, 0.46, T) * (1 - seg(0.58, 0.72, T)); const sit = this.mode === 'sit'; this.hand(R, lerp(-0.055, -0.085, w), lerp(low ? -0.15 : -0.165, 0.085 + 0.022 * tip, w), lerp(0.240, 0.185 - 0.012 * tip, w), 0.95, -0.60, 0.05); P[R + RW] = P[L + RW] = 0; this.grip(R, 0, 1, lerp(0.03, -0.42 * tip, w), 1.05); P[R + SH] = 0.06 * w;
      this.hand(L, lerp(-0.07, -0.085, w), lerp(-0.177, 0.055 + 0.022 * tip, w), lerp(0.245, 0.195 - 0.012 * tip, w), 0.95, -0.60, 0.05); if (sit) for (const o of [L, R]) { P[o + RW] = 1 - w; } this.grip(L, 0, 1, lerp(0.03, -0.42 * tip, w), 0.95); P[nrx] += 0.10 * w - 0.20 * tip; P[srx] -= 0.06 * tip; P[open] = Math.max(P[open], 0.42);
    } else if (name === 'pour') {
      const w = seg(0.10, 0.34, T) * (1 - seg(0.74, 0.95, T)); this.hand(L, -0.075, -0.235, 0.265, 0.75, -0.85, -0.2); this.grip(L, 0, 1, 0.02, 1.05); this.hand(R, lerp(0.02, -0.050, w), lerp(-0.17, -0.060, w), lerp(0.25, 0.285, w), 0.95, -0.35, 0); this.grip(R, lerp(0, -0.90, w), lerp(1, -0.34, w), 0.06, 1.05); P[R + SH] = 0.08 * w; P[nrx] += 0.24; P[srx] += 0.05; P[open] = Math.max(P[open], 0.45);
    } else if (name === 'read') {
      const s = sin(t * 0.8) * 0.004; this.hand(L, -0.065, -0.185 + s, 0.265, 0.75, -0.85, -0.2); this.grip(L, -0.35, 0.62, 0.70, 0.9); k = seg(0.35, 0.5, (t * 0.13) % 1) * (1 - seg(0.62, 0.75, (t * 0.13) % 1)); this.hand(R, -0.075, -0.205 + 0.03 * k + s, 0.250 + 0.03 * k, 0.75, -0.85, -0.2); this.grip(R, -0.35, 0.62, 0.70, lerp(0.9, 0.3, k)); P[nrx] += 0.26; P[srx] += 0.05; P[open] = Math.max(P[open], 0.42);
    } else if (name === 'stow') {
      k = track(T, STOW); this.hand(R, k[0], k[1], k[2], 1, k[3], k[4]); P[R + GW] = 0; P[R + CURL] = lerp(1.2, 0.2, seg(0.5, 0.62, T)); P[R + SH] = 0.12 * seg(0.1, 0.4, T) * (1 - seg(0.7, 1, T)); P[srz] += 0.05 * seg(0.2, 0.5, T) * (1 - seg(0.7, 1, T)); P[nry] -= 0.25 * seg(0.2, 0.5, T) * (1 - seg(0.7, 1, T)); P[open] = Math.max(P[open], 0.5);
    }
  }

  // ----
  update(dt, t, m, tool) {
    const P = this.P, mode = m.mode || 'foot'; dt = Math.max(dt, 1e-5); this.tm += dt; this.ta += dt; this.steps.length = 0; this.held = tool;
    // smooth what the game tells us
    const vz = m.vel ? m.vel[1] : m.speed || 0, vx = m.vel ? m.vel[0] : 0; const s0 = this.speed; this.vx = this.first ? vx : damp(this.vx, vx, 22, dt); this.vz = this.first ? vz : damp(this.vz, vz, 22, dt); this.speed = Math.hypot(this.vx, this.vz); this.acc = damp(this.acc, clamp((this.speed - s0) / dt, -14, 14), 6, dt); this.turn = damp(this.turn, clamp(m.turn || 0, -6, 6), 12, dt);
    const sl = m.slope || ZERO; for (let i = 0; i < 2; i++) this.slope[i] = this.first ? sl[i] : damp(this.slope[i], sl[i], 9, dt); this.gradZ = Math.tan(this.slope[0]); const wd = m.wind || ZERO, wl = Math.hypot(wd[0], wd[2]), wk = Math.min(1, wl / 14) / (wl || 1); this.wind[0] = damp(this.wind[0], -wd[0] * wk, 1.5, dt); this.wind[1] = damp(this.wind[1], wd[2] * wk, 1.5, dt);
    const key = `${mode}|${m.action || ''}|${tool || ''}|${mode === 'sit' ? m.sit || '' : ''}`, fast = FIGHT[m.action] || 0, was = FIGHT[this.action] || 0, changed = key !== this.key || (fast > 0 && (m.actionT || 0) < this.lastT - 0.1), from = this.mode; this.lastT = m.actionT || 0;
    if (changed) {
      if (mode !== from) { this.tm = 0; if (mode === 'foot') { const O = this.out; for (const F of this.feet) { const o = F.s > 0 ? L : R; if (!this.first) { const r = this.rig.p, b = B[F.s > 0 ? 'footL' : 'footR'] * 3; F.x = clamp(r[b], -0.5, 0.5); F.z = clamp(r[b + 2], -0.5, 0.6); F.yaw = O[o + FT] * F.s; F.pitch = clamp(O[o + FP], -0.3, 0.6); } F.on = true; F.idle = false; } this.moving = this.was = false; this.still = 0; if (from === 'fall' || from === 'glide') this.crouchV -= clamp(-(this.vyPrev || 0), 1.5, 14) * 0.30; } if (from === 'knocked') this.phase = 0; }
      if ((m.action || '') !== this.action) { if (this.action === 'ring') this.release(1); this.ta = 0; }
      this.w = mode !== from ? (mode === 'knocked' ? 13 : from === 'knocked' || from === 'sit' || from === 'seat' || mode === 'sit' || mode === 'seat' ? 5.2 : from === 'fall' ? 13 : 8.5) : 8.5; if (fast) { this.w = fast; if (BLOWS[m.action]) this.fore = m.action === 'strike3' ? -1 : 1; } else if (was) this.w = Math.max(this.w, 10);
    }
    this.guard = damp(this.guard, m.ready && (mode === 'foot' || mode === 'fall') ? 1 : 0, m.ready ? 11 : 4, dt); if (this.guard < 0.004) { this.guard = 0; this.fore = 1; } this.wince = damp(this.wince, (m.hurt || 0) ** 1.5, m.hurt > this.wince ? 45 : 9, dt);
    this.mode = mode; this.action = m.action || ''; if (mode === 'fall' || mode === 'glide') this.vyPrev = m.vy || 0;
    (this[mode] && mode !== 'foot' ? this[mode] : this.walk).call(this, dt, t, m);
    if (tool) this.carry(tool, t, m); if (this.guard > 0 && (!m.action || fast)) this.ready(this.guard * (tool ? 0 : 1), t); if (m.action) this.act(m.action, clamp(m.actionT || 0, 0, 1), t, dt, m);
    if (m.gulp > 0) this.gulp(m.gulp);
    if (m.lean && mode === 'foot') P[srz] -= m.lean * 0.3;
    // hit: thrown away from where it came, the free arm up, the head down between the shoulders
    if (this.wince > 0.01) { const e = this.wince, x = m.from ? m.from[0] : 0, z = m.from ? m.from[1] : 1; P[hrx] -= 0.32 * z * e; P[srx] -= 0.50 * z * e; P[hrz] += 0.24 * x * e; P[srz] += 0.38 * x * e; P[sry] += 0.20 * e; P[nrx] += 0.55 * e; P[hz] -= 0.06 * z * e; P[hx] -= 0.06 * x * e; if (mode === 'foot') P[hy] -= 0.10 * e; for (const o of [L, R]) P[o + SH] += 0.20 * e; if (!P[L + RW]) { P[L + X] = lerp(P[L + X], 0.02, e * 0.8); P[L + Y] = lerp(P[L + Y], 0.06, e * 0.8); P[L + Z] = lerp(P[L + Z], 0.27, e * 0.8); P[L + CURL] = 1.2; } }
    if (this.fp) { P[hx] = P[hz] = 0; P[hy] *= 0.15; P[hrx] *= 0.12; P[srx] *= 0.12; P[hrz] *= 0.2; P[srz] *= 0.2; P[hry] *= 0.4; P[sry] *= 0.4; }      // seen from inside the hood: only the arm matters, and it stays in the picture
    // the eyes: where told, or wandering
    let yaw = this.gazeTo[0], pit = this.gazeTo[1]; const k = m.look; if (k) { yaw = clamp(Math.atan2(k[0], k[2]), -1.25, 1.25); pit = clamp(-Math.atan2(k[1] - 1.5, Math.hypot(k[0], k[2])), -0.6, 0.65); } else if (mode !== 'foot') yaw = pit = 0;
    this.lookYaw = damp(this.lookYaw, yaw, 4.5, dt); this.lookPitch = damp(this.lookPitch, pit, 4.5, dt); P[nry] += this.lookYaw * 0.72; P[nrx] += this.lookPitch * 0.85; P[sry] += this.lookYaw * 0.20; P[srx] += this.lookPitch * 0.10;
    // the note going out through the body
    if (this.pulseT < 2) { this.pulseT += dt; const e = this.pulse * Math.exp(-this.pulseT * 3.2), q = sin(this.pulseT * 13) * e; P[srx] -= 0.10 * e + 0.05 * q; P[nrx] -= 0.10 * e; P[hy] += 0.012 * q; for (const o of [L, R]) { P[o + X] += 0.05 * e; P[o + SH] += 0.06 * e; } }
    // landing: the knees take it
    this.crouchV += (-this.crouch * 150 - this.crouchV * 17) * dt; this.crouch += this.crouchV * dt; this.crouch = clamp(this.crouch, -0.36, 0.05); if (mode === 'foot') { const c = this.crouch; P[hy] += c; P[hz] += c * 0.22; P[hrx] -= c * 1.0; P[srx] -= c * 1.1; P[nrx] += c * 1.3; for (const o of [L, R]) { P[o + X] -= c * 0.55; P[o + Y] -= c * 0.25; } }
    // carry over what changed, and let it die away
    const O = this.out, V = this.prev, F = this.off, W = this.vel;
    if (this.first) { O.set(P); V.set(P); F.fill(0); W.fill(0); this.first = false; }
    else {
      if (changed) { const inv = 1 / Math.max(dt, 1 / 120); for (let i = 0; i < NP; i++) { F[i] = O[i] - P[i]; W[i] = clamp((O[i] - V[i]) * inv, -4, 4) * 0.6; } if (mode === 'foot' && !fast && !was) for (const o of [L, R]) for (let i = FX; i <= TB; i++) { F[o + i] = 0; W[o + i] = 0; } }
      const w = this.w, e = Math.exp(-w * dt); V.set(O); for (let i = 0; i < NP; i++) { const a = F[i], b = W[i] + w * a; F[i] = (a + b * dt) * e; W[i] = (W[i] - w * b * dt) * e; O[i] = P[i] + F[i]; }
    }
    this.key = key; this.solve(dt, t, m);
  }
  release(k) { this.pulse = k; this.pulseT = 0; }

  // the pose to bones
  solve(dt, t, m) {
    const O = this.out, r = this.rig, p = r.p, T = this.T6, h = B.hips * 3;
    p[h] = O[hx]; p[h + 1] = 0.88 + O[hy]; p[h + 2] = O[hz]; r.local(B.hips, O[hrx], O[hry], O[hrz]); r.q.set(r.l.subarray(0, 4), 0);
    r.local(B.spine, O[srx] * 0.55, O[sry] * 0.45, O[srz] * 0.5); r.follow(B.spine); r.local(B.chest, O[srx] * 0.45, O[sry] * 0.55, O[srz] * 0.5); r.follow(B.chest); r.local(B.neck, O[nrx] * 0.4, O[nry] * 0.4, O[nrz] * 0.5); r.follow(B.neck); r.local(B.head, O[nrx] * 0.6, O[nry] * 0.6, O[nrz] * 0.5); r.follow(B.head);
    this.second(dt, t, m); r.follow(B.tip); r.follow(B.pack); r.follow(B.charm); r.follow(B.flask);
    for (let i = 0; i < 2; i++) {
      const o = i ? R : L, s = i ? -1 : 1, cl = i ? B.clavR : B.clavL, a = cl + 1, ha = cl + 3, fz = O[o + Z] * (1 - O[o + RW]) + 0.2 * O[o + RW]; r.local(cl, 0, -s * clamp(fz, -0.1, 0.45) * 0.45, s * O[o + SH]); r.follow(cl); r.l[a * 4 + 3] = 1; r.l[a * 4] = r.l[a * 4 + 1] = r.l[a * 4 + 2] = 0; r.follow(a);
      const c = B.chest, w = O[o + RW]; r.at(T, 0, c, BIND[a * 3] + s * O[o + X], BIND[a * 3 + 1] + O[o + Y], BIND[a * 3 + 2] + O[o + Z]); const tx = lerp(T[0], s * O[o + RX], w), ty = lerp(T[1], O[o + RY], w), tz = lerp(T[2], O[o + RZ], w);
      r.at(T, 3, c, BIND[c * 3] + s * O[o + PX], BIND[c * 3 + 1] + O[o + PY], BIND[c * 3 + 2] + O[o + PZ]); r.limb(a, UP, FORE, tx, ty, tz, T[3] - p[c * 3], T[4] - p[c * 3 + 1], T[5] - p[c * 3 + 2], i);
      // the hand goes on from the forearm, or turns so that what it grips points along g
      const q = r.q, H = ha * 4, G = O[o + GW], ex = p[ha * 3] - p[ha * 3 - 3], ey = p[ha * 3 + 1] - p[ha * 3 - 2], ez = p[ha * 3 + 2] - p[ha * 3 - 1];
      for (let k = 0; k < 4; k++) q[H + k] = q[H - 4 + k];
      if (G > 0.01) { // thumb along g; fingers as near the forearm's line as that allows
        const gx = s * O[o + GX], gy = O[o + GY], gz = O[o + GZ], gl = Math.hypot(gx, gy, gz) || 1, ux = gx / gl, uy = gy / gl, uz = gz / gl; let el = Math.hypot(ex, ey, ez) || 1, d = (ex * ux + ey * uy + ez * uz) / el; let dx = ex / el - ux * d, dy = ey / el - uy * d, dz = ez / el - uz * d; orient(T, 8, 3 + i, dx, dy, dz, ux, uy, uz);
        let dt4 = 0; for (let k = 0; k < 4; k++) dt4 += q[H + k] * T[8 + k]; const sg = dt4 < 0 ? -1 : 1; let n = 0; for (let k = 0; k < 4; k++) { q[H + k] = q[H + k] * (1 - G) + T[8 + k] * sg * G; n += q[H + k] ** 2; } n = 1 / Math.sqrt(n); for (let k = 0; k < 4; k++) q[H + k] *= n;
        // the forearm shares a third of the twist
        const f = H - 4; let d2 = 0; for (let k = 0; k < 4; k++) d2 += q[f + k] * q[H + k]; }
      const cu = O[o + CURL]; r.local(ha + 1, 0, 0, -s * cu * 0.62); r.follow(ha + 1); r.local(ha + 2, 0, 0, -s * cu * 0.85); r.follow(ha + 2);
    }
    for (let i = 0; i < 2; i++) {
      const o = i ? R : L, s = i ? -1 : 1, th = i ? B.thighR : B.thighL, ft = th + 2, w = O[fw]; r.l[th * 4] = r.l[th * 4 + 1] = r.l[th * 4 + 2] = 0; r.l[th * 4 + 3] = 1; r.follow(th);
      let x = s * O[o + FX], y = O[o + FY], z = O[o + FZ]; if (w > 0.001) { r.at(T, 0, B.hips, x, 0.88 + y, z); x = lerp(x, T[0], w); y = lerp(y, T[1], w); z = lerp(z, T[2], w); }
      r.at(T, 3, B.hips, s * O[o + KX], 0.88 + O[o + KY], O[o + KZ]); const px = lerp(s * O[o + KX], T[3] - p[h], w), py = lerp(O[o + KY], T[4] - p[h + 1], w), pz = lerp(O[o + KZ], T[5] - p[h + 2], w); r.limb(th, THIGH, SHIN, x, y, z, px, py, pz, 2);
      r.local(ft, O[o + FP], s * O[o + FT], 0); const q = r.q, f = ft * 4; if (w > 0.5) { const l = r.l; T[8] = l[f]; T[9] = l[f + 1]; T[10] = l[f + 2]; T[11] = l[f + 3]; mulTo(q, f, q, T, 8); } else for (let k = 0; k < 4; k++) q[f + k] = r.l[f + k];
      if (w <= 0.5 && this.mode === 'foot' && Math.abs(this.slope[1]) > 0.02) { /* the sole lies on a side slope */ const a = Math.atan(Math.tan(this.slope[1])) * 0.5, sa = sin(a), ca = cos(a), X0 = q[f], Y0 = q[f + 1], Z0 = q[f + 2], W0 = q[f + 3]; q[f] = ca * X0 - sa * Y0; q[f + 1] = ca * Y0 + sa * X0; q[f + 2] = ca * Z0 + sa * W0; q[f + 3] = ca * W0 - sa * Z0; }
      r.local(ft + 1, O[o + TB], 0, 0); r.follow(ft + 1);
    }
  }
  // loose things: the point of the hood, the pack, the lantern on its cord. Small springs.
  second(dt, t, m) {
    const r = this.rig, y = r.p[B.chest * 3 + 1], ay = this.first2 === undefined ? 0 : clamp((y - this.first2) / dt - (this.vy2 || 0), -1.2, 1.2); this.vy2 = this.first2 === undefined ? 0 : (y - this.first2) / dt; this.first2 = y; const n = Math.max(1, Math.min(4, Math.ceil(dt * 90))), h = dt / n, wz = (m.wind ? m.wind[2] : 0) - this.vz, wx = (m.wind ? m.wind[0] : 0) - this.vx, vy = m.vy || 0, fl = wave(t, 9.1, 13.3, 6.1) * Math.min(1, Math.hypot(wx, wz) * 0.08);
    const water = this.mode === 'swim', g = water ? -0.5 : 1, S = (a, i, to, k, c) => { for (let j = 0; j < n; j++) { a[i + 1] += ((to - a[i]) * k - a[i + 1] * c) * h; a[i] += a[i + 1] * h; } };
    this.tip[1] += ay * 1.4; this.pack[1] += -ay * 0.055; this.charm[1] += -ay * 1.6 + this.acc * dt * 0.8; this.charm[3] += this.turn * dt * 2;
    S(this.tip, 0, clamp(wz * 0.035, -0.45, 0.30) + clamp(vy * -0.06, -0.3, 0.6) * -1 + fl * 0.25 - (water ? 0.3 : 0), 130, 9); S(this.tip, 2, clamp(wx * 0.05, -0.5, 0.5) - this.turn * 0.05 + fl * 0.15, 110, 9); S(this.pack, 0, 0, 420, 24); S(this.pack, 2, clamp(-this.acc * 0.006, -0.05, 0.05), 260, 20);
    r.local(B.tip, -this.tip[0], this.tip[2], 0); r.local(B.pack, this.pack[2] + this.pack[0] * 0.6, 0, 0);
    // the lantern hangs straight down, whatever the back does
    const O = this.out, lean = (O[hrx] + O[srx]) * g; S(this.charm, 0, clamp(-lean + clamp(wz * 0.05, -0.8, 0.5) * -1 * 0.6, -1.3, 1.3), 70, 3.2); S(this.charm, 2, clamp(-(O[hrz] + O[srz]) + clamp(wx * 0.04, -0.5, 0.5), -0.7, 0.3), 70, 3.2); r.local(B.charm, this.charm[0], 0, this.charm[2]);
    this.packY = this.pack[0];
  }
}
const mulTo = (o, i, a, b, j) => { const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };   // hips (bone 0) times b
const ZERO = [0, 0, 0], ahead = (F, fore) => F.s * fore;
//             T    hand out, up, forward  grip up, forward  twist  lean
const CAST = [[0, -0.03, -0.20, 0.29, 0.62, 0.78, 0, 0], [0.38, 0.13, 0.17, -0.02, 0.42, -0.90, -0.42, -0.14], [0.45, 0.13, 0.18, -0.03, 0.36, -0.93, -0.44, -0.15], [0.57, -0.02, 0.02, 0.45, 0.22, 0.97, 0.20, 0.16], [0.72, -0.02, -0.06, 0.41, 0.35, 0.93, 0.12, 0.08], [1, -0.03, -0.215, 0.285, 0.62, 0.78, 0, 0]];
const STOW = [[0, 0.02, -0.30, 0.22, -0.6, -0.6], [0.30, 0.16, 0.10, 0.06, 0.2, -0.6], [0.48, 0.06, 0.10, -0.15, 0.9, 0.1], [0.62, 0.05, 0.08, -0.16, 0.9, 0.1], [0.80, 0.18, -0.05, 0.05, 0.1, -0.7], [1, 0.09, -0.47, 0.07, -0.2, -1]];
