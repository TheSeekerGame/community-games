// The form of a beast, worn. One learns it by holding the scanner on a beast while it attacks. It is that very beast (its whole spec is kept), of one's own size, and it does what the
// beast did, by the same moves (beasts/moves.js): told in a third of the time, for one is quicker of mind.
//
//   const W = new Worn(F, form)      W.strike() W.special() -> began?      W.place(dt, t) every frame      W.pace: how fast it runs beside oneself      W.dispose()
import { Beast } from '../beasts/beast.js';
import { MOVES, phase } from '../beasts/moves.js';
import { BEASTLY } from '../beasts/matter.js';
import { clamp, lerp, len, norm } from '../core/math.js';
import { flat } from '../life/creature-move.js';
import { blendOf } from './hides.js';

export const FORMS = 8;
const QUICK = 0.36, SIZE = [1.3, 2.1], STILL = [0, 0, 0];
// what is kept of one
export const formOf = (b, n) => { const s = JSON.parse(JSON.stringify(b.spec)); s.size = clamp(s.size, SIZE[0], SIZE[1]); s.id = (s.id ^ 0x5f0a) >>> 0; if (s.clan) s.clan.ways = null; return { spec: s, name: s.name, world: n }; };
export class Worn extends Beast {
  constructor(F, form) {
    super(F, form.spec, F.place.world, F.g.walker.pos, { facing: [F.g.walker.facing.x, F.g.walker.facing.y, F.g.walker.facing.z] }); this.side = 'you'; this.form = form; this.you = true; this.state = 'fight'; this.power = 1.55 + .12 * (form.spec.level || 1); this.mix = blendOf([[BEASTLY[form.spec.hide].prop, 4], ['hard', 1]]); this.pace = clamp(form.spec.speed / 6, .85, 1.35); this.hover = this.air ? Math.max(.55, this.low * .9) : 0; this.h = this.hover; this.slowK = QUICK; this.aimed = { pos: [0, 0, 0], mid: [0, 0, 0], vel: STILL, dead: false };
    const M = form.spec.moves, near = M.filter((m) => MOVES[m].near < 3 && MOVES[m].far < 6); this.near_ = near.length ? near : [M[0]]; const rest = M.filter((m) => !this.near_.includes(m) && !['call', 'rally', 'guard'].includes(m)); this.far_ = rest.length ? rest : [this.near_[this.near_.length - 1]]; this.i = 0; this.j = 0; this.cd = 0;
  }
  // it is not driven from inside: feet, turning and falling are the walker's
  _aimed() { const F = this.F, T = F.on; if (T && !T.dead) { this.T = T; return; } const a = this.aimed, p = F.at || this.at(8); for (let i = 0; i < 3; i++) { a.pos[i] = a.mid[i] = p[i]; } this.T = a; }
  begin(id) { const m = MOVES[id]; if (!m || (this.move && phase(this.move.m, this.st, QUICK)[0] < 2)) return false; this.F._aim(); this._aimed(); this.move = { id, m, n: 0, done: false }; this.st = 0; this.hitOnce = false; for (let i = 0; i < 3; i++) this.goal[i] = this.T.pos[i]; this.F.drop(this.goal); const d = this.toward(); this.F._face(d); return true; }
  strike() { if (!this.begin(this.near_[this.i % this.near_.length])) return false; this.i++; return true; }
  special() { if (this.cd > 0) return false; const id = this.far_[this.j % this.far_.length]; if (!this.begin(id)) return false; this.j++; this.cd = Math.max(1.6, MOVES[id].cool * .6); return true; }
  place(dt, t) {
    const F = this.F, w = F.g.walker, c = this.c; this.t += dt; this.cd = Math.max(0, this.cd - dt); this.flash = Math.max(0, this.flash - dt * 7); this.kick = Math.max(0, (this.kick || 0) - dt * 6); this.guarding = Math.max(0, this.guarding - dt); for (let i = 0; i < 3; i++) { this.pos[i] = w.pos[i]; this.up[i] = w.up.getComponent(i); this.f[i] = w.facing.getComponent(i); } flat(this.f, this.up); this.dashed = false; this.w = clamp(w.turn || 0, -2, 2);
    if (this.move) { this._aimed(); this._doing(dt); } if (this.dashed) { w.thrust = this.push_; } if (this.jump) { const j = this.jump; j.t += dt; const k = clamp(j.t / (j.T * .7), 0, 1); this.lift = j.high * 4 * k * (1 - k); for (let i = 0; i < 3; i++) TH[i] = j.dir[i] * j.v / .7; w.thrust = TH; if (k >= 1) { this.jump = null; this.lift = 0; this.move?.m.land?.(this); F.shake(this.pos, .35); F.burst('dust', this.at(0), this.tint, 1.6); } }
    const R = F.terra.R, ground = len(w.pos) - R; this.alt = F.alt(w.pos); const over = Math.max(0, ground - this.alt); this.lift = Math.max(this.jump ? this.lift : 0, 0) + 0; const lift = this.lift; this.h = this.hover + over; this._pose(dt); this._seat(dt || 1e-4); this.lift = lift; const s = this.k; c.root.scale.set(s, s, s); c.alt = this.alt + (over > .3 ? over : 0); c.flash = this.flash; c.want.speed = w.speed; c.want.turn = this.w; c.want.alert = F.armed || F.drawn ? 1 : .2; c.want.look = null; c.light = .6 + .4 * F.night; c.root.visible = F.g.eye.first < .75; c.update(dt, t); this._feel();
  }
  _rouse() {} hurt() { return 0; }
}
const TH = [0, 0, 0]; void lerp; void norm;
