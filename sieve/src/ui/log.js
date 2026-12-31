// Worlds, the page of the book that remembers places. ui.open('worlds', game.atlas.page()) with { atlas, rows, course: { key, name, d } | null, onGo(row), onClear(), onChange() }
// Two parts, which the map can show beside its picture as well (its data the same):
//   new LogList(ui, parent, data, { width, height, keep, onSelect(row), onChoose(row) })      search, order, lines, pages.  .go(key) .sync() .move(dir) .key(code) .state() .update()
//   new LogPlace(ui, parent, data, { keep, onLeave(), onChange(), panel(row) -> what the map says of it (panel.js) instead of picture and facts, go: words for setting off, onDone(what) after something was given })                             .show(row) .focus() .back() .move(dir) .state() .update()
// A line is a real button with one whole label. Only those of one page exist, so a log of thousands is as quick as one of ten. What is typed goes in as text, never as markup.
import { el, clear, button } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { step } from './nav.js';
import { worldDisc, sunDisc } from './icons.js';
import { Pix, FINE, css, bayer, grain } from './pix.js';
import { far, span } from './text.js';
import { looks } from './panel.js';
import { order, search, regionName, ORDERS, PINS, STEPS, LONG } from '../game/atlas.js';
import { toneOf, NAME } from '../essence/tones.js';

