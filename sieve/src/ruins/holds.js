// Hard places: a few hundred meters off, on most worlds, a round of ground where one nature is all there is,
// and more of it than anybody can stand who has none of it. Its rim asks a little, its middle a lot. In the
// middle, on a post, hangs a button. One sees its light from the rim. What happens to somebody who goes in
// unready is not decided here: this says where they are and how much is asked of them there.
//
//   const H = new Holds({ stage, terra, world, bus, planet, self, from, taken: [ids] })    tone: 0..7 makes every one of that kind (for looking at)
//   H.update(dt, t, player)     H.at -> { hold, depth 0..1, asks 0..0.5 } | null   (one object, reused)
//   H.near(pos, r, out) -> [hold] nearest first    H.nearest(pos, r) -> hold | null
//   H.button(hold) -> { pos, taken }    H.take(hold)    H.light -> { pos, radius, color } | null    H.dispose()
//   H.floor(pos, step), H.push(pos, r)  as landmarks have them: the stones in there are solid
//   hold { id, tone, pos, radius, need, name, up, F, taken }      need: what is asked in the middle; at the rim it is always RIM
//   holdsOf(world, terra).near(dir, meters, out, few) -> [hold] (few: how many new ones may be worked out now; .more: some were not): where they are, a pure function of the world
//
// What each is (KINDS below) says without words what one ought to be to go in there:
//   Still   an instant that never finished: a burst of stones and a shower of rain, hanging      Tide    a piece of sea standing on dry land
//   Ember   a hollow of cold; one sees the warmth go up out of it                                 Haze    a pool of fog so thick that it has a surface
//   Gale    the wind that never stops                                                              Glass   needles, light breaking, ground like a mirror
//   Loam    roots, and ground that breathes                                                        Spark   a burnt field where small lightning lives
//
// How it is drawn: the air of it and all that has happened to its ground are one pass over a drum that stands round it
// (AIR_F: the ground is found on the picture, the air is walked through). Then stones (one mesh), threads or shafts of
// light, motes, and from far away a plume. Six draws for one place, three places at most, nothing beyond FAR.
import * as THREE from '../three.js';
import { Rng } from '../core/hash.js';
import { mix, shift, scale as dim, INK } from '../core/color.js';
import { cast, fx, lit, U, NOISE_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { Mesher } from '../gfx/kit.js';
import { TINT, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { clamp, damp, lerp, smooth, norm, dot, TAU } from '../core/math.js';
import { Cells, landmarksOf, floorOn, pushOut } from './landmarks.js';
import { Kit, Glows, stoneMat, frame, setFrame, toWorld, toLocal, build, WIRE } from './parts.js';

export const RIM = 0.16, CELL = 720, FAR = 700, AWAY = 220;    // what a rim asks; one to a cell of this size; nothing is drawn beyond; never this near to where one lands
const WAKE = 690, GRID = 41, SPAN = 1.22, HOLD_MAX = 3;         // when one is made ready; its ground: samples a side, and how far they reach, in radii

//        names a person may read                                                         asked in the middle   height of its air (of the radius)
const KINDS = [
  { names: ['a stopped place', 'where it stopped', 'an unfinished moment'], need: [0.30, 0.44], high: 0.62 },
  { names: ['a standing sea', 'the sea that stayed', 'water with no shore'], need: [0.32, 0.48], high: 0.44 },
  { names: ['a cold hollow', 'where the warmth goes', 'the cold hearths'], need: [0.30, 0.46], high: 0.55 },
  { names: ['a deep fog', 'the fog pool', 'where the path went under'], need: [0.32, 0.50], high: 0.30 },
  { names: ['the wind\'s own field', 'where it never lets up', 'the long gust'], need: [0.30, 0.46], high: 0.50 },
  { names: ['a field of needles', 'the splintered ground', 'where light breaks'], need: [0.32, 0.50], high: 0.45 },
  { names: ['breathing ground', 'where the roots meet', 'the sleeping field'], need: [0.30, 0.46], high: 0.42 },
  { names: ['the burnt field', 'where lightning lives', 'the humming field'], need: [0.34, 0.50], high: 0.42 },
];

// ---------------------------------------------------------------- where
// How well each nature suits the climate. A hard place is never of the world's strongest nature: what it asks for has to be looked for.
function suits(w) {
  const c = Math.max(0, -w.heat), a = w.air, L = w.kind === 'moon' ? [1, 0, 0.8, 0, 0, 1.1, 0, 0.8] : w.kind === 'dark' ? [1, 0.4, 0.8, 0.9, 0.5, 1.1, 0.5, 1] : [0.85, 0.35 + w.wet, 0.55 + c * 0.9, 0.35 + a.fogness * 0.7, 0.35 + a.wind * 0.8, 0.7 + c * 0.6 + (1 - w.wet) * 0.2, 0.35 + w.life * 0.8, 0.5 + a.storm];
  return L.map((v, i) => (i === w.nature[0] ? 0 : v * (1.12 - w.chord[i]) ** 1.5));
}
// what the ground says to each: up on something or down in something, near water, high, green
const FITS = [
  () => 0.3, (q) => (q.above < 9e3 ? Math.exp(-Math.max(0, q.above - 1) / 22) : 0) + 0.35 * q.moist * smooth(4, -6, q.up), (q) => 0.1 + 0.75 * q.high + 0.7 * smooth(3, -9, q.up),
  (q) => 1.1 * smooth(2, -12, q.up), (q) => 1.2 * smooth(-1, 12, q.up) + 0.2 * q.high, (q) => 0.15 + 0.7 * q.high + 0.3 * smooth(0, 9, q.up), (q) => q.moist * (0.35 + 0.7 * q.veg) * (1 - 0.6 * q.high), (q) => 0.55 * (1 - q.veg) + 0.35 * smooth(0, 8, q.up),
];
// how far u is, on its own side, from the line halfway between a and b (of the radius)
const nearer2 = (u, a, b) => (dot(u, a) - dot(u, b)) / Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const RING = [0.4, 0.72, 0.98], memo = new WeakMap(), _d = [0, 0, 0], _p = [0, 0, 0], _n = [];
const turnOf = (F, x, z, R, out) => { const y = Math.sqrt(R * R - x * x - z * z); for (let i = 0; i < 3; i++) out[i] = (F.x[i] * x + F.y[i] * y + F.z[i] * z) / R; return out; };
export function holdsOf(world, terra, force = null) {
  let by = memo.get(world); if (!by) memo.set(world, by = new Map()); let c = by.get(force); if (c) return c; const none = world.kind === 'silent' || world.kind === 'one', W = suits(world), marks = none ? null : landmarksOf(world), spots = new Map();
  const cells = new Cells(world, CELL, 0x401d, (id, dir, r) => (none ? null : { id: `H${id}`, dir, seed: r.u32() })), spot = (s) => { let h = spots.get(s.id); if (h === undefined) { if (spots.size > 3000) spots.clear(); spots.set(s.id, h = settle(s, world, terra, W, marks, force, cells.near(s.dir, 1100, []).filter((o) => o !== s))); } return h; }, L = [];
  c = { cells, more: false, near(dir, m, out = [], few = 1e9) { out.length = 0; c.more = false; for (const s of cells.near(dir, m + 160, L)) { if (!spots.has(s.id) && few-- <= 0) { c.more = true; continue; } const h = spot(s); if (h && dot(h.up, dir) > Math.cos(Math.min(3.1, m / world.radius))) out.push(h); } return out; } }; by.set(force, c); return c;
}
// Of fourteen places in its cell, those that are fairly even and dry; of those, and of the natures, the pair that suits best, or nearly.
function settle(s, world, T, W, marks, force, others) {
  const r = new Rng(s.seed, 'hold'), R0 = r.range(48, 88), F0 = frame(s.dir, r.next() * TAU), sea = T.sea ?? null, L = [], S = []; let sum = 0; const lm = marks.near(s.dir, 520, []).slice();
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, d = i ? 62 * Math.sqrt(i) : 0; turnOf(F0, Math.sin(a) * d, Math.cos(a) * d, T.R, _d); const up = norm(_d), o = T.sample(up[0], up[1], up[2]), h = o.alt, q = { above: sea === null ? 9e3 : h - sea, high: o.high, moist: o.moist, veg: o.veg, up: 0 }; if (q.above < 0.6 || others.some((n) => nearer2(up, s.dir, n.dir) * T.R < 125)) continue;      // well inside its own share of the land: two never touch
    const F = frame(up, 0); let ok = null;
    for (const R of [R0, 47]) {                                   // a little smaller, where there is no room
      let gx = 0, gz = 0, m = 0, dry = 0, bad = 0; const H = [];
      for (let k = 0; k < 24; k++) { const b = k / 8 * TAU + (k >> 3) * 0.26, e = R * RING[k >> 3], x = Math.sin(b) * e, z = Math.cos(b) * e, y = T.alt(turnOf(F, x, z, T.R, _d)) - h; if (Math.abs(y) > R * 0.5) { dry = -1; break; } H.push(x, y, z); gx += x * y; gz += z * y; m += y / 24; if (sea === null || y + h > sea + 0.3) dry++; }
      if (dry < 0) continue; const I = 4 * R * R * (RING[0] ** 2 + RING[1] ** 2 + RING[2] ** 2); gx /= I; gz /= I; for (let k = 0; k < 72; k += 3) bad = Math.max(bad, Math.abs(H[k + 1] - m - gx * H[k] - gz * H[k + 2])); const slope = Math.hypot(gx, gz); if (slope < 0.3 && bad < R * 0.14 && Math.abs(m) < R * 0.13 && dry >= 21) { ok = { R, even: 1 - 0.5 * slope / 0.3 - 0.4 * bad / (R * 0.14) }; break; }
    }
    if (!ok || lm.some((l) => { const e = Math.acos(Math.min(1, dot(l.dir, up))) * T.R; return e < ok.R + 25 + l.size * 0.5; })) continue;
    let far = 0; for (let k = 0; k < 6; k++) far += T.alt(turnOf(F, Math.sin(k * 1.05) * 170, Math.cos(k * 1.05) * 170, T.R, _d)) / 6; q.up = h - far;
    for (let t = 0; t < 8; t++) { const v = force === null ? (W[t] * (0.16 + FITS[t](q)) * ok.even) ** 2 : t === force ? (0.16 + FITS[t](q)) ** 2 * ok.even : 0; if (v > 0) { L.push({ up, h, R: ok.R, t }); S.push(v); sum += v; } }
  }
  // Gale looks the way the wind blows here (game.js turns the wind in the same axes)
  if (!sum) return null; const b = L[r.weighted(S)], K = KINDS[b.t], k = T.R + b.h, yaw = r.next() * TAU, need = lerp(K.need[0], K.need[1], r.next());
  return { id: s.id, tone: b.t, seed: s.seed, radius: Math.round(b.R), need: Math.round(need * 100) / 100, name: r.pick(K.names), up: b.up, pos: b.up.map((c) => c * k), F: frame(b.up, b.t === GALE ? Math.PI / 2 - world.air.windDir : yaw), yaw, taken: false };
}

// ---------------------------------------------------------------- what stands there (pure; runs in the worker)
// site: { tone, seed, size, radius, h: its ground, top, tx, tz: how high the fog stands } -> { geo, solids, button: [x,y,z], tops: where lightning likes to go, tris }
export function buildHold(site, world) {
  const k = new Kit(site, world), b = k.b, P = k.pal, r = k.on('place'), R = site.radius, tint = TINT[site.tone], tops = [], at = (a, d) => [Math.sin(a) * d, Math.cos(a) * d];
  const lean = (x, y, z, dir, f) => { b.push().aim([x, y, z], dir); f(); b.pop(); };
  if (site.tone === STILL) {                                     // a thing that burst, and had only just begun to
    for (let i = 0; i < 78; i++) { const a = i * 2.39996, e = 0.06 + 0.94 * ((i * 0.618) % 1), d = R * lerp(0.1, 0.74, Math.sqrt((i + 1) / 79)) * r.range(0.8, 1.15), up = Math.sin(e * 1.35), y = 0.5 + d * 0.5 * up * r.range(0.6, 1.1), [x, z] = at(a, d), s = 0.16 + 1.5 * r.next() ** 2.6 * smooth(0, 0.5, d / R) + 0.1; k.rock(x, k.G(x, z) + y + s, z, s, { sx: r.range(0.7, 1.3), sy: r.range(0.55, 1), cuts: 6, detail: s > 0.75 ? 1 : 0, color: mix(P.stone, P.pale, 0.35) }); }
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3, [x, z] = at(a, R * 0.16), h = r.range(3.2, 5.4); for (let j = 0; j < 4; j++) { const y = k.G(x, z) + j * h * 0.29 + j * j * 0.17, o = j * 0.16; k.slab(x * (1 + o * 0.25), z * (1 + o * 0.25), 1.35, h * 0.26, 0.62, { yaw: a + j * 0.13, lean: 0.05 * j, leanAt: a, y, sink: j ? 0 : 1, rows: 3, taper: 0.98, slant: 0.12, color: P.pale, solid: !j }); } }      // standing stones, coming apart
  } else if (site.tone === TIDE) {                                // what lies on a sea's floor: something's ribs, weed that leans with it
    const bone = shift(P.bone, { l: 0.04 }), c = at(0.6, R * 0.42); b.push(); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const u = i / 8, w = 3.6 * Math.sin((0.16 + 0.84 * u) * 2.8) + 0.5, x0 = c[0] + (u - 0.5) * 17, z0 = c[1], y = k.G(x0, z0) - 0.5, br = s > 0 && (i === 3 || i === 6) ? 0.45 : 1, pts = Array.from({ length: 7 }, (_, j) => { const v = j / 6 * br, a = v * 2.5; return [x0 + v * 0.9, y + Math.sin(a * 0.72) * w * 1.35, z0 + s * (Math.sin(a) * w * 0.9 + 0.25)]; }); k.limb(pts, [0.27, 0.25, 0.23, 0.2, 0.16, 0.12, 0.06], { sides: 6, rough: 0.07, color: bone }); } b.pop();
    k.limb(Array.from({ length: 8 }, (_, i) => { const x = c[0] - 9.6 + i * 2.9; return [x, k.G(x, c[1]) + 0.12 - (i > 6 ? 0.5 : 0), c[1] + Math.sin(i * 0.9) * 0.3]; }), [0.1, 0.4, 0.46, 0.44, 0.4, 0.36, 0.5, 0.2], { sides: 7, rough: 0.22, freq: 2.2, color: bone });
    for (let i = 0; i < 46; i++) { const a = i * 2.39996 + 1, d = R * lerp(0.14, 0.9, Math.sqrt(((i * 0.618) % 1))), [x, z] = at(a, d), y = k.G(x, z) - 0.1, h = r.range(1.4, 5.2) * (1 - 0.35 * d / R), t = [Math.cos(a), 0, -Math.sin(a)], w = r.range(0.07, 0.17), pts = Array.from({ length: 6 }, (_, j) => { const v = j / 5; return [x + t[0] * v * v * h * 0.55, y + h * v * (1 - 0.18 * v), z + t[2] * v * v * h * 0.55]; }); b.paint(mix(shift(P.leaf, { l: -0.04 }), tint, 0.35)).blade(pts, [w * 0.5, w, w, w * 0.9, w * 0.6, 0.01], [Math.sin(a), 0.2, Math.cos(a)], { mat: (u, v) => ({ sway: 0.05 + 0.4 * v, gloss: 0.3 }) }); }
    k.rubble(0, 0, R * 0.2, R * 0.9, 14, 0.9, { sy: 0.6 });
  } else if (site.tone === EMBER) {                               // rings of stones where they tried to keep a fire, nearer and nearer to the middle, and nearer together
    const ice = mix(world.pal.snow, INK.pale, 0.3), coal = dim(INK.shadow, 0.8); for (let i = 0; i < 9; i++) { const a = i * 0.83 + 0.4, d = R * lerp(0.86, 0.1, (i / 8) ** 0.8), [x, z] = at(a, d), y = k.G(x, z), q = r.range(1.0, 1.35); for (let j = 0; j < 9; j++) { if (r.chance(0.1)) continue; const e = j / 9 * TAU, [u, v] = at(e, q), s = r.range(0.24, 0.4); k.rock(x + u, k.G(x + u, z + v) + s * 0.4, z + v, s, { cuts: 5, detail: 0, color: mix(P.dark, ice, 0.12) }); } for (let j = 0; j < 4; j++) { const e = j * 0.9 + i, [u, v] = at(e, 0.5); b.paint(mix(coal, ice, j === 3 ? 0.4 : 0.05), { gloss: 0.1 }).tube([[x - u, y + 0.05 + j * 0.05, z - v], [x + u * 0.5, y + 0.2 + j * 0.05, z + v * 0.5]], [0.075, 0.055], { sides: 5 }); } if (i < 6) k.block(x + Math.sin(a + 1.2) * 1.9, y + 0.12, z + Math.cos(a + 1.2) * 1.9, 1.5, 0.22, 0.42, { yaw: a + 2.7, color: mix(P.wood, ice, 0.35) }); }
    for (let i = 0; i < 64; i++) { const a = i * 2.39996, d = R * lerp(0.16, 0.97, Math.sqrt((i + 0.5) / 64)), [x, z] = at(a, d), n = 4 + (i % 4), tall = i % 7 === 3 ? 2.1 : 1, y = k.G(x, z); for (let j = 0; j < n; j++) { const e = a + j * 1.9 + r.next(), h = tall * r.range(0.5, 2.4) * (1.25 - 0.5 * d / R), u = r.range(0.25, 0.6); b.paint(mix(ice, [0.16, 0.30, 0.44], r.range(0.35, 0.85)), { gloss: 0.9 }); lean(x + Math.sin(e) * 0.2, y - 0.15, z + Math.cos(e) * 0.2, [Math.sin(e) * u, 1, Math.cos(e) * u], () => b.lathe([[h * 0.13, 0], [h * 0.12, h * 0.6], [0, h]], { sides: 5 })); } }      // ice that has pushed up out of the ground
    for (let i = 0; i < 5; i++) { const [x, z] = at(i * 1.26 + 1, R * r.range(0.3, 0.8)), y = k.G(x, z), h = r.range(5, 8), wood = mix(P.bark, ice, 0.4), lx = r.range(-0.7, 0.7); k.limb([[x, y - 0.6, z], [x + lx * 0.4, y + h * 0.35, z + 0.2], [x + lx, y + h * 0.7, z - 0.1], [x + lx * 1.4, y + h, z + 0.3]], [0.36, 0.25, 0.15, 0.03], { sides: 6, rough: 0.12, color: wood }); for (let j = 0; j < 7; j++) { const v = 0.35 + j * 0.085, e = j * 2.4, l = h * 0.34 * (1.1 - v), p = [x + lx * v * 1.2, y + h * v, z + 0.1]; k.limb([p, [p[0] + Math.sin(e) * l * 0.6, p[1] + l * 0.25, p[2] + Math.cos(e) * l * 0.6], [p[0] + Math.sin(e + 0.3) * l, p[1] + l * 0.75, p[2] + Math.cos(e + 0.3) * l]], [0.09, 0.055, 0.015], { sides: 4, rough: 0.05, color: wood, cap: false }); } }
  } else if (site.tone === HAZE) {                                // posts that marked a way across, their heads still above it
    for (let i = 0; i < 13; i++) { const t = i / 12, a = 0.5 + t * 2.6, d = R * lerp(1.04, 0.08, t), [x, z] = at(a, d), y = k.G(x, z), h = Math.max(2, site.top + site.tx * x + site.tz * z - y) + r.range(1.5, 2.7), l = r.range(-0.12, 0.12), e = a + 1.57; b.paint(k.tint(mix(P.wood, INK.shadow, 0.3))).tube([[x, y - 0.8, z], [x + l * h * 0.5, y + h * 0.5, z], [x + l * h, y + h, z + l]], [0.1, 0.085, 0.07], { sides: 6 }); k.solids.push({ x, z, r: 0.14, y0: y - 1, y1: y + h }); b.paint(P.wood).push().translate(x + l * h, y + h - 0.42, z).rotateY(e).rotateZ(r.range(-0.12, 0.12)).box(1.1, 0.09, 0.05, { center: true }).pop(); if (i % 3 === 1) { b.paint(P.hole).tube([[x + l * h + Math.cos(e) * 0.45, y + h - 0.45, z - Math.sin(e) * 0.45], [x + l * h + Math.cos(e) * 0.45, y + h - 0.8, z - Math.sin(e) * 0.45]], 0.008, { sides: 3, mat: { sway: WIRE } }); b.paint(P.metal, { gloss: 0.4 }).push().translate(x + l * h + Math.cos(e) * 0.45, y + h - 1.1, z - Math.sin(e) * 0.45).lathe([[0.06, 0], [0.11, 0.03], [0.11, 0.2], [0.04, 0.31]], { sides: 6 }).pop(); } }
    for (let i = 0; i < 12; i++) { const [x, z] = at(i * 2.39996 + 2, R * r.range(0.25, 0.9)), g = k.G(x, z), h = Math.max(1.2, site.top + site.tx * x + site.tz * z - g) * r.range(0.6, 1.25), w = r.range(0.7, 1.5); k.slab(x, z, w, h, w * 0.7, { yaw: r.next() * 3, lean: r.range(0, 0.14), leanAt: r.next() * 6, taper: r.range(0.5, 0.85), color: P.dark }); }
  } else if (site.tone === GALE) {                                // poles, all bent one way (+z), with what is left of their cloth
    const cloth = [mix(P.cloth, tint, 0.3), mix(P.cloth, P.accent, 0.45), mix(INK.bone, tint, 0.3)]; for (let i = 0; i < 38; i++) { const a = i * 2.39996 + 0.7, d = R * lerp(0.08, 0.96, Math.sqrt((i + 0.5) / 38)), [x, z] = at(a, d), y = k.G(x, z), h = r.range(4.2, 8.6), bend = r.range(0.28, 0.46), pts = Array.from({ length: 6 }, (_, j) => { const v = j / 5; return [x, y - 0.6 + (h + 0.6) * v * (1 - 0.13 * v * v), z + bend * h * v * v]; }), top = pts[5]; b.paint(k.tint(P.wood)).tube(pts, [0.085, 0.075, 0.065, 0.055, 0.045, 0.035], { sides: 5 }); k.solids.push({ x, z, r: 0.12, y0: y - 1, y1: y + 2.4 });
      const n = i % 3 === 2 ? 1 : 2, C = cloth[i % 3]; for (let j = 0; j < n; j++) { const L = r.range(4, 10) / (j + 1), w = r.range(0.2, 0.52), y1 = top[1] - 0.25 - j * 0.9, z1 = top[2] - j * 0.35, row = Array.from({ length: 11 }, (_, m) => { const v = m / 10, q = w * (1 - 0.75 * v * v); return [[x, y1 + q - v * L * 0.09, z1 + v * L], [x, y1 - q - v * L * 0.09, z1 + v * L]]; }), o = { color: (u, v) => shift(C, { l: 0.03 - 0.05 * v }), mat: (u, v) => ({ sway: 0.05 + 0.4 * v }) }; b.paint(C); b.grid(row, o).grid(row, { ...o, flip: true }); } }
    for (let i = 0; i < 18; i++) { const [x, z] = at(i * 2.39996, R * r.range(0.2, 0.95)), s = r.range(0.5, 1.5); k.rock(x, k.G(x, z) + s * 0.2, z, s, { sx: 0.55, sy: 0.6, sz: 1.7, cuts: 5, detail: 1, color: P.pale }); k.solids.push({ x, z, r: s * 0.6, y0: -50, y1: k.G(x, z) + s * 0.6 }); }      // worn long by it
    for (let i = 0; i < 170; i++) { const [x, z] = at(i * 2.39996 + 0.2, R * Math.sqrt((i + 1) / 171) * 0.97), y = k.G(x, z), h = r.range(0.35, 0.8); b.paint(shift(mix(P.leaf, P.sand, 0.45), { l: r.range(-0.03, 0.05) })); for (let j = -1; j < 2; j++) { const u = x + j * 0.09; b.tri([u - 0.035, y - 0.04, z], [u + 0.035, y - 0.04, z], [u + j * 0.1, y + h * 0.34, z + h], { mat: (m, v) => ({ sway: 0.12 * v }) }); } }      // grass combed flat
  } else if (site.tone === GLASS) {                               // everything points away from the middle
    const ice = mix(tint, INK.pale, 0.45); for (let i = 0; i < 74; i++) {
      const a = i * 2.39996 + r.gauss() * 0.15, q = Math.sqrt((i + 3) / 77), d = R * lerp(0.05, 0.97, q), [x, z] = at(a, d), big = i % 6 === 2, H = (big ? r.range(8, 15) : r.range(1.6, 5.5)) * (1.1 - 0.3 * q), n = big ? 8 : 5; k.solids.push({ x, z, r: H * 0.07 + 0.15, y0: k.G(x, z) - 1, y1: k.G(x, z) + 2.5 });
      for (let m = 0; m < n; m++) { const h = m ? H * r.range(0.2, 0.75) : H, w = h * r.range(0.04, 0.07) + 0.05, e = m * 2.4 + i, o = m ? H * 0.055 * r.range(0.6, 1.8) : 0, X = x + Math.sin(e) * o, Z = z + Math.cos(e) * o, u = r.range(0.35, 0.75), s = m ? r.range(0.15, 0.6) : 0, c = shift(mix(ice, m % 3 ? TINT[GLASS] : TINT[HAZE], r.range(0, 0.4)), { l: r.range(-0.14, 0.03) }); b.paint(c); lean(X, k.G(X, Z) - 0.4, Z, [Math.sin(a) * u + Math.sin(e) * s, 1, Math.cos(a) * u + Math.cos(e) * s], () => b.lathe([[w * 0.8, 0], [w, h * 0.45], [0, h]], { sides: m ? 3 : 5, mat: (p, v) => ({ gloss: 0.95, glow: 0.03 + 0.25 * v * v }) })); } }
    for (let i = 0; i < 60; i++) { const [x, z] = at(i * 2.39996 + 1.3, R * Math.sqrt((i + 1) / 61) * 0.98), y = k.G(x, z), s = r.range(0.2, 0.75), e = r.next() * TAU; b.paint(mix(ice, INK.pale, 0.3), { gloss: 1 }).push().translate(x, y - 0.05, z).rotateY(e).rotateZ(r.range(0.3, 1.2)); b.tri([0, 0, -s * 0.3], [s * 0.16, s, 0], [0, 0, s * 0.36]).tri([0, 0, s * 0.36], [s * 0.16, s, 0], [0, 0, -s * 0.3]).pop(); }
  } else if (site.tone === LOAM) {                                // roots that come from all round and meet over the post
    const root = mix(P.bark, tint, 0.18), pale = shift(mix(tint, INK.bone, 0.4), { l: 0.05 }); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + r.gauss() * 0.12, far = R * r.range(0.55, 0.99), w = r.range(0.32, 0.72), n = 11, wob = r.range(-0.5, 0.5), over = i % 3 === 0, pts = [], rad = []; for (let j = 0; j < n; j++) { const v = j / (n - 1), d = lerp(far, over ? 0.25 : 3.4, v), e = a + wob * Math.sin(v * 3) * 0.55 + v * 0.5, [x, z] = at(e, d), hump = Math.sin(v * 9 + i) * 0.5 * (1 - v) * w, arch = over ? 7.6 * smooth(0.42, 0.98, v) : 2.6 * Math.sin(smooth(0.5, 1, v) * Math.PI) * (i % 2); pts.push([x, k.G(x, z) + hump + arch - w * 0.35 - (j ? 0 : 0.7), z]); rad.push(w * (0.35 + 0.65 * Math.sin((0.1 + 0.75 * v) * Math.PI)) * (over ? 1 - 0.45 * v : 1)); } k.limb(pts, rad, { sides: 7, rough: 0.2, freq: 1.3, color: root }); for (let j = 3; j < n - 1; j += 2) { const p = pts[j], s = r.range(0.07, 0.2); b.paint(pale, { glow: 0.9 }).push().translate(p[0] + r.gauss() * 0.2, p[1] + rad[j] * 0.86, p[2] + r.gauss() * 0.2).ball(s, { detail: 0 }).pop(); } }
    for (let i = 0; i < 44; i++) { const [x, z] = at(i * 2.39996 + 0.5, R * Math.sqrt((i + 2) / 46) * 0.96), y = k.G(x, z), h = 0.15 + 1.15 * r.next() ** 2, w = h * r.range(0.3, 0.55) + 0.06; b.paint(pale).tube([[x, y - 0.1, z], [x + 0.04, y + h, z]], [w * 0.16, w * 0.12], { sides: 5, cap: false }); b.paint(mix(root, tint, 0.6)).push().translate(x + 0.04, y + h, z).lathe([[w * 0.95, -w * 0.22], [w, -w * 0.1], [w * 0.65, w * 0.24], [0, w * 0.36]], { sides: 8, mat: (u, v) => ({ gloss: 0.3, glow: v < 0.2 ? 0.7 : 0.02 }) }).disc(w * 0.94, { y: -w * 0.2, sides: 8, color: pale, mat: { glow: 0.5 } }).pop(); }
  } else {                                                       // rods that somebody put up, and what became of them; black stones, fused sand
    const black = mix(INK.shadow, P.rock, 0.25), fused = mix(tint, INK.hull3, 0.45); for (let i = 0; i < 17; i++) { const a = i * 2.39996 + 0.9, d = R * lerp(0.13, 0.9, Math.sqrt((i + 0.3) / 17)), [x, z] = at(a, d), y = k.G(x, z), h = r.range(6.5, 12.5), l = r.range(-0.1, 0.1), m = r.range(-0.1, 0.1), top = [x + l * h, y + h, z + m * h]; b.paint(P.metal, { gloss: 0.45 }).tube([[x, y - 0.5, z], [x + l * h * 0.5, y + h * 0.5, z + m * h * 0.5], top], [0.085, 0.06, 0.03], { sides: 5 }); b.paint(mix(P.metal, tint, 0.4), { gloss: 0.6, glow: 0.7 }).push().translate(...top).ball(0.15, { detail: 1 }).pop(); b.paint(P.rust).push().translate(x + l * h * 0.75, y + h * 0.75, z + m * h * 0.75).lathe([[0.05, 0], [0.4, 0.02], [0.4, 0.05], [0.05, 0.07]], { sides: 9 }).pop(); k.solids.push({ x, z, r: 0.14, y0: y - 1, y1: y + h }); tops.push(top[0], top[1], top[2]); for (let j = 0; j < 3; j++) { const [u, v] = at(j * 2.1 + i, 2.3); b.paint(P.metal, { sway: WIRE }).tube([[x + l * h * 0.6, y + h * 0.6, z + m * h * 0.6], [x + u, k.G(x + u, z + v), z + v]], 0.012, { sides: 3, cap: false }); } }
    for (let i = 0; i < 30; i++) { const [x, z] = at(i * 2.39996 + 2.2, R * Math.sqrt((i + 1) / 31) * 0.97), s = 0.22 + r.next() ** 2 * 1.3; k.rock(x, k.G(x, z) + s * 0.25, z, s, { cuts: 6, detail: s > 0.7 ? 1 : 0, color: black, mat: { gloss: 0.4 } }); if (s > 0.8) k.solids.push({ x, z, r: s * 0.8, y0: -50, y1: k.G(x, z) + s * 0.8 }); }
    for (let i = 0; i < 26; i++) { const [x, z] = at(i * 2.39996 + 0.4, R * r.range(0.1, 0.9)), y = k.G(x, z), h = r.range(0.3, 1.3); let q = [x, y - 0.1, z]; const pts = [q]; for (let j = 0; j < 4; j++) pts.push(q = [q[0] + r.gauss() * 0.14, q[1] + h / 4, q[2] + r.gauss() * 0.14]); b.paint(fused, { gloss: 0.8, glow: 0.12 }).tube(pts, [0.07, 0.06, 0.045, 0.035, 0.01], { sides: 4 }); }
  }
  // the edge: small stones somebody has laid there, so that nobody walks in without knowing
  k.on('edge'); for (let i = 0, n = Math.round(R * 0.62); i < n; i++) { const a = (i + k.r.range(-0.25, 0.25)) / n * TAU, [x, z] = at(a, R * (1 + k.r.range(-0.006, 0.006))), s = k.r.range(0.2, 0.42); k.rock(x, k.G(x, z) + s * 0.25, z, s, { cuts: 5, detail: 0, color: P.pale }); }
  // the middle: a low round step, a post, and an arm from which the button hangs
  k.on('post'); const g = k.G(0, 0), wood = site.tone === GLASS || site.tone === STILL ? P.pale : mix(P.wood, INK.shadow, 0.15); b.paint(P.stone).push().translate(0, k.low(0, 0, 1.2), 0).lathe([[1.5, -0.5], [1.46, 0.16], [1.34, 0.22], [1.0, 0.23], [0.98, 0.4], [0.9, 0.45], [0, 0.46]], { sides: 13, warp: (a, q, y) => [q * (1 + 0.05 * k.n(Math.sin(a) * 2, y * 3, Math.cos(a) * 2)), y] }).pop(); const y = k.low(0, 0, 1.2) + 0.44; k.solids.push({ x: 0, z: 0, r: 1.42, y0: y - 1, y1: y - 0.22 }, { x: 0, z: 0, r: 0.95, y0: y - 1, y1: y }); void g;
  b.paint(tint, { glow: 0.7 }).push().translate(0, y - 0.205, 0).lathe([[1.22, 0], [1.22, 0.012], [1.16, 0.012], [1.16, 0]], { sides: 26 }).pop(); k.block(-0.2, y - 0.1, 0, 0.15, 1.75, 0.15, { color: wood, bevel: 0.02 }); k.block(0.02, y + 1.5, 0, 0.62, 0.09, 0.1, { color: wood, tilt: 0.05 }); k.block(-0.2, y + 1.64, 0, 0.27, 0.05, 0.27, { color: P.stone, bevel: 0.01 }); k.solids.push({ x: -0.2, z: 0, r: 0.12, y0: y, y1: y + 1.7 }); b.paint(INK.shadow, { sway: WIRE }).tube([[0.22, y + 1.52, 0], [0.22, y + 1.24, 0]], 0.004, { sides: 3, cap: false }); for (let i = 0; i < 7; i++) { const [x, z] = at(i * 2.4, 0.55 + 0.12 * (i % 3)); k.rock(x, y + 0.03, z, k.r.range(0.05, 0.11), { cuts: 4, detail: 0, color: P.pale }); }
  for (let i = 0, Q = b.pos, M = b.mat; i < b.count; i++) M[i * 4 + 3] *= lerp(0.42, 1, smooth(-0.05, 0.7, Q[i * 3 + 1] - k.G(Q[i * 3], Q[i * 3 + 2])));      // darker at the foot
  const geo = k.done({ crease: site.tone === GLASS || site.tone === EMBER ? 20 : 38, bake: false }); return { geo, solids: k.solids, button: [0.22, y + 1.19, 0], tops, tris: geo.index.count / 3 };
}

