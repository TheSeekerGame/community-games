// Creatures. makeCreature(spec, world, opts) grows a body from an essence (creature-plan.js,
// creature-parts.js, creature-float.js), shares its skin among all of its kind, and moves it.
//
//   const c = makeCreature(spec, world);  scene.add(c.root)
//   c.setPose({ speed, turn, alert, look, state });  c.update(dt, t);  c.dispose()
//     speed  m/s forward; turn rad/s toward its +x. Move the root by exactly these and the feet stay planted.
//     look   a point in the creature's own space to look at, or null
//     state  'stand' 'graze' 'drink' 'listen' 'shake' 'sleep' 'display' 'kneel' 'rush'
//   c.ground = (x, z) -> altitude of the ground at that place of its own space;  c.alt = its own altitude
//   c.wavelit 0..1 a light that goes through the markings of all of it;  c.light 0..2 how lit its lights are;  c.fade 0..1 there or not;  c.drain 0..1 colour gone;  c.arc bend (great swimmers)
//   c.near(bool) level of detail;  c.shadow(bool);  c.head(out) where its head is now, own space
//   c.hugs: true when the root should lie along the ground (things without legs)
// One draw call, and one more for soft lights if it has any. Root scale may vary by individual.
import { BODY } from '../beasts/bodies/kit.js';
import * as THREE from '../three.js';
import { cast, LAYER } from '../gfx/materials.js';
import { clamp, TAU } from '../core/math.js';
import { hash2, unit } from '../core/hash.js';
import { Pose, Walk, solveLeg } from './gait.js';
import { planOf, lay } from './creature-lay.js';
import { skinMat, lightMat, lightGeometry } from './creature-mat.js';

