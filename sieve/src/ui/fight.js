// What a fight shows, and nothing of it elsewhere. ui.set({ fight }), made by game/fight.js hud() and placed on the screen by game/face.js _fight():
//   null | { hp, max, hurt 0..1, armed (the weapon is out), danger (something is near), racks [weapon id], id: the one in the hand, laid [form | null x3], form: the one worn, world, cool [s x3], wait [s x3] the whole of each, shot [shot | null x2], any (one has a shot), pad, from: angle | null (0 ahead, right positive),
//     who: { b, on, x, y } | null      the beast one fights, and where its bar goes (CSS pixels)      boss: beast | null      learn: { beast, k 0..1, known } | null      worn: the form one has taken | null, .cd: seconds until its special      nums: [{ n, t, k, x, tint, sx, sy }] }
// Text beside pictures is ordinary elements, set only when it changes.
// Low in the middle one's health, and under it a bar of what each key does, each with its key and one word: hit, shoot, push, dash. After a gap, once there is something to choose from,
// 1 2 3 the weapons and 4 5 6 the forms, and X and Z the potions at the belt. The page (ui/arsenal.js) shows the same.
// a bar over the beast, a wide one at the top for a mighty one, numbers where one hits, red at the edge a hit came from.
// Everything is a small canvas drawn again only when something in it changed; the numbers share one.
import { el, clear, key } from './dom.js';
import { Pix, canvas, size as sized, bayer } from './pix.js';
import { fade } from './signs.js';
import { hideMark, elementMark, drawElement, shotPix, ringPix, mousePix, digits, digitPix } from './arms-signs.js';
import { shapePix } from './shape-sign.js';
import { drawPlan } from './signs.js';
import { bottlePix } from './potion-signs.js';
import { costOf } from '../fight/shots.js';
import { EFFECTS } from '../craft/potion.js';
import { cap } from './text.js';
import { clamp } from '../core/math.js';

