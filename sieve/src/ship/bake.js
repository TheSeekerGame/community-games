// The light baked into the ship, worked out beside the game: bake() gives the geometry its attributes at once, still dark, and a
// promise for when they are filled in. Without workers (tests) it is done on the spot. The sums are in bake-core.js.
import * as THREE from '../three.js';
import { Cells, work } from './bake-core.js';
export { Cells };

// adds bk0 bk1 bk2 to a cabin geometry (or only darkens ao when lamps is null)
export function bake(geo, cells, lamps, o = {}) {
  const A = geo.attributes, P = A.position.array, N = A.normal.array, M = A.mat.array, n = P.length / 3;
  const done = (B, m) => { if (m) M.set(m); if (B) B.forEach((a, j) => { const k = `bk${j}`; if (geo.attributes[k]) { geo.attributes[k].array.set(a); geo.attributes[k].needsUpdate = true; } else geo.setAttribute(k, new THREE.BufferAttribute(a, 4, true)); }); A.mat.needsUpdate = true; };
  const here = () => done(work(P, N, M, cells, lamps, o)); if (typeof Worker === 'undefined') { here(); return Promise.resolve(); }
  if (lamps) for (let j = 0; j < 3; j++) geo.setAttribute(`bk${j}`, new THREE.BufferAttribute(new Uint16Array(n * 4), 4, true));
  return new Promise((ok) => {
    const w = new Worker(new URL('./bake-worker.js', import.meta.url), { type: 'module' }); let over = false; const end = (f) => { if (over) return; over = true; w.terminate(); f(); ok(); };
    w.onmessage = (e) => end(() => done(e.data.B, e.data.M)); w.onerror = () => end(here); w.postMessage({ P, N, M, cells: { ...cells }, lamps, o });
  });
}
