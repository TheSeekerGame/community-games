// Writing to us from inside the game. A quiet "Tell us" in the upper right, N opens it, also over a window; what was open comes back.
// Once, after the first minute of play, a large window says so; closed, it shrinks into that corner, so that one sees where it went.
// Now and then the same corner asks about something: never more than one question in five minutes, five in a visit, and it covers nothing.
// While one fights, neither shows itself: both wait until it is over.
import { store } from './watch.js';
const ASKED = 'playtest.asked', FIRST = 60, GAP = 300, MOST = 5, SHOWN = 14, STILL = 420;
const AFTER = { cutter: 'How was ordering tools?', fish: 'How was fishing?', potion: 'How was making potions?', ride: 'How is the hoverbike?', moon: 'How was the flight?', star: 'How was the star map?' };
const MAKES = new Set(['shop', 'forge', 'smith', 'modify', 'pot']);      // the pages where one may get stuck
export const MAX = 600;
export const plain = (s) => String(s ?? '').replace(/\S+@\S+\.\S+/g, '@').replace(/0x[0-9a-f]{6,}/gi, '0x').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX);

// a fight, or its last few seconds; F: game.fight. Its clock stands still off the planets, so there it does not count
export const fighting = (F) => !!F?.place && (F.armed || F.lostT > 0 || (!F.you?.away && F.calm < 5));

