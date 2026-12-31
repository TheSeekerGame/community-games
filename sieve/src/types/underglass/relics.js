// What the ice of Underglass makes of itself. iceBlock: a broken piece, sharp, half sunk, its top white and its foot blue. iceSlab: a sheet as thick as the lid, stood on end by a ridge,
// with the layers of one long night in its side. iceFlower: a little star of frost feathers. No two alike: the size, the lean and the turn are each one's own (wrap.own)
import { Mesher } from '../../gfx/kit.js';
import { Rng } from '../../core/hash.js';
import { hex, mix } from '../../core/color.js';

const DEEP = hex('#2F7F94'), MID = hex('#7FBFCC'), PALE = hex('#D5E8EC');
// a lump with flat faces: a ring of corners below and one above, pushed about. top 0..1: how much smaller it is up there
function lump(b, r, n, w, h, d, top, wear, sink = 0.25) {
  const at = Array.from({ length: n }, (_, i) => (i + r.range(-0.26, 0.26)) / n * 6.283), row = (k, y, lean) => at.map((a) => [Math.cos(a) * w * k * r.range(1 - wear, 1 + wear * 0.5), y + Math.cos(a - at[1]) * lean * h, Math.sin(a) * d * k * r.range(1 - wear, 1 + wear * 0.5)]).reverse(), rows = [row(0.94, -sink * h, 0), row(1, h * r.range(0.35, 0.55), 0.06), row(top, h * 0.9, 0.17)];
  const col = (y) => { const k = Math.max(0, Math.min(1, y / h)); return k < 0.5 ? mix(DEEP, MID, k * 2) : mix(MID, PALE, k * 2 - 1); }; b.grid(rows, { wrap: true, color: (u, v, p) => col(p[1]), mat: (u, v, p) => ({ gloss: 0.75, glow: 0.05, ao: Math.min(1, 0.6 + p[1] / h) }) });
  const T = rows[2], m = [0, 1, 2].map((i) => T.reduce((s, p) => s + p[i], 0) / n); b.paint(PALE, { gloss: 0.3 }); for (let i = 0; i < n; i++) b.tri(m, T[i], T[(i + 1) % n], { color: PALE });
}
const block = (s) => {
  const make = (n) => { const r = new Rng(s.seed, 'block'), b = new Mesher(), H = s.size; b.push().rotateZ(r.range(-0.25, 0.25)).rotateX(r.range(-0.2, 0.2)); lump(b, r, n > 1 ? 6 : 4, H * 0.62, H, H * 0.5, 0.74, 0.16); b.pop();
    if (n > 1) for (let i = 0; i < (n > 2 ? 6 : 3); i++) { const k = H * r.range(0.14, 0.42), a = i * 2.4 + r.range(-0.4, 0.4), d = H * r.range(0.65, 1.15); b.push().translate(Math.cos(a) * d, 0, Math.sin(a) * d).rotateY(r.range(0, 6)).rotateZ(r.range(-0.5, 0.5)); lump(b, r, 5, k * 0.8, k, k * 0.55, 0.7, 0.2); b.pop(); } return b.build({ crease: 20 }); };
  return { lods: [make(3), make(2), make(1)], radius: s.size * 0.6, reach: s.size * 1.4, wrap: 0.05 };
};
const slab = (s) => {
  const make = (n) => { const r = new Rng(s.seed, 'slab'), b = new Mesher(), H = s.size, m = n > 1 ? 3 : 1;
    for (let q = 0; q < m; q++) {      // one sheet, and two that came after it and lean against it
      const h = H * [1, 0.72, 0.5][q], W = h * r.range(0.42, 0.62), D = H * 0.085, lean = [0.24, 0.5, 0.72][q] + r.range(-0.05, 0.05), k = n > 2 ? 9 : 4, L = n > 2 ? 5 : 1, edge = Array.from({ length: k + 1 }, (_, i) => [-W + 2 * W * i / k, h * (q & 1 ? 0.62 + 0.38 * i / k : 1 - 0.42 * i / k) * r.range(0.9, 1)]);
      b.push().translate((q - 0.5) * H * 0.13 * (q & 1 ? 1 : -1), 0, -q * H * 0.17).rotateY(r.range(-0.22, 0.22)).rotateX(-lean).rotateZ(r.range(-0.08, 0.08)); const y0 = -0.25 * h, face = (z, flip) => b.grid([edge.map(([x]) => [x, y0, z]), edge.map(([x, t]) => [x, t, z])], { flip, color: (u, v) => (v > 0.5 ? mix(MID, PALE, 0.35) : DEEP), mat: { gloss: 0.8, glow: 0.07 } }); face(D, false); face(-D, true);
      const rim = [[-W * 1.0, y0], ...edge, [W * 1.0, y0]]; for (let i = 0; i < rim.length - 1; i++) for (let l = 0; l < L; l++) { const z0 = D - 2 * D * l / L, z1 = D - 2 * D * (l + 1) / L, [x, y] = rim[i], [u, v] = rim[i + 1], c = l & 1 ? DEEP : l === 0 ? PALE : MID; b.paint(c, { gloss: 0.6, glow: 0.05 }); b.tri([x, y, z0], [u, v, z0], [u, v, z1], { color: c }); b.tri([x, y, z0], [u, v, z1], [x, y, z1], { color: c }); } b.pop();
    }
    if (n > 1) for (let i = 0; i < (n > 2 ? 7 : 3); i++) { const k = H * r.range(0.05, 0.14); b.push().translate(r.range(-0.6, 0.6) * H, 0, r.range(-0.3, 0.5) * H).rotateY(r.range(0, 6)); lump(b, r, 5, k, k, k * 0.7, 0.7, 0.2); b.pop(); } return b.build({ crease: 20 }); };
  return { lods: [make(3), make(2), make(1)], radius: s.size * 0.42, reach: s.size, wrap: 0.05, doubleSide: true };
};
const flower = (s) => {
  const make = (n) => { const r = new Rng(s.seed, 'frost'), b = new Mesher(), H = s.size, m = [3, 5, 12][n - 1]; b.paint(PALE, { gloss: 0.5, glow: 0.06 });
    for (let i = 0; i < m; i++) { const a = i * 2.4 + r.range(-0.3, 0.3), el = r.range(0.35, 1.25), L = H * r.range(0.75, 1.25) * (n < 3 ? 1.2 : 1), w = L * (n < 2 ? 0.34 : 0.13), c = Math.cos(a), t = Math.sin(a), ce = Math.cos(el), se = Math.sin(el), p = (u, v) => [c * ce * u - t * v, se * u + Math.abs(v) * 0.3, t * ce * u + c * v];
      b.tri(p(0, 0), p(L * 0.55, w), p(L, 0), { color: PALE }); b.tri(p(0, 0), p(L, 0), p(L * 0.55, -w), { color: MID }); if (n > 2) for (let q = 1; q < 5; q++) for (const g of [1, -1]) b.tri(p(L * q * 0.19, 0), p(L * (q * 0.19 + 0.2), g * w * 2.1 * (1 - q * 0.14)), p(L * (q * 0.19 + 0.09), 0), { color: PALE }); } return b.build({ crease: 10 }); };
  return { lods: [make(3), make(2), make(1)], radius: 0.05, reach: s.size * 1.3, wrap: 0.1, doubleSide: true };
};
export const relics = { iceBlock: block, iceSlab: slab, iceFlower: flower };
