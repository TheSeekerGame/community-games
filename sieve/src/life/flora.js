// Plants, grown from a chord and a seed. Pure: same spec, same plant; no DOM (runs in workers).
//
//   buildFlora(spec, world) -> { lods: [g0, g1, g2] (trees and giants: a fourth, for the far half of a forest), height, radius, reach, doubleSide, wrap, swept }
//     radius  what you bump into at the ground (m); reach  how far the crown spreads (m)
//     (sway stays small on tall things: the shader multiplies it by the distance from the root)
//     wrap    how light goes through it and how far each differs from the model (gfx/materials.js lit)
//     swept   0..1: this one leans downwind along its own +x; above ~.4 the scatter should turn them all one way
//
// The grammar. A plant is a *stance* (how its wood stands: umbrella, tiers, curtain, crook, ring, net ...),
// with *seats* on it, each dressed by an *organ* (pad, puff, plume, curtain, chalice, spikes ...), whose
// leaves share one *leaf shape*, under some two dozen continuous genes (droop, sweep, zig, coil, gnarl ...).
// Stance, organ, leaf, fruit and light are drawn separately, each by the whole chord, so a mixed nature takes
// its bones from one side and its flowers from another; and every gene is the chord's own mean, so
// neighbouring chords grow alike. Detail is only a triangle budget: see plantkit.js.
import { Rng } from '../core/hash.js';
import { mix, shift } from '../core/color.js';
import { clamp, lerp, TAU, cross, norm, dot, rotateAbout } from '../core/math.js';
import { Loom, GOLD, UP, mad, mad2, ray, across, facing, mix3, ramp, walk, curve, along, heading, limb, leaf, frond, dish, turned, shard, strip, spend } from './plantkit.js';
import { slides } from './slide.js';
import { buildRelic } from './relics.js';
import { kin, KIN_WEARS } from './kin.js';
import { under } from './under.js';
import { sea } from './sea.js';
import { edge } from './edge.js';
import { fungi } from './fungi.js';
import { heads } from './heads.js';
import { order, orderTuft } from './kindred-plant.js';

export const BUDGET = { tree: [820, 180, 48, 14], giant: [2600, 600, 130, 34], shrub: [220, 64, 16], scenery: [150, 60, 14], drift: [64, 22, 6], flower: [160, 40, 8], fungus: [160, 40, 8], tuft: [24, 9, 4], reed: [72, 26, 8], kelp: [150, 44, 10] };

// scenery (life/under.js) is a flower to whoever scatters it, so that it ends as near as they do, and a bush to whoever grows it
const grownAs = (s) => (s.scenery ? 'shrub' : s.role);
// plants of a world's own form (essence/order.js) make do with less: there are more kinds of them in sight at once
const LEAN = { tree: [600, 130, 34, 10], giant: [1500, 340, 72, 20], shrub: [170, 46, 10] };
export const budgetOf = (s) => (s.order && !s.scenery && LEAN[s.role]) || (s.scenery ? (s.niche?.hardy && BUDGET.flower) || BUDGET[s.kin] || BUDGET.scenery : BUDGET[grownAs(s)]);

// ---- genes: what each nature pulls toward.  Still Tide Ember Haze Gale Glass Loam Spark
const PULL = {
  droop: [.18, .75, .3, .95, .3, .08, .4, .2], sweep: [0, .12, .04, .12, 1, .04, .04, .15], zig: [0, 0, 0, 0, .08, .18, .1, 1],
  coil: [.04, .6, .15, .15, .12, 0, .1, .5], gnarl: [.05, .25, .25, .2, .35, 0, 1, .25], facet: [.45, 0, 0, 0, 0, 1, 0, .55],
  swell: [.12, .25, .95, .15, 0, .05, .85, .05], order: [1, .6, .75, .4, .2, .9, .2, .5], slim: [.4, .6, .3, .95, .75, .65, 0, .9],
  many: [.1, .35, .2, .85, .5, .25, .75, .35], flat: [1, .15, .55, .3, .75, .3, .6, .2], cut: [.05, .9, .25, .65, 1, .2, .2, .4],
  wide: [.4, .5, .75, .5, .7, .35, .85, .5], open: [.5, .5, .4, .7, .6, .6, .25, .8], root: [.3, .45, .4, .15, .25, .1, 1, .2],
  long: [.4, .8, .35, .9, .95, .7, .2, .6], round: [.7, .5, .8, .3, .05, .05, .8, .05], gloss: [.25, .5, .3, .05, .1, 1, .2, .35], strand: [.1, .6, .2, .4, .2, .1, .9, .4],
};
const SPREAD = { sweep: .1, zig: .1, facet: .12 };
function genes(spec) {
  const r = new Rng(spec.seed, 'genes'), c = spec.chord.map((v, i) => Math.pow(v, 1.4) + (i === spec.tone ? 0.12 : 0)), W = c.reduce((a, b) => a + b, 0) || 1, g = { c: c.map((v) => v / W) };
  for (const k in PULL) { let v = 0; for (let i = 0; i < 8; i++) v += g.c[i] * PULL[k][i]; g[k] = clamp(0.5 + (v - 0.5) * 1.3 + r.gauss() * (SPREAD[k] ?? .17), 0, 1); }
  for (let i = 0; i < 2; i++) { const k = r.pick(['droop', 'coil', 'gnarl', 'swell', 'slim', 'many', 'flat', 'cut', 'wide', 'open', 'long', 'round', 'strand']); g[k] = lerp(g[k], r.next(), 0.7); }   // everyone has something of their own
  g.of = (table, q, bias = 1.3) => { const ks = Object.keys(table), w = ks.map((k) => { let v = 0; const t = table[k]; for (let i = 0; i < 8; i++) v += g.c[i] * t[i]; return Math.pow(v, bias) * (t[8] ?? 1); }); return ks[q.weighted(w)]; };
  return g;
}
const STANCE = {                                                 // last number: how common at all
  umbrella: [.9, .2, 1, .2, .3, .1, 1, .1, 1.1], tiers: [1, .1, .5, .5, .4, .3, .5, 0, 1], spire: [.5, .6, .2, .5, .3, 1, .2, .4, .8], palm: [.1, 1, .3, .1, .9, .2, .2, .2, 1],
  weeping: [0, 1, .2, 1, .3, 0, .2, .1, 1.3], arms: [.8, .2, .9, .1, 0, .7, .3, .7, .9], flag: [0, .1, 0, .1, 1, .1, .2, .1, 1.7], bolt: [0, 0, .1, .1, .1, .5, .1, 1, 1.4],
  fiddle: [.05, 1, .2, .3, .1, 0, .2, .7, .7], ring: [.5, .3, .1, .6, .1, .7, 0, .4, .45], net: [.5, 0, .2, .3, 0, 1, .2, .7, .36], sails: [.6, 1, .1, .3, .4, .5, .3, 0, .5],
  caps: [.2, .1, .3, .3, 0, 0, 1, 0, 1], tower: [1, .2, .7, .1, .1, .5, .4, .1, .7], pagoda: [.7, .3, 1, .4, 0, .2, .5, .1, .6], crook: [.1, .8, .7, .8, .3, .2, .2, .5, .7],
};
const ORGAN = {
  pad: [1, .1, .7, .2, .6, .1, 1, .05], puff: [.2, .2, .7, .7, .1, .1, .9, .1], plume: [0, 1, .1, .4, 1, 0, .2, .2], star: [.6, .3, .8, .1, .2, .6, .2, .4], curtain: [0, .7, .1, 1, .3, 0, .1, .1],
  chalice: [.2, .3, 1, .1, 0, .2, .2, .1], spikes: [.3, 0, 0, 0, .1, 1, 0, .6], burst: [.05, .1, .1, .5, .7, .3, 0, 1], bells: [.1, .8, .7, .4, 0, .1, .1, .1], streamer: [0, .4, 0, .3, 1, 0, 0, .1],
};
// which organs a stance will wear
const WEARS = {
  umbrella: 'pad puff star chalice burst curtain pad plume', spire: 'pad puff plume star spikes streamer curtain burst', palm: 'plume star streamer spikes plume', arms: 'chalice star spikes burst puff pad bells', flag: 'pad streamer plume puff',
  bolt: 'spikes burst star chalice puff', crook: 'bells chalice burst curtain plume',
};

// ---- colours and leaf style of one species
function styleOf(spec, g) {
  const r = new Rng(spec.seed, 'style'), { a, b, bark } = spec.colors, glow = shift(spec.colors.glow, { l: -0.05, c: 1.4 }), deep = shift(mix(a, bark, 0.35), { l: -0.07 }), pale = shift(b, { l: 0.07, c: 0.9 }), lit = spec.glows > 0;
  const st = {
    leaf: ramp([deep, a, mix(a, b, 0.55), b, pale]), bark: ramp([shift(bark, { l: -0.06 }), bark, shift(mix(bark, a, 0.25), { l: 0.07 }), shift(mix(bark, b, 0.45), { l: 0.1 })]),
    bloom: ramp([shift(mix(glow, a, 0.6), { l: -0.16 }), mix(glow, b, 0.45), mix(glow, b, 0.15), shift(glow, { l: 0.05, c: 0.8 })]), glow, barkGloss: 0,
    c0: 0.14, c1: r.range(0.62, 0.95), a0: r.range(0.4, 0.6), flex: 0.1, gloss: clamp(g.gloss * 0.6 - 0.1, 0, 0.7), pk: lerp(0.3, 0.68, clamp(g.round * 0.6 + r.next() * 0.4, 0, 1)), w0: lerp(0, 0.35, g.round * r.next()), sharp: lerp(1.3, 0.45, g.round),
    curl: lerp(0.5, -1.5, clamp(g.droop + r.gauss() * 0.15, 0, 1)), fold: lerp(0.1, 0.55, Math.max(g.facet, r.next() * 0.7)), rim: r.chance(0.5) ? r.range(0.05, 0.2) : 0, cut: g.cut, sag: lerp(-0.1, 0.6, g.droop), rake: lerp(0.2, 1.1, g.long), slim: lerp(0.42, 0.1, clamp(g.long * 0.7 + g.slim * 0.3, 0, 1)),
    vein: 0, tipGlow: 0,
  };
  if (spec.bears) { const B = spec.bears; st.guest = { leaf: ramp([shift(B.a, { l: -0.07 }), B.a, mix(B.a, B.b, 0.55), B.b, shift(B.b, { l: 0.06 })]), bark: ramp([B.a, B.a, B.b, B.b]), bloom: ramp([mix(B.glow, B.a, 0.5), mix(B.glow, B.b, 0.3), B.glow, B.glow]) }; }
  if (lit) { const k = st.k = r.weighted([1, 1, 1, 0.8]), p = spec.veil >= 0 ? 1.15 : spec.scenery ? (spec.kin === 'drift' ? 0.3 : 0.17) : 0.8; if (k === 0) st.vein = 0.6 * p; if (k === 1) st.tipGlow = 0.65 * p; if (k === 2) st.seam = 0.7 * p; st.dots = k === 3 || r.chance(0.5) ? p : 0; st.heart = 1.1 * p; }
  return st;
}

