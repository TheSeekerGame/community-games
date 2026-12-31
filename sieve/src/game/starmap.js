// The map of the suns, their systems and their worlds, in play: opens and closes space/chart.js, reads the hands for it, and gathers what is written over the picture
// (ui/chart.js), what stands beside it (ui/panel.js, by game/facts.js) and the list one can open over it (ui/beside.js). The ground of a world is ui/map.js, opened from here and back.
//
//   map.open(depth, at)     depth: null what suits the place, 0 suns, 1 the system, 2 a globe; at: { body, sys, seen: direction, cross: meters across } to open over one place
//   map.keys(dt)            every frame while it is open          map.close()
//   map.known(world) -> { step 0..4, real, ground }     the one place that says what one knows: steps as in game/atlas.js; real: its true surface may be seen; ground: there is a map of its ground
//   map.leave(to)           the one way to set off from here: a sun's number, an artefact (below 0), or a body of this system
//   map.level(i)            to one of the four maps: 0 suns, 1 the system, 2 a globe, 3 its ground, of what is chosen or else of where one is
//   map.show(key, depth)    to any place the log knows            map.list(first, key)  the list beside the picture; first as in ui/beside.js
//   passes(filter, row, hint)   does a place stand bright under a filter
import { fromBody } from '../universe/system.js';
import { GEN, TYPES, FAMILIES } from '../universe/types.js';
import { toneOf } from '../essence/tones.js';
import { makeSystem } from '../universe/system.js';
import { sunAt } from '../space/lattice.js';
import { keyOf } from '../space/surfaces.js';
import { north } from '../ui/map.js';
import { WIDE } from '../ui/beside.js';
import { LEVELS } from '../ui/keys.js';
import { panelOf, FAMILY, lights } from '../ui/panel.js';
import { factsOf, spotsOf } from './facts.js';
import { parse, placeKey as keyLog } from './atlas.js';

const SYS = new Map(), systemOf = (p) => { let S = SYS.get(p); if (!S) { if (SYS.size > 12) SYS.clear(); SYS.set(p, S = makeSystem(p)); } return S; }, bodyOf = (q) => systemOf(q.sun).bodies.find((x) => x.world.n === q.n && (x.world.moonOf || 0) === q.moonOf);
const DOUBLE = 380, MOVED = 0.012, NEW = 24, NONE = [], QUIET = ['silent', 'one'];
// one's own keys here. The others (E, Space, X, M, Q, W A S D) are read as everywhere
const OWN = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], Comma: 'last', Period: 'next', Slash: 'find', KeyL: 'list', KeyH: 'home', KeyP: 'pin', KeyN: 'name', KeyC: 'me', KeyG: 'lamp', Tab: 'sift' }; for (let i = 1; i < 10; i++) OWN[`Digit${i}`] = i;
export const passes = (f, r, hint = null) => !f || f === 'all' || (f === 'new' ? !(r.step >= 3) : f === 'been' ? r.step >= 3 : f === 'pinned' ? !!r.pin || r.fav >= 0 || !!r.home : f.startsWith('family:') ? (hint || r.family) === f.slice(7) : f.startsWith('type:') ? r.type === f.slice(5) : true);

