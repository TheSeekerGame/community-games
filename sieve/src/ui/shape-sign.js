// The shape of a beast as a small picture, taken from the very body it has: so that one form is told from another at a glance.
//   shapePix(form, world) -> Pix 22 by 22, from the side, in the colours of its hide and its glow      shapeIcon(form, world, k) -> canvas, k times as large
import { planOf, lay } from '../life/creature-lay.js';
import { finer, ramp, pick, FINE } from './pix.js';
import { shift, toLab } from '../core/color.js';

const SIDE = 22, made = new Map(); FINE.look(() => made.clear());
export function shapePix(form, world) {
  const s = form.spec, id = s.seed; if (made.has(id)) return made.get(id); const P = finer(SIDE, SIDE, 7), N = P.w, fine = N > SIDE; try {
    const g = lay(planOf(s, world), true), V = g.attributes.position.array, I = g.index.array, own = (c, l) => ramp(shift(c, { l: Math.max(0, l - toLab(c)[0]), c: 1.1 }), { hi: 0.7 }), R = own(s.colors.glow || s.colors.body || [0.7, 0.7, 0.7], 0.66); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    // seen a little from the front, so that what stands beside each other does not fall into one
    const C = Math.cos(0.45), S = Math.sin(0.45), X = (i) => V[i * 3 + 2] * C + V[i * 3] * S, Y = (i) => V[i * 3 + 1], Z = (i) => V[i * 3] * C - V[i * 3 + 2] * S; for (let i = 0; i < V.length / 3; i++) { const x = X(i), y = Y(i); if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
    const k = (N - 3 * P.s) / Math.max(a1 - a0, b1 - b0, 1e-3), ox = (N - 1 - (a1 - a0) * k) / 2, oy = (N - 1 + (b1 - b0) * k) / 2, D = new Float32Array(N * N).fill(-1e9);
    for (let t = 0; t < I.length; t += 3) {
      const q = [I[t], I[t + 1], I[t + 2]].map((i) => [(X(i) - a0) * k + ox, oy - (Y(i) - b0) * k, Z(i)]), [A, B, E] = q, ux = B[0] - A[0], uy = B[1] - A[1], uz = (B[2] - A[2]) * k, vx = E[0] - A[0], vy = E[1] - A[1], vz = (E[2] - A[2]) * k; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; if (nz < 0) { nx = -nx; ny = -ny; } nx /= l; ny /= l; const lum = 2.1 - ny * 1.9 - nx * 0.8, c = fine ? pick(R, lum / 4, 0, 0) : R[Math.max(0, Math.min(4, Math.round(lum)))], n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy), Math.hypot(vx, vy), Math.hypot(ux - vx, uy - vy)) * 1.4));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const x = Math.round(A[0] + (ux * u + vx * v) / n), y = Math.round(A[1] + (uy * u + vy * v) / n), z = A[2] + ((B[2] - A[2]) * u + (E[2] - A[2]) * v) / n, o = y * N + x; if (x >= 0 && y >= 0 && x < N && y < N && z > D[o]) { D[o] = z; P.set(x, y, c); } }
    }
    g.dispose?.();
  } catch (e) { console.error('shape:', e); } made.set(id, P); return P;
}
export const shapeIcon = (form, world, k = 1) => (k === 1 ? shapePix(form, world) : shapePix(form, world).big(k)).canvas();
