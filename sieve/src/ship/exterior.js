// The ship from outside: a dark seed that something has grown over. Plated hull, roots that
// come out of the tail and run forward over it, three leaf fins, a pale light held in the
// roots at the stern, legs that fold into the belly, a door that lets itself down as a ramp.
import { toolGeometry } from '../craft/tool-model.js';
import * as THREE from '../three.js';
import { Mesher, spline } from '../gfx/kit.js';
import { halo, glowMat, fx, cast, U } from '../gfx/materials.js';
import { hex, mix, scale, shift, INK } from '../core/color.js';
import { TINT } from '../essence/tones.js';
import { Rng } from '../core/hash.js';
import { clamp, lerp, smooth, damp } from '../core/math.js';
import { FLOOR, OPEN, DOOR, section, point, normal, off, halfWidth, ceiling, skin, outline, inHole } from './hull.js';
import { KIND, m, outsideMaterial } from './skin.js';
import { Cells, bake } from './bake.js';

export const C = {
  hull: hex('#20242a'), hullTop: hex('#1b1f24'), belly: hex('#16181c'), plate: hex('#272c33'), root: hex('#191514'), rootPale: hex('#2e2622'), frame: hex('#14161a'),
  bone: hex('#6b685d'), rust: hex('#5a3325'), brass: hex('#8a6b3c'), steel: hex('#5a636b'),
};
const wob = (x, s) => Math.sin(x * 1.7 + s) * 0.5 + Math.sin(x * 3.9 + s * 2.3) * 0.3 + Math.sin(x * 8.3 + s * 4.1) * 0.2;

// a root laid on the skin along [s, k] places. d: how far its middle stands off the skin
export function vine(b, way, r, { d = 0.3, per = 5, sides = 6, seed = 0, inset = null, taper = 0.25, color = C.root, gloss = 0.3, knots = 0.28 } = {}) {
  const pts = spline(way.map(([s, k]) => [s, k, 0]), per), n = pts.length - 1, P = [], R = [];
  pts.forEach(([s, k], i) => { const t = i / n, rr = (typeof r === 'function' ? r(t) : r * lerp(1, taper, t)) * (1 + knots * wob(i * 0.55 + seed, seed)); R.push(Math.max(0.006, rr)); P.push(inset === null ? off(s, k, rr * d) : (() => { const q = off(s, k, -inset - rr * d); return q; })()); });
  b.tube(P, R, { sides, color: (u, v) => mix(color, C.rootPale, clamp(0.25 + 0.5 * wob(v * 9 + seed, 3 + seed), 0, 0.6)), mat: m(KIND.ROOT, gloss) });
  return P;
}

const plate = (b, s0, s1, k0, k1, lift, color, mat) => {                    // a raised plate with sloping edges
  const n = Math.max(2, Math.round((k1 - k0) / 1.4)), q = Math.max(1, Math.round((s1 - s0) / 0.9)), rows = [], e = 0.05;
  const at = (s, k, d) => (d ? off(s, k, d) : point(s, k, 0.01));
  for (let i = -1; i <= q + 1; i++) { const s = i < 0 ? s0 - e : i > q ? s1 + e : lerp(s0, s1, i / q), row = []; for (let j = -1; j <= n + 1; j++) { const k = j < 0 ? k0 - e * 2.5 : j > n ? k1 + e * 2.5 : lerp(k0, k1, j / n), edge = i < 0 || i > q || j < 0 || j > n; row.push(at(s, k, edge ? 0 : lift)); } rows.push(row); }
  b.grid(rows, { color, mat });
};

