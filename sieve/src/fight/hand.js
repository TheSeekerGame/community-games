// What the three keys do: one code for the game and for the preview of the weapon page. It moves the body (fight/moves.js), the weapon in the hand (fight/bits.js, fight/looks.js) and the ground (fight/earth.js), and says who is hit.
//
//   W = { you: { pos, up, n, e: the plane one stands in, ahead and to the left; mid; go: [left, ahead] where the keys push one, 0..1; cur: what Aim says, or null; held: { hit, move } keys that are down },
//         foes() -> what Aim takes, nearest first, each with b: the beast; free(p, q, air) can one go from p to q, or come down on q; drop(p) p onto the ground, changed; normal(p); high(p) its height; room(p) free height over one's head, in a cave; X, fxs, arms: the Chain that flies what a key lets go, may be missing, drunk() -> { echo, prism } what a potion does to shots, may be missing, later(s, f), stop(s): time stands still,
//         jolt(k) 0..1; harm(b, h) -> how much; said(type, o), dust, soil: colors of the ground, may be left out }
//   new Hand(W, body)      arm(weapon, look, tints)      press('hit' | 'move' | 'dash')      show(on)      busy  far: it sends something that flies      waits { move, dash } seconds, all { move, dash } of how many      stop()      dispose()
//   update(dt) after the body was drawn -> { thrust: [x, y, z] | null, level: a height the feet stay above | null, lift: metres off the ground, face: [x, y, z] | null } for the walker      b.fling(v, lift) b.drag(p, secs) b.grip(secs): what a beast must know
// One thing at a time is done: this.act, one of MOVES. this.plan: what comes after it by itself, { name, key, K, k: its force, h: its share of the harm, slow, other: at another one, at: at this one }. Bearings are angles in that plane, 0 ahead of n, + to the left.
import { MOVES, HOLD, HURT, WAIT, both, keyed, points, pose, rows } from './moves.js';
import { Ghost, Held, Lash, Pieces, film, rnd } from './bits.js';
import { Earth } from './earth.js';
import { read, walk } from './chain.js';
import { Cards } from './cards.js';
import { makeWeapon } from './looks.js';
import { carry, moveTo } from './aim.js';
import { GRIP, bare, crossedOn, force, mixOf, ownOf, raw } from '../craft/weapon.js';
import { organsOf } from '../craft/modules.js';
import { Quaternion, Vector3 } from '../three.js';
import { clamp, smooth, norm, TAU } from '../core/math.js';

const RUN = 6.8, ROOT = { blade: 0.4, lance: 0.3, maul: 0.08, axe: 0.16, scythe: 0.26, claws: 0.42, saw: 0.3, whip: 0.34 }, KEEP = { hit: 0.45, move: 0.35, dash: 0.3 }, FAR = 14, MOST = 24, SPARK = [1, 0.74, 0.4];      // ROOT: how much one still walks in a plain blow. KEEP: so long a press waits for its turn
const PLAIN_ = { dmg: 1, rate: 1, size: 1, long: 1 }, REST = Object.fromEntries(Object.entries(HOLD).map(([k, G]) => [k, rows(G, [[0, {}]])[0].v])), wrap = (a) => a - Math.round(a / TAU) * TAU, flat = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, Q = new Quaternion(), QL = new Quaternion(), V = new Vector3(), PLAIN = { big: 1.12, long: 1.08, lift: 1.12, push: 1.08, stun: 1.1, drain: 1.1, shell: 1.12, riposte: 1.15, twin: 1.28 }, P = new Vector3(), UP = new Vector3(0, 1, 0), FIST = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), RUN_ = 0.0066, AIM_ = [0, 0, 1, 0], IRON = [0.2, 0.21, 0.225], HEAP = [[0.95, 2.75], [0.25, 1.9], [0.75, 2.2], [-0.2, 2.35], [0.45, 2.75]], LINE = [[0, 1], [0.62, 1.1], [-0.62, 1.1], [0.36, 1.6], [-0.36, 1.6]];      // FIST: the claws go on from the fingers, not past the thumb. RUN_: how much later each plate of a whip follows. PLAIN: what a card adds to every blow whose use cannot be counted, like reach. HEAP, LINE: where those stand who are swept together, and who are pulled near
const WIDE = { axe: 0.1, scythe: 0.24, claws: 0.06, saw: 0.2, whip: 0.04 };      // how much more than its middle line it meets: a blade that stands off, a wheel
// how far a weapon with an edge is turned about itself in each move, so that the edge goes first: [[until, turned], ..] or one number for all of it. Measured in dev/hand.test.mjs. The wheel of a saw is the same from both sides
const ROLL = {
  axe: { hit1: 3.23, hit2: 1.85, hit3: 2.61, leap: 2.72, lunge: 0.84, whirl: -1.83, slam: 2.73, flurry: [[0.3, 3.41], [0.54, 1.48], [0.78, 3.35], [9, 2.55]], hook: -1.46 },
  scythe: { hit1: 3.95, hit2: 0.97, hit3: -1.7, leap: 2.77, lunge: 3.95, whirl: -1.86, slam: 2.79, flurry: [[0.1, 3.95], [0.24, 0.97], [0.36, 3.95], [0.48, 0.96], [9, 3.94]], hook: [[0.6, 1.23], [9, 3.73]] },
  saw: { hit1: -0.45, hit2: 1.0, hit3: -0.3, leap: -0.42, lunge: 0.84, whirl: 1.31, slam: -0.45, flurry: [[0.33, 0.25], [0.56, 1.49], [0.82, 0.22], [9, -0.55]], hook: 1.78 },
};
export class Hand {
  constructor(W, body) { this.W = W; this.body = body; this.waits = { move: 0, dash: 0 }; this.all = { move: 1, dash: 1 }; this.weapon = null; this.out = { thrust: null, level: null, lift: 0, face: null }; this.pieces = new Pieces(W); this.E = new Earth(W, this.pieces); this.right = new Held(W); this.left = new Held(W); body.sockets.handR.add(this.right.o); body.sockets.handL.add(this.left.o); this.cards = new Cards(this); this.spare = []; this.skies = []; this.ghosts = []; this.tape = { n: 0, L: [], a: null }; this.shows = []; body.anim.arms = this; this.plan = []; this.combo = 0; this.since = 9; this.near = []; this.t = 0; this.on = true; this.pins = []; this.done = new Set(); this.shown = this.size = this.long = 1; this.stop(); }
  // is the hit h on oneself taken by a card? See fight/cards.js
  guard(h) { return this.on && this.cards.guard(h); }
  get busy() { return !!this.act; }
  get far() { return !!(this.K?.hit.tree || this.K?.move.tree); }
  arm(weapon, look = weapon.look || 'plates', tints = null) {
    const A = this.W.arms; if (A) { A.E = this.E; A.hit = (b, h) => this.cards.shot(b, h); } this.stop(); this.cards.clear(); this.skies.length = 0; this.weapon = weapon; this.kind = weapon.kind; this.grip = GRIP[weapon.kind] || 'blade'; const K = this.K = read(weapon), all = ['hit', 'move', 'dash'], any = (m) => all.some((k) => K[k].has(m)), three = HURT[this.kind].hit1 + HURT[this.kind].hit2 + HURT[this.kind].hit3; this.mix = mixOf(weapon); this.force = Object.fromEntries(all.map((k) => [k, force(weapon, k, this.W.store?.() || null) * K[k].mods.reduce((a, m) => a * (PLAIN[m] || 1), K.crown === 'titan' ? 1.18 : 1)]));
    this.rate = raw({ ...weapon, crown: null, keys: { ...bare(this.kind).keys, hit: weapon.keys.hit } }) / raw(bare(this.kind));      // how much more its plain blows do: a special that takes time from them makes up for it
    const own = ownOf(weapon), N1 = own?.nums || PLAIN_; for (const k of all) this.force[k] *= N1.dmg; this.pace = 1 / N1.rate; this.cards.gifts.arm(own, three / 3 * this.force.hit, crossedOn(weapon), !!weapon.keys.move);      // a head that is one of its kind: craft/parts.js
    // what flies does a part of what its key does
    const base = { hit: three * (K.hit.has('every') ? 0.4 : 0.68), move: 100, dash: 34 }; for (const k of all) for (let q = K[k]; q; q = q.then) for (const o of [q, ...(q.kids || [])]) for (const T of [o.tree, o.tail]) walk(T, (N) => { for (const S of [N.S, N.ring]) if (S) { S.dmg *= base[k] * this.force[k]; S.mix = this.mix; } });
    this.size = N1.size * (any('big') ? 1.6 : 1) * (K.crown === 'titan' ? 1.6 : 1); this.long = N1.long * (K.hit.has('long') || K.move.has('long') ? 1.45 : 1); this.twin = K.hit.has('twin') || this.kind === 'claws'; for (const h of this.spare) { h.free(); h.of = null; } for (const g of this.ghosts) if (g) { g.hide(); g.w.free(); g.T = null; } this.tape.n = this.shows.length = 0; for (const q of [this.tool, this.tool2]) q?.dispose();
    const make = () => makeWeapon(weapon.kind, look, { element: K.el || null, steps: clamp(weapon.steps, 1, 12), tints, head: weapon.head || null, mods: organsOf(weapon) }); this.tool = make(); this.tool2 = this.twin ? make() : null; this.right.arm(this.tool); if (this.twin) this.left.arm(this.tool2); else this.left.free(); for (const x of [this.right, this.left]) { x.lash = this.tool.lash ? new Lash(this.W, this.tool.lash) : null; if (this.kind === 'claws') x.o.quaternion.copy(FIST); else x.o.quaternion.identity(); } this.right.new = this.left.new = true; this.show(this.on);
  }
  show(on) { this.on = on; this.right.show(on); this.left.show(on && this.twin); if (!on) this.stop(); }
  stop() { if (this.act) this._ended(this.act); this.act = null; this.plan.length = 0; this.ask = null; this.turned = 0; }

