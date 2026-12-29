// Gradient noise in three dimensions with its own permutation, for shaping ground. About 40 ns a call.
import { Rng } from './hash.js';
export class Noise {
  constructor(seed) {
    const r = new Rng(seed, 'noise'), p = new Uint8Array(512), a = Array.from({ length: 256 }, (_, i) => i); r.shuffle(a); for (let i = 0; i < 512; i++) p[i] = a[i & 255];
    this.p = p; const G = new Float32Array(256 * 3); for (let i = 0; i < 256; i++) { const z = 1 - 2 * (i + 0.5) / 256, t = i * 2.399963, q = Math.sqrt(1 - z * z); G[i * 3] = Math.cos(t) * q * 1.6; G[i * 3 + 1] = z * 1.6; G[i * 3 + 2] = Math.sin(t) * q * 1.6; } this.G = G;
  }
  // -1 .. 1, mean 0
  n(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const p = this.p, G = this.G, u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const A = p[X & 255], B = p[(X + 1) & 255], y0 = Y & 255, y1 = (Y + 1) & 255, z0 = Z & 255, z1 = (Z + 1) & 255, AA = p[A + y0], AB = p[A + y1], BA = p[B + y0], BB = p[B + y1];
    const x1 = x - 1, yy = y - 1, zz = z - 1; let g = p[AA + z0] * 3; const a = G[g] * x + G[g + 1] * y + G[g + 2] * z; g = p[BA + z0] * 3; const b = G[g] * x1 + G[g + 1] * y + G[g + 2] * z; g = p[AB + z0] * 3; const c = G[g] * x + G[g + 1] * yy + G[g + 2] * z; g = p[BB + z0] * 3; const d = G[g] * x1 + G[g + 1] * yy + G[g + 2] * z;
    g = p[AA + z1] * 3; const e = G[g] * x + G[g + 1] * y + G[g + 2] * zz; g = p[BA + z1] * 3; const f = G[g] * x1 + G[g + 1] * y + G[g + 2] * zz; g = p[AB + z1] * 3; const h = G[g] * x + G[g + 1] * yy + G[g + 2] * zz; g = p[BB + z1] * 3; const i = G[g] * x1 + G[g + 1] * yy + G[g + 2] * zz;
    const l = a + (b - a) * u, m = c + (d - c) * u, q = e + (f - e) * u, r = h + (i - h) * u, s = l + (m - l) * v, t = q + (r - q) * v;
    return s + (t - s) * w;
  }
  // octaves from wavelength `len` down, stopping where the wave is shorter than `cut`
  fbm(x, y, z, len, oct, cut = 0, gain = 0.5) { let f = 1 / len, a = 1, s = 0, t = 0; for (let i = 0; i < oct; i++) { t += a; if (len > cut) s += a * this.n(x * f + i * 17.3, y * f - i * 9.1, z * f + i * 5.7); a *= gain; f *= 2.03; len /= 2.03; } return s / t; }
  ridge(x, y, z, len, oct, cut = 0) { let f = 1 / len, a = 0.5, s = 0, prev = 1; for (let i = 0; i < oct; i++) { if (len <= cut) { s += a * 0.45 * prev; break; } let v = 1 - Math.abs(this.n(x * f + i * 11.1, y * f + i * 3.7, z * f - i * 7.9)) * 1.35; v = v < 0 ? 0 : v * v; s += v * a * prev; prev = v < 1 ? v : 1; a *= 0.52; f *= 2.07; len /= 2.07; } return s; }     // 0 .. ~1
  // nearest cell centres: c[0] = F1, c[1] = F2 (in cells), c[2] = the cell's own hash 0..1, c[3..5] = offset to its centre.
  // The nearest cells are asked first, and those too far off to count are not asked at all: a centre keeps 0.12 from the sides of its cell
  cell(x, y, z, out) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), p = this.p, u = x - X, v = y - Y, w = z - Z, x0 = (u + 0.118) ** 2, x1 = (1.118 - u) ** 2, y0 = (v + 0.118) ** 2, y1 = (1.118 - v) ** 2, z0 = (w + 0.118) ** 2, z1 = (1.118 - w) ** 2; let f1 = 9, f2 = 9, id = 0, ox = 0, oy = 0, oz = 0;
    for (let i = 0; i < 3; i++) { const lx = i === 0 ? 0 : i === 1 ? x0 : x1; if (lx >= f2) continue; const a = X + (i === 2 ? 1 : -i), pa = p[a & 255];
      for (let j = 0; j < 3; j++) { const ly = lx + (j === 0 ? 0 : j === 1 ? y0 : y1); if (ly >= f2) continue; const b = Y + (j === 2 ? 1 : -j), pb = p[pa + (b & 255)];
        for (let k = 0; k < 3; k++) {
          if (ly + (k === 0 ? 0 : k === 1 ? z0 : z1) >= f2) continue; const c = Z + (k === 2 ? 1 : -k), h = p[pb + (c & 255)], h2 = p[h + 57], h3 = p[h + 131], dx = a + 0.12 + h / 335 - x, dy = b + 0.12 + h2 / 335 - y, dz = c + 0.12 + h3 / 335 - z, d = dx * dx + dy * dy + dz * dz;
          if (d < f1) { f2 = f1; f1 = d; id = p[h2 + (c & 63)]; ox = dx; oy = dy; oz = dz; } else if (d < f2) f2 = d;
        } } }
    out[0] = Math.sqrt(f1); out[1] = Math.sqrt(f2); out[2] = id / 255; out[3] = ox; out[4] = oy; out[5] = oz; return out;
  }
}