function hullMesh() {
  const b = new Mesher(), R = new Rng(41, 'hull');
  skin(b, { color: (s, k) => { const a = ((k % 48) + 48) % 48; const low = smooth(29, 32, a) * (1 - smooth(43, 46, a)); return mix(a > 7 && a < 17 ? C.hullTop : C.hull, C.belly, low); }, mat: () => m(KIND.HULL, 0.42) });
  // plates over the back and shoulders, like scales
  for (const [s0, s1, k0, k1] of [[-0.7, 0.5, 7.4, 11.2], [-0.7, 0.5, 12.8, 16.6], [0.75, 2.3, 7.4, 11.2], [0.75, 2.3, 12.8, 16.6], [2.6, 4.3, 7.4, 11.2], [2.6, 4.3, 12.8, 16.6], [-4.9, -3.75, 6.6, 10.6], [-4.9, -3.75, 13.4, 17.4], [-6.4, -5.7, 5.2, 10.4], [-6.4, -5.7, 13.6, 18.8], [-3.2, -1.1, 17.2, 21.2], [3.35, 4.4, -1.6, 4.6], [-7.2, -6.6, 3, 10], [-7.2, -6.6, 14, 21], [-2.9, -1.4, 21.8, 26.5], [3.3, 4.35, 16.8, 20.2]])
    plate(b, s0, s1, k0, k1, 0.045, mix(C.plate, C.hull, R.next()), m(KIND.HULL, 0.5));
  // worn pale paint: a band behind the head, a mark by the door
  plate(b, 4.42, 4.62, -2, 26, 0.03, C.bone, m(KIND.PAINT, 0.2));
  // frames round every opening, and the wall you see in them
  for (const o of OPEN) {
    const L = outline(o, -0.012, 1.015).filter((_, i, a) => a.length < 28 || i % 2 === 0), P = [...L, L[0], L[1]], big = o.id === 'table' || o.id === 'garden' || o.id === 'sky';
    if (o.id[0] !== 'w') b.tube(P, big ? 0.075 : 0.06, { sides: 4, cap: false, color: o.id === 'door' ? C.bone : C.frame, mat: m(o.id === 'door' ? KIND.PAINT : KIND.METAL, 0.45) });
  }
  // the chin: a collar and two lamps
  { const ring = []; for (let i = 0; i <= 12; i++) ring.push(off(8.42, i / 12 * 48, 0.02)); ring.push(ring[1]); b.tube(ring, 0.085, { sides: 4, cap: false, color: C.frame, mat: m(KIND.METAL, 0.4) }); }
  for (const sd of [-1, 1]) { const p = off(7.7, sd > 0 ? -6.5 : 30.5, 0.02), n = [sd * 0.25, -0.1, 1]; b.push().aim(p, n); b.paint(C.frame, m(KIND.METAL, 0.5)).lathe([[0.17, -0.2], [0.19, 0.06], [0.16, 0.1], [0.14, 0.05], [0, 0.02]], { sides: 10 }); b.paint([0.95, 0.85, 0.66], m(0, 0.6, 1.4)).ball(0.105, { detail: 1 }); b.pop(); }
  // vents, hatches, a ladder of small steps by the door, pipes under the flank
  const grille = (s, k, w, h) => { const p = off(s, k, 0.0), n = normal(s, k); b.push().aim(p, n); b.paint(C.frame, m(KIND.METAL, 0.3)).box(w, 0.05, h); for (let i = 0; i < 4; i++) b.paint(C.plate, m(KIND.METAL, 0.4)).push().translate(0, 0.045, (i - 1.5) * h * 0.22).rotateX(0.5).box(w * 0.84, 0.018, h * 0.12, { center: true }).pop(); b.pop(); };
  grille(-3.55, 23.3, 0.36, 0.7); grille(-3.55, 0.9, 0.36, 0.7); grille(-6.1, 23.4, 0.3, 0.55); grille(-6.1, 0.6, 0.3, 0.55); grille(-0.35, 27.5, 0.3, 0.6); grille(4.62, 33, 0.4, 0.5);
  for (const [s, k, r] of [[-0.6, 26.2, 0.16], [2.9, 20.6, 0.1], [4.62, 19.4, 0.09], [-3.75, 5.2, 0.13], [3.8, 5.6, 0.12]]) { b.push().aim(off(s, k, 0), normal(s, k)); b.paint(C.steel, m(KIND.METAL, 0.5)).lathe([[r, -0.02], [r, 0.035], [r * 0.75, 0.045], [0, 0.035]], { sides: 9 }); b.pop(); }
  for (const [k, r, a, c] of [[-4.4, 0.035, -5.6, 2.7], [-5.0, 0.022, -4.6, 3.0], [28.4, 0.035, -5.4, 2.7], [29.0, 0.022, -4.2, 2.8]]) { const P = []; for (let i = 0; i <= 8; i++) P.push(off(lerp(a, c, i / 8), k + 0.15 * Math.sin(i * 1.3 + k), r * 0.7)); b.tube(P, r, { sides: 4, color: r > 0.03 ? C.steel : C.brass, mat: m(KIND.METAL, 0.5) }); }
  // the belly: a keel, bays where the legs go, lifting vents
  { const P = []; for (let i = 0; i <= 12; i++) P.push(off(lerp(-6.4, 6.6, i / 12), 36, 0.02)); b.tube(P, P.map((_, i) => 0.13 * Math.sin((i + 1) / 14 * Math.PI) + 0.03), { sides: 6, color: C.belly, mat: m(KIND.HULL, 0.3) }); }
  for (const [x, z] of LEGS) { b.push().translate(x, bellyY(x, z) - 0.015, z - 0.45); b.paint([0.004, 0.004, 0.005], m(0, 0)).box(0.42, 0.03, 1.5, { bevel: 0.01 }); b.pop(); }
  for (const [x, z] of VENTS) { b.push().translate(x, bellyY(x, z), z).rotateX(Math.PI); b.paint(C.frame, m(KIND.METAL, 0.4)).lathe([[0.42, -0.06], [0.44, 0.04], [0.36, 0.06], [0.32, -0.02], [0, 0.02]], { sides: 12 }); b.pop(); }
  return b;
}
export const LEGS = [[0, 5.35], [1.75, -3.3], [-1.75, -3.3]], VENTS = [[1.55, 2.4], [-1.55, 2.4], [0.0, -4.9]];
export function bellyY(x, z) { const [, yc, w, h, , p] = section(z), u = Math.min(0.99, Math.abs(x) / w); return yc - Math.pow(1 - Math.pow(u, p), 1 / p) * h; }

