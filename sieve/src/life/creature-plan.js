// From an essence to a body: which plan, how long, how heavy, what grows on it. Numbers and
// bones only; creature-parts.js lays the skin. Each nature pulls the form its own way, and
// most beings have two or three in them, so plans are blends and never a list.
import { Rng, hash3, unit } from '../core/hash.js';
import { mix, shift, scale, hex, toLab } from '../core/color.js';
import { clamp, lerp, norm, cross } from '../core/math.js';
import { ranked } from '../essence/essence.js';
import { STILL, TIDE, EMBER, HAZE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { at } from './creature-mesh.js';
import { Rig, solveLeg } from './gait.js';

//              Still  Tide  Ember Haze  Gale  Glass Loam  Spark
const BULK   = [ .84,  .50,  .68,  .16,  .18,  .34,  .72,  .30];
const LEGS   = [ .22,  .50,  .42,  .97,  .84,  .70,  .24,  .66];
const NECK   = [ .16,  .74,  .42,  .84,  .62,  .52,  .14,  .32];
const TAIL   = [ .20,  .80,  .48,  .46,  .70,  .34,  .42,  .50];
const GLOSS  = [ .10,  .55,  .22,  .16,  .10,  .70,  .10,  .42];
const SQUARE = [ .85,  .00,  .05,  .00,  .10,  .30,  .10,  .45];
// how many legs each nature likes:  0    1    2    3    4    5    6    8
const COUNT = [0, 1, 2, 3, 4, 5, 6, 8], LIKES = [
  [0, .8, 0, 1.4, 6, .2, 1.2, 0], [1.8, 1.8, .8, .3, 3.4, 0, .4, 0], [.2, .2, 2.2, .2, 5, 0, .8, 0], [.3, .6, 3, 2, 3.4, .8, .2, 0],
  [0, 0, 4, .8, 3.4, 0, .2, 0], [0, .3, .8, 2.8, 3, 1.8, .4, .2], [.7, 1.4, .2, .3, 1.6, .4, 3, 3.2], [.3, 0, 1.2, .8, 2, 1, 2.8, 1.2]];
const ROLE = { critter: [.6, .8, 1, .5, 1, .3, 1.3, 1.2], grazer: [.5, 1, 1, 1, 1.2, 1, 1, 1], stalker: [.8, 0, 1.6, .5, 2, .2, 1, .5], giant: [0, .3, .5, 2, 1.6, 1.8, 1.1, .5] };
// and of what kind:  stilt digit column spider
const KIND = ['stilt', 'digit', 'column', 'spider'], KINDS = [[1, .3, 6, 0], [2, 1.6, 1.4, .1], [1, 3, 2, .1], [6, 1, 0, .4], [3, 3.4, 0, .1], [3, 1, .3, 1.6], [.3, .8, 3, 2], [.6, 2, .1, 3.4]];
// what grows on it
export const PARTS = ['sail', 'plates', 'shards', 'garden', 'mantle', 'veil', 'sacs', 'antennae', 'feathers', 'ring', 'fringe', 'stones'];
const GROWS = [
  [0, 5, .4, .5, 0, .2, 0, 0, 0, 1.0, .6, 2.2], [.8, .1, 0, 0, 5, 1.2, .3, .3, .3, .3, .2, 0], [1.2, .6, 0, .2, .5, 0, 5, .2, .3, .1, 1.6, 0], [.5, 0, 0, .1, .8, 5, .1, .8, .8, .7, .5, 0],
  [4, 0, 0, 0, .3, .8, 0, .3, 5, .3, .5, 0], [.5, .5, 5, 0, .1, .4, 0, .5, 0, 1.8, 0, .4], [.2, .6, 0, 6, .1, .8, .3, .3, 0, 0, 2.4, .3], [.9, .8, .6, 0, 0, .1, .5, 5, .1, .5, 0, 0]];
export const HEADS = ['none', 'skull', 'beak', 'frond', 'lantern', 'plate', 'cluster'];
const WEARS = [[1.6, 1.4, 0, 0, .2, 4, .2], [1, .4, 1.8, 1.6, 1.2, .5, .3], [.2, 2.6, 1.4, .3, 1.8, .8, .4], [1.2, 1.2, 2.2, 1.8, 1.8, .2, .3], [.2, 1.8, 4, .5, .1, 1, .1], [.6, 3, .8, .4, .5, 1.4, .8], [.9, 1, .3, 1.8, .7, 1, 1.6], [.3, .6, .9, 1, .7, 1.2, 3]];
// torso, rump to chest: half width, reach up, reach down
const SHAPES = {
  barrel: [[.78, 1, 1, .96, .74], [.72, .82, .82, .84, .72], [.8, 1.08, 1.18, 1.08, .8]], shoulder: [[.56, .72, .88, 1.05, .8], [.5, .62, .86, 1.36, .95], [.5, .62, .86, 1.12, .9]],
  pear: [[.95, 1.08, .92, .7, .5], [.88, 1.05, .88, .66, .5], [.95, 1.18, 1, .76, .55]], hump: [[.66, .98, 1.05, .95, .62], [.55, 1.22, 1.66, 1.2, .6], [.6, .8, .86, .8, .6]],
  slab: [[.95, 1.06, 1.08, 1.06, .92], [.9, .98, 1, .98, .86], [.62, .74, .76, .74, .62]], hound: [[.55, .5, .54, .78, .6], [.55, .52, .56, .76, .62], [.55, .48, .7, 1.26, .8]],
};
// the same six for whatever is peaceful: nothing with a rump, a hump or a chest in it
const SOFT = {
  barrel: [[.55, .88, 1, .88, .6], [.5, .84, .96, .86, .6], [.55, .92, 1.08, .94, .6]], shoulder: [[.6, .98, .66, .92, .58], [.55, .96, .62, .9, .58], [.6, 1.02, .7, .96, .6]],
  pear: [[.62, 1.02, .9, .7, .5], [.6, 1.1, .94, .68, .5], [.62, 1.08, .92, .72, .52]], hump: [[.34, .5, .56, .5, .36], [.6, 1.15, 1.42, 1.2, .66], [.6, 1, 1.12, .98, .6]],
  slab: [[.7, 1.2, 1.36, 1.2, .72], [.4, .56, .6, .56, .42], [.4, .52, .56, .52, .42]], hound: [[.5, .62, .68, .64, .5], [.5, .64, .7, .66, .5], [.5, .66, .74, .68, .5]],
};
// what a head is, where nobody has a face (creature-parts.js HEAD)
const FACELESS = { skull: 'fork', beak: 'bud', cluster: 'curl', frond: 'calyx', none: 'stem', plate: 'curl' };
const LIKE = [['slab', 'barrel', 'hump'], ['pear', 'barrel', 'hound'], ['shoulder', 'hump', 'pear'], ['hound', 'pear', 'barrel'], ['hound', 'shoulder', 'barrel'], ['hound', 'shoulder', 'slab'], ['hump', 'barrel', 'pear'], ['hound', 'slab', 'shoulder']];
const MARKS = [[5, 4], [1, 2], [6, 1], [3, 3], [4, 1], [5, 0], [3, 2], [1, 5]];

export const mean = (c, t) => c.reduce((s, v, i) => s + v * t[i], 0);
export const likes = (c, rows, mul) => rows[0].map((_, k) => c.reduce((s, v, i) => s + v * rows[i][k], 0) * (mul ? mul[k] : 1));

// the spine: control nodes from the tip of the tail to the nose, and which bone holds which stretch
export class Axis {
  constructor() { this.c = []; this.b = []; this.e = 2; }
  add(x, y, z, w, u, d) { this.c.push([x, y, z, w, u, d]); return this.c.length - 1; }
  hold(bone, s0, s1) { this.b.push([bone, Math.min(s0, s1), Math.max(s0, s1)]); }
  seal() { this.b.sort((a, b) => a[1] - b[1]); this.m = this.b.map((b) => (b[1] + b[2]) / 2); return this; }
  bone(s) { const M = this.m, B = this.b; if (s <= M[0]) return [B[0][0], B[0][0], 0]; for (let i = 0; i < M.length - 1; i++) if (s < M[i + 1]) return [B[i][0], B[i + 1][0], (s - M[i]) / (M[i + 1] - M[i])]; const l = B[B.length - 1][0]; return [l, l, 0]; }
  near(s) { const b = this.bone(s); return b[2] > 0.5 ? b[1] : b[0]; }
  at(s) { return at(this.c, clamp(s, 0, this.c.length - 1)); }
  dir(s) { const a = this.at(s - 0.08), b = this.at(s + 0.08); return norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); }
  // the place on the skin at s, angle a from the top toward +x: { p, n, t, b }
  surf(s, a, k = 1) {
    const c = this.at(s), t = this.dir(s), up = cross(t, [1, 0, 0]), sa = Math.sin(a), ca = Math.cos(a), e = this.e > 2.01 ? Math.pow(Math.pow(Math.abs(sa), this.e) + Math.pow(Math.abs(ca), this.e), -1 / this.e) : 1, x = sa * c[3] * k * e, y = ca * (ca > 0 ? c[4] : c[5]) * k * e;
    return { p: [c[0] + x, c[1] + up[1] * y, c[2] + up[2] * y], n: norm([sa / Math.max(c[3], 1e-3), up[1] * ca / Math.max(1e-3, ca > 0 ? c[4] : c[5]), up[2] * ca / Math.max(1e-3, ca > 0 ? c[4] : c[5])]), t, b: this.bone(s) };
  }
}

