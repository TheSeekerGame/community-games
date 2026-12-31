// node dev/rarity.test.mjs: how rare a material is, where the good ones are, and what comes of it
import assert from 'node:assert/strict';
import * as Num from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { planetOf } from '../src/universe/types.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { cavernAll } from '../src/caves/species.js';
import { kindOf } from '../src/craft/matter.js';
import { RARITY, rarityOf, rareOf } from '../src/craft/rarity.js';
import { findItem, GRADES, VEINS } from '../src/craft/finds.js';
import { beastItem, partItem } from '../src/beasts/matter.js';
import { have, pay, bill, enough, ranked, nameOf, heapOf } from '../src/craft/heaps.js';
import * as A from '../src/craft/armor.js'; import * as T from '../src/craft/trio.js';
Num.build(); const ok = (s) => console.log(`ok  ${s}`);
for (const k of VEINS) assert.equal(rarityOf(findItem(k)), 2); for (const g in GRADES) assert.equal(rarityOf(findItem(GRADES[g])), g >= 9 ? 4 : 3); assert.equal(rarityOf(beastItem('flesh', true)), 2); assert.equal(rarityOf(beastItem('flesh')), 0); assert.equal(rarityOf(partItem('fire')), 0); assert.equal(rarityOf({ kind: 'water' }), 0);
{ // where: the metal of a planet is one, and better on living and harsh ones
  const by = {}, seen = {}; for (let i = 5; i < 29000; i += 11) { const p = Num.PR[i], P = planetOf(p); if (!P || (seen[P.family] || 0) >= 45) continue; seen[P.family] = (seen[P.family] || 0) + 1; const w = makeSystem(p).bodies.find((b) => !b.parent && b.world.n === P.n)?.world; if (!w) continue; const e = ecologyOf(w), B = by[P.family] ||= { n: [0, 0, 0, 0, 0], best: 0, metal: [0, 0, 0, 0, 0] }; let best = 0, m = 0; for (const s of [...e.flora, ...e.minerals]) { if (s.fuel || s.scenery || s.role === 'tuft' || s.veil >= 0) continue; const k = kindOf(s), r = rareOf(s, w, k); assert.equal(r, rarityOf({ kind: k, species: s.id, from: { n: w.n, sun: w.sun }, find: s.find, grade: s.grade }), 'in the bag as on the ground'); B.n[r]++; best = Math.max(best, r); if (k === 'metal') m = Math.max(m, r); } B.metal[m]++; for (const s of cavernAll(w)) if (!s.medium) assert(rareOf(s, w, kindOf(s)) >= 2, 'what lies in caves is good'); }
  const good = (f, k = 'n') => { const L = by[f][k], all = L.reduce((a, b) => a + b); return (L[2] + L[3] + L[4]) / all; }; for (const f in by) console.log(f.padEnd(8), 'all', by[f].n.join(' '), '  best metal', by[f].metal.join(' '), ' Rare or better', `${Math.round(good(f) * 100)}%`); assert(good('counted') < good('hollow') && good('hollow') < good('harsh') && good('harsh') < good('living')); assert(good('living', 'metal') > good('counted', 'metal')); assert(by.living.n[4] > 0); assert.equal(by.counted.n[4], 0); ok('dead planets have the least, living ones the most');
}
const metal = (r, n, i = r) => { for (let id = 1; ; id++) { const it = { kind: 'metal', species: id * 7919 + i, count: n, from: { n: LIVING.n, sun: LIVING.sun } }; if (rarityOf(it) === r) return it; } }, LIVING = (() => { for (let i = 5; ; i++) { const p = Num.PR[i], P = planetOf(p); if (P?.family === 'living') return { n: P.n, sun: p }; } })();
{ // paying: the common goes first, and a price that asks for better takes no worse
  const L = [metal(3, 10), metal(0, 10), metal(2, 10)]; assert.equal(have(L, 'metal'), 30); assert.equal(have(L, ranked('metal', 2)), 20); assert.equal(heapOf(L[0]), 'metal'); assert.equal(nameOf('metal*2'), 'Rare Metal'); assert.equal(nameOf('metal'), 'Metal'); assert(pay(L, bill([['metal', 12]]))); assert.deepEqual(L.map((x) => x.count), [10, 0, 8]); assert(pay(L, bill([['metal*2', 9]]))); assert.deepEqual(L.map((x) => x.count), [9, 0, 0]); assert(!pay(L, bill([['metal*4', 1]]))); ok('the most common is spent first');
}
{ // armor and weapons
  let S = T.fresh(), n = 0; for (const m of ['wood', 'stone', 'metal', 'crystal']) { const H = [0, 1, 2, 3, 4].map((r) => A.health({ m, r })); for (let i = 1; i < 5; i++) assert(H[i] > H[i - 1], `${m} ${H}`); console.log(m.padEnd(8), 'health', H.join(' ')); } const L = [metal(2, 40), metal(0, 40)], has = (k) => have(L, k); assert(A.health({ m: 'metal', r: 4 }) < A.health({ m: 'crystal' }), 'the kind still counts for more');
  const v = A.makeArmor(S, { at: 'chest', m: 'metal', r: 2, p: null }, has); assert.deepEqual(v.pay.map((q) => [q.k, q.n]), [['metal*2', 10]]); assert(pay(L, v.pay)); assert.deepEqual(L.map((x) => x.count), [30, 40]); S = v.S; assert.equal(A.body(S).life, 100 + 37); assert.equal(A.rareness(S.gear[v.k]), 2); assert(!A.alterArmor(S, v.k, { at: 'chest', m: 'metal', r: 2, p: null }, has)); assert.equal(A.makeArmor(S, { at: 'chest', m: 'metal', r: 3 }, has), null); assert.deepEqual(A.clean(S).gear, S.gear, 'kept in a save'); assert.equal(A.makeArmor(S, { at: 'boots', m: 'rare5', r: 2 }, () => 99), null);
  const w = T.craft(S, { ...T.START, r: 2 }, has), a = T.stats(S.weapons[1]).damage, b = T.stats(w.S.weapons[w.k]).damage; assert.deepEqual(w.pay.map((q) => [q.k, q.n]), [['metal*2', T.NEW]]); assert(b > a); assert.equal(w.S.weapons[w.k].nums.dmg, Math.round(S.weapons[1].nums.dmg * 1.12 * 1000) / 1000); S = w.S; assert.equal(T.lift(JSON.parse(JSON.stringify(S))).weapons[w.k].trio.r, 2); const q = T.build(S.weapons[w.k].trio, S, S.weapons[w.k].tree); assert.equal(q.nums.dmg, S.weapons[w.k].nums.dmg, 'however often it is built');
  S = T.give(S, 'm:pole'); const o = T.alter(S, w.k, { ...S.weapons[w.k].trio, mid: 'm:pole' }, has); assert.deepEqual(o.pay.map((x) => [x.k, x.n]), [['metal', T.EACH]]); assert.equal(o.S.weapons[w.k].trio.r, 2); const u = T.alter(S, '1', { ...T.START, r: 2 }, has); assert.deepEqual(u.pay.map((x) => [x.k, x.n]), [['metal*2', T.NEW]]); assert.equal(u.S.weapons[1].trio.r, 2); assert.equal(T.costs(S, w.k, S.weapons[w.k].trio).length, 0); void n; ok('better material: more health, more damage');
}
console.log(RARITY.map((r) => r.name).join(' '), 'ok');
