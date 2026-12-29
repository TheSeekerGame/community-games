// The skin of whatever walks: spine, legs, heads, and the things that grow on a being.
// growParts(X) runs once per species and may add bones; it leaves closures in X.parts that
// lay the skin at any level of detail. Everything is placed with X.ax.surf(s, angle).
import { rings } from './creature-mesh.js';
import { bezier } from '../gfx/kit.js';
import { clamp, lerp, norm, cross, add, mul, mad, sub, TAU } from '../core/math.js';
import { mix } from '../core/color.js';
import { GLASS, SPARK } from '../essence/tones.js';

const l3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const tube = (S, P, r, o) => S.loft(P.map((p, i) => { const k = typeof r === 'function' ? r(i / (P.length - 1)) : r; return [p[0], p[1], p[2], k, k, k, i]; }), { sides: 4, side: Math.abs(P[1][0] - P[0][0]) > 0.8 * Math.hypot(...sub(P[1], P[0])) ? [0, 0, 1] : [1, 0, 0], ...o });
const quill = (S, p, dir, side, len, w, o) => { const t = norm(dir), P = [0, .36, .76, 1].map((k) => [p[0] + t[0] * len * k, p[1] + t[1] * len * k - len * k * k * (o.droop ?? 0.12), p[2] + t[2] * len * k]); S.blade(S.low || o.few ? [P[0], P[2], P[3]] : P, S.low || o.few ? [w * .6, w * 1.05, 0] : [w * .4, w, w * .85, 0], side, o); };

// gloss, how much light comes through, how lit from below: by what a beast is made of (fight/hides.js)
const HIDES_ = { plated: [.62, 0, 0], flesh: [.38, .08, 0], crystal: [.92, .28, .1], jelly: [.85, .66, .22], dark: [.12, 0, 0] };
export function skinGround(X, S) { spine(X, S); for (const l of X.legs) limb(X, l, S); for (const f of X.parts) f(S); return S; }

function spine(X, S) {
  const { ax, C, g, s0, s1, h0, h1 } = X, mouth = X.headKind === 'calyx' && !X.headless, last = ax.c.length - 1, full = !S.low, big = X.giant ? 1.45 : X.crit ? 0.66 : 1, HK = X.headKind, H0 = h0 ?? 99, headed = !X.headless, HIDE = HIDES_[X.hide], mossy = X.grows?.includes('garden'), pod = !!X.podTop;
  const N = rings(ax.c, (i) => (full ? Math.round((i < s0 ? 1.3 : i < s1 ? 3 : i < H0 ? 1.6 : 1.9) * big) : 1)), face = { skull: C.bone, beak: C.dark, plate: C.body, cluster: C.dark, none: C.belly, frond: C.body, lantern: C.dark, visor: C.dark, maw: C.dark, lens: C.dark, fork: C.body, bud: l3(C.dark, C.body, .4), curl: C.body, stem: C.dark, calyx: C.mark }[HK], tipc = HK === 'beak' ? l3(C.bone, C.deep, 0.35) : HK === 'none' ? C.dark : face;
  S.loft(N, { sides: full ? Math.round(9.5 * big) : X.crit ? 4 : 5, e: ax.e, cap0: 0.5, cap1: mouth ? -1.15 : 0.6, bone: (c) => ax.bone(c[6]),
    ...(mouth ? { warp: (a, u) => 1 + .11 * sm(.88, 1, u) * Math.cos(a * 7 + X.soft[5] * 6) } : {}),
    col: (u, a, c, ca) => { const s = c[6]; if (mouth && ca === 0 && u === 1) return C.lamp; if (pod && s <= s1) ca = lerp(-1, 1, s / s1); let k = l3(C.belly, C.body, sm(-0.6, 0.15, ca)); k = l3(k, mossy ? C.moss : C.dark, (mossy ? .85 : .5) * sm(mossy ? .15 : .45, mossy ? .7 : 1, ca) * (mossy && s > s1 + .6 ? 0 : 1)); if (s < s0) k = l3(k, C.dark, 0.6 * (1 - s / Math.max(1, s0))); if (headed && s > H0) k = l3(k, l3(face, tipc, sm(H0 + 1.6, H0 + 3, s)), sm(H0 + 0.05, H0 + 0.7, s)); return k; },
    mat: (u, a, c, ca) => { const s = c[6]; if (mouth && ca === 0 && u === 1) return { glow: .9, gloss: .2 }; if (pod && s <= s1) ca = lerp(-1, 1, s / s1 * 1.3); const hd = headed ? sm(H0 + 0.1, H0 + 0.8, s) : 0; return { ao: 0.4 + 0.6 * sm(-1, 0.15, ca), gloss: HIDE ? HIDE[0] : g.gloss * (0.7 + 0.3 * hd) * (X.giant ? 0.5 : 1), ...(HIDE ? { thin: HIDE[1] * (1 - hd), glow: HIDE[2] * sm(-0.2, -0.9, ca) * (1 - hd) } : {}), pat: (1 - hd) * sm(-0.7, 0, ca), along: s / last }; } });
}

export function limb(X, l, S) {
  const { C, BR } = X, kind = l.kind || X.kind, { H, F, knee: K, ankle: A, r, bone: b } = l, L = (a, c, t) => l3(a, c, t), full = !S.low, many = X.legs.length > 5, reed = !!X.soft;
  const st = [H, L(H, K, .38), L(H, K, .82), K, L(K, A, .28), L(K, A, .84), A, L(A, F, .55), F], W = [[l.parent, b, .3], [b, b, 0], [b, b + 1, .12], [b, b + 1, .5], [b, b + 1, .92], [b + 1, b + 2, .1], [b + 1, b + 2, .5], [b + 2, b + 2, 0], [b + 2, b + 2, 0]], T = [0, .16, .36, .44, .54, .72, .8, .9, 1];
  const pick = full ? (X.crit ? [0, 1, 3, 6, 8] : many ? [0, 1, 3, 5, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 8]) : X.crit ? [0, 3, 8] : [0, 3, 6, 8], deepZ = reed ? 1 : kind === 'digit' ? 1.36 : kind === 'stilt' ? 1.12 : 1, lit = X.chord[SPARK] > 0.22 && kind !== 'column', top = Math.max(H[1], K[1]);
  S.loft(pick.map((i) => { const p = st[i], w = r[i] * (S.low && i > 2 && kind !== 'column' ? 1.35 : 1), z = w * (i < 3 ? deepZ : 1); return [p[0], i === 8 ? Math.max(p[1], w * 0.25) : p[1], p[2], w, z, z, i]; }), { sides: full ? (X.crit ? (many ? 3 : 4) : X.giant ? (many ? 6 : 8) : many ? 5 : 6) : 3, side: l.hinge, cap0: null, cap1: kind === 'spider' ? 1 : 0.15, bone: (c) => W[c[6]],
    col: (u, a, c) => { const i = c[6], k = l3(C.body, X.sock, sm(X.sockAt - 0.3, X.sockAt + 0.25, T[i])); return lit && i === 3 ? l3(k, C.lamp, 0.6) : i === 8 && kind !== 'spider' ? C.deep : k; },
    mat: (u, a, c) => { const i = c[6]; return { ao: i === 0 ? 0.45 : i === 1 ? 0.72 : 1, gloss: X.g.gloss * (X.giant ? 0.35 : 0.8) + (i === 8 ? 0.2 : 0), pat: i < 3 ? 0.8 : 0.25, along: 0.4 + T[i] * 0.3, glow: lit && i === 3 ? 0.45 : 0 }; } });
}

