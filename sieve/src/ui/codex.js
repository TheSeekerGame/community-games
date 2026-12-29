// The last pages of the book.
// Worlds  ui.open('worlds', { worlds: [{ n, sun, world, line, here, course, last, life:'five kinds', left:'two stones read', grew: item|null, planted }],
//           course: n|null, onCourse(n, kind 'world'|'sun', sun), tour(n, sun) -> genome (default: makeWorld) })
//         and a place for a name someone told you.
// Life    ui.open('life', { species: [{ spec, name, line, place, note:'taken'|'left'|null, item }] })     item: for its picture
// Words   ui.open('words', { remainders: [{ text, place, name }], letter: [{ n, lines: [...] }] })     the letter: its pages so far, any order
// Elsewhere  ui.open('elsewhere', { echoes: [{ form, seed, tone, chord, name, place, hour }] })     what a ring has shown, recorded
import { el, clear, button } from './dom.js';
import { heading, footing, pages } from './frame.js';
import { Grid } from './grid.js';
import { worldDisc, sunDisc } from './icons.js';
import { chordGlyph } from './glyph.js';
import { natures } from './satchel.js';
import { ask, cap, lean, nameOfItem } from './text.js';
import { paper } from './signs.js';
import { toneOf, NAME } from '../essence/tones.js';
import * as Num from '../core/numbers.js';
import { makeWorld } from '../universe/world.js';
import { Pix, srgb } from './pix.js';
import { mix, shift } from '../core/color.js';
import { TINT } from '../essence/tones.js';
import { ranked } from '../essence/essence.js';
import { shapeOf, turning, flat } from '../ruins/shapes.js';

const split = (ui) => ({ cols: ui.tall ? Math.floor((ui.W - 24) / 34) : Math.min(8, Math.floor((ui.W * 0.5 - 24) / 34)) });
async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); return ok; } }

