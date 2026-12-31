// The first scan of a world has told what it is: its name comes up, its kind and its one sentence under it, and the facts one after the other. It stays for as long as reading takes, and goes by itself, or when something else is opened.
//   hud.identified.show({ name, facts })      facts: identityOf(world) of game/identify.js      .on while it is there
import { el, clear, key, Grain } from './dom.js';
import { fade } from './signs.js';

const LONG = 13, c1 = (v) => Math.max(0, Math.min(1, v));
export class Identified {
  constructor(hud) { this.hud = hud; this.root = el('div', 'identified', hud.root); this.root.setAttribute('role', 'status'); this.head = new Grain(this.root, 'iname'); this.what = el('div', 'iwhat', this.root); this.says = el('div', 'isays', this.root); this.list = el('dl', 'ifacts', this.root); this.foot = el('div', 'ifoot', this.root); this.t = 0; }
  get on() { return this.t > 0; }
  show({ name, facts }) {
    const { ui } = this.hud, of = (id) => facts.find((f) => f.id === id)?.text || ''; this.t = LONG; this.head.set(name); this.head.show(ui.calm ? 1 : 0); this.what.textContent = of('what'); this.says.textContent = `${of('says')}.`; clear(this.list); this.rows = facts.filter((f) => f.id !== 'what' && f.id !== 'says').map((f) => { const r = el('div', '', this.list); el('dt', '', r, f.name); el('dd', '', r, f.text); return r; });
    clear(this.foot); if (!ui.touchscreen) key(this.foot, ui.input?.last === 'pad' ? 'back' : 'M'); el('span', '', this.foot, 'See it on the map');
  }
  update(dt, quiet) {
    const on = this.t > 0 && !quiet; if (quiet && this.t < LONG - 3) this.t = 0; if (on) { this.t -= dt; const s = LONG - this.t, calm = this.hud.ui.calm, up = (e, at) => { e.style.opacity = calm ? 1 : c1((s - at) / 0.35).toFixed(2); }; this.head.show(calm ? 1 : c1(s / 0.8)); up(this.what, 0.7); up(this.says, 1.0); this.rows.forEach((r, i) => up(r, 1.5 + i * 0.16)); up(this.foot, 3.2); } fade(this.root, on && this.t > 0.4);
  }
}
