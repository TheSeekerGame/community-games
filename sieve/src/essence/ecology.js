// What lives on a world: plain specs, pure functions of the world's genome. Generators in
// src/life turn a spec into a body; the scatter in src/planet decides where it stands.
import { Rng, hash3 } from '../core/hash.js';
import { mix, shift, scale, toLab } from '../core/color.js';
import { clamp, lerp } from '../core/math.js';
import { MUL, TINT, STILL, TIDE, SPARK } from './tones.js';
import { cross, pure } from './essence.js';
import { place, chain } from '../core/numbers.js';
import { firstOld } from '../universe/types.js';
import { livesOf, kitOf } from './lives.js';
import { settle } from './biota.js';
import { orderOf } from './order.js';
import { arrange } from './cast.js';

// role: how it is built and used. size: typical height in meters. per: how many on a hectare (100 x 100 m) where it is happy.
const ROLE = {
  tree: { size: [7, 22], per: [16, 62] }, giant: { size: [32, 78], per: [0.25, 0.9] }, shrub: { size: [0.7, 2.6], per: [50, 180] },
  flower: { size: [0.25, 0.9], per: [60, 260] }, fungus: { size: [0.3, 5], per: [12, 90] }, tuft: { size: [0.25, 0.8], per: [250, 700] },
  reed: { size: [1.2, 3.2], per: [200, 500] }, kelp: { size: [1.5, 9], per: [60, 200] }, crystal: { size: [0.5, 4.5], per: [3, 16] }, stone: { size: [0.4, 5], per: [8, 40] },
};

// how much of it lies on the plains, and how much in the mountains, beside what `per` says (terrain.js rocky). Loose stone is never far
export const GEO = { stone: [0.4, 2.2], crystal: [0.35, 2.4], ore: [0.3, 3.2], loose: [0.7, 1.6] };

// One must be able to see them: those that graze in the open stand apart from the ground and the leaves around them (what stalks does not)
function apart(body, p) {
  const around = [p.g0, p.g1, p.f0, p.f1, p.f2, p.sand].filter(Boolean).map(toLab), far = (c) => { const a = toLab(c); return Math.min(...around.map((b) => Math.hypot(a[0] - b[0], 2.2 * (a[1] - b[1]), 2.2 * (a[2] - b[2])))); };      // another hue tells more than another lightness
  let best = body, most = far(body); if (most >= 0.24) return body;
  for (const c of [mix(body, p.accent, 0.6), mix(body, p.accent, 0.8), mix(body, p.accent2, 0.6), shift(body, { l: 0.24, c: 0.9 }), shift(body, { l: -0.14 })]) { const d = far(c); if (d > most + 0.02) { best = c; most = d; } }
  return best;
}

