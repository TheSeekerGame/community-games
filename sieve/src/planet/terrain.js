// The ground of a world: a pure function of its genome. The same code runs in the workers
// that build the mesh and on the main thread that walks on it.
//   t.sample(x, y, z, cut)  unit direction in; fills and returns t.o:
//     alt (m over the sphere), moist 0..1, high 0..1 (alt in the world's own range), veg 0..1,
//     patch, w[8] (which landforms are here), vein 0..1 (light in dark ground), flat
// cut: skip shapes shorter than this many meters (for far, coarse meshes)
import { Noise } from '../core/noise.js';
import { STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const terrace = (h, step, sharp) => { const k = h / step, f = Math.floor(k), t = k - f; return (f + S(sharp, 1, t) * 0.92 + t * 0.08) * step; };

// where the ground is bare rock: 0 on the plains, 1 in the ranges and on high ground, and something of it on any steep side. What the
// hammer wants lies there (build.js), and the map shows it (mapper.js). A moon is the same all over: null
export const rocky = (o, kind, steep = 0) => (kind === 'land' || kind === 'dark' ? Math.max(S(0.12, 0.5, o.mount), S(0.4, 0.62, o.high), steepRock(steep)) : null);

export const steepRock = (sl) => 0.6 * S(0.3, 0.65, sl);

export class Terrain {
  constructor(world) {
    this.world = world; this.R = world.radius; this.land = world.land; this.sea = world.land.sea; this.N = new Noise(world.land.seed); this.M = new Noise(world.land.seed ^ 0x5bd1e9);
    this.c = new Float64Array(6); this.o = { alt: 0, moist: 0, high: 0, veg: 0, patch: 0, vein: 0, w: new Float64Array(8), mount: 0 };
    const g = world.land.grain; this.gx = Math.cos(g); this.gy = Math.sin(g * 1.7) * 0.6; this.gz = Math.sin(g); const l = Math.hypot(this.gx, this.gy, this.gz); this.gx /= l; this.gy /= l; this.gz /= l;
    this.forms = world.land.forms; this.kind = world.kind; this.top = 900 * world.land.relief;
  }
  _form(i, x, y, z, cut) {
    const N = this.N, M = this.M, c = this.c;
    switch (i) {
      case STILL: { const f = N.fbm(x + 311, y, z, 1700, 4, cut) * 340 + 60; return terrace(f, 78, 0.8) + (cut < 60 ? N.fbm(x, y, z, 140, 2, cut) * 5 : 0); }
      case TIDE: { const r = 1 - Math.abs(M.n(x / 1250 + 7, y / 1250, z / 1250) + 0.35 * M.n(x / 420, y / 420 + 3, z / 420)); return N.fbm(x, y + 97, z, 950, 3, cut) * 62 - 78 * S(0.8, 1, r); }
      case EMBER: { const b = 1 - Math.abs(N.n(x / 760, y / 760, z / 760 + 5)); N.cell(x / 2900, y / 2900, z / 2900, c); const d = c[0] * 2.6, rim = c[2] > 0.45 ? Math.exp(-((d - 0.62) ** 2) * 26) * 210 - 130 * S(0.55, 0.25, d) : 0; return b * b * 88 + rim; }
      case HAZE: { const b = N.fbm(x, y, z + 41, 2300, 3, cut), q = Math.max(0, M.n(x / 310, y / 310, z / 310) - 0.28); return S(-0.35, 0.5, b) * 130 - 50 + q * q * 420 * S(0.05, 0.35, b); }
      case GALE: { const wob = N.n(x / 1400, y / 1400, z / 1400) * 420, u = x * this.gx + y * this.gy + z * this.gz + wob, k = u / 310 + N.n(x / 520, y / 520, z / 520 + 2) * 0.8; let t = k - Math.floor(k); const saw = t < 0.74 ? S(0, 0.74, t) : 1 - S(0.74, 1, t), k2 = u / 1150 + 0.3, t2 = k2 - Math.floor(k2); return saw * (13 + 26 * S(-0.5, 0.6, N.n(x / 900 + 9, y / 900, z / 900))) + (t2 < 0.65 ? S(0, 0.65, t2) : 1 - S(0.65, 1, t2)) * 62; }
      case GLASS: { // tilted plates standing out of a common floor; the gaps between them are the ways through
        const wx = N.n(x / 300, y / 300, z / 300) * 46, wz = N.n(x / 300 + 6, y / 300, z / 300) * 46; N.cell((x + wx) / 820, y / 820, (z + wz) / 820, c); const h = c[2], a = h * 44, e = S(0.015, 0.13, c[1] - c[0]), big = e * (40 + h * h * 330 + (c[3] * Math.cos(a) + c[4] * Math.sin(a) + c[5] * Math.cos(a * 1.7)) * 210);
        if (cut > 200) return big; N.cell(x / 170 + 5, y / 170, z / 170, c); const h2 = c[2], a2 = h2 * 40, e2 = S(0.01, 0.16, c[1] - c[0]); return big + e2 * (h2 * 30 + (c[3] * Math.cos(a2) + c[4] * Math.sin(a2) + c[5] * Math.sin(a2 * 1.3)) * 34); }
      case LOAM: { const ax = x + N.n(x / 260, y / 260, z / 260) * 90, az = z + N.n(x / 260 + 8, y / 260, z / 260) * 90; N.cell(ax / 560, y / 560, az / 560, c); const tall = c[2] > 0.42 ? 60 + 260 * (c[2] - 0.42) : 0, d = c[0]; return tall * (S(0.5, 0.27, d) * 0.72 + S(0.3, 0.17, d) * 0.28) + 24 * (1 - Math.abs(N.n(x / 210, y / 210, z / 210))) - 18 * S(0.35, 0.75, d); }
      default: { const wx = N.n(x / 900, y / 900, z / 900) * 260, r = 1 - Math.abs(M.n((x + wx) / 1900, (y - wx) / 1900, z / 1900)) * 1.05, cut2 = S(0.87, 0.97, r); return N.ridge(x, y, z, 1300, 4, cut) * 230 - terrace(cut2 * 210, 42, 0.6); }
    }
  }
  _craters(x, y, z, cut) {
    const N = this.N, c = this.c; let h = 0; const T = [[5200, 1], [1700, 0.95], [560, 0.85], [170, 0.7]];
    for (let i = 0; i < 4; i++) { const s = T[i][0]; if (s < cut * 2) break; N.cell(x / s + i * 13.7, y / s, z / s - i * 5.1, c); if (c[2] > T[i][1] * 0.72) continue; const r = 0.16 + c[2] * 0.3, d = c[0] / r; if (d < 1.9) { const dep = s * r * 0.16; h += d < 1 ? dep * (d * d * 1.35 - 1) + (d < 0.22 && c[2] > 0.3 ? dep * 0.4 * S(0.22, 0, d) : 0) : dep * 0.35 * S(1.9, 1, d) ** 2; } }
    return h;
  }
  sample(dx, dy, dz, cut = 0) {
    const R = this.R, L = this.land, N = this.N, M = this.M, o = this.o, x = dx * R, y = dy * R, z = dz * R, w = o.w; o.vein = 0; o.mount = 0;
    if (this.kind === 'moon') { const h = N.fbm(x, y, z, L.continent * 0.6, 4, cut) * 260 * L.relief + this._craters(x, y, z, cut) + (cut < 80 ? N.fbm(x, y, z, 130, 4, cut) * 7 * L.rough : 0); o.alt = h; o.moist = 0; o.high = S(-300, 400, h); o.veg = 0; o.patch = M.n(x / 420, y / 420, z / 420) * 0.5 + 0.5; for (let i = 0; i < 8; i++) w[i] = 0; return o; }
    if (this.kind === 'silent' || this.kind === 'one') { const h = N.fbm(x, y, z, 1600, 3, cut) * 0.9 + (cut < 60 ? N.fbm(x, y, z, 60, 2, cut) * 0.10 : 0) - 0.17; o.alt = h; o.moist = 1; o.high = 0.2; o.veg = 0; o.patch = 0.5; for (let i = 0; i < 8; i++) w[i] = 0; return o; }
    // the largest shapes, and where each landform rules
    const cont = N.fbm(x, y, z, L.continent, 4, cut); let h = cont * 330 * L.relief + 25, sum = 0;
    for (let i = 0; i < 8; i++) { const f = this.forms[i]; if (f < 0.04) { w[i] = 0; continue; } const m = 0.5 + 0.5 * M.n(x / 4300 + i * 31.7, y / 4300 - i * 12.3, z / 4300 + i * 7.1); let v = f * (0.18 + 1.6 * m * m); v = v * v * v; w[i] = v; sum += v; }
    for (let i = 0; i < 8; i++) if (w[i] > 0) { w[i] /= sum; if (w[i] < 0.03) w[i] = 0; else h += w[i] * this._form(i, x, y, z, cut) * L.relief; }
    // ranges: every world has some, somewhere
    const mk = S(0.12, 0.55, M.fbm(x + 777, y, z, 8800, 2, cut) + 0.12 * (this.forms[STILL] + this.forms[GLASS] + this.forms[SPARK])); o.mount = mk;
    if (mk > 0.01) h += mk * N.ridge(x, y, z, 3100, 6, cut) * 820 * L.relief;
    if (L.craters > 0.1) h += this._craters(x, y, z, Math.max(cut, 300)) * L.craters * 0.7;
    if (cut < 160) h += (N.fbm(x, y, z, 170, 5, cut, 0.46) * 11 + (mk > 0.05 ? mk * N.fbm(x, y, z, 90, 3, cut) * 9 : 0)) * L.rough * (this.kind === 'dark' ? 0.5 : 1);
    if (L.sea !== null) { const d = h - L.sea, a = Math.abs(d); if (a < 16) h = L.sea + d * (0.3 + 0.7 * S(0, 16, a)); }      // beaches and shallows
    o.alt = h; const above = L.sea !== null ? h - L.sea : h + 60;
    const wet = this.world.wet, mo = 0.5 + 0.5 * M.fbm(x, y - 555, z, 2600, 3, cut) * 1.5; o.moist = Math.max(0, Math.min(1, wet * 0.75 + (mo - 0.5) * 0.9 + (above < 40 ? 0.12 : 0) - above / 2600));
    o.high = S(-20, 760 * L.relief, above); o.patch = 0.5 + 0.5 * M.n(x / 340 + 3.3, y / 340, z / 340 - 8.8);
    o.veg = this.kind === 'dark' ? 0.12 : Math.max(0, Math.min(1, (this.world.life * 1.15 + o.moist * 0.35 - 0.12) * (1 - S(0.55, 0.95, o.high)) * (0.45 + 0.8 * S(0.22, 0.66, o.patch * 0.6 + mo * 0.4))));
    if (L.veins && cut < 400) { const v = Math.abs(M.n(x / 210, y / 210, z / 210) + 0.4 * M.n(x / 64, y / 64, z / 64 + 4)), g = S(0.22, 0.6, 0.5 + 0.5 * M.n(x / 1900, y / 1900 + 7, z / 1900)); o.vein = S(0.045, 0.0, v) * g; }
    return o;
  }
  alt(d) { return this.sample(d[0], d[1], d[2]).alt; }
}
// what the main thread needs of the ground (see ARCHITECTURE.md): positions are [x,y,z] from the world's centre
export class Terra extends Terrain {
  constructor(world) { super(world); this.g = { alt: 0, normal: [0, 1, 0] }; this._e = [0, 0, 0]; this._f = [0, 0, 0]; }
  altAt(p) { const l = Math.hypot(p[0], p[1], p[2]) || 1; return this.sample(p[0] / l, p[1] / l, p[2] / l).alt; }
  height(p) { const l = Math.hypot(p[0], p[1], p[2]) || 1; return l - this.R - this.sample(p[0] / l, p[1] / l, p[2] / l).alt; }
  ground(p, eps = 0.8) {
    const l = Math.hypot(p[0], p[1], p[2]) || 1, x = p[0] / l, y = p[1] / l, z = p[2] / l; let ex, ey, ez; if (Math.abs(y) < 0.9) { const q = Math.hypot(z, x); ex = z / q; ey = 0; ez = -x / q; } else { const q = Math.hypot(z, y); ex = 0; ey = -z / q; ez = y / q; }
    const fx = y * ez - z * ey, fy = z * ex - x * ez, fz = x * ey - y * ex, k = eps / this.R;
    const a = this.sample(x + ex * k, y + ey * k, z + ez * k).alt, b = this.sample(x - ex * k, y - ey * k, z - ez * k).alt, c = this.sample(x + fx * k, y + fy * k, z + fz * k).alt, d = this.sample(x - fx * k, y - fy * k, z - fz * k).alt;
    const gx = (b - a) / (2 * eps), gy = (d - c) / (2 * eps), n = this.g.normal; n[0] = x + ex * gx + fx * gy; n[1] = y + ey * gx + fy * gy; n[2] = z + ez * gx + fz * gy; const m = Math.hypot(n[0], n[1], n[2]); n[0] /= m; n[1] /= m; n[2] /= m;
    this.g.alt = (a + b + c + d) / 4; return this.g;
  }
  depth(p) { if (this.sea === null) return 0; const l = Math.hypot(p[0], p[1], p[2]) || 1; return Math.max(0, this.sea - this.sample(p[0] / l, p[1] / l, p[2] / l).alt); }
  wet(d) { return this.sample(d[0], d[1], d[2]).moist; }
}
