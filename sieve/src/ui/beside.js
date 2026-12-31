// What stands beside the star map when one asks for it: every place the map knows as a list of real buttons, or one place with what one can do there. The same
// parts as in the log (log.js). The picture goes along: what is chosen in the list is looked at. Whoever cannot use the picture has all of it here.
//   ui.open('beside', { ...the log's data (atlas.page()), first: 'list' 'find' 'sift' 'name' 'note' 'pin' 'place', sel: key, sifts: [{ id, name, on }], onSift(id), met: words or '',
//     arts: [{ name, far, on() }], onShow(row), panel(row), go: words })            first 'name' 'note' 'pin': only that, and then back to the map
import { el, button, key } from './dom.js';
import { LogList, LogPlace } from './log.js';
import { span } from './text.js';

export const WIDE = (ui) => Math.min(262, Math.round(ui.W * 0.44));      // of the column, in interface pixels
export class Beside {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''), box = this.box = el('div', 'bside', r), w = ui.tall ? ui.W : WIDE(ui); r.setAttribute('aria-label', 'Places on the map'); this.first = keep ? keep.first : d.first || 'list'; this.only = ['name', 'note', 'pin'].includes(this.first); if (!ui.tall) box.style.width = `${w / 10}rem`; this.shown = d.sel || null; this.wait = 0;
    r.addEventListener('pointerdown', (e) => { if (e.target === r) ui.back(); });
    const head = this.head = el('div', 'bhead', box); if (!this.only) { this.sifts(head); if (d.arts?.length) { const a = el('div', 'barts', head); for (const x of d.arts) { const b = button(a, 'pick', null, () => { ui.pick(); x.on(); }); el('span', '', b, x.name); el('i', '', b, span(x.far)); b.setAttribute('aria-label', `The artefact ${x.name}, ${span(x.far)} away. Go there`); } } }
    const L = this.left = el('div', 'blist', box), P = this.right = el('div', 'bplace', box); this.place = new LogPlace(ui, P, d, { keep: keep?.place, panel: d.panel, go: d.go, onLeave: () => this.side(false), onChange: () => this.list?.sync(), onDone: () => { if (this.only) ui.close(); } });
    const F = el('div', 'bsfoot', box); if (!ui.touchscreen) for (const [k, t] of this.only ? [['Q', 'back']] : [['E', 'open'], ['/', 'search'], ['H', 'home'], ['1-9', 'favourites'], [',', 'last'], ['Q', 'back to the map']]) { const s = el('span', 'hint', F); key(s, k); el('span', '', s, t); } else button(F, 'act', 'Back to the map', () => ui.back()); this.foot = F;
    if (this.only) { L.hidden = true; head.hidden = true; } else { ui.stage.append(r); r.classList.add('win', 'win-beside'); const high = ui.tall ? ui.H * 0.62 : ui.H, room = Math.floor(high - (head.offsetHeight + F.offsetHeight) / ui.u - 34); this.list = new LogList(ui, L, d, { width: w - 28, height: Math.max(110, room), keep: keep?.list || { sel: d.sel }, onSelect: (x) => this.pick(x), onChoose: () => this.side(true) }); if (this.first === 'find') this.list.input.setAttribute('data-first', ''); }
    this.side(this.only || !!keep?.open || this.first === 'place', true); if (this.only && !keep) { this.place.mode = this.first; this.place.key = d.sel; } if (this.only) this.show1(d.rows.find((x) => x.key === d.sel));
  }
  sifts(head) { const d = this.d, s = el('div', 'bsift', head); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Show'); for (const x of d.sifts || []) { const b = button(s, `pick ${x.on ? 'here' : ''}`, x.name, () => { this.ui.bus.emit('ui-move', {}); this.first = 'sift'; d.onSift(x.id); }); b.setAttribute('aria-pressed', String(!!x.on)); if (x.on && this.first === 'sift') b.setAttribute('data-first', ''); if (x.off) b.disabled = true; } if (d.met) el('span', 'cdim', s, d.met); }
  show1(r) { this.place.show(r); }
  pick(r) { this.sel = r || null; if (this.right && !this.right.hidden) this.place.show(r); if (r && r.key !== this.shown) this.wait = 0.24; }
  // one column: the list, or the place one opened in it
  side(open, quiet = false) { this.open = open; this.left.hidden = open || this.only; this.right.hidden = !open; this.head.hidden = open; if (open && !this.only) { this.place.show(this.list.row); if (!quiet) this.place.focus(); } else if (!quiet) { this.place.show(null); this.list.focus(); } }
  placed() { const f = this.root.querySelector('[data-here]'); if (f) { f.focus({ preventScroll: true }); if (this.first === 'name') f.select?.(); } }
  keep() { return { list: this.list?.state(), place: this.place.state(), open: this.open, first: this.first }; }
  dispose() { this.place.dispose(); }
  get input() { return this.list?.input; }
  move(dir) { return this.open ? this.place.move(dir) : this.list.move(dir); }
  key(c, e) { if (e?.repeat || this.place.mode) return false; if (c === 'KeyL' && !this.only) { this.ui.close(); return true; } if (c === 'KeyM') { this.ui.close(); return true; } if (this.open) { const m = { KeyN: 'name', KeyP: 'pin' }[c]; if (m) { this.place.open(m); return true; } return false; } return c === 'KeyF' ? false : this.list.key(c); }
  back() { if (this.place.back()) return true; if (this.open && !this.only) { this.side(false); return true; } return false; }
  update(dt) { this.list?.update(dt); this.place.update(dt); if (this.wait > 0 && (this.wait -= dt) <= 0 && this.sel) { this.shown = this.sel.key; this.d.onShow(this.sel); } }      // one goes quickly down the list, and the picture follows where one rests
}