// The tree that is a world's own: one of thirteen ways to stand (life/kin.js), beside the trees it had. Told by where its sun is, like the colours of a
// map: suns less than four places apart never share one, nor do the worlds of one sun. HOME keeps the look everybody begins with.
export const KIN = ['arch', 'ramp', 'pipes', 'globe', 'mobile', 'bottle', 'fan', 'hoops', 'stilts', 'clouds', 'helix', 'claw', 'anemone'];
const TALL = { arch: [9, 19], ramp: [9, 21], pipes: [6, 15], globe: [7, 17], mobile: [10, 20], bottle: [6, 13], fan: [7, 16], hoops: [9, 20], stilts: [9, 21], clouds: [8, 18], helix: [8, 19], claw: [6, 15], anemone: [5, 12] }, WIDE = new Set(['arch', 'stilts', 'claw']), HOME = 2907729923;      // WIDE: more than one foot, so not on steep ground
// what stands under the trees (life/under.js), scenery: nothing in the game asks for it, names it or gives it. How high, how many on a hectare: few, and higher than the grass, else nobody sees them
const UNDER = { parasols: [1.1, 2.3, 150], bowl: [1, 1.9, 130], loops: [0.8, 1.8, 90], spindles: [1.2, 2.7, 100], log: [0.6, 1.1, 14] }, SHADE = ['parasols', 'bowl'], OPEN = ['loops', 'spindles'];
const HEADS = ['orbit', 'mast', 'fan', 'comet', 'cleft', 'coil'], FUNGI = ['cage', 'folds', 'star', 'steps', 'fingers'];
// and what stands on the bed of the sea (life/sea.js), two kinds to a world. How high, how many on a hectare
const SEA = { lattice: [1.4, 4.2, 70], whips: [3, 8.5, 55], plates: [1.2, 3.6, 70], comb: [1.4, 3.8, 45], chimneys: [0.9, 3, 45], floats: [2.4, 6.5, 50] }, BED = Object.keys(SEA);
// and what grows only where one thing turns into another (life/edge.js): how high, how many on a hectare of such a place, how patchy, how large its groups
const RIM = { spindles: [2, 3.8, 110], vanes: [2.1, 4, 120], lanterns: [2.3, 4.4, 120] }, BRINK = { rings: [1.7, 3.8, 280], pads: [0.7, 1.3, 400], spools: [1.6, 3.6, 320] }, CLIFF = { ledges: [0.95, 1.8, 560], veil: [2.5, 4.6, 760] };
// of some colours of a world the one that is easiest to tell from the grass
const unlike = (g, L) => { const G = [g.a, g.b].map(toLab), far = (c) => { const a = toLab(c); return Math.min(...G.map((b) => Math.hypot(a[0] - b[0], 2.2 * (a[1] - b[1]), 2.2 * (a[2] - b[2])))); }; return L.reduce((a, b) => (far(b) > far(a) + 0.01 ? b : a)); };
const SAME = 9973 * 7919;                                         // planet/build.js lays a kind's patches by these two remainders of its id: with the same two it grows in the very same woods
const among = (s, t, i) => { s.id = s.seed = (t.id % SAME) + SAME * ((Math.floor(t.id / SAME) + 1 + i * 13 + (s.id % 13)) % 54); const { scale, patch, wet, high } = t.niche; Object.assign(s.niche, { scale, patch: patch - 0.04, wet, high }); return s; };
export function kinOf(w, more = 0) { const [x, y] = place(w.sun), n = KIN.length, slot = Math.max(1, chain(w.sun).indexOf(w.n)); return KIN[(((x + 5 * y + 3 * slot + more) % n) + n) % n]; }

