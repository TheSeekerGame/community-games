// Words over the chart of suns (the suns themselves are drawn by the game).
// state.chart: { pick: null | { x, y (CSS pixels), sun:{ name, tone, worlds:[{ name, visited, n }] | null }, dist, reachable, why, visited, course, here },
//                onCourse(), onFold(), onBack() }        the same choices are said on the bus: chart-course chart-fold chart-back
import { el, clear, button, key } from './dom.js';
import { natureMark } from './glyph.js';
import { NAME } from '../essence/tones.js';
import { span } from './text.js';
import { clamp } from '../core/math.js';

export class ChartLabels {
  constructor(hud) { this.hud = hud; this.ui = hud.ui; this.root = el('div', 'chart', hud.root); this.tie = el('i', 'tie', this.root); this.card = el('div', 'ccard', this.root); this.foot = el('footer', 'foot', this.root); this.k = null; }
  _act(name) { const s = this.ui.state.chart; if (!s) return; this.ui.pick(); this.ui.bus.emit(`chart-${name}`, { pick: s.pick }); s[{ course: 'onCourse', fold: 'onFold', back: 'onBack' }[name]]?.(s.pick); }
  resize() { this.k = null; this.fk = null; }
  update(dt, s) {
    const on = !!s; if (on !== this.on) { this.on = on; this.root.classList.toggle('on', on); } if (!s) return; const p = s.pick, ts = this.ui.touchscreen, pad = this.ui.input?.last === 'pad', fk = `${pad}|${!!p}|${p?.reachable}|${p?.here}|${p?.course}|${ts}`;
    if (fk !== this.fk) {
      this.fk = fk; clear(this.foot); const hint = (k, t, act) => { const b = button(this.foot, 'hint', null, act); b.tabIndex = -1; if (!act) b.disabled = true; if (!act && ts) { b.remove(); return; } key(b, k); el('span', '', b, t); };
      if (ts) { /* the round buttons say it */ } else if (pad) { if (p && !p.here) { hint('X', 'go there'); hint('R3', p.course ? 'unmark it' : 'mark it for later'); } hint('Left', 'move'); hint('Right', 'turn'); hint('RT', 'nearer'); hint('LT', 'further'); hint('B', 'back'); } else {
      if (p && !p.here) { hint('E', 'go there', () => this._act('fold')); hint('C', p.course ? 'unmark it' : 'mark it for later', () => this._act('course')); } hint('Mouse', 'turn'); hint('W A S D', 'move'); hint('Space', 'nearer'); hint('X', 'further'); hint('Q', 'back', () => this._act('back')); }
    }
    this.card.classList.toggle('on', !!p); this.tie.classList.toggle('on', !!p); if (!p) return;
    const k = `${p.sun.name}|${p.reachable}|${p.visited}|${p.course}|${p.why}|${Math.round(p.dist)}`; if (k !== this.k) {
      this.k = k; const c = clear(this.card); const h = el('div', 'cname', c); el('span', '', h, p.sun.name); const n = el('div', 'cof', c); n.append(natureMark(p.sun.tone, 9)); el('span', '', n, `a ${NAME[p.sun.tone]} sun${p.here ? ', here' : `, ${span(p.dist)} away`}`);
      if (p.sun.worlds?.length) { const w = el('div', 'cworlds', c); p.sun.worlds.slice(0, 6).forEach((x) => { const r = el('div', x.visited ? 'been' : '', w); el('i', '', r); el('span', '', r, x.name || 'a world'); }); } else if (!p.visited) el('div', 'cdim', c, 'Nobody aboard has been here.');
      if (!p.here) el('div', p.reachable ? 'cyes' : 'cdim', c, `About ${Math.max(5, Math.round((p.eta || 5) / 5) * 5)} seconds from here.`); if (p.course) el('div', 'cyes', c, 'Marked.');
      this.cw = Math.ceil(c.offsetWidth / this.ui.u); this.ch = Math.ceil(c.offsetHeight / this.ui.u);
    }
    const u = this.ui.u, W = this.ui.W, H = this.ui.H, x = p.x / u, y = p.y / u, right = x + 26 + this.cw < W - 12, tx = Math.round(clamp(right ? x + 26 : x - 26 - this.cw, 12, W - this.cw - 12)), ty = Math.round(clamp(y - 8, 14, H - this.ch - 34)); this.card.style.transform = `translate(${tx * u}px,${ty * u}px)`;
    this.tie.style.transform = `translate(${Math.round(right ? x + 8 : x - 21) * u}px,${Math.round(y) * u}px)`;
  }
}
