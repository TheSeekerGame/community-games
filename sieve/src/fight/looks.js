// What the weapons look like: eleven looks, each a sword, a spear and a hammer; and five kinds more, whose heads come off beasts (fight/heads.js). Solid matter, lit by the world.
//
//   LOOKS = [{ id, name, line }]      the first one is there from the start, the others are found
//   const w = makeWeapon(kind, look, { element = null, steps = 1, tints = null, head = null, mods = null })      kind 'blade' | 'lance' | 'maul' | 'axe' | 'scythe' | 'claws' | 'saw' | 'whip', look: an id of LOOKS, any other is the first
//     head     an id of craft/weapon.js; 'claw|code' (craft/parts.js) is bent, grown over and coloured as that one was. What a hammer or a spear carries in place of what the look has: 'claw' 'door' | 'spike' 'sting'; anything else changes nothing      mods: up to four of 'barrel' 'gland' 'lens' 'quills' 'core' 'fin' 'coil' 'plate', seen on it
//     element  null | 'fire' | 'ice' | 'shock' | 'acid'      steps 1..12: how far it has grown
//     tints    null, or the colors of what was paid, linear [r, g, b] each (or { tint }): [body, edge, trim]. tints.past = [color, ...]: one for every step, seen on the washers at its foot
//   -> w.object   for the socket of the right hand: meters, held at the origin, +y runs out past the thumb. One mesh, one draw call, it throws a shadow
//      w.tip      [x, y, z] of its far end now, a live array. Of a hammer: the middle of its head, which strikes with both ends, along x, w.half meters from there
//      w.grips    where hands go: the right one at the origin, then the left one      w.head  where its weight sits      w.weight 0..1      w.length
//      w.update(dt, speed, ready = 1, roll = null)      every frame. speed 0 at rest .. 1 the middle of a blow, ready 0 put away .. 1 drawn. It has weight: it answers late and rings on
//                 roll: how far it is turned about its own length. null: the broad side to the eye at rest, the edge (x) into a level blow. A slam from above wants PI / 2
//      w.turns    a copy of it must be turned as it is (fight/bits.js, Held): of the kinds that begin with a beast, whose edge goes first
//      w.lash     only of a whip: { n plates, y where the first one hangs, step from one to the next }      w.bend(D, k)  D: which way each plate goes, x y z .., in the frame of w.object; k: how far they are pulled apart, 1 shut
//      w.dispose()      shape and material are shared by all that are alike, the bones are its own
//
// How one is made: the pieces below write into one mesh, for one weapon at a time. A piece with z lies on both faces, at z and -z. Lists of points are flat: x, y, x, y ..
// part() begins a piece that moves: drawn where it is when the weapon is shut and straight, moved by its pose(o, t, s, k, A): time, how fast 0..1, a spring that overshoots.
import * as THREE from '../three.js';
import { lit, cast, casters } from '../gfx/materials.js';
import { Mesher } from '../gfx/kit.js';
import { Rng, hashStr } from '../core/hash.js';
import { hex, mix, shift, toLab } from '../core/color.js';
import { clamp, lerp, smooth, TAU } from '../core/math.js';
import { middle, bottom, foot as foot3 } from './limbs.js';      // like heads.js
import { partOf, baseOf } from '../craft/parts.js';
import { part as partSay, NATIVE, sortOf, shapeOf } from '../craft/trio.js';
import { KIND, HEAD, organs, bent, extras } from './heads.js';      // which uses the pieces below: see the end of this file

const { sin, cos, abs, max, min, PI, hypot, round, floor, exp } = Math;
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / (n - 1 || 1))), pairs = (L, k = 2) => each(L.length / k, (i) => L.slice(i * k, i * k + k));
const both = (f) => { f(1); f(-1); }, faces = (z, f) => (z ? both((s) => f(z * s, s)) : f(0, 1));

// ---------------------------------------------------------------- brushes: a color and how it takes the light. sway is the wear of its paint here
const brush = (color, gloss, sway = 0.2, glow = 0) => ({ color, mat: { gloss, sway, glow } });
const iron = brush(hex('#25282D'), 0.58, 0.28), steel = brush(hex('#747C82'), 0.75), black = brush(hex('#131318'), 0.05, 0), amber = brush([1, 0.62, 0.28], 0.5, 0, 1.1), WHITE = brush([1, 1, 1]), RED = brush(hex('#6E3B30'));
// k: how much of b, a number or (p, v) -> number
const blend = (a, b, k) => ({ ...a, color: k.call ? (u, v, p) => mix(a.color, b.color, clamp(k(p, v), 0, 1)) : mix(a.color, b.color, k) });
const worn = (c, sway) => ({ ...c, mat: { ...c.mat, sway } }), ends = (c, from, axis = 0) => ({ ...c, mat: (u, v, p) => ({ ...c.mat, sway: abs(p[axis]) > from ? 0.8 : 0.32 }) });

// ---------------------------------------------------------------- the one being made
let gene = null;      // of a head that came off one certain beast (craft/parts.js): its genes, colours and hide
let m, n, g, lance, maul, rnd, bones, now, seams, rims, low, body, edge, trim, dark, ink, cord, past;
const use = (i) => m.setBone(now = i), still = () => use(0);
function part(x, y, z, pose, on = 0, d = null) { const l = d && hypot(...d); bones.push({ p: [x, y, z], on, pose, d: d && d.map((v) => v / l), x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sz: 1, long: 1 }); use(bones.length - 1); return now; }
// where an element sits: seam, a line in the matter; rim, along an edge. out: the way it looks, null: away from the middle of the head
const groove = (w, out, ...P) => seams.push({ b: now, w, out, P }), seam = (z, w, ...L) => both((s) => groove(w, [0, 0, s], ...pairs(L).flatMap(([x, y]) => [x, y, s * z])));
const rim = (out, ...P) => rims.push({ b: now, out, P });

// ---------------------------------------------------------------- pieces
const at = (x, y, z, rx, ry, rz, f) => { m.push().translate(x, y, z).rotateZ(rz).rotateY(ry).rotateX(rx); f(); m.pop(); };
const box = (c, x, y, z, w, h, d, bevel = min(w, h, d) > 0.012 ? 0.006 : 0) => faces(z, (q) => m.push().translate(x, y, q).box(w, h, d, { center: true, bevel, edge: c === iron && bevel < 0.01 ? steel.color : null, ...c }).pop());
const rod = (c, P, r, sides = 6, o) => m.tube(pairs(P, 3), r, { sides, ...c, ...o });
// turned on a lathe: standing at the origin, or from p along dir
const post = (c, L, sides = 8) => m.lathe(pairs(L), { sides, ...c }), spin = (c, p, dir, L, sides) => { m.push().aim(p, dir); post(c, L, sides); m.pop(); };
const cap = (c, p, dir, R, h = 0.5, sides = 6) => spin(c, p, dir, [R, -0.002, R, R * h * 0.8, R * 0.8, R * h, 0, R * h], sides), nut = (c, x, y, z, R, h, sides) => faces(z, (q, s) => cap(c, [x, y, q], [0, 0, s], R, h, sides));
const lamp = (p, dir, R) => { if (n > 3) { spin(iron, p, dir, [R * 1.5, 0, R * 1.5, R * 0.7, R, R * 0.8, R * 0.9, R * 0.3]); spin(amber, p, dir, [R * 0.95, R * 0.3, 0, R * 0.5]); } };
const ring = (c, y, R, h) => post(c, [R * 0.8, y - h / 2, R, y - h / 3, R, y + h / 3, R * 0.8, y + h / 2], 9);
// wound with cord or wire
const wound = (c, y0, y1, R, sides = 7, step = 0.0085) => { const N = round((y1 - y0) / step / 2) * 2; m.lathe(each(N + 1, (i, k) => [R * (i & 1 ? 1.05 : 0.93), lerp(y0, y1, k)]), { sides, ...blend(c, black, (p, v) => (round(v * N) & 1 ? 0 : 0.45)) }); };
// a line on a face, and one cut into it, where an element can sit
const line = (c, z, w, x0, y0, x1, y1) => { const k = w / 2 / hypot(x1 - x0, y1 - y0), a = (y0 - y1) * k, b = (x1 - x0) * k; faces(z + 0.001, (q, s) => m.quad([x0 - a * s, y0 - b * s, q], [x1 - a * s, y1 - b * s, q], [x1 + a * s, y1 + b * s, q], [x0 + a * s, y0 + b * s, q], c)); };
const score = (z, w, ...L) => { line(black, z, w, ...L); seam(z, w, ...L); };
const bow = (x, y, r, a, b, N) => each(N + 1, (i, k) => [x + cos(lerp(a, b, k)) * r, y + sin(lerp(a, b, k)) * r]).flat(), hole = (x, y, r, N = 10) => bow(x, y, r, 0, TAU * (1 - 1 / N), N - 1);
// a flat ring cut open, `wide` in the middle and `thin` at its ends
const crescent = (x, y, r, a, b, wide, thin, N) => [...bow(x, y, r, a, b, N), ...each(N + 1, (i, k) => bow(x, y, r - lerp(thin, wide, sin(PI * k) ** 0.8), lerp(b, a, k), 0, 0)).flat()];
const scale = (c, x, y, r0, r1, z, a, b, N, w = 0.0034) => each(N + 1, (i, k) => { const q = lerp(a, b, k), r = i % 5 ? r0 : r0 - (r1 - r0) * 0.7; line(c, z, i % 5 ? w : w * 1.6, x + cos(q) * r, y + sin(q) * r, x + cos(q) * r1, y + sin(q) * r1); });
// the right half of an outline, from below, and its mirror image
const twice = (...L) => [...L, ...pairs(L).reverse().filter(([x]) => x).flatMap(([x, y]) => [-x, y])];
// a flat thing cut along L (counter-clockwise), t thick. hard: how wide it is ground to an edge, by side: { side: width } or a function; a number: on all sides but the first
function slab(c, L, { t = 0.02, z = 0, bev = 0.005, hard = {}, holes = [], rim: e = edge, wall = black } = {}) {
  const P = pairs(L), N = P.length, h = t / 2, H = hard.call ? hard : hard > 0 ? (i) => i && hard : (i) => hard[i], wide = (i) => H(i) || bev, lip = (i) => (H(i) ? 0.0012 : max(h * 0.55, h - bev));
  const D = P.map(([x, y], i) => { const q = P[(i + 1) % N], l = hypot(q[0] - x, q[1] - y); return [(q[0] - x) / l, (q[1] - y) / l]; }), Z = P.map((_, i) => min(lip(i), lip((i || N) - 1)));
  const I = P.map(([x, y], i) => { const q = (i || N) - 1, [a, b] = D[q], [u, v] = D[i], k = a * v - b * u, w = wide(i); return abs(k) < 0.05 ? [x - v * w, y + u * w] : [x + (wide(q) * u - w * a) / k, y + (wide(q) * v - w * b) / k]; });
  const O = holes.map((o) => pairs(o)), all = [I, ...O].flat(), flatly = (q) => q.map(([x, y]) => new THREE.Vector2(x, y)), F = THREE.ShapeUtils.triangulateShape(flatly(I), O.map(flatly));
  both((s) => {
    const put = (o, ...q) => m.quad(...(s > 0 ? q : q.reverse()), o);
    for (const f of F) { const q = f.map((i) => [...all[i], z + s * h]); m.tri(...(s > 0 ? q : q.reverse()), c); }
    P.forEach((p, i) => { const j = (i + 1) % N; put(e, [...p, z + s * Z[i]], [...P[j], z + s * Z[j]], [...I[j], z + s * h], [...I[i], z + s * h]); });
  });
  P.forEach((p, i) => { const j = (i + 1) % N, q = P[j]; if (Z[i] + Z[j] > 0.003) m.quad([...p, z - Z[i]], [...q, z - Z[j]], [...q, z + Z[j]], [...p, z + Z[i]], e); if (H(i)) rim([D[i][1], -D[i][0], 0], ...p, z, ...q, z); });
  for (const o of O) o.forEach((q, i) => { const p = o[(i + 1) % o.length]; m.quad([...p, z - h], [...q, z - h], [...q, z + h], [...p, z + h], wall); });
}
// a block along x with its long corners cut by ch: x, half height, half depth of every station; two of them: ends beveled by themselves. s: 1, or -1 for its mirror image
function beam(c, y, ch, L, s = 1) {
  let S = pairs(L, 3); const [[x0, h, d], [x1]] = S, e = 0.014; if (!S[2]) S = [[x0, h - e, d - e], [x0 + e, h, d], [x1 - e, h, d], [x1, h - e, d - e]];
  const rows = S.map(([x, a, b]) => { const u = a - ch, v = b - ch; return [[a, -v], [a, v], [u, b], [-u, b], [-a, v], [-a, -v], [-u, -b], [u, -b]].map(([q, z]) => [s * x, y + q, z]); }), to = (R) => R.map(([x]) => [x, y, 0]), all = [to(rows[0]), ...rows, to(rows[rows.length - 1])];
  each(8, (i) => m.grid(all.map((R) => [R[i], R[(i + 1) % 8]]), { flip: s < 0, ...c, mat: (u, v, p) => { const q = c.mat.call ? c.mat(u, v, p) : c.mat; return i & 1 ? { ...q, sway: q.sway + 0.2 } : q; } }));
  const top = max(...S.map((q) => q[1])), a = x0 * s, b = S[S.length - 1][0] * s, x = (a + b) / 2; if (abs(b - a) < 0.13) rim([0, 1, 0], x, y + top, -0.1, x, y + top, 0.1); else both((q) => rim([0, 1, q * 0.3], a, y + top, q * d * 0.75, b, y + top, q * d * 0.75));
}
const hoop = (x, y, r, a = PI, N = 12, dent = 1) => each(N + 1, (i, k) => { const q = lerp(-a, a, k), R = i & 1 ? r * dent : r; return [x, y + cos(q) * R, sin(q) * R]; }).flat();
const strap = (x, y, r, ...o) => rod(worn(iron, 0.42), hoop(x, y, r, ...o), 0.022, 4, { section: [[0.7, 2.1], [-0.7, 2.1], [-0.7, -2.1], [0.7, -2.1]] });
const flat = (c, P, r, a, b) => rod(c, P, r, 8, { section: [[a, b * 0.6], [a * 0.6, b], [-a * 0.6, b], [-a, b * 0.6], [-a, -b * 0.6], [-a * 0.6, -b], [a * 0.6, -b], [a, -b * 0.6]] });
// an end of cord that hangs: three links and a bead
const tail = (x, y, z, l, r) => { let on = 0; each(3, (i) => { on = part(x, y - i * l, z, (o, t, s, k) => { o.rz = 0.16 * sin(t - i * 0.6) + k * 0.9; o.rx = 0.11 * sin(t * 0.8 - i * 0.5) - k * 0.4; }, on); rod(trim, [x, y - i * l, z, x, y - (i + 1) * l, z], r, 5); }); m.push().translate(x, y - 3.1 * l, z).ball(r * 2.4, { detail: 1, ...edge }).pop(); };
// crystal: rings of points one after another, every facet of another tone, closed at both ends
function facets(rows) {
  const tone = () => { const f = rnd.next(); return blend(blend(dark, body, f), edge, f > 0.75 ? 0.45 : 0.08); };
  each(rows.length - 1, (j) => rows[j].forEach((a, i) => { const k = (i + 1) % rows[j].length, b = rows[j][k], c = rows[j + 1][k], d = rows[j + 1][i], q = tone(), r = blend(q, (i + j) % 3 ? dark : edge, 0.25); if ((i + j) & 1) { m.tri(a, b, c, q); m.tri(a, c, d, r); } else { m.tri(a, b, d, q); m.tri(b, c, d, r); } }));
}
const bud = (x, y, a, l, r) => at(x, y, 0, 0, 0, a, () => post(blend(dark, edge, (p, v) => v * 0.8), [r * 0.8, -0.02, r, l * 0.62, 0, l], 5));

