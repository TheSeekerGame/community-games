// The workshop's page for making materials better: three of one and one of another give two better ones (craft/refine.js).
// ui.open('refine', { items, onRefine(base, add) -> item | null, tabs: [[id, name]], onTab(id), onClose })
import { el, clear, button, holdButton, key as cap1 } from './dom.js';
import { heading, footing } from './frame.js';
import { Grid } from './grid.js';
import { cap, nameOfItem } from './text.js';
import { bars } from './matter.js';
import { propsOf } from '../craft/matter.js';
import { changed } from '../craft/uses.js';
import { gives, refine, canRefine, refinable, helps, NEEDS, ADDS, MAKES, MOST } from '../craft/refine.js';

export class Refine {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const items = this.items = (d.items || []).filter((x) => helps(x)), r = this.root = el('section', ''); r.setAttribute('aria-label', 'Refine'); const top = heading(ui, r, 'Workshop'), T = d.tabs || []; for (const [id, name] of T) { const b = button(top, `tab ${id === 'refine' ? 'here' : ''}`, name, () => { if (id !== 'refine') { ui.pick(); d.onTab?.(id); } }); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === 'refine')); } if (T.length > 1 && !ui.touchscreen) cap1(top, 'Tab');
    this.page = (n) => { const i = T.findIndex(([id]) => id === 'refine'); if (T.length > 1) d.onTab?.(T[(i + n + T.length) % T.length][0]); };
    this.base = items.includes(keep?.base) ? keep.base : null; this.add = items.includes(keep?.add) ? keep.add : null; this.got = keep?.got || null;
    const body = el('div', 'body two refine', r), left = el('div', 'left', body), right = el('div', 'right', body), cols = ui.tall ? Math.floor((ui.W - 24) / 30) : Math.min(8, Math.floor((ui.W * 0.45 - 24) / 30)), rows = ui.tall ? 4 : Math.min(8, Math.floor((ui.H - 84) / 30));
    this.grid = new Grid(ui, left, { cols, rows, cell: 30, quick: true, ones: true, items, sel: keep?.sel || 0, draw: (x) => ui.icon(x), label: nameOfItem, count: (x) => x.count, onSelect: (x) => { this.it = x; }, onChoose: (x) => this.put(x) }); const fill = this.grid.fill.bind(this.grid); this.grid.fill = () => { fill(); this._mark(); }; if (!items.length) el('p', 'empty', left, 'Nothing gathered yet');
    el('p', 'use', right, `${NEEDS} pieces of one material and ${ADDS} of another make ${d.makes || MAKES} better ones.`); const m = el('div', 'melt', right), box = (name, n, f) => { const b = f ? button(m, 'mbox', null, f) : el('div', 'mbox', m); b._ic = el('div', 'pic', b); el('i', '', b, name); b._n = el('span', 'n', b, `${n}`); return b; }; this.A = box('material', NEEDS, () => { this.base = null; this._show(); }); el('span', 'msign', m, '+'); this.B = box('adds', ADDS, () => { this.add = null; this._show(); }); el('span', 'msign', m, '\u2192'); this.C = box('result', d.makes || MAKES, null); for (const b of [this.A, this.B]) b.tabIndex = -1;
    this.name = el('h3', '', right); this.props = el('div', 'pbars', right); const acts = el('div', 'acts', right); this.go = holdButton(acts, 'act main', null, 0.9, () => this.make(), ui.bus); const bar = this.go.querySelector('.bar'); if (!ui.touchscreen) { el('span', '', this.go, 'hold'); cap1(this.go, 'Space'); } el('span', '', this.go, ui.touchscreen ? 'hold to refine' : 'refine'); if (bar) this.go.append(bar); this.lack = el('p', 'lack', acts); this.lack.setAttribute('role', 'status');
    footing(ui, r, items.length ? [['E', 'put in, take out']] : []); this._show(!!this.got);
  }
  dark = (x, y) => 0.86 + 0.12 * Math.abs(x - 0.5) + 0.05 * Math.abs(y - 0.5);
  keep() { return { base: this.base, add: this.add, sel: this.grid.sel, got: this.got }; }
  move(d) { return this.grid.move(d); }
  key(c, e) { if (c !== 'Space' || !this.can) return false; if (!e.repeat) { this.go.press(); this.ui.nav.held = this.go; } return true; }
  main() { if (!this.can) this.ui.bus.emit('ui-no', {}); else this.go.focus({ preventScroll: true }); }
  put(x) {
    if (!x) return; this.got = null; if (x === this.base) this.base = null; else if (x === this.add) this.add = null; else if (!this.base) { if (!refinable(x)) { if (this.add) return this._no('This can only be added'); this.add = x; } else this.base = x; } else this.add = x; this.ui.bus.emit('bench-put', { kind: x.kind, slot: x === this.base ? 'base' : 'add' }); this._show();
  }
  _no(why) { this.ui.bus.emit('ui-no', {}); this.lack.textContent = why; }
  _mark() { for (const c of this.grid.cells) { const x = this.items[c._i]; c.classList.toggle('used', x === this.base || x === this.add); c.classList.toggle('dim', x !== this.base && x !== this.add && (this.base ? !gives(this.base, x) : this.add ? !gives(x, this.add) : !refinable(x))); c.classList.toggle('few', !this.base && refinable(x) && (x.count || 1) < NEEDS); } }
  _show(done = false) {
    const { base: a, add: b, ui } = this, p = a && b ? gives(a, b) : null, out = p ? refine(a, b) : null; this.can = !!a && !!b && canRefine(a, b); for (const [box, x, n] of [[this.A, a, NEEDS], [this.B, b, ADDS]]) { clear(box._ic); if (x) box._ic.append(ui.icon(x)); box._n.textContent = x ? `${Math.min(n, x.count || 1)}/${n}` : `${n}`; box.classList.toggle('few', !!x && (x.count || 1) < n); box.setAttribute('aria-label', x ? nameOfItem(x) : 'empty'); }
    const res = done && this.got ? this.got : out; clear(this.C._ic); if (res) this.C._ic.append(ui.icon(res)); this.C.classList.toggle('on', !!res); const told = res || a || b; this.name.textContent = told ? cap(nameOfItem(told)) : ''; clear(this.props); if (told) bars(this.props, done && this.got ? propsOf(this.got) : propsOf(a || b), !done && out ? out.props : null, p, p ? { [p]: changed(this.d.tells?.(a)[p], this.d.tells?.(out)[p]) } : this.d.tells?.(told));
    this.go.disabled = !this.can; this.go.classList.toggle('off', !this.can); this.lack.textContent = done && this.got ? `Refined: ${this.d.makes || MAKES} pieces` : this.can ? '' : !a ? 'Choose a material' : (a.refined || 0) >= MOST ? 'This cannot get any better' : (a.count || 1) < NEEDS ? `${NEEDS} pieces needed, you have ${a.count || 1}` : !b ? 'Choose what to add' : !p ? 'This adds nothing. Its properties are no higher' : ''; this._mark();
  }
  make() { const { base: a, add: b } = this; if (!a || !b || !canRefine(a, b)) return; const it = this.d.onRefine?.(a, b); if (!it) return this._no('No room for it'); this.got = it; this.ui.refresh(); }
  refresh(d) { this.d = d; this.ui.reopen(); }
}
