// Bodies that never touch the ground: what hangs in the air, what flies, what swims.
// Origin at the middle of the body. Same shape as groundPlan's result (rig, parts, lights...).
import { Rng, hash3, unit } from '../core/hash.js';
import { clamp, lerp, norm, mad, TAU } from '../core/math.js';
import { ranked } from '../essence/essence.js';
import { GLASS } from '../essence/tones.js';
import { rings } from './creature-mesh.js';
import { Rig } from './gait.js';
import { Axis, coat, likes, mean } from './creature-plan.js';
import { l3, sm, tube, quill, GEAR } from './creature-parts.js';

const start = (spec, world, tag) => { const top = ranked(spec.chord), q = new Rng(spec.seed, tag); return [{ spec, seed: spec.seed, C: coat(spec, world), rig: new Rig(), ax: new Axis(), legs: [], lights: [], parts: [], chord: spec.chord, t0: top[0], t1: top[1] ?? top[0], role: spec.role, hide: spec.hide || '', gear: spec.body?.gear || [], w: {}, r: Array.from({ length: 16 }, () => q.next()), h: (i, k = 0) => unit(hash3(spec.seed, i | 0, k + 177)), mark: { kind: [5, 1, 6, 3, 4, 0, 2, 1][top[1] ?? top[0]], scale: q.range(.8, 1.7), k: q.range(.5, .95), off: q.next() * 9 } }, q]; };
const swell = (u) => Math.sin(Math.PI * clamp(u, 0, 1));

