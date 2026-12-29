// The flower: how the eight natures are drawn wherever they appear. Eight places round a
// circle, Still at the top, then clockwise. Each nature has its own colour, its own place and
// its own shape: a standing stone, a wave, a flame, puffs of mist, a feather, a shard, a leaf,
// a spark. A petal is as long as there is of it. The first faint circle is where it begins to
// change you, the second where it does so greatly. Deeper things have more rings round them.
//   chordGlyph(chord, { size, depth, seed, blur, rings }) -> canvas       drawGlyph(canvas, chord, opts) redraws one
//   natureMark(tone, 9 | 18 | 36, { hollow, halo }) -> a small canvas: the nature's sign, beside a word or by itself
//   drawMark(pix, tone, x, y, { k, hollow, a, halo }) the same into a picture
import { TINT, N, TOUCHED, GIVEN } from '../essence/tones.js';
import { hash2, hash3, unit } from '../core/hash.js';
import { shift } from '../core/color.js';
import { shape, glowOn } from './strokes.js';
import { Pix, ramp, pick, bayer, sift, css, finer, FINE, size as sized, srgb } from './pix.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const RAMP = TINT.map((c) => ramp(c)), PALE = [240, 242, 232], RING = [150, 160, 172];
// how long a petal is, 0..1, for an amount: a half at TOUCHED, four fifths at GIVEN
export const reach = (a) => (a <= 0 ? 0 : a < TOUCHED ? 0.16 + 0.34 * a / TOUCHED : a < GIVEN ? 0.5 + 0.28 * (a - TOUCHED) / (GIVEN - TOUCHED) : 0.78 + 0.22 * Math.min(1, (a - GIVEN) / 0.5));

// x along the petal in pixels from the centre, y across; L its length, W half its width, x0 where it starts.
// Returns a shade 0..1.2, or -1 for nothing.
const SHAPE = [
  (s, y, L, W, q, X, Y) => { const h = W * 0.7 * Math.min(1, 0.55 + s * 3) * (s > 0.86 ? Math.sqrt(Math.max(0, 1 - ((s - 0.86) / 0.14) ** 2)) : 1); if (Math.abs(y) > h) return -1; const crack = Math.abs(y - W * 0.25 * Math.sin(s * 7 + q * 9)) < 0.55 && s > 0.3 && s < 0.72 && W > 4; return crack ? 0.12 : (y < -h * 0.25 ? 0.78 : 0.42) + s * 0.16; },
  (s, y, L, W) => { const c = W * 0.75 * Math.sin(s * 3.4) * (0.4 + s), h = W * 0.86 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(s, 0.8))), 0.7), v = y - c; if (Math.abs(v) > h) return -1; const b = Math.sin(s * L * 0.95 + (v / W) * (v / W) * 2.4); return 0.46 + 0.36 * b + s * 0.12; },
  (s, y, L, W) => { const c = W * 0.34 * Math.sin(s * 5.2) * s, h = W * (s < 0.36 ? Math.sin(s / 0.36 * Math.PI / 2) : Math.pow(Math.cos((s - 0.36) / 0.64 * Math.PI / 2), 1.25)), v = Math.abs(y - c); if (v > h) return -1; return 1.05 - (v / Math.max(1, h)) * 0.75 - s * 0.12; },
  (s, y, L, W, q, X, Y) => { let d = 0; for (const [c, r] of [[0.26, 0.62], [0.55, 0.95], [0.84, 0.66]]) { const u = (s - c) * L / (W * r * 1.25), v = (y - W * 0.22 * Math.sin(c * 9 + q * 6)) / (W * r); d = Math.max(d, 1 - Math.sqrt(u * u + v * v)); } return d > 0 && d * 2.1 > bayer(X, Y) ? 0.34 + d * 0.8 : -1; },
  (s, y, L, W, q, X, Y) => { const c = W * 1.15 * s * s - W * 0.2, v = y - c, h = W * 0.72 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + s * 0.94)), 0.55); if (Math.abs(v) < 0.62) return 1; if (Math.abs(v) > h) return -1; const k = (s * L + Math.abs(v) * 1.25) % 3; return k < 1.05 ? -1 : 0.5 + s * 0.25 + (v < 0 ? 0.14 : 0); },
  (s, y, L, W) => { const h = W * 0.82 * (s < 0.58 ? s / 0.58 : (1 - s) / 0.42); if (Math.abs(y) > h) return -1; if (Math.abs(y - h * 0.32) < 0.5) return 1.1; return y < h * 0.32 ? 0.86 - s * 0.2 : 0.3 + s * 0.25; },
  (s, y, L, W) => { const v = Math.abs(y), h = W * 0.98 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.82)), 0.62) * (0.87 + 0.17 * Math.sin(s * L * 0.62)); if (v > h) return -1; if (v < 0.55) return 0.08; const k = (s * L - v * 0.9) % 5; return k >= 0 && k < 1 ? 0.24 : 0.72 - v / Math.max(1, h) * 0.24 + (y < 0 ? 0.1 : 0); },
  (s, y, L, W, q, X, Y) => { const z = W * 0.62 * (s < 0.36 ? s / 0.36 : s < 0.52 ? 1 - (s - 0.36) / 0.16 * 1.75 : -0.75 * (1 - (s - 0.52) / 0.48)), h = Math.max(0.62, W * 0.42 * (s < 0.36 ? 0.55 + s * 1.2 : s < 0.52 ? 0.95 : (1 - s) / 0.48 * 0.95)), v = y - z; if (Math.abs(v) <= h) return 1.12 - Math.abs(v) / Math.max(1, h) * 0.42; const o = W > 4 && Math.abs(Math.abs(y) - W * (0.95 - s * 0.35)) < 0.6 && s > 0.2 && s < 0.86; return o && (FINE.on || bayer(X, Y) < 0.42) ? 0.55 : -1; },
];
const small = (s, y, L, W) => { const h = W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.86)), 0.7); return Math.abs(y) > Math.max(0.5, h) ? -1 : 0.95 - Math.abs(y) / Math.max(1, h) * 0.35 - (1 - s) * 0.35; };

