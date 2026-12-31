// The Heartwood: what is left of the innermost of the tree, hollow, as tall as a house. It is its last ring, and it was never finished: it climbs all the way round and then stops. One can walk in between its feet; the last leaf stands inside.
//   raise(b, r, at) -> { solids, lights, keep }      keep also carries what decor.js finds for the air of the place (live): beads, crust, fall      fx: none, the light in the trunk is drawn by live
import { mix, scale } from '../../../core/color.js';
import { clamp, lerp, smooth, TAU } from '../../../core/math.js';

const N = 108, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function raise(b, r, { H, R, k, hues, plan, stone }) {
  const keep = { beads: [], crust: [], fall: {} }; k.keep = keep; if (!plan.hall.shaft) return { keep }; const big = plan.hall.r > 13, c = plan.centre, solids = [];
  // where ways lead through it: it stands on feet between them
  const doors = []; for (const w of plan.ways) for (const [p, q] of [[w.a, w.b], [w.b, w.a]]) if (p === plan.hall) doors.push(Math.atan2(q.x - c.x, q.z - c.z));
  const half = 1.2 / R, top = Math.min(H * 0.46, big ? 12.5 : 5) * r.range(0.92, 1.08), open = (plan.entry?.t0 ?? 0) + r.range(-0.25, 0.25), s = r.sign(), whole = 0.86, wood = mix(stone, [0.40, 0.27, 0.16], 0.6), dark = scale(wood, 0.36), pale = mix(wood, [0.70, 0.62, 0.50], 0.6), amber = [0.98, 0.50, 0.12], cut = Array.from({ length: N + 1 }, () => r.next()), slow = (i, f, p) => 0.5 + 0.5 * Math.sin(i * f + p + 1.7 * Math.sin(i * f * 0.43 + p * 2)), ph = r.next() * 9;
  const at = (i) => { const u = i / N, a = open + s * (0.45 + u * (TAU - 0.9)), g = Math.min(...doors.map((d) => Math.abs(wrap(a - d)))) / half, low = g < 1.15 ? lerp(2.55, 3.35, Math.sqrt(Math.max(0, 1 - (g / 1.15) ** 2))) * (big ? 1 : 0.92) : -0.5, grown = smooth(0, 0.10, u) * lerp(1, 0.3, (u / whole) ** 1.5), hi = u > whole ? 0.5 + 0.3 * cut[i] : top * (grown + 0.05 * (cut[i] - 0.5) + 0.20 * slow(i, 0.62, ph) ** 4 - 0.05), q = R * (1 + 0.035 * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 13)) + (slow(i, 1.15, ph) - 0.5) * 0.26 + (cut[(i * 11) % N] - 0.5) * 0.09; return { a, u, low, hi: Math.max(hi, 0.3), q, X: Math.sin(a), Z: Math.cos(a), t: (big ? 0.42 : 0.3) * (0.75 + 0.5 * cut[(i * 7) % N]) }; };
  // over a wide door the ring can be worn through on both sides: what no foot carries has come down
  const P = Array.from({ length: N + 1 }, (_, i) => at(i)), stands = new Uint8Array(N + 1); for (let i = 1, from = 1; i <= N + 1; i++) if (i > N || Math.min(P[i - 1].hi - P[i - 1].low, P[i].hi - P[i].low) < 0.25) { let foot = 0; for (let j = from; j < i; j++) if (P[j - 1].low < 0 && P[j].low < 0) foot++; if (foot) stands.fill(1, from, i); from = i + 1; }
  const wall = (p, q, out) => { const rows = []; for (let j = 0; j <= 9; j++) rows.push([p, q].map((o) => { const v = j / 9, y = lerp(o.low, o.hi, v), d = o.q * (1 - 0.10 * (y / top) ** 2 + 0.018 * Math.sin(y * 1.3 + o.a * 3)) + (out ? o.t * (1.5 - 0.5 * Math.min(1, Math.max(0, y) / 1.4)) : 0); return [o.X * d, y, o.Z * d]; })); return rows; }, grain = (u, y, i, out) => { const g = cut[Math.floor(i) % N], d = Math.sin(y * 0.9 + g * 9) * 0.12; return mix(mix(dark, pale, clamp(0.75 * slow(i, 1.15, ph + 1) + 0.4 * (g - 0.3) + d, 0, 1)), wood, out ? 0.12 : 0.05); };
  b.paint(wood, { gloss: 0.12, ao: 1 }); let was = P[0]; for (let i = 1; i <= N; i++) {
    const p = was, q = P[i]; was = q; if (!stands[i]) continue; const flip = s > 0; const col = (out) => (u, v, P) => grain(u, P[1], i + (u > 0.5 ? 1 : 0), out), shade = (out) => (u, v, P) => ({ ao: clamp((out ? 0.72 : 0.5) + P[1] / top * 0.4, 0.4, 1), gloss: 0.12 });
    b.grid(wall(p, q, true), { flip: !flip, color: col(true), mat: shade(true) }); b.grid(wall(p, q, false), { flip, color: col(false), mat: shade(false) });
    const O = wall(p, q, true), I = wall(p, q, false), lid = (j, f) => b.grid([I[j], O[j]], { flip: f, color: (u, v) => mix(pale, dark, v * 0.7), mat: { ao: 1 } }); lid(9, !flip); if (p.low > 0) lid(0, flip);
    const side = (j, f) => b.grid(O.map((_, n) => [I[n][j], O[n][j]]), { flip: f, color: (u, v) => mix(dark, pale, Math.abs(Math.sin(u * 9))), mat: { ao: 0.9 } }); if (!stands[i - 1]) side(0, flip); if (i === N || !stands[i + 1]) side(1, !flip);
    // what stops the feet: only its own feet
    if (p.low < 0 && i % 2) solids.push([p.X * (p.q + p.t * 0.5), p.Z * (p.q + p.t * 0.5), p.t * 0.6 + 0.12, Math.max(0.6, p.hi)]);
  }
  // sap ran down inside it on the last day, and is still there
  for (let i = 0, n = big ? 9 : 4; i < n; i++) { const j = r.int(6, Math.round(N * 0.7)), o = P[j], y0 = Math.max(1.4, o.low + 0.5), y1 = lerp(y0, o.hi, r.range(0.35, 0.85)), l = r.range(0.25, 0.9); if (y1 < y0 + 0.3 || !stands[j]) continue; const d = (y) => o.q * (1 - 0.10 * (y / top) ** 2) - 0.03; b.paint(mix(amber, dark, 0.45), { gloss: 0.9, glow: 0.05 }).tube([y1 + l, y1 + l * 0.4, y1].map((y) => [o.X * d(y), y, o.Z * d(y)]), [0.02, 0.05, 0.10], { sides: 5 }); keep.beads.push(c.x + o.X * (d(y1) - 0.12), c.y + y1, c.z + o.Z * (d(y1) - 0.12), 0.16, r.next(), 0); }
  // and the stub in its middle, all that still stands of the first years
  for (let i = 0; i < 3; i++) b.paint(i & 1 ? wood : pale, { ao: 0.9 }).lathe([[1.0 - i * 0.3, -0.3], [0.98 - i * 0.3, 0.05 + i * 0.07], [i < 2 ? 0.55 - i * 0.3 : 0, 0.08 + i * 0.07]], { sides: 21, warp: (a, q, y) => [q * (1 + 0.05 * Math.sin(a * 3 + 1)), y], color: (u, v) => (v < 0.6 ? dark : i & 1 ? wood : pale) });
  return { solids, lights: [], keep };
}
export const fx = null;
