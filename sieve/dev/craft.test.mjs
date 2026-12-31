// node dev/craft.test.mjs: what counts as what, what a price takes, the shop's shelves from the first tool to the last, and that nothing asked for is out of reach by the first sun
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { START } from '../src/game/home-sun.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { rosterOf } from '../src/beasts/genome.js';
import { beastItem, partItem, BEASTLY, PARTS } from '../src/beasts/matter.js';
import { kindOf, propsOf, bandOf } from '../src/craft/matter.js';
import { VEINS, GRADES, findItem, matterOf } from '../src/craft/finds.js';
import { SCRAP, scrapItem } from '../src/craft/scrap.js';
import { HEAPS, MATS, heapOf, groupOf, nameOf, have, bill, enough, pay, worth, star, whereFrom } from '../src/craft/heaps.js';
import { GOODS, next, open, done, said, markName } from '../src/craft/goods.js';
import { Craft } from '../src/craft/gear.js';
import { CARDS, CROWNS } from '../src/craft/weapon.js';
N.build(); const S = makeSystem(START), home = S.bodies.find((b) => b.world.seed === 2907729923).world, item = (s, n = 1) => ({ kind: s.medium === 'water' ? 'fish' : kindOf(s), species: s.id, seed: s.id, chord: s.chord, count: n, name: s.name || s.role, tint: [0.3, 0.4, 0.5], find: s.find, grade: s.grade });
{ // every single thing lies in one heap, and every heap says what it is for and where it is from
  for (const h in BEASTLY) { assert.equal(heapOf(beastItem(h)), BEASTLY[h].heap); assert.equal(worth(beastItem(h)), 1); assert.equal(worth(beastItem(h, true)), 2); assert(star(beastItem(h, true)) && !star(beastItem(h))); assert.equal(nameOf(BEASTLY[h].heap), BEASTLY[h].name); } for (const el in PARTS) { assert.equal(heapOf(partItem(el)), el); assert.equal(groupOf(el), 'enemy'); assert.equal(partItem(el).name, nameOf(el)); assert(!star(partItem(el))); }
  for (const k of VEINS) assert.equal(heapOf(findItem(k)), 'rare4'); for (const [n, k] of Object.entries(GRADES)) assert.equal(heapOf(findItem(k)), `rare${n}`); assert.equal(heapOf(findItem('star')), 'metal'); assert.equal(heapOf(findItem('pearl')), 'crystal'); assert(star(findItem('star'))); for (const k in SCRAP) assert.equal(heapOf(scrapItem(k)), k === 'clear' ? 'crystal' : 'metal');
  for (const k of ['water', 'note', 'brew']) assert.equal(heapOf({ kind: k, species: 1 }), null); for (const [k, h] of Object.entries(HEAPS)) { assert(h.name && h.use && h.sign, k); assert(whereFrom(k, { work: { where: () => 'x' } }) || k === 'rare', k); assert(!/[!–—]/.test(h.name + h.use + h.how), k); }
}
{ // paying: the plain before the good, the most plentiful first, all or nothing
  const L = [beastItem('plated', true, 2), beastItem('plated', false, 3), { kind: 'metal', species: 1, count: 5 }, { kind: 'metal', species: 2, count: 9 }], n = () => L.map((x) => x.count), B = (...P) => bill(P, (k) => have(L, k)); assert.equal(have(L, 'plate'), 7); assert.equal(have(L, 'enemy'), 7); assert(!pay(L, B(['metal', 3], ['plate', 8]))); assert.deepEqual(n(), [2, 3, 5, 9]); assert(pay(L, B(['metal', 10], ['plate', 4]))); assert.deepEqual(n(), [1, 0, 4, 0]); assert(!enough(B(['metal', 5])) && enough(B(['metal', 4], ['enemy', 2])));
}
{ // the shelves: walked from the first tool to the last, never empty before the end, never more than six, and each step buys something
  let C = new Craft(), steps = 0, most = 0; const bag = () => [...Object.keys(HEAPS)].filter((k) => !['enemy', 'rare'].includes(k)).map((k) => (k.startsWith('rare') ? { ...findItem(k === 'rare4' ? 'deep iron' : GRADES[k.slice(4)], 999) } : MATS.includes(k) ? beastItem(Object.keys(BEASTLY).find((h) => BEASTLY[h].heap === k), false, 999) : k in PARTS ? partItem(k, 999) : { kind: k === 'plant' ? 'fibre' : k, species: 7, count: 999, tint: [0.1, 0.2, 0.3] }));
  assert(C.basic && C.has('lamp') && C.has('scanner') && !C.has('bike')); assert(!C.order(['cutter'], [])); assert(!C.order(['nothing'], bag())); while (C.open().length) { const L = C.open(); most = Math.max(most, L.length); const id = L[steps % L.length], was = C.level(id), k = C.next(id), before = Object.fromEntries(Object.keys(k.stats).map((s) => [s, C.stat(id, s, 0)])); assert(C.order([id], bag()), id); assert.equal(C.level(id), was + 1); assert(Object.entries(k.stats).every(([s, v]) => v >= before[s]) && Object.entries(k.stats).some(([s, v]) => v > before[s]), `${id} ${k.mark}`); assert(k.then && typeof k.line === 'string', id); C = new Craft(JSON.parse(JSON.stringify(C.save()))); if (++steps > 99) break; }
  assert.equal(steps, Object.values(GOODS).reduce((n, G) => n + G.top - G.own, 0)); assert.equal(done(C.marks).length, Object.keys(GOODS).length); assert(most <= 6); assert.equal(C.parcel.length, steps); assert.deepEqual(C.tints.bike, [[0.1, 0.2, 0.3]]); const D = new Craft(); assert(D.order(['cutter', 'cutter', 'wing'], bag(), { wing: [1, 0, 0] })); assert.equal(D.level('cutter'), 3); assert.deepEqual(D.tints.wing, [[1, 0, 0]]);
  D.floor = { wing: { glide: 1.9 } }; assert.equal(D.stat('wing', 'glide'), 1.9); { const O = new Craft({ v: 2, marks: { boots: 2, plating: 1 } }); assert.deepEqual([O.body.life, O.body.leap], [190, 1.84], 'armor bought before is worn'); } assert.equal(D.stat('jets', 'jet', 1), 1); assert.equal(markName('cutter', 3), 'Cutter 3'); assert.deepEqual(said('Jump 1.7 m'), { lead: 'Jump', value: '1.7 m' }); for (const id in GOODS) for (const [i, k] of GOODS[id].marks.entries()) if (k.price) { for (const [h, n] of k.price) assert(HEAPS[h] && n > 0, `${id} ${h}`); assert(i === 0 || k.now); }
}
{ // the first hours, by the first sun: a tool never needs what only it can cut, and every part a first card asks for walks about there
  const E = ecologyOf(home), all = [...E.flora, ...E.minerals].map((s) => [heapOf(item(s)), bandOf(s)]), can = (h, n) => all.some(([k, b]) => k === h && b <= n); assert(can('stone', 1) && can('wood', 1), 'the second cutter'); assert(can('metal', 2), 'the third'); assert(can('crystal', 3), 'the fourth'); assert(bandOf(matterOf(VEINS[0])) <= 4, 'the fifth');
  for (let n = 5; n <= 12; n++) { const [h] = next('cutter', { cutter: n - 1 }).price[0]; assert.equal(h, `rare${n - 1}`); assert(bandOf(matterOf(n === 5 ? VEINS[0] : GRADES[n - 1])) <= n - 1, `cutter ${n}`); }
  const R = S.bodies.filter((b) => ['land', 'moon', 'dark'].includes(b.world.kind)).flatMap((b) => rosterOf(b.world)), parts = new Set(R.flatMap((s) => [BEASTLY[s.hide].heap, s.element])), L = rosterOf(home); for (const c of Object.values({ ...CARDS, ...CROWNS })) assert(parts.has(c.mat), `${c.name}: no ${c.mat} by the first sun`); for (const night of [false, true]) assert(L.some((s) => s.hide === 'plated' && s.where === 'open' && ['small', 'medium'].includes(s.cls) && (s.when === 'any' || s.when === (night ? 'night' : 'day'))), 'an armored one to begin with');
}
{ const C = new Craft(), x = { kind: 'wood', species: 5, tint: [1, 1, 1], name: 'Red Wood', props: propsOf({ kind: 'wood', species: 5, chord: [] }) }; assert(C.meet(x) && !C.meet(x)); assert.equal(open(C.marks)[0], 'cutter'); }
console.log('craft ok');
