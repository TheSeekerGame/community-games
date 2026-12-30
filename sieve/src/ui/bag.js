// The bag: what one carries, in heaps; on the right the one thing one looks at, what it is good for, and where it came from.
//   ui.open('bag'), given by game/face.js: { craft, items, place(item) -> name of the world it is from, actions(item) -> [{ id, label, hold }], onAction(id, item) }
import { el, button, holdButton, clear } from './dom.js';
import { Page, three, heapSign, star, lying, sign, PIN } from './panes.js';
import { Shop } from './shop.js';
import { thingArt, goodArt } from './art.js';
import { cap, nameOfItem } from './text.js';
import { HEAPS, heapOf, groupOf, worth, have, star as better } from '../craft/heaps.js';
import { markName } from '../craft/goods.js';

const ORDER = ['wood', 'stone', 'metal', 'crystal', 'plant', 'fish', 'enemy', 'rare'], OTHER = { name: 'Other things', use: '', col: '#8f97a3' };
export class Bag extends Page {
  constructor(ui, d, kept) { super(ui, d, 'bag'); this.sel = kept?.sel || null; this.groups = el('div', 'groups', this.body); this.about = el('div', 'one', this.body); this.refresh(d); this.groups.scrollTop = kept?.y || 0; }
  keep() { return { sel: this.sel, y: this.groups.scrollTop }; }
  refresh(d) {
    this.d = d; const { ui } = this, y = this.groups.scrollTop, was = this.root.contains(document.activeElement), n = three(ui, 36, 56, 52), L = [...ORDER.map((h) => [HEAPS[h], lying(d.items, h), h]), [OTHER, d.items.filter((x) => !heapOf(x)), null]].filter((g) => g[1].length); clear(this.groups); this.at = new Map();
    for (const [H, M, h] of L) {
      const g = el('div', 'group', this.groups), t = el('h2', '', g); g.style.setProperty('--c', H.col); if (h) t.append(heapSign(h, 9)); el('b', '', t, H.name); el('i', '', t, h ? have(M, h) : M.reduce((a, x) => a + (x.count || 1), 0)); el('span', '', t, H.use); const r = el('div', 'pieces', g);
      for (const it of M) { const b = button(r, 'piece', null, () => this.look(it, true)); b._sel = () => { this.look(it); b.scrollIntoView({ block: 'nearest' }); }; b.append(thingArt(it, n)); if (better(it)) b.append(star()); el('i', '', b, it.count || 1); el('span', '', b, cap(nameOfItem(it))); this.at.set(it, b); }
    }
    if (!L.length) el('p', 'aside', this.groups, 'Your bag is empty'); if (!this.at.has(this.sel)) this.sel = ui.tall ? null : L[0]?.[1][0] || null; this.look(this.sel); this.groups.scrollTop = y; if (was) this.at.get(this.sel)?.focus({ preventScroll: true });
  }
  look(it, press = false) {
    const { ui, d } = this, A = clear(this.about); if (press && ui.tall && it === this.sel) it = null; if (it !== this.sel) ui.pick(); this.sel = it; for (const [x, b] of this.at) { b.classList.toggle('sel', x === it); b.toggleAttribute('data-first', x === it); } A.hidden = !it; if (!it) return;
    const h = heapOf(it), g = h && groupOf(h), H = HEAPS[g] || OTHER, from = it.from?.n && d.place(it); A.style.setProperty('--c', H.col); A.append(thingArt(it, three(ui, 80, 66, 60))); const w = el('div', '', A), n = el('h1', '', w, cap(nameOfItem(it))); if (better(it)) n.append(star(8)); const p = el('p', '', w); if (h) p.append(heapSign(h, 8)); el('b', '', p, H.name); el('span', 'aside', p, HEAPS[h]?.use);
    if (better(it)) el('p', '', w, `Rare. ${worth(it) > 1 ? 'Counts as 2. ' : ''}Makes potions stronger.`); if (g === 'rare' && !nameOfItem(it).includes(HEAPS[h].name)) el('p', '', w, `Counts as ${HEAPS[h].name}.`); el('p', '', w, `You have ${it.count || 1}${it.boxed ? `, ${it.boxed} in boxes` : ''}`); if (from) el('p', 'aside', w, `From ${from}`);
    const W = h ? d.craft.open().filter((id) => d.craft.next(id).price.some(([k]) => k === h || k === g)).slice(0, three(ui, 3, 2, 2)) : [], pots = h && g !== 'rare', u = el('div', 'uses', A), row = (pic, name, on) => { const b = on ? button(u, 'want', null, on) : el('div', 'want', u); b.append(pic, el('span', '', null, name)); return b; }; u.hidden = !h; el('div', 'aside', u, 'Used for');
    for (const id of W) { const b = row(goodArt(id, d.craft.next(id).mark, d.craft.tints[id], three(ui, 21, 28, 28)), markName(id, d.craft.next(id).mark), () => { Shop.first = id; ui.turn('shop'); }); if (d.craft.pin?.id === id) b.append(sign(PIN, 7, '#ffb877')); } if (g === 'enemy' || g === 'rare') row('', 'Weapons', () => ui.turn('forge')); if (pots) row(goodArt('cooker', 1, null, three(ui, 21, 28, 28)), 'Potions');
    const a = el('div', 'acts', A); for (const x of d.actions(it)) (x.hold ? holdButton(a, 'act', cap(x.label), 0.8, () => d.onAction(x.id, it), ui.bus) : button(a, 'act', cap(x.label), () => d.onAction(x.id, it)));
  }
}
