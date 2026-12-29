// Where each kind of animal likes to be, of those that walk in herds or run about in small groups (life/herd.js). One kind keeps to the water's edge and wades,
// one lives in the open before a wood and comes to its rim in the dusk, one stays in the open. Who does what is drawn anew for each world.
//   kind(spec) -> 'brink' | 'rim' | 'open'      settle(at, spec, key) -> { at, rim } a better place near `at`, if there is one within 110 m (150 to water), and the rim it comes to
// Only on worlds that have edges (universe/world.js): where somebody has been before, everybody stays where they were met.
import { Rng } from '../core/hash.js';
import { norm, TAU } from '../core/math.js';
import { Edges } from '../planet/edges.js';
import { bearing, onGround } from './creature-move.js';

const W = [0, 0, 0];
export class Haunts {
  constructor(terra, world, eco) {
    this.T = terra; this.level = terra.sea ?? world.land.sheet ?? null; this.E = new Edges(terra, eco); this.told = new Map(); this.wade = new Map(); this.kinds = new Map(); const r = new Rng(world.seed, 'haunt'), wood = this.E.trees.length > 0, L = [...(this.level !== null ? ['brink'] : []), ...(wood ? ['rim'] : []), 'open', ...(wood ? ['rim'] : [])];
    for (const role of ['grazer', 'critter']) { const at = r.int(0, L.length - 1); eco.fauna.filter((s) => s.role === role && s.medium === 'ground').forEach((s, i) => this.kinds.set(s, L[(at + i) % L.length])); }
    const herds = [...this.kinds.keys()].filter((s) => s.role === 'grazer' && s.veil < 0); if (this.level !== null && herds.length > 1 && !herds.some((s) => this.kinds.get(s) === 'brink')) this.kinds.set(r.pick(herds), 'brink');      // where there is water somebody wades
  }
  kind(s) { return this.kinds.get(s) || null; }
  deep(p) { return this.level === null ? 0 : Math.max(0, this.level - this.T.altAt(p)); }      // how deep the water is, that of a mirror pan too
  // who lives here: near water mostly those that wade, else whoever the cell has drawn
  who(at, s, key) {
    if (this.level === null || (s.role !== 'grazer' && s.role !== 'critter') || key % 10 > 7 || this.kind(s) === 'brink') return s; let q = this.wade.get(key); if (q === undefined) {
      if (this.wade.size > 900) this.wade.clear(); q = null; const up = norm(at); for (let i = 0; i < 18 && !q; i++) if (this.deep(onGround(this.T, at, bearing(up, i * 2.4), 20 + i * 8, 0, W)) > 0.3) for (const [x, k] of this.kinds) if (k === 'brink' && x.role === 'grazer' && x.veil < 0) { q = x; break; } this.wade.set(key, q); }
    return q || s;
  }
  // a place in shallow water within reach of `from`: out along some way, and back to where it is as deep as wanted. null: none that way
  shallow(from, way, reach, want, to) {
    let a = 0, b = reach; const deep = (m) => this.level - this.T.altAt(onGround(this.T, from, way, m, 0, to)), wet = deep(0) > want; if (this.level === null || (deep(reach) > want) === wet) return null; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if ((deep(m) > want) === wet) a = m; else b = m; } return deep((a + b) / 2) > 0.03 ? to : null;
  }
  settle(at, s, key) {
    let q = this.told.get(key); if (q) return q; q = { at, rim: null, haunt: null }; if (this.told.size > 600) this.told.clear(); this.told.set(key, q); const k = this.kind(s); if (!k) return q; const T = this.T, E = this.E, up = norm(at), a0 = (key % 97) / 97 * TAU, wood = (p) => { const u = norm(p), a = T.alt(u); return this.level !== null && a < this.level + 0.5 ? 1 : E.wood(u[0], u[1], u[2], T.o); };
    if (k === 'open' && (!E.trees.length || wood(at) < 0.1)) return q;
    for (let i = 0; i < 40; i++) {
      onGround(T, at, bearing(up, a0 + i * 2.4), 14 + (k === 'brink' ? 3.6 : 2.4) * i, 0, W);
      if (k === 'brink') { const over = this.level - T.altAt(W); if (over < 0.1) continue; if (!this.shallow(at, bearing(up, a0 + i * 2.4), 14 + 3.6 * i, s.size * 0.06, W)) continue; q.at = W.slice(); q.haunt = k; return q; }
      const w = wood(W); if (k === 'open') { if (w > 0.06) continue; q.at = W.slice(); return q; }
      if (w < 0.2 || w > 0.44) continue; const u = norm(W), out = E.out(u[0], u[1], u[2]); if (out === null) continue; q.rim = W.slice(); q.haunt = k;      // by day some way out before it
      E.axes(u[0], u[1], u[2]); const v = [0, 1, 2].map((j) => E.f[j] * Math.cos(out) - E.e[j] * Math.sin(out)); for (const m of [42, 30, 20]) if (wood(onGround(T, q.rim, v, m, 0, W)) < 0.12) { q.at = W.slice(); break; } return q;
    }
    return q;
  }
}
