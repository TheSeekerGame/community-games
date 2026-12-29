// What you carry. ui.open('satchel', {
//   items: [item],                      self.js items; `name`, `line` and `place` (where from, in words) if the game has them
//   actions(item) -> [{ id, label, hold, off }]      what can be done with it here and now      onAction(id, item)
//   place(item) -> 'Savol Dek' })                    if items have no `place`
import { el, clear, button, holdButton } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { Grid } from './grid.js';
import { nameOf } from '../core/numbers.js';
import { tellMatter } from './matter.js';
import { cap, nameOfItem } from './text.js';

export const placeOf = (it, d) => it.place || d?.place?.(it) || (it.from?.n ? nameOf(it.from.n) : '');
// one thing that is no material (water, a drink, a voice): its name and where it is from
export function tell(ui, box, it, d) {
  clear(box); if (!it) return; const h = el('div', 'thing', box); const ic = el('div', 'pic', h); ic.append(ui.icon(it)); const w = el('div', '', h); el('h3', '', w, cap(nameOfItem(it))); const p = placeOf(it, d); if (p) el('div', 'from', w, `From ${p}`);
}
export class Satchel {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Bag'); heading(ui, r, 'satchel'); this.page = pages(ui, 'satchel');
    const body = el('div', 'body two', r), left = el('div', 'left', body); this.right = el('div', 'right', body); this.told = el('div', 'told', this.right); this.acts = el('div', 'acts', this.right); const W = ui.W, H = ui.H;
    const cols = ui.tall ? Math.floor((W - 24) / 30) : Math.min(9, Math.floor((W * 0.5 - 24) / 30)), rows = ui.tall ? Math.floor((H * 0.46 - 40) / 30) : Math.min(8, Math.floor((H - 84) / 30));
    this.items = d.items || []; this.grid = new Grid(ui, left, { cols, rows, cell: 30, items: this.items, sel: keep || 0, draw: (it) => ui.icon(it), label: nameOfItem, count: (it) => it.count, onSelect: (it) => this.show(it), onChoose: () => { const b = this.acts.querySelector('button:not([disabled])'); if (b && !ui.touchscreen) b.focus(); } });
    if (!this.items.length) el('p', 'empty', left, 'Empty'); footing(ui, r, [...(this.items.length ? [['E', 'choose']] : []), ...(ui.sources.arsenal ? [['K', 'weapons', () => ui.turn('arsenal')]] : [])]); if (this.items.length) this.grid.pick(this.grid.sel);
  }
  dark = (x, y) => 0.8 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return this.grid.sel; }
  move(d) { return this.grid.move(d); }
  show(it) {
    if (!it) { clear(this.told); clear(this.acts); return; } const m = this.d.matter?.(it); if (m) tellMatter(this.ui, this.told, it, m); else tell(this.ui, this.told, it, this.d); clear(this.acts); const act = (a) => { this.ui.pick(); this.d.onAction?.(a.id, it); };
    for (const a of this.d.actions?.(it) || []) { const b = a.hold ? holdButton(this.acts, 'act', cap(a.label), a.hold === true ? 1.1 : a.hold, () => act(a), this.ui.bus) : button(this.acts, 'act', cap(a.label), () => act(a)); if (a.off) b.disabled = true; }
  }
  back() { const a = document.activeElement; if (this.acts.contains(a)) { this.grid.cells.find((c) => c._i === this.grid.sel)?.focus(); return true; } return false; }
  refresh(d) { this.d = d; this.items = d.items || []; if (!this.items.length) { this.ui.reopen(); return; } this.grid.update(this.items); if (!this.root.contains(document.activeElement)) this.grid.cells[0]?.focus(); }
}