function roots() {
  const b = new Mesher(), R = new Rng(97, 'roots');
  // hoops grown over the body between the windows
  for (const [s, r, a, c] of [[-7.3, 0.21, -9, 33], [-5.68, 0.25, -8, 32], [-3.66, 0.27, -7.5, 31.5], [-0.62, 0.27, -7, 31], [3.12, 0.17, -7, 20.4], [4.74, 0.23, -7.5, 31.5]]) {
    const way = []; for (let i = 0; i <= 17; i++) { const k = lerp(a, c, i / 17); way.push([s + 0.10 * wob(i * 0.8, s * 3), k]); }
    vine(b, way, (t) => r * (0.35 + 0.65 * Math.pow(Math.sin(clamp(t, 0.02, 0.98) * Math.PI), 0.5)), { per: 1, seed: s * 7, d: 0.55, sides: 6, knots: 0.34 }); { const w2 = []; for (let i = 0; i <= 11; i++) w2.push([s + 0.22 * Math.sin(i * 1.15 + s), lerp(a + 2, c - 2, i / 11)]); vine(b, w2, 0.085, { per: 1, seed: s * 5 + 1, d: 1.6 * Math.abs(Math.sin(s)) + 0.5, sides: 4, taper: 0.4 }); }
  }
  // mullions of the great window, running down to the chin
  for (const [k, r] of [[-2, 0.085], [3, 0.07], [8, 0.1], [16, 0.1], [21, 0.07], [26, 0.085]]) { const way = []; for (let i = 0; i <= 9; i++) way.push([lerp(4.7, 8.45, i / 9), k + 0.18 * wob(i, k)]); vine(b, way, (t) => r * lerp(1.15, 0.65, t), { per: 1, seed: k, d: 0.25, sides: 5 }); }
  { const way = []; for (let i = 0; i <= 8; i++) way.push([5.18 + 0.1 * Math.sin(i / 8 * Math.PI), lerp(8, 16, i / 8)]); vine(b, way, () => 0.09, { per: 1, seed: 5, sides: 5 }); }
  // the spine, which parts round the eye in the roof
  vine(b, [[-8.3, 12], [-6.4, 12.2], [-4.6, 11.8], [-3.5, 12]], (t) => lerp(0.38, 0.26, t), { seed: 1, sides: 7, d: 0.4, per: 4 });
  for (const sd of [-1, 1]) vine(b, [[-3.6, 12], [-3.1, 12 + sd * 1.1], [-2.6, 12 + sd * 1.95], [-1.9, 12 + sd * 2.1], [-1.3, 12 + sd * 1.7], [-0.9, 12 + sd * 0.5], [-0.6, 12]], () => 0.19, { seed: 2 + sd, sides: 6, d: 0.35, per: 2 });
  vine(b, [[-0.7, 12], [0.8, 12.15], [2.4, 11.85], [4.0, 12.1], [5.1, 12]], (t) => lerp(0.28, 0.14, t), { seed: 4, sides: 6, d: 0.4, per: 4 });
  for (let i = 0; i < 9; i++) { const s = -7.6 + i * 1.45 + (i > 2 ? 0.55 : 0); if (s > -3.4 && s < -0.9) continue; const p = off(s, 12, 0.2), k = 1 - i * 0.06; b.push().translate(p[0], p[1], p[2]).rotateX(-0.25).scale(k); b.paint(C.root, m(KIND.ROOT, 0.35)).lathe([[0.17, -0.12], [0.2, 0.0], [0.1, 0.17], [0.0, 0.3]], { sides: 6, warp: (a, r, y) => [r * (1 + 0.7 * Math.abs(Math.cos(a))), y] }); b.pop(); }
  // along the flanks, over and under the windows
  for (const f of [(k) => k, (k) => 24 - k]) {
    vine(b, [[-8.3, f(4)], [-6.6, f(5.4)], [-4.9, f(4.6)], [-3.5, f(5.2)], [-1.5, f(5.1)], [0.6, f(6.2)], [2.4, f(5.9)], [4.6, f(6.6)]], 0.24, { seed: f(4), sides: 5, taper: 0.4, per: 2 });
    vine(b, [[-8.2, f(-2)], [-6.4, f(-1.6)], [-5.2, f(-1.4)], [-3.6, f(-2.4)], [-1.4, f(-3.0)], [-0.2, f(-4.2)], [1.2, f(-4.6)], [2.8, f(-5.4)]], 0.22, { seed: f(7), sides: 5, per: 2 });
    vine(b, [[-8.2, f(-7)], [-6.6, f(-6)], [-4.8, f(-6.8)], [-2.6, f(-6.4)], [0.2, f(-7.6)]], 0.15, { seed: f(9), taper: 0.15, per: 2, sides: 4 });
    vine(b, [[-5.6, f(6)], [-5.0, f(7.4)], [-4.0, f(8.2)], [-2.6, f(8.6)]], 0.09, { seed: f(2), taper: 0.12, per: 3, sides: 4 });
    vine(b, [[-3.4, f(-2.3)], [-3.42, f(-0.5)], [-3.3, f(1.5)], [-3.15, f(3.9)]], 0.07, { seed: f(3), taper: 0.2, per: 3, sides: 4 });
    vine(b, [[0.7, f(6.2)], [1.5, f(7.4)], [2.7, f(7.9)], [3.6, f(9.4)]], 0.07, { seed: f(8), taper: 0.1, per: 3, sides: 4 });
    vine(b, [[4.0, f(6.5)], [4.9, f(5.8)], [5.6, f(5.2)]], 0.05, { seed: f(1), taper: 0.1, per: 3, sides: 4 });
  }
  // tendrils that wander over the table window's corner
  vine(b, [[-0.55, 5.4], [0.1, 4.6], [0.5, 3.6], [0.62, 2.7]], 0.05, { seed: 21, taper: 0.1, per: 3, sides: 4 }); vine(b, [[0.2, 4.4], [0.9, 4.15], [1.5, 4.3], [1.9, 3.9]], 0.035, { seed: 22, taper: 0.1, per: 3, sides: 4 });
  vine(b, [[3.05, -3], [2.8, -2.0], [2.72, -1.0], [2.5, -0.3]], 0.045, { seed: 23, taper: 0.1, per: 3, sides: 4 });
  // small ones, everywhere, keeping off the glass
  for (let i = 0; i < 13; i++) { let s = R.range(-7.4, 4.2), k = R.range(-7, 31), a = R.range(0, 6.28); const way = [[s, k]]; for (let j = 0; j < 5; j++) { a += R.range(-0.8, 0.8); s += Math.cos(a) * 0.42; k += Math.sin(a) * 1.05; if (s > 4.6 || s < -8 || inHole(s, k, 0.12)) break; way.push([s, k]); } if (way.length > 2) vine(b, way, R.range(0.025, 0.05), { per: 2, seed: i, sides: 4, taper: 0.15 }); }
  // the stern: roots close round the light like fingers
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2, c = Math.cos(a), s = Math.sin(a), q = 1 + 0.12 * Math.sin(i * 2.7), y0 = section(-8.45)[1], len = 1.35 + 0.35 * Math.sin(i * 4.1 + 1);
    b.tube(spline([[c * 1.52, y0 - 0.1 + s * 1.28, -7.35], [c * 1.22, y0 + s * 1.08, -8.0], [c * 1.10 * q, y0 + s * 1.04 * q, -8.75], [c * 0.78 * q, y0 + s * 0.74 * q, -8.6 - len * 0.72], [c * 0.34, y0 + s * 0.3, -8.6 - len]], 3), [0.19, 0.18, 0.17, 0.165, 0.16, 0.15, 0.14, 0.12, 0.10, 0.075, 0.05, 0.03, 0.012], { sides: 5, color: (u, v) => mix(C.root, C.rootPale, v * 0.5), mat: m(KIND.ROOT, 0.35) });
  }
  return b;
}
const TY = section(-8.45)[1];
export const CORE = [0, TY, -8.85];

function engine() {                                             // the bowl behind the light
  const b = new Mesher(); b.push().translate(0, TY, -8.2).rotateX(-Math.PI / 2);
  b.paint(C.frame, m(KIND.METAL, 0.5)).lathe([[0.72, -0.35], [0.78, 0.16], [0.7, 0.24], [0.6, 0.12]], { sides: 16 });
  b.lathe([[0.6, 0.12], [0.52, -0.1], [0.3, -0.24], [0, -0.28]], { sides: 16, color: (u, v) => mix(INK.core, C.frame, 1 - v), mat: (u, v) => m(0, 0.4, 0.1 + v * 0.9) });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.push().rotateY(a).translate(0, -0.02, 0.5).rotateX(-0.5); b.paint(C.frame, m(KIND.METAL, 0.5)).box(0.045, 0.24, 0.05, { center: true }); b.pop(); }
  return b.pop();
}