  // ---- the keys. A press is kept for a moment; a dash or a special breaks off a windup
  press(k) { this.ask = k; this.askT = KEEP[k]; }
  _asked(dt) {
    const a = this.act, Y = this.W.you, open = !a || a.t >= a.free, soft = a && !a.dash && a.u < a.land * 0.72; if (!this.ask && Y.held.hit && open) { this.ask = 'hit'; this.askT = 0.1; } const k = this.ask; if (!k || (this.askT -= dt) < 0) { this.ask = null; return; }
    if (k === 'dash') { if (this.waits.dash > 0 || !(open || soft || a.M?.loop)) return; this.stop(); this._dash(); } else if (k === 'move') { if (!this.K.move.on || this.waits.move > 0 || !(open || soft)) return; this.stop(); this._press(this.K.move.move, 'move'); this.waits.move = this.all.move = (this.act?.s || 0.5) + (WAIT[this.K.move.move] || 0.7) * (Y.cool || 1); this.combo = 0; }
    else { if (!open || this.plan.length) return; if (this.since > 1.1) this.combo = 0; this.ask = null; this._press(`hit${this.combo + 1}`, 'hit'); this.combo = (this.combo + 1) % 3; } this.since = 0;
  }
  // a blow, and all that the cards put after it. Of the plain ones only the third carries the large cards
  _press(name, key) {
    const K = this.K[key], C = this.cards, whole = key !== 'hit' || name === 'hit3', q = (o) => ({ name, key, K, k: 1, h: 1, slow: (K.has('quick') ? 0.76 : 1) * (key === 'hit' ? this.pace : 1), ...o }), L = whole && K.has('split') ? [0, 1, 2].map((i) => q({ K: K.kids?.[i] || K, k: 0.85, h: 0.46, slow: 0.76, other: i > 0 })) : [q()], n = L.length; if (C.power) { const p = +C.power; C.power = false; L[0].h *= 1 + 0.9 * p; L[0].k *= 1.4; L[0].grow = 0.7 * p; }
    if (whole) { if (K.has('hold')) L[0].hold = 1e-3; if (K.has('repeat') || this.K.crown === 'echo') for (let i = 0; i < n; i++) L.push({ ...L[i], hold: 0, grow: 0, k: 0.75, h: L[i].h * (K.has('repeat') ? 0.4 : 0.2), slow: L[i].slow * 0.85 }); for (let T = K.then; T; T = T.then) if (T.move) L.push(q({ name: T.move, K: T, k: 0.95, h: 0.68, slow: 0.9 })); }
    for (let i = 1; i < L.length; i++) L[i].extra = true; this.done.clear(); this.plan = L; this._next();
  }
  _next() {
    const p = this.plan.shift(); if (!p) return; let cur = this.W.you.cur; if (p.at && !p.at.b.dead) cur = this._at(p.at); else if (p.other || !cur) { const f = this.W.foes().find((q) => !this.done.has(q.b) && q.l < 6) || (p.other && cur?.f); if (f) cur = this._at(f); } if (cur) this.done.add(cur.f.b); this._go(p.name, p.key, { ...p, cur });
  }
  _at(f) { const l = f.l || 1e-3; return { f, n: [f.pos[0] / l, f.pos[1] / l], d: l, r: f.r, gap: Math.max(0, l - f.r - 0.35), high: f.high, part: -1 }; }
  // one of MOVES begins, towards whoever is marked. k: how much of its strength, slow: all its times by so much
  _go(name, key, { K = this.K[key], k = 1, h = 1, slow = 1, hold = 0, grow = 0, chain = 0, extra = false, cur = this.W.you.cur, whole = key !== 'hit' || name === 'hit3' } = {}) {
    const M = MOVES[this.kind][name], Y = this.W.you, plain = key === 'hit' && !WAIT[name], go = Y.go, away = cur && go[0] * cur.n[0] + go[1] * cur.n[1] < -0.35, n = cur ? cur.n : Math.hypot(go[0], go[1]) > 0.3 ? go : null, was = this.face; if (n) this.yaw = Math.atan2(n[0], n[1]);
    const a = this._begin({ name, key, M, K, k, slow, hold, grow, chain, whole, far: M.far, gap: 0, late: 0, cut: M.cut, on: M.on, dmg: (HURT[this.kind][name] * h + (plain && !extra ? 0 : 43 * M.s * slow * (Math.min(3.5, this.rate) - 1))) * this.force[key], full: 1, again: M.again || 9 }); a.lag = wrap(was - this.yaw); a.down = M.on.some((x) => x[1] === 'thump' || x[1] === 'rift');      // from above: the head or the edge turned to the ground
   
    if (plain) { a.gap = carry(this.kind, cur, away); if (cur && cur.gap < (this.kind === 'whip' ? 2.4 : 0.5)) a.far = 0; if (M.act) a.late = 0.025 * a.gap; } else { const m = moveTo(name, cur, null); if (name === 'leap' || name === 'lunge') a.far = Math.max(0.01, m.dist); else if (m.to && !away) a.gap = clamp((name === 'hook' && this.grip !== 'lance' ? cur.gap - 0.7 : m.dist) + (this.kind === 'claws' ? 0.55 : 0), 0, Math.max(0, Math.min(3, cur.gap))); }
    const want = a.far * (M.K ? M.K.reduce((m, r) => Math.max(m, r.v[18]), 0) : 1) + a.gap, can = want > 0.6 ? this._free(want, !!M.leap) : want; if (can < want) { a.far *= can / want; a.gap *= can / want; } if (M.leap) { const d = this.E.dir(this.yaw), q = this.W.drop([0, 1, 2].map((i) => Y.pos[i] + d[i] * a.far)); a.rise = this.W.high(q) - this.W.high(Y.pos); a.roof = Math.min(1, (this.W.room?.(Y.pos) ?? 9) / 4); }
    a.s = M.s * slow + a.late; a.free = M.free * slow + a.late; a.land = M.land; { const o = { name, n: plain ? +name[3] - 1 : 2, id: this.kind, pos: Y.pos }; this.W.said?.('strike', o); if (!plain) this.W.said?.('move', o); } return a;
  }
  _begin(a) { Object.assign(a, { t: 0, u: 0, i: 0, z: 0, turned: 0, loops: 0, base: this.W.high(this.W.you.pos), took: new Map() }); this.right.met.clear(); this.left.met.clear(); a.all = a.dmg; if (this.act) this._ended(this.act); this.act = a; return a; }
  // how many of the metres ahead one can really go. A leap only has to come down well
  _free(want, air) { const d = this.E.dir(this.yaw), at = (l) => { const p = this.W.you.pos; return this.W.drop([0, 1, 2].map((i) => p[i] + d[i] * l)); }, from = this.W.you.pos.slice(); if (air) { for (let l = want; l > 0.3; l -= 0.6) if (this.W.free(from, at(l), true)) return l; return 0; } let p = from, l = 0; while (l < want - 1e-3) { const m = Math.min(want, l + 0.6), q = at(m); if (!this.W.free(p, q)) break; p = q; l = m; } return l; }
  _dash() {
    const W = this.W, Y = W.you, K = this.K.dash, C = this.cards, go = Y.go, moving = Math.hypot(go[0], go[1]) > 0.3, d = moving ? flat(go[0], go[1]) : [Math.sin(this.yaw), Math.cos(this.yaw)], blink = K.has('blink'), T = blink ? 0.05 : 0.2, dmg = (K.has('cut') ? 26 : 14) * this.force.dash, a = this._begin({ name: 'dash', key: 'dash', K, k: 1, slow: 1, s: 0.3, free: 0.2, land: T * 0.6, whole: true, cut: K.has('cut') || (K.el && !K.has('trail')) ? [[0, 0.22, 0.9, 0.5]] : [], on: [], dash: { d, T, v: 4.2 / T, blink }, dmg, full: 1, again: 9 });
    this.second = K.has('repeat') && !this.second; this.waits.dash = this.all.dash = this.second ? 0.22 : 0.75 * (Y.nimble || 1); Y.safe = Math.max(Y.safe || 0, 0.26); if (blink) this._ash(); else this.E.puff(Y.pos, 9, 2.2); W.said?.('dash', { pos: Y.pos, blink }); if (K.has('after')) this._again(0.7, Y.pos); if (K.has('charge')) C.power = true; if (K.has('shell')) C.raise();
    if (K.has('pull')) { const w = this.E.dir(Math.atan2(d[0], d[1])); for (const b of C.round(Y.mid, 3.4)) b.drag?.(W.drop(b.pos.map((c, i) => c + w[i] * 3.7)), 0.32); } if (K.has('trail') || K.has('stun')) for (let i = 0; i < 6; i++) W.later(0.01 + i * T / 5, () => { if (K.has('trail')) C.pool(Y.pos.slice(), 0.95, 2.6, dmg * 0.1, K.el); if (K.has('stun')) for (const b of C.round(Y.mid, 1.4)) C.daze(b, 1.5); });
    const N = K.move ? K : K.then; if (N?.move) this.plan = [{ name: N.move, key: 'dash', K: N, k: 0.95, h: 0.45, slow: 0.85 }]; return a;
  }
  _ash(p = this.W.you.pos) { for (let i = 0; i < 4; i++) this.E.bit(3, 0, this.cards.over(p, 0.3 + i * 0.4), { out: 0.8, up: 0.3, life: 0.6, size: 0.26, color: [0.12, 0.115, 0.12], a: 0.45, drag: 2, wide: 0.2 }); }
  // the blow comes down: what the cards do to the ground, what the key lets fly, and a shot that meets the weapon goes back
  _landed(a) {
    const W = this.W, Y = W.you, K = a.K, A = W.arms, T = K.tree || K.tail; if (a.whole) this.cards.landed(a); if (a.dash?.blink) W.later(0.03, () => this._ash()); if (!A) return;
    if (T && (a.whole || K.when === 'blow')) { const f = (Y.cur && !Y.cur.f.b.dead ? Y.cur.f : null) || W.foes().find((q) => q.l < 16), D = W.drunk?.() || {}, go = () => { const m = Y.muzzle(), d = f ? norm([0, 1, 2].map((i) => f.b.mid[i] - m[i])) : this.E.dir(this.yaw), o = { by: Y, reach: f ? Math.max(1.4, f.l - f.r) : 5 }; for (const t of D.prism ? [0, 0.3, -0.3] : [0]) A.release(T, m, t ? A.turn_(d, t) : d, o); }; go(); if (this.K.crown === 'echo' || D.echo) W.later(0.24, go); }
    if (a.dash && !K.has('mirror')) return; const n = A.turn(Y.mid, this.E.dir(this.yaw), a.dash ? 2.4 : 1.7 * this.size, Y, 'you'); if (n) { W.stop(0.09); this.E.bit(14, 5, Y.muzzle(), { out: 5, up: 2.4, life: 0.4, size: 0.04, color: SPARK }); W.said?.('turned', { n, pos: Y.pos }); }
  }

