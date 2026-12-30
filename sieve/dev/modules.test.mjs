// node dev/modules.test.mjs [worlds, 60]      what beasts leave for weapons: is there a way to every ability and to every kind of top. How soon, and the store that takes them: dev/trio.test.mjs
import assert from 'node:assert/strict';
import * as R from '../src/craft/weapon.js';
import * as M from '../src/craft/modules.js';
import * as T from '../src/craft/trio.js';
import { rosterOf } from '../src/beasts/genome.js';
import { makeWorld } from '../src/universe/world.js';
import * as Num from '../src/core/numbers.js';
import { baseOf } from '../src/craft/parts.js';
const N = +process.argv[2] || 60, lists = Array.from({ length: N }, (_, i) => rosterOf(makeWorld(1003 + i * 397, Num.sunOf(1003 + i * 397)))), all = [...Object.keys(R.CARDS), 'echo', 'titan'];
// the abilities of all the parts of all who live there, those of the strong ones apart
const often = {}, rare = {}, heads = {}, to = (o, L) => { for (const c of new Set(L)) o[c] = (o[c] || 0) + 1; }, of = (b, elite) => Object.values(T.partsOf(b, M.yields(b), elite)).filter(Boolean).flatMap((id) => T.part(id).cards); for (const L of lists) { to(often, L.flatMap((b) => of(b, false))); to(rare, L.flatMap((b) => of(b, true))); to(heads, L.map((b) => baseOf(M.yields(b).head)).filter(Boolean)); }
const pc = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${Math.round(n / N * 100)}`).join(', '); console.log(`on how many of 100 worlds: ${pc(often)}\nfrom strong ones: ${pc(rare)}\ntops: ${pc(heads)}`);
const none = all.filter((c) => !c.includes('.') && !often[c] && !rare[c]); console.log('on no part of these worlds:', none.join(', ') || 'none'); assert(none.length <= 4, none.join());
for (const h in R.HEADS) if (!['sword', 'spear', 'hammer'].includes(h)) assert(heads[h] >= N * 0.05, `${h}: on ${heads[h] || 0} of ${N}`);
const lacks = {}; for (const L of lists) { for (const b of L) { const Y = M.yields(b); assert(Y.mods.length >= 2 && Y.mods.every((c) => R.CARDS[c]) && Y.rare.every((c) => R.card(c)) && (!Y.head || T.part(Y.head)), b.name); assert.deepEqual(M.yields({ ...b }), Y, 'always the same'); }
  // the page says who has what one has not got
  for (const p of T.PLACES) { const Q = M.sources(L, T.fresh(), p); if (!Q.length) lacks[p] = (lacks[p] || 0) + 1; for (const { spec, id } of Q) { assert.equal(T.placeOf(id), p); assert(spec.name); const S = T.give(T.fresh(), id); assert(!M.sources(L, S, p).some((q) => q.id === id)); const it = M.partThing(id); assert(it.name && it.tint.every(Number.isFinite)); } } }
console.log('worlds where nobody has one:', JSON.stringify(lacks), 'of', N); assert(!lacks.mid && !lacks.low && (lacks.top || 0) <= N * 0.05); console.log('modules: ok');