// ---- organs: draw(L, seat, n, x). seat: { p, d, s: how large (its radius), ao, seed }
const about = (L, c, soft, under = 0.35) => { L.core = c; L.soft = soft; L.under = under; };
const O = {
  // a flat cloud of leaf plates
  pad(L, s, n, x) {
    const r = new Rng(s.seed), st = x.st, u = norm(mad(UP, s.d, 0.22 + (s.tilt || 0))), m = n < 14 ? 1 : n < 34 ? 2 : n < 60 ? 3 : 4; about(L, mad(s.p, UP, -s.s * 0.7), 0.7, 0.2);
    if (n < 3) { const d = ray(s.seed % 7, -0.12); return leaf(L, mad(s.p, d, -s.s), d, u, s.s * 2, s.s * 0.85, n, { ...st, pk: 0.5, curl: -0.3 }, 0, s.ao); }
    for (let i = 0; i < m; i++) { const k = Math.max(3, (n / m) | 0), a = s.seed % 7 + i * 2.2, R = s.s * (m === 1 ? 0.95 : i ? r.range(0.5, 0.68) : 0.76), c = i ? mad2(s.p, ray(a, 0), s.s * 0.55, UP, s.s * r.range(-0.22, 0.18)) : s.p; dish(L, c, i ? norm(mad(u, ray(a, 0), 0.25)) : u, R, k, st, { rag: lerp(0.34, 0.66, x.g.cut), lobes: k >= 6, dome: lerp(0.18, 0.5, x.g.droop), az: r.next() * 6, dc: r.range(-0.12, 0.1), ao: s.ao, seed: r.next() + 0.5, stretch: 1 + x.g.sweep * 0.5, glow: st.tipGlow && k >= 8 ? st.tipGlow * 0.5 : 0 }); }
  },
  // leaves laid like shingles over a loose dome
  puff(L, s, n, x) {
    const st = x.st, per = n >= 80 ? 4 : 2, m = Math.max(1, (n / per) | 0), len = s.s * 2.5 / Math.sqrt(m + 0.6), wid = len * lerp(0.62, 0.3, x.g.long); about(L, mad(s.p, UP, -s.s * 0.3), 0.85, 0.5);
    for (let i = 0; i < m; i++) { const h = 1 - 1.45 * (i + 0.5) / m, a = s.seed % 6 + i * GOLD, c = Math.sqrt(1 - h * h), o = [Math.sin(a) * c, h, Math.cos(a) * c], q = [s.p[0] + o[0] * s.s * 0.8, s.p[1] + o[1] * s.s * 0.62, s.p[2] + o[2] * s.s * 0.8], d = norm([o[0] * 0.9 + x.g.sweep * 0.8, -0.15 - 0.6 * h * (0.4 + x.g.droop), o[2] * 0.9]); leaf(L, mad(q, d, -len * 0.45), d, norm(mad(o, d, -dot(o, d))), len, wid, per, st, 0.1 * h + 0.1 * Math.sin(i * 5.3), s.ao); }
  },
  // arching feathers from one point
  plume(L, s, n, x) {
    const r = new Rng(s.seed), st = x.st, m = Math.min(clamp(Math.round(lerp(5, 11, 1 - x.g.open)), 3, Math.max(3, n >= 60 ? (n / 13) | 0 : n >> 1)), n), per = Math.max(1, (n / m) | 0), up = lerp(1.05, 0.45, x.g.droop) + (s.stand || 0); about(L, mad(s.p, s.d, -s.s * 0.4), 0.4, 0.3);
    for (let i = 0; i < m; i++) { const a = i * GOLD + s.seed % 6, e = up + 0.35 * Math.sin(i * 2.4) - (i / m) * 0.25; let d = norm(mad2([0, 0, 0], ray(a, 0), Math.cos(e), s.d, Math.sin(e))); d = norm([d[0] + x.g.sweep * 0.7, d[1], d[2]]); frond(L, s.p, d, facing(d, s.d), s.s * r.range(1.15, 1.5), s.s * lerp(0.24, 0.4, x.g.cut), per, { ...st, curl: lerp(-0.9, -2.1, x.g.droop) * (s.stand ? 0.62 : 1) }, r.range(-0.1, 0.1), s.ao); }
  },
  // leaves around a stem end
  star(L, s, n, x) {
    const st = x.st, want = x.g.order > 0.5 ? 6 : 9, m = clamp(want, 2, Math.max(2, n >> 1)), per = Math.max(1, (n / m) | 0), len = s.s * 1.2, wid = len * st.slim * (m < want ? 1.35 : 1); about(L, mad(s.p, s.d, -s.s * 0.5), 0.45, 0.3);
    for (let i = 0; i < m; i++) { const a = x.g.order > 0.5 ? i / m * TAU + (i & 1 ? 0.1 : 0) : i * GOLD, e = lerp(0.15, 1.1, x.g.flat < 0.5 ? (i & 1 ? 0.75 : 0.35) : i / m) + (s.stand || 0), S = across(s.d), F = cross(s.d, S), o = mad2([0, 0, 0], S, Math.cos(a), F, Math.sin(a)), d = norm(mad2([0, 0, 0], o, Math.cos(e), s.d, Math.sin(e))); leaf(L, s.p, d, norm(mad(s.d, d, -dot(s.d, d))), len, wid, per, st, 0.08 * Math.sin(i * 4.1), s.ao); }
  },
  // hanging threads and veils: many and thin near by, few and broad far off
  curtain(L, s, n, x) {
    const r = new Rng(s.seed), st = x.st, m = clamp((n / 3) | 0, 1, 16), per = (n / m) | 0, long = s.hang || s.s * lerp(1.8, 3.4, x.g.long), wide = s.s * lerp(0.5, 0.95, x.g.round) / Math.pow(m, 0.85); about(L, mad(s.p, UP, s.s * 0.3), 0.5, 0);
    const sty = { ...st, curl: 0.25, pk: 0.3, w0: 0.3, sharp: 0.7, fold: 0, flex: st.flex * 2.2, a0: 0.55, vein: 0 };
    for (let i = 0; i < m; i++) { const a = i * GOLD + s.seed % 6, q = Math.sqrt((i + 0.3) / m) * s.s * 0.95, c = mad(s.p, ray(a, 0), m > 1 ? q : 0), h = Math.min(long * r.range(0.4, 1.12), c[1] * r.range(0.8, 0.96)), d = norm([0.1 * Math.sin(a) + x.g.sweep * 0.5, -1, 0.1 * Math.cos(a)]); leaf(L, c, d, ray(a + r.range(-0.8, 0.8), 0), h, m > 1 ? wide * r.range(0.6, 1.2) : Math.max(s.s * 0.45, wide), per, { ...sty, tipGlow: i % 3 ? 0 : st.tipGlow || st.dots * 0.8 }, r.range(-0.1, 0.12), s.ao); }
  },
  // a swollen flower: petals closing on a heart
  chalice(L, s, n, x) {
    const st = x.st, d = norm(mad(s.d, UP, 0.5)), wide = lerp(0.3, 0.62, x.g.wide), len = s.s * 1.6; about(L, mad(s.p, d, s.s * 0.4), 0.5, 0.3);
    if (n < 3) return leaf(L, s.p, d, ray(s.seed % 7, 0), len * 0.9, len * wide * 0.9, n, { ...st, pk: 0.75, w0: 0, curl: 0 }, 0.05, s.ao);
    if (n < 22) return turned(L, s.p, d, len, (v) => [wide * (0.12 + 0.8 * Math.pow(v, 0.6)), v * (n < 9 ? 0.8 : 1)], n < 6 ? 6 : n, { C: st.leaf, c0: st.c0, c1: st.c1, a0: st.a0, gloss: st.gloss, flex: st.flex, sides: n < 9 ? Math.max(3, n) : 4, mouth: true, cone: n < 9 });
    const m = n < 44 ? 4 : n < 90 ? 5 : 7, lay = n > 64 && x.g.swell > 0.45 ? 2 : 1, heart = Math.min(16, n / 4 | 0), per = ((n - heart) / m / lay) | 0;
    for (let i = 0; i < m * lay; i++) { const k = (i / m) | 0, a = (i + k * 0.5) / m * TAU + s.seed % 5, S = across(d), F = cross(d, S), o = mad2([0, 0, 0], S, Math.cos(a), F, Math.sin(a)), q = norm(mad2([0, 0, 0], o, lerp(0.75, 1.5, x.g.open) * (k ? 1.5 : 1), d, k ? 0.5 : 0.85)), l = len * (1 + 0.12 * Math.sin(i * 5.7)) * (k ? 0.85 : 1); leaf(L, s.p, q, norm(mad(d, o, -0.7)), l, l * 1.75 * wide / m * 2 * 0.62, per, { ...st, curl: k ? -0.3 : lerp(1.15, 0.1, x.g.open), pk: 0.5, w0: 0.22, fold: -0.22, sharp: lerp(1.2, 0.7, x.g.round), vein: 0, tipGlow: 0, flex: st.flex, rim: 0.12 }, i & 1 ? 0.08 : -0.02, s.ao); }
    turned(L, mad(s.p, d, len * 0.1), d, len * 0.5, (v) => [0.17 * Math.sin(v * 3.1), v], heart, { C: st.bloom, c0: 0.3, c1: 1, gloss: 0.2, flex: st.flex * 0.5, glow: st.heart ? () => st.heart : null });
  },
  spikes(L, s, n, x) {
    const r = new Rng(s.seed), st = x.st, far = n < 27, m = far ? clamp(n >> 1, 1, 6) : clamp((n / 9) | 0, 1, 9), per = far ? Math.min(2, n) : (n / m) | 0; about(L, mad(s.p, s.d, -s.s * 0.4), 0.15, 0.3);
    for (let i = 0; i < m; i++) { const a = i * GOLD + s.seed % 6, e = i ? lerp(1.1, 0.1, i / m) : 1.5, S = across(s.d), F = cross(s.d, S), d = norm(mad2([0, 0, 0], mad2([0, 0, 0], S, Math.cos(a), F, Math.sin(a)), Math.cos(e), s.d, Math.sin(e))), len = s.s * (i ? r.range(0.8, 1.25) : 1.5); if (far) leaf(L, s.p, d, facing(d), len, s.s * lerp(0.2, 0.32, x.g.swell), per, { ...st, curl: 0, gloss: 0.6 }, 0, s.ao); else shard(L, s.p, d, len, s.s * lerp(0.1, 0.2, x.g.swell) * (m === 1 ? 1.8 : 1), per, { C: st.leaf, c0: st.c0, c1: st.c1, a0: st.a0 * s.ao, gloss: 0.8, sides: 3 + (s.seed & 1), glow: st.vein * 0.7, gc: st.glow, seed: r.next() * 9, flex: st.flex, taper: 1.15 }); }
  },
  // a sphere of filaments with something at every end
  burst(L, s, n, x) {
    const st = x.st, m = Math.max(1, (n / 3) | 0), half = x.g.sweep > 0.5, full = s.full ? clamp(Math.sqrt(70 / m), 1, 3.6) : 1;      // full: as dense from afar, with fewer and broader ends
    about(L, s.p, 0.6, 0.35);
    if (n < 9) { for (let i = 0; i < n >> 1 || i < 1; i++) { const a = i * 1.6 + s.seed % 6, d = ray(a, 0.5 - i * 0.7); leaf(L, mad(s.p, d, -s.s * 0.8), d, facing(d), s.s * 1.7, s.s * 0.62, 2, { ...st, curl: 0, pk: 0.5 }, 0.1, s.ao); } return; }
    for (let i = 0; i < m; i++) { const h = 1 - 1.7 * (i + 0.5) / m, a = i * GOLD + s.seed % 6, c = Math.sqrt(1 - h * h), d = norm([Math.sin(a) * c + (half ? 0.8 : 0), h, Math.cos(a) * c]), R = s.s * (0.85 + 0.25 * Math.sin(i * 7.7)), S = across(d), w = s.s * 0.028, e = mad(s.p, d, R), k = s.s * lerp(0.1, 0.17, x.g.round) * (x.big ? 0.62 : 1) * full, F = cross(d, S), glow = st.tipGlow || st.dots, lit = glow && i % 3 === 0;
      const A = L.v(mad(s.p, S, -w), st.leaf(st.c0), 0.5 * s.ao, 0, 0), B = L.v(mad(s.p, S, w), st.leaf(st.c0), 0.5 * s.ao, 0, 0), E = L.v(e, st.leaf(0.6), s.ao, st.flex, 0); L.t(A, B, E); const cc = lit ? st.glow : st.leaf(st.c1), T = (q) => L.v(q, cc, s.ao, st.flex, st.gloss, lit ? glow : 0), v0 = T(mad(e, d, -k * 0.5)), v1 = T(mad2(e, S, k, F, k * 0.4)), v2 = T(mad(e, d, k)), v3 = T(mad2(e, S, -k, F, -k * 0.4)); L.q(v0, v1, v2, v3); }
  },
  bells(L, s, n, x) {
    const r = new Rng(s.seed), st = x.st, m = n < 60 ? 1 : n < 130 ? 2 : 3, per = (n / m) | 0, fl = lerp(0.3, 0.58, x.g.wide), lobes = x.g.order > 0.5 ? 4 : 3; about(L, s.p, 0.3, 0);
    for (let i = 0; i < m; i++) {
      const len = s.s * (i ? r.range(0.55, 0.85) : 1.3), a = s.seed % 6 + i * GOLD, top = mad2(s.p, ray(a, 0), i ? s.s * 0.75 : 0, UP, -s.s * r.range(0.12, 0.6)), d = norm([0.12 * Math.sin(a) + x.g.sweep * 0.3, -1, 0.12 * Math.cos(a)]), P = (v) => [v < 0.7 ? 0.07 + (fl * 0.86 - 0.07) * Math.pow(Math.sin(v / 0.7 * 1.57), 0.75) : lerp(fl * 0.86, fl * 1.22, ((v - 0.7) / 0.3) ** 1.6), v], hn = per > 40 ? 12 : 0, th = per > 12 ? 2 : 0;
      if (th) { const S = across(ray(a, 0)), F = ray(a, 0); for (const e of [S, F]) L.t(L.v(s.p, st.bark(0.6), 0.8), L.v(mad2(top, d, 0.05 * len, e, len * 0.035), st.bark(0.6), 0.8), L.v(mad2(top, d, 0.05 * len, e, -len * 0.035), st.bark(0.6), 0.8)); }
      turned(L, top, d, len, P, per - hn - th, { C: st.leaf, c0: st.c0 + 0.12, c1: st.c1 + 0.12, a0: 0.8 * s.ao, gloss: 0.25, flex: st.flex, mouth: per > 14, warp: (v, q) => 1 + 0.13 * Math.cos(q * lobes) * v * v, glow: st.tipGlow ? (v) => (v > 0.95 ? st.tipGlow * 0.7 : 0) : null });
      if (hn) turned(L, mad(top, d, len * 0.42), d, len * 0.5, (v) => [0.17 * Math.sin(Math.pow(v, 1.6) * 3.1), v], hn, { C: st.bloom, c0: 0.7, c1: 1, a0: 0.9, flex: st.flex, sides: 4, glow: st.heart ? (v) => st.heart * v : null });
    }
  },
  // long blades that lie on the wind
  streamer(L, s, n, x) {
    const r = new Rng(s.seed), st = x.st, m = clamp((n / 5) | 0, 1, 12), per = (n / m) | 0; about(L, mad(s.p, UP, -s.s * 0.5), 0.45, 0.3);
    for (let i = 0; i < m; i++) { const a = (i / Math.max(1, m - 1) - 0.5) * lerp(5.5, 1.2, x.g.sweep) + Math.PI / 2, d = norm([Math.sin(a), lerp(0.15, 0.75, r.next()) + (s.stand || 0), Math.cos(a) * 0.9]); leaf(L, s.p, d, facing(d), s.s * r.range(1.3, 2.1), s.s * (m > 1 ? 0.13 : 0.4), per, { ...st, pk: 0.35, w0: 0.15, fold: 0.2, curl: lerp(-0.6, -1.7, x.g.droop) }, r.range(-0.12, 0.12), s.ao); }
  },
};

// ---- a plant in the making
class Plant {
  constructor(spec, g, st, big) { this.spec = spec; this.g = g; this.st = st; this.big = big; this.r = new Rng(spec.seed, 'form'); this.q = new Rng(spec.seed, 'organ'); this.axes = []; this.seats = []; this.parts = []; this.organ = null; }
  axis(p, r, o = {}) { const ax = { ...o, p, r }; this.axes.push(ax); return ax; }
  seat(p, d, s, o = {}) { this.seats.push({ p, d: norm(d), s, ao: o.ao ?? 1, seed: this.r.u32(), ...o }); }
  part(w, min, draw, o = {}) { this.parts.push({ w, min, draw, ...o }); }
  // a stem with this species' character
  stem(p, d, len, r0, r1, o = {}) {
    const { g, r } = this, n = o.n || (this.big ? 16 : 11), ph = r.next() * TAU, kink = g.zig > 0.38 ? Math.round(lerp(3, 6, r.next())) : 0, side = ray(ph, 0), k = o.k ?? 1; let nx = 0, nz = 0;
    const pts = walk(p, d, len, n, (v, t, i) => {
      v[1] += (o.up ?? 0.18) * k; v[0] += g.sweep * 0.32 * t * k;
      if (g.gnarl > 0.25) { nx = nx * 0.5 + r.gauss(); nz = nz * 0.5 + r.gauss(); v[0] += nx * g.gnarl * 0.3 * k; v[2] += nz * g.gnarl * 0.3 * k; }
      if (g.coil > 0.4) { const a = ph + t * TAU * lerp(0.6, 1.6, g.coil), c = (g.coil - 0.3) * 0.75 * k; v[0] += Math.sin(a) * c; v[2] += Math.cos(a) * c; }
      if (kink) { const s = (Math.floor(i * kink / n) & 1 ? 1 : -1) * g.zig * 0.85 * k, first = i === 0 || Math.floor(i * kink / n) !== Math.floor((i - 1) * kink / n); if (first) { v[0] = d[0] * 0.4 + side[0] * s; v[1] = 0.75 + d[1] * 0.3; v[2] = d[2] * 0.4 + side[2] * s; } }
    });
    const sw = o.swell ?? 0, at = o.at ?? 0.3, R = pts.map((_, i) => { const t = i / n; return lerp(r0, r1, Math.pow(t, o.taper ?? 0.8)) * (1 + sw * Math.exp(-((t - at) ** 2) / 0.05)); });
    return this.axis(pts, R, { lvl: 0, w: 1, ...o });
  }
  // the main trunk: with bark, foot, and everything that makes it old
  trunk(h, r0, r1, o = {}) {
    const { g, r, big } = this, foot = o.p || [0, -0.02, 0], lean = r.gauss() * 0.16 * (1 - g.order) + (o.lean || 0), d = norm([lean + g.sweep * 0.12, 1, r.gauss() * 0.14 * (1 - g.order)]);
    const ridge = !o.plain && r.chance(0.35 + g.root * 0.5) ? { k: g.facet > 0.5 ? 4 : r.int(3, big ? 7 : 5), amp: lerp(0.08, 0.26, r.next()), turn: r.gauss() * 1.2 * (0.3 + g.coil) } : null;
    const ax = this.stem(foot, d, h * 1.02, r0, r1, { swell: g.swell > 0.55 ? lerp(0, 1.1, g.swell - 0.35) : 0, at: r.range(0.12, 0.45), ridge, flare: lerp(0.35, 1.7, g.root) * (big ? 1.25 : 1), flareH: lerp(0.06, 0.16, g.root), toes: r.int(3, 6), band: g.order > 0.6 && r.chance(0.4), shade: 0.72, tone: r.range(0.25, 0.5), trunk: true, moss: g.root > 0.5 && r.chance(0.6) ? r.range(0.15, 0.5) : 0, ...o });
    this.r0 = Math.max(this.r0 || 0, r0); const st = this.st;
if (st.seam) { ax.glow = st.seam; ax.gc = st.glow; ax.ridge ||= { k: 4, amp: 0.12, turn: 0.3 }; }
    if (!o.plain && h > 0.25 && r.chance((g.strand - 0.35) * (big ? 1.6 : 0.9))) {
      const k = r.int(3, big ? 5 : 4), turn = r.sign() * lerp(1.2, 4.2, g.coil), a0 = r.next() * 6, wide = r.range(1.5, 2.7), P = ax.p, m = P.length - 1; ax.on = [0, 0, 1];
      for (let i = 0; i < k; i++) { const q = P.map((p, j) => { const t = j / m, a = a0 + i / k * TAU + turn * t + 0.3 * Math.sin(t * 5 + i * 2), e = ax.r[j] * lerp(wide, 0.5, Math.pow(t, 0.55)) + 0.12 * ax.r[j] * Math.sin(t * 9 + i * 3); return [p[0] + Math.sin(a) * e, p[1], p[2] + Math.cos(a) * e]; }); this.axis(q, ax.r.map((v, j) => v * lerp(0.62, 0.72, j / m) * (1 + 0.12 * Math.sin(i * 4 + j * 1.3))), { ...ax, on: [1, 1, 0], ridge: ax.glow ? { k: 3, amp: 0.1, turn: 0.4 } : null, flare: ax.flare * 0.45, tone: ax.tone + 0.05 * (i - 1), w: 0.6, trunk: false, main: true, pri: 8 }); }
      this.r0 *= wide * 0.8; if (big) this.roots(foot, r0 * 1.3, g.root * 0.8, ax); return ax;
    }
    if (big || g.root > 0.55) this.roots(foot, r0, g.root, ax);
    return ax;
  }
  // roots that crawl out over the ground, or stand like legs
  // stem: the axis they leave, for it may lean: they must begin inside it
  roots(p, r0, k, stem = null) {
    const from = (y) => { const P = stem?.p; if (!P) return p; for (let i = 1; i < P.length; i++) if (P[i][1] >= y) return mix3(P[i - 1], P[i], clamp((y - P[i - 1][1]) / (P[i][1] - P[i - 1][1] || 1), 0, 1)); return p; };
    const { r, big, g } = this, legs = g.strand > 0.62 && g.root > 0.3, m = legs ? r.int(4, 7) : r.int(3, big ? 7 : 5), a0 = r.next() * 6;
    for (let i = 0; i < m; i++) {
      const a = a0 + (i + r.range(-0.25, 0.25)) / m * TAU, o = ray(a, 0), R = r0 * lerp(3, 7, k * r.next() + 0.15), y = legs ? r.range(0.09, 0.24) : r0 * r.range(0.7, 1.2), q = mad(from(y), o, r0 * (legs ? 0.1 : 0.3)), e = mad(p, o, R), wob = across(o);
      const g1 = r.gauss() * 0.3, pts = legs ? curve([q[0], y, q[2]], mad2(p, o, R * 0.42, UP, y * 1.02), mad2(mad(p, o, R * 0.86), wob, R * g1 * 0.6, UP, y * 0.62), mad(e, UP, -r0 * 0.4 - 0.01), 9) : curve([q[0], y, q[2]], mad2(q, o, R * 0.3, UP, y * 0.9), mad2(e, wob, R * g1, UP, r0 * 0.12), mad(e, UP, -r0 * 0.4 - 0.01), 7), nj = pts.length - 1;
      this.axis(pts, pts.map((_, j) => legs ? r0 * lerp(0.5, 0.16, Math.pow(j / nj, 0.7)) : r0 * lerp(0.62, 0.07, Math.pow(j / nj, 0.62))), { lvl: 1, w: 0.5, tone: 0.3, ao: 0.85, root: true, near: legs ? 40 : 20 });
    }
  }
  // a branch from an axis at t to a point, in character
  bough(ax, t, e, o = {}) {
    const { g, r } = this, a = along(ax.p, t), i = Math.round(t * (ax.r.length - 1)), ra = ax.r[i] * (o.thin ?? 0.62), L = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]), out = norm([e[0] - a[0], 0, e[2] - a[2]]), hd = heading(ax.p, t), rise = o.rise ?? lerp(0.5, 0.0, g.droop);
    const b = o.b || mad2(a, hd, L * lerp(0.15, 0.4, rise), out, L * 0.3), c = o.c || mad2(e, out, -L * 0.35, UP, L * (o.sag ?? lerp(-0.18, 0.2, g.droop))); let pts = curve(a, b, c, e, o.n || 6);
    if (g.gnarl > 0.3) pts = pts.map((p, j) => (j && j < pts.length - 1 ? [p[0] + r.gauss() * L * 0.09 * g.gnarl, p[1] + r.gauss() * L * 0.09 * g.gnarl, p[2] + r.gauss() * L * 0.09 * g.gnarl] : p));
    if (g.zig > 0.4) { const s = across(out); pts = pts.map((p, j) => (j && j < pts.length - 1 ? mad2(p, s, (j & 1 ? 1 : -1) * L * 0.09 * g.zig, UP, (j & 1 ? 1 : -1) * L * 0.07 * g.zig) : p)); }
    return this.axis(pts, pts.map((_, j) => lerp(ra, ra * (o.end ?? 0.3), Math.pow(j / (pts.length - 1), 0.7))), { lvl: 1, w: 0.45, tone: ax.tone, ao: 0.82, ...o });
  }
}
const thick = (x) => lerp(0.043, 0.014, x.g.slim) * (x.big ? 0.95 : x.low ? 1.7 : 1) * x.r.range(0.85, 1.2);

