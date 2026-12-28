// What a dome looks like comes from what it is made of. Pure: no screen, no game. Three parts, each of a material of its own:
//   shell    its kind gives the outline, its nature the plan (round, lobed, cut in flats ...), the very species how many and how high
//   frame    its kind gives the pattern of the joints, its nature what stands round it, the species how many and how thick
//   core     its kind gives the windows, its nature what is on top, the species how many and how large
// and every two of them together one thing more: which sheets the frame's colour is on, where the lines of light run, what edges the windows.
// The same three always give the same dome; the same three the other way round give another.
//   designOf(base, id, shell, frame, core) -> D     D: { R, H, prof, plan, frame, limbs, windows, crown, paint, lines, trim, seed, key } and what base has
//   PARTS                                [id in a piece, name]      planAt(D, a, y)     how much further out than round the shell is there
//   limbsAt(D, openings)                 the angles at which something stands round it, clear of doors and tubes
//   radiusIn(prof, H, y), heightIn(prof, H, d)
import { hash2, hash3, unit } from '../core/hash.js';

export const PARTS = [['m', 'shell'], ['f', 'frame'], ['c', 'core']], STEPS = 96;
export const KINDS = ['metal', 'wood', 'stone', 'crystal', 'fibre', 'heart', 'scrap'];
export const OUTLINE = { metal: 'dome', wood: 'pod', stone: 'tiers', crystal: 'peak', fibre: 'tent', heart: 'onion', scrap: 'saucer' };
export const JOINTS = { metal: 'ribs', wood: 'lattice', stone: 'cells', crystal: 'triangles', fibre: 'spiral', heart: 'arches', scrap: 'patches' };
export const WINDOWS = { metal: 'band', wood: 'arch', stone: 'port', crystal: 'lozenge', fibre: 'slit', heart: 'eye', scrap: 'patch' };
export const PLANS = ['round', 'lobes', 'flats', 'cushions', 'twist', 'pleats', 'eaves', 'rings'], LIMBS = ['collar', 'buttress', 'fins', 'halo', 'blades', 'studs', 'petals', 'masts'], CROWNS = ['lens', 'dish', 'stacks', 'ring', 'rotor', 'crystals', 'bud', 'spire'];
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const idOf = (it) => (it?.species ?? it?.seed ?? 7) >>> 0, kindOf = (it) => (OUTLINE[it?.kind] ? it.kind : 'metal'), toneOf = (it) => { if (it?.tone >= 0 && it.tone < 8) return it.tone | 0; const c = it?.chord; if (c?.length) { let b = 0; for (let i = 1; i < 8; i++) if (c[i] > c[b]) b = i; return b; } return it ? idOf(it) % 8 : 0; };
export const keyOf = (it) => `${kindOf(it)}${idOf(it)}.${toneOf(it)}`;

// ---- the outline: how far out the shell is at height y, for a dome of radius R and plain height h. q, 0..1, is the species' own
const round = (v, p, q) => Math.pow(Math.cos(Math.asin(Math.pow(clamp(v, 0, 1), 1 / q))), p);
const LINE = {
  dome: (R, h, q) => { const H = h * (0.97 + 0.2 * q); return [H, (y) => R * round(y / H * 0.985, 0.82, 0.92)]; },
  pod: (R, h, q) => { const H = h * (1.32 + 0.26 * q); return [H, (y) => R * round(y / H * 0.985, 0.95, 0.94)]; },
  tiers: (R, h, q) => { const H = Math.max(h * (1.1 + 0.18 * q), 4.3), a = 2.85, n = H - a > 2.6 ? 3 : 2, s = (H - a - 0.12) / n, W = [0, 0.74, 0.5, 0.3]; return [H, (y) => { if (y <= a) return R * (1 - 0.05 * y / a); const v = (y - a) / s, k = Math.min(n - 1, Math.floor(v)), r = W[k + 1], w = v - k; if (y > H - 0.12) return R * (r + (0.14 - r) * (y - H + 0.12) / 0.12); const was = k ? W[k] - 0.03 : 0.95, d = 0.14 / s; return R * (w < d ? was + (r - was) * w / d : r - 0.03 * (w - d) / (1 - d)); }]; },
  peak: (R, h, q) => { const H = h * (1.42 + 0.4 * q), a = 1.8; return [H, (y) => R * (y < a ? 1 - 0.03 * y / a : 0.97 - 0.87 * (y - a) / (H - a))]; },
  tent: (R, h, q) => { const H = h * (1.5 + 0.35 * q), a = 2; return [H, (y) => R * (y < a ? 1 - 0.03 * y / a : 0.09 + 0.88 * Math.pow(1 - (y - a) / (H - a), 1.65))]; },
  onion: (R, h, q) => { const H = h * (1.36 + 0.24 * q), a = Math.min(2.7, H * 0.52); return [H, (y) => R * (y < a ? 1 + 0.06 * Math.sin(Math.PI * y / a) : 0.08 + 0.92 * (0.5 + 0.5 * Math.cos(Math.PI * Math.pow((y - a) / (H - a), 0.88))))]; },
  saucer: (R, h, q) => { const H = Math.max(4.1, h * (0.92 + 0.16 * q)), a = 2, k = 0.08 + 0.05 * q; return [H, (y) => R * (y < a ? 1 + k * Math.sin(y / a * Math.PI / 2) : (1 + k) * Math.max(0.12, round((y - a) / (H - a) * 0.985, 0.9, 1.5)))]; },
};
export function radiusIn(P, H, y) { if (y >= H) return 0; const v = Math.max(0, y) / H * STEPS, i = Math.min(STEPS - 1, Math.floor(v)); return P[i] + (P[i + 1] - P[i]) * (v - i); }
export function heightIn(P, H, d) { if (d <= P[STEPS]) return H; for (let i = STEPS - 1; i >= 0; i--) if (P[i] >= d) return (i + (P[i] - d) / (P[i] - P[i + 1] || 1)) / STEPS * H; return 0; }