// colours of a being, kept apart from the ground it stands on
export function coat(spec, world) {
  if (spec.hide) return beastCoat(spec);
  const p = world?.pal, c = spec.colors, L = toLab(c.body)[0]; let body = c.body;
  if (p && spec.medium === 'ground') { const g = toLab(p.g1)[0]; if (Math.abs(L - g) < 0.08) body = shift(body, { l: L < g ? -(0.09 - (g - L)) : -0.12 }); }
  if (spec.singular) body = mix(shift(body, { c: 0.5 }), hex('#D3D9DC'), 0.62);                    // the one: pale, as if lit from inside
  if (spec.medium === 'water') body = shift(body, { l: -0.1, c: 0.9 });
  const lb = toLab(body)[0], big = spec.role === 'giant' || spec.role === 'leviathan', lo = big ? 0.24 : 0.28, hi = big ? 0.46 : spec.medium === 'water' ? 0.42 : spec.singular ? 0.8 : 0.66; body = shift(body, { l: lb < lo ? lo - lb : lb > hi ? hi - lb : 0, c: big ? 0.6 : 0.78 });
  return { body, lamp: mix(shift(c.glow, { l: -0.1, c: 0.95 }), hex('#d9b48a'), 0.22), belly: mix(shift(body, { l: 0.09, c: 0.85 }), c.belly, 0.4), dark: shift(body, { l: spec.singular ? -0.05 : -0.13, c: 0.8 }), deep: mix(shift(body, { l: -0.2, c: 0.6 }), hex('#0c0b10'), spec.singular ? 0.1 : 0.45), mark: mix(shift(c.mark, { c: 0.85 }), body, spec.medium === 'water' ? 0.5 : 0.25), glow: c.glow, bone: mix(shift(body, { l: 0.16, c: 0.35 }), hex('#B9B2A2'), 0.6), moss: p ? mix(p.f0, body, 0.2) : c.mark, moss2: p ? p.f1 : c.mark, eye: hex('#0a090b') };
}

