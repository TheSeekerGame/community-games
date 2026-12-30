// The one legendary part a world may have (craft/legends.js): where it is on that world, what stands or lies there, and that one gets it. Once each; after that the world has none.
//   Kept: g.known.legends { 'n.moon': 1 }      g.legend.L what this world still has, or null      spot -> where, a point on the ground
//   update(dt)      mark() for the map      take(T) of the thing on the peak      won() one has it      fish(pos) -> null | { spec, pulls } on the hook, there and then      where(place, or null for the prism) -> [{ id, text }] for the page of the weapons
//   It stands in ruins/finds.js (a rock to cut, a thing to take), in beasts/wild.js (the giant) or on the hook (game/acts.js)
import { TAKES, bitesAt, legendOf, legendsNear, needs, says } from '../craft/legends.js';
import { lodeKey } from '../craft/lodes.js';
import { fishing } from '../craft/waters.js';
import { give, has, part } from '../craft/trio.js';
import { partThing } from '../craft/modules.js';
import { Rng } from '../core/hash.js';
import { norm } from '../core/math.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), keyOf = (w) => `${w.n}.${w.moonOf || 0}`, spots = new WeakMap();
// deep water one can cast into, the highest peak, or level dry ground
export function spotFor(terra, L) {
  let s = spots.get(terra); if (s) return s; const F = L.way === 'fish' && fishing(terra.world, terra.world.seed); if (F) { s = F.map((c) => c * (terra.R + terra.sea)); spots.set(terra, s); return s; } const r = new Rng(L.seed, 'where'), any = () => { const y = r.range(-0.9, 0.9), a = r.next() * 6.2832, k = Math.sqrt(1 - y * y); return [Math.sin(a) * k, y, Math.cos(a) * k]; }, near = (u, d) => norm(u.map((c) => c + (r.next() - 0.5) * 2 * d / terra.R)); let best = null, m = -1e9;
  const rate = (u) => { const a = terra.alt(u), wet = terra.sea !== null && a < terra.sea + 2; if (wet) return -1e6 + a; if (L.way === 'place') return a; const h = (x) => terra.alt(near(u, x)); return -Math.abs(h(8) - a) - Math.abs(h(14) - a); };
  for (let i = 0; i < 110; i++) { const u = any(), k = rate(u); if (k > m) { m = k; best = u; } } if (L.way === 'place') for (const d of [300, 120, 50, 20]) for (let i = 0; i < 14; i++) { const u = near(best, d), k = rate(u); if (k > m) { m = k; best = u; } }
  s = best.map((c) => c * (terra.R + terra.alt(best))); spots.set(terra, s); return s;
}
export class Legend {
  constructor(game) { this.g = game; this.w = this.of = null; this.t = 0; game.bus.on('fight-fell', (d) => { if (d.beast?.ancient) this.won(); }); }
  get had() { return this.g.known.legends || (this.g.known.legends = {}); }
  get L() { const w = this.g.body?.world; if (!w) return null; if (this.w !== w) { this.w = w; this.of = legendOf(w); this.said = false; } return this.of && !this.had[keyOf(w)] ? this.of : null; }
  get spot() { const P = this.g.place; return P && this.L ? spotFor(P.terra, this.L) : null; }
  mark() { const s = this.spot; return s ? { id: 'legend', kind: 'legend', dir: norm(s) } : null; }
  // what ruins/finds.js is to put there
  stands() { const L = this.L; if (!L || L.way === 'giant' || L.way === 'fish') return null; return L.way === 'rock' ? { id: 'Lrock', seed: L.seed, kind: lodeKey('p5', 'guard'), pos: this.spot, heart: true } : { id: 'Lpeak', seed: L.seed, relic: true, thing: this.thing(), pos: this.spot }; }
  thing() { const L = this.L || this.of; return partThing(L.id); }
  update(dt) {
    const g = this.g, L = this.L; if (!L || g.mode !== 'foot' || !g.place || (this.t -= dt) > 0) return; this.t = 1; const p = g.walker.pos, s = this.spot, d = far(p, s);
    if (!this.said && !g.work.C.basic && !g.scene && !g.ui?.busy) { this.said = true; g.bus.emit('notice', { text: `Legendary part on this planet. ${says(L)}. It is marked on the map.` }); } if (L.way === 'giant' && d < 190) g.fight?.wild?.ancient(this.lair(s), L);
  }
  // the giant stands there, but never on the ship, a base or oneself
  lair(s) {
    const g = this.g, T = g.place.terra, u = norm(s), ok = (p) => (!g.flight.landed || far(p, g.flight.pos) > 80) && far(p, g.walker.pos) > 65 && (!g.ward || g.ward.far(p, 20)) && (T.sea === null || T.altAt(p) > T.sea + 1); if (ok(s)) return s; const e = norm(Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, -u[2], u[1]]), n = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
    for (const d of [90, 120, 150]) for (let i = 0; i < 12; i++) { const a = i * 0.5236, q = norm([0, 1, 2].map((j) => u[j] * T.R + (e[j] * Math.sin(a) + n[j] * Math.cos(a)) * d)), p = q.map((c) => c * (T.R + T.alt(q))); if (ok(p)) return p; } return null;      // nowhere just now: it is asked again
  }
  // cast near there: it bites if the hour and the rod are right, and one is told if they are not
  fish(pos) {
    const g = this.g, L = this.L; if (!L || L.way !== 'fish' || far(pos, this.spot) > 80) return null; if (g.work.C.level('rod') < TAKES.fish) { g.face.tell(`Something huge is down there. It takes a rod of level ${TAKES.fish}`); return null; } if (!bitesAt(L, g.sky.clock?.sun ?? 1)) { g.face.tell(`Something huge is down there. It bites ${{ night: 'at night', day: 'by day', dawn: 'at dawn or dusk' }[L.hour]}`); return null; }
    const all = g.place.eco.fish; if (!all.length) return null; const s = all.reduce((a, b) => (b.size > a.size ? b : a)); return { spec: { ...s, size: Math.max(2.4, s.size * 1.8) }, pulls: 5 };
  }
  take(T) { this.g.acts.act('reach', 1); this.g.place.parts.finds?.take(T.find); this.won(); }
  won() {
    const g = this.g, L = this.L, w = g.body?.world; if (!L) return; this.had[keyOf(w)] = 1; if (L.id.startsWith('mod:')) g.hunt.module(L.id.slice(4)); else { const C = g.work.C, it = partThing(L.id); C.arms = give(C.arms, L.id); g.work.changed = true; g.bus.emit('module', { item: it }); g.face.gain(it, 1, { first: true }); } g.bus.emit('find', { kind: 'legend', pos: g.walker.pos }); g.bus.emit('goal', { kind: 'legend', text: L.id.startsWith('mod:') ? 'Prism 5' : part(L.id).name }); g.save();
  }
  // those one has not got, the nearest first, for the page of the weapons
  where(place) { const g = this.g, S = g.work.C.arms; return legendsNear(g.sys, g.body?.world, 7).filter((q) => q.L.place === place && !this.had[keyOf(q.world)] && !has(S, q.L.id)).map((q) => ({ id: q.L.id, near: q.near, text: `${q.near ? `${q.world.name}${q.sun ? `, star ${q.sun}` : ''}` : 'On this planet'}: ${says(q.L)[0].toLowerCase()}${says(q.L).slice(1)}`, needs: (() => { const n = needs(q.L); return n && g.work.C.level(n[0]) < n[1] ? `${n[0] === 'rod' ? 'Fishing rod' : 'Cutter'} level ${n[1]}` : ''; })() })); }
}