// ---- stances. Each stands one unit tall.
const S = {
  umbrella(x) {
    const { g, r, big } = x, h = lerp(0.34, 0.62, r.next() * 0.7 + g.slim * 0.3), R = lerp(0.3, 0.62, g.wide), m = big ? r.int(20, 32) : r.int(7, 13), dome = lerp(0.04, 0.34, r.next() * (1.2 - g.flat * 0.6)), T = x.trunk(h, thick(x) * 1.15, thick(x) * 0.55), top = T.p[T.p.length - 1], hubs = clamp(Math.round(m / 3.4), 2, 7), H = [];
    const ax0 = top[0] * 0.8 + g.sweep * R * 0.55, az0 = top[2] * 0.8;
    for (let i = 0; i < hubs; i++) { const a = i / hubs * TAU + r.range(-0.25, 0.25), q = [ax0 + Math.sin(a) * R * 0.42, lerp(h, 1, 0.55) + r.gauss() * 0.03, az0 + Math.cos(a) * R * 0.42]; H.push(x.bough(T, r.range(0.86, 1), q, { end: 0.55, w: 0.7, thin: 0.8 })); }
    for (let i = 0; i < m; i++) { const q = Math.sqrt((i + 0.4) / m), a = i * GOLD, p = [ax0 + Math.sin(a) * R * q * (1 + g.sweep * 0.4), 0.94 - dome * q * q + r.gauss() * 0.022, az0 + Math.cos(a) * R * q]; let best = 0, bd = 9; H.forEach((b, j) => { const e = b.p[b.p.length - 1], d = Math.hypot(e[0] - p[0], e[2] - p[2]); if (d < bd) { bd = d; best = j; } }); x.bough(H[best], r.range(0.5, 1), p, { lvl: 2, w: 0.25, n: 4 }); x.seat(p, [Math.sin(a) * q * 0.8, 1, Math.cos(a) * q * 0.8], R * 1.38 / Math.sqrt(m) * lerp(1.05, 0.75, g.open), { ao: lerp(0.8, 1, q) }); }
  },
  tiers(x) {
    const { g, r, big } = x, k = big ? r.int(5, 8) : r.int(3, 6), T = x.trunk(0.97, thick(x), thick(x) * 0.25, { taper: 1.1 }), env = r.int(0, 2), R = lerp(0.2, 0.42, g.wide), t0 = r.range(0.26, 0.46), petals = big ? r.int(9, 15) : r.int(5, 9), slit = big ? r.range(0.62, 0.86) : lerp(0.98, 0.72, g.open), tilt = lerp(0.22, -0.3, g.droop) + r.gauss() * 0.08, st = { ...x.st, pk: 0.74, w0: 0.12, sharp: lerp(0.35, 0.9, g.cut), curl: lerp(0.35, -0.8, g.droop), fold: big ? 0.22 : 0.12, rib: big ? 0.3 : 0.16 };
    for (let i = 0; i < k; i++) {
      const t = lerp(t0, 0.98, i / (k - 1)), v = i / (k - 1), e = [1 - v * 0.72, 0.55 + 0.45 * Math.sin(v * 3.1), 0.45 + 0.55 * v][env] * r.range(0.86, 1.1), p = along(T.p, t), RR = R * e, a0 = i * GOLD, off = [g.sweep * RR * 0.5, 0, 0], ao = lerp(0.72, 1, v), sd = r.u32();
      x.part(RR * RR + 0.01, 2, (L, n) => {
        about(L, [p[0], p[1] - RR, p[2]], 0.75, 0.1); const q = [p[0] + off[0], p[1], p[2] + off[2]], rr = new Rng(sd);
        if (n < petals * 2) return dish(L, q, UP, RR * 0.93, Math.max(3, n), st, { rag: 0.25, dome: -tilt * 0.8 + 0.05, az: a0, ao, lobes: 0 });
        for (let j = 0; j < petals; j++) { const a = a0 + (j + rr.range(-0.12, 0.12)) / petals * TAU, d = ray(a, tilt), l = RR * rr.range(0.84, 1.1); leaf(L, mad2(p, d, RR * 0.03, off, 0.3), d, facing(d), l, l * 3.1 / petals * slit * (big ? rr.range(0.85, 1.12) : 1), (n / petals * (big ? 0.9 : 1)) | 0, st, rr.range(-0.1, 0.1) + (big && j & 1 ? 0.12 : 0), ao); }
        L.core = null; if (n > petals * 9) for (let j = 0, m = Math.min(big ? 7 : 3, (n * 0.1 / 3) | 0); j < m; j++) { const a = a0 + Math.round(j / m * petals) / petals * TAU, d = ray(a, tilt); limb(L, { p: [p, mad(p, d, RR * 0.4), mad2(p, d, RR * 0.85, UP, -0.004)], r: [x.r0 * 0.34, x.r0 * 0.24, x.r0 * 0.05], ao: 0.7 }, 3, x.st); }
      });
    }
  },
  spire(x) {
    const { g, r, big } = x, m = big ? r.int(24, 38) : r.int(8, 16), T = x.trunk(0.93, thick(x), thick(x) * 0.18, { taper: 1 }), env = r.int(0, 3), R = lerp(0.16, 0.36, g.wide), t0 = lerp(0.18, 0.45, r.next()), wh = r.chance(g.order * 0.8) ? r.int(2, 4) : 0, el = lerp(0.75, -0.35, g.droop) + r.gauss() * 0.1;
    for (let i = 0; i < m; i++) { const v = i / (m - 1), t = lerp(t0, 0.97, wh ? Math.floor(i / wh) * wh / (m - 1) : v), e = [Math.pow(1 - v, 0.75) + 0.12, Math.sin(lerp(0.25, 1, v) * 3.05) + 0.1, 0.75 - 0.2 * v, 0.35 + 0.65 * v][env], a = (wh ? i / wh * TAU + Math.floor(i / wh) * 0.7 : i * GOLD), l = R * e * r.range(0.85, 1.12), o = ray(a, el * (1 - v * 0.2) + v * 0.35), p = mad(along(T.p, t), o, l); p[0] += g.sweep * l * 0.8; x.bough(T, Math.max(0, t - 0.02), p, { lvl: 1, w: 0.22, n: 4, thin: 0.45 }); x.seat(p, [o[0], o[1] + 0.35, o[2]], l * 0.52 + 0.035, { ao: lerp(0.72, 1, v) }); }
    x.seat(along(T.p, 1), UP, 0.07, {});
  },
  palm(x) {
    const { g, r, big } = x, k = g.many > 0.55 ? r.int(2, 4) : 1, s = lerp(0.24, 0.42, g.wide) * (k > 1 ? 0.78 : 1);
    for (let i = 0; i < k; i++) { const h = (i ? r.range(0.5, 0.85) : 1) * (1 - s * 0.5), a = i * GOLD + 1, T = x.trunk(h, thick(x) * (i ? 0.7 : 0.9), thick(x) * 0.5, { p: i ? [Math.sin(a) * 0.05, -0.02, Math.cos(a) * 0.05] : [0, -0.02, 0], lean: i ? Math.sin(a) * 0.35 : r.gauss() * 0.2, band: r.chance(0.6), k: 0.9 }), top = T.p[T.p.length - 1], d = heading(T.p, 1); x.seat(top, d, s * (i ? 0.8 : 1), { plenty: 1 }); if (big || r.chance(0.35)) x.seat(mad(top, d, -s * 0.12), mad(d, UP, -1.5), s * 0.5, { ao: 0.6, organ: 'curtain', hang: s * 0.8, pri: 0.6 }); }
  },
  weeping(x) {
    const { g, r, big } = x, h = lerp(0.45, 0.7, r.next()), T = x.trunk(h, thick(x), thick(x) * 0.6, { lean: r.gauss() * 0.3 }), top = T.p[T.p.length - 1], k = big ? r.int(7, 11) : r.int(4, 8), R = lerp(0.28, 0.5, g.wide);
    for (let i = 0; i < k; i++) {
      const a = i * GOLD + r.next(), v = (i + 0.5) / k, l = R * lerp(0.55, 1.1, r.next()), o = norm([Math.sin(a) + g.sweep * 0.9, 0, Math.cos(a)]), y = lerp(0.98, h + 0.08, v * 0.8), e = [top[0] + o[0] * l, y - l * 0.35, top[2] + o[2] * l], b = mad2(top, UP, (y - h) * 1.3, o, l * 0.12), B = x.bough(T, lerp(1, 0.7, v), e, { b, c: mad2(e, UP, l * 0.42, o, -l * 0.25), n: 7, thin: 0.6, end: 0.2, w: 0.5 });
      for (const t of big ? [0.42, 0.62, 0.82, 1] : [0.5, 0.78, 1]) { const p = along(B.p, t); x.seat(p, UP, l * 0.2, { organ: 'curtain', hang: p[1] * lerp(0.35, 0.9, g.long) * r.range(0.6, 1), ao: 0.9 }); }
      if (big ? i % 2 === 0 : i % 3 === 0) x.seat(along(B.p, 0.45), UP, l * 0.34, { organ: x.crownOrgan, pri: 0.9 });
    }
  },
  arms(x) {
    const { g, r, big } = x, k = big ? r.int(6, 11) : r.int(3, 7), T = x.trunk(lerp(0.72, 0.86, r.next()), thick(x) * 1.15, thick(x) * 0.55), R = lerp(0.14, 0.4, g.wide), t0 = r.range(0.3, 0.6), s = lerp(0.075, 0.14, g.swell) * (big ? 0.85 : 1.1);
    x.seat(along(T.p, 1), UP, s * 1.15);
    for (let i = 0; i < k; i++) { const v = i / Math.max(1, k - 1), t = lerp(t0, 0.92, v), a = g.order > 0.6 ? i / k * TAU * 2 + (i * 2 >= k ? 0.6 : 0) : i * GOLD, p = along(T.p, t), l = R * r.range(0.75, 1.1) * lerp(1, 0.75, v), o = ray(a, 0), e = [p[0] + o[0] * l + g.sweep * l * 0.6, clamp(p[1] + l * lerp(0.6, 1.4, r.next()), 0.3, 0.9), p[2] + o[2] * l]; x.bough(T, t, e, { b: mad2(p, o, l * lerp(0.7, 1.15, g.order), UP, -l * 0.15 * g.droop), c: mad(e, UP, -l * 0.6), n: 7, end: 0.55, thin: 0.6, w: 0.6 }); x.seat(e, g.droop > 0.75 ? o : mad(UP, o, 0.2), s * r.range(0.8, 1.15)); }
  },
  flag(x) {
    const { g, r, big } = x, k = big ? r.int(8, 13) : r.int(4, 8), T = x.trunk(0.95, thick(x) * 1.1, thick(x) * 0.25, { lean: 0.22, taper: 1 }), t0 = r.range(0.35, 0.55), R = lerp(0.25, 0.5, g.wide);
    for (let i = 0; i < k; i++) { const v = i / (k - 1), t = lerp(t0, 1, v), a = Math.PI / 2 + r.gauss() * 0.75, p = along(T.p, t), l = R * lerp(1, 0.45, v) * r.range(0.8, 1.1), o = ray(a, 0.12), e = mad(p, o, l); x.bough(T, Math.max(0, t - 0.03), e, { rise: 0.25, sag: 0.02, thin: 0.5 }); x.seat(e, [0.2, 1, 0], l * 0.36, { ao: lerp(0.75, 1, v) }); x.seat(mad2(p, o, l * 0.52, UP, 0.012), [0.1, 1, 0], l * 0.27, { ao: lerp(0.7, 1, v), pri: 0.9 }); }
  },
  bolt(x) {
    x.wood = 0.52; const { g, r, big } = x, depth = big ? 4 : 3, r0 = thick(x) * 1.05; x.r0 = r0;
    const T = x.trunk(x.low ? 0.1 : r.range(0.28, 0.42), r0, r0 * 0.75, { n: x.low ? 2 : 6 });
    const go = (p, d, len, rad, lv) => {
      const mid = mad2(p, d, len * 0.5, across(d, ray(r.next() * 6, 0.2)), len * 0.12 * r.sign()), e = mad(mid, norm([d[0] + r.gauss() * 0.5 + g.sweep * 0.3, d[1] + 0.15, d[2] + r.gauss() * 0.5]), len * 0.55);
      x.axis([p, mid, e], [rad, rad * 0.8, rad * (lv ? 0.6 : 0.12)], { lvl: depth - lv, w: 0.25 + lv * 0.12, tone: 0.4 + 0.1 * (depth - lv) });
      if (!lv) { x.seat(e, d, lerp(0.045, 0.085, 1 - g.open) * (big ? 0.7 : 1), { tip: 1 }); return; }
      const n = r.chance(0.25) ? 3 : 2, a0 = r.next() * 6; for (let i = 0; i < n; i++) { const o = across(d, ray(a0 + i / n * TAU, 0.1)), w = r.range(0.35, 0.85); go(e, norm(mad(mad(d, o, w), UP, 0.12)), len * r.range(0.68, 0.92), rad * 0.6, lv - 1); }
    };
    const top = along(T.p, 1), d = heading(T.p, 1), n = x.low ? r.int(3, 4) : r.int(2, 3), L0 = big ? 0.22 : x.low ? 0.34 : 0.26; for (let i = 0; i < n; i++) go(top, norm(mad(d, ray(i / n * TAU + r.next(), 0), r.range(0.3, 0.7))), L0, r0 * 0.62, depth - 1);
  },
  fiddle(x) {
    const { g, r, big } = x, k = big ? r.int(2, 5) : x.low ? r.int(4, 7) : g.many > 0.45 ? r.int(2, 4) : 1, r0 = thick(x) * (k > 1 ? 0.75 : 1), a0 = r.next() * 6; x.r0 = r0 * (k > 1 ? 2 : 1);
    for (let i = 0; i < k; i++) {
      const s = i ? r.range(0.45, 0.85) : 1, a = i ? a0 + i * GOLD : g.sweep > 0.4 ? Math.PI / 2 : a0, o = ray(a, 0), turns = lerp(1.1, 2, r.next()), R = lerp(0.12, 0.2, g.wide) * s, h = s - R, n1 = 7, n2 = big ? 20 : 15, base = mad([0, -0.02, 0], o, k > 1 ? 0.03 + r0 : 0), pts = [];
      for (let j = 0; j <= n1; j++) { const t = j / n1; pts.push(mad2(base, UP, (h + 0.02) * t, o, -R * 0.75 * Math.sin(t * 2.2) * (1 - t * 0.35) + s * 0.05 * t)); }
      const e = pts[n1], w0 = -Math.PI / 2, c = mad(e, o, R); for (let j = 1; j <= n2; j++) { const t = j / n2, q = R * Math.pow(1 - t, 0.75), an = w0 + turns * TAU * t; pts.push(mad2(c, o, Math.sin(an) * q + R * 0.12 * t, UP, Math.cos(an) * q)); }
      const m = pts.length - 1, ax = x.axis(pts, pts.map((_, j) => r0 * s * lerp(1, 0.12, Math.pow(j / m, 0.9))), { lvl: 0, w: 1.4, trunk: i === 0, far: i ? 3 : 7, pri: i ? 2 : 9, flare: 0.6, flareH: 0.08, tone: 0.45, point: true });
      x.leaves(ax, { t0: 0.12, t1: 0.96, size: 0.17 * s, n: big ? 46 : 30, both: true, taper: 0.8, side: o, w: s });
    }
  },
  ring(x) {
    const { g, r, big } = x, h = r.range(0.1, 0.3), rx = lerp(0.24, 0.44, g.wide), ry = (1 - h) / 2, r0 = thick(x) * 1.1, T = x.trunk(h + 0.02, r0, r0 * 0.85, { k: 0.3, n: 5 }), b = along(T.p, 1), tw = r.gauss() * 0.5, n = big ? 18 : 12;
    for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * (s > 0 ? 1.04 : 0.98); P.push([b[0] + Math.sin(tw * i / n) * Math.sin(a) * rx * s * 0.5 + Math.sin(i * 1.7) * g.gnarl * 0.02, b[1] + ry * (1 - Math.cos(a)), b[2] + s * Math.sin(a) * rx]); } const ax = x.axis(P, P.map((_, i) => r0 * lerp(0.75, 0.22, i / n)), { lvl: 0, w: 1.2, tone: 0.45, far: 5, pri: 4 });
      x.leaves(ax, { t0: 0.25, t1: 0.98, size: 0.09, n: big ? 60 : 34, both: true, side: [0, 0, 1], w: 0.8 });
      const m = big ? 6 : 4; for (let i = 0; i < m; i++) { const t = lerp(0.5, 0.97, i / (m - 1)), p = along(P, t); x.seat(p, UP, 0.045, { organ: 'curtain', hang: Math.min(p[1] * 0.8, ry * lerp(0.5, 1.5, r.next())), pri: 0.9 }); } }
    if (x.st.heart) x.lamp([b[0], b[1] + ry, b[2]], 0.03);
  },
  net(x) {
    const { g, r, big } = x, k = big ? r.int(7, 10) : r.int(4, 6), tw = lerp(0.35, 1.3, r.next()), R = lerp(0.2, 0.36, g.wide), h = r.range(0.04, 0.22), r0 = thick(x) * 0.42, belly = r.range(0.35, 0.62), n = big ? 12 : 8; if (h > 0.1) x.trunk(h + 0.03, thick(x) * 1.2, thick(x) * 0.9, { k: 0.2, n: 4 }); else x.r0 = R * 0.3;
    const mouth = r.chance(0.5) ? 0.35 : 0.04, rad = (t) => R * Math.pow(Math.sin(clamp(t < belly ? t / belly * 0.5 : 0.5 + (t - belly) / (1 - belly) * 0.5, 0, 1) * Math.PI), 0.75) * (1 - mouth) + R * mouth * t + (h > 0.1 ? 0 : R * 0.45 * (1 - t));
    for (const s of [-1, 1]) for (let i = 0; i < k; i++) { const P = []; for (let j = 0; j <= n; j++) { const t = j / n, a = i / k * TAU + s * tw * t * Math.PI + (s > 0 ? 0 : 0.0), q = rad(t); P.push([Math.sin(a) * q + g.sweep * 0.2 * t * t, h + (1 - h) * t - 0.02 * (1 - t), Math.cos(a) * q]); } const ax = x.axis(P, P.map((_, j) => r0 * lerp(1, 0.35, j / n)), { lvl: s > 0 ? 0 : 1, w: 0.7, tone: 0.5, ao: 0.95, far: 3, pri: s > 0 ? 3 - i * 0.01 : 0.7 }); if (s > 0) x.leaves(ax, { t0: 0.2, t1: 1, size: 0.075, n: big ? 16 : 10, both: false, w: 0.35 }); }
    x.lamp([0, h + (1 - h) * belly * 0.9, 0], R * 0.3);
  },
  sails(x) {
    const { g, r } = x, k = r.chance(0.1) ? 1 : r.int(2, g.many > 0.5 ? 7 : 4), a0 = g.sweep > 0.4 ? Math.PI / 2 : r.next() * 6; x.r0 = 0.05;
    for (let i = 0; i < k; i++) x.sail(g.sweep > 0.4 ? norm([1, 0, r.gauss() * 0.7]) : ray(a0 + i * GOLD, 0), i ? r.range(0.42, 0.9) : 1, mad([0, -0.02, 0], ray(a0 + i * GOLD, 0), k > 1 ? 0.035 : 0), k > 3 ? 0.75 : k > 1 ? 1 : 1.3);
  },
  caps(x) {
    const { g, r, big } = x, k = big ? r.int(1, 4) : r.chance(g.many) ? r.int(3, 6) : r.int(1, 2), form = x.capForm(); x.r0 = 0.05;
    for (let i = 0; i < k; i++) { const s = i ? r.range(0.3, 0.82) : 1, a = i * GOLD + r.next(), q = i ? lerp(0.05, 0.16, r.next()) : 0; x.cap([Math.sin(a) * q, -0.02, Math.cos(a) * q], s, form, [Math.sin(a) * q * 1.6, 0, Math.cos(a) * q * 1.6]); }
  },
  tower(x) {
    const { g, r, big } = x, R = lerp(0.09, 0.2, g.wide), T = x.trunk(0.97, R * 0.5, R * 0.12, { taper: 1.2, swell: 0, flare: 0.4 }), beads = r.chance(0.4) ? r.int(2, 5) : 0, t0 = r.range(0.06, 0.34), pk = r.range(0.2, 0.55), M = big ? 210 : 96, tilt = lerp(0.9, -0.5, g.droop) + r.gauss() * 0.15;
    const env = (v) => R * (v < pk ? lerp(0.55, 1, Math.sin(v / pk * 1.57)) : Math.pow(Math.cos((v - pk) / (1 - pk) * 1.57), 0.75)) * (beads ? 0.62 + 0.38 * Math.abs(Math.sin(v * beads * Math.PI)) : 1);
    x.part(2.4, 6, (L, n) => {
      if (n < 44) { about(L, along(T.p, 0.5), 0.3, 0.2); return turned(L, along(T.p, t0), heading(T.p, 0.5), 1 - t0, (v) => [env(v) * 1.22 / (1 - t0), v], n, { C: x.st.leaf, c0: 0.3, c1: 0.75, a0: 0.6, gloss: x.st.gloss, col: (v, a) => x.st.leaf(0.36 + 0.24 * Math.sin(v * 17 + a * 2)), warp: (v, a) => 1 + 0.12 * Math.sin(v * 23 + a * 2) }); }
      const m = clamp(n >> 1, 3, M), per = Math.max(2, (n / m) | 0), far = m < 20, len = Math.sqrt(R * 5.6 / m) * (far ? 0.85 : 1);
      for (let i = 0; i < m; i++) { const v = (i + 0.5) / m, a = i * GOLD, p = along(T.p, lerp(t0, 1, v)), q = env(v), o = ray(a, 0), d = norm(mad([o[0] * Math.cos(tilt) + g.sweep * 0.3, Math.sin(tilt), o[2] * Math.cos(tilt)], UP, 0.2)); about(L, mad(p, UP, -q * 0.4), 0.7, 0.3); leaf(L, mad(p, o, q * 0.55), d, norm(mad(mad(o, UP, 0.4), d, -dot(o, d))), len * lerp(1.15, 0.7, v), len * lerp(0.42, 0.62, g.round) * (far ? 1.3 : 1), per, x.st, 0.12 * Math.sin(i * 3.7) + 0.1 * (v - 0.5), lerp(0.75, 1, v)); }
    });
  },
  pagoda(x) {
    const { g, r, big } = x, k = big ? r.int(4, 7) : r.int(2, 5), T = x.trunk(0.9, thick(x), thick(x) * 0.35, { taper: 1.1 }), R = lerp(0.14, 0.3, g.wide), t0 = r.range(0.3, 0.5), env = r.chance(0.6), lobes = r.int(3, 7), up = !(g.droop > 0.6 && r.chance(0.7)), dep = lerp(0.35, 0.8, r.next()), st = x.st;
    for (let i = 0; i < k; i++) { const v = i / Math.max(1, k - 1), t = lerp(t0, 0.98, v), p = along(T.p, t), RR = R * (env ? lerp(1, 0.45, v) : lerp(0.6, 1, Math.sin(v * 3))) * r.range(0.9, 1.1), d = norm(mad(heading(T.p, t), [r.gauss(), 0, r.gauss()], 0.12)), len = RR * dep;
      x.part(RR + 0.04, 4, (L, n) => { about(L, mad(p, UP, up ? -RR * 0.6 : -RR), 0.5, 0.45); turned(L, up ? p : mad(p, d, len * 0.2), up ? d : mad([0, 0, 0], d, -1), len, (w) => [Math.pow(w, up ? 0.62 : 0.7) / dep + 0.05, w * (up ? 1 : 0.8) - (w > 0.9 && up ? 0.06 : 0)], n, { C: (c) => st.leaf(c), c0: st.c0, c1: st.c1 + 0.1, a0: st.a0, gloss: st.gloss, flex: st.flex * 0.6, mouth: true, foot: n > 30, sides: n > 60 ? Math.max(8, lobes * 2) : n > 30 ? 8 : n >= 16 ? 5 : 3, warp: (w, a) => 1 + (0.16 * g.cut + 0.05) * Math.cos(a * lobes) * w, glow: st.tipGlow ? (w) => (w > 0.9 ? st.tipGlow * 0.7 : 0) : null }); L.core = null; });
      if (up && x.st.heart && r.chance(0.7)) x.lamp(mad(p, d, len * 0.55), RR * 0.16); }
  },
  crook(x) {
    const { g, r, big } = x, k = big ? r.int(3, 6) : r.int(1, 5), s = lerp(0.1, 0.17, g.wide) * (k > 3 ? 0.75 : 1) * (x.organ === 'chalice' ? 0.8 : 1), r0 = thick(x) * (k > 2 ? 0.7 : 0.9); x.r0 = r0 * 1.6;
    for (let i = 0; i < k; i++) { const a = g.sweep > 0.4 ? Math.PI / 2 + r.gauss() : i * GOLD + 1, o = ray(a, 0), h = i ? r.range(0.55, 0.9) : 1, l = lerp(0.16, 0.36, r.next()), base = mad([0, -0.02, 0], o, i ? 0.03 : 0), e = mad2(base, o, l + 0.04, UP, h * 0.86), P = curve(base, mad2(base, UP, h * 0.75, o, -l * 0.35), mad2(base, UP, h * 1.13, o, l * 0.45), e, big ? 16 : 11); const ax = x.axis(P, P.map((_, j) => r0 * lerp(1, 0.25, Math.pow(j / (P.length - 1), 0.8))), { lvl: 0, w: 1, trunk: i === 0, far: i ? 3 : 5, pri: i ? 2 : 9, flare: lerp(0.4, 1.4, g.root), flareH: 0.1, tone: 0.42, point: true }); x.seat(e, UP, s * (i ? r.range(0.7, 1) : 1)); const more = r.int(0, big ? 4 : 3); for (let j = 0; j < more; j++) x.seat(along(P, lerp(0.95, 0.62, (j + 0.6) / more)), UP, s * r.range(0.4, 0.62), { pri: 0.9 }); x.leaves(ax, { t0: 0.25, t1: 0.75, size: 0.07, n: 12, both: true, w: 0.3, pri: 0.7 }); }
    if (big) x.roots([0, 0, 0], r0, g.root);
  },
};

