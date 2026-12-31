// What a weapon head does by itself, and what the crossed modules do (craft/parts.js: when, where, what), and the weapon that stands by itself for a while. All of it goes through the harm of the fight, so hides, elements and numbers are as everywhere.
//   const G = new Gifts(cards)      arm(own | null, blow, crossed, special)      hit(b, p, a, cold) once for each beast a blow or a shot meets      landed(a)      hurt()      dash() one begins to dash      flown(b, h) a shot of one's own meets b      update(dt)      clear()      stands: [{ S, t, yaw }] what hand.js draws
// How much one does is reckoned from how often it can happen (whenOf) and in how many places (HOW), so that all of them are worth about the same.
import { HOW, WHAT } from '../craft/parts.js';
import { whenOf } from '../craft/armor.js';
import { ELEMENTS } from './shots.js';
import { growTree, walk } from './chain.js';
import { rnd } from './bits.js';
import { dist, TAU } from '../core/math.js';

const PALE = [0.8, 0.86, 0.9], SHARE = [0.16, 0.24, 0.3], STAND = 5.2, REST = { hurt: 2.5, dashing: 1.4, move: 1.2, kill: 0.15, low: 0.9, crowd: 0.8 }, up_ = (p, u, h) => [p[0] + u[0] * h, p[1] + u[1] * h, p[2] + u[2] * h];
export class Gifts {
  constructor(C) { this.C = C; this.H = C.H; this.W = C.W; this.E = C.E; this.G = []; this.stands = []; this.clear(); }
  clear() { this.stands.length = 0; this.n = 0; for (const o of this.G) { o.last = -9; o.met = new Map(); } this.fresh = new WeakSet(); this.armed = new WeakSet(); this.dashed = this.ghost = 0; }
  // blow: what one blow does by itself on average. own: the head, crossed: [{ gift, el }] the modules of that sort (craft/parts.js CROSSED). special: is there one? Without it, what waits for it comes with the last hit of a combo
  arm(own, blow, crossed = [], special = true) {
    this.G = [own, ...crossed].filter(Boolean).map((x) => { const g = !special && x.gift.when === 'move' ? { ...x.gift, when: 'combo' } : x.gift, n = HOW[g.how][1], tier = x.tier ?? 0, dmg = g.stand ? blow * 0.42 / n ** 0.75 : blow * Math.min(1.7, SHARE[tier] / whenOf(g.when)[2]) / n ** 0.7, o = { g, el: x.el, tier, power: x.tier === undefined ? 0.32 : 0.5, dmg, suit: !!x.suit, tint: ELEMENTS[x.el]?.tint || x.glow || own?.glow || PALE, shot: null, last: -9, met: new Map() }; if (g.what === 'shards') { o.shot = growTree({ root: { what: 'needle', mods: [] }, element: x.el || null }); walk(o.shot, (N) => { N.S.dmg = dmg * 0.4; N.S.mix = this.H.mix; N.S.words = []; N.S.gift = true; }); } return o; }); this.own = own; const { fresh, armed, n } = this; this.clear(); this.fresh = fresh; this.armed = armed; this.n = n;      // another weapon in the hand: whom one has hit already, and how often, stays
  }
  hit(b, p, a, cold) {
    if (!this.G.length) return; const t = this.H.t, first = !a?.gave && !a?.dash, dashed = t < this.dashed, fresh = !this.fresh.has(b); if (a) { a.met_ = (a.met_ || 0) + 1; if (first) this.n++; a.gave = true; } this.fresh.add(b);
    for (const o of this.G) { const w = o.g.when; if (w === 'third' ? first && this.n % 3 === 0 : w === 'fifth' ? first && this.n % 5 === 0 : w === 'kill' ? b.dead : w === 'dash' ? first && dashed : w === 'cold' ? first && cold : w === 'fresh' ? (o.suit ? !this.armed.has(b) : fresh) : w === 'combo' ? first && a?.name === 'hit3' : w === 'low' ? first && this.W.you.hp < this.W.you.max * 0.5 : w === 'crowd' ? a?.met_ === 2 : false) { if (w === 'dash') this.dashed = 0; if (o.g.stand) this.stand(o, a, STAND + 0.8); else this.go(o, b.mid, a, b); } } this.armed.add(b);
  }
  // something one has sent off meets somebody: for the armor that is a hit like any other, all that flies at once being one
  flown(b, h) { if (h.shot.gift || h.pool || !this.G.some((o) => o.suit)) return; const t = this.H.t, one = t > (this.at_ ?? -9) + 0.12 || t < this.at_; if (one) { this.n++; this.at_ = t; } for (const o of this.G) if (o.suit && (o.g.when === 'fresh' ? !this.armed.has(b) : o.g.when === 'fifth' && one && this.n % 5 === 0)) this.go(o, b.mid, null, b); this.armed.add(b); }
  landed(a) { if (a.dash) { this.dashed = this.H.t + 2.5; return; } if (a.key !== 'move' || !a.whole) return; for (const o of this.G) if (o.g.when === 'move') { if (o.g.stand) this.stand(o, a); else { const f = this.W.you.cur?.f; this.go(o, f && !f.b.dead && f.l < 5 ? f.b.mid : up_(this.H._ahead(1.6), this.W.you.up, 0.5), a, f?.b); } } }
  dash() { for (const o of this.G) if (o.g.when === 'dashing') this.go(o, this.W.you.mid.slice(), null, null); }
  hurt() { for (const o of this.G) if (o.g.when === 'hurt') this.go(o, this.W.you.mid, null, null); }
  stand(o, a, rest = 1.2) { if (this.H.t < o.last + rest) return; o.last = this.H.t; const S = this.E.flat(this.H._ahead(1.9)); if (this.stands.length > 1) this.stands.shift(); this.stands.push({ o, S, t: 0, next: 0.55, a, yaw: this.H.yaw || 0 }); this.E.crash(S, 1); this.W.jolt(0.3); }
  // the places it happens at, one after another
  go(o, at, a, b) {
    const t = this.H.t; if (t < o.last + (REST[o.g.when] || 0.22)) return; o.last = t; o.met = new Map(); this.at(o, at, a, b);
  }
  at(o, at, a, b, from = null) {
    const g = o.g, W = this.W, H = this.H, E = this.E, one = (p, w, b_ = null) => { const f = () => this.does(o, p, a, b_); if (w) W.later(w, f); else f(); }; if (WHAT[g.what][2] || g.how === 'at') return one(at, 0, b); const Y = W.you, c = from || Y.pos;
    if (g.how === 'twice') { one(at, 0, b); one(at.slice(), 0.5, b); } else if (g.how === 'line') { const yaw = H.yaw || 0, d = E.dir(yaw); for (let i = 1; i < 5; i++) one(up_(W.drop([0, 1, 2].map((j) => c[j] + d[j] * (0.6 + i * 1.5))), Y.up, 0.4), i * 0.09); } else if (g.how === 'ring') for (let i = 0; i < 5; i++) { const d = E.dir((H.yaw || 0) + i / 5 * TAU); one(up_(W.drop([0, 1, 2].map((j) => c[j] + d[j] * 2.5)), Y.up, 0.4), i * 0.05); }
    else { const L = this.C.round(at, g.how === 'each' ? 6.5 : 7, g.how === 'jump' ? b : null).slice(0, g.how === 'each' ? 5 : 2); if (g.how === 'jump') one(at, 0, b); L.forEach((q, i) => one(q.mid.slice(), 0.06 + (g.how === 'jump' ? 0.16 : 0.05) * (i + 1), q)); if (!L.length && g.how === 'each') one(at, 0, b); }
  }
  // all within r of p: so much harm, and what else f does to them
  all(o, p, r, k, f = null, heavy = 1, el = o.el) { const C = this.C; for (const b of C.round(p, r)) { const d = C.way(p, b), n = o.met.get(b) || 0; o.met.set(b, n + 1); C.deal(b, o.dmg * k * (n ? 0.25 : 1), el, d, { heavy, small: k < 0.3 }); f?.(b, d); } }
  does(o, p, a, b) {
    const C = this.C, W = this.W, E = this.E, H = this.H, u = W.you.up, T = o.tint, S = E.flat(p), what = o.g.what; W.said?.('gift', { pos: p, what });
    switch (what) {
      case 'stones': E.spikes(S, 0.9, 7, 0.01); E.spikes(S, 0.35, 3, 0.06); E.chips(S, 5); E.ring(S, 1.1, 5); W.later(0.05, () => this.all(o, p, 1.5, 1, (q, d) => q.fling?.(d.map((c) => c * 1.6), 3.4))); break;
      case 'blast': C.blast(p, 2.1, 0, o.el); this.all(o, p, 2.1, 1.15, (q, d) => q.fling?.(d.map((c) => c * 2.6), 2.2)); break;
      case 'pool': C.pool(S.p, 1.6, 3.4, o.dmg * (o.g.stand ? 0.1 : 0.2) / HOW[o.g.how][1] ** 0.6, o.el || 'fire'); E.puff(S.p, 5, 1.4); break;
      case 'pull': { W.X.glow(p, T, 1.6, 1.2); for (let i = 0; i < 14; i++) { const d = E.dir(rnd(TAU)), r = rnd(3.4, 2.2); E.bit(1, 3, up_([0, 1, 2].map((j) => p[j] + d[j] * r), u, rnd(1.2)), { out: 0.1, up: 0.2, life: 0.4, size: 0.06, color: T, push: d.map((c) => -c * r * 2.6) }); } this.all(o, p, 4.2, 0.4, null, 0); C.round(p, 4.8, b).forEach((q, i) => { const w = C.way(p, q); q.drag?.(W.drop(S.p.map((c, j) => c + w[j] * (0.9 + q.half * 0.7 + 0.35 * i))), 0.26); }); break; }
      case 'shards': { const n = HOW[o.g.how][1] > 1 ? 3 : 6; if (W.arms) for (let i = 0; i < n; i++) W.arms.release(o.shot, up_(p, u, 0.1), E.dir((H.yaw || 0) + (i + 0.5) / n * TAU), { by: W.you, reach: 5, not: b }); E.bit(10, 3, p, { out: 3.4, up: 2, life: 0.5, size: 0.06, color: T }); this.all(o, p, 1.2, 0.4); break; }
      case 'bolt': { const e = up_(p, u, 11); W.X.streak(e, S.p, { color: T, wide: 0.16, power: 2.4, life: 0.24, kind: 'bolt' }); W.X.streak(up_(e, E.dir(rnd(TAU)), 1.4), p, { color: T, wide: 0.07, power: 1.8, life: 0.18, kind: 'bolt' }); W.X.glow(p, T, 1.8, 1.8); E.scar(S, 0.8); E.chips(S, 3); this.all(o, p, 1.5, 1.15); break; }
      case 'rain': { const s = 0.62, at = S.p.slice(); E.P.fall(at, s, E.soil(), () => { const q = E.flat(at); E.crash(q, 1.8, 4); W.jolt(0.45); this.all(o, p, 2.2, 1.25, (x, d) => x.fling?.(d.map((c) => c * 2.4), 3)); }); break; }
      case 'daze': E.ring(S, 2.6, 12); W.X.mark?.(S.p, S.n, { r: 2.6, kind: 'ring', k: 1, color: T }); W.jolt(0.3); this.all(o, p, 2.6, 0.5, (q) => C.daze(q, 1.2)); break;
      case 'chill': for (let i = 0; i < 9; i++) { const d = E.dir(rnd(TAU)); E.bit(2, 3, up_([0, 1, 2].map((j) => p[j] + d[j] * rnd(1.8)), u, 0.1), { out: 0.6, up: 1.6, life: 0.8, size: 0.09, color: [0.62, 0.86, 0.96] }); } E.scar(S, 1.7, 3); this.all(o, p, 2.3, 0.7, null, 0, 'ice'); break;
      case 'quake': E.scar(S, 1.5); E.slabs(S, 1.5, 9, 0.01, 1.3); E.chips(S, 6); E.ring(S, 1.7, 7); W.jolt(0.35); this.all(o, p, 1.9, 1, (q, d) => q.fling?.(d.map((c) => c * 2.6), 2.4)); break;
      case 'lift': E.puff(S.p, 8, 2); E.ring(S, 1.4, 6); for (let i = 0; i < 6; i++) E.bit(1, 0, up_(p, u, 0.2 * i), { out: 0.5, up: 5, life: 0.5, size: 0.3, color: E.dust, a: 0.5 }); this.all(o, p, 1.9, 0.7, (q, d) => q.fling?.(d.map((c) => c * 0.8), 6.4)); break;
      case 'heal': { const n = o.g.stand ? 2 : 6; for (let i = 0; i < n; i++) C.beads.push({ from: p.slice(), t: -i * 0.05, T: rnd(0.7, 0.5), a: rnd(TAU), r: rnd(0.8, 0.4) }); W.heal?.(o.g.stand ? 3 : Math.min(9, 1.6 / whenOf(o.g.when)[2])); break; }
      case 'shield': C.raise(); break;
      case 'power': C.power = C.power || o.power; W.X.glow(H.right.b, T, 0.8, 1.6); break;
      case 'ghost': this.ghost = 0.4 + 0.15 * o.tier; break;
      case 'ready': H.waits.move = Math.max(0, H.waits.move - Math.min(3, 0.45 / whenOf(o.g.when)[2])); W.X.glow(H.right.b, T, 0.7, 1.4); break;
    }
  }
  // the shadow comes once the blow is over: then there is a whole blow to repeat
  over(a) { if (this.ghost && this.H.tape.a === a) { this.H._again(this.ghost); this.ghost = 0; } }
  update(dt) {
    const L = this.stands, u = this.W.you.up; for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; s.t += dt; if (s.t > STAND || dist(s.S.p, this.W.you.pos) > 60) { this.E.puff(s.S.p, 6, 1.6); this.E.chips(s.S, 4, 0.7); L.splice(i, 1); continue; } this.W.X.glow(up_(s.S.p, u, 1.3), s.o.tint, 0.5 + 0.25 * Math.sin(s.t * 6.28), 0.5); if (s.t > s.next) { s.next += 1; s.o.met = new Map(); const near = this.C.round(s.S.p, 5.5), b = near[0]; this.W.X.glow(up_(s.S.p, u, 1.2), s.o.tint, 1.4, 1.3); if (b) this.W.X.streak(up_(s.S.p, u, 1.3), b.mid, { color: s.o.tint, wide: 0.05, power: 1.2, life: 0.18 }); if (b || WHAT[s.o.g.what][2] || s.o.g.how === 'ring') this.at(s.o, b && s.o.g.how !== 'ring' ? b.mid.slice() : up_(s.S.p, u, 0.5), s.a, b || null, s.S.p); } }

  }
}
