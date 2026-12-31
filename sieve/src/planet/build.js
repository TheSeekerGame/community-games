// What the workers do: ground meshes, the plants that stand on them, and height maps.
import { Terrain, rocky, steepRock } from './terrain.js';
import { dirOf, faceOf } from './cube.js';
import { hash2, hash4, unit } from '../core/hash.js';
import { Edges } from './edges.js';
import { firstOld } from '../universe/types.js';
import { biomesOf, biomeAt } from './biomes.js';
import { coatAt } from './coats.js';
import { stand, hollow, stripe, ringed, trail, grassOf } from './stands.js';
import { Sowing } from './sowing.js';

export const GRID = 32;                                        // quads along a chunk
const V = GRID + 1, W = V + 4, SK = 4 * GRID;                  // vertices along a side, with a border of two, skirt vertices
export const VERTS = V * V + SK;
const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };

const between = (N, i, j) => {                                  // a value at (i, j) out of a net of them (Builder._washes)
  const { every, k, w, L, F } = N, x = i / every, y = j / every, p = Math.floor(x), q = Math.floor(y), u = x - p, v = y - q, o = (q * w + p) * k, dx = u ? k : 0, dy = v ? w * k : 0;
  for (let t = o, e = 0; e < k; e++, t++) { const a = L[t], c = L[t + dy], b = a + (L[t + dx] - a) * u; F[e] = b + (c + (L[t + dy + dx] - c) * u - b) * v; } return F;
};
let IDX = null;
export function indices() {                                    // shared by every chunk
  if (IDX) return IDX; const a = []; const at = (i, j) => j * V + i;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), s = at(i, j + 1); if ((i + j) & 1) a.push(p, q, s, q, r, s); else a.push(p, q, r, p, r, s); }
  const edge = []; for (let i = 0; i < GRID; i++) edge.push(at(i, 0)); for (let j = 0; j < GRID; j++) edge.push(at(GRID, j)); for (let i = GRID; i > 0; i--) edge.push(at(i, GRID)); for (let j = GRID; j > 0; j--) edge.push(at(0, j));
  for (let k = 0; k < SK; k++) { const n = (k + 1) % SK, e0 = edge[k], e1 = edge[n], s0 = V * V + k, s1 = V * V + n; a.push(e0, s0, e1, e1, s0, s1); }
  return (IDX = { index: new Uint16Array(a), edge });
}

// where the tufts of the carpet stand (planet.js _cover): one in each square of a field, somewhere in it. In a shuffled order, so drawing fewer thins the whole carpet evenly
export function tufts(reach, step) {
  const n = Math.floor(reach * 2 / step), a = new Float32Array(n * n * 4), P = new Uint32Array(n * n); let s = 12345; for (let i = 0; i < P.length; i++) P[i] = i; for (let i = P.length - 1; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = s % (i + 1), t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let k = 0; k < P.length; k++) { const i = P[k] % n, j = Math.floor(P[k] / n), h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, q = Math.sin(i * 269.5 + j * 183.3) * 43758.5453, o = k * 4; a[o] = (i + (h - Math.floor(h))) * step; a[o + 1] = (j + (q - Math.floor(q))) * step; a[o + 2] = h - Math.floor(h); a[o + 3] = q - Math.floor(q); } return a;
}

