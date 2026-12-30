// A thing one orders as something to look at: its body as loose triangles, and how it is best held up.
//   formOf(id, mark, tints) -> { n, pos, nor, col, glow, slot, r, h }, kept      LEAN[id]      yawOf(id, angle)
import { gearTool } from '../craft/gear-model.js';

export const LEAN = { rod: 0.62, cutter: 0.32, scanner: 0.2, bike: 0.08, scooter: 0.12, drive: 0.1 };          // long things lie across the picture
const FLAT = { cutter: 0.75, scanner: 0.8, rod: 0.9, wing: 0.7 };
export const yawOf = (plan, a) => (FLAT[plan] ? Math.sin(a) * FLAT[plan] : a);          // flat ones swing to and fro, so that they are never a mere edge
const forms = new Map();
export function formOf(id, mark = 1, tints = null) { const k = `${id}|${mark}|${tints}`; let f = forms.get(k); if (!f) { if (forms.size > 60) { for (const o of forms.values()) o.geo?.dispose(); forms.clear(); } forms.set(k, f = take(gearTool({ id, mark, tints }).geometry)); } return f; }
function take(g) {
  const I = g.index.array, n = I.length / 3, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, M = g.attributes.mat.array, b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], f = { n, pos: new Float32Array(n * 9), nor: new Float32Array(n * 9), col: new Float32Array(n * 9), glow: new Float32Array(n * 3), slot: new Int8Array(n).fill(-1), r: 0, h: 0 };
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], P[i + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], P[i + k]); } const c = [0, 1, 2].map((k) => (b[k * 2] + b[k * 2 + 1]) / 2); f.h = (b[3] - b[2]) / 2;
  for (let k = 0; k < I.length; k++) { const a = I[k] * 3, o = k * 3; for (let j = 0; j < 3; j++) { f.pos[o + j] = P[a + j] - c[j]; f.nor[o + j] = N[a + j] / 127; f.col[o + j] = C[a + j]; } f.glow[k] = M[I[k] * 4] / 64; f.r = Math.max(f.r, Math.hypot(f.pos[o], f.pos[o + 2])); } g.dispose?.(); return f;
}