const VOID = [7, 8, 12], PALE = [240, 242, 232], RED = [226, 92, 74], GOOD = [150, 214, 176], LOW = [255, 150, 84], ICE = [130, 206, 240], SHIELD = [150, 200, 255], DARK = [40, 44, 54], STUN = [255, 226, 140], MOST = 24;
const WORDS = Array.from({ length: 16 }, (_, i) => [i & 4 && 'frozen', i & 8 && 'stunned', i & 2 && 'melting', i & 1 && 'burning'].filter(Boolean).join(', '));      // by what is on: burn 1, acid 2, frozen 4, stun 8
const SIGNS = [[4, 'ice'], [8, 'stun'], [2, 'acid'], [1, 'fire']], WIDE = { small: 36, medium: 48, large: 66, mighty: 66 };
const rect = (P, x0, y0, w, h, c, a = 1) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) P.set(x, y, c, a); };
const lit = (c) => c.map((v) => v + (255 - v) * 0.35), pics = new WeakMap(), pic = (s) => { if (!pics.has(s)) pics.set(s, shotPix(s)); return pics.get(s); }, RING = ringPix(), nums = {};
function put(P, Q, x, y, rows = 99, dim = 1, sheer = 1) { for (let j = 0; j < Q.h; j++) for (let i = 0; i < Q.w; i++) { const k = (j * Q.w + i) * 4, a = Q.d[k + 3] / 255; if (a) { const m = j < rows ? dim : 1; P.set(x + i, y + j, [Q.d[k] * m, Q.d[k + 1] * m, Q.d[k + 2] * m], a * sheer); } } }
// a weapon as a picture for a slot, and a slot with something in it. on: in use; ghost: where it would go
// what one sets out with is a tool, and in a fight a blade: here it is called and drawn as what it does
export const gunName = (id) => (id === 'cutter' ? 'starter blade' : id);
const DASH = new Pix(22).ascii(['....#.....#.......', '.....#.....#......', '......#.....#.....', '.......#.....#....', '........#.....#...', '.........#.....#..', '........#.....#...', '.......#.....#....', '......#.....#.....', '.....#.....#......', '....#.....#.......'], { '#': [130, 206, 240] }, 3, 5);
const guns = {}; export const gunPix = (id, slots = null) => { if (id === 'cutter') id = 'blade'; if (!slots && guns[id]) return guns[id]; const P = new Pix(22); drawPlan(P, id, 3, 3, 16, slots || [1, 1, 1, 1].map(() => ({ have: 1, n: 1, tint: [0.72, 0.76, 0.8] }))); if (!slots) guns[id] = P; return P; };
export function slotPix(P, Q, on = false, ghost = false) { P.clear(); rect(P, 0, 0, 24, 24, VOID, 0.72); const c = on ? [255, 214, 104] : Q && !ghost ? [150, 158, 168] : [92, 100, 114]; for (let k = 0; k < 24; k++) for (const [x, y] of [[k, 0], [k, 23], [0, k], [23, k]]) if (!ghost || (x + y) % 4 < 2) P.set(x, y, c); if (Q) put(P, Q, 1, 1, 99, 1, ghost ? 0.4 : 1); return P; }
// a number written into a picture; x: its left edge, or its middle
export function write(P, style, n, x, y, mid = false) { const D = nums[style] || (nums[style] = digitPix(style)), w = D.w / 10, s = String(n), step = w - 1; if (mid) x -= Math.round(s.length * step / 2); for (const ch of s) { const d = +ch; for (let j = 0; j < D.h; j++) for (let i = 0; i < w; i++) { const k = (j * D.w + d * w + i) * 4; if (D.d[k + 3]) P.set(x + i, y + j, [D.d[k], D.d[k + 1], D.d[k + 2]], D.d[k + 3] / 255); } x += step; } return x; }
// how a number looks, by what kind of hit it was: see game/fight.js nums
export const styleOf = (n) => (n.k === 2 ? (n.t < 0.07 ? 'flash' : 'weak') : n.k === 0 ? tickOf(n.tint) : n.k === -1 ? 'tough' : 'plain');
const tickOf = (c) => (!c ? 'tough' : c[0] > c[1] && c[0] > c[2] ? 'fire' : c[1] > c[2] ? 'acid' : c[0] > 0.6 ? 'shock' : 'ice');
// which way a hit came from, as one of sixteen; -1: from everywhere
export const sideOf = (a) => (a === null || a === undefined ? -1 : ((Math.round(a / (Math.PI / 8)) % 16) + 16) % 16);
// red along the edges of the picture, deepest on that side. Only a band: what is in the middle is never touched
export function edge(P, side) {
  P.clear(); const { w: W, h: H, d } = P, B = Math.max(16, Math.round(Math.min(W, H) * 0.13)), a = side * Math.PI / 8, sx = Math.sin(a), sy = -Math.cos(a);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x, H - 1 - y); if (e >= B) { if (y >= B && y < H - B) x = W - B - 1; continue; } const u = (x / W - 0.5) * 2, v = (y / H - 0.5) * 2, l = Math.hypot(u, v) || 1, k = side < 0 ? 0.45 : Math.max(0, (u * sx + v * sy) / l) ** 3, q = k * (1 - e / B) ** 1.4; if (q > 0.04 && Math.floor(q * 6 + bayer(x, y)) > 0) { const i = (y * W + x) * 4; d[i] = 214; d[i + 1] = 44; d[i + 2] = 30; d[i + 3] = Math.min(6, Math.floor(q * 6 + bayer(x, y))) / 6 * 165; } } return P;
}