// a beast's colours are its own (beasts/genome.js) and are taken as they are
function beastCoat(s) { const c = s.colors, b = c.body; return { body: b, belly: c.belly, dark: c.dark, deep: mix(c.dark, hex('#050507'), 0.55), mark: c.mark, glow: c.glow, lamp: c.glow, bone: c.bone, moss: c.dark, moss2: b, eye: c.glow }; }
// spec.body, only beasts have one: { n legs, kind, head, grows: [..], gear: [..], g: { bulk leg neck tail gloss square 0..1 } }. What it does not say is drawn as for any animal
export function groundPlan(spec, world) {
  const W = spec.body || null;
  const c = spec.chord, q = new Rng(spec.seed, 'body'), role = ROLE[spec.role] ? spec.role : 'grazer', giant = role === 'giant', crit = role === 'critter', stalk = role === 'stalker';
  const soft = (t, j = 0.14) => clamp(mean(c, t) + q.gauss() * j, 0, 1), top = ranked(c), t0 = top[0], t1 = top[1] ?? t0, t2 = top[2] ?? t1;
  const X = { spec, seed: spec.seed, C: coat(spec, world), rig: new Rig(), ax: new Axis(), legs: [], lights: [], parts: [], role, giant, crit, stalk, chord: c, t0, t1, t2, h: (i, k = 0) => unit(hash3(spec.seed, i | 0, k + 77)) };
  const g = X.g = { bulk: clamp(soft(BULK) + (stalk ? -0.16 : giant ? -0.04 : 0), 0.04, 1), leg: soft(LEGS), neck: soft(NECK), tail: soft(TAIL), gloss: soft(GLOSS, 0.1), square: soft(SQUARE, 0.08) }; if (W?.g) Object.assign(g, W.g); X.hide = spec.hide || ''; X.gear = W?.gear || []; X.w = {};
  X.n = COUNT[q.weighted(likes(c, LIKES, ROLE[role]))]; if (W?.n !== undefined) X.n = W.n;
  const kindOf = () => { const m = giant ? [2.4, .2, 1.6, 1.3] : stalk ? [1, 2.6, .05, 1.4] : [1, 1, 1, 1]; if (X.n >= 6) { m[3] *= 2.2; m[0] *= .5; m[1] *= .4; } if (X.n === 3 || X.n === 5) { m[1] = 0; m[3] *= 1.6; m[2] *= .5; } if (X.n === 2) { m[2] *= .15; m[3] = 0; } return KIND[q.weighted(likes(c, KINDS, m))]; };
  X.kind = kindOf(); if (W?.kind) X.kind = W.kind; X.facet = c[GLASS] > 0.34 || c[SPARK] > 0.5; X.ax.e = 2 + 1.9 * g.square * g.square + (g.square > 0.4 ? 0.4 : 0);
  X.mark = { kind: MARKS[t1][q.int(0, 1)], scale: q.range(0.7, 1.5) * (giant ? 2.2 : 1), k: q.range(0.3, 0.75), off: q.next() * 9 };
  X.sock = q.pick([X.C.deep, X.C.dark, X.C.dark, X.C.bone, X.C.belly]); X.sockAt = q.range(0.35, 0.8);
  X.headKind = HEADS[q.weighted(likes(c, WEARS, crit ? [.4, .6, 1.2, .8, 1, .6, 1.4] : stalk ? [.6, 1.8, 1, .3, .5, 1, 1.4] : null))]; if (W?.head) X.headKind = W.head;
  // the peaceful ones: one long line from end to end and no head on a neck on a barrel. Drawn from numbers of its own, so that all that was drawn before stays
  if (!W) { const a = new Rng(spec.seed, 'soft'); X.soft = Array.from({ length: 10 }, () => a.next()); X.headKind = FACELESS[X.headKind] || X.headKind; }
  // two or three things grow on it, never two of a kind
  const w = likes(c, GROWS); if (!spec.singular) w[9] *= 0.2;                    // the halo is the Singular's; on others it is an accident
  const want = crit ? 1 : giant ? 3 : q.pick([2, 2, 3]); X.grows = [];
  if (W?.grows) X.grows.push(...W.grows); else while (X.grows.length < want) { const k = q.weighted(w); w[k] = 0; X.grows.push(PARTS[k]); if (PARTS[k] === 'plates') w[11] = w[0] = 0; if (PARTS[k] === 'stones') w[1] = 0; if (PARTS[k] === 'sail') w[1] = w[2] = w[3] = 0; }
  if (spec.singular) { if (!X.grows.includes('ring')) X.grows[X.grows.length - 1] = 'ring'; X.mark.kind = 5; X.mark.k = 1; X.mark.scale *= 1.3; }
  if (giant && !X.grows.includes('veil') && q.chance(0.6)) X.grows.push('veil');
  X.r = Array.from({ length: 24 }, () => q.next());               // loose numbers for the parts to use
  (X.n === 0 ? coil : X.n === 1 ? tower : X.n === 3 || X.n === 5 ? radial : walker)(X, q);
  return finish(X, q);
}

