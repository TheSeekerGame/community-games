// node dev/dust.test.mjs: Emptied Rooms (src/caves/family/dust), what only they promise: everything is ruled along one direction, a crack lets daylight into every hall and none lies on a way,
// hundreds of niches and one of them full, marks that lead to the day, and that the frames stand free of the ways. That one can walk there and back: dev/families.test.mjs dust.
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.location = { search: '' };
const N = await import('../src/core/numbers.js'), { makeSystem } = await import('../src/universe/system.js'), { START } = await import('../src/game/home-sun.js'), { cavesNear, planOf, toWay } = await import('../src/caves/plan.js'), { buildCave } = await import('../src/caves/build.js'), { Terra } = await import('../src/planet/terrain.js'), { cavernAll } = await import('../src/caves/species.js');
N.build(); const some = [START, 149, 1009, 5003].flatMap((n) => { try { return makeSystem(n).bodies.flatMap((b) => [b, ...(b.moons || [])]).map((b) => b.world); } catch { return []; } }), moons = some.filter((w) => w.kind === 'moon').slice(0, 5), land = some.filter((w) => w.kind === 'land').slice(0, 2), worlds = [...moons.map((w) => ({ ...w, gen: 1 })), ...land.map((w) => ({ ...w, gen: 1, type: 'tally', land: { ...w.land, own: { kind: 'tally' } } }))]; assert(worlds.length >= 3);
const square = (a) => { const q = Math.PI / 2, t = ((a % q) + q) % q; return Math.min(t, q - t); }; let plans = 0, good = 0; const pick = {};
for (const w of worlds) { const T = new Terra(w); for (const s of cavesNear(w, [0.2, 0.3, 0.93], 1500).slice(0, 9)) {
  const p = planOf(s, T); if (!p) continue; plans++; if (p.full) good++; pick[p.kind] ??= [w, s];
  for (const v of p.ways) if (v.cut) assert(square(Math.atan2(v.b.x - v.a.x, v.b.z - v.a.z) - p.bearing) < 1e-6, 'every passage is ruled');
  for (const q of p.piles) for (const v of p.ways) assert(Math.abs(v.a.y - q.y) > 4 || toWay(v, q.x, q.z) > 1.2, 'no heap on a way'); if (p.full) { assert(p.beam && p.piles.length >= 1); if (!s.reach) { const b = p.beam, h = p.hall; assert(Math.hypot(b.x - h.x, b.z - h.z) < Math.hypot(h.w || h.r, h.d || h.r) && p.centre && p.treasure, 'daylight falls into the great hall'); } }
} }
assert(plans > 20 && good >= plans * 0.9, `${good} of ${plans}`); console.log(`ok  ${good} of ${plans} caves as drawn, all ruled along one direction`);
for (const [kind, [w, s]] of Object.entries(pick)) {
  const a = buildCave(w, s), odd = a.spots.odd, M = a.spots.marks, tris = a.decor.reduce((n, d) => n + d.geo.index.count / 3, 0) + a.chunks.reduce((n, c) => n + c.index.length / 3, 0); assert.equal(odd.length, s.reach ? 0 : 1, 'one niche is full'); assert(M.length > 40 && M.every((m) => [m.x, m.y, m.z, m.d].every(Number.isFinite) && m.d < 400), 'marks'); assert(tris < 150000 && a.decor.length + a.chunks.length < 180); if (!s.reach) assert(a.centre, 'the great wall');
  // the long stroke of each mark runs toward the day: the hook is at that end
  let right = 0, all = 0; for (let i = 0; i < M.length - 1; i++) { if (M[i].len < 1 || M[i + 1].len > 0.25) continue; all++; const o = M[i], e = M[i + 1]; if ((e.x - o.x) * -o.t[0] + (e.z - o.z) * -o.t[2] > 0.3) right++; } assert(all > 4 && right === all, `${right} of ${all} lead out`);
  console.log(`ok  ${kind}: ${a.chunks.length + a.decor.length} pieces, ${Math.round(tris / 1000)}k triangles, ${all} marks lead out`);
}
for (const w of worlds.slice(0, 5)) { const F = cavernAll(w); assert(F.length === 5 && F.some((f) => f.cave === 'odd') && F.some((f) => f.ore)); } process.exit(0);
