// Which kind of place is this? A planet of generation 1 has regions of 3 to 6 km, small pockets of the neighbouring one inside them, and a few odd places.
//   biomesOf(world) -> [{ id, role: 'large' | 'pocket' | 'odd', wood, ... }], [] where a world has none
//   biomeAt(T, x, y, z, out) -> out. x y z: any vector from the centre of the world, a unit direction or meters
//     bio    the biome of this point, an id                 bio2   the neighbour, only in the strip along a border, else null
//     edge   0 in the middle .. 1 on the border             gap    meters to the nearest border, 160 at most
//     here   bio or bio2: whose plants stand here. In the strip the two mix in clumps of 20 to 40 m, half and half on the border
//     kind   0 region, 1 pocket, 2 odd place                place  a number of this region's cell, pocket or odd place, to draw from
//     host   the region a pocket or odd place lies in, else bio      wide   meters to the border of the host, whatever pockets lie in it. A landform builds on these two: `gap` leaps where a pocket lies near the side of a block
//   So a colour is mix(of bio, of bio2, edge / 2), the same from both sides.
// How: points about 4.5 km apart are strewn over the sphere. Each asks the climate once and picks a biome, and all land nearest to it is its region, with
// bent outlines. Everything hangs on the world alone, so every worker finds the same, in any order of asking. Heights are asked through a view of the
// terrain that knows no biomes (T.bios.none), so a landform may ask for its region while the regions are being made.
import { Noise } from '../core/noise.js';
import { Rng, hash2, hash3, hash4, unit } from '../core/hash.js';
import { regions as tally } from '../types/tally/regions.js';
import { regions as blackwell } from '../types/blackwell/regions.js';
import { regions as stillwood } from '../types/stillwood/regions.js';
import { regions as underglass } from '../types/underglass/regions.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const REGIONS = { tally, blackwell, stillwood, underglass };
const APART = 4500, BLOCK = 1800, FAR = 160, BEND = 1250, WOB = 1e4, REST = 260, SLOPE = 1.25;      // cells; four cells of 900 m; gap is told up to here; how far outlines bend, slowly and finely; and as bending stretches the ground, distances are taken that much shorter

// Living biomes. at: where in the climate of its planet it lies, in ranks 0..1: warmth, moisture, height. fit: the heat and wet of the planets it suits.
// pocket: how wide its pockets are. Release 1 gives moss, giant and bloom only as pockets
export const LIVING = [
  { id: 'tall', name: 'Tall wood', role: 'large', wood: true, ground: 'wood', at: [0.55, 0.8, 0.4], fit: [0.1, 0.6], pocket: [220, 500] },
  { id: 'glades', name: 'Glades', role: 'large', wood: true, ground: 'wood', at: [0.6, 0.5, 0.45], fit: [0.15, 0.45], pocket: [220, 480] },
  { id: 'grass', name: 'Grass sea', role: 'large', wood: false, ground: 'meadow', at: [0.6, 0.2, 0.35], fit: [0.2, 0.3], pocket: [120, 420] },
  { id: 'fen', name: 'Fen', role: 'large', wood: false, ground: 'fen', at: [0.5, 0.95, 0.08], fit: [0.1, 0.7], pocket: [110, 380] },
  { id: 'thorn', name: 'Thorn country', role: 'large', wood: false, ground: 'dry', at: [0.95, 0.1, 0.4], fit: [0.7, 0.2], pocket: [150, 450] },
  { id: 'heath', name: 'Heath', role: 'large', wood: false, ground: 'heath', at: [0.25, 0.25, 0.9], fit: [-0.25, 0.35], pocket: [150, 450] },
  { id: 'snow', name: 'Snow wood', role: 'large', wood: true, ground: 'wood', at: [0.05, 0.5, 0.65], fit: [-0.6, 0.45], pocket: [220, 480] },
  { id: 'moss', name: 'Moss country', role: 'pocket', wood: false, ground: 'fen', at: [0.3, 0.85, 0.5], fit: [-0.15, 0.65], pocket: [130, 380] },
  { id: 'giant', name: 'Giant grove', role: 'pocket', wood: true, ground: 'wood', at: [0.8, 0.85, 0.3], fit: [0.4, 0.6], pocket: [280, 500] },
  { id: 'bloom', name: 'Bloom', role: 'pocket', wood: false, ground: 'meadow', at: [0.6, 0.45, 0.6], fit: [0.15, 0.45], pocket: [120, 320] },
  { id: 'burnt', name: 'Burnt wood', role: 'odd', wood: true, ground: 'burnt', pocket: [400, 900] },
  { id: 'lantern', name: 'Lantern wood', role: 'odd', wood: true, ground: 'wood', pocket: [400, 900] },
];
// how wide a border is, in meters, both sides together. A shore is the ground's own affair: the sea does not ask where a region ends
const WIDE = { 'meadow wood': 40, 'heath meadow': 120, 'dry meadow': 100, 'dry heath': 100, 'heath wood': 60, 'dry wood': 60, 'wood wood': 70, 'fen wood': 30, 'fen meadow': 25, 'fen heath': 40, 'dry fen': 30 };
const wide = (a, b) => (a.edge || b.edge ? Math.min(a.edge || 1e9, b.edge || 1e9) : a.ground === 'burnt' || b.ground === 'burnt' ? 10 : WIDE[[a.ground, b.ground].sort().join(' ')] || 60);

