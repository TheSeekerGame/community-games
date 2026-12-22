// The large things on the horizon, one every couple of kilometres (closer where the fog is thick): something to walk toward.
// Where they stand and what they are is a pure function of the world.
//
//   const L = landmarksOf(world);  L.near(dir, meters) -> [site]  (hashed cells, nothing is listed);  L.list -> all of them
//     site { id, dir, kind, scale (its height or reach in meters), size (same), seed, tone, tone2, yaw }
//   buildLandmark(site, world) -> { lods: [near, far], radius, height, solids, glow, seats }   (pure; runs in the worker)
//   new Landmarks({ stage, terra, world, bus })  .update(dt, t, player, clock)
//     .near(pos, r) -> [{ seat: true, pos, facing, up, what, id }]  things to sit on    .places(pos, r) -> what stands there
//     .floor(pos, step) -> height over the sphere of the solid top under foot, or null    .push(pos, r) moves pos out of walls
import * as THREE from '../three.js';
import { Rng, hash2, hash3, hash4 } from '../core/hash.js';
import { mix, shift, scale as dim, INK } from '../core/color.js';
import { bezier, spline } from '../gfx/kit.js';
import { cast } from '../gfx/materials.js';
import { TINT, MUL, HARMONIC, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { clamp, lerp, smooth, norm, dot, TAU } from '../core/math.js';
import { Kit, stoneMat, frame, setFrame, toWorld, toLocal, turn, patchOf, bestView, solidTop, solidPush, Glows, build, WIRE } from './parts.js';

// how much each nature likes to leave each thing, its size in meters, and where it wants to stand
//                Still Tide Ember Haze Gale Glass Loam Spark
const KIND = {
  arch:      { w: [0.7, 0.2, 0.8, 0.2, 0.8, 0.2, 0.4, 0.1], s: [40, 170], at: 'any' },
  ribs:      { w: [0.6, 0.4, 0.2, 0.1, 0.4, 0.0, 0.8, 0.0], s: [18, 44], at: 'flat' },
  monoliths: { w: [1.8, 0.2, 0.1, 0.2, 0.1, 0.3, 0.1, 0.1], s: [22, 88], at: 'high' },
  tower:     { w: [0.1, 0.0, 0.3, 1.6, 0.2, 0.0, 0.1, 0.5], s: [48, 150], at: 'any' },
  ring:      { w: [0.4, 0.1, 0.1, 0.2, 0.9, 0.6, 0.0, 0.4], s: [26, 76], at: 'flat' },
  bridge:    { w: [0.4, 0.5, 0.3, 0.9, 0.6, 0.1, 0.1, 0.1], s: [18, 42], at: 'low' },
  terraces:  { w: [0.3, 1.2, 0.6, 0.0, 0.0, 0.1, 0.6, 0.0], s: [16, 40], at: 'flat' },
  needles:   { w: [0.0, 0.0, 0.1, 0.4, 0.2, 0.9, 0.2, 0.9], s: [20, 70], at: 'any' },
  seed:      { w: [0.1, 0.1, 0.4, 0.1, 0.2, 0.3, 0.6, 0.8], s: [26, 62], at: 'flat' },
  hanging:   { w: [0.3, 0.0, 0.0, 0.9, 0.8, 0.6, 0.1, 0.2], s: [18, 54], at: 'any' },
  stairs:    { w: [0.5, 1.1, 0.1, 0.4, 0.1, 0.3, 0.0, 0.0], s: [18, 48], at: 'shore' },
  door:      { w: [0.4, 0.2, 0.3, 0.5, 0.2, 0.3, 0.3, 0.2], s: [9, 20], at: 'high' },
  kilns:     { w: [0.0, 0.0, 2.2, 0.1, 0.0, 0.1, 0.0, 0.0], s: [11, 28], at: 'flat' },
  harp:      { w: [0.0, 0.1, 0.0, 0.2, 2.2, 0.1, 0.0, 0.2], s: [36, 104], at: 'high' },
  prism:     { w: [0.0, 0.1, 0.1, 0.0, 0.0, 2.2, 0.0, 0.2], s: [18, 58], at: 'any' },
  roots:     { w: [0.1, 0.2, 0.0, 0.1, 0.0, 0.0, 2.4, 0.0], s: [22, 64], at: 'any' },
  mast:      { w: [0.0, 0.0, 0.1, 0.1, 0.2, 0.0, 0.0, 2.4], s: [60, 165], at: 'high' },
  shell:     { w: [0.0, 1.8, 0.0, 0.1, 0.0, 0.0, 0.2, 0.0], s: [14, 36], at: 'shore' },
};
export const KINDS = Object.keys(KIND);
const SPAN = { bridge: 4.4, ribs: 2.4, terraces: 2.9, kilns: 2.5, needles: 1.8, ring: 1.3, stairs: 1.2, door: 1.6 };
export const spanOf = (site) => site.size * (SPAN[site.kind] || 0.9) + 6;     // meters from its middle that it may cover

// ---------------------------------------------------------------- where they are
const FACE = [[0, 1, 2], [0, 2, 1], [1, 2, 0], [1, 0, 2], [2, 0, 1], [2, 1, 0]];
const faceDir = (f, u, v) => { const [a, b, c] = FACE[f], o = [0, 0, 0]; o[a] = f & 1 ? -1 : 1; o[b] = Math.tan(u * Math.PI / 4); o[c] = Math.tan(v * Math.PI / 4); return norm(o); };
const faceOf = (d) => { const x = Math.abs(d[0]), y = Math.abs(d[1]), z = Math.abs(d[2]), a = x >= y && x >= z ? 0 : y >= z ? 1 : 2, f = a * 2 + (d[a] < 0 ? 1 : 0), [, b, c] = FACE[f], m = Math.abs(d[a]); return [f, Math.atan(d[b] / m) * 4 / Math.PI, Math.atan(d[c] / m) * 4 / Math.PI]; };
// cells of about `size` meters over a world; make(id, dir, rng) -> thing or null. Shared with remainders.js.
export class Cells {
  constructor(world, size, tag, make) { this.n = Math.max(2, Math.round(world.radius * Math.PI / 2 / size)); this.R = world.radius; this.seed = hash2(world.seed, tag); this.make = make; this.cache = new Map(); }
  at(f, i, j) {
    const id = (f * this.n + i) * this.n + j; let s = this.cache.get(id); if (s !== undefined) return s;
    const r = new Rng(hash3(this.seed, id, 7), 'cell'), u = (i + r.range(0.14, 0.86)) / this.n * 2 - 1, v = (j + r.range(0.14, 0.86)) / this.n * 2 - 1;
    if (this.cache.size > 4000) this.cache.clear(); this.cache.set(id, s = this.make(id, faceDir(f, u, v), r)); return s;
  }
  near(dir, m, out = []) {
    out.length = 0; const [f, u, v] = faceOf(dir), n = this.n, step = 0.5, k = Math.ceil(m / (this.R * Math.PI / 2 / n) * 1.35 / step) + 1, ca = Math.cos(Math.min(3.1, m / this.R)), seen = this._s || (this._s = new Set()); seen.clear();
    for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) {
      const uu = u + a * step * 2 / n, vv = v + b * step * 2 / n; if (Math.abs(uu) > 1.9 || Math.abs(vv) > 1.9) continue;
      let g = f, i, j; if (Math.abs(uu) < 1 && Math.abs(vv) < 1) { i = ((uu + 1) / 2 * n) | 0; j = ((vv + 1) / 2 * n) | 0; } else { const q = faceOf(faceDir(f, uu, vv)); g = q[0]; i = Math.min(n - 1, ((q[1] + 1) / 2 * n) | 0); j = Math.min(n - 1, ((q[2] + 1) / 2 * n) | 0); }
      const id = (g * n + i) * n + j; if (seen.has(id)) continue; seen.add(id); const s = this.at(g, i, j); if (s && dot(s.dir, dir) > ca) out.push(s);
    }
    return out;
  }
  get list() { const o = []; for (let f = 0; f < 6; f++) for (let i = 0; i < this.n; i++) for (let j = 0; j < this.n; j++) { const s = this.at(f, i, j); if (s) o.push(s); } return o; }
}
const memo = new WeakMap();
export function landmarksOf(world) {
  let c = memo.get(world); if (c) return c;
  const plain = world.kind === 'silent' || world.kind === 'one', moon = world.kind === 'moon', full = world.kind === 'land' ? 0.72 : plain ? 0.22 : moon ? 0.4 : 0.55, chord = plain ? [1, 0, 0, 0, 0, 0, 0, 0] : world.chord;
  c = new Cells(world, moon ? 1700 : clamp(1650 + world.air.see * 0.13, 1900, 2700), 0x1a2d, (id, dir, r) => {
    if (!r.chance(full)) return null;
    const tone = plain ? STILL : r.weighted(chord.map((v) => v ** 0.8)), rest = chord.map((v, i) => (i === tone ? v * 0.15 : v)), tone2 = plain ? STILL : r.chance(0.75) ? r.weighted(rest) : MUL[tone][r.weighted(rest)];
    const kinds = plain ? ['monoliths', 'door', 'ring', 'stairs'] : moon ? ['monoliths', 'ring', 'needles', 'mast', 'prism', 'seed'] : KINDS, kind = kinds[r.weighted(kinds.map((k) => (plain ? 1 : KIND[k].w[tone] + KIND[k].w[tone2] * 0.12)))], K = KIND[kind];
    const size = lerp(K.s[0], K.s[1], r.next() ** 1.5) * (moon ? 0.8 : 1);
    return { id: `L${id}`, cell: id, dir, kind, scale: size, size, seed: r.u32(), tone, tone2, yaw: r.next() * TAU, at: K.at, n: world.n };
  });
  memo.set(world, c); return c;
}
// the very spot, once the ground is known: within a few hundred steps, somewhere it looks meant. null: under deep water.
export function settle(site, terra, reach = 260) {
  const r = new Rng(site.seed, 'settle'), F = frame(site.dir, 0), R = terra.R, sea = terra.sea ?? null; let best = null;
  for (let i = 0; i < 13; i++) {
    const a = i * 2.399963, d = i ? reach * Math.sqrt(i / 13) : 0, p = toWorld(F, [0, 0, 0], [Math.sin(a) * d, R, Math.cos(a) * d]), u = norm(p), h = terra.alt(u), depth = sea === null ? -99 : sea - h; let hi = 0, lo = 0, sum = 0; const e = Math.max(12, site.size * 0.5);
    for (let j = 0; j < 5; j++) { const b = j / 5 * TAU + a, q = terra.alt(norm(toWorld(F, [0, 0, 0], [Math.sin(a) * d + Math.sin(b) * e, R, Math.cos(a) * d + Math.cos(b) * e]))) - h; hi = Math.max(hi, q); lo = Math.min(lo, q); sum += q; }
    const steep = (hi - lo) / e; let s = -steep * 2.4 + r.next() * 0.1; s += site.at === 'high' ? clamp(-sum / 5 / e, -0.4, 0.4) * 5 : site.at === 'low' ? clamp(sum / 5 / e, -0.3, 0.3) * 2 : site.at === 'shore' ? (sea === null ? 0 : 1.5 - Math.min(1.5, Math.abs(depth + 1) / 8)) : 0;
    if (depth > 0) s -= depth > Math.min(14, site.size * 0.25) ? 50 : site.at === 'shore' ? 0 : 0.8; if (!best || s > best.s) best = { s, u, h, depth };
  }
  if (best.s < -40) return null; const k = R + best.h; return { pos: [best.u[0] * k, best.u[1] * k, best.u[2] * k], up: best.u, depth: best.depth };
}