// ---- what hands hold, up to y, and the washers at its foot: one for each step, of what was paid for it
const grip = (y0, y1, R) => { wound(trim, y0, y1, R); ring(iron, y0, R * 1.28, 0.014); ring(iron, y1, R * 1.28, 0.014); };
function foot(y, R) {
  const h = 0.0066, end = y - n * h; low = end - 0.022; rod(iron, [0, y, 0, 0, end - 0.014, 0], R * 0.45); post(iron, [0, low, R * 0.7, end - 0.018, R * 0.78, end - 0.004, 0, end], 6);
  each(n, (i) => ring(brush(past[i % past.length], 0.55), y - (i + 0.5) * h, R * (1.3 + 0.36 * sin((i + 0.6) / 12 * PI) + (i % 4 === 3 ? 0.2 : 0)), h));
}
function hold(y, c = iron) {
  if (maul) { grip(-0.47, -0.27, 0.0185); grip(-0.1, 0.1, 0.0185); post(iron, [0.021, -0.27, 0.021, -0.1]); post(worn(iron, 0.35), [0.017, 0.1, 0.026, 0.115, 0.026, y - 0.16, 0.034, y - 0.14, 0.034, y]); for (const q of [0.3, 0.34]) ring(trim, q, 0.031, 0.022); foot(-0.477, 0.0215); }
  else if (lance) { grip(-0.13, 0.13, 0.0155); rod(c, [0, -0.7, 0, 0, -0.13, 0], 0.0133, 7); rod(c, [0, 0.13, 0, 0, y, 0], 0.0133, 7); foot(-0.7, 0.0155); } else { grip(-0.115, 0.085, 0.0165); foot(-0.122, 0.0165); }
}

const strata = (f) => blend(dark, body, (p) => 0.61 + 0.27 * sin(p[1] * f + p[0] * 4) + 0.17 * sin(p[1] * f * 2.67 + p[0] * 3));
// low ripples that wander, and all spikes up in a blow
const rise = (i, least = 0.12) => (o, t, s, k) => { o.long = max(least, lerp(0.5 + 0.16 * sin(t * 1.2 - i * 0.9) + 0.08 * sin(t * 2.3 + i * 2.1), 1.05, clamp(s * 1.4 - (i % 5) * 0.06, 0, 1)) + k * 0.35); };
// half a shell, l long, 2 w wide, h high. F: how wide and how high it is on the way up, its end, its ribs
const LEG = [[0.6, 0.72, 0.85, 0.94, 1.08], [0.75, 0.86, 0.97, 1.05, 1.1], (u) => 0.3 * u - 0.16, [-1, -0.6, 0, 0.6, 1]], CLAW = [[0.7, 0.89, 1.01, 1, 0.84], [0.6, 0.99, 1.2, 1.13, 0.85], (u) => 0.1 - 0.2 * u * u, [-1, -0.62, -0.2, 0.2, 0.62, 1]];
const shell = (l, w, h, c, F) => { const rows = [0, 0.3, 0.62, 0.86, 1].map((v, j) => F[3].map((u) => [u * w * F[0][j], (v + (j > 3 ? F[2](abs(u)) : 0)) * l, ((1 - abs(u) ** 1.8) * F[1][j] + (abs(u) < 0.3 ? 0.14 : 0)) * h - 0.002])); m.grid(rows, { ...c, color: (u, v) => mix(mix(c.color, black.color, 0.33), mix(c.color, edge.color, 0.65), clamp(v * 1.75 - 1, 0, 1)) }); m.grid(rows.map((r) => r.map(([x, y, z]) => [x * 0.97, y, z - 0.005])), { flip: true, ...blend(c, black, 0.5) }); };

