// How the ship flies. She points where the hand points, at once. One throttle that stays where it is set; the speed it means grows with the distance to the nearest
// ground (`fast`: a better engine, `jet`: better thrusters, both made in the workshop), so the same hand crosses a system and skims a treetop. The ship is never lost and
// never breaks: it slows before the ground, rights itself in air, holds still when the throttle is at nothing.
//   set        0..1, what the hand has set: W raises it, S lowers it, and it stays. Follows `throttle` while she flies herself
//   throttle   0..1, what the engine really does: goes to `set`, or to 1 while Space is held
//   vel        where she really goes, which swings after the nose; `way` its direction without rise and push from the ground
//   rolling    -1..1, how hard the hand rolls her (A, D out in space). Low over ground and in air the same keys turn her, leaning
// Frame: the body it is near (which does not turn, see universe/system.js) or the system.
import * as THREE from '../three.js';
import { clamp, damp, lerp, smooth, norm, len } from '../core/math.js';
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4();
const HAND = 2.2e5, SPOOL = 9;
export const CALM = 0.35;                                       // the most that is left of the throttle when the hand takes over from the autopilot
// a stick or two keys at once: a thumb pushed sideways does not touch the throttle, nor the other way round
const firm = (v) => { const a = Math.abs(v); return a < 0.25 ? 0 : Math.sign(v) * Math.min(1, (a - 0.25) / 0.45); };
const NONE = [0, 0], ZERO = new THREE.Vector3();
export class Flight {
  // by hand, out where nothing is near: the speed she can reach (m/s), and the seconds it takes. A better engine (`fast`) raises it
  constructor() { this.pos = [0, 0, 0]; this.q = new THREE.Quaternion(); this.vel = new THREE.Vector3(); this.throttle = 0; this.speed = 0; this.bank = 0; this.state = 'fly'; this.k = 0; this.legs = 0; this.ramp = 0; this.alt = 1e9; this.max = 100; this.course = null; this.boost = 0; this.up = new THREE.Vector3(0, 1, 0); this.rise = 0; this.near = 1e9; this.want = new THREE.Quaternion(); this.held = false; this.dir = new THREE.Vector3(0, 0, 1); this.on = 0; this.arrived = null; this.fast = 1; this.jet = 1; this.set = 0; this.way = new THREE.Vector3(0, 0, 1); this.rolling = 0; this.ease = 1; }
  get landed() { return this.state === 'landed'; }
  // the hand on the throttle: a stick or a key moves it, and it stays. Near nothing it falls to nothing, so that stopping needs no care
  lever(dt, m) {
    m = firm(m); if (m > 0) this.set = Math.max(0.06, Math.min(1, this.set + m * 0.55 * dt)); else if (m < 0) this.set = Math.max(0, this.set + m * 0.8 * dt);
    if (m <= 0 && this.set < 0.05) this.set = 0; return m < 0 && this.set === 0;      // true: held down at nothing, she brakes harder
  }
  // terra: the ground here or null; near: distance to the nearest surface of anything; air: 0..1 how thick the air is;
  // up: which way is up where there is no ground; deep: out among the suns (space/deep.js moves her, this only turns her)
  update(dt, input, o) {
    const was = (this._was || (this._was = new THREE.Quaternion())).copy(this.q), end = this._end || (this._end = this.q.clone());
    if (this.q.angleTo(end) > 1e-6) this.way.applyQuaternion(end.invert().premultiply(this.q));      // turned from outside: another frame, and the way she goes turns with it
    this._fly(dt, input, o); end.copy(this.q); if (this.state !== 'fly') { this.way.set(0, 0, 1).applyQuaternion(this.q); this.rolling = 0; this._auto = false; return; }
    // she leans into a turn, whoever turns her: how far the nose has gone round, seen from where it was
    v1.set(0, 0, 1).applyQuaternion(this.q).applyQuaternion(was.invert()); const right = Math.atan2(-v1.x, v1.z); this.bank = damp(this.bank, Math.abs(right) > 0.5 ? 0 : clamp(right / Math.max(dt, 1e-3) * 0.42, -0.75, 0.75), 3.5, dt);
  }
  _fly(dt, input, { terra, near, air, piloted, up = null, deep = false }) {
    const P = this.pos; let h = 1e9; if (terra) { const l = len(P); this.up.set(P[0] / l, P[1] / l, P[2] / l); const g = terra.altAt(P); h = l - terra.R - Math.max(g, terra.sea ?? -1e9); this.alt = h; } else { this.alt = near; if (up) this.up.set(up[0], up[1], up[2]); } this.near = near; this.h = h;
    if (this.state === 'guided') { if (this.view) this._toView(dt, piloted && input && (input.held('run') || Math.abs(input.move[1]) > 0.5)); return; } if (this.state === 'landing' || this.state === 'landed' || this.state === 'lifting') return this._ground(dt, terra);
    const on = piloted && input, m = on ? input.move : NONE, look = on && !this.course && !input.held('sit') ? input.look : NONE; this.boost = damp(this.boost, on && input.held('run') ? 1 : 0, 4, dt); this.rise = damp(this.rise, on ? (input.held('jump') || input.held('alt1') ? 1 : 0) - (input.held('down') ? 1 : 0) : 0, 5, dt);
    let hard = false; if (!deep && !this.course) { if (on) { hard = this.lever(dt, m[1]); const run = input.held('run'), d = (run ? 1 : this.set) - this.throttle; this.throttle += clamp(d, -dt * (m[1] < 0 ? 2.4 : 1) * this.jet, dt * (run ? 0.8 : 1.4)); }      /* she goes as fast as it is set, all the way while Space is held, and then as before */ else this.throttle = damp(this.throttle, terra && air > 0.2 ? 0.1 : 0, 0.5, dt); }
    this._turn(dt, look, this.course ? 0 : m[0], terra, air, h);
    const f = v1.set(0, 0, 1);
    if (deep) { this._auto = false; this.way.copy(f).applyQuaternion(this.q); if (this.course) this._steer(dt); this.legs = damp(this.legs, 0, 2, dt); this.ramp = damp(this.ramp, 0, 3, dt); return; }
    // how fast "all the way" is here: more the further everything is
    const own = !this.course, off = own && terra ? smooth(0.1, 0.7, Math.min(v2.copy(f).applyQuaternion(this.q).dot(this.up), this.way.dot(this.up))) : 0, top = clamp(near * (0.9 + 0.6 * smooth(6e3, 9e4, near)) * (1 + 5 * off * smooth(600, 4000, near)), 90 + 110 * smooth(20, 260, h), own ? HAND : 5e6) * (h < 2000 ? Math.sqrt(this.fast) : this.fast) * (1 + this.boost * (this.course ? 1.4 : 0.5)) * (this.course && this.course.sun ? 2 : 1); if (own && this._auto) this.set = this.throttle = Math.min(CALM, Math.pow(this.speed / top, 2 / 3)); this._auto = !own;      /* the hand takes over: calmly on, no faster than she goes */
    let want = this.throttle * Math.sqrt(this.throttle) * top; if (this.course) { want = Math.min(top, this._steer(dt)); this.set = this.throttle; if (!this.course) this._auto = false; } this.max = top;
    const v0 = this.speed; this.speed = damp(this.speed, want, want < this.speed ? (hard ? 7 : 4) * this.jet : this.course ? 5 : 3, dt); if (own && this.speed > v0) this.speed = Math.min(this.speed, v0 + (60 + HAND * this.fast * smooth(300, 3e4, near) / SPOOL) * dt); if (this.speed < 0.05 && want === 0) this.speed = 0;
    f.applyQuaternion(this.q); const w = this.way; if (!own || this.speed < 1) w.copy(this.course && this.on > 0.8 ? this.dir : f); else { w.lerp(f, 1 - Math.exp(-dt * lerp(12, lerp(3.2, 5.5, air), smooth(10, 300, this.speed)))); if (w.lengthSq() < 0.01) w.copy(f); else w.normalize(); }      /* she has weight: the way she goes swings after her nose */
    this.vel.copy(w).multiplyScalar(this.speed); if (terra) this.vel.addScaledVector(this.up, this.rise * this.jet * clamp(h * 0.5, 14, 160) * (air > 0.02 ? 1 : 0.6));
    if (terra && h < 420 && !(this.course && this.course.land)) {   // the ground pushes back, softly, from what lies ahead, and lifts the nose
      const ahead = 1.4, a = [P[0] + this.vel.x * ahead, P[1] + this.vel.y * ahead, P[2] + this.vel.z * ahead], low = Math.min(h, len(a) - terra.R - Math.max(terra.altAt(a), terra.sea ?? -1e9)), floor = 9 + Math.min(34, this.speed * 0.12); if (low < floor) { this.vel.addScaledVector(this.up, (floor - low) * 1.7); const dip = -f.dot(this.up); if (dip > 0) this.q.premultiply(q1.setFromAxisAngle(v3.crossVectors(f, this.up).normalize(), dip * Math.min(1, 2.6 * dt))); }
    }
    P[0] += this.vel.x * dt; P[1] += this.vel.y * dt; P[2] += this.vel.z * dt; if (terra) { const l = len(P), g = Math.max(terra.altAt(P), terra.sea ?? -1e9) + 4.5; if (l - terra.R < g) { const s = (terra.R + g) / l, sink = this.vel.dot(this.up); P[0] *= s; P[1] *= s; P[2] *= s; if (sink < 0) this.vel.addScaledVector(this.up, -sink); } }
    this.legs = damp(this.legs, 0, 2, dt); this.ramp = damp(this.ramp, 0, 3, dt);
  }
  // The hand's part goes straight into where she should point, and she follows within a tenth of
  // a second: nothing carries on after the hand has stopped. Then the horizon comes back by itself.
  _turn(dt, look, side, terra, air, h) {
    const w = this.want; if (!this.held) { w.copy(this.q); this.held = true; }
    // A and D: low down and in air they turn her, level, and she leans; out in space they roll her, and the horizon waits until the hand is done
    const low = terra ? Math.max(smooth(0.05, 0.35, air), 1 - smooth(600, 2500, h)) : 0; side = firm(side); this.yaw = damp(this.yaw || 0, side * low * 1.05 * this.jet, 6, dt); this.rolling = damp(this.rolling, side * (1 - low), 6, dt); if (Math.abs(this.rolling) < 1e-3) this.rolling = 0;
    if (this.yaw) w.premultiply(q1.setFromAxisAngle(this.up, -this.yaw * dt)); if (this.rolling) w.multiply(q1.setFromAxisAngle(v3.set(0, 0, 1), this.rolling * 1.9 * dt));
    this._rest = side && low < 1 ? 0 : (this._rest ?? 9) + dt; this.ease = Math.max(low, smooth(1.2, 3.5, this._rest)); const dy = look[0]; let dx = look[1];
    if (terra && air > 0.3) { const p = v2.set(0, 0, 1).applyQuaternion(w).dot(this.up); if ((p > 0.97 && dx < 0) || (p < -0.97 && dx > 0)) dx = 0; }      // no loops in air
    if (dy) w.multiply(q1.setFromAxisAngle(v2.set(0, 1, 0), -dy)); if (dx) w.multiply(q2.setFromAxisAngle(v3.set(1, 0, 0), dx));
    const near = terra ? 1 - smooth(0.25, 1.6, h / terra.R) : 0, k = (terra ? near * (0.7 + 1.6 * air) : 0.4) * this.ease;
    if (k > 0) { const f = v2.set(0, 0, 1).applyQuaternion(w), flat = 1 - Math.pow(Math.abs(f.dot(this.up)), 6), r = v3.set(1, 0, 0).applyQuaternion(w).dot(this.up), u = v3.set(0, 1, 0).applyQuaternion(w).dot(this.up); w.premultiply(q1.setFromAxisAngle(f, -Math.atan2(r, u) * (1 - Math.exp(-dt * k * flat)))); }
    w.normalize(); if (!this.course) this.q.slerp(w, 1 - Math.exp(-dt * 15)).normalize(); else this.held = false; if (!this.course) this.turn = 0;
  }
  // Fly itself to course: { pos, radius, hold, way: [{ pos, r }], land }. way: what to go round. Returns how fast.
  _steer(dt) {
    const c = this.course, P = this.pos, d = this.dir.set(c.pos[0] - P[0], c.pos[1] - P[1], c.pos[2] - P[2]), l = d.length() || 1, left = l - c.radius - c.hold; d.divideScalar(l); if (c.way) this._round(d, l, c.way); if (c.hung?.length) this._round(d, l, c.hung);
    const face = v2.copy(d); if (c.land && left < 1500) { v3.set(0, 0, 1).applyQuaternion(this.q); face.copy(d).addScaledVector(this.up, -d.dot(this.up)); if (face.lengthSq() < 0.02) face.copy(v3).addScaledVector(this.up, -v3.dot(this.up)); face.normalize().addScaledVector(this.up, -0.22 * smooth(100, 1500, left)).normalize(); }
    v3.copy(this.up); if (Math.abs(face.dot(v3)) > 0.985) v3.set(0, 1, 0).applyQuaternion(this.q); m1.lookAt(face, ZERO, v3); q1.setFromRotationMatrix(m1); const off = this.q.angleTo(q1); this.turn = Math.min(off * 2.4 + 0.02, 0.8 * this.jet, (this.turn || 0) + dt * 0.9 * this.jet); if (off > 1e-5) this.q.rotateTowards(q1, off * (1 - Math.exp(-dt * this.turn / off))); this.held = false; this.on = c.land && left < 1500 ? 1 : v3.set(0, 0, 1).applyQuaternion(this.q).dot(d); this.throttle = damp(this.throttle, left < 0 ? 0 : 0.8, 2, dt);
    if (left < (c.land ? 70 : Math.max(4, c.radius * 0.03))) { this.arrived = c; this.course = null; this.throttle = this.set = 0; return 0; } return (left * 1.1 + 12) * smooth(0.1, 0.8, this.on);
  }
  _round(d, l, way) {                                           // the nearest thing in the way: aim past its shoulder instead
    let best = 1e18, B = null; for (const s of way) { const x = s.pos[0] - this.pos[0], y = s.pos[1] - this.pos[1], z = s.pos[2] - this.pos[2], t = x * d.x + y * d.y + z * d.z, q = x * x + y * y + z * z, r2 = s.r * s.r; if (q > r2 && (t < 0 || t > l)) continue; if (q - t * t >= r2 || (q <= r2 && t < -0.35 * Math.sqrt(q))) continue; if (t < best) { best = t; B = s; } } if (!B) return;
    const x = B.pos[0] - this.pos[0], y = B.pos[1] - this.pos[1], z = B.pos[2] - this.pos[2], q = Math.sqrt(x * x + y * y + z * z); v3.set(d.x * best - x, d.y * best - y, d.z * best - z); if (v3.lengthSq() < q * q * 1e-6) { v3.set(0, 1, 0).applyQuaternion(this.q); v3.addScaledVector(d, -v3.dot(d)); } v3.normalize();
    if (q <= B.r) d.set(-x / q, -y / q, -z / q).addScaledVector(v3, 0.8).normalize(); else d.set(x + v3.x * B.r * 1.12, y + v3.y * B.r * 1.12, z + v3.z * B.r * 1.12).normalize();
  }
  // ---- the end of a way between suns: she comes to rest where the whole system can be seen, a little above it, her nose on its sun
  overlook(reach) {
    const P = this.pos, l = len(P), y = P[1] / l, s = Math.sin(0.42), flat = Math.hypot(P[0], P[2]) / l || 1e-6, Y = Math.abs(y) < s ? (y < 0 ? -s : s) : clamp(y, -0.8, 0.8), k = Math.sqrt(1 - Y * Y) / flat, R = Math.min(l * 0.92, reach), T = 3.4;
    const to = [P[0] / l * k * R, Y * R, P[2] / l * k * R], way = Math.hypot(to[0] - P[0], to[1] - P[1], to[2] - P[2]), v0 = Math.min(this.speed, way * 2.2 / T); this.state = 'guided'; this.view = { k: 0, T, from: P.slice(), to, m: [0, 1, 2].map((i) => -P[i] / l * v0 * T) }; this.course = null; this.held = false; this.set = 0;
  }
  _toView(dt, skip) {
    const V = this.view, P = this.pos; V.k = Math.min(1, V.k + dt / V.T); const t = V.k, a = 2 * t * t * t - 3 * t * t + 1, b = t * t * t - 2 * t * t + t, c = 1 - a, was = [P[0], P[1], P[2]]; for (let i = 0; i < 3; i++) P[i] = a * V.from[i] + b * V.m[i] + c * V.to[i];
    if (dt > 0) this.vel.set((P[0] - was[0]) / dt, (P[1] - was[1]) / dt, (P[2] - was[2]) / dt); this.speed = this.vel.length(); this.throttle = damp(this.throttle, 0, 1.6, dt); m1.lookAt(v3.set(-P[0], -P[1], -P[2]).normalize(), ZERO, v2.set(0, 1, 0)); q1.setFromRotationMatrix(m1); const off = this.q.angleTo(q1); if (off > 1e-5) this.q.rotateTowards(q1, Math.min(1.1 * dt * smooth(0, 0.12, t), off * (1 - Math.exp(-dt * 3.4)))).normalize();
    if (t >= 1 || (skip && t > 0.25)) { this.view = null; this.state = 'fly'; this.held = false; if (t >= 1) { this.speed = this.throttle = 0; this.vel.set(0, 0, 0); } }
  }
  // ---- coming down and going up. spot: { pos, normal } already chosen. away: [{ pos, radius }] not there
  findSpot(terra, R0 = 0, away = null) {
    const P = this.pos, l = len(P), u = [P[0] / l, P[1] / l, P[2] / l], t = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], E = norm([t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]), N = [u[1] * E[2] - u[2] * E[1], u[2] * E[0] - u[0] * E[2], u[0] * E[1] - u[1] * E[0]]; let best = null, bs = 1e9; const keep = away?.map((h) => { const k = terra.R / len(h.pos); return { pos: h.pos.map((c) => c * k), radius: h.radius }; });      // both on the sphere, whatever their height
    for (let i = 0; i < 150; i++) { const r = R0 + 4.2 * Math.sqrt(i) * (1 + i * 0.06), a = i * 2.39996, p = [0, 1, 2].map((k) => P[k] + (E[k] * Math.cos(a) + N[k] * Math.sin(a)) * r), q = norm(p); if (keep?.some((h) => Math.hypot(q[0] * terra.R - h.pos[0], q[1] * terra.R - h.pos[1], q[2] * terra.R - h.pos[2]) < h.radius + 45)) continue; let lo = 1e9, hi = -1e9, c = 0; for (const [x, y] of [[0, 0], [8, 0], [-8, 0], [0, 6], [0, -6], [6, 6], [-6, -6], [6, -6], [-6, 6]]) { const s = norm([0, 1, 2].map((k) => q[k] * terra.R + E[k] * x + N[k] * y)), al = terra.alt(s); lo = Math.min(lo, al); hi = Math.max(hi, al); if (!x && !y) c = al; } if (terra.sea !== null && lo < terra.sea + 0.5) continue; const sc = (hi - lo) * 9 + r * 0.1; if (sc < bs) { bs = sc; best = { dir: q, alt: (hi * 0.65 + c * 0.35), tilt: hi - lo }; } }
    if (best && best.tilt < 5) return best; if (terra.sea !== null && terra.altAt(P) < terra.sea + 0.5) return { dir: u, alt: Math.max(terra.altAt(P), terra.sea - 0.35), tilt: 0, water: true };      /* nothing but sea: she floats */ return null;
  }
  land(spot) { this.state = 'landing'; this.k = 0; this.spot = spot; this.from = this.pos.slice(); this.fromQ = this.q.clone(); this.course = null; this.throttle = this.set = 0; }
  settle(spot, q) { this.state = 'landed'; this.k = 1; this.spot = spot; this.legs = 1; this.ramp = 1; this.speed = this.set = 0; this.vel.set(0, 0, 0); if (q) this.q.copy(q); }
  lift() { if (this.state !== 'landed') return; this.state = 'lifting'; this.k = 0; this.set = 0; this.from = this.pos.slice(); }
  _ground(dt, terra) {
    const P = this.pos; if (!terra) { this.state = 'fly'; return; } this.speed = damp(this.speed, 0, 2, dt); this.bank = damp(this.bank, 0, 2, dt); this.held = false;
    if (this.state === 'landed') { this.legs = damp(this.legs, 1, 2, dt); this.ramp = damp(this.ramp, this.hold ? 0 : 1, 1.6, dt); this.vel.set(0, 0, 0); return; }
    const S = this.spot, u = v2.set(S.dir[0], S.dir[1], S.dir[2]), L = terra.R + S.alt, was = [P[0], P[1], P[2]];
    if (this.state === 'landing') {
      const d0 = Math.hypot(this.from[0] - S.dir[0] * L, this.from[1] - S.dir[1] * L, this.from[2] - S.dir[2] * L), T = clamp(3.6 + d0 / 26, 4.5, 11); this.k = Math.min(1, this.k + dt / T * this.jet); const k = this.k, a = smooth(0, 0.62, k), b = Math.pow(smooth(0.25, 1, k), 0.85), hov = clamp(d0 * 0.35, 9, 60);
      for (let i = 0; i < 3; i++) P[i] = lerp(this.from[i], S.dir[i] * (L + hov * (1 - b)), a); const f = v1.set(0, 0, 1).applyQuaternion(this.fromQ); f.addScaledVector(u, -f.dot(u)); if (f.lengthSq() < 0.01) { f.set(0, 1, 0).applyQuaternion(this.fromQ); f.addScaledVector(u, -f.dot(u)); } f.normalize(); m1.makeBasis(v3.crossVectors(u, f).normalize(), u, f); q1.setFromRotationMatrix(m1); this.q.slerpQuaternions(this.fromQ, q1, smooth(0, 0.7, k)); this.legs = smooth(0.3, 0.75, k); if (k >= 1) { this.state = 'landed'; this.touched = true; }
    } else { this.k = Math.min(1, this.k + dt / 3.8 * this.jet); const k = this.k, h = 34 * k * k * (3 - 2 * k); for (let i = 0; i < 3; i++) P[i] = this.from[i] + S.dir[i] * h; this.legs = 1 - smooth(0.35, 0.8, k); this.ramp = 1 - smooth(0, 0.3, k); if (k >= 1) { this.state = 'fly'; this.throttle = 0.3; this.lifted = true; } }
    if (dt > 0) this.vel.set((P[0] - was[0]) / dt, (P[1] - was[1]) / dt, (P[2] - was[2]) / dt);
  }
}
