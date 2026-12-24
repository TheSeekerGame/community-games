// node dev/artefacts.test.mjs : the bodies of the artefacts, without a picture
import assert from 'node:assert';
import { KINDS, PARTS, ROOM, grow } from '../src/space/artefact-shapes.js';
const sum = (a) => { let h = 2166136261; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); return h >>> 0; }, MOST = [300000, 95000, 52000], seen = new Set(), t0 = performance.now();
assert.equal(KINDS.length, 5); assert.equal(new Set(KINDS).size, 5);
for (const kind of KINDS) {
  const a = grow(kind, 1386739174), b = grow(kind, 1386739174), c = grow(kind, 77); assert.equal(a.lods.length, 3);
  a.lods.forEach((l, i) => {
    for (const k of ['index', 'pos', 'nor', 'vis', 'seam']) assert.equal(sum(l[k]), sum(b.lods[i][k]), `${kind}: the same seed, the same ${k}`);
    const n = l.pos.length / 4; assert.equal(l.index.length, l.tris * 3); assert(l.index.every((v) => v < n), `${kind}: corners that are there`); assert(l.tris > 3000 && l.tris < MOST[i] && c.lods[i].tris < MOST[i], `${kind} ${i}: ${l.tris} ${c.lods[i].tris} triangles`);
    let far = 0, flat = 0; for (let v = 0; v < n; v++) { far = Math.max(far, Math.hypot(l.pos[v * 4], l.pos[v * 4 + 1], l.pos[v * 4 + 2]) / 32767 * 1.5); if (Math.hypot(l.nor[v * 4], l.nor[v * 4 + 1], l.nor[v * 4 + 2]) < 100) flat++; assert(l.pos[v * 4 + 3] % 256 === 0 && l.pos[v * 4 + 3] / 256 < PARTS); } assert(far > 0.85 && far < 1.45, `${kind}: as large as it should be, ${far}`); assert(flat < n * 0.01, `${kind}: ${flat} corners look nowhere`);
  });
  assert(a.lods[0].tris > a.lods[1].tris && a.lods[1].tris > a.lods[2].tris); assert(a.parts.every(Number.isFinite)); assert.equal(a.dist.length, ROOM ** 3); assert(a.dist.some((v) => v < 6) && a.dist.some((v) => v > 20), 'there is flesh and there is room');
  const L = a.lods[0].lumps; let at = 0; for (let i = 0; i < L.length; i += 6) { assert.equal(L[i], at); at += L[i + 1]; } assert.equal(at, a.lods[0].tris, 'every triangle in one lump');
  for (const g of [a, c]) { const s = sum(g.lods[2].pos); assert(!seen.has(s), 'no two alike'); seen.add(s); }
}
console.log(`artefacts: ok (${((performance.now() - t0) / 15000).toFixed(1)} s a body)`);
