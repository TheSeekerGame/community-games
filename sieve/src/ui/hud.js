// What may appear while you are in the world, each thing only while it is needed. ui.set({...}):
//   px          CSS pixels per picture pixel (or set --px on the page)
//   bright      only if the picture cannot be read (light.js does that): 0..1, how light it is behind the words
//   sit         true: nothing at all (a companion may still speak)
//   touch       null | { key:'E', verb:'ring', hold:true, name, x, y, r, tone }   what can be touched; x y CSS pixels, r its size there; tone: its nature's mark beside the name
//                    | { need: tone, have: 0..1, x, y, r }     what is not here for you, or asks more than you are: only the mark of what is missing, hollow, filled as far as you have it, on the thing itself
//   gate        null | { lamps:[{ kind, tone }x3], lit:[bool x3], open, a:0..1 }     this world's door, small, at the foot of the screen. A lamp that turns lit while the door is known is seen to light
//   hold        null | { tone, k:0..1, close:0..1 }     in a hard place: its mark, low, filled as far as you are ready (1: whole, and alight), and the edges of sight closing in
//   shield      null | { k: 0..1, down: is it being worn, empty }     the suit's shield, only while it is not whole (shield.js)
//   flask       null | { tone, left: 0..1|null }     carried, or (left) at work and running out
//   wary        null | { x, y, a:0..1, k:0..1 }     an eye over a creature: 0 shut and calm, 1 wide open and on you
//   pair        null | { a, b, name, line }     two natures held at once for the first time: a line between their marks, its name, its words (it takes its own five seconds)
//   look        null | { name, sub }          what is under the middle of the view, further off
//   ring        null | { cap 0..1, need: tone  (it closes no further than cap: a gap stays, with the hollow mark in it), near 0..1, phase (turns of the beat), x, y, tint:[r,g,b] linear | tone, clean }   the fork sounding
//   compass     null | { heading, marks:[{ kind, bearing, dist, label }] }   while Tab is held. radians, clockwise
//   flight      null | { speed, height, target:{ name, dist, x, y, on }, land:{ ok, text, key }, hint }
//   fishing     null | { tension 0..1, slack: bool, bite: bool }
//   mark        null | { x, y, band, tool, k:0..1|null, dull }     on the thing you look at: its lines (1..4), those your tool has bright; k: how far it is cut; dull: too hard, those you lack blink
//   found       null | [{ x, y, a, kind, band, tool, tint }]     after a scan, up to 24: what each thing gives, and its lines (x y CSS pixels)
//   potions     null | { on: [{ id, k, left, secs }] at work, belt: [{ potion, n } | null x2], show: may one drink here }     what is at work runs out at the left edge; the belt is in the bar of ui/fight.js
//   choice      null | { text, options: [['E', 'take it'], ['Q', 'leave it']] }     stays until it is null; the game reads the keys
//   fight       null | see fight.js: while something hostile is near, what one could cut or pick up, the goal and advice step back
//   chart       null | see chart.js
// From the bus: notice { text, hint: true if it is only worth saying now }, say { token, lines }, read { text } or { letter: true, text: { lines } }, drink / letgo { change, brew }, ring { ok, clean }.
// ui.hud.arrive({ name, line })  ui.hud.notice(text)  ui.hud.say({...})  ui.hud.read(text)  ui.hud.turn(change, {...})
import { Logged } from './logged.js';
import { Identified } from './identified.js';
import { FightHud } from './fight.js';
import { el, clear, key, centre, Grain } from './dom.js';
import { shape, hasShape } from './strokes.js';
import { Pix, bayer, sift, srgb, css, canvas, FINE, size as sized } from './pix.js';
import { drawMark, natureMark } from './glyph.js';
import { Goal } from './goal.js';
import { CutSign } from './cutting.js';
import { BuildBar } from './build.js';
import { Asked, Stuck } from './asked.js';
import { Wanted } from './wanted.js';
import { Drunk } from './potion-signs.js';
import { Sign, Turn, Pair, Eye, Hold, Flask, Letter, Mark, Found, fade, shown } from './signs.js';
import { far, span, cap } from './text.js';
import { TINT } from '../essence/tones.js';
import { hash2, unit } from '../core/hash.js';
import { clamp, smooth, damp } from '../core/math.js';
import { ChartLabels } from './chart.js';
import { FlightHud } from './flight-hud.js';
import { Light } from './light.js';

const TAU = Math.PI * 2, LIGHT = [240, 242, 232], INK = [18, 22, 29];          // pale words on the dark, ink on white worlds and pale noons
const penOf = (e) => (e._ink ? INK : LIGHT);

