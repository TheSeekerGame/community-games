// Who you have become shows on you. Nothing here is armour or a badge: it is what has settled
// on, grown from and worn into someone who drank what they drank. Which natures show, where,
// how many and how large all come from the self (chord, depth, seed), so two people on
// different paths differ in outline and in light, and the cloak stays gold underneath.
//   Still  slabs of pale stone at the shoulders, dust          Tide   wet cloth, shells on cords, drops
//   Ember  seams that glow, petals in the hood's edge          Haze   the hem coming apart into mist
//   Gale   feathers behind the hood, ribbons that lift         Glass  a fan of clear shards along the back
//   Loam   moss, caps on the pack, a sprout                    Spark  lit threads, whiskers with light at the tips
import { Mesher, bezier } from '../gfx/kit.js';
import { INK, mix, scale, shift } from '../core/color.js';
import { clamp, lerp, smooth, TAU } from '../core/math.js';
import { Rng, hash2 } from '../core/hash.js';
import { TINT, TOUCHED, GIVEN, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { ranked } from '../essence/essence.js';
import { B } from './rig.js';
import { mantle, mantleW, skinIt, GOLD1, GOLD2, PZ } from './model.js';

const STONE = mix(INK.bone, [0.34, 0.33, 0.30], 0.45), SHELL = mix(INK.bone, TINT[TIDE], 0.22), PETAL = mix(TINT[EMBER], [0.75, 0.30, 0.24], 0.4), FEATHER = mix(TINT[GALE], INK.bone, 0.45), ICE = mix(TINT[GLASS], [0.9, 0.97, 1], 0.35), CAP = mix([0.42, 0.20, 0.12], TINT[LOAM], 0.18), WIRE = INK.hull1;

// ---- pieces: each stands on the origin along +y. Sizes in meters at scale 1
function slab(m, r, w = 0.10, h = 0.075, d = 0.018) {           // a flat stone, broken edges
  const n = 7, P = Array.from({ length: n }, (_, i) => { const a = i / n * TAU + r.range(-0.25, 0.25), k = r.range(0.80, 1.08); return [Math.sin(a) * w * 0.5 * k, h * 0.5 + Math.cos(a) * h * 0.5 * k]; }), c = shift(STONE, { l: r.range(-0.06, 0.05) }), tilt = r.range(-0.1, 0.1);
  const ring = (z, k) => P.map(([x, y]) => [x * k, h * 0.5 + (y - h * 0.5) * k, z + x * tilt]); m.paint(c, { gloss: 0.06 }); const rows = [ring(-d, 0.97), ring(d * 0.55, 1), ring(d, 0.86)]; m.grid(rows, { wrap: true, flip: true, color: (u, v) => (v > 0.7 ? scale(c, 1.12) : c) }); const top = rows[2]; for (let i = 1; i < n - 1; i++) m.tri(top[0], top[i + 1], top[i]);
}
function shell(m, r, s = 0.030) {                               // a small turban shell
  const P = [], R = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = t * TAU * 1.9, q = s * (1 - t * 0.92); P.push([Math.sin(a) * q * 0.55, t * s * 1.5 + s * 0.2, Math.cos(a) * q * 0.55]); R.push(q * 0.52 + 0.0008); } const c = shift(SHELL, { l: r.range(-0.10, 0.06), h: r.range(-0.3, 0.3) }); m.paint(c, { gloss: 0.6 }).tube(P, R, { sides: 4, color: (u, v) => mix(c, INK.bone, v * 0.6) });
}
function petal(m, r, s = 0.050, c = null) { const l = r.range(0.85, 1.15) * s, q = r.range(-0.3, 0.3), k = c || shift(PETAL, { l: r.range(-0.07, 0.07), h: r.range(-0.18, 0.18) }); m.blade([[0, 0, 0], [q * l * 0.15, l * 0.58, l * 0.16], [q * l * 0.4, l, l * 0.50]], [s * 0.06, s * 0.37, s * 0.07], [1, 0, 0], { fold: 0.35, color: (u, v) => mix(scale(k, 0.55), k, smooth(0, 0.5, v)), mat: (u, v) => ({ glow: 0.10 + 0.22 * v, ao: 0.7 + 0.3 * v }) }); }
function bloom(m, r, s = 0.034, n = 5) { for (let i = 0; i < n; i++) { m.push().rotateY(i / n * TAU + r.range(-0.2, 0.2)).translate(0, 0, s * 0.10).rotateX(r.range(0.55, 1.0)); petal(m, r, s); m.pop(); } m.paint([1.0, 0.62, 0.34], { glow: 1.0 }).push().translate(0, s * 0.16, 0).ball(s * 0.15, { detail: 0 }).pop(); }
function feather(m, r, l = 0.20, w = 0.017) { const b = r.range(0.18, 0.42) * l, c = shift(FEATHER, { l: r.range(-0.10, 0.04) }), n = 5, P = [], W = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push([0, l * t, -b * t * t]); W.push(w * Math.pow(Math.sin(Math.PI * (0.10 + 0.88 * t)), 0.6)); } m.blade(P, W, [1, 0, 0], { fold: 0.22, color: (u, v) => (v > 0.72 ? scale(c, 0.42) : v > 0.6 ? scale(c, 0.7) : c), mat: { ao: 0.95 } }); }
function shard(m, r, l = 0.14, w = 0.016) { const n = 5, t = r.range(0.6, 0.78), a0 = r.range(0, 1), k = Array.from({ length: n }, () => r.range(0.75, 1.15)), ring = (y, s) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + a0; return [Math.sin(a) * w * s * k[i], y, Math.cos(a) * w * s * 0.62 * k[i]]; }), ap = [r.range(-0.3, 0.3) * w, l, 0], c = shift(ICE, { h: r.range(-0.25, 0.25) }); m.paint(c, { gloss: 1, glow: 0.10 }).grid([ring(0, 0.62), ring(l * t, 1), Array(n).fill(ap)], { wrap: true, color: (u, v) => mix(scale(c, 0.35), c, 0.25 + 0.75 * v), mat: (u, v) => ({ gloss: 1, glow: 0.05 + 0.35 * v * v }) }); }
function cap(m, r, s = 0.030) { const h = s * r.range(1.0, 1.9), c = shift(CAP, { l: r.range(-0.06, 0.10), h: r.range(-0.25, 0.25) }), pale = mix(INK.bone, CAP, 0.25), b = r.range(-0.25, 0.25) * s; m.paint(pale, { ao: 0.8 }).tube([[0, 0, 0], [b * 0.4, h * 0.5, 0], [b, h, 0]], [s * 0.20, s * 0.14, s * 0.13], { sides: 5, cap: false }).push().translate(b, h, 0).rotateZ(-b * 4 / s * 0.25); m.lathe([[s * 0.14, -s * 0.06], [s * 0.92, -s * 0.10], [s, 0.0], [s * 0.80, s * 0.36], [s * 0.42, s * 0.56], [0, s * 0.62]], { sides: 8, color: (u, v) => (v < 0.22 ? scale(pale, 0.7) : mix(c, scale(c, 0.6), v * 0.5)), mat: (u, v) => ({ gloss: 0.12, ao: v < 0.22 ? 0.5 : 1, glow: v < 0.22 ? 0.25 : 0 }) }).pop(); }
function leaf(m, r, l = 0.07) { const c = shift(TINT[LOAM], { l: r.range(-0.12, 0.02), h: r.range(-0.2, 0.15) }); m.blade([[0, 0, 0], [0, l * 0.4, l * 0.12], [0, l * 0.8, l * 0.32], [0, l, l * 0.52]], [l * 0.03, l * 0.20, l * 0.15, l * 0.02], [1, 0, 0], { fold: 0.3, color: (u, v) => mix(scale(c, 0.6), c, v) }); }
function sprout(m, r, l = 0.12) { const P = bezier([0, 0, 0], [0, l * 0.4, 0], [r.range(-0.3, 0.3) * l, l * 0.8, 0], [r.range(-0.4, 0.4) * l, l, r.range(-0.2, 0.2) * l], 5); m.paint(scale(TINT[LOAM], 0.5)).tube(P, [0.0035, 0.003, 0.0026, 0.0022, 0.002, 0.0015], { sides: 4 }); for (let i = 1; i <= 5; i++) { m.push().translate(...P[i]).rotateY(i * 2.4).rotateX(0.9); leaf(m, r, l * (0.52 - i * 0.045)); m.pop(); } }
function whisker(m, r, l = 0.30) { const x = r.range(-0.35, 0.35) * l, z = -r.range(0.15, 0.5) * l, P = bezier([0, 0, 0], [0, l * 0.5, 0], [x * 0.4, l * 0.9, z * 0.5], [x, l, z], 6); m.paint(WIRE, { gloss: 0.6 }).tube(P, [0.0032, 0.003, 0.0026, 0.0022, 0.002, 0.0018, 0.0016], { sides: 4 }); m.paint(TINT[SPARK], { glow: 2.4 }).push().translate(...P[6]).ball(0.0075, { detail: 0 }).pop(); return P[6]; }
function coil(m, r, s = 0.022) { const P = []; for (let i = 0; i <= 14; i++) P.push([Math.sin(i * 1.05) * s * 0.42, i / 14 * s * 2, Math.cos(i * 1.05) * s * 0.42]); m.paint(mix(TINT[SPARK], WIRE, 0.35), { glow: 0.7, gloss: 0.7 }).tube(P, s * 0.09, { sides: 3 }); }
// one small thing of each nature: also what grows on a tuned fork
const rn = (s, i) => new Rng(hash2(s * 131 + 7, i), 'bit');
export const bits = [
  (m, s, i) => slab(m, rn(s, i), 0.055, 0.045, 0.012), (m, s, i) => shell(m, rn(s, i), 0.030), (m, s, i) => bloom(m, rn(s, i), 0.042, 4), (m, s, i) => petal(m, rn(s, i), 0.05, mix(TINT[HAZE], INK.bone, 0.3)),
  (m, s, i) => feather(m, rn(s, i), 0.13, 0.013), (m, s, i) => shard(m, rn(s, i), 0.085, 0.011), (m, s, i) => (i % 2 ? leaf(m, rn(s, i), 0.075) : cap(m, rn(s, i), 0.026)), (m, s, i) => coil(m, rn(s, i), 0.026),
];

