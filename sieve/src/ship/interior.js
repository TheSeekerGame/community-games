// The inside of the ship: home. One long room under black ribs, all of it one mesh, lit by
// what comes in at the windows and by a few small lamps.
//
//   nose   the great window, a seat, worn instruments
//   z 3.7  right: the door and its ramp. left: coats, boots, a plant
//   z 1.4  left: the table under the big window. right: the galley, coffee, the still
//   z -2   the eye in the roof over a rug. left: garden. right: terminal, shelf of finds
//   z -4.5 right: the bunk. left: the column of water, a sea chest
//   z -6   the heart
// Everything here is placed from the floor: at(b, x, y, z) with y = 0 the deck.
import { Mesher, spline } from '../gfx/kit.js';
import { hex, mix, scale, INK } from '../core/color.js';
import { Rng } from '../core/hash.js';
import { lerp } from '../core/math.js';
import { FLOOR, WALL, OPEN, DOOR, open, point, halfWidth, ceiling, skin, outline } from './hull.js';
import { KIND, m } from './skin.js';
import { vine, RAMP } from './exterior.js';
import { Q, at, bx, face, rod, loop, ring, book, row, jar, bottle, pot, fern, kelp, trail, moss, stool, pendant, mugs, lantern, drape, lute } from './props.js';
import { mug } from './coffee.js';

const F = FLOOR, wall = (z, y) => halfWidth(z, F + y), top = (z, x = 0) => ceiling(z, x) - F;
export const REAR = -6.6, FRONT = 8.1;

// ---- where things are. Positions from the ground (ship frame).
export const LAMP = {
  galley: [-2.18, F + 1.86, 1.22, 5.0], table: [2.27, F + 0.93, 0.92, 3.4], bunk: [-1.98, F + 1.28, -5.28, 3.4], heart: [0, F + 1.35, -6.0, 7.0], garden: [2.24, F + 2.06, -2.1, 3.2], helm: [0, F + 1.05, 6.6, 3.0], tank: [1.72, F + 0.45, -4.05, 3.2], terminal: [-2.2, F + 1.12, -1.2, 2.2], shelf: [-1.95, F + 1.72, -2.70, 1.7],
};
export const MACHINE = [-2.74, F + 0.945, 1.76], STILL = [-2.70, F + 0.945, 0.50], WATER = { pos: [1.72, F + 0.42, -4.05], radius: 0.36, height: 1.72 }, HEART = [0, F + 1.35, -6.0];
export const GARDEN = [[2.32, F + 0.54, -1.36], [2.62, F + 0.54, -1.78], [2.30, F + 0.54, -2.16], [2.62, F + 0.54, -2.56], [2.32, F + 0.54, -2.92], [2.86, F + 1.34, -1.45], [2.86, F + 1.34, -2.08], [2.86, F + 1.34, -2.70]];
export const SHELF = (() => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push([-2.62, F + 0.965 + r * 0.375, -2.23 - c * 0.305]); return o; })();

export function solids() {
  return [
    [1.78, 2.62, 0.72, 2.08], [0.92, 1.56, 0.74, 2.06],                                            // table, bench
    [-3.4, -2.2, -0.3, 3.0],                                                                      // galley
    [-3.4, -1.92, -1.95, -0.6], { x: -1.55, z: -1.2, r: 0.2 },                                     // desk, stool
    [-3.4, -2.12, -3.42, -2.0], [-3.4, -1.22, -5.7, -3.4],                                          // shelf, bunk
    [1.88, 3.4, -3.25, -0.9], { x: 1.72, z: -4.05, r: 0.5 }, [1.1, 3.4, -5.6, -4.68],                // garden, water, chest
    { x: 0, z: -6.0, r: 0.72 }, { x: 0, z: 5.62, r: 0.42 }, [2.1, 3.4, 3.2, 4.5],                   // heart, seat, coats
    [-3, -1.12, 4.95, 7.4], [1.12, 3, 4.95, 7.4], [-3, 3, 6.62, 9],                                 // consoles
  ];
}

// ---------------------------------------------------------------- the shell
function shell(b) {
  const rail = -0.95;                                           // columns: below this, boards; above it, padding
  const zone = (k) => (k > 24.5 ? 24 - k : k > 12 ? 24 - k : k);   // both sides alike: 12 the crown, 0 the middle of the wall
  skin(b, {
    inset: WALL, flip: true, s0: -6.9, s1: 8.52, skip: (V) => V.every((p) => p[1] < F - 0.03),
    color: (s, k, p, mid) => { const q = zone(mid[1]); if (mid[0] > 4.8) return mix(Q.dark, Q.panel, 0.5); if (q < rail) return Q.wain; return q > 8.2 ? Q.panel : q > 6.2 ? Q.padDark : Q.pad; },
    mat: (s, k, p, mid) => { const q = zone(mid[1]); if (mid[0] > 4.8) return m(KIND.PAINT, 0.25); return q < rail ? m(KIND.WOODY, 0.3) : q > 8.2 ? m(KIND.PAINT, 0.2) : m(KIND.PAD, 0.12); },
  });
  // the wall seen in every opening, and what trims it
  for (const o of OPEN) {
    const A = outline(o, 0.0), B = outline(o, WALL, 1.03), n = A.length, wd = o.id === 'table' || o.id === 'galley' || o.id === 'port' || o.id === 'port2' || o.id === 'garden', col = wd ? Q.wood : o.id === 'door' ? Q.ochre : Q.dark, mt = m(wd ? KIND.WOOD : KIND.PAINT, 0.35);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad(A[i], A[j], B[j], B[i], { color: col, mat: mt }); }
    if (o.id === 'door') continue;
    const G = outline(o, WALL + 0.012, 1.05); loop(b, G, o.id[0] === 'w' ? 0.03 : o.id === 'table' ? 0.05 : 0.04, { sides: o.id[0] === 'w' ? 3 : 4, color: wd ? Q.wood : Q.iron, mat: m(wd ? KIND.WOOD : KIND.METAL, 0.45) });
  }
  // aft wall
  { const Z = REAR, n = 8, rows = []; for (let j = 0; j <= 5; j++) { const r = []; for (let i = 0; i <= n; i++) { const yy = lerp(0.12, top(Z) - 0.03, j / 5), x = lerp(-1, 1, i / n) * (wall(Z, yy) + 0.05); r.push([x, F + yy + (j === 5 ? 0.06 : j ? 0 : -0.12), Z]); } rows.push(r); } b.grid(rows, { color: (u, v) => mix(Q.dark, Q.panel, v), mat: m(KIND.PAINT, 0.06) }); }
  // deck, a little past the walls so there is no seam
  { const rows = [], zs = []; for (let z = REAR; z < FRONT; z += 0.42) zs.push(z); zs.push(FRONT); for (const z of zs) { const w = wall(z, 0) + 0.08, r = []; for (let i = 0; i <= 13; i++) r.push([lerp(-w, w, i / 13), F, z]); rows.push(r); } b.grid(rows, { flip: true, color: Q.woodDark, mat: (u, v, p) => (p[2] > 4.65 ? m(KIND.DECK, 0.35) : m(KIND.DECK, 0.62)) }); }
  // the sill of the door, and light along it
  { const x0 = wall(DOOR.zm, 0) - 0.12, x1 = RAMP.x0 + 0.02; face(b, [[-x0, F + 0.012, DOOR.z0], [-x1, F + 0.012, DOOR.z0], [-x1, F + 0.012, DOOR.z1], [-x0, F + 0.012, DOOR.z1]], [0, 1, 0], { color: Q.steel, mat: m(KIND.METAL, 0.5) }); face(b, [[-x0, F + 0.012, DOOR.z0], [-x0, F, DOOR.z0], [-x0, F, DOOR.z1], [-x0, F + 0.012, DOOR.z1]], [1, 0, 0], { color: Q.brass, mat: m(KIND.METAL, 0.5) }); face(b, [[-x1, F + 0.012, DOOR.z0], [-x1, F - 0.03, DOOR.z0], [-x1, F - 0.03, DOOR.z1], [-x1, F + 0.012, DOOR.z1]], [-1, 0, 0], { color: Q.iron, mat: m(KIND.METAL, 0.4) }); }
  // door frame inside: painted, worn
  { const o = open('door'), G = outline(o, WALL + 0.01, 1.07).filter((p) => p[1] > F - 0.05); G.sort((a, c) => 0); const lo = G.reduce((k, p, i) => (p[1] < G[k][1] && p[2] < DOOR.zm ? i : k), 0), P = [...G.slice(lo), ...G.slice(0, lo)]; loop(b, P, 0.05, { sides: 4, color: Q.ochre, mat: m(KIND.PAINT, 0.35) }); }
  // rails where boards meet padding, both sides, stopping at the openings
  for (const [sd, runs] of [[1, [[-6.5, -5.3], [-4.1, -3.28], [3.12, 4.6]]], [-1, [[-6.5, -5.3], [-5.4, 0.2], [2.6, 3.2], [4.32, 4.6]]]]) for (const [a, c] of runs) { const P = [], n = Math.max(1, Math.round((c - a) / 0.7)); for (let i = 0; i <= n; i++) { const z = lerp(a, c, i / n), k = sd > 0 ? -1 : 25, q = point(z, k, WALL + 0.012); P.push(q); } b.tube(P, 0.032, { sides: 5, color: Q.wood, mat: m(KIND.WOOD, 0.45) }); }
}

