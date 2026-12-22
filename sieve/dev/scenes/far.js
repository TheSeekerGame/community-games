// The suns from any place, looking any way, with nothing else in the picture. ?scene=far&air=0&ground=0&lines=720
//   window.far([x, y, z], [dx, dy, dz], [ux, uy, uz], fov)   lattice axes: x, y across, z down from the tip
//   window.only('points' | 'glow' | null)   one of the ways of drawing by itself;  window.mean(x0, y0, x1, y1) the light in a part of the picture, 0..1 from the top left
import { Stars } from '../../src/space/stars.js';
import { L2S } from '../../src/space/lattice.js';
export async function make(ctx) {
  const { pipe, onFrame, THREE, params: P } = ctx, stars = window.stars = new Stars(pipe.renderer), f = window.field = stars.field({ near: Number(P.get('near') || 90), maxNear: 6144 }), scene = new THREE.Scene(), s = { p: [508, 30, 1000], d: [0.4, 0.1, 1], u: [-1, 0, 0], fov: 62 }; scene.add(f.root); f.frame.copy(L2S).transpose(); f.power = Number(P.get('power') || 2.2);
  window.far = (p, d, u = [0, 0, -1], fov = 62) => { Object.assign(s, { p, d, u, fov }); f.near.at[0] = 1e9; }; window.only = (k) => { f.points.visible = k !== 'glow'; f.glow.visible = k !== 'points'; f.near.mesh.visible = !k; f.points.onBeforeRender = k === 'points' ? (r, q, c) => f.aim(c) : () => {}; };
  const cam = pipe.camera, x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), M = new THREE.Matrix4(), draw = pipe.render.bind(pipe); pipe.render = () => {};
  window.mean = (x0 = 0, y0 = 0, x1 = 1, y1 = 1) => { const w = pipe.w, h = pipe.h, b = new Uint16Array(w * h * 4), H = THREE.DataUtils.fromHalfFloat; pipe.renderer.readRenderTargetPixels(pipe.rtB, 0, 0, w, h, b); const o = [0, 0, 0]; let n = 0; for (let j = Math.floor((1 - y1) * h); j < (1 - y0) * h; j++) for (let i = Math.floor(x0 * w); i < x1 * w; i++) { const k = (j * w + i) * 4; n++; for (let c = 0; c < 3; c++) o[c] += H(b[k + c]); } return o.map((v) => +(v / n).toFixed(5)); };
  onFrame(() => { z.set(...s.d).normalize().negate(); x.crossVectors(y.set(...s.u), z).normalize(); y.crossVectors(z, x); cam.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)); if (cam.fov !== s.fov) { cam.fov = s.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); const { A } = window.__A; A.uSunDisc.value.set(0, 0, 0); A.uStarPow.value = 0; A.uAurora.value = 0; window.onfar?.(s, f);
    f.pos[0] = s.p[0]; f.pos[1] = s.p[1]; f.pos[2] = s.p[2]; f.update(); const L = pipe.look; L.uExp.value = window.ex || 1; if (pipe.h > 480) { L.uLevels.value = 255; L.uDither.value = 0.5; L.uGrain.value = 0.004; L.uLift.value.set(0.004, 0.005, 0.014); L.uBloom.value = 0.12; } draw(scene); });
}
