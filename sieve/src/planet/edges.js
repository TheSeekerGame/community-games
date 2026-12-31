// Where one thing turns into another. Plants of such places are laid by it in the workers (build.js _edge), and herds find their way to them (life/herd.js).
//   wood(d)   how much of a wood there is at a direction from the world's centre: 0 none, about 0.35 its rim, 1 its middle. A clearing is none
//   out(d)    the way out of the wood from there, as an angle for a plant's yaw, or null where it is even
//   down(..)  the same for anything else that falls: the angle at which a plant's own +z looks that way (gfx/materials.js PLACE_GLSL)
//   bed(d, alt) where in the beds painted on bare rock a point lies (planet/ground.js, `b`): whole numbers are the joints between two
import { noiseData } from '../gfx/noise-data.js';
import { biomeAt } from './biomes.js';
import { stand } from './stands.js';
let NOISE = null; const tex = (x, y, z) => {      // as the picture reads it: 64 points a side, over and over
  const N = NOISE || (NOISE = noiseData(64, true)), X = x * 64 - 0.5, Y = y * 64 - 0.5, Z = z * 64 - 0.5, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = X - i, v = Y - j, w = Z - k, g = (a, b, c) => N[((((k + c) & 63) * 64 + ((j + b) & 63)) * 64 + ((i + a) & 63)) * 2], l = (b, c) => g(0, b, c) * (1 - u) + g(1, b, c) * u;
  return ((l(0, 0) * (1 - v) + l(1, 0) * v) * (1 - w) + (l(0, 1) * (1 - v) + l(1, 1) * v) * w) / 255;
};
const S = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };

export class Edges {
  constructor(terrain, eco) { this.T = terrain; this.trees = eco.flora.filter((s) => s.role === 'tree' && s.veil < 0 && !s.niche.under); this.b = {}; this.s = { dens: 0, grow: 1 }; this.bio = this.trees.some((s) => s.bio); this.e = [0, 0, 0]; this.f = [0, 0, 0]; }
  // o: what terrain.sample said of the place, if it was asked: a wood ends where it is too dry, too wet or too high for its trees
  wood(x, y, z, o = null) {
    const T = this.T, R = T.R, X = x * R, Y = y * R, Z = z * R; let most = 0; const here = this.bio ? biomeAt(T, x, y, z, this.b).here : null;
    for (const s of this.trees) {
      const N = s.niche; if (N.law) { if (!s.bio[here] || s.per < 8 || (o && o.high > N.high[1])) continue; const w = stand(T, N.law, X, Y, Z, this.s).dens * Math.min(1, 0.5 + s.per / 40); if (w > most) most = w; continue; } if (o && (o.moist < N.wet[0] - 0.08 || o.moist > N.wet[1] || o.high > N.high[1])) continue;
      const w = S(N.patch - 0.1, N.patch + 0.34, T.M.fbm(X + (s.id % 9973), Y, Z + (s.id % 7919), N.scale, 2) * 0.9 + 0.5) * Math.min(1, 0.4 + s.per / 40); if (w <= most) continue;
      const k = s.id % 97, c = S(0.3, 0.46, T.M.n(X / 92 + k, Y / 92, Z / 92)) * S(0.25, 0.6, w); most = Math.max(most, w * (1 - c));      // clearings as build.js _wood has them
    }
    return most;
  }
  axes(x, y, z) { const e = this.e, f = this.f; let l; if (Math.abs(y) < 0.95) { l = Math.hypot(z, x); e[0] = z / l; e[1] = 0; e[2] = -x / l; } else { l = Math.hypot(z, y); e[0] = 0; e[1] = -z / l; e[2] = y / l; } f[0] = y * e[2] - z * e[1]; f[1] = z * e[0] - x * e[2]; f[2] = x * e[1] - y * e[0]; }
  // fn: what falls toward where it shall look; step: over how many meters it is asked
  down(x, y, z, step, fn) { this.axes(x, y, z); const { e, f } = this, k = step / this.T.R, a = fn(x, y, z), p = fn(x + e[0] * k, y + e[1] * k, z + e[2] * k) - a, q = fn(x + f[0] * k, y + f[1] * k, z + f[2] * k) - a; return p * p + q * q > 1e-7 ? Math.atan2(p, -q) : null; }
  bed(x, y, z, alt) { const r = (this.T.R + alt) / 512, K = this.T.land.rock, f = K?.kind === 'folds', h = (alt + (tex(x * r, y * r, z * r) - 0.5) * (f ? 130 : 16) + (tex(x * r * 3, y * r * 3, z * r * 3) - 0.5) * (f ? 22 : 5)) * (K ? K.thick : 1); return h * 0.33 + 0.9 * Math.sin(h * 0.21) + 0.5 * Math.sin(h * 0.083 + 1); }
  out(x, y, z) { return this.down(x, y, z, 9, (a, b, c) => this.wood(a, b, c)); }
}
