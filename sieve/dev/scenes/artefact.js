// The artefacts as they hang between the suns. ?scene=artefact&ground=0&air=0&kind=hopf&seed=1&view=3,0.4,0.3 (radii, bearing, height; two more: aside)
// &color=1,0.4,0.2&heat=0&stars=1     window.hang(kind, seed, color, heat), window.view(k, yaw, pitch, x, y), window.wait()
import { Artefacts } from '../../src/space/artefacts.js';
import { Stars } from '../../src/space/stars.js';
// &sheet=3: many views in one picture, so many to a row: await snap(k, yaw, pitch, x, y)
export async function make(ctx) {
  const { pipe, stage, params: P, THREE } = ctx, g = new Artefacts({ stage, renderer: pipe.renderer }), C = [0, 0, 480], pos = [0, 0, 0], v = { k: 3, yaw: 0, pitch: 0.2, x: 0, y: 0 }; ctx.exposure = 0.95; window.arte = g;
  const f = P.get('stars') === '0' ? null : new Stars(pipe.renderer).field({ near: 90 }); if (f) { stage.add(f.root, stage.eye); f.power = 2.2; }
  window.hang = (kind, seed, color = null, heat = 0) => { g.set([{ id: 'a', kind, seed, at: C, r: 30, color, heat }]); }; window.view = (k, yaw = 0, pitch = 0, x = 0, y = 0) => { Object.assign(v, { k, yaw, pitch, x, y }); };
  window.wait = async () => { const t = performance.now(); while (g.list.some((a) => a.state !== 2) && performance.now() - t < 60000) await new Promise((r) => setTimeout(r, 50)); return Math.round(performance.now() - t); };
  if (P.has('view')) window.view(...P.get('view').split(',').map(Number)); window.hang(P.get('kind') || 'hopf', Number(P.get('seed') || 1), P.has('color') ? P.get('color').split(',').map(Number) : null, Number(P.get('heat') || 0));
  let sheet = null, want = null, n = 0; if (P.has('sheet')) { const W = 500, H = 310, V = document.getElementById('v'), S = Number(P.get('sheet')); Object.assign(V.style, { width: `${W}px`, height: `${H}px`, right: 'auto', bottom: 'auto', opacity: 0 }); ctx.pipe.resize(); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.style.cssText = 'position:absolute;left:0;top:0'; document.body.append(c); sheet = c.getContext('2d'); window.snap = async (...a) => { window.view(...a); for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame); await new Promise((ok) => { want = ok; }); };
    ctx.onFrame(() => { if (want) { const f = want; want = null; queueMicrotask(() => { sheet.drawImage(pipe.canvas, (n % S) * (W + 4), Math.floor(n / S) * (H + 4), W, H); n++; f(); }); } }); }
  const z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), m = new THREE.Matrix4();
  ctx.onFrame((dt, t) => {
    const c = Math.cos(v.pitch), d = [Math.cos(v.yaw) * c, Math.sin(v.yaw) * c, Math.sin(v.pitch)]; for (let i = 0; i < 3; i++) pos[i] = C[i] - d[i] * 30 * v.k; z.set(-d[0], d[2], -d[1]); x.set(0, 1, 0).cross(z).normalize(); y.copy(z).cross(x); m.makeBasis(x, y, z); pipe.camera.quaternion.setFromRotationMatrix(m);
    const o = [x.x * v.x + y.x * v.y, x.y * v.x + y.y * v.y, x.z * v.x + y.z * v.y]; pos[0] += o[0] * 30; pos[1] -= o[2] * 30; pos[2] -= -o[1] * -30;
    if (f) { f.pos = pos; f.near.follow(pos, 90); } g.update(dt, t, { on: true, pos });
  });
}
