// Bodies built from nothing: every file beside this one adds its own to BODY. A body is a way of being put together, not a colour or a weapon.
//
//   BODY.name = { noun, air?, speed, fits: [gear..], size?: [from, to], low?, tall?, build(X, q) }      size: meters high, if only some suit it
//     low: of one in the air, how far beneath its middle it reaches, in sizes (it never comes lower than that)      tall: how much larger its ball is than at rest, if more than 1.3
// build(X, q) works in meters at full size: X.size is how high it stands. +y up, +z ahead. On the ground: feet at y = 0. air: true: origin in the middle of it.
//   X.C colours { body belly dark deep bone mark glow }   X.r[0..15] loose numbers 0..1, q (Rng) more: use them, so that no two of a kind are the same
//   it must set:  X.root (the bone everything hangs on), X.BR (about half as wide as the main mass), X.mounts = { nose, top, belly, rump, left, right, chest: { p, n, bone, k } } (at least nose and top:
//                 where weapons of beasts/gear.js grow), X.hit = [{ bone, p, r }] (2 to 6 balls about what can be struck), X.length, X.radius
//   it must add:  X.parts.push((S) => ..) that lay the skin (life/creature-mesh.js Skin; S.low: the far version, a quarter of the triangles), and X.move = (P, m) => .. how it goes
//   it may add:   leg(X, ..) legs that plant their feet by themselves      X.lights.push({ p, bone, size, power })      X.w (see gear.js)      X.head, X.HS      X.pace = [walk, run] m/s
// X.move(P, m), every frame: P.turn(bone, yaw, pitch, roll) for EVERY bone but the legs', parents first; P.scale(bone, x, y, z) on top; P.cur[bone * 12 + 9..11] is where it is, to be moved after its turn
//   m: { t, dt, v (speed, smoothed), speed, went (meters gone, for wheels and waves), turn, yaw, nod (where it looks), alert 0..1, br, phase, wake, act (what the fight asks of the body, life/fauna.js ACT), s: {} (its own memory), ground(x, z) height of the ground there, walk }
//   base(P, m, X) turns the root and gives it the fight's yaw, pitch, roll, lift and thrust. Use it unless the body has a better way to show them. Never allocate in move.
import { Rng, hash3, unit } from '../../core/hash.js';
import { clamp, lerp, norm, cross, mad, add, TAU } from '../../core/math.js';
import { ranked } from '../../essence/essence.js';
import { Rig, solveLeg } from '../../life/gait.js';
import { Axis, coat } from '../../life/creature-plan.js';
import { rings } from '../../life/creature-mesh.js';
import { GEAR, limb, l3, sm, tube, quill } from '../../life/creature-parts.js';

