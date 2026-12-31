// The ground of Tally. Everywhere it is ruled with the same straight line, except at one place in each field, where the line goes round something that was left.
// One cause: something counted this world long ago, line by line, and stopped. How long ago (land.own.age) decides how deep the grooves still are, how worn the rims, how much dust lies
//   plain   long low swells, old craters of 140 to 300 m with rims one can walk up (caves need such a slope), and the grooves straight through all of it
//   worn    larger craters came after the lines and rubbed them out     unruled   round hills nobody counted. Which is where: regions.js
//   poles   where the count began the ground goes down in steps, one for each line. Where it ended it goes up, and the last line is not closed
// T.mark: 0 in the unruled hills .. 0.3 on plain ground without lines .. 0.97 ruled .. 1 on the floor of a groove. skin.js undoes it
// Asked by others: T.mine.show (what the globe and the map draw), lone() (where a vein or a tree may stand: ruins/finds.js), stand() (what lies at the places: planet/build.js)
import { biomeAt } from '../../planet/biomes.js';
import { faceOf } from '../../planet/cube.js';
import { Lines, hash, S, POLE, FIELD } from './lines.js';

const TOP = 4.5, FLOOR = 1, BANK = 12, STEPS = 22, DOWN = 8, UP = 11;    // a groove: half its width at the ground and at the floor, and how far the bank reaches. The poles: how many steps, and meters each
const TAU = Math.PI * 2;
export function ready(T) {
  const O = T.land.own, L = new Lines(T.R, O, [T.gx, T.gy, T.gz]), pole = (s) => T.N.fbm(T.gx * T.R * s, T.gy * T.R * s, T.gz * T.R * s, T.land.continent, 4) * 330 * T.land.relief + 25;
  return { L, O, ends: [pole(1), pole(-1)], b: {}, show: 0, tame: 1, hold: 0, memo: new Map(), T, lone, stand };
}
// one old crater in each square of a net laid along the lines, somewhere in it. rows: how high a square is. Gives the height, and in P.in how much one stands in it
const P = { in: 0 };
function crater(L, N, x, y, z, rows, r0, r1, tall, tag, cut) {
  P.in = 0; const m = L.a * L.every, i = Math.floor(m / rows), n = Math.max(1, Math.round(TAU * L.R * Math.sin(Math.min(Math.PI, (i + 0.5) * rows / L.R)) / rows)), w = L.ring / n, u = (L.az + (hash(i, 7, tag) & 1023) / 1023) * n, j = Math.floor(u), h = hash(i, ((j % n) + n) % n, tag); if ((h & 15) === 0) return 0;
  const a = (h >>> 4 & 255) / 255, b = (h >>> 12 & 255) / 255, r = r0 + (r1 - r0) * a * a, wide = 48 + 0.25 * r, reach = r + wide, jit = rows - 2 * reach, dx = (u - j) * w - w / 2 - (b - 0.5) * jit, dy = m - (i + 0.5) * rows - ((h >>> 20 & 255) / 255 - 0.5) * jit; let d = dx * dx + dy * dy; if (d >= reach * reach) return 0; d = Math.sqrt(d);
  if (r < cut * 1.5) return 0; P.in = S(reach, r, d); let H = tall * (20 + 15 * (r - r0) / (r1 - r0)); const F = 4 + 0.05 * r;
  if (d > r * 0.6) H *= 0.86 + 0.28 * N.n(x / 83, y / 83, z / 83 + 5);      // no rim is even
  if (d < r) { const q = d / r, k = q < 0.38 ? 0 : (q - 0.38) / 0.62; return (H + F) * k ** 1.3 - F + (r > 118 ? 5 * S(0.24, 0.05, q) : 0); }
  const k = 1 - (d - r) / wide; return H * k * Math.sqrt(k) * (1.5 - 0.5 * k);
}
// one of the two great places: m lines from the pole. Steps, each as wide as the lines are apart, with the groove at its foot
const step = (m) => { const f = Math.floor(m), t = m - f; return f + S(0.25, 0.75, t); };

