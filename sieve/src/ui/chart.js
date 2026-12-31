// Words over the chart of suns (the suns themselves are drawn by the game).
// state.chart: { pick: null | what panelOf() (panel.js) says of what is chosen, buttons: [{ id, key, pad, text, on() }] for it,
//                hover: null | { x, y (CSS pixels), name, sub } what is only under the pointer,
//                tags: [{ kind: 'world'|'moon'|'star'|'you'|'spot', name, sub, x, y (CSS pixels, or with rim a direction from the middle), r, rim, on, tone, p, body, pin, fav, home, dim, warm }],
//                sifts: [{ id, name, on, off }], met, onSift(id): the filters, among the suns;  foot: [{ key, pad, text, on() }]
//                crumbs: the four maps from far to near (keys.js LEVELS), depth: which of them it is, deep: inside a system, note: a line at the foot, onTag(tag), onDepth(i) }
import { el, clear, button, key } from './dom.js';
import { TINT } from '../essence/tones.js';
import { Panel } from './panel.js';
import { sign } from './log.js';
import { PINS } from '../game/atlas.js';
import { shift, toHex } from '../core/color.js';
import { span } from './text.js';
import { clamp } from '../core/math.js';
import { signIcon } from './guild.js';

const PALE = [240, 242, 232], WARM = [255, 184, 119], DARK = [58, 34, 12];
// the signs of the families, as they stand about the suns (space/chart.js)
const SHAPE = { 'family:counted': ['M6 1.5a4.5 4.5 0 1 0 .01 0z', [206, 196, 176]], 'family:hollow': ['M6 .8L11.2 6L6 11.2L.8 6z', [172, 150, 226]], 'family:harsh': ['M6 1.2L11.2 10.4H.8z', [236, 168, 98]], 'family:living': ['M6 .6Q10.4 6 6 11.4Q1.6 6 6 .6z', [120, 214, 160]] };
export class ChartLabels {
  constructor(hud) {
    this.hud = hud; this.ui = hud.ui; const r = this.root = el('div', 'chart', hud.root); this.tie = el('i', 'tie', r); this.card = el('div', 'ccard', r); const L = this.head = el('div', 'chead', r); this.where = el('div', 'cwhere', L); this.sift = el('div', 'csift', L); this.sift.setAttribute('role', 'group'); this.sift.setAttribute('aria-label', 'Show'); this.note = el('div', 'cnote', L); this.panel = new Panel(r, this.ui); this.foot = el('footer', 'foot', r); this.say = el('p', 'unseen', r); this.say.setAttribute('role', 'status'); this.T = []; this.R = []; this.Q = []; this.box = [0, 0, 0, 0];
  }
  resize() { this._pf = this._fk = this.k = this.fk = this.wk = this.sk = this.bk = null; this.panel.resize(); for (const e of this.T) e._k = null; }
  // the artefacts: a sign and a name each where they hang, and a short list, since they mostly hang behind one's back. A press goes there; with keys they stand on top of the list (L)
  arts(L) {
    const u = this.ui.u, face = (e, a) => { if (a.sign === null || a.sign === undefined) el('i', 'gfree', e); else e.append(signIcon(a.sign, a.tint, 2)); }, k = JSON.stringify(L.map((a) => [a.name, a.sign, a.tint, Math.round(a.far)]));
    if (k !== this.ak) { this.ak = k; if (!this.AL) this.AL = el('div', 'carts', this.root); clear(this.AL); for (const e of this.A || []) e.remove(); this.A = L.map((a) => { const e = el('div', 'cart', this.root); face(e, a); el('span', '', e, a.name); return e; }); for (const a of L) { const b = button(this.AL, '', null, () => { this.ui.pick(); this.ui.state.chart?.onArt?.(a.i); }); b.tabIndex = -1; face(b, a); el('span', '', b, a.name); el('i', '', b, span(a.far)); } }
    L.forEach((a, i) => { const e = this.A[i]; e.hidden = !a.see; if (a.see) e.style.transform = `translate(${Math.round(a.x / u - 7) * u}px,${Math.round(a.y / u - 7) * u}px)`; });
  }
  update(dt, s, side = false) {
    if (this.ui.tall && s && this._pf !== this.fk) { this._pf = this.fk; const h = this.foot.offsetHeight + 12; if (h !== this._fh) { this._fh = h; this.panel.root.style.bottom = `${h}px`; } } else if (this._fh && !this.ui.tall) { this._fh = 0; this.panel.root.style.bottom = ''; }
    const on = !!s; if (on !== this.on) { this.on = on; this.root.classList.toggle('on', on); if (!on) this.told = null; } if (!s) return; const { ui } = this, u = ui.u, p = side ? null : s.pick; if (side !== this.side) { this.side = side; this.root.classList.toggle('beside', side); }
    this.arts(s.arts || []); this.AL?.classList.toggle('off', side || !s.arts?.length); this._where(s); this._sift(s); this._foot(s); this.panel.show(p, s.buttons || []); if (s.pick && s.pick.label !== this.told) { if (this.told !== undefined && s.pick.title !== this.toldT) this.say.textContent = s.pick.label; this.told = s.pick.label; this.toldT = s.pick.title; } this._tags(s.tags || [], s);
    const h = side ? null : s.hover; this.card.classList.toggle('on', !!h); this.tie.classList.toggle('on', !!h); if (!h) return; const k = `${h.name}|${h.sub}`; if (k !== this.k) { this.k = k; clear(this.card); el('div', 'cname', this.card, h.name); if (h.sub) el('div', 'cdim', this.card, h.sub); this.cw = Math.ceil(this.card.offsetWidth / u); this.ch = Math.ceil(this.card.offsetHeight / u); }
    const W = ui.W, x = h.x / u, y = h.y / u, right = x + 26 + this.cw < (p && !ui.tall ? this.box[0] : W) - 12, tx = Math.round(clamp(right ? x + 26 : x - 26 - this.cw, 12, W - this.cw - 12)), ty = Math.round(clamp(y - 8, 14, ui.H - this.ch - 34)); this.card.style.transform = `translate(${tx * u}px,${ty * u}px)`; this.tie.style.transform = `translate(${Math.round(right ? x + 8 : x - 21) * u}px,${Math.round(y) * u}px)`;
  }
  _foot(s) {
    const ts = this.ui.touchscreen, pad = this.ui.input?.last === 'pad', k = `${ts}|${pad}|${(s.foot || []).map((h) => h.text).join()}`; if (k === this.fk) return; this.fk = k; const f = clear(this.foot); for (const h of s.foot || []) { if (ts ? !h.on || h.quiet : pad && !h.pad) continue; const b = button(f, 'hint', null, h.on ? () => { this.ui.pick(); h.on(); } : null); b.tabIndex = -1; if (!h.on) b.disabled = true; if (!ts) key(b, pad ? h.pad : h.key); el('span', '', b, h.text); }
  }
  // what of the suns is shown bright
  _sift(s) {
    const L = s.sifts || [], k = L.map((x) => x.id + x.name + !!x.on).join() + (s.met || ''); if (k === this.sk) return; this.sk = k; const c = clear(this.sift); for (const x of L) { const b = button(c, `pick ${x.on ? 'here' : ''} ${x.row ? 'own' : ''}`, x.name, () => { this.ui.pick(); this.ui.state.chart?.onSift?.(x.id); }); b.tabIndex = -1; if (x.off) b.disabled = true; b.setAttribute('aria-pressed', String(!!x.on)); if (x.row) c.insertBefore(el('i', 'brk'), b); const w = SHAPE[x.id]; if (w) b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 12 12" class="shape" ><path d="${w[0]}"/></svg>`); if (w) b.firstChild.style.color = toHex(w[1]); } if (s.met) el('span', 'cdim', c, s.met);
  }
  _where(s) {
    const L = s.crumbs || [], k = `${L.join('|')}${s.depth}`; if (k !== this.wk) { this.wk = k; clear(this.where); L.forEach((w, i) => { if (i) el('i', '', this.where, '>'); const b = button(this.where, i === s.depth ? 'now' : '', w, () => this.ui.state.chart?.onDepth?.(i)); b.tabIndex = -1; b.disabled = i === s.depth; }); }
    if (s.note !== this.nk) { this.nk = s.note; if (s.note) this.note.textContent = s.note; this.note.classList.toggle('on', !!s.note); }
  }
  // names, each where its thing is, clear of each other and of the worlds themselves. Where there is no room the later one waits. The nearest stars stand at the rim, on the side where they are
  _tags(L, s) {
    const { ui, T, R, box } = this, u = ui.u, W = ui.W, H = ui.H, tall = ui.tall, x0 = 20, y0 = 34, side = this.side ? ui.win?.box : s.pick ? this.panel.root : null; let n = 0, c = 0; if (side) R[c++] = box;
    // where the fixed things stand is asked for a few times a second only: each time costs a layout
    const F = this.F || (this.F = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]), fk = `${s.note}|${this.sk}|${this.wk}|${this.fk}|${!!side}`; if (fk !== this._fk || --this._fn < 0) {
      this._fk = fk; this._fn = 12; if (side) { const q = side.getBoundingClientRect(), o = this.root.getBoundingClientRect(); box[0] = (q.left - o.left) / u; box[1] = (q.top - o.top) / u; box[2] = q.width / u; box[3] = q.height / u; }
      [this.where, this.sift, this.foot, this.note].forEach((e, i) => { const q = F[i], top = e === this.foot ? 0 : this.head.offsetTop, left = e === this.foot ? 0 : this.head.offsetLeft; q[2] = 0; if (!e.offsetWidth || (e === this.note ? !s.note : !e.childElementCount)) return; q[0] = (left + e.offsetLeft) / u; q[1] = (top + e.offsetTop) / u; q[2] = e.offsetWidth / u; q[3] = e.offsetHeight / u; });
    }
    for (const q of F) if (q[2]) R[c++] = q; const c0 = c, x1 = side && !tall ? box[0] - 8 : W - 20, y1 = side && tall ? box[1] - 6 : H - (tall ? 60 : 46);
    const few = tall || (ui.settings.textSize || 0) > 1 || W < 520 ? 14 : 40;
    const hits = (x, y, w, h, t) => { for (let i = 0; i < c; i++) { const q = R[i]; if (x < q[0] + q[2] + 5 && x + w + 5 > q[0] && y < q[1] + q[3] + 2 && y + h + 2 > q[1]) return q; } if (!t) return null; for (const o of L) { if (o === t || !(o.kind === 'world' || o.kind === 'moon')) continue; const r = Math.min(o.r / u, 90); if (r < 1.5) continue; const dx = Math.max(x - o.x / u, 0, o.x / u - x - w), dy = Math.max(y - o.y / u, 0, o.y / u - y - h); if (dx * dx + dy * dy < r * r) return box; } return null; };
    for (const t of L) {
      if (n >= few) break; if (t.kind === 'disc') continue; let e = T[n]; if (!e) { e = T[n] = button(this.root, 'ctag', null, () => { const q = e._t; if (q && q.kind !== 'you' && q.kind !== 'spot') this.ui.state.chart?.onTag?.(q); }); e.tabIndex = -1; e._i = el('i', '', e); e._n = el('span', '', e); e._s = el('small', '', e); e._m = el('b', '', e); } n++;
      const k = `${t.kind}|${t.name}|${t.sub}|${t.on}|${t.tone}|${t.pin}|${t.fav}|${t.home}|${t.dim}|${t.warm}|${t.rim}`; e._t = t; if (e._k !== k) { e._k = k; e._at = 0; e._on = false; e.className = `b ctag ${t.kind}${t.on ? ' sel' : ''}${t.dim ? ' dim' : ''}${t.warm ? ' warm' : ''}${t.rim ? ' far' : ''}`; e._n.textContent = t.name; e._s.textContent = t.sub; e._i.style.background = t.kind === 'star' ? toHex(shift(TINT[t.tone] || TINT[0], { l: 0.12 })) : ''; const m = clear(e._m); const dark = t.on || t.warm; if (t.home) m.append(sign('home', dark ? DARK : PALE)); if (t.pin) m.append(sign(PINS[t.pin], dark ? DARK : WARM)); if (t.fav >= 0) el('u', '', m, String(t.fav + 1)); e._w = Math.ceil(e.offsetWidth / u); }
      const w = e._w, h = 13; let x, y, ok = false; if (t.rim) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ex = (x1 - x0) / 2 - 2, ey = (y1 - y0) / 2, m = Math.min(ex / Math.max(1e-3, Math.abs(t.x)), ey / Math.max(1e-3, Math.abs(t.y))); x = cx + t.x * m; y = cy + t.y * m - h / 2; x = clamp(t.x > 0.2 ? x - w : t.x < -0.2 ? x : x - w / 2, x0, x1 - w); y = clamp(y, y0, y1 - h); for (let go = 0; go < 6; go++) { const q = hits(x, y, w, h, t); if (!q) { ok = true; break; } y = q === box || y > (y0 + y1) / 2 ? y - h - 3 : q[1] + q[3] + 3; if (y < y0) break; } }
      else {
        // to the right of it, to the left, over it or under it: where there is room, and it stays there as long as there is
        const r = Math.max(4, Math.min((t.r || 0) / u, 90)), X = t.x / u, Y = t.y / u, d = r * 0.72 + 5, star = t.kind === 'star' || t.kind === 'you' || t.kind === 'spot', was = e._at || 0; for (let i = -1; i < 6 && !ok; i++) { const v = i < 0 ? was : i; if (i === was) continue; if (star) { const m = Math.max(6, (t.r || 0) / u) + 3; x = v % 2 ? X - w - m : X + m; y = Y - h / 2 + [0, 0, -12, -12, 12, 12][v]; } else { x = v < 4 ? (v % 2 ? X - d - w : X + d) : X - w / 2; y = v < 2 ? Y - d - h + 4 : v < 4 ? Y + d - 4 : v === 4 ? Y + r + 5 : Y - r - h - 4; } if (x < 6 || x + w > W - 6 || y < 4 || y + h > (tall ? y1 : H - 30)) continue; if (!hits(x, y, w, h, t)) { ok = true; e._at = v; } }
      }
      if (ok !== e._on) { e._on = ok; e.classList.toggle('on', ok); } if (!ok) continue; const q = this.Q[c - c0] || (this.Q[c - c0] = [0, 0, 0, h]); R[c++] = q; q[0] = x; q[1] = y; q[2] = w; q[3] = h; e.style.transform = `translate(${Math.round(x * u)}px,${Math.round(y * u)}px)`;
    }
    for (; n < T.length; n++) if (T[n]._on) { T[n]._on = false; T[n].classList.remove('on'); }
  }
}
