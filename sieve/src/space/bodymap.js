// What a world looks like from far away: its real ground (planet/terrain.js), sampled on a
// small map of longitude and latitude. Runs in a worker of its own (this same file).
//   a: colour (square root), and light in dark ground, or water;  b: slope east, slope north, cloud room, gloss
import { Terrain } from '../planet/terrain.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
export function makeMap(world, w, h) {
  const T = new Terrain(world), p = world.pal, a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4), H = new Float32Array(w * h), cut = Math.PI * 2 * world.radius / w * 1.2, sea = world.land.sea, dark = world.kind === 'dark', sk = world.land.skin?.kind;
  let r = 0, g = 0, l = 0; const put = (c, t) => { r += (c[0] - r) * t; g += (c[1] - g) * t; l += (c[2] - l) * t; };
  for (let j = 0, k = 0; j < h; j++) {
    const la = ((j + 0.5) / h - 0.5) * Math.PI, cy = Math.cos(la), y = Math.sin(la);
    for (let i = 0; i < w; i++, k++) {
      const lo = ((i + 0.5) / w - 0.5) * Math.PI * 2, o = T.sample(Math.cos(lo) * cy, y, Math.sin(lo) * cy, dark ? 390 : cut), above = sea === null ? 99 : o.alt - sea; H[k] = sea === null ? o.alt : Math.max(o.alt, sea);
      r = p.g0[0]; g = p.g0[1]; l = p.g0[2]; put(p.g1, S(0.2, 0.8, o.high * 0.75 + o.patch * 0.45)); put(p.bark, S(0.55, 0.95, o.moist) * 0.28); put(o.patch > 0.5 ? p.f1 : p.f0, o.veg * (0.22 + 0.34 * S(0.3, 0.7, o.moist)));
      if (sk) put(p.g2, T.shows(Math.cos(lo) * cy, y, Math.sin(lo) * cy)); put(p.rock, S(0.25, 0.8, o.mount) * 0.5); let wet = 0;
      if (sea !== null) { put(p.sand, S(26, 2, above) * 0.6); wet = S(6, -10, above); if (wet > 0) { put(p.water, wet * (0.55 + 0.4 * S(0, -110, above))); } }
      if (world.land.sheet !== undefined) { wet = S(1.2, 0, o.alt - world.land.sheet) * 0.8; put(p.water, wet * 0.35); }
      const snow = world.land.snow - (o.patch - 0.5) * 180; if (world.kind === 'land') put(p.snow, S(snow - 60, snow + 90, o.alt - (sea ?? 0)) * (1 - wet));
      if (world.land.cap) put(p.snow, S(0.44, 0.56, T.cap(Math.cos(lo) * cy, y, Math.sin(lo) * cy)) * (1 - wet * 0.38));
      const e = k * 4; a[e] = Math.sqrt(Math.min(1, r)) * 255; a[e + 1] = Math.sqrt(Math.min(1, g)) * 255; a[e + 2] = Math.sqrt(Math.min(1, l)) * 255; a[e + 3] = (dark ? o.vein : wet) * 255; b[e + 2] = o.moist * 255; b[e + 3] = wet * 255;
    }
  }
  const dx = Math.PI * 2 * world.radius / w;                                            // slopes, stretched so they still show from orbit
  for (let j = 0, k = 0; j < h; j++) { const cy = Math.max(0.08, Math.cos(((j + 0.5) / h - 0.5) * Math.PI)); for (let i = 0; i < w; i++, k++) { const e = H[j * w + (i + 1) % w] - H[j * w + (i + w - 1) % w], n = H[Math.min(h - 1, j + 1) * w + i] - H[Math.max(0, j - 1) * w + i], c = (v) => Math.max(0, Math.min(255, 127.5 + v / (2 * dx) * 420)); b[k * 4] = c(e / cy); b[k * 4 + 1] = c(n);
    // hollows dark, ridges pale: canyons, rims and lone mountains show as lines
    const s = Math.max(1, Math.round(w / 512)), q = H[j * w + i] - (H[j * w + (i + s) % w] + H[j * w + (i + w - s) % w] + H[Math.min(h - 1, j + s) * w + i] + H[Math.max(0, j - s) * w + i]) / 4, m = 1 + Math.max(-0.26, Math.min(0.18, q / 260)); for (let t = 0; t < 3; t++) a[k * 4 + t] = Math.min(255, a[k * 4 + t] * m); } }
  return { w, h, a, b };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (e) => {
  const { world, w, job } = e.data; for (const [q, last] of [[w >> 2, false], [w, true]]) { const m = makeMap(world, q, q >> 1); self.postMessage({ job, last, ...m }, [m.a.buffer, m.b.buffer]); }      // a rough one at once, then the real one
};