// ---------------------------------------------------------------- how it looks
const STEPS = 9;                                                // how many looks a ray takes on its way through
const OVER = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
// shared by all of it. p is always in the place's own frame, meters, +y up, its middle at nought
const HERE = /* glsl */`
uniform highp sampler3D tNoise; uniform sampler2D tH; uniform vec3 uTint, uPale, uSkyCol, uHorCol, uSunCol, uSunL; uniform vec4 uFlash; uniform vec2 uTilt; uniform float uTime, uRad, uHalf, uTop, uDome, uGain, uCalm, uShow, uSigma, uSeed; uniform vec4 uMist;
float ground(vec2 p){ return texture(tH, p * ${((GRID - 1) / GRID / 2).toFixed(6)} / uHalf + 0.5).r; }
float N1(vec3 q){ return texture(tNoise, q).r; } float N2(vec3 q){ return texture(tNoise, q).g; }
vec3 amb(){ return uHorCol * 0.55 + uSkyCol * 0.5 + uSunCol * 0.10; }
float air(float d){ return max(exp(-d * (uSigma + uMist.x * 0.25)), 0.42 * smoothstep(${FAR}.0, 260.0, d)) * uShow; }      // seen through fog a little farther than it ought to be: that is what makes one go there
`;
const AIR_V = /* glsl */`uniform float uMid; varying vec3 vP; flat varying vec3 vO, vX, vY, vZ; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vX = normalize(modelMatrix[0].xyz); vY = normalize(modelMatrix[1].xyz); vZ = normalize(modelMatrix[2].xyz); vec3 o = -modelMatrix[3].xyz; vO = vec3(dot(o, vX), dot(o, vY), dot(o, vZ)) + vec3(0.0, uMid, 0.0); gl_Position = projectionMatrix * viewMatrix * w; }`;
// one program for each kind: K is the nature's number
const AIR_F = /* glsl */`precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${HERE}
uniform highp sampler2D tScene; uniform float uSeaAlt, uAlt, uR; uniform vec3 uPlanet; varying vec3 vP; flat varying vec3 vO, vX, vY, vZ;
const int STEPS = ${STEPS};
float breath(float r){ return 0.5 + 0.5 * sin(uTime * 0.75 - r * 5.0); }
#if K == 3
// the fog's surface: level, a little uneasy, and it comes down to the ground at the rim
float lid(vec2 p){ float r = length(p) / uRad, g = ground(p); float w = (N1(vec3(p / 95.0, uTime * 0.006)) - 0.5) * 1.5 + (N2(vec3(p / 60.0 + 0.3, uTime * 0.011)) - 0.5) * 0.6; return min(uTop + dot(uTilt, p) + w * (1.0 - 0.5 * uCalm), g + 6.0 * (1.0 - smoothstep(0.80, 1.0, r + w * 0.02)) - 0.15); }
#endif
// what the air is made of at p, h over the ground, r from the middle (1 at the rim): colour it gives, and how thick it is per meter
vec4 airAt(vec3 p, float h, float r){
  float e = smoothstep(1.0, 0.84, r), T = uTime; vec3 a = amb();
#if K == 0
  float n = N1(vec3(p.xz / 150.0, p.y / 26.0 + uSeed)); return vec4(uPale * a, 0.012 * smoothstep(0.5, 0.62, n) * e);
#elif K == 2
  float low = exp(-max(h, 0.0) / 0.9), n = N1(vec3(p.x / 90.0, p.y / 90.0 - T * 0.012, p.z / 90.0)); float up = smoothstep(0.5, 5.0, h) * exp(-h / 13.0) * smoothstep(0.42, 0.72, n);
  float s = 0.05 * low * (0.5 + n) + 0.022 * up; return vec4((uPale * a * 0.05 * low * (0.5 + n) + uTint * uGain * 0.95 * 0.022 * up) / max(s, 1e-5), s * e);
#elif K == 4
  vec3 q = vec3(p.x / 46.0 + p.y / 60.0, p.y / 34.0, (p.z - T * 21.0) / 330.0); float n = N1(q) * 0.6 + N2(q * vec3(1.0, 1.0, 1.7) + 0.2) * 0.4; return vec4(mix(uTint, uPale, 0.45) * a * 1.15, 0.034 * smoothstep(0.46, 0.66, n) * exp(-max(h, 0.0) / 11.0) * e);
#elif K == 5
  float n = N1(vec3(p.xz / 120.0, p.y / 50.0 + T * 0.003)); return vec4(mix(uTint, uPale, 0.3) * a * 1.25, (0.045 * exp(-max(h, 0.0) / 1.3) + 0.004) * smoothstep(0.35, 0.7, n) * e);
#elif K == 6
  float b = breath(r), n = N1(vec3(p.xz / 80.0, p.y / 40.0 - T * 0.006)); return vec4(mix(uTint, uPale, 0.22) * (a * 0.85 + uGain * 0.05 * b), 0.055 * smoothstep(0.38, 0.66, n) * exp(-max(h, 0.0) / (1.6 + 2.2 * b)) * e);
#elif K == 7
  float n = N1(vec3(p.x / 88.0 + T * 0.004, p.y / 60.0, p.z / 88.0)) * 0.65 + N2(vec3(p.xz / 60.0, p.y / 50.0 - T * 0.01)) * 0.35, y = (p.y - dot(uTilt, p.xz) - uRad * 0.29) / (uRad * 0.10), s = 0.17 * smoothstep(0.40, 0.60, n - 0.28 * y * y + 0.05) * smoothstep(1.0, 0.72, r);
  float in1 = pow(max(0.0, sin(T * 0.9 + n * 9.0 + uSeed * 40.0)), 18.0) * (1.0 - uCalm); vec3 df = p - uFlash.xyz; return vec4(mix(uTint, vec3(0.42, 0.40, 0.52), 0.72) * a * 0.42 + uTint * uGain * (in1 * 0.35 + uFlash.w * 1.7 / (1.0 + dot(df, df) * 0.012)), s);
#else
  return vec4(0.0);
#endif
}
vec3 sky(vec3 r){ float s = max(0.0, dot(r, uSunL)); return mix(uHorCol, uSkyCol, smoothstep(0.0, 0.7, r.y)) + uSunCol * (0.03 * pow(s, 8.0) + 0.12 * pow(s, 90.0)); }
#if K == 5
// how far to the nearest crack, and which pane this is
vec2 panes(vec2 p){ vec2 c = floor(p), f = p - c, m = vec2(0.0), mr = vec2(0.0); float b = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), h = vec2(hash12(c + g + uSeed * 91.0), hash12(c + g + 37.0)), r = g + h - f; float d = dot(r, r); if (d < b) { b = d; mr = r; m = c + g; } }
  b = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), h = vec2(hash12(c + g + uSeed * 91.0), hash12(c + g + 37.0)), r = g + h - f; if (dot(r - mr, r - mr) > 1e-4) b = min(b, dot(0.5 * (mr + r), normalize(r - mr))); } return vec2(b, hash12(m + 5.0)); }
#endif
// the ground of the place: what has been done to it. rgb over the picture, a hides what was there
vec4 floorAt(vec3 P, vec3 Ns, vec3 d, float r, float D){
  float g = ground(P.xz), h = P.y - g, on = smoothstep(0.6 + D * 0.03, 0.25 + D * 0.02, abs(h)); if (on <= 0.0 || r > 1.1) return vec4(0.0);
  float ee = uHalf / ${((GRID - 1) / 2).toFixed(1)}; vec3 N = normalize(vec3(ground(P.xz - vec2(ee, 0.0)) - ground(P.xz + vec2(ee, 0.0)), 2.0 * ee, ground(P.xz - vec2(0.0, ee)) - ground(P.xz + vec2(0.0, ee)))); on *= mix(smoothstep(0.35, 0.8, abs(dot(Ns, N))), 1.0, max(smoothstep(30.0, 110.0, D), Ns.x > 5.0 ? 1.0 : 0.0));      // not on what stands on it
  vec3 q = vec3(P.xz / 21.0, uSeed), L = uHorCol * 0.55 + uSkyCol * 0.55 + uSunCol * 0.24 * max(0.0, dot(N, uSunL)); float n = N1(q), f = N2(q * 1.3 + 0.4), ff = N2(q * 5.1), T = uTime, near = smoothstep(60.0, 12.0, D);
  float w = r + ((n - 0.5) * 2.4 + (f - 0.5) * 1.2) / uRad, in1 = smoothstep(1.0, 0.985, w), a = 0.0; vec3 c = vec3(0.0), glow = vec3(0.0); float ang = atan(P.x, P.z), m = r * uRad;
#if K == 0
  float k = m / 1.15 + (n - 0.5) * 0.6, s = pow(abs(sin(k * 3.1416)), 0.55) * 2.0 - 1.35, big = smoothstep(0.0, 0.6, r); a = 0.82; c = uPale * L * (0.50 + 0.16 * s * smoothstep(110.0, 30.0, D) + 0.16 * (ff - 0.5) + 0.10 * big);      // raked in rings, like water when a stone has gone in
#elif K == 1
  vec2 u = P.xz / 9.0; float c1 = N2(vec3(u * 0.33, T * 0.035)), c2 = N2(vec3(u * 0.29 + 0.37, 0.5 - T * 0.03)), ca = pow(1.0 - min(1.0, abs(c1 - c2) * 5.5), 6.0) * smoothstep(0.30, 0.66, f) + 0.35 * pow(1.0 - min(1.0, abs(N2(vec3(u * 0.8 + 0.2, T * 0.05)) - c2) * 5.0), 5.0) * near; a = 0.72; c = mix(uTint * 0.20, vec3(0.30, 0.34, 0.28), 0.35 * f) * L * (0.55 + 0.5 * ff); glow = mix(uTint, uPale, 0.45) * (uGain * 0.10 + 0.55 * dot(L, vec3(0.33))) * ca * (1.0 - 0.4 * uCalm) * smoothstep(90.0, 20.0, D);
#elif K == 2
  float fr = smoothstep(0.30, 0.62, n * 0.45 + f * 0.35 + ff * 0.2 + 0.30 * (1.0 - r)), cw = abs(N1(vec3(P.xz / 40.0, uSeed + 0.5)) - 0.5 + (ff - 0.5) * 0.035 + (f - 0.5) * 0.05), cr = smoothstep(0.022, 0.012, cw) * smoothstep(0.97, 0.8, r), ci = smoothstep(0.010, 0.0, cw) * cr; a = mix(0.55, 0.93, fr); c = mix(vec3(0.16, 0.20, 0.27), vec3(0.80, 0.88, 0.97), fr * (0.72 + 0.4 * (ff - 0.5))) * L; c = mix(c, vec3(0.02, 0.025, 0.035) * L, cr);
  float hot = ci * (0.35 + 0.65 * smoothstep(0.45, 0.65, N1(vec3(P.xz / 50.0, T * 0.02)))); glow = uTint * uGain * (hot * 1.5 + 0.10 * smoothstep(0.06, 0.0, cw) * smoothstep(0.97, 0.8, r)) * (1.0 - 0.75 * uCalm);      // what warmth there still is goes out by the cracks
#elif K == 3
  a = 0.5; c = uTint * L * (0.28 + 0.2 * f);
#elif K == 4
  float s1 = N2(vec3(P.x / 7.0, P.z / 90.0, uSeed)), s2 = N1(vec3(P.x / 26.0, (P.z - T * 26.0) / 210.0, 0.3)); a = 0.66; c = mix(uPale, uTint, 0.35) * L * (0.34 + 0.42 * s1 + 0.12 * (ff - 0.5)); c += uPale * L * 0.55 * smoothstep(0.52, 0.72, s2) * (1.0 - 0.6 * uCalm);      // scoured in lines, and what is loose runs along them
#elif K == 5
  vec2 v1 = panes(P.xz / 7.5), v2 = panes(P.xz / 2.1 + 9.0); float pl = v1.y, pw = 0.004 + D * 0.0007, cr = smoothstep(pw * 2.0, pw * 0.4, v1.x) * (0.35 + 0.65 * smoothstep(0.35, 0.65, f)) + 0.45 * smoothstep(pw * 4.0, pw, v2.x) * step(0.55, v1.y) * smoothstep(45.0, 12.0, D); vec3 Q = normalize(N + vec3(pl - 0.5, 0.0, fract(pl * 7.0) - 0.5) * 0.20 + vec3(ff - 0.5, 0.0, f - 0.5) * 0.03), R = reflect(d, Q); R.y = abs(R.y); float fr1 = 0.30 + 0.70 * pow(1.0 - max(0.0, dot(-d, Q)), 3.0);
  a = 0.90; c = sky(R) * fr1 * mix(vec3(0.82, 0.94, 1.0), uTint, 0.3) * (0.72 + 0.4 * pl) + uTint * L * 0.10 * (0.4 + pl); glow = mix(uTint, uPale, 0.5) * min(1.0, cr) * (dot(L, vec3(0.33)) * 0.55 + uGain * 0.10) * smoothstep(120.0, 20.0, D);
#elif K == 6
  float b = breath(r), mw = max(m, 2.0), v = abs(sin(ang * 6.5 + (n - 0.5) * 5.0 + (f - 0.5) * 1.6)) * mw / 6.5, vb = abs(sin(ang * 14.0 + (f - 0.5) * 5.5 + n * 3.0)) * mw / 14.0, lw = 0.10 + D * 0.004, ve = smoothstep(0.32 + lw, 0.05, v) * smoothstep(1.0, 0.8, r), v2 = smoothstep(0.10 + lw, 0.0, vb) * smoothstep(0.95, 0.5, r); a = 0.86; c = mix(vec3(0.05, 0.055, 0.035), uTint * 0.42, smoothstep(0.35, 0.7, f * 0.6 + n * 0.4)) * L * (0.65 + 0.7 * ff); glow = mix(uTint, uPale, 0.22) * uGain * (ve + 0.5 * v2 * near) * (0.05 + 0.50 * pow(b, 3.0)) * (1.0 - 0.6 * uCalm);
#else
  float br = abs(N1(vec3(P.xz / 30.0, uSeed)) - 0.5) + abs(sin(ang * 5.0 + (n - 0.5) * 7.0)) * 0.05 * smoothstep(0.0, 0.3, r), fi = smoothstep(0.022, 0.0, br) + 0.5 * smoothstep(0.016, 0.0, abs(f - 0.5)) * near; a = 0.88; c = mix(vec3(0.035, 0.036, 0.042), vec3(0.13, 0.125, 0.12), smoothstep(0.45, 0.75, ff * 0.5 + n * 0.5)) * L; float run = pow(0.5 + 0.5 * sin(m * 0.55 - T * 5.0 + n * 12.0), 10.0); vec3 df = P - uFlash.xyz; float fl = uFlash.w / (1.0 + dot(df, df) * 0.02);
  glow = uTint * uGain * (fi * (0.07 + 0.65 * run * (1.0 - 0.85 * uCalm) + 1.4 * fl) + 0.30 * fl);
#endif
  // the rim: the same for all eight, a thin line of light in the nature's colour that never lies quite still
  float dl = (w - 1.0) * uRad, wd = max(0.14, D * 0.0045), line = exp(-dl * dl / (wd * wd)) * min(1.0, 0.25 / wd + 0.35), run2 = 0.55 + 0.45 * sin(ang * 3.0 + T * 0.5 + (n - 0.5) * 6.0); a *= in1; vec3 col = c * a + glow * in1 + uTint * uGain * (line * 1.25 * run2 + 0.10 * exp(-abs(dl) / 1.6)) * (1.0 - 0.45 * uCalm); a = max(a, line * 0.5);
  float at = exp(-D * (uSigma + uMist.x * 0.3)) * uShow * on; return vec4(col, a) * at;
}
void main(){
  vec4 s = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0); if (s.a < 0.0) discard; vec3 dw = normalize(vP), d = vec3(dot(dw, vX), dot(dw, vY), dot(dw, vZ)), o = vO; float D = s.a * 100.0;
  if (uSeaAlt > -1e4 && uAlt > uSeaAlt) { float r0 = length(uPlanet), mu = dot(-uPlanet / r0, dw), a = uAlt - uSeaAlt, c = a * (uAlt + uSeaAlt + 2.0 * uR), b = r0 * mu, k = b * b - c; if (k > 0.0 && b < 0.0) D = min(D, c / (-b + sqrt(k))); }
  // where this ray goes through the drum
  float Rc = uRad * 1.08, qa = max(dot(d.xz, d.xz), 1e-7), qb = dot(o.xz, d.xz), qc = dot(o.xz, o.xz) - Rc * Rc, qd = qb * qb - qa * qc; if (qd <= 0.0) discard; qd = sqrt(qd); float t0 = (-qb - qd) / qa, t1 = (-qb + qd) / qa, iy = 1.0 / (abs(d.y) < 1e-5 ? 1e-5 : d.y), ya = (-uHalf - o.y) * iy, yb = (uDome * 1.12 - o.y) * iy; t0 = max(max(t0, min(ya, yb)), 0.0); t1 = min(t1, max(ya, yb)); if (t1 <= t0 || D <= t0) discard;
  bool hit = D < t1; t1 = min(t1, D); vec3 col = vec3(0.0); float T = 1.0, by = bayer4(gl_FragCoord.xy), at = air(max(t0, 0.0)); vec3 am = amb();
  vec4 fl = vec4(0.0); vec3 Pd = d * min(D, 2000.0), Ns = normalize(cross(dFdx(Pd), dFdy(Pd)) + 1e-9); if (fwidth(min(D, 2000.0)) > 0.12 + D * D * 0.012 / max(0.6, abs(o.y - ground(o.xz)))) Ns = vec3(9.0);      // the edge of something: nothing to be learnt from it
  if (hit) { vec3 P = o + d * D; fl = floorAt(P, Ns, d, length(P.xz) / uRad, D); }
#if K == 0 || K == 1
  // these two stand under a dome
  vec3 S = vec3(uRad, uDome, uRad), oo = vec3(o.x, o.y - dot(uTilt, o.xz), o.z) / S, dd = vec3(d.x, d.y - dot(uTilt, d.xz), d.z) / S; float ea = dot(dd, dd), eb = dot(oo, dd), ec = dot(oo, oo) - 1.0, e2 = eb * eb - ea * ec; if (e2 > 0.0) { e2 = sqrt(e2); float ta = (-eb - e2) / ea, tb = (-eb + e2) / ea, i0 = max(ta, 0.0), i1 = min(tb, D);
    if (i1 > i0) {
#if K == 1
      float len = i1 - i0; vec3 mid = o + d * (i0 + min(len, 50.0) * 0.5), ex = exp(-len * vec3(0.060, 0.024, 0.020) * (1.0 - 0.45 * uCalm)); float sh = 0.0;
      for (int i = 0; i < 5; i++) { vec3 p = o + d * (i0 + len * (float(i) + by) / 5.0); float r = length(p.xz) / uRad, a = uTime * 0.10 * (1.35 - r), c = cos(a), z = sin(a); p.xz = mat2(c, z, -z, c) * p.xz; sh += smoothstep(0.46, 0.74, N1(vec3(p.x / 70.0, p.y / 34.0 + r * 0.7, p.z / 70.0))) * 0.2; }
      vec3 body = mix(uTint * 0.42, uTint * vec3(0.8, 1.25, 1.2), sh) * (am * 0.62 + uGain * 0.035); T = dot(ex, vec3(0.33)); col += body * (1.0 - ex); fl.rgb *= ex / max(T, 1e-3);
      for (int i = 0; i < 2; i++) { float t = i == 0 ? ta : tb; if (t <= 0.0 || t >= D) continue; vec3 p = o + d * t; float gp = ground(p.xz), v = i == 0 ? 1.0 : exp(-(tb - i0) * 0.020); vec3 q = vec3(p.xz / 13.0, p.y / 13.0), N = normalize(vec3(p.x, p.y - dot(uTilt, p.xz), p.z) / (S * S)); float m1 = N2(q * 0.42 + vec3(uTime * 0.021, 0.0, uTime * 0.016)), m2 = N2(q * 0.55 + vec3(0.4, -uTime * 0.018, 0.3 - uTime * 0.02)); vec3 M = normalize(N + (vec3(m1, m2, N1(q * 0.5 + uTime * 0.012)) - 0.5) * 0.55);
        float c = abs(dot(M, d)), fr = 0.05 + 0.95 * pow(1.0 - c, 4.0), web = pow(1.0 - min(1.0, abs(m1 - m2) * 6.0), 5.0) * smoothstep(0.38, 0.64, N1(q * 0.23 + vec3(0.0, uTime * 0.006, 0.0))) * 1.25, edge = smoothstep(1.6, 0.0, p.y - gp) * step(gp - 0.3, p.y);
        if (i == 0) { vec3 R = reflect(d, M); R.y = abs(R.y); col = col * (1.0 - fr) + sky(R) * fr * 0.95 + mix(uTint, uPale, 0.6) * am * (0.10 * web + 0.5 * edge * web + 0.12 * edge); T *= 1.0 - fr; } else { col += mix(uTint, uPale, 0.55) * am * (web * 0.75 + 0.10 + 0.25 * edge) * v; T *= 1.0 - 0.45 * v * (0.35 + web * 0.5); } }      // from below, its surface: a slow bright web
#else
      for (int i = 0; i < 2; i++) { float t = i == 0 ? ta : tb; if (t <= 0.0 || t >= D) continue; vec3 p = o + d * t, N = normalize(vec3(p.x, p.y - dot(uTilt, p.xz), p.z) / (S * S)); float c = abs(dot(N, d)), fr = pow(1.0 - c, 2.6), n = N1(vec3(p.xz / 160.0, p.y / 24.0 + uSeed)), rg = 0.5 + 0.5 * sin(p.y * 1.7 + n * 5.0), a = (0.055 + 0.62 * fr) * (0.6 + 0.4 * rg) * (1.0 - 0.45 * uCalm); col += T * a * uPale * am * 1.02; T *= 1.0 - a; }      // a skin of air, with its last ripple still in it
#endif
    } }
#endif
#if K == 3
  // through the fog's surface and along inside it
  float len = 0.0, tS = -1.0, f0 = 0.0, tp = t0; for (int i = 0; i <= STEPS; i++) { float u = float(i) / float(STEPS); u = mix(u, u * u, 0.5); float t = t0 + (t1 - t0) * u; vec3 p = o + d * t; float f = lid(p.xz) - p.y; if (i > 0) { float dt = t - tp; if (f0 > 0.0 && f > 0.0) len += dt; else if (f0 > 0.0 || f > 0.0) { float k = max(f0, f) / (abs(f0) + abs(f) + 1e-4); len += dt * k; if (tS < 0.0 && f > 0.0) tS = t - dt * k; } } else if (f > 0.0) tS = t; f0 = f; tp = t; }
  if (tS >= 0.0 && len > 0.0) { vec3 p = o + d * tS; float under = lid(o.xz) - o.y, den = 0.30 * (1.0 - 0.55 * uCalm), a = 1.0 - exp(-len * den); vec3 q = vec3(p.xz / 75.0, uTime * 0.008); float b = N1(q), b2 = N2(q * 1.7 + vec3(uTime * 0.004, 0.0, 0.2)), li = 0.72 + 0.75 * (b - 0.5) + 0.45 * (b2 - 0.5); vec2 gr = vec2(N1(q + vec3(0.03, 0.0, 0.0)) - b, N1(q + vec3(0.0, 0.03, 0.0)) - b);
    vec3 top = mix(uTint, uPale, 0.42) * (am * li * 1.05 + uSunCol * 0.10 * max(0.0, dot(normalize(vec3(-gr.x * 3.0, 0.7, -gr.y * 3.0)), uSunL))), ins = mix(uTint, uPale, 0.12) * am * (0.50 + 0.16 * (N1(vec3((o.xz + d.xz * 5.0) / 40.0, uTime * 0.02 + d.y * 0.2)) - 0.5) + 0.30 * smoothstep(-0.1, 0.9, d.y)); float dive = under > 0.0 && dot(o.xz, o.xz) < uRad * uRad ? smoothstep(0.0, 0.7, under) : 0.0;
    vec3 c = mix(top, ins, dive); col = c * a; T = 1.0 - a; }
#endif
#if K != 1 && K != 3
  float inside = dot(o.xz, o.xz) < Rc * Rc ? 0.6 : 0.0, tp = t0; for (int i = 0; i < STEPS; i++) { float u = (float(i) + 1.0) / float(STEPS); u = mix(u, u * u, inside); float t = t0 + (t1 - t0) * u, dt = t - tp, tm = tp + dt * by; tp = t; vec3 p = o + d * tm; vec4 v = airAt(p, p.y - ground(p.xz), length(p.xz) / uRad); if (v.a <= 0.0) continue; float a = 1.0 - exp(-v.a * dt * (1.0 - 0.5 * uCalm)); col += v.rgb * a * T; T *= 1.0 - a; }
#endif
  vec4 c = vec4(col, 1.0 - T) * at; c.rgb += fl.rgb * (1.0 - c.a); c.a = 1.0 - (1.0 - c.a) * (1.0 - fl.a); if (c.a < 0.003 && max(c.r, max(c.g, c.b)) < 0.002) discard; gl_FragColor = c;
}`;

