// A creature is known now: a flash as from a camera, its picture and its name for a few seconds, and the key that opens the log on it.
// hud.logged.show({ spec, name })      .on while it can be read (game/acts.js: J then opens Life, and the newest is first there)
import { el, clear, key } from './dom.js';
import { cap } from './text.js';
import { fade } from './signs.js';
import { asThing } from './codex.js';

export class Logged {
  constructor(hud) { this.hud = hud; this.flash = el('div', 'scanflash', hud.root); this.root = el('div', 'logged', hud.root); this.root.setAttribute('role', 'status'); this.t = 0; }
  get on() { return this.t > 0; }
  show({ spec, name }) {
    const { ui } = this.hud, r = clear(this.root), p = el('div', 'pic', r), w = el('div', '', r); this.t = 6; p.append(ui.icon(asThing(spec))); el('div', 'lname', w, cap(name)); const l = el('div', 'lnew', w); el('span', '', l, 'Added to your book'); if (!ui.touchscreen) key(l, 'J');
    for (const n of ui.calm ? [r] : [r, this.flash]) { n.classList.remove('go'); void n.offsetWidth; n.classList.add('go'); }
  }
  update(dt, quiet) { if (this.t > 0 && !quiet) this.t -= dt; fade(this.root, this.t > 0 && !quiet); }
}
