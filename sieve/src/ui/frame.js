// What every window shares: its title or the book's pages along the top, and the few keys along the foot.
import { el, button, key } from './dom.js';

export const BOOK = [['shop', 'Tools'], ['bag', 'Equipment'], ['you', 'You'], ['keeps', 'Collection'], ['guild', 'Guild'], ['worlds', 'Worlds'], ['life', 'Life'], ['words', 'Texts'], ['elsewhere', 'Strange things']];
export function heading(ui, root, name) {                      // the book's pages along the top, or one quiet title
  bench.here = false; if (name !== 'bag') bench.back = null; const h = el('header', 'top', root);
  if (BOOK.some((b) => b[0] === name)) { h.setAttribute('role', 'tablist'); for (const [id, label] of BOOK) { if (id !== name && !ui.sources[id]) continue; const b = button(h, `tab ${id === name ? 'here' : ''}`, label, () => { if (id !== name) ui.turn(id); }); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === name)); } if (!ui.touchscreen && ui.W >= 560 && h.children.length > 1) key(h, 'Tab'); } else el('h2', 'title', h, name);
  return h;
}
export function pages(ui, name) { const l = BOOK.map((b) => b[0]).filter((n) => n === name || ui.sources[n]); return (d) => { if (l.length > 1) ui.turn(l[(l.indexOf(name) + d + l.length) % l.length]); }; }
// the same along the top of the crafting bench on the ship: what one can make there, and last what one has already
export const BENCH = [['forge', 'Weapons'], ['smith', 'Armor'], ['shop', 'Tools'], ['modify', 'Modify']];
// here: one is at the bench, so that Tools has its pages along the top      at: the kind of armor      gun: the weapon or piece to modify, none: a new one      got: what was just crafted, back: the page to go back to from Equipment (ui/made.js)
export const bench = { here: false, at: 'visor', gun: null, got: null, back: null };
export function benchTo(ui, id) { bench.gun = null; ui.turn(id); }
export function benching(ui, root, here) {
  bench.here = true; bench.back = null; const h = el('header', 'top', root); h.setAttribute('role', 'tablist'); for (const [id, label] of BENCH) { const b = button(h, `tab ${id === here ? 'here' : ''}`, label, () => { if (id !== here) benchTo(ui, id); }); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === here)); } if (!ui.touchscreen && ui.W >= 560) key(h, 'Tab'); return (d) => benchTo(ui, BENCH[(BENCH.findIndex((b) => b[0] === here) + d + BENCH.length) % BENCH.length][0]);
}
export function footing(ui, root, list, back = 'back', by = 'Q') {        // [key, words, action?]: small, and each one can be pressed
  const f = el('footer', 'foot', root); for (const [k, label, act] of [...list, [by, back, () => ui.back()]]) { const b = button(f, 'hint', null, act || null); b.tabIndex = -1; if (!act) b.disabled = true; if (ui.touchscreen) el('span', '', b, k === by ? '\u2190' : ''); else key(b, k); el('span', '', b, label); if (ui.touchscreen && !act) b.hidden = true; } return f;
}
