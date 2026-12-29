// The workshop: tools, vehicles and parts of the ship, made of what one has found. On the left what can be made, in the middle the thing
// itself in light, with places in it, on the right what it is for, what its numbers would be, and what one has to make it of.
//   ui.open('bench', { craft, items, plan (to open at), model: toolGeometry, onMake(plan, picks), onPlan(plan), onClose })      craft: craft/bench.js. onMake makes it and
//     may hand back what craft.make() does; without it the page makes it itself. picks: { slotId: item }
// The words and the numbers are in craft/uses.js. Says `bench-put` { kind, slot }, `bench-make` { plan }, `ui-no` {} on the bus.
import { el, clear, button, holdButton, key as cap1 } from './dom.js';
import { heading, footing } from './frame.js';
import { Grid } from './grid.js';
import { Pix, bayer, ramp, canvas, css, FINE } from './pix.js';
import { drawProp, drawLines, drawPips, propMark } from './signs.js';
import { ABOUT, UPGRADE, ROWS, GROUPS, groupOf, wanted, ladder } from '../craft/uses.js';
import { nameOfItem, cap } from './text.js';
import { PLANS, partName } from '../craft/plans.js';
import { PROPS, propsOf, word } from '../craft/matter.js';
import { fits } from '../craft/bench.js';
import { recipeFor, upOf } from '../craft/refine.js';
import { toolGeometry } from '../craft/tool-model.js';
import { formOf, LEAN, yawOf } from './forms.js';
import { painter } from './art.js';
export { formOf };
import { shift, toLab } from '../core/color.js';
import { hash2, hashStr } from '../core/hash.js';
import { clamp, smooth } from '../core/math.js';

const TAU = Math.PI * 2, PALE = [240, 242, 232], VOID = [7, 8, 12], COLD = [104, 118, 138], MINT = [171, 227, 217], RED = [224, 112, 92], BEAM = [0.32, 0.55, 0.66];
const px = [0, 0, 0], mixed = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const lift = (c) => { const l = toLab(c)[0]; return shift(c, { l: l < 0.58 ? 0.58 - l : 0, c: 1.45 }); }, inks = new Map();
const inkOf = (it) => { const c = it?.tint || [0.4, 0.42, 0.45], k = c.join(); if (!inks.has(k)) inks.set(k, ramp(lift(c), { hi: 0.7 })); return inks.get(k); };