// ---- where things sit. Regions follow bones as the body does (see model.js)
const G = { MANTLE: 0, HEAD: 1, PACK: 2, CHARM: 3, ORB0: 4, ORB1: 5, ORB2: 6 }, _w = [];
function weights(region, p) { _w.length = 0; if (region === G.MANTLE) mantleW(p, (b, w) => { if (w > 0.002) _w.push([b, w]); }); else _w.push([[0, B.head, B.pack, B.charm, B.orb0, B.orb1, B.orb2][region], 1]); return _w.slice(0, 4); }
function onMantle(m, th, v, out, lean, fn) {                    // stand something on the shoulder cape, tipped from straight up toward the cloth's own normal
  const p = mantle(th, v, out), a = mantle(th, Math.max(0, v - 0.04), out), b = mantle(th + 0.05, v, out), c = mantle(th - 0.05, v, out), t = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], s = [b[0] - c[0], b[1] - c[1], b[2] - c[2]]; let n = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); if (n[0] * p[0] + n[2] * p[2] < 0) n = n.map((x) => -x);
  m.setBone(G.MANTLE).push().aim([p[0], p[1], p[2]], [n[0] * lean, n[1] * lean + (1 - lean), n[2] * lean]); m.rotateY(Math.atan2(n[0], n[2]) * (1 - lean)); fn(); m.pop();
}
export const strength = (v) => smooth(TOUCHED * 0.75, GIVEN * 1.35, v);