// what hangs or runs in it. Half of the motes live in a box that goes with the eye, the rest all over the place
const SEE = 'uniform vec2 uTan, uRes; varying vec2 q; varying vec4 c; varying vec3 k;';
const MOTE_V = /* glsl */`precision highp float; precision highp sampler3D; attribute vec4 iS; attribute vec2 iT; ${HERE} ${SEE}
void main(){
  q = position.xy; c = vec4(0.0); k = vec3(0.0); vec3 eo = -modelMatrix[3].xyz, uEye = vec3(dot(eo, modelMatrix[0].xyz), dot(eo, modelMatrix[1].xyz), dot(eo, modelMatrix[2].xyz)); float h = fract(iS.w * 7.31), h2 = fract(iS.w * 31.7), T = uTime, L = 26.0, slow = 1.0 - 0.6 * uCalm; bool near = iT.x < 0.5; vec3 s = iS.xyz, p, v = vec3(0.0), a = amb(); float hi = uDome * 0.8;
#if K == 0
  vec3 mv = vec3(0.0);
#elif K == 1
  vec3 mv = vec3(sin(T * 0.1) * 2.0, T * (0.10 + 0.5 * h), cos(T * 0.08) * 2.0);
#elif K == 2
  vec3 mv = vec3(sin(T * 0.3 + h * 6.0) * 0.4, T * (0.7 + 1.3 * h) * slow, cos(T * 0.26 + h2 * 6.0) * 0.4);
#elif K == 3
  vec3 mv = vec3(T * 0.12, sin(T * 0.2 + h * 6.0) * 0.3, T * 0.07);
#elif K == 4
  vec3 mv = vec3(sin(T * 1.7 + h * 40.0) * 0.5, sin(T * 2.3 + h2 * 40.0) * 0.4, T * (15.0 + 13.0 * h) * (1.0 - 0.45 * uCalm));
#elif K == 5
  vec3 mv = vec3(0.0, -T * 0.05 * (0.4 + h), T * 0.03);
#elif K == 6
  vec3 mv = vec3(sin(T * 0.2 + h * 9.0) * 0.8, sin(T * 0.75 - h * 2.0) * 0.9 + T * 0.05, cos(T * 0.17 + h2 * 9.0) * 0.8);
#else
  float sl = floor(T * (1.3 + h) + h2 * 9.0); vec3 mv = vec3(fract(sl * 0.754 + h), fract(sl * 0.569 + h2), fract(sl * 0.327 + iS.w)) * 26.0;
#endif
  if (near) p = mod(s * L + mv - uEye, L) - L * 0.5 + uEye; else { float an = s.x * 6.2832, rr = sqrt(s.z) * uRad; p = vec3(sin(an) * rr, 0.0, cos(an) * rr); vec3 w = mv; p.xz += K == 4 ? vec2(0.0) : w.xz * 0.5; if (K == 4) p.z = mod(p.z + w.z + uRad, 2.0 * uRad) - uRad; p.y = ground(p.xz) + mod(s.y * hi + w.y, hi); }
  float r = length(p.xz) / uRad, g = ground(p.xz), over = p.y - g; if (r > 1.0 || over < 0.02) { gl_Position = vec4(0.0, 0.0, 3.0, 1.0); return; }
  float edge = smoothstep(1.0, 0.93, r) * (near ? smoothstep(0.5, 0.36, length(p - uEye) / L) : 1.0), w = 0.01, l = 0.0, al = 0.0, solid = 1.0; vec3 col = uPale * a, Y = vec3(0.0, 1.0, 0.0);
#if K == 0
  bool rain = h < 0.55; edge *= smoothstep(1.0, 0.9, length(vec3(p.x, p.y - dot(uTilt, p.xz), p.z) / vec3(uRad, uDome, uRad))); if (rain) { w = 0.007; l = 0.11 + 0.10 * h2; Y = normalize(vec3(0.16, 1.0, 0.05)); col = uPale * a * 1.5 + uSunCol * 0.12; al = 0.75; k.x = 1.0; } else { w = 0.011 + 0.012 * h2; col = uPale * a * 1.15 + uSunCol * 0.08; al = 0.7; }
#elif K == 1
  edge *= smoothstep(1.0, 0.94, length(vec3(p.x, p.y - dot(uTilt, p.xz), p.z) / vec3(uRad, uDome, uRad))); w = 0.012 + 0.03 * h * h; if (h2 < 0.35) { k.x = 2.0; w *= 1.6; al = 0.6; } else al = 0.4; col = mix(uTint, uPale, 0.6) * a * 1.5;
#elif K == 2
  if (h2 < 0.42) { w = 0.010 + 0.014 * h; float f = exp(-over / 9.0) * smoothstep(0.0, 0.4, over); col = uTint * uGain * (1.6 + 1.2 * sin(T * (2.0 + 3.0 * h) + h * 60.0)) * (1.0 - 0.6 * uCalm); al = f; solid = 0.0; } else { w = 0.006 + 0.006 * h; float tw = pow(abs(sin(T * 0.9 + h * 90.0)), 12.0); col = vec3(0.75, 0.88, 1.0) * (a + tw * 2.5 * a); al = 0.55 + 0.4 * tw; }
#elif K == 3
  if (near) { w = 0.014 + 0.02 * h; al = 0.16; col = uPale * a; } else { p.y = max(g, uTop + dot(uTilt, p.xz)) + 0.1 + 0.8 * h * sin(T * 0.13 + h2 * 20.0); w = 3.5 + 6.0 * h; al = 0.055 * (0.5 + 0.5 * sin(T * 0.11 + h * 30.0)); col = mix(uTint, uPale, 0.5) * a; k.x = 3.0; }
#elif K == 4
  w = 0.006 + 0.004 * h2; l = 0.45 + 0.9 * h; Y = normalize(vec3(sin(T * 1.7 + h * 40.0) * 0.03, cos(T * 2.3 + h2 * 40.0) * 0.05, 1.0)); al = 0.5 * exp(-over / 7.0); col = mix(uTint, uPale, 0.5) * a * 1.45 + uSunCol * 0.05; k.x = 1.0;
#elif K == 5
  float tw = pow(abs(sin(T * (0.35 + 0.4 * h) + h2 * 90.0 + dot(uEye, vec3(0.31, 0.2, 0.27)) * (0.6 + h))), 26.0); w = 0.012 + 0.02 * h; col = (0.5 + 0.5 * cos(6.2832 * (h2 + vec3(0.0, 0.33, 0.67)))) * 0.55 + uTint * 0.6; col *= a * 0.35 + (uGain * 0.55 + uSunCol * 0.35) * tw * 3.0; al = 0.35 + 0.65 * tw; solid = 0.4;
#elif K == 6
  w = 0.012 + 0.022 * h * h2; float b = 0.5 + 0.5 * sin(T * 0.75 - r * 5.0); col = mix(uTint, uPale, 0.3) * (a * 0.9 + uGain * (0.25 + 1.1 * b * b) * (1.0 - 0.5 * uCalm)); al = 0.75 * exp(-over / 5.0); solid = 0.3;
#else
  float f = fract(T * (1.3 + h) + h2 * 9.0), li = 0.10 + 0.12 * h; al = step(f, li) * exp(-over / 2.6) * step(uCalm, h); w = 0.010; l = 0.10 + 0.5 * h * h2; vec3 j = vec3(h - 0.5, h2 - 0.5, fract(h * 13.0) - 0.5); Y = normalize(j + 1e-3); col = uTint * uGain * 3.2; k.x = 1.0; solid = 0.0;
#endif
  vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz, F = normalize(wp), Yw = mat3(modelMatrix) * Y; float d = length(wp), px = d * uTan.y / uRes.y; al *= edge * smoothstep(0.8, 2.4, d) * air(d); if (al < 0.003) { gl_Position = vec4(0.0, 0.0, 3.0, 1.0); return; }
  float w2 = max(w, px * 1.05); al *= clamp(w / w2 * 1.7, 0.3, 1.0); if (l <= 0.0) { l = w2; Yw = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); } vec3 X = normalize(cross(Yw, F) + 1e-5); if (k.x != 1.0) Yw = cross(F, X); k.y = d; k.z = solid; c = vec4(col, al); gl_Position = projectionMatrix * viewMatrix * vec4(wp + X * (q.x * w2) + Yw * (q.y * max(l, w2)), 1.0);
}`;
const MOTE_F = `precision highp float; uniform highp sampler2D tScene; varying vec2 q; varying vec4 c; varying vec3 k; void main(){ float r = dot(q, q), m; if (k.x < 0.5) m = 1.0 - smoothstep(0.3, 1.0, r); else if (k.x < 1.5) m = (1.0 - q.y * q.y) * (1.0 - q.x * q.x); else if (k.x < 2.5) m = smoothstep(1.0, 0.8, r) * (0.25 + 0.75 * smoothstep(0.35, 0.85, r)) + smoothstep(0.1, 0.0, dot(q - vec2(-0.35, 0.4), q - vec2(-0.35, 0.4))); else m = max(0.0, 1.0 - r) * exp(-r * 1.5) * clamp((abs(texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a) * 100.0 - k.y) / 2.0 + 0.5, 0.0, 1.0); float a = c.a * m; if (a < 0.003) discard; gl_FragColor = vec4(c.rgb * a, a * k.z); }`;