// a leaf: spine along +z... rows run from root to tip. Built about its hinge, reaching +x (left side)
// root(z): how much further out the skin is at z along the root than at the hinge
function fin(len, chord, sweep, rise, thick = 0.09, root = null) {
  const b = new Mesher(), N = 9, Mx = 7, up = [], dn = [], c = (t) => chord * Math.pow(1 - t, 0.62) * (0.72 + 0.28 * Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5)) + 0.02;
  const hug = (p, t) => { const k = Math.max(0, 1 - t * 2.2); if (root && k > 0) p[0] += k * k * root(p[2]); return p; }, mid = (t) => [len * t - 0.06 * (1 - t), rise * (t * t * 0.75 + t * 0.25), -sweep * Math.pow(t, 1.35)];
  for (let i = 0; i <= N; i++) { const t = i / N, q = mid(t), w = c(t), U = [], D = []; for (let j = 0; j <= Mx; j++) { const u = j / Mx, z = q[2] + (0.42 - u) * w - (u > 0.8 ? 0.12 * Math.abs(Math.sin(i * 1.57)) * (1 - t) * chord * 0.5 : 0), h = thick * (1 - t * 0.7) * Math.sin(Math.pow(u, 0.7) * Math.PI) * (1 + 0.25 * Math.cos(j * Math.PI)); U.push(hug([q[0], q[1] + h, z], t)); D.push(hug([q[0], q[1] - h * 0.6, z], t)); } up.push(U); dn.push(D); }
  const col = (u, v) => mix(mix(C.hullTop, C.plate, 0.5 + 0.5 * Math.cos(u * 7 * Math.PI)), C.root, v * 0.4);
  b.grid(up, { flip: true, color: col, mat: m(KIND.PAINT, 0.25) }); b.grid(dn, { color: (u, v) => mix(C.hull, C.root, v * 0.3), mat: m(KIND.PAINT, 0.25) });
  const vein = (u0, u1, r) => { const P = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * (u1 === null ? 1 : 0.9), q = mid(t), w = c(t), u = lerp(u0, u1 ?? 0.42, t); P.push(hug([q[0], q[1] + thick * 0.15 * (1 - t), q[2] + (0.42 - u) * w], t)); } b.tube(P, P.map((_, i) => r * (1 - i / 9.5)), { sides: 5, color: C.root, mat: m(KIND.ROOT, 0.35) }); };
  vein(0.02, 0.02, 0.10); vein(0.42, 0.45, 0.14); vein(0.24, 0.2, 0.06); vein(0.68, 0.78, 0.07);
    return { geo: b.build({ crease: 50 }), tip: mid(1) };
}

// what slides out above a leg when the ground is lower there: one meter of it, downward
function strut() { const b = new Mesher(); b.tube([[0, 0.05, 0], [0, -1, 0]], 0.085, { sides: 8, color: C.steel, mat: m(KIND.METAL, 0.6) }); return b.build({ crease: 45 }); }
function leg(front) {
  const b = new Mesher(), H = front ? 1.12 : 1.18, out = front ? 0 : 0.28;
  b.paint(C.steel, m(KIND.METAL, 0.5)).push().rotateZ(Math.PI / 2).lathe([[0, -0.17], [0.13, -0.17], [0.13, 0.17], [0, 0.17]], { sides: 10 }).pop();
  b.tube([[0, 0.02, 0], [out * 0.35, -0.32, 0.03], [out * 0.62, -0.58, 0.05]], [0.12, 0.095, 0.08], { sides: 8, color: C.frame, mat: m(KIND.PAINT, 0.4) });
  b.tube([[out * 0.55, -0.5, 0.045], [out * 0.95, -H + 0.12, 0.09]], 0.045, { sides: 8, color: [0.33, 0.34, 0.34], mat: m(KIND.METAL, 0.9) });
  b.tube([[-0.1, 0, -0.12], [out * 0.3 - 0.08, -0.4, -0.2], [out * 0.8, -H + 0.2, 0.02]], [0.03, 0.028, 0.025], { sides: 5, color: C.brass, mat: m(KIND.METAL, 0.6) });
  b.tube(spline([[0.1, 0.05, 0.05], [out * 0.2 + 0.1, -0.28, 0.13], [out * 0.7 - 0.07, -0.62, 0.02], [out * 0.95, -H + 0.16, 0.12]], 3), [0.05, 0.05, 0.045, 0.045, 0.04, 0.035, 0.03, 0.03, 0.02, 0.015], { sides: 5, color: C.root, mat: m(KIND.ROOT, 0.3) });
  b.push().translate(out, -H + 0.1, 0.1); b.paint(C.steel, m(KIND.METAL, 0.4)).ball(0.085, { detail: 1 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; b.tube([[0, 0, 0], [Math.sin(a) * 0.16, -0.02, Math.cos(a) * 0.16], [Math.sin(a) * 0.34, -0.1, Math.cos(a) * 0.34]], [0.06, 0.065, 0.045], { sides: 6, color: C.root, mat: m(KIND.ROOT, 0.25) }); b.push().translate(Math.sin(a) * 0.3, -0.12, Math.cos(a) * 0.3).rotateY(a); b.paint(C.frame, m(KIND.PAINT, 0.2)).box(0.17, 0.05, 0.22, { bevel: 0.02 }); b.pop(); }
  b.pop(); return b.build({ crease: 45 });
}

// the door, about its hinge at the sill: v goes up along it when shut; its inner face is the ramp
export const RAMP = (() => { const x0 = halfWidth(DOOR.zm, DOOR.y0, 0.05), x1 = halfWidth(DOOR.zm, DOOR.y1, 0.05), L = Math.hypot(x1 - x0, DOOR.y1 - DOOR.y0), shut = Math.atan2(x1 - x0, DOOR.y1 - DOOR.y0), ext = 1.15, total = L + ext, down = Math.asin(Math.min(0.9, (FLOOR - 0.03) / total)); return { x0, L, shut, ext, total, down, foot: x0 + Math.cos(down) * total, y: 0 }; })();      // as it lies on level ground; on any other: ramp.js
function doorParts() {
  // frame: u across (z), v along, w out of the ship. drawn as (x: -w, y: v, z: u)
  const main = new Mesher(), slide = new Mesher(), W = DOOR.z1 - DOOR.z0 - 0.05, L = RAMP.L - 0.03, n = 6;
  const bulge = (v) => { const y = DOOR.y0 + v * Math.cos(RAMP.shut), hull = halfWidth(DOOR.zm, y, 0), flat = RAMP.x0 + v * Math.sin(RAMP.shut); return Math.max(0.06, (hull - flat) * Math.cos(RAMP.shut)); };
  const out = [], inn = [];
  for (let i = 0; i <= n; i++) { const v = 0.02 + i / n * (L - 0.02), w = bulge(v), ro = [], ri = []; for (let j = 0; j <= 4; j++) { const z = (j / 4 - 0.5) * W; ro.push([-w, v, z]); ri.push([0, v, z]); } out.push(ro); inn.push(ri); }
  main.grid(out, { flip: false, color: C.hull, mat: m(KIND.HULL, 0.45) }); main.grid(inn, { flip: true, color: C.steel, mat: m(KIND.METAL, 0.3) });
  for (const s of [0, 4]) for (let i = 0; i < n; i++) { const a = out[i][s], b = out[i + 1][s], c = inn[i + 1][s], d = inn[i][s]; s ? main.quad(d, c, b, a, { color: C.frame, mat: m(KIND.PAINT, 0.3) }) : main.quad(a, b, c, d, { color: C.frame, mat: m(KIND.PAINT, 0.3) }); }
  main.quad(out[n][0], out[n][4], inn[n][4], inn[n][0], { color: C.bone, mat: m(KIND.PAINT, 0.3) }); main.quad(inn[0][0], inn[0][4], out[0][4], out[0][0], { color: C.frame, mat: m(KIND.PAINT, 0.3) });
  for (let i = 0; i < 8; i++) { main.push().translate(0.014, 0.18 + i * (L - 0.3) / 7.2, 0); main.paint(C.brass, m(KIND.METAL, 0.5)).box(0.028, 0.035, W * 0.78, { center: true, bevel: 0.008 }); main.pop(); }
  for (const s of [-1, 1]) { main.push().translate(0.02, L / 2, s * (W / 2 - 0.05)); main.paint(C.frame, m(KIND.METAL, 0.5)).box(0.05, L - 0.1, 0.05, { center: true }); main.pop(); }
  main.push().translate(-bulge(L * 0.72) - 0.02, L * 0.72, W * 0.3); main.paint(C.bone, m(KIND.PAINT, 0.4)).box(0.05, 0.22, 0.05, { center: true, bevel: 0.015 }); main.pop();      // handle outside
  slide.push().translate(-0.035, 0, 0); slide.paint(C.steel, m(KIND.METAL, 0.3)).box(0.03, RAMP.ext + 0.12, W - 0.12, { y: -0.12 }); slide.pop();
  for (let i = 0; i < 4; i++) { slide.push().translate(-0.012, 0.12 + i * 0.27, 0); slide.paint(C.brass, m(KIND.METAL, 0.5)).box(0.022, 0.03, W * 0.7, { center: true }); slide.pop(); }
  slide.push().translate(-0.035, RAMP.ext, 0); slide.paint(C.frame, m(KIND.PAINT, 0.2)).box(0.05, 0.05, W - 0.1, { center: true, bevel: 0.015 }); slide.pop();
  return [main.build({ crease: 35 }), slide.build({ crease: 35 })];
}

// panes shut with a warm blind: what is seen of the windows from far off, when the cabin is not drawn
function blinds() {
  const b = new Mesher();
  for (const o of OPEN) { if (o.id === 'door') continue; const P = outline(o, 0.12, 1.0), c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length, a[2] + p[2] / P.length], [0, 0, 0]), head = o.id[0] === 'w', col = head ? hex('#2b2422') : mix(INK.warm, hex('#6b3a22'), 0.35); for (let i = 0; i < P.length; i++) b.tri(c, P[i], P[(i + 1) % P.length], { color: (u, v, p) => (p === c ? col : scale(col, 0.4)), mat: m(0, 0.6, head ? 0.25 : 0.85) }); }
  return b.build({ crease: 60 });
}