// self -> { key, nat[8], geometry or null, ribbons, wisps, orbs, tint }
export function grow(self) {
  const depth = self.depth || 0, rings = self.rings ? self.rings.length : depth, chord = self.chord, seed = self.seed >>> 0, nat = new Array(8).fill(0), lvl = nat.slice();
  const settled = depth ? 0.45 + 0.55 * smooth(0, 6, depth) : 0, more = 0.7 + 0.12 * Math.min(depth, 9); if (depth) for (let t = 0; t < 8; t++) if (chord[t] >= TOUCHED) { nat[t] = settled * (0.35 + 0.65 * strength(chord[t])); lvl[t] = chord[t] >= GIVEN ? 2 : 1; }
  const m = new Mesher().setBone(G.PACK), r = new Rng(seed, 'grow'), side = r.sign(), cnt = (t, a, b) => (lvl[t] ? Math.max(1, Math.round((lvl[t] === 2 ? b : a) * more * r.range(0.85, 1.2))) : 0), ribbons = [], wisps = []; let k;
  if ((k = cnt(STILL, 2, 5))) {                                 // slabs, one shoulder heavier than the other
    for (let i = 0; i < k; i++) { const s = i % 3 === 2 ? -side : side, j = i % 3 === 2 ? 0 : i - Math.floor((i + 1) / 3), z = r.range(0.85, 1.25) * (lvl[STILL] === 2 ? 1.15 : 0.85); onMantle(m, s * (Math.PI / 2 + r.range(-0.55, 0.55)), clamp(0.24 + j * 0.13 + r.range(-0.03, 0.03), 0.18, 0.72), 0.004 + (j % 2) * 0.006, 0.88, () => { m.rotateX(1.25 - j * 0.10).rotateZ(r.range(-0.35, 0.35)).translate(0, -0.05 * z, 0); slab(m, r, 0.128 * z, 0.110 * z, 0.015 * z); }); }
  }
  if ((k = cnt(TIDE, 2, 4))) {                                  // cords of shells from the pack, a few on the cowl
    for (let i = 0; i < k; i++) { m.setBone(i % 2 ? G.CHARM : G.PACK); const x = side * (i % 2 ? 0.140 : -0.140) + r.range(-0.03, 0.03), z = PZ - 0.045 + r.range(-0.02, 0.02), n = 2 + r.int(0, 2) + (depth > 4 ? 1 : 0); let y = i % 2 ? 1.045 : 1.02; const y0 = y; for (let j = 0; j < n; j++) { y -= 0.050 + r.range(0, 0.02); m.push().translate(x + r.range(-0.006, 0.006), y, z).rotateZ(Math.PI + r.range(-0.4, 0.4)); shell(m, r, 0.024 + 0.010 * r.next()); m.pop(); } m.paint(GOLD2).tube([[x, y0 + 0.03, z + 0.01], [x, (y0 + y) / 2, z], [x, y, z]], 0.0025, { sides: 3 }); }
    for (let i = 0; i < k; i++) onMantle(m, side * r.range(0.5, 2.4), r.range(0.03, 0.16), 0.012, 0.8, () => { m.rotateZ(r.range(-0.6, 0.6)); shell(m, r, r.range(0.018, 0.030)); });
  }
  if ((k = cnt(EMBER, 3, 8))) {                                 // flowers where the hood's edge is folded
    const a0 = side * r.range(0.5, 0.9); m.setBone(G.HEAD); for (let i = 0; i < k; i++) { const a = a0 + side * (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.27, c = Math.cos(a), s = Math.sin(a), arch = 1 - 0.30 * Math.pow(Math.max(0, c), 2.4), q = r.range(0.8, 1.2) * (1 - i * 0.045) * (lvl[EMBER] === 2 ? 1.15 : 0.95); m.push().translate(0.110 * arch * s, 1.506 + (c > 0 ? 0.153 : 0.146) * c, 0.132 - 0.018 * s * s + 0.010 * c).aim([0, 0, 0], [s * 0.85, c * 0.75, 0.55]).rotateY(r.range(0, 6)); bloom(m, r, 0.034 * q, 5); m.pop(); }
  }
  if ((k = cnt(GALE, 3, 7))) {                                  // feathers laid over one shoulder and rising from it, and ribbons with no weight
    for (let i = 0; i < k; i++) { const far = i > 4, s = far ? -side : side, j = far ? i - 5 : i; onMantle(m, s * (1.75 + 0.20 * j), 0.13 + 0.07 * (j % 2), 0.004, 0.45, () => { m.rotateZ(r.range(-0.12, 0.12)).rotateY(Math.PI).rotateX(-0.42 - 0.07 * j); feather(m, r, r.range(0.22, 0.31) * (lvl[GALE] === 2 ? 1.25 : 0.9) * (1 - 0.07 * j), 0.024); }); }
    const nr = Math.min(4, lvl[GALE] + (depth > 3 ? 1 : 0)); for (let i = 0; i < nr; i++) { const s = i % 2 ? -side : side, c = mix(FEATHER, TINT[GALE], r.next()); ribbons.push({ bone: i % 2 ? 'armL' : 'armR', at: mantle((i % 2 ? 1 : -1) * r.range(1.7, 2.4), r.range(0.35, 0.8), 0.006).slice(0, 3), seg: r.range(0.065, 0.095), w: r.range(0.010, 0.017), color: c, end: scale(c, 0.6), light: 1.7, lift: 6.8, feather: 1 }); void s; }
  }
  if ((k = cnt(GLASS, 3, 7))) {                                 // a fan of clear shards from the top of the pack
    m.setBone(G.PACK); for (let i = 0; i < k; i++) { const u = k > 1 ? i / (k - 1) * 2 - 1 : 0, a = u * 0.85 + side * 0.12, l = (0.19 - 0.085 * u * u) * r.range(0.75, 1.2) * (lvl[GLASS] === 2 ? 1.30 : 0.8); m.push().translate(-u * 0.085, 1.300 - 0.012 * u * u, PZ + 0.020 + r.range(-0.03, 0.02)).rotateZ(a).rotateX(-0.22 + r.range(-0.12, 0.12)).rotateY(r.range(0, 3)); shard(m, r, l, 0.015 + 0.007 * r.next()); m.pop(); }
    if (lvl[GLASS] === 2) for (let i = 0; i < 3; i++) onMantle(m, -side * r.range(1.2, 2.1), r.range(0.12, 0.42), -0.004, 0.55, () => { m.rotateZ(r.range(-0.4, 0.4)); shard(m, r, r.range(0.06, 0.11), 0.011); });
  }
  if ((k = cnt(LOAM, 3, 6))) {                                  // caps on the pack and its mat, a sprout at the shoulder
    m.setBone(G.PACK); for (let i = 0; i < k; i++) { const top = i % 3 !== 2, x = top ? r.range(-0.085, 0.085) : side * r.range(0.05, 0.14), q = r.range(0.75, 1.5) * (lvl[LOAM] === 2 ? 1.2 : 0.85) * (i === 0 ? 1.35 : 1); m.push().translate(x, top ? 1.318 : 1.074, top ? PZ + r.range(-0.045, 0.03) : PZ - 0.02).rotateZ(-x * 2.2 + r.range(-0.2, 0.2)).rotateX(-0.25 + r.range(-0.2, 0.2)); cap(m, r, 0.030 * q); m.pop(); }
    const ns = lvl[LOAM] + (depth > 4 ? 1 : 0); for (let i = 0; i < ns; i++) onMantle(m, side * (Math.PI / 2 + r.range(-0.4, 0.7)) * (i % 2 ? -1 : 1), r.range(0.10, 0.3), 0, 0.35, () => sprout(m, r, r.range(0.10, 0.15) * (lvl[LOAM] === 2 ? 1.2 : 0.9)));
  }
  if ((k = cnt(SPARK, 1, 3))) {                                 // whiskers, and a coil or two
    m.setBone(G.PACK); for (let i = 0; i < k; i++) { const x = -side * (0.085 - i * 0.045); m.push().translate(x, 1.300, PZ + 0.02).rotateZ(-x * 1.6 + r.range(-0.15, 0.15)); const p = whisker(m, r, r.range(0.24, 0.36) * (lvl[SPARK] === 2 ? 1.25 : 1)); const M = m.m.elements; wisps.push({ kind: 'tip', at: [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]] }); m.pop(); }
    if (lvl[SPARK] === 2) for (let i = 0; i < 2; i++) onMantle(m, side * r.range(0.9, 2.2), r.range(0.15, 0.4), 0.002, 0.8, () => coil(m, r, 0.020));
  }
  // far down a path, a few small things of your strongest natures keep you company, turning slowly behind the hood
  const top = ranked(chord), orbs = depth >= 4 ? Math.min(3, 1 + Math.floor((depth - 4) / 2)) : 0; for (let i = 0; i < orbs; i++) { m.setBone(G.ORB0 + i).push().translate(0, 1.6, -0.3).scale(i ? 1.0 : 1.45).translate(0, -0.035, 0); bits[top[Math.min(top.length - 1, i % 2)]](m, seed % 991, i); m.pop(); }
  let geometry = null; if (m.count) { geometry = skinIt(m.build({ crease: 40 }), weights, () => [0, 0]); geometry.userData.triangles = m.triangles; }
  return { key: keyOf(self), nat, lvl, depth, rings, seed, geometry, ribbons, wisps, orbs, side };
}
export const keyOf = (self) => `${self.seed}|${self.depth || 0}|${self.chord.map((v) => Math.round(v * 50)).join()}`;
