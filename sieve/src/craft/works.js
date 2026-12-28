// The machines of a plot, and what goes from one to the other. Pure, in steps, so that it can run for the hours one was away.
//   collector  s: { it (item it collects), every (seconds for one), t, n }       box  s: { L: [items] }        refiner  s: { L: [items], t, out }
//   belt       s: { on: [{ it, k }] }     k: 0..1 how far along
//   a dome near by makes the collectors and refiners faster (plot.power, craft/build.js)
//   run(plot, secs, makes) -> how much was made        give(piece, item, n) -> n taken in       offered(piece) -> item | null      take(piece, n) -> item | null
import { canRefine, refine, NEEDS, ADDS } from './refine.js';
import { rate, hold, traits } from './build.js';

export const HEAPS = 8, HEAP = 200, HOLD = 40, IN = 24, COOK = 9, SPEED = 2.2, GAP = 0.6;      // a refiner's seconds; a belt's m/s and the way between two pieces on it
const same = (a, b) => a.kind === b.kind && (a.species ?? a.seed) === (b.species ?? b.seed), of = (it, n) => ({ ...it, count: n });
const state = (p) => p.s || (p.s = p.t === 'box' ? { L: [] } : p.t === 'refiner' ? { L: [], t: 0, out: null } : p.t === 'belt' ? { on: [] } : { it: null, every: 10, t: 0, n: 0 });
export function give(p, it, n = 1) {
  const s = state(p); if (p.t === 'box') { const h = s.L.find((x) => same(x, it)); if (h) { const m = Math.min(n, HEAP - h.count); h.count += m; return m; } if (s.L.length >= HEAPS) return 0; const m = Math.min(n, HEAP); s.L.push(of(it, m)); return m; }
  if (p.t === 'refiner') { const h = s.L.find((x) => same(x, it)); if (h) { const m = Math.min(n, IN - h.count); h.count += m; return m; } if (s.L.length >= 2 || (s.L.length === 1 && !pair(s.L[0], it))) return 0; s.L.push(of(it, Math.min(n, IN))); return Math.min(n, IN); } return 0;
}
// which of the two is made better by the other; what is worth more already is the one that is spared
function pair(a, b) { const big = (x) => of(x, 99); const p = canRefine(big(a), big(b)), q = canRefine(big(b), big(a)); if (!p && !q) return null; if (p && q) return (a.refined || 0) >= (b.refined || 0) ? [a, b] : [b, a]; return p ? [a, b] : [b, a]; }
const digs = (p) => p.t === 'collector' || p.t === 'pocket';
export function offered(p) { const s = state(p); if (digs(p)) return s.it && s.n >= 1 ? of(s.it, s.n) : null; if (p.t === 'refiner') return s.out?.count > 0 ? s.out : null; if (p.t === 'box') return s.L[(s.at = (s.at || 0) % Math.max(1, s.L.length))] || null; return null; }
export function take(p, n = 1) {
  const s = state(p), it = offered(p); if (!it) return null; n = Math.min(n, it.count); const out = of(it, n); if (digs(p)) s.n -= n; else if (p.t === 'refiner') { s.out.count -= n; if (s.out.count <= 0) s.out = null; } else { it.count -= n; if (it.count <= 0) s.L.splice(s.L.indexOf(it), 1); else s.at++; } return out;
}
export const lengthOf = (a, b) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - 1.4);
// one piece at a time, or two: with a core always, with something clear in it now and then
function got(plot, p, s) { let k = p.core ? 2 : 1; const e = p.t === 'pocket' ? 0 : traits(plot.d.mats?.[p.m]).extra; if (e) { s.e = (s.e || 0) + e; if (s.e >= 1) { s.e -= 1; k++; } } return k; }
// why a machine stands still, or null: { why: 'full' } | { why: 'need', it (one more of this) | null (two materials) }
export function stuck(plot, p) {
  const s = state(p); if (digs(p)) return s.it && s.n >= hold(plot, p) ? { why: 'full', it: s.it } : null; if (p.t === 'box') return s.L.length && (s.L.length >= HEAPS || s.L.some((x) => x.count >= HEAP)) && plot.d.p.some((q) => q.t === 'belt' && q.b === p.n && state(q).on.some((o) => o.k >= 0.99)) ? { why: 'full', it: null } : null; if (p.t !== 'refiner') return null;
  if ((s.out?.count || 0) >= hold(plot, p)) return { why: 'full', it: s.out }; if (s.L.length < 2) return { why: 'need', it: null }; const q = pair(s.L[0], s.L[1]); return !q ? { why: 'need', it: null } : q[0].count < NEEDS ? { why: 'need', it: q[0] } : q[1].count < ADDS ? { why: 'need', it: q[1] } : s.out && !same(s.out, refine(q[0], q[1], 2)) ? { why: 'full', it: s.out } : null;
}
export function step(plot, dt, makes = 2) {
  let made = 0; for (const p of plot.d.p) {
    if (digs(p)) { const s = state(p), H = hold(plot, p); if (!s.it || s.n >= H) { s.t = 0; continue; } s.t += dt * rate(plot, p); while (s.t >= s.every && s.n < H) { s.t -= s.every; const k = got(plot, p, s); s.n += k; made += k; } }
    else if (p.t === 'refiner') { const s = state(p); if (s.L.length === 2) { const q = pair(s.L[0], s.L[1]); if (q && q[0].count >= NEEDS && q[1].count >= ADDS) { const r = refine(q[0], q[1], makes); if (!s.out || (same(s.out, r) && s.out.count < hold(plot, p))) { s.t += dt * rate(plot, p); while (s.t >= COOK && q[0].count >= NEEDS && q[1].count >= ADDS && (s.out?.count || 0) < hold(plot, p)) { s.t -= COOK; q[0].count -= NEEDS; q[1].count -= ADDS; const k = makes * (p.core ? 2 : 1); if (s.out) s.out.count += k; else { s.out = r; r.count = k; } made += k; } if (s.L.some((x) => x.count <= 0)) s.L = s.L.filter((x) => x.count > 0); } } } }
  }
  for (const p of plot.d.p) if (p.t === 'belt') { const a = plot.piece(p.a), b = plot.piece(p.b), s = state(p); if (!a || !b) continue; const l = lengthOf(a, b), v = SPEED / l * dt, gap = GAP / l; let front = 2; for (let i = 0; i < s.on.length; i++) { const o = s.on[i]; o.k = Math.min(1, front - gap, o.k + v); if (o.k >= 1 && give(b, o.it, 1)) { s.on.splice(i--, 1); continue; } front = o.k; } const last = s.on[s.on.length - 1]; if ((!last || last.k >= gap) && s.on.length < 40) { const o = offered(a); if (o && wants(b, o)) { const it = take(a, 1); if (it) s.on.push({ it, k: 0 }); } } }
  return made;
}
const wants = (b, it) => { if (b.t === 'box') { const L = state(b).L, h = L.find((x) => same(x, it)); return h ? h.count < HEAP : L.length < HEAPS; } if (b.t === 'refiner') { const L = state(b).L, h = L.find((x) => same(x, it)); return h ? h.count < IN : L.length === 0 || (L.length === 1 && !!pair(L[0], it)); } return false; };
// the time one was away, in steps no longer than a belt can follow
export function run(plot, secs, makes = 2) { let made = 0; const n = Math.min(6000, Math.ceil(secs / 0.27)), dt = secs / Math.max(1, n); for (let i = 0; i < n; i++) made += step(plot, dt, makes); return made; }
export { state };