  // ---- every frame: first what the weapon met where it was drawn, then on
  update(dt) {
    const W = this.W, Y = W.you, o = this.out, w = this.waits; dt = Math.max(dt, 1e-4); this.t += dt; w.move = Math.max(0, w.move - dt); w.dash = Math.max(0, w.dash - dt); this.since += this.act ? 0 : dt; o.thrust = o.level = o.face = null; o.lift = 0; if (this.face === undefined || !this.act) { const f = Y.facing; this.face = this.yaw = f ? Math.atan2(f[0], f[1]) : 0; }
    this.near.length = 0; if (this.act || this.ask) for (const f of W.foes()) { if (f.l > FAR || this.near.length >= MOST) break; this.near.push(f); } if (this.on && this.tool) this._weapons(dt); this._asked(dt); const a = this.act; if (a) this._act(a, dt); this._pinned(dt); this.cards.update(dt); this.E.update(dt); this.pieces.update(dt); return o;
  }
  _act(a, dt) {
    const Y = this.W.you, o = this.out, M = a.M, go = Y.go; a.t += dt; a.u = Math.max(0, a.t - (a.late || 0)) / a.slow; if (a.hold && a.u >= M.land * 0.3) { if (Y.held[a.key] && a.hold < 0.5) { a.t -= dt; a.hold += dt; a.dmg = a.all * 1.1 + 95 * a.hold * this.force[a.key]; a.k = 1 + a.hold * 1.3; a.grow = a.hold * 1.6; if (rnd() < dt * 30) this.E.puff(Y.pos, 1, 1.4); } else a.hold = 0; }      // it waits, raised, for as long as the key is down
    if (M && a.whole && a.K.has('pull') && !a.pulled && a.u > M.land * 0.4) { a.pulled = true; const C = this.cards, turn = a.name === 'whirl', c = turn || M.leap ? Y.pos : this._ahead(1.6); C.round(c, 4.8).forEach((b, i) => { const w = C.way(c, b), l = (turn ? 1.3 : 0.4) + b.half * 0.6 + 0.12 * i; b.drag?.(this.W.drop(c.map((v, j) => v + w[j] * l)), 0.26); }); }
    if (!a.landed && a.u >= a.land) { a.landed = true; this._landed(a); }
    if (a.fell && a.landed && !a.after) { a.after = true; const f = this.cards.next(a); if (f) this.plan.unshift({ name: 'lunge', key: a.key, K: a.K, k: 1, h: 0.5, slow: 0.8, at: f, chain: a.chain + 1 }); } let x = 0, z = 0, k = ROOT[this.kind] ?? 0.3, up = 0;
    if (a.dash) { const D = a.dash, v = a.t < D.T ? D.v : 0; x = D.d[0] * v; z = D.d[1] * v; k = a.t < D.T ? 0 : 0.9; if (D.blink) this.body.root.visible = !v; else if (v && rnd() < dt * 40) this.E.puff(Y.pos, 1, 1.5); }
    else {
      if (M.loop && a.u >= M.loop[1] && a.loops < M.held * 2 - 2 && a.key === 'move' && Y.held.move) { a.t -= (M.loop[1] - M.loop[0]) * a.slow; a.u = (a.t - a.late) / a.slow; a.loops++; a.turned += TAU; a.full += 0.12; }
      const q = M.K ? keyed(M.K, Math.min(M.s, a.u)) : null, g = M.act ? smooth(0, a.late + 0.1, a.t) : smooth(M.land * (this.kind === 'maul' ? 0.45 : this.kind === 'axe' ? 0.3 : 0.1), M.land * 0.96, a.u), was = a.z; a.z = (q ? q[18] : smooth(0, 0.1, a.u)) * a.far + a.gap * g; const v = (a.z - was) / dt; x = Math.sin(this.yaw) * v; z = Math.cos(this.yaw) * v; if (q) { up = q[19]; a.turned_ = q[20]; a.e = q[21]; }
      if ((this.kind === 'maul' || this.kind === 'axe') && a.gap) up += (this.kind === 'axe' ? 0.12 : 0.22) * a.gap * Math.sin(g * Math.PI); while (a.i < a.on.length && a.u >= a.on[a.i][0]) { const [, word, ...p] = a.on[a.i++]; this[`_${word}`](a, ...p); }
      const loop = M.loop && a.u > M.loop[0] - 0.05 && a.u < M.loop[1] + 0.1; if (M.K) k = loop ? 0.72 : a.key === 'hit' && this.kind !== 'maul' ? k : 0.08; if (a.t > a.free) k = 0.9; if (loop && M.ring && (a.dust = (a.dust || 0) + dt) > 0.026) { a.dust = 0; const b = this.face - 1.45, S = { p: Y.pos, n: Y.up }; this.E.bit(2, 0, this.E.on(S, b, M.ring, 0.08), { out: 0.3, up: 0.5, life: 0.7, size: 0.26, color: this.E.dust, a: 0.42, drag: 2.4, push: this.E.dir(b + 1.2).map((c) => c * 3) }); }
      if (a.scrape > 0) { a.scrape -= dt; const b = this.right.b; if (this.right.now[5] < 0.5 && rnd() < dt * 60) { this.E.puff(b, 1, 1.3); if (rnd() < 0.3) this.E.bit(2, 5, b, { out: 1.4, up: 1, life: 0.25, size: 0.025, color: SPARK }); } }
    }
    if (a.got) { const x = this.right; if (a.got.b.dead) a.got = null; else a.got.b.drag?.([0, 1, 2].map((i) => x.b[i] - (x.b[i] - x.a[i]) * 0.2), 0.03, true); }
    a.lag = (a.lag || 0) * Math.exp(-dt * 32); this.face = this.yaw + (a.turned_ || 0) + a.turned + a.lag; x += go[0] * RUN * k; z += go[1] * RUN * k; const { e, n } = Y; o.thrust = [e[0] * x + n[0] * z, e[1] * x + n[1] * z, e[2] * x + n[2] * z]; o.face = this.E.dir(this.face); o.lift = up * (a.roof ?? 1); if (M?.leap) o.level = a.base + a.rise * clamp(a.z / (a.far || 1), 0, 1);
    if (a.t >= a.s || (this.plan.length && a.t >= a.free) || (a.t > a.free + 0.02 && Math.hypot(go[0], go[1]) > 0.3 && !this.plan.length)) { this.act = null; this._ended(a); this._next(); }
  }
  // the body of poses.js asks: how do I stand now, and how between two blows
  pose(A) { const a = this.act, M = a?.M; if (!M?.K) return false; const u = Math.min(M.s, a.u); A.w = 30; pose(A, keyed(M.K, u), smooth(0, 0.1, u) * (1 - smooth(M.s - 0.22, M.s, u)), this.twin); this.both(A); return true; }
  // the other hand does the same with the other weapon
  both(A) { if (this.twin && this.on && this.kind !== 'claws') both(A.P); }
  rest(A, w) { if (!this.on || this.kind === 'blade' || !REST[this.kind]) return false; pose(A, REST[this.kind], 0, this.twin, w); this.both(A); return true; }
  motion(m) { const a = this.act; if (!a) return; m.action = a.M?.act || a.name; m.actionT = Math.min(1, a.dash ? a.t / a.s : a.u / a.M.s); }

