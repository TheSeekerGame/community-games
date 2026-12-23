// What the workers do: ground meshes, the plants that stand on them, and height maps.
import { Terrain, rocky, steepRock } from './terrain.js';
import { dirOf } from './cube.js';
import { hash2, hash4, unit } from '../core/hash.js';

export const GRID = 32;                                        // quads along a chunk
const V = GRID + 1, W = V + 2, SK = 4 * GRID;                  // vertices along a side, with a border, skirt vertices
export const VERTS = V * V + SK;
const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };

let IDX = null;
export function indices() {                                    // shared by every chunk
  if (IDX) return IDX; const a = []; const at = (i, j) => j * V + i;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), s = at(i, j + 1); if ((i + j) & 1) a.push(p, q, s, q, r, s); else a.push(p, q, r, p, r, s); }
  const edge = []; for (let i = 0; i < GRID; i++) edge.push(at(i, 0)); for (let j = 0; j < GRID; j++) edge.push(at(GRID, j)); for (let i = GRID; i > 0; i--) edge.push(at(i, GRID)); for (let j = GRID; j > 0; j--) edge.push(at(0, j));
  for (let k = 0; k < SK; k++) { const n = (k + 1) % SK, e0 = edge[k], e1 = edge[n], s0 = V * V + k, s1 = V * V + n; a.push(e0, s0, e1, e1, s0, s1); }
  return (IDX = { index: new Uint16Array(a), edge });
}