// ribs, roots, cables: what holds the roof up
function bones(b, R) {
  const IN = { inset: WALL - 0.02, d: 0.2, gloss: 0.22 }, ON = { ...IN, inset: WALL + 0.012, d: 0.55 };
  const arch = (s, r, a, c, seed, w = 0.05) => { const way = []; for (let i = 0; i <= 17; i++) way.push([s + w * Math.sin(i * 0.8 + seed), lerp(a, c, i / 17)]); vine(b, way, (t) => r * (0.8 + 0.35 * Math.abs(t - 0.5) * 2), { ...IN, per: 1, sides: r > 0.08 ? 6 : 5, seed, knots: 0.22 }); };
  arch(4.66, 0.115, -3.6, 27.6, 3); arch(4.52, 0.06, -3.6, 27.6, 8, 0.12);
  arch(3.08, 0.085, -3.5, 20.5, 12, 0.03); arch(-0.60, 0.115, -3.5, 27.5, 21); arch(-0.76, 0.05, -3.5, 27.5, 26, 0.1); arch(-3.48, 0.10, -3.5, 27.5, 31, 0.04); arch(-5.62, 0.10, -3.4, 27.4, 44, 0.06);
  // feet of the ribs, running out over the deck
  for (const [s, sd] of [[4.6, 1], [4.6, -1], [-0.65, 1], [-3.45, 1], [3.05, 1]]) for (let i = 0; i < 2; i++) { const x = sd * (wall(s, 0.12) - 0.05), dz = (i ? 1 : -1) * R.range(0.1, 0.32), l = R.range(0.3, 0.55); b.tube(spline([[x, F + 0.3, s], [x - sd * 0.08, F + 0.09, s + dz * 0.4], [x - sd * l * 0.6, F + 0.018, s + dz], [x - sd * l, F + 0.006, s + dz * 1.5]], 3), [0.06, 0.055, 0.048, 0.042, 0.036, 0.03, 0.024, 0.018, 0.013, 0.006], { sides: 4, color: Q.root, mat: m(KIND.ROOT, 0.3) }); }
  // the spine of the roof parts round the eye
  vine(b, [[-6.4, 12], [-5.0, 12.3], [-3.8, 11.8], [-3.1, 12]], () => 0.085, { ...IN, per: 3, seed: 5 });
  for (const sd of [1, -1]) vine(b, [[-3.15, 12], [-2.85, 12 + sd * 1.4], [-2.35, 12 + sd * 2.05], [-1.8, 12 + sd * 2.05], [-1.3, 12 + sd * 1.3], [-0.85, 12]], () => 0.062, { ...IN, per: 3, seed: 6 + sd });
  vine(b, [[-0.9, 12], [0.6, 11.7], [2.2, 12.35], [3.6, 11.9], [4.7, 12]], () => 0.08, { ...IN, per: 2, seed: 9 });
  // side branches, down to the corners of the windows
  for (const w of [[[0.3, 12], [0.5, 9.6], [0.2, 7.4], [0.35, 5.6]], [[2.3, 12.2], [2.6, 9.8], [2.75, 7.2], [3.0, 5.3], [3.06, 3]], [[1.2, 12], [1.0, 14.6], [1.3, 17.2], [2.1, 19.4], [2.62, 21.5]], [[-0.2, 12], [-0.25, 15], [0.1, 18.4], [0.12, 21.4], [0.0, 23.6]], [[-4.2, 12], [-4.5, 15], [-4.0, 18], [-4.12, 20.5], [-4.2, 22]], [[-4.6, 12], [-4.1, 8.5], [-4.2, 5]], [[3.4, 12], [3.7, 15.5], [3.3, 18.5], [3.12, 21], [3.14, 24.5]]]) vine(b, w, 0.062, { ...ON, per: 3, sides: 4, taper: 0.07, seed: w[0][0] * 9 });
  // a few fine ones reach over the big window
  vine(b, [[-0.45, 5.2], [0.0, 4.5], [0.35, 3.9], [0.5, 3.1], [0.85, 2.7]], 0.026, { inset: 0.05, d: 0.2, taper: 0.1, sides: 5, seed: 61 }); vine(b, [[3.05, 4.8], [2.6, 4.45], [2.0, 4.5], [1.7, 4.2]], 0.024, { inset: 0.05, d: 0.2, taper: 0.1, sides: 5, seed: 63 }); vine(b, [[-0.4, -2.2], [0.0, -1.7], [0.1, -0.8], [0.35, -0.2]], 0.022, { inset: 0.05, d: 0.2, taper: 0.1, sides: 5, seed: 64 });
  // mullions of the great window
  for (const [k, r] of [[-2, 0.05], [3, 0.055], [8, 0.07], [16, 0.07], [21, 0.055], [26, 0.05]]) { const way = []; for (let i = 0; i <= 8; i++) way.push([lerp(4.72, 8.4, i / 8), k + 0.12 * Math.sin(i * 1.3 + k)]); vine(b, way, (t) => r * lerp(1.2, 0.7, t), { ...IN, per: 1, sides: 5, seed: k }); }
  // cables and a pipe along the roof, sagging from hook to hook
  for (const [k, r, c, sag, a, z] of [[8.6, 0.014, Q.black, 0.07, -6.2, 4.5], [8.9, 0.010, Q.rust, 0.10, -6.2, 4.5], [15.3, 0.016, Q.black, 0.06, -6.2, 4.5], [15.0, 0.009, Q.bone, 0.11, -3.4, 4.5]]) { const P = [], hooks = [-6.2, -5.6, -3.48, -0.65, 1.2, 3.08, 4.6].filter((v) => v >= a - 0.01 && v <= z + 0.2); for (let h = 0; h < hooks.length - 1; h++) for (let i = 0; i < 3; i++) { const t = i / 3, q = point(lerp(hooks[h], hooks[h + 1], t), k, WALL + 0.06); P.push([q[0] * 0.985, q[1] - sag * Math.sin(t * Math.PI) - 0.02, q[2]]); } b.tube(P, r, { sides: 3, color: c, mat: m(0, 0.35) }); }
  { const P = []; for (let i = 0; i <= 8; i++) P.push(point(lerp(-6.5, 4.4, i / 8), 17.1, WALL + 0.055)); b.tube(P, 0.032, { sides: 6, color: Q.copper, mat: m(KIND.METAL, 0.65) }); for (const z of [-4.4, -2.0, 0.6, 2.0]) { at(b, ...point(z, 17.1, WALL + 0.055)).rotateX(Math.PI / 2); b.lathe([[0.034, -0.03], [0.045, -0.025], [0.045, 0.025], [0.034, 0.03]], { sides: 6, color: Q.brass, mat: m(KIND.METAL, 0.6) }); b.pop(); } }
}