// ---- the fork's ring: its own arc on the left, the thing's on the right. They swing against each
// other, slower as they come to agree, and close into one still circle.
const RS = 129;
class Ring {
  constructor(hud) { this.hud = hud; this.cv = canvas(RS); this.cv.classList.add('ring'); hud.root.append(this.cv); this.P = new Pix(RS); this.off = 0; this.a = 0; this.near = 0; this.phase = 0; this.end = null; this.last = null; }
  ended(o) { if (this.last?.cap < 1) this.end = { t: 0, ok: true, open: true, clean: 0 }; else if (this.last) this.end = { t: 0, ok: o.ok !== false && (o.clean ?? this.near) > 0.35, clean: o.clean ?? this.near }; }
  update(dt, t, s, calm) {
    if (s) { this.last = s; this.end = null; this.a = damp(this.a, 1, 9, dt); const cap = Math.max(0.05, s.cap ?? 1); this.near = damp(this.near, clamp(s.near || 0, 0, cap) / cap, 10, dt); this.phase = s.phase || 0; } else if (this.last && !this.end) this.ended({}); if (this.end) { this.end.t += dt; if (this.end.t > 0.9) { this.end = null; this.last = null; this.a = 0; this.near = 0; } }
    const PALE = this.pen = penOf(this.cv); const show = !!this.last; if (!show) { if (this.off !== 1) { this.off = 1; this.cv.style.visibility = 'hidden'; } return; } this.off = 0; this.cv.style.visibility = '';
    if (this.end?.open) this.near = damp(this.near, 0, 5, dt); const q = this.last, cut = q.cap < 1 && q.need !== undefined ? 0.36 * smooth(0.25, 0.8, this.near) : 0, tint = q.tint ? srgb(q.tint) : srgb(TINT[q.tone ?? 0]), P = this.P.clear(), c = RS / 2, n = this.near, w = Math.pow(1 - n, 0.8), beat = Math.cos(this.phase * TAU), e = this.end, out = e ? smooth(0, 0.9, e.t) : 0, R = 40 + (e?.ok && !e.open ? out * 17 : 0), alpha = this.a * (e ? 1 - out : 1), shiver = calm ? 0 : w * 1.5;
    const plot = (th, r, col, a) => { const x = c + Math.cos(th) * r, y = c + Math.sin(th) * r; if (FINE.on) { if (a > 0.01) pts.push(x, y, col, Math.min(1, a)); return; } if (a >= 1 || a > bayer(Math.floor(x), Math.floor(y))) P.set(x, y, col, Math.min(1, 0.5 + a * 0.5)); }, pts = []; if (FINE.on) P.vec((g) => { for (let i = 0; i < pts.length; i += 4) { g.fillStyle = css(pts[i + 2], pts[i + 3]); g.beginPath(); g.arc(pts[i], pts[i + 1], 0.62, 0, TAU); g.fill(); } });
    const N = 560, gap = 0.05 + w * 0.2, swing = beat * w * 9, settled = smooth(0.82, 0.97, n) * (e ? 1 - out : 1);
    for (let i = 0; i < N; i++) {
      const u = i / N; if (Math.min(u, 1 - u) * TAU < cut) continue; const th = u * TAU - TAU / 4, right = u < 0.5, k = (u % 0.5) * 2, edge = Math.min(k, 1 - k); if (edge < gap * 0.5 * (e && !e.ok ? 1 + out * 3 : 1)) { if (settled < 0.5) continue; }
      const soft = smooth(0, 0.12, edge - gap * 0.5) * (1 - settled) + settled, bow = Math.sin(k * Math.PI), side = right ? 1 : -1, wave = Math.sin(k * TAU * 4 + t * (right ? 31 : -27)) * shiver * bow, fall = e && !e.ok ? out * 7 * (0.5 + unit(hash2(i >> 3, 5))) : 0;
      const r = R + side * swing * bow + wave + fall, col = right ? tint : PALE; plot(th, r, col, alpha * (0.35 + soft * 0.75));
      if (!calm && w > 0.04 && !e) { const g = R - side * swing * bow * 0.55; if (i % 2) plot(th, g, col, alpha * 0.2 * bow); }        // where it was a moment ago
      if (settled > 0.02) { if (i % 2 === 0) plot(th, r + 2, col, alpha * settled * 0.55); plot(th, r - 1, right ? tint : PALE, alpha * settled * 0.9); if (i % 3 === 0) plot(th, r - 4 - (e ? out * 6 : 0), tint, alpha * settled * 0.4); }
    }
    if (cut > 0.05) drawMark(P, q.need, (c | 0) - 9, (c | 0) - 49, { k: 2, level: q.cap, halo: true, a: alpha * smooth(0.05, 0.3, cut) }); P.into(this.cv); const h = this.hud, u = h.ui.u, x = clamp(Math.round((q.x ?? h.ui.W * u / 2) / u), RS / 2, h.ui.W - RS / 2), y = clamp(Math.round((q.y ?? h.ui.H * u / 2) / u), 50, h.ui.H - 50); this.cv.style.transform = `translate(${(x - (RS >> 1)) * u}px,${(y - (RS >> 1)) * u}px)`;
  }
}

