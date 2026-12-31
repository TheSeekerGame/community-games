// What lives and lies in the caves of a world and nowhere else: things to take, and strange company. Plain specs like those of essence/ecology.js.
//   cavernOf(world) -> { caps, reeds, glass, ore, eggs: in every cave; bloom, amber, heart: only in some sorts of cave (decor.js), life: { motes, sleepers, pillar, ribbon, grazers, floaters, strider } }      life: null where they do not live
//   huesOf(world, plan) -> the colours of one cave: wall, wall2, floor, glow, glow2 (light), haze
import { Rng, hash2, hash3, hashStr } from '../core/hash.js';
import { mix, shift, scale, luma, colorWord } from '../core/color.js';
import { clamp } from '../core/math.js';
import { firstOld } from '../universe/types.js';
import { caveOf, partsOf, FAMILIES } from './families.js';
import { deepOf } from './deep.js';
import { formsOf } from './dress.js';
import { folkOf } from './folk.js';

// lights of the deep: none of them is a colour of leaves or of day
const LIGHTS = [[0.10, 0.72, 0.62], [0.16, 0.46, 0.95], [0.46, 0.28, 0.95], [0.42, 0.80, 0.26], [0.95, 0.50, 0.16], [0.95, 0.30, 0.42], [0.42, 0.78, 0.90]];
const PAIR = [[0, 4], [1, 5], [2, 0], [3, 2], [4, 1], [5, 6], [6, 4], [0, 2], [1, 3]];
const memo = new WeakMap();
// what each is called: its colour and this, or for some always the same
const NOUN = { caps: 'Mushroom', reeds: 'Grass', glass: 'Crystal', ore: 'Metal', bloom: 'Flower', amber: 'Crystal', grazers: 'Walker', floaters: 'Floater', motes: 'Flies', sleepers: 'Bat' }, SAME = { eggs: 'Round Cave Stone', heart: 'Big Cave Crystal', strider: 'Cave Giant', pillar: 'Walking Stone', ribbon: 'Flying Snake' };
const LIT = new Set(['caps', 'reeds', 'glass', 'ore', 'bloom', 'floaters', 'motes']), nameOf = (key, c) => SAME[key] || `${colorWord(LIT.has(key) ? c.glow : key === 'amber' ? c.b : c.body)} Cave ${NOUN[key]}`;      // LIT: its light is what one sees of it
// what a cave of a family holds: { finds: { key: spec }, life: null }. The row says what they are (family/<key>/row.js finds), here they get the numbers that make them known
const others = new WeakMap();
export function findsOf(w, row) {
  let M = others.get(w); if (!M) others.set(w, M = {}); let o = M[row.key]; if (o) return o; const c = w.chord || [1, 0, 0, 0, 0, 0, 0, 0], tone = c.indexOf(Math.max(...c)); let k = 0;
  const make = (key, { name, props, ...more }) => { const t = (tone + ++k * 3) % 8, id = hash3(w.seed, hashStr(`cave ${row.key}`), k), q = c.map((v) => v * 0.55); q[t] += 0.6; const l = Math.hypot(...q); return { id, seed: id, name, chord: q.map((v) => v / l), tone: t, role: 'stone', veil: -1, size: 1, props: { hard: 0, light: 0, springy: 0, live: 0, clear: 0, ...props }, band: 0, loot: 2, take: !more.band, glows: 0, find: true, cave: key, family: row.key, niche: { wet: [0, 1], high: [0, 1] }, ...more, colors: { a: w.pal.rock, b: w.pal.rock, bark: w.pal.rock, glow: [0, 0, 0], ...more.colors } }; };
  const L = partsOf(row).finds(w, make, new Rng(w.seed, `cavern ${row.key}`)), finds = {}; for (const s of L) finds[s.cave] = s; return (M[row.key] = { finds, life: null });
}
export function cavernOf(w) {
  let o = memo.get(w); if (o) return o; const r = new Rng(w.seed, 'cavern'), c = w.chord || [1, 0, 0, 0, 0, 0, 0, 0], top = Math.max(...c) || 1, tone = c.indexOf(Math.max(...c)), pair = PAIR[r.int(0, PAIR.length - 1)], own = deepOf(w)?.glow, g1 = own ? own[0] : LIGHTS[pair[0]], g2 = own ? own[1] : LIGHTS[pair[1]], home = firstOld(w), most = home ? 4 : 5; void top;
  const chord = (t) => { const q = c.map((v) => v * 0.55); q[t] += 0.6; const l = Math.hypot(...q); return q.map((v) => v / l); }, P = (hard, light, springy, live, clear) => ({ hard, light, springy, live, clear });
  const make = (key, role, k, props, size, band, loot, colors, more = {}) => { const t = (tone + k * 3) % 8, id = hash3(w.seed, 0xca7e5, k); r.next(); return { id, seed: id, name: nameOf(key, colors), chord: chord(t), tone: t, role, veil: -1, size, props, band, loot, take: band === 0, glows: 1, find: true, cave: key, niche: { wet: [0, 1], high: [0, 1] }, colors, ...more }; };
  const dark = shift(w.pal.rock, { l: -0.12, c: 0.6 }), pale = [0.62, 0.60, 0.56], G = (g, l = 0) => shift(g, { l, c: 0.95 }), v = () => r.int(0, 1);
  o = { g1, g2,
    caps: make('caps', 'fungus', 1, P(0, 3 + v(), 4 + (home ? 0 : v()), 2 + v(), 1), 0.55, 0, 2, { a: mix(pale, g1, 0.25), b: G(g1), bark: pale, glow: g1 }),
    reeds: make('reeds', 'reed', 2, P(0, 5, 3 + v(), 1 + v(), 2 + v()), 1.25, 0, 3, { a: mix(dark, g2, 0.2), b: G(g2), bark: dark, glow: g2 }),
    glass: make('glass', 'crystal', 3, P(3, 1, 0, Math.min(most, 4), most), 1.5, 2, 3, { a: mix(g1, pale, 0.35), b: G(g1, 0.08), bark: dark, glow: g1 }),
    ore: make('ore', 'stone', 4, P(most, 0, 3 + v(), 3 + v(), 0), 1.5, 3, 4, { a: dark, b: G(g2), bark: dark, glow: g2 }, { ore: true }),
    eggs: make('eggs', 'stone', 5, P(3, 1, 1 + v(), 1, 3 + v()), 0.6, 1, 3, { a: pale, b: mix(pale, g2, 0.2), bark: pale, glow: mix(pale, g2, 0.35) }, { loose: true }), life: null };
  { const q = new Rng(w.seed, 'cavern more'), more = (key, role, k, props, size, band, loot, colors, x) => { const o = make(key, role, k, props, size, band, loot, colors, x); q.next(); return o; }, u = () => q.int(0, 1), first = q.int(0, 2);      // drawn apart, so that all the rest stays as it was
    o.bloom = more('bloom', 'flower', 6, P(0, first === 0 ? most : 3 + u(), first === 1 ? most : 3, first === 2 ? most : 3 + u(), 3 + u()), 0.9, 0, 2, { a: G(g2, 0.06), b: mix(g2, [1, 0.9, 0.8], 0.4), bark: dark, glow: g2 }); o.amber = more('amber', 'crystal', 7, P(2, 3 + u(), most, 3, 3 + u()), 0.7, 2, 3, { a: [0.78, 0.42, 0.12], b: [0.95, 0.66, 0.26], bark: dark, glow: mix([0.95, 0.5, 0.14], g1, 0.3) }); o.heart = more('heart', 'crystal', 8, P(5, 2, 2, 4, 5), 1.9, 4, 5, { a: mix(g1, g2, 0.5), b: G(g1, 0.1), bark: dark, glow: mix(mix(g1, g2, 0.5), [1, 1, 1], 0.25) }); }
  if (o.amber.name === o.glass.name) o.amber.name = 'Bright Cave Crystal';
  const beast = (key, role, k, size, body, glow) => { const t = (tone + k * 5 + 2) % 8, id = hash3(w.seed, 0xca7e6, k); r.next(); return { id, seed: id, name: nameOf(key, { body, glow }), chord: chord(t), tone: t, role, veil: -1, size, medium: role === 'critter' || role === 'stalker' ? 'ground' : 'air', temper: 'calm', herd: [1, 1], night: true, glows: 1, find: true, cave: key, colors: { body, belly: shift(body, { l: 0.1 }), mark: glow, glow } }; };
  const L = { motes: beast('motes', 'drifter', 1, 1.6, G(g2), mix(g2, [1, 0.85, 0.6], 0.25)), sleepers: beast('sleepers', 'critter', 2, 0.9, mix(dark, [0.4, 0.3, 0.34], 0.4), g1), pillar: beast('pillar', 'stalker', 3, 1.7, w.pal.rock, g2), ribbon: beast('ribbon', 'flyer', 4, 9, mix(pale, g1, 0.35), g1) };
  const out = r.pick(['', '', 'sleepers', 'pillar', 'ribbon']); if (out) L[out] = null; { const q = new Rng(w.seed, 'cavern herds'), body = shift(mix(pale, q.pick([g1, g2, w.pal.rock]), q.range(0.1, 0.45)), { l: q.range(-0.16, 0.02) }), more = (key, role, k, size, b, g, x) => { const s = beast(key, role, k, size, b, g); q.next(); return Object.assign(s, x); }; L.grazers = more('grazers', 'grazer', 5, q.range(0.5, 1.1), body, g2, { herd: [3, 7], shy: q.chance(0.5) }); L.floaters = q.chance(0.8) ? more('floaters', 'drifter', 6, q.range(0.5, 1.3), G(g1, -0.05), g1) : null; L.strider = more('strider', 'giant', 7, q.range(6, 11), shift(w.pal.rock, { l: -0.04 }), g2); } { const D = deepOf(w); if (D) company(w, L, D, pale, G); } o.life = L; memo.set(w, o); return o;      // the lights are everywhere, of the others most
}
// worlds with an idea of their own: only two to four of them live there, and those who walk and float have the form of the life above. Some are tiny and many, some as large as a room
function company(w, L, D, pale, G) {
  const q = new Rng(w.seed, 'deep folk'), [F, F2] = formsOf(w), body = shift(mix(pale, w.pal.rock, q.range(0, 0.45)), { l: q.range(-0.14, 0.06) }), n = q.int(2, 4), keep = q.shuffle(['grazers', 'grazers', 'floaters', 'strider', 'sleepers', 'pillar', 'ribbon', 'motes']).slice(0, n); for (const k in L) if (!keep.includes(k)) L[k] = null; const how = q.pick([0, 1, 1, 2]), own = (k, F, size) => { const s = L[k]; if (!s) return; s.form = F; s.kinds = folkOf(F, q); s.size = size; s.colors = { ...s.colors, body, belly: shift(body, { l: 0.08 }) }; s.gaze = q.chance(0.4); };
  if (!L.floaters && keep.includes('floaters')) keep.push('motes'); own('grazers', F, [0.3, 0.9, 2.1][how]); if (L.grazers) L.grazers.many = [3, 1.4, 0.5][how]; own('floaters', q.chance(0.5) ? F : F2, q.pick([0.35, 0.9, 2])); own('strider', F, q.range(6, 11)); void D; void G;
}
// all of it in one list, for whoever looks a species up; empty where there are no caves
export const cavernAll = (w) => { if (w.kind !== 'land' && w.kind !== 'moon') return []; const row = caveOf(w); if (row !== FAMILIES.living) return Object.values(findsOf(w, row).finds); const { caps, reeds, glass, ore, eggs, bloom, amber, heart, life } = cavernOf(w); return [caps, reeds, glass, ore, eggs, bloom, amber, heart, ...Object.values(life).filter(Boolean)]; };
export function huesOf(w, plan) {
  if (plan.family) {      // as bright as its row says, and its own colours over that
    const row = FAMILIES[plan.family], K = row.rock, r = new Rng(plan.site.seed, `hues ${row.key}`), base = shift(scale(w.pal.rock, clamp(K.bright / Math.max(0.01, luma(w.pal.rock)), 0.05, 12)), { c: K.chroma }), top = Math.max(...base), rock = top > 0.95 ? base.map((v) => v * 0.95 / top) : base, o = { wall: shift(rock, { l: -0.03 }), wall2: shift(rock, { l: 0.05 }), floor: shift(rock, { l: 0.03, c: 0.9 }), glow: rock.map((v) => v * 0.5), glow2: rock.map((v) => v * 0.5), haze: row.light.fog, rock };
    return { ...o, ...partsOf(row).hues?.(w, plan, r, o) };
  }
  const o = cavernOf(w), Dp = plan.deep, r = new Rng(hash2(plan.site.seed, 0x40e5)), q = r.gauss() * (Dp ? 0.12 : 0.22), rock = w.pal.rock, k = clamp((Dp ? Dp.tone : 0.13) / Math.max(0.02, luma(rock)), 0.6, 2.2), base = scale(rock, k);      // neither coal nor chalk: a lamp must have something to show
  const swap = plan.dark > 0.72, a = shift(swap ? o.g2 : o.g1, { h: q }), b = shift(swap ? o.g1 : o.g2, { h: -q }), M = { caps: [0.10, 0.9], glass: [0.16, 0.7], ribs: [0.05, 0.55], drops: [0.08, 0.8], pipes: [0.12, 0.75], webs: [0.06, 0.65] }[plan.mood];
  if (Dp) { const f = scale(mix(w.pal.g1, w.pal.sand || w.pal.g0, 0.4), Dp.tone / Math.max(0.03, luma(w.pal.g1))), m = Dp.air.mist; return { wall: mix(shift(base, { l: -0.04 }), a, 0.05), wall2: mix(shift(base, { l: 0.05, h: 0.12 }), b, 0.04), floor: mix(shift(base, { l: 0.02 }), f, Dp.floor), glow: a, glow2: b, haze: mix(scale(a, 0.012 + 0.03 * m), scale(shift(base, { c: 0.8 }), 0.05 + 0.1 * m), 0.35), rock: base }; }
  return { wall: mix(shift(base, { l: -0.05, c: M[1] }), a, M[0] * 0.6), wall2: mix(shift(base, { l: 0.06, c: M[1] * 0.9, h: 0.25 }), b, M[0] * 0.5), floor: mix(shift(base, { l: 0.02, c: 0.6 }), [0.20, 0.17, 0.15], 0.4), glow: a, glow2: b, haze: mix(scale(a, 0.020), [0.010, 0.012, 0.017], 0.55), rock: base };
}
