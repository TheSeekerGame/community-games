// What the ship is pointed at: the offer keeps still, a lock stays (src/game/aim.js).   node dev/aim.test.mjs
import assert from 'node:assert/strict';
import * as THREE from '../src/three.js';
const N = await import('../src/core/numbers.js'); N.build();
const { Calm, Rest, Aim, TURN, KEPT, REST } = await import('../src/game/aim.js'), { Bus } = await import('../src/core/bus.js'), { rng } = await import('./rng.mjs');
const dt = 1 / 60, R = rng(5), DEG = Math.PI / 180;
{ // two bodies 2 degrees apart, the nose shaking between them: never a second one
  for (const size of [0.1, 0.5, 0.9]) { const c = new Calm(), L = [{ id: 'a', off: 0, size }, { id: 'b', off: 0, size }], seen = []; for (let i = 0; i < 60 * 40; i++) { const x = 1 + Math.sin(i / 7) * 0.5 + (R() - 0.5) * 0.8; L[0].off = Math.abs(x); L[1].off = Math.abs(2 - x); const q = c.step(L, 2, dt); if (seen.at(-1) !== q) seen.push(q); } assert(seen.length <= 2, `size ${size}: ${seen.length} changes`); } }
{ // clearly on the other one for a quarter of a second, and it is that one; shorter, it is not
  const c = new Calm(), L = [{ id: 'a', off: 0, size: 0.5 }, { id: 'b', off: 12, size: 0.5 }]; c.step(L, 2, dt); L[0].off = 12; L[1].off = 0; let t = 0; while (c.at === 'a') { c.step(L, 2, dt); t += dt; assert(t < 1); } assert(t >= TURN - 0.02 && t < TURN + 0.05, `${t}`);
  for (let k = 0; k < 9; k++) { for (const [a, b] of [[0, 12], [12, 0]]) { L[0].off = a; L[1].off = b; for (let i = 0; i < 12; i++) assert.equal(c.step(L, 2, dt), 'b'); } }
  // looking away it stays a little, then nothing is offered
  L[0].off = 80; L[1].off = 70; t = 0; while (c.at) { c.step(L, 2, dt); t += dt; } assert(Math.abs(t - KEPT) < 0.05, `${t}`); }
{ // the cone is its own size and 4 degrees; a moon before a planet can be meant, and beside it the planet is
  const c = new Calm(); assert.equal(c.step([{ id: 'p', off: 44.5, size: 40 }], 1, dt), null); assert.equal(c.step([{ id: 'p', off: 43.5, size: 40 }], 1, dt), 'p'); const L = [{ id: 'p', off: 10, size: 40 }, { id: 'm', off: 0.2, size: 1 }]; for (let i = 0; i < 30; i++) c.step(L, 2, dt); assert.equal(c.at, 'm'); const d = new Calm(); L[1].off = 3; assert.equal(d.step(L, 2, dt), 'p'); }
{ // a star is offered when the nose rests on it, not when it sweeps past
  const r = new Rest(); let t = 0; for (let i = 0; i < 200; i++) assert.equal(r.step(100 + (i >> 3), dt), 0); while (!r.step(7, dt)) t += dt; assert(Math.abs(t - REST) < 0.05); assert.equal(r.step(0, dt), 7); }

// ---- a small system round the ship, and the lock
const body = (id, deg, d = 1e6, radius = 5000) => ({ id, world: { name: id, radius, n: 1, sun: 7 }, pos: [Math.sin(deg * DEG) * d, 0, Math.cos(deg * DEG) * d], _d: d - radius, _k: (d - radius) / radius });
const game = () => {
  const g = { t: 0, bus: new Bus(), mode: 'helm', sys: { p: 7, bodies: [body('a', 1), body('b', 30), body('c', -70), body('d', 179)] }, body: null, place: null, sky: { clock: { night: 0 } }, stage: { eye: [0, 0, 0] }, flight: { pos: [0, 0, 0], q: new THREE.Quaternion(), state: 'fly' }, acts: { aim: null, aimSun: 0, _faces: () => null }, deep: { on: false, aim: 0, near: 0, from: 0, toward: (p) => [Math.sin(p) * 1e9, 1e8, 0] }, face: { byDoor: () => 0, did() {}, screen: (p) => (p[2] <= 0 ? null : { x: 500 + p[0] / p[2] * 500, y: 300, px: 500 / p[2] }) }, inFrame: (p) => p };
  g.aims = g.acts.aims = new Aim(g); g.run = (s = 0.1) => { for (let i = 0; i < Math.round(s / dt); i++) { g.t += dt; g.aims.update(dt); } }; g.turn = (deg) => g.flight.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), deg * DEG); g.run(); return g; };
{ // Tab: the nearest to the nose, the next, .. and after the last none; then from the nose again
  const g = game(), got = []; assert.equal(g.acts.aim.id, 'a'); for (let i = 0; i < 6; i++) { g.aims.next(); g.run(0.2); got.push(g.aims.held?.id || null); } assert.deepEqual(got, ['a', 'b', 'c', 'd', null, 'a']);
  g.turn(-70); g.run(8); assert.equal(g.acts.aim.id, 'a', 'turned to another one, it is still held'); g.aims.next(); g.run(); assert.equal(g.acts.aim.id, 'c', 'later, Tab begins at the nose'); }
{ // it lives through landing and other windows, and ends where it is reached, or with the system
  const g = game(); g.aims.hold(g.sys.bodies[1]); g.flight.state = 'landed'; g.flight.landed = true; g.run(3); assert.equal(g.acts.aim, null); g.flight.state = 'fly'; g.flight.landed = false; g.run(); assert.equal(g.acts.aim.id, 'b'); g.body = g.sys.bodies[1]; g.body._k = 0.9; g.run(); assert.equal(g.aims.held, null); g.body = null;
  g.aims.hold(g.sys.bodies[0]); g.sys = { p: 11, bodies: [] }; g.run(); assert.equal(g.aims.lock, null); g.aims.hold(13); g.run(); assert.equal(g.acts.aimSun, 13); assert.equal(g.acts.aim, null); g.sys = null; g.deep.on = true; g.run(); assert.equal(g.acts.aimSun, 13, 'a star also between suns'); g.sys = { p: 13, bodies: [] }; g.run(); assert.equal(g.aims.held, null, 'there'); }
{ // a finger: on it, on it again, beside it
  const g = game(); g.bus.emit('ui-touch', { tap: [512, 306] }); g.run(); assert.equal(g.aims.held.id, 'a'); g.bus.emit('ui-touch', { tap: [512, 306] }); assert.equal(g.aims.held, null); g.bus.emit('ui-touch', { tap: [640, 300] }); assert.equal(g.aims.held, null); }
console.log('ok');
