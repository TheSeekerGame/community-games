// A tiny pixel painter for the interface: small RGBA rasters, drawn one interface pixel at a
// time and shown at a whole-number scale (class "px"), so nothing in the interface is finer
// or coarser than the picture behind it. Colours here are sRGB [r,g,b] 0..255.
import { toHex, mix as mixLin, hex as hexLin } from '../core/color.js';

export const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((v) => (v + 0.5) / 64);
export const bayer = (x, y) => (FINE.on ? 0.5 : BAYER[(y & 7) * 8 + (x & 7)]);          // no grain in the drawn look
// how much of a faint thing is there: in pixels all of it or none, by the grain; in the drawn look just that much. Multiply its alpha by it
export const sift = (v, x, y) => (FINE.on ? Math.max(0, Math.min(1, v)) : v > BAYER[(y & 7) * 8 + (x & 7)] ? 1 : 0);
export const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const srgb = (lin) => rgb(toHex(lin));                  // the game's linear colour -> bytes
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
// a run of colours from deep shadow through the colour itself to its light, mixed in OKLab
export function ramp(lin, { dark = '#0B0D14', light = '#F6FAFD', lo = 0.7, hi = 0.62 } = {}) {
  const d = hexLin(dark), l = hexLin(light);
  return [mixLin(lin, d, lo), mixLin(lin, d, lo * 0.48), lin, mixLin(lin, l, hi * 0.42), mixLin(lin, l, hi)].map(srgb);
}
export const pick = (r, v, x, y) => { const n = r.length - 1; if (!FINE.on) return r[Math.max(0, Math.min(n, Math.floor(v * n + bayer(x, y))))]; const t = Math.max(0, Math.min(n, v * n)), i = Math.min(n - 1, Math.floor(t)), f = t - i; return [0, 1, 2].map((k) => r[i][k] + (r[i + 1][k] - r[i][k]) * f); };