export class StarMap {
  constructor(g, face) {
    this.g = g; this.face = face; this.c = { pan: [0, 0], turn: [0, 0], zoom: 0, hold: 0, pointer: [0, 0], near: 26 }; this.kn = { step: 0, real: false, ground: false }; this.tags = []; this.pool = []; this.press = null; this.last = 0; this.sifts = NONE; this.kinds = ''; this.queue = []; this.over = null; this.going = null; this.facts = { k: '', t: 0, P: null };
    this.view = { pick: null, buttons: [], hover: null, tags: this.tags, crumbs: LEVELS, sifts: [], met: '', foot: [], note: '', depth: 0, onArt: (i) => this.leave(-1 - i), onTag: (t) => this.take(t.p, t.body), onDepth: (d) => this.level(d), onSift: (id) => this.sift(id) };
    // a finger: a short touch is a click
    let t = null; globalThis.addEventListener?.('pointerdown', (e) => { t = g.charting && !g.ui?.busy && e.pointerType === 'touch' && !e.target?.closest?.('button') ? (t ? [0, 0, -1e9] : [e.clientX, e.clientY, performance.now()]) : null; }, true); globalThis.addEventListener?.('pointerup', (e) => { if (!t || e.pointerType !== 'touch' || !g.charting) return; if (Math.hypot(e.clientX - t[0], e.clientY - t[1]) < 10 && performance.now() - t[2] < 320) { g.input.pointer[0] = e.clientX; g.input.pointer[1] = e.clientY; this.tap = true; } t = null; }, true);
  }
  known(w) {
    const g = this.g, k = this.kn; k.step = g.atlas.step(w); k.real = g.atlas.clear(w); if (!k.step && !w.moonOf && w.family && g.hintOf?.(w.sun) === w.family) k.step = 1; k.ground = k.step >= 2 && !QUIET.includes(w.kind); return k;
  }
  here() { const g = this.g; return g.sys?.p || (g.deep.nearD < 40 && g.deep.near) || g.deep.from; }
  open(depth = null, at = null) {
    const g = this.g, F = this.face; if (!g.chart) return; F.did('map'); const here = this.here(), b = g.body, A = g.atlas, again = g.charting; F.seen = new Set(Object.values(g.worlds).filter((m) => m.visits || m.seen).map((m) => m.sun)); for (const p in A.d.suns) F.seen.add(+p); if (g.sys) F.seen.add(here); g.charting = true; this.over = this.going = null; this.press = null; this.queue.length = 0; this.facts.k = ''; g.acts.zoom = false; g.input.unlock(); g.input.own = (e) => this._own(e); g.ui?.set({ touch: null, flight: null, ring: null, compass: null });
    g.chart.calm = !!(g.calm || g.ui?.calm); this._room(); const d = depth ?? (g.sys ? 1 : 0), H = g.hints, hint = Object.assign((p) => g.hintOf?.(p) || null, { all: () => H?.all() || [] }); H?.from(here);
    g.chart.open({ p: here, sys: at?.sys || here, visited: F.seen, ways: Object.entries(A.d.ways).map(([k, n]) => [...k.split('-').map(Number), n]), spots: (w) => spotsOf(g, w), reachOf: (p) => F.reachOf(p), dist: (p) => g.deep.distTo(p), here: !!g.sys, known: (w) => this.known(w), hint, now: () => g.sky.now(), depth: d, body: d > 1 ? keyOf((at?.body || b).world) : null, seen: at?.seen || null, again: depth === null, cross: at?.cross || 0 }); this._bright(); if (!again) g.bus.emit('ui-open', { name: 'chart' });
  }
  close() { const g = this.g; if (!g.charting) return; g.charting = false; this.over = this.going = null; g.input.own = null; g.chart.close(); g.ui?.set({ chart: null }); g.bus.emit('ui-close', { name: 'chart' }); }
  _room() { const g = this.g, ui = g.ui; if (!g.chart) return; if (!ui) return g.chart.wide(0.2); if (ui.tall) g.chart.wide(0, 0.32); else g.chart.wide(Math.min(0.42, WIDE(ui) / ui.W), 0); }
  // what E would go to
  what() { const o = this.g.chart.out; return o.p ? (o.body && o.sys === this.g.sys?.p ? o.body : o.p) : 0; }
  leave(to) {
    const g = this.g; if (!to) return; const b = typeof to === 'object' && g.sys?.bodies.find((x) => x.id === to.id); if (typeof to === 'object' && !b) return; if (to === g.sys?.p || (b && g.body?.id === b.id)) return;
    if (g.acts.ask) return g.acts.ask(b || to, 'map'); if (!b) return this.face.foldTo(to); this.close(); this.face.courseTo(b.world.n, 'world', g.sys.p, b.world.moonOf);
  }
  take(p, body = null) { const C = this.g.chart; if (p !== C.sel.p || body !== C.sel.body) { this.g.ui?.pick(); C.choose(p, body); } else C.go(1); }
  out(d) { const C = this.g.chart; this.g.ui?.pick(); if (C.depth > d) { if (d === 0 && C.depth === 2) C.go(-1); C.go(-1); if (d === 0) C._to(24); } }
  level(i) {
    const g = this.g, C = g.chart, S = C.sel, at = C.depth; if (this.going || i === at) return; if (i < at) return this.out(i); const p = S.p || this.here(), here = g.sys?.p === p && g.body, b = S.body || here || systemOf(p).bodies.find((x) => !x.parent); g.ui?.pick();
    if (i === 1 || !b) return void C.show(p, null, 1); if (i === 2) return void C.show(p, keyOf(b.world), 2); if (!this.known(b.world).ground) { C.out.faint = 0; return; }
    if (at < 2) this.open(2, { body: b, sys: p, seen: here && b.id === here.id ? this._me() : null }); this.ground(C.sel.body);
  }
  // where one stands or flies, seen from the middle of the world one is at
  _me() { const g = this.g, b = g.body, a = b && fromBody(b, g.mode === 'helm' ? g.flight.pos : g.walker.pos, g.sky.now()), l = a && Math.hypot(...a); return l ? a.map((v) => v / l) : null; }
  // the key of what is chosen, as the log writes it
  get key() { const C = this.g.chart, S = C.sel; return !S.p ? null : S.body && C.dive.p === S.p ? `w${keyLog(S.body.world)}` : `s${S.p}`; }
  show(key, depth = null) {
    const g = this.g, q = parse(key), C = g.chart; if (!q) return false; const d = depth ?? (q.n && q.sun === g.sys?.p ? Math.max(1, C.depth) : q.n ? C.depth : Math.min(1, C.depth)); C.show(q.sun, q.n ? `${q.n}.${q.moonOf}@${q.sun}` : null, d); return true;
  }

