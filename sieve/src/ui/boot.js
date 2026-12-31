// The first screen, over the living view: the name comes up out of the grain, a line, and little else.
// ui.open('boot', { going: bool (there is a journey to continue), ready: bool|Promise, line, onBegin(fresh), onAgain() })
// While it is not ready a quiet line says so. ui.win.say('...', true) changes that line; ui.win.ready() lets the player in.
import { el, clear, button, holdButton, Grain, centre } from './dom.js';
import { smooth } from '../core/math.js';
import { words } from './text.js';

const CREDITS = [['Set in the universe of', 'The Seeker, by The Seeker contributors. CC BY 4.0'], ['Seekers aboard', 'SEEKER NET, from TheSeekerGame/collections. MIT or Apache-2.0'], ['Letters', 'Seeker Pixel and Seeker Display, CC BY 4.0. Tektur and Chakra Petch, SIL OFL 1.1'], ['Made with', 'three.js, MIT'], ['Guild messages', 'noble-secp256k1, MIT'], ['After', 'Low Pass, community games'], ['With', 'antoni-minkiewicz: planet types and their caves, storms, maps, flight, close-up mining, rarity, ideas for clearer crafting'], ['', 'A compatible extension. Not an official release of The Seeker.']];
export function credits(parent) { const l = el('dl', 'credits', parent), W = words()?.CREDITS; if (W) { for (const c of W) { el('dt', '', l, c.title); el('dd', '', l, c.lines.join(' ')); } return l; } for (const [a, b] of CREDITS) { el('dt', '', l, a); el('dd', '', l, b); } return l; }
export class Boot {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.stay = true; this.t = keep || d.seen || 0; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'The Sieve'); if (this.t > 2) r.classList.add('again'); this.name = new Grain(r, 'btitle', { space: ui.tall ? 5 : 14, font: "30px 'Tektur Pixel 30'" }); this.name.set('THE SIEVE'); this.line = el('p', 'bline', r, d.line || ''); this.menu = el('div', 'bmenu', r); this.foot = el('p', 'bfoot', r, 'Headphones recommended'); this.load = el('p', 'bload', r, 'Loading'); this.load.setAttribute('role', 'status');
    const isP = d.ready && typeof d.ready.then === 'function'; if (isP) d.ready.then(() => this.ready()); this.ok = false; if (!isP && d.ready !== false) this.ready(); this.root.classList.toggle('wait', !this.ok);
  }
  dark = (x, y) => 0.2 + 0.46 * smooth(0.72, 0, Math.abs(y - 0.52)) * smooth(0.85, 0, Math.abs(x - 0.5)) + 0.34 * smooth(0.7, 1, y);
  placed() { const W = this.ui.W, H = this.ui.H; this.name.cv.style.left = `${Math.round((W - this.name.w) / 2) / 10}rem`; this.name.cv.style.top = `${Math.round(H * 0.32) / 10}rem`; this.line.style.top = `${Math.round(H * 0.32 + 45) / 10}rem`; this.menu.style.top = this.load.style.top = `${Math.round(H * 0.32 + (H < 330 ? 78 : 92)) / 10}rem`; for (const e of [this.line, this.foot, this.load]) centre(e, W / 2); }
  say(t) { this.load.textContent = t; centre(this.load, this.ui.W / 2); }
  ready() {
    if (this.ok) return; this.ok = true; this.root.classList.remove('wait'); const m = clear(this.menu), d = this.d, go = (f) => { this.ui.pick(); f?.(); };
    if (d.only) { button(m, 'big', d.only, () => go(() => d.onBegin?.(false))).setAttribute('data-first', ''); button(m, 'big', 'Leave the test flight', () => go(d.back)); } else if (d.going) { button(m, 'big', 'Continue', () => go(() => d.onBegin?.(false))).setAttribute('data-first', ''); if (d.onAgain) holdButton(m, 'big', 'New game (hold)', 2, () => go(d.onAgain), this.ui.bus); } else button(m, 'big', 'Start', () => go(() => d.onBegin?.(true))).setAttribute('data-first', '');
    button(m, 'big', 'Settings', () => go(() => { d.seen = 9; this.ui.open('pause', { from: 'boot', page: 'settings', onResume: () => this.ui.open('boot', d) }); })); button(m, 'big', 'Credits', () => go(() => { d.seen = 9; this.ui.open('pause', { from: 'boot', page: 'credits', onResume: () => this.ui.open('boot', d) }); }));
    if (!this.ui.win || this.ui.win === this) m.querySelector('button').focus({ preventScroll: true });
  }
  keep() { return this.t; }
  update(dt) { this.t += dt; this.name.show(this.ui.calm ? 1 : smooth(0.1, 2.6, this.t)); }
}
