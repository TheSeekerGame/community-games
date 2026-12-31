// Old works that still run: one great thing every few kilometres, of the nature of its world, and always in motion.
// Nothing can be taken there and nothing is asked. They are seen from far off, and there is a place to sit by each.
//
// The wrecks (wrecks.js) and, on a few worlds, the great ones (greats.js) stand among them and are raised, drawn and dropped here too.
// On all of them live small things that answer a lamp (settlers.js).
//
//   worksOf(world).near(dir, meters) -> [site { id: 'W..', dir, kind, size, seed, tone, tone2, yaw, at }]      pure; an Rng of their own, so nothing older moves
//   standOf(site, terra) -> { pos, up, F } | null      where exactly: clear of landmarks, small places, caves and hard places. null: there is no room
//   buildWork(site, world) -> { lods: [near, far] (each part that moves is one bone), pivots, glow (with .bone), solids, seats, radius, height }      runs in the worker
//   const X = new Works({ stage, terra, world, bus, planet, away: (pos) => [pos], known: (id) => bool })   X.update(dt, t, player, clock)
//     away: what the player has set down near there, piece by piece (none of these is raised on top of it); known: whether one has been there before (then it stays, whatever is built beside it)
//     .near(pos, r) seats   .floor(pos, step)   .push(pos, r)   .light   .places(pos, r)   as landmarks have them    .taken(pos) -> [{ pos, radius }] where no ship should come down
//
// What each does (MOVE below), without a word:
//   plumb   Still  a weight on a line under three leaning slabs; it swings, and the stone it leans toward is lit      floats  Tide   a ball climbs between its pylons by day and sinks by night
//   organ   Ember  a cluster of pillars rises and falls, heat in the joints                                           lamp    Haze   two shafts of light go round over the fog
//   rotors  Gale   a row of upright sails turns as fast as the wind blows                                              mirrors Glass  a round of mirrors follows the sun, and folds up at night
//   bud     Loam   ribs close over a light; they open for whoever comes near                                          rings   Spark  three rings turn about a core on a pylon
import * as THREE from '../three.js';
import { Rng } from '../core/hash.js';
import { mix, shift, INK } from '../core/color.js';
import { cast, fx, U } from '../gfx/materials.js';
import { SHOW } from '../gfx/glsl.js';
import { A } from '../gfx/composite.js';
import { HARMONIC, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { clamp, lerp, smooth, damp, norm, TAU } from '../core/math.js';
import { Kit, stoneMat, frame, setFrame, toWorld, toLocal, turn, patchOf, shadeIn, Glows, build, beam } from './parts.js';
import { Cells, landmarksOf, settle, spanOf, floorOn, pushOut, GLOW } from './landmarks.js';
import { remaindersOf } from './remainders.js';
import { holdsOf } from './holds.js';
import { beginAt } from '../game/home-sun.js';
import { Terra } from '../planet/terrain.js';
import { cavesNear } from '../caves/plan.js';
import { T } from './things.js';
import { WRECKS, wrecksOf, scrapOf, free, BUILD as HULLS } from './wrecks.js';
import { GREATS, greatsOf, BUILD as VAST, MOVE as SWAY, overIt } from './greats.js';
import { settlers, Answering } from './settlers.js';

//        its nature   height in meters   where it wants to stand   meters it covers, in heights
const KIND = {
  plumb:   { t: STILL, s: [38, 78], at: 'any',  span: 0.75 }, floats:  { t: TIDE,  s: [36, 68], at: 'shore', span: 0.7 },
  organ:   { t: EMBER, s: [28, 54], at: 'flat', span: 0.9 },  lamp:    { t: HAZE,  s: [46, 88], at: 'high',  span: 0.45 },
  rotors:  { t: GALE,  s: [28, 50], at: 'high', span: 2.1 },  mirrors: { t: GLASS, s: [26, 44], at: 'flat',  span: 1.7 },
  bud:     { t: LOAM,  s: [26, 50], at: 'flat', span: 0.9 },  rings:   { t: SPARK, s: [40, 76], at: 'any',   span: 0.6 },
};
export const WORKS = Object.keys(KIND);
export const FIRST = { seed: 2907729923, dir: norm([-0.19243, 0.25886, 0.94655]), far: 700 }, reachOf = (s) => s.size * (KIND[s.kind] || WRECKS[s.kind] || GREATS[s.kind]).span + 6, wreck = (s) => s.id[0] === 'X', great = (s) => s.id[0] === 'G';
const SEEN = 9000;                                                 // meters from which a great one is seen

// ---------------------------------------------------------------- where
const memo = new WeakMap();
export function worksOf(world) {
  let c = memo.get(world); if (c) return c; const full = { land: 0.72, dark: 0.55, moon: 0.4 }[world.kind] || 0, chord = world.chord;
  c = new Cells(world, world.kind === 'moon' ? 1900 : 2100, 0x30c5, (id, dir, r) => {
    if (!r.chance(full)) return null; const kind = WORKS[r.weighted(WORKS.map((k) => (0.02 + chord[KIND[k].t]) ** 0.7))], K = KIND[kind], size = lerp(K.s[0], K.s[1], r.next() ** 1.3), rest = chord.map((v, i) => (i === K.t ? 0 : v) + 1e-6);
    return { id: `W${id}`, dir, kind, size, scale: size, seed: r.u32(), tone: K.t, tone2: r.weighted(rest), yaw: r.next() * TAU, at: K.at };
  }); c.spots = new Map(); memo.set(world, c); return c;
}
const KEEP = new Set(['well', 'tower', 'crown']), meet = [], gap = (a, b, R) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * R;
export function standOf(site, T0) {
  const C = wreck(site) ? wrecksOf(T0.world) : great(site) ? greatsOf(T0.world) : worksOf(T0.world), R = T0.R; let s = C.spots.get(site.id); if (s !== undefined) return s; s = settle(site, T0, 240); const w = T0.world, r = s && reachOf(site);
  if (s && s.depth > site.size * 0.12) s = null; if (s && w.seed === FIRST.seed && gap(s.up, w.gen ? norm(beginAt(w).dir) : FIRST.dir, R) < FIRST.far) s = null;
  if (s && T0.great) for (const p of T0.great) { const G = w.land.great; if (gap(p.d, s.up, R) < r + (KEEP.has(G.kind) ? G.wide * 1.12 : 160)) { s = null; break; } }      // nor on the way up or down a great place, nor on what lies in its middle (finds.js prizesOf)
  if (s) for (const m of landmarksOf(w).near(s.up, r + 700, meet)) { const q = settle(m, T0); if (q && gap(q.up, s.up, R) < r + spanOf(m) + 40) { s = null; break; } }
  if (s) for (const m of remaindersOf(w).near(s.up, r + 130, meet)) if (gap(m.dir, s.up, R) < r + 85) { s = null; break; }
  if (s) for (const h of holdsOf(w, T0).near(s.up, r + 110, [])) if (gap(h.up, s.up, R) < r + h.radius + 15) { s = null; break; }
  if (s && cavesNear(w, s.up, r + 24).length) s = null; if (s && wreck(site)) for (const m of worksOf(w).near(s.up, r + 400, [])) { const q = standOf(m, T0); if (q && gap(q.up, s.up, R) < r + reachOf(m) + 40) { s = null; break; } }
  if (s && great(site)) for (const m of [...worksOf(w).near(s.up, r + 400, []), ...wrecksOf(w).near(s.up, r + 400, [])]) { const q = standOf(m, T0); if (q && gap(q.up, s.up, R) < r + reachOf(m) + 40) { s = null; break; } }
  if (s) s.F = frame(s.up, site.yaw); C.spots.set(site.id, s); return s;
}
// Finding the place asks after every cave and hard place about there, which can take a tenth of a second: so it is done where the model is made, off the main thread. A world sent there is a copy: known again by its number and its land
const grounds = new Map();
export const groundOf = (world) => { const k = JSON.stringify([world.n, world.seed, world.kind, world.land]); let g = grounds.get(k); if (!g) { if (grounds.size > 3) grounds.clear(); grounds.set(k, g = new Terra(world)); } return g; };
export function raiseWork(site, world) { const T0 = groundOf(world), q = standOf(site, T0); if (!q) return null; const h = patchOf(T0, q.pos, q.F, reachOf(site) + 12, wreck(site) ? 41 : 17); return { pos: q.pos, F: q.F, ...buildWork({ ...site, h }, T0.world) }; }

// ---------------------------------------------------------------- what they are. k.bone(i, [x, y, z]) : what follows belongs to part i, which turns about that point; k.still() : to none
class Rig extends Kit {
  constructor(...a) { super(...a); this.pivots = [[0, 0, 0]]; this.b.setBone(0); this.now = 0; }
  bone(p) { this.pivots.push(p); this.now = this.pivots.length - 1; this.b.setBone(this.now); return this.now; }
  still() { this.now = 0; this.b.setBone(0); return this; }
  light(p, color, size = 1.6, power = 1, o = {}) { return super.light(p, color, size, power, { bone: this.now, ...o }); }
}
const hoopOf = (b, R, w, d, n, o = {}) => b.lathe([[R - w, -d], [R + w, -d], [R + w * 1.25, 0], [R + w, d], [R - w, d], [R - w, -d]], { sides: n, ...o });
const BUILD = {
  plumb(k, S) {
    const r = k.on('plumb'), b = k.b, top = S, legs = 3, spread = S * r.range(0.34, 0.44), c = k.pal.stone, w = S * r.range(0.075, 0.1), a0 = r.next() * TAU, g = k.G(0, 0), H = g + top;
    for (let i = 0; i < legs; i++) { k.on('leg', i); const a = a0 + i / legs * TAU, s = Math.sin(a), e = Math.cos(a), y = k.G(s * spread, e * spread), P = [0, 0.3, 0.62, 1].map((t) => [s * lerp(spread * 1.06, w * 0.42, t), lerp(y - S * 0.08, H, t), e * lerp(spread * 1.06, w * 0.42, t)]); b.paint(k.tint(c, 0.03), { gloss: 0.06 }); beam(b, P, [[w * 1.1, w * 0.42], [w, w * 0.4], [w * 0.8, w * 0.34], [w * 0.42, w * 0.26]], [s, 0, e], { color: (u, v) => mix(b.c, k.pal.dark, 0.35 * (1 - smooth(0, 0.3, v))) }); k.solids.push({ x: s * spread, z: e * spread, r: w * 1.05, y0: -20, y1: y + S * 0.4 });
      if (k.q) { b.paint(k.pal.accent, { glow: 0.55 }); const q = [0.3, 0.62].map((t) => { const l = lerp(spread * 1.06, w * 0.42, t) - w * 0.42; return [s * l, lerp(y - S * 0.08, H, t), e * l]; }); b.tube(q, w * 0.035, { sides: 4 }); } }
    b.paint(k.pal.metal, { gloss: 0.4 }).push().translate(0, H - S * 0.03, 0).lathe([[w * 0.4, -w * 0.2], [w * 0.72, 0], [w * 0.72, w * 0.5], [w * 0.3, w * 0.8], [0, w * 0.8]], { sides: k.q ? 9 : 5 }).pop();
    const L = S * r.range(0.74, 0.8), q = S * r.range(0.055, 0.07), hang = H - S * 0.03; k.bone([0, hang, 0]); b.paint(k.pal.dark, { gloss: 0.4 }).tube([[0, hang, 0], [0, hang - L + q, 0]], Math.max(0.05, S * 0.0035), { sides: 4, cap: false }); b.push().translate(0, hang - L, 0).paint(mix(k.pal.metal, k.pal.accent, 0.12), { gloss: 0.6 }).lathe([[0, -q * 2.1], [q * 0.12, -q * 1.9], [q * 0.95, -q * 0.2], [q, 0], [q, q * 0.32], [q * 0.8, q * 0.5], [q * 0.22, q * 0.9], [q * 0.2, q * 1.25], [0, q * 1.3]], { sides: k.q ? 14 : 6 }); b.paint(k.pal.accent, { glow: 1.2 }).lathe([[q * 1.005, q * 0.08], [q * 1.04, q * 0.13], [q * 1.04, q * 0.2], [q * 1.005, q * 0.25]], { sides: k.q ? 14 : 6 }).pop(); k.light([0, hang - L + q * 0.15, 0], k.pal.accent, q * 2.6, 0.5); k.solids.push({ x: 0, z: 0, r: q * 1.2, y0: hang - L - q * 2, y1: hang - L + q });
    k.still(); const n = 12, R = S * 0.27; k.light([0, k.G(0, 0) + 0.3, 0], k.pal.accent, 0.8, 0.2); for (let i = 0; i < n; i++) { k.on('hour', i); const a = i / n * TAU, x = Math.sin(a) * R, z = Math.cos(a) * R, h = S * 0.03 + 0.5; k.slab(x, z, h * 0.95, h, h * 0.6, { yaw: a, rows: 2, wear: 0.02, slant: 0.1, taper: 0.8, solid: k.q > 0 }); k.light([x * 0.94, k.G(x, z) + h * 0.7, z * 0.94], k.pal.accent, 1.1, 0.9, { hour: i, n }); }
    k.meta = { L, R }; const d = S * 0.5 + 5; T.bench(k, Math.sin(a0 + 1.05) * d, Math.cos(a0 + 1.05) * d, a0 + 1.05 + Math.PI, 1.8, null, true);
  },
  floats(k, S) {
    const r = k.on('floats'), b = k.b, n = r.int(4, 6), R = S * r.range(0.2, 0.26), c = mix(k.pal.stone, k.pal.pale, 0.3), g = k.G(0, 0), ball = R * 0.72, f = T.frame(k);
    for (let i = 0; i < n; i++) { k.on('py', i); const a = i / n * TAU, s = Math.sin(a), e = Math.cos(a), y = k.G(s * R * 1.5, e * R * 1.5), cut = i === n - 1 ? r.range(0.55, 0.8) : 1, m = k.q ? 9 : 4, P = Array.from({ length: m + 1 }, (_, j) => { const t = j / m * cut, q = R * (1.62 - 0.5 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) + 0.12 * smooth(0.6, 1, t) - 0.42 * smooth(0.82, 1, t)); return [s * q, lerp(y - S * 0.07, g + S, t), e * q]; }), W = P.map((_, j) => { const t = j / m * cut; return [S * lerp(0.036, 0.012, t), S * lerp(0.07, 0.018, t)]; }); b.paint(k.tint(c, 0.03), { gloss: 0.12 }); beam(b, P, W, [s, 0, e]); k.solids.push({ x: s * R * 1.5, z: e * R * 1.5, r: S * 0.06, y0: -20, y1: y + S * 0.5 }); }
    for (const [t, q] of [[0.3, 1.16], [0.62, 1.1], [0.9, 0.98]]) { b.push().translate(0, g + S * t, 0).paint(f, { gloss: 0.45 }); hoopOf(b, R * q, S * 0.008, S * 0.012, k.q ? 24 : 10); if (k.q) { b.paint(k.pal.accent2, { glow: 0.7 }); hoopOf(b, R * q - S * 0.01, S * 0.002, S * 0.004, 24); } b.pop(); }
    b.push().translate(0, g, 0).paint(k.tint(c), { gloss: 0.15 }).lathe([[R * 1.06, -2], [R * 1.02, S * 0.05], [R * 0.9, S * 0.06], [R * 0.82, S * 0.02], [R * 0.8, -0.5]], { sides: k.q ? 26 : 10 }).paint(mix(k.world.pal.water, INK.shadow, 0.3), { gloss: 1 }).disc(R * 0.86, { y: S * 0.025, sides: k.q ? 26 : 10 }).pop(); k.light([0, g + S * 0.05, 0], k.pal.accent2, R * 1.1, 0.35); k.solids.push({ x: 0, z: 0, r: R, y0: g - 3, y1: g + S * 0.05 });
    k.bone([0, 0, 0]); const y = g + S * 0.1 + ball; b.push().translate(0, y, 0).paint(mix(k.pal.metal, k.pal.accent2, 0.25), { gloss: 0.75 }).ball(ball, { detail: k.q ? 3 : 2 }); b.paint(f, { gloss: 0.5 }); hoopOf(b, ball * 1.0, ball * 0.03, ball * 0.07, k.q ? 24 : 10); b.paint(k.pal.accent2, { glow: 1.3 }); hoopOf(b, ball * 1.035, ball * 0.008, ball * 0.02, k.q ? 24 : 10); for (const s of [-1, 1]) b.paint(f, { gloss: 0.5 }).push().translate(0, s * ball * 0.96, 0).lathe([[0.02, s < 0 ? -ball * 0.1 : -ball * 0.06], [ball * 0.24, 0], [0.02, s > 0 ? ball * 0.1 : ball * 0.06]], { sides: k.q ? 10 : 5 }).pop(); b.pop(); k.light([0, y, 0], k.pal.accent2, ball * 1.9, 0.42); k.still(); k.meta = { low: 0, high: S * 0.9 - S * 0.1 - ball * 2 };
    const d = R * 2.1 + 5; T.bench(k, 0.5, d, Math.PI, 1.8, null, true);
  },
  organ(k, S) {
    const r = k.on('organ'), b = k.b, n = r.int(3, 4) + 4, q0 = S * r.range(0.085, 0.105), c = mix(k.pal.stone, k.pal.dark, 0.25), hot = mix(INK.warm, k.pal.accent, 0.35), g = k.G(0, 0); k.meta = { rise: S * 0.2, n };
    const at = [[0, 0, 1]]; for (let i = 1; i < n; i++) { const a = i / (n - 1) * TAU + 0.3; at.push([Math.sin(a) * q0 * 2.28, Math.cos(a) * q0 * 2.28, r.range(0.42, 0.82)]); }
    b.push().translate(0, g, 0).paint(k.tint(c), { gloss: 0.08 }).lathe([[q0 * 4.6, -3], [q0 * 4.3, S * 0.03], [q0 * 3.9, S * 0.045], [q0 * 3.8, S * 0.02], [0, S * 0.02]], { sides: k.q ? 12 : 8 }); if (k.q) b.paint(hot, { glow: 0.55 }).lathe([[q0 * 3.55, S * 0.022], [q0 * 3.4, S * 0.022]], { sides: 12 }); b.pop(); k.solids.push({ x: 0, z: 0, r: q0 * 4, y0: g - 5, y1: g + S * 0.035 });
    at.forEach(([x, z, h], i) => { k.on('col', i); const H = S * h * 0.55, sides = 6, q = q0 * k.r.range(0.94, 1.02), y = g + S * 0.02, turnBy = k.r.next() * 0.1; k.still(); b.push().translate(x, y, z).rotateY(turnBy).paint(k.tint(c, 0.035), { gloss: 0.1 }).lathe([[q * 1.04, 0], [q * 1.04, H * 0.86], [q * 1.12, H * 0.88], [q * 1.12, H], [q * 0.9, H], [q * 0.88, H * 0.6]], { sides }); b.pop(); k.light([x, y + H, z], hot, q * 2.1, 0.42, { vent: i }); k.solids.push({ x, z, r: q * 1.05, y0: g - 5, y1: y + H });
      k.bone([0, 0, 0]); b.push().translate(x, y, z).rotateY(turnBy).paint(hot, { glow: 0.95 }).lathe([[q * 0.8, H * 0.7], [q * 0.8, H * 1.06]], { sides }).paint(k.tint(mix(c, k.pal.metal, 0.3), 0.03), { gloss: 0.3 }).lathe([[q * 0.8, H * 1.05], [q * 0.94, H * 1.07], [q * 0.94, H * 1.6], [q * 0.8, H * 1.65], [q * 0.5, H * 1.65], [q * 0.42, H * 1.56], [0, H * 1.56]], { sides, color: (u, v) => (v > 0.84 ? mix(b.c, INK.shadow, 0.7) : b.c) }); if (k.q) { b.paint(hot, { glow: 0.8 }); for (let j = 0; j < 6; j += 2) b.push().rotateY((j + 0.5) / 6 * TAU).translate(0, H * 1.12, q * 0.818).box(q * 0.09, H * 0.4, q * 0.03).pop(); } b.pop(); }); k.still();
    k.on('stones'); k.rubble(0, 0, q0 * 5, S * 0.85, 9, S * 0.03); const d = q0 * 4.8 + 6; T.bench(k, 0, d, Math.PI, 1.8, null, true);
  },
  lamp(k, S) {
    const r = k.on('lamp'), b = k.b, g = k.G(0, 0), c = mix(k.pal.stone, k.pal.pale, 0.25), w = S * r.range(0.05, 0.065), m = k.q ? 10 : 5, tw = r.range(0.5, 1.3) * r.sign(), f = T.frame(k), lampY = g + S * 0.86;
    // two blades out of one foot: they part, hold the light between them and nearly meet again over it; one has lost its tip
    const prof = []; for (const e of [-1, 1]) { k.on('blade', e + 1); const cut = e > 0 ? r.range(0.93, 1) : 1, P = Array.from({ length: m + 1 }, (_, i) => { const t = i / m * cut, o = w * (0.5 + 0.75 * (1 - t) ** 3 + 2.1 * Math.exp(-(((t - 0.86) / 0.13) ** 2)) - 0.42 * smooth(0.93, 1, t)), a = tw * t * 0.4; return [Math.sin(a) * o * e, lerp(g - S * 0.05, g + S * 1.04, t), Math.cos(a) * o * e]; }), W = P.map((_, i) => { const t = i / m * cut; return [w * lerp(1.5, 0.34, t ** 0.8) * (1 - 0.6 * smooth(0.9, 1, t)), w * lerp(0.62, 0.17, t)]; }); b.paint(k.tint(c), { gloss: 0.12 }); const a = tw * 0.2; beam(b, P, W, [Math.sin(a) * e, 0, Math.cos(a) * e], { color: (u, v) => mix(b.c, k.pal.dark, 0.3 * (1 - smooth(0, 0.35, v))) }); if (e > 0) for (const q of P) prof.push([[q[0] * 1.3, q[1], q[2] * 1.3]]); }
    k.solids.push({ x: 0, z: 0, r: w * 2.3, y0: -20, y1: g + S * 0.4 }); b.push().translate(0, g, 0).paint(f, { gloss: 0.4 }); for (const t of [0.3, 0.52]) b.push().translate(0, S * t, 0).rotateY(tw * 0.2).box(w * 1.1, S * 0.012, w * 2.1, { center: true }).pop(); b.pop();
    k.bone([0, lampY, 0]); b.push().translate(0, lampY, 0).paint(k.pal.warm, { glow: 1.6 }).ball(w * 0.5, { detail: k.q ? 2 : 1 }).paint(k.pal.metal, { gloss: 0.7 }); for (const s of [-1, 1]) b.push().rotateX(s * Math.PI / 2).lathe([[w * 0.44, w * 0.34], [w * 0.62, w * 0.5], [w * 0.8, w * 0.92], [w * 0.7, w * 0.92], [w * 0.4, w * 0.4]], { sides: k.q ? 12 : 6 }).pop(); b.pop(); k.light([0, lampY, 0], k.pal.warm, S * 0.1, 1.3); k.still(); k.meta = { beam: [0, lampY, 0], w };
    // small lights that climb it, on one edge
    if (k.q) for (let i = 1; i < 8; i++) { const e = prof[Math.round(i / 10 * m)][0]; k.light(e, k.pal.warm, 0.9, 0.5, { step: i }); }
    k.on('stones'); k.rubble(0, 0, w * 3, S * 0.35, 9, S * 0.018); T.bench(k, w * 1.5, w * 3 + 5, 0, 1.8, null, true);
  },
  rotors(k, S) {
    const r = k.on('rotors'), b = k.b, n = r.int(3, 5), c = T.shell(k), f = T.frame(k), gapX = S * r.range(0.62, 0.78); k.meta = { n };
    for (let i = 0; i < n; i++) { k.on('ro', i); const x = (i - (n - 1) / 2) * gapX, z = Math.sin(i * 1.3) * S * 0.12, g = k.G(x, z), H = S * (i === n >> 1 ? 1 : k.r.range(0.6, 0.86)), R = H * k.r.range(0.15, 0.19), y0 = g + H * 0.2, y1 = g + H * 0.95, blades = 3, m = k.q ? 9 : 5, tw = 1.5, dead = k.r.chance(0.18); b.paint(f, { gloss: 0.4 }).tube([[x, g - 2, z], [x, g + H * 0.2, z], [x, g + H, z]], [H * 0.022, H * 0.016, H * 0.007], { sides: k.q ? 7 : 4 }); b.push().translate(x, g, z).paint(k.tint(mix(k.pal.stone, k.pal.pale, 0.3)), { gloss: 0.12 }).lathe([[H * 0.075, -2], [H * 0.06, H * 0.03], [H * 0.034, H * 0.05], [H * 0.024, H * 0.12]], { sides: k.q ? 8 : 5 }).pop(); k.solids.push({ x, z, r: H * 0.05, y0: -20, y1: g + H * 0.9 });
      k.bone([x, y0, z]); for (let j = 0; j < blades; j++) { if (dead && j === 2) continue; const rows = Array.from({ length: m + 1 }, (_, e) => { const t = e / m, a = j / blades * TAU + tw * t, q = R * Math.sin(Math.PI * lerp(0.08, 0.92, t)) ** 0.6, w = R * 0.36 * (0.55 + 0.45 * Math.sin(Math.PI * t)), s = Math.sin(a), o = Math.cos(a), p = [x + s * q, lerp(y0, y1, t), z + o * q], d = [o * 0.86 - s * 0.5, 0, -s * 0.86 - o * 0.5]; return [p.map((v, u) => v + d[u] * w), p.map((v, u) => v + [s, 0, o][u] * w * 0.1), p.map((v, u) => v - d[u] * w)]; }), dark = mix(c, k.pal.accent2, 0.3); b.paint(c, { gloss: 0.3 }).grid(rows, { flip: false, color: (u, v) => (v > 0.45 && v < 0.55 ? dark : c) }).grid(rows, { flip: true, color: () => shift(c, { l: -0.05 }) }); }
      if (k.q) { b.paint(f, { gloss: 0.4 }); for (const t of [0.22, 0.5, 0.78]) for (let j = 0; j < blades; j++) { if (dead && j === 2) continue; const a = j / blades * TAU + tw * t, q = R * Math.sin(Math.PI * lerp(0.08, 0.92, t)) ** 0.6; b.tube([[x, lerp(y0, y1, t), z], [x + Math.sin(a) * q, lerp(y0, y1, t), z + Math.cos(a) * q]], H * 0.004 + 0.02, { sides: 3, cap: false }); } } k.still(); b.paint(k.pal.accent, { glow: 1.3 }).push().translate(x, g + H * 1.005, z).ball(H * 0.008 + 0.06, { detail: 1 }).pop(); k.light([x, g + H * 1.005, z], k.pal.accent, 1.6, 0.8, { blink: i }); }
    k.on('stones'); k.rubble(0, 0, S * 0.4, S * 1.3, 8, S * 0.022); T.bench(k, gapX * 0.5, S * 0.35 + 5, Math.PI, 1.8, null, true);
  },
  mirrors(k, S) {
    const r = k.on('mirrors'), b = k.b, n = [9, 11, 13][r.int(0, 2)], g = k.G(0, 0), H = S, f = T.frame(k), c = mix(k.pal.stone, k.pal.pale, 0.35), lit = mix(k.pal.accent, INK.pale, 0.4), R1 = S * r.range(0.8, 1), q = S * r.range(0.15, 0.18); k.meta = { n, tip: [0, g + H * 0.92, 0] };
    b.paint(k.tint(c), { gloss: 0.15 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, s = Math.sin(a), e = Math.cos(a); beam(b, [[s * S * 0.13, k.G(s * S * 0.13, e * S * 0.13) - 2, e * S * 0.13], [s * S * 0.06, g + H * 0.3, e * S * 0.06], [s * S * 0.038, g + H * 0.62, e * S * 0.038], [s * S * 0.06, g + H * 0.86, e * S * 0.06]], [[S * 0.03, S * 0.02], [S * 0.022, S * 0.014], [S * 0.016, S * 0.011], [S * 0.008, S * 0.006]], [s, 0, e]); } k.solids.push({ x: 0, z: 0, r: S * 0.13, y0: -20, y1: g + H * 0.5 });
    b.push().translate(0, g + H * 0.92, 0).paint(lit, { gloss: 1, glow: 0.5 }).lathe([[0, -S * 0.1], [S * 0.045, 0], [S * 0.036, S * 0.035], [0, S * 0.12]], { sides: 6 }).pop(); k.light([0, g + H * 0.92, 0], lit, S * 0.16, 1, { focus: 1 });
    for (let i = 0; i < n; i++) { k.on('mi', i); const a = i / n * TAU, s = Math.sin(a), e = Math.cos(a), d = R1 * k.r.range(0.94, 1.06), x = s * d, z = e * d, y = k.G(x, z), h = q * 1.25; b.paint(f, { gloss: 0.4 }).tube([[x, y - 1, z], [x, y + h, z]], [q * 0.09, q * 0.06], { sides: k.q ? 6 : 3 }); if (k.q) b.push().translate(x, y, z).paint(k.tint(c), { gloss: 0.12 }).lathe([[q * 0.4, -1], [q * 0.36, q * 0.06], [q * 0.12, q * 0.14]], { sides: 7 }).pop(); k.solids.push({ x, z, r: q * 0.4, y0: -20, y1: y + h });
      // the leaf: a six sided plate, its face up (+y) when at rest
      k.bone([x, y + h, z]); b.push().translate(x, y + h, z).paint(f, { gloss: 0.4 }).lathe([[0, -q * 0.12], [q * 0.25, -q * 0.1], [q * 0.98, q * 0.0], [q * 1.0, q * 0.05], [q * 0.94, q * 0.06]], { sides: 6 }).paint(mix(INK.pale, k.world.pal.pale || INK.pale, 0.2), { gloss: 1 }).lathe([[q * 0.94, q * 0.055], [q * 0.5, q * 0.03], [0, q * 0.02]], { sides: 6 }).pop(); k.still(); }
    k.on('stones'); k.rubble(0, 0, S * 0.3, S * 0.75, 6, S * 0.02); T.bench(k, 0, S * 0.36, Math.PI, 1.8, null, true);
  },
  bud(k, S) {
    const r = k.on('bud'), b = k.b, n = [7, 9, 9, 11][r.int(0, 3)], g = k.G(0, 0), c = mix(k.pal.bark, k.pal.bone, 0.3), inner = mix(k.pal.accent, k.pal.leaf, 0.4), R = S * r.range(0.24, 0.3); k.meta = { n }; const m = k.q ? 9 : 5;
    b.push().translate(0, g, 0).paint(k.tint(c), { gloss: 0.1 }).lathe([[R * 1.75, -3], [R * 1.5, S * 0.015], [R * 1.12, S * 0.07], [R * 0.95, S * 0.07], [R * 0.8, S * 0.02], [0, S * 0.02]], { sides: n * (k.q ? 2 : 1), warp: (a, q, y) => [q * (1 + (q > R ? 0.09 * Math.cos(a * n) : 0)), y] }).pop(); k.solids.push({ x: 0, z: 0, r: R * 0.9, y0: g - 5, y1: g + S * 0.02 });
    // the light it keeps
    b.push().translate(0, g + S * 0.3, 0).paint(k.pal.accent, { glow: 1.5 }).lathe([[0, -S * 0.09], [S * 0.045, -S * 0.02], [S * 0.05, S * 0.02], [0, S * 0.13]], { sides: k.q ? 10 : 5 }).paint(k.pal.bark).tube([[0, -S * 0.29, 0], [S * 0.01, -S * 0.18, 0], [0, -S * 0.07, 0]], [S * 0.03, S * 0.012, S * 0.02], { sides: 6 }).pop(); k.light([0, g + S * 0.3, 0], k.pal.accent, S * 0.3, 0.9, { heart: 1 });
    for (let i = 0; i < n; i++) { k.on('rib', i); const a = i / n * TAU, s = Math.sin(a), e = Math.cos(a), L = S * k.r.range(0.93, 1.05), base = [s * R, g + S * 0.05, e * R]; k.bone(base); const P = Array.from({ length: m + 1 }, (_, j) => { const t = j / m, out = R * (1 + 1.05 * Math.sin(t * Math.PI * 0.82) - 0.98 * t ** 2.2); return [s * out, g + S * 0.05 + L * t * (0.92 + 0.08 * t), e * out]; }), w = P.map((_, j) => { const t = j / m; return [S * 0.088 * Math.sin(Math.PI * lerp(0.2, 0.985, t)) ** 0.75, S * lerp(0.03, 0.006, t)]; }), dark = shift(c, { l: -0.05 }); b.paint(k.tint(c, 0.03), { gloss: 0.12 });
      const rows = P.map((p, j) => { const [ww, d] = w[j], sx = e, sz = -s; return [[p[0] + sx * ww, p[1], p[2] + sz * ww], [p[0] + s * d * 1.7, p[1], p[2] + e * d * 1.7], [p[0] - sx * ww, p[1], p[2] - sz * ww], [p[0] - s * d * 0.5, p[1], p[2] - e * d * 0.5]]; }); b.grid(rows, { wrap: true, flip: true, color: (u, v) => (u > 0.6 ? mix(c, inner, 0.55 * v) : mix(b.c, dark, 1 - v)), mat: (u, v) => ({ gloss: 0.12, glow: u > 0.7 && u < 0.8 ? 0.3 * smooth(0.1, 0.5, v) * (1 - smooth(0.75, 1, v)) : 0 }) }); k.solids.push({ x: s * R * 1.3, z: e * R * 1.3, r: S * 0.05, y0: g - 5, y1: g + S * 0.3 }); }
    k.still(); k.on('stones'); T.bench(k, 0, R * 1.9 + 7, Math.PI, 1.8, null, true);
  },
  rings(k, S) {
    const r = k.on('rings'), b = k.b, g = k.G(0, 0), c = mix(k.pal.metal, k.pal.rust, 0.3), f = T.frame(k), top = g + S * 0.68, R = S * r.range(0.24, 0.29), n = k.q ? 36 : 14; k.meta = { top };
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4, s = Math.sin(a), e = Math.cos(a); b.paint(k.tint(mix(k.pal.stone, k.pal.dark, 0.2)), { gloss: 0.12 }); beam(b, [[s * S * 0.15, k.G(s * S * 0.15, e * S * 0.15) - 2, e * S * 0.15], [s * S * 0.065, g + S * 0.16, e * S * 0.065], [s * S * 0.032, g + S * 0.36, e * S * 0.032]], [[S * 0.028, S * 0.02], [S * 0.022, S * 0.018], [S * 0.012, S * 0.012]], [s, 0, e]); } b.paint(c, { gloss: 0.4 }).tube([[0, g - 1, 0], [0, g + S * 0.3, 0], [0, top - S * 0.05, 0]], [S * 0.03, S * 0.022, S * 0.012], { sides: k.q ? 8 : 4 }); k.solids.push({ x: 0, z: 0, r: S * 0.12, y0: -20, y1: g + S * 0.4 });
    for (let i = 0; i < 6; i++) { const y = g + S * (0.2 + i * 0.075); if (k.q) b.push().translate(0, y, 0).paint(k.tint(k.pal.pale), { gloss: 0.5 }).lathe([[S * 0.018, -S * 0.008], [S * 0.036, 0], [S * 0.018, S * 0.01]], { sides: 10 }).pop(); k.light([0, y + S * 0.02, 0], k.pal.accent, S * 0.05, 0.9, { climb: i / 6 }); }
    b.push().translate(0, top, 0).paint(k.pal.accent, { glow: 1.5 }).ball(S * 0.03, { detail: k.q ? 2 : 1 }).pop(); k.light([0, top, 0], k.pal.accent, S * 0.15, 0.9, { core: 1 });
    for (let i = 0; i < 3; i++) { k.on('ring', i); const q = R * (1 - i * 0.24), w = S * 0.011 * (1 - i * 0.15), gone = i === 1 ? k.r.range(0.5, 1.1) : 0; k.bone([0, top, 0]); b.push().translate(0, top, 0).paint(k.tint(i === 1 ? k.pal.rust : c, 0.03), { gloss: 0.5 }); hoopOf(b, q, w, w * 1.7, n, gone ? { arc: TAU - gone, start: gone } : {}); const m = 3 + i * 2 + (HARMONIC[k.tone2] % 3); for (let j = 0; j < m; j++) { const a = (j + 0.5) / m * (TAU - gone) + gone, p = [Math.sin(a) * q, 0, Math.cos(a) * q]; if (k.q) b.paint(f, { gloss: 0.5 }).push().translate(...p).rotateY(a).box(w * 3.4, w * 5, w * 3.4, { center: true, bevel: w * 0.6 }).pop(); b.paint(k.pal.accent, { glow: 1.4 }).push().translate(p[0] * 1.03, 0, p[2] * 1.03).rotateY(a).box(w * 1.4, w * 1.6, w * 3, { center: true }).pop(); if (j % 2 === 0) k.light([p[0] * 1.05, top, p[2] * 1.05], k.pal.accent, S * 0.03, 0.7); } b.pop(); }
    k.still(); k.on('stones'); k.rubble(0, 0, S * 0.2, S * 0.5, 8, S * 0.02); T.bench(k, 0, S * 0.24 + 6, Math.PI, 1.8, null, true);
  },
};
export function buildWork(site, world) {
  const lods = []; let near = null; for (const q of [1, 0]) { const k = new Rig(site, world, q); (BUILD[site.kind] || HULLS[site.kind] || VAST[site.kind])(k, site.size); if (q) k.life = settlers(k.still()); if (k.after) { shadeIn(k.b, (x, z) => k.G(x, z), q); k.after(); } const g = k.done({ crease: 32, bake: !k.after }); lods.push(g); near ||= k; }
  lods[0].computeBoundingBox(); const bb = lods[0].boundingBox; return { lods, pivots: near.pivots, meta: near.meta, radius: Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z), height: bb.max.y, solids: near.solids, glow: near.glow, seats: near.seats, heaps: near.heaps, life: near.life, tris: near.b.triangles };
}

