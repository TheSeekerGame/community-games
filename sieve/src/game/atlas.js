// What one knows of places, and what one wrote on them: scans, names, notes, pins, favourites, home, stars and ways. Kept as `atlas` in the save.
//   atlas.step(at)            0 unknown, 1 hinted, 2 scanned, 3 visited, 4 charted
//   atlas.read(at, t?)        has it been scanned: only then its kind and its facts may be told (game/identify.js). With t it is written down. Having landed is not enough
//   atlas.seen(at, t?)        seen from the window: when, or 0. look(p, t?): the first look at a star. With t it is written down
//   atlas.name(at, text?) note(at, text?) pin(at, 0..6?)      what one gave it; with a value it is set, '' or 0 takes it off
//   atlas.fav(k, at?)         the key on place k 0..8, or null; with `at` it is laid there, null empties it.  favOf(at) -> k or -1      home(at?) -> key or null
//   atlas.rows() -> [row]     everything the log tells of, see row();  find(text) -> places whose true name that is      page()  the log's data (ui/log.js)
// `at` is anything with n, sun, moonOf (a world, an entry, a row), a star's number, or a key: "w<sun>/<n>.<moonOf>", "s<sun>", "r<region>".
// The sun belongs in the key: many suns share the number of a planet, and it is another world at each. Nothing here ever makes an entry in game.worlds;
// visits, finds and caves are read from there, by what the entry itself says of n, sun and moonOf.
import * as Num from '../core/numbers.js';
import { hash2, hashStr, seedOf } from '../core/hash.js';
import { makeWorld } from '../universe/world.js';

