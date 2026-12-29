// The small pictures that say what words would only blur, over the world and at the foot of the screen.
// Each takes what hud.js lists under the same name. One language: a nature's mark, hollow where it is
// missing, filled from below as far as one has it.
//   Sign   this world's door and its three lamps      Hold   a hard place: its mark, and the edges of sight closing in
//   Turn   what a cup did                             Pair   two natures held at once for the first time
//   Eye    how much a creature minds you              Flask  the one you carry
//   Letter a page of the letter, in the hand
import { word } from '../craft/matter.js';
import { PLANS } from '../craft/plans.js';
import { el, centre, clear, key } from './dom.js';
import { Pix, bayer, sift, srgb, css, canvas, ramp, size as sized, FINE } from './pix.js';
import { drawMark } from './glyph.js';
import { shape, shapeOn, hasShape, glowOn } from './strokes.js';
import { piecePix } from './art.js';
import { drawAsk } from './icons.js';
import { gift, gone, ask } from './text.js';
import { colorOf } from '../game/gate-kinds.js';
import { TINT } from '../essence/tones.js';
import { mix, shift, toLab } from '../core/color.js';
import { hash2, unit } from '../core/hash.js';
import { clamp, smooth, damp } from '../core/math.js';

const TAU = Math.PI * 2, VOID = [7, 8, 12];
const mixed = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const shown = { n: 0 };                                  // counts up whenever something appears
export const fade = (e, on) => { if (e._on !== on) { e._on = on; if (on) shown.n++; e.classList.toggle('on', on); e.setAttribute('aria-hidden', String(!on)); } };

// ---- what a cup did, low and small, because the thing to look at is outside: the mark of what came was
// hollow and fills like a cup, the mark of what went runs out, and one plain line at a time
export class Turn {
  constructor(hud) { this.hud = hud; this.root = el('div', 'turn', hud.root); this.root.setAttribute('role', 'status'); this.cv = el('canvas', 'px', this.root); this.line = el('p', '', this.root); this.s = null; }
  start(change, { seed = 1, lost = false } = {}) {
    if (!change) return; const said = ask(['changeLines'], change, seed) || [], line = (c, came, own) => said.find((x) => x.tone === c.tone && x.came === came)?.text || own, came = (change.came || []).slice().sort((a, b) => b.level - a.level).slice(0, 3), went = (change.went || []).slice(0, 2);
    const list = came.slice(0, 1).flatMap((c) => line(c, true, gift(c.tone, c.level))); if (went.length) list.push(line(went[0], false, gone(went[0].tone, went[0].level))); if (!list.length) list.push(lost ? 'Undone' : 'No change');
    this.s = { t: 0, at: -1, list, marks: [...came.map((c) => ({ tone: c.tone, on: true })), ...went.map((c) => ({ tone: c.tone, on: false }))] }; const n = this.s.marks.length; this.cv.hidden = !n; this.P = n ? new Pix(n * 26 - 4, 24) : null; this.f = -1; this.line.textContent = ''; this.root._h = n ? 42 : 14; fade(this.root, true); if (n) this._draw(0); centre(this.root, this.hud.ui.W / 2);
  }
  _draw(t) { const P = this.P.clear(); this.s.marks.forEach((m, i) => { const k = this.hud.ui.calm ? 1 : smooth(0.7 + i * 0.35, 2.1 + i * 0.35, t), hop = m.on && k > 0 && k < 1 ? Math.round(Math.sin(k * Math.PI) * 2) : 0; drawMark(P, m.tone, i * 26 + 2, 4 - hop, { k: 2, level: m.on ? k : 1 - k, a: m.on ? 1 : 1 - 0.45 * k, halo: true }); }); sized(P.into(this.cv)); }
  hush() { if (!this.s) return false; this.s.t = 1e3; return true; }
  update(dt) {
    const s = this.s; if (!s) return; s.t += dt; const f = Math.floor(Math.min(s.t, 4) * 24); if (this.P && f !== this.f) { this.f = f; this._draw(s.t); }
    const from = this.P ? 0.9 : 0.1, each = 3.2, i = Math.floor((s.t - from) / each), end = from + s.list.length * each; if (i >= 0 && i !== s.at && i < s.list.length) { s.at = i; const p = this.line; p.textContent = s.list[i]; p.classList.remove('new'); void p.offsetWidth; p.classList.add('new'); }
    if (s.t > end) { fade(this.root, false); this.s = null; }
  }
}

// ---- two natures held at once for the first time: a line drawn from the one mark to the other, its name, its words
export class Pair {
  constructor(hud) { this.hud = hud; this.root = el('div', 'turn pair', hud.root); this.root.setAttribute('role', 'status'); this.cv = canvas(121, 24); this.root.append(this.cv); this.P = new Pix(121, 24); this.name = el('b', '', this.root); this.line = el('p', '', this.root); this.k = ''; this.q = null; this.s = null; }
  update(dt, p, quiet) {
    const k = p ? `${p.a}|${p.b}` : ''; if (k !== this.k) { this.k = k; if (p) this.q = { a: p.a, b: p.b, name: p.name || '', line: p.line || '', t: 0 }; }          // the drink has its say first
    if (this.q && !this.s && !quiet && !this.hud.turned.s) { this.s = this.q; this.q = null; this.f = -1; this.name.textContent = this.s.name; this.line.textContent = this.s.line; this.root._h = 0; this.root.classList.remove('told'); fade(this.root, true); centre(this.root, this.hud.ui.W / 2); }
    const s = this.s; if (!s) return; s.t += dt; const f = Math.floor(Math.min(s.t, 2) * 24); if (f !== this.f) { this.f = f; this._draw(this.hud.ui.calm ? 2 : s.t); } if (s.t > 1.1) this.root.classList.add('told'); if (s.t > 5 + s.line.length * 0.02) { fade(this.root, false); this.s = null; }
  }
  hush() { if (!this.s) return false; this.s.t = 1e3; return true; }
  _draw(t) {
    const P = this.P.clear(), s = this.s, A = TINT[s.a], B = TINT[s.b], k = smooth(0.35, 1.25, t), a = smooth(0, 0.3, t);
    if (FINE.on && k > 0) P.vec((g) => { const q = g.createLinearGradient(23, 0, 98, 0), L = (c) => srgb(c).map((v) => Math.min(255, v * 1.15 + 20)); q.addColorStop(0, css(L(A))); q.addColorStop(1, css(L(B))); g.lineCap = 'round'; for (const [w, s] of [[2.6, css(VOID, 0.6)], [1.1, q]]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(23, 12.5); g.lineTo(23 + 75 * k, 12.5); g.stroke(); } }); else for (let i = 0; i <= 74 * k; i++) { const c = srgb(mix(A, B, i / 74)); P.set(23 + i, 11, VOID, 0.7); P.set(23 + i, 13, VOID, 0.7); P.set(23 + i, 12, c.map((v) => Math.min(255, v * 1.15 + 20))); }
    drawMark(P, s.a, 1, 3, { k: 2, halo: true, a }); drawMark(P, s.b, 102, 3, { k: 2, halo: true, level: smooth(1.1, 1.6, t), a }); P.into(this.cv);
  }
}

