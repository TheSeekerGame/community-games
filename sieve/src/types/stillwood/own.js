// The ground of Stillwood: soft low hills, and one number for the forest on them. Pure, no THREE.
//   T.mark   how much of the forest is gone. 0 .. 0.17 young and thick, .. 0.35 grown, .. 0.5 old with gaps, .. 0.75 fallen, .. 1 stumps and ash. lives.js says who stands where by it, skin.js lays the ash
//   T.turn   which way what has fallen lies here: away from the one place the blow came down over. Follow the trunks backward and one comes to it
//   T.mine   { x y z: that place, tree: whether a tree still stands whole on it }
// Right under the blow it pressed instead of pushed: there is bare ash, and in the middle of it, on most of these planets, the tree. Then all lies flat, in rays, and from 5 km on it stood or fell as it could.
import { biomeAt } from '../../planet/biomes.js';
import { Rng } from '../../core/hash.js';
const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
export const NEAR = 5200, BARE = 320;                          // meters from the place to where the regions take over, and the bare ash about it
export function ready(T) {
  // the place: high, gentle, not in the mountains
  const r = new Rng(T.world.land.seed, 'blow'), own = T.own, R = T.R, d = [0, 0, 0]; let best = -1e9, at = [0, 0, 1]; T.own = null;
  for (let i = 0; i < 60; i++) {
    const y = r.range(-0.8, 0.8), a = r.next() * 6.2831853, l = Math.sqrt(1 - y * y), p = [Math.cos(a) * l, y, Math.sin(a) * l], o = T.sample(p[0], p[1], p[2], 60), h = o.alt, m = o.mount; let step = 0;
    for (let k = 0; k < 6; k++) { const q = k * 1.0472; d[0] = p[0] + Math.cos(q) * 260 / R; d[1] = p[1] + Math.sin(q * 1.7) * 260 / R; d[2] = p[2] + Math.sin(q) * 260 / R; const n = Math.hypot(d[0], d[1], d[2]); step = Math.max(step, Math.abs(T.sample(d[0] / n, d[1] / n, d[2] / n, 60).alt - h)); }
    const v = h * 0.02 - step * 0.6 - m * 60; if (v > best) { best = v; at = p; }
  }
  T.own = own; return { x: at[0], y: at[1], z: at[2], tree: !!T.land.own.tree, out: { bio: '', bio2: null, edge: 0, gap: 0, here: '', kind: 0, place: 0 }, sub: { bio: '', bio2: null, edge: 0, gap: 0, here: '', kind: 0, place: 0 }, lift: 26 * (T.land.own.hills ?? 1) };
}
const lies = (id, n) => (id === 'standing' ? 0.045 + 0.44 * n : id === 'fallen' ? 0.56 + 0.17 * n : 0.86 + 0.14 * n);
export function own(T, h, x, y, z, cut) {
  const M = T.mine, N = T.N, R = T.R, out = T.bios?.none ? M.sub : M.out, cx = x / R - M.x, cy = y / R - M.y, cz = z / R - M.z, far = R * Math.sqrt(cx * cx + cy * cy + cz * cz), k = cut || 0;
  // hills one can see over from the top: long ones, and shorter ones on them
  if (k < 900) h += M.lift * N.n(x / 640, y / 640, z / 640) * (1 - S(300, 900, k)); if (k < 260) h += 7 * N.n(x / 170 + 9.3, y / 170, z / 170) * (1 - S(90, 260, k));
  biomeAt(T, x, y, z, out); const age = S(-0.42, 0.42, N.n(x / 610 - 31, y / 610, z / 610)); let m = lies(out.bio, age); if (out.bio2) m += (lies(out.bio2, age) - m) * out.edge * 0.5;
  if (far < NEAR * 1.5) {      // rays: the ground gave cover here and none there
    const q = far > 1 ? R / far * 3.4 : 0, ray = N.n(cx * q + 5, cy * q, cz * q), e = far * (1 + 0.45 * ray), near = 1 - S(NEAR * 0.55, NEAR * 0.95, e), bare = 1 - S(BARE * 0.8, BARE * 2.6, e); m += (0.62 + 0.1 * ray - m) * near; m += (0.97 - m) * bare;
    const lie = 1 - S(20, 150, far); if (lie > 0) T.flat = lie;
  }
  if (k < 40) m += 0.07 * N.n(x / 34, y / 34 + 3, z / 34) * (1 - k / 40);
  T.mark = m < 0.001 ? 0.001 : m > 1 ? 1 : m;
  if (k < 12) {      // turned as scatter and shader turn things: about the up of this place, from the east of it
    const ux = x / R, uy = y / R, uz = z / R, a = Math.abs(uy) < 0.95, l = 1 / Math.sqrt(a ? ux * ux + uz * uz : uy * uy + uz * uz), ex = a ? uz * l : 0, ey = a ? 0 : -uz * l, ez = a ? -ux * l : uy * l;
    T.turn = Math.atan2(cx * (uy * ez - uz * ey) + cy * (uz * ex - ux * ez) + cz * (ux * ey - uy * ex), cx * ex + cy * ey + cz * ez);
  }
  return h;
}
