// What a legendary part does in a fight (craft/legends.js says it in words). One per weapon. Like fight/gifts.js it goes through the harm of the fight; each is made to add about as much as the others.
//   const P = new Powers(cards)      arm(id | null, blow, tint, el)      hit(b, p, a, dealt, cold) for whoever a blow or a shot meets (a: null, a shot)      landed(a) every blow that comes down      dash(a)      broke() the shield is gone      hurt()
//   mul(b, a) times how hard      pace times how fast      size times how large      films: is the figure to be filmed, for its copy      update(dt)      clear()
import { growTree, walk } from './chain.js';
import { rnd } from './bits.js';
import { clamp, cross, dist, norm, TAU } from '../core/math.js';
import { Quaternion, Vector3 } from '../three.js';

const Q = new Quaternion(), V = new Vector3(), UP = new Vector3(0, 1, 0), ID = new Quaternion(), upto = (d) => Q.setFromUnitVectors(UP, V.set(d[0], d[1], d[2]).normalize()), ELS = ['fire', 'ice', 'shock', 'acid'], STONE = [0.2, 0.19, 0.18], STEEL = [0.24, 0.25, 0.27];
const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], EVERY = { fault: 3, volley: 3, hole: 3, wall: 3, tide: 3, bubble: 3, meteor: 5, frost: 5 }, FLY = { brood: ['ball', ['seek']], volley: ['needle', []], held: ['needle', ['seek']], tide: ['wave', ['return']], shoal: ['needle', ['seek']], moon: ['ball', ['seek']] };
export class Powers {
  constructor(C) { this.C = C; this.H = C.H; this.W = C.W; this.E = C.E; this.P = C.P; this.id = null; this.renew(); this.clear(); }
  clear() { this.n = 0; this.t = 0; this.idle = 9; this.stack = 0; this.copy = 0; this.L = []; this.dots = new Map(); this.pair = []; this.next = 0; this.until = 0; this.at = null; this.last = null; this.busy = false; this.wait = {}; }
  // met and felled: kept over a change of weapon, so that nobody counts as new twice
  renew() { this.fresh = new WeakSet(); this.felled = new WeakSet(); }
  arm(id, blow, tint, el = '') {
    this.id = id; this.B = blow; this.el = el; this.T = tint || [0.9, 0.7, 0.4]; this.clear(); this.shot = null; const F = FLY[id]; if (F) { this.shot = growTree({ root: { what: F[0], mods: F[1] }, element: el || null, fly: true }); walk(this.shot, (N) => { N.S.dmg = blow * { brood: 1.2, volley: 0.55, held: 1.3, tide: 0.95, shoal: 0.8, moon: 0.75 }[id]; N.S.mix = this.H.mix; N.S.words = []; N.S.own = true; }); }
  }
  // ---- what the rest of the hand asks
  get films() { return this.copy > 0; }
  get night() { return (this.W.sun?.() ?? 1) < 0; }
  get pace() { return this.id === 'sun' && !this.night ? 1 / 1.4 : 1; }
  get size() { return this.id === 'grow' ? 1 + 0.07 * this.stack : 1; }
  mul(b, a) {
    const Y = this.W.you; switch (this.id) {
      case 'grow': return 1 + 0.1 * this.stack; case 'stand': return Y.hp < Y.max * 0.5 ? 2 : 1; case 'streak': return 1 + 0.04 * this.stack; case 'sun': return this.night ? 1.6 : 1; case 'patience': return (a ? a.strong : this.strong) ? 3 : 1; case 'first': return this.fresh.has(b) ? 1 : 3;
      default: return 1; } }
  deal(b, k, el = this.el, o = null) { if (b.dead) return; this.busy = true; this.C.deal(b, this.B * k, el, undefined, { small: k < 0.3, ...o }); this.busy = false; }
  round(p, r, k, el = this.el, f = null) { for (const b of this.C.round(p, r)) { this.deal(b, k, el); f?.(b, this.C.way(p, b)); } }
  send(from, d, o = {}) { this.W.arms?.release(this.shot, from, norm(d), { by: this.W.you, reach: 6, ...o }); }
  ready(k, s) { if (this.t < (this.wait[k] || 0)) return false; this.wait[k] = this.t + s; return true; }