Object.assign(S, kin, order); Object.assign(WEARS, KIN_WEARS);

// ---- things a stance may ask for
Object.assign(Plant.prototype, {
  // leaves in ranks along an axis; fewer and larger when there are few triangles
  leaves(ax, { t0, t1, size, n: N, both, side = null, w = 1, taper = 0.4, pri = 1 }) {
    const st = this.st, g = this.g, ph = this.r.next() * 6;
    this.part(w, 2, (L, n) => {
      const per = n >= N * 4 ? 4 : 2, m = clamp((n / per) | 0, 1, N), big = Math.min(2, Math.sqrt(N / m));
      for (let i = 0; i < m; i++) { const v = (i + 0.5) / m, t = lerp(t0, t1, v), p = along(ax.p, t), h = heading(ax.p, t), S0 = side ? norm(cross(h, side)) : across(h), sgn = both ? (i & 1 ? 1 : -1) : 1, a = both ? 0.35 * Math.sin(i * 2.7) : i * GOLD + ph, o = norm(side ? mad2([0, 0, 0], S0, sgn, side, 0.25 * Math.sin(i * 1.9)) : rotateAbout(S0, h, a + (sgn > 0 ? 0 : Math.PI))), d = norm([o[0] + h[0] * 0.55 + g.sweep * 0.5, o[1] + h[1] * 0.55 - g.droop * 0.35, o[2] + h[2] * 0.55]), s = size * (1 - taper * v) * (0.85 + 0.3 * Math.abs(Math.sin(i * 7.1))) * big, u = facing(d, side ? h : UP); about(L, mad(p, d, -s), 0.3, 0.25); leaf(L, p, d, u, s, s * Math.max(st.slim, 0.2), per, st, 0.1 * Math.sin(i * 3.3), 1); }
    }, { pri });
  },
  lamp(p, s) { const st = this.st, d = UP, lit = st.heart ? st.heart : 0; this.part(0.08, 6, (L, n) => { L.core = null; turned(L, [p[0], p[1] - s, p[2]], d, s * 2, (v) => [0.42 * Math.sin(v * Math.PI), v], n, { C: st.bloom, c0: 0.55, c1: 1, a0: 0.8, gloss: 0.3, flex: 0, glow: lit ? (v) => lit * (0.6 + 0.4 * v) : null }); }, { max: 32, pri: 0.95 }); },
  dot(p, s) { const st = this.st; this.part(0.03, 2, (L, n) => { L.core = null; const S0 = ray(p[0] * 40, 0), A = [mad(p, UP, -s), mad(p, S0, s), mad(p, UP, s * 1.3), mad(p, S0, -s)].map((z) => L.v(z, st.glow, 1, 0.02, 0.1, st.heart)); L.q(A[0], A[1], A[2], A[3]); }, { max: 2, pri: 0.6 }); },
  // one enormous leaf standing out of the ground
  sail(o, h, p, k = 1) {
    const { g, r, st } = this, wid = h * lerp(0.1, 0.25, g.wide) * k, bend = lerp(0.5, 2.3, g.droop * 0.7 + r.next() * 0.3), lean = r.range(0.08, 0.3), pk = lerp(0.4, 0.72, r.next()), stalk = r.range(0.06, 0.3), cup = r.range(-0.3, 0.5), teeth = r.chance(0.35 + g.cut) ? r.int(5, 12) : 0, ph = r.next() * 6, wave = 0.12 * g.coil, S0 = across(o), P = walk(p, norm([o[0] * lean, 1, o[2] * lean]), h * (1 + bend * 0.16), 24, (d, t) => { const b = bend * 0.1 * t * t; d[0] += o[0] * b + g.sweep * 0.03; d[1] -= b * 0.72; d[2] += o[2] * b; });
    const top = Math.max(...P.map((q) => q[1])); for (const q of P) q[1] *= h / top;
    const W = (t) => (t < stalk ? 0.05 + 0.05 * t : wid * Math.max(0.03, (t < pk ? Math.pow(Math.sin((t - stalk) / (pk - stalk) * 1.57), 0.8) : Math.pow(Math.cos((t - pk) / (1 - pk) * 1.57), lerp(1, 0.5, g.round))) * (teeth ? 1 - lerp(0.25, 0.75, g.cut) * Math.abs(((t * teeth) % 1) * 2 - 1) : 1)));
    this.part(h, 4, (L, n) => {
      const cols = n > 110 ? 6 : n > 40 ? 4 : n > 12 ? 2 : 1, rows = Math.max(2, (n / cols / 2) | 0); about(L, mad(along(P, 0.5), o, -h), 0.25, 0); let prev = -1;
      for (let j = 0; j <= rows; j++) { const t = j / rows, q = along(P, t), hd = heading(P, t), N = norm(cross(S0, hd)), w = Math.max(t < stalk ? 0.012 * h : 0.004, W(t) * (cols === 1 ? 0.85 : 1)), row = L.n; for (let i = 0; i <= cols; i++) { const a = i / cols * 2 - 1, rib = cols > 1 && i % 2 === 1, y = mad2(q, S0, a * w, N, cup * w * a * a * 0.8 + (rib ? -0.03 * w : 0) + wave * w * Math.sin(t * 9 + ph + a) * Math.abs(a)); L.v(y, vg(st, lerp(st.c0, st.c1, t) + (Math.abs(a) > 0.99 ? 0.12 + st.rim : rib ? -0.14 : i === cols / 2 ? -0.2 : 0) + 0.06 * Math.sin(j * 2.4), i === cols / 2 && cols > 1), lerp(0.55, 1, t) * (rib ? 0.86 : 1), st.flex * 0.5 * t, st.gloss, i === cols / 2 && cols > 1 ? st.vein * (1 - t) : 0); } if (prev >= 0) for (let i = 0; i < cols; i++) L.q(prev + i, prev + i + 1, row + i + 1, row + i); prev = row; }
    });
  },
  capForm() { const { g, r } = this; return { deep: lerp(0.12, 0.95, r.next() * (1.2 - g.flat * 0.7)), wide: lerp(0.18, 0.46, g.wide * 0.6 + r.next() * 0.4), curl: r.range(-0.15, 0.5), pleat: r.int(4, 9), peak: r.chance(0.3) ? r.range(0.1, 0.35) : 0, funnel: r.chance(0.22), skirt: r.chance(0.35), spots: r.chance(0.5) }; },
  cap(p, h, f, lean = [0, 0, 0]) {
    const { g, r, st, big } = this, R = f.wide * h * r.range(0.85, 1.12), H = R * f.deep * 1.25 + 0.012, y = h - H - (f.peak * R), r0 = Math.max(0.012, h * lerp(0.032, 0.075, g.swell)), e = [p[0] + lean[0] * h + g.sweep * 0.12 * h, y, p[2] + lean[2] * h], tilt = norm([lean[0] * 0.9 + g.sweep * 0.2, 1, lean[2] * 0.9]);
    const P = curve(p, mad(p, UP, h * 0.35), mad(e, tilt, -h * 0.3), e, 8), wob = g.gnarl * 0.03 * h; for (let i = 2; i < 7; i++) { P[i][0] += r.gauss() * wob; P[i][2] += r.gauss() * wob; }
    this.axis(P, P.map((_, i) => r0 * (lerp(1, 0.62, i / 8) + 0.5 * g.swell * Math.exp(-i * 0.7))), { lvl: 0, w: 0.45, tone: 0.62, far: 1, pri: 3 + h, flare: 0.4, flareH: 0.08 * h, ridge: big ? { k: 5, amp: 0.1, turn: 0.4 } : null });
    this.r0 = Math.max(this.r0, r0); const gl = st.vein || st.tipGlow || st.seam, ph = r.next() * 6;
    this.part(R * 3, 4, (L, n) => {
      const top = n < 12 ? n : Math.round(n * 0.62), und = n - top; about(L, mad(e, UP, -R * 0.3), 0.35, 0.25);
      const prof = f.funnel ? (v) => [R * Math.pow(v, 0.8) + r0 * 0.6, H * v] : (v) => { const a = v * 1.5708; return [R * Math.pow(Math.cos(a), 0.55 + f.deep * 0.4), H * Math.sin(a) - (v < 0.05 ? f.curl * H * 0.35 : 0) + f.peak * R * v ** 6]; }, warp = (v, a) => 1 + (0.05 + 0.13 * g.cut) * Math.cos(a * f.pleat + ph) * (f.funnel ? v : 1 - v) + 0.06 * Math.sin(a * 2 + ph);
      if (n < 6) { dish(L, mad(e, tilt, H * 0.9), tilt, R, n, st, { rag: 0.08, dome: Math.min(1.1, H / R * 0.9), ao: 0.95 }); return; }
      turned(L, e, tilt, 1, prof, top, { C: st.leaf, c0: f.funnel ? st.c0 : st.c1 + 0.08, c1: f.funnel ? st.c1 : st.c0 + 0.22, a0: f.funnel ? 0.6 : 0.95, a1: 1, gloss: clamp(st.gloss + 0.12, 0, 0.7), flex: 0, foot: true, mouth: f.funnel, warp, sides: top > 90 ? 14 : top > 50 ? 10 : top > 26 ? 7 : top > 14 ? 5 : 3, glow: st.tipGlow && !f.funnel ? (v) => (v < 0.02 ? st.tipGlow * 0.8 : 0) : null });
      if (und >= 6 && !f.funnel) { const s = Math.max(5, Math.min(28, und)), b0 = L.n; L.core = null; const S = across(tilt), F = cross(tilt, S), m = L.v(mad(e, tilt, -H * 0.05 + H * 0.3), st.leaf(0.05), 0.3, 0, 0, gl ? gl * 0.9 : 0), rim = prof(0); for (let i = 0; i < s; i++) { const a = -i / s * TAU, w = R * warp(0, a) * 0.985, z = i & 1; L.v(mad(mad2(e, S, Math.cos(a) * w, F, Math.sin(a) * w), tilt, rim[1] + (z ? H * 0.12 : 0)), z ? st.leaf(st.c0) : st.leaf(st.c1 * 0.7), z ? 0.35 : 0.75, 0, 0, 0); } for (let i = 0; i < s; i++) L.t(m, b0 + 1 + i, b0 + 1 + (i + 1) % s); }
    }, { pri: 5 + h });
    if (f.skirt) this.part(R * 0.6, 8, (L, n) => { L.core = null; turned(L, mad(along(P, 0.72), UP, h * 0.03), [0, -1, 0], R * 0.5, (v) => [0.12 + 0.62 * v ** 0.8, v], n, { C: st.leaf, c0: 0.4, c1: st.c1, a0: 0.5, mouth: true, foot: true, sides: clamp(n >> 2, 4, 9), warp: (v, a) => 1 + 0.2 * v * Math.cos(a * 4 + ph), flex: st.flex }); }, { pri: 0.7, max: 60 });
    if (st.dots || f.spots) this.part(0.06, 6, (L, n) => { const c = st.dots ? st.glow : st.leaf(0.95); L.core = null; for (let i = 0; i < n >> 1; i++) { const v = 0.25 + 0.6 * ((i * 0.618) % 1), a = i * GOLD, y = v * 1.5708, S = across(tilt), F = cross(tilt, S), q = R * Math.pow(Math.cos(y), 0.55 + f.deep * 0.4), o = mad2([0, 0, 0], S, Math.cos(a), F, Math.sin(a)), c0 = mad2(e, o, q * 1.01, tilt, H * Math.sin(y) * 1.03 + 0.002), k = R * 0.075 * (1 + Math.sin(i * 5)), T = cross(o, tilt), D = norm(mad(mad(tilt, o, -0.9), T, 0)); if (f.funnel) continue; const A = [mad(c0, D, -k), mad(c0, T, -k), mad(c0, D, k), mad(c0, T, k)].map((z) => L.v(z, c, 1, 0, 0.1, st.dots)); L.q(A[0], A[1], A[2], A[3]); } }, { pri: 0.6, max: 24 });
  },
});