// long things: warmth going up, torn air, shafts of light. A strip along a line, turned to the eye
const LONG_V = /* glsl */`precision highp float; precision highp sampler3D; attribute vec4 iS; ${HERE} ${SEE}
void main(){
  float v = position.y, T = uTime, h = fract(iS.w * 7.31), h2 = fract(iS.w * 31.7), an = iS.x * 6.2832, rr = sqrt(iS.z) * uRad * 0.93, w = 0.3, al = 1.0; vec3 b = vec3(sin(an) * rr, 0.0, cos(an) * rr), p, Y, a = amb(), col = uTint; b.y = ground(b.xz); q = vec2(position.x, v); float solid = 0.0;
#if K == 1
  float len = uDome * 1.1; vec3 S = normalize(vec3(0.32, 1.0, 0.18)); p = b + S * v * len; Y = S; w = 0.8 + 2.4 * h; al = (0.35 + 0.65 * sin(T * (0.16 + 0.12 * h2) + h * 30.0)) * 0.13 * smoothstep(1.0, 0.8, length(vec3(p.x, p.y - dot(uTilt, p.xz), p.z) / vec3(uRad, uDome, uRad))) * smoothstep(0.0, 0.25, v); col = mix(uTint, uPale, 0.5) * (a * 1.2 + uGain * 0.03);
#elif K == 2
  float len = 9.0 + 19.0 * h; p = b + vec3(sin(T * 0.35 + v * 4.0 + h2 * 30.0) * 0.7 * v, v * len, cos(T * 0.3 + v * 3.3 + h * 30.0) * 0.7 * v); Y = vec3(0.0, 1.0, 0.0); w = (0.22 + 0.5 * h2) * (0.4 + 1.5 * v); al = 0.55 * smoothstep(0.0, 0.05, v) * pow(1.0 - v, 1.4) * (1.0 - 0.6 * uCalm); col = mix(uTint, uPale, 0.25 * v) * uGain;
#elif K == 4
  float len = 10.0 + 26.0 * h, sp = 17.0 + 15.0 * h2, z = mod(iS.z * 400.0 + T * sp * (1.0 - 0.45 * uCalm), 2.3 * uRad) - 1.15 * uRad, x = (iS.x * 2.0 - 1.0) * uRad, zz = z + (v - 0.5) * len; float gy = ground(vec2(x, clamp(zz, -uHalf, uHalf))); p = vec3(x + sin(zz * 0.13 + T * 1.1 + h * 20.0) * 0.9, gy + 0.4 + pow(iS.y, 1.7) * uDome * 0.8 + sin(zz * 0.19 - T * 1.9 + h2 * 20.0) * 0.7, zz); Y = vec3(0.0, 0.0, 1.0); w = 0.05 + 0.16 * h2; float e = length(p.xz) / uRad; al = 0.40 * smoothstep(1.02, 0.86, e) * sin(v * 3.14159); col = mix(uTint, uPale, 0.5) * a * 1.35; solid = 0.6;
#elif K == 5
  vec3 S = normalize(vec3(0.42, 1.0, 0.16)); float len = 13.0 + 22.0 * h; p = b + S * v * len; Y = S; w = 0.5 + 1.5 * h2; al = (0.55 + 0.45 * sin(T * 0.21 + h * 40.0)) * 0.34 * smoothstep(0.0, 0.02, v) * (1.0 - v) * (1.0 - 0.45 * uCalm); col = uPale * (a * 0.75 + uGain * 0.16);
#elif K == 6
  float len = 2.5 + 6.0 * h; p = b + vec3(sin(T * 0.2 + v * 2.0 + h2 * 30.0) * 0.5 * v, v * len * (0.8 + 0.25 * sin(T * 0.75 - rr / uRad * 5.0)), cos(T * 0.17 + v * 2.0 + h * 30.0) * 0.5 * v); Y = vec3(0.0, 1.0, 0.0); w = 0.35 + 0.5 * h2; al = 0.20 * smoothstep(0.0, 0.1, v) * (1.0 - v) * (0.25 + 0.75 * pow(0.5 + 0.5 * sin(T * 0.75 - rr / uRad * 5.0), 2.0)); col = uTint * uGain;
#else
  p = b; Y = vec3(0.0, 1.0, 0.0); al = 0.0;
#endif
  vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz, F = normalize(wp), Yw = normalize(mat3(modelMatrix) * Y); float d = length(wp), px = d * uTan.y / uRes.y, w2 = max(w, px * 1.1); al *= min(1.0, w / w2 * 1.3) * air(d) * smoothstep(0.6, 3.0, d); vec3 X = normalize(cross(Yw, F) + 1e-5); al *= smoothstep(0.02, 0.25, length(cross(Yw, F))); c = vec4(col, al); k = vec3(iS.w * 9.0, solid, h); gl_Position = projectionMatrix * viewMatrix * vec4(wp + X * (position.x * w2), 1.0);
}`;
const LONG_F = /* glsl */`precision highp float; precision highp sampler3D; uniform highp sampler3D tNoise; uniform float uTime; varying vec2 q; varying vec4 c; varying vec3 k; void main(){ float x = q.x, m = (1.0 - x * x), a = c.a; vec3 col = c.rgb;
#if K == 2 || K == 6
  float n = texture(tNoise, vec3(x * 0.10 + k.x, q.y * 0.7 - uTime * 0.09, k.x)).g; a *= m * m * smoothstep(0.32, 0.72, n) * 1.7;
#elif K == 4
  a *= m * (0.6 + 0.4 * texture(tNoise, vec3(q.y * 0.9, k.x, uTime * 0.05)).g);
#elif K == 5
  float e = x * 0.5 + 0.5; vec3 sp = clamp(vec3(1.6 - abs(e - 0.18) * 5.0, 1.5 - abs(e - 0.48) * 5.0, 1.6 - abs(e - 0.80) * 5.0), 0.0, 1.0); col *= mix(vec3(0.6), sp * 1.7, 0.75); a *= smoothstep(1.0, 0.75, abs(x));      // light, taken apart
#else
  a *= m * m;
#endif
  if (a < 0.003) discard; gl_FragColor = vec4(col * a, a * k.y); }`;

