// The page of what one fights with. The bar along the top is the one from play, under the same keys: 1 2 3 weapons, right mouse and R the shots, 4 5 6 the forms. Below it everything one has.
// One thing is chosen; what it is stands beside it. E, or a press on what is chosen, puts it where its shadow lies in the bar; a key puts it onto that very key; it can be dragged there too.
// ui.open('arsenal', { shots, carried: [shot | null x2], items (of the satchel, only what does something to a shot), forms: [{ spec, name }], laid: [form | null x3], places: [where each was learnt], form, canWear, pad, world,
//   weapons: [{ id, on, parts, stats }], blade: game/fight.js blade(), onSet(slot, shot) onMod(shot, socket, item) onJoin(a, b) onScrap(shot) onWield(id) onLay(i, form) onWear(i) })      (game/face.js arsenal())
// Two things ask first and show what would change: a material into a socket (mode 'mod'), one shot into another ('fuse'). Q goes back out of them.
import { el, clear, button, holdButton, key } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { slotPix, gunName, gunPix } from './fight.js';
import { shapePix, shapeIcon } from './shape-sign.js';
import { Grid } from './grid.js';
import { Pix, FINE, css, canvas } from './pix.js';
import { hideMark, elementMark, shotIcon, shotPix, mousePix } from './arms-signs.js';
import { cap, nameOfItem } from './text.js';
import { HIDES, OPPOSITE, against, blendOf } from '../fight/hides.js';
import { ready, stats, words, modOf, modWords, canFuse, fuse, costOf, keyOf, nameOf } from '../fight/shots.js';
import { BEASTLY } from '../beasts/matter.js';

const CUTTER = [{ id: 'cutter', on: true, parts: [] }], BLOWS = [10, 12, 22], SHOTKEY = ['Right mouse', 'R'], short = (v) => `${Math.round(v * 10) / 10}`;
// ---- what the page says, without a page
// how much more or less it hurts each kind of body, and beasts of an element: [{ hide | element, k }]
export function versus(mix, element = '') { const L = Object.keys(HIDES).map((hide) => ({ hide, name: HIDES[hide].name, k: against(mix, hide) })); if (element) for (const e of [OPPOSITE[element], element]) L.push({ element: e, name: e, k: against(null, '', element, e) }); return L; }
export const toneOf = (k) => (k >= 1.15 ? 'good' : k <= 0.87 ? 'poor' : '');
export const moreOf = (s) => { if (s.child) return `Level ${s.level || 1}${s.level >= 12 ? ', the highest' : `. Fuse the same two again for level ${(s.level || 1) + 1}`}`; const n = costOf(s) - ((s.n || 1) - 1); return Number.isFinite(n) ? `Level ${s.level || 1}. ${n} more of the same for level ${(s.level || 1) + 1}` : `Level ${s.level}, the highest`; };
export const modded = (s, i, item) => ({ ...s, mods: [0, 1, 2].map((j) => (j === i ? modOf(item) : s.mods?.[j] || null)) });
// the numbers of one, and of what it would become
export function numbers(s, then = null) { const a = stats(ready(s, {})), b = then ? stats(ready(then, {})) : null, row = (name, k, unit, less = false) => ({ name, was: `${a[k]}${unit}`, now: b && b[k] !== a[k] ? `${b[k]}${unit}` : '', good: b ? (less ? b[k] < a[k] : b[k] > a[k]) : false }); return [row('Damage', 'damage', ''), row('Wait', 'wait', ' s', true), row('Pieces', 'n', ''), row('Reach', 'reach', ' m'), ...((then || s).child ? [{ name: 'Where it hits', was: `${stats(ready(then || s, {}).child).damage} more`, now: '', good: true }] : [])]; }
export const EMPTY = { shots: 'No shots yet. Defeat creatures: what they shoot with can fall from them.', forms: 'No forms yet. Hold F on a creature while it attacks to learn its form.', weapons: 'Make better weapons in the Workshop, aboard the ship.' };