// ---------------------------------------------------------------- the helm
// the desk goes round the seat: angle, distance, height over the deck. outline.js draws its lines from the same numbers
export const DESK = { z: 5.55, wide: 1.72, top: 0.85, profile: [[1.34, 0], [1.30, 0.5], [1.17, 0.64], [1.18, 0.665], [1.54, 0.835], [1.60, 0.85], [1.72, 0.85]] };
export const desk = (a, r, h) => [Math.sin(a) * r, F + h, DESK.z + Math.cos(a) * r];
export const slope = (a, t) => desk(a, lerp(1.18, 1.54, t), lerp(0.665, 0.835, t)), TILT = Math.atan2(0.17, 0.36);      // the face that carries the dials: t from the hands to the glass
export function deskEdge(a) { const s = Math.sin(a), c = Math.cos(a); let lo = 1.7, hi = 4; for (let j = 0; j < 16; j++) { const r = (lo + hi) / 2, z = DESK.z + c * r; Math.abs(s * r) < halfWidth(Math.min(z, 8.6), F + DESK.top, WALL) && z < 8.55 ? (lo = r) : (hi = r); } return lo + 0.08; }      // how far it reaches, to the glass
// [angle, t, radius] a dial, [angle, t, width, height] a readout
export const DIALS = [[0, 0.56, 0.088], [0.2, 0.6, 0.058], [-0.2, 0.6, 0.058], [0.36, 0.42, 0.036], [-0.36, 0.42, 0.036], [0.36, 0.78, 0.034], [-0.36, 0.78, 0.034], [0.58, 0.62, 0.2, 0.1], [-0.58, 0.62, 0.2, 0.1], [0.84, 0.6, 0.05], [-0.84, 0.6, 0.05], [1.0, 0.72, 0.036], [-1.02, 0.72, 0.036], [1.24, 0.6, 0.15, 0.12], [-1.26, 0.6, 0.062], [1.48, 0.6, 0.044]];
function helm(b, R) {
  const y = (v) => F + v, pol = desk, pro = DESK.profile, N = 14, A = DESK.wide, rows = [];
  for (let i = 0; i <= N; i++) { const a = lerp(A, -A, i / N); rows.push(pro.map(([r, h]) => pol(a, r, h))); }
  b.grid(rows, { flip: true, color: (u, v, p) => (p[1] > F + 0.8 ? Q.leather : p[1] > F + 0.63 ? Q.panel : Q.dark), mat: (u, v, p) => m(p[1] > F + 0.8 ? KIND.LEATHER : KIND.PAINT, 0.35) });
  // the deck between the console and the glass
  { const D = []; for (let i = 0; i <= N; i++) { const a = lerp(A, -A, i / N), r1 = deskEdge(a), r = []; for (let j = 0; j <= 3; j++) r.push(pol(a, lerp(1.72, r1, j / 3), 0.85)); D.push(r); } b.grid(D, { flip: true, color: Q.leather, mat: m(KIND.LEATHER, 0.22) }); }
  for (const sd of [1, -1]) { const a = sd * A; const E = pro.map(([r, h]) => pol(a, r, h)); for (let i = 0; i < E.length - 1; i++) face(b, [E[i], E[i + 1], [sd * 2.3, E[i + 1][1], E[i + 1][2]], [sd * 2.3, E[i][1], E[i][2]]], [0, 0, -1], { color: Q.dark, mat: m(KIND.PAINT, 0.3) }); }
  // a padded lip where the hands rest
  { const P = []; for (let i = 0; i <= 14; i++) P.push(pol(lerp(A, -A, i / 14), 1.165, 0.655)); b.tube(P, 0.026, { sides: 6, color: Q.leather, mat: m(KIND.LEATHER, 0.4) }); }
  // the sloping face carries the dials. (r, h) at t along the slope
  let id = 1; const tilt = TILT;
  const on = (a, t, fn) => { const p = slope(a, t); b.push().translate(...p).rotateY(a + Math.PI).rotateX(tilt); fn(); b.pop(); };
  const dial = (a, t, r) => on(a, t, () => { const g = id++ / 64; b.lathe([[r * 1.2, -0.004], [r * 1.14, 0.017], [r, 0.008]], { sides: 9, color: Q.brass, mat: m(KIND.METAL, 0.6) }); b.quad([-r, 0.009, r], [r, 0.009, r], [r, 0.009, -r], [-r, 0.009, -r], { color: (u, v) => [1 - u, v, g], mat: m(KIND.GAUGE, 0.6, 1.0) }); });
  const read = (a, t, w, h) => on(a, t, () => { const g = id++ / 64; bx(b, 0, -0.004, 0, w + 0.02, 0.012, h + 0.02, { color: Q.black, mat: m(0, 0.4) }); b.quad([-w / 2, 0.0095, h / 2], [w / 2, 0.0095, h / 2], [w / 2, 0.0095, -h / 2], [-w / 2, 0.0095, -h / 2], { color: (u, v) => [1 - u, v, g], mat: m(KIND.READOUT, 0.6, 1.0) }); });
  const keys = (a, t, n, step) => on(a, t, () => { for (let i = 0; i < n; i++) { const c = R.pick([Q.bone, Q.bone, Q.steel, Q.ochre, Q.red]), lit_ = R.chance(0.16); bx(b, (i - (n - 1) / 2) * step, 0, 0, step * 0.62, 0.012, 0.018, { color: lit_ ? R.pick([INK.warm, hex('#e05a30')]) : scale(c, 0.8), mat: m(0, 0.4, lit_ ? 1.1 : 0) }); } });
  const flips = (a, t, n, step) => on(a, t, () => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * step; b.push().translate(x, 0, 0).rotateX(R.chance(0.5) ? 0.5 : -0.5); b.lathe([[0.004, 0], [0.005, 0.026], [0, 0.031]], { sides: 4, color: Q.steel, mat: m(KIND.METAL, 0.8) }); b.pop(); } });
  for (const [a, t, w, h] of DIALS) h ? read(a, t, w, h) : dial(a, t, w);
  keys(0.14, 0.16, 6, 0.028); keys(-0.14, 0.16, 6, 0.028); keys(0.58, 0.2, 9, 0.026); keys(-0.58, 0.2, 9, 0.026); flips(0.92, 0.22, 7, 0.032); flips(-0.92, 0.22, 7, 0.032); keys(1.24, 0.2, 6, 0.028); flips(-1.26, 0.18, 6, 0.032); flips(0.42, 0.14, 3, 0.03); flips(-0.42, 0.14, 3, 0.03);
  // levers in their slots, wooden knobs, on the right hand
  for (let i = 0; i < 3; i++) { const p = slope(-1.5 + i * 0.045, 0.45 + (i % 2) * 0.05), l = 0.14; bx(b, p[0], p[1] - 0.02, p[2], 0.2, 0.03, 0.02, { color: Q.black, mat: m(0, 0.3) }); const e = [p[0] + 0.05 - i * 0.05, p[1] + l, p[2]]; rod(b, p, e, 0.007, Q.steel, m(KIND.METAL, 0.8), 6); at(b, e[0], e[1] - 0.01, e[2]).ball(0.021, { detail: 1, color: i === 1 ? Q.rust : Q.wood, mat: m(KIND.WOOD, 0.5) }); b.pop(); }
  // the yoke: a bent root, wrapped where it is held
  b.tube(spline([[0, y(0.02), 6.45], [0, y(0.36), 6.5], [0, y(0.58), 6.38], [0, y(0.68), 6.22]], 2), [0.05, 0.046, 0.042, 0.038, 0.034, 0.03, 0.026], { sides: 6, color: Q.root, mat: m(KIND.ROOT, 0.35) });
  for (const sd of [1, -1]) { const P = spline([[0, y(0.68), 6.22], [sd * 0.12, y(0.665), 6.2], [sd * 0.19, y(0.72), 6.17], [sd * 0.185, y(0.82), 6.15]], 2); b.tube(P, P.map((_, i) => 0.024 - i * 0.001), { sides: 6, color: (u, v) => (v > 0.5 ? Q.leather : Q.root), mat: (u, v) => m(v > 0.5 ? KIND.LEATHER : KIND.ROOT, 0.4) }); at(b, sd * 0.185, y(0.83), 6.15).ball(0.013, { detail: 0, color: Q.brass, mat: m(KIND.METAL, 0.7) }); b.pop(); }
  // the seat: old leather, a sheepskin thrown over it
  at(b, 0, F, 5.55); b.lathe([[0.26, 0], [0.26, 0.03], [0.08, 0.06], [0.06, 0.28], [0.16, 0.34], [0, 0.34]], { sides: 14, color: Q.iron, mat: m(KIND.PAINT, 0.4) });
  const pad = (rowsAt, c, k = KIND.LEATHER) => { const rr = rowsAt.map(([z, yy, w, h, r]) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283, s = Math.sin(a), q = Math.cos(a), e = 0.45; return [Math.sign(s) * Math.pow(Math.abs(s), e) * w, yy + Math.sign(q) * Math.pow(Math.abs(q), e) * h * (1) + (r || 0) * Math.abs(s), z]; })); const f = rr[0].map(() => [0, rowsAt[0][1], rowsAt[0][0]]), l = rr[0].map(() => [0, rowsAt.at(-1)[1], rowsAt.at(-1)[0]]); b.grid([f, ...rr, l], { wrap: true, color: c, mat: m(k, 0.32) }); };
  pad([[-0.27, 0.42, 0.24, 0.05], [-0.22, 0.42, 0.275, 0.075], [0.0, 0.42, 0.285, 0.075, 0.02], [0.2, 0.42, 0.27, 0.07], [0.27, 0.41, 0.24, 0.04]], Q.leather);
  b.push().translate(0, 0.46, -0.25).rotateX(-Math.PI / 2 - 0.2); pad([[0.0, 0, 0.24, 0.06], [0.08, 0, 0.27, 0.075, 0.05], [0.4, 0, 0.27, 0.07, 0.07], [0.62, 0, 0.23, 0.06, 0.05], [0.7, 0, 0.15, 0.05], [0.88, 0.01, 0.15, 0.055, 0.02], [0.93, 0.01, 0.12, 0.03]], Q.leather); b.pop();
  for (const sd of [1, -1]) { b.tube(spline([[sd * 0.3, 0.38, -0.16], [sd * 0.34, 0.56, -0.2], [sd * 0.335, 0.645, -0.1], [sd * 0.33, 0.65, 0.16]], 3), 0.022, { sides: 6, color: Q.iron, mat: m(KIND.METAL, 0.5) }); bx(b, sd * 0.33, 0.655, 0.05, 0.07, 0.035, 0.28, { bevel: 0.012, color: Q.leather, mat: m(KIND.LEATHER, 0.35) }); }
  { const rows2 = [], lean = (y) => -0.25 - (y - 0.46) * 0.2, N = 9; for (let j = 0; j <= N; j++) { const v = j / N, r = [], t = v * 1.42, up = 0.62; let Y, Z; if (t < up) { Y = 0.56 + t; Z = lean(Y) - 0.092; } else if (t < up + 0.2) { const q = (t - up) / 0.2; Y = 1.18 + 0.022 * Math.sin(q * 3.14); Z = lean(1.18) - 0.092 + q * 0.184; } else { Y = 1.18 - (t - up - 0.2); Z = lean(Y) + 0.096; } for (let i = 0; i <= 8; i++) { const u = i / 8 * 2 - 1, w = 0.245 * (1 + 0.10 * Math.sin(v * 9 + 1) - 0.35 * Math.pow(Math.abs(v * 2 - 1), 6)); r.push([u * w, Y + 0.03 * Math.sin(u * 2.4 + j) * (j === 0 || j === N ? 1.4 : 0), Z + (Z > lean(Y) ? 1 : -1) * (0.012 + 0.012 * Math.sin(i * 2.3 + j * 1.7)) - Math.abs(u * u * u) * 0.05 * (t < up ? -1 : 1)]); } rows2.push(r); } const o = { color: (u, v) => mix(hex('#5d5443'), hex('#8b8370'), 0.5 + 0.5 * Math.sin(u * 23 + v * 31)), mat: m(KIND.CLOTH, 0) }; b.grid(rows2, { ...o, flip: true }); }
  b.pop();
  // overhead: switches between the first ribs
  { const h = top(5.05) - 0.17; at(b, 0, F + h, 5.02).rotateX(0.28); b.box(0.92, 0.13, 0.42, { bevel: 0.03, color: Q.panel, mat: m(KIND.PAINT, 0.35) }); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { if (R.chance(0.14)) continue; b.push().translate((i - 4) * 0.09, -0.002, -0.12 + r * 0.11).rotateX(Math.PI + (R.chance(0.4) ? 0.4 : -0.4)); const l = R.chance(0.14); if (l) b.lathe([[0.012, 0], [0.009, 0.01], [0, 0.012]], { sides: 5, color: R.pick([INK.warm, INK.core, hex('#e05a30')]), mat: m(0, 0.4, 1.4) }); else b.lathe([[0.005, 0], [0.007, 0.032], [0, 0.036]], { sides: 4, color: Q.bone, mat: m(KIND.METAL, 0.7) }); b.pop(); } b.pop(); }
  // on the dash: a carved fish, a sprig in a bottle, a ring where a cup stood, a folded chart
  at(b, 0.42, y(0.852), 7.42, 0.5); b.push().scale(1, 0.75, 0.42).translate(0, 0.055, 0); b.ball(0.06, { detail: 1, warp: (v) => 1 + 0.35 * v[0] * -1, color: Q.woodPale, mat: m(KIND.WOOD, 0.5) }); b.pop(); b.blade([[0.07, 0.04, 0], [0.12, 0.07, 0]], [0.006, 0.03], [0, 1, 0.1], { color: Q.woodPale, mat: m(KIND.WOOD, 0.4) }); b.pop();
  at(b, -0.52, y(0.85), 7.38); bottle(b, 0.026, 0.12, hex('#3b5550')); b.push().translate(0, 0.1, 0); fern(b, R, 4, 0.2, { w: 0.012, color: Q.ochre, dark: Q.rust, droop: 0.35 }); b.pop(); b.pop();
  at(b, -0.95, y(0.853), 6.95, 0.6); bx(b, 0, 0, 0, 0.26, 0.006, 0.19, { color: Q.paper, mat: m(0, 0.05) }); bx(b, 0.02, 0.006, 0.01, 0.22, 0.004, 0.16, { ry: 0.12, color: scale(Q.paper, 0.85), mat: m(0, 0.05) }); b.pop();
  at(b, 0.86, y(0.852), 6.98); ring(b, 0.042, 0.003, { sides: 4, color: Q.black, mat: m(0, 0.5) }, 14); b.pop();
}

// ---------------------------------------------------------------- cupboards that follow the wall
function cupboard(b, sd, z0, z1, xf, y0, y1, { color = Q.green, kind = KIND.PAINT, topColor = null, topKind = KIND.PLAIN, gloss = 0.3, topGloss = 0.6, lip = 0.05, xf1 = xf, ends = 3 } = {}) {
  const n = Math.max(1, Math.round((z1 - z0) / 0.5)), X = (z) => lerp(xf, xf1, (z - z0) / (z1 - z0)), o = { color, mat: m(kind, gloss) };
  for (let i = 0; i < n; i++) { const a = lerp(z0, z1, i / n), c = lerp(z0, z1, (i + 1) / n); face(b, [[sd * X(a), F + y0, a], [sd * X(c), F + y0, c], [sd * X(c), F + y1, c], [sd * X(a), F + y1, a]], [-sd, 0, 0], o); if (topColor) { for (let j = 0; j < 3; j++) { const x = (z, t) => sd * lerp(X(z) - lip, wall(z, y1) + 0.06, t); face(b, [[x(a, j / 3), F + y1, a], [x(c, j / 3), F + y1, c], [x(c, (j + 1) / 3), F + y1, c], [x(a, (j + 1) / 3), F + y1, a]], [0, 1, 0], { color: topColor, mat: m(topKind, topGloss) }); } } }
  for (const [z, d] of [[z0, -1], [z1, 1]]) if (ends & (d < 0 ? 1 : 2)) for (let j = 0; j < 3; j++) { const ya = lerp(y0, y1, j / 3), yb = lerp(y0, y1, (j + 1) / 3); face(b, [[sd * X(z), F + ya, z], [sd * (wall(z, ya) + 0.06), F + ya, z], [sd * (wall(z, yb) + 0.06), F + yb, z], [sd * X(z), F + yb, z]], [0, 0, d], o); }
}
const slab = (b, sd, z0, z1, xf, y1, h, color, mat) => { face(b, [[sd * xf, F + y1 - h, z0], [sd * xf, F + y1 - h, z1], [sd * xf, F + y1, z1], [sd * xf, F + y1, z0]], [-sd, 0, 0], { color, mat }); for (const [z, d] of [[z0, -1], [z1, 1]]) face(b, [[sd * xf, F + y1 - h, z], [sd * (wall(z, y1) + 0.06), F + y1 - h, z], [sd * (wall(z, y1) + 0.06), F + y1, z], [sd * xf, F + y1, z]], [0, 0, d], { color, mat }); face(b, [[sd * xf, F + y1 - h, z0], [sd * xf, F + y1 - h, z1], [sd * (wall(z1, y1) + 0.06), F + y1 - h, z1], [sd * (wall(z0, y1) + 0.06), F + y1 - h, z0]], [0, -1, 0], { color: scale(color, 0.6), mat }); };
const panelDoor = (b, sd, xf, z0, z1, y0, y1, color, knob = 1) => { const w = z1 - z0, zc = (z0 + z1) / 2; bx(b, sd * (xf - 0.006), F + y0, zc, 0.016, y1 - y0, w - 0.02, { color, mat: m(KIND.PAINT, 0.35) }); bx(b, sd * (xf - 0.015), F + y0 + 0.06, zc, 0.01, y1 - y0 - 0.12, w - 0.14, { color: scale(color, 0.82), mat: m(KIND.PAINT, 0.3) }); at(b, sd * (xf - 0.026), F + lerp(y0, y1, 0.82), zc + knob * (w * 0.5 - 0.045)).ball(0.015, { detail: 0, color: Q.brass, mat: m(KIND.METAL, 0.8) }); b.pop(); };

