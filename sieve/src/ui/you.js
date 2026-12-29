// Who you are, and how you came to be: the figure. Eight points, and a line for every two of them one can be at
// once: alight, held now; drawn, once held; barely there, never. Beneath it the cups you drank, one dot each: go
// back along them and it turns into who you were then. Beside it, the buttons of your coat.
// ui.open('you', { self, from(ring, i) -> 'Savol Dek, at dusk', parts(ring, i) -> [names], canLetGo, onLetGo(),
//   figure: { now: chord[8], pairs: [[a, b], ...] ever held, new: [a, b]|null }     new: that line is drawn as the page opens
//   pairInfo(a, b) -> { name, line } | null     null: a dark line, nothing is said
//   buttons: [tone, ...], dose: { chord }|null })
import { el, clear, holdButton, button } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { chordGlyph, natureMark, drawMark, drawFigure, drawButtons, figureAt, pairKey } from './glyph.js';
import { Pix, FINE, css, srgb, size as sized } from './pix.js';
import { pairsOf, PAIRS } from '../essence/pairs.js';
import { ranked } from '../essence/essence.js';
import { TINT, NAME } from '../essence/tones.js';
import { mix } from '../core/color.js';
import { gift, levelOf, lean, amount, cap, ask } from './text.js';

const first = (c) => ranked(c)[0] ?? 0;
export class You {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'You'); heading(ui, r, 'you'); this.page = pages(ui, 'you'); const body = el('div', 'body two you', r), left = el('div', 'left', body); this.right = el('div', 'right', body);
    this.S = ui.tall ? Math.min(ui.W - 54, 231) | 1 : Math.min(271, ui.H - 100) | 1; const fig = el('div', 'figure', left); this.cv = el('canvas', 'px lines', fig); this.cv.tabIndex = 0; this.cv.setAttribute('data-first', ''); this.cv.setAttribute('role', 'slider'); this.cv.setAttribute('aria-label', 'What you are, and what you have been'); this.cv._slide = (k) => this.along(k); this.coat = new Pix(13, this.S); this.cc = el('canvas', 'px coat', fig); this.P = new Pix(this.S); this.sel = -1; this.pin = false; this.born = 1; this.at8 = figureAt(this.S); this.path = el('div', 'path', left); this.path.tabIndex = 0; this.path.setAttribute('role', 'slider'); this.path.setAttribute('aria-label', 'Your rings, from the first to now'); this.path._slide = (k) => this.go(this.at + k); left.style.width = `${(this.S + 20) / 10}rem`; this.path.style.width = `${this.S / 10}rem`; this.figure();
    this.set(keep); if (d.figure?.new && !keep) { const [a, b] = d.figure.new; this.born = 0; this.choose(pairKey(a, b)); }
    this.cv.addEventListener('pointermove', (e) => { if (!this.pin) this.choose(this.under(e)); }); this.cv.addEventListener('pointerleave', () => { if (!this.pin) this.choose(-1); }); this.cv.addEventListener('pointerdown', (e) => { const k = this.under(e); this.pin = k >= 0 && !(this.pin && k === this.sel); this.choose(k); }); footing(ui, r, this.been.size ? [['A D', 'along the lines']] : []); this.path.addEventListener('pointerdown', (e) => { const f = (q) => { const b = this.path.getBoundingClientRect(); this.go(Math.round((q.clientX - b.left - 6 * ui.u) / Math.max(1, b.width - 12 * ui.u) * this.n)); }; f(e); this.path.setPointerCapture(e.pointerId); this.path.onpointermove = f; }); this.path.addEventListener('pointerup', () => { this.path.onpointermove = null; });
  }
  dark = (x, y) => 0.9 - 0.2 * Math.max(0, 1 - Math.hypot((x - 0.27) * 1.7, y - 0.5) * 2.6) + 0.05 * Math.abs(y - 0.5);
  set(at) { const s = this.d.self; this.rings = s.rings || []; this.n = this.rings.length; this.at = Math.min(at ?? this.n, this.n); this.cur = this.chordAt(this.at).slice(); this.held = this.heldAt(this.at); this.draw(); this.dots(); this.tell(); }
  keep() { return this.at; }
  move(d) { const a = document.activeElement, b = this.right.querySelector('button:not([disabled])'); if (a === this.cv && d === 'down') { if (this.sel >= 0) { this.pin = false; this.choose(-1); } if (this.n) this.path.focus(); else b?.focus(); return true; } if (a === this.path && d === 'up') { this.cv.focus(); return true; } if (a === this.path && d === 'down') { b?.focus(); return true; } if (this.right.contains(a) && d !== 'right') { (this.n ? this.path : this.cv).focus(); return true; } return false; }
  // ---- the figure
  figure() { const s = this.d.self, F = this.d.figure || {}; this.now = F.now || s.chord; this.been = new Set([...(F.pairs || []).map(([a, b]) => pairKey(a, b)), ...pairsOf(s).map((p) => pairKey(p.a, p.b))]); this.list = [...this.been].sort((a, b) => a - b); drawButtons(this.coat.clear(), this.d.buttons || s.buttons || []); sized(this.coat.into(this.cc)); }
  heldAt(i) { const s = this.d.self; if (i >= this.n) return new Set(pairsOf(s).map((p) => pairKey(p.a, p.b))); const c = this.rings[i].before, k = [...this.been].filter((q) => levelOf(c[q >> 3]) && levelOf(c[q & 7])).sort((p, q) => c[q >> 3] * c[q & 7] - c[p >> 3] * c[p & 7]); return new Set(k.slice(0, 3)); }
  along(k) { const L = this.list; if (!L.length) return; const i = L.indexOf(this.sel); this.pin = true; this.choose(i < 0 ? L[k > 0 ? 0 : L.length - 1] : L[(i + k + L.length) % L.length]); this.ui.bus.emit('ui-move', {}); }
  under(e) { const b = this.cv.getBoundingClientRect(), u = b.width / this.S, x = (e.clientX - b.left) / u, y = (e.clientY - b.top) / u, A = this.at8; let best = -1, bd = this.ui.touchscreen ? 13 : 7; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const [p, q] = A[i], vx = A[j][0] - p, vy = A[j][1] - q, L = Math.hypot(vx, vy), k = ((x - p) * vx + (y - q) * vy) / L; if (k < 12 || k > L - 12) continue; const d = Math.abs((x - p) * vy - (y - q) * vx) / L + (this.been.has(i * 8 + j) ? 0 : 1.5); if (d < bd) { bd = d; best = i * 8 + j; } } return best; }
  choose(k) { if (k === this.sel) return; this.sel = k; if (k < 0) this.born = 1; this.drawn = -1; this.tell(); }
  chordAt(i) { return i >= this.n ? this.now : this.rings[i].before; }          // who you were after i rings
  go(i) { i = Math.max(0, Math.min(this.n, i)); if (i === this.at) return; this.at = i; this.sel = -1; this.pin = false; this.held = this.heldAt(i); this.ui.bus.emit('ui-move', {}); this.dots(); this.tell(); }
  dots() {
    clear(this.path); const w = this.S - 12, gap = this.n ? Math.min(12, w / this.n) : 0, x0 = Math.round((w - gap * this.n) / 2) + 6; for (let i = 0; i <= this.n; i++) { const p = el('i', i === this.at ? 'here' : i < this.at ? 'past' : '', this.path); p.style.left = `${Math.round(x0 + i * gap) / 10}rem`; if (i) p.style.setProperty('--c', `rgb(${srgb(TINT[first(this.rings[i - 1].chord)])})`); }
    this.path.setAttribute('aria-valuemin', 0); this.path.setAttribute('aria-valuemax', this.n); this.path.setAttribute('aria-valuenow', this.at); this.path.setAttribute('aria-valuetext', this.at === this.n ? 'now' : this.at ? this.rings[this.at - 1].name || `ring ${this.at}` : 'before the first cup'); this.path.style.visibility = this.n ? '' : 'hidden';
  }
  draw(t = 0) { sized(drawFigure(this.P, { now: this.cur, been: this.been, held: this.held, sel: this.sel, born: this.born, lent: this.at >= this.n ? (this.d.dose || this.d.self.dose)?.chord : null, t, calm: this.ui.calm }).into(this.cv)); this.cv.setAttribute('aria-valuetext', this.sel >= 0 ? this.info(this.sel)?.name || 'not yet' : lean(this.chordAt(this.at), 8)); }
  info(k) { if (!this.been.has(k)) return null; const a = k >> 3, b = k & 7; if (this.d.pairInfo) return this.d.pairInfo(a, b); return PAIRS.find((p) => pairKey(p.a, p.b) === k) || null; }
  tell() {
    const r = clear(this.right), here = this.at === this.n, ring = this.at ? this.rings[this.at - 1] : null, c = this.chordAt(this.at), s = this.d.self;
    if (this.sel >= 0) { const k = this.sel, a = k >> 3, b = k & 7, I = this.info(k), P = new Pix(121, 22), on = this.held.has(k); if (I) { el('h1', 'place', r, I.name); el('p', 'line pairline', r, I.line); } drawMark(P, a, 1, 2, { k: 2, hollow: !I, a: I ? 1 : 0.7 }); drawMark(P, b, 102, 2, { k: 2, hollow: !I, a: I ? 1 : 0.7 }); if (FINE.on) P.vec((g) => { const q = g.createLinearGradient(22, 0, 99, 0); q.addColorStop(0, css(I ? srgb(TINT[a]) : [90, 98, 110])); q.addColorStop(1, css(I ? srgb(TINT[b]) : [90, 98, 110])); g.globalAlpha = on ? 1 : 0.7; g.lineWidth = 1; g.lineCap = 'round'; g.strokeStyle = q; if (!I) g.setLineDash([0.01, 4]); g.beginPath(); g.moveTo(22.5, 11.5); g.lineTo(98.5, 11.5); g.stroke(); }); else for (let i = 0; i < 77; i++) if (I || i % 4 === 0) P.set(22 + i, 11, I ? srgb(mix(TINT[a], TINT[b], i / 77)) : [90, 98, 110], on ? 1 : 0.7); const g = el('div', 'twomarks', r); g.append(P.canvas()); const w = el('div', '', g); el('span', '', w, NAME[a]); el('span', '', w, NAME[b]); if (I) el('p', 'from', r, on ? 'active' : 'not active'); return; }
    el('h1', 'place', r, here ? 'Now' : this.at ? 'Then' : 'Before'); const h = el('div', 'ringof', r);
    if (ring) { el('h3', '', h, cap(ring.name) || `${NAME[first(ring.chord)]} coffee`); const from = ring.from || this.d.from?.(ring, this.at - 1); if (from) el('div', 'from', h, `drunk ${/^(between|aboard|on|in|under) /.test(from) ? '' : 'at '}${from}`); const p = ring.parts || this.d.parts?.(ring, this.at - 1); if (p?.length) el('div', 'from', h, p.join(', ')); } else el('p', 'line', h, this.n ? '' : 'No brews yet');
    const g = el('ul', 'gifts', r); for (const [i, t] of ranked(c).filter((q, j) => j === 0 || levelOf(c[q])).entries()) { const l = levelOf(c[t]), li = el('li', l ? '' : 'less', g); li.append(natureMark(t, 9)); const w = el('div', '', li); el('b', '', w, cap(`${amount(c[t], i)} ${NAME[t]}`)); if (l) { el('span', '', w, gift(t, l)); if (l === 2) el('span', '', w, gift(t, 1)); } }
    const side = el('div', 'side', r); if (here) {
      const k = el('div', 'kin', side); for (const [n, e] of [['The fork', s.fork], ['The heart', s.heart]]) { const q = el('div', '', k); q.append(chordGlyph(e.chord, { size: 33, depth: e.depth, seed: e.seed })); const w = el('div', '', q); el('b', '', w, n); el('span', '', w, cap(e.name) || cap(lean(e.chord, 2))); }
      if (this.n) { const a = el('div', 'acts', side); if (this.d.canLetGo) { const b = holdButton(a, 'act slow', 'Undo the last brew', 3.2, () => { this.d.onLetGo?.(); }, this.ui.bus); b.title = 'Hold'; el('span', 'aside', a, 'Hold. The brew is lost.'); } else el('span', 'aside', a, 'The last brew can be undone at any water'); }
    } else { const a = el('div', 'acts', side); button(a, 'act', 'Back to now', () => { this.go(this.n); this.path.focus(); }); }
  }
  update(dt, t) { const c = this.chordAt(this.at), f = Math.floor(t * 15); if (f === this.f) return; this.f = f; let d = 0; for (let i = 0; i < 8; i++) d = Math.max(d, Math.abs(c[i] - this.cur[i])); const k = this.ui.calm ? 1 : 0.32; for (let i = 0; i < 8; i++) this.cur[i] = d < 0.004 ? c[i] : this.cur[i] + (c[i] - this.cur[i]) * k; this.born = this.ui.calm ? 1 : Math.min(1, this.born + 0.05); if (!this.ui.calm || d > 0 || this.drawn !== this.sel) { this.drawn = this.sel; this.draw(t); } }
  refresh(d) { this.d = d; this.drawn = -2; this.figure(); const was = this.cur; this.set(); this.cur = was; this.path.focus(); }
}