// The drawn look: nothing in the interface is made of pixels then. Lines, letters and pictures go in with
// P.vec((c) => ...), c a 2d context that counts in our pixels. on: is it so; k: screen pixels in one of ours; v: grows when either changes (ui.js)
export const FINE = { on: false, k: 2, v: 0, looks: [], look(f) { FINE.looks.push(f); },          /* look(f): f is called when the look changes, to throw away what was kept */ font: (px) => `${px}px 'Chakra Petch', 'Tektur', sans-serif` };
export function letters(c, s, x, y, size, col, edge = null, mid = false) { c.font = FINE.font(size); c.textBaseline = 'alphabetic'; c.textAlign = mid ? 'center' : 'left'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * 0.2; c.strokeStyle = css(edge, 0.85); c.strokeText(s, x, y); } c.fillStyle = css(col); c.fillText(s, x, y); }
// What is left as single pixels stays pixels: they are never smoothed over. Whatever is seen in the drawn look is a line, a letter, a picture of the thing's own body, or worked out finer (finer(), grain())
let tmp = null;
function sheet(P) {
  const { w, h } = P, px = new Uint32Array(P.d.buffer); let some = false; for (let i = 0; i < px.length; i++) if (px[i]) { some = true; break; } if (!some) return null;
  const c = tmp || (tmp = document.createElement('canvas')); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(P.d, w, h), 0, 0); return c;
}
export class Pix {
  constructor(w, h = w, s = 1) { this.w = w; this.h = h; this.s = s;          /* s: how many of its pixels make one of ours: more than one for what is worked out finer */ this.d = new Uint8ClampedArray(w * h * 4); }
  clear() { this.d.fill(0); this.T = null; this.q = false; return this; }
  // what was drawn before it lies under it, what comes after lies over it
  vec(f) { const T = this.T || (this.T = []); if (this.q) { T.push({ w: this.w, h: this.h, s: this.s, soft: this.soft, d: this.d }); this.d = new Uint8ClampedArray(this.w * this.h * 4); this.q = false; } T.push(f); return this; }
  text(...a) { return this.vec((c) => letters(c, ...a)); }                      // see letters(): s, x, y of its foot, size, colour, edge, mid
  set(x, y, c, a = 1) {                                        // over what is there
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    this.q = true; const d = this.d, i = (y * this.w + x) * 4, A = d[i + 3] / 255, o = a + A * (1 - a);
    for (let k = 0; k < 3; k++) d[i + k] = (c[k] * a + d[i + k] * A * (1 - a)) / o;
    d[i + 3] = o * 255;
  }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 127; }
  wipe(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y * this.w + x) * 4 + 3] = 0; }
  // in the drawn look lines and circles are lines and circles, w wide, and count in our pixels whatever s is
  line(x0, y0, x1, y1, c, a = 1, w = 1) {
    if (FINE.on) return this.vec((g) => { let col = null; if (typeof c === 'function') { col = g.createLinearGradient(x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5); for (let i = 0; i <= 6; i++) col.addColorStop(i / 6, css(c(i / 6), a)); } g.strokeStyle = col || css(c, a); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + 0.5, y0 + 0.5); g.lineTo(x1 + 0.5, y1 + 0.5); g.stroke(); });
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const k = i / n, f = typeof c === 'function' ? c(k) : c; this.set(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), f, a); }
  }
  // every pixel of an ellipse: f(u, v, x, y) with u v in -1..1 returns a colour or null
  oval(cx, cy, rx, ry, f) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; if (u * u + v * v <= 1) { const c = f(u, v, x, y); if (c) this.set(x, y, c); } } }
  circle(cx, cy, r, c, a = 1, on = null) {                      // one pixel wide
    if (FINE.on) return this.vec((g) => { g.strokeStyle = css(c, a); g.lineWidth = 1; const n = Math.ceil(r * 7), T = Math.PI * 2; if (!on) { g.beginPath(); g.arc(cx, cy, r, 0, T); g.stroke(); return; } for (let i = 0, b = -1; i <= n; i++) { const o = i < n && on(i / n * T, i); if (o && b < 0) b = i; else if (!o && b >= 0) { g.beginPath(); g.arc(cx, cy, r, b / n * T, i / n * T); g.stroke(); b = -1; } } });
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
  into(cv) {
    cv.classList.toggle('smooth', FINE.on); if (FINE.on) { const k = FINE.k * (cv._k || 1), w = Math.round(this.w / this.s * k), h = Math.round(this.h / this.s * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } cv._u = [this.w / this.s, this.h / this.s]; const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(k, 0, 0, k, 0, 0); this.paint(c); return cv; }
    cv._u = null; if (cv.width !== this.w || cv.height !== this.h) { cv.width = this.w; cv.height = this.h; } cv.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return cv;
  }
  // all of it onto a context that counts in our pixels, its corner at 0 0
  paint(c) { const lay = (P) => { const q = sheet(P); if (q) { c.imageSmoothingEnabled = P.s > 1 || !!P.soft; c.imageSmoothingQuality = 'high'; c.drawImage(q, 0, 0, P.w / P.s, P.h / P.s); } }; for (const f of this.T || []) if (typeof f === 'function') { c.save(); f(c); c.restore(); } else lay(f); lay(this); return c; }
  // the same, k times as large
  big(k) { const w = this.w / this.s, h = this.h / this.s, P = new Pix(w * k, h * k); if (FINE.on) return P.vec((c) => { c.scale(k, k); this.paint(c); }); for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) { const i = (Math.floor(y / k) * w + Math.floor(x / k)) * 4, j = (y * P.w + x) * 4; for (let q = 0; q < 4; q++) P.d[j + q] = this.d[i + q]; } return P; }
  canvas() { return size(this.into(document.createElement('canvas'))); }
}
// show a small canvas at one interface pixel per pixel
export function size(cv, k = 1) { cv._k = k; const [w, h] = cv._u || [cv.width, cv.height]; cv.classList.add('px'); cv.classList.toggle('smooth', FINE.on); cv.style.width = `calc(var(--u) * ${w * k})`; cv.style.height = `calc(var(--u) * ${h * k})`; return cv; }
// a picture of n by n of ours, as fine as it may be: for what is worked out from numbers and not drawn by hand
export const finer = (w, h = w, most = 4) => { const s = FINE.on ? Math.max(1, Math.min(most, Math.round(FINE.k * (most > 4 ? 2 : 1)))) : 1; return new Pix(w * s, h * s, s); };
export const grain = (w, h = w) => { const P = new Pix(w, h); P.soft = true; return P; };          // one that is all soft passages
export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return size(c); }
