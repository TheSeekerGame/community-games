// node dev/refine.test.mjs: making materials better, what lies about ruins, and that nothing the plans ask for is out of reach by the first sun
import { VEINS, matterOf } from '../src/craft/finds.js';
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { propsOf, kindOf, PROPS } from '../src/craft/matter.js';
import { PLANS } from '../src/craft/plans.js';
import { Craft, fits } from '../src/craft/bench.js';
import { gives, refine, canRefine, recipeFor, MOST } from '../src/craft/refine.js';
import { SCRAP, scrapItem, heapsOf } from '../src/craft/scrap.js';
import { whereOf } from '../src/craft/uses.js';
import { START } from '../src/game/home-sun.js';
N.build(); const S = [], where = new Set(); for (const b of makeSystem(START).bodies) { const e = ecologyOf(b.world); for (const s of [...e.flora, ...e.minerals]) if (s.veil < 0) { S.push({ kind: kindOf(s), species: s.id, seed: s.seed, name: `x ${s.role}`, props: propsOf(s), count: 9 }); where.add(whereOf(s, b.world)); } }
for (const w of where) assert(w && !/[!\u2013\u2014]/.test(w) && w.split(' ').length < 9, `where: ${w}`);
let made = 0; for (const a of S) for (const b of S) {
  const p = gives(a, b), r = refine(a, b); assert.equal(!!p, !!r); if (!r) continue; made++; const A = propsOf(a), B = propsOf(b), R = propsOf(r); assert.equal(R[p], A[p] + 1); assert(R[p] <= B[p] && R[p] <= 5); for (const q of PROPS) if (q !== p) assert.equal(R[q], A[q]); assert.equal(r.kind, a.kind); assert.equal(refine(a, b).species, r.species); assert.notEqual(r.species, a.species); assert(a.count === 9 && b.count === 9, 'refine() itself spends nothing');
} assert(made > 300, `${made} pairs`);
{ let x = { ...S.find((q) => q.kind === 'fibre'), count: 99 }, n = 0; const cell = scrapItem('live', 9); while (gives(x, cell)) { x = { ...refine(x, cell), count: 99 }; n++; } assert.equal(n, MOST); assert.equal(propsOf(x).live, propsOf(S.find((q) => q.kind === 'fibre')).live + MOST); assert(x.name.startsWith('charged x') && !/charged charged/.test(x.name)); assert(!canRefine({ ...S[0], count: 2 }, scrapItem('hard'))); assert.equal(gives(S[0], S[0]), null); }
{ // by the first sun: all plans within reach, some of them only by looking further than the first world; the very best is not there
  const RARE = VEINS.map((k) => ({ kind: 'metal', species: matterOf(k).id, props: matterOf(k).props }));      // the builder is made of what the veins hold
  for (const P of Object.values(PLANS)) for (const s of P.slots) assert((P.id === 'builder' ? [...S, ...RARE] : S).some((x) => fits(s, x)) || S.some((a) => S.some((b) => { const r = refine(a, b); return r && fits(s, r); })), `${P.id} ${s.id}`); for (const p of ['hard', 'live', 'clear']) assert(Math.max(...S.map((x) => x.props[p])) < 5, `${p} 5 is not by the first sun`);
  assert.equal(gives(S.find((x) => x.kind === 'stone' && x.props.hard === 3), S.find((x) => x.kind === 'metal')), 'hard', 'metal makes stone harder');
  const q = recipeFor([{ ...S.find((x) => x.kind === 'stone' && x.props.hard === 3), count: 3 }, { ...S.find((x) => x.kind === 'metal'), count: 1 }], (x) => x.props.hard >= 4 && x.kind === 'stone'); assert(q, 'stone and metal: hard 4');
}
{ const site = { id: 'R5', seed: 77 }, h = heapsOf(site); assert.deepEqual(h, heapsOf(site)); const all = new Set(); let some = 0; for (let i = 0; i < 1000; i++) { const L = heapsOf({ id: 'R' + i, seed: i * 7919 }); if (L.length) some++; assert(L.length <= 1); for (const x of L) { all.add(x.prop); assert.equal(x.n, 1); } } assert(some > 80 && some < 160, `scrap at ${some} of 1000 ruins: rare`); assert.equal(all.size, PROPS.length); for (const p of PROPS) { const it = scrapItem(p, 2); assert.equal(it.props[p], 5); assert.equal(it.species, scrapItem(p).species); assert(SCRAP[p].name); } }
{ const C = new Craft(); C.meet({ ...refine(S.find((x) => x.kind === 'stone'), scrapItem('live')) }); const k = Object.values(C.known)[0]; assert(k.refined === 1 && k.of.length === 2); C.track = 5; assert.equal(new Craft(JSON.parse(JSON.stringify(C.save()))).track, 5); }
console.log('ok', made, 'pairs');