// ---------------------------------------------------------------- galley
function galley(b, R) {
  const z0 = -0.22, z1 = 2.96, xf = 2.32;
  cupboard(b, -1, z0, z1, xf, 0.07, 0.9); cupboard(b, -1, z0, z1, xf + 0.05, 0, 0.07, { color: Q.black, kind: 0 });
  cupboard(b, -1, z0, z1, xf, 0.9, 0.945, { color: scale(Q.slate, 0.6), kind: KIND.PLAIN, topColor: scale(Q.slate, 0.6), topKind: KIND.PLAIN, gloss: 0.5, topGloss: 0.72, lip: 0.06 }); slab(b, -1, z0 - 0.02, z1 + 0.02, xf - 0.06, 0.945, 0.045, Q.slate, m(0, 0.7));
  let z = z0 + 0.04; for (const w of [0.52, 0.52, 0.5, 0.5, 0.52, 0.52]) { panelDoor(b, -1, xf, z, z + w, z > 1 && z < 1.9 ? 0.34 : 0.1, 0.86, Q.green, z < 1 ? 1 : -1); if (z > 1 && z < 1.9) panelDoor(b, -1, xf, z, z + w, 0.1, 0.31, Q.green, 0); z += w; }
  // rail with a cloth over it
  rod(b, [-(xf - 0.075), F + 0.84, 0.2], [-(xf - 0.075), F + 0.84, 2.6], 0.009, Q.brass, m(KIND.METAL, 0.7)); for (const q of [0.25, 1.4, 2.55]) rod(b, [-(xf - 0.075), F + 0.84, q], [-(xf + 0.01), F + 0.86, q], 0.007, Q.brass, m(KIND.METAL, 0.6), 5);
  for (const [d, l] of [[-0.016, 0.42], [0.014, 0.33]]) { at(b, -(xf - 0.075 + d), F + 0.848, 2.2, Math.PI / 2); drape(b, 0.26, l, { folds: 2, depth: 0.012, seed: d * 90, color: (u, v) => (Math.abs(v - 0.78) < 0.05 || Math.abs(v - 0.9) < 0.025 ? Q.rust : Q.bone) }); b.pop(); }
  // a plank across the window: jars on it, cups under it
  { const y = 1.70, a = 0.12, c = 2.62, X = (q) => wall(q, y); const rows = []; for (let i = 0; i <= 5; i++) { const q = lerp(a, c, i / 5); rows.push([[-(X(q) - 0.2), F + y + 0.028, q], [-(X(q) + 0.03), F + y + 0.028, q]]); } b.grid(rows, { flip: false, color: Q.wood, mat: m(KIND.WOOD, 0.4) }); b.grid(rows.map((r) => r.map((p) => [p[0], p[1] - 0.028, p[2]])), { flip: true, color: Q.woodDark, mat: m(KIND.WOOD, 0.3) }); b.grid(rows.map((r) => [[r[0][0], r[0][1] - 0.028, r[0][2]], r[0]]), { flip: false, color: Q.wood, mat: m(KIND.WOOD, 0.4) }); for (const q of [a, c]) face(b, [[-(X(q) - 0.2), F + y, q], [-(X(q) + 0.03), F + y, q], [-(X(q) + 0.03), F + y + 0.028, q], [-(X(q) - 0.2), F + y + 0.028, q]], [0, 0, q === a ? -1 : 1], { color: Q.wood, mat: m(KIND.WOOD, 0.3) });
    for (const q of [0.24, 1.38, 2.5]) b.tube(spline([[-(X(q) - 0.19), F + y, q], [-(X(q) - 0.07), F + y - 0.05, q], [-(X(q) + 0.02), F + y - 0.2, q]], 3), 0.008, { sides: 5, color: Q.iron, mat: m(KIND.METAL, 0.5) });
    const J = [[0.30, 0.036, 0.13, '#4a2f1c'], [0.42, 0.045, 0.16, '#7b6a45'], [0.55, 0.034, 0.10, '#5a2e22'], [0.80, 0.042, 0.15, '#33443c'], [0.92, 0.036, 0.11, '#8f8262'], [2.02, 0.044, 0.15, '#26160d'], [2.15, 0.044, 0.15, '#26160d'], [2.28, 0.036, 0.12, '#6b5a3c'], [2.45, 0.042, 0.17, '#40302a']]; for (const [q, r, h, c2] of J) { at(b, -(X(q) - 0.10), F + y + 0.028, q); jar(b, r, h, hex(c2), R.pick([Q.woodPale, Q.brass, Q.iron])); b.pop(); }
    at(b, -(X(1.2) - 0.10), F + y + 0.028, 1.2); pot(b, 0.055, 0.09, Q.bone); b.push().translate(0, 0.08, 0); fern(b, R, 7, 0.16, { w: 0.016 }); for (let i = 0; i < 3; i++) { b.push().translate(0.05, 0.0, (i - 1) * 0.04); trail(b, R, 0.22 + i * 0.09); b.pop(); } b.pop(); b.pop();
    rod(b, [-(X(0.3) - 0.17), F + y - 0.05, 0.3], [-(X(1.3) - 0.17), F + y - 0.05, 1.36], 0.006, Q.brass, m(KIND.METAL, 0.7), 5); at(b, -(X(0.8) - 0.17), F + y - 0.055, 1.24, Math.PI / 2); mugs(b, R, 5, 0.19); b.pop(); }
  // the basin and its tap, at the end by the door
  at(b, -2.74, F + 0.946, 2.52); b.lathe([[0.10, 0], [0.155, 0.035], [0.185, 0.10], [0.19, 0.105], [0.175, 0.10], [0.14, 0.04], [0.0, 0.015]], { sides: 14, color: (u, v) => scale(Q.copper, v > 0.6 ? 0.4 : 0.9), mat: (u, v) => m(KIND.METAL, 0.6, 0, v > 0.6 ? 0.5 : 1) }); b.tube(spline([[-0.2, 0, -0.06], [-0.2, 0.2, -0.06], [-0.13, 0.27, -0.03], [-0.03, 0.24, 0.0], [-0.02, 0.2, 0.0]], 3), 0.011, { sides: 7, color: Q.brass, mat: m(KIND.METAL, 0.7) }); b.push().translate(-0.2, 0.1, 0.02).rotateX(Math.PI / 2); ring(b, 0.022, 0.006, { sides: 5, color: Q.brass, mat: m(KIND.METAL, 0.6) }, 10); b.pop(); b.pop();
  // hand mill, a tin of beans with its scoop, a spoon, a board and a heel of bread
  at(b, -2.66, F + 0.945, 1.24, 0.35); bx(b, 0, 0, 0, 0.13, 0.11, 0.13, { bevel: 0.008, color: Q.wood, mat: m(KIND.WOOD, 0.45) }); bx(b, 0.067, 0.03, 0, 0.008, 0.045, 0.09, { color: Q.woodDark, mat: m(KIND.WOOD, 0.4) }); at(b, 0.076, 0.052, 0).ball(0.009, { detail: 0, color: Q.brass, mat: m(KIND.METAL, 0.7) }); b.pop(); at(b, 0, 0.11, 0).lathe([[0.058, 0], [0.056, 0.012], [0.05, 0.035], [0.028, 0.06], [0.012, 0.068], [0.011, 0.09], [0, 0.09]], { sides: 14, color: Q.brass, mat: m(KIND.METAL, 0.65) }); b.tube([[0, 0.085, 0], [0.05, 0.092, 0.03], [0.11, 0.09, 0.05]], 0.0055, { sides: 5, color: Q.iron, mat: m(KIND.METAL, 0.5) }); at(b, 0.11, 0.09, 0.05).lathe([[0.007, 0], [0.013, 0.02], [0.009, 0.042], [0, 0.046]], { sides: 7, color: Q.wood, mat: m(KIND.WOODY, 0.5) }); b.pop(); b.pop(); b.pop();
  at(b, -2.95, F + 0.945, 1.42); jar(b, 0.055, 0.17, hex('#1d110a'), Q.woodPale); b.pop();
  at(b, -2.55, F + 0.945, 2.12, 0.5); bx(b, 0, 0, 0, 0.16, 0.016, 0.26, { bevel: 0.005, color: Q.woodPale, mat: m(KIND.WOOD, 0.3) }); b.push().translate(0, 0.05, 0.02).scale(0.055, 0.04, 0.08); b.ball(1, { detail: 1, color: hex('#6e4524'), mat: m(KIND.SOIL, 0) }); b.pop(); bx(b, 0.05, 0.017, -0.06, 0.012, 0.004, 0.15, { ry: 0.2, color: Q.steel, mat: m(KIND.METAL, 0.8) }); b.pop();
  // the lamp over it all
  at(b, LAMP.galley[0], LAMP.galley[1] + 0.02, LAMP.galley[2]); pendant(b, top(1.22, 2.18) - 1.86, 0.16); b.push().translate(0, 0.0, 0); b.ball(0.036, { detail: 1, color: hex('#ffd9a8'), mat: m(0, 0, 2.6) }); b.pop(); b.pop();
  // the still: a rack, flasks held in rings, a copper worm, a flame that is not a flame
  still(b, R);
}
export const FLASKS = [[0.0, 0.215, -0.02, 0.088], [0.0, 0.12, 0.245, 0.058], [0.02, 0.115, -0.235, 0.052], [0.055, 0.052, 0.115, 0.036]];     // z along the counter: [x, y, z, r]
function still(b, R) {
  at(b, ...STILL); bx(b, -0.02, 0, 0, 0.2, 0.022, 0.66, { bevel: 0.006, color: Q.wood, mat: m(KIND.WOOD, 0.4) });
  for (const z of [-0.31, 0.31]) { rod(b, [-0.09, 0.02, z], [-0.09, 0.50, z], 0.0075, Q.brass, m(KIND.METAL, 0.7), 6); at(b, -0.09, 0.5, z).ball(0.013, { detail: 0, color: Q.brass, mat: m(KIND.METAL, 0.7) }); b.pop(); } rod(b, [-0.09, 0.40, -0.31], [-0.09, 0.40, 0.31], 0.006, Q.brass, m(KIND.METAL, 0.7), 6);
  for (const [x, y, z, r] of FLASKS.slice(0, 3)) { at(b, x, y + r * 0.94, z); ring(b, r * 0.62, 0.0045, { sides: 4, color: Q.iron, mat: m(KIND.METAL, 0.5) }, 12); b.pop(); rod(b, [x - r * 0.6, y + r * 0.94, z], [-0.09, y + r * 0.94, z], 0.0045, Q.iron, m(KIND.METAL, 0.5), 4); if (Math.abs(z) > 0.2) rod(b, [-0.09, y + r * 0.94, z], [-0.09, 0.4, z], 0.0045, Q.iron, m(KIND.METAL, 0.5), 4); }
  { const P = [[0, 0.40, -0.02], [0, 0.455, -0.01], [0, 0.475, 0.05], [0, 0.45, 0.10]]; for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283 * 3; P.push([Math.sin(a) * 0.026, 0.43 - i * 0.0078, 0.135 + Math.cos(a) * 0.026]); } P.push([0.03, 0.20, 0.12], [0.055, 0.15, 0.115]); b.tube(P, 0.0055, { sides: 3, color: Q.copper, mat: m(KIND.METAL, 0.75) }); }
  at(b, 0, 0.022, -0.02); b.lathe([[0.034, 0], [0.036, 0.03], [0.02, 0.045], [0.009, 0.05], [0.008, 0.06], [0, 0.06]], { sides: 10, color: Q.brass, mat: m(KIND.METAL, 0.7) }); b.lathe([[0.006, 0.06], [0.013, 0.075], [0.006, 0.1], [0, 0.112]], { sides: 7, color: hex('#6fb4d8'), mat: (u, v) => m(0, 0, 1.6 - v) }); b.pop(); b.pop();
}