// ---- a long body carried between pairs of legs
function walker(X, q) {
  const { g, n, ax, giant, crit, stalk, kind } = X, two = n === 2, spider = kind === 'spider', col = kind === 'column';
  const Z = X.soft, FORM = Z ? SOFT : SHAPES;
  const BL = (Z && two ? 1.3 : 1) * { 2: 0.66, 4: 1, 6: 1.34, 8: 1.7 }[n] * q.range(0.86, 1.18) * (stalk ? 1.16 : crit ? 0.86 : 1), BR = X.BR = lerp(0.1, 0.27, g.bulk) * (two ? 1.02 : 1) * (crit ? 1.15 : 1);
  const LL = X.LL = (Z ? 1.2 : 1) * Math.max(BR * (col ? 1.55 : 1.75), lerp(0.42, 1.5, g.leg) * (giant ? 1.75 : crit ? 0.6 : stalk ? 0.86 : 1) * { stilt: 1.18, digit: 1, column: giant ? 0.82 : 0.74, spider: giant ? 0.95 : 0.62 }[kind]);
  let tilt = two ? q.range(0.05, 0.8) : n === 4 ? clamp(q.gauss() * 0.16 + 0.05, -0.12, 0.34) * (crit ? 0.6 : 1) : 0, arch = q.range(-0.03, 0.12) * (stalk ? 0.6 : 1) * 1, piv = two && !Z ? 0.36 : 0.5; let bowed = arch;
  // the peaceful: a long line, balanced in the middle on a sheaf of legs. Both its ends go up, or both come down, or what is behind goes up and over while what is before comes down
  if (Z) { X.way = Z[3] < .42 ? 0 : Z[3] < .72 ? 1 : 2; tilt = X.way === 2 ? lerp(-.38, -.1, Z[0]) : lerp(-.12, .12, Z[0]); bowed = X.way === 0 ? -lerp(.10, .26, Z[4]) : lerp(.10, .24, Z[4]) * (X.way === 2 ? .5 : 1); }
  const A = FORM[LIKE[X.t0][q.int(0, 2)]], B = FORM[LIKE[X.t1][q.int(0, 2)]], m = q.range(0.1, 0.6), y0 = LL + BR * 0.2, R = (k, i) => lerp(A[k][i], B[k][i], m) * BR;
  const torso = (u) => { const z = (u - piv) * BL; return [y0 + z * Math.sin(tilt) + Math.sin(Math.PI * u) * bowed * BL, z * Math.cos(tilt)]; };
  // tail, tip first
  const TL = X.TL = Z ? lerp(0.42, 1.3, clamp((g.tail - 0.2) / 0.8, 0, 1)) * (two ? 0.8 : 1) * (crit ? 0.75 : 1) * (giant ? 0.85 : 1) : g.tail < 0.3 ? 0 : lerp(0.25, 1.25, (g.tail - 0.3) / 0.7) * (two ? 1.1 : 1) * (crit ? 0.7 : 1) * (giant ? 0.8 : 1), td = Z ? (q.next(), [lerp(.45, .8, Z[0]), -lerp(.35, .7, Z[0]), lerp(.6, 1.0, Z[0])][X.way]) : q.range(-0.75, 0.35) - tilt * 0.4, tc = Z ? (q.next(), [lerp(-.2, 1.4, Z[5]), -lerp(-.2, .7, Z[5]), lerp(.6, 2.2, Z[5])][X.way]) : q.range(-0.4, 0.9), nt = TL ? 4 : 0, [ry, rz] = torso(0), tr = lerp(Z ? .5 : 0.24, Z ? .72 : 0.5, q.next());
  if (nt) { const P = []; let y = ry, z = rz, an = td; for (let i = 0; i < nt; i++) { an += tc / nt; y += Math.sin(an) * TL / nt; z -= Math.cos(an) * TL / nt; y = Math.max(BR * 0.2, y); const f = 1 - (i + 1) / nt, r = BR * (tr * f + 0.05); P.unshift([0, y, z, r, r, r]); } P.forEach((p) => ax.add(...p)); }
  const s0 = X.s0 = ax.c.length; for (let i = 0; i < 5; i++) { const [y, z] = torso(i / 4), k = i === 0 && !nt ? 0.72 : 1; ax.add(0, y, z, R(0, i) * k, R(1, i) * k, R(2, i) * k); } const s1 = X.s1 = s0 + 4;
  // bones of the body: hips, then forward
  const nb = n <= 4 ? 2 : n === 6 ? 3 : 4, bones = X.torso = []; for (let i = 0; i < nb; i++) { const a = two ? [piv, 0.72][i] : i / nb + (i ? 0.08 : 0.14), b = two ? [0.72, 1][i] : (i + 1) / nb, [y, z] = torso(a), [y2, z2] = torso(Math.min(1, b + 0.02)); bones.push(X.rig.add(i ? bones[i - 1] : -1, [0, y, z], [0, y2 - y, z2 - z])); ax.hold(bones[i], s0 + (i ? a * 4 : 0), s0 + (i === nb - 1 ? 1 : two ? 0.72 : (i + 1) / nb + 0.08) * 4); }
  tailBones(X, nt, s0, bones[0]);
  neck(X, q, s1, bones[nb - 1], tilt, BR, LL);
  // legs
  const np = n / 2, sp = X.splay = spider ? q.range(0.5, 0.95) * (giant ? 0.8 : 1) : col ? 0.02 : q.range(0.03, 0.13), uR = two ? piv : q.range(0.1, 0.18), uF = q.range(0.8, 0.88), flip = q.chance(0.35);
  if (Z) for (let k = 0; k < np; k++) for (const s of [-1, 1]) {      // a sheaf: they start close together under the middle and stand all round it
    const e = np === 1 ? 0 : k / (np - 1) - .5, u = .5 + e * (np > 2 ? .5 : .26), c = ax.at(s0 + u * 4), fan = e * (np > 2 ? 2.1 : 1.8), sz = Math.max(spider ? sp : 0, col ? lerp(.3, .5, Z[6]) : lerp(.26, .6, Z[6]));
    addLeg(X, bones[two ? 0 : Math.min(nb - 1, Math.floor(u * nb))], [s * c[3] * .5, c[1] - c[5] * (spider ? .3 : .2), c[2]], [s * Math.cos(fan), 0, Math.sin(fan)], sz, true, two ? 0 : k * (n === 4 ? 0.25 : n === 6 ? 0.17 : 0.13) + (s > 0 ? 0.5 : 0), two ? 0 : (k % 2 ? 0.5 : 0) + (s > 0 ? 0.5 : 0), s, two ? (s > 0 ? 0.5 : 0) : null, true);
  } else for (let k = 0; k < np; k++) for (const s of [-1, 1]) {
    const u = np === 1 ? uR : lerp(uR, uF, k / (np - 1)), c = ax.at(s0 + u * 4), rear = k / Math.max(1, np - 1) < 0.5 || two, fan = np === 1 ? 0 : (k / (np - 1) - 0.5) * (spider ? 1.25 : 0.12), H = [s * c[3] * (col ? 0.62 : spider ? 0.75 : 0.6), c[1] - c[5] * (spider ? 0.3 : 0.12), c[2]];
    addLeg(X, bones[two ? 0 : Math.min(nb - 1, Math.floor(u * nb))], H, [s * Math.cos(fan), 0, Math.sin(fan)], sp, rear !== flip || two, two ? 0 : (np === 1 ? 0 : k * (n === 4 ? 0.25 : n === 6 ? 0.17 : 0.13)) + (s > 0 ? 0.5 : 0), two ? 0 : (k % 2 ? 0.5 : 0) + (s > 0 ? 0.5 : 0), s, two ? (s > 0 ? 0.5 : 0) : null);
  }
  X.back = [s0 + 0.35, s1 - 0.25]; X.flank = [s0 + 0.2, s1 - 0.2];
}

