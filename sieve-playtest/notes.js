// Writing to us from inside the game. A quiet "Tell us" in the upper right, N opens it, also over a window; what was open comes back.
// Now and then the same corner asks about something: never more than one question in five minutes, five in a visit, and it covers nothing.
const GAP = 300, MOST = 5, SHOWN = 14, STILL = 420;
const AFTER = { cutter: 'How was the Workshop?', fish: 'How was fishing?', meal: 'How was cooking?', ride: 'How is the hoverbike?', moon: 'How was the flight?', star: 'How was the star chart?' };
export const MAX = 600;
export const plain = (s) => String(s ?? '').replace(/\S+@\S+\.\S+/g, '@').replace(/0x[0-9a-f]{6,}/gi, '0x').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX);

// when to ask, and what. t: seconds of play
export class Asks {
  constructor() { this.no = []; this.goal = null; this.since = 0; this.last = 0; this.n = 0; this.wait = null; this.on = null; this.told = false; }
  event(type, d, t, win) {
    if (type === 'ui-no' && win === 'bench') { this.no = this.no.filter((x) => t - x < 40); this.no.push(t); if (this.no.length >= 3) { this.no = []; this._ask('Stuck here?', t, true); } }
    if (type === 'goal' && AFTER[d?.kind]) this.wait = { text: AFTER[d.kind], at: t + 12 };
  }
  _ask(text, t, now = false) { if (this.on || this.n >= MOST || (t - this.last < (now ? 90 : GAP) * (this.told ? 2 : 1) && this.n)) return false; this.on = { text, end: t + SHOWN }; this.last = t; this.n++; return true; }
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
  const ready = () => g.started && !g.first?.on && !g.scene && !g.charting && !g.gate?.in && !['note', 'boot'].includes(ui.name);
  const open = () => {
    if (!ready()) return; const name = ui.name, data = ui.data, plan = ui.win?.plan, at = watch.place(), ask = asks.on?.text || (name === 'bench' ? 'What is unclear here?' : ''); asks.on = null;
    ui.open('note', { at, ask, onClose: () => { if (name === 'pause') ui.open('pause'); else if (name) ui.open(name, plan ? { ...data, plan } : data); } });
  };
  const down = (e) => { const t = e.target; if (e.code !== 'KeyN' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || !ready()) return; e.preventDefault(); e.stopImmediatePropagation(); open(); };
  keyed = down; const b = el('button', 'tellus', ui.root); b.type = 'button'; b.tabIndex = -1; b.hidden = true; b.onclick = open; let was = null; const off = g.bus.on('*', (type, d) => asks.event(type, d, watch.t, ui.name));
  const tick = setInterval(() => { const on = ready() && !g.bare; b.hidden = !on; if (!on) return; const line = asks.line(watch.t, g.goals?.at?.id), k = `${line}|${ui.touchscreen}`; if (k === was) return; was = k; clear(b); if (line) el('span', 'tellq', b, line); if (!ui.touchscreen) key(b, 'N'); el('span', '', b, 'Tell us'); b.classList.toggle('asks', !!line); }, 300);
  return () => { keyed = null; clearInterval(tick); off?.(); b.remove(); if (ui.name === 'note') ui.close(); };
}
