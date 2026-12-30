// The eye. Behind the shoulder outside, inside the hood when close or aboard, and a slower,
// lower, wider one when you sit. Writes eye (doubles, in the walker's frame) and a quaternion.
import * as THREE from '../three.js';
import { clamp, damp, lerp, smooth } from '../core/math.js';
const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), t = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4();
export class Eye {
  constructor() { this.eye = [0, 0, 0]; this.q = new THREE.Quaternion(); this.dist = 4.6; this.want = 4.6; this.first = 0; this.side = 0.55; this.sit = 0; this.drift = 0; this.bob = 0; this.fov = 62; this.sway = 0; this.lead = new THREE.Vector3(); this.sm = [0, 0, 0]; this.at = [0, 0, 0]; this.free = 1; this.close = false; this.duck = this.rise = 0; this.H = [0, 0, 0]; this.B = [0, 0, 0]; this.fresh = true; this.nk = this.nt = 0; this.nat = [0, 0, 0]; this.war = 0; }
  // o.near: null | { eye }: a place close to something, for as long as it is given (game/cutting.js), o.rush: back from it in a hurry; nk: how far it is on its way there, 0..1
  // o: { firstPerson, sitting, target (bool: something held), zoom, reduce }
  update(dt, w, env, o) {
    if (o.wheel) { this.want = clamp(this.want * Math.exp(o.wheel * 0.09), 1.2, 11); if (this.want < 1.5 && o.wheel < 0) o.onFirst?.(true); }
    u.copy(w.up); f.copy(w.view); r.crossVectors(f, u).normalize(); const p = w.pitch; f.multiplyScalar(Math.cos(p)).addScaledVector(u, Math.sin(p)); const fp = o.firstPerson || this.close; this.first = damp(this.first, fp ? 1 : 0, 7, dt); this.sit = damp(this.sit, o.sitting ? 1 : 0, 0.7, dt);
    // war: in a fight it stands further off and over the left shoulder. The weapon is on the right, and whoever stands before one is not hidden by one's own back
    // follow the body with a little give, but never lag in its own frame when it is carried. As if it had moved evenly through the frame: then the way it is
    // behind depends on the speed alone. A plain damp came closer in every long frame and fell back after it, a good hand's breadth to and fro on the hoverbike
    const S = this.sm, fresh = this.fresh, A = this.at, k = Math.exp(-dt * 14); this.fresh = false; for (let i = 0; i < 3; i++) { const p = w.pos[i], lag = (p - A[i]) / (Math.max(dt, 1e-4) * 14); S[i] = fresh || Math.abs(p - S[i]) > 6 ? p : p - lag + (S[i] - A[i] + lag) * k; A[i] = p; }
    const step = w.ground && w.speed > 0.5 ? Math.sin(w.stride / (0.62 + w.speed * 0.115) * Math.PI) : 0; this.bob = damp(this.bob, step * (fp ? 0.035 : 0.012) * (o.reduce ? 0 : 1), 10, dt); const head = (w.mode === 'swim' ? 1.35 : lerp(1.6, 0.95, this.sit)) * (1 + 0.85 * (o.tall || 0)) + this.bob;
    const slim = Math.min(1, (globalThis.innerWidth || 1) / (globalThis.innerHeight || 1)), /* a phone held upright: less to the side, or one stands at the edge */ war = this.war = damp(this.war, w.fights && !fp ? 1 : 0, 2.2, dt); this.off = damp(this.off || 0, o.beside ? 1 : 0, 2.6, dt); this.dist = damp(this.dist, lerp(this.want, 6.4, this.sit) * (o.target ? 0.72 : 1) * (w.mode === 'glide' ? 1.45 : 1) * (o.back || 1) * (1 + 0.5 * war) * (1 + 0.5 * (o.tall || 0)) * (w.inside && !fp ? 0.55 : 1), 3.2, dt); const side = lerp(this.side + this.off * 0.75, -1.75 * slim, war) * (1 - this.sit * 0.2) * Math.min(1, this.dist / 4), E = this.eye;
    // never through the ship: how much of the way back is free. Asked of the whole way, not of where the eye is now, so that the answer cannot chase itself. In at once, out gently
    if (w.inside) { this.free = 0; this.close = true; } else if (env.meet) { const H = this.H, B = this.B; for (let i = 0; i < 3; i++) { H[i] = S[i] + u.getComponent(i) * (head + 0.18); B[i] = H[i] - f.getComponent(i) * this.dist + r.getComponent(i) * side; } const g = env.gap(H), c = g < 0 ? this.free : env.meet(H, B, Math.min(0.7, g * 0.6)); this.free = this.close && this.first > 0.99 ? 0 : Math.min(fresh ? c : damp(this.free, c, c < this.free ? 20 : 5, dt), g < 0 ? 1 : env.meet(H, B, Math.min(0.3, g * 0.3))); this.close = c < 1 && c * this.dist < (this.close ? 1.6 : 1.3); } else this.free = 1;      // no room for a back: through the hood
    const near = (1 - this.first) * this.free, d = this.dist * near, sd = side * near;
    for (let i = 0; i < 3; i++) { const U = i === 0 ? u.x : i === 1 ? u.y : u.z, F = i === 0 ? f.x : i === 1 ? f.y : f.z, Rr = i === 0 ? r.x : i === 1 ? r.y : r.z; E[i] = lerp(S[i], w.pos[i], this.first) + U * (head + 0.18 * (1 - this.first)) - F * d + Rr * sd; }
    if (d > 0.3 && env.sight) { const H = this.hd || (this.hd = [0, 0, 0]), hh = head + 0.1; H[0] = S[0] + u.x * hh; H[1] = S[1] + u.y * hh; H[2] = S[2] + u.z * hh; const c = env.sight(H, E); if (c < 1) for (let i = 0; i < 3; i++) E[i] = H[i] + (E[i] - H[i]) * c; }      // nor with a shut door in between
    if (d > 0.3) { const h = env.floor(E, true).h + lerp(0.45, 0.3, this.sit), l = env.level(E), need = Math.max(0, h - l); this.rise = this.rise > need ? damp(this.rise, need, 8, dt) : env.f?.surface === 'metal' ? need : 0; const k2 = Math.max(need, this.rise); if (k2 > 0) { E[0] += u.x * k2; E[1] += u.y * k2; E[2] += u.z * k2; } env.push(E, 0.3, true); }
    if (env.meet) { const B = this.B; for (let i = 0; i < 3; i++) B[i] = E[i] - u.getComponent(i) * 1.1; const k = this.duck = damp(this.duck, w.inside || d > 0.9 ? 0 : env.meet(E, B, 0.35, true) * 1.1 * smooth(0.9, 0.3, d), 14, dt); if (k > 1e-3) for (let i = 0; i < 3; i++) E[i] -= u.getComponent(i) * k; }      // under the belly one ducks
    if (o.sitting && !o.touched) { this.drift += dt * 0.012; }
    // in and out softly at both ends, and without camera sway in one step. From one such place to the next it glides
    { const N = o.near; this.nt = w.inside ? 0 : o.reduce ? (N ? 1 : 0) : clamp(this.nt + (N ? dt / 0.5 : -dt / (o.rush ? 0.2 : 0.5)), 0, 1); if (N) for (let i = 0; i < 3; i++) this.nat[i] = this.nk < 0.02 || o.reduce ? N.eye[i] : damp(this.nat[i], N.eye[i], 8, dt); this.nk = smooth(0, 1, this.nt); }
    if (this.nk > 0.002) {      // past the shoulder in a bow, never through whoever stands there, and over the ground. The place itself has been looked at before (cutting.js _stand)
      const k = this.nk, bow = 0.62 * 4 * k * (1 - k) * near; for (let i = 0; i < 3; i++) E[i] = lerp(E[i], this.nat[i], k) + r.getComponent(i) * bow; if (k < 1) { const up = Math.max(0, env.floor(E, true).h + 0.25 - env.level(E)); if (up > 0) for (let i = 0; i < 3; i++) E[i] += u.getComponent(i) * up; }
    }
    // look a little above the shoulder line
    z.copy(f).negate(); r.crossVectors(u, z).normalize(); t.crossVectors(z, r); m.makeBasis(r, t, z); this.q.setFromRotationMatrix(m); this.fov = damp(this.fov, (o.zoom ? 18 : o.fov ?? 62) + (w.speed > 8 && !o.reduce ? 5 : 0) - this.sit * 8, o.zoom ? 6 : 3, dt);
  }
}