// what one sees of it from far away, over the trees: its colour, going up slowly like smoke from a chimney nobody can see. It thins out as one comes near
const PLUMES = 9, PLUME_V = /* glsl */`precision highp float; precision highp sampler3D; attribute vec4 iS; ${HERE} ${SEE}
void main(){ float v = position.y, T = uTime, h = fract(iS.w * 7.31), an = iS.x * 6.2832, rr = sqrt(iS.z) * uRad * 0.55, len = 46.0 + 44.0 * iS.y; vec3 b = vec3(sin(an) * rr, 0.0, cos(an) * rr), p = b * (1.0 - 0.45 * v) + vec3((N1(vec3(v * 0.35 - T * 0.012, iS.w, 0.2)) - 0.5) * 30.0 * v, v * len, (N1(vec3(v * 0.35 - T * 0.012, iS.w, 0.7)) - 0.5) * 30.0 * v); p.y += ground(b.xz);
  if (K == 4) p.z += 60.0 * v * v; vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz, F = normalize(wp), Yw = modelMatrix[1].xyz; float d = length(modelMatrix[3].xyz); vec3 X = normalize(cross(Yw, F) + 1e-5); q = vec2(position.x, v); k = vec3(iS.w * 9.0, 0.92, h); c = vec4(mix(uTint, uPale, 0.12) * (amb() * 0.72 + uGain * 0.16), 1.9 * smoothstep(uRad + 25.0, uRad + 130.0, d) * smoothstep(0.0, 0.12, v) * pow(1.0 - v, 0.65) * air(d) * (1.0 - 0.6 * uCalm)); gl_Position = projectionMatrix * viewMatrix * vec4(wp + X * position.x * (6.0 + 13.0 * v) * (0.7 + 0.6 * h), 1.0); }`;