const LISTS = new WeakMap(), MADE = new WeakMap(), NONE = [];
export function biomesOf(world) { let l = LISTS.get(world); if (!l) LISTS.set(world, l = listOf(world)); return l; }
function listOf(world) {
  if (!world.gen || world.kind !== 'land' || world.order) return NONE;
  if (world.type && world.type !== 'remnant') return (REGIONS[world.type] || NONE).map((q) => ({ role: q.odd ? 'odd' : 'large', wood: false, pocket: [120, 480], ...q }));
  // four or five that suit the planet, with a wood and an open one among them; of those that come only as pockets the one or two that suit; one odd one
  const r = new Rng(world.land.seed, 'biomes'), far = LIVING.map((b) => (b.fit ? Math.hypot((world.heat - b.fit[0]) / 0.9, (world.wet - b.fit[1]) / 0.6) + r.range(-0.15, 0.15) : 9)), by = (role) => LIVING.map((b, i) => i).filter((i) => LIVING[i].role === role).sort((a, b) => far[a] - far[b]);
  const L = by('large'), got = L.slice(0, far[L[4]] < 0.95 ? 5 : 4); for (const w of [true, false]) if (!got.some((i) => LIVING[i].wood === w)) got[got.length - 1] = L.find((i) => LIVING[i].wood === w);
  const few = by('pocket').filter((i, k) => far[i] < (k ? 0.45 : 0.8)).slice(0, 2), odd = by('odd'); got.push(...few, odd[r.int(0, odd.length - 1)]); return got.sort((a, b) => a - b).map((i) => LIVING[i]);
}

// the grid of blocks: six faces, squares of nearly the same size. (face, t) is where a direction meets the cube
const A = 1.3, C = 0.3, flat = (t) => t * (A - C * Math.abs(t)), back = (u) => { const a = Math.abs(u), t = (A - Math.sqrt(A * A - 4 * C * a)) / (2 * C); return u < 0 ? -t : t; };
const onFace = (f, u, v, out) => { const a = back(u), b = back(v), l = 1 / Math.sqrt(1 + a * a + b * b), s = f & 1 ? -l : l, i = f >> 1; out[i] = s; out[(i + 1) % 3] = a * l; out[(i + 2) % 3] = b * l; return out; };
const cross = (a, b) => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c); return c.map((v) => v / l); };
const strewn = (i, n) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; return [Math.cos(a) * r, y, Math.sin(a) * r]; };