// ---------------------------------------------------------------- what they are
// a leaning stack of drums, open and broken at the top, a stair wound round the outside
function drums(k, S, X, Z, id = 0) {
  let r = k.on('tower', id); const n = k.q ? r.int(8, 11) : 5, R0 = S * r.range(0.085, 0.13), lean = r.range(0.03, 0.15), at = r.next() * TAU, sides = k.q ? 15 : 7, slim = r.range(0.25, 0.5), g = k.low(X, Z, R0), broke = r.range(0.6, 0.84), start = r.next() * TAU, wall = 0.17, c = k.pal.stone, b = k.b, M = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(at), 0, Math.sin(at)), lean), v = new THREE.Vector3(), put = (p) => { v.set(...p).applyMatrix4(M); return [v.x + X, v.y + g, v.z + Z]; };
  b.push().translate(X, g, Z).apply(M.clone()); const Rr = (t) => R0 * (1 - slim * t + 0.5 * Math.exp(-t * 16) + (t > 0.55 && t < broke ? 0.05 : 0)), hall = r.int(3, 6), every = Math.max(2, n >> 2); k.on('drums', id);
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, y0 = i ? t0 * S : -S * 0.08, y1 = t1 * S, a = Rr(t0), e = Rr(t1), cut = smooth(broke, 1.02, t1), arc = TAU * (1 - cut * 0.72), col = shift(c, { l: k.n(i * 3.1, id, 0) * 0.05 }), ledge = k.q && i % every === every - 1 && t1 < broke ? 1.3 : 1.07, o = { sides: Math.max(4, Math.round(sides * arc / TAU)), arc, start: start + cut * 1.4, color: (u, w, p) => mix(col, k.pal.dark, 0.3 * (0.5 + 0.5 * k.n(p[0] * 0.3, p[1] * 0.12, p[2] * 0.3))), warp: (an, rr, y) => [rr * (1 + 0.035 * k.n(Math.sin(an) * 2, y * 0.07, Math.cos(an) * 2)), y + (i >= n * broke && y > y0 + 0.1 ? k.n(Math.sin(an) * 3 + i, 0, Math.cos(an) * 3) * S / n * 0.9 : 0)] };
    b.paint(col); const ch = k.q ? a * 0.07 : 0; b.lathe(k.q ? [[a, y0], [a * 0.985, y0 + (y1 - y0) * 0.6], [e, y1 - ch * (ledge > 1.2 ? 2.6 : 1)], [e * ledge, y1 - ch * 0.6], [e * ledge, y1], [e * (1 - wall), y1], [a * (1 - wall), y0]] : [[a, y0], [e, y1], [e * (1 - wall), y1], [a * (1 - wall), y0]], o);
    if (k.q && arc < TAU - 0.01) for (const q of [0, 1]) { const an = o.start + q * arc, sn = Math.sin(an), cc = Math.cos(an), w = [[a * sn, y0, a * cc], [a * (1 - wall) * sn, y0, a * (1 - wall) * cc], [e * (1 - wall) * sn, y1, e * (1 - wall) * cc], [e * sn, y1, e * cc]]; q ? b.quad(...w) : b.quad(w[3], w[2], w[1], w[0]); }
    if (k.q && i && arc > 5) for (let j = 0; j < hall; j++) { const an = j / hall * TAU + i * 0.4, rr = lerp(a, e, 0.5), ww = a * 0.22, hh = (y1 - y0) * 0.4, y = lerp(y0, y1, 0.22); b.push().rotateY(an).translate(0, y, rr * 0.93).paint(k.pal.hole, { ao: 0.12 }); b.box(ww, hh, rr * 0.13); b.pop(); if (j === i % hall && i % 3 === 1) { b.push().rotateY(an).translate(0, y, rr * 0.95).paint(k.pal.warm, { glow: 0.55 }).box(ww * 0.62, hh * 0.86, rr * 0.13).pop(); k.light(put([Math.sin(an) * rr * 1.05, y + hh * 0.5, Math.cos(an) * rr * 1.05]), k.pal.warm, ww * 2.2, 0.35); } }
    if (k.q && i > 0 && i < n * broke) b.paint(k.pal.dark).disc(a * (1 - wall), { y: y0, sides: 9 });
  }
  if (k.q) { r = k.on('wind', id); const m = Math.round(26 + 20 * broke), turns = r.range(1.6, 2.6); for (let i = 0; i < m; i++) { if (r.chance(0.1)) continue; const t = i / m * broke * 0.96, a = start + i / m * turns * TAU, rr = Rr(t); b.push().rotateY(a).translate(0, t * S, rr * 1.06).paint(k.tint(c, 0.03)).box(rr * 0.42 * Math.max(1, turns * 0.45), S * 0.012 + 0.2, rr * 0.34).pop(); } }
  b.pop(); const top = put([0, S * broke, 0]), h = Math.hypot(top[0] - X, top[2] - Z) || 1, dx = (top[0] - X) / h, dz = (top[2] - Z) / h; r = k.on('fall', id); if (k.q) for (let i = 0; i < 6; i++) { const d = S * r.range(0.18, 0.5), x = X + dx * d + r.gauss() * R0, z = Z + dz * d + r.gauss() * R0; k.rock(x, k.G(x, z) + R0 * 0.12, z, R0 * r.range(0.2, 0.55), { cuts: 8, sy: 0.75 }); }
  k.on('stones', id); k.rubble(X, Z, R0 * 1.2, R0 * 4, 12, R0 * 0.24); k.solids.push({ x: X, z: Z, r: R0 * 1.25, y0: -30, y1: S * 0.5 }); k.at.push({ t: 'tip', p: top, s: R0 * 0.7 }, { t: 'foot', p: [X, g, Z], s: R0 * 1.8 }, { t: 'under', p: put([Rr(0.5) * 1.1, S * 0.55, 0]), s: R0 }); k.seats.push({ p: [X, k.G(X, Z + R0 * 2.2) + 0.42, Z + R0 * 2.2], yaw: 0, what: 'at the foot of the tower' }); k.rock(X, k.G(X, Z + R0 * 2.2) + 0.05, Z + R0 * 2.2, 0.5, { sx: 1.6, sy: 0.7, detail: 1 });
}
// square floors, each turned a little on the one below, eaves reaching out
function stack(k, S, X, Z, id = 0) {
  let r = k.on('stack', id); const n = r.int(5, 8), w0 = S * r.range(0.16, 0.24), slim = r.range(0.35, 0.6), g = k.low(X, Z, w0 * 0.7), twist = r.range(0.05, 0.22) * r.sign(), lean = r.range(0, 0.09), at = r.next() * TAU, b = k.b, c = k.pal.stone, gone = r.range(0.7, 0.95), four = Array.from({ length: 4 }, (_, i) => i * TAU / 4); b.push().translate(X, g, Z).apply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(at), 0, Math.sin(at)), lean));
  b.paint(k.tint(c)).box(w0 * 1.3, S * 0.1, w0 * 1.3, { y: -S * 0.07, bevel: k.q ? w0 * 0.05 : 0 });
  for (let i = 0; i < n; i++) {
    r = k.on('floor', id * 20 + i); const t = i / n, w = w0 * (1 - slim * t), h = S / n * (1 - 0.1 * (i % 2)), y = t * S + S * 0.03, col = k.tint(c, 0.035), open = t > gone, post = w * 0.15; b.push().rotateY(i * twist).translate(0, y, 0);
    if (open || (i % 3 === 2 && k.q)) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) { if (open && r.chance(0.3)) continue; b.push().translate(sx * (w / 2 - post / 2), 0, sz * (w / 2 - post / 2)).paint(col).box(post, h * (open ? r.range(0.4, 0.95) : 1), post).pop(); } if (!open && i % 2) { b.paint(k.pal.warm, { glow: 0.9 }).push().translate(0, h * 0.5, 0).ball(w * 0.05, { detail: 1 }).pop(); k.light([X, g + y + h * 0.5, Z], k.pal.warm, w * 0.5, 0.5); } }
    else { b.paint(col).box(w, h, w); if (k.q) for (const a of four) { b.push().rotateY(a).translate(0, 0, w * 0.5).paint(k.pal.hole, { ao: 0.12 }).box(w * (i % 2 ? 0.14 : 0.3), h * 0.56, w * 0.02, { y: h * 0.14 }); if (a === four[(i * 3 + id) % 4] && (i % 2 || r.chance(0.4))) { b.paint(k.pal.warm, { glow: 0.75 }).box(w * (i % 2 ? 0.1 : 0.2), h * 0.46, w * 0.03, { y: h * 0.18 }); const e = i * twist + a; k.light([X + Math.sin(e) * w * 0.55, g + y + h * 0.4, Z + Math.cos(e) * w * 0.55], k.pal.warm, w * 0.42, 0.5); } b.paint(col); for (const q of [-1, 1]) b.push().translate(q * w * 0.44, 0, 0).box(w * 0.1, h, w * 0.07).pop(); b.pop(); } }
    if (!open) { const e = w * r.range(1.22, 1.42), th = h * 0.09; b.paint(shift(col, { l: -0.02 })); if (k.q) b.grid([[e * 0.36, h - th * 1.6], [e * 0.5, h - th * 0.5], [e * 0.5, h], [w * 0.4, h + th * 1.4]].map(([q, yy]) => [[q, yy, q], [q, yy, -q], [-q, yy, -q], [-q, yy, q]].map((p) => (Math.abs(q) > e * 0.45 ? [p[0], p[1] + th * 0.9, p[2]] : p))), { wrap: true }); else b.box(e, th * 1.6, e, { y: h - th }); } b.pop();
  }
  b.pop(); k.on('stones', id); k.rubble(X, Z, w0, w0 * 3, 12, w0 * 0.12); k.solids.push({ x: X, z: Z, w: w0 * 1.3, d: w0 * 1.3, yaw: 0, y0: -30, y1: g + S * 0.03 }, { x: X, z: Z, w: w0 * 0.95, d: w0 * 0.95, yaw: 0, y0: -30, y1: g + S * 0.4 }); k.at.push({ t: 'tip', p: [X, g + S, Z], s: w0 * 0.3 }, { t: 'foot', p: [X, g, Z], s: w0 * 0.95 }, { t: 'under', p: [X + w0 * 0.5, g + S * 0.42, Z], s: w0 * 0.4 }); k.seats.push({ p: [X, k.G(X, Z + w0 * 0.66) + S * 0.03, Z + w0 * 0.6], yaw: 0, what: 'on the step of the tower' });
}
const BUILD = {
  arch(k, S) {
    let r = k.on('arch'); const w = S * r.range(0.75, 1.3), n = k.q ? 30 : 11, skew = r.range(-0.22, 0.22) * w, off = r.range(-0.14, 0.14) * S, thick = r.range(0.085, 0.125) * S, broken = r.chance(0.34), t0 = r.range(0.5, 0.62), t1 = t0 + r.range(0.09, 0.16), rough = r.range(0.2, 0.3);
    const P = bezier([-w / 2, -S * 0.14 + k.G(-w / 2, 0), 0], [-w * 0.52 + skew, S * 1.26, off], [w * 0.46 + skew, S * 1.36, -off], [w / 2, -S * 0.14 + k.G(w / 2, 0), 0], n), rad = P.map((_, i) => { const t = i / n, m = Math.abs(t - 0.52) * 2; return thick * (0.62 + 0.75 * m ** 2.2 + 0.12 * Math.sin(t * 17 + skew)); }), o = { sides: k.q ? 11 : 5, rough, ledge: S * 0.055, squash: 0.8, shade: (c, u, v, p) => mix(c, k.pal.dark, 0.25 + 0.25 * Math.sin(p[1] / S * 34 + k.n(p[0] * 0.05, 0, 0) * 3)) };
    const draw = (a, b) => { k.on('limb', a); k.limb(P.slice(a, b + 1), rad.slice(a, b + 1), o); };
    if (broken) { const a = Math.round(n * t0), b = Math.round(n * t1); draw(0, a); draw(b, n); r = k.on('fallen'); for (let i = 0; i < 4; i++) { const x = lerp(P[a][0], P[b][0], r.next()) + r.gauss() * thick, z = r.gauss() * thick * 2; k.rock(x, k.G(x, z) + thick * 0.2, z, thick * r.range(0.5, 1.1), { sy: 0.7 }); } } else draw(0, n);
    r = k.on('second'); if (r.chance(0.45)) { const s = r.sign(), h = S * r.range(0.34, 0.6), x0 = s * w * 0.44, x1 = x0 + s * h * r.range(0.8, 1.2), m = k.q ? 16 : 6, z = r.range(-0.2, 0.2) * S; const Q = bezier([x0, h * 0.9, 0], [lerp(x0, x1, 0.4), h * 1.25, z * 0.4], [x1, h * 1.05, z], [x1 + s * h * 0.1, -S * 0.1 + k.G(x1, z), z], m); k.limb(Q, Q.map((_, i) => thick * lerp(0.42, 0.62, (i / m) ** 2)), o); }
    k.on('feet'); for (const s of [-1, 1]) { const x = s * w / 2; k.rock(x + s * thick * 0.5, k.G(x, 0) + thick * 0.1, thick * 0.3, thick * 1.7, { sy: 0.62 }); k.solids.push({ x, z: 0, r: thick * 1.5, y0: -40, y1: S * 0.5 }); k.at.push({ t: 'foot', p: [x, k.G(x, 0), 0], s: thick * 2 }); }
    k.on('stones'); k.rubble(0, 0, w * 0.2, w * 0.75, 16, S * 0.03); k.at.push({ t: 'ledge', p: P[Math.round(n * 0.4)].map((v, i) => v + (i === 1 ? thick * 0.5 : 0)), s: thick }, { t: 'under', p: [P[Math.round(n * 0.45)][0], P[Math.round(n * 0.45)][1] - thick * 0.6, 0], s: thick });
  },
  ribs(k, S) {
    let r = k.on('ribs'); const n = r.int(7, 11), L = S * r.range(2.8, 3.8), bend = r.range(-0.5, 0.5) * S, X = (t) => Math.sin(t * 2.6) * bend, wide = r.range(0.42, 0.62), bone = k.pal.bone; k.pal.stone = bone;
    const o = { color: bone, sides: k.q ? 7 : 3, rough: 0.07, squash: 0.62, shade: (c, u, v) => mix(mix(c, k.pal.dark, 0.4), c, smooth(0, 0.4, v)) };
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      r = k.on('rib', i * 2 + (s > 0 ? 1 : 0)); const t = i / (n - 1), H = S * Math.sin(Math.PI * (0.16 + 0.68 * t)) ** 0.8 * r.range(0.9, 1.06), z = (t - 0.5) * L, x0 = X(t), W = H * wide, g = Math.min(k.G(x0 + s * W * 0.6, z), k.G(x0, z)), cut = r.chance(0.2) ? r.range(0.3, 0.65) : 1, m = k.q ? 10 : 4;
      let P = bezier([x0 + s * W * 0.35, g - H * 0.12, z], [x0 + s * W * 1.5, g + H * 0.3, z - H * 0.05], [x0 + s * W * 1.05, g + H * 0.95, z - H * 0.2], [x0 + s * W * 0.16, g + H, z - H * 0.3], m); if (cut < 1) P = P.slice(0, Math.max(3, Math.round(m * cut) + 1));
      k.limb(P, P.map((_, j) => H * lerp(0.06, 0.017, (j / m) ** 0.8)), o); k.solids.push({ x: x0 + s * W * 0.75, z, r: H * 0.07, y0: -20, y1: g + H * 0.5 });
      if (cut < 1 && k.q) { const px = x0 + s * W * r.range(1.6, 2.2); const Q = bezier([px, k.G(px, z) + 0.2, z - H * 0.3], [px + s * 3, k.G(px, z) + H * 0.1, z - H * 0.1], [px + s * 3, k.G(px, z) + H * 0.09, z + H * 0.15], [px, k.G(px, z) - 0.6, z + H * 0.36], 7); k.limb(Q, [0.03, 0.028, 0.026, 0.024, 0.02, 0.018, 0.015, 0.012].map((v) => v * H), o); }
    }
    r = k.on('spine'); const m = k.q ? n + 5 : 0; for (let i = 0; i < m; i++) { const t = i / (m - 1) * 1.3 - 0.2, z = (t - 0.5) * L, x = X(t), s = S * 0.075 * (1 - 0.45 * Math.abs(t - 0.5)); k.rock(x, k.G(x, z) + s * 0.25, z, s, { sx: 0.85, sy: 1.15, sz: 0.95, color: bone, cuts: 4, detail: k.q ? 1 : 0 }); }
    r = k.on('skull'); const z = L * 0.5 + S * 0.62, x = X(1.1), R = S * 0.36, g = k.G(x, z); k.b.push().translate(x, g + R * 0.28, z).rotateY(r.range(-0.4, 0.4)).rotateX(0.16).rotateZ(r.range(-0.3, 0.3)).paint(bone);
    const sock = (p) => { let d = 0; for (const s of [-1, 1]) { const q = Math.hypot(p[0] - s * 0.52, p[1] - 0.34, p[2] - 0.5); d += Math.exp(-q * q * 16); } return d; }; k.b.ball(R, { detail: k.q ? 3 : 1, warp: (p) => { const v = 1 + 0.55 * Math.max(0, p[2]) ** 2, h = 1 - 0.34 * smooth(0.1, 0.9, p[2]), d = 1 - 0.34 * sock(p); return [p[0] * R * 0.82 * h * d, p[1] * R * 0.72 * (1 - 0.3 * smooth(0, 1, p[2])) * d, p[2] * R * v * d]; }, color: (u, v, p) => mix(bone, INK.shadow, clamp(sock([p[0] / R / 0.75, p[1] / R / 0.66, p[2] / R]) * 0.9, 0, 0.85)) }); k.b.pop();
    k.solids.push({ x, z, r: R * 0.95, y0: -20, y1: g + R * 0.9 }); k.seats.push({ p: [X(0.4), k.G(X(0.4), -L * 0.1) + 0.45, -L * 0.1], yaw: 0, what: 'inside the ribs' }); k.at.push({ t: 'foot', p: [x, g, z], s: R }, { t: 'foot', p: [0, k.G(0, 0), 0], s: S * 0.3 });
  },
  monoliths(k, S) {
    const r = k.on('plan'), plan = r.weighted([1.1, 1, 1, 0.7]), silent = k.world.kind === 'silent', line = r.chance(silent ? 0.25 : 0.55), w0 = S * r.range(0.2, 0.34), d0 = S * r.range(0.06, 0.12), wear = silent ? 0.004 : r.range(0.02, 0.06), acc = k.pal.accent;
    const put = (i, x, z, h, w, d, o = {}) => { k.on('slab', i); const g = k.slab(x, z, w, h, d, { wear, taper: silent ? 1 : k.r.range(0.84, 1), slant: silent ? 0 : 0.05, lean: silent ? 0 : k.r.gauss() * 0.05, leanAt: k.r.next() * 6, rows: k.q ? 9 : 2, ...o }); if (line && !o.lean && i < 3) { const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0); for (const f of [-1, 1]) { k.b.push().translate(x + s * f * d * 0.485, g + h * 0.2, z + c * f * d * 0.485).rotateY(o.yaw || 0).paint(acc, { glow: 0.9 }); k.b.box(Math.max(0.1, w * 0.018), h * 0.5, d * 0.05); k.b.pop(); } k.light([x + s * d * 0.6, g + h * 0.45, z + c * d * 0.6], acc, w * 0.5, 0.12); } return g; };
    if (plan === 0) { put(0, 0, 0, S, w0, d0, { yaw: r.range(-0.2, 0.2), notch: r.chance(0.4) ? { w: w0 * 0.26, h: S * 0.3, y: S * 0.08 } : null }); for (let i = 1; i < 6; i++) { const a = i * 2.4, q = S * (0.42 + 0.1 * i); put(i + 3, Math.sin(a) * q, Math.cos(a) * q, S * (0.12 + 0.05 * (i % 3)), w0 * 0.34, d0 * 0.6, { yaw: a, lean: 0.12 }); } }
    else if (plan === 1) { const n = r.int(5, 8), f = r.range(0.72, 0.84); let z = -S * 0.8; for (let i = 0; i < n; i++) { const h = S * f ** i, ww = w0 * f ** i; put(i, (i % 2 ? 0.02 : -0.02) * S, z, h, ww, d0 * f ** i * 1.2, { yaw: 0.02 * i }); z += ww * 1.55; } }
    else if (plan === 2) { const n = HARMONIC[k.tone] < 5 ? 5 + HARMONIC[k.tone] : HARMONIC[k.tone], R = S * 0.42 + n * 1.4, h = S * 0.62, gone = r.int(0, n - 1); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a) * R, z = Math.cos(a) * R; if (i === gone) { k.on('down'); k.b.push().translate(x * 1.25, k.G(x * 1.25, z * 1.25), z * 1.25).rotateY(a).paint(k.pal.stone); k.b.box(w0 * 0.6, d0 * 0.8, h * 0.9, { bevel: 0.3 }); k.b.pop(); k.solids.push({ x: x * 1.25, z: z * 1.25, w: w0 * 0.6, d: h * 0.9, yaw: a, y0: -9, y1: k.G(x * 1.25, z * 1.25) + d0 * 0.8 }); } else put(i, x, z, h * (0.86 + 0.28 * k.r.next()), w0 * 0.62, d0 * 0.8, { yaw: a }); } k.on('hub'); k.slab(0, 0, w0 * 0.7, S * 0.04 + 0.4, w0 * 0.7, { sink: 1, wear: 0.02, rows: 1, taper: 1 }); k.seats.push({ p: [0, k.G(0, 0) + S * 0.04 + 0.4, 0], yaw: 0, what: 'the stone in the middle' }); }
    else { const h = S, a = 0.17; for (const s of [-1, 1]) put(s > 0 ? 3 : 4, s * h * 0.17, 0, h, w0 * 0.8, d0 * 1.5, { yaw: Math.PI / 2, lean: s * a, leanAt: Math.PI / 2, wear }); }
    if (!silent) { k.on('stones'); k.rubble(0, 0, w0 * 0.8, S * 0.9, 12, S * 0.025); } k.at.push({ t: 'foot', p: [0, k.G(0, 0), 0], s: w0 * 0.8 }, { t: 'ledge', p: [w0 * 0.3, k.G(0, 0) + S * 0.98, 0], s: w0 * 0.3 });
  },
  tower(k, S) { const v = k.on('towers').weighted([1, 1, 0.8]); if (v === 0) drums(k, S, 0, 0); else if (v === 1) stack(k, S, 0, 0); else { drums(k, S, 0, 0, 1); const r = k.on('two'), a = r.range(-0.5, 0.5) + Math.PI / 2, d = S * r.range(0.24, 0.34); stack(k, S * r.range(0.55, 0.75), Math.sin(a) * d, Math.cos(a) * d, 2); } },
  ring(k, S) {
    let r = k.on('ring'); const n = r.weighted([1, 1.2, 0.8]) + 1, y0 = S * r.range(-0.05, 0.42), base = k.G(0, 0), seg = k.q ? 44 : 18, notch = HARMONIC[k.tone] + 4; k.tw = [];
    for (let i = 0; i < n; i++) {
      r = k.on('hoop', i); const R = S * (1 - i * 0.24), th = S * r.range(0.035, 0.06) * (1 - i * 0.12), dp = th * r.range(1.3, 2.4), tilt = i ? r.range(-0.7, 0.7) : r.range(-0.22, 0.22), yaw = i ? r.range(-1.2, 1.2) : 0, a0 = r.next() * TAU, gap = r.range(0.1, 0.9), P = [];
      for (let j = 0; j <= seg; j++) { const a = a0 + (TAU - gap) * j / seg; P.push([Math.sin(a) * R, Math.cos(a) * R, 0]); }
      k.b.push().translate(0, base + y0, 0).rotateY(yaw).rotateX(tilt).paint(k.tint(k.pal.stone, 0.03), { gloss: k.tone === GLASS || k.tone === SPARK ? 0.45 : 0.08 });
      const sec = k.q ? [[dp, th * 0.55], [dp, -th], [dp * 0.45, -th], [dp * 0.4, -th * 0.72], [-dp * 0.4, -th * 0.72], [-dp * 0.45, -th], [-dp, -th], [-dp, th * 0.55], [-dp * 0.7, th], [dp * 0.7, th]] : [[dp, th], [dp, -th], [-dp, -th], [-dp, th]];
      // the tube's first axis lies across the hoop, its second along the radius
      const rows = P.map((p, j) => { const q = norm(p), w = k.q && j % Math.max(3, Math.round(seg / notch)) === 0 ? 1.16 : 1, e = 1 + 0.05 * k.n(p[0] * 0.09, p[1] * 0.09, i * 9); return sec.map(([x, z]) => [p[0] + q[0] * z * w * e, p[1] + q[1] * z * w * e, x * w * e]); });
      k.b.grid(rows, { wrap: true, flip: true, color: (u, v) => mix(k.b.c, k.pal.dark, 0.3 * (0.5 + 0.5 * k.n(v * 30, u * 3, i))) }); k.b._fan(rows[0], P[0], true, 0); k.b._fan(rows[seg], P[seg], false, 1);
      if (k.q && i === n - 1) { k.b.paint(k.pal.accent, { glow: 0.5 }); for (let j = 0; j < notch; j++) { const a = a0 + (TAU - gap) * (j + 0.5) / notch; k.b.push().translate(Math.sin(a) * (R - th * 0.86), Math.cos(a) * (R - th * 0.86), 0).rotateZ(-a).box(th * 0.5, th * 0.34, dp * 0.3, { center: true }).pop(); } } k.b.pop();
      if (!i) for (const s of [-1, 1]) { const x = s * Math.sqrt(Math.max(0, R * R - y0 * y0)); k.solids.push({ x, z: 0, w: th * 3, d: dp * 2.4, yaw: 0, y0: -40, y1: base + S * 0.4 }); k.at.push({ t: 'foot', p: [x, k.G(x, 0), 0], s: th * 3 }); }
    }
    k.on('stones'); k.rubble(0, 0, S * 0.3, S * 1.15, 18, S * 0.045); k.at.push({ t: 'tip', p: [0, base + y0 + S * 1.03, 0], s: S * 0.05 }); k.seats.push({ p: [0, base + 0.05, -S * 0.15], yaw: 0, what: 'under the ring' });
  },
  bridge(k, S) {
    let r = k.on('bridge'); const n = r.int(4, 6), span = S * r.range(0.8, 1.15), W = S * 0.1 + 2.4, H = S, m = k.q ? 9 : 5, pier = span * r.range(0.14, 0.2), rise = Math.min(H * 0.62, (span - pier) * r.range(0.5, 0.72)), deck = S * 0.07 + 0.6, z0 = -n * span / 2, lost = n > 4 && r.chance(0.6) ? r.int(2, n - 2) : -1, b = k.b, c = k.pal.stone, base = k.G(0, 0);
    const top = base + H, spring = top - deck - rise, hw = (span - pier) / 2;
    for (let i = 0; i <= n; i++) { const z = z0 + i * span, g = Math.min(k.low(0, z, W), base) - S * 0.2; if (i === n && lost < 0) break; k.on('pier', i); const col = k.tint(c, 0.03); if (i === n) { k.slab(0, z, W * 1.1, H * 0.5, pier, { slant: 0.12, y: k.G(0, z) }); break; }
      b.paint(col); b.push().translate(0, 0, z); b.grid([[g, 1.25], [g + (spring - g) * 0.35, 1.06], [spring, 1], [top - deck * 0.5, 1]].map(([y, q]) => [[W / 2 * q, y, pier / 2 * q], [W / 2 * q, y, -pier / 2 * q], [-W / 2 * q, y, -pier / 2 * q], [-W / 2 * q, y, pier / 2 * q]].reverse()), { wrap: true, flip: true }); if (k.q) for (const s of [-1, 1]) b.push().translate(s * W * 0.5, 0, 0).box(W * 0.16, spring - g + rise * 0.5, pier * 0.5, { y: g }).pop(); b.pop(); k.solids.push({ x: 0, z, w: W * 1.1, d: pier, yaw: 0, y0: g, y1: top }); }
    for (let i = 0; i < n; i++) {
      if (i === lost) { r = k.on('lost'); for (let j = 0; j < 5; j++) { const z = z0 + (i + r.range(0.25, 0.75)) * span, x = r.gauss() * W; k.rock(x, k.G(x, z) + deck * 0.5, z, deck * r.range(0.7, 1.7), { cuts: 8 }); } }
      const zc = z0 + (i + 0.5) * span, last = i === n - 1, a0 = 0, a1 = last ? Math.round(m * 0.62) : m, col = k.on('span', i) && k.tint(c, 0.03), parts = i === lost ? [[0, Math.round(m * 0.24)], [Math.round(m * 0.8), m]] : [[a0, a1]];
      for (const [p0, p1] of parts) {
        const E = []; for (let j = p0; j <= p1; j++) { const a = -Math.PI / 2 + Math.PI * j / m; E.push([zc + Math.sin(a) * hw, spring + Math.cos(a) * rise]); } b.paint(col);
        const lip = (q, e) => (last && q === p1 && p1 < m) || (i === lost) ? k.n(q * 3.3, e, i) * deck * 0.8 : 0;
        for (let j = 0; j < E.length - 1; j++) { const [za, ya] = E[j], [zb, yb] = E[j + 1], u = W / 2, ea = j === 0 && p0 === 0 ? zc - span / 2 : za, eb = j === E.length - 2 && p1 === m ? zc + span / 2 : zb + lip(p0 + j + 1, 1); b.quad([u, ya, za], [u, top, ea], [u, top, eb], [u, yb, zb]); b.quad([-u, ya, za], [-u, yb, zb], [-u, top, eb], [-u, top, ea]); b.quad([u, ya, za], [u, yb, zb], [-u, yb, zb], [-u, ya, za], { mat: { ao: 0.7 } }); b.quad([u, top, ea], [-u, top, ea], [-u, top, eb], [u, top, eb]); if (j === E.length - 2 && p1 < m) b.quad([u, yb, zb], [u, top, eb], [-u, top, eb], [-u, yb, zb]); if (j === 0 && p0 > 0) b.quad([u, ya, za], [-u, ya, za], [-u, top, ea], [u, top, ea]); }
        const za = p0 === 0 ? zc - span / 2 : E[0][0], zb = p1 === m ? zc + span / 2 : E[E.length - 1][0]; k.solids.push({ x: 0, z: (za + zb) / 2, w: W, d: zb - za, yaw: 0, y0: top - deck, y1: top });
        if (k.q) for (const s of [-1, 1]) for (let j = 0, q = Math.max(1, Math.round((zb - za) / (span * 0.2))); j < q; j++) if (k.r.chance(0.72)) k.block(s * (W / 2 - 0.22), top, lerp(za, zb, (j + 0.5) / q), 0.44, k.r.range(0.5, 1.15), (zb - za) / q * 0.94, { color: c });
        if (last) { k.seats.push({ p: [0, top, zb - 1.1], yaw: 0, what: 'the end of the bridge' }); k.at.push({ t: 'under', p: [0, E[E.length - 1][1], zb - 1], s: W * 0.4 }, { t: 'ledge', p: [W * 0.3, top, zb - 3], s: W * 0.2 }); }
      }
    }
    k.on('steps'); const run = H * 1.55, zs = z0 - run / 2 - pier / 2, g0 = k.G(0, z0 - run); k.stairs(0, zs, 0, W * 0.8, run, g0 - 0.4, top, Math.round(H / 0.42), { broken: 0.08, under: 2.2 }); k.at.push({ t: 'foot', p: [W, k.G(W, z0), z0], s: W * 0.8 });
    for (let i = 1; i < 3; i++) { const t = i / 3, z = z0 - run * (1 - t), y = lerp(g0, top, t); k.slab(0, z, W * 0.6, y - k.G(0, z) - 1.5, pier * 0.7, { rows: 1, wear: 0.02, slant: 0, solid: false }); } k.on('stones'); k.rubble(0, z0 + span * 2, W, span, 12, 1.6);
  },
  terraces(k, S) {
    let r = k.on('terr'); const n = r.int(5, 8), R0 = S * r.range(2, 2.7), top = R0 * r.range(0.16, 0.26), fold = HARMONIC[k.tone] < 3 ? 4 : HARMONIC[k.tone], lobe = fold > 7 ? 0 : k.tone === TIDE || k.tone === LOAM ? 0.075 : 0.03, sides = k.q ? (lobe ? fold * Math.round(42 / fold) : 40) : lobe ? fold * (fold > 5 ? 2 : 3) : 14, h = S / n, g = k.low(0, 0, R0 * 0.8), rows = [[R0 * 1.05, g - S * 0.25]], R = (i) => lerp(R0, top, (i / n) ** 0.92), worn = r.next() * TAU;
    for (let i = 0; i < n; i++) { rows.push([R(i), g + i * h + (i ? 0 : -0.1)], [R(i) * 0.985, g + (i + 1) * h]); } rows.push([0, g + S]);
    const warp = (a, rr, y) => { const e = smooth(0.35, 1, Math.cos(a - worn)) * (0.1 + 0.24 * k.n(Math.sin(a) * 2.4, y * 0.12, Math.cos(a) * 2.4)); return [rr * (1 + lobe * Math.cos(a * fold)) * (1 - Math.max(0, e)) * (1 + 0.012 * k.n(Math.sin(a) * 9, y, Math.cos(a) * 9)), y - (rr > 1 ? Math.max(0, e) * h * 1.6 : 0)]; };
    k.b.paint(k.pal.stone).lathe(rows, { sides, warp, color: (u, v, p) => mix(k.pal.stone, k.pal.dark, 0.34 * (0.5 + 0.5 * k.n(p[0] * 0.08, p[1] * 0.5, p[2] * 0.08))) });
    for (let i = 0; i < n; i++) k.solids.push({ x: 0, z: 0, r: R(i) * 0.93, y0: g - 20, y1: g + (i + 1) * h });
    const w = Math.max(3, S * 0.16), len = R0 * 1.0 - top * 0.7; k.on('steps'); k.stairs(0, -(top * 0.7 + len / 2) - 0.5, 0, w, len + 1, k.G(0, -R0) - 0.4, g + S, Math.round(S / 0.4), { under: h * 1.3, broken: 0.05, color: shift(k.pal.stone, { l: 0.03 }) });
    if (k.q) for (const s of [-1, 1]) for (let i = 1; i < n; i++) { r = k.on('post', i * 2 + s); const z = -R(i) * 0.97, x = s * (w / 2 + 0.7); k.slab(x, z, 1.1, r.range(1.6, 3.4), 1.1, { y: g + i * h, sink: 1, rows: 2, wear: 0.03, solid: false }); if (i % 2) k.light([x, g + i * h + 3.4, z], k.pal.warm, 1.3, 0.35); }
    // still water on the steps, where the sea would have it
    if (k.q && (k.tone === TIDE || k.tone2 === TIDE)) for (let i = 0; i < n - 1; i++) { r = k.on('pool', i); const a0 = r.range(0.4, 4), arc = r.range(0.5, 1.4), q0 = R(i) * 0.94, q1 = R(i + 1) * 1.06; k.b.paint(k.world.pal.water, { gloss: 1 }).lathe([[q0, g + (i + 1) * h + 0.12], [q1, g + (i + 1) * h + 0.12]], { sides: 10, arc, start: a0, warp: (a, rr, y) => [warp(a, rr, y)[0], y] }); }
    k.seats.push({ p: [0, g + S, top * 0.55], yaw: 0, what: 'the top step' }); k.at.push({ t: 'crown', p: [0, g + S, 0], s: top * 0.6 }, { t: 'foot', p: [R0 * 1.05, k.G(R0, 0), 0], s: S * 0.2 }, { t: 'ledge', p: [R(2) * 0.9, g + 3 * h, 0], s: h * 0.7 }); k.on('stones'); k.rubble(Math.sin(worn) * R0 * 0.9, Math.cos(worn) * R0 * 0.9, 0, R0 * 0.4, 16, S * 0.06);
  },
  needles(k, S) {
    let r = k.on('field'); const n = k.q ? 120 : 24, R = S * r.range(0.9, 1.7), c = R / Math.sqrt(120), glass = k.tone === GLASS || k.tone2 === GLASS, swirl = r.range(-0.3, 0.3), out = r.range(-0.18, 0.22), thin = r.range(0.026, 0.04), hollow = r.chance(0.35);
    for (let i = 0; i < n; i++) {
      r = k.on('n', i); const a = i * 2.399963, d = c * Math.sqrt(i + 0.4) * r.range(0.9, 1.1), t = d / R, x = Math.sin(a) * d, z = Math.cos(a) * d, near = hollow ? smooth(0.05, 0.4, t) * Math.exp(-((t - 0.35) ** 2) * 5) : Math.exp(-t * t * 2.1), h = S * (0.12 + 0.88 * near) * r.range(0.62, 1.05), lx = Math.sin(a) * out + Math.cos(a) * swirl + r.gauss() * 0.05, lz = Math.cos(a) * out - Math.sin(a) * swirl + r.gauss() * 0.05, g = k.G(x, z), w = h * thin * r.range(0.8, 1.5) + 0.1; if (!k.q && h < S * 0.24) continue;
      const col = k.tint(i % 5 === 1 ? k.pal.pale : k.pal.stone, 0.04), tip = r.chance(0.16) && !k.tw; k.b.paint(col, { gloss: glass ? 0.75 : 0.18 });
      k.b.tube([[x, g - h * 0.06, z], [x + lx * h * 0.42, g + h * 0.5, z + lz * h * 0.42], [x + lx * h, g + h, z + lz * h]], [w, w * 0.72, 0], { sides: k.q ? 5 : 3, cap: false, twist: r.range(-0.6, 0.6), color: (u, v) => mix(col, glass ? k.pal.accent : k.pal.dark, glass ? v * 0.22 : 0.3 * (1 - v)) });
      if (h > S * 0.2) k.solids.push({ x: x + lx, z: z + lz, r: w * 1.1, y0: -30, y1: g + h * 0.6 });
      if (tip && h > S * 0.3) { const p = [x + lx * h, g + h, z + lz * h]; if (k.q) { k.b.push().translate(...p).paint(k.pal.accent, { glow: 1.4 }).ball(w * 0.36, { detail: 0 }).pop(); } k.light(p, k.pal.accent, w * 2.2, 0.4); }
    }
    k.on('stones'); k.rubble(0, 0, R * 0.3, R * 1.1, 10, S * 0.03); k.seats.push({ p: [0, k.G(0, 0) + 0.05, hollow ? 0 : R * 0.6], yaw: 0, what: 'among the needles' }); k.at.push({ t: 'foot', p: [R * 0.5, k.G(R * 0.5, 0), 0], s: S * 0.09 });
  },
  seed(k, S) {
    let r = k.on('seed'); const L = S, w = S * r.range(0.27, 0.36), tilt = r.range(0.5, 1.25), yaw = r.range(-0.5, 0.5), rows = 12, per = HARMONIC[k.tone] > 8 ? HARMONIC[k.tone] : HARMONIC[k.tone] * 2 + 5, wound = r.next() * TAU, sink = r.range(0.12, 0.26), metal = mix(k.pal.metal, TINT[k.tone], 0.12), g = k.G(0, 0), b = k.b;
    const prof = (t) => w * Math.sin(Math.PI * clamp(t, 0, 1) ** 0.82) ** 0.72 * (1 - 0.15 * t); b.push().translate(0, g + L * (0.5 * Math.cos(tilt) + 0.24 * Math.sin(tilt) - sink), 0).rotateY(yaw).rotateX(tilt).translate(0, -L / 2, 0);
    b.paint(k.pal.hole, { gloss: 0.3 }).lathe(Array.from({ length: k.q ? 11 : 7 }, (_, i, a) => { const t = i / ((k.q ? 11 : 7) - 1); return [prof(t) * (k.q ? 0.9 : 1), t * L]; }), { sides: k.q ? 16 : 9, color: k.q ? (u, v) => mix(k.pal.hole, metal, 0.2) : metal });
    if (k.q) {
      for (let i = 0; i < rows; i++) for (let j = 0; j < per; j++) {
        r = k.on('plate', i * 40 + j); const t0 = 0.03 + i / rows * 0.9, a = (j + (i % 2) * 0.5) / per * TAU, near = Math.cos(a - wound) * smooth(0.15, 0.35, t0) * smooth(0.98, 0.7, t0); if (near > 0.8 || r.chance(0.05)) continue;
        const da = TAU / per * 0.49, dt = 1.55 / rows, lift = (0.05 + 0.13 * smooth(0.2, 0.8, near) + r.next() * 0.02) * w, P = (tt, aa, up) => { const q = prof(tt) + up; return [Math.sin(aa) * q, tt * L, Math.cos(aa) * q]; }, col = k.tint(r.chance(0.13) ? k.pal.rust : metal, 0.035), th = w * 0.045;
        const A = P(t0, a - da * 0.8, 0), B = P(t0, a + da * 0.8, 0), C = P(t0 + dt * 0.62, a + da, lift * 0.62), D = P(t0 + dt * 0.62, a - da, lift * 0.62), T = P(t0 + dt, a, lift), M = P(t0 + dt * 0.55, a, lift * 0.62 + w * 0.035); b.paint(col, { gloss: 0.42 });
        b.tri(A, B, M).tri(B, C, M).tri(C, T, M).tri(T, D, M).tri(D, A, M); const inn = (p, q = th) => { const l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 - q / l), p[1], p[2] * (1 - q / l)]; }, C2 = inn(C), D2 = inn(D), T2 = inn(T); b.paint(dim(col, 0.6), { ao: 0.5 }).quad(C, C2, T2, T).quad(T, T2, D2, D).quad(B, inn(B), C2, C).quad(D, D2, inn(A), A);
      }
      // inside the wound: ribs, and something that has not quite gone out
      for (let i = 0; i < 6; i++) { const t = 0.24 + i * 0.1, q = prof(t) * 0.93; b.paint(k.pal.rust, { gloss: 0.4 }).tube(Array.from({ length: 7 }, (_, j) => { const a = wound - 0.75 + j * 0.25; return [Math.sin(a) * q, t * L, Math.cos(a) * q]; }), w * 0.028, { sides: 4 }); }
      b.paint(k.pal.accent, { glow: 0.85 }).tube(Array.from({ length: 8 }, (_, j) => { const t = 0.28 + j * 0.06, q = prof(t) * 0.915, a = wound + 0.12 * Math.sin(j * 1.7); return [Math.sin(a) * q, t * L, Math.cos(a) * q]; }), w * 0.018, { sides: 4 });
      for (const t of [0.06, 0.93]) b.paint(k.pal.rust, { gloss: 0.4 }).lathe([[prof(t) * 1.06, t * L - w * 0.06], [prof(t) * 1.16, t * L - w * 0.03], [prof(t) * 1.16, t * L + w * 0.03], [prof(t) * 1.04, t * L + w * 0.07]], { sides: 18 });
      b.paint(metal, { gloss: 0.4 }).tube([[0, L * 0.97, 0], [0, L * 1.1, 0], [w * 0.05, L * 1.22, 0]], [w * 0.1, w * 0.05, w * 0.015], { sides: 6 });
    }
    if (!k.q) b.paint(metal).tube([[0, L * 0.9, 0], [0, L * 1.2, 0]], [w * 0.16, 0], { sides: 3, cap: false });
    b.pop(); const M = new THREE.Matrix4().makeTranslation(0, g + L * (0.5 * Math.cos(tilt) + 0.24 * Math.sin(tilt) - sink), 0).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -L / 2, 0)), v = new THREE.Vector3(Math.sin(wound) * w * 1.05, L * 0.48, Math.cos(wound) * w * 1.05).applyMatrix4(M); k.light([v.x, Math.max(v.y, k.G(v.x, v.z) + 1), v.z], k.pal.accent, w * 0.9, 0.3);
    for (let i = 0; i < 3; i++) { r = k.on('leg', i); const a = i * 2.1 + r.next(), d = L * r.range(0.42, 0.6), x = Math.sin(a) * d, z = Math.cos(a) * d, g2 = k.G(x, z); k.limb(bezier([x * 0.3, g + L * 0.1, z * 0.3], [x * 0.7, g + L * r.range(0.24, 0.4), z * 0.7], [x, g2 + L * 0.2, z], [x * 1.08, g2 - 2, z * 1.08], k.q ? 8 : 4), [w * 0.09, w * 0.08, w * 0.07, w * 0.06, w * 0.05, w * 0.05, w * 0.045, w * 0.04, w * 0.03], { sides: k.q ? 6 : 3, rough: 0.04, color: k.pal.rust, mat: { gloss: 0.4 } }); }
    v.set(0, L * 0.5, 0).applyMatrix4(M); k.solids.push({ x: v.x, z: v.z, r: w * 1.05, y0: -20, y1: g + L * 0.5 }); k.on('stones'); k.rubble(0, 0, w * 1.2, L * 0.8, 10, S * 0.03, { color: k.pal.rust }); k.at.push({ t: 'foot', p: [w * 1.3, k.G(w * 1.3, 0), 0], s: w * 0.5 });
  },
  hanging(k, S) {
    let r = k.on('hang'); const g = k.G(0, 0), R = S * r.range(0.42, 0.62), up = S * r.range(0.62, 1.1) + R * 0.8, n = r.int(5, 9), moss = k.world.life > 0.3 && k.world.kind === 'land', phase = r.next() * 0.9, b = k.b;
    const drop = (x, y, z, q, i, tall = 1.5) => { k.on('drop', i); const s = k.r.next() * 90, c = k.tint(k.pal.stone), ph = (phase + i * 0.13) % 0.95; b.push().translate(x, y, z).rotateY(k.r.next() * TAU).paint(c, { sway: 0.9 + ph * 0.1 }); b.ball(q, { detail: k.q ? (i ? 2 : 3) : i ? 0 : 1, warp: (p) => { const e = p[1] > 0 ? 0.34 : 1; let w = 1 + 0.36 * k.n(p[0] * 1.6 + s, p[1] * 1.6, p[2] * 1.6) + 0.14 * k.n(p[0] * 4 + s, p[1] * 4, p[2] * 4); const taper = p[1] < 0 ? 1 - 0.5 * smooth(0, 1, -p[1]) : 1; return [p[0] * q * w * taper, (p[1] > 0.18 ? 0.18 * 0.34 + (p[1] - 0.18) * 0.12 : p[1] * (p[1] < 0 ? tall * w : 0.34)) * q, p[2] * q * w * taper]; }, color: (u, v, p) => (p[1] > q * 0.02 && moss ? mix(c, k.pal.leaf, 0.75) : mix(c, k.pal.dark, clamp(-p[1] / q * 0.5, 0, 0.5))) }); b.pop(); return ph; };
    const ph = drop(0, g + up, 0, R, 0, r.range(1.2, 1.9)); for (let i = 1; i <= n; i++) { r = k.on('sat', i); const a = i * 2.399963 + phase * 6, d = R * (1.15 + 0.2 * i * r.range(0.8, 1.2)), y = g + up * (0.45 + 0.75 * i / n) + r.gauss() * R * 0.2; drop(Math.sin(a) * d, y, Math.cos(a) * d, R * r.range(0.09, 0.26), i, r.range(1, 1.8)); }
    // what hangs from it, moving with it
    if (k.q) for (let i = 0; i < 9; i++) { r = k.on('hair', i); const a = r.next() * TAU, d = R * r.range(0.2, 0.75), h = R * r.range(0.5, 1.5), x = Math.sin(a) * d, z = Math.cos(a) * d, y = g + up - R * (0.9 - d / R * 0.8); b.paint(moss ? k.pal.bark : k.pal.dark, { sway: 0.9 + ph * 0.1 }).tube([[x, y, z], [x * 1.05, y - h * 0.5, z * 1.05], [x * 1.02, y - h, z * 1.02]], [R * 0.012 + 0.05, R * 0.009 + 0.04, 0.02], { sides: 3, cap: false }); }
    if (k.q && moss) for (let i = 0; i < 7; i++) { r = k.on('tuft', i); const a = i * 2.4, d = R * r.range(0.1, 0.72); b.push().translate(Math.sin(a) * d, g + up + R * 0.12, Math.cos(a) * d).paint(k.tint(k.pal.leaf2, 0.06), { sway: 0.9 + ph * 0.1 }).ball(R * r.range(0.06, 0.16), { detail: 1, warp: (p) => 1 + 0.5 * k.n(p[0] * 3 + i, p[1] * 3, p[2] * 3) }).pop(); }
    // the place it came out of, and its shadow, which never leaves
    const rings = [[R * 1.5, 0.1], [R * 1.12, 0.35], [R * 0.95, 0.2], [R * 0.6, -R * 0.1], [0, -R * 0.14]]; b.paint(k.pal.dark); b.grid(rings.map(([d, y], j) => Array.from({ length: k.q ? 20 : 8 }, (_, i) => { const a = i / (k.q ? 20 : 8) * TAU, q = d * (1 + 0.16 * k.n(Math.sin(a) * 2, j * 0.3, Math.cos(a) * 2)); return [Math.sin(a) * q, k.G(Math.sin(a) * q, Math.cos(a) * q) + y + (j === 0 ? -0.5 : 0), Math.cos(a) * q]; })), { wrap: true, color: (u, v) => mix(k.pal.rock, INK.shadow, smooth(0, 0.6, v) * 0.85), mat: (u, v) => ({ ao: 1 - 0.6 * v }) });
    for (let i = 0; i < 9; i++) { r = k.on('lip', i); const a = i / 9 * TAU + r.gauss() * 0.2, d = R * r.range(1.02, 1.2), h = R * r.range(0.1, 0.34); k.slab(Math.sin(a) * d, Math.cos(a) * d, R * 0.3, h, R * 0.18, { yaw: a, lean: -0.3, leanAt: -a, rows: 2 }); } k.light([0, g + 0.6, 0], k.pal.accent, R * 0.7, 0.16);
    k.at.push({ t: 'foot', p: [R * 1.4, k.G(R * 1.4, 0), 0], s: R * 0.3 }); k.seats.push({ p: [0, k.G(0, -R * 1.7) + 0.4, -R * 1.7], yaw: 0, what: 'in front of the hanging stone' }); k.rock(0, k.G(0, -R * 1.7), -R * 1.7, 0.55, { sy: 0.7, sx: 1.6, detail: 1 });
  },
  stairs(k, S) {
    let r = k.on('st'); const down = k.site.wet, W = S * r.range(0.18, 0.3) + 2, c = k.pal.stone;
    if (down) {                                                 // from a small landing on the hill down under the water, toward +z
      const top = Math.min(S * 0.3, 11), low = -Math.min(S * 0.4, 14), run = (top - low) * 2.3, y0 = k.G(0, 0); k.on('flight'); k.stairs(0, 0, Math.PI, W * 1.5, run, y0 + low, y0 + top, Math.round((top - low) / 0.32), { under: 60, broken: 0.04 }); k.slab(0, -run / 2 - W * 0.5, W * 2, top, W, { y: y0, sink: 24, slant: 0, taper: 1, rows: 3, wear: 0.012 });
      for (const s of [-1, 1]) for (let i = 0; i < 7; i += k.q ? 1 : 2) { r = k.on('post', i * 2 + s); const z = lerp(-run * 0.48, run * 0.42, i / 6), y = lerp(top, low, i / 6 * 0.9 + 0.02), h = S * 0.12 * r.range(0.8, 1.1) + 2, x = s * W * 0.92; if (r.chance(0.14)) continue; k.slab(x, z, 1.2, h, 1.2, { y: y0 + y, sink: 22, rows: 3, wear: 0.03, lean: r.gauss() * 0.05 }); k.b.paint(k.pal.warm, { glow: i % 2 ? 0 : 1.1 }); if (!(i % 2)) { k.b.push().translate(x, y0 + y + h + 0.25, z).ball(0.28, { detail: 1 }).pop(); k.light([x, y0 + y + h + 0.3, z], k.pal.warm, 1.6, 0.6); } }
      k.seats.push({ p: [0, y0 + top * 0.45, 0 - run * 0.14], yaw: 0, what: 'the steps' }); k.at.push({ t: 'crown', p: [0, y0 + top, -run / 2 - W * 0.5], s: W * 0.5 }); return;
    }
    const run = S * r.range(1.1, 1.5), g0 = k.G(0, -run / 2), top = k.G(0, 0) + S, n = Math.round(S / 0.42); k.on('flight'); k.stairs(0, 0, 0, W, run, g0 - 0.6, top, n, { under: 1.6, broken: 0.05 });
    for (let i = 1; i < 4; i++) { k.on('leg', i); const t = i / 3.6, z = lerp(-run / 2, run / 2, t), y = lerp(g0, top, t); k.slab(0, z, W * 0.72, y - k.G(0, z) - 1, S * 0.07, { rows: k.q ? 6 : 1, wear: 0.03, slant: 0, taper: 0.86, solid: true }); }
    r = k.on('end'); k.block(0, top - 1.4, run / 2 + W * 0.4, W * 1.12, 1.4, W * 0.8, { color: c, vary: 0 }); k.solids.push({ x: 0, z: run / 2 + W * 0.4, w: W * 1.12, d: W * 0.8, yaw: 0, y0: top - 1.4, y1: top }); if (r.chance(0.5)) { k.slab(-W * 0.4, run / 2 + W * 0.6, W * 0.12, W * 0.9, W * 0.14, { y: top, sink: 0.3, rows: 3, wear: 0.02 }); k.slab(W * 0.4, run / 2 + W * 0.6, W * 0.12, W * 0.9, W * 0.14, { y: top, sink: 0.3, rows: 3, wear: 0.02 }); k.block(0, top + W * 0.86, run / 2 + W * 0.6, W * 1.05, W * 0.13, W * 0.18); }
    k.seats.push({ p: [0, top, run / 2 + W * 0.7], yaw: 0, what: 'the last step' }); k.at.push({ t: 'crown', p: [0, top, run / 2 + W * 0.35], s: W * 0.3 }, { t: 'foot', p: [W, k.G(W, -run / 2), -run / 2], s: W * 0.5 }, { t: 'under', p: [W * 0.4, top - 1.5, run / 2], s: W * 0.4 }); k.on('stones'); k.rubble(0, run * 0.4, W * 0.6, W * 2.5, 12, 1.4);
  },
  door(k, S) {
    let r = k.on('door'); const W = S * r.range(0.42, 0.56), D = S * 0.09 + 0.3, t = S * 0.085, g = k.G(0, 0), c = k.pal.stone, open = r.range(0.22, 0.5), light = r.chance(0.7) ? k.pal.warm : mix(k.pal.accent, k.pal.warm, 0.4), b = k.b;
    for (let i = 3; i >= 0; i--) { const q = W * (1.5 + i * 0.5); k.slab(0, 0, q, S * 0.035 * (4 - i), q * 0.62, { y: g, sink: S * 0.3, taper: 0.97, rows: 1, slant: 0, wear: 0.02 }); } const y = g + S * 0.14;
    for (const s of [-1, 1]) { k.on('jamb', s + 1); k.slab(s * (W / 2 + t / 2), 0, t, S * 0.8, D, { y, sink: 0.4, taper: 1, slant: 0, rows: 5, wear: 0.02 }); } k.on('lintel'); k.block(0, y + S * 0.79, 0, W + t * 3.2, t * 1.2, D * 1.25, { bevel: t * 0.18, color: c }); k.block(0, y + S * 0.79 + t * 1.2, 0, W + t * 2.2, t * 0.5, D * 1.05, { bevel: t * 0.1, color: c });
    // the light behind it, seen past the edge of the leaf
    b.push().translate(0, y, -D * 0.24).paint(shift(k.pal.wood, { l: -0.1 })).box(W * 0.995, S * 0.788, D * 0.08).pop(); b.push().translate(0, y, -D * 0.16).paint(light, { glow: 0.7 }).box(W * 0.98, S * 0.78, D * 0.04, { color: (u, v) => dim(light, 1 - 0.6 * v) }).pop(); b.push().translate(-W / 2, y + 0.05, D * 0.34).rotateY(-open).translate(W * 0.49, 0, 0).paint(k.tint(k.pal.wood), { gloss: 0.12 }); b.box(W * 0.98, S * 0.775, D * 0.2); if (k.q) { b.paint(shift(k.pal.wood, { l: -0.07 })); for (const f of [-1, 1]) for (const [px, py, pw, ph] of [[-0.23, 0.08, 0.34, 0.3], [0.23, 0.08, 0.34, 0.3], [-0.23, 0.42, 0.34, 0.5], [0.23, 0.42, 0.34, 0.5]]) b.push().translate(px * W, py * S * 0.775, f * D * 0.105).box(pw * W, ph * S * 0.775, D * 0.03).pop(); b.push().translate(W * 0.4, S * 0.33, D * 0.18).paint(INK.gold, { gloss: 0.8 }).ball(t * 0.2, { detail: 1 }).pop(); } b.pop();
    k.light([W * 0.43, y + S * 0.38, D * 0.6], light, S * 0.4, 0.55); for (let i = 0; i < (k.q ? 11 : 4); i++) { r = k.on('path', i); const z = W * 0.95 + i * 1.7, x = Math.sin(i * 0.5) * 0.9 + r.gauss() * 0.3; k.rock(x, k.G(x, z) - 0.05, z, r.range(0.45, 0.7), { sy: 0.2, detail: 1 }); }
    k.solids.push({ x: 0, z: 0, w: W, d: D, yaw: 0, y0: y, y1: y + S * 0.8 }); k.at.push({ t: 'foot', p: [W * 1.3, k.G(W * 1.3, 0), 0], s: S * 0.1 }, { t: 'ledge', p: [W * 0.3, y + S * 0.79 + t * 1.7, 0], s: t }); k.seats.push({ p: [W * 0.3, y - S * 0.035, W * 0.45], yaw: 0, what: 'the doorstep' });
  },
  kilns(k, S) {
    let r = k.on('kilns'); const n = r.int(4, 7), P = []; for (let i = 0; i < 40 && P.length < n; i++) { const h = P.length ? S * r.range(0.4, 0.8) : S, q = h * 0.62, a = r.next() * TAU, d = P.length ? S * r.range(0.8, 2.1) : 0, x = Math.sin(a) * d, z = Math.cos(a) * d; if (P.every((p) => Math.hypot(p[0] - x, p[1] - z) > (p[3] + q) * 0.93)) P.push([x, z, h, q]); }
    P.forEach(([x, z, h, q], i) => {
      r = k.on('dome', i); const g = k.low(x, z, q * 0.9), m = k.q ? 7 : 4, dead = r.chance(0.25), prof = [], yaw = Math.atan2(-x, S * 1.9 - z) + r.gauss() * 0.25, c = k.tint(mix(k.pal.stone, k.pal.sand, 0.3), 0.04); for (let j = 0; j <= m; j++) { const t = j / m, rr = q * Math.sqrt(Math.max(0, 1 - t ** 2.1)) * (1 - 0.1 * t); prof.push([Math.max(rr, q * 0.17), g + (j ? t * h : -h * 0.2)]); if (k.q && j && j < m) prof.push([Math.max(rr, q * 0.17) * 1.045, g + t * h + h * 0.012]); } prof.push([q * 0.13, g + h * (k.q ? 0.98 : 1)], [0, g + h * 0.9]);
      k.b.push().translate(x, 0, z).rotateY(yaw).paint(c).lathe(prof, { sides: k.q ? 14 : 7, warp: (a, rr, y) => [rr * (1 + 0.05 * k.n(Math.sin(a) * 2 + i, y * 0.2, Math.cos(a) * 2)), dead && y > g + h * 0.55 ? y - h * 0.3 * Math.max(0, Math.cos(a - 1)) : y], color: (u, v, p) => mix(c, INK.shadow, 0.55 * smooth(0.55, 1, v) + 0.15 * (0.5 + 0.5 * k.n(p[0], p[1] * 0.6, p[2]))) });
      // the mouth, a hood over it, coals
      const mw = q * 0.36, mh = h * 0.3; if (!k.q) { k.b.pop(); return; } k.b.paint(c).box(mw * 1.7, mh * 1.3, q * 0.4, { y: g - 0.4 }); const f = q * 1.02; k.b.push().translate(0, 0, q * 0.86); k.b.paint(c); for (const s of [-1, 1]) k.b.push().translate(s * mw * 0.72, 0, 0).box(mw * 0.4, mh * 1.05, q * 0.34, { y: g - 0.6 }).pop(); k.b.box(mw * 2, mh * 0.26, q * 0.4, { y: g + mh * 1.0 - 0.4 }); k.b.paint(k.pal.hole, { ao: 0.2 }).box(mw * 1.05, mh * 1.02, q * 0.1, { y: g - 0.5 }); if (!dead) k.b.paint(mix(INK.warm, k.pal.accent, 0.35), { glow: 1.0 }).box(mw * 0.86, mh * 0.34, q * 0.16, { y: g - 0.2 }); k.b.pop(); k.b.pop();
      const fx = x + Math.sin(yaw) * f, fz = z + Math.cos(yaw) * f; if (!dead) k.light([fx, g + mh * 0.4, fz], k.pal.warm, mh * 1.7, 0.8); k.solids.push({ x, z, r: q * 0.98, y0: -20, y1: g + h * 0.8 }); if (i < 3) k.at.push({ t: 'foot', p: [x + q * 1.2, k.G(x + q * 1.2, z), z], s: q * 0.3 });
    });
    r = k.on('stack'); const H = S * r.range(1.7, 2.6), x = S * 0.4, z = -S * 1.15, w = S * 0.15, g = k.low(x, z, w); k.b.push().translate(x, g, z).rotateZ(r.range(-0.06, 0.06)).paint(k.pal.stone).lathe([[w * 1.5, -3], [w * 1.25, H * 0.1], [w, H * 0.5], [w * 0.8, H * 0.93], [w * 0.98, H * 0.95], [w * 0.95, H], [w * 0.6, H], [w * 0.6, H * 0.85]], { sides: k.q ? 12 : 6, warp: (a, rr, y) => [rr * (1 + 0.05 * k.n(Math.sin(a) * 3, y * 0.15, Math.cos(a) * 3)), y > H * 0.94 ? y + k.n(Math.sin(a) * 3, 4, Math.cos(a) * 3) * w : y], color: (u, v) => mix(k.pal.stone, INK.shadow, 0.5 * smooth(0.5, 1, v)) }).pop(); k.solids.push({ x, z, r: w * 1.3, y0: -10, y1: g + H });
    k.on('stones'); k.rubble(0, 0, S * 0.6, S * 2, 14, S * 0.05); k.seats.push({ p: [S * 0.1, k.G(S * 0.1, S * 1.05) + 0.42, S * 1.05], yaw: Math.PI, what: 'before the kiln' }); k.rock(S * 0.1, k.G(S * 0.1, S * 1.05) + 0.05, S * 1.05, 0.5, { sx: 1.5, sy: 0.7, detail: 1 });
  },
  harp(k, S) {
    const r0 = k.on('harp'), pair = r0.chance(0.5); const one = (sc, z, yaw, id) => {
      const r = k.on('h', id), H = S * sc, w = H * r.range(0.6, 0.85), th = H * 0.032, g = k.G(0, z), b = k.b; b.push().translate(0, g, z).rotateY(yaw).rotateX(r.range(-0.07, 0.07)); const m = k.q ? 18 : 8;
      const neck = bezier([-w * 0.5, H * 0.96, 0], [-w * 0.1, H * 1.16, 0], [w * 0.1, H * 0.52, 0], [w * 0.62, H * 0.7, 0], m), post = bezier([-w * 0.32, -H * 0.1, 0], [-w * 0.58, H * 0.3, 0], [-w * 0.62, H * 0.66, 0], [-w * 0.5, H * 0.97, 0], m), body = bezier([-w * 0.34, -H * 0.03, 0], [w * 0.02, H * 0.05, 0], [w * 0.36, H * 0.3, 0], [w * 0.62, H * 0.71, 0], m), o = { sides: k.q ? 7 : 4, rough: 0.05, freq: 0.5 }, c = mix(k.pal.stone, k.pal.bone, 0.35);
      k.limb(post, post.map((_, i) => th * lerp(1.7, 0.85, i / m)), { ...o, color: c }); k.limb(neck, neck.map((_, i) => th * (0.9 + 0.5 * Math.sin(i / m * Math.PI))), { ...o, color: c }); k.limb(body, body.map((_, i) => th * lerp(1.9, 0.8, i / m)), { ...o, squash: 1.7, color: c });
      const n = k.q ? HARMONIC[k.tone] * 2 + 5 : 5, at = (P, x) => { let i = 1; while (i < P.length - 1 && P[i][0] < x) i++; const a = P[i - 1], q = P[i], t = clamp((x - a[0]) / (q[0] - a[0] || 1), 0, 1); return lerp(a[1], q[1], t); }; b.paint(k.pal.dark, { gloss: 0.15, sway: WIRE });
      for (let i = 0; i < n; i++) { k.on('str', i + id * 50); if (k.r.chance(0.14)) continue; const x = lerp(-w * 0.4, w * 0.54, (i + 0.5) / n), y0 = at(body, x), y1 = at(neck, x), q = H * 0.0018 + 0.05; b.tube([[x, y0, 0], [x, y1, 0]], k.q ? q : q * 2.8, { sides: 3, cap: false }); }
      if (k.q) for (let i = 0; i < 5; i++) { const t = 0.15 + i * 0.17, p = neck[Math.round(t * m)], q = H * lerp(0.2, 0.07, i / 4); b.paint(k.tint(k.pal.cloth, 0.03), { ao: 0.9 }).blade([[p[0], p[1], 0], [p[0] - q * 0.25, p[1] + q * 0.6, q * 0.1], [p[0] - q * 0.9, p[1] + q * 1.05, q * 0.24]], [q * 0.05, q * 0.2, 0.02], [0.8, 0.5, 0.35]); }
      b.pop(); k.at.push({ t: 'tip', p: [-w * 0.5 * Math.cos(yaw), g + H * 0.98, z + w * 0.5 * Math.sin(yaw)], s: th * 2 }, { t: 'foot', p: [-w * 0.34 * Math.cos(yaw), g, z + w * 0.34 * Math.sin(yaw)], s: th * 4 }); k.solids.push({ x: -w * 0.36 * Math.cos(yaw), z: z + w * 0.36 * Math.sin(yaw), r: th * 2.4, y0: -10, y1: g + H * 0.6 });
    }; one(1, 0, r0.range(-0.4, 0.4), 0); if (pair) one(0.55, -S * 0.5, r0.range(-1, 1), 1);
    k.on('stones'); k.rubble(0, 0, S * 0.1, S * 0.6, 12, S * 0.025); k.seats.push({ p: [S * 0.05, k.G(0, S * 0.2) + 0.42, S * 0.2], yaw: Math.PI, what: 'below the strings' }); k.rock(S * 0.05, k.G(0, S * 0.2) + 0.05, S * 0.2, 0.5, { sx: 1.5, sy: 0.7, detail: 1 });
  },
  prism(k, S) {
    let r = k.on('prism'); const n = 17, b = k.b, g = k.G(0, 0), c0 = mix(k.pal.stone, k.pal.accent, 0.12), c1 = mix(k.pal.pale, shift(k.pal.accent, { c: 0.7 }), 0.24), face = r.chance(0.5) ? 6 : 4, lens = r.chance(0.6), lean = r.range(0.2, 0.55);
    for (let i = 0; i < n; i++) {
      r = k.on('p', i); const a = i * 2.399963, t = Math.sqrt((i + 0.2) / n), h = S * (1.02 - 0.78 * t) * r.range(0.75, 1.1), w = S * r.range(0.05, 0.085) * (1 - 0.35 * t), x = Math.sin(a) * t * S * 0.3, z = Math.cos(a) * t * S * 0.3; if (!k.q && i > 8) continue;
      b.push().translate(x, k.G(x, z) - h * 0.1, z).rotateY(a).rotateX(t * lean + r.gauss() * 0.06).rotateY(r.next() * 6); const ring = (y, q, sl = 0) => Array.from({ length: face }, (_, j) => { const e = j / face * TAU; return [Math.sin(e) * w * q, y + Math.sin(e) * w * sl, Math.cos(e) * w * q * (face === 6 ? 0.8 : 1)]; }), H = h * 1.1, sl = r.range(0.3, 1.5), rows = [ring(0, 0.9), ring(H * 0.5, 1), ring(H * 0.9, 0.96, sl * 0.3), ring(H, 0.55, sl)], col = k.tint(c0, 0.04);
      b.paint(col, { gloss: 0.92 }).grid(rows, { wrap: true, color: (u, v) => mix(col, c1, v * 0.75), mat: (u, v) => ({ gloss: 0.92, glow: 0.10 * v * v }) }); b._fan(rows[3], [0, H + w * sl * 0.1, 0], true, 1, { color: c1, mat: { gloss: 1 } }); b.pop(); if (i < 6) k.solids.push({ x, z, r: w * 1.3, y0: -9, y1: g + h * 0.5 });
    }
    if (lens) {
      r = k.on('lens'); const R = S * r.range(0.24, 0.34), x = S * 0.62 * r.sign(), y = g + S * 0.5, q = k.q ? 28 : 10; for (const s of [-1, 1]) { k.on('arm', s + 1); k.limb(bezier([x + s * R * 0.55, k.G(x + s * R, 0) - 3, 0], [x + s * R * 1.5, y - R * 1.4, 0], [x + s * R * 1.45, y - R * 0.3, 0], [x + s * R * 1.08, y, 0], k.q ? 9 : 4), S * 0.018, { sides: k.q ? 6 : 3, rough: 0.05 }); }
      b.push().translate(x, y, 0).rotateY(r.range(-0.6, 0.6)).rotateX(Math.PI / 2 + r.range(-0.4, 0.4)); b.paint(k.pal.metal, { gloss: 0.5 }).lathe([[R * 0.98, -R * 0.07], [R * 1.1, -R * 0.05], [R * 1.1, R * 0.05], [R * 0.98, R * 0.07], [R * 0.98, -R * 0.07]], { sides: q }); b.paint(c1, { gloss: 1, glow: 0.12 }).lathe([[0, -R * 0.17], [R * 0.5, -R * 0.135], [R * 0.82, -R * 0.065], [R, 0], [R * 0.82, R * 0.065], [R * 0.5, R * 0.135], [0, R * 0.17]], { sides: q }); b.pop(); k.light([x, y, 0], k.pal.accent, R * 1.1, 0.14); k.solids.push({ x: x - R * 0.7, z: 0, r: S * 0.03, y0: -9, y1: y }, { x: x + R * 0.7, z: 0, r: S * 0.03, y0: -9, y1: y });
    }
    k.on('stones'); k.rubble(0, 0, S * 0.25, S * 0.8, 14, S * 0.035, { color: c0, mat: { gloss: 0.7 } }); k.light([0, g + S * 0.2, 0], k.pal.accent, S * 0.36, 0.2); k.at.push({ t: 'foot', p: [S * 0.35, k.G(S * 0.35, 0), 0], s: S * 0.08 });
  },
  roots(k, S) {
    let r = k.on('roots'); const n = HARMONIC[k.tone] > 8 ? HARMONIC[k.tone] : 11, y = S * r.range(0.42, 0.6), R0 = S * r.range(0.1, 0.15), g = k.G(0, 0), c = mix(k.pal.bark, k.pal.stone, 0.25), hold = r.chance(0.6), o = { color: c, rough: 0.2, freq: 0.8, shade: (q, u, v, p) => mix(q, k.pal.leaf, 0.35 * smooth(0.2, 0.8, k.n(p[0] * 0.12, p[1] * 0.12, p[2] * 0.12) + 0.4)) };
    for (let i = 0; i < n; i++) {
      r = k.on('root', i); const a = (i + r.range(-0.3, 0.3)) / n * TAU, d = S * r.range(0.42, 0.95), x = Math.sin(a) * d, z = Math.cos(a) * d, gg = k.G(x, z), m = k.q ? 11 : 5, kink = r.range(-0.5, 0.5), P = bezier([Math.sin(a) * R0 * 0.5, g + y * 1.02, Math.cos(a) * R0 * 0.5], [Math.sin(a) * d * 0.34, g + y * r.range(0.95, 1.2), Math.cos(a) * d * 0.34], [Math.sin(a + kink) * d * 0.62, g + y * r.range(0.3, 0.62), Math.cos(a + kink) * d * 0.62], [x, gg - S * 0.05, z], m);
      if (!k.q && i % 2) continue; k.limb(P, P.map((_, j) => S * lerp(0.06, 0.017, (j / m) ** 0.7) * r.range(0.9, 1.1)), { ...o, sides: k.q ? 7 : 4 }); k.solids.push({ x: x * 0.92, z: z * 0.92, r: S * 0.03, y0: -9, y1: gg + S * 0.1 });
      if (k.q && r.chance(0.7)) { const q = P[Math.round(m * 0.55)], e = r.range(-0.9, 0.9), dd = d * 0.4; k.limb(bezier(q, [q[0] + Math.sin(a + e) * dd * 0.4, q[1] * 0.95, q[2] + Math.cos(a + e) * dd * 0.4], [q[0] + Math.sin(a + e) * dd * 0.8, q[1] * 0.5, q[2] + Math.cos(a + e) * dd * 0.8], [q[0] + Math.sin(a + e) * dd, k.G(q[0] + Math.sin(a + e) * dd, q[2] + Math.cos(a + e) * dd) - 1, q[2] + Math.cos(a + e) * dd], 7), [0.024, 0.021, 0.018, 0.016, 0.014, 0.012, 0.01, 0.008].map((v) => v * S), { ...o, sides: 5 }); }
    }
    r = k.on('trunk'); const T = bezier([0, g + y * 0.86, 0], [S * 0.02, g + S * 0.72, 0], [S * r.range(-0.08, 0.08), g + S * 0.85, 0], [S * r.range(-0.16, 0.16), g + S, S * 0.05], k.q ? 8 : 3); k.limb(T, T.map((_, i, a) => R0 * lerp(1.05, 0.62, i / (a.length - 1))), { ...o, sides: k.q ? 11 : 6, rough: 0.26 });
    for (let i = 0; i < 5; i++) { r = k.on('bough', i); const a = i / 5 * TAU + r.next(), q = T[T.length - 1], l = S * r.range(0.25, 0.5), e = [q[0] + Math.sin(a) * l, q[1] + l * r.range(0.1, 0.5), q[2] + Math.cos(a) * l]; k.limb(bezier(q, [lerp(q[0], e[0], 0.3), q[1] + l * 0.3, lerp(q[2], e[2], 0.3)], [lerp(q[0], e[0], 0.7), e[1], lerp(q[2], e[2], 0.7)], e, k.q ? 5 : 2), [0.04, 0.032, 0.024, 0.016, 0.01, 0.006].map((v) => v * S), { ...o, sides: k.q ? 5 : 3 });
      for (let j = 0; j < (k.q ? 3 : 1); j++) { r = k.on('twig', i * 5 + j); const t = 0.45 + j * 0.27, p = [lerp(q[0], e[0], t), lerp(q[1], e[1], t) + l * 0.1, lerp(q[2], e[2], t)], a2 = a + (j - 1) * 0.9 + r.gauss() * 0.4, l2 = l * r.range(0.35, 0.6), f = [p[0] + Math.sin(a2) * l2, p[1] + l2 * r.range(0.1, 0.6), p[2] + Math.cos(a2) * l2]; if (k.q) k.limb(bezier(p, [lerp(p[0], f[0], 0.4), p[1] + l2 * 0.25, lerp(p[2], f[2], 0.4)], [lerp(p[0], f[0], 0.7), f[1], lerp(p[2], f[2], 0.7)], f, 3), [0.014, 0.01, 0.007, 0.003].map((v) => v * S), { ...o, sides: 3 });
        if (k.world.life > 0.35) for (let m = i & 1; m < (i & 1) + 1; m++) k.b.push().translate(f[0] + r.gauss() * S * 0.05, f[1] + S * 0.01, f[2] + r.gauss() * S * 0.05).scale(1, 0.24, 1).paint(k.tint(m ? k.pal.leaf2 : k.pal.leaf, 0.05), { sway: 0.05 }).ball(S * r.range(0.07, 0.13), { detail: k.q ? 1 : 0, warp: (v) => 1 + 0.9 * k.n(v[0] * 3.5 + i * 7 + j, v[1] * 3.5, v[2] * 3.5 + m) }).pop();
        if (k.q && k.world.wet > 0.35) for (let m = 0; m < 2; m++) { const u = lerp(0.3, 0.95, r.next()), x = lerp(p[0], f[0], u), z = lerp(p[2], f[2], u), y1 = lerp(p[1], f[1], u), h = S * r.range(0.06, 0.2); k.b.paint(k.tint(mix(k.pal.leaf, k.pal.bark, 0.4), 0.04)).blade([[x, y1, z], [x, y1 - h * 0.6, z], [x, y1 - h, z]], [S * 0.005, S * 0.004, 0.02], [Math.cos(m + i), 0, Math.sin(m + i)], { mat: (uu, v) => ({ sway: v * 0.4, ao: 0.8 }) }); } } }
    if (hold) { r = k.on('held'); k.slab(0, 0, S * 0.2, y * 0.92, S * 0.1, { yaw: r.range(-0.5, 0.5), lean: 0.07, notch: r.chance(0.6) ? { w: S * 0.07, h: y * 0.45, y: 0.2 } : null }); } else { k.rock(0, g + S * 0.05, 0, S * 0.12, { sy: 0.8 }); k.light([0, g + S * 0.16, 0], k.pal.accent, S * 0.18, 0.3); }
    k.seats.push({ p: [S * 0.16, k.G(S * 0.16, S * 0.22) + 0.3, S * 0.22], yaw: 0, what: 'under the roots' }); k.at.push({ t: 'under', p: [S * 0.2, g + y * 0.86, S * 0.1], s: S * 0.1 }, { t: 'foot', p: [S * 0.3, k.G(S * 0.3, 0), 0], s: S * 0.1 }, { t: 'ledge', p: [T[T.length - 1][0], g + S, 0], s: S * 0.05 }); k.on('stones'); k.rubble(0, 0, S * 0.2, S * 0.8, 10, S * 0.035);
  },
  mast(k, S) {
    let r = k.on('mast'); const n = r.int(1, 3), lattice = (H, X, Z, id, lean, at) => {
      r = k.on('m', id); const g = k.G(X, Z), b = k.b, w0 = H * 0.055, w1 = H * 0.012, legs = r.chance(0.5) ? 3 : 4, lv = k.q ? 9 : 0, c = k.tint(mix(k.pal.metal, k.pal.rust, 0.35), 0.03), th = H * 0.0042 + 0.05; b.push().translate(X, g, Z).apply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(at), 0, Math.sin(at)), lean)); const P = (t, j) => { const a = j / legs * TAU + 0.4, w = lerp(w0, w1, t ** 0.7); return [Math.sin(a) * w, t * H, Math.cos(a) * w]; }; b.paint(c, { gloss: 0.4 });
      if (k.q) { for (let j = 0; j < legs; j++) b.tube([[P(0, j)[0] * 1.1, -4, P(0, j)[2] * 1.1], P(0.15, j), P(0.4, j), P(1, j)], [th * 1.7, th * 1.5, th * 1.2, th * 0.8], { sides: 4 }); for (let i = 0; i < lv; i++) for (let j = 0; j < legs; j++) { const t0 = (i / lv) ** 0.85, t1 = ((i + 1) / lv) ** 0.85; if (r.chance(0.93)) b.tube([P(t0, j), P(t0, j + 1)], th * 0.62, { sides: 3, cap: false }); if (r.chance(0.86)) b.tube([P(t0, j + (i % 2)), P(t1, j + 1 - (i % 2))], th * 0.55, { sides: 3, cap: false }); } } else b.tube([[0, -4, 0], [0, H * 0.4, 0], [0, H, 0]], [w0 * 0.6, w0 * 0.34, w1 * 0.8], { sides: 4, cap: false });
      const coils = [r.range(0.46, 0.56), r.range(0.72, 0.8), 1]; coils.forEach((t, i) => { const q = H * [0.055, 0.042, 0.03][i], y = t * H; const m = k.q ? 5 - i : 2; for (let j = 0; j < m; j++) { const e = q * (1 - j * 0.09), yy = y + (j - m / 2) * q * 0.42; b.paint(k.tint(j % 2 ? k.pal.clay : k.pal.pale, 0.03), { gloss: 0.55 }).lathe(k.q ? [[e * 0.35, yy - q * 0.1], [e, yy - q * 0.05], [e * 1.03, yy + q * 0.06], [e * 0.4, yy + q * 0.18]] : [[e * 0.4, yy - q * 0.2], [e, yy], [e * 0.4, yy + q * 0.2]], { sides: k.q ? 14 : 6 }); } });
      b.paint(k.pal.accent, { glow: 1.6 }).push().translate(0, H * 1.045, 0).ball(H * 0.007 + 0.12, { detail: 1 }).pop(); b.paint(c, { gloss: 0.4 }).tube([[0, H, 0], [0, H * 1.04, 0]], th, { sides: 3 }); b.pop();
      const v = new THREE.Vector3(0, H * 1.045, 0).applyMatrix4(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(at), 0, Math.sin(at)), lean)); k.light([v.x + X, v.y + g, v.z + Z], k.pal.accent, H * 0.03 + 1, 0.9, { pulse: 1 }); k.solids.push({ x: X, z: Z, r: w0 * 0.9, y0: -9, y1: g + H * 0.3 });
      for (let i = 0; i < 3; i++) { const a = at + i * TAU / 3 + 0.5, d = H * 0.42, x = X + Math.sin(a) * d, z = Z + Math.cos(a) * d, gg = k.G(x, z), top = [v.x * 0.7 + X, v.y * 0.7 + g, v.z * 0.7 + Z]; if (k.q && !(i === 2 && r.chance(0.6))) b.paint(k.pal.dark, { sway: WIRE }).tube([top, [lerp(top[0], x, 0.5), lerp(top[1], gg, 0.5) - H * 0.03, lerp(top[2], z, 0.5)], [x, gg, z]], 0.05 + H * 0.0006, { sides: 3, cap: false }); if (k.q) k.block(x, gg - 0.6, z, H * 0.02 + 0.6, H * 0.016 + 1, H * 0.02 + 0.6, { yaw: a, bevel: 0.1 }); } k.at.push({ t: 'foot', p: [X, g, Z], s: w0 });
      return v;
    }; lattice(S, 0, 0, 0, r.range(0.01, 0.09), r.next() * TAU); for (let i = 1; i < n; i++) { r = k.on('pos', i); const a = r.next() * TAU, d = S * r.range(0.4, 0.7); lattice(S * r.range(0.35, 0.62), Math.sin(a) * d, Math.cos(a) * d, i, i === 2 ? 0.5 : r.range(0.02, 0.14), r.next() * TAU); }
    r = k.on('house'); const x = S * 0.09, z = S * 0.05, g = k.G(x, z), w = 3 + S * 0.02; k.block(x, g - 1, z, w, w * 0.8 + 1, w * 0.8, { bevel: 0.15, color: k.pal.metal, mat: { gloss: 0.35 } }); k.b.push().translate(x, g + w * 0.35, z + w * 0.405).paint(k.pal.accent, { glow: 0.8 }).box(w * 0.4, w * 0.06, 0.05).pop(); k.light([x, g + w * 0.38, z + w * 0.5], k.pal.accent, 1.2, 0.4); k.solids.push({ x, z, w, d: w * 0.8, yaw: 0, y0: g - 1, y1: g + w * 0.8 });
  },
  shell(k, S) {
    const r = k.on('shell'), turns = r.range(2.1, 2.9), n = k.q ? 62 : 22, side = r.sign(), b = k.b, grow = r.range(0.19, 0.25), tip = r.range(0.2, 0.7), g = k.G(0, 0), c = mix(k.pal.stone, k.pal.bone, 0.55), c2 = mix(k.pal.stone, k.pal.accent2, 0.25), rad = (a) => S * 0.52 * Math.exp(-grow * a), P = [], Q = [];
    for (let i = 0; i <= n; i++) { const a = (1 - i / n) * turns * TAU, d = rad(a); P.push([side * (S * 0.52 - d) * tip * 1.6, Math.cos(a + 2.85) * d, Math.sin(a + 2.85) * d]); Q.push(d * 0.6 * (1 + (k.q ? 0.05 * Math.abs(Math.sin(i * 1.45)) : 0))); }
    b.push().translate(0, g + S * r.range(0.56, 0.7), 0).rotateY(r.range(-0.5, 0.5)).rotateZ(side * r.range(0.05, 0.3)).paint(c, { gloss: 0.3 }); const sides = k.q ? 13 : 7, rows = P.map((p, i) => { const e = norm([0, p[1], p[2]]), q = Q[i]; return Array.from({ length: sides }, (_, j) => { const a = j / sides * TAU, x = Math.cos(a) * q * 1.12, y = Math.sin(a) * q, w = 1 + 0.03 * k.n(i * 0.4, j, 0); return [p[0] + x * w, p[1] + e[1] * y * w, p[2] + e[2] * y * w]; }); });
    b.grid(rows, { wrap: true, flip: true, color: (u, v) => mix(mix(c, c2, 0.5 + 0.5 * Math.sin(v * n * 1.45)), k.pal.dark, 0.25 * (0.5 + 0.5 * k.n(u * 6, v * 20, 0))) });
    // the mouth: a lip, then dark
    const m = rows[n], ctr = P[n], back = P[Math.max(0, n - (k.q ? 5 : 2))], into = m.map((p) => [lerp(p[0], back[0], 0.5) * 0.9 + ctr[0] * 0.1, lerp(p[1], back[1], 0.5), lerp(p[2], back[2], 0.5)]); const lip = m.map((p) => p.map((v, i) => ctr[i] + (v - ctr[i]) * 0.86)); b.paint(k.pal.bone, { gloss: 0.4 }).grid([m, lip], { wrap: true, flip: true }); b.paint(k.pal.hole, { ao: 0.25 }).grid([lip, into], { wrap: true, flip: true, color: (u, v) => mix(shift(k.pal.accent2, { l: -0.25 }), k.pal.hole, v) }); b._fan(into, back, false, 1, { color: k.pal.hole }); b.pop();
    k.solids.push({ x: 0, z: 0, r: S * 0.62, y0: -20, y1: g + S * 0.8 }); k.at.push({ t: 'foot', p: [S * 0.8, k.G(S * 0.8, 0), 0], s: S * 0.12 }, { t: 'ledge', p: [0, g + S * 0.9, 0], s: S * 0.08 }); k.light([0, g + S * 0.2, S * 0.7], k.pal.accent2, S * 0.3, 0.14); k.on('stones'); k.rubble(0, 0, S * 0.7, S * 1.3, 9, S * 0.05); k.seats.push({ p: [S * 0.2, k.G(S * 0.2, S * 0.95) + 0.4, S * 0.95], yaw: 0, what: 'by the shell' }); k.rock(S * 0.2, k.G(S * 0.2, S * 0.95), S * 0.95, 0.55, { sx: 1.4, sy: 0.75, detail: 1 });
  },
};