// ---------------------------------------------------------------- the table under the window
function tableSide(b, R) {
  const cz = 1.4, tx = 2.2;
  // top: a slab with a live edge
  { const N = 22, rim = [], y1 = F + 0.735, y0 = F + 0.695; for (let i = 0; i < N; i++) { const a = i / N * 6.283, s = Math.sin(a), c = Math.cos(a), e = 0.5; rim.push([tx + Math.sign(s) * Math.pow(Math.abs(s), e) * (0.325 + 0.012 * Math.sin(a * 5)), cz + Math.sign(c) * Math.pow(Math.abs(c), e) * (0.64 + 0.015 * Math.sin(a * 3 + 1))]); }
    const R1 = (k, y) => rim.map(([x, z]) => [tx + (x - tx) * k, y, cz + (z - cz) * k]); b.grid([R1(0.90, y0), R1(0.985, y0 + 0.008), R1(1, y0 + 0.022), R1(0.985, y1 - 0.004), R1(0.965, y1)], { wrap: true, color: Q.wood, mat: m(KIND.WOOD, 0.6) }); for (const [k0, k1] of [[0.965, 0.66], [0.66, 0.33], [0.33, 0]]) b.grid([R1(k0, y1), R1(k1, y1)], { wrap: true, color: Q.wood, mat: m(KIND.WOOD, 0.58) }); b.grid([R1(0, y0), R1(0.9, y0)], { wrap: true, color: Q.woodDark, mat: m(KIND.WOOD, 0.2) }); }
  // three roots stand up out of the deck to carry it
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5, P = []; for (let j = 0; j <= 10; j++) { const t = j / 10, q = a + t * 3.4, r = 0.05 + 0.20 * Math.pow(Math.abs(t - 0.45) * 1.9, 2.2); P.push([tx + Math.sin(q) * r * (1), F + t * 0.655, cz + Math.cos(q) * r * 1.5]); } b.tube(P, P.map((_, j) => 0.034 + 0.018 * Math.pow(Math.abs(j / 10 - 0.5) * 2, 2)), { sides: 6, color: Q.root, mat: m(KIND.ROOT, 0.35) }); }
  // the bench, facing out
  const bz0 = 0.76, bz1 = 2.04, bxx = 1.27; for (const z of [bz0 + 0.09, bz1 - 0.09]) { for (const x of [1.06, 1.47]) rod(b, [x + (x > 1.2 ? 0.02 : -0.04), F, z], [x, F + 0.40, z], 0.02, Q.woodDark, m(KIND.WOODY, 0.35), 7); rod(b, [1.04, F + 0.14, z], [1.47, F + 0.14, z], 0.012, Q.woodDark, m(KIND.WOOD, 0.3), 5); rod(b, [1.05, F + 0.42, z], [0.965, F + 0.86, z], 0.016, Q.woodDark, m(KIND.WOODY, 0.35), 7); }
  bx(b, bxx, F + 0.385, cz, 0.5, 0.035, bz1 - bz0, { bevel: 0.01, color: Q.wood, mat: m(KIND.WOOD, 0.45) });
  for (let i = 0; i < 9; i++) { const z = lerp(bz0 + 0.17, bz1 - 0.17, i / 8); rod(b, [1.055, F + 0.42, z], [0.972, F + 0.83, z], 0.0075, Q.woodDark, m(KIND.WOODY, 0.35), 4); } b.tube([[0.965, F + 0.85, bz0 + 0.02], [0.955, F + 0.862, cz], [0.965, F + 0.85, bz1 - 0.02]], [0.02, 0.026, 0.02], { sides: 7, color: Q.wood, mat: m(KIND.WOOD, 0.5) });
  const cushion = (x, y, z, w, h, d, c, o = {}) => { b.push().translate(x, F + y, z); if (o.rz) b.rotateZ(o.rz); if (o.ry) b.rotateY(o.ry); const N = 12, prof = [[0, 0.05], [0.72, 0], [0.96, 0.22], [1, 0.5], [0.96, 0.78], [0.72, 1], [0, 1.04]]; b.grid(prof.map(([k, v]) => Array.from({ length: N }, (_, i) => { const a = i / N * 6.283 + 0.22, s = Math.sin(a), q = Math.cos(a), e = 0.42; return [Math.sign(s) * Math.pow(Math.abs(s), e) * w / 2 * k, v * h, Math.sign(q) * Math.pow(Math.abs(q), e) * d / 2 * k]; })), { wrap: true, color: c, mat: m(KIND.CLOTH, 0.02) }); b.pop(); };
  cushion(1.28, 0.42, 1.08, 0.46, 0.085, 0.62, Q.rust); cushion(1.28, 0.42, 1.72, 0.46, 0.085, 0.62, scale(Q.rust, 0.9)); cushion(1.10, 0.52, 0.98, 0.12, 0.30, 0.34, Q.teal, { rz: 0.18 });
  // a wool throw over the end of the bench
  { const rows = [], prof = [[1.53, 0.30], [1.525, 0.44], [1.48, 0.515], [1.28, 0.52], [1.10, 0.53], [1.055, 0.60], [1.0, 0.80], [0.965, 0.885], [0.925, 0.86], [0.94, 0.70], [0.95, 0.45]]; prof.forEach(([x, y], j) => { const r = []; for (let i = 0; i <= 7; i++) r.push([x, F + y + 0.004 * Math.sin(i * 2.1 + j), 1.66 + i / 7 * 0.36 + 0.012 * Math.sin(j * 1.3)]); rows.push(r); }); const o = { color: (u, v) => (Math.abs(u - 0.2) < 0.06 || Math.abs(u - 0.8) < 0.06 ? Q.rust : Q.wool), mat: m(KIND.CLOTH, 0) }; b.grid(rows, { ...o, flip: true }); b.grid(rows, o); }
  // on the table
  const y = F + 0.7355; at(b, 2.27, y, 0.92, 0.3); lantern(b); b.pop();
  at(b, 2.14, y, 1.76, -1.25); book(b, 0.13, 0.03, 0.2, Q.rust, true); b.pop(); at(b, 2.38, y, 1.62, 0.3); book(b, 0.14, 0.03, 0.2, SP[1]); b.push().translate(0.005, 0.03, 0.004).rotateY(0.25); book(b, 0.12, 0.022, 0.17, SP[3]); b.pop(); b.pop();
  at(b, 2.02, y, 1.50, 0.9); rod(b, [0, 0.004, -0.07], [0, 0.004, 0.07], 0.0035, Q.ochre, m(0, 0.3), 5); b.pop();
  // the ledge under the glass: stones, a shell, a small plant
  { const rows = []; for (let i = 0; i <= 8; i++) { const z = lerp(-0.12, 2.92, i / 8), w = wall(z, 0.25); rows.push([[w - 0.17, F + 0.255, z], [w + 0.03, F + 0.255, z]]); } b.grid(rows, { flip: true, color: Q.wood, mat: m(KIND.WOOD, 0.55) }); b.grid(rows.map((r) => [[r[0][0], F + 0.215, r[0][2]], r[0]]), { flip: true, color: Q.wood, mat: m(KIND.WOOD, 0.4) }); b.grid(rows.map((r) => [[r[1][0], F + 0.215, r[1][2]], [r[0][0], F + 0.215, r[0][2]]]), { flip: true, color: Q.woodDark, mat: m(KIND.WOOD, 0.2) }); }
  for (const [z, r, c] of [[0.18, 0.05, '#59606a'], [0.29, 0.034, '#7d7568'], [0.36, 0.024, '#4a4f52'], [2.24, 0.03, '#6d5b4d']]) { at(b, wall(z, 0.25) - 0.09, F + 0.255 + r * 0.5, z).scale(1.2, 0.62, 1); b.ball(r, { detail: 1, color: hex(c), mat: m(0, 0.35) }); b.pop(); }
  at(b, wall(2.62, 0.25) - 0.11, F + 0.255, 2.62); pot(b, 0.075, 0.12); b.push().translate(0, 0.1, 0); fern(b, R, 11, 0.36, { w: 0.026, droop: 0.7 }); b.pop(); b.pop();
}
const SP = ['#5b2a24', '#2c4258', '#3d5236', '#7d6034'].map(hex);

