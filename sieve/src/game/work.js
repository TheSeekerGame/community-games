// Taking things from a world and making things of them: the cutter and its beam, the scanner, the pieces that come of it,
// and the analyser aboard. The rules are in src/craft; this is where they meet the ground, the body and the keys.
//
//   early                       true until the scanner can see further than this dimension: doors, ringing and brews are not there yet
//   targets(pos, reach, add)    what can be picked, cut or scanned, for place.targets
//   use(T)                      E on one of them        update(dt, t) -> true while it keeps the hands busy
//   scan()                      F: a wave runs out, and what can be taken near by shows its mark
//   hud(state)                  the signs: mark, found, plan          bench() opens the analyser
import { NOW, GROUPS, groupOf, whereOf, tells } from '../craft/uses.js';
import { refine, canRefine, NEEDS, ADDS } from '../craft/refine.js';
import { scrapItem } from '../craft/scrap.js';
import { askOf, fitsAsk, giftOf, pick } from '../craft/asks.js';
import { perks, matterOf } from '../craft/finds.js';
import { whereIs, PLACE } from '../craft/grades.js';
import { cavernAll } from '../caves/species.js';
import { START } from './home-sun.js';
import { Craft, fits } from '../craft/bench.js';
import { Potions } from './potions.js';
import { Cutting } from './cutting.js';
import { wayOf, SURE } from '../craft/cut.js';
import { PLANS } from '../craft/plans.js';
import { bandOf, kindOf, lootOf, propsOf, tintOf, word } from '../craft/matter.js';
import { clamp, damp, norm, len, dot, cross } from '../core/math.js';
import { hash3, hash2, unit } from '../core/hash.js';
import { ranked } from '../essence/essence.js';

