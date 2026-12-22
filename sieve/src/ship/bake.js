// Light that stays where it is, worked out once when the ship is built: how much of the
// outside every vertex of the cabin sees through the windows (above, level, below), how
// closed in it is, and which lamps reach it. The cabin is put into a grid of small cells
// and rays are walked through it.
import * as THREE from '../three.js';

const G = 2.399963229;
const DIRS = Array.from({ length: 110 }, (_, i) => { const y = 1 - (i + 0.5) / 110 * 2, r = Math.sqrt(1 - y * y), a = i * G; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

export class Cells {
  // half(y, z): |x| beyond which a cell is outside the ship
  constructor(lo, hi, cell, half = null) {
    this.lo = lo; this.c = cell; const n = this.n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1); this.g = new Uint8Array(n[0] * n[1] * n[2]);
    if (half) for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) { const w = half(lo[1] + (y + 0.5) * cell, lo[2] + (z + 0.5) * cell), o = (z * n[1] + y) * n[0]; for (let x = 0; x < n[0]; x++) if (Math.abs(lo[0] + (x + 0.5) * cell) > w) this.g[o + x] = 2; }
  }
  fill(geo) {
    const P = geo.attributes.position.array, I = geo.index.array, { lo, c, n, g } = this, s = c * 0.55;
    for (let f = 0; f < I.length; f += 3) {
      const a = I[f] * 3, b = I[f + 1] * 3, d = I[f + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2];
      const L = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)), N = Math.max(1, Math.ceil(L / s));
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const p = i / N, q = j / N, x = (P[a] + ux * p + vx * q - lo[0]) / c | 0, y = (P[a + 1] + uy * p + vy * q - lo[1]) / c | 0, z = (P[a + 2] + uz * p + vz * q - lo[2]) / c | 0; if (x >= 0 && y >= 0 && z >= 0 && x < n[0] && y < n[1] && z < n[2]) g[(z * n[1] + y) * n[0] + x] = 1; }
    }
    return this;
  }
  // walk from p along unit d for at most `far`: distance to what is hit, or -1 when it gets out, or far
  walk(px, py, pz, dx, dy, dz, far) {
    const { lo, c, n, g } = this, st = c * 0.85, k = Math.ceil(far / st), n0 = n[0], n1 = n[1], n2 = n[2]; let x = (px - lo[0]) / c, y = (py - lo[1]) / c, z = (pz - lo[2]) / c; dx *= 0.85; dy *= 0.85; dz *= 0.85;
    for (let i = 0; i < k; i++) { const X = x | 0, Y = y | 0, Z = z | 0; if (x < 0 || y < 0 || z < 0 || X >= n0 || Y >= n1 || Z >= n2) return -1; const v = g[(Z * n1 + Y) * n0 + X]; if (v === 1) return i * st; if (v === 2) return -1; x += dx; y += dy; z += dz; }
    return far;
  }
}

// adds bk0 bk1 bk2 to a cabin geometry (or only darkens ao when lamps is null)
export function bake(geo, cells, lamps, { reach = 1.0, strength = 0.85 } = {}) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, M = geo.attributes.mat.array, n = P.length / 3, c = cells.c, B = lamps ? [0, 1, 2].map(() => new Uint16Array(n * 4)) : null, seen = new Map();
  const spread = [[0, 0, 0], [0.09, 0.04, 0.05], [-0.06, 0.05, -0.09], [0.02, -0.05, 0.1]];
  for (let i = 0; i < n; i++) {
    const nx = N[i * 3] / 127, ny = N[i * 3 + 1] / 127, nz = N[i * 3 + 2] / 127, x = P[i * 3] + nx * c * 1.6, y = P[i * 3 + 1] + ny * c * 1.6, z = P[i * 3 + 2] + nz * c * 1.6;
    const key = `${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)},${Math.round(nx * 6)},${Math.round(ny * 6)},${Math.round(nz * 6)}`; let r = seen.get(key);
    if (!r) {
      let up = 0, lev = 0, dn = 0, w = 0, shut = 0;
      for (const d of DIRS) { const k = d[0] * nx + d[1] * ny + d[2] * nz; if (k < 0.06) continue; w += k; const h = cells.walk(x, y, z, d[0], d[1], d[2], lamps ? 14 : reach); if (h < 0) { if (lamps) { if (d[1] > 0.3) up += k; else if (d[1] > -0.3) lev += k; else dn += k; } } else if (h < reach) shut += k * (1 - h / reach); }
      r = [up / w, lev / w, dn / w, 1 - strength * shut / w];
      if (lamps) for (const l of lamps) { let v = 0; const R = Math.hypot(l[0] - x, l[1] - y, l[2] - z); if (R < l[3]) for (const s of spread) { const dx = l[0] + s[0] - x, dy = l[1] + s[1] - y, dz = l[2] + s[2] - z, q = Math.hypot(dx, dy, dz) || 1, h = cells.walk(x, y, z, dx / q, dy / q, dz / q, Math.max(0.01, q - 0.14)); if (h < 0 || h >= q - 0.3) v += 0.25; } r.push(v); }
      seen.set(key, r);
    }
    M[i * 4 + 3] = Math.round(M[i * 4 + 3] * Math.max(0.08, r[3]));
    if (lamps) { const v = [r[0], r[1], r[2], r[4] ?? 0, r[5] ?? 0, r[6] ?? 0, r[7] ?? 0, r[8] ?? 0, r[9] ?? 0, r[10] ?? 0, r[11] ?? 0, r[12] ?? 0]; for (let j = 0; j < 12; j++) B[j >> 2][i * 4 + (j & 3)] = Math.round(Math.min(1, v[j]) * 65535); }
  }
  if (lamps) B.forEach((a, j) => geo.setAttribute(`bk${j}`, new THREE.BufferAttribute(a, 4, true)));
  geo.attributes.mat.needsUpdate = true; return geo;
}
