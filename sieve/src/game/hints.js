// What one has heard of the suns about: within 20 light years of any sun one has been to, the family of its planet, and no more: not its type, not its name.
// Only where the next generation of worlds is on, for the old one has no families. Worked out a little each frame, nearest first, since far out a sun takes its time.
//   hints.of(p) -> 'counted' 'hollow' 'harsh' 'living' or null      also null while it is not worked out yet
//   hints.update(ms = 1) -> true when something new is known      hints.all() -> the suns one has heard of      hints.add(p): one has been to p
import { planetOf, GEN } from '../universe/types.js';
import { place } from '../core/numbers.js';
import { sunAt } from '../space/lattice.js';
import { SunList } from '../space/stars.js';

export const HEARD = 20;
export class Hints {
  constructor({ stars, been = [] }) { this.stars = stars; this.on = GEN.now > 0; this.F = new Map(); this.done = new Set(); this.todo = []; this.Q = []; this.i = 0; this.L = new SunList(4096); for (const p of been) this.add(+p); }
  add(p) { if (this.on && p > 0 && !this.done.has(p)) { this.done.add(p); this.todo.push(p); } }
  // those about `p` first
  from(p) { if (this.todo.length < 2) return; const h = sunAt(p), q = [0, 0, 0], d = new Map(this.todo.map((x) => { sunAt(x, q); return [x, Math.hypot(q[0] - h[0], q[1] - h[1], q[2] - h[2])]; })); this.todo.sort((a, b) => d.get(b) - d.get(a)); }
  of(p) { return this.F.get(p) || null; }
  all() { return this.F.keys(); }
  get busy() { return this.i < this.Q.length || this.todo.length > 0; }
  update(ms = 1) {
    if (!this.busy) return false; const t = performance.now(); let news = false; do {
      if (this.i >= this.Q.length) { const c = this.todo.pop(); if (!c) break; const h = sunAt(c), L = this.L; L.c = 0; this.stars.gather(place(c), HEARD + 30, L, true);      /* the suns stand off their places in the net, which is what gather() goes by */ const n = L.c, q = []; for (let i = 0; i < n; i++) { const d = Math.hypot(L.at[i * 3] - h[0], L.at[i * 3 + 1] - h[1], L.at[i * 3 + 2] - h[2]); if (d <= HEARD && !this.F.has(L.n[i])) q.push([L.n[i], d]); } this.Q = q.sort((a, b) => a[1] - b[1]).map((x) => x[0]); this.i = 0; continue; }
      const p = this.Q[this.i++], P = planetOf(p); this.F.set(p, P?.family || ''); if (P) news = true;
    } while (performance.now() - t < ms); return news;
  }
}