// bodies of another making (life/meek.js), by role: how large, and which nature likes them how much. Kept here so that looking a world up needs no bodies
export const MEEK = {
  arch: { like: [2, 1.4, 1, 1.2, 1.4, 2.4, 1, .8], grazer: [1.7, 3.6], critter: [.3, .65], giant: [24, 58] }, curtain: { like: [.8, 2.4, 1.2, 2.6, 2, .8, .6, 1], grazer: [1.9, 3.8], giant: [24, 52] },
  willow: { like: [.6, 1.6, .8, 2, 2.2, .6, 2.6, 1.2], grazer: [2.2, 4.8], critter: [.4, .75], giant: [26, 60] }, frill: { like: [1.4, 2.2, 1.6, .8, .8, 1.4, 2, 2.2], grazer: [1, 2.1], critter: [.22, .5] },
  crescent: { like: [1.6, 1.2, 1.4, 1.2, 1.6, 2.2, .6, 2], grazer: [1.8, 3.8], critter: [.3, .6], giant: [24, 50] }, harp: { like: [1.2, 1.4, 1.6, 1.4, 2.4, 1.6, .5, 1.8], grazer: [2, 4.2], giant: [26, 55] },
};
export function ecologyOf(w) {
  if (w.kind === 'silent' || w.kind === 'one') return { flora: [], minerals: [], fauna: [], fish: [], singular: null, veils: [] };
  const r = new Rng(w.seed, 'ecology'), base = w.essence, out = { flora: [], minerals: [], fauna: [], fish: [], singular: null, veils: [] };
  const nat = w.nature.length ? w.nature : [STILL], [t0, t1 = t0, t2 = t1] = nat, p = w.pal, dark = w.kind === 'dark', moon = w.kind === 'moon';
  let k = 0;
  const essence = (tone, tag) => cross(base, { seed: hash3(w.seed, tag, tone), chord: pure(tone) }, tone < 0 ? 0 : 0.45, 0.35);
  const spec = (role, tone, o = {}) => {
    const id = hash3(w.seed, 0x0f10a, ++k), q = new Rng(id), e = essence(tone, k), R = ROLE[role], veil = o.veil ?? -1;
    const jit = () => ({ h: q.gauss() * 0.22, l: q.gauss() * 0.05, c: q.range(0.85, 1.15) });
    let a = shift(q.chance(0.65) ? p.f0 : p.f2, jit()), b = shift(q.chance(0.7) ? p.f1 : p.f2, jit()), glow = shift(p.accent, { h: q.gauss() * 0.2 });
    if (veil >= 0) { a = mix(a, shift(TINT[veil], jit()), 0.55); b = mix(b, shift(TINT[veil], { l: 0.1 }), 0.7); glow = mix(glow, shift(TINT[veil], { l: 0.12, c: 1.3 }), 0.75); }
    const s = o.size || R.size, u = q.next();
    return { id, seed: id, chord: e.chord, tone, role, veil, ...(o.ore ? { ore: true } : o.loose ? { loose: true } : o.great ? { great: true } : {}), ...(o.kin ? { kin: o.kin } : {}), ...(o.scenery ? { scenery: true } : {}), ...(o.bio ? { bio: o.bio } : {}), size: lerp(s[0], s[1], role === 'fungus' || role === 'crystal' ? u * u : u), per: lerp(R.per[0], R.per[1], q.next()) * clamp(0.35 + w.life, 0.3, 1.25) * (o.per ?? 1),
      take: o.take ?? ['flower', 'fungus', 'shrub', 'crystal', 'kelp'].includes(role), glows: o.glows ?? (veil >= 0 ? 1 : q.chance(0.22) ? 0.6 : 0),      // glow at night, 0..1
      colors: { a, b, bark: shift(p.bark, jit()), glow },
      // where it is happy: wetness and height bands (0..1 of the world's own range), steepest slope, how patchy, which patches
      niche: { wet: o.wet ?? [clamp(q.range(-0.2, 0.5), 0, 1), q.range(0.6, 1.2)], high: o.high ?? [0, q.range(0.45, 0.9)], slope: o.slope ?? q.range(0.35, 0.7), patch: o.patch ?? q.range(0.25, 0.75), scale: o.scale ?? q.range(120, 520), shore: !!o.shore, under: !!o.under, deep: o.deep || 26, ...(o.geo ? { geo: o.geo } : {}) } };
  };
  if (!moon) {
    const F = out.flora;
    if (!dark) {
      if (w.life > 0.22) { F.push(spec('tree', t0, { patch: 0.45 })); if (w.life > 0.4) F.push(spec('tree', t1, { patch: 0.62 })); }
      if (w.life > 0.3 && r.chance(0.62)) F.push(spec('giant', r.pick([t0, t1, t2]), { patch: 0.4 }));
      F.push(spec('shrub', t1), spec('tuft', t0, { patch: 0.25 })); if (w.life > 0.35) F.push(spec(r.chance(0.5) ? 'shrub' : 'fungus', t2));
      F.push(spec('flower', t2), spec(w.wet > 0.5 || r.chance(0.4) ? 'fungus' : 'flower', t1, { per: 0.7 }));
      if (w.land.sea !== null) F.push(spec('reed', TIDE, { shore: true, patch: 0.45 }), spec('kelp', t1, { under: true }));
    } else F.push(spec('fungus', t0, { per: 0.5 }), spec('flower', t1, { per: 0.3 }));
    // the veils: each nature here has life of its own, seen only by someone who has it too; and one more, made of the first two
    const veils = [...new Set([...nat.slice(0, 4), MUL[t0][t1]])]; out.veils = veils;
    for (const v of veils) F.push(spec('flower', v, { veil: v, per: 0.55, wet: [0, 1.3], high: [0, 1.1] }), spec(r.pick(['giant', 'tree', 'fungus', 'tree']), v, { veil: v, per: 0.4, patch: 0.7, wet: [0, 1.3], high: [0, 0.95] }));
    out.minerals.push(spec('stone', t0, { wet: [0, 1.3], high: [0, 1.3], slope: 1.1, geo: GEO.stone }), spec('crystal', t1, { wet: [0, 1.3], high: [0, 1.3], slope: 1.0, patch: 0.75, geo: GEO.crystal }));
    if (veils.length) out.minerals.push(spec('crystal', veils[veils.length - 1], { veil: veils[veils.length - 1], wet: [0, 1.3], high: [0, 1.3], slope: 1.0, patch: 0.7 }));
  } else out.minerals.push(spec('stone', STILL, { wet: [0, 2], high: [0, 2], slope: 1.2 }), spec('crystal', t0, { wet: [0, 2], high: [0, 2], slope: 1.2, patch: 0.8 }));

  // ---- creatures
  const beast = (role, tone, o = {}) => {
    const id = hash3(w.seed, 0xfa03a, ++k), q = new Rng(id), e = essence(tone, k), veil = o.veil ?? -1;
    const size = { critter: q.range(0.18, 0.6), grazer: q.range(1.3, 3.2), stalker: q.range(1.2, 2.8), flyer: q.range(0.4, 2.4), drifter: q.range(1.2, 7), giant: q.range(22, 60), fish: q.range(0.2, 1.1), leviathan: q.range(9, 30) }[role];
    let body = veil >= 0 ? mix(shift(p.rock, { l: 0.1 }), TINT[veil], 0.5) : shift(q.pick([p.rock, p.bark, p.g1, p.f0]), { h: q.gauss() * 0.2, l: q.gauss() * 0.07 });
    if (veil < 0 && (role === 'grazer' || role === 'critter')) body = apart(body, p);
    return { id, seed: id, chord: e.chord, tone, role, veil, size, medium: role === 'flyer' || role === 'drifter' ? 'air' : role === 'fish' || role === 'leviathan' ? 'water' : 'ground',
      temper: o.temper ?? q.pick(role === 'stalker' ? ['hunter', 'hunter', 'proud'] : role === 'giant' || role === 'leviathan' ? ['calm'] : ['calm', 'shy', 'shy', 'curious', 'proud']), herd: { critter: [2, 7], grazer: [1, 9], stalker: [1, 2], flyer: [3, 24], drifter: [1, 6], giant: [1, 2], fish: [2, 12], leviathan: [1, 1] }[role],
      night: q.chance(0.3), glows: veil >= 0 ? 0.8 : q.chance(0.3) ? 0.5 : 0, colors: { body, belly: shift(body, { l: 0.12, c: 0.8 }), mark: shift(veil >= 0 ? TINT[veil] : q.pick([p.accent2, p.f1, p.sand]), { h: q.gauss() * 0.2 }), glow: veil >= 0 ? shift(TINT[veil], { l: 0.12, c: 1.3 }) : p.accent } };
  };
  { const own = livesOf(w); if (own) { const veils = [...new Set([...nat.slice(0, 4), MUL[t0][t1]])]; return own(w, kitOf(w, { spec, beast, at: (q) => { k = q; }, nat, veils, GEO, r })); } }      // a type has lives of its own, from here on
  if (!moon) {
    const B = out.fauna;
    if (!dark) {
      B.push(beast('grazer', t0)); if (w.life > 0.3) B.push(beast('critter', t1)); if (w.life > 0.45) B.push(beast('grazer', t1)); if (w.life > 0.25 && r.chance(0.75)) B.push(beast('flyer', t2));
      if (r.chance(0.45)) B.push(beast('drifter', r.pick([t1, t2]))); if (r.chance(0.32 + w.chord[SPARK] * 0.4)) B.push(beast('stalker', t1)); if (r.chance(0.42)) B.push(beast('giant', t0));
    } else { B.push(beast('drifter', t0)); if (r.chance(0.5)) B.push(beast('giant', t1)); }
    for (const v of out.veils.slice(0, 3)) B.push(beast(r.pick(['grazer', 'drifter', 'critter', 'flyer']), v, { veil: v }));
    if (w.land.sea !== null) { for (let i = 0, m = 2 + r.int(0, 2); i < m; i++) out.fish.push(beast('fish', nat[i % nat.length])); for (const v of out.veils.slice(0, 3)) out.fish.push(beast('fish', v, { veil: v })); if (r.chance(0.35)) B.push(beast('leviathan', TIDE)); }
    out.singular = { ...beast(r.pick(['grazer', 'drifter', 'stalker', 'grazer']), MUL[t0][t1], { temper: 'proud' }), singular: true, glows: 1 }; out.singular.size *= r.range(1.3, 2.4); out.singular.herd = [1, 1];
    // the bed of the sea is a garden too. Last, so that nothing above changes its name
    if (w.land.sea !== null) {
      const v = out.veils[0], S = { under: true, slope: 1.0 }; out.flora.push(spec('fungus', t1, { ...S, per: 1.1, glows: 0.7, deep: 60 }), spec('flower', t2, { ...S, per: 0.8, glows: 0.9, deep: 45 }), spec('reed', t0, { ...S, per: 0.7, take: true }), spec(r.chance(0.5) ? 'fungus' : 'shrub', TIDE, { ...S, per: 0.8, take: true, deep: 40 }));
      if (v !== undefined) out.flora.push(spec('flower', v, { ...S, veil: v, per: 0.5, deep: 60 })); out.minerals.push(spec('crystal', TIDE, { ...S, per: 1.2, glows: 0.8, deep: 70 }), spec('stone', t0, { ...S, per: 0.8, deep: 70 }));
    }
  }
  // something for the hands: loose stones, and veins of metal. After everything else, so that nothing else changes its name
  const bare = { wet: [0, 2], high: [0, 2], slope: 1.1 }; out.minerals.push(spec('stone', t0, { ...bare, size: [0.45, 0.95], per: 1.1, patch: 0.3, loose: true, geo: GEO.loose }), spec('stone', t1, { ...bare, size: [1.2, 2.2], per: 0.32, patch: 0.55, ore: true, geo: GEO.ore }));
  const k0 = k;                                                     // what came later counts from here, each group for itself, so that one may be taken or left without another changing its names
  // landmarks (life/minerals.js GREAT): a few to a square kilometre, in groups, on dry ground and in shallow water. Not at the sun where everyone begins
  if (!firstOld(w)) { k = k0 + 500; const q = new Rng(w.seed, 'great'), m = q.chance(moon ? 0.4 : 0.75) ? (q.chance(0.3) ? 2 : 1) : 0; for (let i = 0; i < m; i++) { const lo = q.range(14, 28), s = spec('stone', q.pick([t0, t0, t1, t2]), { wet: [0, 2], high: [0, 1.3], slope: 0.45, size: [lo, lo * q.range(1.2, 1.7)], great: true, take: false, glows: 0 }); s.per = q.range(0.03, 0.09); s.niche.patch = q.range(0.45, 0.62); s.niche.scale = q.range(900, 2200); s.niche.wade = q.range(2, 9); out.minerals.push(s); } }
  // its own tree, after all that, for the same reason. In the dark there is one as well, seldom, and it gives light
  k = k0; if (!moon && !(w.seed === HOME && !w.gen)) {
    const q = new Rng(w.seed, 'kin'), kin = kinOf(w), own = { kin, size: TALL[kin], ...(WIDE.has(kin) ? { slope: 0.2 } : {}) };
    if (dark) out.flora.push(spec('tree', q.pick([t0, t1]), { ...own, per: 0.4, patch: 0.5, glows: 1, wet: [0, 1.3], high: [0, 1.1] })); else if (w.life > 0.22) out.flora.push(spec('tree', q.pick([t0, t1, t2]), { ...own, per: 0.6, patch: q.range(0.4, 0.55) }));
    // and where nothing towered over the land, something does now; seldom beside another. A different way to stand than its trees have
    const large = kinOf(w, 6), low = large === 'bottle' || large === 'anemone' || large === 'pipes'; if (!dark && w.life > 0.3 && (!out.flora.some((s) => s.role === 'giant' && s.veil < 0) || q.chance(0.35))) out.flora.push(spec('giant', q.pick([t0, t1, t2]), { kin: large, size: low ? [24, 46] : [32, 74], per: 0.8, patch: 0.42, slope: WIDE.has(large) ? 0.16 : 0.4 }));
  }
  // under the trees, between them, and here and there a fallen one. Scenery like the grass: nothing to take
  const woods = out.flora.filter((s) => s.role === 'tree' && s.veil < 0); if (!moon && !dark && woods.length) {
    const q = new Rng(w.seed, 'under'), [x, y] = place(w.sun), at = (L, i) => L[((i % L.length) + L.length) % L.length], grass = out.flora.find((s) => s.role === 'tuft');
    const low = (kin, k, o = {}) => {
      const [a, b, n] = UNDER[kin], s = spec('flower', q.pick([t0, t1, t2]), { kin, size: [a, b], take: false, scenery: true, slope: kin === 'log' ? 0.2 : 0.6, glows: grass?.glows ? 0.5 : undefined, ...o }); s.per = n * k * clamp(0.4 + w.life, 0.4, 1.2);
      if (kin !== 'log' && grass) { const c = unlike(grass.colors, [p.f2, mix(p.f2, p.accent2, 0.45), mix(p.f1, p.accent, 0.4), shift(p.f0, { l: -0.1 }), shift(p.f1, { l: 0.1, c: 0.8 })]); s.colors.a = shift(c, { l: -0.05 }); s.colors.b = shift(c, { l: 0.08, c: 0.95 }); } return s;
    };
    if (q.chance(0.7)) out.flora.push(among(low(at(SHADE, x + 2 * y), 1), woods[0], 0)); if (q.chance(0.5)) out.flora.push(low(at(OPEN, (x + y) >> 1), 1, { patch: q.range(0.58, 0.68), scale: q.range(26, 60), wet: [0, 1.3], high: [0, 1] })); if (q.chance(0.6)) out.flora.push(among(low('log', 1), woods[0], 2));
  }
  // the first of its fungi and the first of its flowers grow in a way that is this world's own (life/fungi.js, life/heads.js), told like its tree. Nothing else about them is new
  if (!moon && !(w.seed === HOME && !w.gen)) { const [x, y] = place(w.sun), slot = Math.max(1, chain(w.sun).indexOf(w.n)), f = out.flora.find((s) => s.role === 'fungus' && s.veil < 0 && !s.niche.under); if (f) f.form = FUNGI[(((2 * x + y + slot) % 5) + 5) % 5];
    const h = out.flora.find((s) => s.role === 'flower' && s.veil < 0 && !s.scenery && !s.niche.under); if (h) h.form = HEADS[(((x + 2 * y + slot) % 6) + 6) % 6]; }
  // drifts of one small flower between the woods, higher than the tallest grass
  if (!moon && !dark && w.life > 0.3) {
    const q = new Rng(w.seed, 'drift'), grass = out.flora.find((s) => s.role === 'tuft'), h = clamp((grass?.size || 0.3) * 1.75 + 0.16, 0.4, 1.5); if (q.chance(0.6)) {
      const s = spec('flower', q.pick([t0, t1, t2]), { kin: 'drift', size: [h, h * 1.15], take: false, scenery: true, patch: q.range(0.6, 0.68), scale: q.range(22, 48), wet: [0, 1.3], high: [0, 1], slope: 0.6, glows: q.chance(0.25) ? 0.5 : 0 }); s.per = 1500 * clamp(0.5 + w.life * 0.6, 0.5, 1);
      if (grass) s.colors.glow = unlike(grass.colors, [p.accent, p.accent2, shift(p.accent2, { l: 0.14, c: 0.8 }), mix(p.accent, p.f1, 0.35)]); s.colors.b = mix(s.colors.b, s.colors.glow, 0.6); out.flora.push(s); }
  }
  if (!moon && !dark && w.land.sea !== null) {
    const q = new Rng(w.seed, 'sea'), [x, y] = place(w.sun), i = ((x + 3 * y) % 6 + 6) % 6, j = (i + q.int(1, 5)) % 6; for (const [kin, k] of [[BED[i], 1], [BED[j], 0.7]]) {
      const [a, b, n] = SEA[kin], s = spec('flower', q.pick([t0, t1, t2]), { kin, size: [a, b], take: false, scenery: true, under: true, slope: 1, deep: 60, glows: q.chance(0.6) ? 0.7 : 0 }), c = q.chance(0.5) ? mix(p.f1, p.accent, 0.6) : mix(p.f2, p.accent2, 0.6); s.per = n * k; s.colors.a = shift(c, { l: -0.1 }); s.colors.b = shift(c, { l: 0.03 }); out.flora.push(s); }
  }
  // the edges: a kind for the rim of the woods, in place of the one that stood about in the open; one in shallow water, one on cliffs, one high up, one at the poles.
  // None of them is anywhere else, so at any place there is hardly more than there was. Told by where the sun is, like the tree
  k = k0 + 700; if (!moon && !dark && w.land.edges && w.life > 0.18) {
    const q = new Rng(w.seed, 'edges'), [x, y] = place(w.sun), slot = Math.max(1, chain(w.sun).indexOf(w.n)), pick = (T, i) => { const L = Object.keys(T); return L[(((i + slot) % L.length) + L.length) % L.length]; }, grass = out.flora.find((s) => s.role === 'tuft'), lit = q.chance(0.55);
    const tints = [p.f2, mix(p.f2, p.accent2, 0.5), mix(p.f1, p.accent, 0.45), mix(p.f0, p.accent2, 0.6), shift(p.f1, { l: 0.1, c: 0.85 }), shift(p.f0, { l: -0.12 })], put = (at, kin, [a, b, n], o, near, L = tints) => {      // o.calm: how much of the colour of the ground there is in it
      const s = spec('shrub', q.pick([t0, t1, t2]), { kin, size: [a, b], take: false, scenery: true, wet: [0, 1.3], high: [0, 1], glows: lit ? 0.6 : 0, ...o }), c = mix(unlike(near, L), near.a, o.calm ?? 0.2); s.per = n * clamp(0.5 + w.life * 0.6, 0.6, 1.1) * (o.per ?? 1); s.niche.at = at; if (o.wade) s.niche.wade = o.wade; if (o.afloat) s.niche.afloat = true; s.colors.a = shift(c, { l: -0.07 }); s.colors.b = shift(c, { l: 0.09, c: 0.95 }); out.flora.push(s); return s; };
    const open = out.flora.findIndex((s) => OPEN.includes(s.kin)); if (open >= 0) out.flora.splice(open, 1);
    if (woods.length && q.chance(0.9)) { const kin = pick(RIM, (x + y) >> 1);      // (x + y is odd at every sun)
      put('rim', kin, RIM[kin], { patch: 0.36, scale: q.range(60, 130), slope: 0.6 }, grass ? grass.colors : { a: p.g0, b: p.g1 }); }
    if (w.land.sea !== null || w.land.sheet !== undefined) { const kin = pick(BRINK, 2 * x + y), pan = w.land.sheet !== undefined; put('brink', kin, BRINK[kin], { patch: pan ? 0.6 : 0.5, scale: q.range(40, 95), slope: 0.5, wade: kin === 'pads' ? 1.6 : 0.9, afloat: kin === 'pads', per: pan ? 0.3 : 1 }, { a: p.water, b: p.sand }); }
    if (w.life > 0.3) { const kin = pick(CLIFF, x + 2 * y); const s = put('cliff', kin, CLIFF[kin], { patch: 0.53, scale: q.range(36, 64), slope: 6 }, { a: p.rock, b: p.g1 }), c = mix(p.rock, grass ? grass.colors.a : p.g1, 0.42);      // the wall is what one sees: they are of its colour, with some of the undergrowth in it
      s.niche.steep = kin === 'veil' ? 1.42 : 1.35; s.niche.hangs = kin === 'veil' ? 0.92 : 0.05; s.colors.a = shift(c, { l: -0.06 }); s.colors.b = mix(shift(c, { l: 0.03 }), s.colors.b, kin === 'veil' ? 0.12 : 0.22); s.colors.bark = shift(p.rock, { l: -0.13 }); }
    put('high', 'shingle', [0.4, 0.8, 150], { patch: 0.52, scale: q.range(26, 60), slope: 0.6, high: [0.46, 1.4], glows: 0, calm: 0.38 }, { a: p.g1, b: p.rock }); if (w.land.cap !== undefined) put('pole', 'huddle', [1.1, 2.4, w.land.cap < 0.86 ? 48 : 34], { patch: w.land.cap < 0.86 ? 0.44 : 0.5, scale: q.range(50, 120), slope: 0.5, high: [0, 1.4], glows: 0.6 }, { a: p.snow, b: p.g0 }, [p.f0, p.bark, mix(p.f0, p.accent2, 0.5), mix(p.bark, p.accent, 0.4)].map((c) => shift(c, { l: -0.06 })));
  }
  // those whose bodies are nobody's cousins. Drawn apart and after all others, so that no name of theirs changes
  k = k0; if (!moon) {
    const q = new Rng(w.seed, 'meek'), worn = [], add = (role, tone) => {
      const s = beast(role, tone), L = Object.keys(MEEK).filter((m) => MEEK[m][role]), m = L[q.weighted(L.map((n) => MEEK[n].like.reduce((a, v, i) => a + v * s.chord[i], 0) ** 2 * (worn.includes(n) ? 0.06 : 1)))]; worn.push(m); s.meek = m; s.size = q.range(...MEEK[m][role]); out.fauna.push(s);
    };
    if (!dark) { add('grazer', t1); if (w.life > 0.25 && q.chance(0.6)) add('critter', t2); if (w.life > 0.4 && q.chance(0.5)) add('grazer', t2); if (q.chance(0.42)) add('giant', q.pick([t0, t1, t2])); } else if (q.chance(0.6)) add('giant', t0);
    // and what goes over all of it, high up (life/aloft.js)
    { const a = new Rng(w.seed, 'aloft'); if (a.chance(dark ? 0.5 : 0.34)) { const s = beast('giant', a.pick([t1, t2])); s.meek = a.chance(0.55) ? 'loom' : 'canopy'; s.aloft = true; s.medium = 'air'; s.size = s.meek === 'loom' ? a.range(48, 105) : a.range(34, 58); s.herd = [1, 1]; out.fauna.push(s); } }
    // flocks with not one bird in them
    if (!dark && w.life > 0.2) { const a = new Rng(w.seed, 'wings'); if (a.chance(0.6)) { const s = beast('flyer', a.pick([t0, t1, t2])); s.meek = a.pick(['bow', 'comet', 'loop']); s.size = a.range(0.8, 2.7); out.fauna.push(s); } }
    // the very small ones, by the hundred (life/swarm.js). river: a band in the air   globe: a ball that folds   spire: a column in the evening
    { const a = new Rng(w.seed, 'swarm'), n = dark ? 1 : w.life < 0.2 ? 0 : a.chance(0.45) ? 2 : a.chance(0.8) ? 1 : 0, L = ['river', 'globe', 'spire']; for (let i = 0; i < n; i++) { const s = beast('flyer', a.pick([t0, t1, t2])); s.swarm = dark ? 'spire' : L.splice(a.weighted(L.map((x) => (x === 'spire' ? 1.2 : 1))), 1)[0]; s.size = a.range(0.3, 0.55) * (s.swarm === 'spire' ? 0.65 : 1); s.glows = s.swarm === 'spire' ? 1 : s.glows; s.herd = [400, 900]; out.fauna.push(s); } }
    // the sea: a company of large slow ones whose backs are seen from the shore (life/deep.js), and what lights up in the water at night (life/swarm.js)
    if (w.land.sea !== null) { const a = new Rng(w.seed, 'sea'); if (a.chance(0.65)) { const s = beast('fish', a.pick([t0, t1, t2])); s.pod = true; s.temper = 'calm'; s.size = a.range(6.5, 14); s.herd = [2, 5]; out.fauna.push(s); } if (a.chance(0.7)) { const s = beast('flyer', a.pick([t0, t1, t2])); s.swarm = 'tide'; s.size = a.range(0.26, 0.46); s.glows = 1; s.herd = [400, 900]; out.fauna.push(s); } }
    // small ones all over a piece of ground, that part round the feet (life/patter.js)
    if (w.life > 0.12) { const a = new Rng(w.seed, 'patter'); if (a.chance(dark ? 0.35 : 0.6)) { const s = beast('flyer', a.pick([t0, t1, t2])); s.medium = 'ground'; s.swarm = 'patter'; s.size = a.range(0.5, 0.95); s.herd = [120, 430]; out.fauna.push(s); } }
    // and small ones that go about with a giant, if there is one (life/swarm.js court)
    if (out.fauna.some((s) => s.role === 'giant')) { const a = new Rng(w.seed, 'court'); if (a.chance(0.6)) { const s = beast('flyer', a.pick([t0, t1, t2])); s.swarm = 'court'; s.size = a.range(0.5, 1); s.herd = [110, 190]; out.fauna.push(s); } }
  }
  // worlds nobody has been to: a form of their own that plants and animals share, a cast, a pattern (order.js, cast.js)
  k = k0 + 1100; const O = orderOf(w); if (O) { out.order = O; arrange(w, out, O, { spec, beast, natures: [t0, t1, t2] }); }
  return w.gen && w.kind === 'land' ? settle(w, out, { spec, beast, at: (q) => { k = k0 + q; }, nat: [t0, t1, t2] }) : out;      // from generation 1 each has its place (essence/biota.js)
}
