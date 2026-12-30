// What one has pinned, outside: under the goal a small row with its picture, its name and what is still missing. It also says of a thing one takes, or that the scanner found, what it is for.
//   const P = new Pinned(hud)      P.update(dt, on)      P.line(item) -> 'Hoverbike II: need 9 more' | ''      P.wants(kind) -> 'For Hoverbike II' | ''
// Everything comes from the page of the shop (game/work.js page): craft.pin and cost.
import { el, clear, key } from './dom.js';
import { fade } from './signs.js';
import { goodArt } from './art.js';
import { cardSign, heapPic } from './cards.js';
import { markName } from '../craft/goods.js';
import { card } from '../craft/weapon.js';
import { heapOf, groupOf, worth } from '../craft/heaps.js';

export class Pinned {
  constructor(hud) { this.hud = hud; this.root = el('div', 'pinned', hud.root); this.root.setAttribute('role', 'status'); this.t = 0; this.k = ''; this.L = []; this.name = ''; }
  _read() {
    const d = this.hud.ui.sources.shop?.(), p = d?.craft.pin, good = p?.t === 'good', k = good ? d.craft.next(p.id) : p; this.d = k ? d : null; this.L = k ? d.cost : []; this.name = !k ? '' : good ? markName(p.id, k.mark) : card(p.id).name; this.sign = !k ? null : good ? () => goodArt(p.id, k.mark, d.craft.tints[p.id], 22) : () => cardSign(p.id, 22); this.key = good ? 'O' : 'K';
  }
  short(heap) { return this.L.find((q) => q.have < q.n && (q.k === heap || q.k === groupOf(heap))); }
  line(it) { const h = heapOf(it), q = h && this.short(h); if (!q) return ''; q.have += worth(it) * (it.got || 1); this.t = 0; const n = q.n - q.have; return `${this.name}: ${n > 0 ? `need ${n} more` : `enough ${q.name.toLowerCase()}`}`; }
  wants(kind) { const h = heapOf({ kind }); return h && this.short(h) ? `For ${this.name}` : ''; }
  update(dt, on) {
    const { ui, goal } = this.hud; if (on && (this.t -= dt) <= 0) { this.t = 0.5; this._read(); } const g = goal.root, said = g._on && this.name && ui.state.goal?.text.toLowerCase().includes(this.name.toLowerCase().replace(/ i$/, '')); on = on && !!this.d && !said; fade(this.root, on); if (!on) return;          // the goal is that very thing: it says so itself
    const pad = ui.input?.last === 'pad', k = `${this.name}|${this.L.map((q) => q.have).join()}|${pad}|${ui.u}`; if (k !== this.k) {
      this.k = k; const r = clear(this.root), lack = this.L.filter((q) => q.have < q.n); r.append(this.sign()); const w = el('div', '', r); el('b', '', w, this.name); const l = el('span', '', w); if (!lack.length) { if (!ui.touchscreen) key(l, pad ? (this.key === 'O' ? 'LB' : 'RB') : this.key); el('em', '', l, 'Ready'); }
      for (const q of lack) { l.append(heapPic(q.k, this.d.items)); el('i', '', l, `${q.have} / ${q.n}`); }
    }
    if (this.t < 0.5) return; const top = g._on ? `${g.offsetTop + g.offsetHeight + 8 * ui.u}px` : ''; if (top !== this.top) this.root.style.top = this.top = top; this.foot = Math.round((this.root.offsetTop + this.root.offsetHeight) / ui.u) + 6;
  }
}
