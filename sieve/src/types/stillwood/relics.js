// The stone trees of Stillwood. Each kind is drawn once per world as a skeleton (axis, broken rim, stubs, toes) and then meshed coarser and coarser, so near and far are the same tree.
// No two alike: the shader twists, bows and stretches each one (wrap.own, gfx/materials.js ownShape), and every one stands turned its own way.
//   stillPole young and thin, stillTrunk grown, stillElder old and wide, stillWhole the one that still has its crown
//   stillLog lies along +x and points away from the blow, in pieces; stillCoins is one that broke into clean discs; stillStump what was left standing
//   stillThread a fallen crown branch hung with grey mineral thread (fibre), stillBead a split piece with beads of residue in its heart
import { Mesher } from '../../gfx/kit.js';
import { close } from './close.js';
import { mix, shift } from '../../core/color.js';
import { Rng } from '../../core/hash.js';
import { clamp, lerp, smooth, TAU } from '../../core/math.js';

const sin = Math.sin, cos = Math.cos;
// colours of a kind: skin of the stone, its shaded folds, and the wood inside, whose rings are the last colour this world has
function hues(s, w) { const r = new Rng(s.seed, 'hue'), p = w.pal, k = r.range(-0.03, 0.03); return { bark: shift(p.bark, { l: k }), deep: shift(p.bark, { l: k - 0.14 }), pale: shift(mix(p.bark, p.g1, 0.6), { l: k + 0.05 }), heart: shift(p.wood, { l: 0.02 }), ring: shift(p.wood, { l: -0.17 }), rim: shift(p.wood, { l: 0.12, c: 0.75 }) }; }
const wrapOf = (s, tall, own, cells, deep, kind) => { const r = new Rng(s.seed, 'bark'); return { soft: 0.05, tall, own, bark: [kind ?? r.pick([0, 0, 2]), cells * r.range(0.8, 1.25), deep, r.range(-0.5, 0.5) / Math.max(1, tall)], leaf: null }; };
// colour across a cut face, u 0 middle .. 1 rim: narrow and wide years
const year = (c, u, n) => { const q = u * n, f = 0.5 + 0.5 * cos(q * TAU + 1.5 * sin(q * 1.7)); return mix(c.heart, u > 0.9 ? c.deep : c.ring, u > 0.9 ? (u - 0.9) * 8 : f * 0.85); };

// what is not the skin of the trunk itself has a trace of gloss, by which its corners are known when near turns into far (close.js)
const OFF = { gloss: 0.05 };

