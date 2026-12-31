// What ordered gear looks like: instruments. Dark machined bodies, pale working parts, one small light deep in a gap, joints that are drums on a pin, and what was
// paid for it as painted parts, never over everything. Pure: same arguments, same model.
//   gearTool(gear) -> { geometry, tip: [x,y,z], grip: [0,0,0], length }      gear: { id, mark, tints } as Craft has it (craft/gear.js)
//     tints: colours of what was paid, linear [r, g, b]. The first paints it; a second one, if there is any, the lesser part. null: its own
//   gearGeometry(id, { mark = 1, tints = null }) -> the same
//   armorParts({ visor, chest, gloves }: { mark, tints } each, or null) -> geometry      the same for the rest of the armor, all in one; null for nothing
//   bootParts(mark, tints) -> { geometry, lift }      both boots in the figure's rest pose, each face on its bone: for SeekerBody._skinned(). lift: how much higher one stands
// Meters. +y runs out past the thumb, +z is where a thing looks. boots, pocket, cooker stand on y = 0; the lamp hangs from the origin; the wing is worn on the back,
// its back to +z; bike (big-model.js), scooter and drive have +z ahead. One mesh, at most 3,000 triangles.
// How it is made: everything is solid(), a closed body through rows of points that turns itself right side out. On it stand: plate (cut along an outline), turn (turned about
// an axis; pin, ram, grip and drum are turned), Shell (eight corners along a line, and armor laid on it), block and slit.
import { ShapeUtils, Vector2 } from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { hex, mix, INK } from '../core/color.js';
import { lerp, clamp, TAU } from '../core/math.js';
import { B as BONE } from '../seeker/rig.js';
import { stuff } from './tool-model.js';
import { bike, jets } from './big-model.js';

const { sin, cos, PI, hypot, abs, max, min } = Math, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], O = [0, 0, 0];
// ---- the one matter of all of it: a colour carries how it takes the light
const of = (c, mat) => Object.assign([...c], { mat }), lamp = (c, glow = 1.8) => of(c, { glow }), M = { gloss: 0.5 }, SOFT = { gloss: 0.12 };
const D = hex('#3d454e'), D2 = hex('#2b3138'), K = of(hex('#101215'), SOFT), P = of(hex('#a3acad'), { gloss: 0.7 }), RUB = of(hex('#1d2024'), SOFT), LIGHT = lamp(INK.core);

const both = (f) => { f(-1); f(1); }, ring = (n, f) => { for (let i = 0; i < n; i++) f((i + 0.5) / n * TAU, i); }, pairs = (L, k = 2) => Array.from({ length: L.length / k }, (_, i) => L.slice(i * k, i * k + k)), mirror = (s, L) => L.map((v, i) => (i & 1 ? v : v * s));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a); return a.map((v) => v / l); }, same = (a, b) => abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) < 1e-7;
const drum = (r, a, b, e = min(r * 0.18, (b - a) * 0.3)) => [r - e, a, r, a + e, r, b - e, r - e, b];

