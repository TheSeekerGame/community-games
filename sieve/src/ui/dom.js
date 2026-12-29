// Small DOM helpers. Text always goes in as text, never as markup. One interface pixel is
// --u; the page's rem is ten of them, so 1.2rem is twelve interface pixels.
import { Pix, bayer, size as sized, FINE } from './pix.js';

export function el(tag, cls = '', parent = null, text = null) {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== null && text !== undefined) e.textContent = text; if (parent) parent.append(e); return e;
}
export const clear = (e) => { e.replaceChildren(); return e; };
export function button(parent, cls, label, on) {
  const b = el('button', `b ${cls || ''}`, parent, label); b.type = 'button'; if (on) b.addEventListener('click', (e) => { if (!b.disabled && b.getAttribute('aria-disabled') !== 'true') on(e); }); return b;
}
export const key = (parent, k) => el('kbd', 'key', parent, k);
// a button that must be held: fills along its foot, fires once full. Works by pointer, key and pad.
export function holdButton(parent, cls, label, secs, on, bus = null) {
  const b = button(parent, `hold ${cls || ''}`, label), bar = el('i', 'bar', b); let k = 0, down = false, raf = 0, last = 0;
  const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; k = Math.max(0, Math.min(1, k + (down ? dt / secs : -dt * 2.5))); bar.style.width = `${Math.round(k * 100)}%`; if (k >= 1) { down = false; k = 0; bar.style.width = '0'; raf = 0; on(); return; } raf = down || k > 0 ? requestAnimationFrame(step) : 0; };
  b.press = () => { if (b.disabled || down) return; down = true; bus?.emit('ui-hold', { on: true }); if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  b.release = () => { if (down) bus?.emit('ui-hold', { on: false }); down = false; };
  b.addEventListener('pointerdown', (e) => { b.setPointerCapture?.(e.pointerId); b.press(); }); for (const t of ['pointerup', 'pointercancel', 'blur']) b.addEventListener(t, b.release);
  return b;
}
export const unitOf = () => parseFloat(document.documentElement.style.getPropertyValue('--u')) || 2;
// put a line of text on whole interface pixels, centred at x (in interface pixels)
export function centre(e, x) { const u = unitOf(), w = Math.round(e.offsetWidth / u); e.style.left = `calc(var(--u) * ${Math.round(x - w / 2)})`; }

// darkness laid over the picture, in steps, dithered between them like the picture itself.
// f(x 0..1, y 0..1) -> how dark, 0..1
export function veil(cv, W, H, f, steps = 44) {
  const P = new Pix(W, H), d = P.d;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const v = f((x + 0.5) / W, (y + 0.5) / H); d[i] = 7; d[i + 1] = 8; d[i + 2] = 12; d[i + 3] = Math.max(0, Math.min(1, FINE.on ? v : Math.floor(v * steps + bayer(x, y)) / steps)) * 255; }
  P.into(cv); return sized(cv);
}

// words that come out of the grain and go back into it: drawn once, then let through a sieve of
// thresholds. For the few large lines; screen readers get the text itself.
export class Grain {
  constructor(parent, cls, { font = "30px 'Tektur Pixel 30'", up = 27, down = 9, space = 0, color = [240, 242, 232] } = {}) {
    this.cv = el('canvas', `px ${cls || ''}`, parent); this.cv.setAttribute('role', 'img'); this.o = { font, up, down, space, color, under: [7, 8, 12] }; this.k = -1; this.text = '';
  }
  // in plain letters: as fine as the screen is, and it comes and goes as a soft light from the middle outward
  _fine(text) {
    const { up, down, space, color } = this.o, z = FINE.k, c = this.cv.getContext('2d'), list = [...text]; c.font = FINE.font(30); const ws = list.map((ch) => c.measureText(ch).width + space), w = this.w = Math.ceil(Math.max(1, ws.reduce((a, b) => a + b, 0) - space)) + 8, h = this.h = up + down; this.cv.width = w * z; this.cv.height = h * z; this.cv.style.width = `calc(var(--u) * ${w})`; this.cv.style.height = `calc(var(--u) * ${h})`; this.P = this.on = null;
    c.setTransform(z, 0, 0, z, 0, 0); c.font = FINE.font(30); c.textBaseline = 'alphabetic'; c.shadowColor = `rgba(${this.o.under.join()}, .8)`; c.shadowBlur = 2.5 * z; c.shadowOffsetY = 0.6 * z; c.fillStyle = `rgb(${color.join()})`; let x = 4; list.forEach((ch, i) => { c.fillText(ch, x, up); x += ws[i]; }); this.cv.setAttribute('aria-label', text); return this;
  }
  set(text) {
    if (text === this.text && this.v === FINE.v) return this; this.text = text; this.k = -1; this.v = FINE.v; this.cv.classList.toggle('smooth', FINE.on); this.cv.style.maskImage = ''; if (FINE.on) return this._fine(text); const { font, up, down, space, color } = this.o, c = this.cv.getContext('2d', { willReadFrequently: true });
    c.font = font; const list = [...text], ws = list.map((ch) => Math.round(c.measureText(ch).width) + space), w = Math.max(1, ws.reduce((a, b) => a + b, 0) - space) + 2, h = up + down;
    this.cv.width = w; this.cv.height = h; c.font = font; c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; let x = 0; list.forEach((ch, i) => { c.fillText(ch, x, up); x += ws[i]; });
    const a = c.getImageData(0, 0, w, h).data; this.on = []; for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) if (a[(y * w + q) * 4 + 3] > 120) this.on.push(q, y);
    this.P = new Pix(w, h); this.w = w; this.h = h; sized(this.cv); this.cv.setAttribute('aria-label', text); return this;
  }
  tint(color, under) { this.o.color = color; this.o.under = under; const k = this.k; this.k = -1; if (FINE.on && this.text) this._fine(this.text); if (k >= 0) this.show(k); }
  // k 0..1: how much of it has come through; it comes from the middle outward
  show(k) {
    k = Math.round(k * 64) / 64; if (this.text && this.v !== FINE.v) this.set(this.text); if (k === this.k || !this.text) return; this.k = k; if (FINE.on) { const a = (f) => Math.max(0, Math.min(1, k * 1.9 - f)).toFixed(3); this.cv.style.maskImage = k >= 1 ? '' : `linear-gradient(90deg, rgba(0,0,0,${a(0.45)}), rgba(0,0,0,${a(0)}), rgba(0,0,0,${a(0.45)}))`; this.cv.style.visibility = k > 0 ? '' : 'hidden'; return; } const { P, on, w, h } = this, c = this.o.color, z = this.o.under, D = P.clear().d;
    for (let i = 0; i < on.length; i += 2) { const x = on[i], y = on[i + 1], f = Math.abs(x / w - 0.5) * 0.9 + Math.abs(y / h - 0.5) * 0.12; if (k * 1.9 - f < bayer(x, y)) continue; let j = ((y + 1) * w + x + 1) * 4; if (x + 1 < w && y + 1 < h && !D[j + 3]) { D[j] = z[0]; D[j + 1] = z[1]; D[j + 2] = z[2]; D[j + 3] = 190; } j = (y * w + x) * 4; D[j] = c[0]; D[j + 1] = c[1]; D[j + 2] = c[2]; D[j + 3] = 255; }
    P.into(this.cv); this.cv.style.visibility = k > 0 ? '' : 'hidden';
  }
}
