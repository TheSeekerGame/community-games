// node dev/path.test.mjs [1: every step]: the long way up. Every rare matter lies somewhere that is not far, a cutter can take what the next one asks for, and prices come one after another
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { START } from '../src/game/home-sun.js';
import { Terrain } from '../src/planet/terrain.js';
import { gradesOf, holds, whereIs, plantOf } from '../src/craft/grades.js';
import { sunkOf, deepOf, heldOf, spotOf, fruitOf, groveOf } from '../src/ruins/finds.js';
import { slotOf } from '../src/craft/potion.js';
import { Craft } from '../src/craft/gear.js';
import { bill, enough } from '../src/craft/heaps.js';
import { markName } from '../src/craft/goods.js';
import { total } from '../src/craft/weapon.js';
import * as T from '../src/craft/trio.js';
import { drop } from '../src/craft/modules.js';
import { rosterOf } from '../src/beasts/genome.js';
import { Rng } from '../src/core/hash.js';
N.build(); const S = makeSystem(START), home = S.bodies.find((b) => b.world.seed === 2907729923).world;
{ // what lies where: five, seven and nine at home, everything else within reach
  assert.deepEqual([gradesOf(home).cave, gradesOf(home).sea, gradesOf(home).guard], [5, 7, 9]); const at = []; for (let n = 5; n <= 12; n++) { const w = whereIs(n, S, home); assert(w, `grade ${n} lies nowhere near`); at.push([n, w.place, w.world.name, w.sun || 'here']); assert.equal(holds(w.world, n), w.place); assert.equal(w.world === home, [5, 7, 9].includes(n)); } console.log(at.map((x) => x.join(' ')).join('; '));
  const find = (w, cells, spot) => { const t = new Terrain(w); t.R = w.radius; let k = 0; for (const d of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0.6, 0, 0.8], [-0.6, 0.8, 0]]) for (const v of cells(w).near(d, 9000, []).slice(0, 40)) if (spot(t, v)) k++; return k; };
  for (let n = 7; n <= 12; n++) { const w = whereIs(n, S, home), k = w.place === 'sea' ? find(w.world, deepOf, sunkOf) : find(w.world, heldOf, spotOf); assert(k >= 3, `${n} on ${w.world.name}: ${k}`); } assert(find(home, fruitOf, groveOf) > 5);
  const w = S.bodies.map((b) => b.world).find((x) => gradesOf(x).plant), p = plantOf(w); assert.equal(slotOf({ kind: 'fungus', species: p.id, find: true, grade: p.grade }), 'plant', 'a strange fruit is for the pot, not ore'); assert.equal(plantOf(w), p); assert.equal(plantOf(S.bodies.find((x) => x.world.kind === 'moon').world), null);
}
{ // a journey in minutes. A MODEL: what one gathers in a minute is guessed, nobody was watched. It says in which order things come and how many wait at once, not how long it takes a player
  const C = new Craft(), bag = {}, has = (k) => bag[k] || 0, get = (k, n) => { bag[k] = has(k) + n; if (['plate', 'sinew', 'membrane', 'splinter', 'tissue', 'fire', 'ice', 'shock', 'acid'].includes(k)) bag.enemy = has('enemy') + n; }, take = (B) => { for (const q of B) { get(q.k, -q.n); if (q.k === 'enemy') { let n = q.n; for (const k of ['plate', 'tissue', 'sinew', 'membrane', 'splinter', 'acid', 'fire', 'ice', 'shock']) { const m = Math.min(n, has(k)); bag[k] = has(k) - m; n -= m; } } } }, KILL = ['plate', 'tissue', 'splinter', 'membrane', 'tissue', 'acid', 'plate', 'sinew', 'fire', 'tissue', 'plate', 'ice', 'membrane', 'sinew', 'splinter', 'shock'];
  const beasts = rosterOf(home).filter((b) => b.where !== 'cave' && b.cls !== 'mighty'), r_ = new Rng(3, 'path'); const said = [], when = {}, say = (t, s) => { said.push(`${t} min ${s}`); }; const note = (t) => { const n = C.arms.weapons[1].steps; for (let i = 1; i <= n; i++) if (!when[i]) { when[i] = t; if (i === n) say(t, `weapon level ${n}`); } }; let most = 0, crowd = 0, k = 0, rare = 0; for (let t = 1; t < 60 * 60 && (C.next('cutter') || C.arms.weapons[1].steps < 15); t++) {
    const c = C.level('cutter'); get('wood', c > 1 ? 5 : 3); get('stone', c > 1 ? 4 : 3); get('plant', 2); if (c >= 2) get('metal', 4 + c * 0.5); if (c >= 3) get('crystal', 2); if (t >= 5 && t % (t < 60 ? 3 : 4) === 0) { get(KILL[k % KILL.length], 2); k++; const o = drop(beasts[r_.int(0, beasts.length - 1)], C.arms, r_); C.arms = o.S; for (const { part } of o.got) { const p = T.placeOf(part); if (T.levelOf(C.arms, part) >= T.levelOf(C.arms, C.arms.weapons[1].trio[p])) C.arms = T.fit(C.arms, p, part); } note(t); } if (c >= 4 && ++rare % 14 === 0) { const L = []; for (let n = 4; n <= Math.min(11, c); n++) L.push(n); const P = (C.next('cutter')?.price || []).filter((q) => q && /^rare/.test(q[0] ?? '') && has(q[0]) < q[1] && L.includes(+q[0].slice(4))); get(P[0]?.[0] || `rare${L.at(-1)}`, 4); }
    const L = C.open().filter((id) => enough(bill(C.next(id).price, has))); if (t < 300) { most = Math.max(most, L.length); crowd += L.length > 2; } if (process.argv[2] && L.length > 2) console.log(t, L.join());
    if (L.length) { const id = L.sort((a, b) => (b === 'cutter') - (a === 'cutter'))[0], n = C.next(id); take(bill(n.price, has)); C.marks[id] = n.mark; when[`${id}${n.mark}`] = t; say(t, markName(id, n.mark)); }
    // what is left goes into the weakest part, once the cutter has its metal
    else { const w = C.arms.weapons[1].trio, id = T.PLACES.map((p) => w[p]).sort((a, b) => T.levelOf(C.arms, a) - T.levelOf(C.arms, b))[0], need = (C.next('cutter')?.price || []).find(([h]) => h === 'metal')?.[1] || 0, o = T.levelOf(C.arms, id) < T.TOP && T.raise(C.arms, id, (h) => (h === 'metal' ? Math.max(0, has(h) - need) : has(h))); if (o) { take(o.pay); C.arms = o.S; note(t); } }
  }
  console.log(said.slice(0, 40).join(', ')); console.log(`payable at once in the first five hours: ${most} at most, more than two in ${crowd} minutes. Levels 1, 2, 5, 10, 15 of the first weapon at ${[1, 2, 5, 10, 15].map((n) => `${(when[n] / 60).toFixed(1)} h`).join(', ')}; strength ${total(C.arms.weapons[1]).toFixed(1)}`); assert(when.cutter2 <= 4, 'the first parcel'); assert(when[1] >= 5 && when[1] <= 10, `the first card in minute ${when[1]}`); assert(when[2] <= 30); assert(when[5] > when[2]); for (let n = 2; n < 12; n++) assert(!(when[`cutter${n + 1}`] <= when[`cutter${n}`])); assert(most <= 3 && crowd <= 6, `${most} goods payable at once, more than two in ${crowd} minutes`);
}
console.log('path ok');
