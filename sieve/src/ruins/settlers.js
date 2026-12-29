// What lives on old walls: small buds in colonies, one colony above the other. By night they answer a light that comes near: the ones it
// falls on open, those beside them follow, and so it climbs; when the light has gone it takes them a while to forget.
//   settlers(k, n) -> [[x, y, z, i of the one it follows or -1]] | null      adds the buds to what k has drawn so far (near model only; parts that do not move)
//   new Answering(list)      .update(o, dt, t, player, night, glows)      o: the live place (F, pos, dist, radius, seen)
import { mix } from '../core/color.js';
import { norm, cross, clamp, TAU } from '../core/math.js';
import { toLocal, toWorld } from './parts.js';

export function settlers(k, n = 60) {
  if (!k.q) return null; const r = k.on('settlers'), b = k.b, P = b.pos, M = b.mat, F = [], out = []; let sum = 0;
  for (let f = 0; f < b.count; f += 3) { if ((b.bone && b.bone[f]) || M[f * 4] > 0.1) continue; const a = f * 3, u = [P[a + 3] - P[a], P[a + 4] - P[a + 1], P[a + 5] - P[a + 2]], v = [P[a + 6] - P[a], P[a + 7] - P[a + 1], P[a + 8] - P[a + 2]], c = cross(u, v), l = Math.hypot(...c); if (l < 0.6 || c[1] < l * -0.35 || c[1] > l * 0.8) continue; sum += l; F.push([a, u, v, c.map((x) => x / l), sum]); } if (F.length < 4) return null;
  const pick = () => { const x = r.next() * sum; let lo = 0, hi = F.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; F[m][4] < x ? (lo = m + 1) : (hi = m); } const [a, u, v, c] = F[lo]; let s = r.next(), t = r.next(); if (s + t > 1) { s = 1 - s; t = 1 - t; } return { p: [0, 1, 2].map((i) => P[a + i] + u[i] * s + v[i] * t), c }; }, over = (p) => p[1] - k.G(p[0], p[2]), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const all = Array.from({ length: 1400 }, pick).filter((q) => over(q.p) > 0.25), body = mix(mix(k.pal.leaf, k.pal.bone, 0.45), k.pal.accent2, 0.25), per = 10; let at = null;
  while (out.length < n && all.length) {
    let best = null, bs = 1e9; for (let i = 0; i < 50; i++) { const q = all[r.int(0, all.length - 1)], h = over(q.p), s = at ? Math.abs(far(q.p, at) - 6) + (q.p[1] > at[1] ? 0 : 2.5) : Math.abs(h - 1.6) * 2; if (s < bs) { bs = s; best = q; } } at = best.p; const near = all.filter((q) => far(q.p, at) < 3.6); let put = 0;
    for (const q of near) { if (put >= per || out.length >= n) break; if (out.some((o) => far(o, q.p) < 0.42)) continue; let from = -1, d = 16; out.forEach((o, i) => { const e = far(o, q.p); if (e < d) { d = e; from = i; } }); const s = r.range(0.07, 0.17), t = norm(cross(q.c, Math.abs(q.c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), w = cross(q.c, t), a0 = r.next() * TAU, ring = [0, 1, 2, 3].map((i) => { const a = a0 + i / 4 * TAU, x = Math.cos(a) * s * 0.62, y = Math.sin(a) * s * 0.62; return [0, 1, 2].map((e) => q.p[e] + t[e] * x + w[e] * y); }), tip = [0, 1, 2].map((e) => q.p[e] + q.c[e] * s * 1.5 + (e === 1 ? s * 0.3 : 0)); b.paint(k.tint(body, 0.04), { gloss: 0.3 }); for (let i = 0; i < 4; i++) b.tri(ring[i], ring[(i + 1) % 4], tip); out.push([...tip, from]); put++; }
    if (!put) break;
  }
  return out;
}

const _l = [0, 0, 0], _w = [0, 0, 0], REACH = 9;
export class Answering {
  constructor(list, color) { this.L = list; this.c = new Float32Array(list.length); this.color = color; this.on = false; }
  update(o, dt, t, player, night, G) {
    if (o.dist > o.radius + 90) { if (this.on) { this.c.fill(0); this.on = false; } return; } const lit = player.lamp > 0.3 ? player.lamp : 0; if (!lit && !this.on) return; toLocal(o.F, o.pos, player.pos, _l); const c = this.c, k = clamp(night, 0.1, 1) * o.seen; let any = false;
    for (let i = 0; i < c.length; i++) {
      const q = this.L[i], x = q[0] - _l[0], y = q[1] - _l[1] - 1.2, z = q[2] - _l[2], d = x * x + y * y + z * z, own = lit && d < REACH * REACH ? 1 : 0, by = q[3] >= 0 ? c[q[3]] * 0.985 - 0.015 : 0, want = Math.max(own, by), v = c[i] = c[i] + (want - c[i]) * Math.min(1, dt * (want > c[i] ? (own ? 2.4 : 2) : 0.16)); if (v < 0.03) continue; any = true;
      _w[0] = q[0]; _w[1] = q[1]; _w[2] = q[2]; G.add(toWorld(o.F, o.pos, _w, _w2), this.color, 0.3 + 0.16 * v, k * v * v * (0.8 + 0.35 * Math.sin(t * 1.1 + i * 0.9)));
    }
    this.on = any;
  }
}
const _w2 = [0, 0, 0];
