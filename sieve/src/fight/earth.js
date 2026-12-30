// What a heavy blow does to the ground: dust, chips, cracks, slabs and spikes out of it. Every piece lies as the ground lies where it is.
//   new Earth(W, pieces)      flat(p) -> S { p, n }: the ground there      on(S, b, r, h) a place on it: bearing b (0 ahead, + to the left), r metres off, h up      dir(b) that way as a vector
//   bit(n, kind, p, o) puff(p, n, s) ring(S, r, n) scar(S, r, secs) chips(S, n, k) slabs(S, r, n, wait, tall) spikes(S, r, n, wait) crash(S, r) all of it at once      update(dt)
import { rnd } from './bits.js';
import { smooth, TAU } from '../core/math.js';

const DUST = [0.2, 0.165, 0.14], SOIL = [0.062, 0.05, 0.045];
export class Earth {
  constructor(W, pieces) { this.W = W; this.P = pieces; this.scars = []; }
  get dust() { return this.W.dust || DUST; }
  soil(k = rnd(1.8, 0.9)) { return (this.W.soil || SOIL).map((c) => c * k); }
  dir(b) { const { e, n } = this.W.you, s = Math.sin(b), c = Math.cos(b); return [e[0] * s + n[0] * c, e[1] * s + n[1] * c, e[2] * s + n[2] * c]; }
  flat(p) { const q = this.W.drop(p.slice()); return { p: q, n: this.W.normal(q) }; }
  on(S, b, r, h = 0) { const d = this.dir(b), u = this.W.you.up, n = S.n, k = h - r * (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / Math.max(0.4, u[0] * n[0] + u[1] * n[1] + u[2] * n[2]); return [0, 1, 2].map((i) => S.p[i] + d[i] * r + u[i] * k); }
  bit(n, kind, p, o) { const E = this.W.fxs; if (!E) return; E._axes(p); E.burst(n, kind, p, { a: 1, drag: 2, ...o }); }
  puff(p, n, s) { const u = this.W.you.up; this.bit(n, 0, [0, 1, 2].map((i) => p[i] + u[i] * 0.06), { out: 1.5 * s, up: 0.35, life: 0.65, size: 0.16 + 0.06 * s, color: this.dust, a: 0.5, drag: 3.2, wide: 0.12 }); }
  ring(S, r, n) { for (let i = 0; i < n; i++) { const b = (i + rnd(0.7)) / n * TAU; this.bit(1, 0, this.on(S, b, r * 0.22, 0.1), { out: 0.1, up: 0.25, life: 0.85, size: 0.4 + r * 0.09, color: this.dust, a: 0.7, drag: 3.4, push: this.dir(b).map((c) => c * r * 2.7) }); } }
  scar(S, r, life = 2.2) { if (this.scars.length > 26) this.scars.shift(); this.scars.push({ S, r, t: 0, life, seed: Math.floor(rnd(50)), f: this.dir(rnd(TAU)) }); }
  chips(S, n, k = 1) { const u = this.W.you.up; for (let i = 0; i < n; i++) { const b = rnd(TAU), v = rnd(3.6, 1) * k, h = rnd(5.4, 2) * k, d = this.dir(b); this.P.fly(this.on(S, b, 0.25, 0.1), [0, 1, 2].map((j) => d[j] * v + u[j] * h), [rnd(0.16, 0.05), rnd(0.16, 0.05), rnd(0.16, 0.05)], this.soil(1), 1.3); } }
  _rise(S, b, r, h, o) { const p = this.on(S, b, r), y = this.W.you.pos; if (Math.hypot(p[0] - y[0], p[1] - y[1], p[2] - y[2]) > 0.55) this.P.rise(r > 1.5 ? this.W.drop(p) : p, this.dir(b), h, this.soil(), o); }
  slabs(S, r, n, wait = 0, tall = 1) { for (let i = 0; i < n; i++) { const k = r * rnd(0.84, 0.42); this._rise(S, (i + rnd(0.6)) / n * TAU, k, rnd(0.5, 0.26) * Math.min(1.7, 0.7 + r * 0.35), { wait: wait + k * 0.06, tall, life: 1.7 }); } }
  spikes(S, r, n, wait) { for (let i = 0; i < n; i++) this._rise(S, (i + rnd(0.4)) / n * TAU, r * rnd(1.12, 0.94), rnd(1.25, 0.8) * (r > 2 ? 1.1 : 0.85), { wait, thin: true, life: 1.25 }); }
  crash(S, r, slabs = 0) { this.scar(S, r * 0.95); this.ring(S, r, Math.round(6 + r * 4)); this.chips(S, Math.round(4 + r * 4)); if (slabs) this.slabs(S, r * 0.8, slabs); }
  update(dt) { const L = this.scars; for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; if ((s.t += dt) > s.life) { L.splice(i, 1); continue; } this.W.X.mark(s.S.p, s.S.n, { r: s.r, kind: 'crack', k: 1 - Math.exp(-s.t * 26), color: s.tint || this.dust, power: 1 - smooth(s.life - 0.7, s.life, s.t), arc: s.seed, wide: s.tint ? 1.6 * Math.exp(-s.t * 1.8) : 0, facing: s.f }); } }
}
