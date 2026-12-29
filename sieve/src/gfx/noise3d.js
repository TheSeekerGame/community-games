// A tileable 64^3 noise, two independent fields: r smooth billows, g finer. One texture
// for fog, clouds, water, ground grain. Built once, ~40 ms.
import * as THREE from '../three.js';
import { noiseData } from './noise-data.js';
export function noiseTexture(size = 64) {
  const out = noiseData(size), t = new THREE.Data3DTexture(out, size, size, size);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
// Broken into cells, eight along a side, as tileable as the other: r how far from the nearest crack
// (0 on it), g which cell (between two cells it blends: only for soft things), b as r but only in the third of cells with low g, a only in those above 0.74.
// Cut by any slope it gives stones, dried mud, plates. Made when the first ground asks for it, ~30 ms.
let CELLS = null;
export function cellTexture(size = 64, cells = 8) {
  if (CELLS) return CELLS; const C3 = cells ** 3, P = new Float32Array(C3 * 4), out = new Uint8Array(size ** 3 * 4), step = size / cells; let s = 90210; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = 0; i < C3 * 4; i++) P[i] = i % 4 === 3 ? rnd() : 0.1 + 0.8 * rnd();
  for (let z = 0, o = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, o += 4) {
    const X = (x + 0.5) / step, Y = (y + 0.5) / step, Z = (z + 0.5) / step, i0 = Math.floor(X), j0 = Math.floor(Y), k0 = Math.floor(Z); let a = 9, b = 9, id = 0;
    for (let k = k0 - 1; k <= k0 + 1; k++) for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const q = (((k + cells) % cells * cells + (j + cells) % cells) * cells + (i + cells) % cells) * 4, dx = i + P[q] - X, dy = j + P[q + 1] - Y, dz = k + P[q + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < a) { b = a; a = d; id = P[q + 3]; } else if (d < b) b = d; }
    const v = Math.min(255, (Math.sqrt(b) - Math.sqrt(a)) * 255); out[o] = v; out[o + 1] = id * 255; out[o + 2] = id < 0.33 ? v : 0; out[o + 3] = id > 0.74 ? v : 0;
  }
  const t = CELLS = new THREE.Data3DTexture(out, size, size, size); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
