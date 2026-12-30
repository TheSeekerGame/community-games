// The pattern in which the life of a world grows, where it has one (essence/order.js: spec.niche.sow = { kind, axis, gap, cell, arms, id }). A place somebody drew by lot is moved to the nearest place of the
// pattern, or let go. Whole worlds are covered without a seam: rows and grids run about an axis of the world, figures lie in squares of the sphere's six faces.
//   rows, grid    lines side by side; and with even steps along them        rings, spiral, rays   figures about a middle        stripes   winding bands with bare ground between
//   steps   along lines of one height      heaps   a crowd, tall in the middle      hollows   a round clearing with one large one in it       apart   each far from all others
//   const S = new Sowing(terrain); S.set(spec) -> how many to try on a hectare; S.at(d, h) -> how large it grows there (0: nothing), d moved; S.high(alt) -> false where steps have none
import { faceOf, dirOf } from './cube.js';
import { hash2, hash4, unit } from '../core/hash.js';
const TAU = Math.PI * 2, STEP = { tree: [1.15, 12.5, 34], giant: [2.4, 90, 190], shrub: [2.6, 2.6, 7], flower: [3, 1.2, 4] };
// one of these to every so many squares of its step; and how often it is tried, so that few places stay empty
const ROOM = { rows: 1.6, grid: 2.25, rings: 1.24, spiral: 1.24, rays: 1.1, stripes: 0.8, steps: 0.7, heaps: 0.7, hollows: 1.3, apart: 4.4 }, TRIES = { stripes: 1, steps: 1, heaps: 1 };
const most = (s) => (s.role === 'flower' ? 1500 : s.role === 'shrub' ? 210 : s.role === 'tree' ? 110 : 1e9);
const stepOf = (s) => { const [k, a, b] = STEP[s.role] || STEP.shrub; return Math.min(b, Math.max(a, s.size * k)) * s.niche.sow.gap; };
// how many of it stand on a hectare of the pattern
export const densityOf = (s) => Math.min(most(s), 1e4 / (stepOf(s) ** 2 * ROOM[s.niche.sow.kind]));
export class Sowing {
  constructor(T) { this.T = T; this.f = [0, 0, 0]; this.c = [0, 0, 0]; this.e = [0, 0, 0]; this.n = [0, 0, 0]; this.seen = new Set(); }
  set(s) {
    const W = this.W = s.niche.sow; this.w = stepOf(s); const w = this.w; this.seen.clear(); this.role = s.role; this.snaps = W.kind !== 'stripes' && W.kind !== 'steps' && W.kind !== 'heaps'; this.sc = W.cell * (s.role === 'giant' ? 5 : s.role === 'flower' ? 0.28 : s.role === 'shrub' ? 0.5 : 1); this.tall = Math.min(26, 7 + w * 0.5); this.id = W.id;
    const A = W.axis, l = Math.hypot(A[0], A[2]) || 1; this.B = [A[2] / l, 0, -A[0] / l]; this.C = [A[1] * this.B[2], A[2] * this.B[0] - A[0] * this.B[2], -A[1] * this.B[0]]; return densityOf(s) * (TRIES[W.kind] || 2.6);
  }
  // true once for each place of the pattern
  once(a, b) { const k = a * 1048576 + b; if (this.seen.has(k)) return false; this.seen.add(k); return true; }
  high(alt) { if (this.W.kind !== 'steps') return true; const v = alt / this.tall; return v - Math.floor(v) < 0.2; }
  at(d, h) {
    const W = this.W, R = this.T.R, w = this.w, K = W.kind, jit = (k) => (unit(hash2(h, k)) - 0.5) * 0.16 * w; if (K === 'steps') return 1;
    if (K === 'stripes') { const v = this.T.M.fbm(d[0] * R + this.id, d[1] * R, d[2] * R, this.sc * 1.3, 2) * this.sc * 1.3 / Math.max(9, w * 1.25) * 0.5, u = Math.abs(v - Math.floor(v) - 0.5); return u < 0.17 ? 1.15 - u * 2 : 0; }
    if (K === 'rows' || K === 'grid' || K === 'apart') {
      const A = W.axis, B = this.B, C = this.C, a = d[0] * A[0] + d[1] * A[1] + d[2] * A[2], b = d[0] * B[0] + d[1] * B[1] + d[2] * B[2], c = d[0] * C[0] + d[1] * C[1] + d[2] * C[2], far = K === 'apart' ? 2.1 : K === 'rows' ? 2 : 1.5, i = Math.round(Math.asin(Math.max(-1, Math.min(1, a))) * R / (w * far)), th = i * w * far / R, n = Math.max(3, Math.round(TAU * Math.cos(th) * R / (w * (K === 'rows' ? 0.8 : far)))), off = i & 1 ? 0.5 : 0, j = Math.round((Math.atan2(c, b) / TAU) * n - off); if (!this.once(i + 524288, j + 524288)) return 0;
      const hh = hash4(i, j, this.id, 7), k = K === 'apart' ? 0.7 * w * far : 0.12 * w, t = th + (unit(hh) - 0.5) * k / R, p = ((j + off) / n) * TAU + (unit(hash2(hh, 3)) - 0.5) * k / (R * Math.max(0.05, Math.cos(t))), ct = Math.cos(t), st = Math.sin(t), cp = Math.cos(p) * ct, sp = Math.sin(p) * ct; for (let q = 0; q < 3; q++) d[q] = A[q] * st + B[q] * cp + C[q] * sp; if (W.beat) return 0.45 + 0.85 * W.beat[(((K === 'grid' ? i + j : i) % W.beat.length) + W.beat.length) % W.beat.length]; return K === 'apart' ? 0.7 + 0.9 * unit(hash2(hh, 5)) : i % 5 === 0 ? 1.3 : 0.95;
    }
    const m = Math.max(2, Math.round(Math.PI / 2 * R / this.sc)), F = faceOf(d, this.f), x = Math.min(m - 1, Math.floor((F[1] + 1) / 2 * m)), y = Math.min(m - 1, Math.floor((F[2] + 1) / 2 * m)), q = hash4(F[0], x, y, this.id), c = dirOf(F[0], (x + 0.44 + 0.12 * unit(q)) / m * 2 - 1, (y + 0.44 + 0.12 * unit(hash2(q, 2))) / m * 2 - 1, this.c), e = this.e, n = this.n;
    let l; if (Math.abs(c[1]) < 0.95) { l = Math.hypot(c[2], c[0]); e[0] = c[2] / l; e[1] = 0; e[2] = -c[0] / l; } else { l = Math.hypot(c[2], c[1]); e[0] = 0; e[1] = -c[2] / l; e[2] = c[1] / l; } n[0] = c[1] * e[2] - c[2] * e[1]; n[1] = c[2] * e[0] - c[0] * e[2]; n[2] = c[0] * e[1] - c[1] * e[0];
    let u = 0, v = 0; for (let i = 0; i < 3; i++) { u += (d[i] - c[i]) * e[i] * R; v += (d[i] - c[i]) * n[i] * R; } let r = Math.hypot(u, v), a = Math.atan2(v, u), size = 1; const most = this.sc * 0.42 * (0.62 + 0.5 * unit(hash2(q, 4)));
    if (K === 'heaps') { const k = r / (most * 0.8); return k > 1 || unit(hash2(h, 31)) > 1.15 - k ? 0 : 1.75 - 1.35 * k; }
    if (K === 'hollows') { const hole = most * 0.66; if (r > hole) return r < hole + w * 1.4 ? 1.25 : 0.95; if (r > hole * 0.6 || !this.once(q % 1000003, 1)) return 0; r = 0; size = 2.1; }
    else {
      if (r > most) return 0; const w1 = w * (K === 'rays' ? 0.95 : 1.55);
      if (K === 'rays') { const k = 5 + (W.arms * 2 + q % 3) % 9, j = Math.round(a / TAU * k), i = Math.round(r / w1); if (i < 2 && (j || i)) return 0; a = j / k * TAU + (W.arms & 1 ? r / most * 1.1 : 0); r = i * w1; }
      else { const arms = K === 'spiral' ? 1 + (W.arms % 3) : 0; let i = Math.round(r / w1 - arms * a / TAU), n1 = Math.max(1, Math.round(TAU * Math.max(0, (i + arms * a / TAU)) * w1 / (w * 0.8))); a = Math.round(a / TAU * n1) / n1 * TAU; r = Math.max(0, (i + arms * a / TAU) * w1); if (K === 'rings' && i === 0) { a = 0; size = 1.7; } }
      size *= W.beat ? 0.45 + 0.85 * W.beat[Math.round(r / w1) % W.beat.length] : W.arms > 3 ? 1.25 - 0.7 * r / most : 0.7 + 0.6 * r / most; if (!this.once((q % 1000003) * 512 + Math.round(r / w * 2), Math.round(((a + TAU * 2) % TAU) * r / w * 2.2))) return 0;
    }
    u = Math.cos(a) * r + (r ? jit(21) : 0); v = Math.sin(a) * r + (r ? jit(22) : 0); let z = 0; for (let i = 0; i < 3; i++) { d[i] = c[i] + (e[i] * u + n[i] * v) / R; z += d[i] * d[i]; } z = Math.sqrt(z); for (let i = 0; i < 3; i++) d[i] /= z; return size;
  }
}
