// The eye. Behind the shoulder outside, inside the hood when close or aboard, and a slower,
// lower, wider one when you sit. Writes eye (doubles, in the walker's frame) and a quaternion.
import * as THREE from '../three.js';
import { clamp, damp, lerp, smooth } from '../core/math.js';
const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), t = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4();
export class Eye {
  constructor() { this.eye = [0, 0, 0]; this.q = new THREE.Quaternion(); this.dist = 4.6; this.want = 4.6; this.first = 0; this.side = 0.55; this.sit = 0; this.drift = 0; this.bob = 0; this.fov = 62; this.sway = 0; this.lead = new THREE.Vector3(); this.sm = [0, 0, 0]; this.fresh = true; }
  // o: { firstPerson, sitting, target (bool: something held), zoom, reduce }
  update(dt, w, env, o) {
    if (o.wheel) { this.want = clamp(this.want * Math.exp(o.wheel * 0.09), 1.2, 11); if (this.want < 1.5 && o.wheel < 0) o.onFirst?.(true); }
    u.copy(w.up); f.copy(w.view); r.crossVectors(f, u).normalize(); const p = w.pitch; f.multiplyScalar(Math.cos(p)).addScaledVector(u, Math.sin(p)); const fp = o.firstPerson || this.tight > 0; this.first = damp(this.first, fp ? 1 : 0, 7, dt); this.sit = damp(this.sit, o.sitting ? 1 : 0, 0.7, dt);
    // follow the body with a little give, but never lag in its own frame when it is carried
    const S = this.sm, k = this.fresh ? 1 : 1 - Math.exp(-dt * 14); this.fresh = false; for (let i = 0; i < 3; i++) { if (Math.abs(w.pos[i] - S[i]) > 6) S[i] = w.pos[i]; S[i] += (w.pos[i] - S[i]) * k; S[i] += (w.vel.getComponent(i)) * 0; }
    const step = w.ground && w.speed > 0.5 ? Math.sin(w.stride / (0.62 + w.speed * 0.115) * Math.PI) : 0; this.bob = damp(this.bob, step * (fp ? 0.035 : 0.012) * (o.reduce ? 0 : 1), 10, dt); const head = (w.mode === 'swim' ? 1.35 : lerp(1.6, 0.95, this.sit)) + this.bob;
    this.off = damp(this.off || 0, o.beside ? 1 : 0, 2.6, dt); this.dist = damp(this.dist, lerp(this.want, 6.4, this.sit) * (o.target ? 0.72 : 1) * (w.mode === 'glide' ? 1.45 : 1) * (o.back || 1) * (w.inside && !fp ? 0.55 : 1), 3.2, dt); const d = this.dist * (1 - this.first), sd = (this.side + this.off * 0.75) * (1 - this.first) * (1 - this.sit * 0.2) * Math.min(1, this.dist / 4), E = this.eye;
    for (let i = 0; i < 3; i++) { const U = i === 0 ? u.x : i === 1 ? u.y : u.z, F = i === 0 ? f.x : i === 1 ? f.y : f.z, Rr = i === 0 ? r.x : i === 1 ? r.y : r.z; E[i] = lerp(S[i], w.pos[i], this.first) + U * (head + 0.18 * (1 - this.first)) - F * d + Rr * sd; }
    if (d > 0.3 && env.sight) { const H = this.hd || (this.hd = [0, 0, 0]), hh = head + 0.1; H[0] = S[0] + u.x * hh; H[1] = S[1] + u.y * hh; H[2] = S[2] + u.z * hh; const c = env.sight(H, E); if (c < 1) for (let i = 0; i < 3; i++) E[i] = H[i] + (E[i] - H[i]) * c; }      // nor with a shut door in between
    if (d > 0.3 && env.hull && !w.inside) for (let k = 0; k < 9 && env.hull(E, 0.7); k++) for (let i = 0; i < 3; i++) E[i] += ((i === 0 ? f.x : i === 1 ? f.y : f.z) * d - (i === 0 ? r.x : i === 1 ? r.y : r.z) * sd) * 0.1;      // never through the ship
    this.tight = d > 0.3 && env.hull && !w.inside && env.hull(E, 0.5) ? 0.8 : Math.max(0, (this.tight || 0) - dt);
    if (d > 0.3) { const h = env.floor(E).h + lerp(0.45, 0.3, this.sit), l = env.level(E); if (l < h) { const k2 = h - l; E[0] += u.x * k2; E[1] += u.y * k2; E[2] += u.z * k2; } env.push(E, 0.3); }
    if (d <= 0.6 && env.hull && !w.inside) for (let k = 0; k < 11 && env.hull(E, 0.35); k++) { E[0] -= u.x * 0.1; E[1] -= u.y * 0.1; E[2] -= u.z * 0.1; }      // under the belly one ducks
    if (o.sitting && !o.touched) { this.drift += dt * 0.012; }
    // look a little above the shoulder line
    z.copy(f).negate(); r.crossVectors(u, z).normalize(); t.crossVectors(z, r); m.makeBasis(r, t, z); this.q.setFromRotationMatrix(m); this.fov = damp(this.fov, (o.zoom ? 18 : o.fov ?? 62) + (w.speed > 8 && !o.reduce ? 5 : 0) - this.sit * 8, o.zoom ? 6 : 3, dt);
  }
}