// rings: null, or [{ color:[r,g,b], a }] drawn from the flower outward (your life); else `depth` plain ones
export function drawGlyph(cv, chord, { size = 65, depth = 0, seed = 1, blur = 0, rings = null, guide = size >= 40, dim = 1, room = null, pix = null, core = true, sel = -1 } = {}) {
  const P = pix || finer(size), z = P.s, c = size / 2, S = P.clear().w, tiny = size < 30, m = room ?? (tiny ? 3 : Math.min(Math.round(size * 0.12), 3 + Math.max(depth, rings?.length || 0) * 3)), R = c - m - (tiny ? 0 : 1), x0 = tiny ? 1 : Math.max(1.5, R * 0.1);
  if (guide && !blur) for (const [k, a] of [[0.5, 0.36], [0.78, 0.26]]) { const r = x0 + (R - x0) * k, n = Math.round(r * 1.1 / 2) * 4; if (FINE.on) { P.circle(c, c, r, RING, a, (t, i) => i % 8 < 4); continue; } for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * TAU; P.set(c + Math.cos(t) * r, c + Math.sin(t) * r, RING, a); } }
  const len = [], ang = []; for (let i = 0; i < N; i++) { len[i] = chord[i] > 0.004 ? x0 + (R - x0) * reach(chord[i]) : 0; ang[i] = i * TAU / 8 - TAU / 4; }
  const order = [...len.keys()].filter((i) => len[i]).sort((a, b) => len[a] - len[b]);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    let x = (px + 0.5) / z - c, y = (py + 0.5) / z - c;
    if (blur) { const h = hash3(px, py, 77), g = blur * R * 0.34; x += (unit(h) - 0.5) * g * 2; y += (unit(hash2(h, 5)) - 0.5) * g * 2; }
    const d = Math.hypot(x, y); if (d > R + 1) continue;
    for (const i of order) {
      const ca = Math.cos(ang[i]), sa = Math.sin(ang[i]), u = x * ca + y * sa, v = -x * sa + y * ca, L = len[i]; if (u < x0 || u > L) continue;
      const s = (u - x0) / Math.max(1, L - x0), lv = chord[i] >= GIVEN ? 2 : chord[i] >= TOUCHED ? 1 : 0, W = tiny ? Math.max(1.1, L * 0.27) : clamp(L * (lv === 2 ? 0.27 : 0.24), 1.6, size * 0.135);
      let k = (tiny ? small : SHAPE[i])(s, v, L - x0, W, unit(hash2(seed, i)), px, py); if (k < 0) continue;
      k *= lv === 2 ? 1 : lv === 1 ? 0.9 : 0.62; if (blur) { k *= 0.8; if (bayer(px, py) < blur * 0.45) break; }
      P.set(px, py, pick(RAMP[i], k, px, py), dim); break;
    }
  }
  if (core && !blur) { if (FINE.on) { const r = tiny ? 0.8 : Math.max(1, x0 * 0.55); P.vec((g) => { for (const [q, col] of [[r + (tiny ? 0 : 1.2), [11, 13, 20]], [r, PALE]]) { g.fillStyle = css(col, dim); g.beginPath(); g.arc(c, c, q, 0, TAU); g.fill(); } }); } else if (tiny) { P.set(c, c, PALE, dim); } else { const r = Math.max(1, x0 * 0.55); P.oval(c, c, r + 1.2, r + 1.2, () => [11, 13, 20]); P.oval(c, c, r, r, () => PALE); } }
  const list = rings || Array.from({ length: Math.max(0, depth) }, () => null), step = list.length ? Math.min(tiny ? 1.5 : 3, (m - 0.5) / list.length) : 0;
  let last = -9; list.forEach((g, i) => {
    const r = R + (tiny ? 1 : 1.6) + i * step; if (step < 1 && r - last < 1 && i !== sel) return; last = r;
    const h = hash2(seed, 40 + i), gap = unit(h) * TAU, w = tiny ? 0.35 : 0.1 + unit(hash2(h, 2)) * 0.12, a = blur ? 0.25 : g ? g.a ?? 0.8 : tiny ? 0.62 : 0.34 + 0.4 * (i + 1) / list.length;
    P.circle(c, c, r, g?.color || (i === list.length - 1 ? [190, 199, 204] : RING), a * dim, blur ? (t, j) => hash2(j, i) % 3 === 0 : (t) => { const q = Math.abs(((t - gap + Math.PI * 3) % TAU) - Math.PI); return q > w; });
  });
  return P.into(cv);
}
export function chordGlyph(chord, o = {}) { return sized(drawGlyph(document.createElement('canvas'), chord, o)); }

