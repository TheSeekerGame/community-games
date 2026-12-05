// The open sky of the frozen world: dusk or night, stars, and curtains of northern light.
// Seen at the top of every Surface stage, where the shaft opens, and in the intro. Picture
// only. Everything hangs on a frame count (12 a second): the same frame draws the same sky.
import { col, mix, hash2 } from './fb.js';
import { blend } from './ornament.js';

// From the upper edge down to the horizon.
export const DUSK = ['#1C2740', '#2C3D58', '#48607A'];        // above a Surface stage: the rocks must stay readable
export const NIGHT = ['#05070F', '#0C1424', '#1B3040'];       // in the intro
export const AURORA = ['#ABE3D9', '#6FCBB9', '#9A82BE'];      // the foot of a curtain, its body, its fringe

const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const wave = (x, t, k) => Math.sin(x * 0.045 + t * 0.35 + k * 2.1) * 9 + Math.sin(x * 0.11 - t * 0.22 + k) * 4;

// How strongly the northern light stands in column x of curtain k at time t (seconds), 0 to 1:
// folds that wander slowly sideways, with rays in them.
export function curtain(x, t, k) {
  const fold = 0.5 + 0.5 * Math.sin(x * 0.07 + t * 0.5 + k * 1.3), ray = 0.6 + 0.4 * Math.sin(x * 0.9 + t * 1.7 + k * 4);
  return smooth(fold * 1.2 - 0.15) * ray;
}

// Draws the sky into the columns x0 to x1 (exclusive) and the rows y0 to y1 (exclusive; y1 is
// the horizon). a: how much of it is there (below 1 it is laid over what is there). tones:
// DUSK or NIGHT. light: how strong the northern light is, 0 to 1. shift: stars and curtains
// move by so many pixels (a camera that climbs).
export function drawSky(fb, x0, x1, y0, y1, frame, { a = 1, tones = DUSK, light = 1, shift = 0 } = {}) {
  if (a <= 0 || y1 <= y0) return;
  const t = frame / 12, [top, mid, low] = tones.map(col), span = y1 - y0, [foot, body, fringe] = AURORA.map(col);
  x0 = Math.max(0, x0); x1 = Math.min(fb.w, x1);
  for (let y = Math.max(0, y0); y < Math.min(fb.h, y1); y++) {
    const u = (y - y0) / span, c = u < 0.55 ? mix(top, mid, u / 0.55) : mix(mid, low, (u - 0.55) / 0.45);
    for (let x = x0; x < x1; x++) { const i = y * fb.w + x; fb.px[i] = a >= 1 ? c : mix(fb.px[i], c, a); }
  }
  // stars: one in a quarter of the cells, each resting now and then; fewer towards the horizon
  const cell = 11, sy = Math.floor(shift * 0.3);
  for (let cy = Math.floor((y0 + sy) / cell) - 1; cy <= Math.floor((y1 + sy) / cell); cy++) for (let cx = Math.floor(x0 / cell); cx <= Math.floor(x1 / cell); cx++) {
    const h = hash2(cx * 3 + 1, cy * 5 + 2);
    if (h % 4) continue;
    const x = cx * cell + (h >>> 4) % cell, y = cy * cell + (h >>> 9) % cell - sy;
    if (x < x0 || x >= x1 || y < y0 || y >= y1 - 6) continue;
    const rest = ((h >>> 14) + frame) % 40 < 5, far = 1 - (y - y0) / span;
    blend(fb, x, y, col((h >>> 20) % 5 ? '#C4CED4' : '#F5FAFD'), a * (rest ? 0.25 : 0.4 + 0.5 * far));
  }
  if (light <= 0) return;
  // the northern light: three curtains, each a line that waves, with rays that stand up from it
  for (let k = 0; k < 3; k++) {
    const base = y0 + span * (0.42 + 0.16 * k), tall = span * (0.34 - 0.05 * k);
    for (let x = x0; x < x1; x++) {
      const s = curtain(x + shift * 0.2, t, k) * light * a;
      if (s <= 0.02) continue;
      const yb = Math.round(base + wave(x, t, k)), n = Math.round(tall * (0.55 + 0.45 * Math.sin(x * 0.19 + k * 2 + t * 0.4)));
      for (let d = 0; d < n; d++) {
        const y = yb - d;
        if (y < y0 || y >= y1) continue;
        const v = d / n, c = v < 0.18 ? mix(foot, body, v / 0.18) : mix(body, fringe, (v - 0.18) / 0.82);
        blend(fb, x, y, c, Math.min(1, s * (d < 2 ? 0.5 : 0.34 * (1 - v) * (1 - v))));
      }
    }
  }
}
