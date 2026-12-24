// The cooker. ui.open('cook', { items (what can go in), meal: at work now or null, onCook(items), onCoffee() })
// Left what one carries, each with the sign of the one thing it does; in the middle the pressure glass; right what the meal will do, in words and numbers.
import { el, clear, button } from './dom.js';
import { footing } from './frame.js';
import { Grid } from './grid.js';
import { Pix, canvas, srgb, size } from './pix.js';
import { propMark } from './signs.js';
import { nameOfItem, cap } from './text.js';
import { cook, effectOf, gives, COFFEE } from '../craft/cook.js';
import { clamp, smooth } from '../core/math.js';
import { hash2, unit } from '../core/hash.js';

const W = 57, H = 71, MAX = 3, BARE = [34, 60, 72], RIM = [150, 160, 172], DARK = [58, 66, 78], LOW = [30, 36, 46];
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lift = (c) => srgb(c.map((x) => Math.min(1, x * 1.2 + 0.05)));
export class Cook {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.in = (keep?.in || []).filter((x) => d.items.includes(x)); this.k = 0; this.busy = 0; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Cooker'); const h = el('header', 'top', r); el('h2', 'title', h, 'Cooker'); const body = el('div', 'body cooker', r), left = el('div', 'cleft', body), mid = el('div', 'cmid', body); this.right = el('div', 'cright', body);
    const cols = ui.tall ? Math.floor((ui.W - 24) / 34) : ui.W < 620 ? 4 : 5; this.grid = new Grid(ui, left, { cols, rows: Math.min(ui.tall ? 3 : Math.min(6, Math.floor((ui.H - 96) / 34)), Math.max(1, Math.ceil(d.items.length / cols))), cell: 34, quick: true, items: d.items, draw: (it) => { const s = el('span', 'withmark'); s.append(ui.icon(it), propMark(effectOf(it))); return s; }, label: nameOfItem, count: (it) => (it.count || 1) - this.used(it), dim: (it) => (it.count || 1) <= this.used(it), onSelect: (it) => this.about(it), onChoose: (it) => this.put(it) }); if (!d.items.length) el('p', 'empty', left, 'Pick plants or catch fish to cook them');
    this.line = el('div', 'about', left); this.cv = size(canvas(W, H), ui.tall || ui.H < 330 ? 1 : 2); mid.append(this.cv); this.P = new Pix(W, H); this.slots = el('div', 'cslots', mid); footing(ui, r, d.items.length ? [['E', 'add']] : []); this.change(); this.about(this.grid.item);
  }
  dark = (x, y) => 0.9 - 0.18 * Math.max(0, 1 - Math.hypot((x - 0.5) * 2.2, (y - 0.5) * 1.3) * 2) + 0.05 * Math.abs(y - 0.5);
  keep() { return { in: this.in }; } move(d) { return this.grid.move(d); }
  used(it) { return this.in.filter((x) => x === it).length; }
  about(it) { clear(this.line); if (!it) return; el('b', '', this.line, cap(nameOfItem(it))); el('span', '', this.line, gives({ prop: effectOf(it), k: 1 })); if (it.kind === 'fish') el('span', '', this.line, 'Meal lasts longer'); }
  put(it) { if (this.busy || !it) return; if (this.in.length >= MAX || (it.count || 1) <= this.used(it)) { this.ui.bus.emit('ui-no', {}); return; } this.in.push(it); this.k = 0; this.ui.bus.emit('mix', { kind: it.kind, tone: it.tone, step: this.in.length }); this.change(); }
  take(i) { if (this.busy) return; this.in.splice(i, 1); this.ui.pick(); this.change(); }
  change() {
    const ui = this.ui, m = this.meal = (this.d.cook || cook)(this.in), r = clear(this.right); for (const c of this.grid.cells) { const it = this.grid.o.items[c._i], n = (it.count || 1) - this.used(it); c.classList.toggle('dim', n <= 0); const q = c.querySelector('.n'); if (q) q.textContent = n > 1 ? String(n) : ''; }
    clear(this.slots); for (let i = 0; i < MAX; i++) { const it = this.in[i], b = button(this.slots, `slot ${it ? 'full' : ''}`, null, () => this.take(i)); b.disabled = !it; el('i', '', b); if (it) b.append(ui.icon(it)); b.setAttribute('aria-label', it ? `take out ${nameOfItem(it)}` : 'empty'); }
    const does = (parent, x) => { const l = el('ul', 'does', parent); for (const e of x.effects) { const li = el('li', '', l); li.append(propMark(e.prop, 18)); el('span', '', li, gives(e, x.rich)); } return l; };
    if (m) { el('h3', '', r, cap(m.name)); does(r, m); el('div', 'from', r, `Lasts ${clock(m.secs)}`); } else el('p', 'from', r, 'Up to three things. The same effect twice is twice as strong.');
    const now = this.d.meal; if (now) el('p', 'from', r, `Replaces ${now.name}, ${clock(now.left)} left`); const a = el('div', 'acts', r); if (m) this.go = button(a, 'act main', 'Cook and eat', () => this.start()); button(a, 'act', `Coffee: ${gives(COFFEE.effects[0]).toLowerCase()}, ${clock(COFFEE.secs)}`, () => { ui.pick(); this.d.onCoffee?.(); }); this.tint = m ? lift(m.tint) : BARE;
  }
  start() { if (this.busy || !this.meal) return; this.busy = 0.001; this.ui.pick(); for (const b of this.right.querySelectorAll('button')) b.disabled = true; }
  update(dt, t) {
    this.k = Math.min(1, this.k + dt * 1.5); if (this.busy) { this.busy += dt; if (this.busy > (this.ui.calm ? 0.3 : 1.7)) { this.busy = 0; const L = this.in; this.in = []; this.d.onCook?.(L); return; } } const f = Math.floor(t * 20); if (f === this.f) return; this.f = f; const P = this.P.clear(), n = this.in.length, hot = clamp(this.busy / 1.2, 0, 1), c = this.tint || BARE, x0 = 13, x1 = 43, top = 14, foot = 56, level = foot - (n ? 9 + n * 8 : 5) - Math.round(hot * 3), calm = this.ui.calm ? 0 : t;
    for (let y = top; y <= foot; y++) for (let x = x0; x <= x1; x++) { const e = Math.min(x - x0, x1 - x), surf = level + Math.round(Math.sin(x * 0.5 + calm * (2 + hot * 9)) * (0.6 + hot)); if (e === 0) { P.set(x, y, RIM, 0.8); continue; } if (y >= surf) { const d = 0.45 + 0.4 * smooth(foot, level, y) + (y === surf ? 0.35 : 0) + hot * 0.3 - (e < 4 ? 0.12 : 0); P.set(x, y, c.map((v) => Math.min(255, v * d + hot * 40))); } else if (x === x0 + 4 && y > top + 3 && y < top + 20) P.set(x, y, RIM, 0.35); else P.set(x, y, LOW, 0.55); }
    if (n) for (let i = 0, m = 5 + Math.round(hot * 26); i < m; i++) { const s = hash2(i, 77), q = (calm * (0.25 + 0.5 * unit(s) + hot * 1.4) + unit(hash2(s, 1))) % 1, y = Math.round(foot - 2 - q * (foot - level - 3)), x = x0 + 3 + Math.floor(unit(hash2(s, 2)) * (x1 - x0 - 6)); P.set(x, y, [255, 246, 226], 0.35 + 0.4 * q); }
    for (const [y, h, w] of [[8, 6, 34], [4, 4, 22], [57, 5, 34], [62, 4, 40]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = Math.round(28 - w / 2) + i; P.set(x, y + j, j === 0 ? RIM : i < 2 || i > w - 3 ? DARK : [86, 96, 110]); } for (let i = 0; i < 3; i++) for (let q = 0; q < 4; q++) P.set(19 + i * 7 + q, 59, i < n ? [255, 196, 112] : [40, 46, 56]); if (hot > 0) for (let i = 0; i < 18; i++) { const q = (t * 1.3 + i / 18) % 1; P.set(28 + Math.round(Math.sin(i * 7 + t * 2) * 3 * q + (i % 3 - 1)), Math.round(4 - q * 4), [220, 226, 230], (1 - q) * hot); }
    P.into(this.cv);
  }
  refresh(d) { this.d = d; this.in = this.in.filter((x) => d.items.includes(x)); this.grid.update(d.items); this.change(); }
}