// ================================================================ what hangs in the air
const FORMS = ['medusa', 'lantern', 'ring', 'chain', 'seed', 'kite'];
const HANGS = [[.6, 1, 3, .2, 0, 0], [5, .3, .2, 2, 0, .3], [.3, 5, .2, .4, .2, .2], [2.4, 1.6, .3, 2, .5, .3], [.2, 0, .2, 0, 3.4, 4], [1, .2, 4, .5, .2, .4], [.4, 1, 0, 2, 3, 0], [.4, .3, 2, 2.4, .2, 1.4]];
export function drifterPlan(spec, world) {
  const [X, q] = start(spec, world, 'drift'), R = X.R = spec.size * q.range(.2, .27), form = X.form = ((f) => spec.body?.form || f)(FORMS[q.weighted(likes(spec.chord, HANGS))]); X.kind = 'drift';
  const b = X.body = X.rig.add(-1, [0, 0, 0], [0, 1, 0], [0, 0, -1]); X.rim = X.rig.add(b, [0, 0, 0], [0, 1, 0], [0, 0, -1]); X.hang = [];
  const drop = X.drop = spec.size - R * 1.6; if (form !== 'chain') { let p = b; for (let i = 0; i < 3; i++) { p = X.rig.add(p, [0, -R * .1 - drop * i / 3, 0], [0, -1, 0], [0, 0, 1]); X.hang.push(p); } }
  if (spec.singular) { X.mark.kind = 5; X.mark.k = 1; X.lights.push({ p: [0, 0, 0], bone: b, size: R * 3.4, power: .06 }); }
  HANG[form](X, q); for (const p of X.gear) GEAR[p]?.(X); X.rig.finish(); X.height = spec.size; X.length = R * 2; X.radius = R * 1.1; X.hip = R; return X;
}
// a thread or ribbon from p, hanging on the chain of bones below the body
function hangs(X, S, p, len, w, side, o) {
  const at = (y) => { const f = clamp((-y - X.R * .1) / X.drop * 3, 0, 2.999), i = Math.floor(f); return y > -X.R * .1 ? X.body : i < 1 ? [X.body, X.hang[0], sm(0, 1, f)] : [X.hang[i - 1], X.hang[i], f - i]; }, n = S.low ? 3 : o.n || 6, P = [], W = [];
  for (let i = 0; i <= n; i++) { const t = i / n; P.push([p[0] * (1 - .12 * Math.sin(t * 3)), p[1] - len * t, p[2] * (1 - .12 * Math.sin(t * 3))]); W.push(i === n ? 0 : w * (o.wide ? o.wide(t) : 1 - .6 * t)); }
  S.blade(P, W, side, { col: o.col, mat: o.mat, bone: (t, q) => at(q[1]) });
}
const threads = (X, S, n, r0, y0, l0, l1, w, tag = 0) => { const m = S.k(n, Math.ceil(n * .45)), C = X.C, pale = l3(C.belly, C.mark, .5); for (let i = 0; i < m; i++) { const a = (i + X.h(i, tag) * .5) / m * TAU, r = r0 * lerp(.94, 1, X.h(i, tag + 1)), ph = X.h(i, tag + 2); hangs(X, S, [Math.sin(a) * r, y0, Math.cos(a) * r], lerp(l0, l1, X.h(i, tag + 3)), w * (S.low ? 2.4 : 1.15), [Math.cos(a), 0, -Math.sin(a)], { col: (t) => l3(pale, C.glow, t * .7), mat: (t) => ({ thin: .35, flut: t * .7, sway: t * .06, along: ph + t * .3, glow: (X.spec.glows ? .5 : .12) * t * t + (t > .95 ? .8 : 0) }) }); } };
const HANG = {
  medusa(X) {
    const { C, R } = X, tall = lerp(.55, 1.15, X.r[0]), lobes = 6 + Math.floor(X.r[1] * 7), core = X.r[2], n = 16;
    X.lights.push({ p: [0, R * tall * .25, 0], bone: X.body, size: R * 2.6, power: .3 });
    X.parts.push((S) => {
      const k = S.k(n, 8), prof = [[.05, .5], [.6, .36], [.88, .06], [.97, -.16], [1.02, -.05], [.98, .2], [.8, .5], [.46, .76], [.0, .86]].map(([r, y]) => [r * R, y * R * tall]);
      S.turn(prof, { sides: k, warp: (a, r, y, u) => { const f = sm(.1, .4, u) * sm(.85, .45, u); return [r * (1 + .05 * f * Math.cos(a * lobes)), y - R * .06 * f * Math.cos(a * lobes)]; }, bone: (u, a, p) => [X.body, X.rim, sm(R * tall * .6, -R * .1, p[1])], col: (u, a) => (u < .38 ? l3(C.glow, C.deep, .55) : l3(l3(C.mark, C.body, sm(.38, .6, u)), C.dark, sm(.75, 1, u) * .5)), mat: (u) => (u < .38 ? { thin: .3, glow: .1, ao: .6 } : { thin: lerp(.92, .7, sm(.7, 1, u)), gloss: .5, pat: .7, along: u, glow: .1 * sm(.55, .38, u) + .05 }) });
      const m = 3 + Math.floor(core * 4); for (let i = 0; i < m; i++) { const a = i / m * TAU, r = R * .2; S.bead([Math.sin(a) * r, R * tall * (.22 + .1 * (i % 2)), Math.cos(a) * r], [R * .15, R * .24, R * .15], { col: l3(C.glow, C.mark, .25), mat: { glow: .9 }, bone: X.body }, S.k(7, 4), S.k(5, 3)); }
      for (let i = 0; i < S.k(4, 2); i++) { const a = i / 4 * TAU + .4, r = R * .2; hangs(X, S, [Math.sin(a) * r, R * .12, Math.cos(a) * r], X.drop * lerp(.55, .85, X.h(i, 9)), R * .17, [Math.cos(a), 0, -Math.sin(a)], { n: 9, wide: (t) => (1 - t) * (1 + .35 * Math.sin(t * 30 + i)), col: (t) => l3(C.mark, C.belly, t), mat: (t) => ({ thin: .5, flut: .15 + t * .7, along: t + i * .3, glow: .05 }) }); }
      threads(X, S, 18, R * .96, -R * .1, X.drop * .35, X.drop * .98, R * .022);
    });
  },
  lantern(X) {
    const { C, R } = X, tall = lerp(.95, 1.7, X.r[0]), ribs = 8 + Math.floor(X.r[1] * 5), H = R * tall;
    X.lights.push({ p: [0, 0, 0], bone: X.body, size: R * 2.8, power: .35 });
    X.parts.push((S) => {
      const k = S.low ? ribs : ribs * 2; S.turn([[.16, -1], [.5, -.86], [.86, -.45], [1, 0], [.9, .45], [.58, .82], [.24, .98], [.1, 1.12], [0, 1.14]].map(([r, y]) => [r * R * .84, y * H]), { sides: k, warp: (a, r, y, u) => [r * (S.low ? 1 : 1 + .07 * Math.cos(a * ribs) * swell(u)), y], bone: (u) => [X.body, X.rim, swell(u) * .8], col: (u, a) => l3(l3(C.lamp, C.mark, .15 + .4 * u), C.deep, Math.max(sm(.74, .86, u), sm(.12, .0, u), S.low ? 0 : .5 + .5 * Math.cos(a * ribs) > .9 ? .75 : 0)), mat: (u, a) => ({ glow: (u < .8 && u > .06 ? 1 : 0) * (.35 + .75 * swell(u * 1.1)) * (!S.low && .5 + .5 * Math.cos(a * ribs) > .9 ? .1 : 1), thin: .45, gloss: .2 }) });
      threads(X, S, 9, R * .16, -H * .96, X.drop * .4, X.drop * .8, R * .03, 20); const f = 3 + Math.floor(X.r[2] * 3); for (let i = 0; i < f; i++) { const a = i / f * TAU, d = [Math.sin(a), .55, Math.cos(a)]; quill(S, [d[0] * R * .2, H * .98, d[2] * R * .2], d, [d[2], 0, -d[0]], R * lerp(.8, 1.4, X.r[3]), R * .13, { col: (u) => l3(C.deep, C.mark, u), mat: (u) => ({ thin: .4, flut: u * .3 }), bone: X.body, droop: .45 }); }
    });
  },
  ring(X) {
    const { C, R } = X, flat = X.r[0] < .4, th = lerp(.07, .15, X.r[1]), glass = X.chord[GLASS] > .25, P = Array.from({ length: 33 }, (_, i) => { const a = i / 32 * TAU; return flat ? [Math.sin(a) * R * 1.15, 0, Math.cos(a) * R * 1.15] : [Math.sin(a) * R * 1.1, Math.cos(a) * R * 1.1, 0]; });
    X.lights.push({ p: [0, 0, 0], bone: X.rim, size: R * 1.5, power: .5 });
    X.parts.push((S) => {
      const Q = S.low ? P.filter((_, i) => i % 2 === 0) : P, i0 = S.idx.length; S.loft(Q.map((p, i) => { const k = 1 + .28 * Math.cos(i / (Q.length - 1) * TAU * 3); return [...p, R * th * k, R * th * .8 * k, R * th * .8 * k, i]; }), { sides: S.low ? 4 : glass ? 5 : 7, side: flat ? [0, 1, 0] : [0, 0, 1], cap0: null, cap1: null, col: (u, a, c, ca) => l3(l3(C.body, C.bone, .4), C.glow, ca < -.4 ? .7 : .05), mat: (u, a, c, ca) => ({ gloss: .5, glow: ca < -.4 ? .7 : 0, pat: .6, along: u, ao: .8 }), bone: X.body }); if (glass) S.facet(i0);
      S.bead([0, 0, 0], [R * .2, R * .26, R * .2], { col: l3(C.glow, C.mark, .2), mat: { glow: 1.2, gloss: .6 }, bone: X.rim }, S.k(8, 5), S.k(6, 3));
      const m = S.k(26, 10); for (let i = 0; i < m; i++) { const t = (i + .5) / m, a = flat ? t * TAU : lerp(.62, 1.38, t) * Math.PI, p = flat ? [Math.sin(a) * R * 1.15, -R * th * .5, Math.cos(a) * R * 1.15] : [Math.sin(a) * R * 1.1, Math.cos(a) * R * 1.1, 0], l = X.drop * lerp(.3, .85, X.h(i, 5)) * (flat ? 1 : .55 + .45 * swell(t)); hangs(X, S, p, l, R * .026, flat ? [Math.cos(a), 0, -Math.sin(a)] : [1, 0, 0], { col: (u) => l3(C.belly, C.glow, u), mat: (u) => ({ thin: .3, flut: u * .55, along: X.h(i, 6) + u * .3, glow: u > .95 ? 1 : .1 + .2 * u * X.spec.glows }) }); }
    });
  },
  chain(X) {
    const { C, R } = X, n = 5 + Math.floor(X.r[0] * 3), H = X.spec.size, step = H * .92 / n, pods = []; let p = X.body; X.hang = [];
    for (let i = 0; i < n; i++) { const y = -i * step; if (i) { p = X.rig.add(p, [0, y + step * .5, 0], [0, -1, 0], [0, 0, 1]); X.hang.push(p); } pods.push([y, R * .62 * Math.pow(1 - i / n * .75, .8), i ? p : X.body]); } X.drop = H;
    pods.forEach(([y, r, b], i) => { if (i % 2 === 0) X.lights.push({ p: [0, y, 0], bone: b, size: r * 2.6, power: .3 }); });
    X.parts.push((S) => pods.forEach(([y, r, b], i) => {
      S.turn([[.05, -.1], [.7, -.42], [1.12, -.5], [1.02, -.1], [.8, .42], [.36, .78], [.1, 1.25]].map(([a, h]) => [a * r, y + h * r]), { sides: S.k(10, 5), bone: b, col: (u) => (u < .3 ? l3(C.glow, C.deep, .4) : l3(l3(C.mark, C.body, u), C.dark, .5 * u)), mat: (u) => ({ thin: u < .3 ? 0 : .72, gloss: .4, glow: u < .3 ? .5 : .06, along: i / n, pat: .5, flut: u > .2 && u < .45 ? .25 : 0 }) });
      S.bead([0, y - r * .05, 0], r * .34, { col: C.glow, mat: { glow: 1.1 }, bone: b }, S.k(6, 4), 3); const m = S.low ? 2 : 4; for (let j = 0; j < m; j++) { const a = j / m * TAU + i, l = r * lerp(1.4, 3, X.h(i * 9 + j, 3)); quill(S, [Math.sin(a) * r, y - r * .45, Math.cos(a) * r], [Math.sin(a) * .5, -1, Math.cos(a) * .5], [Math.cos(a), 0, -Math.sin(a)], l, r * .1, { col: (u) => l3(C.mark, C.belly, u), mat: (u) => ({ thin: .45, flut: u * .6, along: u }), bone: b, droop: -.1 }); }
    }));
  },
  seed(X) {
    const { C, R } = X, n = 16 + Math.floor(X.r[0] * 9), open = lerp(.5, 1.15, X.r[1]), L = R * 1.55, y0 = R * .1, stem = X.spec.size * lerp(.35, .6, X.r[2]);
    X.lights.push({ p: [0, y0 - stem, 0], bone: X.hang[1], size: R * 1.1, power: .5 });
    X.parts.push((S) => {
      const m = S.k(n, 9); for (let i = 0; i < m; i++) { const a = i / m * TAU, o = open * lerp(.85, 1.15, X.h(i, 2)), d = [Math.sin(a) * Math.sin(o), Math.cos(o), Math.cos(a) * Math.sin(o)], tip = mad([0, y0, 0], d, L), sd = [Math.cos(a), 0, -Math.sin(a)]; S.blade([[0, y0, 0], mad([0, y0, 0], d, L * .5), tip], [R * .02, R * .014, R * .008], sd, { col: C.dark, mat: { flut: .05 }, bone: (u) => [X.body, X.rim, u] }); const f = S.low ? 2 : 5; for (let j = 0; j < f; j++) { const t = f > 1 ? j / (f - 1) * 2 - 1 : 0, dd = norm([d[0] * .5 + sd[0] * t * 1.1, d[1] + .55, d[2] * .5 + sd[2] * t * 1.1]); S.blade([tip, mad(tip, dd, R * lerp(.42, .6, X.h(i * 7 + j, 4)))], [R * .03, 0], sd, { col: (u) => l3(C.belly, C.mark, u * .7), mat: (u) => ({ thin: .5, sway: u * .05, flut: u * .3, glow: X.spec.glows * u * .5 }), bone: X.rim }); } }
      const st = Array.from({ length: 6 }, (_, i) => [0, y0 - stem * i / 5, 0]), at = (u) => (u < .15 ? X.body : u < .55 ? X.hang[0] : X.hang[1]); S.loft(st.map((p, i) => [...p, R * lerp(.035, .07, i / 5), R * lerp(.035, .07, i / 5), R * lerp(.035, .07, i / 5), i]), { sides: 4, side: [1, 0, 0], col: (u) => l3(C.dark, C.body, u), mat: {}, bone: (c, u) => at(u) });
      S.bead([0, y0 - stem - R * .18, 0], [R * .2, R * .3, R * .2], { col: (u) => l3(C.glow, C.body, sm(.3, .9, u)), mat: (u) => ({ glow: .9 * (1 - sm(.3, .8, u)), gloss: .3, ao: .8 }), bone: X.hang[1] }, S.k(8, 5), S.k(6, 4)); for (let i = 0; i < S.k(5, 3); i++) { const a = i / 5 * TAU; quill(S, [0, y0 - stem - R * .4, 0], [Math.sin(a) * .3, -1, Math.cos(a) * .3], [Math.cos(a), 0, -Math.sin(a)], R * lerp(.8, 1.5, X.h(i, 8)), R * .04, { col: C.mark, mat: (u) => ({ flut: u * .6, thin: .4 }), bone: X.hang[1], droop: 0 }); }
    });
  },
  kite(X) {
    const { C, R } = X, W = X.spec.size * lerp(.42, .6, X.r[0]), D = W * lerp(.7, 1.15, X.r[1]), cup = lerp(.12, .4, X.r[2]), notch = lerp(0, .35, X.r[3]); X.R = W * .6;
    X.lights.push({ p: [0, W * .02, D * .3], bone: X.body, size: W * .4, power: .25 });
    X.parts.push((S) => {
      const n = S.k(15, 7), m = S.k(6, 3), rows = []; for (let r = 0; r < m; r++) { const v = r / (m - 1), row = []; for (let c = 0; c < n; c++) { const u = c / (n - 1) * 2 - 1, au = Math.abs(u), front = D * (.5 - .55 * Math.pow(au, 1.7)), back = -D * (.42 - notch * swell(1 - au) - .2 * au), scal = c % 2 ? .06 : 0; row.push([u * W, W * cup * (.55 * au * au * au - .18 + .2 * swell(v) * (1 - au)), lerp(front, back + scal * D * v, v)]); } rows.push(row); }
      S.sheet(rows, { col: (u, v, p, r, c) => l3(l3(C.body, C.mark, sm(.35, 1, Math.max(v, Math.abs(u * 2 - 1)))), C.dark, c % 2 === 0 ? .4 : 0), mat: (u, v) => ({ thin: .5, flut: .1 + .5 * v * Math.abs(u * 2 - 1), along: u, pat: .7, glow: X.spec.glows * .25 * v }), bone: (u) => [X.body, X.rim, Math.abs(u * 2 - 1)] });
      const spine = rings([[0, -W * cup * .1, -D * .5, .012, .012, .012], [0, -W * cup * .1, -D * .1, .05, .05, .06], [0, -W * cup * .1, D * .3, .075, .06, .07], [0, -W * cup * .12, D * .58, .035, .03, .035]].map((p) => p.map((v, i) => (i > 2 ? v * W : v))), S.low ? 1 : 3); S.loft(spine, { sides: S.k(7, 4), col: (u) => l3(C.dark, C.body, u), mat: { gloss: .3 }, bone: X.body });
      for (const s of [-1, 1]) S.bead([s * W * .05, -W * cup * .1, D * .46], W * .018, { col: C.eye, mat: { gloss: .9 }, bone: X.body }, 5, 3);
      const k = 3 + Math.floor(X.r[4] * 3); for (let i = 0; i < k; i++) { const t = i / (k - 1) * 2 - 1, z = -D * .4; hangs(X, S, [t * W * .35, -W * .05, z], X.drop * lerp(.7, 1, X.h(i, 3)), W * .03, [1, 0, 0], { n: 7, wide: (t) => (1 - t) * .7 + .5 * swell(t * 1.1), col: (u) => l3(C.mark, C.belly, u), mat: (u) => ({ thin: .45, flut: u * .8, along: u + i * .2, glow: X.spec.glows * u * .5 }) }); }
    });
  },
};

