// What every window shares: its title or the book's pages along the top, and the few keys along the foot.
import { el, button, key } from './dom.js';

export const BOOK = [['satchel', 'Bag'], ['arsenal', 'Weapons'], ['materials', 'Materials'], ['you', 'You'], ['keeps', 'Treasures'], ['guild', 'Guild'], ['worlds', 'Worlds'], ['life', 'Life'], ['words', 'Texts'], ['elsewhere', 'Strange things']];
export function heading(ui, root, name) {                      // the book's pages along the top, or one quiet title
  const h = el('header', 'top', root);
  if (BOOK.some((b) => b[0] === name)) { h.setAttribute('role', 'tablist'); for (const [id, label] of BOOK) { if (id !== name && !ui.sources[id]) continue; const b = button(h, `tab ${id === name ? 'here' : ''}`, label, () => { if (id !== name) ui.turn(id); }); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === name)); } if (!ui.touchscreen && ui.W >= 560 && h.children.length > 1) key(h, 'Tab'); } else el('h2', 'title', h, name);
  return h;
}
export function pages(ui, name) { const l = BOOK.map((b) => b[0]).filter((n) => n === name || ui.sources[n]); return (d) => { if (l.length > 1) ui.turn(l[(l.indexOf(name) + d + l.length) % l.length]); }; }
export function footing(ui, root, list, back = 'back') {        // [key, words, action?]: small, and each one can be pressed
  const f = el('footer', 'foot', root); for (const [k, label, act] of [...list, ['Q', back, () => ui.back()]]) { const b = button(f, 'hint', null, act || null); b.tabIndex = -1; if (!act) b.disabled = true; if (ui.touchscreen) el('span', '', b, k === 'Q' ? '\u2190' : ''); else key(b, k); el('span', '', b, label); if (ui.touchscreen && !act) b.hidden = true; } return f;
}
