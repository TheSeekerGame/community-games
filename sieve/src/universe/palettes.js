// What each nature looks like when it is a place: three moods apiece, muted, authored by eye.
// g0,g1 low and high ground; rock; sand; f0,f1 foliage; bark; accent (what glows); sky; fog; water.
import { hex, toLab, fromLab, shift } from '../core/color.js';
import { Rng } from '../core/hash.js';
import { lerp } from '../core/math.js';
const P = (g0, g1, rock, sand, f0, f1, bark, accent, sky, fog, water) => {
  const o = { g0, g1, rock, sand, f0, f1, bark, accent, sky, fog, water };
  for (const k in o) o[k] = hex(o[k]);
  return o;
};
export const PLACES = [
  [ // Still
    P('#6E7272', '#8F9494', '#4A4F55', '#A3A59F', '#5E6A66', '#87938C', '#3C3B3E', '#D6EDF5', '#8FA3B5', '#B9C3C8', '#2C3B45'),
    P('#9A9C96', '#C4C6C0', '#6C6E70', '#C9C7BC', '#4B5450', '#7C857C', '#2B2B2E', '#F5FAFD', '#A9B6BF', '#CFD5D6', '#47565C'),
    P('#3F464E', '#5C6670', '#2A2F36', '#6F777D', '#55605F', '#7A8A88', '#23262A', '#C2E3EE', '#6C7F92', '#8D9AA5', '#1B2730')],
  [ // Tide
    P('#3E5B57', '#5E7C72', '#38444B', '#9AA08C', '#2F5F5C', '#5D9384', '#2D3436', '#8FF0DC', '#6FA3B0', '#A9C6CB', '#114049'),
    P('#4A5A45', '#6C7B5A', '#3B4246', '#8E8B74', '#1F4A45', '#6B8F5E', '#33362F', '#7FE3F0', '#7C9FB5', '#B4C8CC', '#0F3540'),
    P('#2F4A50', '#4C6A6E', '#2B353B', '#7D8A88', '#2A5668', '#5A8FA0', '#262E33', '#9CF2FF', '#5C8494', '#93AFB8', '#0D2C3A')],
  [ // Ember
    P('#7A4A3A', '#9B6A4E', '#4B3A3A', '#B58C6E', '#A8503A', '#C97B52', '#3A2A2B', '#FFB08A', '#C79A86', '#D8B8A4', '#3B3440'),
    P('#5F5138', '#7D6A48', '#4A4340', '#A08D70', '#B5603A', '#C98350', '#C3BCB2', '#FFC9A0', '#A9B0B8', '#CDC4BA', '#2B3A42'),
    P('#5A4446', '#8A6A68', '#3A3034', '#A98A82', '#8E3F46', '#C27A72', '#30262A', '#FF9C8C', '#B58E94', '#D3B6B4', '#38303E')],
  [ // Haze
    P('#4C4559', '#6E6480', '#35323F', '#8C849A', '#5A4A72', '#8E78A8', '#2A2632', '#D3A8FF', '#8A82A6', '#B5AEC6', '#2A2840'),
    P('#5D5B66', '#7E7C88', '#403F49', '#A09FA8', '#4B5366', '#8C8AA6', '#2D2D36', '#C9C2FF', '#9A9BB0', '#C0C0CE', '#30344A'),
    P('#3B3040', '#5C4860', '#2A232F', '#7F6B80', '#6B3F5E', '#9C6A8C', '#241C28', '#FF9CD0', '#6F5C80', '#9D8AA6', '#251F36')],
  [ // Gale
    P('#A79E92', '#C3BBAF', '#77706C', '#CFC8BE', '#7F8676', '#A9AD98', '#6A6460', '#E9F7FF', '#9CC0D8', '#D5DEE2', '#3E6475'),
    P('#6F7A6C', '#97A090', '#565E62', '#ABAFA2', '#8C9678', '#B9BCA0', '#5A5A54', '#CFF3FF', '#86AECB', '#C5D6DE', '#2F5468'),
    P('#9C8782', '#BFABA4', '#6B5E60', '#D0BFB8', '#7A7F80', '#A7AEAE', '#5C5254', '#BFE8FF', '#A4B9D0', '#DAD5D6', '#40566C')],
  [ // Glass
    P('#7F97A8', '#B7CAD6', '#465A6C', '#A9BBC6', '#4F7C92', '#9CC9D8', '#3A4753', '#8FE8FF', '#5F93BE', '#B5D0DF', '#1B4560'),
    P('#23272E', '#3A424D', '#14171C', '#4B545E', '#2E4A5C', '#5FA0B5', '#171B21', '#66E0FF', '#3F5E7C', '#7D95A8', '#0A1C28'),
    P('#8FB0A8', '#C4DBD4', '#4C6664', '#B4CCC4', '#3F8078', '#9EE0CE', '#38504E', '#B5FFE8', '#7FB8B8', '#C2DEDB', '#1D4F55')],
  [ // Loam
    P('#49573D', '#6B7A4C', '#4A4640', '#7C7058', '#3F5C35', '#7E9A52', '#3B3128', '#C8F08A', '#9DB3A4', '#BCCBBB', '#26392F'),
    P('#5A4E45', '#7A6A5C', '#433C38', '#948472', '#A08C7C', '#C9B5A2', '#4A3D36', '#FFB4A0', '#A8A69A', '#C8C2B6', '#33352F'),
    P('#24382C', '#3B5338', '#2C302C', '#5C5F48', '#1F4A30', '#4F8248', '#2B261F', '#7CFFB2', '#6F9A8C', '#9DBDB0', '#10291F')],
  [ // Spark
    P('#3C424E', '#59616E', '#2A2D36', '#767A84', '#4C5A78', '#8FA6C8', '#22242C', '#C8E6FF', '#5C6C88', '#8F9BAE', '#16202E'),
    P('#35433F', '#566A62', '#2A3231', '#707F78', '#2F6658', '#7FC9A8', '#20292A', '#9CFFE0', '#6C8F90', '#A2BAB8', '#12292B'),
    P('#3A3550', '#5A5478', '#29263A', '#7A7494', '#4C4A9A', '#8E8CE0', '#211E30', '#B8B0FF', '#5E5C92', '#9694BC', '#1A1836')],
];
// The other ground: what lies in places over the first one, or shows through it (planet/ground.js). Two or three for each nature
export const OTHER = [
  ['#C6C9C2', '#2E3237', '#8A8478'], ['#24363D', '#BDB79E', '#6E8F86'], ['#3A2F33', '#B0905A', '#843D2E'], ['#B9B0C6', '#6F4C68', '#332D3E'],
  ['#D8D0C2', '#A67F52', '#5C6B70'], ['#D3E2E8', '#2B515C', '#7FA7B0'], ['#2C261F', '#66763E', '#97694B'], ['#1F232E', '#566B9A', '#4C8475'],
].map((l) => l.map(hex));

