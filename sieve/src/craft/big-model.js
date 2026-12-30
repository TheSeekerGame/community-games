// The larger things: what one rides, and what is put on the ship. Read by gear-model.js: (m, mark, what paints it, bare metal, its light) -> where that light is.
//   bike     +z forward, y = 0 is where it nearly touches the ground: about 2.5 m long, its seat at SEAT. With every mark longer in the nose and higher in the fins
//   jets     one nozzle; it stands on the skin at y = 0 and blows toward -y through its own foot
import { INK, mix } from '../core/color.js';
import { lerp, TAU } from '../core/math.js';
import { stuff } from './tool-model.js';

const ink = INK.hull2;
export const SEAT = [0, 0.66, -0.28];
// a skin through cross-sections along z: [z, y of the middle, half width, up, down], rounded
function hull(m, L, S, o = {}, n = 12) {
  const rows = L.map(([z, y, w, a, b]) => Array.from({ length: n }, (_, i) => { const q = i / n * TAU, c = Math.cos(q), s = Math.sin(q), r = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.8); return [r(c) * w, y + r(s) * (s > 0 ? a : b), z]; }));
  m.paint(S.c, { gloss: S.gloss }).grid(rows, { wrap: true, color: (u, v) => mix(mix(S.dark, S.c, 0.5 + 0.5 * Math.sin(u * TAU)), S.pale, u > 0.12 && u < 0.38 ? 0.35 : 0), mat: () => ({ gloss: Math.max(0.35, S.gloss), glow: S.lit ? 0.12 : 0 }), ...o });
}
const both = (f) => { for (const s of [-1, 1]) f(s); };
export function bike(m, n, F, E, hot) {
  const C = stuff(null, INK.goldDeep), nose = 1.06 + 0.12 * n, low = 0.43, fin = 0.07 + 0.09 * n, wide = 0.4, met = { gloss: 0.6 }, dim = mix(F.dark, ink, 0.4);
  // the body: a pale back, sides, a dark belly, and where they meet an edge. The nose is cut short, and what lights the way sits in the cut
  const L = [[-1.12, 0.6, 0.05, 0.03, 0.04], [-0.98, 0.56, 0.11, 0.06, 0.1], [-0.6, 0.48, 0.17, 0.1, 0.16], [-0.15, low, 0.13, 0.11, 0.17], [0.12, 0.47, 0.105, 0.15, 0.17], [0.42, 0.52, 0.11, 0.16, 0.16], [0.66, 0.52, 0.145, 0.15, 0.15], [0.95, 0.46, 0.105, 0.1, 0.1], [nose - 0.06, 0.41, 0.055, 0.045, 0.045]], at = (l, q, k = 1) => { const c = Math.cos(q), u = Math.sin(q), v = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.8); return [v(c) * l[2] * k, l[1] + v(u) * (u > 0 ? l[3] : l[4]) * k, l[0]]; }, band = (a, b, col) => m.paint(F.c, { gloss: Math.max(0.35, F.gloss) }).grid(L.map((l) => Array.from({ length: b - a + 1 }, (_, i) => at(l, (a + i) / 12 * TAU))), { color: () => col, mat: () => ({ gloss: Math.max(0.35, F.gloss), glow: F.lit ? 0.12 : 0 }) });
  band(2, 4, mix(F.c, F.pale, 0.6)); band(0, 2, F.c); band(4, 6, F.c); band(6, 12, dim); m.paint(ink, met); for (const [l, f] of [[L[0], false], [L[8], true]]) { const ring = Array.from({ length: 12 }, (_, i) => at(l, i / 12 * TAU)), in_ = Array.from({ length: 12 }, (_, i) => at(l, i / 12 * TAU, 0.02)); m.grid(f ? [ring, in_] : [in_, ring], { wrap: true }); }
  m.paint(E.pale, { glow: 1.8 }).push().translate(0, 0.415, nose - 0.055).box(0.07, 0.03, 0.02, { center: true }).pop(); m.paint(F.pale, met).push().translate(0, 0.462, nose - 0.1).box(0.1, 0.018, 0.11, { center: true, bevel: 0.008 }).pop();
  // over the back: a ridge from the bars to the brow, two gills before it
  m.paint(dim, { gloss: 0.4 }).tube([[0, 0.655, 0.3], [0, 0.69, 0.5], [0, 0.63, 0.74], [0, 0.545, 0.98]], [0.03, 0.045, 0.036, 0.012], { sides: 5 });
  hull(m, [[-0.925, 0.69, 0.001, 0.001, 0.001], [-0.92, 0.7, 0.02, 0.02, 0.05], [-0.78, 0.67, 0.11, 0.06, 0.1], [-0.56, 0.615, 0.14, 0.055, 0.1], [-0.28, 0.585, 0.135, 0.05, 0.1], [-0.04, 0.615, 0.095, 0.055, 0.1], [0.1, 0.66, 0.05, 0.045, 0.1], [0.17, 0.665, 0.012, 0.012, 0.06], [0.175, 0.65, 0.001, 0.001, 0.001]], C, {}, 10); for (const [z, y, w] of [[-0.66, 0.638, 0.126], [-0.42, 0.602, 0.138], [-0.18, 0.596, 0.118]]) m.paint(C.dark, { gloss: 0.05 }).tube(Array.from({ length: 7 }, (_, i) => { const q = (0.06 + 0.88 * i / 6) * Math.PI, c = Math.cos(q); return [Math.sign(c) * Math.pow(Math.abs(c), 0.8) * w, y + Math.pow(Math.sin(q), 0.8) * 0.054, z]; }), 0.008, { sides: 3 });      // the seat, sewn across
  both((s) => {
    // the engine: a nacelle on a pylon. A cone in its mouth, bands round it, and behind what burns
    m.paint(dim, met).tube([[s * 0.1, 0.48, -0.42], [s * 0.2, 0.455, -0.55]], [0.06, 0.05], { sides: 5 }).tube([[s * 0.1, 0.5, -0.8], [s * 0.2, 0.45, -0.72]], [0.045, 0.04], { sides: 5 });
    m.push().translate(s * 0.28, 0.42, -0.62).rotateX(-Math.PI / 2);
      m.paint(E.c, met).lathe([[0.088, -0.33], [0.112, -0.355], [0.128, -0.3], [0.138, -0.08], [0.13, 0.12]], { sides: 14, color: (u, v) => (v < 0.3 ? E.pale : mix(E.dark, E.c, 0.75)) }); m.paint(ink, met).lathe([[0.13, 0.12], [0.112, 0.14], [0.112, 0.19], [0.096, 0.25], [0.074, 0.2]], { sides: 14 }).lathe([[0, -0.36], [0.05, -0.29], [0.09, -0.26], [0.088, -0.33]], { sides: 14, color: (u, v) => (v < 0.3 ? F.pale : ink) });
      m.paint(hot, { glow: 2.4 }).lathe([[0.078, 0.2], [0.04, 0.17], [0, 0.16]], { sides: 12 }); m.paint(hot, { glow: 1.4 }).lathe([[0.139, -0.03], [0.142, -0.015], [0.138, 0]], { sides: 14 }); for (let i = 0; i < 6; i++) m.paint(dim, met).push().rotateY((i + 0.5) / 6 * TAU).translate(0, 0.2, 0.115).rotateX(-0.12).box(0.06, 0.12, 0.014, { center: true }).pop(); m.pop();
    // what it floats on: an arm with a joint in it, a ram beside it, and a shoe with a line of light under it
    for (const [z0, z1, y] of [[0.5, 1.02, 0.13], [-0.35, -0.98, 0.17]]) { const d = Math.sign(z1 - z0), K = [s * wide * 0.86, 0.33, lerp(z0, z1, 0.5)], e = [s * wide, y + 0.045, z1]; m.paint(F.pale, met).tube([[s * 0.1, 0.44, z0], K], [0.05, 0.036], { sides: 6, color: (u, v) => mix(dim, F.c, 0.3 + 0.7 * v) }).tube([K, e], [0.034, 0.026], { sides: 6, color: () => F.c }); m.paint(ink, met).push().translate(...K).rotateZ(Math.PI / 2).lathe([[0, -0.05], [0.046, -0.05], [0.046, 0.05], [0, 0.05]], { sides: 8 }).pop(); m.tube([[s * 0.13, 0.36, z0 + d * 0.06], [K[0] * 0.98, K[1] - 0.07, K[2] + d * 0.1]], 0.013, { sides: 4 }).tube([[K[0] * 0.8, K[1] - 0.045, K[2] + d * 0.03], [e[0], e[1] + 0.02, e[2] - d * 0.05]], 0.012, { sides: 4 });
      const S0 = [[-0.27, 0.03, 0.022], [-0.2, 0.012, 0.05], [0.04, 0.006, 0.055], [0.16, 0.018, 0.045], [0.25, 0.05, 0.012]].map(([q, h, w]) => [z1 + q * d, y - 0.01 + h, w]), P = d > 0 ? S0 : S0.slice().reverse(), ring = ([z, h, w]) => [[s * wide - w, h, z], [s * wide - w * 0.75, h + 0.028, z], [s * wide + w * 0.75, h + 0.028, z], [s * wide + w, h, z], [s * wide + w * 0.6, h - 0.024, z], [s * wide - w * 0.6, h - 0.024, z]].reverse(), sq = ([z, h]) => ring([z, h, 0.001]).map((p) => [p[0], h, z]), R = [sq(P[0]), ...P.map(ring), sq(P[4])]; m.paint(dim, met).grid(R, { wrap: true, color: (u, v, p) => (p[1] > y + 0.025 ? F.c : dim) }); m.paint(hot, { glow: 2 }).push().translate(s * wide, y - 0.032, z1 - d * 0.06).box(0.035, 0.012, 0.26, { center: true }).pop(); m.paint(ink, met).push().translate(e[0], e[1] - 0.02, e[2]).ball(0.032, { detail: 0 }).pop(); }
    m.paint(ink, met).tube([[s * 0.02, 0.665, 0.42], [s * 0.13, 0.815, 0.36], [s * 0.25, 0.855, 0.27], [s * 0.36, 0.862, 0.185]], [0.02, 0.017, 0.015, 0.014], { sides: 6 }).paint(C.dark, { gloss: 0.1 }).tube([[s * 0.24, 0.853, 0.277], [s * 0.355, 0.862, 0.19]], 0.024, { sides: 7 }); m.paint(F.pale, met).tube([[s * 0.365, 0.8625, 0.182], [s * 0.38, 0.8635, 0.171]], 0.027, { sides: 7 });      // the bars
    const fz = [[0.6, -0.8, 0.12], [0.72 + fin * 0.6, -1.12, 0.09], [0.76 + fin, -1.34, 0.03]].map(([y, z, w], i) => [[s * (0.1 + 0.055 * i + fin * 0.28 * i), y, z + w], [s * (0.118 + 0.05 * i + fin * 0.28 * i), y + 0.01, z], [s * (0.1 + 0.055 * i + fin * 0.28 * i), y, z - w], [s * (0.082 + 0.05 * i + fin * 0.28 * i), y - 0.01, z]]); m.paint(F.pale, met).grid(fz, { wrap: true, flip: true, color: (u, v) => (v > 0.7 ? F.pale : F.c) }).grid(fz, { wrap: true, color: (u, v) => (v > 0.7 ? F.pale : F.c) }); m.paint(hot, { glow: 1.6 }).push().translate(...fz[2][1]).ball(0.014, { detail: 0 }).pop();      // tail fins, a light at the tip
  });
  // a low screen before the bars
  { const row = (y, z, w) => [-1, -0.55, 0, 0.55, 1].map((k) => [k * w, y - 0.03 * k * k, z - 0.09 * k * k]), P = [row(0.7, 0.62, 0.12), row(0.8, 0.53, 0.14), row(0.88, 0.44, 0.1)], o = { mat: { gloss: 0.95 } }; m.paint(mix(ink, INK.hull0, 0.5), { gloss: 0.95 }).grid(P, { ...o }).grid(P, { ...o, flip: true }); m.paint(F.pale, met).tube(P[2], 0.007, { sides: 3 }); }
  return [0, 0.45, nose - 0.045];
}
export function jets(m, n, N, V, hot) {
  const h = 0.48, met = { gloss: 0.6 };
  m.paint(N.c, met).lathe([[0.3, -0.05], [0.31, 0.06], [0.2, 0.14], [0.16, h * 0.6], [0.24, h], [0.27, h + 0.12], [0.22, h + 0.13], [0.16, h * 0.9]], { sides: 14, color: (u, v) => mix(N.dark, N.c, v) }); m.paint(hot, { glow: 1.6 }).lathe([[0.17, h * 0.92], [0.08, h * 0.86], [0, h * 0.85]], { sides: 12 });
  for (let i = 0; i < 3; i++) { m.push().rotateY(i / 3 * TAU); m.paint(V.c, { gloss: 0.4 }).tube([[0.24, 0.04, 0], [0.42, h * 0.5, 0], [0.4, h + 0.26, 0]], [0.05, 0.06, 0.01], { sides: 5, section: [[1, 0.35], [-1, 0.35], [-1, -0.35], [1, -0.35]], color: (u, v) => mix(V.dark, V.pale, v) }); m.pop(); } m.paint(N.pale, met).lathe([[0.206, 0.075], [0.24, 0.0875], [0.24, 0.1125], [0.206, 0.125]], { sides: 14 });
  return [0, h + 0.13, 0];
}