// ---- what grows on the ship as you become someone: fixed places, more of them with depth
const HINGE = [halfWidth(-6.3, 4.1, 0.08), 4.1, -6.3];
const SPOTS = (() => { const R = new Rng(733, 'spots'), out = []; for (let i = 0; out.length < 54 && i < 900; i++) { const s = R.range(-7.6, 4.4), k = R.range(-3.5, 27.5); if (inHole(s, k, 0.3) || (s > 3.1 && s < 4.5 && k > 19.5) || [-7.3, -5.68, -3.66, -0.62, 3.12, 4.74].some((h) => Math.abs(s - h) < 0.42)) continue; if (out.some((o) => Math.hypot(o[0] - s, (o[1] - k) * 0.39) < 0.55)) continue; out.push([s, k, R.next(), R.next()]); } return out.sort((a, b) => a[0] - b[0] + (a[3] - b[3]) * 5); })();
const GROW = [
  (b, R, c) => { for (let i = 0; i < 4; i++) { b.push().translate(R.range(-0.16, 0.16), 0, R.range(-0.16, 0.16)).rotateY(R.range(0, 6)).rotateX(R.range(-0.5, 0.5)); b.paint(shift(c, { l: -0.35 + R.next() * 0.15 }), { gloss: 0.15 }).box(R.range(0.12, 0.26), R.range(0.05, 0.12), R.range(0.1, 0.2), { bevel: 0.03 }); b.pop(); } },
  (b, R, c) => { for (let i = 0; i < 5; i++) { const r = R.range(0.04, 0.09), h = R.range(0.06, 0.2); b.push().translate(R.range(-0.16, 0.16), 0, R.range(-0.16, 0.16)).rotateX(R.range(-0.4, 0.4)).rotateZ(R.range(-0.4, 0.4)); b.lathe([[r * 1.3, 0], [r * 0.8, h * 0.6], [r * 1.05, h], [r * 0.55, h * 0.9], [0, h * 0.4]], { sides: 7, color: (u, v) => mix(shift(c, { l: -0.3 }), mix(c, INK.bone, 0.5), v), mat: (u, v) => ({ gloss: 0.4, glow: v > 0.7 ? 0.25 : 0, ao: 0.5 + v * 0.5 }) }); b.pop(); } },
  (b, R, c) => { for (let i = 0; i < 3; i++) { const h = R.range(0.12, 0.3), x = R.range(-0.12, 0.12), z = R.range(-0.12, 0.12); b.tube([[x, 0, z], [x * 1.3, h * 0.6, z], [x * 1.6, h, z * 1.4]], [0.02, 0.014, 0.01], { sides: 4, color: C.rootPale, mat: { sway: 0 } }); b.push().translate(x * 1.6, h, z * 1.4); b.lathe([[0.012, 0], [0.055, 0.035], [0.04, 0.085], [0.0, 0.1]], { sides: 6, color: (u, v) => mix(c, hex('#ffd9a0'), v), mat: { glow: 0.9 } }); b.pop(); } },
  (b, R, c) => { for (let i = 0; i < 4; i++) { const a = R.range(0, 6.28), l = R.range(0.15, 0.4); b.blade([[0, 0.02, 0], [Math.sin(a) * l * 0.5, 0.1, Math.cos(a) * l * 0.5], [Math.sin(a) * l, 0.02, Math.cos(a) * l]], [0.03, 0.05, 0.01], [Math.cos(a), 0, -Math.sin(a)], { color: shift(c, { l: -0.12 }), mat: { gloss: 0.1 } }); } b.push().translate(0, 0.05, 0).scale(1, 0.6, 1); b.paint(shift(c, { l: -0.1 }), { gloss: 0.1 }).ball(0.1, { detail: 1 }); b.pop(); },
  (b, R, c) => { for (let i = 0; i < 5; i++) { const a = R.range(-0.7, 0.7), l = R.range(0.25, 0.55); b.blade([[0, 0, 0], [Math.sin(a) * l * 0.4, l * 0.35, -l * 0.3], [Math.sin(a) * l * 0.8, l * 0.45, -l * 0.9]], [0.012, 0.05, 0.008], [Math.cos(a), 0, Math.sin(a) * 0.5], { fold: 0.3, color: (u, v) => mix(shift(c, { l: -0.35 }), c, v), mat: { gloss: 0.2 } }); } },
  (b, R, c) => { for (let i = 0; i < 4; i++) { const h = R.range(0.12, 0.42), r = h * 0.17; b.push().translate(R.range(-0.1, 0.1), -0.02, R.range(-0.1, 0.1)).rotateY(R.range(0, 6)).rotateX(R.range(0.1, 0.65)); b.lathe([[r * 0.8, 0], [r, h * 0.7], [0, h]], { sides: 5, color: (u, v) => mix(shift(c, { l: -0.25 }), mix(c, INK.pale, 0.4), v), mat: (u, v) => ({ gloss: 0.95, glow: 0.12 + v * 0.35 }) }); b.pop(); } },
  (b, R, c) => { for (let i = 0; i < 5; i++) { b.push().translate(R.range(-0.2, 0.2), -0.02, R.range(-0.2, 0.2)).scale(1, 0.45, 1); b.paint(shift(c, { l: R.range(-0.22, -0.05) }), { gloss: 0.05 }).ball(R.range(0.07, 0.16), { detail: 1 }); b.pop(); } b.push().translate(R.range(-0.1, 0.1), 0.02, R.range(-0.1, 0.1)); b.lathe([[0.012, 0], [0.012, 0.09], [0.06, 0.085], [0.045, 0.125], [0, 0.14]], { sides: 7, color: (u, v) => (v < 0.3 ? INK.bone : shift(c, { h: -0.6 })), mat: { gloss: 0.3 } }); b.pop(); },
  (b, R, c) => { for (let i = 0; i < 4; i++) { const h = R.range(0.2, 0.5), a = R.range(0, 6.28); b.tube([[0, 0, 0], [Math.sin(a) * 0.05, h * 0.6, Math.cos(a) * 0.05], [Math.sin(a) * 0.18, h, Math.cos(a) * 0.18]], [0.012, 0.008, 0.005], { sides: 4, color: C.steel, mat: { gloss: 0.5 } }); b.push().translate(Math.sin(a) * 0.18, h, Math.cos(a) * 0.18); b.paint(c, { glow: 2 }).ball(0.022, { detail: 0 }); b.pop(); } },
];