// ---- what stands
function skeleton(s, o) {
  const r = new Rng(s.seed, 'stand'), H = s.size, R = H * o.thick, seg = 10, A = []; let x = 0, z = 0, vx = r.gauss() * o.bow, vz = r.gauss() * o.bow; for (let i = 0; i <= seg; i++) { A.push([x, z]); vx += r.gauss() * o.bow * 0.8; vz += r.gauss() * o.bow * 0.8; x += vx * H / seg; z += vz * H / seg; }
  const toes = r.int(4, 6), ph = r.next() * TAU, fold = [r.int(2, 3), r.next() * TAU, r.int(5, 7), r.next() * TAU], teeth = [r.int(3, 4), r.next() * TAU, r.int(7, 9), r.next() * TAU], side = r.next() * TAU, tall = o.torn * R;
  const at = (t) => { const q = clamp(t, 0, 1) * seg, i = Math.min(seg - 1, q | 0), f = q - i; return [lerp(A[i][0], A[i + 1][0], f), t * H, lerp(A[i][1], A[i + 1][1], f)]; };
  const wide = (t, a) => { const y = t * H, fl = Math.max(0, 1 - y / (R * o.flareH)) ** 2; return R * lerp(1, o.tip, t ** 0.75) * (1 + 0.07 * sin(a * fold[0] + fold[1] + t * 2) + 0.045 * sin(a * fold[2] + fold[3] - t * 3) + fl * o.flare * (0.3 + 0.7 * Math.max(0, cos(a * toes + ph)) ** 1.5)); };
  // how far the rim stands up at this side: one long splinter where it held last, and teeth between
  const rim = (a) => tall * (0.75 * Math.max(0, cos(a - side)) ** 3 + 0.3 * Math.abs(sin(a * teeth[0] / 2 + teeth[1])) + 0.16 * Math.abs(sin(a * teeth[2] / 2 + teeth[3])));
  const arms = []; const n = r.int(...o.arms); for (let i = 0; i < n; i++) { const t = lerp(o.from, 0.97, ((i + r.range(0.1, 0.9)) / n) ** 0.8), len = H * r.range(...o.reach) * (r.chance(o.long) ? 2.1 : 1) * lerp(1.15, 0.7, t); arms.push(arm(r, at(t), i * 2.4 + r.range(-0.5, 0.5), r.range(0.1, 0.75) + t * 0.25, len, R * lerp(0.42, 0.24, t) * r.range(0.75, 1.2), o.fork)); } arms.sort((a, b) => b.len - a.len);
  return { H, R, at, wide, rim, arms, toes, ph, o };
}
// a broken branch: out, then up, with a knee; forks: more of the same on it
function arm(r, p, az, el, len, rad, forks = 0) {
  const P = [p], n = 3; let e = el, a = az, q = p; for (let i = 0; i < n; i++) { const l = len / n; q = [q[0] + sin(a) * cos(e) * l, q[1] + sin(e) * l, q[2] + cos(a) * cos(e) * l]; P.push(q); e += r.range(-0.15, 0.5); a += r.range(-0.4, 0.4); }
  const kids = []; if (forks > 0) for (let i = 0; i < 2; i++) if (r.chance(0.85)) kids.push(arm(r, P[1 + i], a + (i ? -1 : 1) * r.range(0.6, 1.2), el + r.range(0.1, 0.5), len * r.range(0.45, 0.75), rad * r.range(0.45, 0.62), forks - 1)); return { P, len, rad, kids, snap: r.range(0.35, 0.62), beak: r.range(0.5, 2.2) };
}
// level 0 near .. 3 far
function branch(b, a, l, c, few) {
  const { P, rad, snap } = a, end = P[3], d = [end[0] - P[2][0], end[1] - P[2][1], end[2] - P[2][2]], dl = Math.hypot(...d) || 1, tip = d.map((v, i) => end[i] + v / dl * rad * snap * a.beak), kids = l < 3 ? a.kids : [];
  const col = (u, v) => (v > 0.97 ? c.heart : mix(c.deep, c.bark, 0.35 + 0.65 * v));
  if (l === 0) b.tube([P[0], P[1], P[2], P[3], tip], [rad, rad * 0.8, rad * 0.68, rad * snap, 0], { sides: few ? 3 : 5, cap: false, color: col, mat: OFF }); else if (l === 1) b.tube([P[0], P[2], tip], [rad, rad * 0.72, 0], { sides: 3, cap: false, color: col, mat: OFF }); else b.tube([P[0], tip], [rad * 1.35, 0], { sides: 3, cap: false, color: col, mat: OFF });
  for (const k of kids) branch(b, k, l, c, true);
}
const SIDES = [13, 7, 5, 3], UPS = [[0, 0.02, 0.055, 0.12, 0.26, 0.48, 0.74, 0.9, 1], [0, 0.05, 0.2, 0.55, 1], [0, 0.12, 1], [0, 1]];
function stand(K, l, c, { arms = [99, 99, 5, 2], roots = true, turn = 0 } = {}) {
  const b = new Mesher(), { H, R, o } = K, n = SIDES[l], T = UPS[l], fat = [1, 1.02, 1.08, 1.22][l], rows = T.map((t, j) => { const row = [], [x, , z] = K.at(t); for (let i = 0; i < n; i++) { const a = turn + i / n * TAU, w = K.wide(l > 1 && t === 0 ? 0.04 : t, a) * fat, up = t > 0.7 ? K.rim(a) * smooth(0.7, 1, t) : 0; row.push([x + sin(a) * w, (j ? t * H : -0.35 - 0.02 * H) + up - (t === 1 ? o.torn * R * 0.25 : 0), z + cos(a) * w]); } return row; });
  const col = (u, v) => { const k = 0.5 + 0.28 * sin(u * TAU * 2 + 1 + v * 3) + 0.2 * sin(u * TAU * 5 + v * 7); return mix(mix(c.deep, c.bark, clamp(0.35 + k, 0, 1)), c.pale, smooth(0.45, 1, v) * 0.5 * k); };
  b.grid(rows, { wrap: true, color: col, mat: (u, v) => ({ ao: v === 0 ? 0.45 : v < 0.3 ? 0.8 : 1 }) });
  // the break: in over the rim, down into a hollow, the years in its floor
  const top = rows[rows.length - 1], [x, y, z] = K.at(1), cup = y - R * o.tip * o.hollow; if (l < 2) {
    const ring = (k, low, rough) => top.map((p, i) => [lerp(x, p[0], k), lerp(low, p[1], rough) , lerp(z, p[2], k)]), L = l === 0 ? [top, ring(0.8, cup, 0.55), ring(0.5, cup, 0.12), ring(0, cup, 0)] : [top, ring(0, cup, 0)]; b.grid(L, { wrap: true, color: (u, v) => (v < 0.01 ? c.rim : v > 0.99 ? c.ring : v < 0.5 ? c.heart : mix(c.heart, c.ring, 0.6)), mat: (u, v) => ({ ...OFF, ao: lerp(1, 0.55, v) }) });
  } else { const m = top.reduce((q, p) => q + p[1], 0) / n - R * 0.15; for (let i = 0; i < n; i++) b.tri(top[i], top[(i + 1) % n], [x, m, z], { color: c.heart, mat: OFF }); }
  K.arms.forEach((a, i) => { if (i < arms[l]) branch(b, a, l, c, i > 4); });
  // roots that ran along the ground
  if (roots && l < 2) for (let i = 0; i < K.toes; i++) { const a = (-K.ph + i * TAU) / K.toes, w = K.wide(0.01, a), d = [sin(a), cos(a)], q = R * (1.1 + 0.9 * Math.abs(sin(i * 2.7 + K.ph))); const L = [[d[0] * w * 0.75, R * 0.14, d[1] * w * 0.75], [d[0] * (w + q * 0.5), R * 0.02, d[1] * (w + q * 0.5)], [d[0] * (w + q * 1.5) - d[1] * q * 0.4, -0.12 - R * 0.1, d[1] * (w + q * 1.5) + d[0] * q * 0.4]]; b.tube(l ? [L[0], L[2]] : L, l ? [R * 0.36, R * 0.08] : [R * 0.36, R * 0.2, R * 0.09], { sides: l ? 3 : 4, cap: false, color: mix(c.deep, c.bark, 0.5), mat: OFF }); }
  return b.build({ crease: 48 });
}
const upright = (o, wrap, more = {}) => (s, w) => { const K = skeleton(s, o), c = hues(s, w), lods = [0, 1, 2, 3].map((l) => stand(K, l, c, more)); return { lods, height: s.size, radius: K.R * 1.15, reach: s.size * 0.3, slid: true, doubleSide: true, wrap: wrapOf(s, s.size, ...wrap) }; };

