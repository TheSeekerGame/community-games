// Look at any one part of the game in the game's own light.
//   dev/viewer.html?scene=<file in dev/scenes>&world=1000&sun=0.35&az=40&cam=12,4,30,2&fog=1&cloud=0.3&lines=400&info=1
//     world  the number of the world whose air, light and colours are used (try 1000 ember/spark, 30030 mixed, 9 ...)
//     sun    sine of the sun's height (1 noon, 0 horizon, -0.3 night)      az  its bearing, degrees
//     cam    distance, height, bearing in degrees, height looked at        fov
//     fog / cloud / storm   weather multipliers                            ground=0 hides the ground
// A scene module: export async function make(ctx) {...}. ctx: { THREE, stage, scene, pipe, world, rng, params,
//   add(obj, [x,y,z]) in meters above the ground point, onFrame((dt, t) => {}), look({dist, height, bearing, target}), info(text) }
// Drag to turn, wheel to move closer. window.READY turns true after a few frames.
import * as THREE from '../src/three.js';
import * as Num from '../src/core/numbers.js';
import { Pipeline } from '../src/gfx/pipeline.js';
import { airOf, light } from '../src/gfx/air.js';
import { Stage } from '../src/core/stage.js';
import { makeWorld } from '../src/universe/world.js';
import { Mesher } from '../src/gfx/kit.js';
import { lit, U } from '../src/gfx/materials.js';
import { Rng } from '../src/core/hash.js';
import { mix } from '../src/core/color.js';

const P = new URLSearchParams(location.search), num = (k, d) => (P.has(k) ? Number(P.get(k)) : d);
Num.build();
const n = num('world', 1000), world = makeWorld(n, Num.sunOf(n)), air = P.get('air') === '0' ? null : airOf(world);
const pipe = new Pipeline(document.getElementById('c'), { lines: num('lines', 400) }), stage = new Stage(), R = world.radius;
const cam = { dist: 12, height: 4, bearing: 30, target: 1.5 };
if (P.has('cam')) { const v = P.get('cam').split(',').map(Number); [cam.dist, cam.height, cam.bearing, cam.target] = [v[0], v[1] ?? 4, v[2] ?? 30, v[3] ?? 1.5]; }
if (P.has('fov')) { pipe.camera.fov = num('fov', 62); pipe.camera.updateProjectionMatrix(); }
const base = (x, y, z) => { const l = Math.hypot(x, R, z); return [x / l * (R + y), R / l * (R + y), z / l * (R + y)]; };
stage.center = [0, 0, 0];
const frames = [], ctx = {
  THREE, stage, scene: stage.scene, pipe, world, air, params: P, rng: new Rng(num('seed', 1)), cam,
  add: (o, p = [0, 0, 0]) => stage.add(o, base(...p)), at: base, onFrame: (f) => frames.push(f),
  look: (o) => { if (!P.has('cam')) Object.assign(cam, o); }, info: (t) => { document.getElementById('t').textContent = t; },
  weather: { cloud: num('cloud', 0.3), fog: num('fog', 1), storm: num('storm', 0) }, sun: { h: num('sun', 0.35), az: num('az', 40) }, exposure: null,
};
window.ctx = ctx;
if (P.get('ground') !== '0') {
  const b = new Mesher(), S = 48, ext = 900, rows = [];
  for (let j = 0; j <= S; j++) { const row = []; for (let i = 0; i <= S; i++) { const f = (q) => Math.sign(q) * Math.pow(Math.abs(q), 2.2) * ext, x = f(i / S * 2 - 1), z = f(j / S * 2 - 1), q = base(x, 0, z); row.push([q[0], q[1] - R, q[2]]); } rows.push(row); }
  b.grid(rows, { flip: true, color: (u, v, p) => mix(world.pal.g0, world.pal.g1, 0.5 + 0.5 * Math.sin(p[0] * 0.7 + Math.sin(p[2] * 0.9) * 2) * Math.sin(p[2] * 0.37)) });
  stage.add(new THREE.Mesh(b.build({ crease: 80 }), lit()), [0, R, 0]);
}
const mod = await import(`./scenes/${P.get('scene') || 'kit'}.js`);
await mod.make(ctx);
let last = performance.now(), t = num('t', 0), count = 0, drag = null;
addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => { if (!drag) return; cam.bearing -= (e.clientX - drag[0]) * 0.4; cam.height += (e.clientY - drag[1]) * 0.02 * cam.dist * 0.4; drag = [e.clientX, e.clientY]; });
addEventListener('wheel', (e) => { cam.dist *= Math.exp(e.deltaY * 0.001); }); addEventListener('resize', () => pipe.resize());
function frame() {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; U.uTime.value = t;
  const a = cam.bearing * Math.PI / 180; stage.eye = base(Math.sin(a) * cam.dist + (cam.off || 0), cam.height, Math.cos(a) * cam.dist); stage.place();
  const tg = base(cam.off || 0, cam.target, 0), c = pipe.camera; c.up.set(0, 1, 0); c.lookAt(tg[0] - stage.eye[0], tg[1] - stage.eye[1], tg[2] - stage.eye[2]);
  const sa = ctx.sun.az * Math.PI / 180, ch = Math.sqrt(Math.max(0, 1 - ctx.sun.h ** 2)), up = [0, 1, 0];
  const L = light(air, { alt: cam.height, up, sun: [Math.sin(sa) * ch, ctx.sun.h, Math.cos(sa) * ch], sunColor: [1, 0.95, 0.9], weather: ctx.weather, aurora: world.air.aurora });
  if (P.get('sea') !== '1') { const { A } = window.__A; A.uSea.value.x = 0; }
  U.uWind.value.set(0.8, 0, 0.6, num('wind', world.air.wind)); pipe.look.uExp.value = ctx.exposure ?? L.exposure;
  for (const f of frames) f(dt, t);
  pipe.render(stage.scene);
  if (++count === 8) window.READY = true;
  if (P.get('info') === '1' && count % 30 === 0) ctx.info(`${pipe.w}x${pipe.h}  ${pipe.renderer.info.render.calls} calls  ${pipe.renderer.info.render.triangles} tris`);
  requestAnimationFrame(frame);
}
window.__A = await import('../src/gfx/composite.js');
frame();
