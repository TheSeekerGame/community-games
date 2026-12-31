// How plants stand inside a biome: how old a stand is, its clumps and gaps, stripes in dry land, bare circles and the paths of herds in grass. Pure, the same in every worker.
//   stand(T, law, x, y, z, out) -> out.dens 0..1 how thick, out.grow how large (1: as its kind grows). x y z: meters from the middle of the world
//   law, of a species (spec.niche.law, essence/biota.js): { age: 0..1 how much the age of the stand is to be seen in it, clump: [meters, 0..1 how strong], by: 1 under the large ones, -1 away from them, 0 as they stand,
//     patch: [meters, 0..1 how little of the land], seed, stripe: 0..1 only along the stripes, lead: 0..1 only in hollows, where water runs, gap: meters to the next of the large ones }
//   grassOf(id) -> [how much grass, how much of it is the high kind, how far it goes to the colour of the leaves there]    ringed, trail(T, x, y, z) -> 0..1 how bare a round place or a path of herds is
import { hash2, hash3, unit } from '../core/hash.js';
const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };

// 0 young and thick .. 0.5 grown .. 1 old, with gaps
export const ageAt = (T, x, y, z) => S(-0.42, 0.42, T.M.n(x / 1150 + 9.2, y / 1150, z / 1150 - 5.4));
export function stand(T, L, x, y, z, out) {
  let dens = 1, grow = 1;
  if (L.age) { const a = ageAt(T, x, y, z), g = 0.55 + 0.45 * S(0.05, 0.42, a) + 0.4 * S(0.6, 0.95, a); dens = 1 - 0.62 * S(0.18, 0.85, a); if (a > 0.6) dens *= 1 - 0.9 * S(0.6, 0.9, a) * S(0.05, 0.25, T.M.n(x / 58 + 3.3, y / 58, z / 58)); grow = 1 + (g - 1) * L.age; dens = 1 + (dens - 1) * L.age; }      // where old ones have fallen the light comes in
  if (L.under) dens *= 0.25 + 0.75 * S(0.25, 0.7, ageAt(T, x, y, z));      // nothing grows under a thicket
  if (L.clump) { const n = L.clump[0], c = T.M.n(x / n + 13.7, y / n - 2.2, z / n), k = L.by < 0 ? S(0.12, -0.12, c) : L.by > 0 ? S(-0.12, 0.2, c) : S(-0.2, 0.2, c); dens *= 1 - L.clump[1] * (1 - k); }
  if (L.patch) { const n = L.patch[0], q = L.seed % 9973, p = 0.5 + 0.55 * T.M.n(x / n + q * 0.013, y / n, z / n - q * 0.0071); dens *= S(L.patch[1] - 0.12, L.patch[1] + 0.14, p); }
  if (L.stripe) dens *= 1 - L.stripe + L.stripe * stripe(T, x, y, z);
  out.dens = dens; out.grow = grow; return out;
}
// bushes of dry land stand in rows across the slope of the wind, 34 m apart, with bare ground between, that takes the rain to them
export function stripe(T, x, y, z) { const u = (x * T.gx + y * T.gy + z * T.gz + T.N.n(x / 210, y / 210 + 5, z / 210) * 38 + T.N.n(x / 55, y / 55, z / 55 + 8) * 6) / 34, t = u - Math.floor(u); return S(0.02, 0.16, t) * S(0.5, 0.36, t) * (0.25 + 0.75 * S(-0.3, 0, T.M.n(x / 130 + 4, y / 130, z / 130))); }
// lower than what lies about it by so many meters
export function hollow(T, d, alt, ways = 4) { const k = 52 / T.R; let s = 0; const l = Math.hypot(d[0], d[2]) || 1, e0 = d[2] / l, e2 = -d[0] / l, f0 = d[1] * e2, f1 = d[2] * e0 - d[0] * e2, f2 = -d[1] * e0; for (let i = 0; i < ways; i++) { const c = [1, 0, -1, 0][i] * k, q = [0, 1, 0, -1][i] * k; s += T.sample(d[0] + e0 * c + f0 * q, d[1] + f1 * q, d[2] + e2 * c + f2 * q, 24).alt; } return s / ways - alt; }

