// node dev/planet-types.test.mjs: what kind each planet is, and that no world somebody has been to ever changes. Old saves too, with two suns whose planets share a number
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { makeSystem } from '../src/universe/system.js';
import { TYPES, FAMILIES, GEN, GEN_NOW, GEN_TOP, GROW, HOME, HOUR_WORLD, KEPT, PINS, keyOf, genOf, familyOf, typeOf, planetOf, fuelOf, reportOf } from '../src/universe/types.js';
import { START, beginAt } from '../src/game/home-sun.js';
import { worldsOf, keyAt } from '../src/game/save.js';
import { stonesOf, STONES } from '../src/game/opening.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Terrain } from '../src/planet/terrain.js';
import { gradesOf } from '../src/craft/grades.js';
import { kindOf } from '../src/craft/matter.js';
import { sunkOf, deepOf } from '../src/ruins/finds.js';
import { treasureOf } from '../src/ruins/elsewhere.js';
import { buildRelic } from '../src/life/relics.js';
Num.build(); const ok = (s) => console.log('ok ', s), fresh = (now = 0, home = now) => { KEPT.clear(); PINS.clear(); GEN.now = now; GEN.home = home; };
const heights = (w) => { const T = new Terrain(w), out = []; for (let k = 0; k < 60; k++) { const a = k * 2.39996, y = 1 - (k + 0.5) / 30, l = Math.sqrt(1 - y * y); out.push(Math.round(T.alt([Math.cos(a) * l, y, Math.sin(a) * l]) * 100) / 100); } return out; };
const round = (w) => JSON.stringify(w, (k, v) => (['gen', 'family', 'type'].includes(k) ? undefined : typeof v === 'number' ? +v.toPrecision(7) : v)), same = (a, b, s) => { assert.equal(round(a), round(b), s); assert.deepEqual(heights(a), heights(b), s); };
const near = (ly) => { const H = Num.place(START); return Num.sunsNear(...H, ly, 400).map((s) => ({ p: s.n, d: Math.hypot(...Num.place(s.n).map((v, i) => v - H[i])) })).filter((s) => s.d <= ly).sort((a, b) => a.d - b.d); };

