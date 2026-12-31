// The ground of Blackwell: sand on the way from one end of the world to the other. How much of it there is decides the shape, as it does on Earth:
//   much      long crests across the wind, a gentle back to it and a steep lee      (dune sea)
//   some      a crescent for each 500 m, its horns downwind, and between them the black pool it shelters      (pool basins)
//   little    lone crescents on bare gravel      (gravel)      none: gravel, and the bed of a river that is gone (river.js)
//   where the wind comes from all sides, at the two ends of the axis: one star of sand
// T.mark says what lies on top (skin.js, lives.js): 0 sand   0.2 pale clay of the river   0.5 gravel   0.8 and more: black round a pool
// The wind blows along the axis, so a crest is a circle of latitude, and along and across it are plain north and east. That is why the crescents lie in rows of latitude
import { biomeAt } from '../../planet/biomes.js';
import { hash3 } from '../../core/hash.js';
import { riverOf, near } from './river.js';
const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }, byte = (h, i) => ((h >>> i) & 255) / 255, TAU = 6.283185307179586;
export const LEE = 0.62;                                       // how steep dry sand lies
// rows of cells, all about as wide as they are high, on the whole globe
const rows = (R, size) => { const n = Math.round(Math.PI * R / size), M = new Uint16Array(n); for (let j = 0; j < n; j++) M[j] = Math.max(3, Math.round(TAU * R * Math.cos((j + 0.5) / n * Math.PI - Math.PI / 2) / size)); return { n, M, high: Math.PI * R / n }; };
export function ready(T) { const o = T.land.own; return { q: { bio: null }, river: null, wells: rows(T.R, o.pool), small: rows(T.R, o.lone), seed: T.land.seed >>> 0, A: 0, g: 0, up: 0, mark: 0, floor: 2, pool: 0, wet: 0 }; }