export class Builder {
  constructor(world, eco) {
    this.world = world; this.T = new Terrain(world); this.d = [0, 0, 0]; this.pos = new Float64Array(W * W * 3); this.alt = new Float32Array(W * W); this.info = new Float32Array(W * W * 6); this.eco = eco;
    const p = world.pal; this.pal = [p.g0, p.g1, p.rock, p.sand, p.f0, p.f1, p.snow, p.water, p.bark]; indices();
  }
  chunk(face, level, ix, iy) {
    const n = 2 ** level, T = this.T, R = T.R, size = (Math.PI / 2) * R / n, step = size / GRID, cut = step * 1.7, P = this.pos, AL = this.alt, I = this.info, d = this.d, land = this.world.land;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const u = ((ix + (i - 1) / GRID) / n) * 2 - 1, v = ((iy + (j - 1) / GRID) / n) * 2 - 1; dirOf(face, u, v, d); const o = T.sample(d[0], d[1], d[2], cut), r = R + o.alt, k = j * W + i; P[k * 3] = d[0] * r; P[k * 3 + 1] = d[1] * r; P[k * 3 + 2] = d[2] * r; AL[k] = o.alt; I[k * 6] = o.moist; I[k * 6 + 1] = o.high; I[k * 6 + 2] = o.veg; I[k * 6 + 3] = o.patch; I[k * 6 + 4] = o.vein; I[k * 6 + 5] = o.mount; }
    const mid = (W >> 1) * W + (W >> 1), C = [P[mid * 3], P[mid * 3 + 1], P[mid * 3 + 2]];
    const pos = new Float32Array(VERTS * 4), nor = new Int8Array(VERTS * 4), col = new Uint8Array(VERTS * 4); let lo = 1e9, hi = -1e9, rad = 0;
    const len = (k) => Math.hypot(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]), midLen = (a, b) => Math.hypot(P[a * 3] + P[b * 3], P[a * 3 + 1] + P[b * 3 + 1], P[a * 3 + 2] + P[b * 3 + 2]) / 2;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const q = j * V + i, k = (j + 1) * W + i + 1, a = k - 1, b = k + 1, c = k - W, e = k + W;
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[e * 3] - P[c * 3], vy = P[e * 3 + 1] - P[c * 3 + 1], vz = P[e * 3 + 2] - P[c * 3 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], r = Math.hypot(x, y, z), up = (nx * x + ny * y + nz * z) / r;
      pos[q * 4] = x - C[0]; pos[q * 4 + 1] = y - C[1]; pos[q * 4 + 2] = z - C[2]; const oi = i & 1, oj = j & 1; let m = 0;      // where the coarser mesh would have this point
      if (oi && oj) m = (((i >> 1) + (j >> 1)) & 1 ? midLen(k - W + 1, k + W - 1) : midLen(k - W - 1, k + W + 1)) - r; else if (oi) m = midLen(a, b) - r; else if (oj) m = midLen(c, e) - r;
      pos[q * 4 + 3] = m; nor[q * 4] = nx * 127; nor[q * 4 + 1] = ny * 127; nor[q * 4 + 2] = nz * 127;
      this._color(k, up, col, nor, q); lo = Math.min(lo, AL[k]); hi = Math.max(hi, AL[k]); rad = Math.max(rad, Math.hypot(pos[q * 4], pos[q * 4 + 1], pos[q * 4 + 2]));
    }
    const drop = Math.min(step * 2.5, size * 0.08) + step * step / (8 * R) * 4;
    indices().edge.forEach((q, k) => { const s = V * V + k, x = pos[q * 4] + C[0], y = pos[q * 4 + 1] + C[1], z = pos[q * 4 + 2] + C[2], r = Math.hypot(x, y, z), f = 1 - drop / r; pos[s * 4] = x * f - C[0]; pos[s * 4 + 1] = y * f - C[1]; pos[s * 4 + 2] = z * f - C[2]; pos[s * 4 + 3] = pos[q * 4 + 3]; for (let t = 0; t < 4; t++) { nor[s * 4 + t] = nor[q * 4 + t]; col[s * 4 + t] = col[q * 4 + t]; } });
    return { center: C, radius: rad + drop, lo, hi, size, pos, nor, col };
  }
  _color(k, up, col, nor, q) {
    const I = this.info, p = this.pal, w = this.world, moist = I[k * 6], high = I[k * 6 + 1], veg = I[k * 6 + 2], patch = I[k * 6 + 3], vein = I[k * 6 + 4], sea = this.T.sea, alt = this.alt[k], above = sea === null ? 99 : alt - sea, slope = 1 - up; let r, g, b, gloss = 0.03;
    const mixc = (c, t) => { r += (c[0] - r) * t; g += (c[1] - g) * t; b += (c[2] - b) * t; };
    const t = S(0.2, 0.8, high * 0.75 + patch * 0.45); [r, g, b] = p[0]; mixc(p[1], t); mixc(p[8], S(0.55, 0.95, moist) * 0.28);
    mixc(patch > 0.5 ? p[5] : p[4], veg * (0.22 + 0.34 * S(0.3, 0.7, moist)));                 // a far forest is a colour
    if (sea !== null) { mixc(p[3], S(5, 0.5, above) * 0.85); if (above < 0.4) { const u = S(0.4, -26, above); mixc(p[7], 0.2 + u * 0.55); gloss = 0.35 * (1 - u); } }
    const st = S(0.13, 0.3, slope); mixc(p[2], st); const snow = w.land.snow - (patch - 0.5) * 180, sn = S(snow - 40, snow + 60, alt - (sea ?? 0)) * S(0.42, 0.2, slope); if (w.kind === 'land') mixc(p[6], sn); gloss += sn * 0.12 + (moist > 0.7 ? (moist - 0.7) * 0.25 : 0);
    const sh = 0.9 + 0.2 * patch; r *= sh; g *= sh; b *= sh; if (w.kind === 'dark') gloss = 0.4 * (1 - st); if (w.kind === 'silent') gloss = 0.3;
    col[q * 4] = Math.sqrt(Math.min(1, Math.max(0, r))) * 255; col[q * 4 + 1] = Math.sqrt(Math.min(1, Math.max(0, g))) * 255; col[q * 4 + 2] = Math.sqrt(Math.min(1, Math.max(0, b))) * 255; col[q * 4 + 3] = vein * 255; nor[q * 4 + 3] = Math.min(1, gloss) * 127;
  }
  // plants of one class standing on one node: for each species a Float32Array of 8 per plant: x y z (from the node's centre) scale, yaw tint hash slot
  scatter(face, level, ix, iy, species) {
    const n = 2 ** level, T = this.T, R = T.R, size = (Math.PI / 2) * R / n, ha = size * size / 1e4, d = [0, 0, 0], e = [0, 0, 0], sea = T.sea, C = [0, 0, 0], out = [];
    dirOf(face, (ix + 0.5) / n * 2 - 1, (iy + 0.5) / n * 2 - 1, d); const a0 = T.sample(d[0], d[1], d[2]).alt; for (let i = 0; i < 3; i++) C[i] = d[i] * (R + a0);
    const seed = hash4(this.world.seed, face * 32 + level, ix, iy);
    species.forEach((s) => {
      const h0 = hash2(seed, s.id), N = s.niche; const geo = N.geo && (this.world.kind === 'land' || this.world.kind === 'dark') ? N.geo : null; let want = s.per * ha * (geo ? geo[1] : 1); let count = Math.floor(want) + (unit(h0) < want % 1 ? 1 : 0); count = Math.min(count, 900); const buf = new Float32Array(count * 8); let m = 0;
      for (let i = 0; i < count; i++) {
        const h = hash2(h0, i + 1), hb = hash2(h, 77), u = ((ix + unit(h)) / n) * 2 - 1, v = ((iy + unit(hb)) / n) * 2 - 1; dirOf(face, u, v, d); const o = T.sample(d[0], d[1], d[2]), alt = o.alt, above = sea === null ? 50 : alt - sea;
        if (N.under ? above > -0.8 - s.size * 0.7 || above < -(N.deep || 26) : N.shore ? above < -0.7 || above > 1.6 : above < 0.7) continue;
        const pick = unit(hash2(h, 5)); let dens = 1, rock = 0;
        if (!N.under && !N.shore) {
          if (o.moist < N.wet[0] - 0.08 || o.moist > N.wet[1] || o.high > N.high[1] || o.high < N.high[0] - 0.01) continue;
          const pt = T.M.fbm(d[0] * R + (s.id % 9973), d[1] * R, d[2] * R + (s.id % 7919), N.scale, 2) * 0.9 + 0.5, k = S(N.patch - 0.16, N.patch + 0.2, pt), lush = s.role === 'stone' || s.role === 'crystal' ? 1 : s.veil >= 0 ? 0.75 : 0.25 + 0.75 * o.veg; if (pick > k * lush || (geo && pick > k * lush * (geo[0] + (geo[1] - geo[0]) * rocky(o, this.world.kind, 1)) / geo[1])) continue; dens = k * lush; rock = geo ? rocky(o, this.world.kind) : 0;
        }
        // slope from two more samples, kept cheap by only asking plants that got this far
        const k = 1.6 / R, l = Math.abs(d[1]) < 0.9 ? Math.hypot(d[2], d[0]) : Math.hypot(d[2], d[1]); if (Math.abs(d[1]) < 0.9) { e[0] = d[2] / l; e[1] = 0; e[2] = -d[0] / l; } else { e[0] = 0; e[1] = -d[2] / l; e[2] = d[1] / l; }
        const a1 = T.sample(d[0] + e[0] * k, d[1] + e[1] * k, d[2] + e[2] * k).alt, fx = d[1] * e[2] - d[2] * e[1], fy = d[2] * e[0] - d[0] * e[2], fz = d[0] * e[1] - d[1] * e[0], a2 = T.sample(d[0] + fx * k, d[1] + fy * k, d[2] + fz * k).alt, sl = Math.hypot(a1 - alt, a2 - alt) / 1.6;
        if (sl > N.slope * 1.25) continue; if (geo && pick > dens * (geo[0] + (geo[1] - geo[0]) * Math.max(rock, steepRock(sl))) / geo[1]) continue;
        const r = R + alt - Math.min(0.5, sl * s.size * 0.03), b = m * 8, g = unit(hash2(h, 9)); buf[b] = d[0] * r - C[0]; buf[b + 1] = d[1] * r - C[1]; buf[b + 2] = d[2] * r - C[2]; buf[b + 3] = 0.62 + 0.75 * g * (0.4 + 0.6 * g) + (g > 0.965 ? 0.45 : 0); buf[b + 4] = unit(hash2(h, 11)) * 6.2832; buf[b + 5] = unit(hash2(h, 13)); buf[b + 6] = unit(hash2(h, 15)); buf[b + 7] = i; m++;
      }
      out.push(buf.slice(0, m * 8));
    });
    return { center: C, radius: size * 0.75 + 60, sets: out };
  }
  // heights about a point, on its tangent plane: res x res, `span` meters wide. RG: ground, crowns. near: also cover + wetness
  map(org, E, Nn, span, res, near) {
    const T = this.T, R = T.R, out = new Float32Array(res * res * 4), sea = T.sea; let o;
    const trees = this.eco.flora.filter((s) => (s.role === 'tree') && s.veil < 0), cut = near ? 0 : span / res;
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      const a = ((i + 0.5) / res - 0.5) * span, b = ((j + 0.5) / res - 0.5) * span; let x = org[0] + E[0] * a + Nn[0] * b, y = org[1] + E[1] * a + Nn[1] * b, z = org[2] + E[2] * a + Nn[2] * b; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; o = T.sample(x, y, z, cut); const k = (j * res + i) * 4, alt = o.alt, above = sea === null ? 50 : alt - sea;
      let crown = 0; if (!near && above > 1) for (const s of trees) { const N = s.niche; if (o.moist < N.wet[0] - 0.08 || o.moist > N.wet[1] || o.high > N.high[1]) continue; const pt = T.M.fbm(x * R + (s.id % 9973), y * R, z * R + (s.id % 7919), N.scale, 2) * 0.9 + 0.5; const dens = S(N.patch - 0.16, N.patch + 0.2, pt) * (0.25 + 0.75 * o.veg) * Math.min(1, s.per / 90); crown = Math.max(crown, dens > 0.12 ? s.size * (0.35 + 0.5 * dens) * (0.55 + 0.9 * unit(hash4(i + Math.round(org[0]), j, Math.round(org[2]), 3))) : 0); }
      out[k] = near ? alt - near.alt : alt; out[k + 1] = near ? o.veg * (above > 0.9 ? 1 : 0) : crown > 0 ? alt + crown : alt - 50; out[k + 2] = o.moist; out[k + 3] = o.patch;
    }
    return { map: out, res, span };
  }
}
