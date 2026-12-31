// node dev/gear-model.test.mjs: every good builds at every mark, with colours and without: closed, right side out, not too heavy; and the boots on the figure's bones
import assert from 'node:assert/strict';
import { GOODS } from '../src/craft/goods.js';
import { gearGeometry, armorParts, bootParts } from '../src/craft/gear-model.js';
import { B } from '../src/seeker/rig.js';
const OLD = new Set(['bike']), PAID = [[0.02, 0.25, 0.09]], most = {};
// the bodies a mesh is made of, by the corners they share: each edge there and back, and more room inside than none
function bodies(g) {
  const P = g.attributes.position.array, I = g.index.array, id = new Map(), up = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = (i) => { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 1e6)).join(); if (!id.has(k)) { id.set(k, up.length); up.push(up.length); } return id.get(k); }, T = [];
  for (let i = 0; i < I.length; i += 3) { const t = [at(I[i]), at(I[i + 1]), at(I[i + 2])]; T.push([t, i]); up[root(t[0])] = root(t[1]); up[root(t[1])] = root(t[2]); }
  const E = new Map(), V = new Map(), S = new Map(); for (const [t, i] of T) { const r = root(t[0]), [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((k) => P[I[i + j] * 3 + k])); for (let j = 0; j < 3; j++) { const p = t[j], q = t[(j + 1) % 3]; if (p !== q) { const k = p < q ? `${p},${q}` : `${q},${p}`; E.set(k, (E.get(k) || 0) + (p < q ? 1 : -1)); } }
    V.set(r, (V.get(r) || 0) + a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])); S.set(r, (S.get(r) || 0) + 1); }
  return { open: [...E.values()].filter((n) => n).length, inside: [...V].filter(([, v]) => v < -1e-9).length };
}
const look = (name, g, old) => { const n = g.index.count / 3; assert([...g.attributes.position.array].every(Number.isFinite) && [...g.attributes.normal.array].every(Number.isFinite), `${name}: a number is missing`); assert(n > 300 && n <= 3000, `${name}: ${n} triangles`); if (!old) assert.deepEqual(bodies(g), { open: 0, inside: 0 }, name); return n; };
for (const [id, G] of Object.entries({ ...GOODS, ...Object.fromEntries(['visor', 'plating', 'glove', 'boots'].map((k) => [k, { top: 3 }])) })) for (let mark = 1; mark <= G.top; mark++) for (const tints of [null, PAID]) {
  const q = gearGeometry(id, { mark, tints }), b = q.geometry.boundingBox, at = `${id} ${mark}`; (most[id] ||= [])[mark - 1] = look(at, q.geometry, OLD.has(id)); assert(q.tip.every((v, k) => v > b.min.getComponent(k) - 0.02 && v < b.max.getComponent(k) + 0.02), `${at}: its tip is not on it`);
  if (id === 'cutter') { const C = q.geometry.attributes.mat.array, P = q.geometry.attributes.position.array, ys = new Set(); for (let i = 0; i < C.length / 4; i++) if (C[i * 4] / 64 > 1.4) ys.add(Math.round((P[i * 3 + 1] - 0.123) / 0.032)); assert.equal(ys.size, Math.min(mark, 4), 'as many rungs lit as it has bands'); }
}
for (let mark = 1; mark <= 3; mark++) { for (const k of ['visor', 'chest', 'gloves']) look(`worn ${k} ${mark}`, armorParts({ [k]: { mark, tints: PAID } })); const all = armorParts({ visor: { mark }, chest: { mark }, gloves: { mark } }); assert(all.boundingBox.max.y < 1.75 && all.boundingBox.min.y > 0.7, 'on the figure'); assert(armorParts({}) === null); const { geometry: g, lift } = bootParts(mark); look(`worn boots ${mark}`, g); assert(Math.abs(g.boundingBox.min.y + lift) < 1e-3, 'their soles are on the ground'); assert.deepEqual([...new Set(g.attributes.skinIndex.array)].sort((a, b) => a - b), [0, B.shinL, B.footL, B.shinR, B.footR].sort((a, b) => a - b)); }
console.log(Object.entries(most).map(([id, L]) => `${id} ${L.join(' ')}`).join('\n')); console.log('ok');
