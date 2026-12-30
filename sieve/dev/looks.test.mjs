// node dev/looks.test.mjs: every look is there as a sword, a spear and a hammer, its hands and its far end are where a fight expects them, and what is thrown away is gone
import assert from 'node:assert/strict';
globalThis.window = globalThis; globalThis.location = { search: '' };
const { LOOKS, makeWeapon } = await import('../src/fight/looks.js'), { casters } = await import('../src/gfx/materials.js');
const KINDS = { blade: { tip: [0.85, 1.4], most: 4500 }, lance: { tip: [1.5, 2], most: 4500 }, maul: { tip: [1, 1], most: 6000 } }, ok = (a) => a.every(Number.isFinite);
assert.equal(LOOKS[0].id, 'plates'); assert.equal(new Set(LOOKS.map((l) => l.id)).size, 11); for (const l of LOOKS) assert(l.name && l.line.length < 60, l.id);
for (const { id } of LOOKS) for (const [kind, K] of Object.entries(KINDS)) for (const [element, steps] of [[null, 1], ['fire', 4], ['ice', 12], ['shock', 7], ['acid', 9]]) {
  const what = `${id} ${kind} ${element} ${steps}`, w = makeWeapon(kind, id, { element, steps }), mesh = w.object.children[0], g = mesh.geometry, sk = mesh.skeleton; let gone = 0; g.addEventListener('dispose', () => gone++);
  assert.equal(w.object.children.length, 1, what); assert(casters.has(mesh)); assert(g.index.count / 3 < K.most, `${what}: ${g.index.count / 3} triangles`); assert(ok([...g.attributes.position.array]), what); assert(Math.max(...g.attributes.skinIndex.array) < sk.bones.length, what);
  // the right hand on the origin, where there is something to hold; the left one before it on a spear, behind it on a hammer
  assert.deepEqual(w.grips[0], [0, 0, 0]); assert.equal(w.grips.length, kind === 'blade' ? 1 : 2); if (w.grips[1]) assert.equal(Math.sign(w.grips[1][1]), kind === 'maul' ? -1 : 1);
  const P = g.attributes.position.array, I = g.index.array, near = (y) => { let r = 9; for (let i = 0; i < I.length; i += 3) { const T = [0, 1, 2].map((k) => I[i + k] * 3), Y = T.map((q) => P[q + 1]); if (Math.min(...Y) <= y && Math.max(...Y) >= y) r = Math.min(r, ...T.map((q) => Math.hypot(P[q], P[q + 2]))); } return r; }; for (const h of w.grips) assert(near(h[1]) < 0.03, `${what}: nothing to hold at ${h}`);
  // it moves, back and forth, without breaking; in a blow its far end is out in front
  for (const v of [0, 0.5, 1, 1, 1, 1, 1, 1]) w.update(0.03, v); assert(ok([...sk.boneMatrices]) && ok(w.tip), what); assert(w.tip[1] >= K.tip[0] && w.tip[1] <= K.tip[1], `${what}: tip at ${w.tip[1]}`); assert(Math.hypot(w.tip[0], w.tip[2]) < 0.3, what);
  assert(kind === 'maul' ? w.half > 0.25 && w.half < 0.7 : w.half === 0, `${what}: ${w.half}`); assert(w.weight > 0 && w.weight <= 1 && w.length > w.tip[1], what); for (let i = 0; i < 9; i++) w.update(0.05, 0, 0); assert(ok([...sk.boneMatrices]), what);
  // two that are alike share shape and material, but each has bones of its own. The shape goes with the last of them
  const b = makeWeapon(kind, id, { element, steps }), other = b.object.children[0]; assert(other.geometry === g && other.material === mesh.material && other.skeleton !== sk); w.dispose(); w.dispose(); assert.equal(gone, 0, what); b.dispose(); assert.equal(gone, 1, what); assert(!casters.has(mesh) && !casters.has(other));
}
// heavy, heavier, heaviest; and what was paid shows
const [a, b, c] = Object.keys(KINDS).map((k) => makeWeapon(k, 'plates')); assert(a.weight < b.weight && b.weight < c.weight); const red = makeWeapon('blade', 'plates', { tints: [[0.4, 0.05, 0.05]] }); assert(red.object.children[0].geometry !== a.object.children[0].geometry); for (const w of [a, b, c, red]) w.dispose(); assert.equal(casters.size, 0);
makeWeapon('blade', 'none').dispose();
console.log('looks ok');