const PLUME_F = 'precision highp float; precision highp sampler3D; uniform highp sampler3D tNoise; uniform float uTime; varying vec2 q; varying vec4 c; varying vec3 k; void main(){ float m = 1.0 - q.x * q.x, n = texture(tNoise, vec3(q.x * 0.16 + k.x, q.y * 0.8 - uTime * 0.022, k.x + uTime * 0.004)).r * 0.65 + texture(tNoise, vec3(q.x * 0.22 + k.x, q.y * 1.3 - uTime * 0.035, k.x)).g * 0.35, a = min(0.8, c.a * m * m * smoothstep(0.30, 0.68, n)); if (a < 0.003) discard; gl_FragColor = vec4(c.rgb * a, a * k.y); }';

// lightning, small: from one rod to another, or down to the ground. A strip that is torn anew twenty times a second
const BOLTS = 4, SEG = 16;
const BOLT_V = /* glsl */`precision highp float; attribute vec3 aR; uniform vec4 uA[${BOLTS}], uB[${BOLTS}]; uniform vec2 uTan, uRes; uniform float uTime, uSigma, uShow; uniform vec4 uMist; varying float a; varying float y; ${NOISE_GLSL}
vec3 at(int i, float s){ vec3 A = uA[i].xyz, B = uB[i].xyz, D = B - A; float l = length(D), f = floor(uTime * 22.0) + float(i) * 17.0, e = sin(s / ${SEG}.0 * 3.14159); vec3 r = vec3(hash12(vec2(s * 1.7, f)), hash12(vec2(s * 2.3 + 9.0, f)), hash12(vec2(s * 3.1 + 4.0, f))) - 0.5, r2 = vec3(hash12(vec2(floor(s / 4.0), f + 3.0)), hash12(vec2(floor(s / 4.0) + 7.0, f)), hash12(vec2(floor(s / 4.0) + 5.0, f + 1.0))) - 0.5; return A + D * (s / ${SEG}.0) + (r * 0.10 + r2 * 0.13) * l * e + vec3(0.0, uB[i].w * l * e * 0.22, 0.0); }
void main(){ int i = int(aR.z); float s = aR.x; vec3 p = (modelMatrix * vec4(at(i, s), 1.0)).xyz, n = (modelMatrix * vec4(at(i, min(s + 1.0, ${SEG}.0)), 1.0)).xyz, b = (modelMatrix * vec4(at(i, max(s - 1.0, 0.0)), 1.0)).xyz; float d = length(p), px = d * uTan.y / uRes.y; vec3 S = normalize(cross(n - b, p) + 1e-5); y = aR.y; a = uA[i].w * exp(-d * (uSigma + uMist.x * 0.2)) * uShow; gl_Position = projectionMatrix * viewMatrix * vec4(p + S * aR.y * max(0.10, px * 2.6), a > 0.01 ? 1.0 : 0.0); }`;
const BOLT_F = 'precision highp float; uniform vec3 uTint, uPale; uniform float uGain; varying float a; varying float y; void main(){ float c = exp(-y * y * 30.0), h = exp(-y * y * 4.0) * (1.0 - y * y); gl_FragColor = vec4((uPale * c * 3.6 + uTint * h * 0.8) * a * uGain, 0.0); }';

