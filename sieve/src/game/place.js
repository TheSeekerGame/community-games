// Everything that belongs to the world you are at: its ground and plants, creatures, waters,
// ruins, weather, the one thing that grew for you. Made when you come near, unmade when you leave.
import { Planet } from '../planet/planet.js';
import { airOf } from '../gfx/air.js';
import { Mood } from '../planet/mood.js';
import { ecologyOf } from '../essence/ecology.js';
import { nearness } from '../essence/self.js';
import { clamp, dot, norm } from '../core/math.js';
import { hash2 } from '../core/hash.js';
import { foresee } from '../life/fauna.js';
import { stonesOf } from './opening.js';
import { Scrap } from '../ruins/scrap.js';
import { SCRAP } from '../craft/scrap.js';
import { Caves } from '../caves/caves.js';
import { Finds } from '../ruins/finds.js';
import { Works } from '../ruins/works.js';
import { Moments } from '../moments/moments.js';
import { Built } from './build.js';

const TAKE = { flower: 'ring', fungus: 'ring', shrub: 'ring', crystal: 'ring', kelp: 'ring', reed: 'ring' };
export class Place {
  constructor(game, body) {
    const { stage, bus } = game; this.game = game; this.body = body; this.world = body.world; this.eco = ecologyOf(this.world); this.air = airOf(this.world); this.planet = new Planet({ stage, world: this.world, eco: this.eco, quality: game.quality.ground }); this.terra = this.planet.terra; this.mood = this.air.mood = new Mood(this.terra); this.planet.sees = (v) => game.self.sees(v);
    this.memory = game.memory(this.world); for (const id of this.memory.taken) this.planet.taken.add(id); this.parts = {}; this.living = false; for (const [k, at] of [['loose', stonesOf(this.world)], ['ore', stonesOf(this.world, 'ore')]]) if (at) { const s = this.eco.minerals.find((m) => m[k]); if (s) this.planet.sow(s.id, at); } this.hits = []; this.seen = new Set(); this.alive = true; void bus;
  }
  // the parts that only matter near the ground are made when you get there
  wake(from) {
    if (this.living) return; this.living = true; this.foresee(); const G = this.game, M = G.mods, o = { stage: G.stage, terra: this.terra, world: this.world, eco: this.eco, bus: G.bus, self: G.self, planet: this.planet, from }; const make = (name, f) => { try { const x = f(); if (x) this.parts[name] = x; } catch (e) { console.error(`${name}:`, e); } };
    if (M.herd) make('herd', () => new M.herd.Herd({ ...o, known: this.memory.friends || (this.memory.friends = []) })); if (M.fish && this.terra.sea !== null) make('shoal', () => new M.fish.Shoal(o));
    if (M.singular && this.eco.singular && !G.gate.quiet) make('singular', () => new M.singular.Singular({ ...o, spec: this.eco.singular, taken: this.memory.note === 'taken', left: this.memory.note === 'left' })); if (M.counters && this.world.kind === 'land' && !G.gate.quiet) make('counters', () => new M.counters.Counters(o));
    if (M.remainders) make('ruins', () => { const x = new M.remainders.Remainders(o); x.fed = (id) => !!this.memory.asks?.[id]?.done; x.pointTo = (pos) => (G.early && G.work ? x.next(pos, (id) => this.memory.asks?.[id]?.done)?.pos : this.parts.answer?.pos && !this.parts.answer.taken ? this.parts.answer.pos : this.parts.singular?.pos || null); return x; }); if (this.parts.ruins) make('scrap', () => new Scrap({ ...o, ruins: this.parts.ruins, wrecks: () => this.parts.works, taken: this.memory.scrap })); make('build', () => new Built({ ...o, game: G, kept: this.memory.built || (this.memory.built = []) })); if (['land', 'moon', 'dark'].includes(this.world.kind)) make('finds', () => new Finds({ ...o, ruins: this.parts.ruins || null, gone: this.memory.finds || (this.memory.finds = {}), have: () => G.hunt?.kept || [], cave: () => G.hunt?.cave() || null, legend: () => G.legend?.stands() || null })); if (M.landmarks?.Landmarks) { make('marks', () => new M.landmarks.Landmarks(o)); make('works', () => new Works({ ...o, known: (id) => !!this.memory.found?.some((x) => x.id === id), away: (p) => [...(this.memory.built || []).map((d) => d.o), ...(this.parts.build?.taken(p) || []).map((x) => x.pos), ...(G.flight.state === 'landed' ? [G.flight.pos] : [])] })); } if (M.elsewhere && !G.early) make('elsewhere', () => new M.elsewhere.Elsewhere({ ...o, kept: this.memory.echoes, opened: this.memory.opened })); if (M.holds && !G.gate.quiet) make('holds', () => new M.holds.Holds({ ...o, taken: this.memory.holds || [] })); make('moments', () => new Moments({ ...o, memory: this.memory, pipe: G.pipe, herd: () => this.parts.herd, can: () => G.started && !G.scene && !G.gate.in && !G.fight?.armed && !G.work.on, drop: (p) => this.gift(p), foam: (pos, power) => G.fxs?.play?.('wash', { pos, power, reach: 60 }), away: (p) => [...(this.parts.build?.taken(p) || []).map((x) => x.pos), ...(G.flight.state === 'landed' ? [G.flight.pos] : [])] })); if (this.world.kind === 'land' || this.world.kind === 'moon') make('caves', () => new Caves({ ...o, game: G, herd: this.parts.herd })); if (this.parts.herd) this.parts.herd.goal = (b) => G.gate.goal(b.pos); if (!M.otherside && !G.early) this.answer(from);
  }
  // who lives here is drawn in the workers before anybody is needed, once the ground is there
  foresee() { if (this.foreseen) return; this.foreseen = true; const e = this.eco; foresee(this, [...e.fauna.filter((s) => !s.swarm), ...(this.terra.sea === null ? [] : e.fish || []), ...(e.singular ? [e.singular] : [])], (s, done) => this.planet.skin(s, done)); }
  // the one thing here that grew for who you are now. It stays: when you change it notices and grows again.
  answer(from) {
    const G = this.game, M = G.mods, p = this.parts, key = p.answerKey = `${G.self.rings.length}:${G.self.seed}`; if (!M.answer || !['land', 'dark'].includes(this.world.kind) || p.answer || !this.living) return;
    try { p.answer = new M.answer.Answer({ stage: G.stage, terra: this.terra, world: this.world, self: G.self, bus: G.bus, from, planet: this.planet, taken: this.memory.answers.includes(key) }); } catch (e) { console.error('answer:', e); }
  }
  // something came down from what went by: a fallen star, the same as those that come by themselves (hunt.js). Only where one can walk to
  gift(p) { const F = this.parts.finds, T = this.terra, G = this.game; if (!F || F.star || G.work.C.basic) return; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i * 14, u = norm([p[0] + Math.sin(a) * d, p[1] + Math.cos(a) * d, p[2] + Math.sin(a + 2) * d]), h = T.alt(u), q = u.map((c) => c * (T.R + h)); if ((T.sea !== null && h < T.sea + 0.6) || dot(T.ground(q).normal, u) < 0.86) continue; F.fall(q, `S${hash2(Math.floor(Date.now() / 1000), 5)}`, 0); return; } }
  // over the world, in the ship: once a visit something goes by between the two (moments/plan.js spaceOf)
  above(dt, t, alt) {
    const G = this.game, F = G.flight, on = G.mode === 'helm' && G.started && !G.scene && !G.deep.on && !this.living && alt > Math.max(5000, this.air.top * 1.4 || 0) && alt < this.world.radius * 3; if (!this.high && !(on && F.speed < 2600)) return; const M = this.high ||= new Moments({ stage: G.stage, terra: this.terra, world: this.world, bus: G.bus, planet: this.planet, space: true }), P = this._hp || (this._hp = { pos: null, look: [0, 0, 1], mode: 'foot' }); if (!on && !M.on) return; P.pos = F.pos; const l = G._look; if (l) { P.look[0] = l.x; P.look[1] = l.y; P.look[2] = l.z; } M.update(dt, t, P, G.sky.clock, G.sky.weather);
  }
  sleep() { if (!this.living) return; this.living = false; this.game.build?.leave(); for (const k in this.parts) { try { this.parts[k]?.dispose?.(); } catch (e) { console.error(e); } } this.parts = {}; }
  update(dt, t, eye, look, o) {
    const G = this.game, c = G.sky.clock, w = G.sky.weather; this.planet.update(dt, t, eye, look, o); this.mood.update(dt, eye); this.planet.aloft?.throw(G.pipe); if (!this.foreseen && this.planet.ready) this.foresee(); if (!this.living) return; const P = G.person(), p = this.parts;
    const run = (k, f) => { if (p[k]) try { f(p[k]); } catch (e) { if (!this.seen.has(k)) { this.seen.add(k); console.error(`${k}:`, e); } } };
    run('caves', (x) => x.update(dt, t, P)); if (p.caves?.deep) { run('finds', (x) => x.update(dt, t, P)); run('build', (x) => x.work(dt)); return; }      /* so far in that nothing of what follows can be seen: but what lies in the cave, and the machines outside go on */ const M = G.acts.mods; if (this.still > 0) this.still -= dt; run('herd', (x) => x.update(this.still > 0 ? 0 : dt, t, P, c, w)); if (p.elsewhere) { p.elsewhere.glimmer = M?.glimmer || 0; p.elsewhere.bare = M?.thin || 0; } run('shoal', (x) => x.update(dt, t, P, c, w)); run('singular', (x) => x.update(dt, t, P, c, w)); run('counters', (x) => x.update(dt, t, P, c, w, this.memory.taken.length)); run('ruins', (x) => x.update(dt, t, P, c)); run('scrap', (x) => x.update()); run('finds', (x) => x.update(dt, t, P)); run('build', (x) => x.update(dt, t, P)); run('marks', (x) => x.update(dt, t, P, c)); run('works', (x) => x.update(dt, t, P, c)); run('moments', (x) => x.update(dt, t, P, c, w)); run('answer', (x) => x.update(dt, t, P)); run('holds', (x) => x.update(dt, t, P)); run('elsewhere', (x) => x.update(dt, t, P, this._seats || (this._seats = () => this.parts.ruins?.near?.(G.person().pos, 120))));
  }
  // what can be done here, nearest first: [{ type, pos, d, name, verb, weight, kin, act }]
  targets(pos, reach, out) {
    out.length = 0; const G = this.game, S = G.self, w = this.world, p = this.parts; const add = (o) => { o.d = Math.hypot(o.pos[0] - pos[0], o.pos[1] - pos[1], o.pos[2] - pos[2]); if (o.d <= (o.reach || reach)) out.push(o); };
    for (const h of p.scrap?.near(pos, reach + 0.4) || []) add({ type: 'scrap', pos: h.pos, reach: reach + 0.4, heap: h, name: SCRAP[h.prop].name, bias: 0.6 });
    for (const m of p.ruins?.machines?.(pos, 4) || []) { const o = G.requests?.offer(m); if (o) add(o); }
    G.hunt?.targets(pos, add); p.build?.targets(pos, reach, add); if (G.work) G.work.targets(pos, reach, add, G.early); if (G.early) { for (const r of p.ruins?.near?.(pos, reach + 0.6) || []) if (r.seat || r.read || r.lines) add({ type: r.seat ? 'seat' : 'read', pos: r.pos, reach: reach + 0.6, ruin: r }); for (const src of [p.marks, p.works]) for (const r of src?.near?.(pos, reach + 0.6) || []) if (r.seat) add({ type: 'seat', pos: r.pos, reach: reach + 0.6, ruin: r }); return out; }
    G.gate.targets(add); if (G.gate.in || G.gate.hush) return out; for (const h of p.holds?.near?.(pos, 60) || []) { const b = p.holds.button(h); if (b && !b.taken) add({ type: 'button', pos: b.pos, reach: 3.2, kin: 0.9, weight: 1.5, bias: 1, hold: h, spec: { id: h.tone, seed: 5 + h.tone, chord: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i === h.tone ? 1 : 0)), veil: -1, size: 0.3 } }); }
    if (p.answer && !p.answer.taken) add({ type: 'answer', pos: p.answer.pos, reach: 3.4, kin: 0.95, weight: 1.6, spec: { id: S.signature(w.seed), seed: S.signature(w.seed), chord: p.answer.chord || S.chord, veil: -1, answer: true, role: 'answer' } });
    if (p.singular && p.singular.pos) { const s = p.singular; if (!s.taken && !s.left) add({ type: s.offer ? 'offer' : 'singular', pos: s.pos, reach: 5 + s.spec.size, spec: s.spec, kin: nearness(S, s.spec), weight: 1.8 }); }
    if (p.herd?.beings) for (const b of p.herd.beings) if (!b.rung && b.spec?.size > 15 && b.dist < b.spec.size * 0.55 + 7 && b.pos) { const l = Math.hypot(...pos), k = Math.min(1, 3 / Math.max(1, b.dist)); add({ type: 'being', pos: [0, 1, 2].map((i) => pos[i] + (b.pos[i] - pos[i]) * k + pos[i] / l * 2.2), reach: 9, spec: b.spec, being: b, giant: true, kin: nearness(S, b.spec), weight: 1.7 }); }
    if (p.herd?.near) for (const b of p.herd.near(pos, reach + 1.5)) if (!b.rung && !(b.spec.size > 15)) add({ type: 'being', pos: b.pos, reach: reach + 1.5, spec: b.spec, being: b, kin: nearness(S, b.spec), weight: 1.3 });
    if (p.elsewhere) for (const s of p.elsewhere.near(pos, reach + 1)) add({ type: s.type, pos: s.pos, reach: reach + 8, spec: s.spec, site: s, name: s.name, bias: s.type === 'echo' ? 1.6 : 1.1, height: 0.01, radius: clamp(s.size * 0.4, 0.3, 2), kin: nearness(S, s.spec), weight: s.type === 'echo' ? 1.35 : 1.1 });
    for (const src of [p.ruins, p.marks, p.works]) if (src?.near) for (const r of src.near(pos, reach + 0.6) || []) if (r.seat || r.read || r.lines) add({ type: r.seat ? 'seat' : 'read', pos: r.pos, reach: reach + 0.6, ruin: r });
    for (const h of this.planet.near(pos, reach, this.hits)) if (TAKE[h.spec.role]) add({ type: 'plant', pos: h.pos, reach: reach + 0.4, spec: h.spec, hit: h, kin: nearness(S, h.spec), weight: 1 });
    for (const g of this.memory.planted) if (g.grown) add({ type: 'graft', pos: g.pos, spec: g.spec, planted: g, kin: 0.9, weight: 1 });
    return out;
  }
  dispose() { this.alive = false; for (const m of this._dispose || []) { this.game.stage.remove(m); m.geometry.dispose(); m.material.dispose(); } this._dispose = null; this.high?.dispose(); this.sleep(); this.planet.dispose(); }
}