// ---- from parts to triangles
const area = (a) => { let s = 0; for (let i = 1; i < a.p.length; i++) s += Math.hypot(a.p[i][0] - a.p[i - 1][0], a.p[i][1] - a.p[i - 1][1], a.p[i][2] - a.p[i - 1][2]) * (a.r[i] + a.r[i - 1]); return s; };
function gather(seats, K) {                                      // the same crown with fewer, larger seats
  if (seats.length <= K) return seats;
  const on = [seats.reduce((a, b) => (b.s > a.s ? b : a))], far = seats.map(() => 1e9);
  while (on.length < K) { const l = on[on.length - 1]; let b = 0; seats.forEach((s, i) => { const d = Math.hypot(s.p[0] - l.p[0], s.p[1] - l.p[1], s.p[2] - l.p[2]) * Math.sqrt(s.s); if (d < far[i]) far[i] = d; if (far[i] > far[b]) b = i; }); on.push(seats[b]); }
  const sum = on.map((s) => ({ ...s, p: [0, 0, 0], d: [0, 0, 0], W: 0, A: 0, ao: 0, hang: 0 }));
  for (const s of seats) { let b = 0, bd = 1e9; on.forEach((o, i) => { const d = Math.hypot(s.p[0] - o.p[0], s.p[1] - o.p[1], s.p[2] - o.p[2]); if (d < bd) { bd = d; b = i; } }); const q = sum[b], w = s.s * s.s; for (let i = 0; i < 3; i++) { q.p[i] += s.p[i] * w; q.d[i] += s.d[i] * w; } q.W += w; q.ao += s.ao * w; q.hang += (s.hang || 0) * w; }
  return sum.map((q) => ({ ...q, p: q.p.map((v) => v / q.W), d: norm(q.d), ao: q.ao / q.W, s: Math.sqrt(q.W) * 0.94, hang: q.hang / q.W }));
}
function weave(x, n, lod, wood, fat = 1) {
  const L = new Loom({ bend: x.bend, low: 0.5, fat, sink: x.sink || 0.06 }), st = x.st, parts = [], few = lod >= 2, speck = lod > 2;
  const axes = x.axes.filter((a) => (!a.on || a.on[Math.min(lod, 2)]) && (!few || !a.root)); let W = 0; const seats0 = x.seats, crown = x.parts.reduce((s, p) => s + p.w, 0);
  const nw = n * wood; for (const a of axes) { a.fine = a.green || a.soft ? 1 : 2; a._w = Math.sqrt(area(a)) * (a.trunk ? 1.7 : 1) * (a.root ? 0.7 : 1); W += a._w; }
  let thin = 0; for (const a of axes) if (a.fine === 1) thin++; const tight = thin * 4 > n * 0.4;      // many stems for so few triangles: two each, for a wide end costs one more (plantkit.js limb)
  for (const a of axes) parts.push({ wood: true, w: a._w / W * nw, min: speck ? (a.trunk ? 2 : 1) : few ? a.far || (a.trunk ? Math.min(6, n >> 2) : 1) : lod ? a.mid || (a.lvl > 1 ? 1 : tight && a.fine === 1 ? 2 : 3) : a.near || 3, max: a.trunk || a.main ? 1e9 : few ? 7 : lod ? 30 : 90, pri: a.pri ?? (a.trunk ? 9 : a.root ? 0.4 : a.lvl > 1 ? 0.5 : few ? 0.75 : 2), draw: (L, k) => { L.core = null; limb(L, a, a.fine === 1 && tight && k === 3 ? 2 : k, a.st ? a.st : a.soft ? x.softSt : a.green ? x.greenSt : st); } });
  const rest = n - nw, seats = gather(seats0, Math.max(1, (rest * (seats0.length ? 1 : 0) / (few ? 2 : lod ? 5 : 12)) | 0)), A = seats.reduce((s, q) => s + q.s * q.s * (q.plenty ? 3 : 1), 0) + 1e-9, share0 = seats.length ? (crown ? 0.6 : 1) : 0;
  for (const q of seats) parts.push({ w: rest * share0 * q.s * q.s * (q.plenty ? 3 : 1) / A, min: 2, pri: q.pri ?? 1, draw: (L, k) => O[q.organ || x.organ](L, q, k, x) });
  for (const p of x.parts) parts.push({ ...p, w: rest * (1 - share0) * p.w / crown });
  return spend(L, parts, n);
}

// ---- low plants
const LOW = {
  // stems spread from one root to a loose dome
  mound(x) { const { g, r } = x, m = r.int(6, 12), R = lerp(0.35, 0.62, g.wide), r0 = 0.03; x.r0 = 0.08; for (let i = 0; i < m; i++) { const q = Math.sqrt((i + 0.3) / m), a = i * GOLD, p = [Math.sin(a) * q * R + g.sweep * 0.2, lerp(0.9, 0.34, q * q) * r.range(0.85, 1.05), Math.cos(a) * q * R], b = [Math.sin(a) * 0.03, -0.02, Math.cos(a) * 0.03]; x.axis(curve(b, mad(b, UP, p[1] * 0.4), mad2(p, UP, -p[1] * 0.4, ray(a, 0), -q * R * 0.2), p, 5), [r0, r0, r0 * 0.8, r0 * 0.7, r0 * 0.6, r0 * 0.4], { lvl: 1, w: 0.3 }); x.seat(p, norm([Math.sin(a) * q, 1, Math.cos(a) * q]), R * 1.5 / Math.sqrt(m), { ao: lerp(1, 0.75, q) }); } },
  // everything from the ground at once: ferns, agaves
  rosette(x) { const { g } = x; x.r0 = 0.1; x.seat([0, 0, 0], UP, lerp(0.62, 0.85, g.wide), { plenty: 1, stand: 0.35 }); x.organ = x.g.of({ plume: ORGAN.plume, star: ORGAN.star, spikes: ORGAN.spikes, streamer: ORGAN.streamer }, x.q); },
  // arching stems with leaves in ranks
  fountain(x) { const { g, r } = x, m = r.int(4, 8); x.r0 = 0.06; for (let i = 0; i < m; i++) { const a = i * GOLD, o = norm(mad(ray(a, 0), [1, 0, 0], g.sweep * 1.2)), h = r.range(0.7, 1), l = r.range(0.25, 0.65) * lerp(0.7, 1.2, g.wide), b = mad([0, -0.02, 0], o, 0.03), e = mad2(b, o, l, UP, h * lerp(0.95, 0.45, g.droop)), P = curve(b, mad(b, UP, h * 0.7), mad2(b, UP, h * 1.15, o, l * 0.5), e, 9), ax = x.axis(P, P.map((_, j) => 0.018 * (1 - j / 11)), { lvl: 0, w: 0.3, point: true }); x.leaves(ax, { t0: 0.18, t1: 0.98, size: 0.17, n: 12, both: true, w: 0.7 }); if (r.chance(0.5)) x.seat(e, UP, 0.06, { organ: x.st.dots ? 'burst' : 'star', pri: 0.6 }); } },
  // thick paddles growing out of paddles
  paddles(x) { const { g, r, st } = x; x.r0 = 0.08; const go = (p, d, l, k) => { const e = mad(p, d, l), sd = r.next() * 6, F = ray(sd, 0); x.part(l * l * 9, 2, (L, n) => { about(L, mad2(p, d, l * 0.5, F, -l * 0.5), 0.45, 0.15); leaf(L, p, d, facing(d, F), l, l * lerp(0.36, 0.52, g.round), n, { ...st, pk: 0.62, w0: 0.22, sharp: 0.45, curl: 0.12, fold: -0.18 }, 0.07 * Math.sin(sd * 9), lerp(1, 0.8, k / 3)); }); if (!k) { if (r.chance(0.7)) x.seat(e, d, 0.07, { organ: r.chance(0.5) ? 'star' : 'chalice', pri: 0.8 }); return; } const m = r.int(1, 3); for (let i = 0; i < m; i++) go(mad(e, d, -l * 0.12), norm([d[0] + r.gauss() * 0.7, Math.max(0.35, d[1]), d[2] + r.gauss() * 0.7]), l * r.range(0.68, 0.92), k - 1); }; for (let i = 0; i < 2; i++) go([r.gauss() * 0.06, -0.02, r.gauss() * 0.06], norm([r.gauss() * 0.4, 1, r.gauss() * 0.4]), 0.36, 2); },
};
const SHRUB = { mound: [.5, .3, .9, .7, .3, .2, 1, .3, 1.2], rosette: [.6, .9, .3, .2, .4, 1, .2, .2, .9], fountain: [.1, .7, .2, .7, 1, .1, .2, .2, 1], paddles: [1, .1, .8, 0, 0, .2, .5, .1, .8], fiddle: [0, 1, .1, .3, 0, 0, .2, .7, .6], bolt: [.1, 0, .2, .1, 0, .6, .2, 1, .9], sails: [.5, .7, .1, .2, .2, .4, .4, 0, .4], palm: [0, .5, .1, 0, .8, .1, 0, .1, .4], net: [.4, 0, .1, .4, 0, .6, 0, .5, .3], arms: [.3, .1, .8, 0, 0, .4, .3, .4, .3] };

