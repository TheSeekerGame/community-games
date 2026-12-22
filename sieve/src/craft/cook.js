// Cooking: up to three things in the pot, and what the meal does to whoever eats it. Pure rules.
// The same five properties as in the analyser mean the same here: what makes a hard tool makes a strong arm.
//
//   edible(item)            plants, caps, kelp and fish go in; wood, stone, metal and crystal do not
//   cook(items) -> { key, id, effects: [{ prop, k }], secs, name, tint }      k: 1..3, how strongly. The order does not matter
//   effect(meal, prop) -> 0..3       SIGN: what each does      stats(meal) -> what the body and the tools get from it
import { PROPS, propsOf } from './matter.js';
import { hash2, hashStr } from '../core/hash.js';

const FOOD = new Set(['flower', 'fungus', 'fibre', 'kelp', 'fish', 'graft']);
export const edible = (it) => !!it && FOOD.has(it.kind);
export const DOES = { hard: 'Cutting power', light: 'Slow fall', springy: 'High jump', live: 'Speed', clear: 'Scan range' };
const BASE = 150, FISH = 90, EACH = 30;                         // seconds of a meal; what a fish adds; what each further thing adds
//                 how much of a property there usually is in food: what counts is being more of it than that
const USUAL = { hard: 0.35, light: 3.4, springy: 3.3, live: 0.8, clear: 0.7 }, WEIGHT = { hard: 1.9, light: 1.3, springy: 1.2, live: 2.0, clear: 1.6 };
export function cook(items) {
  const L = items.filter(edible).slice(0, 3); if (!L.length) return null; const sum = Object.fromEntries(PROPS.map((p) => [p, 0])); for (const it of L) { const q = propsOf(it); for (const p of PROPS) sum[p] += (q[p] - USUAL[p]) * WEIGHT[p]; }
  const kinds = new Set(L.map((x) => x.kind)).size, fish = L.filter((x) => x.kind === 'fish').length, n = L.length, order = PROPS.slice().sort((a, b) => sum[b] - sum[a] || PROPS.indexOf(a) - PROPS.indexOf(b)), top = order[0];
  // one thing gives one effect; two kinds of thing together keep a second one; and variety makes it stronger
  const effects = [{ prop: top, k: Math.max(1, Math.min(3, Math.round(sum[top] / n * 0.8 + (n - 1) * 0.45 + (kinds - 1) * 0.35))) }]; if (kinds > 1) effects.push({ prop: order[1], k: Math.max(1, Math.min(2, Math.round(sum[order[1]] / n * 0.7 + (kinds - 1) * 0.4))) });
  const ids = L.map((x) => (x.species ?? x.seed) >>> 0).sort((a, b) => a - b), id = ids.reduce((h, x) => hash2(h, x), hashStr('meal')), tint = [0, 1, 2].map((i) => L.reduce((s, x) => s + (x.tint?.[i] ?? 0.4), 0) / n);
  return { key: ids.join('.'), id, effects, secs: BASE + FISH * fish + EACH * (n - 1), fish, n, kinds, name: nameOf(L, fish, id), tint };
}
const WET = ['broth', 'soup', 'stew'], DRY = ['tea', 'infusion', 'stew'];
function nameOf(L, fish, id) { const first = (L.find((x) => x.kind === 'fish') || L[0]).name || 'plant', kind = (fish ? WET : DRY)[L.length - 1]; void id; return `${first} ${kind}`; }
export const effect = (meal, prop) => meal?.effects?.find((e) => e.prop === prop)?.k || 0;
// multipliers and additions, for the game to use as they are
export function stats(meal) { const e = (p) => effect(meal, p); return { band: e('hard') >= 3 ? 1 : 0, speed: 1 + 0.3 * e('hard'), fall: e('light') ? 1 - 0.25 * e('light') : 1, leap: 1 + 0.35 * e('springy'), pace: 1 + 0.13 * e('live'), far: 1 + 0.4 * e('clear'), stay: 1 + 0.5 * e('clear') }; }