export class Builder {
  constructor(world, eco) {
    this.world = world; this.T = new Terrain(world); this.d = [0, 0, 0]; this.pos = new Float64Array(W * W * 3); this.alt = new Float32Array(W * W); this.info = new Float32Array(W * W * 6); this.caps = new Float32Array(W * W); this.steep = new Float32Array(W * W); this.eco = eco;
    const p = world.pal; this.pal = [p.g0, p.g1, p.rock, p.sand, p.f0, p.f1, p.snow, p.water, p.bark]; indices(); this.E = new Edges(this.T, eco); this.bios = biomesOf(world).length > 0; this.b = {}; this.st = { dens: 1, grow: 1 }; this.bald = this.pool = 0; this.herds = this.bios && !!eco?.fauna?.some((s) => s.role === 'grazer' && s.veil < 0); this.coat = null; this._c = {}; this.S = new Sowing(this.T); this.f = [0, 0, 0];
  }
  // what changes slowly over a piece of ground is asked at some of its points only (terrain.js washes, slows, patches): every fourth, every second, or all of
  // them, by how far apart they lie. The points kept are the same for the piece next door, so there is no seam
  _washes(face, n, ix, iy, step, cut) {
    const T = this.T, kind = T.kind, land = kind === 'land' || kind === 'dark', d = [0, 0, 0], net = (every, k, f) => { if (every < 2) return null; const w = 40 / every + 1, L = new Float32Array(w * w * k); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { dirOf(face, ((ix + (i * every - 4) / GRID) / n) * 2 - 1, ((iy + (j * every - 4) / GRID) / n) * 2 - 1, d); f(L, (j * w + i) * k); } return { every, k, w, L, F: new Float64Array(k) }; };
    T.wash = T.slow = null; this.nets = { cut, land, wash: net(step < 20 ? 4 : step < 100 ? 2 : 1, 3, (L, o) => T.washes(d[0], d[1], d[2], cut, L, o)), patch: land ? net(step < 5.5 ? 4 : step < 11 ? 2 : 1, 1, (L, o) => { L[o] = T.patches(d[0], d[1], d[2]); }) : null, slow: land || T.lie ? net(step < 5.5 ? 4 : step < 50 ? 2 : 1, land ? 11 : 3, (L, o) => T.slows(d[0], d[1], d[2], cut, L, o)) : null, F: new Float64Array(4) };
  }
  _wash(i, j, d) {
    const A = this.nets, T = this.T, F = A.F; if (A.wash) { const w = between(A.wash, i + 2, j + 2); F[0] = w[0]; F[1] = w[1]; F[2] = w[2]; } else T.washes(d[0], d[1], d[2], A.cut, F, 0);
    if (A.land) F[3] = A.patch ? between(A.patch, i + 2, j + 2)[0] : T.patches(d[0], d[1], d[2]); T.wash = F; T.slow = A.slow ? between(A.slow, i + 2, j + 2) : null;
  }
  chunk(face, level, ix, iy) {
    const n = 2 ** level, T = this.T, R = T.R, size = (Math.PI / 2) * R / n, step = size / GRID, cut = step * 1.7, P = this.pos, AL = this.alt, I = this.info, d = this.d, skin = !!this.world.land.skin?.kind;
    this._washes(face, n, ix, iy, step, cut);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const u = ((ix + (i - 2) / GRID) / n) * 2 - 1, v = ((iy + (j - 2) / GRID) / n) * 2 - 1; dirOf(face, u, v, d); this._wash(i, j, d); const o = T.sample(d[0], d[1], d[2], cut), r = R + o.alt, k = j * W + i; P[k * 3] = d[0] * r; P[k * 3 + 1] = d[1] * r; P[k * 3 + 2] = d[2] * r; AL[k] = o.alt; I[k * 6] = o.moist; I[k * 6 + 1] = o.high; I[k * 6 + 2] = o.veg; I[k * 6 + 3] = o.patch; I[k * 6 + 4] = skin ? T.skin(d[0], d[1], d[2]) : o.vein; I[k * 6 + 5] = o.mount; this.caps[k] = T.cap(d[0], d[1], d[2]); }
    T.wash = T.slow = null;
    const mid = (W >> 1) * W + (W >> 1), C = [P[mid * 3], P[mid * 3 + 1], P[mid * 3 + 2]];
    const pos = new Float32Array(VERTS * 4), nor = new Int8Array(VERTS * 4), col = new Uint8Array(VERTS * 4), more = new Uint8Array(VERTS * 4), K = this.steep; let lo = 1e9, hi = -1e9, rad = 0;
    const midLen = (a, b) => Math.hypot(P[a * 3] + P[b * 3], P[a * 3 + 1] + P[b * 3 + 1], P[a * 3 + 2] + P[b * 3 + 2]) / 2;
    // how steep, not at the point but about it, the steepest counting most: so the border of rock and snow (ground.js) runs over the even ground beside a
    // cliff, and not across the long squares of the cliff itself, where it had one tooth for each of them. And whether it lies higher or lower than what is about it
    for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i, a = (k - 1) * 3, b = (k + 1) * 3, c = (k - W) * 3, e = (k + W) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[e] - P[c], vy = P[e + 1] - P[c + 1], vz = P[e + 2] - P[c + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2]; K[k] = 1 - (nx * x + ny * y + nz * z) / Math.sqrt((nx * nx + ny * ny + nz * nz) * (x * x + y * y + z * z)); K[k] *= K[k]; K[k] *= K[k]; }
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const q = j * V + i, k = (j + 2) * W + i + 2, a = k - 1, b = k + 1, c = k - W, e = k + W;
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[e * 3] - P[c * 3], vy = P[e * 3 + 1] - P[c * 3 + 1], vz = P[e * 3 + 2] - P[c * 3 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], r = Math.hypot(x, y, z);
      pos[q * 4] = x - C[0]; pos[q * 4 + 1] = y - C[1]; pos[q * 4 + 2] = z - C[2]; const oi = i & 1, oj = j & 1; let m = 0;      // where the coarser mesh would have this point
      if (oi && oj) m = (((i >> 1) + (j >> 1)) & 1 ? midLen(k - W + 1, k + W - 1) : midLen(k - W - 1, k + W + 1)) - r; else if (oi) m = midLen(a, b) - r; else if (oj) m = midLen(c, e) - r;
      pos[q * 4 + 3] = m; nor[q * 4] = nx * 127; nor[q * 4 + 1] = ny * 127; nor[q * 4 + 2] = nz * 127;
      more[q * 4] = Math.sqrt(Math.sqrt((K[k] * 4 + (K[a] + K[b] + K[c] + K[e]) * 2 + K[a - W] + K[b - W] + K[a + W] + K[b + W]) / 16)) * 255; more[q * 4 + 1] = Math.max(0, Math.min(255, 127.5 + (AL[k] - (AL[k - 2] + AL[k + 2] + AL[k - 2 * W] + AL[k + 2 * W]) / 4) / step * 110));
      more[q * 4 + 2] = this.caps[k] * 255;
      if (this.bios) this._coat(x / r, y / r, z / r, step); this._color(k, col, nor, q); lo = Math.min(lo, AL[k]); hi = Math.max(hi, AL[k]); rad = Math.max(rad, Math.hypot(pos[q * 4], pos[q * 4 + 1], pos[q * 4 + 2]));
    }
    const drop = Math.min(step * 2.5, size * 0.08) + step * step / (8 * R) * 4;
    indices().edge.forEach((q, k) => { const s = V * V + k, x = pos[q * 4] + C[0], y = pos[q * 4 + 1] + C[1], z = pos[q * 4 + 2] + C[2], r = Math.hypot(x, y, z), f = 1 - drop / r; pos[s * 4] = x * f - C[0]; pos[s * 4 + 1] = y * f - C[1]; pos[s * 4 + 2] = z * f - C[2]; pos[s * 4 + 3] = pos[q * 4 + 3]; for (let t = 0; t < 4; t++) { nor[s * 4 + t] = nor[q * 4 + t]; col[s * 4 + t] = col[q * 4 + t]; more[s * 4 + t] = more[q * 4 + t]; } });
    return { center: C, radius: rad + drop, lo, hi, size, pos, nor, col, more };
  }
  // whose colours lie here, before _color() of the same place
  // step: how fine the mesh is, for what is narrow: bald, the bare soil of paths, rings and the rows between bushes; pool, the wet hollows of a fen
  _coat(x, y, z, step = 99) {
    if (!this.bios) { this.coat = null; return; } const b = biomeAt(this.T, x, y, z, this.b), T = this.T, R = T.R; this.coat = coatAt(this.world, b, this._c); this.bald = this.pool = 0; if (step > 5 || !this.coat?.leaf) return; const X = x * R, Y = y * R, Z = z * R, k = b.edge > 0 ? 1 - 0.5 * b.edge : 1, p = grassOf(b.bio);
    if (b.bio === 'thorn') this.bald = 0.5 * k * (1 - stripe(T, X, Y, Z)); else if (b.bio === 'fen') this.pool = k * S(0.16, 0.3, T.M.n(X / 27, Y / 27, Z / 27 + 6) + 0.5 * T.M.n(X / 90 + 2, Y / 90, Z / 90)); else if (p[0] > 0.3 && step < 3) this.bald = k * Math.max(p[1] ? ringed(T, X, Y, Z) : 0, this.herds ? 0.8 * trail(T, X, Y, Z, 0.9) : 0);
  }
  // up: only for those who draw it without ground.js (caves/build.js); then rock and snow are in the colour as well
  _color(k, col, nor, q, up = 2) {
    const I = this.info, p = this.pal, w = this.world, moist = I[k * 6], high = I[k * 6 + 1], veg = I[k * 6 + 2], patch = I[k * 6 + 3], vein = I[k * 6 + 4], sea = this.T.sea, alt = this.alt[k], above = sea === null ? 99 : alt - sea; let r, g, b, gloss = 0.03;
    const mixc = (c, t) => { r += (c[0] - r) * t; g += (c[1] - g) * t; b += (c[2] - b) * t; };
    const t = S(0.2, 0.8, high * 0.75 + patch * 0.45), K = this.coat; if (K) { [r, g, b] = K.low; mixc(K.high, t); if (K.leaf) mixc(K.leaf, veg * K.much * 0.8); else mixc(p[8], S(0.55, 0.95, moist) * 0.28); } else { [r, g, b] = p[0]; mixc(p[1], t); mixc(p[8], S(0.55, 0.95, moist) * 0.28); }
    if (K && this.bald > 0) { mixc(p[3], this.bald * 0.55); mixc(p[8], this.bald * 0.25); } if (K && this.pool > 0) { mixc(p[8], this.pool * 0.45); mixc(p[7], this.pool * 0.4); gloss = 0.42 * this.pool; }
    if (!K || !K.leaf) mixc(patch > 0.5 ? p[5] : p[4], veg * (0.22 + 0.34 * S(0.3, 0.7, moist)));                 // a far forest is a colour
    if (sea !== null) { mixc(p[3], S(5, 0.5, above) * 0.85); if (above < 0.4) { const u = S(0.4, -26, above); mixc(p[7], 0.2 + u * 0.55); gloss = 0.35 * (1 - u); } }
    gloss += moist > 0.7 ? (moist - 0.7) * 0.25 : 0;                                            // bare rock and snow: ground.js, per pixel
    if (up < 2) { const slope = 1 - up, snow = w.land.snow - (patch - 0.5) * 180; mixc(p[2], S(0.13, 0.3, slope)); if (w.kind === 'land') mixc(p[6], S(snow - 40, snow + 60, alt - (sea ?? 0)) * S(0.42, 0.2, slope)); }
    const sh = 0.9 + 0.2 * patch; r *= sh; g *= sh; b *= sh; if (w.kind === 'dark') gloss = 0.4; if (w.kind === 'silent') gloss = 0.3;
    col[q * 4] = Math.sqrt(Math.min(1, Math.max(0, r))) * 255; col[q * 4 + 1] = Math.sqrt(Math.min(1, Math.max(0, g))) * 255; col[q * 4 + 2] = Math.sqrt(Math.min(1, Math.max(0, b))) * 255; col[q * 4 + 3] = vein * 255; nor[q * 4 + 3] = Math.min(1, gloss) * 127;
  }
  // The shape of a wood: how large a tree grows at a place, 0 for none. Tall in the middle, low and thin at the rim, with clearings; and far outside, now and then, a single
  // old one. pt: how much the place is to the liking of the kind. Only sizes and who is left out: where a tree stands and its name in a save stay as they were
  _wood(s, x, y, z, pt) {
    const p = s.niche.patch, w = S(p - 0.1, p + 0.34, pt); if (w < 0.25) return 0.5 + 0.9 * w; const k = s.id % 97, c = S(0.3, 0.46, this.T.M.n(x / 92 + k, y / 92, z / 92)) * S(0.25, 0.6, w); return c > 0.6 ? 0 : (0.5 + 0.92 * w) * (1 - 0.6 * c);
  }
  // What kinds of edges a node can have at all, from 36 heights in it, so that nobody looks for a cliff on a plain: [the highest step between two of them, lowest, highest]
  _lay(face, n, ix, iy) {
    const T = this.T, d = this.d, A = this.lay || (this.lay = new Float32Array(36)); let step = 0, lo = 1e9, hi = -1e9; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { dirOf(face, (ix + i / 5) / n * 2 - 1, (iy + j / 5) / n * 2 - 1, d); const a = T.sample(d[0], d[1], d[2]).alt; A[j * 6 + i] = a; if (a < lo) lo = a; if (a > hi) hi = a; if (i) step = Math.max(step, Math.abs(a - A[j * 6 + i - 1])); if (j) step = Math.max(step, Math.abs(a - A[(j - 1) * 6 + i])); } return [step, lo, hi];
  }
  // The plants of the edges (life/edge.js), spec.niche.at:
  //   rim     in a belt where a wood ends and round its clearings, turned to the open      brink  in water to the knee, of the sea or of a mirror pan
  //   cliff   out of a joint in a wall of rock, turned down it (niche.hangs: how much of it hangs below its root)      high  on level ground above the woods      pole  where the white of the poles lies
  _edge(face, n, ix, iy, s, h0, count, C, lay) {
    const T = this.T, R = T.R, N = s.niche, at = N.at, d = [0, 0, 0], buf = new Float32Array(count * 8), sheet = this.world.land.sheet, level = T.sea ?? sheet ?? null; let m = 0; if (at === 'cliff' ? lay[0] < 10 : at === 'brink' ? level === null || lay[1] > level || lay[2] < level - 6 : at === 'high' ? lay[2] - (T.sea ?? -60) < 300 * this.world.land.relief : false) return buf.subarray(0, 0);
    for (let i = 0; i < count; i++) {
      const h = hash2(h0, i + 1), pick = unit(hash2(h, 5)); dirOf(face, ((ix + unit(h)) / n) * 2 - 1, ((iy + unit(hash2(h, 77))) / n) * 2 - 1, d); const x = d[0], y = d[1], z = d[2]; let w = 1, yaw = null, lift = 0;
      const pt = T.M.fbm(x * R + (s.id % 9973), y * R, z * R + (s.id % 7919), N.scale, 2) * 0.9 + 0.5; if ((w = S(N.patch - 0.06, N.patch + 0.1, pt)) < pick) continue;      // in groups
      if (at === 'rim') { w = this.E.wood(x, y, z); if (pick > S(0.12, 0.24, w) * S(0.66, 0.42, w)) continue; }
      if (at === 'pole' && T.cap(x, y, z) < 0.56) continue;
      const o = T.sample(x, y, z), alt = o.alt, high = o.high, above = T.sea === null ? 50 : alt - T.sea; if (at === 'brink') { if (alt > level - 0.12 || alt < level - N.wade || (this.world.land.cap !== undefined && T.cap(x, y, z) > 0.4)) continue; if (N.afloat) lift = level - alt - 0.03; } else if (above < 1.2 || (sheet !== undefined && alt < sheet + 0.3)) continue;
      const bed = at === 'cliff' ? this.E.bed(x, y, z, alt) : 0; if (at === 'cliff' && unit(hash2(Math.round(bed), s.id)) > 0.42) continue;
      if (at === 'high' && (high < N.high[0] || high > N.high[1])) continue; if (at === 'rim' && (yaw = this.E.wood(x, y, z, o) > 0.1 ? this.E.out(x, y, z) : null) === null) continue;
      this.E.axes(x, y, z); const { e, f } = this.E, k = 1.6 / R, a1 = T.alt([x + e[0] * k, y + e[1] * k, z + e[2] * k]) - alt, a2 = T.alt([x + f[0] * k, y + f[1] * k, z + f[2] * k]) - alt, sl = Math.hypot(a1, a2) / 1.6;
      const g = unit(hash2(h, 9)), big = at === 'cliff' ? 0.45 + 1.15 * g ** 3 : 0.66 + 0.6 * g * g + 0.12 * w; let foot = 0;
      if (at === 'cliff') {      // rooted in a joint between two beds, and only in some of the joints: along the wall to the nearest
        if (sl < N.steep || sl > N.slope) continue; const tall = s.size * big, q = 1 / (1.6 * sl), up = [0, 1, 2].map((j) => (e[j] * a1 + f[j] * a2) * q), p = [x, y, z], go = (m) => { const c = m / sl / R; return T.alt([p[0] + up[0] * c, p[1] + up[1] * c, p[2] + up[2] * c]); }; let a = alt, b = bed; const k = Math.round(b);
        for (let j = 0; j < 3; j++) { const rise = Math.max(-4, Math.min(4, (k - b) / Math.max(0.08, (this.E.bed(p[0], p[1], p[2], a + 0.3) - b) / 0.3))), c = rise / sl / R; for (let l = 0; l < 3; l++) p[l] += up[l] * c; const l = Math.hypot(p[0], p[1], p[2]); for (let i = 0; i < 3; i++) p[i] /= l; a = T.alt(p); b = this.E.bed(p[0], p[1], p[2], a); }
        if (Math.abs(b - k) > 0.12 || go(1.5) - a < 0.9 || a - go(-tall * N.hangs - 0.6) < tall * N.hangs * 0.8 + 0.4) continue; for (let l = 0; l < 3; l++) d[l] = p[l]; lift = a - alt; foot = tall * N.hangs; yaw = Math.atan2(a1, -a2);
      }
      else if (sl > N.slope) continue;
      const r = R + alt + lift - (at === 'cliff' ? foot : lift ? 0 : Math.min(0.4, sl * s.size * 0.12)), b = m * 8; buf[b] = d[0] * r - C[0]; buf[b + 1] = d[1] * r - C[1]; buf[b + 2] = d[2] * r - C[2]; buf[b + 3] = big; buf[b + 4] = yaw === null ? (at === 'high' ? this.world.air.windDir : unit(hash2(h, 11)) * 6.2832) : yaw + (unit(hash2(h, 11)) - 0.5) * (at === 'cliff' ? 0.2 : 0.5); buf[b + 5] = unit(hash2(h, 13)); buf[b + 6] = unit(hash2(h, 15)); buf[b + 7] = i; m++;
    }
    return buf.slice(0, m * 8);
  }
  // toward the end of where they can live, high up and at the poles, trees are low and few, less so where the white is wide
  _hard(s, o, x, y, z) { const L = this.world.land; return L.edges ? Math.max(0.36, (1 - 0.6 * S(0.5, 1, o.high / s.niche.high[1])) * (L.cap === undefined ? 1 : 1 - (L.cap < 0.86 ? 0.34 : 0.55) * S(0.25, 0.75, this.T.cap(x, y, z)))) : 1; }
  // niche.stand: not strewn, but where the landform of the type says (own.js, T.mine.stand)
  // niche.own [lo, hi]: only where the landform of the type has set T.mark between these. hover [lo, hi]: so many meters over the ground. way: all turned with the wind, give or take so many radians; where the landform of the type sets T.turn, that way instead
  // spec.bio { id: 0..1 }: how much of it grows in which biome or region, by whose plants stand there (biomes.js here). Nowhere else; without it everywhere
  // plants of one class standing on one node: for each species a Float32Array of 8 per plant: x y z (from the node's centre) scale, yaw tint hash slot
  scatter(face, level, ix, iy, species) {
    const n = 2 ** level, T = this.T, R = T.R, size = (Math.PI / 2) * R / n, ha = size * size / 1e4, d = [0, 0, 0], e = [0, 0, 0], sea = T.sea, C = [0, 0, 0], out = [], woods = !firstOld(this.world), wind = this.world.air.windDir;      // at the first sun they stay as everybody knows them
    dirOf(face, (ix + 0.5) / n * 2 - 1, (iy + 0.5) / n * 2 - 1, d); const a0 = T.sample(d[0], d[1], d[2]).alt; for (let i = 0; i < 3; i++) C[i] = d[i] * (R + a0);
    const seed = hash4(this.world.seed, face * 32 + level, ix, iy), lay = species.some((s) => s.niche.at) ? this._lay(face, n, ix, iy) : null;
    // far from every border the whole node lies in one biome, and who does not belong there is not asked about at all
    const X = [];      // where large ones stand already (law.gap)
    const only = this.bios && biomeAt(T, d[0], d[1], d[2], this.b).gap > size * 0.9 + 8 ? this.b.here : null;
    species.forEach((s) => {      // (N.hardy: grows as thick on poor ground as on good)
      const h0 = hash2(seed, s.id), N = s.niche, bio = this.bios ? s.bio : null, law = bio && N.law; if (N.stand) { out.push(T.mine.stand(N.stand, face, n, ix, iy, C)); return; } if (bio && only !== null && !bio[only]) { out.push(new Float32Array(0)); return; } const geo = N.geo && (this.world.kind === 'land' || this.world.kind === 'dark') ? N.geo : null; const sow = N.sow && !N.at ? this.S : null; let want = (sow ? sow.set(s) : s.per * (geo ? geo[1] : 1)) * ha; let count = Math.floor(want) + (unit(h0) < want % 1 ? 1 : 0); count = Math.min(count, 900); if (N.at) { out.push(this._edge(face, n, ix, iy, s, h0, count, C, lay)); return; } const buf = new Float32Array(count * 8); let m = 0;
      for (let i = 0; i < count; i++) {
        const h = hash2(h0, i + 1), hb = hash2(h, 77), u = ((ix + unit(h)) / n) * 2 - 1, v = ((iy + unit(hb)) / n) * 2 - 1; dirOf(face, u, v, d); if (bio) { const k = bio[only ?? biomeAt(T, d[0], d[1], d[2], this.b).here] || 0; if (k < 1 && unit(hash2(h, 31)) >= k) continue; if (law && stand(T, law, d[0] * R, d[1] * R, d[2] * R, this.st).dens <= unit(hash2(h, 5))) continue; } let set = 0; if (sow) { if (!(set = sow.at(d, h))) continue; if (sow.snaps) { const f = faceOf(d, this.f); if (f[0] !== face || Math.floor((f[1] + 1) / 2 * n) !== ix || Math.floor((f[2] + 1) / 2 * n) !== iy) continue; } }      // each place of a pattern belongs to the node it lies in
        const o = T.sample(d[0], d[1], d[2]); if (N.side && T.on > 0.3 && (N.side > 0 ? T.pat < 0.6 : T.pat > 0.4)) continue; const alt = o.alt, above = sea === null ? 50 : alt - sea;
        if (N.under ? above > -0.8 - s.size * 0.7 || above < -(N.deep || 26) : N.shore ? above < -0.7 || above > 1.6 : above < (N.wade ? -N.wade : 0.7)) continue; if (N.own && (T.mark < N.own[0] || T.mark > N.own[1])) continue;
        const pick = unit(hash2(h, 5)); let dens = 1, rock = 0, grow = 1;
        if (law) {      // the biome has decided already (stands.js). Height and white poles thin it out, and sand
          if (o.high > N.high[1]) continue; const f = this._hard(s, o, d[0], d[1], d[2]), g = this.st.grow; if (unit(hash2(h, 37)) > f * (1 - 0.4 * T.sand)) continue;
          if (law.gap) { const m = law.gap * (0.7 + 0.45 * g), x = d[0] * R, y = d[1] * R, z = d[2] * R; let free = true; for (let q = 0; q < X.length; q += 4) { const r = Math.max(m, X[q + 3]); if ((X[q] - x) ** 2 + (X[q + 1] - y) ** 2 + (X[q + 2] - z) ** 2 < r * r) { free = false; break; } } if (!free) continue; X.push(x, y, z, m); }
          if (law.lead && hollow(T, d, alt) < 1.6 * this.world.land.relief) continue; grow = g * f; if (grow === 1) grow = 0.999;
        } else if (!N.under && !N.shore) {
          if (o.moist < N.wet[0] - 0.08 || o.moist > N.wet[1] || o.high > N.high[1] || o.high < N.high[0] - 0.01) continue;
          const pt = T.M.fbm(d[0] * R + (N.same ?? s.id % 9973), d[1] * R, d[2] * R + (N.same ?? s.id % 7919), N.scale, 2) * 0.9 + 0.5, k = S(N.patch - 0.16, N.patch + 0.2, pt), lush = s.role === 'stone' || s.role === 'crystal' || s.relic || N.hardy ? 1 : s.veil >= 0 ? 0.75 : 0.25 + 0.75 * o.veg; if (set) { if (k < 0.06 || !sow.high(alt)) continue; grow = set * this._hard(s, o, d[0], d[1], d[2]); } else if (woods && s.role === 'tree') { grow = this._wood(s, d[0] * R, d[1] * R, d[2] * R, pt) * this._hard(s, o, d[0], d[1], d[2]); if (pick > k * lush * Math.min(1, 0.3 + grow)) { if (pt > N.patch - 0.16 || pt < N.patch - 0.55 || unit(hash2(h, 23)) > 0.03 * lush) continue; grow = 9 * this._hard(s, o, d[0], d[1], d[2]); } if (!grow) continue; } else if (pick > k * lush || (geo && pick > k * lush * (geo[0] + (geo[1] - geo[0]) * rocky(o, this.world.kind, 1)) / geo[1])) continue; dens = k * lush; rock = geo ? rocky(o, this.world.kind) : 0;
        }
        // slope from two more samples, kept cheap by only asking plants that got this far
        const k = 1.6 / R, l = Math.abs(d[1]) < 0.9 ? Math.hypot(d[2], d[0]) : Math.hypot(d[2], d[1]); if (Math.abs(d[1]) < 0.9) { e[0] = d[2] / l; e[1] = 0; e[2] = -d[0] / l; } else { e[0] = 0; e[1] = -d[2] / l; e[2] = d[1] / l; }
        const a1 = T.sample(d[0] + e[0] * k, d[1] + e[1] * k, d[2] + e[2] * k).alt, fx = d[1] * e[2] - d[2] * e[1], fy = d[2] * e[0] - d[0] * e[2], fz = d[0] * e[1] - d[1] * e[0], a2 = T.sample(d[0] + fx * k, d[1] + fy * k, d[2] + fz * k).alt, sl = Math.hypot(a1 - alt, a2 - alt) / 1.6;
        if (sl > N.slope * 1.25) continue; if (geo && pick > dens * (geo[0] + (geo[1] - geo[0]) * Math.max(rock, steepRock(sl))) / geo[1]) continue;
        const r = R + alt - Math.min(0.5, sl * s.size * 0.03) + (N.hover ? N.hover[0] + (N.hover[1] - N.hover[0]) * unit(hash2(h, 17)) : 0), b = m * 8, g = unit(hash2(h, 9)); buf[b] = d[0] * r - C[0]; buf[b + 1] = d[1] * r - C[1]; buf[b + 2] = d[2] * r - C[2]; const q = 0.62 + 0.75 * g * (0.4 + 0.6 * g) + (g > 0.965 ? 0.45 : 0); buf[b + 3] = set ? grow * (0.86 + 0.28 * g) : grow === 1 ? q : grow > 2 ? (1.45 + 0.4 * g) * grow / 9 : Math.min(1.9, q * grow); buf[b + 4] = N.way === undefined ? unit(hash2(h, 11)) * 6.2832 : (T.turn ?? wind) + (unit(hash2(h, 11)) - 0.5) * 2 * N.way; buf[b + 5] = unit(hash2(h, 13)); buf[b + 6] = unit(hash2(h, 15)); buf[b + 7] = i; m++;
      }
      out.push(buf.slice(0, m * 8));
    });
    return { center: C, radius: size * 0.75 + 60, sets: out };
  }
  // heights about a point, on its tangent plane: res x res, `span` meters wide. R, G: ground, crowns. near: also cover + wetness; far: B the highest thing about, and top, the highest of all
  map(org, E, Nn, span, res, near) {
    const T = this.T, R = T.R, out = new Float32Array(res * res * 4), sea = T.sea; let o, lo = 1, hi = 0;
    const trees = this.eco.flora.filter((s) => s.role === 'tree' && !s.relic && s.veil < 0 && !s.niche.sow), cut = near ? 0 : span / res, white = this.world.land.edges && this.world.land.cap !== undefined, first = firstOld(this.world);      // no grass under the white of the poles, but where a wood ends
    const M = 10, belts = near && white ? new Float32Array((M + 1) ** 2) : null; if (belts) for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) {      // the belt before and under the rim of a wood, asked at a few points only
      const a = (i / M - 0.5) * span, b = (j / M - 0.5) * span, x = org[0] + E[0] * a + Nn[0] * b, y = org[1] + E[1] * a + Nn[1] * b, z = org[2] + E[2] * a + Nn[2] * b, l = Math.hypot(x, y, z), w = T.cap(x / l, y / l, z / l) > 0.3 ? this.E.wood(x / l, y / l, z / l) : 0; belts[j * (M + 1) + i] = S(0.01, 0.12, w) * S(0.95, 0.6, w); }
    const belt = (a, b) => { const x = (a / span + 0.5) * M, y = (b / span + 0.5) * M, i = Math.min(M - 1, x | 0), j = Math.min(M - 1, y | 0), u = x - i, v = y - j, k = j * (M + 1) + i; return (belts[k] * (1 - u) + belts[k + 1] * u) * (1 - v) + (belts[k + M + 1] * (1 - u) + belts[k + M + 2] * u) * v; };
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      const a = ((i + 0.5) / res - 0.5) * span, b = ((j + 0.5) / res - 0.5) * span; let x = org[0] + E[0] * a + Nn[0] * b, y = org[1] + E[1] * a + Nn[1] * b, z = org[2] + E[2] * a + Nn[2] * b; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; o = T.sample(x, y, z, cut); const k = (j * res + i) * 4, alt = o.alt, above = sea === null ? 50 : alt - sea;
      let crown = 0, here = null; if (!near && above > 1) for (const s of trees) { const N = s.niche; if (N.law) { if (!here) here = biomeAt(T, x, y, z, this.b).here; if (!s.bio[here] || o.high > N.high[1]) continue; const q = stand(T, N.law, x * R, y * R, z * R, this.st), dens = q.dens * Math.min(1, s.per / 60); if (dens > 0.12) crown = Math.max(crown, s.size * q.grow * this._hard(s, o, x, y, z) * (0.35 + 0.5 * dens) * (0.55 + 0.9 * unit(hash4(i + Math.round(org[0]), j, Math.round(org[2]), 3)))); continue; } if (o.moist < N.wet[0] - 0.08 || o.moist > N.wet[1] || o.high > N.high[1]) continue; const pt = T.M.fbm(x * R + (s.id % 9973), y * R, z * R + (s.id % 7919), N.scale, 2) * 0.9 + 0.5; const dens = S(N.patch - 0.16, N.patch + 0.2, pt) * (0.25 + 0.75 * o.veg) * Math.min(1, s.per / 90), grow = first || dens <= 0.12 ? 1 : this._wood(s, x * R, y * R, z * R, pt) * this._hard(s, o, x, y, z); crown = Math.max(crown, dens > 0.12 && grow ? s.size * grow * (0.35 + 0.5 * dens) * (0.55 + 0.9 * unit(hash4(i + Math.round(org[0]), j, Math.round(org[2]), 3))) : 0); }
      out[k] = near ? alt - near.alt : alt; out[k + 1] = near ? o.veg * (above > 0.9 ? 1 : 0) * (white ? 1 - S(0.35, 0.75, T.cap(x, y, z)) * (1 - S(0.3, 0.6, o.veg) * belt(a, b)) : 1) : crown > 0 ? alt + crown : alt - 50; out[k + 2] = o.moist; out[k + 3] = o.patch;
      if (near && this.bios) {      // the grass of a biome: how much, and how much of that is the high kind. None on the paths of herds and in the bare round places
        const b = biomeAt(T, x, y, z, this.b), p = grassOf(b.bio), q = b.bio2 ? grassOf(b.bio2) : p, e = b.edge / 2, much = p[0] + (q[0] - p[0]) * e, high = p[1] + (q[1] - p[1]) * e, X = x * R, Y = y * R, Z = z * R; let g = out[k + 1]; g = Math.min(1, (g > 0 ? 0.46 * Math.min(1, this.world.life * 2.5) + 0.6 * g : 0) * much);
        if (g > 0 && much > 0.3) { if (high > 0.4) g *= 1 - ringed(T, X, Y, Z); if (this.herds) g *= 1 - trail(T, X, Y, Z); } out[k + 1] = g; out[k + 2] = high; lo = Math.min(lo, high); hi = Math.max(hi, high);
      }
    }
    let dye = null; if (near && this.bios) { const l = Math.hypot(org[0], org[1], org[2]), b = biomeAt(T, org[0] / l, org[1] / l, org[2] / l, this.b), c = coatAt(this.world, b, this._c), p = grassOf(b.bio)[2], q = b.bio2 ? grassOf(b.bio2)[2] : p; if (c?.leaf) dye = [...c.leaf, p + (q - p) * b.edge / 2]; }      // grass takes some of the colour of what grows about it
    if (near) return { map: out, res, span, high: [lo, hi], dye };
    // b: the highest ground or crown within 150 m of each point, so that the march to the sun knows when nothing more can come (shadowFar in gfx/materials.js)
    const r = Math.ceil(150 / cut), row = new Float32Array(res * res); let top = -1e9; const most = (from, to, d) => { for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) { let m = -1e9; for (let q = Math.max(0, i - r), e = Math.min(res - 1, i + r); q <= e; q++) { const v = from(d ? (q * res + j) : (j * res + q)); if (v > m) m = v; } to(d ? (i * res + j) : (j * res + i), m); } };
    most((k) => Math.max(out[k * 4], out[k * 4 + 1]), (k, m) => { row[k] = m; }, false); most((k) => row[k], (k, m) => { out[k * 4 + 2] = m; if (m > top) top = m; }, true);
    return { map: out, res, span, top };
  }
}
