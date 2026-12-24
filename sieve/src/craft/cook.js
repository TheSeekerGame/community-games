// Cooking: up to three things in the pot, and what the meal does to whoever eats it. Pure rules, and simple ones:
// every ingredient has one effect, always the same; the same effect twice or three times is that much stronger; a fish makes it last longer.
//
//   edible(item)            plants, caps, kelp and fish go in; wood, stone, metal and crystal do not
//   effectOf(item) -> prop  the one thing it does
//   cook(items) -> { key, id, effects: [{ prop, k }], secs, name, tint }      k: 1..3. The order does not matter
//   COFFEE                  a meal too: it can always be had and needs nothing
//   effect(meal, prop) -> 0..3      gives(e) -> what one effect does, in words and numbers      stats(meal) -> what the body and the tools get from it
import { PROPS, propsOf } from './matter.js';
import { hash2, hashStr } from '../core/hash.js';

const FOOD = new Set(['flower', 'fungus', 'fibre', 'kelp', 'fish', 'graft']), MAX = 3;
export const edible = (it) => !!it && FOOD.has(it.kind);
const BASE = 180, FISH = 90;                                    // seconds of a meal; what each fish adds
//                 how much of a property there usually is in food: what counts is being more of it than that
const USUAL = { hard: 0.35, light: 3.4, springy: 3.3, live: 0.8, clear: 0.7 }, WEIGHT = { hard: 1.9, light: 1.3, springy: 1.2, live: 2.0, clear: 1.6 };
export function effectOf(it) { const q = propsOf(it); return PROPS.reduce((a, p) => ((q[p] - USUAL[p]) * WEIGHT[p] > (q[a] - USUAL[a]) * WEIGHT[a] ? p : a)); }
export function cook(items) {
  const L = items.filter(edible).slice(0, MAX); if (!L.length) return null; const n = {}; for (const it of L) { const p = effectOf(it); n[p] = (n[p] || 0) + 1; }
  const effects = PROPS.filter((p) => n[p]).map((prop) => ({ prop, k: n[prop] })).sort((a, b) => b.k - a.k), fish = L.filter((x) => x.kind === 'fish').length, ids = L.map((x) => (x.species ?? x.seed) >>> 0).sort((a, b) => a - b), tint = [0, 1, 2].map((i) => L.reduce((s, x) => s + (x.tint?.[i] ?? 0.4), 0) / L.length);
  return { key: ids.join('.'), id: ids.reduce((h, x) => hash2(h, x), hashStr('meal')), effects, secs: BASE + FISH * fish, fish, n: L.length, name: nameOf(L, fish), tint };
}
export const COFFEE = { key: 'coffee', id: hashStr('coffee'), effects: [{ prop: 'live', k: 1 }], secs: 120, fish: 0, n: 0, name: 'coffee', tint: [0.12, 0.07, 0.04] };
const WET = ['broth', 'soup', 'stew'], DRY = ['tea', 'infusion', 'stew'];
function nameOf(L, fish) { const first = (L.find((x) => x.kind === 'fish') || L[0]).name || 'plant'; return `${first} ${(fish ? WET : DRY)[L.length - 1]}`; }
export const effect = (meal, prop) => meal?.effects?.find((e) => e.prop === prop)?.k || 0;
export const DOES = { hard: 'Cut faster', light: 'Swim faster', springy: 'Jump higher', live: 'Run faster', clear: 'Scan further' };
const STEP = { hard: 30, light: 25, springy: 35, live: 15, clear: 40 };      // percent for each
export const gives = ({ prop, k }, rich = 1) => `${DOES[prop]} +${Math.round(STEP[prop] * k * rich)}%`;
// multipliers, for the game to use as they are
export function stats(meal) { const e = (p) => 1 + STEP[p] / 100 * effect(meal, p) * (meal?.rich || 1); return { band: effect(meal, 'hard') >= 3 ? 1 : 0, speed: e('hard'), swim: e('light'), leap: e('springy'), pace: e('live'), far: e('clear'), stay: 1 + 0.5 * effect(meal, 'clear') }; }
