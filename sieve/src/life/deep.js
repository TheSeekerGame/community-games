// What swims, and has neither a face nor the shape of a fish. Nose along +z, middle at the origin, L from end to end; the graphics card sends
// a wave through all of it (creature-mat.js fishMat), so there are no bones to speak of. Which one a kind is comes from its essence, as before.
//   dart     a splinter with long fins that lie back round it        leaf     two leaves grown through each other along one rib
//   ribbon   a flat band with a restless hem                        cloak    a piece of cloth that came alive, trailing threads
//   husks    a string of cups, each lit from within                 bell     a mouth of thin skin that goes first, and what it draws behind it
//   spines   a spark in the middle of its own rays
//   crest    not one of those: some meters long, few, slow, close under the surface, and what stands on its back is seen from the shore (spec.pod)
import { clamp, lerp, norm, mad, TAU } from '../core/math.js';
import { start } from './creature-float.js';
import { likes } from './creature-plan.js';
import { l3, sm } from './creature-parts.js';

const swell = (u) => Math.sin(Math.PI * clamp(u, 0, 1));
const FORMS = ['dart', 'leaf', 'ribbon', 'cloak', 'husks', 'bell', 'spines'], FINS = [[.6, .4, .3, .5, 5, 0, .3], [3, 1.4, 1.4, 1.4, .1, 2, .2], [1.4, 3, .3, .2, .6, 1.4, 1], [.6, .6, 1.4, 1.4, 0, 4, 1.8], [3.4, .4, 1, 2.4, 0, 1, 0], [2, 3, .4, .5, 1, .8, .4], [.6, 1, 1.6, .6, 2, .4, 2], [1.6, .6, 2.4, .6, .6, .2, 2]];
export function deepPlan(spec, world) {
  const [X, q] = start(spec, world, 'swim'), L = X.L = spec.size, form = X.form = spec.pod ? 'crest' : FORMS[q.weighted(likes(spec.chord, FINS))], b = X.rig.add(-1, [0, 0, 0], [0, 0, 1]); X.kind = 'fish'; X.torso = [b]; X.tail = []; X.grows = []; X.BR = L * .06; X.film = l3(X.C.mark, X.C.belly, .4); X.height = L * .3;
  SWIM[form](X, q); X.rig.finish(); X.length = L; X.radius = L * .4; X.hip = X.height; return X;
}
// a slender hull: [z, how thick] .. from the tail to the nose, in lengths
const hull = (X, S, P, o = {}) => { const L = X.L, C = X.C; if (S.low) P = P.filter((_, i) => i % 2 === 0 || i === P.length - 1); S.loft(P.map(([z, r, y = 1], i) => [0, 0, z * L, r * L, r * L * y, r * L * y, i]), { sides: S.k(o.sides || 7, 4), side: [1, 0, 0], cap0: o.cap0 ?? .4, cap1: o.cap1 ?? .5, col: o.col || ((u, a, c, ca) => l3(l3(C.belly, C.body, sm(-.5, .4, ca)), C.dark, .5 * sm(.6, 1, ca))), mat: o.mat || ((u, a, c, ca) => ({ gloss: .5, pat: .8, along: u, ao: .65 + .35 * sm(-1, .3, ca), glow: X.spec.glows * .4 * sm(-.5, -1, ca) })), bone: 0 }); };
const spark = (X, S, p, r, g = 1.3) => S.bead(p, r, { col: X.C.glow, mat: { glow: g, gloss: .4 }, bone: 0 }, S.k(6, 4), S.k(4, 3));
// something thin that streams back: its width at each point as a share of w
const stream = (X, S, P, w, side, o = {}) => S.blade(P, P.map((_, i) => (i === P.length - 1 ? 0 : w * (o.wide ? o.wide(i / (P.length - 1)) : .55 + .45 * swell(.2 + i / P.length)))), side, { col: (u) => l3(l3(X.C.body, X.film, sm(0, .5, u)), X.C.glow, .35 * sm(.6, 1, u)), mat: (u) => ({ thin: .3 + .25 * u, flut: u * (o.flut ?? .5), along: u, pat: .4, glow: X.spec.glows * .5 * u + (u > .97 ? .7 : 0) }), bone: 0 });
const film = (X, o = {}) => ({ col: (u, v, p, r, c) => l3(l3(l3(X.C.body, X.film, sm(0, .6, v)), X.C.glow, .25 * sm(.8, 1, v)), X.C.dark, c % 2 === 0 ? .32 * (1 - v * .6) : 0), mat: (u, v) => ({ thin: .3 + .28 * v, flut: v * (o.flut ?? .4), along: u, pat: .7, gloss: .35, glow: X.spec.glows * .45 * sm(.5, 1, v) }), bone: 0 });

