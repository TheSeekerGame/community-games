// What things are made of, and how hard they are to take. Pure rules over species (essence/ecology.js) and items.
//
//   PROPS                      what a material can be: hard, light, springy, live (it carries a charge), clear. Each 0..5
//   word(prop)                 what it is called on the screen: `live` reads as alive, so it is `electric` there, and `springy` is `elastic`, a word most languages have
//   kindOf(spec)               what one gets from it: wood, heart (of a giant), stone, metal, crystal, fibre, flower, fungus, kelp ...
//   propsOf(spec | item)       -> { hard, light, springy, live, clear }, whole numbers. The same species, always the same
//   bandOf(spec)               0 by hand, 1..4 bands: how hard it is. A tool with as many bands or more can take it
//   lootOf(spec, size, gain)   how many pieces come of it
//   tintOf(spec, world)        its colour, linear: what a tool made of it looks like
import { clamp } from '../core/math.js';
import { mix, shift } from '../core/color.js';
import { unit, hash2 } from '../core/hash.js';

export const PROPS = ['hard', 'light', 'springy', 'live', 'clear'], word = (p) => (p === 'live' ? 'electric' : p === 'springy' ? 'elastic' : p);
//               hard light springy live clear
const BASE = {
  wood: [1.2, 2, 2.7, 0, 0], heart: [3.1, 1, 2.2, 0.8, 0], stone: [3.5, 0, 0, 0.2, 0], crystal: [3.3, 1, 0, 2.6, 3.4], metal: [4, 1, 1, 2.8, 0], fibre: [0, 3.6, 3, 0, 0.3],
  flower: [0, 3.4, 1, 0.8, 1.2], fungus: [0.4, 3.6, 2, 1, 0], kelp: [0, 2.4, 4, 0.4, 0.8], fish: [0.8, 1.6, 3.2, 1, 0], note: [0, 5, 0, 3, 5], answer: [2, 4, 3, 4, 4], graft: [1, 3, 3, 2, 1], residue: [0, 1.2, 1, 0.4, 0], ice: [1.2, 1, 0, 0, 4.4],
};
//             Still Tide Ember Haze Gale Glass Loam Spark: what each nature adds, all of it, to something wholly of that nature
const ADD = { hard: [1.4, 0, 1.2, -0.6, 0, 1.6, 0.6, 0.4], light: [-0.6, 0, 0.2, 2, 2, 0, -0.8, 0.6], springy: [-0.8, 2, 0, 0.4, 1.4, -1, 1.4, 0], live: [0, 0.4, 1.4, 0, 0.4, 0.4, 0, 3.4], clear: [0.6, 1, 0, 0.4, 0.4, 2.2, -0.6, 0.4] };
const KIND = { tree: 'wood', giant: 'heart', shrub: 'fibre', reed: 'fibre' };
export const kindOf = (s) => (s.fuel ? s.fuel : s.ore ? 'metal' : KIND[s.role] || s.role || s.kind);
const idOf = (x) => (x.species ?? x.id ?? x.seed) >>> 0;
export function propsOf(x) {
  if (x.props) return x.props; const kind = x.role ? kindOf(x) : x.kind, B = BASE[kind] || BASE.flower, id = idOf(x), out = {};
  PROPS.forEach((p, i) => { let v = B[i]; for (let t = 0; t < 8; t++) v += ADD[p][t] * (x.chord?.[t] || 0); v += (unit(hash2(id, 91 + i)) - 0.5) * (B[i] > 0.7 ? 1.3 : 0.4); out[p] = B[i] <= 0 ? clamp(Math.floor(v), 0, 2) : clamp(Math.round(v), 0, 5); }); if (kind === 'stone') out.hard = 3; if (kind === 'metal') out.hard = 4; return out;      // one step after another: stone cuts metal, metal cuts most crystal, the hardest crystal cuts the hearts of giants
}
export function bandOf(s) {
  if (s.band !== undefined) return s.band;
  const p = propsOf(s); switch (s.role) {
    case 'tree': return p.hard >= 3 ? 2 : 1; case 'giant': return 4; case 'stone': return s.loose ? 1 : s.ore ? 2 : s.size > 3 ? 3 : 2; case 'crystal': return p.hard >= 4 ? 3 : 2; default: return 0;
  }
}
export function lootOf(s, size = s.size, gain = 1) { const n = s.loot || { tree: 3 + size * 0.16, giant: 9 + size * 0.1, stone: s.loose ? 2 : s.ore ? 3 : 2 + size * 1.1, crystal: 1 + size * 0.7, shrub: 2, reed: 2 }[s.role] || 1; return Math.max(1, Math.round(n * gain)); }
export function tintOf(s, w) { const c = s.colors || {}; return (s.role === 'tree' || s.role === 'giant' ? shift(mix(c.bark, c.glow, s.role === 'giant' ? 0.5 : 0.36), { l: 0.05, c: 1.25 }) : s.ore ? c.glow : s.role === 'stone' ? w?.pal?.rock : s.role === 'crystal' ? c.glow : c.a) || [0.5, 0.5, 0.5]; }
