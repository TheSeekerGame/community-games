// node dev/identify.test.mjs: what a scan tells. Nothing before it, the true values after it, no two planets alike, old journeys keep what they knew, and it makes no entry in game.worlds
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.location = { search: '?gen=1' };
const N = await import('../src/core/numbers.js'); N.build();
const { Atlas, placeKey } = await import('../src/game/atlas.js'), { identityOf, seaOf, UNREAD } = await import('../src/game/identify.js'), { makeSystem } = await import('../src/universe/system.js'), { makeWorld } = await import('../src/universe/world.js'), { reportOf, TYPES } = await import('../src/universe/types.js'), { Bus } = await import('../src/core/bus.js'), { START } = await import('../src/game/home-sun.js');
const T = 1767100000, say = (w, id) => identityOf(w).find((f) => f.id === id)?.text, worlds = []; for (let p = 1009, i = 0; i < 60; i++) { p = N.nextPrime(p); for (const b of makeSystem(p).bodies) worlds.push(b.world, ...(b.world.kind === 'land' ? [makeWorld(b.world.n, p, { gen: 0 })] : [])); }
{ // the true values, in the same order for all, and plain words
  const kinds = new Set(); for (const w of worlds) {
    const L = identityOf(w), R = reportOf(w); kinds.add(w.type || w.kind); assert.deepEqual(L.map((f) => f.id), ['what', 'says', 'size', 'pull', 'day', ...(w.kind === 'land' ? ['climate'] : []), 'air', 'life', 'danger', 'gives']); for (const f of L) assert(f.text && f.name && !/undefined|NaN|null|\u2014/.test(f.text), `${w.name} ${f.id}: ${f.text}`);
    assert(say(w, 'pull').startsWith(w.gravity.toFixed(1))); assert.equal(parseInt(say(w, 'day'), 10), Math.round(w.day / 60)); assert(Math.abs(parseFloat(say(w, 'size')) * 1000 - w.radius * 2) <= 500); if (!w.air.density) assert(say(w, 'air').startsWith('none')); if (w.kind !== 'silent') for (const x of [...R.dangers]) assert(say(w, 'danger').includes(x)); if (w.kind === 'silent') assert.equal(say(w, 'danger'), 'none'); else for (const x of R.resources) assert(say(w, 'gives').includes(x));
    if (w.gen && w.type && !['remnant', 'bare'].includes(w.type)) { assert(say(w, 'what').startsWith(TYPES[w.type].name)); assert.equal(say(w, 'says'), TYPES[w.type].says); } if (w.kind === 'land') assert.equal(/no sea/.test(say(w, 'climate')), w.land.sea === null);
  } console.log([...kinds].join(' ')); for (const k of ['moon', 'dark', 'remnant', 'tally', 'stillwood', 'blackwell', 'underglass']) assert(kinds.has(k), k);
}
{ // planets of the game as everybody plays it: no two read alike, and even the two short lines alone nearly always tell them apart
  const L = worlds.filter((w) => w.kind === 'land' && !w.gen), all = new Set(L.map((w) => identityOf(w).map((f) => f.text).join())), two = new Set(L.map((w) => say(w, 'what') + say(w, 'says'))); console.log(`${L.length} planets, ${two.size} by two lines`); assert.equal(all.size, L.length); assert(two.size > L.length * 0.9); for (const w of L) if (w.land.sea !== null) assert(seaOf(w) >= 0 && seaOf(w) <= 1);
}
const home = makeSystem(START), H = home.bodies[0].world, game = (save) => { const g = { worlds: save?.worlds || {}, ledger: null, bus: new Bus(), sys: home, body: home.bodies[0], t: 9 }; g.atlas = new Atlas(g, save); return g; }, entry = (o) => ({ n: H.n, sun: H.sun, moonOf: 0, visits: 3, first: T, ...o }), copy = (o) => JSON.parse(JSON.stringify(o));
{ // before and after, and what is kept
  const g = game(null), A = g.atlas; assert(!A.read(H)); g.worlds[placeKey(H)] = entry(); assert.equal(A.step(H), 3, 'having landed is having been there'); assert(!A.read(H), 'but not to know what it is'); const was = copy(g.worlds); A.read(H, T + 5); assert(A.read(H)); A.read(H, T + 99); assert.equal(A.d.scan[placeKey(H)], T + 5, 'the first time counts'); assert(!A.read({ ...H, sun: 7919 }), 'at another sun it is another world'); assert(!A.read(START)); assert.deepEqual(g.worlds, was);
  assert.match(UNREAD, /Land and scan/);
  // loaded again, a world landed on but not scanned stays unread; one from before this counts, once
  const now = game(null); now.worlds[placeKey(H)] = entry(); assert(!game(copy({ worlds: now.worlds, atlas: now.atlas.save() })).atlas.read(H)); for (const atlas of [undefined, { ...copy(now.atlas.save()), v: 1 }]) { const b = game(copy({ worlds: now.worlds, atlas })); assert(b.atlas.read(H)); assert.equal(b.atlas.d.scan[placeKey(H)], T); assert.equal(b.atlas.save().v, 2); }
}
console.log('ok');
