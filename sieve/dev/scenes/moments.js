// Bodies of moments (src/moments), many at once, for looking at the generator:
//   dev/viewer.html?scene=moments&from=0&count=24&cols=6&tier=0&field=0&world=1000&sun=0.4&ground=0&cam=60,-12,30,14
//   window.lay({ from, count, tier, field }) lays others; the clock runs from ?t
import { momentOf, traits } from '../../src/moments/plan.js';
import { growth } from '../../src/moments/body.js';
import { Show } from '../../src/moments/show.js';
export async function make(ctx) {
  const { stage, world, params, onFrame, add } = ctx, num = (k, d) => (params.has(k) ? Number(params.get(k)) : d), S = { from: num('from', 0), count: num('count', 24), cols: num('cols', 6), tier: num('tier', 0), field: num('field', 0) }; let L = [];
  const lay = window.lay = (o = {}) => { Object.assign(S, o); for (const x of L) { stage.remove(x.s.mesh); x.s.dispose(); } L = []; const out = []; for (let i = 0; i < S.count; i++) { const m = momentOf((S.from + i) * 7919 + 3, world, { tier: S.tier, field: !!S.field }); if (!S.field) { m.company = 'one'; } const n0 = m.n; m.size = S.field ? 9 : 12; const g = growth(m); if (!g.d) m.n = 1; const s = new Show(m, g.b, g.d, 1); m.n = n0; const c = i % S.cols, r = Math.floor(i / S.cols), x = (c - (S.cols - 1) / 2) * 14; if (S.field) { s.field(new Float32Array(4), new Float32Array([0.6, 1, 0.4]), 1000, 0, 0); s.u.uAct.value.x = 0; }
    add(s.mesh, [x, (Math.floor(S.count / S.cols) - 1 - r) * 11, 0]); L.push({ s, m }); out.push(`${S.from + i} ${traits(m)} n${m.n}`); } window.NAMES = out; return out; }; lay();
  onFrame((dt, t) => { for (const x of L) x.s.set(S.field ? 500 + t : t + 20, S.field ? null : { come: 1, seen: 1, head: num('head', 0.9), pitch: 0, bank: 0 }); });
}
