// Shown once, when an older journey is opened in the game of now: what became of one's weapons, shots and tools. One button.
// ui.open('came', { came: { weapons: [{ kind, was: level, now: upgrades }], cards, tools }, onTake })      The numbers are those of craft/convert.js
import { el, button } from './dom.js';
import { heading } from './frame.js';
import { goodArt } from './art.js';
import { gunPix } from './fight.js';
import { cardSign } from './cards.js';
import { Pix } from './pix.js';
import { cap } from './text.js';
import { WEAPON } from '../craft/weapon.js';
import { SCREENS } from './ui.js';

const many = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
export const rowsOf = (c) => [...c.weapons.map((w) => [w.kind, `${cap(WEAPON[w.kind])}, level ${w.was}`, many(w.now, 'upgrade')]), c.cards && ['', many(c.cards, 'shot'), `${many(c.cards, 'upgrade')} you can use`], c.tools && ['cutter', many(c.tools, 'tool'), 'all of them work']].filter(Boolean);
export class Came {
  constructor(ui, d) {
    const r = this.root = el('section', 'craft'); r.setAttribute('aria-label', 'Your things are here'); heading(ui, r, 'Your things are here'); const b = el('div', 'body came', r);
    for (const [sign, was, now] of rowsOf(d.came)) { const q = el('div', 'camerow', b), G = WEAPON[sign] && gunPix(sign); q.style.cssText = 'display:flex;align-items:center;gap:.9rem;min-height:3rem'; const pic = el('div', '', q), o = el('span', '', q, was); pic.style.width = '2.4rem'; o.style.minWidth = '9rem'; if (G) pic.append((G.canvas ? G : new Pix(G.w).vec(G.paint)).canvas()); else pic.append(sign ? goodArt(sign, 1, null, 22) : cardSign('ball', 22 * ui.u, { k: ui.u })); el('span', 'ar', q, '\u2192'); el('b', '', q, now); }
    const k = button(b, 'do main', 'OK', () => { d.onTake(); ui.close(); }); k.style.cssText = 'margin-top:1.4rem;min-width:9rem'; k.setAttribute('data-first', '');
  }
  dark = () => 0.9;
  move() { return false; }
}
SCREENS.came = Came;