// ---------------------------------------------------------------- swords and spears
const BLADES = {
  // plates on a cable: they hang apart, and shut into one edge in a blow
  plates() {
    const y0 = lance ? 1.02 : 0.13, N = (lance ? 3 : 5) + round(g * 3), H = (lance ? 0.62 : 0.91) / N; hold(y0 - 0.02); if (lance) ring(edge, 0.66, 0.019, 0.03);
    rod(iron, [0, y0 - 0.05, 0, 0, y0 + (N - 0.6) * H, 0], 0.0048, 5); slab(iron, [-0.03, y0 - 0.045, 0.03, y0 - 0.045, 0.052, y0 + 0.022, -0.046, y0 - 0.012], { t: 0.034, rim: steel });
    each(N, (i, f) => {
      const w = lerp(0.065, lance ? 0.037 : 0.053, f), a = y0 + i * H, b = a + H - 0.004, last = f === 1, x = -w * 0.42;
      part(0, a + H / 2, 0, (o, t, s, k) => { const r = 1 - clamp(s * 1.7 - (N - 1 - i) * 0.09, 0, 1); o.x = 0.004 * sin(t * 0.63 + i * 1.3) * r; o.y = 0.02 * lerp(N, i + 1, r) + 0.003 * sin(t * 0.9 - i * 0.8) * r; o.rz = (0.03 * sin(t * 0.55 + i * 1.1) - k * 0.05 * f) * r; o.ry = 0.09 * sin(t * 0.42 + i * 0.9) * r; });
      slab(blend(dark, body, (p) => 0.55 + 3.2 * p[0] + 0.12 * sin(p[1] * 60)), [-w, a - 0.02, w, a + 0.025, ...(last ? [w * 0.86, b - 0.02, -w * 0.5, b + 0.055] : [w, b + 0.025, -w, b - 0.02])], { t: 0.024, hard: { 1: 0.03, 2: last && 0.018 }, holes: [hole(x, a + H / 2 - 0.008, 0.0095, 6)], rim: blend(edge, body, (p) => (p[0] > 0 ? 0 : 0.5)) });
      seam(0.0122, 0.0045, w * 0.12, a + 0.012, w * 0.12, b - 0.008); if (n > 6 && !(i & 1)) box(trim, x, b - H * 0.22, 0.0125, 0.022, 0.006, 0.003);
    });
  },
  // one stone, cut thin as a leaf. Nothing on it moves but the cord. Every step is a stroke cut into it
  stone() {
    const y = lance ? 0.84 : 0.1, z = lance ? 0.015 : 0.011, up = lance ? 0.024 : 0.032, l = lance ? 0.01 : 0.017, x = lance ? 0 : -0.031, tone = strata(31), o = { rim: blend(body, WHITE, 0.14), wall: dark }; hold(0.9, dark);
    if (lance) { slab(tone, twice(0.032, y, 0.046, 0.94, 0.033, 1.58, 0, 1.74), { ...o, t: 0.03, hard: 0.018 }); wound(trim, y, 0.925, 0.031, 8, 0.0057); tail(-0.03, 0.86, 0.01, 0.05, 0.0036); seam(z, 0.004, 0.005, 1.06, -0.002, 1.22, 0.007, 1.38, -0.001, 1.6); }
    else {
      slab(tone, [-0.041, 0.07, 0.038, 0.07, 0.075, 0.16, 0.058, 1.03, -0.054, 1.1, -0.069, 0.14], { ...o, t: 0.022, hard: { 2: 0.026, 3: 0.012 }, holes: [hole(0, 0.23, 0.021)] });
      both((s) => rod(trim, [0.004, 0.218, s * 0.012, 0.006, 0.16, s * 0.016, 0, 0.08, s * 0.02], 0.0075, 5)); wound(trim, 0.065, 0.112, 0.03, 8, 0.0057); tail(-0.01, 0.07, 0.03, 0.05, 0.0036); seam(z, 0.004, 0.009, 0.34, -0.004, 0.52, 0.012, 0.7, -0.002, 0.94);
    }
    still(); each(n, (i) => { const q = y + (lance ? 0.14 : 0.21) + (i + 0.8 * floor(i / 4)) * up, w = i % 4 === 3 ? l * 1.35 : l; line(i > n - 2 ? edge : blend(dark, black, 0.55), z, 0.005, x - w, q, x + w, q); });
  },
  // black water full of iron on a magnet. It crawls at rest; in a blow it stands up in spikes
  ferro() {
    const spike = (p, d, l, w, i, least) => { part(...p, rise(i, least), 0, d); spin(ink, p, d, [w, -0.006, w * 0.62, l * 0.16, w * 0.3, l * 0.42, 0, l], 6); }; hold(1.24);
    if (lance) {
      const Y = (k) => 1.14 + 0.4 * k, wide = (k) => 0.058 * sin(PI * (0.16 + 0.8 * k)) ** 0.8, N = 17 + round(g * 3); wound(trim, 0.945, 1.115, 0.034, 10, 0.009); ring(body, 1.14, 0.05, 0.034); ring(body, 0.92, 0.042, 0.03); seam(0.034, 0.006, 0, 0.95, 0, 1.11); rim([0, 0.6, 0.6], 0.05, 1.14, 0, 0, 1.14, 0.05, -0.05, 1.14, 0);
      m.lathe(each(9, (i, k) => [i > 7 ? 0 : wide(k), Y(k)]), { ...ink, warp: (a, q, y) => [q * (1 + 0.08 * sin(a * 3 + y * 40)), y] }); spike([0, 1.46, 0], [0, 1, 0], 0.26, 0.03, 0, 0.8);
      each(N, (i) => { const a = i * 2.4, k = 0.08 + 0.78 * i / N, r = wide(k) * 0.85; spike([cos(a) * r, Y(k), sin(a) * r], [cos(a), 0.75, sin(a)], 0.105 * (1.05 - 0.4 * k), 0.019, i + 1); }); return;
    }
    slab(body, [-0.052, 0.1, 0.035, 0.1, 0.05, 0.14, 0.004, 0.175, -0.012, 0.92, 0.03, 0.96, 0.024, 0.992, -0.04, 0.992, -0.052, 0.95], { t: 0.034, bev: 0.007, rim: steel }); rim([-1, 0, 0], -0.052, 0.12, 0, -0.052, 0.95, 0); seam(0.0168, 0.0045, -0.012, 0.18, -0.012, 0.93);
    m.tube(each(15, (i, k) => [0.012 + 0.004 * sin(i * 2.2), lerp(0.17, 0.935, k), 0]), each(15, (i) => 0.029 + 0.005 * sin(i * 1.7)), { sides: 8, ...ink }); each(2 + round(g * 3), (i) => at(-0.03, 0.25 + i * 0.13, 0, 0, 0, 0, () => wound(trim, -0.024, 0.024, 0.0285, 8, 0.008)));
    const N = 11 + round(g * 2); each(N, (i) => { const k = (i + 0.5) / N; spike([0.022, lerp(0.19, 0.93, k), 0], [1, 0.18 + 0.35 * k, 0], (0.11 + 0.045 * sin(k * PI)) * (i & 1 ? 0.68 : 1), 0.029, i); });
  },
  // shells of beasts bound to the spine of a machine. It breathes; in a blow it bristles
  graft() {
    const y0 = lance ? 0.9 : 0.1, L = lance ? 0.68 : 0.88, N = 4 + round(g * 2), X = (k) => (lance ? -0.05 * sin(k * PI) + 0.03 * k * k : -0.12 * sin(k * PI * 0.8) + 0.13 * k * k), turn = (k) => Math.atan2(X(k - 0.02) - X(k + 0.02), 0.04 * L), Y = (k) => y0 + L * k; hold(y0 + 0.02);
    rod(iron, each(13, (i, k) => [X(k), Y(k), 0]).flat(), each(13, (i, k) => lerp(0.018, 0.01, k))); rod(cord, each(31, (i, k) => [X(0.09) * k + cos(i / 5 * TAU) * 0.024, y0 - 0.02 + 0.1 * k, sin(i / 5 * TAU) * 0.024]).flat(), 0.0052, 4); rim([-1, 0.2, 0], ...each(9, (i, k) => [X(k) - 0.05, Y(k), 0]).flat());
    const thorn = (k, a, r, w) => at(X(k), Y(k), 0, 0, 0, turn(k) - a, () => post(blend(edge, body, (p, v) => 0.7 - 0.7 * v), [0.0165 * r, w * 0.42, 0.0125 * r, w * 0.5 + 0.034 * r, 0, w * 0.5 + 0.092 * r], 4));
    each(N, (i) => {
      const k = 0.09 + 0.82 * i / N, w = lerp(lance ? 0.058 : 0.074, 0.036, k), x = X(k), y = Y(k); part(x, y, 0, (o, t, s, q) => { const b = sin(t * 1.3 - i * 0.55); o.sz = 1 + 0.12 * b * (1 - s) + 0.5 * s + 0.3 * abs(q); o.rz = 0.012 * b - q * 0.06; });
      for (const a of [0, PI]) at(x, y, 0, -0.05, a, turn(k), () => shell(L / N * 1.32, w, lerp(0.036, 0.02, k), i & 1 ? body : blend(body, cord, 0.16), LEG)); seam(0.03 - 0.01 * k, 0.0072, x - w * 0.5, y + 0.012, x, y + 0.006, x + w * 0.5, y + 0.012);
      if (lance) both((s) => thorn(k + 0.45 / N, s * 0.62, 0.88 - 0.28 * k, w)); else for (const [q, r] of [[0.26, 0.75], [0.64, 1.15]]) thorn(k + q / N, 0.98, r * (1.1 - 0.35 * k), w);
    });
    part(X(1), Y(1), 0, (o, t, s, k) => { o.rz = -0.12 * s - 0.2 * k + 0.02 * sin(t * 1.3 - 5); }); at(X(1), Y(1), 0, 0, 0, turn(0.98), () => rod(blend(edge, dark, (p, v) => 0.75 - v * 0.9), lance ? [0, -0.08, 0, 0, 0.02, 0, 0.008, 0.09, 0, 0.022, 0.19, 0] : [0, -0.08, 0, 0.004, 0.03, 0, 0.03, 0.1, 0, 0.085, 0.145, 0], [0.03, 0.026, 0.017, 0.0015]));
  },
  // an instrument for the sky, sharpened: open rings with scales on them, one turning in the other
  ring() {
    hold(1.48);
    if (lance) {
      const y = 1.22, q = 0.19, turn = (f, a) => (o, t, s, k, A) => { o.ry = f * A.a + a; }; post(edge, [0.0125, 1.44, 0.02, 1.465, 0.014, 1.56, 0, 1.74], 5); ring(trim, 1.015, 0.026, 0.036); ring(trim, 1.42, 0.024, 0.03);
      part(0, y, 0, turn(0.35, 0)); slab(body, crescent(0, y, q, -1.32, 4.46, 0.042, 0.01, 22), { t: 0.016, hard: (i) => i < 22 && 0.007 }); scale(dark, 0, y, 0.158, 0.17, 0.008, 0.1, 2.83, 16); seam(0.008, 0.0042, ...bow(0, y, 0.176, 0, PI, 12));
      each(1 + floor(n / 4), (i) => { part(0, y, 0, turn(-0.6 - 0.4 * i, 0.6)); at(0, y, 0, 0, 0.9 + i * 0.8, 0, () => slab(i & 1 ? trim : dark, crescent(0, 0, q * (0.76 - 0.2 * i), -0.94, 3.52, 0.028, 0.008, 16), { t: 0.012, bev: 0.003 })); }); return;
    }
    const x = -0.07, y = 0.56, q = 0.36, wag = (f) => (o, t, s, k) => { o.rz = f * (sin(t * 0.35) * 0.5 + k * 2.2 + s * 0.8); }; ring(trim, 0.1, 0.028, 0.03); rod(iron, [0, 0.09, 0, 0.012, 0.15, 0, 0.02, 0.225, 0], [0.017, 0.016, 0.013]);
    slab(blend(body, dark, (p) => 0.35 + 0.35 * sin(p[1] * 7)), crescent(x, y, q, -1.38, 2.7, 0.077, 0.018, 26), { hard: (i) => i < 26 && 0.016 }); seam(0.01, 0.0045, ...bow(x, y, 0.332, -0.93, 2.2, 16)); scale(dark, x, y, 0.299, 0.309, 0.01, -0.88, 2, 24);
    each(1 + floor(n / 5), (i) => { part(x, y, 0, wag(i & 1 ? -0.5 : 0.35)); slab(i & 1 ? body : trim, crescent(x, y, 0.26 - i * 0.05, i - 1.57, 1.32 + i * 0.6, 0.026, 0.008, 14), { t: 0.012, bev: 0.003 }); });
  },
  // two flat teeth out of one root, ground on the outside, one longer than the other. They tremble, and weights ride on them
  fork() {
    const y0 = lance ? 0.9 : 0.1, w = lance ? 0.052 : 0.06, q = lance ? 0.0165 : 0.0225, t_ = lance ? 0.026 : 0.032, tops = lance ? [1.74, 1.54] : [1.1, 0.86]; hold(y0); ring(trim, y0 - 0.012, 0.03, 0.036);
    const teeth = [-1, 1].map((s, i) => {
      const y1 = tops[i], id = part(0, y0 + 0.03, 0, (o, t, v, k, A) => { o.rz = s * 0.008 * (v - sin(t * 118) * A.q); }), P = [0, y0 - 0.005, w * 0.72, y0 + 0.012, w + q, y0 + 0.085, w + q, y1 - 0.12, w - q * 0.9, y1, w - q, y1 - 0.14, w - q, y0 + 0.105, w * 0.42, y0 + 0.062, 0, y0 + 0.055];
      slab(blend(dark, body, (p) => 0.3 + (p[1] - y0) * 1.1), s > 0 ? P : pairs(P).reverse().flatMap(([x, y]) => [-x, y]), { t: t_, hard: s > 0 ? { 2: q, 3: q } : { 5: q, 4: q }, rim: blend(edge, body, (p) => (abs(p[0]) > w ? 0.35 : 0.8)) }); score(t_ / 2, 0.0055, s * (w - q * 0.45), y0 + 0.13, s * (w - q * 0.45), y1 - 0.17); return id;
    });
    each(1 + floor((n - 1) / 2.2), (i) => { const s = i & 1 ? 1 : -1, y = lerp(y0 + 0.17, tops[i & 1] - 0.24, [0.62, 0.3, 0.8, 0.5, 0.16, 0.68][i]); part(s * w, y, 0, (o, t, v, k) => { o.y = 0.012 * sin(t * 0.5 + i * 2) * (1 - v) + 0.05 * v * (1 - i * 0.1) + 0.03 * k; }, teeth[i & 1]); box(i % 3 === 2 ? steel : trim, s * w, y, 0, q * 2 + 0.024, [0.075, 0.05, 0.034, 0.06, 0.03, 0.044][i], t_ + 0.024); nut(iron, s * w, y, t_ / 2 + 0.012, 0.0085); });
  },
  // two plates full of holes and bars behind them: beside the holes at rest, over them in a blow
  sieve() {
    const y0 = lance ? 1.02 : 0.12, y1 = lance ? 1.72 : 1.08, w = 0.08, N = lance ? 6 : 8 + round(g), a = lance ? 1.111 : 0.175, step = (lance ? 0.427 : 0.84) / N, holes = [], bars = []; hold(y0); if (lance) ring(trim, 0.99, 0.024, 0.05);
    each(N, (j, k) => {
      const y = a + (j + 0.5) * step, h = w * min(1, (y - y0 + 0.03) / 0.168, (y1 - y) / 0.35) - 0.028, q = lance ? min(step * 0.36, h > 0.012 ? h * 0.33 + 0.003 : 0.016) : lerp(0.0165, 0.0265, k);
      for (const x of !lance ? [-0.56 * w, 0.12 * w] : h > 0.034 ? [-0.78 * h, 0, 0.78 * h] : h > 0.012 ? [-h / 2 - 0.006, h / 2 + 0.006] : [0]) if (lance || y + x < y1 - 0.075) holes.push(hole(x, y, q)); bars.push(lance ? [-h - 0.012, h + 0.012, y + step / 2, step * 0.36] : [-w * 0.92, w * (k < 1 ? 0.5 : 0.1), y + step / 2, q * 2 + 0.004]);
    });
    both((s) => slab(worn(blend(dark, body, (p) => 0.5 + (p[1] - y0) * 0.65), 0.26), lance ? twice(0.025, 1, w, 1.19, 0.07, 1.384, 0, y1) : [-0.04, 0.1, 0.04, 0.1, w, 0.17, w, 0.91, -0.036, 1.11, -w, 1.07, -w, 0.17], { t: 0.0075, z: s * 0.0073, bev: 0.002, hard: lance ? (i) => i % 7 && i < 6 && 0.012 : { 2: 0.02, 3: 0.02 }, holes, wall: blend(dark, black, 0.6) }));
    part(0, y0, 0, (o, t, s, k) => { o.y = -step * (0.5 * clamp(s - k * 0.2, 0, 1) + 0.05 * (1 + sin(t * 0.7)) * (1 - s)); }); bars.forEach(([x0, x1, y, h], i) => { box(blend(trim, dark, 0.2), (x0 + x1) / 2, y, 0, x1 - x0, h, 0.0062); if (!(i & 1)) seam(0.004, 0.0095, x0 + 0.01, y - step / 2, x1 - 0.01, y - step / 2); }); still();
    box(iron, 0, y0 - 0.012, 0, lance ? 0.06 : 0.12, 0.056, 0.044, 0.008); for (const x of [-0.014, 0.019]) nut(trim, x, y0 - 0.01, 0.022, 0.0085); if (!lance) each(floor(n / 2), (i) => box(trim, -w, 0.235 + 0.13 * i, 0, 0.009, 0.06, 0.03, 0.002));
  },
  // rods side by side. They stand at different heights and never quite come to rest
  rods() {
    const N = 5 + 2 * round(g), p = lance ? 0.0245 : 0.0285, R = lance ? 0.0108 : 0.0125, y0 = lance ? 0.8 : 0.105, wide = N * p + 0.022; hold(0.82);
    each(N, (i) => {
      const k = i - (N - 1) / 2, x = k * p, top = lance ? 1.74 - 0.15 * abs(k) - (k > 0 ? 0.05 : 0) : 1.08 - 0.075 * i + (i === 2 ? 0.03 : 0), tip = lance ? 0.06 : 0.03, c = i & 1 ? dark : body;
      part(x, y0, 0, lance ? (o, t, s, q) => { o.y = 0.035 * (s + q * 0.5) + 0.008 * sin(t * 0.8 + i * 1.9) * (1 - s); } : (o, t, s, q) => { o.y = (0.012 * sin(t * 0.7 + i * 1.1) - 0.02) * (1 - s) + clamp(s * 1.5 - i * 0.08, 0, 1) * 0.03 + q * 0.03 * sin(i * 2.2 + 1); });
      at(x, 0, 0, 0, 0, 0, () => { post(blend(c, edge, (q, v) => (v > 0.7 ? 1 : 0)), [R * 0.7, y0, R, y0 + 0.006, R, top - tip, R * 0.25, top], 6); ring(trim, top - tip - 0.02, R * 1.16, 0.016); });
      seam(R * 0.86, 0.0038, x, y0 + 0.22, x, top - 0.1); rim([k > 0 ? 0.6 : -0.4, 1, 0], x, top - 0.05, 0, x, top, 0); if (i === N - 1 || (lance && !i)) rim([k, 0, 0], x + p * 0.4 * Math.sign(k), y0 + 0.22, 0, x + p * 0.4 * Math.sign(k), top - 0.04, 0);
    });
    still(); for (const [y, h] of lance ? [[0.81, 0.06], [0.96, 0.028]] : [[0.13, 0.06], [0.3, 0.026]]) { box(iron, 0, y, 0, wide, h, 0.043); for (const x of [-1, 1]) nut(trim, x * (wide / 2 - 0.015), y, 0.0215, 0.0063); }
  },
  // a slab of dark crystal, found, not made, in the jaws of a machine
  slab() {
    const y0 = lance ? 1.08 : 0.12, H = lance ? 0.66 : 1, w = lance ? 0.06 : 0.082, t_ = lance ? 0.03 : 0.027, F = lance ? [0.7, 0.98, 1, 0.8, 0.56, 0.24] : [0.82, 1, 0.93, 1.02, 1.1, 0.96], six = [[1, 0], [0.44, -0.86], [-0.4, -1], [-1, 0.1], [-0.52, 0.86], [0.34, 1]], tip = lance ? [0.006, y0 + H, 0] : [-0.05, y0 + H, 0]; hold(1.06); if (lance) ring(trim, 0.69, 0.02, 0.05);
    part(0, y0, 0, (o, t, s, k) => { o.y = 0.006 * (1 - s) + 0.008 * k; o.rz = k * 0.03; }); const rows = (lance ? [-0.03, 0.12, 0.3, 0.5, 0.72, 0.9] : [-0.02, 0.09, 0.27, 0.48, 0.72, 0.93]).map((q, j) => six.map(([x, z], a) => { const i = (6 - a) % 6, e = 0.09 * sin(i * 2.1 + j * 1.7); return [w * F[j] * (x + e * (i % 3 ? 2.2 : 0.4)), y0 + H * q + (j > 4 && !lance ? -0.05 * x : 0) + 0.03 * sin(i * 1.3 + j * 2.3), t_ * z * (0.85 + 0.15 * F[j]) * (j > 4 ? 0.8 : 1)]; }));
    facets([...rows, six.map(() => tip)]); const side = (i, s) => rim([s, 0.1, 0], ...rows.slice(1).flatMap((q) => q[i]), ...tip); side(0, 1); if (lance) side(3, -1); seam(t_ * 0.94, 0.0055, -w * 0.25, y0 + H * 0.2, w * 0.1, y0 + H * 0.36, -w * 0.2, y0 + H * 0.5, w * 0.05, y0 + H * 0.7);
    each(floor(n / 2.4), (i) => { const a = i & 1 ? 0.5 : -0.5; at(w * 0.16 * sin(i * 2.3), y0 + H * (0.3 + 0.12 * i), 0, 0, 0, a, () => { box(trim, 0, 0, t_, 0.05, 0.0095, 0.007); for (const x of [-0.024, 0.024]) box(trim, x, 0, t_, 0.011, 0.018, 0.009); }); });
    [[0.6, 0.07, -0.6, 0.11], [-0.7, 0.08, 0.5, 0.14], [0.7, 0.13, -0.4, 0.16]].forEach(([x, y, a, l], i) => { if (n > 3 + 3.6 * i) bud(x * w, y0 + y, a, l, 0.018); }); const top = lance ? 0.12 : 0.17;
    [-1, 1].forEach((s) => {
      part(s * w * 0.4, y0 - 0.05, 0, (o, t, v) => { o.rz = -s * (0.07 * (1 - v) + 0.008 * sin(t * 0.8)); });
      slab(iron, (s < 0 ? [-1.4, -0.03, -0.1, -0.055, -0.1, 0.012, -0.62, 0.02, -0.72, top, -1.25, top + 0.03] : [0.1, -0.055, 1.3, -0.03, 1.3, top * 0.42, 0.8, top * 0.5, 0.62, 0.02, 0.1, 0.012]).map((v, i) => (i & 1 ? y0 + v : v * w)), { t: 0.072, bev: 0.008, rim: blend(iron, steel, 0.5) }); nut(trim, s * w * 0.62, y0 - 0.02, 0.036, 0.013); nut(steel, s * w, y0 + top * (s < 0 ? 0.72 : 0.26), 0.036, 0.0085);
    }); still(); box(iron, 0, y0 - 0.05, 0, w * 1.5, 0.034, 0.06);
  },
  // bars on pins: the sword unfolds from the grip and hangs crooked, the spear reaches out
  rule() {
    const N = 4 + round(g * 2); hold(0.8);
    if (lance) {
      const y0 = 0.84, l = 0.626 / N, a = (t, s, k, A) => lerp(1.25, lerp(0.66, 0.3, clamp(s + k * 0.3, 0, 1.2)), A.r) + 0.015 * sin(t * 0.8), y = y0 + 0.626; box(iron, 0, 0.79, 0, 0.05, 0.07, 0.046);
      each(N, (i) => both((s) => { const c = y0 + (i + 0.5) * l, w = lerp(0.0145, 0.0105, i / N); part(0, c, 0, (o, t, v, k, A) => { const q = a(t, v, k, A); o.rz = s * q; o.y = (i + 0.5) * l * (cos(q) - 1); }); slab(s > 0 ? body : dark, [-w, c - l / 2 - w, w, c - l / 2 - w, w, c + l / 2 + w, -w, c + l / 2 + w], { t: 0.011, z: s * 0.0062, bev: 0.003 }); for (const e of [-1, 1]) cap(trim, [0, c + e * l / 2, s * 0.0125], [0, 0, s], 0.0085, 0.4); if (s > 0) nut(trim, 0, c, 0.0125, 0.0115, 0.4, 10); seam(0.0118, 0.0042, 0, c - l * 0.4, 0, c + l * 0.4); rim([1, 0, 0], w, c - l * 0.4, 0, w, c + l * 0.4, 0); }));
      part(0, y, 0, (o, t, s, k, A) => { o.y = 0.626 * (cos(a(t, s, k, A)) - 1); }); slab(body, twice(0.02, y - 0.03, 0.034, y + 0.05, 0, y + 0.24), { hard: 0.016 }); return;
    }
    let on = 0; const H = 0.92 / N; box(iron, 0, 0.105, 0, 0.07, 0.05, 0.046);
    each(N, (i, f) => {
      const a = 0.13 + i * H, b = a + H, w = lerp(0.047, 0.03, i / N), v = lerp(0.047, 0.03, (i + 1) / N), z = i & 1 ? -0.0075 : 0.0075, last = f === 1;
      on = part(0, a, 0, (o, t, s, k, A) => { const q = 1 - A.r; o.rz = (i & 1 ? 1 : -1) * lerp((i ? 0.52 : 0.2) * (1 - s) * (1 - 0.25 * i / N), i ? 3.02 : 0.05, smooth(i / N * 0.5, i / N * 0.5 + 0.5, q)) + (k * 0.13 + 0.012 * sin(t * 0.9 + i)) * A.r; }, on);
      slab(body, [-w * 0.8, a - w * 0.75, w * 0.8, a - w * 0.75, w, a - w * 0.2, ...(last ? [v, b - v * 1.4, -v * 0.7, b + v * 1.1] : [v, b + v * 0.2, v * 0.8, b + v * 0.75, -v * 0.8, b + v * 0.75, -v, b + v * 0.2]), -w, a - w * 0.2], { t: 0.0145, z, bev: 0.0025, hard: { 2: 0.014, 3: last && 0.014 } });
      const M = floor(H / 0.019), ticks = (q) => each(M, (j) => { const y = a + j / M * H, x = -lerp(w, v, j / M) + 0.003; if (j) line(dark, q, 0.0034, x, y, x + (j % 5 ? 0.012 : 0.024), y); }); at(0, 0, z, 0, 0, 0, () => ticks(0.0068)); seam(0.0148, 0.0042, w * 0.15, a + w, v * 0.15, b - v); nut(trim, 0, a, 0.0145, 0.0165, 0.4, 10);
    });
  },
  // wire drawn tight in a frame: what cuts is hardly there
  wire() {
    const frame = (P, W) => { const Q = pairs(P), N = Q.map((q, i) => { const a = Q[max(0, i - 1)], b = Q[min(Q.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) * 2; return [(b[1] - a[1]) / l * W[i], (a[0] - b[0]) / l * W[i]]; }), off = (s) => Q.map((q, i) => [q[0] + N[i][0] * s, q[1] + N[i][1] * s]); slab(worn(body, 0.3), [...off(1), ...off(-1).reverse()].flat(), { t: 0.033, bev: 0.007, rim: blend(body, edge, 0.3) }); };
    const wire = (x0, y0, x1, y1, r, i) => { part((x0 + x1) / 2, (y0 + y1) / 2, 0, (o, t, s, k, A) => { o.x = sin(t * 130 + i) * 0.005 * A.q + k * 0.014; o.z = cos(t * 97 + i) * 0.004 * A.q; }); rod(blend(edge, iron, (p, v) => (round(v * 10) & 1 ? 0 : 0.4)), each(11, (j, k) => [lerp(x0, x1, k), lerp(y0, y1, k), 0]).flat(), r, 5); rim([1, 0, 0], x0, y0, 0, x1, y1, 0); still(); }, peg = (x, y, r) => nut(trim, x, y, 0.02, r, 0.7, 8);
    const N = 1 + round(g * 2); hold(1.0, dark); ring(iron, lance ? 0.975 : 0.095, 0.028, 0.04);
    if (lance) {      // a long eye with the wire down the middle of it
      both((s) => { const P = [0.01, 0.98, 0.063, 1.052, 0.09, 1.167, 0.065, 1.426, 0.008, 1.68].map((v, i) => (i & 1 ? v : v * s)); frame(P, [0.036, 0.034, 0.032, 0.026, 0.014]); peg(s * 0.09, 1.167, 0.013); rim([s, 0.2, 0], s * 0.104, 1.167, 0, s * 0.08, 1.426, 0, s * 0.02, 1.68, 0); seam(0.0165, 0.005, ...P.slice(2, 8)); });
      post(edge, [0.02, 1.61, 0.021, 1.65, 0, 1.76], 4); wire(0, 1, 0, 1.63, 0.0042, 0); each(N, (i) => { const k = 0.26 + i * 0.15, x = lerp(0.09, 0.03, i * 0.214), y = 0.98 + 0.72 * k; wire(-x, y, x, y, 0.0034, i + 1); });
    } else {          // the frame of a saw: stiff back, two arms, the wire between them
      const P = [0, 0.1, -0.058, 0.135, -0.105, 0.21, -0.118, 0.59, -0.105, 0.95, -0.058, 1.035, 0.03, 1.07, 0.075, 1.08]; frame(P, [0.05, 0.062, 0.066, 0.056, 0.064, 0.058, 0.042, 0.034]); frame([-0.01, 0.104, 0.04, 0.12, 0.078, 0.15], [0.04, 0.036, 0.03]); seam(0.0165, 0.0052, ...P.slice(2, 14)); rim([-1, 0.1, 0], -0.135, 0.21, 0, -0.146, 0.59, 0, -0.135, 0.95, 0);
      each(N, (i) => { const x = 0.074 - i * 0.034; wire(x, 0.15 - i * 0.01, x, 1.076, 0.0046 - i * 0.0007, i); peg(x, 0.146 - i * 0.012, 0.0135); peg(x, 1.076, 0.0125); }); each(1 + round(g * 3), (i) => box(trim, -0.105 * (1.06 + 0.05 * sin(i)), 0.3 + i * 0.17, 0, 0.074, 0.034, 0.046));
    }
  },
};

// ---------------------------------------------------------------- hammers: a head as long as the figure's body, its middle one meter up, on a shaft for two hands
const HAMMERS = {
  // thick plates on two rails about an iron heart. They hang apart, and slam into one block
  plates() {
    const N = 2 + round(g), w = lerp(0.082, 0.062, g); hold(0.83); beam(iron, 1, 0.03, [-0.062, 0.2, 0.15, 0.062, 0.2, 0.15]); box(trim, 0, 0.8, 0, 0.1, 0.1, 0.18, 0.012);
    for (const h of [-1, 1]) { nut(trim, 0, 1 + h * 0.08, 0.15, 0.028); rod(steel, [-0.33, 1 + h * 0.095, 0, 0.33, 1 + h * 0.095, 0], 0.019, 7); }
    both((s) => each(N + 1, (i) => {
      const last = i === N, a = 0.066 + i * w, b = a + (last ? 0.1 : w), x = s * (a + b) / 2, h = last ? 0.228 : 0.211 - 0.012 * (i & 1), d = last ? 0.205 : 0.193 - 0.014 * (i & 1);
      part(x, 1, 0, (o, t, v, k) => { const r = 1 - v; o.x = s * (i + 1) * 0.02 * r + k * 0.018 * (i + 1); o.y = 0.003 * sin(t * 0.9 + i * 1.7 + s) * r; o.rx = 0.014 * sin(t * 0.6 + i * 2.1 + s) * r; });
      beam(last ? ends(blend(steel, iron, 0.35), b - 0.03) : worn(i & 1 ? dark : body, 0.3), 1, 0.045, [a + 0.002, h, d, b - 0.002, h, d], s); if (last) for (const y of [-0.13, 0.13]) for (const z of [-0.12, 0.12]) cap(iron, [s * (b - 0.002), 1 + y, z], [s, 0, 0], 0.02, 0.35); else score(d, 0.007, x, 1 - h * 0.55, x, 1 + h * 0.55);
    }));
  },
  // a building stone: one corner gone, rope round it, a stroke for every step
  stone() {
    const h = 0.204, z = 0.189; hold(0.8); slab(strata(23), [-0.4, 0.796, 0.388, 0.796, 0.4, 1.073, 0.28, 1.2, -0.392, 1.204], { t: 0.378, bev: 0.02, rim: blend(body, WHITE, 0.16) });
    each(9, (i) => { const x = -0.36 + i * 0.09 + 0.02 * sin(i * 3); if (abs(abs(x) - 0.13) > 0.05 && abs(x) > 0.05 && x < 0.25) line(dark, z, 0.005, x, 1.1, x + 0.05, 1.153); });
    each(n, (i) => { const x = -0.344 + (i % 6) * 0.027, y = 0.95 - floor(i / 6) * 0.095; line(i > n - 2 ? edge : blend(dark, black, 0.65), z, 0.0085, x, y - 0.033, x + 0.006, y + 0.033); });
    seam(z, 0.009, 0.168, 0.827, 0.22, 0.94, 0.188, 1.02, 0.248, 1.143); seam(z, 0.009, -0.32, 1.147, -0.22, 1.071, -0.192, 0.98); both((s) => { rim([0, 1, s * 0.4], -0.38, 1.204, s * 0.17, -0.17, 1.204, s * 0.17); rim([0, 1, s * 0.4], 0.17, 1.204, s * 0.17, 0.27, 1.2, s * 0.17); });
    for (const x of [-0.13, 0.13]) each(3, (k) => rod(k === 1 ? blend(trim, body, 0.18) : trim, pairs([1, 1, 1, 0, 1, -1, 0, -1, -1, -1, -1, 0, -1, 1, 0, 1, 1, 1]).flatMap(([u, v]) => { const q = u && v ? 0.008 : 0.012; return [x + (k - 1) * 0.0235, 1 + u * (h + q), v * (z + q)]; }), 0.0125, 5));
    box(dark, 0, 1.235, 0, 0.075, 0.07, 0.075); at(0, 1.248, 0, 0, 0, 0.12, () => box(iron, 0, 0, 0, 0.15, 0.022, 0.03)); box(iron, 0, 0.766, 0, 0.15, 0.07, 0.17, 0.014); tail(0.13, 0.786, 0.1, 0.06, 0.0085);
  },
  // the magnet of some engine, and the black water it holds at both ends
  ferro() {
    const R = 0.23, S = R * 0.93; hold(0.8); at(0, 1, 0, 0, 0, PI / 2, () => wound(worn(trim, 0), -0.125, 0.125, 0.166, 14, 0.0139));
    both((s) => {
      spin(worn(body, 0.36), [0, 1, 0], [s, 0, 0], [0.1, 0.12, R - 0.012, 0.12, R, 0.132, R, 0.19, R - 0.015, 0.205, R * 0.8, 0.205, 0, 0.205], 16); each(8, (i) => { const a = i / 8 * TAU + 0.2; cap(iron, [s * 0.16, 1 + cos(a) * R, sin(a) * R], [0, cos(a), sin(a)], 0.017, 0.7); }); rim([0, 0.8, 0], ...hoop(s * 0.16, 1, R, 1.4, 6));
      groove(0.009, [0, 0.5, s], -0.1, 1.1, s * 0.141, 0.1, 1.1, s * 0.141); groove(0.009, [0, -0.5, s], -0.1, 0.9, s * 0.141, 0.1, 0.9, s * 0.141);
      m.push().translate(s * 0.2, 1, 0).scale(0.085, S, S).ball(1, { detail: 1, warp: (v) => 1 + 0.04 * sin(v[1] * 9) * sin(v[2] * 8), ...ink }).pop();
    });
    box(iron, 0, 1, 0.185, 0.29, 0.12, 0.035, 0.01); for (const y of [0.972, 1.028]) line(black, 0.2025, 0.007, -0.1, y, 0.1, y); box(iron, 0, 0.815, 0, 0.2, 0.09, 0.18, 0.016); box(iron, 0, 1.18, 0, 0.14, 0.06, 0.12, 0.014); lamp([0, 1.21, 0], [0, 1, 0], 0.014);
    both((s) => each(14, (i) => { const k = i ? (i < 5 ? 0.4 : 0.8) : 0, a = i < 5 ? i / 4 * TAU : (i - 5) / 9 * TAU + 0.3, y = sin(a) * R * k, z = cos(a) * R * k, p = [s * (0.27 - 0.075 * k * k), 1 + y, z], d = [s, y * 3.4, z * 3.4]; part(...p, rise(i + s), 0, d); spin(ink, p, d, [0.052, -0.02, 0.034, 0.03, 0.015, 0.085, 0, (0.17 + 0.03 * g) * (1.08 - 0.45 * k)], 6); }));
  },
  // the shells of some great beast, closed like two fists, tied on a machine
  graft() {
    hold(0.83); m.push().translate(0, 1, 0).scale(1.95, 0.98, 0.96).ball(0.18, { detail: 1, ...blend(dark, black, 0.55) }).pop();
    both((s) => {
      for (const row of [1, 0]) each(6, (i) => {
        const a = (i + row * 0.5) / 6 * TAU, c = cos(a), q = sin(a); part(s * 0.05, 1, 0, (o, t, v, k) => { const r = 0.006 * (0.5 + 0.5 * sin(t * 1.3 - i * 0.7 + row)) - 0.008 * v + abs(k) * (row ? 0.02 : 0.008); o.y = c * r; o.z = q * r; o.x = row * s * (0.012 * v - 0.02 * abs(k)); });
        at(s * (row ? 0.17 : 0.02), 1, 0, a, 0, 0, () => at(0, row ? 0.085 : 0.12, 0, row ? -0.36 : -0.12, -s * PI / 2, -s * PI / 2, () => shell(row ? 0.3 : 0.24, 0.135, 0.085, (i + row) & 1 ? body : blend(body, cord, 0.2), CLAW)));
        if (row && !(i & 1)) m.push().aim([s * 0.34, 1 + c * 0.129, q * 0.129], [s, c * 0.35, q * 0.35]).tube([[0, -0.06, 0], [0, 0.03, 0], [0, 0.11, 0.012], [0, 0.2, 0.045]], [0.052, 0.044, 0.026, 0.002], blend(edge, dark, (p, v) => 0.8 - v)).pop();
      });
      still(); rod(cord, each(41, (i, k) => [s * 0.045 + 0.044 * (k - 0.5) + 0.004 * sin(i * 3), 1 + cos(k * 2 * TAU) * 0.232, sin(k * 2 * TAU) * 0.232]).flat(), 0.0125, 5); rim([0, 1, 0], s * 0.1, 1.235, 0.02, s * 0.2, 1.24, -0.02, s * 0.3, 1.2, 0.02);
      each(3, (i) => { const a = i / 3 * TAU + 0.5; groove(0.013, [0, cos(a), sin(a)], ...[-0.5, 0, 0.5].flatMap((d) => [s * 0.165, 1 + cos(a + d) * 0.215, sin(a + d) * 0.215])); });
    });
    box(iron, 0, 0.775, 0, 0.17, 0.09, 0.2, 0.016); box(iron, 0, 1.24, 0, 0.1, 0.06, 0.15, 0.014); nut(trim, 0, 0.775, 0.1, 0.026, 0.6);
  },
  // a flywheel in a yoke, taken from the drive of some instrument. It has never quite stopped
  ring() {
    const y = 1.04, R = 0.306, z = 0.125; hold(0.69); box(iron, 0, 0.68, 0, 0.18, 0.1, 0.38, 0.024);
    both((s) => { slab(worn(iron, 0.3), twice(0.075, 0.655, 0.06, 0.94, 0.085, 1.02, 0.06, 1.105), { t: 0.036, z: s * 0.185, bev: 0.009, rim: blend(iron, steel, 0.4), holes: [hole(0, 0.85, 0.03, 8)] }); spin(worn(trim, 0.3), [0, y, s * 0.203], [0, 0, s], [0.064, -0.004, 0.064, 0.014, 0.048, 0.026, 0.03, 0.026, 0.03, 0.012, 0, 0.012], 12); lamp([0, y, s * 0.213], [0, 0, s], 0.014); }); nut(trim, 0, 0.75, 0.203, 0.022);
    part(0, y, 0, (o, t, s, k, A) => { o.rz = -A.a * 0.55; }); const wheel = (c, L, N = 24) => spin(c, [0, y, 0], [0, 0, 1], L, N), half = [R * 0.95, z * 0.26, R, z * 0.36, R, z * 0.84, R * 0.955, z, R * 0.74, z, R * 0.7, z * 0.62];
    wheel({ ...worn(blend(body, dark, (p, v) => (v > 0.44 && v < 0.56 ? 1 : 0)), 0.5) }, [...pairs(half).reverse().flatMap(([r, q]) => [r, -q]), ...half]); wheel(dark, [R * 0.7, z * 0.62, R * 0.7, -z * 0.62]); wheel(trim, [0, -0.15, 0.07, -0.15, 0.085, -0.13, 0.085, 0.13, 0.07, 0.15, 0, 0.15], 12);
    each(6, (i) => at(0, y, 0, 0, 0, i / 6 * TAU, () => slab(i & 1 ? dark : blend(body, dark, 0.5), [0.03, -0.045, 0.223, -0.03, 0.223, 0.03, 0.03, 0.045], { t: 0.1, bev: 0.012 }))); scale(black, 0, y, R * 0.85, R * 0.92, z, 0, TAU * 0.975, 39, 0.005);
    if (n > 8) each(8, (i) => { const a = (i + 0.5) / 8 * TAU; nut(trim, cos(a) * R * 0.77, y + sin(a) * R * 0.77, z, 0.013, 0.4); }); seam(z * 0.9, 0.012, ...bow(0, y, R * 0.72, 0, TAU, 12)); both((s) => rim([0, 1, 0], ...pairs(bow(0, y, R, 0, PI, 10)).flatMap((p) => [...p, s * z * 0.8])));
  },
  // two arms that hold a cast weight by the waist, and ring with it
  fork() {
    const R = 0.22, l = 0.41; hold(0.62); box(worn(body, 0.3), 0, 0.63, 0, 0.11, 0.1, 0.32, 0.02); ring(trim, 0.565, 0.05, 0.04);
    both((s) => { part(0, 0.63, s * 0.1, (o, t, v, k, A) => { o.rx = -s * sin(t * 105) * 0.006 * A.q; }); flat(worn(body, 0.32), [0, 0.63, s * 0.1, 0, 0.67, s * 0.175, 0, 0.75, s * 0.2, 0, 0.9, s * 0.2, 0, 1.16, s * 0.2, 0, 1.27, s * 0.18], [0.034, 0.036, 0.034, 0.033, 0.031, 0.022], 0.72, 1.5); for (const [y, r, c] of [[1, 0.044, trim], [1.13, 0.018, steel], [0.87, 0.018, steel]]) cap(c, [0, y, s * 0.225], [0, 0, s], r, 0.6); groove(0.011, [0, 0, s], 0, 0.76, s * 0.227, 0, 0.84, s * 0.227); rim([0, 1, 0], 0, 1.27, s * 0.16, 0, 1.27, s * 0.2); });
    part(0, 1, 0, (o, t, s, k) => { o.rz = clamp(k * 0.22, -0.12, 0.12) + 0.008 * sin(t * 0.7); });
    both((s) => {
      spin(ends(blend(steel, dark, 0.6), 0.34, 1), [0, 1, 0], [s, 0, 0], [0.145, 0, 0.145, 0.075, R * 0.82, 0.095, R * 0.93, 0.125, R * 0.93, 0.15, R * 0.86, 0.156, R * 0.86, 0.178, R * 0.95, 0.184, R, 0.3, R * 1.09, 0.352, R * 1.09, 0.385, R * 0.98, l, R * 0.7, l, R * 0.66, 0.392, 0, 0.392], 14); cap(trim, [s * 0.392, 1, 0], [s, 0, 0], 0.06, 0.3);
      groove(0.0115, null, ...hoop(s * 0.167, 1, R * 0.875)); rim([0, 0.9, 0], ...hoop(s * 0.37, 1, R * 1.09, 1.5, 8)); each(n, (i) => { const a = (i - (n - 1) / 2) * 0.17; rod(i % 4 === 3 ? trim : black, pairs([0.215, R * 0.967, 0.28, R * 0.99]).flatMap(([x, r]) => [s * x, 1 + sin(a) * r, cos(a) * r]), 0.005, 4); });
    });
  },
  // a drum full of holes with loose iron balls in it, as in a mill. They roll, and arrive after the blow
  sieve() {
    const R = 0.204, l = 0.3, w = Math.tan(PI / 8) * R; hold(0.766); part(0, 1, 0, (o, t, s, k) => { o.rx = 0.12 * sin(t * 0.35) + k * 0.5; }); rod(black, [-l, 1, 0, l, 1, 0], 0.05);
    each(8, (i) => both((s) => at(0, 1, 0, i / 8 * TAU, 0, 0, () => { const a = s < 0 ? -l : 0.055, b = a + 0.245; slab(worn(i % 3 ? body : blend(body, dark, 0.4), 0.34), [a, -w, b, -w, b, w, a, w], { t: 0.014, z: R, bev: 0.003, holes: each(3, (c) => hole(a + 0.0817 * (c + 0.5), c & 1 ? 0.01 : -0.01, 0.034, 6)) }); }))); still();
    both((s) => {
      spin(ends(dark, l + 0.07, 1), [0, 1, 0], [s, 0, 0], [0.08, 0.288, R + 0.022, 0.288, R + 0.036, 0.304, R + 0.036, 0.375, R + 0.012, 0.4, R * 0.72, 0.4, R * 0.68, 0.382, R * 0.3, 0.382, R * 0.26, 0.4, 0, 0.4], 14); each(6, (i) => { const a = i / 6 * TAU + 0.3; cap(trim, [s * 0.382, 1 + cos(a) * R * 0.48, sin(a) * R * 0.48], [s, 0, 0], 0.019, 0.6); }); rim([0, 0.8, 0], ...hoop(s * 0.34, 1, R + 0.036, 1.6, 8));
      for (const a of [-0.7, 0.7]) cap(steel, [0, 1 + sin(a) * 0.238, s * cos(a) * 0.238], [0, sin(a), s * cos(a)], 0.022, 0.6);
    });
    strap(0, 1, R + 0.018); box(trim, 0, 0.756, 0, 0.17, 0.1, 0.2, 0.018); box(trim, 0, 1.25, 0, 0.11, 0.035, 0.12, 0.01);
    [[-0.17, 0.105], [0.15, 0.12], [-0.05, 0.085]].forEach(([x, r], i) => { const y = 1.02 - R + r; part(x, 1, 0, (o, t, s, k) => { o.x = clamp(-k * 0.4 * (1 + 0.2 * i), -0.1, 0.1) + 0.02 * sin(t * 0.4 + i * 2); o.rz = -o.x * 2; }); m.push().translate(x, y, 0).ball(r, { detail: 1, ...blend(trim, iron, 0.3) }).pop(); seam(r * 0.85, 0.022, x - r * 0.6, y + 0.03, x, y, x + r * 0.6, y + 0.03); });
  },
  // samples drilled out of seven worlds, strapped together
  rods() {
    const q = 0.083, EARTH = ['#7C7566', '#5C463A', '#8E866F', '#3C4547', '#7A5A42', '#55594F', '#9A917C'].map((c) => brush(hex(c), 0.18, 0)); hold(0.77);
    EARTH.forEach((c, i) => {
      const a = i / 6 * TAU + PI / 6, r = i < 6 ? q * 2.02 : 0, u = sin(a), v = cos(a), y = 1 + u * r, z = v * r, l = 0.36 + 0.045 * sin(i * 2.7), band = (k, x0, x1, r0 = q * 0.985, r1 = r0) => spin(k, [0, y, z], [1, 0, 0], [r0, x0, r1, x1], 9);
      part(0, y, z, (o, t, s, k) => { o.x = (0.028 * sin(i * 2.4) + 0.004 * sin(t * 0.7 + i * 1.9)) * (1 - s) + clamp(-k * 0.14 * (0.6 + 0.4 * sin(i * 1.7)), -0.06, 0.06); }); both((s) => spin(blend(c, black, 0.55), [0, y, z], [s, 0, 0], [q * 0.985, l - 0.012, q * 0.88, l, 0, l], 9));
      for (let x = 0.012 - l, to; x < l - 0.013; x = to) { to = min(x + rnd.range(0.03, 0.105), l - 0.012); const h = rnd.next(); band(to - x < 0.045 ? blend(c, black, 0.55) : h > 0.8 ? blend(c, EARTH[(i + 3) % 7], 0.7) : blend(c, h > 0.4 ? black : edge, 0.13), x, to); }
      if (i % 3 === 0 && n > 4) band(trim, l * 0.55, l * 0.55 + 0.024, q * 1.015); if (i < 6) for (const x of [-0.33, 0.21]) groove(0.01, [0, u, v], x, y + u * q, z + v * q, x + 0.11, y + u * q, z + v * q); if (u > 0.3 && r) for (const x of [-l, 0.2]) rim([0, 1, 0], x, y + q * 0.97, z, x + l - 0.2, y + q * 0.97, z);
    }); still();
    for (const x of [-0.15, 0.15]) { at(0, 1, 0, -PI / 6, 0, 0, () => strap(x, 0, 0.259, PI, 12, 0.945)); nut(trim, x, 1, 0.257, 0.024, 0.7); box(trim, x, 1.28, 0, 0.085, 0.04, 0.09, 0.01); } box(iron, 0, 0.729, 0, 0.42, 0.064, 0.17, 0.014); box(trim, 0, 0.691, 0, 0.14, 0.09, 0.18, 0.016);
  },
  // a boulder of dark crystal, held by two iron straps with screws
  slab() {
    hold(0.79); part(0, 1, 0, (o, t, s, k) => { o.x = -k * 0.02; o.y = -0.004 * s; });
    const X = [-0.45, -0.37, -0.2, 0.02, 0.22, 0.38, 0.46], K = [0.42, 0.84, 1.03, 0.96, 1.05, 0.8, 0.36], rows = X.map((x, j) => each(7, (i) => { const a = i / 7 * TAU + 0.25 + 0.12 * sin(j * 1.3), q = K[j] * (1 + 0.06 * g) * (0.205 + 0.026 * sin(i * 2.4 + j * 0.9)); return [x + 0.035 * sin(i * 1.9 + j), 1 + cos(a) * q, sin(a) * q * 0.98]; })), shut = (R, s) => R.map(() => [R[0][0] + s * 0.02, 1, 0]); facets([shut(rows[0], -1), ...rows, shut(rows[6], 1)]);
    each(floor(n / 2), (i) => at([0.28, -0.3, 0.34, -0.22, 0.2, -0.36][i], 1, 0, [0.5, -0.4, -0.9, 0.9, -0.2, 0.3][i], 0, 0, () => bud(0, 0.17, [-0.5, 0.45, -0.8, 0.2, -0.15, 0.8][i], 0.1 + 0.018 * i, 0.03)));
    seam(0.2, 0.0085, -0.34, 0.95, -0.24, 1.06, -0.19, 0.98); seam(0.2, 0.0085, 0, 1.05, 0.05, 0.95, 0, 0.89); seam(0.2, 0.0085, 0.2, 1.03, 0.3, 0.95, 0.38, 1.04); both((s) => rim([s * 0.5, 1, 0], s * 0.2, 1.2, -0.05, s * 0.36, 1.17, 0.02, s * 0.45, 1.08, 0.05)); rim([0, 1, 0.3], -0.07, 1.19, 0.06, 0.08, 1.19, 0.06);
    both((s) => { const x = s * 0.13; part(x, 0.76, 0, (o, t, v) => { o.rz = -s * (0.03 * (1 - v) + 0.004 * sin(t * 0.8)); }); strap(x, 1, 0.238, 0.86 * PI, 10); box(trim, x, 1.27, 0, 0.095, 0.05, 0.085, 0.01); cap(steel, [x, 1.294, 0], [0, 1, 0], 0.03, 0.9); nut(trim, x, 1, 0.25, 0.026, 0.6); });
    still(); box(iron, 0, 0.755, 0, 0.4, 0.068, 0.14, 0.014); box(trim, 0, 0.71, 0, 0.15, 0.1, 0.17, 0.016);
  },
  // a press: a block, and a ram on four columns that strikes once more after the blow
  rule() {
    const h = 0.205, d = 0.18, plate = worn(body, 0.24); hold(0.83); beam(ends(blend(dark, iron, 0.55), 0.36), 1, 0.05, [-0.44, 0.155, 0.135, -0.4, 0.19, 0.168, -0.37, h, d, -0.02, h, d, 0, 0.185, 0.16]);
    box(dark, -0.15, 1.215, 0, 0.3, 0.1, 0.18, 0.018); box(iron, 0, 0.795, 0, 0.2, 0.11, 0.2, 0.018); beam(iron, 1, 0.03, [-0.02, 0.17, 0.15, 0.035, 0.17, 0.15]);
    box(plate, -0.19, 0.918, d, 0.36, 0.13, 0.008, 0.003); each(17, (i) => { const x = -0.35 + i * 0.02; line(black, d + 0.004, 0.006, x, 0.857, x, i % 4 ? 0.891 : 0.927); }); box(iron, -0.2, 1.061, d, 0.2, 0.1, 0.02); each(5, (i) => line(black, d + 0.01, 0.014, -0.27 + i * 0.034, 1.027, -0.27 + i * 0.034, 1.095));
    seam(d + 0.01, 0.014, -0.27, 1.061, -0.13, 1.061); seam(d, 0.008, -0.34, 0.959, -0.05, 0.959); for (const [x, y] of [[-0.33, 1.127], [-0.05, 1.127], [-0.05, 0.857]]) nut(trim, x, y, d, 0.018); lamp([-0.43, 1.092, 0], [-1, 0.2, 0], 0.017);
    const push = (o, t, s, k) => { o.x = -0.035 * (1 - s) + 0.11 * s + k * 0.05 + 0.002 * sin(t); }, ram = part(0.2, 1, 0, push); beam(ends(blend(steel, dark, 0.3), 0.24), 1, 0.045, [0.17, h - 0.03, d - 0.03, 0.185, h + 0.006, d + 0.006, 0.27, h + 0.006, d + 0.006, 0.3, h - 0.02, d - 0.02]); both((s) => rim([1, 0, s * 0.5], 0.3, 1.14, s * 0.14, 0.3, 0.86, s * 0.14));
    for (const y of [0.885, 1.115]) for (const z of [-0.105, 0.105]) { use(ram); rod(steel, [-0.08, y, z, 0.18, y, z], 0.021, 7); still(); spin(trim, [0, y, z], [1, 0, 0], [0.034, 0.02, 0.034, 0.055, 0.02, 0.055]); }
    // the crossed bars between them open as it goes
    both((q) => both((s) => { part(0.105, 1, q * 0.15, (o, t, v, k) => { push(o, t, v, k); o.rz = s * Math.acos(clamp((0.15 + o.x) * 2.87, 0.1, 0.99)); o.x /= 2; }); slab(worn(s > 0 ? trim : dark, 0.3), [0.015, 0.984, 0.195, 0.984, 0.195, 1.016, 0.015, 1.016], { t: 0.014, z: q * (0.146 + s * 0.008), bev: 0.003 }); if (s > 0) cap(steel, [0.105, 1, q * 0.161], [0, 0, q], 0.018, 0.6); }));
  },
  // a weight hung on springs and cables in a forged frame: the frame stops, the weight comes after
  wire() {
    const X = 0.39, Y = 0.235, q = 0.191, h = 0.155, d = 0.196; hold(0.765);
    both((s) => {
      flat(worn(body, 0.32), pairs([0, -Y, 0.242, -Y, 0.359, -0.165, X, -0.07, X, 0.07, 0.359, 0.165, 0.242, Y, 0, Y]).flatMap(([x, y]) => [s * x, 1 + y, 0]), 0.036, 1, 1); beam(ends(blend(steel, dark, 0.5), X + 0.05), 1, 0.035, [X, 0.1, 0.1, X + 0.02, 0.145, 0.14, X + 0.085, 0.145, 0.14, X + 0.1, 0.13, 0.125], s);
      at(s * 0.242, 1 + Y, 0, 0, 0, PI / 2, () => ring(trim, 0, 0.05, 0.04));
    });
    box(worn(trim, 0.35), 0, 1 - Y, 0, 0.13, 0.095, 0.11, 0.014); box(worn(trim, 0.35), 0, 1 + Y, 0, 0.09, 0.09, 0.09, 0.012);
    const swing = (k) => clamp(-k * 0.17, -0.07, 0.07); part(0, 1, 0, (o, t, s, k) => { o.x = swing(k); o.y = 0.005 * sin(t * 0.9) + abs(k) * 0.02; o.rz = k * 0.16 + 0.01 * sin(t * 0.8); });
    both((s) => { beam(ends(blend(steel, iron, 0.5), q * 0.82), 1, 0.045, [0, h - 0.018, d - 0.018, 0.045, h - 0.018, d - 0.018, 0.05, h, d, q - 0.02, h, d, q, h - 0.02, d - 0.02], s); score(d, 0.008, s * 0.118, 0.915, s * 0.118, 1.085); seam(d - 0.017, 0.009, s * 0.045, 0.876, s * 0.045, 1.124); }); nut(trim, 0, 1, d - 0.018, 0.05, 0.4);
    both((s) => { for (const y of [-1, 1]) for (const z of n > 5 ? [-0.1, 0.1] : [0]) rod(edge, [s * q * 0.75, 1 + y * 0.149, z, s * 0.257, 1 + y * 0.228, z * 0.2], 0.0085, 5); });
    both((s) => { part(s * X, 1, 0, (o, t, v, k) => { o.sx = 1 - s * swing(k) / 0.2; }); rod(trim, each(31, (i, k) => [s * lerp(q * 0.98, X - 0.02, k), 1 + cos(i / 6 * TAU) * 0.062, sin(i / 6 * TAU) * 0.062]).flat(), 0.0075, 4); });
  },
};

// ---------------------------------------------------------------- the elements, as matter on the seams and rims
const FIRE = [1, 0.26, 0.045], RIME = brush(hex('#DCE8EC'), 0.55), FROST = brush(hex('#A9C3CE'), 0.4), ACID = brush(hex('#8D9A2C'), 1, 0, 0.05), WET = brush(hex('#5C6B1C'), 1), CHINA = brush(hex('#D9D3C4'), 0.75), ARC = brush([0.72, 0.8, 1], 0, 0, 2.2);
const on = (p, d, k) => p.map((v, i) => v + d[i] * k), along = (P, k) => { const f = k * (P.length - 1), i = min(P.length - 2, floor(f)); return P[i].map((v, j) => lerp(v, P[i + 1][j], f - i)); };
// no more than `lines` of them, and on all of these together no more than `most` things about `step` apart: f(line, how many, which way out from p)
function deal(L, lines, step, most, f) {
  const s = Math.ceil(L.length / lines), Q = L.filter((_, i) => (i >> 1) % s === 0).map((q) => ({ ...q, P: pairs(q.P, 3) })), N = Q.map(({ P }) => P.reduce((a, p, i) => a + (i && hypot(...p.map((v, j) => v - P[i - 1][j]))), 0) / step), k = min(1, most / N.reduce((a, b) => a + b, 1e-6));
  Q.forEach((q, i) => { use(q.b); f(q, max(2, round(N[i] * k)), (p) => { if (q.out) return q.out; const l = hypot(p[1] - 1, p[2]) || 1; return [0, (p[1] - 1) / l, p[2] / l]; }); });
}
const MATTER = {
  // embers lying in the seams on a bed of soot, not all of them alight
  fire(big, k) { deal(seams, 14, 0.017 * big, 84, ({ P, w }, N, out) => { m.tube(P, w * 1.9, { sides: 4, cap: false, ...black }); each(N, (i) => { const h = rnd.next(), p = along(P, clamp((i + 0.5 + rnd.range(-0.3, 0.3)) / N, 0, 1)), glow = h > 0.72 - 0.35 * k ? 1.25 : h > 0.3 ? 0.5 : 0.12, r = w * rnd.range(1.6, 2.7); m.push().translate(...on(p, out(p), w * 0.7)).rotateZ(h * 6).rotateX(h * 9).lathe([[0, -r], [r, 0], [0, r]], { sides: 4, ...brush(mix(FIRE, amber.color, glow > 1 ? 0.4 : 0), 0, 0, glow) }).pop(); }); }); },
  // rime, grown against the wind: long crystals among short ones
  ice(big, k) { deal(rims, 12, 0.021 * big, 60, ({ P, out }, N) => { m.tube(P.map((p) => on(p, out, -0.002)), P.map(() => 0.0062 * big * rnd.range(0.8, 1.3)), { sides: 4, cap: false, ...FROST }); each(N, (i) => { const h = 0.019 * big * k * (0.8 + 2.6 * rnd.next() ** 3); spin(blend(RIME, FROST, rnd.next() * 0.6), along(P, (i + rnd.next()) / N), [out[0] + rnd.range(-0.5, 0.5), out[1] + rnd.range(-0.15, 0.75), out[2] + rnd.range(-0.6, 0.6)], [h * 0.34, -0.004, h * 0.38, h * 0.9, 0, h * 2.5], 4); }); }); },
  // a wet film that gathers in beads
  acid(big, k) { deal(rims, 10, 0.016 * big, 66, ({ P, out }, N) => { const f = rnd.next() * 9, R = each(N + 1, (i) => big * (0.0044 + 0.0062 * k * max(0, sin(i * 1.9 + f) * sin(i * 0.73 + f * 2)))); m.tube(R.map((r, i) => on(along(P, i / N), out, r - 0.004)), R, { sides: 5, cap: false, ...ACID, color: (u) => mix(WET.color, ACID.color, 0.5 + 0.5 * sin(u * TAU)) }); each(N / 6, () => { const h = big * rnd.range(0.006, 0.0105) * (0.7 + 0.5 * k); m.push().translate(...on(along(P, rnd.next()), out, h * 0.9)).scale(h, h * 1.5, h).ball(1, { detail: 0, ...ACID }).pop(); }); }); },
  // china knobs in pairs, and now and then a thin arc between two of them
  shock(big) {
    const u = big * 0.9, G = []; for (const s of [1, -1]) { const L = seams.filter((q) => q.out?.[2] * s > 0), step = Math.ceil(L.length / 3); L.forEach((a, i) => { if (i % step) return; const b = L[i + 1] || a, p = along(pairs(a.P, 3), 0.75), q = along(pairs(b.P, 3), 0.2), l = hypot(q[0] - p[0], q[1] - p[1]), f = clamp(1, 0.1 * big / l, 0.2 * big / l); G.push([p, on(p, on(q, p, -1), f), a.b, f < 1 ? a.b : b.b, s]); }); }
    for (const [p, q, a, b, s] of G) [[a, p], [b, q]].forEach(([id, at_]) => { use(id); spin(CHINA, at_, [0, 0, s], [0.0105, -0.003, 0.0105, 0.004, 0.006, 0.0065, 0.0095, 0.012, 0, 0.0185].map((v) => v * u), 6); });
    each(3, (a) => { part(0, 0, 0, (o, t, s) => { o.sx = o.sz = floor(t * 14 + a * 5) * 2654435761 % 97 > 60 - 29 * s ? 1 : 0; }); G.forEach(([p, q, , , s], i) => { if (i % 3 === a) m.tube(each(7, (j, k) => { const e = sin(k * PI) * u; return on(on(p, on(q, p, -1), k), [rnd.range(-0.012, 0.012), rnd.range(-0.012, 0.012), s * rnd.range(0, 0.024)], e).map((v, c) => (c > 1 ? v + s * 0.018 * u : v)); }), each(7, (j) => (0.0026 + 0.0012 * (j & 1)) * u), { sides: 3, cap: false, ...ARC }); }); });
  },
};

// ---------------------------------------------------------------- the list: colors of body, edge and trim, how the body shines, how heavy the hammer is
export const LOOKS = [
  { id: 'plates', name: 'Plated', line: 'Plates that hang apart and slam shut in a blow', colors: ['#2C4647', '#9EA29B', '#6B3422'], gloss: 0.45, heavy: 0.88 },
  { id: 'stone', name: 'Monolith', line: 'Cut from one stone, with a mark for every step', colors: ['#757B6E', '#9A4A2A', '#463629'], gloss: 0.12, heavy: 1 },
  { id: 'ferro', name: 'Ferrofluid', line: 'Black water on a magnet, it rises in spikes', colors: ['#98948A', '#4C5266', '#6E3B22'], gloss: 0.5, heavy: 0.86 },
  { id: 'graft', name: 'Carapace', line: 'Shells of beasts, tied on a machine', colors: ['#3A2A30', '#BFAE8C', '#6A4C3A'], gloss: 0.6, heavy: 0.8 },
  { id: 'ring', name: 'Rings', line: 'Old metal rings that turn', colors: ['#47422F', '#A3946C', '#2A4147'], gloss: 0.55, heavy: 0.95 },
  { id: 'fork', name: 'Resonator', line: 'Two steel arms that shake when they hit', colors: ['#313B4D', '#8C959D', '#6F572A'], gloss: 0.6, heavy: 0.94 },
  { id: 'sieve', name: 'Skeletal', line: 'Full of holes, with parts that move inside', colors: ['#454E51', '#9BA09E', '#6B3420'], gloss: 0.5, heavy: 0.85 },
  { id: 'rods', name: 'Piston', line: 'Long pipes side by side, they slide in a blow', colors: ['#3F4B45', '#979D93', '#6F5427'], gloss: 0.55, heavy: 0.93 },
  { id: 'slab', name: 'Obsidian', line: 'A large dark crystal held by iron', colors: ['#232A33', '#7A929E', '#6A5529'], gloss: 0.91, heavy: 0.92 },
  { id: 'rule', name: 'Foldout', line: 'Steel bars on pins, they open in a blow', colors: ['#99917D', '#C4BDAA', '#6A5429'], gloss: 0.35, heavy: 0.9 },
  { id: 'wire', name: 'Tensioned', line: 'Wire pulled tight in a steel frame', colors: ['#39433A', '#B0AD9F', '#734A28'], gloss: 0.45, heavy: 0.82 },
];

const DETAIL = {      // the matter's own grain, in the thing's own place, so that no face is one flat color; and where paint has gone (kit.js sway): down to the steel, with a dark rim round it
  parsV: 'varying vec3 vMine; varying float vWorn;', vert: 'vMine = position; vWorn = vMat.y; vMat.y = 0.0;', parsF: 'varying vec3 vMine; varying float vWorn; uniform vec3 uEl; uniform float uHead;',
  frag: `if (glow < 0.02) { float a_ = texture(tNoise, vMine * vec3(1.9, 0.75, 1.9)).g, b_ = texture(tNoise, vMine * vec3(6.3, 3.1, 6.3) + 0.31).g; alb *= 1.0 + (1.0 - 0.6 * gloss) * (0.5 * (a_ - 0.5) + 0.34 * (b_ - 0.5));
    if (vWorn > 0.01) { float c_ = texture(tNoise, vMine * 0.83 + 0.17).g * 0.55 + a_ * 0.25 + b_ * 0.2, e_ = vWorn * 0.62 + 0.09 - c_, on = smoothstep(0.0, 0.018, e_), rim_ = smoothstep(-0.035, -0.004, e_) * (1.0 - on); alb = mix(alb * (1.0 - 0.42 * rim_), vec3(0.115, 0.12, 0.125) * (0.5 + 1.0 * b_), on * 0.86); gloss = mix(gloss, 0.72, on); }
    float el = (uEl.x + uEl.y + uEl.z) * smoothstep(uHead - 0.12, uHead + 0.1, vMine.y); if (el > 0.0) { float d_ = texture(tNoise, vMine * vec3(1.3, 0.7, 1.3) + 0.53).g * 0.6 + b_ * 0.4;
      if (uEl.x > 0.0) { float k = smoothstep(0.40, 0.66, d_) * el; alb *= 1.0 - 0.72 * k; gloss *= 1.0 - k; }                                                                    /* soot */
      if (uEl.y > 0.0) { float k = smoothstep(0.47, 0.58, d_ + 0.12 * N.y) * el; alb = mix(alb, vec3(0.60, 0.70, 0.76) * (0.8 + 0.4 * b_), 0.82 * k); gloss = mix(gloss, 0.3, k); }    /* hoar frost */
      if (uEl.z > 0.0) { float k = smoothstep(0.46, 0.52, d_) * el, r = smoothstep(0.43, 0.47, d_) * (1.0 - k); alb = mix(alb * (1.0 - 0.5 * r * el), vec3(0.115, 0.14, 0.024), 0.62 * k); gloss = mix(gloss, 1.0, k); } } }`,      /* wet, eaten */
};

// ---------------------------------------------------------------- shapes and materials, one for all that are alike
const shapes = new Map(), stuffs = new Map(), tame = (c, l0, l1, k) => { const [l, a, b] = toLab(c), s = hypot(a, b); return shift(c, { l: clamp(l, l0, l1) - l, c: min(1, k / (s || 1)) }); };
const stuff = (kind, element, up = 0) => { const key = kind + element + up; if (!stuffs.has(key)) stuffs.set(key, lit({ name: 'tool', extra: DETAIL, uniforms: { uEl: { value: new THREE.Vector3(...['fire', 'ice', 'acid'].map((e) => (e === element ? 0.85 : 0))) }, uHead: { value: up + (KIND[kind] ? KIND[kind].from : kind === 'maul' ? 0.72 : kind === 'lance' ? 0.95 : 0.2) } } })); return stuffs.get(key); };
// ---- three parts (craft/trio.js): only the top of what was made is kept, set on a middle of its own, with a bottom of its own (fight/limbs.js). kind: how it is held and moved in the end, not as what its top was made. only: one part by itself, for a picture
const CUT = { blade: 0.095, lance: 0.86, maul: 0.74, axe: 0.66, scythe: 1, claws: -9, saw: 0.235, whip: 0.125 }, REAR = { claws: 0.03 };
function paint(G) { const L = LOOKS[0]; gene = G?.hide ? G : null; body = brush(hex(L.colors[0]), L.gloss); edge = brush(hex(L.colors[1]), 0.65); trim = gene ? brush(tame(gene.glow, 0.3, 0.52, 0.075), 0.5) : brush(hex(L.colors[2]), 0.65); dark = brush(shift(body.color, { l: -0.1, c: 0.9 }), L.gloss); ink = { ...blend(edge, black, 0.82), mat: { gloss: 1 } }; cord = blend(trim, RED, 0.4); }
function join(S, was, kind, t, only) {
  const like = KIND[kind]?.like || { staff: 'lance', wand: 'blade' }[kind] || kind, long = partSay(t.mid).long, y1 = (like === 'lance' ? 0.13 : like === 'maul' ? 0.1 : 0.085) + long, cut = CUT[was], root = REAR[was] ?? cut, up = y1 - root, L = [], small = was === 'blade' && long > 0.45 ? 0.74 : 1, lift = (y) => root + (y - root) * small + up; for (let i = 0; i < m.count; i += 3) if (only && only !== 'top' || (m.pos[i * 3 + 1] + m.pos[i * 3 + 4] + m.pos[i * 3 + 7]) / 3 < cut) L.push([i, i + 3]); m.drop(L);
  const D = new THREE.Matrix4().makeTranslation(0, up, 0), B = new THREE.Matrix4().makeTranslation(0, -up, 0); for (let i = 1; i < m.pos.length; i += 3) m.pos[i] = lift(m.pos[i]); for (const b of bones.slice(1)) { b.p = [b.p[0], lift(b.p[1]), b.p[2]]; if (b.E) { b.E = D.clone().multiply(b.E).multiply(B); b.I = D.clone().multiply(b.I).multiply(B); } } S.far = [S.far[0], lift(S.far[1]), S.far[2]]; if (S.lash) S.lash = { ...S.lash, y: S.lash.y + up };
  if ((!only || only === 'top') && (was === 'lance' || was === 'maul')) { still(); post(worn(iron, 0.3), was === 'lance' ? [0.014, y1, 0.014, y1 + 0.17] : [0.027, y1, 0.027, y1 + 0.09], 8); } S.half = 0; for (let i = 0; i < m.pos.length; i += 3) S.half = max(S.half, abs(m.pos[i])); if (only !== 'top') { seams = []; rims = []; if (only !== 'low') { paint(partSay(t.mid)); middle(partSay(t.mid), like, y1); } if (only !== 'mid') { paint(partSay(t.low)); bottom(partSay(t.low), like); } } low = foot3(like) - 0.2; S.up = up; S.weight = KIND[kind]?.weight ?? { maul: 0.9, lance: 0.42 }[like] ?? 0.2;
}
function forge(kind, look, element, steps, tints, grown, mods, own, t = null) {
  const X = KIND[kind], L = LOOKS.find((l) => l.id === look) || LOOKS[0], paid = (i, ...range) => { const c = tints?.[i]; return c ? tame(shift(c.tint || c, { l: i === 1 ? -0.04 : -0.08 }), ...range) : hex(L.colors[i]); }, c = paid(0, 0.26, 0.56, 0.05);
  gene = own; m = new Mesher(); n = steps; low = -0.13; g = (n - 1) / 11; lance = (X?.like || kind) === 'lance'; maul = (X?.like || kind) === 'maul'; rnd = new Rng(hashStr(L.id + kind), 'look'); bones = []; seams = []; rims = [];
  body = brush(c, L.gloss); edge = brush(paid(1, 0.5, 0.76, 0.04), 0.65); trim = brush(paid(2, 0.26, 0.56, 0.05), L.gloss < 0.2 ? 0.1 : 0.65); if (own) trim = brush(tame(own.glow, 0.3, 0.52, 0.075), 0.5); dark = brush(shift(c, { l: -0.045 - 0.13 * smooth(0.3, 0.6, toLab(c)[0]), c: 0.9 }), L.gloss); ink = { ...blend(edge, black, 0.82), mat: { gloss: 1 } }; cord = blend(trim, RED, 0.4);
  past = tints?.past?.length ? tints.past.map((q) => tame(q.tint || q, 0.2, 0.88, 0.1)) : [trim, steel, body, edge, iron, trim, edge].map((q) => q.color); part(0, 0, 0); if (X) X.make(); else (grown ? HEAD[grown] : (maul ? HAMMERS : BLADES)[L.id])(); const from = X ? X.from : maul ? 0.74 : 0.86; if (gene) extras(kind, from); if (mods) organs(kind, mods); if (X) maul = lance = false;
  // with every step all of it grows about its root: the first is a makeshift, the last stands there
  const P = m.pos, y0 = lance ? 0.6 : 0.1, wide = maul || X ? 0.86 + 0.2 * g : 0.8 + 0.34 * g, grow = (q, i) => { const y = q[i + 1]; if (t && t.only && t.only !== 'top') return; if (X) { if (y >= X.from) { q[i] *= wide; q[i + 2] *= wide; q[i + 1] = X.lash ? y : X.mid + (y - X.mid) * wide; } return; } if (y < (maul ? 0.62 : y0)) return; const w = maul ? wide : lerp(1, wide, min(1, (y - y0) / 0.1)); q[i] *= w; q[i + 2] *= w; q[i + 1] = maul ? 1 + (y - 1) * (y < 0.7 ? 1 : wide) : y0 + (y - y0) * (0.94 + 0.1 * g); };
  const bend = gene && bent(kind, from), all = [P, ...bones.map((b) => b.p), ...[...seams, ...rims].map((s) => s.P)]; for (const q of all) for (let i = 0; i < q.length; i += 3) { if (bend) bend(q, i); grow(q, i); }
  let end = 1, half = 0; for (let i = 1; i < P.length; i += 3) { if (P[i] > P[end]) end = i; if (maul) half = max(half, abs(P[i - 1])); } const S = { users: 0, bones, half, length: P[end] - low, far: maul ? [0, 1, 0] : P.slice(end - 1, end + 2), farOn: maul ? 0 : m.bone[(end - 1) / 3], weight: X ? X.weight : maul ? min(1, L.heavy + 0.05 * g) : lance ? 0.42 : 0.18, material: stuff(kind, element) }; if (X) { if (!X.lash) { S.far = X.far.slice(); bend?.(S.far, 0); grow(S.far, 0); S.farOn = 0; } S.lash = X.lash; }
  if (element && (!t?.only || t.only === 'top')) MATTER[element](maul ? 2 : X && !X.lash && kind !== 'claws' ? 1.4 : 1, 0.55 + 0.45 * g); const sharp = gene?.hide === 'crystal'; if (t) { join(S, kind, t.kind, t, t.only); S.material = stuff(kind, element, Math.round(S.up * 20) / 20); } S.geometry = m.build({ crease: sharp ? 16 : 34 }); S.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), t ? 2 : 1.6); m = gene = null; return S;
}

