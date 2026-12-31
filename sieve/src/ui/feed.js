// What one gathers, as it comes: small rows in the lower right corner, one after another, the newest lowest: its name, how many, and the thing itself in a round glass.
// Better than Common says so beneath, in its color (craft/rarity.js). More of the same adds to the row that is still there. The things are drawn by gfx/showcase.js (ui.show), as sharp as the screen is.
//   feed.put({ key, item, name, sub, n, good })      good: sub in the colour of good news      feed.update(dt)
import { el } from './dom.js';
import { cap } from './text.js';
import { pieceOf } from '../craft/pieces.js';
import { coloursOf, lighter } from './icons.js';
import { RARITY, rarityOf } from '../craft/rarity.js';

const HIGH = 26, STAY = 4.6, GAP = 0.13, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const tintOf = (it) => { let c = it?.tint; if (!c && it) try { c = coloursOf(it).a; } catch { c = null; } c = lighter(c || [0.5, 0.6, 0.6]); const m = Math.max(...c, 1e-3); return c.map((v) => Math.min(1, v / m * 0.62 + 0.14)); };
export class Feed {
  constructor(ui) { this.ui = ui; this.root = el('div', 'feed', ui.root); this.root.setAttribute('role', 'log'); this.L = []; this.q = []; this.t = 0; }
  put(o) { const f = o.item && this.ui.hud.wanted.line({ ...o.item, got: o.n }); if (f) { o.sub = f; o.good = f.includes('enough'); } const k = o.key, r = this.L.find((x) => x.key === k && x.t < STAY) || this.q.find((x) => x.key === k); if (r) { if (o.n) { r.n = (r.n || 0) + o.n; } if (o.sub) { r.sub = o.sub; r.good = o.good; } r.item = o.item || r.item; r.bump = 1; if (r.e) { r.t = Math.min(r.t, 0.4); this._words(r); } return; } this.q.push({ ...o, t: 0, x: 1, y: 0, bump: 0.6, spin: 0 }); if (this.q.length > 24) this.q.shift(); }
  clear() { for (const r of this.L) r.e.remove(); this.L = []; this.q = []; }
  _words(r) { r.nameE.textContent = cap(r.name || ''); r.subE.textContent = cap(r.sub || ''); r.subE.hidden = !r.sub; r.subE.className = r.good ? 'good' : ''; { const k = rarityOf(r.item); r.rareE.textContent = k ? RARITY[k].name : ''; r.rareE.hidden = !k; r.rareE.style.color = r.nameE.style.color = k ? RARITY[k].ink : ''; } r.numE.textContent = r.n ? `+${r.n}` : ''; r.wide = Math.ceil(r.e.offsetWidth / this.ui.u); }
  update(dt) {
    const ui = this.ui, away = ui.busy || !!ui.state.chart || ui.tally.on; if (this._a !== away) { this._a = away; this.root.classList.toggle('away', away); } if (away && ui.tally.on) { if (this.L.length || this.q.length) this.clear(); return; }
    const glass = ui.touchscreen, most = glass ? (ui.tall ? 4 : 3) : 6, side = glass && !ui.tall, foot = side ? Math.ceil(170 / ui.u) : glass ? ui.H * 0.4 : 12, right = side ? Math.ceil(126 / ui.u) : 12; this.t -= dt;      // on a phone lying down it stands beside the round buttons
    if (this.q.length && this.t <= 0 && !away) { const r = this.q.shift(); r.e = el('div', 'frow', this.root); const w = el('span', 'fw', r.e); r.nameE = el('b', '', w); const l = el('span', 'fl', w); r.rareE = el('em', '', l); r.subE = el('em', '', l); r.numE = el('u', '', r.e); r.tint = tintOf(r.item); this._words(r); this.L.push(r); this.t = GAP; if (this.L.length > most) { const o = this.L.find((x) => x.t < STAY); if (o) o.t = STAY; } ui.bus.emit('gained', { n: this.L.length }); }
    let at = 0; for (let i = this.L.length - 1; i >= 0; i--) {
      const r = this.L[i]; if (!away) r.t += dt; const out = r.t > STAY; r.x = ease(r.x, out ? 1.1 : 0, out ? 7 : 12, dt); r.y = r.placed ? ease(r.y, at, 14, dt) : at; r.placed = true; r.bump = Math.max(0, r.bump - dt * 2.6); r.spin += dt * (0.9 + r.bump * 5); if (!out) at += HIGH + 3; if (out && r.x > 1.02) { r.e.remove(); this.L.splice(i, 1); continue; }
      const u = ui.u, end = ui.W - right + r.x * 30, y = ui.H - foot - HIGH - r.y, see = Math.max(0, 1 - r.x), wide = r.wide + 30; r.e.style.transform = `translate(calc(var(--u) * ${(end - r.wide).toFixed(2)}), calc(var(--u) * ${y.toFixed(2)}))`; r.e.style.opacity = see.toFixed(2); r.numE.style.transform = r.bump > 0 ? `scale(${(1 + r.bump * r.bump * 0.3).toFixed(3)})` : ''; if (away) continue;
      ui.show?.plate(ui.left + (end - wide) * u, y * u, wide * u, HIGH * u, see, r.tint, r.bump); if (r.item) ui.show?.put(pieceOf(r.item), { x: ui.left + (end - HIGH / 2) * u, y: (y + HIGH / 2) * u, size: (25 + r.bump * 7) * u, spin: r.spin, hot: r.bump * 0.6, a: see });
    }
  }
}
