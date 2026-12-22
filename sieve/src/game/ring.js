// Ringing the fork. Two tones beat against each other; as you hold, the fork is drawn toward
// the thing's own note, the beating slows, stands still for a moment, and passes. Let go in
// the stillness. How far apart they start is how much of a stranger the thing is to you.
import { clamp } from '../core/math.js';
export class Ring {
  constructor() { this.on = false; this.t = 0; this.phase = 0; this.beat = 0; this.near = 0; this.target = null; this.clean = 0; }
  start(target, kin, weight = 1, cap = 1) { this.cap = cap; this.stuck = 0; this.on = true; this.t = 0; this.phase = 0; this.target = target; this.b0 = (0.9 + 4.2 * (1 - clamp(kin, 0, 1))) * weight; this.rate = 1.35 + 0.25 * this.b0; this.at = this.b0 / this.rate; this.beat = this.b0; this.near = 0; }
  update(dt) { if (!this.on) return; this.t += dt; const d = this.t - this.at; this.beat = Math.abs(d) * this.rate; this.phase += this.beat * dt * Math.PI * 2; this.near = clamp(1 - Math.abs(d) / Math.max(0.9, this.at), 0, 1); if (this.cap < 1 && d < 0 && this.near >= this.cap) { this.near = this.cap; this.t -= dt; if ((this.stuck += dt) > 3.2) return this.release(); return null; }      /* the note is too small for it: a gap stays open */ if (d > 2.4) return this.release(); return null; }
  release() { if (!this.on) return null; this.on = false; const d = Math.abs(this.t - this.at); this.clean = clamp(1.12 - d / (0.75 + (this.easy || 0)), 0, 1); const r = { target: this.target, clean: this.clean, ok: this.clean > 0.12 && !(this.cap < 1), early: this.t < this.at, short: this.cap < 1 && this.stuck > 0.15 }; this.target = null; return r; }
  cancel() { this.on = false; this.target = null; }
}
