// node dev/trio.test.mjs [worlds, 40]      a weapon of three parts: every part of every beast says and does something, how soon one has them, nothing is lost, and stores of before
import assert from 'node:assert/strict';
import * as T from '../src/craft/trio.js';
import * as R from '../src/craft/weapon.js';
import * as M from '../src/craft/modules.js';
import { read } from '../src/fight/chain.js';
import { rosterOf } from '../src/beasts/genome.js';
import { makeWorld } from '../src/universe/world.js';
import * as Num from '../src/core/numbers.js';
import { Rng } from '../src/core/hash.js';
const N = +process.argv[2] || 40, lists = Array.from({ length: N }, (_, i) => rosterOf(makeWorld(1003 + i * 397, Num.sunOf(1003 + i * 397)))), show = process.argv.includes('show'), bad = /undefined|NaN|null|\[object/;
// ---- every part of every beast: a name, a line, and something that the fight knows
const count = { top: {}, mid: {}, low: {} }, forms = {}, names = new Set(), ids = new Set(), lines = new Set(); let total = 0;
for (const L of lists) for (const b of L) for (const elite of [false, true]) {
  const P = T.partsOf(b, M.yields(b), elite); assert.deepEqual(P, T.partsOf({ ...b }, M.yields({ ...b }), elite), 'always the same'); for (const place of T.PLACES) {
    const id = P[place]; if (!id) { assert.equal(place, 'top'); continue; } const p = T.part(id); assert(p && p.place === place, id); total++; ids.add(id); names.add(p.name); const l = T.says(id, T.START); lines.add(l); assert(l && !bad.test(l + p.name) && !/  /.test(l) && !(place === 'low' && p.cards.length > 1 && R.isShot(p.cards[0]) && !['every', 'seek'].includes(p.cards[1]) && l.split('. ').length < 2), `${id}: ${p.name}: ${l}`); assert(l.length < 170, `${l.length}: ${l}`);
    if (show && total % 97 === 0) console.log(`${place.padEnd(4)}${p.name} | ${l}`); for (const c of p.cards) count[place][c.includes('.') ? 'gift' : c] = (count[place][c.includes('.') ? 'gift' : c] || 0) + 1;
    const w = T.build({ ...T.START, [place]: id }), K = read(w); forms[w.name] = (forms[w.name] || 0) + 1; assert([...R.KINDS, ...R.CASTS].includes(w.kind)); assert(Object.values(T.stats(w)).every((v) => v > 0 && v <= 1), id); for (const k of R.KEYS) assert(Number.isFinite(R.force(w, k))); assert(R.pieces(w).air < 90, `${id}: ${R.pieces(w).air} in the air`);
    if (place === 'mid') { assert(K.move.on && K.move.move === p.cards[0], id); for (const c of p.cards.slice(1)) assert(R.isEl(c) ? K.move.el === c : K.move.has(c), `${id} loses ${c}`); }
    if (place === 'low') for (const c of p.cards) { const on = (k) => k.has(c) || k.el === c || k.move === c, flies = w.keys.hit.then; assert(w.crown === c || R.crossedOn(w).some((x) => x.gift === R.CARDS[c].gift && x.gift) || on(K.hit) || on(K.dash) || on(K.move) || flies?.do === c || flies?.mods.includes(c) || (c === 'split' && w.fly?.low?.root?.fork) || JSON.stringify(w.fly?.low || '').includes(`"${c}"`), `${id}: ${c} does nothing`); if (R.isShot(c)) assert(K.hit.tree || K.hit.low, id); }
  }
}
const pc = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '); console.log(`${total} parts, ${ids.size} of a kind of their own, ${names.size} names, ${lines.size} lines\ntop: ${pc(count.top)}\nmid: ${pc(count.mid)}\nlow: ${pc(count.low)}\nwith the first weapon: ${pc(forms)}`); assert(Object.keys(count.low).length > 25 && Object.keys(count.mid).length > 12);
for (const id of Object.keys(T.MAKE)) assert(T.part(id) && !bad.test(T.says(id, T.START)), id);
// ---- somebody plays: a kill, what has come is put on, and matter goes into what is on it
const at = {}, two = [], steps = []; for (let g = 0; g < 30; g++) {
  const r = new Rng(g, 'play'); let S = T.fresh(), bag = 0; const got = {}; for (let k = 1; k <= 200; k++) {
    const L = lists[(g * 7 + Math.floor(k / 25)) % N].filter((b) => b.where !== 'cave' && (k > 6 || b.cls !== 'mighty')), W = L.map((b) => ({ small: 6, medium: 4, large: 1, mighty: 0.15 })[b.cls] || 1); let q = r.next() * W.reduce((a, b) => a + b, 0); const b = L.find((x, i) => (q -= W[i]) < 0) || L[0], o = M.drop(b, S, r, { elite: k > 12 && r.chance(0.06) }); S = o.S; if (k === 1) assert.equal(o.got.length, 1, 'the first always leaves one');
    bag += 1.5; for (const x of o.got) if (T.levelOf(S, x.part) >= T.levelOf(S, S.weapons[1].trio[T.placeOf(x.part)])) S = T.fit(S, T.placeOf(x.part), x.part); const low = T.PLACES.map((p) => S.weapons[1].trio[p]).sort((a, b) => T.levelOf(S, a) - T.levelOf(S, b))[0], P = T.price(S, low, () => 99), n = P.filter((x) => x.k !== 'metal').reduce((a, x) => a + x.n, 0); if (bag >= n * 2 && T.levelOf(S, low) < 5) { bag -= n * 2; S = T.raise(S, low, () => 99).S; }
    const st = S.weapons[1].steps; for (let i = 1; i <= st; i++) got[i] ||= k;
  } for (const i in got) (at[i] ||= []).push(got[i]); steps.push(S.weapons[1].steps); two.push(T.found(S).length);
}
const mid = (L) => L.sort((a, b) => a - b)[L.length >> 1]; console.log(`kills until the levels of the first weapon are n: ${[1, 2, 3, 5, 8, 10, 12, 15].map((n) => `${n}: ${at[n] ? mid(at[n]) : '-'}`).join(', ')}. After 200 kills ${mid(steps)} levels, ${mid(two)} parts`); assert(mid(at[3]) <= 8 && mid(two) > 15);
// ---- the store: it stays what it was where nothing is asked of it, and what is not there cannot be taken
{ const S = T.fresh(); assert.equal(S.weapons[1].name, 'Sword'); assert.equal(S.weapons[1].steps, 0); assert.equal(T.fit(S, 'top', 'hammer.stone'), null); assert.equal(T.make(S, 'hammer.stone', () => 0), null); const o = T.make(S, 'hammer.stone', () => 99); assert.equal(T.has(S, 'hammer.stone'), false); const A = T.fit(o.S, 'top', 'hammer.stone'); assert.equal(A.weapons[1].name, 'Mace'); assert.equal(T.fit(A, 'mid', 'hammer.stone'), null); const B = T.first(A, '2'); assert.equal(B.on, '2'); assert.equal(B.weapons[2].name, 'Sword'); assert.equal(B.weapons[1].name, 'Mace'); assert.equal(T.first(B, '2'), null);
  let U = T.raise(B, 'hammer.stone', () => 99).S; assert.equal(U.weapons[1].steps, 1); assert.equal(U.weapons[2].steps, 0); for (let i = 0; i < 9; i++) U = T.raise(U, 'hammer.stone', () => 999).S; assert.equal(U.weapons[1].steps, 5); assert.equal(U.weapons[1].over, 5); { const x = R.force(U.weapons[1], 'hit') / R.force(A.weapons[1], 'hit'); console.log(`a top of ten levels: ${x.toFixed(2)} times as strong`); assert(x > 1.6); } assert.deepEqual(T.lift(JSON.parse(JSON.stringify(U))), U, 'kept and read again it is the same'); assert.deepEqual(T.give(T.give(S, 'm:leap'), 'm:leap').level, { 'm:leap': 1 }); }
// ---- stores of before the three parts are not read any more: one begins anew. One of the version before keeps all it has
{ for (const old of [null, { v: 3, on: '2', weapons: { 1: R.bare('blade') }, mods: { acid: 2 } }, { v: 2, weapons: { blade: {} } }]) assert.deepEqual(T.lift(old), T.fresh()); const S = T.give(T.fresh(), 'm:leap'), F = T.lift({ ...S, v: 4, mods: undefined }); assert.equal(F.v, 5); assert(T.has(F, 'm:leap')); assert.deepEqual(F.mods, {}); }
console.log('trio: ok');