// ---------------------------------------------------------------- what grows
// what beasts carry beside: beasts/gear.js puts its own in here
export const GEAR = {};
export function growParts(X) {
  if (X.headless) podFace(X); else HEAD[X.headKind](X);
  for (const p of X.grows) GROW[p]?.(X); for (const p of X.gear || []) GEAR[p]?.(X);
  if (X.spec.glows > 0 || X.giant) portholes(X);
  if (X.spec.singular) { const s = X.podTop ? 2.4 : (X.s0 + X.s1) / 2, o = X.ax.at(s); X.lights.push({ p: [o[0], o[1], o[2]], bone: X.ax.near(s), size: X.height * .62, power: .05 }); }
  X.rig.finish(); return X;
}
// an eye is small, dark, sunk in a darker lid, a little longer than high. s is a place on the skin.
const eye = (X, S, s, r, bone, lit = 0) => {
  if (S.low && !X.giant) return; const n = s.n || [0, 0, 1], t = s.t || [0, 0, 1], p = s.p || s, u = norm(cross(n, t)), first = S.n;
  for (const [k, sink, c, m] of [[1.55, -.1, l3(X.C.deep, X.C.dark, .3), { ao: .5 }], [.9, .16, lit ? X.C.lamp : X.C.eye, { gloss: .95, glow: lit }]]) { const o = mad(p, n, r * sink), ring = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.sin(a) * r * k * 1.25, y = Math.cos(a) * r * k * .8; ring.push(S.v([0, 1, 2].map((d) => o[d] + t[d] * x + u[d] * y - n[d] * r * .3), c, m, bone)); } const mid = S.v(mad(o, n, r * .3), c, m, bone); for (let i = 0; i < 6; i++) S.t(ring[i], ring[(i + 1) % 6], mid); }
};
const onHead = (X, s, a, k = 1) => X.ax.surf(X.h0 + s, a, k);