// ---- the door of this world, small: three lamps over it, each showing what it asks for. Dark, or lit in
// the colour of what lit it; the gap shines in what the lit ones make together, and the third opens it
const SW = 81, SH = 66, LAMPS = [[19, 27], [40, 18], [61, 27]], WOOD = [[38, 42, 48], [84, 92, 98], [166, 174, 174], [226, 230, 222]];
export class Sign {
  constructor(hud) { this.hud = hud; this.cv = canvas(SW, SH); this.cv.classList.add('sign'); this.cv.setAttribute('role', 'img'); hud.root.append(this.cv); this.P = new Pix(SW, SH); this.k = ''; this.lamps = LAMPS.map(() => ({ lit: false, t: 9, c: null, r: null })); this.door = 0; }
  _burn(q, l) { q.c = colorOf(l); q.r = ramp(q.c, { hi: 0.75 }); }
  update(dt, g, calm) {
    const on = !!g && g.a > 0.02; fade(this.cv, on); if (!on) return; let k = '', back = false, draw = false; for (let i = 0; i < 3; i++) { k += g.lamps[i].kind; back = back || (this.lamps[i].lit && !g.lit[i]); }
    if (k !== this.k || back) { this.k = k; this.door = g.open ? 1 : 0; this.lamps.forEach((q, i) => { this._burn(q, g.lamps[i]); q.lit = !!g.lit[i]; q.t = 9; }); draw = true; }       // a door not seen before: as it is
    if (g.a > 0.6) for (let i = 0; i < 3; i++) { const q = this.lamps[i]; if (g.lit[i] && !q.lit) { q.lit = true; q.t = calm ? 9 : 0; this._burn(q, g.lamps[i]); draw = true; } }
    for (const q of this.lamps) if (q.t < 1.7) { q.t += dt; draw = true; }
    const to = g.open ? 1 : 0; if (this.door !== to && g.a > 0.6) { this.door = calm ? to : clamp(this.door + Math.sign(to - this.door) * dt * 0.7, 0, 1); draw = true; }
    if (draw) { this._draw(g); this.cv.setAttribute('aria-label', `A door with three lamps. ${['None is', 'One is', 'Two are', 'All are'][this.lamps.filter((q) => q.lit).length]} lit.`); } const o = Math.min(1, g.a).toFixed(2); if (o !== this.o) this.cv.style.opacity = this.o = o;
  }
  _draw(g) {
    if (FINE.on) return this._fine(g); const P = this.P.clear(), lit = this.lamps.filter((q) => q.lit), n = lit.length, d = smooth(0, 1, this.door), x0 = 32, x1 = 49, y0 = 31, y1 = 62, warm = n ? ramp(lit.map((q) => q.c).reduce((a, c, i) => mix(a, c, 1 / (i + 1))), { hi: 0.75 })[3] : WOOD[0];
    if (d > 0) for (let y = y0 - 9; y < SH; y++) for (let x = x0 - 16; x < x1 + 16; x++) { const dx = Math.max(0, x0 - x, x - x1 + 1), dy = Math.max(0, y0 - y), f = d * 0.6 * (1 - Math.hypot(dx, dy) / 15); P.set(x, y, warm, 0.6 * sift(f, x, y)); }
    for (let x = 16; x < 65; x++) { const q = sift((1 - Math.abs(x - 40) / 25) * 1.6, x, 3); P.set(x, y1, WOOD[2], 0.9 * q); P.set(x, y1 + 1, VOID, 0.6 * q); }
    for (let y = y0 - 1; y < y1; y++) for (let x = x0 - 1; x <= x1; x++) P.set(x, y, VOID, 0.86);                       // the way through, and its frame
    if (d > 0) for (let y = y0 + 2; y < y1; y++) for (let x = x0 + 2; x < x1 - 2; x++) P.set(x, y, warm, d * sift(0.25 + d * (0.55 + 0.5 * (y - y0) / (y1 - y0)), x, y));
    for (let y = y0; y < y1; y++) { P.set(x0, y, WOOD[3]); P.set(x0 + 1, y, WOOD[1]); P.set(x1 - 2, y, WOOD[1]); P.set(x1 - 1, y, WOOD[2]); } for (let x = x0; x < x1; x++) { P.set(x, y0, WOOD[3]); P.set(x, y0 + 1, WOOD[1]); }
    const w = Math.round(11 - d * 8); for (let x = 0; x < 13; x++) { const X = x0 + 2 + x; if (x < w) { for (let y = y0 + 2 + Math.round(x / w * d * 3); y < y1; y++) P.set(X, y, WOOD[x === w - 1 ? 2 : (x === 2 || x === w - 3) && w > 7 ? 0 : 1]); } else if (d < 0.02) for (let y = y0 + 2; y < y1; y++) P.set(X, y, warm, n ? 0.25 + n * 0.23 : 1); } P.set(x0 + w, y0 + 17, WOOD[3]);
    this.lamps.forEach((q, i) => {
      const [cx, cy0] = LAMPS[i], t = q.t, cy = cy0 - (q.lit && t < 0.5 ? Math.round(Math.sin(t / 0.5 * Math.PI) * 3) : 0), flash = q.lit ? Math.exp(-t * 4.5) : 0, C = q.r;
      if (q.lit) { const R = Math.round(14 + flash * 8); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const r = Math.hypot(x, y), f = (0.42 + flash) * (1 - (r - 8) / (R - 8)); if (r > 8 && r < R) P.set(cx + x, cy + y, C[2], 0.75 * sift(f, cx + x, cy + y)); } }
      for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const r = Math.hypot(x, y); if (r > 9.3) continue; if (r > 8.4) { P.set(cx + x, cy + y, VOID, 0.7); continue; } const rim = r > 7.3; if (!q.lit) P.set(cx + x, cy + y, rim ? mixed(C[1], [96, 104, 112], 0.45) : VOID, rim ? 1 : 0.9); else { const c = C[rim || r < 4 ? 4 : 3]; P.set(cx + x, cy + y, flash > 0.05 ? mixed(c, [255, 255, 255], Math.min(1, flash * 1.3)) : c); } }
      drawAsk(P, g.lamps[i], cx - 4, cy - 4, q.lit ? mixed([12, 14, 20], C[0], 0.25) : mixed(C[3], [128, 136, 144], 0.3), 0.95);
      if (q.lit && t < 1.6) { const a = 1 - t / 1.6; P.circle(cx + 0.5, cy + 0.5, 9 + t * 20, C[4], a, (th, j) => a * 1.3 > bayer(j, i)); if (a > 0.15) for (let s = 0; s < 7; s++) { const h = hash2(s, i + 5), th = unit(h) * TAU, v = 8 + (14 + unit(hash2(h, 1)) * 16) * t; P.set(cx + Math.cos(th) * v, cy + Math.sin(th) * v + 22 * t * t, C[4], a); } }
    }); P.into(this.cv);
  }
  _fine(q0) {
    const lit = this.lamps.filter((q) => q.lit), n = lit.length, d = smooth(0, 1, this.door), warm = n ? ramp(lit.map((q) => q.c).reduce((a, c, i) => mix(a, c, 1 / (i + 1))), { hi: 0.75 })[3] : WOOD[0], X = 32, Y = 31, W = 17, H = 31;
    this.P.clear().vec((g) => {
      if (d > 0) { g.save(); g.translate(40.5, 47); g.scale(1, 1.25); glowOn(g, 0, 0, 6, 26, warm, 0.6 * d); g.restore(); } const f = g.createLinearGradient(16, 0, 65, 0); f.addColorStop(0, css(WOOD[2], 0)); f.addColorStop(0.5, css(WOOD[2], 0.95)); f.addColorStop(1, css(WOOD[2], 0)); g.fillStyle = f; g.fillRect(16, 62, 49, 1);
      g.fillStyle = css(VOID, 0.88); g.fillRect(X - 0.6, Y - 0.6, W + 1.2, H + 0.8); if (d > 0) { const l = g.createLinearGradient(0, Y, 0, Y + H); l.addColorStop(0, css(warm, 0.3 * d)); l.addColorStop(1, css(warm, 0.95 * d)); g.fillStyle = l; g.fillRect(X + 1.4, Y + 1.4, W - 2.8, H - 1.4); }
      const w = 12.6 - d * 9.4, drop = d * 3.2, wood = g.createLinearGradient(X, 0, X + w, 0); wood.addColorStop(0, css(WOOD[1])); wood.addColorStop(1, css(mixed(WOOD[1], WOOD[2], 0.45))); g.fillStyle = wood; g.beginPath(); g.moveTo(X + 1.6, Y + 1.8); g.lineTo(X + 1.6 + w, Y + 1.8 + drop); g.lineTo(X + 1.6 + w, Y + H); g.lineTo(X + 1.6, Y + H); g.closePath(); g.fill(); g.strokeStyle = css(WOOD[0], 0.9); g.lineWidth = 0.6; if (w > 7) g.strokeRect(X + 3.4, Y + 5 + drop * 0.4, w - 3.6, H - 9); g.fillStyle = css(WOOD[3]); g.beginPath(); g.arc(X + w - 0.1, Y + 18, 0.75, 0, TAU); g.fill();
      if (d < 0.02) { g.fillStyle = css(warm, n ? 0.25 + n * 0.23 : 0.6); g.fillRect(X + 14.4, Y + 1.8, 1, H - 1.8); } g.lineWidth = 1.2; g.strokeStyle = css(WOOD[3]); g.beginPath(); g.moveTo(X + 0.6, Y + H); g.lineTo(X + 0.6, Y + 0.6); g.lineTo(X + W - 0.6, Y + 0.6); g.lineTo(X + W - 0.6, Y + H); g.stroke();
      this.lamps.forEach((q, i) => {
        const [x0, y0] = LAMPS[i], t = q.t, x = x0 + 0.5, y = y0 + 0.5 - (q.lit && t < 0.5 ? Math.sin(t / 0.5 * Math.PI) * 3 : 0), flash = q.lit ? Math.exp(-t * 4.5) : 0, C = q.r; if (q.lit) glowOn(g, x, y, 7, 15 + flash * 8, C[2], Math.min(1, 0.6 + flash));
        const b = g.createRadialGradient(x, y - 3, 1, x, y, 9); if (q.lit) { b.addColorStop(0, css(mixed(C[4], [255, 255, 255], Math.min(1, flash * 1.3)))); b.addColorStop(1, css(mixed(C[3], [255, 255, 255], Math.min(1, flash * 1.3)))); } else { b.addColorStop(0, css([20, 23, 30], 0.95)); b.addColorStop(1, css(VOID, 0.95)); } g.fillStyle = css(VOID, 0.7); g.beginPath(); g.arc(x, y, 9.1, 0, TAU); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(x, y, 8.2, 0, TAU); g.fill(); g.lineWidth = 0.9; g.strokeStyle = css(q.lit ? C[4] : mixed(C[1], [96, 104, 112], 0.45)); g.beginPath(); g.arc(x, y, 7.9, 0, TAU); g.stroke();
        const L = q0.lamps[i]; shapeOn(g, hasShape(`ask-${L.kind}`) ? `ask-${L.kind}` : `n${L.tone ?? 0}`, x - 4.8, y - 4.8, 9.6, q.lit ? mixed([12, 14, 20], C[0], 0.25) : mixed(C[3], [128, 136, 144], 0.3), { a: 0.95 });
        if (q.lit && t < 1.6) { const a = 1 - t / 1.6; g.lineWidth = 0.9; g.strokeStyle = css(C[4], a); g.beginPath(); g.arc(x, y, 9 + t * 20, 0, TAU); g.stroke(); if (a > 0.15) for (let s = 0; s < 7; s++) { const h = hash2(s, i + 5), th = unit(h) * TAU, v = 8 + (14 + unit(hash2(h, 1)) * 16) * t; g.fillStyle = css(C[4], a); g.beginPath(); g.arc(x + Math.cos(th) * v, y + Math.sin(th) * v + 22 * t * t, 0.7, 0, TAU); g.fill(); } }
      });
    }).into(this.cv);
  }
}

