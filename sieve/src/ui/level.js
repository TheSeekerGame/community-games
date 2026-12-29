// The workshop's page of levels: what one owns, how far each has come, and what the next level costs, from three places (craft/grades.js).
// ui.open('level', { craft, items, at (id), tabs, onTab(id), where(grade) -> words, onRaise(id) -> { level, was, now } | null, onRemake(id), onClose })
import { el, clear, button, holdButton, key as cap1 } from './dom.js';
import { heading, footing } from './frame.js';
import { Grid } from './grid.js';
import { Pix, canvas } from './pix.js';
import { drawPlan, drawKind } from './signs.js';
import { toolPix } from './art.js';
import { cap, nameOfItem } from './text.js';
import { PLANS } from '../craft/plans.js';
import { ROWS } from '../craft/uses.js';
import { fill, canLevel, mainKeys, lifted, MOST, FROM, CORED } from '../craft/grades.js';
import { GRADES, matterOf } from '../craft/finds.js';

const pic = (f) => { const P = new Pix(16), c = canvas(16); f(P); P.into(c); return c; };
export class Level {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const C = this.C = d.craft, L = this.L = Object.keys(PLANS).filter((id) => canLevel(id) && C.gear[id]?.parts?.length), r = this.root = el('section', ''); r.setAttribute('aria-label', 'Levels'); const top = heading(ui, r, 'Workshop'), T = d.tabs || []; for (const [id, name] of T) { const b = button(top, `tab ${id === 'level' ? 'here' : ''}`, name, () => { if (id !== 'level') { ui.pick(); d.onTab?.(id); } }); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === 'level')); } if (T.length > 1 && !ui.touchscreen) cap1(top, 'Tab');
    this.page = (n) => { const i = T.findIndex(([id]) => id === 'level'); if (T.length > 1) d.onTab?.(T[(i + n + T.length) % T.length][0]); };
    this.id = L.includes(keep?.id) ? keep.id : L.includes(d.at) ? d.at : L[0] || null; this.got = keep?.got || null; const body = el('div', 'body two levels', r), left = el('div', 'left', body); this.right = el('div', 'right', body); const cols = ui.tall ? Math.floor((ui.W - 24) / 34) : Math.min(5, Math.floor((ui.W * 0.42 - 24) / 34)), rows = ui.tall ? 2 : Math.min(5, Math.floor((ui.H - 84) / 34));
    this.grid = new Grid(ui, left, { cols, rows, cell: 34, quick: true, items: L, empties: false, sel: Math.max(0, L.indexOf(this.id)), draw: (id) => toolPix(id, C.gear[id], 24)?.canvas() || pic((P) => drawPlan(P, id, 0, 0, 16, [])), label: (id) => `${PLANS[id].name}, level ${C.level(id)}`, ones: true, count: (id) => C.level(id), onSelect: (id) => { if (id !== this.id) this.got = null; this.id = id; this._show(); }, onChoose: (id) => { this.id = id; this._show(); } });
    footing(ui, r, []); this._show();
  }
  dark = (x, y) => 0.86 + 0.12 * Math.abs(x - 0.5) + 0.05 * Math.abs(y - 0.5);
  keep() { return { id: this.id, got: this.got }; }
  move(d) { return this.grid.move(d); }
  key(c, e) { if (c !== 'Space' || !this.can || !this.go) return false; if (!e.repeat) { this.go.press(); this.ui.nav.held = this.go; } return true; }
  main() { if (!this.can || !this.go) this.ui.bus.emit('ui-no', {}); else this.go.focus({ preventScroll: true }); }
  // what it does, before and after, in the words of the workshop
  _stats(was, now) { const R = ROWS[this.id] || [], box = el('div', 'lvstats', this.right); for (const k of mainKeys(this.id)) { const q = R.find((x) => x.key === k); if (!q || was[k] === undefined) continue; const a = q.say(was[k]), b = q.say(now[k]), e = el('div', '', box); el('span', 'soft', e, q.label); el('span', '', e, a === b ? a : `${a} \u2192 `); if (a !== b) el('b', '', e, b); } }
  _show() {
    if (!this.right) return; const id = this.id, C = this.C, R = clear(this.right); this.go = null; this.can = false; if (!id) { el('p', 'empty', R, 'Build something first'); return; } const n = C.level(id), price = C.price(id); el('h3', '', R, `${cap(PLANS[id].name)}, level ${n}`); const bar = el('div', 'lvbar', R); for (let i = 1; i <= MOST; i++) el('i', i <= n ? 'on' : i === n + 1 ? 'next' : '', bar);
    if (n >= MOST) { el('p', 'use', R, 'The highest level there is.'); this._stats(C.full(id), C.full(id)); this._core(R, id); return; }
    if (n < FROM - 1) { el('p', 'use', R, `Levels 1 to 4 come from what it is made of. Build it anew of material with a 5${id === 'cutter' ? ' in hard' : ''} for level 4.`); const a = el('div', 'acts', R); button(a, 'act main', 'build it anew', () => this.d.onRemake?.(id)); this._core(R, id); return; }
    this._stats(C.full(id), lifted(id, C.gear[id].stats, n - 3, C.cores[id])); const F = fill(price, this.d.items), box = el('div', 'lvcost', R); this.can = F.every((q) => q.full);
    for (const q of F) { const e = el('div', q.full ? 'full' : '', box), it = q.picks[0]?.[0], m = q.what === 'rare' && q.grade > 4 ? matterOf(GRADES[q.grade]) : null; e.append(it && q.what !== 'plain' ? this.ui.icon(it) : pic((P) => drawKind(P, q.what === 'plain' ? 'metal' : q.what === 'part' ? 'scrap' : m?.role === 'crystal' ? 'crystal' : 'metal', 3, 3, m ? m.colors.glow.map((c) => 60 + c * 190) : [170, 178, 190]))); const t = el('div', '', e); el('b', '', t, q.what === 'plain' ? (it ? cap(nameOfItem(it)) : 'Metal, one kind') : q.what === 'rare' ? cap(m ? m.name : 'ore of a rich vein') : q.fine ? 'Fine parts of creatures' : 'Parts of creatures'); el('span', 'soft', t, q.full ? '' : q.what === 'plain' ? 'Metal of one kind. A collector gathers it' : q.what === 'rare' ? this.d.where?.(q.grade) || '' : q.fine ? 'Large creatures and lure posts leave them' : 'Creatures leave them'); el('span', 'n', e, `${Math.min(q.have, q.n)}/${q.n}`); }
    this._core(R, id); const acts = el('div', 'acts', R); this.go = holdButton(acts, 'act main', null, 1.1, () => this.raise(), this.ui.bus); const b = this.go.querySelector('.bar'); if (!this.ui.touchscreen) { el('span', '', this.go, 'hold'); cap1(this.go, 'Space'); } el('span', '', this.go, `${this.ui.touchscreen ? 'hold to raise' : 'raise'} to level ${n + 1}`); if (b) this.go.append(b); this.go.disabled = !this.can; this.go.classList.toggle('off', !this.can); this.lack = el('p', 'lack', acts, this.got ? `Level ${this.got.level}` : ''); this.lack.setAttribute('role', 'status');
  }
  // a rare core, if one has any: in or out
  _core(R, id) { const C = this.C; if (!CORED.has(id) || !(C.cores[id] || this.d.cores > 0)) return; const e = el('div', 'lvcore', R); el('span', 'soft', e, C.cores[id] ? 'Rare core inside, damage +50%' : `Rare core, damage +50%. You have ${this.d.cores}`); button(e, 'act', C.cores[id] ? 'take it out' : 'put it in', () => { this.d.onCore?.(id); this.ui.refresh(); }); }
  raise() { if (!this.can) return; const r = this.d.onRaise?.(this.id); if (!r) { this.ui.bus.emit('ui-no', {}); return; } this.got = r; this.ui.refresh(); }
  refresh(d) { this.d = d; this.ui.reopen(); }
}