const REST = 1.23, HANDS = { blade: [0.36], lance: [0.62, 0.4], maul: [1, -0.37] };      // how far it is turned at rest; where the weight sits, and the left hand
const M = new THREE.Matrix4(), E = new THREE.Euler(), V = new THREE.Vector3(), PB = new THREE.Vector3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
export function makeWeapon(kind, look, { element = null, steps = 1, tints = null, head: grown = null, mods = null, trio = null, only = '' } = {}) {
  if (trio) return threefold(kind, trio, element, only);
  return shown(kind, look, element, steps, tints, grown, mods, null); }
const threefold = (kind, t, element, only) => { const P = partSay(t.top); const ids = [t.top, t.mid, t.low]; t = { ...t, top: shapeOf(t.top) }; const b = t.top.split(/[.|]/)[0]; return shown(kind, P.look || 'plates', element, 7, null, t.top.includes('|') || KIND[NATIVE[sortOf(t.top)]] || HEAD[b] ? t.top : null, null, { top: t.top, mid: t.mid, low: t.low, kind, only, ids }); };
// splinters in the color of the part, on two rings that lean against each other. i: 0 top, 1 middle, 2 bottom; y1: where the top begins
function haloOf(p, i, y1, geo, object) {
  geo.computeBoundingBox(); const b = geo.boundingBox, y = i === 0 ? lerp(y1, b.max.y, 0.4) : i === 1 ? (0.16 + y1) / 2 : b.min.y + 0.05, R = i === 0 ? clamp((b.max.x - b.min.x) * 0.55, 0.17, 0.4) : i === 1 ? 0.13 : 0.12, h = i === 0 ? clamp((b.max.y - y1) * 0.3, 0.05, 0.4) : i === 1 ? (y1 - 0.16) * 0.36 : 0.04, L = [], N = i === 0 ? 7 : 5; let t = 0;
  const g = Math.max(...p.glow, 0.01), chip = new Mesher().paint(p.glow.map((c) => 0.08 + 0.92 * c / g), { glow: 1.5 }).lathe([[0, -1], [0.34, -0.1], [0.3, 0.2], [0, 1]], { sides: 4 }).build({ crease: 10 }); const M = lit({ name: 'legend', glow: 1.4 });
  for (let k = 0; k < N; k++) { const m_ = new THREE.Mesh(chip, M), s = 0.018 + 0.012 * ((k * 7) % 5) / 4; m_.scale.set(s, s * 2.2, s); m_.frustumCulled = false; object.add(m_); L.push(m_); }
  const go = (dt) => { t += dt; L.forEach((m_, k) => { const a = k / N * TAU + t * (k % 2 ? 0.9 : -0.6), r_ = R * (1 + 0.12 * Math.sin(t * 1.7 + k)); m_.position.set(Math.sin(a) * r_, y + h * Math.sin(t * 0.8 + k * 2.4), Math.cos(a) * r_); m_.rotation.set(0.4 * Math.sin(t + k), a, 0.5 * Math.cos(t * 0.7 + k)); }); }; go(0); go.off = () => { M.dispose(); chip.dispose(); }; return go;
}
function shown(kind, look, element, steps, tints, grown, mods, t) {
  const made_ = t ? NATIVE[sortOf(t.top)] : kind, X = KIND[kind], rest = X ? X.rest : REST, own = partOf(grown); grown = baseOf(grown); grown = (made_ === 'maul' && (grown === 'claw' || grown === 'door')) || (made_ === 'lance' && (grown === 'spike' || grown === 'sting')) ? grown : null; mods = mods?.length ? mods.slice(0, 4) : null;
  steps = clamp(round(steps), 1, 12); const key = JSON.stringify([kind, look, element, steps, tints, tints?.past, grown, mods, own?.id, t]); if (!shapes.has(key)) shapes.set(key, forge(made_, look, element, steps, tints, grown, mods, own, t)); const S = shapes.get(key), B = S.bones, N = B.length; S.users++;
  const sk = new THREE.Skeleton(B.map(() => new THREE.Bone()), B.map(() => new THREE.Matrix4())), mesh = new THREE.SkinnedMesh(S.geometry, S.material), object = new THREE.Group(), world = B.map(() => new THREE.Matrix4()), tip = [...S.far]; sk.update = () => {}; sk.computeBoneTexture();
  mesh.bindMode = THREE.DetachedBindMode; mesh.skeleton = sk; mesh.bindMatrix.identity(); mesh.bindMatrixInverse.identity(); mesh.frustumCulled = false; cast(mesh); object.name = `weapon ${look} ${kind}`; object.add(mesh);
  // only a legendary part shines by itself, and pieces of it go round it
  const at_ = t ? t.ids.findIndex((id, i) => partSay(id).legend && (!t.only || t.only === ['top', 'mid', 'low'][i])) : -1, halo = at_ < 0 ? null : haloOf(partSay(t.ids[at_]), at_, partSay(t.mid).long + 0.12, S.geometry, object);
  const A = { t: 3, s: 0, k: 0, v: 0, q: 0, a: 0, r: 1, was: 0 }; let turn = rest, bent = null, pull = 1;      // time, speed, a spring and how fast it goes, what still rings, an angle that runs on, drawn, the speed before
  const put = () => {
    for (let i = 1; i < N; i++) {
      const b = B[i], p = b.p, d = b.d, e = M.elements; if (X?.lash && i <= X.lash.n) continue; if (b.twin !== undefined) { world[i].copy(b.E).multiply(world[b.twin]).multiply(b.I).toArray(sk.boneMatrices, i * 16); continue; } b.pose(b, A.t, A.s, A.k, A); M.makeRotationFromEuler(E.set(b.rx, b.ry, b.rz)).scale(V.set(b.sx, 1, b.sz));
      if (d) for (let j = 0; j < 9; j++) { const c = floor(j / 3), r = j % 3; e[c * 4 + r] += (b.long - 1) * d[r] * d[c]; } V.fromArray(p).applyMatrix4(M); M.setPosition(p[0] + b.x - V.x, p[1] + b.y - V.y, p[2] + b.z - V.z);
      world[i].multiplyMatrices(world[b.on], M); world[i].toArray(sk.boneMatrices, i * 16);
    }
    if (X?.lash) hang(); sk.boneTexture.needsUpdate = true; V.fromArray(S.far).applyMatrix4(world[S.farOn]).toArray(tip);
  };
  // the plates of a whip one after the other, each turned from the one before by the shortest way. Nobody has said how it hangs: it goes over in a curve and down
  const hang = () => {
    const { n: N_, y, step } = S.lash, h = step * pull, P = V.set(0, y, 0), q = QA.identity(); let ux = 0, uy = 1, uz = 0, px = 0, py = y, pz = 0;
    for (let i = 0; i < N_; i++) {
      let x, y_, z; if (bent) { x = bent[i * 3]; y_ = bent[i * 3 + 1]; z = bent[i * 3 + 2]; } else { const f = i / (N_ - 1), a = 2.9 * smooth(0.02, 0.62, f) + 0.5 * smooth(0.6, 1, f) * sin(A.t * 0.7 - f * 3) * 0.3 + 0.03 * sin(A.t * 1.1 - i * 0.5); x = sin(a); y_ = cos(a); z = 0.1 * sin(i * 0.5 + A.t * 0.5) * f; } const l = hypot(x, y_, z) || 1; x /= l; y_ /= l; z /= l;
      q.premultiply(QB.setFromUnitVectors(P.set(ux, uy, uz), PB.set(x, y_, z))); const w = world[i + 1], b = B[i + 1].p; w.makeRotationFromQuaternion(q); P.set(b[0], b[1], b[2]).applyMatrix4(w); w.setPosition(px - P.x, py - P.y, pz - P.z); w.toArray(sk.boneMatrices, (i + 1) * 16); px += x * h; py += y_ * h; pz += z * h; ux = x; uy = y_; uz = z;
    }
  };
  const update = (dt, speed = 0, ready = 1, roll = null) => {
    turn += ((roll ?? rest * (1 - A.s)) - turn) * (1 - exp(-dt * 22)); mesh.rotation.y = turn; dt = min(dt, 0.05); speed = clamp(speed, 0, 1); A.t += dt; A.s += (speed - A.s) * (1 - exp(-dt * (speed > A.s ? 26 : 7))); A.r += (ready - A.r) * (1 - exp(-dt * 6)); A.q = max(A.q * exp(-dt * 3.2), speed); A.a += dt * (0.25 + 16 * A.s);
    A.v += (speed - A.was) * 5.5; A.was = speed; for (let i = 0; i < 2; i++) { A.v += (-260 * A.k - 13 * A.v) * dt / 2; A.k = clamp(A.k + A.v * dt / 2, -0.6, 0.6); } if (element === 'fire') S.material.uniforms.uGlow.value = 0.8 + 0.12 * sin(A.t * 2.3) + 0.08 * sin(A.t * 5.1) + 0.35 * A.s; put();
  };
  world[0].toArray(sk.boneMatrices); put(); const N0 = KIND[made_], head = (N0 ? N0.head : HANDS[made_][0]) + (S.up || 0), left = X ? X.left : HANDS[{ staff: 'lance', wand: 'blade' }[kind] || kind][1]; let gone = false;
  return { object, tip, grips: [[0, 0, 0], ...(left ? [[0, left, 0]] : [])], head: [0, head, 0], half: S.half, weight: S.weight, length: S.length, lash: S.lash || null, turns: !!X, bend(D, k = 1) { bent = D; pull = k; }, update: halo ? (dt, ...a) => { halo(dt); update(dt, ...a); } : update, dispose() { if (gone) return; gone = true; halo?.off(); casters.delete(mesh); object.removeFromParent(); sk.dispose(); if (!--S.users) { S.geometry.dispose(); shapes.delete(key); } } };
}

// the pieces, and what is made just now, for fight/heads.js. Only asked for while something is made, so that it does not matter who of the two is read first
export { gene, rims, rnd, bones, along, m, n, body, edge, trim, dark, ink, cord, iron, steel, black, amber, each, pairs, both, brush, blend, worn, use, part, still, seam, groove, rim, at, box, rod, post, spin, cap, nut, ring, wound, slab, hole, shell, LEG, CLAW, strap, rise, grip, foot, hold };
