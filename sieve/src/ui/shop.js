// The shop: on the left what can be ordered, in the middle the thing itself, on the right what one has, an arrow, and what one gets with its price. The accent color means one thing only: you get this.
//   ui.open('shop'), given by game/work.js page(): { craft, items, have, where, onOrder(ids, tints) -> bool, onPin(x) }
// Arrows go through the list, E orders what one can pay for and pins what one cannot.
import { el, button, key, clear } from './dom.js';
import { Page, three, fit, sign, few, change, lying, pile, heapSign, moving, PIN, DOWN } from './panes.js';
import { goodArt, paintGood } from './art.js';
import { css, srgb } from './pix.js';
import { GOODS, markName, said, done } from '../craft/goods.js';
import { HEAPS, bill, enough } from '../craft/heaps.js';

const NEW = new Set(), apart = (a, b) => Math.hypot(...a.map((v, i) => v ** 0.45 - b[i] ** 0.45)) > 0.12;      // what has come into the shop and has not been looked at yet
export class Shop extends Page {
  static first = null;                                            // what it opens at, once
  constructor(ui, d, kept) { super(ui, d, 'shop'); this.sel = kept?.sel || Shop.first; Shop.first = null; this.hue = kept?.hue || {}; this.turned = 0; const side = el('div', 'lane', this.body); this.list = el('div', 'goods', side); this.all = button(side, 'do all', '', () => this.order(this.ready)); this.owned = el('div', 'owned', side); const h = el('div', 'hero', this.body); this.turn = el('canvas', 'px turn', h); this.dots = el('div', 'dots', h); this.card = el('div', 'offer', this.body); this._drag(); this.refresh(d); }
  keep() { return { sel: this.sel, hue: this.hue }; }
  main = () => { if (this.sel) this.ready.includes(this.sel) ? this.order([this.sel]) : this.pin(); };
  refresh(d) {
    this.d = d; const { ui, d: { craft } } = this, L = this.L = craft.open(), n = three(ui, 31, 40, 44), sum = {}, was = this.root.contains(document.activeElement); this.price = Object.fromEntries(L.map((id) => [id, bill(craft.next(id).price, d.have)])); this.ready = L.filter((id) => enough(this.price[id])); if (!L.includes(this.sel)) this.sel = this.ready[0] || L[0]; clear(this.list); this.rows = {};
    for (const id of L) {
      const k = craft.next(id), can = this.ready.includes(id), b = this.rows[id] = button(this.list, `good${can ? ' ready' : ''}${NEW.has(id) ? ' new' : ''}`, null, () => this.look(id)); b._sel = () => this.look(id); b.press = this.main; b.release = () => {}; b.setAttribute('aria-label', markName(id, k.mark)); b.append(goodArt(id, k.mark, this.tints(id), n)); const w = el('div', '', b), name = el('b', '', w, markName(id, k.mark)); if (craft.pin?.t === 'good' && craft.pin.id === id) name.append(sign(PIN, 7, '#ffb877')); change(w, k); el('span', 'st', w, can ? 'Ready' : this.price[id].filter((q) => q.have < q.n).map(few).join(', ').replace(/, Need/g, ','));
    }
    for (const id of this.ready) for (const q of this.price[id]) sum[q.k] = (sum[q.k] || 0) + q.n; this.all.hidden = this.ready.length < 2 || Object.keys(sum).some((h) => d.have(h) < sum[h]); this.all.textContent = `Order all ${this.ready.length}`; clear(this.owned).append(...done(craft.marks).map((id) => goodArt(id, craft.level(id), craft.tints[id], 18))); this.look(this.sel); if (was) this.rows[this.sel]?.focus({ preventScroll: true });
  }
  look(id) { if (id !== this.sel) this.ui.pick(); this.sel = id; NEW.delete(id); for (const x of this.L) { const c = this.rows[x].classList; c.toggle('sel', x === id); this.rows[x].toggleAttribute('data-first', x === id); if (x === id) c.remove('new'); } this._card(); this._dots(); }
  // ---- in what color: that of the pieces it is paid with, the most plentiful unless one has chosen
  paint(id) { const L = []; for (const x of lying(this.d.items, this.d.craft.next(id).price[0][0])) if (x.tint && !L.some((y) => !apart(x.tint, y.tint))) L.push(x); return L.slice(0, 5); }
  tints(id) { const t = this.hue[id] || this.paint(id)[0]?.tint; return t ? [t] : this.d.craft.tints[id]; }
  _dots() { const D = clear(this.dots), L = this.sel ? this.paint(this.sel) : []; if (L.length < 2) return; el('span', '', D, 'Color'); const now = `${this.tints(this.sel)[0]}`; for (const x of L) { const b = button(D, `dot${`${x.tint}` === now ? ' on' : ''}`, null, () => { this.hue[this.sel] = x.tint; this.ui.pick(); this.refresh(this.d); }); b.setAttribute('aria-label', x.name); el('i', '', b).style.background = css(srgb(x.tint)); } }
  // ---- what one has, and what one gets
  _card() {
    const { ui, sel: id, d } = this, c = clear(this.card); this.pics = []; if (!id) return el('p', 'aside', c, 'You have everything'); const k = d.craft.next(id), Q = this.price[id], G = GOODS[id], can = this.ready.includes(id), lack = Q.filter((q) => q.have < q.n), low = three(ui, 0, 0, 1);
    const value = (p, s) => { const q = said(s), b = el('b', `val${q.value.length > 12 ? ' long' : ''}`, p); if (q.lead) el('span', '', b, `${q.lead} `); b.append(q.value); }, show = (p, nx) => this.pics.push({ cv: el('canvas', 'px mov', p), id, mark: k.mark, nx, done: false });
    if (k.now) { const h = el('div', 'have', c); show(h, 0); const w = el('div', '', h); el('p', '', w, `You have ${G.was || markName(id, k.mark - 1 || 1)}`); value(w, k.now); el('div', 'arrow', c).append(sign(DOWN, 10, '#17120b', { w: 2.6 })); }
    const g = el('div', 'get', c); el('p', 'yg', g, 'You get'); el('h1', '', g, markName(id, k.mark)); if (k.line) el('p', 'tells', g, k.line); if (G.top > 1) { const r = el('div', 'rungs', g); for (let i = 1; i <= G.top; i++) el('i', i < k.mark ? 'gone' : i === k.mark ? 'nx' : '', r); } show(g, 1); value(g, k.then);
    const P = el('div', `prices${Q.length > 1 ? ' duo' : ''}`, g); for (const q of Q) { const r = el('div', `pays${q.have < q.n ? ' no' : ''}`, P); const L = lying(d.items, q.k); r.append(L.length || !HEAPS[q.k] ? pile(L, 23) : heapSign(q.k, 23)); el('b', '', r, q.name); el('span', 'n', r, `${q.have} / ${q.n}`); el('u', '', r).style.setProperty('--w', `${Math.min(100, q.have / q.n * 100)}%`); if (q.have < q.n && !low) el('p', 'need', r, `${few(q)}. ${d.where(q.k)}`); } if (low && lack.length) el('p', 'need', P, `${few(lack[0])}. ${d.where(lack[0].k)}`);
    const on = d.craft.pin?.t === 'good' && d.craft.pin.id === id, b = button(g, `do ${can ? 'main' : on ? 'held' : ''}`, null, this.main); if (!can) b.append(sign(PIN, 9, on ? '#ffb877' : '#c2c9c9')); el('span', '', b, can ? 'Order' : on ? 'Pinned' : 'Pin'); if (!ui.touchscreen) key(b, 'E');
  }
  pin() { const p = this.d.craft.pin; this.d.onPin(p?.t === 'good' && p.id === this.sel ? null : { t: 'good', id: this.sel }); this.ui.pick(); this.ui.refresh(); }
  order(ids) { const { craft } = this.d, was = craft.open(); if (!this.d.onOrder(ids, Object.fromEntries(ids.map((id) => [id, this.tints(id)?.[0]])))) return this.ui.bus.emit('ui-no', {}); for (const id of craft.open()) if (!was.includes(id)) NEW.add(id); this.ui.close(); }
  // ---- the thing turns, by itself and by hand
  _drag() { let x = null; const c = this.turn; c.addEventListener('pointerdown', (e) => { x = e.clientX; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', (e) => { if (x !== null) { this.turned += (e.clientX - x) * 0.011; x = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { x = null; }); }
  update(dt, t) {
    const { ui, sel: id } = this, calm = ui.calm; for (const p of this.pics) if (p.nx || !p.done) p.done = moving(p.cv, ui.u, id, p.mark, p.nx, calm ? 1.6 : t); const f = id && fit(this.turn, ui.u); if (!f) return; const { g, w, h } = f, room = h < 190 ? 16 : 0, n = Math.floor(Math.min(w * 1.02, (h - room) * 0.94)), x = w / 2, y = (h - room) * 0.48, spin = calm ? 0 : t * 0.55;
    const q = g.createRadialGradient(x, y, 0, x, y, n * 0.62); q.addColorStop(0, 'rgba(150,170,190,.2)'); q.addColorStop(0.6, 'rgba(120,140,165,.06)'); q.addColorStop(1, 'rgba(120,140,165,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.save(); g.translate(x, y + n * 0.43); g.scale(1, 0.2); g.lineWidth = 0.7; g.strokeStyle = 'rgba(194,201,201,.3)'; g.beginPath(); g.arc(0, 0, n * 0.4, 0, 7); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgb(194,201,201)'; for (let i = 0; i < 48; i++) { const a = i / 48 * 6.2832 + this.turned * 0.5 + spin * 0.36, r = n * 0.4 + 3, l = i % 4 ? 3 : 8; g.globalAlpha = Math.sin(a) > 0 ? 0.44 : 0.17; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l)); g.stroke(); } g.restore();
    g.save(); g.beginPath(); g.rect(Math.round(x - n / 2) + 1, Math.round(y - n / 2) + 1, n - 2, n - 2); g.clip(); paintGood(g, id, this.d.craft.next(id).mark, this.tints(id), Math.round(x - n / 2), Math.round(y - n / 2), n, 0.6001 + spin + this.turned, 0.9); g.restore();
  }
}