// ---- what fell. A piece of trunk along +x: from x0 to x1, radius r0 to r1, its faces at a slant. full: with its years on that end
function piece(b, l, c, { x0, x1, r0, r1, y = 0, z = 0, tilt = 0, roll = 0, slant = [0, 0], full = [true, true], seed = 1, flat = 0.94, disc = 0 }) {
  const n = [11, 7, 5, 4][l], m = l === 0 && !disc ? 3 : 2, L = x1 - x0, bump = (a, t) => 1 + 0.06 * sin(a * 2 + seed) + 0.05 * sin(a * 5 + seed * 2.3 + t * 2), row = (t, k = 1) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = lerp(r0, r1, t) * bump(a, t) * k; return [(t - 0.5) * L + slant[t < 0.5 ? 0 : 1] * cos(a) * q * (t === 0 || t === 1 ? 1 : 0), cos(a) * q * flat, sin(a) * q]; });
  b.push().translate((x0 + x1) / 2, y, z).rotateY(roll).rotateZ(tilt); b.grid(Array.from({ length: m }, (_, j) => row(j / (m - 1))), { wrap: true, color: (u) => mix(c.deep, c.bark, clamp(0.6 + 0.5 * cos(u * TAU) + 0.25 * sin(u * TAU * 5 + seed), 0, 1)), mat: (u) => ({ ao: 0.62 + 0.38 * smooth(-1, 0.4, cos(u * TAU)) }) });
  for (const e of [0, 1]) { const on = full[e], k = l === 0 ? (on ? (disc === 2 ? [1, 0.88, 0.7, 0.5, 0.28, 0] : e === 0 || disc ? [1, 0.9, 0.76, 0.62, 0.46, 0.32, 0.16, 0] : [1, 0.5, 0]) : [1, 0]) : l === 1 && on ? [1, 0.6, 0] : [1, 0]; b.grid(k.map((q) => row(e, q)), { wrap: true, flip: !e, color: (u, v) => { const q = k[Math.round(v * (k.length - 1))]; return l === 0 && on ? (q > 0.99 ? c.deep : [c.rim, c.ring, c.rim, c.ring, c.heart, c.ring, c.rim][k.indexOf(q) - 1]) : year(c, q * 0.88, 2.2); }, mat: OFF }); }
  b.pop();
}
function log(s, w) {
  const r = new Rng(s.seed, 'log'), c = hues(s, w), L = s.size, R = L * r.range(0.066, 0.078), n = r.int(3, 4), P = [], G = [], arms = []; let x = -L / 2; const cut = Array.from({ length: n }, () => r.range(0.7, 1.3)), sum = cut.reduce((a, v) => a + v, 0), gaps = Array.from({ length: n - 1 }, () => R * r.range(0.25, 1.1)), free = L - gaps.reduce((a, v) => a + v, 0), rad = (x) => R * lerp(1.12, 0.74, (x + L / 2) / L);
  for (let i = 0; i < n; i++) { const l = cut[i] / sum * free, x1 = x + l, r0 = rad(x), r1 = rad(x1); P.push({ x0: x, x1, r0, r1, y: Math.min(r0, r1) * r.range(0.55, 0.78), z: r.gauss() * R * 0.14, tilt: r.gauss() * 0.02, roll: r.gauss() * 0.035, slant: [r.gauss() * 0.12, r.gauss() * 0.12], full: [i > 0 || r.chance(0.7), i < n - 1], seed: r.next() * 9 }); if (i < n - 1) G.push(x1 + gaps[i] / 2); x = x1 + (gaps[i] || 0); }
  // discs that rolled out of the breaks: one lies flat with its years up, one leans
  G.slice(0, 2).forEach((g, i) => { const q = rad(g) * 0.96, sd = i ? -1 : 1, thin = q * r.range(0.24, 0.4); P.push(i ? { x0: g - thin / 2, x1: g + thin / 2, r0: q, r1: q, y: q * 0.5, z: sd * q * 1.75, roll: r.range(-0.6, 0.6), tilt: 0.9, seed: 4, full: [false, true], disc: 1 } : { x0: g - thin / 2, x1: g + thin / 2, r0: q, r1: q, y: thin * 0.3, z: sd * q * 2.15, roll: r.range(-0.6, 0.6), tilt: 1.5, seed: 2, full: [false, true], disc: 1 }); });
  for (let i = 0; i < 4; i++) { const at = P[Math.min(n - 1, 1 + (i % (n - 1)))], t = r.range(0.2, 0.8), px = lerp(at.x0, at.x1, t), sd = i & 1 ? 1 : -1; arms.push(arm(r, [px, at.y + R * 0.2, sd * R * 0.4], sd > 0 ? 0.6 : 2.5, r.range(0.2, 0.9), L * r.range(0.04, 0.09), R * r.range(0.08, 0.14))); }
  const lods = [0, 1, 2, 3].map((l) => { const b = new Mesher(); for (const p of l > 2 ? [{ ...P[0], x1: P[n - 1].x1, r1: P[n - 1].r1, roll: 0, tilt: 0, z: 0 }] : l > 1 ? P.slice(0, n) : P) piece(b, l, c, p); arms.slice(0, l < 2 ? 4 : l === 2 ? 2 : 0).forEach((a) => branch(b, a, l, c, true)); return b.build({ crease: 38 }); });
  const feet = []; for (let i = 0; i < 6; i++) { const x = lerp(-L / 2, L / 2, (i + 0.5) / 6); feet.push([x, 0, rad(x) * 0.95]); } return { lods, height: R * 1.7, radius: L / 2, reach: L / 2, feet, slid: true, doubleSide: true, wrap: wrapOf(s, 1e3, 0.35, 1.1 / R, 0.35, 0) };
}
// clean discs, one leaning on the next, as a row of coins falls over
function coins(s, w) {
  const r = new Rng(s.seed, 'coins'), c = hues(s, w), L = s.size, R = L * r.range(0.1, 0.125), P = []; let x = -L / 2 + R, lean = 0.12; const n = 8; for (let i = 0; i < n; i++) { const t = i / (n - 1), th = R * r.range(0.3, 0.55), q = R * lerp(1.05, 0.72, t); lean = Math.min(1.5, lean + r.range(0.02, 0.34) * (i > 1 ? 1 : 0.3)); const up = Math.max(th * 0.35, q * cos(lean) * 0.9); P.push({ x0: x - th / 2, x1: x + th / 2, r0: q, r1: q * 0.99, y: up, z: r.gauss() * R * 0.22, tilt: lean, roll: r.gauss() * 0.16, seed: r.next() * 9, full: [i === 0, true], disc: 1 }); x += (L - 2 * R) / n * r.range(0.85, 1.1); }
  const feet = P.map((p) => [(p.x0 + p.x1) / 2, p.z, p.r0 * 0.7]); const lods = [0, 1, 2, 3].map((l) => { const b = new Mesher(); (l < 3 ? P : P.filter((_, i) => i % 3 === 0)).forEach((p, i) => piece(b, l, c, l ? p : { ...p, disc: 2, full: [i === 0, true] })); return b.build({ crease: 38 }); }); return { lods, height: R * 1.9, radius: L / 2, reach: L / 2, feet, slid: true, doubleSide: true, wrap: wrapOf(s, 1e3, 0.35, 1.1 / R, 0.3, 0) };
}