export function own(T, h, x, y, z, cut) {
  const Q = T.mine, L = Q.L, O = Q.O, N = T.N, b = biomeAt(T, x, y, z, Q.b); L.at(x, y, z);      /* the region first: when it is asked for the first time it asks for ground itself, with this same L */
  const a = L.a, end = a * 2 > L.count ? 1 : 0, m = end ? L.count - a : a;
  let tame = 1, wild = 0, rub = 0, pole = 0; if (m < POLE + 8) pole = S(POLE + 7, STEPS, m);
  if (pole < 1) { if (b.bio === 'unruled') { tame = S(50, 0, b.gap); wild = S(0, 155, b.gap); } else if (b.bio === 'worn') rub = S(0, 90, b.gap); if (pole > 0) { wild *= 1 - pole; rub *= 1 - pole; tame += (1 - tame) * pole; } }
  L.near(); const clear = L.odd < 140 ? S(46, 136, L.odd) : 1;      // nothing fell where something lies
  // the plain, and what fell on it
  h += O.swell * N.n(x / 1450 + 7, y / 1450, z / 1450) * (1 - pole); let hold = tame, big = 1;
  if (pole < 1 && clear > 0) {
    const k = clear * (1 - pole); if (wild < 1) h += k * (1 - wild) * crater(L, N, x, y, z, 610, 70, 150, O.rim, O.seed ^ 0x51, cut); const old = P.in;
    if (rub > 0) { h += k * rub * crater(L, N, x, y, z, 1700, 250, 520, 1, O.seed ^ 0xa7, cut); big = 1 - Math.max(P.in, old); }
  }
  if (wild > 0) { const v = 1 - Math.abs(N.n(x / 560, y / 560 + 3, z / 560)) * 1.25, u = N.n(x / 1300, y / 1300, z / 1300 - 9); h += wild * (26 + 92 * v * v * (0.75 + 0.6 * u)); }
  if (rub > 0) { hold *= 1 - rub * (1 - big * S(-0.12 + 0.3 * O.age, 0.34, N.n(x / 330, y / 330 - 4, z / 330))); }
  if (L.odd < 260) hold = Math.max(hold, tame * S(250, 170, L.odd));      // about such a place the lines never wore away
  if (pole > 0) { const g = Math.min(STEPS, step(m)), to = Q.ends[end] + (end ? UP : -DOWN) * (STEPS - g); h += (to - h) * pole; hold = Math.max(hold, pole); if (end && L.k === L.count - 1 && Math.abs(L.az - 0.5) < 0.07) hold = 0; if (L.k === 0 || L.k === L.count) hold = 0; }
  // the grooves. Here and there a side has slid in: there one gets out
  let floor = 0; if (hold > 0.02 && L.d < BANK && cut < 6.6) {
    if (L.d > TOP) h += 0.24 * O.deep * hold * S(TOP, 6.6, L.d) * S(BANK, 7.4, L.d) * S(6.6, 3.4, cut);      // what was dug out lies on both sides: from eye height that is what one sees of a line
    else {
      const slid = S(0.12, 0.42, N.n(x / 47, y / 47 + 11, z / 47)), deep = O.deep * hold * (1 - 0.8 * slid) * S(6.6, 3.4, cut), t = S(TOP, FLOOR, L.d); h -= deep * t; floor = t * hold; }
  }
  Q.tame = tame; Q.hold = hold; T.flat = Math.max(0.97 * tame, floor, pole, 1 - clear) * (1 - 0.75 * wild); T.mark = floor > 0.95 ? 1 : 0.3 * tame + 0.67 * hold;
  if (cut > 60) { const b = a / FIELD, t = Math.abs(b - Math.round(b)); Q.show = hold * (0.14 + 0.8 * S(0.15, 0.085, t)); }      // from far off: one broad line for each 32
  return h;
}

// what lies at the place in field (f, j), if the lines hold there: 'pen', 'stub' or 'slab' (relics.js), or null in the hills
function kindAt(Q, p) {
  const key = p.f * 4096 + p.j; let k = Q.memo.get(key); if (k === undefined) { const T = Q.T, R = T.R, b = biomeAt(T, p.dir[0] * R, p.dir[1] * R, p.dir[2] * R, {}); k = b.bio === 'unruled' ? null : ['pen', 'pen', 'pen', 'stub', 'stub', 'slab', 'slab', 'slab'][p.h >>> 17 & 7]; Q.memo.set(key, k); } return k;
}
// the nearest such place within m meters where something may be added, and there a spot of its own, 9 to 15 m from the middle on the side the line does not take
function lone(dir, m, seed = 0, kind = null) {
  const p = this.L.places(dir, m).find((q) => { const k = kindAt(this, q); return k && (!kind || k === kind); }); if (!p) return null;
  const L = this.L, s = p.h >>> 16 & 1 ? -1 : 1, u = (hash(seed | 0, 3, 5) & 1023) / 1023, a = p.f * FIELD + 7 + (p.h & 15) + s * (3 + 7 * u) / L.every, on = ((hash(seed | 0, 9, 5) & 1) ? 1 : -1) * (11 + 6 * u) / (TAU * L.R * Math.sin(a / L.count * Math.PI)); L.at(...p.dir); return L.dir(a, L.az + on);
}
// everything of one kind that stands on a node, as scatter() gives it: x y z from its centre, scale, yaw, tint, hash, slot. Exactly where it belongs, not strewn
function stand(what, face, n, ix, iy, C) {
  const { T, L } = this, R = T.R, c = Math.hypot(C[0], C[1], C[2]), q = [0, 0, 0], out = [], put = (d, h, scale, yaw) => {
    faceOf(d, q); if (q[0] !== face || Math.floor((q[1] + 1) / 2 * n) !== ix || Math.floor((q[2] + 1) / 2 * n) !== iy) return; const r = R + T.sample(d[0], d[1], d[2]).alt - 0.15; out.push(d[0] * r - C[0], d[1] * r - C[1], d[2] * r - C[2], scale, yaw, (h >>> 5 & 255) / 255, (h >>> 13 & 255) / 255, out.length / 8);
  }, size = Math.PI / 2 * R / n, dir = C.map((v) => v / c);
  for (const p of L.places(dir, size * 0.8)) if (kindAt(this, p) === what) {
    const u = (p.h >>> 20 & 255) / 255; put(p.dir, p.h, 0.86 + 0.3 * u, u * TAU);
    if (what === 'slab') for (let i = 1, k = 2 + (p.h >>> 24 & 1); i <= k; i++) { const h = hash(p.h | 0, i, 11), v = (h & 255) / 255; L.at(...p.dir); put(L.dir(L.a + (v - 0.5) * 0.24, L.az + (i & 1 ? 1 : -1) * (4.5 + 3.5 * i) / L.ring), h, 0.4 + 0.3 * v, v * 40); }      // smaller ones about it
  }
  if (what === 'pen' && dir[0] * L.g[0] + dir[1] * L.g[1] + dir[2] * L.g[2] > Math.cos((size + 100) / R)) put(L.g.slice(), 1234567, 1.6, 1);      // the first stands where the count began
  return new Float32Array(out);
}
