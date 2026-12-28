// The cooker, where potions are made. ui.open('cook', { items (what can go in), belt [{ potion, n } | null x2], stock [{ potion, n }], brew({ plant, beast, stone }) -> potion, onBrew(items, slot), onPut(slot, key), onCoffee() })
// Left what one carries, each with the sign of what it brings; in the middle the pressure glass and its three places, one for each sort; right what comes of it, and the two places at the belt.
import { el, clear, button, key } from './dom.js';
import { footing } from './frame.js';
import { Grid } from './grid.js';
import { Pix, canvas, srgb, size } from './pix.js';
import { effectMark, bottleIcon } from './potion-signs.js';
import { nameOfItem, cap } from './text.js';
import { slotOf, effectOf, strengthOf, longer, gives, rare, richOf, LIMIT, COFFEE } from '../craft/potion.js';
import { clamp, smooth } from '../core/math.js';
import { hash2, unit } from '../core/hash.js';

const W = 57, H = 71, BARE = [34, 60, 72], RIM = [150, 160, 172], DARK = [58, 66, 78], LOW = [30, 36, 46], PLACES = ['plant', 'beast', 'stone'], WORD = { plant: 'plant', beast: 'creature', stone: 'mineral' };
const clock = (s) => (s < 100 ? `${Math.round(s)} seconds` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} minutes`);
const lift = (c) => srgb(c.map((x) => Math.min(1, x * 0.8 + 0.04)));
// what one thing brings to a potion, in words
const brings = (it) => { const s = slotOf(it); return s === 'plant' ? gives(effectOf(it), 1, richOf(it)) : s === 'beast' ? `Makes a potion ${strengthOf(it) > 1 ? 'much ' : ''}stronger` : `Makes a potion last ${Math.round(longer(it) * 100)}% longer`; };
const sortOf = (it) => (it.beast ? 'Piece of a creature' : it.grade ? `Strange fruit of level ${it.grade}, the strongest` : rare(it) ? 'Cave plant, stronger' : it.kind === 'fish' ? 'Fish' : it.kind === 'metal' ? 'Metal' : it.kind === 'crystal' ? 'Crystal' : it.kind === 'stone' ? 'Stone' : 'Plant');
const signOf = (it, k = 1) => { const s = slotOf(it); if (s === 'plant') return effectMark(effectOf(it), k); const P = new Pix(9), n = s === 'beast' ? strengthOf(it) : Math.round(longer(it) * 10), c = s === 'beast' ? [226, 120, 100] : [150, 200, 255]; if (s === 'beast') for (let i = 0; i < n; i++) for (let y = 0; y < 4; y++) for (let x = 0; x <= y; x++) { P.set(4 - x, y + i * 4, c); P.set(4 + x, y + i * 4, c); } else for (let i = 0; i < n; i++) for (let y = 0; y < 5; y++) P.set(i * 2, 2 + y, c); const e = P.canvas(); e.classList.add('mark'); return e; };
const GROUPS = { plant: ['Plants and fish', 'decide what it does'], beast: ['Pieces of creatures', 'make it stronger'], stone: ['Minerals', 'make it last longer'] }, NONE = { plant: 'Pick plants outside, or catch fish.', beast: 'Creatures leave them when you win.', stone: 'Cut stones, metal and crystals.' };
export class Cook {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.in = { plant: null, beast: null, stone: null }; for (const p of PLACES) if (d.items.includes(keep?.in?.[p])) this.in[p] = keep.in[p]; this.slot = keep?.slot ?? (d.belt[0] && !d.belt[1] ? 1 : 0); this.made = keep?.made || null; this.k = 0; this.busy = 0; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Cooker'); const h = el('header', 'top', r); el('h2', 'title', h, 'Cooker'); const body = el('div', 'body cooker', r), left = el('div', 'cleft', body), mid = el('div', 'cmid', body); this.right = el('div', 'cright', body);
    // one heap for each sort, each with what it is good for. A click, a tap or E puts a thing in; its place under the glass gives it back
    const cols = this.cols = ui.tall ? Math.floor((ui.W - 24) / 30) : ui.W < 620 ? 5 : 6, room = Math.max(1, Math.min(3, Math.floor((ui.H - (ui.tall ? 420 : 210)) / 30))); this.grids = PLACES.map((p) => {
      const L = d.items.filter((x) => slotOf(x) === p), g = el('div', 'cgroup', left), t = el('div', 'cgname', g); el('b', '', t, GROUPS[p][0]); el('span', '', t, GROUPS[p][1]); const none = el('p', 'cnothing', g, NONE[p]); none.hidden = L.length > 0;
      const G = new Grid(ui, g, { cols, rows: Math.min(p === 'plant' ? room : 1, Math.max(1, Math.ceil(L.length / cols))), cell: 30, quick: true, items: L, empties: false, draw: (it) => { const s = el('span', 'withmark'); s.append(ui.icon(it), signOf(it)); return s; }, label: nameOfItem, count: (it) => it.count, onChoose: (it) => this.put(it), onSelect: (it) => this.about(it), onHover: (it) => this.about(it || this.last) }); G.none = none; G.p = p; return G;
    });
    this.line = el('div', 'cinfo', left); this.cv = size(canvas(W, H), ui.tall || ui.H < 330 ? 1 : 2); mid.append(this.cv); this.P = new Pix(W, H); this.slots = el('div', 'cslots', mid); footing(ui, r, d.items.length && !ui.touchscreen ? [['E', 'put in']] : []); this.change(); this.about(this.grids.find((g) => g.item)?.item);
  }
  dark = (x, y) => 0.9 - 0.18 * Math.max(0, 1 - Math.hypot((x - 0.5) * 2.2, (y - 0.5) * 1.3) * 2) + 0.05 * Math.abs(y - 0.5);
  keep() { return { in: this.in, slot: this.slot, made: this.made }; } move(d) { return this.grids.some((g) => g.move(d)); }
  // what this is: its picture, its name, what sort of thing, what it brings
  about(it) {
    if (!it) { this.line.hidden = true; return; } this.last = it; if (this.told === it && this.toldN === it.count) return; this.told = it; this.toldN = it.count; this.line.hidden = false; clear(this.line).append(this.ui.icon(it)); const w = el('div', '', this.line); el('b', '', w, cap(nameOfItem(it))); el('span', '', w, `${sortOf(it)}, you have ${it.count || 1}`); const e = el('p', '', w); e.append(signOf(it)); el('span', '', e, brings(it));
  }
  // into its own place; what was there goes back to the heap
  put(it) { const p = slotOf(it); if (this.busy || !p) return; this.about(it); this.made = null; this.in[p] = it; this.k = 0; this.fresh = p; this.ui.bus.emit('mix', { kind: it.kind, tone: it.tone, step: PLACES.filter((x) => this.in[x]).length }); this.change(); }
  take(p) { if (this.busy) return; this.in[p] = null; this.made = null; this.ui.pick(); this.change(); }
  change() {
    const ui = this.ui, d = this.d, I = this.in, m = this.potion = d.brew(I), r = clear(this.right); for (const g of this.grids) for (const c of g.cells) { const it = g.o.items[c._i], on = I[g.p] === it; c.classList.toggle('put', on); const q = c.querySelector('.n'); if (q) { const n = (it.count || 1) - (on ? 1 : 0); q.textContent = n > 1 ? String(n) : ''; } }
    clear(this.slots); for (const p of PLACES) { const it = I[p], w = el('div', 'cplace', this.slots), b = button(w, `slot ${it ? 'full' : ''} ${this.fresh === p ? 'fresh' : ''}`, null, () => this.take(p)); b.disabled = !it; el('i', '', b); if (it) b.append(ui.icon(it)); b.setAttribute('aria-label', it ? `take out ${nameOfItem(it)}` : `empty: ${WORD[p]}`); if (it) b.title = 'Take it out'; el('span', it ? 'on' : '', w, WORD[p]); } this.fresh = null;
    const made = this.made; if (made) { const o = el('div', 'cmade', r); o.append(bottleIcon(made.id)); el('span', '', o, `Done. ${ui.touchscreen ? 'Tap the bottle outside' : `Press ${'XZ'[made.slot]} outside`} to drink it.`); }
    if (m) { const h = el('h3', 'cname', r); h.append(bottleIcon(m.id)); el('span', '', h, cap(m.name)); el('p', 'cdoes', r, gives(m.id, m.k, m.rich)); el('p', 'from', r, `Lasts ${clock(m.secs)}`); if (!I.beast) el('p', 'from', r, 'Add a piece of a creature: stronger'); if (!I.stone) el('p', 'from', r, 'Add a mineral: lasts longer'); }
    else if (!made || I.beast || I.stone) { const o = el('ol', 'csteps', r); [`${ui.touchscreen ? 'Tap' : 'Click'} a plant or a fish. It decides what the potion does.`, 'Add a piece of a creature and a mineral, if you have them.', 'Brew.'].forEach((t, i) => el('li', i === 0 ? 'now' : '', o, t)); }
    // the two places at the belt: the chosen one is where the next goes
    el('p', 'from ckeyline', r, ui.touchscreen ? 'Where the bottles go' : 'The key you will drink it with'); const belt = el('div', 'cbelt', r); [0, 1].forEach((i) => { const x = d.belt[i], b = button(belt, `cbottle ${i === this.slot ? 'on' : ''}`, null, () => { this.slot = i; ui.pick(); this.change(); }); if (!ui.touchscreen) key(b, 'XZ'[i]); if (x) b.append(bottleIcon(x.potion.id)); el('span', '', b, x ? `${x.n} of ${LIMIT}` : 'empty'); if (x) b.title = `${cap(x.potion.name)}: ${gives(x.potion.id, x.potion.k, x.potion.rich)}`; b.setAttribute('aria-label', x ? `place ${i + 1}: ${x.potion.name}, ${x.n}` : `place ${i + 1}: empty`); b.setAttribute('aria-pressed', String(i === this.slot)); });
    if (d.stock.length) { el('p', 'from', r, 'More bottles, kept in the ship'); const s = el('div', 'cstock', r); for (const x of d.stock.slice(0, 12)) { const b = button(s, 'cbottle small', null, () => { ui.pick(); d.onPut?.(this.slot, x.potion.key); }); b.append(bottleIcon(x.potion.id)); el('span', '', b, String(x.n)); b.title = `${cap(x.potion.name)}: ${gives(x.potion.id, x.potion.k, x.potion.rich)}`; b.setAttribute('aria-label', `take ${x.potion.name}`); } }
    const a = el('div', 'acts', r); if (m) this.go = button(a, 'act main cbrew', `Brew ${LIMIT} bottles`, () => this.start()); button(a, 'act', `Coffee: ${gives(COFFEE.id, COFFEE.k).toLowerCase()}, 2 minutes`, () => { ui.pick(); this.d.onCoffee?.(); }); this.tint = m ? lift(m.tint) : BARE;
  }
  start() { if (this.busy || !this.potion) return; this.busy = 0.001; this.ui.pick(); for (const b of this.right.querySelectorAll('button')) b.disabled = true; }
  update(dt, t) {
    this.k = Math.min(1, this.k + dt * 1.5); if (this.busy) { this.busy += dt; if (this.busy > (this.ui.calm ? 0.3 : 1.2)) { this.busy = 0; const I = this.in, m = this.potion, slot = this.slot; this.in = { plant: null, beast: null, stone: null }; this.made = m && { id: m.id, slot }; this.d.onBrew?.(I, slot); return; } } const f = Math.floor(t * 20); if (f === this.f) return; this.f = f; const P = this.P.clear(), n = PLACES.filter((p) => this.in[p]).length, hot = clamp(this.busy / 0.9, 0, 1), c = this.tint || BARE, x0 = 13, x1 = 43, top = 14, foot = 56, level = foot - (n ? 9 + n * 8 : 5) - Math.round(hot * 3), calm = this.ui.calm ? 0 : t;
    for (let y = top; y <= foot; y++) for (let x = x0; x <= x1; x++) { const e = Math.min(x - x0, x1 - x), surf = level + Math.round(Math.sin(x * 0.5 + calm * (2 + hot * 9)) * (0.6 + hot)); if (e === 0) { P.set(x, y, RIM, 0.8); continue; } if (y >= surf) { const d = 0.45 + 0.4 * smooth(foot, level, y) + (y === surf ? 0.35 : 0) + hot * 0.3 - (e < 4 ? 0.12 : 0); P.set(x, y, c.map((v) => Math.min(255, v * d + hot * 40))); } else if (x === x0 + 4 && y > top + 3 && y < top + 20) P.set(x, y, RIM, 0.35); else P.set(x, y, LOW, 0.55); }
    if (n) for (let i = 0, m = 5 + Math.round(hot * 26); i < m; i++) { const s = hash2(i, 77), q = (calm * (0.25 + 0.5 * unit(s) + hot * 1.4) + unit(hash2(s, 1))) % 1, y = Math.round(foot - 2 - q * (foot - level - 3)), x = x0 + 3 + Math.floor(unit(hash2(s, 2)) * (x1 - x0 - 6)); P.set(x, y, [255, 246, 226], 0.35 + 0.4 * q); }
    for (const [y, h, w] of [[8, 6, 34], [4, 4, 22], [57, 5, 34], [62, 4, 40]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = Math.round(28 - w / 2) + i; P.set(x, y + j, j === 0 ? RIM : i < 2 || i > w - 3 ? DARK : [86, 96, 110]); } for (let i = 0; i < 3; i++) for (let q = 0; q < 4; q++) P.set(19 + i * 7 + q, 59, i < n ? [255, 196, 112] : [40, 46, 56]); if (hot > 0) for (let i = 0; i < 18; i++) { const q = (t * 1.3 + i / 18) % 1; P.set(28 + Math.round(Math.sin(i * 7 + t * 2) * 3 * q + (i % 3 - 1)), Math.round(4 - q * 4), [220, 226, 230], (1 - q) * hot); }
    P.into(this.cv);
  }
  refresh(d) { d = this.d = { ...this.d, ...d }; for (const p of PLACES) if (!d.items.includes(this.in[p])) this.in[p] = null; for (const g of this.grids) { const L = d.items.filter((x) => slotOf(x) === g.p); g.update(L); g.none.hidden = L.length > 0; } this.change(); }
}
