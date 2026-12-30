// node dev/modules.test.mjs [worlds, 60]      what beasts leave for weapons: is there a way to every module and every head, and how soon; the first ones; the store that takes them
import assert from 'node:assert/strict';
import * as R from '../src/craft/weapon.js';
import * as M from '../src/craft/modules.js';
import { rosterOf } from '../src/beasts/genome.js';
import { makeWorld } from '../src/universe/world.js';
import * as Num from '../src/core/numbers.js';
import { Rng } from '../src/core/hash.js';
import { baseOf } from '../src/craft/parts.js';
const N = +process.argv[2] || 60, worlds = Array.from({ length: N }, (_, i) => makeWorld(1003 + i * 397, Num.sunOf(1003 + i * 397))), lists = worlds.map(rosterOf), all = [...Object.keys(R.CARDS), ...Object.keys(R.CROWNS)];
const often = {}, rare = {}, heads = {}; for (const L of lists) { for (const c of new Set(L.flatMap((b) => M.yields(b).mods))) often[c] = (often[c] || 0) + 1; for (const c of new Set(L.flatMap((b) => M.yields(b).rare))) rare[c] = (rare[c] || 0) + 1; for (const h of new Set(L.map((b) => baseOf(M.yields(b).head)))) if (h) heads[h] = (heads[h] || 0) + 1; }
const pc = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${Math.round(n / N * 100)}`).join(', '); console.log(`on how many of 100 worlds: ${pc(often)}\nrare: ${pc(rare)}\nheads: ${pc(heads)}`);
for (const c of all) assert((often[c] || 0) + (rare[c] || 0) >= N * 0.05, `${c} is hardly anywhere: ${often[c] || 0} and ${rare[c] || 0} of ${N}`); for (const h in R.HEADS) if (!['sword', 'spear', 'hammer'].includes(h)) assert(heads[h] >= N * 0.05, `${h}: on ${heads[h] || 0} of ${N}`);
for (const L of lists) for (const b of L) { const Y = M.yields(b); assert(Y.mods.length >= 2 && Y.mods.every((c) => R.CARDS[c]) && Y.rare.every((c) => R.card(c)) && (!Y.head || R.headInfo(Y.head)?.own), b.name); assert.deepEqual(M.yields({ ...b }), Y, 'always the same'); }
// somebody plays: a kill, then whatever has come is fitted. Two worlds an hour
const at = [], two = [], kinds = [], full = []; for (let g = 0; g < 40; g++) {
  const r = new Rng(g, 'play'); let S = R.fresh(), sum = null; const reached = {}; for (let k = 1; k <= 260; k++) {
    const L = lists[(g * 7 + Math.floor(k / 25)) % N].filter((b) => b.where !== 'cave' && (k > 6 || b.cls !== 'mighty')), W = L.map((b) => ({ small: 6, medium: 4, large: 1, mighty: 0.15 })[b.cls] || 1); let q = r.next() * W.reduce((a, b) => a + b, 0), b = L.find((x, i) => (q -= W[i]) < 0) || L[0]; const o = M.drop(b, S, r, { elite: k > 12 && r.chance(0.06) }); S = o.S; if (k === 1) { assert(o.got.length === 1 && o.got[0].card, 'the first leaves a module'); assert(R.loose(S, 'hit').length, 'that goes on at once'); }
    if (o.got[0]?.head && !Object.keys(S.weapons).every((s) => S.weapons[s])) { const s = R.SLOTS.find((x) => !S.weapons[x]), on = S.on; S = { ...R.setHead(S, s, o.got[0].head).S, on }; }
    for (let i = 0; i < 9; i++) { const p = R.nextAt(S), c = p && R.loose(S, p)[0]; if (!c) break; S = R.grow(S, p, c).S; } reached[S.weapons[1].steps] ||= k; if (S.weapons[2] && !sum) sum = k; const n = Object.values(S.mods).reduce((a, x) => a + x, 0); assert(n < 200);
  }
  at.push(reached); two.push(sum); full.push(S.weapons[1].steps); kinds.push(new Set([...Object.values(S.weapons).filter(Boolean).map((w) => w.kind), ...Object.keys(S.heads).map((h) => R.headInfo(h).kind)]).size); for (const w of Object.values(S.weapons)) if (w) assert(w.parts.length === w.steps && !/undefined|NaN/.test(R.KEYS.map((k) => R.sentence(w, k)).join()));
}
const mid = (L) => L.filter(Boolean).sort((a, b) => a - b)[L.filter(Boolean).length >> 1]; console.log(`kills until the first weapon has n modules (middle of 40): ${[1, 2, 3, 5, 8, 10, 12, 14, 15].map((n) => `${n}: ${mid(at.map((x) => x[n] || Object.entries(x).find(([k]) => +k >= n)?.[1]))}`).join(', ')}. A second weapon after ${mid(two)}. After 260 kills ${mid(full)} modules, ${mid(kinds)} kinds of weapon`);
assert(mid(two) <= 5, 'the second weapon comes soon'); assert(mid(kinds) >= 5);
// nothing is lost by moving things about
{ let S = R.fresh(); const r = new Rng(5, 'x'), n = (S) => Object.values(S.mods).reduce((a, b) => a + b, 0) + Object.values(S.weapons).reduce((a, w) => a + (w ? w.steps : 0), 0), h = (S) => Object.values(S.heads).reduce((a, b) => a + b, 0) + Object.values(S.weapons).filter(Boolean).length; for (const c of all) S = R.add(S, c, 2); for (const x in R.HEADS) S = R.addHead(S, x); const N0 = n(S), H0 = h(S); for (let i = 0; i < 3000; i++) { const w = S.weapons[S.on], q = r.next(); let o = null; if (q < 0.5) { const L = R.open(w), p = L.length && L[r.int(0, L.length - 1)]; const c = p && r.pick(R.loose(S, p)); o = c && R.grow(S, p, c); } else if (q < 0.65 && w.parts.length) o = R.take(S, r.pick(w.parts).id); else if (q < 0.8 && w.parts.length) { const p = r.pick(w.parts), c = r.pick(R.swaps(S, p.id)); o = c && R.change(S, p.id, c); } else if (q < 0.9) o = R.setHead(S, r.pick(R.SLOTS), r.pick(Object.keys(S.heads))); if (o) S = o.S; assert.equal(n(S), N0, `modules at ${i}`); assert.equal(h(S), H0, `heads at ${i}`); } assert(JSON.stringify(JSON.parse(JSON.stringify(S))) === JSON.stringify(S)); }
// a store of before
{ const old = { v: 2, on: 'maul', known: { wave: 1, fire: 1, split: 1 }, paid: {}, weapons: { blade: R.apply(R.bare('blade'), 'hit', 'wave'), lance: R.bare('lance'), maul: R.bare('maul') }, looks: ['plates', 'ring'], ranks: { blade: { 1: 2 }, lance: {}, maul: {} }, free: 0 }, S = R.lift(old); assert.deepEqual(S, { ...R.fresh(), looks: ['plates', 'ring'] }); assert.equal(R.lift(S), S);
  // one of now that was made into from such a one, with what has been won since: that stays
  const claw = Object.keys(R.HEADS).find((h) => !['sword', 'spear', 'hammer'].includes(h)), was = { ...R.fresh(), known: { wave: 1, fire: 1 }, mods: { fire: 1, split: 2 }, seen: { 7: 2 }, heads: { [claw]: 1 }, weapons: { 1: R.apply(R.bare('blade'), 'hit', 'wave'), 2: R.bare('lance'), 3: R.bare('maul') } }, T = R.lift(was); assert.deepEqual(T, { ...R.fresh(), mods: { split: 2 }, heads: { [claw]: 1 } }); assert.equal(R.lift(T), T);
  const put = R.setHead(R.setHead(was, 2, claw).S, 3, 'spear').S; assert.deepEqual(R.lift(put).heads, { [claw]: 1 }, 'moved about, it is still one of those');
  // whoever began in the new game keeps everything
  const own = R.setHead(R.addHead(R.add(R.fresh(), 'fire'), claw), 2, claw).S; assert.equal(R.lift(own), own); const own1 = R.setHead(R.addHead(R.fresh(), claw), 1, claw).S; assert.equal(R.lift(own1), own1); }
for (const c of all) assert(M.moduleItem(c).name && M.moduleItem(c).tint && M.organOf(c)); console.log('modules: ok');
