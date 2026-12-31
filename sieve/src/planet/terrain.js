// The ground of a world: a pure function of its genome. The same code runs in the workers
// that build the mesh and on the main thread that walks on it.
//   t.sample(x, y, z, cut)  unit direction in; fills and returns t.o:
//     alt (m over the sphere), moist 0..1, high 0..1 (alt in the world's own range), veg 0..1,
//     patch, w[8] (which landforms are here), vein 0..1 (light in dark ground), flat
// cut: skip shapes shorter than this many meters (for far, coarse meshes)
//   t.sample(.., cut, true)      also which kind of place it is (biomes.js): bio, bio2, edge, here, gap, kind, place. Without true they are what they were: heights never ask
//   t.biome(x, y, z)             only that, without the ground: fills t.o and returns it
import { Noise } from '../core/noise.js';
import { ownOf } from './own.js';
import { biomeAt } from './biomes.js';
import { OWN } from '../types/kit.js';
import { BEATS } from '../universe/idea.js';
import { STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const terrace = (h, step, sharp) => { const k = h / step, f = Math.floor(k), t = k - f; return (f + S(sharp, 1, t) * 0.92 + t * 0.08) * step; };

// where the ground is bare rock: 0 on the plains, 1 in the ranges and on high ground, and something of it on any steep side. What the
// hammer wants lies there (build.js), and the map shows it (mapper.js). A moon is the same all over: null
export const rocky = (o, kind, steep = 0) => (kind === 'land' || kind === 'dark' ? Math.max(S(0.12, 0.5, o.mount), S(0.4, 0.62, o.high), steepRock(steep)) : null);

// from afar a skin (universe/world.js SKIN) is a colour: how much of it
export const SHOWS = [0, 0.92, 0.78, 0.72, 0.75, 0.75, 0.62, 0.85, 0.5];

export const steepRock = (sl) => 0.6 * S(0.3, 0.65, sl);

// the cross sections of a pattern (_lay): how high its middle is, for a mesh too coarse to show it. And six directions as even as can be, whose waves together never repeat
const MEAN = { swell: 0.5, crest: 0.38, blade: 0.14, cut: 0.72, bank: 0.42, lean: 0.5, rib: 0.42, stair: 0.45 }, G5 = 0.5257311, G6 = 0.8506508, SIX = [[0, G5, G6], [0, -G5, G6], [G5, G6, 0], [-G5, G6, 0], [G6, 0, G5], [G6, 0, -G5]];

const R_ = (R, c) => R * Math.asin(c < -1 ? -1 : c > 1 ? 1 : c);      // metres along the ground from the belt about an axis

export class Terrain {
  constructor(world) {
    this.world = world; this.R = world.radius; this.land = world.land; this.sea = world.land.sea; this.N = new Noise(world.land.seed); this.M = new Noise(world.land.seed ^ 0x5bd1e9);
    this.c = new Float64Array(6); this.o = { alt: 0, moist: 0, high: 0, veg: 0, patch: 0, vein: 0, w: new Float64Array(8), mount: 0, bio: null, bio2: null, edge: 0, here: null, gap: 160, kind: 0, place: 0 };
    const g = world.land.grain; this.gx = Math.cos(g); this.gy = Math.sin(g * 1.7) * 0.6; this.gz = Math.sin(g); const l = Math.hypot(this.gx, this.gy, this.gz); this.gx /= l; this.gy /= l; this.gz /= l;
    this.forms = world.land.forms; this.kind = world.kind; this.top = 900 * world.land.relief; this.wide = world.land.wide ?? 1; this.tall = world.land.tall ?? 1; this.range = world.land.range ?? 1; this.form = world.land.form ?? 1; this.flat = this.sand = this.mark = 0; this.turn = null; this.mine = null; this.own = ownOf(this); this.great = null; this.wash = this.slow = null; this.lie = world.land.scar?.kind && world.land.scar.kind !== 'dust' ? new Float64Array(3) : null;
    this.pat = this.on = 0; const P = this.land.lay; if (P) { const D = P.dir, t = Math.abs(D[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e = [D[1] * t[2] - D[2] * t[1], D[2] * t[0] - D[0] * t[2], D[0] * t[1] - D[1] * t[0]], q = Math.hypot(...e), E = e.map((v) => v / q); this.lay = { E, F: [D[1] * E[2] - D[2] * E[1], D[2] * E[0] - D[0] * E[2], D[0] * E[1] - D[1] * E[0]], beat: BEATS[P.beat], sum: BEATS[P.beat].reduce((a, b) => a + b, 0) }; } this._places();
  }
  // The few great places of a world (universe/world.js greatOf): of those named there, the first that lie dry and outside the ranges. Asked for once
  _places() {
    const G = this.land.great, R = this.R, L = []; this.great = null; if (!G) return;
    for (const d of G.at) { if (L.length >= G.count) break; const o = this.sample(d[0], d[1], d[2]), h = o.alt; if (o.mount > 0.25 || (this.sea !== null && h < this.sea + (G.kind === 'well' ? 130 : 6)) || L.some((q) => q.d[0] * d[0] + q.d[1] * d[1] + q.d[2] * d[2] > Math.cos(G.wide * 2.6 / R))) continue;
      const l = Math.hypot(d[0], d[2]), e = l > 0.1 ? [d[2] / l, 0, -d[0] / l] : [1, 0, 0]; L.push({ d, e, f: [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], h, tall: G.kind === 'well' && this.sea !== null ? Math.min(G.tall, h - this.sea - 10) : G.tall, c: Math.cos(G.wide * 1.12 / R) }); }      // a well stays dry: a way down that ends in a lake leads nowhere
    this.great = L.length ? L : null;
  }
  _great(h, dx, dy, dz, x, y, z, cut) {
    const G = this.land.great, R = this.R, N = this.N, B = G.wide, thick = Math.max(G.thick || 0, cut * 0.9);      // on a coarse mesh what is thin gets wider, or it would fall apart into posts
    for (const p of this.great) {
      if (dx * p.d[0] + dy * p.d[1] + dz * p.d[2] < p.c) continue; const u = (dx * p.e[0] + dy * p.e[1] + dz * p.e[2]) * R, v = (dx * p.f[0] + dy * p.f[1] + dz * p.f[2]) * R, r = Math.hypot(u, v), a = Math.atan2(v, u) / 6.283185307 + 0.5, H = p.tall, on = S(B * 1.1, B * 0.8, r), g = h + (p.h - h) * on;
      switch (G.kind) {
        case 'cone': { const q = Math.max(0, 1 - r / B), rc = B * 0.12; return g + H * q ** 1.75 * (1 + 0.35 * q * (1 - q) * N.n(x / 330, y / 330, z / 330)) - rc * 0.75 * S(rc, rc * 0.55, r); }      // a lone mountain, hollow at the top
        case 'eye': { const l = B / G.turns, k = r / l; return r < l * 0.55 ? g + H * 1.5 * Math.sqrt(Math.max(0, 1 - (k / 0.55) ** 2)) : g + H * S(B, B * 0.86, r) * Math.pow(0.5 - 0.5 * Math.cos((k - 0.55) * 6.283185307), 1.6) * (1 + 0.16 * N.n(x / 240, y / 240, z / 240)); }      // ring in ring about a dome
        case 'wall': { const m = S(thick + 5, thick - 5, Math.abs(v)) * S(B * 0.98 + 6, B * 0.98 - 6, Math.abs(u)) * S(G.gap - 5, G.gap + 5, Math.abs(u - B * 0.3)); return h + (Math.max(p.h, h) + H - h) * m; }      // straight, level, broken through once
        case 'well': case 'tower': { const l = B / G.turns, k = r / l + a, f = Math.floor(k), t = H / G.turns * (f + S(0.68, 1, k - f) - a), s = t * S(l * 0.35, l * 1.1, r); return G.kind === 'well' ? g - (H - s) * S(B, B * 0.93, r) : g + (H - s) * S(B, B * 0.93, r); }      // a way that winds down, or up, on a ledge
        default: { const n = G.turns, C = B * 0.72, i = Math.round(a * n), w = 6.283185307 * (a - i / n) * C, d = Math.hypot(w, r - C) / thick; return g - 14 * S(C * 0.86, C * 0.8, r) + (d < 1 ? H * (0.72 + 0.28 * N.n((i % n) * 3.7 + 0.5, 0.3, 0.7)) * S(1, 0.62, d) * (1 - 0.25 * d) : 0); }      // needles in a circle
      }
    }
    return h;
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
  // one great shape of a world's own (universe/world.js shapeOf), laid over all the others, thicker in some regions than in others
  _shape(h, x, y, z, cut) {
    const P = this.land.shape, N = this.N, M = this.M, c = this.c, g = S(0.34, 0.56, 0.5 + 0.55 * (this.slow ? this.slow[2] : this._where(x, y, z)) + P.much);
    if (P.kind === 'pan') { const d = h - P.at, f = P.at + 0.5 * (d + Math.sqrt(d * d + (this.land.sheet === undefined ? 420 : 50))); this.flat = S(16, 3, f - P.at); return f; }      // hollows filled up level
    if (g <= 0) return h; const big = P.deep;
    switch (P.kind) {
      case 'mesa': { const q = h + N.n(x / 640 + 3, y / 640, z / 640) * 26 + (cut < 90 ? N.n(x / 150, y / 150, z / 150 + 8) * 5 : 0); return h + (terrace(q, P.step, 0.9) - h) * g; }
      case 'canyon': { const wx = N.n(x / 1100, y / 1100, z / 1100 + 4) * 420, r = 1 - Math.abs(M.n((x + wx) / P.len, y / P.len + 6, (z - wx) / P.len)) * 1.1 + (cut < 120 ? N.n(x / 210, y / 210 + 2, z / 210) * 0.012 : 0); return h - big * g * (S(0.8, 0.845, r) * 0.3 + S(0.872, 0.9, r) * 0.32 + S(0.925, 0.95, r) * 0.38); }
      case 'towers': { N.cell(x / P.len, y / P.len, z / P.len, c); const id = c[2], r = c[0] * (1 + 0.22 * N.n(x / 120, y / 120, z / 120)); return id < 0.3 ? h : h + big * g * S(0, 0.07, c[1] - c[0]) * (0.35 + 0.65 * id) * (S(0.36, 0.3, r) * 0.45 + S(0.27, 0.215, r) * 0.55); }
      case 'dunes': {      // a sea of sand: long backs to the wind, a sharp crest, a steep side in its lee; smaller ones ride on the backs. What was there sinks into it, but for the ranges
        const k = g * (1 - 0.92 * this.o.mount), low = h > -60 ? 40 + (h - 40) * 0.22 : Math.max(h, 18 + (h + 60) * 1.65), along = x * this.gx + y * this.gy + z * this.gz, u = (along + N.n(x / 1700, y / 1700, z / 1700 + 9) * 330 + (cut < 200 ? N.n(x / 390, y / 390 + 3, z / 390) * 26 : 0)) / P.len, t = u - Math.floor(u), a = 0.4 + 0.6 * S(-0.5, 0.25, M.n(x / 1300 + 5, y / 1300, z / 1300)), up = t / 0.72, big_ = t < 0.72 ? up * up * (1.7 - 0.7 * up) : (1 - t) / 0.28;
        let s = 0; if (cut < 40) { const u2 = (along * 0.8 + (x * this.gy - y * this.gx + z * 0.3) * 0.6 + N.n(x / 160, y / 160, z / 160) * 24) / (P.len * 0.13), q = u2 - Math.floor(u2); s = (q < 0.7 ? S(0, 0.7, q) : (1 - q) / 0.3) * (t < 0.72 ? S(0.05, 0.4, up) * S(1, 0.86, up) : 0) * P.len * 0.011; }
        this.flat = Math.max(this.flat, k); this.sand = k; return h + (low + big * a * big_ + s - h) * k; }
      case 'craters': {      // struck again and again: wide ones with a level floor, a step in the wall, a rim and what was thrown out; small ones on top
        h = 50 + (h - 50) * (1 - 0.65 * g * (1 - this.o.mount)); for (let i = 0; i < 3; i++) { const s = P.len * [1, 0.36, 0.13][i]; if (s < cut * 3) break; N.cell(x / s + i * 7.7, y / s - i * 3.1, z / s, c); const id = c[2]; if (id > 0.9) continue; const r = 0.23 + 0.22 * id; if (c[0] > r * 2.1) continue; const d = c[0] / r * (1 + (cut < 60 ? 0.05 * N.n(x / 130, y / 130, z / 130 + i) : 0)); if (d > 1.9) continue; const R0 = s * r, dep = R0 * [0.2, 0.3, 0.36][i] * big, rim = dep * 0.32, q = (1.9 - d) / 0.9;
          h += g * S(0, 0.16, c[1] - c[0]) * (d < 1 ? (i ? S(0.3, 1, d) * (dep + rim) : S(0.5, 0.68, d) * dep * 0.45 + S(0.76, 1, d) * (dep * 0.55 + rim)) - dep + (i ? 0 : dep * 0.55 * Math.max(0, 1 - d / 0.17) ** 1.4) : rim * q * q * q); }
        return h; }
      case 'fins': {      // blades of rock side by side, all one way, broken through here and there
        const wob = N.n(x / 1500, y / 1500 + 7, z / 1500) * 260, u = (x * this.gx + y * this.gy + z * this.gz + wob) / P.len, k = Math.floor(u), t = Math.abs(u - k - 0.5), e = 6 / P.len, wd = Math.max(0.13 + 0.05 * N.n(x / 240, y / 240, z / 240 + 2), Math.min(0.4, cut * 0.8 / P.len)), id = N.n(k * 7.31 + 0.5, 0.37, 0.71), hold = S(-0.05, 0.03, M.n(x / 430 + k * 3.7, y / 430, z / 430) + 0.12 + 0.25 * id);
        return h + big * g * hold * (0.62 + 0.5 * id + 0.22 * M.n(x / 260, y / 260 + 9, z / 260)) * S(wd + e, wd - e, t); }
      case 'domes': {      // bald round heads of rock, some grown into each other
        N.cell(x / P.len, y / P.len, z / P.len, c); const id = c[2]; if (id > 0.86) return h; const r = 0.3 + 0.26 * id, d = c[0] / r; if (d >= 1) return h; const q = 1 - d * d; return h + g * S(0, 0.1, c[1] - c[0]) * P.len * r * big * Math.pow(q, 0.62) * (1 + (cut < 60 ? 0.03 * N.n(x / 40, y / 40, z / 40) * q : 0)); }
      case 'holes': {      // round shafts in even ground. On one side of each the wall leans back far enough to walk out
        N.cell(x / P.len, y / P.len, z / P.len, c); const id = c[2], f = 60 + (h - 60) * (1 - 0.7 * g * (1 - this.o.mount)); if (id > 0.72) return f; const a = id * 80, d = c[0] * (1 + (cut < 60 ? 0.05 * N.n(x / 70, y / 70, z / 70) : 0)), l = c[0] || 1, lean = S(0.45, 0.93, (c[3] * Math.cos(a) + c[4] * Math.sin(a) + c[5] * Math.cos(a * 1.7)) / l / 1.25), r = 0.17 + 0.14 * id;
        return f - big * (0.55 + 0.6 * id) * g * S(0, 0.14, c[1] - c[0]) * (1 - S(r - 0.012, r + 0.03 + lean * big * 2.1 / P.len, d)); }
      default: { const u = (x * this.gx + y * this.gy + z * this.gz + N.n(x / 1900, y / 1900 + 5, z / 1900) * 700) / P.len, t = u - Math.floor(u), e = 0.45 + 0.55 * S(-0.3, 0.4, M.n(x / 2100, y / 2100 - 4, z / 2100)); return h + big * g * e * (t < 0.95 ? t / 0.95 : 1 - S(0.95, 1, t)); }      // scarp: land in leaning steps
    }
  }
  // The pattern of a world's idea (universe/idea.js, land.lay): a field that says how it runs over the globe, a cross section, and a rhythm. What lay there before
  // sinks to a quarter or less, but for the ranges. this.pat: 0 in the hollows .. 1 on top, this.on: how much of it there is here; skin() colours by them
  _lay(h, dx, dy, dz, x, y, z, cut) {
    const P = this.land.lay, N = this.N, M = this.M, B = this.lay.beat, n = B.length, g = this.on = S(0.34, 0.5, 0.5 + 0.55 * (this.slow ? this.slow[2] : this._where(x, y, z)) + P.much); this.pat = 0.5; if (g <= 0) return h;
    const mount = this.o.mount, low = P.base + (h - P.base) * (1 - g * P.calm * (1 - 0.9 * mount)), len = P.len; let v = 0;
    if (P.field === 'levels') {      // steps of an uneven rhythm, their edges wandering
      const T = P.deep * this.lay.sum, q = (h - P.base) * 1.5 + N.n(x / 900 + 3, y / 900, z / 900) * P.deep * 0.8 + (cut < 90 ? N.n(x / 170, y / 170, z / 170 + 8) * 5 : 0), k = Math.floor(q / T); let r = q - k * T, i = 0, b = 0; while (i < n - 1 && r > B[i] * P.deep) { r -= B[i] * P.deep; b += B[i] * P.deep; i++; }
      const st = B[i] * P.deep, f = r / st; this.pat = (i % 2 ? 0.25 : 0.75) + 0.2 * (f - 0.5); this.flat = 0.4 * g; return h + (P.base + (k * T + b + (S(0.86, 1, f) * 0.93 + f * 0.07) * st) / 1.5 - h) * g * (1 - 0.8 * mount);
    }
    const w = P.wob ? N.n(x / P.wlen + 7, y / P.wlen, z / P.wlen) * P.wob : 0;
    if (P.tiles) v = this._tile(P, B, n, dx, dy, dz, x, y, z, w, cut);
    else {
      let u = 0, f = 1, u2 = 0, mix = 0; const D = P.dir;
      switch (P.field) {
        case 'lines': u = (R_(this.R, dx * D[0] + dy * D[1] + dz * D[2]) + w) / len; break;
        case 'fan': case 'spiral': {      // from pole to pole, straight or turning; each line parts in two where there is room
          const a = dx * D[0] + dy * D[1] + dz * D[2], { E, F } = this.lay, p = dx * E[0] + dy * E[1] + dz * E[2], q = dx * F[0] + dy * F[1] + dz * F[2], s = Math.sqrt(Math.max(1e-9, p * p + q * q)), K = 6.283185307 * this.R * s, L = Math.max(0, Math.log2(K / (P.arms * len * Math.sqrt(1 + P.twist * P.twist)))), l = Math.floor(L), A = Math.atan2(q, p) / 6.283185307 + 0.5 + w / K + (P.twist ? P.twist * Math.log((1 + a) / s) / 6.283185307 : 0);
          u = A * P.arms * 2 ** l; mix = S(0.72, 1, L - l); if (mix > 0) u2 = u * 2; f = S(0.3, 0.9, K / (P.arms * len)); break; }
        case 'ponds': { const c = this.c; N.cell(x / P.size, y / P.size, z / P.size, c); u = (c[0] * P.size + w) / len; f = S(0, 0.14, c[1] - c[0]); break; }
        case 'iso': u = (M.n(x / P.size + 3, y / P.size, z / P.size) * P.size * 0.9 + w * 0.4) / len; break;
        case 'maze': { const k = 3.0 / len, X = (x + w) * k, Y = (y - w * 0.6) * k, Z = (z + w * 0.8) * k; u = 0.5 + 0.3333 * (Math.sin(X) * Math.cos(Y) + Math.sin(Y) * Math.cos(Z) + Math.sin(Z) * Math.cos(X)); u = u < 0 ? 0 : u > 0.9999 ? 0.9999 : u; break; }
        default: { const k = 6.283185307 / len; for (let i = 0; i < 6; i++) { const s = SIX[i]; u += Math.cos((x * s[0] + y * s[1] + z * s[2]) * k); } u = 0.5 + u * 0.13; u = u < 0 ? 0 : u > 0.9999 ? 0.9999 : u; }
      }
      const free = P.gap > 0.5 && P.edge !== 'cut' && P.edge !== 'bank' ? 1 : M.n(x / (len * 2.3), y / (len * 2.3) + 4, z / (len * 2.3));
      v = this._edge(P.edge, u, len, cut, P, B, n, free); if (mix > 0) v += (this._edge(P.edge, u2, len, cut, P, B, n, free) - v) * mix; v *= f;
      if (P.over) { const O = P.over, q = this._edge(P.edge, R_(this.R, dx * O.dir[0] + dy * O.dir[1] + dz * O.dir[2]) / O.len, O.len, cut, P, B, n, free); v = P.edge === 'cut' ? Math.min(v, q) : P.edge === 'blade' || P.edge === 'crest' ? Math.max(v, q) : v * q; }
      if (P.echo && cut < len / P.echo.n) v += this._edge(P.echo.edge, u * P.echo.n, len / P.echo.n, cut, P, BEATS.even, 1, 1) * P.echo.deep / P.deep * (1 - 0.6 * v);
    }
    this.pat = v < 0 ? 0 : v > 1 ? 1 : v; return low + P.deep * g * v * (1 - 0.6 * mount);
  }
  _edge(e, u, len, cut, P, B, n, free) {
    const k = Math.floor(u), t = u - k, i = k % n, a = B[i < 0 ? i + n : i], c = Math.abs(t - 0.5) * 2, far = S(len * 0.22, len * 0.45, cut); if (far >= 1) return MEAN[e] * (e === 'cut' ? 1 : a);
    const s = Math.min(0.4, Math.max(P.soft, cut * 0.7) * 2 / len), w = Math.max(P.wide, Math.min(0.4, cut * 1.6 / len)), hold = P.gap > 0.5 ? 1 : S(P.gap - 0.3, P.gap - 0.16, free + 0.12); let v = 0;
    switch (e) {
      case 'swell': v = a * (0.5 + 0.5 * Math.cos(3.14159265 * c)); break;
      case 'crest': v = a * Math.pow(1 - c, 1.6) * (0.35 + 0.65 * hold); break;
      case 'blade': v = a * hold * S(w + s, w - s, c); break;
      case 'cut': v = 1 - a * (1 - S(w - s, w + s + 0.42 * S(0.05, 0.5, free), c)); break;      // here and there a side leans back: the way in and out
      case 'bank': v = a * S(w + s + 0.35 * S(0.05, 0.5, free), w - s, c); break;
      case 'lean': v = a * (t < 0.93 ? t / 0.93 : 1 - S(0.93, 1, t)); break;
      case 'rib': { const q = c / (0.45 + P.wide); v = q < 1 ? a * hold * Math.sqrt(1 - q * q) : 0; break; }
      default: { const q = (1 - c) * 3.4, f = Math.floor(q); v = Math.min(1, (f + S(0.78, 1, q - f)) / 3) * a; }
    }
    return far > 0 ? v + (MEAN[e] * (e === 'cut' ? 1 : a) - v) * far : v;
  }
  // what one walks over (universe/idea.js smallOf). It comes and goes in patches, and none of it lies in the ranges
  _small(h, x, y, z, cut, mount) {
    const P = this.land.small, N = this.N, c = this.c, len = P.len, g = S(-0.25, 0.1, N.n(x / 620 + 9, y / 620, z / 620 - 4) + 0.1) * (1 - mount) * S(len * 0.4, len * 0.2, cut) * (this.land.sheet === undefined ? 1 : 1 - this.flat); if (g <= 0) return h;
    switch (P.kind) {
      case 'step': return h + (terrace(h, P.tall, 0.72) - h) * g;
      case 'furrow': { const t = this.land.lay?.over?.dir, u = (t ? x * t[0] + y * t[1] + z * t[2] : x * this.gx + y * this.gy + z * this.gz) / len + N.n(x / 140, y / 140 + 2, z / 140) * 90 / len; return h + P.tall * g * (0.5 - 0.5 * Math.cos(6.283185307 * u)); }
      case 'hummock': { N.cell(x / len, y / len, z / len, c); const q = c[0] / 0.5; return q < 1 ? h + P.tall * g * (0.4 + 0.6 * c[2]) * Math.sqrt(1 - q * q) * S(0, 0.12, c[1] - c[0]) : h; }
      case 'pock': { N.cell(x / len, y / len, z / len, c); const q = c[0] / (0.25 + 0.2 * c[2]); return q < 1.5 ? h + P.tall * g * (q < 1 ? q * q * 1.25 - 1 : 0.25 * S(1.5, 1, q)) * S(0, 0.12, c[1] - c[0]) : h; }
      default: { N.cell(x / len, y / len, z / len, c); const a = c[2] * 40; return h + P.tall * g * S(0.02, 0.09, c[1] - c[0]) * (c[2] + (c[3] * Math.cos(a) + c[4] * Math.sin(a)) * 0.9); }
    }
  }
  _tile(P, B, n, dx, dy, dz, x, y, z, w, cut) {
    const len = P.len, s = Math.min(0.4, Math.max(P.soft, cut * 0.7) * 2 / len); let id, rim, p, q, i = 0, j = 0;
    if (P.field === 'cells') { const c = this.c; this.N.cell((x + w) / len, (y + w * 0.7) / len, (z - w) / len, c); id = Math.round(c[2] * 255); p = c[3]; q = c[4] + c[5]; rim = P.edge === 'post' || P.edge === 'pit' ? Math.min(1, Math.max(c[0] * 2, 1.12 - (c[1] - c[0]) * 1.6)) : Math.max(0, 1 - (c[1] - c[0]) * 1.5); }
    else {      // squares, a whole number of them along each side of the cube the globe is made from
      const X = Math.abs(dx), Y = Math.abs(dy), Z = Math.abs(dz), f = X >= Y && X >= Z ? (dx > 0 ? 0 : 1) : Y >= Z ? (dy > 0 ? 2 : 3) : dz > 0 ? 4 : 5, a = f < 2 ? X : f < 4 ? Y : Z, u = (Math.atan((f < 2 ? dy : dx) / a) * 1.27323954 + 1) * 0.5 * P.count, v = (Math.atan((f < 4 ? dz : dy) / a) * 1.27323954 + 1) * 0.5 * P.count, T = this.N.p; i = Math.floor(u); j = Math.floor(v); p = u - i - 0.5; q = v - j - 0.5; id = T[T[T[i & 255] + (j & 255)] + f]; rim = P.round ? Math.hypot(p, q) * 2 : Math.max(Math.abs(p), Math.abs(q)) * 2;
    }
    const a = B[(P.beat === 'grow' || P.beat === 'pairs' ? i + j + (P.field === 'cells' ? id : 0) : id) % n], far = S(len * 0.22, len * 0.45, cut), lane = 0.93 - P.wide; let v = 0, mean = 0.5 * a;
    switch (P.edge) {
      case 'plate': v = (0.15 + 0.85 * a) * S(lane + s, lane - s, rim); break;
      case 'post': { const k = Math.max(P.wide * 1.5, Math.min(0.5, cut * 1.6 / len)); v = a > 0.3 ? a * S(k + s, k - s, rim) : 0; mean = 0.12; break; }
      case 'pit': { const l = Math.hypot(p, q) || 1, t = id * 0.7, k = 0.42 + P.wide; v = 1 - a * S(k + s + 0.5 * S(0.5, 0.95, (p * Math.cos(t) + q * Math.sin(t)) / l), k - s, rim); mean = 0.7; break; }
      case 'tilt': { const t = id * 0.7; v = S(lane + s, lane - s, rim) * Math.max(0.05, 0.3 + 0.35 * a + (p * Math.cos(t) + q * Math.sin(t)) * 0.8); break; }
      default: v = (i + j) & 1 ? (0.6 + 0.4 * a) * S(0.97 + s, 0.97 - s, rim) : 0; mean = 0.4;
    }
    return far > 0 ? v + (mean - v) * far : v;
  }
  // what makes one moon unlike another (universe/world.js scarOf)
  _lie(x, y, z, F, at) {      // the slow part of it: where it rules, and the long lines of cracks and ridges
    const P = this.land.scar, N = this.N, M = this.M, W = P.way; F[at] = M.n(x / 3900 + 51, y / 3900, z / 3900 - 17);
    if (P.kind === 'cracks') { F[at + 1] = M.n(x / P.len, y / P.len + 6, z / P.len); F[at + 2] = N.n(x / (P.len * 0.43) + 9, y / (P.len * 0.43), z / (P.len * 0.43)); }
    else if (P.kind === 'ridges') { F[at + 1] = (x * W[0] + y * W[1] + z * W[2] + N.n(x / 1900, y / 1900 + 5, z / 1900) * 640) / P.len; F[at + 2] = M.n(x / 1300, y / 1300 - 4, z / 1300); }
  }
  _scar(h, dx, dy, dz, x, y, z, cut) {
    const P = this.land.scar, N = this.N, M = this.M; let Q = this.slow, g = 0; if (P.kind && P.kind !== 'dust') { if (!Q) this._lie(x, y, z, Q = this.lie, 0); g = S(0.36, 0.56, 0.5 + 0.55 * Q[0] + P.much); }
    if (P.kind === 'dust') { const d = h - P.at, f = P.at + 0.5 * (d + Math.sqrt(d * d + 620)), k = this.flat = S(18, 4, f - P.at), r = 1 - Math.abs(M.n(x / 1150 + 3, y / 1150, z / 1150) + 0.25 * N.n(x / 260, y / 260 + 4, z / 260)); h = f + k * (S(0.9, 1, r) * 11 + 2.5 * N.n(x / 340, y / 340, z / 340 + 6)); }      // rims of drowned craters stand out of it, and it has settled in wrinkles
    else if (g > 0) switch (P.kind) {
      case 'cracks': { const q0 = Q[1], w = Math.max(P.wide, cut * 0.8), L = P.len * 0.62, q = Math.abs(q0) * L > w + 184 + 0.3 * L ? 1e9 : Math.abs(q0 + 0.22 * N.n(x / 420, y / 420, z / 420 + 4) + 0.03 * N.n(x / 90, y / 90 + 2, z / 90)) * P.len * 0.62, q2 = Math.abs(Q[2]) * P.len * 0.27; if (q > w + 184 && q2 > w * 0.4 + 86) break; const lean = 14 + 170 * S(0.05, 0.5, M.n(x / 700, y / 700, z / 700 + 11)); h -= g * (P.deep * (1 - S(w, w + lean, q)) + P.deep * 0.3 * (1 - S(w * 0.4, w * 0.4 + 12 + lean * 0.4, q2))); break; }      // here and there a side leans back: the way in and out
      case 'ridges': { const u = Q[1], t = u - Math.floor(u), c = 1 - Math.abs(2 * t - 1), hold = 0.35 + 0.65 * S(-0.35, 0.3, Q[2]); const far = S(P.len * 0.2, P.len * 0.4, cut); h += P.deep * g * hold * (0.4 * far + (1 - far) * (c ** 1.7 + 0.16 * S(P.len * 0.14, P.len * 0.07, cut) * S(0.75, 1, Math.abs(((u * 3.03) % 1 + 1) % 1 * 2 - 1)) * (1 - c))); break; }      // too fine for a mesh far away: even ground there, not a false grid
      default: { const r = N.ridge(x + 300, y, z, P.len, 5, cut); h += P.deep * g * S(0.16, 0.95, r) * (0.75 + 0.5 * r); }
    }
    for (const c of P.young) { const t = dx * c.d[0] + dy * c.d[1] + dz * c.d[2]; if (t < 0.7) continue; const d = Math.sqrt(Math.max(0, 2 - 2 * t)) * this.R / c.wide; if (d > 2.2) continue; const D = c.wide * 0.3, e = d * (1 + (cut < 60 ? 0.05 * N.n(x / 90, y / 90, z / 90 + 3) : 0)); h = e < 1 ? h + (S(0.12, 1, e) ** 1.25 * 1.28 - 1) * D : h + 0.28 * D * S(2.2, 1, e) ** 2.4; }
    return h;
  }
  // What young craters threw out, 0..1: many thin rays of uneven length, brightest at the rim, broken into streaks. ground.js draws the same rays for each point of
  // the picture, for the mesh is far too coarse for them; this is for the globe and the map
  _rays(dx, dy, dz) {
    let v = 0; const fr = (q) => q - Math.floor(q); for (const c of this.land.scar.young) {
      const D = Math.hypot(dx - c.d[0], dy - c.d[1], dz - c.d[2]) * this.R; if (D > c.reach) continue; const e = D / c.wide, l = Math.hypot(c.d[0], c.d[2]) || 1, A = Math.atan2((dy - c.d[1]) / l, (dx * c.d[2] - dz * c.d[0]) / l) / 6.28318 + 0.5; let s = S(0.72, 1, e) * Math.exp(-2.6 * Math.max(0, e - 1)) * 0.8;
      for (let i = 0; i < 2; i++) { const n = i ? 53 : 19, k = Math.min(n - 1, Math.floor(A * n)), h = fr(k * k * 0.1731 + k * 0.7549 + c.seed), g = fr(k * k * 0.3183 + k * 0.5698 + c.seed * 1.7), len = 1.5 + (c.reach / c.wide - 1.5) * (i ? 0.15 + 0.3 * h : 0.2 + 0.8 * h * h), f = Math.max(0, 1 - e / len), w = (i ? 0.02 : 0.035) * (0.6 + g) * (0.7 + 0.22 * e), y = Math.abs(fr(A * n) - 0.3 - 0.4 * g) / n * 6.28318 * e;
        s += S(0.8, 1.1, e) * f * f * (1 - S(w * 0.3, w + 0.12, y)) * Math.min(1, w / 0.1) * S(0.44, 0.58, 0.5 + 0.55 * this.N.n(e * 1.9, k * 1.37, c.seed) + 0.14 * f); }
      v = Math.max(v, s); } return Math.min(1, v);
  }
  // how much the colour of the other ground covers here, as the globe and the map draw it
  shows(dx, dy, dz) { const k = this.land.skin.kind; return k === OWN ? (this.mine?.show ?? this.mark) * (this.land.skin.shows ?? 0.8) : k === 8 ? this._rays(dx, dy, dz) * SHOWS[8] : S(0.42, 0.58, this.skin(dx, dy, dz)) * SHOWS[k]; }
  biome(dx, dy, dz) { return biomeAt(this, dx, dy, dz, this.o); }
  sample(dx, dy, dz, cut = 0, ask = false) {
    if (ask) biomeAt(this, dx, dy, dz, this.o);
    const R = this.R, L = this.land, N = this.N, M = this.M, o = this.o, x = dx * R, y = dy * R, z = dz * R, w = o.w; o.vein = 0; o.mount = 0;
    if (this.kind === 'moon') { this.flat = 0; let h = N.fbm(x, y, z, L.continent * 0.6, 4, cut) * 260 * L.relief + this._craters(x, y, z, cut); if (L.scar) h = this._scar(h, dx, dy, dz, x, y, z, cut); if (cut < 80) h += N.fbm(x, y, z, 130, 4, cut) * 7 * L.rough * (1 - 0.8 * this.flat); o.alt = h; o.moist = 0; o.high = S(-300, 400, h); o.veg = 0; o.patch = M.n(x / 420, y / 420, z / 420) * 0.5 + 0.5; for (let i = 0; i < 8; i++) w[i] = 0; return o; }
    if (this.kind === 'silent' || this.kind === 'one') { const h = N.fbm(x, y, z, 1600, 3, cut) * 0.9 + (cut < 60 ? N.fbm(x, y, z, 60, 2, cut) * 0.10 : 0) - 0.17; o.alt = h; o.moist = 1; o.high = 0.2; o.veg = 0; o.patch = 0.5; for (let i = 0; i < 8; i++) w[i] = 0; return o; }
    // the largest shapes, and where each landform rules
    const Q = this.slow, cont = Q ? Q[0] : N.fbm(x, y, z, L.continent, 4, cut); let h = cont * 330 * L.relief + 25, sum = 0;
    for (let i = 0; i < 8; i++) { const f = this.forms[i]; if (f < 0.04) { w[i] = 0; continue; } const m = 0.5 + 0.5 * (Q ? Q[3 + i] : this._rules(i, x, y, z)); let v = f * (0.18 + 1.6 * m * m); v = v * v * v; w[i] = v; sum += v; }
    for (let i = 0; i < 8; i++) if (w[i] > 0) { w[i] /= sum; if (w[i] < 0.03) w[i] = 0; else h += w[i] * this._form(i, x, y, z, cut) * L.relief * this.form; }
    // ranges: every world has some, somewhere
    const mk = S(0.12, 0.55, (Q ? Q[1] : M.fbm(x + 777, y, z, 8800 * this.wide, 2, cut)) + 0.12 * (this.forms[STILL] + this.forms[GLASS] + this.forms[SPARK])) * this.range; o.mount = mk;
    if (mk > 0.01) h += mk * N.ridge(x, y, z, 3100 * this.wide, 6, cut) * 820 * L.relief * (this.tall === 1 ? 1 : this.tall * (1 + 0.154 * S(0.15, 0.45, M.n(x / 5200 + 23, y / 5200, z / 5200 - 41))));      // on large worlds a few peaks stand higher still, or outlines get flat
    this.flat = this.sand = this.mark = 0; if (L.shape) h = this._shape(h, x, y, z, cut); else if (L.lay) h = this._lay(h, dx, dy, dz, x, y, z, cut); if (this.own) h = this.own(this, h, x, y, z, cut);      // the landform of its type (src/types)
    if (this.great) h = this._great(h, dx, dy, dz, x, y, z, cut);
    if (L.craters > 0.1) h += this._craters(x, y, z, Math.max(cut, 300)) * L.craters * 0.7;
    if (cut < 160) h += (N.fbm(x, y, z, 170, 5, cut, 0.46) * 11 + (mk > 0.05 ? mk * N.fbm(x, y, z, 90, 3, cut) * 9 : 0)) * L.rough * (this.kind === 'dark' ? 0.5 : 1) * (1 - (L.sheet === undefined ? 0.96 : 0.983) * this.flat);
    if (L.small && cut < L.small.len * 0.4) h = this._small(h, x, y, z, cut, mk);
    if (L.sheet !== undefined && h < L.sheet - 0.4) h = L.sheet - 0.4;
    if (L.sea !== null) { const d = h - L.sea, a = Math.abs(d); if (a < 16) h = L.sea + d * (0.3 + 0.7 * S(0, 16, a)); }      // beaches and shallows
    o.alt = h; const above = L.sea !== null ? h - L.sea : h + 60;
    const F = this.wash, wet = this.world.wet, mo = 0.5 + 0.75 * (F ? F[0] : M.fbm(x, y - 555, z, 2600, 3, cut)); o.moist = Math.max(0, Math.min(1, wet * 0.75 + (mo - 0.5) * 0.9 + (above < 40 ? 0.12 : 0) - above / 2600));
    o.high = S(-20, 760 * L.relief * this.tall, above); o.patch = 0.5 + 0.5 * (F ? F[3] : this.patches(dx, dy, dz));
    o.veg = this.kind === 'dark' ? 0.12 : Math.max(0, Math.min(1, (this.world.life * 1.15 + o.moist * 0.35 - 0.12) * (1 - S(0.55, 0.95, o.high)) * (0.45 + 0.8 * S(0.22, 0.66, o.patch * 0.6 + mo * 0.4))));
    if (this.sand) o.veg *= 1 - 0.8 * this.sand; if (L.sheet !== undefined) o.veg *= S(0.05, 0.6, h - L.sheet);      // nothing stands in the thin water
    if (L.veins && cut < 400) { const v = Math.abs(M.n(x / 210, y / 210, z / 210) + 0.4 * M.n(x / 64, y / 64, z / 64 + 4)), g = S(0.22, 0.6, 0.5 + 0.5 * M.n(x / 1900, y / 1900 + 7, z / 1900)); o.vein = S(0.045, 0.0, v) * g; }
    return o;
  }
  // What only colours the ground and changes slowly: moisture, the other ground, the edge of the poles, patches. Whoever asks for a whole piece of
  // ground (build.js) asks this at every fourth point, fills in what lies between, and hands it to sample(), skin() and cap() as this.wash
  washes(dx, dy, dz, cut, F, at) {
    const R = this.R, M = this.M, x = dx * R, y = dy * R, z = dz * R, K = this.land.skin; F[at] = this.kind === 'land' || this.kind === 'dark' ? M.fbm(x, y - 555, z, 2600, 3, cut) : 0;
    F[at + 1] = K && K.kind && K.kind !== 8 && K.kind !== OWN && this.land.scar?.kind !== 'dust' ? this._other(x, y, z) : 0; F[at + 2] = this._nearPole(dx, dy, dz) ? M.fbm(x + 900, y, z, 7000, 3) : 0;
  }
  // and what of the heights changes slowly, as this.slow: the largest shapes, the ranges, where the great shape lies and where each landform rules. Near the eye the mesh lies a centimetre off at most
  slows(dx, dy, dz, cut, F, at) {
    if (this.kind === 'moon') return this._lie(dx * this.R, dy * this.R, dz * this.R, F, at);
    const R = this.R, L = this.land, M = this.M, x = dx * R, y = dy * R, z = dz * R; F[at] = this.N.fbm(x, y, z, L.continent, 4, cut); F[at + 1] = M.fbm(x + 777, y, z, 8800 * this.wide, 2, cut); F[at + 2] = L.shape || L.lay ? this._where(x, y, z) : 0;
    for (let i = 0; i < 8; i++) F[at + 3 + i] = this.forms[i] < 0.04 ? 0 : this._rules(i, x, y, z);
  }
  _where(x, y, z) { return this.M.n(x / 6200 + 51, y / 6200, z / 6200 - 17); }
  _rules(i, x, y, z) { return this.M.n(x / 4300 + i * 31.7, y / 4300 - i * 12.3, z / 4300 + i * 7.1); }
  patches(dx, dy, dz) { const R = this.R; return this.M.n(dx * R / 340 + 3.3, dy * R / 340, dz * R / 340 - 8.8); }
  _other(x, y, z) { return 0.62 * this.M.fbm(x + 4100, y, z, this.kind === 'moon' ? 6000 : 9500, 1) + 0.36 * this.M.fbm(x + 4100, y, z, 1900, 2); }
  _nearPole(dx, dy, dz) { const at = this.land.cap, A = this.world.axis; return at !== undefined && Math.abs(dx * A[0] + dy * A[1] + dz * A[2]) > at - 0.28; }
  // how much of the other ground lies here, 0..1, asked right after sample() of the same place. The border is drawn finer in ground.js
  skin(dx, dy, dz) {
    const K = this.land.skin, o = this.o, R = this.R; if (!K || !K.kind || K.kind === 8) return 0; if (K.kind === OWN) return this.mark; if (this.land.scar?.kind === 'dust') return this.flat; const n = 0.5 + (this.wash ? this.wash[1] : this._other(dx * R, dy * R, dz * R)), low = 1 - S(0.02, 0.4, o.high);
    if (this.land.shape?.kind === 'pan') return Math.max(this.flat, 0);
    if (this.sand > 0) return Math.min(1, 0.35 + 0.65 * this.sand);
    if (K.side && this.on > 0) { const v = 0.5 + ((this.pat - (K.side > 0 ? 0.62 : 0.3)) * K.side * 1.7 + (n - 0.5) * 1.1) * this.on + (n - 0.62) * 2 * (1 - this.on); return v < 0 ? 0 : v > 1 ? 1 : v; }      // the pattern of the land in two colours: on what stands up, or in what lies low
    return Math.max(0, Math.min(1, 0.5 + (n * 0.62 + (K.at < 0 ? low : K.at > 0 ? 1 - low * 0.9 : 0.5) * 0.38 - K.cut) * 3.6 - (K.kind === 1 || K.kind === 4 ? o.veg * 0.3 : 0)));
  }
  // the white of the poles: over one half inside. Its border wanders, and is drawn finer in ground.js
  cap(dx, dy, dz) {
    const at = this.land.cap; if (at === undefined) return 0; const A = this.world.axis, s = Math.abs(dx * A[0] + dy * A[1] + dz * A[2]); if (s < at - 0.26) return 0; const R = this.R;
    const v = 0.5 + (s - at + (this.wash ? this.wash[2] : this.M.fbm(dx * R + 900, dy * R, dz * R, 7000, 3)) * 0.19) * 9; return v < 0 ? 0 : v > 1 ? 1 : v;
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
