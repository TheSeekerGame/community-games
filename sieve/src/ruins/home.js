// The furniture of a base as shapes: few and quiet bodies, each one closed shell of the matter it is made of that hangs over a dark foot, a thin line of light where
// two parts meet, and soft cloth where one sits or lies: the traveller's own, gold with a woven border. Nothing stands on four legs, nothing is joined from boards. Read by built.js.
//   HOME[id](b, S, r, p)      b: a mesher (craft/marks.js), S: the matter as built.js sees it, r: Rng of this piece, p: the piece. Standing on y = 0, sizes as in craft/build.js (BIG)
//     one sits at 0.46, the lamp's light is at 1.55 (game/build.js), a keepsake stands at 0.94
import { KEEPSAKES } from '../craft/finds.js';
import { INK, mix } from '../core/color.js';
import { TAU, lerp, smooth, times } from '../core/math.js';
import { box, ball } from '../gfx/forms.js';

const dark = { gloss: 0.5 }, soft = { gloss: 0 };
const wool = (S) => mix(INK.bone, S.pale, 0.25), cloth = (S) => mix(mix(S.c, S.dark, 0.5), INK.goldDeep, 0.45), woven = (S) => mix(cloth(S), S.edge, 0.5);
const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
// a line round a pebble, w and d its half widths. e: 1 an oval, less is squarer. Loops laid over one another are its skin, from below up
const loop = (w, d, y, n = 24, e = 0.72) => times(n, (i) => { const a = i / n * TAU; return [pw(Math.sin(a), e) * w, y, pw(Math.cos(a), e) * d]; });
const pebble = (b, L, n, e, o) => b.grid(L.map(([w, d, y]) => loop(w, d, y, n, e)), { wrap: true, ...o });
// something soft: full in the middle, thin at its edge
const pad = (b, y, w, d, h, c, n = 16, e = 0.6) => pebble(b.paint(c, soft), [[w * 0.94, d * 0.94, y], [w, d, y + h * 0.35], [w * 0.95, d * 0.95, y + h * 0.75], [w * 0.7, d * 0.75, y + h], [0, 0, y + h * 1.04]], n, e, { mat: (u, v) => ({ gloss: 0, ao: v < 0.3 ? 0.8 : 1 }) });
// a roll of cloth along x, tied twice, as the one under the pack
function roll(b, S, x, y, z, l, r, c, n = 8) { b.at(x, y, z).rotateZ(-Math.PI / 2); b.paint(c, soft).lathe([[0, -l / 2], [r * 0.6, -l / 2 - r * 0.08], [r, -l / 2 + r * 0.3], [r, l / 2 - r * 0.3], [r * 0.6, l / 2 + r * 0.08], [0, l / 2]], { sides: n, color: (u, v) => (v < 0.2 || v > 0.8 ? mix(c, S.edge, 0.25) : c) }); for (const s of [-1, 1]) b.paint(woven(S), soft).lathe([[r * 1.02, s * l * 0.27 - r * 0.18], [r * 1.07, s * l * 0.27], [r * 1.02, s * l * 0.27 + r * 0.18]], { sides: n }); b.pop(); }
// what one has brought back, x wide each: a splinter under two hoops, a rolled cloth, a stone held by three prongs, an instrument with its slit of light, a coil of line
const KEPT = [
  [0.17, (b, S, r, c) => { const h = r.range(0.1, 0.17); b.paint(S.edge, dark).lathe([[0.062, 0], [0.066, 0.012], [0.05, 0.026], [0, 0.026]], { sides: 8 }); b.at(0, 0.026, 0).rotateZ(r.range(-0.14, 0.14)).paint(c, { gloss: 0.9, glow: 0.55 }).lathe([[0.008, 0], [0.026, h * 0.4], [0.016, h * 0.75], [0, h]], { sides: 5 }).pop(); for (const a of [0.4, 0.4 + Math.PI / 2]) b.paint(S.edge, dark).tube(times(6, (i) => { const q = (i / 5 - 0.5) * Math.PI; return [Math.sin(q) * 0.055 * Math.cos(a), 0.02 + Math.cos(q) * 0.2, Math.sin(q) * 0.055 * Math.sin(a)]; }), 0.004, { sides: 3, cap: false }); }],
  [0.27, (b, S, r) => roll(b, S, 0, 0.05, 0, 0.21, 0.05, mix(cloth(S), INK.bone, r.range(0, 0.5)), 7)],
  [0.17, (b, S, r, c) => { b.around(3, () => b.paint(S.edge, dark).tube([[0, 0.004, 0.07], [0, 0.03, 0.035], [0, 0.05, 0.05], [0, 0.085, 0.056]], [0.008, 0.008, 0.007, 0.003], { sides: 3 }), r.next() * 2); const k = r.next() * 9; ball(b, 0, 0.085, 0, 0.055, mix(c, S.dark, 0.35), { gloss: 0.4 }, { detail: 1, warp: (v) => 0.85 + 0.3 * Math.abs(Math.sin(v[0] * 3 + k) * Math.cos(v[1] * 3 + v[2] * 2)) }); }],
  [0.24, (b, S, r) => { b.paint(S.edge, dark); pebble(b, [[0.088, 0.073, 0], [0.095, 0.08, 0.024], [0.07, 0.058, 0.06], [0, 0, 0.062]], 12, 0.6); b.paint(S.line, { glow: 1.3 }).quad([-0.05, 0.03, 0.082], [0.05, 0.03, 0.082], [0.05, 0.038, 0.081], [-0.05, 0.038, 0.081]); b.paint(S.pale, { gloss: 0.7 }).tube([[-0.05, 0.05, -0.02], [-0.06, 0.13, -0.03], [-0.035, r.range(0.17, 0.22), -0.03]], [0.006, 0.004, 0.002], { sides: 3 }); }],
  [0.2, (b, S, r) => { const n = r.int(2, 3), c = mix(S.pale, INK.bone, 0.4); for (let i = 0; i < n; i++) b.at(0.006 * i, i * 0.021, 0).paint(i & 1 ? mix(c, S.dark, 0.3) : c, { gloss: 0.15 }).lathe([[0.066, 0], [0.08, 0.011], [0.066, 0.022], [0.052, 0.012]], { sides: 10 }).pop(); }],
];
export const HOME = {
  // a stem that opens into two blades, and between them a drop of light
  lamp(b, S) {
    b.paint(S.edge, dark).lathe([[0.17, 0], [0.165, 0.016], [0.05, 0.03], [0.02, 0.07], [0.014, 0.5], [0.016, 0.98]], { sides: 14 }); const W = mix([1, 0.7, 0.42], S.glow, 0.25), sec = [[1, 0.42], [0, 0.6], [-1, 0.42], [-1, -0.42], [0, -0.6], [1, -0.42]].reverse();
    for (const s of [-1, 1]) b.paint(S.c, { gloss: S.gloss }).tube([[s * 0.008, 0.9, 0], [s * 0.02, 1.06, 0], [s * 0.075, 1.25, 0], [s * 0.115, 1.45, 0], [s * 0.112, 1.63, 0], [s * 0.07, 1.8, 0.0]], [0.014, 0.024, 0.029, 0.028, 0.022, 0.004], { section: sec, color: (u, v) => mix(S.c, S.pale, v) });
    b.paint(W, { glow: 1.7 }).lathe([[0, 1.3], [0.026, 1.36], [0.052, 1.48], [0.058, 1.56], [0.045, 1.66], [0.018, 1.75], [0, 1.79]], { sides: 10 }); b.paint(S.edge, dark).lathe([[0.022, 1.0], [0.03, 1.03], [0.02, 1.06]], { sides: 8 }).lathe([[0.004, 1.06], [0.004, 1.32]], { sides: 4 });
  },
  // a thin pebble on a trumpet of three folds, a line of light round what one works on
  table(b, S) {
    b.push().scale(1, 1, 0.66); b.paint(S.dark, { gloss: 0.45 }).lathe([[0.4, 0], [0.385, 0.022], [0.17, 0.09], [0.1, 0.26], [0.1, 0.42], [0.19, 0.6], [0.36, 0.69]], { sides: 24, warp: (a, r, y) => [r * (1 + 0.17 * Math.cos(a * 3)), y], color: (u, v) => (v > 0.1 ? mix(S.dark, S.edge, 0.35 * Math.sin(v * Math.PI)) : S.edge) }); b.pop();
    b.paint(S.main, { gloss: S.sheen }); pebble(b, [[0.3, 0.16, 0.688], [0.7, 0.385, 0.703], [0.76, 0.426, 0.722], [0.762, 0.428, 0.744], [0.735, 0.402, 0.76], [0, 0, 0.76]], 32, 0.78, { color: (u, v) => (v < 0.3 ? S.edge : v < 0.7 ? S.pale : S.main) }); b.paint(S.line, { glow: 1 }); pebble(b, [[0.69, 0.379, 0.7], [0.712, 0.392, 0.7035]], 32, 0.78, { flip: true });
    b.paint(S.line, { glow: 0.7 }); pebble(b, [[0.5, 0.262, 0.762], [0.492, 0.255, 0.762]], 32, 0.78); b.paint(mix(S.c, S.dark, 0.55), { gloss: 0.3 }); pebble(b, [[0.492, 0.255, 0.762], [0, 0, 0.762]], 32, 0.78);
  },
  // half an egg, turned to hold one, and what is soft in it
  chair(b, S) {
    b.paint(S.edge, dark).lathe([[0.2, 0], [0.195, 0.016], [0.07, 0.04], [0.035, 0.11], [0.034, 0.22], [0.07, 0.32], [0.17, 0.385]], { sides: 16 }); b.paint(S.line, { glow: 0.9 }).lathe([[0.036, 0.2], [0.041, 0.208], [0.037, 0.216]], { sides: 12 });
    const n = 10, m = 10, front = [], back = [], P = (u, v, t) => { const k = Math.max(0, v - 0.4) / 0.6, w = (0.27 + 0.02 * Math.sin(k * Math.PI)) * Math.sqrt(Math.max(0, 1 - Math.pow(k, 4) * 0.72)) * (v < 0.12 ? 0.86 + v * 1.1 : 1) + t * 0.4, up = 0.4 + 0.5 * Math.pow(k, 1.12), hug = u * u * (0.09 + 0.15 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.62)); return [Math.sin(u * 1.3) / Math.sin(1.3) * w, up + hug * (1 - k) * 0.9 - t * (1 - k) - (v < 0.06 ? 0.018 : 0), 0.25 - Math.min(1, v / 0.46) * 0.44 - 0.1 * k * k + hug * k * 1.15 - t * k]; };
    for (let j = 0; j <= m; j++) { front.push([]); back.push([]); for (let i = 0; i <= n; i++) { front[j].push(P(i / n * 2 - 1, j / m, 0)); back[j].push(P(i / n * 2 - 1, j / m, 0.034)); } } const rim = (A, B, f) => b.paint(S.pale, { gloss: S.sheen }).grid([A, B], { flip: !f });
    b.paint(mix(S.main, S.dark, 0.25), { gloss: S.sheen * 0.6 }).grid(front, {}).paint(S.c, { gloss: S.gloss }).grid(back, { flip: true, color: () => S.main }); rim(front[0], back[0], false); rim(front[m], back[m], true); for (const [i, f] of [[0, true], [n, false]]) rim(front.map((q) => q[i]), back.map((q) => q[i]), f);
    b.at(0, 0.392, 0.035); pad(b, 0, 0.2, 0.19, 0.062, cloth(S), 14); b.pop(); b.at(0, 0.65, -0.196).rotateX(1.42); pad(b, 0, 0.17, 0.15, 0.05, cloth(S), 14); b.pop();
  },
  // one long body, thicker in its middle, that hangs over two dark blades
  bench(b, S) {
    const N = 12, L = times(N + 1, (i) => { const u = i / N * 2 - 1, k = Math.pow(1 - Math.pow(Math.abs(u), 5), 0.5), w = 0.12 + 0.11 * k, h = 0.012 + 0.036 * k, y = 0.405 + 0.035 * u * u; return times(10, (j) => { const a = j / 10 * TAU; return [u * 0.85, y + pw(Math.sin(a), 0.8) * h, pw(Math.cos(a), 0.6) * w]; }); }), end = (R) => R.map(() => [R.reduce((s, p) => s + p[0], 0) / 10, R.reduce((s, p) => s + p[1], 0) / 10, 0]);
    b.paint(S.c, { gloss: S.sheen }).grid([end(L[0]), ...L, end(L[N])], { wrap: true, flip: true, color: () => S.main }); b.at(0.06, 0.446, 0); pad(b, 0, 0.5, 0.185, 0.035, cloth(S), 20, 0.5); b.pop(); roll(b, S, -0.62, 0.5, 0, 0.3, 0.062, wool(S));
    for (const x of [-0.44, 0.44]) b.at(x, 0, 0).paint(S.edge, dark).grid([loop(0.075, 0.2, 0, 12, 0.9), loop(0.07, 0.195, 0.02, 12, 0.9), loop(0.022, 0.15, 0.09, 12, 0.9), loop(0.022, 0.13, 0.26, 12, 0.9), loop(0.06, 0.16, 0.37, 12, 0.9)], { wrap: true }).pop(); for (const s of [-1, 1]) box(b, 0, 0.372, s * 0.11, 0.8, 0.008, 0.008, S.line, { glow: 1 });
  },
  // a cradle: one shell, low at the feet, that rises behind the head and closes over it a little
  bed(b, S) {
    b.paint(S.edge, dark); pebble(b, [[0.36, 0.8, 0], [0.34, 0.78, 0.03], [0.28, 0.68, 0.16]], 18, 0.6); b.paint(S.line, { glow: 0.9 }); pebble(b, [[0.35, 0.79, 0.028], [0.346, 0.786, 0.042]], 18, 0.6);
    const N = 13, n = 8, top = (v) => 0.4 + 0.5 * smooth(0.56, 1, v) + 0.05 * smooth(0.25, 0, v), at = (u, v, t) => { const e = Math.pow(Math.abs(v * 2 - 1), 5), R = top(v), lift = Math.pow(e, 1.3), y0 = lerp(0.13, R, lift * 0.96), a = Math.abs(u), w = 0.58 * (1 - 0.3 * e) - t * 0.9, lean = 0.13 * smooth(0.6, 1, v) * Math.pow(a, 4); return [Math.sign(u) * w * Math.pow(Math.sin(a * Math.PI / 2), 0.75) - Math.sign(u) * lean, lerp(y0, R, Math.pow(a, 3.2)) + t * (1 - a * a), lerp(1.05, -1.07, v) + t * 1.4 * (0.5 - v) * -2 * e]; };
    const grid = (t) => times(N + 1, (j) => times(n + 1, (i) => at(i / n * 2 - 1, j / N, t))), O = grid(0), I = grid(0.034); b.paint(S.c, { gloss: S.sheen }).grid(O, { flip: true, color: () => S.main }).paint(mix(S.main, S.dark, 0.3), { gloss: 0.2 }).grid(I, {}); const rim = (A, B, f) => b.paint(S.pale, { gloss: S.sheen }).grid([A, B], { flip: f }); for (const [i, f] of [[0, true], [n, false]]) rim(O.map((q) => q[i]), I.map((q) => q[i]), f); rim(O[0], I[0], false); rim(O[N], I[N], true);
    { const P = []; for (let j = N - 4; j <= N; j++) P.push(at(-0.93, j / N, 0.05)); for (let i = 1; i < 6; i++) { const q = at(-0.93 + 1.86 * i / 6, 1, 0.05); P.push([q[0], q[1] - 0.02, q[2] + 0.02]); } for (let j = N; j >= N - 4; j--) P.push(at(0.93, j / N, 0.05)); b.paint(mix(S.line, [1, 0.75, 0.5], 0.5), { glow: 0.9 }).tube(P, 0.006, { sides: 3 }); }
    const W = wool(S), C = cloth(S), B = woven(S); b.at(0, 0, -0.04); pad(b, 0.2, 0.46, 0.86, 0.23, W, 18, 0.5); b.pop();
    // the blanket lies in soft folds, a woven border at its edge
    const X = [-1, -0.93, -0.7, -0.35, 0, 0.35, 0.7, 0.93, 1], Z = [-0.28, -0.22, -0.2, 0.0, 0.25, 0.5, 0.7, 0.84, 0.93]; b.paint(C, soft).grid(Z.map((z, j) => X.map((x) => { const e = Math.abs(x) > 0.9; const foot = smooth(0.5, 0.9, z); return [x * (0.5 - 0.12 * foot), (e ? lerp(Math.abs(x) > 0.95 ? 0.31 : 0.42, 0.44, foot) : 0.462 + 0.014 * Math.sin(x * 5 + z * 7) + 0.01 * Math.cos(z * 11 - x * 3)) - 0.05 * smooth(0.76, 0.94, z) + (j < 1 ? -0.02 : j < 3 ? 0.012 : 0), z + 0.05 * Math.sin(x * 2.2)]; })), { flip: true, color: (u, v) => (v < 0.13 || u < 0.13 || u > 0.87 ? B : v < 0.26 ? mix(C, W, 0.6) : C) });
    roll(b, S, 0, 0.5, -0.66, 0.62, 0.088, mix(W, C, 0.15));
  },
  // a mat with the border of the cloak, and lines that run through it like a wind over sand
  rug(b, S) {
    const A = woven(S), B = mix(S.main, INK.bone, 0.3), C = mix(cloth(S), S.main, 0.35), D = mix(C, A, 0.45), n = 36, e = 0.5, W = 1.27, H = 0.86, flat = (k, q, c) => { b.paint(c, soft); pebble(b, [[W * k, H * k, 0.016], [W * q, H * q, 0.016]], n, e); }; b.paint(A, soft); pebble(b, [[W * 1.004, H * 1.004, 0.002], [W, H, 0.016]], n, e); flat(1, 0.9, A); flat(0.9, 0.882, B); flat(0.882, 0, C);
    for (let k = 0; k < 7; k++) { const w = k % 3 === 1 ? 0.045 : 0.011, z = (x) => -0.68 + k * 0.215 + 0.1 * Math.sin(x * 2.1 + k * 0.32) + 0.03 * Math.sin(x * 5.3 + k), in_ = (x) => Math.pow(Math.abs(x) / (W * 0.86), 2 / e) + Math.pow((Math.abs(z(x)) + w) / (H * 0.86), 2 / e) < 1; b.paint(k % 3 === 1 ? D : B, soft); for (let i = 0; i < 20; i++) { const x = lerp(-W, W, i / 20), q = lerp(-W, W, (i + 1) / 20); if (!in_(x) || !in_(q)) continue; b.quad([x, 0.018, z(x) + w], [q, 0.018, z(q) + w], [q, 0.018, z(q) - w], [x, 0.018, z(x) - w]); } }
  },
  // one band bent into a tall hoop, thin boards across it, and on them what one has brought back
  shelf(b, S, r) {
    const w = 0.57, h = 1.88, c = 0.27, P = []; for (const [x, y, a] of [[w - c, c + 0.02, 0], [w - c, h - c, 1], [c - w, h - c, 2], [c - w, c + 0.02, 3]]) for (let i = 0; i < 5; i++) { const q = (a - 1 + i / 4) * Math.PI / 2; P.push([x, y, Math.cos(q), Math.sin(q)]); }
    const ring = (k, z) => P.map(([x, y, s, t]) => [x + s * (c - k), y + t * (c - k), z]), d = 0.145, t = 0.032; b.paint(S.c, { gloss: S.sheen }).grid([ring(0, d), ring(0, -d)], { wrap: true, flip: true, color: () => S.main }).grid([ring(t, -d), ring(t, d)], { wrap: true, flip: true }).grid([ring(t, d), ring(0, d)], { wrap: true, flip: true, color: () => S.pale }).grid([ring(0, -d), ring(t, -d)], { wrap: true, flip: true, color: () => S.pale }); b.paint(S.edge, dark); pebble(b, [[0.32, 0.17, 0], [0.3, 0.16, 0.025]], 14, 0.6);
    for (let i = 0; i < 4; i++) {
      const y = [0.055, 0.52, 0.94, 1.36][i], half = i ? w - t : 0.32; if (i) { box(b, 0, y - 0.012, 0, half * 2, 0.024, 0.25, S.edge, dark, 0.008); box(b, 0, y - 0.027, 0.1, half * 1.7, 0.007, 0.012, S.line, { glow: 0.9 }); } let x = -half + 0.06 + r.range(0, 0.22), last = -1, left = i % 2 ? 1 : 2; while (left-- > 0 && x < half - 0.16) {
        let f = r.int(0, KEPT.length - 1); if (f === last) f = (f + 1) % KEPT.length; last = f; const [w1, make] = KEPT[f], wide = w1 * 1.25, col = mix([S.pale, S.glow, INK.gold, INK.core, INK.warm][r.int(0, 4)], S.edge, 0.15); if (x + wide > half - 0.03) break; b.at(x + wide / 2, y, r.range(-0.02, 0.03)).rotateY(r.range(-0.3, 0.3)).scale(1.25); make(b, S, r, col); b.pop(); x += wide + r.range(0.12, 0.42);
      }
    }
  },
  // a seed pod cut open aslant, on three pins. What grows in it is one of three: hoods, pads on stalks, coils
  plant(b, S, r) {
    const cut = (a, q, y) => [q, y + 0.1 * Math.cos(a) * smooth(0.12, 0.4, y)]; b.around(3, () => b.paint(S.edge, dark).tube([[0, 0, 0.15], [0, 0.05, 0.11], [0, 0.12, 0.13]], [0.012, 0.016, 0.012], { sides: 3 }), 0.5); b.paint(S.c, { gloss: S.sheen }).lathe([[0, 0.035], [0.09, 0.05], [0.155, 0.11], [0.192, 0.22], [0.178, 0.33], [0.142, 0.42]], { sides: 15, warp: cut, color: () => S.main }); b.paint(S.pale, { gloss: S.sheen }).lathe([[0.142, 0.42], [0.128, 0.42], [0.138, 0.37]], { sides: 15, warp: cut }); b.paint(S.edge, soft).lathe([[0.138, 0.37], [0.165, 0.3], [0, 0.31]], { sides: 15, warp: (a, q, y) => (y > 0.35 ? cut(a, q, y) : [q, y]) });
    b.around(3, () => b.paint(S.edge, dark).tube([[0, 0.06, 0.12], [0, 0.12, 0.162], [0, 0.22, 0.194], [0, 0.33, 0.181]], 0.006, { sides: 3, cap: false }), 1.55); for (let i = 1; i < 4; i++) ball(b, Math.sin(i * 2.4) * 0.035 * i, 0.314, Math.cos(i * 2.4) * 0.035 * i, 0.007, S.line, { glow: 1 }, { detail: 0 });
    const f = r.int(0, 2), leaf = mix([[0.06, 0.2, 0.18], [0.17, 0.085, 0.2], [0.22, 0.13, 0.06]][r.int(0, 2)], S.glow, r.range(0.08, 0.25)), tip = mix(leaf, S.glow, 0.55), n = [7, 7, 6][f]; for (let i = 0; i < n; i++) {
      const a = i * 2.4 + r.range(-0.2, 0.2), k = i / n, s = Math.sin(a), c = Math.cos(a), col = mix(leaf, S.pale, r.next() * 0.18), l = lerp(0.78, 0.4, k) * r.range(0.85, 1.1), o = lerp(0.1, 0.3, k), N = f ? 5 : 7, P = times(N + 1, (j) => { const t = j / N, q = 0.025 + o * (f ? t * (0.6 + 0.7 * t) : 1.15 * Math.sin(t * 2.5)); return [s * q, 0.3 + l * (t - (f ? 0.3 * k * t * t * t : 0.12 * t * t)), c * q]; });
      if (f === 0) b.paint(col, { sway: 0.05, gloss: 0.4 }).blade(P, [0.012, 0.03, 0.05, 0.062, 0.062, 0.048, 0.024, 0.002], [c, 0, -s], { fold: 0.7, color: (u, v) => mix(col, tip, v * v), mat: (u, v) => ({ sway: 0.05, gloss: 0.4, glow: v > 0.9 ? 0.4 : 0 }) });
      else { b.paint(mix(col, [0.08, 0.06, 0.07], 0.4), { sway: 0.05 }).tube(P, [0.011, 0.01, 0.009, 0.008, 0.007, 0.006], { sides: 3 }); const e = P[N]; if (f === 1) { b.at(...e).rotateY(a).rotateX(0.5 + 0.5 * k); const R = lerp(0.1, 0.15, k); b.paint(col, { sway: 0.05, gloss: 0.5 }).lathe([[R, 0.02], [R * 0.6, -0.004], [0, 0.0]], { sides: 9, color: (u, v) => mix(tip, col, Math.min(1, v * 2)) }).paint(mix(col, [0.1, 0.05, 0.09], 0.5), { sway: 0.05 }).lathe([[0, -0.014], [R * 0.6, -0.016], [R, 0.02]], { sides: 9 }).pop(); } else b.paint(col, { sway: 0.05, gloss: 0.3 }).tube(times(11, (j) => { const t = j / 10, q = 0.075 * (1 - t * 0.85), g = t * 8.5; return [e[0] + s * (0.075 - Math.cos(g) * q), e[1] + Math.sin(g) * q, e[2] + c * (0.075 - Math.cos(g) * q)]; }), times(11, (j) => 0.015 * (1 - j / 13)), { sides: 3, mat: (u, v) => ({ sway: 0.05, glow: v > 0.8 ? 0.7 : 0 }) }); }
    }
  },
  // a shallow bowl of heat. Three horns grow from its rim, and between them hangs what burns: a splinter, never quite still in its light
  hearth(b, S, r) {
    b.paint(S.edge, dark).lathe([[0.36, 0], [0.35, 0.025], [0.24, 0.05], [0.24, 0.12]], { sides: 18 }); b.paint([1, 0.5, 0.18], { glow: 1.1 }).lathe([[0.248, 0.062], [0.248, 0.08]], { sides: 18 }); b.paint(S.c, { gloss: S.sheen }).lathe([[0.2, 0.1], [0.46, 0.15], [0.6, 0.25], [0.635, 0.33], [0.62, 0.37]], { sides: 24, color: () => S.main }); b.paint(S.pale, { gloss: S.sheen }).lathe([[0.62, 0.37], [0.585, 0.375], [0.565, 0.355]], { sides: 24 });
    b.paint([0.05, 0.03, 0.025], soft).lathe([[0.565, 0.355], [0.46, 0.27], [0.27, 0.215], [0.12, 0.2], [0, 0.2]], { sides: 18, color: (u, v) => mix([0.035, 0.028, 0.03], [1, 0.34, 0.08], v * v), mat: (u, v) => ({ gloss: 0, glow: 1.3 * v * v * v }) });
    b.around(3, () => { const P = [[0, 0.29, 0.6], [0, 0.45, 0.665], [0, 0.63, 0.61], [0, 0.78, 0.45], [0, 0.865, 0.27], [0, 0.88, 0.15]]; b.paint(S.c, { gloss: S.gloss }).tube(P, [0.052, 0.046, 0.038, 0.029, 0.02, 0.006], { sides: 5, color: (u, v) => mix(S.c, S.pale, v) }); b.at(0, 0.33, 0.62).paint(S.edge, dark).lathe([[0, -0.055], [0.058, -0.03], [0.062, 0.025], [0, 0.055]], { sides: 7 }).pop(); }, 0.52);
    // the splinter and the smaller ones round it
    const hot = (v) => mix([1, 0.4, 0.09], [1, 0.8, 0.42], v), shard = (x, y, z, w, h, a, q) => b.at(x, y, z).rotateY(a).rotateZ(q).paint(hot(0.3), { glow: 2 }).lathe([[0, -h * 0.42], [w * 0.8, -h * 0.12], [w, h * 0.08], [w * 0.5, h * 0.38], [0, h * 0.6]], { sides: 5, color: (u, v) => hot(v * 0.8 + 0.2 * Math.abs(Math.sin(u * 9))) }).pop(); shard(0, 0.52, 0, 0.085, 0.32, r.next() * 3, 0.06); for (let i = 0; i < 6; i++) { const a = i * 1.047 + r.range(-0.2, 0.2), d = r.range(0.15, 0.25); shard(Math.sin(a) * d, 0.3 + r.range(0, 0.12), Math.cos(a) * d, 0.026, r.range(0.09, 0.15), a, r.range(-0.4, 0.4)); }
  },
  // three stems that lean on one another and hold a dish
  stand(b, S, r, p) {
    b.paint(S.edge, dark).lathe([[0.2, 0], [0.195, 0.018], [0.12, 0.03], [0, 0.03]], { sides: 16 }); b.around(3, () => b.paint(S.c, { gloss: S.sheen }).tube([[0, 0.02, 0.15], [0.03, 0.25, 0.08], [0.045, 0.45, 0.02], [0.02, 0.65, -0.04], [-0.03, 0.88, -0.13]], [0.021, 0.019, 0.018, 0.018, 0.022], { sides: 6, color: (u, v) => mix(S.c, S.pale, v) }), 0.4); b.paint(S.edge, dark).lathe([[0.052, 0.42], [0.06, 0.45], [0.052, 0.48]], { sides: 10 });
    b.paint(S.edge, dark).lathe([[0, 0.85], [0.12, 0.865], [0.18, 0.89]], { sides: 18 }); b.paint(S.pale, { gloss: S.sheen }).lathe([[0.18, 0.89], [0.2, 0.905], [0.2, 0.92], [0.185, 0.93]], { sides: 18 }).paint(S.c, { gloss: S.sheen }).lathe([[0.185, 0.93], [0, 0.93]], { sides: 18, color: () => S.main }); b.paint(S.line, { glow: 1.2 }).lathe([[0.15, 0.932], [0.14, 0.938], [0.13, 0.932]], { sides: 18 });
    const k = KEEPSAKES.find((x) => x.id === p.s); if (!k) return; b.at(0, 0.94, 0).rotateY(0.6).scale(1.25).paint([0.55, 0.36, 0.15], { gloss: 0.8, glow: 0.1 }); if (Array.isArray(k.form)) b.lathe(k.form, { sides: 14 }); else for (const [x, y, z, w, h, d] of k.form.b) b.at(x, y, z).box(w, h, d, { center: true, bevel: Math.min(w, h, d) * 0.2 }).pop(); b.pop();
  },
};
