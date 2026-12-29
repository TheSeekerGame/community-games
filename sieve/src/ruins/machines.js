// The machines of a base as shapes: a body of the matter they are made of, held by a dark frame, every part of them fastened to another. Read by built.js.
//   WORKS[id](b, S)      b: a mesher (craft/marks.js), S: the matter as built.js sees it. Standing on y = 0, sizes as in craft/build.js (BIG)
//     a belt ends 0.7 m from the middle and 0.66 m up: there are the mouths of a collector and of a refiner, one to each side
//   carrying(b, S, L, at, feet)     a belt L long: at(b) goes to where it begins, looking along it. feet: [[how far along in m, how far down, what turns them upright]]
//   turning(t, b, S)     what turns on it, about its own middle: the screw of a collector goes down through it into the ground, a gun looks along +z
import { mix } from '../core/color.js';
import { TAU } from '../core/math.js';

const Q = Math.PI / 2, dark = { gloss: 0.5 }, around = (b, n, a0, f) => { for (let i = 0; i < n; i++) { b.push().rotateY(a0 + i / n * TAU); f(i); b.pop(); } };
const ring = (b, y, r, h, d, c, mat, sides = 16) => b.paint(c, mat).lathe([[r - d, y - h / 2], [r, y - h / 2 + d * 0.4], [r, y + h / 2 - d * 0.4], [r - d, y + h / 2]], { sides });
const box = (b, x, y, z, w, h, d, c, mat, bevel = 0, edge = null) => b.push().translate(x, y, z).paint(c, mat).box(w, h, d, { center: true, bevel, edge }).pop();
const rod = (b, a, c, r, col, sides = 6, r1 = r) => b.paint(col, dark).tube([a, c], [r, r1], { sides });
// a turned body in n sheets, one a little darker than the next, with an even wall
const drum = (b, S, P, n) => b.paint(S.c, { gloss: S.gloss }).lathe(P, { sides: n * 2, color: (u, v) => mix(mix(S.c, S.dark, (Math.floor(u * n + 0.01) * 5 % 3) * 0.1), S.pale, v > 0.9 ? 0.5 : 0) });
// (what is painted S.c is what wears the marks of an upgrade: the drums, not the small parts)
// where things come out or go in: a short square throat with a lip, dark inside, a line of light over it. From z0 out to z1
function mouth(b, S, z0, z1) {
  const loop = (w, h, z) => [[-w, 0.68 - h, z], [w, 0.68 - h, z], [w, 0.68 + h, z], [-w, 0.68 + h, z]]; b.paint(S.dark, { gloss: 0.4 }).grid([loop(0.2, 0.13, z0), loop(0.2, 0.13, z1 - 0.08)], { wrap: true });
  b.paint(S.dark, { gloss: S.gloss }).grid([loop(0.2, 0.13, z1 - 0.08), loop(0.25, 0.18, z1 - 0.08), loop(0.25, 0.18, z1 - 0.02)], { wrap: true, color: () => S.c }).paint(S.pale, { gloss: S.gloss }).grid([loop(0.25, 0.18, z1 - 0.02), loop(0.22, 0.15, z1 + 0.015), loop(0.18, 0.1, z1 + 0.015)], { wrap: true });
  b.paint([0.012, 0.012, 0.016], { ao: 0.4 }).quad([-0.18, 0.58, z1 + 0.013], [0.18, 0.58, z1 + 0.013], [0.18, 0.78, z1 + 0.013], [-0.18, 0.78, z1 + 0.013]); b.paint(S.line, { glow: 1.2 }).quad([-0.14, 0.797, z1 + 0.018], [0.14, 0.797, z1 + 0.018], [0.14, 0.815, z1 + 0.018], [-0.14, 0.815, z1 + 0.018]);
}
export const WORKS = {
  // three bent legs carry a drum, a collar hangs under it, and the screw goes down through both
  collector(b, S) {
    around(b, 3, 0.5, () => {
      b.paint(S.dark, { gloss: S.gloss }).tube([[0, 1.62, 0.36], [0, 1.5, 0.66], [0, 1.02, 0.86]], [0.09, 0.085, 0.06], { sides: 5, color: (u, v) => mix(S.dark, S.c, 0.3 + 0.7 * v) }); b.push().translate(-0.11, 1.0, 0.86).rotateZ(-Q).paint(S.edge, dark).lathe([[0, 0], [0.085, 0], [0.085, 0.22], [0, 0.22]], { sides: 6 }).pop();      // the knee
      rod(b, [0, 1.0, 0.86], [0, 0.1, 0.95], 0.05, S.dark, 5, 0.04); rod(b, [0, 0.66, 0.6], [0, 0.94, 0.83], 0.026, S.edge, 4); b.push().translate(0, 0, 0.95).paint(S.edge, dark).lathe([[0.2, 0], [0.19, 0.04], [0.07, 0.09], [0.05, 0.14]], { sides: 7 }).pop();
    });
    b.push().translate(0, 1.3, 0); b.paint(S.edge, dark).lathe([[0.26, -0.02], [0.43, 0.1]], { sides: 16 }); drum(b, S, [[0.43, 0.1], [0.475, 0.15], [0.475, 0.26]], 8); drum(b, S, [[0.475, 0.34], [0.475, 0.5], [0.42, 0.56]], 8); b.paint(S.edge, dark).lathe([[0.452, 0.25], [0.452, 0.35]], { sides: 16 }); b.paint(S.line, { glow: 1.6 }).lathe([[0.458, 0.285], [0.458, 0.315]], { sides: 16 });
    b.paint(S.edge, dark).lathe([[0.42, 0.56], [0.36, 0.6]], { sides: 12 }); drum(b, S, [[0.36, 0.6], [0.3, 0.72], [0.14, 0.78]], 5); b.paint(S.edge, dark).lathe([[0.14, 0.76], [0.12, 0.88], [0, 0.9]], { sides: 10 }); b.pop();
    b.paint(S.edge, dark).lathe([[0.3, 0.84], [0.3, 0.52], [0.46, 0.52], [0.52, 0.57], [0.52, 0.79], [0.46, 0.84], [0.3, 0.84]], { sides: 12, color: (u, v) => (v > 0.4 && v < 0.75 ? S.dark : S.edge) }); around(b, 3, 0.5 + TAU / 6, () => rod(b, [0, 0.82, 0.4], [0, 1.34, 0.34], 0.034, S.edge, 4)); around(b, 4, 0, () => mouth(b, S, 0.46, 0.7));
  },
  // a foot, a hopper of staves over it, and between them the heart that glows
  refiner(b, S) {
    b.paint(S.edge, dark).lathe([[0.62, 0], [0.66, 0.03], [0.66, 0.1], [0.6, 0.15]], { sides: 16 }); b.paint(S.dark, { gloss: S.gloss * 0.7 }).lathe([[0.6, 0.15], [0.42, 0.24], [0.33, 0.3], [0.33, 0.36]], { sides: 16 }); b.paint(S.line, { glow: 1.7 }).lathe([[0.31, 0.36], [0.325, 0.4], [0.31, 0.44]], { sides: 16 }); b.paint(S.dark, { gloss: 0.5 }).lathe([[0.33, 0.44], [0.33, 0.5], [0.46, 0.84], [0.6, 0.94]], { sides: 16 });
    around(b, 4, Q / 2, () => { b.paint(S.edge, dark).tube([[0, 0.12, 0.56], [0, 0.34, 0.6], [0, 0.96, 0.63]], [0.05, 0.04, 0.036], { sides: 4 }); }); around(b, 4, 0, () => mouth(b, S, 0.3, 0.7));
    drum(b, S, [[0.6, 0.94], [0.7, 0.98], [0.7, 1.58], [0.68, 1.66], [0.6, 1.68]], 8); b.paint(S.edge, dark).lathe([[0.6, 1.68], [0.54, 1.64], [0.44, 1.3], [0, 1.26]], { sides: 16 }); for (const y of [1.08, 1.5]) ring(b, y, 0.722, 0.055, 0.03, S.edge, dark, 14); around(b, 5, 0.3, () => box(b, 0, 1.29, 0.71, 0.06, 0.36, 0.03, S.pale, { gloss: 0.5 }));
  },
  // the small one: a squat drum on three pins, a window of light round it, a handle
  pocket(b, S) {
    b.push().scale(1.35); around(b, 3, 0.4, () => { b.paint(S.dark, dark).tube([[0, -0.08, 0.3], [0, 0.1, 0.265], [0, 0.2, 0.235]], [0.018, 0.026, 0.034], { sides: 5 }); }); b.paint(S.edge, dark).lathe([[0.14, 0.09], [0.22, 0.11], [0.24, 0.15]], { sides: 18 }); drum(b, S, [[0.24, 0.15], [0.252, 0.17], [0.252, 0.235]], 9); drum(b, S, [[0.252, 0.29], [0.245, 0.33], [0.19, 0.39]], 9);
    b.paint(S.line, { glow: 1.5 }).lathe([[0.244, 0.235], [0.247, 0.262], [0.244, 0.29]], { sides: 18 }); b.paint(S.edge, dark).lathe([[0.19, 0.39], [0.17, 0.4], [0.16, 0.43], [0, 0.43]], { sides: 18 }); b.tube([[-0.14, 0.38, 0], [-0.135, 0.49, 0], [-0.09, 0.525, 0], [0.09, 0.525, 0], [0.135, 0.49, 0], [0.14, 0.38, 0]], 0.015, { sides: 5 }); box(b, 0, 0.525, 0, 0.14, 0.045, 0.045, S.c, { gloss: 0.3 }, 0.012, S.pale); b.pop();
  },
  // a chest on two runners, its corners shod, a lid with a grip at either side
  box(b, S) {
    for (const x of [-0.42, 0.42]) box(b, x, 0.045, 0, 0.16, 0.09, 0.84, S.edge, dark, 0.02); box(b, 0, 0.33, 0, 1.2, 0.5, 0.8, S.c, { gloss: S.gloss }); for (const x of [-1, 1]) for (const z of [-1, 1]) box(b, x * 0.585, 0.33, z * 0.385, 0.13, 0.52, 0.13, S.dark, { gloss: 0.5 }, 0.03, S.pale);
    for (const z of [-1, 1]) { for (const x of [-0.2, 0.2]) box(b, x, 0.33, z * 0.4, 0.05, 0.5, 0.045, S.dark, { gloss: 0.4 }); box(b, 0, 0.6, z * 0.41, 0.24, 0.13, 0.07, S.edge, dark, 0.015); box(b, 0, 0.6, z * 0.446, 0.14, 0.022, 0.006, S.line, { glow: 1.3 }); } for (const x of [-1, 1]) b.paint(S.edge, dark).tube([[x * 0.6, 0.42, -0.16], [x * 0.665, 0.4, -0.14], [x * 0.665, 0.4, 0.14], [x * 0.6, 0.42, 0.16]], 0.018, { sides: 5 });
    box(b, 0, 0.6, 0, 1.22, 0.05, 0.82, S.edge, dark); b.push().translate(0, 0.625, 0).paint(S.c, { gloss: S.gloss }).box(1.32, 0.2, 0.92, { bevel: 0.07, edge: mix(S.c, S.pale, 0.55) }).pop(); box(b, 0, 0.83, 0, 0.9, 0.03, 0.54, S.dark, { gloss: 0.4 }, 0.012, S.pale);
  },
  // a post with a crook, braced at its foot, and from the crook hangs what calls
  lure(b, S) {
    b.paint(S.edge, dark).lathe([[0.4, 0], [0.38, 0.05], [0.13, 0.1], [0.1, 0.5], [0.12, 0.52], [0.12, 0.6], [0.075, 0.64], [0.06, 2.06], [0, 2.1]], { sides: 12 }); around(b, 3, 0.5, () => { b.paint(S.c, { gloss: S.gloss }).tube([[0, 0.56, 0.09], [0, 0.42, 0.24], [0, 0.05, 0.36]], [0.042, 0.04, 0.03], { sides: 5 }); });
    b.paint(S.c, { gloss: S.gloss }).tube([[0, 1.7, 0], [0.01, 2.1, 0], [0.1, 2.36, 0], [0.28, 2.46, 0], [0.46, 2.42, 0], [0.58, 2.28, 0], [0.6, 2.13, 0]], [0.078, 0.07, 0.06, 0.05, 0.042, 0.032, 0.02], { sides: 7, color: (u, v) => mix(S.c, S.pale, v * 0.6) }); for (const y of [1.7, 2.02]) ring(b, y, 0.09, 0.05, 0.02, S.edge, dark, 10); rod(b, [0.02, 1.98, 0], [0.36, 2.42, 0], 0.014, S.edge, 4);
    b.push().translate(0.6, 1.98, 0).rotateX(Q); b.paint(S.line, { glow: 1.4 }).lathe([[0.1, -0.014], [0.122, 0], [0.1, 0.014], [0.09, 0], [0.1, -0.014]], { sides: 18 }); b.pop(); rod(b, [0.6, 2.14, 0], [0.6, 2.09, 0], 0.012, S.edge, 4); b.paint(S.pale, { gloss: 0.7 }).push().translate(0.6, 1.98, 0).lathe([[0, -0.07], [0.028, 0], [0, 0.07]], { sides: 6 }).pop();
  },
  // on a roof: a toothed ring that turns, and a neck. What aims is turning('gun')
  gun(b, S) {
    b.paint(S.edge, dark).lathe([[0.62, -0.5], [0.62, 0.0], [0.56, 0.06], [0.5, 0.06]], { sides: 16 }); around(b, 10, 0, () => box(b, 0, 0.05, 0.55, 0.1, 0.06, 0.09, S.dark, { gloss: 0.6 })); b.paint(S.line, { glow: 1.2 }).lathe([[0.49, 0.06], [0.48, 0.08], [0.46, 0.08]], { sides: 16 });
    drum(b, S, [[0.45, 0.06], [0.43, 0.2], [0.3, 0.3], [0.24, 0.46]], 8); b.paint(S.edge, dark).lathe([[0.27, 0.46], [0.27, 0.54], [0.22, 0.56], [0, 0.56]], { sides: 16 });
  },
};
// two rails with the hubs of the rollers in them, a band whose marks point the way it runs, a drum at either end, and at the far one what drives it
export function carrying(b, S, L, slope, feet) {
  const flat = (x0, x1, y, z0, z1, c, m) => b.paint(c, m).quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]), rubber = [0.034, 0.034, 0.042], n = Math.max(2, Math.round(L / 0.5)), k = Math.max(1, Math.round(L / 1.35)), hub = (x, y, z, r, d, c) => b.push().translate(x, y, z).rotateZ(-Math.sign(x) * Q).paint(c, dark).lathe([[r, 0], [r, d * 0.6], [r * 0.7, d], [0, d]], { sides: 8 }).pop();
  flat(-0.19, 0.19, -0.012, 0, L, rubber, { gloss: 0.3 }); b.paint(rubber, { gloss: 0.2 }).quad([-0.19, -0.115, 0], [0.19, -0.115, 0], [0.19, -0.115, L], [-0.19, -0.115, L]); for (let i = 0; i < n; i++) { const z = (i + 0.35) * L / n; b.paint(mix(S.dark, S.pale, 0.35), { gloss: 0.4 }); for (const s of [-1, 1]) { const q = [[0, -0.008, z + 0.1], [0, -0.008, z + 0.055], [s * 0.16, -0.008, z - 0.045], [s * 0.16, -0.008, z]]; s > 0 ? b.quad(q[3], q[2], q[1], q[0]) : b.quad(...q); } }
  for (const s of [-1, 1]) { const x = s * 0.225; b.push().translate(x, -0.062, L / 2).paint(S.c, { gloss: S.gloss }).box(0.05, 0.13, L, { center: true }).pop(); b.push().translate(x, 0.008, L / 2).paint(S.pale, { gloss: S.gloss }).box(0.062, 0.014, L + 0.02, { center: true }).pop(); const o = x + s * 0.0265, q = [[o, -0.118, 0.12], [o, -0.118, L - 0.12], [o, -0.106, L - 0.12], [o, -0.106, 0.12]]; b.paint(S.line, { glow: 0.9 }); s > 0 ? b.quad(q[3], q[2], q[1], q[0]) : b.quad(...q); for (let i = 0; i < k; i++) hub(x + s * 0.024, -0.055, (i + 0.5) * L / k, 0.034, 0.016, S.edge); for (const z of [0, L]) hub(x + s * 0.024, -0.055, z, 0.062, 0.03, S.dark); }
  for (const z of [0, L]) b.push().translate(0, -0.063, z).rotateZ(Q).paint(S.edge, { gloss: 0.6 }).lathe([[0.056, -0.2], [0.056, 0.2]], { sides: 10 }).pop(); for (let i = 0; i < k; i++) b.push().translate(0, -0.1, (i + 0.5) * L / k).rotateZ(Q).paint(S.edge, dark).lathe([[0.026, -0.2], [0.026, 0.2]], { sides: 6 }).pop();
  if (L > 0.7) { box(b, 0.2, -0.19, L - 0.3, 0.17, 0.13, 0.26, S.edge, dark, 0.02, S.dark); box(b, 0.287, -0.18, L - 0.3, 0.006, 0.016, 0.13, S.line, { glow: 1.3 }); }
  for (const [z, d] of feet) { b.push().translate(0, -0.06, z).rotateX(slope); const h = d - 0.06; for (const s of [-1, 1]) { b.paint(S.dark, { gloss: S.gloss }).tube([[s * 0.2, 0, 0], [s * 0.205, -Math.min(0.16, h * 0.4), 0], [s * 0.29, -h + 0.03, 0]], [0.036, 0.034, 0.024], { sides: 5, color: (u, v) => mix(S.dark, S.c, 0.6 * v) }); b.push().translate(s * 0.295, -h - 0.02, 0).paint(S.edge, dark).lathe([[0.1, 0], [0.095, 0.022], [0.035, 0.045], [0.03, 0.07]], { sides: 8 }).pop(); } if (h > 0.4) rod(b, [-0.235, -h * 0.5, 0], [0.235, -h * 0.5, 0], 0.016, S.edge, 4); box(b, 0, -0.075, 0, 0.42, 0.04, 0.07, S.edge, dark); b.pop(); }
}
const TURN = {
  gun(b, S) {
    b.paint(S.edge, dark).push().translate(0, -0.22, 0).lathe([[0.24, 0], [0.24, 0.05], [0, 0.05]], { sides: 10 }).pop(); for (const s of [-1, 1]) { b.paint(S.c, { gloss: S.gloss }).push().translate(s * 0.235, -0.2, 0).box(0.07, 0.3, 0.26, { bevel: 0.025, edge: S.pale }).pop(); b.push().translate(s * 0.2, 0, 0).rotateZ(-s * Q).paint(S.edge, dark).lathe([[0.1, 0], [0.1, 0.09], [0.07, 0.1], [0, 0.1]], { sides: 10 }).pop(); }      // a fork, and the pin it tips on
    b.push().rotateX(Q); drum(b, S, [[0, -0.46], [0.1, -0.45], [0.17, -0.38], [0.185, -0.16], [0.185, 0.16], [0.14, 0.26]], 6); b.paint(S.edge, dark).lathe([[0.14, 0.26], [0.105, 0.28], [0.105, 0.52], [0.085, 0.54], [0.07, 0.54]], { sides: 10 }); b.paint(S.pale, { gloss: 0.7 }).lathe([[0.07, 0.5], [0.062, 1.04]], { sides: 10 }); b.paint(S.edge, dark).lathe([[0.062, 1.02], [0.1, 1.04], [0.105, 1.2], [0.07, 1.2], [0.055, 1.08], [0, 1.06]], { sides: 10 }); for (const y of [0.34, 0.46]) ring(b, y, 0.118, 0.04, 0.02, S.dark, { gloss: 0.6 }, 10); b.pop();
    box(b, 0, 0.19, -0.1, 0.13, 0.07, 0.4, S.edge, dark); box(b, 0, 0.232, -0.1, 0.045, 0.02, 0.3, S.glow, { glow: 1.8 }); b.paint(S.edge, dark).tube([[0, -0.12, 0.2], [0, -0.13, 0.5], [0, -0.06, 0.72]], [0.035, 0.03, 0.016], { sides: 5 });
  },
  pocket(b, S) { around(b, 4, 0, (i) => box(b, 0, 0, 0.1, 0.05, 0.05, 0.1, i % 2 ? S.glow : S.pale, { gloss: 0.6, glow: i % 2 ? 1 : 0 }, 0.01)); b.paint(S.pale, { gloss: 0.7 }).lathe([[0.05, -0.04], [0.06, 0.02], [0, 0.05]], { sides: 7 }); },
  // a screw: a shaft with one blade wound round it, wider the higher
  collector(b, S) {
    b.paint(S.edge, { gloss: 0.7 }).lathe([[0, -0.06], [0.05, 0.12], [0.06, 0.3], [0.07, 1.36], [0, 1.36]], { sides: 8 }); const n = 38, at = (i, k, d) => { const t = i / n, a = t * TAU * 3.25, r = k ? 0.07 + 0.17 * Math.pow(t, 0.6) : 0.045; return [Math.sin(a) * r, 0.05 + t * 1.2 + d - (k ? 0.03 : 0), Math.cos(a) * r]; }, o = { color: (u) => (u > 0.5 ? S.pale : S.c) };
    b.paint(S.c, { gloss: 0.7 }); for (let i = 0; i < n; i++) { const A = at(i, 0, 0), B = at(i, 1, 0), C = at(i + 1, 1, 0), D = at(i + 1, 0, 0), t = ([x, y, z]) => [x, y + 0.028, z]; b.quad(t(A), t(B), t(C), t(D), o).quad(D, C, B, A, { color: S.dark }).quad(B, C, t(C), t(B), { color: S.pale, mat: { gloss: 0.8 } }); }
  },
  refiner(b, S) { around(b, 6, 0, (i) => { b.push().translate(0, 0, 0.24).rotateZ(0.5).paint(i % 2 ? S.c : S.glow, { gloss: 0.7, glow: i % 2 ? 0 : 0.6 }).box(0.13, 0.025, 0.34, { center: true, bevel: 0.01, edge: S.pale }).pop(); }); b.paint(S.pale, { gloss: 0.7 }).lathe([[0.08, -0.1], [0.1, 0.05], [0.05, 0.12], [0.045, 0.2], [0, 0.22]], { sides: 10 }); },
};
export const turning = (t, b, S) => TURN[t](b, S);