// ---------------------------------------------------------------- by the door
function porch(b, R) {
  at(b, -1.98, F + 0.004, 3.75); b.box(0.52, 0.014, 0.8, { color: (u, v) => scale(Q.ochre, 0.45), mat: m(KIND.CLOTH, 0) }); b.pop();
  // the door's own panel: a wheel, two lights, a handle
  { const z = 4.42, w = wall(z, 1.25); at(b, -(w - 0.03), F + 1.12, z); b.box(0.06, 0.3, 0.17, { bevel: 0.012, color: Q.panel, mat: m(KIND.PAINT, 0.4) }); b.push().translate(0.045, 0.1, 0).rotateZ(-Math.PI / 2); ring(b, 0.045, 0.008, { sides: 5, color: Q.red, mat: m(KIND.PAINT, 0.5) }, 12); rod(b, [-0.045, 0, 0], [0.045, 0, 0], 0.006, Q.red, m(KIND.PAINT, 0.5), 4); b.lathe([[0.012, -0.02], [0.012, 0.006], [0, 0.008]], { sides: 8, color: Q.brass, mat: m(KIND.METAL, 0.6) }); b.pop(); for (const [y, c, g] of [[0.24, INK.mint, 0.8], [0.205, hex('#e05a30'), 0.25]]) { at(b, 0.03, y, -0.04).rotateZ(-Math.PI / 2); b.lathe([[0.009, 0], [0.008, 0.007], [0, 0.009]], { sides: 7, color: c, mat: m(0, 0.4, g) }); b.pop(); } b.pop(); }
  // a dull red bottle for fires
  { const x = wall(3.05, 0.5) - 0.13; at(b, -x, F + 0.0, 3.09); b.pop(); }
  // left: hooks, a long coat, a scarf, boots under them, a plant that likes it here
  const w = (z, y) => wall(z, y); { const P = [3.36, 3.7, 4.05, 4.4].map((z) => [w(z, 1.62) - 0.05, F + 1.62, z]); b.tube(P, 0.026, { sides: 6, color: Q.wood, mat: m(KIND.WOOD, 0.45) }); for (const z of [3.44, 3.66, 3.92, 4.2]) b.tube(spline([[w(z, 1.62) - 0.06, F + 1.60, z], [w(z, 1.62) - 0.13, F + 1.565, z], [w(z, 1.62) - 0.145, F + 1.62, z]], 3), 0.007, { sides: 5, color: Q.brass, mat: m(KIND.METAL, 0.7) }); }
  { const z = 3.66, x = w(z, 1.5) - 0.14, rows = []; for (let j = 0; j <= 9; j++) { const v = j / 9, W = lerp(0.07, 0.25, Math.min(1, v * 3.2)) * (1 + 0.25 * v), D = lerp(0.03, 0.09, Math.min(1, v * 2.5)), r = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; r.push([x + Math.sin(a) * D * (1 + 0.35 * Math.sin(a * 4 + 1)) - v * 0.04, F + 1.585 - v * 1.12, z + Math.cos(a) * W * (1 + 0.10 * Math.sin(a * 5 + v))]); } rows.push(r); } b.grid(rows, { wrap: true, flip: true, color: (u, v) => scale(hex('#3f4238'), 0.7 + 0.5 * Math.abs(Math.sin(u * 14))), mat: m(KIND.CLOTH, 0.02) }); for (const s of [-1, 1]) b.tube(spline([[x, F + 1.45, z + s * 0.17], [x - 0.03, F + 1.15, z + s * 0.27], [x - 0.05, F + 0.82, z + s * 0.27]], 3), [0.05, 0.055, 0.055, 0.052, 0.05, 0.048, 0.05], { sides: 7, color: scale(hex('#3f4238'), 0.85), mat: m(KIND.CLOTH, 0.02) }); }
  { const z = 4.2, x = w(z, 1.55) - 0.14; at(b, x, F + 1.6, z, Math.PI / 2); drape(b, 0.12, 0.78, { folds: 1.5, depth: 0.03, color: (u, v) => (v > 0.86 ? Q.bone : v > 0.8 ? Q.rust : Q.ochre), seed: 1 }); b.pop(); }
  for (const [x, z, r] of [[2.38, 3.58, 0.25], [2.40, 3.77, 0.1]]) { at(b, x, F, z, r - Math.PI / 2); b.tube(spline([[0, 0.30, -0.02], [0, 0.18, -0.02], [0, 0.07, 0.0], [0, 0.045, 0.09], [0, 0.04, 0.17]], 3), [0.062, 0.06, 0.056, 0.054, 0.052, 0.055, 0.055, 0.05, 0.05, 0.05, 0.048, 0.042, 0.03], { sides: 8, color: Q.leather, mat: m(KIND.LEATHER, 0.4) }); bx(b, 0, 0, 0.065, 0.088, 0.022, 0.26, { bevel: 0.008, color: Q.black, mat: m(0, 0.1) }); b.pop(); }
  at(b, 2.32, F, 4.28); pot(b, 0.15, 0.26, hex('#4d5558')); b.push().translate(0, 0.23, 0); b.tube(spline([[0, 0, 0], [0.02, 0.2, 0.01], [-0.02, 0.42, 0.02]], 3), [0.014, 0.013, 0.012, 0.011, 0.01, 0.009, 0.008], { sides: 5, color: Q.rootPale, mat: m(KIND.ROOT, 0.2) }); fern(b, R, 7, 0.5, { w: 0.06, droop: 0.65 }); b.push().translate(-0.02, 0.4, 0.02); fern(b, R, 9, 0.42, { w: 0.055, droop: 0.75, lift: 0.8 }); b.pop(); b.pop(); b.pop();
}

// ---------------------------------------------------------------- garden
function garden(b, R) {
  const z0 = -3.18, z1 = -1.02, xf = 1.98;
  cupboard(b, 1, z0, z1, xf, 0.06, 0.56, { color: Q.wood, kind: KIND.WOOD, gloss: 0.3 }); for (const y of [0.23, 0.40]) bx(b, xf - 0.004, F + y - 0.004, (z0 + z1) / 2, 0.012, 0.008, z1 - z0 - 0.02, { color: Q.black, mat: m(0, 0) }); for (const z of [z0 + 0.04, (z0 + z1) / 2, z1 - 0.04]) bx(b, xf - 0.012, F + 0.03, z, 0.03, 0.55, 0.06, { bevel: 0.006, color: Q.woodDark, mat: m(KIND.WOODY, 0.3) });
  const bed = (xa, y, za, zb, n = 7) => { const rows = []; for (let i = 0; i <= n; i++) { const z = lerp(za, zb, i / n), xe = wall(z, y) + 0.04, r = []; for (let j = 0; j <= 4; j++) r.push([lerp(xa, xe, j / 4), F + y + 0.022 * Math.sin(i * 2.1 + j * 1.7), z]); rows.push(r); } b.grid(rows, { flip: true, color: scale(Q.soil, 2.2), mat: m(KIND.SOIL, 0.05) }); };
  bed(xf + 0.02, 0.525, z0 + 0.01, z1 - 0.01);
  bx(b, xf + 0.012, F + 0.52, (z0 + z1) / 2, 0.03, 0.05, z1 - z0, { bevel: 0.006, color: Q.wood, mat: m(KIND.WOOD, 0.4) });
  // the upper tray hangs from the ribs
  const u0 = -3.02, u1 = -1.16, ux = 2.62; cupboard(b, 1, u0, u1, ux, 1.24, 1.37, { color: Q.copper, kind: KIND.METAL, gloss: 0.5 }); { const n = 4; for (let i = 0; i < n; i++) { const a = lerp(u0, u1, i / n), c = lerp(u0, u1, (i + 1) / n); face(b, [[ux, F + 1.24, a], [ux, F + 1.24, c], [wall(c, 1.24) + 0.05, F + 1.24, c], [wall(a, 1.24) + 0.05, F + 1.24, a]], [0, -1, 0], { color: Q.dark, mat: m(KIND.METAL, 0.3) }); } } bed(ux + 0.015, 1.335, u0 + 0.01, u1 - 0.01, 5);
  for (const z of [u0 + 0.08, u1 - 0.08]) rod(b, [ux + 0.02, F + 1.3, z], [ux - 0.12, F + top(z, ux - 0.12) + 0.02, z], 0.007, Q.brass, m(KIND.METAL, 0.6), 5);
  // the light it lives by
  { const [x, y, z] = LAMP.garden; at(b, x, y + 0.07, z); b.box(0.15, 0.07, 1.5, { bevel: 0.02, color: Q.iron, mat: m(KIND.PAINT, 0.4) }); b.pop(); b.tube([[x, y + 0.055, z - 0.68], [x, y + 0.055, z + 0.68]], 0.02, { sides: 7, color: hex('#ffe3d6'), mat: m(0, 0, 1.7) }); for (const d of [-0.55, 0.55]) rod(b, [x, y + 0.13, z + d], [x, F + top(z + d, x) + 0.02, z + d], 0.005, Q.black, m(0, 0.2), 4); }
  // what is always there: moss, two sprouts, ivy off the edge, a can
  for (const [x, y, z, r] of [[2.1, 0.53, -1.18, 0.08], [2.75, 0.53, -1.3, 0.1], [2.14, 0.53, -2.42, 0.07], [2.84, 0.53, -2.98, 0.11], [2.12, 0.53, -3.05, 0.09], [2.72, 1.35, -1.76, 0.05], [2.75, 1.35, -2.42, 0.06], [2.8, 1.35, -2.96, 0.05]]) { at(b, x, F + y, z); moss(b, R, r); b.pop(); }
  for (const z of [-1.3, -1.62, -2.3, -2.55, -2.9]) { at(b, 2.625, F + 1.37, z); trail(b, R, R.range(0.25, 0.6), [-1, 0, 0]); b.pop(); } for (const [x, y, z, n, l] of [[2.08, 0.54, -1.55, 6, 0.2], [2.88, 0.54, -2.1, 7, 0.34], [2.9, 0.54, -1.2, 7, 0.4], [2.95, 0.54, -2.75, 7, 0.32], [2.12, 0.54, -2.72, 5, 0.16], [2.98, 1.35, -1.22, 6, 0.24], [2.98, 1.35, -1.78, 5, 0.18], [2.98, 1.35, -2.4, 6, 0.26], [2.95, 1.35, -2.94, 6, 0.22]]) { at(b, x, F + y, z); fern(b, R, n, l, { w: 0.02 + l * 0.05, color: R.chance(0.3) ? Q.ochre : Q.leaf }); b.pop(); }
  at(b, 1.72, F, -0.98, -0.6); b.lathe([[0, 0], [0.085, 0], [0.09, 0.02], [0.082, 0.15], [0.05, 0.18], [0.046, 0.17]], { sides: 12, color: Q.copper, mat: m(KIND.METAL, 0.6) }); b.tube(spline([[0, 0.05, 0.08], [0, 0.12, 0.17], [0, 0.22, 0.25]], 3), 0.011, { sides: 6, color: Q.copper, mat: m(KIND.METAL, 0.6) }); b.tube(spline([[0, 0.16, 0.06], [0, 0.27, 0.02], [0, 0.24, -0.08], [0, 0.1, -0.088]], 3), 0.007, { sides: 5, color: Q.brass, mat: m(KIND.METAL, 0.6) }); b.pop();
}

