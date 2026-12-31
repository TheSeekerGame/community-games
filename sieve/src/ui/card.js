// One card before every way that leaves. src/game/leave.js opens it (acts.ask) and says what is true, here is how that is told.
//   cardOf(F, lines) -> { title, from, to, far, rows: [{ id, name, text, warn }], can, go, stay, first: 'go'|'stay', going, label }      pure
//   LINES            what a card has to say, one function a line: (F) => null | { id, name, text, warn: 0 (nothing) .. 3 (the worst) }.
//                    Whoever has more to say adds one. Warnings stand on top, the worst first; with any of them Stay is chosen first
//   F, the facts:    kind 'jump'|'hop'|'art', from, to (names), dist (light years, a hop: meters), secs, grounded (on the ground or on the way up or down: it only sets a course), can (false: it cannot be done, a line says why),
//                    a jump: tone, been, landed: [names]; a hop: what 'moon'|'land'|.., of (what the moon turns round), visits, near; and whatever the lines of others ask for
// The window: ui.open('card', d), d: { facts(), left() seconds until she goes or null, low() is it over the picture of a flight, onGo(), onStay() }
import { el, clear, button, key } from './dom.js';
import { NAME } from '../essence/tones.js';
import { far, span } from './text.js';

export const NOTE = 3;                                         // seconds of the rising note
const a = (w) => (/^[AEIOU]/.test(w) ? `An ${w}` : `A ${w}`), times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`), list = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0]);
export const about = (s) => (s < 100 ? `About ${Math.max(5, Math.round(s / 5) * 5)} seconds` : `About ${Math.round(s / 60)} minutes`);
const WHAT = { moon: 'A moon', land: 'A planet', dark: 'A dark world' };
export const LINES = [
  (F) => (F.grounded ? { id: 'ground', name: 'Now', text: 'You are on the ground. Lift off, then you are asked again.' } : null),
  (F) => ({ id: 'there', name: 'There', text: F.kind === 'art' ? 'One of the three artefacts of this season.' : F.kind === 'hop' ? `${WHAT[F.what] || 'A world'}${F.of ? ` of ${F.of}` : ''}. ${F.visits ? `You have landed there ${times(F.visits)}.` : 'You have never landed there.'}` : `${a(NAME[F.tone])} sun. ${F.landed?.length ? `You have landed on ${list(F.landed.length > 3 ? [...F.landed.slice(0, 2), `${F.landed.length - 2} more`] : F.landed)}.` : F.been ? 'You have been there, but never landed.' : 'You have never been there.'}` }),
  (F) => (F.secs > 0 ? { id: 'time', name: 'Time', text: `${about(F.secs)}.` } : null),
  (F) => ({ id: 'back', name: 'Back', text: F.kind !== 'hop' && F.home ? `At any time. ${F.home} stays on your star map.` : 'At any time.' }),
];
export function cardOf(F, lines = LINES) {
  const rows = lines.map((f) => f(F)).filter(Boolean).map((r, i) => ({ warn: 0, ...r, i })).sort((x, y) => y.warn - x.warn || x.i - y.i), warned = rows.some((r) => r.warn), can = F.can !== false, away = F.kind === 'hop' ? far(F.dist) : span(F.dist);
  const go = F.grounded ? 'Set as target' : F.kind === 'jump' ? (warned ? 'Jump anyway' : 'Jump') : warned ? 'Go anyway' : 'Go', title = F.kind === 'jump' ? 'Quantum jump' : F.kind === 'art' ? 'To an artefact' : 'Fly there';
  return { title, from: F.from, to: F.to, far: away, rows, can, go, stay: 'Stay', first: warned || !can ? 'stay' : 'go', going: F.kind === 'jump' ? 'Jumping' : 'Leaving', label: `${title}. From ${F.from} to ${F.to}, ${away}. ${rows.map((r) => r.text).join(' ')}` };
}

export class Card {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.t = 0; this.born = keep?.born ?? performance.now(); this.on = keep?.on || null; const r = this.root = el('section', ''), p = this.panel = el('div', 'askcard', r); p.style.setProperty('--w', ui.hud?.wide || 1); this.head = el('h2', 'title', p); const w = el('div', 'askway', p); this.from = el('span', '', w); this.how = el('span', 'askhow', w); el('i', '', this.how); this.far = el('b', '', this.how); el('i', 'to', this.how); this.to = el('span', 'there', w); this.rows = el('dl', '', p);
    this.bar = el('div', 'askbar', p); this.fill = el('i', '', this.bar); const A = el('div', 'askgo', p), b = (id, k, f) => { const e = button(A, 'askbtn', null, f); if (!ui.touchscreen) e._k = key(e, k); e._t = el('span', '', e); e.addEventListener('focus', () => { this.on = id; }); return e; };
    this.no = b('stay', 'Q', () => this.back()); this.yes = b('go', 'E', () => this.main()); this.say = el('p', 'unseen', p); this.say.setAttribute('role', 'status'); r.addEventListener('click', (e) => { if (e.target === r && performance.now() - this.born > 350) this.back(); }); this.draw(true);
  }
  keep() { return { on: this.on, born: this.born }; }
  back() { this.d.onStay(); return true; }
  main() { if (this.d.left() === null && this.c.can) { this.ui.pick(); this.d.onGo(); if (this.d.left() !== null) this.draw(); } else if (this.d.left() === null) this.ui.bus.emit('ui-no', {}); }
  // E is always what its button says; Enter and Space press what is chosen
  key(c, e) { if (c === 'KeyE') { if (!e.repeat) this.main(); return true; } if (c === 'Space') { if (!e.repeat) document.activeElement?.click?.(); return true; } return false; }
  page() { const o = document.activeElement === this.no && !this.yes.disabled ? this.yes : this.no; o.focus({ preventScroll: true }); }
  draw(first = false) {
    const c = this.c = cardOf(this.d.facts()), put = (e, s) => { if (e.textContent !== s) e.textContent = s; }, left = this.d.left(), counts = left !== null, k = c.rows.map((r) => `${r.id}${r.warn}`).join(); put(this.head, c.title); put(this.from, c.from); put(this.far, c.far); put(this.to, c.to);
    if (k !== this.k) { this.k = k; clear(this.rows); this.cells = c.rows.map((r) => { const o = el('div', r.warn ? 'warn' : '', this.rows); el('dt', '', o, r.name); return el('dd', '', o); }); } c.rows.forEach((r, i) => put(this.cells[i], r.text));
    put(this.no._t, c.stay); put(this.yes._t, counts ? c.going : c.go); const off = !c.can || counts; if (this.yes.disabled !== off) this.yes.disabled = off; this.panel.classList.toggle('counts', counts); this.root.classList.toggle('low', this.low = this.d.low()); this.high = 0; this.root.setAttribute('aria-label', c.label);
    if (first) { const f = (this.on || c.first) === 'stay' || off ? this.no : this.yes; f.setAttribute('data-first', ''); } else if (counts && !this.told) { this.told = true; this.no.focus({ preventScroll: true }); put(this.say, `${c.going} in ${NOTE} seconds. Stay cancels it.`); }
    if (!this.ui.touchscreen) { const pad = this.ui.input?.last === 'pad'; put(this.no._k, pad ? 'B' : 'Q'); put(this.yes._k, pad ? 'X' : 'E'); }
  }
  // how far up it reaches, in interface pixels, for what else is on the glass
  get top() { return this.high || (this.high = this.low ? Math.ceil(this.panel.offsetHeight / this.ui.u) + 14 : 0); }
  update(dt) { const l = this.d.left(); if (l !== null) this.fill.style.transform = `scaleX(${(1 - l / NOTE).toFixed(3)})`; if ((this.t += dt) >= 1) { this.t = 0; this.draw(); } }
}
