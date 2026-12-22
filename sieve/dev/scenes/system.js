// A sun and its worlds. ?scene=system&ground=0&air=0&p=2027
//   window.space({ of: 0, r: 8, az: 40, el: 10, look: 0, fov: 50, t: 0, off: [yaw, pitch] })   open space, r radii from body number `of` ('sun' too)
//   window.stand({ on: 1, see: 2, h: -0.2, el: 25, fov: 62, fog: 1, cloud: .2, off: [0, 0] })  on the ground of body `on`, sun height h, body `see` at elevation el
import { Stars } from '../../src/space/stars.js';
import { Sky, frameOf } from '../../src/space/sky.js';
import { SystemView } from '../../src/space/system.js';
import { sunAt } from '../../src/space/lattice.js';
import { makeSystem } from '../../src/universe/system.js';
import { airOf, light } from '../../src/gfx/air.js';
import { lit, U } from '../../src/gfx/materials.js';
import { Mesher } from '../../src/gfx/kit.js';
import { Terra } from '../../src/planet/terrain.js';
import { patchAir } from './sky.js';
import { norm, dot, cross, sub, tangent } from '../../src/core/math.js';
import { mix } from '../../src/core/color.js';

export async function make(ctx) {
  const { stage, pipe, params: P, onFrame, THREE } = ctx; patchAir(pipe);
  const stars = new Stars(pipe.renderer), sky = new Sky(pipe.renderer, stars); stage.add(sky.root); const view = new SystemView({ stage, pipe }); window.view = view; let sys = null, S = null, ground = null, air = null;
  window.go = (p) => { sys = makeSystem(p); view.set(sys); sky.bakeNow(sunAt(p)); return sys.bodies.map((b, i) => `${i} ${b.id} ${b.world.kind} R${b.world.radius}${b.world.rings ? ' rings' : ''}${b.world.tier ? ' tier' + b.world.tier : ''}`).join('; '); };
  const clean = () => { if (ground) { stage.remove(ground); ground = null; } };
  window.space = (o) => { clean(); S = { mode: 'space', r: 8, az: 40, el: 10, fov: 50, t: 0, off: [0, 0], ...o }; };
  window.stand = (o) => {
    clean(); S = { mode: 'ground', h: -0.2, el: 25, fov: 62, t: 100, fog: 1, cloud: 0.2, off: [0, 0], eye: 2, ...o }; const b = sys.bodies[S.on], w = b.world, F = frameOf(b, S.t), v = (q) => { const x = new THREE.Vector3(...q).applyMatrix3(F); return norm([x.x, x.y, x.z]); };
    const sun = v(sub([0, 0, 0], b.pos)), to = S.see === undefined ? null : v(sub(sys.bodies[S.see].pos, b.pos)), se = Math.sin(S.el * Math.PI / 180); let best = null, e = 9, lat = S.lat;
    for (let i = 0; i < 9000; i++) { const y = 1 - 2 * (i + 0.5) / 9000, a = i * 2.399963, r = Math.sqrt(1 - y * y), u = [Math.cos(a) * r, y, Math.sin(a) * r]; let q = Math.abs(dot(u, sun) - S.h); if (to) q += Math.abs(dot(u, to) - se); if (lat !== undefined) q += Math.abs(dot(u, w.axis) - Math.sin(lat * Math.PI / 180)) * 2; if (S.apart !== undefined && to) q += 0; if (q < e) { e = q; best = u; } }
    S.up = best; S.sun = sun; const T = new Terra(w); S.alt = Math.max(T.alt(best), w.land.sea ?? -1e9) + S.eye; air = airOf(w); let d = to; if (!d) { const n = w.axis; d = n.map((x) => -x * Math.sign(dot(n, best))); }
    const f = norm(d.map((x, i) => x - best[i] * dot(d, best))); S.dir = f; S.w = w;
    const N = 72, m = new Mesher(), E = tangent(best), Q = cross(best, E), C = best.map((x) => x * w.radius), rows = []; for (let j = 0; j <= N; j++) { const row = []; for (let i = 0; i <= N; i++) { const g = (k) => { const s = k / N * 2 - 1; return Math.sign(s) * Math.abs(s) ** 2.4 * 5000; }, x = g(i), z = g(j), q = norm(C.map((c, k) => c + E[k] * x + Q[k] * z)), a = Math.max(T.alt(q), (w.land.sea ?? -1e9) - 3); row.push(q.map((c, k) => c * (w.radius + a) - C[k])); } rows.push(row); }
    m.grid(rows, { flip: false, color: (a, c, p) => mix(w.pal.g0, w.pal.g1, 0.5 + 0.5 * Math.sin(p[0] * 0.02) * Math.sin(p[2] * 0.017)) }); ground = new THREE.Mesh(m.build({ crease: 80 }), lit({ doubleSide: true })); stage.add(ground, C); return { r: +e.toFixed(3), sun: +dot(best, sun).toFixed(2), see: to ? +(Math.asin(dot(best, to)) * 57.3).toFixed(0) : 0, alt: S.alt | 0, name: w.name, fog: w.air.see };
  };
  console.log(window.go(Number(P.get('p') || 2027))); window.space({ of: 0 });
  const right = new THREE.Vector3(), V = new THREE.Vector3(), F = new THREE.Matrix3();
  onFrame((dt, t) => {
    const c = pipe.camera; if (c.fov !== S.fov) { c.fov = S.fov; c.updateProjectionMatrix(); } const T = S.t + (S.run ? t : 0);
    if (S.mode === 'space') {
      const b = S.of === 'sun' ? { pos: [0, 0, 0], world: { radius: sys.sun.radius } } : sys.bodies[S.of], a = S.az * Math.PI / 180, e = S.el * Math.PI / 180, r = S.r * b.world.radius; let base = 0; if (S.of !== 'sun') base = Math.atan2(-b.pos[0], -b.pos[2]);        // az 0: between it and the sun
      const eye = [b.pos[0] + Math.sin(a + base) * Math.cos(e) * r, b.pos[1] + Math.sin(e) * r, b.pos[2] + Math.cos(a + base) * Math.cos(e) * r]; stage.eye = eye; stage.center = [0, -1e9, 0]; stage.place(); const q = S.look === undefined ? b.pos : S.look === 'sun' ? [0, 0, 0] : S.look === 'out' ? eye.map((v) => v * 2) : sys.bodies[S.look].pos;
      c.up.set(0, 1, 0); c.lookAt(q[0] - eye[0], q[1] - eye[1], q[2] - eye[2]); c.rotateY(S.off[0] * Math.PI / 180); c.rotateX(S.off[1] * Math.PI / 180); c.updateMatrixWorld();
      const sd = norm(sub([0, 0, 0], eye)); light(null, { alt: 1e5, up: [0, 1, 0], sun: sd, sunColor: view.sunI, sunAngle: Math.asin(Math.min(1, sys.sun.radius / Math.hypot(...eye))) }); pipe.look.uExp.value = 0.95; sky.update({ space: true }); view.update(dt, T, { body: null, air: 0 });
    } else {
      const b = sys.bodies[S.on], up = S.up, R = b.world.radius; stage.eye = up.map((x) => x * (R + S.alt)); stage.center = [0, 0, 0]; stage.place(); c.up.set(...up); c.lookAt(...S.dir); c.rotateY(S.off[0] * Math.PI / 180); c.rotateX((S.off[1] + (S.pitch ?? 14)) * Math.PI / 180); c.updateMatrixWorld();
      frameOf(b, T, F); const L = light(air, { alt: S.alt, up, sun: S.sun, sunColor: view.sunI, sunAngle: Math.asin(sys.sun.radius / Math.hypot(...b.pos)), weather: { cloud: S.cloud, fog: S.fog, storm: 0 }, aurora: S.aurora ?? 0, ground: S.alt - 30 }); window.__A.A.uSea.value.x = 0; pipe.look.uExp.value = L.exposure;
      sky.update({ frame: F, night: air.air.density ? L.night : 1, space: !air.air.density }); view.update(dt, T, { body: b, air: air.air.density ? 1 : 0 });
    }
  });
}
