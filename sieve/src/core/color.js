// Colour. Author in sRGB hex; light in linear. Mix in OKLab so blends stay clean.
// A colour in the game is a plain array [r, g, b], linear, unless a name says otherwise.

const s2l = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const l2s = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function hex(h) {                                       // '#rrggbb' -> linear [r,g,b]
  const n = typeof h === 'number' ? h : parseInt(h.slice(1), 16);
  return [s2l(((n >> 16) & 255) / 255), s2l(((n >> 8) & 255) / 255), s2l((n & 255) / 255)];
}
export const toHex = (c) => '#' + c.map((v) => Math.round(clamp01(l2s(Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('');
export const css = toHex;

export function toLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
export function mix(a, b, t) {                                  // OKLab blend of two linear colours
  const A = toLab(a), B = toLab(b);
  return fromLab([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}
export function blend(colors, weights) {                        // OKLab weighted mean
  let L = 0, a = 0, b = 0, w = 0;
  colors.forEach((c, i) => { const q = toLab(c), k = weights[i]; L += q[0] * k; a += q[1] * k; b += q[2] * k; w += k; });
  return fromLab([L / w, a / w, b / w]);
}
// shift lightness (add), chroma (multiply), hue (radians, add), in OKLCH
export function shift(c, { l = 0, c: k = 1, h = 0 } = {}) {
  const q = toLab(c), C = Math.hypot(q[1], q[2]) * k, H = Math.atan2(q[2], q[1]) + h;
  return fromLab([clamp01(q[0] + l), C * Math.cos(H), C * Math.sin(H)]);
}
// the plain word for a colour, one of twelve, as a child would say it. Names are made with it (essence/names.js)
export function colorWord(c) {
  const [L, a, b] = toLab(c), C = Math.hypot(a, b), h = (Math.atan2(b, a) * 57.2958 + 360) % 360;
  if (L < 0.24 || (L < 0.32 && C < 0.04)) return 'Black'; if (C < 0.028 || (L > 0.9 && C < 0.05)) return L > 0.8 ? 'White' : 'Gray';
  if (h < 10 || h >= 340) return L > 0.62 || (C > 0.13 && L > 0.5) ? 'Pink' : C < 0.09 ? 'Purple' : 'Red'; if (h < 46) return L > 0.74 ? (h > 30 && C > 0.06 ? 'Orange' : 'Pink') : C < 0.08 ? 'Brown' : 'Red';
  if (h < 76) return L < 0.62 || (C < 0.08 && L < 0.78) ? 'Brown' : C < 0.04 ? 'White' : C < 0.08 && h > 70 ? 'Yellow' : 'Orange'; if (h < 110) return L < 0.6 ? 'Brown' : 'Yellow';
  if (h < 188) return 'Green'; if (h < 288) return 'Blue'; return L > 0.72 && h > 325 ? 'Pink' : 'Purple';
}
export const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// The Seeker's own colours that hold everywhere, whatever the world.
export const INK = {
  gold: hex('#B9A87B'), goldDark: hex('#8E8062'), goldDeep: hex('#6B6258'), shadow: hex('#0F0E16'),
  hull0: hex('#14171C'), hull1: hex('#1B1F25'), hull2: hex('#262B32'), hull3: hex('#3F4D5B'), hull4: hex('#4F5D73'),
  bone: hex('#C2C9C9'), pale: hex('#D6EDF5'), core: hex('#91CBDE'), mint: hex('#ABE3D9'), warm: hex('#FFB877'),
  void: hex('#07080C'),
};
