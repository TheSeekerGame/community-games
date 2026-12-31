// node dev/panel.test.mjs: what the map says of a place at each step of knowing it, that it gives nothing away before, what one hears of the suns about, the filters, and the ground of another world
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.location = { search: '?gen=1' };
const N = await import('../src/core/numbers.js'); N.build();
const { panelOf, lights } = await import('../src/ui/panel.js'), { factsOf, spotsOf, hourAt } = await import('../src/game/facts.js'), { Hints, HEARD } = await import('../src/game/hints.js'), { identityOf, UNREAD } = await import('../src/game/identify.js');
const { Atlas, keyAt } = await import('../src/game/atlas.js'), { makeSystem, toBody } = await import('../src/universe/system.js'), { GEN, planetOf } = await import('../src/universe/types.js'), { StarMap, passes } = await import('../src/game/starmap.js'), { Ledger } = await import('../src/essence/ledger.js'), { Bus } = await import('../src/core/bus.js'), { START } = await import('../src/game/home-sun.js'), { sunAt } = await import('../src/space/lattice.js'), { isPrime } = N;
const T = 1767100000, home = makeSystem(START), P = []; for (let p = N.nextPrime(1000); P.length < 40; p = N.nextPrime(p)) P.push(p);
const game = (sys = home) => { const g = { worlds: {}, ledger: new Ledger(null), bus: new Bus(), sys, body: null, mode: 'helm', toCourse: null, hints: null, hintOf: () => null, flight: { pos: [0, 1, 0] }, walker: { pos: [0, 1, 0] }, sky: { now: () => T } }; g.deep = { name: N.nameOf, local: () => [1e6, 0, 0], distTo: () => 6 }; g.atlas = new Atlas(g, null); g.map = new StarMap(g, { seen: new Set() }); return g; };
const say = (g, p, body, hint = null, S = null) => panelOf(factsOf(g, { p, body, known: body ? { ...g.map.known(body.world) } : { been: g.atlas.been(p), here: false, system: S }, hint, dist: 6, now: T })), all = (x) => JSON.stringify(x), hasNumbers = (x) => /m\/s|minutes long|km around|% sea/.test(all(x));