// ---- finding your way: a line, and small signs hung on it
const SIGN = {
  ship: ['...x...', '...x...', '..xxx..', '..xxx..', '.xxxxx.', 'xx.x.xx', '...x...'], singular: ['.x...x.', 'xx...xx', '.x.x.x.', '..xxx..', '.xxxxx.', '.xxxxx.', '..x.x..'], answer: ['.xx.xx.', 'x..x..x', 'x.xxx.x', '.xx.xx.', 'x.xxx.x', 'x..x..x', '.xx.xx.'], sign: ['.x...x.', 'xx...xx', '.x.x.x.', '..xxx..', '.xxxxx.', '.xxxxx.', '..x.x..'],
  cave: ['..xxx..', '.xxxxx.', 'xxx.xxx', 'xx...xx', 'xx...xx', 'xx...xx', 'x.....x'], water: ['...x...', '..xxx..', '..xxx..', '.xxxxx.', '.xx.xx.', '.xxxxx.', '..xxx..'], remainder: ['.......', '.xx....', '.xx....', '.xx..x.', '.xx.xx.', '.xx.xx.', 'xxxxxxx'], planted: ['.xx....', '.xxx.xx', '..xxxxx', '...xxx.', '...x...', '...x...', '..xxx..'], course: ['..xxx..', '.x...x.', 'x.....x', 'x..x..x', 'x.....x', '.x...x.', '..xxx..'],
};
const SIGN_TINT = { ship: '#f0f2e8', answer: '#abe3d9', sign: '#d3a8c8', singular: '#d3a8c8', cave: '#abe3d9', water: '#6fb3b8', remainder: '#b9c0c4', planted: '#9fb870', course: '#91cbde' };
const SIGN_NAME = { ship: 'the ship', answer: 'something new', sign: 'tracks', singular: 'a rare creature', water: 'water', remainder: 'ruins', planted: 'yours', course: 'your target' };
class Compass {
  constructor(hud) { this.hud = hud; this.root = el('div', 'compass', hud.root); this.line = el('canvas', 'px', this.root); this.marks = []; this.label = el('div', 'clabel', this.root); this.w = 0; }
  resize() { this.w = Math.min(321, (this.hud.ui.W - 40) | 1); this.P = new Pix(this.w, 6); this.root.style.width = `calc(var(--u) * ${this.w})`; this.root.style.left = `calc(var(--u) * ${(this.hud.ui.W - this.w) >> 1})`; this.last = null; }
  update(s) {
    fade(this.root, !!s); if (!s) return; const w = this.w, H = s.heading || 0, span = 1.35, h = Math.round(H * 300); if (h !== this.last) {
      this.last = h; const PALE = penOf(this.root), P = this.P.clear(); for (let x = 0; x < w; x++) { const e = 1 - Math.abs(x / w - 0.5) * 2; P.set(x, 5, PALE, 0.9 * sift(e * 2.4, x, 2)); }
      for (let i = -12; i <= 12; i++) { const b = Math.round(H / (Math.PI / 12)) * (Math.PI / 12) + i * Math.PI / 12, d = b - H; if (Math.abs(d) > span) continue; const x = Math.round((d / span * 0.5 + 0.5) * w), e = 1 - Math.abs(d / span); for (let y = 0; y < (Math.round(b / (Math.PI / 12)) % 6 === 0 ? 4 : 2); y++) P.set(x, 4 - y, PALE, 0.35 + e * 0.6); } sized(P.into(this.line));
    }
    const list = s.marks || []; let best = null, bd = 0.32, el0 = 0, er0 = 0; while (this.marks.length < list.length) { const m = el('i', 'cmark', this.root); this.marks.push(m); }
    this.marks.forEach((m, i) => {
      const q = list[i]; if (!q) { m.style.display = 'none'; return; } m.style.display = ''; if (m._k !== q.kind) { m._k = q.kind; const P = new Pix(7); const A = SIGN[q.kind] || SIGN.course, c = SIGN_TINT[q.kind] || SIGN_TINT.course, C = [1, 3, 5].map((j) => parseInt(c.slice(j, j + 2), 16)); if (FINE.on) shape(P, hasShape(q.kind) ? q.kind : 'course', 0, 0, 7, C, { w: 1.2 }); else P.ascii(A, { x: C }); clear(m).append(P.canvas()); }
      let d = (((q.bearing - H) % TAU) + TAU * 1.5) % TAU - Math.PI; const edge = Math.abs(d) > span; d = clamp(d, -span, span); const x = edge ? (d < 0 ? 9 * el0++ : w - 7 - 9 * er0++) : Math.round((d / span * 0.5 + 0.5) * (w - 7)); m.style.transform = `translateX(${x * this.hud.ui.u}px)`; m.style.opacity = edge ? 0.75 : 0.85 + 0.15 * (1 - Math.abs(d / span)); if (!edge && Math.abs(d) < bd) { bd = Math.abs(d); best = q; best._x = x; }
    });
    if (!best) { const i = list.findIndex((q) => q.kind === 'ship'); if (i >= 0) { best = list[i]; const d = (((best.bearing - H) % TAU) + TAU * 1.5) % TAU - Math.PI; best._x = Math.abs(d) > span ? (d < 0 ? 0 : w - 7) : Math.round((d / span * 0.5 + 0.5) * (w - 7)); } }      // where the ship is, always
    const text = best ? `${best.label || SIGN_NAME[best.kind] || ''}${best.dist !== undefined ? `   ${far(best.dist)}` : ''}` : ''; if (text !== this.label.textContent) this.label.textContent = text; if (best) centre(this.label, clamp(best._x + 3, 40, w - 40));
  }
}

// ---- words said low on the screen: a companion's, or those left on a stone
class Speech {
  constructor(hud) { this.hud = hud; this.root = el('div', 'speech', hud.root); this.root.setAttribute('role', 'log'); this.root.setAttribute('aria-live', 'polite'); this.head = el('div', 'head', this.root); const b = el('div', 'said', this.root); this.who = el('div', 'who', b); this.text = el('p', '', b); this.a = el('span', '', this.text); this.b = el('span', 'yet', this.text); this.q = []; this.cur = null; }
  say({ token = null, lines, name = null, stone = false }) {
    lines = [].concat(lines).filter(Boolean); if (!lines.length) return; if (this.q.length > 2) this.q.length = 0; this.q.push({ token, lines, name: name || (token ? `SEEKER #${token}` : ''), stone }); if (!this.cur) this._next();
  }
  _next() {
    const s = this.cur = this.q.shift() || null; if (!s) { fade(this.root, false); return; } this.i = -1; this.root.classList.toggle('stone', s.stone); this.who.textContent = s.name; clear(this.head); this.head.style.display = s.token ? '' : 'none';
    if (s.token) this.hud.ui.headOf(s.token).then((c) => { if (c && this.cur === s) clear(this.head).append(c); }); this._line();
  }
  _line() { this.i++; const l = this.cur.lines[this.i]; if (l === undefined) { this._next(); return; } this.full = l; this.root._h = 0; this.n = 0; this.wait = 0; this.k = 0; this.a.textContent = ''; this.b.textContent = l; if (this.cur.stone) centre(this.root, this.hud.ui.W / 2); else this.root.style.left = ''; fade(this.root, true); }
  leave() { this.q = this.q.filter((s) => !s.stone); if (this.cur?.stone) this._next(); }          // only what was carved: a companion may go on
  hush() { if (!this.cur) return false; this.q.length = 0; this.cur = null; fade(this.root, false); return true; }
  update(dt) {
    if (!this.cur) return; const L = this.full;
    if (this.n < L.length) { this.k += dt * (this.cur.stone ? 17 : 30); let n = this.n; while (this.k >= 1 && n < L.length) { const c = L[n++]; this.k -= /[.!?]/.test(c) && n < L.length ? 11 : /[,;:]/.test(c) ? 5 : 1; } if (n !== this.n) { this.n = n; this.a.textContent = L.slice(0, n); this.b.textContent = L.slice(n); } } else { this.wait += dt; if (this.wait > (this.cur.stone ? 2.6 : 1.5) + L.length * 0.045) this._line(); }
  }
}