// ---- the plan: 1 where it is round, more where it stands out; nothing at the foot and at the top
export function planAt(D, a, y) {
  const { kind, n, k } = D.plan; if (kind === 'round') return 1; const h = ease(0, 0.7, y) * (1 - ease(D.H * 0.8, D.H, y)); let v = 0;
  if (kind === 'lobes') v = k * (0.5 + 0.5 * Math.cos(n * a)); else if (kind === 'twist') v = k * (0.5 + 0.5 * Math.cos(n * a + y * 1.15)); else if (kind === 'cushions') v = k * Math.abs(Math.sin(n * a / 2)); else if (kind === 'rings') v = k * (1 - ((y / D.plan.wave) % 1));
  else if (kind === 'flats') { const s = TAU / n, t = ((a % s) + s) % s - s / 2; v = k / Math.cos(t) - 1; } else if (kind === 'pleats') { const t = ((a * n / TAU) % 1 + 1) % 1; v = k * (1 - Math.abs(t * 2 - 1)); } else if (kind === 'eaves') return 1 + ease(0, 0.7, y) * k * Math.exp(-(((y - 2.72) / 0.5) ** 2)) * (0.3 + 0.7 * Math.abs(Math.cos(n * a / 2)));
  return 1 + v * h;
}
const memo = new Map();
export function designOf(base, id, shell, frame, core) {
  const key = `${id}|${keyOf(shell)}|${keyOf(frame)}|${keyOf(core)}`, was = memo.get(key); if (was) return was;
  const s = idOf(shell), f = idOf(frame), c = idOf(core), u = (x, k) => unit(hash2(x, 0x5e11 + k)), n = (x, k, a, b) => a + Math.floor(u(x, k) * (b - a + 1) * 0.9999), R = base.R, big = R > 7 ? 2 : R > 5 ? 1 : 0;
  const [H, line] = LINE[OUTLINE[kindOf(shell)]](R, base.H, u(s, 1)), prof = new Float64Array(STEPS + 1); for (let i = 0; i <= STEPS; i++) prof[i] = Math.max(R * 0.08, line(i / STEPS * H));
  const plan = PLANS[toneOf(shell)], P = { round: [0, 0], lobes: [n(s, 2, 4, 7) + big, 0.12 - big * 0.02], flats: [n(s, 2, 5, 8) + big, 0.97], cushions: [n(s, 2, 6, 10) + big * 2, 0.095 - big * 0.015], twist: [n(s, 2, 4, 6) + big, 0.13 - big * 0.02], pleats: [n(s, 2, 9, 14) + big * 3, 0.08 - big * 0.01], eaves: [n(s, 2, 5, 9) + big * 2, 0.17 - big * 0.03], rings: [0, 0.075 - big * 0.01] }[plan];
  const D = { ...base, t: id, H, prof, key, seed: hash3(s, f, c), plan: { kind: plan, n: P[0], k: P[1], wave: 0.75 + 0.4 * u(s, 3) },
    frame: { kind: JOINTS[kindOf(frame)], n: base.gores + n(f, 1, -2, 3), rows: 5 + big + n(f, 2, 0, 2), w: 0.02 + 0.022 * u(f, 3), out: 0.02 + 0.06 * u(f, 4) }, limbs: { kind: LIMBS[toneOf(frame)], n: n(f, 5, 5, 8) + big * 2, k: u(f, 6) },
    windows: { kind: WINDOWS[kindOf(core)], k: u(c, 1), gap: 0.85 + 0.5 * u(c, 2), upper: u(c, 3) < 0.55 }, crown: { kind: CROWNS[toneOf(core)], k: u(c, 4), n: n(c, 5, 3, 6) },
    paint: hash2(s, f) % 6, lines: hash2(f, c) % 4, trim: hash2(s, c) % 3 };
  if (memo.size > 400) memo.clear(); memo.set(key, D); return D;
}
export function limbsAt(D, open) { const L = [], { kind, n } = D.limbs, m = kind === 'masts' ? 3 + (n > 7 ? 1 : 0) : n, clear = Math.asin(1.75 / D.R) + (kind === 'petals' ? 1.5 / D.R : 0.35 / D.R); for (let i = 0; i < m; i++) { const a = (i + 0.5) / m * TAU + D.limbs.k; if (open.every((o) => { const d = ((a - o) % TAU + TAU) % TAU; return Math.min(d, TAU - d) > clear; })) L.push(a); } return L; }
// what of that one bumps into: [how far out, how thick], or null
export const footOf = (D) => ({ buttress: [D.R + 0.72, 0.16], studs: [D.R + 0.42, 0.24], masts: [D.R + 0.42, 0.14] })[D.limbs.kind] || null;
