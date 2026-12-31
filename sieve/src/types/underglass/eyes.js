// What was under the ice when it froze: a few very large animals, each one somewhere under a clear plate. Pure, no THREE.
//   eyesOf(world) -> [[x, y, z, size in m, turn 0..1], ..] unit directions, about 2.6 km apart, none on about one planet in three (land.own.eyes)
//   eyeNear(T, d, most) -> the nearest one within `most` meters, where the ice over it is really clear, or null. T: a Terrain of this world
import { Rng } from '../../core/hash.js';
const LISTS = new WeakMap(), APART = 2600;
export function eyesOf(w) {
  let L = LISTS.get(w); if (L) return L; LISTS.set(w, L = []); const P = w.land.own; if (!P?.eyes) return L; const r = new Rng(P.seed, 'eyes'), n = Math.round(4 * Math.PI * w.radius ** 2 / APART ** 2), j = APART * 0.3 / w.radius;
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, l = Math.sqrt(1 - y * y), a = i * 2.399963229728653, d = [Math.cos(a) * l + r.range(-j, j), y + r.range(-j, j), Math.sin(a) * l + r.range(-j, j)], m = Math.hypot(...d); L.push([d[0] / m, d[1] / m, d[2] / m, r.range(38, 62), r.next(), undefined]); } return L;
}
// under clear ice, and all of it: else a little further on, else nowhere
function lies(T, e) {
  if (e[5] !== undefined) return e[5]; const r = new Rng(Math.floor(e[4] * 1e9), 'lies'), R = T.R; e[5] = null;
  for (let i = 0; i < 24 && !e[5]; i++) {
    const s = i ? r.range(60, 700) / R : 0, a = r.range(0, 6.283), A = Math.abs(e[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], E = [A[1] * e[2] - A[2] * e[1], A[2] * e[0] - A[0] * e[2], A[0] * e[1] - A[1] * e[0]], l = Math.hypot(...E), F = E.map((v) => v / l), G = [e[1] * F[2] - e[2] * F[1], e[2] * F[0] - e[0] * F[2], e[0] * F[1] - e[1] * F[0]], at = (b, m, c) => { const q = [0, 1, 2].map((k) => c[k] + (F[k] * Math.cos(b) + G[k] * Math.sin(b)) * m), h = Math.hypot(...q); return q.map((v) => v / h); }, d = at(a, s, e);
    let ok = true; for (let k = 0; k < 9 && ok; k++) { const q = k ? at(k * 0.785, 26 / R, d) : d, h = T.sample(q[0], q[1], q[2]).alt - T.sea; ok = T.mark > 0.84 && h > 1 && h < 3; } if (ok) e[5] = [d[0], d[1], d[2], e[3], e[4]];
  } return e[5];
}
export function eyeNear(T, d, most) {
  const L = eyesOf(T.world), c = Math.cos(Math.min(3, (most + 700) / T.R)); let best = null, c0 = Math.cos(Math.min(3, most / T.R)); for (const e of L) { if (e[0] * d[0] + e[1] * d[1] + e[2] * d[2] < c) continue; const q = lies(T, e); if (!q) continue; const k = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (k > c0) { c0 = k; best = q; } } return best;
}
