// A world's door: where it stands, what its three lamps want, what lights them, what it opens
// on and which star it points to. The rules only: how it looks is ruins/gate.js, what is behind
// it is ruins/otherside.js. Kept in the world's memory as `gate`, so it is there when you return:
//   { base, out, lamps: [{ kind, tone }], burn: [{ kind, tone, chord, seed } | null], order: [i], seen, open, done, star, n, extra: [...] }
//
// The door comes to where you land. One ring of the fork shows it, and the way to things that
// would light it. The colours of the three things, in their order, are the key.
import { clamp, damp, smooth, len, norm, sub, dot, cross as x3 } from '../core/math.js';
import { hash2, hash3, unit, Rng } from '../core/hash.js';
import * as Num from '../core/numbers.js';
import { TINT, EMBER } from '../essence/tones.js';
import { cross, pure, ranked } from '../essence/essence.js';
import { brew, gather } from '../essence/self.js';
import { makeSystem } from '../universe/system.js';
import { frame, toLocal, toWorld } from '../ruins/parts.js';
import { FIRST, LATER, colorOf, toneColor } from './gate-kinds.js';
import * as Save from './save.js';

const TAKE = new Set(['flower', 'fungus', 'shrub', 'crystal', 'kelp', 'reed']);
const HOUR = 192;                                                // what is in the very first case: an ember flower called one-more-hour, which is just what the third lamp needs
const FLY = 2.4, OPENS = 1.2, WAVE = 24, NEAR = 110;             // seconds, seconds, m/s, how close a thing should be
const DEED = { 'echo-recorded': 'echo', 'cache-open': 'case', catch: 'fish', read: 'words' };
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Gate {
  constructor(game) { this.g = game; this.P = null; this.m = null; this.F = null; this.look = null; this.side = null; this.other = 0; this.in = false; this.shown = 0; this.swing = 0; this.wait = []; this.flash = 0; this.lz = null; this.ghosts = 0; this.tick = 0; this.sp = null; game.bus.on('*', (type, data) => this.heard(type, data)); }
  get doors() { return this.g.count.doors || 0; }
  // a journey that has just begun: nothing but the first door asks for attention
  get quiet() { return !!this.g.count.fresh && this.doors === 0; }
  later(s, f) { this.wait.push({ s, f, P: this.P }); }

  // ---- where it stands
  enter(P) {                                                   // the near parts of a world have been made
    this.leave(); this.P = P; this.m = P.memory.gate || null; if (this.m) this._stand();
  }
  leave() { this.out(false); this.look?.dispose(); this.side?.dispose(); this.look = this.side = null; this.P = this.m = this.F = null; this.wait.length = 0; this.shown = 0; this.lz = null; }
  landed() {
    const g = this.g, P = g.place; if (g.early || !P?.living || !['land', 'dark', 'moon'].includes(P.world.kind)) return; if (this.P !== P) this.enter(P); const f = g.flight;
    if (this.m && (this.m.open || far(this.m.base, f.pos) < 420)) return; const at = this._spot(); if (!at) return; const old = this.m;
    this.m = P.memory.gate = { base: at.base, out: at.out, lamps: old?.lamps || null, burn: old?.burn || [null, null, null], order: old?.order || [], seen: false, open: false, done: false, star: 0, n: old?.n ?? this.doors, extra: [] };
    this._stand(); if (!this.m.lamps) this.m.lamps = this._lamps(); this._provide();
  }
  // in front of the ramp, on the flattest ground there is, looking at the ship
  _spot() {
    const g = this.g, T = this.P.terra, f = g.flight, u = norm(f.pos), foot = g.shipWorld([-7, 0, 3.75]), o = norm(sub(foot, g.shipWorld([0, 0, 3.75]))), x = x3(u, o); let best = null, bs = 1e9; const first = this.doors === 0, hard = this.P.parts.holds?.near?.(foot, 400, []) || [];
    for (let i = 0; i < 90; i++) {
      const a = ((i % 15) - 7) * (i < 45 ? 0.09 : first ? 0.2 : 0.4), d = (first ? 40 : 44) + Math.floor((i % 45) / 15) * 11 + (i >= 45 ? 8 : 0), p = [0, 1, 2].map((k) => foot[k] + (o[k] * Math.cos(a) + x[k] * Math.sin(a)) * d), q = norm(p), h = T.alt(q); if (T.sea !== null && h < T.sea + 0.7) continue; const base = q.map((c) => c * (T.R + h)), F = frame(q, 0), close = hard.some((z) => far(z.pos, base) < z.radius + 14) ? 60 : 0; let lo = h, hi = h;
      for (const [s, c] of [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4], [0, -9], [0, 7]]) { const z = T.alt(norm(toWorld(F, base, [s, 0, c]))); lo = Math.min(lo, z); hi = Math.max(hi, z); } const up = h - (len(foot) - T.R), v = (hi - lo) * 1.6 + Math.abs(a) * (first ? 22 : 5) + d * 0.03 + Math.max(0, -up - 2) * 0.7 + Math.max(0, up - 14) * 0.3 + close; if (v < bs) { bs = v; best = { base, q }; }
    }
    if (!best) return null; const to = sub(foot, best.base), k = dot(to, best.q); return { base: best.base, out: norm(to.map((c, i) => c - best.q[i] * k)) };
  }
  _stand() {
    const g = this.g, m = this.m, y = norm(m.base), k = dot(m.out, y), z = norm(m.out.map((c, i) => c - y[i] * k)); this.F = { x: x3(y, z), y, z }; this.P.planet.keepClear(m.base, 4.5); if (m.n === 0) for (const z of [8, 15, 22, 29]) this.P.planet.keepClear(this._ground([0, 0, z]), 3.6);      /* the first one can be seen from the ramp */ for (const e of m.extra || []) this.P.parts.elsewhere?.add?.(e); if (m.guest) this._invite();
    const L = g.mods.gate; if (L && m.lamps) this._look(); this.shown = m.seen ? 1 : 0; this.swing = m.open ? 1 : 0; if (m.open) this._side();
  }
  _look() { const g = this.g, m = this.m, L = g.mods.gate; if (this.look || !L) return; try { this.look = new L.GateLook({ stage: g.stage, terra: this.P.terra, world: this.P.world }); this._dress(); } catch (e) { console.error('gate:', e); this.look = null; } void m; }
  _dress() { const m = this.m; this.look?.stand({ base: m.base, F: this.F, lamps: m.lamps.map((l, i) => (m.burn[i] ? { kind: l.kind, tone: m.burn[i].tone, want: l.tone } : l)), lit: m.burn.map(Boolean), open: m.open, size: 1 }); const c = this._mix(); if (c) this.look?.mix?.(c); }

  // ---- what it asks for
  _lamps() {
    const g = this.g, k = g.known, met = (x) => !!k[`g${x}`], T = this._life(), n = this.doors, r = new Rng(hash2(this.P.world.seed, 0x6a7e), 'lamps'), can = (x) => x === 'life' ? T !== null : x === 'fish' ? this._shore() !== null : x === 'words' || x === 'sit' ? !!this.P.parts.ruins?.invite || (x === 'sit' ? this._seats() : this._reads()).length > 0 : x === 'note' ? this.P.eco.fauna.some((s) => s.role !== 'stalker' && (s.veil < 0 || g.self.sees(s.veil))) : ['made', 'grow'].includes(x) ? this.P.eco.flora.some((s) => TAKE.has(s.role)) : true;
    const one = (x) => (x === 'life' ? { kind: x, tone: T } : { kind: x }); if (n === 0) return [one('echo'), one('case'), can('life') ? one('life') : one('made')];
    const out = []; const fresh = LATER.find((x) => !met(x) && can(x)); if (fresh) out.push(fresh); const rest = r.shuffle([...FIRST, ...LATER.filter(met)].filter((x) => x !== fresh && can(x))); if (rest.includes('life') && r.chance(0.6)) { rest.splice(rest.indexOf('life'), 1); rest.unshift('life'); } for (const x of rest) if (out.length < 3) out.push(x); while (out.length < 3) out.push('echo'); return out.map(one);
  }
  // a nature whose life here you cannot see, that something you can see here would open; else one you can
  _life() {
    const g = this.g, E = this.P.eco, S = g.self, plants = [...E.flora, ...E.minerals].filter((s) => TAKE.has(s.role) && !s.scenery), tones = [...new Set(plants.filter((s) => s.veil > 0).map((s) => s.veil))]; let open = null; if (this.doors === 0) tones.sort((a, b) => (b === EMBER) - (a === EMBER)); for (const t of tones) { if (S.sees(t)) { open = open ?? t; continue; } if (this._source(t)) return t; } return open;
  }
  // a plant one can see here whose colour is t and that would really do it: tried on a copy of you
  _source(t) {
    const g = this.g, k = `${g.self.rings.length}:${t}`; this._src = this._src?.P === this.P ? this._src : { P: this.P, m: new Map() }; if (this._src.m.has(k)) return this._src.m.get(k); let best = null;
    for (const s of this.P.eco.flora) if (TAKE.has(s.role) && !s.scenery && g.self.sees(s.veil) && ranked(s.chord)[0] === t) { const S = Save.selfFrom(JSON.parse(JSON.stringify(Save.selfTo(g.self)))), it = gather(S, s, this.P.world, {}); S.drink(brew([it])); if (S.sees(t) && (!best || s.role === 'flower')) best = s; }
    this._src.m.set(k, best); return best;
  }
  // things from elsewhere and buried ones, close enough: where there are none, one is
  _provide() {
    const g = this.g, m = this.m, X = this.P.parts.elsewhere; if (!X?.add) return; const T = this.P.terra, first = m.n === 0, F = this.F; m.extra = [];
    m.lamps.forEach((l, i) => {
      if (m.burn[i] || (l.kind !== 'echo' && l.kind !== 'case')) return; const type = l.kind === 'case' ? 'cache' : 'echo'; const D = len(sub(g.shipWorld([-7, 0, 3.75]), m.base)), spots = first ? (type === 'echo' ? [[6, 0, D - 19], [27, 0, 8]] : [[-21, 0, D - 34]]) : type === 'echo' ? [[-30, 0, 30], [48, 0, -16]] : [[44, 0, 26]];
      if (!first && X.all(m.base, NEAR).some((s) => s.type === type)) return; const hard = this.P.parts.holds?.near?.(m.base, 500, []) || []; spots.forEach((p0, j) => { const at = (p) => norm(toWorld(F, m.base, p)), inside = (q) => hard.some((z) => far(z.pos, q.map((c) => c * (T.R + T.alt(q)))) < z.radius + 6), p = first ? p0 : [p0, [-p0[0], 0, p0[2]], [p0[0], 0, -p0[2]], [-p0[0], 0, -p0[2]]].find((x) => !inside(at(x))) || p0, q = at(p); if (T.sea !== null && type === 'cache' && T.alt(q) < T.sea) return; m.extra.push({ id: `G${type[0]}${j}${m.base[0] | 0}`, type, dir: q, seed: first && type === 'cache' && g.count.fresh ? HOUR : hash3(this.P.world.seed, m.base[1] | 0, i * 7 + j), form: first && type === 'echo' ? ['dish', 'mast'][j] : null }); });
    }); for (const e of m.extra) X.add(e); this._invite();
  }
  // words to read and somewhere to sit: if nobody left any near here, somebody did after all
  _invite() {
    const m = this.m, R = this.P.parts.ruins; this.guest = null; if (!R?.invite) return; if (m.guest) { this.guest = R.invite(m.guest); return; } const need = m.lamps.some((l, i) => !m.burn[i] && (l.kind === 'words' ? !this._reads().length : l.kind === 'sit' && !this._seats().length)); if (!need) return;
    for (const [x, z] of [[95, 40], [-95, 45], [70, -70], [-75, -70], [0, -120], [150, 0], [-150, 0]]) { const e = { id: `Gw${m.base[0] | 0}`, dir: norm(toWorld(this.F, m.base, [x, 0, z])), seed: hash3(this.P.world.seed, m.base[2] | 0, 11) }, p = R.invite(e); if (p) { m.guest = e; this.guest = p; return; } }
  }

  // ---- where such things are: at most two for a lamp, of different colours: { pos, color, tone, what }
  _reads() { const R = this.P.parts.ruins, done = this._read || (this._read = new Set(this.g.ledger.events.filter((e) => e.type === 'read').map((e) => e.id))); return (R?.near?.(this.m?.base || this.g.flight.pos, 420) || []).filter((r) => !r.seat && (r.read || r.lines) && !done.has(r.id)); }
  _seats() { const p = this.m?.base || this.g.flight.pos, R = this.P.parts; return [...(R.ruins?.near?.(p, 420) || []), ...(R.marks?.near?.(p, 420) || [])].filter((r) => r.seat); }
  _shore() { const T = this.P.terra; if (T.sea === null) return null; const p = this.m?.base || this.g.flight.pos, y = norm(p), F = frame(y, 0); for (let d = 20; d < 420; d += 20) for (let i = 0; i < 12; i++) { const a = i * 0.5236 + d, q = norm(toWorld(F, p, [Math.sin(a) * d, 0, Math.cos(a) * d])), h = T.alt(q); if (h < T.sea - 0.6) { let lo = 0, hi = d; for (let j = 0; j < 9; j++) { const e = (lo + hi) / 2, u = norm(toWorld(F, p, [Math.sin(a) * e, 0, Math.cos(a) * e])); if (T.alt(u) < T.sea + 0.12) hi = e; else lo = e; } const u = norm(toWorld(F, p, [Math.sin(a) * lo, 0, Math.cos(a) * lo])); return u.map((c) => c * (T.R + Math.max(T.sea, T.alt(u)))); } } return null; }      // the bank, not the deep
  _find(p, r, test) { return this.P.planet.find?.(p, r, (s) => TAKE.has(s.role) && !s.scenery && test(s)) || null; }
  ways(i, p) {
    const g = this.g, P = this.P, l = this.m.lamps[i], S = g.self, X = P.parts.elsewhere, two = (L, tone) => { const a = L[0]; if (!a) return []; const b = L.find((x) => tone(x) !== tone(a)); return b ? [a, b] : [a]; }, ship = () => [{ pos: g.shipWorld([-7.4, 0, 3.75]), tone: l.tone ?? 2, what: 'ship' }], plant = (h, what = 'plant') => h && { pos: h.pos.slice(), tone: h.spec.veil >= 0 && !S.sees(h.spec.veil) ? h.spec.veil : ranked(h.spec.chord)[0], what };
    let L = []; switch (l.kind) {
      case 'echo': L = two((X?.all(p, 230) || []).filter((s) => s.type === 'echo' && !s.kept), (s) => s.tone).map((s) => ({ pos: s.pos, tone: s.tone, what: 'echo', id: s.id })); break;
      case 'case': L = (X?.all(p, 230) || []).filter((s) => s.type === 'cache' && !s.done && !s.rise).slice(0, 1).map((s) => ({ pos: s.pos, what: 'case', id: s.id })); break;
      case 'life': {
        const t = l.tone, h = this._find(p, 160, (s) => s.veil === t); if (S.sees(t)) { L = [plant(h)]; break; } const src = this._source(t), have = g.satchel.some((x) => x.kind !== 'water' && x.tone === t); if (have) { L = ship(); break; }
        if (h && !this.m.met) { L = [{ ...plant(h, 'ghost'), tone: t }]; break; } L = [plant(src && this._find(p, 200, (s) => s.id === src.id) || this._find(p, 200, (s) => S.sees(s.veil) && ranked(s.chord)[0] === t), 'source')]; break;
      }
      case 'made': if (g.satchel.filter((x) => x.kind !== 'water').reduce((n, x) => n + x.count, 0) > 1) { L = ship(); break; } { const a = this._find(p, 120, (s) => S.sees(s.veil)), t = a && ranked(a.spec.chord)[0], b = a && this._find(p, 160, (s) => S.sees(s.veil) && ranked(s.chord)[0] !== t); L = [plant(a), plant(b)]; } break;
      case 'grow': { const now = P.memory.planted.filter((e) => far(e.pos, p) < 300).sort((a, b) => (b.grown ? 1 : 0) - (a.grown ? 1 : 0)); if (now.length) L = now.slice(0, 1).map((e) => ({ pos: e.pos, tone: ranked(e.spec.chord)[0], what: 'grown' })); else if (!g.satchel.some((x) => TAKE.has(x.kind))) L = [plant(this._find(p, 120, (s) => S.sees(s.veil)))]; } break;
      case 'note': L = two((P.parts.herd?.near?.(p, 260) || []).filter((b) => b.spec.role !== 'stalker' && !b.rung && !(b.spec.size > 15)).sort((a, b) => far(a.pos, p) - far(b.pos, p)), (b) => ranked(b.spec.chord)[0]).map((b) => ({ pos: b.pos.slice(), tone: ranked(b.spec.chord)[0], what: 'being' })); break;
      case 'fish': { const q = this._shore(); if (q) L = [{ pos: q, what: 'water' }]; } break;
      case 'words': L = this._reads().sort((a, b) => far(a.pos, p) - far(b.pos, p)).slice(0, 1).map((r) => ({ pos: r.pos, what: 'words' })); if (!L.length && this.guest) L = [{ pos: this.guest, what: 'words' }]; break;
      case 'sit': L = this._seats().sort((a, b) => far(a.pos, p) - far(b.pos, p)).slice(0, 1).map((r) => ({ pos: r.pos, what: 'seat' })); if (!L.length && this.guest) L = [{ pos: this.guest, what: 'seat' }]; break;
    }
    return L.filter(Boolean).map((x) => ({ ...x, lamp: i, color: colorOf({ kind: l.kind, tone: x.tone }) }));
  }

  // ---- the fork rung outward: here it is, and there is what it wants
  ring(p) {
    const g = this.g, m = this.m; if (!m || this.in || !this.P) return null; const d = far(m.base, p); if (d > 900) return null; this.rang = g.t;
    this.flash = 9; if (!m.seen) { m.seen = true; this.shown = 0; this.lag = Math.min(4, d / WAVE); this.later(this.lag, () => { g.bus.emit('gate-seen', { pos: m.base, first: this.doors === 0 }); for (const x of (m.due || []).splice(0)) this.earn(x.kind, x, x.from); g.save(); }); }
    if (m.open) { const H = this.P.parts.holds, h = m.done && (H?.nearest?.(p) || null); if (!h || h.taken || H.button?.(h)?.taken) return null; const w = [{ pos: h.pos, tone: h.tone, what: 'hold', color: toneColor(h.tone) }]; this.look?.threads?.(p, w, 14); return (this.goals = w); }      /* the door is done with: the ring leads to what is hard here */
    const out = []; m.lamps.forEach((l, i) => { if (!m.burn[i]) out.push(...this.ways(i, p)); }); this.goals = out; if (out.length) this.look?.threads?.(p, out.slice(0, 6), 14);
    const G = m.lamps.some((l, i) => l.kind === 'life' && !m.burn[i] && !g.self.sees(l.tone)) || !this.quiet; if (G && this.P.planet.ghosts) { const only = this.quiet ? [m.lamps.find((l) => l.kind === 'life')?.tone].filter((t) => t !== undefined) : null; this.P.planet.ghosts(p, 62, 16, only); this.ghosts = 16; g.bus.emit('ghosts', { pos: p.slice(), tones: [...new Set(this.P.eco.flora.filter((s) => s.veil >= 0 && !g.self.sees(s.veil)).map((s) => s.veil))] }); }
    return out;
  }
  // something here that is not yet a hint of itself: the first step outside on any world
  feels(p) { const m = this.m; return !!m && !m.seen && far(m.base, p) < 120; }
  // where an animal that likes you would lead you
  goal(p) { const m = this.m; if (m?.seen && !m.open) for (let i = 0; i < 3; i++) if (!m.burn[i] && ['echo', 'case', 'words', 'sit'].includes(m.lamps[i].kind)) { const w = this.ways(i, p)[0]; if (w) return w.pos; } const s = this.P?.parts.elsewhere?.all?.(p, 200).find((x) => !x.kept && !x.done && x.on < 0.3); return s ? s.pos : null; }

  // ---- what lights a lamp
  heard(type, d) {
    const g = this.g; if (!this.m || !g.started) return; if (type === 'read') { this._read?.add(d.remainder?.id); if (d.letter) return; } const at = g.acts.last || g.walker.pos;
    if (type === 'gather') { const it = d.item, x = { tone: it.tone, chord: it.chord, seed: it.seed }; if (d.spec?.planted) this.earn('grow', x, at); if (it.kind === 'note') this.earn('note', x, at); else if (it.veil > 0 && TAKE.has(it.kind) && it.from?.n === this.P.world.n) this.earn('life', { ...x, veil: it.veil }, at); return; }
    if (type === 'drink') { if ((d.brew.parts?.length || 0) > 1) this.earn('made', { tone: d.brew.tone, chord: d.brew.chord, seed: d.brew.seed }, g.mode === 'foot' ? g.walker.pos : g.flight.pos); return; }
    if (type === 'veil') { if (d.open && this.m.lamps.some((l, i) => l.kind === 'life' && l.tone === d.tone && !this.m.burn[i])) { this.brim = { tone: d.tone, s: 1.2 }; if (g.walker.inside && this.quiet) this.later(5, () => { if (this.brim) g.face.tell('Something grew out there because of you. Go and look.'); }); } return; }      /* it grew because of you: that is the deed */
    if (type === 'sit') { if (d.on && d.where === 'seat') this.earn('sit', this._of(this.P.world.chord, 5), at); return; } const kind = DEED[type]; if (!kind) return;
    const e = d.echo, it = d.item; this.earn(kind, e ? { tone: e.tone, chord: e.chord, seed: e.seed } : it ? { tone: it.tone, chord: it.chord, seed: it.seed } : this._of(null, Math.abs(Math.round((d.remainder?.pos?.[0] || 1) * 7))), at);
  }
  _of(chord, n) { const h = hash3(this.P.world.seed, n, 3), t = chord ? ranked(chord)[h % Math.min(3, ranked(chord).length)] : h % 8; return { tone: t, chord: pure(t), seed: h }; }
  earn(kind, x, from) {
    const g = this.g, m = this.m, P = this.P; g.known[`g${kind}`] = 1; if (!m || m.open) return; const i = m.lamps.findIndex((l, j) => !m.burn[j] && l.kind === kind && (kind !== 'life' || l.tone === x.veil)); if (i < 0) return;
    if (!m.seen) { (m.due = m.due || []).push({ kind, ...x, from: from.slice() }); return; }
    m.burn[i] = { kind, tone: x.tone, chord: x.chord, seed: x.seed }; m.order.push(i); const n = m.order.length, tone = x.tone; this.flash = 12; this.look?.fly?.(i, from.slice(), tone); g.bus.emit('gate-lamp', { i, n, kind, tone, from: from.slice(), pos: m.base }); (this.flying = this.flying || new Set()).add(i);
    this.later(FLY, () => { this.flying.delete(i); this.look?.set?.(i, tone); this.look?.mix?.(this._mix()); g.bus.emit('gate-lit', { i, n, tone, pos: m.base }); if (n === 3) { g.bus.emit('gate-open', { pos: m.base }); { const X = this.P.parts.singular; if (X?.left) X.visit?.(m.base); } this.later(OPENS, () => { m.open = true; g.count.doors = this.doors + 1; this._side(); g.save(); }); } }); g.save(); void P;
  }
  // somebody knocks: it shows once more what it wants, and where that is
  knock() { const g = this.g, n = 3 - this.m.order.length; g.bus.emit('gate-knock', { pos: this.m.base, left: n }); this.ring(g.walker.pos); g.face.tell(n === 3 ? 'Three lamps, all dark. The lights go to what they want.' : n === 2 ? 'Two lamps are still dark.' : 'One lamp is still dark.'); }
  // the three things worked into each other, in their order
  key() { const m = this.m, L = m.order.map((i) => m.burn[i]).filter(Boolean); if (!L.length) return null; let e = { seed: L[0].seed, chord: L[0].chord }; for (const x of L.slice(1)) e = cross(e, x, 0.45, 0.8, 1.2); return e; }
  _mix() { const k = this.key(); if (!k) return null; const c = [0, 0, 0]; k.chord.forEach((v, t) => { for (let i = 0; i < 3; i++) c[i] += TINT[t][i] * v * v; }); const s = Math.max(...c) || 1; return c.map((v) => v / s * 0.85); }

  // ---- behind it
  _side() {
    const g = this.g, O = g.mods.otherside, m = this.m, k = this.key(); if (!O || this.side || !k) return; try { this.side = new O.OtherSide({ stage: g.stage, terra: this.P.terra, world: this.P.world, self: g.self, bus: g.bus, planet: this.P.planet, base: m.base, F: this.F, seed: hash2(k.seed, this.P.world.seed), chord: k.chord, taken: m.done }); const h = this.side.heart; if (h?.pos) this.look?.toward?.(h.pos); } catch (e) { console.error('otherside:', e); }
  }
  cross(inn) { const g = this.g; if (this.in === inn) return; this.in = inn; if (inn) this.gone = 0; g.face.finds = null; g.bus.emit('gate-cross', { in: inn, pos: this.m.base }); if (!inn && this.owed) this._back(); }
  out(tell = true) { if (!this.in) return; if (tell) this.cross(false); else { this.in = false; this.other = 0; this.owed = null; } }
  get heart() { const h = this.in && this.other > 0.6 && !this.m.done ? this.side?.heart : null; return h && !h.taken ? h : null; }
  take(clean) {
    const g = this.g, m = this.m, h = this.side.heart, w = this.P.world, seed = hash2(this.key().seed, g.self.seed), spec = { id: seed, seed, chord: h.chord, veil: -1, answer: true, role: 'answer' }, item = g.acts.make(spec, clean, 'answer'); this.side.take(); m.done = true; g.acts.gain(item, spec); g.ledger.add({ type: 'found', n: w.n, seed: item.seed }); g.bus.emit('found', { item, world: w });
    m.star = this._star(); const page = g.letter = (g.letter || 0) + 1, k = this.key(); g.path.push({ n: w.n, sun: w.sun, moonOf: w.moonOf || 0, star: m.star, chord: k.chord.map((x) => Math.round(x * 1000) / 1000), tone: ranked(k.chord)[0], t: Math.round(Date.now() / 1000) }); if (m.star) g.toCourse = m.star; this.owed = { page, s: 0 }; g.save();
  }
  // taken. Nobody is thrown out: the door stands open behind you, and lights go back to it. Whoever stays long enough is let out
  _after(dt) {
    const O = this.owed, g = this.g, s = O.s; O.s += dt; if (s < 3 && O.s >= 3 || O.s > 3 && Math.floor(s / 14) !== Math.floor(O.s / 14)) this.look?.threads?.(g.walker.pos, [{ pos: this._ground([0, 0, -1.5]), color: this._mix() || toneColor(0), what: 'door' }], 14);
    if (s < 4 && O.s >= 4) g.face.hint('back'); if (s < 100 && O.s >= 100) { this.fade = 1; this.later(0.9, () => { this.other = 0; g.walker.place(this._ground([0.9, 0, 5.2]), g.face.vec(this.F.z), g.env); g.eye.fresh = true; this.fade = -1; this.cross(false); }); }
  }
  _back() {
    const g = this.g, m = this.m, w = this.P.world, page = this.owed.page; this.owed = null;
    this.later(1.6, () => { g.home.bulbs?.(); if (m.star) this.pointed = 26; g.bus.emit('gate-done', { world: w, star: m.star, page, tone: ranked(this.key().chord)[0], dir: m.star ? norm(g.deep.toward(m.star)) : null }); g.face.page(page); g.save(); });
    this.later(32, () => g.acts.pairs());
  }
  _ground(p) { const T = this.P.terra, q = norm(toWorld(this.F, this.m.base, p)); return q.map((c) => c * (T.R + T.alt(q))); }
  // a sun of the door's colour, near, above the hills if there is one, with ground to stand on, not seen yet
  _star() {
    const g = this.g, here = g.sys?.p; if (!here) return 0; const want = ranked(this.key().chord), P = Num.place(here), seen = new Set(Object.values(g.worlds).filter((w) => w.visits || w.seen).map((w) => w.sun)), up = norm(g.walker.pos), E = g.stage.eye; const L = [], key = this.key().seed;      /* the same three in another order lean toward another one */
    for (const r of [16, 34, 60]) { for (const s of Num.sunsNear(P[0], P[1], P[2], r, 400)) { if (s.n === here || s.n < 3 || seen.has(s.n) || L.some((x) => x.n === s.n)) continue; const t = ((s.n % 16) - 1) >> 1, d = g.deep.distTo(s.n), a = dot(norm(sub(g.deep.toward(s.n), E)), up); L.push({ n: s.n, v: (t === want[0] ? 0 : t === want[1] ? 14 : 60) + d * 0.6 + (a > 0.3 ? 0 : 9) + unit(hash2(key, s.n)) * 16 }); } if (L.filter((x) => x.v < 40).length > 3) break; }
    L.sort((a, b) => a.v - b.v); for (const x of L.slice(0, 24)) if (makeSystem(x.n).bodies.some((b) => b.world.kind === 'land')) return x.n; return L[0]?.n || 0;
  }

  // ---- what can be touched here because of it
  // nothing else can be touched until the fork has been rung for the first time
  get hush() { return this.quiet && !this.m?.seen; }
  targets(add) { const h = this.heart; if (h) add({ type: 'grown', pos: h.pos, reach: 4, kin: 0.9, weight: 1.7, bias: 1.5, spec: { id: 1, seed: 1, chord: h.chord, veil: -1, answer: true, role: 'answer' } }); else if (this.m && !this.m.open && this.m.seen && this.m.order.length < 3 && !this.in && this.shown > 0.9) { const p = this._ground([0, 0, 0.7]), y = this.F.y; add({ type: 'gate', pos: p.map((c, i) => c + y[i] * 1.5), reach: 4.2, bias: 0.6, name: 'It is shut', verb: 'knock' }); }
    if (!h && this.ghosts > 0 && !this.in) { if ((this.tick & 7) === 0 || !this._gh) this._gh = this.P.planet.find?.(this.g.walker.pos, 4, (s) => TAKE.has(s.role) && !s.scenery && s.veil >= 0 && !this.g.self.sees(s.veil)) || { none: true }; const x = this._gh; if (!x.none) add({ type: 'ghost', pos: x.pos, reach: 5, spec: x.spec, bias: 0.3 }); } }

  // ---- every frame
  update(dt, t) {
    const g = this.g, P = g.place; this.tick++; if (this.P && (this.P !== P || !P?.living)) this.leave(); if (!this.P && P?.living && P.memory.gate) this.enter(P); if (g.started && !this.m && P?.living && g.flight.landed && this._tried !== P && !g.first?.on) { this._tried = P; this.landed(); }      /* a journey from before there were doors */
    for (const w of this.wait) w.s -= dt; for (let i = 0; i < this.wait.length;) { const w = this.wait[i]; if (w.s <= 0) { this.wait.splice(i, 1); if (w.P === this.P) w.f(); } else i++; }
    const L = g.pipe.look, k = smooth(0, 1, this.other); if (L.uOther && L.uOther.value !== k) L.uOther.value = k; if (this.fade) { L.uFade.value = clamp(L.uFade.value + dt * (this.fade > 0 ? 1.4 : -0.8), 0, 0.98); if (this.fade < 0 && L.uFade.value <= 0) this.fade = 0; }
    if (!this.m) { this.other = damp(this.other, 0, 5, dt); if (this.other < 0.004) this.other = 0; return; } const m = this.m, w = g.walker, on = g.mode === 'foot', p = on ? w.pos : g.flight.pos, d = far(p, m.base); if (!this.look && m.lamps) this._look();
    if (this.brim && on && !w.inside && !this.in && !g.scene && (this.brim.s -= dt) <= 0) { const t = this.brim.tone, h = this._find(w.pos, 90, (s) => s.veil === t), at = h?.pos || w.pos; this.brim = null; this.earn('life', { tone: t, veil: t, chord: h ? h.spec.chord : pure(t), seed: h ? h.spec.id : this.P.world.seed ^ t }, at); }
    if (this.owed) this._after(dt); { const X = this.P?.parts.elsewhere; if (X) X.patient = this.quiet; }
    if (this.flash > 0) this.flash -= dt; if (this.ghosts > 0) { this.ghosts -= dt; const x = this._gh; if (x && !x.none && far(x.pos, p) < 6) m.met = 1; } if (this.lag > 0) this.lag -= dt; else if (m.seen) this.shown = Math.min(1, this.shown + dt / 1.8); this.swing = damp(this.swing, m.open ? 1 : 0, 1.1, dt);
    // through it: from one side to the other between the posts
    if (on && m.open && this.swing > 0.6) { const q = toLocal(this.F, m.base, p, this._q || (this._q = [0, 0, 0])), W = this.look?.half || 1.15, was = this.lz; this.lz = q[2]; if (was !== null && Math.abs(q[0]) < W && q[1] > -1.5 && q[1] < 4.5 && Math.abs(was - q[2]) < 2) { if (was > 0 && q[2] <= 0) this.cross(true); else if (was <= 0 && q[2] > 0 && this.in) this.cross(false); } } else this.lz = null;
    if (this.in && (!on || w.inside || d > 135)) this.cross(false); this.other = clamp(this.other + (this.in ? dt : -dt) / 0.7, 0, 1); if (this.side) this.side.update(dt, t, g.person(), k);
    if (this.look) { const o = this._o || (this._o = {}); o.shown = d < 2500 ? smooth(0, 1, this.shown) : 0; o.open = this.swing; o.other = k; o.day = g.sky.clock.day01; this.look.update(dt, t, g.person(), o); if ((this.tick & 31) === 0) this.look.beam?.(m.seen && !m.done ? smooth(65, 500, d) : 0); }
    if (this.pointed > 0) { this.pointed -= dt; if ((this.tick & 15) === 0) this.look?.point?.(this.pointed > 1 && m.star ? norm(sub(g.deep.toward(m.star), g.stage.eye)) : null); }
  }
  get light() { return this.in ? this.side?.light : this.look?.light; }
  // solid: its posts. For WorldEnv.things()
  push(p, r) { const S = this.look?.solids; if (!S || !this.m?.seen || this.shown < 0.5) return; const q = toLocal(this.F, this.m.base, p, this._pq || (this._pq = [0, 0, 0])); if (Math.hypot(q[0], q[2]) > 8 || q[1] > 7) return; let hit = false; for (const s of S) { if (s.leaf && this.swing > 0.3) continue; const hx = (s.w || 0.6) / 2 + r, hz = (s.d || 0.6) / 2 + r, x = q[0] - s.x, z = q[2] - s.z; if (Math.abs(x) >= hx || Math.abs(z) >= hz) continue; hit = true; if (hx - Math.abs(x) < hz - Math.abs(z)) q[0] = s.x + Math.sign(x || 1) * hx; else q[2] = s.z + Math.sign(z || 1) * hz; } if ((!this.m.open || this.swing <= 0.6) && Math.abs(q[2]) < 0.3 + r && Math.abs(q[0]) < 1.4) { q[2] = (Math.sign(q[2]) || 1) * (0.3 + r); hit = true; } if (hit) toWorld(this.F, this.m.base, q, p); }
  // how much of the way from a to b is free: for the eye behind you
  sight(a, b) {
    if (!this.m?.seen || this.shown < 0.5 || !this.F) return 1; const p = toLocal(this.F, this.m.base, a, this._sa || (this._sa = [0, 0, 0])), q = toLocal(this.F, this.m.base, b, this._sb || (this._sb = [0, 0, 0])); if (p[2] * q[2] > 0 || Math.abs(p[2] - q[2]) < 0.01) return 1;
    const t = p[2] / (p[2] - q[2]), x = Math.abs(p[0] + (q[0] - p[0]) * t), y = p[1] + (q[1] - p[1]) * t; if (x > 1.8 || y > 6.4 || (this.m.open && this.swing > 0.6 && x < (this.look?.half || 1.15) - 0.05 && y < 4.1)) return 1; return clamp(t - 0.45 / Math.abs(p[2] - q[2]), 0.1, 1);
  }
  // the small sign at the foot of the glass
  hud(dt) { const m = this.m, g = this.g; if (!m?.lamps || !m.seen || this.shown < 0.9 && !this._ha) return null; const near = g.mode === 'foot' && !g.walker.inside && !this.in && !m.done, want = near && (this.quiet || this.flash > 0 || g.input.down.has('sense') || (!m.open && far(g.walker.pos, m.base) < 26)) ? 1 : 0, a = this._ha = damp(this._ha || 0, want, 4, dt); if (a < 0.02) return null; const o = this._h || (this._h = { lamps: [], lit: [], open: false, a: 0 }); for (let i = 0; i < 3; i++) { const lit = m.burn[i] && !this.flying?.has(i); o.lit[i] = !!lit; o.lamps[i] = lit ? m.burn[i] : m.lamps[i]; } o.open = m.open; o.a = a; return o; }
}