// ---- a pod carried high in the middle of three or five
function radial(X, q) {
  const { g, n, ax, giant, crit } = X, PR = X.BR = lerp(0.19, 0.42, g.bulk) * (crit ? 1.1 : 1) * (X.kind === 'column' ? 1.35 : 1), form = q.weighted([X.chord[TIDE] * 3 + X.chord[HAZE] * 2 + .3, X.chord[EMBER] * 2 + X.chord[LOAM] * 2 + .3, X.chord[SPARK] * 2 + X.chord[GLASS] * 3 + .3, X.chord[STILL] * 3 + X.chord[LOAM] + .2, X.chord[EMBER] + X.chord[HAZE] + X.chord[STILL] + .2]);
  const P = [[1.35, [[.62, 0], [1, .1], [.98, .34], [.76, .66], [.4, .9], [.06, 1]]], [1.7, [[.34, 0], [.84, .16], [1, .42], [.86, .7], [.5, .92], [.1, 1]]], [2.7, [[.12, 0], [.55, .16], [.95, .42], [.62, .68], [.25, .88], [.05, 1]]], [0.85, [[.42, 0], [.86, .14], [1.12, .36], [.98, .56], [.55, .82], [.12, 1]]], [1.9, [[.5, 0], [.9, .1], [1, .4], [.97, .7], [.6, .93], [.16, 1]]]][form], PH = PR * P[0] * q.range(0.85, 1.25);
  const LL = X.LL = lerp(0.5, 1.5, g.leg) * (giant ? 2.1 : crit ? 0.6 : 1) * (X.kind === 'spider' ? 0.8 : X.kind === 'column' ? 0.7 : 1), y0 = LL - PH * 0.12; X.pod = form; X.TL = 0;
  for (const [r, h] of P[1]) ax.add(0, y0 + h * PH, 0, r * PR, r * PR, r * PR);
  X.s0 = 0; X.s1 = 5; const b = X.rig.add(-1, [0, y0 + PH * 0.2, 0], [0, 1, 0], [0, 0, -1]); X.torso = [b]; ax.hold(b, 0, 5); X.podTop = y0 + PH; X.podY = y0; X.PH = PH; X.PR = PR;
  if (g.neck > 0.46 && X.headKind !== 'none') { ax.c.pop(); ax.c[4][3] *= 0.8; ax.c[4][4] *= 0.8; ax.c[4][5] *= 0.8; X.s1 = 4; ax.b = [[b, 0, 4]]; neck(X, q, 4, b, 1.2, PR * 0.8, LL); } else X.headless = true;
  const turn = q.chance(0.5) ? Math.PI : 0, sp = X.splay = X.kind === 'spider' ? q.range(0.5, 0.85) : X.kind === 'column' ? 0.06 : q.range(0.1, 0.42), hs = q.range(0.9, 1.8);
  for (let i = 0; i < n; i++) { const a = turn + i / n * Math.PI * 2, d = [Math.sin(a), 0, Math.cos(a)], c = ax.at(hs); addLeg(X, b, [d[0] * c[3] * 0.72, c[1], d[2] * c[3] * 0.72], d, sp, true, n === 5 ? (i * 2 % 5) / 5 : i / 3, n === 5 ? (i * 2 % 5) / 5 : i / 3, i, null, true); }
  X.back = [3, 4.6]; X.flank = [1, 2.6];
}

