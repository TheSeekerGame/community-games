// The pot: any three things make a potion. Two alike make one of their own heap, and the third says which; what is known stands as a sign over the heap that would complete it.
//   ui.open('pot'), given by game/potions.js kitchen(): { craft, items, belt [{ potion, n } | null x2], stock [{ potion, n }], bottles: how many one brew makes, brew([item x3]) -> potion, onBrew([item x3]) -> potion | null, onPut(place, key), onCoffee() }
// Arrows and E, or 1 to 7: into the pot. Backspace: the last one out again. Space: make it.
import { el, button, key, clear } from './dom.js';
import { Page, three, fit, sign, star, pile, FLASK } from './panes.js';
import { thingArt, goodArt } from './art.js';
import { effectMark, bottleIcon, inkOf } from './potion-signs.js';
import { css } from './pix.js';
import { cap, nameOfItem } from './text.js';
import { EFFECTS, IDS, POT, FAMILY, mix, keyOf, slotOf } from '../craft/potion.js';
import { HEAPS, star as better } from '../craft/heaps.js';

const SPOT = [[0.15, 0.25], [0.5, 0.12], [0.85, 0.25]], MOUTH = [0.5, 0.53], WATER = [120, 170, 180], n1 = (x) => x.count || 1;
const NONE = { craft: { mixes: {}, level: () => 0 }, items: [], belt: [null, null], stock: [], bottles: 3 };          // opened without data: an empty pot
export class Pot extends Page {
  constructor(ui, d, kept) { super(ui, d, 'pot'); Object.assign(this, { in: [], made: null, want: null, soup: WATER, boil: 0, busy: false }, kept); this.found = el('p', 'found19', this.root); const b = el('div', 'brew', this.body); this.kettle = el('div', 'kettle', b); this.cv = el('canvas', 'px', this.kettle); this.says = el('div', 'says', b); this.cols = el('div', 'cols', this.body); this.refresh(d); }
  keep() { return this.busy ? {} : { in: this.in, made: this.made, want: this.want, soup: this.soup }; }
  dispose() { this.gone = true; }
  key(c) { const i = /^Digit[1-7]$/.test(c) ? Number(c[5]) - 1 : -1; if (i >= 0) this.L[i] && this.add(this.L[i]); else if (c === 'Backspace' && this.in.length) this.out(this.in.length - 1); else return false; return true; }
  main = () => { this.root.querySelector('.says .main, .says .again')?.click(); };
  // ---- what there is
  left(it) { return n1(it) - this.in.filter((x) => x === it).length; }
  of(h, rare) { return this.d.items.filter((x) => slotOf(x) === h && better(x) === rare && this.left(x) > 0).sort((a, b) => n1(b) - n1(a)); }
  knows(id) { return Object.keys(this.d.craft.mixes).filter((k) => mix(k.split('+')) === id); }
  // the first way to it one can pay for -> the things themselves, null where one lacks
  way(keys) { const W = keys.map((k) => { const T = []; for (const h of k.split('+')) T.push(this.of(h, false).find((x) => this.left(x) > T.filter((y) => y === x).length) || h); return T; }); return W.find((T) => T.every((x) => x.kind)) || W[0]; }
  // ---- in and out
  add(h, rare = false) { if (this.busy || this.in.length > 2) return; this.made = this.want = null; const L = this.of(h, rare); if (!L.length) return this.ui.bus.emit('ui-no', {}); this.in.push(L[this.in.length % L.length]); this.ui.bus.emit('pot-in', { i: this.in.length }); this.draw(); }
  out(i) { if (this.busy || !this.in[i]) return; this.made = this.want = null; this.in.splice(i, 1); this.ui.pick(); this.draw(); }
  fill(id, keys) { if (this.busy) return; this.in = []; this.made = null; const T = this.way(keys), miss = T.filter((x) => !x.kind); this.in = T.filter((x) => x.kind); this.want = miss.length ? { id, miss } : null; this.ui.bus.emit('pot-in', { i: this.in.length }); this.draw(); }
  make() {
    if (this.busy || this.in.length < 3) return; this.busy = true; const L = this.in, K = L.map(slotOf), id = mix(K), fresh = !this.knows(id).length, wait = (s, f) => setTimeout(() => this.gone || f(), s * 1000); this.root.classList.add('brewing'); this.ui.bus.emit('pot-boil', {});
    wait(0.65, () => { this.soup = inkOf(id); this.boil = 1; }); wait(1.55, () => { this.busy = false; this.in = []; this.root.classList.remove('brewing'); const p = this.d.onBrew(L); this.made = p && { p, fresh, keys: [keyOf(K)] }; this.ui.refresh(); });
  }
  refresh(d) { d = this.d = { ...NONE, ...d }; this.in = this.in.filter((x) => d.items.includes(x)); const f = clear(this.found); el('b', '', f, `${IDS.filter((p) => this.knows(p).length).length} of ${IDS.length}`); el('span', '', f, ' potions found'); this.draw(); }
  draw() {
    const { d, ui } = this, on = document.activeElement?.dataset?.k, K = this.kettle, n = this.in.length, big = three(ui, 32, 44, 32); for (const e of [...K.children]) if (e !== this.cv) e.remove(); this.L = POT.filter((h) => d.items.some((x) => slotOf(x) === h) || Object.keys(d.craft.mixes).some((k) => k.includes(h)));
    if (!this.made) SPOT.forEach(([x, y], i) => { const it = this.in[i], lack = this.want?.miss[i - n], b = button(K, `put${it ? ' has2' : ''}${i === n && !lack ? ' nxt' : ''}`, null, () => this.out(i)); b.style.cssText = `left: ${x * 100}%; top: ${y * 100}%; --dx: ${(MOUTH[0] - x) * K.clientWidth}px; --dy: ${(MOUTH[1] - y) * K.clientHeight}px; --d: ${i * 0.13}s`; b.disabled = !it; b.dataset.k = `in${i}`; b.setAttribute('aria-label', it ? `Take out ${nameOfItem(it)}` : 'Empty place'); if (it) { b.append(thingArt(it, big)); if (better(it)) b.append(star()); } else if (lack) { const s = sign(HEAPS[lack].sign, big * 0.6, HEAPS[lack].col); s.style.opacity = 0.4; b.append(s); } });
    this._says(n); this._cols(n); const F = this.root.querySelector(n > 2 || this.made ? '.says .do' : `[data-k="${on || this.L[0]}"]`); (F && !F.disabled ? F : this.root.querySelector('.tile:not(:disabled)'))?.focus({ preventScroll: true });
  }
  _says(n) {
    const { d, ui } = this, S = clear(this.says), m = this.made, K = this.in.map(slotOf), id = n > 2 ? mix(K) : null, sure = id && d.craft.mixes[keyOf(K)], p = (t, c = '') => el('p', c, S, t), title = (q, k) => { const h = el('h1', '', S); h.append(effectMark(q, 2), `${EFFECTS[q].name} potion`); for (let i = 1; i < k; i++) h.append(star(9)); p(`${EFFECTS[q].says}.`); }, meta = (q) => p(`${d.bottles} bottles. Each lasts ${q.secs < 100 ? `${q.secs} seconds` : `${Math.round(q.secs / 60)} minutes`}`, 'aside'), go = (t, c, f) => { const b = button(S, `do ${c}`, t, f); if (!ui.touchscreen) key(b, 'Space'); };
    if (m) { const f = el('div', 'flask3', this.kettle); for (const c of ['l', 'r', 'm']) { const b = thingArt({ kind: 'bottle', seed: 1, tint: EFFECTS[m.p.id].tint, name: m.p.id }, three(ui, 78, 104, 78)); b.classList.add(c); f.append(b); } title(m.p.id, m.p.k); meta(m.p); const at = d.belt.findIndex((b) => b?.potion.id === m.p.id); if (at >= 0 && !ui.touchscreen) p(`Press ${(ui.input?.last === 'pad' ? ['Up', 'R3'] : ['X', 'Z'])[at]} outside to drink it.`); this._carry(m.p.id); if (this.way(m.keys).every((x) => x.kind)) go('Make again', 'again', () => this.fill(m.p.id, m.keys)); }
    else if (this.want) { title(this.want.id, 1); p(`Need more ${[...new Set(this.want.miss)].map((h) => HEAPS[h].name.toLowerCase()).join(' and ')}`, 'lacking'); this._carry(this.want.id); }
    else if (n > 2) { if (sure) { const q = d.brew(this.in); title(id, q.k); meta(q); this._carry(id); } else { el('h1', '', S, 'New mix'); p('Make it to find out what it does.'); p(`You get ${d.bottles} bottles`, 'aside'); } go('Make', 'main', () => this.make()); }
    else { const some = n === 2 && this.L.some((h) => d.craft.mixes[keyOf([...K, h])]); el('h1', '', S, ['Add 3 things', 'Add 2 more', 'Add 1 more'][n]); p(n < 2 ? 'Any 3 things make a potion.' : some ? 'The signs show which potion you get.' : 'You have not tried these yet.'); if (!n) button(S, 'act', 'Drink coffee: walk faster', d.onCoffee); }
  }
  // some of it that is not at the belt: which of the two gives it its place
  _carry(id) { const { belt, stock, onPut } = this.d, s = stock.filter((x) => x.potion.id === id).sort((a, b) => b.potion.k - a.potion.k)[0]; if (!s || belt.some((b) => b?.potion.key === s.potion.key)) return; const r = el('div', 'carry2', this.says); el('span', 'aside', r, belt.every(Boolean) ? 'Swap with' : 'Carry in'); belt.forEach((b, i) => { const q = button(r, '', null, () => { onPut(i, s.potion.key); this.ui.pick(); this.ui.refresh(); }); q.append(b ? bottleIcon(b.potion.id) : sign(FLASK, 15), el('span', '', null, b ? EFFECTS[b.potion.id].name : 'Empty')); }); }
  // the heaps; over each what it would make of two that are in, under it the potions that are its own
  _cols(n) {
    const { d, ui, made: m } = this, C = clear(this.cols), K = this.in.map(slotOf), ask = n === 2 && !this.want; C.style.setProperty('--n', this.L.length); const rares = d.items.some(better), full = n > 2, z = three(ui, 1, 2, 2); C.classList.toggle('rares', rares);
    for (const h of this.L) {
      const c = el('div', 'col', C), a = el('div', 'ask3', c); if (ask) { const L = [...K, h], ok = d.craft.mixes[keyOf(L)], o = el('span', `orb${ok ? '' : ' un'}`, a, ok ? null : '?'); if (ok) { o.append(effectMark(mix(L), z)); o.style.setProperty('--c', css(inkOf(mix(L)))); } }
      const x = el('div', 'box', c), L = this.of(h, false), t = button(x, 'tile', null, () => this.add(h)); t.dataset.k = h; if (h === this.L[0]) t.dataset.first = 1; t.append(pile(L, 35)); el('b', '', t, h === 'enemy' && ui.tall ? 'Enemy' : HEAPS[h].name); el('span', 'n', t, L.reduce((q, i) => q + this.left(i), 0)); t.disabled = !L.length || full;
      if (rares) { const R = this.of(h, true)[0], b = button(x, `rare${R ? '' : ' none'}`, null, () => this.add(h, true)); if (R) { b.append(star(6), thingArt(R, three(ui, 16, 22, 22)), el('span', '', null, this.left(R)), el('em', '', null, 'rare')); b.setAttribute('aria-label', `${cap(nameOfItem(R))}: stronger`); b.disabled = full || this.in.filter(better).length > 1; } }
      const o = el('div', 'own', x); for (const q of FAMILY[h]) { const W = this.knows(q), b = button(o, `pt${m?.fresh && m.p.id === q ? ' lit' : ''}`, null, () => this.fill(q, W)); b.disabled = !W.length; b.dataset.k = q; b.setAttribute('aria-label', W.length ? EFFECTS[q].name : 'Not found yet'); if (!W.length) { b.append(sign(FLASK, 9 * z + 1, '#4a5261', { w: 1.7 })); continue; } b.style.setProperty('--c', css(inkOf(q))); b.append(effectMark(q, z)); b.title = EFFECTS[q].name; const s = [...d.belt, ...d.stock].reduce((v, y) => v + (y?.potion.id === q ? y.n : 0), 0); if (s) el('span', 'n', b, s); }
    }
  }
  // ---- what is in it moves
  update(dt, t) {
    const f = fit(this.cv, this.ui.u); if (!f) return; const { g, w, h } = f, n = Math.round(Math.min(w, h) * 0.7), x = w / 2, y = h - n * 0.93, B = this.boil = Math.max(0, this.boil - (this.busy ? 0 : dt * 0.7)), live = Math.max(B, this.in.length * 0.14), S = this.soup, round = (X, Y, r, c, a, squash = 1) => { const q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, css(c, a)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2); }, T = this.ui.calm ? 0 : t;
    round(x, y + n * 0.2, n * 0.8, S, 0.1 + 0.4 * B); g.drawImage(goodArt('cooker', this.d.craft.level('cooker'), null, n), x - n / 2, y, n, n); const my = y + n * 0.225, mx = n * 0.255, k = n / 280; g.save(); g.beginPath(); g.ellipse(x, my, mx, mx * 0.3, 0, 0, 7); g.fillStyle = '#12151c'; g.fill(); g.clip(); g.fillStyle = css(S.map((v) => v * (0.6 + 0.4 * B)), 0.6 + 0.4 * B); g.beginPath(); g.ellipse(x, my + mx * 0.07, mx, mx * 0.3, 0, 0, 7); g.fill();
    g.lineWidth = Math.max(0.6, 1.4 * k); for (let i = 0; i < 9; i++) { const p = (T * (0.5 + B * 1.4) + i * 0.137) % 1, r = p * (3 + (i % 3) * 2) * (0.35 + live) * k * 2; g.strokeStyle = css([255, 255, 255], 0.55 * (1 - p) * live); g.beginPath(); g.ellipse(x + Math.sin(i * 2.4) * mx * 0.8, my + mx * 0.05 + Math.cos(i * 2.4) * mx * 0.2, r, r * 0.55, 0, 0, 7); g.stroke(); } g.restore();
    for (let i = 0; i < 7; i++) { const p = (T * 0.32 + i / 7) % 1; round(x + Math.sin(i * 2.1 + p * 3) * mx * 0.7, my - p * h * 0.42, (8 + p * 26) * k, S.map((v) => v * 0.5 + 120), (0.05 + 0.3 * B) * Math.sin(p * Math.PI)); }
  }
}