export const STEPS = ['unknown', 'hinted', 'scanned', 'visited', 'charted'], PINS = ['', 'flag', 'star', 'diamond', 'ring', 'arrow', 'cross'], LONG = { name: 24, note: 200 }, WAYS = 600;
const PLACE = /^(\d+)\/(\d+)\.(\d+)$/, KEY = /^(w\d+\/\d+\.\d+|s\d+|r\d\.-?\d+\.\d+)$/, now = () => Math.round(Date.now() / 1000), plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o), whole = (n) => Number.isSafeInteger(n) && n > 0;
export const placeKey = (w) => `${w.sun}/${w.n}.${w.moonOf || 0}`;
export const keyAt = (at) => (typeof at === 'string' ? (KEY.test(at) ? at : null) : typeof at === 'number' ? (whole(at) ? `s${at}` : null) : !at ? null : whole(at.n) && whole(at.sun) ? `w${placeKey(at)}` : whole(at.sun) ? `s${at.sun}` : null);
export function parse(key) { const m = PLACE.exec(String(key).replace(/^w/, '')); if (m) return { sun: +m[1], n: +m[2], moonOf: +m[3] }; return /^s\d+$/.test(key) ? { sun: +key.slice(1), n: 0, moonOf: 0 } : null; }
// the name of a world without making it: the same sum as at the end of makeWorld
export const worldName = (n, moonOf = 0) => Num.nameOf(moonOf ? hash2(seedOf(n), seedOf(moonOf)) & 0xffffff : n);
// what somebody typed, as plain letters: no control signs, nothing that turns the line round, never longer than it may be, no half letter at the end
export function clean(text, most, lines = false) { let s = String(text ?? '').replace(/\r\n?/g, '\n').replace(lines ? /[\u0000-\u0009\u000b-\u001f]/g : /[\u0000-\u001f]/g, ' ').replace(/[\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ''); if (!lines) s = s.replace(/\s+/g, ' '); return s.trim().slice(0, most).replace(/[\ud800-\udbff]$/, '').trim(); }

// ---- regions: the walls in patches of about 48 by 48 light years, some 75 stars each near the start. Wall, column and band say which, so nothing is kept. What would be a narrow strip at a corner belongs to the next one
const SIDE = 48, SLANT = Math.sqrt(5);                       // one turn of the spiral is one out and two down
export function regionOf(p) { const k = Num.lapOf(p), [x, y] = Num.spiral(p), wall = x === k && y > -k ? 0 : y === k ? 1 : x === -k ? 2 : 3, along = [y, -x, -y, x][wall], band = Math.floor(k * SLANT / SIDE), most = Math.floor((band + 0.5) * SIDE / SLANT / SIDE); return `${wall}.${Math.max(-most, Math.min(most, Math.round(along / SIDE)))}.${band}`; }
const HOW = ['Low', 'Far', 'Slow', 'Pale', 'Long', 'Open', 'Quiet', 'Thin', 'Late', 'Lost', 'Wide', 'Old', 'Plain', 'Near', 'First', 'Broken', 'Patient', 'Even', 'Cold', 'Blue'], WHAT = ['Reach', 'Shallows', 'Drift', 'Stair', 'Narrows', 'Field', 'Shelf', 'Gardens', 'Crossing', 'Banks', 'Hours', 'Fold', 'Steps', 'Harbour', 'Verge', 'Rooms', 'Slope', 'Meadow', 'Ledge', 'Turning'];
export const regionName = (id) => { const h = hashStr(`region ${id}`); return `The ${HOW[h % HOW.length]} ${WHAT[(h >>> 12) % WHAT.length]}`; };

const EMPTY = () => ({ v: 2, suns: {}, look: {}, scan: {}, deep: {}, seen: {}, done: {}, figs: {}, name: {}, note: {}, pin: {}, fav: Array(9).fill(null), home: null, ways: {}, tales: [], next: { p: 0, why: '', skip: [] }, view: {} });
// what is in the save may be old, from a later version, or rubbish: what fits is kept, the rest is left out
export function read(d) {
  const o = { ...d, ...EMPTY() }, take = (k, test, val) => { if (plain(d[k])) for (const [q, v] of Object.entries(d[k])) if (test.test(q)) { const x = val(v); if (x !== null) o[k][q] = x; } }, time = (v) => (Number.isFinite(v) && v >= 0 ? v : null), text = (most, lines) => (v) => (typeof v === 'string' && clean(v, most, lines)) || null;
  take('suns', /^\d+$/, time); take('look', /^\d+$/, time); for (const k of ['scan', 'deep', 'seen', 'done']) take(k, PLACE, time); take('figs', /^\d\.-?\d+\.\d+$/, time); take('name', KEY, text(LONG.name)); take('note', KEY, text(LONG.note, true)); take('pin', KEY, (v) => (PINS[v] && v > 0 ? v : null)); take('ways', /^\d+-\d+$/, (v) => (v > 0 && Number.isFinite(v) ? v : null));
  if (Array.isArray(d.fav)) for (let i = 0; i < 9; i++) o.fav[i] = keyAt(typeof d.fav[i] === 'string' ? d.fav[i] : ''); if (typeof d.home === 'string' && d.home[0] === 'w') o.home = keyAt(d.home); if (Array.isArray(d.tales)) o.tales = d.tales.filter((t) => plain(t) && whole(t.sun)); if (plain(d.next)) o.next = { ...o.next, ...d.next, skip: Array.isArray(d.next.skip) ? d.next.skip.slice(-20) : [] }; if (plain(d.view)) o.view = d.view; return o;
}
// a journey from before there was an atlas: stars from the worlds one was at, from those one has left and from the flights; ways from the flights; the marked star gets a pin
export function takeOver(save, events) {
  const d = EMPTY(), sun = (p, t) => { p = Number(p); if (!whole(p)) return; t = t > 0 ? t : 0; const was = d.suns[p]; d.suns[p] = was ? (t ? Math.min(was, t) : was) : t; }; let first = null;
  for (const e of Object.values(save.worlds || {})) {
    if (!plain(e) || !whole(e.n) || !whole(e.sun)) continue; const k = placeKey(e); if (e.visits > 0 || e.seen) sun(e.sun, Math.min(e.first || Infinity, e.seen || Infinity) === Infinity ? 0 : Math.min(e.first || Infinity, e.seen || Infinity)); if (e.seen) d.seen[k] = e.seen;
    if (e.visits > 0) { if (!e.moonOf && (!first || (e.first || 0) < (first.first || 0))) first = e; } else if (e.told) d.tales.push({ n: e.n, sun: e.sun, moonOf: e.moonOf || 0, from: 'case', t: e.told });
  }
  for (const k in save.known || {}) if (/^sun\d+$/.test(k)) sun(k.slice(3), 0); for (const e of events) if (e?.type === 'fold') { sun(e.from, e.t); sun(e.to, e.t); way(d, e.from, e.to); } else if (e?.type === 'land' && whole(e.sun)) sun(e.sun, e.t); if (save.sun) sun(save.sun, 0);
  d.look = { ...d.suns }; if (whole(save.course)) d.pin[`s${save.course}`] = 1; if (first) d.home = keyAt(first); return d;
}
function way(d, a, b) { if (!whole(a) || !whole(b) || a === b) return; const k = a < b ? `${a}-${b}` : `${b}-${a}`, n = (d.ways[k] || 0) + 1; delete d.ways[k]; d.ways[k] = n; const L = Object.keys(d.ways); for (let i = 0; i < L.length - WAYS; i++) delete d.ways[L[i]]; }

export class Atlas {
  constructor(game, save = null) {
    this.g = game; const E = game.ledger?.events || []; this.d = plain(save?.atlas) ? read(save.atlas) : takeOver(save || {}, E);
    this.lands = new Map(); for (const e of E) this._heard(e, false); game.ledger?.on?.((e) => this._heard(e, true));      // landings, from the ledger: it alone knows the last one
    if (save && !(save.atlas?.v >= 2)) this._wasRead();
    game.bus?.on('arrive', ({ system: S }) => { this.d.suns[S.p] ??= now(); this.d.look[S.p] ??= now(); }); game.bus?.on('orbit', ({ world: w }) => this.seen(w, now()));
  }
  save() { return this.d; }
  // once, for a journey from before a scan told what a world is (v 1, or no atlas yet): where one had landed by then counts as read
  _wasRead() { const t = now(), put = (k, first) => { this.d.scan[k] ??= first || t; }; for (const e of Object.values(this.g.worlds || {})) if (plain(e) && whole(e.n) && whole(e.sun) && e.visits > 0) put(placeKey(e), e.first); for (const [k, l] of this.lands) put(k, l.first); }
  _heard(e, live) { if (e?.type === 'land' && whole(e.n) && whole(e.sun)) { const k = placeKey(e), l = this.lands.get(k); if (l) { l.n++; l.last = e.t; } else this.lands.set(k, { n: 1, first: e.t, last: e.t }); if (live && !this.d.home && !e.moonOf) this.d.home = keyAt(e); } else if (live && e?.type === 'fold') way(this.d, e.from, e.to); }

  // ---- what is known
  // the entry in game.worlds, found by what it says of itself, never by its key; null if there is none
  entry(at) { const w = this._w(at), W = this.g.worlds || {}; if (!w?.n) return null; const k = placeKey(w), had = this.Eo === W && this.E.get(k); if (had) return had; const n = this.still ? this.En : Object.keys(W).length; if (!this.E || this.En !== n || this.Eo !== W) { this.E = new Map(); this.En = n; this.Eo = W; for (const e of Object.values(W)) if (plain(e) && whole(e.n) && whole(e.sun)) this.E.set(placeKey(e), e); } return this.E.get(k) || null; }
  _w(at) { return typeof at === 'number' ? { sun: at, n: 0, moonOf: 0 } : typeof at === 'string' ? parse(at) : at; }
  been(p) { return p in this.d.suns; }
  step(at) {
    const w = this._w(at); if (!w) return 0; if (!w.n) return this.been(w.sun) ? 3 : 0; const k = placeKey(w), e = this.entry(w); if (k in this.d.done) return 4; if (e?.visits > 0 || this.lands.has(k)) return 3; if (k in this.d.scan) return 2;
    return e?.told || this.d.tales.some((t) => t.n === w.n && t.sun === w.sun && (t.moonOf || 0) === (w.moonOf || 0)) ? 1 : 0;
  }
  seen(at, t) { const w = this._w(at); if (!w?.n) return 0; const k = placeKey(w); if (t && !(k in this.d.seen)) this.d.seen[k] = t; return this.d.seen[k] || this.entry(w)?.seen || 0; }
  read(at, t) { const w = this._w(at); if (!w?.n) return false; const k = placeKey(w); if (t) this.d.scan[k] ??= t; return k in this.d.scan; }
  look(p, t) { if (t && whole(p)) this.d.look[p] ??= t; return this.d.look[p] || 0; }
  // may its true face be shown: scanned, seen or been to. Else no colour, sea or size of it may reach the screen
  clear(at) { return this.step(at) >= 2 || !!this.seen(at); }

  // ---- what one gives it
  _give(what, at, v) { const k = keyAt(at), o = this.d[what]; if (!k) return ''; if (v !== undefined) { if (v) o[k] = v; else delete o[k]; } return o[k] || ''; }
  name(at, text) { return this._give('name', at, text === undefined ? undefined : clean(text, LONG.name)); }
  note(at, text) { return this._give('note', at, text === undefined ? undefined : clean(text, LONG.note, true)); }
  pin(at, shape) { return this._give('pin', at, shape === undefined ? undefined : PINS[shape] ? shape : 0) || 0; }
  fav(k, at) { const F = this.d.fav; if (!(k >= 0 && k < 9)) return null; if (at === null) F[k] = null; else if (at !== undefined) { const q = keyAt(at); if (q) { const was = F.indexOf(q); if (was >= 0) F[was] = null; F[k] = q; } } return F[k]; }
  favOf(at) { const k = keyAt(at); return k ? this.d.fav.indexOf(k) : -1; }
  home(at) { if (at !== undefined) { const k = keyAt(at); if (k?.[0] === 'w' && this.step(at) >= 3) this.d.home = k; } return this.d.home; }

  // ---- the log
  far(p) { const D = this.g.deep; if (D?.distTo) return D.distTo(p); const a = Num.place(this.g.sys?.p || p), b = Num.place(p); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  // one line of it, plain: { key, n, sun, moonOf, star, true: its name, of: what it turns about, name note pin fav home, step, seen, clear, first, last, visits, planted, region, d: light years, m: meters if it is in this system, here, course }
  row(at, o = {}) {
    const w = this._w(at), star = !w.n, k = keyAt(at), e = star ? null : this.entry(w), l = star ? null : this.lands.get(placeKey(w)), g = this.g, step = this.step(w), seen = star ? 0 : this.seen(w), b = !star && g.sys?.p === w.sun ? g.sys.bodies.find((x) => x.world.n === w.n && (x.world.moonOf || 0) === (w.moonOf || 0)) : null, at2 = b && g.inFrame ? g.inFrame(b.pos) : null, me = at2 && g.person ? g.person().pos : null, C = o.course ?? this.course();
    return { key: k, n: w.n, sun: w.sun, moonOf: w.moonOf || 0, star, true: star ? Num.nameOf(w.sun) : worldName(w.n, w.moonOf), of: star ? '' : w.moonOf ? worldName(w.moonOf) : Num.nameOf(w.sun), name: this.d.name[k] || '', note: this.d.note[k] || '', pin: this.d.pin[k] || 0, fav: this.favOf(k), home: this.d.home === k, step, seen, clear: star || step >= 2 || !!seen,
      first: star ? this.d.suns[w.sun] || 0 : e?.first || l?.first || 0, last: star ? 0 : l?.last || e?.first || 0, visits: star ? 0 : Math.max(e?.visits || 0, l?.n || 0), planted: e?.planted?.length || 0, gen: e?.gen, region: regionOf(w.sun), d: o.dist ? o.dist(w.sun) : this.far(w.sun), m: me ? Math.max(0, Math.hypot(at2[0] - me[0], at2[1] - me[1], at2[2] - me[2]) - b.world.radius) : -1, here: star ? g.sys?.p === w.sun : !!b && b === g.body, course: !!C && (C.key === k || (C.key[0] === 's' && C.sun === w.sun && !star)) };
  }
  // the world itself, only where its face may be shown
  world(r) { return r.star || !r.clear ? null : r.world || (r.world = makeWorld(r.n, r.sun, { moonOf: r.moonOf || 0, gen: r.gen })); }
  rows() {
    const d = this.d, K = new Set(), suns = new Set(), D = new Map(), dist = (p) => { let v = D.get(p); if (v === undefined) D.set(p, v = this.far(p)); return v; }, course = this.course() || false, put = (k) => { if (!k || k[0] === 'r' || K.has(k)) return; K.add(k); if (k[0] === 'w') suns.add(+k.slice(1, k.indexOf('/'))); };
    for (const e of Object.values(this.g.worlds || {})) if (e && (e.visits || e.seen || e.told)) put(keyAt(e)); for (const t of d.tales) if (t.n) put(keyAt(t)); for (const k of this.lands.keys()) put(`w${k}`); for (const o of [d.seen, d.scan, d.deep, d.done]) for (const k in o) put(`w${k}`); for (const o of [d.name, d.note, d.pin]) for (const k in o) put(k); for (const k of d.fav) put(k); put(d.home);
    for (const p in d.suns) if (!suns.has(+p)) put(`s${p}`); if (course) put(course.key);          // a star one was at, but near none of its worlds; and where one is going
    this.entry({ n: 1, sun: 2 }); this.still = true; try { return [...K].map((k) => this.row(k, { dist, course })); } finally { this.still = false; }          // the entries are gone through once, not once for each line
  }
  // a true name gives its place back: a world, and the star of the same number
  find(text) { const s = clean(text, 60); if (s.replace(/\s/g, '').length < 6) return []; if (!Num.PR) Num.build(); const n = Num.numberFromName(s); if (!n) return []; const sun = Num.sunOf(n), out = []; if (sun) out.push(this.row({ n, sun, moonOf: 0 })); if (Num.isPrime(n)) out.push(this.row(n)); return out; }

  // ---- where one is going
  course() { const g = this.g, w = g.course?.world, p = g.toCourse || 0; if (w) return { key: keyAt(w), sun: w.sun }; return p > 0 && p !== g.sys?.p ? { key: `s${p}`, sun: p } : null; }
  letGo() { const g = this.g; if (g.letGo) g.letGo(); else g.course = null; g.toCourse = null; g.save?.(); }
  // nothing leaves without being asked: the card, or today's way while there is none. to: { sun, body: its id if it is here, n, moonOf }
  go(r) { const g = this.g, b = r.star || g.sys?.p !== r.sun ? null : g.sys.bodies.find((x) => x.world.n === r.n && (x.world.moonOf || 0) === r.moonOf); g.ui?.close(); if (g.acts?.ask) g.acts.ask({ sun: r.sun, ...(r.star ? {} : { n: r.n, moonOf: r.moonOf }), ...(b ? { body: b.id } : {}) }); else g.face?.courseTo(r.star ? r.sun : r.n, r.star ? 'sun' : 'world', r.sun); }
  page() { const C = this.course(); return { atlas: this, rows: this.rows(), course: C && { ...C, name: this.name(C.key) || this.row(C.key).true, d: this.far(C.sun) }, onGo: (r) => this.go(r), onClear: () => this.letGo(), onChange: () => this.g.save?.() }; }
}

// ---- order and search, over rows
const letters = new Intl.Collator('en', { sensitivity: 'base', numeric: true }), byName = (a, b) => letters.compare(a.name || a.true, b.name || b.true), nearer = (a, b) => a.d - b.d || (b.here - a.here) || a.m - b.m || (b.star - a.star) || byName(a, b), late = (v) => v || Infinity;
export const ORDERS = [['near', 'Near'], ['last', 'Last visit'], ['first', 'First visit'], ['name', 'Name'], ['region', 'Region']];
export function order(rows, by) {
  const L = rows.slice(); if (by === 'last') return L.sort((a, b) => b.last - a.last || nearer(a, b)); if (by === 'first') return L.sort((a, b) => (late(a.first) === late(b.first) ? nearer(a, b) : late(a.first) - late(b.first))); if (by === 'name') return L.sort(byName); if (by !== 'region') return L.sort(nearer);
  const R = new Map(); for (const r of L) R.set(r.region, Math.min(R.get(r.region) ?? Infinity, r.d)); return L.sort((a, b) => R.get(a.region) - R.get(b.region) || (a.region < b.region ? -1 : a.region > b.region ? 1 : nearer(a, b)));
}
const flat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// everything one may find it by: names, note, and what is known. more: words about the world itself, worked out only when they are asked for (ui/log.js)
export const words = (r, A) => r.q || (r.q = flat([r.name, r.true, r.true.replace(/\s/g, ''), r.of, r.note, r.star ? 'star sun' : r.moonOf ? 'moon' : 'planet', STEPS[r.step], r.seen && r.step < 2 ? 'seen' : '', r.pin ? `pinned ${PINS[r.pin]}` : '', r.note && 'note', r.fav >= 0 ? `favourite ${r.fav + 1}` : '', r.home ? 'home' : '', r.planted ? 'planted' : '', r.course ? 'course' : '', A?.name(`s${r.sun}`) || '', r.moonOf ? Num.nameOf(r.sun) : '', A?.name(`r${r.region}`) || regionName(r.region)].filter(Boolean).join(' \n ')));
export const search = (rows, text, A) => { const T = flat(clean(text, 60)).split(' ').filter(Boolean); return T.length ? rows.filter((r) => { const q = words(r, A); return T.every((t) => q.includes(t) || !!r.more?.includes(t)); }) : rows; };
