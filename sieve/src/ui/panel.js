// The panel beside a sun or a globe: what it is, how far, what one knows of it, and what would tell more, in plain words. Nothing in it gives away what one does not know.
//   panelOf(F) -> { title, sub, say, lines: [{ id, name, text }], more, note, label }      pure. F, the facts, comes from game/facts.js and holds nothing that is not known
//   new Panel(parent, ui) .show(P, buttons) .update()      buttons: [{ id, key, text, on }]      P null: nothing
import { el, clear, button, key } from './dom.js';
import { NAME } from '../essence/tones.js';
import { far } from './text.js';

const an = (w) => `${/^[AEIOU]/i.test(w) ? 'an' : 'a'} ${w}`, cap = (s) => s[0].toUpperCase() + s.slice(1), list = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || ''), some = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// how far, in words that stand alone
export const lights = (d) => `${d < 9.95 ? d.toFixed(1).replace('.0', '') : Math.round(d).toLocaleString('en-US')} light year${Math.abs(d - 1) < 0.05 ? '' : 's'}`;
export const FAMILY = { counted: 'barren', hollow: 'hollow', harsh: 'harsh', living: 'living' };
export const looks = (f) => (FAMILY[f] ? `Looks ${FAMILY[f]}` : '');
const day = (t) => (t > 1e9 ? new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''), times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`), min = (s) => (s < 90 ? 'in about a minute' : `in ${Math.round(s / 60)} min`);
export const UNREAD = 'Not scanned yet. Land and scan to find out what it is';
// the hour at a place: h { up: is the sun up, rising, left: seconds until that changes, where }
const hour = (h) => `${h.up ? 'Day' : 'Night'} ${h.where}. ${h.up ? 'Dusk' : 'Dawn'} ${min(h.left)}`;
export function panelOf(F, touch = false) {
  const L = [], add = (id, name, text) => { if (text) L.push({ id, name, text }); }, away = F.here ? 'You are here' : F.m >= 0 ? `${far(F.m)} away` : F.dist < 0.05 ? 'Near you' : `${lights(F.dist)} away`, P = { title: F.name || F.true, sub: '', say: '', lines: L, more: '', note: F.note || '', away, label: '' };
  if (F.star) {
    P.sub = `Star${F.name ? ` ${F.true}` : ''}, ${an(NAME[F.tone])} sun`; P.say = F.family ? `Its planet looks ${FAMILY[F.family]} from afar.` : '';
    if (F.planets) add('worlds', 'Around it', F.moons === undefined ? some(F.planets, 'planet') : `${some(F.planets, 'planet')}${F.moons ? ` and ${some(F.moons, 'moon')}` : ''}`); if (F.been) { add('landed', 'Landed on', F.landed?.length ? list(F.landed.length > 3 ? [...F.landed.slice(0, 2), `${F.landed.length - 2} more`] : F.landed) : 'nothing yet'); add('first', 'First seen', day(F.first)); }
    P.more = F.been ? (F.landed?.length ? '' : 'Land on a planet and scan to find out what it is.') : F.family ? 'Fly there to see more.' : 'Nobody has looked at it yet. Fly there to see its planets.';
  } else {
    P.sub = `${F.moon ? 'Moon' : 'Planet'}${F.name ? ` ${F.true}` : ''}, ${F.moon ? 'goes around' : 'at the star'} ${F.of}`; const R = F.identity, own = () => {
      if (F.hour) add('hour', 'Now', hour(F.hour)); add('visits', 'Landed', F.visits ? `${times(F.visits)}${F.visits > 1 && day(F.last) && day(F.last) !== day(F.first) ? `, last on ${day(F.last)}` : day(F.first) ? `, on ${day(F.first)}` : ''}` : '');
      add('places', 'Found', [F.caves && some(F.caves, 'cave'), F.ruins && some(F.ruins, 'ruin'), F.marks && some(F.marks, 'landmark'), F.machines && some(F.machines, 'old machine')].filter(Boolean).join(', ')); add('yours', 'Yours', [F.homes && some(F.homes, 'building'), F.planted && `${F.planted} planted`].filter(Boolean).join(', ')); };
    if (R) { const q = Object.fromEntries(R.map((l) => [l.id, l])), row = (...ids) => { for (const id of ids) if (q[id]) add(id, q[id].name, q[id].text); }; P.say = [q.what?.text, q.says?.text].filter(Boolean).map((t) => `${t.replace(/\.$/, '')}.`).join(' '); row('climate', 'danger', 'gives'); own(); row('life', 'air', 'size', 'pull', 'day'); if (F.sun) add('sun', 'From its sun', far(F.sun)); }
    else { P.say = F.family ? `${looks(F.family)} from afar.` : ''; own(); P.more = F.visits || F.here ? `Not scanned yet. ${F.onfoot ? (touch ? 'Scan' : 'Press F to scan') : 'Land and scan'} to find out what it is.` : `${UNREAD}.`; }
  }
  if (F.home) L.unshift({ id: 'home', name: 'Home', text: 'you live here' }); if (F.course) L.unshift({ id: 'course', name: 'Course', text: 'you are going here' });
  P.label = [P.title, P.sub, away, P.say, ...L.map((l) => `${l.name}: ${l.text}`), P.more, P.note && `Your note: ${P.note}`].filter(Boolean).map((s) => s.replace(/\.$/, '')).join('. ') + '.'; return P;
}

export class Panel {
  constructor(parent, ui) { this.ui = ui; this.root = el('section', 'mpanel', parent); this.k = this.bk = ''; }
  show(P, B = []) {
    const on = !!P; if (on !== this.on) { this.on = on; this.root.classList.toggle('on', on); } if (!P) { this.k = ''; return; } const { ui, root } = this, pad = ui.input?.last === 'pad', k = P.label + P.away, bk = B.map((b) => `${b.id}${b.text}${b.key}${b.pad}`).join() + ui.touchscreen + pad; if (k === this.k && bk === this.bk) return;
    if (k !== this.k) {
      this.k = k; if (!this.words) { this.words = el('div', 'mwords', root); this.acts = el('div', 'macts', root); } const w = clear(this.words); w._n = null; el('h2', 'cname', w, P.title); el('p', 'mkind', w, P.sub); el('p', 'maway', w, P.away); if (P.note) el('p', 'mnote', w, P.note); if (P.say) el('p', 'msay', w, P.say);
      if (P.lines.length) { const d = el('dl', '', w); for (const l of P.lines) { const r = el('div', '', d); el('dt', '', r, l.name); el('dd', '', r, l.text); } } if (P.more) el('p', 'mmore', w, P.more);
    }
    if (bk !== this.bk) { this.bk = bk; const a = clear(this.acts); for (const b of B) { const q = button(a, 'mact', null, () => { ui.pick(); b.on(); }); q.tabIndex = -1; if (!ui.touchscreen && (pad ? b.pad : b.key)) key(q, pad ? b.pad : b.key); el('span', '', q, b.text); } }
    this._fit();
  }
  resize() { this.k = this.bk = ''; }
  // on a small picture the last lines give way, the first ones say most
  _fit() { const w = this.words, D = [...w.querySelectorAll('dl > div')]; for (const d of D) d.hidden = false; const most = this.root.parentElement.clientHeight * (this.ui.tall ? 0.40 : 0.74) - this.acts.offsetHeight; for (let i = D.length - 1; i > 0 && w.scrollHeight > most; i--) D[i].hidden = true; }
}
