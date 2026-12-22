// Essence: what everything is made of. { seed: uint32, chord: number[8] summing to 1 }.
// One operation, cross(), is behind gathering, brewing, planting, baiting and tuning.
import { N, MUL } from './tones.js';
import { hash2, mix32 } from '../core/hash.js';

export function normalize(v) {
  let s = 0; for (let i = 0; i < N; i++) s += v[i];
  const o = new Array(N);
  if (s <= 1e-9) { o.fill(0); o[0] = 1; return o; }
  for (let i = 0; i < N; i++) o[i] = v[i] / s;
  return o;
}
export const pure = (t) => { const o = new Array(N).fill(0); o[t] = 1; return o; };
// keep a chord a chord: strong natures stay, traces go (at most `keep` survive)
export function sharpen(v, power = 1.5, keep = 4) {
  const w = v.map((x) => Math.pow(Math.max(0, x), power));
  const cut = [...w].sort((a, b) => b - a)[Math.min(keep, N) - 1];
  const s = w.reduce((a, b) => a + b, 0) || 1;
  return normalize(w.map((x) => (x < cut || x / s < 0.045 ? 0 : x)));
}
export function combine(a, b) {                               // natures multiplied, nature by nature
  const o = new Array(N).fill(0);
  for (let i = 0; i < N; i++) if (a[i]) for (let j = 0; j < N; j++) if (b[j]) o[MUL[i][j]] += a[i] * b[j];
  return o;
}
// `agent` worked into `base`: some of each, and what they make together. Order matters.
export function cross(base, agent, w = 0.4, spark = 0.9, power = 1.5) {
  const both = combine(base.chord, agent.chord), v = new Array(N);
  for (let i = 0; i < N; i++) v[i] = base.chord[i] * (1 - w) + agent.chord[i] * w + both[i] * spark * w;
  return { seed: hash2(base.seed, mix32(agent.seed ^ 0x51ab3e)), chord: sharpen(normalize(v), power) };
}
export function kinship(a, b) {                               // 0 strangers .. 1 the same chord
  let d = 0, x = 0, y = 0;
  for (let i = 0; i < N; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
  return d / (Math.sqrt(x * y) || 1);
}
export function ranked(chord) {                               // natures, strongest first, those present
  return chord.map((v, i) => [v, i]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[1]);
}
