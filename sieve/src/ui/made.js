// What one has just crafted goes where it will be: the page Equipment opens, and the thing shrinks into its picture there. A free place for a weapon or for armor takes it at once, else it lies in the grid.
//   arrive(ui, u, art, box, back)      u: its name on that page (ui/kit.js), art: its picture, box: where on the screen it is now { x, y (its middle), w, h }, back: the page one goes back to      burst(ui, x, y): a ring where two parts met
import { el } from './dom.js';
import { bench } from './frame.js';

export function ghost(ui, art, { x, y, w, h }) { const g = el('div', 'flies', ui.root), O = ui.root.getBoundingClientRect(); g.append(art); Object.assign(art.style, { width: '100%', height: '100%' }); Object.assign(g.style, { width: `${w}px`, height: `${h}px` }); g.at = (X, Y, s = 1) => `translate(${X - O.left - w / 2}px, ${Y - O.top - h / 2}px) scale(${s})`; g.style.transform = g.at(x, y); return g; }
export function arrive(ui, u, art, box, back) {
  bench.got = u; bench.back = back; ui.turn('bag'); const win = ui.win, to = win?.landing?.(u); if (!to) return; if (ui.calm || !to.animate) return win.landed(u);
  const q = to.getBoundingClientRect(), g = ghost(ui, art, box), s = Math.min(q.width / box.w, q.height / box.h) * 0.88, here = g.at(box.x, box.y), ease = 'cubic-bezier(.55, 0, .2, 1)';
  g.animate([{ transform: here, filter: 'brightness(1.9)' }, { transform: here, filter: 'brightness(1)', offset: 0.22, easing: ease }, { transform: g.at(q.left + q.width / 2, q.top + q.height / 2, s), filter: 'brightness(1)' }], { duration: 800, fill: 'both' }).onfinish = () => { g.remove(); if (ui.win === win) win.landed(u); };
}
export function burst(ui, x, y) { const e = el('div', 'snaps', ui.root), O = ui.root.getBoundingClientRect(), at = `translate(${x - O.left}px, ${y - O.top}px)`; if (!e.animate) return e.remove(); e.animate([{ transform: `${at} scale(.2)`, opacity: 1 }, { transform: `${at} scale(1)`, opacity: 0 }], { duration: 320, easing: 'ease-out' }).onfinish = () => e.remove(); }