export class Arsenal {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.mode = keep?.mode || null; this.at = { pick: 0, ...keep?.at }; this.sel = this._find(keep?.sel) || (d.carried[0] || d.shots[0] ? { k: 'shot', x: d.carried[0] || d.shots[0] } : { k: 'gun', x: (this._guns().find((w) => w.on) || this._guns()[0]) });
    const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Arsenal'); heading(ui, r, 'arsenal'); this.page = pages(ui, 'arsenal'); this.body = el('div', 'body two arms', r); footing(ui, r, [['E', 'put on', () => this._put()]]); r.addEventListener('contextmenu', (e) => { e.preventDefault(); const x = e.target.closest?.('.cell')?._x; if (x?.k === 'shot' && !this.mode) { this._choose(x); this._to_(0); } }); this._drag(r); this.draw(); this.body.querySelector('.cell.sel')?.setAttribute('data-first', '');
  }
  dark = (x, y) => 0.84 + 0.12 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return { mode: this.mode, at: this.at, sel: this.sel }; }
  _guns() { return this.d.weapons.length ? this.d.weapons : CUTTER; }
  // the same thing again after something changed
  _find(s) { if (!s) return null; const { d } = this, x = s.k === 'gun' ? this._guns().find((w) => w.id === s.x.id) : s.k === 'shot' ? d.shots.find((q) => q === s.x) : d.forms.find((f) => f === s.x); return x ? { k: s.k, x } : null; }
  move(d) { const a = document.activeElement; return (this.grid?.root.contains(a) && this.grid.move(d)) || false; }
  back() { if (!this.mode) return false; this.to(null); return true; }
  refresh(d) { const n = d.shots.length; this.d = d; if (this.mode?.k === 'mod' || !d.shots.includes(this.mode?.s)) this.mode = null; const i = this.at.shot || 0; this.sel = this._find(this.sel) || (n ? { k: 'shot', x: d.shots[Math.min(i, n - 1)] } : { k: 'gun', x: this._guns()[0] }); this.draw(); this._focus(); }
  to(mode) { const was = this.mode?.from; this.mode = mode && { ...mode, from: this.k }; this.at.pick = 0; this.draw(); this._focus(mode ? 'grid' : was); }
  no(why) { this.ui.bus.emit('ui-no', {}); if (this.lack) this.lack.textContent = why; }
  // the keys of play do here what they do there: they are where a thing goes
  key(c, e) {
    if (this.mode || e.repeat) return false; const n = /^Digit([1-6])$/.exec(c)?.[1], s = this.sel; if (n && n <= 3) { const w = this._guns()[n - 1]; if (w) { this._choose({ k: 'gun', x: w }); this._put(); } return true; }
    if (n) { if (s.k === 'form') this._to_(n - 4); else if (this.d.laid[n - 4]) this._choose({ k: 'form', x: this.d.laid[n - 4] }, true); return true; } if (c === 'KeyR') { if (s.k === 'shot') this._to_(1); return true; } return false;
  }
  _act(p, k, label, on, cls = '') { const b = button(p, `act ${cls}`, null, () => { this.k = k; this.ui.pick(); on(); }); b._k = k; if (label) el('span', '', b, label); return b; }
  _focus(k = this.k) { const L = [...this.body.querySelectorAll('button:not([disabled])')]; (k && k !== 'grid' && L.find((b) => b._k === k) || this.body.querySelector('.cell.sel') || L.find((b) => b.classList.contains('sel')) || L[0])?.focus({ preventScroll: true }); }
  _key(p, i) { if (this.ui.touchscreen) return; if (this.d.pad) key(p, i ? 'LT' : 'RT'); else if (i) key(p, 'R'); else { const m = mousePix(1).canvas(); m.classList.add('mark'); p.append(m); } }

  // ---- putting on
  // where E would put what is chosen: a place in the bar, or -1 if it is on
  get target() { const { d, sel } = this, free = (L) => (L.includes(sel.x) ? -1 : L.includes(null) ? L.indexOf(null) : 0); return sel.k === 'gun' ? (sel.x.on ? -1 : this._guns().indexOf(sel.x)) : free(sel.k === 'shot' ? d.carried : d.laid); }
  _put() { const { d, sel } = this; if (this.mode || !sel) return; if (sel.k === 'gun') { if (sel.x.on) this.no('In your hand already'); else { this.ui.pick(); d.onWield?.(sel.x.id === 'cutter' ? null : sel.x.id); } return; } const i = this.target; if (i < 0) this.no('It is on already'); else this._to_(i); }
  _to_(i) { const { d, sel } = this; this.k = null; this.ui.pick(); const ok = sel.k === 'shot' ? d.onSet?.(i, sel.x) : sel.k === 'form' ? d.onLay?.(i, sel.x) : false; if (!ok) this.no('It is there already'); }
  _choose(s, focus = false) { if (s.k === this.sel.k && s.x === this.sel.x) return; this.sel = s; if (s.k === 'shot') this.at.shot = this.d.shots.indexOf(s.x); this.lack = null; this._bar(); for (const c of this.body.querySelectorAll('.left .cell')) c.classList.toggle('sel', c._x?.k === s.k && c._x.x === s.x); this._tellIt(); if (focus) this._focus('grid'); }
  // a press that moves takes the thing along; where it is let go, there it goes
  _drag(r) {
    let from = null, x0 = 0, y0 = 0, g = null; const end = () => { from = null; g?.remove(); g = null; r.classList.remove('drags'); }, over = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.fbox');
    r.addEventListener('pointerdown', (e) => { const x = e.button ? null : e.target.closest?.('.cell, .fbox')?._x; if (x && !this.mode && x.k !== 'gun') { from = x; x0 = e.clientX; y0 = e.clientY; } });
    r.addEventListener('pointermove', (e) => { if (!from) return; if (!g) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 8) return; this._choose(from); g = from.k === 'shot' ? shotIcon(from.x) : shapeIcon(from.x, this.d.world); g.classList.add('carryd'); r.append(g); r.classList.add('drags'); } const b = r.getBoundingClientRect(); g.style.left = `${e.clientX - b.left}px`; g.style.top = `${e.clientY - b.top}px`; for (const o of this.bar.querySelectorAll('.fbox')) o.classList.toggle('over', o === over(e) && o._to === from.k); });
    r.addEventListener('pointerup', (e) => { if (g) { const o = over(e), s = from; this.hush = performance.now(); end(); this._bar(); if (o && o._to === s.k) { this.sel = s; this._to_(o._i); } } else end(); }); r.addEventListener('pointercancel', end); r.addEventListener('click', (e) => { this.byKey = e.detail === 0; if (performance.now() - (this.hush || -1e9) < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  // ---- what is on the page
  draw() {
    const B = clear(this.body); this.grid = null; this.left = el('div', 'left', B); this.right = el('div', 'right', B); this.lack = null; if (this.mode?.k === 'mod') return this._mods(); if (this.mode?.k === 'fuse') return this._fusing(); const { d, left } = this;
    this.bar = el('div', 'abar', left); this._bar(); el('div', 'vtitle', left, 'Shots'); if (d.shots.length) this._grid({ items: d.shots, sel: Math.max(0, d.shots.indexOf(this.sel.x)), draw: shotIcon, label: (s) => s.name, dim: null, kind: 'shot' }, d.forms.length ? 24 : 0); else el('p', 'empty', left, EMPTY.shots); el('div', 'vtitle', left, 'Forms');
    if (d.forms.length) { const b = el('div', 'aforms', left); for (const f of d.forms) { const c = button(b, 'cell', null, () => this._press({ k: 'form', x: f }, c)); c._x = { k: 'form', x: f }; c._sel = () => this._choose(c._x); c.addEventListener('focus', c._sel); c.append(shapeIcon(f, d.world)); c.setAttribute('aria-label', f.name); if (this.sel.x === f) c.classList.add('sel'); } } else el('p', 'empty', left, this.ui.touchscreen ? EMPTY.forms.replace('Hold F on', 'Hold learn form near') : d.pad ? EMPTY.forms.replace('Hold F', 'Hold Y') : EMPTY.forms);
    this._tellIt();
  }
  // pressed once it is chosen, pressed again it goes on
  _press(x, c, twice = false) { const was = c._was || twice || this.byKey; for (const o of this.body.querySelectorAll('.cell')) o._was = false; c._was = true; this._choose(x); if (was) this._put(); }
  // one word under each place, the same as in play
  _bar() {
    const { d, sel, ui } = this, b = clear(this.bar), G = this._guns(), T = this.mode ? -1 : this.target, many = G.length > 1, box = (k, i, x, pix, on, name) => { const e = button(b, 'fbox', null, () => { if (x) { const same = this.sel.k === k && this.sel.x === x; this._choose({ k, x }); if (k === 'gun') this._put(); else if (same) this._focus('grid'); } else if (sel.k === k) this._to_(i); }), ghost = sel.k === k && T === i; e._k = `${k}${i}`; e._to = k; e._i = i; if (x) e._x = { k, x }; e.append(slotPix(new Pix(24), ghost ? this._pic(sel) : pix, on, ghost).canvas()); if (x && sel.k === k && sel.x === x) e.classList.add('sel'); e.setAttribute('aria-label', name); const i_ = el('i', '', e); el('b', '', e, k === 'gun' ? (many ? x.id : 'hit') : k === 'shot' ? 'shoot' : 'form'); return i_; }, gap = () => el('span', 'agap', b), num = (p, n) => { if (!d.pad && !ui.touchscreen) key(p, `${n}`); };
    G.forEach((w, i) => { const p = box('gun', i, w, this._pic({ k: 'gun', x: w }), w.on, cap(gunName(w.id))); if (many) num(p, i + 1); else if (!ui.touchscreen) { if (d.pad) key(p, 'X'); else p.append(mousePix(0).canvas()); } }); gap(); if (d.shots.length) d.carried.forEach((s, i) => this._key(box('shot', i, s, s && shotPix(s), false, s ? `${s.name}, ${SHOTKEY[i]}` : `${SHOTKEY[i]}, empty`), i)); if (d.forms.length) { gap(); d.laid.forEach((f, i) => num(box('form', i, f, f && shapePix(f, d.world), f && d.forms[d.form] === f, f ? f.name : `key ${i + 4}, empty`), i + 4)); }
  }
  _pic(s) { return s.k === 'shot' ? shotPix(s.x) : s.k === 'form' ? shapePix(s.x, this.d.world) : gunPix(s.x.id, s.x.parts.length ? s.x.parts.map((p) => ({ have: 1, n: 1, tint: p.tint })) : null); }
  _grid(o, less = 0) { const { W, H, tall } = this.ui, cols = tall ? Math.floor((W - 24) / 26) : Math.max(5, Math.min(9, Math.floor((W * 0.4) / 26))), rows = Math.min(Math.max(1, Math.ceil(o.items.length / cols)), tall ? 3 : Math.max(2, Math.min(7, Math.floor((H - 138 - less) / 26)))); this.grid = new Grid(this.ui, this.left, { cols, rows, cell: 26, onSelect: (x) => this._choose({ k: o.kind, x }), onChoose: () => {}, empties: false, ...o }); if (o.kind) { const own = this.grid.fill.bind(this.grid), dress = () => { for (const c of this.grid.cells) { const x = o.items[c._i]; c._x = { k: o.kind, x }; c.addEventListener('focus', () => this._choose(c._x)); c.classList.toggle('sel', this.sel.x === x); c.classList.toggle('worn', this.d.carried.includes(x)); } }; this.grid.fill = () => { own(); dress(); }; this.grid.o.onChoose = (x) => { const c = this.grid.cells.find((q) => o.items[q._i] === x); if (c) this._press({ k: o.kind, x }, c, this.ui.touchscreen); }; dress(); } return this.grid; }
  _tellIt() { const { sel } = this; if (sel.k === 'shot') this._show(sel.x); else if (sel.k === 'gun') this._weapon(sel.x); else this._form(sel.x); }
  // a shot told. then: what it would become; what changes is said beside what is
  _tell(s, then = null, title = null) {
    const R = clear(this.right), box = el('div', 'atell', R), t = then || s, h = el('div', 'thing', box), ic = el('div', 'pic', h); ic.append(shotIcon(t)); const w = el('div', '', h); el('h3', '', w, title || cap(t.name)); el('div', 'from', w, title ? cap(t.name) : moreOf(s)); this._numbers(box, numbers(s, then).filter((x, i) => i < 2 || x.now || (x.name === 'Where it hits'))); const S = ready(t, {}); this._versus(box, S.mix, S.element); return [box, el('div', 'aside2', R)];
  }
  _numbers(box, L) { const n = el('div', 'nums', box); L.forEach((x) => { if (x.name === 'Pieces' && x.was === '1' && !x.now) return; const q = el('div', 'anum', n); el('span', '', q, x.name); const b = el('b', '', q, x.was); if (x.now) { b.className = 'was'; el('b', x.good ? 'good' : 'poor', q, `\u2192 ${x.now}`); } }); }
  // two lines: whom it hurts more, whom less. Who is not there, it hurts as it says
  _versus(box, mix, element) { const V = versus(mix, element), v = el('div', 'versus', box); for (const [tone, name] of [['good', 'Strong against'], ['poor', 'Weak against']]) { const L = V.filter((x) => toneOf(x.k) === tone).sort((a, b) => (tone === 'good' ? b.k - a.k : a.k - b.k)); if (!L.length) continue; el('span', 'vsn', v, name); const q = el('div', `vsl ${tone}`, v); for (const x of L) { const o = el('span', 'vs', q); o.append(x.hide ? hideMark(x.hide) : elementMark(x.element)); el('span', '', o, x.name); el('b', '', o, `x${short(x.k)}`); } } }
  _show(s) {
    if (!s) return; const { d, ui } = this, [box, side] = this._tell(s), l = words({ ...s, element: ready(s, {}).element }).filter((x) => x.k !== 'mod').map((x) => x.t); el('p', 'adoes', box, `${l.join('. ')}.`);
    const c = el('div', 'acts arow puts', side); for (let i = 0; i < 2; i++) { const on = d.carried[i] === s, b = this._act(c, `set${i}`, null, () => { if (on) this.no('It is there already'); else this._to_(i); }, on ? 'on' : ''); this._key(b, i); el('span', '', b, ui.touchscreen ? (i ? 'second button' : 'first button') : d.pad ? (i ? 'left trigger' : 'right trigger') : i ? 'second shot' : 'right mouse'); }
    el('div', 'vtitle', side, 'Upgrades'); const m = el('div', 'socks', side); for (let i = 0; i < 3; i++) { const q = s.mods?.[i], b = this._act(m, `mod${i}`, null, () => this.to({ k: 'mod', i, s }), 'sock'); const cv = canvas(11), P = new Pix(11); if (FINE.on) P.vec((g) => { g.beginPath(); g.roundRect(0.5, 0.5, 10, 10, 2.4); g.lineWidth = 0.8; g.strokeStyle = css(q ? [190, 198, 204] : [92, 100, 114]); g.stroke(); if (q) { g.beginPath(); g.roundRect(2.2, 2.2, 6.6, 6.6, 1.3); g.fillStyle = css(tintOf(q)); g.fill(); } }); else for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const e = !x || !y || x === 10 || y === 10; if (e) P.set(x, y, q ? [190, 198, 204] : [92, 100, 114]); else if (q && x > 1 && y > 1 && x < 9 && y < 9) P.set(x, y, tintOf(q)); } P.into(cv); b.append(cv); el('span', q ? '' : 'aside', b, q ? modWords(q) : 'Add a material'); }
    const a = el('div', 'acts arow', side), f = this._act(a, 'fuse', s.child ? 'already fused' : 'fuse with another', () => this.to({ k: 'fuse', s })); if (s.child || !d.shots.some((x) => canFuse(s, x))) f.disabled = true; const x = holdButton(a, 'act', 'hold to drop', 0.9, () => { this.k = 'grid'; d.onScrap?.(s); }, ui.bus); x._k = 'drop'; this.lack = el('p', 'lack', side);
  }
  // a material into one of the three sockets
  _mods() {
    const { d, mode } = this, { s, i } = mode, I = d.items, old = s.mods?.[i]; el('p', 'ask', this.left, `Upgrade ${i + 1} of ${s.name}`); if (!I.length) { el('p', 'empty', this.left, 'No materials in your satchel'); this._tell(s); this._back(el('div', 'acts arow', this.right)); return; }
    this._grid({ items: I, sel: Math.min(this.at.pick || 0, I.length - 1), quick: true, ones: true, draw: (x) => this.ui.icon(x), label: nameOfItem, count: (x) => x.count, onSelect: (x, k) => { this.at.pick = k; const [box, side] = this._tell(s, modded(s, i, x)), m = modOf(x), p = el('div', 'gives', box); el('b', '', p, modWords(m)); el('span', 'aside', p, `${cap(nameOfItem(x))}, uses 1 of ${x.count || 1}`); if (old) el('span', 'warm', p, `Replaces: ${modWords(old)}`); const a = el('div', 'acts arow', side); this._act(a, 'yes', 'put it in', () => { this.k = `mod${i}`; if (!d.onMod?.(s, i, x)) this.no('It did not work'); }, 'main'); this._back(a); this.lack = el('p', 'lack', side); }, onChoose: () => this._to('yes') }); this.grid.pick(this.grid.sel);
  }
  // two shots into one: the first flies, the second goes off where it hits
  _fusing() {
    const { d, mode } = this, a = mode.s, L = d.shots.filter((b) => canFuse(a, b)); el('p', 'ask', this.left, `Fuse ${a.name} with`);
    this._grid({ items: L, sel: Math.min(this.at.pick || 0, L.length - 1), quick: true, draw: shotIcon, label: (s) => s.name, onSelect: (b, k) => {
      this.at.pick = k; const f = fuse(a, b), was = d.shots.find((x) => keyOf(x) === keyOf(f)), full = was && costOf(was) === Infinity, [box, side] = this._tell(f), p = el('div', 'gives', box); el('span', '', p, `Flies as ${nameOf(a.base, a.element, a.traits)}. Where it hits, ${nameOf(b.base, b.element, b.traits)} goes off.`); el('span', 'warm', p, 'Both are used up. This cannot be undone.'); if (was) el('span', '', p, full ? 'You have this one at the highest level' : 'You have this one already. It gains a level.'); box.querySelector('.from').textContent = '';
      const q = el('div', 'acts arow', side), y = holdButton(q, 'act main', 'hold to fuse', 0.9, () => { this.k = 'grid'; this.mode = null; const ok = d.onJoin?.(a, b); if (!ok) this.no('It did not work'); else { this.sel = { k: 'shot', x: this.d.shots.find((x) => keyOf(x) === keyOf(f)) || this.d.shots[0] }; this.draw(); this._focus('grid'); } }, this.ui.bus); y._k = 'yes'; y.disabled = !!full; this._back(q); this.lack = el('p', 'lack', side);
    }, onChoose: () => this._to('yes') }); this.grid.pick(this.grid.sel);
  }
  _to(k) { [...this.right.querySelectorAll('button')].find((b) => b._k === k)?.focus({ preventScroll: true }); }
  _back(p) { this._act(p, 'no', 'cancel', () => this.back()); }


  _weapon(w) {
    const { d, ui } = this, R = clear(this.right), box = el('div', 'atell', R), side = el('div', 'aside2', R), B = w.on ? d.blade : w.stats || null, h = el('div', 'thing', box), ic = el('div', 'pic', h); ic.append(this._pic({ k: 'gun', x: w }).canvas()); const q = el('div', '', h); el('h3', '', q, cap(gunName(w.id))); el('div', 'from', q, w.parts.length ? `Made of ${w.parts.map((p) => p.name).filter(Boolean).join(', ')}` : ''); if (!B) return;
    this._numbers(box, [{ name: 'Damage', was: `${Math.round((BLOWS[0] + BLOWS[1] + BLOWS[2]) / 3 * B.dmg)}` }, { name: 'Speed', was: `x${short(B.rate)}` }, { name: 'Reach', was: `${short(2.6 * B.reach)} m` }]); this._versus(box, B.mix, B.element);
    // how one fights, all of it
    { const H = el('div', 'how', box), pad = d.pad, glass = ui.touchscreen, row = (k, m, t) => { const q = el('span', 'hk', H); if (glass) q.textContent = k; else if (m) for (const s of m) q.append(mousePix(s).canvas()); if (!glass && k) key(q, k); el('span', '', H, t); }; row(glass ? 'strike' : pad ? 'X' : '', !pad && !glass ? [0] : null, 'hit, the third in a row is the hardest'); row(glass ? 'throw back' : pad ? 'B' : 'Q', null, 'push creatures and their shots away'); row(glass ? 'dash' : pad ? 'RB' : 'Shift', null, 'dash, nothing hurts you while you do'); }
    if (this._guns().length < 2) { el('p', 'aside note', side, EMPTY.weapons); this.lack = el('p', 'lack', side); return; }
    const c = el('div', 'acts arow puts', side), b = this._act(c, 'wield', null, () => this._put(), w.on ? 'on' : 'main'); if (!ui.touchscreen && !d.pad) key(b, `${this._guns().indexOf(w) + 1}`); el('span', '', b, w.on ? 'in your hand' : 'take in hand'); el('p', 'aside note', side, EMPTY.weapons); this.lack = el('p', 'lack', side);
  }
  _form(f) {
    const { d, ui } = this, i = d.forms.indexOf(f), R = clear(this.right), box = el('div', 'atell', R), side = el('div', 'aside2', R), S = f.spec, B = BEASTLY[S.hide], h = el('div', 'thing wide', box), ic = el('div', 'pic', h); ic.append(shapeIcon(f, d.world, 2)); const w = el('div', '', h), t = el('h3', '', w, cap(f.name)); if (S.element) t.append(' ', elementMark(S.element)); el('div', 'from', w, d.places?.[i] ? `Learnt on ${d.places[i]}` : ''); this._versus(box, blendOf([[B?.prop || 'hard', 4], ['hard', 1]]), S.element || '');
    const l = el('ul', 'adoes', box); el('li', '', l, ui.touchscreen ? 'Strike: its near attack' : d.pad ? 'X: its near attack' : 'Left mouse: its near attack'); el('li', '', l, ui.touchscreen ? 'Special: its far attack' : d.pad ? 'B: its far attack' : 'Q: its far attack');
    const c = el('div', 'acts arow puts', side); for (let j = 0; j < 3; j++) { const on = d.laid[j] === f, b = this._act(c, `lay${j}`, null, () => { if (on) this.no('It is there already'); else this._to_(j); }, on ? 'on' : ''); if (ui.touchscreen || d.pad) el('span', '', b, `place ${j + 1}`); else key(b, `${j + 4}`); }
    const a = el('div', 'acts arow', side), on = i === d.form, b = this._act(a, 'wear', on ? 'change back' : 'take this form now', () => d.onWear?.(on ? -1 : i), 'main'); if (!d.canWear) { b.disabled = true; el('p', 'aside', side, 'Only on foot, outside'); } this.lack = el('p', 'lack', side);
  }
}
const tintOf = (m) => (m.tint || [0.5, 0.5, 0.5]).map((v) => Math.min(255, 40 + 235 * Math.pow(Math.max(0, v), 0.45)));