  // ---- hands
  _own(e) { if (!this.g.charting || this.g.ui?.busy || e.metaKey || e.ctrlKey || e.altKey) return false; const a = OWN[e.code]; if (a === undefined) return false; if (Array.isArray(a)) { const t = performance.now(); if (!e.repeat || t > this.jt) { this.jt = t + 260; this.queue.push(a); } } else if (!e.repeat) this.queue.push(a); return true; }
  act(a) {
    const g = this.g, C = g.chart, A = g.atlas, k = this.key; if (Array.isArray(a)) { if (C.next(a[0], a[1])) g.bus?.emit('ui-move', {}); else this._tell('Nothing further that way'); return; } if (typeof a === 'number') { const f = A.fav(a - 1); if (f) { g.ui?.pick(); this.show(f); } else if (k && this.told?.key === a && performance.now() < this.told.t) { A.fav(a - 1, k); this._o2 = null; g.ui?.pick(); this._tell(`This place is on ${a} now`); g.save?.(); } else { this._tell(k ? `Nothing on ${a} yet. Press ${a} again to put this place there` : `Nothing on ${a} yet`); this.told.key = a; } return; }
    if (a === 'home') { const h = A.home(); if (h) { g.ui?.pick(); this.show(h); } else this._tell('No home yet. The first world one lands on is home'); return; }
    if (a === 'me') { g.ui?.pick(); C.level(); const b = g.body, me = b && C.depth === 2 ? this._me() : null; if (me) { this.open(2, { body: b, sys: g.sys.p, seen: me }); return; } C.show(this.here(), b ? keyOf(b.world) : null, C.depth); return; }
    if (a === 'lamp') { C.lamp = C.lamp ? 0 : 1; this._tell(C.lamp ? 'Lamp on: the night side is lit' : 'Lamp off'); return; }
    if (a === 'last' || a === 'next') { const L = this.walk(), i = L.indexOf(k), j = i < 0 ? 0 : (i + (a === 'last' ? 1 : -1) + L.length) % L.length; if (L.length) { g.ui?.pick(); this.show(L[j]); } return; }
    if ((a === 'name' || a === 'pin') && !k) return this._tell('Choose a star or a planet first'); this.list(a, k);
  }
  _tell(text) { this.told = { text, t: performance.now() + 2600 }; }
  // the known places, the last visited first
  walk() { return this.g.atlas.rows().filter((r) => r.star ? r.step >= 3 && !this._landed?.has(r.sun) : r.step >= 3).sort((a, b) => (b.last || 0) - (a.last || 0) || (a.key < b.key ? -1 : 1)).map((r) => r.key); }
  keys(dt) {
    const g = this.g, C = g.chart, I = g.input, c = this.c, H = g.canvas.clientHeight || innerHeight, W = g.canvas.clientWidth || innerWidth; if (this.over) { const o = this.over; this.over = null; if (!o.back) return this.close(); } if (this.going) return this._go(dt, W, H);
    const d = I.down, pad = I.last === 'pad', deep = C.deep, dx = I.all[0] / H, dy = I.all[1] / H, f = I.fingers, turn = deep || d.has('run') || I.button === 2, X = I.ax, kx = (d.has('lft') ? 1 : 0) - (d.has('rgt') ? 1 : 0), ky = (d.has('fwd') ? 1 : 0) - (d.has('bwd') ? 1 : 0), mx = kx - X[0], my = ky - X[1], fp = f.pan[0] / H, fq = f.pan[1] / H;
    // the keys turn the view everywhere. A drag or the left stick moves along the wall among the suns, and near a world goes round it
    c.pan[0] = (turn ? 0 : dx) + (deep ? 0 : fp - X[0] * dt * 0.7); c.pan[1] = (turn ? 0 : dy) + (deep ? 0 : fq - X[1] * dt * 0.7); c.turn[0] = (turn ? dx : 0) + (deep ? fp + mx * dt * 0.55 : kx * dt * 0.4) + f.turn[0] / H + X[2] * dt * 0.6; c.turn[1] = (turn ? dy : 0) + (deep ? fq + my * dt * 0.45 : ky * dt * 0.35) + f.turn[1] / H + X[3] * dt * 0.6;
    c.zoom = I.all[2] * 0.8 - f.pinch * 4.5; c.hold = ((d.has('down') ? 1 : 0) - (d.has('fwdT') ? 1 : 0)) * dt * 5; const drag = Math.abs(dx) + Math.abs(dy); f.pan[0] = f.pan[1] = f.turn[0] = f.turn[1] = f.pinch = 0; c.near = g.ui?.touchscreen ? 40 : 26; if (pad || !(I.pointer[0] || I.pointer[1])) c.pointer = null; else { c.pointer = c.pointer || [0, 0]; c.pointer[0] = I.pointer[0] / W; c.pointer[1] = I.pointer[1] / H; }
    // a click chooses the nearest thing, and it stays chosen. Another click on it, or a double one, goes in to it. A click on nothing lets go
    if (I.dragging) { if (this.press) this.press.far += drag; else this.press = { far: 0, b: I.button }; } else if (this.press) { const { far, b } = this.press; this.press = null; if (far < MOVED && !b && !I.locked) this.click(C.out.over); }
    const o = this._draw(dt, c); if (this.tap) { this.tap = false; this.click(o.over); } if (o.ground) { o.ground = false; this.ground(o.body); }
    while (this.queue.length) { this.act(this.queue.shift()); if (g.ui?.busy) return this.say(W, H); }
    if (!pad && I.raw('jump')) { if (C.depth < 2) C.go(1); else if (this.known(C.sel.body.world).ground) this.ground(C.sel.body); else C._deeper(); } if (pad) { if (I.raw('jump')) { if (C.depth === 2) { if (this.known(C.sel.body.world).ground) this.ground(C.sel.body); else this.leave(this.what()); } else C.go(1); } if (I.raw('run')) this.list('list', this.key); if (I.raw('sit')) this.act('pin'); if (I.raw('view')) this.act('me'); if (I.raw('sense')) this.act('last'); if (I.raw('ring')) this.act('home'); for (const [k, x, y] of [['alt1', -1, 0], ['codex', 1, 0], ['bag', 0, -1], ['land', 0, 1]]) if (I.raw(k)) C.next(x, y); }
    if (I.raw('map') && C.depth) { C.go(-1); return this.say(W, H); } if (I.raw('esc') || I.raw('back') || I.raw('map')) return this.close(); if (I.raw('use') && o.p) return this.leave(this.what()); this.say(W, H);
  }
  _draw(dt, c) { const p = c.pan; if (!p[0] && !p[1]) c.pan = null; const o = this.g.chart.update(dt, c); c.pan = p; this.face.picked = o; return o; }
  // while a window lies over the picture (the list, a card) the picture goes on under it, without hands
  idle(dt) { const g = this.g, c = this.c; if (!g.charting || this.over) return; c.zoom = c.hold = 0; c.pan[0] = c.pan[1] = c.turn[0] = c.turn[1] = 0; const was = c.pointer; c.pointer = null; this.queue.length = 0; this._draw(dt, c); c.pointer = was; this.say(g.canvas.clientWidth || innerWidth, g.canvas.clientHeight || innerHeight); }
  click(v) { const C = this.g.chart, now = performance.now(), twice = now - this.last < DOUBLE; this.last = twice ? 0 : now; if (twice && C.sel.p) return void C.go(1); if (v.p) this.take(v.p, v.body); else if (C.depth === 0) C.choose(0); else if (C.depth === 1) C.choose(C.sel.p, null); }