class Bios {
  constructor(T) {
    const W = this.world = T.world, R = this.R = W.radius, seed = this.seed = hash2(W.land.seed, 0x62696f), N = this.N = new Noise(seed), list = this.list = biomesOf(W), k = list.length; this.ids = list.map((b) => b.id); this.living = !W.type || W.type === 'remnant';
    const G = this.G = Object.assign(Object.create(Object.getPrototypeOf(T)), T); G.bios = { none: true, id: this.ids[0] }; G.o = { alt: 0, moist: 0, high: 0, veg: 0, patch: 0, vein: 0, w: new Float64Array(8), mount: 0 }; G.c = new Float64Array(6); if (T.lie) G.lie = new Float64Array(3); G.slow = G.wash = G.great = null;
    const r = new Rng(seed, 'way'), e = cross([r.range(-1, 1), r.range(-1, 1), r.range(-1, 1) + 1e-6], [r.range(-1, 1), 1.3, r.range(-1, 1)]), f = cross(e, [0.3, 0.2, 0.9]); this.e = e; this.f = f; this.q = [0, 0, 0];
    this.half = new Float64Array(k * k); for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) this.half[a * k + b] = wide(list[a], list[b]) / 2; this.k = k; this.wob = new Float64Array(k); this.D = new Float64Array(64);
    const n = this.n = Math.max(24, Math.round(4 * Math.PI * R * R / (APART * APART))); this.X = new Float64Array(n * 4); this.of = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const d = strewn(i, n), j = APART * 0.42 / R, h = hash2(seed, i); for (let a = 0; a < 3; a++) d[a] += (unit(hash3(h, a, 1)) * 2 - 1) * j; const l = Math.hypot(...d); for (let a = 0; a < 3; a++) this.X[i * 4 + a] = d[a] / l * R; this.X[i * 4 + 3] = (unit(hash2(h, 9)) - 0.5) * 0.44 * APART * APART; }
    this.m = Math.max(2, Math.round(Math.PI / 2 * R / BLOCK)); this.blocks = new Array(6 * this.m * this.m).fill(null); this.odd = [];
    this._choose(); this._odd();
  }
  // the outlines bend: a point is asked for a little way off. And the way back
  bend(x, y, z, q) {
    const N = this.N, e = this.e, f = this.f, a = N.n(x / 3100, y / 3100, z / 3100) * BEND, b = N.n(x / 3100 + 41.3, y / 3100 - 17.9, z / 3100 + 5.1) * BEND; x += e[0] * a + f[0] * b; y += e[1] * a + f[1] * b; z += e[2] * a + f[2] * b;
    const l = this.R / Math.sqrt(x * x + y * y + z * z); q[0] = x * l; q[1] = y * l; q[2] = z * l; return q;
  }
  unbend(q, times = 3) { const p = [q[0], q[1], q[2]], t = [0, 0, 0]; for (let i = 0; i < times; i++) { this.bend(p[0], p[1], p[2], t); for (let a = 0; a < 3; a++) p[a] += q[a] - t[a]; } const l = this.R / Math.hypot(...p); return p.map((v) => v * l); }
  ground(p, cut) { const l = Math.hypot(p[0], p[1], p[2]); return this.G.sample(p[0] / l, p[1] / l, p[2] / l, cut); }
  nearest(q) { let at = 0, d0 = Infinity; const X = this.X; for (let i = 0, j = 0; i < this.n; i++, j += 4) { const a = X[j] - q[0], b = X[j + 1] - q[1], c = X[j + 2] - q[2], d = a * a + b * b + c * c - X[j + 3]; if (d < d0) { d0 = d; at = i; } } return at; }

  // Each cell asks the climate once: warmth, moisture, height; on a lifeless planet age, cover, height. Values are turned into ranks among the land of this
  // planet, so its own coldest is cold. Then the biomes are weighed against each other until each has its share
  _choose() {
    const { n, X, N, R, G, list, living } = this, big = list.map((b, i) => i).filter((i) => list[i].role === 'large'), V = [0, 1, 2].map(() => new Float64Array(n)), land = new Float64Array(n), sea = G.sea, axis = this.world.axis, m = n * 3, wet = new Float64Array(n), high = new Float64Array(n), hits = new Float64Array(n), q = [0, 0, 0];
    const add = (i, p) => { const o = this.ground(p, 500); hits[i]++; if (sea === null || o.alt > sea) land[i]++; wet[i] += o.moist; high[i] += o.alt; }; for (let i = 0; i < n; i++) add(i, this.unbend([X[i * 4], X[i * 4 + 1], X[i * 4 + 2]])); for (let i = 0; i < m; i++) { const p = strewn(i, m).map((v) => v * R); this.bend(...p, q); add(this.nearest(q), p); }
    const a = this.world.air.windDir, w = [Math.cos(a) * 0.8, Math.sin(a * 1.7) * 0.5, Math.sin(a) * 0.8], wl = Math.hypot(...w), F = new Float64Array(16), range = (p) => { const l = Math.hypot(...p); G.slows(p[0] / l, p[1] / l, p[2] / l, 900, F, 0); return S(0.05, 0.5, F[1]); };      // the same wind as ground.js draws its ripples by
    for (let i = 0; i < n; i++) {
      const p = [X[i * 4], X[i * 4 + 1], X[i * 4 + 2]], h = high[i] / hits[i], d = p.map((v) => v / R); V[2][i] = h;
      if (!living) { V[0][i] = N.fbm(p[0] + 9100, p[1], p[2], 9500, 2); V[1][i] = N.fbm(p[0], p[1] - 7300, p[2], 9500, 2); continue; }
      const up = (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) / wl, t = w.map((v, c) => v / wl - d[c] * up), tl = Math.hypot(...t); let dry = 0; if (tl > 0.15) { let most = 0; for (const s of [1500, 3300, 5000]) most = Math.max(most, range(p.map((v, c) => v - t[c] / tl * s))); dry = (most - range(p)) * S(0.15, 0.5, tl); }      // where the wind points up or down it has no lee
      V[0][i] = -0.45 * Math.abs(d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2]) - h / 2000 + 0.62 * N.fbm(p[0] + 9100, p[1], p[2], 9500, 2); V[1][i] = wet[i] / hits[i] * 0.8 + 0.5 * N.fbm(p[0], p[1] - 7300, p[2], 9500, 2) - 0.22 * dry;
    }
    let sum = 0; for (let i = 0; i < n; i++) { land[i] /= hits[i]; sum += land[i]; } if (!sum) { land.fill(1); sum = n; }
    for (const v of V) { const by = Array.from(v, (_, i) => i).sort((i, j) => v[i] - v[j] || i - j); let s = 0; for (const i of by) { const g = land[i]; v[i] = (s + g / 2) / sum; s += g; } }
    this.V = V; this.landOf = land; const r = new Rng(this.seed, 'share'), K = big.length, want = big.map((i) => (living ? r.range(0.75, 1.3) : list[i].share || 1 / K)), all = want.reduce((s, v) => s + v, 0); for (let j = 0; j < K; j++) want[j] /= all;
    const P = [1, 1, living ? 0.45 : 1], cost = new Float64Array(n * K); for (let j = 0; j < K; j++) { const t = list[big[j]].at, at = Array.isArray(t) ? t : [t.age, t.cover, t.height]; for (let i = 0; i < n; i++) { let c = 0; for (let x = 0; x < 3; x++) if (at[x] !== undefined && at[x] !== null) c += P[x] * (V[x][i] - at[x]) ** 2; cost[i * K + j] = c; } }
    const off = new Float64Array(K), best = new Float64Array(K), got = new Float64Array(K); let good = -1;
    const pick = (i, off) => { let b = 0, c0 = Infinity; for (let j = 0; j < K; j++) { const c = cost[i * K + j] - off[j]; if (c < c0) { c0 = c; b = j; } } return b; };
    for (let t = 0; t < 90 && good < 0.97; t++) { got.fill(0); for (let i = 0; i < n; i++) got[pick(i, off)] += land[i] / sum; let g = 9; for (let j = 0; j < K; j++) g = Math.min(g, got[j] / want[j]); if (g > good) { good = g; best.set(off); } const step = 0.9 / (1 + t * 0.06); for (let j = 0; j < K; j++) off[j] += (want[j] - got[j]) * step; }
    for (let i = 0; i < n; i++) this.of[i] = big[pick(i, best)];
  }
  // 5 to 12 odd places: one beside each great place (Terrain._places), the others wide apart on low, dry, even land
  _odd() {
    const { G, R, list, seed } = this, k = list.findIndex((b) => b.role === 'odd'); if (k < 0) return; const r = new Rng(seed, 'odd'), want = r.int(5, 12), [lo, hi] = list[k].pocket, at = [], dry = (p) => { const o = this.ground(p, 60); return (G.sea === null || o.alt > G.sea + 4) && o.mount < 0.3; };
    G._places?.(); const great = G.great || []; G.great = null;
    for (const g of great) for (let i = 0, a = r.range(0, 6.283); i < 9 && at.length < want; i++, a += 0.7) { const s = (this.world.land.great.wide * 1.15 + hi / 2 + 120) / R, p = g.d.map((v, c) => (v + (g.e[c] * Math.cos(a) + g.f[c] * Math.sin(a)) * s) * R); if (dry(p)) { at.push(p); break; } }
    for (let i = 0, gap = 2.1 * R / Math.sqrt(want); at.length < want && i < 900; i++) { if (i % 60 === 59) gap *= 0.85; const y = r.range(-1, 1), a = r.range(0, 6.283), l = Math.sqrt(1 - y * y), p = [Math.cos(a) * l * R, y * R, Math.sin(a) * l * R]; if (at.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > gap) && (dry(p) || i > 840)) at.push(p); }
    this.odd = at.map((p, i) => { const l = R / Math.hypot(...p); return this._spot(this.bend(p[0] * l, p[1] * l, p[2] * l, [0, 0, 0]), r.range(lo, hi) / 2, k, 2, 1e6 + i); });
  }
  // a patch with a wavy outline: r + waves of two and three to the round
  _spot(q, r, bio, kind, place) { const h = hash3(this.seed, place, 77), u = q.map((v) => v / this.R), e = cross(Math.abs(u[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], u), f = cross(u, e), a = unit(hash2(h, 1)) * 6.283, b = unit(hash2(h, 2)) * 6.283, w = 0.1 + 0.1 * unit(hash2(h, 3)); r /= 1 + w * 0.3; return { x: q[0], y: q[1], z: q[2], r, reach: r * (1.09 + w), bio, kind, place, e, f, a: [Math.cos(a) * w, Math.sin(a) * w, Math.cos(b) * 0.09, Math.sin(b) * 0.09] }; }

  // What a block of four cells needs, made when somebody first asks: the regions that may matter in it, and what lies in it. One of its cells holds a pocket
  _block(id) {
    const { R, n, m, of, list, seed } = this, face = (id / (m * m)) | 0, bu = id % m, bv = ((id / m) | 0) % m, dir = (a, b) => onFace(face, (bu + a) / m * 2 - 1, (bv + b) / m * 2 - 1, [0, 0, 0]).map((v) => v * R), c = dir(0.5, 0.5), corner = [dir(0, 0), dir(1, 0), dir(1, 1), dir(0, 1)], wideTo = Math.max(...corner.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])));
    const i0 = this.nearest(c), p0 = this._power(c, i0), near = [i0]; for (let i = 0; i < n; i++) if (i !== i0) { const d = this._power(c, i) - p0; if (d < 1e8 && d < 2 * (wideTo + 1300) * this._apart(i0, i)) near.push(i); }
    const spots = this.odd.filter((s) => Math.hypot(s.x - c[0], s.y - c[1], s.z - c[2]) < wideTo + s.reach + FAR), one = !near.some((i) => of[i] !== of[i0]) && !spots.length, B = { near: Uint16Array.from(near), spots, one };
    const sides = corner.map((p, i) => cross(p, corner[(i + 1) & 3])), room = (q) => Math.min(...sides.map((s) => Math.abs(q[0] * s[0] + q[1] * s[1] + q[2] * s[2]))), h = hash3(seed, id, 5), cell = h & 3;
    for (let t = 0; t < (this.living ? 2 : 1); t++) this._pocket(B, id, t, (cell + t * 2) & 3 ^ (t ? 1 : 0), dir, room);      // the second only far from every wood, and that one is wood
    if (B.spots.length) B.one = false; return this.blocks[id] = B;
  }
  _pocket(B, id, t, cell, dir, room) {
    const { n, of, list, seed, G, living } = this, h = hash4(seed, id, t, 21), at = (i) => dir(((cell & 1) + 0.25 + 0.5 * unit(hash3(h, i, 1))) / 2, ((cell >> 1) + 0.25 + 0.5 * unit(hash3(h, i, 2))) / 2); let q = at(0);
    // the biome of the nearest other region: pockets tell what comes next
    const i0 = this.nearest(q), host = of[i0]; let k = -1, d0 = Infinity, wood = -1, d1 = Infinity; for (let i = 0; i < n; i++) if (of[i] !== host) { const d = this._power(q, i); if (d < d0) { d0 = d; k = of[i]; } if (list[of[i]].wood && d < d1) { d1 = d; wood = of[i]; } }
    if (k < 0) return; const p0 = this._power(q, i0), open = living && !list[host].wood, i1 = open && wood >= 0 ? (d1 - p0) / (2 * APART) : 0; const lone = open && i1 > 900;      // far from every wood
    if (t && !lone) return;
    if (lone && (t || unit(hash2(h, 3)) < 0.3)) k = wood;
    else if (living && unit(hash2(h, 4)) < 0.2) { const few = list.map((b, i) => i).filter((i) => list[i].role === 'pocket' && (!lone || t || !list[i].wood)); if (few.length) k = few[(unit(hash2(h, 5)) * few.length) | 0]; }
    // wet ones in hollows, dry ones on rises, among a few spots of the cell
    const b = list[k], a = living ? b.at[1] - list[host].at[1] : b.at.height === undefined || list[host].at.height === undefined ? 0 : list[host].at.height - b.at.height; let best = -Infinity;
    for (let i = 0; i < 3; i++) { const s = at(i), o = this.ground(this.unbend(s), 120), v = (a > 0 ? -o.alt : o.alt) - (G.sea !== null && o.alt < G.sea + 1 ? 1e5 : 0); if (v > best) { best = v; q = s; } }
    const r = Math.min(room(q) / 1.22, (b.pocket[0] + (b.pocket[1] - b.pocket[0]) * unit(hash2(h, 6))) / 2), S0 = this._spot(q, r, k, 1, 1e5 + id * 2 + t);
    if (r * 2 < b.pocket[0] * 0.85 || B.spots.some((s) => Math.hypot(s.x - q[0], s.y - q[1], s.z - q[2]) < s.reach + S0.reach + 60)) return; B.spots = [...B.spots, S0];
  }

  _power(q, i) { const X = this.X, j = i * 4, a = X[j] - q[0], b = X[j + 1] - q[1], c = X[j + 2] - q[2]; return a * a + b * b + c * c - X[j + 3]; }
  at(x, y, z, out) {
    const R = this.R, q = this.q, X = this.X, of = this.of, K = this.k, half = this.half, D = this.D; { const l = R / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l; } this.bend(x, y, z, q);
    const qx = q[0], qy = q[1], qz = q[2], ax = Math.abs(qx), ay = Math.abs(qy), az = Math.abs(qz), m = this.m; let face, u, v; if (ax >= ay && ax >= az) { face = qx < 0 ? 1 : 0; u = qy / ax; v = qz / ax; } else if (ay >= az) { face = qy < 0 ? 3 : 2; u = qz / ay; v = qx / ay; } else { face = qz < 0 ? 5 : 4; u = qx / az; v = qy / az; }
    let bu = ((flat(u) + 1) * 0.5 * m) | 0, bv = ((flat(v) + 1) * 0.5 * m) | 0; if (bu >= m) bu = m - 1; if (bv >= m) bv = m - 1; const id = (face * m + bv) * m + bu, B = this.blocks[id] || this._block(id), near = B.near, L = near.length;
    let i = 0, P = Infinity; for (let a = 0; a < L; a++) { const j = near[a] * 4, dx = X[j] - qx, dy = X[j + 1] - qy, dz = X[j + 2] - qz, d = dx * dx + dy * dy + dz * dz - X[j + 3]; D[a] = d; if (d < P) { P = d; i = a; } }
    let bio = of[near[i]], two = -1, gap = FAR, edge = 0, kind = 0, place = near[i];
    out.host = bio; out.wide = gap; if (!B.one) {
      // Close to another biome? Then its outline is drawn finely: each biome pushes a little, by a noise of its own, so that three of them meet in one point
      let close = 0; for (let a = 0; a < L; a++) { const b = of[near[a]]; if (b === bio || close >> b & 1) continue; const d = D[a] - P; if (d > 1.1e7) continue; if (d < 2 * SLOPE * FAR * this._apart(near[i], near[a]) + WOB * REST * 2) close |= 1 << b; }
      if (close) {
        close |= 1 << bio; const N = this.N, W = this.wob; for (let b = 0; b < K; b++) W[b] = close >> b & 1 ? WOB * (215 * N.n(x / 1050 + b * 7.7, y / 1050, z / 1050 - b * 3.3) + 58 * N.n(x / 290 - b * 5.1, y / 290, z / 290)) : 0;
        P = Infinity; for (let a = 0; a < L; a++) { D[a] += W[of[near[a]]]; if (D[a] < P) { P = D[a]; i = a; } } bio = of[near[i]]; place = near[i];
        // the true distance to the line halfway between two centres; of all cells of this biome the one that lies deepest in it, for they have melted together
        let most = -Infinity; for (let s = 0; s < L; s++) { if (of[near[s]] !== bio || D[s] - P > 1.1e7) continue; let g = FAR, e = 0, w = -1; for (let a = 0; a < L; a++) { const b = of[near[a]]; if (b === bio) continue; const d = D[a] - D[s]; if (d > 1.1e7) continue; const c = d / (2 * SLOPE * this._apart(near[s], near[a])); if (c < g) g = c; const k = 1 - c / half[bio * K + b]; if (k > e) { e = k; w = b; } } if (g > most) { most = g; gap = g; edge = e; two = w; } }
      }
      out.host = bio; out.wide = gap; const Q = B.spots; for (let a = 0; a < Q.length; a++) {
        const s = Q[a], dx = qx - s.x, dy = qy - s.y, dz = qz - s.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > s.reach + FAR) continue; let far = s.r - d; const b = s.bio;
        if (d > 1) { const e = s.e, f = s.f, co = (dx * e[0] + dy * e[1] + dz * e[2]) / d, si = (dx * f[0] + dy * f[1] + dz * f[2]) / d, c2 = co * co - si * si, s2 = 2 * co * si, w = s.a; far += s.r * (w[0] * c2 + w[1] * s2 + w[2] * (c2 * co - s2 * si) + w[3] * (s2 * co + c2 * si)); }
        if (far < 80 && far > -80) far += 11 * (1 - Math.abs(far) / 80) * this.N.n(x / 70, y / 70, z / 70 + 9.7);
        if (b === bio) { if (far > gap) { gap = far < FAR ? far : FAR; const e = two < 0 ? 0 : 1 - gap / half[bio * K + two]; edge = e < 0 ? 0 : e < edge ? e : edge; } }
        else if (far > 0) { two = bio; bio = b; kind = s.kind; place = s.place; gap = far < FAR ? far : FAR; edge = 1 - gap / half[bio * K + two]; if (edge < 0) edge = 0; }
        else { const g = -far, e = 1 - g / half[bio * K + b]; if (g < gap) gap = g; if (e > edge) { edge = e; two = b; } }
      }
    }
    const I = this.ids; out.host = I[out.host]; out.bio = out.here = I[bio]; out.bio2 = null; out.edge = 0; out.gap = gap; out.kind = kind; out.place = place;
    if (edge > 0) { if (edge > 1) edge = 1; out.edge = edge; out.bio2 = I[two]; const c = 0.5 + 0.95 * this.N.n(x / 62 + 3.1, y / 62, z / 62); if ((bio < two ? c : 1 - c) < edge * 0.5) out.here = I[two]; }
    return out;
  }
  _apart(i, j) { const X = this.X; i *= 4; j *= 4; const a = X[i] - X[j], b = X[i + 1] - X[j + 1], c = X[i + 2] - X[j + 2]; return Math.sqrt(a * a + b * b + c * c); }
}
// made once for a world on each thread, however many terrains it has there
export function biosOf(T) { const w = T.world; if (!biomesOf(w).length) return { none: true, id: null }; let B = MADE.get(w); if (!B) MADE.set(w, B = new Bios(T)); return B; }
export function biomeAt(T, x, y, z, out) {
  const B = T.bios || (T.bios = biosOf(T)); if (!B.none) return B.at(x, y, z, out);
  out.bio = out.here = B.id; out.bio2 = null; out.edge = 0; out.gap = out.wide = FAR; out.host = B.id; out.kind = 0; out.place = 0; return out;
}