// ---- flowers: a stem or a few, and a head to look at
const HEAD = { open: [1, .5, 1, .3, .3, .9, .4, .3, 1.3], nod: [.1, 1, .5, 1, .2, .1, .3, .1, 1], umbel: [.2, .3, .1, 1, .7, .3, .4, .6, .7], spike: [.5, .7, .2, .4, 1, .4, .3, .2, .7], globe: [.2, 0, .1, .5, .9, .5, .1, 1, .8], lantern: [.4, .3, .7, .6, 0, .3, .9, .5, .8], hood: [.1, .7, .6, .4, .3, 0, 1, .2, .8], whirl: [.3, .8, .3, .2, .5, .3, .1, 1, .8] };
// layered petals round a heart: from closed bud to flat star to bent back, all one shape
function bloom(L, p, d, R, n, x, f, seed, dc = 0) {
  const st = x.st, S = across(d), F = cross(d, S), hn = n >= 70 ? 20 : n >= 34 ? 10 : n >= 14 ? 6 : 0, lay = n >= 60 ? f.lay : 1, pet = n < 24 ? Math.min(f.pet, Math.max(2, (n - hn) >> 1)) : f.pet, per = Math.max(1, ((n - hn) / (pet * lay)) | 0); about(L, mad(p, d, -R * 0.4), 0.3, 0.12);
  for (let j = 0; j < lay; j++) for (let i = 0; i < pet; i++) {
    const a = (i + j * 0.5) / pet * TAU + seed % 6 + 0.12 * f.loose * Math.sin(i * 5.1 + seed), e = f.up + (j ? j * f.step : 0) + 0.15 * f.loose * Math.sin(i * 3.3), o = mad2([0, 0, 0], S, Math.cos(a), F, Math.sin(a)), tw = f.twist, o2 = mad2([0, 0, 0], S, Math.cos(a + tw), F, Math.sin(a + tw)), q = norm(mad2([0, 0, 0], o2, Math.cos(e), d, Math.sin(e))), len = R * (1 - j * 0.24) * (1 + 0.12 * f.loose * Math.sin(i * 7.7)), wid = Math.min(len * 0.5, len * f.wid * 4.6 / pet) * (pet < f.pet ? 1.4 : 1);
    leaf(L, mad(p, o, R * 0.06), q, norm(mad(d, q, -dot(d, q))), len, wid, per, f.st, dc + j * 0.12 + (i & 1 ? 0.05 : 0), 1);
  }
  if (!hn) return; L.core = null; const c = mad(p, d, R * 0.04);
  if (f.heart === 'stamens' && hn >= 10) { const m = (hn / 2) | 0; for (let i = 0; i < m; i++) { const a = i * GOLD, q = norm(mad2(d, S, Math.cos(a) * 0.5, F, Math.sin(a) * 0.5)), e = mad(c, q, R * f.hs * 2.2), w = R * 0.035, T = across(q); const g = st.heart || 0, k0 = st.bloom(0.7), b0 = L.v(mad(e, T, -w), st.bloom(1), 1, st.flex, 0.2, g), b1 = L.v(mad(e, T, w), st.bloom(1), 1, st.flex, 0.2, g), b2 = L.v(mad(e, q, w * 2.4), st.bloom(1), 1, st.flex, 0.2, g); L.t(L.v(c, k0, 0.6), b1, b0); L.t(b0, b1, b2); } return; }
  turned(L, c, d, R * f.hs * 2, (v) => [f.hs2 * Math.sin(Math.min(1, v * 0.9 + 0.1) * 3.14), v * 0.8 - 0.1], hn, { C: st.bloom, c0: 0.45, c1: 1, a0: 0.6, gloss: 0.3, sides: hn >= 20 ? 5 : hn >= 10 ? 4 : 3, glow: st.heart ? (v) => st.heart * (0.35 + 0.65 * v) : null });
}
function flower(x) {
  const { g, r, st, spec } = x, own = heads[spec.form], kind = own ? (g.of(HEAD, r), x.stance = spec.form) : (x.stance = g.of(HEAD, r)), q = x.q, C = spec.colors, hue = q.chance(0.75) ? q.range(0.7, 1) : q.range(0.25, 0.6), inv = q.chance(0.3), p0 = shift(mix(C.b, C.glow, hue), { l: q.gauss() * 0.05 }), deep = shift(mix(p0, C.a, 0.45), { l: -0.14, c: 1.1 }), P = [deep, p0, shift(p0, { l: 0.05, c: 0.95 }), shift(p0, { l: 0.12, c: 0.65 })];
  const pst = { ...st, leaf: ramp(inv ? [P[3], P[2], P[1], P[0]] : P), c0: 0.08, c1: 0.85, a0: 0.62, w0: 0.2, pk: lerp(0.42, 0.72, q.next()), sharp: lerp(1.2, 0.4, g.round), fold: lerp(-0.1, 0.35, q.next()), rim: q.range(0, 0.22), flex: 0.12, gloss: g.gloss * 0.35, curl: lerp(0.7, -1.2, clamp(g.droop * 0.6 + q.next() * 0.5, 0, 1)), tipGlow: st.tipGlow ? 0.8 : 0, vein: st.vein ? 0.9 : 0 };
  const f = { st: pst, pet: q.pick([[3, 5, 5, 8], [4, 6, 6, 8]][g.order > 0.55 ? 1 : 0]) + (g.many > 0.7 ? 3 : 0), lay: q.chance(0.35 + g.swell * 0.4) ? 2 : 1, up: lerp(0.95, -0.1, q.next()), step: 0.4, loose: 1 - g.order, wid: lerp(0.36, 0.62, g.round), twist: 0, heart: q.chance(0.5) ? 'stamens' : 'bead', hs: q.range(0.12, 0.24), hs2: q.range(0.4, 0.62) };
  x.r0 = 0.05; const solo = own || kind === 'open' || kind === 'nod' || kind === 'whirl' || kind === 'hood' || kind === 'lantern', k = kind === 'spike' || kind === 'globe' || kind === 'umbel' ? r.int(1, 3) : r.chance(0.35 + g.many * 0.4) ? r.int(2, kind === 'lantern' ? 2 : 4) : 1;
  const stems = own ? Math.min(k, 2) : k, R = lerp(0.24, 0.4, g.wide) * (own ? (k > 1 ? 1.05 : 1.3) : k > 1 ? 0.75 : 1), nod = kind === 'nod' || kind === 'lantern' ? 1 : 0;
  for (let i = 0; i < stems; i++) {
    const a = i * GOLD + r.next(), o = g.sweep > 0.45 ? norm([1, 0, r.gauss() * 0.4]) : ray(a, 0), h = i ? r.range(0.5, 0.82) : 1, l = (nod ? 0.24 : 0.1 + 0.18 * g.sweep) * r.range(0.7, 1.2) + (i ? 0.13 : 0), b = mad([0, -0.03, 0], o, i ? 0.02 : 0), top = nod ? h * 0.8 : h * (solo ? 0.84 : 0.7), e = mad2(b, o, l, UP, top), pts = nod ? curve(b, mad(b, UP, h * 0.75), mad2(b, UP, h * 1.12, o, l * 0.35), e, 9) : curve(b, mad2(b, UP, top * 0.4, o, -l * 0.3), mad2(e, UP, -top * 0.3, o, -l * 0.2), e, 7), rr = 0.014 + 0.012 * g.swell, ax = x.axis(pts, pts.map((_, j) => rr * (1.25 - 0.55 * j / pts.length)), { lvl: 0, w: 0.5, tone: 0.8, far: 1, pri: i ? 0.8 : 9 }), sd = r.u32(), RR = R * (i ? r.range(0.65, 0.9) : 1), td = heading(pts, 1), dc = i ? r.range(-0.06, 0.06) : 0;
    ax.green = true;
    if (own) own(x, { e, o, t: td, R: RR, pst, f, q: new Rng(spec.seed, 'head') });
    if (kind === 'open') { const d = norm(mad2(UP, o, 0.55, td, 0.4)); x.part(RR * 6, 4, (L, n) => bloom(L, e, d, RR, n, x, f, sd, dc)); }
    if (kind === 'nod') { const d = norm(mad([0, 0, 0], mad([0, 1, 0], o, -0.35), -1)), ff = { ...f, up: lerp(0.65, 1.15, f.loose), lay: 1, wid: f.wid * 1.15, st: { ...pst, curl: lerp(-0.7, -1.7, q.next() * 0.5) } }; x.part(RR * 6, 4, (L, n) => bloom(L, e, d, RR * 1.05, n, x, ff, sd, dc)); }
    if (kind === 'whirl') { const d = norm(mad(UP, o, 0.6)), ff = { ...f, pet: f.pet + 3, twist: 0.95, lay: 2, up: 0.25, step: 0.55, wid: f.wid * 1.1, heart: 'bead' }; x.part(RR * 6, 4, (L, n) => bloom(L, e, d, RR, n, x, ff, sd, dc)); }
    if (kind === 'hood') { const d = norm(mad(o, UP, 0.25)), S = across(o); x.part(RR * 6, 4, (L, n) => { about(L, e, 0.25, 0.1); const m = n >= 30 ? 5 : n >= 12 ? 3 : 2, hn = n >= 40 ? 10 : 0, per = ((n - hn) / m) | 0, T = [[norm(mad(UP, o, 0.35)), 1.25, 0.5, -1.5, 0.12], [norm(mad(o, UP, -0.75)), 1.1, 0.46, -0.7, 0], [norm(mad2(S, UP, 0.55, o, 0.35)), 1, 0.3, -0.5, 0.05], [norm(mad2([0, 0, 0], S, -1, mad(o, UP, 1.5), 0.35)), 1, 0.3, -0.5, 0.05], [norm(mad(o, UP, 0.25)), 0.55, 0.2, 0.9, 0.3]]; for (let j = 0; j < m; j++) { const t = T[j]; leaf(L, e, t[0], norm(mad(j ? UP : mad([0, 0, 0], o, -1), t[0], -dot(j ? UP : mad([0, 0, 0], o, -1), t[0]))), RR * t[1], RR * t[2], per, { ...pst, curl: t[3], fold: 0.3 }, t[4] + dc); } if (hn) turned(L, mad(e, d, RR * 0.1), d, RR * 0.4, (v) => [0.3 * Math.sin(v * 3.1), v], hn, { C: st.bloom, c0: 0.7, c1: 1, sides: 4, glow: st.heart ? () => st.heart : null }); }); }
    if (kind === 'lantern') { const len = RR * 1.5, d = [0, -1, 0]; x.part(RR * 6, 4, (L, n) => { about(L, mad(e, UP, -len * 0.5), 0.55, 0.15); const hn = n >= 44 ? 16 : 0; turned(L, mad(e, UP, 0.02), d, len, (v) => [0.42 * f.wid * 1.9 * Math.pow(Math.sin(Math.min(1, v * 0.86 + 0.02) * 3.14), 0.6), v], n - hn, { C: pst.leaf, c0: 0.1, c1: 0.9, a0: 0.7, gloss: 0.2, flex: 0.1, mouth: n > 24, sides: n > 70 ? 12 : n > 40 ? 10 : 0, col: n > 40 ? (v, a) => pst.leaf(lerp(0.12, 0.85, v) - (Math.cos(a * (n > 70 ? 6 : 5)) < 0 ? 0.42 : 0)) : null, warp: (v, a) => 1 + (n > 40 ? 0.2 : 0) * Math.cos(a * (n > 70 ? 6 : 5)) * (0.4 + v), glow: st.k !== undefined ? (v) => 0.35 * v : null }); if (hn) turned(L, mad(e, UP, -len * 0.5), d, len * 0.62, (v) => [0.17 * Math.sin(v * 3.1), v], hn, { C: st.bloom, c0: 0.8, c1: 1, sides: 4, flex: 0.1, glow: st.heart ? () => st.heart : null }); }); }
    if (kind === 'umbel' || kind === 'globe') { const m = kind === 'globe' ? 26 : 15, S = across(td), F = cross(td, S); x.part(RR * 5, 4, (L, n) => { about(L, e, 0.5, 0.2); const c = clamp((n / 4) | 0, 2, m), per = Math.max(1, (n / c | 0) - 1), fat = Math.sqrt(m / c); for (let j = 0; j < c; j++) { const v = (j + 0.5) / c, h1 = kind === 'globe' ? 1 - 1.8 * v : Math.cos(v * 1.15), c1 = Math.sqrt(1 - h1 * h1), a1 = j * GOLD, dd = norm(mad2(mad([0, 0, 0], td, h1), S, Math.cos(a1) * c1, F, Math.sin(a1) * c1)), t = mad(e, dd, RR * (0.82 + 0.12 * Math.sin(j * 4.4))), w = RR * 0.022 * fat, T1 = across(dd), k1 = RR * lerp(0.13, 0.24, g.round) * fat; L.t(L.v(mad(e, T1, -w), st.leaf(0.4), 0.6), L.v(mad(e, T1, w), st.leaf(0.4), 0.6), L.v(t, st.leaf(0.7), 1, 0.08)); const gl = st.heart && j % 3 === 0 ? st.heart * 0.8 : 0, C1 = (z) => (gl ? st.glow : pst.leaf(z)); if (per >= 3) { const F1 = cross(dd, T1); for (let z = 0; z < 3; z++) { const a2 = z / 3 * TAU + j, q = mad2([0, 0, 0], T1, Math.cos(a2), F1, Math.sin(a2)), w1 = mad2([0, 0, 0], T1, -Math.sin(a2), F1, Math.cos(a2)), h1 = mad2(t, q, k1 * 0.5, dd, k1 * 0.3); L.t(L.v(mad(t, dd, -k1 * 0.15), C1(0.1), 0.75, 0.1, 0, gl), L.v(mad2(h1, w1, k1 * 0.42, q, k1 * 0.3), C1(0.75), 1, 0.12, 0, gl), L.v(mad2(h1, w1, -k1 * 0.42, q, k1 * 0.75), C1(0.95), 1, 0.12, 0, gl)); } } else leaf(L, mad(t, dd, -k1 * 0.6), dd, T1, k1 * 2, k1 * 0.9, Math.min(2, per), pst); } }); }
    if (kind === 'spike') { const m = 34, up = h * 0.98; x.part(RR * 5, 4, (L, n) => { const c = clamp((n / 3) | 0, 2, m), per = Math.max(2, (n / c) | 0), fat = Math.pow(m / c, 0.6), T1 = mad(e, UP, up - e[1]); for (let j = 0; j < c; j++) { const v = (j + 0.3) / c, t = v < 0.45 ? along(pts, lerp(0.55, 1, v / 0.45)) : mix3(e, T1, (v - 0.45) / 0.55), a1 = j * GOLD, s1 = 0.15 * (1 - 0.72 * v) * lerp(0.8, 1.3, g.wide) * fat, dd = norm([Math.sin(a1) + g.sweep * 0.6, lerp(0.1, 0.9, v) - g.droop * 0.5, Math.cos(a1)]); about(L, mad(t, dd, -s1), 0.3, 0.1); leaf(L, t, dd, facing(dd), s1 * 1.1, s1 * lerp(0.2, 0.34, g.round), per, { ...pst, tipGlow: st.heart && j % 4 === 0 ? 1.2 : 0, curl: 0.8 }, 0.25 * v - 0.1); } }); x.axis([e, mad(e, UP, up - e[1])], [rr * 0.7, rr * 0.2], { lvl: 1, w: 0.2, tone: 0.8 }); }
    if (i === 0 || r.chance(0.5)) x.leaves(ax, { t0: 0.14, t1: 0.52, size: 0.23, n: 3, both: r.chance(0.5), w: 0.35, pri: 0.7, taper: 0.4 });
  }
  const m = r.int(3, 6), ll = r.range(0.24, 0.46), el = r.range(0.15, 0.9); x.part(0.9, 2, (L, n) => { about(L, [0, -0.1, 0], 0.2, 0); const c = clamp(n >> 1, 1, m), per = (n / c) | 0; for (let i = 0; i < c; i++) { const a = i / c * TAU + 2 + 0.3 * Math.sin(i * 5), d = ray(a, el + 0.2 * Math.sin(i * 3)); leaf(L, [Math.sin(a) * 0.02, 0, Math.cos(a) * 0.02], d, facing(d), ll * (1 + 0.2 * Math.sin(i * 4)), ll * Math.max(0.12, st.slim), per, { ...st, curl: -1 }, 0, 0.9); } }, { pri: 0.5 });
}

