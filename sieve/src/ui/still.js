// The brewing table. ui.open('still', {
//   items, waters: [item, kind 'water'], self,
//   simple: true       the first cups: what you carry, one cup, you now and you after, one button. want: a tone; what has most of it is under the hand
//   place(item), known(key, vessel) -> bool     has this been poured before (key = comboKey(items, water)); if not, the glass shows a quiet spark
//   after(items, water, vessel) -> chord        what the mix is once these are in, in this order (left out: the rules in essence/self.js)
//   vessels: ['cup', 'fork', ...]     those one knows (left out: all). One that was not there before draws the eye once.
//            or { fork:{ off:true, why:'...' }, ... }     all of them, some of no use now; `off: { fork: 'why' }` says the same beside a list
//   vessel: the one to start with
//   onPour({ vessel, items, water, black, key }) })     then the game closes this and plays its scene
import { el, clear, button, key as cap1 } from './dom.js';
import { footing } from './frame.js';
import { Grid } from './grid.js';
import { drawGlyph, chordGlyph, natureMark, drawMark } from './glyph.js';
import { vesselIcon, itemIcon, sunDisc, bigCup } from './icons.js';
import { Siphon, colourOf } from './siphon.js';
import { shape } from './strokes.js';
import { piecePix, artIcon } from './art.js';
import { Pix, finer, FINE, css, bayer, ramp, srgb, canvas, size as sized } from './pix.js';
import { brew, steps } from '../essence/self.js';
import { pairsOf } from '../essence/pairs.js';
import { ranked } from '../essence/essence.js';
import { NAME, TINT, TOUCHED, GIVEN } from '../essence/tones.js';
import { hash2, unit } from '../core/hash.js';
import { clamp, smooth } from '../core/math.js';
import { kept, keep as store } from '../core/keep.js';
import { nameOfItem, gift, ask, cap } from './text.js';

const VESSELS = [['cup', 'The cup', 'Permanent change', 'Brew'], ['flask', 'The flask', 'Works for three minutes, anywhere', 'Fill'], ['hook', 'The hook', 'Attracts fish of its kind', 'Bait'], ['soil', 'Soil', 'Grows a new plant', 'Plant'], ['fork', 'The fork', 'Easier to ring its kind', 'Tune'], ['heart', 'The heart', 'Its stars come closer', 'Pour']];
const ONE = { soil: 1, hook: 1 }, TAU = Math.PI * 2;            // these take a single thing
export const comboKey = (items, water) => `${water ? water.species || water.seed : 0}:${items.map((i) => i.species || i.seed).join('>')}`;
const twin = (self) => Object.assign(Object.create(Object.getPrototypeOf(self)), self, { rings: self.rings.slice(), veils: (self.veils || []).slice(), chord: self.chord.slice(), dose: null });
const levels = (s) => s.chord.map((v, t) => (s.level ? s.level(t) : v >= GIVEN ? 2 : v >= TOUCHED ? 1 : 0)), held = (s) => { try { return pairsOf(s); } catch { return []; } };
// who you would be: { before, after, came, went, pair: held then and not now }. The flask only lends
export function wouldBe(self, b, vessel = 'cup') {
  if (!self?.drink) return null; const s = twin(self), was = twin(self), a = levels(was), had = held(was); if (vessel === 'flask' && s.sip) s.sip(b); else s.drink(b); const now = levels(s), came = [], went = []; for (let t = 0; t < 8; t++) if (now[t] > a[t]) came.push({ tone: t, level: now[t], from: a[t] }); else if (now[t] < a[t]) went.push({ tone: t, level: now[t], from: a[t] });
  return { before: was.chord, after: s.chord.map((v, t) => (vessel === 'flask' && s.have ? s.have(t) : v)), came: came.sort((p, q) => s.chord[q.tone] - s.chord[p.tone]), went, pair: held(s).find((p) => !had.some((q) => q.a === p.a && q.b === p.b)) || null };
}

