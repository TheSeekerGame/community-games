// The picture buffer: the whole game is drawn here at its internal resolution and then
// scaled up by a whole number. Pixels are 32-bit ABGR, exactly what ImageData holds.
// No antialiasing anywhere: every drawing call writes whole pixels.
import { T } from '../tuning.js';

export function makeFb(w, h) {
  const buf = new ArrayBuffer(w * h * 4);
  return { w, h, px: new Uint32Array(buf), bytes: new Uint8ClampedArray(buf) };
}

// '#RRGGBB' → pixel value
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0xFF000000 | ((n & 0xFF) << 16) | (n & 0xFF00) | (n >>> 16)) >>> 0;
}

const cache = new Map();
export function col(hex) {
  let c = cache.get(hex);
  if (c === undefined) { c = rgb(hex); cache.set(hex, c); }
  return c;
}

// Blend of two pixel values: t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  const ch = (s) => Math.round(((a >>> s) & 255) * (1 - t) + ((b >>> s) & 255) * t) << s;
  return (0xFF000000 | ch(16) | ch(8) | ch(0)) >>> 0;
}

// A small hash for textures that must not flicker: same input, same value.
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function clear(fb, c) { fb.px.fill(c); }

export function pset(fb, x, y, c) {
  if (x >= 0 && y >= 0 && x < fb.w && y < fb.h) fb.px[y * fb.w + x] = c;
}

export function rect(fb, x, y, w, h, c) {
  const x0 = Math.max(0, x), x1 = Math.min(fb.w, x + w), y0 = Math.max(0, y), y1 = Math.min(fb.h, y + h);
  if (x1 <= x0) return;
  for (let j = y0; j < y1; j++) fb.px.fill(c, j * fb.w + x0, j * fb.w + x1);
}

export function blit(fb, sp, x, y, flip = false) {
  for (let j = 0; j < sp.h; j++) {
    const yy = y + j;
    if (yy < 0 || yy >= fb.h) continue;
    for (let i = 0; i < sp.w; i++) {
      const c = sp.px[j * sp.w + (flip ? sp.w - 1 - i : i)], xx = x + i;
      if (c && xx >= 0 && xx < fb.w) fb.px[yy * fb.w + xx] = c;
    }
  }
}

// The sprite turned by angle a around its anchor (ax, ay); the anchor sits at (cx, cy).
// Every screen pixel looks up its source pixel (inverse mapping, nearest neighbour).
export function blitRot(fb, sp, cx, cy, a, ax, ay, flip = false) {
  const c = Math.cos(a), s = Math.sin(a);
  const reach = Math.ceil(Math.hypot(Math.max(ax, sp.w - ax), Math.max(ay, sp.h - ay)));
  const x0 = Math.max(0, Math.floor(cx - reach)), x1 = Math.min(fb.w - 1, Math.ceil(cx + reach));
  const y0 = Math.max(0, Math.floor(cy - reach)), y1 = Math.min(fb.h - 1, Math.ceil(cy + reach));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    let u = Math.floor(dx * c + dy * s + ax);
    const v = Math.floor(-dx * s + dy * c + ay);
    if (u < 0 || v < 0 || u >= sp.w || v >= sp.h) continue;
    if (flip) u = sp.w - 1 - u;
    const color = sp.px[v * sp.w + u];
    if (color) fb.px[y * fb.w + x] = color;
  }
}

// A rectangle turned by angle a, drawn pixel by pixel at its true angle.
// shade(lx, ly, edge) returns the colour for the block-local point (lx, ly); edge is 1 where
// the pixel above on screen is outside (lit rim), 2 where the pixel below is outside, else 0.
// Rims therefore follow the screen, not the block.
export function rotRect(fb, cx, cy, hw, hh, a, shade) {
  const c = Math.cos(a), s = Math.sin(a);
  const ex = Math.abs(hw * c) + Math.abs(hh * s), ey = Math.abs(hw * s) + Math.abs(hh * c);
  const x0 = Math.max(0, Math.floor(cx - ex)), x1 = Math.min(fb.w - 1, Math.ceil(cx + ex));
  const y0 = Math.max(0, Math.floor(cy - ey)), y1 = Math.min(fb.h - 1, Math.ceil(cy + ey));
  const inside = (lx, ly) => lx >= -hw && lx < hw && ly >= -hh && ly < hh;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    const lx = dx * c + dy * s, ly = -dx * s + dy * c;
    if (!inside(lx, ly)) continue;
    const edge = !inside(lx - s, ly - c) ? 1 : !inside(lx + s, ly + c) ? 2 : 0;
    const color = shade(lx, ly, edge);
    if (color) fb.px[y * fb.w + x] = color;
  }
}

// Whole-number scale in device pixels. The view is 180 px wide and 300 to 400 px high.
export function fitView(devW, devH) {
  const scale = Math.max(1, Math.floor(Math.min(devW / T.VIEW_W, devH / T.VIEW_MIN_H)));
  const h = Math.max(T.VIEW_MIN_H, Math.min(T.VIEW_MAX_H, Math.floor(devH / scale)));
  return { scale, w: T.VIEW_W, h };
}

// Where the game's picture and the backdrop around it go in a window of devW × devH device
// pixels. The picture sits in the middle, at (gx, gy). The backdrop covers the whole window
// with pixels of the same size on the same grid: it is w × h picture pixels, begins at (x, y)
// (at or just outside the window's edge), and the game's picture begins at (left, top) in it.
export function fitWindow(devW, devH, view) {
  const s = view.scale, gx = Math.max(0, Math.floor((devW - view.w * s) / 2)), gy = Math.max(0, Math.floor((devH - view.h * s) / 2));
  const left = Math.ceil(gx / s), top = Math.ceil(gy / s);
  const w = left + view.w + Math.max(0, Math.ceil((devW - gx - view.w * s) / s)), h = top + view.h + Math.max(0, Math.ceil((devH - gy - view.h * s) / s));
  return { gx, gy, left, top, w, h, x: gx - left * s, y: gy - top * s };
}

// A one pixel line between two whole-numbered points (Bresenham).
export function line(fb, x0, y0, x1, y1, c) {
  if (![x0, y0, x1, y1].every(Number.isFinite)) return;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    pset(fb, x0, y0, c);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// Mixes an area towards a colour: t = 0 leaves it, t = 1 fills it.
export function veil(fb, x, y, w, h, c, t) {
  const x0 = Math.max(0, x), x1 = Math.min(fb.w, x + w), y0 = Math.max(0, y), y1 = Math.min(fb.h, y + h);
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) fb.px[j * fb.w + i] = mix(fb.px[j * fb.w + i], c, t);
}