// ---- fungi
const FUNGUS = { caps: [.6, .4, .5, .6, .1, .1, 1, .2, 1.6], shelf: [.7, .2, .3, .2, .5, .3, 1, .1, .7], coral: [0, .9, .2, .3, .2, .3, .4, 1, .9], puffs: [1, .3, .9, .5, .1, .2, .6, .1, .8], goblets: [.3, .7, 1, .3, .2, .4, .4, .2, .9], veil: [.1, .5, .2, 1, .3, .1, .3, .1, .8] };
function fungus(x) {
  const { g, r, st } = x, k0 = g.of(FUNGUS, r), k = x.stance = k0 === 'puffs' && x.spec.size > 0.9 ? r.pick(['goblets', 'veil', 'coral', 'shelf']) : k0; x.r0 = 0.08; if (x.spec.size > 1.4) x.more = clamp(x.spec.size * 0.6, 1, 2.2); if (fungi[x.spec.form]) { x.stance = x.spec.form; return fungi[x.stance](x); } if (k === 'caps') return S.caps(x);
  if (k === 'goblets') { const f = { ...x.capForm(), funnel: true, deep: r.range(0.6, 1.5), wide: r.range(0.2, 0.34), skirt: false, spots: false }, m = r.int(1, 5); for (let i = 0; i < m; i++) { const a = i * GOLD, q = i ? r.range(0.08, 0.2) : 0; x.cap([Math.sin(a) * q, -0.03, Math.cos(a) * q], i ? r.range(0.35, 0.8) : 1, f, [Math.sin(a) * q, 0, Math.cos(a) * q]); } return; }
  if (k === 'veil') { const f = { ...x.capForm(), deep: r.range(0.7, 1.3), wide: r.range(0.16, 0.26), funnel: false, skirt: false }, m = r.int(1, 3); for (let i = 0; i < m; i++) { const a = i * GOLD, q = i ? r.range(0.14, 0.24) : 0, h = i ? r.range(0.45, 0.8) : 1, p = [Math.sin(a) * q, -0.03, Math.cos(a) * q], ph = r.next() * 6, R = f.wide * h; x.cap(p, h, f); x.part(R * 4, 10, (L, n) => { about(L, mad(p, UP, h * 0.4), 0.3, 0); const c = n > 40 ? 9 : n > 20 ? 6 : 3; for (let j = 0; j < c; j++) { const a1 = j / c * TAU + ph, o = ray(a1, 0); leaf(L, mad2(p, o, R * 0.62, UP, h * 0.82), norm(mad([0, -1, 0], o, 0.55)), o, h * 0.62 * (0.85 + 0.2 * Math.sin(j * 5)), R * 3.6 / c, (n / c) | 0, { ...st, curl: 0.45, pk: 0.75, w0: 0.45, sharp: 0.4, fold: 0.2, c0: st.c1, c1: st.c0 + 0.25, flex: 0.15, vein: 0 }, 0.06 * (j & 1), 0.95); } }); } return; }
  if (k === 'coral') { x.wood = 0.94; x.more = clamp(x.spec.size * 1.1, 1, 3.4); const go = (p, d, l, w, lv) => { const m = mad(p, d, l * 0.5), e = mad(m, norm([d[0] + r.gauss() * 0.3, d[1] + 0.35, d[2] + r.gauss() * 0.3]), l * 0.55); x.axis([p, m, e], [w, w * 0.9, w * (lv ? 0.8 : 0.5)], { lvl: lv > 1 ? 0 : 1, w: 0.5, soft: true, mid: x.more > 1.6 ? 6 : 0, point: !lv, tone: 0.2 + 0.25 * (2 - lv) }); if (!lv) { if (st.heart) x.dot(e, w * 1.1); return; } const n = lv > 1 && r.chance(0.4) ? 3 : 2, a0 = r.next() * 6; for (let i = 0; i < n; i++) go(e, norm(mad(d, ray(a0 + i / n * TAU, 0.15), r.range(0.45, 0.8))), l * r.range(0.6, 0.85), w * 0.78, lv - 1); }; const m = r.int(2, 3); for (let i = 0; i < m; i++) go(mad([0, -0.03, 0], ray(i * GOLD, 0), 0.05), norm(mad(UP, ray(i * GOLD, 0), 0.5)), i ? r.range(0.25, 0.38) : 0.42, lerp(0.034, 0.06, g.swell), 2); return; }
  if (k === 'puffs') { const m = r.int(3, 5), sq = r.range(0.7, 1.15), rib = r.int(5, 6); for (let i = 0; i < m; i++) { const s = i ? r.range(0.14, 0.34) : 0.5, a = i * GOLD, q = i ? 0.34 * Math.sqrt(i / m) + 0.2 : 0, p = [Math.sin(a) * q, -0.03, Math.cos(a) * q], d = norm([Math.sin(a) * q * 0.7, 1, Math.cos(a) * q * 0.7]); x.part(i ? s * s * 6 : 3, 6, (L, n) => { about(L, mad(p, d, s * 0.7), 0.3, 0.3); turned(L, p, d, s * 2, (v) => [0.5 * sq * Math.pow(Math.sin(Math.min(0.97, v * 0.93 + 0.05) * 3.14), 0.62), v < 0.97 ? v : 0.9], n, { C: st.leaf, c0: st.c0 + 0.1, c1: st.c1 + 0.1, a0: 0.5, gloss: st.gloss, warp: (v, a1) => 1 + 0.07 * Math.cos(a1 * rib), foot: n > 16, col: (v, a1) => (v >= 1 ? (st.heart ? st.glow : st.leaf(0)) : st.leaf(lerp(st.c0, st.c1 + 0.1, v) + 0.13 * Math.cos(a1 * rib) + (v > 0.8 ? 0.25 : 0))), sides: n > 60 ? rib * 2 : n > 34 ? 8 : 0, glow: st.heart ? (v) => (v >= 1 ? st.heart : 0) : null }); }); } return; }
  // shelves up a dead stem
  const T = x.trunk(0.96, 0.1, 0.05, { plain: true, n: 7 }), m = r.int(5, 9), side = r.next() * 6; for (let i = 0; i < m; i++) { const t = lerp(0.12, 0.97, i / (m - 1)), p = along(T.p, t), a = side + r.gauss() * 1.1 + (g.order > 0.5 ? i * Math.PI : 0), o = ray(a, 0.12), R = lerp(0.36, 0.17, t) * r.range(0.8, 1.2), dc = r.range(-0.1, 0.1); x.part(R * 3, 2, (L, n) => { about(L, mad(p, UP, -R), 0.6, 0.1); leaf(L, mad(p, o, 0.03), o, facing(o), R, R * 0.72, n, { ...st, pk: 0.55, w0: 0.4, sharp: 0.35, curl: 0.5, fold: 0.12, rim: 0.2, c0: 0.05, tipGlow: st.tipGlow, vein: 0 }, dc, 1); }); }      // one leaf, seen from both sides. A second one laid under it crossed it when they swayed, and flickered
}

// ---- the small and many
const TUFT = { blades: [.6, .6, .5, .3, 1, .2, .4, .3, 1.4], heads: [.2, .2, .5, .5, 1, .2, .3, .5, .9], clover: [.6, .5, .5, .2, 0, .1, 1, .1, .9], needles: [.3, 0, 0, 0, .1, 1, 0, .6, .9], curls: [0, 1, .2, .3, 0, 0, .3, .8, .8], mist: [0, .3, .1, 1, .3, .1, .1, .3, 1] };
function tuft(x) {
  if (x.spec.order) { x.stance = 'order'; return orderTuft(x); }
  const { g, r, st } = x, k = x.stance = g.of(TUFT, r), m = { blades: 12, heads: 11, clover: 4, needles: 7, curls: 8, mist: 12 }[k], wide = lerp(0.5, 1.15, g.wide), sd = r.next() * 6, col = { ...st, c0: 0.02, a0: 0.45, flex: 0.05, w0: 0.5, fold: 0, vein: 0, tipGlow: st.tipGlow * 0.7 }; x.r0 = 0.15 * wide;
  x.part(1, 2, (L, n) => {
    about(L, [0, -0.6, 0], 0.55, 0); const cost = k === 'needles' || k === 'curls' ? 3 : 2, c = k === 'clover' ? clamp((n / (n < 12 ? 3 : 6)) | 0, 1, m) : clamp((n / cost) | 0, Math.min(3, n), m), fat = Math.min(2.2, Math.sqrt(m / c)), per = Math.max(1, (n / c) | 0);
    for (let i = 0; i < c; i++) {
      const v = c > 1 ? i / (c - 1) : 0, a = i * GOLD + sd, q = Math.sqrt(v), h = lerp(1, 0.62, v) * (0.86 + 0.14 * Math.sin(i * 7.3)) * (i ? 1 : 1.02), lean = (0.12 + 0.75 * q * wide) * lerp(0.7, 1.1, g.droop), p = [Math.sin(a) * q * 0.16 * wide, -0.04, Math.cos(a) * q * 0.16 * wide], d = norm([Math.sin(a) * lean + g.sweep * 0.7, 1, Math.cos(a) * lean]), dc = 0.14 * Math.sin(i * 4.7), u = facing(d);
      if (k === 'blades') leaf(L, p, d, u, h * 1.1, 0.05 * fat * lerp(0.8, 1.7, g.round), Math.min(per, 3), { ...col, pk: 0.45, sharp: 0.9, curl: -lerp(0.4, 1.5, g.droop) }, dc);
      else if (k === 'curls') { const q0 = norm([d[0] * 0.5, 1, d[2] * 0.5]), e = mad(p, q0, h * 0.92), o = norm([Math.sin(a) + g.sweep, 0.45, Math.cos(a)]); if (per > 2) L.t(L.v(mad(p, across(q0), -0.03 * fat), st.leaf(0), 0.45), L.v(mad(p, across(q0), 0.03 * fat), st.leaf(0), 0.45), L.v(mad(e, q0, 0.02), st.leaf(0.5), 0.9, 0.03)); leaf(L, per > 2 ? e : p, per > 2 ? o : q0, facing(per > 2 ? o : q0), h * (per > 2 ? 0.5 : 1.1), 0.06 * fat, Math.min(2, per), { ...col, w0: 0, c0: per > 2 ? 0.45 : 0, a0: per > 2 ? 0.8 : 0.45, pk: 0.5, curl: per > 2 ? -2.2 : -0.6 }, dc); }
      else if (k === 'needles') { if (per >= 3) shard(L, p, d, h, 0.06 * fat, 3, { C: st.leaf, c0: 0.05, c1: 0.95, a0: 0.4, gloss: 0.7, sides: 3, glow: st.vein * 0.4, gc: st.glow, seed: i + sd }); else leaf(L, p, d, u, h, 0.07 * fat, per, { ...col, gloss: 0.7 }, dc); }
      else if (k === 'clover') { if (n < 6) { dish(L, [0, 0.55, 0], UP, 0.42 * wide + 0.1, n, st, { rag: 0.25, dome: 0.9, dc: 0.02 }); break; } const hh = h * lerp(1, 0.45, v), e = mad(p, d, hh); if (per >= 6) L.t(L.v(mad(p, across(d), -0.035), st.leaf(0.05), 0.5), L.v(mad(p, across(d), 0.035), st.leaf(0.05), 0.5), L.v(e, st.leaf(0.3), 0.8, 0.03)); dish(L, e, norm(mad(UP, d, 0.8)), 0.24 * fat * lerp(0.85, 1.25, g.round), per >= 6 ? per - 1 : 3, st, { rag: 0.12, dome: per >= 6 ? -0.3 : 0.5, az: a, dc: dc + 0.05 }); }
      else { const lit = (st.dots || st.tipGlow) && i % 3 === 0; leaf(L, p, d, u, h * 1.08, (k === 'mist' ? 0.032 : 0.06) * fat * (1 + 0.25 * Math.sin(i * 5.7)), Math.min(per, 2), { ...col, w0: 0, pk: k === 'mist' ? 0.7 : 0.8, curl: -lerp(0.2, 1, g.droop), c0: 0, c1: 1, a0: 0.4, tipGlow: lit ? 0.8 : 0 }, dc * 0.6); }
    }
  });
}
const REED = { cat: [.6, .8, .6, .2, .4, .2, .7, .2, 1], plume: [.1, .6, .2, .7, 1, 0, .2, .2, 1], parasol: [.7, .9, .4, .4, 0, .3, .5, .3, .9], flagged: [.2, .5, .3, .2, 1, .3, .2, .2, .8], curl: [0, 1, .2, .4, 0, 0, .2, .8, .8], beads: [.3, .3, .5, .7, .1, .7, .1, 1, .8] };
function reed(x) {
  const { g, r, st, spec } = x, k = x.stance = g.of(REED, r), m = r.int(3, 6) + 1, wide = lerp(0.16, 0.36, g.wide), sd = r.next() * 6; x.r0 = wide * 0.4; const H = Array.from({ length: 7 }, (_, i) => (i ? r.range(0.5, 0.96) : 1));
  // what sets one world's reeds apart: how far they bow, what their heads are coloured with, how large, how many to a stem, how much leaf at the foot
  const q = new Rng(spec.seed, 'reed'), bow = q.range(0.02, 0.34) * lerp(0.6, 1.3, g.droop), C = q.chance(0.55) ? st.bloom : st.leaf, big = q.range(0.8, 1.45), few = q.int(1, 3), blades = q.range(0.35, 0.8), wood = q.chance(0.3) ? st.bark : null, dome = q.range(-0.4, 0.6), lit = st.dots || st.tipGlow ? 1.1 : 0, sty = { ...st, c0: 0.08, a0: 0.5, flex: 0.05, fold: 0, vein: 0, tipGlow: 0 }, hs = { ...sty, leaf: C, c0: 0.35, c1: 0.95, a0: 0.75 };
  x.part(1, 2, (L, n) => {
    const c = n < 12 ? 3 : Math.min(m, Math.max(3, Math.round(n / (k === 'curl' || k === 'plume' ? 16 : 11)))), per = Math.max(1, (n / c) | 0), fat = Math.sqrt(m / c) * (n < 12 ? 1.7 : n < 34 ? 1.25 : 1), hd = { cat: 0.8, plume: 0.72, parasol: 0.96, flagged: 0.97, curl: 0.86, beads: 0.97 }[k];
    for (let i = 0; i < c; i++) {
      const a = i * GOLD + sd, z = i ? wide * Math.sqrt(i / m) : 0, o = norm([Math.sin(a) + g.sweep * 1.5, 0, Math.cos(a)]), p = [Math.sin(a) * z, -0.03, Math.cos(a) * z], h = H[i] * hd, b = bow * h * (i ? 1 : 0.45), at = (t) => [p[0] + o[0] * (b * t * t + z * 0.35 * t), p[1] + (h + 0.03) * t * (1 - 0.1 * bow * t), p[2] + o[2] * (b * t * t + z * 0.35 * t)], e = at(1), d = norm([e[0] - at(0.8)[0], e[1] - at(0.8)[1], e[2] - at(0.8)[2]]), w = 0.013 * fat, gl = lit && i % 2 === 0 ? lit : 0, dc = 0.1 * Math.sin(i * 3.1);
      about(L, mad(e, o, -0.3), 0.35, 0); let left = per;
      if (per < 5) { strip(L, [at(0), e], w * 1.6, 0, st, 0.05, 0.6); left--; } else { strip(L, [at(0), at(0.52), e], w * 1.5, w * 0.6, st, 0.05, 0.65); left -= k === 'beads' && n < 34 ? 4 : 3; }
      const foot = per >= 10 ? 3 : per >= 7 ? 2 : 0; left -= foot; about(L, mad(e, o, -0.12), 0.4, 0.1);
      if (left < 1) continue;
      if (left < 3 || ((k === 'cat' || k === 'curl') && left < 6 + (k === 'cat'))) { const s1 = { cat: [0.24, 0.036], plume: [0.36, 0.06], parasol: [0.15, 0.13], flagged: [0.26, 0.045], curl: [0.24, 0.075], beads: [0.2, 0.045] }[k], y = k === 'parasol' ? o : k === 'flagged' ? norm(mad(o, UP, 0.2)) : k === 'curl' ? norm(mad(o, UP, -0.45)) : d; leaf(L, k === 'beads' || k === 'parasol' ? mad(e, y, -s1[0] * 0.5) : e, y, k === 'parasol' ? UP : facing(y, o), s1[0] * big, s1[1] * big * fat, Math.min(left, 4), { ...hs, pk: 0.5, tipGlow: gl }, dc); }
      else if (k === 'cat') { const l = 0.17 * big, s = 0.1 * lerp(0.8, 1.3, g.swell) * fat; turned(L, mad(e, d, -0.02), d, l, (v) => [s * Math.pow(Math.sin(Math.min(0.97, v * 0.9 + 0.07) * 3.14), 0.4), v], Math.max(6, left - 1), { C: wood || C, c0: 0.35, c1: 0.75, a0: 0.7, flex: 0.03, sides: 3, col: gl ? (v) => (v > 0.4 && v < 0.8 ? st.glow : (wood || C)(0.4)) : null, glow: gl ? (v) => (v > 0.4 && v < 0.8 ? gl * 0.8 : 0) : null }); strip(L, [mad(e, d, l * 0.8), mad2(e, d, l + 0.09, o, 0.02)], w * 0.6, 0, st, 0.6, 0.9); }
      else if (k === 'plume') { const y = norm(mad2(d, o, 0.35 + bow, UP, 0.1)); frond(L, e, y, facing(y, UP), 0.32 * big, 0.085 * big * fat, left, { ...hs, curl: -lerp(0.5, 1.5, g.droop), cut: 0.9, rake: 1.2, sag: 0.35, bare: 0.02, pk: 0.35, tipGlow: gl * 0.7 }, dc); }
      else if (k === 'parasol') { const f = clamp((left / 5) | 0, 1, few), s = (left / f) | 0; for (let j = 0; j < f; j++) dish(L, j ? at(1 - j * 0.17) : e, norm(mad(UP, d, 0.8)), 0.115 * big * fat * (f > 1 ? 0.75 + j * 0.28 : 1), s, { ...hs, c0: 0.4, c1: 0.9 }, { rag: g.cut > 0.5 && s > 5 ? 0.4 : 0.12, dome, az: a + j, lobes: 0, glow: gl * 0.6, dc }); }
      else if (k === 'curl') { const N = clamp((left + 2) >> 2, 2, 4), R = 0.1 * big, W = 0.05 * big * fat, z1 = across(o), e0 = at(0.94), B = [0.5, 1, 0.85, 0.6]; let pr = -1; for (let j = 0; j <= N; j++) { const t = j / N, an = t * 3.7, v = R * (1 - t * 0.35), c1 = mad2(mad(e0, o, R), o, -Math.cos(an) * v, UP, Math.sin(an) * v * 1.2), out = norm(mad2([0, 0, 0], o, -Math.cos(an), UP, Math.sin(an))); if (j === N) { const q1 = L.v(c1, C(0.95), 1, 0.05, 0, gl); L.t(pr, pr + 1, q1); L.t(pr + 1, pr + 2, q1); break; } const w1 = W * B[Math.round(t * 3)], cl = C(lerp(0.35, 0.8, t) + dc), i0 = L.v(mad2(c1, z1, -w1, out, -w1 * 0.7), cl, 0.8, 0.05); L.v(c1, C(lerp(0.5, 0.95, t) + dc), 1, 0.05, 0, gl * t); L.v(mad2(c1, z1, w1, out, -w1 * 0.7), cl, 0.8, 0.05); if (pr >= 0) { L.q(pr, pr + 1, i0 + 1, i0); L.q(pr + 1, pr + 2, i0 + 2, i0 + 1); } pr = i0; } }
      else if (k === 'beads') { const f = clamp((left / 4) | 0, 1, few + 1), s = Math.min(8, (left / f) | 0); for (let j = 0; j < f; j++) { const s1 = 0.036 * big * fat * (1 - j * 0.1), v = j ? at(1 - j * 0.12) : e, F = [mad(v, UP, -s1), mad(v, o, s1 * 0.75), mad(v, across(o), s1 * 0.75), mad(v, o, -s1 * 0.75), mad(v, across(o), -s1 * 0.75), mad(v, UP, s1 * 1.4)].map((y, z1) => L.v(y, gl ? st.glow : C(0.45 + z1 * 0.1), z1 ? 1 : 0.7, 0.02, 0.3, gl)); if (s >= 8) for (let z1 = 0; z1 < 4; z1++) { const n1 = (z1 + 1) % 4; L.t(F[0], F[1 + n1], F[1 + z1]); L.t(F[5], F[1 + z1], F[1 + n1]); } else { L.q(F[0], F[1], F[5], F[3]); L.q(F[0], F[2], F[5], F[4]); } } }
      else { const f = clamp((left / 3) | 0, 1, few), s = Math.min(6, (left / f) | 0); for (let j = 0; j < f; j++) { const y = norm(mad2([0, 0, 0], o, 1, UP, 0.25 - j * 0.1)); leaf(L, j ? at(1 - j * 0.13) : e, y, facing(y), 0.26 * big * (1 - j * 0.12), 0.036 * big * fat, s, { ...hs, curl: -lerp(0.4, 1.5, g.droop), pk: 0.35, w0: 0.5, tipGlow: gl }, dc + j * 0.05); } }
      if (foot) { const o2 = ray(a + 1.3, 0), y = norm(mad(UP, o2, 0.32)); about(L, mad(p, UP, -0.5), 0.45, 0); leaf(L, mad(p, o2, 0.02), y, facing(y), blades * H[i], 0.026 * fat * lerp(0.8, 1.5, g.round), foot, { ...sty, w0: 0.3, pk: 0.4, curl: -lerp(0.5, 1.4, g.droop) }, dc * 0.6); }
    }
  });
}
const KELP = { ribbons: [.3, 1, .2, .6, .7, .2, .4, .1, 1.1], feather: [.1, .9, .2, .3, .8, .1, .3, .3, 1], bladder: [.3, .7, .8, .4, 0, .3, .8, .5, 1], hands: [.4, .6, .5, .3, .2, .5, .5, .6, .8], wire: [0, .4, .1, .5, .2, .5, .1, 1, .7] };
function kelp(x) {
  const { g, r, st } = x, k = x.stance = g.of(KELP, r), m = k === 'ribbons' ? r.int(4, 7) : r.int(1, 4); x.r0 = 0.04; st.c0 = 0.05; st.fold = 0;
  for (let i = 0; i < m; i++) {
    const a = i * GOLD + r.next(), h = i ? r.range(0.5, 0.92) : 1, ph = r.next() * 6, w = r.range(0.06, 0.15), P = [], n0 = 14, q0 = i ? 0.05 : 0; for (let j = 0; j <= n0; j++) { const t = j / n0; P.push([Math.sin(a) * (q0 + t * 0.12) + Math.sin(t * 7 + ph) * w * t, -0.02 + (h + 0.02) * t, Math.cos(a) * (q0 + t * 0.12) + Math.cos(t * 5.5 + ph) * w * t]); }
    if (k === 'ribbons') { const wd = lerp(0.03, 0.075, g.wide) * r.range(0.8, 1.2), s0 = ray(ph, 0), fr = r.range(7, 13); x.part(h, 2, (L, n) => { L.core = null; const rows = Math.max(1, n >> 1), T = (t) => mad2([0, 0, 0], s0, Math.cos(t * 2.4), ray(ph + 1.57, 0), Math.sin(t * 2.4)); let pr = -1; for (let j = 0; j <= rows; j++) { const t = j / rows, p = along(P, t), z = T(t), ww = wd * Math.pow(Math.sin(lerp(0.12, 0.97, t) * 3.14), 0.5) * (rows > 5 ? 1 + 0.22 * Math.sin(t * fr * 3) : 1), i0 = L.v(mad(p, z, -ww), st.leaf(lerp(0.05, 0.9, t)), lerp(0.5, 1, t), 0, 0.35, 0); L.v(mad(p, z, ww), st.leaf(lerp(0.12, 1, t)), lerp(0.5, 1, t), 0, 0.35, st.heart && j % 3 === 1 ? st.heart * 0.5 : 0); if (pr >= 0) L.q(pr, pr + 1, i0 + 1, i0); pr = i0; } }); continue; }
    const ax = x.axis(P, P.map((_, j) => 0.013 * (1.2 - 0.8 * j / n0)), { lvl: 0, w: 0.3, tone: 0.75, point: true });
    if (k === 'feather') x.leaves(ax, { t0: 0.12, t1: 0.98, size: 0.2 * lerp(0.8, 1.2, g.wide), n: 26, both: true, side: ray(ph, 0), w: h, taper: 0.55 });
    if (k === 'bladder') { x.leaves(ax, { t0: 0.2, t1: 1, size: 0.17, n: 14, both: false, w: h * 0.6, taper: 0.3 }); const c = r.int(3, 6); for (let j = 0; j < c; j++) { const p = along(P, lerp(0.35, 1, (j + 0.5) / c)), s = lerp(0.045, 0.025, j / c), o = ray(j * GOLD, 0.2); x.part(0.16, 4, (L, n) => { L.core = null; turned(L, mad(p, o, s * 0.4), norm(mad(o, UP, 0.8)), s * 2.4, (v) => [0.36 * Math.sin(v * 3.1), v], n, { C: st.heart ? st.bloom : st.leaf, c0: 0.4, c1: 1, gloss: 0.5, glow: st.heart ? (v) => st.heart * v * 0.8 : null }); }, { pri: 0.9, max: 16 }); } }
    if (k === 'hands' || k === 'wire') { const c = r.int(3, 5); for (let j = 0; j < c; j++) x.seat(along(P, lerp(0.4, 1, j / (c - 1))), norm([Math.sin(j * GOLD), 0.8, Math.cos(j * GOLD)]), 0.13 * lerp(1.1, 0.8, j / c), { organ: k === 'wire' ? 'burst' : 'star' }); }
  }
}