// ---- the marks: each nature as one small sign, told apart by its outline alone. Drawn by hand at nine
// pixels; the large ones are the same drawing grown by doubling, so they are the same sign.
const MARK = [
  ['...+==...', '..+===#..', '..+==##..', '..+==##..', '..+==##..', '..+==##..', '..+==##..', '..+==##..', '---------'],      // a standing stone
  ['.........', '.++...++.', '+==+.+==+', '#..+++..#', '.........', '.==...==.', '=##=.=##=', '-..===..-', '.........'],      // two waves
  ['....+....', '....+=...', '...+==...', '..+=+==..', '.+=++==#.', '.+=+++=#.', '.==+++=#.', '..=+++#..', '...###...'],      // a flame
  ['.....++..', '....+==#.', '.++.+==#.', '+==#.##..', '+==#.....', '.##..+=..', '....+==#.', '....===#.', '.....##..'],      // puffs of mist
  ['......+++', '....+++=+', '...++=++.', '..++=++=.', '..+=++...', '.+=+++=..', '.=+=#....', '.=.......', '#........'],      // a feather
  ['....+....', '...+=#...', '..++=##..', '.+++=###.', '.+++=###.', '..++=##..', '..++=##..', '...+=#...', '....=....'],      // a shard
  ['.........', '+++...===', '+==+.+==#', '.+==+==#.', '..+=+=#..', '....=....', '....#....', '....#....', '....#....'],      // a seedling
  ['.....++..', '....++...', '...++=...', '..++=....', '.+++====.', '...+==#..', '...+=#...', '..+=#....', '..=......'],      // a bolt
];
const SHADE = { '-': 1, '#': 2, '=': 3, '+': 4 }, BRIGHT = TINT.map((c, t) => ramp(shift(c, { c: t ? 1.25 : 1 }), { hi: 0.55 }));
function twice(rows) {                                          // twice as large, with its slopes kept as slopes
  const h = rows.length, w = rows[0].length, at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : rows[y][x]), out = [];
  for (let y = 0; y < h; y++) { let a = '', b = ''; for (let x = 0; x < w; x++) { const p = at(x, y), u = at(x, y - 1), d = at(x, y + 1), l = at(x - 1, y), r = at(x + 1, y), f = (m, n, o, q) => ((m !== '.') === (n !== '.') && (m !== '.') !== (o !== '.') && (n !== '.') !== (q !== '.') ? m : p); a += f(l, u, r, d) + f(u, r, l, d); b += f(d, l, u, r) + f(r, d, l, u); } out.push(a, b); } return out;
}
const grown = new Map();
export function markRows(tone, k = 1) { const key = tone * 10 + k; if (!grown.has(key)) grown.set(key, k > 1 ? twice(markRows(tone, k >> 1)) : MARK[tone]); return grown.get(key); }
// into P at ox, oy. k: 1, 2 or 4 times nine. hollow: only its outline, for what is not there yet; level 0..1: filled that far, from below. a: how strong. halo: a dark edge, for any sky
export function drawMark(P, tone, ox, oy, { k = 1, hollow = false, level = hollow ? 0 : 1, a = 1, halo = false, ramp: R = BRIGHT[tone] } = {}) {
  if (FINE.on) return shape(P, `n${tone}`, ox, oy, 9 * k, R[3], { a, halo, level, ramp: R }); const rows = markRows(tone, k), n = rows.length, from = n * (1 - level), on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && rows[y][x] !== '.';
  if (halo) for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y - 1) || on(x - 1, y + 1) || on(x + 1, y + 1))) P.set(ox + x, oy + y, [7, 8, 12], 0.72 * a);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (!on(x, y)) continue; const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1); if (y >= from) P.set(ox + x, oy + y, R[SHADE[rows[y][x]]], a); else if (edge) P.set(ox + x, oy + y, R[3], a); else P.set(ox + x, oy + y, [7, 8, 12], 0.5 * a); }
  return P;
}
const marks = new Map(); FINE.look(() => marks.clear());
export function natureMark(tone, h = 9, { hollow = false, halo = false } = {}) {        // the sign alone: 9 beside a word, 18 or 36 by itself
  const k = h >= 36 ? 4 : h >= 18 ? 2 : 1, e = halo ? 1 : 0, key = `${tone}|${k}|${hollow}|${halo}`; if (!marks.has(key)) marks.set(key, drawMark(new Pix(9 * k + 2 * e), tone, e, e, { k, hollow, halo }));
  const c = marks.get(key).canvas(); c.classList.add('mark'); c.setAttribute('aria-hidden', 'true'); return c;
}
export const tintCss = (t) => { const c = srgb(TINT[t]); return `rgb(${c})`; };