const SWIM = {
  dart(X, q) {
    const L = X.L, n = 5 + Math.floor(X.r[0] * 3), out = lerp(.10, .24, X.r[1]), z0 = lerp(.1, .26, X.r[2]), long = lerp(.5, .85, X.r[3]), fat = lerp(.8, 1.3, X.r[4]);
    X.parts.push((S) => { hull(X, S, [[-.5, .004], [-.3, .013], [-.05, .032], [.18, .046], [.36, .034], [.5, .006]].map(([z, r]) => [z, r * fat])); if (!S.low) spark(X, S, [0, 0, L * .44], L * .018);
      const m = S.low ? 4 : n; for (let i = 0; i < m; i++) { const a = i / m * TAU + .3, d = [Math.sin(a), Math.cos(a)], P = [0, .3, .65, 1].map((t) => { const r = L * (.03 + out * Math.sin(Math.min(1, t * 1.35) * Math.PI * .62)); return [d[0] * r, d[1] * r, L * (z0 - long * t * (.6 + .4 * t))]; }); stream(X, S, S.low ? [P[0], P[1], P[3]] : P, L * .034, [d[1], -d[0], 0], { wide: (t) => .35 + swell(.1 + t * .8), flut: .35 }); } });
  },
  leaf(X, q) {
    const L = X.L, W = lerp(.16, .27, X.r[0]), H = W * lerp(.45, 1, X.r[1]), lobes = 1 + Math.floor(X.r[2] * 4), fore = lerp(.6, 1.3, X.r[3]); X.height = L * H * 2;
    X.parts.push((S) => { hull(X, S, [[-.5, .004], [-.2, .014], [.15, .022], [.5, .005]], { sides: 5 }); const n = S.k(13, 7);
      for (const [x, y, w] of [[1, 0, W], [-1, 0, W], [0, 1, H], [0, -1, H * .75]]) { const rows = [[], [], []]; for (let i = 0; i < n; i++) { const u = i / (n - 1), z = lerp(-.46, .46, u), k = L * w * Math.pow(swell(Math.pow(.02 + .96 * u, fore)), .8) * (1 + .16 * Math.cos(u * TAU * lobes)); for (let r = 0; r < 3; r++) { const v = r / 2; rows[r].push([x * k * v + y * k * .10 * v * v, y * k * v + (x ? k * .18 * v * v : 0), L * (z - .10 * v * v)]); } } S.sheet(S.low ? [rows[0], rows[2]] : rows, film(X)); } if (!S.low) for (const z of [.3, .1, -.1]) S.bead([0, L * .02, L * z], L * .009, { col: X.C.glow, mat: { glow: 1.2 }, bone: 0 }, 4, 2); });
  },
  ribbon(X, q) {
    const L = X.L, W = lerp(.045, .085, X.r[0]), waves = 3 + X.r[1] * 4, tall = X.r[2] < .4; X.height = L * W * 2;
    X.parts.push((S) => { hull(X, S, [[-.5, .003], [-.2, .009], [.2, .015], [.44, .012], [.5, .003]], { sides: 4, mat: (u, a, c, ca) => ({ gloss: .5, along: u, glow: (.15 + .5 * X.spec.glows) * sm(0, 1, ca) }) }); const n = S.k(25, 12); for (const s of [-1, 1]) { const rows = [[], [], []]; for (let i = 0; i < n; i++) { const u = i / (n - 1), z = lerp(-.49, .49, u), k = L * W * Math.pow(swell(.03 + .94 * u), .45) * (1 + .3 * Math.sin(u * TAU * waves + (s > 0 ? 0 : 2))), e = Math.sin(u * TAU * waves + (s > 0 ? 1.4 : 0)) * L * .022; for (let r = 0; r < 3; r++) { const v = r / 2; rows[r].push(tall ? [e * v, s * k * v, L * z] : [s * k * v, e * v, L * z]); } } S.sheet(S.low ? [rows[0], rows[2]] : rows, film(X, { flut: .8 })); } });
  },
  cloak(X, q) {
    const L = X.L, W = lerp(.34, .5, X.r[0]), notch = lerp(.05, .28, X.r[1]), n3 = 3 + Math.floor(X.r[2] * 3), cup = lerp(-.12, .22, X.r[3]); X.height = L * .12;
    X.parts.push((S) => { const n = S.k(13, 7), R = S.low ? 3 : 4, rows = Array.from({ length: R }, () => []); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x), f = .44 - .42 * Math.pow(a, 2.2) - notch * Math.exp(-x * x * 14), b = -.12 + .10 * Math.pow(a, 1.5) - (i % 2 ? .05 : 0); for (let r = 0; r < R; r++) { const v = r / (R - 1); rows[r].push([x * W * L, L * (cup * a * a + .035 * swell(v) * (1 - a)), L * lerp(f, Math.min(b, f - .02), v)]); } }
      S.sheet(rows, { ...film(X), col: (u, v, p, r, c) => l3(l3(X.C.body, X.film, sm(.2, 1, Math.max(v, Math.abs(u * 2 - 1)))), X.C.dark, c % 3 === 0 ? .4 : .05), mat: (u, v) => ({ thin: .4 + .2 * v, flut: (.15 + .6 * Math.abs(u * 2 - 1)) * v, along: u, pat: .8, gloss: .4, glow: X.spec.glows * .4 * sm(.6, 1, v) }) });
      const m = S.k(n3, 3); for (let i = 0; i < m; i++) { const e = i / (m - 1) * 2 - 1, x = e * W * L * .55; stream(X, S, [[x, 0, -L * .1], [x * 1.05, 0, -L * .25], [x * 1.1, 0, -L * .5 + Math.abs(e) * L * .12]], L * .016, [1, 0, 0]); } if (!S.low) for (const s of [-1, 1]) S.bead([s * L * .06, L * .02, L * (.40 - notch * .8)], L * .013, { col: X.C.glow, mat: { glow: 1.3 }, bone: 0 }, 4, 3); });
  },
  husks(X, q) {
    const L = X.L, n = 5 + Math.floor(X.r[0] * 3), fat = lerp(.055, .10, X.r[1]), flare = lerp(1.1, 1.7, X.r[2]), sides = X.chord[5] > .3 ? 5 : 7; X.height = L * fat * 3;
    X.parts.push((S) => { const m = S.low ? Math.ceil(n * .6) : n; for (let i = 0; i < m; i++) { const u = (i + .5) / m, z = lerp(-.44, .44, u), h = .88 / m, r = L * fat * Math.pow(swell(.12 + .72 * u), .8); S.loft([[0, 0, L * (z - h * .42), r * flare, r * flare, r * flare, 0], [0, 0, L * (z + h * .1), r * .95, r * .95, r * .95, 1], [0, 0, L * (z + h * .5), r * .35, r * .35, r * .35, 2]], { sides: S.low ? 4 : sides, side: [1, 0, 0], cap0: -.8, cap1: .5, col: (k, a, c, ca) => (k === 0 && ca === 0 ? X.C.glow : l3(l3(X.film, X.C.body, sm(0, .5, k)), X.C.dark, .5 * sm(.5, 1, k))), mat: (k, a, c, ca) => ({ glow: k === 0 && ca === 0 ? .8 + .8 * X.spec.glows : 0, thin: .35 * (1 - k), gloss: .5, pat: .6, along: u }), bone: 0 }); }
      stream(X, S, [[0, 0, -L * .4], [0, 0, -L * .46], [0, 0, -L * .5]], L * .01, [1, 0, 0]); });
  },
  bell(X, q) {
    const L = X.L, r = L * lerp(.12, .2, X.r[0]), l = L * lerp(.2, .34, X.r[1]), n = 5 + Math.floor(X.r[2] * 4), z = L * .5; X.height = r * 2;
    // a bud in five folds that is never quite open, lit inside, at the front end of its own long tail
    X.parts.push((S) => { S.loft([[-.5, .02], [z / L - l / L - .16, .10], [z / L - l / L, .5], [z / L - l / L * .66, .92], [z / L - l / L * .3, .98], [z / L, .55]].filter((_, i) => !S.low || i % 2 || i === 0).map(([a, k], i, A) => [0, 0, a * L, r * k, r * k, r * k, i / (A.length - 1)]), { sides: S.low ? 5 : 15, side: [1, 0, 0], warp: (a, u) => 1 + .24 * sm(.3, .8, u) * Math.cos(a * 5), cap0: null, cap1: -.9, col: (u, a, c, ca) => (ca === 1 ? X.C.glow : l3(l3(X.C.dark, X.C.body, sm(.1, .5, u)), X.film, sm(.4, .8, u) * (.5 + .5 * Math.cos(a * 5)))), mat: (u, a, c, ca) => ({ thin: .1 + .4 * u, gloss: .4, pat: .8, along: u, glow: ca === 1 ? 1.1 : (.06 + .3 * X.spec.glows) * sm(.5, 1, u) + .25 * sm(.75, 1, u) }), bone: 0 });
      const m = S.low ? 3 : n; for (let i = 0; i < m; i++) { const a = i / m * TAU, d = [Math.sin(a), Math.cos(a)], e = lerp(.5, 1, X.h(i, 1)); stream(X, S, [0, .35, .7, 1].map((t) => [d[0] * r * (.45 + .55 * Math.sin(t * 2.2)), d[1] * r * (.45 + .55 * Math.sin(t * 2.2)), z - l - (L - l) * lerp(.5, .95, e) * t]), L * .022, [d[1], -d[0], 0], { flut: .5 }); } });
  },
  spines(X, q) {
    const L = X.L, n = 15 + Math.floor(X.r[0] * 6), long = lerp(.34, .5, X.r[1]); X.height = L * long * 1.6;
    X.parts.push((S) => { S.bead([0, 0, 0], L * .062, { col: (u) => l3(X.C.glow, X.C.body, sm(.2, .8, u)), mat: (u) => ({ glow: 1 - .8 * u, gloss: .5, thin: .3 }), bone: 0 }, S.k(8, 5), S.k(6, 4)); const m = S.k(n, 8); for (let i = 0; i < m; i++) { const y = 1 - (i + .5) / m * 2, h = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.sin(a) * h, y * .85, Math.cos(a) * h], l = L * long * lerp(.75, 1.08, X.h(i, 1)), sd = norm([d[2] + .01, 0, -d[0]]), tip = mad([0, 0, 0], d, l); S.blade([mad([0, 0, 0], d, L * .05), mad([0, 0, 0], d, l * .5), tip], [L * .007, L * .0085, L * .003], sd, { col: (u) => l3(X.C.dark, X.C.belly, u), mat: (u) => ({ thin: .3, glow: .15 * u, flut: .1 * u }), bone: 0 }); if (!S.low) S.bead(tip, L * .012, { col: X.C.glow, mat: { glow: 1.2 }, bone: 0 }, 4, 2); } });
  },
  // seen from land: a film as high as somebody is tall going along above the water, and a second one, and nothing under them that one could make out
  crest(X, q) {
    const L = X.L, H = L * lerp(.26, .4, X.r[0]), lean = lerp(.06, .26, X.r[1]), lobes = 2 + X.r[2] * 3, fore = lerp(.55, 1.5, X.r[3]), ribs = 1 + Math.floor(X.r[4] * 2); X.height = H + L * .1;
    X.parts.push((S) => { hull(X, S, [[-.5, .006], [-.3, .024, .8], [-.05, .056, .75], [.2, .07, .7], [.38, .05, .7], [.5, .012, .7]], { sides: 9 }); const n = S.k(17, 8), R = S.low ? 3 : 4, rows = Array.from({ length: R }, () => []); for (let i = 0; i < n; i++) { const u = i / (n - 1), k = H * Math.pow(swell(Math.pow(.03 + .94 * u, fore)), .75) * (1 + .13 * Math.cos(u * TAU * lobes)) * (i % 2 ? .95 : 1); for (let r = 0; r < R; r++) { const v = r / (R - 1); rows[r].push([L * .03 * v * Math.sin(u * 5 + X.r[5] * 6), L * .03 + k * v, L * (lerp(-.34, .36, u) - lean * v * v)]); } } S.sheet(rows, { ...film(X, { flut: .22 }), mat: (u, v) => ({ thin: .38 + .2 * v, flut: v * .2, along: u, pat: .8, gloss: .4, glow: (.06 + .45 * X.spec.glows) * sm(.45, 1, v) }) });
      for (const s of [-1, 1]) { const m = S.k(9, 5), f = [[], []]; for (let i = 0; i < m; i++) { const u = i / (m - 1), k = L * .17 * swell(.08 + .84 * u); f[0].push([s * L * .05 * swell(.2 + .6 * u), 0, L * lerp(-.2, .34, u)]); f[1].push([s * (L * .05 + k), -k * .25, L * (lerp(-.2, .34, u) - .1)]); } S.sheet(f, film(X, { flut: .5 })); for (let i = 0; i < ribs; i++) stream(X, S, [[s * L * .02, 0, -L * .3], [s * L * (.05 + i * .03), 0, -L * .42], [s * L * (.07 + i * .05), 0, -L * .5]], L * .012, [1, 0, 0]); } if (!S.low) for (let i = 0; i < 5; i++) S.bead([0, L * .055, L * lerp(-.2, .42, i / 4)], L * .006, { col: X.C.glow, mat: { glow: 1.5 }, bone: 0 }, 4, 2); });
  },
};
