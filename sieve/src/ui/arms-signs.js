// The signs of a fight, drawn in the interface's own pixels: the five kinds of body, the four elements, every kind of shot, digits.
//
//   hideMark(hide) elementMark(element)      9 by 9, beside a word      drawHide(P, hide, x, y) drawElement(P, element, x, y)      into a picture
//   A kind of body has the colour of the property it is weak to (signs.js PROP_INK), so that the two belong together wherever they stand
//   shotPix(shot) -> Pix 22 by 22      shotIcon(shot) -> canvas: by its kind and its colour. A second one fused in shows as a small ball in the corner
//   digits(style) -> { cv, w, h }      ten digits in a row, with an edge round them. STYLES: weak, plain, tough, and one for each element that goes on hurting
import { Pix, FINE, finer, css, ramp } from './pix.js';
import { PROP_INK } from './signs.js';
import { HIDES } from '../fight/hides.js';
import { ELEMENTS } from '../fight/shots.js';
import { shift, toLab } from '../core/color.js';
import { shape } from './strokes.js';

const VOID = [7, 8, 12], TAU = Math.PI * 2;
const HIDE = {
  plated: ['#########', '#.......#', '#.#####.#', '#.#####.#', '#.#####.#', '.#.###.#.', '.##.#.##.', '..##.##..', '....#....'], flesh: ['..#...#..', '.##...##.', '.##.#.##.', '#..###..#', '##.###.##', '.#######.', '.#######.', '.#######.', '..##.##..'],
  crystal: ['..#####..', '.##.#.##.', '#########', '##.#.#.##', '.#.#.#.#.', '.##.#.##.', '..#.#.#..', '...###...', '....#....'], jelly: ['..#####..', '.#######.', '##.######', '#.#######', '#########', '.#.#.#.#.', '.#.#.#.#.', '#..#..#..', '...#...#.'], dark: ['...####..', '..###....', '.###.....', '.###.....', '.###.....', '.####...#', '..######.', '...####..', '.........'],
};
const ELEMENT = {
  fire: ['....#....', '....##...', '..#.##...', '..#####..', '.######..', '.##.####.', '.##..###.', '.###.##..', '..####...'], ice: ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'],
  shock: ['.........', '..#...#..', '.###.###.', '##.###.##', '#...#...#', '..#...#..', '.###.###.', '##.###.##', '#...#...#'], acid: ['....#....', '...###...', '..#####..', '.##.####.', '.#.#####.', '.#######.', '..#####..', '.........', '.#..#..#.'], stun: ['....#....', '....#....', '.#..#..#.', '..#####..', '...###...', '..#####..', '..#...#..', '.#.....#.', '.........'],
};
const bytes = (c, l = 0.72) => ramp(shift(c, { l: Math.max(0, l - toLab(c)[0]), c: 1.2 }))[2];
export const HIDE_INK = Object.fromEntries(Object.entries(HIDES).map(([k, h]) => [k, PROP_INK[h.weak]])), ELEMENT_INK = { ...Object.fromEntries(['fire', 'ice', 'shock', 'acid'].map((k) => [k, bytes(ELEMENTS[k].tint)])), stun: [255, 226, 140] };
function stamp(P, rows, x, y, c, halo) {
  const on = (i, j) => rows[j]?.[i] === '#'; if (halo) for (let j = -1; j <= 9; j++) for (let i = -1; i <= 9; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) P.set(x + i, y + j, VOID, 0.8);
  for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (on(i, j)) P.set(x + i, y + j, c); return P;
}
export const drawHide = (P, hide, x, y, { c = HIDE_INK[hide], halo = true } = {}) => (!HIDE[hide] ? P : FINE.on ? shape(P, hide === 'crystal' ? 'crystalline' : hide, x, y, 9, c, { halo }) : stamp(P, HIDE[hide], x, y, c, halo));
export const drawElement = (P, el, x, y, { c = ELEMENT_INK[el], halo = true } = {}) => (!ELEMENT[el] ? P : FINE.on ? shape(P, el, x, y, 9, c, { halo }) : stamp(P, ELEMENT[el], x, y, c, halo));
const mark = (P, name) => { const e = P.canvas(); e.classList.add('mark'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', name); return e; };
export const hideMark = (hide) => mark(drawHide(new Pix(11), hide, 1, 1), hide), elementMark = (el) => mark(drawElement(new Pix(11), el, 1, 1), el);

// ---- what each kind of shot looks like. R: five colours of its own, from its shadow to its light
const ball = (P, R, x, y, r) => P.oval(x, y, r, r, (u, v) => { const l = -u * 0.5 - v * 0.7; return R[l > 0.45 ? 4 : l > 0.05 ? 3 : l > -0.4 ? 2 : 1]; });
const chip = (P, R, x, y, r) => P.oval(x, y, r, r, (u, v) => (Math.abs(u) + Math.abs(v) > 1.05 ? null : R[v < -u * 0.4 ? 4 : u < 0 ? 3 : 2]));
const stick = (P, R, x0, y0, x1, y1, w) => { for (let k = -w; k <= w; k++) P.line(x0 + k * 0.5, y0 + k * 0.5, x1, y1, R[k < 0 ? 4 : k ? 2 : 3]); };
const DRAW = {
  quill: (P, R) => { stick(P, R, 4, 17, 18, 3, 1); P.line(3, 14, 6, 17, R[1]); P.line(5, 13, 8, 16, R[1]); }, lance: (P, R) => { stick(P, R, 3, 18, 19, 2, 3); P.line(13, 4, 17, 8, R[4]); P.line(12, 4, 17, 9, R[2]); },
  shard: (P, R) => { chip(P, R, 6, 7, 3.6); chip(P, R, 12.5, 11, 4.2); chip(P, R, 6, 16, 3.2); }, orb: (P, R) => { ball(P, R, 11, 11, 7); P.circle(11, 11, 9.4, R[1]); }, spit: (P, R) => { ball(P, R, 11, 8, 5.4); P.oval(11, 18, 9, 2.4, () => R[1]); P.oval(11, 17.6, 6, 1.4, () => R[3]); P.set(17, 5, R[3]); P.set(4, 11, R[3]); },
  scythe: (P, R) => { P.oval(11, 11, 9, 9, (u, v) => { const d = Math.hypot(u - 0.42, v - 0.34); return d < 0.78 ? null : R[u + v < -0.9 ? 4 : u + v < -0.2 ? 3 : 2]; }); }, burr: (P, R) => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; P.line(11, 11, 11 + Math.cos(a) * 9, 11 + Math.sin(a) * 9, R[i % 2 ? 2 : 3]); } ball(P, R, 11, 11, 5); },
  brood: (P, R) => { for (const [x, y] of [[15, 5], [7, 8], [16, 13], [8, 16]]) { P.line(x - 5, y + 3, x, y, R[1]); ball(P, R, x, y, 2.4); } }, beam: (P, R) => { for (let k = -3; k <= 3; k++) P.line(1, 17 + k, 20, 5 + k, R[Math.abs(k) > 2 ? 1 : Math.abs(k) > 1 ? 2 : k ? 3 : 4]); },
  bolt: (P, R) => { for (const [k, c] of [[-1, 2], [1, 2], [0, 4]]) { P.line(14 + k, 1, 7 + k, 10, R[c]); P.line(7 + k, 10, 14 + k, 11, R[c]); P.line(14 + k, 11, 7 + k, 20, R[c]); } }, wave: (P, R) => { if (FINE.on) { P.vec((g) => { const top = (x) => 19 - 13 * Math.pow(Math.max(0, Math.sin(x / 21 * Math.PI)), 0.7) * (0.6 + 0.4 * x / 21), q = g.createLinearGradient(0, 6, 0, 19); q.addColorStop(0, css(R[3])); q.addColorStop(1, css(R[1])); g.fillStyle = q; g.beginPath(); g.moveTo(0, 19); for (let x = 0; x <= 21; x += 0.5) g.lineTo(x, top(x)); g.fill(); g.strokeStyle = css(R[4]); g.lineWidth = 1.5; g.lineCap = g.lineJoin = 'round'; for (const [k, y] of [[1, 0], [0.62, 0], [0.3, 0]]) { g.lineWidth = 0.6 + k; g.beginPath(); for (let x = 1.5; x <= 19.5; x += 0.5) { const Y = 19 - (19 - top(x)) * k; g[x === 1.5 ? 'moveTo' : 'lineTo'](x, Y); } g.stroke(); } }); return; } for (let x = 1; x < 21; x++) { const h = Math.round(13 * Math.pow(Math.sin(x / 21 * Math.PI), 0.7) * (0.6 + 0.4 * x / 21)); for (let y = 0; y < h; y++) P.set(x, 18 - y, R[y > h - 3 ? 4 : y > h * 0.5 ? 3 : 2]); } },
  nova: (P, R) => { P.circle(11, 11, 9.4, R[2]); P.circle(11, 11, 8.4, R[4]); P.circle(11, 11, 7.4, R[2]); ball(P, R, 11, 11, 2.4); }, mine: (P, R) => { P.oval(11, 16, 8, 7, (u, v) => (v > 0.25 ? null : R[u < -0.2 && v < -0.3 ? 4 : v < 0 ? 3 : 2])); for (const x of [4, 11, 18]) P.line(x, x === 11 ? 9 : 12, x, x === 11 ? 5 : 8, R[2]); P.line(3, 18, 19, 18, R[1]); },
  rain: (P, R) => { for (const [x, y, l] of [[4, 3, 6], [9, 8, 7], [14, 2, 6], [18, 9, 6], [5, 14, 5], [14, 14, 5]]) { P.line(x + 1, y, x, y + l, R[2]); P.set(x, y + l, R[4]); P.set(x, y + l - 1, R[4]); } }, swarm: (P, R) => { for (let i = 0; i < 9; i++) { const x = 3 + i * 2, y = 11 + Math.round(Math.sin(i * 1.4) * 6); P.set(x, y, R[4]); P.set(x + 1, y, R[3]); P.set(x, y + 1, R[3]); P.set(x + 1, y + 1, R[2]); } },
  boulder: (P, R) => { P.oval(11, 11, 9, 8.4, (u, v) => { const n = Math.abs(u * 0.9 + v * 0.5) > 0.86 || Math.abs(u * 0.4 - v) > 0.96; if (n) return null; const l = -u * 0.6 - v * 0.8; return R[l > 0.42 ? 4 : l > 0.1 ? 3 : l > -0.35 ? 2 : 1]; }); P.line(9, 6, 13, 11, R[1]); P.line(13, 11, 11, 16, R[1]); }, disc: (P, R) => { P.oval(11, 11, 9.5, 5, (u, v) => (u * u + v * v < 0.16 ? null : R[v < -0.35 ? 4 : v < 0.2 ? 3 : 1])); },
  moons: (P, R) => { P.circle(11, 11, 7.5, R[1]); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - 1.2; ball(P, R, 11 + Math.cos(a) * 7.5, 11 + Math.sin(a) * 7.5, 2.9); } }, gust: (P, R) => { for (const [y, x0, x1] of [[5, 5, 15], [9, 2, 18], [13, 6, 19], [17, 3, 12]]) { P.line(x0, y, x1, y, R[3]); P.line(x0 + 3, y + 1, x1 - 2, y + 1, R[1]); P.set(x1 + 1, y - 1, R[4]); P.set(x1, y - 2, R[4]); } },
};
// what is all ovals and lines is worked out finer in the drawn look: the same calls, on a picture of smaller pixels
const near = (P) => (P.s === 1 ? P : { oval: (x, y, a, b, f) => P.oval(x * P.s, y * P.s, a * P.s, b * P.s, f), line: (...q) => P.line(...q), circle: (...q) => P.circle(...q), set: (x, y, c) => P.vec((g) => { g.fillStyle = css(c); g.beginPath(); g.arc(x + 0.5, y + 0.5, 0.75, 0, TAU); g.fill(); }) });
export function shotPix(s) {
  const own = (c) => ramp(shift(c, { l: Math.max(0, 0.68 - toLab(c)[0]), c: 1.15 }), { hi: 0.75 }), P = s.base === 'wave' ? new Pix(22) : finer(22, 22, 8), Q = near(P); (DRAW[s.base] || DRAW.quill)(Q, own(s.tint || [0.8, 0.8, 0.8]));
  if (s.child) { Q.oval(17, 17, 4.6, 4.6, () => VOID); ball(Q, own(s.child.tint || [0.8, 0.8, 0.8]), 17, 17, 3.4); } return P;
}
export const shotIcon = (s) => shotPix(s).canvas();
// throwing everybody back: a ring that opens, pushed outward on four sides
export function ringPix(c = [145, 214, 236]) { const P = new Pix(22); if (FINE.on) return shape(P, 'push', 1, 1, 20, c); const d = c.map((v) => v * 0.55); P.circle(11, 11, 4.4, d); P.circle(11, 11, 6, c); for (const [x, y, i, j] of [[11, 1, 0, 1], [11, 20, 0, -1], [1, 11, 1, 0], [20, 11, -1, 0]]) { P.set(x, y, c); for (const k of [-1, 1]) { P.set(x + i + j * k, y + j + i * k, c); P.set(x + 2 * i + 2 * j * k, y + 2 * j + 2 * i * k, d); } } return P; }
// a mouse with one of its two buttons lit
export function mousePix(side) { const P = new Pix(9, 11); if (FINE.on) return P.vec((g) => { g.lineWidth = 0.9; g.beginPath(); g.roundRect(0.8, 0.6, 7.4, 9.8, 3.6); g.fillStyle = 'rgba(7,8,12,.8)'; g.fill(); g.save(); g.clip(); g.fillStyle = css([255, 214, 104]); g.fillRect(side ? 4.5 : 0, 0, 4.5, 4.6); g.restore(); g.strokeStyle = css([222, 227, 225]); g.beginPath(); g.roundRect(0.8, 0.6, 7.4, 9.8, 3.6); g.moveTo(0.8, 4.6); g.lineTo(8.2, 4.6); g.moveTo(4.5, 0.6); g.lineTo(4.5, 4.6); g.stroke(); }); const c = [255, 214, 104], d = [214, 220, 218]; for (let y = 1; y < 10; y++) for (let x = 1; x < 8; x++) P.set(x, y, VOID, 0.8); P.ascii(['..#####..', '.#...#...', '#....#..#', '#....#..#', '#########', '#.......#', '#.......#', '#.......#', '#.......#', '.#.....#.', '..#####..'].map((r, y) => (y === 1 ? '.#..#..#.' : y === 2 || y === 3 ? '#...#...#' : r)), { '#': d }); for (let y = 1; y < 4; y++) for (let x = 1; x < 4; x++) if (y > 1 || x > 1) P.set(side ? 8 - x : x, y, c); return P; }

