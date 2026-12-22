// A tiny pixel painter for the interface: small RGBA rasters, drawn one interface pixel at a
// time and shown at a whole-number scale (class "px"), so nothing in the interface is finer
// or coarser than the picture behind it. Colours here are sRGB [r,g,b] 0..255.
import { toHex, mix as mixLin, hex as hexLin } from '../core/color.js';

export const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((v) => (v + 0.5) / 64);
export const bayer = (x, y) => BAYER[(y & 7) * 8 + (x & 7)];
export const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const srgb = (lin) => rgb(toHex(lin));                  // the game's linear colour -> bytes
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
// a run of colours from deep shadow through the colour itself to its light, mixed in OKLab
export function ramp(lin, { dark = '#0B0D14', light = '#F6FAFD', lo = 0.7, hi = 0.62 } = {}) {
  const d = hexLin(dark), l = hexLin(light);
  return [mixLin(lin, d, lo), mixLin(lin, d, lo * 0.48), lin, mixLin(lin, l, hi * 0.42), mixLin(lin, l, hi)].map(srgb);
}
export const pick = (r, v, x, y) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + bayer(x, y))))];

export class Pix {
  constructor(w, h = w) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  clear() { this.d.fill(0); return this; }
  set(x, y, c, a = 1) {                                        // over what is there
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const d = this.d, i = (y * this.w + x) * 4, A = d[i + 3] / 255, o = a + A * (1 - a);
    for (let k = 0; k < 3; k++) d[i + k] = (c[k] * a + d[i + k] * A * (1 - a)) / o;
    d[i + 3] = o * 255;
  }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 127; }
  wipe(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y * this.w + x) * 4 + 3] = 0; }
  line(x0, y0, x1, y1, c, a = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const k = i / n, f = typeof c === 'function' ? c(k) : c; this.set(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), f, a); } }
  // every pixel of an ellipse: f(u, v, x, y) with u v in -1..1 returns a colour or null
  oval(cx, cy, rx, ry, f) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; if (u * u + v * v <= 1) { const c = f(u, v, x, y); if (c) this.set(x, y, c); } } }
  circle(cx, cy, r, c, a = 1, on = null) {                      // one pixel wide
    const n = Math.ceil(r * 7); let lx = -1, ly = -1;
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, x = Math.floor(cx + Math.cos(t) * r), y = Math.floor(cy + Math.sin(t) * r); if ((x === lx && y === ly) || (on && !on(t, i))) continue; lx = x; ly = y; const i4 = (y * this.w + x) * 4; if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[i4 + 3] < a * 255) { this.d[i4] = c[0]; this.d[i4 + 1] = c[1]; this.d[i4 + 2] = c[2]; this.d[i4 + 3] = a * 255; } }
  }
  // light from the upper left on whatever has been drawn: a pale rim there, a dark one opposite
  rim(up = 0.35, down = 0.35) {
    const { w, h } = this, solid = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) solid[i] = this.d[i * 4 + 3] > 200 ? 1 : 0;
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : solid[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!at(x, y)) continue; const i = (y * w + x) * 4, a = !at(x - 1, y) || !at(x, y - 1), b = !at(x + 1, y) || !at(x, y + 1); if (a && !b) for (let k = 0; k < 3; k++) this.d[i + k] += (250 - this.d[i + k]) * up; else if (b && !a) for (let k = 0; k < 3; k++) this.d[i + k] *= 1 - down; }
    return this;
  }
  ascii(rows, map, ox = 0, oy = 0) { rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = map[r[x]]; if (c) this.set(ox + x, oy + y, c, c[3] ?? 1); } }); return this; }
  into(cv) { if (cv.width !== this.w || cv.height !== this.h) { cv.width = this.w; cv.height = this.h; } cv.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return cv; }
  canvas() { return size(this.into(document.createElement('canvas'))); }
}
// show a small canvas at one interface pixel per pixel
export function size(cv, k = 1) { cv.classList.add('px'); cv.style.width = `calc(var(--u) * ${cv.width * k})`; cv.style.height = `calc(var(--u) * ${cv.height * k})`; return cv; }
export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return size(c); }