export { clamp, lerp, norm, cross, mad, add, TAU, l3, sm, tube, quill, rings };
export const BODY = {};
export const swell = (u) => Math.sin(Math.PI * clamp(u, 0, 1));
const GLOSS = { plated: [.62, 0, 0], flesh: [.38, .08, 0], crystal: [.92, .28, .1], jelly: [.85, .66, .22], dark: [.12, 0, 0] };
export function ownPlan(spec, world) {
  const B = BODY[spec.body.plan], q = new Rng(spec.seed, spec.body.plan), top = ranked(spec.chord); if (!B) throw new Error(`no body ${spec.body.plan}`);
  const X = { own: true, kind: 'own', form: spec.body.plan, spec, seed: spec.seed, size: spec.size, C: coat(spec, world), rig: new Rig(), ax: new Axis(), legs: [], lights: [], parts: [], chord: spec.chord, t0: top[0], t1: top[1] ?? top[0], role: spec.role, hide: spec.hide || '', gear: spec.body.gear || [], grows: [], w: {}, g: { bulk: .5, gloss: GLOSS[spec.hide]?.[0] ?? .4 }, giant: spec.size > 7, air: !!B.air, r: Array.from({ length: 16 }, () => q.next()), h: (i, k = 0) => unit(hash3(spec.seed, i | 0, k + 377)), mark: { kind: 0, scale: q.range(.8, 1.6), k: q.range(.2, .5), off: q.next() * 9 } };
  X.sock = X.C.dark; X.sockAt = .5; B.build(X, q); X.height = X.height || X.size; X.hip = X.hip || (X.legs.length ? X.legs[0].H[1] : X.BR); X.torso = X.torso || [X.root]; for (const p of X.gear) GEAR[p]?.(X); X.rig.finish(); return X;
}
export function layOwn(X, S) { for (const l of X.legs) limb(X, l, S); for (const f of X.parts) f(S); return S; }
// the skin of what it is made of, for any part: skin(X)(..) goes in as `mat`. dark: 0 shell .. 1 joints
export const skin = (X, o = {}) => { const H = GLOSS[X.hide] || [.4, 0, 0]; return (u, a, c, ca) => ({ gloss: H[0], thin: H[1], pat: .5, ao: .55 + .45 * sm(-1, .2, typeof ca === 'number' ? ca : 1), glow: H[2] * (typeof ca === 'number' ? sm(-.1, -.9, ca) : 0), along: u, ...o }); };
export const paint = (X, k = 0) => (u, a, c, ca) => l3(l3(X.C.belly, X.C.body, sm(-.6, .15, typeof ca === 'number' ? ca : 1)), X.C.dark, k);
export const lit = (g = 1.6, o = {}) => ({ glow: g, gloss: .5, ...o });
export const bone = (X, parent, p, z = [0, 0, 1], up = [0, 1, 0]) => X.rig.add(parent, p, z, up);
// hard edges on everything f lays
export const flat = (S, f) => { const i0 = S.idx.length; f(); S.facet(i0); };
// a body along points: [[x, y, z, half width, half height] ..]
export const hull = (X, S, P, b, o = {}) => S.loft(P.map((p, i) => [p[0], p[1], p[2], p[3], p[4] ?? p[3], p[5] ?? p[4] ?? p[3], i]), { sides: S.k(o.sides || 9, 4), e: o.e || 2, side: o.side || [1, 0, 0], cap0: o.cap0 ?? .5, cap1: o.cap1 ?? .5, col: o.col || paint(X, o.dark || 0), mat: o.mat || skin(X), bone: b });
// a leg: from hip (a point on `parent`) to foot [x, z] on the ground. kind: 'stilt' | 'digit' | 'column' | 'spider' decides how it bends and how thick it is, r: how thick (1: as usual). off: when it steps, 0..1
export function leg(X, { parent, hip, foot, kind = 'stilt', r = 1, off = null, back = false }) {
  const i = X.legs.length, H = hip.slice(), out = norm([foot[0] - H[0], 0, foot[1] - H[2] + 1e-4]), F = [foot[0], 0, foot[1]], y = H[1], l3_ = { stilt: .33, digit: .29, column: .12, spider: .4 }[kind] * y; const up3 = norm(kind === 'digit' ? [0, 1, back ? -.72 : -.22] : kind === 'spider' ? [-out[0] * .3, 1, -out[2] * .3] : kind === 'stilt' ? [-out[0] * .15, 1, -out[2] * .15] : [0, 1, 0]), pole = kind === 'spider' ? norm([out[0] * .35, 1, out[2] * .35]) : norm([out[0] * .3, .1, back ? 1 : -1]), rho = { stilt: .97, digit: .9, column: .985, spider: .72 }[kind], cut = { stilt: .47, digit: .5, column: .5, spider: .43 }[kind];
  const A = [F[0] + up3[0] * l3_, up3[1] * l3_, F[2] + up3[2] * l3_], d = Math.hypot(A[0] - H[0], A[1] - H[1], A[2] - H[2]) / rho, R = { stilt: [.115, .072, .036, .047, .03, .022, .032, .018, .031], digit: [.155, .132, .06, .056, .052, .028, .034, .023, .038], column: [.165, .16, .132, .138, .122, .112, .118, .122, .15], spider: [.07, .06, .038, .05, .036, .025, .034, .017, .005] }[kind];
  const b = X.rig.add(parent, H, [0, -1, 0]); X.rig.add(b, H, [0, -1, 0]); X.rig.add(b + 1, H, [0, -1, 0]); const l = { kind, parent, bone: b, foot: [F[0], F[2]], l1: d * cut, l2: d * (1 - cut), l3: l3_, pole, up3, fwd: out, follow: { stilt: .5, digit: .3, column: .15, spider: .06 }[kind], off: off ?? (i % 2 ? .5 : 0) + (i >> 1) * .17, H, F, side: i, r: R.map((v) => v * r * y * .75) }; l.off %= 1; l.trot = l.off;
  solveLeg(X.rig.bind, b, ...H, ...F, l); const B = X.rig.bind, o = b * 12; l.knee = [B[o + 21], B[o + 22], B[o + 23]]; l.ankle = [B[o + 33], B[o + 34], B[o + 35]]; l.hinge = [B[o], B[o + 1], B[o + 2]]; X.legs.push(l); return l;
}
export function base(P, m, X, o = 0) {
  const a = m.act, K = m.walk, r = X.root, H = X.hip || X.BR; P.turn(r, m.turn * .06 + a.yaw, (K ? K.pitch : 0) + a.pitch + (X.air ? Math.min(.35, m.v * .05) : 0) + o, (K ? K.roll * .7 : 0) - (X.air ? m.turn * .25 : 0) + a.roll); const C = P.cur, i = r * 12; C[i + 10] += a.lift * H + (K ? K.down + K.bob * .03 * H : X.air ? .06 * X.size * Math.sin(m.t * 1.4 + m.phase) : 0) + .006 * H * Math.sin(m.br); C[i + 11] += a.fwd * H; }