// ---- the mix, seen: a flower that changes as each thing goes in, and every kind of thing does it in its own way.
// What grows pours in; a crystal pulls all of it toward the strongest; a fish turns it over; a note rings, and is added.
const WAY = { crystal: 'hard', stone: 'hard', fish: 'turn', note: 'sing' };
const SPAN = 1.25;
class Mix {
  constructor(cv, size, calm) { this.cv = cv; this.n = size; this.calm = calm; this.P = new Pix(size); this.Q = finer(size); this.cur = null; this.todo = []; this.act = null; this.fresh = false; this.dirty = true; }
  // states: the chord after each thing; things: what went in
  set(states, things, seed, fresh) {
    this.seed = seed; this.fresh = fresh; const ids = things.map((i) => i.uid), was = this.ids || [], S = this.states || []; let same = 0; while (same < ids.length && same < was.length && ids[same] === was[same] && near(states[same], S[same])) same++;
    this.ids = ids; this.states = states; this.dirty = true; if (this.calm) { this.cur = states[states.length - 1] || null; this.todo.length = 0; this.act = null; return; }
    this.todo.length = 0; const from = same ? states[same - 1] : null; if (same === ids.length) { if (same < was.length || !near(this.cur, from)) this.act = { way: 'fade', from: this.cur || from, to: from, t: 0 }; return; }
    if (same < was.length || (this.act && this.act.to !== from)) { this.act = null; this.cur = from; } for (let i = same; i < ids.length; i++) this.todo.push({ way: WAY[things[i].kind] || 'grow', from: i ? states[i - 1] : null, to: states[i], chord: things[i].chord, wait: i === same && same >= was.length ? 0.6 : 0.1, t: 0 });
  }
  get busy() { return !!this.act || this.todo.length > 0; }
  update(dt, t) {
    if (!this.act && this.todo.length && (this.todo[0].wait -= dt) <= 0) this.act = this.todo.shift(); const a = this.act; if (a) { a.t += dt / (a.way === 'fade' ? 0.5 : SPAN); if (a.t >= 1) { this.cur = a.to; this.act = null; this.dirty = true; } }
    const f = Math.floor(t * 24); if (f === this.f || !(this.act || this.dirty || (this.fresh && !this.calm))) return; this.f = f; this.dirty = false; this.draw(t);
  }
  draw(t) {
    const P = this.P.clear(), Q = this.Q, n = this.n, c = n / 2, a = this.act, k = a ? clamp(a.t, 0, 1) : 1, O = { size: n, room: 2, pix: Q, guide: false, seed: this.seed }, dot = FINE.on ? (x, y, col, al = 1, r = 0.55) => P.vec((g) => { g.fillStyle = css(col, al); g.beginPath(); g.arc(x + 0.5, y + 0.5, r, 0, TAU); g.fill(); }) : (x, y, col, al = 1) => P.set(x, y, col, al); if (FINE.on) P.vec((g) => { g.fillStyle = css([9, 10, 15], 0.4); g.beginPath(); g.arc(c, c, c - 0.3, 0, TAU); g.fill(); g.fillStyle = css([9, 10, 15], 0.55); g.beginPath(); g.arc(c, c, c - 3, 0, TAU); g.fill(); }); else for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x + 0.5 - c, y + 0.5 - c); if (d < c - 0.5) P.set(x, y, [9, 10, 15], d < c - 3 ? 0.72 : 0.4); }          // a dark ground, so that the colours are the light
    const put = (chord, wide = 1, grow = 1) => { if (!chord) return; drawGlyph(this.cv, chord.map((v) => v * 1.45), O); if (FINE.on) { P.vec((g) => { g.translate(c, c); g.scale(wide * grow, grow); g.translate(-c, -c); Q.paint(g); }); return; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = Math.floor((x + 0.5 - c) / wide / grow + c), Y = Math.floor((y + 0.5 - c) / grow + c); if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const j = (Y * n + X) * 4; if (Q.d[j + 3]) P.set(x, y, [Q.d[j], Q.d[j + 1], Q.d[j + 2]], Q.d[j + 3] / 255); } };
    const ring = (r, col, al, on = null) => { if (FINE.on) { P.circle(c, c, r, col, al, on || undefined); return; } for (let i = 0, m = Math.ceil(r * 7); i < m; i++) { const th = i / m * TAU; if (!on || on(th)) P.set(c + Math.cos(th) * r, c + Math.sin(th) * r, col, al); } }, blend = (q) => (a.from ? a.from.map((v, i) => v + (a.to[i] - v) * q) : a.to.map((v) => v * q)), dye = a?.chord ? ramp(colourOf(a.chord)) : null, top = a ? a.to.indexOf(Math.max(...a.to)) : 0;
    if (!a) put(this.cur); else if (a.way === 'fade') { if (a.to || a.from) put(a.to && a.from ? blend(smooth(0, 1, k)) : (a.to || a.from).map((v) => v * (a.to ? k : 1 - k))); }
    else if (a.way === 'grow') { put(blend(smooth(0.25, 0.9, k))); for (let i = 0; i < 90; i++) { const q = k * 1.8 - i / 100, th = unit(hash2(i, 3)) * TAU; if (q <= 0 || q >= 1) continue; const f = smooth(0.35, 1, q), y = q < 0.35 ? q / 0.35 * c : c + Math.sin(th) * f * c * 0.8, x = c + (q < 0.35 ? Math.sin(q * 30 + i) * 1.4 : Math.cos(th) * f * c * 0.8); if (1 - f > bayer(i, 3) * 0.8) { dot(x, y, dye[2 + (i % 3)]); if (i % 2) dot(x + 1, y, dye[2]); } } }          // poured: a thread of its colour, that spreads
    else if (a.way === 'hard') { put(blend(smooth(0.3, 0.75, k)), 1, k < 0.45 ? 1 - 0.28 * smooth(0, 0.45, k) : 1 - 0.28 * (1 - smooth(0.45, 0.62, k))); const s = smooth(0.4, 0.5, k) * (1 - smooth(0.55, 1, k)), R = ramp(TINT[top]), th = top * TAU / 8 - TAU / 4; if (k < 0.5) for (let i = 0; i < 40; i++) { const w = unit(hash2(i, 8)) * TAU, r = c * (1 - k * 1.9) * (0.5 + 0.5 * unit(hash2(i, 9))) + 2; dot(c + Math.cos(w) * r, c + Math.sin(w) * r, dye[3], 0.8); } if (s > 0.02) for (const [w, L] of [[th, 1], [th + TAU / 2, 0.5], [th + TAU / 4, 0.4], [th - TAU / 4, 0.4]]) for (let r = 3; r < c * L; r++) if (s * 1.4 - r / c * 0.5 > bayer(r, 1)) dot(c + Math.cos(w) * r, c + Math.sin(w) * r, R[4]); }          // drawn together, then a flash along the strongest
    else if (a.way === 'turn') { const q = smooth(0.12, 0.88, k), w = Math.cos(q * Math.PI); put(!a.from ? a.to.map((v) => v * Math.min(1, q * 1.6)) : q < 0.5 ? a.from : a.to, Math.max(0.06, Math.abs(w))); for (let s = 0; s < 2; s++) { const r = (k * 1.3 - s * 0.2) * c; if (r > 2 && r < c) ring(r, dye[4], 0.4 * (1 - k)); } }          // turned over like a coin
    else { put(blend(smooth(0.2, 0.8, k))); for (let s = 0; s < 4; s++) { const r = (k * 1.5 - s * 0.16) * c; if (r > 2 && r < c - 0.5) ring(r, dye[3 + (s & 1)], 0.75 * (1 - k * 0.8), (th) => Math.cos(th * 6 + s) > -0.4); } }          // rung, and one more is there
    if (this.fresh && !this.busy) for (let i = 0; i < 5; i++) { const q = (t * 0.28 + i * 0.2) % 1, h = hash2(Math.floor(t * 0.28 + i * 0.2) * 7 + i, 21), th = unit(h) * TAU, r = c * (0.5 + 0.38 * unit(hash2(h, 1))), x = Math.floor(c + Math.cos(th) * r), y = Math.floor(c + Math.sin(th) * r), l = Math.sin(q * Math.PI); if (l < 0.35) continue; dot(x, y, [255, 252, 240]); if (l > 0.6) for (const [p, o] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + p, y + o, [240, 236, 214], l > 0.85 ? 0.9 : 0.5); if (l > 0.9) for (const [p, o] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) dot(x + p, y + o, [240, 236, 214], 0.45); }          // nobody has had this before
    P.into(this.cv);
  }
}
const near = (a, b) => a === b || (!!a && !!b && a.every((v, i) => Math.abs(v - b[i]) < 1e-4));