// a place that takes anything shows what the thing in it is most of, or one property after another
const anyOf = (it, t) => { const K = ['hard', 'light', 'springy', 'live', 'clear']; if (!it) return K[Math.floor(t * 1.2) % 5]; const p = propsOf(it); return K.reduce((a, k) => (p[k] > p[a] ? k : a)); };
// ---- the light table: triangles into a small picture, and that picture as light, as matter, or something between
export class Table {
  constructor(n) { this.n = n; const q = n * n; this.z = new Float32Array(q); this.s = new Int8Array(q); this.nz = new Float32Array(q); this.l = new Float32Array(q); this.c = new Float32Array(q * 3); this.g = new Float32Array(q); this.t = new Float32Array(18); this.mid = [0, 1, 2, 3].map(() => [0, 0, 0]); }
  cast(f, yaw, lean, room = 0.94, tip = 0.16) {
    const { n, z, s, nz, l, c, g, t: T } = this, cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(tip), st = Math.sin(tip), H = f.h * ct + f.r * st, k = n / 2 * room / Math.max(f.r * cl + H * Math.abs(sl), H * cl + f.r * Math.abs(sl)); z.fill(-1e9); s.fill(-2);
    for (let i = 0; i < f.n; i++) {
      for (let v = 0; v < 3; v++) { const o = i * 9 + v * 3, x = f.pos[o] * cy + f.pos[o + 2] * sy, w = -f.pos[o] * sy + f.pos[o + 2] * cy, y = f.pos[o + 1] * ct - w * st, d = f.pos[o + 1] * st + w * ct, p = f.nor[o] * cy + f.nor[o + 2] * sy, q = -f.nor[o] * sy + f.nor[o + 2] * cy, r = f.nor[o + 1] * ct - q * st; T[v * 6] = n / 2 + (x * cl + y * sl) * k; T[v * 6 + 1] = n / 2 - (y * cl - x * sl) * k; T[v * 6 + 2] = d * k; T[v * 6 + 3] = p * cl + r * sl; T[v * 6 + 4] = r * cl - p * sl; T[v * 6 + 5] = f.nor[o + 1] * st + q * ct; }
      const ax = T[0], ay = T[1], bx = T[6], by = T[7], ex = T[12], ey = T[13], area = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax); if (area >= -1e-6) continue; const o = i * 9, x0 = Math.max(0, Math.floor(Math.min(ax, bx, ex))), x1 = Math.min(n - 1, Math.ceil(Math.max(ax, bx, ex))), y0 = Math.max(0, Math.floor(Math.min(ay, by, ey))), y1 = Math.min(n - 1, Math.ceil(Math.max(ay, by, ey)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const X = x + 0.5, Y = y + 0.5, a = ((bx - X) * (ey - Y) - (by - Y) * (ex - X)) / area, b = ((ex - X) * (ay - Y) - (ey - Y) * (ax - X)) / area, e = 1 - a - b; if (a < -0.001 || b < -0.001 || e < -0.001) continue; const d = a * T[2] + b * T[8] + e * T[14], q = y * n + x; if (d <= z[q]) continue; z[q] = d; s[q] = f.slot[i];
        const N0 = a * T[3] + b * T[9] + e * T[15], N1 = a * T[4] + b * T[10] + e * T[16], N2 = a * T[5] + b * T[11] + e * T[17], L = Math.hypot(N0, N1, N2) || 1; nz[q] = Math.abs(N2 / L); l[q] = Math.max(0, (-0.5 * N0 + 0.68 * N1 + 0.54 * N2) / L); g[q] = a * f.glow[i * 3] + b * f.glow[i * 3 + 1] + e * f.glow[i * 3 + 2]; for (let m = 0; m < 3; m++) c[q * 3 + m] = a * f.col[o + m] + b * f.col[o + 3 + m] + e * f.col[o + 6 + m];
      }
    }
    const M = this.mid; for (const m of M) m.fill(0); for (let i = 0; i < n * n; i++) if (s[i] >= 0) { const m = M[s[i]]; m[0] += i % n; m[1] += (i / n) | 0; m[2]++; } for (let j = 0; j < 4; j++) { const m = M[j]; if (!m[2]) continue; const Y = Math.round(m[1] / m[2]); m[1] = Y; let a = n, b = -1; for (let y = Math.max(0, Y - 4); y <= Math.min(n - 1, Y + 4); y++) for (let x = 0; x < n; x++) if (s[y * n + x] === j) { a = Math.min(a, x); b = Math.max(b, x); } m[0] = b < 0 ? m[0] / m[2] : j % 2 ? b - 3 : a + 3; }          // where the thread from its place takes hold: on the near side of it
  }
  // R: for every place its colours, or null while it is empty; lit: which places are called for; solid: 0 light .. 1 matter; whole: all of it is there
  draw(P, ox, oy, { R, lit = [], solid = 0, whole = false, t = 0, a = 1, calm = false, plain = false }) {
    const { n, z, s, nz, l, c, g } = this, own = whole ? inkOf({ tint: BEAM }) : null, sweep = calm ? -99 : ((t * 0.32) % 1.5) * n, half = n / 2, shut = (1 - solid) * half;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const q = s[i]; if (q < -1) continue; const X = ox + x, Y = oy + y, h = bayer(X & 63, Y & 63), far = Math.abs(y + 0.5 - half);
      if (solid > 0 && far >= shut) { const k = Math.floor((0.2 + l[i] * 0.95 + Math.pow(1 - nz[i], 3) * 0.25) * 7 + h) / 7 + g[i] * 1.1, hot = solid < 1 && far - shut < 2; for (let m = 0; m < 3; m++) px[m] = hot ? 255 : Math.min(255, 255 * Math.pow(c[i * 3 + m] * k * 1.35 + 0.004, 0.4545)); P.set(X, Y, px, a); continue; }
      const up = y ? s[i - n] : -2, dn = y < n - 1 ? s[i + n] : -2, lf = x ? s[i - 1] : -2, rt = x < n - 1 ? s[i + 1] : -2, rim = up < -1 || dn < -1 || lf < -1 || rt < -1, fold = !rim && (up !== q || lf !== q || z[i] - z[i - 1] > 3 || z[i] - z[i - n] > 3), r = q < 0 ? own : R[q], on = lit[q] ? 0.5 + 0.5 * Math.sin(t * 5) : 0, band = Math.abs(y - sweep) < 1.2;
      if (!r) { if (rim || fold) { if (on || plain || ((x + y) & 1)) P.set(X, Y, on ? mixed(COLD, PALE, on) : COLD, (rim ? 0.95 : 0.6) * a); } else P.set(X, Y, band ? COLD : VOID, 0.5 * a); continue; }
      const v = rim ? 1 : fold ? 0.85 : 0.2 + (1 - nz[i]) * 0.55 + l[i] * 0.22 + g[i] * 0.4 + (band ? 0.35 : 0) + on * 0.2 - (y & 1 ? 0.1 : 0); P.set(X, Y, r[clamp(Math.floor(v * 4.2 + h * 0.9 - 0.2), 0, 4)], (rim || fold ? 1 : 0.86) * a);
    }
  }
}
// where the shape hangs: a ring of light on the plate under it, turning
function plate(P, cx, y, r, c, k, t) {
  for (let j = Math.floor(-r * 0.2); j <= r * 0.2; j++) for (let i = Math.floor(-r); i <= r; i++) { const d = Math.hypot(i / r, j / (r * 0.2)); if (d < 1 && (1 - d) * 0.5 * k > bayer((cx + i) & 63, (y + j) & 63)) P.set(cx + i, y + j, c, 0.5); }
  for (let i = 0; i < 90; i++) { const a = i / 90 * TAU + t * 0.2; if (i % 3 === 0) P.set(cx + Math.cos(a) * r, y + Math.sin(a) * r * 0.2, c, i % 15 ? 0.45 : 1); }
}
export class Bench {
  constructor(ui, d, keep) {
    this.ui = ui; this.d = d; this.model = d.model || toolGeometry; const C = this.craft = d.craft, items = this.items = (d.items || []).filter((x) => x.kind !== 'water' && x.kind !== 'brew'), r = this.root = el('section', ''); r.setAttribute('aria-label', 'Workshop'); const top = heading(ui, r, 'Workshop'); this.k = 0; this.no = 0; this.turn = 0.5; this.over = null;
    const A = this.shapes = C.shapes(items), sign = C.sign?.(items); this.fresh = new Set(A.filter((s) => s.fresh).map((s) => s.plan)); this.all = {}; for (const s of A) this.all[s.plan] = this._picks(s, keep?.all?.[s.plan]);
    const first = [keep?.plan, d.plan, C.basic ? 'cutter' : null, sign?.plan, A[0]?.plan].find((p) => A.some((s) => s.plan === p)), group = groupOf(first), order = Object.keys(PLANS); this.L = A.filter((s) => groupOf(s.plan) === group).sort((a, b) => order.indexOf(a.plan) - order.indexOf(b.plan));
    const G = GROUPS.filter(([id]) => A.some((s) => groupOf(s.plan) === id)); if (G.length > 1) for (const [id, name] of G) { const b = button(top, `tab ${id === group ? 'here' : ''}`, name, () => { if (id === group || this.done) return; ui.pick(); const p = A.filter((s) => groupOf(s.plan) === id).sort((a, b) => order.indexOf(a.plan) - order.indexOf(b.plan))[0].plan; this.plan = p; d.onPlan?.(p); ui.reopen(); }); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === group)); }
    if (d.tabs?.some(([id]) => id === 'refine')) { if (G.length < 2) button(top, 'tab here', G[0][1], null).tabIndex = -1; const b = button(top, 'tab', 'Refine', () => { if (this.done) return; ui.pick(); d.onTab('refine'); }); b.tabIndex = -1; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); G.push(['refine']); }
    this.page = (n) => { const i = G.findIndex(([id]) => id === group), b = top.querySelectorAll('.tab')[(i + n + G.length) % G.length]; b?.click(); }; if (G.length > 1 && !ui.touchscreen) cap1(top, 'Tab');
    const tall = ui.tall, body = this.body = el('div', 'body making', r), W = Math.min(ui.W, 700) - (tall ? 24 : 48), H = ui.H - 82, some = true, F = tall ? Math.min(38, Math.floor(W / this.L.length)) : Math.min(34, Math.floor(H / this.L.length)), wide = tall ? F : 100, cols = tall ? Math.floor(W / 30) : ui.W < 620 ? 5 : 6, side = tall ? 0 : cols * 30;
    const mw = this.mw = tall ? W : W - side - wide - 24, S = this.S = Math.max(81, Math.min(tall ? 101 : 171, mw - 104, tall ? H - 344 : H - 60)) | 1, mh = this.mh = S + 14;
    this.formsBox = el('div', 'forms', body); this.small = new Table(F - 6);
    this.fb = this.L.map((s) => { const b = button(this.formsBox, 'form', null, () => { ui.pick(); this.select(s.plan); }); b._cv = canvas(F - 2); b._P = new Pix(F - 2); b.append(b._cv); b._plan = s.plan; b.style.height = `${(F - 2) / 10}rem`; b.style.width = `${(wide - 2) / 10}rem`; if (!tall) { const w = el('span', 'fname', b); el('span', '', w, cap(PLANS[s.plan].name)); el('i', s.ready && s.better ? 'can' : '', w, s.ready && s.owned && s.better ? 'can be improved' : s.ready && s.better ? 'can be built' : s.owned ? (s.plan === 'cutter' && C.basic ? 'basic version' : 'built') : 'missing parts'); } b.setAttribute('aria-label', PLANS[s.plan].name); b.addEventListener('focus', () => { if (ui.root.classList.contains('bykeys')) this.select(s.plan); }); return b; });
    const mid = el('div', 'field', body); mid.style.width = `${mw / 10}rem`; mid.style[tall ? 'top' : 'left'] = `${(wide + (tall ? 4 : 8)) / 10}rem`; this.cv = canvas(mw, mh); mid.append(this.cv); this.P = new Pix(mw, mh); this.table = new Table(S); this.places = el('div', 'places', mid); this.label = el('div', 'label', mid); this.acts = el('div', 'acts', mid); this._go();
    const right = this.right = el('div', 'right', body); right.style.width = `${(cols * 30) / 10}rem`; if (tall) { right.style.top = `${(F + 4 + mh + (ui.touchscreen ? 88 : 84)) / 10}rem`; right.style.left = `${(W - cols * 30) / 20}rem`; } this.use = el('p', 'use', right); this.table2 = el('div', 'rows', right);
    const rows = tall ? 2 : clamp(Math.ceil(items.length / cols), 1, Math.max(1, Math.min(4, Math.floor((H - 168) / 30)))), f = first ? this.fill(first) : [], S0 = first ? PLANS[first].slots : []; if (!items.length) el('p', 'empty', right, 'Nothing collected yet');
    this.grid = new Grid(ui, right, { cols, rows, cell: 30, quick: true, ones: true, items, sel: keep ? keep.sel : Math.max(0, items.findIndex((x) => S0.some((s, i) => !f[i].full && fits(s, x)))), draw: (it) => ui.icon(it), label: nameOfItem, count: (it) => it.count, onSelect: (it) => { this.it = it; this._about(); }, onChoose: (it) => this.put(it), onHover: (it) => { this.over = it; this._about(); } }); this.grid.root.hidden = false; const fill = this.grid.fill.bind(this.grid); this.grid.fill = () => { fill(); this._mark(); };
    this.of = el('div', 'of', right); this.ofName = el('div', 'label', this.of); this.ofHas = el('div', 'has', this.of); footing(ui, r, items.length ? [['E', 'put in']] : []); this.it = items[this.grid.sel] || null; if (first) this.select(first, true); if (this.can && !keep) { this.go.setAttribute('data-first', ''); for (const c of this.grid.cells) c.removeAttribute('data-first'); }
  }
  dark = (x, y) => 0.92 - 0.2 * Math.max(0, 1 - Math.hypot((x - 0.4) * 1.9, (y - 0.42) * 1.5) * 1.7) + 0.05 * Math.abs(y - 0.5);
  get picks() { return this.all[this.plan] || {}; } get slots() { return PLANS[this.plan]?.slots || []; }
  keep() { return { plan: this.plan, all: this.all, sel: this.grid.sel }; }
  move(d) { return this.done ? true : this.grid.move(d); }
  _picks(s, was) { const o = {}; s.slots.forEach((q, i) => { const w = was?.[q.slot]; o[q.slot] = w && this.items.includes(w) && fits(PLANS[s.plan].slots[i], w) ? w : q.have > 0 ? q.best : null; }); return o; }
  // how much of what each place asks for is there: one heap may have to serve two places
  fill(plan = this.plan) { const used = new Map(); return PLANS[plan].slots.map((s) => { const x = this.all[plan]?.[s.id]; if (!x) return { have: 0, full: false }; const have = clamp((x.count || 1) - (used.get(x) || 0), 0, s.n); used.set(x, (used.get(x) || 0) + have); return { have, full: have >= s.n }; }); }
  _go() {
    const glass = this.ui.touchscreen; this.go = holdButton(this.acts, 'act main', null, 1.5, () => this.make(), this.ui.bus); this.bar = this.go.querySelector('.bar'); if (!glass) { el('span', '', this.go, 'hold'); cap1(this.go, 'Space'); } this.goW = el('span', '', this.go); this.go.append(this.bar); this.lack = el('div', 'lack', this.acts); this.lack.setAttribute('role', 'status');
    this.end = button(this.acts, 'act main', null, () => this.next()); if (!glass) cap1(this.end, 'E'); el('span', '', this.end, 'done'); this.end.hidden = true;
  }
  key(c, e) { if (c !== 'Space' || this.done || !this.can) return false; if (!e.repeat) { this.go.press(); this.ui.nav.held = this.go; } return true; }
  main() { if (this.done) this.next(); else if (this.can) this.go.focus({ preventScroll: true }); else this._refuse(); }
  _refuse(why = '') { this.no = 0.9; this.ui.bus.emit('ui-no', {}); if (why) { this.said = 3; this.label.textContent = why; this.label.classList.add('why'); } }
  // what is still missing, in words, where the button will be: a heap that is too small, or nothing at all
  _lacks() { const L = clear(this.lack), S = this.slots; if (this.can || this.done) return; if (this.idle) { el('p', '', L, this.idle); return; } const told = new Set(); S.forEach((s, i) => { const f = this.f[i], it = this.picks[s.id]; if (f.full) return;
    /* one heap for two places: what both take of it, or it would look as if what one carries did not count */ const heap = it || this.items.find((x) => fits(s, x) && S.some((q) => this.picks[q.id] === x)), of = heap ? S.filter((q) => q === s || this.picks[q.id] === heap) : []; if (of.length > 1 && !this.items.some((x) => x !== heap && this._enough(i, x))) { if (told.has(heap)) return; told.add(heap); const n = of.reduce((a, q) => a + q.n, 0); el('p', '', L, `${cap(nameOfItem(heap))}: ${heap.count || 1} of ${n} for ${of.map((q) => partName(q.id)).join(' and ')}. Find ${n - (heap.count || 1)} more`); return; } const other = this.items.some((x) => x !== it && fits(s, x)); el('p', '', L, it && f.have ? `${cap(nameOfItem(it))}: ${f.have} of ${s.n}. ${this.items.some((x) => x !== it && this._enough(i, x)) ? 'Or use another material' : `Find ${s.n - f.have} more${other ? ' of the same kind' : ''}`}` : `${cap(partName(s.id))}: find ${s.n}, ${wanted(s).text}`); if (!f.have && this.d.tabs?.some(([id]) => id === 'refine')) { const q = recipeFor(this.items, (x) => fits(s, x)); if (q) el('p', 'soft', L, `Or refine ${nameOfItem(q.base)} with ${nameOfItem(q.add)}`); } }); }
  // would this heap fill that place, beside what the other places take?
  _enough(i, it) { const S = this.slots, was = this.picks[S[i].id]; if (!fits(S[i], it)) return false; this.picks[S[i].id] = it; const f = this.fill(); this.picks[S[i].id] = was; return f[i].full && S.every((s, j) => j === i || f[j].full || !this.f?.[j]?.full); }
  select(plan, first = false) {
    if (!first && plan === this.plan) return; this.plan = plan; if (!first) this.d.onPlan?.(plan); this.look = 0; this.born = first ? 1 : 0; this.flash = null; for (const b of this.fb) { b.classList.toggle('here', b._plan === plan); b.setAttribute('aria-pressed', String(b._plan === plan)); } clear(this.places); const S = this.slots, rows = Math.ceil(S.length / 2);
    this.pb = S.map((s, i) => { const b = button(this.places, 'place', null, () => { this.ui.pick(); this.swap(i); }); b._cv = canvas(46, 70); b._P = new Pix(46, 70); b.append(b._cv); b._ic = el('div', 'in', b); b._x = clamp(Math.round(this.mw / 2 + (i % 2 ? 1 : -1) * (this.S / 2 + 29)) - 23, 0, this.mw - 46); b._y = rows > 1 && this.mh < 180 ? (i >> 1) * 90 : Math.round(this.mh * ((i >> 1) + 0.5) / rows - 35); b.style.left = `${b._x / 10}rem`; b.style.top = `${b._y / 10}rem`; { const w = wanted(s), q = el('span', 'slotwant', b); el('span', '', q, partName(s.id)); if (w.need) el('i', '', q, w.need); el('i', '', q, w.from.replace('any metal or', 'metal or')); } return b; }); this.label.textContent = cap(PLANS[plan].name); this.use.textContent = (ABOUT[plan] || '') + (plan === 'cutter' && this.craft.basic ? ` ${UPGRADE}` : ''); this.change();
  }
  // into a place it fits: one that still lacks something comes first
  put(it) { if (!it || this.done || !this.plan) return; const S = this.slots, f = this.fill(), free = S.map((s, i) => i).filter((i) => fits(S[i], it) && this.picks[S[i].id] !== it), i = free.find((j) => !f[j].full) ?? free[0]; if (i === undefined) { this._refuse(); return; } if (f[i].full && !this._enough(i, it)) { this._refuse(`Only ${it.count || 1}, ${S[i].n} needed`); return; } this._put(it, i); }
  swap(i) { if (this.done) return; const s = this.slots[i], F = this.items.filter((x) => fits(s, x)), E = F.filter((x) => this._enough(i, x)), L = E.length ? E : F, it = L[(L.indexOf(this.picks[s.id]) + 1) % L.length]; if (!it || it === this.picks[s.id]) { this._refuse(); return; } this._put(it, i); }
  _put(it, i) { this.picks[this.slots[i].id] = it; this.flash = [i, 0]; this.ui.bus.emit('bench-put', { kind: it.kind, slot: this.slots[i].id }); this.change(); }
  change() {
    const { craft: C, plan } = this, f = this.f = this.fill(), S = this.slots; this.can = C.can(plan, this.picks); this.was = C.full(plan) || null; this.then = S.every((s) => this.picks[s.id]) ? C.preview(plan, this.picks) : null; { const a = this.was, b = this.then, K = a && b ? Object.keys(b) : []; this.idle = !this.can || !a ? '' : K.some((k) => b[k] > (a[k] ?? 0) + 1e-6 || (k === 'good' && b[k] !== a[k])) ? '' : K.some((k) => b[k] < (a[k] ?? 0) - 1e-6) ? 'Yours is better. Try other materials' : 'You already have this one. Try other materials'; if (this.idle) this.can = false; this.goW.textContent = `${this.ui.touchscreen ? 'hold to ' : ''}${a ? 'improve' : 'make'}`; } this.go.disabled = !this.can; this.go.classList.toggle('off', !this.can); this.form = formOf(this.model, plan, this.picks, (this.can && this.then) || C.gear[plan]?.stats); this.R = S.map((s) => (this.picks[s.id] ? inkOf(this.picks[s.id]) : null));
    S.forEach((s, i) => { const b = this.pb[i], it = this.picks[s.id]; clear(b._ic); b._ic.classList.toggle('ghost', !it); if (it) b._ic.append(this.ui.icon(it)); else { const k = Object.entries(C.known).find(([, q]) => q.props && fits(s, q)); if (k) b._ic.append(this.ui.icon({ kind: k[1].kind, seed: Number(k[0]) || 1, tint: k[1].tint, name: k[1].name, refined: k[1].refined, up: k[1].up, root: k[1].root })); } b.setAttribute('aria-label', `${partName(s.id)}: ${it ? nameOfItem(it) : 'empty'}, ${f[i].have} of ${s.n}. ${wanted(s).text}`); });          // an empty one: the shadow of something met before that would do
    this._lacks(); this._name(); this._mark(); this._about(); this._stats();
  }
  _name() { this.said = 0; this.label.textContent = cap(PLANS[this.plan].name); this.label.classList.remove('why'); }
  // its numbers: what one has now, what it would be, and the signs of what raises each
  _stats() {
    const T = clear(this.table2), was = this.done ? this.before : this.was, now = this.then; for (const q of ROWS[this.plan] || []) {
      const a = was ? was[q.key] : null, b = now ? now[q.key] : null, x = was ? q.say(a) : '', y = b === null ? '' : q.say(b), r = el('div', 'stat', T), l = el('span', 'what', r); el('span', '', l, q.label); for (const p of q.by) l.append(propMark(p)); const long = Math.max(x.length, y.length) > 12, v = el('span', `val ${long ? 'long' : ''}`, r);
      if (!y || x === y) el('b', '', v, x || '-'); else { if (!long && x) { el('i', '', v, x); el('i', 'to', v, '\u2192'); } el('b', a === null ? '' : b > a ? 'up' : 'dn', v, y); }
    }
  }
  _mark() { if (!this.pb) return; const inside = Object.values(this.picks); for (const c of this.grid.cells) { const it = this.grid.o.items[c._i]; c.classList.toggle('dim', !this.slots.some((s) => fits(s, it))); c.classList.toggle('few', this.slots.some((s) => fits(s, it)) && !this.slots.some((s, i) => this.picks[s.id] === it ? this.f?.[i]?.full : this._enough(i, it))); c.classList.toggle('used', inside.includes(it)); } }
  // the thing the hand is on, in the place it would take: what every number of that property gives there, its own marked, the next one an upgrade away
  _about() {
    if (!this.ofHas) return; const it = this.over || this.it, H = clear(this.ofHas); this.ofName.textContent = it ? cap(nameOfItem(it)) + (it.boxed ? `, ${it.boxed} in boxes` : '') : ''; if (!it) return; const p = propsOf(it), S = this.slots, F = S.filter((q) => fits(q, it)), picks = {}; for (const q of S) if (this.picks[q.id]) picks[q.id] = propsOf(this.picks[q.id]);
    const line = (k, words) => { const r = el('div', 'rung', H); r.append(propMark(k)); el('b', '', r, `${word(k)} ${p[k]}`); if (words) el('span', '', r, words); return r; };
    if (!F.length) { for (const q of S) { if (q.not?.includes(it.kind)) continue; const [k, v] = Object.entries(q.needs)[0]; line(k, `${partName(q.id)} needs ${v}`).classList.add('off'); } return; }
    const L = F.flatMap((s) => ladder(this.plan, s.id, { ...picks, [s.id]: p }).filter((q) => q.main || p[q.prop] > 0).map((q) => ({ ...q, id: s.id }))).sort((a, b) => b.main - a.main).slice(0, 2);
    for (const q of L) { line(q.prop, `${partName(q.id)}: ${q.label.toLowerCase()}`); const r = el('div', 'steps', H); q.steps.forEach((t, i) => { const v = i + q.least, c = el('span', v === p[q.prop] ? 'on' : v === p[q.prop] + 1 ? 'next' : '', r); el('i', '', c, `${v}`); el('span', '', c, t); }); } if (!L.length) line(Object.keys(F[0].needs)[0], `good for: ${partName(F[0].id)}`);
  }
  make() {
    const { plan, picks, d, craft: C } = this; if (this.done || !this.can || !C.can(plan, picks)) return; this.before = C.gear[plan] ? { ...C.full(plan) } : null; this.done = { t: 0 }; this.ui.bus.emit('bench-make', { plan }); const got = d.onMake ? d.onMake(plan, { ...picks }) : C.make(plan, picks, d.items); if (this.ui.win !== this) return;       // whoever made it has closed the page
    this.then = C.full(plan) || this.then; this.body.classList.add('finished'); this.go.hidden = true; this.end.hidden = false; this.end.focus({ preventScroll: true }); this._stats();
  }
  next() { if (!this.done) return; this.done = null; this.ui.pick(); this.all[this.plan] = {}; this.ui.reopen(); }
  refresh(d) { this.d = d; if (!this.done) this.ui.reopen(); }
  update(dt, t) {
    if (!this.plan) return; const calm = this.ui.calm; this.k = this.done ? 1 : (parseFloat(this.bar.style.width) || 0) / 100; if (!calm) this.turn += dt * (this.done ? 0.8 : 0.45 + this.k * 3); this.no = Math.max(0, this.no - dt); if (this.said > 0 && (this.said -= dt) <= 0) this._name(); if (this.look < 1.5 && this.look + dt >= 1.5 && !this.done) this.d.onPlan?.(this.plan); this.look += dt; this.born = Math.min(1, this.born + dt * 2.5); if (this.done) this.done.t += dt; if (this.flash && (this.flash[1] += dt * 2.2) > 1) this.flash = null; if (this.look > 0.9 && this.fresh.delete(this.plan)) this.craft.seen.add(this.plan);
    const f = Math.floor(t * 24); if (f === this.frame) return; this.frame = f; this._field(calm ? 0 : t); if (f % 2 === 0 || !this.drawn) { this.drawn = true; this._places(t); this._small(calm ? 0 : t); }
  }
  get near() { return this.over || (this.grid.root.contains(document.activeElement) ? this.it : null); }          // what the hand is on
  // in the drawn look: the thing itself, as it will be, on glass and light. What is missing of it is only an outline
  _drawn(A, t) {
    const { S, mw, mh, P } = this, cx = mw / 2, ox = cx - S / 2, can = this.can || !!this.done, it = this.done ? null : this.near, lit = this.slots.map((s) => !!it && fits(s, it) && this.picks[s.id] !== it), glow = this.R.find(Boolean)?.[3] || COLD, hot = this.done ? Math.exp(-this.done.t * 3) : 0, born = smooth(0, 1, this.born), k = this.done ? 0 : this.k;
    P.clear().vec((c) => {
      const mid = A.tool(c, this.form, ox, 0, S, { yaw: yawOf(this.plan, this.turn), lean: LEAN[this.plan] || 0, has: this.slots.map((_, i) => !!this.R[i]), lit, whole: can, solid: k, hot, t: this.ui.calm ? 0 : t, a: born });
      c.globalCompositeOperation = 'destination-over'; if (!this.done) this.slots.forEach((s, i) => this._thread(c, i, mid[i], t, lit[i], born));
      const y = mh - 10, r = S * 0.36, pc = can ? glow : COLD; c.save(); c.translate(cx, y); c.scale(1, 0.2); c.lineWidth = 1.4; c.strokeStyle = css(pc, can ? 0.75 : 0.4); c.setLineDash([r * 0.105, r * 0.052]); c.lineDashOffset = -t * 4; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.setLineDash([]); c.strokeStyle = css(pc, 0.18); c.beginPath(); c.arc(0, 0, r * 0.72, 0, TAU); c.stroke(); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, css(pc, can ? 0.34 : 0.14)); g.addColorStop(1, css(pc, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore();
      const R = S * (0.58 + hot * 0.3), q = (can ? 0.2 + 0.05 * Math.sin(t * 2) + k * 0.2 : 0.09) + hot * 0.6, col = hot > 0.1 ? mixed(glow, [255, 255, 255], hot) : can ? glow : COLD, h = c.createRadialGradient(cx, S / 2, 0, cx, S / 2, R); h.addColorStop(0, css(col, Math.min(1, q))); h.addColorStop(0.5, css(col, q * 0.35)); h.addColorStop(1, css(col, 0)); c.fillStyle = h; c.fillRect(0, 0, mw, mh); c.globalCompositeOperation = 'source-over';
      if (!this.done && !k) this.slots.forEach((s, i) => { const m = mid[i]; if (!m) return; c.globalAlpha = born; c.fillStyle = css(VOID, 0.75); c.beginPath(); c.arc(m[0], m[1], 2.5, 0, TAU); c.fill(); c.lineWidth = 0.7; c.strokeStyle = c.fillStyle = css(this.R[i] ? PALE : [150, 162, 178]); c.beginPath(); c.arc(m[0], m[1], 1.7, 0, TAU); c.stroke(); if (this.R[i]) { c.beginPath(); c.arc(m[0], m[1], 0.7, 0, TAU); c.fill(); } });
      if (k > 0) for (const s of [-1, 1]) { const Y = S / 2 + s * (1 - k) * S / 2, w = S * 0.44, l = c.createLinearGradient(cx - w, 0, cx + w, 0); l.addColorStop(0, css(PALE, 0)); l.addColorStop(0.5, css(PALE, 0.95)); l.addColorStop(1, css(PALE, 0)); c.strokeStyle = l; c.lineWidth = 0.8; c.beginPath(); c.moveTo(cx - w, Y); c.lineTo(cx + w, Y); c.stroke(); }
    }).into(this.cv);
  }
  _thread(c, i, m, t, lit, a) {
    if (!m) return; const b = this.pb[i], left = b._x < this.mw / 2, s = left ? 1 : -1, x0 = left ? b._x + 42.5 : b._x + 3.5, y0 = b._y + 20.5, on = !!this.R[i] || lit, col = this.R[i]?.[3] || (lit ? PALE : COLD), way = () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + s * 8, y0); c.lineTo(m[0], m[1]); c.stroke(); }; c.save(); c.globalAlpha = a; c.lineJoin = 'round';
    if (on) { c.setLineDash([3, 11]); c.lineDashOffset = this.ui.calm ? 0 : -t * 14; c.lineWidth = 1; c.strokeStyle = css(PALE, 0.95); way(); c.setLineDash([]); } else c.setLineDash([1.6, 2.4]); c.lineWidth = 0.7; c.strokeStyle = css(col, on ? 0.7 : 0.6); way(); c.restore();
  }
  // one place in the drawn look: a round glass, its ring whole once it has enough
  _glass(P, c, R, full, empty, ok, fl, t) {
    P.vec((g) => { const x = 23.5, y = 20.5, b = g.createRadialGradient(x, y - 4, 1, x, y, 18); b.addColorStop(0, R ? css(mixed(R[1], R[3], fl * 0.8), 0.6 + fl * 0.3) : css([26, 31, 40], 0.92)); b.addColorStop(1, css([10, 12, 17], 0.92)); g.fillStyle = b; g.beginPath(); g.arc(x, y, 17.6, 0, TAU); g.fill(); g.lineCap = 'butt'; g.lineWidth = full ? 1.1 : 0.9; g.strokeStyle = css(fl ? mixed(c, [255, 255, 255], fl) : c, full ? 1 : 0.85); if (!full) { const n = ok && empty ? 12 : 24, q = TAU * 18 / n; g.setLineDash([q * 0.55, q * 0.45]); g.lineDashOffset = empty && !this.ui.calm ? -t * (ok ? 9 : 4) : 0; } g.beginPath(); g.arc(x, y, 18, 0, TAU); g.stroke(); });
  }
  _field(t) {
    const A = painter(); if (A) return this._drawn(A, t); const P = this.P.clear(), { S, mw, mh, table: T } = this, cx = mw >> 1, ox = cx - (S >> 1), can = this.can || !!this.done, it = this.done ? null : this.near, lit = this.slots.map((s) => !!it && fits(s, it) && this.picks[s.id] !== it), glow = this.R.find(Boolean)?.[3] || COLD, hot = this.done ? Math.exp(-this.done.t * 3) : 0; plate(P, cx, mh - 10, S * 0.36, can ? glow : COLD, can ? 1 : 0.5, t);
    if (can) { const R = S * (0.5 + hot * 0.3), k = 0.3 + 0.08 * Math.sin(t * 2) + this.k * 0.2 + hot, c = hot > 0.1 ? mixed(glow, [255, 255, 255], hot) : glow; for (let y = 0; y < mh; y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(mw, cx + R); x++) { const d = Math.hypot(x - cx, y - S / 2) / R; if (d < 1 && (1 - d) * (1 - d) * k * 1.5 > bayer(x & 63, y & 63)) P.set(x, y, c, 0.5); } }
    T.cast(this.form, yawOf(this.plan, this.turn), LEAN[this.plan] || 0); if (!this.done) this.slots.forEach((s, i) => this._lead(P, i, ox, t, lit[i])); T.draw(P, ox, 0, { R: this.R, lit, solid: this.k, whole: can, t, a: smooth(0, 1, this.born), calm: this.ui.calm }); if (!this.done && !this.k) this.slots.forEach((s, i) => this._dot(P, i, ox));
    if (this.k > 0 && !this.done) for (const s of [-1, 1]) { const y = Math.round(S / 2 + s * (1 - this.k) * S / 2), w = Math.round(S * 0.42); for (let x = -w; x < w; x++) if (1.2 - Math.abs(x) / w > bayer((cx + x) & 63, y & 63)) P.set(cx + x, y, [250, 252, 246], 0.85); } P.into(this.cv);
  }
  // a thread of light from the place to the part it is
  _lead(P, i, ox, t, lit) {
    const b = this.pb[i], m = this.table.mid[i]; if (!m?.[2]) return; const left = b._x < this.mw / 2, s = left ? 1 : -1, x0 = left ? b._x + 42 : b._x + 3, y0 = b._y + 20, x1 = ox + m[0], c = this.R[i]?.[3] || (lit ? PALE : COLD), on = !!this.R[i] || lit, knee = x0 + s * 8, n = Math.max(1, Math.round(Math.abs(x1 - knee))); for (let q = 0; q < 8; q++) P.set(x0 + s * q, y0, c, 0.8);
    for (let q = 0; q <= n; q++) { const run = on && ((q - t * 14) % 12 + 12) % 12 < 3; if (on || q % 3 === 0) P.set(knee + (x1 - knee) * q / n, y0 + (m[1] - y0) * q / n, run ? PALE : c, run ? 0.9 : 0.55); }
  }
  _dot(P, i, ox) { const m = this.table.mid[i]; if (!m?.[2]) return; const x = Math.round(ox + m[0]), y = Math.round(m[1]), c = this.R[i] ? PALE : COLD; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const e = Math.max(Math.abs(p), Math.abs(q)); P.set(x + p, y + q, e === 1 ? c : VOID, e === 2 ? 0.7 : 1); } }
  _places(t) {
    if (this.done) return; const it = this.near, blink = Math.floor(t * 6) % 2 === 0; this.slots.forEach((s, i) => {
      const b = this.pb[i], P = b._P.clear(), x = this.picks[s.id], R = this.R[i], ok = !!it && fits(s, it), c = R ? R[3] : ok ? PALE : COLD, fl = this.flash?.[0] === i ? 1 - this.flash[1] : 0, full = this.f[i].full;
      if (FINE.on) this._glass(P, c, R, full, !x, ok, fl, t); else for (let y = -19; y <= 19; y++) for (let q = -19; q <= 19; q++) { const r = Math.hypot(q, y); if (r > 18.6) continue; if (r > 17.4) { const a = Math.atan2(y, q) / TAU + 0.5; if (full || (ok && !x ? Math.floor(a * 12 + t) : Math.floor(a * 24 + (x || this.ui.calm ? 0 : t * 0.8))) % 2 === 0) P.set(23 + q, 20 + y, fl ? mixed(c, [255, 255, 255], fl) : c, full ? 1 : 0.85); } else P.set(23 + q, 20 + y, R && (1 - r / 18) * 0.34 + fl * 0.6 > bayer(q + 32, y + 32) ? R[1] : [10, 12, 17], 0.92); }
      const w = s.n * 5 - 1, N = s.any ? [[anyOf(x || it, t), 0]] : Object.entries(s.needs), two = N.length > 1, own = x || it, p = own ? propsOf(own) : null; drawPips(P, 23 - (w >> 1), 42, s.n, this.f[i].have, c, { k: 4, miss: x && !full ? mixed(COLD, [255, 184, 119], 0.5 + 0.5 * Math.sin(t * 4)) : COLD });
      N.forEach(([k, v], j) => { const h = p ? p[k] : 0, bad = !x && !!it && h < v, sx = two ? 23 - N.length * 11 + j * 22 : 7, miss = (bad || this.no > 0) && blink ? RED : COLD; drawProp(P, k, sx, two ? 53 : 50, undefined, { k: two ? 1 : 2 }); drawLines(P, sx + (two ? 11 : 21), two ? 61 : 68, { need: v, have: h, c: x ? R[3] : ok ? PALE : [150, 156, 166], k: two ? 1 : 3, w: two ? 5 : 10, miss }); }); P.into(b._cv);
    });
  }
  _small(t) {
    if (this.done) return; for (const b of this.fb) { const p = b._plan, picks = this.all[p], f = this.fill(p), S = PLANS[p].slots, can = f.every((q) => q.full), P = b._P.clear(), n = this.small.n, h = P.w / 2, fresh = this.fresh.has(p), A = painter(); if (A) { P.vec((c) => { if (can) { const q = inkOf(picks[S[0].id])[2], g = c.createRadialGradient(h, h, 0, h, h, h); g.addColorStop(0, css(q, 0.42)); g.addColorStop(1, css(q, 0)); c.fillStyle = g; c.fillRect(0, 0, P.w, P.h); } if (fresh) { const q = (t * 0.7) % 1; c.lineWidth = 0.9; c.strokeStyle = css([255, 184, 119], 1 - q * 0.8); c.beginPath(); c.arc(h, h, 4 + q * (h - 5), 0, TAU); c.stroke(); } A.tool(c, formOf(this.model, p, picks, this.craft.gear[p]?.stats), (P.w - n) / 2, (P.h - n) / 2, n, { yaw: yawOf(p, t * 0.5 + 0.5), lean: LEAN[p] || 0, room: 0.98, has: S.map((s, i) => !!f[i].have), whole: can, a: p === this.plan || can || fresh ? 1 : 0.8 }); }).into(b._cv); continue; } if (can) { const c = inkOf(picks[S[0].id])[2]; for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) if ((1 - Math.hypot(x - h, y - h) / h) * 0.55 > bayer(x, y)) P.set(x, y, c, 0.6); } if (fresh) { const q = (t * 0.7) % 1; P.circle(h, h, 4 + q * (h - 5), [255, 184, 119], 1 - q * 0.7); }
      this.small.cast(formOf(this.model, p, picks, this.craft.gear[p]?.stats), yawOf(p, t * 0.5 + 0.5), LEAN[p] || 0, 0.98); this.small.draw(P, (P.w - n) >> 1, (P.h - n) >> 1, { R: S.map((s, i) => (f[i].have ? inkOf(picks[s.id]) : null)), whole: can, calm: true, plain: true, a: p === this.plan || can || fresh ? 1 : 0.75 }); P.into(b._cv); }
  }
}