  // ---- from the globe on into its ground, where there is a map of it: north goes up, the light grows even, and then it lies there with the same middle. The globe waits beneath
  ground(body) { const g = this.g, C = g.chart; if (!body || this.going || !this.known(body.world).ground) return; g.ui?.pick(); C.crossing(true, this._field()); this.going = { body, t: 0 }; }
  _field() { const ui = this.g.ui; if (!ui) return [0.5, 0.5]; if (ui.tall) return [0.5, 0.36]; return [(24 + Math.min(281, ui.H - 86) / 2) / ui.W, 0.5]; }
  _go(dt, W, H) { const g = this.g, q = this.going, C = g.chart, c = this.c; c.zoom = c.hold = 0; c.pan[0] = c.pan[1] = c.turn[0] = c.turn[1] = 0; this.queue.length = 0; this._draw(dt, c); q.t += dt; if (q.t < 0.42 && !C.calm) return this.say(W, H); this.going = null; const m = C.under(); this.say(W, H); if (m && this.face.openMap({ c: m, n: north(m), z: 2 }, q.body)) this.over = { back: false }; else C.crossing(false); }
  uncross() { this.over = null; this.g.chart.crossing(false); }
  // and back: the globe over the middle of the map
  globe(c, body = this.g.body, sys = this.g.sys?.p) { const g = this.g, o = this.over; if (!body || !c) { this.open(null); return; } this.open(2, { body, sys, seen: fromBody(body, c, g.sky.now()), cross: 3.4 * body.world.radius }); const C = g.chart; C.crossing(true, this._field()); C.cross = 1; C.crossT = 0; if (o) this.over = { back: true }; }