export class Worlds {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Worlds'); heading(ui, r, 'worlds'); this.page = pages(ui, 'worlds'); const body = el('div', 'body two', r), left = el('div', 'left', body); this.right = el('div', 'right', body); this.list = d.worlds || []; const { cols } = split(ui), rows = ui.tall ? 5 : Math.min(6, Math.floor((ui.H - 122) / 34));
    const at = keep ?? Math.max(0, this.list.findIndex((w) => w.here)); this.grid = new Grid(ui, left, { cols, rows, cell: 34, items: this.list, sel: at, draw: (w) => worldDisc(this.genome(w), 28), label: (w) => this.genome(w).name, onSelect: (w) => this.show(w), onChoose: () => { if (!ui.touchscreen) this.right.querySelector('button')?.focus(); } }); if (!this.list.length) el('p', 'empty', left, 'No worlds yet');
    const s = el('div', 'told-name', left), id = 'ui-told'; const l = el('label', '', s, 'Find by name'); l.htmlFor = id; const i = this.input = el('input', '', s); i.id = id; i.type = 'text'; i.maxLength = 40; i.spellcheck = false; i.autocomplete = 'off'; i.setAttribute('autocapitalize', 'words'); i.placeholder = 'Savol Dek'; this.said = el('span', 'said-of', s); i.addEventListener('input', () => this.look()); i._enter = () => { if (this.found) this.right.querySelector('button')?.focus(); };
    footing(ui, r, this.list.length ? [['E', 'choose']] : []); if (this.list.length) this.grid.pick(this.grid.sel); else i.setAttribute('data-first', '');
  }
  dark = (x, y) => 0.8 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return this.grid.sel; } move(d) { return this.grid.move(d); }
  genome(w) { return w.world || (w.world = (this.d.tour || ((n, sun) => makeWorld(n, sun || Num.sunOf(n))))(w.n, w.sun)); }
  look() {                                                     // a name gives its place back
    const v = this.input.value.trim(); this.found = null; if (!v) { this.said.textContent = ''; if (this.list.length) this.show(this.grid.item); return; } if (!Num.PR) Num.build(); const n = Num.numberFromName(v), sun = n && Num.isPrime(n) ? n : 0, home = n ? Num.sunOf(n) : 0;
    if (!sun && !home) { this.said.textContent = v.replace(/\s/g, '').length > 6 ? 'Not found' : ''; return; } this.said.textContent = ''; this.found = { n, sun, home }; const seen = this.list.find((w) => w.n === n); if (seen) { this.show(seen); return; } if (home) this.show({ n, sun: home, told: true, alsoSun: !!sun }); else this.sun(n);
  }
  go(n, kind, sun) { this.ui.pick(); this.d.onCourse?.(n, kind, sun); }
  acts(r, w, name) {
    const a = el('div', 'acts', r); if (w.here) el('span', 'aside', a, 'You are here'); else if (w.course || (this.d.course && this.d.course === w.n)) button(a, 'act', 'Clear course', () => this.go(null)); else button(a, 'act', 'Set course', () => this.go(w.n, 'world', w.sun)); if (w.alsoSun) button(a, 'act', 'Set course to the star', () => this.go(w.n, 'sun'));
    const c = button(a, 'act', 'Copy name', async () => { this.ui.pick(); c.textContent = (await copy(name)) ? 'Copied' : name; setTimeout(() => { c.textContent = 'Copy name'; }, 2200); });
  }
  show(w) {
    if (!w) return; const g = this.genome(w), r = clear(this.right), S = this.ui.tall ? 73 : this.ui.H < 330 ? 89 : 121; el('h1', 'place', r, g.name); const m = el('div', 'nature', r); m.append(worldDisc(g, S)); const q = el('div', '', m); if (g.nature.length) natures(q, g.chord); const f = el('ul', 'facts', q); el('li', '', f, `under ${Num.nameOf(g.sun)}`); const when = typeof w.last === 'number' ? (w.last > 1e9 ? `first seen ${new Date(w.last < 1e12 ? w.last * 1000 : w.last).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : '') : w.last; if (w.visited === false && !w.told) el('li', '', f, 'not landed'); for (const x of [when, w.life, w.left, w.planted && `${w.planted} planted`]) if (x) el('li', '', f, x); if (w.told) el('li', '', f, 'not visited');
    if (w.grew) { const it = el('div', 'grew', r); it.append(this.ui.icon(w.grew)); el('span', '', it, `It grew ${nameOfItem(w.grew)}.`); } this.acts(r, w, g.name);
  }
  sun(n) { const r = clear(this.right), t = n > 2 ? toneOf(n) : 0; el('h1', 'place', r, Num.nameOf(n)); el('p', 'line', r, `${/^[AEIOU]/.test(NAME[t]) ? 'An' : 'A'} ${NAME[t]} sun.`); const m = el('div', 'nature', r); m.append(sunDisc(t, 97)); const a = el('div', 'acts', r); button(a, 'act', 'Set course', () => this.go(n, 'sun')); }
}

const ROLE = { critter: 'small, quick', grazer: 'walks slowly', stalker: 'follows', flyer: 'of the air', drifter: 'drifts', giant: 'very large', fish: 'of the water', leviathan: 'very large, under the water', tree: 'tree', shrub: 'bush', flower: 'flower', fungus: 'cap', tuft: 'grass', reed: 'reed', kelp: 'ribbon', crystal: 'crystal', stone: 'stone' };
export const asThing = (s, world = null) => ({ ...s, world, kind: s.role === 'giant' && s.medium ? 'colossus' : s.role });
export class Life {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Life'); heading(ui, r, 'life'); this.page = pages(ui, 'life'); const body = el('div', 'body two', r), left = el('div', 'left', body); this.right = el('div', 'right', body); this.list = d.species || []; const cols = ui.tall ? Math.floor((ui.W - 24) / 30) : Math.min(9, Math.floor((ui.W * 0.5 - 24) / 30)), rows = ui.tall ? 7 : Math.min(8, Math.floor((ui.H - 84) / 30));
    this.grid = new Grid(ui, left, { cols, rows, cell: 30, items: this.list, sel: keep || 0, draw: (s) => ui.icon(s.item || asThing(s.spec, s.world)), label: (s) => s.name, onSelect: (s) => this.show(s) }); if (!this.list.length) el('p', 'empty', left, 'Nothing yet'); footing(ui, r, []); if (this.list.length) this.grid.pick(this.grid.sel);
  }
  dark = (x, y) => 0.8 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return this.grid.sel; } move(d) { return this.grid.move(d); }
  show(s) { const r = clear(this.right), h = el('div', 'thing', r), p = el('div', 'pic', h); p.append(this.ui.icon(s.item || asThing(s.spec, s.world))); const w = el('div', '', h); el('h3', '', w, cap(s.name || s.spec.role)); el('div', 'from', w, [ROLE[s.spec.role], s.place].filter(Boolean).join(', ')); const g = el('div', 'nature', r); g.append(chordGlyph(s.spec.chord, { size: this.ui.H < 330 || this.ui.tall ? 81 : 97, seed: s.spec.seed })); natures(g, s.spec.chord); if (s.note === 'taken') el('p', 'line', r, 'Call recorded'); }
}

export class Words {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Words'); heading(ui, r, 'words'); this.page = pages(ui, 'words'); const body = el('div', 'body two words', r), left = el('div', 'left list', body); this.right = el('div', 'right stone', body); this.left = left;
    this.letter = (d.letter || []).filter((p) => p?.lines?.length).slice().sort((a, b) => a.n - b.n); this.leaf = keep?.leaf ?? this.letter.length - 1; this.list = [...(this.letter.length ? [{ letter: true, place: 'The letter' }] : []), ...(d.remainders || [])]; this.per = ui.tall ? 8 : Math.floor((ui.H - 96) / 17); this.at = Math.min(keep?.at || 0, Math.max(0, this.list.length - 1));
    if (!this.list.length) el('p', 'empty', left, 'Nothing yet'); this.fill(); footing(ui, r, this.letter.length > 1 ? [['A D', 'turn the page']] : []);
  }
  dark = (x, y) => 0.8 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return { at: this.at, leaf: this.leaf }; }
  fill(focus = false) { if (!this.list.length) return; clear(this.left); const p = Math.floor(this.at / this.per); this.list.slice(p * this.per, (p + 1) * this.per).forEach((x, k) => { const i = p * this.per + k, b = button(this.left, `row ${i === this.at ? 'sel' : ''} ${x.letter ? 'theletter' : ''}`, null, () => this.show(i)); el('span', '', b, x.place || x.name || ''); b._i = i; if (i === this.at) b.setAttribute('data-first', ''); b.addEventListener('focus', () => this.show(i)); if (focus && i === this.at) b.focus(); }); this.show(this.at); if (this.list.length > this.per) el('div', 'aside', this.left, `${p + 1} of ${Math.ceil(this.list.length / this.per)}`); }
  show(i) { this.at = this.shown = i; for (const b of this.left.querySelectorAll('.row')) b.classList.toggle('sel', b._i === i); const x = this.list[i], r = clear(this.right); r.classList.toggle('letter', !!x.letter); if (x.letter) { this._sheet(r); return; } for (const l of String(x.text).replace(/([.?!])\s+/g, '$1\n').split(/\n+/)) el('p', '', r, l); }
  // one sheet of it, the newest first, the ones before it turned back to like pages
  _sheet(r) {
    const L = this.letter, k = this.leaf, s = paper(el('div', '', r)); for (const l of L[k].lines) if (l) el('p', '', s, l); else el('br', '', s); if (L.length < 2) return; const f = el('div', 'leaves turning', r), go = (q, w, name) => { const b = button(f, 'turnl', w, () => this.turnTo(q)); b.tabIndex = -1; b.disabled = q < 0 || q >= L.length; b.setAttribute('aria-label', name); };
    go(k - 1, '\u2190', 'the page before'); if (L.length <= 24) L.forEach((p, q) => { const b = button(f, `leaf ${q === k ? 'here' : ''}`, null, () => this.turnTo(q)); b.tabIndex = -1; b.setAttribute('aria-label', `page ${p.n}`); }); go(k + 1, '\u2192', 'the next page');
  }
  turnTo(q) { if (q < 0 || q >= this.letter.length || q === this.leaf) return; this.leaf = q; this.ui.bus.emit('ui-move', {}); this.show(this.at); }
  move(d) { if (!this.list.length) return false; if (d === 'left' || d === 'right') { if (!this.list[this.at].letter) return false; this.turnTo(this.leaf + (d === 'left' ? -1 : 1)); return true; } const n = this.at + (d === 'up' ? -1 : 1); if (n < 0 || n >= this.list.length) return true; const turn = Math.floor(n / this.per) !== Math.floor(this.at / this.per); this.at = n; if (turn) this.fill(true); else [...this.left.querySelectorAll('.row')].find((b) => b._i === n)?.focus(); if (!turn && this.at !== this.shown) this.show(n); return true; }
}

// a thing from elsewhere, in lines one pixel wide, as it is turned at time t
function sketch(P, e, t, size) {
  const S = shapeOf(e.form, e.seed, e.tone), M = turning(e.form, e.seed, t), r = ranked(e.chord), a = srgb(shift(TINT[r[0] ?? e.tone], { l: 0.1 })), b = srgb(mix(TINT[r[1] ?? r[0] ?? e.tone], [1, 1, 1], 0.3)), yaw = S.free ? 0 : 0.55 + 0.35 * Math.sin(t * 0.4), c = Math.cos(yaw), s = Math.sin(yaw), low = e.form === 'sitter' ? 0.22 : S.free ? 0 : 0.5, k = Math.min(size * (S.free ? 0.42 : e.form === 'sitter' ? 0.6 : 0.8), size * 0.4 / S.V.reduce((m, v) => Math.max(m, Math.hypot(v[0], v[2])), 0.1)), h = size / 2;
  P.clear(); const Q = S.V.map((v) => { const q = flat(v, M), x = q[0] * c + q[2] * s, z = q[2] * c - q[0] * s, d = 3.4 / (3.4 - z); return [h + x * k * d, h - (q[1] - low - z * 0.16) * k * d, z]; }), small = size < 40;
  for (const [i, j, w] of S.E) { if (small && w < 0.5) continue; const p = Q[i], q = Q[j], z = (p[2] + q[2]) / 2; P.line(p[0], p[1], q[0], q[1], z > 0 ? b : a, Math.min(1, (small ? 0.5 : 0.36) * w * (1 + 0.6 * z) + (small ? 0.2 : 0.16))); } return P;
}
export class Elsewhere {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Elsewhere'); heading(ui, r, 'elsewhere'); this.page = pages(ui, 'elsewhere'); const body = el('div', 'body two', r), left = el('div', 'left', body); this.right = el('div', 'right', body); this.list = d.echoes || []; const cols = ui.tall ? Math.floor((ui.W - 24) / 34) : Math.min(8, Math.floor((ui.W * 0.5 - 24) / 34)), rows = ui.tall ? 5 : Math.min(7, Math.floor((ui.H - 84) / 34));
    this.grid = new Grid(ui, left, { cols, rows, cell: 34, items: this.list, sel: keep || 0, draw: (e) => sketch(new Pix(28), e, 3, 28).canvas(), label: (e) => e.name, onSelect: (e) => this.show(e) }); if (!this.list.length) el('p', 'empty', left, 'Nothing yet'); footing(ui, r, []); if (this.list.length) this.grid.pick(this.grid.sel);
  }
  dark = (x, y) => 0.8 + 0.14 * Math.abs(x - 0.5) + 0.06 * Math.abs(y - 0.5);
  keep() { return this.grid.sel; } move(d) { return this.grid.move(d); }
  show(e) {
    if (!e) return; const r = clear(this.right), size = this.ui.H < 330 ? 120 : 160; el('h1', 'place', r, cap(e.name)); el('p', 'line', r, [e.place, { dawn: 'at dawn', day: 'by day', dusk: 'at dusk', night: 'at night' }[e.hour]].filter(Boolean).join(', ')); const P = new Pix(size), cv = P.canvas(); cv.classList.add('sketch'); cv.setAttribute('aria-hidden', 'true'); r.append(cv);
    const t0 = performance.now(), me = this.now = {}; let last = 0; const turn = (now) => { if (this.now !== me || !cv.isConnected && now - t0 > 500) return; if (now - last > 45) { last = now; sketch(P, e, 3 + (now - t0) / 1000, size).into(cv); } requestAnimationFrame(turn); }; turn(t0);
  }
}
export const plainLean = lean;
