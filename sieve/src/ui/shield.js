// The suit's shield, over the bar of health and only while it is not whole: worn by dangerous weather, filled by shelter (game/climate.js).
//   new Shield(root)   update(dt, t, s, calm)     s: null | { k 0..1, down, empty }
// Its light runs toward the end it is losing, or fills it; empty it is only an edge, and that blinks.
import { canvas, Pix, FINE, css } from './pix.js';
import { clamp } from '../core/math.js';
const W = 126, H = 9, VOID = [7, 8, 12], DARK = [40, 44, 54], BLUE = [150, 200, 255], PALE = [226, 240, 255], LOST = [74, 96, 128], SIGN = ['#######', '#.....#', '#.....#', '#.....#', '.#...#.', '..#.#..', '...#...'];
const rect = (P, x0, y0, w, h, c, a = 1) => { if (FINE.on) { P.vec((g) => { g.fillStyle = css(c, a); g.fillRect(x0, y0, w, h); }); return; } for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) P.set(x, y, c, a); };
export class Shield {
  constructor(root) { this.cv = canvas(W, H); this.cv.setAttribute('role', 'img'); this.cv.hidden = true; root.prepend(this.cv); this.P = new Pix(W, H); this.key = ''; this.ghost = 1; FINE.look(() => { this.key = ''; }); }
  update(dt, t, s, calm) {
    if (this.cv.hidden !== !s) { this.cv.hidden = !s; this.cv.parentNode._h = 0; this.key = ''; this.ghost = s ? s.k : 1; } if (!s) return; const k = clamp(s.k, 0, 1); this.ghost = k > this.ghost ? k : Math.max(k, this.ghost - dt * 0.05);
    const n = Math.ceil(k * 100), g = Math.ceil(this.ghost * 100), blink = !calm && k < 0.25 && s.down && Math.floor(t * 2.5) % 2 === 1, key = `${n}|${g}|${blink}|${s.down}`; if (key === this.key) return; this.key = key;
    const P = this.P.clear(), c = blink ? PALE : BLUE; rect(P, 0, 1, 104, 7, VOID, 0.82); rect(P, 2, 3, 100, 3, DARK); if (g > n) rect(P, 2, 3, g, 3, LOST); if (n) { rect(P, 2, 3, n, 3, c); rect(P, 2, 3, n, 1, PALE); if (!s.down && n < 99) rect(P, 1 + n, 2, 2, 5, PALE); }
    if (FINE.on) P.vec((x) => { x.beginPath(); x.moveTo(108, 1); x.lineTo(115, 1); x.lineTo(115, 4.6); x.quadraticCurveTo(114.6, 7, 111.5, 8.4); x.quadraticCurveTo(108.4, 7, 108, 4.6); x.closePath(); x.lineWidth = 1; x.strokeStyle = css(c, 1); x.stroke(); if (n) { x.fillStyle = css(c, 0.25 + 0.5 * k); x.fill(); } });
    else for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (SIGN[y][x] === '#') P.set(108 + x, 1 + y, c); else if (n && y < 5 && x > 0 && x < 6 && (y < 4 || (x > 1 && x < 5))) P.set(108 + x, 1 + y, c, 0.2 + 0.5 * k);
    P.into(this.cv); this.cv.setAttribute('aria-label', `suit shield ${n}`);
  }
}
