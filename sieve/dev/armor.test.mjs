// Armor (src/craft/armor.js): what every bottom part of many creatures does in every piece, the words, making and changing it, and what it all comes to.      node dev/armor.test.mjs
import assert from 'node:assert/strict';
import * as A from '../src/craft/armor.js';
import * as T from '../src/craft/trio.js';
import { WHAT } from '../src/craft/parts.js';
import { yields } from '../src/craft/modules.js';
import { rosterOf } from '../src/beasts/genome.js';
import { makeWorld } from '../src/universe/world.js';
import { sunOf } from '../src/core/numbers.js';
const lows = new Set(); for (let i = 0; i < 160; i++) { const n = 1003 + i * 397; for (const b of rosterOf(makeWorld(n, sunOf(n)))) for (const e of [false, true]) lows.add(T.partsOf(b, yields(b), e).low); }
const seen = new Set(), none = new Set(); let good = 0; for (const p of lows) for (const at of A.AT) { const d = A.does(at, p), q = { at, m: 'metal', p }; if (!d) { none.add(p.slice(2).split('|')[0]); continue; } good++; assert(WHAT[d.what]); assert(!(['chest', 'boots'].includes(at) && ['ghost', 'ready'].includes(d.what))); const s = A.says(q); assert(!/undefined|null|\[|  /.test(s + A.named(q)), s); seen.add(s); }
console.log(`${lows.size} parts, ${seen.size} different lines, ${none.size} that do nothing in armor: ${[...none].slice(0, 12)}`); assert(good / lows.size / 4 > 0.97, 'nearly every one can be used'); assert(seen.size > 45); for (const s of [...seen].slice(0, 8)) console.log(' ', s);
const id = [...lows].find((p) => A.does('boots', p)?.what === 'chill'), rich = () => 99; let S = T.give(T.fresh(), id);
assert.deepEqual(A.body(T.fresh()), { life: 100, leap: 1, pace: 1, pick: 0, gifts: [] }); assert.equal(A.makeArmor(S, { at: 'boots', m: 'wood', p: null }, () => 5), null, 'too little wood');
let r = A.makeArmor(S, { at: 'boots', m: 'wood', p: null }, rich); assert.deepEqual(r.pay.map((q) => [q.k, q.n]), [['wood', 6]]); S = r.S; assert.equal(S.wears.boots, r.k, 'the first one is put on'); assert.equal(A.body(S).leap, 1.36); assert.equal(A.named(A.worn(S).boots), 'Wood Boots');
assert.deepEqual(A.feeOf(S, r.k, { at: 'boots', m: 'wood', p: id }, rich).map((q) => [q.k, q.n]), [['metal', 4]]); assert.deepEqual(A.feeOf(S, r.k, { at: 'boots', m: 'metal', p: id }, rich).map((q) => [q.k, q.n]), [['metal', 10]]); const k = r.k; r = A.alterArmor(S, k, { at: 'boots', m: 'metal', p: id }, rich); S = r.S; assert.equal(A.says(S.gear[k]), 'Dashing freezes the ground.'); assert.equal(A.named(S.gear[k]), 'Frost Boots'); assert(T.has(S, id), 'the part is still there for others');
r = A.makeArmor(S, { at: 'boots', m: 'stone', p: null }, rich); S = r.S; assert.equal(S.wears.boots, k, 'the second lies in the bag'); assert.deepEqual(A.lying(S), [r.k]); S = A.put(S, r.k); assert.equal(S.wears.boots, r.k); S = A.put(S, r.k); assert.equal(S.wears.boots, null, 'taken off'); assert.equal(A.makeArmor(S, { at: 'boots', m: 'metal', p: 'l:fire|zz' }, rich), null, 'a part one has not');
S = A.put(S, k); assert.deepEqual(A.body(S).gifts.map((g) => [g.gift.when, g.gift.what]), [['dashing', 'chill']]); { const L = T.lift(JSON.parse(JSON.stringify(S))); assert.deepEqual([L.gear, L.wears.boots, L.next], [S.gear, k, S.next], 'kept'); }
for (const [m, life] of [[1, 160], [2, 360], [3, 660]]) { const G = {}, w = {}; A.old({ plating: m }).forEach(([at, x], i) => { G[i] = { at, m: x, p: null }; w[at] = String(i); }); assert.equal(A.body({ gear: G, wears: w }).life, life); }
{ // what one shoots counts for gloves and visor too: all that flies at once is one hit, what an effect itself sends out is none; and another weapon in the hand does not make old enemies new
  const { Gifts } = await import('../src/fight/gifts.js'), H = { t: 1 }, G = new Gifts({ H, W: {}, E: {} }), went = [], suit = (when) => ({ gift: { when, how: 'at', what: 'daze' }, el: '', tier: 0, suit: true }), b = { mid: [0, 0, 0] }, c = { mid: [0, 0, 0] }, S = { shot: {} }; G.go = (o) => went.push(o.g.when);
  G.arm(null, 10, [suit('fifth'), suit('fresh')], true); for (let i = 0; i < 10; i++) { H.t += 1; G.flown(b, S); G.flown(b, S); G.flown(b, { shot: { gift: true } }); } assert.deepEqual(went, ['fresh', 'fifth', 'fifth']); G.arm(null, 10, [suit('fresh')], true); H.t += 1; G.flown(b, S); G.hit(b, b.mid, {}, false); assert.equal(went.length, 3); G.hit(c, c.mid, {}, false); assert.equal(went.length, 4);
}
console.log('armor: ok');