const soon = (s) => (s < 90 ? `${Math.ceil(s)} s` : `${Math.round(s / 60)} min`);
export class Hud {
  constructor(ui) {
    this.ui = ui; this.light = new Light(ui.view); this.root = el('div', 'hud', ui.root); const r = this.root;
    this.mark = el('i', 'mark0', r); this.prompt = el('div', 'prompt', r); this.pn = el('div', 'pn', this.prompt); this.pv = el('div', 'pv', this.prompt); this.pk = null; this.at = null;
    this.looked = el('div', 'looked', r); this.ring = new Ring(this); this.compass = new Compass(this); this.note = el('div', 'notice', r); this.note.setAttribute('role', 'status'); this.nq = []; this.nt = 0; this.nd = 1; this.tipT = 0; this.high = 0;
    this.arr = el('div', 'arrival', r); this.big = new Grain(this.arr, 'aname', { space: 1 }); this.al = el('div', 'aline', this.arr); this.as = null;
    this.flying = new FlightHud(this); this.fhint = el('div', 'fhint', r); this.tg = el('div', 'target', r); this.tgm = el('i', '', this.tg); this.tn = el('div', 'tn', this.tg); this.td = el('div', 'td', this.tg); this.tk = el('div', 'tk', this.tg); this.names = Array.from({ length: 8 }, () => el('div', 'world', r)); this.mk = el('div', 'target set', r); el('i', '', this.mk); this.mn = el('div', 'tn', this.mk); this.md = el('div', 'td', this.mk);
    this.homing = el('div', 'homing', r); this.homeT = el('span', '', this.homing, 'To the ship'); this.homeK = el('i', '', this.homing);
    this.keysAt = el('div', 'ckeys', r);
    this.tip = el('div', 'fhint tip', r); this.fd = []; for (let i = 0; i < 11; i++) { const e = el('div', 'found', r); el('i', '', e); e._n = el('span', '', e); this.fd.push(e); }
    this.line = canvas(161, 33); this.line.classList.add('fishline'); r.append(this.line); this.lp = new Pix(161, 33); this.lt = 0;
    this.pick = el('div', 'choice', r); this.need = canvas(20); this.need.classList.add('need'); r.append(this.need); this.np = new Pix(20); this.sign = new Sign(this); this.eye = new Eye(this); this.hard = new Hold(this); this.flask = new Flask(this); this.bandmark = new Mark(this); this.cutsign = new CutSign(this); this.scans = new Found(this); this.asked = new Asked(this); this.stuck = new Stuck(this); this.drunk = new Drunk(this); this.goal = new Goal(this); this.wanted = new Wanted(this); this.buildbar = new BuildBar(this); this.logged = new Logged(this); this.identified = new Identified(this); this.fight = new FightHud(this); this.speech = new Speech(this); this.turned = new Turn(this); this.pair = new Pair(this); this.letter = new Letter(this); this.now = 0; this.chart = new ChartLabels(this);
    const b = ui.bus; b.on('notice', (d) => this.notice(d.text, d.hint, d.lost)); b.on('say', (d) => { if (ui.settings.talk > 0) this.speech.say(d); }); b.on('read', (d) => { if (d.letter) this.letter.open([].concat(d.text?.lines || d.text || [])); else this.read(d.text); }); b.on('ring', (d) => this.ring.ended(d)); b.on('drink', (d) => { if (d.change) this.turn(d.change, d); }); b.on('letgo', (d) => { if (d.change) this.turn(d.change, { ...d, lost: true }); });
  }
  resize() { const k = Math.round(this.ui.u * (globalThis.devicePixelRatio || 1)); this.wide = (k + (this.ui.settings.textSize || 0)) / k; this.root.style.setProperty('--w', this.wide); this.pw = 0; this.ph = 0; for (const e of [this.tip, this.fhint, this.pick, this.looked, this.speech.root, this.pair.root]) e._h = 0; this.compass.resize(); this.fight.resize(); this.chart.resize?.(); this.bandmark.k = ''; if (this.big.text) { this.big.set(this.big.text); if (this.as) this._mid(); } }
  arrive({ name, line = '' }) { this.as = { t: 0 }; this.big.set(name); this.al.textContent = line; this.arr.classList.toggle('wordy', !!line); fade(this.arr, true); fade(this.al, false); this._mid(); }
  _mid() { const W = this.ui.W; this.big.cv.style.left = `calc(var(--u) * ${Math.round((W - this.big.w) / 2)})`; centre(this.al, W / 2); }
  notice(text, hint = false, lost = null) { if (!text || this.nq.some((q) => q.text === text) || this.note.textContent === text && this.nt > 0) return; this.nq.push({ text, hint, lost, at: this.now }); if (this.nq.length > 3) this.nq.shift().lost?.(); }
  say(s) { this.speech.say(s); }
  read(text) { const l = [].concat(text?.lines || text).flatMap((x) => String(x).split(/\n+/)); this.speech.hush(); this.speech.say({ lines: l, stone: true }); }
  turn(change, o = {}) { this.turned.start(change, { seed: (o.self || this.ui.sources.you?.().self)?.seed || 1, lost: o.lost }); }
  _choice(c) { const k = c ? `${c.text}|${this.ui.touchscreen}` : ''; this.asking = !!c; if (k !== this._ck) { this._ck = k; if (c) { clear(this.pick); el('div', '', this.pick, c.text); const o = el('div', 'opts', this.pick); for (const [q, w] of c.options || []) { const s = el('span', '', o); if (!this.ui.touchscreen) key(s, q); el('span', '', s, w); } centre(this.pick, this.ui.W / 2); centre(this.pick.firstChild, Math.round(this.pick.offsetWidth / this.ui.u / 2)); this.pick._h = 0; } } fade(this.pick, !!c); }
  hush() { return this.letter.hush() || this.turned.hush() || this.pair.hush() || this.speech.hush(); }
  // pale or ink, each thing by what is behind it
  _pens(s) {
    const n = this.light.fresh * 1000 + shown.n; if (n === this._pn && s.bright === this._pb) return; this._pn = n; this._pb = s.bright; const W = this.ui.W, H = this.ui.H, low = (e, y) => (e._b ? 1 - e._b / H : y), L = (a, b, y) => (s.bright !== undefined ? s.bright : this.light.at(a, b, y)), at = this.at, q = this.ring.last, u = this.ui.u;
    const pen = (e, b) => { const on = b > (e._ink ? 0.66 : 0.74); if (on === !!e._ink) return false; e._ink = on; e.classList.toggle('ink', on); return true; };
    pen(this.mark, L(0.48, 0.52, 0.5)); if (at) pen(this.prompt, L(at[0] / W, (at[0] + (this.pw || 60)) / W, at[1] / H)); pen(this.looked, L(0.4, 0.6, low(this.looked, 0.66))); if (pen(this.compass.root, L(0.27, 0.73, 0.07))) this.compass.last = null; pen(this.note, L(0.36, 0.64, 0.14)); pen(this.fhint, L(0.42, 0.58, low(this.fhint, 0.78))); pen(this.tip, L(0.38, 0.62, low(this.tip, 0.78))); pen(this.turned.root, L(0.4, 0.6, low(this.turned.root, 0.88))); pen(this.pair.root, L(0.4, 0.6, low(this.pair.root, 0.88))); pen(this.speech.root, this.speech.root.classList.contains('stone') ? L(0.36, 0.64, low(this.speech.root, 0.74)) : L(0.3, 0.7, low(this.speech.root, 0.92))); pen(this.pick, L(0.4, 0.6, low(this.pick, 0.7))); pen(this.line, L(0.38, 0.62, 0.72)); pen(this.ui.touch.root, L(0.74, 1, 0.88));
    if (pen(this.arr, L(0.32, 0.68, 0.29))) this.big.tint(penOf(this.arr), this.arr._ink ? [236, 241, 242] : [7, 8, 12]); if (q) { const x = (q.x ?? W * u / 2) / u / W, y = (q.y ?? H * u / 2) / u / H; pen(this.ring.cv, L(x - 0.07, x + 0.07, y)); } const g = s.flight?.target; if (g) pen(this.tg, L(g.x / u / W, g.x / u / W + 0.1, g.y / u / H)); const c = s.chart?.pick; if (c) pen(this.chart.card, L(c.x / u / W, c.x / u / W + 0.2, c.y / u / H));
  }

