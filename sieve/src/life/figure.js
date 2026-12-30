// The form a world's life shares. One arm (a branch, a rib, a horn, a petal: the same thing in other sizes) and a rule for how arms stand together; plants (life/kindred-plant.js)
// and animals (life/kindred.js) of one world are built of the same arm by the same rule. Plain numbers, no triangles here.
//   F (essence/order.js formOf) = { plan, sym, div, line, body, end, web, fat, long, el, tip, coat, turn, waves, seed }
//   armOf(F)           -> { L: [[out, up] ..] a line one long, r(t) half as thick as it is there (flat: half as wide), flat, end, s: how large what it ends in is }
//   lay(A, p, o, u, l) -> its points in space: from p, o the way it goes out, u the way it bends to
//   ringOf(sym, n)     -> bearings of n arms about a middle
import { clamp, lerp, TAU } from '../core/math.js';
export const GOLD = 2.399963, swell = (u) => Math.sin(Math.PI * clamp(u, 0, 1));
const S = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

export const PLANS = ['mast', 'bow', 'coil', 'loop', 'stand', 'float', 'stack', 'tuft', 'pair', 'cage', 'slab'];
export const DIVS = ['crown', 'whorl', 'ladder', 'spiral', 'side'];
// how an arm runs: its angle over the ground at t, from the angle e it sets off at
export const LINES = {
  straight: (t, e) => e, rise: (t, e) => e - 0.55 + 1.55 * t, fall: (t, e) => e + 0.5 - 2.3 * t * t, volute: (t, e) => e + 0.2 + 7.2 * Math.pow(t, 2.3), crook: (t, e) => e + 0.5 - 3.6 * S(0.5, 0.95, t),
  wave: (t, e) => e + 0.95 * Math.sin(t * 7.2), knee: (t, e) => (t < 0.46 ? e + 0.75 : e - 0.85), under: (t, e) => -0.5 + 0.2 * e + 2.1 * t,
};
// how thick it is on the way (1: as thick as its kind ever is), and whether it is a flat thing
export const BODIES = {
  thread: [(t) => 0.42 - 0.12 * t, 0], tusk: [(t) => 1.15 * Math.pow(1 - t * 0.97, 0.8), 0], club: [(t) => 0.34 + 0.95 * S(0.35, 0.85, t) * (1 - 0.55 * S(0.9, 1, t)), 0], beads: [(t, w) => 0.34 + 0.85 * Math.pow(Math.abs(Math.sin(t * w * Math.PI)), 0.7) * (1 - 0.45 * t), 0],
  cones: [(t, w) => (1 - 0.6 * t) * (0.5 + 0.75 * ((t * w) % 1)), 0], strap: [(t) => 1.5 * Math.pow(swell(0.1 + t * 0.88), 0.45), 1], vane: [(t) => 4.6 * Math.pow(swell(0.03 + 0.95 * Math.pow(t, 0.8)), 0.8), 1], oar: [(t) => 0.6 + 4.2 * Math.pow(swell(clamp((t - 0.42) / 0.6, 0, 1)), 0.7), 1],
};
export const ENDS = ['none', 'orb', 'cup', 'disc', 'ring', 'fork', 'spines', 'tassel', 'again'];
export function armOf(F, N = 12) {
  const [r, flat] = BODIES[F.body], w = F.waves, f = LINES[F.line], L = [[0, 0]], thick = 0.044 * Math.pow(F.fat, 0.85); let a = 0, b = 0; for (let i = 0; i < N; i++) { const e = f((i + 0.5) / N, F.el); a += Math.cos(e) / N; b += Math.sin(e) / N; L.push([a, b]); }
  const span = Math.max(...L.map((p) => Math.hypot(p[0], p[1]))), k = Math.min(2.4, 0.95 / span); for (const p of L) { p[0] *= k; p[1] *= k; }      // however it winds, it reaches as far
  return { L, flat: !!flat, r: (t) => r(t, w) * thick, end: F.end, s: 0.125 * F.tip * (0.7 + 0.3 * F.fat), low: Math.min(...L.map((p) => p[1])), wide: Math.max(...L.map((p) => p[0])), high: Math.max(...L.map((p) => p[1])) };
}
export const lay = (A, p, o, u, l, k = 1) => A.L.map(([a, b]) => [p[0] + (o[0] * a * k + u[0] * b) * l, p[1] + (o[1] * a * k + u[1] * b) * l, p[2] + (o[2] * a * k + u[2] * b) * l]);
export const ringOf = (sym, n = sym || 8) => Array.from({ length: n }, (_, i) => (sym ? i / n * TAU : i * GOLD));
export const envelope = (kind, v) => [1 - 0.74 * v, 0.34 + 0.66 * swell(0.08 + v * 0.86), 0.4 + 0.6 * v, 1][kind];
// how round bodies are turned: [half width, height] at v, one high
export const CORES = { orb: (v) => [0.5 * Math.pow(swell(v), 0.55), v], lens: (v) => [0.95 * Math.pow(swell(v), 0.75), 0.3 + 0.42 * v], spindle: (v) => [0.27 * Math.pow(swell(Math.pow(v, 0.8)), 0.9), v], urn: (v) => [0.46 * Math.pow(swell(Math.pow(v, 0.62) * 0.86 + 0.02), 0.7), v], drum: (v) => [0.42 * Math.pow(swell(v), 0.22), v * 0.8 + 0.1], pear: (v) => [0.44 * Math.pow(swell(Math.pow(v, 1.7)), 0.7) + 0.04 * swell(v), v] };
export { S as ease, lerp };