// the second nature of a place settles on the first: at its feet, on its ledges, under its spans, at its tips
function adorn(k) {
  const t = k.tone2, b = k.b, P = k.pal; if (k.world.kind === 'silent' || k.world.kind === 'one' || t === k.tone && !k.q) return;
  k.at.forEach((a, i) => {
    if (!a.p) return; const r = k.on('adorn', i), s = a.s, [x, y0, z] = a.p; if (a.t === 'crown') { crown(k, a, t); return; } if (!k.q) return; let y = y0; if (a.t !== 'foot') { y = k.hit(x, z, y0); if (y === null) return; }
    if (t === STILL) { if (a.t === 'foot') for (let j = 0; j < 3; j++) { const q = r.next() * TAU, d = s * r.range(0.9, 1.6); k.slab(x + Math.sin(q) * d, z + Math.cos(q) * d, s * 0.4, s * r.range(0.5, 1.3), s * 0.2, { yaw: q, lean: r.range(0.05, 0.4), leanAt: q, rows: 3 }); } else if (a.t === 'ledge') for (let j = 0, h = y; j < 4; j++) { const q = s * (0.34 - j * 0.06); k.rock(x, h + q * 0.4, z, q, { sy: 0.55, detail: 1 }); h += q * 0.85; } }
    else if (t === TIDE) { if (a.t === 'foot') for (let j = 0; j < 5; j++) { const q = r.next() * TAU, d = s * r.range(0.5, 1.4), e = s * r.range(0.1, 0.3), px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d, g = k.G(px, pz); b.push().translate(px, g - e * 0.2, pz).rotateZ(r.gauss() * 0.3).paint(k.tint(mix(P.bone, P.accent2, 0.15)), { gloss: 0.35 }).lathe([[e, 0], [e * 0.72, e * 0.62], [e * 0.4, e * 0.95], [e * 0.3, e * 0.95], [e * 0.2, e * 0.4], [0, e * 0.3]], { sides: 7, color: (u, v) => mix(b.c, P.hole, smooth(0.55, 0.9, v)) }).pop(); } }
    else if (t === EMBER) { if (a.t === 'foot' || a.t === 'ledge') for (let j = 0; j < 3; j++) { const q = r.next() * TAU, d = a.t === 'foot' ? s * r.range(0.9, 1.3) : 0.4 * j, px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d, g = a.t === 'foot' ? k.G(px, pz) : y, e = 0.35 + s * 0.02; b.push().translate(px, g, pz).paint(k.tint(mix(P.clay, P.rock, 0.4))).lathe([[e * 0.7, -0.2], [e, e * 0.5], [e * 0.8, e * 1.1], [e * 0.6, e * 1.1], [e * 0.6, e * 0.7], [0, e * 0.7]], { sides: 8 }).paint(P.warm, { glow: 1.3 }).disc(e * 0.58, { y: e * 0.74, sides: 8 }).pop(); k.light([px, g + e * 1.3, pz], P.warm, e * 3.4, 0.9); } }
    else if (t === HAZE) { if (a.t === 'under' || a.t === 'tip') for (let j = 0; j < (k.q ? 11 : 3); j++) { const px = x + r.gauss() * s * 0.9, pz = z + r.gauss() * s * 0.5, l = s * r.range(1.2, 4), w = s * r.range(0.03, 0.09) + 0.05, y = k.hit(px, pz, y0); if (y === null) continue; b.paint(k.tint(mix(P.cloth, P.dark, 0.35)), { ao: 0.85 }); b.blade([[px, y, pz], [px, y - l * 0.4, pz], [px, y - l * 0.8, pz], [px, y - l, pz]], [w, w * 0.9, w * 0.6, 0.02], [Math.cos(j), 0, Math.sin(j)], { mat: (u, v) => ({ sway: v * 0.5, ao: 0.85 }) }); } }
    else if (t === GALE) { if (a.t === 'tip' || a.t === 'ledge') for (let j = 0; j < 3; j++) { const h = s * r.range(1.6, 3.4) + 1.5, q = j * 2.1 + r.next(), px = x + Math.sin(q) * s * 0.4, pz = z + Math.cos(q) * s * 0.4, l = h * 0.6, y = k.hit(px, pz, y0); if (y === null) continue; b.paint(P.wood).tube([[px, y - 0.6, pz], [px, y + h, pz]], [0.05 + s * 0.012, 0.03 + s * 0.006], { sides: 4 }); b.paint(k.tint(P.cloth, 0.05), { ao: 1 }).blade([[px, y + h * 0.95, pz], [px + l * 0.35, y + h * 0.93, pz], [px + l * 0.7, y + h * 0.88, pz + 0.1], [px + l, y + h * 0.86, pz]], [h * 0.09, h * 0.075, h * 0.045, 0.01], [0, 1, 0], { mat: (u, v) => ({ sway: v * 0.42 }) }); } }
    else if (t === GLASS) { if (a.t === 'foot' || a.t === 'ledge') for (let j = 0; j < 8; j++) { const q = r.next() * TAU, d = (a.t === 'foot' ? s * r.range(0.6, 1.2) : s * 0.3 * r.next()), h = s * r.range(0.25, 1) * (a.t === 'foot' ? 0.8 : 0.5), px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d, g = a.t === 'foot' ? k.G(px, pz) : y, w = h * 0.13, l = 0.35; b.paint(k.tint(mix(P.pale, shift(P.accent, { c: 0.75 }), 0.22)), { gloss: 0.95, glow: 0.04 }).tube([[px, g - h * 0.1, pz], [px + Math.sin(q) * h * l * 0.7, g + h * 0.75, pz + Math.cos(q) * h * l * 0.7], [px + Math.sin(q) * h * l, g + h, pz + Math.cos(q) * h * l]], [w, w * 0.85, 0], { sides: 5, cap: false }); } }
    else if (t === LOAM) {
      if (a.t === 'under' || a.t === 'ledge') for (let j = 0; j < 7; j++) { const px = x + r.gauss() * s * 0.8, pz = z + r.gauss() * s * 0.5, l = s * r.range(0.8, 2.6), y = k.hit(px, pz, y0); if (y === null) continue; k.limb(bezier([px, y + s * 0.15, pz], [px + r.gauss() * s * 0.3, y - l * 0.3, pz], [px + r.gauss() * s * 0.4, y - l * 0.7, pz], [px + r.gauss() * s * 0.5, y - l, pz], 4), [s * 0.05, s * 0.04, s * 0.03, s * 0.02, s * 0.008], { sides: 4, color: P.bark, rough: 0.1 }); }
      if (a.t !== 'under') for (let j = 0; j < 6; j++) { const q = r.next() * TAU, d = s * r.range(0.3, 1.1) * (a.t === 'foot' ? 1 : 0.5), px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d, e = s * r.range(0.14, 0.32) * (a.t === 'foot' ? 1 : 0.7); b.push().translate(px, (a.t === 'foot' ? k.G(px, pz) : y) + e * 0.2, pz).scale(1, 0.7, 1).paint(k.tint(j % 2 ? P.leaf : P.leaf2, 0.05), { sway: 0.04 }).ball(e, { detail: j < 2 ? 1 : 0, warp: (p) => 1 + 0.5 * k.n(p[0] * 3 + j, p[1] * 3, p[2] * 3) }).pop(); } }
    else if (t === SPARK) { if (a.t !== 'under') for (let j = 0; j < 2; j++) { const q = r.next() * TAU, d = a.t === 'foot' ? s * 1.1 : 0, px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d, g = a.t === 'foot' ? k.G(px, pz) : y, h = s * r.range(0.8, 1.8) + 2; b.paint(P.metal, { gloss: 0.4 }).tube([[px, g - 0.8, pz], [px + h * 0.03, g + h, pz]], [0.06 + h * 0.008, 0.03], { sides: 4 }); for (let e = 0; e < 3; e++) b.paint(P.pale, { gloss: 0.5 }).push().translate(px + h * 0.02, g + h * (0.55 + e * 0.13), pz).lathe([[0.05, -0.05], [h * 0.04 + 0.08, 0], [0.05, 0.08]], { sides: 7 }).pop(); b.push().translate(px + h * 0.03, g + h + 0.1, pz).paint(P.accent, { glow: 1.6 }).ball(0.12 + h * 0.006, { detail: 1 }).pop(); k.light([px + h * 0.03, g + h + 0.1, pz], P.accent, 1 + h * 0.05, 0.7); } }
  });
}
function crown(k, a, t) {                                        // what was kept at the highest place
  const [x, y, z] = a.p, s = Math.max(1.4, a.s), b = k.b, r = k.on('crown'), P = k.pal; if (!k.q) { b.push().translate(x, y, z).paint(t === LOAM ? P.leaf2 : P.stone).box(s * (t === LOAM ? 1.8 : 0.7), s * 0.8, s * (t === LOAM ? 1.8 : 0.5), { y: t === LOAM ? s * 1.6 : s * 0.4 }).pop(); return; }
  if (t === EMBER) { b.push().translate(x, y, z).paint(P.stone).lathe([[s * 0.5, 0], [s * 0.36, s * 0.4], [s * 0.62, s * 0.7], [s * 0.6, s * 0.78], [s * 0.4, s * 0.62], [0, s * 0.6]], { sides: 10 }).paint(P.warm, { glow: 1.3 }).disc(s * 0.42, { y: s * 0.66, sides: 9 }).pop(); k.light([x, y + s * 0.9, z], P.warm, s * 1.6, 1); }
  else if (t === GLASS || t === SPARK) { b.push().translate(x, y + s * 1.2, z).rotateZ(0.2).paint(mix(P.pale, P.accent, 0.3), { gloss: 1, glow: 0.25 }).lathe([[0, -s], [s * 0.4, -s * 0.1], [s * 0.34, s * 0.3], [0, s * 0.9]], { sides: 6 }).pop(); k.light([x, y + s * 1.2, z], P.accent, s * 1.3, 0.5); }
  else if (t === LOAM) { k.limb(bezier([x, y - 1, z], [x, y + s, z], [x + s * 0.4, y + s * 1.6, z], [x + s * 0.3, y + s * 2.4, z], 6), [s * 0.22, s * 0.17, s * 0.13, s * 0.1, s * 0.07, s * 0.04, 0.03], { color: P.bark }); for (let i = 0; i < 6; i++) b.push().translate(x + s * 0.3 + r.gauss() * s, y + s * r.range(1.6, 2.6), z + r.gauss() * s).scale(1, 0.6, 1).paint(k.tint(P.leaf2, 0.06), { sway: 0.08 }).ball(s * r.range(0.4, 0.7), { detail: 1, warp: (p) => 1 + 0.5 * k.n(p[0] * 3 + i, p[1] * 3, p[2] * 3) }).pop(); }
  else if (t === HAZE || t === GALE) { for (const q of [-1, 1]) b.paint(P.wood).tube([[x + q * s * 0.6, y - 0.5, z], [x + q * s * 0.55, y + s * 2, z]], 0.12, { sides: 5 }); b.tube([[x - s * 0.8, y + s * 1.9, z], [x + s * 0.8, y + s * 1.9, z]], 0.1, { sides: 5 }); for (let i = 0; i < 5; i++) { const px = x + (i - 2) * s * 0.24, l = s * r.range(0.8, 1.6); b.paint(k.tint(P.cloth, 0.05)).blade([[px, y + s * 1.9, z], [px, y + s * 1.9 - l * 0.5, z], [px, y + s * 1.9 - l, z]], [s * 0.1, s * 0.1, s * 0.08], [1, 0, 0], { mat: (u, v) => ({ sway: v * 0.5 }) }); } }
  else if (t === TIDE) b.push().translate(x, y, z).paint(P.bone, { gloss: 0.3 }).lathe([[s * 0.3, 0], [s * 0.9, s * 0.5], [s, s * 0.6], [s * 0.85, s * 0.58], [s * 0.6, s * 0.42]], { sides: 14 }).paint(k.world.pal.water, { gloss: 1 }).disc(s * 0.8, { y: s * 0.52, sides: 14 }).pop();
  else k.slab(x, z, s * 0.7, s * 2.2, s * 0.3, { y, sink: 0.4 });
}