// One cell of crescents. The point lies a m downwind and b m across from its middle. H: how high, W: half of its width, at: where its crest is. Returns the height there
function crescent(a, b, H, W, at, skew) { b *= 1 + (b > 0 ? skew : -skew); const t = 1 - b * b / (W * W); if (t <= 0) return 0; const top = H * t * Math.sqrt(t), d = a - at - 1.15 * b * b / W; if (d > 0) { const h = top - LEE * d; return h > 0 ? h : 0; } const k = 1 + d / (H * 3.9); return k <= 0 ? 0 : top * k * k * (3 - 2 * k); }
// the four cells that can reach a point. wells: each has a pool, m.pool comes back as the height of the basin over the level of the pools, 1e3 far off
function cells(m, G, y, lon, wide, sign, bend, wells) {
  const v = y / G.high, j0 = Math.floor(v), j1 = v - j0 < 0.5 ? j0 - 1 : j0 + 1; let most = 0; m.pool = 1e3; m.wet = 1e3;
  for (let r = 0; r < 2; r++) {
    const j = r ? j1 : j0; if (j < 0 || j >= G.n) continue; const M = G.M[j], u = lon * M, i0 = Math.floor(u), i1 = u - i0 < 0.5 ? i0 - 1 : i0 + 1, w = wide / M;
    for (let c = 0; c < 2; c++) {
      const i = c ? i1 : i0, h = hash3(m.seed, j, (i + M) % M) ^ (wells ? 0 : 0x2f6e2b1), g = Math.imul(h, 0x9e3779b1) >>> 0; if (!wells && byte(g, 0) > 0.68) continue;
      const a = (v - j - 0.25 - 0.5 * byte(h, 0)) * G.high * sign + bend, b = (u - i - 0.25 - 0.5 * byte(h, 8)) * w * sign, skew = 0.3 * byte(h, 16) - 0.15; let H, W, at;
      if (wells) {
        const Rp = 34 + 26 * byte(g, 8), e = Math.sqrt(a * a * 1.25 + b * b * 0.68) - Rp; H = 30 + 24 * byte(g, 16); W = Math.max(Rp * 2.1, H * (2.9 + 0.7 * byte(h, 24))); at = 12 - Rp * 0.9 - H / LEE; if (e < m.wet) { m.wet = e; const p = e * 0.1; m.pool = p < -0.4 ? -0.4 : p; }
      } else { H = 7 + 15 * byte(g, 8) * byte(g, 16); W = 10 + H * 4.2; at = 0; }
      const q = crescent(a, b, H, W, at, skew); if (q > most) most = q;
    }
  }
  return most;
}
// what a region makes of the ground: k 0..1 how much of it is there. Changes m.A (how high the long crests are), m.g (the ground under the sand), m.up (sand on it), m.mark, m.floor
function lay(T, m, bio, k, x, y, z, cut, lon, wide, Y, bend, sharp) {
  const firm = bio === 'gravel' || bio === 'river', wells = bio === 'pools', sheet = T.land.sheet; m.A += ((wells ? 0.42 : firm ? 0 : 1) - m.A) * k; m.mark += ((firm ? 0.5 : 0) - m.mark) * sharp; m.up *= 1 - k; m.floor += (2 - m.floor) * k; if (k <= 0 || !(wells || bio === 'gravel')) return;
  if (cut >= 220) { if (wells) m.mark += 0.6 * k; return; }      // from high up a darker country, for no mesh is fine enough for the pools
  const f = 1 - S(60, 220, cut), wob = cut < 60 ? T.N.n(x / 47, y / 47, z / 47 + 5) * 4 : 0; m.up += cells(m, wells ? m.wells : m.small, Y + Math.PI / 2 * T.R, lon, wide, T.land.own.sign, wob + bend * 9, wells) * k * f;
  if (wells) { const w = m.wet; k *= f; m.g += (sheet + (m.pool > 4 ? 4 : m.pool) - m.g) * k; m.A *= S(30, 170, w) * k + 1 - k; if (w < 40) m.floor = 2 - 2.4 * k * S(40, 0, w); m.mark = Math.max(m.mark, (0.64 * S(12.5, 10, w + wob * 0.7) + 0.26 * S(3, -1, w)) * k * S(3.6, 1.2, m.up)) + 0.6 * (1 - f); }
}
export function own(T, h, x, y, z, cut) {
  const m = T.mine, L = T.land, o = L.own, R = T.R, N = T.N, M = T.M, q = m.q, sheet = L.sheet, sign = o.sign, mount = T.o.mount, rock = S(0.05, 0.3, mount), bare = 1 - rock; biomeAt(T, x, y, z, q); const real = !T.bios.none;
  if (real && !m.river) m.river = riverOf(T, T.bios);
  // what lies under the sand: a soft plain, and here and there a range that stands out of it
  const p = (h + 60) * 0.11, low = sheet + 13 + 0.5 * (p + Math.sqrt(p * p + 40)), e = h - sheet; m.g = rock > 0 ? low + (sheet + 6 + 0.5 * (e + Math.sqrt(e * e + 900)) - low) * rock : low;
  // a region comes to itself within 150 m of its border, and on the border there is a little sand, whatever lies on both sides. A pocket grows out of the region it lies in
  const Y = Math.asin(y / R) * R, far = Math.PI / 2 * R - Math.abs(Y), wide = TAU * Math.sqrt(x * x + z * z), lon = Math.atan2(x, z) / TAU + 0.5, bend = cut < 200 ? N.n(x / 330, y / 330 + 9, z / 330) : 0, host = q.host, firm = host === 'gravel' || host === 'river', also = q.bio2 === 'gravel' || q.bio2 === 'river';
  m.A = 0.2; m.mark = 0; m.up = 0; m.floor = 2; lay(T, m, host, S(0, 150, q.wide) * bare, x, y, z, cut, lon, wide, Y, bend, firm && also ? 1 : S(0, 20, q.wide)); if (q.kind && q.bio !== host) lay(T, m, q.bio, S(0, 110, q.gap) * bare, x, y, z, cut, lon, wide, Y, bend, S(0, 20, q.gap));
  let A = m.A * (1 - 0.85 * rock), g = m.g, up = m.up, mark = rock > 0 ? Math.max(m.mark, 0.5 * S(0.25, 0.8, rock)) : m.mark; if (far < 3200) A *= S(900, 3200, far);
  // the river: it goes through whatever has blown over its region
  const Q = m.river; if (real && (host === 'river' || (q.wide < 160 && also))) { near(Q, x, y, z); if (Q.d < 150 && Q.on > 0) {
    const w = Math.max(Q.w, cut * 0.7), k = Q.on * bare, i = k * S(w * 1.2, w * 0.55, Q.d), free = 1 - k * S(w * 1.2 + 75, w * 1.2, Q.d); A *= free; up *= free; g += k * (1.3 * S(w * 2.4, w * 1.3, Q.d) - (4 + Q.w * 0.09) * i) * (1 - S(60, 200, cut)); mark = Math.max(mark, 0.5 * k * S(w * 2, w * 1.35, Q.d)); mark += (0.2 - mark) * S(0.1, 0.75, i); } }
  // the long crests
  if (A > 0.02) {
    const len = o.len, u = (Y * sign + N.n(x / 1050, y / 1050, z / 1050 + 9) * 230 + bend * 62) / len, t = u - Math.floor(u), top = o.deep * A * (0.34 + 0.66 * S(-0.5, 0.25, M.n(x / 1150 + 5, y / 1150, z / 1150))), lee = Math.max(0.1, top / (0.47 * len)), b = t / (1 - lee), wave = t < 1 - lee ? b * b * (1.7 - 0.7 * b) : (1 - t) / lee, f = S(0.35, 0.9, cut / len); let s = top * (wave + (0.45 - wave) * f);
    if (cut < 26 && b < 1) { const v = (Y * sign + N.n(x / 95, y / 95 + 3, z / 95) * 17) / 41, r = v - Math.floor(v); s += (r < 0.72 ? S(0, 0.72, r) : (1 - r) / 0.28) * S(0.08, 0.45, b) * S(1, 0.84, b) * 2.6 * Math.min(1, top / 30); }      // small ones ride on the backs of the large
    if (s > up) up = s;
  }
  if (far < 1000) { const a = Math.atan2(x, z), r = far / 1000, s = 1 - r, arm = 0.5 + 0.5 * Math.cos(a * o.arms + 2.2 * r); up += 210 * s * s * (0.42 + 0.58 * Math.pow(arm, 1.4) + 0.58 * (1 - Math.pow(arm, 1.4)) * S(0.16, 0, r)); }
  const dry = sheet + m.floor; T.mark = up > 1.5 && cut < 200 && mark <= 0.5 ? mark * S(3.5, 1.5, up) : mark; T.flat = (mark > 0.25 && mark < 0.6 ? 0.72 : 1) * bare; T.sand = up > 2 ? bare : (1 - S(0.06, 0.4, mark)) * bare;
  h = g + up; if (cut > 300) h += 45 * S(300, 2500, cut);      /* a coarse mesh cuts the curve of the world short, and would dip under the pools */ return h < dry ? dry : h;
}