{ // how many of each, over all the listed suns that have a planet. The table of the spec, in percent
  fresh(99); const F = { counted: 50, hollow: 25, harsh: 20, living: 5 }, T = { tally: 10.9, quarry: 12.3, husk: 13.4, powder: 13.5, lodestone: 6, geode: 6, stillwood: 6.9, saltern: 6.3, blackwell: 3.4, underglass: 4, leeward: 2.9, strikeglass: 2.9, kiln: 2.5, lowtide: 3.9, remnant: 4.8, halfway: 0.3 }, f = {}, t = {}; let n = 0, sum = createHash('sha1');
  for (let i = 0; i < 29128; i++) { const p = planetOf(Num.PR[i]); if (!p) continue; n++; f[p.family] = (f[p.family] || 0) + 1; t[p.type] = (t[p.type] || 0) + 1; sum.update(p.type); assert.equal(TYPES[p.type].family, p.family); if (i % 7 === 0) assert.deepEqual(planetOf(Num.PR[i]), p); }
  for (const k in F) assert(Math.abs(f[k] / n * 100 - F[k]) < 1, `${k} ${f[k] / n * 100}`); for (const k in T) assert(Math.abs((t[k] || 0) / n * 100 - T[k]) <= 0.55, `${k} ${t[k] / n * 100}`);
  assert.equal(sum.digest('hex').slice(0, 12), 'ae9ccc65bbed', 'the draw has changed: planets people know would become others'); assert.deepEqual(Object.keys(F), Object.keys(FAMILIES)); ok(`${n} planets, families and types as the table has them, always the same`);
}
{ // the map's answer is the world's, at every generation; and nobody who builds a type later takes planets from one that is there
  for (const g of [0, 1, 2, 5]) { fresh(g); for (let i = 0; i < 160; i++) { const p = Num.PR[5 + i * 37], P = planetOf(p), B = makeSystem(p).bodies.filter((b) => b.world.type); assert.equal(B.length, P ? 1 : 0); if (P) assert.deepEqual([B[0].world.n, B[0].world.type, B[0].world.family], [P.n, P.type, P.family]); } }
  for (let i = 0; i < 8000; i++) { const p = Num.PR[3 + i * 3], c = Num.chain(p), n = c[c.length - 1], last = typeOf(n, p, 5); if (last) for (let g = 1; g < 5; g++) if (TYPES[last].since <= g) assert.equal(typeOf(n, p, g), last); }
  fresh(1); for (const [n, name] of [[HOME, 'home'], [HOUR_WORLD, 'the first case']]) for (let g = 0; g <= 5; g++) assert.equal(typeOf(n, Num.sunOf(n), g), 'remnant', name); const L = near(24), c = {}; for (const s of L) { const P = planetOf(s.p); if (P) c[P.type] = (c[P.type] || 0) + 1; }
  assert.deepEqual([L.length, c.tally, c.stillwood, c.blackwell, c.underglass, c.remnant - 1], [65, 16, 9, 7, 7, 4]); ok('what the map says is what one finds, and later types take nothing from earlier ones');
}
{ // generation 0 is the game as it was, for worlds that had their great shapes too (dev/endless.test.mjs takes them all as KEPT)
  fresh(0); const sum = createHash('sha1'); for (const p of [START, 81799, 7, 5, ...Array.from({ length: 60 }, (_, i) => Num.PR[10 + (i * 8191) % 60000])]) for (const b of makeSystem(p).bodies) { sum.update(round(b.world)); if (b.world.kind === 'land') sum.update(heights(b.world).map((h) => Math.round(h * 10)).join()); }
  assert.equal(sum.digest('hex').slice(0, 12), '71de9a241d59', 'a world of generation 0 has changed'); assert.equal(GEN_NOW, 1, 'out since 2026-12-31'); ok('worlds of generation 0 are what they were');
}
{ // the rows of the table: who finds which world
  const n = 187, sun = (() => { for (let i = 50; ; i++) { const c = Num.chain(Num.PR[i]), m = c[c.length - 1]; if (c.length > 1 && familyOf(m) !== 'living' && typeOf(m, Num.PR[i], 5) && m !== HOME) return Num.PR[i]; } })(), num = Num.chain(sun).at(-1), key = keyOf(num, 0, sun), e = (o) => ({ v: 2, worlds: { [key]: { n: num, sun, moonOf: 0, taken: [], visits: 0, land: 2, ...o } } }), is = (d, now, gen, s) => { fresh(now); worldsOf(d); const w = makeWorld(num, sun); assert.equal(w.gen, gen, s); return w; }; void n;
  fresh(0); const old = makeWorld(num, sun), at1 = makeWorld(num, sun, { gen: 1 }); assert.equal(at1.radius, Math.round(old.radius * GROW)); assert.notDeepEqual(heights(old), heights(at1));
  same(is(null, 1, 1, 'no entry'), at1); same(is(e({ seen: 1 }), 1, 1, 'only seen'), at1); same(is(e({ visits: 2 }), 1, 0, 'landed on, no gen'), old); same(is(e({ told: 1 }), 1, 0, 'told, no gen'), old);
  for (const now of [1, 2, 5]) { same(is(e({ visits: 1, gen: 1 }), now, 1, `landed on at 1, now ${now}`), at1); same(is(e({ told: 1, gen: 1 }), now, 1, 'told at 1'), at1); same(is(e({ visits: 1, gen: 0 }), now, 0, 'landed on at 0'), old); }
  is(e({ visits: 1, land: undefined }), 1, 0, 'from before the shapes'); assert(KEPT.has(key)); assert.equal(makeWorld(num, sun).land.shape, undefined); is(e({ land: undefined, seen: 1 }), 1, 1, 'very old, only seen'); assert(!KEPT.has(key));
  const d = e({ seen: 1 }); d.sun = sun; d.body = `${sun}/${Num.chain(sun).length - 2}`; assert.equal(keyAt(d.body), key); same(is(d, 1, 0, 'the ship is there, from before there were generations'), old); is({ ...d, bodyGen: 1 }, 5, 1, 'the ship is there');
  const seen = e({ seen: 1, found: { a: 1 }, back: [1], caves: 3 }); fresh(1); const m = worldsOf(seen)[key]; assert(m.seen && !m.found && !m.back && m.was === 1); const stay = e({ seen: 1, found: { a: 1 } }); fresh(0); assert.deepEqual(worldsOf(stay)[key].found, { a: 1 }); ok('who has been where, and which world he finds');
}
{ // the first planet has two versions. A journey that has begun keeps its own, whatever comes
  fresh(0); const old = makeSystem(START).bodies.map((b) => b.world); for (const d of [{ v: 2, worlds: {} }, { v: 2, home: 0, worlds: {} }]) { fresh(5); worldsOf(d); const now = makeSystem(START).bodies.map((b) => b.world); now.forEach((w, i) => { assert.equal(w.gen, 0); same(w, old[i]); }); }
  fresh(5); worldsOf({ v: 2, home: 1, worlds: {} }); assert.equal(makeSystem(START).bodies[0].world.gen, 1); fresh(1); worldsOf(null); const [a, ...moons] = makeSystem(START).bodies.map((b) => b.world), o = old[0]; for (const k of ['name', 'n', 'sun', 'seed', 'chord', 'nature', 'pal', 'kind', 'type', 'family', 'day']) assert.deepEqual(a[k], o[k], k); assert.equal(a.land.shore?.glow, o.land.shore?.glow);
  assert.equal(a.radius, Math.round(o.radius * GROW)); assert.deepEqual(gradesOf(a), gradesOf(o)); moons.forEach((w, i) => assert.equal(w.radius, old[i + 1].radius)); assert.equal(stonesOf(o), STONES.at); const T = new Terrain(a), far = (w) => stonesOf(w).map((p) => Math.hypot(...p.map((c, i) => c - beginAt(w).dir[i])) * w.radius), was = far(o); far(a).forEach((d, i) => assert(Math.abs(d - was[i]) < 1.5, `stone ${i}: ${d} ${was[i]}`)); assert(T.alt(beginAt(a).dir) > (T.sea ?? -1e9) + 8, 'dry'); for (const p of stonesOf(a)) assert(T.alt(p) > (T.sea ?? -1e9) + 1, 'dry stones'); ok('the first planet, as it was and larger');
}
{ // saves from before the sun was part of the key: two suns whose planets have the same number
  const by = new Map(); let A = 0, B = 0, n = 0; for (let i = 5; !B; i++) { const p = Num.PR[i], c = Num.chain(p); if (c.length < 2) continue; const m = c[c.length - 1]; for (const [q] of [[m]]) { if (by.has(q) && by.get(q) !== p) { A = by.get(q); B = p; n = q; } by.set(q, p); } if (i > 40000) break; }
  let moon = 0; if (!B) { const H = new Map(); for (let i = 5; i < 9000 && !B; i++) for (const b of makeSystem(Num.PR[i]).bodies) { const w = b.world, k = `${w.n}.${w.moonOf || 0}`; if (H.has(k) && H.get(k) !== w.sun) { A = H.get(k); B = w.sun; n = w.n; moon = w.moonOf || 0; break; } H.set(k, w.sun); } } assert(B, 'two suns with the same planet');
  const k0 = `${n}.${moon}`, ka = keyOf(n, moon, A), kb = keyOf(n, moon, B), m = { n, sun: A, moonOf: moon, taken: ['q1', 'q2'], planted: [{ a: 1 }], note: 'mine', visits: 3, first: 10 }, land = (sun, t) => ({ type: 'land', n, sun, moonOf: moon, t });
  fresh(1); let W = worldsOf({ v: 2, worlds: { [k0]: structuredClone(m) } }, [land(A, 10), land(B, 20), land(B, 30)]); assert.deepEqual(Object.keys(W).sort(), [ka, kb].sort()); for (const k of [ka, kb]) { assert.deepEqual(W[k].taken, m.taken); assert.deepEqual(W[k].planted, m.planted); assert(KEPT.has(k) && PINS.get(k) === 0); } assert.equal(W[kb].visits, 2); assert.equal(W[kb].sun, B); W[kb].taken.push('x'); assert.equal(W[ka].taken.length, 2, 'two of them, not one twice'); assert.equal(genOf(n, moon, A), 0); assert.equal(genOf(n, moon, B), 0);
  W = worldsOf({ v: 2, worlds: { [k0]: { ...structuredClone(m), land: 1 } } }, [land(A, 10)]); assert.deepEqual(Object.keys(W), [ka]); assert.equal(genOf(n, moon, A), 0); assert.equal(genOf(n, moon, B), 1, 'the other one is a world nobody has been to'); assert.equal(KEPT.size, 0);
  const again = worldsOf(JSON.parse(JSON.stringify({ v: 2, worlds: W })), [land(A, 10), land(B, 20)]); assert.deepEqual(Object.keys(again), [ka], 'once moved, nothing is moved again'); assert.deepEqual(again, W); W = worldsOf({ v: 2, worlds: { [k0]: { ...m, sun: undefined, note: 'old' }, [ka]: { ...m, land: 1, note: 'new' } } }); assert.equal(W[ka].note, 'new', 'the newer entry counts');
  W = worldsOf({ v: 2, worlds: { '19110.0': { visits: 4, taken: ['a'] }, '5.19110': { n: 5, moonOf: 19110, sun: START, visits: 1 } } }); assert.deepEqual(Object.keys(W).sort(), ['19110.0.213799', '5.19110.213799']); assert.equal(W['19110.0.213799'].sun, START); ok(`old saves: ${A} and ${B} both have a world ${n}${moon ? ` at ${moon}` : ''}, and each gets its own again`);
}
{ // fuel and matter by what really grows and lies there, at each generation there is
  for (let g = 0; g <= GEN_TOP; g++) {
    fresh(g); let done = {}, sea = 0, five = 0, all = 0; for (const s of near(24)) { const P = planetOf(s.p); if (!P) continue; all++; const w = makeSystem(s.p).bodies.find((b) => b.world.type).world, e = ecologyOf(w), L = [...e.flora, ...e.minerals].filter((x) => x.veil < 0), has = (k) => L.some((x) => kindOf(x) === k && !x.great && x.take !== false || kindOf(x) === k && ['stone', 'metal', 'wood'].includes(k)), G = gradesOf(w), F = fuelOf(w), R = reportOf(w);
      assert.equal(F, w.n === HOME ? 'plant' : g ? TYPES[w.type].fuel : 'plant'); assert.equal(fuelOf({ n: w.n, sun: w.sun }), F); assert.deepEqual([R.family, R.type, R.fuel], [P.family, P.type, F]); assert(R.resources.length <= 4 && R.dangers.length <= 3); for (const k of ['stone', 'metal', 'crystal']) assert(has(k), `${w.name}: no ${k}`); if (F === 'plant') assert(e.flora.some((x) => x.veil < 0 && x.take !== false), `${w.name}: nothing to burn`);
      if (g && TYPES[w.type].gives.includes('fibre')) assert(e.flora.some((x) => x.veil < 0 && ['shrub', 'reed', 'kelp', 'flower'].includes(x.role)), `${w.name}: no fibre`); assert([5, 6].includes(G.cave)); five++; if (G.sea) { sea++; if (w.type !== 'remnant' && !done[w.type]) { const T = new Terrain(w); let k = 0; for (const d of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0.6, 0, 0.8], [-0.6, 0.8, 0], [0, -0.6, 0.8]]) for (const v of deepOf(w).near(d, 14000, []).slice(0, 40)) if (sunkOf(T, v)) k++; assert(k >= 1, `${w.name}: no way to grade ${G.sea}`); } } done[w.type] = 1; }
    assert(sea >= 3 && five === all); if (g) assert(done.tally && done.stillwood && done.blackwell && done.underglass); ok(`generation ${g}: ${all} planets near the start have what the tables say, ${sea} a sea floor worth a dive`);
  }
  // what the four of generation 1 have so far: residue and ice come with their builders
  fresh(1); for (const id of ['blackwell', 'stillwood', 'underglass']) { const s = near(24).find((x) => planetOf(x.p)?.type === id), w = makeSystem(s.p).bodies.find((b) => b.world.type).world, f = TYPES[id].fuel, e = ecologyOf(w), it = [...e.flora, ...e.minerals].filter((x) => kindOf(x) === f || x.fuel === f); console.log(`    ${id}: ${it.length ? '' : 'not yet '}${f}`); for (const x of it) assert((x.band ?? 0) <= 1); }
}
{ // buried cases
  const first = (g) => { fresh(g); const b = treasureOf(192, START); return [b.world.n, b.world.sun, b.spec.id, b.spec.role, b.spec.veil]; }; assert.deepEqual(first(1), [HOUR_WORLD, 81799, 191651742, 'flower', 2]); assert.deepEqual([treasureOf(192).spec.id], [191651742]);
  fresh(1); const from = [START, 81799, 3571, 1000003]; let close = 0, dark = 0, k = 0; for (let s = 1000; s < 1500; s++) { const sun = from[s % 3], b = treasureOf(s, sun), w = b.world; k++; assert(w && b.spec, `case ${s}`); assert.notEqual(w.family, 'counted'); assert.notEqual(w.family, 'hollow'); assert.notEqual(w.sun, sun); if (w.kind === 'dark') dark++; else assert(['living', 'harsh'].includes(w.family)); const e = ecologyOf(makeWorld(w.n, w.sun)); assert([...e.flora, ...e.minerals].some((x) => x.id === b.spec.id && x.take)); const A = Num.place(sun), B = Num.place(w.sun); if (Math.hypot(...A.map((v, i) => v - B[i])) <= 40) close++; if (s < 1040) assert.equal(treasureOf(s, sun).spec.id, b.spec.id); }
  assert(close > k * 0.4 && close < k * 0.62 && dark > 8 && dark < k * 0.12, `${close} ${dark}`); assert(treasureOf(77).spec); ok(`${k} cases: ${close} of a star near by, ${dark} of a dark world, none of a dead one, and the first door keeps its flower`);
}
assert.throws(() => buildRelic({ relic: 'none' }, {})); fresh(0);
