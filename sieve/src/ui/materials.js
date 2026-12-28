// The page of materials in the book: everything one has taken or made, the newest first, what it is like and where to find it again.
// ui.open('materials', { list: [{ item, where, uses, of, gives, here: bool }], track: species | null, onTrack(species | null) })
// Pressing one looks for it: after a scan the nearest pieces of it wear a sign (game/work.js _look)
import { el, clear, button, key } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { Grid } from './grid.js';
import { nameOfItem } from './text.js';
import { propMark } from './signs.js';
import { tellMatter } from './matter.js';
import { PROPS, propsOf, word } from '../craft/matter.js';

export class Materials {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.by = keep?.by || null; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Materials'); heading(ui, r, 'materials'); this.page = pages(ui, 'materials'); const body = el('div', 'body two', r), left = el('div', 'left', body); this.right = el('div', 'right', body); this.told = el('div', 'told', this.right); this.acts = el('div', 'acts', this.right);
    const cols = ui.tall ? Math.floor((ui.W - 24) / 30) : Math.min(9, Math.floor((ui.W * 0.5 - 24) / 30)), rows = ui.tall ? 5 : Math.min(7, Math.floor((ui.H - 116) / 30)); const all = d.list || [];
    if (all.length) { const f = el('div', 'props', left); for (const p of PROPS) { const b = button(f, `pick ${this.by === p ? 'here' : ''}`, null, () => { ui.pick(); this.by = this.by === p ? null : p; ui.reopen(); }); b.append(propMark(p)); el('span', '', b, word(p)); b.setAttribute('aria-pressed', String(this.by === p)); } } else el('p', 'empty', left, 'Nothing yet');
    this.list = this.by ? all.filter((x) => propsOf(x.item)[this.by] > 0).sort((a, b) => propsOf(b.item)[this.by] - propsOf(a.item)[this.by]) : all; this.grid = new Grid(ui, left, { cols, rows, cell: 30, items: this.list, sel: Math.min(keep?.sel || 0, Math.max(0, this.list.length - 1)), draw: (x) => ui.icon(x.item), label: (x) => nameOfItem(x.item), dim: (x) => !x.here, onSelect: (x) => this.show(x), onChoose: (x) => this.track(x) });
    this._mark(); footing(ui, r, []); if (this.list.length) this.grid.pick(this.grid.sel);
  }
  dark = (x, y) => 0.82 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return { sel: this.grid.sel, by: this.by }; }
  move(d) { return this.grid.move(d); }
  _mark() { for (const c of this.grid.cells) c.classList.toggle('used', this.list[c._i]?.item.species === this.d.track && !!this.d.track); }
  show(x) {
    this.x = x; clear(this.acts); tellMatter(this.ui, this.told, x?.item, x); if (!x || !x.here) return; const on = this.d.track === x.item.species, b = button(this.acts, 'act', null, () => this.track(x)); b.tabIndex = -1; if (!this.ui.touchscreen) key(b, 'E'); el('span', '', b, on ? 'stop looking' : 'look for this');
  }
  track(x) { if (!x?.here) { this.ui.bus.emit('ui-no', {}); return; } const s = x.item.species; this.d.track = this.d.track === s ? null : s; this.d.onTrack?.(this.d.track, x); this._mark(); this.show(x); }
}
