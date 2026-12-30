// Rare matter, grades 4 to 12: where each lies. A cutter of that level takes it, and it pays for the next one and for weapons (craft/goods.js, craft/weapon.js). No world has all of them, so that every other step asks for another world. Pure.
//   MOST                  12, the last grade and the last level of a cutter
//   gradesOf(world) -> { cave, sea, guard, plant }  which grade lies where on it, or null       holds(world, grade) -> 'cave' | 'sea' | 'guard' | null
//   whereIs(grade, sys, here) -> { world, place, sun } the nearest        plantOf(world) -> the matter of its strange tree
import * as Num from '../core/numbers.js';
import { makeSystem } from '../universe/system.js';
import { hash2, Rng } from '../core/hash.js';
import { strange } from './finds.js';

export const MOST = 12;
const HOME = 2907729923;                                         // where every journey begins: 5, 7 and 9 are there, and the stone of 12 stands by the first landing
export const PLACE = { vein: 'Rich rocks in the mountains', cave: 'Deep in a large cave', sea: 'At the bottom of the sea', guard: 'Next to a giant creature' };
const memo = new WeakMap();
export function gradesOf(w) {
  let g = memo.get(w); if (g) return g; const r = new Rng(hash2(w.seed, 0x64ad), 'grades'), a = r.next(), b = r.next(), c = r.next(), d = r.next(), sea = w.land?.sea ?? null; g = w.seed === HOME ? { cave: 5, sea: 7, guard: 9, plant: 5 } : { cave: w.kind === 'land' || w.kind === 'moon' ? (a < 0.4 ? 5 : 6) : null, sea: w.kind === 'land' && sea !== null && sea > -25 ? (b < 0.45 ? 7 : 8) : null, guard: w.kind === 'dark' ? (c < 0.65 ? 11 : 12) : w.kind === 'land' ? (c < 0.3 ? 9 : c < 0.7 ? 10 : c < 0.93 ? 11 : 12) : null, plant: w.kind === 'land' ? 5 + Math.floor(d * 8) : null }; memo.set(w, g); return g;
}
export const holds = (w, n) => { const g = gradesOf(w); return g.cave === n ? 'cave' : g.sea === n ? 'sea' : g.guard === n ? 'guard' : null; };
const near = new Map();
export function whereIs(n, sys, here = null) {
  if (n <= 4) return here && ['land', 'moon', 'dark'].includes(here.kind) ? { world: here, place: 'vein', sun: null } : null; const at = here && holds(here, n); if (at) return { world: here, place: at, sun: null }; const k = `${sys?.p}|${n}`; if (near.has(k)) return near.get(k); let out = null; for (const b of sys?.bodies || []) { const p = holds(b.world, n); if (p) { out = { world: b.world, place: p, sun: null }; break; } }
  if (!out && sys?.sun?.place) for (const s of Num.sunsNear(...sys.sun.place, 24, 90)) { if (s.n === sys.p || s.n < 3) continue; const S = makeSystem(s.n), b = S?.bodies?.find((x) => holds(x.world, n)); if (b) { out = { world: b.world, place: holds(b.world, n), sun: S.sun?.name || '', p: s.n }; break; } } near.set(k, out); return out;
}
export const plantOf = (w) => { const g = gradesOf(w).plant; return g ? strange(w.seed, g, w) : null; };
