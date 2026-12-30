// The colours of what lives on a new world, out of its premise (universe/idea.js tone) and its palette (universe/palettes.js dye): what grows, the livery its animals share, and what gives light. Each world has one bright thing,
// spent once: the growth, or the animals, or the lights; the others are calm, near the ground, white or like ink.
//   tintsOf(w) -> { spend 'growth' | 'beasts' | 'light' | 'none', glow, A, B: two pairs { a, b, bark, glow }, livery { tone, top, inside, mark, kind, k, scale } }
// The livery lies on the species (spec.livery, essence/cast.js), because a worker cannot know which worlds are new; anyone may wear it, beasts too: life/coat.js coatOf and creature-plan.js coat read it.
import { Rng } from '../core/hash.js';
import { mix, shift, toLab, fromLab } from '../core/color.js';
const TAU = Math.PI * 2, hueOf = (c) => { const q = toLab(c); return Math.atan2(q[2], q[1]); }, lightOf = (c) => toLab(c)[0], strongOf = (c) => { const q = toLab(c); return Math.hypot(q[1], q[2]); }, away = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// pink and magenta are held back, or it looks like sweets
export const lch = (L, C, h) => { const k = C * (1 - 0.35 * Math.max(0, Math.cos(h + 0.35)) ** 4); return fromLab([Math.min(0.95, Math.max(0.08, L)), k * Math.cos(h), k * Math.sin(h)]); };
// a hue far from those given. Sea green and pale cyan are what everything had before: they are drawn seldom
const TEAL = (h) => away(h, 3.4) < 0.8;
function hueFrom(r, far) { let best = 0, most = -1; for (let i = 0; i < 9; i++) { const h = r.next() * TAU, d = Math.min(1.3, ...far.map((x) => away(h, x))) + r.next() * 0.35 - (TEAL(h) ? 0.75 : 0); if (d > most) { most = d; best = h; } } return best; }
export function tintsOf(w) {
  const r = new Rng(w.seed, 'tints'), p = w.pal, I = w.idea, tone = I?.tone, vivid = tone?.vivid ?? 0.5, Lg = lightOf(p.g0), hg = hueOf(p.g0), hs = hueOf(p.sky), rich = Math.max(strongOf(p.g0), strongOf(p.sky) * 0.8), bare = I?.lack === 'colour';
  const spend = tone?.life === 'loud' ? (r.chance(0.8) ? 'growth' : 'beasts') : ['beasts', 'light', 'growth', 'none'][r.weighted([1.2, 1, 0.5, bare ? 0 : 0.35])], S = 0.65 + 0.5 * vivid;
  const h1 = hueFrom(r, [hg, hs]), ha = hueOf(p.accent), hl = spend === 'light' || !TEAL(ha) ? (TEAL(ha) ? h1 : ha) : spend === 'growth' || spend === 'beasts' ? h1 : hg;
  // what gives light: full where it is the bright thing, else a pale one, nearly white or like embers
  const glow = spend === 'light' ? lch(0.78, 0.15 * S, hl) : r.chance(0.4) ? lch(0.9, 0.03, hl) : lch(0.72, 0.085, hl);
  // growth: dark on pale ground or pale on dark, or near it but of another hue
  const off = (l, d) => (Math.abs(l - Lg) < d ? (Lg > 0.5 ? Lg - d : Lg + d) : l), hf = spend === 'growth' ? h1 : hueOf(p.f0), cf = spend === 'growth' ? r.range(0.11, 0.15) * S : Math.min(0.075, Math.max(rich > 0.06 ? 0.02 : 0.042, strongOf(p.f0) * 0.8)), h = TEAL(hf) && spend !== 'growth' ? hg + r.sign() * r.range(0.6, 1.5) : hf;
  const la = off(spend === 'growth' ? r.range(0.42, 0.6) : lightOf(p.f0), 0.15), lb = off(Math.min(0.88, la + r.range(0.08, 0.2)), 0.1), pale = r.chance(0.3), C2 = cf * r.pick([0.35, 0.7, 1]), h2 = h + r.sign() * r.range(0.5, 1.3), dim = bare ? 0.3 : 1;
  const A = { a: lch(la, cf * dim, h), b: lch(lb, cf * dim * 1.1, h + r.gauss() * 0.25), bark: lch(pale ? 0.74 : r.range(0.2, 0.42), Math.max(0.018, cf * r.pick([0.25, 0.6])) * dim, h + r.gauss() * 0.3), glow }, B = { a: lch(off(1 - la * 0.8, 0.13), C2 * dim, h2), b: lch(off(1.06 - la * 0.75, 0.1), C2 * dim, h2 + 0.2), bark: lch(pale ? 0.3 : 0.6, 0.02, h2), glow };
  return { spend, glow, A, B, livery: liveryOf(r, p, spend, glow, h1, [h, hg, hs], Lg, S) };
}
// white, ink, dust, or the one full colour of the world; back and joints alike or of the other kind; what is turned from the light may be lit
function liveryOf(r, p, spend, glow, h1, far, Lg, S) {
  const loud = spend === 'beasts', how = loud ? 2 : r.weighted([1.3, 1.2, 0, 1.2, 1]), a = loud ? h1 : r.chance(0.6) ? far[1] : hueFrom(r, far); let l = [r.range(0.84, 0.92), r.range(0.13, 0.2), r.range(0.5, 0.66), r.range(0.62, 0.74), r.range(0.28, 0.38)][how]; if (Math.abs(l - Lg) < 0.13) l = Lg > 0.5 ? Lg - 0.22 : Lg + 0.24;
  const v = [0.012, 0.018, r.range(0.12, 0.16) * S, 0.045, 0.05][how], dark = l > 0.5 ? r.range(0.12, 0.26) : r.range(0.76, 0.9), split = r.chance(0.5), tone = lch(l, v, a), other = lch(r.chance(0.65) ? dark : l * 0.7 + 0.16, loud ? 0.02 : r.pick([0.015, 0.04, 0.07]), loud ? far[1] : a + r.sign() * r.range(0.5, 2)), lit = r.chance(0.3);
  return { tone, top: split ? other : shift(tone, { l: -0.12 }), inside: lit ? mix(glow, tone, 0.25) : split ? shift(tone, { l: 0.05 }) : lch(Math.min(0.9, l + 0.14), v * 0.5, a), mark: other, kind: r.int(0, 7), k: r.pick([0.1, 0.45, 0.8, 1]), scale: r.pick([0.5, 1, 1.9]) };
}