// The colours of a world with an idea (universe/idea.js tone). The natures give the hue of its ground and what glows; the idea says how dark the ground is, where the sky stands
// to it (the same hue, one beside it, or across from it), how much colour there is, and how what grows stands out. Few hues, far apart: ground, sky, and one more
const lch = (L, C, h) => { const k = C * (1 - 0.4 * Math.max(0, Math.cos(h + 0.35)) ** 4); return fromLab([L, k * Math.cos(h), k * Math.sin(h)]); }, hueOf = (c) => { const q = toLab(c); return Math.atan2(q[2], q[1]); }, away = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// (lch holds pink and magenta back, or worlds look like sweets.) No hue is forbidden but for a sky and fog of grass green, which look ill: those go on to sea green or to straw
const skyly = (h) => { h = ((h % 6.2832) + 6.2832) % 6.2832; return h > 1.75 && h < 2.85 ? (h < 2.2 ? 1.6 : 2.95) : h; };
export function dye(pal, idea, seed) {
  const r = new Rng(seed, 'dye'), { key, sky, vivid: v, life } = idea.tone, bare = idea.lack === 'colour', out = { ...pal }, side = r.sign();
  const hg = (r.chance(0.4) ? r.next() * 6.2832 : hueOf(pal.g1) + r.gauss() * 0.7), hs = skyly(sky === 'same' ? hg + r.gauss() * 0.3 : sky === 'beside' ? hg + side * r.range(0.9, 1.7) : hg + 3.1416 + r.gauss() * 0.5);
  const Lg = key === 'dark' ? r.range(0.23, 0.36) : key === 'mid' ? r.range(0.46, 0.6) : r.range(0.66, 0.78), Cg = lerp(0.014, key === 'pale' ? 0.07 : 0.095, v) * r.range(0.8, 1.15), h2 = hg + r.gauss() * 0.4 * (0.5 + v);
  out.g0 = lch(Lg, Cg, hg); out.g1 = lch(Lg + (key === 'pale' ? 0.07 : 0.11), Cg * 0.85, h2); const up = key === 'dark' && r.chance(0.35); out.rock = lch(up ? Lg + 0.26 : Lg - (key === 'pale' ? r.range(0.18, 0.42) : 0.12), Cg * (up ? 0.6 : 0.8), hg + side * r.range(0, 0.7)); out.sand = lch(Math.min(0.92, Lg + 0.16), Cg * 0.8, h2);
  // colour is spent once: one of the three (ground, air, growth) has it, another some, the last hardly any. Otherwise a world looks like a bag of sweets
  const [kg, ks, kf] = r.pick([[1.1, 0.7, 0.35], [1.1, 0.5, 0.6], [0.6, 1.1, 0.3], [0.4, 1.1, 0.6], [0.4, 0.7, 1], [0.6, 0.5, 1], [0.8, 0.8, 0.7]]); for (const k of ['g0', 'g1', 'rock', 'sand']) out[k] = shift(out[k], { c: lerp(kg, 1, 0.15) });
  // the third hue: as far as it can be from both ground and sky
  let h3 = 0, most = -1; for (let i = 0; i < 12; i++) { const h = i * 0.5236 + r.next() * 0.3, d = Math.min(away(h, hg), away(h, hs) * 1.1); if (d > most) { most = d; h3 = h; } }
  const Cs = lerp(0.035, 0.155, v) * r.range(0.8, 1.2) * ks; out.sky = lch(0.66, Cs, hs); out.fog = lch(key === 'dark' ? 0.66 : 0.76, Cs * r.range(0.45, 0.8), r.chance(0.5) ? hs : skyly(hs + side * r.range(0.5, 1.5)));
  const F = { dark: [0.2, 0.3, 0.035], pale: [0.7, 0.86, 0.045], loud: [0.5, 0.68, 0.145], kin: [Lg - 0.1, Lg + 0.12, Cg + 0.03] }[life], hf = life === 'loud' ? h3 : life === 'kin' ? hg + side * 0.5 : r.chance(0.5) ? h3 : hg, cf = F[2] * lerp(0.5, 1.1, v) * lerp(kf, 1, life === 'loud' ? 0 : 0.4);
  out.f0 = lch(F[0], cf, hf); out.f1 = lch(F[1], cf, hf + r.gauss() * 0.35); out.f2 = lch(life === 'dark' ? 0.62 : life === 'pale' ? 0.4 : 0.6, lerp(0.05, 0.12, v) * lerp(kf, 1, 0.2), life === 'loud' ? hf + side * 0.6 : h3); out.bark = lch(life === 'pale' ? 0.62 : life === 'dark' ? 0.16 : r.pick([0.2, 0.26, 0.7]), 0.02 + 0.02 * v, hf);
  out.water = lch(r.chance(0.2) ? r.range(0.5, 0.66) : r.range(0.16, 0.34), lerp(0.02, 0.075, v), r.chance(0.6) ? hs : h3);
  // what glows keeps the hue of the third nature, unless it would drown in the ground or the sky. Where all colour is missing it is the only one there is
  const ha = hueOf(pal.accent), q = toLab(pal.accent); out.accent = bare ? lch(0.72, 0.17, r.chance(0.6) ? r.range(0.2, 1) : r.next() * 6.2832) : Math.min(away(ha, hg), away(ha, hs)) < 0.45 ? lch(Math.max(0.78, q[0]), Math.max(0.12, Math.hypot(q[1], q[2])), h3) : pal.accent;
  { const q = new Rng(seed, 'snow'); out.snow = lch(q.range(0.7, 0.82), q.pick([0.012, 0.03, 0.045]), hs); }
  out.night = lch(0.6, lerp(0.03, 0.11, v), r.pick([hs, h3, hg, 4.4, r.next() * 6.2832]));      // what little light there is by night
  if (bare) for (const k of ['g0', 'g1', 'rock', 'sand', 'f0', 'f1', 'bark', 'sky', 'fog', 'water', 'night']) out[k] = shift(out[k], { c: 0.16 });
  return out;
}
// the second colour of the ground, kin to the first: lighter or darker, its hue at most a little further round
export function besides(c, ground, seed) { const r = new Rng(seed, 'besides'), g = toLab(ground), q = toLab(c), C = Math.hypot(g[1], g[2]); return lch(q[0], C * r.range(0.5, 1.2) + 0.008, hueOf(ground) + r.gauss() * 0.7); }