// ---- digits
const N5 = ['.###.#...##..###.#.###..##...#.###.', '..#...##....#....#....#....#...###.', '.###.#...#....#...#...#...#...#####', '####.....#....#.###.....#....#####.', '...#...##..#.#.#..#.#####...#....#.', '######....####.....#....##...#.###.', '..##..#...#....####.#...##...#.###.', '#####....#...#...#...#....#....#...', '.###.#...##...#.###.#...##...#.###.', '.###.#...##...#.####....#...#..##..'];
const N3 = ['####.##.##.####', '.#.##..#..#.###', '###..#####..###', '###..####..####', '#.##.####..#..#', '####..###..####', '####..####.####', '###..#.#..#..#.', '####.#####.####', '####.####..####'];
export const STYLES = { weak: [N5, 5, 7, 2, [255, 214, 104], [120, 52, 8]], flash: [N5, 5, 7, 2, [255, 255, 246], [150, 80, 20]], plain: [N5, 5, 7, 1, [246, 247, 240], VOID], tough: [N3, 3, 5, 1, [158, 166, 178], VOID], ...Object.fromEntries(['fire', 'ice', 'shock', 'acid'].map((k) => [k, [N3, 3, 5, 1, ELEMENT_INK[k], VOID]])) };
const made = {};
export function digitPix(style) {
  const [F, w, h, k, c, e] = STYLES[style], W = w * k + 2, H = h * k + 2, P = new Pix(W * 10, H); for (let d = 0; d < 10; d++) { const on = (x, y) => x >= 0 && y >= 0 && x < w * k && y < h * k && F[d][Math.floor(y / k) * w + Math.floor(x / k)] === '#'; for (let y = -1; y <= h * k; y++) for (let x = -1; x <= w * k; x++) { if (on(x, y)) P.set(d * W + x + 1, y + 1, k > 1 && y < h * k / 2 ? c.map((v) => v + (255 - v) * 0.45) : c); else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y + 1) || on(x - 1, y + 1) || on(x + 1, y - 1)) P.set(d * W + x + 1, y + 1, e, 0.92); } } return P;
}
export function digits(style) { return made[style] || (made[style] = (() => { const P = digitPix(style); return { cv: P.into(document.createElement('canvas')), w: P.w / 10, h: P.h }; })()); }
