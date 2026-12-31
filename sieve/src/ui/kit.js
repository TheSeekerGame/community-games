// All one has and wears, in the manner of the well-known loot games: frames round the figure, beside it a grid of everything one carries. ui.open('bag'), given by game/face.js:
//   { craft, items, belt, stock, onPut(slot, key), onArm({ S, pay }) -> bool, place(item) -> name of the world it is from, actions(item) -> [{ id, label, hold }], onAction(id, item) }
//   A thing here is { t: 'weapon', k, w } | { t: 'armor', k, q } | { t: 'potion', p, n } | { t: 'part', id } | { t: 'item', it }, and `u`, a name of its own      A frame is 'w0' 'w1' 'p0' 'p1' or a kind of armor
//   With a mouse a press puts on what can be worn, and a thing can be drawn into its frame; for thumbs the first touch says what it is, on a card with buttons. A press on a frame shows only what fits it (`aim`)
//   What was just crafted comes flying (ui/made.js): bench.got, its place stays empty till it is there      landing(u) -> where      landed(u)
//   It lies in pixels of its own (kit.css), like ui/forge.js: k of them are one on the screen. wide, up (a phone), side (a phone on its side)
import { el, button, holdButton, key } from './dom.js';
import { heading, footing, pages, bench } from './frame.js';
import { FINE } from './pix.js';
import { Preview } from './preview.js';
import { thingArt, goodArt, weaponArt, armorArt } from './art.js';
import { cap, nameOfItem } from './text.js';
import { partThing } from '../craft/modules.js';
import { HEAPS, heapOf, groupOf, nameOf } from '../craft/heaps.js';
import { RARITY, rarityOf } from '../craft/rarity.js';
import { markName } from '../craft/goods.js';
import { EFFECTS } from '../craft/potion.js';
import * as T from '../craft/trio.js';
import * as A from '../craft/armor.js';

{ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../kit.css', import.meta.url); document.head.append(l); }
const TABS = { All: null, Weapons: 'weapon', Armor: 'armor', Potions: 'potion', Parts: 'part', Materials: 'item' }, FRAMES = [['visor', 'w0', 'gloves'], ['chest', 'w1', 'boots'], ['p0', 'p1']], ORDER = ['wood', 'stone', 'metal', 'crystal', 'plant', 'fish', 'enemy', 'rare'], KEYS = ['X', 'Z'];
const NONE = { Weapons: 'Weapons are crafted at the crafting bench on your ship', Armor: 'Armor is crafted at the crafting bench on your ship', Potions: 'Potions are brewed in the pot on your ship', Parts: 'Enemies drop parts for weapons and armor', Materials: 'Nothing here yet', All: 'Nothing here yet' };
const fits = (x, s) => (s[0] === 'w' && s.length === 2 ? x.t === 'weapon' : s[0] === 'p' && s.length === 2 ? x.t === 'potion' : x.t === 'armor' && x.q.at === s), tabOf = (s) => (s[0] === 'w' && s.length === 2 ? 'Weapons' : s[0] === 'p' && s.length === 2 ? 'Potions' : 'Armor'), legend = (w) => T.PLACES.some((p) => T.part(w.trio[p])?.power);

export class Kit {
  constructor(ui, d, was = null) {
    this.ui = ui; this.d = d; this.tab = 'All'; this.aim = this.pin = null; this.lazy = []; this.seen_ = new Set(); this.coming = bench.got; bench.got = null; Object.assign(this, was); const r = this.root = el('section', 'kit'), p = this.page_ = el('div', 'kp', r); heading(ui, r, 'bag'); this.page = pages(ui, 'bag'); footing(ui, r, [], 'close', 'Esc');
    const D = this.doll_ = el('div', 'kdoll', p); this.scene = el('div', 'kview', D); this.hp_ = el('div', 'khp', D); this.cols = FRAMES.map((_, i) => el('div', `kcol c${i}`, D)); const I = this.inv_ = el('div', 'kinv', p); this.tabs_ = el('div', 'ktabs', I); this.grid_ = el('div', 'kgrid', I); this.foot_ = el('div', 'kfoot', I); this.tip_ = el('div', 'ktip', p); this.tip_.hidden = true; this.ghost = el('div', 'kghost', p); this.ghost.hidden = true;
    p.addEventListener('pointerdown', (e) => { if (this.pin && !this.tip_.contains(e.target)) this.unpin(); }, true); const on = (t, f) => { addEventListener(t, f); return () => removeEventListener(t, f); }; this.off = [on('pointermove', (e) => this.drags(e)), on('pointerup', (e) => this.drops(e)), on('pointercancel', () => this.drops(null))];
  }
  keep() { const { tab, aim, pv } = this; this.kept = true; return { tab, aim, pv, y: this.grid_.scrollTop }; }
  placed() { this.fit(); if (this.pv) this.pv.move(this.scene); else this.pv = new Preview(this.ui, this.scene); this.draw(); this.pv.stand(true); if (this.y) this.grid_.scrollTop = this.y; }
  dispose() { this.gone = true; for (const f of this.off) f(); if (this.seen_.size) { const S = this.S; this.d.onArm({ S: { ...S, fresh: Object.fromEntries(Object.entries(S.fresh || {}).filter(([id]) => !this.seen_.has(id))) }, pay: [] }); } if (!this.kept) this.pv?.dispose(); }
  refresh(d) { this.d = d; this.unpin(); this.draw(); }
  // the pictures are made one after another, so that the page is there at once
  update(dt) { this.pv?.update(dt); const t = performance.now(); while (this.lazy.length && performance.now() - t < 7) this.lazy.shift()(); }
  fit() {
    const ui = this.ui, W = ui.W * ui.u, H = ui.H * ui.u, side = H < 500 && W > H, up = !side && W <= 700, top = ui.u * (up ? 34 : side ? 30 : 38), k = this.k = up || side ? 1 : Math.min(1.7, W / 1290, (H - top - ui.u * 20) / 690), c = this.page_.classList, P = this.page_.style;
    this.up = up; this.side = side; this.px = ui.u / k; P.width = `${W / k}px`; P.height = `${(H - top) / k}px`; P.top = `${top}px`; P.transform = k === 1 ? '' : `scale(${k})`; P.setProperty('--px', `${this.px}px`); c.toggle('up', up); c.toggle('side', side); c.toggle('wide', !up && !side); this.cell = up ? (W - 20) / 6 : side ? (W * 0.56 - 10) / 6 : 71; P.setProperty('--cell', `${this.cell}px`); this.box = up ? [62, 62, 112] : side ? [58, 58, 98] : [104, 104, 232]; P.setProperty('--s', `${this.box[0]}px`); P.setProperty('--wh', `${this.box[2]}px`); this.dark = null;
  }

  // ---- what there is
  get S() { return this.d.craft.arms; }
  on(s) { const S = this.S, i = +s[1]; if (s.length > 2) { const q = A.worn(S)[s]; return q && { t: 'armor', k: S.wears[s], q, u: `a${S.wears[s]}` }; } if (s[0] === 'w') { const k = S.worn[i]; return k ? { t: 'weapon', k, w: S.weapons[k], u: `w${k}` } : null; } const b = this.d.belt?.[i]; return b ? { t: 'potion', p: b.potion, n: b.n, u: `b${i}` } : null; }
  things(t) {
    const S = this.S, d = this.d; if (t === 'weapon') return T.rest(S).map((k) => ({ t, k, w: S.weapons[k], u: `w${k}` })); if (t === 'armor') return A.lying(S).map((k) => ({ t, k, q: S.gear[k], u: `a${k}` })).sort((a, b) => A.AT.indexOf(a.q.at) - A.AT.indexOf(b.q.at)); if (t === 'potion') return (d.stock || []).map((x) => ({ t, p: x.potion, n: x.n, u: `p${x.potion.key}` }));
    if (t === 'part') return T.PLACES.flatMap((p) => T.owned(S, p)).filter((id) => !T.isStart(id)).map((id) => ({ t, id, u: `i${id}` })); const at = (it) => { const i = ORDER.indexOf(groupOf(heapOf(it))); return i < 0 ? 99 : i; }; return [...d.items].sort((a, b) => at(a) - at(b)).map((it, i) => ({ t: 'item', it, u: `m${it.uid ?? i}` }));
  }
  name(x) { return x.t === 'weapon' ? x.w.name : x.t === 'armor' ? A.named(x.q) : x.t === 'potion' ? x.p.name : x.t === 'part' ? T.part(x.id).name : cap(nameOfItem(x.it)); }
  // how rare it is, 0..4: the color of its frame and of its name. Of a part only that it is legendary
  rare(x) { return x.t === 'weapon' ? T.rareness(x.w) : x.t === 'armor' ? A.rareness(x.q) : x.t === 'item' ? rarityOf(x.it) : this.isLeg(x) ? 4 : 0; }
  cls(x) { const r = this.rare(x); return r > 3 ? 'leg' : r ? `r${r}` : ''; }
  isLeg(x) { return x.t === 'weapon' ? legend(x.w) : x.t === 'part' && !!T.part(x.id).power; }
  // its picture, w by h of the page's pixels
  art(x, w, h = w) { const q = (v) => Math.max(8, Math.round(v / this.px)), n = q(Math.min(w, h)), c = x.t === 'weapon' ? weaponArt(x.w.trio, q(w), q(h), w === h ? 0.6 : 0.12) : x.t === 'armor' ? armorArt(x.q, n) : thingArt(x.t === 'potion' ? { kind: 'bottle', seed: 1, tint: x.p.tint, name: x.p.id } : x.t === 'part' ? partThing(x.id) : x.it, n); const [a, b] = c._u; c.style.width = `${a * this.px}px`; c.style.height = `${b * this.px}px`; return c; }
  later(b, x, w, h) { const s = el('span', 'kpic', b); this.lazy.push(() => { if (s.isConnected !== false) s.append(this.art(x, w, h)); }); }

  // ---- the page
  draw() { if (this.gone) return; this.lazy.length = 0; this.hide(); this.drawDoll(); this.drawGrid(); const S = this.S; this.pv?.set(S.weapons[S.on], 'plates'); this.pv?.wear(A.looks(S)); this.pv?.wake(); }
  drawDoll() {
    const S = this.S, F = this.root.contains(document.activeElement) && document.activeElement.s_; this.hp_.replaceChildren('Health '); el('b', '', this.hp_, this.d.craft.body.life); this.frames = {}; const [w0, h0, wh] = this.box;
    FRAMES.forEach((L, c) => { this.cols[c].replaceChildren(); for (const s of L) {
      const x = this.on(s), gun = s[0] === 'w' && s.length === 2, pot = s[0] === 'p', b = this.frames[s] = button(this.cols[c], `kslot ${gun ? 'gun' : pot ? 'kpot' : ''} ${x ? this.cls(x) : ''} ${this.aim === s ? 'aim' : ''} ${x && x.u === this.coming ? 'coming' : ''}`, null, () => this.frame(s)); b.s_ = s; const n = pot ? (this.up || this.side ? 48 : 76) : w0; if (x) this.later(b, x, n - 12, (gun ? wh : n) - 12); const kind = gun ? 'Weapon' : pot ? 'Potion' : A.KINDS[s].name; if (!x || (!gun && !pot && !this.up && !this.side)) el('small', x ? 'under' : '', b, kind); b.setAttribute('aria-label', x ? `${kind}: ${this.name(x)}` : `${kind}: empty`);
      if (gun && x) { if (x.k === S.on) el('em', '', b, 'In hand'); else if (!this.ui.touchscreen) key(b, 'Q'); } if (pot) { if (!this.ui.touchscreen) key(b, KEYS[+s[1]]); if (x) el('i', '', b, x.n); } if (x) this.over(b, x, true); this.grab(b, x); if (F === s) b.focus({ preventScroll: true });
    } });
  }
  drawGrid() {
    const R = this.tabs_, G = this.grid_, S = this.S, was = this.root.contains(document.activeElement) && document.activeElement.u_, y = G.scrollTop, news = Object.fromEntries(Object.entries(S.fresh || {}).filter(([id]) => !this.seen_.has(id))), on_ = this.root.contains(document.activeElement) && document.activeElement.t_; R.replaceChildren(); for (const t in TABS) { const b = button(R, `ktab ${this.tab === t ? 'on' : ''}`, this.tab === t && this.aim && t === 'Armor' ? `${A.KINDS[this.aim].name} \u00d7` : t, () => { this.ui.pick(); this.tab = t; this.aim = null; this.grid_.scrollTop = 0; this.draw(); }); b.t_ = t; if (on_ === t) b.focus({ preventScroll: true }); b.setAttribute('aria-pressed', String(this.tab === t)); if (t === 'Parts' && Object.keys(news).length) el('i', 'kdot', b); }
    const kinds = TABS[this.tab] ? [TABS[this.tab]] : Object.values(TABS).filter(Boolean), L = kinds.flatMap((t) => this.things(t)).filter((x) => !this.aim || fits(x, this.aim)), cols = this.up || this.side ? 6 : 8, c = this.cell; let used = 0; G.replaceChildren(); this.cells = new Map();
    for (const x of L) { const h = x.t === 'weapon' ? 2 : 1, b = button(G, `kit_ ${this.cls(x)} ${h > 1 ? 'high' : ''} ${x.u === this.coming ? 'coming' : ''}`, null, () => this.press(x, b)); b.u_ = x.u; this.cells.set(x.u, b); used += h; this.later(b, x, c - 10, c * h - 10); const n = x.t === 'potion' ? x.n : x.t === 'item' ? x.it.count || 1 : 0; if (n) el('i', '', b, n); if (x.t === 'part' && news[x.id]) el('i', 'kdot', b); b.setAttribute('aria-label', this.name(x)); this.over(b, x); this.grab(b, x); }
    if (!L.length) el('p', 'knone', G, NONE[this.tab]); else for (let i = used; i < Math.max(cols * 7, Math.ceil(used / cols) * cols); i++) el('div', 'kcell', G); G.scrollTop = y; if (was) this.cells.get(was)?.focus({ preventScroll: true });
    const F = this.foot_; F.replaceChildren(); F.hidden = !bench.back; if (bench.back) button(F, 'kbig', 'Back to crafting', () => this.ui.back());
  }

  // ---- the card: what a thing is
  against(x) { if (x.t === 'armor') return this.on(x.q.at); if (x.t !== 'weapon') return null; return this.on(this.aim?.[0] === 'w' ? this.aim : `w${Math.max(0, this.S.worn.indexOf(this.S.on))}`); }
  card(x, note = '', vs = null) {
    const c = el('div', `kcard ${this.cls(x)}`), S = this.S, line = (t, k = '') => t && el('p', k, c, t), says = (t) => line(t, t === 'No effect.' ? 'dim' : 'eff'); el('h3', '', c, this.name(x));
    if (x.t === 'weapon') { { const r = this.rare(x), m = x.w.trio.r; line(r ? `${RARITY[r].name} weapon` : 'Weapon', 'dim'); if (m) line(`${nameOf(`metal*${m}`)}: damage +${Math.round(T.EDGE * m * 100)}%`); } const a = T.stats(x.w), b = vs?.w ? T.stats(vs.w) : a, B = el('div', 'kbars', c); for (const [k, n] of [['speed', 'Speed'], ['damage', 'Damage'], ['reach', 'Reach']]) { const lo = Math.min(a[k], b[k]), hi = Math.max(a[k], b[k]), same = hi - lo < 0.006; el('span', '', B, n); const i = el('i', '', B), u = el('u', '', i), d = el('u', `d ${a[k] > b[k] ? 'more' : 'less'}`, i); u.style.width = `${(same ? a[k] : lo) * 100}%`; d.style.left = `${lo * 100}%`; d.style.width = same ? '0' : `${(hi - lo) * 100}%`; } for (const p of T.PLACES) if (!T.isStart(x.w.trio[p]) || p === 'top') says(T.part(x.w.trio[p]).power ? T.powerSays(x.w.trio[p]) : T.says(x.w.trio[p], x.w.trio)); }
    else if (x.t === 'armor') { const r = this.rare(x); if (r) line(`${RARITY[r].name} armor`, 'dim'); const h = A.health(x.q), o = vs?.q ? h - A.health(vs.q) : 0, l = line(`Health +${h}`); if (o) el('em', o > 0 ? 'more' : 'less', l, ` (${o > 0 ? '+' : '\u2212'}${Math.abs(o)})`); line(A.more(x.q)); says(A.says(x.q)); }
    else if (x.t === 'potion') { line(`${x.p.secs} seconds${x.p.k > 1 ? `, strength ${x.p.k}` : ''}`, 'dim'); says(`${EFFECTS[x.p.id]?.says || 'Increases movement speed'}.`); }
    else if (x.t === 'part') { const p = T.part(x.id), n = T.levelOf(S, x.id), D = A.does_(x.id), d = D.length; line(`${p.power ? 'Legendary ' : ''}${p.power ? 'part' : 'Part'}: ${T.NAMES[p.place].toLowerCase()} of a weapon${d ? ', or armor' : ''}${n ? `. Level ${n}` : ''}`, 'dim'); says(p.power ? T.powerSays(x.id) : `${d ? 'Weapon: ' : ''}${T.says(x.id, { ...T.START, [p.place]: x.id })}`); for (const [w, v] of D) says(`${w}: ${v}.`); line('Not used up when you craft with it', 'dim'); if (S.from[x.id]) line(`From ${S.from[x.id]}`, 'dim'); }
    else { const it = x.it, h = heapOf(it), g = h && groupOf(h), from = it.from?.n && this.d.place(it), H = HEAPS[h]; const r = this.rare(x), good = r > 1 && g !== 'rare'; if (H) line(`${r ? `${RARITY[r].name} ` : ''}${(r ? (s) => s.toLowerCase() : (s) => s)(g === 'rare' ? 'Rare ore' : H.name)}`.replace(/^(\w+) rare ore$/, '$1 ore'), 'dim'); if (r && A.MATTERS[h] && g !== 'rare') line(h === 'metal' ? 'Makes better armor and weapons' : 'Makes better armor'); if (good) line('Makes potions stronger'); const W = h ? this.d.craft.open().filter((id) => this.d.craft.next(id).price.some(([k]) => k === h || k === g)).slice(0, 3).map((id) => markName(id, this.d.craft.next(id).mark)) : []; if (H) line(`Used for ${[...W, H.use.toLowerCase()].join(', ')}`); if (it.boxed) line(`${it.boxed} of ${it.count || 1} in boxes`); if (from) line(`From ${from}`, 'dim'); }
    if (note) el('p', 'note', c, note); return c;
  }
  over(b, x, worn = false) { const show = () => { if (this.pin || this.drag?.on) return; const vs = worn ? null : this.against(x); this.tip(b, [this.card(x, worn || !['weapon', 'armor', 'potion'].includes(x.t) ? '' : 'Click to equip', vs), ...(vs ? [this.card(vs, 'Equipped now')] : [])]); this.hot = x; if (x.t === 'part') this.saw(x.id, b); if (x.t === 'armor' && !worn) this.pv?.wear({ ...A.looks(this.S), [x.q.at]: A.lookOf(x.q) }); }; b.onpointerenter = (e) => { if (e.pointerType !== 'touch') show(); }; b.onpointerleave = () => { if (!this.pin) this.hide(); }; b.onfocus = () => { if (b.matches(':focus-visible')) { b.scrollIntoView?.({ block: 'nearest' }); show(); } }; b.onblur = () => { if (!this.pin) this.hide(); }; }
  tip(b, L) {
    const E = this.tip_; E.replaceChildren(...L); E.hidden = false; E.classList.toggle('pin', !!this.pin); E.style.left = E.style.top = ''; if (this.up || this.side) return; const k = this.k, O = this.page_.getBoundingClientRect(), r = b.getBoundingClientRect(), W = O.width / k, H = O.height / k, l = (r.left - O.left) / k, t = (r.top - O.top) / k, w = E.offsetWidth, h = E.offsetHeight, right = l + r.width / k + 10; E.style.left = `${Math.max(8, right + w < W - 8 ? right : l - 10 - w)}px`; E.style.top = `${Math.max(8, Math.min(H - h - 8, t - 10))}px`;
  }
  hide() { this.tip_.hidden = true; if (this.hot?.t === 'armor') this.pv?.wear(A.looks(this.S)); this.hot = null; }
  saw(id, b) { if (!this.S.fresh?.[id] || this.seen_.has(id)) return; this.seen_.add(id); b.querySelector('.kdot')?.remove(); }
  // the card stays, with what can be done
  pinned(x, b, worn = false) {
    this.ui.pick(); if (x.t === 'part') this.saw(x.id, b); this.pin = b; const vs = worn ? null : this.against(x), c = this.card(x, '', vs), a = el('div', 'kacts', c), d = this.d; if (!worn && ['weapon', 'armor', 'potion'].includes(x.t)) button(a, 'kbig', 'Equip', () => this.wear(x)); if (x.t === 'item') for (const q of d.actions(x.it)) (q.hold ? holdButton(a, 'kbtn', cap(q.label), 0.8, () => d.onAction(q.id, x.it), this.ui.bus) : button(a, 'kbtn', cap(q.label), () => d.onAction(q.id, x.it))); if (worn && x.t === 'armor') button(a, 'kbtn', 'Take off', () => this.off_(x)); button(a, 'kbtn', 'Close', () => this.unpin());
    this.tip(b, [c, ...(vs && !this.up ? [this.card(vs, 'Equipped now')] : [])]); this.inv_.inert = this.doll_.inert = true; a.querySelector?.('button')?.focus({ preventScroll: true });
  }
  unpin() { const b = this.pin; if (!b) return false; this.pin = null; this.inv_.inert = this.doll_.inert = false; this.hide(); b.focus?.({ preventScroll: true }); this.hide(); return true; }

  // ---- what one does
  press(x, b) { if (this.moved) { this.moved = false; return; } if (this.ui.touchscreen || !['weapon', 'armor', 'potion'].includes(x.t)) this.pinned(x, b); else this.wear(x); }
  frame(s) { if (this.moved) { this.moved = false; return; } const x = this.on(s); if (this.aim === s && x && this.ui.touchscreen) return this.pinned(x, this.frames[s], true); this.ui.pick(); this.aim = this.aim === s ? null : s; this.tab = this.aim ? tabOf(s) : 'All'; this.grid_.scrollTop = 0; this.draw(); }
  wear(x, s = this.aim && fits(x, this.aim) ? this.aim : null) {
    const S = this.S, d = this.d; let ok = false; if (x.t === 'weapon') { const free = S.worn.indexOf(null), i = s ? +s[1] : free >= 0 ? free : Math.max(0, S.worn.indexOf(S.on)), r = T.wear(S, x.k, i); ok = !!r && d.onArm({ S: r, pay: [] }); } else if (x.t === 'armor') ok = S.wears[x.q.at] !== x.k && d.onArm({ S: A.put(S, x.k), pay: [] }); else if (x.t === 'potion') { const B = d.belt, free = B.findIndex((b) => !b || b.potion.key === x.p.key); ok = d.onPut(s ? +s[1] : free >= 0 ? free : 0, x.p.key); }
    this.unpin(); if (!ok) return; this.ui.bus.emit('card', {}); this.aim = null; this.draw(); const to = x.t === 'armor' ? x.q.at : Object.keys(this.frames).find((q) => { const o = this.on(q); return o && (o.k ? o.k === x.k : x.p && o.p?.key === x.p.key) && o.t === x.t; }); if (this.root.contains(document.activeElement) || this.ui.root?.classList.contains('bykeys')) this.frames[to]?.focus({ preventScroll: true }); this.hide(); this.frames[to]?.animate?.([{ background: '#ffb877' }, {}], { duration: 450 });
  }
  off_(x) { this.unpin(); if (this.S.wears[x.q.at] === x.k && this.d.onArm({ S: A.put(this.S, x.k), pay: [] })) { this.ui.bus.emit('card', {}); this.draw(); } }
  landing(u) { const s = Object.keys(this.frames).find((q) => this.on(q)?.u === u), b = s ? this.frames[s] : this.cells.get(u); b?.scrollIntoView?.({ block: 'nearest' }); return b || null; }
  landed(u) { this.coming = null; const b = this.landing(u); if (!b) return; b.classList.remove('coming'); this.ui.bus.emit('rank', { id: u.slice(1) }); b.animate?.([{ boxShadow: '0 0 0 3px #ffb877, 0 0 46px 12px #ffb877' }, { boxShadow: '0 0 0 3px #ffb877, 0 0 20px 2px #ffb87799', offset: 0.35 }, {}], { duration: 1300, easing: 'ease-out' }); }
  swap() { const r = T.swapped(this.S); if (r && this.d.onArm({ S: r, pay: [] })) { this.ui.pick(); this.draw(); } }
  // taken up with the mouse and let go over a frame. Let go where it was, it is a press
  grab(b, x) { b.onpointerdown = (e) => { if (x && e.pointerType === 'mouse' && !e.button && ['weapon', 'armor', 'potion'].includes(x.t)) { this.drag = { x, at: [e.clientX, e.clientY], on: false }; this.moved = false; } }; }
  drags(e) { const d = this.drag; if (!d) return; if (!d.on && Math.hypot(e.clientX - d.at[0], e.clientY - d.at[1]) > 7) { d.on = true; this.hide(); this.ghost.replaceChildren(this.art(d.x, 86)); this.ghost.hidden = false; for (const s in this.frames) this.frames[s].classList.toggle('drop', fits(d.x, s)); } if (d.on) { const O = this.page_.getBoundingClientRect(); this.ghost.style.left = `${(e.clientX - O.left) / this.k}px`; this.ghost.style.top = `${(e.clientY - O.top) / this.k}px`; } }
  drops(e) { const d = this.drag; this.drag = null; if (!d?.on) return; this.moved = true; setTimeout(() => { this.moved = false; }, 0); this.ghost.hidden = true; for (const s in this.frames) this.frames[s].classList.remove('drop'); const s = e && document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest?.('.kslot')?.s_).find(Boolean); if (s && fits(d.x, s)) this.wear(d.x, s); else if (!s && e && d.x.t === 'armor' && document.elementsFromPoint(e.clientX, e.clientY).some((n) => n === this.inv_)) this.off_(d.x); }

  key(c, e) { if (e.repeat) return false; if (c === 'KeyQ') { if (!this.unpin()) this.swap(); return true; } return false; }
  back() { if (this.unpin()) return true; if (this.aim) { this.frame(this.aim); return true; } const b = bench.back; if (b) this.ui.turn(b); return !!b; }
}