  // ---- what is bright
  get filter() { return this.g.atlas.d.view.filter || 'all'; }
  sift(id) { const V = this.g.atlas.d.view; V.filter = V.filter === id && id !== 'all' ? 'all' : id; this._bright(); this.facts.k = ''; }
  _bright() {
    const g = this.g, C = g.chart, f = this.filter, L = new Map(); this._landed = new Set(); for (const r of g.atlas.rows()) { if (!r.star && r.step >= 3) this._landed.add(r.sun); (L.get(r.sun) || L.set(r.sun, []).get(r.sun)).push(r); }
    const been = (p) => this.face.seen?.has(p), keep = new Set([this.here(), g.toCourse, parse(g.atlas.home() || '')?.sun]), ok = (p) => keep.has(p) || (f === 'new' ? !been(p) : f === 'been' ? !!been(p) : f.startsWith('family:') && g.hintOf?.(p) === f.slice(7) ? true : (L.get(p) || []).some((r) => passes(f, this._kind(r))));
    C.only = f === 'all' ? null : Object.assign(ok, { near: f !== 'new' }); C.again(); this._sifts(L);
  }
  // something new heard of the suns: told a few times a second at most
  heard() { const t = performance.now(); if (t < (this._ht || 0)) { this._hw = true; return; } this._ht = t + 700; this._hw = false; const C = this.g.chart; C.learn(); C.again(); this.facts.t = 0; }
  // the type of a world one has read, for the filters
  _kind(r) { if (!r.star && GEN.now && r.family === undefined) { const w = this.g.atlas.world?.(r); r.family = w && this.g.atlas.read(w) ? w.family : null; r.type = w && this.g.atlas.read(w) ? w.type : null; } return r; }
  _sifts(L) {
    const f = this.filter, S = this.sifts = [['all', 'All'], ['new', 'New'], ['been', 'Visited'], ['pinned', 'Pinned']].map(([id, name]) => ({ id, name, on: f === id })); this.kinds = ''; if (!GEN.now) return;
    Object.keys(FAMILIES).forEach((id, i) => S.push({ id: `family:${id}`, name: FAMILIES[id].kind[0].toUpperCase() + FAMILIES[id].kind.slice(1), on: f === `family:${id}`, row: !i })); const met = new Set(); for (const Q of L.values()) for (const r of Q) { const t = this._kind(r).type; if (t) met.add(t); } met.delete('remnant'); this.met = met; const all = Object.values(TYPES).filter((t) => t.since > 0 && t.since <= GEN.now).length; if (f.startsWith('type:') || met.size) this.kinds = `${met.size} of ${all} kinds met`;
  }
  // for the list: the same, and the kinds one has met
  _all() { const L = this.sifts.slice(), f = this.filter; if (GEN.now) for (const id of Object.keys(TYPES)) if (this.met?.has(id)) L.push({ id: `type:${id}`, name: TYPES[id].name, on: f === `type:${id}` }); return L; }

