// What was frozen into the sheet, as a shadow: how far each place is from its outline. It had almost finished turning round. Pure.
//   bodyOf(seed, n = 160) -> Uint8Array n x n: 128 its outline, below it inside, 1/8 of the half width of the hall for 64 steps. +v is the way its neck goes
import { Rng } from '../../../core/hash.js';
import { clamp, lerp } from '../../../core/math.js';

export const WIDE = 1.35;      // the picture goes this much farther out than the hall
const SPINE = [[0, 1.5, 0.11], [0.02, 1.12, 0.085], [-0.10, 0.82, 0.075], [-0.30, 0.56, 0.09], [-0.44, 0.22, 0.15], [-0.38, -0.16, 0.185], [-0.08, -0.42, 0.15], [0.32, -0.42, 0.09], [0.60, -0.16, 0.055], [0.66, 0.22, 0.035], [0.48, 0.54, 0.02], [0.18, 0.60, 0.006]];
export function bodyOf(seed, n = 160) {
  const r = new Rng(seed, 'body in the ice'), flip = r.sign(), P = SPINE.map(([x, y, w], i) => [flip * (x + (i > 1 ? r.range(-0.05, 0.05) : 0)), y + (i > 1 ? r.range(-0.05, 0.05) : 0), w * r.range(0.9, 1.1)]), L = [], seg = (a, b) => L.push([...a, ...b]), at = (t) => { const i = Math.min(P.length - 2, t | 0), f = t - i; return [0, 1, 2].map((k) => lerp(P[i][k], P[i + 1][k], f)); };
  for (let t = 0; t < P.length - 1; t += 0.5) seg(at(t), at(Math.min(P.length - 1, t + 0.5)));
  // its arms: long ones, each ending in a hand that is open
  for (const [t, side, l] of [[3.5, 1, 0.55], [4.5, 1, 0.72], [5.8, 1, 0.62], [4.0, -1, 0.56], [5.5, -1, 0.5]]) {
    const [x, y, w] = at(t), [u, v] = at(t + 0.4), k = Math.hypot(u - x, v - y) || 1, a = Math.atan2(-(u - x) / k, (v - y) / k) + (side * flip > 0 ? Math.PI : 0) + r.range(-0.35, 0.35), bend = r.range(-0.9, 0.9), m = [x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55, w * 0.26], e = [m[0] + Math.cos(a + bend) * l * 0.45, m[1] + Math.sin(a + bend) * l * 0.45, w * 0.17]; seg([x, y, w * 0.6], m); seg(m, e);
    for (let i = -2; i <= 2; i++) { const b = a + bend + i * 0.34 + r.range(-0.08, 0.08), q = l * r.range(0.2, 0.34); seg(e, [e[0] + Math.cos(b) * q, e[1] + Math.sin(b) * q, 0.006]); }
  }
  const o = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n * 2 - 1) * WIDE, y = ((j + 0.5) / n * 2 - 1) * WIDE; let m = 9; for (const [ax, ay, aw, bx, by, bw] of L) { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - lerp(aw, bw, t); if (d < m) m = d; } o[j * n + i] = clamp(128 + m * 512, 0, 255); }
  return o;
}
