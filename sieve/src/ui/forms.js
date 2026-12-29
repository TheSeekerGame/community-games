// A tool as something to look at: its body as loose triangles, each knowing which of its places it belongs to, and how it is best held up.
//   formOf(model, plan, picks, stats) -> { n, pos, nor, col, glow, slot, r, h }, kept      LEAN[plan]      yawOf(plan, angle)
import { PLANS } from '../craft/plans.js';
import { propsOf } from '../craft/matter.js';
import { upOf } from '../craft/refine.js';
import { hash2, hashStr } from '../core/hash.js';

export const LEAN = { rod: 0.62, cutter: 0.32, scanner: 0.2, bike: 0.08, scooter: 0.12, drive: 0.1 };          // long things lie across the picture
const FLAT = { cutter: 0.75, scanner: 0.8, rod: 0.9, wing: 0.7 };
export const yawOf = (plan, a) => (FLAT[plan] ? Math.sin(a) * FLAT[plan] : a);          // flat ones swing to and fro, so that they are never a mere edge
// ---- a model taken apart into triangles that know which place they belong to: it is built once more for every
// place with another colour there, and whatever changed colour is that place's
const forms = new Map();
export function formOf(model, plan, picks, stats) {
  const S = PLANS[plan].slots, parts = S.map((s) => { const x = picks[s.id]; return x ? { slot: s.id, kind: x.kind, species: x.species ?? x.seed, tint: x.tint || [0.4, 0.42, 0.45], props: propsOf(x), up: upOf(x) } : { slot: s.id, kind: 'none', species: 0, tint: [0.2, 0.22, 0.25], props: {} }; });
  const id = `${plan}|${parts.map((p) => `${p.kind}${p.species}`).join('|')}|${stats?.band || 0}`; if (forms.has(id)) return forms.get(id);
  const seed = parts.reduce((h, p) => hash2(h, p.species), hashStr(plan)), make = (n) => model({ id: plan, seed, stats: stats || {}, parts: parts.map((p, i) => (i === n ? { ...p, tint: p.tint[0] > p.tint[2] ? [0.05, 0.08, 0.7] : [0.7, 0.08, 0.05] } : p)) }).geometry, f = take(make(-1));
  S.forEach((_, i) => { const g = make(i), q = g.index.array, c = g.attributes.color.array; for (let k = 0; k < q.length && k < f.n * 3; k++) { const a = q[k] * 3; if (Math.abs(c[a] - f.col[k * 3]) + Math.abs(c[a + 1] - f.col[k * 3 + 1]) + Math.abs(c[a + 2] - f.col[k * 3 + 2]) > 0.004) f.slot[(k / 3) | 0] = i; } g.dispose?.(); }); if (forms.size > 60) { for (const o of forms.values()) o.geo?.dispose(); forms.clear(); } forms.set(id, f); return f;
}
function take(g) {
  const I = g.index.array, n = I.length / 3, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, M = g.attributes.mat.array, b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], f = { n, pos: new Float32Array(n * 9), nor: new Float32Array(n * 9), col: new Float32Array(n * 9), glow: new Float32Array(n * 3), slot: new Int8Array(n).fill(-1), r: 0, h: 0 };
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], P[i + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], P[i + k]); } const c = [0, 1, 2].map((k) => (b[k * 2] + b[k * 2 + 1]) / 2); f.h = (b[3] - b[2]) / 2;
  for (let k = 0; k < I.length; k++) { const a = I[k] * 3, o = k * 3; for (let j = 0; j < 3; j++) { f.pos[o + j] = P[a + j] - c[j]; f.nor[o + j] = N[a + j] / 127; f.col[o + j] = C[a + j]; } f.glow[k] = M[I[k] * 4] / 64; f.r = Math.max(f.r, Math.hypot(f.pos[o], f.pos[o + 2])); } g.dispose?.(); return f;
}