// ---------------------------------------------------------------- how they move. o: the live thing; e: { sun (in its own frame), night, wind, near 0..1, dt }
const X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4();
const MOVE = {
  ...SWAY,
  plumb(o, t) { const T0 = TAU / (2 * Math.PI * Math.sqrt(o.meta.L / 9.8)), a = t * T0, turnBy = t * 0.021 + o.ph, w = 0.3 * Math.sin(a), c = Math.cos(turnBy), s = Math.sin(turnBy); o.bones[1].quaternion.setFromAxisAngle(v1.set(-c, 0, s), w); o.dir = turnBy + (w > 0 ? 0 : Math.PI); o.out = Math.abs(w) / 0.3; },
  floats(o, t, e) { const want = lerp(o.meta.low, o.meta.high, smooth(-0.25, 0.8, e.sun[1])); o.y = o.y === undefined ? want : damp(o.y, want, 0.4, e.dt); o.bones[1].position.y = o.y + Math.sin(t * 0.5 + o.ph) * o.site.size * 0.012; o.bones[1].quaternion.setFromAxisAngle(Y1, t * 0.06); },
  organ(o, t) { const n = o.bones.length - 1; for (let i = 1; i <= n; i++) { const w = 0.5 + 0.5 * Math.sin(t * 0.42 + o.ph - (i === 1 ? 0 : i * TAU / (n - 1))); o.bones[i].position.y = -o.meta.rise * 0.35 + o.meta.rise * (w * w * (3 - 2 * w)); } },
  lamp(o, t) { o.bones[1].quaternion.setFromAxisAngle(Y1, o.turn = t * 0.24 + o.ph); },
  rotors(o, t, e) { o.v = damp(o.v ?? 0.3, 0.12 + e.wind * 1.7, 0.3, e.dt); o.a = (o.a || 0) + o.v * e.dt; for (let i = 1; i < o.bones.length; i++) o.bones[i].quaternion.setFromAxisAngle(Y1, o.a * (0.75 + 0.25 * Math.sin(i * 2.7)) * (i % 2 ? 1 : -1) + i); },
  // each stands so that the sun goes from its face to the needle's tip; by night they lie open to the stars
  mirrors(o, t, e) { const up = smooth(-0.06, 0.12, e.sun[1]); for (let i = 1; i < o.bones.length; i++) { const p = o.pivots[i], m = o.meta.tip; v1.set(m[0] - p[0], m[1] - p[1], m[2] - p[2]).normalize(); v1.x += e.sun[0]; v1.y += Math.max(0.05, e.sun[1]); v1.z += e.sun[2]; v1.normalize(); q1.setFromUnitVectors(Y1, v1); q2.identity().slerp(q1, up); const b = o.bones[i].quaternion; o.set ? b.slerp(q2, Math.min(1, e.dt * 0.5)) : b.copy(q2); } o.set = true; o.focus = up; },
  bud(o, t, e) { o.k = damp(o.k ?? e.near, e.near, e.near > (o.k || 0) ? 0.55 : 0.25, e.dt); const n = o.bones.length - 1; for (let i = 1; i <= n; i++) { const a = (i - 1) / n * TAU, w = o.k * 0.62 + 0.025 * Math.sin(t * 0.5 + o.ph + i * 0.7) - 0.05; o.bones[i].quaternion.setFromAxisAngle(v1.set(Math.cos(a), 0, -Math.sin(a)), w); } },
  rings(o, t, e) { o.k = damp(o.k ?? 0, e.near, 0.4, e.dt); o.a = (o.a || 0) + e.dt * (0.16 + 0.3 * o.k); const a = o.a; o.bones[1].quaternion.setFromAxisAngle(X1, 1.25).premultiply(q1.setFromAxisAngle(Y1, a)); o.bones[2].quaternion.setFromAxisAngle(Y1, a * 1.3).premultiply(q1.setFromAxisAngle(X1, 0.6 + 0.5 * Math.sin(a * 0.5))).premultiply(q2.setFromAxisAngle(Y1, -a * 0.8)); o.bones[3].quaternion.setFromAxisAngle(X1, a * 2.1).premultiply(q1.setFromAxisAngle(Y1, a * 0.7)); },
};
// how strong one of its lights is now
function glowOf(o, g, t, n) {
  const day = 0.14 + 0.86 * n; if (g.hour !== undefined) { let d = g.hour / g.n * TAU - o.dir; d -= Math.round(d / TAU) * TAU; return Math.max(0, 1 - Math.abs(d) * 1.9) * smooth(0.35, 0.95, o.out) * (0.3 + 0.7 * n); }
  if (g.over !== undefined) return overIt(o, g.over) * (0.2 + 0.8 * n);
  if (g.vent !== undefined) return day * (0.4 + 0.6 * clamp((o.bones[g.vent + 1].position.y + o.meta.rise * 0.35) / o.meta.rise, 0, 1)); if (g.focus) return (1 - n) * o.focus * 1.1 + 0.25 * n; if (g.heart) return day * (0.25 + 0.75 * (o.k || 0)); if (g.blink !== undefined) return day * smooth(0.86, 0.97, Math.sin(t * 1.1 - g.blink * 0.55)) * 1.4;
  if (g.climb !== undefined) { const x = (t * (0.35 + 0.5 * (o.k || 0)) - g.climb) % 1; return day * Math.exp(-6 * (x < 0 ? x + 1 : x)); } if (g.step !== undefined) return day * (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.9 - g.step * 0.6))); return day;
}

