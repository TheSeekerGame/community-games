// Stopping for a moment. ui.open('pause', { page: 'goals'|'settings'|'keys'|'credits', from: 'boot'|null, onResume(), onLeave(), onWipe() })
// Settings are kept by the interface: ui.settings, and `setting` { key, value } on the bus.
import { el, clear, button, holdButton, key } from './dom.js';
import { footing } from './frame.js';
import { credits } from './boot.js';
import { CONTROLS, THUMBS } from './keys.js';

const pct = (k, name) => ({ k, name, lo: 0, hi: 1, step: 0.1 });
const SET = [
  ['Sound', [pct('sound', 'All sounds'), pct('music', 'Music'), pct('world', 'Effects')]],
  ['Picture', [{ k: 'look', name: 'Style', of: [['pixels', 'pixels'], ['drawn', 'drawn']] }, { k: 'lines', name: 'Resolution', of: [[300, 'low'], [400, 'medium'], [540, 'high']] }, { k: 'fov', name: 'Field of view', lo: 50, hi: 90, step: 4 }, { k: 'textSize', name: 'Text size', of: [[0, 'normal'], [1, 'large'], [2, 'larger']] }, { k: 'calm', name: 'Camera shake', of: [[false, 'on'], [true, 'off']] }]],
  ['Controls', [pct('sensitivity', 'Look speed'), { k: 'invert', name: 'Invert look', of: [[false, 'no'], [true, 'yes']] }]],
  ['Cutting', [{ k: 'mining', name: 'Large and rare things', of: [['near', 'up close'], ['simple', 'simple']] }]],
  ['Goals', [{ k: 'goals', name: 'Show on screen', of: [[true, 'yes'], [false, 'no']] }]],
  ['Crew', [{ k: 'talk', name: 'Talking', of: [[0, 'off'], [1, 'rare'], [2, 'normal'], [3, 'often']] }]],
];
export class Pause {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; const r = this.root = el('section', ''); r.setAttribute('aria-label', 'Paused'); const h = el('header', 'top', r); el('h2', 'title', h, d.from === 'boot' ? 'The Sieve' : 'Paused'); const body = el('div', 'body pause', r); this.menu = el('nav', 'left', body); this.right = el('div', 'right', body); this.b = {}; const M = [['resume', d.from === 'boot' ? 'Back' : 'Resume'], ...(d.test ? [['test', 'Planets']] : []), ...(d.goals ? [['goals', 'Goals']] : []), ['settings', 'Settings'], ['keys', 'Controls'], ['credits', 'Credits']]; if (d.onLeave) M.push(['leave', d.test ? 'Leave test flight' : 'Quit to main menu']);
    for (const [id, w] of M) { const b = this.b[id] = button(this.menu, 'big', w, () => { ui.pick(); if (id === 'resume') this.back(); else if (id === 'leave') d.onLeave(); else { this.show(id); if (!ui.touchscreen) this.right.querySelector('[tabindex="0"],button')?.focus(); } }); b.addEventListener('focus', () => { if (ui.root.classList.contains('bykeys') && ['test', 'goals', 'settings', 'keys', 'credits'].includes(id)) this.show(id); }); }
    (this.b[keep || d.page] || this.b.resume).setAttribute('data-first', ''); footing(ui, r, [['A D', 'change']], d.from === 'boot' ? 'back' : 'resume'); this.show(keep || d.page || 'settings');
  }
  dark = (x, y) => 0.8 + 0.12 * x + 0.05 * Math.abs(y - 0.5);
  keep() { return this.at; }
  back() { const a = document.activeElement; if (this.right.contains(a) && this.ui.root.classList.contains('bykeys')) { this.b[this.at].focus(); return true; } const f = this.d.onResume; if (this.d.from === 'boot') f?.(); else { this.ui.close(); f?.(); } return true; }
  show(id) {
    this.at = id; this.root.dataset.page = id; for (const k in this.b) this.b[k].classList.toggle('here', k === id); const r = clear(this.right); if (id === 'credits') { credits(r); return; } if (id === 'test') { this.test(r); return; }
    if (id === 'goals') { const g = el('div', 'goals', r), G = this.d.goals, n = G.list.filter((q) => q.done).length, at = Math.max(0, G.list.findIndex((q) => q.here)), near = n === G.list.length ? G.list.slice(-3) : G.list.slice(Math.max(0, at - 2), at + 5); for (const [name, L] of [[`Goals ${n}/${G.list.length}`, near], ['More to build', G.more], ['Old machines', G.asks || []], ['More goals, each with a reward', G.longer || []]]) if (L.length) { const s = el('div', `kgroup ${L === G.longer ? 'longer' : ''}`, g); el('h3', '', s, name); for (const q of L) { const p = el('div', `gline ${q.done ? 'done' : q.here ? 'here' : ''}`, s); el('i', '', p); el('span', '', p, q.text); p.setAttribute('aria-label', `${q.text}${q.done ? ', done' : q.here ? ', now' : ''}`); } } return; }
    if (id === 'keys') { const g = el('div', 'keys', r), pad = !!navigator.getGamepads?.()?.find?.((x) => x?.connected), cols = [el('div', '', g), el('div', '', g)]; const thumbs = this.ui.touchscreen && !pad; (thumbs ? THUMBS : CONTROLS).forEach(([t, l], i) => { const s = el('div', 'kgroup', cols[i ? 1 : 0]); el('h3', '', s, t); for (const [k, w, p] of thumbs ? l.map((x) => [[x[0]], x[1]]) : l) { const q = el('div', 'krow', s), c = el('span', 'caps', q); if (pad) key(c, p); else for (const x of k) key(c, x); el('span', '', q, w); } }); return; }
    const g = el('div', 'settings', r); for (const [t, l] of SET) { const s = el('div', 'sgroup', g); el('h3', '', s, t); for (const q of l) this.row(s, q); }
    if (this.d.onWipe) { const s = el('div', 'sgroup', g); el('h3', '', s, 'Save'); const b = holdButton(s, 'act slow', 'Delete save', 4, () => this.d.onWipe(), this.ui.bus); b.title = 'Hold'; el('p', 'aside', s, 'Hold. This cannot be undone.'); }
  }
  // test flight (game/testflight.js): where to, and what to make happen here. A choice that worked closes the window, one that did not says why
  test(r) {
    const P = this.d.test.page(), g = el('div', 'testing', r), say = el('p', 'aside', null), run = (f) => { this.ui.pick(); say.textContent = 'On the way'; setTimeout(() => { let no; try { no = f(); } catch (e) { console.error(e); no = 'That did not work. The console says why'; } if (no) say.textContent = no; else this.ui.close(); }, 60); }, act = (s, w, f) => button(s, 'act', w, () => run(f));
    const a = el('div', 'sgroup', g); el('h3', '', a, 'Fly to'); for (const t of P.places) { const q = el('div', 'tplace', a); el('b', '', q, t.name); el('p', '', q, t.says); const s = el('div', 'tacts', q); act(s, 'Land', () => P.go(t.id, 'land')); act(s, 'Orbit', () => P.go(t.id, 'orbit')); act(s, 'Another one', () => P.go(t.id, 'next')); }
    const H = P.here, b = el('div', 'sgroup', g); el('h3', '', b, H ? `Here: ${H.name}${H.type ? `, ${H.type}` : ''}` : 'Not at a planet'); if (H) { const s = el('div', 'tacts', b); if (H.cave) act(s, 'Next cave', P.cave); if (H.storm) act(s, 'Storm in 45 s', P.storm); for (const [k, w] of [['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']]) act(s, w, () => P.hour(k)); act(s, 'Heal', P.heal); if (H.regions.length) { el('h3', '', b, 'Regions'); const l = el('div', 'tacts', b); for (const x of H.regions) act(l, x.name, () => P.region(x.id)); } }
    g.append(say);
  }
  row(s, q) {
    const v = () => this.ui.settings[q.k], r = el('div', 'srow', s); r.tabIndex = 0; r.setAttribute('role', 'slider'); r.setAttribute('aria-label', q.name); el('span', 'sname', r, q.name); const c = el('div', 'sval', r), set = (x) => { if (x === v()) return; this.ui.change(q.k, x); this.ui.bus.emit('ui-move', {}); draw(); };
    const draw = () => { clear(c); if (q.of) { q.of.forEach(([x, w]) => { const o = el('span', x === v() ? 'here' : '', c, w); o.addEventListener('click', () => set(x)); }); r.setAttribute('aria-valuetext', q.of.find((o) => o[0] === v())?.[1] || ''); } else { const n = Math.round((q.hi - q.lo) / q.step), at = Math.round((v() - q.lo) / q.step), t = el('div', 'ticks', c); for (let i = 0; i <= n; i++) el('i', i <= at ? 'on' : '', t); r.setAttribute('aria-valuenow', v()); r.setAttribute('aria-valuemin', q.lo); r.setAttribute('aria-valuemax', q.hi); const f = (e) => { const b = t.getBoundingClientRect(); set(+(q.lo + q.step * Math.max(0, Math.min(n, Math.round((e.clientX - b.left) / b.width * n)))).toFixed(3)); }; t.addEventListener('pointerdown', (e) => { e.preventDefault(); r.focus(); f(e); const m = (z) => f(z), u = () => { removeEventListener('pointermove', m); removeEventListener('pointerup', u); }; addEventListener('pointermove', m); addEventListener('pointerup', u); }); } };
    r._slide = (k) => { if (q.of) { const i = q.of.findIndex((o) => o[0] === v()); set(q.of[Math.max(0, Math.min(q.of.length - 1, i + k))][0]); } else set(+Math.max(q.lo, Math.min(q.hi, v() + k * q.step)).toFixed(3)); }; draw();
  }
}