// when to ask, and what. t: seconds of play
export class Asks {
  constructor() { this.no = []; this.goal = null; this.since = 0; this.last = 0; this.n = 0; this.wait = null; this.on = null; this.told = false; }
  event(type, d, t, win) {
    if (type === 'ui-no' && MAKES.has(win)) { this.no = this.no.filter((x) => t - x < 40); this.no.push(t); if (this.no.length >= 3) { this.no = []; this._ask('Stuck here?', t, true); } }
    if (type === 'goal' && AFTER[d?.kind]) this.wait = { text: AFTER[d.kind], at: t + 12 };
  }
  _ask(text, t, now = false) { if (this.on || this.n >= MOST || (t - this.last < (now ? 90 : GAP) * (this.told ? 2 : 1) && this.n)) return false; this.on = { text, end: t + SHOWN }; this.last = t; this.n++; return true; }
  // what is being asked keeps its time for later
  hold(dt) { if (this.on) this.on.end += dt; if (this.wait) this.wait.at += dt; }
  sent(t) { this.told = true; this.last = t; this.on = null; this.wait = null; }
  // the question for this moment, or ''
  line(t, goal) {
    if (this.on && t >= this.on.end) this.on = null; if (goal !== this.goal) { this.goal = goal; this.since = t; }
    if (this.wait && t >= this.wait.at) { this._ask(this.wait.text, t); this.wait = null; } else if (goal && t - this.since > STILL) { if (this._ask('Is this goal unclear?', t)) this.since = t; } else if (!this.n && !this.told && t > 480) this._ask('Unclear or boring?', t);
    return this.on?.text || '';
  }
}
let draft = '', keyed = null; if (typeof document !== 'undefined') addEventListener('keydown', (e) => keyed?.(e), true);          // before the game is there, so first in line, also over a window
export async function notes(g, watch) {
  for (let i = 0; i < 1200 && !g.ui; i++) await new Promise((r) => setTimeout(r, 100));          // the interface is there last
  const [{ SCREENS }, { el, clear, button, key }, { heading }] = await Promise.all([import('../sieve/src/ui/ui.js'), import('../sieve/src/ui/dom.js'), import('../sieve/src/ui/frame.js')]), ui = g.ui, asks = new Asks(); if (!ui || !SCREENS) return () => {};
  SCREENS.note = class {
    constructor(u, d) {
      this.ui = u; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Tell us'); heading(u, r, 'Tell us'); const b = this.body = el('div', 'body tell', r); el('p', 'tellask', b, d.ask || 'What is unclear, boring, broken or fun?');
      const a = this.area = el('textarea', '', b); a.maxLength = MAX; a.rows = 5; a.value = draft; a.placeholder = 'Any language'; a.setAttribute('aria-label', 'Your note'); a.setAttribute('data-first', ''); a._enter = () => this.send(); a.addEventListener('input', () => { draft = a.value; this.go.disabled = !plain(draft); });
      const f = el('div', 'tellgo', b); this.go = button(f, 'act main', null, () => this.send()); if (!u.touchscreen) key(this.go, 'Enter'); el('span', '', this.go, 'send'); const q = button(f, 'act', null, () => u.back()); if (!u.touchscreen) key(q, 'Esc'); el('span', '', q, 'back'); this.go.disabled = !plain(draft); el('p', 'aside', b, 'Encrypted, only we can read it. No name or email needed.');
    }
    dark = () => 0.86;
    async send() {
      const text = plain(draft); if (!text || this.sending) return; this.sending = true; draft = ''; this.area.blur(); asks.sent(watch.t); const got = watch.tell(text, this.d.at); clear(this.body); const p = el('p', 'tellask', this.body, 'Sending'); p.setAttribute('role', 'status');
      const ok = await Promise.race([got, new Promise((r) => setTimeout(() => r(false), 9000))]); if (ui.win !== this) return; p.textContent = ok ? 'Sent. Thank you.' : 'Saved. It goes out as soon as there is a connection.'; ui.pick(); setTimeout(() => { if (ui.win === this) ui.close(); }, ok ? 1300 : 2600);
    }
  };
  SCREENS.invite = class {
    constructor(u) {
      this.ui = u; this.t = performance.now(); const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Tell us what you think'); const b = this.box = el('div', 'invite', r); el('h2', '', b, 'Tell us what you think'); el('p', '', b, 'This is a test version, and your notes decide what we change. Is something unclear, boring, broken or fun?'); el('p', '', b, u.touchscreen ? 'Tap Tell us in the upper right corner at any time. Two words are enough, in any language.' : 'Press N at any time. Two words are enough, in any language.');
      const f = el('div', 'tellgo', b), one = (k, w, on, cls) => { const q = button(f, cls, null, on); if (!u.touchscreen) key(q, k); el('span', '', q, w); return q; }; one('N', 'write now', () => this.yes(), 'act main'); one('Q', 'not now', () => this.no(), 'act').setAttribute('data-first', '');
    }
    dark = () => 0.8;
    get early() { return performance.now() - this.t < 700; }          // whoever was just pressing a key did not mean this
    key(c) { if (this.early) return true; if (c === 'KeyN') { this.yes(); return true; } return false; }
    back() { if (!this.early) this.no(); return true; }
    yes() { ui.open('note', { at: watch.place(), onClose: () => shine() }); }
    no() {
      const a = this.box.getBoundingClientRect(), copy = this.box.cloneNode(true), at = ui.root.getBoundingClientRect(); ui.close(); paint(''); b.hidden = false; const to = b.getBoundingClientRect(); if (ui.calm || !copy.animate) { shine(); return; }
      copy.classList.add('leaving'); copy.inert = true; copy.style.left = `${a.left - at.left}px`; copy.style.top = `${a.top - at.top}px`; copy.style.width = `${a.width}px`; ui.root.append(copy); b.style.opacity = 0; leaving = true;
      const x = to.left + to.width / 2 - a.left - a.width / 2, y = to.top + to.height / 2 - a.top - a.height / 2, k = Math.max(0.05, to.width / a.width), go = copy.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.92)', opacity: 1, offset: 0.2 }, { transform: `translate(${x}px, ${y}px) scale(${k})`, opacity: 0.5 }], { duration: 950, easing: 'cubic-bezier(.5, 0, .3, 1)' }), end = () => { if (!leaving) return; leaving = false; copy.remove(); b.style.opacity = ''; shine(); }; go.onfinish = end; setTimeout(end, 1300);
    }
  };
  let leaving = false, played = 0; const shine = () => { b.classList.remove('shine'); void b.offsetWidth; b.classList.add('shine'); setTimeout(() => b.classList.remove('shine'), 6000); };
  // a moment when the hands are free: standing outside or in the ship, nothing begun
  const free = () => !ui.name && !g.work?.on && !g.acts?.fish && !g.ring?.on && !g.ride?.on && !g.walker?.sitting && !g.acts?.gesture && (g.mode === 'foot' ? g.walker.ground : g.mode === 'cabin' || g.flight.landed) && !(g.input?.down?.size > 0);
  const ready = () => g.started && !g.first?.on && !g.scene && !g.charting && !g.gate?.in && !['note', 'invite', 'boot'].includes(ui.name);
  const open = () => {
    if (!ready()) return; const name = ui.name, data = ui.data, at = watch.place(), ask = asks.on?.text || (MAKES.has(name) ? 'What is unclear here?' : ''); asks.on = null;
    ui.open('note', { at, ask, onClose: () => { if (name === 'pause') ui.open('pause'); else if (name) ui.open(name, data); } });
  };
  const down = (e) => { const t = e.target; if (e.code !== 'KeyN' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || !ready()) return; e.preventDefault(); e.stopImmediatePropagation(); open(); };
  keyed = down; const b = el('button', 'tellus', ui.root); b.type = 'button'; b.tabIndex = -1; b.hidden = true; b.onclick = open; let was = null; const paint = (line) => { const k = `${line}|${ui.touchscreen}`; if (k === was) return; was = k; clear(b); if (line) el('span', 'tellq', b, line); if (!ui.touchscreen) key(b, 'N'); el('span', '', b, 'Tell us'); b.classList.toggle('asks', !!line); }; const off = g.bus.on('*', (type, d) => asks.event(type, d, watch.t, ui.name));
  const tick = setInterval(() => { const on = ready() && !g.bare; b.hidden = !on; if (!on) return; if (!document.hidden) played += 0.3; if (fighting(g.fight)) { asks.hold(0.3); if (!leaving) paint(''); return; } if (played > FIRST && !store.get(ASKED)) { if (free() || (played > FIRST * 3 && !ui.name && !g.acts?.fish && !g.ring?.on && !g.work?.on && g.mode !== 'helm')) { store.set(ASKED, 1); asks.last = watch.t; if (!asks.n) asks.n = 1; b.hidden = true; ui.open('invite', {}); } return; } if (!leaving) paint(asks.line(watch.t, g.goals?.at?.id)); }, 300);
  return () => { keyed = null; clearInterval(tick); off?.(); b.remove(); if (ui.name === 'note') ui.close(); };
}