export const parts = { hullMesh, roots, engine, fin, leg, doorParts };
export class Exterior {
  constructor(S) {
    this.root = new THREE.Group(); this.mat = outsideMaterial(S); this.uPower = S.uPower;
    const b = hullMesh(); b.add(roots()); b.add(engine()); const geo = b.build({ crease: 42 });
    const cells = new Cells([-6, -0.4, -10.6], [6, 5.6, 9.2], 0.08).fill(geo); this.ready = bake(geo, cells, null, { reach: 0.7, strength: 0.9 });
    const add = (g, parent = this.root) => { const o = cast(new THREE.Mesh(g, this.mat)); parent.add(o); return o; };
    this.hull = add(geo); this.triangles = b.triangles;
    // fins: left, right (mirrored), top
    const hw = (z) => halfWidth(HINGE[2] + z, HINGE[1], 0.04) - HINGE[0], hh = (z) => ceiling(-6.3 + z, 0, 0.04) - 4.62, f = fin(4.0, 3.9, 4.2, 1.8, 0.11, hw), g = fin(2.4, 2.6, 2.2, 0.0, 0.09, hh); this.tips = [f.tip, f.tip, g.tip]; this.fins = [];
    for (const sd of [1, -1]) { const h = new THREE.Group(); h.position.set(sd * HINGE[0], HINGE[1], HINGE[2]); const o = add(sd > 0 ? f.geo : mirror(f.geo), h); this.root.add(h); this.fins.push(h); h.userData = { sd, tip: f.tip }; }
    { const h = new THREE.Group(); h.position.set(0, 4.62, -6.3); const o = add(g.geo, h); o.rotation.z = Math.PI / 2; o.updateMatrix(); this.root.add(h); this.fins.push(h); }
    // whiskers under the chin, and a mast
    this.legs = LEGS.map(([x, z], i) => { const h = new THREE.Group(), front = i === 0, H = front ? 1.12 : 1.18; h.position.set(x, H, z); const ge = leg(front); add(x < 0 ? mirror(ge) : ge, h); this.root.add(h); return h; }); this.struts = this.legs.map((h) => { const o = cast(new THREE.Mesh(strut(), this.mat)); o.position.set(h.position.x, 0, h.position.z); this.root.add(o); return o; }); this.stand = [0, 0, 0];      // how much lower (or higher) than drawn each foot has to reach
    const [dm, ds] = doorParts(); this.door = new THREE.Group(); this.door.position.set(-RAMP.x0, DOOR.y0, DOOR.zm); add(dm, this.door); this.slides = Array.from({ length: 5 }, () => add(ds, this.door)); this.way = RAMP; this.root.add(this.door);
    this.blind = new THREE.Mesh(blinds(), this.mat); this.blind.visible = false; this.root.add(this.blind);
    // the light at the stern
    this.core = new THREE.Mesh(new Mesher().paint(INK.pale, { glow: 1 }).ball(0.4, { detail: 2 }).build({ crease: 80 }), outsideMaterial(S)); this.core.position.set(...CORE); this.root.add(this.core);
    this.halo = halo(INK.core, 1.2, 1.45, { fogged: 0.6 }); this.halo.position.set(...CORE); this.root.add(this.halo);
    this.flare = halo(INK.core, 0.3, 5, { fogged: 0.8 }); this.flare.position.set(0, TY, -9.2); this.root.add(this.flare);
    this.jet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.42, 1, 14, 6, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5), glowMat({ color: INK.core, power: 1, kind: 'flat', frag: 'float v = vUv.y; a = pow(1.0 - v, 2.0) * smoothstep(0.0, 0.08, v) * (0.8 + 0.2 * sin(uTime * 37.0 + v * 20.0)); a *= pow(abs(dot(normalize(vN), normalize(vP))), 1.5);' })); this.jet.position.set(0, TY, -9.0); fx(this.jet, 4); this.root.add(this.jet);
    // running lights: one mesh of small soft points
    this.lights = lightPoints([[...tipOf(f.tip, 1), 1, 0.35, 0.22, 0.5, 0], [...tipOf(f.tip, -1), 0.45, 0.9, 0.75, 0.5, 0], [0, 7.15, -8.6, 0.9, 0.95, 1, 0.45, 1], [...off(4.62, 12, 0.2), 1, 0.75, 0.45, 0.28, 2], ...[-5, -3, -1, 1, 3].flatMap((z) => [1, -1].map((s) => [s * 0.85, bellyY(0.85, z) - 0.03, z, 0.85, 0.7, 0.45, 0.16, 3])), [...off(4.34, 20.6, 0.12), 1, 0.72, 0.42, 0.3, 4], [...off(7.7, -6.5, 0.2), 0.8, 0.66, 0.46, 0.5, 5], [...off(7.7, 30.5, 0.2), 0.8, 0.66, 0.46, 0.5, 5]]); this.root.add(this.lights);
    // slow air under the lifting vents
    this._v = new THREE.Vector3(); this.growth = null; this._g = ''; this.bank = 0; this.leg = 1;
  }
  // what one made for her: a ring round the light at the stern, four nozzles underneath, two holds on her shoulders
  fit(gear) {
    const F = this.fitted || (this.fitted = {}), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
    for (const id of ['drive', 'jets', 'hold']) {
      const g = gear?.[id] || null, was = F[id]; if ((was?.gear || null) === g) continue; if (was) { for (const m of was.L) { cast(m, false); this.root.remove(m); } was.geo.dispose(); delete F[id]; } if (!g) continue; const geo = toolGeometry(g).geometry, L = [];
      const put = (p, y, z, k) => { const m = cast(new THREE.Mesh(geo, this.mat)); Y.set(...y).normalize(); X.crossVectors(Y, Z.set(...z)).normalize(); Z.crossVectors(X, Y); m.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); m.position.set(...p); m.scale.setScalar(k); this.root.add(m); L.push(m); };
      if (id === 'drive') put([0, TY, -8.85], [0, 1, 0], [0, 0, 1], 1.15); else if (id === 'jets') for (const [s, k] of [[5.0, 29.5], [5.0, 42.5], [-5.2, 29.5], [-5.2, 42.5]]) { const n = normal(s, k); put(off(s, k, -0.04), [n[0], n[1] - 0.7, n[2]], [0, 0, 1], 1.25); } else for (const k of [7.6, 16.4]) put(off(0.5, k, -0.12), normal(0.5, k), [0, 0, 1], 1.15); F[id] = { gear: g, geo, L };
    }
  }
  // the colour of one's guild as thin lines of light along her sides, and the sign of a season won, a grid of small lights behind the wing. null: none
  wear(tint, badge) {
    const key = JSON.stringify([tint, badge]); if (key === this._w) return; this._w = key; if (this.worn) { this.worn.geometry.dispose(); this.worn.material.dispose(); this.root.remove(this.worn); this.worn = null; } if (!tint && !badge) return; const P = [], C3 = [], N = [], I = [];
    const quad = (a, b, c, d, n, col) => { const i = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let j = 0; j < 4; j++) { N.push(...n); C3.push(...col); } I.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); };
    for (const side of [-1, 1]) {
      const K = (k) => 12 + side * k; if (tint) for (const [k, s0, s1] of [[5.6, -6.6, 5.2], [10.6, -7.2, 6.2]]) for (let s = s0; s < s1; s += 0.22) { const e = s + 0.2, a = K(k), b = K(k + 0.2); if (inHole(s, a, 0.12) || inHole(e, a, 0.12)) continue; quad(off(s, a, 0.03), off(e, a, 0.03), off(s, b, 0.03), off(e, b, 0.03), normal(s, a), tint); }
      const clear = ([s0, k0]) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) if (inHole(s0 + x * 0.17, K(k0 + y * 0.44), 0.1)) return false; return true; }, [s0, k0] = [7, 5.4, 3.8, 9.4, 11].flatMap((k) => [-3.05, -5.3, -0.2, 0.7, 1.6].map((s) => [s, k])).find(clear) || [-3.05, 7];
      if (badge) badge.rows.forEach((r, y) => r.forEach((v, x) => { if (!v) return; const s = s0 + x * 0.17, k = K(k0 + y * 0.44), k2 = K(k0 + y * 0.44 + 0.36), e = s + 0.14; quad(off(s, k, 0.03), off(e, k, 0.03), off(s, k2, 0.03), off(e, k2, 0.03), normal(s, k), badge.tint.map((c) => c * 0.8)); }));
    }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I);
    this.worn = new THREE.Mesh(g, glowMat({ vertexColors: true, kind: 'flat', power: 1, fogged: 0.6, frag: 'a *= 0.8 + 0.2 * sin(uTime * 0.7 + vP.z * 0.3);' })); fx(this.worn, 5); this.root.add(this.worn);
  }
  setGrowth(chord, depth) {
    const key = chord.map((v) => v.toFixed(2)).join() + '|' + depth; if (key === this._g) return; this._g = key;
    if (this.growth) { this.growth.geometry.dispose(); cast(this.growth, false); this.root.remove(this.growth); this.growth = null; }
    const n = Math.min(SPOTS.length, Math.round(depth <= 0 ? 0 : 3 + 9.5 * Math.log2(1 + depth))); if (!n) return;
    const b = new Mesher(), ord = chord.map((v, i) => [v, i]).filter((x) => x[0] > 0.05).sort((a, c) => c[0] - a[0]); if (!ord.length) return; const sum = ord.reduce((s, x) => s + x[0], 0);
    SPOTS.slice(0, n).forEach(([s, k, r, q], i) => { let t = ord[0][1], v = r * sum; for (const [w, j] of ord) { if ((v -= w) <= 0) { t = j; break; } } const R = new Rng(i * 77 + t, 'grow'), z = (1.15 + 0.9 * q) * (0.75 + 0.6 * Math.min(1, depth / 12)); b.push().aim(off(s, k, -0.01), normal(s, k)).scale(z); GROW[t](b, R, TINT[t]); b.pop(); });
    this.growth = cast(new THREE.Mesh(b.build({ crease: 40 }), this.mat)); this.root.add(this.growth);
  }
  update(dt, t, st, far) {
    const thr = st.throttle || 0, pw = st.power ?? 1, land = st.landed ?? 0, ramp = st.ramp ?? 0, fold = st.folding || 0;
    this.bank = damp(this.bank, st.bank || 0, 4, dt); const br = Math.sin(t * 0.9) * 0.012;
    this.fins.forEach((h, i) => { if (i < 2) { const sd = h.userData.sd; h.rotation.set(sd * this.bank * 0.22 + thr * 0.03, 0, sd * (0.02 + 0.12 * land + br - 0.16 * thr - 0.25 * fold) + this.bank * 0.25); } else h.rotation.set(0, 0, -this.bank * 0.25); const T = this.tips[i], v = this._v.set(i === 1 ? -T[0] : i ? 0 : T[0], i > 1 ? T[0] : T[1], T[2]); h.updateMatrix(); v.applyMatrix4(h.matrix); const a = this.lights.geometry.attributes.position; for (let j = 0; j < 4; j++) a.setXYZ(i * 4 + j, v.x, v.y, v.z); a.needsUpdate = true; });
    const l = smooth(0, 1, land); this.legs.forEach((h, i) => { h.rotation.x = (1 - l) * -1.72; h.scale.setScalar(lerp(0.55, 1, smooth(0, 0.7, land))); h.position.y = (i ? 1.18 : 1.12) - 0.0 + (1 - l) * 0.16; h.visible = land > 0.01; const k = this.stand[i] * smooth(0.45, 1, land), o = this.struts[i]; h.position.y += k; o.visible = k < -0.12; if (o.visible) { o.position.y = i ? 1.18 : 1.12; o.scale.y = -k + 0.05; } });
    const a = lerp(RAMP.shut, Math.PI / 2 + this.way.down, smooth(0, 0.8, ramp)); this.door.rotation.z = a; const more = (this.way.total - RAMP.L) * smooth(0.55, 1, ramp); this.slides.forEach((o, i) => { o.position.set(-0.034 * i, RAMP.L - RAMP.ext - 0.04 + Math.min(more, (i + 1) * (RAMP.ext - 0.06)), 0); o.visible = i ? more > i * (RAMP.ext - 0.06) : ramp > 0.02; });      // one step out of the other, as many as the ground asks for
    const puls = 0.93 + 0.07 * Math.sin(t * 1.3), glow = pw * (0.55 + 1.5 * thr + 0.7 * fold) * puls; this.core.material.uniforms.uGlow.value = 0.5 + 2.2 * glow; this.halo.material.uniforms.uPower.value = (0.3 + 0.8 * glow) * (1 - 0.7 * fold); this.flare.material.uniforms.uPower.value = 0.16 * thr * pw * (1 - 0.6 * fold); this.jet.scale.set(1, 1, 0.4 + 5.0 * thr + 9 * fold); this.jet.material.uniforms.uPower.value = pw * (0.8 * thr + 0.25 * fold); this.jet.visible = thr + fold > 0.02;
    this.lights.material.uniforms.uNight.value = pw * lerp(0.25, 1, st.night ?? 0); this.lights.material.uniforms.uRamp.value = ramp;
    this.blind.visible = far;
  }
}
const tipOf = (t, sd) => [sd * (HINGE[0] + t[0]), HINGE[1] + t[1] + 0.25, HINGE[2] + t[2] + 0.1];
function mirror(g) { const o = g.clone(), P = o.attributes.position.array, N = o.attributes.normal.array, I = o.index.array; for (let i = 0; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; } for (let i = 0; i < I.length; i += 3) { const a = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = a; } o.computeBoundingSphere(); return o; }

