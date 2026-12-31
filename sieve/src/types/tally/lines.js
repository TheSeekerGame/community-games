// Where the lines of a Tally run: rings round one axis, the same distance apart everywhere, closing at two poles. skin.js asks the very same in its shader.
//   a: how many lines from the pole where the count began (0 .. count). A line lies at every whole number
//   32 lines and about 2 km along them are a field. In each field one line is out of step: it goes round a place where something lies (places)
// Pure, no THREE, no noise: only whole numbers and angles
export const FIELD = 32, POLE = 24;                            // lines in a field; how many lines each of the two great places takes
export const STRETCH = 80, SWERVE = 60;                        // meters: how far the odd line keeps aside, each way from the middle, and over how many it gets there and back
const TAU = Math.PI * 2;
export const hash = (f, j, seed) => { let h = Math.imul(f, 0x9E3779B1) ^ Math.imul(j, 0x85EBCA6B) ^ seed; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); return (h ^ (h >>> 15)) >>> 0; };
export const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };

export class Lines {
  constructor(R, own, g) {
    this.R = R; this.count = own.count; this.every = Math.PI * R / own.count; this.seed = own.seed | 0; this.g = g; this.aside = own.aside;
    const t = Math.abs(g[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], e = [g[1] * t[2] - g[2] * t[1], g[2] * t[0] - g[0] * t[2], g[0] * t[1] - g[1] * t[0]], l = Math.hypot(...e); this.e = e.map((v) => v / l); const q = this.e; this.f = [g[1] * q[2] - g[2] * q[1], g[2] * q[0] - g[0] * q[2], g[0] * q[1] - g[1] * q[0]];
    // how many fields lie side by side round the axis, for each ring of fields. 0 at both ends, where the great places are, and in a last ring that is not whole
    this.fields = Math.floor(own.count / FIELD); this.round = new Float32Array(96); for (let f = 1; f < this.fields; f++) if ((f + 1) * FIELD <= own.count - POLE - 2) this.round[f] = Math.max(1, Math.round(TAU * R * Math.sin((f + 0.5) * FIELD / own.count * Math.PI) / (FIELD * this.every)));
    this.a = this.az = this.ring = 0;                          // what at() found: lines from the pole, the angle round the axis 0..1, how far it is once round here (m)
    this.d = this.k = this.odd = this.along = 0;               // what near() found: meters to the middle of the nearest line, which line, meters to the place in this field, and meters along the line from it
  }
  at(x, y, z) {
    const { g, e, f, R } = this, c = x * g[0] + y * g[1] + z * g[2], u = x * e[0] + y * e[1] + z * e[2], v = x * f[0] + y * f[1] + z * f[2], s = Math.sqrt(u * u + v * v), q = Math.atan2(v, u) / TAU;
    this.a = Math.atan2(s, c) / Math.PI * this.count; this.az = q < 0 ? q + 1 : q; this.ring = TAU * R * s / Math.sqrt(s * s + c * c);
  }
  // the odd line of field (f, j): which it is, and where round the axis its place lies, 0..1 of the field
  near() {
    const a = this.a, k = Math.round(a); this.k = k; this.d = Math.abs(a - k) * this.every; this.odd = 1e9; const f = Math.floor(a / FIELD), M = this.round[f]; if (!M) return;
    const u = this.az * M, j = Math.min(M - 1, Math.floor(u)), h = hash(f, j, this.seed), o = f * FIELD + 7 + (h & 15), along = (u - j - 0.35 - 0.3 * ((h >>> 8 & 255) / 255)) * this.ring / M, off = Math.abs(a - o); this.along = along; this.odd = Math.hypot(off * this.every, along); if (off > 1.5) return;
    const D = (h >>> 16 & 1 ? 1 : -1) * this.aside * S(STRETCH + SWERVE, STRETCH, Math.abs(along)), d = Math.abs(a - o - D) * this.every; if (k === o) this.d = d; else if (d < this.d) { this.d = d; this.k = o; }
  }
  // the place in field (f, j): a unit direction, and its own number
  place(f, j) { const M = this.round[f] || 0; if (!M) return null; j = ((j % M) + M) % M; const h = hash(f, j, this.seed); return { f, j, h, dir: this.dir(f * FIELD + 7 + (h & 15), (j + 0.35 + 0.3 * ((h >>> 8 & 255) / 255)) / M) }; }
  dir(a, az) { const p = a / this.count * Math.PI, s = Math.sin(p), c = Math.cos(p), u = Math.cos(az * TAU) * s, v = Math.sin(az * TAU) * s; return [0, 1, 2].map((i) => this.g[i] * c + this.e[i] * u + this.f[i] * v); }
  // the places in the fields that a circle of m meters about dir touches, nearest first: [{ f, j, h, dir, d }]
  places(dir, m) {
    this.at(dir[0], dir[1], dir[2]); const { a, az } = this, out = [], w = m / this.every; for (let f = Math.max(0, Math.floor((a - w) / FIELD)); f <= Math.floor((a + w) / FIELD); f++) {
      const M = this.round[f]; if (!M) continue; const s = Math.sin(Math.max(1, Math.min(this.count - 1, a)) / this.count * Math.PI), n = Math.min(Math.floor(M / 2), Math.ceil(m / (TAU * this.R * s / M))), j0 = Math.floor(az * M);
      for (let j = j0 - n; j <= j0 + n; j++) { const p = this.place(f, j); if (out.some((q) => q.f === p.f && q.j === p.j)) continue; p.d = Math.hypot(p.dir[0] - dir[0], p.dir[1] - dir[1], p.dir[2] - dir[2]) * this.R; if (p.d <= m) out.push(p); }
    } return out.sort((p, q) => p.d - q.d);
  }
}