// ---------------------------------------------------------------- the terminal, the shelf of finds
export const SCREEN = { pos: [-2.292, F + 1.115, -1.2], w: 0.40, h: 0.30, lean: 0.12 };
function study(b, R) {
  const z0 = -1.9, z1 = -0.7; cupboard(b, -1, z0, z1, 2.42, 0, 0.72, { color: Q.panel }); cupboard(b, -1, z0, z1, 2.04, 0.715, 0.75, { color: Q.wood, kind: KIND.WOOD, topColor: Q.wood, topKind: KIND.WOOD, topGloss: 0.55, lip: 0 }); slab(b, -1, z0, z1, 2.04, 0.75, 0.035, Q.wood, m(KIND.WOOD, 0.45)); for (const z of [z0 + 0.05, z1 - 0.05]) rod(b, [-2.1, F, z], [-2.1, F + 0.72, z], 0.02, Q.woodDark, m(KIND.WOODY, 0.3), 7);
  for (let i = 0; i < 3; i++) panelDoor(b, -1, 2.42, z0 + 0.05 + i * 0.37, z0 + 0.42 + i * 0.37, 0.08, 0.66, Q.panel, 0);
  // the set: a deep case, a hood, a row of keys
  { const [sx, sy, sz] = SCREEN.pos, l = SCREEN.lean; at(b, sx, sy, sz).rotateZ(l); const W = SCREEN.w, H = SCREEN.h, fr = (g, x) => [[x, -H / 2 - g, -W / 2 - g], [x, -H / 2 - g, W / 2 + g], [x, H / 2 + g, W / 2 + g], [x, H / 2 + g, -W / 2 - g]], A = fr(0, -0.02), B = fr(0.03, 0.02), C2 = fr(0.055, 0.0), D = fr(0.055, -0.14), E = fr(-0.03, -0.42); const o = { color: hex('#8a8672'), mat: m(KIND.PAINT, 0.35) }; for (const [p, q, c] of [[A, B, Q.black], [B, C2, null], [C2, D, null], [D, E, null]]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, mid = [(p[i][0] + q[j][0]) / 2, (p[i][1] + q[j][1]) / 2, (p[i][2] + q[j][2]) / 2]; face(b, [p[i], p[j], q[j], q[i]], c ? [1, -mid[1], -mid[2]] : [p === B ? 1 : 0.02, mid[1] * 4, mid[2] * 4], c ? { color: c, mat: m(0, 0.4) } : o); } b.pop(); bx(b, sx - 0.2, F + 0.75, sz, 0.3, sy - F - 0.75 - H / 2 - 0.02, 0.36, { bevel: 0.01, color: hex('#6f6c5c'), mat: m(KIND.PAINT, 0.3) }); }
  at(b, -2.19, F + 0.752, -1.2).rotateZ(-0.09); b.box(0.17, 0.028, 0.44, { bevel: 0.008, color: hex('#8a8672'), mat: m(KIND.PAINT, 0.35) }); for (let r = 0; r < 4; r++) for (let i = 0; i < 11; i++) bx(b, 0.055 - r * 0.036, 0.028, (i - 5) * 0.036 + r * 0.006, 0.027, 0.01, 0.028, { color: R.chance(0.08) ? Q.rust : i > 8 ? Q.steel : Q.bone, mat: m(0, 0.3) }); b.pop();
  for (let i = 0; i < 6; i++) bx(b, -2.62 + R.range(-0.01, 0.01), F + 0.75 + i * 0.022, -0.86, 0.17, 0.02, 0.11, { ry: R.range(-0.12, 0.12), color: R.pick([Q.iron, Q.panel, Q.rust, Q.bone]), mat: m(0, 0.3) }); at(b, -2.24, F + 0.75, -1.68); mug(b, 0.036, 0.075, Q.rust, Q.iron); rod(b, [0.01, 0.01, 0], [0.03, 0.14, 0.015], 0.0035, Q.ochre, m(0, 0.2), 4); rod(b, [-0.01, 0.01, 0.01], [-0.02, 0.15, -0.02], 0.0035, Q.steel, m(0, 0.4), 4); b.pop(); bx(b, -2.42, F + 0.752, -1.72, 0.18, 0.006, 0.13, { ry: 0.2, color: Q.paper, mat: m(0, 0) });
  for (const [z, y, c, r] of [[-0.86, 1.32, Q.paper, 0.05], [-0.98, 1.50, hex('#7d8f8f'), -0.08], [-1.62, 1.48, Q.paper, 0.1], [-1.78, 1.30, hex('#a98d52'), -0.06], [-1.70, 1.66, hex('#84604e'), 0.03]]) { const w = wall(z, y), s = Math.atan2(wall(z, y + 0.1) - wall(z, y - 0.1), 0.2); at(b, -(w - 0.008), F + y, z).rotateZ(s).rotateX(r); b.box(0.004, 0.13, 0.10, { center: true, color: c, mat: m(0, 0.05) }); b.push().translate(0.004, 0.0, 0); b.box(0.002, 0.075, 0.075, { center: true, color: scale(c, 0.35), mat: m(0, 0.05) }); b.pop(); b.pop(); }
  at(b, -1.55, F, -1.2); stool(b, 0.45, 0.175); b.pop();
  // the shelf: cupboards below, twelve lit places above
  const s0 = -3.36, s1 = -2.04; cupboard(b, -1, s0, s1, 2.2, 0, 0.9, { color: Q.panel, topColor: Q.wood, topKind: KIND.WOOD, topGloss: 0.5, lip: 0.02 }); slab(b, -1, s0, s1, 2.18, 0.905, 0.03, Q.wood, m(KIND.WOOD, 0.45)); for (let i = 0; i < 2; i++) panelDoor(b, -1, 2.2, s0 + 0.04 + i * 0.63, s0 + 0.66 + i * 0.63, 0.07, 0.85, Q.panel, i ? -1 : 1);
  const H = 0.375, y0 = 0.945; for (let r = 0; r <= 3; r++) { const y = y0 + r * H - 0.02; cupboard(b, -1, s0, s1, 2.46, y, y + 0.022, { color: Q.wood, kind: KIND.WOOD, topColor: Q.wood, topKind: KIND.WOOD, topGloss: 0.4, lip: 0 }); { const n = 2; for (let i = 0; i < n; i++) { const a = lerp(s0, s1, i / n), c = lerp(s0, s1, (i + 1) / n); face(b, [[-2.46, F + y, a], [-2.46, F + y, c], [-(wall(c, y) + 0.05), F + y, c], [-(wall(a, y) + 0.05), F + y, a]], [0, -1, 0], { color: Q.woodDark, mat: m(KIND.WOOD, 0.2) }); } } if (r) bx(b, -2.48, F + y - 0.014, (s0 + s1) / 2, 0.014, 0.012, s1 - s0 - 0.1, { color: INK.warm, mat: m(0, 0.2, 0.75) }); }
  for (let c = 0; c <= 4; c++) { const z = s0 + 0.035 + c * ((s1 - s0 - 0.07) / 4); cupboard(b, -1, z - 0.009, z + 0.009, 2.462, y0, y0 + 3 * H, { color: Q.wood, kind: KIND.WOODY, gloss: 0.08 }); }
  at(b, -2.62, F + y0 + 3 * H, -2.55, Math.PI / 2); row(b, R, 0.5, { h: 0.17 }); b.pop(); at(b, -2.66, F + y0 + 3 * H, -2.28); b.lathe([[0, 0], [0.07, 0], [0.09, 0.05], [0.05, 0.11], [0.03, 0.13], [0.036, 0.15]], { sides: 12, color: hex('#59646a'), mat: m(0, 0.55) }); b.pop();
}

// ---------------------------------------------------------------- the bunk
function bunk(b, R) {
  const z0 = -5.6, z1 = -3.58, x0 = 1.22, x1 = 1.52, X = (z) => lerp(x0, x1, (z - z0) / (z1 - z0));
  cupboard(b, -1, z0, z1, x0, 0, 0.40, { color: Q.wood, kind: KIND.WOOD, gloss: 0.4, xf1: x1, topColor: Q.woodDark, topKind: KIND.WOOD, lip: 0 }); for (let i = 0; i < 2; i++) { const a = z0 + 0.12 + i * 0.95, c = a + 0.85, zm = (a + c) / 2; at(b, -(X(zm) - 0.008), F + 0.08, zm, Math.atan2(x1 - x0, z1 - z0) * -1); b.box(0.018, 0.25, 0.82, { bevel: 0.006, color: Q.wood, mat: m(KIND.WOOD, 0.45) }); b.push().translate(0.02, 0.14, 0); b.tube([[0, 0, -0.06], [0.018, -0.01, 0], [0, 0, 0.06]], 0.006, { sides: 5, color: Q.brass, mat: m(KIND.METAL, 0.7) }); b.pop(); b.pop(); }
  // mattress, sheet, pillow; the blanket pulled back
  const rows = [], edge = (z) => [[X(z) + 0.02, 0.40], [X(z) - 0.005, 0.47], [X(z) + 0.03, 0.535], [lerp(X(z), wall(z, 0.55), 0.5), 0.545], [wall(z, 0.55) + 0.04, 0.54]]; for (let i = 0; i <= 8; i++) { const z = lerp(z0 + 0.03, z1 - 0.03, i / 8); rows.push(edge(z).map(([x, y]) => [-x, F + y, z])); } b.grid(rows, { flip: false, color: hex('#8d8876'), mat: m(KIND.CLOTH, 0) }); face(b, [rows[8][0], rows[8][1], rows[8][3], rows[8][4]], [0, 0, 1], { color: hex('#8d8876'), mat: m(KIND.CLOTH, 0) });
  { const q = []; for (let i = 0; i <= 12; i++) { const t = i / 12, z = lerp(-4.72, z1 - 0.01, t), w = wall(z, 0.6) + 0.03, x = X(z), r = [], hump = 0.05 * Math.sin(t * 3.1) + 0.02 * Math.sin(t * 11); for (let j = 0; j <= 9; j++) { const u = j / 9; let xx, yy; if (u < 0.3) { xx = x - 0.055 - 0.012 * Math.sin(i * 1.9); yy = lerp(0.18 + 0.03 * Math.sin(i * 1.3), 0.54, u / 0.3); } else { const v = (u - 0.3) / 0.7; xx = lerp(x - 0.045, w, v); yy = 0.585 + hump * Math.sin(v * 2.8) + 0.014 * Math.sin(v * 17 + i * 1.1) + (i < 2 ? 0.03 : 0); } r.push([-xx, F + yy, z + 0.02 * Math.sin(j * 1.4)]); } q.push(r); } b.grid(q, { color: (u, v) => { const s = (v * 11) % 1; return v < 0.10 ? Q.bone : v > 0.70 && v < 0.88 ? (s < 0.5 ? Q.rust : Q.ochre) : mix(Q.teal, Q.wool, 0.22); }, mat: m(KIND.CLOTH, 0) }); }
  b.push().translate(-(X(-5.2) + 0.36), F + 0.545, -5.2).rotateY(0.12).rotateX(-0.12); { const N = 14; b.grid([[0, 0.02], [0.8, 0], [1, 0.4], [0.94, 0.7], [0.6, 1], [0, 1.02]].map(([k, v]) => Array.from({ length: N }, (_, i) => { const a = i / N * 6.283 + 0.2, s = Math.sin(a), c = Math.cos(a), e = 0.55; return [Math.sign(s) * Math.pow(Math.abs(s), e) * 0.30 * k, v * 0.12, Math.sign(c) * Math.pow(Math.abs(c), e) * 0.20 * k]; })), { wrap: true, color: Q.bone, mat: m(KIND.CLOTH, 0) }); } b.pop();
  // the reading lamp on its arm
  { const [x, y, z] = LAMP.bunk, wx = wall(-5.42, 1.05); b.tube(spline([[-(wx - 0.01), F + 1.0, -5.45], [-(wx - 0.12), F + 1.12, -5.44], [x - 0.07, y + 0.1, z - 0.05], [x, y + 0.075, z]], 3), 0.008, { sides: 5, color: Q.brass, mat: m(KIND.METAL, 0.7) }); at(b, x, y, z).rotateZ(0.45).rotateX(-0.2); b.lathe([[0.07, -0.03], [0.062, 0.0], [0.035, 0.05], [0.016, 0.065], [0, 0.07]], { sides: 14, color: Q.brass, mat: m(KIND.METAL, 0.6) }); b.lathe([[0.016, 0.05], [0.058, 0.0], [0.07, -0.03]], { sides: 14, color: hex('#e0bd8a'), mat: m(0, 0.1, 0.6) }); b.ball(0.022, { detail: 1, color: hex('#ffd9a8'), mat: m(0, 0, 2.4) }); b.pop(); }
  // a board at its head and foot, a shelf of books, a curtain on a rail
  { const zp = -3.47, n = 8, r0 = [], r1 = []; for (let i = 0; i <= n; i++) { const x = lerp(1.78, wall(zp, 1.2) + 0.04, i / n), t = Math.min(top(zp, x) + 0.02, 2.2); let y = 0; while (y < 1.2 && wall(zp, y) + 0.05 < x) y += 0.05; r0.push([-x, F + y, 0]); r1.push([-x, F + t, 0]); } for (const [z, d] of [[zp + 0.02, 1], [zp - 0.02, -1]]) for (let i = 0; i < n; i++) face(b, [[r0[i][0], r0[i][1], z], [r0[i + 1][0], r0[i + 1][1], z], [r1[i + 1][0], r1[i + 1][1], z], [r1[i][0], r1[i][1], z]], [0, 0, d], { color: Q.wain, mat: m(KIND.WOOD, 0.35) }); b.tube([[-1.78, F, zp], [-1.78, F + 1.4, zp], [-1.78, F + 2.22, zp]], 0.034, { sides: 7, color: Q.wood, mat: m(KIND.WOODY, 0.45) }); }
  { const y = 1.02, a = -4.18, c = -3.52; cupboard(b, -1, a, c, wall(-3.8, y) - 0.17, y, y + 0.02, { color: Q.wood, kind: KIND.WOOD, topColor: Q.wood, topKind: KIND.WOOD, lip: 0 }); at(b, -(wall(-3.8, y) - 0.075), F + y + 0.02, c - 0.05, Math.PI / 2); row(b, R, 0.52, { h: 0.19, d: 0.12, gap: 0.06 }); b.pop(); }
  { const y = 2.02; b.tube([[-1.74, F + y, -3.5], [-1.60, F + y, -4.6], [-1.42, F + y, -5.6]], 0.011, { sides: 6, color: Q.brass, mat: m(KIND.METAL, 0.7) }); at(b, -1.71, F + y - 0.015, -3.76, Math.PI / 2 + 0.12); drape(b, 0.40, 1.42, { folds: 5, depth: 0.045, color: (u, v) => scale(v > 0.93 ? Q.ochre : hex('#4a3230'), 0.7 + 0.45 * Math.sin(u * 31.4)), hem: 0.01 }); b.pop(); }
}