const REACH = 3.4, SEE = 13, HARD = new Set(['tree', 'giant', 'stone', 'crystal']);      // how far the beam goes, how close a creature must be
const FAR_METAL = 150, LONG = 9, RINGS = 38;                                    // seconds a mark stays after a scan; how fast the wave runs, m/s
const PLAIN = new Set(['wood', 'heart', 'stone', 'metal', 'crystal', 'fibre']);      // said beside the name of the kind it came from
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export class Work {
  constructor(game, saved) { this.g = game; game.potions = new Potions(game, saved?.potions); this.C = new Craft(saved); this.on = null; this.half = new Map(); this.cutting = new Cutting(this); this.found = []; this.view = null; this.late = []; this.glint = 0; this.changed = true; this.apply(); if (this.early) this._oneBag(); }
  // what an older journey kept in the storage of the ship is carried too
  _oneBag() { const g = this.g; for (const it of g.shelf?.splice(0) || []) { const same = g.satchel.find((x) => x.kind === it.kind && (x.species ?? x.seed) === (it.species ?? it.seed)); if (same) same.count = (same.count || 1) + (it.count || 1); else g.satchel.push(it); } }
  get simple() { return this.g.ui?.settings?.mining === 'simple'; }
  get early() { return this.C.stat('scanner', 'level', 1) < 4; }
  save() { return { ...this.C.save(), potions: this.g.potions.save() }; }
  get band() { return Math.min(12, this.C.stat('cutter', 'band', 1) + this.fed.band); }
  // everything one has, here and in the storage, a heap for each kind: for the signs, which only look
  get all() { const M = new Map(); for (const x of [...this.g.satchel, ...this.g.shelf, ...this._boxes().flat()]) { const k = `${x.kind}${x.species ?? x.seed}`, o = M.get(k); if (o) o.count += x.count || 1; else M.set(k, { ...x, count: x.count || 1 }); } return [...M.values()]; }
  // a thing made is a thing one has: what it does to the body
  apply() { const w = this.g.walker, C = this.C, m = this.fed = this.g.potions.E, K = this.perk = perks(this.g.known?.keep); if (w) w.gear = { leap: C.stat('boots', 'leap', 1) * m.leap, pace: C.stat('boots', 'pace', 1) * m.pace * K.pace, glide: C.stat('wing', 'glide', 0), swim: m.swim * K.swim, tow: C.stat('scooter', 'swim', 1) }; const f = this.g.flight; if (f) { f.fast = C.stat('drive', 'speed', 1); f.jet = C.stat('jets', 'jet', 1); } this.g.ship?.fit?.(C.gear); this.g.ship?.simple?.(this.early); this.lamp = C.stat('lamp', 'light', 1); this.view?.setTool?.(C.gear.cutter); this.changed = true; }
  enter(P) { this.leave(); const M = this.g.mods.cutview; if (!M) return; try { this.view = new M.CutView({ stage: this.g.stage, bus: this.g.bus, planet: P.planet, body: this.g.body3 }); this.view.setTool(this.C.gear.cutter); } catch (e) { console.error('cutter:', e); this.view = null; } }
  leave() { this.stop(); this.view?.dispose(); this.view = null; this.half.clear(); this.cutting.clear(); this.found.length = 0; this.late.length = 0; }

  // ---- what is in reach
  targets(pos, reach, add, all = true) {
    const g = this.g, P = g.place, u = norm(pos), H = this._h || (this._h = []);
    if (all) for (const h of P.planet.near(pos, reach, P.hits)) if (h.spec.role !== 'crystal') add({ type: 'plant', pos: h.pos, reach: reach + 0.4, spec: h.spec, hit: h });
    for (const h of P.planet.near(pos, REACH, H, 'cut')) { const R = Math.max(0.12, (h.sp.radius || 0.3) * h.scale), tall = (h.sp.height || h.spec.size) * h.scale, y = clamp(tall * 0.55, 0.15, 1.35), to = [0, 1, 2].map((i) => pos[i] - h.pos[i]), k = dot(to, u), f = norm(to.map((c, i) => c - u[i] * k)); add({ type: 'cut', pos: h.pos.map((c, i) => c + u[i] * y + f[i] * Math.min(R, 2) * 0.8), reach: REACH + 1.4, spec: h.spec, hit: h, band: bandOf(h.spec), R, tall, bias: h.spec.role === 'tree' ? 0.1 : 0.2 }); }
    if (all) for (const b of P.parts.herd?.near?.(pos, SEE) || []) if (b.spec && b.pos && !this.C.known[`b${b.spec.id}`]) add({ type: 'life', pos: b.pos, reach: SEE + (b.spec.size || 1), spec: b.spec, being: b, bias: 0.045 * far(b.pos, pos) + 0.28 * far(b.pos, pos) - 0.6 });
  }
  use(T) {
    if (T.type === 'plant') return this.pick(T); if (T.type === 'life') { this.on = { T, k: 0, what: 'life' }; this.view?.setTool?.(this.C.gear.scanner); return; } const tool = this.band, id = T.hit.id; this.on = { T, what: 'cut', k: this.half.get(id) || 0, good: 0, all: 0, dull: T.band > tool, simple: this.way(T) !== 'near' || !this.cutting.free, sure: this.way(T) === 'sure', seed: hash2(T.spec.id, T.hit.i + 7), t: 0, next: 0, seam: null };
    if (!this.on.dull) { if (!this.on.simple) this.cutting.start(this.on); this.g.bus.emit('cut-start', { pos: T.pos, spec: T.spec, band: T.band, tool }); }
  }
  // how it is cut. '': from where one stands, below; near: game/cutting.js; sure: the cutter has outgrown it, so it comes apart clean anyway
  way(T) { return this.simple ? '' : wayOf(T.spec, T.tall, T.band, this.band, this.C.basic); }
  // seconds of beam a thing takes, at a middling hand with the first cutter
  need(T) { return (T.spec.role === 'stone' && T.spec.loose ? 0.9 : 1.5) + 0.7 * Math.min(4, T.band) + 0.25 * Math.max(0, T.band - 4) + (T.spec.role === 'giant' ? 6 : Math.min(2, T.tall * 0.05)); }
  // with the glove, all of its kind that stand about it come along
  pick(T) { const g = this.g; let n = lootOf(T.spec); const R = this.C.stat('glove', 'pick', 0), more = R ? g.place.planet.near(T.hit.pos, R, []).filter((h) => h.id !== T.hit.id && h.spec.id === T.spec.id && !g.place.planet.taken.has(h.id)).slice(0, 14) : []; this.take(T); this.view?.pick?.(T.hit); more.forEach((h, i) => { n += lootOf(h.spec); this.take({ hit: h }); if (i < 5) this.view?.pick?.(h); }); g.acts.act('reach', 0.8); g.bus.emit('picked', { pos: T.pos, item: this.gain(T.spec, n, 0.35) }); }
  take(T) { if (T.hit.find) return this.g.hunt.cut(T); const P = this.g.place, m = P.memory; P.planet.take(T.hit); m.taken.push(T.hit.id); if (m.taken.length > 3000) m.taken.shift(); }
  stop(done = false) { const o = this.on; if (!o) return; this.on = null; this.cutting.stop(done); if (o.what === 'cut') { if (!o.dull) { this.half.set(o.T.hit.id, done ? 0 : o.k); this.g.bus.emit('cut-stop', { done }); } this.view?.beam?.(null); } else this.view?.setTool?.(this.C.gear.cutter); if (this.g.acts.gesture?.name === 'cut') this.g.acts.gesture = null; }

  update(dt, t) {
    const g = this.g, w = g.walker, I = g.input; for (let i = this.late.length - 1; i >= 0; i--) if ((this.late[i].s -= dt) <= 0) this.late.splice(i, 1)[0].f(); this.scanned(dt); this.cutting.rest(dt); const o = this.on, out = g.mode === 'foot' && !w.inside; this.view?.show?.(out && (!!o || !!g.sword?.out)); if (out && this.view) this.view.update(dt, t, g.person());
    if (!o) return false; if (!out || I.let('use') || !I.down.has('use')) { this.stop(); return true; } g.acts.lookAt = o.T.pos; const G = g.acts.gesture; if (!G || G.name !== 'cut') g.acts.act('cut', 3); g.acts.gesture.t = 0.4; return o.what === 'life' ? this._life(o, dt) : this._cut(o, dt);
  }
  // Large and rare things from close up, along lines: game/cutting.js. Everything else (and everything, if the settings say so) below: the beam goes where one looks; the seam wanders,
  // slowly, over what is being cut. What is too hard throws the beam back in both
  _cut(o, dt) {
    if (!o.dull && !o.simple) { const r = this.cutting.update(dt, o); if (r) this._done(o, r); else if (this.on) this.half.set(o.T.hit.id, o.k = this.cutting.on.c.k); return true; }
    const g = this.g, w = g.walker, T = o.T, h = T.hit, u = norm(h.pos), E = g.stage.eye, L = g._look, C = this.C, tool = this.band; const to = [0, 1, 2].map((i) => w.pos[i] - h.pos[i]), up = dot(to, u), flat = to.map((c, i) => c - u[i] * up), d = len(flat); if (d - Math.min(T.R, 40) > REACH + 1.2) { this.stop(); return true; } const f = flat.map((c) => c / (d || 1)), side = cross(u, f);
    const lo = 0.12, hi = clamp(T.tall * 0.85, 0.25, 2.3), wide = Math.min(T.R * 0.62, 1.1), front = Math.min(T.R, d - 0.3); let ax = 0, ay = 1; { const k = [0, 1, 2].map((i) => h.pos[i] + f[i] * front * 0.8 - E[i]), q = -(L.x * f[0] + L.y * f[1] + L.z * f[2]); if (q > 0.05) { const s = -dot(k, f) / q, p = [E[0] + L.x * s, E[1] + L.y * s, E[2] + L.z * s], r = p.map((c, i) => c - h.pos[i]); ax = clamp(dot(r, side), -T.R * 0.8, T.R * 0.8); ay = clamp(dot(r, u), lo, hi + 0.3); } }
    const at = (x, y) => { const z = Math.sqrt(Math.max(0, front * front - Math.min(x * x, front * front))); return h.pos.map((c, i) => c + side[i] * x + u[i] * y + f[i] * z); }, hand = [0, 1, 2].map((i) => w.pos[i] + u[i] * 1.15 - f[i] * 0.35), to3 = at(ax, ay); o.t += dt;
    if (o.dull) { if (o.t >= o.next) { o.next = o.t + 0.16 + 0.1 * unit(hash2(o.seed, Math.floor(o.t * 9))); this.view?.glance?.(to3); g.bus.emit('cut-glance', { pos: to3, band: T.band, tool }); if (this.C.basic && T.band < 5 && !this.told && o.t > 0.5) { this.told = true; g.bus.emit('notice', { text: 'Too hard. Build a better cutter in the Workshop' }); } if (T.band > 4 && this.toldL !== T.band && o.t > 0.5) { this.toldL = T.band; g.bus.emit('notice', { text: `Needs a cutter of level ${T.band}. Yours has level ${tool}` }); } } this.view?.beam?.({ from: hand, to: to3, on: false, k: 0, dull: true, spec: T.spec }); return true; }
    const s = o.seam || (o.seam = [ax, ay, unit(o.seed) * 9]), v = 0.5 + 0.12 * T.band, a = s[2] + o.t * v, gx = wide * Math.sin(a * 1.13 + 1) * 0.9, gy = lo + (hi - lo) * (0.5 + 0.42 * Math.sin(a * 0.71)); const k = 1 - Math.exp(-dt * 0.9), step = 0.42 * dt; s[0] += clamp((gx - s[0]) * k, -step, step); s[1] += clamp((gy - s[1]) * k, -step, step);
    const eye = far(E, to3), on = Math.hypot(ax - s[0], ay - s[1]) < Math.max(0.17, 0.048 * eye); o.lit = damp(o.lit ?? 1, on ? 1 : 0, 9, dt); o.all += dt; if (on) o.good += dt; const need = this.need(T); o.k = Math.min(1, o.k + dt * C.stat('cutter', 'speed', 1) * this.fed.cut * this.perk.cut * (0.3 + 0.7 * o.lit) * (1 + 0.25 * (tool - T.band)) / need); const seam = at(s[0], s[1]);
    this.view?.beam?.({ from: hand, to: to3, seam, on, k: o.k, spec: T.spec }); g.bus.emit('cut', { pos: to3, seam, on, k: o.k, spec: T.spec }); if (o.k >= 1) { const share = o.good / Math.max(0.1, o.all); this._done(o, { f, more: o.sure ? SURE(share) : 0.75 + 0.5 * share, good: o.all > 2 && share > 0.6 }); } return true;
  }
  _done(o, r) {
    const g = this.g, T = o.T, h = T.hit, n = lootOf(T.spec, T.spec.size * Math.min(1.5, h.scale), this.C.stat('cutter', 'gain', 1) * r.more), dir = r.f.map((c) => -c); this.stop(true); if (r.good) g.face.did('seam'); const job = { n, all: 0, in: 0, said: 0, say: null }, wait = this.view?.fell?.(h, dir, job, r.fine)?.home ?? 1; this.take(T); const item = this.gain(T.spec, n, wait, job); g.bus.emit('felled', { pos: h.pos.slice(), spec: T.spec, size: T.tall, item, n, fine: !!r.fine }); if (T.spec.role === 'giant') g.jolt = 0.6;
  }
  // a creature, held in the light of the scanner until it is known
  _life(o, dt) {
    const g = this.g, w = g.walker, b = o.T.being; if (b.gone || b.hidden || far(b.pos, w.pos) > SEE + 4 + (b.spec.size || 1)) { this.stop(); return true; } const p = g.face.screen(b.pos), W = innerWidth, H = innerHeight, seen = p && Math.abs(p.x - W / 2) < W * 0.22 && Math.abs(p.y - H / 2) < H * 0.34; o.k = clamp(o.k + dt * (seen ? this.C.stat('scanner', 'quick', 1) * this.perk.scan / 2.2 : -0.6), 0, 1); g.bus.emit('scan-hold', { being: b, k: o.k }); if (o.k < 1) return true;
    this.stop(); this.C.known[`b${b.spec.id}`] = { life: true, role: b.spec.role }; const ideas = this.C.scanned(b.spec.role); g.known[`s${b.spec.id}`] = 1; g.ledger.add({ type: 'gather', n: g.body.world.n, kind: 'life', species: b.spec.id, seed: b.spec.seed, depth: 1, self: g.self.seed }); b.flash = 1; g.ui?.hud?.logged.show({ spec: b.spec, name: g.face.nameSpecies(b.spec, g.body.world) }); g.fxs?.play?.('ring', { pos: b.pos, chord: b.spec.chord, clean: 0.2, scale: 0.6 }); g.fxs?.play?.('gather', { pos: b.pos, colors: b.spec.colors, chord: b.spec.chord }); g.bus.emit('scanned', { being: b, spec: b.spec, ideas }); this.ideas(ideas, 2.4); g.save(); return true;
  }

  // ---- what one has
  matter(spec, n) { const g = this.g, w = g.body.world; return { uid: hash3(spec.id, g.satchel.length, Math.floor(g.t * 10)), kind: kindOf(spec), seed: spec.seed, species: spec.id, chord: spec.chord, depth: 1, tone: ranked(spec.chord)[0], veil: spec.veil, from: { n: w.n, sun: w.sun }, hour: g.sky.clock.hour, sky: g.sky.weather.sky, clean: 1, count: n, tint: tintOf(spec, w), colors: spec.colors, props: propsOf(spec), ...(spec.find ? { find: true } : {}), ...(spec.grade ? { grade: spec.grade } : {}), name: g.face.nameSpecies(spec, w) }; }
  // job: { n, all, in, said }, filled in by craft/view.js as its pieces land: each adds its share to the row at once. Without one, several are counted up one after another
  gain(spec, n, wait = 0, job = null) {
    const g = this.g, S = g.satchel, k = kindOf(spec); let it = S.find((x) => x.species === spec.id && x.kind === k); const first = !g.known[`s${spec.id}`]; g.known[`s${spec.id}`] = 1; if (it) it.count += n; else { it = this.matter(spec, n); S.push(it); } this.changed = true; if (first) g.ledger.add({ type: 'gather', n: g.body.world.n, kind: k, species: spec.id, seed: spec.seed, depth: 1, self: g.self.seed }); const ideas = this.C.meet(it); const say = (m) => m > 0 && g.face.gain(it, m, { first, sub: PLAIN.has(k) ? k : '' }); if (job) { job.say = say; this.later(wait + 1, () => { const m = n - job.said; job.said = n; say(m); }); } else { const q = Math.min(n, 8); for (let i = 0; i < q; i++) this.later(wait + i * 0.07, () => say(Math.floor(n * (i + 1) / q) - Math.floor(n * i / q))); } this.later(wait, () => { g.bus.emit('gather', { item: it, spec, world: g.body?.world, first }); }); this.ideas(ideas, wait + 1.1); g.save(); return it;
  }
  // something that is no species of this world: scrap, or what one has refined. It goes to its own heap. There is always room: a satchel that fills up only gets in the way
  keep(item) {
    const S = this.g.satchel, it = S.find((x) => x.species === item.species && x.kind === item.kind); if (it) it.count = (it.count || 1) + (item.count || 1); else S.push(item); this.changed = true; this.ideas(this.C.meet(item), 1.1); return true;
  }
  scrap(T) {
    const g = this.g, h = T.heap, P = g.place, w = g.body.world, it = scrapItem(h.prop, h.n, { n: w.n, sun: w.sun }); this.keep(it); P.parts.scrap.take(h.id); (P.memory.scrap || (P.memory.scrap = [])).push(h.id); g.acts.act('reach', 0.8); g.face.gain(it, h.n); g.bus.emit('picked', { pos: h.pos, item: it }); g.bus.emit('gather', { item: it, spec: null, world: w, first: false }); g.save();
  }
  // the old machines: each wants so many pieces of something, once. What it has had is kept with the world: memory.asks[id] = { p, v, n, k (in already), t, done, owes }
  ask(m) {
    const g = this.g, A = g.place.memory, L = A.asks || (A.asks = {}); if (L[m.id]) return L[m.id]; const a = askOf(m.site, g.body.world.sun === START); g.face.found('machine', m.id, m.pos); this.g.goals.t = 0; return (L[m.id] = { p: a.prop, v: a.v, n: a.n, k: 0, t: Math.round(Date.now() / 1000), done: 0 });
  }
  offer(m) {
    const a = this.ask(m); if (a.done && !a.owes) return null; const it = a.owes ? null : pick({ prop: a.p, v: a.v }, this.g.satchel), n = it ? Math.min(it.count || 1, a.n - a.k) : 0; return { type: 'machine', pos: m.pos.map((c, i) => c + m.up[i] * 1.1), reach: 3.4, bias: 0.9, name: 'Old machine', verb: a.owes ? `take ${giftOf(m.site, a).name}` : it ? `give ${n} ${it.name}` : '', m, a, it, n };
  }
  feed(T) {
    const g = this.g, { a, it, n, m } = T; if (a.owes) return this._owed(m, a); if (!it || a.done || a.k >= a.n) { g.bus.emit('ui-no', {}); return; }
    it.count = (it.count || 1) - n; this._spent(); a.k += n; this.changed = true; g.acts.act('reach', 0.9); g.fxs?.play?.('gather', { pos: T.pos, colors: it.colors, chord: it.chord }); if (a.k >= a.n) { a.done = 1; a.owes = 1; const M = g.place.memory; if (M.found) M.found = M.found.filter((x) => x.id !== m.id || x.kind !== 'machine'); const q = g.place.parts.ruins.next(m.pos, (id) => M.asks[id]?.done); this.later(1.6, () => { this._owed(m, a); if (q && g.place?.memory === M) { g.face.found('machine', q.id, q.pos); this.later(2.6, () => g.bus.emit('notice', { text: 'Another old machine is on your map' })); } }); }
    g.bus.emit('machine-fed', { kind: `${a.p} ${a.v}`, left: a.n - a.k, pos: T.pos, item: it }); g.goals.t = 0; g.save();
  }
  _owed(m, a) { const g = this.g; if (!a.owes || !g.place) return; const it = giftOf(m.site, a); this.keep(it); a.owes = 0; g.face.gain(it, it.count); g.bus.emit('gather', { item: it, spec: null, world: g.body?.world, first: false }); g.save(); }
  // the request one met last in this world and has not answered, for the corner of the screen; what one carries counts
  get asked() { const L = this.g.body && this.g.place?.memory.asks; let b = null; if (L) for (const id in L) if (!L[id].done && (!b || L[id].t >= b.t)) b = L[id]; if (!b) return null; const q = { prop: b.p, v: b.v }, have = this.g.satchel.reduce((s, x) => s + (fitsAsk(q, x) ? x.count || 1 : 0), b.k); return { prop: b.p, v: b.v, n: b.n, have: Math.min(have, b.n) }; }
  later(s, f) { this.late.push({ s, f }); }
  ideas(L, wait) { if (L.length) this.later(wait, () => { this.glint = 12; this.changed = true; for (const plan of L) this.g.bus.emit('idea', { plan }); this.g.bus.emit('notice', { text: `New in the workshop: ${L.map((p) => PLANS[p].name).join(', ')}` }); }); }

  // ---- the scanner
  scan() {
    const g = this.g, w = g.walker, P = g.place; if (!P || g.mode !== 'foot' || w.inside || w.sitting || (this.cool || 0) > g.t) return; this.cool = g.t + 1.2; g.acts.act('cut', 0.7); const R = this.C.stat('scanner', 'far', 45) * this.fed.far * this.perk.far, p = w.pos.slice(); g.bus.emit('scan-out', { pos: p, far: R }); g.fxs?.play?.('ring-out', { pos: p, chord: g.self.fork.chord, scale: 0.8 }); g.face.did('call');
    const goal = this.goal() || (this.C.basic ? this.C.shapes(this.all).find((s) => s.plan === 'cutter') : null), want = goal?.slots.filter((s) => !s.full).map((s) => PLANS[goal.plan].slots.find((q) => q.id === s.slot)) || [], per = new Map(), F = this.found; F.length = 0; this._look(p); const all = [...P.planet.near(p, R, [], 'cut'), ...P.planet.near(p, R * 0.6, [])]; const slots = goal?.slots || [], got = (id) => g.satchel.reduce((a, x) => a + (x.species === id ? x.count || 1 : 0), 0); for (const h of all) { h.want = want.some((q) => got(h.spec.id) + lootOf(h.spec) > (slots.find((s) => s.slot === q.id)?.have || 0) && fits(q, { kind: kindOf(h.spec), props: propsOf(h.spec), species: h.spec.id })); h.fresh = !this.C.known[h.spec.id]; h.rank = h.d - (h.want ? 30 : 0) - (h.fresh ? 14 : 0) - (h.spec.ore ? 12 : 0); } all.sort((a, b) => a.rank - b.rank);
    for (const h of all) { const n = per.get(h.spec.id) || 0; if (n >= (h.want ? 2 : 1) || h.d < 1.5 || F.some((x) => x.id === h.id)) continue; per.set(h.spec.id, n + 1); const u = norm(h.pos), up = clamp((h.sp.height || h.spec.size) * h.scale * 0.7, 0.3, 2.2); F.push({ id: h.id, pos: h.pos.map((c, i) => c + u[i] * up), d: h.d, t: 0, kind: kindOf(h.spec), band: bandOf(h.spec), tint: tintOf(h.spec, g.body.world), want: h.want }); if (F.length >= 9) break; }
    for (const m of P.parts.ruins?.machines?.(p, R) || []) if (!P.memory.asks?.[m.id]?.done && far(m.pos, p) > 16) F.push({ id: `m${m.id}`, pos: m.pos.map((c, j) => c + m.up[j] * 1.7), d: far(m.pos, p), t: 0, kind: 'machine', band: 0, tint: [0.75, 0.6, 0.35], want: true });
    for (const o of P.parts.finds?.near(p, R * 1.6, []) || []) { const m = o.type === 'vein' ? matterOf(o.kind) : o.type === 'pearl' ? matterOf(o.what) : null; if (o.type !== 'star') F.push({ id: o.id, pos: o.pos.map((c, i) => c + o.up[i] * (o.type === 'vein' ? 2.4 : 0.6)), d: far(o.pos, p), t: 0, kind: o.type === 'vein' ? kindOf(m) : o.type, band: m?.band || 0, tint: m ? m.colors.glow : [0.9, 0.6, 0.3], want: true }); }
    P.parts.caves?.scan(p, g.goals?.at?.id === 'cave' ? 1000 : Math.max(360, R * 6));      /* caves are found from further off, and more so while one is asked for */
    for (const h of P.parts.scrap?.near(p, R, []) || []) F.push({ id: h.id, pos: h.pos.slice(), d: far(h.pos, p), t: 0, kind: 'scrap', band: 0, tint: scrapItem(h.prop).tint, want: true, heap: h });
    for (const b of P.parts.herd?.near?.(p, R) || []) if (b.spec && !this.C.known[`b${b.spec.id}`] && !per.has(b.spec.id)) { per.set(b.spec.id, 1); F.push({ id: b.id, pos: b.pos, d: far(b.pos, p), t: 0, kind: 'life', band: 0, tint: b.spec.colors?.mark || [0.6, 0.6, 0.6] }); if (F.length >= 12) break; }
  }
  // what one looks for, metal while that is the goal, or the material chosen in the book: the nearest pieces of it, further off than the
  // scanner reaches else, each under a large sign with its name
  get looking() { return this.g.goals?.at?.id === 'metal' ? 'metal' : this.C.track || ''; }
  _look(p) {
    const g = this.g, F = this.found, q = this.looking, P = g.place.planet; if (!q) return; const mine = (h) => (q === 'metal' ? h.spec.ore : h.spec.id === q), e = g.place.eco, s = q === 'metal' ? null : [...e.flora, ...e.minerals, ...cavernAll(g.body.world)].find((x) => x.id === q); if (q !== 'metal' && !s) return; const word = s ? g.face.nameSpecies(s, g.body.world) : 'metal', L = [...P.near(p, FAR_METAL, [], 'cut'), ...(s ? P.near(p, FAR_METAL, []) : [])].filter(mine).sort((a, b) => a.d - b.d).slice(0, 3); if (s && !L.length) { g.bus.emit('notice', { text: `None near here: ${whereOf(s, g.body.world)}` }); return; }
    for (const h of L) { const u = norm(h.pos), up = (h.sp.height || h.spec.size) * h.scale + 0.25; F.push({ id: h.id, pos: h.pos.map((c, i) => c + u[i] * up), d: h.d, t: 0, kind: kindOf(h.spec), band: 0, tint: tintOf(h.spec, g.body.world), sign: word, q }); } if (!L.length) g.bus.emit('notice', { text: 'No metal near here. Mountains have the most' });
  }
  scanned(dt) { const F = this.found; for (let i = F.length - 1; i >= 0; i--) { F[i].t += dt; if ((F[i].sign ? this.looking !== F[i].q || F[i].t > 60 : F[i].t > LONG * this.fed.stay + F[i].d / RINGS) || this.g.place?.planet.taken.has(F[i].id) || F[i].heap && !F[i].heap.mesh) F.splice(i, 1); } }

  // ---- the analyser
  next() { if (this.changed) { this.changed = false; const all = this.all; const q = this.g.goals?.at?.plan, C = this.C, S = C.sign(all), own = C.goal && C.goal !== q && !C.gear[C.goal]?.parts?.length; this._goal = q && !own ? C.shapes(all).find((s) => s.plan === q) || S : (own && C.shapes(all).find((s) => s.plan === C.goal)) || S;          /* the goal on the screen, unless one chose another thing in the workshop */ const n = this._next = this.C.wants(all); this.g.ship?.analyser?.set?.(n && { plan: n.plan, ready: n.ready, fresh: n.fresh, slots: n.slots }); } return this._next; }
  goal() { this.next(); return this._goal; }
  // the pages of the workshop: what can be made, and making the matter better. The second comes with the first tool one has built
  tabs() { const C = this.C, G = GROUPS.filter(([id]) => C.ideas.some((p) => groupOf(p) === id)); return C.basic ? G : [...G, ['refine', 'Refine'], ...(this.leveled ? [['level', 'Levels']] : [])]; }
  // the page of levels comes when the first of them is within reach, or when there is a base
  get leveled() { const P = this.g.known.pieces || {}; return this.C.level('cutter') >= 4 || !!(P.dome1 || P.dome2 || P.dome3 || this.g.goals?.done?.dome); }
  // where a rare matter lies, in words: the place, and which world has it
  where(n) { const g = this.g, w = whereIs(n, g.sys, g.body?.world); if (!w) return 'On worlds farther away'; return `${PLACE[w.place]}${w.world === g.body?.world ? ', on this world' : `, on ${w.world.name}${w.sun ? `, star ${w.sun}` : ''}`}`; }
  levels(at = null) {
    const g = this.g, C = this.C, data = () => ({ craft: C, items: this.pool(), at, tabs: this.tabs(), onTab: (id) => this.tab(id), where: (n) => this.where(n), cores: g.known.cores || 0, onCore: (id) => { const K = g.known; if (C.cores[id]) { delete C.cores[id]; K.cores = (K.cores || 0) + 1; } else if (K.cores > 0) { K.cores--; C.cores[id] = 1; } if (g.fight) g.fight.bl = null; g.bus.emit('core', { kind: id, on: !!C.cores[id] }); g.save(); }, onRemake: (id) => this.bench(id), onRaise: (id) => { const r = C.raise(id, this.pool()); if (!r) return null; this._spent(); this.apply(); if (g.fight) g.fight.bl = null; g.bus.emit('leveled', { kind: id, level: r.level }); g.goals.t = 0; g.save(); return r; }, onClose: () => { this.changed = true; g.save(); } }); g.ui.source('level', data); g.ui.open('level', data());
  }
  tab(id) { if (id === 'refine') return this.refine(); if (id === 'level') return this.levels(); const order = Object.keys(PLANS); this.bench(order.find((p) => groupOf(p) === id && this.C.ideas.includes(p))); }
  // the boxes of this world: what lies in them can be used like what one carries. A heap that lies in both is one thing on the pages, a stand-in
  // that says how much of it is in boxes (boxed); what was used of it is paid by _settle, the satchel first
  _boxes() { const L = []; for (const o of this.g.place?.parts?.build?.L || []) for (const p of o.d.p) if (p.t === 'box' && p.s?.L.length) L.push(p.s.L); return L; }
  pool() {
    const mine = this._heaps(), B = this._boxes(), S = this._st || (this._st = new Map()), key = (x) => `${x.kind}${x.species ?? x.seed}`, M = new Map(); if (!B.length) { S.clear(); return mine; } for (const A of B) for (const x of A) { const k = key(x), o = M.get(k); if (o) o.n += x.count || 1; else M.set(k, { x, n: x.count || 1 }); }
    const out = mine.map((x) => { const b = M.get(key(x)); if (!b) return x; M.delete(key(x)); return this._stand(key(x), x, (x.count || 1) + b.n, b.n); }); for (const [k, b] of M) out.push(this._stand(k, b.x, b.n, b.n)); for (const k of S.keys()) if (!out.includes(S.get(k))) S.delete(k); return out;
  }
  _stand(k, x, count, boxed) { const S = this._st, o = S.get(k) || {}; Object.assign(o, x, { count, boxed }); S.set(k, o); o._had = count; return o; }
  _settle() { const g = this.g; for (const [k, o] of this._st || []) { let n = o._had - o.count; if (n <= 0) continue; o._had = o.count; for (const A of [g.satchel, g.shelf, ...this._boxes()]) for (let i = A.length - 1; i >= 0 && n > 0; i--) if (`${A[i].kind}${A[i].species ?? A[i].seed}` === k) { const m = Math.min(n, A[i].count || 1); A[i].count = (A[i].count || 1) - m; n -= m; o.boxed = Math.min(o.boxed, o.count); if (A[i].count <= 0) A.splice(i, 1); } } }
  _heaps() { const g = this.g; for (const x of g.satchel) { const i = g.shelf.findIndex((y) => y.kind === x.kind && y.species === x.species); if (i >= 0) x.count = (x.count || 1) + (g.shelf.splice(i, 1)[0].count || 1); } return [...g.satchel, ...g.shelf]; }
  _spent() { this._settle(); const g = this.g; for (const L of [g.satchel, g.shelf]) for (let i = L.length - 1; i >= 0; i--) if ((L[i].count ?? 1) <= 0) L.splice(i, 1); g.face.contents(); }
  refine() {
    const g = this.g, data = () => ({ items: this.pool(), tabs: this.tabs(), tells: (it) => tells({ kind: it.kind, props: propsOf(it) }, this.C.ideas), makes: this.C.stat('refinery', 'makes', 2), onTab: (id) => this.tab(id), onRefine: (base, add) => { if (!canRefine(base, add)) return null; const it = refine(base, add, this.C.stat('refinery', 'makes', 2)); base.count -= NEEDS; add.count = (add.count || 1) - ADDS; this._spent(); this.keep(it); g.bus.emit('refined', { item: it, prop: it.gave }); g.save(); return it; }, onClose: () => { this.changed = true; g.save(); } }); g.ui.source('refine', data); g.ui.open('refine', data());
  }
  bench(plan = null) {
    const g = this.g, C = this.C; let open = null; if (!g.ui) return; const items = this.pool(), used = () => this._spent();      /* what is in the storage can be used too */
    g.ui.open('bench', { craft: C, items, plan, tabs: this.tabs(), onTab: (id) => this.tab(id), model: (gear) => g.mods.toolmodel?.toolGeometry(gear), onPlan: (plan) => { open = plan; }, onMake: (plan, picks) => { const r = C.make(plan, picks, items); if (!r) return null; used(); g.ledger.add({ type: 'built', plan, seed: r.gear.seed }); g.known.built = (g.known.built || 0) + 1; open = null; this.apply(); g.bus.emit('built', { gear: r.gear, was: r.was }); if (!r.was && NOW[plan] && !g.ui?.touchscreen && g.input.last !== 'pad') g.bus.emit('notice', { text: NOW[plan] }); this.ideas(r.ideas || [], 1.2); g.save(); return r; }, onClose: () => { C.left(this.all, open); for (const id of C.ideas) C.seen.add(id); this.glint = 0; this.changed = true; g.save(); } });
  }

  // ---- signs
  hud(s, dt) {
    const g = this.g, T = g.acts.target, o = this.on, out = g.mode === 'foot' && !g.walker.inside && !g.scene; s.mark = s.found = s.ask = null; if (!this.early && !o || !out) { if (g.mode === 'helm' || g.scene) return; } const tool = this.band, at = o?.T || (T?.type === 'cut' || T?.type === 'life' ? T : null);
    if (out && at) { const p = g.face.screen(at.type === 'life' ? (() => { const b = at.being, u = norm(b.pos); return b.pos.map((c, i) => c + u[i] * (b.height || b.spec.size) * 0.55); })() : at.pos), m = this._m || (this._m = {}); if (p) { m.x = p.x; m.y = p.y; m.band = at.band || 0; m.tool = tool; m.k = o && !o.dull ? o.k : this.half.get(at.hit?.id) || null; m.dull = !!o?.dull; m.life = at.type === 'life'; m.near = at.type === 'cut' && this.way(at) === 'near'; s.mark = m; } }
    this.cutting.hud(s); s.ask = null; if (out) for (const m of g.place?.parts.ruins?.machines?.(g.walker.pos, 16, this._ms || (this._ms = [])) || []) { const a = this.ask(m); if (a.done) continue; const p = g.face.screen(m.pos.map((c, i) => c + m.up[i] * 2.5)); if (p) { const q = this._aq || (this._aq = {}); q.x = p.x; q.y = p.y; q.prop = a.p; q.v = a.v; q.n = a.n; q.have = a.k; s.ask = q; } }
    s.stuck = null; if (out && g.place?.parts.build && !g.build.on) { if ((this._kt = (this._kt || 0) - dt) < 0) { this._kt = 0.5; g.place.parts.build.stuck(g.walker.pos, 14, this._ks || (this._ks = [])); } const L = this._ko || (this._ko = []); L.length = 0; for (const m of this._ks || []) { const p = g.face.screen(m.pos); if (p && L.length < 4) { m.x = p.x; m.y = p.y; L.push(m); } } if (L.length) s.stuck = L; }
    if (out) { const L = this._f || (this._f = []); L.length = 0; this.g.hunt?.signs(L); for (const f of this.found) { const a = clamp((f.t - f.d / RINGS) * 3, 0, 1) * (f.sign ? 1 : clamp((LONG * this.fed.stay + f.d / RINGS - f.t) / 1.5, 0, 1)); if (a <= 0) continue; const p = g.face.screen(f.pos); if (!p) continue; const q = f.o || (f.o = {}); q.x = p.x; q.y = p.y; q.a = a; q.kind = f.kind; q.band = f.band; q.tool = tool; q.tint = f.tint; q.want = f.want; q.sign = f.sign; L.push(q); } if (L.length) s.found = L; }
    this.glint = Math.max(0, this.glint - dt);
  }
}