const FORM = {
  tree(x) {
    x.stance = x.spec.order ? 'order' : S[x.spec.kin] ? x.spec.kin : x.g.of(STANCE, x.r); wear(x); if (x.spec.organ) x.organ = x.crownOrgan = x.spec.organ; S[x.stance](x); if (x.spec.bare) { x.seats.length = x.parts.length = 0; x.wood = 1; return; } if (x.spec.order) return; const { g, r } = x, B = x.axes.filter((a) => a.lvl === 1 && !a.root);
    if (x.big && B.length > 2 && x.stance !== 'weeping' && r.chance(g.droop * 0.6 + g.root * 0.5)) for (let i = 0, m = r.int(4, 9); i < m; i++) { const p = along(r.pick(B).p, r.range(0.35, 0.95)); if (p[1] > 0.35) x.seat(p, UP, 0.028, { organ: 'curtain', hang: p[1] * r.range(0.2, 0.6), pri: 0.5, plenty: 1 }); }
    fuller(x);
  },
  shrub(x) { x.low = true; if (x.spec.order) { x.stance = 'order'; wear(x); S.order(x); return; } const u = under[x.spec.kin] || sea[x.spec.kin] || edge[x.spec.kin] || LOW[x.spec.kin]; x.stance = u ? x.spec.kin : x.g.of(SHRUB, x.r); wear(x); (u || LOW[x.stance] || S[x.stance])(x); },
  flower, fungus, tuft, reed, kelp,
};
FORM.giant = FORM.tree;
// The wiry ones: what they carry is larger, and the last forks carry something too, so that from afar there is a crown and not a bare rod
const FULL = { bolt: { spikes: 1.75, burst: 1.9, puff: 1.6, star: 1.45, chalice: 1.35 }, flag: { streamer: 1.45, pad: 1.4, puff: 1.35, plume: 1.3 }, spire: { burst: 1.45, spikes: 1.3, streamer: 1.25, star: 1.2 }, arms: { burst: 1.5, spikes: 1.3, star: 1.2 } };
function fuller(x) {
  const k = FULL[x.stance]?.[x.organ]; if (!k || x.low) return; const q = new Rng(x.spec.seed, 'fuller'), top = Math.max(...x.seats.map((s) => s.p[1])); for (const s of x.seats) if (!s.organ) { s.s *= k * q.range(0.9, 1.12); s.full = x.organ === 'burst'; }
  if (x.stance === 'bolt') { x.wood = 0.42; const deep = Math.max(...x.axes.map((a) => a.lvl || 0)); for (const a of x.axes) if (a.lvl === deep - 1 || (a.lvl === deep && q.chance(0.35))) { const p = along(a.p, a.lvl === deep ? 0.35 : 0.9), s = x.seats[0].s * q.range(0.6, 0.85); if (p[1] < top) x.seats.push({ p, d: norm(mad(UP, heading(a.p, 1), 0.6)), s, ao: 0.82, seed: q.u32(), pri: 0.9 }); } }
  if (x.stance === 'flag') for (const s of x.seats.slice()) if (q.chance(0.45)) x.seats.push({ ...s, p: mad2(s.p, UP, s.s * q.range(-0.55, -0.3), ray(q.next() * 6, 0), s.s * 0.4), s: s.s * 0.7, ao: s.ao * 0.85, seed: q.u32(), pri: 0.8 });
}
function wear(x) { const { g, q } = x, only = WEARS[x.stance]; let T = ORGAN; if (only) { T = {}; for (const o of only.split(' ')) T[o] = ORGAN[o]; } x.organ = g.of(T, q, 1.6); x.crownOrgan = g.of({ pad: ORGAN.pad, puff: ORGAN.puff, plume: ORGAN.plume }, q); }
const BEND = { tree: 0.16, giant: 0.05, shrub: 0.35, flower: 0.45, fungus: 0.05, tuft: 0.85, reed: 0.6, kelp: 1 }, FLEX = { tree: 0.1, giant: 0.025, shrub: 0.18, flower: 0.15, fungus: 0.03, tuft: 0.1, reed: 0.1, kelp: 0.2 }, WOOD = { tree: 0.32, giant: 0.32, shrub: 0.2, flower: 0.16, fungus: 0.22, tuft: 0, reed: 0, kelp: 0.2 };

const OWN = { giant: 0.7, kelp: 0.6 };                          // how far one differs from the next (gfx/materials.js ownShape)

const BARK = { furrows: [.3, .5, .5, .7, .8, .1, 1, .6], rings: [1, .6, .4, .4, .2, .5, .2, .1], plates: [.5, .1, 1, .1, .3, .4, .8, .3], eyes: [.4, .8, .3, .9, .3, .6, .4, .3], lozenges: [.2, .3, .4, .1, .3, 1, .2, 1] }, DEEP = { tree: 1, giant: 1, shrub: 0.6, fungus: 0.6 };
function barkOf(spec, x, radius) {                               // [which, cells a meter, how deep, how it winds up the stem]: about nine cracks round the foot
  const k = DEEP[grownAs(spec)]; if (!k) return null; const q = new Rng(spec.seed, 'bark'); return [Object.keys(BARK).indexOf(x.g.of(BARK, q, 1.6)), clamp(2 / Math.max(0.03, radius), 0.7, 34) * q.range(0.8, 1.35), k * q.range(0.6, 1), (q.chance(0.5) ? q.gauss() * 0.8 : 0) * (0.5 + x.g.coil) * 6.3 / spec.size];
}

// what is drawn on leaves broad enough to be blank: [which, cells a meter, how strong, how many of them round the stem]. Large leaves only: on small ones it would be noise
const LEAFY = { veins: [.4, .9, .5, .8, 1, .2, .4, .6], ribs: [.5, .3, .4, .2, .1, 1, .8, .9], bands: [1, .5, .7, .3, .4, .5, .2, .3] }, SHEET = new Set(['tiers', 'pagoda', 'caps', 'sails', 'palm', 'fan', 'hoops', 'mobile', 'clouds', 'arch', 'parasols', 'bowl', 'paddles', 'rosette']), PAD = new Set(['pad', 'chalice', 'bells', 'star']);
function leafOf(spec, x, reach, home) {
  const role = grownAs(spec); const cap = role === 'fungus' && (spec.form === 'folds' || spec.form === 'steps' || spec.form === 'star' || x.stance === 'caps' || x.stance === 'goblets'); if (!(role === 'tree' || role === 'giant' || role === 'shrub' || cap) || spec.kin === 'drift' || spec.niche?.under || !(cap || SHEET.has(x.stance) || PAD.has(x.organ))) return null;
  const q = new Rng(spec.seed, 'veins'), k = Object.keys(LEAFY).indexOf(x.g.of(LEAFY, q, 1.6)), size = clamp(Math.sqrt(spec.size) * [0.13, 0.11, 0.17][k], 0.06, 0.9) * q.range(0.8, 1.3);      // how large one cell is, in meters
  return [k, 1 / size, (q.chance(0.65) ? -q.range(0.42, 0.6) : q.range(0.4, 0.54)) * [1, 0.68, 0.75][k] * (home || role === 'fungus' ? 0.7 : 1), Math.max(2, Math.round(6.28 * reach * 0.6 / size * 0.16))];
}

export function growFlora(spec, budget = budgetOf(spec)) {      // the looms before they are cut to size (the tests look at these)
  const role = grownAs(spec), g = genes(spec), st = styleOf(spec, g), x = new Plant(spec, g, st, spec.role === 'giant');
  st.flex = FLEX[role]; x.bend = BEND[role] * lerp(0.7, 1.3, clamp(g.slim * 0.5 + g.droop * 0.3 + g.sweep * 0.4, 0, 1)); x.r0 = 0; x.greenSt = { bark: (t) => st.leaf(t * 0.5), barkGloss: 0.1 }; x.softSt = { bark: st.leaf, barkGloss: st.gloss }; FORM[role](x); if (x.more) budget = budget.map((n) => Math.round(n * x.more));      // (as tall as a tree: as much to draw it with)
  // the far ones are grown twice: once to see how much thinner and paler they come out, once with leaves broad enough to hide as much sky
  const wood = x.wood ?? WOOD[role], near = weave(x, budget[0], 0, wood), [h, w] = near.extent(), m0 = near.mass(h, w), looms = [near];
  for (let i = 1; i < budget.length; i++) {
    const nw = wood * [1, 0.95, 0.75, 0.6][i]; let L = weave(x, budget[i], i, nw), m = L.mass(h, w); const f = clamp(Math.pow(m0.cover / (m.cover || 1), 1.3), 0.8, 2);
    if (f > 1.06 || f < 0.92) { L = weave(x, budget[i], i, nw, f); m = L.mass(h, w); if (i > 1 && m.cover < m0.cover * 0.85) { L = weave(x, budget[i], i, nw, Math.min(2.6, f * Math.pow(m0.cover / m.cover, 1.2))); m = L.mass(h, w); } }
    L.tint = m0.color.map((v, k) => clamp(v / (m.color[k] || 1), 0.6, 1.6)); looms.push(L);
  }
  return { x, looms };
}
export function buildFlora(spec, w = null) {
  if (spec.relic) return buildRelic(spec, w);
       // w: the world. Where everybody begins, leaves are drawn on more quietly
  const { x, looms } = growFlora(spec), fine = looms.some((L) => L.F), [h0, w0] = looms[0].extent(), s = spec.size / h0, radius = Math.max(0.02, x.r0 * s * 1.2);
  if (spec.order) for (const L of looms) { const low = -0.12 * Math.max(L.extent()[0], h0 * 0.6); for (let i = 1; i < L.P.length; i += 3) if (L.P[i] < low) L.P[i] = low; }      // (what hangs from a low arm lies on the ground, it does not go into it)
  const lods = looms.map((L) => L.build(s, spec.size / Math.max(L.extent()[0], spec.order ? h0 * 0.6 : 0), 0.15 * radius, spec.role !== 'tuft', fine)); return { lods: spec.role === 'tuft' ? lods : slides(lods, looms.map((L) => L.K), spec.role === 'tree' || spec.role === 'giant'), height: spec.size, radius, reach: w0 * s, doubleSide: true, wrap: spec.role === 'tuft' ? 0.4 : { soft: 0.4, tall: spec.size, own: spec.niche?.at ? 0.4 : OWN[spec.role] ?? 1, bark: barkOf(spec, x, radius), leaf: leafOf(spec, x, w0 * s, w?.seed === 2907729923) }, swept: x.g.sweep, stance: x.stance, organ: x.organ, more: x.more || 1 };
}
function vg(st, c, on) { return on && st.vein ? mix3(st.leaf(c), st.glow, 0.6) : st.leaf(c); }
