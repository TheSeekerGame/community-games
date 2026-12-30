// The old machines and the player: each wants so many of one heap, once, and gives rich ore for it. The rules: craft/asks.js.
// Kept with the world: memory.asks[id] = { h, n, k (in already), t (met, seconds), done, owes (its gift was not taken yet) }
//   offer(machine) -> a target | null      give(target)      now -> { h, n, have } | null: the one met last in this world that still waits; what one carries counts      hud(state)
import { askOf, giftOf } from '../craft/asks.js';
import { have, pay, nameOf } from '../craft/heaps.js';

export class Requests {
  constructor(game) { this.g = game; this.s = {}; this.L = []; }
  of(m) { const g = this.g, L = g.place.memory.asks || (g.place.memory.asks = {}); if (L[m.id]?.h || L[m.id]?.done) return L[m.id]; g.face.found('machine', m.id, m.pos); g.goals.t = 0; return (L[m.id] = { ...askOf(m.site), k: 0, t: Math.round(Date.now() / 1000), done: 0 }); }
  offer(m) { const a = this.of(m); if (a.done && !a.owes) return null; const n = a.owes ? 0 : Math.min(have(this.g.satchel, a.h), a.n - a.k); return { type: 'machine', pos: m.pos.map((c, i) => c + m.up[i] * 1.1), reach: 3.4, bias: 0.9, name: 'Old machine', verb: a.owes ? 'take rich ore' : n ? `give ${n} ${nameOf(a.h).toLowerCase()}` : '', m, a, n }; }
  give(T) {
    const g = this.g, { a, n, m } = T, W = g.work; if (a.owes) return this._gift(a); const it = g.satchel.find((x) => have([x], a.h)); if (!n || !pay(g.satchel, [{ k: a.h, n }])) { g.bus.emit('ui-no', {}); return; }
    W._spent(); W.changed = true; a.k += n; g.acts.act('reach', 0.9); g.fxs?.play?.('gather', { pos: T.pos, colors: it.colors, chord: it.chord }); g.bus.emit('machine-fed', { kind: a.h, left: a.n - a.k, pos: T.pos, item: it });
    if (a.k >= a.n) { a.done = a.owes = 1; const M = g.place.memory; if (M.found) M.found = M.found.filter((x) => x.id !== m.id || x.kind !== 'machine'); const q = g.place.parts.ruins.next(m.pos, (id) => M.asks[id]?.done); W.later(1.6, () => { this._gift(a); if (q && g.place?.memory === M) { g.face.found('machine', q.id, q.pos); W.later(2.6, () => g.bus.emit('notice', { text: 'Another old machine is on your map' })); } }); }
    g.goals.t = 0; g.save();
  }
  _gift(a) { const g = this.g; if (!a.owes || !g.place) return; const it = giftOf(a); g.work.keep(it); a.owes = 0; g.face.gain(it, it.count); g.bus.emit('gather', { item: it, spec: null, world: g.body?.world, first: false }); g.save(); }
  get now() { const L = this.g.body && this.g.place?.memory.asks; let b = null; if (L) for (const id in L) if (L[id].h && !L[id].done && (!b || L[id].t >= b.t)) b = L[id]; return b && { h: b.h, n: b.n, have: Math.min(b.n, b.k + have(this.g.satchel, b.h)) }; }
  // over one that is near: what it wants
  hud(s) { const g = this.g; s.ask = null; if (g.mode !== 'foot' || g.walker.inside || g.scene) return; for (const m of g.place?.parts.ruins?.machines?.(g.walker.pos, 16, this.L) || []) { const a = this.of(m), p = !a.done && g.face.screen(m.pos.map((c, i) => c + m.up[i] * 2.5)); if (p) s.ask = Object.assign(this.s, { x: p.x, y: p.y, h: a.h, n: a.n, have: a.k }); } }
}