// ================================================================ what flies
const WINGS = ['broad', 'long', 'quills', 'pairs', 'scallop'], FLIES = [[2, 2, .5, 0, 1], [4, 1.5, 0, .2, 1], [1, .5, 2, .4, 3], [2, 3, 1, 1, .5], [.6, 3, 5, 0, .4], [.8, 2, .4, 2, .8], [.8, .2, .6, 4, 2], [.4, .6, .4, 4, 1.6]];
export function flyerPlan(spec, world) {
  const [X, q] = start(spec, world, 'fly'), { C, rig, ax } = X, W = X.W = spec.size, form = X.form = ((f) => spec.body?.form || f)(WINGS[q.weighted(likes(spec.chord, FLIES))]), L = W * q.range(.42, .72) * (form === 'pairs' ? 1.35 : 1), r = W * lerp(.028, .05, mean(spec.chord, [1, .6, .8, .1, .1, .3, .8, .2])), nk = { broad: .02, long: q.range(.1, .3), quills: q.range(.3, .62), pairs: 0, scallop: q.range(.05, .25) }[form], tl = { broad: q.range(.6, 1.3), long: q.range(.1, .3), quills: q.range(.2, .5), pairs: q.range(.6, 1.1), scallop: q.range(.05, .3) }[form], bill = { broad: 0, long: q.range(.6, 1.1), quills: q.range(.5, 1.3), pairs: 0, scallop: q.range(.4, .8) }[form], fat = { broad: 1.5, long: 1.15, quills: 1, pairs: .72, scallop: .9 }[form], low = form === 'broad' ? .5 : 1; X.kind = 'fly'; X.BR = r;
  for (const [z, y, k] of [[-.5 - tl, .02, .1], [-.42, .0, form === 'pairs' ? .5 : .34], [-.14, 0, .85 * fat], [.12, .0, fat], [.32, .0, .78 * fat], [.42 + nk * .5, .03 + nk * .12, form === 'broad' ? .8 : form === 'pairs' ? .7 : .36], [.5 + nk, .05 + nk * .1, form === 'broad' ? .5 : form === 'pairs' ? .85 : .5], [.6 + nk, .03 + nk * .08, form === 'pairs' ? .6 : bill ? .32 : .2], [.62 + nk + .26 * bill, -.012 * bill, .05]]) ax.add(0, y * L, z * L, r * k, r * k * low, r * k * low);
  const b = rig.add(-1, [0, 0, 0], [0, 0, 1]), h = rig.add(b, [0, 0, .32 * L], [0, .1, 1]), t = rig.add(b, [0, 0, -.42 * L], [0, 0, -1]); X.torso = [b]; X.head = h; X.neck = []; X.tail = [t]; ax.hold(t, 0, 1.4); ax.hold(b, 1.4, 4.4); ax.hold(h, 4.4, 8); ax.seal(); X.wings = [];
  for (const s of [-1, 1]) { const i = rig.add(b, [s * r * .6, r * .3, 0], [s, 0, 0]), o = rig.add(i, [s * W * .24, r * .3, 0], [s, 0, 0]); X.wings.push([i, o]); }
  const wb = (x) => { const a = Math.abs(x) / (W * .5), w = X.wings[x < 0 ? 0 : 1]; return a < .08 ? [b, w[0], a / .08] : a < .36 ? w[0] : a > .6 ? w[1] : [w[0], w[1], (a - .36) / .24]; }, half = W * .5, sweep = q.range(-.1, .5), ch = L * { broad: .62, long: .24, scallop: .5, quills: .3, pairs: .1 }[form] * q.range(.85, 1.15), np = 2 + Math.floor(X.r[0] * 3), nq = 7 + Math.floor(X.r[1] * 3), eyes = q.chance(.8), tailForm = form === 'broad' ? 0 : q.int(0, 2), crest = q.int(0, 2);
  X.parts.push((S) => {
    const full = !S.low; S.loft(rings(ax.c, full ? 1.6 : 1), { sides: S.k(7, 4), col: (u, a, c, ca) => l3(l3(C.belly, C.body, sm(-.5, .3, ca)), l3(C.dark, C.bone, u > .8 ? .4 : 0), sm(5.2, 6.2, c[6]) * .7), mat: (u, a, c, ca) => ({ ao: .6 + .4 * sm(-1, .2, ca), gloss: .25, pat: u < .7 ? .6 : 0, along: u }), bone: (c) => ax.bone(c[6]) });
    if ((eyes || form === 'pairs') && full) for (const s of [-1, 1]) S.bead(ax.surf(6.1, s * 1.2, form === 'pairs' ? .8 : .92).p, r * (form === 'pairs' ? .42 : .1), { col: C.eye, mat: { gloss: .9 }, bone: h }, 5, 3);
    if (crest && bill) { const o = ax.at(6).slice(0, 3), n = crest === 1 ? 1 : S.k(4, 2); for (let i = 0; i < n; i++) quill(S, o, [0, crest === 1 ? .5 : .75 - i * .22, -1], crest === 1 ? [0, 1, .3] : [1, 0, 0], L * lerp(.2, .42, X.r[6]), r * (crest === 1 ? .3 : .1), { col: (u) => l3(C.body, C.mark, u), mat: (u) => ({ thin: .3, flut: u * .1 }), bone: h, droop: crest === 1 ? 0 : .3 }); }
    const mt = (u, v) => ({ thin: .3 + .2 * u, flut: v * u * .22, pat: .6, along: u, ao: .75 + .25 * u, glow: X.spec.glows * .4 * sm(.75, 1, u) });
    for (const s of [-1, 1]) {
      if (form === 'pairs') { for (let k = 0; k < np; k++) { const z0 = L * (.24 - k * .2), le = half * (1 - .13 * k), c0 = ch * (1.1 - .1 * k), n = S.k(5, 3), rows = [[], []]; for (let i = 0; i < n; i++) { const u = i / (n - 1), w = c0 * Math.pow(swell(.08 + u * .8), .6), z = z0 - u * u * L * (.05 + .22 * k); rows[0].push([s * le * u, r * .5, z + w * .5]); rows[1].push([s * le * u, r * .5, z - w * .7]); } S.sheet(s > 0 ? rows : rows.map((q) => q.slice().reverse()), { col: (u, v) => l3(C.mark, C.belly, v * .6), mat: (u, v) => ({ thin: .68, gloss: .7, pat: .4, along: u, glow: X.spec.glows * .3 }), bone: (u, v, p) => wb(p[0]) }); } continue; }
      if (form === 'quills') { const n = S.k(nq, 4); for (let i = 0; i < n; i++) { const u = (i + .6) / n, x = half * .82 * Math.pow(u, .9), an = lerp(.15, 1.25, Math.pow(u, 1.6)), le = lerp(.62, 1, swell(u * .8 + .1)) * half * .5, o = [s * x * .82, r * .5, L * (.16 - sweep * u * .4)]; quill(S, o, [s * Math.sin(an), .02, -Math.cos(an)], [s * Math.cos(an), 0, Math.sin(an)], le, half * .062 * (full ? 1 : 1.6), { col: (v) => (v > .7 ? C.deep : l3(C.body, C.mark, v)), mat: (v) => ({ thin: .3, ao: .7 + .3 * v, flut: v * .1 }), bone: wb(s * x), droop: 0 }); } }
      const n = S.k(8, 4), m = full && form !== 'quills' ? 3 : 2, rows = Array.from({ length: m }, () => []); const tipK = form === 'broad' ? 1.25 : form === 'long' ? .55 : .8;
      for (let i = 0; i < n; i++) { const u = i / (n - 1), c = ch * Math.pow(1 - u, tipK) + ch * .04, z = L * .2 - sweep * L * u * u - (form === 'broad' ? u * L * .12 : 0), sc = form === 'scallop' ? (i % 2 ? .72 : 1.12) : 1; for (let j = 0; j < m; j++) { const v = j / (m - 1); rows[j].push([s * half * (form === 'quills' ? .82 : 1) * u, r * .5 + swell(v * .8) * r * .25 * (1 - u), z - c * v * (v > .9 ? sc : 1)]); } }
      S.sheet(s > 0 ? rows : rows.map((q) => q.slice().reverse()), { col: (u, v, p, a, c) => { const x = Math.abs(p[0]) / half; return l3(l3(C.body, C.mark, sm(.3, 1, Math.max(x, v * .7))), C.dark, form === 'scallop' && c % 2 === 0 ? .5 : v < .1 ? .35 : 0); }, mat: (u, v, p) => mt(Math.abs(p[0]) / half, v), bone: (u, v, p) => wb(p[0]) });
    }
    const o = ax.at(.8), k = tailForm === 0 ? 2 : 5; for (let i = 0; i < k; i++) { const u = i / (k - 1) * 2 - 1, st = tailForm === 0; quill(S, [0, o[1], o[2]], [u * (st ? .16 : .5), 0, -1], [1, 0, u * .4], L * (st ? lerp(.8, 1.6, X.r[4]) : .45 - .1 * Math.abs(u)), st ? r * .22 : L * .05, { col: (v) => l3(C.body, C.mark, v), mat: (v) => ({ thin: .4, flut: v * (st ? .8 : .15), along: v, glow: X.spec.glows * v * .6 }), bone: t, droop: 0 }); }
  });
  for (const p of X.gear) GEAR[p]?.(X); rig.finish(); X.height = W * .3; X.length = L; X.radius = W * .5; X.hip = W * .2; return X;
}