const SOFT = [194, 201, 201], DIM = [143, 151, 163], PALE = [240, 242, 232], WARM = [255, 184, 119], tau = Math.PI * 2;
// ---- signs, nine by nine: they differ by shape, not only by colour
const DOTS = {
  flag: ['.##......', '.#####...', '.#######.', '.#######.', '.#####...', '.##......', '.#.......', '.#.......', '.#.......'], star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '.##.#.##.', '.#.....#.', '.........'], diamond: ['....#....', '...###...', '..#####..', '.#######.', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  ring: ['..#####..', '.##...##.', '##.....##', '#.......#', '#.......#', '#.......#', '##.....##', '.##...##.', '..#####..'], arrow: ['....#....', '...###...', '..#####..', '.#######.', '#########', '...###...', '...###...', '...###...', '...###...'], cross: ['##.....##', '###...###', '.###.###.', '..#####..', '...###...', '..#####..', '.###.###.', '###...###', '##.....##'],
  s0: ['.........', '.........', '.........', '.........', '....#....', '.........', '.........', '.........', '.........'], seen: ['.........', '.........', '..#####..', '.#..#..#.', '#..###..#', '.#..#..#.', '..#####..', '.........', '.........'], s1: ['.........', '..#.#.#..', '.........', '.#.....#.', '.........', '.#.....#.', '.........', '..#.#.#..', '.........'],
  s2: ['.........', '..#####..', '.#.....#.', '.#.....#.', '.#.....#.', '.#.....#.', '.#.....#.', '..#####..', '.........'], s3: ['.........', '..#####..', '.#.....#.', '.#..#..#.', '.#.###.#.', '.#..#..#.', '.#.....#.', '..#####..', '.........'], s4: ['....#....', '..#####..', '.#.....#.', '.#..#..#.', '##.###.##', '.#..#..#.', '.#.....#.', '..#####..', '....#....'], home: ['....#....', '...###...', '..#####..', '.#######.', '#########', '.#######.', '.###.###.', '.###.###.', '.###.###.'],
}, LINES = { flag: [[1.6, 8.6], [1.6, 0.5], [8.4, 2.9], [1.6, 5.4]], diamond: [[4.5, 0], [8.6, 4.5], [4.5, 9], [0.4, 4.5]], arrow: [[4.5, 0], [8.8, 4.6], [6.1, 4.6], [6.1, 9], [2.9, 9], [2.9, 4.6], [0.2, 4.6]], home: [[4.5, 0.3], [9, 4.4], [7.8, 4.4], [7.8, 8.8], [5.4, 8.8], [5.4, 6], [3.6, 6], [3.6, 8.8], [1.2, 8.8], [1.2, 4.4], [0, 4.4]] };
function fine(g, name, c) {
  const ring = (r) => { g.beginPath(); g.arc(4.5, 4.5, r, 0, tau); }, dot = (r) => { ring(r); g.fill(); }; g.fillStyle = g.strokeStyle = css(c); g.lineWidth = 1; g.lineJoin = g.lineCap = 'round'; const L = LINES[name];
  if (L) { g.beginPath(); for (const [x, y] of L) g.lineTo(x, y); g.closePath(); g.fill(); g.lineWidth = 0.5; g.stroke(); } else if (name === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.9 : 4.6, a = i * tau / 10; g.lineTo(4.5 + Math.sin(a) * r, 4.8 - Math.cos(a) * r); } g.closePath(); g.fill(); } else if (name === 'ring') { g.lineWidth = 1.7; ring(3.5); g.stroke(); } else if (name === 'cross') { g.lineWidth = 2; g.beginPath(); g.moveTo(1.3, 1.3); g.lineTo(7.7, 7.7); g.moveTo(7.7, 1.3); g.lineTo(1.3, 7.7); g.stroke(); }
  else if (name === 's0') dot(0.8); else if (name === 'seen') { g.beginPath(); g.moveTo(0.4, 4.5); g.quadraticCurveTo(4.5, 0, 8.6, 4.5); g.quadraticCurveTo(4.5, 9, 0.4, 4.5); g.stroke(); dot(1.2); } else { if (name === 's1') g.setLineDash([1.2, 1.62]); ring(3); g.stroke(); g.setLineDash([]); if (name !== 's1' && name !== 's2') dot(1.25); if (name === 's4') { g.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(4.5 + x * 3, 4.5 + y * 3); g.lineTo(4.5 + x * 4.4, 4.5 + y * 4.4); } g.stroke(); } }
}
export function sign(name, c = SOFT, k = 1) { const P = new Pix(9); if (FINE.on) P.vec((g) => fine(g, name, c)); else P.ascii(DOTS[name], { '#': c }); const v = (k > 1 ? P.big(k) : P).canvas(); v.setAttribute('aria-hidden', 'true'); return v; }
const stepSign = (r) => sign(r.step === 0 && r.seen ? 'seen' : `s${r.step}`, r.step === 4 ? WARM : r.step >= 2 ? SOFT : DIM);
// what is not known: a dim soft disc, the same for every place. It is given nothing of the world, so it can tell nothing of it
export function veiled(of) { const P = grain(of), c = of / 2; if (FINE.on) P.vec((g) => { const q = g.createRadialGradient(c * 0.9, c * 0.85, 0, c, c, c * 0.88); q.addColorStop(0, css([96, 104, 118], 0.62)); q.addColorStop(0.55, css([78, 86, 100], 0.42)); q.addColorStop(1, css([60, 68, 82], 0)); g.fillStyle = q; g.fillRect(0, 0, of, of); }); else for (let y = 0; y < of; y++) for (let x = 0; x < of; x++) { const k = 1 - Math.hypot(x + 0.5 - c, y + 0.5 - c) / (c * 0.88); if (k > 0 && k * 1.15 > bayer(x, y)) P.set(x, y, [78, 86, 100], 0.55); } return P.canvas(); }
const face = (d, r, of) => { const w = d.atlas.world(r), c = r.star ? sunDisc(r.sun > 2 ? toneOf(r.sun) : 0, of) : w ? worldDisc(w, of) : veiled(of); c.setAttribute('aria-hidden', 'true'); return c; };

