// The end of a trip. Home: the picture dims, what one has brought rises piece by piece, is counted, and drops away into store; one can walk on meanwhile, and any key hurries it.
// Fallen: all is black, and on it stands what was carried; half of each burns away. That one waits until it has been read.
//   tally.show({ kind: 'home' | 'lost', rows: [{ item, n, fresh, left }], won: [{ kind: 'form' | 'look', name, .. }], t: seconds out, kills, where: 'ship' | 'base' })      next(): hurry, then close
//   on: is one up      holds: does it hold the game      told by the bus: tally { what: 'rise' | 'burn' | 'drop' | 'still', i, fresh, kind }
import { el, clear, key, Grain } from './dom.js';
import { cap, nameOfItem } from './text.js';
import { pieceOf } from '../craft/pieces.js';

const CELL = 74, TALL = 92, c1 = (v) => Math.max(0, Math.min(1, v)), back = (k) => { const q = k - 1; return 1 + 2.4 * q * q * q + 1.4 * q * q; }, plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
const lasted = (t) => (t < 60 ? plural(Math.max(1, Math.round(t)), 'second') : t < 3600 ? plural(Math.round(t / 60), 'minute') : `${Math.floor(t / 3600)} h ${Math.round(t % 3600 / 60)} min`);
export class Tally {
  constructor(ui) { this.ui = ui; this.root = el('div', 'tally', ui.root); this.root.setAttribute('role', 'status'); this.head = new Grain(this.root, 'thead'); this.sub = el('div', 'tsub', this.root); this.body = el('div', 'tcells', this.root); this.more = el('div', 'tmoreof', this.root); this.foot = el('div', 'tfoot', this.root); this.d = null; this.root.addEventListener('pointerdown', () => this.next()); }
  get on() { return !!this.d; }
  get holds() { return this.d?.kind === 'lost'; }
  show(d) {
    const ui = this.ui, lost = d.kind === 'lost', C = [...(d.won || []).map((w) => ({ item: w, name: w.name, sub: w.kind === 'form' ? 'New form' : w.kind === 'module' ? 'Module' : w.kind === 'head' ? 'Weapon head' : 'New appearance', fresh: true })), ...[...d.rows].sort((a, b) => (b.fresh ? 1 : 0) - (a.fresh ? 1 : 0) || b.n - a.n).map((r) => ({ item: r.item, name: nameOfItem(r.item), n: r.n, left: r.left, fresh: r.fresh }))];
    this.d = d; this.t = 0; this.out = -1; this.fast = 1; this.lost = lost; const cols = Math.max(3, Math.min(ui.tall ? 3 : 7, Math.floor((ui.W - 24) / CELL))), rows = ui.tall ? 4 : 2, most = cols * rows; this.C = C.slice(0, most); const rest = C.length - this.C.length;
    this.head.set(lost ? 'You died' : d.where === 'base' ? 'Safe in the base' : 'Safe in the ship').show(0); this.sub.textContent = `${lasted(d.t || 0)} out${d.kills ? `, ${d.kills} killed` : ''}`; clear(this.body); this.more.textContent = rest > 0 ? `and ${rest} more` : lost && !C.length ? 'Nothing was lost' : d.next || ''; clear(this.foot); if (lost) { key(this.foot, ui.input?.last === 'pad' ? 'X' : ui.touchscreen ? 'tap' : 'E'); el('span', '', this.foot, 'wake up in the ship'); }
    const n = this.C.length, lines = Math.ceil(n / cols), high = lines * TALL, top = this.top = Math.round(Math.max(68, ui.H * (lost ? 0.47 : 0.44) - high / 2 + 16)); this.C.forEach((c, i) => { const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols); c.x = ui.W / 2 + (i % cols - (inRow - 1) / 2) * CELL; c.y = top + row * TALL; c.at = 0; c.e = el('div', 'tcell', this.body); c.e.style.left = `calc(var(--u) * ${Math.round(c.x - CELL / 2)})`; c.e.style.top = `calc(var(--u) * ${Math.round(c.y + 46)})`; c.num = el('b', c.n ? (lost ? 'bad' : '') : 'good', c.e, c.n ? (lost ? `${c.n + c.left}` : `+${c.n}`) : ''); c.num.hidden = !c.n; el('span', '', c.e, cap(c.name)); c.s = el('i', c.fresh && !lost ? 'good' : '', c.e, c.sub || (lost ? '' : c.fresh ? 'New' : '')); c.up = c.burn = c.fell = false; c.spin = i * 0.7; });
    let t = lost ? 0.9 : 0.35; const step = Math.min(lost ? 0.12 : 0.17, 1.7 / Math.max(1, n)); for (const c of this.C) { c.at = t; t += step + (c.fresh && !lost ? step * 0.6 : 0); } this.ready = t + 0.35; this.burnt = this.ready + (lost && n ? 0.35 + Math.min(0.7, n * 0.06) + 0.9 : 0); this.end = lost ? 1e9 : this.ready + 1.5 + Math.min(1.4, n * 0.16);
    this.head.cv.style.top = `calc(var(--u) * ${top - 62})`; this.sub.style.top = `calc(var(--u) * ${top - 25})`; this.more.style.top = `calc(var(--u) * ${top + Math.max(high, 20) + 4})`; this.foot.style.top = `calc(var(--u) * ${top + Math.max(high, 20) + 24})`; this.root.classList.toggle('lost', lost); this.root.classList.add('on'); ui.root.classList.add('tallied');
  }
  next() { if (!this.d || this.t < 0.5) return; if (this.lost && this.t < this.burnt) { this.fast = 7; return; } if (this.out < 0) this.out = 0; }
  _close() { this.d = null; this.C = []; this.root.classList.remove('on', 'lost'); this.ui.root.classList.remove('tallied'); clear(this.body); }
  update(dt) {
    const ui = this.ui, d = this.d; if (!d) return; if (this.fast > 1 && this.t > this.burnt) this.fast = 1; this.t += dt * this.fast; const t = this.t, lost = this.lost, n = this.C.length, say = (what, o = {}) => ui.bus.emit('tally', { what, kind: d.kind, ...o }); if (!lost && ui.win) { this._close(); return; } if (this.out < 0 && t > this.end) this.out = 0; if (this.out >= 0) this.out += dt;
    const gone = this.out < 0 ? 0 : this.out, last = lost ? 0.5 : 0.3 + n * 0.045 + 0.3, fade = 1 - c1((gone - (lost ? 0 : last - 0.35)) / 0.45), into = c1(t / 0.35); if (ui.show) ui.show.dim = lost ? 1 : 0.62 * into * into * fade; this.head.show(c1((t - 0.15) / 0.5) * fade); const soft = c1((t - 0.5) / 0.4) * fade; this.sub.style.opacity = soft; this.more.style.opacity = c1((t - this.ready + 0.3) / 0.3) * fade; this.foot.style.opacity = lost ? c1((t - this.burnt) / 0.4) * fade : 0;
    this.C.forEach((c, i) => {
      const k = c1((t - c.at) / 0.42), burn = lost ? c1((t - this.ready - 0.3 - i * 0.06) / 0.95) : 0, f = !lost && gone > 0 ? c1((gone - i * 0.045) / 0.32) : 0; if (k > 0 && !c.up) { c.up = true; say('rise', { i, fresh: c.fresh }); } if (burn > 0 && !c.burn) { c.burn = true; say('burn', { i }); } if (f > 0 && !c.fell) { c.fell = true; say('drop', { i, n }); }
      if (lost) { const q = Math.round(c.n * burn), tx = q > 0 ? `-${q}` : `${c.n + c.left}`; if (c.num.textContent !== tx) c.num.textContent = tx; const s = burn >= 1 ? `${c.left} left` : ''; if (c.s.textContent !== s) c.s.textContent = s; c.num.classList.toggle('bad', q > 0); } c.e.style.opacity = c1((k - 0.4) / 0.5) * (1 - f) * (lost ? fade : 1); c.spin += dt * (0.75 + (1 - k) * 7); if (k <= 0 || f >= 1) return; const r = back(k);
      ui.show?.put(pieceOf(c.item), { x: ui.left + c.x * ui.u, y: (c.y + 21 + (1 - k) * (1 - k) * 60 + f * f * 70 + Math.sin(t * 1.6 + i) * 1.2) * ui.u, size: 58 * ui.u * (0.35 + 0.65 * r) * (1 - 0.8 * f * f), spin: c.spin, a: c1(k * 2.5) * (1 - f * f) * (lost ? fade : 1), hot: c.fresh && !lost ? Math.max(0, 1 - (t - c.at) / 0.8) : Math.max(0, 0.55 - (t - c.at) / 0.6), gone: burn * 0.52 });
    });
    if (this.out >= 0 && gone > last + (lost ? 0 : 0.1)) this._close();
  }
}
