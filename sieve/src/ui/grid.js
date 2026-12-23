// A quiet grid of small pictures: a faint point where nothing is, four corners round what is
// chosen. Focus chooses; Enter, or a second tap, acts. More than fit are turned like pages.
import { el, clear, button } from './dom.js';
import { canvas } from './pix.js';

export class Grid {
  // o: { cols, rows, cell (interface pixels), items, draw(item) -> node, label(item), onSelect(item, i), onChoose(item, i), count(item), dim(item), sel, empties }
  constructor(ui, parent, o) { this.ui = ui; this.o = o; this.root = el('div', 'grid', parent); this.box = el('div', 'cells', this.root); this.foot = null; this.sel = Math.max(0, Math.min(o.items.length - 1, o.sel || 0)); this.per = o.cols * o.rows; this.page = Math.floor(this.sel / this.per); this.root.style.width = `${o.cols * o.cell / 10}rem`; this.box.style.gridTemplateColumns = `repeat(${o.cols}, ${o.cell / 10}rem)`; this.box.style.gridAutoRows = `${o.cell / 10}rem`; this.box.style.height = `${o.rows * o.cell / 10}rem`; this.fill(); }
  get pages() { return Math.max(1, Math.ceil(this.o.items.length / this.per)); }
  get item() { return this.o.items[this.sel]; }
  fill() {
    this.root.hidden = !this.o.items.length;
    const { items, draw, label, count, dim } = this.o; clear(this.box); this.cells = []; const s = this.page * this.per; for (let k = 0; k < this.per; k++) {
      const i = s + k, it = items[i]; if (it === undefined) { if (this.o.empties !== false) el('i', 'none', this.box); continue; }
      const b = button(this.box, 'cell', null, () => { const was = this.touched === i; this.pick(i); if (!this.ui.touchscreen || was || this.o.quick) { this.ui.pick(); this.o.onChoose?.(it, i); } this.touched = i; }); b.append(draw(it, i)); b.setAttribute('aria-label', label(it)); b._i = i; const n = count?.(it) || 1; if (n > 1 || this.o.ones) el('span', 'n', b, String(n)); if (dim?.(it)) b.classList.add('dim');
      b._sel = () => this.pick(i); b.addEventListener('focus', b._sel); if (this.o.onHover) { b.addEventListener('pointerenter', () => this.o.onHover(it)); b.addEventListener('pointerleave', () => this.o.onHover(null)); } this.cells.push(b); if (i === this.sel) { b.classList.add('sel'); b.setAttribute('data-first', ''); }
    }
    this.foot?.remove(); this.foot = null; if (this.pages > 9) { this.foot = el('div', 'leaves many', this.root); const a = button(this.foot, 'turnl', '\u2190', () => this.turn((this.page || this.pages) - 1)); el('span', '', this.foot, `${this.page + 1} of ${this.pages}`); const b = button(this.foot, 'turnl', '\u2192', () => this.turn((this.page + 1) % this.pages)); a.tabIndex = b.tabIndex = -1; a.setAttribute('aria-label', 'page before'); b.setAttribute('aria-label', 'next page'); } else if (this.pages > 1) { this.foot = el('div', 'leaves', this.root); for (let p = 0; p < this.pages; p++) { const d = button(this.foot, `leaf ${p === this.page ? 'here' : ''}`, null, () => this.turn(p)); d.tabIndex = -1; d.setAttribute('aria-label', `page ${p + 1}`); } }
  }
  pick(i) { if (i === this.sel && this.told) return; this.sel = i; this.told = true; for (const c of this.cells) c.classList.toggle('sel', c._i === i); this.o.onSelect?.(this.o.items[i], i); }
  turn(p, at = 0) { if (p < 0 || p >= this.pages) return false; this.page = p; this.fill(); const c = this.cells[Math.min(at, this.cells.length - 1)]; c?.focus({ preventScroll: true }); c?._sel(); return true; }
  move(d) { const a = document.activeElement, k = this.cells.indexOf(a); if (k < 0 || this.pages < 2) return false; const c = this.o.cols, row = Math.floor(k / c), rows = Math.ceil(this.cells.length / c); if (d === 'down' && row === rows - 1) return this.turn(this.page + 1, k % c); if (d === 'up' && row === 0) return this.turn(this.page - 1, (this.o.rows - 1) * c + k % c); return false; }
  update(items, sel = this.sel) { this.o.items = items; this.sel = Math.max(0, Math.min(items.length - 1, sel)); this.page = Math.min(this.pages - 1, Math.floor(this.sel / this.per)); this.told = false; const had = this.root.contains(document.activeElement); this.fill(); if (had) this.cells.find((c) => c._i === this.sel)?.focus({ preventScroll: true }); if (items.length) this.pick(this.sel); }
}
export const blank = (w, h = w) => canvas(w, h);
