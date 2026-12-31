// What a world looks like from far away: its real ground (planet/terrain.js), sampled on a
// small map of longitude and latitude. Runs in a worker of its own (this same file): one for the flight, which answers all it is
// asked, one for the map (surfaces.js), where a newer question ends an older one.
//   makeMap(world, w, h) -> { w, h, a, b };   mapRows(world, w, h): the same, a few rows at a time
//   inkRows(world, w, h): the same for the globe on the map, in the colours of a map (planet/ink.js) and with stronger relief; fewer points near the poles, where they lie close
//   a: colour (square root), and light in dark ground, or water;  b: slope east, slope north, cloud room, gloss
import { Terrain } from '../planet/terrain.js';
import { Ink } from '../planet/ink.js';
import { coatsOf, coatAt } from '../planet/coats.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
export function makeMap(world, w, h) { const g = mapRows(world, w, h); for (;;) { const s = g.next(); if (s.done) return s.value; } }
export function* mapRows(world, w, h) {
  const T = new Terrain(world), p = world.pal, a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4), H = new Float32Array(w * h), cut = Math.PI * 2 * world.radius / w * 1.2, sea = world.land.sea, dark = world.kind === 'dark', sk = world.land.skin?.kind, coats = coatsOf(world), oc = {};
  let r = 0, g = 0, l = 0; const put = (c, t) => { r += (c[0] - r) * t; g += (c[1] - g) * t; l += (c[2] - l) * t; };
  for (let j = 0, k = 0; j < h; j++) {
    if (j && j % 4 === 0) yield; const la = ((j + 0.5) / h - 0.5) * Math.PI, cy = Math.cos(la), y = Math.sin(la);
    for (let i = 0; i < w; i++, k++) {
      const lo = ((i + 0.5) / w - 0.5) * Math.PI * 2, o = T.sample(Math.cos(lo) * cy, y, Math.sin(lo) * cy, dark ? 390 : cut, !!coats), coat = coats && coatAt(world, o, oc), above = sea === null ? 99 : o.alt - sea; H[k] = sea === null ? o.alt : Math.max(o.alt, sea);
      { const q = coat ? coat.low : p.g0; r = q[0]; g = q[1]; l = q[2]; } put(coat ? coat.high : p.g1, S(0.2, 0.8, o.high * 0.75 + o.patch * 0.45)); if (coat?.leaf) put(coat.leaf, o.veg * coat.much * 0.8); else { put(p.bark, S(0.55, 0.95, o.moist) * 0.28); put(o.patch > 0.5 ? p.f1 : p.f0, o.veg * (0.22 + 0.34 * S(0.3, 0.7, o.moist))); }
      if (sk) put(p.g2, T.shows(Math.cos(lo) * cy, y, Math.sin(lo) * cy)); put(p.rock, S(0.25, 0.8, o.mount) * 0.5); let wet = 0;
      if (sea !== null) { put(p.sand, S(26, 2, above) * 0.6); wet = S(6, -10, above); if (wet > 0) { put(p.water, wet * (0.55 + 0.4 * S(0, -110, above))); } }
      if (world.land.sheet !== undefined) { wet = S(1.2, 0, o.alt - world.land.sheet) * 0.8; put(p.water, wet * 0.35); }
      const snow = world.land.snow - (o.patch - 0.5) * 180; if (world.kind === 'land') put(p.snow, S(snow - 60, snow + 90, o.alt - (sea ?? 0)) * (1 - wet));
      if (world.land.cap) put(p.snow, S(0.44, 0.56, T.cap(Math.cos(lo) * cy, y, Math.sin(lo) * cy)) * (1 - wet * 0.38));
      const e = k * 4; a[e] = Math.sqrt(Math.min(1, r)) * 255; a[e + 1] = Math.sqrt(Math.min(1, g)) * 255; a[e + 2] = Math.sqrt(Math.min(1, l)) * 255; a[e + 3] = (dark ? o.vein : wet) * 255; b[e + 2] = o.moist * 255; b[e + 3] = wet * 255;
    }
  }
  const dx = Math.PI * 2 * world.radius / w;                                            // slopes, stretched so they still show from orbit
  for (let j = 0, k = 0; j < h; j++) { if (j && j % 32 === 0) yield; const cy = Math.max(0.08, Math.cos(((j + 0.5) / h - 0.5) * Math.PI)); for (let i = 0; i < w; i++, k++) { const e = H[j * w + (i + 1) % w] - H[j * w + (i + w - 1) % w], n = H[Math.min(h - 1, j + 1) * w + i] - H[Math.max(0, j - 1) * w + i], c = (v) => Math.max(0, Math.min(255, 127.5 + v / (2 * dx) * 420)); b[k * 4] = c(e / cy); b[k * 4 + 1] = c(n);
    // hollows dark, ridges pale: canyons, rims and lone mountains show as lines
    const s = Math.max(1, Math.round(w / 512)), q = H[j * w + i] - (H[j * w + (i + s) % w] + H[j * w + (i + w - s) % w] + H[Math.min(h - 1, j + s) * w + i] + H[Math.max(0, j - s) * w + i]) / 4, m = 1 + Math.max(-0.26, Math.min(0.18, q / 260)); for (let t = 0; t < 3; t++) a[k * 4 + t] = Math.min(255, a[k * 4 + t] * m); } }
  return { w, h, a, b };
}
export function* inkRows(world, w, h) {
  const T = new Terrain(world), I = new Ink(world), a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4), H = new Float32Array(w * h), W = new Float32Array(w * h), dx = Math.PI * 2 * world.radius / w, sea = world.land.sea, dark = world.kind === 'dark', coats = coatsOf(world), oc = {}; let n = 0;
  for (let j = 0; j < h; j++) {
    const la = ((j + 0.5) / h - 0.5) * Math.PI, cy = Math.cos(la), y = Math.sin(la), row = j * w, m = Math.max(8, Math.min(w, Math.ceil(w * Math.min(1, cy * 1.15) / 8) * 8)), L = new Float32Array((m + 1) * 6);
    for (let i = 0; i < m; i++) {
      if (++n % 1200 === 0) yield; const lo = ((i + 0.5) / m - 0.5) * Math.PI * 2, x = Math.cos(lo) * cy, z = Math.sin(lo) * cy, o = T.sample(x, y, z, dark ? Math.min(390, dx * 1.2) : dx * 1.2, !!coats), wet = I.at(o, T, x, y, z, coats && coatAt(world, o, oc)), q = i * 6;
      L[q] = I.r; L[q + 1] = I.g; L[q + 2] = I.b; L[q + 3] = wet; L[q + 4] = sea === null ? o.alt : Math.max(o.alt, sea); L[q + 5] = o.vein;
    }
    for (let q = 0; q < 6; q++) L[m * 6 + q] = L[q];
    for (let i = 0; i < w; i++) { const u = ((i + 0.5) * m / w - 0.5 + m) % m, f = Math.floor(u), t = u - f, q = f * 6, v = (k) => L[q + k] + (L[q + 6 + k] - L[q + k]) * t, k = row + i, e = k * 4; a[e] = Math.sqrt(Math.min(1, v(0))) * 255; a[e + 1] = Math.sqrt(Math.min(1, v(1))) * 255; a[e + 2] = Math.sqrt(Math.min(1, v(2))) * 255; W[k] = v(3); H[k] = v(4); a[e + 3] = (dark ? v(5) : W[k]) * 255; b[e + 3] = W[k] * 255; }
  }
  // slopes, softly bounded, and stretched the more the coarser it is, so that hills keep their shape from any distance. b.z: how open a place lies, hollows below a half
  const steep = 1.5 * Math.pow(Math.max(1, dx / 60), 0.35), c = (v) => 127.5 + 127 * v / (1 + Math.abs(v)), R = Math.max(1, Math.round(w / 340)), tall = 60 + dx * 0.55;
  for (let j = 0, k = 0; j < h; j++) {
    if (j && j % 24 === 0) yield; const cy = Math.max(0.08, Math.cos(((j + 0.5) / h - 0.5) * Math.PI)), up = Math.min(h - 1, j + 1) * w, dn = Math.max(0, j - 1) * w, U = Math.min(h - 1, j + R) * w, D = Math.max(0, j - R) * w, Rx = Math.min(w >> 2, Math.round(R / cy)), row = j * w;
    for (let i = 0; i < w; i++, k++) {
      const e = (H[row + (i + 1) % w] - H[row + (i + w - 1) % w]) / (2 * dx * cy), n = (H[up + i] - H[dn + i]) / (2 * dx), q = H[k] - (H[row + (i + Rx) % w] + H[row + (i + w - Rx) % w] + H[U + i] + H[D + i]) / 4, z = k * 4;
      b[z] = c(e * steep * 2); b[z + 1] = c(n * steep * 2); b[z + 2] = c(q / tall * (1 - W[k]));
    }
  }
  return { w, h, a, b };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let last = 0, go = null; const C = new MessageChannel(), rest = () => new Promise((f) => { go = f; C.port2.postMessage(0); }); C.port1.onmessage = () => go();
  const send = (job, end, m) => self.postMessage({ job, last: end, ...m }, [m.a.buffer, m.b.buffer]);
  self.onmessage = async (e) => {
    const { world, w, job, alone } = e.data; if (!alone) { for (const [q, end] of [[w >> 2, false], [w, true]]) send(job, end, makeMap(world, q, q >> 1)); return; }      // a rough one at once, then the real one
    last = job; if (!world) return; const g = inkRows(world, w, w >> 1); let t = performance.now(); for (;;) { const s = g.next(); if (s.done) return send(job, true, s.value); if (performance.now() - t > 8) { await rest(); if (last !== job) return; t = performance.now(); } }
  };
}
