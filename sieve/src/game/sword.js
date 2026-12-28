// The blade in the hand while something hostile is near or one has taken it out, and what a fight does to the eye. The rules are in fight.js; this only shows them: the tool in the
// right hand, the light on it (seeker/blade.js), how the body stands and where it was hit, the arms seen from inside the hood, and a small push of the camera.
//   out             the hands hold it: the lantern waits on the pack, and work.js leaves the tool in sight       light   null | { pos, color, radius }
//   update(dt)      before the figure is drawn       pose(m)   what the figure must know (seeker/poses.js)       first(dt, t)   from inside the hood -> true if there is something to see
//   eye(cam, E, dt) moves the camera a little, gives degrees to add to its width. Nothing at all with `game.calm`
import * as THREE from '../three.js';
import { clamp, damp } from '../core/math.js';

const BLOW = /^(strike|shoot|dash)/, STAND = [0, 1.45, -0.20], TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), Z = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), q = new THREE.Quaternion(), NONE = [0, 0.2, 0];
export class Sword {
  constructor(game) {
    this.g = game; this.out = false; this.k = 0; this.hot = 0; this.late = 0; this.gone = 0; this.worn = null; this.view = null; this.light = null; this._l = { pos: [0, 0, 0], color: [0, 0, 0], radius: 5 }; this.from = [0, 1]; this.m = { slope: [0, 0], wind: [0, 0, 0] }; this.lag = null; this.p = [0, 0, 0];
    this.push = [0, 0]; this.dip = [0, 0]; this.roll = [0, 0]; this.wide = 0; this.ran = false; this.heavy = 0;      // springs: how far, how fast
    const b = game.bus, on = (t, f) => b.on('fight-' + t, (d) => f(d || {}));
    on('strike', (d) => { this.hot = d.n === 2 ? 1.5 : 1; this.gone = 0; this.heavy = d.n === 2 ? 1 : 0; this.roll[1] += (d.n === 1 ? -1 : 1) * (d.n === 2 ? 0.16 : 0.05); if (d.n === 2) this.push[1] += 1.5; }); on('hit', () => { if (this.heavy && this.hot > 0.5) { this.push[1] += 1.6; this.heavy = 0; } });
    on('shoot', () => { this.gone = 0.13; this.hot = 0.8; this.push[1] -= 0.9; }); on('dash', () => { this.wide += 3.2; this.push[1] += 0.8; }); on('turned', () => { this.hot = 1.8; this.push[1] += 0.8; }); on('hurt', () => { this.roll[1] += 0.22 * (this.from[0] < 0 ? 1 : -1); this.push[1] -= 1.1; }); on('ring-out', () => { this.hot = 1.6; });
  }
  update(dt) {
    const g = this.g, F = g.fight, B = g.body3, V = g.work?.view || null, G = g.acts?.gesture; this.light = null; if (!F || !B?.blade) return; const can = F.can && !g.work?.on && !g.acts.fish && !g.ring?.on; this.late = can && (F.armed || F.drawn || (this.out && g.potions?.gulp > 0) || (this.out && G && BLOW.test(G.name))) ? 1.1 : this.late - dt; this.out = can && !!V && this.late > 0;
    if (this.out) { const C = g.work.C, want = C.gear[F.blade().id] || C.gear.cutter; if (V !== this.view || want !== this.worn) { this.view = V; this.worn = want; V.setTool(want); } V.show(true); V.tool?.quaternion.identity(); } else if (this.worn && this.k <= 0) { this.worn = null; if (V && !g.work.on) V.setTool(g.work.C.gear.cutter); }
    this.gone = Math.max(0, this.gone - dt); this.hot = Math.max(0, this.hot - dt * (2.2 + this.hot * 2.2)); const lit = this.out && this.gone <= 0; this.k = clamp(this.k + (lit ? dt / 0.12 : -dt / (this.gone > 0 ? 0.03 : 0.15)), 0, 1); const S = F.blade(), len = S.reach * (1 + 0.42 * Math.min(1, this.hot)) * this.k * (2 - this.k), at = this.view?.tipAt || NONE; B.blade.set(at, this.view?.on ? len : 0, this.hot, S.tint, 0.8 + 0.35 * S.heavy, 1.5 / Math.max(0.2, g.pipe.look.uExp.value));
    if (this.k > 0.02 && (B.root.visible || B.fp)) { const L = this._l, P = B.blade.point(0.55, B, L.pos); if (P) { const e = this.k * (0.28 + 0.75 * this.hot); for (let i = 0; i < 3; i++) L.color[i] = S.tint[i] * e; L.radius = 5 + 2 * this.hot; this.light = L; if (g.eye.first < 0.5) F.X.glow(P, S.tint, len * 0.8, 0.10 * this.k + 0.22 * this.hot); } }
    const was = this.ran; this.ran = F.dash > 0; if (was && !this.ran) this.dip[1] -= 1.1;
    if (F.hurtT > 0.95 && F.hurtFrom) { const w = g.walker, p = F.hurtFrom; v.set(p[0] - w.pos[0], p[1] - w.pos[1], p[2] - w.pos[2]); const z = v.dot(w.facing), x = v.dot(q0.crossVectors(w.up, w.facing)), l = Math.hypot(x, z) || 1; this.from[0] = x / l; this.from[1] = z / l; }
  }
  pose(m) { const D = this.g.potions; m.gulp = D?.gulp || 0; m.bottle = D?.held || null; const F = this.g.fight, a = F?.you.aim, u = F?.you.up; m.ready = this.out; m.hurt = F?.hurtT || 0; m.from = this.from; m.pitch = a ? Math.asin(clamp(a[0] * u[0] + a[1] * u[1] + a[2] * u[2], -0.8, 0.8)) : 0; }
  // the same body, standing so that the eye is between its shoulders, and only its arms are drawn (body.js)
  first(dt, t) {
    const g = this.g, B = g.body3, on = this.out && g.mode === 'foot' && !g.walker.inside && g.eye.first > 0.75; B.setFirst(on); if (!on) { this.lag = null; return false; } const w = g.walker, m = this.m, G = g.acts.gesture, E = g.stage.eye, cam = g.pipe.camera.quaternion, L = this.lag || (this.lag = cam.clone()); L.slerp(cam, 1 - Math.exp(-dt * 26)); B.root.visible = true; B.root.scale.setScalar(1); B.root.quaternion.copy(L).multiply(TURN);
    v.set(...STAND).applyQuaternion(B.root.quaternion); g.bodyAt[0] = E[0] - v.x; g.bodyAt[1] = E[1] - v.y; g.bodyAt[2] = E[2] - v.z; m.mode = 'foot'; m.speed = w.speed; m.vy = 0; m.turn = 0; m.ground = true; m.action = G?.name || null; m.actionT = G?.t || 0; m.look = null; this.pose(m); m.pitch = 0; B.hold(null); B.update(dt, t, m); return true;
  }
  eye(cam, E, dt) {
    const s = (a, k, c) => { a[1] += (-k * a[0] - c * a[1]) * dt; a[0] += a[1] * dt; }; const h = Math.min(dt, 0.03); dt = h; s(this.push, 190, 21); s(this.dip, 170, 19); s(this.roll, 210, 20); this.wide = damp(this.wide, 0, 7, h); if (this.g.calm || Math.abs(this.push[0]) + Math.abs(this.dip[0]) + Math.abs(this.roll[0]) + this.wide < 1e-3) return 0;
    v.set(0, this.dip[0], -this.push[0] * 1.6).applyQuaternion(cam.quaternion); E[0] += v.x; E[1] += v.y; E[2] += v.z; cam.quaternion.multiply(q.setFromAxisAngle(Z, this.roll[0])); return this.wide + this.push[0] * 14;
  }
}
const q0 = new THREE.Vector3();
