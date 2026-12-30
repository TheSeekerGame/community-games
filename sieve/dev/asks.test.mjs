// node dev/asks.test.mjs: what the old machines ask for grows, lies or walks about under the first sun; each asks once, takes any of a heap, and gives rich ore for it
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { kindOf } from '../src/craft/matter.js';
import { have, heapOf } from '../src/craft/heaps.js';
import { askOf, giftOf, GIFTS, WANT } from '../src/craft/asks.js';
import { beastItem } from '../src/beasts/matter.js';
import { remaindersOf } from '../src/ruins/remainders.js';
import { Requests } from '../src/game/requests.js';
import { START } from '../src/game/home-sun.js';
N.build(); const B = makeSystem(START).bodies.map((b) => b.world), S = new Set(B.flatMap((w) => { const e = ecologyOf(w); return [...e.flora, ...e.minerals].filter((s) => s.veil < 0).map((s) => heapOf({ kind: kindOf(s), species: s.id })); })), seen = {}; let n = 0;
for (const w of B) for (const u of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0]]) for (const s of remaindersOf(w).near(u, 6000, []).filter((x) => x.machine)) { n++; const a = askOf(s), g = giftOf(a); seen[a.h] = (seen[a.h] || 0) + 1; assert.deepEqual(a, askOf(s)); assert(a.n >= 4 && a.n <= 10); assert(a.h === 'enemy' || S.has(a.h), a.h); assert(g.count >= 4 && g.count <= 6 && heapOf(g) === 'rare4'); } assert(n > 30, `${n} machines`); assert.equal(Object.keys(seen).length, Object.keys(WANT).length);
for (const g of GIFTS) assert.equal(heapOf({ kind: 'scrap', species: g.id, props: { hard: 5 } }), 'rare4', 'what they gave in an older save');
{ // met, fed in two goes, thanked
  const it = (kind, count, species) => ({ kind, species, seed: species, count, name: kind, props: { hard: 1 } }), sent = [], late = [], g = { satchel: [], mode: 'foot', walker: { pos: [0, 0, 9], inside: false }, body: { world: B[0] }, place: { memory: {}, parts: { ruins: { next: () => null, machines: () => [m] } } }, face: { found() {}, gain() {}, screen: () => ({ x: 5, y: 5 }) }, acts: { act() {} }, goals: {}, save() {}, bus: { emit: (t) => sent.push(t) }, work: { _spent() { g.satchel = g.satchel.filter((x) => x.count > 0); }, later: (s, f) => late.push(f), keep(x) { g.satchel.push(x); } } }, m = { id: 'q', pos: [0, 0, 10], up: [0, 0, 1], site: { seed: 5 } };
  let seed = 1; while (askOf({ seed }).h !== 'metal') seed++; m.site.seed = seed; const R = new Requests(g), all = askOf(m.site).n; assert.equal(R.offer(m).verb, ''); assert.deepEqual(R.now, { h: 'metal', n: all, have: 0 }); g.satchel.push(it('metal', 2, 7), it('metal', 1, 8), it('wood', 9, 9)); assert.equal(R.offer(m).verb, 'give 3 metal'); assert.equal(R.now.have, 3); R.give(R.offer(m)); assert.equal(have(g.satchel, 'metal'), 0); assert.equal(have(g.satchel, 'wood'), 9);
  const s = {}; R.hud(s); assert.deepEqual([s.ask.h, s.ask.have, s.ask.n], ['metal', 3, all]); g.satchel.push(it('metal', 50, 7)); R.give(R.offer(m)); assert.equal(have(g.satchel, 'metal'), 50 - (all - 3)); assert.equal(R.now, null); assert.equal(R.offer(m).verb, 'take rich ore'); late.forEach((f) => f()); assert.equal(R.offer(m), null, 'it does not ask twice'); assert(have(g.satchel, 'rare4') >= 4); R.hud(s); assert.equal(s.ask, null); assert(sent.includes('machine-fed') && sent.includes('gather'));
  assert.equal(have([beastItem('flesh', false, 4)], 'enemy'), 4);
}
console.log('ok', n, 'machines', JSON.stringify(seen));