  // ---- the list beside the picture
  list(first = 'list', sel = this.key) {
    const g = this.g, ui = g.ui; if (!ui) return; const P = g.atlas.page(), f = this.filter, C = g.chart; let rows = P.rows.slice(); const have = new Set(rows.map((r) => r.key)), add = (p) => { const k = `s${p}`; if (p && !have.has(k)) { have.add(k); rows.push(g.atlas.row(k)); } };
    const N = C.field.near.list, near = []; for (let i = 0; i < C.field.near.count; i++) near.push([N.n[i], g.deep.distTo(N.n[i])]); near.sort((a, b) => a[1] - b[1]); for (const [p] of near.slice(0, NEW)) add(p); if (sel && !have.has(sel)) rows.push(g.atlas.row(sel)); for (const r of rows) r.hint = r.star ? g.hintOf?.(r.sun) || null : null; if (f !== 'all') rows = rows.filter((r) => r.key === sel || passes(f, this._kind(r), r.hint));
    this.press = null; ui.open('beside', { ...P, rows, first, sel, go: 'Go there', sifts: this._all(), met: this.kinds, onSift: (id) => { this.sift(id); this.list('sift', this.key); }, arts: g.guild ? this.face._arts(1, 1).map((a) => ({ name: a.name, far: a.far, on: () => { ui.close(); this.leave(-1 - a.i); } })) : [], onShow: (r) => this.show(r.key), panel: (r) => this._panel(r.key), onCourse: (r) => { ui.close(); const q = parse(r.key), b = q.n && q.sun === g.sys?.p && g.sys.bodies.find((x) => x.world.n === q.n && (x.world.moonOf || 0) === q.moonOf); this.leave(b || q.sun); } });
  }
  _panel(key) { const q = parse(key), D = this.g.chart.dive; if (!q) return null; if (!q.n) return this._words(q.sun, null, null); const b = D.p === q.sun ? D.S?.bodies.find((x) => x.world.n === q.n && (x.world.moonOf || 0) === q.moonOf) : bodyOf(q); return b ? this._words(q.sun, b, null) : null; }
  _words(p, b, S) { const g = this.g, k = b ? this.known(b.world) : { been: g.atlas.been(p) || g.sys?.p === p, here: g.sys?.p === p, system: S || systemOf(p) }; return panelOf(factsOf(g, { p, body: b, known: k, hint: g.hintOf?.(p) || null, dist: g.deep.distTo(p), now: g.sky.now() }), g.ui?.touchscreen); }

