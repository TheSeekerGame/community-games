// The storage aboard: on the left what one carries, on the right what is kept in the ship. One press moves a whole heap across.
// ui.open('storage', { mine: [items], kept: [items], room, store, onMove(item, toShip) -> bool })
// What is kept here can be built with as well: the workshop looks here too.
import { el } from './dom.js';
import { heading, footing } from './frame.js';
import { Grid } from './grid.js';
import { cap, nameOfItem } from './text.js';

export class Storage {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Storage'); heading(ui, r, d.title || 'Storage'); const body = el('div', 'body stores', r), tall = ui.tall, cols = tall ? Math.floor((ui.W - 24) / 30) : Math.min(8, Math.floor((ui.W / 2 - 40) / 30)), rows = tall ? Math.floor((ui.H - 170) / 60) : Math.min(7, Math.floor((ui.H - 140) / 30));
    this.g = [[d.mine, d.room, 'With you'], [d.kept, d.store, d.name || 'In the ship']].map(([items, max, name], i) => { const c = el('div', 'store', body), h = el('div', 'sname', c); el('span', '', h, name); el('span', items.length >= max ? 'full' : '', h, `${items.length} of ${max}`); const g = new Grid(ui, c, { cols, rows: Math.max(2, Math.min(rows, Math.ceil(max / cols))), cell: 30, quick: true, items, sel: keep?.sel?.[i] || 0, draw: (it) => ui.icon(it), label: nameOfItem, count: (it) => it.count, onSelect: (it) => this.about(it), onChoose: (it) => { if (it && this.d.onMove?.(it, i === 0)) ui.refresh(); else ui.bus.emit('ui-no', {}); }, onHover: (it) => this.about(it) }); g.root.hidden = false; return g; });
    this.line = el('div', 'about', body); footing(ui, r, [['E', 'move']]); if (!d.mine.length) for (const c of this.g[0].cells) c.removeAttribute('data-first'); this.about((d.mine[this.g[0].sel]) || d.kept[0]);
  }
  dark = (x, y) => 0.84 + 0.12 * Math.abs(x - 0.5) + 0.05 * Math.abs(y - 0.5);
  keep() { return { sel: this.g.map((g) => g.sel) }; }
  move(d) { return this.g.some((g) => g.move(d)); }
  about(it) { if (this.line && it) this.line.textContent = cap(nameOfItem(it)); }
}
