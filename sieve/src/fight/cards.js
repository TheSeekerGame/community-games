// What the cards make of a blow or a shot once it has struck, and what stays of it: splinters that burst, strands between those hurt, a shield, a trail to blow up.
//   const C = new Cards(hand)      struck(b, p, a, dealt, power, cold) by a blow      shot(b, h) by something that flew      landed(a) a whole blow has come down      guard(h) -> true: the hit on oneself is taken by the shield, or answered      next(a) -> whom to go on to after a kill      update(dt) clear()
// K is a Key of fight/chain.js: K.has(word), K.el. The harm of a card is a part of what the blow did, so it grows with the weapon.
import { ELEMENTS } from './shots.js';
import { rnd } from './bits.js';
import { Gifts } from './gifts.js';
import { Powers } from './powers.js';
import { clamp, dist, norm, dot, smooth, TAU } from '../core/math.js';
import { Quaternion, Vector3 } from '../three.js';

const Q = new Quaternion(), Q1 = new Quaternion(), V = new Vector3(), UP = new Vector3(0, 1, 0), HOT = [1, 0.74, 0.4], STEEL = [0.2, 0.21, 0.225], PALE = [0.62, 0.57, 0.48], CURE = [0.4, 1, 0.6], tint = (el) => ELEMENTS[el]?.tint || HOT, along = (d) => Q.setFromUnitVectors(UP, V.set(d[0], d[1], d[2]).normalize());
export class Cards {
  constructor(H) { this.H = H; this.W = H.W; this.E = H.E; this.P = H.pieces; this.of = new Map(); this.ties = []; this.falls = []; this.beads = []; this.flung = []; this.gifts = new Gifts(this); this.powers = new Powers(this); this.clear(); }
  clear() { this.of.clear(); this.ties.length = this.falls.length = this.beads.length = this.flung.length = 0; this.shield = this.wait = this.swell = this.swellT = this.answer = 0; this.power = false; this.gifts.clear(); this.powers.clear(); }
  // all over again, as if nothing had been struck yet (a round of ui/preview.js): what lies about or stands there may stay
  renew() { this.of.clear(); this.ties.length = this.falls.length = 0; this.shield = this.wait = this.swell = this.answer = 0; this.power = false; const G = this.gifts; G.n = G.dashed = G.ghost = 0; G.fresh = new WeakSet(); G.armed = new WeakSet(); this.powers.renew(); for (const o of G.G) { o.last = -9; o.met = new Map(); } }
  // what is remembered of a beast for a few seconds
  note(b) { let q = this.of.get(b); if (!q) this.of.set(b, q = { n: 0, sum: 0, stun: 0, burst: 0, el: null, side: rnd(TAU) }); q.t = 0; return q; }
  over(p, h) { const u = this.W.you.up; return [p[0] + u[0] * h, p[1] + u[1] * h, p[2] + u[2] * h]; }
  round(p, r, not = null) { return this.W.foes().filter((f) => f.b !== not && !f.b.dead && dist(f.b.mid, p) - f.b.half < r).map((f) => f.b); }
  way(p, b) { const u = this.W.you.up, d = [0, 1, 2].map((i) => b.mid[i] - p[i]), k = dot(d, u); return norm(d.map((c, i) => c - u[i] * k + 1e-4)); }
  deal(b, dmg, el = '', d = this.way(this.W.you.pos, b), o = null) { return this.W.harm(b, { by: this.W.you, side: 'you', dmg, mix: this.H.mix, element: el || '', dir: d, pos: b.mid.slice(), ...o }); }
  // everything goes up at a place: hurt by dmg in the middle, and off their feet. of: it is he who bursts, the others get less
  blast(p, r, dmg, el = '', of = null) {
    const E = this.E, S = E.flat(p), T = tint(el); E.bit(18, 5, p, { out: 5, up: 3.4, life: 0.45, size: 0.05, color: T }); E.ring(S, r, 9); E.chips(S, 7); E.scar(S, r * 0.55); this.W.X.glow(p, T, r * 0.7, 1.3); this.W.jolt(0.3); this.W.said?.('burst', { pos: p });
    if (dmg) for (const b of this.round(p, r)) { const d = this.way(p, b); this.deal(b, dmg * (of && of !== b ? 0.28 : 1) * (1 - 0.4 * clamp(dist(b.mid, p) / (r + b.half), 0, 1)), el, d, { heavy: 1 }); b.fling?.(d.map((c) => c * 3.2), 3.6); }
  }
  // what an element looks like where it strikes. Shock goes on to one more
  spark(b, p, el, dmg) {
    const E = this.E, T = tint(el); if (el === 'fire') E.bit(9, 5, p, { out: 2.2, up: 2.6, wide: 0.2, life: 0.7, size: 0.05, color: T }); else if (el === 'ice') E.bit(9, 3, p, { out: 3, up: 2.2, life: 0.7, size: 0.075, color: [0.62, 0.86, 0.96] }); else if (el === 'acid') E.bit(10, 1, p, { out: 2.6, up: 2.4, life: 0.7, size: 0.04, color: T });
    else if (el === 'shock') { let o = null, m = 9; for (const q of this.round(b.mid, 4, b)) { const l = dist(q.mid, b.mid); if (l < m) { m = l; o = q; } } if (o) { this.W.X.streak(b.mid, o.mid, { color: T, wide: 0.06, power: 1.8, life: 0.2, kind: 'bolt' }); this.deal(o, dmg * 0.35, el, undefined, { small: true }); } }
  }
  struck(b, p, a, dealt, power, cold) {
    const K = a.K, H = this.H; if (K.el) this.spark(b, p, K.el, dealt); if (b.dead) a.fell = true; if (K.has('ready')) H.waits.move = Math.max(0, H.waits.move - 0.4 * Math.min(1, dealt / a.dmg * 2)); if (K.has('swell')) { this.swell = Math.min(8, this.swell + 1); this.swellT = 1.6; }
    this.gifts.hit(b, p, a, cold); this.powers.hit(b, p, a, dealt, cold);
    if (K.has('drain')) for (let i = 0; i < 4; i++) this.beads.push({ from: p.slice(), t: -i * 0.045, T: rnd(0.7, 0.5), a: rnd(TAU), r: rnd(0.75, 0.35) }); if (K.has('shell')) this.raise(); if (K.has('stun') && a.whole) this.daze(b, a.key === 'hit' ? 0.9 : 1.7); this.words(b, K, K.el, dealt, power, cold);
  }
  shot(b, h) { if (h.shot.own) { if (b.dead) this.powers.kill(b); } else if (h.by === this.W.you) this.powers.hit(b, b.mid, null, h.dmg, this.cold(b)); if (h.by === this.W.you) this.gifts.flown(b, h); if (b.dead) this.gifts.hit(b, b.mid, null, false); const W = h.shot.words, K = { has: (m) => W.includes(m) }; if (K.has('stun')) this.daze(b, 0.9); if (K.has('drain')) this.beads.push({ from: b.mid.slice(), t: 0, T: rnd(0.7, 0.5), a: rnd(TAU), r: rnd(0.75, 0.35) }); if (K.has('shell')) this.raise(); for (const e of h.shot.also || []) if (!b.dead) this.deal(b, h.dmg * 0.22, e, h.dir, { small: true }); if (K.has('pull')) { const q = this.note(b); if (!(this.H.t < q.pull)) { q.pull = this.H.t + 0.7; this.round(b.mid, 4.2, b).slice(0, 6).forEach((c, i) => { const w = this.way(b.mid, c); c.drag?.(this.W.drop(b.mid.map((v, j) => v + w[j] * (b.half + c.half * 0.6 + 0.1 * i))), 0.26); }); } } this.words(b, K, h.element, h.dmg, 0.9, this.cold(b)); }
  cold(b) { return b.stun > 0 || b.frozen > 0 || b.slow > 0; }
  // nobody is stunned without end
  daze(b, s) { const q = this.note(b); if (this.H.t < q.stun) return; q.stun = this.H.t + 2.6; b.daze?.(s); }
  // the words that are the same for a blow and for a shot. cold: it was stunned or frozen before
  words(b, K, el, dmg, power, cold) {
    if (K.has('mark')) { const q = this.note(b); q.sum += dmg; if (++q.n > 2) { const s = q.sum * 0.36; q.n = q.sum = 0; this.W.later(0.09, () => this.blast(b.mid.slice(), 2.3, s, el, b)); } else this.E.bit(3, 3, b.mid, { out: 2, up: 1.6, life: 0.6, size: 0.045, color: PALE }); }
    if (K.has('shatter') && cold) { const q = this.note(b); if (this.H.t > q.burst) { q.burst = this.H.t + 0.5; this.W.later(0.06, () => this.blast(b.mid.slice(), 2.2, dmg * 0.5, el, b)); } }
    if (K.has('spread') && el) this.note(b).el = [el, dmg]; if (K.has('crash') && power >= 0.8) this.falls.push({ b, dmg: dmg * 0.4, el, t: 0 });
    if (K.has('tie')) { const L = this.ties, i = L.findIndex((q) => q.b === b); if (i >= 0) L[i].t = 0; else L.push({ b, t: 0 }); if (L.length > 5) L.shift(); for (const q of L) if (q.b !== b && !q.b.dead) this.deal(q.b, dmg * 0.35, '', undefined, { small: true }); }
  }
  // once more over a wider place, for a part of what the blow did: everybody anew, whoever it met before
  again(a, S, r, part, power, up) { this.H._shock(S, r, { ...a, took: new Map(), full: part }, power, up, part); }
  // the ground gives way in a jagged line, on from where the blow fell; or all round
  quake(a, S, round) {
    const H = this.H, E = this.E, met = { ...a, took: new Map(), full: 0.22 }, go = (q, r, n) => { E.scar(q, r); E.slabs(q, r * 1.05, n, 0.01, 1.2); E.chips(q, 4); E.ring(q, r, 5); this.W.jolt(0.3); H._shock(q, r, met, 0.9, 1, 0.22); }; if (round) return this.W.later(0.1, () => go(S, 2.4, 14));
    const d = E.dir(H.yaw), l = E.dir(H.yaw + Math.PI / 2); for (let i = 1; i <= 5; i++) this.W.later(i * 0.06, () => go(E.flat([0, 1, 2].map((j) => S.p[j] + d[j] * i * 0.85 + l[j] * (i % 2 ? 0.45 : -0.45))), 0.95, 6));
  }
  landed(a) {
    this.gifts.landed(a);
    const K = a.K, H = this.H, E = this.E, me = E.flat(this.W.you.pos), wide = a.name === 'whirl' || a.name === 'leap', S = wide ? me : E.flat(H._ahead(1.6)); if (K.has('quake')) this.quake(a, a.name === 'lunge' ? me : S, wide);
    if (K.end === 'pool') this.pool(S.p, 1.5, 2.6, a.dmg * 0.05, K.el); else if (K.end === 'burst') this.blast(this.over(S.p, 0.6), 2.4, a.dmg * 0.25, K.el); if (a.dash) return;
    if (H.K.crown === 'break') for (const [r, w] of [[1.7, 0.02], [3.1, 0.1]]) this.W.later(w, () => { E.crash(me, r, Math.round(r * 6)); this.W.jolt(0.6); if (r > 2) this.again(a, me, 3.6, 0.35, 1.2, 1.6); }); else if (H.K.crown === 'sky') this.round(this.W.you.mid, 7).slice(0, 5).forEach((b, i) => H.skies.push({ b, a, t: -i * 0.07 - 0.05 }));
  }
  pool(at, r, secs, dmg, el) { this.W.arms?.pool({ side: 'you', by: this.W.you, at, r, secs, dmg, mix: this.H.mix, element: el || '', tint: tint(el) }); }
  // the weapon goes through what one has left lying: it blows up
  light(x, a) {
    const A = this.W.arms; if (!A) return; const by = (p) => { const f = this.H._plane([0, 1, 2].map((i) => p[i] - this.W.you.pos[i])); return x.near(f[0], f[1]); }, up = (p) => this.blast(this.over(p, 0.4), 2.4, a.dmg * 0.55, a.K.el);
    for (let i = A.pools.length - 1; i >= 0; i--) { const p = A.pools[i]; if (p.side === 'you' && by(p.at) < p.r + 0.2) { A.pools.splice(i, 1); up(p.at); } } for (const p of A.L) if (p.on && p.rest && p.side === 'you' && by(p.pos) < 0.8) { p.on = false; up(p.pos); }
  }
  raise() { if (!this.shield && this.H.t > this.wait) this.shield = 1e-3; }
  guard(h) {
    const H = this.H, a = H.act, b = h.by, Y = this.W.you; if (h.pool) { this.gifts.hurt(); this.powers.hurt(); return false; }
    if (a && !a.dash && a.K.has('riposte') && b?.mid && H.t > this.answer && dist(b.mid, Y.mid) < 4 + b.half) { this.answer = H.t + 1.5; this._clang(); const d = this.way(Y.pos, b); this.deal(b, a.dmg * 1.2, a.K.el, d, { heavy: 1 }); b.fling?.(d.map((c) => c * 4), 3.6); return true; }
    if (!this.shield) { this.gifts.hurt(); this.powers.hurt(); return false; } this.shield = 0; this.wait = H.t + 4; this._clang(); this.powers.broke(); for (let i = 0; i < 9; i++) { const d = this.E.dir(rnd(TAU)), v = rnd(3.4, 1.5), k = rnd(4, 1.5); this.P.fly(Y.mid, d.map((c, j) => c * v + Y.up[j] * k), [0.1, 0.16, 0.035], STEEL, 1.3); } return true;
  }
  _clang() { const Y = this.W.you; this.W.stop(0.08); this.W.jolt(0.25); this.E.bit(12, 5, Y.mid, { out: 4.5, up: 2, life: 0.35, size: 0.04, color: HOT }); this.W.said?.('guard', { pos: Y.pos }); }
  // not more than three in a row
  next(a) { return a.fell && a.K.has('chase') && a.chain < 3 ? this.W.foes().find((f) => !f.b.dead && f.l < 7.5) || null : null; }
  update(dt) {
    this.gifts.update(dt); this.powers.update(dt);
    const Y = this.W.you, u = Y.up, P = this.P, E = this.E;
    for (let i = this.flung.length - 1; i >= 0; i--) { const q = this.flung[i], b = q.b; if ((q.t += dt) > 0.05 && (!b.thrown || b.gone || q.t > 2)) { this.flung.splice(i, 1); continue; } for (const o of this.round(b.mid, b.half * 0.8, b)) if (!q.met.has(o)) { q.met.add(o); const d = this.way(b.mid, o); this.deal(o, q.dmg, '', d); o.fling?.(d.map((c) => c * 2.6), 2.6); E.puff(o.pos, 4, 1.8); this.W.stop(0.03); } }      // whom a thrown one meets on its way falls with it
    if ((this.swellT -= dt) < 0) this.swell = Math.max(0, this.swell - dt * 14);
    for (const [b, q] of this.of) {
      if (b.dead && q.el) { const [el, dmg] = q.el; q.el = null; for (const o of this.round(b.mid, 5, b)) { this.W.X.streak(b.mid, o.mid, { color: tint(el), wide: 0.07, power: 1.7, life: 0.3, kind: el === 'shock' ? 'bolt' : 'line' }); this.note(o).el = [el, dmg]; this.deal(o, dmg * 0.5, el); } }
      if (b.dead || (q.t += dt) > 6) { this.of.delete(b); continue; } for (let i = 0; i < q.n; i++) { const d = E.dir(q.side + i * 2.3), r = b.half * 0.75; P.put([0, 1, 2].map((j) => b.mid[j] + d[j] * r + u[j] * 0.15), along(this.over(d, 0.5)), [0.07, 0.5, 0.07], PALE, 0.25); }      // splinters that stand in it
    }
    for (let i = this.falls.length - 1; i >= 0; i--) { const q = this.falls[i], b = q.b; if ((q.t += dt) < 0.05 || (b.thrown && q.t < 3 && !b.gone)) continue; this.falls.splice(i, 1); this.blast(this.over(b.pos, 0.4), 1.9, q.dmg, q.el, b); }
    for (let i = this.ties.length - 1; i >= 0; i--) { const q = this.ties[i]; if ((q.t += dt) > 3 || q.b.dead) this.ties.splice(i, 1); } for (let i = 1; i < this.ties.length; i++) { const p = this.ties[i - 1].b.mid, q = this.ties[i].b.mid; P.put(p.map((c, j) => (c + q[j]) / 2), along(q.map((c, j) => c - p[j] + 1e-4)), [0.03, dist(p, q) * 1.05, 0.03], PALE, 0.25); }
    for (let i = this.beads.length - 1; i >= 0; i--) { const q = this.beads[i], f = (q.t += dt) / q.T; if (f < 0) continue; if (f >= 1) { this.beads.splice(i, 1); continue; } const e = smooth(0, 1, f), o = Math.sin(f * Math.PI) * q.r, d = E.dir(q.a), k = 0.075 * (1 - 0.5 * f), p = [0, 1, 2].map((j) => q.from[j] + (Y.mid[j] - q.from[j]) * e + (d[j] + u[j] * 0.6) * o); P.put(p, Q.identity(), [k, k, k], CURE, 1); this.W.X.glow(p, CURE, 0.13, 0.35); }
    if (this.shield) { const k = this.shield = Math.min(1, this.shield + dt * 4); for (let i = 0; i < 3; i++) { const b = this.H.t * 0.9 + i * 2.094, d = E.dir(b); along(u).multiply(Q1.setFromAxisAngle(UP, b)); P.put([0, 1, 2].map((j) => Y.mid[j] + d[j] * 0.75 + u[j] * 0.1), Q, [0.42 * k, 0.62 * k, 0.075], STEEL); } }
  }
}
