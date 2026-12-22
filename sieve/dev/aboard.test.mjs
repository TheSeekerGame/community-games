// Walking about a ship that floats on open sea, at random, for a long time. Nobody may fall
// through her, and whoever goes in off the ramp must be able to come back up it.   node dev/aboard.test.mjs
import * as THREE from '../src/three.js';
import { Ship } from '../src/ship/ship.js';
import { Walker, WorldEnv } from '../src/seeker/controller.js';
import { Bus } from '../src/core/bus.js';
import { rng } from './rng.mjs';
let bad = 0; const ok = (c, s) => { if (!c) bad++; console.log(c ? 'ok ' : 'NO ', s); };
const R = 22000, SEA = 4, R0 = rng(11), up0 = new THREE.Vector3(0.3, 0.8, -0.52).normalize(), n = up0.toArray();
const terra = { R, sea: SEA, kind: 'land', o: { veg: 0 }, land: { snow: 1e9 }, world: { gravity: 9 }, ground: (p) => { const l = Math.hypot(...p); return { alt: -60, normal: p.map((v) => v / l) }; } };
const ship = new Ship({ bus: new Bus() }); ship._st.ramp = 1; const S = { landed: true, model: ship, pos: n.map((v) => v * (R + SEA - 0.35)), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up0), spot: { water: true } };
const env = new WorldEnv(terra, S, null), self = { level: () => 0, amount: () => 0 }, at = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyQuaternion(S.q); return [S.pos[0] + v.x, S.pos[1] + v.y, S.pos[2] + v.z]; };
const I = { move: [0, 0], look: [0, 0], held: () => false, hit: () => false }, dt = 1 / 60;
let fell = 0, out = 0; const T = 220; for (let k = 0; k < T; k++) {
  const w = new Walker(new Bus()); w.place(at(0, 1.6, 3), new THREE.Vector3(1, 0, 0.2), env); let turn = 0; for (let i = 0; i < 60 * 50; i++) { if (i % 40 === 0) { turn = (R0() - 0.5) * 0.12; I.move[1] = R0() < 0.85 ? 1 : 0; I.move[0] = R0() < 0.2 ? R0() * 2 - 1 : 0; } I.look[0] = turn; w.update(dt * (R0() < 0.02 ? 3 : 1), I, env, self, null); const q = env.local(w.pos), a = Math.abs(q.x); if (q.y < 1.3 && a < 2 && q.z > -6 && q.z < 6.5) { fell++; break; } if (q.y < -0.3) { out++; break; } } }
ok(fell === 0, `${T} long walks aboard: ${fell} fell through her`); ok(out > 3, `${out} of them went for a swim off the ramp`);
let slip = 0; const M = 400; for (let k = 0; k < M; k++) {                 // lean on the frame of the door, or a wall, then stand still
  const w = new Walker(new Bus()), tx = -2.1 - R0() * 4, tz = 2.8 + R0() * 2.6; w.place(at(-1.3, 1.6, 3.2 + R0()), new THREE.Vector3(1, 0, 0), env); I.look[0] = 0; I.move[0] = 0; for (let i = 0; i < 60 * 6; i++) { const q = env.local(w.pos); I.move[1] = i < 150 && Math.hypot(tx - q.x, tz - q.z) > 0.2 ? 1 : 0; w.view.set(tx - q.x, 0, tz - q.z).normalize().applyQuaternion(S.q); w.update(dt, I, env, self, null); const e = env.local(w.pos); if (e.y < 1.2 && e.x > -2.2) { slip++; break; } } }
ok(slip === 0, `${M} lean on the frame of the door and stand still: ${slip} slip through`);
let back = 0; const N = 30; for (let k = 0; k < N; k++) { const w = new Walker(new Bus()), p = at(-12 - R0() * 6, 0.35 - 1.28, 3.75 + (R0() - 0.5) * 1.2); w.place(p, new THREE.Vector3(1, 0, 0).applyQuaternion(S.q), env); I.look[0] = 0; I.move[0] = 0; I.move[1] = 1; for (let i = 0; i < 60 * 25; i++) { const q = env.local(w.pos), x = q.x, z = q.z; w.view.set(0.5 - x, 0, 3.75 - z).normalize().applyQuaternion(S.q); w.update(dt, I, env, self, null); const e = env.local(w.pos); if (e.y > 1.4 && Math.abs(e.x) < 2.2) { back++; break; } } }
{ // off the end of the ramp into the sea, walking, running and jumping, then looking about: nobody is put back
  let kept = 0, wet = 0, most = 0; const n = 200; for (let k = 0; k < n; k++) { const w = new Walker(new Bus()), run = k % 3 === 1, hop = k % 3 === 2, z0 = 3.75 + (R0() - 0.5) * 0.8, tz = z0 + (R0() - 0.5) * 6; w.place(at(-3.0, 1.5, z0), new THREE.Vector3(-1, 0, 0).applyQuaternion(S.q), env); let gone = false; const J = { move: [0, 1], look: [0, 0], held: (x) => x === 'run' && run, hit: (x) => x === 'jump' && hop && i === leap }; let i = 0; const leap = 40 + Math.floor(R0() * 60);
    for (; i < 60 * 9; i++) { const q = env.local(w.pos).clone(); if (i < 240) w.view.set(-12 - q.x, 0, (i < 90 ? z0 : tz) - q.z).normalize().applyQuaternion(S.q); else { J.move[1] = 0; J.move[0] = 0; J.look[0] = 0.03; } const y0 = Math.hypot(...w.pos); w.update(dt, J, env, self, null); most = Math.max(most, y0 - Math.hypot(...w.pos)); const e = env.local(w.pos); if (e.y < -0.5) gone = true; else if (gone && w.surface === 'metal') { kept++; gone = 0; break; } } if (gone) wet++; }
  ok(wet === n, `${wet} of ${n} who go off the ramp are in the water and stay there, ${kept} put back`); ok(most < 0.7, `they fall, they are not moved: at most ${most.toFixed(2)} m in one frame`); }
ok(back === N, `${back} of ${N} swimmers climb the ramp again`); process.exit(bad ? 1 : 0);