  // ---- the weapon where it was drawn, and whom it met since the last picture
  _weapons(dt) {
    const a = this.act, g = a?.grow ? a.grow * smooth(0, a.land || 0.1, a.u) * (1 - smooth(a.s - 0.25, a.s, a.t)) : 0, size = this.shown = this.size * (1 + 0.07 * this.cards.swell) * (1 + g), along = (a?.e || 0) * 3.4 * this.long; this._weapon(this.right, this.body.sockets.handR, this.tool, size, along, dt); if (this.twin) this._weapon(this.left, this.body.sockets.handL, this.tool2, size, 0, dt); this._loose(dt); this._shades(dt);
    if (a?.cut.length) { const pair = this.kind === 'claws'; this._cut(this.right, 1, a, this.twin && !pair ? 0.78 : 1); if (this.twin) this._cut(this.left, pair ? 1 : 0.8, a, pair ? 1 : 0.22); } if (a?.K.has('light') && this.right.fast > 4) this.cards.light(this.right, a); if (along > 0.15 && !this.tool.lash) for (let i = 1, n = Math.ceil(along / 0.13), x = this.right; i < n; i++) { P.set(0, i / n * along, 0).applyQuaternion(x.q); Q.copy(x.q).multiply(QL.setFromAxisAngle(UP, i % 2 * 1.5708)); this.pieces.put([x.p[0] + P.x, x.p[1] + P.y, x.p[2] + P.z], Q, [0.075, 0.15, 0.03], IRON); }      // the links of its chain
  }
  // the grey ones: what one did just now once more, or two who do it beside one. Each strikes once, where it stands, when the blow lands
  _shades(dt) {
    const a = this.act, K = this.K, own = (i) => { const g = this.ghosts[i] ||= new Ghost(this.W, this.body); g.arm(this.tool); return g; }, strike = (g, a, part, q) => { const d = P.set(0, 0, 1).applyQuaternion(q), wide = a.name === 'whirl' || a.name === 'leap' || a.name === 'slam', S = this.E.flat([d.x, d.y, d.z].map((c, i) => g.at[i] + c * (wide ? 0 : 1.2))); if (a.whole) this.E.crash(S, 1.1); this.cards.again(a, S, (wide ? 2.4 : 1.5) * this.wide, part, a.whole ? 0.9 : 0.5, 0.7); };
    if (a && !a.dash && ((a.whole && a.K.has('after')) || K.dash.has('after'))) { const T = this.tape; if (T.a !== a) { T.a = a; T.n = 0; } if (T.n < 80) { const f = film(this.body, this.right, T.L[T.n]); f.t = a.t; T.L[T.n++] = f; } }
    for (let i = this.shows.length - 1; i >= 0; i--) { const s = this.shows[i], g = own(i), L = s.T.L; s.t += dt; while (s.i < s.T.n - 1 && L[s.i + 1].t < s.t) s.i++; if (s.i >= s.T.n - 1) { this.shows.splice(i, 1); this._gone(g); continue; } g.show(L[s.i], s.off, dt); if (!s.hit && s.t > s.a.land * s.a.slow + s.a.late) { s.hit = true; strike(g, s.a, s.part, L[s.i].q); } }
    if (K.crown !== 'host') return; const on = a && !a.dash; if (on) this.now_ = film(this.body, this.right, this.now_); for (const i of [2, 3]) { const g = own(i); if (!on) { if (g.on) this._gone(g); continue; } const l = this.E.dir(this.yaw + Math.PI / 2), k = (i === 2 ? 1.6 : -1.6) * smooth(0, 0.14, a.t); g.show(this.now_, l.map((c) => c * k), dt); if (a.u < a.land) g.hit = null; else if (g.hit !== a) { g.hit = a; strike(g, a, 0.18, this.now_.q); } }
  }
  _ended(a) { this.cards.gifts.over(a); if (a.landed && a.whole && !a.dash && a.K.has('after') && this.tape.a === a) this._again(a.key === 'hit' ? 0.55 : 0.3); }
  _gone(g) { g.hide(); this._ash(g.at); }
  // what was filmed last goes on once more, from where it was, or moved to `at`
  _again(part, at = null) { const T = this.tape; if (T.n < 4 || this.shows.length > 1) return; this.shows.push({ T, a: { ...T.a }, t: 0, i: 0, part, off: at ? at.map((c, i) => c - T.L[0].at[i]) : [0, 0, 0] }); this.tape = { n: 0, L: [], a: null }; }
  // copies of the weapon that go by themselves: thrown, or as high as a tree and from above
  _loose(dt) {
    let n = 0, away = false; const u = this.W.you.up, U = V.set(u[0], u[1], u[2]), one = (p, k, w, along) => { const h = this.spare[n] ||= Object.assign(new Held(this.W), { at: [0, 0, 0] }); if (!h.of) { h.arm(this.tool, false); h.of = this.tool; h.new = true; if (!h.o.parent) this.W.X.stage.add(h.o, h.at); } for (let i = 0; i < 3; i++) h.at[i] = p[i]; h.o.quaternion.copy(Q); h.move(p, Q, k, w, along, dt, 0); h.show(true); n++; };
    for (const s of this.cards.gifts.stands) { const k = Math.min(1, s.t * 6) * Math.min(1, (5.2 - s.t) * 4), down = this.tool.lash ? -0.2 : 0.42; Q.setFromUnitVectors(UP, U).multiply(QL.setFromAxisAngle(UP, s.yaw + s.t * (this.kind === 'saw' ? 9 : 0.5))); one(this.cards.over(s.S.p, down * this.size - 1.4 * (1 - k)), this.size, 1, 0); }      // the one left standing
    for (const p of this.W.arms?.L || []) if (p.on && p.N?.what === 'throw' && !p.N.kids && n < 6) { away = true; const k = this.size * (p.N.deep ? 0.7 : 1); Q.setFromAxisAngle(U, this.t * 17).multiply(QL.setFromUnitVectors(UP, U)).multiply(QL.setFromAxisAngle(P.set(1, 0, 0), Math.PI / 2)); one(p.pos, k, 1, -(this.tool.lash ? 1 : this.tool.tip[1]) * k * 0.5); }
    for (let i = this.skies.length - 1; i >= 0; i--) { const s = this.skies[i], b = s.b; if ((s.t += dt) > 1.5) { this.skies.splice(i, 1); continue; } if (s.t < 0) continue; const f = Math.min(1, s.t / 0.22), L = (this.tool.lash ? 1 : this.tool.tip[1]) * 3.2; if (!s.S) { s.S = this.E.flat(b.pos); } else if (f < 1) s.S = this.E.flat(b.pos); if (f >= 1 && !s.hit) { s.hit = true; this.W.jolt(0.5); this.W.stop(0.05); this.E.crash(s.S, 1.4, 6); this.cards.again(s.a, s.S, 0.6, 0.2, 1.1, 1.2); } Q.setFromUnitVectors(UP, P.copy(U).negate()); one(this.cards.over(s.S.p, L * 0.86 + 11 * (1 - f * f) - L * 1.2 * smooth(1.1, 1.5, s.t)), 2.4, 1.33, 0); }
    for (let i = n; i < this.spare.length; i++) this.spare[i].show(false); this.right.o.visible = this.on && !away;
  }
  _weapon(x, socket, tool, size, along, dt) { const R = this.body.root, at = R.userData.at || R.position, k = R.scale.x; P.copy(socket.position).multiplyScalar(k).applyQuaternion(R.quaternion); Q.copy(R.quaternion).multiply(socket.quaternion); if (this.kind === 'claws') Q.multiply(FIST); P.x += at[0] ?? at.x; P.y += at[1] ?? at.y; P.z += at[2] ?? at.z; const p = [P.x, P.y, P.z], a = this.act, s = x.lash ? this._lash(x.lash, tool, p, size * k, dt) : 1; x.move(p, Q, size, x.lash ? 1 : this.long, x.lash ? 0 : along, dt, this.face, k); tool.update(dt, this.kind === 'saw' && a?.M?.still && a.cut.some((c) => a.u > c[0] - 0.12 && a.u < c[1]) ? 1 : clamp(x.fast / 16, 0, 1), 1, this._roll(x)); }
  // how the weapon is turned about itself: one that has an edge goes edge first. Of the claws the left one is the right one the other way round
  _roll(x) { const a = this.act, k = this.kind; if (k === 'claws') return x === this.left ? Math.PI : 0; const L = a?.M ? ROLL[k]?.[a.name] : null; if (L != null) { if (!L.length) return L; for (const [t, r] of L) if (a.u < t) return r; } return k === 'whip' ? 0 : a?.down ? Math.PI / 2 : null; }
  // a whip: in a blow every plate points where the hand did a moment ago
  _lash(S, tool, p, size, dt) {
    const a = this.act, M = a?.M, K = M?.K, u = K ? Math.min(M.s, a.u) : 0, pull = (1 + 0.5 * (a?.e || 0)) * this.long, much = K ? smooth(0, 0.09, u) * (1 - smooth(M.free - 0.03, M.s, u)) : 0, e = this.W.you.up, base = this.face - (a?.turned_ || 0);
    S.move(p, Q, size, pull, (i, o) => { const d = points(K, Math.max(0, u - i * RUN_), AIM_), l = Math.hypot(d[0], d[1], d[2]) || 1, n = this.E.dir(base + d[3]), w = this.E.dir(base + d[3] + Math.PI / 2); for (let j = 0; j < 3; j++) o[j] = (w[j] * d[0] + e[j] * d[1] + n[j] * d[2]) / l; }, much, dt); tool.bend(S.D, pull); return pull;
  }
  _cut(x, k, a, two) {
    for (const [from, to, power, up, share = 1] of a.cut) { if (a.u < from || a.u > to || (x.fast < 2.5 && !a.M?.still)) continue; const wide = (0.14 + (WIDE[this.kind] || 0)) * this.shown + (a.M?.grab === 'sweep' ? 0.55 : a.M?.loop && this.grip === 'maul' ? 0.3 : 0), high = Math.max(2.2, x.now[5] + 0.8); for (const f of this.near) { if (f.b.dead || f.high > high) continue; let hit = false; for (const p of f.parts || [f]) if (x.near(p.pos[0], p.pos[1]) < p.r + wide) { hit = true; break; } if (!hit) continue; const was = x.met.get(f.b); if (was !== undefined && this.t - was < a.again * a.slow) continue; x.met.set(f.b, this.t); const tip = x.lash && x.lash.at <= 0.7 && a.key === 'hit' ? 0.7 : 1; this._hit(f, x, power * k * tip, up, a, share * two * tip); if (a.M?.still) this.E.bit(3, 5, x.b, { out: 3.4, up: 2.2, life: 0.3, size: 0.03, color: SPARK }); } }
  }
  _hit(f, x, power, up, a, share) {
    const M = a.M, b = f.b, light = (b.sway ?? 1) === 1, A = [Math.sin(this.yaw), Math.cos(this.yaw)], v = this._plane(x.v), o = flat(f.pos[0], f.pos[1]), v_ = flat(v[0], v[1]); let D = [v_[0] + o[0], v_[1] + o[1]]; if (M?.aside || a.dash) { const s = Math.sign(f.pos[0] * A[1] - f.pos[1] * A[0]) || (f.id % 2 ? 1 : -1); D = [A[1] * s * 0.9 + A[0] * 0.7, -A[0] * s * 0.9 + A[1] * 0.7]; } else if ((this.kind === 'lance' || this.kind === 'whip' || M?.still) && ((a.key === 'hit' && !M?.sweep) || a.name === 'flurry')) D = A; D = flat(D[0], D[1]);
    if (M?.grab === 'throw' || M?.grab === 'carry') { if (a.got) { if (M.grab === 'throw') return; } else if (light) { a.got = f; this._strike(f, D, 0.3, 0, a, share); this.W.stop(0.05); return; } else share = 1; }      // the first one it meets stays on it, if it is light enough
    if (M?.grab === 'sweep') { const i = a.heap = (a.heap || 0) + 1, q = HEAP[i % 5]; this._strike(f, D, 0.3, 0, a, share); b.drag?.(this._ahead(q[1], q[0]), 0.3); return; }
    this._strike(f, D, power, up, a, share); this.W.stop(power > 0.8 ? (M?.heavy ? 0.085 : 0.045) : 0.02); if (M?.heavy) this.W.jolt(0.3);
  }
  // it is hit: how much of the act's harm (share), where it goes. D over the ground; power from 0.8 on takes it off its feet
  _strike(f, D, power, up, a, share) {
    const b = f.b, Y = this.W.you, had = a.took.get(b) || 0, k = Math.min(share, a.full - had), K = a.K, C = this.cards, d = [0, 1, 2].map((i) => Y.e[i] * D[0] + Y.n[i] * D[1]), p = [0, 1, 2].map((i) => b.mid[i] - d[i] * Math.min(f.r, 0.6) * 0.5); if (k > 0) { a.took.set(b, had + k); const cold = C.cold(b), dmg = a.dmg * k * (1 + 0.035 * C.swell) * (b.sway === 0 && power > 0.8 ? 1.3 : 1);      // what cannot be thrown takes more
       this.W.harm(b, { by: Y, side: 'you', dmg, mix: this.mix, element: K.el || '', dir: d, pos: p, heavy: power > 0.8 ? 1 : 0, small: k < 0.15, drain: K.has('drain') ? 0.06 : 0 }); C.struck(b, p, a, dmg, power, cold); }
    if (K.has('push')) power *= power > 0.7 ? 1.7 : 1.3; else if (K.has('lift') && power > 0.7) up += 1.6; power *= Math.sqrt(a.k);
    this.E.bit(Math.round(2 + 2 * power), 0, p, { out: 1.4, up: 0.5, life: 0.55, size: 0.2 * Math.min(1.7, power + 0.4), color: this.E.dust, a: 0.34, drag: 3, push: d.map((c) => c * 2) }); if (power < 0.8) b.fling?.(d.map((c) => c * (2 + power * 3)), 0); else { const v = 1.2 + 2.1 * power; b.fling?.(d.map((c) => c * v), 2.2 + 1.5 * Math.min(1.6, power) + 1.7 * up); if (b.sway === 1 && k > 0) C.flung.push({ b, dmg: a.dmg * 0.25, t: 0, met: new Set([b, ...a.took.keys()]) }); }
  }
  _plane(v) { const { e, n } = this.W.you; return [v[0] * e[0] + v[1] * e[1] + v[2] * e[2], v[0] * n[0] + v[1] * n[1] + v[2] * n[2]]; }
  // everybody within r of a place on the ground, off their feet and away from it and from me
  _shock(S, r, a, power, up, share = 1, extra = null, not = null) { const c = this._plane([0, 1, 2].map((i) => S.p[i] - this.W.you.pos[i])); for (const f of this.near.length ? this.near : this.W.foes()) { const x = f.pos[0] - c[0], z = f.pos[1] - c[1], l = Math.hypot(x, z), out = Math.max(0, l - f.r); if (f === not || f.b.dead || out > r || f.high > 1.2 + up) continue; this._strike(f, flat(x / (l || 1) + f.pos[0] / (f.l || 1), z / (l || 1) + f.pos[1] / (f.l || 1)), power * (1.05 - 0.25 * out / r), up, a, share); if (extra === 'stun') this.cards.daze(f.b, 2); } }

