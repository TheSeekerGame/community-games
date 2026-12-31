// How good a piece of a material is: 0..4, Common to Legendary. The kind still says what a thing is made of (craft/heaps.js); how rare its material is says how good it gets: armor gives more health,
// a weapon does more damage, a potion is stronger. Tools, vehicles and buildings ask for the kind alone, and are paid with the most common first. Pure; dev/rarity.test.mjs. The idea, the names and the colors are antoni-minkiewicz's.
//   RARITY[n] -> { name, ink }      rarityOf(item)      rareOf(spec, world): the same, of what still stands there
//   One species is the same everywhere it is seen, so a planet has its metal, and that is good or not. It goes by where one finds it: dead planets have the least, harsh ones more, living ones the most.
//   What lies in caves and what comes off large enemies is Rare at least; rare ore goes by its grade
import { unit, hash2 } from '../core/hash.js';
import { chain } from '../core/numbers.js';
import { START } from '../game/home-sun.js';
import { TYPES, typeOf, planetOf } from '../universe/types.js';
import { hideOf } from '../beasts/matter.js';
import { gradeOf } from './finds.js';
import { propsOf } from './matter.js';

export const RARITY = [{ name: 'Common', ink: '#c3c9cf' }, { name: 'Uncommon', ink: '#8fdc8a' }, { name: 'Rare', ink: '#7fb6ff' }, { name: 'Epic', ink: '#cf9cff' }, { name: 'Legendary', ink: '#ffc04d' }];
// up to which draw a thing is Common, Uncommon, Rare, Epic. Never changed lightly: it is what everybody has in the bag
const ODDS = { start: [0.72, 1], counted: [0.58, 0.9, 0.985, 1], hollow: [0.42, 0.8, 0.965, 1], harsh: [0.24, 0.62, 0.89, 0.985], living: [0.16, 0.5, 0.82, 0.955] }, LIES = new Set(['wood', 'heart', 'stone', 'metal', 'crystal', 'fibre', 'flower', 'fungus', 'kelp', 'fish']);
export function placeOf(n, sun) { if (sun === START) return 'start'; const P = planetOf(sun); if (P?.n === n) return P.family; if (!chain(sun).includes(n)) return 'counted'; const t = typeOf(n, sun); return t ? TYPES[t].family : 'harsh'; }
const known = new Map();
function drawn(id, from) { if (!from?.sun) return 0; const k = `${id}.${from.n}.${from.sun}`; let r = known.get(k); if (r === undefined) { const u = unit(hash2(id >>> 0, 733)), O = ODDS[placeOf(from.n, from.sun)]; r = O.findIndex((v) => u < v); if (r < 0) r = 4; if (known.size > 4000) known.clear(); known.set(k, r); } return r; }
export function rarityOf(it) {
  if (!it) return 0; if (hideOf(it)) return Math.max(...Object.values(propsOf(it))) >= 5 ? 2 : 0; const g = gradeOf(it), id = it.root ?? it.species ?? it.seed; if (g) return Math.max(it.find ? 2 : 1, g >= 9 ? 4 : g >= 5 ? 3 : g >= 4 ? 2 : 1);
  return Math.max(it.find ? 2 : 0, LIES.has(it.kind) ? drawn(id, it.from) : 0);
}
export const rareOf = (spec, w, kind) => rarityOf({ kind, species: spec.id, grade: spec.grade, find: spec.find, from: { n: w.n, sun: w.sun } });