// ---- no legs: a long body that slides through its own curve, the front of it raised
function coil(X, q) {
  const { g, ax, crit } = X, BR = X.BR = lerp(0.075, 0.15, g.bulk), L = q.range(2.2, 3.4) * (crit ? 0.8 : 1), rise = X.LL = q.range(0.45, 0.8), nT = 7; X.TL = L; X.kind = 'coil';
  for (let i = 0; i < nT; i++) { const u = i / nT, r = BR * lerp(0.12, 1, Math.pow(Math.min(1, u * 1.25), 0.7)); ax.add(0, r * 0.95, -L * (1 - u), r * 1.1, r, r * 0.95); }
  X.s0 = 2; ax.add(0, BR, 0, BR * 1.1, BR, BR * 0.95); const root = nT; ax.add(0, BR * 1.5 + rise * 0.3, BR * 1.8, BR, BR, BR); X.s1 = root + 1;
  const b = X.rig.add(-1, [0, BR, 0], [0, 0.4, 1]); X.torso = [b]; ax.hold(b, root - 0.45, root + 1); chainBack(X, root, 7, b, 0, 0.45); neck(X, q, root + 1, b, 1.1, BR * 1.25, rise, rise); X.back = [root - 3.5, root + 1]; X.flank = [root - 3, root + 0.8]; X.splay = 0.2;
}

// ---- one broad foot, a slow tower
function tower(X, q) {
  const { g, ax, crit } = X, BR = X.BR = lerp(0.2, 0.36, g.bulk), L = q.range(1.0, 1.5), rise = X.LL = q.range(0.5, 1.1) * (crit ? 0.6 : 1); X.TL = L * 0.6; X.kind = 'foot';
  const P = [[-1, .03, .05, .04, .03], [-.66, .1, .55, .5, .1], [-.3, .16, .95, 1, .16], [.04, .2, 1, 1.25, .2], [.3, .32, .82, 1.0, .32], [.42, .72, .56, .6, .5]];
  P.forEach(([z, y, w, u, d]) => ax.add(0, y * BR, z * L, w * BR, u * BR, d * BR)); X.s0 = 1; X.s1 = 5;
  const b = X.rig.add(-1, [0, BR * 0.2, 0.1 * L], [0, 0.2, 1]); X.torso = [b]; ax.hold(b, 2.8, 5); chainBack(X, 3, 3, b, 0, 0.2); neck(X, q, 5, b, 1.25, BR * 0.62, rise, rise); X.back = [1.6, 3.7]; X.flank = [1, 4]; X.splay = 0.3; X.L = L;
}

