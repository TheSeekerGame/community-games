// What an old machine wants, over it, as long as one stands near: the sign of a property, how much of it, and how many pieces are in already.
// state.ask: { x, y (on the screen, px), prop, v, n, have } | null (game/work.js hud())
import { el, clear } from './dom.js';
import { Pix, canvas } from './pix.js';
import { drawProp, drawPips, fade } from './signs.js';
import { clamp } from '../core/math.js';
import { word } from '../craft/matter.js';

export class Asked {
  constructor(hud) { this.hud = hud; const r = this.r = el('div', 'scanned metalsign asked', hud.root); this.cv = canvas(35, 11); this.P = new Pix(35, 11); r.append(this.cv); this.n = el('span', '', r); el('i', '', r); this.k = ''; }
  update(m) {
    const { ui } = this.hud, u = ui.u, on = !!m && m.x > 0 && m.x < ui.W * u; fade(this.r, on); if (!on) return; const k = `${m.prop}${m.v}|${m.have}/${m.n}`;
    if (k !== this.k) { this.k = k; const P = this.P.clear(); drawProp(P, m.prop, 1, 1); drawPips(P, 14, 4, 5, m.v, [240, 242, 232]); P.into(this.cv); this.n.textContent = `${m.have}/${m.n}`; this.r.setAttribute('aria-label', `${word(m.prop)} ${m.v}, ${m.have} of ${m.n}`); }
    this.r.style.transform = `translate(${Math.round(clamp(m.x / u, 40, ui.W - 40)) * u}px,${Math.round(clamp(m.y / u, 34, ui.H - 20)) * u}px) translate(-50%, -100%)`;
  }
}
// Over a machine that stands still: what it waits for, or that it is full. state.stuck: [{ x, y, why: 'full' | 'need', it }] | null (Built.stuck of game/build.js)
export class Stuck {
  constructor(hud) { this.hud = hud; this.L = []; }
  update(L) {
    const { ui } = this.hud, u = ui.u; for (let i = 0; i < Math.max(this.L.length, L?.length || 0); i++) {
      const m = L?.[i], e = this.L[i] || (this.L[i] = { r: el('div', 'scanned metalsign stuck', this.hud.root), k: '' }), on = !!m && m.x > 0 && m.x < ui.W * u; fade(e.r, on); if (!on) continue; const k = `${m.why}${m.it?.kind}${m.it?.species ?? m.it?.seed}`;
      if (k !== e.k) { e.k = k; clear(e.r); if (m.it) e.r.append(ui.icon(m.it)); el('span', '', e.r, m.why === 'full' ? 'full' : m.it ? 'needs more' : 'needs two materials'); el('i', '', e.r); } e.r.style.transform = `translate(${Math.round(clamp(m.x / u, 40, ui.W - 40)) * u}px,${Math.round(clamp(m.y / u, 34, ui.H - 20)) * u}px) translate(-50%, -100%)`;
    }
  }
}