// ---- how much a creature minds you: an eye over it, shut and calm, or open and on you
export class Eye {
  constructor(hud) { this.hud = hud; this.cv = canvas(23, 27); this.cv.classList.add('eye'); hud.root.append(this.cv); this.P = new Pix(23, 27); this.k = -1; this.s = false; }
  update(w) {
    const on = !!w && w.a > 0.02; fade(this.cv, on); if (!on) return; const ui = this.hud.ui, u = ui.u, k = Math.round(clamp(w.k, 0, 1) * 24) / 24; if (k !== this.k || !!w.sit !== this.s) { this.k = k; this.s = !!w.sit; this._draw(k); }
    this.cv.style.opacity = Math.min(1, w.a).toFixed(2); this.cv.style.transform = `translate(${(clamp(Math.round(w.x / u), 14, ui.W - 14) - 11) * u}px,${(clamp(Math.round(w.y / u), 28, ui.H - 30) - 26) * u}px)`;
  }
  _draw(k) {
    const P = this.P.clear(), open = smooth(0.08, 0.95, k) * 5.4, pale = mixed([190, 199, 204], [250, 244, 224], k), hot = mixed([145, 160, 168], [255, 184, 119], smooth(0.35, 0.95, k)), cx = 11, cy = 20, look = Math.round((1 - smooth(0.45, 0.9, k)) * 4), L = []; if (FINE.on) { P.vec((g) => { const x = 11.5, y = 20.5, up = open * 1.9, lo = 1.8 + open * 1.05, lens = () => { g.beginPath(); g.moveTo(x - 9.5, y); g.quadraticCurveTo(x, y - up, x + 9.5, y); g.quadraticCurveTo(x, y + lo, x - 9.5, y); g.closePath(); }; g.lineJoin = g.lineCap = 'round'; if (open > 0.8) { lens(); g.lineWidth = 3; g.strokeStyle = css(VOID, 0.75); g.stroke(); g.fillStyle = css([28, 32, 40]); g.fill(); g.save(); g.clip(); const ex = x - (1 - smooth(0.45, 0.9, k)) * 3.4; g.fillStyle = css(hot); g.beginPath(); g.arc(ex, y - open * 0.12, 3.7, 0, TAU); g.fill(); g.fillStyle = css(VOID); g.beginPath(); g.arc(ex, y - open * 0.12, 1.6, 0, TAU); g.fill(); g.restore(); lens(); g.lineWidth = 1.1; g.strokeStyle = css(pale); g.stroke(); } else for (const [w, c, a] of [[3, VOID, 0.75], [1.1, pale, 1]]) { g.lineWidth = w; g.strokeStyle = css(c, a); g.beginPath(); g.moveTo(x - 9.5, y); g.quadraticCurveTo(x, y + 4, x + 9.5, y); for (const q of [-6, -2, 2, 6]) { const Y = y + 2 - (q / 9.5) ** 2 * 2; g.moveTo(x + q, Y); g.lineTo(x + q * 1.15, Y + 2.2); } g.stroke(); } if (this.s) shapeOn(g, 'ask-sit', 7, 1, 9, pale, { halo: true }); }).into(this.cv); return; }
    for (let x = -9; x <= 9; x++) { const e = 1 - (x / 9.6) ** 2; L.push([x, Math.round(cy - open * e), Math.round(cy + (1.6 + open * 0.55) * e)]); }
    for (const [x, up, lo] of L) for (let y = open > 0.8 ? up - 1 : lo - 1; y <= lo + 1; y++) for (const q of [-1, 0, 1]) if (!P.has(cx + x + q, y)) P.set(cx + x + q, y, VOID, 0.8);
    for (const [x, up, lo] of L) { if (open > 0.8) { for (let y = up + 1; y < lo; y++) { const d = Math.hypot(x - look, y - cy + open * 0.12); P.set(cx + x, y, d < 1.5 ? VOID : d < 3.6 ? hot : [28, 32, 40]); } P.set(cx + x, up, pale); } P.set(cx + x, lo, pale); }
    if (open <= 0.8) for (const x of [-6, -2, 2, 6]) { const y = cy + (Math.abs(x) > 3 ? 2 : 3); P.set(cx + x, y, pale); P.set(cx + x + (Math.abs(x) > 3 ? Math.sign(x) : 0), y + 1, pale); }
    if (this.s) { for (let y = 0; y < 11; y++) for (let x = 6; x < 17; x++) P.set(x, y, VOID, 0.8); drawAsk(P, { kind: 'sit' }, 7, 1, pale); } P.into(this.cv);      // this one comes to whoever sits: shown, never told
  }
}