// ---- small things
function thread(s, w) {
  const r = new Rng(s.seed, 'thread'), c = hues(s, w), H = s.size, hair = shift(mix(w.pal.f0, w.pal.g1, 0.35), { l: 0.06 }), A = [arm(r, [0, -0.08, 0], 0.4, 1.05, H * 0.95, H * 0.05), arm(r, [0, -0.08, 0], 2.6, 0.75, H * 0.8, H * 0.04), arm(r, [0, -0.08, 0], 4.6, 0.95, H * 0.7, H * 0.04)], hang = [];
  for (let i = 0; i < 26; i++) { const a = A[i % 3], t = r.range(0.35, 1) * 3, k = Math.min(2, t | 0), f = t - k, p = [0, 1, 2].map((j) => lerp(a.P[k][j], a.P[k + 1][j], f)); hang.push({ p, len: Math.min(p[1] * 0.95, H * r.range(0.25, 0.6)), a: r.next() * TAU, w: H * r.range(0.012, 0.03), o: r.range(0.02, 0.08) * H, t: r.next() }); }
  const lods = [0, 1, 2].map((l) => { const b = new Mesher(); for (const a of A) branch(b, a, l, c, true); const n = [26, 14, 6][l]; hang.slice(0, n).forEach((h) => { const g = h.w * [1, 1.6, 3][l], x = sin(h.a), z = cos(h.a), [px, py, pz] = h.p, q = (y, o, k) => [px + x * o + z * k, y, pz + z * o - x * k], top = q(py, 0, -g), top2 = q(py, 0, g), end = q(py - h.len, h.o, 0), col = (u, v, p) => mix(hair, c.deep, 0.35 * (1 - clamp(p[1] / H, 0, 1)) + 0.2 * h.t), m = (u, v, p) => ({ sway: clamp((py - p[1]) / H, 0, 1) * 0.25 }); if (l) b.tri(top, end, top2, { color: col, mat: m }); else { const a = q(py - h.len * 0.5, h.o * 1.3, -g * 0.9), a2 = q(py - h.len * 0.5, h.o * 1.3, g * 0.9); b.quad(top, a, a2, top2, { color: col, mat: m }); b.tri(a, end, a2, { color: col, mat: m }); } }); return b.build(); });
  return { lods, height: H, radius: H * 0.12, reach: H * 0.7, slid: true, doubleSide: true };
}
// half of a piece split along its length, open side up, and the beads that sweated out of its heart
function bead(s, w) {
  const r = new Rng(s.seed, 'bead'), c = hues(s, w), L = s.size, R = L * 0.3, two = r.chance(0.7), B = [[r.range(-0.12, 0.02) * L, R * 0.62, r.gauss() * R * 0.1, R * 0.34], ...(two ? [[0.24 * L, R * 0.55, R * 0.12, R * 0.2]] : [])], oil = mix(s.colors.glow, [0.02, 0.012, 0.006], 0.8);
  return { lods: [0, 1, 2].map((l) => { const b = new Mesher(), n = [14, 8, 5][l], arc = (x, q, k) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (0.02 + 0.96 * i / n), j = 1 + 0.07 * sin(i * 2.3 + x * 4); return [x + 0.05 * L * sin(i * 1.9 + x * 7) * (i % 2 ? 1 : 0.4), R * 0.86 - sin(a) * q * j + k * 0.12 * sin(i * 3.1) * (i === 0 || i === n ? 1 : 0), -cos(a) * q * j]; }), X = [-L / 2, -L * 0.16, L * 0.18, L / 2].filter((_, i) => l < 2 || i % 3 === 0), O = X.map((x) => arc(x, R, R)), I = X.map((x) => arc(x, R * 0.72, R * 0.6));
    b.grid(O, { color: (u) => mix(c.bark, c.deep, 0.6 * sin(u * Math.PI)), flip: false }); b.grid(I, { flip: true, color: (u) => mix(c.heart, c.ring, clamp(sin(u * Math.PI) * 0.8 + 0.2 * sin(u * 30), 0, 1)), mat: (u) => ({ ao: 1 - 0.45 * sin(u * Math.PI) }) });
    for (const e of [0, X.length - 1]) b.grid([O[e], I[e]], { flip: e === 0, color: (u, v) => (v ? c.heart : c.rim) }); b.grid([O.map((q) => q[0]), I.map((q) => q[0])], { color: c.rim, flip: true }); b.grid([O.map((q) => q[n]), I.map((q) => q[n])], { color: c.rim });
    for (const [x, y, z, q] of l < 2 ? B : B.slice(0, 1)) b.push().translate(x, y, z).scale(1.15, 0.86, 1).ball(q, { detail: l ? 0 : 2, color: (u, v) => mix(oil, s.colors.glow, 0.16 * smooth(0.3, 1, v)), mat: { gloss: 0.95, glow: 0.05 } }).pop(); return b.build({ crease: 50 }); }), height: R * 1.2, radius: L * 0.4, reach: L * 0.6, slid: true, doubleSide: true };
}
const STUMP = { thick: 0.3, tip: 0.86, bow: 0.01, flare: 0.75, flareH: 1.6, torn: 1.15, hollow: 0.35, arms: [0, 0], from: 0.5, reach: [0.1, 0.1], long: 0, fork: 0 };
// PLACE_GLSL (gfx/materials.js) stands things up in a mirrored frame, so what is outside here would be seen from its inside: the corners are given the other way round. To go when that is put right (craft/view.js HAND)
const mirrored = (f) => (s, w) => { const o = f(s, w); for (const g of o.lods) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = a; } } if (o.slid) o.lods = close(o.lods); return o; };
export const relics = Object.fromEntries(Object.entries({
  stillPole: upright({ thick: 0.0125, tip: 0.42, bow: 0.012, flare: 0.5, flareH: 3, torn: 3, hollow: 0.2, arms: [7, 9], from: 0.32, reach: [0.05, 0.1], long: 0.25, fork: 0 }, [0.5, 16, 0.6], { arms: [99, 5, 3, 1], roots: false }),
  stillTrunk: upright({ thick: 0.033, tip: 0.56, bow: 0.011, flare: 0.8, flareH: 3.4, torn: 2.6, hollow: 0.9, arms: [9, 12], from: 0.42, reach: [0.06, 0.14], long: 0.35, fork: 0 }, [0.5, 3.4, 0.85, 0]),
  stillElder: upright({ thick: 0.056, tip: 0.6, bow: 0.013, flare: 0.95, flareH: 2.6, torn: 1.9, hollow: 1.1, arms: [6, 8], from: 0.45, reach: [0.12, 0.2], long: 0.4, fork: 1 }, [0.55, 1.9, 0.9]),
  stillWhole: (s, w) => { const o = { thick: 0.045, tip: 0.2, bow: 0.008, flare: 1.1, flareH: 3, torn: 0.2, hollow: 0, arms: [17, 17], from: 0.3, reach: [0.2, 0.27], long: 0.2, fork: 1 }, K = skeleton(s, { ...o, fork: 2 }), c = hues(s, w); return { lods: [0, 1, 2].map((l) => stand(K, l, c, { arms: [99, 99, 99] })), height: s.size, radius: K.R * 1.3, reach: s.size * 0.45, doubleSide: true, wrap: 0.05 }; },
  stillStump: upright(STUMP, [0.3, 2.6, 0.8, 0]),
  stillLog: log, stillCoins: coins, stillThread: thread, stillBead: bead,
}).map(([k, f]) => [k, mirrored(f)]));
