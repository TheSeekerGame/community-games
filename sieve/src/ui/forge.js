// The weapons. One rule: press a +, put in one of the modules one has taken off enemies; the weapon changes, and the figure at once fights with it. ui.open('forge'), given by game/work.js page('forge'): { craft, have, where, items, roster, onArm(result) -> bool }
//   The rules are in craft/weapon.js, the fighting figure in ui/preview.js, the signs in ui/cards.js, how it lies on the page in forge.css. Three ways to lie: wide, up (a phone), side (a phone on its side)
//   The page is laid out in CSS pixels of its own and made larger as a whole on a large screen: k CSS pixels on the screen are one here
//   `at`: the + one works on, `id`: a module that is there, `hat`: the head, or a new weapon where there is none yet (`blank`: that place); `pick`: what is tried on; `now`: one looks at what one has, not at the preview
import { el, button, key } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { cardSign, heapPic, colOf } from './cards.js';
import { hideMark } from './signs.js';
import { FINE } from './pix.js';
import { Preview } from './preview.js';
import { LOOKS } from '../fight/looks.js';
import { smooth } from '../core/math.js';
import { thingArt } from './art.js';
import { headItem, sources, headsHere } from '../craft/modules.js';
import * as R from '../craft/weapon.js';

{ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../forge.css', import.meta.url); document.head.append(l); }
const cap = (s) => s[0].toUpperCase() + s.slice(1), KEYNAME = { hit: 'Hit', move: 'Special', dash: 'Dash' }, nameOf = (c) => (R.card(c) || R.headInfo(c)).name, keyOf = (at) => at.split('/')[0], short = (P) => P.some((q) => q.have < q.n), wait = (ms) => new Promise((f) => setTimeout(f, ms));
const FULL = Math.log(26), wide = (v) => Math.max(3, Math.min(100, (Math.log(v) / FULL + 0.08) * 92)), rectOf = (e) => e.getBoundingClientRect();

export class Forge {
  constructor(ui, d, was = null) {
    this.ui = ui; this.d = d; this.at = this.id = this.pick = this.blank = null; this.hat = this.five = this.now = this.looks = this.busy = this.playing = false; this.fresh = null; this.back_ = []; Object.assign(this, was);
    const r = this.root = el('section', 'forge'), p = this.page_ = el('div', 'fg', r), box = (c, tag = 'div') => el(tag, c, p); heading(ui, r, 'forge'); this.page = pages(ui, 'forge'); this.foot = footing(ui, r, []);
    for (const c of ['scene', 'guns', 'say', 'right', 'tree', 'line', 'cards', 'cmp']) this[c] = box(c, c === 'cmp' ? 'button' : 'div'); this.say.setAttribute('role', 'status'); this.cmp.type = 'button'; this.cmp.onclick = () => this.flip(); this.nodes = new Map(); this.wires = null; if (!was) this.plain();
  }
  get S() { return this.d.craft.arms; }
  get w() { const S = this.S, h = this.blank && (R.headInfo(this.pick) ? this.pick : 'sword'); return h ? this.new_?.head === h ? this.new_ : (this.new_ = R.bare(R.headInfo(h).kind, null, h)) : S.weapons[S.on]; }
  get done() { return this.w.steps >= R.LAST; }
  // the veil over the picture: none where the figure stands, dark where one reads
  veil(x, y) { const [l, t, r, b] = this.lit; return 0.86 * Math.max(smooth(l + 0.13, l - 0.02, x), smooth(r - 0.06, r + 0.02, x), smooth(b - 0.1, b + 0.03, y), t > 0.03 ? smooth(t + 0.05, t - 0.02, y) : 0); }
  shade() {
    const q = rectOf(this.scene), W = this.ui.W * this.ui.u, H = this.ui.H * this.ui.u, L = [q.left / W, q.top / H, q.right / W > 0.98 ? 2 : q.right / W, q.bottom / H > 0.98 ? 2 : q.bottom / H]; if (L[0] < 0.02) L[0] = -1; const k = this.playing ? 'none' : L.map((v) => v.toFixed(2)).join(); if (k === this.shaded) return;
    this.shaded = k; this.lit = L; this.dark = this.playing ? null : (x, y) => this.veil(x, y); this.ui._sk = null; this.ui._shade?.();
  }
  get fight() { return this.pv.fight; }
  keep() { const { at, id, pick, hat, blank, five, now, looks, fresh, back_, pv, playing } = this; this.kept = true; return { at, id, pick, hat, blank, five, now, looks, fresh, back_, pv, playing }; }
  placed() { this.fit(); if (this.pv) this.pv.move(this.scene); else this.pv = new Preview(this.ui, this.scene); this.playing ? this.play(true, true) : this.draw(); }
  dispose() { this.gone = true; if (!this.kept) this.pv?.dispose(); }
  refresh(d) { this.d = d; if (!this.busy && !this.playing) this.draw(true); }
  update(dt) { this.pv?.update(dt); if (!this.playing) return; this.fills(); const e = this.ui.input.down.has('esc'); if (this.esc && !e) this.play(false); this.esc = e; }      // esc: Start on a pad, when it is let go
  // which way it lies, and how large
  fit() {
    const ui = this.ui, W = ui.W * ui.u, H = ui.H * ui.u, side = H < 500 && W > H, up = !side && W <= 700, k = this.k = up || side ? 1 : (FINE.on ? Math.max(1, Math.min(W / 1440, H / 900)) : ui.u / 2) * (FINE.on ? 1 + 0.12 * (ui.settings.textSize || 0) : 1), w = W / k, c = this.page_.classList;
    this.up = up; this.side = side; this.px = ui.u / k; Object.assign(this.page_.style, { width: `${w}px`, height: `${H / k}px`, transform: k === 1 ? '' : `scale(${k})` }); this.page_.style.setProperty('--px', `${this.px}px`); c.toggle('up', up); c.toggle('side', side); c.toggle('wide', !up && !side); c.toggle('mid', !up && !side && w <= 1300);
  }
  sign(id, size, p, col) { const c = cardSign(id, size, { k: this.px, ...(col && { col }) }); p?.append(c); return c; }
  hint(c, p) { if (!this.ui.touchscreen) key(p, c); }
  // what one presses for it in a fight; for thumbs the picture on the round button
  press_(k, p) { const n = k === 'move' ? 'power' : k, t = this.pv?.labels?.()[n] ?? { hit: 'E', power: 'F', dash: 'Space' }[n]; if (this.ui.touchscreen || !t) this.sign(n, 20, p, '#c2c9c9'); else key(p, t); }

  // ---- what is shown
  part(i = this.id) { return this.w.parts.find((p) => p.id === i); }
  get crown() { return (this.id ? this.part().at : this.at) === 'crown'; }
  get on() { return this.crown || this.hat ? 'hit' : keyOf(this.id ? this.part().at : this.at || 'hit'); }
  get list() { const S = this.S; return this.hat ? Object.keys(S.heads) : this.id ? [this.part().card, ...R.swaps(S, this.id)] : this.at ? R.loose(S, this.at) : []; }
  own(c) { return !!this.id && this.part().card === c; }
  get price() { return this.id ? R.rankPrice(this.S, this.id, this.d.have) : []; }
  // the weapon as it would be with what is tried on, and what would come out of it
  get tried() { const c = this.pick, S = this.S; return !c || this.own(c) || this.blank ? null : this.hat ? R.setHead(S, S.on, c) : this.id ? R.change(S, this.id, c) : R.grow(S, this.at, c); }
  get other() { return this.tried?.S.weapons[this.S.on] || null; }
  get shown() { return (!this.now && this.other) || this.w; }
  show() { const V = this.pv; if (!V) return; V.set(this.w, this.look || this.w.look || 'plates'); V.with(this.now ? null : this.other); V.key(this.on); V.foes(this.five ? 5 : 1); }
  draw(again) { if (this.gone) return; this.drawTree(); this.drawTop(); this.drawSay(); this.drawLine(); this.drawCmp(); this.drawCards(again); this.show(); this.shade(); }
  opened(k) { return k === 'hit' || this.w.steps >= R.OPENS[k] || !!this.w.keys[k]?.id || this.partsOf(k).length > 0; }
  partsOf(k) { return this.w.parts.filter((p) => keyOf(p.at) === k); }

  // ---- the tree: the key one works on is a line of named parts, Split opens it into three. The others are folded to a row with their signs, or to tabs where there is little room
  lay() {
    const out = [], lines = [], key_ = this.on, lit_ = R.nextAt(this.S), walk = (n, x, y, from, el_) => {                  // -> { h: rows it takes, mid: the row it stands on }
      const own = []; let c = x, prev = from, h = 1, mid = y; const put = (o) => { o = { at: n.at, el: el_, ...o, x: c++ }; own.push(o); lines.push([prev, o.k, el_]); prev = o.k; }, part = (id, card, more) => put({ k: `p${id}`, id, card, ...more });
      if (n.id && !/\/[0-2]$/.test(n.at)) part(n.id, n.card); for (const m of n.mods) { if (R.isEl(m.card)) el_ = colOf(m.card); part(m.id, m.card); } if (n.plus) put({ k: `+${n.at}`, plus: true, lit: !this.blank && n.at === lit_, has: !this.blank && R.loose(this.S, n.at).length > 0 });
      if (n.fork) { part(n.split, 'split', { split: true }); let r = 0; const mids = n.fork.map((f) => { let q = { h: 1, mid: y + r }; if (f.mods.length || f.then || f.plus) q = walk(f, c, y + r, prev, el_); else { out.push({ k: `.${f.at}`, stub: true, at: f.at, x: c, y: y + r }); lines.push([prev, `.${f.at}`, el_]); } r += q.h; return q.mid; }); h = r; mid = (mids[0] + mids[2]) / 2; } else if (n.then) ({ h, mid } = walk(n.then, c, y, prev, el_));
      for (const o of own) o.y = mid; out.push(...own); return { h, mid };
    }, q = walk(R.tree(this.w)[key_], 0, 0, `k${key_}`, null); return { out, lines, rows: q.h, mid: q.mid, cols: Math.max(1, ...out.map((o) => o.x + 1)), split: Math.min(99, ...out.filter((o) => o.split).map((o) => o.x)), keys: R.KEYS.filter((k) => this.opened(k)) };
  }
  drawTree() {
    const P = this.tree, L = this.lay(), w = this.w, c = this.page_.classList; c.toggle('flat', L.rows <= 1); c.toggle('done', !this.at && !this.id && !this.looks && !this.hat); if (!this.wires) { this.wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); P.append(this.wires); }
    const BW = P.clientWidth, BH = P.clientHeight, D = this.side, key_ = this.on, lit = this.blank ? null : R.nextAt(this.S), pos = new Map(), all = [], HEAD = 116, GOAL = R.OPENS.crown, folds = L.keys.length * 48 + 64, tabs = this.up || D || (BH - folds) / L.rows < 40;
    // how far apart, along the line and across it. Too near for names side by side, they stand below and above in turn
    const long = D ? BH - 58 : BW - (tabs ? 22 : HEAD + 14), step = Math.max(34, Math.min(D ? 52 : 78, long / (L.cols + 0.15))), turns = !D && (tabs || step < 72), room = tabs ? BH - (D ? 54 : 62) : BH - folds, row = D ? 66 : Math.min(L.rows > 1 ? (tabs ? 50 : 76) : 84, room / L.rows), s = Math.min(42, step - 4, row - 4), put = (k, x, y, wd, h, o) => { pos.set(k, { x, y, w: wd, h }); all.push({ k, ...o }); }; let y0 = tabs ? 60 : 0, y = 0;
    const p = w.parts.find((q) => q.at === 'crown'), goal = { at: 'crown', goal: true, ...(p ? { id: p.id, card: p.card } : lit === 'crown' ? { plus: true, lit: true } : { far: true }) };
    if (tabs) { const side = D ? 62 : 112, b = Math.min(150, (BW - side) / 3), far = Math.min(BW, 3 * b + side); L.keys.forEach((k, i) => put(`k${k}`, i * (b + 6), 0, b, 44, { key: k })); put('hat', far - (D ? 44 : 94), D ? BH - 44 : 0, 44, 44, { hat: true }); put('goal', far - 44, 0, 44, 44, goal); } else {
      put('hat', 0, 2, HEAD + 60, 44, { hat: true, fold: true }); y = 48;
      for (const k of L.keys) { const on = k === key_, n = on ? 0 : this.partsOf(k).length; if (on) y0 = y; put(`k${k}`, 0, on ? y + (L.mid + 0.5) * row - 23 : y + 2, on ? HEAD : HEAD + n * 27 + (n ? 6 : 0), on ? 46 : 44, { key: k, fold: !on }); y += on ? L.rows * row : 48; } put('goal', (HEAD - 46) / 2, y + 10, 46, 46, goal);
    }
    for (const o of L.out) { const quiet = o.plus && !o.lit && !o.has && !(o.at === this.at && !this.id), z = o.stub ? 8 : quiet ? 24 : s, a = (tabs ? (D ? 56 : 14) : HEAD + 16) + (o.x + 0.5) * step, b = y0 + (o.y + 0.5) * row + (D ? (BW - L.rows * row) / 2 - y0 : 0); put(o.k, (D ? b : a) - z / 2, (D ? a : b) - z / 2, z, z, Object.assign(o, { quiet })); }
    const seen = new Set(all.map((o) => o.k)); for (const [k, e] of this.nodes) if (!seen.has(k)) { e.remove(); this.nodes.delete(k); }
    for (const o of all) this.node(o, pos.get(o.k), { tabs, D, turns, split: L.split, lit });
    const mid = (q) => [q.x + q.w / 2, q.y + q.h / 2], G = pos.get('goal'), F = pos.get(`k${L.keys[0]}`), W = this.wires; W.replaceChildren(); const wire = (cls, d, col) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('class', cls); e.setAttribute('d', d); if (col) e.style.stroke = col; W.append(e); };
    if (!tabs) wire('way', `M${HEAD / 2} ${F.y + F.h}V${G.y}`);
    for (const [a, b, col] of L.lines) { if (tabs && !D && a[0] === 'k') continue; const o = this.nodes.get(b).o; let [x0, y0_] = mid(pos.get(a)), [x1, y1] = mid(pos.get(b)); if (D) { y0_ += pos.get(a).h / 2; y1 -= pos.get(b).h / 2; } else { x0 += pos.get(a).w / 2; x1 -= pos.get(b).w / 2; } const mx = (x0 + x1) / 2, my = (y0_ + y1) / 2, d = `M${x0} ${y0_}C${D ? `${x0} ${my} ${x1} ${my}` : `${mx} ${y0_} ${mx} ${y1}`} ${x1} ${y1}`; wire(o.plus && o.at === this.at && !this.id && this.pick ? 'ghost' : '', d, col); if (o.id && o.id === this.fresh) wire('flow', d); }
  }
  node(o, q, { tabs, D, turns, split, lit }) {
    let e = this.nodes.get(o.k); const anew = !e; if (!e) { e = button(this.tree, '', null, () => this.press(e.o)); this.nodes.set(o.k, e); } e.o = o;
    const sel = (o.hat && this.hat) || !!(o.id && o.id === this.id) || !!(o.plus && !this.id && o.at === this.at), ghost = sel && o.plus && this.pick, call = o.key && o.key !== this.on && lit && keyOf(lit) === o.key, f = this.fresh;
    e.className = ['b nd', o.stub && 'stub', o.key && 'key_', o.key === this.on && 'on', o.fold && 'fold', o.hat && 'hat', o.plus && 'plus', o.goal && 'goal', o.far && 'far', (o.lit || call) && 'lit', o.quiet && 'quiet', sel && 'sel', ghost && 'ghost', ((o.id && f === o.id) || (o.hat && f === 'hat')) && 'born', o.key && f === `k${o.key}` && 'fresh'].filter(Boolean).join(' '); e.disabled = !!(o.stub || o.far);
    Object.assign(e.style, { width: `${q.w}px`, height: `${q.h}px`, transition: anew ? 'none' : '', transform: `translate(${q.x}px,${q.y}px)` });
    // its name: always, but behind a Split where there is little room; what one has pressed always
    if (o.hat) { const h = this.hat && this.pick || R.headOf(this.w), n = R.headInfo(h).name, face = `${h}|${q.w}|${this.blank}`; e.setAttribute('aria-label', `Weapon head: ${n}`); if (e.face === face) return; e.face = face; e.replaceChildren(); if (this.blank && !this.pick) this.sign('plus', 20, e, '#ffb877'); else e.append(thingArt(headItem(h), 32)); if (o.fold) el('span', '', e, this.blank && !this.pick ? 'Weapon head' : n); return; }
    const child = o.x > split, side = o.goal || (D && !child), card = ghost ? this.pick : o.card, rank = o.id ? R.rankOf(this.S, this.w, o.id) : 0, name = o.far ? `Final upgrade ${this.w.steps}/${R.OPENS.crown}` : o.goal && !card ? 'Final upgrade' : card ? nameOf(card) + (rank ? ` +${rank}` : '') : '', label = (o.goal && tabs) || (tabs && child && !sel) || !(card || o.goal) ? '' : name, where = side ? '' : turns && o.x % 2 ? 'up' : 'low';
    const folded = o.fold ? this.partsOf(o.key).map((p) => p.card) : [], face = [card, o.key, folded, label, where, turns, q.w].join('|'); e.setAttribute('aria-label', o.key ? KEYNAME[o.key] : name || (o.plus ? 'Add a module' : '')); if (e.face === face) return; e.face = face; e.replaceChildren(); const z = Math.min(q.w, q.h);
    if (o.key) { const h = el('span', 'kh', e); this.press_(o.key, h); el('span', '', h, KEYNAME[o.key]); h.classList.toggle('wordy', h.textContent.length > 8); for (const c of folded) this.sign(c, 18, e); } else if (!o.stub) this.sign(card || (o.plus ? 'plus' : 'crown'), Math.round(z * (card ? 0.74 : o.plus ? 0.48 : 0.72)), e, card ? null : o.far ? '#6a7280' : o.quiet ? '#6f7888' : '#ffb877'); if (label) el('span', `lb ${where} ${turns ? 'row1' : ''}`, e, label);
  }

  // ---- words, numbers, cards
  // what the key one looks at does. Longer than one reads at a glance: only what the chosen card changes, or the part one pressed; the tree and the figure tell the rest
  drawSay() {
    const E = this.say, w = this.w; E.replaceChildren(); E.className = 'say'; if (this.looks) return; if (!this.at && !this.id && !this.hat) {
      E.classList.add('three'); const row = (f, t) => { const p = el('p', '', E); f(el('b', '', p)); el('span', '', p, t); };
      for (const k of R.KEYS) { let n = 0; const L = []; for (const q of R.tell(w, k)) { n += q.w.length + 1; if (L.length && n > 68 && L[L.length - 1].endsWith('.')) break; L.push(q.w); } row((b) => { this.press_(k, b); b.append(KEYNAME[k]); }, L.join(' ')); } if (w.crown) row((b) => this.sign(w.crown, 24, b), `${nameOf(w.crown)}. ${R.line(w.crown, w, 'crown')}`); return;
    }
    const k = this.on, words = (v) => [...(k === 'move' && !v.keys.move ? [] : R.tell(v, k)), ...(v.crown ? [{ w: R.line(v.crown, v, 'crown'), ids: [] }] : [])], a = words(w).map((x) => x.w), other = this.shown !== w, len = (Q) => Q.reduce((n, x) => n + x.w.length + 1, 0); let L = words(this.shown).map((x) => { const i = a.indexOf(x.w); if (i >= 0) a.splice(i, 1); return { ...x, add: other ? i < 0 : typeof this.fresh === 'number' && x.ids.includes(this.fresh) }; });
    if (len(L) > 120) { let n = 0; for (const x of L) { x.s = n; if (x.w.endsWith('.')) n++; } const S = new Set(other ? [] : L.filter((x) => x.ids.includes(this.id)).map((x) => x.s)), N = L.filter((x) => x.add || S.has(x.s)); if (N.length) L = N.map((x, i) => (i ? x : { ...x, w: cap(x.w) })); else { let n = 0, end = 0; L.forEach((x, i) => { n += x.w.length + 1; if (n <= 120 && x.w.endsWith('.')) end = i + 1; }); L = L.slice(0, end || 1); } }
    for (const x of L.reduce((Q, q) => { const l = Q[Q.length - 1]; if (l?.add && q.add) l.w += ` ${q.w}`; else Q.push({ ...q }); return Q; }, [])) { el(x.add ? 'i' : 'span', '', E, x.w); E.append(' '); } for (const c of ['', 'long', 'vast']) { E.className = `say ${c}`; if (E.scrollHeight <= E.clientHeight + 1) break; }
  }
  drawLine() {
    const L = this.line, w = this.w, k = this.on; L.replaceChildren(); const h = el('h2', '', L), small = (t) => el('small', '', h, t); if (this.looks) h.append('Appearance'); else if (this.hat) { h.append(this.blank ? 'New weapon' : 'Weapon head'); if (!this.blank && this.list.length) small('Your modules stay on it'); } else if (!this.at && !this.id) { h.append('Complete'); small(`${this.ui.touchscreen ? 'Tap' : 'Click'} a module to replace or upgrade it`); } else if (this.crown) h.append('Final upgrade'); else {
      this.press_(k, h); h.append(KEYNAME[k]); let e = w.keys[k], t = ''; if (this.id) t = `Replace ${nameOf(this.part().card)}`; else for (const s of this.at.split('/').slice(1)) { e = s === 'then' ? e?.then : e?.fork?.[+s]; t = e?.do ? nameOf(e.do) + (s === 'then' ? '' : ` ${+s + 1}`) : ''; } if (t) small(t);
    }
    const B = (c, t, f) => { const b = button(L, 'do', null, f); this.hint(c, b); b.append(t); }; if (this.id) B('X', 'Remove', () => this.takeOut()); if (this.back_.length && this.fresh) B('Z', 'Undo', () => this.undo());
    const F = el('div', 'force', L), v = this.shown, a = this.power(w), b = this.power(v, this.done && this.id && !this.pick ? this.raised : this.S), X = R.strong(v), one = this.up || this.side; if (X) { const e = el('div', 'strong', F); e.append(hideMark(X.body)); el('em', '', e, 'Strong against '); el('span', '', e, X.name); el('em', '', e, ' enemies'); }
    if (!one) el('span', 'dmg', F, 'Damage'); const box = one ? button(F, 'two', null, () => this.many()) : F; for (const [n, q, t] of [[false, 'one', 'One enemy'], [true, 'five', 'Many enemies']]) { const e = one ? el('span', '', box) : button(box, '', null, () => this.five !== n && this.many()), x = Math.round(a[q] * 100), y = Math.round(b[q] * 100); e.classList.add('bar'); e.classList.toggle('on', this.five === n); el('span', 'tx', e, t); const i = el('i', '', e), u = (c, z) => { el('u', c, i).style.width = `${z}%`; }; if (y !== x) u(y > x ? 'up' : 'dn', wide(Math.max(a[q], b[q]))); u('', wide(Math.min(a[q], b[q]))); const m = el('span', 'nr', e, `${x}`); if (x !== y) { el('span', 'ar', m, '\u2192'); el('b', y > x ? 'up' : 'dn', m, `${y}`); } }
  }
  missing(P) { return P.filter((q) => q.have < q.n).map((q) => { const t = this.d.where(q.k); return `${q.name}: ${t[0].toLowerCase()}${t.slice(1)}.`; }); }
  // the store as it would be when the part one looks at has gone up by one, and how much stronger that makes its key, in percent
  get raised() { const { S, w, id } = this; return { ...S, ranks: { ...S.ranks, [S.on]: { ...S.ranks[S.on], [id]: R.rankOf(S, w, id) + 1 } } }; }
  gain() { const { w } = this, k = this.on; return Math.max(1, Math.round((R.force(w, k, this.raised) / R.force(w, k, this.S) - 1) * 100)); }
  power(w, S = this.S) { const p = R.power(w), k = R.KEYS.reduce((n, x) => n + R.force(w, x, S) / R.force(w, x), 0) / 3; return { one: p.one * k, five: p.five * k }; }
  // what one has for this place, as tiles, and beside them the one that is tried on. With nothing for it: who here leaves such a thing
  drawCards(again) {
    const C = this.cards, L = this.list, S = this.S, sig = `${S.on}|${this.blank}|${this.at}|${this.id}|${this.hat}|${L}|${this.looks}`, same = sig === this.dealt && !again, up = C.querySelector?.('.pool')?.scrollTop || 0; this.dealt = sig; C.replaceChildren(); C.className = `cards ${same ? 'same' : ''} ${this.looks ? 'looks' : ''}`; if (!this.looks && !this.hat && !this.at && !this.id) return;
    if (this.looks) { for (const id of S.looks) { const q = LOOKS.find((x) => x.id === id) || { id, name: cap(id) }, b = button(C, `card tile ${id === (this.w.look || 'plates') ? 'on' : ''}`, q.name, () => this.wear(id)); b.onfocus = b.onpointerenter = () => { this.look = id; this.show(); }; b.onpointerleave = () => { this.look = null; this.show(); }; } return; }
    if (!L.length) return this.drawNone(C); const at = this.pick ?? this.part()?.card, P = el('div', 'pool', C), pic = (c, n, p) => (this.hat ? p.append(thingArt(headItem(c), n)) : this.sign(c, n, p));
    for (const c of L) { const own = this.own(c), n = own ? 0 : this.hat ? S.heads[c] : S.mods[c], b = button(P, `mod ${c === at ? 'on' : ''}`, null, () => (c === at && !own ? this.act() : this.choose(c))); b.c = c; b.style.setProperty('--c', this.hat ? '#c9b78f' : colOf(c)); b.setAttribute('aria-pressed', String(c === at)); b.toggleAttribute('data-first', c === at); pic(c, this.up ? 30 : 36, b); el('span', 'nm', b, nameOf(c)); if (own) el('small', '', b, 'Equipped'); else if (n > 1) el('small', '', b, `x${n}`); b.onfocus = () => { if (b.matches(':focus-visible') && c !== at && !this.busy) this.choose(c); }; } C.append(this.drawOne(at, pic)); { const b = P.querySelector('.on'), y = b ? b.offsetTop - P.offsetTop : 0, h = P.clientHeight; P.scrollTop = !b || (y >= up && y + b.offsetHeight <= up + h) ? up : Math.max(0, y - h / 2 + b.offsetHeight / 2); }      // the chosen one is seen
  }
  drawOne(c, pic) {
    const own = this.own(c), cost = own ? this.price : [], poor = short(cost), b = el('div', `card on ${poor ? 'poor' : ''}`); b.c = c; b.style.setProperty('--c', this.hat ? '#c9b78f' : colOf(c)); pic(c, this.up ? 44 : this.side ? 36 : 78, b); el('span', 'nm', b, nameOf(c));
    el('span', 'ln', b, own ? `Upgrade: +${this.gain()}% ${this.crown ? 'total' : KEYNAME[this.on]} damage` : this.hat ? `${cap(R.WEAPON[R.headInfo(c).kind])}. ${R.headLine(c, this.blank ? null : this.w) || 'No bonus.'}` : R.line(c, this.id && !this.crown ? R.remove(this.w, this.id).weapon : this.w, this.id ? this.part().at : this.at));
    const old = this.id && this.part().card, out = own ? [] : (this.tried?.out || []).filter((x) => x !== old), more = poor ? this.missing(cost) : out.length ? [`Removes ${out.map(nameOf).join(', ')}.`] : []; if (more.length) { const h = el('span', 'wh', b); for (const t of more) el('span', '', h, t); }
    const D = el('span', 'price', b); for (const q of cost) { const e = el('span', `cost ${q.have < q.n ? 'no' : ''}`, D); e.append(heapPic(q.k, this.d.items)); const t = el('span', '', e); el('span', 'n', t, `${Math.min(q.have, 999)}/${q.n}`); el('small', '', t, q.name); }
    const g = button(b, `go ${poor ? 'lack' : ''}`, null, () => this.act()); if (poor) g.append('Not enough materials'); else { this.hint('E', g); g.append(own ? 'Upgrade' : this.blank ? 'Build' : this.id || this.hat ? 'Replace' : 'Add'); } return b;
  }
  drawNone(C) {
    const S = this.S, N = this.d.roster || [], L = (this.hat ? headsHere(N).map((x) => ({ ...x, card: x.head })) : sources(N, S, this.at)).slice(0, this.up ? 4 : 6), b = el('div', 'none', C); el('b', '', b, this.hat ? 'You have no other weapon heads' : 'You have no modules for this slot'); el('span', '', b, L.length ? 'Enemies on this planet that drop them:' : 'Enemies drop them'); const G = el('div', 'from', b);
    for (const x of L) { const e = el('div', 'src', G); if (this.hat) e.append(thingArt(headItem(x.card), 34)); else this.sign(x.card, 34, e); const t = el('span', '', e); el('b', '', t, nameOf(x.card)); el('small', '', t, x.spec.name); }
  }
  drawCmp() { const e = this.cmp, on = !!this.other && !this.looks; e.hidden = !on; if (!on) return; e.replaceChildren(); el('span', this.now ? 'on' : '', e, 'Now'); el('span', 'ar', e, '\u2192'); el('span', `new ${this.now ? '' : 'on'}`, e, `Preview: ${nameOf(this.pick)}`); }
  drawTop() {
    const T = this.guns, D = this.right, S = this.S; T.replaceChildren(); D.replaceChildren(); { let free = false; for (const k of R.SLOTS) { const w = S.weapons[k], on = this.blank ? k === this.blank : k === S.on; if (w) button(T, `gun ${on ? 'on' : ''}`, cap(R.WEAPON[w.kind]), () => this.gun(k)); else if (!free) { free = true; button(T, `gun ${on ? 'on' : ''} ${Object.keys(S.heads).length ? 'new' : ''}`, this.up || this.side ? '+' : '+ New weapon', () => this.gun(k)).setAttribute('aria-label', 'New weapon'); } } }
    if (S.looks.length > 1 && !this.blank) button(D, `do ${this.looks ? 'on' : ''}`, 'Appearance', () => { this.looks = !this.looks; this.look = null; this.pick = null; this.draw(); }); const b = button(D, 'try', null, () => this.play(true)); this.sign('play', 20, b, '#f0f2e8'); b.append('Try it'); this.hint('T', b);
  }

  // ---- what one does
  // the next thing to do on this weapon
  plain() { this.id = this.look = this.at = null; this.looks = false; this.hat = !!this.blank; if (!this.hat) this.at = R.nextAt(this.S); this.pick = this.list[0] || null; }
  focusCard() { [...this.cards.querySelectorAll('.mod')].find((x) => x.c === (this.pick ?? this.part()?.card))?.focus({ preventScroll: true }); }
  press(o) {
    if (this.busy) return; if (o.hat) { this.ui.pick(); this.fresh = null; this.now = this.looks = false; this.hat = true; this.at = this.id = null; this.pick = this.list[0] || null; return this.draw(); } if (this.blank) return; if (o.key) { const l = R.nextAt(this.S), L = R.open(this.w).filter((a) => keyOf(a) === o.key), p = this.partsOf(o.key).pop(); return L.length ? this.press({ plus: true, at: L.includes(l) ? l : L[L.length - 1] }) : p && this.press({ id: p.id }); }
    this.ui.pick(); this.fresh = null; this.now = this.looks = this.hat = false; this.id = o.id || null; this.at = o.id ? null : o.at; this.pick = o.id ? null : this.list[0] || null; this.draw();
  }
  choose(c) { if (this.busy) return; const kb = this.cards.contains(document.activeElement); this.ui.pick(); this.now = false; this.pick = this.own(c) ? null : c; this.fresh = null; this.draw(); if (kb) this.focusCard(); }
  // the one button of the chosen card
  act() { const c = this.pick || (this.id ? this.part().card : null); if (!c || this.busy) return; if (this.own(c) && short(this.price)) return this.ui.bus.emit('ui-no', {}); this.take(c); }
  async take(c) {
    const { d, S, id } = this, old = this.w, up = this.own(c), r = up ? R.rankUp(S, id, d.have) : this.hat ? R.setHead(S, this.blank || S.on, c) : this.tried; if (!r) return; const kb = !!document.activeElement?.matches?.(':focus-visible'), C = [...this.cards.children].find((e) => e.c === c && e.classList.contains('card')), hat = this.hat, to = [...this.nodes.values()].find((e) => (hat ? e.o.hat : id ? e.o.id === id : e.o.plus && e.o.at === this.at));
    if (!d.onArm(r)) { this.ui.bus.emit('ui-no', {}); return; } this.busy = true; if (up) this.back_.length = 0; else { this.back_.push(S); if (this.back_.length > 40) this.back_.shift(); } this.blank = null; this.hat = false; for (const e of this.cards.children) e.classList.add(e === C ? 'taken' : 'gone'); const calm = this.ui.calm; if (to && !calm) this.fly(C, to); await wait(calm ? 60 : 600); if (this.gone) return; this.ui.bus.emit(up ? 'rank' : 'card', { id: c });
    const w = this.w, was = this.at, opened = R.KEYS.filter((k) => old.steps < R.OPENS[k] && w.steps >= R.OPENS[k]); this.fresh = hat ? 'hat' : id || w.parts[w.parts.length - 1].id; this.pick = null; this.dealt = ''; if (id && !this.part(id)) { this.id = null; this.at = R.nextAt(this.S); } this.drawTree(); this.drawTop(); this.show(); this.drawCmp(); this.drawSay(); this.drawLine(); this.cards.replaceChildren(); await wait(calm ? 60 : 800); if (this.gone) return;
    if (!this.id) { this.at = was; this.plain(); } if (opened.length) { this.fresh = `k${opened[0]}`; const e = el('div', 'joy', this.page_); this.press_(opened[0], e); el('span', '', e, `Unlocked: ${KEYNAME[opened[0]]}`); setTimeout(() => e.remove(), 2600); } this.busy = false; const f = this.fresh; this.draw(true); if (kb) this.cards.querySelector('[data-first], .mod')?.focus({ preventScroll: true }); setTimeout(() => { if (this.fresh === f) this.fresh = 'undo'; }, 1800);
  }
  // what is paid goes from the card into the tree
  fly(C, to) {
    const O = rectOf(this.page_), k = this.k, L = [...C.querySelectorAll('.cost canvas')], q = rectOf(to), from = L.length ? L : [C.querySelector('canvas')];
    from.forEach((e, i) => { const a = rectOf(e), n = L.length ? 4 : 1; for (let j = 0; j < n; j++) { const f = e.cloneNode(true); f.getContext('2d').drawImage(e, 0, 0); f.classList.add('fly'); this.page_.append(f); const x0 = (a.left - O.left) / k, y0 = (a.top - O.top) / k, x1 = (q.left + q.width / 2 - a.width / 2 - O.left) / k, y1 = (q.top + q.height / 2 - a.height / 2 - O.top) / k, mx = (x0 + x1) / 2 + (j - (n - 1) / 2) * 90 + (i - 0.5) * 40, my = (y0 + y1) / 2 - 60 - j * 14; f.animate(Array.from({ length: 13 }, (_, u) => { const t = u / 12, g = 1 - t; return { transform: `translate(${g * g * x0 + 2 * g * t * mx + t * t * x1}px,${g * g * y0 + 2 * g * t * my + t * t * y1}px) scale(${1 - 0.62 * t})`, opacity: t > 0.92 ? 0.2 : 1 }; }), { duration: 460, delay: j * 45 + i * 60, easing: 'cubic-bezier(.45,0,.75,.6)', fill: 'both' }).onfinish = () => f.remove(); } });
  }
  set(S) { return this.d.onArm({ S, pay: [] }); }
  takeOut() { if (!this.id || this.busy) return; const S = this.S; if (!this.d.onArm({ ...R.take(S, this.id), pay: [] })) return; this.back_.push(S); this.plain(); this.fresh = 'undo'; this.ui.pick(); this.draw(true); }
  // one step back
  undo() { if (!this.back_.length || this.busy) return; const { known, looks } = this.S; this.set({ ...this.back_.pop(), known, looks }); this.fresh = this.blank = null; this.plain(); this.ui.pick(); this.draw(true); }
  wear(look) { const S = this.S, w = this.w; this.set({ ...S, weapons: { ...S.weapons, [S.on]: { ...w, look } } }); this.ui.bus.emit('look', { id: look }); this.plain(); this.draw(true); }
  gun(k) { if (this.busy || !k || k === (this.blank || this.S.on)) return; const has = !!this.S.weapons[k]; if (!has && k !== R.SLOTS.find((x) => !this.S.weapons[x])) return; this.blank = has ? null : k; if (has) this.set({ ...this.S, on: k }); this.back_.length = 0; this.fresh = null; this.now = false; this.plain(); this.ui.pick(); this.draw(true); }
  flip() { if (!this.other || this.busy) return; this.now = !this.now; this.drawSay(); this.drawLine(); this.drawCmp(); this.show(); }
  many() { this.five = !this.five; this.draw(); }

  // ---- Try it: the picture takes the whole window, and one fights in it
  play(on, again) {
    if (this.busy || (on === this.playing && !again)) return; this.playing = on; this.root.classList.toggle('play', on); this.root.classList.toggle('glass', !!this.ui.touchscreen); this.hud?.remove(); this.hud = null; document.activeElement?.blur?.(); if (!on) { this.pv.drive(false); this.draw(true); this.focusCard(); return; }
    this.show(); this.shade(); this.pv.with(null); this.pv.drive(true); const H = this.hud = el('div', 'hud_', this.page_), b = button(H, 'do back_', null, () => this.play(false)), K = this.ui.touchscreen ? null : el('div', 'keys', H), L = this.pv.labels(); this.hint(this.ui.input?.last === 'pad' ? 'Start' : 'T', b); b.append('Back'); this.K = []; if (!K) return; { const s = el('span', '', K); key(s, L.walk || 'WASD'); s.append('Walk'); }
    for (const k of R.KEYS) if (k !== 'move' || this.w.keys.move) { const s = el('span', '', K), f = el('span', 'fill', s); this.press_(k, f); s.append(k === 'move' ? nameOf(this.w.keys.move.do) : KEYNAME[k]); this.K.push([k, s]); }
  }
  fills() { const w = this.pv.waits; for (const [k, e] of this.K) { const v = Math.round((1 - Math.min(1, w[k] || 0)) * 100); if (e.v !== v) { e.v = v; e.style.setProperty('--v', `${v}%`); e.classList.toggle('wait', v < 100); } } }

  // ---- hands
  key(c, e) {
    if (this.playing) { if (c === 'KeyT' || c === 'Escape' || c === 'KeyQ') { if (!e.repeat) this.play(false); } else if (!e.repeat) this.pv.down(c); return true; } if (e.repeat && !/Arrow|Key[WASD]/.test(c)) return true; const f = document.activeElement, n = /^Digit([1-3])$/.exec(c);
    if (c === 'KeyE' && !(f && f !== document.body && this.root.contains(f))) this.act(); else if (c === 'KeyT') this.play(true); else if (c === 'KeyX') this.takeOut(); else if (c === 'KeyZ') this.undo(); else if (c === 'KeyF') this.many(); else if (n) this.gun(n[1]); else return false; return true;
  }
  main() { this.flip(); }
  back() { if (this.playing) this.play(false); else if (this.id || this.looks) { this.fresh = null; this.plain(); this.draw(); } else return false; return true; }
}