// ---- you now, and you after: the same flower twice, and what runs from the one into the other
class Becoming {
  constructor(parent, size, d, calm) { this.root = el('div', 'becoming', parent); this.size = size; this.calm = calm; this.d = d; this.a = this._flower(); this.way = canvas(25, 11); this.way.classList.add('way'); this.root.append(this.way); this.wp = new Pix(25, 11); this.b = this._flower(); this.cur = d.self.chord.slice(); this.to = this.cur; this.a.draw(d.self.chord); this.b.draw(this.cur); }
  _flower() { const cv = el('canvas', 'px', this.root), P = finer(this.size); return { cv, draw: (c) => sized(drawGlyph(cv, c, { size: this.size, seed: this.d.self.seed, room: 3, pix: P })) }; }
  set(after, tone, by) { this.to = after || this.d.self.chord; this.tint = tone === undefined ? [150, 160, 172] : srgb(TINT[tone]); this.by = by; this.b.cv.classList.toggle('unknown', !after); if (this.calm) { this.cur = this.to.slice(); this.b.draw(this.cur); this._way(0.7); } }
  update(dt, t) {
    if (this.calm) return; let d = 0; for (let i = 0; i < 8; i++) d = Math.max(d, Math.abs(this.to[i] - this.cur[i])); const f = Math.floor(t * 20); if (f === this.f) return; this.f = f; if (d > 0.002) { const k = d < 0.006 ? 1 : 0.2; for (let i = 0; i < 8; i++) this.cur[i] += (this.to[i] - this.cur[i]) * k; this.b.draw(this.cur); } this._way(t);
  }
  _way(t) { const P = this.wp.clear(), c = this.tint || [150, 160, 172]; if (FINE.on) { P.vec((g) => { const q = g.createLinearGradient(0, 0, 21, 0); for (let i = 0; i <= 14; i++) { const l = ((i / 14 * 21 * 0.13 - t * 1.4) % 1 + 1) % 1; q.addColorStop(i / 14, css(c, 0.3 + 0.7 * l * l)); } g.lineWidth = 1; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = q; g.beginPath(); g.moveTo(0.5, 5.5); g.lineTo(21, 5.5); g.stroke(); g.strokeStyle = css(c); g.beginPath(); g.moveTo(20.5, 2); g.lineTo(24, 5.5); g.lineTo(20.5, 9); g.stroke(); }).into(this.way); return; } for (let x = 0; x < 20; x++) { const l = (x * 0.13 - t * 1.4) % 1, q = l < 0 ? l + 1 : l; P.set(x, 5, c, 0.3 + 0.7 * q * q); } for (let i = 0; i < 4; i++) { P.set(23 - i, 5 - i, c); P.set(23 - i, 5 + i, c); } P.set(22, 5, c); P.set(21, 5, c); P.set(20, 5, c); P.into(this.way); }
}
// one plain line about it, with its mark
function plain(box, ch, vessel) {
  clear(box); const c = ch?.came[0], w = ch?.went[0], q = c || w; if (q) box.append(natureMark(q.tone, 9));
  el('span', '', box, vessel === 'flask' ? (c ? (c.level === 2 ? `Much of you will be ${NAME[c.tone]}, for three minutes.` : `${NAME[c.tone]} will be with you for three minutes.`) : 'It would add nothing to you.') : c ? (c.level === 2 ? `Much of you will be ${NAME[c.tone]}.` : `${NAME[c.tone]} will be part of you.`) : w ? `${NAME[w.tone]} will ${w.level ? 'thin in' : 'leave'} you.` : 'You will be much as you are.');
}
const marked = (ui, it) => { const s = el('span', 'withmark'); s.append(ui.icon(it), natureMark(ranked(it.chord)[0] ?? 0, 9, { halo: true })); return s; };          // a thing, and the sign of what it has most of
const usual = (d) => (items, water, vessel) => { const v = d.after?.(items, water, vessel); return Array.isArray(v) ? v : steps(items, water).pop(); };

