// The first thirteen seconds of a new journey: she goes down by herself, out of the dark, past the
// rings, through the cloud, to one hillside that was chosen by hand; and then you are standing at the
// open door. Nothing to press, only to look round.
import * as THREE from '../three.js';
import { clamp, lerp, smooth, len, norm, dot, add, sub, mul, cross } from '../core/math.js';
import { toBody, fromBody, turnOf } from '../universe/system.js';
import { SITES, beginAt } from './home-sun.js';

export const SITE = SITES[0];                                  // where on Favek Dam, as it always was; beginAt(world) for the one of its version
const T = 13, HIGH = 38000, FAR = 0.95, v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
// Loose stones round that place, laid by hand: the first thing one can make asks for four pieces, and the hillside itself has one within 40 m.
// And ore, four groups of three from 70 to 200 m: cutter 3, the hoverbike and the first special attack ask for 40 metal, and the place itself has 36 within 250 m
export const STONES = { seed: 2907729923, kind: 'land', at: [[-0.192273, 0.259216, 0.946487], [-0.192291, 0.259265, 0.94647], [-0.192038, 0.258963, 0.946604], [-0.191977, 0.258939, 0.946623], [-0.192145, 0.259222, 0.946512], [-0.192634, 0.259399, 0.946364], [-0.192707, 0.259429, 0.946341], [-0.191805, 0.258716, 0.946719], [-0.193002, 0.258992, 0.9464], [-0.192402, 0.259665, 0.946338], [-0.192324, 0.258272, 0.946735], [-0.192245, 0.259548, 0.946402]],
  ore: [[-0.190917, 0.261025, 0.946265], [-0.19095, 0.261276, 0.946189], [-0.191022, 0.260859, 0.946289], [-0.194314, 0.262411, 0.945189], [-0.194196, 0.262254, 0.945257], [-0.193628, 0.262619, 0.945272], [-0.197926, 0.256606, 0.946033], [-0.19775, 0.256526, 0.946092], [-0.197777, 0.256155, 0.946187], [-0.199119, 0.261719, 0.94438], [-0.198487, 0.261646, 0.944534], [-0.198932, 0.262069, 0.944323]] };
// where they lie on this world, or null. On its later version round the place of that one, the same way and as many meters off
export function stonesOf(w, which = 'at') {
  if (w.seed !== STONES.seed || w.kind !== STONES.kind) return null; if (!w.gen) return STONES[which]; const axes = (d) => { const u = norm(d), e = norm(cross([0, 1, 0], u)); return [u, e, cross(u, e)]; }, [u, e, n] = axes(SITE.dir), [U, E, V] = axes(beginAt(w).dir), k = 26379 / w.radius;
  return STONES[which].map((p) => { const a = dot(p, e) * k, b = dot(p, n) * k; return norm(U.map((c, i) => c + E[i] * a + V[i] * b)); });
}
export class Opening {
  constructor(game) { this.g = game; this.on = false; this.t = 0; this.stage = 0; this.ready = false; }
  // before the first picture: the hour of the day over there, and the ship where the fall begins
  arrange(at = null) {
    const g = this.g, b = g.sys?.bodies.find((o) => o.world.kind === 'land'); if (!b || g.saved) return; const w = b.world, site = at || beginAt(w), s = norm(site.dir);
    // the first moment from now on when the sun stands over the site as it should
    const t0 = Date.now() / 1000, high = (t) => dot(norm(toBody(b, sub([0, 0, 0], b.pos), t)), s); let best = 0; for (let i = 0; i < 720; i++) { const a = high(t0 + i / 720 * w.day), c = high(t0 + (i + 1) / 720 * w.day); if (a <= 0 && c > 0) { best = i / 720 * w.day; break; } } g.sky.shift = best + site.hour * w.day;
    g.setBody(b); const P = g.place, T0 = P.terra; g.flight.pos.splice(0, 3, ...s.map((c) => c * (T0.R + Math.max(T0.alt(s), 0) + 30))); const spot = g.flight.findSpot(T0) || { dir: s, alt: T0.alt(s), tilt: 0 }; this.spot = spot; this.R = T0.R;
    const u = spot.dir, e = norm(cross(Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u)), n = cross(u, e); this.head = norm(add(mul(e, Math.cos(site.head)), mul(n, Math.sin(site.head)))); this.axis = norm(cross(this.head, u)); this._at(0); this.ready = true; P.planet.clear(u.map((c) => c * (T0.R + spot.alt)), 13);
  }
  // turned back along the way she comes, by an angle
  _back(a) { const u = this.spot.dir, h = this.head, c = Math.cos(a), s = Math.sin(a); return [0, 1, 2].map((i) => u[i] * c - h[i] * s); }
  _at(k) {
    const g = this.g, f = g.flight, S = this.spot, e = 1 - Math.pow(1 - Math.pow(k, 1.2), 1.3), h = Math.max(0, Math.exp(lerp(Math.log(HIGH + 8), Math.log(8), e)) - 8), a = FAR * Math.pow(h / HIGH, 0.72) * smooth(1.5, 45, h), d = this._back(a), r = this.R + S.alt + h, was = f.pos.slice(); for (let i = 0; i < 3; i++) f.pos[i] = d[i] * r;
    // the nose: at the place from far off, level at the end
    const fw = [0, 1, 2].map((i) => this.head[i] * Math.cos(a) + S.dir[i] * Math.sin(a)), to = norm(sub(mul(S.dir, this.R + S.alt + h * 0.25), f.pos)), l = smooth(1500, 40, h), dir = norm([0, 1, 2].map((i) => lerp(to[i], fw[i], l))); z.set(...dir); y.set(...d); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 1e-6) y.set(...this.head); y.normalize(); x.crossVectors(y, z); q.setFromRotationMatrix(m.makeBasis(x, y, z)); f.q.copy(q); return { h, was };
  }
  start() { const g = this.g, f = g.flight; if (!this.ready) this.arrange(); if (!this.ready) return false; this.on = true; this.t = 0; this.stage = 1; g.mode = 'helm'; g.view = g.shown = 'in'; f.state = 'guided'; f.throttle = 0.4; return true; }
  update(dt) {
    if (!this.on) return; const g = this.g, f = g.flight; this.t += dt;
    if (this.stage === 1) {
      const k = clamp(this.t / T, 0, 1), { h, was } = this._at(k); if (dt > 0) f.vel.set((f.pos[0] - was[0]) / dt, (f.pos[1] - was[1]) / dt, (f.pos[2] - was[2]) / dt); f.speed = Math.min(9000, f.vel.length()); f.throttle = 0.7 * (1 - k); f.legs = smooth(140, 12, h); f.ramp = 0; if (h < 6500) g.place?.wake(this.spot.dir.map((c) => c * this.R));
      if (k >= 1) { this.stage = 2; this.t = 0; f.settle(this.spot); f.ramp = 0; f.touched = true; }
    } else if (this.stage === 2 && this.t > 1.5) {              // on your feet, the way out bright in front of you
      this.stage = 3; const A = g.ship?.anchors, at = [-0.5, g.ship?.floorAt(-0.5, 3.75) ?? 1.6, 3.75]; if (!A) { g.acts.standUp(); } else { g.mode = 'foot'; g.walker.place(g.shipWorld(at), v.set(-1, 0, 0).applyQuaternion(f.q), g.env); g.eye.first = 1; g.eye.fresh = true; g.walker.pitch = -0.05; g.bus.emit('stand-helm', {}); }
      this.on = false; g.save();
    }
  }
}
void len; void fromBody; void turnOf;
