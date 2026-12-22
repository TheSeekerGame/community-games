// The night sky from any sun. ?scene=sky&p=1000003&view=tip|in|along|out|base|ground&air=0&ground=0
//   p: a number near a sun; look=az,el in the system's frame (degrees), or view=
// window.sky(p, view, fovDeg) changes both from a step file.
import { Stars } from '../../src/space/stars.js';
import { Sky, frameOf } from '../../src/space/sky.js';
import { sunAt, latticeToScene, OUT, wallOf } from '../../src/space/lattice.js';
import { place, isPrime } from '../../src/core/numbers.js';
import { norm, cross, sub, mad } from '../../src/core/math.js';

// the change proposed to gfx/composite.js, made here at run time so that it can be judged
export function patchAir(pipe) {
  const m = pipe.composite; if (/uVeil/.test(m.fragmentShader)) return;
  const was = m.fragmentShader; m.fragmentShader = was.replace('uniform sampler2D tScene;', 'uniform vec2 uVeil; uniform sampler2D tScene;')
    .replace('c = c * exp(-tau) + L;', 'float vk = sky || t > 4e4 ? mix(1.0, uVeil.x, smoothstep(0.0, 0.35, mu)) : 1.0; c = c * exp(-tau * vk) + L * mix(1.0, vk, uVeil.y);'); m.needsUpdate = true;
  if (!m.fragmentShader.includes('vk = sky')) console.warn('patchAir: composite.js has changed, the veil was not put in');
}
export async function make(ctx) {
  const { stage, pipe, params: P, onFrame, THREE } = ctx, t0 = performance.now();
  const stars = new Stars(pipe.renderer), sky = new Sky(pipe.renderer, stars, { size: Number(P.get('size') || 768) }); stage.add(sky.root); window.stars = stars; window.skyo = sky;
  console.log(`stars: cpu ${stars.buildMs.toFixed(0)} ms, gpu calls ${stars.gpuMs.toFixed(0)} ms, total ${(performance.now() - t0).toFixed(0)}, squares ${stars.chunks.length}`);
  const s = { p: 0, look: null, fov: 62, frame: null, ground: P.get('ground') !== '0' };
  window.sky = (p, view = 'in', fov = 62) => {
    while (!isPrime(p)) p++; if (p !== s.p) { s.p = p; sky.bakeNow(sunAt(p)); }
    const q = place(p), here = sunAt(p), o = OUT[wallOf(q[0], q[1])], tip = norm(sub([4, -2, 0], here)), side = norm(cross(o, [0, 0, 1])), dir = Array.isArray(view) ? null : { in: norm(sub([0, 0, q[2]], here)), tip, along: side, out: o, base: norm(mad([0, 0, 1], o, -0.35)), edge: norm(mad(tip, o, -0.55)), opp: norm(sub([-q[0] * .5, -q[1] * .5, q[2] * .55], here)) }[view];
    s.look = dir ? latticeToScene(dir) : (() => { const [a, e] = view.map((v) => v * Math.PI / 180); return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; })(); s.fov = fov; return `${p} at ${q.map((v) => v.toFixed(0))} drawn ${stars.chunks.length}`;
  };
  if (P.get('veil') !== '0') patchAir(pipe);
  const v = P.get('view') || 'in'; window.sky(Number(P.get('p') || 1000003), P.has('look') ? P.get('look').split(',').map(Number) : v, Number(P.get('fov') || 62));
  // tilt the world so that the wanted part of the sky stands over the ground
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), M = new THREE.Matrix4(), F = new THREE.Matrix3(); window.roll = 0;
  onFrame(() => {
    const c = pipe.camera; if (c.fov !== s.fov) { c.fov = s.fov; c.updateProjectionMatrix(); }
    const space = !ctx.air, night = ctx.sun.h < -0.1 ? 1 : ctx.sun.h > 0.1 ? 0 : 0.5 - ctx.sun.h * 5;
    if (space) { c.up.set(0, Math.abs(s.look[1]) > 0.93 ? 0 : 1, Math.abs(s.look[1]) > 0.93 ? 1 : 0); c.lookAt(s.look[0], s.look[1], s.look[2]); sky.update({ space: true }); window.__A.A.uSunDisc.value.set(0, 0, 0); }
    else {     // on the ground: the camera is the viewer's; the sky is turned so that `look` is where the camera points, with `sup` up
      if (!window.sup) window.sup = [0, 1, 0]; if (window.free) { const [az, el] = window.free.map((v) => v * Math.PI / 180); c.lookAt(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); c.updateMatrixWorld(); } const f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), a = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), f, up), b = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(...s.look), new THREE.Vector3(...window.sup));
      F.setFromMatrix4(M.copy(a).multiply(b.invert())); sky.update({ frame: F, night });
    }
  });
}
