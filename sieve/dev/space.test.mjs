// node dev/space.test.mjs : the parts of src/space that need no picture
import assert from 'node:assert';
globalThis.location ??= { search: '' };
const Num = await import('../src/core/numbers.js'); Num.build();
const { Stars, SunList } = await import('../src/space/stars.js'), { sunAt, latticeToScene, sceneToLattice, wallOf } = await import('../src/space/lattice.js'), { frameOf } = await import('../src/space/sky.js'), { makeSystem, toBody } = await import('../src/universe/system.js'), { makeMap } = await import('../src/space/bodymap.js');
const buf = new SunList(8192);
for (const p of [709, 998513, 1000003, 14986589]) {             // the quick search finds the same suns as the plain one
  const q = Num.place(p), a = Num.sunsNear(...q, 30, 5000).filter((s) => Math.hypot(s.pos[0] - q[0], s.pos[1] - q[1], 2 * Math.max(Math.abs(s.pos[0]), Math.abs(s.pos[1])) - q[2]) <= 29).map((s) => s.n), n = Stars.prototype.gather.call({}, q, 32, buf), got = new Set(buf.n.slice(0, n));
  assert(a.every((s) => got.has(s)), `suns near ${p}`); const s = sunAt(p); assert(Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) < (p < 1e5 ? 25 : 8)); assert(wallOf(q[0], q[1]) >= 0);
}
const v = [0.3, -0.5, 0.8]; assert.deepEqual(sceneToLattice(latticeToScene(v)), v);
const sys = makeSystem(2027), b = sys.bodies[1], e = frameOf(b, 321).elements, w = toBody(b, v, 321); for (let i = 0; i < 3; i++) assert(Math.abs(e[i] * v[0] + e[3 + i] * v[1] + e[6 + i] * v[2] - w[i]) < 1e-12);
const t = performance.now(), m = makeMap(b.world, 128, 64); assert(m.a.length === 128 * 64 * 4); console.log(`space: ok (map of 8192 points ${(performance.now() - t).toFixed(0)} ms)`);
