// The great ones of the air. At most one near you, and not in every world: a line with rowing vanes that goes over the hills
// in wide turns, or a roof of film whose threads come down to the ground, slowly, over whoever stands there. Bodies: life/meek.js loom, canopy.
//   new Aloft(herd, spec, at, r)      update(dt, t, player, herd)      dispose()      a being for whoever looks: spec pos dist creature
import { clamp, lerp, TAU } from '../core/math.js';
import { hash2 } from '../core/hash.js';
import { makeCreature } from './fauna.js';
import { Mover, bearing, onGround, flat, far } from './creature-move.js';

const V = [0, 0, 0], W = [0, 0, 0], D = [0, 0, 0];
export class Aloft {
  constructor(herd, spec, at, r) {
    const c = this.creature = makeCreature(spec, herd.world, { phase: r.range(0, TAU) }), long = this.long = spec.meek === 'loom', up = at.map((v) => v / Math.hypot(...at)); this.herd = herd; this.spec = spec; this.r = r; this.id = hash2(spec.seed, 53); this.kind = 'aloft'; this.role = spec.role; this.home = at.slice(); this.goal = null; this.low = long ? spec.size * .16 + 9 : c.plan.drop + 1.6; this.high = long ? spec.size * r.range(.5, .8) + 22 : this.low + 9; this.pass = 0;
    const body = this.body = new Mover(herd.stage, herd.terra, c, at, bearing(up, r.range(0, TAU)), { hover: this.high }); body.hops = false; this.pos = body.pos; this.facing = body.f; this.up = body.up; this.height = c.height; this.dist = 1e9; this.fade = 0; c.fade = 0; this.gone = false; this.rung = false; this.calm = 0; this.met = this.seen = false; this.state = 'fly'; this.next = 0; this.turn = r.sign();
  }
  // where to: past you, now and then right over you; else about its home
  _way(P, t) {
    const r = this.r, over = this.pass++ % 2 === 0, u = P.map((v) => v / Math.hypot(...P)); this.next = t + (this.long ? 60 : 150); this.over = over; for (let i = 0; i < 3; i++) D[i] = P[i] - this.pos[i]; flat(D, u); const s = over ? r.range(-12, 12) : r.sign() * r.range(70, 170), x = [u[1] * D[2] - u[2] * D[1], u[2] * D[0] - u[0] * D[2], u[0] * D[1] - u[1] * D[0]], past = this.long ? r.range(160, 300) : r.range(60, 120);
    for (let i = 0; i < 3; i++) W[i] = P[i] + x[i] * s + D[i] * past; onGround(this.herd.terra, W, u, 0, 0, W, false); this.goal = W.slice();
  }
  update(dt, t, player, herd) {
    const c = this.creature, b = this.body, P = player.pos; this.dist = far(this.pos, P); this.fade = clamp(this.fade + (this.gone ? -dt : dt) * .25, 0, 1); c.fade = this.fade; if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * .8); c.flash = (this.flash || 0) ** 2; c.light = lerp(.55, 1.2, herd.night); c.near(this.dist < 260); c.shadow(this.dist < 170);
    if (!this.goal || t > this.next || this._flat(this.goal) < (this.long ? 40 : 14)) this._way(P, t); for (let i = 0; i < 3; i++) V[i] = this.goal[i] - this.pos[i]; flat(V, this.up); const near = this._flat(P);
    // it comes lower where it passes over you, and lower at dusk
    const h = this.long ? lerp(this.low, this.high, clamp((near - 30) / 170, this.over ? 0 : .55, 1)) * (herd.dusk ? .8 : 1) : lerp(this.low, this.high, clamp((near - 20) / 160, 0, 1)); b.hover = Math.max(h, this.low); b.drive(dt, c.walkSpeed * (this.long ? 1.25 : 1), V, this.long ? .16 : .08); c.want.state = near < 60 ? 'display' : 'stand'; b.move(dt, t);
    if (!this.seen && this.fade > .6 && this.dist < Math.min(480, herd.see * .5) && herd._seen(this.pos, .5)) { this.seen = true; herd.bus?.emit('giant-seen', { spec: this.spec, being: this, dist: this.dist }); }
  }
  _flat(p) { let l = 0, q = 0; for (let i = 0; i < 3; i++) { const e = p[i] - this.pos[i]; l += e * this.up[i]; q += e * e; } return Math.sqrt(Math.max(0, q - l * l)); }
  dispose() { this.body.dispose(); }
}
