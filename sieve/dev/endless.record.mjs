// What every sun and world of the first part of the pyramid was before the pyramid lost its end (December 2026),
// folded into sums. endless.test.mjs compares with them. Write new sums only if old worlds are MEANT to change:
//   node dev/endless.record.mjs write
// Worlds are taken as those one has been to (KEPT in universe/world.js): their ground must stay. LATER: what came to a world afterwards and lies beside the old
// numbers, moving none of them, and the colour `snow`, which was changed on purpose (2026-12-29). The sums were taken from the published game before all that, f818c2f.
import { writeFileSync } from 'node:fs';
import * as Num from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { SEEN } from '../src/universe/world.js';
import * as W from '../src/universe/world.js'; const { makeWorld } = W, LATER = new Set(['shape', 'great', 'cap', 'shore', 'skin', 'g2', 'gen', 'family', 'type']);
import { hash2, hash3, hash4, hashStr, Rng } from '../src/core/hash.js';
globalThis.location ??= { search: '' };
const L = await import('../src/space/lattice.js'), { Terra } = await import('../src/planet/terrain.js');
export function sums() { SEEN.has = () => true; try { return all(); } finally { delete SEEN.has; } }      // as somebody has them who was there before worlds had ideas: those may never change
function all() {
  if (W.KEPT) W.KEPT.has = () => true; Num.build(); const out = {}, { PR, COUNT, D } = Num, S = (k, list) => { let h = 7; for (const x of list) h = hash2(h, typeof x === 'string' ? hashStr(x) : hashStr(JSON.stringify(x, (k, v) => (k === 'parent' ? v?.id : LATER.has(k) || (k === 'snow' && typeof v === 'object') ? undefined : v)))); out[k] = h; };
  let h = 7; for (let i = 0; i < COUNT; i++) h = hash3(h, PR[i], D[PR[i]]); out.suns = h;                                 // every sun and its depth
  h = 7; for (let i = 0; i < COUNT; i += 3) h = hash2(h, hashStr(Num.nameOf(PR[i]))); out.names = h;
  const pick = []; for (let i = 0; i < 260; i++) pick.push(PR[i]); for (let i = 1; i <= 60; i++) pick.push(PR[COUNT - i]); for (let i = 0; i < 1700; i++) pick.push(PR[(i * 634 + 271) % COUNT]);
  pick.forEach((p, i) => { if (i % 40 === 0) S(`systems${i / 40}`, pick.slice(i, i + 40).map((q) => makeSystem(q))); });       // whole systems, every number in them
  S('worlds', Array.from({ length: 1500 }, (_, i) => { const n = 1 + (i * 719) % COUNT; return makeWorld(n, Num.sunOf(n)); }));
  S('ground', [1000, 19110, 30030, 255255, 1077871].map((n) => { const T = new Terra(makeWorld(n, Num.sunOf(n))), r = new Rng(n), o = []; for (let i = 0; i < 60; i++) { const a = r.next() * 6.28, z = r.next() * 2 - 1, s = Math.sqrt(1 - z * z); o.push(T.alt([Math.cos(a) * s, z, Math.sin(a) * s])); } return o; }));
  S('places', pick.map((p) => [L.sunAt(p), L.sunLum(p, D[p]), L.starColor(p, D[p]), Num.place(p), Num.factor(p - 1), Num.chain(p)]));
  S('near', [709, 213799, 998513, 14986589].map((p) => Num.sunsNear(...Num.place(p), 24, 400)));
  S('hashes', [[1, 2], [4294967295, 5], [-3, 9], [2 ** 31, 7], [1e9, 3e9]].map(([a, b]) => [hash2(a, b), hash3(a, b, a), hash4(a, b, 1, 2), new Rng(a, 'x').next()])); return out;
}
if (process.argv[2] === 'write') { writeFileSync(new URL('./endless.sums.json', import.meta.url), JSON.stringify(sums(), null, 1) + '\n'); console.log('written'); }
