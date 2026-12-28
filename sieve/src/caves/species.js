// What lives and lies in the caves of a world and nowhere else: things to take, and strange company. Plain specs like those of essence/ecology.js.
//   cavernOf(world) -> { caps, reeds, glass, ore, eggs: in every cave; bloom, amber, heart: only in some sorts of cave (decor.js), life: { motes, sleepers, pillar, ribbon, grazers, floaters, strider } }      life: null where they do not live
//   huesOf(world, plan) -> the colours of one cave: wall, wall2, floor, glow, glow2 (light), haze
import { Rng, hash2, hash3 } from '../core/hash.js';
import { mix, shift, scale, luma } from '../core/color.js';
import { clamp } from '../core/math.js';
import { START } from '../game/home-sun.js';

// lights of the deep: none of them is a colour of leaves or of day
const LIGHTS = [[0.10, 0.72, 0.62], [0.16, 0.46, 0.95], [0.46, 0.28, 0.95], [0.42, 0.80, 0.26], [0.95, 0.50, 0.16], [0.95, 0.30, 0.42], [0.42, 0.78, 0.90]];
const PAIR = [[0, 4], [1, 5], [2, 0], [3, 2], [4, 1], [5, 6], [6, 4], [0, 2], [1, 3]];
const memo = new WeakMap();
const NAMES = {
  caps: ['lantern cap', 'pit lamp', 'low moon', 'dim cap', 'sleeper cap', 'night loaf', 'slow lamp', 'cellar cap'], reeds: ['bead reed', 'drip reed', 'string reed', 'deep rush', 'cold rush', 'thread reed', 'dark wand', 'wet wand'],
  glass: ['night glass', 'cold lamp', 'deep frost', 'root glass', 'quiet quartz', 'cave ice', 'drowned glass', 'under quartz'], ore: ['blind iron', 'low silver', 'root copper', 'black tin', 'cold brass', 'deep nickel', 'hill iron', 'old lead'], eggs: ['cave pearl', 'round stone', 'nest stone', 'stone egg', 'drop stone', 'rolled stone', 'milk stone', 'wet marble'],
  bloom: ['pit rose', 'deep bloom', 'hall flower', 'blind lily', 'night orchid', 'root bloom', 'still flower', 'cold rose'], amber: ['cave amber', 'dark honey', 'old resin', 'slow glass', 'wall sap', 'stone honey', 'night resin', 'dry sap'], heart: ['cave heart', 'deep star', 'hill heart', 'first stone', 'pit star', 'under sun', 'root star', 'black sun'],
  grazers: ['pale browser', 'blind lamb', 'moss turner', 'stone mouse', 'cap eater', 'low walker', 'cellar calf', 'slow nibbler'], floaters: ['hall lantern', 'drifting bell', 'air jelly', 'cave moon', 'soft lamp', 'slow bell'], strider: ['pillar walker', 'long shadow', 'hall giant', 'roof brusher', 'tall sleeper', 'deep stilt'],
  motes: ['dark midges', 'lamp flies', 'pit sparks', 'small lights'], sleepers: ['hanging sleeper', 'ceiling purse', 'folded one', 'root bat'], pillar: ['walking stone', 'false pillar', 'slow stone', 'stone that moves'], ribbon: ['tunnel eel', 'long swimmer', 'air eel', 'hall ribbon'],
};
export function cavernOf(w) {
  let o = memo.get(w); if (o) return o; const r = new Rng(w.seed, 'cavern'), c = w.chord || [1, 0, 0, 0, 0, 0, 0, 0], top = Math.max(...c) || 1, tone = c.indexOf(Math.max(...c)), pair = PAIR[r.int(0, PAIR.length - 1)], g1 = LIGHTS[pair[0]], g2 = LIGHTS[pair[1]], home = w.sun === START, most = home ? 4 : 5; void top;
  const chord = (t) => { const q = c.map((v) => v * 0.55); q[t] += 0.6; const l = Math.hypot(...q); return q.map((v) => v / l); }, P = (hard, light, springy, live, clear) => ({ hard, light, springy, live, clear });
  const make = (key, role, k, props, size, band, loot, colors, more = {}) => { const t = (tone + k * 3) % 8, id = hash3(w.seed, 0xca7e5, k); return { id, seed: id, name: r.pick(NAMES[key]), chord: chord(t), tone: t, role, veil: -1, size, props, band, loot, take: band === 0, glows: 1, find: true, cave: key, niche: { wet: [0, 1], high: [0, 1] }, colors, ...more }; };
  const dark = shift(w.pal.rock, { l: -0.12, c: 0.6 }), pale = [0.62, 0.60, 0.56], G = (g, l = 0) => shift(g, { l, c: 0.95 }), v = () => r.int(0, 1);
  o = { g1, g2,
    caps: make('caps', 'fungus', 1, P(0, 3 + v(), 4 + (home ? 0 : v()), 2 + v(), 1), 0.55, 0, 2, { a: mix(pale, g1, 0.25), b: G(g1), bark: pale, glow: g1 }),
    reeds: make('reeds', 'reed', 2, P(0, 5, 3 + v(), 1 + v(), 2 + v()), 1.25, 0, 3, { a: mix(dark, g2, 0.2), b: G(g2), bark: dark, glow: g2 }),
    glass: make('glass', 'crystal', 3, P(3, 1, 0, Math.min(most, 4), most), 1.5, 2, 3, { a: mix(g1, pale, 0.35), b: G(g1, 0.08), bark: dark, glow: g1 }),
    ore: make('ore', 'stone', 4, P(most, 0, 3 + v(), 3 + v(), 0), 1.5, 3, 4, { a: dark, b: G(g2), bark: dark, glow: g2 }, { ore: true }),
    eggs: make('eggs', 'stone', 5, P(3, 1, 1 + v(), 1, 3 + v()), 0.6, 1, 3, { a: pale, b: mix(pale, g2, 0.2), bark: pale, glow: mix(pale, g2, 0.35) }, { loose: true }), life: null };
  { const q = new Rng(w.seed, 'cavern more'), n = r.pick; void n; const more = (key, role, k, props, size, band, loot, colors, x) => { const o = make(key, role, k, props, size, band, loot, colors, x); o.name = q.pick(NAMES[key]); return o; }, u = () => q.int(0, 1), first = q.int(0, 2);      // drawn apart, so that all the rest stays as it was
    o.bloom = more('bloom', 'flower', 6, P(0, first === 0 ? most : 3 + u(), first === 1 ? most : 3, first === 2 ? most : 3 + u(), 3 + u()), 0.9, 0, 2, { a: G(g2, 0.06), b: mix(g2, [1, 0.9, 0.8], 0.4), bark: dark, glow: g2 }); o.amber = more('amber', 'crystal', 7, P(2, 3 + u(), most, 3, 3 + u()), 0.7, 2, 3, { a: [0.78, 0.42, 0.12], b: [0.95, 0.66, 0.26], bark: dark, glow: mix([0.95, 0.5, 0.14], g1, 0.3) }); o.heart = more('heart', 'crystal', 8, P(5, 2, 2, 4, 5), 1.9, 4, 5, { a: mix(g1, g2, 0.5), b: G(g1, 0.1), bark: dark, glow: mix(mix(g1, g2, 0.5), [1, 1, 1], 0.25) }); }
  const beast = (key, role, k, size, body, glow) => { const t = (tone + k * 5 + 2) % 8, id = hash3(w.seed, 0xca7e6, k); return { id, seed: id, name: r.pick(NAMES[key]), chord: chord(t), tone: t, role, veil: -1, size, medium: role === 'critter' || role === 'stalker' ? 'ground' : 'air', temper: 'calm', herd: [1, 1], night: true, glows: 1, find: true, cave: key, colors: { body, belly: shift(body, { l: 0.1 }), mark: glow, glow } }; };
  const L = { motes: beast('motes', 'drifter', 1, 1.6, G(g2), mix(g2, [1, 0.85, 0.6], 0.25)), sleepers: beast('sleepers', 'critter', 2, 0.9, mix(dark, [0.4, 0.3, 0.34], 0.4), g1), pillar: beast('pillar', 'stalker', 3, 1.7, w.pal.rock, g2), ribbon: beast('ribbon', 'flyer', 4, 9, mix(pale, g1, 0.35), g1) };
  const out = r.pick(['', '', 'sleepers', 'pillar', 'ribbon']); if (out) L[out] = null; { const q = new Rng(w.seed, 'cavern herds'), body = shift(mix(pale, q.pick([g1, g2, w.pal.rock]), q.range(0.1, 0.45)), { l: q.range(-0.16, 0.02) }), more = (key, role, k, size, b, g, x) => { const s = beast(key, role, k, size, b, g); s.name = q.pick(NAMES[key]); return Object.assign(s, x); }; L.grazers = more('grazers', 'grazer', 5, q.range(0.5, 1.1), body, g2, { herd: [3, 7], shy: q.chance(0.5) }); L.floaters = q.chance(0.8) ? more('floaters', 'drifter', 6, q.range(0.5, 1.3), G(g1, -0.05), g1) : null; L.strider = more('strider', 'giant', 7, q.range(6, 11), shift(w.pal.rock, { l: -0.04 }), g2); } o.life = L; memo.set(w, o); return o;      // the lights are everywhere, of the others most
}
// all of it in one list, for whoever looks a species up; empty where there are no caves
export const cavernAll = (w) => { if (w.kind !== 'land' && w.kind !== 'moon') return []; const { caps, reeds, glass, ore, eggs, bloom, amber, heart, life } = cavernOf(w); return [caps, reeds, glass, ore, eggs, bloom, amber, heart, ...Object.values(life).filter(Boolean)]; };
export function huesOf(w, plan) {
  const o = cavernOf(w), r = new Rng(hash2(plan.site.seed, 0x40e5)), q = r.gauss() * 0.22, rock = w.pal.rock, k = clamp(0.13 / Math.max(0.02, luma(rock)), 0.6, 2.2), base = scale(rock, k);      // neither coal nor chalk: a lamp must have something to show
  const swap = plan.dark > 0.72, a = shift(swap ? o.g2 : o.g1, { h: q }), b = shift(swap ? o.g1 : o.g2, { h: -q }), M = { caps: [0.10, 0.9], glass: [0.16, 0.7], ribs: [0.05, 0.55], drops: [0.08, 0.8], pipes: [0.12, 0.75], webs: [0.06, 0.65] }[plan.mood];
  return { wall: mix(shift(base, { l: -0.05, c: M[1] }), a, M[0] * 0.6), wall2: mix(shift(base, { l: 0.06, c: M[1] * 0.9, h: 0.25 }), b, M[0] * 0.5), floor: mix(shift(base, { l: 0.02, c: 0.6 }), [0.20, 0.17, 0.15], 0.4), glow: a, glow2: b, haze: mix(scale(a, 0.020), [0.010, 0.012, 0.017], 0.55), rock: base };
}
