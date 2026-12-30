// A place to fight in without a browser: a round world of nothing, bodies that stand on it, and one with a Hand. For hand.test.mjs and power.test.mjs.
//   const A = new Arena([[left, ahead], ..], { r, high, hold })      A.arm(weapon)      A.run(secs, { hit, move, dash, go }) presses them whenever it can      A.foes[i] { took, hits, flung, pos }      A.log { stop, jolt, drops }
import { Hand } from '../src/fight/hand.js';
import { SeekerBody } from '../src/seeker/body.js';
import { Chain } from '../src/fight/chain.js';
import { Rng } from '../src/core/hash.js';
import { len } from '../src/core/math.js';

const BURNS = { acid: 1.28, fire: 1.2, ice: 1.14, shock: 1.06 }, R = 2000, D = 1 / 60; let body = null;
export class Arena {
  constructor(at, { r = 0.45, stay = true, free = () => true } = {}) {
    body ||= new SeekerBody(); const me = this, nothing = new Proxy(() => {}, { get: (_, k) => (k === 'then' ? undefined : () => {}) }); this.t = 0; this.stay = stay; this.later = []; this.log = { stop: 0, jolt: 0, drops: 0, said: [] }; this.L = at.map(([x, z], i) => ({ b: { id: i + 1, side: 'wild', dead: false, pos: [x, R, z], mid: [x, R + 0.9, z], up: [0, 1, 0], reach: 0.95, half: r, sph: [{ p: [x, R + 0.9, z], r: 0.5 }], spec: { cls: 'medium', hide: 'flesh' }, took: 0, hits: 0, flung: [0, 0, 0], fling(v, up) { this.flung = [v[0], up, v[2]]; }, drag(p) { this.dragged = true; this.pos[0] = this.mid[0] = p[0]; this.pos[2] = this.mid[2] = p[2]; }, grip() {}, daze(s) { this.dazed = s; } }, pos: [x, z], r, high: 0, l: 0, id: i + 1 }));
    this.Y = { id: 0, side: 'you', pos: [0, R, 0], mid: [0, R + 1, 0], up: [0, 1, 0], n: [0, 0, 1], e: [1, 0, 0], facing: [0, 1], go: [0, 0], held: {}, cur: null, reach: 1, aim: [0, 0, 1], sph: [{ p: [0, R + 1, 0], r: 0.4 }], muzzle(o = [0, 0, 0]) { for (let i = 0; i < 3; i++) o[i] = me.Y.pos[i] + [0, 1.2, 0.5][i]; return o; } }; const Y = this.Y;
    this.W = { you: Y, foes() { for (const f of me.L) { f.pos[0] = f.b.pos[0] - Y.pos[0]; f.pos[1] = f.b.pos[2] - Y.pos[2]; f.l = Math.hypot(f.pos[0], f.pos[1]); f.high = Math.max(0, f.b.pos[1] - R); } return me.L.filter((f) => !f.b.dead).sort((a, b) => a.l - b.l); }, free, drop(p) { me.log.drops++; p[1] = R; return p; }, normal: () => [0, 1, 0], high: (p) => p[1], X: new Proxy({ stage: { add() {}, remove() {} }, uGain: { value: 1 } }, { get: (o, k) => o[k] ?? (() => {}) }), fxs: nothing(), later: (s, f) => this.later.push({ s, f }), stop: (s) => { this.log.stop = Math.max(this.log.stop, s); }, jolt: (k) => { this.log.jolt = Math.max(this.log.jolt, k); }, said: (t, o) => this.log.said.push([t, o?.name]), harm: (b, h) => { b.took += h.dmg * (BURNS[h.element] || 1); b.hits++; return h.dmg; } };
    const F = { you: Y, actors: [Y, ...this.foes], r: new Rng(5, 'arena'), X: this.W.X, above: (p) => p[1] - R, normal: () => [0, 1, 0], wall: () => false, drop: this.W.drop, later: this.W.later, burst() {}, shake() {}, said() {}, harm: (b, h) => this.W.harm(b, h), g: {}, place: null }; this.W.arms = new Chain(F);
    this.hand = new Hand(this.W, body); this.m = { ready: true, vel: [0, 0], wind: [0, 0, 0] }; body.root.userData.at = Y.pos; body.root.position.set(0, 0, 0);
  }
  arm(w) { this.hand.arm(w, 'plates'); return this; }
  // whom Aim would mark: simply the nearest
  _cur() { const f = this.W.foes()[0]; if (!f) return null; const d = f.l || 1e-6; return { f, n: [f.pos[0] / d, f.pos[1] / d], d, r: f.r, gap: Math.max(0, d - f.r - 0.35), high: f.high, part: -1 }; }
  step(want = {}) {
    const H = this.hand, Y = this.Y; Y.cur = this._cur(); Y.go = want.go || [0, 0]; Y.held = { hit: want.hit, move: want.hold }; for (const k of ['move', 'dash']) if (want[k] && H.waits[k] <= 0 && !H.ask && (!H.act || H.act.t >= H.act.free)) H.press(k);
    for (const b of this.foes) b.sph[0].p = b.mid; this.W.arms.update(D, 1); this.m.action = null; H.motion(this.m); const f = H.face ?? 0; body.root.quaternion.setFromAxisAngle({ x: 0, y: 1, z: 0 }, f); body.update(D, this.t, this.m); const o = H.update(D); this.t += D; if (o.thrust) for (let i = 0; i < 3; i++) Y.pos[i] += o.thrust[i] * D; Y.pos[1] = Math.max(R, o.level ?? 0) + o.lift; if (o.face) Y.facing = [o.face[0], o.face[2]]; for (let i = 0; i < 3; i++) Y.mid[i] = Y.sph[0].p[i] = Y.pos[i] + (i === 1 ? 1 : 0); for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i].s -= D) <= 0) this.later.splice(i, 1)[0].f(); if (this.stay && this.home !== false && !H.act) { /* they stand; one comes back by itself */ }
    this.each?.(o);
  }
  run(secs, want) { for (let i = 0; i < secs * 60; i++) this.step(want); return this; }
  get foes() { return this.L.map((f) => f.b); }
  dispose() { this.hand.dispose(); }
}