const kinds = new Map();                                       // species in use, by spec.id
const keyOf = (s) => `${s.id}:${s.size.toFixed(3)}`;
// skins made ahead of time in the workers: by key, when it was asked for, or what came back. One world's at a time.
const laid = new Map(); let whose = null;
// owner: any object that stands for the world; ask(spec, done): done([{ index, attrs, lo, hi } x 2]) or done(null)
export function foresee(owner, list, ask) {
  if (whose !== owner) { laid.clear(); whose = owner; }
  for (const s of list) { const k = keyOf(s); if (laid.has(k) || kinds.has(k)) continue; laid.set(k, performance.now()); ask(s, (r) => { if (whose === owner) r ? laid.set(k, r) : laid.delete(k); }); }
}
// can one of these be made without holding the game up? (No answer in four seconds: then it is made here after all)
export const grown = (spec) => { const l = laid.get(keyOf(spec)); return typeof l !== 'number' || performance.now() - l > 4000; };
const sewn = (r) => { const g = new THREE.BufferGeometry(); for (const k in r.attrs) { const a = r.attrs[k]; g.setAttribute(k, new THREE.BufferAttribute(a.array, a.size, a.norm)); } g.setIndex(new THREE.BufferAttribute(r.index, 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(...r.lo), new THREE.Vector3(...r.hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g; };

// a species: one plan, two skins, its lights. Counted, and let go when the last of its kind leaves.
export function speciesOf(spec, world) {
  const key = keyOf(spec); let s = kinds.get(key);
  if (!s) {
    const plan = planOf(spec, world), made = laid.get(key); s = { key, plan, refs: 0, geo: Array.isArray(made) ? made.map(sewn) : [lay(plan, false), lay(plan, true)], glow: plan.lights.length ? lightGeometry(plan.lights, plan.C.glow) : null };
    if (plan.legs.length || plan.kind === 'coil' || plan.kind === 'foot') s.bow = bowOf(plan);
    if (plan.soft && plan.legs.length && !plan.own) s.rest = restOf(plan, s.geo[1]);
    kinds.set(key, s);
  }
  s.refs++; return s;
}
// how one of these lies down: how low the body goes before its belly is on the ground, and how neck and tail must bend so that neither goes into it
function restOf(X, geo) {
  const P = new Pose(X.rig), V = geo.attributes.position, B = geo.attributes.skinIndex, D = X.rig.bind, body = [], neck = [], tail = []; for (let i = 0; i < V.count; i++) { const b = B.getX(i), o = b * 12, x = V.getX(i) - D[o + 9], y = V.getY(i) - D[o + 10], z = V.getZ(i) - D[o + 11]; if (X.torso.includes(b)) body.push(V.getY(i)); else (b === X.head || X.neck?.includes(b) ? neck : X.tail?.includes(b) ? tail : null)?.push([b, x * D[o] + y * D[o + 1] + z * D[o + 2], x * D[o + 3] + y * D[o + 4] + z * D[o + 5], x * D[o + 6] + y * D[o + 7] + z * D[o + 8]]); }
  body.sort((a, b) => a - b); const full = (X.kind === 'spider' ? .62 : .66) * X.hip, low = Math.max(.12 * X.hip, Math.min(full, (body[body.length >> 3] ?? full) - .01 * X.height)), C = P.cur, n = X.neck?.length || 0;
  const least = (Q, turn) => { let best = 0, h = -1e9; for (let k = 0; k <= 36; k++) { const b = (k & 1 ? -1 : 1) * Math.ceil(k / 2) * .1; turn(b); let m = 1e9; for (const [i, x, y, z] of Q) m = Math.min(m, C[i * 12 + 1] * x + C[i * 12 + 4] * y + C[i * 12 + 7] * z + C[i * 12 + 10]); m -= low; if (m > -.02 * X.height) return b; if (m > h) { h = m; best = b; } } return best; };
  return { low: low / X.hip, neck: neck.length ? least(neck, (b) => { for (const i of X.neck) P.turn(i, 0, b / (n + .6)); P.turn(X.head, 0, b * .6 / (n + .6)); }) : 0, tail: tail.length ? least(tail, (b) => { for (const i of X.tail) P.turn(i, 0, b / X.tail.length); }) / X.tail.length : 0 };
}
export function release(s) { if (--s.refs <= 0) { s.geo.forEach((g) => g.dispose()); s.glow?.dispose(); kinds.delete(s.key); } }
// how far the neck must bend for the head to reach the ground, and how much the body has to help
function bowOf(X) {
  if (X.headless || !X.neck) return { neck: 0, body: 0 };
  const P = new Pose(X.rig), n = X.neck.length, y = (bend, body) => { for (let i = 0; i < X.torso.length; i++) P.turn(X.torso[i], 0, i ? 0 : body); for (const b of X.neck) P.turn(b, 0, bend / (n + .6)); P.turn(X.head, 0, bend * .6 / (n + .6)); return P.cur[X.head * 12 + 10] + P.cur[X.head * 12 + 7] * X.HS; };
  let best = [0, 0, 1e9]; const goal = X.HS * .5; for (const body of X.legs.length > 3 ? [0, .12, .24] : [0]) for (let b = 0; b <= 2.7; b += .1) { const h = y(b, body), d = Math.abs(h - goal) + body * X.height * .2 + (h < goal * .4 ? X.height : 0); if (d < best[2]) best = [b, body, d]; }
  P.tex.dispose(); return { neck: best[0], body: best[1] };
}

// what a fight does to a body, over what it does anyway: beasts/beast.js writes into it. All 0: nothing
const ACT = Object.freeze({ yaw: 0, pitch: 0, roll: 0, lift: 0, fwd: 0, neck: 0, head: 0, tail: 0, jaw: 0, arms: 0, swell: 0 });
const NONE = Object.freeze({ roll: 0, pitch: 0, dip: 0, twist: 0, nod: 0, tail: 0 });
const ease = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), FLAT = () => 0;
export class Creature {
  constructor(spec, world, { scale = 1, phase = null, tint = 0 } = {}) {
    const s = this.species = speciesOf(spec, world), X = this.plan = s.plan, P = this.pose = new Pose(X.rig); this.spec = spec; this.scale = scale;
    this.root = new THREE.Object3D(); this.root.scale.setScalar(scale);
    const mesh = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.bindMode = 'detached'; m.skeleton = P.skeleton; const b = s.geo[0].boundingSphere; m.boundingSphere = new THREE.Sphere(b.center.clone(), b.radius * (BODY[spec.body?.plan]?.tall || 1.3)); m.raycast = () => {}; this.root.add(m); return m; };
    this.body = mesh(s.geo[0], skinMat()); if (s.glow) { this.glow = mesh(s.glow, lightMat()); this.glow.layers.set(LAYER.FX); this.glow.renderOrder = 5; }
    this.height = X.height * scale; this.length = X.length * scale; this.radius = X.radius * scale; this.hugs = X.kind === 'coil' || X.kind === 'foot' || !!X.hugs;
    this.phase = phase ?? unit(hash2(spec.seed, 5)) * TAU; this.want = { speed: 0, turn: 0, alert: 0, look: null, state: 'stand' }; this.ground = FLAT; this.alt = 0; this.light = .6; this.fade = 1; this.drain = 0; this.arc = 0; this.level = 0; this.wavelit = 0; this.act = ACT;
    this.w = { graze: 0, sleep: 0, display: 0, kneel: 0, listen: 0, rush: 0, shake: 0 }; this.yaw = 0; this.nod = 0; this.alert = 0; this.bendT = 0; this.trail = 0; this.went = 0; this.beat = this.phase; this.pulse = 0;
    const big = Math.sqrt(Math.max(0.2, X.hip || X.height)), slow = X.giant ? 1.7 : 1; this.breath = 1.9 / big;
    if (X.own) { const F = X.feet || X.legs; if (F.length) this.walk = new Walk(F, { hip: X.hip, stride: X.stride || X.hip * .33, slow: X.slow || 1, lift: X.step || .17 }); this.walkSpeed = (X.pace?.[0] ?? this.walk?.walk ?? 1) * scale; this.runSpeed = (X.pace?.[1] ?? this.walk?.runs ?? 4) * scale; }
    else if (X.legs.length) { this.walk = new Walk(X.legs, { hip: X.hip, stride: X.hip * { stilt: .33, digit: .36, column: .27, spider: .3 }[X.kind], slow, lift: X.kind === 'spider' ? .2 : X.kind === 'column' ? .1 : .17 }); this.walkSpeed = this.walk.walk * scale; this.runSpeed = this.walk.runs * scale * (X.stalk ? 1.9 : 1); }
    else { this.walkSpeed = { coil: .8, foot: .22, drift: .5, fly: 7, fish: .7, leviathan: 2.6 }[X.kind] * Math.sqrt(X.kind === 'fly' ? X.W : Math.max(.3, X.height)) * scale; this.runSpeed = this.walkSpeed * { coil: 4, foot: 2, drift: 3, fly: 1.8, fish: 4, leviathan: 2 }[X.kind]; }
    const I = P.info, m = X.mark; I[2] = X.kind === 'fish' || X.kind === 'leviathan' || X.kind === 'fly' ? X.length : X.height; I[3] = 1.7 / Math.pow(Math.max(.3, I[2]), .35); I[8] = X.C.mark[0]; I[9] = X.C.mark[1]; I[10] = X.C.mark[2]; I[11] = m.kind; I[12] = m.scale * 3; I[13] = m.k; I[14] = tint; I[15] = m.off; I[1] = this.phase;
    this.update(0, this.phase * 3);
  }
  setPose(p) { const w = this.want; if (p.speed !== undefined) w.speed = p.speed; if (p.turn !== undefined) w.turn = p.turn; if (p.alert !== undefined) w.alert = p.alert; if (p.look !== undefined) w.look = p.look; if (p.state !== undefined) w.state = p.state; return this; }
  near(on) { const l = on ? 0 : 1; if (l !== this.level) { this.level = l; this.body.geometry = this.species.geo[l]; } }
  shadow(on) { if (on !== !!this.casts) { this.casts = on; cast(this.body, on); } }
  head(out) { const C = this.pose.cur, X = this.plan, o = (X.headless || X.head === undefined ? X.torso?.[0] ?? 0 : X.head) * 12, k = X.HS || 0; for (let r = 0; r < 3; r++) out[r] = (C[o + 9 + r] + C[o + 6 + r] * k) * this.scale; return out; }
  // set the feet down where they belong (after being moved by something other than its own steps)
  settle(spread = 0) { this.walk?.place(this.ground, spread * this.plan.hip); }

  update(dt, t) {
    const X = this.plan, w = this.want, W = this.w, P = this.pose, I = P.info, k = 1 / this.scale, st = w.state, R = X.giant ? .35 : 1.6;
    W.graze = ease(W.graze, st === 'graze' || st === 'drink' ? 1 : 0, 1.5 * R, dt); W.sleep = ease(W.sleep, st === 'sleep' ? 1 : 0, .55 * R, dt); W.display = ease(W.display, st === 'display' ? 1 : 0, 1.6 * R, dt); W.kneel = ease(W.kneel, st === 'kneel' ? 1 : 0, .6 * R, dt); W.listen = ease(W.listen, st === 'listen' ? 1 : 0, 5 * R, dt); W.rush = ease(W.rush, st === 'rush' ? 1 : 0, 4, dt); W.shake = ease(W.shake, st === 'shake' ? 1 : 0, 5, dt);
    this.alert = ease(this.alert, w.alert, 4, dt); this.bendT = ease(this.bendT, clamp(w.turn, -1.2, 1.2), 2.2 * R, dt); this.trail = ease(this.trail, w.speed, 1.2, dt); this.went += w.speed * k * dt;
    const wake = 1 - W.sleep, br = t * this.breath * (1 - .45 * W.sleep) + this.phase;
    I[0] = this.fade; I[4] = this.light * (1 - .75 * W.sleep) * (1 + .35 * W.display + .5 * this.alert * W.rush) + this.wavelit; I[5] = Math.max(this.wavelit * .75, Math.min(X.spec.singular ? .8 : .6, X.spec.glows * (X.spec.singular ? 1 : .7) * Math.max(0, this.light - .5)) * (.72 + .28 * Math.sin(t * .8 + this.phase))); I[6] = this.flash || 0; I[7] = this.drain;
    if (X.own) this._owns(dt, t, k, br, wake); else if (X.legs.length) this._walks(dt, t, k, br, wake); else if (this.hugs) this._slides(dt, t, k, br, wake); else if (X.kind === 'drift') this._drifts(dt, t, k, br, wake); else if (X.kind === 'fly') this._flies(dt, t, k, wake); else this._swims(dt, t, k);
    P.now = t; P.write();
  }
  // where to look: toward a point, or idly about
  _gaze(dt, t, wake) {
    const X = this.plan, L = this.want.look, C = this.pose.cur, o = (X.neck?.length ? X.neck[0] : X.head ?? 0) * 12, rate = X.giant ? .5 : 1.6 + 3 * this.alert; let y, p;
    if (L && wake > .4) { const k = 1 / this.scale, dx = L[0] * k - C[o + 9], dy = L[1] * k - C[o + 10], dz = L[2] * k - C[o + 11]; y = clamp(Math.atan2(dx, dz), -1.9, 1.9); p = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -.7, .9); }
    else { const s = this.phase, slow = X.giant ? .3 : 1; y = (.38 * Math.sin(t * .23 * slow + s) * Math.sin(t * .11 * slow + s * 2.3) + .12 * Math.sin(t * .61 * slow + s * 1.7)) * wake + this.bendT * .5; p = (.07 * Math.sin(t * .37 * slow + s * 3.1)) * wake; }
    this.yaw = ease(this.yaw, y, rate, dt); this.nod = ease(this.nod, p, rate, dt);
  }
  // neck and head: a look, a bow to the ground, or a rest
  _neck(t, k, bow, lift) {
    const X = this.plan, P = this.pose, W = this.w; if (X.head === undefined) return; const n = X.neck.length, d = n + .6, tug = W.graze * (.05 * Math.sin(t * 1.3 + this.phase) + .03 * Math.sin(t * 3.1)), side = W.graze * .22 * Math.sin(t * .21 + this.phase * 2), look = 1 - .8 * W.graze - .7 * W.sleep;
    const yaw = (this.yaw * look + side) / d, pit = (this.nod * look + bow + tug - lift) / d, wt = this.wt || NONE; for (let i = 0; i < n; i++) P.turn(X.neck[i], yaw * (i ? 1 : .7), pit + this.act.neck / d - wt.nod / n, 0);
    P.turn(X.head, yaw * .9, pit * .6 + wt.nod * .7 - (X.hp || 0) * .5 * this.alert + this.act.head, .16 * W.listen * Math.sin(this.phase * 7) + .5 * W.shake * Math.sin(t * 17));
    if (X.lamp) { const L = X.lamp, C = P.cur, B = X.rig.bind, o = L * 12; P.turn(L, 0, 0); const a = .10 * Math.sin(t * 1.5 + this.phase) - this.trail * k * .12 / Math.sqrt(X.height), b = .08 * Math.sin(t * 1.1 + 2) - this.bendT * .25; for (let r = 0; r < 9; r++) C[o + r] = B[o + r]; C[o + 6] = -b; C[o + 7] = -1; C[o + 8] = a; const l = Math.hypot(b, 1, a); for (let r = 6; r < 9; r++) C[o + r] /= l; }
    if (X.ant) P.turn(X.ant, .10 * Math.sin(t * .9 + this.phase) + .05 * Math.sin(t * 6.3) * this.alert, .08 * Math.sin(t * .7) - .35 * this.alert * .5 + .25 * W.sleep + this.trail * k * -.02, .05 * Math.sin(t * 1.1));
  }
  _tail(t, k, wake) {
    const X = this.plan, P = this.pose, T = X.tail; if (!T?.length) return; const v = Math.min(1, this.trail * k / (X.hip * 1.5)), n = T.length;
    for (let i = 0; i < n; i++) P.turn(T[i], (.10 + .05 * v) * Math.sin(t * (X.giant ? .35 : 1.05) + this.phase - i * .8) * (1 + i * .3) * (wake * .8 + .2) + this.bendT * .28 - (this.wt || NONE).tail * (.5 + i * .35), (i ? .03 : 0) * Math.sin(t * .8 - i) + (this.species.rest ? this.species.rest.tail : .12) * this.w.sleep - .10 * v * (i === 0 ? 1 : 0) - .15 * this.w.display * (i ? .4 : 1) - this.act.tail * (i ? 1 : 1.3), 0);
  }
  _extras(t, k) {
    if (this.plan.w) this._gear(t);
    const X = this.plan, P = this.pose, W = this.w;
    if (X.crest) { P.turn(X.crest, 0, 0, .05 * Math.sin(t * .8 + this.phase) - this.bendT * .1); const h = .74 + .26 * W.display + .03 * Math.sin(t * 1.1) - .3 * W.sleep; P.scale(X.crest, 1, h, 1); }
    if (X.sac) { const s = 1 + .05 * Math.sin(t * this.breath * 2) + .32 * W.display + .10 * this.alert; P.turn(X.sac, 0, 0); P.scale(X.sac, s, s, s); }
    if (X.halo) { P.turn(X.halo, .10 * Math.sin(t * .31 + this.phase), .09 * Math.sin(t * .23), 0); P.cur[X.halo * 12 + 10] += X.haloR * (.06 * Math.sin(t * .5 + this.phase) + .12 * W.display); }
    if (X.headless && X.ant) P.turn(X.ant, .08 * Math.sin(t * .7), .07 * Math.sin(t * .9 + 1), 0);
  }
  // jaws, arms and what swells: X.w = { jaws: [[bone, side]..], arms: [[bone, side, axis]..], sacs: [bone..], spin: [bone, speed].. } (beasts/gear.js)
  _gear(t) {
    const w = this.plan.w, P = this.pose, a = this.act, br = Math.sin(t * this.breath * 2 + this.phase);
    if (w.jaws) for (const [b, s] of w.jaws) P.turn(b, s * (.06 + a.jaw * .75 + .02 * br), a.jaw * .1, 0); if (w.arms) for (const [b, s, up] of w.arms) P.turn(b, s * (.12 * a.arms + .04 * br * (1 - Math.min(1, Math.abs(a.arms)))), up ? -a.arms * 1.9 : -a.arms * .9, 0);
    if (w.sacs) for (const b of w.sacs) { const s = 1 + .06 * br + a.swell * .55; P.turn(b, 0, 0, 0); P.scale(b, s, s, s); } if (w.spin) for (const [b, v] of w.spin) P.turn(b, 0, 0, t * v * (1 + a.swell * 6)); if (w.fold) for (const [b, s] of w.fold) P.turn(b, s * (.1 * br - a.swell * .5), a.swell * .5, 0);
  }
  // a body with a way of its own to move (beasts/bodies/kit.js): it says how, X.move(P, m); legs are set down for it
  _owns(dt, t, k, br, wake) {
    const X = this.plan, P = this.pose, C = P.cur, Q = X.rig.rel, w = this.want, K = this.walk, G = this._g ||= (x, z) => this.ground(x * this.scale, z * this.scale) / this.scale, m = this.m ||= { s: {}, w: this.w, ground: (x, z) => G(x, z) - this.alt / this.scale };
    if (K) K.update(dt, w.speed * k, w.turn, this.alt * k, G); this._gaze(dt, t, wake); m.t = t; m.dt = dt; m.alt = this.alt * k; m.v = this.trail * k; m.speed = w.speed * k; m.went = this.went; m.turn = this.bendT; m.yaw = this.yaw; m.nod = this.nod; m.alert = this.alert; m.act = this.act; m.br = br; m.phase = this.phase; m.wake = wake; m.walk = K; X.move(P, m); if (X.w) this._gear(t);
    for (let i = 0; i < X.legs.length; i++) { const l = X.legs[i], q = l.parent * 12, o = l.bone * 12, x = Q[o + 9], y = Q[o + 10], z = Q[o + 11]; solveLeg(C, l.bone, C[q] * x + C[q + 3] * y + C[q + 6] * z + C[q + 9], C[q + 1] * x + C[q + 4] * y + C[q + 7] * z + C[q + 10], C[q + 2] * x + C[q + 5] * y + C[q + 8] * z + C[q + 11], K.x[i], K.a[i] - this.alt * k, K.z[i], l, K.up[i] * (l.curl ?? .3)); }
  }
  // what weight does to a body that walks (not to a beast's: a fight moves those): it swings over the feet that stand, sinks a little as each foot takes it,
  // lags as it sets off and leans on as it stops; the head keeps level, the tail comes round late
  _weight(dt, t, k, K, hip, wake) {
    const X = this.plan, w = this.wt ||= { roll: 0, pitch: 0, dip: 0, twist: 0, nod: 0, tail: 0, v: 0, sink: 0, sv: 0, tv: 0, acc: 0, hit: 0, push: 0, go: 0, lev: 0, y: undefined, len: 0 }, v = this.want.speed * k, h = Math.min(.05, dt), go = w.go += (clamp(v / (K.walk * 1.1), 0, 1.3) - w.go) * (1 - Math.exp(-h * 6)), big = X.giant ? .6 : X.crit ? .7 : 1, two = X.n === 2, s = Math.sin(K.phase * TAU), s2 = Math.sin(K.phase * TAU * 2), f = 3.2 / Math.sqrt(Math.max(.15, hip));
    if (dt > 0) { w.acc += (clamp((v - w.v) / Math.max(dt, .004) / 9, -.5, .5) - w.acc) * (1 - Math.exp(-dt * 5)); w.v = v; } if (K.landed >= 0) w.hit += (X.giant ? .10 : .16) * f / Math.sqrt(K.n) * Math.min(1, .4 + go); w.push += (w.hit * 9 * f - w.push) * Math.min(1, h * 9 * f); w.hit *= Math.exp(-h * 9 * f); w.sv -= w.push * h; w.sv += (-w.sink * f * f * 5 - w.sv * f * 2.4) * h; w.sink += w.sv * h;
    w.tv += ((this.bendT * .5 - w.tail) * 9 - w.tv * 2.2) * h; w.tail += w.tv * h; const idle = (1 - Math.min(1, go * 2)) * wake;
    w.dip = w.sink * .55 * big; w.roll = big * ((two ? .07 : .035) * s * go + .022 * idle * Math.sin(t * .29 / Math.sqrt(hip) + this.phase)); w.twist = (two ? .10 : .07) * big * s * go; w.pitch = clamp(-w.acc * .16, -.12, .12) + (two ? .02 : .018) * s2 * go * big; if (X.head !== undefined && X.neck?.length) {      // the neck gives way by just as much as the head would go up and down
      const y = this.pose.cur[X.head * 12 + 10], B = X.rig.bind, a = X.neck[0] * 12, b = X.head * 12, l = w.len ||= Math.max(.2 * hip, Math.hypot(B[b + 9] - B[a + 9], B[b + 10] - B[a + 10], B[b + 11] - B[a + 11])); if (w.y === undefined || go < .05) w.y = y; w.y += (y - w.y) * Math.min(1, h * .9); w.lev += (clamp((w.y - y) / l, -.3, .3) * 24 * Math.min(1, go) - w.lev * 3) * h; }
    w.nod = clamp(w.lev, -.3, .3);
  }
  _walks(dt, t, k, br, wake) {
    const X = this.plan, P = this.pose, C = P.cur, Q = X.rig.rel, W = this.w, K = this.walk, bow = this.species.bow, hip = X.hip, many = X.torso.length, w = this.want;
    K.update(dt, w.speed * k, w.turn, this.alt * k, k === 1 ? this.ground : (this._g ||= (x, z) => this.ground(x * this.scale, z * this.scale) / this.scale));
    this._gaze(dt, t, wake); if (!X.spec.body) this._weight(dt, t, k, K, hip, wake); const wt = this.wt || NONE;
    const rest = this.species.rest, low = Math.max(W.sleep * (rest ? rest.low : X.kind === 'spider' ? .62 : .66), W.kneel * (rest ? Math.min(.42, rest.low) : .42)) * hip, b0 = X.torso[0], z0 = X.rig.bind[b0 * 12 + 11], pitch = K.pitch + wt.pitch + W.graze * bow.body + W.rush * .1 + W.kneel * (many > 1 ? .16 : .05), rise = (wt.dip * hip + .035 * hip * (K.bob - .35) - low + W.display * hip * .03 - W.rush * hip * .1);
    const a = this.act; P.turn(b0, this.bendT * .06 + .015 * Math.sin(t * .4 + this.phase) + a.yaw, pitch + a.pitch, K.roll * .7 + K.lean / hip * -.16 + W.shake * .1 * Math.sin(t * 21) + a.roll + wt.roll);
    C[b0 * 12 + 9] += K.lean * .32; C[b0 * 12 + 11] += a.fwd * hip; C[b0 * 12 + 10] += a.lift * hip + K.down - Math.tan(K.pitch) * z0 + rise + hip * .006 * Math.sin(br);
    for (let i = 1; i < many; i++) P.turn(X.torso[i], this.bendT * .3 / (many - 1) + wt.twist / (many - 1), .02 * Math.sin(br + i) + (many > 2 ? .03 * Math.sin(K.phase * TAU * 2 + i * 1.7) : 0), W.shake * .08 * Math.sin(t * 21 + i));
    const b = 1 + (.013 + .014 * W.sleep) * Math.sin(br); for (let i = 0; i < many; i++) P.scale(X.torso[i], b, b, 1);
    this._neck(t, k, rest ? bow.neck * W.graze * (1 - W.sleep) + rest.neck * Math.max(W.sleep, W.kneel * .6) : bow.neck * Math.max(W.graze, W.sleep * .8, W.kneel * .55), .22 * this.alert + .28 * W.listen + .3 * W.display); this._tail(t, k, wake); this._extras(t, k);
    const curl = X.kind === 'column' ? .25 : X.kind === 'spider' ? .15 : .6;
    for (let i = 0; i < X.legs.length; i++) { const l = X.legs[i], q = l.parent * 12, o = l.bone * 12, x = Q[o + 9], y = Q[o + 10], z = Q[o + 11]; solveLeg(C, l.bone, C[q] * x + C[q + 3] * y + C[q + 6] * z + C[q + 9], C[q + 1] * x + C[q + 4] * y + C[q + 7] * z + C[q + 10], C[q + 2] * x + C[q + 5] * y + C[q + 8] * z + C[q + 11], K.x[i], K.a[i] - this.alt * k, K.z[i], l, K.up[i] * curl); }
  }
  _slides(dt, t, k, br, wake) {
    const X = this.plan, P = this.pose, W = this.w, G = X.ground, coil = X.kind === 'coil', L = X.TL; this._gaze(dt, t, wake);
    const wave = coil ? 5.2 / L : 0, A = coil ? .62 : .05, th = (z) => A * Math.cos(wave * (z + this.went) + this.phase); let last = coil ? th(0) * .35 : 0;
    P.turn(X.torso[0], last + this.act.yaw, W.sleep * .1 + this.act.pitch, this.act.roll); P.cur[X.torso[0] * 12 + 10] += this.act.lift * X.BR * 3; P.cur[X.torso[0] * 12 + 11] += this.act.fwd * X.BR * 3; const s = 1 + .014 * Math.sin(br); P.scale(X.torso[0], s, s, 1);
    for (let i = 0; i < G.length; i++) { const a = coil ? th(-(i + 1) * L / G.length) : .06 * Math.sin(t * .3 + i), y = -(a - last) - this.bendT * (coil ? .3 : .22); last = a; P.turn(G[i], coil ? -y : -y * .4, 0, 0); if (!coil) { const q = 1 + .06 * Math.sin(this.went * 9 / X.L + i * 1.8 + t * .4); P.scale(G[i], q, 2 - q, 1); } }
    this._neck(t, k, this.species.bow.neck * Math.max(W.graze, W.sleep * .95, W.kneel * .5), .2 * this.alert + .2 * W.display); this._extras(t, k);
  }
  _drifts(dt, t, k, br, wake) {
    const X = this.plan, P = this.pose, v = Math.min(1.2, this.trail * k * .55 / Math.sqrt(X.R)), rate = 1.5 / Math.sqrt(Math.max(.3, X.R)), s = t * rate * (.6 + .4 * wake) + this.phase, pu = Math.pow(.5 + .5 * Math.sin(s), 2);
    // body bones lie with z up, y back: pitch leans it forward
    P.turn(X.body, .10 * Math.sin(t * .17 + this.phase), v * .28 + .05 * Math.sin(t * .4 + this.phase), .06 * Math.sin(t * .33)); P.cur[X.body * 12 + 10] += X.R * (.16 * Math.sin(s - .7) - .5 * this.w.sleep);
    P.turn(X.rim, 0, 0); const r = 1.05 - .16 * pu, h = 1 + .12 * pu; P.scale(X.rim, r, r, X.form === 'ring' ? r : h);
    for (let i = 0; i < X.hang.length; i++) P.turn(X.hang[i], 0, v * (i ? .16 : .3) + .07 * Math.sin(s * .7 - i * .9), .07 * Math.sin(t * .5 * rate + this.phase - i * 1.1) + this.bendT * .15);
    if (X.w) this._gear(t);
  }
  _flies(dt, t, k, wake) {
    const X = this.plan, P = this.pose, still = this.trail < .3 && this.w.sleep > .5, hz = 7.5 / Math.pow(Math.max(.25, X.W), .75); this.beat += dt * hz; const g = .55 + .45 * Math.sin(t * .37 + this.phase), a = this.beat, amp = (still ? 0 : .5 * (.35 + .65 * g)) * wake, fold = this.w.sleep; this._gaze(dt, t, wake);
    P.turn(X.torso[0], 0, -.06, -this.bendT * .5); P.cur[X.torso[0] * 12 + 10] -= Math.sin(a) * X.W * .025 * amp * 2;
    P.turn(X.head, this.yaw * .5, this.nod * .5 + .05, this.bendT * .3); P.turn(X.tail[0], this.bendT * .3, .05 * Math.sin(t * 1.3) - .06 - this.act.tail); if (X.w) this._gear(t);
    for (let s = 0; s < 2; s++) { const [i, o] = X.wings[s], sg = s ? 1 : -1; P.turn(i, fold * 1.25 * sg, -(Math.sin(a) * amp + .12) * (1 - fold) + .5 * fold, 0); P.turn(o, fold * .3 * sg, -(Math.sin(a - .9) * amp * 1.1 - .05) * (1 - fold), 0); }
  }
  _swims(dt, t, k) {
    const X = this.plan, P = this.pose; if (X.kind !== 'leviathan') { P.turn(X.torso[0], .05 * Math.sin(t * 2), 0, 0); return; }
    this.beat += dt * (.35 + this.trail * .12) * 3 / Math.sqrt(X.length / 10); const a = this.beat, c = this.arc, n = X.tail.length;
    P.turn(X.torso[0], 0, .04 * Math.sin(a), -this.bendT * .3); P.turn(X.neck[0], this.bendT * .2, .05 * Math.sin(a + .8) + c * .35, 0); P.turn(X.head, this.bendT * .2, .04 * Math.sin(a + 1.2) + c * .3, 0);
    for (let i = 0; i < n; i++) P.turn(X.tail[i], this.bendT * .18, .09 * (1 + i * .35) * Math.sin(a - i * .75) + c * .3, 0);
  }
  dispose() { this.shadow(false); this.root.removeFromParent(); this.pose.tex.dispose(); release(this.species); }
}
export const makeCreature = (spec, world, opts) => new Creature(spec, world, opts);