// everywhere, one stone the right height, a little way off, facing it
function sitStone(k) { k.on('sit'); const S = k.site.size, z = S * 0.6 + 7, x = k.r.gauss() * S * 0.2, g = k.G(x, z); k.rock(x, g + 0.06, z, 0.52, { sx: 1.5, sy: 0.68, detail: 1 }); k.seats.push({ p: [x, g + 0.42, z], yaw: Math.PI + Math.atan2(x, z), what: 'stone' }); }
export function buildLandmark(site, world) {
  const lods = []; let near = null;
  for (const q of [1, 0]) { const k = new Kit(site, world, q); BUILD[site.kind](k, site.size); if (!k.seats.length) sitStone(k); adorn(k); lods.push(k.done({ crease: ['seed', 'prism', 'mast'].includes(site.kind) ? 26 : 42 })); near ||= k; }
  lods[0].computeBoundingBox(); const bb = lods[0].boundingBox, radius = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z), tris = near.b.triangles;
  return { lods, radius, height: bb.max.y, solids: near.solids, glow: near.glow, seats: near.seats, tris };
}

// ---------------------------------------------------------------- keeping them on the horizon
const _d = [0, 0, 0], _p = [0, 0, 0], FARS = 4600;
export const GLOW = (night) => 0.95 - 0.55 * night;            // the eye opens at night: what glows needs less
export class Landmarks {
  constructor({ stage, terra, world, bus = null, max = 9 }) {
    this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.max = max; this.cells = landmarksOf(world); this.live = new Map(); this.void = new Set(); this.found = []; this.wait = 0; this.busy = 0; this.glows = new Glows(stage, 96); this.sight = Math.min(FARS, 700 + world.air.see * 1.1); this.glowKey = ''; this.org = [0, 0, 0]; this.root = this.glows.mesh;
  }
  // where a site stands and which way it looks
  place(site) { let s = this.spots?.get(site.id); if (s !== undefined) return s; this.spots ||= new Map(); const q = settle(site, this.terra); if (q) { const v = bestView(this.terra, q.pos); q.F = frame(q.up, v.yaw); site.wet = q.depth > -4 && site.kind === 'stairs'; } this.spots.set(site.id, q); return q; }
  update(dt, t, player, clock) {
    const p = player.pos, l = Math.hypot(p[0], p[1], p[2]); this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 0.5; _d[0] = p[0] / l; _d[1] = p[1] / l; _d[2] = p[2] / l; this.cells.near(_d, this.sight, this.found); const F = this.found; for (const s of F) { const x = s.dir[0] - _d[0], y = s.dir[1] - _d[1], z = s.dir[2] - _d[2]; s.near = x * x + y * y + z * z; } F.sort((a, b) => a.near - b.near);
      let k = 0; for (const s of F) { if (k >= this.max) break; if (this.void.has(s.id)) continue; k++; if (!this.live.has(s.id) && this.busy < 2) { this._raise(s); break; } }
      for (const [id, o] of this.live) if (o.dist > this.sight * 1.25 + 300) this._drop(id, o);
    }
    const n = clock ? clock.night : 0; this.glows.u.uNight.value = 0.12 + 0.88 * n; let key = '';
    for (const [id, o] of this.live) {
      if (!o.meshes) continue; o.dist = Math.hypot(p[0] - o.pos[0], p[1] - o.pos[1], p[2] - o.pos[2]); o.seen = Math.min(1, o.seen + dt * 0.5); const near = o.dist < Math.max(240, o.radius * 3.2 + 90); o.k = clamp(o.k + (near ? dt : -dt) * 1.4, 0, 1);
      const [a, b] = o.meshes; a.visible = o.k > 0; a.material.uniforms.uDissolve.value = Math.min(o.k, o.seen); b.visible = o.k < 1; b.material.uniforms.uDissolve.value = o.seen; a.material.uniforms.uGlow.value = b.material.uniforms.uGlow.value = GLOW(n); cast(a, a.visible && o.dist < o.radius + 120);
      if (o.dist < 60 + o.radius && !o.met) { o.met = true; this.bus?.emit('landmark-near', { site: o.site, pos: o.pos }); } key += o.glow.length ? id : '';
    }
    if (key !== this.glowKey) { this.glowKey = key; const G = this.glows.begin(p); for (const o of this.live.values()) if (o.meshes) for (const g of o.glow) G.add(g.pos, g.color, g.size, g.power); G.end(); }
  }
  async _raise(site) {
    const q = this.place(site); if (!q) { this.void.add(site.id); return; } const o = { site, pos: q.pos, F: q.F, dist: 0, seen: 0, k: 0, radius: site.size, glow: [], solids: [], seats: [], meshes: null }; this.live.set(site.id, o); this.busy++;
    try {
      const m = await build('./landmarks.js', 'buildLandmark', [{ ...site, wet: site.wet, h: patchOf(this.terra, q.pos, q.F, site.size * 1.6 + 20, 17) }, this.world]); if (this.live.get(site.id) !== o) { m.lods.forEach((g) => g.dispose()); return; }
      o.solids = m.solids; o.radius = m.radius; o.height = m.height; o.glow = m.glow.map((g) => ({ ...g, pos: toWorld(q.F, q.pos, g.p) })); o.seats = m.seats.map((s) => ({ ...s, pos: toWorld(q.F, q.pos, s.p), facing: turn(q.F, [Math.sin(s.yaw), 0, Math.cos(s.yaw)]), up: q.F.y, seat: true, id: `${site.id}/${s.what}`, site }));
      o.meshes = m.lods.map((g) => { const x = setFrame(new THREE.Mesh(g, stoneMat(this.world)), q.F); x.material.uniforms.uDissolve.value = 0; this.stage.add(x, q.pos); return x; });
    } catch (e) { console.error('landmark', site.kind, e); this.void.add(site.id); this.live.delete(site.id); } finally { this.busy--; }
  }
  _drop(id, o) { this.live.delete(id); if (o.meshes) for (const x of o.meshes) { cast(x, false); this.stage.remove(x); x.geometry.dispose(); x.material.userData.sm?.dispose(); x.material.dispose(); } }
  near(pos, r, out = []) { out.length = 0; for (const m of this.live.values()) for (const s of m.seats) if (Math.hypot(pos[0] - s.pos[0], pos[1] - s.pos[1], pos[2] - s.pos[2]) < r) out.push(s); return out; }
  // those standing within r: [{ site, pos, F, dist, radius, height, seats, solids }]
  places(pos, r) { const o = []; for (const m of this.live.values()) if (Math.hypot(pos[0] - m.pos[0], pos[1] - m.pos[1], pos[2] - m.pos[2]) < r) o.push(m); return o; }
  get seats() { const o = []; for (const m of this.live.values()) for (const s of m.seats) o.push(s); return o; }
  // height over the world's sphere of the highest thing under foot, or null
  floor(pos, step = 0.7) { return floorOn(this.live.values(), pos, step); }
  push(pos, r = 0.35) { return pushOut(this.live.values(), pos, r); }                              // moves pos out of walls; true if it touched
  dispose() { for (const [id, o] of [...this.live]) this._drop(id, o); this.glows.dispose(); }
}
export function floorOn(places, pos, step) { let best = null; for (const m of places) { const reach = (m.radius || 20) + 10; if (Math.abs(pos[0] - m.pos[0]) > reach || Math.abs(pos[1] - m.pos[1]) > reach * 2 || Math.abs(pos[2] - m.pos[2]) > reach * 2 || !m.solids.length) continue; toLocal(m.F, m.pos, pos, _p); const y = solidTop(m.solids, _p, step); if (y > -1e8) { const q = toWorld(m.F, m.pos, [_p[0], y, _p[2]]), l = Math.hypot(...q); if (best === null || l > best) best = l; } } return best; }
export function pushOut(places, pos, r) { let hit = false; for (const m of places) { const reach = (m.radius || 20) * 1.8 + 10; if (Math.abs(pos[0] - m.pos[0]) > reach || Math.abs(pos[1] - m.pos[1]) > reach || Math.abs(pos[2] - m.pos[2]) > reach || !m.solids.length) continue; toLocal(m.F, m.pos, pos, _p); if (solidPush(m.solids, _p, r)) { toWorld(m.F, m.pos, _p, _d); pos[0] = _d[0]; pos[1] = _d[1]; pos[2] = _d[2]; hit = true; } } return hit; }