// ================================================================ what swims
const SWIMS = ['spindle', 'disc', 'eel', 'ray', 'plated', 'veiled', 'angler'], FINS = [[.6, .4, .3, .5, 5, 0, .3], [3, 1.4, 1.4, 1.4, .1, 2, .2], [1.4, 3, .3, .2, .6, 1.4, 1], [.6, .6, 1.4, 1.4, 0, 4, 1.8], [3.4, .4, 1, 2.4, 0, 1, 0], [2, 3, .4, .5, 1, .8, .4], [.6, 1, 1.6, .6, 2, .4, 2], [1.6, .6, 2.4, .6, .6, .2, 2]];
// [z, y, half width, up, down] from tail to nose, in lengths
const HULL = {
  spindle: [[-.5, 0, .012, .03, .03], [-.36, 0, .02, .035, .035], [-.12, 0, .06, .085, .09], [.14, 0, .085, .115, .12], [.34, -.005, .07, .085, .085], [.5, -.015, .015, .02, .018]],
  disc: [[-.5, 0, .012, .04, .04], [-.36, 0, .02, .055, .055], [-.14, 0, .042, .24, .24], [.1, 0, .055, .3, .28], [.32, -.01, .045, .17, .17], [.5, -.03, .012, .025, .025]],
  eel: [[-.5, 0, .006, .012, .012], [-.3, 0, .016, .026, .026], [-.05, 0, .026, .036, .036], [.2, 0, .032, .04, .04], [.38, 0, .034, .04, .042], [.5, 0, .012, .014, .014]],
  ray: [[-.5, 0, .006, .006, .006], [-.2, 0, .015, .014, .012], [-.02, 0, .08, .04, .025], [.2, 0, .11, .055, .035], [.36, 0, .08, .042, .03], [.48, 0, .03, .02, .016]],
  plated: [[-.5, 0, .02, .035, .035], [-.34, 0, .04, .06, .05], [-.1, 0, .1, .14, .09], [.14, 0, .13, .17, .1], [.36, 0, .11, .13, .09], [.5, -.02, .05, .05, .05]],
  veiled: [[-.4, 0, .012, .035, .035], [-.26, 0, .024, .05, .05], [-.04, 0, .06, .1, .11], [.18, 0, .072, .11, .12], [.36, 0, .056, .075, .08], [.5, -.01, .014, .018, .018]],
  angler: [[-.5, 0, .014, .03, .03], [-.36, 0, .03, .045, .045], [-.12, 0, .1, .14, .13], [.14, 0, .15, .2, .17], [.34, 0, .13, .16, .16], [.46, -.02, .07, .07, .08]],
  serpent: [[-.5, 0, .003, .006, .006], [-.36, 0, .010, .016, .015], [-.18, 0, .020, .028, .026], [0, 0, .028, .034, .034], [.18, 0, .032, .036, .038], [.33, .004, .026, .028, .03], [.43, .008, .024, .02, .024], [.5, 0, .010, .008, .010]],
  skate: [[-.5, .0, .003, .004, .004], [-.3, 0, .009, .010, .010], [-.1, 0, .03, .022, .018], [.08, 0, .085, .042, .034], [.24, 0, .105, .05, .042], [.36, 0, .085, .04, .036], [.45, 0, .05, .026, .024], [.5, 0, .02, .012, .012]],
  whale: [[-.5, .01, .008, .014, .012], [-.38, .005, .016, .022, .02], [-.2, 0, .036, .046, .042], [-.02, 0, .062, .07, .07], [.16, 0, .076, .08, .086], [.32, 0, .07, .07, .08], [.44, -.005, .046, .042, .05], [.5, -.012, .018, .014, .018]],
};
export function fishPlan(spec, world) {
  const lev = spec.role === 'leviathan', [X, q] = start(spec, world, 'swim'), { C, ax, rig } = X, L = X.L = spec.size, form = X.form = lev ? ['whale', 'serpent', 'skate'][q.weighted([spec.chord[0] * 2 + spec.chord[6] * 2 + .4, spec.chord[1] + spec.chord[7] * 2 + spec.chord[5] + .3, spec.chord[4] * 2 + spec.chord[3] * 2 + .3])] : SWIMS[q.weighted(likes(spec.chord, FINS))], H = HULL[form], fat = q.range(.85, 1.2), deep = q.range(.85, 1.2); X.kind = lev ? 'leviathan' : 'fish';
  for (const [z, y, w, u, d] of H) ax.add(0, y * L, z * L, w * L * fat, u * L * deep, d * L * deep); const last = H.length - 1; X.BR = Math.max(...H.map((h) => h[2])) * L * fat; X.torso = []; X.tail = [];
  if (lev) { const m = 4, b = rig.add(-1, ax.at(m), [0, 0, 1]); X.torso.push(b); ax.hold(b, m - .5, m + 1); const nk = rig.add(b, ax.at(m + 1), [0, 0, 1]); X.neck = [nk]; ax.hold(nk, m + 1, m + 2); X.head = rig.add(nk, ax.at(m + 2), [0, 0, 1]); ax.hold(X.head, m + 2, last); let p = b; for (let i = 0; i < 5; i++) { p = rig.add(p, ax.at(m - .5 - i * .7), [0, 0, -1]); ax.hold(p, m - .5 - i * .7, m - 1.2 - i * .7); X.tail.push(p); } } else { const b = rig.add(-1, [0, 0, 0], [0, 0, 1]); X.torso.push(b); ax.hold(b, 0, last); }
  ax.seal(); const at = (s) => ax.bone(s), mid = last * .6, lengthy = form === 'eel', veil = form === 'veiled', dorsal = q.range(.5, 1.3) * (veil ? 2 : 1), tail = q.range(.7, 1.25) * (veil ? 2.1 : 1), forks = q.chance(.5), pect = q.range(.7, 1.3), stripe = !lev && q.chance(.5), serp = form === 'serpent', skate = form === 'skate', old = lev && q.chance(.55); if (lev) X.mark.k *= .45; X.grows = old ? ['garden'] : [];
  if (form === 'angler') X.lights.push({ p: [0, L * .3, L * .62], bone: 0, size: L * .3, power: .5 });
  if (lev) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) X.lights.push({ p: ax.surf(last - 1.6 - i * .9, s * 1.4, 1).p, bone: ax.near(last - 1.6 - i * .9), size: L * .035, power: .35 });
  X.parts.push((S) => {
    const full = !S.low, i0 = S.idx.length, top = l3(C.dark, C.body, .4);
    S.loft(rings(ax.c, full ? (lev ? 3 : 2) : 1), { sides: full ? (lev ? 14 : 8) : 5, e: form === 'plated' ? 3 : 2, col: (u, a, c, ca) => { let k = l3(C.belly, top, sm(-.45, .5, ca)); if (stripe && Math.abs(ca) < .3) k = l3(k, C.mark, .7); return k; }, mat: (u, a, c, ca) => ({ gloss: .5, pat: .8 * sm(-.7, .2, ca), along: u, ao: .7 + .3 * sm(-1, .3, ca), glow: X.spec.glows && Math.abs(ca) < .2 ? .35 * X.spec.glows : 0 }), bone: (c) => at(c[6]) }); if (form === 'plated') S.facet(i0);
    const finC = (u, v) => l3(l3(C.body, C.mark, sm(.1, .9, v)), C.dark, .15), finM = (u, v) => ({ thin: .3 + .3 * v, flut: v * (veil ? .8 : .25), along: u, pat: .3, glow: X.spec.glows * .35 * v });
    const strip = (s0, s1, a, h, prof, lean, n) => { const m = S.k(n, 4), rows = [[], [], []]; for (let i = 0; i < m; i++) { const u = i / (m - 1), o = ax.surf(lerp(s0, s1, u), a, .9), k = h * prof(u) * (i % 2 ? .9 : 1); for (let r = 0; r < 3; r++) { const v = r / 2; rows[r].push([o.p[0] + o.n[0] * k * v, o.p[1] + o.n[1] * k * v, o.p[2] - k * v * v * lean]); } } S.sheet(full ? rows : [rows[0], rows[2]], { col: finC, mat: finM, bone: (u) => at(lerp(s0, s1, u)) }); };
    if (form !== 'ray') { const h = L * (lengthy ? .05 : form === 'disc' ? .2 : lev ? .055 : .12) * dorsal; strip(lengthy ? .4 : lev ? (serp ? .8 : 1.4) : 1.4, lengthy ? last - 1 : last - (serp ? 1.2 : lev ? 3.4 : 1.4), 0, h * (serp ? 1.25 : skate ? .5 : 1), (u) => Math.pow(swell(.08 + u * .84), .7) * (1.2 - .5 * u), .7, lev ? 15 : 9); strip(lengthy ? .4 : 1, lengthy ? last - 1.6 : lev ? 2.8 : 2.4, Math.PI, h * .8, (u) => Math.pow(swell(.08 + u * .84), .7), .8, 7); }
    // tail fin: a fan of rays, upright for fish, level for the great ones
    if (form !== 'ray' && !lengthy) { const o = ax.at(0), T = L * (lev ? .13 : .16) * tail, n = S.k(7, 5), rows = [[], [], []]; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, k = forks ? .5 + .6 * Math.abs(t) : 1 - .15 * t * t, a = t * (lev ? 1.25 : .85); for (let r = 0; r < 3; r++) { const v = r / 2, x = Math.sin(a) * T * k * v, z = -Math.cos(a) * T * k * v * (lev ? .7 : 1); rows[r].push(lev ? [x, o[1], o[2] + z + T * .06] : [0, o[1] + x, o[2] + z + T * .06]); } } S.sheet(full ? rows : [rows[0], rows[2]], { col: finC, mat: finM, bone: at(0) }); }
    if (form === 'ray') { const W = L * .42 * pect, n = S.k(9, 5); for (const s of [-1, 1]) { const rows = [[], [], []]; for (let i = 0; i < n; i++) { const u = i / (n - 1), z0 = L * lerp(.4, -.06, u), w = W * Math.pow(swell(.1 + u * .75), .8); for (let r = 0; r < 3; r++) { const v = r / 2; rows[r].push([s * (L * .05 + w * v), L * .01 * (1 - v), z0 - w * v * .35 * u]); } } S.sheet(rows, { col: (u, v) => l3(top, C.mark, v * .7), mat: (u, v) => ({ thin: .35 * v, flut: v * .5, along: u, pat: .8, gloss: .4 }), bone: 0 }); } }
    else if (serp) { const m = S.k(9, 5); for (const s of [-1, 1]) for (let k = 0; k < m; k++) { const t = lerp(last - 1.4, 1.5, k / (m - 1)), o = ax.surf(t, s * 1.85, .92), F = L * .085 * lerp(1.15, .5, k / (m - 1)) * pect; quill(S, o.p, [s, -.3, -.55], [-s * .3, .1, 1], F, F * .24, { col: (u) => finC(u, u), mat: (u) => ({ thin: .3, flut: u * .5, along: k / m, gloss: .3, glow: u > .85 ? .8 : 0 }), bone: at(t), droop: .2 }); } }
    else if (skate) { const n = S.k(15, 6), R = S.low ? 3 : 5; for (const s of [-1, 1]) { const rows = Array.from({ length: R }, () => []); for (let i = 0; i < n; i++) { const u = i / (n - 1), t = lerp(last - .8, 1.5, u), o = ax.surf(t, s * 1.57, .85), w = L * .34 * pect * Math.pow(swell(.06 + u * .8), 1.15); for (let r = 0; r < R; r++) { const v = r / (R - 1); rows[r].push([o.p[0] + s * w * v, o.p[1] + w * (.10 * swell(v) - .14 * v * v), o.p[2] - w * v * v * .55]); } } S.sheet(rows, { col: (u, v) => l3(top, C.mark, .55 * sm(.5, 1, v)), mat: (u, v) => ({ thin: .35 * v, flut: v * v * .8, along: u * .5, pat: .8, gloss: .5, glow: v > .95 ? .25 : 0 }), bone: (u) => at(lerp(last - .8, 1.5, u)) }); } }
    else for (const s of [-1, 1]) for (let k = 0; k < (lev ? 3 : 1); k++) { const o = ax.surf(last - (lev ? 1.7 + k * 1.15 : 1.7), s * (lev ? 2.0 : 1.9), .9), F = L * (lev ? .17 - k * .035 : veil ? .24 : .13) * pect; quill(S, o.p, [s * .85, lev ? -.32 : -.45, -.8], [0, s * .25, 1], F, F * (lev ? .2 : .28), { col: (u) => finC(u, u), mat: (u) => ({ thin: .3, flut: u * .3, gloss: .3 }), bone: at(last - (lev ? 1.7 + k * 1.15 : 1.7)), droop: .1 }); }
    if (full) for (const s of [-1, 1]) S.bead(ax.surf(last - (lev ? 1.1 : .55), s * 1.15, .95).p, L * (lev ? .0065 : form === 'angler' ? .015 : .0125), { col: C.eye, mat: { gloss: .6, ao: .8 }, bone: at(last - .8) }, 6, 4);
    if (form === 'angler') { tube(S, [[0, L * .16, L * .28], [0, L * .32, L * .4], [0, L * .36, L * .54], [0, L * .31, L * .62]], (u) => L * lerp(.012, .005, u), { sides: 3, col: C.dark, mat: {}, bone: 0 }); S.bead([0, L * .29, L * .625], L * .032, { col: C.glow, mat: { glow: 2 }, bone: 0 }, 6, 4); }
    if (old) { const b = S.k(9, 4); for (let i = 0; i < b; i++) { const t = lerp(last - 1.8, 2.2, i / (b - 1)), o = ax.surf(t, (X.h(i, 50) - .5) * .9, .93), r = L * lerp(.012, .03, X.h(i, 51)); S.bead([o.p[0], o.p[1] - r * .1, o.p[2]], [r * 1.2, r * .5, r * 1.6], { col: (u) => l3(l3(C.moss, C.deep, .5), l3(C.moss, C.bone, .25), u), mat: (u) => ({ ao: .5 + .5 * u, gloss: .2 }), bone: ax.near(t) }, S.k(7, 5), 3); if (full) for (let j = 0; j < 4; j++) { const l = L * lerp(.02, .05, X.h(i * 5 + j, 52)); quill(S, o.p, [(X.h(i * 5 + j, 53) - .5) * .9, 1, -.5 - X.h(i * 5 + j, 54)], [1, 0, .2], l, l * .1, { col: (u) => l3(C.moss, C.moss2, u), mat: (u) => ({ flut: u * .4, thin: .3, ao: .5 + .5 * u }), bone: ax.near(t), droop: .4 }); } } }
    if (lev) { const n = 14; if (full) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t = last - 1.3 - i * .32; S.bead(ax.surf(t, s * (1.45 + .12 * Math.sin(i * 1.3)), 1).p, L * .0036 * lerp(.7, 1.3, X.h(i, 3)), { col: C.glow, mat: { glow: 2 }, bone: ax.near(t) }, 4, 2); } }
  });
  rig.finish(); X.height = Math.max(...H.map((h) => h[3] + h[4])) * L; X.length = L; X.radius = L * .4; X.hip = X.height; return X;
}
