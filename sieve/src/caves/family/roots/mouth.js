// The mouth: the stump of a great tree on the slope above it, and its roots, which come down on both sides like the fingers of a hand and hold the hole open. Before it lies a slice of the trunk, as tall as a man, with all its rings.
import { bezier } from '../../../gfx/kit.js';
import { mix, scale } from '../../../core/color.js';
import { lerp, TAU } from '../../../core/math.js';
export function stand({ k, b, r, H, solids, base, side, hues, lip, w0, h0 }) {
  const wood = mix(base, hues.wall, 0.55), dark = scale(wood, 0.5), pale = mix(wood, [0.56, 0.52, 0.45], 0.45), zs = lip + 5.6, xs = -side * r.range(0.4, 1.3), ys = Math.min(H(xs, zs), H(xs - 2, zs), H(xs + 2, zs), H(xs, zs + 2)), R = r.range(1.9, 2.3), top = r.range(6.5, 9.5), lean = -side * r.range(0.05, 0.10);
  const streak = (n) => (u, v) => mix(dark, pale, 0.5 + 0.5 * Math.sin(Math.round(u * n) * 2.4 + v * 1.5)), rag = Array.from({ length: 22 }, (_, i) => r.next() * (i % 3 ? 0.5 : 1.1));
  // the stump: hollow, grooved, broken high up on one side and lower on the other
  b.push().translate(xs, ys, zs).rotateZ(lean); const ring = (q, y, f) => Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU, g = 1 + (i & 1 ? 0.07 : -0.04) + 0.06 * Math.sin(a * 3 + 1), Y = f ? y * (0.72 + 0.20 * Math.sin(a + side) + 0.16 * rag[i]) : y; return [Math.sin(a) * q * g, Y, Math.cos(a) * q * g]; });
  b.paint(wood, { ao: 1 }).grid([ring(R * 1.75, -1.6), ring(R * 1.28, 0.7), ring(R, 2.4), ring(R * 0.93, top * 0.55), ring(R * 0.9, top, true)], { wrap: true, color: streak(22) }); b.grid([ring(R * 0.9, top, true), ring(R * 0.66, top * 0.97, true)], { wrap: true, color: pale }); b.grid([ring(R * 0.66, top * 0.97, true), ring(R * 0.6, 2)], { wrap: true, color: scale(dark, 0.6), mat: { ao: 0.3 } }); b.pop(); solids.push({ x: xs, z: zs, y0: ys - 3, y1: ys + top * 0.8, r: R * 1.1 });
  // the roots
  const root = (P, r0, r1, solid) => { const Q = P.length === 4 ? bezier(...P, 11) : P; b.paint(wood, { ao: 0.95 }).tube(Q, Q.map((_, i) => lerp(r0, r1, (i / (Q.length - 1)) ** 0.8) * (1 + 0.10 * Math.sin(i * 1.9 + r0 * 9))), { sides: 9, color: (u, v) => mix(dark, pale, 0.5 + 0.5 * Math.sin(Math.round(u * 9) * 2.4)) }); if (solid) for (const [x, y, z] of Q) if (y - r1 < H(x, z) + 1.6) solids.push({ x, z, y0: y - 4, y1: y + r0 * 0.6, r: r0 * 0.8 }); };
  const g = (x, z, h) => [x, H(x, z) + h, z]; for (const s of [-1, 1]) {
    const a = w0 + 1.55, l = r.range(0.92, 1.1); root([[xs + s * R * 0.6, ys + 1.0, zs - 0.4], g(s * (a + 1.6), lip + 2.2, 3.4 * l), g(s * (a + 0.5), lip - 3.5, 2.1), g(s * (a + 1.5) , -7.5 * l, -1.1)], 1.1, 0.38, true); root([[xs + s * R * 0.9, ys + 0.6, zs + 0.3], g(s * (a + 5.2), lip + 3.6, 2.6 * l), g(s * (a + 4.6), lip - 2, 1.5), g(s * (a + 6.4), -3.5 * l, -0.9)], 0.8, 0.22, true);
    root([[xs + s * R * 0.9, ys + 0.3, zs + 0.8], g(s * (a + 6), lip + 6, 1.3), g(s * (a + 7), lip + 4, 0.6), g(s * (a + 9), lip + 2, -0.5)], 0.5, 0.16, false);
  }
  // one that lies over the mouth and has broken off in front of it
  { const y = -0.27 * lip + h0 + 1.5, x = side * r.range(0.3, 1.2); root([[xs, ys + 1.2, zs - R * 0.7], [x * 0.5, Math.max(ys + 1.4, y + 2), lip + 2], [x, y + 1.6, lip - 0.4], [x + side * 0.8, y + 0.1, lip - 2.4]], 0.72, 0.4, false); }
  // the slice
  { const s = side, x = s * (w0 + 4.9), z = -5.5, y = H(x, z), q = r.range(1.25, 1.6), n = 9, P = [[q * 0.98, 0], [q * 1.03, 0.16], [q, 0.36]]; for (let i = 1; i <= n; i++) P.push([q * (1 - i / n), 0.36 + (i & 1 ? 0.02 : 0)]); b.push().translate(x, y + q * 0.72, z).rotateY(Math.atan2(-x, -14 - z)).rotateX(1.57 - 0.32).translate(0, -0.18, 0); b.paint(wood, { ao: 1 }).lathe(P, { sides: 20, warp: (a, w, h) => [w * (1 + 0.05 * Math.sin(a * 3 + 2) + 0.03 * Math.sin(a * 7)), h], color: (u, v) => { const j = Math.round(v * (P.length - 1)); return j < 3 ? dark : j & 1 ? mix(dark, wood, 0.4) : pale; } }); b.lathe([[0, 0], [q * 0.98, 0]], { sides: 20, color: dark }); b.pop(); solids.push({ x, z, y0: y - 1, y1: y + q * 1.6, r: q * 0.75 }); }
  for (let i = 0; i < 5; i++) { const s = i & 1 ? 1 : -1, x = s * (w0 + r.range(1.5, 6)), z = r.range(-9, -2), l = r.range(0.4, 1.1), yaw = r.next() * TAU, c = Math.cos(yaw), e = Math.sin(yaw); root([g(x - e * l, z - c * l, 0.05), g(x, z, 0.16 + l * 0.12), g(x + e * l, z + c * l, 0.02)], 0.16 * l + 0.06, 0.05, false); } void k;
}
