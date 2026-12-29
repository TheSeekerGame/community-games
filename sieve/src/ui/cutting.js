// While one cuts from close up: the line to follow, lit behind the light that runs along it, one small ring for each line there is, and one word for how well a line went. What to do is said by the
// tip at the foot of the screen (game/cutting.js hint()), until it is known. On glass there is a button to cut a line again. Drawn once a frame into one canvas about the middle; nothing is allocated for it
//   state.cut: null | { live, pts: [x, y, x, y ..] (CSS pixels), n: how many, head [x, y], k 0..1 of this line, a, on, waits, fine, i, lines, grades, redo, said: { grade, last } | null }      game/cutting.js
import { el } from './dom.js';
import { fade } from './signs.js';
import { FINE } from './pix.js';
import { GRADES, gradeOf } from '../craft/cut.js';

const INK = ['#ff9674', '#ffe2b0', '#9cf0dc'], EDGE = 'rgba(7,8,12,.62)', DARK = 'rgba(7,8,12,.8)', PALE = '#f0f2e8', DASH = [5, 4], WHOLE = [], TAU = Math.PI * 2;
export class CutSign {
  constructor(hud) {
    this.hud = hud; this.cv = el('canvas', 'px cutline', hud.root); this.cv.setAttribute('aria-hidden', 'true'); this.word = el('div', 'cutword', hud.root); this.word.setAttribute('role', 'status'); this.w = null; this.t = 9; this.x = this.y = 0; this.back = null;
  }
  update(dt, t, s, calm) {
    const live = !!s?.live && s.n > 1; fade(this.cv, live); if (live !== this.was) { this.was = live; this.hud.root.classList.toggle('near', live); } if (live) this._line(t, s, calm); this._say(dt, s, calm);
    const redo = live && s.redo && this.hud.ui.touchscreen; if (redo && !this.back) this._button(); if (this.back) fade(this.back, redo);
  }
  _button() { const b = this.back = el('button', 'cutagain', this.hud.root, 'cut again'), say = (o) => this.hud.ui.input?.touch?.(o); b.type = 'button'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); say({ press: 'alt1' }); say({ release: 'alt1' }); }); }
  // the word stands beside the small rings, clear of the line that comes next, and rises to its place; after the last line, in the middle
  _say(dt, s, calm) {
    const q = s?.said || null, W = this.word, u = this.hud.ui.u; if (q && (q !== this.w || q.t > this.left)) { W.textContent = GRADES[q.grade].name; W.style.color = INK[q.grade]; this.t = 0; this.x = q.last || s.lines < 2 ? -W.offsetWidth / 2 : (s.lines * 4.5 + 6) * u; this.y = W.offsetHeight / 2; } this.w = q; this.left = q ? q.t : 9; fade(W, !!q); if (!q) return; this.t += dt;
    const low = calm ? 0 : 8 * Math.exp(-this.t * 7); W.style.transform = `translate(${Math.round(this.hud.ui.W * u / 2 + this.x)}px,${Math.round(this.hud.ui.H * u * 0.71 - this.y + low)}px)`;
  }
  // the canvas: as high as the screen, and no wider than the line can go
  _sheet(k) { const { ui } = this.hud, cv = this.cv, W = Math.min(ui.W, Math.ceil(ui.H * 1.3)), x = (ui.W - W) >> 1, w = Math.round(W * k), h = Math.round(ui.H * k); if (cv.width !== w || cv.height !== h || this.x0 !== x) { cv.width = w; cv.height = h; this.x0 = x; cv.style.left = `calc(var(--u) * ${x})`; cv.style.width = `calc(var(--u) * ${W})`; cv.style.height = `calc(var(--u) * ${ui.H})`; this.c = cv.getContext('2d'); } return this.c; }
  _line(t, s, calm) {
    this.cv.classList.toggle('smooth', FINE.on); const { u, W, H } = this.hud.ui, c = this._sheet(FINE.on ? FINE.k : 1), P = s.pts, n = s.n - 1, x0 = this.x0, at = s.k * n, i = Math.min(n - 1, Math.floor(at)), f = at - i, hx = (P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * f) / u - x0, hy = (P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * f) / u, off = !s.on && !s.waits, beat = calm ? 0 : Math.sin(t * (off ? 16 : 6)), ink = INK[gradeOf(s.fine)];
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.globalAlpha = s.a; if (FINE.on) { c.setTransform(FINE.k, 0, 0, FINE.k, 0, 0); this._fine(c, P, n, i, hx, hy, x0, u, W, H, s, off, beat, ink); } else this._pixels(c, P, n, at, hx, hy, x0, u, W, H, s, off, beat, ink);
  }
  // a stretch of the line, from corner a to corner b, with the light's place before or after it
  _way(c, P, a, b, x0, u, hx, hy, head, tail, wide, col) { c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); if (head) c.moveTo(hx, hy); for (let j = a; j <= b; j++) c.lineTo(P[j * 2] / u - x0, P[j * 2 + 1] / u); if (tail) c.lineTo(hx, hy); c.stroke(); }
  _ring(c, x, y, r, wide, col) { c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  // in the drawn look: lines and rings, as fine as the screen
  _fine(c, P, n, i, hx, hy, x0, u, W, H, s, off, beat, ink) {
    c.lineJoin = c.lineCap = 'round'; this._way(c, P, 0, n, x0, u, 0, 0, false, false, 3.4, EDGE); c.setLineDash(DASH); this._way(c, P, i + 1, n, x0, u, hx, hy, true, false, 1.2, PALE); c.setLineDash(WHOLE); if (s.k > 0) { c.shadowColor = ink; c.shadowBlur = 5 * FINE.k; this._way(c, P, 0, i, x0, u, hx, hy, false, true, 2, ink); c.shadowBlur = 0; }
    const ex = P[n * 2] / u - x0, ey = P[n * 2 + 1] / u; this._ring(c, ex, ey, 2.6, 3, EDGE); this._ring(c, ex, ey, 2.6, 1.2, PALE); const col = off ? INK[0] : '#fff', r = (s.waits ? 7.5 : 5) + beat * 0.7; this._ring(c, hx, hy, r, 2.8, EDGE); this._ring(c, hx, hy, r, 1.2, col); c.fillStyle = col; c.beginPath(); c.arc(hx, hy, 1.3, 0, TAU); c.fill();          // where it ends, and the light
    const mx = W / 2 - x0, my = H / 2; for (let e = 0; e < 2; e++) { c.lineWidth = e ? 1.1 : 2.8; c.strokeStyle = e ? '#fff' : EDGE; c.beginPath(); for (let j = 0; j < 4; j++) { const a = j & 1 ? 0 : j ? -1 : 1, b = j & 1 ? j - 2 : 0; c.moveTo(mx + a * 3, my + b * 3); c.lineTo(mx + a * 6.5, my + b * 6.5); } c.stroke(); }          // where one aims
    if (s.lines > 1) for (let j = 0; j < s.lines; j++) { const x = mx + (j - (s.lines - 1) / 2) * 9, y = H * 0.71, g = s.grades[j]; c.beginPath(); c.arc(x, y, 3.6, 0, TAU); c.fillStyle = EDGE; c.fill(); c.beginPath(); c.arc(x, y, 2.4, 0, TAU); if (g === undefined) { c.lineWidth = 1; c.strokeStyle = j === s.i ? '#fff' : 'rgba(240,242,232,.5)'; c.stroke(); } else { c.fillStyle = INK[g]; c.fill(); } }
  }
  // in pixels: the same, one interface pixel at a time
  _pixels(c, P, n, at, hx, hy, x0, u, W, H, s, off, beat, ink) {
    for (let e = 0; e < 2; e++) { let d = 0; for (let j = 0; j < n; j++) { const ax = P[j * 2] / u - x0, ay = P[j * 2 + 1] / u, bx = P[j * 2 + 2] / u - x0, by = P[j * 2 + 3] / u, m = Math.min(400, Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)))); for (let q = 0; q < m; q++, d++) { const x = Math.round(ax + (bx - ax) * q / m), y = Math.round(ay + (by - ay) * q / m); if (!e) { c.fillStyle = EDGE; c.clearRect(x - 1, y - 1, 4, 4); c.fillRect(x - 1, y - 1, 4, 4); } else if (j + q / m <= at) { c.fillStyle = ink; c.fillRect(x, y, 2, 2); } else if (d % 6 < 4) { c.fillStyle = PALE; c.fillRect(x, y, 2, 2); } } } }
    const ex = Math.round(P[n * 2] / u - x0), ey = Math.round(P[n * 2 + 1] / u); c.fillStyle = DARK; c.fillRect(ex - 3, ey - 3, 8, 8); c.fillStyle = PALE; c.fillRect(ex - 2, ey - 2, 6, 6); c.fillStyle = DARK; c.fillRect(ex, ey, 2, 2);
    const x = Math.round(hx), y = Math.round(hy), r = (s.waits ? 7 : 5) + Math.round(beat), col = off ? INK[0] : '#fff'; for (let e = 0; e < 2; e++) { c.fillStyle = e ? col : DARK; const g = e ? 0 : 1; for (let j = 0, m = r * 6; j < m; j++) c.fillRect(Math.round(x + Math.cos(j / m * TAU) * r) - g, Math.round(y + Math.sin(j / m * TAU) * r) - g, 1 + g * 2, 1 + g * 2); } c.fillStyle = col; c.fillRect(x - 1, y - 1, 3, 3);
    const mx = (W >> 1) - x0, my = H >> 1; for (let e = 0; e < 2; e++) { const g = e ? 0 : 1; c.fillStyle = e ? '#fff' : DARK; c.fillRect(mx - 6 - g, my - g, 4 + g * 2, 1 + g * 2); c.fillRect(mx + 3 - g, my - g, 4 + g * 2, 1 + g * 2); c.fillRect(mx - g, my - 6 - g, 1 + g * 2, 4 + g * 2); c.fillRect(mx - g, my + 3 - g, 1 + g * 2, 4 + g * 2); }
    if (s.lines > 1) for (let j = 0; j < s.lines; j++) { const x = mx + j * 7 - ((s.lines * 7 - 3) >> 1), y = Math.round(H * 0.71), g = s.grades[j]; c.fillStyle = DARK; c.fillRect(x - 1, y - 1, 6, 6); c.fillStyle = g !== undefined ? INK[g] : j === s.i ? '#fff' : '#8a8e90'; c.fillRect(x, y, 4, 4); if (g === undefined) { c.fillStyle = '#0b0d14'; c.fillRect(x + 1, y + 1, 2, 2); } }
  }
}