  // a point of the ground: f metres ahead, s to the left
  _ahead(f, s = 0) { const d = this.E.dir(this.yaw), l = this.E.dir(this.yaw + Math.PI / 2), p = this.W.you.pos; return this.W.drop([0, 1, 2].map((i) => p[i] + d[i] * f + l[i] * s)); }

  // ---- what MOVES calls by name
  _kick(a, n) { this.E.puff(this.W.you.pos, n + 4, 2.4); this.E.chips(this.E.flat(this.W.you.pos), 3, 0.5); }
  _scrape(a) { a.scrape = 0.24; }                                // the head goes over the ground behind
  _pry() { const S = this.E.flat(this.right.b); this.E.puff(S.p, 5, 1.5); this.E.chips(S, 6, 0.6); }
  // the hammer's head comes down: the ground gives way under it
  _thump(a, r, k, extra = '', share = 1) { r *= this.wide; const S = this.E.flat(this.right.b), soft = k < 0; k = soft ? 0.5 : k; this.W.jolt(0.25 + 0.4 * k); this.W.stop(0.05 + 0.055 * k); this.E.crash(S, r, r > 1.2 ? Math.round(4 + r * 2.4) : 0); if (extra === 'stun') this.E.slabs(S, r * 1.25, 12, 0.02); this._shock(S, r, a, soft ? 0.7 : 0.85 + 0.55 * k, soft ? 0 : 0.7 + 0.3 * k, share, extra); this.W.said?.('thump', { pos: S.p, k }); }
  get wide() { return this.shown * (this.long > 1.3 ? 1.25 : 1); }
  _stamp() { this.W.jolt(0.45); this.E.crash(this.E.flat(this.W.you.pos), 1.9 * this.wide); }
  // the blade, slam: a crack runs ahead
  _rift(a, n) { n += this.long > 1.3 ? 4 : 0; const w = this.shown, E = this.E, S = E.flat(this.right.b), d = E.dir(this.yaw); this.W.jolt(0.45); this.W.stop(0.05); E.crash(S, 1.2 * w); this._shock(S, 1.2 * w, a, 1, 0.8); for (let i = 1; i <= n; i++) this.W.later(i * 0.045, () => { const T = E.flat([0, 1, 2].map((j) => S.p[j] + d[j] * i * 0.62)); E.scar(T, 0.62 * w); E.slabs(T, 0.5 * w, 3, 0, 1.3); E.chips(T, 3, 0.8); E.puff(T.p, 2, 1.4); this._shock(T, 0.65 * w, a, 0.95, 1); }); }
  // the lance, slam: spikes rise all round
  _spikes(a) { const E = this.E, S = E.flat(this._ahead(0.4)); this.W.jolt(0.45); this.W.stop(0.06); E.crash(S, 1); for (const [r_, n, w] of [[1.15, 8, 0.02], [2.05, 13, 0.1]]) { const r = r_ * this.wide; E.spikes(S, r, n, w); this.W.later(w + 0.02, () => { this._shock(S, r + 0.15, a, 1.05, 1.1); E.ring(S, r, 8); E.chips(S, 6); }); } }
  // the lance, leap: one is pinned to the ground, the others are thrown aside
  _pin(a) { const S = this.E.flat(this._ahead(0.95)), c = this._plane([0, 1, 2].map((i) => S.p[i] - this.W.you.pos[i])); this.W.jolt(0.55); this.W.stop(0.09); this.E.crash(S, 1.3); let f = null, m = 1.6; for (const q of this.near) { const l = Math.hypot(q.pos[0] - c[0], q.pos[1] - c[1]) - q.r; if (l < m && q.high < 2 && !q.b.dead) { m = l; f = q; } } if (f) { this._strike(f, [Math.sin(this.yaw), Math.cos(this.yaw)], 0.5, 0, a, 1); f.b.drag?.(S.p, 0.06); f.b.grip?.(1.7); if ((f.b.sway ?? 1) > 0) this.pins.push({ b: f.b, S, t: 1.7, d: this.E.dir(this.yaw) }); } this._shock(S, 1.9 * this.wide, a, 1, 0.15, 1, null, f); }
  // the beast on the end of the weapon goes where it is thrown
  _fling(a, power, up) { const f = a.got; if (!f) return; a.got = null; const b = this.grip === 'blade' ? this.face + 0.3 : this.yaw; this._strike(f, [Math.sin(b), Math.cos(b)], power, up, a, 1); this.W.stop(0.04); }
  // the lance, hook: it flies out on its chain; what it meets comes back on it
  _reel(a, n) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); if (!n) { this.W.stop(0.05); a.line = this.near.filter((f) => { const z = f.pos[0] * s + f.pos[1] * c, x = Math.abs(f.pos[0] * c - f.pos[1] * s); return z > 0.5 && z - f.r < 6 && x < 0.7 + f.r && f.high < 3; }); for (const f of a.line) this._strike(f, [-s, -c], 0.2, 0, a, 0.3); return; } a.line.forEach((f, i) => { const q = LINE[i % 5]; f.b.drag?.(this._ahead(q[1] + f.r, q[0]), 0.26 * a.slow); }); }
  _gather(a) { this._kick(a, 5); }
  // the spear that stands in whoever is pinned
  _pinned(dt) { const u = this.W.you.up; for (let i = this.pins.length - 1; i >= 0; i--) { const q = this.pins[i]; if ((q.t -= dt) < 0 || q.b.dead) { this.pins.splice(i, 1); continue; } const k = Math.min(1, q.t * 4), at = (h) => [0, 1, 2].map((j) => q.S.p[j] + u[j] * h * k - q.d[j] * h * 0.22); P.set(u[0] - q.d[0] * 0.22, u[1] - q.d[1] * 0.22, u[2] - q.d[2] * 0.22).normalize(); Q.setFromUnitVectors(UP, P); this.pieces.put(at(1.05), Q, [0.075, 2.7 * k, 0.075], IRON); this.pieces.put(at(1.0), Q, [0.36, 0.05, 0.12], IRON); if (rnd() < dt * 16) this.E.bit(2, 5, at(0.85), { out: 1.8, up: 1.2, life: 0.3, size: 0.025, color: SPARK }); } }
  dispose() { this.stop(); for (const h of [this.right, this.left, ...this.spare, ...this.ghosts]) h?.dispose(); this.tool?.dispose(); this.tool2?.dispose(); this.pieces.dispose(); if (this.body.anim.arms === this) this.body.anim.arms = null; }
}