// ---- the figure: eight points on a circle and the twenty-eight lines between them. The lines you have been are
// drawn, those you hold now are alight, and the rest are barely there. How much of a nature you hold is how full its mark is,
// and past that how far it shines.
//   drawFigure(pix, { now: chord[8], been: Set of pairKey, held: Set of pairKey, sel: pairKey|-1, lent: chord|null, born: 0..1 (the line `sel` being drawn), t })
export const pairKey = (a, b) => (a < b ? a * 8 + b : b * 8 + a);
export const figureAt = (size) => { const c = size / 2, R = c - 13; return TINT.map((_, i) => { const a = i * TAU / 8 - TAU / 4; return [c + Math.cos(a) * R, c + Math.sin(a) * R]; }); };
const LIT = TINT.map((c) => srgb(shift(c, { l: 0.05, c: 1.15 })));
export function drawFigure(P, { now, been, held, sel = -1, lent = null, born = 1, t = 0, calm = false }) {
  const n = P.clear().w, at = figureAt(n), gap = n < 150 ? 11 : 15, c = n / 2; for (let i = 0; i < 180; i += 2) { const a = (i + 0.5) / 180 * TAU; P.set(c + Math.cos(a) * (c - 13), c + Math.sin(a) * (c - 13), RING, 0.16); }
  const line = (k, way) => {
    const a = k >> 3, b = k & 7, [ax, ay] = at[a], [bx, by] = at[b], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, A = LIT[a], B = LIT[b], m = Math.floor(L - gap * 2), end = way === 3 ? m * born : m, fine = FINE.on && P.vec((g) => { if (end <= 0) return; const at = (i) => [ax + ux * (gap + i), ay + uy * (gap + i)], [x0, y0] = at(0), [x1, y1] = at(end), [xe, ye] = at(m), q = g.createLinearGradient(x0, y0, xe, ye), pale = (C, k) => C.map((v) => v + (255 - v) * k), go = (w, s) => { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }; g.lineCap = 'round'; if (way === 0) { g.setLineDash([0.01, 3]); go(0.8, css([74, 84, 102], 0.6)); return; } for (let i = 0; i <= 12; i++) { const t0 = i / 12, C = [0, 1, 2].map((j) => A[j] + (B[j] - A[j]) * t0), run = calm ? 0 : Math.max(0, 1 - Math.abs(((t0 * 1.3 - t * 0.16 - k * 0.13) % 1 + 1) % 1 - 0.5) * 9); q.addColorStop(t0, way === 1 ? css(C, 0.42) : css(pale(C, way === 3 ? 0.45 : 0.12 + run * 0.7), way === 4 ? 0.8 : 1)); } if (way > 1 && way !== 4) { g.globalAlpha = 0.28; go(3, q); g.globalAlpha = 1; } go(way === 1 ? 0.7 : 1.1, q); }), side = Math.abs(ux) > Math.abs(uy) ? 1 : 0;
    if (!fine) for (let i = 0; i < end; i++) {
      const x = ax + ux * (gap + i), y = ay + uy * (gap + i), q = i / m, C = [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q]; if (way === 0) { if (i % 3 === 0) P.set(x, y, [74, 84, 102], 0.42); continue; } if (way === 1) { P.set(x, y, C, 0.42); continue; }
      const run = calm ? 0 : Math.max(0, 1 - Math.abs(((q * 1.3 - t * 0.16 - k * 0.13) % 1 + 1) % 1 - 0.5) * 9); P.set(x, y, C.map((v) => v + (255 - v) * (way === 3 ? 0.45 : 0.12 + run * 0.7)), way === 4 ? 0.8 : 1); if (way !== 4 && (way === 3 || bayer(Math.floor(x), Math.floor(y)) < 0.45 + run * 0.5)) for (const s of [-1, 1]) P.set(x + (side ? 0 : s), y + (side ? s : 0), C, 0.34 + run * 0.3);
    }
  };
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const k = a * 8 + b; if (k !== sel && !held.has(k)) line(k, been.has(k) ? 1 : 0); } for (const k of held) if (k !== sel) line(k, 2); if (sel >= 0) line(sel, been.has(sel) || held.has(sel) ? 3 : 4);
  at.forEach(([x, y], i) => {
    const v = now[i], on = v >= TOUCHED, X = Math.round(x), Y = Math.round(y), hot = sel >= 0 && (sel >> 3 === i || (sel & 7) === i), R = on ? 11 + Math.min(1, (v - TOUCHED) / 0.6) * (gap === 11 ? 5 : 12) + (calm ? 0 : Math.sin(t * 0.9 + i * 1.7) * 0.8) : 0;
    if (R && FINE.on) P.vec((g) => glowOn(g, X + 0.5, Y + 0.5, 3, R + 3, LIT[i], 0.42)); else if (R) for (let q = -Math.ceil(R); q <= R; q++) for (let p = -Math.ceil(R); p <= R; p++) { const f = 0.55 * (1 - Math.hypot(p, q) / R); P.set(X + p, Y + q, LIT[i], 0.38 * sift(f, X + p & 63, Y + q & 63)); }
    if (lent && lent[i] >= TOUCHED * 0.6) P.circle(X + 0.5, Y + 0.5, 13, LIT[i], 0.9, (a, j) => (Math.floor(j / 6 + t * 3) % 3) !== 0);
    if (FINE.on) { if (!on) P.vec((g) => { g.fillStyle = css([10, 11, 17], 0.7); g.beginPath(); g.arc(X + 0.5, Y + 0.5, 9.8, 0, TAU); g.fill(); }); } else for (let q = -10; q <= 10; q++) for (let p = -10; p <= 10; p++) if (p * p + q * q < 96 && !on) P.set(X + p, Y + q, [10, 11, 17], 0.7); drawMark(P, i, X - 9, Y - 9, { k: 2, level: on ? 1 : v / TOUCHED * 0.9, a: on || hot ? 1 : v > 0.02 ? 0.75 : 0.42, halo: true });
  }); return P;
}
// a coat's edge with its eight buttonholes, and the buttons one has: into P, from top to bottom
export function drawButtons(P, tones) {
  const h = P.h, x = P.w >> 1, step = h / 8; for (let y = 2; y < h - 2; y++) if (y % 5 < 3) P.set(P.w - 1, y, RING, 0.16);
  for (let i = 0; i < 8; i++) { const y = Math.round(step * (i + 0.5)), has = tones.includes(i); if (!has) { for (let p = -3; p <= 3; p++) P.set(x + p, y, RING, Math.abs(p) === 3 ? 0.34 : 0.2); continue; } P.oval(x + 0.5, y + 0.5, 5, 5, (u, v, X, Y) => { const d = u * u + v * v; return pick(BRIGHT[i], d > 0.72 ? 0.75 - (u + v) * 0.35 : 0.5 + (u + v) * 0.16, X, Y); }); for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.set(x + p, y + q, [12, 14, 20]); } return P;
}
