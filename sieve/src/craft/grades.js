// The long way up: levels 5 to 12. To 4 a tool goes by what it is made of; from there each level is paid from three places: much of something ordinary (the machines bring it), a little of a rare
// matter that only a cutter of the level before can cut, and parts of creatures. Each rare matter has its place, and no world has all of them, so that every other level asks for another world. Pure.
//   MOST, FROM            12, 5                    levelOf(craft, id)     1..12        lifted(id, stats, extra) -> the stats with that many levels on them
//   priceOf(id, level) -> [{ what: 'plain' | 'rare' | 'part', n, grade?, fine? }]      fill(price, items) -> [{ ...., have, picks: [[item, n]] }]
//   gradesOf(world) -> { cave, sea, guard, plant }  which grade lies where on it, or null       holds(world, grade) -> 'cave' | 'sea' | 'guard' | null
//   whereIs(grade, sys, here) -> { world, place, sun } the nearest        plantOf(world) -> the matter of its strange tree
import * as Num from '../core/numbers.js';
import { makeSystem } from '../universe/system.js';
import { hash2, Rng } from '../core/hash.js';
import { gradeOf, strange } from './finds.js';
import { propsOf } from './matter.js';

export const FROM = 5, MOST = 12;
const HOME = 2907729923;                                         // where every journey begins: 5, 7 and 9 are there, and the stone of 12 stands by the first landing
export const PLACE = { vein: 'Rich rocks in the mountains', cave: 'Deep in a large cave', sea: 'At the bottom of the sea', guard: 'Next to a giant creature' };
// what grows with a level, and by how much of itself each time. What is not here stays as it is
const GROW = { cutter: { speed: 0.12, gain: 0.08 }, blade: { edge: 'x' }, lance: { edge: 'x' }, maul: { edge: 'x' }, plating: { life: 0.16, guard: 0.09 }, rod: { far: 0.05, lure: 0.08 }, lamp: { light: 0.09 }, scanner: { far: 0.12, quick: 0.06 }, boots: { leap: 0.03, pace: 0.02 }, wing: { glide: 0.05 }, bike: { speed: 0.045, leap: 0.05 }, scooter: { swim: 0.07 }, drive: { speed: 0.12 }, jets: { jet: 0.05 }, glove: { pick: 0.1 }, radar: { range: 0.15 }, cooker: { long: 0.05, rich: 0.03 }, builder: { reach: 0.06 }, pocket: { quick: 0.12 } };
export const EDGE = 1.24, canLevel = (id) => !!GROW[id], mainKeys = (id) => (id === 'cutter' ? ['band', 'speed'] : Object.keys(GROW[id] || {}));
const top = (p) => Math.max(1, ...Object.values(p || {}));
export function levelOf(C, id) { const e = C.levels?.[id] || 0, G = C.gear[id]; if (e) return 4 + e; if (!G?.parts?.length) return G ? 1 : 0; return id === 'cutter' ? Math.min(4, G.stats.band) : Math.min(4, Math.max(1, top(G.parts[0].props) - 1)); }
export const CORED = new Set(['blade', 'lance', 'maul']), CORE = 1.5;      // a rare core in a weapon: half as strong again
export function lifted(id, s, e, core = 0) { if (core && s && CORED.has(id)) s = { ...s, edge: s.edge * CORE }; if (!s || !(e > 0) || !GROW[id]) return s; const o = { ...s }; for (const k in GROW[id]) if (o[k] !== undefined) { const g = GROW[id][k]; o[k] = g === 'x' ? o[k] * EDGE ** e : o[k] * (1 + g * e); } if (id === 'plating') o.guard = Math.min(0.6, o.guard); if (id === 'cutter') o.band = 4 + e; return o; }
const FIGHT = new Set(['cutter', 'blade', 'lance', 'maul', 'plating']), PLAIN = [30, 45, 60, 80, 100, 125, 150, 180], RARE = [4, 5, 5, 6, 6, 7, 8, 9], PART = [3, 4, 2, 3, 3, 4, 5, 6];
export function priceOf(id, n) { const i = n - FROM; if (i < 0 || n > MOST) return null; const k = FIGHT.has(id) ? 1 : 0.5, c = (v) => Math.max(1, Math.round(v * k)); return [{ what: 'plain', n: c(PLAIN[i]) }, { what: 'rare', n: c(RARE[i]), grade: n - 1 }, { what: 'part', n: c(PART[i]), fine: n >= 7 }]; }
const serves = (q, it) => (q.what === 'plain' ? it.kind === 'metal' && !it.find && !it.beast && !gradeOf(it) : q.what === 'rare' ? gradeOf(it) === q.grade && it.kind !== 'fungus' : !!it.beast && (!q.fine || top(propsOf(it)) >= 5));
// the most plentiful of what will do first; the plain matter is one kind, the rest may be mixed
export function fill(price, items) { return price.map((q) => { const L = items.filter((x) => serves(q, x)).sort((a, b) => (q.what === 'part' ? top(propsOf(a)) - top(propsOf(b)) : 0) || (b.count || 1) - (a.count || 1)), picks = []; let have = 0; if (q.what === 'plain') { if (L[0]) { have = L[0].count || 1; picks.push([L[0], Math.min(q.n, have)]); } } else for (const x of L) { const m = Math.min(q.n - Math.min(have, q.n), x.count || 1); if (m > 0) picks.push([x, m]); have += x.count || 1; } return { ...q, have, picks, full: have >= q.n }; }); }

// ---- where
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