// ---- the bar of a beast: its kind of body, name and element, health with what was just lost, a shield over it, and what is done to it
class Foe {
  constructor(hud, big) { this.big = big; this.root = el('div', big ? 'ffoe fboss' : 'ffoe', hud.root); this.head = el('div', 'fname', this.root); this.bar = canvas(8); this.root.append(this.bar); const s = el('div', 'fstate', this.root); this.st = canvas(44, 11); s.append(this.st); this.word = el('span', '', s); this.SP = new Pix(44, 11); this.b = null; this.bits = -1; }
  _meet(b, W) { const S = b.spec, w = this.w = this.big ? Math.min(260, Math.round(W * 0.42)) & ~1 : WIDE[S.cls] || 48; this.b = b; this.ghost = b.hp / b.max; this.wait = 0; this.a = this.c = this.d = this.e = this.bits = -1; clear(this.head).append(hideMark(S.hide)); el('span', '', this.head, cap(b.elite ? `${b.elite} ${S.name}` : S.name)); if (S.element) this.head.append(elementMark(S.element)); this.root.classList.toggle('elite', !!b.elite); this.h = this.big ? 10 : 7; this.P = new Pix(w + 2, this.h + 2); this.full = b.shield > 0 ? b.shield : 1; this.pw = 0; }
  // x, y: where its foot goes, interface pixels; roof: nothing of it above this
  update(dt, b, x, y, ui, learn = null, roof = 8) {
    fade(this.root, !!b); if (!b) { this.b = null; return; } if (b !== this.b) this._meet(b, ui.W); const w = this.w, h = this.h, k = clamp(b.hp / b.max, 0, 1); if (k > this.ghost) this.ghost = k; else if (k < this.ghost) { if (k !== this.was) this.wait = 0.3; if ((this.wait -= dt) < 0) this.ghost = Math.max(k, this.ghost - dt * 0.9); } this.was = k; if (b.shield > this.full) this.full = b.shield;
    const a = Math.ceil(k * w), c = Math.ceil(this.ghost * w), d = b.shield > 0 ? Math.ceil(b.shield / this.full * w) : 0, e = Math.round((learn ? (learn.known ? 1 : clamp(learn.k, 0, 1)) : clamp(b.gauge?.stun || 0, 0, 1)) * w), bits = (b.burn > 0 ? 1 : 0) + (b.acid > 0 ? 2 : 0) + (b.frozen > 0 ? 4 : 0) + (b.stun > 0 ? 8 : 0), L = !learn ? 0 : learn.known ? 2 : 1;
    if (a !== this.a || c !== this.c || d !== this.d || e !== this.e || bits !== this.bits || L !== this.L) {
      const P = this.P.clear(), t = h - 2; rect(P, 0, 0, w + 2, h + 2, VOID, 0.82); rect(P, 1, 1, w, t, DARK); rect(P, 1, 1, c, t, [250, 226, 196]); const f = bits & 4 ? ICE : RED; rect(P, 1, 1, a, t, f); rect(P, 1, 1, a, 1, lit(f)); if (d) { rect(P, 1, 1, d, this.big ? 3 : 2, SHIELD); } rect(P, 1, h, e, 1, L ? GOOD : STUN); if (this.big) for (const q of [0.25, 0.5, 0.75]) rect(P, 1 + Math.round(w * q), 1, 1, t, VOID, 0.6); sized(P.into(this.bar));
      if (bits !== this.bits || L !== this.L) { const S = this.SP.clear(); let i = 0; for (const [m, s] of SIGNS) if (bits & m) drawElement(S, s, 1 + 11 * i++, 1); this.st.style.width = `calc(var(--u) * ${Math.max(0, i * 11)})`; this.st.width = Math.max(1, i * 11); if (i) this.st.getContext('2d').putImageData(new ImageData(S.d, 44, 11), 0, 0); this.word.textContent = L === 2 ? 'you know this form' : L ? 'learning its form' : WORDS[bits]; }
      this.a = a; this.c = c; this.d = d; this.e = e; this.bits = bits; this.L = L;
    }
    if (this.big) { if (this.W !== ui.W) { this.W = ui.W; this.pw = 0; } if (!this.pw) { this.pw = 1; this.root.style.width = `calc(var(--u) * ${ui.W - 24})`; } return; } if (!this.pw || this.u !== ui.u) { this.u = ui.u; this.pw = Math.ceil(this.root.offsetWidth / ui.u) + 1; this.ph = Math.ceil(this.head.offsetHeight / ui.u) + h + 4; } const q = this.pw >> 1, X = Math.round(clamp(x, q + 4, ui.W - q - 4)) - q, Y = Math.round(clamp(y, this.ph + Math.max(roof, ui.touchscreen ? 40 : 8), ui.H - 70)) - this.ph; if (X !== this.X || Y !== this.Y || this.v !== ui.u) { this.X = X; this.Y = Y; this.v = ui.u; this.root.style.transform = `translate(${X * ui.u}px,${Y * ui.u}px)`; }
  }
}