// stiff parts, each turned about its own point: one mesh, one draw, their matrices in a small picture (read by stoneMat)
class Joints {
  constructor(P) { this.P = P; this.bones = P.map((p) => ({ position: new THREE.Vector3(...p), quaternion: new THREE.Quaternion() })); this.data = new Float32Array(16 * 16 * 4); this.tex = new THREE.DataTexture(this.data, 16, 16, THREE.RGBAFormat, THREE.FloatType); this.write(); }
  write() { const D = this.data; for (let i = 0; i < this.bones.length; i++) { const b = this.bones[i], p = this.P[i]; m1.makeRotationFromQuaternion(b.quaternion); v1.set(-p[0], -p[1], -p[2]).applyQuaternion(b.quaternion).add(b.position); m1.setPosition(v1); D.set(m1.elements, i * 16); } this.tex.needsUpdate = true; }
}
// ---------------------------------------------------------------- the ones that are near
const _d = [0, 0, 0], _s = [0, 0, 0], _p = [0, 0, 0];
const off = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
export class Works {
  constructor({ stage, terra, world, bus = null, planet = null, away = null, known = null, max = 3 }) { this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.planet = planet; this.away = away; this.known = known; this.max = max; this.cells = worksOf(world); this.hulls = wrecksOf(world); this.greats = greatsOf(world); this.found2 = []; this.sight = Math.min(3200, 500 + world.air.see * 0.9); this.live = new Map(); this.void = new Set(); this.found = []; this.wait = 0.2; this.busy = 0; this.glows = new Glows(stage, 224, { mist: 0.8 }); this.root = this.glows.mesh; this.env = { sun: [0, 1, 0], night: 0, wind: 0.3, near: 0, dt: 0 }; this._L = { pos: [0, 0, 0], radius: 0, color: [0, 0, 0] }; this.light = null; }
  update(dt, t, player, clock) {
    const p = player.pos, l = Math.hypot(p[0], p[1], p[2]); this.wait -= dt; if (this.wait <= 0) { this.wait = 0.7; this._look(p, l); } const n = clock ? clock.night : 0, G = this.glows.begin(p), e = this.env; e.night = n; e.wind = U.uWind.value.w; e.dt = Math.min(dt, 0.1); this.light = null; let best = 0;
    for (const [id, o] of this.live) {
      if (!o.meshes) continue; o.dist = Math.hypot(p[0] - o.pos[0], p[1] - o.pos[1], p[2] - o.pos[2]); if (o.dist > (great(o.site) ? SEEN : this.sight) * 1.2 + 200) { this._drop(id, o); continue; } o.seen = Math.min(1, o.seen + dt * 0.5); o.k2 = clamp(o.k2 + (o.dist < o.site.size * 4 + 120 ? dt : -dt) * 1.4, 0, 1); const [a, b] = o.meshes, S = U.uSunDir.value, F = o.F; a.visible = o.k2 > 0; b.visible = o.k2 < 1; a.material.uniforms.uDissolve.value = Math.min(o.k2, o.seen); b.material.uniforms.uDissolve.value = o.seen; a.material.uniforms.uGlow.value = b.material.uniforms.uGlow.value = GLOW(n); cast(a, a.visible && o.dist < o.radius + 130);
      e.sun[0] = S.x * F.x[0] + S.y * F.x[1] + S.z * F.x[2]; e.sun[1] = S.x * F.y[0] + S.y * F.y[1] + S.z * F.y[2]; e.sun[2] = S.x * F.z[0] + S.y * F.z[1] + S.z * F.z[2]; e.near = o.dist < o.site.size * 0.6 + 24 ? 1 : 0; if (MOVE[o.site.kind]) { MOVE[o.site.kind](o, t, e); o.joints.write(); }
      for (const g of o.glow) { const k = g.power * glowOf(o, g, t, n) * o.seen; if (k < 0.02) continue; if (g.bone) { const B = o.bones[g.bone], q = o.pivots[g.bone]; v1.set(g.p[0] - q[0], g.p[1] - q[1], g.p[2] - q[2]).applyQuaternion(B.quaternion).add(B.position); _p[0] = v1.x; _p[1] = v1.y; _p[2] = v1.z; toWorld(F, o.pos, _p, _s); } else toWorld(F, o.pos, g.p, _s); G.add(_s, g.color, g.size, k); const r = k * g.size / (1 + 0.02 * o.dist); if (o.dist < 130 && r > best) { best = r; const L = this.light = this._L; L.radius = Math.min(26, 8 + g.size * 2.2); for (let i = 0; i < 3; i++) { L.pos[i] = _s[i]; L.color[i] = g.color[i] * Math.min(1.2, k) * n * 0.7; } } }
      o.life?.update(o, dt, t, player, n, G); if (o.beam) { o.beam.visible = n > 0.02 || this.world.air.fogness > 0.35; o.bu.uOn.value = (0.1 + 0.9 * n) * o.seen; o.bu.uTurn.value = o.turn; }
      if (o.dist < 60 + o.radius && !o.met) { o.met = true; this.bus?.emit('landmark-near', { site: o.site, pos: o.pos }); }
    }
    G.end();
  }
  _look(p, l) {
    for (let i = 0; i < 3; i++) _d[i] = p[i] / l; if (this.busy) return; let best = null, bd = 9, big = 0; for (const o of this.live.values()) if (great(o.site)) big++;
    if (!this.greats.none) { for (const s of this.greats.near(_d, SEEN, this.found)) { if (this.void.has(s.id)) continue; const d = off(s.dir, _d); if (d < bd) { bd = d; best = s; } } if (best && !this.live.has(best.id)) return void this._raise(best); best = null; bd = 9; }      // the nearest of them
    if (this.live.size - big >= this.max) return;
    for (const L of [this.cells.near(_d, this.sight, this.found), this.hulls.near(_d, this.sight, this.found2)]) for (const s of L) { if (this.live.has(s.id) || this.void.has(s.id)) continue; const d = off(s.dir, _d); if (d < bd) { bd = d; best = s; } } if (!best) return;
    this._raise(best);
  }
  async _raise(site, q = null) {                                  // q: a place given by hand, for looking at
    const o = { id: site.id, site, pos: [0, 0, 0], F: null, dist: 1e4, seen: 0, k2: 0, radius: site.size, glow: [], solids: [], seats: [], meshes: null, ph: new Rng(site.seed, 'phase').next() * TAU, dir: 0, out: 0, focus: 0, turn: 0 }; this.live.set(site.id, o); this.busy++;
    try {
      const m = q ? { ...q, ...buildWork({ ...site, h: patchOf(this.terra, q.pos, q.F, reachOf(site) + 12, wreck(site) ? 41 : 17) }, this.world) } : await build('./works.js', 'raiseWork', [site, this.world]); if (this.live.get(site.id) !== o) { m?.lods.forEach((g) => g.dispose()); return; }
      if (!m || (!this.known?.(site.id) && (this.away?.(m.pos) || []).some((b) => b && Math.hypot(b[0] - m.pos[0], b[1] - m.pos[1], b[2] - m.pos[2]) < reachOf(site) + 25))) { m?.lods.forEach((g) => g.dispose()); this.void.add(site.id); this.live.delete(site.id); this.wait = 0.1; return; }
      const F = o.F = m.F; o.pos = m.pos; o.solids = m.solids; o.radius = m.radius; o.height = m.height; o.pivots = m.pivots; o.meta = m.meta; o.glow = m.glow; if (m.life?.length) o.life = new Answering(m.life, mix(this.world.pal.accent2, INK.pale, 0.2)); if (m.heaps) o.heaps = scrapOf(site).map((h, i) => ({ ...h, x: m.heaps[i][0], z: m.heaps[i][1], y: m.heaps[i][2] })); o.seats = m.seats.map((s) => ({ ...s, pos: toWorld(F, o.pos, s.p), facing: turn(F, [Math.sin(s.yaw), 0, Math.cos(s.yaw)]), up: F.y, seat: true, id: `${site.id}/${s.what}`, site }));
      const J = o.joints = new Joints(m.pivots); o.bones = J.bones; o.meshes = m.lods.map((g) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, m.height * 0.5, 0), Math.max(m.radius, m.height) * 1.25); const x = new THREE.Mesh(g, stoneMat(this.world, { bones: J.bones.length > 1 ? J.tex : null, ...(wreck(site) && { grain: 0.5, fine: 1.8, moss: 0.6 }), joint: wreck(site) || site.kind === 'bud' ? 0 : clamp(site.size / 34, 0.55, 2.4) })); x.raycast = () => {}; x.material.uniforms.uDissolve.value = 0; setFrame(x, F); this.stage.add(x, o.pos, true); return x; });
      if (site.kind === 'lamp') this._beam(o); { const r = wreck(site) ? Math.min(34, m.radius * 0.62 + 5) : Math.min(44, m.radius * 0.85 + 5); this.planet?.keepClear?.(o.pos, r, Math.max(r, wreck(site) ? Math.min(75, m.radius + 14) : Math.min(95, Math.max(m.height * 0.95, m.radius) + 16))); }      // no tree nearer than that: from the edge of the wood one sees the whole of it
    } catch (e) { console.error('work', site.kind, e); this.void.add(site.id); this.live.delete(site.id); } finally { this.busy--; }
  }
  _drop(id, o) { this.live.delete(id); for (const x of o.meshes || []) { cast(x, false); this.stage.remove(x); x.geometry.dispose(); x.material.userData.sm?.dispose(); x.material.dispose(); } o.joints?.tex.dispose(); if (o.beam) { this.stage.remove(o.beam); o.beam.geometry.dispose(); o.beam.material.dispose(); } }
  // the two shafts of the lamp: each a sheet that turns its flat side to the eye, brighter where one looks along it, gone where the ground is
  _beam(o) {
    const g = new THREE.BufferGeometry(), P = [], I = [], n = 14; for (const s of [-1, 1]) { const at = P.length / 3; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) P.push((i / n) ** 1.6, e, s); for (let i = 0; i < n; i++) { const a = at + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
    const c = mix(INK.warm, this.world.pal.accent, 0.25), F = o.F, u = o.bu = { uTurn: { value: 0 }, uOn: { value: 0 }, uLen: { value: o.site.size * 9 }, uW: { value: o.meta.w }, uX: { value: new THREE.Vector3(...F.x) }, uUp: { value: new THREE.Vector3(...F.y) }, uZ: { value: new THREE.Vector3(...F.z) }, uCol: { value: new THREE.Vector3(...c) }, uSig: A.uSigma, tScene: A.tScene, tNoise: U.tNoise, uTime: U.uTime };
    const m = o.beam = fx(new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'shaft', transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: u,
      vertexShader: `uniform float uTurn, uLen, uW; uniform vec3 uX, uUp, uZ; varying vec3 vP; varying vec2 q; varying float a; void main(){ float t = position.x, s = sin(uTurn), c = cos(uTurn); vec3 D = normalize((uX * s + uZ * c) * position.z - uUp * 0.035), o = modelMatrix[3].xyz, p = o + D * (uW + t * uLen), S = cross(D, p); float l = length(S); S /= max(l, 1e-3); q = vec2(t, position.y); a = 0.35 + 0.65 * pow(abs(dot(normalize(p), D)), 3.0); p += S * position.y * (uW * 0.75 + t * uLen * 0.05); vP = p; ${SHOW} }`,
      fragmentShader: 'precision highp float; precision highp sampler3D; uniform highp sampler2D tScene; uniform sampler3D tNoise; uniform float uOn, uSig, uTime; uniform vec3 uCol; varying vec3 vP; varying vec2 q; varying float a; void main(){ float d = length(vP), D = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a * 100.0, soft = clamp((D - d) / (6.0 + d * 0.04) + 0.3, 0.0, 1.0); if (soft <= 0.0) discard; float r = 1.0 - q.y * q.y, f = 0.7 + 0.6 * (texture(tNoise, vP * 0.006 + vec3(uTime * 0.01, 0.0, 0.0)).r - 0.5); gl_FragColor = vec4(uCol * (uOn * a * f * r * r * pow(1.0 - q.x, 1.6) * 0.16 * soft * exp(-d * uSig * 0.6)), 0.0); }' })), 6); m.frustumCulled = false; this.stage.add(m, toWorld(o.F, o.pos, o.meta.beam), true);
  }
  free(a, b) { let t = 1; for (const o of this.live.values()) if (o.meshes && o.meta?.room && o.dist < o.radius + 20) t = Math.min(t, free(o.meta.room, toLocal(o.F, o.pos, a, _p), toLocal(o.F, o.pos, b, _s))); return t; }      // the eye stays in the wreck one is in
  near(pos, r, out = []) { out.length = 0; for (const m of this.live.values()) for (const s of m.seats) if (Math.hypot(pos[0] - s.pos[0], pos[1] - s.pos[1], pos[2] - s.pos[2]) < r) out.push(s); return out; }
  places(pos, r) { const o = []; for (const m of this.live.values()) if (m.meshes && Math.hypot(pos[0] - m.pos[0], pos[1] - m.pos[1], pos[2] - m.pos[2]) < r) o.push(m); return o; }
  taken(pos) { return this.places(pos, 1100).map((m) => ({ pos: m.pos, radius: (m.meta?.hold ?? m.radius) + 4 })); }
  floor(pos, step = 0.7) { return floorOn(this.live.values(), pos, step); }
  push(pos, r = 0.35) { return pushOut(this.live.values(), pos, r); }
  dispose() { for (const [id, o] of [...this.live]) this._drop(id, o); this.glows.dispose(); }
}