// in a line: in the drawn look the picture is made larger and shown small, or a world that is mostly night is a few loose specks
const small = (d, r) => { const c = face(d, r, FINE.on && r.clear && !r.star ? 28 : 13); c.style.width = c.style.height = 'calc(var(--u) * 13)'; return c; };
const day = (t) => (t > 1e9 ? new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''), short = (r) => (r.here ? 'here' : r.m >= 0 ? far(r.m) : r.d < 0.05 ? 'near' : `${r.d < 9.95 ? r.d.toFixed(1) : Math.round(r.d).toLocaleString('en-US')} ly`), known = (r) => (r.star ? (r.step ? 'visited' : [looks(r.hint).toLowerCase(), 'not visited'].filter(Boolean).join(', ')) : r.step === 0 ? (r.seen ? 'seen from the window' : 'not known') : STEPS[r.step]);
export const labelOf = (r) => [r.name, r.true, r.star ? 'star' : '', r.here ? 'you are here' : r.m >= 0 ? `${far(r.m)} away` : r.d < 0.05 ? 'near' : `${span(r.d)} away`, known(r), r.home ? 'home' : '', r.pin ? `pin: ${PINS[r.pin]}` : '', r.fav >= 0 ? `favourite ${r.fav + 1}` : '', r.note ? 'has a note' : '', r.course ? 'course set' : ''].filter(Boolean).join(', ');
async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); return ok; } }