const v3 = (c) => ({ value: new THREE.Vector3(c[0], c[1], c[2]) }), f1 = (v) => ({ value: v });
const LONGS = { [TIDE]: 16, [EMBER]: 46, [GALE]: 40, [GLASS]: 20, [LOAM]: 26 }, MOTES = [900, 700, 900, 420, 900, 620, 760, 640];
// stones, roots and cloth move by their own rules: `sway` between 0 and a half says how far along a thing one is
const STIR = { [TIDE]: 'if (vMat.y > 0.0 && vMat.y < 0.5) { float u = max(0.0, vMat.y - 0.05) * 2.5, e = position.x * 0.13 + position.z * 0.17; transformed += vec3(sin(uTime * 0.7 + e - u * 2.2), 0.0, cos(uTime * 0.53 + e * 1.3 - u * 2.0)) * u * u * 0.75; vMat.y = 0.0; }',
  [GALE]: 'if (vMat.y > 0.0 && vMat.y < 0.5) { float u = max(0.0, vMat.y - 0.05) * 2.5, e = floor(position.x * 3.0) * 1.7, k = 1.0 - 0.45 * uCalm; transformed += vec3(sin(uTime * 9.0 * k + e - u * 11.0) * 0.62, sin(uTime * 7.3 * k + e * 2.0 - u * 8.0) * 0.40, 0.0) * u * (0.4 + 0.6 * u); vMat.y = 0.0; }',
  [LOAM]: 'float rr = length(position.xz); float bre = sin(uTime * 0.75 - rr / uRad * 5.0); if (rr > 3.0) { transformed += objectNormal * (0.075 * bre * (1.0 - 0.5 * uCalm)); transformed.y += 0.09 * bre; } if (vMat.x > 0.2) vMat.x *= 0.45 + 1.1 * (0.5 + 0.5 * bre);' };
let _drum = null, _quad = null, _strip = null; const drum = () => _drum || (_drum = new THREE.CylinderGeometry(1.012, 1.012, 1, 24, 1)), quad = () => _quad || (_quad = new THREE.PlaneGeometry(2, 2));
const strip = () => { if (_strip) return _strip; const P = [], I = [], n = 10; for (let i = 0; i <= n; i++) { P.push(-1, i / n, 0, 1, i / n, 0); if (i < n) { const b = i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } _strip = new THREE.BufferGeometry(); _strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); _strip.setIndex(I); return _strip; };
const many = (base, n, seed) => { const g = new THREE.InstancedBufferGeometry(), r = new Rng(seed, 'motes'), a = new Float32Array(n * 4), b = new Float32Array(n * 2); g.index = base.index; g.setAttribute('position', base.attributes.position); for (let i = 0; i < n * 4; i++) a[i] = r.next(); for (let i = 0; i < n; i++) { b[i * 2] = i % 5 < 2 ? 0 : 1; b[i * 2 + 1] = i / n; } g.setAttribute('iS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iT', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n; return g; };
const boltGeo = () => { const P = [], I = []; for (let k = 0, b = 0; k < BOLTS; k++) for (let i = 0; i <= SEG; i++) { P.push(i, -1, k, i, 1, k); if (i < SEG) I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); b += 2; } const g = new THREE.BufferGeometry(); g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('position', g.attributes.aR); g.setIndex(I); return g; };
function buttonGeo() {                                           // four holes, a raised edge, a thread through it
  const b = new Mesher(), c = mix(INK.warm, INK.bone, 0.25); b.push().rotateX(Math.PI / 2); b.paint(c, { glow: 1.5, gloss: 0.5 }).lathe([[0, -0.009], [0.040, -0.009], [0.052, -0.004], [0.052, 0.006], [0.047, 0.010], [0.040, 0.004], [0, 0.004]], { sides: 18 }); for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; b.paint(INK.shadow, {}).push().translate(Math.sin(a) * 0.015, s > 0 ? 0.005 : -0.0100, Math.cos(a) * 0.015).rotateX(s > 0 ? 0 : Math.PI).disc(0.0062, { sides: 6 }).pop(); } b.pop(); return b.build({ crease: 40 });
}

export class Holds {
  constructor({ stage, terra, world, bus = null, planet = null, self = null, from = null, taken = [], tone = null, max = HOLD_MAX }) {
    this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.planet = planet; this.self = self; this.from = from ? [from[0], from[1], from[2]] : null; this.taken = new Set(taken); this.max = max; this.where = holdsOf(world, terra, tone); this.sites = new Map(); this.live = new Map(); this.wait = 0; this.at = null; this.light = null; this.found = []; this.glows = null; this.r = new Rng(world.seed, 'bolts');
    this._at = { hold: null, depth: 0, asks: 0 }; this._l = { pos: [0, 0, 0], radius: 12, color: [0, 0, 0] }; this._b = { pos: null, taken: false }; this._q = [0, 0, 0]; this._w = []; this._out = []; this._wAt = null; this.warm = mix(INK.warm, INK.pale, 0.12);
  }
  // ---- where they are. The first call in a new stretch of land takes a few milliseconds, then it is remembered
  _site(h) { let s = this.sites.get(h.id); if (s === undefined) { s = this.from && Math.hypot(h.pos[0] - this.from[0], h.pos[1] - this.from[1], h.pos[2] - this.from[2]) < AWAY ? null : { ...h, taken: this.taken.has(h.id), dist: 0 }; this.sites.set(h.id, s); } return s; }
  // (cheap: what update() has found lately, if that is enough. The array is reused unless you give one)
  near(pos, r = FAR, out = this._out, few = 1e9) {
    out.length = 0; const W = this._w, a = this._wAt; if (few === 1e9 && a && Math.hypot(pos[0] - a[0], pos[1] - a[1], pos[2] - a[2]) + r < WAKE) { for (const s of W) { s.dist = Math.hypot(s.pos[0] - pos[0], s.pos[1] - pos[1], s.pos[2] - pos[2]); if (s.dist <= r) out.push(s); } return out.length > 1 ? out.sort(nearer) : out; }
    for (const h of this.where.near(norm(pos), r + 40, this.found, few)) { const s = this._site(h); if (!s) continue; s.dist = Math.hypot(s.pos[0] - pos[0], s.pos[1] - pos[1], s.pos[2] - pos[2]); if (s.dist <= r) out.push(s); } return out.sort(nearer);
  }
  nearest(pos, r = 1400) { return this.near(pos, Math.min(r, 700), _n)[0] || (r > 700 ? this.near(pos, r, _n)[0] : null) || null; }
  button(hold) { const o = this.live.get(hold.id), b = this._b; b.pos = o?.hang || (hold._up = hold._up || hold.pos.map((c, i) => c + hold.up[i] * 1.5)); b.taken = hold.taken; return b; }
  take(hold) { const s = this.sites.get(hold.id); if (!s || s.taken) return false; s.taken = hold.taken = true; this.taken.add(s.id); return true; }

