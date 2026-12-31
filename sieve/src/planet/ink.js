// The colours of a map: a world's own hues, but set apart from each other, so that sea and land, low and high, woods, ranges and snow are told apart at a glance.
// The globe on the map (space/bodymap.js inkRows) and the map of the ground (mapper.js) both paint with it. What one flies toward and walks on keeps its true colours. Pure.
//   const I = new Ink(world)
//   I.at(o, T, x, y, z, coat) -> how much of it is water 0..1      o: what T.sample(x, y, z) gave. The colour is then in I.r I.g I.b, linear.
//        coat: null, or { low, high, leaf, much } the colours of the region it lies in (planet/coats.js), set apart in the same way
import { toLab, fromLab } from '../core/color.js';

const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), apart = (a, b) => { const x = toLab(a), y = toLab(b); return Math.hypot(x[0] - y[0], 1.6 * (x[1] - y[1]), 1.6 * (x[2] - y[2])); };
// its hue at another lightness: chroma times c, but at least c0 and at most c1
const tone = (q, l, c = 1.3, c0 = 0, c1 = 0.15) => { const [, a, b] = toLab(q), C = Math.hypot(a, b) || 1e-6, k = clamp(C * c, Math.min(c0, C * 4), c1) / C; return fromLab([clamp(l, 0.04, 0.97), a * k, b * k]); };
const light = (q) => toLab(q)[0], WHITE = [0.86, 0.92, 0.97];
export class Ink {
  constructor(world) {
    const p = world.pal, k = world.kind, land = k === 'land', mean = (light(p.g0) + light(p.g1)) / 2, at = land ? clamp(0.64 + (mean - 0.6) * 0.65, 0.58, 0.77) : k === 'dark' ? 0.3 : k === 'moon' ? clamp(mean + 0.04, 0.42, 0.62) : 0.88; this.kind = k; this.world = world; this.r = this.g = this.b = 0; this.memo = new Map(); this.mid = at; this.mean = mean;
    const span = k === 'dark' ? 0.07 : land ? 0.075 : k === 'moon' ? 0.13 : 0.06; this.low = tone(p.g0, at - span, 1.35, 0.03); this.high = tone(p.g1, at + span, 1.2, 0.02); this.rock = tone(p.rock, land ? at - 0.2 : at - 0.14, 1.1, 0.012); this.peak = tone(p.g1, Math.min(0.9, at + 0.2), 0.7); this.other = tone(p.g2, land && world.land.own ? light(p.g2) : light(p.g2) < mean ? at - 0.17 : at + 0.16, 1.5, 0.03);
    this.leaf = [p.f0, p.f1].map((f, i) => { let l = clamp(light(f), 0.42, 0.58) - i * 0.02, q = tone(f, l, 1.35, 0.05); for (let n = 0; n < 8 && apart(q, this.low) < 0.15; n++) q = tone(f, (l -= 0.018), 1.45, 0.06); return q; }); this.sand = tone(p.sand, clamp(at + 0.2, 0.72, 0.88), 0.9);
    // the sea: always darker than the land, and with a colour. Where it would have the land's own hue it goes toward blue
    let w = p.water; if (land && apart(tone(w, at, 1.2, 0.045), this.low) < 0.07) { const [l, a, b] = toLab(w); w = fromLab([l, a * 0.3 - 0.02, b * 0.3 - 0.055]); } this.pale = k === 'silent' || k === 'one'; this.deep = this.pale ? tone(p.water, 0.52, 1.6) : tone(w, clamp(light(p.water) - 0.12, 0.17, 0.27), 1.4, 0.05, 0.09); this.shelf = this.pale ? tone(p.water, 0.62) : tone(w, clamp(at - 0.24, 0.36, 0.45), 1.5, 0.065, 0.11);
    this.snow = tone(p.snow, 0.93, 1.2, 0, 0.05); this.sheet = world.land.mirror < 0.5 ? tone(p.water, 0.16) : tone(w, 0.6, 1.3, 0.05);      // a pool of oil is black
    this.sea = world.land.sea; this.line = world.land.snow; this.skin = !!world.land.skin?.kind; this.top = 260;
  }
  _put(q, t) { if (t <= 0) return; this.r += (q[0] - this.r) * t; this.g += (q[1] - this.g) * t; this.b += (q[2] - this.b) * t; }
  // the colours of a region, moved to where the map's own land lies. Kept for each of them; on a border, where they are mixed anew, worked out each time
  _coat(c) { const f = (q, d) => { const l = light(q); return tone(q, this.mid + clamp((l - this.mean) * 1.25 + d, -0.24, 0.22), 1.35, 0.025); }; let m = this.memo.get(c.low); if (!m || m.v !== c.low[0] + c.high[1]) { m = { v: c.low[0] + c.high[1], low: f(c.low, -0.03), high: f(c.high, 0.03), leaf: c.leaf ? f(c.leaf, -0.06) : null, much: c.much }; if (this.memo.size > 64) this.memo.clear(); this.memo.set(c.low, m); } return m; }
  at(o, T, x, y, z, coat = null) {
    const W = this.world, sea = this.sea, above = sea === null ? 99 : o.alt - sea, wet = sea === null ? 0 : this.pale ? S(0.12, -0.12, above) : S(2, -4, above), c = coat && this._coat(coat); if (wet >= 1 && !W.land.cap) return this._sea(above);
    const up = S(0.04, 0.8, o.high), lo = c ? c.low : this.low, hi = c ? c.high : this.high; this.r = lo[0]; this.g = lo[1]; this.b = lo[2]; this._put(hi, clamp(up * 0.85 + (o.patch - 0.5) * 0.3 + 0.12, 0, 1));
    if (this.kind === 'land') { this._put(this.sand, S(0.34, 0.05, o.moist) * 0.4 * (c ? 0.4 : 1)); if (c) { if (c.leaf) this._put(c.leaf, o.veg * c.much * 0.9); } else this._put(this.leaf[o.patch > 0.5 ? 1 : 0], S(0.18, 0.75, o.veg) * (0.35 + 0.5 * S(0.25, 0.65, o.moist))); }
    if (this.skin) this._put(this.other, T.shows(x, y, z) * (this.kind === 'moon' ? 0.9 : 0.8)); this._put(this.rock, S(0.15, 0.7, o.mount) * 0.62); this._put(this.peak, S(0.5, 0.95, o.high) * S(0.2, 0.7, o.mount) * 0.6);
    if (W.land.sheet !== undefined) this._put(this.sheet, S(1.2, 0, o.alt - W.land.sheet) * 0.75); if (sea !== null) this._put(this.sand, S(20, 3, above) * 0.75);
    if (this.kind === 'land') this._put(this.snow, S(this.line - 50, this.line + 70, o.alt - (sea ?? 0) - (o.patch - 0.5) * 160) * (0.95 - 0.42 * S(0.62, 0.22, o.moist * 0.6 + o.high * 0.5) - 0.2 * S(0.2, 0.7, o.mount)));      // thinner where it is dry and on steep ranges, so that a white world has regions too
    if (wet > 0) { const r = this.r, g = this.g, b = this.b; this._sea(above); this.r = r + (this.r - r) * wet; this.g = g + (this.g - g) * wet; this.b = b + (this.b - b) * wet; }
    if (W.land.cap) this._put(this.snow, S(0.42, 0.56, T.cap(x, y, z)) * (0.95 - wet * 0.25)); return wet;
  }
  // three steps of depth, soft between them, so that shelves and basins have a shape
  _sea(above) { const d = -above, k = this.pale ? S(0, 1.2, d) : 0.42 * S(6, 22, d) + 0.33 * S(48, 78, d) + 0.25 * S(120, 210, d); this.r = this.shelf[0]; this.g = this.shelf[1]; this.b = this.shelf[2]; this._put(this.deep, k); return 1; }
}
