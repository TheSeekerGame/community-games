// The goal, in the upper left: what to do next in one line, and under it how. Done, it gets its tick, and then the next one comes.
// state.goal: { id, text, how: [{ key, hold, text, count }], done } | null (game/goals.js)
import { el, clear, key } from './dom.js';
import { cap } from './text.js';
import { fade } from './signs.js';

export class Goal {
  constructor(hud) { this.root = el('div', 'goal', hud.root); this.root.setAttribute('role', 'status'); this.k = ''; }
  update(s) {
    fade(this.root, !!s); if (!s) return; const k = `${s.id}|${s.text}|${s.how.map((h) => `${h.key}${h.hold}${h.text}${h.count}`).join()}|${s.ask?.text}${s.ask?.count}`; if (k === this.k) return; const other = s.id !== this.id; this.k = k; this.id = s.id;
    const r = clear(this.root); r.classList.toggle('done', !!s.done); if (other) { r.classList.remove('anew'); void r.offsetWidth; r.classList.add('anew'); }
    el('div', 'gtext', r, s.text); for (const h of s.how) { const l = el('div', 'ghow', r); if (h.hold) el('span', '', l, 'hold'); if (h.key) key(l, h.key); el('span', '', l, h.key ? h.text : cap(h.text)); if (h.count) el('b', '', l, h.count); }
    if (s.ask) { const l = el('div', 'gask', r); el('span', '', l, s.ask.text); el('b', '', l, s.ask.count); }
  }
}