  // what stands low on the screen stands one above the other, whatever comes together: the door's sign, a voice, the
  // line of advice, a choice, the name of something far off. high: how far up that reaches, for what floats over the world
  _stack() {
    const ui = this.ui, W = ui.W, H = ui.H, u = ui.u, tall = ui.tall && ui.touchscreen, S = this.sign.cv, V = this.speech.root, stone = V.classList.contains('stone'), talk = V._on && !stone, foot = tall ? 150 : 14, F = this.fight; let top = 0;
    const put = (e, at, h = 0) => { if (!e._on) return; h = h || e._h || (e._h = Math.ceil(e.offsetHeight / u)); const b = Math.max(Math.round(at), top); if (e._b !== b) { e._b = b; e.style.bottom = `calc(var(--u) * ${b})`; } top = b + h + 5; };
    put(F.own, 8); if (F.own._on && tall) top = 0;
    if (S._on) { const at = tall ? Math.round((W * u - 190) / 2 / u) : talk ? Math.round(W / 2 - 143 * (this.wide || 1) - 36) : W >> 1, aside = tall || (talk && at > 52), x = aside ? at : W >> 1; if (S._x !== x) { S._x = x; S.style.left = `calc(var(--u) * ${x - 40})`; } if (aside) { if (S._b !== 4) { S._b = 4; S.style.bottom = 'calc(var(--u) * 4)'; } } else put(S, 4, 58); }
    put(this.turned.root, foot); put(this.pair.root, foot); put(this.hard.mark, foot, 28); if (!stone) put(V, tall ? 150 : this._hm ? Math.round(H * 0.23) : 22); put(this.line, H * 0.2, 33); put(this.tip, this.ui.state.flight?.view === 'out' && !tall ? 14 : H * 0.21); put(this.fhint, this.ui.state.flight?.view === 'out' && !tall ? 14 : H * 0.21); put(this.pick, H * 0.24); if (stone) put(V, H * 0.22); this.high = top; put(this.looked, H * 0.32);
  }
  // is something written there already? (interface pixels)
  _over(x, y, w) { const W = this.ui.W, a = this.at; return (y > this.ui.H - this.high - 6 && x + w > W * 0.24 && x < W * 0.76) || !!(a && this.prompt._on && x < a[0] + this.pw + 4 && x + w > a[0] - 4 && y > a[1] - 8 && y < a[1] + this.ph + 6); }
  // the mark of what something asks for, on the thing itself
  _need(c) {
    fade(this.need, !!c); if (!c) return; const ui = this.ui, u = ui.u, h = Math.round(clamp(c.have || 0, 0, 1) * 18), k = c.need * 100 + h; if (this.nk !== k) { this.nk = k; drawMark(this.np.clear(), c.need, 1, 1, { k: 2, level: h / 18, halo: true }).into(this.need); }
    const x = clamp(Math.round((c.x ?? ui.W * u / 2) / u), 14, ui.W - 14), y = clamp(Math.round((c.y ?? ui.H * u / 2) / u), 20, ui.H - this.high - 16); this.need.style.transform = `translate(${(x - 10) * u}px,${(y - 10) * u}px)`;
  }