// ---- the first cups
class First {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const items = d.items || [], r = this.root = el('section', ''); r.setAttribute('aria-label', 'The still'); const body = el('div', 'body first', r); this.it = keep?.it && items.includes(keep.it) ? keep.it : items.length === 1 ? items[0] : null; this.after = usual(d);
    const row = el('div', 'carry', body), cols = Math.max(1, Math.min(items.length, Math.floor((ui.W - 48) / 34), 9)), want = d.want ?? -1, lead = want >= 0 ? items.reduce((m, it, i) => (it.chord[want] > (items[m]?.chord[want] ?? 0) ? i : m), 0) : 0;
    this.grid = items.length ? new Grid(ui, row, { cols, rows: items.length > cols && ui.H > 320 ? 2 : 1, cell: 34, quick: true, empties: false, items, sel: this.it ? items.indexOf(this.it) : lead, draw: (it) => marked(ui, it), label: nameOfItem, count: (it) => it.count, dim: (it) => it === this.it, onSelect: () => {}, onChoose: (it) => this.put(it) }) : null; if (!items.length) el('p', 'from', row, 'Nothing to brew');
    const S = ui.tall ? 81 : ui.H < 330 ? 65 : 97, mid = el('div', 'cupline', body); this.me = d.self ? new Becoming(mid, S, d, ui.calm) : null; this.cv = canvas(57, 61); this.cv.classList.add('bigcup'); if (this.me) { this.me.way.replaceWith(this.cv); for (const [f, t] of [[this.me.a, 'you'], [this.me.b, 'you, after it']]) { const w = document.createElement('figure'); f.cv.replaceWith(w); w.append(f.cv); el('figcaption', '', w, t); } } else mid.append(this.cv); this.P = finer(57, 61); this.off = document.createElement('canvas'); this.fall = this.it ? 1 : 0; this.line = el('p', 'plain', body); this.line.setAttribute('aria-live', 'polite');
    const a = el('div', 'acts', body); this.go = button(a, 'act main', null, () => this.main()); if (!ui.touchscreen) cap1(this.go, 'E'); this.word = el('span', '', this.go); footing(ui, r, items.length > 1 ? [['E', 'put in']] : []); this.change(true); if (this.it || !items.length) { this.go.setAttribute('data-first', ''); for (const c of this.grid?.cells || []) c.removeAttribute('data-first'); }
  }
  dark = (x, y) => 0.9 - 0.2 * Math.max(0, 1 - Math.hypot((x - 0.5) * 1.5, (y - 0.46) * 1.7) * 1.8) + 0.05 * Math.abs(y - 0.5);
  keep() { return { it: this.it }; } move(d) { return this.grid?.move(d) || false; }
  put(it) { if (!it) return; if (it !== this.it) { this.it = it; this.fall = 0; this.change(); } this.go.focus({ preventScroll: true }); }
  main() { this.ui.pick(); const items = this.it ? [this.it] : []; this.d.onPour?.({ vessel: 'cup', items, water: null, black: !items.length, key: comboKey(items, null) }); }
  change(first) {
    const it = this.it, b = it && brew([it]); if (b) b.chord = this.after([it], null, 'cup'); const ch = b && this.d.self ? wouldBe(this.d.self, b) : null; this.ui.bus.emit('ui-still', { inside: it ? 1 : 0, first }); for (const c of this.grid?.cells || []) c.classList.toggle('dim', this.grid.o.items[c._i] === it); this.icon = it ? this.ui.icon(it) : null; this.liquid = ramp(it ? colourOf(b.chord) : [0.016, 0.008, 0.005], { lo: 0.75 });
    this.me?.set(ch?.after, ch?.came[0]?.tone); if (it) plain(this.line, ch); else { clear(this.line); el('span', '', this.line, (this.d.items || []).length ? '' : 'Black coffee'); } this.word.textContent = it ? 'Brew' : 'Coffee';
  }
  update(dt, t) {
    this.me?.update(dt, t); this.fall = Math.min(1, this.fall + dt * 1.6); const f = Math.floor(t * 20); if (f === this.f) return; this.f = f; const calm = this.ui.calm, k = calm ? 1 : this.fall; bigCup(this.P.clear(), 0, 10, this.liquid, calm ? 0 : t, k < 1 ? Math.sin(k * 9) * (1 - k) * 2 : 0); const at = k < 0.55 ? -14 + (k / 0.55) ** 2 * 26 : 12 + smooth(0.55, 1, k) * 3 + (calm ? 0 : Math.sin(t * 1.6) * 1); if (FINE.on) { const Q = this.Q2 || (this.Q2 = new Pix(57, 61)); Q.clear().vec((c) => { const part = (y0, y1, f) => { c.save(); c.beginPath(); c.rect(0, y0, 57, y1 - y0); c.clip(); f(); c.restore(); }; this.P.paint(c); if (this.icon) { part(0, 32, () => c.drawImage(this.icon, 12, at, 24, 24)); part(32.4, 61, () => { c.clearRect(0, 32.4, 57, 29); this.P.paint(c); }); } }).into(this.cv); return; } const g = this.cv.getContext('2d'); this.P.into(this.off); g.clearRect(0, 0, 57, 61);
    if (this.icon) { const w = this.icon.width, y = Math.round(at); g.drawImage(this.off, 0, 0); g.save(); g.beginPath(); g.rect(0, 0, 57, 32); g.clip(); g.drawImage(this.icon, Math.round(24 - w / 2), y); g.restore(); g.drawImage(this.off, 0, 33, 57, 28, 0, 33, 57, 28); } else g.drawImage(this.off, 0, 0);
  }
  refresh(d) { this.d = d; this.ui.reopen(); }
}