// bare round places in high grass, some 5 m wide, in groups, with nothing beside them for a long way. 0..1
export function ringed(T, x, y, z) {
  const M = T.M, g = M.n(x / 620 - 8, y / 620, z / 620 + 3); if (g < 0.22) return 0; const c = T.c, s = 26; T.N.cell(x / s, y / s, z / s, c); const R = 1 / Math.sqrt(x * x + y * y + z * z), up = (c[3] * x + c[4] * y + c[5] * z) * R; if (Math.abs(up) > 0.32) return 0;
  const d = Math.sqrt(Math.max(0, c[0] * c[0] - up * up)) * s, r = 2.1 + 1.6 * c[2]; return S(r + 0.5, r - 0.5, d) * S(0.22, 0.27, g);
}
// Where herds walk: from one of their places to the next, a line a step wide. Their places lie some 250 m apart; each is joined to the one nearest to it.
// What a cube of 420 m needs is worked out once: [x y z of a place, x y z of the next] of all ways that may touch it
const LEN = 420;
function ways(T, X, Y, Z) {
  const key = `${X},${Y},${Z}`, C = T.ways || (T.ways = new Map()); let W = C.get(key); if (W) return W; if (C.size > 300) C.clear(); const R = T.R, s = T.world.land.seed, P = [];
  for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (let k = -2; k < 3; k++) { const h = hash3(hash2(s, X + i), Y + j, Z + k), p = [(X + i + unit(h)) * LEN, (Y + j + unit(hash2(h, 1))) * LEN, (Z + k + unit(hash2(h, 2))) * LEN], l = Math.hypot(...p); if (Math.abs(l - R) > LEN * 0.36) continue; P.push({ p: p.map((v) => v * R / l), near: Math.max(Math.abs(i), Math.abs(j), Math.abs(k)) < 2 }); }
  W = []; for (const a of P) if (a.near) { let m = null, d0 = LEN * LEN; for (const b of P) if (b !== a) { const d = (a.p[0] - b.p[0]) ** 2 + (a.p[1] - b.p[1]) ** 2 + (a.p[2] - b.p[2]) ** 2; if (d < d0) { d0 = d; m = b; } } if (m) W.push([...a.p, ...m.p]); } C.set(key, W); return W;
}
const bent = (T, x, y, z, k, out) => { const M = T.M, w = 26 * k, a = M.n(x / 150, y / 150, z / 150 + 21) * w, b = M.n(x / 150 + 17, y / 150, z / 150) * w; x += a; y += b; z += (a - b) * 0.5; const l = T.R / Math.sqrt(x * x + y * y + z * z); out[0] = x * l; out[1] = y * l; out[2] = z * l; return out; }, B = [0, 0, 0];
const at = (T, q) => ways(T, Math.floor(q[0] / LEN), Math.floor(q[1] / LEN), Math.floor(q[2] / LEN));
export function trail(T, x, y, z, half = 0.75) {
  const q = bent(T, x, y, z, 1, B), W = at(T, q); let best = 1e9;
  for (const s of W) { const ux = s[3] - s[0], uy = s[4] - s[1], uz = s[5] - s[2], vx = q[0] - s[0], vy = q[1] - s[1], vz = q[2] - s[2], t = (vx * ux + vy * uy + vz * uz) / (ux * ux + uy * uy + uz * uz), k = t < 0 ? 0 : t > 1 ? 1 : t, dx = vx - ux * k, dy = vy - uy * k, dz = vz - uz * k, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (k === 0 || k === 1 ? 2.6 : 0); if (d < best) best = d; }
  return S(half + 0.45, half - 0.25, best);
}
// two of their places, joined by a way, the nearest to a point: [x y z, x y z] or null. For the herds themselves (life/herd.js)
export function wayNear(T, x, y, z) { const q = bent(T, x, y, z, 1, B); let best = null, d0 = 1e18; for (const s of at(T, q)) for (const o of [0, 3]) { const d = (s[o] - q[0]) ** 2 + (s[o + 1] - q[1]) ** 2 + (s[o + 2] - q[2]) ** 2; if (d < d0) { d0 = d; const u = bent(T, s[0], s[1], s[2], -1, [0, 0, 0]), v = bent(T, s[3], s[4], s[5], -1, [0, 0, 0]); best = o ? [v, u] : [u, v]; } } return best; }
// grass of each biome: [how much of it there is, how much of that is the high kind, how much it takes the colour of the biome's own leaves]
export const GRASS = { tall: [0.05, 0, 0.5], glades: [0.9, 0, 0.2], grass: [1.5, 1, 0.1], fen: [0.42, 0, 0.6], thorn: [0.1, 0, 0.6], heath: [1.1, 0, 0.8], snow: [0.05, 0, 0.6], moss: [0.6, 0, 0.75], giant: [0.12, 0, 0.5], bloom: [0.45, 0, 0.5], burnt: [0, 0, 0.8], lantern: [0.06, 0, 0.6] }, NONE = [1, 0, 0];
export const grassOf = (id) => GRASS[id] || NONE;