// ---- what the peaceful ones carry where a head would be: nothing with eyes, horns or a bill
const glows = (X, S, L, r, b = X.head) => { if (S.low && !X.giant) return; for (const p of L) S.bead(p, r, { col: X.C.glow, mat: { glow: X.spec.glows ? 1.7 : 1 }, bone: b }, 4, 2); };
export const HEAD = {
  // the line parts in two, one over the other and not of one length, never side by side like horns; something is lit where they part
  fork(X) { const L = X.HS * lerp(2, 4, X.soft[7]), wide = lerp(.3, .8, X.soft[8]), curl = lerp(-.5, .6, X.soft[9]), D = X.hd, up = norm([0, D[2], -D[1]]), o0 = X.ax.at(X.h1), o = [o0[0], o0[1], o0[2]], T = [1, -1].map((e) => { const l = L * (e > 0 ? 1 : lerp(.4, .75, X.soft[6])), p = add(mad(o, D, -X.HS * .2), mul(up, e * X.HS * .12)), at = (d, h) => add(mad(p, D, l * d), mul(up, e * l * wide * h)); return bezier(p, at(.35, .15), at(.8, .5), at(1, 1 + curl), 4); });
    X.lights.push({ p: mad(o, D, X.HS * .16), bone: X.head, size: X.HS * .8, power: .35 }); X.parts.push((S) => { S.bead(mad(o, D, X.HS * .14), X.HS * .11, { col: X.C.lamp, mat: { glow: 1.2 }, bone: X.head }, S.k(6, 4), 3); for (const t of T) tube(S, S.low ? [t[0], t[2], t[4]] : t, (u) => X.HS * lerp(.17, .012, Math.pow(u, .7)), { sides: S.low ? 3 : 4, side: [1, 0, 0], col: (u) => l3(X.C.body, X.C.mark, sm(.1, .8, u)), mat: (u) => ({ gloss: .3, pat: .5, along: 1, glow: X.spec.glows * .5 * sm(.6, 1, u) }), bone: X.head }); }); },
  // a bud: long sheaths laid over it, the tips apart, a light in the middle
  bud(X) { const n = 4 + Math.floor(X.soft[6] * 3), o = X.ax.at(X.h1), L = X.HS * lerp(1.9, 3.1, X.soft[7]), out = lerp(.10, .34, X.soft[8]), D = X.hd, up = [0, D[2], -D[1]]; X.lights.push({ p: [o[0], o[1], o[2]], bone: X.head, size: X.HS * 1.1, power: .32 });
    X.parts.push((S) => { S.bead([o[0], o[1], o[2]], X.HS * .15, { col: X.C.lamp, mat: { glow: 1.2 }, bone: X.head }, S.k(6, 4), S.k(4, 3)); const m = S.k(n, 3); for (let i = 0; i < m; i++) { const a = i / m * TAU + .4, d = [Math.sin(a), up[1] * Math.cos(a), up[2] * Math.cos(a)], l = L * lerp(.8, 1.1, X.h(i, 60)), P = [0, .3, .65, 1].map((t) => { const r = X.HS * (.22 + .34 * Math.sin(Math.min(1, t * 1.7) * Math.PI) * (1 - t) + out * 3 * t * t); return add(mad(X.headAt, D, X.HS * .3 + l * t), mul(d, r)); });
      S.blade(P, [X.HS * .12, X.HS * .3, X.HS * .2, 0], norm(cross(D, d)), { col: (u) => l3(l3(X.C.dark, X.C.body, .5), X.C.mark, sm(.1, .8, u)), mat: (u) => ({ thin: .22 + .3 * u, ao: .6 + .4 * u, pat: .4, along: 1, glow: X.spec.glows * .4 * u * u }), bone: X.head }); } }); },
  // the end of the line winds up, with lights on the inside of the turn
  curl(X) { const R = X.HS * lerp(.75, 1.25, X.soft[6]), sg = X.soft[7] < .55 ? 1 : -1, turns = lerp(.8, 1.35, X.soft[8]), D = X.hd, o = X.ax.at(X.h1), up = [0, D[2] * sg, -D[1] * sg], n = 14, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * turns * TAU, r = R * (1 - .72 * t); return add(add([o[0], o[1], o[2]], mul(up, R - r * Math.cos(a))), mul(D, r * Math.sin(a))); }); X.lights.push({ p: P[n], bone: X.head, size: X.HS * .9, power: .35 });
    X.parts.push((S) => { const Q = S.low ? P.filter((_, i) => i % 2 === 0) : P; S.loft(Q.map((p, i) => { const r = X.HS * lerp(.125, .03, i / (Q.length - 1)); return [...p, r, r, r, i]; }), { sides: S.low ? 3 : 5, side: [1, 0, 0], cap0: null, cap1: .5, col: (u) => l3(X.C.body, X.C.mark, u), mat: (u) => ({ gloss: X.g.gloss, pat: .5, along: 1, glow: .5 * sm(.8, 1, u) }), bone: X.head }); S.bead(P[n], X.HS * .1, { col: X.C.lamp, mat: { glow: 1.3 }, bone: X.head }, S.k(6, 4), 3); const c = add([o[0], o[1], o[2]], mul(up, R)); glows(X, S, [3, 5, 7, 9].map((i) => l3(P[i], c, .16)), X.HS * .05); }); },
  // it runs out into a long thread with a light at the very end
  stem(X) { const o = X.ax.at(X.h1); X.lights.push({ p: [o[0], o[1], o[2]], bone: X.head, size: X.HS * .9, power: .4 }); X.parts.push((S) => { S.bead([o[0], o[1], o[2]], [X.HS * .11, X.HS * .16, X.HS * .11], { col: X.C.lamp, mat: { glow: 1.3 }, bone: X.head }, S.k(6, 4), 3); glows(X, S, [.8, 1.3, 1.8].map((s) => onHead(X, s, 0, 1).p), X.HS * .04); }); },
  // a wide mouth of thin skin, lit from deep inside, and a few threads out of it
  calyx(X) { const o = X.ax.at(X.h1), D = X.hd, up = [0, D[2], -D[1]], n = 3 + Math.floor(X.soft[6] * 4), L = X.HS * lerp(1.4, 2.8, X.soft[7]); X.lights.push({ p: [o[0], o[1], o[2]], bone: X.head, size: X.HS * 1.7, power: .3 });
    X.parts.push((S) => { for (let i = 0; i < S.k(n, 3); i++) { const a = i / n * TAU, d = [Math.sin(a), up[1] * Math.cos(a), up[2] * Math.cos(a)], p = mad([o[0], o[1], o[2]], D, -X.HS * .5), P = [0, .4, .75, 1].map((t) => { const q = add(mad(p, D, L * t), mul(d, X.HS * (.1 + .5 * t * t))); q[1] -= L * .22 * t * t; return q; }); S.blade(P, [X.HS * .035, X.HS * .03, X.HS * .03, 0], norm(cross(D, d)), { col: (u) => l3(X.C.belly, X.C.glow, u), mat: (u) => ({ thin: .3, flut: u * .25, glow: .15 + (u > .9 ? 1.1 : .2 * u) }), bone: X.head }); } }); },
  none(X) { const G = X.C.glow, n = 5 + Math.floor(X.r[20] * 4); X.parts.push((S) => { if (S.low) return; for (let i = 0; i < n; i++) { const p = onHead(X, 2.1, (i / n) * TAU, 1).p; S.bead(p, X.HS * 0.045, { col: G, mat: { glow: 1.1 }, bone: X.head }, 4, 2); } }); },
  skull(X) {
    const n = X.r[20] < 0.25 ? 4 : 2, form = Math.floor(X.r[21] * 4), glass = X.chord[GLASS] > 0.3, C = X.C, len = X.HS * lerp(1.3, 3.4, X.r[22]) * (X.crit ? 0.7 : 1);
    X.parts.push((S) => { for (const s of [-1, 1]) for (let i = 0; i < n / 2; i++) { eye(X, S, onHead(X, 1.2 + i * 0.55, s * 1.3), X.HS * (0.085 - i * 0.02), X.head, X.spec.glows ? .5 : 0); } });
    if (glass) return X.parts.push((S) => antler(X, S, len, (S, p, d, l, r) => S.shard(p, d, l, r, { sides: 4, col: (u) => l3(l3(C.glow, C.bone, 0.45), [0.8, 0.9, 1], u * 0.3), mat: (u) => ({ thin: 0.55, gloss: 0.9, glow: 0.12 + 0.25 * (1 - u) }), bone: X.head })));
    X.parts.push((S) => { for (const s of [-1, 1]) {
      const o = onHead(X, 0.95, s * 0.62, 0.8).p, D = [[s * .55, .75, -.5], [s * 1, .15, -.25], [s * .3, .25, -1], [s * .7, .7, .2]][form], E = [[s * .2, 1.25, .1], [s * .75, 1.0, .1], [s * .5, .3, -1.3], [s * .15, .95, .75]][form], P = bezier(o, mad(o, D, len * .4), add(o, [(D[0] + E[0]) * len * .45, (D[1] + E[1]) * len * .42, (D[2] + E[2]) * len * .42]), mad(o, E, len), S.low ? 3 : 5);
      tube(S, P, (u) => X.HS * lerp(0.105, 0.012, Math.pow(u, 0.8)), { sides: S.low ? 3 : 4, col: (u) => l3(C.dark, C.bone, 0.25 + 0.75 * u), mat: (u) => ({ gloss: 0.35, ao: 0.75 + 0.25 * u }), bone: X.head });
    } });
  },
  beak(X) { X.parts.push((S) => { for (const s of [-1, 1]) eye(X, S, onHead(X, 1.5, s * 1.25), X.HS * 0.07, X.head, X.spec.glows ? 0.5 : 0); });
    if (X.r[20] < 0.55) X.parts.push((S) => { const n = S.k(5, 3); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) - .5 : 0, o = onHead(X, 0.9, 0, 0.9).p; quill(S, o, [t * 1.1, .75, -1], [Math.cos(t), 0.2, 0], X.HS * lerp(1.2, 2.2, X.r[21]), X.HS * .1, { col: (u) => l3(X.C.body, X.C.mark, u), mat: (u) => ({ sway: u * .15, thin: .3 }), bone: X.head, droop: .3 }); } }); },
  frond(X) {
    const n = 10 + Math.floor(X.r[20] * 6), L = X.HS * lerp(1.7, 2.9, X.r[21]), open = lerp(1.2, 2.3, X.r[22]), C = X.C, o = X.ax.at(X.h1), D = X.hd, up = [0, D[2], -D[1]];
    X.lights.push({ p: [o[0], o[1], o[2]], bone: X.head, size: X.HS * 1.5, power: 0.25 });
    X.parts.push((S) => { const m = S.k(n, 5); for (let i = 0; i < m; i++) { const a = i / m * TAU + .3, sx = Math.sin(a), cy = Math.cos(a), out = [sx, up[1] * cy, up[2] * cy], long = lerp(.7, 1.1, X.h(i, 42)), P = [0, .34, .72, 1].map((t) => { const w = t * open * lerp(.85, 1.15, X.h(i, 43)); return add([o[0], o[1], o[2]], add(mul(D, L * long * Math.sin(w) / open), mul(out, L * long * (1 - Math.cos(w)) / open + X.HS * .12))); }); const sd = norm(cross(D, out)); S.blade(P, [X.HS * .07, X.HS * .15, X.HS * .15, 0], sd, { col: (u) => l3(C.dark, l3(C.mark, C.belly, .3), sm(0, .7, u)), mat: (u) => ({ thin: .5, glow: X.spec.glows * u * .5 + (u > .9 ? .6 : 0), flut: u * .3, sway: u * .05, ao: .55 + .45 * u }), bone: X.head }); } });
  },
  lantern(X) {
    const C = X.C, o = X.ax.at(X.h1), R = Math.min(X.HS * lerp(0.4, 0.62, X.r[20]), X.headAt[1] * .16), at = [0, o[1] - R * 1.5, o[2] + R * 0.5], long = lerp(1.1, 1.7, X.r[21]), b = X.lamp = X.rig.add(X.head, [o[0], o[1], o[2]], [0, -1, 0], [0, 0, 1]);
    X.lights.push({ p: at, bone: b, size: R * 4.2, power: 0.35 });
    X.parts.push((S) => { const k = S.k(9, 5); S.turn([[R * .12, -R * long], [R * .62, -R * long * .72], [R, -R * .1], [R * .82, R * long * .5], [R * .34, R * long * .86], [R * .1, R * long * 1.05]], { sides: k, center: at, bone: b, warp: (a, r, y) => [r * (1 + .06 * Math.cos(a * k)), y], col: (u) => l3(C.lamp, C.deep, sm(.55, .9, u)), mat: (u, a) => ({ glow: 1.35 * (1 - sm(.45, .85, u)) * (.3 + .7 * Math.sin(u * 3.4)), thin: .4, gloss: .4 }) }); });
  },
  plate(X) {                                                   // a crescent worn over the brow, or a shield
    const C = X.C, W = X.HS * lerp(1.1, 2.3, X.r[20]), rise = lerp(-0.35, 1.15, X.r[21]), sweep = lerp(-0.7, 0.35, X.r[22]), o = onHead(X, 1.0, 0, 0.6).p, thick = X.HS * lerp(.16, .3, X.r[23]);
    X.parts.push((S) => { const n = S.k(10, 5), P = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, k = Math.sqrt(Math.max(0, 1 - t * t)); P.push([t * W, o[1] + (1 - k) * rise * W * .8 + X.HS * .12, o[2] + (1 - k) * sweep * W, thick * (.12 + .5 * k), thick * (.25 + 1.5 * k), thick * (.25 + 1.5 * k), i]); } S.loft(P, { sides: S.low ? 4 : 6, side: [0, 0, 1], col: (u, a, c, ca) => l3(l3(C.bone, C.body, .35), C.dark, .5 * sm(.2, 1, Math.abs(u * 2 - 1))), mat: { gloss: .3 + X.g.gloss * .4, pat: .5, along: .5 }, bone: X.head });
      if (X.soft) return glows(X, S, [-.5, -.25, 0, .25, .5].map((t) => { const k = Math.sqrt(1 - t * t); return [t * W, o[1] + (1 - k) * rise * W * .8 - X.HS * .06, o[2] + (1 - k) * sweep * W + thick * (.12 + .5 * k)]; }), X.HS * .06);
      const m = X.r[19] < .5 ? 1 : 3; for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const t = (.3 + i * .22) * s, k = Math.sqrt(1 - t * t); eye(X, S, { p: [t * W, o[1] + (1 - k) * rise * W * .8 + X.HS * .06, o[2] + (1 - k) * sweep * W + thick * (.12 + .5 * k)], n: [0, .1, 1], t: [1, 0, 0] }, X.HS * (.075 - i * .015), X.head, X.spec.glows ? .7 : 0); } });
  },
  cluster(X) { const n = 5 + Math.floor(X.r[20] * 5); X.parts.push((S) => { if (S.low) return; for (let i = 0; i < n; i++) { const u = X.h(i, 1), a = (i % 2 ? 1 : -1) * lerp(.25, 1.5, X.h(i, 2)); eye(X, S, onHead(X, 1.3 + u * 1.3, a), X.HS * lerp(.04, .085, X.h(i, 3)), X.head, i === 0 && X.spec.glows ? .8 : 0); } }); },
};
// a pod has no head. It has a side it looks from.
function podFace(X) {
  const n = X.r[20] < .4 ? 1 : 3 + Math.floor(X.r[21] * 4), C = X.C, s = 2.1;
  if (n === 1) { const o = X.ax.surf(s, Math.PI, 1.0), R = X.PR * .16; X.lights.push({ p: o.p, bone: X.torso[0], size: R * 6, power: .3 }); X.parts.push((S) => S.bead(mad(o.p, o.n, -R * .3), [R, R * lerp(1, 2.6, X.r[22]), R * .7], { col: C.lamp, mat: { glow: 1.1, gloss: .8 }, bone: X.torso[0] }, S.k(8, 5), S.k(6, 4))); return; }
  X.parts.push((S) => { for (let i = 0; i < n; i++) { const o = X.ax.surf(lerp(1.5, 3.3, i / (n - 1)), Math.PI + (X.h(i, 41) - .5) * .5); o.t = [1, 0, 0]; if (X.soft) glows(X, S, [o.p], X.PR * lerp(.035, .065, X.h(i, 4)), X.torso[0]); else eye(X, S, o, X.PR * lerp(.03, .06, X.h(i, 4)), X.torso[0], X.spec.glows ? .6 : 0); } });
}
function antler(X, S, len, draw) {
  for (const s of [-1, 1]) { let p = onHead(X, 0.95, s * 0.6, 0.8).p, d = norm([s * .55, .9, -.55]); const n = S.low ? 2 : 4; for (let i = 0; i < n; i++) { const l = len * (.5 - i * .07), r = X.HS * (.11 - i * .018); draw(S, p, d, l, r); if (!S.low && i < n - 1) draw(S, mad(p, d, l * .55), norm([d[0] + s * (i % 2 ? -.5 : .8), d[1] + .1, d[2] + (i % 2 ? .7 : .5)]), l * .7, r * .7); p = mad(p, d, l * .82); d = norm([d[0] * .9 + s * (i % 2 ? .25 : -.2), d[1] + .1, d[2] + .3]); } }
}
// where the i-th of n things stands on the back: along the spine, or about a pod
const perch = (X, i, n, spread = 0.5) => { const u = n > 1 ? i / (n - 1) : .5; return X.podTop ? X.ax.surf(lerp(2.6, 4.3, X.h(i, 5)), (i + X.h(i, 6) * .5) / n * TAU, .96) : X.ax.surf(lerp(X.back[0], X.back[1], u), (X.h(i, 6) - .5) * 2 * spread, .94); };
const swell = (u) => Math.sin(Math.PI * clamp(u, 0, 1));