class Bench extends Mesher {
  // rows: rings of points; c: a colour, or one for each step from ring to ring. The ends are shut, by the faces F if it is not simply round; a ring that comes back to its first has none
  solid(rows, c, F = null) {
    let v = 0; const n = rows[0].length, T = [], end = rows.length - 1, C = Array.isArray(c[0]) ? c : null, add = (r, a, b, d) => { if (same(a, b) || same(b, d) || same(a, d)) return; T.push([r, a, b, d]); const q = cross(b, d); v += a[0] * q[0] + a[1] * q[1] + a[2] * q[2]; };
    rows.slice(1).forEach((R, r) => R.forEach((p, i) => { const j = (i + 1) % n, a = rows[r][i], b = rows[r][j]; add(r, a, b, R[j]); add(r, a, R[j], p); }));
    if (!rows[0].every((p, i) => same(p, rows[end][i]))) for (const [r, R, back] of [[0, rows[0], 1], [end - 1, rows[end], 0]]) { const mid = [0, 1, 2].map((k) => R.reduce((s, p) => s + p[k], 0) / n), L = F ? F.map((f) => f.map((i) => R[i])) : R.map((p, i) => [mid, p, R[(i + 1) % n]]); for (const [a, b, d] of L) back ? add(r, a, d, b) : add(r, a, b, d); }
    let was; for (const [r, a, b, d] of T) { const q = C ? C[r] : c; if (q !== was) this.paint(was = q, q.mat || M); v > 0 ? this.tri(a, b, d) : this.tri(a, d, b); } return this;
  }
  at(p, r, f) { this.push().translate(...p); if (r) this.rotateY(r[1]).rotateX(r[0]).rotateZ(r[2]); f(); this.pop(); }
  // cut along L [x, y, x, y, ...], t thick about z = 0, its edges broken by b: less than half of where it is narrowest
  plate(L, t, c, b = min(t * 0.3, 0.008)) {
    L = pairs(L); const n = L.length, h = t / 2; if (ShapeUtils.area(L.map(([x, y]) => ({ x, y }))) < 0) L.reverse(); const N = L.map((p, i) => { const q = L[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]); return [(p[1] - q[1]) / l, (q[0] - p[0]) / l]; });
    const I = L.map((p, i) => { const a = N[(i + n - 1) % n], q = N[i], k = b / max(0.35, 1 + a[0] * q[0] + a[1] * q[1]); return [p[0] + (a[0] + q[0]) * k, p[1] + (a[1] + q[1]) * k]; }), to = (Q, z) => Q.map((p) => [...p, z]), F = ShapeUtils.triangulateShape(I.map((p) => new Vector2(...p)), []);
    return this.solid(b ? [to(I, -h), to(L, b - h), to(L, h - b), to(I, h)] : [to(L, -h), to(L, h)], c, F);
  }
  side(x, L, t, c, b) { this.at([x, 0, 0], [0, -PI / 2, 0], () => this.plate(L, t, c, b)); }      // the same, its outline [z, y, ...], standing along the way one looks
  block(p, [w, h, d], c, r = null, b) { w /= 2; h /= 2; this.at(p, r, () => this.plate([-w, -h, w, -h, w, h, -w, h], d, c, b ?? min(w, h, d) * 0.2)); }
  // a light deep in a gap, on a face that looks along +z
  slit(p, w, h, c = LIGHT, r = null) { this.block(p, [w * 1.35, h * 1.8, 0.004 + h * 0.3], K, r, 0); this.block(p, [w, h, 0.0055 + h * 0.34], c, r, 0); }
  // turned about the line from p along d: L [radius, how far along, ...]
  turn(p, d, L, c, n = 10) { d = unit(d); const u = unit(cross(abs(d[1]) > 0.9 ? Z : Y, d)), v = cross(d, u); return this.solid(pairs(L).map(([r, l]) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * TAU, x = sin(a) * r, y = cos(a) * r; return p.map((q, k) => q + d[k] * l + u[k] * x + v[k] * y); })), c, null); }
  // the joint all of it has: a dark drum, at each end a pale ring with a hole in it
  pin(p, d, r, h, n = 8) { const e = h + r * 0.1; this.turn(p, d, [r * 0.34, -h, r * 0.36, -e, r * 0.72, -e, r * 0.72, -h, r, -h, r, h, r * 0.72, h, r * 0.72, e, r * 0.36, e, r * 0.34, h], [K, P, P, D2, D2, D2, P, P, K], n); }
  bar(a, b, r, c, n = 8) { const d = b.map((v, i) => v - a[i]); this.turn(a, d, [r, 0, r, hypot(...d)], c, n); }
  ram(a, b, r, k = 0.56) { const d = b.map((v, i) => v - a[i]), l = hypot(...d), q = l * k; this.turn(a, d, [r, 0, r, q - r * 0.9, r * 1.22, q - r * 0.9, r * 1.22, q + r * 0.2, r * 0.5, q + r * 0.2, r * 0.5, l], [D, K, K, K, P], 7); }
  // what a hand holds, from its foot at p, l long
  grip(p, d, l, r = 0.0172) { const n = Math.round(l / 0.017), L = drum(r * 1.16, 0, 0.022), C = [D, D, D, K]; for (let i = 0; i <= n * 2; i++) { L.push(r * (i & 1 ? 1.06 : 0.92), lerp(0.022, l, i / n / 2)); C.push(i & 1 ? K : RUB); } this.turn(p, d, L, C, 8); }
}
// a hard body along y (or z, then its front is above): rows [how far along, half width, front, back, corner, ...], low: the corners behind if they are others
const FRONT = [6, 7, 0, 1], BACK = [2, 3, 4, 5], FACE = [7, 0], AFT = [3, 4];
class Shell {
  constructor(m, rows, ax = Y, low = null) { this.m = m; this.R = pairs(rows, 5); this.z = ax === Z; this.low = low; }
  cut(t, g = 0) { const { R, z } = this; let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++; const k = clamp((t - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1), [, w, f, b, c] = R[i].map((v, j) => lerp(v, R[i + 1][j], k) + (j && j < 4 ? g : 0)), e = this.low ?? c; return [w - c, f, w, f - c, w, e - b, w - e, -b, e - w, -b, -w, e - b, -w, f - c, c - w, f].reduce((o, v, j, L) => (j & 1 ? o : [...o, z ? [v, L[j + 1], t] : [v, t, L[j + 1]]]), []); }
  body(c) { this.m.solid(this.R.map((r) => this.cut(r[0])), c); return this; }
  // armor on it from a to b, g thick, over the corners idx, or all round
  lay(a, b, g, c, idx = null) { const e = min(g * 0.8, (b - a) / 3); this.m.solid([[a, g - e], [a + e, g], [b - e, g], [b, g - e]].map(([t, q]) => { const o = this.cut(t, q), i = this.cut(t, -0.003); return idx ? [...idx.map((j) => o[j]), ...idx.map((j) => i[j]).reverse()] : o; }), c); return this; }
}

// ---- the goods: m the bench, n the mark, A and B what paint there is, hot: its light
const MAKE = {
  // two rails out of a grip, between them a rung of light for each band, at the end a hard point. From mark 5 on the point grows
  cutter(m, n, A, B, hot) {
    const y1 = 0.265, l = 0.13 + 0.006 * max(0, n - 4); m.grip([0, -0.136, 0], Y, 0.188); m.turn(O, Y, drum(0.0215, 0.049, 0.063), B.c, 8); new Shell(m, [0.05, 0.019, 0.016, 0.016, 0.006, 0.066, 0.028, 0.018, 0.018, 0.007, 0.098, 0.034, 0.018, 0.018, 0.007, 0.106, 0.03, 0.014, 0.014, 0.006]).body(D); m.pin([0, 0.08, 0], Z, 0.0135, 0.0195);
    both((s) => { m.plate(mirror(s, [0.017, 0.099, 0.033, 0.099, 0.036, 0.125, 0.036, 0.235, 0.027, 0.295, 0.018, 0.315, 0.0165, 0.261, 0.022, 0.245, 0.022, 0.125]), 0.026, D2, 0.004); m.plate(mirror(s, [0.035, 0.133, 0.0392, 0.137, 0.0392, 0.223, 0.035, 0.229]), 0.016, A.c, 0.001); m.pin([s * 0.0265, 0.253, 0], Z, 0.0085, 0.0145); });
    for (let i = 0; i < 4; i++) m.block([0, 0.123 + i * 0.032, 0], [0.047, i < n ? 0.0085 : 0.005, 0.009], i < n ? lamp(mix(hot, INK.pale, 0.3), 2.2) : K, null, 0);
    m.solid([[y1 - 0.034, 0.0135, 0.007], [y1 + 0.02, 0.0165, 0.0085], [y1 + l / 2, 0.0145, 0.007], [y1 + l, 0.0012, 0.0008]].map(([y, a, b]) => [[a, y, 0], [a * 0.3, y, b], [-a * 0.3, y, b], [-a, y, 0], [-a * 0.3, y, -b], [a * 0.3, y, -b]]), P); return [0, y1 + l, 0];
  },
  boots(m, n, A) { both((s) => { m.push().translate(s * 0.086, 0, 0); boot(m, n, A, s); m.pop(); }); return [0, 0.05, 0.19]; },
  // two pods, each between blades that stand like legs, under it the bit that goes into the stone
  pocket(m, n, A, B, hot) {
    const y = 0.33; both((s) => { m.push().translate(s * 0.25, 0, -s * 0.06).rotateY(s * 0.35 + 0.3);
      m.turn(O, Y, [0.014, 0.045, 0.034, 0.083, 0.027, 0.085, 0.046, 0.125, 0.038, 0.127, 0.056, 0.17, 0.07, 0.195, 0.118, 0.26, 0.118, 0.28, 0.106, 0.28, 0.106, 0.3, 0.123, 0.302, 0.123, 0.334, 0.119, 0.34, 0.119, 0.37, 0.106, 0.376, 0.106, 0.386, 0.118, 0.39, 0.104, 0.45, 0.07, 0.47], [P, P, P, P, P, D2, D2, D2, K, K, A.c, A.c, A.c, D, D, lamp(hot, 1.3), D, D, D], 12);
      ring(n > 2 ? 4 : 3, (a) => { m.push().rotateY(a); m.pin([0, y + 0.082, 0.128], X, 0.03, 0.03); m.side(0, [0.112, y + 0.074, 0.142, y + 0.108, 0.188, y + 0.02, 0.236, 0, 0.216, 0, 0.148, y - 0.04], 0.03, P); m.pop(); }); if (n > 1) m.turn(O, Y, drum(0.048, 0.468, 0.488), D2, 8); if (n > 2) m.side(0, [-0.07, 0.45, -0.05, 0.46, -0.056, 0.58, -0.064, 0.58], 0.01, P); m.pop(); }); return [0, y, 0];
  },
  // three lengths on two joints, a flat reel in side plates, the line along it
  rod(m, n, A, B, hot) {
    const J = [[0, 0.07, 0], [0, 0.6, 0.012], [0, 1.08, 0.075], [0, 1.5, 0.2]], w = [0.021, 0.016, 0.011], r = 0.066, c = [0, 0.165, 0.094], L = [[0, 0.21, 0.094]], E = [[0, 0.5], [1, 0], [1, 0.5], [2, 0], [2, 0.55]]; m.grip([0, -0.22, 0], Y, 0.3, 0.021);
    for (let i = 0; i < 3; i++) { m.bar(J[i], J[i + 1], w[i], i === 1 ? A.c : D); if (i) m.pin(J[i], X, w[i - 1] * 1.5, w[i - 1] * 1.25); }
    m.bar([0, 0.15, 0.01], c, 0.012, D2); m.turn(c, X, [r, -0.0235, r, -0.0165, r * 0.8, -0.0165, r * 0.8, 0.0165, r, 0.0165, r, 0.0235], [D, D, B.pale, D, D], 12); m.pin(c, X, r * 0.42, 0.026); m.bar([0.03, c[1], c[2]], [0.03, 0.117, 0.114], 0.005, P, 5); m.bar([0.028, 0.117, 0.114], [0.055, 0.117, 0.114], 0.008, K, 6);
    for (const [i, k] of E) { const p = J[i].map((v, j) => lerp(v, J[i + 1][j], k)), d = 0.036 - p[1] * 0.012; m.block([0, p[1], p[2] + d / 2], [0.006, 0.008, d], P, null, 0); L.push([0, p[1], p[2] + d]); } m.paint(B.pale, { glow: 0.2 }).tube([...L, [0, 1.5, 0.203]], 0.0017, { sides: 3 });
    m.turn([0, 1.48, 0.194], [0, 1, 0.3], [0.013, 0, 0.013, 0.034, 0.006, 0.036, 0.006, 0.044], [P, P, hot], 6); return [0, 1.51, 0.2];
  },
  // a column of light between two caps, bars before it, a square bail to hang it from. With every mark longer and less in the way of the light
  lamp(m, n, A, B, hot) {
    const R = 0.029 + 0.005 * n, y1 = -0.06, y0 = -0.128 - 0.021 * n, w = R * (0.42 - 0.06 * n); m.paint(D2, M).tube([[-0.8, 0], [-0.8, 0.8], [-0.5, 1], [0.5, 1], [0.8, 0.8], [0.8, 0]].map(([x, y]) => [x * R, lerp(y1 + 0.012, 0, y), 0]), 0.0046, { sides: 4 }); both((s) => m.pin([s * R * 0.86, y1 + 0.01, 0], X, 0.0095, 0.008));
    m.turn(O, Y, [R * 0.86, y0 - 0.028, R * 1.1, y0 - 0.014, R * 1.1, y0 - 0.002, R * 1.02, y0 + 0.006, R * 0.52, y0 + 0.006, R * 0.52, y1 - 0.006, R * 1.02, y1 - 0.006, R * 1.1, y1 + 0.003, R * 1.13, y1 + 0.006, R * 1.13, y1 + 0.012, R * 1.1, y1 + 0.016, R * 0.9, y1 + 0.028], [D, D, D, D, lamp(mix(hot, INK.warm, 0.4), 2.4), D, D, A.c, A.c, A.c, D], 12);
    for (let i = 1; i <= n; i++) m.turn(O, Y, drum(R * 0.66, lerp(y0, y1, i / (n + 1)) - 0.003, lerp(y0, y1, i / (n + 1)) + 0.003), K);
    ring(6, (a) => { m.push().rotateY(a); m.solid([y0 - 0.002, y0 + 0.012, y1 - 0.012, y1 + 0.002].map((y, j) => { const q = w * (j % 3 ? 1 : 1.3); return [[q, y, R * 0.98], [q * 0.7, y, R * 1.07], [-q * 0.7, y, R * 1.07], [-q, y, R * 0.98], [-q * 0.6, y, R * 0.78], [q * 0.6, y, R * 0.78]]; }), D); m.pop(); }); return [0, (y0 + y1) / 2, 0];
  },
  // one eye in a hard block, above it rods that listen: another pair with every mark. On the back what it sees
  scanner(m, n, A, B, hot) {
    const y = 0.158, R = 0.038, w = 0.05, top = 0.226; m.grip([0, -0.118, -0.004], Y, 0.166); m.block([0, 0.066, 0], [0.026, 0.05, 0.026], D2); m.pin([0, 0.072, 0], X, 0.0165, 0.024); m.plate([-0.03, 0.084, 0.03, 0.084, w, 0.11, w, top, -w, top, -w, 0.11], 0.044, D, 0.005);
    m.turn([0, y, 0.02], Z, [R, 0, R, 0.008, R * 0.93, 0.011, R * 0.86, 0.008, R * 0.72, 0.001, R * 0.47, 0.005, R * 0.4, 0.006, R * 0.15, 0.0075, R * 0.13, 0.009], [P, P, P, K, of(K, M), A.c, of(K, M), lamp(hot, 2.6)], 14);
    m.block([0, y + 0.002, -0.0225], [w * 1.6, w * 1.35, 0.004], K, null, 0); for (let i = 0; i < 3; i++) m.block([-0.005 * i, y + 0.02 - i * 0.017, -0.025], [w * (1.1 - i * 0.3), 0.004, 0.002], lamp(hot, 1.2), null, 0);
    for (let i = 0; i < n; i++) both((s) => { const x = w - 0.007 - i * 0.0145, l = top + 0.095 - i * 0.027; m.block([s * x, top + 0.006, 0], [0.012, 0.018, 0.026], i ? D2 : A.c); m.plate(mirror(s, [x - 0.0036, top, x + 0.0036, top, x + 0.0036, l - 0.006, x - 0.0036, l]), 0.013, P, 0.0018); }); return [0, top + 0.06, 0];
  },
  // a hand of plates on pins over a dark glove, on its back a flat sender
  glove(m, n, A, B, hot) {
    new Shell(m, [-0.05, 0.03, 0.022, 0.019, 0.01, -0.01, 0.039, 0.023, 0.02, 0.01, 0.014, 0.043, 0.021, 0.018, 0.01, 0.03, 0.042, 0.015, 0.014, 0.008]).body(RUB).lay(-0.038, 0.027, 0.004, D, FRONT); m.slit([0, -0.004, 0.0275], 0.034, 0.0055, hot);
    // a finger or the thumb: two plates, the second pale
    const finger = (l, w, a, d) => { m.pin(O, d, w * 0.55, w * 0.6, 6); m.block([0, l * 0.5 + 0.004, 0.001], [w, l * 0.86, w], D); m.translate(0, l + 0.006, 0).rotateX(a); m.pin(O, d, w * 0.48, w * 0.56, 6); new Shell(m, [0.004, w * 0.46, w * 0.5, w * 0.44, 0.002, l * 0.6, w * 0.41, w * 0.41, w * 0.38, 0.002, l * 0.98, w * 0.21, 0.0014, 0.004, 0.001]).body(P); m.pop(); };
    [0.044, 0.052, 0.049, 0.038].forEach((l, i) => { const q = i - 1.5, a = -0.1 - 0.05 * abs(i - 1.2); m.push().translate(q * 0.0222, 0.038, 0).rotateZ(-q * 0.05).rotateX(a); finger(l, 0.0162, a * 1.6, X); }); m.push().translate(0.04, -0.022, 0.002).rotateZ(-0.66).rotateX(-0.16); finger(0.04, 0.0182, -0.2, Z);
    both((s) => { m.pin([s * 0.031, -0.053, 0], X, 0.0125, 0.0085); if (n > 1) m.ram([s * 0.047, -0.132, 0.012], [s * 0.034, -0.03, 0.02], 0.0058); }); new Shell(m, [-0.158, 0.041, 0.034, 0.034, 0.014, -0.15, 0.044, 0.037, 0.037, 0.014, -0.076, 0.04, 0.033, 0.033, 0.014, -0.066, 0.035, 0.028, 0.028, 0.014]).body(D2).lay(-0.134, -0.08, 0.005, D, FRONT).lay(-0.126, -0.112, 0.008, A.c, FACE).lay(-0.149, -0.14, 0.003, P); if (n > 2) m.slit([0, -0.094, 0.0395], 0.02, 0.0045, hot); return [0, 0.15, 0];
  },
  // two hard panels a side behind one straight edge, a joint between them, and the box on the back. II and III have a second blade beside the first
  wing(m, n, A, B) {
    const far = [0.94, 1.08, 1.2][n - 1], y = (x) => 0.13 - (x - 0.1) * 0.27, e = 0.6, f = 0.624, t = 0.014, l2 = (x) => y(x) - 0.352, e2 = n > 2 ? 0.78 : 0.62;
    both((s) => { const cut = (h, L, c) => m.plate(mirror(s, L), h, c), blade = 0.032; m.push().rotateY(-s * 0.13); m.pin([s * 0.098, 0.085, 0], Z, 0.036, 0.034); m.pin([s * (e + 0.012), y(e) - 0.022, 0], Z, 0.03, 0.028);
      cut(blade, [0.09, y(0.1) - 0.055, 0.12, y(0.1), e, y(e), e, y(e) - 0.042, 0.14, y(0.1) - 0.075], P); cut(t, [0.13, 0.04, e, y(e) - 0.05, e, y(e) - 0.255, 0.16, -0.16], D); cut(t, [0.17, -0.173, e, y(e) - 0.268, e, y(e) - 0.32, 0.2, -0.235], A.c); cut(blade, [f, y(f), far, y(far), far + 0.07, y(far) - 0.045, f, y(f) - 0.04], P); cut(t, [f, y(f) - 0.05, far + 0.02, y(far) - 0.05, far - 0.08, y(far) - 0.13, f, y(f) - 0.25], D);
      if (n > 1) { m.pin([s * 0.088, l2(0.1), 0], Z, 0.024, 0.026); cut(blade * 0.7, [0.08, l2(0.1) + 0.022, e2, l2(e2), e2 + 0.05, l2(e2) - 0.035, 0.085, l2(0.1) - 0.018], P); } if (n > 2) cut(t, [0.12, l2(0.12) - 0.036, e2, l2(e2) - 0.043, e2 - 0.09, l2(e2) - 0.062, 0.13, l2(0.12) - 0.11], D); m.pop(); });
    new Shell(m, [-0.28, 0.03, 0.02, 0.02, 0.016, -0.24, 0.05, 0.034, 0.034, 0.016, 0.08, 0.064, 0.048, 0.048, 0.016, 0.15, 0.05, 0.038, 0.038, 0.016, 0.17, 0.03, 0.02, 0.02, 0.016]).body(D2).lay(-0.17, 0.05, 0.009, D, FRONT).lay(-0.14, -0.06, 0.012, A.c, FACE); m.slit([0, 0.09, 0.0485], 0.04, 0.007, LIGHT, [-0.14, 0, 0]); return [far, y(far), 0];
  },
  // a blunt body one lies behind, ducts at its end, two grips. I one duct, II and III two
  scooter(m, n, A, B, hot) {
    new Shell(m, [-0.24, 0.05, 0.05, 0.05, 0.018, -0.17, 0.088, 0.078, 0.078, 0.03, 0.17, 0.088, 0.078, 0.078, 0.03, 0.29, 0.066, 0.06, 0.06, 0.024, 0.31, 0.056, 0.05, 0.05, 0.02], Z).body(D).lay(-0.05, 0.13, 0.007, A.c, FRONT).lay(0.146, 0.172, 0.004, P); m.turn([0, 0, 0.308], Z, [0.044, 0, 0.042, 0.012, 0.034, 0.014, 0.03, 0.004, 0.02, 0.004, 0.014, 0.01], [P, P, K, K, lamp(INK.pale, 1.9)], 12);
    const duct = (x, r) => { const p = [x, 0, -0.27], R = [0.84, -0.075, 0.95, -0.085, 1, -0.06, 1.05, 0, 1.085, 0.006, 1.085, 0.036, 1.05, 0.042, 1, 0.066, 0.96, 0.066, 0.96, 0.075, 0.88, 0.07, 0.8, 0, 0.84, -0.075]; m.turn(p, Z, R.map((v, i) => (i & 1 ? v : v * r)), [D2, D2, D2, B.c, B.c, B.c, D2, hot, hot, D2, D2, D2], 14); m.turn(p, Z, [0.01, -0.09, r * 0.26, 0, r * 0.26, 0.07, 0.01, 0.08], D, 8); ring(6, (a) => { m.push().translate(...p).rotateZ(a); m.block([0, r * 0.54, 0], [r * 0.42, r * 0.6, 0.007], P, [0, 0.75, 0]); m.pop(); }); };
    if (n < 2) duct(0, 0.1); else both((s) => { duct(s * 0.115, 0.092); m.block([s * 0.07, 0, -0.16], [0.07, 0.05, 0.12], D2); });
    both((s) => { const x = s * (n < 2 ? 0.165 : 0.185); for (const z of [0.09, -0.075]) m.block([s * 0.12, 0, z], [0.1, 0.03, 0.045], D2); m.grip([x, 0, -0.085], Z, 0.165, 0.0165); m.pin([x, 0, 0.09], Y, 0.024, 0.022); if (n > 2) m.side(s * 0.1, [-0.3, 0.09, -0.2, 0.075, -0.12, 0.076, -0.27, 0.17, -0.32, 0.17], 0.012, P); }); return [0, 0, 0.32];
  },
  // a ring of blocks round the light at the stern, the gaps between them hot, straight vanes behind
  drive(m, n, A, B, hot) {
    const N = 4 + 2 * n, end = 0.38 + 0.12 * n; m.push().rotateX(-PI / 2); m.turn(O, Y, [0.88, -0.17, 1, -0.17, 1, -0.055, 1.01, 0, 1, 0.055, 1, 0.17, 0.96, 0.176, 0.92, 0.176, 0.88, 0.17, 0.874, 0.045, 0.874, -0.005, 0.88, -0.17], [K, K, hot, hot, K, K, hot, K, K, hot, K], 32);
    ring(N, (a, i) => { const h = PI / N * 0.86; m.solid([-1, -0.33, 0.33, 1].map((j) => { const b = a + h * j, k = abs(j) > 0.9 ? 0.985 : 1; return pairs([0.86, -0.2, 0.98, -0.23, 1.11, -0.15, 1.13, 0, 1.11, 0.12, 1, 0.2, 0.99, 0.17, 0.99, -0.16]).map(([r, y]) => [sin(b) * r * k, y * k, cos(b) * r * k]); }), i % 2 ? D : D2);
      m.push().rotateY(a); if (i % 2) m.pin([0, -0.02, 1.12], Z, 0.07, 0.035); else m.block([0, -0.02, 1.13], [0.3, 0.17, 0.03], A.c); m.side(0, [1.03, 0.1, 1.12, 0.06, 1.17, 0.14, 1.14, end, 1.1, end, 1.03, 0.24], 0.05, P); m.pop(); }); m.pop(); return [0, 0, -0.3];
  },
  // a breastplate: wide above, narrow at the waist, a keel before it, plates that slide below, and flat guards out over the shoulders: one more with every mark
  plating(m, n, A, B) {
    const S = new Shell(m, [-0.075, 0.066, 0.042, 0.042, 0.022, 0.02, 0.07, 0.046, 0.044, 0.024, 0.12, 0.112, 0.062, 0.054, 0.034, 0.2, 0.124, 0.056, 0.056, 0.034, 0.24, 0.092, 0.044, 0.05, 0.03, 0.262, 0.056, 0.036, 0.042, 0.02]).body(RUB); S.lay(-0.078, -0.06, 0.005, D2).lay(-0.02, 0.2, 0.007, D2, AFT).lay(0.246, 0.284, 0.006, D2); m.slit([0, 0.19, 0.0805], 0.032, 0.0055);
    m.solid([[1, 0.04], [1, 0.058], [0.88, 0.07], [0.3, 0.079]].map(([k, d]) => [-0.05, 0.236, 0.05, 0.236, 0.104, 0.204, 0.098, 0.136, 0.03, 0.07, -0.03, 0.07, -0.098, 0.136, -0.104, 0.204].reduce((o, x, i, L) => (i & 1 ? o : [...o, [x * k, 0.16 + (L[i + 1] - 0.16) * k, d - 1.2 * (x * k) ** 2]]), [])), D);
    both((s) => { m.at([0, 0, 0.0775], [0.05, s * 0.3, 0], () => m.plate(mirror(s, [0.05, 0.214, 0.066, 0.204, 0.06, 0.142, 0.036, 0.11]), 0.012, A.c)); m.block([s * 0.066, -0.068, 0.012], [0.012, 0.014, 0.034], B.c); m.ram([s * 0.076, -0.04, 0.008], [s * 0.108, 0.14, 0.004], 0.009);
      m.block([s * 0.06, 0.242, 0.044], [0.032, 0.05, 0.014], D2, [-0.45, 0, 0]); m.pin([s * 0.12, 0.2, 0], X, 0.027, 0.014); m.push().translate(s * 0.062, 0.272, 0).rotateZ(-s * 0.34);
      for (let i = 0; i < n; i++) { const l = i ? 0.042 : 0.104, w = 0.056 - i * 0.005, c = 0.018; m.at(O, [PI / 2, 0, 0], () => m.plate(mirror(s, [0, -w * 0.7, c, -w, l - c, -w, l, c - w, l, w - c, l - c, w, c, w, 0, w * 0.7]), 0.014, i % 2 ? D2 : D)); if (!i) m.block([s * (l - 0.018), 0.007, 0], [0.009, 0.004, w * 1.3], A.c); m.translate(s * (l + 0.001), -0.004, 0).rotateZ(-s * (i ? 0.16 : 0.75)); } m.pop(); });
    for (let i = 0; i < 2; i++) S.lay(0.026 - i * 0.043, 0.062 - i * 0.043, 0.01 - i * 0.003, D2, FRONT); return [0, 0.2, 0.08];
  },
  // a bar across the eyes: a dark frame bent round the face, in it one long lens, and an ear on each side. More of it with every mark
  visor(m, n, A, B, hot) {
    const bow = (x) => -x * x * 5.2, seg = (x0, x1, y0, y1, z, d, c) => m.solid([z - d, z].map((q) => [[x0, y0, q + bow(x0)], [x1, y0, q + bow(x1)], [x1, y1, q + bow(x1)], [x0, y1, q + bow(x0)]]), c), X = [-0.082, -0.05, -0.017, 0.017, 0.05, 0.082]; for (let i = 0; i < 5; i++) { const a = X[i], b = X[i + 1], mid = i === 2; seg(a, b, -0.03 + (mid ? 0.008 : 0), 0.03, 0, 0.022, D2); seg(a, b, 0.019, 0.032 + (n > 1 ? 0.004 : 0), 0.006, 0.02, A.c); seg(a, b, mid ? -0.006 : -0.013, 0.015, 0.004, 0.01, hot); if (n > 1 && !mid) seg(a, b, -0.034, -0.02, 0.005, 0.016, D); }
    both((s) => { m.pin([s * 0.088, 0, -0.04], X, 0.024, 0.016); m.block([s * 0.09, 0, -0.075], [0.012, 0.024, 0.07], D); if (n > 2) m.plate(mirror(s, [0.084, 0.018, 0.1, 0.018, 0.108, 0.085, 0.098, 0.09]), 0.012, P); }); return [0, 0, 0.01];
  },
  // straight prongs round a mouth, between their ends the block it is just making, in layers, the last still hot
  builder(m, n, A, B, hot) {
    const N = n + 1, b = 0.019 + 0.002 * n, d = [0, 1, 0.254]; m.grip([0, -0.092, -0.08], d, 0.15); m.pin([0, 0.062, -0.041], X, 0.019, 0.022); m.push().translate(0, 0.1, 0); new Shell(m, [-0.115, 0.018, 0.018, 0.018, 0.006, -0.098, 0.03, 0.03, 0.03, 0.01, 0.02, 0.032, 0.032, 0.032, 0.01, 0.036, 0.026, 0.026, 0.026, 0.008], Z).body(D).lay(-0.085, -0.005, 0.005, A.c, FRONT);
    m.turn([0, 0, 0.034], Z, [0.02, 0, 0.02, 0.014, 0.013, 0.016, 0.01, 0.006, 0.0085, 0.006, 0.0016, 0.01, 0.0016, 0.116 - b], [P, P, K, K, hot, hot], 8); for (let i = 0; i < 3; i++) both((s) => m.block([s * 0.0325, 0, -0.07 + i * 0.022], [0.003, 0.024, 0.006], i ? K : hot, null, 0));
    ring(N, (a) => { m.push().rotateZ(N === 3 ? a - TAU / 6 : a); m.pin([0, 0.036, 0.022], X, 0.0115, 0.0125); m.side(0, [0.012, 0.03, 0.03, 0.05, 0.13, 0.054, 0.205, 0.032, 0.207, 0.027, 0.13, 0.041, 0.04, 0.036], 0.013, P, 0.002); m.pop(); });
    for (let i = 0; i < 4; i++) m.block([0, 0, 0.15 + (i - 1.5) * b * 0.52], [b * 2, b * 2, b * 0.44], i ? mix(B.c, D, 0.25) : hot, null, 0); m.pop(); return [0, 0.1, 0.21];
  },
  // a pressure vessel, open: a heavy rim with clamps on it, heat in the gap under it, and where the bottles fill
  cooker(m, n, A, B, hot) {
    const R = 0.24 + 0.03 * n; m.turn(O, Y, [0.8, 0.09, 0.98, 0.11, 0.98, 0.165, 0.9, 0.175, 0.84, 0.175, 0.84, 0.2, 0.94, 0.205, 1, 0.225, 1, 0.29, 1.02, 0.296, 1.02, 0.352, 1, 0.358, 1, 0.42, 0.95, 0.435, 1.07, 0.44, 1.09, 0.452, 1.09, 0.482, 1.05, 0.495, 0.84, 0.495, 0.82, 0.485, 0.8, 0.42].map((v, i) => (i & 1 ? v : v * R)), [D2, D2, D2, D2, lamp(mix(hot, hex('#ff9a4d'), 0.7), 1.7), D, D, D, A.c, A.c, A.c, D, D, D2, D2, D2, D2, D2, D2, K], 16);
    ring(2 + 2 * n, (a) => { m.push().rotateY(a); m.side(0, [R * 0.99, 0.39, R * 1.12, 0.41, R * 1.17, 0.49, R * 1.12, 0.52, R * 0.9, 0.52, R * 0.9, 0.495, R * 1.08, 0.495, R * 1.1, 0.44, R * 0.99, 0.42], 0.045, P, 0.004); m.pin([0, 0.39, R * 1.02], X, 0.026, 0.034); m.pop(); }); ring(4, (a) => { m.push().rotateY(a); m.side(0, [R * 0.72, 0.11, R * 0.98, 0.145, R * 1.12, 0.03, R * 1.12, 0, R * 0.98, 0, R * 0.92, 0.04], 0.05, D); m.pop(); });
    for (const a of [-0.42, 0, 0.42]) { m.push().rotateY(a); m.bar([0, 0.255, R * 0.96], [0, 0.255, R * 1.1], 0.02, D2); m.turn([0, 0.255, R * 1.1], Y, [0.013, -0.052, 0.015, -0.026, 0.027, -0.024, 0.027, 0.02], [P, D, D], 8); m.pop(); } return [0, 0.49, 0];
  },
};

// one boot, its middle at x = 0, on y = 0, toe to +z, on the side s: a hard shell on a thick sole, a drum at the ankle, the shin. I a plain block; II a ram in the waist of the sole, one behind
// the shin; III a sole held off by a field. bone(name): from here on it belongs to that part of the leg; it is then wide enough for the leg in it, and stands straight
const PRINT = [-0.1, 0.02, -0.082, 0.042, 0.03, 0.05, 0.09, 0.055, 0.145, 0.048, 0.186, 0.016];      // how a sole is cut: z, half width
function boot(m, n, A, s, bone = null) {
  const h = [0.042, 0.05, 0.046][n - 1], u = h - 0.032, up = 0.12 + u; bone?.('foot');
  const sole = (y0, y1, g, c, a = -1, b = 1) => { const L = pairs(PRINT).filter(([z]) => z > a + 0.01 && z < b), Q = [...(a > -1 ? [[a, 0.049]] : []), ...L, ...(b < 1 ? [[b, 0.05]] : [])].map(([z, w]) => [w + g, z === a || z === b ? z : z + (z > 0.04 ? g : -g)]); m.at([0, (y0 + y1) / 2, 0], [PI / 2, 0, 0], () => m.plate([...Q, ...Q.map(([x, z]) => [-x, z]).reverse()].flat(), y1 - y0, c, c === K || c === LIGHT ? 0 : undefined)); };
  new Shell(m, [-0.092, 0.034, 0.08 + u, -h, 0.012, -0.076, 0.048, 0.124 + u, -h, 0.022, -0.01, 0.055, 0.15 + u, -h, 0.027, 0.05, 0.055, 0.132 + u, -h, 0.027, 0.11, 0.054, 0.1 + u, -h, 0.026, 0.158, 0.041, 0.077 + u, -h, 0.018, 0.184, 0.027, 0.052 + u, -h, 0.009], Z, 0.002).body(D2).lay(0.112, 0.186, 0.004, D).lay(0.056, 0.082, 0.007, A.c, FRONT);
  sole(h - 0.007, h + 0.001, 0.0045, A.c); if (n === 1) { sole(0.013, h - 0.007, 0.001, D2); sole(0, 0.018, 0.003, RUB, -1, -0.028); sole(0, 0.018, 0.003, RUB, 0.026); } else sole(0, 0.0155, 0.004, D);
  if (n === 2) { sole(0.0155, h - 0.007, 0.001, D2, -1, -0.03); sole(0.0155, h - 0.007, 0.001, D2, 0.06); sole(0.0155, h - 0.007, -0.012, K); both((e) => m.ram([e * 0.043, 0.029, -0.03], [e * 0.045, 0.029, 0.06], 0.0095)); } if (n === 3) { sole(0.022, h - 0.007, 0.001, D2); sole(0.0155, 0.022, -0.003, LIGHT); both((e) => { for (const [z, x] of [[-0.056, 0.046], [0.02, 0.0475], [0.1, 0.0545]]) m.block([e * x, 0.018, z], [0.01, 0.02, 0.03], D, null, 0); }); }
  m.pin([0, up, 0], X, 0.028, 0.064); m.push(); if (bone) { bone('shin'); m.scale(1.12, 1, 1.12); } else m.translate(0, up, 0).rotateX(0.075).translate(0, -up, 0); m.translate(0, u, 0);
  new Shell(m, [0.142, 0.042, 0.04, 0.046, 0.018, 0.19, 0.046, 0.045, 0.052, 0.02, 0.29, 0.06, 0.057, 0.062, 0.024, 0.35, 0.063, 0.06, 0.064, 0.026]).body(D2).lay(0.2, 0.338, 0.008, D, AFT); const C = new Shell(m, [0.342, 0.062, 0.06, 0.064, 0.026, 0.37, 0.066, 0.063, 0.067, 0.027]); m.solid([C.cut(0.342), C.cut(0.348, 0.004), C.cut(0.366, 0.002), C.cut(0.37), C.cut(0.37, -0.01), C.cut(0.335, -0.01)], [RUB, RUB, RUB, RUB, K]);
  // the plate before the shin with the paint let into it, higher with every mark
  const top = 0.311 + 0.025 * n; new Shell(m, [0.168, 0.03, 0.048, -0.02, 0.016, 0.29, 0.043, 0.067, -0.03, 0.018, 0.4, 0.05, 0.072, -0.036, 0.018]).lay(0.168, top, 0.004, D, FRONT); new Shell(m, [0.2, 0.01, 0.056, -0.04, 0.001, 0.29, 0.013, 0.07, -0.05, 0.001, 0.4, 0.015, 0.075, -0.055, 0.001]).lay(0.2, top - 0.024, 0.0035, A.c, FACE);
  both((e) => { m.side(e * 0.0655, [-0.015, 0.12, 0, 0.107, 0.015, 0.12, 0.011, 0.238, -0.003, 0.25, -0.011, 0.238], 0.009, P); if (e === s) m.slit([e * 0.0635, 0.302, -0.004], 0.026, 0.0055, LIGHT, [0, e * PI / 2, 0]); });
  if (n === 1) m.side(0, [-0.05, 0.155, -0.078, 0.168, -0.083, 0.24, -0.072, 0.262, -0.055, 0.262], 0.022, D2); else for (const e of n === 2 ? [0] : [-0.023, 0.023]) m.ram([e, 0.312, -0.08], [e, 0.128, -0.05], n === 2 ? 0.0145 : 0.0105, 0.6); m.pop(); return h - 0.012;
}

const BIG = { bike, jets }, BARE = { c: D, dark: D2, pale: P, gloss: 0.5 }, OWN = [mix(hex('#8d7a55'), D, 0.15), hex('#76838c')], paint = (t, own = OWN[0]) => stuff(t ? { kind: 'metal', tint: t } : null, own);
export const gearGeometry = (id, o = {}) => gearTool({ ...o, id });
export function gearTool({ id, mark = 1, tints = null }) {
  const m = new Bench(), [a, b = a] = tints || [], big = BIG[id], A = big ? paint(a && mix(a, D, 0.7), INK.hull4) : paint(a), hot = a ? lamp(mix(paint(a).glow, INK.core, 0.45)) : LIGHT;
  const tip = (big || MAKE[id] || MAKE.cutter)(m, MAKE[id] === MAKE.cutter ? mark : clamp(mark, 1, 3), A, big ? BARE : paint(b, OWN[1]), hot), geometry = m.build({ crease: 28 }), box = geometry.boundingBox; return { geometry, tip, grip: O, length: box.max.y - box.min.y };
}
// on the figure: the vest over the mantle, a cuff and a plate on the back of each hand (the fingers stay free), the visor before the light in the hood
export function armorParts({ visor = null, chest = null, gloves = null }) {
  if (!visor && !chest && !gloves) return null; const m = new Bench(), of_ = (g) => [clamp(g.mark, 1, 3), paint(g.tints?.[0]), paint(g.tints?.[1], OWN[1]), g.tints?.[0] ? lamp(mix(paint(g.tints[0]).glow, INK.core, 0.45)) : LIGHT];
  if (chest) { m.setBone(BONE.chest); m.push().translate(0, 1.035, 0.05).scale(1.62, 1.1, 1.72); MAKE.plating(m, ...of_(chest)); m.pop(); }
  if (visor) { m.setBone(BONE.head); m.push().translate(0, 1.512, 0.128).scale(1.04, 1, 1); MAKE.visor(m, ...of_(visor)); m.pop(); }
  if (gloves) { const [n, A, , hot] = of_(gloves); both((s) => { const K_ = s > 0 ? 'L' : 'R', y = -0.507; m.push().translate(s * 0.152, 1.312, -0.016).rotateZ(s * 0.61); m.setBone(BONE[`fore${K_}`]); new Shell(m, [y - 0.004, 0.046, 0.05, 0.05, 0.016, y + 0.006, 0.05, 0.054, 0.054, 0.016, y + 0.09 + 0.02 * n, 0.06, 0.062, 0.062, 0.018, y + 0.1 + 0.02 * n, 0.054, 0.056, 0.056, 0.018]).body(D2).lay(y + 0.012, y + 0.03, 0.004, P).lay(y + 0.042, y + 0.076 + 0.012 * n, 0.006, A.c); m.setBone(BONE[`hand${K_}`]); m.block([s * 0.026, y - 0.05, 0], [0.014, 0.062, 0.07], D); m.block([s * 0.034, y - 0.046, 0], [0.007, 0.04, 0.044], A.c); if (n > 1) m.block([s * 0.0385, y - 0.046, 0], [0.003, 0.006, 0.03], hot, null, 0); m.pop(); }); }
  return m.build({ crease: 28 });
}
export function bootParts(mark, tints = null) {
  const m = new Bench(), A = paint(tints?.[0]); let lift = 0; both((s) => { m.push().translate(s * 0.086, 0, 0); lift = boot(m, clamp(mark, 1, 3), A, s, (k) => m.setBone(BONE[k + (s > 0 ? 'L' : 'R')])); m.pop(); });
  const geometry = m.build({ crease: 28 }).translate(0, -lift, 0); return { geometry, lift };
}
