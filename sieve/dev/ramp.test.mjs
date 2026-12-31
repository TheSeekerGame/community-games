// node dev/ramp.test.mjs [old] : wherever she lands, the ramp stands on the ground, and one can walk out and in again.
// With `old`: the same with the ramp as it lies on level ground.
globalThis.window = globalThis; globalThis.location = { search: '' };
const THREE = await import('../src/three.js'), { Terra } = await import('../src/planet/terrain.js'), { makeWorld } = await import('../src/universe/world.js'), Num = await import('../src/core/numbers.js');
const { Flight } = await import('../src/game/flight.js'), { RAMP } = await import('../src/ship/exterior.js'), { groundBy, STEEP } = await import('../src/ship/ramp.js'), { Ship } = await import('../src/ship/ship.js'), { WorldEnv, Walker } = await import('../src/seeker/controller.js'), { Bus } = await import('../src/core/bus.js');
const old = process.argv[2] === 'old', ship = new Ship({ bakeLight: false }); ship.update(0, 0, { ramp: 1, landed: 1 });
let bad = 0; const ok = (c, s) => { if (!c) bad++; console.log(c ? 'ok ' : 'NO ', s); };
const L = []; for (let k = 0; k < 90; k++) {
  const n = 1000 + k * 137, w = makeWorld(n, Num.sunOf(n)); if (w.kind === 'one') continue; const T = new Terra(w);
  for (let i = 0; i < 5; i++) {
    const f = new Flight(), a = i * 2.4 + k, y = Math.sin(i * 1.7 + k) * 0.8, c = Math.sqrt(1 - y * y), d = [Math.cos(a) * c, y, Math.sin(a) * c]; f.pos = d.map((v) => v * (T.R + T.alt(d) + 40)); let s = null; for (const r of [0, 260, 620]) if ((s = f.findSpot(T, r))) break; if (!s || s.water) continue;
    const u = new THREE.Vector3(...s.dir), z = new THREE.Vector3(Math.cos(i), 0.3, Math.sin(i)); z.addScaledVector(u, -z.dot(u)).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(u, z), u, z)), pos = s.dir.map((v) => v * (T.R + s.alt)), g = groundBy(T, pos, q); L.push({ n, T, pos, q, g, low: g(RAMP.foot) });
  }
}
let far = 0, gaps = 0, most = 0, long = 0, slow = 0; for (const l of L) { const t = performance.now(), w = ship.standOn(old ? null : l.g); slow = Math.max(slow, performance.now() - t); const e = Math.abs(w.y - l.g(w.foot)); if (e > 0.12) gaps++; far = Math.max(far, e); most = Math.max(most, w.down); long = Math.max(long, w.total); l.w = w; }
ok(gaps <= L.length * 0.01 && far < 1.5, `${L.length} landings: at ${gaps} the ramp ends over an edge, at most ${far.toFixed(2)} m from the ground`); ok(most <= STEEP + 1e-6, `at most ${(most * 57.3).toFixed(0)} degrees steep, ${long.toFixed(1)} m long, found in ${slow.toFixed(1)} ms`);
{ const w = ship.standOn(() => 0); ok(Math.abs(w.foot - RAMP.foot) < 0.25 && Math.abs(w.down - RAMP.down) < 0.03, 'on level ground it lies as it was drawn'); ship.standOn(null); }
L.sort((a, b) => a.low - b.low); const some = [...L.slice(0, 60), ...L.slice(-25), ...L.slice(60, -25).filter((_, i, A) => i % Math.ceil(A.length / 45) === 0)];      // the worst ones, uphill and downhill, and some of the rest
const self = { level: () => 0, amount: () => 0 }, dt = 1 / 60, no = { in: 0, out: 0, side: 0 }, where = [];
for (const l of some) {
  const w = ship.standOn(old ? null : l.g), S = { pos: l.pos, q: l.q, landed: true, model: ship, spot: {} }, env = new WorldEnv(l.T, S, null), at = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyQuaternion(l.q); return l.pos.map((c, i) => c + v.getComponent(i)); }, soil = (x, z) => { const p = at(x, 0, z), k = (l.T.R + l.T.altAt(p)) / Math.hypot(...p); return p.map((c) => c * k); };
  const go = (from, to, secs, there) => { const p = new Walker(new Bus()), I = { move: [0, 1], look: [0, 0], held: () => false, hit: () => false }; p.place(from, new THREE.Vector3(1, 0, 0).applyQuaternion(l.q), env); let j = 0; for (let i = 0; i < 60 * secs; i++) { const q = env.local(p.pos), t = to[j]; if (Math.hypot(t[0] - q.x, t[1] - q.z) < 0.3 && j < to.length - 1) { j++; continue; } p.view.set(t[0] - q.x, 0, t[1] - q.z).normalize().applyQuaternion(l.q); p.update(dt, I, env, self, null); const e = env.local(p.pos); if (there(e)) return true; } return false; };
  const aboard = (e) => e.y > 1.4 && e.x > -2.2, miss = [];
  if (!go(soil(-w.foot - 3, 3.75), [[0.3, 3.75]], 12, aboard)) { no.in++; miss.push('in'); }
  if (!go(soil(-w.foot - 1.5, 8), [[-w.foot - 0.8, 3.75], [0.3, 3.75]], 16, aboard)) { no.side++; miss.push('side'); }
  if (!go(at(-1.2, 1.6, 3.75), [[-w.foot - 3, 3.75]], 12, (e) => e.x < -w.foot - 1.5)) { no.out++; miss.push('out'); } if (miss.length) where.push(`${l.n}: ${miss} low ${l.low.toFixed(1)} ${(w.down * 57.3).toFixed(0)}deg ${w.total.toFixed(1)}m`);
}
ok(!no.in && !no.side && !no.out, `${some.length} walks at the worst places: not in ${no.in}, not in from the side ${no.side}, not out ${no.out}`); for (const s of where.slice(0, 8)) console.log('   ', s); process.exit(bad ? 1 : 0);