const GROW = {
  sail(X) {
    const C = X.C, [a, b] = X.back, H = X.BR * lerp(1.5, 3.6, X.r[0]) * (X.giant ? .8 : 1), form = Math.floor(X.r[1] * 4), lean = lerp(.1, .75, X.r[2]);
    if (X.podTop) { const n = 5 + Math.floor(X.r[3] * 4), W = X.PR * lerp(.5, 1.2, X.r[0]); X.parts.push((S) => { const m = S.k(6, 4); for (let i = 0; i < n; i++) { const an = (i + .5) / n * TAU, rows = [[], []]; for (let j = 0; j < m; j++) { const v = j / (m - 1), o = X.ax.surf(lerp(.4, 4.7, v), an, .98); rows[0].push(o.p); rows[1].push(mad(add(o.p, [0, W * .25 * (1 - v), 0]), o.n, W * swell(.12 + v * .8))); } S.sheet(rows, { col: (u, v) => l3(C.dark, C.mark, v), mat: (u, v) => ({ thin: .15 + .4 * v, flut: v * .2, along: u, pat: .5 }), bone: X.torso[0] }); } }); return; }
    const mid = X.ax.surf((a + b) / 2, 0, .8), cr = X.crest = X.rig.add(X.ax.near((a + b) / 2), mid.p, [0, 0, 1]);
    const prof = [(u) => Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 2))), (u) => Math.pow(swell(Math.pow(u, .6)), .8), (u) => .34 + .14 * Math.sin(u * 9) * swell(u) + .1 * swell(u), (u) => .62 * Math.pow(swell(u), .6)][form];
    X.parts.push((S) => { const n = S.k(13, 6), R = S.low ? 2 : 4; for (const s of form === 3 ? [-1, 1] : [0]) { const rows = Array.from({ length: R }, () => []); for (let j = 0; j < n; j++) { const u = j / (n - 1), o = X.ax.surf(lerp(a, b, u), s * .35, .9), h = H * prof(u) * (j % 2 ? .87 : 1); for (let r = 0; r < R; r++) { const v = r / (R - 1); rows[r].push([o.p[0] + s * h * v * .55, o.p[1] + h * v, o.p[2] - h * v * v * lean]); } }
      S.sheet(rows, { col: (u, v, p, r, c) => l3(l3(C.body, C.mark, sm(.1, .85, v)), C.dark, c % 2 === 0 ? .55 : .05), mat: (u, v) => ({ thin: .12 + .42 * v, flut: v * v * .22, ao: .6 + .4 * v, along: u, pat: .35 }), bone: cr }); } });
  },
  plates(X) {
    const C = X.C, pod = !!X.podTop, n = pod ? 4 : X.kind === 'coil' ? 9 : 4 + Math.floor(X.r[4] * 4), [a, b] = pod ? [.6, 4.8] : [X.back[0] - .2, X.back[1] + .1], A = pod ? Math.PI : lerp(1.45, 2.05, X.r[5]), shell = l3(C.bone, C.dark, lerp(.25, .85, X.r[6]));
    X.parts.push((S) => { const c = S.k(pod ? 13 : 9, 6); for (let i = 0; i < n; i++) { const s = lerp(a, b, i / n), s2 = lerp(a, b, (i + 1.12) / n), out = 1.17 + .1 * swell((i + .5) / n), R = [[], [], []]; for (let j = 0; j < c; j++) { const an = (j / (c - 1) * 2 - 1) * A, k = pod ? 1 : 1 - .1 * Math.pow(Math.abs(an / A), 4); R[0].push(X.ax.surf(s, an, .98).p); R[1].push(X.ax.surf(s, an, out * k).p); R[2].push(X.ax.surf(s2, an, 1.03 * k).p); }
      const o = { bone: X.ax.near(lerp(s, s2, .5)) }, m = (ao) => ({ gloss: .16 + X.g.gloss * .3, ao, pat: .5, along: i / n }); S.patch([R[0], R[1]], { ...o, col: C.deep, mat: m(.4) }); S.patch([R[1], R[2]], { ...o, col: (u, v) => l3(l3(shell, C.bone, .35 * (1 - v)), C.dark, .5 * v), mat: (u, v) => m(1 - .45 * v) }); } });
  },
  shards(X) {
    const C = X.C, n = 5 + Math.floor(X.r[7] * 6), L = X.BR * lerp(1.1, 3.4, X.r[8]);
    X.parts.push((S) => { const m = S.k(n, 4); for (let i = 0; i < m; i++) { const o = perch(X, i, m, .4), u = m > 1 ? i / (m - 1) : .5, l = L * (.35 + .65 * swell(.12 + u * .76)) * lerp(.7, 1.1, X.h(i, 8)); S.shard(mad(o.p, o.n, -l * .06), norm(add(o.n, [(X.h(i, 9) - .5) * .5, .25, -.55 + X.h(i, 10) * .3])), l, l * lerp(.07, .12, X.h(i, 11)), { sides: S.low ? 3 : 5, mid: .45, turn: X.h(i, 12) * 3, col: (v) => l3(l3(C.glow, C.body, .55), l3(C.glow, [.85, .95, 1], .5), v), mat: (v) => ({ thin: .5, gloss: .9, glow: .06 + .28 * (1 - v), ao: .6 + .4 * v }), bone: X.ax.near(X.podTop ? 3 : lerp(X.back[0], X.back[1], u)) }); } });
  },
  garden(X) {
    const C = X.C, n = X.giant ? 9 : X.soft && X.n > 6 ? 4 : 4 + Math.floor(X.r[9] * 3), big = X.giant ? 1.25 : 1, cap = mix(C.mark, C.bone, .4), bone = (i, n) => X.ax.near(X.podTop ? 3 : lerp(X.back[0], X.back[1], n > 1 ? i / (n - 1) : .5));
    X.parts.push((S) => {
      const m = X.podTop ? 0 : S.k(5, 3); for (let i = 0; i < m; i++) { const o = perch(X, i, m, .7), r = X.BR * lerp(.4, .66, X.h(i, 13)); S.bead(mad(o.p, o.n, -r * .2), [r, r * .36, r * 1.3], { col: (u) => l3(l3(C.moss, C.deep, .5), C.moss, u), mat: (u) => ({ ao: .4 + .6 * u }), bone: bone(i, m) }, S.k(6, 4), 3); }
      const k = S.k(n, 3); for (let i = 0; i < k; i++) { const o = perch(X, i * 7 % k, k, .7), h = X.BR * lerp(.5, 1.5, X.h(i, 15) ** 2) * big, r = h * lerp(.2, .36, X.h(i, 16)), t = norm(add(o.n, [(X.h(i, 17) - .5) * .5, .7, 0])), tip = mad(o.p, t, h), b = bone(i * 7 % k, k); if (!S.low) tube(S, X.giant ? [o.p, mad(o.p, t, h * .55), tip] : [o.p, tip], (u) => r * lerp(.24, .13, u), { sides: X.giant ? 4 : 3, cap0: null, cap1: null, col: l3(C.bone, C.moss, .3), mat: (u) => ({ ao: .5 + .5 * u, glow: .05 }), bone: b });
        S.turn([[r * .08, r * .02], [r, -r * .12], [r * .74, r * .3], [0, r * .54]], { sides: S.k(X.giant ? 8 : 6, 4), center: tip, bone: b, col: (u) => (u < .3 ? C.lamp : l3(cap, C.dark, .15 + .5 * u)), mat: (u) => ({ glow: u < .3 ? .5 + X.spec.glows * .6 : 0, ao: u < .2 ? .7 : 1, gloss: .2 }) }); }
      const b2 = X.giant ? 30 : X.crit ? 6 : 14; for (let i = 0; i < (S.low ? 5 : b2); i++) { const j = X.h(i, 18), o = X.podTop ? perch(X, i, b2) : X.ax.surf(lerp(X.back[0], X.back[1], j), (X.h(i, 19) - .5) * 2.2, .95), l = X.BR * lerp(.35, 1.0, X.h(i, 20)); quill(S, o.p, add(o.n, [(X.h(i, 21) - .5) * .8, .5, (X.h(i, 22) - .5) * .8]), [1, 0, .3], l, l * .07, { col: (u) => l3(C.moss, C.moss2, u), mat: (u) => ({ sway: u * .35, ao: .5 + .5 * u, thin: .3 }), bone: X.ax.near(X.podTop ? 3 : lerp(X.back[0], X.back[1], j)), droop: .35, few: 1 }); }
    });
    fringe(X, 1.6);
  },
  mantle(X) {
    const C = X.C, W = X.BR * lerp(.7, 1.7, X.r[10]), f = 3 + Math.floor(X.r[11] * 4);
    if (X.podTop) { X.parts.push((S) => { const k = S.k(20, 10), o = X.ax.at(1.1); S.turn([[o[3] * .9, o[1]], [o[3] + W * .5, o[1] - W * .12], [o[3] + W * .85, o[1] - W * .42]], { sides: k, center: [0, 0, 0], bone: X.torso[0], warp: (a, r, y, u) => [r, y + Math.sin(a * f * 2) * W * .14 * u], col: (u) => l3(C.body, C.mark, u), mat: (u) => ({ thin: .3 + .4 * u, flut: u * .6, along: u }) }); S.turn([[o[3] + W * .85, o[1] - W * .42], [o[3] + W * .5, o[1] - W * .14], [o[3] * .9, o[1] - W * .03]], { sides: k, center: [0, 0, 0], bone: X.torso[0], warp: (a, r, y, u) => [r, y + Math.sin(a * f * 2) * W * .14 * (1 - u)], col: C.dark, mat: (u) => ({ thin: .5, flut: (1 - u) * .6, ao: .5 }) }); }); return; }
    X.parts.push((S) => { const [a, b] = [Math.max(.6, X.flank[0] - .5), X.flank[1] + .3], n = S.k(17, 7), R = S.low ? 2 : 3; for (const s of [-1, 1]) { const rows = Array.from({ length: R }, () => []); for (let j = 0; j < n; j++) { const u = j / (n - 1), o = X.ax.surf(lerp(a, b, u), s * 1.75, .92), w = W * Math.pow(swell(.04 + u * .92), .6); for (let r = 0; r < R; r++) { const v = r / (R - 1); rows[r].push([o.p[0] + s * w * v, Math.max(.01 * X.BR, o.p[1] - w * v * (.25 + .4 * v) + Math.sin(u * f * TAU) * w * .16 * v), o.p[2] - w * v * .2]); } }
      S.sheet(rows, { col: (u, v) => l3(l3(C.body, C.dark, .3), C.mark, sm(.35, 1, v)), mat: (u, v) => ({ thin: .1 + .45 * v, flut: v * .75, gloss: X.g.gloss, along: u, ao: .7 + .3 * v, glow: X.spec.glows * .5 * sm(.8, 1, v) }), bone: (u) => X.ax.bone(lerp(a, b, u)) }); } });
  },
  veil(X) {
    const C = X.C, n = X.giant ? 44 : X.crit ? 12 : 26, drop = X.hip * lerp(.4, .85, X.r[12]), w = X.giant ? X.BR * .05 : X.BR * .06, pale = l3(C.belly, C.mark, .4), neck = X.neck?.length && X.r[13] < .5;
    X.parts.push((S) => { const m = S.low ? Math.round(n * .36) : n; for (let i = 0; i < m; i++) { const u = X.h(i, 23), sd = i % 2 ? 1 : -1, nk = neck && i % 3 === 0, s = nk ? lerp(X.s1, X.h0, u) : X.podTop ? .25 : lerp(X.flank[0], X.flank[1], u), a = X.podTop ? i / m * TAU : nk ? Math.PI + sd * .3 : sd * lerp(1.55, 2.6, X.h(i, 24)), o = X.ax.surf(s, a, .97), l = Math.min(o.p[1] * .93, drop * lerp(.45, 1.1, X.h(i, 25)) * (nk ? .5 : 1)), ph = X.h(i, 26), P = [0, .4, 1].map((t) => [o.p[0] + o.n[0] * l * .1 * Math.sin(t * 2.4), o.p[1] - l * t, o.p[2] + o.n[2] * l * .1 * Math.sin(t * 2.4)]), sz = ph < .5;
      S.blade(P, S.low ? [w * 2.2, w * 1.8, 0] : [w, w * .85, 0], sz ? [1, 0, 0] : [0, 0, 1], { col: (t) => l3(C.dark, pale, t), mat: (t) => ({ sway: t * .22, flut: t * .55, thin: .35, along: ph + t * .2, ao: .6 + .4 * t, glow: X.spec.glows && t > .9 ? 1.2 : 0 }), bone: X.ax.near(s) }); } });
  },
  sacs(X) {
    const C = X.C, pod = !!X.podTop, s = pod ? 1.5 : X.neck?.length ? X.s1 + .7 : X.s1 - .1, o = X.ax.surf(s, Math.PI, .7), R = (pod ? X.PR * .5 : X.BR * lerp(.42, .7, X.r[14])), p = pod ? [0, X.podY + R * .1, 0] : add(o.p, [0, -R * .2, R * .1]), b = X.sac = X.rig.add(X.ax.near(s), pod ? p : o.p, [0, 0, 1]);
    X.lights.push({ p, bone: b, size: R * 3.2, power: .28 });
    X.parts.push((S) => { S.bead(p, [R * .82, R, R * .9], { col: (u) => l3(C.lamp, l3(C.body, C.dark, .3), sm(.05, .72, u)), mat: (u) => ({ thin: .45, glow: .75 * (1 - sm(.05, .6, u)) + .03, gloss: .3, pat: .9, along: u }), bone: b }, S.k(9, 5), S.k(7, 4)); if (pod) return;
      const n = 3 + Math.floor(X.r[15] * 3); if (!S.low && !X.crit) for (const sd of [-1, 1]) for (let i = 0; i < n; i++) { const q = X.ax.surf(lerp(X.flank[1] - .3, X.flank[0] + .4, i / (n - 1)), sd * 1.7, .96), r = X.BR * lerp(.17, .08, i / (n - 1)); S.bead(q.p, r, { col: l3(C.lamp, C.body, .35), mat: { thin: .4, glow: .55, gloss: .3 }, bone: X.ax.near(lerp(X.flank[1], X.flank[0], i / (n - 1))) }, 5, 3); } });
  },
  antennae(X) {
    const C = X.C, n = X.headless ? 3 : X.r[16] < .6 ? 2 : 4, L = Math.max(X.HS || 0, X.BR * .4) * lerp(2.4, 5, X.r[17]), up = lerp(.35, 1.3, X.r[18]), hb = X.headless ? X.torso[0] : X.head, c = X.headless ? [0, X.podTop * .985, 0] : onHead(X, .8, 0, .7).p, b = X.ant = X.rig.add(hb, c, [0, 0, 1]);
    const T = []; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, r = Math.floor(i / 2), a = X.headless ? i / n * TAU + .5 : 0, d = X.headless ? [Math.sin(a) * .7, 1, Math.cos(a) * .7] : [s * (.5 + r * .3), up, .55 - r * 1.2], e = X.headless ? [Math.sin(a) * 1.0, .75, Math.cos(a) * 1.0] : [s * (.75 + r * .3), up * .62, 1.0 - r * 2.0], o = X.headless ? c : onHead(X, .9, s * .5, .85).p; T.push([o, mad(o, d, L * .4), mad(o, d, L * .75), mad(o, e, L)]); X.lights.push({ p: mad(o, e, L), bone: b, size: L * .16, power: .45 }); }
    X.parts.push((S) => { for (const t of T) { tube(S, bezier(...t, S.low ? 3 : 5), (u) => X.BR * lerp(.045, .012, u), { sides: 3, col: (u) => l3(C.dark, C.body, u), mat: { gloss: .3 }, bone: b }); S.bead(t[3], X.BR * .05, { col: C.glow, mat: { glow: 2 }, bone: b }, 4, 2); } });
  },
  feathers(X) {
    const C = X.C, tip = X.r[0] < .5 ? C.mark : C.bone, col = (u) => (u > .72 && u < .9 ? C.deep : l3(C.body, tip, sm(.2, 1, u))), n = 7 + Math.floor(X.r[1] * 4), len = (X.podTop ? X.PH * .9 : Math.max(X.length * .3, X.BR * 2.4)) * lerp(.7, 1.15, X.r[2]);
    X.parts.push((S) => {
      const m = S.k(n, 4), mt = (u) => ({ thin: .3, sway: u * .12, flut: u * .12, ao: .55 + .45 * u });
      if (X.podTop) { for (let i = 0; i < m * 2; i++) { const o = X.ax.surf(i % 2 ? 3.4 : 2.2, i / (m * 2) * TAU, .98); quill(S, o.p, add(mul(o.n, .7), [0, -1, 0]), norm(cross(o.n, [0, 1, 0])), len * .8, len * .1, { col, mat: mt, bone: X.torso[0], droop: 0 }); } return; }
      for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const u = i / (m - 1), o = X.ax.surf(lerp(X.back[1], X.back[0] + 1, u), s * lerp(.75, 1.25, u), 1.0); quill(S, o.p, [s * .42, -.12 - u * .15, -1], norm([.5, s * .8, .1]), len * lerp(1, .6, u), len * .085, { col, mat: mt, bone: X.ax.near(lerp(X.back[1], X.back[0] + 1, u)) }); }
      const k = S.k(7, 4), tb = X.tail?.length ? X.tail[X.tail.length - 1] : X.torso[0], o = X.ax.at(.15); for (let i = 0; i < k; i++) { const t = i / (k - 1) * 2 - 1; quill(S, [o[0], o[1], o[2]], [t * .8, .1 - Math.abs(t) * .1, -1], [1, 0, t * .7], len * (1 - .25 * Math.abs(t)), len * .09, { col, mat: mt, bone: tb }); }
    });
  },
  ring(X) {
    const C = X.C, R = (X.podTop ? X.PR * 1.35 : X.BR * lerp(1.3, 2.3, X.r[3])), flat = X.r[4] < .45, o = X.podTop ? [0, X.podTop - X.PH * .1, 0] : X.ax.surf(X.back[1] - .3, 0, 1).p, c = X.podTop ? [o[0], o[1] + (flat ? 0 : R * .5), o[2]] : [0, o[1] + R * (flat ? .9 : 1.12), o[2] - R * .2], b = X.halo = X.rig.add(X.torso[X.torso.length - 1], c, flat ? [0, 1, 0] : [0, .25, 1], flat ? [0, 0, 1] : [0, 1, 0]); X.haloR = R;
    const side = flat ? [0, 0, 1] : norm([0, 1, -.25]), P = Array.from({ length: 21 }, (_, i) => { const a = i / 20 * TAU; return add(c, add([Math.sin(a) * R, 0, 0], mul(side, Math.cos(a) * R))); });
    X.parts.push((S) => { const Q = S.low ? P.filter((_, i) => i % 2 === 0) : P; const rk = S.low ? 1.7 : 1; S.loft(Q.map((p, i) => [...p, X.BR * .026 * rk, X.BR * .06 * rk, X.BR * .06 * rk, i]), { sides: S.low ? 3 : 4, side: flat ? [0, 1, 0] : [0, .25, 1], cap0: null, cap1: null, col: (u, a, c, ca) => l3(C.bone, C.lamp, ca < 0 ? .8 : .1), mat: (u, a, c, ca) => ({ gloss: .6, glow: ca < 0 ? .7 : .05 }), bone: b }); });
  },
  fringe(X) { fringe(X, 1); },
  stones(X) {
    const C = X.C, n = 5 + Math.floor(X.r[5] * 5), L = X.BR * lerp(.8, 1.9, X.r[6]), rock = l3(C.dark, C.bone, .3);
    X.parts.push((S) => { for (let i = 0; i < n; i++) { const o = perch(X, i, n, .15), u = i / (n - 1), l = L * (.5 + .5 * swell(.2 + u * .6)) * lerp(.75, 1.1, X.h(i, 30)); S.slab(mad(o.p, o.n, -l * .12), norm(add(o.n, [(X.h(i, 31) - .5) * .35, .6, (X.h(i, 32) - .5) * .5])), l, l * lerp(.2, .34, X.h(i, 33)), l * lerp(.09, .15, X.h(i, 34)), X.h(i, 44) - .5, { col: (v) => l3(l3(rock, C.moss, .3 * (1 - v)), C.bone, .3 * v), mat: (v) => ({ ao: .55 + .45 * v, gloss: .1, pat: .6, along: u }), bone: X.ax.near(X.podTop ? 3 : lerp(X.back[0], X.back[1], u)) }); } });
  },
};
// short hanging hair: under the belly, down the neck
function fringe(X, k) {
  const C = X.C, n = X.giant ? 46 : X.crit ? 10 : 26, L = X.BR * lerp(.45, 1, X.r[7]) * k, mane = X.neck?.length && X.r[8] < .6;
  X.parts.push((S) => { const m = S.low ? Math.min(12, n >> 1) : n; for (let i = 0; i < m; i++) { const u = (i + X.h(i, 35)) / m, sd = i % 2 ? 1 : -1, up = mane && i % 2, s = up ? lerp(X.s1 - .8, X.h0, u) : X.podTop ? lerp(.1, .8, X.h(i, 36)) : lerp(X.flank[0], X.flank[1], u), a = X.podTop ? u * TAU : up ? sd * .15 : sd * lerp(1.7, 2.7, X.h(i, 37)), o = X.ax.surf(s, a, .95), l = Math.min(L * lerp(.6, 1.2, X.h(i, 38)), o.p[1] * .9), d = up ? [(X.h(i, 39) - .5) * 1.2, .35, -.8] : [o.n[0] * .3, -1, o.n[2] * .3 - .1], w = X.BR * .07 * (S.low ? 2 : 1);
    S.blade([o.p, add(mad(o.p, d, l * .55), [0, up ? -l * .1 : 0, 0]), add(mad(o.p, d, l), [0, up ? -l * .4 : 0, 0])], [w, w * .7, 0], up ? [0, .3, 1] : [Math.abs(o.n[2]), 0, Math.abs(o.n[0]) + .01].map((v, i, a) => v / Math.hypot(...a)), { col: (t) => l3(C.dark, k > 1 ? C.moss : l3(C.body, C.belly, .5), t), mat: (t) => ({ sway: t * .25, ao: .5 + .5 * t }), bone: X.ax.near(s) }); } });
}
// small lights along the flanks
function portholes(X) {
  const G = X.C.glow, n = X.giant ? 7 : 4, r = X.giant ? X.BR * .035 : X.BR * .055, f = X.spec.glows ? 1.6 : .8;
  X.parts.push((S) => { if (S.low && !X.giant) return; for (const s of X.podTop ? [0] : [-1, 1]) for (let i = 0; i < (X.podTop ? n * 2 : n); i++) { const o = X.podTop ? X.ax.surf(2.9, i / (n * 2) * TAU, 1) : X.ax.surf(lerp(X.flank[0] + .3, X.flank[1] - .2, i / (n - 1)), s * 1.3, 1); S.bead(o.p, r * lerp(.7, 1.2, X.h(i, 40)), { col: G, mat: { glow: f }, bone: X.ax.near(X.podTop ? 3 : lerp(X.flank[0] + .3, X.flank[1] - .2, i / (n - 1))) }, 4, 2); } });
}
export { l3, sm, tube, quill, eye, onHead, perch, swell };