{ // every step, for one world and its moon
  const S = P.map((p) => makeSystem(p)).find((s) => s.bodies.some((b) => b.parent) && s.bodies[0].world.kind === 'land' && s.bodies[0].world.type), b = S.bodies.find((x) => !x.parent), m = S.bodies.find((x) => x.parent), w = b.world, g = game(), id = identityOf(w), what = id[0].text, says = id.find((l) => l.id === 'says').text;
  let q = say(g, S.p, b); assert.equal(q.title, w.name); assert(q.sub.startsWith('Planet')); assert(q.away.includes('6 light years')); assert.equal(q.more, `${UNREAD}.`); assert.equal(q.lines.length, 0); assert(!all(q).includes(what) && !hasNumbers(q)); assert(q.label.includes(q.more.slice(0, -1)));
  q = say(g, S.p, b, w.family); assert(/^Looks (barren|hollow|harsh|living) from afar\.$/.test(q.say)); q = say(g, S.p, m, w.family); assert.equal(q.say, '', 'nothing is heard of a moon'); assert(q.sub.startsWith('Moon'));
  g.atlas.seen(w, T); q = say(g, S.p, b); assert(!all(q).includes(says) && !hasNumbers(q), 'a look from the window is not a scan');
  g.worlds.a = { n: w.n, sun: w.sun, moonOf: 0, visits: 2, first: T, found: [{ id: 1, kind: 'cave', dir: [0, 1, 0] }, { id: 2, kind: 'ruin', dir: [1, 0, 0] }], planted: [], taken: [] }; assert.equal(g.map.known(w).step, 3); q = say(g, S.p, b); assert(!all(q).includes(says) && !hasNumbers(q), 'having landed is not enough'); assert(/^Not scanned yet/.test(q.more)); assert(q.lines.some((l) => l.id === 'visits') && q.lines.find((l) => l.id === 'places').text === '1 cave, 1 ruin');
  g.atlas.read(w, T); q = say(g, S.p, b); assert(q.say.includes(what) && q.say.includes(says) && !q.more); for (const l of id) if (!['what', 'says'].includes(l.id)) assert.equal(q.lines.find((x) => x.id === l.id)?.text, l.text, `${l.id}: word for word what the scan said`);
  g.atlas.name(w, 'Old Mill'); g.atlas.note(w, 'Two wells'); g.atlas.home(w); q = say(g, S.p, b); assert.equal(q.title, 'Old Mill'); assert(q.sub.includes(w.name) && q.note === 'Two wells' && q.lines[0].id === 'home'); for (const l of q.lines) assert(l.text && !/undefined|NaN|null|—/.test(l.text + l.name), all(l));
  // on another world there is nobody; on one's own there is the ship
  assert(spotsOf(g, w).every((s) => s.k < 2)); g.sys = S; g.body = b; assert(spotsOf(g, w).some((s) => s.k === 3)); assert(say(g, S.p, b).lines.some((l) => l.id === 'hour'));
}
{ // of a world one does not know nothing is even read but its number, its names, what it goes round
  const g = game(), S = makeSystem(P[3]), b = S.bodies.find((x) => !x.parent), read = new Set(), w = new Proxy(b.world, { get: (o, k) => { read.add(String(k)); return o[k]; } }), x = { ...b, world: w }; panelOf(factsOf(g, { p: S.p, body: x, known: { step: 0, real: false }, hint: null, dist: 3, now: T })); for (const k of read) assert(['name', 'n', 'sun', 'moonOf'].includes(k), `reads ${k}`);
  const q = say(g, P[3], null); assert(q.sub.startsWith('Star,') && !q.lines.length && /Fly there/.test(q.more)); g.atlas.d.suns[P[3]] = T; assert(say(g, P[3], null, null, S).lines.some((l) => l.id === 'worlds')); assert.equal(lights(1), '1 light year'); assert.equal(lights(6.04), '6 light years');
}
{ // hearsay: exactly within 20 light years of a sun one has been to, the family and nothing else, and only with the new worlds
  assert.equal(HEARD, 20); const stars = { gather(pos, r, L) { let c = 0; const q = [0, 0, 0]; for (let p = 2; p < 60000 && c < L.max; p++) if (isPrime(p)) { sunAt(p, q); const e = N.place(p); if (Math.hypot(e[0] - pos[0], e[1] - pos[1], e[2] - pos[2]) <= r) { L.n[c] = p; L.at.set(q, c * 3); c++; } } L.c = c; return c; } }, C = P[9], h = new Hints({ stars, been: [C] }); assert.equal(h.of(C), null, 'nothing before it was worked out'); let i = 0; while (h.busy && i++ < 5000) h.update(1);
  const a = sunAt(C); let near = 0, d = 0; for (let p = 3; p < 60000; p++) { if (!isPrime(p)) continue; const q = sunAt(p); d = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]); const f = d <= 20 ? planetOf(p)?.family || null : null; assert.equal(h.of(p), f, `${p} at ${d}`); if (f) near++; } assert(near > 5); assert.equal(new Set([...h.all()].filter((p) => h.of(p))).size, near);
  const was = GEN.now; GEN.now = 0; const o = new Hints({ stars, been: [C] }); while (o.busy) o.update(1); assert.equal(o.of(C), null); GEN.now = was;
}
{ // filters
  const r = (o) => ({ step: 0, pin: 0, fav: -1, home: false, ...o }); assert(passes('all', r({}))); assert(passes('new', r({ step: 2 })) && !passes('new', r({ step: 3 }))); assert(passes('been', r({ step: 4 })) && !passes('been', r({ step: 1 }))); for (const o of [{ pin: 2 }, { fav: 0 }, { home: true }]) assert(passes('pinned', r(o))); assert(!passes('pinned', r({}))); assert(passes('family:harsh', r({}), 'harsh') && passes('family:harsh', r({ family: 'harsh' })) && !passes('family:harsh', r({}), 'hollow')); assert(passes('type:kiln', r({ type: 'kiln' })) && !passes('type:kiln', r({})));
}
{ // back and forth through the places one knows, the last visited first
  const g = game(), L = P.slice(0, 3).map((p) => makeSystem(p).bodies[0].world); L.forEach((w, i) => { g.worlds[i] = { n: w.n, sun: w.sun, moonOf: 0, visits: 1, first: T + i * 100, taken: [] }; }); g.map._landed = new Set(L.map((w) => w.sun)); assert.deepEqual(g.map.walk(), [2, 1, 0].map((i) => keyAt(L[i])));
  const shown = []; g.map.show = (k) => shown.push(k); g.chart = { sel: { p: 0, body: null }, dive: { p: 0 } }; g.map.act('last'); assert.deepEqual(shown, [keyAt(L[2])]); g.map.act('home'); g.atlas.d.home = keyAt(L[1]); g.map.act('home'); assert.equal(shown[1], keyAt(L[1])); g.map.act(4); assert.equal(shown.length, 2, 'an empty place goes nowhere');
}
{ // the hour there: right now, and just before and after it turns
  const b = home.bodies[0], up = (t) => { const s = toBody(b, b.pos.map((v) => -v), t); return s[1] * 0.6 + s[0] * 0.8 > 0; }, h = hourAt(b, [0.8, 0.6, 0], T); if (h) { assert.equal(h.up, up(T)); assert.equal(up(T + h.left - 2), h.up); assert.equal(up(T + h.left + 2), !h.up); assert(h.left <= b.world.day); }
}
console.log('panel: ok');
