// Where modules lie (craft/tree.js), and what a crystal of one is to the cutter. Every world has up to four kinds, one in each of its places: high in the mountains, in a large cave, at the bottom of the sea, beside a giant. What it is like there says much of which: heat, frost, storms, wet. Pure, the same for everybody.
//   lodesOf(world) -> { vein, cave, sea, guard }      a module id each, or null       BAND[id]: the cutter level it takes
//   lodeMatter(id) -> what the cutter knows it as      modOf(key) -> id | null, from the key of such a matter       whereLode(id, sys, here) -> { world, place, sun } | null, the nearest
import { deep } from './waters.js';
import * as Num from '../core/numbers.js';
import { makeSystem } from '../universe/system.js';
import { hash2, Rng } from '../core/hash.js';
import { matterOf } from './finds.js';
import { MODS } from './tree.js';

// place: [module, cutter level, how common, what world it likes]
const IN = {
  vein: [['burst', 3, 1], ['stun', 3, 1], ['push', 2, 0.7], ['pool', 3, 1, 'wet'], ['fire', 2, 1, 'hot'], ['ice', 2, 1, 'cold'], ['shock', 3, 1, 'storm'], ['acid', 3, 1, 'wet'], ['mark', 4, 0.9], ['shell', 4, 0.8]],
  cave: [['p2', 4, 2.4], ['pierce', 4, 1], ['return', 4, 1], ['repeat', 5, 1], ['seek', 5, 1.2], ['big', 5, 1], ['drain', 5, 0.8], ['ricochet', 6, 1.2]],
  sea: [['p3', 7, 2], ['pull', 6, 1], ['tie', 7, 1], ['orbit', 6, 1], ['drain', 6, 0.7]],
  guard: [['p4', 10, 2], ['ricochet', 8, 1], ['repeat', 8, 1], ['seek', 8, 1], ['pull', 9, 0.7], ['orbit', 9, 0.7]],
};
export const BAND = {}; for (const L of Object.values(IN)) for (const [id, n] of L) BAND[id] = Math.min(BAND[id] ?? 99, n); BAND.p5 = 10;
const HOME = 2907729923, likes = { hot: (w) => (w.heat > 0.3 ? 5 : 0.15), cold: (w) => (w.heat < -0.25 ? 5 : 0.15), wet: (w) => (w.wet > 0.55 ? 2.5 : 0.4), storm: (w) => ((w.air?.storm ?? 0) > 0.5 ? 4 : 0.4) }, memo = new WeakMap();
export function lodesOf(w) {
  let g = memo.get(w); if (g) return g; const r = new Rng(hash2(w.seed, 0x3d0d), 'lodes'), land = w.kind === 'land', sea = w.land?.sea ?? null, one = (k, some) => { const L = IN[k], i = r.weighted(L.map(([, , n, x]) => n * (x ? likes[x](w) : 1))), ok = r.next() < some; return ok ? L[i][0] : null; };
  g = w.seed === HOME ? { vein: 'burst', cave: 'p2', sea: 'p3', guard: 'ricochet' } : { vein: land || w.kind === 'moon' || w.kind === 'dark' ? one('vein', 0.8) : null, cave: land || w.kind === 'moon' ? one('cave', 0.7) : null, sea: land && sea !== null && deep(w) ? one('sea', 0.65) : null, guard: land || w.kind === 'dark' ? one('guard', 0.6) : null };
  memo.set(w, g); return g;
}
const COMES = { vein: 0, cave: 1, sea: 2, guard: 3 };
export const lodeKey = (id, place) => `mod ${id} ${COMES[place] ?? 0}`, modOf = (key) => { const q = String(key).split(' '); return q[0] === 'mod' && MODS[q[1]] ? q[1] : null; };
const made = new Map(), rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 1.6);
export function lodeMatter(key) {
  let m = made.get(key); if (m) return m; const [, id, at] = key.split(' '), place = Object.keys(COMES)[+at] || 'vein', c = rgb(MODS[id].col), band = IN[place].find((q) => q[0] === id)?.[1] ?? BAND[id], b = matterOf('ice quartz');
  made.set(key, m = { ...b, id: hash2(0x3d0d, Object.keys(MODS).indexOf(id) * 8 + +at), name: `${MODS[id].name} Crystal`, band, loot: 0, size: 2.2, mod: id, colors: { a: c, b: c, body: c, bark: [0.03, 0.03, 0.04], glow: c } }); m.seed = m.id; return m;
}
export const LIES = { vein: 'High in the mountains', cave: 'In a large cave', sea: 'On the sea floor', guard: 'Next to a giant' };
const near = new Map(), has = (w, id) => { const L = lodesOf(w); return Object.keys(L).find((k) => L[k] === id) || null; };
export function whereLode(id, sys, here = null) {
  const at = here && has(here, id); if (at) return { world: here, place: at, sun: null }; const k = `${sys?.p}|${id}`; if (near.has(k)) return near.get(k); let out = null; for (const b of sys?.bodies || []) { const p = has(b.world, id); if (p) { out = { world: b.world, place: p, sun: null }; break; } }
  if (!out && sys?.sun?.place) for (const s of Num.sunsNear(...sys.sun.place, 24, 60)) { if (s.n === sys.p || s.n < 3) continue; const S = makeSystem(s.n), b = S?.bodies?.find((x) => has(x.world, id)); if (b) { out = { world: b.world, place: has(b.world, id), sun: S.sun?.name || '', p: s.n }; break; } } near.set(k, out); return out;
}
