// What the lines of Tally go round (own.js stand). A pen: a straight stone as tall as a house, cut like a chisel, its edge in the ground, a little aslant as it was left.
// A stub: the same, broken, the rest of it lying there. A slab: leaned back, ruled like the plain, and one of its lines is out of step too
import { Mesher } from '../../gfx/kit.js';
import { Rng } from '../../core/hash.js';
import { mix, shift } from '../../core/color.js';

const stone = (w) => { const p = w.pal, a = shift(p.rock, { l: 0.05 }); return { a, b: mix(a, p.g1, 0.45), c: mix(a, p.g2, 0.55) }; };
// a four-sided shaft: rows of [height, half width, half depth, chipped]. cut: how far its top slopes over the width
function shaft(b, rows, cut, C, { from = 0, n = 1, wear = 0, q = null } = {}) {
  const grid = []; for (const [y, a, d] of rows) { const top = y === rows.at(-1)[0] ? cut : 0, bv = Math.min(a, d) * 0.16, row = []; for (const [x, z] of n > 1 ? [[a, d - bv], [a - bv, d], [bv - a, d], [-a, d - bv], [-a, bv - d], [bv - a, -d], [a - bv, -d], [a, bv - d]] : [[a, d], [-a, d], [-a, -d], [a, -d]]) row.push([x + (q ? q.gauss() * wear : 0), from + y + top * x / a, z + (q ? q.gauss() * wear : 0)]); grid.push(row.reverse()); }
  const h = rows.at(-1)[0]; b.grid(grid, { wrap: true, color: (u, v, p) => mix(C.a, C.b, Math.max(0, Math.min(1, (p[1] - from) / h)) * 0.8), mat: (u, v, p) => ({ gloss: 0.08, ao: Math.min(1, 0.55 + (p[1] - from) / h * 2) }) });
  const top = grid.at(-1), m = [0, 1, 2].map((i) => top.reduce((s, p) => s + p[i], 0) / top.length); for (let i = 0; i < top.length; i++) b.tri(m, top[i], top[(i + 1) % top.length], { color: C.b }); return b;
}
const pen = (s, w) => {
  const r = new Rng(s.seed, 'pen'), H = s.size, a = H * r.range(0.052, 0.066), d = a * r.range(0.42, 0.55), lean = r.range(0.05, 0.12), roll = r.range(-0.04, 0.04), cut = a * r.range(0.5, 1.1), C = stone(w), k = r.range(0.6, 0.72);
  const rows = [[-1.4, a * 1.12, 0.1], [H * 0.1, a * 1.06, d * 0.72], [H * 0.2, a, d], [H * k, a * 1.04, d * 1.05], [H - cut, a * 0.96, d * 0.92]];
  const make = (n) => { const b = new Mesher(); b.push().rotateX(lean).rotateZ(roll); const q = n > 1 ? new Rng(s.seed, 'chips') : null; shaft(b, n > 1 ? rows : [rows[0], rows[2], rows[4]], cut, C, { n, wear: n > 1 ? 0.03 : 0, q });
    if (n > 2) for (let i = 0; i < 7; i++) { const y = H * (0.3 + 0.055 * i + (i === 4 ? 0.022 : 0)); b.paint(C.c, { ao: 0.55 }); for (const z of [1, -1]) b.push().translate(0, y, z * d * 1.03).box(a * 1.5, 0.12, 0.09, { center: true }).pop(); }      // seven strokes on each face, and one not where it should be
    b.pop(); return b.build({ crease: 30 }); };
  return { lods: [make(3), make(2), make(1)], radius: a * 1.05, reach: H, wrap: 0.05 };
};
const stub = (s, w) => {
  const r = new Rng(s.seed, 'stub'), H = s.size, a = H * 0.2, d = a * 0.5, C = stone(w), L = H * r.range(1.5, 1.9), side = r.sign(), turn = r.range(0.25, 0.5) * side;
  const make = (n) => { const b = new Mesher(), q = new Rng(s.seed, 'break'); b.push().rotateX(0.1); shaft(b, [[-1, a * 1.1, 0.12], [H * 0.3, a * 1.02, d * 0.9], [H * 0.86, a, d]], H * 0.14, C, { n, wear: n > 1 ? 0.05 : 0, q }); b.pop();
    b.push().translate(side * a * 1.9, d * 0.72, a * 0.8).rotateY(turn).rotateX(Math.PI / 2 - 0.03); shaft(b, [[0, a * 0.98, d * 0.9], [L * 0.5, a, d], [L, a * 0.92, d * 0.9]], a * 0.6, C, { n, wear: n > 1 ? 0.05 : 0, q }); b.pop();
    if (n > 1) for (let i = 0; i < (n > 2 ? 7 : 3); i++) { const k = q.range(0.14, 0.42); b.push().translate(q.range(-1, 1) * H * 0.55, k * 0.25, q.range(-0.4, 0.8) * H).rotateY(q.range(0, 6)).rotateZ(q.range(-0.4, 0.4)).paint(i & 1 ? C.a : C.b, { ao: 0.8 }).box(k * 1.7, k, k * 1.2, { center: true }).pop(); }
    return b.build({ crease: 30 }); };
  return { lods: [make(3), make(3), make(1)], radius: a * 1.1, reach: L + H * 0.3, wrap: 0.05 };
};
const slab = (s, w) => {
  const r = new Rng(s.seed, 'slab'), H = s.size, W = H * r.range(0.62, 0.8), D = H * 0.085, lean = -r.range(0.3, 0.5), n = 9, odd = r.int(2, 6), C = stone(w), gap = 0.055 * H, one = H * 1.02 / n;
  const make = (l) => { const b = new Mesher(); b.push().translate(0, -0.12 * H, 0).rotateX(lean).rotateZ(0.03); b.paint(C.c, { ao: 0.7 }).box(W, H * 1.1, D); let from = 0;
    if (l > 1) for (let i = 0; i <= n; i++) { const to = i === n ? H * 1.1 : (i + 1) * one + (i === odd ? one * 0.34 : 0), hi = to - (i === n ? 0 : gap); if (hi > from) for (const z of l > 2 ? [1, -1] : [1]) b.push().translate(0, from, z * D * 0.52).paint(mix(C.a, C.b, 0.35 + 0.5 * i / n), { ao: 0.95, gloss: 0.06 }).box(W * 0.995, hi - from, D * 0.22).pop(); from = to; }
    b.pop(); if (l > 2) { const q = new Rng(s.seed, 'foot'); for (let i = 0; i < 4; i++) { const k = q.range(0.1, 0.28); b.push().translate(q.range(-0.7, 0.7) * W, k * 0.2, q.range(0.3, 0.8) * H * 0.4).rotateY(q.range(0, 6)).paint(C.a, { ao: 0.75 }).box(k * 1.6, k, k, { center: true }).pop(); } } return b.build({ crease: 30 }); };
  return { lods: [make(3), make(3), make(1)], radius: W * 0.42, reach: H, wrap: 0.05 };
};
export const relics = { tallyPen: pen, tallyStub: stub, tallySlab: slab };
