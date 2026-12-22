// A tileable 64^3 noise, two independent fields: r smooth billows, g finer. One texture
// for fog, clouds, water, ground grain. Built once, ~40 ms.
import * as THREE from '../three.js';
export function noiseTexture(size = 64) {
  const out = new Uint8Array(size * size * size * 2);
  const field = (octaves, ch) => {
    const acc = new Float32Array(size * size * size); let lo = 9, hi = -9;
    for (const [cells, amp, seed] of octaves) {
      const L = new Float32Array(cells ** 3); let s = (seed * 2654435761) >>> 0;
      for (let i = 0; i < L.length; i++) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; L[i] = s / 4294967296; }
      const I = new Int32Array(size), J = new Int32Array(size), F = new Float32Array(size), step = size / cells;
      for (let i = 0; i < size; i++) { const f = i / step, k = Math.floor(f), t = f - k; I[i] = k % cells; J[i] = (k + 1) % cells; F[i] = t * t * t * (t * (t * 6 - 15) + 10); }
      for (let z = 0, o = 0; z < size; z++) for (let y = 0; y < size; y++) {
        const a = (I[z] * cells + I[y]) * cells, b = (I[z] * cells + J[y]) * cells, c = (J[z] * cells + I[y]) * cells, d = (J[z] * cells + J[y]) * cells, fy = F[y], fz = F[z];
        for (let x = 0; x < size; x++, o++) {
          const i = I[x], j = J[x], t = F[x], p = L[a + i] + (L[a + j] - L[a + i]) * t, q = L[b + i] + (L[b + j] - L[b + i]) * t, r = L[c + i] + (L[c + j] - L[c + i]) * t, u = L[d + i] + (L[d + j] - L[d + i]) * t, e = p + (q - p) * fy;
          acc[o] += (e + (r + (u - r) * fy - e) * fz) * amp;
        }
      }
    }
    for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < acc.length; i++) out[i * 2 + ch] = Math.round((acc[i] - lo) / (hi - lo) * 255);
  };
  field([[4, 0.5, 11], [8, 0.3, 29], [16, 0.2, 47]], 0);
  field([[8, 0.45, 71], [16, 0.33, 93], [32, 0.22, 131]], 1);
  const t = new THREE.Data3DTexture(out, size, size, size);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
