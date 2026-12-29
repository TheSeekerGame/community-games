// Small painted things: what you carry (until the game hands over its own rendered icons),
// the five vessels, worlds as discs. All of it grown from kind, colours and seed.
//   itemIcon(item) -> 24x24 canvas     vesselIcon(id) -> 24x24     worldDisc(world, size) -> canvas
//   drawAsk(pix, lamp, x, y, color) what a door's lamp asks for
import { TINT, STILL } from '../essence/tones.js';
import { ranked } from '../essence/essence.js';
import { Rng, hash3, unit } from '../core/hash.js';
import { hex, mix, shift, scale, toLab } from '../core/color.js';
import { markRows } from './glyph.js';
import { upOf } from '../craft/refine.js';
import { shape, hasShape } from './strokes.js';
import { Pix, ramp, pick, bayer, sift, srgb, finer, FINE, size as sized } from './pix.js';

const TAU = Math.PI * 2, S = 24;
// the petals of a flower: the colour of its name, a little fuller, or a pale one is only white so small
export const petals = (C) => [0.55, 0.75].map((k) => shift(mix(C.b, C.glow, k), { c: 1.2, l: -0.02 }));
export function coloursOf(it) {                                        // linear a, b, glow, bark for a thing, from what the game knows of it
  const r = ranked(it.chord || [1, 0, 0, 0, 0, 0, 0, 0]), t0 = TINT[r[0] ?? STILL], t1 = TINT[r[1] ?? r[0] ?? STILL], c = it.colors || {};
  const near = (x, t) => x || t;          // its own colours, those of its name; without any, those of its nature
  return { a: near(c.a || c.body, t0), b: near(c.b || c.belly, t1), glow: near(c.glow, t0), bark: c.bark || hex('#4A4A44'), tint: it.tint || null };
}
export const lighter = (c) => { const l = toLab(c)[0]; return l < 0.5 ? shift(c, { l: 0.5 - l }) : c; };          // dark bark still has to be seen on the dark
const KIND = {
  flower(P, r, C) {
    const A = ramp(petals(C)[1]), B = ramp(C.b), G = ramp(C.glow), st = ramp(mix(C.bark, hex('#55694A'), 0.6)), cx = 12 + r.int(-1, 1), cy = 8, bend = r.range(-2, 2), form = r.int(0, 3), n = r.int(5, 8), sp = r.next() * TAU;
    for (let y = cy; y < 23; y++) { const k = (y - cy) / 15, x = cx + Math.sin(k * 2.4) * bend; P.set(x, y, pick(st, 0.55 - k * 0.2, x, y)); if (y > 17) P.set(x + 1, y, st[1]); }
    for (const [y, s] of [[17, 1], [14, -1]].slice(0, r.int(1, 2))) for (let i = 1; i < 5; i++) { const x = cx + bend * 0.8 + s * i; P.set(x, y - (i > 2 ? 2 : 1), st[3]); P.set(x, y - (i > 2 ? 1 : 0), st[2]); }
    const R = form === 1 ? 6 : 6.8;
    for (let y = 0; y < 17; y++) for (let x = 0; x < 24; x++) {
      const u = x + 0.5 - cx - 0.5, v = (y + 0.5 - cy) * (form === 3 ? 1.35 : 1.08), d = Math.hypot(u, v), a = Math.atan2(v, u) + sp, w = Math.cos(a * n / (form === 1 ? 2 : 1)) * 0.5 + 0.5; let q = -1;
      if (form === 3) { if (v < 3.2 && d < R * (0.7 + 0.3 * w)) q = 0.9 - d / R * 0.5 + (v < 0 ? 0.15 : -0.2); }          // a bell or cup, opening up
      else { const e = R * (form === 0 ? 0.42 + 0.58 * Math.pow(w, 0.6) : form === 1 ? 0.62 + 0.38 * w : 0.2 + 0.8 * Math.pow(w, 2.2)); if (d < e) q = 0.35 + d / R * 0.5 + (u + v < 0 ? 0.14 : -0.1) + (w > 0.9 ? 0.1 : 0); }
      if (q >= 0) P.set(x, y, pick(d > R * 0.62 ? A : d > 2.6 ? A : B, q, x, y));
    }
    P.oval(cx + 0.5, cy, 1.9, 1.7, (u, v, x, y) => pick(form === 3 ? B : G, 0.75 - v * 0.4, x, y)); if (form !== 1) P.set(cx, cy - 1, G[4]);
  },
  fungus(P, r, C) {
    const A = ramp(C.a), G = ramp(C.glow), st = ramp(mix(C.b, hex('#B8B4A8'), 0.6)), one = (cx, top, w, h, base) => {
      for (let y = top + h - 1; y < base; y++) for (let x = -1; x <= 1; x++) P.set(cx + x + Math.round(Math.sin(y * 0.4) * 0.5), y, pick(st, 0.75 - (x + 1) * 0.28 - (y - top) * 0.012, x, y));
      for (let y = 0; y < h; y++) for (let x = Math.floor(-w); x <= w; x++) { const v = 1 - (y + 0.5) / h, e = w * Math.sqrt(1 - v * v * 0.98); if (Math.abs(x) <= e) P.set(cx + x, top + y, pick(A, 0.78 - (x / w) * 0.34 - y / h * 0.3, x + cx, y)); }
      for (let x = Math.ceil(-w * 0.8); x <= w * 0.8; x++) P.set(cx + x, top + h, (x & 1) ? st[0] : G[1]);
      for (let i = 0; i < w * 0.7; i++) P.set(cx + r.range(-w * 0.7, w * 0.6), top + r.range(1, h - 1), G[4]);
    };
    if (r.chance(0.65)) one(r.pick([6, 18]), 12, 3.6, 4, 22); one(12, r.int(3, 6), r.range(6, 8.2), r.int(6, 8), 23);
  },
  crystal(P, r, C) {
    const A = ramp(mix(C.b, C.glow, 0.6), { lo: 0.62, hi: 0.8 }), G = ramp(C.glow), n = r.int(3, 5), list = Array.from({ length: n }, (_, i) => ({ x: 12 + (i - (n - 1) / 2) * r.range(3, 4.2), h: r.range(8, 13) + (Math.abs(i - (n - 1) / 2) < 0.8 ? 7 : 0), w: r.range(2, 3.4), t: (i - (n - 1) / 2) * r.range(0.1, 0.24) })).sort((a, b) => a.h - b.h);
    for (const q of list) for (let y = 0; y < q.h; y++) { const k = y / q.h, w = q.w * (k > 0.72 ? (1 - k) / 0.28 : 0.72 + k * 0.38); for (let x = Math.floor(-w); x <= w; x++) { const X = Math.round(q.x + q.t * y + x), Y = 22 - y, f = x < -w * 0.15 ? 0.82 : x < w * 0.35 ? 0.55 : 0.24; P.set(X, Y, pick(A, f + k * 0.2 + (Math.abs(x + w * 0.15) < 0.5 ? 0.25 : 0), X, Y)); } }
    for (let x = 5; x < 20; x++) if (r.chance(0.6)) P.set(x, 22, G[0]);
  },
  shrub(P, r, C) {
    const A = ramp(C.a), G = ramp(C.glow), bk = ramp(C.bark); for (let i = 0; i < 3; i++) P.line(12, 22, 12 + (i - 1) * 6, 13, bk[1]);
    const n = r.int(6, 9); for (let i = 0; i < n; i++) { const a = i / n * TAU + r.next(), d = r.range(2, 5.4), cx = 12 + Math.cos(a) * d * 1.25, cy = 11 + Math.sin(a) * d * 0.85, q = r.range(2.8, 4.2); P.oval(cx, cy, q, q * 0.9, (u, v, x, y) => pick(A, 0.55 - u * 0.2 - v * 0.34 - (cy - 8) * 0.03, x, y)); }
    for (let i = 0; i < 5; i++) { const x = r.int(6, 18), y = r.int(6, 15); if (P.has(x, y)) { P.set(x, y, G[4]); P.set(x + 1, y, G[2]); } }
  },
  kelp(P, r, C) { const A = ramp(C.a), G = ramp(C.glow); for (const k of [0, 2, 1]) { const x0 = 6 + k * 6, h = k === 1 ? 21 : r.int(12, 17), ph = r.next() * 6, am = r.range(0.8, 1.5); for (let y = 0; y < h; y++) { const q = y / h, x = x0 + Math.sin(y * 0.36 + ph) * am * (0.4 + q), w = q > 0.82 ? (1 - q) / 0.18 * 1.3 : 0.9 + Math.sin(q * Math.PI) * 0.7; for (let i = Math.ceil(-w); i <= w; i++) P.set(x + i, 22 - y, pick(A, (k === 1 ? 0.7 : 0.38) - i * 0.16, x + i, y)); if (y % 5 === 3 && k === 1) P.set(x + (y % 2 ? 2 : -2), 22 - y, G[4]); } } },
  water(P, r, C) {
    const g = [170, 190, 200], A = ramp(mix(C.a, hex('#3E6E78'), 0.35)), top = 11 + r.int(-1, 1);
    for (let y = 4; y < 22; y++) { const w = y < 9 ? 2 : 2 + Math.min(5, (y - 8) * 1.25) - Math.max(0, y - 19) * 1.1; for (let x = Math.ceil(-w); x <= w; x++) { const X = 12 + x; if (Math.abs(x) > w - 1) P.set(X, y, g, x < 0 ? 0.85 : 0.5); else if (y >= top) P.set(X, y, pick(A, y === top ? 1 : 0.62 - x * 0.07 - (y - top) * 0.035, X, y), 0.95); else P.set(X, y, g, 0.12); } }
    for (let x = -3; x <= 3; x++) P.set(12 + x, 4, g, 0.9); P.set(9, 13, [250, 252, 253]); P.set(9, 14, [250, 252, 253], 0.7); for (let x = -1; x <= 1; x++) { P.set(12 + x, 2, [122, 104, 84]); P.set(12 + x, 3, [92, 78, 66]); }
  },
  fish(P, r, C) {
    const A = ramp(C.a), B = ramp(C.b), L = r.range(6.6, 8.6), H = r.range(2.8, 5), cx = 11, cy = 12, tail = r.range(3, 5.5);
    for (let x = 0; x < 6; x++) for (let y = -tail; y <= tail; y++) if (Math.abs(y) <= 1 + x * tail / 5 && Math.abs(y) >= (x - 3) * 1.1) P.set(cx + L - 1 + x, cy + y, pick(B, 0.62 - x * 0.06, x, y));
    for (let i = 0; i < 6; i++) { P.set(cx - 2 + i, cy - H - 1 + Math.abs(i - 2) * 0.6, B[2]); P.set(cx - 2 + i, cy - H, B[1]); }
    P.oval(cx, cy, L, H, (u, v, x, y) => pick(v > 0.35 ? B : A, 0.66 - v * 0.42 + (r.next() < 0.08 ? 0.3 : 0), x, y));
    for (let i = 0; i < 3; i++) P.set(cx - 1 + i * 2, cy + (i & 1), A[4]); P.set(cx - L + 2, cy - 1, [8, 10, 14]); P.set(cx - L + 2, cy - 2, [240, 242, 232]);
  },
  note(P, r, C) { const G = ramp(C.a), H = ramp(C.b); for (let k = 0; k < 4; k++) { const R = 3 + k * 2.5, w = 0.9 + r.next() * 0.9, o = r.next() * TAU; P.circle(12, 12, R, pick(k & 1 ? H : G, 0.85 - k * 0.13, k, 1), 0.95 - k * 0.16, (t) => Math.cos((t - o) * (k + 2)) > -w + 0.6); } P.oval(12, 12, 2, 2, () => G[4]); },
  answer(P, r, C) { KIND.flower(P, r, { ...C, a: mix(C.glow, [1, 1, 1], 0.25) }); P.circle(12.5, 8.5, 8, srgb(C.glow), 0.8, (t) => (Math.floor(t * 8) % 3) !== 0); },
  graft(P, r, C) { const A = ramp(C.a), G = ramp(C.glow); P.oval(12, 22, 9, 4, (u, v, x, y) => (y > 22 ? null : pick(ramp(hex('#4A3D36')), 0.6 - v * 0.2 - u * 0.2, x, y))); for (let y = 9; y < 20; y++) P.set(12 + Math.sin(y * 0.5), y, A[1]); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 3 - Math.abs(i - 3) * 0.6; j++) P.set(12 + s * (1 + i), 13 - i * 0.8 + j, pick(A, 0.8 - j * 0.25, i, j)); P.oval(12, 7, 2.6, 3.2, (u, v, x, y) => pick(G, 0.8 - v * 0.3, x, y)); },
  // matter for making, in its own colour: cut logs, the glowing heart of a giant, ore with its vein, a bundle of threads
  wood(P, r, C, lit = null) { const c = lighter(C.tint || C.bark), B = ramp(c), E = ramp(mix(c, [0.75, 0.6, 0.4], 0.45)), log = (x0, y0, l, w) => { for (let i = 0; i < l; i++) for (let j = -w; j <= w; j++) P.set(x0 + i, y0 - i * 0.42 + j, pick(B, 0.62 - j / w * 0.34 + ((i * 3 + Math.round(j) * 5) % 7 === 0 ? -0.3 : 0), i, Math.round(j) + 9)); P.oval(x0 + 0.5, y0 + 0.5, w * 0.72, w + 0.4, (u, v) => { const d = u * u + v * v; return lit && d < 0.5 ? lit[d < 0.2 ? 4 : 3] : E[d > 0.7 ? 1 : d > 0.36 && d < 0.55 ? 2 : 3]; }); }; if (lit) { log(6, 16, 14, 5.4); return; } log(7, 11, 13, 3); log(4, 18, 15, 3.6); },
  // what others left, by its colour: a plate, a coil, a cell, a lens, all bent and holed
  scrap(P, r, C) { const A = ramp(lighter(C.tint)), M = ramp(hex('#4A525C')); for (let i = 0; i < 3; i++) { const x = 3 + i * 5, y = 11 + r.int(-1, 3), w = r.int(6, 9), h = r.int(4, 6); for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if ((a + b) % 7 !== 6 || b < 2) P.set(x + a + b * 0.35, y + b + a * 0.2, pick(M, 0.7 - b * 0.09 - a * 0.03, a, b)); } for (let y = 3; y < 13; y++) for (let x = 7; x < 17; x++) { const d = Math.hypot(x - 11.5, y - 7.5); if (d < 5 && d > 1.4) P.set(x, y, pick(A, 0.85 - d * 0.1 - (y - 7) * 0.04, x, y)); } },
  pearl(P, r, C) { const A = ramp(lighter(C.tint || C.a), { hi: 0.8 }); P.oval(12, 13, 7.6, 7.6, (u, v, x, y) => pick(A, 0.62 - u * 0.3 - v * 0.38, x, y)); for (const [x, y] of [[8, 9], [9, 8], [9, 9], [10, 8], [8, 10]]) P.set(x, y, [250, 250, 246]); },
  heart(P, r, C) { KIND.wood(P, r, C, ramp(C.glow, { hi: 0.8 })); },
  metal(P, r, C) { const A = ramp(hex('#4A525C')), G = ramp(lighter(C.tint || C.glow), { hi: 0.8 }); P.oval(12, 14, 9, 7.4, (u, v, x, y) => (Math.abs(u) + Math.abs(v) > 1.24 ? null : pick(A, 0.62 - u * 0.3 - v * 0.35, x, y))); let y = 15 + r.int(-1, 1); for (let i = 0; i < 17; i++) { const x = 4 + i; if (P.has(x, y)) { P.set(x, y, G[4]); if (P.has(x, y + 1)) P.set(x, y + 1, G[2]); if (i % 4 === 1 && P.has(x, y - 1)) P.set(x, y - 1, G[3]); } y += i % 5 === 2 ? -2 : r.int(-1, 1) * (i % 2); } for (const [a, b] of [[9, 10], [15, 18], [16, 10]]) { P.set(a, b, G[4]); P.set(a + 1, b, G[3]); P.set(a, b + 1, G[2]); } },
  fibre(P, r, C) { const A = ramp(lighter(C.tint || C.a)); for (let i = 0; i < 11; i++) { const s = (i - 5) / 5, c = A[1 + (i * 7 + r.int(0, 1)) % 4]; for (let y = 3; y < 22; y++) { const w = 1.6 + Math.pow(Math.abs(y - 12) / 9, 1.5) * 6.4; P.set(12 + s * w + Math.sin(y * 0.5 + i) * 0.4, y, c); } } for (let y = 11; y < 14; y++) for (let x = 10; x < 15; x++) P.set(x, y, A[y === 11 ? 4 : y === 13 ? 0 : 2]); },
  stone(P, r, C) { if (C.tint) { const A = ramp(lighter(C.tint)), n = r.int(5, 7), o = r.next() * 6; for (const [cx, cy, q] of [[13, 13, 7.6], [5.5, 18.5, 3.6]]) for (let y = 3; y < 23; y++) for (let x = 0; x < 24; x++) { const u = x + 0.5 - cx, v = (y + 0.5 - cy) * 1.12, a = Math.atan2(v, u) + o, m = (Math.floor(a / TAU * n + 9) - 8.5) / n * TAU, d = Math.hypot(u, v) * Math.cos(a - m); if (d <= q) P.set(x, y, pick(A, d < q * 0.45 ? 0.72 : 0.5 - Math.cos(m - o) * 0.2 - Math.sin(m - o) * 0.32, x, y)); } return; } const A = ramp(mix(C.a, hex('#5E6970'), 0.6)); for (const [x, y, w, h] of [[8, 17, 5, 5], [15, 14, 6, 8.5]]) P.oval(x, y + 2, w, h, (u, v, X, Y) => (Y > 21 ? null : pick(A, 0.55 - u * 0.25 - v * 0.3, X, Y))); },
  tree(P, r, C, big = false) { const A = ramp(C.a), B = ramp(C.bark), n = big ? 7 : 5, w = big ? 2 : 1; for (let y = 7; y < 23; y++) for (let i = 0; i <= w + (y > 20 ? 1 : 0); i++) P.set(11 + i + Math.sin(y * 0.3 + r.a) * 0.7, y, pick(B, 0.7 - i * 0.25, i, y)); for (let i = 0; i < n; i++) { const x = 12 + r.range(-6, 6), y = 7 + r.range(-3, 4); P.oval(x, y, r.range(3, 5), r.range(2, 3.4), (u, v, X, Y) => pick(A, 0.56 - u * 0.2 - v * 0.36, X, Y)); } },
  giant(P, r, C) { KIND.tree(P, r, C, true); },
  reed(P, r, C) { const A = ramp(C.a), B = ramp(C.b); for (let i = 0; i < 7; i++) { const x = 5 + i * 2.2, h = r.int(10, 18), l = r.range(-2, 2); P.line(x, 22, x + l, 22 - h, A[1 + (i % 3)]); for (let k = 0; k < 4; k++) P.set(x + l, 22 - h - k + 1, B[2 + (k > 1)]); } },
  tuft(P, r, C) { const A = ramp(C.a); for (let i = 0; i < 13; i++) { const x = 6 + i, l = (x - 12) * r.range(0.3, 0.8); P.line(12 + (x - 12) * 0.4, 22, x + l * 0.4, 22 - r.int(6, 13), A[1 + (i % 4)]); } },
  // beings: a body on its legs, one that flies, one that hangs in the air
  grazer(P, r, C, k = 1) { const A = ramp(C.a), B = ramp(C.b), L = 6.2 * k, H = 3.6 * k, by = 13 - k, legs = r.pick([2, 3, 3]), hx = 12 - L - 0.5, hy = by - r.range(2, 6); for (let i = 0; i < legs; i++) for (const s of [0, 1]) { const x = 12 - L * 0.7 + i * (L * 1.4 / (legs - 1)) + s * 1.4; for (let y = by + 1; y < 22; y++) P.set(x + Math.sin(y * 0.6 + i) * 0.5, y, s ? A[0] : A[1]); } P.oval(12, by, L, H, (u, v, x, y) => pick(v > 0.4 ? B : A, 0.6 - v * 0.4 - u * 0.12, x, y)); for (let i = 0; i <= 6; i++) P.oval(12 - L * 0.8 + (hx - 12 + L * 0.8) * i / 6, by - 1 + (hy - by + 1) * i / 6, 1.3, 1.3, (u, v, x, y) => pick(A, 0.6 - v * 0.2, x, y)); P.oval(hx, hy, 2.5, 1.8, (u, v, x, y) => pick(A, 0.65 - v * 0.3, x, y)); P.set(hx - 0.5, hy - 0.5, ramp(C.glow)[4]); if (r.chance(0.6)) for (const s of [0, 2]) P.line(hx + s, hy - 1, hx + s + r.int(-1, 2), hy - 5, B[2]); },
  critter(P, r, C) { KIND.grazer(P, r, C, 0.62); }, stalker(P, r, C) { KIND.grazer(P, r, { ...C, a: mix(C.a, [0.01, 0.012, 0.016], 0.45) }, 0.95); }, colossus(P, r, C) { KIND.grazer(P, r, C, 1.25); },
  flyer(P, r, C) { const A = ramp(C.a), B = ramp(C.b), up = r.range(3, 7); for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const w = 4.5 - i * 0.38, y = 12 - Math.sin(i / 10 * Math.PI * 0.8) * up; for (let j = 0; j < w; j++) P.set(12 + s * (1 + i), y + j, pick(s < 0 ? A : B, 0.75 - j * 0.14 - (s > 0 ? 0.18 : 0), i, j)); } P.oval(12, 13, 1.8, 4.4, (u, v, x, y) => pick(A, 0.6 - u * 0.3, x, y)); P.set(12, 9, ramp(C.glow)[4]); },
  drifter(P, r, C) { const A = ramp(C.a), G = ramp(C.glow), w = r.range(5.5, 8); for (let i = 0; i < 5; i++) { const x = 12 - w * 0.7 + i * w * 0.35, h = r.int(6, 11); for (let y = 0; y < h; y++) P.set(x + Math.sin(y * 0.7 + i) * 1.1, 12 + y, pick(A, 0.5 - y * 0.035, i, y), 1 - y / h * 0.6); } P.oval(12, 9, w, 5.4, (u, v, x, y) => (v > 0.55 ? null : pick(A, 0.68 - v * 0.35 - u * 0.22, x, y))); for (let i = 0; i < 4; i++) P.set(12 + r.range(-w * 0.6, w * 0.6), 8 + r.range(-2, 3), G[4]); },
  leviathan(P, r, C) { KIND.fish(P, r, C); },
  brew(P, r, C) { const A = ramp(mix(C.a, hex('#1A1210'), 0.55)); cup(P, A); },
};
function cup(P, liquid) {
  const c = ramp(hex('#5E6970'), { lo: 0.75 }); for (let y = 0; y < 10; y++) { const w = 6.4 - y * y * 0.022; for (let x = Math.ceil(-w); x <= w; x++) P.set(10 + x, 11 + y, pick(c, 0.72 - (x + w) / (2 * w) * 0.6, x, y)); }
  for (let t = -1.4; t < 1.5; t += 0.12) { P.set(17 + Math.cos(t) * 3.4, 14.5 + Math.sin(t) * 3.2, c[2]); }
  P.oval(10.5, 11, 6.6, 2, (u, v, x, y) => pick(c, 0.9 - v * 0.2, x, y)); P.oval(10.5, 11.2, 5.4, 1.35, (u, v, x, y) => pick(liquid, 0.45 + v * 0.35, x, y)); for (let y = 0; y < 7; y++) { P.set(8 + Math.sin(y * 0.9) * 1.3, 8 - y, [214, 220, 222], 0.55 - y * 0.06); P.set(12 + Math.sin(y * 0.8 + 2) * 1.3, 7 - y, [214, 220, 222], 0.42 - y * 0.05); }
}
// the same cup, near: 57 wide, 51 high from y0. The liquid is inside the rim; wob: how much it rocks
export function bigCup(P, x0, y0, liquid, t = 0, wob = 0) {
  const z = P.s, c = ramp(hex('#5E6970'), { lo: 0.75 }), cx = x0 + 24, top = y0 + 17, put = (x, y, q, a = 1) => { if (z === 1) P.set(x, y, q, a); else for (let j = 0; j < z; j++) for (let i = 0; i < z; i++) P.set(x * z + i, y * z + j, q, a); }, dish = (x, y, rx, ry, f) => P.oval(x * z, y * z, rx * z, ry * z, f); for (let a = -1.45; a < 1.5; a += 0.03 / z) for (let r = 7.6; r < 10.6; r += 0.5 / z) P.set((cx + 19 + Math.cos(a) * r) * z, (top + 13 + Math.sin(a) * r * 1.05) * z, z > 1 ? pick(c, 0.32 + (r - 7.6) / 7, 0, 0) : c[r < 8.4 ? 1 : r > 9.8 ? 3 : 2]);
  for (let j = 0; j < 29 * z; j++) { const y = j / z, w = 21 * Math.sqrt(Math.max(0, 1 - Math.pow(y / 31, 3.4))) - y * 0.12; for (let i = Math.ceil(-w * z); i < w * z; i++) { const x = i / z; P.set(cx * z + i, top * z + j, pick(c, 0.8 - (x + w) / (2 * w) * 0.62 - y * 0.006, x, y)); } } for (let x = -11; x < 11; x++) for (let y = 29; y < 32; y++) put(cx + x, top + y, c[y > 30 ? 0 : 1]);
  dish(cx, top, 21.5, 6.6, (u, v, x, y) => pick(c, 0.95 - v * 0.22 - u * 0.12, x, y)); dish(cx, top + 0.6, 18.8, 5, (u, v, x, y) => (v + u * wob * 0.12 < -0.62 ? c[1] : pick(liquid, 0.5 + v * 0.34 + 0.12 * Math.sin(u * 7 + t * 1.3 + v * 3), x, y)));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 15 * z; j++) { const y = j / z, q = y / 15, x = cx - 9 + i * 9 + Math.sin(q * 5 + t * 1.5 + i * 2) * 2.2, a = (1 - q) * 0.5 * (0.6 + 0.4 * Math.sin(t * 0.9 + i)); if (z > 1) for (let k = 0; k < z; k++) P.set(x * z + k, (top - 5 - y) * z, [214, 220, 222], a * 0.8); else if (FINE.on || a > bayer(i * 3, y + Math.floor(t * 6)) * 0.4) P.set(x, top - 5 - y, [214, 220, 222], a); }
}
// what was done to it, drawn over it, more of it each time: hard is plates, light is holes, springy a coil, electric glowing veins, clear lets the light through
const DONE = { hard: [200, 212, 232], light: [245, 238, 216], springy: [140, 220, 170], live: [255, 236, 170], clear: [150, 226, 240] }, WAVE = [0, 1, 2, 1, 0, -1, -2, -1], ORDER = ['clear', 'light', 'hard', 'springy', 'live'];
function upgraded(P, up) {
  const D = P.d, was = D.slice(), W = (x, y) => (x < 0 || y < 0 || x > 23 || y > 23 ? 0 : was[(y * S + x) * 4 + 3]), top = ORDER.reduce((a, k) => ((up[k] || 0) >= (up[a] || 0) ? k : a)); let x0 = S, x1 = 0, y0 = S, y1 = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (W(x, y) > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = y1 - y0, set = (o, r, g, b, a = 255) => { D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = a; }, ink = (o, k) => set(o, ...DONE[k]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (W(x, y) < 60) continue; const o = (y * S + x) * 4, r = was[o], g = was[o + 1], b = was[o + 2], edge = W(x - 1, y) < 60 || W(x + 1, y) < 60 || W(x, y - 1) < 60 || W(x, y + 1) < 60;
    if (top === 'hard') { const q = Math.round((r + g + b) / 180) * 37; edge ? ink(o, 'hard') : set(o, q * 0.8 + 14, q * 0.88 + 18, q + 26); } else if (top === 'live') edge && up.live > 1 ? set(o, 190, 128, 40) : set(o, r * 0.5 + 24, g * 0.5 + 14, b * 0.5); else if (top === 'light') set(o, r * 0.55 + 110, g * 0.55 + 106, b * 0.55 + 92); else if (top === 'clear') edge ? set(o, 214, 246, 252) : set(o, r * 0.4 + 70, g * 0.4 + 120, b * 0.4 + 135);
    if (up.clear && !edge) { D[o + 3] = 255 * [0.62, 0.42, 0.24][up.clear - 1]; if (x + y === Math.round(cx + cy) - 3) set(o, 255, 255, 255); }
    if (up.light && !edge) { const n = 6 - up.light; if ((x + Math.floor(y / n) * 2) % n < 2 && y % n < 2) D[o + 3] = 0; }
    if (up.hard && !edge) for (let k = 1; k <= up.hard; k++) if (y === Math.round(y0 + w * k / (up.hard + 1))) ink(o, 'hard');
    if (up.springy) { const n = 7 - up.springy, q = ((Math.round((x - cx) * 0.5 + (y - cy)) % n) + n) % n; if (q === 0) ink(o, 'springy'); else if (q === 1) set(o, 24, 60, 42); }
    if (up.live) for (let k = 0; k < up.live; k++) { const f = (q) => Math.round(y0 + w * (k + 1) / (up.live + 1) + WAVE[(q + k * 3) % 8]), a = f(x), c = f(x + 1); if (y === a || (x % 2 && y >= Math.min(a, c) && y <= Math.max(a, c))) ink(o, 'live'); }
  }
}
const cache = new Map(); FINE.look(() => { cache.clear(); discs.clear(); });
export function itemPix(it) {
  const up = upOf(it), seed = it.root ?? it.seed, key = `${it.kind}|${seed}|${up ? `${it.tint}|${ORDER.map((k) => up[k] || 0)}` : ''}`; let P = cache.get(key);
  if (!P) { P = new Pix(S); (it.find && /pearl$/i.test(it.name || '') ? KIND.pearl : KIND[it.kind] || KIND.flower)(P, new Rng(seed >>> 0, 'icon'), coloursOf(it)); if (it.kind !== 'note' && it.kind !== 'water') P.rim(0.3, 0.3); if (up) upgraded(P, up); if (cache.size > 600) cache.clear(); cache.set(key, P); }
  return P;
}
export const itemIcon = (it) => itemPix(it).canvas();

// the five places a brew can go, drawn as the things themselves
const V = { '.': null, k: [20, 23, 28], d: [38, 43, 50], m: [63, 77, 91], g: [94, 105, 112], l: [148, 166, 177], w: [214, 237, 245], c: [145, 203, 222], e: [207, 123, 95], y: [255, 184, 119], s: [74, 61, 54], t: [97, 85, 76], v: [138, 160, 92], r: [122, 104, 84] };
const VESSEL = {
  fork: ['.......gm.....md........', '.......gm.....md........', '.......gm.....md........', '.......gm.....md........', '.......gm.....md........', '.......gm.....md........', '.......gm.....md........', '.......gm.....md........', '.......gm.....md........', '.......gmm...mmd........', '........gmm.mmd.........', '.........gmcmd..........', '..........wcm...........', '..........gcd...........', '..........gmd...........', '..........gmd...........', '..........gmd...........', '..........gmd...........', '..........gmd...........', '.........lgmmd..........', '..........gmd...........'],
  heart: ['..........lggd..........', '.......lggmmmmdd........', '......gm........dk......', '.....g...eeyyee...d.....', '....l...eyywwyye...d....', '....g..eyywwwwyye..d....', '...l...eywwwwwwye...d...', '...g..eyywwwwwwyye..d...', '...g..eyywwwwwwyye..d...', '...m...eywwwwwwye...d...', '....m..eyywwwwyye..d....', '....m...eyywwyye...k....', '.....m...eeyyee...k.....', '......dm........dk......', '.......mddmmmmddk.......', '........g.mddk.d........', '.......gm..mk..dk.......', '......gmmmmmddddddk.....'],
  soil: ['...........v............', '.........v.vv...........', '.........vvv..v.........', '..........vv.vv.........', '...........vvv..........', '...........vv...........', '......ttsttvstttt.......', '....tttttsttttssttss....', '....lgggggmmmmmmmddd....', '.....gmmmmmmmmdddddk....', '.....gmmmmmmmmddddk.....', '.....gmmmmmmmmddddk.....', '......gmmmmmmddddk......', '......gmmmmmmddddk......', '......gmmmmmdddddk......', '.......gmmmmddddk.......', '.......dddddddkkk.......'],
  flask: ['.........trrt...........', '.........trrt...........', '.........l..g...........', '.........l..g...........', '.........l..g...........', '.........l..g...........', '........l....g..........', '.......l......g.........', '......l........g........', '.....leeeeeeeeeeg.......', '.....leyyyeeeeeeg.......', '....leeyyeeeeeeeeg......', '....leeyeeeeeeeeeg......', '....leeeeeeeeeeeeg......', '....leeeeeeeeeeeeg......', '.....leeeeeeeeeeg.......', '......gggggggggg........'],
  hook: ['............ll..........', '...........l..g.........', '...........l..g.........', '............lg..........', '............gm..........', '............gm..........', '............gm..........', '............gm..........', '............gm..........', '............gm..........', '............gm..........', '............gm..........', '.....l......gm..........', '....lgl.....gm..........', '...l.gm.....gm..........', '.....gm.....md..........', '.....gm.....md..........', '......gm...md...........', '.......gmmmd............', '.........mm.............'],
};
export function vesselIcon(id) { const P = new Pix(S); if (id === 'cup') { cup(P, ramp(hex('#2A1A14'))); } else P.ascii(VESSEL[id], V, 0, Math.floor((S - VESSEL[id].length) / 2)); return P.canvas(); }

// ---- what a lamp over a door asks for, nine pixels each: a thing from elsewhere, a case, a nature's own
// mark, two drops for one cup, a note, a pot with something growing in it, words on a stone, a fish, a seat
const ASKS = {
  echo: ['....#....', '...#.#...', '..#...#..', '.#..#..#.', '#..###..#', '.#..#..#.', '..#...#..', '...#.#...', '....#....'], case: ['.........', '.#######.', '#########', '#########', '....#....', '###...###', '####.####', '#########', '#########'],
  note: ['....##...', '....###..', '....#.##.', '....#..#.', '....#....', '..###....', '.####....', '.####....', '..##.....'], words: ['..#####..', '.#######.', '.#.....#.', '.#######.', '.#....##.', '.#######.', '.#.....#.', '.#######.', '#########'],
  made: ['.#...#...', '##..##...', '##..##...', '.........', '#######..', '########.', '#######.#', '########.', '.#####...'], grow: ['..#...#..', '.###.###.', '..##.##..', '....#....', '....#....', '#########', '.#######.', '.#######.', '..#####..'],
  fish: ['.........', '..####..#', '.######.#', '#.######.', '########.', '.######.#', '..####..#', '.........', '.........'], sit: ['.........', '#.......#', '#########', '#.......#', '#########', '#########', '.#.....#.', '.#.....#.', '.#.....#.'],
};
export function drawAsk(P, lamp, x, y, c, a = 1) { if (FINE.on) return shape(P, hasShape(`ask-${lamp.kind}`) ? `ask-${lamp.kind}` : `n${lamp.tone ?? 0}`, x, y, 9, c, { a }); const rows = ASKS[lamp.kind] || markRows(lamp.tone ?? 0); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (rows[j][i] !== '.') P.set(x + i, y + j, c, a); }

// ---- a world as a small painted disc, from its genome
const lat = (x, y, z, s) => unit(hash3((x * 73856093) ^ (y * 19349663), z, s));
function noise(x, y, z, s) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z); let r = 0; for (let i = 0; i < 8; i++) r += lat(X + (i & 1), Y + (i >> 1 & 1), Z + (i >> 2), s) * (i & 1 ? u : 1 - u) * (i & 2 ? v : 1 - v) * (i & 4 ? w : 1 - w); return r; }
const fbm = (x, y, z, s, o = 3) => { let a = 0, k = 0.5, m = 0; for (let i = 0; i < o; i++) { a += noise(x, y, z, s + i) * k; m += k; x *= 2.1; y *= 2.1; z *= 2.1; k *= 0.55; } return a / m; };
const discs = new Map();
export function worldDisc(w, of = 48) {
  const key = `${w.seed}|${of}`; if (discs.has(key)) return sized(discs.get(key).into(document.createElement('canvas')));
  const P = finer(of, of, 3), size = P.w, c = size / 2, R = w.rings ? size * 0.3 : size * 0.44, p = w.pal, big = of >= 40, sea = w.land.sea !== null ? 0.36 + 0.24 * w.wet : 0, sky = w.air.density ? p.sky : null, L = [-0.52, -0.6, 0.61];
  const G0 = ramp(p.g0, { lo: 0.85 }), G1 = ramp(p.g1, { lo: 0.85 }), F0 = ramp(p.f0, { lo: 0.85 }), W = ramp(p.water, { lo: 0.9 }), Q = ramp(p.rock, { lo: 0.85 }), SN = ramp(p.snow, { lo: 0.96 }), CL = ramp(mix(p.fog, [1, 1, 1], 0.45), { lo: 0.95 }), AC = srgb(p.accent), fine = big ? 1.75 : 1.5;
  const ringAt = (front) => { if (!w.rings) return; const rc = ramp(w.rings.tint); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x + 0.5 - c, v = y + 0.5 - c, uu = u * 0.94 + v * 0.34, vv = (-u * 0.34 + v * 0.94) / 0.3, d = Math.hypot(uu, vv) / R; if (d < 1.28 || d > 1.62 || (vv > 0) !== front) continue; if (Math.abs(d - 1.44) < 0.03) continue; const dark = !front && uu > 0 && uu < R; P.set(x, y, pick(rc, (dark ? 0.1 : 0.62) - (d - 1.28) * 0.5, x, y), 0.9); } };
  ringAt(false);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5 - c) / R, v = (y + 0.5 - c) / R, d2 = u * u + v * v;
    if (d2 > 1) { if (sky && d2 < (1 + 2.2 * P.s / R) ** 2 && u * L[0] + v * L[1] > 0.15 && bayer(x, y) < 0.55) P.set(x, y, srgb(sky), P.s > 1 ? 0.55 * (1 - (Math.sqrt(d2) - 1) * R / (2.2 * P.s)) : 0.5); continue; }
    const z = Math.sqrt(1 - d2), q = [u * fine + 7, v * fine * 1.15 + 3, z * fine + 5], h = fbm(q[0], q[1], q[2], w.seed & 0xffff, big ? 4 : 2), t = fbm(q[0] * 1.25 + 9, q[1] * 1.25, q[2] * 1.25, w.seed >>> 16, 3);
    let r = h < sea ? W : h > 0.66 ? Q : t > 0.53 && w.life > 0.25 ? F0 : t > 0.44 ? G0 : G1, k = Math.max(0, u * L[0] + v * L[1] + z * L[2]);
    if (w.land.snow < 900 && r !== W && Math.abs(v) + h * 0.35 > lerp(0.35, 1.05, Math.max(0, Math.min(1, (w.land.snow + 250) / 1150)))) r = SN;
    if (w.kind === 'silent' || w.kind === 'one') r = SN;
    const b = r === W ? 0.16 : 0, relief = r === W ? 0 : (h - fbm(q[0] - 0.12, q[1] - 0.12, q[2], w.seed & 0xffff, big ? 4 : 2)) * 1.6;
    let s = Math.pow(k, 1.15) * 0.86 + relief * 0.9 * k - b; if (w.air.cloud > 0.1) { const m = fbm(u * 1.7 + 20, v * 4.4 + t * 1.2, z * 1.7, (w.seed >>> 8) & 0xffff, 3); if (m > 0.76 - w.air.cloud * 0.2) { r = CL; s = Math.pow(k, 1.1) * 0.88; } }
    if (w.kind === 'dark') { s = k * k * 0.42; const vein = Math.abs(fbm(q[0] * 1.3, q[1] * 1.3, q[2] * 1.3, w.seed & 4095, 3) - 0.5); if (vein < 0.011 && k > 0.02) { P.set(x, y, AC, 0.9); continue; } }
    P.set(x, y, pick(r, Math.max(0, Math.min(1, s)), x, y));
    if (sky && d2 > (big ? 0.82 : 0.75) && k > 0.12) P.set(x, y, srgb(mix(sky, [1, 1, 1], 0.25)), (d2 - 0.75) * 1.7 * Math.min(1, k * 1.6));
    if (r === W && big) { const g = u * -0.32 + v * -0.38 + z * 0.87; if (g > 0.985) P.set(x, y, [246, 250, 253], 0.6); }
  }
  ringAt(true); if (discs.size > 400) discs.clear(); discs.set(key, P);
  return sized(P.into(document.createElement('canvas')));
}
const lerp = (a, b, t) => a + (b - a) * t;
export function sunDisc(tone, of = 48) {
  const P = finer(of), size = P.w, c = size / 2, R = size * 0.27, r = ramp(TINT[tone], { hi: 0.95 }), col = srgb(TINT[tone]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / R; if (d <= 1) P.set(x, y, pick(r, 1.05 - d * d * 0.45, x, y)); else { const f = Math.pow(Math.max(0, 1 - (d - 1) / 0.8), 2) * 0.75; P.set(x, y, col, 0.75 * sift(f, x, y)); } }
  return P.canvas();
}
