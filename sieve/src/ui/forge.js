// The workbench on the ship: weapons. One sees the weapon itself, turning in the air, and three places on it: top, middle, bottom. Press one, and beside it lies all one has for it; what is pointed at is tried on at once, what is pressed stays on. ui.open('forge'), given by game/work.js page('forge'): { craft, have, where, items, roster, onArm({ S, pay }) -> bool }
//   The rules are in craft/trio.js, the picture in ui/preview.js, how it lies on the page in forge.css. Three ways to lie: wide, up (a phone), side (a phone on its side)
//   The page is laid out in CSS pixels of its own and made larger as a whole on a large screen: k CSS pixels on the screen are one here
//   `gun_`: the weapon one works on, or 'new'      `draft`: its three parts as one has laid them, not paid for yet, or null. What is laid costs nothing until one presses Craft or Modify
//   Beneath the three places is a fourth, 'ore': the metal it is made of, and how rare that is (craft/rarity.js). `pick` is then 'r0' .. 'r4'
//   `at`: the place one works on, or null      `pick`: the part that is tried on      `deep`: its modules are open (ui/branches.js)      `how`: 'desk' the weapon by itself, 'watch' the figure shows what the part does, 'play' one fights oneself
import { el, button, key } from './dom.js';
import { benching, footing, bench } from './frame.js';
import { cardSign, heapPic } from './cards.js';
import { FINE } from './pix.js';
import { Preview } from './preview.js';
import { thingArt } from './art.js';
import { smooth } from '../core/math.js';
import { sources, partThing } from '../craft/modules.js';
import { bill, enough, ranked, nameOf } from '../craft/heaps.js';
import { RARITY } from '../craft/rarity.js';
import * as T from '../craft/trio.js';
import { MODS, all, size } from '../craft/tree.js';
import { card, KEYS } from '../craft/weapon.js';
import { Branches } from './branches.js';

{ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../forge.css', import.meta.url); document.head.append(l); }
const NS = 'http://www.w3.org/2000/svg', HEAD = { top: 'How you attack', mid: 'Length and Special', low: 'Extra effect' }, KEYOF = { top: 'hit', mid: 'move' }, edge = (r) => `${Math.round(T.EDGE * r * 100)}%`, KEYNAME = { hit: 'Attack', move: 'Special', dash: 'Dash' }, rectOf = (e) => e.getBoundingClientRect(), pct = (v) => `${Math.round(v * 100)}%`;

export class Forge {
  constructor(ui, d, was = null) {
    this.ui = ui; this.d = d; this.at = this.pick = null; this.how = 'desk'; this.deep = false; this.gun_ = d.craft.arms.weapons[bench.gun] ? bench.gun : d.craft.arms.on; bench.gun = null; this.draft = null; Object.assign(this, was); const r = this.root = el('section', 'forge'), p = this.page_ = el('div', 'fg', r); this.page = benching(ui, r, 'forge'); this.foot = footing(ui, r, []);
    this.scene = el('div', 'scene', p); this.wires = document.createElementNS(NS, 'svg'); this.wires.setAttribute('class', 'wires'); p.append(this.wires); for (const c of ['guns', 'name', 'slots', 'list', 'acts']) this[`${c}_`] = el('div', `w${c}`, p); this.name_.setAttribute('role', 'status');
    // after a press the list lies anew under a pointer that has not moved: what is there now is not what one points at, until it moves
    this.quiet = null; this.last_ = [0, 0]; p.addEventListener('pointermove', (e) => { const q = this.quiet; this.last_ = [e.clientX, e.clientY]; if (!q || Math.hypot(e.clientX - q[0], e.clientY - q[1]) < 5) return; this.quiet = null; e.target.closest?.('.wit, .md')?.onpointerenter?.(e); }); p.addEventListener('pointerdown', (e) => { this.last_ = [e.clientX, e.clientY]; }, true); this.seen_ = new Set();
    this.slot = {}; for (const k of T.PLACES) { const b = this.slot[k] = button(this.slots_, 'wsl', null, () => this.open(k)); b.k = k; } this.slot.ore = button(this.slots_, 'wsl ore', null, () => this.open('ore')); this.branches = new Branches(this); this.paths = {}; for (const k of T.PLACES) { const g = this.paths[k] = document.createElementNS(NS, 'g'); g.append(document.createElementNS(NS, 'path'), document.createElementNS(NS, 'circle')); this.wires.append(g); }
  }
  hush() { this.quiet = this.last_; }
  // what one has, as if what is laid were done already
  get S() {
    const A = this.d.craft.arms; if (this.gun_ !== 'new' && !A.weapons[this.gun_]) { this.gun_ = A.on; this.draft = null; } const k = this.gun_, D = this.draft, v = this.v_; if (v && v.A === A && v.k === k && v.D === D) return v.S;
    const S = { ...A, on: k, weapons: { ...A.weapons, ...(D && { [k]: T.build(D, A, A.weapons[k]?.tree) }) } }; this.v_ = { A, k, D, S }; return S;
  }
  get fee() { return this.draft ? T.costs(this.d.craft.arms, this.gun_ === 'new' ? null : this.gun_, this.draft, this.d.have) : []; }
  // what was done to all one has goes into the save; what is only laid does not
  arm(r) { const A = this.d.craft.arms, k = this.gun_, W = { ...r.S.weapons }; if (this.draft) { const w = A.weapons[k]; if (w) W[k] = T.build(w.trio, r.S, w.tree); else delete W[k]; } return this.d.onArm({ S: { ...r.S, on: A.on, weapons: W }, pay: r.pay }); }
  lay(trio) { const w = this.d.craft.arms.weapons[this.gun_]; this.draft = w && T.PLACES.every((p) => w.trio[p] === trio[p]) && (w.trio.r || 0) === (trio.r || 0) ? null : trio; }
  get w() { return this.S.weapons[this.S.on]; }
  get playing() { return this.how === 'play'; }
  get shown() { const t = this.deep && this.branches.trial; return this.at === 'ore' ? (this.pick ? T.build({ ...this.w.trio, r: +this.pick[1] }, this.S, this.w.tree) : this.w) : t ? T.build(this.w.trio, this.S, { ...this.w.tree, [this.at]: t }) : this.pick ? T.build({ ...this.w.trio, [this.at]: this.pick }, this.S, this.w.tree) : this.w; }
  get fight() { return this.pv.fight; }
  keep() { const { at, pick, how, pv, deep, gun_, draft } = this; this.kept = true; return { at, pick, how, pv, deep, gun_, draft }; }
  placed() { this.fit(); if (this.pv) this.pv.move(this.scene); else this.pv = new Preview(this.ui, this.scene); this.playing ? this.play(true, true) : this.draw(); }
  dispose() { this.gone = true; if (!this.kept) this.pv?.dispose(); }
  refresh(d) { this.d = d; if (!this.playing) this.draw(); }
  update(dt) { this.pv?.update(dt); if (this.playing) { this.fills(); const e = this.ui.input.down.has('esc'); if (this.esc && !e) this.play(false); this.esc = e; } else this.wire(); }      // esc: Start on a pad, when it is let go
  // which way it lies, and how large
  fit() {
    const ui = this.ui, W = ui.W * ui.u, H = ui.H * ui.u, side = H < 500 && W > H, up = !side && W <= 700, k = this.k = up || side ? 1 : (FINE.on ? Math.max(1, Math.min(W / 1440, H / 900)) : ui.u / 2) * (FINE.on ? 1 + 0.12 * (ui.settings.textSize || 0) : 1), c = this.page_.classList;
    this.up = up; this.side = side; this.px = ui.u / k; Object.assign(this.page_.style, { width: `${W / k}px`, height: `${H / k}px`, transform: k === 1 ? '' : `scale(${k})` }); this.page_.style.setProperty('--px', `${this.px}px`); c.toggle('up', up); c.toggle('side', side); c.toggle('wide', !up && !side); c.toggle('low', !up && !side && H / k < 780); c.toggle('mid', !up && !side && W / k <= 1180); this.dark = null; void smooth;
  }
  sign(id, size, p, col) { const c = cardSign(id, size, { k: this.px, ...(col && { col }) }); p?.append(c); return c; }
  hint(c, p) { if (!this.ui.touchscreen) key(p, c); }
  // what one presses for it in a fight; for thumbs the picture on the round button
  press_(k, p) { const n = k === 'move' ? 'power' : k, t = this.pv?.labels?.()[n] ?? { hit: 'E', power: 'F', dash: 'Space' }[n]; if (this.ui.touchscreen || !t) this.sign(n, 18, p, '#c2c9c9'); else key(p, t); }

  // ---- what is shown
  // what a part does, on this weapon: the key it belongs to, and the words
  keyFor(id) { const p = T.part(id); if (KEYOF[p.place]) return KEYOF[p.place]; const c = p.cards.at(-1), w = T.build({ ...this.w.trio, low: id }, this.S), q = w.parts.find((x) => x.card === c && x.of === 'low'); return q ? (q.at === 'crown' ? 'hit' : q.at.split('/')[0]) : 'hit'; }
  title(id) { const p = T.part(id); return p.place === 'mid' ? card(p.cards[0]).name : ''; }
  say(id, E) { const p = T.part(id), t = this.title(id), l = el('span', 'ln', E); if (t) el('b', '', l, `${t}. `); l.append(T.says(id, this.w.trio)); if (p.place === 'mid') el('small', '', E, p.long > T.LONG ? 'Long' : 'Short'); else if (p.place === 'top') { const o = T.other({ ...this.w.trio, top: id }); if (o) el('small', '', E, `With a ${o.long ? 'long' : 'short'} middle: ${o.name}`); } return l; }
  draw() { if (this.gone) return; this.drawTop(); this.drawName(); this.drawSlots(); this.drawList(); this.drawActs(); this.page_.classList.toggle('open', !!this.at && !this.deep); this.page_.classList.toggle('deep', this.deep); if (this.deep) this.branches.draw(); this.show(); }
  show() {
    const V = this.pv; if (!V) return; if (this.how === 'desk') { V.desk(this.shown, this.at === 'ore' ? null : this.at); return; } const at = this.at === 'ore' ? null : this.at, pick = at && this.pick; V.desk(null); if (this.deep) { const w = this.shown, k = { top: 'hit', mid: 'move', low: 'hit' }[this.at], p = T.part(w.trio[this.at]), F = w.fly[{ top: 'hit', mid: 'move', low: 'low' }[this.at]]; V.set(this.w, 'plates'); V.with(this.branches.trial ? w : null); V.key(k); V.about({ tree: { far: w.kind === 'staff' || w.kind === 'wand', cure: JSON.stringify(F).includes('drain') || p.cards.includes('drain') } }); return; } const lit_ = T.PLACES.find((q) => T.part(this.w.trio[q]).power), id = pick || (at ? this.w.trio[at] : lit_ ? this.w.trio[lit_] : null), p = id && T.part(id), k = id ? this.keyFor(id) : 'hit', c = p?.cards.at(-1); V.set(this.w, 'plates'); V.with(pick ? this.shown : null); V.key(k); V.about(p?.power ? { power: p.power, far: T.isCast(this.shown.trio.top) } : c ? { card: c } : null); V.foes(1);
  }
  get order() { const A = this.d.craft.arms; return [...A.worn.filter(Boolean), ...T.rest(A), 'new']; }
  drawTop() {
    const E = this.guns_, S = this.S; E.replaceChildren(); this.order.forEach((k, i) => { const fresh = k === 'new', b = button(E, `gun ${k === S.on ? 'on' : ''} ${fresh ? 'new' : ''}`, null, () => this.gun(k)); if (!this.ui.touchscreen && i < 9) key(b, `${i + 1}`); b.append(fresh ? (this.up || this.side ? '+' : 'New weapon') : S.weapons[k].name); if (fresh) b.setAttribute('aria-label', 'New weapon'); if (k === S.on) E.scrollLeft = Math.max(0, (b.offsetLeft || 0) - 40); });
  }
  drawName() {
    const E = this.name_, a = T.stats(this.w), b = T.stats(this.shown); if (!this.bars) { E.replaceChildren(); this.h = el('h2', '', E); this.bars = {}; const B = el('div', 'bars', E); for (const [k, n] of [['speed', 'Speed'], ['damage', 'Damage'], ['reach', 'Reach']]) { el('span', '', B, n); const i = el('i', '', B); this.bars[k] = [el('u', '', i), el('u', 'd', i)]; } } this.h.textContent = this.shown.name; { const r = T.rareness(this.shown); this.h.style.color = r ? RARITY[r].ink : ''; }
    for (const k in this.bars) { const [u, d] = this.bars[k], lo = Math.min(a[k], b[k]), hi = Math.max(a[k], b[k]), same = hi - lo < 0.006; u.style.width = pct(same ? b[k] : lo); d.style.left = pct(lo); d.style.width = same ? '0' : pct(hi - lo); d.className = `d ${b[k] > a[k] ? 'up' : 'dn'}`; }
  }
  drawSlots() {
    for (const k of T.PLACES) {
      const b = this.slot[k], id = this.at === k && this.pick || this.w.trio[k], n = T.levelOf(this.S, id), face = [id, n, this.at === k, T.news(this.S, k).length, JSON.stringify(this.w.tree[k]), JSON.stringify(this.shown.trio), this.up, this.side].join('|'); if (b.face === face) continue; b.face = face; b.className = `b wsl ${this.at === k ? 'on' : ''}`; b.setAttribute('aria-pressed', String(this.at === k)); b.replaceChildren();
      const h = el('small', '', b, T.NAMES[k]); if (T.news(this.S, k).length && this.at !== k) el('i', 'wnew', h, 'New'); const t = el('b', T.part(id).power ? 'leg' : '', b, T.part(id).name); if (n) el('em', '', t, ` ${n}`); if (T.part(id).power && (this.up || this.side)) el('span', 'pw', b, T.powerSays(id)); if (this.up) continue; const l = el('span', 'ln', b); if (KEYOF[k]) this.press_(KEYOF[k], l); const p = T.part(id); this.chips(this.w.tree[k], b, 18); l.append(k === 'mid' ? `${card(p.cards[0]).name}${p.cards[1] ? `, ${card(p.cards[1]).name}` : ''}${p.power ? `. ${T.powerSays(id)}` : ''}` : T.says(id, this.shown.trio));
    }
    { const b = this.slot.ore, r = this.shown.trio.r || 0, face = `${r}${this.at === 'ore'}`; if (b.face !== face) { b.face = face; b.className = `b wsl ore ${this.at === 'ore' ? 'on' : ''}`; b.setAttribute('aria-pressed', String(this.at === 'ore')); b.replaceChildren(); const n = el('b', '', b, nameOf(ranked('metal', r))); if (r) n.style.color = RARITY[r].ink; el('span', '', b, r ? `Damage +${edge(r)}` : 'Rare metal adds damage'); } }
    const L = this.d.legendHere?.(); if (!this.near) this.near = el('p', 'wnear', this.slots_); this.near.textContent = L ? `Legendary on this planet: ${L[0].toLowerCase()}${L.slice(1)}` : ''; this.near.hidden = !L;
  }
  cost(P, p) { const D = el('span', 'price', p); for (const q of P) { const e = el('span', `cost ${q.have < q.n ? 'no' : ''}`, D); e.append(heapPic(q.k, this.d.items)); const t = el('span', '', e); el('span', 'n', t, `${Math.min(q.have, 999)}/${q.n}`); el('small', '', t, q.name); } return D; }
  drawList() {
    const E = this.list_, k = this.at, S = this.S, was = this.pool?.scrollTop || 0, same = this.lastAt === k; this.lastAt = k; E.replaceChildren(); E.hidden = !k || this.deep; this.pool = null; if (!k || this.deep) return; if (k === 'ore') return this.drawOres(E, same ? was : 0); const on = this.w.trio[k], h = el('h3', '', E, HEAD[k]), x = button(h, 'x', '\u00d7', () => this.close()); x.setAttribute('aria-label', 'Close');
    // the part that is on: what it does, and what the next level costs
    { const c = el('div', 'cur', E), P = T.price(S, on, this.d.have), poor = !enough(P), n = T.levelOf(S, on), t = el('div', 'hd', c); t.append(thingArt(partThing(on), this.up || this.side ? 40 : 64)); const q = el('div', '', t), nm = el('b', `nm ${T.part(on).power ? 'leg' : ''}`, q, T.part(on).name); if (n) el('em', '', nm, ` ${n}`); this.say(on, q); const r = el('div', 'rw', c); this.cost(P, r); const g = button(r, `go ${poor ? 'lack' : ''}`, null, () => this.raise(on)); if (!poor) this.hint('X', g); g.append(T.room(S, on) < T.MOST ? 'Upgrade: +1 module' : 'Upgrade'); if (poor) { const m = P.find((q) => q.have < q.n), w = this.d.where(m.k); if (w) el('small', 'wh', c, `${m.name}: ${w[0].toLowerCase()}${w.slice(1)}`); } this.mods_(c, k); }
    const B = this.pool = el('div', 'pool', E), own = T.owned(S, k).filter((id) => id !== on), mk = T.makes(S, k), L = sources(this.d.roster || [], S, k).slice(0, 4); if (own.length) el('h4', '', B, 'Replace with'); const N = own.map((id) => T.part(id).name); for (const id of own) this.item(B, id, null, '', N.filter((x) => x === T.part(id).name).length > 1 ? this.S.from[id] || '' : '');
    if (mk.length) { el('h4', '', B, 'Make'); for (const id of mk) this.item(B, id, bill(T.MAKE[id], this.d.have)); } for (const [i, q] of (this.d.legends?.(k) || []).slice(0, 3).entries()) { if (!i) el('h4', '', B, 'Legendary'); this.item(B, q.id, null, q.needs ? `${q.text}. ${q.needs}` : q.text); } if (L.length) { el('h4', '', B, 'Dropped on this planet'); for (const { spec, id } of L) this.item(B, id, null, spec.name); } B.scrollTop = same ? was : 0;
  }
  // the metal: one line for each rank of it one has, the best first, and what it would do
  drawOres(E, y) {
    const now = this.w.trio.r || 0, h = el('h3', '', E, 'Metal'), x = button(h, 'x', '\u00d7', () => this.close()), B = this.pool = el('div', 'pool', E), H = (r) => (r > 4 ? 0 : this.d.have(ranked('metal', r))); x.setAttribute('aria-label', 'Close');
    for (let r = 4; r >= 0; r--) { if (r !== now && H(r) <= H(r + 1)) continue; const P = r === now && this.gun_ !== 'new' && !this.draft ? [] : bill([[ranked('metal', r), T.NEW]], this.d.have), id = `r${r}`, b = button(B, `wit ${(this.pick || `r${now}`) === id ? 'on' : ''}`, null, () => { if (!enough(P) && r !== now) return this.ui.touchscreen && this.pick !== id ? this.try_(id) : this.no(); const { r: _, ...t } = this.w.trio; this.lay(r ? { ...t, r } : t); if (this.up) this.at = null; this.done('card', id); }), t = el('span', 'wtx', b), n = el('b', 'nm', t, nameOf(ranked('metal', r))); b.id_ = id; b.prepend(heapPic(ranked('metal', r), this.d.items)); if (r) n.style.color = RARITY[r].ink; el('span', 'ln', t, r ? `Damage +${edge(r)}` : 'No bonus'); if (P.length) el('span', `wn ${enough(P) ? '' : 'no'}`, b, `${Math.min(P[0].have, 999)}/${P[0].n}`); b.onpointerenter = (e) => { if (e.pointerType !== 'touch' && !this.quiet) this.try_(id); }; b.onpointerleave = (e) => { if (e.pointerType !== 'touch') this.try_(null); }; b.onfocus = () => { if (b.matches(':focus-visible')) this.try_(id); }; }
    el('p', 'dimmed', B, this.d.where('metal*2')); B.scrollTop = y;
  }
  // the way into the modules of that part: what is in it, and how many there is room for
  mods_(c, k) { if (this.draft) return; const t = this.w.tree[k], n = size(t), b = button(c, 'mods', null, () => this.enter()); this.hint('M', b); el('b', '', b, 'Modules'); el('em', '', b, `${n}/${T.room(this.S, this.w.trio[k])}`); this.chips(t, b, 20); if (T.newMods(this.S).length) el('i', 'wnew', b, 'New'); return b; }
  chips(t, p, s) { const L = all(t).slice(0, 8); if (!L.length) return; const c = el('span', 'chips', p); for (const id of L) this.sign(id, s, c, MODS[id].col); }
  item(B, id, P, from = '', whose = '') {      // whose: said where two have the same name
    const b = button(B, `wit ${this.pick === id ? 'on' : ''} ${from ? 'far' : ''}`, null, () => (from ? this.try_(id) : P ? this.make(id, P) : this.put(id))), n = T.levelOf(this.S, id); b.id_ = id; b.append(thingArt(partThing(id), this.up || this.side ? 40 : 56)); const t = el('span', 'wtx', b), m = el('b', `nm ${T.part(id).power ? 'leg' : ''}`, t, T.part(id).name); if (n && !from) el('em', '', m, ` ${n}`); if (this.S.fresh?.[id] && !this.seen_.has(id)) el('i', 'wnew', m, 'New'); this.say(id, t); if (from) el('small', 'fr', t, from); else if (whose) el('small', '', t, `From ${whose}`); { const o = !from && T.ousted(this.S, id); if (o) el('small', 'fr', t, `Replaces ${T.part(o).name}: one legendary part per weapon`); } if (P) this.cost(P, t);
    b.onpointerenter = (e) => { if (e.pointerType !== 'touch' && !this.quiet) this.try_(id); }; b.onpointerleave = (e) => { if (e.pointerType !== 'touch' && !(P && this.held === id)) this.try_(null); }; b.onfocus = () => { if (b.matches(':focus-visible')) this.try_(id); };
  }
  drawActs() {
    const A = this.acts_, D = this.draft; A.replaceChildren(); this.page_.classList.toggle('laid', !!D); if (D) { const P = this.fee, no = button(A, 'do', null, () => this.undo()); no.append(this.gun_ === 'new' ? 'Cancel' : 'Undo'); if (P.length) this.cost(P, A); const g = button(A, `go ${enough(P) ? '' : 'lack'}`, null, () => this.pay()); this.hint('C', g); g.append(this.gun_ === 'new' ? 'Craft' : 'Modify'); if (this.up || (this.side && this.at)) return; } else if (!this.S.worn.includes(this.gun_)) { const g = button(A, 'go', null, () => this.wear()); this.hint('G', g); g.append('Equip'); } const w = button(A, `do ${this.how === 'watch' ? 'on' : ''}`, null, () => this.watch()); this.hint('V', w); w.append(this.how === 'watch' ? 'Show weapon' : 'See it in action'); const b = button(A, 'try', null, () => this.play(true)); this.hint('T', b); b.append('Try it');
  }
  // the lines from the three places to the weapon
  wire() {
    const on = this.how === 'desk' && !this.up && !this.deep; this.wires.style.display = on ? '' : 'none'; if (!on) return; const O = rectOf(this.page_), k = this.k; for (const p of T.PLACES) { const q = this.pv?.spot(p), g = this.paths[p]; if (!q) continue; const b = this.slot[p], a = this.edges ||= {}, r = a[p] && a[p].k === `${this.ui.W}|${this.ui.H}|${this.at}` ? a[p] : (a[p] = (() => { const c = rectOf(b); return { k: `${this.ui.W}|${this.ui.H}|${this.at}`, x: (c.right - O.left) / k, y: (c.top + c.height / 2 - O.top) / k }; })()), x = (q[0] - O.left) / k - 26, y = (q[1] - O.top) / k, m = Math.max(r.x + 14, Math.min(r.x + 60, x - 30)); g.firstChild.setAttribute('d', `M${r.x} ${r.y}H${m}L${x} ${y}`); g.lastChild.setAttribute('cx', x + 5); g.lastChild.setAttribute('cy', y); g.lastChild.setAttribute('r', 5); g.setAttribute('class', this.at === p ? 'on' : ''); }
  }

  // ---- what one does
  open(k) { if (this.playing) return; this.ui.pick(); this.pick = this.held = null; const was = this.at; this.at = was === k ? null : k; if (was) this.look(was); this.draw(); if (this.at && this.list_.querySelector) requestAnimationFrame(() => { if (document.activeElement?.matches?.(':focus-visible')) this.pool?.querySelector('.wit')?.focus({ preventScroll: true }); }); }
  look(k) { if (T.news(this.S, k).length) this.arm({ S: T.looked(this.S, k), pay: [] }); }
  enter() { if (!this.at || this.at === 'ore' || this.playing || this.draft) return; this.ui.pick(); this.pick = this.held = null; this.deep = true; this.was_ = this.how; this.how = 'watch'; this.draw(); }
  close() { const k = this.at; if (!k && this.draft) { this.undo(); return true; } if (!k) return false; if (this.deep) { this.deep = false; this.branches.leave(); this.how = this.was_ || 'desk'; if (T.newMods(this.S).length) this.arm({ S: T.lookedMods(this.S), pay: [] }); this.ui.pick(); this.draw(); return true; } this.at = this.pick = this.held = null; if (this.how === 'watch') this.how = 'desk'; this.look(k); this.draw(); this.slot[k].focus({ preventScroll: true }); return true; }
  try_(id) { if (this.pick === id) return; this.pick = id; if (id) this.seen_.add(id); if (id !== this.held) this.held = null; for (const b of this.pool?.querySelectorAll('.wit') || []) b.classList.toggle('on', b.id_ === id); this.drawName(); this.drawSlots(); this.show(); }
  put(id) { const S = T.fit(this.S, this.at, id); if (!S) return this.no(); this.lay(S.weapons[this.gun_].trio); if (this.up) { this.look(this.at); this.at = null; } this.done('card', id); }
  pay() { const A = this.d.craft.arms, fresh = this.gun_ === 'new', r = this.draft && (fresh ? T.craft(A, this.draft, this.d.have) : T.alter(A, this.gun_, this.draft, this.d.have)); if (!r || !this.d.onArm(r)) return this.no(); if (fresh) this.gun_ = r.k; this.draft = null; this.done('rank', this.gun_); }
  undo() { if (!this.draft) return; this.ui.pick(); if (this.gun_ === 'new') this.gun_ = this.d.craft.arms.on; this.draft = this.pick = null; this.draw(); }
  // what is not made yet is tried on by the first touch, made by the second; with a mouse it is on already while one points at it
  make(id, P) { if (this.ui.touchscreen && this.pick !== id) { this.held = id; return this.try_(id); } if (!enough(P)) return this.no(); const r = T.make(this.S, id, this.d.have); if (!r || !this.arm(r)) return this.no(); this.put(id); }
  raise(id) { const r = T.raise(this.S, id, this.d.have); if (!r || !this.arm(r)) return this.no(); this.done('rank', id); }
  no() { this.ui.bus.emit('ui-no', {}); }
  done(what, id) { this.hush(); this.pick = this.held = null; this.ui.bus.emit(what, { id }); this.draw(); const s = this.slot[this.at]; s?.animate?.([{ background: '#ffb877' }, {}], { duration: 450 }); }
  gun(k) { if (!k || k === this.gun_ || this.playing) return; this.ui.pick(); this.pick = null; this.gun_ = k; this.draft = k === 'new' ? this.blank() : null; this.draw(); }
  // a new one is of the best metal there is enough of
  blank() { for (let r = 4; r > 0; r--) if (this.d.have(ranked('metal', r)) >= T.NEW) return { ...T.START, r }; return { ...T.START }; }
  wear() { const r = !this.draft && T.wear(this.d.craft.arms, this.gun_, Math.max(0, this.S.worn.includes(null) ? this.S.worn.indexOf(null) : this.S.worn.indexOf(this.d.craft.arms.on))); if (r && this.d.onArm({ S: r, pay: [] })) this.done('card', this.gun_); }
  watch() { this.ui.pick(); this.how = this.how === 'watch' ? 'desk' : 'watch'; this.draw(); }

  // ---- Try it: the picture takes the whole window, and one fights in it
  play(on, again) {
    if (on === this.playing && !again) return; if (on) this.pick = null; this.how = on ? 'play' : 'desk'; this.root.classList.toggle('play', on); this.root.classList.toggle('glass', !!this.ui.touchscreen); this.hud?.remove(); this.hud = null; document.activeElement?.blur?.(); if (!on) { this.pv.drive(false); this.draw(); return; }
    this.pv.desk(null); this.pv.set(this.w, 'plates'); this.pv.with(null); this.pv.drive(true); const H = this.hud = el('div', 'hud_', this.page_), b = button(H, 'do back_', null, () => this.play(false)), K = this.ui.touchscreen ? null : el('div', 'keys', H), L = this.pv.labels(); this.hint(this.ui.input?.last === 'pad' ? 'Start' : 'T', b); b.append('Back'); this.K = []; if (!K) return; { const s = el('span', '', K); key(s, L.walk || 'WASD'); s.append('Walk'); }
    for (const k of KEYS) { const s = el('span', '', K), f = el('span', 'fill', s); this.press_(k, f); s.append(k === 'move' ? card(this.w.keys.move.do).name : KEYNAME[k]); this.K.push([k, s]); }
  }
  fills() { const w = this.pv.waits; for (const [k, e] of this.K) { const v = Math.round((1 - Math.min(1, w[k] || 0)) * 100); if (e.v !== v) { e.v = v; e.style.setProperty('--v', `${v}%`); e.classList.toggle('wait', v < 100); } } }

  // ---- hands
  key(c, e) {
    if (this.playing) { if (c === 'KeyT' || c === 'Escape' || c === 'KeyQ') { if (!e.repeat) this.play(false); } else if (!e.repeat) this.pv.down(c); return true; } if (e.repeat && !/Arrow|Key[WASD]/.test(c)) return true; const n = /^Digit([1-9])$/.exec(c);
    if (this.deep && c === 'KeyC') this.branches.out(); else if (c === 'KeyM' && this.at && this.at !== 'ore' && !this.deep) this.enter(); else if (c === 'KeyT') this.play(true); else if (c === 'KeyV') this.watch(); else if (c === 'KeyX' && this.at && this.at !== 'ore') this.raise(this.w.trio[this.at]); else if (c === 'KeyC' && this.draft) this.pay(); else if (c === 'KeyG') this.wear(); else if (c === 'KeyK') this.ui.close(); else if (n) this.gun(this.order[n[1] - 1]); else return false; return true;
  }
  main() { this.watch(); }
  back() { if (this.playing) this.play(false); else if (!this.close()) { if (!bench.from) return false; this.ui.turn('bag'); } return true; }
}