  update(dt, t, player) {
    const p = player.pos; this.wait -= dt; if (this.wait <= 0) {
      const L = this.near(p, WAKE, this._w, 1), a = this._wAt || (this._wAt = [0, 0, 0]); a[0] = p[0]; a[1] = p[1]; a[2] = p[2]; this.wait = this.where.more ? 0.06 : 0.5;      // looking for a place costs a few milliseconds: one a frame
      for (const [id, o] of this.live) { const i = L.indexOf(o.site); if (i < 0 ? o.dist > FAR + 40 : i >= this.max + 1) this._drop(id, o); }
      for (let i = 0; i < L.length && i < this.max; i++) if (!this.live.has(L[i].id)) { if (this.live.size < this.max + 1) this._raise(L[i]); break; }
    }
    let best = null, bd = 0, lamp = null, ld = 1e9; const gain = clamp(0.3 + (U.uHorCol.value.y + U.uSkyCol.value.y) * 0.8 + U.uSunCol.value.y * 0.09, 0.3, 2.6), G = this.live.size ? (this.glows || (this.glows = new Glows(this.stage, 24, { night: false }))).begin(p) : null;
    for (const o of this.live.values()) {
      const s = o.site; o.dist = Math.hypot(p[0] - s.pos[0], p[1] - s.pos[1], p[2] - s.pos[2]); if (o.rows < GRID) this._sound(o, 3); if (o.rows >= GRID && !o.asked) this._build(o); toLocal(s.F, s.pos, p, _p); const r = Math.hypot(_p[0], _p[2]) / s.radius, g = o.air ? this._ground(o, _p[0], _p[2]) : 0;
      if (r < 1 && _p[1] > g - 14 && _p[1] < g + s.radius * 0.45 && 1 - r > bd) { bd = 1 - r; best = s; }
      o.calm = damp(o.calm, s.taken ? 1 : 0, 0.7, dt); o.seen = o.air ? Math.min(1, o.seen + dt * 0.5) : 0; const show = o.seen * smooth(FAR, FAR - 110, o.dist); if (!o.air) continue; const u = o.u; u.uShow.value = show; u.uCalm.value = o.calm; u.uGain.value = gain; for (const m of o.fx) m.visible = show > 0.004; if (o.motes) { o.motes.visible = show > 0.004 && o.dist < 420; o.plume.visible = show > 0.004 && o.dist > s.radius + 25; } u.uSunL.value.set(dotv(U.uSunDir.value, s.F.x), dotv(U.uSunDir.value, s.F.y), dotv(U.uSunDir.value, s.F.z));
      if (o.bolts) this._strike(o, dt, show); if (!o.mesh) continue;
      o.mesh.material.uniforms.uDissolve.value = show; cast(o.mesh, o.dist < s.radius + 90); if (o.btn) { o.btn.visible = !s.taken && o.dist < 90; if (s.tone !== STILL) o.btn.rotation.y = o.turn + Math.sin(t * 0.7) * (s.tone === GALE ? 0.9 : 0.35); }
      if (!s.taken) { const k = 0.92 + 0.08 * Math.sin(t * 1.3), w = this.warm; const e = smooth(1.5, 9, o.dist); G.add(o.hang, w, 0.22, (0.35 + 1.9 * e) * gain * k * show); G.add(o.hang, w, 0.9 + o.dist * 0.016, (0.45 + 0.55 * e) * gain * k * show); if (o.dist < 70 && o.dist < ld) { ld = o.dist; lamp = o; } }
    }
    if (G) G.end(); if (best) { const a = this._at; a.hold = best; a.depth = bd; a.asks = lerp(RIM, best.need, Math.min(1, bd / 0.88)); this.at = a; } else this.at = null;
    const L = this._l; if (this.bolt && this.bolt.w > 0.06) { const b = this.bolt; for (let i = 0; i < 3; i++) { L.pos[i] = b.pos[i]; L.color[i] = TINT[SPARK][i] * b.w * 5 * gain; } L.radius = 42; this.light = L; } else if (lamp) { for (let i = 0; i < 3; i++) { L.pos[i] = lamp.hang[i]; L.color[i] = this.warm[i] * 0.9; } L.radius = 11; this.light = L; } else this.light = null;
  }
  // ---- making one: its ground a few rows a frame, then its air, then (from the worker) what stands in it
  _raise(s) { const half = s.radius * SPAN; this.live.set(s.id, { site: s, dist: s.dist, rows: 0, asked: false, half, y: new Float32Array(GRID * GRID), l0: Math.hypot(s.pos[0], s.pos[1], s.pos[2]), seen: 0, calm: s.taken ? 1 : 0, fx: [], u: null, air: null, mesh: null, btn: null, bolts: null, solids: [], pos: s.pos, F: s.F, radius: s.radius, turn: (s.seed % 628) / 100, hang: null }); this.planet?.keepClear?.(s.pos, s.radius * 1.01); }
  _sound(o, n) { const { F, pos } = o.site, T = this.terra; for (; n > 0 && o.rows < GRID; n--, o.rows++) for (let i = 0, j = o.rows; i < GRID; i++) { const x = (i / (GRID - 1) * 2 - 1) * o.half, z = (j / (GRID - 1) * 2 - 1) * o.half; toWorld(F, pos, [x, 0, z], _p); const l = Math.hypot(_p[0], _p[1], _p[2]); _d[0] = _p[0] / l; _d[1] = _p[1] / l; _d[2] = _p[2] / l; o.y[j * GRID + i] = (T.R + T.alt(_d)) * dot(_d, F.y) - o.l0; } }
  _ground(o, x, z) { const u = clamp((x / o.half * 0.5 + 0.5) * (GRID - 1), 0, GRID - 1.001), v = clamp((z / o.half * 0.5 + 0.5) * (GRID - 1), 0, GRID - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GRID + i, y = o.y; return (y[k] * (1 - a) + y[k + 1] * a) * (1 - b) + (y[k + GRID] * (1 - a) + y[k + GRID + 1] * a) * b; }
  _build(o) {
    o.asked = true; const s = o.site, K = KINDS[s.tone], R = s.radius, n = GRID, half16 = new Uint16Array(n * n); let gx = 0, gz = 0, m = 0, xx = 0, c = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = o.y[j * n + i], x = (i / (n - 1) * 2 - 1) * o.half, z = (j / (n - 1) * 2 - 1) * o.half; half16[j * n + i] = THREE.DataUtils.toHalfFloat(y); if (x * x + z * z < R * R) { gx += x * y; gz += z * y; xx += x * x; m += y; c++; } } m /= c;
    const tex = o.tex = new THREE.DataTexture(half16, n, n, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 2; tex.needsUpdate = true; const tilt = s.tone === HAZE ? 0.7 : 1, tx = gx / xx * tilt, tz = gz / xx * tilt, top = Math.max(m, 0) + 3.1;
    const tint = shift(TINT[s.tone], { c: s.tone === LOAM ? 0.95 : 1.2, l: 0.03 }), u = o.u = { tNoise: U.tNoise, tH: { value: tex }, uTint: v3(tint), uPale: v3(INK.pale), uSkyCol: U.uSkyCol, uHorCol: U.uHorCol, uSunCol: U.uSunCol, uSunL: v3([0, 1, 0]), uFlash: { value: new THREE.Vector4() }, uTilt: { value: new THREE.Vector2(tx, tz) }, uTime: U.uTime, uRad: f1(R), uHalf: f1(o.half), uTop: f1(top), uDome: f1(R * K.high), uGain: f1(1), uCalm: f1(o.calm), uShow: f1(0), uSigma: A.uSigma, uMist: A.uMist, uSeed: f1((s.seed % 1000) / 1000), tScene: A.tScene, uSeaAlt: f1(this.terra.sea ?? -1e5), uAlt: A.uAlt, uR: U.uR, uPlanet: U.uPlanet, uTan: A.uTan, uRes: A.uRes };
    const make = (g, v, f, order, extra) => { const x = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'hold', ...OVER, ...extra, defines: { K: s.tone }, uniforms: u, vertexShader: v, fragmentShader: f })); setFrame(x, s.F); x.frustumCulled = false; x.visible = false; fx(x, order); this.stage.add(x, s.pos, true); o.fx.push(x); return x; };
    const d = o.air = make(drum(), AIR_V, AIR_F, 2, { side: THREE.BackSide, depthTest: false }), lo = -o.half, hi = R * K.high * 1.12; d.scale.set(R * 1.09, hi - lo, R * 1.09); d.geometry = drum(); const mid = (hi + lo) / 2; o.airAt = s.pos.map((c2, i) => c2 + s.F.y[i] * mid); d.userData.at = o.airAt; u.uMid = f1(mid);
    o.motes = make(many(quad(), MOTES[s.tone], s.seed), MOTE_V, MOTE_F, 4, {}); if (LONGS[s.tone]) make(many(strip(), LONGS[s.tone], s.seed ^ 77), LONG_V, LONG_F, 3, {});
    o.plume = make(many(strip(), PLUMES, s.seed ^ 91), PLUME_V, PLUME_F, 3, {});
    if (s.tone === SPARK) { u.uA = { value: Array.from({ length: BOLTS }, () => new THREE.Vector4()) }; u.uB = { value: Array.from({ length: BOLTS }, () => new THREE.Vector4()) }; o.bolts = { mesh: make(boltGeo(), BOLT_V, BOLT_F, 5, { blendDst: THREE.OneFactor }), next: 0.5, left: new Float32Array(BOLTS), i: 0, tops: [], w: 0, pos: [0, 0, 0] }; }
    build('./holds.js', 'buildHold', [{ tone: s.tone, seed: s.seed, size: 24, radius: R, top, tx, tz, h: { n, half: o.half, y: o.y } }, this.world]).then((q) => this._stand(o, q), (e) => console.error('hold', s.name, e));
  }
  _stand(o, q) {
    if (this.live.get(o.site.id) !== o) { q.geo.dispose(); return; } const s = o.site, stir = STIR[s.tone], m = o.mesh = new THREE.Mesh(q.geo, stoneMat(this.world, { grain: s.tone === GLASS || s.tone === EMBER ? 0.35 : 1, moss: [STILL, LOAM].includes(s.tone) ? 0.6 : 0.15, uniforms: { uRad: o.u.uRad, uCalm: o.u.uCalm }, extra: stir ? { parsV: 'uniform float uRad, uCalm;', vert: stir } : undefined })); m.material.uniforms.uDissolve.value = 0; setFrame(m, s.F); this.stage.add(m, s.pos, true); o.solids = q.solids; o.tris = q.tris; if (o.bolts) o.bolts.tops = q.tops;
    o.hang = toWorld(s.F, s.pos, q.button); const B = this.btn || (this.btn = { g: buttonGeo(), m: lit({ name: 'button' }) }), x = o.btn = new THREE.Mesh(B.g, B.m), root = o.root = new THREE.Group(); x.scale.setScalar(1.25); x.rotation.y = o.turn; root.add(x); setFrame(root, s.F); x.visible = false; this.stage.add(root, o.hang);
  }
  // now and then one jumps; the whole field starts, and is dark again
  _strike(o, dt, show) {
    const b = o.bolts, r = this.r, A4 = o.u.uA.value, B4 = o.u.uB.value, n = b.tops.length / 3; b.next -= dt * (1 - 0.88 * o.calm); b.w = Math.max(0, b.w - dt * 5.5);
    if (b.next <= 0 && n) { const k = b.i = (b.i + 1) % BOLTS, i = r.int(0, n - 1) * 3, T = b.tops, a = A4[k], e = B4[k]; a.set(T[i], T[i + 1], T[i + 2], 1); b.left[k] = r.range(0.10, 0.26); if (r.chance(0.5)) { const j = r.int(0, n - 1) * 3; if (j !== i) e.set(T[j], T[j + 1], T[j + 2], 1); else e.set(T[i] + 2, this._ground(o, T[i] + 2, T[i + 2] + 1), T[i + 2] + 1, 0); } else { const g = r.next() * TAU, d = r.range(1.5, 9), x = T[i] + Math.sin(g) * d, z = T[i + 2] + Math.cos(g) * d; e.set(x, this._ground(o, x, z), z, 0); }
      b.next = r.chance(0.55) ? r.range(0.05, 0.22) : r.range(0.4, 1.9); b.w = 1; const c = this._q; c[0] = (a.x + e.x) / 2; c[1] = (a.y + e.y) / 2; c[2] = (a.z + e.z) / 2; o.u.uFlash.value.set(c[0], c[1], c[2], 1); toWorld(o.site.F, o.site.pos, c, b.pos); if (o.dist < 220) this.bolt = b; }
    for (let k = 0; k < BOLTS; k++) if (b.left[k] > 0) { b.left[k] -= dt; A4[k].w = b.left[k] > 0 ? 0.6 + 0.4 * Math.sin(b.left[k] * 190) : 0; } o.u.uFlash.value.w = b.w * b.w * (0.75 + 0.25 * Math.sin(b.w * 40)); void show;
  }
  _drop(id, o) { this.live.delete(id); if (this.bolt && this.bolt === o.bolts) this.bolt = null; for (const m of o.fx) { this.stage.remove(m); m.material.dispose(); if (m.geometry !== _drum) m.geometry.dispose(); } o.tex?.dispose(); if (o.mesh) { cast(o.mesh, false); this.stage.remove(o.mesh); o.mesh.geometry.dispose(); o.mesh.material.userData.sm?.dispose(); o.mesh.material.dispose(); } if (o.root) this.stage.remove(o.root); }
  floor(pos, step = 0.7) { return floorOn(this.live.values(), pos, step); }
  push(pos, r = 0.35) { return pushOut(this.live.values(), pos, r); }
  dispose() { for (const [id, o] of [...this.live]) this._drop(id, o); this.glows?.dispose(); this.glows = null; if (this.btn) { this.btn.g.dispose(); this.btn.m.dispose(); this.btn = null; } this.at = this.light = null; this.sites.clear(); }
}
const nearer = (a, b) => a.dist - b.dist, dotv = (v, a) => v.x * a[0] + v.y * a[1] + v.z * a[2];