  update(dt, t) {
    const s = this.ui.state, ui = this.ui, u = ui.u, W = ui.W, H = ui.H, quiet = ui.busy || !!s.chart, asked = ui.name === 'card' && !s.chart && !!s.flight, side = !!s.chart && ui.name === 'beside', foes = !!s.fight?.danger, back = ui.busy && !asked && !side; if (this._q !== quiet || this._bk !== back || this._s !== !!s.sit || this._ch !== !!s.chart) { this._q = quiet; this._bk = back; this._ch = !!s.chart; this._s = !!s.sit; this.root.classList.toggle('back', back); this.root.classList.toggle('sit', !!s.sit); this.root.classList.toggle('charted', !!s.chart); }
    if (dt) this.light.tick(dt); this._pens(s); this._stack(); if (asked) this.high = Math.max(this.high, ui.win.top); const any = quiet || foes || (s.sit && !s.touch?.sat) || this.letter.s ? null : s.touch, asks = !!any && any.need !== undefined && any.need !== null, c = asks ? null : any; fade(this.mark, !!c && !s.ring); this._need(asks && !s.ring ? any : null);
    if (c) {
      const k = `${c.key}|${c.verb}|${c.name}|${c.hold}|${c.tone}|${c.ink}|${ui.touchscreen}`; if (k !== this.pk) { this.pk = k; clear(this.pn); if (c.tone !== undefined && c.tone !== null) this.pn.append(natureMark(c.tone, 9, { halo: true })); el('span', '', this.pn, cap(c.name || '')).style.color = c.ink || ''; clear(this.pv); if (!c.verb) this.pv.textContent = ''; else if (ui.touchscreen) this.pv.textContent = c.hold ? `hold to ${c.verb}` : c.verb; else { if (c.hold) el('span', '', this.pv, 'hold'); key(this.pv, c.key || 'E'); el('span', 'v', this.pv, c.verb); } this.pw = 0; }
      if (!this.pw) { this.pw = Math.ceil(this.prompt.offsetWidth / u); this.ph = Math.ceil(this.prompt.offsetHeight / u); } const px = (c.x ?? W * u / 2) / u, py = (c.y ?? H * u / 2) / u, r = clamp((c.r ?? 14 * u) / u, 8, 60), right = px + r + 8 + this.pw < W - 8, tx = right ? px + r + 6 : px - r - 6 - this.pw, ty = clamp(py - 10, 24, Math.max(24, H - Math.max(40, this.high) - this.ph - 6));
      if (!this.at) this.at = [tx, ty]; else { this.at[0] = damp(this.at[0], tx, 14, dt); this.at[1] = damp(this.at[1], ty, 14, dt); } this.prompt.style.transform = `translate(${Math.round(this.at[0]) * u}px,${Math.round(this.at[1]) * u}px)`; const far = Math.hypot(px - W / 2, py - H / 2) > 26; this.mark.style.transform = far ? `translate(${Math.round(px - W / 2) * u}px,${Math.round(py - H / 2) * u}px)` : '';      // on the thing itself, unless you look straight at it
    } else if (!this.prompt._on) this.at = null;
    fade(this.prompt, !!c && !s.ring); const lk = !c && !quiet && !foes && !s.sit && !s.ring && !this.as ? s.look : null; if (lk) { const tx = lk.sub ? `${lk.name}   ${lk.sub}` : lk.name; if (this.looked.textContent !== tx) { this.looked.textContent = tx; this.looked._h = 0; centre(this.looked, W / 2); } } fade(this.looked, !!lk);
    this.ring.update(dt, t, quiet ? null : s.ring, ui.calm); this.compass.update(quiet || s.sit ? null : s.compass);
    this._choice(quiet ? null : s.choice);
    // the name of a place
    if (this.as) { const a = this.as; a.t += dt; const L = this.al.textContent ? 7.6 : 6; this.big.show(smooth(0.2, 2.4, a.t) * (1 - smooth(L - 1.8, L, a.t))); if (a.t > 2.1 && a.t < L - 1.6) fade(this.al, true); else if (a.t > L - 1.6) fade(this.al, false); if (a.t > L + 0.5) { this.as = null; fade(this.arr, false); } }
    // one line of advice at a time: a notice waits until the tip has been read, the tip waits for the notice; what the hands need now waits for nobody
    const tipped = quiet || s.sit || this.turned.s || this.pair.s || this.letter.s ? null : s.tip, hot = !!(s.ring || s.fishing || s.choice); if (tipped && tipped.text === this._tt) this.tipT += dt; else { this._tt = tipped?.text; this.tipT = 0; }
    this.now += dt; for (let i = this.nq.length - 1; i >= 0; i--) if (this.nq[i].hint && this.now - this.nq[i].at > 4) this.nq.splice(i, 1)[0].lost?.();          // a hint that had to wait so long is about something else by now
    if (this.nt > 0) { this.nt -= dt; const left = this.nt / this.nd; if (hot && left > 0.55) this.nq.unshift({ text: this.note.textContent, hint: this.nh, at: this.now }); if (this.nt <= 0 || s.chart || hot || s.sit) { fade(this.note, false); this.nt = 0; this.nw = 0.5; this.tipT = 0; } }
    else if (this.nw > 0) this.nw -= dt; else if (this.nq.length && !quiet && !hot && !s.sit && !this.as && !this.turned.s && !this.pair.s && !this.letter.s && (!tipped || this.tipT > 4)) { const q = this.nq.shift(), x = q.text; this.nh = q.hint; this.note.textContent = x; centre(this.note, W / 2); fade(this.note, true); this.nt = this.nd = 2.6 + x.length * 0.05; }
    const noted = this.nt > 0 || this.nw > 0, ny = s.compass || s.fight?.boss ? Math.max(Math.round(34 + 24 * (this.wide || 1)), Math.round(H * 0.12)) : 0; if (ny !== this._ny) { this._ny = ny; this.note.style.top = ny ? `calc(var(--u) * ${ny})` : ''; }
    // flying
    const f = (quiet && !asked) || s.sit ? null : s.flight;      /* the card before she sets off leaves the instruments to be seen */ if (this._hm !== !!s.flight) { this._hm = !!s.flight; } fade(this.fhint, !!(f && !asked && (f.land?.ok || (!noted && (f.land || f.hint))))); if (f) {
      const h = f.land ? f.land.text : f.hint || '', hk = `${h}|${f.land?.ok}|${f.land?.key}|${ui.touchscreen}`; if (hk !== this._h) { this._h = hk; clear(this.fhint); if (f.land?.hold && !ui.touchscreen) el('span', '', this.fhint, 'hold'); if (f.land?.ok && !ui.touchscreen) key(this.fhint, f.land.key || 'L'); el('span', '', this.fhint, h); this.fhint.classList.toggle('no', !!(f.land && !f.land.ok)); centre(this.fhint, W / 2); this.fhint._h = 0; }
    }
    // what to do now, and what answered the fork
    const p = noted && !hot ? null : tipped; fade(this.tip, !!p); if (p) { const k = `${p.key}|${p.hold}|${p.text}|${p.more?.key}`; if (k !== this._tk) { this._tk = k; clear(this.tip); for (let q = p; q; q = q.more) { const at = q === p ? this.tip : el('span', 'more', this.tip); if (q.hold) el('span', '', at, q.hold === true ? 'hold' : q.hold); if (q.key) key(at, q.key); el('span', '', at, q.text); } centre(this.tip, W / 2); this.tip._h = 0; } }
    const fd = quiet ? null : s.finds; if (fd) for (let i = 1; i < fd.length; i++) for (let j = 0; j < i; j++) if (Math.abs(fd[i].x - fd[j].x) < 90 * u && Math.abs(fd[i].y - fd[j].y) < 10 * u) { fd[i].y = fd[j].y + 10 * u; j = -1; }      /* one under the other */ this.fd.forEach((e, i) => { const o = fd?.[i]; fade(e, !!o); if (!o) return; if (e._n.textContent !== o.name) { e._n.textContent = o.name; e._w = Math.ceil(e.offsetWidth / u); } e.classList.toggle('fresh', !!o.fresh); e.style.opacity = this._over(o.x / u, o.y / u, e._w || 60) ? 0 : o.a.toFixed(2); e.style.transform = `translate(${Math.round(o.x / u) * u}px,${Math.round(o.y / u) * u}px)`; });
    const put = (e, n, d, g) => { fade(e, !!g); if (!g) return; if (n.textContent !== g.name) n.textContent = g.name; const w = (g.far ? span(g.dist) : far(g.dist)) + (g.eta ? `, ${soon(g.eta)}` : ''); if (d.textContent !== w) d.textContent = w; e.classList.toggle('going', !!g.on); e.classList.toggle('away', !!g.off); e.classList.toggle('held', !!g.lock); e.classList.toggle('left', g.x / u > W - 90); g.px = clamp(g.x / u, 14, W - 14); g.py = clamp(g.y / u, 14, H - Math.max(40, this.high + 26)); const r = (g.r || 0) * H * 0.56; g.half = clamp(r, 8, 70); g.wide = r > 90; const aside = g.off ? 7 : e === this.mk ? 0 : g.half - 7; e.style.transform = `translate(${Math.round(g.px + (g.x / u > W - 90 ? -aside : aside)) * u}px,${Math.round(g.py) * u}px)`; };
    const near = f?.marks || null; this.names.forEach((e, i) => { let o = near?.[i]; if (o && ((f.target && o.name === f.target.name) || this.flying.over(o.x / u, o.y / u))) o = null; fade(e, !!o); if (!o) return; if (e.textContent !== o.name) e.textContent = o.name; e.style.transform = `translate(${Math.round(o.x / u) * u}px,${Math.round(o.y / u) * u}px)`; });
    const g = f?.target || null; put(this.tg, this.tn, this.td, g); put(this.mk, this.mn, this.md, f?.mark || null); this.flying.update(dt, t, f, ui.calm); const kk = g?.key && !ui.touchscreen && !asked ? g.key : ''; if (kk !== this._kk) { this._kk = kk; clear(this.tk); if (kk) { key(this.tk, kk); el('span', '', this.tk, 'go there'); } }
    { const L = quiet || foes || s.sit || s.cut?.live || ui.touchscreen || !s.keys?.length ? null : s.keys, k = L ? L.map((x) => x.key + x.text).join() : ''; fade(this.keysAt, !!L); if (!!L !== this._cl || (L && k !== this._ck)) { this._cl = !!L; this.drunk.root.style.bottom = L ? `${L.length * 1.7 + 1.6}rem` : ''; } if (L && k !== this._ck) { this._ck = k; clear(this.keysAt); for (const x of L) { const q = el('div', '', this.keysAt); key(q, x.key); el('span', '', q, x.text); } } }
    const hk = s.home?.k || 0, hc = s.home?.cut || 0; fade(this.homing, hk > 0.02 || hc > 0.1); if (hk > 0.02 || hc > 0.1) { const no = hk <= 0.02, q = no ? 'Interrupted' : s.home.to === 'base' ? 'To the base' : 'To the ship'; if (this.homeT.textContent !== q) this.homeT.textContent = q; this.homing.classList.toggle('no', no); this.homeK.style.transform = `scaleX(${(no ? 1 : hk).toFixed(3)})`; }
    const still = quiet || s.sit || foes; this.fight.update(dt, t, quiet || s.sit ? null : s.fight || null, ui.calm, quiet || s.sit ? null : s.potions || null, s.chart ? null : s.shield || null); this.sign.update(dt, still ? null : s.gate, ui.calm); this.eye.update(still ? null : s.wary); this.hard.update(dt, t, still ? null : s.hold, ui.calm); this.flask.update(t, still ? null : s.flask, ui.calm); this.bandmark.update(t, still ? null : s.mark, ui.calm); this.cutsign.update(dt, t, still ? null : s.cut, ui.calm); this.scans.update(still ? null : s.found); this.asked.update(still ? null : s.ask); this.stuck.update(still ? null : s.stuck); this.goal.update(quiet || foes || s.cut?.live ? null : s.goal); this.wanted.update(dt); this.buildbar.update(still ? null : s.build); this.logged.update(dt, quiet); this.identified.update(dt, quiet || foes); this.drunk.update(t, quiet ? null : s.potions?.on || null, ui.calm); this.pair.update(dt, s.pair, quiet || !!this.letter.s); this.letter.update(dt, quiet); this._fish(dt, t, quiet ? null : s.fishing); this.speech.update(dt); this.turned.update(dt); this.chart.update(dt, ui.busy && !side ? null : s.chart, side);
  }
  // the line between you and the water: it hangs, tightens, trembles
  _fish(dt, t, f) {
    fade(this.line, !!f); if (!f) return; const PALE = penOf(this.line); this.lt = damp(this.lt, clamp(f.tension || 0, 0, 1), 12, dt); const P = this.lp.clear(), k = this.lt, sag = (1 - k) * (f.slack === false ? 0.55 : 1) * 17, hot = smooth(0.62, 0.95, k), shake = this.ui.calm ? 0 : k * k * 1.8 + (f.bite ? 1.4 : 0), col = [PALE[0] + (232 - PALE[0]) * hot, PALE[1] + (112 - PALE[1]) * hot, PALE[2] + (84 - PALE[2]) * hot]; let py = null;
    const wave = (v) => 8 + Math.sin(v * Math.PI) * sag + Math.sin(v * Math.PI * 5 + t * 58) * shake * Math.sin(v * Math.PI); if (FINE.on) P.vec((g) => { const q = g.createLinearGradient(0, 0, 161, 0); for (const [a, b] of [[0, 0], [0.11, 0.95], [0.89, 0.95], [1, 0]]) q.addColorStop(a, css(col, b)); g.strokeStyle = q; g.lineWidth = 0.8; g.lineJoin = 'round'; g.beginPath(); for (let x = 0; x <= 160; x += 1) g.lineTo(x + 0.5, wave(x / 160) + 0.5); g.stroke(); }); else for (let x = 0; x < 161; x++) { const v = x / 160, y = Math.round(8 + Math.sin(v * Math.PI) * sag + Math.sin(v * Math.PI * 5 + t * 58) * shake * Math.sin(v * Math.PI)), e = Math.min(1, Math.min(v, 1 - v) * 9); if (e > bayer(x, y)) { P.set(x, y, col, 0.9); if (py !== null) for (let q = Math.min(py, y) + 1; q < Math.max(py, y); q++) P.set(x, q, col, 0.6); } py = y; }
    const d = Math.round(142 - (f.out !== undefined ? 0 : 0)), by = Math.round(8 + Math.sin(d / 160 * Math.PI) * sag) + (f.bite ? 3 : 0); P.oval(d, by, 2, 2.4, (u, v) => (v < 0 ? [205, 118, 92] : PALE)); if (f.bite) for (const R of [5, 8]) P.circle(d, by, R + (t * 9) % 3, PALE, 0.4, (a) => Math.sin(a) > -0.2 && Math.cos(a * 2) > 0); P.into(this.line);
  }
}