// ---------------------------------------------------------------- aft
function aft(b, R) {
  // the column of water
  { const [x, , z] = WATER.pos; at(b, x, F, z); b.lathe([[0.50, 0], [0.50, 0.05], [0.44, 0.07], [0.43, 0.34], [0.47, 0.36], [0.47, 0.41], [0.40, 0.42], [0, 0.42]], { sides: 22, color: (u, v) => (v > 0.4 && v < 0.75 ? Q.brass : v > 0.8 ? hex('#23343a') : Q.iron), mat: (u, v) => m(KIND.METAL, 0.5, v > 0.95 ? 0.5 : 0) }); const y1 = 0.42 + WATER.height; b.push().translate(0, y1, 0); b.lathe([[0, 0], [0.40, 0], [0.47, 0.01], [0.47, 0.06], [0.42, 0.08], [0.42, 9]], { sides: 22, warp: (a, r, y) => [r, y > 5 ? top(z + Math.cos(a) * r, x + Math.sin(a) * r) - y1 + 0.05 : y], color: (u, v) => (v > 0.3 && v < 0.7 ? Q.brass : Q.iron), mat: m(KIND.METAL, 0.5) }); b.pop(); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4; rod(b, [Math.sin(a) * 0.425, 0.4, Math.cos(a) * 0.425], [Math.sin(a) * 0.425, y1 + 0.03, Math.cos(a) * 0.425], 0.011, Q.brass, m(KIND.METAL, 0.65), 6); } for (let i = 0; i < 10; i++) { const a = R.range(0, 6.28), r = R.range(0.05, 0.3); at(b, Math.sin(a) * r, 0.425, Math.cos(a) * r).scale(1, 0.6, 1); b.ball(R.range(0.02, 0.06), { detail: 0, color: mix(hex('#3d4a4a'), hex('#6d6a5c'), R.next()), mat: m(0, 0.4) }); b.pop(); } for (let i = 0; i < 5; i++) { const a = i * 1.3, r = 0.13 + 0.05 * i % 0.2; at(b, Math.sin(a) * r, 0.42, Math.cos(a) * r); kelp(b, R, 3, 1.25); b.pop(); } b.pop(); }
  // a sea chest under the round window, an instrument against it
  cupboard(b, 1, -5.55, -4.72, 1.22, 0, 0.42, { color: Q.woodDark, kind: KIND.WOOD, topColor: Q.wood, topKind: KIND.WOOD, topGloss: 0.4, lip: 0.02 }); slab(b, 1, -5.57, -4.70, 1.20, 0.425, 0.04, Q.wood, m(KIND.WOOD, 0.4)); for (const z of [-5.36, -4.92]) { bx(b, 1.212, F, z, 0.012, 0.42, 0.05, { color: Q.brass, mat: m(KIND.METAL, 0.5) }); } bx(b, 1.205, F + 0.29, -5.14, 0.02, 0.09, 0.075, { bevel: 0.006, color: Q.brass, mat: m(KIND.METAL, 0.6) });
  at(b, 1.55, F + 0.43, -5.36, -1.9).rotateX(-0.32); lute(b); b.pop(); at(b, 1.52, F + 0.426, -4.9, 0.4); book(b, 0.2, 0.035, 0.15, SP[2]); b.push().translate(0.01, 0.035, 0).rotateY(-0.3); book(b, 0.17, 0.03, 0.13, SP[0]); b.pop(); b.pop();
  // the heart: a fluted glass from deck to roof, roots climbing it
  { const [x, , z] = HEART, t = top(z); at(b, x, F, z); b.lathe([[0.66, 0], [0.66, 0.05], [0.55, 0.08], [0.52, 0.30], [0.56, 0.33], [0.55, 0.38], [0.47, 0.40], [0.40, 0.36], [0, 0.34]], { sides: 24, color: (u, v) => (v > 0.45 && v < 0.62 ? Q.brass : v > 0.8 ? mix(Q.iron, INK.core, 0.4) : Q.iron), mat: (u, v) => m(v > 0.8 ? 0 : KIND.METAL, 0.45, v > 0.8 ? 0.5 : 0) }); b.push().translate(0, 2.24, 0); b.lathe([[0, 0.06], [0.40, 0.05], [0.47, 0], [0.55, 0.02], [0.55, 0.08], [0.50, 0.12], [0.62, t - 2.2]], { sides: 24, color: (u, v) => (v < 0.2 ? Q.iron : v < 0.6 ? scale(Q.brass, 0.25) : Q.iron), mat: m(KIND.METAL, 0.3) }); b.pop();
    for (let i = 0; i < 6; i++) { const a0 = i / 6 * 6.283 + R.range(-0.2, 0.2), tw = R.range(0.5, 1.5) * (i % 2 ? 1 : -1), P = []; P.push([Math.sin(a0) * 1.0, 0.01, Math.cos(a0) * 1.0 * (Math.cos(a0) < 0 ? 0.55 : 1)], [Math.sin(a0) * 0.78, 0.05, Math.cos(a0) * 0.78 * (Math.cos(a0) < 0 ? 0.7 : 1)]); for (let j = 0; j <= 11; j++) { const v = j / 11, a = a0 + tw * v, r = 0.50 + 0.10 * Math.pow(Math.abs(v - 0.5) * 2, 2.5) + 0.015 * Math.sin(j * 2 + i); P.push([Math.sin(a) * r, 0.22 + v * (t - 0.32), Math.cos(a) * r]); } const e = P.at(-1); P.push([e[0] * 1.35, t - 0.03, e[2] * 1.35 + 0.1]); b.tube(P, P.map((_, j) => (0.02 + 0.032 * Math.min(1, j / 3)) * (1 - 0.45 * j / P.length) * (0.85 + 0.15 * i % 0.4)), { sides: 5, color: (u, v) => mix(Q.root, Q.rootPale, 0.3 + 0.3 * Math.sin(v * 20 + i)), mat: m(KIND.ROOT, 0.4) }); } b.pop(); }
  // pipes on the aft wall, to either side
  for (const sd of [1, -1]) for (let i = 0; i < 3; i++) { const x = sd * (0.72 + i * 0.13); let y0 = 0.02; while (y0 < 1.2 && wall(REAR + 0.09, y0) < Math.abs(x) + 0.02) y0 += 0.04; b.tube(spline([[x, F + y0, REAR + 0.09], [x, F + Math.max(0.9, y0 + 0.1), REAR + 0.09], [x * 0.96, F + 1.3, REAR + 0.1], [x * 0.9, F + top(REAR, x * 0.9) + 0.02, REAR + 0.09]], 2), 0.028 - i * 0.006, { sides: 5, color: [Q.copper, Q.steel, Q.brass][i], mat: m(KIND.METAL, 0.55) }); }
}

function rug(b) { const cx = -0.05, cz = -2.05, a = 0.92, c = 1.22, N = 40, y = F + 0.012; for (let i = 0; i < N; i++) for (const [r0, r1] of [[0, 0.5], [0.5, 1]]) { const t0 = i / N * 6.283, t1 = (i + 1) / N * 6.283, P = (r, t) => [cx + Math.sin(t) * a * r, y, cz + Math.cos(t) * c * r], q = [P(r0, t0), P(r1, t0), P(r1, t1), P(r0, t1)]; const o = { color: (u, v, p) => [0.5 + (p[0] - cx) / a * 0.5, 0.5 + (p[2] - cz) / c * 0.5, 0], mat: m(KIND.RUG, 0) }; r0 ? b.quad(q[0], q[1], q[2], q[3], o) : b.tri(q[0], q[1], q[2], o); } }

// what hangs: herbs drying, a small lamp by the terminal
function hanging(b, R) {
  for (const [x, z, l] of [[-1.05, 0.15, 0.34], [-1.22, 0.42, 0.28], [-0.98, 0.72, 0.32]]) { const y = top(z, Math.abs(x)); rod(b, [x, F + y, z], [x, F + y - 0.22, z], 0.002, Q.bone, m(0, 0), 3); at(b, x, F + y - 0.2, z).rotateX(Math.PI); fern(b, R, 9, l, { w: 0.014, droop: 0.2, lift: 1.0, color: Q.ochre, dark: Q.leafDark }); b.pop(); }
}

const PARTS = { shell, bones, helm, porch, galley, tableSide, rug, garden, study, bunk, aft, hanging };
export function buildInterior(log = null) {
  const b = new Mesher(), R = new Rng(20, 'cabin'); let n = 0;
  for (const [k, f] of Object.entries(PARTS)) { f(b, R); if (log) log(`${k} ${b.triangles - n}`); n = b.triangles; }
  return b;
}