// ---- a hard place: the edges of sight close in, each nature in its own way, and never over the middle, so
// that the way back is always in view. Below, the mark, filled as far as one is ready.
const T = 256;
const soft = (x, y, fx, fy, s) => { fx *= 2; fy *= 2; const X = x * fx / T, Y = y * fy / T, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (p, q) => unit(hash2((p % fx) * 131 + (q % fy) + 7, s)); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };       // smooth noise that meets itself at the tile's edge
const cells = (x, y, n, s) => { n *= 2; const X = x * n / T, Y = y * n / T, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { const h = hash2(((i + p + n) % n) * 57 + ((j + q + n) % n), s), d = Math.hypot(i + p + unit(h) - X, j + q + unit(hash2(h, 3)) - Y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
const HARD = [       // f: its grain, 0..1; amp: how ragged its edge; dark, light: how far from the void toward its own colour; hi: above this the grain is light, over a blur of so much; v: how it moves, pixels a second
  { f: (x, y) => soft(x, y, 64, 64, 1) * 0.6 + soft(x, y, 9, 9, 2) * 0.4, amp: 0.1, dark: 0.03, light: 0.12, hi: 0.7, blur: 0.4, v: [0, 0] },                                                          // Still: weight, and the dark
  { f: (x, y) => 0.5 + 0.5 * Math.sin(y / T * TAU * 10 + Math.sin(x / T * TAU * 5) * 1.3 + soft(x, y, 6, 6, 3) * 3), amp: 0.24, dark: 0.12, light: 0.42, hi: 0.93, blur: 0.12, v: [5, 9] },               // Tide: water, moving over itself
  { f: (x, y) => (unit(hash2(x * 131 + y, 4)) > 0.985 ? 1 : soft(x, y, 7, 5, 4) * 0.62 + soft(x, y, 20, 14, 5) * 0.32), amp: 0.24, dark: 0.12, light: 1, hi: 0.95, v: [2, 22] },          // Ember: heat, and sparks going up
  { f: (x, y) => soft(x, y, 4, 5, 6) * 0.6 + soft(x, y, 9, 11, 7) * 0.4, amp: 0.5, dark: 0.34, light: 0.6, hi: 0.52, blur: 0.5, v: [6, 1] },                                                           // Haze: banks of fog
  { f: (x, y) => soft(x, y, 3, 64, 8) * 0.65 + soft(x, y, 7, 128, 9) * 0.35, amp: 0.34, dark: 0.22, light: 0.85, hi: 0.68, v: [-210, 0] },                                                 // Gale: streaks
  { f: (x, y) => { const c = Math.min(cells(x, y, 7, 10), cells(x, y, 15, 11) * 1.5); return c < 0.07 ? 1 : 0.7 - c * 0.7; }, amp: 0.34, dark: 0.3, light: 1, hi: 0.93, v: [0, 0] },       // Glass: frost
  { f: (x, y) => { const c = Math.abs(soft(x, y, 6, 6, 12) * 0.65 + soft(x, y, 13, 13, 13) * 0.35 - 0.5); return c < 0.025 ? 1 : 0.6 - c; }, amp: 0.42, dark: 0.1, light: 0.7, hi: 0.93, v: [0, 0] },    // Loam: roots
  { f: (x, y) => soft(x, y, 40, 40, 14) * 0.5 + soft(x, y, 6, 6, 15) * 0.5, amp: 0.2, dark: 0.07, light: 0.22, hi: 0.7, blur: 0.5, v: [0, 0] },                                                        // Spark: dark air, and what runs through it
];
export class Hold {
  constructor(hud) { this.hud = hud; this.cv = el('canvas', 'px edges'); hud.root.prepend(this.cv); this.mark = canvas(38, 28); this.mark.classList.add('holdmark'); hud.root.append(this.mark); this.M = new Pix(38, 28); this.c = 0; this.f = -1; this.k = ''; this.tone = -1; }
  update(dt, t, h, calm) {
    fade(this.mark, !!h); this.c = damp(this.c, h ? clamp(h.close || 0, 0, 1) : 0, h ? 6 : 3, dt); const on = this.c > 0.012; fade(this.cv, on); if (this.wire && (!on || this.now !== 7)) fade(this.wire, this.lit = false);
    if (h) { const full = h.k >= 0.995, n = full ? 18 : Math.min(17, Math.round(clamp(h.k, 0, 1) * 18)), k = `${h.tone}|${n}|${full ? Math.floor(t * 8) : ''}`; if (k !== this.k) { this.k = k; this._mark(h.tone, n / 18, full, calm ? 0 : t); } this.now = h.tone; }
    if (!on || this.now === undefined) return; const { W, H } = this.hud.ui;
    if (this.W !== W || this.H !== H) { this.W = W; this.H = H; this.im = new ImageData(W, H); this.px = new Uint32Array(this.im.data.buffer); this.d = new Float32Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = Math.abs((x + 0.5) / W * 2 - 1), b = Math.abs((y + 0.5) / H * 2 - 1); this.d[i] = 1 - Math.cbrt(a * a * a + b * b * b); } this.cv.width = W; this.cv.height = H; sized(this.cv); this.g = this.cv.getContext('2d'); this.f = -1; }
    if (this.tone !== this.now) { this.tone = this.now; const f = HARD[this.tone].f, G = this.G || (this.G = new Float32Array(T * T)), ink = (k) => { const c = srgb(mix([0.0024, 0.0027, 0.004], TINT[this.tone], k)); return c[0] | c[1] << 8 | c[2] << 16; }; for (let y = 0, i = 0; y < T; y++) for (let x = 0; x < T; x++, i++) G[i] = f(x, y); if (FINE.on && (this.tone === 0 || this.tone === 7)) for (let n = 0; n < 3; n++) { const o = G.slice(), at = (x, y) => o[(y & (T - 1)) * T + (x & (T - 1))]; for (let y = 0, i = 0; y < T; y++) for (let x = 0; x < T; x++, i++) G[i] = (at(x, y) * 2 + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 6; }          /* soft, where there is no grain to hide in */ this.dark = ink(HARD[this.tone].dark); this.lite = ink(HARD[this.tone].light); this.f = -1; }
    const f = calm ? Math.round(this.c * 60) : Math.floor(t * 12); if (f !== this.f) { this.f = f; this._edges(calm ? 0 : t); }          // twelve times a second is enough for weather
  }
  _edges(t) {
    const { W, H, d, px, G, dark, lite } = this, Q = HARD[this.tone], reach = this.c * 0.56, ox = Math.floor(t * Q.v[0]) & (T - 1), oy = Math.floor(t * Q.v[1]) & (T - 1), amp = Q.amp * Math.min(1, this.c * 3), hi = Q.hi, blur = Q.blur || 0, end = reach + amp * 0.5; px.fill(0); const bolts = [];
    for (let y = 0, i = 0; y < H; y++) { const row = ((y + oy) & (T - 1)) * T; for (let x = 0; x < W; x++, i++) { const e = d[i]; if (e > end) continue; const g = G[row + ((x + ox) & (T - 1))], a = (reach - e + (g - 0.5) * amp) * 5; if (a <= 0) continue; if (FINE.on) { const l = Math.max(0, Math.min(1, (g - hi) / (0.06 + blur) + 0.5)), q = (n) => (dark >> n & 255) + ((lite >> n & 255) - (dark >> n & 255)) * l; px[i] = (q(0) | q(8) << 8 | q(16) << 16 | Math.min(236, a * 215) << 24) >>> 0; continue; } const b = bayer(x, y); if (a < b * 0.9) continue; px[i] = ((g + (b - 0.5) * blur > hi ? lite : dark) | (a > 1.1 ? 236 : 178) << 24) >>> 0; } }
    if (this.tone === 7) for (let n = 0; n < 5; n++) { const s = hash2(Math.floor(t * 7) + n * 31, 77); if (unit(s) > 0.5 * this.c + 0.15) continue; const a = unit(hash2(s, 1)) * TAU; let way = null, x = W / 2 * (1 + Math.cos(a) * 1.1), y = H / 2 * (1 + Math.sin(a) * 1.1), q = 0; for (let i = 0; i < 160; i++) { if (i % 6 === 0) q = (unit(hash2(s, i + 9)) - 0.5) * 2.4; x -= Math.cos(a + q); y -= Math.sin(a + q); if (FINE.on) { if (x < 0 || y < 0 || x >= W || y >= H) continue; if (d[(y | 0) * W + (x | 0)] > reach + 0.1) break; if (!way) bolts.push(way = []); way.push(x, y); continue; } const X = x | 0, Y = y | 0, j = Y * W + X; if (X < 1 || Y < 0 || X >= W || Y >= H) continue; if (d[j] > reach + 0.1) break; px[j] = 0xfffbfee8; px[j - 1] = 0xb0d9e3ab; } }          // bytes run a b g r
    this.g.putImageData(this.im, 0, 0); if (FINE.on) this._bolts(bolts);
  }
  // what runs through the air: over the soft edges, on a picture as fine as the screen
  _bolts(L) {
    if (!L.length && !this.lit) return; const { W, H } = this, k = FINE.k, c = this.wire || (this.wire = (() => { const e = el('canvas', 'px edges smooth'); this.cv.after(e); return e; })()); this.lit = L.length > 0; fade(c, this.lit); if (c.width !== Math.round(W * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); c.style.width = this.cv.style.width; c.style.height = this.cv.style.height; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, 0, 0); g.lineJoin = g.lineCap = 'round';
    for (const P of L) for (const [w, s] of [[3.2, 'rgba(120,226,236,.28)'], [0.9, 'rgb(232,254,251)']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]); g.stroke(); }
  }
  _mark(tone, level, full, t) { const P = this.M.clear(), c = srgb(TINT[tone]), p = Math.sin(t * 3.2) * 0.5 + 0.5; if (full && FINE.on) P.vec((g) => glowOn(g, 19, 14, 4, 16 + p * 3, c, 0.7)); else if (full) for (let y = 0; y < 28; y++) for (let x = 0; x < 38; x++) P.set(x, y, c, 0.5 * sift(0.85 * (1 - (Math.hypot(x - 18.5, y - 13.5) - 6) / (9 + p * 4)), x, y)); drawMark(P, tone, 10, 5, { k: 2, level, halo: true }); P.into(this.mark); }
}

// ---- the flask one carries: full in its colour with its mark on it, or running down while it works
const DARK = [VOID, VOID, [16, 18, 26], [16, 18, 26], [16, 18, 26]], CLEAR = [186, 204, 212];
export class Flask {
  constructor(hud) { this.cv = canvas(19, 25); this.cv.classList.add('flask'); this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', 'the drink bottle'); hud.root.append(this.cv); this.P = new Pix(19, 25); this.k = ''; }
  update(t, s, calm) {
    fade(this.cv, !!s); if (!s) return; const at = s.left !== null && s.left !== undefined, L = at ? clamp(s.left, 0, 1) : 1, k = `${s.tone}|${at ? Math.round(L * 60) : 'full'}|${at && !calm ? Math.floor(t * 8) : 0}`; if (k === this.k) return; this.k = k;
    const P = this.P.clear(), R = ramp(TINT[s.tone]), wide = (y) => (y < 3 ? 3.5 : y < 9 ? 2.5 : Math.min(8.5, 2.5 + (y - 8) * 1.25)) - Math.max(0, y - 22), top = 24 - 15 * L, low = at && !calm && L < 0.2 && Math.floor(t * 3) % 2 === 0; if (FINE.on) { P.vec((g) => { const body = () => { g.beginPath(); g.moveTo(7, 2.4); g.lineTo(7, 8.5); g.lineTo(1.6, 20.6); g.quadraticCurveTo(0.6, 24, 4, 24); g.lineTo(15, 24); g.quadraticCurveTo(18.4, 24, 17.4, 20.6); g.lineTo(12, 8.5); g.lineTo(12, 2.4); g.closePath(); }; g.lineJoin = 'round'; body(); g.lineWidth = 2.6; g.strokeStyle = css(VOID, 0.6); g.stroke(); g.fillStyle = css(VOID, 0.55); g.fill(); g.save(); g.clip(); const l = g.createLinearGradient(1, 0, 18, 0); l.addColorStop(0, css(R[3])); l.addColorStop(1, css(R[1])); g.fillStyle = l; const y = Math.max(9, top); g.beginPath(); g.moveTo(0, 26); for (let x = 0; x <= 19; x++) g.lineTo(x, y + (at && !calm ? Math.sin(x * 0.9 + t * 6) * 0.5 : 0)); g.lineTo(19, 26); g.fill(); g.strokeStyle = css(R[4]); g.lineWidth = 0.7; g.beginPath(); for (let x = 0; x <= 19; x++) g.lineTo(x, y + (at && !calm ? Math.sin(x * 0.9 + t * 6) * 0.5 : 0)); g.stroke(); if (at && !calm) for (let i = 0; i < 3; i++) { const q = (t * 0.9 + i / 3) % 1, Y = 23 - q * 14; if (Y > top + 1) { g.fillStyle = css(R[4], 0.9); g.beginPath(); g.arc(9.5 + Math.sin(i * 5 + t) * 3, Y, 0.7, 0, TAU); g.fill(); } } g.restore(); body(); g.lineWidth = 0.9; g.strokeStyle = css(CLEAR, low ? 0.5 : 0.95); g.stroke(); g.fillStyle = css([132, 112, 90]); g.beginPath(); g.roundRect(6.4, 0.4, 6.2, 2.4, 0.7); g.fill(); if (L > 0.75) shapeOn(g, `n${s.tone}`, 5.3, 13.5, 8.6, [14, 16, 24], { a: 0.85 }); }).into(this.cv); return; }
    for (let y = 0; y < 25; y++) { const h = wide(y); for (let x = Math.ceil(-h - 1); x <= h + 1; x++) { const X = 9 + x, e = Math.abs(x) - h, wave = at && !calm ? Math.sin(x * 0.9 + t * 6) * 0.6 : 0; if (e > 0) P.set(X, y, VOID, 0.7); else if (y < 2) P.set(X, y, [122, 104, 84]); else if (e > -1 || y === 24) P.set(X, y, CLEAR, low ? 0.5 : 0.95); else if (y >= Math.max(9, top + wave)) P.set(X, y, y - top - wave < 1 ? R[4] : R[x < -3 ? 3 : x > 3 ? 1 : 2]); else P.set(X, y, VOID, 0.55); } }
    if (at && !calm) for (let i = 0; i < 3; i++) { const q = (t * 0.9 + i / 3) % 1, y = 23 - q * 14; if (y > top + 1) P.set(9 + Math.round(Math.sin(i * 5 + t) * 3), y, R[4]); } if (L > 0.75) drawMark(P, s.tone, 5, 13, { ramp: DARK, a: 0.85 }); P.into(this.cv);
  }
}

// ---- a page of the letter: a sheet of old paper held at the side, all of it at once, while the picture stays free.
// E, a click or a tap puts it away, or walking on for as long as it takes to read
let GRAIN = null;
export function paper(e) {                                     // the sheet itself, here and in the book
  if (!GRAIN) { const P = new Pix(64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const h = unit(hash2(x * 67 + y, 31)), v = soft(x * 4, y * 4, 3, 4, 32) * 0.7 + h * 0.3; P.set(x, y, h > 0.996 ? [172, 160, 136] : v > 0.52 + bayer(x, y) * 0.3 ? [204, 196, 175] : v < 0.12 + bayer(x, y) * 0.3 ? [194, 184, 161] : [199, 190, 168]); } GRAIN = P.into(document.createElement('canvas')).toDataURL(); }
  e.classList.add('sheet'); e.style.backgroundImage = `linear-gradient(transparent calc(50% - .1rem), rgba(92, 74, 46, .26) 0 50%, rgba(255, 250, 232, .3) 0 calc(50% + .1rem), transparent 0), url(${GRAIN})`; return e;
}
export class Letter {
  constructor(hud) {
    this.hud = hud; this.root = el('div', 'inhand', hud.root); this.root.setAttribute('role', 'document'); this.root.setAttribute('aria-label', 'a page of the letter'); this.page = paper(el('div', '', this.root)); this.foot = el('div', 'putaway', this.root); this.s = null;
    const mine = (e) => { if (this.s && this.s.t > 0.7 && !hud.ui.busy) { this.hush(); e.stopImmediatePropagation(); e.preventDefault(); } };          // before the hands hear of it
    addEventListener('keydown', (e) => { if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) mine(e); }, true); let at = null;
    // a click that also has to take hold of the pointer goes on to do so. A finger must come down on the paper and lift there: the same thumb walks
    addEventListener('pointerdown', (e) => { if (!this.s || hud.ui.busy) return; if (e.pointerType === 'mouse') { if (e.button === 0) hud.ui.input?.locked ? mine(e) : this.hush(); return; } const b = this.page.getBoundingClientRect(); at = e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom + 40 ? [e.pointerId, e.clientX, e.clientY, performance.now()] : null; }, true);
    addEventListener('pointerup', (e) => { if (at && e.pointerId === at[0] && Math.hypot(e.clientX - at[1], e.clientY - at[2]) < 12 && performance.now() - at[3] < 500 && !hud.ui.busy) this.hush(); at = null; }, true);
  }
  open(lines) { lines = lines.filter(Boolean); if (!lines.length) return; clear(this.page); for (const l of lines) el('p', '', this.page, l); this.k = null; this.s = { t: 0, walked: 0, long: 3 + lines.length * 1.3 }; fade(this.root, true); }
  hush() { if (!this.s || this.s.t < 0.7) return false; this.s = null; fade(this.root, false); return true; }
  update(dt, away) {
    const s = this.s; if (!s || away) return; s.t += dt; const ui = this.hud.ui, I = ui.input, k = ui.touchscreen ? '' : I?.last === 'pad' ? 'X' : 'E'; if (k !== this.k) { this.k = k; clear(this.foot); if (k) key(this.foot, k); el('span', '', this.foot, k ? 'close' : 'tap to close'); }
    if (I && Math.hypot(I.move[0], I.move[1]) > 0.3) s.walked += dt; if (s.walked > s.long || (I?.pressed.has('use') && s.t > 0.7)) this.hush();
  }
}

// ---- gathering and making. One language again: how strong a thing is, is a stack of short lines, from the bottom up; how many
// pieces, small squares in a row. Bright is there, a hollow one is still missing
//   drawProp(P, prop, x, y, c, k)   propMark(prop, 9 | 18)      hard: a point that glances off a slab, light: a feather, springy: a coil, live: a bolt, clear: a pane
//   drawPlan(P, plan, x, y, size 9 | 16 | 32, slots)            the outline of a thing; slots: [{ have, n, tint }] in the plan's order, each part filled as far as one has it
//   drawKind(P, kind, x, y, c)      what a thing gives          drawStat(P, stat, x, y, c)      what a tool can do, small
//   drawLines(P, x, y, { need, have, c, k, w, a })              the stack; its bottom line at y, k: how tall a line is      drawPips(P, x, y, n, have, c)
export const PROP_INK = { hard: [186, 198, 216], light: [240, 234, 214], springy: [150, 214, 176], live: [255, 196, 112], clear: [138, 214, 232] };
const PROP = {
  hard: ['.#######.', '..#####..', '...###...', '#...#...#', '.#.....#.', '.........', '#########', '#########', '#########'], light: ['......###', '....#####', '...###.##', '..###.##.', '..##.###.', '.##.###..', '.#.###...', '.#.......', '#........'],
  springy: ['.#######.', '......##.', '...###...', '.##......', '...###...', '......##.', '...###...', '.##......', '.#######.'], live: ['....####.', '...####..', '...###...', '..######.', '.######..', '...###...', '..###....', '..##.....', '..#......'], clear: ['#########', '#.....#.#', '#....#..#', '#...#..##', '#..#..#.#', '#.#..#..#', '##..#...#', '#..#....#', '#########'],
};
const PLAN = {
  blade: ['.............11.', '............111.', '...........111..', '..........111...', '.........111....', '........111.....', '.......111......', '......111.......', '..3..111........', '..33111.........', '...322..........', '...223..........', '..33.33.........', '.33.............', '.3..............', '................'],
  lance: ['..............11', '.............111', '............111.', '............11..', '...........3....', '..........3.....', '.........32.....', '........322.....', '.......3........', '......3.........', '....23..........', '....23..........', '...3............', '..3.............', '.3..............', '................'],
  maul: ['.........11.....', '........1111....', '.......113311...', '......1133331...', '.....11332333...', '......13322331..', '.......3323311..', '......3.33311...', '.....33..111....', '....33....1.....', '...33...........', '..33............', '.33.............', '.3..............', '................', '................'],
  plating: ['..33........33..', '.33.11111111.33.', '.3.1111111111.3.', '.3.1111111111.3.', '.3..11111111..3.', '.3.2222222222.3.', '.3..11111111..3.', '....11111111....', '....11111111....', '....22222222....', '....11111111....', '.....111111.....', '.....111111.....', '......2222......', '......1111......', '.......11.......'],
  builder: ['................', '..11111111......', '.1111111111.....', '.11222221111....', '.112222211111111', '.112222211111111', '.11222221111....', '.1111111111.....', '..11111111......', '....111.........', '....111..1......', '....1111.1......', '....11111.......', '....111.........', '....111.........', '................'],
  pocket: ['.....2222.......', '....2....2......', '....2....2......', '...11111111.....', '..1111111111....', '.111111111111...', '.112222222211...', '.112222222211...', '.111111111111...', '.111111111111...', '..1111111111....', '...11111111.....', '..00..00..00....', '.00...00...00...', '.0....00....0...', '................'],
  glove: ['.....1..1.......', '....11.11.1.....', '....11.11.11....', '....11.11.11....', '....11.11.11....', '.1..11111111....', '.11.11111111....', '.111112222111...', '..11122222211...', '...1122222211...', '....111222111...', '.....1111111....', '.....0000000....', '.....2222222....', '.....2222222....', '.....0000000....'],
  radar: ['................', '1..............1', '11.....22.....11', '.11....22....11.', '.111...22...111.', '..1111.22.1111..', '...1111221111...', '....11122111....', '......1221......', '.......00.......', '.......00.......', '......0000......', '.....00..00.....', '....00....00....', '...0000000000...', '................'],
  cooker: ['.....2....2.....', '....2....2......', '.....2....2.....', '......2....2....', '.....2....2.....', '................', '.11111111111111.', '1111111111111111', '.1............1.', '.1.2222222222.1.', '.1.2........2.1.', '.1.2222222222.1.', '.1............1.', '..111111111111..', '...00......00...', '................'],
  refinery: ['...1111111111...', '..1..........1..', '..1..........1..', '...1111111111...', '....11111111....', '.....222222.....', '......2222......', '.......22.......', '.......22.......', '...1111111111...', '..111111111111..', '..11.222222.11..', '..11.222222.11..', '..111111111111..', '...0000000000...', '................'],
  bike: ['................', '................', '.........33.....', '...........3....', '.2222......3....', '22222222..111...', '.11111111111111.', '1111111111111111', '1111.111111.1111', '.11..........11.', '.111........111.', '1111........1111', '0000........0000', '................', '.00..........00.', '................'],
  scooter: ['................', '................', '................', '......222.......', '.....2...2......', '22...2...2......', '22.1111111111...', '2211111111111111', '2211111111111111', '22.1111111111...', '22...2...2......', '.....2...2......', '......222.......', '................', '................', '................'],
  drive: ['.....111111.....', '...11......11...', '..1..........1..', '.1....2222....1.', '.1...222222...1.', '1...22222222...1', '1..2222002222..1', '1..2220000222..1', '1..2220000222..1', '1..2222002222..1', '1...22222222...1', '.1...222222...1.', '.1....2222....1.', '..1..........1..', '...11......11...', '.....111111.....'],
  jets: ['......1111......', '......1111......', '.....111111.....', '..2...1111...2..', '.22...1111...22.', '.22...1111...22.', '222..111111..222', '222.11111111.222', '.22.11111111.22.', '..2..000000..2..', '......0000......', '.....000000.....', '......0000......', '.......00.......', '......0000......', '.......00.......'],
  hold: ['................', '................', '...1111111111...', '..122221222221..', '.12222212222221.', '1222222122222221', '1222222122222221', '1222222122222221', '1111111111111111', '1222222122222221', '1222222122222221', '1222222122222221', '.12222212222221.', '..122221222221..', '...1111111111...', '................'],
  cutter: ['.......11.......', '.......11.......', '....1..11..1....', '...11..11..11...', '...11..11..11...', '...11......11...', '....11....11....', '.....1.00.1.....', '.....1....1.....', '.....1.00.1.....', '.....111111.....', '......2222......', '.......22.......', '......2222......', '......2222......', '.......22.......'],
  rod: ['.............111', '............11.2', '...........11..2', '..........11...2', '.........11....2', '........11.....2', '.......11......2', '..222.11.......2', '.2...211.......2', '.2...21........2', '.2...2.......2.2', '..22211......2.2', '..11.........222', '.11.............', '11..............', '................'],
  lamp: ['......0000......', '.....0....0.....', '......0000......', '.....000000.....', '....22....22....', '...22..11..22...', '..22..1111..22..', '..2..111111..2..', '..2..111111..2..', '..2..111111..2..', '..22..1111..22..', '...22..11..22...', '....22....22....', '.....000000.....', '......0000......', '................'],
  bag: ['....11111111....', '...11......11...', '...1........1...', '..111111111111..', '..122212212221..', '..122212212221..', '.12222122122221.', '.12222122122221.', '.12222122122221.', '.12222122122221.', '.12222122122221.', '..122212212221..', '..122212212221..', '...1222112221...', '....11111111....', '................'],
  scanner: ['.....222222.....', '...22......22...', '..2...1111...2..', '..2..111111..2..', '.2..11111111..2.', '.2..11111111..2.', '.2..11111111..2.', '..2..111111..2..', '..2...1111...2..', '...22......22...', '.....222222.....', '.......00.......', '......2222......', '.......00.......', '......2222......', '.......00.......'],
  boots: ['.....2222222....', '.....2222222....', '.....0.....0....', '.....2222222....', '.....2222222....', '.....0.....0....', '.....2222222....', '.....22222222...', '.....0.....000..', '.....0.......00.', '.....0000000000.', '................', '..1111111111111.', '.11..........11.', '.11........11...', '..11111111......'],
  wing: ['................', '................', '1..............1', '11............11', '121..........121', '1221...11...1221', '12221..11..12221', '122121.11.121221', '1221221111221221', '.12212211221221.', '.12.12211221.21.', '..1..12..21..1..', '......1..1......', '................', '................', '................'],
};
const PLAN9 = {
  blade: ['.......11', '......111', '.....111.', '....111..', '.3.111...', '..321....', '..223....', '.3..3....', '3........'],
  lance: ['.......11', '.......11', '......3..', '.....32..', '....3....', '..23.....', '..23.....', '.3.......', '3........'],
  maul: ['....11...', '...1331..', '..133331.', '...322331', '...322331', '..3.3331.', '.3...11..', '3........', '.........'],
  plating: ['3.11111.3', '3.11111.3', '3.11111.3', '3.22222.3', '3.11111.3', '..11111..', '..22222..', '...111...', '....1....'],
  builder: ['.........', '.11111...', '1122111..', '112211111', '1122111..', '.11111...', '..11.....', '..111....', '..11.....'],
  pocket: ['...222...', '..2...2..', '..11111..', '.1111111.', '.1222221.', '.1111111.', '..11111..', '.0..0..0.', '0...0...0'],
  glove: ['..1.1.1..', '..1.1.1.1', '..11111.1', '1.1111111', '111222111', '.1122211.', '..11111..', '..00000..', '..22222..'],
  radar: ['1.......1', '11.....11', '.1112111.', '..11211..', '...121...', '....2....', '....0....', '...000...', '..00000..'],
  cooker: ['..2..2...', '...2..2..', '..2..2...', '.........', '111111111', '1.22222.1', '1.......1', '.1111111.', '.0.....0.'],
  refinery: ['.1111111.', '1.......1', '.1111111.', '..22222..', '...222...', '....2....', '..11111..', '.1122211.', '.0000000.'],
  bike: ['.....33..', '......3..', '2222..1..', '111111111', '111111111', '.1.....1.', '000...000', '.........', '.0.....0.'],
  scooter: ['.........', '...22....', '2..22....', '211111...', '211111111', '211111...', '2..22....', '...22....', '.........'],
  drive: ['..11111..', '.1.....1.', '1..222..1', '1.22222.1', '1.22022.1', '1.22222.1', '1..222..1', '.1.....1.', '..11111..'],
  jets: ['...111...', '...111...', '2..111..2', '22.111.22', '221111122', '2.11111.2', '...000...', '....0....', '...000...'],
  hold: ['.1111111.', '122212221', '122212221', '122212221', '111111111', '122212221', '122212221', '122212221', '.1111111.'],
  cutter: ['....1....', '.1..1..1.', '.1..1..1.', '.11...11.', '..1.0.1..', '..1.0.1..', '..11111..', '....2....', '....2....'], rod: ['.......11', '......1.2', '.....1..2', '....1...2', '.22.1...2', '2..21...2', '.221..2.2', '.1....222', '1........'], lamp: ['...000...', '...0.0...', '..00000..', '.2..1..2.', '2..111..2', '2..111..2', '.2..1..2.', '..00000..', '...000...'],
  bag: ['..11111..', '.1.....1.', '111111111', '122212221', '122212221', '122212221', '122212221', '.1221221.', '..11111..'], scanner: ['..22222..', '.2.111.2.', '2.11111.2', '2.11111.2', '.2.111.2.', '..22222..', '....0....', '...222...', '....2....'], boots: ['..22222..', '..0...0..', '..22222..', '..0...0..', '..22222..', '..0....0.', '..000000.', '.........', '.1111111.'], wing: ['.........', '..1...1..', '.121.121.', '122212221', '122212221', '12.212.21', '1...1...1', '1...1...1', '.........'],
};
const KINDS = {
  wood: ['...###...', '.#######.', '#########', '#########', '.#######.', '....#....', '....#....', '....#....', '...###...'], heart: ['.#######.', '#########', '#########', '.#######.', '...###...', '...#.#...', '...###...', '..#####..', '.#######.'], stone: ['.........', '.........', '...###...', '..#####..', '.#######.', '.########', '#########', '#########', '.#######.'], metal: ['.........', '...###...', '..#.####.', '.###.###.', '.####.###', '###.##.##', '##.####.#', '#########', '.#######.'],
  crystal: ['....#....', '...###...', '...###..#', '.#.###.##', '##.###.##', '##.######', '##.######', '.#######.', '.#######.'], fibre: ['#...#...#', '#...#...#', '.#..#..#.', '.#..#..#.', '.#..#..#.', '..#.#.#..', '..#.#.#..', '...###...', '...###...'], flower: ['..##.##..', '.###.###.', '.##...##.', '...###...', '.##...##.', '.###.###.', '..#####..', '....#....', '....#....'], fungus: ['..#####..', '.#######.', '#########', '#########', '...###...', '...###...', '...###...', '...###...', '..#####..'],
  kelp: ['..##.....', '...##....', '....##...', '....##...', '...##....', '..##.....', '..##.....', '...##....', '....##...'], fish: ['.........', '..####..#', '.######.#', '#.######.', '########.', '.######.#', '..####..#', '.........', '.........'], being: ['.........', '.#.....#.', '.##...##.', '.#######.', '.#.###.#.', '.#######.', '..#####..', '...###...', '.........'],
}; KINDS.life = KINDS.being; KINDS.cave = ['..#####..', '.#######.', '####.####', '###...###', '###...###', '##.....##', '##.....##', '##.....##', '#.......#']; KINDS.machine = ['..#####..', '.#.....#.', '.#.###.#.', '.#.###.#.', '.#.....#.', '..#####..', '....#....', '...###...', '..#####..']; KINDS.pearl = ['.........', '..#####..', '.#.....#.', '#.......#', '#..###..#', '.#######.', '#..###..#', '.#.....#.', '..#####..']; KINDS.keep = ['...###...', '..#...#..', '.#######.', '.#..#..#.', '.#######.', '.#..#..#.', '.#..#..#.', '.#######.', '.........']; KINDS.scrap = ['.........', '.######..', '.#....#..', '.#.##.###', '.#.##...#', '.####...#', '...#....#', '...######', '.........'];
const STAT = {
  speed: ['.........', '#...#....', '##..##...', '.##..##..', '..##..##.', '.##..##..', '##..##...', '#...#....', '.........'], gain: ['...###...', '...###...', '...###...', '.........', '###...###', '###...###', '###...###', '.........', '.........'], far: ['.........', '.....#...', '......#..', '#.....##.', '#.#######', '#.....##.', '......#..', '.....#...', '.........'], ease: ['.........', '......##.', '....##..#', '...#....#', '..#.....#', '.#.....##', '.#.....##', '#........', '#........'],
  lure: ['...#.....', '..###....', '...#.....', '.........', '..####..#', '.######.#', '#.######.', '.######.#', '..####..#'], light: ['....#....', '.#.....#.', '...###...', '..#####..', '#.#####.#', '..#####..', '...###...', '.#.....#.', '....#....'], room: ['###...###', '#.......#', '#..###..#', '...###...', '...###...', '...###...', '#..###..#', '#.......#', '###...###'], level: ['..#####..', '.#.....#.', '#..###..#', '..#...#..', '....#....', '...###...', '....#....', '....#....', '....#....'],
  leap: ['...##....', '..#..#...', '.#....#..', '.#..#.#.#', '#....###.', '#.....#..', '.........', '#########', '.........'], glide: ['#........', '###......', '.####....', '..#####..', '...######', '.........', '##.......', '..###....', '.....####'],
}; STAT.quick = STAT.pace = STAT.speed; STAT.glow = STAT.light;
const SHIPLET = ['...#...', '...#...', '..###..', '..###..', '.#####.', '##.#.##', '...#...'];          // the ship, as on the line that shows the way
const DIM = [92, 102, 118], big = new Map(), vivid = (c) => srgb(shift(c, { l: Math.max(0, 0.76 - toLab(c)[0]), c: 1.6 }));
const grow = (rows, k) => {                                      // twice as large, its slopes kept as slopes
  if (k < 2) return rows; const id = rows.join() + k; if (big.has(id)) return big.get(id); const at = (x, y) => rows[y]?.[x] ?? '.', out = []; for (let y = 0; y < rows.length; y++) { let a = '', b = ''; for (let x = 0; x < rows[0].length; x++) { const p = at(x, y), u = at(x, y - 1), d = at(x, y + 1), l = at(x - 1, y), r = at(x + 1, y), f = (m, n, o, q) => (m === n && m !== o && n !== q ? m : p); a += f(l, u, r, d) + f(u, r, l, d); b += f(d, l, u, r) + f(r, d, l, u); } out.push(a, b); } big.set(id, out); return out;
};
function stamp(P, rows, x, y, c, a = 1, halo = false) {
  const h = rows.length, w = rows[0].length, on = (i, j) => rows[j]?.[i] !== undefined && rows[j][i] !== '.'; if (halo) for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1) || on(i - 1, j - 1) || on(i + 1, j - 1) || on(i - 1, j + 1) || on(i + 1, j + 1))) P.set(x + i, y + j, VOID, 0.75 * a);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) P.set(x + i, y + j, c, a); return P;
}
export const drawProp = (P, prop, x, y, c = PROP_INK[prop], { k = 1, a = 1, halo = false } = {}) => (FINE.on ? shape(P, prop, x, y, 9 * k, c, { a, halo }) : stamp(P, grow(PROP[prop], k), x, y, c, a, halo));
// in the drawn look a kind of matter is a piece of it, and what is no matter is a sign
export const drawKind = (P, kind, x, y, c, { a = 1, halo = false } = {}) => (FINE.on ? (hasShape(kind) ? shape(P, kind, x, y, 9, c, { a, halo }) : P.vec((g) => { const q = piecePix({ kind, seed: 3, tint: c.map((v) => (v / 255) ** 2.2) }, 12); if (!q) return; if (halo) glowOn(g, x + 4.5, y + 4.5, 3, 8, VOID, 0.75 * a); g.globalAlpha = a; g.translate(x - 1.5, y - 1.5); q.paint(g); })) : stamp(P, KINDS[kind] || KINDS.stone, x, y, c, a, halo));
export const drawStat = (P, stat, x, y, c, { a = 1 } = {}) => stamp(P, STAT[stat] || STAT.speed, x, y, c, a);
const propMarks = new Map();
export function propMark(prop, size = 9, c = PROP_INK[prop]) { const k = size >= 18 ? 2 : 1, id = `${prop}${k}${c}`; if (!propMarks.has(id)) propMarks.set(id, drawProp(new Pix(9 * k), prop, 0, 0, c, { k })); const e = propMarks.get(id).canvas(); e.classList.add('mark'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', prop); return e; }
export function drawLines(P, x, y, { need = 0, have = 0, c = [240, 242, 232], k = 1, w = k > 1 ? 9 : 5, gap = 1, a = 1, miss = DIM, halo = false } = {}) {
  const n = Math.max(need, have); if (FINE.on) return P.vec((g) => { const H = k + gap, r = Math.min(k / 2, 0.8), box = (X, Y, W, D) => { g.beginPath(); g.roundRect(X, Y, W, D, r); }; if (halo) { g.fillStyle = css(VOID, 0.6 * a); g.beginPath(); g.roundRect(x - 1.2, y + 1 - n * H + gap - 1.2, w + 2.4, n * H - gap + 2.4, 1.6); g.fill(); } for (let l = 0; l < n; l++) { const Y = y + 1 - l * H - k; if (l < have) { box(x, Y, w, k); g.fillStyle = css(c, (l < need || !need ? 1 : 0.5) * a); g.fill(); } else { const t = k > 1 ? 0.7 : 0.4; box(x + t / 2, Y + t / 2, w - t, k - t); g.fillStyle = css(VOID, 0.6 * a); g.fill(); g.lineWidth = t; g.strokeStyle = css(miss, a); g.stroke(); } } });
  if (halo) for (let j = -1; j <= n * (k + gap) - gap; j++) for (let i = -1; i <= w; i++) P.set(x + i, y - j, VOID, 0.75 * a);
  for (let l = 0; l < n; l++) for (let j = 0; j < k; j++) for (let i = 0; i < w; i++) { const Y = y - l * (k + gap) - j, edge = !i || i === w - 1 || !j || j === k - 1; if (l < have) P.set(x + i, Y, c, (l < need || !need ? 1 : 0.5) * a); else if (edge && k > 2) P.set(x + i, Y, miss, a); else if (k <= 2) P.set(x + i, Y, miss, 0.75 * a); else P.set(x + i, Y, VOID, 0.7 * a); } return P;
}
export function drawPips(P, x, y, n, have, c, { a = 1, miss = DIM, k = 3 } = {}) { if (FINE.on) return P.vec((g) => { for (let i = 0; i < n; i++) { const on = i < have, t = on ? 0 : 0.7; g.beginPath(); g.roundRect(x + i * (k + 1) + t / 2, y + t / 2, k - t, k - t, k * 0.28); if (on) { g.fillStyle = css(c, a); g.fill(); } else { g.lineWidth = t; g.strokeStyle = css(miss, a); g.stroke(); } } }); for (let i = 0; i < n; i++) for (let q = 0; q < k; q++) for (let p = 0; p < k; p++) if (i < have) P.set(x + i * (k + 1) + p, y + q, c, a); else if (!p || !q || p === k - 1 || q === k - 1) P.set(x + i * (k + 1) + p, y + q, miss, a); return P; }
export const planRows = (plan, size = 16) => (size < 16 ? PLAN9[plan] || PLAN9.cutter : grow(PLAN[plan] || PLAN.cutter, size >= 32 ? 2 : 1));
export function drawPlan(P, plan, x, y, size = 16, slots = [], { a = 1, halo = false, miss = DIM, k = 0, ready = false } = {}) {
  const rows = planRows(plan, size), n = rows.length, at = (i, j) => rows[j]?.[i] ?? '.'; if (halo) stamp(P, rows, x, y, VOID, 0, true); const R = slots.map((s) => (s?.tint ? ramp(s.tint, { hi: 0.7 }) : null)), top = {}, low = {}; rows.forEach((r, j) => { for (const q of r) if (q > '0') { top[q] = Math.min(top[q] ?? j, j); low[q] = j + 1; } });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = at(i, j); if (q === '.') continue; if (halo) P.set(x + i, y + j, VOID, 0.75 * a); if (q === '0') { P.set(x + i, y + j, ready ? [236, 240, 232] : [120, 130, 144], a); continue; } const s = slots[q - 1], r = R[q - 1] || null, full = s ? clamp((s.have || 0) / (s.n || 1), 0, 1) : 0, cut = low[q] - (low[q] - top[q]) * full;
    if (r && full > 0 && j >= cut - 0.01) P.set(x + i, y + j, r[j - cut < 1 && full < 1 ? 4 : at(i, j - 1) === '.' || at(i - 1, j) === '.' ? 4 : 3], a); else if (size >= 32 && at(i - 1, j) === q && at(i + 1, j) === q && at(i, j - 1) === q && at(i, j + 1) === q) P.set(x + i, y + j, VOID, 0.6 * a); else P.set(x + i, y + j, miss, a * 0.9);
  } return P;
}

// a number of up to two digits, k dots to a dot, its middle at x, from y down
const NUM = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111' };
export function drawNumber(P, n, x, y, c, k = 2) { if (FINE.on) return P.text(String(n), x, y + 5 * k, 7.2 * k, c, VOID, true); const T = String(n), w = T.length * 4 * k - k, x0 = Math.round(x - w / 2); for (const pass of [0, 1]) [...T].forEach((d, i) => { for (let q = 0; q < 15; q++) if (NUM[d][q] === '1') for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const X = x0 + i * 4 * k + (q % 3) * k + a, Y = y + Math.floor(q / 3) * k + b; if (pass) P.set(X, Y, c); else for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) P.set(X + u, Y + v, VOID, 0.75); } }); }
// ---- on the thing itself: how hard it is, 1 to 4 lines. Those the tool has shine, those it lacks are hollow, and blink when the beam glances
// off. Around them an arc closes as the cut goes on
export class Mark {
  constructor(hud) { this.hud = hud; this.cv = canvas(35); this.cv.classList.add('bandmark'); this.cv.setAttribute('role', 'img'); hud.root.append(this.cv); this.P = new Pix(35); this.k = ''; }
  update(t, m, calm) {
    const on = !!m && (m.band > 0 || m.k > 0); fade(this.cv, on); if (!on) return; const { ui } = this.hud, u = ui.u, n = m.k === null || m.k === undefined ? -1 : Math.round(clamp(m.k, 0, 1) * 60), blink = m.dull ? (calm ? 1 : Math.floor(t * 7) % 2) : 2, k = `${m.band}|${m.tool}|${n}|${blink}|${!!m.near}`; if (k !== this.k) { this.k = k; this._draw(m, n / 60, blink); if (m.near) this._wave(); this.P.into(this.cv); this.cv.setAttribute('aria-label', `${m.band} lines, your tool has ${m.tool}`); }
    this.cv.style.transform = `translate(${(clamp(Math.round(m.x / u), 18, ui.W - 18) - 17) * u}px,${(clamp(Math.round(m.y / u), 18, ui.H - this.hud.high - 20) - 17) * u}px)`;
  }
  _draw(m, k, blink) {
    if (m.band > 4) { const P = this.P.clear(), ok = m.tool >= m.band; drawNumber(P, m.band, 17, 12, ok ? [240, 242, 232] : blink === 0 ? [122, 70, 62] : [255, 150, 116]); if (!FINE.on && !ok && m.tool !== undefined) drawPlan(P, 'cutter', 26, 13, 9, [], { halo: true, miss: [224, 112, 92] }); return this._arc(P, k); }
    const P = this.P.clear(), h = m.band * 4 - 1, y = 17 + (h >> 1), miss = blink === 0 ? [92, 60, 56] : blink === 1 ? [255, 122, 92] : [224, 112, 92]; if (!FINE.on && m.band > m.tool && m.tool !== undefined) drawPlan(P, 'cutter', 25, 13, 9, [], { halo: true, miss }); drawLines(P, 12, y, { need: m.band, have: Math.min(m.band, m.tool), c: [240, 242, 232], k: 3, w: 11, miss, halo: true });
    this._arc(P, k);
  }
  // a line to follow: this one is cut from close up (craft/cut.js wayOf)
  _wave() {
    const P = this.P, y = 28; if (FINE.on) return P.vec((g) => { const way = (w, c, a) => { g.lineWidth = w; g.strokeStyle = css(c, a); g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(11 + i * 13 / 24, y + Math.sin(i / 24 * TAU) * 1.7); g.stroke(); }; g.lineCap = g.lineJoin = 'round'; way(3, VOID, 0.7); way(1.1, [156, 240, 220], 1); });
    for (let i = 0; i < 13; i++) { const v = y + Math.round(Math.sin(i / 12 * TAU) * 1.6); for (const d of [-1, 1]) P.set(11 + i, v + d, VOID, 0.7); } for (let i = 0; i < 13; i++) P.set(11 + i, y + Math.round(Math.sin(i / 12 * TAU) * 1.6), [156, 240, 220], 1);
  }
  _arc(P, k) {
    if (k < 0) return; if (FINE.on) return P.vec((g) => { const at = 17.5, r = 14.6, arc = (q, w, c, a) => { g.lineWidth = w; g.strokeStyle = css(c, a); g.beginPath(); g.arc(at, at, r, -TAU / 4, -TAU / 4 + TAU * q); g.stroke(); }; g.lineCap = 'round'; arc(1, 2.9, VOID, 0.45); arc(1, 0.8, [196, 204, 214], 0.45); if (k > 0) { g.shadowColor = 'rgba(255,190,110,.75)'; g.shadowBlur = 2.4 * FINE.k; arc(k, 1.9, [255, 226, 176], 1); } }); for (let i = 0; i < 96; i++) { const a = (i + 0.5) / 96 * TAU - TAU / 4, on = i / 96 < k, x = 17.5 + Math.cos(a) * 14.5, Y = 17.5 + Math.sin(a) * 14.5; if (!on && i % 4) continue; if (on) { P.set(17.5 + Math.cos(a) * 15.7, 17.5 + Math.sin(a) * 15.7, VOID, 0.45); P.set(17.5 + Math.cos(a) * 13.3, 17.5 + Math.sin(a) * 13.3, VOID, 0.45); } P.set(x, Y, on ? [255, 226, 176] : [168, 176, 188], on ? 1 : 0.7); }
  }
}
// ---- after a scan: what each thing nearby would give, in its colour, and under it its lines
export class Found {
  constructor(hud) { this.hud = hud; this.pool = []; this.big = [0, 1, 2, 3, 4].map(() => { const r = el('div', 'scanned metalsign', hud.root), cv = canvas(17), P = new Pix(17); r.append(cv); const w = el('span', '', r); el('i', '', r); return { r, cv, P, w, k: '' }; }); }
  _one() { const cv = canvas(13, 21); cv.classList.add('scanned'); cv.setAttribute('aria-hidden', 'true'); this.hud.root.append(cv); const o = { cv, P: new Pix(13, 21), k: '', o: '' }; this.pool.push(o); return o; }
  // the large ones: a picture of it, the word, and a point down at the thing
  _metal(list, ui, u) {
    const L = list?.filter((m) => m.sign) || []; this.big.forEach((o, i) => { const m = L[i], on = !!m && m.a > 0.02 && m.x > 0 && m.x < ui.W * u && m.y > 0 && m.y < ui.H * u; fade(o.r, on); if (!on) return; const k = `${m.sign}|${m.tint}`; if (k !== o.k) { o.k = k; o.w.textContent = m.sign; const P = o.P.clear(); drawKind(P, m.kind, 4, 4, vivid(m.tint), { halo: true }); P.into(o.cv); } o.r.style.transform = `translate(${Math.round(clamp(m.x / u, 24, ui.W - 24)) * u}px,${Math.round(clamp(m.y / u, 34, ui.H - 20)) * u}px) translate(-50%, -100%)`; }); return list && L.length ? list.filter((m) => !m.sign) : list;
  }
  update(list) {
    const { ui } = this.hud, u = ui.u; list = this._metal(list, ui, u); const n = Math.min(24, list?.length || 0); while (this.pool.length < n) this._one();
    for (let i = 0; i < this.pool.length; i++) { const o = this.pool[i], m = i < n ? list[i] : null, on = !!m && m.a > 0.02 && m.x > 6 * u && m.x < (ui.W - 6) * u && m.y > 12 * u && m.y < (ui.H - 8) * u; fade(o.cv, on); if (!on) continue; const k = `${m.kind}|${m.band}|${m.tool}|${m.tint}|${!!m.want}`; if (k !== o.k) { o.k = k; this._draw(o, m); } const a = Math.min(1, m.a).toFixed(2); if (a !== o.o) o.cv.style.opacity = o.o = a; o.cv.style.transform = `translate(${(Math.round(m.x / u) - 6) * u}px,${(Math.round(m.y / u) - 10) * u}px)`; }
  }
  _draw(o, m) { const P = o.P.clear(); if (m.want && FINE.on) P.vec((g) => { g.strokeStyle = css([255, 236, 190]); g.lineWidth = 0.9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (const [x, y, i, j] of [[0.5, 0.5, 1, 1], [12.5, 0.5, -1, 1], [0.5, 12.5, 1, -1], [12.5, 12.5, -1, -1]]) { g.moveTo(x + i * 2.6, y); g.lineTo(x, y); g.lineTo(x, y + j * 2.6); } g.stroke(); }); else if (m.want) for (const [x, y, i, j] of [[0, 0, 1, 1], [12, 0, -1, 1], [0, 12, 1, -1], [12, 12, -1, -1]]) for (let q = 0; q < 3; q++) { P.set(x + i * q, y, [255, 236, 190]); P.set(x, y + j * q, [255, 236, 190]); }      // four corners: this fits an empty place
    const able = (m.tool ?? 9) >= (m.band || 0), c = vivid(m.tint || [0.5, 0.5, 0.5]); drawKind(P, m.kind, 2, 2, able ? c : mixed(c, [120, 128, 140], 0.6), { halo: true }); if (m.band > 4) drawNumber(P, m.band, 6, 13, able ? [240, 242, 232] : [255, 150, 116], 1); else if (m.band && FINE.on) P.vec((g) => { for (let i = 0; i < m.band; i++) { const y = 13 + (m.band - 1 - i) * 2, on = i < m.tool; g.fillStyle = css(VOID, 0.6); g.fillRect(2.4, y - 0.6, 8.2, 2.2); g.fillStyle = css(on ? [240, 242, 232] : [224, 112, 92]); if (on) g.fillRect(3, y, 7, 1); else { g.fillRect(3, y, 2, 1); g.fillRect(8, y, 2, 1); } } }); else if (m.band) for (let i = 0; i < m.band; i++) { const w = 7, y = 13 + (m.band - 1 - i) * 2; for (let x = -1; x <= w; x++) { P.set(3 + x, y - 1, VOID, 0.7); P.set(3 + x, y + 1, VOID, 0.7); } for (let x = 0; x < w; x++) if (i < m.tool || x < 2 || x > w - 3) P.set(3 + x, y, i < m.tool ? [240, 242, 232] : [224, 112, 92]); } P.into(o.cv); }
}
