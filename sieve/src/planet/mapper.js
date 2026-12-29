// A map of some ground as seen from straight above, for the window `map` (ui/map.js). Runs in a worker of its own (this same file).
//   drawMap(world, { c, n: which way is up, span: meters across, size: pixels across }) -> { size, rgb: Uint8 x4, a = 0 where the world ends }
// Distances from the middle are true, in every direction. Hills are lit from the upper left. Dots of ore lie where rocky() says there is some.
import { Terrain, rocky } from './terrain.js';
import { cross } from '../core/math.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const ORE = [255, 184, 119];
let T = null, of = '';
export function drawMap(world, { c, n, span, size }) {
  const id = `${world.n}.${world.moonOf || 0}`; if (of !== id) { T = new Terrain(world); of = id; } const R = world.radius, p = world.pal, sea = world.land.sea, sk = world.land.skin?.kind, px = span / size, e = cross(n, c), rgb = new Uint8Array(size * size * 4), H = new Float32Array(size * size), K = new Uint8Array(size * size);
  let r = 0, g = 0, b = 0; const put = (q, t) => { r += (q[0] - r) * t; g += (q[1] - g) * t; b += (q[2] - b) * t; }, C = new Float32Array(size * size * 3);
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
    const x = (i + 0.5 - size / 2) * px, y = (size / 2 - j - 0.5) * px, l = Math.hypot(x, y) || 1, a = l / R; if (a > Math.PI / 2) { H[k] = NaN; continue; }
    const s = Math.sin(a) / l, q = Math.cos(a), o = T.sample(c[0] * q + (e[0] * x + n[0] * y) * s, c[1] * q + (e[1] * x + n[1] * y) * s, c[2] * q + (e[2] * x + n[2] * y) * s, px * 1.2), above = sea === null ? 99 : o.alt - sea, wet = sea === null ? 0 : S(1, -5, above);
    H[k] = sea === null ? o.alt : Math.max(o.alt, sea); K[k] = wet > 0.5 ? 0 : (rocky(o, world.kind) || 0) * 255; r = p.g0[0]; g = p.g0[1]; b = p.g0[2];
    put(p.g1, S(0.2, 0.8, o.high * 0.75 + o.patch * 0.45)); put(o.patch > 0.5 ? p.f1 : p.f0, o.veg * 0.4); if (sk) put(p.g2, T.shows(c[0] * q + (e[0] * x + n[0] * y) * s, c[1] * q + (e[1] * x + n[1] * y) * s, c[2] * q + (e[2] * x + n[2] * y) * s)); put(p.rock, S(0.12, 0.6, o.mount) * 0.6); if (sea !== null) { put(p.sand, S(16, 2, above) * 0.6); put(p.water, wet * 0.9); if (wet > 0.5) { const d = 0.75 - 0.4 * S(0, -140, above); r *= d; g *= d; b *= d; } }
    if (world.land.sheet !== undefined) put(p.sky, S(0.3, -0.1, o.alt - world.land.sheet) * 0.7);
    if (world.land.cap) put(p.snow, S(0.45, 0.55, T.cap(c[0] * q + (e[0] * x + n[0] * y) * s, c[1] * q + (e[1] * x + n[1] * y) * s, c[2] * q + (e[2] * x + n[2] * y) * s)) * (1 - wet * 0.5) * 0.85);
    if (world.kind === 'land') put(p.snow, S(world.land.snow - 60, world.land.snow + 90, o.alt - (sea ?? 0) - (o.patch - 0.5) * 180) * (1 - wet) * 0.8); C[k * 3] = r; C[k * 3 + 1] = g; C[k * 3 + 2] = b;
  }
  const steep = 1.1 + 0.7 * Math.log2(Math.max(1, px / 12));
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
    if (Number.isNaN(H[k])) continue; const u = H[Math.max(0, j - 1) * size + Math.max(0, i - 1)], d = H[Math.min(size - 1, j + 1) * size + Math.min(size - 1, i + 1)], sl = Number.isNaN(u) || Number.isNaN(d) ? 0 : (d - u) / (2.8 * px) * steep, lit = 0.78 + Math.max(-0.5, Math.min(0.55, sl)), dot = K[k] / 255 > 0.25 + B[(j & 3) * 4 + (i & 3)] / 16 * 1.6;
    for (let q = 0; q < 3; q++) rgb[k * 4 + q] = dot ? ORE[q] * Math.min(1, 0.55 + lit * 0.4) : Math.min(255, Math.sqrt(Math.min(1, Math.max(0, C[k * 3 + q] * lit * 1.35))) * 250); rgb[k * 4 + 3] = 255;
  }
  return { size, rgb };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (e) => { const { world, job, ...q } = e.data, m = drawMap(world, q); self.postMessage({ job, ...m }, [m.rgb.buffer]); };
