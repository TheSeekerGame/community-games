// What stands over a machine in the world: a sign and words.
import { el, clear } from './dom.js';
import { fade } from './signs.js';
import { nameOf } from '../craft/heaps.js';
import { heapSign } from './panes.js';
import { clamp } from '../core/math.js';

const put = (ui, r, m) => { const u = ui.u; r.style.transform = `translate(${Math.round(clamp(m.x / u, 40, ui.W - 40)) * u}px,${Math.round(clamp(m.y / u, 34, ui.H - 20)) * u}px) translate(-50%, -100%)`; }, seen = (ui, m) => !!m && m.x > 0 && m.x < ui.W * ui.u;
// An old machine, as long as one stands near: what it wants, and how many are in already. state.ask: { x, y (on the screen, px), h, n, have } | null (game/requests.js)
export class Asked {
  constructor(hud) { this.hud = hud; this.r = el('div', 'scanned metalsign asked', hud.root); this.h = el('b', '', this.r); this.n = el('span', '', this.r); el('i', '', this.r); }
  update(m) { const { ui } = this.hud, on = seen(ui, m); fade(this.r, on); if (!on) return; const t = `${nameOf(m.h)} ${m.have}/${m.n}`; if (t !== this.t) { this.t = t; clear(this.h).append(heapSign(m.h, 11)); this.n.textContent = t; } put(ui, this.r, m); }
}
// One of one's own that stands still: what it waits for, or that it is full. state.stuck: [{ x, y, why: 'full' | 'need', it }] | null (Built.stuck of game/build.js)
export class Stuck {
  constructor(hud) { this.hud = hud; this.L = []; }
  update(L) {
    const { ui } = this.hud; for (let i = 0; i < Math.max(this.L.length, L?.length || 0); i++) {
      const m = L?.[i], e = this.L[i] || (this.L[i] = { r: el('div', 'scanned metalsign stuck', this.hud.root), k: '' }), on = seen(ui, m); fade(e.r, on); if (!on) continue; const k = `${m.why}${m.it?.kind}${m.it?.species ?? m.it?.seed}`;
      if (k !== e.k) { e.k = k; clear(e.r); if (m.it) e.r.append(ui.icon(m.it)); el('span', '', e.r, m.why === 'full' ? 'full' : 'needs metal'); el('i', '', e.r); } put(ui, e.r, m);
    }
  }
}