export class FightHud {
  constructor(hud) {
    this.hud = hud; const r = hud.root; this.edge = el('canvas', 'px fedge', r); this.flat = el('canvas', 'px fnums', r); this.g2 = this.flat.getContext('2d'); this.foe = new Foe(hud, false); this.boss = new Foe(hud, true); this.own = el('div', 'fown', r); this.name = el('div', 'fform', this.own); this.name.hidden = true; this.form = ''; this.hp = canvas(126, 11); this.own.append(this.hp); this.HP = new Pix(126, 11); this.row = el('div', 'fslots', this.own);
    const slot = (cls) => { const e = el('div', `fslot ${cls}`, this.row), cv = canvas(24); e.append(cv); return { e, cv, P: new Pix(24), k: el('i', '', e), b: el('b', '', e), s: undefined, q: -1, f: false, t: 0 }; }, press = (o, n) => { o.e.addEventListener('pointerdown', (ev) => { if (!hud.ui.touchscreen) return; ev.preventDefault(); ev.stopPropagation(); hud.ui.input?.touch?.({ press: n }); setTimeout(() => hud.ui.input?.touch?.({ release: n }), 60); }); return o; };
    this.hit = slot('act'); this.hit.b.textContent = 'hit'; this.slots = [0, 1, 2].map(() => slot('act')); this.dash = slot('act'); this.dash.b.textContent = 'dash'; this.acts = [this.hit, ...this.slots, this.dash]; ['shoot', 'shoot', 'push'].forEach((w, i) => { this.slots[i].b.textContent = w; }); this.guns = [0, 1, 2].map((i) => press(slot('gun'), `n${i}`)); this.forms = [0, 1, 2].map((i) => press(slot('form'), `n${i + 3}`)); this.guns.concat(this.forms).forEach((o, i) => key(o.k, `${i + 1}`)); this.drinks = ['sip0', 'flask'].map((n) => press(slot('drink'), n)); this.told = 0; this.said = ''; hud.ui.bus.on('fight-drawn', (d) => { this.said = cap(gunName(d.id)); this.told = 1.6; }); this.won = el('div', 'fwon', r); this.won.setAttribute('role', 'status'); this.wonT = 0; this.any = false; this.a = this.c = -1; this.hurt = 0; this.side = -9; this.o = -1; this.keys = '';
    const b = hud.ui.bus, more = (s) => { const n = costOf(s) - ((s.n || 1) - 1); return Number.isFinite(n) ? `${n} more for level ${(s.level || 1) + 1}` : ''; }; b.on('fight-shot', (d) => this._won(d.shot, 'New shot')); b.on('fight-shot-again', (d) => this._won(d.shot, more(d.shot))); b.on('fight-shot-level', (d) => this._won(d.shot, `Level ${d.shot.level}`, true));
  }
  resize() { const { W, H } = this.hud.ui; this.EP = null; this.side = -9; for (const c of [this.flat, this.edge]) { c.width = W; c.height = H; sized(c); } this.any = false; this.own._h = this.won._h = 0; this.foe.b = this.boss.b = null; }
  _won(shot, note, good = false) { if (!shot) return; const r = clear(this.won); r.append(shotPix(shot).canvas()); const w = el('div', '', r); el('b', '', w, cap(shot.name)); if (note) el('span', good ? 'good' : '', w, note); this.wonT = 3.6; r._h = 0; }
  // the keys under the slots: what the hands hold now
  _keys(pad) { const k = pad ? 'pad' : 'keys'; if (k === this.keys) return; this.keys = k; this.row.classList.toggle('bare', !!pad); this.acts.forEach((o, i) => { clear(o.k); if (!pad && i < 2) o.k.append(mousePix(i).canvas()); else key(o.k, (pad ? ['X', 'RT', 'LT', 'B', 'RB'] : ['', '', 'R', 'Q', 'Shift'])[i]); }); }
  // a weapon or a form under its number; on: it is the one in use
  _keep(o, s, on, world) { o.e.hidden = !s; if (!s || (o.s === s && o.on === on)) return; o.s = s; o.on = on; if (o !== this.hit) o.b.textContent = typeof s === 'string' ? s : on ? 'change back' : 'form'; slotPix(o.P, typeof s === 'string' ? gunPix(s) : shapePix(s, world), on).into(o.cv); o.e.classList.toggle('on', on); }
  // the bottles at the belt, how many are left, and the key. Shown also when nothing is near: some are for the way
  _bottles(D, pad) {
    const k = pad ? 'pad' : 'keys'; if (k !== this.dk) { this.dk = k; this.drinks.forEach((o, i) => { clear(o.k); key(o.k, (pad ? ['Up', 'R3'] : ['X', 'Z'])[i]); }); }
    for (let i = 0; i < 2; i++) { const o = this.drinks[i], b = D?.show ? D.belt[i] : null; o.e.hidden = !b || (i === 0 && D.swim); if (!b) { o.s = null; continue; } const q = `${b.potion.key}|${b.n}`; if (o.s === q) continue; o.s = q; o.b.textContent = EFFECTS[b.potion.id].name; const P = slotPix(o.P, bottlePix(b.potion.id), false, b.n < 1); write(P, 'plain', b.n, 17, 14); P.into(o.cv); }
  }
  _slot(o, i, s, left, whole, dt) {
    const wait = left > 0 && whole > 0, q = wait ? Math.ceil(clamp(left / whole, 0, 1) * 22) : 0, n = wait && whole > 2.5 ? Math.ceil(left) : 0; if (o.q > 0 && !q) o.t = 0.22; const f = o.t > 0; if (f) o.t -= dt; if (o.s === s && o.q === q && o.n === n && o.f === f) return; o.s = s; o.q = q; o.n = n; o.f = f;
    const P = o.P.clear(), Q = i === 3 ? DASH : i === 2 ? RING : s ? pic(s) : null, c = f ? PALE : wait || !Q ? [92, 100, 114] : [186, 194, 200]; rect(P, 0, 0, 24, 24, VOID, 0.72); for (let k = 0; k < 24; k++) for (const [x, y] of [[k, 0], [k, 23], [0, k], [23, k]]) P.set(x, y, c, Q ? 1 : 0.5); if (Q) put(P, Q, 1, 1, q, 0.28); if (f) rect(P, 1, 1, 22, 22, PALE, 0.3); if (n) write(P, 'plain', n, 12, 7, true); P.into(o.cv);
  }
  update(dt, t, s, calm, D = null) {
    const ui = this.hud.ui, u = ui.u, glass = ui.touchscreen, belt = !!D?.show && !!(D.belt[0] || D.belt[1]); fade(this.own, !!s || belt); if (this.wonT > 0) this.wonT -= dt; fade(this.won, this.wonT > 0 && !!this.won.firstChild); this._edge(s, calm); this._nums(s?.nums, u, calm); const w = s?.who, B = s?.boss || null; this.boss.update(dt, B, 0, 0, ui, B && s?.learn?.beast === B ? s.learn : null); const N = this.hud.note, k1 = this.hud.wide || 1, roof = N._on ? (this.hud._ny || Math.round(ui.H * 0.12)) + Math.round(12 * k1) * (ui.tall ? 2 : 1) + 4 : B ? Math.round(32 + 24 * k1) : 8;      /* under the bar at the top, and under a line of advice */ this.foe.update(dt, w?.on && w.b !== B ? w.b : null, w ? w.x / u : 0, w ? w.y / u : 0, ui, s?.learn && s.learn.beast === w?.b ? s.learn : null, roof); this._bottles(D, ui.input?.last === 'pad'); if (this.bare !== !s) { this.bare = !s; this.hp.hidden = !s; this.shows = null; this.own._h = 0; } if (!s || !s.armed) { if (this.shows !== belt) { this.shows = belt; this.row.hidden = !belt; this.has = null; for (const o of [...this.acts, ...this.guns, ...this.forms]) o.e.hidden = true; this.row.classList.toggle('bare', !!glass); } if (!s) return; } this.told = Math.max(0, this.told - dt); const X = s.worn, form = X?.form?.name || (this.told > 0 ? this.said : ''); if (form !== this.form) { this.form = form; this.name.textContent = cap(form); this.name.hidden = !form; this.own._h = 0; this.cd = 0; } if (X) { if (X.cd > (this.cdWas || 0)) this.cd = X.cd; this.cdWas = X.cd; }
    const k = clamp(s.hp / s.max, 0, 1), a = Math.ceil(k * 100), low = k < 0.3; if (this.gh === undefined || k > this.gh) this.gh = k; else if (k < this.gh) this.gh = Math.max(k, this.gh - dt * 0.6); const c = Math.ceil(this.gh * 100), beat = low && !calm && Math.floor(t * 3) % 2 === 1; if (a !== this.a || c !== this.c || beat !== this.beat) { this.a = a; this.c = c; this.beat = beat; const P = this.HP.clear(), f = low ? (beat ? lit(RED) : RED) : k < 0.6 ? LOW : GOOD; rect(P, 0, 1, 104, 9, VOID, 0.82); rect(P, 2, 3, 100, 5, DARK); rect(P, 2, 3, c, 5, PALE); rect(P, 2, 3, a, 5, f); rect(P, 2, 3, a, 1, lit(f)); write(P, 'plain', Math.max(s.hp > 0 ? 1 : 0, Math.round(s.hp)), 107, 1); P.into(this.hp); this.hp.setAttribute('aria-label', `health ${a}`); }
    const show = s.armed; if (!show) return; if (show !== this.shows || this.has === null || s.any !== this.has || glass !== this.glass) { this.shows = show; this.has = s.any; for (const o of [...this.guns, ...this.forms]) o.s = null; this.glass = glass; this.row.hidden = !show; this.own._h = 0; for (const o of this.acts) o.e.hidden = glass; this.row.classList.toggle('bare', !!(glass || s.pad)); } if (!show) return; const many = s.racks.length > 1; for (let i = 0; i < 3; i++) { this._keep(this.guns[i], (many && s.racks[i]) || null, !X && s.racks[i] === s.id, s.world); this._keep(this.forms[i], s.laid[i], !!X && X.form === s.laid[i], s.world); } if (glass) return; this._keys(s.pad); this._keep(this.hit, X ? X.form : s.id, false, s.world); const sp = X ? 'special' : 'push'; if (this.sp !== sp) { this.sp = sp; this.slots[2].b.textContent = sp; } this._slot(this.dash, 3, null, s.dash, s.dashes, dt); for (let i = 0; i < 2; i++) this.slots[i].e.hidden = !s.shot[i]; for (let i = 0; i < 3; i++) this._slot(this.slots[i], i, i < 2 ? s.shot[i] : X || null, i === 2 && X ? X.cd : s.cool[i], i === 2 && X ? this.cd : s.wait[i], dt);
  }
  _edge(s, calm) {
    const h = !s || calm ? 0 : s.hurt || 0; if (h > this.hurt) { const q = sideOf(s.from); if (q !== this.side) { const { W, H } = this.hud.ui; this.side = q; this.EP = this.EP || new Pix(W, H); edge(this.EP, q).into(this.edge); } } this.hurt = h; const o = Math.ceil(h * 8); if (o === this.o) return; this.o = o; fade(this.edge, o > 0); this.edge.style.opacity = o / 8;
  }
  // numbers rise from where one hit, weak ones jump. A tick is tiny, in the colour of what does it
  _nums(L, u, calm) {
    const n = L?.length || 0; if (!n && !this.any) return; const c = this.g2; c.clearRect(0, 0, this.flat.width, this.flat.height); this.any = n > 0; fade(this.flat, n > 0);
    for (let i = Math.max(0, n - MOST); i < n; i++) {
      const o = L[i]; if (!(o.sx > -1e4)) continue; const D = digits(styleOf(o)), r = calm ? 0.5 : 1 - (1 - Math.min(1, o.t / 0.45)) ** 3, hop = calm || o.k !== 2 ? 0 : Math.sin(Math.min(1, o.t / 0.16) * Math.PI) * 5, step = D.w - 1; let v = o.n, m = 1; while (v >= 10) { v = Math.floor(v / 10); m++; } let x = Math.round(o.sx / u + o.x * (o.k === 2 ? 12 : 16) + m * step / 2); const y = Math.round(o.sy / u - D.h / 2 - (o.k === 0 ? 8 : 16) * r - hop - ((o.x * 37 % 1 + 1) % 1) * 8);
      c.globalAlpha = o.t > 0.65 ? Math.max(0, Math.ceil((0.9 - o.t) / 0.25 * 4) / 4) : 1; v = o.n; for (let j = 0; j < m; j++) { const d = v % 10; v = (v - d) / 10; x -= step; c.drawImage(D.cv, d * D.w, 0, D.w, D.h, x, y, D.w, D.h); } } c.globalAlpha = 1;
  }
}