  // ---- what is written over the picture
  tag(i) { return this.pool[i] || (this.pool[i] = { kind: '', name: '', sub: '', p: 0, body: null, x: 0, y: 0, r: 0, rim: false, on: false, tone: 0, pin: 0, fav: -1, home: false, dim: false, warm: false }); }
  say(W, H) {
    const g = this.g, C = g.chart, D = C.dive, o = C.out, v = this.view, T = this.tags, u = C.u, A = g.atlas, S0 = C.sel; let n = 0; T.length = 0; this._room();
    const add = (kind, name, sub, p, body, a, rim = false, on = false, key = null) => { const t = this.tag(n++); t.kind = kind; t.name = name; t.sub = sub; t.p = p; t.body = body; t.x = a[0] * (rim ? 1 : W); t.y = a[1] * (rim ? 1 : H); t.r = (a[2] || 0) * H; t.rim = rim; t.on = on; t.tone = p > 2 ? toneOf(p) : 0; t.pin = key ? A.pin(key) : 0; t.fav = key ? A.favOf(key) : -1; t.home = !!key && A.home() === key; t.warm = t.dim = false; T.push(t); return t; };
    const inside = (a) => a && a[0] > 0.01 && a[0] < 0.99 && a[1] > 0.01 && a[1] < 0.97;
    if (D.S && C.k > 0.6) {
      const S = D.shown, sel = S0.body; for (let pass = 0; pass < 3; pass++) for (const { body: b } of S) { const k = b === sel ? 0 : b.parent ? 2 : 1; if (k !== pass || (k === 2 && u < 0.25 && o.over.body !== b)) continue; const a = C.place(b); if (!inside(a) || this._behind(b, a)) continue; const key = `w${keyLog(b.world)}`, mine = A.name(key), here = g.body && g.sys?.p === D.p && g.body.id === b.id; if (b === sel && u >= 0.45) add('disc', '', '', D.p, b, a); else { const t = add(b.parent ? 'moon' : 'world', mine || b.world.name, here ? 'you are here' : b.parent ? 'moon' : 'planet', D.p, b, a, false, b === sel, key); t.warm = here; } }
      // one's own places on the globe, the nearest to oneself first
      if (S0.body && u > 0.75 && !this.going) { const b = S0.body, now = performance.now(), q = this.sp || (this.sp = { b: null, t: 0, L: [] }); if (q.b !== b || now > q.t) { q.b = b; q.t = now + 800; q.L = this.known(b.world).real ? spotsOf(g, b.world).filter((s) => s.name).sort((x, y) => y.k - x.k).slice(0, 14) : []; } for (const s of q.L) { const a = C.onGlobe(b, fromBody(b, s.dir, C.dive.now())); if (inside(a)) add(s.k === 3 ? 'you' : 'spot', s.name, '', 0, null, a).warm = false; } }
      if (!g.body && (g.sys?.p === D.p || g.deep.on)) { const w = g.deep.where(this._w || (this._w = [0, 0, 0])), a = C.spot(w); if (inside(a) && !this._hides(w, a)) add('you', 'You are here', '', 0, null, a); }
      if (u < 0.35) for (const x of D.near5.slice(0, 3)) { const a = C.spot(x.at), R = this._edge, on = inside(a) && (W < H ? a[1] < 0.6 : a[0] < R) && a[1] < 0.88; add('star', this.name(x.p), `star, ${lights(x.d)}`, x.p, null, on ? a : C.spot(x.at, true), !on, false, `s${x.p}`); }
    } else if (!D.S || C.k <= 0.6) this._suns(add, inside, H);
    v.depth = o.depth; v.deep = C.k > 0.5;
    if (this._hw && performance.now() > this._ht) this.heard(); const now = performance.now(), told = this.told && now < this.told.t ? this.told.text : ''; v.note = told || (o.faint < 2.6 ? (S0.body && QUIET.includes(S0.body.world.kind) && this.known(S0.body.world).step >= 3 ? 'There is no map of this ground' : 'Land and scan there to get a map of the ground') : !o.p ? 'Choose a star to see what is known about it' : o.depth === 1 && C.k > 0.8 ? 'Sizes are not to scale' : '');
    const over = o.over, hov = !v.deep && over.p && over.p !== S0.p && this.c.pointer && !T.some((t) => t.p === over.p && !t.rim) ? over : null; v.hover = hov ? this._hov || (this._hov = {}) : null; if (hov) { const h = v.hover; h.x = hov.x * W; h.y = hov.y * H; if (h.p !== hov.p) { h.p = hov.p; h.name = this.name(hov.p); h.sub = `star, ${lights(g.deep.distTo(hov.p))}`; } }
    // the panel. Worked out anew when something else is chosen, and now and then, for the way there grows and shrinks
    const k = `${o.p}|${o.body ? keyOf(o.body.world) : ''}|${C.deep}`, q = this.facts; if (o.p && (q.k !== k || now > q.t)) { q.k = k; q.t = now + 1000; q.P = this._words(o.p, o.sys === o.p ? o.body : null, o.sys === o.p ? D.S : null); q.B = this._buttons(o); } else if (!o.p) q.k = ''; v.pick = o.p ? q.P : null; v.buttons = q.B || []; v.arts = []; v.sifts = C.deep ? NONE : this.sifts; v.met = C.deep ? '' : this.kinds; v.foot = this._foot(C); g.ui?.set({ chart: v });
  }
  get _edge() { const u = this.g.ui; return u && !u.tall ? 1 - WIDE(u) / u.W : 0.94; }
  // among the suns: those that mean something to one, the most first. The rest have no name until one points at them
  _suns(add, inside, H) {
    const g = this.g, C = g.chart, A = g.atlas, S = C.sel, here = this.here(), home = parse(A.home() || '')?.sun, L = this._own2(), few = C.Z < 60 ? 40 : C.Z < 160 ? 16 : 6; let n = 0; const put = (p, sub, on = false) => { const a = C.spot(this._at(p)); if (!inside(a)) return null; n++; const own = L.get(p), t = add('star', this.name(p), sub, p, null, a, false, on, own?.key || `s${p}`); t.r = (on || p === here ? 11.5 : 6.8) * H / 360; t.home = p === home; if (own) { t.pin ||= own.pin; if (t.fav < 0) t.fav = own.fav; if (own.label && p !== here && !A.name(`s${p}`)) t.sub = own.label; } t.dim = !!C.only && !on && p !== here && !C.only(p); return t; };
    if (S.p && S.p !== here) put(S.p, `star, ${lights(g.deep.distTo(S.p))}`, true); { const t = put(here, g.sys ? 'you are here' : 'nearest star', S.p === here); if (t) t.warm = !!g.sys; } if (g.deep.on) { const a = C.spot(g.deep.where(this._w || (this._w = [0, 0, 0]))); if (inside(a)) add('you', 'You are here', '', 0, null, a); }
    if (g.toCourse > 0 && g.toCourse !== S.p && g.toCourse !== here) put(g.toCourse, 'course'); if (home && home !== here && home !== S.p) put(home, 'home'); for (const [p] of L) { if (n >= few) break; if (p !== here && p !== S.p && p !== home && p !== g.toCourse) put(p, 'visited'); }
    // and those nearest to the middle by name, so that there is something to go by
    if (C.Z < 60) for (const p of this._near()) if (!L.has(p) && p !== here && p !== S.p && p !== home && p !== g.toCourse && (!C.only || C.only(p))) put(p, lights(g.deep.distTo(p)));
  }
  _near() { const C = this.g.chart, now = performance.now(); if (this._nr && now < this._nt) return this._nr; this._nt = now + 500; const N = C.field.near, L = []; for (let i = 0; i < N.count; i++) { const p = N.list.n[i], q = this._at(p), a = C.spot(q); if (a && a[0] > 0 && a[0] < 1 && a[1] > 0 && a[1] < 1) L.push([p, Math.hypot(q[0] - C.F[0], q[1] - C.F[1], q[2] - C.F[2])]); } if (this._sp?.size > 4000) this._sp.clear(); return this._nr = L.sort((a, b) => a[1] - b[1]).slice(0, 9).map((x) => x[0]); }
  _at(p) { const m = this._sp || (this._sp = new Map()); let a = m.get(p); if (!a) m.set(p, a = sunAt(p)); return a; }
  // suns with something of one's own at them: named, pinned, on a number, been to
  _own2() {
    const A = this.g.atlas, now = performance.now(); if (this._o2 && now < this._ot) return this._o2; this._ot = now + 700; const M = new Map(); for (const r of A.rows()) { const q = M.get(r.sun) || M.set(r.sun, { key: `s${r.sun}`, pin: 0, fav: -1, label: '', w: 0 }).get(r.sun); if (r.pin) q.pin ||= r.pin; if (r.fav >= 0 && q.fav < 0) q.fav = r.fav; if (r.name && !r.star && !q.label) q.label = r.name; q.w = Math.max(q.w, (r.fav >= 0 ? 8 : 0) + (r.pin ? 4 : 0) + (r.name ? 4 : 0) + (r.step >= 3 ? 1 : 0)); }
    return this._o2 = new Map([...M].filter((x) => x[1].w > 0).sort((a, b) => b[1].w - a[1].w || this.g.deep.distTo(a[0]) - this.g.deep.distTo(b[0])).slice(0, 60));
  }
  name(p) { return this.g.atlas.name(`s${p}`) || this.g.deep.name(p); }
  _buttons(o) {
    const g = this.g, C = g.chart, B = [], b = o.sys === o.p ? o.body : null, w = this.what(), here = w === g.sys?.p || (typeof w === 'object' && g.body?.id === w.id); if (!here && w) B.push({ id: 'go', key: 'E', pad: 'X', text: 'Go there', on: () => this.leave(this.what()) });
    if (o.depth < 2) B.push({ id: 'in', key: 'Space', pad: 'A', text: o.depth ? (b ? 'Look closer' : 'Look at its planets') : 'Look at its planets', on: () => C.go(1) }); else if (b && this.known(b.world).ground) B.push({ id: 'ground', key: 'Space', pad: 'A', text: 'Map of the ground', on: () => this.ground(b) });
    B.push({ id: 'pin', key: 'P', pad: 'R3', text: 'Pin', on: () => this.act('pin') }, { id: 'name', key: 'N', pad: null, text: 'Name', on: () => this.act('name') }); return B;
  }
  _foot(C) {
    const d = C.depth, F = this._ft || (this._ft = {}); return F[d] || (F[d] = [{ key: 'Arrows', pad: 'pad', text: 'jump' }, { key: 'W A S D', pad: d ? 'stick' : null, text: 'turn' }, ...(d ? [] : [{ key: 'Drag', pad: 'stick', text: 'move' }]), { key: 'Wheel', text: 'zoom' }, { key: 'L', pad: 'RB', text: 'list', on: () => this.act('list') }, ...(d < 2 ? [{ key: '/', text: 'search', on: () => this.act('find') }] : []), { key: 'H', pad: 'Y', text: 'home', on: () => this.act('home') }, { key: 'C', pad: 'L3', text: 'to you', on: () => this.act('me') }, ...(d === 2 ? [{ key: 'G', text: 'light', on: () => this.act('lamp') }] : []), ...(d ? [{ key: 'M', pad: 'back', text: d === 2 ? 'system' : 'stars', on: () => C.go(-1) }] : []), { key: 'Q', pad: 'B', text: 'close', on: () => this.close() }]);
  }
  // behind the globe in the middle?
  _behind(b, a) { const C = this.g.chart, s = C.sel.body; if (!s || s === b || C.u < 0.5) return false; const c = C.place(s), H = 1 / C.cam.aspect; return !!c && Math.hypot(a[0] - c[0], (a[1] - c[1]) * H) < c[2] * H && this._far(b.pos) > this._far(s.pos); }
  _far(p) { const E = this.g.chart.dive.stage.eye; return Math.hypot(p[0] - E[0], p[1] - E[1], p[2] - E[2]); }
  _hides(w, a) { const C = this.g.chart, D = C.dive, s = C.sel.body; if (!s || C.u < 0.5) return false; const c = C.place(s), H = 1 / C.cam.aspect, l = [w[0] - D.at[0], w[1] - D.at[1], w[2] - D.at[2]]; return !!c && Math.hypot(a[0] - c[0], (a[1] - c[1]) * H) < c[2] * H && this._far([l[0] * 2e7, -l[2] * 2e7, l[1] * 2e7]) > this._far(s.pos); }
}