// many small halos in one draw: [x, y, z, r, g, b, size, kind]. kinds: 0 steady, 1 slow blink, 2 steady small, 3 belly row, 4 door, 5 head lamps
function lightPoints(L) {
  const n = L.length, P = new Float32Array(n * 12), Q = new Float32Array(n * 8), Cc = new Float32Array(n * 12), K = new Float32Array(n * 8), I = [];
  L.forEach((l, i) => { for (let j = 0; j < 4; j++) { P.set(l.slice(0, 3), i * 12 + j * 3); Q.set([j & 1 ? 1 : -1, j & 2 ? 1 : -1], i * 8 + j * 2); Cc.set(l.slice(3, 6), i * 12 + j * 3); K.set(l.slice(6, 8), i * 8 + j * 2); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['q', Q, 2], ['color', Cc, 3], ['kk', K, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(I);
  const mm = glowMat({ vertexColors: true, kind: 'halo', fogged: 0.7, uniforms: { uNight: { value: 1 }, uRamp: { value: 0 }, uT: U.uTime }, pars: 'attribute vec2 q, kk; uniform float uNight, uRamp, uT;', vert: `vec4 c0 = modelMatrix * vec4(position, 1.0); float bl = kk.y == 1.0 ? smoothstep(0.75, 1.0, sin(uT * 1.6)) : kk.y == 4.0 ? 0.3 + uRamp : 1.0; vC = color * bl * uNight; vec3 F = normalize(c0.xyz), R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), W = cross(F, R); vUv = q * 0.5 + 0.5; vP = c0.xyz + (R * q.x + W * q.y) * kk.x * (0.8 + 0.012 * length(c0.xyz)) - F * 0.12; vN = F; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (true) return;` });
  const o = new THREE.Mesh(g, mm); fx(o, 6); o.frustumCulled = false; return o;
}
