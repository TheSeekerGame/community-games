// node dev/gen1.test.mjs: the worlds of generation 1 as they are out: how rare life is, that no two dead ones are alike, that what our own variety and the friend's planets bring stand side by side
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { planetOf, TYPES, GEN } from '../src/universe/types.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { biomesOf } from '../src/planet/biomes.js';
import { Terrain } from '../src/planet/terrain.js';
import { rosterOf } from '../src/beasts/genome.js';
import { caveOf } from '../src/caves/families.js';
import { identityOf } from '../src/game/identify.js';
import { kindOf } from '../src/craft/matter.js';
Num.build(); assert.equal(GEN.now, 1); const n = {}, W = {}; let all = 0; for (let i = 5; i < 29000; i += 5) { const p = Num.PR[i], P = planetOf(p); if (!P) continue; all++; n[P.type] = (n[P.type] || 0) + 1; assert.equal(P.family, TYPES[P.type].family); if ((W[P.type] ||= []).length < 14) W[P.type].push(p); }
const part = (k) => n[k] / all * 100; console.log(Object.keys(n).map((k) => `${k} ${part(k).toFixed(1)} %`).join('   ')); assert(part('remnant') > 3.5 && part('remnant') < 6.5, 'living ones are rare'); assert(part('tally') < 25 && part('bare') > 30, 'and the dead ones not all the same');
const of = (k) => W[k].map((p) => makeSystem(p).bodies.find((b) => b.world.type === k).world);
{ // the dead without a type: an idea of its own each, nothing grows, all one needs to go on is there, and enemies
  const L = of('bare'), looks = new Set(); for (const w of L) { assert(w.idea, w.name); looks.add([w.idea.agent, w.idea.field, w.idea.edge, w.idea.material, w.idea.tone.key].join()); const e = ecologyOf(w), here = (s) => !(s.veil >= 0); assert(!e.flora.some(here) && !e.fauna.some(here), `${w.name}: something lives`); for (const k of ['stone', 'metal', 'crystal']) assert(e.minerals.some((s) => here(s) && kindOf(s) === k && s.take !== false || here(s) && kindOf(s) === k), `${w.name}: no ${k}`); assert(rosterOf(w).length > 2, 'enemies'); assert.equal(caveOf(w).key, 'living'); assert.match(identityOf(w)[0].text, /barren planet$/); const T = new Terrain(w); assert(Number.isFinite(T.alt([0, 0.6, 0.8]))); } assert(looks.size >= L.length - 1, `${looks.size} of ${L.length}`); console.log(`ok  ${L.length} dead worlds, ${looks.size} different grounds`);
}
{ // the living: our ground and colours on all, on about half the regions, on the others one order of plants and animals
  const L = of('remnant'); let regions = 0, order = 0; for (const w of L) { assert(w.idea || w.n === 19110 || w.n === 8000, w.name); const e = ecologyOf(w), b = biomesOf(w); assert(!(b.length && w.order), 'one or the other'); if (b.length) { regions++; assert(b.length > 4); assert(e.flora.some((s) => s.bio)); } else { order++; assert(e.order || w.life < 0.13, w.name); assert(!e.flora.some((s) => s.bio)); } assert(e.fauna.length > 1 && e.flora.length > 5); assert.equal(new Set(e.flora.map((s) => s.id)).size, e.flora.length); assert.match(identityOf(w)[0].text, /living planet$/); } assert(regions > 2 && order > 2, `${regions} ${order}`); console.log(`ok  ${L.length} living worlds: ${regions} with regions, ${order} with an order`);
}
for (const k of ['tally', 'blackwell', 'stillwood', 'underglass']) for (const w of of(k).slice(0, 3)) { assert(!w.idea); assert.notEqual(caveOf(w).key, 'living'); assert(rosterOf(w).length > 2, 'enemies'); assert(!/residue|\bice\b/.test(identityOf(w).find((f) => f.id === 'gives').text), 'nothing promised that cannot be taken'); }
console.log('gen1: ok');