// ---- pieces shared by the plans
function chainBack(X, root, k, parent, s0, gap) {                // bones from the root backwards, along the ground
  const ax = X.ax; X.ground = []; let p = parent, s = root - gap; const step = (s - s0) / k;
  for (let i = 0; i < k; i++) { const a = ax.at(s), b = ax.at(s - step); p = X.rig.add(p, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); ax.hold(p, s, s - step); X.ground.push(p); s -= step; }
}
function tailBones(X, nt, s0, parent) {
  X.tail = []; if (!nt) return; const k = X.TL > 0.6 ? 4 : 3, step = s0 / k; let s = s0, p = parent;
  for (let i = 0; i < k; i++) { const a = X.ax.at(s), b = X.ax.at(s - step); p = X.rig.add(p, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); X.ax.hold(p, s, s - step); X.tail.push(p); s -= step; }
}
const REACH = { fork: 3.2, bud: 3, curl: 1.6, calyx: 2.4, stem: 3, lantern: 1.4 };
function neck(X, q, s1, parent, tilt, R, LL, fixed = 0) {
  const { g, ax, giant, crit, stalk, n } = X, big = giant ? 0.85 : crit ? 0.6 : stalk ? 0.6 : 1;
  const NL = X.NL = fixed || (X.soft ? lerp(0.34, 1.15, clamp((g.neck - 0.1) / 0.9, 0, 1)) * big * (X.crit ? 1.15 : 1) : g.neck < 0.2 ? 0 : lerp(0.18, 1.2, (g.neck - 0.2) / 0.8) * big * (n === 2 ? 1.05 : 1)), HS = X.HS = clamp(R * q.range(0.62, 0.95) * (crit ? 1.35 : giant ? 0.75 : 1) + 0.03, 0.075, 0.3);
  const e = ax.at(s1); let a0 = fixed || n === 3 || n === 5 ? tilt : clamp(tilt * 0.6 + q.range(0.15, stalk ? 0.7 : 1.25), -0.1, 1.4), a1 = a0 + (NL > 0.35 ? q.pick([q.range(-1.5, -0.6), q.range(-0.5, 0.15), q.range(-1.1, -0.2)]) : q.range(-0.4, 0));
  // peaceful: the line of the back goes on, rises and may wind back over it, or comes over in an arch; as thick at first as what it grows from
  const Z = X.soft, free = Z && !fixed && n !== 3 && n !== 5; if (free) { const up = X.way === 0; a0 = up ? lerp(.45, .8, Z[1]) : -lerp(.25, .6, Z[1]); a1 = up ? lerp(.8, 2.5, Z[2]) : -lerp(.35, 1.15, Z[2]); } else if (Z) a1 = a0 + lerp(-1.5, 1.1, Z[2]);
  // however far down it comes, what is at the end of it stays clear of the ground
  if (Z) for (let k = 0; k < 14; k++) { let h = e[1]; for (let i = 1; i <= 3; i++) h += Math.sin(lerp(a0, a1, Math.pow(i / 3, 1.3))) * NL / 3; if (Math.min(h, h + Math.sin(Math.min(a1, 0)) * HS * REACH[X.headKind]) > HS * (X.headKind === 'fork' || X.headKind === 'curl' ? 2 : 1.15)) break; a0 += .08; a1 += .11; }
  let y = e[1], z = e[2]; const bulky = Z ? R * (free ? .74 : fixed ? .85 : .6) : lerp(0.34, 0.6, g.bulk) * R; X.neck = [];
  if (NL) for (let i = 1; i <= 3; i++) { const t = i / 3, an = lerp(a0, a1, Math.pow(t, 1.3)), r = lerp(bulky, HS * 0.34, Math.pow(t, 0.75)); y += Math.sin(an) * NL / 3; z += Math.cos(an) * NL / 3; ax.add(0, Math.max(R * 0.4, y), z, r, r, r); }
  const h0 = X.h0 = ax.c.length - 1, nb = !NL ? 0 : NL > 0.6 ? 3 : 2; let p = parent;
  for (let i = 0; i < nb; i++) { const s = s1 + i * 3 / nb, a = ax.at(s), b = ax.at(s + 3 / nb); p = X.rig.add(p, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); ax.hold(p, s, s + 3 / nb); X.neck.push(p); }
  const o = ax.c[h0], long = { beak: 3, skull: 1.7, cluster: 1.3, fork: 3.4, bud: 3.2, stem: 3, calyx: 2.6, curl: 1.8 }[X.headKind] || 1.2, low = Math.asin(clamp((Math.max(R * 0.35, Z ? HS * (X.headKind === 'fork' || X.headKind === 'calyx' ? 1.2 : .8) : 0) - o[1]) / (long * HS), -0.95, 0.3)), hp = X.hp = Math.max(Z ? Math.max(low, clamp(a1, -.9, 1.5) - .15) : low, NL > 0.3 ? clamp(a1 * 0.4 + q.range(-0.55, 0.05), -0.8, 0.35) : q.range(-0.35, 0.05)), D = X.hd = [0, Math.sin(hp), Math.cos(hp)];
  X.head = X.rig.add(p, o, D); X.headAt = [0, o[1], o[2]];
  // the head's own rings, by kind: [along, half width, up, down, sunk], in head sizes
  const K = { fork: [[.4, .24, .2, .2, 0], [.85, .26, .15, .15, 0], [1.05, .2, .09, .09, 0]], bud: [[.4, .3, .3, .3, 0], [.95, .4, .4, .4, 0], [1.6, .27, .27, .27, 0], [2.2, .1, .1, .1, 0]], curl: [[.4, .17, .17, .17, 0], [.9, .12, .12, .12, 0]], stem: [[.5, .2, .2, .2, 0], [1.2, .12, .12, .12, 0], [2.1, .06, .06, .06, 0], [3.1, .018, .018, .018, 0]],
    calyx: [[.35, .2, .2, .2, 0], [.7, .24, .24, .24, 0], [1.15, .42, .42, .42, 0], [1.55, .8, .8, .8, 0], [1.7, 1.08, 1.08, 1.08, 0]], skull: [[.3, .34, .32, .26, 0], [.72, .4, .34, .28, .02], [1.15, .22, .17, .19, .06], [1.6, .12, .09, .1, .12]], beak: [[.28, .31, .32, .28, 0], [.62, .28, .26, .25, 0], [.86, .13, .12, .12, .02], [1.5, .06, .06, .05, .06], [2.15 + q.next() * 0.9, .015, .015, .012, q.range(.05, .5)]],
    cluster: [[.28, .36, .34, .3, 0], [.68, .42, .38, .36, 0], [1.05, .27, .24, .27, .03]], plate: [[.25, .28, .26, .26, 0], [.55, .3, .24, .28, .04], [.9, .16, .12, .2, .1]], lantern: [[.3, .15, .15, .15, -.04], [.62, .1, .1, .1, .06]], frond: [[.22, .25, .24, .24, 0], [.5, .2, .19, .2, 0]], none: [[.35, .27, .27, .27, 0], [.8, .21, .21, .21, .01], [1.15, .1, .1, .1, .03]], visor: [[.25, .36, .34, .3, 0], [.7, .4, .36, .34, 0], [1.05, .32, .24, .3, .02], [1.25, .16, .1, .18, .05]], maw: [[.25, .4, .36, .34, 0], [.65, .46, .38, .4, .02], [1.0, .36, .26, .34, .04]], lens: [[.25, .34, .34, .34, 0], [.6, .44, .44, .44, 0], [.95, .38, .38, .38, 0]] }[X.headKind];
  for (const [l, w, u, d, sink] of K) ax.add(0, o[1] + D[1] * l * HS - sink * HS * D[2], o[2] + D[2] * l * HS + sink * HS * D[1], w * HS, u * HS, d * HS);
  ax.hold(X.head, h0, ax.c.length - 1); X.h1 = ax.c.length - 1;
}
// peaceful legs have no thigh, no ankle and no hoof: a reed, a long drop, a pillar that spreads where it stands
const REEDS = { stilt: [.05, .062, .05, .046, .038, .028, .024, .017, .008], digit: [.07, .098, .086, .072, .056, .034, .028, .018, .008], column: [.075, .092, .09, .092, .088, .096, .1, .108, .128], spider: [.05, .066, .05, .05, .036, .024, .024, .014, .004] };
const RADII = { stilt: [.115, .072, .036, .047, .03, .022, .032, .018, .031], digit: [.155, .132, .06, .056, .052, .028, .034, .023, .038], column: [.165, .16, .132, .138, .122, .112, .118, .122, .15], spider: [.07, .06, .038, .05, .036, .025, .034, .017, .005] };
function addLeg(X, parent, H, out, splay, rear, off, trot, i, two = null, round = false) {
  const { LL, g } = X, kind = X.soft && X.kind === 'digit' ? 'stilt' : X.kind, y = H[1], l3 = { stilt: .33, digit: .29, column: .12, spider: .4 }[kind] * y, sp = splay * LL, F = [H[0] + out[0] * sp, 0, H[2] + out[2] * sp + (round || kind === 'spider' ? 0 : rear ? -0.03 : 0.03) * LL];
  const up3 = norm(kind === 'digit' ? [0, 1, rear ? -.72 : -.22] : kind === 'stilt' ? [-out[0] * (round ? .15 : 0), 1, round ? -out[2] * .15 : rear ? -.13 : -.04] : kind === 'spider' ? [-out[0] * .3, 1, -out[2] * .3] : [0, 1, 0]);
  const pole = kind === 'spider' ? norm([out[0] * .35, 1, out[2] * .35]) : round ? norm([out[0], .3, out[2]]) : norm([out[0] * .12, 0, rear ? 1 : -1]), rho = { stilt: .978, digit: .9, column: .985, spider: X.giant ? .74 : .7 }[kind], cut = { stilt: .47, digit: .5, column: .5, spider: .43 }[kind];
  const A = [F[0] + up3[0] * l3, up3[1] * l3, F[2] + up3[2] * l3], d = Math.hypot(A[0] - H[0], A[1] - H[1], A[2] - H[2]) / rho, fb = lerp(0.58, 1.36, g.bulk) * Math.sqrt(LL) * (X.crit ? 1.15 : 1) * (X.giant ? (kind === 'column' ? 0.62 : 0.92) : 1), T = X.soft ? REEDS : RADII, cap = X.BR * 0.85 / (T[X.kind][0] * fb);
  const leg = { parent, bone: X.rig.add(parent, H, [0, -1, 0]), foot: [F[0], F[2]], l1: d * cut, l2: d * (1 - cut), l3, pole, up3, fwd: round ? out : [0, 0, 1], follow: { stilt: .5, digit: .3, column: .15, spider: .06 }[kind], off: (two ?? off) % 1, trot: (two ?? trot) % 1, H, F, side: i, r: T[X.kind].map((r, j) => r * fb * lerp(Math.min(1, cap), 1, Math.min(1, j / 4))) };
  X.rig.add(leg.bone, H, [0, -1, 0]); X.rig.add(leg.bone + 1, H, [0, -1, 0]); X.legs.push(leg);
}
// scale everything to the size it should have, and fix the legs' resting bones
function finish(X, q) {
  const { ax, rig, spec, legs } = X; ax.seal(); let hi = 0, z0 = 1e9, z1 = -1e9, w = 0; for (const c of ax.c) { hi = Math.max(hi, c[1] + c[4] * (ax.c.length > 6 ? 1 : 0.2)); z0 = Math.min(z0, c[2] - c[4]); z1 = Math.max(z1, c[2] + c[4]); w = Math.max(w, c[3]); }
  const k = X.K = spec.size / hi; for (const c of ax.c) for (let i = 0; i < 6; i++) c[i] *= k;
  for (let i = 0; i < rig.n; i++) for (let j = 9; j < 12; j++) rig.bind[i * 12 + j] *= k;
  for (const l of legs) { l.l1 *= k; l.l2 *= k; l.l3 *= k; l.H = l.H.map((v) => v * k); l.F = l.F.map((v) => v * k); l.foot = l.foot.map((v) => v * k); l.r = l.r.map((v) => v * k); solveLeg(rig.bind, l.bone, ...l.H, ...l.F, l); const B = rig.bind, o = l.bone * 12; l.knee = [B[o + 21], B[o + 22], B[o + 23]]; l.ankle = [B[o + 33], B[o + 34], B[o + 35]]; l.hinge = [B[o], B[o + 1], B[o + 2]]; w = Math.max(w, Math.abs(l.F[0]) / k); }
  for (const s of ['BR', 'LL', 'TL', 'NL', 'HS', 'PH', 'PR', 'podTop', 'podY', 'L']) if (X[s]) X[s] *= k; if (X.headAt) X.headAt = X.headAt.map((v) => v * k);
  X.height = spec.size; X.length = (z1 - z0) * k; X.radius = Math.max(w * k, X.length * 0.32); X.hip = legs.length ? legs[0].H[1] : X.BR;
  return X;
}