// ---- all of it: up to three things in their order, water, and the places it can go
export class Still {
  constructor(ui, d, keep) {
    if (d.simple) return new First(ui, d, keep);
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'The still'); const h = el('header', 'top', r); el('h2', 'title', h, 'The still'); const body = el('div', 'body still', r), items = d.items || [], waters = d.waters || []; this.all = keep?.all || []; this.water = keep?.water || null; this.after = usual(d);
    const list = Array.isArray(d.vessels) ? d.vessels.slice() : VESSELS.map((v) => v[0]); if (d.vessel && !list.includes(d.vessel)) list.push(d.vessel); this.offs = {}; if (d.vessels && !Array.isArray(d.vessels)) for (const k in d.vessels) if (d.vessels[k]?.off) this.offs[k] = d.vessels[k].why || 'Not now.'; for (const k in d.off || {}) if (d.off[k]) this.offs[k] = typeof d.off[k] === 'string' ? d.off[k] : 'Not now.'; this.vessel = keep?.vessel || d.vessel || 'cup';
    const left = el('div', 'left', body), mid = el('div', 'mid', body), right = this.right = el('div', 'right', body), cols = ui.tall ? Math.floor((ui.W - 24) / 30) : ui.W < 620 ? 5 : 6, rows = ui.tall ? 3 : Math.min(7, Math.floor((ui.H - (waters.length ? 146 : 104)) / 30));
    this.grid = new Grid(ui, left, { cols, rows, cell: 30, quick: true, items, draw: (it) => marked(ui, it), label: nameOfItem, count: (it) => it.count, dim: (it) => this.inside.includes(it), onSelect: (it) => this.about(it), onChoose: (it) => this.put(it) }); if (!items.length) el('p', 'empty', left, 'Nothing to brew');
    if (waters.length) { const w = el('div', 'waters', left); this.wb = waters.slice(0, cols).map((it) => { const b = button(w, 'cell', null, () => { this.water = this.water === it ? null : it; ui.pick(); this.change(); }); b.append(ui.icon(it)); b.setAttribute('aria-label', nameOfItem(it)); b.addEventListener('focus', () => this.about(it)); b._it = it; return b; }); } this.line = el('div', 'about', left);
    if (!ui.tall && ui.W >= 620) mid.style.left = `${Math.round(18 * 10 + (Math.min(ui.W, 700) - 48 - 180 - 206 - 170) / 2) / 10}rem`; this.siphon = new Siphon(mid, ui.calm); this.glass = canvas(57); this.glass.classList.add('mix'); this.glass.setAttribute('role', 'img'); mid.append(this.glass); this.mix = new Mix(this.glass, 57, ui.calm); this.slots = el('div', 'slots', mid);
    const v = el('div', 'vessels', right), seen = kept('sieve.vessels', []); v.setAttribute('role', 'radiogroup'); v.setAttribute('aria-label', 'Into'); const show = VESSELS.filter(([id]) => list.includes(id)); v.hidden = show.length < 2;
    this.vb = show.map(([id, name]) => { const b = button(v, 'cell', null, () => { ui.pick(); this.into(id); }); b.append(piecePix({ kind: 'vessel', seed: 1, name: id }, 24)?.canvas() || vesselIcon(id)); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.addEventListener('focus', () => { if (ui.root.classList.contains('bykeys') && !this.offs[id]) this.into(id); }); if (this.offs[id]) b.classList.add('dim'); if (Array.isArray(d.vessels) && !keep && seen.length && !seen.includes(id)) b.classList.add('newly'); b._id = id; return b; }); if (Array.isArray(d.vessels)) store('sieve.vessels', [...new Set([...seen, 'cup', ...list])]);
    this.vname = el('div', 'vname', right); this.out = el('div', 'makes', right); this.acts = el('div', 'acts', right); this.pour = button(this.acts, 'act main', '', () => this.main()); footing(ui, r, [['E', 'put in, take out'], ['Space', 'pour', () => this.main()]]); this.change(true); this.about(this.grid.item);
  }
  dark = (x, y) => 0.9 - 0.16 * Math.max(0, 1 - Math.hypot((x - 0.47) * 2.4, (y - 0.55) * 1.3) * 2) + 0.05 * Math.abs(y - 0.5);
  get inside() { return ONE[this.vessel] ? this.all.slice(0, 1) : this.all; }
  keep() { return { all: this.all, water: this.water, vessel: this.vessel }; } move(d) { return this.grid.move(d); }
  into(id) { if (this.vessel === id) return; this.vessel = id; this.change(); }
  put(it) { if (!it) return; const L = this.all, i = this.inside.indexOf(it); if (i >= 0) L.splice(i, 1); else if (ONE[this.vessel]) this.all = [it]; else if (L.length < 3) L.push(it); else { this.ui.bus.emit('ui-no', {}); return; } if (i < 0) this.ui.bus.emit('mix', { kind: it.kind, tone: it.tone, step: this.inside.length }); this.change(); }
  swap(i) { const L = this.all; [L[i], L[i + 1]] = [L[i + 1], L[i]]; this.ui.pick(); this.change(); this.slots.querySelectorAll('.swap')[i]?.focus({ preventScroll: true }); }
  about(it) { clear(this.line); if (!it) return; el('b', '', this.line, cap(nameOfItem(it))); const m = el('span', 'has', this.line); for (const t of ranked(it.chord).filter((q) => it.chord[q] > 0.08).slice(0, 3)) { m.append(natureMark(t, 9)); el('span', '', m, NAME[t]); } }
  main() { const inside = this.inside; if (this.offs[this.vessel] || (!inside.length && this.vessel !== 'cup')) { this.ui.bus.emit('ui-no', {}); return; } this.ui.pick(); this.d.onPour?.({ vessel: this.vessel, items: inside.slice(), water: this.single ? null : this.water, black: !inside.length, key: comboKey(inside, this.single ? null : this.water) }); }
  get single() { return !!ONE[this.vessel]; }
  change(first) {
    const { d, ui, vessel } = this, inside = this.inside, water = this.single ? null : this.water, V = VESSELS.find((v) => v[0] === vessel), off = this.offs[vessel], some = inside.length > 0, b = this.brew = brew(inside, water), states = inside.map((_, i) => this.after(inside.slice(0, i + 1), water, vessel)); if (some) { b.chord = states[states.length - 1]; b.tone = ranked(b.chord)[0]; } const known = some && !!d.known?.(comboKey(inside, water), vessel); ui.bus.emit('ui-still', { inside: inside.length, first });
    this.siphon.set(inside.map((it) => ({ uid: it.uid, chord: it.chord, icon: ui.icon(it) })), water?.chord, some ? b.chord : null); this.mix.set(states, inside, b.seed, some && !known); this.glass.classList.toggle('has', some); this.glass.setAttribute('aria-label', some ? `the mix: ${ranked(b.chord).slice(0, 3).map((t) => NAME[t]).join(', ')}${known ? '' : '. Not made before'}` : 'nothing in it');
    for (const c of this.grid.cells) c.classList.toggle('dim', inside.includes(this.grid.o.items[c._i])); for (const c of this.wb || []) { c.classList.toggle('sel2', c._it === water); c.disabled = this.single; } for (const c of this.vb) { c.classList.toggle('sel2', c._id === vessel); c.setAttribute('aria-checked', String(c._id === vessel)); }
    clear(this.slots); for (let i = 0; i < (this.single ? 1 : 3); i++) { const it = inside[i], row = el('div', 'step', this.slots), s = button(row, `slot ${it ? 'full' : ''}`, null, () => { if (it) { this.put(it); ui.pick(); } }); s.disabled = !it; el('i', '', s); if (it) { s.append(ui.icon(it)); const g = chordGlyph(states[i], { size: 25, seed: b.seed }); g.classList.add('so-far'); row.append(g); } s.setAttribute('aria-label', it ? `take out ${nameOfItem(it)}` : 'empty'); if (i < 2 && inside[i + 1]) { const w = button(this.slots, 'swap', null, () => this.swap(i)); w.append(swapIcon()); w.setAttribute('aria-label', `${nameOfItem(inside[i + 1])} before ${nameOfItem(it)}`); } else if (i < 2 && !this.single) el('i', 'swap', this.slots); }
    clear(this.vname); el('b', '', this.vname, V[1]); el('span', '', this.vname, off || V[2]); this._comes(b, some, known); this.pour.textContent = some || vessel !== 'cup' ? V[3] : 'Coffee'; this.pour.disabled = !!off || (!some && vessel !== 'cup');
  }
  // what comes of it, as a picture
  _comes(b, some, known) {
    const { d, ui, vessel } = this, o = this.out, S = ui.tall ? 41 : ui.H < 330 ? 57 : 73, body = vessel === 'cup' || vessel === 'flask'; if (this.shows !== (some && body)) { clear(o); this.me = null; this.shows = some && body; }
    if (!some) { clear(o); el('p', 'line lone', o, vessel === 'cup' ? 'Black coffee' : 'Empty'); return; }
    if (body) {
      const ch = wouldBe(d.self, b, vessel); if (!ch) return; if (!this.me) { this.me = new Becoming(o, S, d, ui.calm); this.tells = el('div', 'tells', o); } this.me.set(ch.after, ch.came[0]?.tone); const L = clear(this.tells), p = el('p', 'plain', L); plain(p, ch, vessel);
      if (ch.came[0] && known) el('p', 'less', L, gift(ch.came[0].tone, ch.came[0].level)); else if (ch.went[0] && ch.came[0]) { const w = el('p', 'plain less', L); w.append(natureMark(ch.went[0].tone, 9, { hollow: true })); el('span', '', w, `${NAME[ch.went[0].tone]} will ${ch.went[0].level ? 'thin' : 'go'}.`); }
      if (ch.pair) { const w = el('div', 'joined', L), P = new Pix(61, 11); drawMark(P, ch.pair.a, 1, 1); drawMark(P, ch.pair.b, 51, 1); if (FINE.on) P.vec((g) => { g.lineWidth = 0.9; g.lineCap = 'round'; g.strokeStyle = css([200, 206, 204], 0.8); if (!d.pairKnown?.(ch.pair.a, ch.pair.b)) g.setLineDash([0.01, 3]); g.beginPath(); g.moveTo(12.5, 5.5); g.lineTo(48.5, 5.5); g.stroke(); }); else for (let i = 0; i < 37; i++) if (d.pairKnown?.(ch.pair.a, ch.pair.b) || i % 3 === 0) P.set(12 + i, 5, [200, 206, 204], 0.8); w.append(P.canvas()); el('span', '', w, d.pairKnown?.(ch.pair.a, ch.pair.b) ? ch.pair.name : 'New combination'); } return;
    }
    clear(o); const row = el('div', 'nature', o), t = b.tone, w = el('div', 'leans'), twice = (c) => { c.style.width = `calc(var(--u) * ${c.width * 2})`; c.style.height = `calc(var(--u) * ${c.height * 2})`; return c; };
    row.append(vessel === 'heart' ? sunDisc(t, S) : vessel === 'fork' ? chordGlyph(b.chord, { size: S, seed: b.seed, depth: b.depth }) : artIcon({ kind: vessel === 'hook' ? 'fish' : 'graft', seed: b.seed, chord: b.chord }, 48) || twice(itemIcon({ kind: vessel === 'hook' ? 'fish' : 'graft', seed: b.seed, chord: b.chord })), w); const p = el('p', 'plain', w); p.append(natureMark(t, 9)); el('span', '', p, vessel === 'hook' ? `Something ${NAME[t]} may come to it.` : vessel === 'soil' ? 'It has not grown anywhere before.' : vessel === 'heart' ? `${NAME[t]} suns will be nearer.` : `What is ${NAME[t]} will answer sooner.`);
  }
  update(dt, t) { this.siphon.update(dt, t); this.mix.update(dt, t); this.me?.update(dt, t); }
  refresh(d) { this.d = d; this.after = usual(d); this.all = this.all.filter((i) => d.items.includes(i)); this.grid.update(d.items || []); this.change(); }
}
let turnP = null;
const swapIcon = () => { if (FINE.on) return shape(new Pix(9, 7), 'swap', 1, 0, 7, [200, 207, 207]).canvas(); turnP = turnP || new Pix(9, 7).ascii(['..x......', '.xxx.....', '..x...o..', '..x...o..', '..x...o..', '.....ooo.', '......o..'], { x: [194, 201, 201], o: [143, 151, 163] }); return turnP.canvas(); };
