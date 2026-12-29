// The inside of one cave, for feet and eyes: the same grid its skin was drawn from. Positions are the world's own ([x, y, z] from its centre).
//   const H = new Hollow(cave, R)      cave: what build.js made
//   H.holds(p)          does this place belong to the cave? In it, or on the ground right at its mouth
//   H.room(p)           meters to the nearest rock, below 0 in it          H.way(p) -> meters to the open sky along the air, 0 outside
//   H.ground(p, out)    the floor under p: out.alt (over the sphere), out.normal
//   H.push(p, r, eye, who)   out of the walls. true if the head has met the ceiling. who: keeps the last good place (foot) and way (was) of whoever it is; without one, the player's
//   H.free(a, b, more)  how much of the way from a to b is clear of rock, 0..1      H.sees(a, b) nothing between them
import { clamp } from '../core/math.js';
import { sampler, FINE } from './build.js';
import { frameOf, ZONE, ZONE_Z } from './plan.js';

export const EDGE = ZONE - 1.2;                                 // where the ground outside takes over, its own hole begins a little further in
const HEAD = 1.72, l = [0, 0, 0], q = [0, 0, 0], m = [0, 0, 0], w = [0, 0, 0];
export class Hollow {
  constructor(cave, R) {
    this.c = cave; this.R = R; this.F = frameOf(cave.site, R); this.d = sampler(cave.grid, 1 / FINE, -8); this.w = sampler(cave.way, 1, 0); const g = cave.grid; this.foot = null; this.solids = cave.solids || []; this.big = this.solids.find((o) => o.big);      // big: the centre of a great hall, too wide for the eye to be behind it
   
    const x = g.x0 + g.nx * g.s / 2, y = g.y0 + g.ny * g.s / 2, z = g.z0 + g.nz * g.s / 2; this.mid = this.F.out(x, y, z); this.r = Math.hypot(g.nx, g.ny, g.nz) * g.s / 2; this.mouth = this.F.out(0, 0, ZONE_Z); this.alt = cave.site.alt;
  }
  zone(p) { const a = this.F.in(p, l), h = Math.hypot(a[0], a[2] - ZONE_Z); return h < EDGE && Math.abs(a[1]) < 14 ? h : -1; }
  holds(p) { const x = p[0] - this.mid[0], y = p[1] - this.mid[1], z = p[2] - this.mid[2]; if (x * x + y * y + z * z > this.r * this.r) return false; if (this.zone(p) >= 0) return true; const deep = this.over(l[0], l[2]) - l[1]; return deep > 1 && this.d(l[0], l[1], l[2]) > (deep > 6 ? -2.5 : -0.9); }      // far down there is nothing else to belong to: one long step into a sharp edge must not end in the rock
  // how high the hill is over there
  over(x, z) { const g = this.c.land, a = clamp((x - g.x0) / g.s, 0, g.nx - 1.001), b = clamp((z - g.z0) / g.s, 0, g.nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, h = g.h, n = j * g.nx + i; return (h[n] * (1 - u) + h[n + 1] * u) * (1 - v) + (h[n + g.nx] * (1 - u) + h[n + g.nx + 1] * u) * v; }
  room(p) { const a = this.F.in(p, l); return this.d(a[0], a[1], a[2]); }
  way(p, who = this) { const a = this.F.in(p, l), v = this.w(a[0], a[1], a[2]); return v > 400 ? who.was || 0 : (who.was = v); }
  // straight down from a step's height over p
  under(x, y, z) {
    const D = this.d; let h = y + 0.62, d = D(x, h, z); if (d <= 0) { h = y + 0.3; d = D(x, h, z); if (d <= 0) { for (h = y + 0.1; h < y + 2.4; h += 0.15) if ((d = D(x, h, z)) > 0) break; if (d <= 0) return y; } }
    for (let k = 0; k < 400; k++) { const s = clamp(d * 0.7, 0.05, 1.2), n = h - s, e = D(x, n, z); if (e <= 0) return n + s * (-e) / (d - e || 1); h = n; d = e; } return h;
  }
  ground(p, out) {
    const a = this.F.in(p, q), x = a[0], z = a[2], h = this.under(x, a[1], z), D = this.d, e = 0.42, y = h, gx = D(x + e, y, z) - D(x - e, y, z), gy = D(x, y + e, z) - D(x, y - e, z), gz = D(x, y, z + e) - D(x, y, z - e), n = Math.hypot(gx, gy, gz) || 1, F = this.F;
    out.alt = h + this.alt; for (let i = 0; i < 3; i++) out.normal[i] = (F.X[i] * gx + F.U[i] * gy + F.Z[i] * gz) / n; return out;
  }
  push(p, r, eye = false, who = this) {
    const F = this.F, D = this.d, a = F.in(p, m), y0 = a[1]; let moved = false, hit = false;
    if (eye) { for (let k = 0; k < 3; k++) { const d = D(a[0], a[1], a[2]); if (d >= r) break; this._up(a, r - d, true); moved = true; } if (moved) F.out(a[0], a[1], a[2], p); return false; }
    r *= this._tight(a, r, who);
    for (let turn = 0; turn < 4; turn++) { let any = false; for (const [h, k] of BODY) { const y = a[1] + h, d = D(a[0], y, a[2]); if (d >= r * k) continue; const e = 0.35, gx = D(a[0] + e, y, a[2]) - D(a[0] - e, y, a[2]), gy = D(a[0], y + e, a[2]) - D(a[0], y - e, a[2]), gz = D(a[0], y, a[2] + e) - D(a[0], y, a[2] - e), n = Math.hypot(gx, gy, gz) || 1, s = Math.hypot(gx, gz) / n; if (s < 0.45 || gy / n > 0.6) continue;      /* a slope one walks up is no wall */ const by = Math.min(0.5, (r * k - d) / Math.max(0.6, s)); a[0] += gx / n / s * by; a[2] += gz / n / s * by; any = moved = true; } if (!any) break; }
    for (const s of this.solids) { if (y0 > s.y1 || y0 + 1.6 < s.y0) continue; const dx = a[0] - s.x, dz = a[2] - s.z, R = s.r + r * 0.8, d = Math.hypot(dx, dz); if (d < R && d > 1e-4) { a[0] += dx / d * (R - d); a[2] += dz / d * (R - d); moved = true; } }
    if (D(a[0], a[1] + 0.35, a[2]) < 0) { const f = this.under(a[0], a[1], a[2]); if (a[1] < f - 0.25 && f - a[1] < 1.4) { a[1] = f - 0.25; moved = true; } }      // jumping up a slope: the feet do not go through it
    const over = D(a[0], a[1] + HEAD, a[2]); if (over < 0.06) { const f = this.under(a[0], a[1], a[2]); if (a[1] > f + 0.02) { a[1] = Math.max(f, a[1] + Math.min(0, over - 0.06)); hit = moved = true; } }
    // the last place one stood well: if all else fails, back to it
    if (D(a[0], a[1] + 0.95, a[2]) < 0.02 || (a[1] < y0 + 0.02 && D(a[0], this.under(a[0], a[1], a[2]) + 0.95, a[2]) < 0.04)) { const o = who.foot; if (o) { a[0] = o[0]; a[1] = Math.max(o[1], Math.min(a[1], o[1] + 0.4)); a[2] = o[2]; moved = true; } } else if (D(a[0], a[1] + 0.95, a[2]) > 0.2 && D(a[0], a[1] + 1.5, a[2]) > 0.05) { const o = who.foot || (who.foot = [0, 0, 0]); o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; }
    if (moved) F.out(a[0], a[1], a[2], p); return hit;
  }
  // stone breaks as it likes, and leaves clefts one can slip into and not out of. Whoever is at one place, against rock, with no way open on any side, gets thin enough to squeeze through until they are out
  _tight(a, r, who) {
    const o = who.tight || (who.tight = { x: a[0], z: a[2], n: 0, on: false }), D = this.d; if (Math.hypot(a[0] - o.x, a[2] - o.z) > 0.9) { o.x = a[0]; o.z = a[2]; o.n = 0; o.on = false; } if (o.on) return 0.4; if (D(a[0], a[1] + 1.1, a[2]) > r * 1.6 || ++o.n < 24) return 1; o.n = 0;
    for (let i = 0; i < 12; i++) { const x = a[0] + Math.sin(i * 0.5236) * 0.9, z = a[2] + Math.cos(i * 0.5236) * 0.9, f = this.under(x, a[1], z); if (Math.abs(f - a[1]) < 0.6 && D(x, f + 1.1, z) > r && D(x, f + 0.6, z) > r * 0.8) return 1; } o.on = true; return 0.4;
  }
  _up(a, by) { const D = this.d, e = 0.35, x = D(a[0] + e, a[1], a[2]) - D(a[0] - e, a[1], a[2]), y = D(a[0], a[1] + e, a[2]) - D(a[0], a[1] - e, a[2]), z = D(a[0], a[1], a[2] + e) - D(a[0], a[1], a[2] - e), n = Math.hypot(x, y, z) || 1; a[0] += x / n * by; a[1] += y / n * by; a[2] += z / n * by; }
  free(a, b, more = 0) {
    const A = this.F.in(a, q), x = A[0], y = A[1], z = A[2], B = this.F.in(b, w), dx = B[0] - x, dy = B[1] - y, dz = B[2] - z, L = Math.hypot(dx, dy, dz); if (L < 1e-3) return 1; let t = 0; const D = this.d;
    // for the eye: rock that comes near the way takes some of it off before it is in the way, so that no corner makes the eye jump. Always the same points of it, for the same reason
    if (more > 0) { let c = 1; for (let k = 1; k <= 26 && c > 0; k++) { const f = k / 26, X = x + dx * f, Y = y + dy * f, Z = z + dz * f; let d = D(X, Y, Z); if (this.big) { const o = this.big; d = Math.min(d, Math.max(Math.hypot(X - o.x, Z - o.z) - o.r + 0.35, Y - o.y1)); } const s = clamp((d - more * 0.45) / (more * 1.1), 0, 1), b = f - 1 / 26; if (s < 1) c = Math.min(c, b + (1 - b) * s); } return c; }
    for (let k = 0; k < 90 && t < L; k++) { const f = t / L, d = D(x + dx * f, y + dy * f, z + dz * f) - more; if (d < 0) return clamp((t + d) / L, 0, 1); t += Math.max(0.09, d * 0.8); } return 1;
  }
  sees(a, b) { return this.free(a, b, 0) >= 1; }
  // how much of the day is left here: 1 outside, going down with every step in
  day(p) { return Math.exp(-this.way(p) / 6.5); }
}
const BODY = [[0.6, 0.8], [1.1, 1], [1.58, 0.85]];