// ---- the lines
export class LogList {
  constructor(ui, parent, d, o) {
    this.ui = ui; this.d = d; this.o = o; const k = o.keep || {}, r = this.root = el('div', 'log', parent); r.style.width = `${o.width / 10}rem`; this.by = k.by || d.atlas.d.view.order || 'near'; this.sel = k.sel || null; this.at = 0; this.text = k.text || '';
    const s = el('div', 'lfind', r), l = el('label', '', s, 'Search'), i = this.input = el('input', '', s); l.htmlFor = i.id = 'ui-find'; i.type = 'text'; i.maxLength = 60; i.spellcheck = false; i.autocomplete = 'off'; i.enterKeyHint = 'search'; i.placeholder = 'a name, a note, a pin'; i.setAttribute('data-find', ''); i.value = this.text; i.addEventListener('input', () => { this.text = i.value; this._fill(true); }); i._enter = () => this.enter(); this.n = el('span', 'lcount', s); this.n.setAttribute('role', 'status');
    const b = el('div', 'lorder', r); b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Order'); this.tabs = ORDERS.map(([id, w]) => { const q = button(b, 'pick', w, () => { this.by = id; d.atlas.d.view.order = id; ui.bus.emit('ui-move', {}); this.sort(); }); q._id = id; return q; });
    if (d.course) { const c = el('div', 'lcourse', r), w = button(c, 'pick cto', null, () => this.go(d.course.key)); el('span', '', w, `Target: ${d.course.name}`); el('i', '', w, d.course.d < 0.05 ? '' : span(d.course.d)); button(c, 'act', 'Clear target', () => { ui.pick(); d.onClear?.(); ui.refresh(); }); }
    this.tall = ui.touchscreen ? Math.max(24, Math.ceil(44 / ui.u)) : 16; this.per = Math.max(3, Math.floor((o.height - (ui.touchscreen ? 82 : 60) - (d.course ? (ui.touchscreen ? 30 : 20) : 0)) / this.tall)); this.box = el('div', `lines ${ui.touchscreen ? 'deep' : ''}`, r); this.box.style.setProperty('--row', `${this.tall / 10}rem`); this.box.style.height = `${this.per * this.tall / 10}rem`; this.foot = el('div', 'leaves many', r);
    // the wheel and a finger turn the page
    let w = 0, y = null; this.box.addEventListener('wheel', (e) => { e.preventDefault(); if (performance.now() - w < 130 || Math.abs(e.deltaY) < 4) return; w = performance.now(); this.turn(this.at + Math.sign(e.deltaY)); }, { passive: false }); this.box.addEventListener('pointerdown', (e) => { y = e.pointerType === 'mouse' ? null : e.clientY; this.swiped = false; }); this.box.addEventListener('pointerup', (e) => { if (y === null) return; const q = y - e.clientY; y = null; if (Math.abs(q) > 34) { this.swiped = true; this.turn(this.at + Math.sign(q)); } });
    this.sort();
  }
  get row() { return this.L.find((r) => r.key === this.sel) || null; }
  state() { return { by: this.by, sel: this.sel, text: this.text }; }
  sort() { for (const b of this.tabs) { b.classList.toggle('here', b._id === this.by); b.setAttribute('aria-pressed', String(b._id === this.by)); } this.all = order(this.d.rows, this.by); this._fill(); }
  // what of it is shown, and how it lies on its pages: by region each has its name over it, and again where it goes on
  _fill(first = false) {
    const T = this.text.trim(), A = this.d.atlas; let L = T ? search(this.all, T, A) : this.all; if (T) { const F = A.find(T).map((r) => this.d.rows.find((x) => x.key === r.key) || { ...r, found: true }).filter((r) => !L.some((x) => x.key === r.key)).sort((a, b) => a.d - b.d); L = [...F, ...L]; } this.L = L; const P = this.pages = [[]]; let last = null;
    for (const r of L) { let p = P[P.length - 1]; const head = this.by === 'region' && !r.found; if (p.length >= this.per || (head && r.region !== last && p.length >= this.per - 1)) P.push(p = []); if (head && (r.region !== last || !p.length)) p.push({ head: A.name(`r${r.region}`) || regionName(r.region) }); p.push(r); last = head ? r.region : null; }
    if (first || !L.some((r) => r.key === this.sel)) this.sel = (!first && L.find((r) => r.here && !r.star)?.key) || L[0]?.key || null; this.at = Math.max(0, P.findIndex((p) => p.some((r) => r.key === this.sel))); const own = L.filter((r) => !r.found).length; this.n.textContent = T ? (own < L.length && !own ? 'Not in your log' : L.length ? `${own.toLocaleString('en-US')} of ${this.all.length.toLocaleString('en-US')}` : 'Nothing found') : ''; this.draw(); this.tell();
  }
  draw() {
    const b = clear(this.box), P = this.pages; this.rows = []; for (const r of P[this.at]) { if (r.head) { el('h3', 'lhead', b, r.head); continue; } this.rows.push(this._line(b, r)); } if (!this.L.length) el('p', 'empty', b, this.text ? 'No place by that name, pin or note' : 'No worlds yet');
    const f = clear(this.foot); if (P.length > 1) { const t = (w, n, name) => { const q = button(f, 'turnl', w, () => { ui.bus.emit('ui-move', {}); this.turn(n); }); q.tabIndex = -1; q.disabled = n < 0 || n >= P.length; q.setAttribute('aria-label', name); }, ui = this.ui; t('\u2190', this.at - 1, 'page before'); el('span', '', f, `${this.at + 1} of ${P.length}`); t('\u2192', this.at + 1, 'next page'); }
  }
  _line(b, r) {
    const q = button(b, 'lrow', null, () => { if (this.swiped) { this.swiped = false; return; } const was = this.pressed === r.key; this.pick(r); this.pressed = r.key; if (!this.ui.touchscreen && (was || this.ui.root.classList.contains('bykeys'))) { this.ui.pick(); this.o.onChoose?.(r); } }); q._k = r.key; q.setAttribute('aria-label', labelOf(r)); const s = el('span', 'lsign', q); s.append(small(this.d, r));
    const n = el('span', 'lname', q); el('b', '', n, r.name || r.true); if (r.name) el('i', '', n, r.true); else if (r.moonOf || r.star) el('i', '', n, r.star ? looks(r.hint).toLowerCase() || 'star' : `moon of ${r.of}`); const m = el('span', 'lmarks', q); if (r.home) m.append(sign('home', PALE)); if (r.pin) m.append(sign(PINS[r.pin], WARM)); if (r.fav >= 0) el('u', '', m, String(r.fav + 1)); el('span', `lfar ${r.course ? 'on' : ''}`, q, short(r)); el('span', 'lstep', q).append(stepSign(r)); q.addEventListener('focus', () => this.pick(r)); if (r.key === this.sel) { q.classList.add('sel'); q.setAttribute('data-first', ''); } return q;
  }
  pick(r) { if (this.sel === r.key && this.told === r.key) return; this.sel = r.key; for (const q of this.rows) q.classList.toggle('sel', q._k === r.key); this.tell(); }
  tell() { const r = this.row; this.told = r?.key; this.o.onSelect?.(r); }
  focus() { (this.rows.find((q) => q._k === this.sel) || this.rows[0])?.focus({ preventScroll: true }); }
  turn(n, end = false) { if (n < 0 || n >= this.pages.length) return false; const had = this.box.contains(document.activeElement) || end !== false; this.at = n; const L = this.pages[n].filter((r) => r.key), r = end === 'last' ? L[L.length - 1] : L[0]; this.sel = r.key; this.draw(); this.tell(); if (had) this.focus(); return true; }
  // to one place, wherever it is in the log
  go(key) { if (!key) { this.ui.bus.emit('ui-no', {}); return; } if (!this.L.some((r) => r.key === key)) { this.text = this.input.value = ''; } this.sel = key; this._fill(); this.focus(); }
  enter() { if (!this.L.length) { this.ui.bus.emit('ui-no', {}); return; } if (this.L.length === 1) this.o.onChoose?.(this.L[0]); else this.focus(); }
  // something was given to a place: its line says so, and it stays where it is until the order is asked for again
  sync() { const A = this.d.atlas; for (const r of this.d.rows) { r.name = A.name(r.key); r.note = A.note(r.key); r.pin = A.pin(r.key); r.fav = A.favOf(r.key); r.home = A.home() === r.key; r.q = null; } const h = this.box.contains(document.activeElement); this.draw(); if (h) this.focus(); }
  move(dir) {
    const k = this.rows.indexOf(document.activeElement); if (k < 0 || dir === 'left') return false; if (dir === 'right') { this.o.onChoose?.(this.row); return true; } if (dir === 'down' && k === this.rows.length - 1) { if (!this.turn(this.at + 1, 'first')) return true; } else if (dir === 'up' && k === 0) { if (!this.turn(this.at - 1, 'last')) return false; } else this.rows[k + (dir === 'down' ? 1 : -1)].focus({ preventScroll: true }); this.ui.bus.emit('ui-move', {}); return true;
  }
  key(c) {
    const A = this.d.atlas; if (c === 'KeyF' || c === 'Slash') { this.input.focus(); this.input.select(); return true; } if (c === 'KeyH') { this.go(A.home()); return true; } if (/^Digit[1-9]$/.test(c)) { this.go(A.fav(+c[5] - 1)); return true; } if (c === 'Comma') { this.go(this.d.rows.reduce((m, r) => (r.last && !r.here && (!m || r.last > m.last) ? r : m), null)?.key); return true; }
    const n = { PageDown: this.at + 1, PageUp: this.at - 1, Home: 0, End: this.pages.length - 1 }[c]; if (n === undefined) return false; this.turn(n, c === 'End' ? 'last' : 'first'); return true;
  }
  // words about the worlds themselves (their natures, whether there is a sea) are worked out only once somebody searches, a few milliseconds a frame
  update() { if (!this.text.trim() || this.learnt) return; const t = performance.now(), W = this.d.rows; let i = this.li || 0, more = false; for (; i < W.length && performance.now() - t < 5; i++) { const r = W[i]; if (r.more !== undefined || r.star || r.step < 2) continue; const had = !!r.world, w = this.d.atlas.world(r); r.more = [...w.nature.map((x) => NAME[x]), w.land.sea !== null ? 'sea' : ''].join(' ').toLowerCase(); if (!had) r.world = null; more = true; } this.li = i; if (i >= W.length) this.learnt = true; if (more && (this.learnt || (this.turns = (this.turns || 0) + 1) % 12 === 0)) { const was = this.L.length, on = document.activeElement === this.input; if (search(this.all, this.text, this.d.atlas).length !== was && (on || !this.root.contains(document.activeElement))) this._fill(on); } }
}