  // ---- what happens
  hit(b, p, a, dealt, cold) {
    if (!this.id || this.busy) return; const { C, W, E, T } = this, one = !a || !a.power_, u = W.you.up; if (a) a.power_ = true; this.last = b; this.fresh.add(b); const n = one ? ++this.n : this.n, every = EVERY[this.id], big = one && every && n % every === 0; if (b.dead) this.kill(b);
    switch (this.id) {
      case 'echo': W.later(1, () => { if (b.dead) return; E.ring(E.flat(b.pos), b.half + 0.6, 5); { const w = C.way(W.you.pos, b), s = norm(cross(u, w)), k = b.half + 0.9; for (const h of [-0.12, 0, 0.12]) W.X.streak(add(add(b.mid, s, -k), u, 0.45 + h), add(add(b.mid, s, k), u, h - 0.35), { color: T, wide: 0.06, power: 2.6, life: 0.3 }); } W.X.glow(b.mid, T, 1.7, 2); this.busy = true; C.deal(b, dealt * 0.6, this.el, undefined, { heavy: 1 }); this.busy = false; }); break;
      case 'shared': if (cold) for (const o of C.round(b.mid, 5, b).slice(0, 5)) { W.X.streak(b.mid, o.mid, { color: T, wide: 0.07, power: 1.6, life: 0.2 }); this.busy = true; C.deal(o, dealt * 0.8, '', undefined, { small: true }); this.busy = false; } if (one && n % 4 === 0) C.daze(b, 1.2); break;
      case 'fault': if (big) this.split(); break;
      case 'volley': if (big) { C.daze(b, 1); W.X.glow(b.mid, T, 1.2, 1.6); for (let i = 0; i < 6; i++) { const d = E.dir(this.H.yaw + (i + 0.5) / 6 * TAU); this.send(add(b.mid, d, b.half * 0.5), d, { not: b }); } this.deal(b, 0.8); } break;
      case 'hole': if (big) { const at = b.mid.slice(); W.X.glow(at, T, 2.2, 1.6); for (let i = 0; i < 18; i++) { const d = E.dir(rnd(TAU)), r = rnd(6, 3); E.bit(1, 3, add(add(at, d, r), u, rnd(1.4)), { out: 0.1, up: 0.2, life: 0.45, size: 0.07, color: T, push: d.map((c) => -c * r * 2.4) }); } C.round(at, 8, b).forEach((o, i) => { const w = C.way(at, o); o.drag?.(W.drop(add(b.pos, w, 0.8 + o.half * 0.7 + 0.25 * i)), 0.32); }); W.later(0.34, () => { this.round(at, 3.2, 1.2); E.ring(E.flat(at), 3, 8); W.jolt(0.35); }); } break;
      case 'meteor': if (big) { const at = b.pos.slice(); E.P.fall(at, 0.95, E.soil(), () => { const S = E.flat(b.dead ? at : b.pos); E.crash(S, 2.6, 7); C.blast(add(S.p, u, 0.6), 3, 0, this.el || 'fire'); W.jolt(0.7); this.round(S.p, 3.2, 1.8, this.el || 'fire', (o, d) => o.fling?.(d.map((c) => c * 3), 4)); }); } break;
      case 'field': if (one) this.grow_(b); break;
      case 'held': if (one && this.L.length < 8) this.L.push({ a: rnd(TAU), t: 0 }); break;
      case 'wall': if (big) this.wall(b); break;
      case 'frost': if (big) { const me = E.flat(W.you.pos); E.ring(me, 6, 20); for (let i = 0; i < 26; i++) { const d = E.dir(rnd(TAU)); E.bit(1, 3, add(add(me.p, d, rnd(6, 1)), u, 0.1), { out: 0.4, up: 2, life: 0.9, size: 0.1, color: [0.62, 0.86, 0.96] }); } this.round(W.you.mid, 6, 1.2, 'ice', (o) => C.daze(o, 1.6)); } break;
      case 'cycle': { const el = ELS[n % 4]; C.spark(b, p, el, dealt * 0.4); this.deal(b, 0.5, el); break; }
      case 'tide': if (big) { const Y = W.you; this.send(Y.muzzle(), this.toward(b), { aim: b }); } break;
      case 'shoal': if (one && this.L.length) { const f = this.L.find((q) => !(q.out > this.t)); if (f) { f.out = this.t + 1.1; this.send(f.p || W.you.mid, [0, 1, 2].map((i) => b.mid[i] - (f.p || W.you.mid)[i]), { aim: b, there: true }); } } break;
      case 'under': if (!b.dead) { const w = C.way(W.you.pos, b), l = dist(b.pos, W.you.pos); if (l > 2.4 + b.half) b.drag?.(W.drop(add(W.you.pos, w, 1.5 + b.half)), 0.25); W.X.streak(add(b.mid, w, 0.2), W.you.mid, { color: T, wide: 0.05, power: 1, life: 0.16 }); this.deal(b, 0.45); } break;
      case 'bubble': if (big) { C.daze(b, 2); b.fling?.([0, 0, 0], 6.5); this.L.push({ b, t: 0 }); this.deal(b, 2); } break;
      case 'heart': if (one) { const Y = W.you; if (Y.hp >= Y.max * 0.99) C.raise(); else W.heal?.(3); for (let i = 0; i < 3; i++) C.beads.push({ from: p.slice(), t: -i * 0.05, T: rnd(0.7, 0.5), a: rnd(TAU), r: rnd(0.7, 0.3) }); this.deal(b, 0.4); } break;
      case 'bond': { const L = this.pair; if (!L.includes(b)) { L.push(b); if (L.length > 2) L.shift(); } const o = L.find((q) => q !== b && !q.dead && dist(q.mid, b.mid) < 26); if (o) { W.X.streak(b.mid, o.mid, { color: T, wide: 0.08, power: 1.8, life: 0.22 }); this.busy = true; C.deal(o, dealt, this.el, undefined, { small: false }); this.busy = false; } break; }
      case 'venom': { const q = this.dots.get(b); this.dots.set(b, { k: Math.min(1.6, (q?.k || 0) + 0.16), t: 0, next: q?.next ?? this.t + 0.5 }); break; }
      case 'end': if (!b.dead && b.max && b.hp < b.max * (b.spec?.cls === 'mighty' ? 0.08 : 0.25)) { W.X.glow(b.mid, T, 1.8, 2); E.bit(16, 5, b.mid, { out: 5, up: 3, life: 0.5, size: 0.05, color: T }); W.stop(0.09); this.busy = true; C.deal(b, b.hp * 3 + 1, '', undefined, { heavy: 1 }); this.busy = false; } else this.deal(b, 0.2); break;
      case 'first': if (dealt > this.B * 2) W.X.glow(b.mid, T, 1, 1.4); break;
      case 'streak': if (one) this.stack = Math.min(25, this.stack + 1); break;
    }
  }
  kill(b) {
    const { C, W, E, T } = this, u = W.you.up; if (this.felled.has(b)) return; this.felled.add(b); switch (this.id) {
      case 'brood': for (let i = 0; i < 3; i++) { const d = E.dir(this.H.yaw + (i - 1) * 1.1); this.send(add(b.mid, u, 0.3), add(d, u, 0.5), { not: b }); } break;
      case 'grow': this.stack = Math.min(10, this.stack + 1); this.until = this.t + 25; W.X.glow(this.H.right.b, T, 1.4, 1.8); break;
      case 'chain': { const at = b.mid.slice(); W.later(0.12, () => { C.blast(at, 3.6, 0, this.el); W.X.glow(at, [1, 0.62, 0.25], 3.4, 3); W.X.glow(at, [1, 0.9, 0.7], 1.6, 3); E.bit(26, 5, at, { out: 6, up: 4, life: 0.6, size: 0.08, color: [1, 0.6, 0.25] }); this.round(at, 3.6, 2, this.el, (o, d) => { o.fling?.(d.map((c) => c * 3), 3); if (o.dead) this.kill(o); }); }); break; }
      case 'venom': { const q = this.dots.get(b); this.dots.delete(b); const o = q && C.round(b.mid, 12, b)[0]; if (o) { W.X.streak(b.mid, o.mid, { color: [0.5, 0.95, 0.3], wide: 0.09, power: 1.6, life: 0.3 }); this.dots.set(o, { k: Math.min(3, q.k * 1.5 + (this.dots.get(o)?.k || 0)), t: 0, next: this.t + 0.4 }); } break; }
    }
  }
  toward(b) { const m = this.W.you.muzzle(); return norm([0, 1, 2].map((i) => b.mid[i] - m[i])); }
  // a blow begins: was it waited for
  begin(a) { if (this.id === 'patience' && !a.dash) { a.strong = this.idle > 1; this.idle = 0; } }
  landed(a) {
    if (!this.id || a.dash) return; const { C, W, E, H } = this, Y = W.you; if (this.id === 'patience') { this.idle = 0; if (this.strong = !!a.strong) { const s = this.t + 0.6; W.X.glow(H.right.b, this.T, 1.4, 2); W.jolt(0.3); W.later(0.5, () => { if (this.t >= s - 0.2) this.strong = false; }); } } else this.idle = 0;
    if (this.id === 'reach') { const d = E.dir(H.yaw), m = Y.muzzle(), e = add(m, d, 9); W.X.streak(add(m, d, 1), e, { color: this.T, wide: 0.12, power: 1.6, life: 0.18 }); for (const f of W.foes()) { const k = f.pos[0] * Math.sin(H.yaw) + f.pos[1] * Math.cos(H.yaw), s = Math.abs(f.pos[0] * Math.cos(H.yaw) - f.pos[1] * Math.sin(H.yaw)); if (k > 0.5 && k < 9.5 + f.r && s < 0.7 + f.r) this.deal(f.b, a.whole ? 0.9 : 0.5); } }
    if (a.key !== 'move' || !a.whole) return; switch (this.id) {
      case 'copy': this.copy = 6; H._ash(add(Y.pos, E.dir(H.yaw + 1.57), 1.4)); break;
      case 'storm': this.at = { p: (Y.cur && !Y.cur.f.b.dead ? Y.cur.f.b.pos : E.flat(H._ahead(3)).p).slice(), t: 6, next: 0 }; break;
      case 'dome': this.at = { p: Y.pos.slice(), t: 6, next: 0, me: 0.7 }; E.ring(E.flat(Y.pos), 3.6, 14); W.jolt(0.3); break;
      case 'held': { const L = C.round(Y.mid, 16); this.L.forEach((q, i) => W.later(i * 0.05, () => { const b = L.length ? L[i % L.length] : null; this.send(q.p || Y.mid, b ? [0, 1, 2].map((j) => b.mid[j] - (q.p || Y.mid)[j]) : E.dir(H.yaw), { aim: b }); })); this.L = []; break; }
    }
  }
  // the copy: what one has just done, once more, beside
  over(a) { if (this.copy > 0 && a.landed && !a.dash && this.H.tape.a === a) this.H._again(0.8, add(this.W.you.pos, this.E.dir(this.H.yaw + 1.57), 1.5)); }
  dash(a) {
    const { C, W, E, T } = this, Y = W.you, d = a.dash.d, w = E.dir(Math.atan2(d[0], d[1])); switch (this.id) {
      case 'phase': { const met = new Set(); for (let i = 0; i < 5; i++) W.later(i * 0.045, () => { for (const b of C.round(Y.mid, 1.5)) if (!met.has(b)) { met.add(b); this.deal(b, 2.4, this.el, { heavy: 1 }); W.X.streak(add(b.mid, w, -1), add(b.mid, w, 1), { color: T, wide: 0.12, power: 2, life: 0.16 }); W.stop(0.03); } if (met.size) this.H.waits.move = 0; }); break; }
      case 'calm': E.ring(E.flat(Y.pos), 5, 16); W.X.glow(Y.mid, T, 2, 1.4); this.round(Y.mid, 5, 1.2, this.el, (b) => C.daze(b, 1.6)); break;
      case 'ink': for (let i = 0; i < 4; i++) W.later(i * 0.05, () => { const p = Y.pos.slice(); C.pool(p, 1.7, 3.2, this.B * 0.16, this.el || 'acid'); E.bit(8, 0, C.over(p, 0.7), { out: 1.2, up: 0.5, life: 1.6, size: 0.6, color: [0.05, 0.04, 0.08], a: 0.7, drag: 2, wide: 0.8 }); for (const b of C.round(p, 2.2)) C.daze(b, 1.6); }); break;
    }
  }
  broke() { if (this.id !== 'armor') return; const { C, W, E } = this, me = E.flat(W.you.pos); E.crash(me, 3, 10); C.blast(W.you.mid, 3.4, 0, this.el); W.jolt(0.6); this.round(W.you.mid, 3.8, 3, this.el, (b, d) => b.fling?.(d.map((c) => c * 4), 3.6)); this.wait.armor = this.t + 5; }
  hurt() { if (this.id === 'streak') this.stack = 0; }
  // ---- things that stay for a while
  split() { const { W, E, H } = this, d = E.dir(H.yaw), l = E.dir(H.yaw + 1.57), from = W.you.pos.slice(), met = new Set(); for (let i = 1; i <= 12; i++) W.later(i * 0.035, () => { const S = E.flat(add(add(from, d, 0.6 + i), l, i % 2 ? 0.3 : -0.3)); E.scar(S, 1.1); E.slabs(S, 1, 6, 0, 1.5); E.chips(S, 4); W.jolt(0.25); for (const b of this.C.round(S.p, 1.6)) if (!met.has(b)) { met.add(b); this.deal(b, 1.3, this.el, { heavy: 1 }); b.fling?.(d.map((c) => c * 1.6), 4.4); } }); }
  grow_(b) { if (this.L.length > 5) this.L.shift(); const d = this.E.dir(rnd(TAU)), S = this.E.flat(add(b.pos, d, b.half + rnd(1.5, 0.7))); this.L.push({ S, t: 0, a: rnd(TAU) }); this.E.spikes(S, 0.35, 3, 0); }
  wall(b) { const { E, W } = this, w = this.C.way(W.you.pos, b), s = norm(cross(W.you.up, w)); if (this.L.length > 1) this.L.shift(); this.L.push({ S: E.flat(add(W.you.pos, w, 1.9)), w, s, t: 0 }); E.crash(E.flat(add(W.you.pos, w, 1.9)), 1.6, 6); W.jolt(0.3); this.round(add(W.you.mid, w, 1.9), 1.7, 1.4, this.el, (o) => o.fling?.(w.map((c) => c * 4), 3)); }
  stops(p, r) { for (const q of this.W.arms?.L || []) if (q.on && q.side !== 'you' && dist(q.pos, p) < r) { q.on = false; this.E.bit(8, 5, q.pos, { out: 3, up: 1.4, life: 0.3, size: 0.04, color: this.T }); } }
  update(dt) {
    if (!this.id) return; this.t += dt; this.idle += dt; if (this.copy > 0) this.copy -= dt; if (!this.H.on) return; const { C, W, E, P, T, B } = this, Y = W.you, u = Y.up, t = this.t; if (this.stack && this.id === 'grow' && t > this.until) { this.stack = Math.max(0, this.stack - dt * 4); }
    switch (this.id) {
      case 'patience': if (this.idle > 1) W.X.glow(this.H.right.b, T, 0.6 + 0.1 * Math.sin(t * 6), 0.9); break;
      case 'armor': if (!C.shield && this.ready('armor', 5)) { C.wait = 0; C.raise(); } break;
      case 'magnet': if (this.ready('pull', 0.35)) for (const b of C.round(Y.mid, 11)) { const l = dist(b.pos, Y.pos); if (l > 2.6 + b.half && !b.move) { const w = C.way(Y.pos, b); b.drag?.(W.drop(add(b.pos, w, -Math.min(1.1, l - 2.2 - b.half))), 0.34, true); W.X.streak(b.mid, add(b.mid, w, -1.2), { color: T, wide: 0.04, power: 0.8, life: 0.2 }); this.deal(b, 0.12); } else this.deal(b, 0.12); } break;
      case 'grasp': if (this.ready('grab', 0.2)) { const b = t > (this.wait.arm || 0) && C.round(Y.mid, 5.5).find((x) => !x.dead); if (b) { this.wait.arm = t + 3; const S = E.flat(b.pos); E.puff(S.p, 6, 1.8); this.L.push({ b, t: 0 }); b.grip?.(1.4); C.daze(b, 1.8); this.deal(b, 2.6); } } for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; if ((q.t += dt) > 1.5) { this.L.splice(i, 1); continue; } this.arm_(q.b, q.t); } break;
      case 'storm': if (this.at && (this.at.t -= dt) > 0) { const A = this.at, top = add(A.p, u, 9); for (let i = 0; i < 2; i++) E.bit(1, 0, add(add(A.p, u, rnd(8.4, 7)), E.dir(rnd(TAU)), rnd(4.5)), { out: 0.4, up: 0, life: 0.8, size: 1.3, color: [0.1, 0.1, 0.13], a: 0.5, drag: 1 }); if ((A.next -= dt) < 0) { A.next = 0.42; const L = C.round(A.p, 7), b = L.length ? L[Math.floor(rnd(L.length))] : null, e = b ? b.mid.slice() : E.flat(add(A.p, E.dir(rnd(TAU)), rnd(5))).p; W.X.streak(add(top, E.dir(rnd(TAU)), 2), e, { color: T, wide: 0.17, power: 2.4, life: 0.22, kind: 'bolt' }); W.X.glow(e, T, 1.6, 1.8); if (b) this.round(e, 1.4, 0.65, this.el || 'shock'); } } break;
      case 'dome': if (this.at && (this.at.t -= dt) > 0) { const A = this.at, k = clamp((6 - A.t) * 5, 0, 1) * clamp(A.t * 3, 0, 1); if ((A.me -= dt) > 0) A.p = Y.pos.slice(); for (let i = 0; i < 26; i++) { const d = E.dir(i / 26 * TAU + t * 0.25), n = E.dir(i / 26 * TAU + t * 0.25 + 1.57); P.put(add(add(A.p, d, 3.5 * k), u, 0.12), upto(n), [0.05, 0.62 * k, 0.05], T, 1); } this.stops(A.p, 3.9); for (let i = 0; i < 46; i++) { const a = i * 2.4, y = (i + 0.5) / 46, r = Math.sqrt(1 - y * y) * 3.5, d = E.dir(a + t * 0.25), q = add(add(A.p, d, r * k), u, y * 3.3 * k); P.put(q, upto(add(d.map((c) => c * r), u, y * 3.5)), [0.4 * k, 0.035, 0.4 * k], STEEL.map((c, j) => 0.6 * c + 0.4 * T[j]), 0.35); } if (this.ready('dome', 0.5)) this.round(A.p, 3.9, 0.35); } break;
      case 'field': for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; q.t += dt; const k = clamp(q.t * 4, 0, 1); for (let j = 0; j < 3; j++) { const d = E.dir(q.a + j * 2.1); P.put(add(add(q.S.p, d, 0.13), u, 0.35 * k), upto(add(u, d, 0.3)), [0.15, (0.95 - j * 0.2) * k, 0.15], T, 0.9); } if (q.t > 14) { this.L.splice(i, 1); continue; } if (q.t > 0.45 && C.round(add(q.S.p, u, 0.5), 0.75).length) { this.L.splice(i, 1); C.blast(add(q.S.p, u, 0.5), 2.2, 0, this.el || 'ice'); this.round(q.S.p, 2.5, 1.1); } } break;
      case 'held': this.L.forEach((q, i) => { q.t += dt; const d = E.dir(q.a = i / this.L.length * TAU + t * 1.6), r = 1.15; q.p = add(add(Y.mid, d, r), u, 0.35 + 0.08 * Math.sin(t * 3 + i)); P.put(q.p, upto(u), [0.06, 0.62 * clamp(q.t * 5, 0, 1), 0.16], T, 0.8); }); break;
      case 'wall': for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; if ((q.t += dt) > 6) { E.puff(q.S.p, 8, 1.6); this.L.splice(i, 1); continue; } const k = clamp(q.t * 7, 0, 1) * clamp((6 - q.t) * 4, 0, 1); for (let j = -2; j <= 2; j++) { const p = add(add(q.S.p, q.s, j * 0.62), u, 1.0 * k - 0.1); P.put(p, upto(add(u, q.s, j * 0.05)), [0.6, 2.1 * k * (1 - Math.abs(j) * 0.1), 0.34], STONE, 0); this.stops(p, 1.1); } } break;
      case 'shoal': while (this.L.length < 5) this.L.push({ a: this.L.length / 5 * TAU }); this.L.forEach((q, i) => { const a = q.a + t * 2.1, d = E.dir(a), n = E.dir(a + 1.57); q.p = add(add(Y.mid, d, 1.25 + 0.15 * Math.sin(t * 2 + i)), u, 0.35 * Math.sin(t * 1.7 + i * 2)); if (q.out > t) return; P.put(q.p, upto(n), [0.09, 0.4, 0.2], T, 0.7); P.put(add(q.p, n, -0.26), upto(add(n, E.dir(a + 1.57 + 0.6 * Math.sin(t * 14 + i)), 0.8)), [0.03, 0.2, 0.24], T, 0.5); }); break;
      case 'moon': { const d = E.dir(t * 1.3), p = add(add(Y.mid, d, 1.5), u, 1.1), b = this.last; P.put(p, ID, [0.34, 0.34, 0.34], T, 1); P.put(p, upto(add(u, d, 0.5)), [0.62, 0.03, 0.62], T, 0.5); W.X.glow(p, T, 0.6, 0.7); if (b && !b.dead && dist(b.mid, Y.mid) < 20 && this.idle < 4 && this.ready('moon', 0.75)) this.send(p, [0, 1, 2].map((i) => b.mid[i] - p[i]), { aim: b }); break; }
      case 'bubble': for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; if ((q.t += dt) > 1.7 || q.b.dead) { E.bit(12, 1, q.b.mid, { out: 3, up: 2, life: 0.4, size: 0.05, color: T }); this.L.splice(i, 1); continue; } W.X.glow(q.b.mid, T, q.b.half + 1, 0.9); for (let j = 0; j < 10; j++) { const a = j / 10 * TAU + t * 2, r = q.b.half + 0.75; P.put(add(add(q.b.mid, E.dir(a), r * Math.cos(0.6 * Math.sin(j + t))), u, r * 0.6 * Math.sin(j * 1.3 + t * 3)), ID, [0.08, 0.08, 0.08], T, 1); } } break;
      case 'venom': for (const [b, q] of this.dots) { if (b.dead) { this.kill(b); this.dots.delete(b); continue; } if ((q.t += dt) > 6) { this.dots.delete(b); continue; } if (t > q.next) { q.next = t + 0.5; E.bit(3, 1, b.mid, { out: 0.8, up: 1.6, life: 0.7, size: 0.06, color: [0.5, 0.95, 0.3] }); this.deal(b, q.k * 0.55, 'acid', { small: true }); if (b.dead) { this.felled.delete(b); this.dots.set(b, q); this.kill(b); } } } break;
      case 'streak': if (this.stack > 9) W.X.glow(this.H.right.b, T, 0.4 + 0.02 * this.stack, 0.5 + 0.03 * this.stack); break;
      case 'stand': if (Y.hp < Y.max * 0.5) W.X.glow(this.H.right.b, [1, 0.2, 0.12], 0.8, 1.1 + 0.4 * Math.sin(t * 8)); break;
      case 'sun': W.X.glow(this.H.right.b, this.night ? [0.45, 0.55, 1] : [1, 0.8, 0.4], 0.6, 0.6); break;
    } void B;
  }
  // an arm out of the ground around whoever it holds
  arm_(b, t) { const { P, E, W, T } = this, u = W.you.up, k = clamp(t * 6, 0, 1) * clamp((1.5 - t) * 4, 0, 1), h = (b.half + 0.9) * 1.7; for (let i = 0; i < 14; i++) { const f = i / 13, a = f * 7 + t * 0.8, r = b.half + 0.35 - 0.12 * f, p = add(add(b.pos, E.dir(a), r), u, f * h * k); P.put(p, upto(add(E.dir(a + 1.57), u, 0.35)), [0.2 * (1 - 0.7 * f), 0.52, 0.2 * (1 - 0.7 * f)], T, 0.12); } }
}
