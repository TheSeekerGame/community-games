// node dev/eye.test.mjs : the eye behind the walker. Out of the door and about the ship it neither jumps nor swings to and fro,
// it comes to rest when the walker does, and it never looks out of the hull or the ground.
globalThis.window = globalThis; globalThis.location = { search: '' };
const THREE = await import('../src/three.js'), { Ship } = await import('../src/ship/ship.js'), { WorldEnv, Walker, through } = await import('../src/seeker/controller.js'), { Eye } = await import('../src/seeker/camera.js'), { Bus } = await import('../src/core/bus.js');
let bad = 0; const ok = (c, s) => { if (!c) bad++; console.log(c ? 'ok ' : 'NO ', s); }, near = (a, b) => Math.abs(a - b) < 1e-9;
ok(near(through(-3, 0, 0, 4, 0, 0), 0.5) && through(-3, 0, 0, 1, 0, 0) === 1 && through(-3, 2, 0, 9, 0, 0) === 1 && through(0, 0, 0, 2, 0, 0) === 0 && near(through(0, 0, 0, 2, 0, 0, true), 0.5) && through(-3, 0, 0, 4, 0, 0, true) === 0, 'a way through a ball');
const ship = new Ship({ bakeLight: false }); ship.update(0, 0, { ramp: 1, landed: 1 }); ship.standOn(null);
const R = 5000, G = { alt: 0, normal: [0, 1, 0] }, terra = { world: { gravity: 9 }, R, sea: null, kind: 'land', land: { snow: 900 }, o: { veg: 0 }, ground(p) { const l = Math.hypot(...p); for (let i = 0; i < 3; i++) G.normal[i] = p[i] / l; return G; } };
const S = { pos: [0, R, 0], q: new THREE.Quaternion(), landed: true, model: ship, spot: {} }, self = { level: () => 0, amount: () => 0 };
// from: where, look: which way; plan: [seconds, forward 0..1, turn a second]. -> how far the eye jumped at most against its last step, how far it went in the last second, how near it came
function walk(from, look, plan, dt) {
  const env = new WorldEnv(terra, S, null), w = new Walker(new Bus()), e = new Eye(), I = { move: [0, 0], look: [0, 0], held: () => false, hit: () => false }, o = { fov: 62 }, was = [0, 0, 0], step = [0, 0, 0], hd = [0, 0, 0]; let jump = 0, last = 0, low = 9, hull = 0, n = 0, T = 0; const all = plan.reduce((s, p) => s + p[0], 0);
  w.place([from[0], R + (ship.floorAt(...from) ?? 0), from[1]], new THREE.Vector3(look[0], 0, look[1]).normalize(), env); w.inside = ship.floorAt(...from) > 0.9; e.first = w.inside ? 1 : 0;
  for (const [secs, go, turn] of plan) for (let t = 0; t < secs - 1e-9; t += dt, T += dt, n++) {
    I.move[1] = go; I.look[0] = (turn || 0) * dt; w.update(dt, I, env, self, null); for (let i = 0; i < 3; i++) hd[i] = w.pos[i] + w.up.getComponent(i) * 1.6; o.firstPerson = w.inside || env.hull(hd); e.update(dt, w, env, o);
    let a = 0, b = 0; for (let i = 0; i < 3; i++) { const r = e.eye[i] - w.pos[i], d = r - was[i]; if (n > 1) a += (d - step[i]) ** 2; b += d * d; was[i] = r; step[i] = d; } if (n > 1) jump = Math.max(jump, Math.sqrt(a)); if (T > all - 1) last += Math.sqrt(b); if (e.first < 0.5) { if (env.hull(e.eye)) hull++; low = Math.min(low, Math.hypot(...e.eye) - R); }
  }
  return { jump, last, low, hull };
}
for (const hz of [120, 60, 30, 20]) { let j = 0, l = 0, h = 0, low = 9; for (const at of [0.7, 1.4, 1.6, 1.8, 2.2, 4]) for (const a of [-0.25, 0, 0.25]) { const r = walk([-1.6, 3.75 + a], [-1, -a * 0.5], [[at, 1], [4, 0]], 1 / hz); j = Math.max(j, r.jump); l = Math.max(l, r.last); h += r.hull; low = Math.min(low, r.low); } ok(j < 9 / hz && l < 0.02 && !h && low > 0.4, `out of the door at ${hz} a second: jumps ${j.toFixed(3)} m at most, at rest moves ${l.toFixed(3)} m, ${h} looks from inside the hull, ${low.toFixed(2)} m over the ground`); }
{ let worst = 0, at = '', n = 0; for (const x of [-3.2, -3.9, -4.2, -4.4, -4.7, -5.2, -6]) for (const z of [-6, -2, 1, 3.75, 6]) for (let k = 0; k < 12; k++) { const r = walk([x, z], [Math.sin(k * Math.PI / 6), Math.cos(k * Math.PI / 6)], [[4, 0]], 1 / 60); n++; if (r.last > worst) { worst = r.last; at = `${x} ${z} ${k * 30}`; } } ok(worst < 0.02, `${n} stands beside the ship: the eye comes to rest (${worst.toFixed(3)} m, ${at})`); }
// at speed the way between the eye and the body is the same whether frames are short or long
{ const env = { floor: () => ({ h: 0 }), level: () => 9, push() {} }; for (const v of [4, 7, 30]) { const e = new Eye(), w = { pos: [0, 0, 0], up: new THREE.Vector3(0, 1, 0), view: new THREE.Vector3(0, 0, 1), vel: new THREE.Vector3(0, 0, v), pitch: 0, speed: v, stride: 0, mode: 'foot' }; let lo = 1e9, hi = -1e9; for (let i = 0, t = 0; t < 9; i++) { const dt = i % 22 === 0 ? 0.05 : i % 6 === 0 ? 1 / 30 : 1 / 60; t += dt; w.pos[2] += v * dt; e.update(dt, w, env, { fov: 62 }); if (t > 7) { const d = w.pos[2] - e.eye[2]; lo = Math.min(lo, d); hi = Math.max(hi, d); } } ok(hi - lo < 0.01, `${v} m/s in uneven frames: the eye comes and goes by ${((hi - lo) * 100).toFixed(1)} cm`); } }
process.exit(bad ? 1 : 0);
