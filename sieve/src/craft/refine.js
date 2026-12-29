// Making a material better: three pieces of it and one piece of another give two pieces of a better one. Pure rules, and simple ones:
// the second gives what it has most of, as long as the first has less of it, and that goes up by one, never past what the second has.
//
//   gives(base, add) -> prop | null       what would go up; null if the second has nothing to give, or the first has been refined three times
//   refine(base, add) -> item | null      the better one, count MAKES. The same two, always the same. It is of the first one's kind
//   canRefine(base, add) -> bool          and there is enough of both
//   upOf(it) -> { prop: times } | null       what was done to it, how often: shown on it wherever it is drawn. Things kept from before this was written down tell it by their name
//   named(plain, times) -> 'Blue Metal +1'      what it is called. How often, not what for: `Light Blue Metal` would be a colour
//   recipeFor(items, slot) -> { base, add, item } | null      two things one has that would come out fit for that place of a plan
import { propsOf } from './matter.js';
import { hash2, hash3 } from '../core/hash.js';
import { mix } from '../core/color.js';

export const named = (plain, n) => (n > 0 ? `${plain} +${n}` : plain);
export const NEEDS = 3, ADDS = 1, MAKES = 2, MOST = 3;
const SAID = { hardened: 'hard', lightened: 'light', tempered: 'springy', charged: 'live', clarified: 'clear' };      // how such things were named in journeys begun before 2026-12-29
const ORDER = ['clear', 'live', 'hard', 'springy', 'light'];      // of two it has as much of, the rarer
export const strongest = (it) => { const p = propsOf(it); return ORDER.reduce((a, k) => (p[k] > p[a] ? k : a)); };
export function upOf(it) { if (!it) return null; if (it.up) return it.up; const p = SAID[String(it.name || '').split(' ')[0]] || (it.refined ? it.gave : null); return p ? { [p]: it.refined || 1 } : null; }
const NOT = new Set(['water', 'brew', 'fish', 'note', 'answer', 'graft', 'flower', 'fungus']);
export const refinable = (it) => !!it && !NOT.has(it.kind), helps = (it) => !!it && !['water', 'brew', 'note', 'answer', 'graft'].includes(it.kind);
const idOf = (x) => (x.species ?? x.id ?? x.seed) >>> 0;

export function gives(base, add) {
  if (!refinable(base) || !helps(add) || base === add || idOf(base) === idOf(add) || (base.refined || 0) >= MOST) return null; const a = propsOf(base), b = propsOf(add); let best = null; for (const p of ORDER) if (b[p] > a[p] && (!best || b[p] > b[best])) best = p; return best;
}
export function refine(base, add, makes = MAKES) {
  const p = gives(base, add); if (!p) return null; const props = { ...propsOf(base) }, plain = base.plain || base.name || base.kind, id = hash3(idOf(base), idOf(add), 0x5ef1); props[p]++;
  const was = upOf(base) || {}; return { ...base, uid: hash2(id, 7), species: id, seed: id, root: base.root ?? base.seed ?? id, props, up: { ...was, [p]: (was[p] || 0) + 1 }, plain, name: named(plain, (base.refined || 0) + 1), refined: (base.refined || 0) + 1, count: makes, tint: base.tint && add.tint ? mix(base.tint, add.tint, 0.3) : base.tint || add.tint || null, of: [base.name || base.kind, add.name || add.kind], gave: p };
}
export const canRefine = (base, add) => !!gives(base, add) && (base.count || 1) >= NEEDS && (add.count || 1) >= ADDS;
export function recipeFor(items, ok) { for (const base of items) if (refinable(base) && (base.count || 1) >= NEEDS) for (const add of items) if (canRefine(base, add)) { const item = refine(base, add); if (ok(item)) return { base, add, item }; } return null; }