// ---- one place: what one knows of it, what one wrote on it, and what one can do
export class LogPlace {
  constructor(ui, parent, d, o) { this.ui = ui; this.d = d; this.o = o; this.root = el('div', 'lplace', parent); this.root.setAttribute('role', 'group'); this.root.addEventListener('focusin', (e) => e.target.scrollIntoView({ block: 'nearest' })); this.mode = o.keep?.mode || null; this.key = this.mode ? o.keep.key : null; this.draft = o.keep?.draft ?? null; }
  state() { return { mode: this.mode, key: this.key, draft: this.field ? this.field.value : null }; }
  show(r) { if (r?.key !== this.key) { this._stay(); this.mode = null; } this.r = r; this.key = r?.key || null; this.draw(); }
  // a note half written is kept when one looks at something else
  _stay() { if (this.mode === 'note' && this.field && this.r) this._set('note', this.field.value, true); }
  dispose() { this._stay(); this.field = null; }
  _set(what, v, quiet = false) { const A = this.d.atlas, r = this.r; if (what === 'fav') { if (A.fav(v) === r.key) A.fav(v, null); else A.fav(v, r.key); } else if (what === 'home') A.home(r.key); else A[what](r.key, v); this.d.onChange?.(); if (r.found && !this.d.rows.some((x) => x.key === r.key)) { r.found = false; this.d.rows.push(r); } this.o.onChange?.(quiet); }
  _done(what, v) { this.ui.pick(); this.field = null; this._set(what, v); const m = this.mode; this.mode = null; this.draw(); this.focus(m || what); this.o.onDone?.(m || what); }
  open(m) { this.ui.pick(); this.mode = m; this.draw(); const f = this.root.querySelector('[data-here]'); f?.focus({ preventScroll: true }); if (f?.select && m === 'name') f.select(); }
  focus(id = 'go') { (this.root.querySelector(`[data-id="${id}"]`) || this.root.querySelector('button, input'))?.focus({ preventScroll: true }); }
  back() { if (this.mode) { if (this.mode === 'note') this._stay(); const m = this.mode; this.field = null; this.mode = null; this.draw(); this.focus(m); this.o.onDone?.(null); return true; } if (this.root.contains(document.activeElement)) { this.o.onLeave?.(); return true; } return false; }
  move(dir) { if (!this.root.contains(document.activeElement)) return false; if (step(this.root, dir)) { this.ui.bus.emit('ui-move', {}); return true; } if (dir === 'left' && !this.mode) { this.o.onLeave?.(); return true; } return !!this.mode; }
  draw() {
    const { ui, r } = this, b = clear(this.root); this.pic = null; this.field = null; if (!r) return; this.root.setAttribute('aria-label', r.name || r.true); const h = el('h1', 'lwhat', b); el('span', '', h, r.name || r.true); const size = ui.tall ? 57 : ui.H < 330 ? 57 : 89, w = r.clear && !r.star ? this.d.atlas.world(r) : null;
    const M = this.o.panel?.(r); if (M) { el('p', 'lof', b, M.sub); if (this.mode) { this[`_${this.mode}`](b, b); return; } el('p', 'lof', b, M.away); if (r.note) el('p', 'lnote', b, r.note); if (M.say) el('p', 'msay', b, M.say); if (M.more) el('p', 'mmore', b, M.more); this._acts(b); if (M.lines.length) { const d = el('dl', 'mlines', b); for (const l of M.lines) { const q = el('div', '', d); el('dt', '', q, l.name); el('dd', '', q, l.text); } } return; }
    el('p', 'lof', b, [r.name && r.true, r.star ? `${/^[AEIOU]/.test(NAME[r.sun > 2 ? toneOf(r.sun) : 0]) ? 'an' : 'a'} ${NAME[r.sun > 2 ? toneOf(r.sun) : 0]} star` : r.moonOf ? `moon of ${r.of}` : `under ${this.d.atlas.name(r.sun) || r.of}`].filter(Boolean).join(', ')); const m = el('div', 'nature', b); this.pic = el('div', 'lpic', m); this.pic.style.width = this.pic.style.height = `${size / 10}rem`; this.size = size; this.wait = this.o.now ? 0 : 0.09; this.o.now = false; if (this.wait === 0) this._pic(); const q = el('div', '', m);
    if (this.mode) { this[`_${this.mode}`](b, q); return; } const f = el('ul', 'facts', q), say = (t, c = '') => t && el('li', c, f, t); say(r.star ? (r.step ? 'Visited' : 'Not visited') : r.step === 0 ? (r.seen ? 'Seen from the window' : 'Not known') : r.step === 1 ? 'Not visited' : STEPS[r.step][0].toUpperCase() + STEPS[r.step].slice(1), 'lit'); say(r.here ? '' : r.m >= 0 ? `${far(r.m)} away` : r.d < 0.05 ? '' : `${span(r.d)} away`); say(!r.star && r.first ? `First visit ${day(r.first)}` : r.star && r.first ? `First seen ${day(r.first)}` : ''); say(r.last && r.visits > 1 && day(r.last) !== day(r.first) ? `Last visit ${day(r.last)}` : ''); say(r.visits > 1 ? `Landed ${r.visits === 2 ? 'twice' : `${r.visits} times`}` : ''); say(r.planted ? `${r.planted} planted` : ''); say(this.d.atlas.name(`r${r.region}`) || regionName(r.region));
    if (r.note) el('p', 'lnote', b, r.note); this._acts(b);
  }
  _acts(b) {
    const { ui, r } = this, a = el('div', 'acts lacts', b), A = this.d.atlas, act = (id, t, on, mark) => { const x = button(a, `act ${id === 'go' ? 'main' : ''}`, t, on); x.dataset.id = id; if (mark) x.append(mark); return x; };
    if (r.course) act('go', 'Clear target', () => { ui.pick(); this.d.onClear?.(); ui.refresh(); }); else if (r.here) el('span', 'aside', a, r.home ? 'You are home' : 'You are here'); else act('go', this.o.go || 'Set as target', () => { ui.pick(); this.d.onGo?.(r); });
    const c = act('copy', 'Copy name', async () => { ui.pick(); c.textContent = (await copy(r.true)) ? 'Copied' : r.true; setTimeout(() => { c.textContent = 'Copy name'; }, 2200); }); act('name', r.name ? 'Change name' : 'Name it', () => this.open('name')); act('note', r.note ? 'Change note' : 'Write a note', () => this.open('note')); act('pin', 'Pin', () => this.open('pin'), r.pin ? sign(PINS[r.pin], WARM) : null).setAttribute('aria-label', r.pin ? `Pin: ${PINS[r.pin]}` : 'Pin'); act('fav', r.fav >= 0 ? `Favourite ${r.fav + 1}` : 'Favourite', () => this.open('fav')); if (r.home) { if (!r.here) el('span', 'aside', a, 'This is home'); } else if (!r.star && r.step >= 3) act('home', 'Make it home', () => { ui.pick(); this._set('home'); this.draw(); this.root.querySelector('button')?.focus({ preventScroll: true }); });
  }
  _pic() { if (!this.pic || !this.r) return; this.pic.replaceChildren(face(this.d, this.r, this.size)); this.wait = -1; }
  update(dt) { if (this.wait > 0 && (this.wait -= dt) <= 0) this._pic(); }          // one goes quickly down a list without waiting for pictures
  _keys(b, yes, gone) { const a = el('div', 'acts arow', b); button(a, 'act main', 'Save', yes); if (gone) button(a, 'act', 'Take off', gone); button(a, 'act', 'Cancel', () => { if (this.mode === 'note') { this.field = null; this.mode = null; this.draw(); this.focus('note'); this.o.onDone?.(null); } else this.back(); }); }
  _write(b, what, tag, label) { const s = el('div', `lwrite ${what}`, b), l = el('label', '', s, label), i = this.field = el(tag, '', s), n = el('span', 'aside', s), count = () => { n.textContent = `${i.value.length} of ${LONG[what]}`; }; l.htmlFor = i.id = `ui-${what}`; if (tag === 'input') i.type = 'text'; else i.rows = 4; i.maxLength = LONG[what]; i.spellcheck = false; i.autocomplete = 'off'; i.value = this.draft ?? this.r[what]; this.draft = null; i.setAttribute('data-here', ''); i.addEventListener('input', count); count(); i._enter = () => this._done(what, i.value); this._keys(b, i._enter, this.r[what] ? () => this._done(what, '') : null); }
  _name(b) { this._write(b, 'name', 'input', 'Your name for it'); } _note(b) { this._write(b, 'note', 'textarea', 'Your note'); }
  _pin(b) { const g = el('div', 'lpins', b); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Pin'); for (let i = 1; i < PINS.length; i++) { const q = button(g, `cell ${this.r.pin === i ? 'sel' : ''}`, null, () => this._done('pin', i)); q.append(sign(PINS[i], WARM, 2)); q.setAttribute('aria-label', PINS[i]); q.setAttribute('aria-pressed', String(this.r.pin === i)); if (i === (this.r.pin || 1)) q.setAttribute('data-here', ''); } const a = el('div', 'acts arow', b); if (this.r.pin) button(a, 'act', 'Take off', () => this._done('pin', 0)); button(a, 'act', 'Cancel', () => this.back()); }
  _fav(b) { const A = this.d.atlas, g = el('div', 'lfavs', b); for (let i = 0; i < 9; i++) { const k = A.fav(i), at = k && (A.name(k) || this.d.rows.find((r) => r.key === k)?.true || A.row(k).true), q = button(g, `act ${k === this.r.key ? 'here' : ''}`, null, () => this._done('fav', i)); el('u', '', q, String(i + 1)); el('span', '', q, k === this.r.key ? 'this one, take it off' : at || 'free'); q.setAttribute('aria-label', `Favourite ${i + 1}: ${k === this.r.key ? 'this one, take it off' : at || 'free'}`); if (i === (this.r.fav >= 0 ? this.r.fav : Math.max(0, A.d.fav.indexOf(null)))) q.setAttribute('data-here', ''); } const a = el('div', 'acts arow', b); button(a, 'act', 'Cancel', () => this.back()); }
}

export class Worlds {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Worlds'); heading(ui, r, 'worlds'); this.page = pages(ui, 'worlds'); const body = el('div', 'body two worlds', r), left = el('div', 'left', body), right = el('div', 'right', body), wide = Math.min(ui.W, 700) - 48;
    this.place = new LogPlace(ui, right, d, { keep: keep?.place, now: true, onLeave: () => this.list.focus(), onChange: () => this.list.sync() }); this.list = new LogList(ui, left, d, { width: ui.tall ? ui.W - 24 : wide - (ui.W < 560 ? 216 + 18 : ui.W < 620 ? 250 + 18 : 270 + 28), height: ui.tall ? ui.H - 82 - (ui.touchscreen ? 262 : 230) : ui.H - 82, keep: keep?.list, onSelect: (x) => this.place.show(x), onChoose: () => this.place.focus() });
    const go = (c) => () => this.list.key(c); footing(ui, r, ui.touchscreen ? [] : [['E', 'choose'], ['F', 'search', go('KeyF')], ['H', 'home', go('KeyH')], ['1-9', 'favourites'], [',', 'last place', go('Comma')]]); if (!d.rows.length) this.list.input.setAttribute('data-first', '');
  }
  dark = (x, y) => 0.86 + 0.1 * Math.abs(x - 0.5) + 0.04 * Math.abs(y - 0.5);
  get input() { return this.list.input; } get right() { return this.place.root; }
  placed() { if (this.place.mode) this.place.root.querySelector('[data-here]')?.focus({ preventScroll: true }); }
  keep() { return { list: this.list.state(), place: this.place.state() }; }
  dispose() { this.place.dispose(); }
  move(dir) { return this.list.move(dir) || this.place.move(dir); }
  key(c, e) { return this.place.mode || e?.repeat ? false : this.list.key(c); }
  back() { return this.place.back(); }
  update(dt) { this.list.update(dt); this.place.update(dt); }
}
