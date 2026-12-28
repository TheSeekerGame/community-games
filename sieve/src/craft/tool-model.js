// What a made thing looks like: any plan of plans.js, from what it was made of. Pure: same gear, same model.
//
//   toolGeometry(gear) -> { geometry, tip: [x,y,z], grip: [x,y,z], length }      gear: { id, parts: [{ slot, kind, tint, props }], stats, seed }
//     its parts' tints are its colours, their kinds its materials, its seed its shape. parts: [] is the old worn one.
//     Meters, kit.js attributes, for lit(). A hand holds it at the origin, +y runs out past the thumb:
//       cutter scanner rod   point along +y: the light, the lens and the line leave at `tip`
//       lamp                 hangs from its ring at the origin; `tip` is its core
//       bag                  hangs from its strap at the origin        boots  stand on y = 0, a pair, toes to +z
//       wing                 spread upright as worn on the back, about two meters across, its harness at the origin, its back to +z
//       bike scooter drive jets hold      see big-model.js
//   A part made of a refined material carries the marks of it: marks.js
//   A cutter carries its bands as rungs of light between its two rails: as many as it has.
import { Mesher, bezier } from '../gfx/kit.js';
import { Rng, hashStr } from '../core/hash.js';
import { INK, mix, shift, toLab } from '../core/color.js';
import { clamp, lerp, TAU } from '../core/math.js';
import { bigs } from './big-model.js';
import { upOf } from './refine.js';
import { Marked, dress, mark, tone } from './marks.js';

// ---- materials: how each kind takes the light, and what a rod, a splinter and a sheet of it look like
const FEEL = { wood: { gloss: 0.22, sides: 7 }, heart: { gloss: 0.45, sides: 7, vein: 1.5 }, stone: { gloss: 0.12, sides: 5 }, metal: { gloss: 0.72, sides: 10 }, crystal: { gloss: 0.95, sides: 6, lit: 0.42 }, fibre: { gloss: 0.12, twist: true }, kelp: { gloss: 0.6, twist: true }, fish: { gloss: 0.75, sides: 8 }, flower: { gloss: 0.15, twist: true, lit: 0.18 }, fungus: { gloss: 0.1, twist: true, lit: 0.12 } };
const calm = (c, k) => { const q = toLab(c), l = Math.hypot(q[1], q[2]); return l > k ? shift(c, { c: k / l }) : c; };      // colours of a dim world, not of a toy
const between = (c, a, b) => { const l = toLab(c)[0]; return l < a ? shift(c, { l: a - l }) : l > b ? shift(c, { l: b - l }) : c; };      // never lost in the dark, never plain white
export function stuff(p, worn) {
  if (!p) return { kind: 'old', c: worn, dark: mix(worn, INK.void, 0.45), pale: mix(worn, INK.bone, 0.35), glow: INK.core, gloss: 0.3, sides: 7 };
  const f = FEEL[p.kind] || FEEL.wood, c0 = calm(between(p.tint || worn, 0.36, f.lit > 0.3 ? 0.74 : 0.62), f.lit > 0.3 ? 0.11 : 0.07), up = upOf(p), c = up ? tone(c0, up) : c0, S = { kind: p.kind, c, up, dark: between(shift(c, { l: -0.17, c: 0.9 }), 0.2, 0.5), pale: shift(c, { l: 0.12, c: 0.85 }), glow: between(shift(c, { l: 0.18, c: 1.35 }), 0.72, 0.86), ...f }; if (up) { S.gloss = Math.max(S.gloss, up.hard ? 0.7 : up.clear ? 0.95 : 0); mark(S, [S.c, S.dark, S.pale, S.glow]); } return S;
}
// a long piece along points
function shaft(m, P, R, S, r, o = {}) {
  const n = P.length - 1, at = (i) => (typeof R === 'number' ? R : R[Math.min(i, R.length - 1)]), ph = r.next() * 9;
  if (S.twist) { for (let k = 0; k < 3; k++) m.paint(k === 1 ? S.pale : k ? S.dark : S.c, { gloss: S.gloss }).tube(P.map((p, i) => { const a = k / 3 * TAU + i * 1.15, q = at(i) * 0.52; return [p[0] + Math.sin(a) * q, p[1], p[2] + Math.cos(a) * q]; }), P.map((_, i) => at(i) * 0.6), { sides: 4 }); return; }
  m.paint(S.c, { gloss: S.gloss }).tube(P, P.map((_, i) => at(i) * (S.kind === 'wood' || S.kind === 'heart' ? 1 + 0.1 * Math.sin(i * 2.3 + ph) : 1)), { sides: S.sides, ...o,
    color: S.kind === 'wood' ? (u, v) => mix(S.c, Math.sin(u * 19 + ph) > 0.2 ? S.dark : S.pale, 0.35 + 0.25 * Math.sin(v * 9 + ph)) : S.kind === 'crystal' ? (u, v) => mix(S.dark, S.pale, 0.25 + 0.75 * v) : S.kind === 'stone' ? (u, v) => mix(S.c, S.dark, 0.5 + 0.5 * Math.sin(u * 13 + v * n * 2.2 + ph)) : S.kind === 'heart' ? (u) => (Math.abs(Math.sin(u * TAU + ph)) > 0.86 ? S.glow : S.dark) : (u, v) => mix(S.c, S.pale, 0.5 + 0.5 * Math.sin(v * n * 1.7 + ph)),
    mat: S.lit ? (u, v) => ({ glow: S.lit * (0.35 + 0.65 * v), gloss: S.gloss }) : S.vein ? (u) => ({ glow: Math.abs(Math.sin(u * TAU + ph)) > 0.86 ? S.vein : 0, gloss: S.gloss }) : { gloss: S.gloss } });
}
// a splinter standing on y = 0, l long and w thick: what cuts, what shines
function splinter(m, l, w, S, r, hot = 0) {
  const s = S.kind === 'metal' ? 4 : S.kind === 'stone' ? 5 : S.kind === 'crystal' ? 6 : 5, lean = r.range(-0.18, 0.18), belly = r.range(0.32, 0.55), flat = S.kind === 'metal' ? 0.32 : S.kind === 'stone' ? 0.55 : 0.85, rings = [[0.02, 0], [0.75, 0.12], [1, belly], [S.kind === 'crystal' ? 0.86 : 0.62, 0.76], [0.02, 1]], a0 = r.next();
  const rows = rings.map(([q, y], j) => Array.from({ length: s }, (_, i) => { const a = (i + a0) / s * TAU, k = q * w * (S.kind === 'stone' ? 1 + 0.22 * Math.sin(i * 2.7 + j * 1.9) : 1); return [Math.sin(a) * k + lean * w * 2 * y * y, y * l, Math.cos(a) * k * flat]; }));
  const g = (v) => (S.lit ? 0.5 + hot : hot) * (0.25 + 0.75 * v * v); m.paint(S.c, { gloss: S.gloss }).grid(rows, { wrap: true, color: (u, v) => mix(mix(S.dark, S.pale, clamp(0.15 + 0.7 * v + 0.22 * Math.sin(u * 23), 0, 1)), S.glow, hot ? 0.75 * v * v : 0), mat: (u, v) => ({ gloss: S.gloss, glow: g(v) }) });
}
const ring = (m, y, r0, h, c, mat, sides = 8) => m.paint(c, mat).lathe([[r0 * 0.86, y - h / 2], [r0, y - h / 4], [r0, y + h / 4], [r0 * 0.86, y + h / 2]], { sides });
const bar = (m, a, b, w, c, glow) => m.paint(c, { glow, gloss: 0.3 }).tube([a, b], w, { sides: 4 });

const MAKE = {
  // two rails out of a grip, rungs of light between them, and at the end something hard held in the air. Five ways to hold it
  cutter(m, g, r, part) {
    const old = !g.parts.length, H = stuff(part('head'), INK.hull4), G = stuff(part('grip'), mix(INK.goldDeep, INK.hull3, 0.35)), band = clamp(Math.round(g.stats?.band || 1), 1, 4), form = old ? 0 : r.int(0, 4), bow = old ? 0 : r.range(-0.004, 0.012), gap = r.range(0.019, 0.025), step = 0.036, y0 = 0.115, y1 = y0 + 0.03 + 3 * step, yb = y1 + 0.012, side = r.sign(), bend = old ? 0.012 : r.range(0.02, 0.07) * r.sign(), low = old ? -0.125 : r.range(-0.2, -0.125), hue = old ? mix(INK.core, INK.bone, 0.3) : mix(H.glow, [1, 1, 1], 0.2), hard = { gloss: Math.max(0.35, H.gloss) }, frame = H.kind === 'crystal' || old ? INK.hull3 : H.dark;
    const X = (y) => bend * Math.pow(clamp((0.09 - y) / 0.24, 0, 2), 1.7), hot = old ? 0.35 : 0.9;      // the grip bends away under the hand
    shaft(m, [low, low * 0.62, low * 0.25, 0.03, 0.086].map((y) => [0, y, -X(y)]), [0.0095, 0.0145, 0.0155, 0.0165, 0.0115], G, r); ring(m, 0.09, 0.0195, 0.014, frame, { gloss: 0.6 }); m.push().translate(0, low, -X(low)); ring(m, 0, 0.0125, 0.012, frame, { gloss: 0.6 }); if (!old && r.chance(0.6)) { m.rotateX(Math.PI - bend * 6); splinter(m, r.range(0.03, 0.07), 0.009, H, r); } m.pop();
    // a horn: a flat curved claw from a to d
    const horn = (a, b, c, d, w, n = 6) => m.paint(H.c, hard).tube(bezier(a, b, c, d, n), Array.from({ length: n + 1 }, (_, i) => w * (0.75 + 0.5 * Math.sin(i / n * 2.2)) * (i === n ? 0.12 : 1 - 0.35 * i / n)), { sides: 5, section: [[1.1, 0], [0.3, 0.75], [-0.7, 0.5], [-0.7, -0.5], [0.3, -0.75]], color: (u, v) => mix(H.dark, H.pale, 0.15 + 0.7 * v), mat: (u, v) => ({ ...hard, glow: H.lit ? 0.35 * v : 0 }) });
    for (const s of [-1, 1]) m.paint(frame, { gloss: 0.6 }).tube([[s * 0.008, 0.088, 0], [s * gap, y0 - 0.004, 0], [s * (gap + bow), lerp(y0, y1, 0.5), 0], [s * gap, y1, 0]], [0.0055, 0.0066, 0.006, 0.0066], { sides: 5 });
    for (let i = 0; i < band; i++) { const y = y0 + 0.012 + i * step, w = gap - 0.002 + bow * Math.sin((y - y0) / (y1 - y0) * Math.PI); bar(m, [-w, y, 0], [w, y, 0], 0.0062, hue, old ? 1.5 : 2.4); }
    const sp = (x, y, a, l, w) => { m.push().translate(x, y, 0).rotateZ(a); splinter(m, l, w, H, r, hot); m.pop(); }; let top = yb;
    if (form === 0) { const o = r.range(0.045, 0.062), h = r.range(0.12, 0.16), l = r.range(0.1, 0.135); for (const s of [-1, 1]) horn([s * gap, y1, 0], [s * o * 1.2, y1 + 0.03, 0], [s * o * 1.2, y1 + h * 0.75, 0], [s * 0.022, y1 + h, 0], 0.0095); sp(0, yb, 0, l, old ? 0.012 : 0.015); top = yb + l; }      // a lyre
    else if (form === 1) { const h = r.range(0.17, 0.22), o = r.range(0.07, 0.1); horn([side * gap, y1, 0], [side * o * 1.1, y1 + 0.04, 0], [side * o, y1 + h * 0.95, 0], [-side * 0.035, y1 + h, 0], 0.0125, 8); horn([-side * gap, y1, 0], [-side * 0.032, y1 + 0.02, 0], [-side * 0.034, y1 + 0.035, 0], [-side * 0.022, y1 + 0.055, 0], 0.009, 4); sp(0, yb, side * 0.1, 0.115, 0.0125); top = yb + 0.115; }      // a sickle, its splinter in the hollow of it
    else if (form === 2) { const R = r.range(0.05, 0.062), c = y1 + R * 0.94, n = 16, cut = r.range(0.25, 0.6); m.paint(H.c, hard).tube(Array.from({ length: n + 1 }, (_, i) => { const a = lerp(cut, TAU - cut, i / n); return [side * Math.sin(a) * R, c + Math.cos(a) * R, 0]; }), Array.from({ length: n + 1 }, (_, i) => 0.0022 + 0.0068 * Math.sin(i / n * Math.PI)), { sides: 5, color: (u, v) => mix(H.dark, H.pale, Math.abs(v * 2 - 1)), mat: () => ({ ...hard, glow: H.lit ? 0.25 : 0 }) }); m.push().translate(0, c - 0.034, 0); splinter(m, 0.1, 0.0115, H, r, hot); m.pop(); top = c + 0.066; }      // a hoop, not quite closed
    else if (form === 3) { const n = r.int(3, 5), l = r.range(0.11, 0.15), f = r.range(0.2, 0.34); for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; sp(k * 0.0125, yb - 0.004 * k * k, -k * f, l * (1 - 0.13 * Math.abs(k)) * (n % 2 ? 1 : 0.96), 0.0092); } top = yb + l; }      // a fan
    else { const l = r.range(0.2, 0.26); for (const s of [-1, 1]) { horn([s * gap, y1, 0], [s * 0.034, y1 + 0.02, 0], [s * 0.03, y1 + 0.05, 0], [s * 0.013, y1 + 0.075, 0], 0.0085, 4); horn([s * gap, y0 + 0.02, 0], [s * 0.05, y0 + 0.012, 0], [s * 0.06, y0 - 0.02, 0], [s * 0.062, y0 - 0.062, 0], 0.007, 4); } sp(0, yb - 0.01, 0, l, 0.0115); top = yb + l - 0.01; }      // a lance, with fins
    if (old) for (let i = 0; i < 5; i++) ring(m, -0.03 + i * 0.011, 0.0186, 0.01, INK.goldDeep, { gloss: 0.05 }, 7);      // bound with cord, by hand, long ago
    return { tip: [0, top, 0], y0: low, y1: top };
  },
  // a long spring of a thing: joints, the line wound round it like a cocoon, a light at the very end
  rod(m, g, r, part) {
    const S = stuff(part('shaft'), INK.hull3), L = stuff(part('line'), INK.bone), n = r.int(3, 5), len = r.range(1.45, 1.75), sway = r.range(0.03, 0.09), P = (t) => [0, lerp(-0.2, len, t), sway * t * t * (1 + Math.sin(t * 5) * 0.15)], reel = r.range(0.036, 0.05);
    for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n, w = lerp(0.0125, 0.0035, a), w1 = lerp(0.0125, 0.0035, b); shaft(m, [P(a), P(lerp(a, b, 0.33)), P(lerp(a, b, 0.66)), P(b)], [w, w * 0.94, w1 * 1.05, w1], S, r); const p = P(b); m.push().translate(...p); ring(m, 0, w1 * 1.9 + 0.002, 0.016, S.pale, { gloss: 0.6 }, 6); if (k < n - 1) m.paint(S.dark, { gloss: 0.5 }).tube(Array.from({ length: 7 }, (_, i) => [0, Math.sin(i / 6 * TAU) * 0.011, 0.014 + Math.cos(i / 6 * TAU) * 0.011]), 0.0018, { sides: 3, cap: false }); m.pop(); }
    { const y = 0.1, h = r.range(0.12, 0.17), K = 9; m.paint(L.c, { gloss: L.gloss }).lathe(Array.from({ length: K + 1 }, (_, i) => [0.01 + reel * 0.55 * Math.pow(Math.sin(i / K * Math.PI), 0.8) * (i & 1 ? 1 : 0.9), y + h * i / K]), { sides: 9, color: (u, v) => mix(L.dark, L.pale, 0.35 + 0.5 * (Math.round(v * K) & 1)), mat: { glow: L.lit || 0.06 } }); for (const s of [-1, 1]) m.paint(S.dark, { gloss: 0.6 }).tube(bezier([0, y - 0.012, s * 0.008], [0, y + 0.02, s * reel * 1.05], [0, y + h - 0.02, s * reel * 1.05], [0, y + h + 0.03, s * 0.007], 6), [0.0028, 0.0045, 0.005, 0.0045, 0.0035, 0.0028, 0.0018], { sides: 4 }); }
    m.paint(L.pale, { gloss: 0.2, glow: 0.25 }).tube([[0, 0.24, 0.02], ...Array.from({ length: n }, (_, k) => { const p = P((k + 1) / n); return [p[0], p[1], p[2] + 0.024 * (k < n - 1 ? 1 : 0.2)]; })], 0.0011, { sides: 3 }); const e = P(1); m.paint(L.glow, { glow: 2 }).push().translate(...e).ball(0.0085, { detail: 1 }).pop();
    return { tip: e, y0: -0.2, y1: len };
  },
  // a core that floats inside turned shells, like a seed before it opens; it hangs by a hook
  lamp(m, g, r, part) {
    const old = !g.parts.length, C = stuff(part('core'), INK.warm), Q = stuff(part('glass'), INK.hull4), n = old ? 3 : r.int(2, 4), h = old ? 0.15 : r.range(0.17, 0.23), w = r.range(0.034, 0.044), y = -0.045, turn = old ? 0 : r.range(0.7, 1.7) * r.sign(), low = r.range(0.45, 0.62), hot = old ? INK.warm : mix(C.glow, INK.warm, 0.25), wide = old ? 0.007 : w * [0, 0, 1, 0.74, 0.55][n];
    m.paint(INK.hull3, { gloss: 0.55 }).tube([[0.013, -0.02, 0], [0.012, -0.004, 0], [0, 0.002, 0], [-0.011, -0.006, 0], [-0.007, -0.022, 0], [0, -0.032, 0], [0, y, 0]], [0.0016, 0.003, 0.0034, 0.0034, 0.0032, 0.003, 0.0044], { sides: 5 }); m.lathe([[0.0145, y - 0.012], [0.012, y - 0.002], [0.004, y + 0.012], [0, y + 0.013]], { sides: 7 });
    const K = 11, at = (i, t) => { const a = i / n * TAU + turn * t, q = 0.009 + w * 1.15 * Math.pow(Math.sin(Math.PI * Math.pow(t, low)), 0.9); return [a, q, y - 0.006 - h * t]; };
    for (let i = 0; i < n; i++) { const rows = [], inner = []; for (let j = 0; j <= K; j++) { const t = Math.pow(j / K, 1.5), [a, q, yy] = at(i, t), half = wide / Math.max(0.012, q) * Math.sin(Math.PI * (0.06 + 0.92 * t)) * 0.95; for (const [to, k] of [[rows, 1], [inner, 0.93]]) to.push([-1, 0, 1].map((e) => { const b = a + e * half, z = q * k * (1 + (e ? 0.05 : 0.14)); return [Math.sin(b) * z, yy, Math.cos(b) * z]; })); } const o = { color: (u, v) => mix(Q.dark, Q.pale, 0.2 + 0.8 * Math.abs(u * 2 - 1)), mat: (u, v) => ({ gloss: old ? 0.45 : 0.95, glow: old ? 0 : 0.1 + 0.55 * Math.pow(Math.sin(v * Math.PI), 2) * (1 - 0.6 * Math.abs(u * 2 - 1)) }) }; m.paint(Q.c).grid(rows, { ...o, flip: true }); m.grid(inner, { ...o, color: (u, v) => mix(Q.c, hot, 0.6 * Math.sin(v * Math.PI)), mat: () => ({ gloss: 0.5, glow: old ? 0.1 : 0.7 }) }); }
    const t0 = 0.4, c = [0, y - h * t0, 0], l = h * 0.17; m.push().translate(0, c[1] - l, 0); m.paint(hot, { glow: old ? 1.6 : 2.8 }).lathe([[0, 0], [w * 0.42, l * 0.75], [w * 0.3, l * 1.3], [0, l * 2]], { sides: C.sides || 6, warp: (a, q, yy) => [q * (1 + 0.15 * Math.sin(a * 3 + n)), yy] }); m.pop();
    return { tip: c, y0: y - h - 0.01, y1: 0.004 };
  },
  // a pod like a chrysalis: skin laid in plates, a spine and its ribs over it, a strap to the other side
  bag(m, g, r, part) {
    const F = stuff(part('frame'), INK.goldDeep), K = stuff(part('cloth'), INK.hull3), Fr = { ...F, twist: false, sides: 5 }, H = r.range(0.4, 0.5), W = r.range(0.1, 0.13), D = r.range(0.075, 0.1), n = r.int(3, 5), high = r.range(0.62, 0.74), curl = r.range(0.03, 0.09), y = -0.05, S = 12, V = n * 3, q = (v) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(v, 0, 1), Math.log(0.5) / Math.log(high))), 0.75), z = (v) => curl * Math.pow(1 - v, 3) - 0.012, at = (a, v, k = 1) => { const b = v < 0.97 ? k : 1; return [Math.sin(a) * W * q(v) * b, y - H + v * H, z(v) + Math.cos(a) * D * q(v) * b * (Math.cos(a) < 0 ? 0.6 : 1)]; };
    const rows = [], lip = []; for (let j = 0; j <= V; j++) { const v = 0.015 + 0.97 * j / V, k = 1 + 0.09 * (1 - (j % 3) / 2) * (j ? 1 : 0); lip.push(j % 3); rows.push(Array.from({ length: S }, (_, i) => at((i + 0.5) / S * TAU, v, k))); if (j && j < V && j % 3 === 0) { rows.push(Array.from({ length: S }, (_, i) => at((i + 0.5) / S * TAU, v + 0.004, 0.93))); lip.push(3); } }
    m.paint(K.c, { gloss: K.gloss * 0.8 }).grid(rows, { wrap: true, color: (u, v) => { const e = lip[Math.round(v * (rows.length - 1))]; return e === 3 ? K.dark : mix(K.dark, K.c, e === 0 ? 1 : 0.45 + 0.2 * e); }, mat: (u, v) => { const e = lip[Math.round(v * (rows.length - 1))]; return { gloss: K.gloss * 0.8, ao: e === 3 ? 0.45 : 0.75 + 0.25 * v, glow: (K.lit || 0) * 0.6 }; } });
    const spine = Array.from({ length: 11 }, (_, i) => { const v = -0.02 + 1.05 * i / 10, p = at(0, clamp(v, 0.01, 0.985), 1.13); p[1] = y - H + v * H; return p; }); shaft(m, spine, spine.map((_, i) => 0.0035 + 0.0058 * Math.sin(i / 10 * Math.PI)), Fr, r);
    for (let i = 0; i < n; i++) { const v0 = lerp(0.2, 0.84, i / (n - 1)); for (const s of [-1, 1]) shaft(m, Array.from({ length: 6 }, (_, j) => at(s * j / 5 * 2.5, v0 + 0.13 * Math.sin(j / 5 * 1.7), 1.12)), [0.0056, 0.0052, 0.0046, 0.0038, 0.003, 0.0018], Fr, r); }
    m.paint(mix(F.dark, INK.hull1, 0.6), { gloss: 0.1 }).tube(bezier([0, y - 0.01, -0.02], [W * 0.9, y + 0.16, -0.1], [W * 1.2, y - H * 0.75, -0.2], [0, y - H * 0.86, z(0.14) - 0.012], 10), 0.0058, { sides: 5 }); const e = at(0, high, 1.2); bar(m, [-0.015, e[1], e[2] + 0.006], [0.015, e[1], e[2] + 0.006], 0.0048, K.kind === 'old' ? INK.core : K.glow, 2);
    return { tip: [0, y - H * 0.4, D], y0: y - H - 0.01, y1: 0 };
  },
  // a clear thing afloat between thin arcs that turn in one another, wire wound under it
  scanner(m, g, r, part) {
    const old = !g.parts.length, L = stuff(part('lens'), INK.hull4), C = stuff(part('coil'), INK.goldDeep), R = old ? 0.044 : r.range(0.056, 0.07), yc = 0.15 + R, arcs = old ? 1 : r.int(2, 4), turns = r.int(3, 5), hoop = (R0, a0, a1, w, n = 14) => m.tube(Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [Math.sin(a) * R0, Math.cos(a) * R0, 0]; }), Array.from({ length: n + 1 }, (_, i) => w * (0.25 + 0.75 * Math.sin(i / n * Math.PI))), { sides: 5 });
    m.paint(INK.hull2, { gloss: 0.4 }).tube([[0, -0.1, -0.022], [0, -0.055, -0.008], [0, 0.02, 0], [0, 0.066, 0]], [0.0085, 0.0145, 0.0145, 0.0095], { sides: 7 }); m.paint(INK.hull4, { gloss: 0.6 }).lathe([[0.0095, 0.062], [0.013, 0.068], [0.006, 0.084], [0.0045, 0.12]], { sides: 7 });
    for (let i = 0; i < turns; i++) m.paint(i % 2 ? C.c : C.pale, { gloss: C.gloss, glow: old ? 0 : 0.3 }).push().translate(0, 0.076 + i * 0.0125, 0).rotateX(0.18).lathe([[0.0115 - i * 0.0012, -0.004], [0.0155 - i * 0.0014, 0], [0.0115 - i * 0.0012, 0.004]], { sides: 8 }).pop();
    m.push().translate(0, yc, 0); const M = { gloss: 0.65 }, a0 = r.range(0.5, 0.95); m.paint(old ? INK.hull4 : C.c, M); hoop(R, a0, TAU - a0, 0.0092, 18); m.paint(old ? INK.core : C.glow, { glow: old ? 1.2 : 2.2 }); for (const s of [-1, 1]) m.push().translate(s * Math.sin(a0) * R, Math.cos(a0) * R, 0).ball(0.0052, { detail: 1 }).pop();
    for (let i = 1; i < arcs; i++) { m.push().rotateY(0.55 + i * 0.75).rotateZ(r.range(-0.7, 0.7)); m.paint(i & 1 ? C.pale : C.c, M); const b = r.range(0.2, 1.1); hoop(R * (1 - 0.13 * i), b, b + r.range(3.6, 5.2), 0.0058); m.pop(); }
    const l = R * (old ? 0.62 : 0.6), q = l * r.range(0.62, 0.95), s = L.kind === 'crystal' ? 6 : L.sides || 8; m.rotateZ(old ? 0 : r.range(-0.35, 0.35)); m.paint(L.c, { gloss: 1 }).lathe([[0, -l], [q * 0.72, -l * 0.42], [q, 0.05 * l], [q * 0.6, l * 0.55], [0, l]], { sides: Math.min(s, 7), color: (u, v) => mix(old ? INK.hull4 : L.c, old ? INK.core : L.glow, 0.25 + 0.75 * Math.abs(Math.sin(u * 9 + v * 3))), mat: (u, v) => ({ gloss: 1, glow: (old ? 0.4 : 0.8) * (0.7 + 0.5 * Math.sin(v * Math.PI)) }) }); m.pop();
    return { tip: [0, yc, 0], y0: -0.1, y1: yc + R };
  },
  // blades that bend under the foot, and what ties them on
  boots(m, g, r, part) {
    const S = stuff(part('sole'), INK.hull3), T = stuff(part('strap'), INK.goldDeep), h = r.range(0.045, 0.075), two = r.chance(0.5), wraps = r.int(3, 5), tall = r.range(0.17, 0.24);
    for (const s of [-1, 1]) { m.push().translate(s * 0.085, 0, 0);
      m.paint(INK.hull1, { gloss: 0.15 }).tube([[0, h + 0.045, 0.145], [0, h + 0.05, 0.09], [0, h + 0.062, 0.02], [0, h + 0.07, -0.05]], [0.024, 0.036, 0.04, 0.036], { sides: 8, section: Array.from({ length: 8 }, (_, i) => [Math.sin(i / 8 * TAU) * 0.8, Math.cos(i / 8 * TAU)]) }); m.tube([[0, h + 0.05, -0.045], [0, h + 0.11, -0.04], [0, h + tall, -0.045]], [0.038, 0.034, 0.041], { sides: 9 });
      const sec = [[1, 0.16], [-1, 0.16], [-1, -0.16], [1, -0.16]], blade = (P, w) => m.paint(S.c, { gloss: Math.max(0.3, S.gloss) }).tube(P, w, { section: sec, color: (u, v) => mix(S.dark, S.pale, 0.3 + 0.6 * Math.sin(v * Math.PI)), mat: () => ({ gloss: Math.max(0.3, S.gloss), glow: S.lit || 0 }) }); blade(bezier([0, h + 0.03, 0.155], [0, h * 0.6, 0.215], [0, -h * 0.35, 0.13], [0, h * 0.55, 0.03], 7), [0.022, 0.03, 0.034, 0.034, 0.032, 0.03, 0.026, 0.02]); blade(bezier([0, h * 0.5, 0.045], [0, h * 1.25, 0.0], [0, h * 1.1, -0.07], [0, h + 0.035, -0.07], 5), 0.022); blade(bezier([0, h + 0.035, -0.05], [0, h * 0.9, -0.15], [0, h * 0.1, -0.17], [0, 0.005, -0.07], 6), [0.024, 0.028, 0.03, 0.03, 0.028, 0.026, 0.02]); if (two) blade(bezier([0, h + 0.03, -0.075], [0, h + 0.01, -0.17], [0, h + 0.09, -0.16], [0, h + tall * 0.75, -0.082], 5), 0.017);
      for (let i = 0; i < wraps; i++) { const y = h + 0.075 + i * (tall - 0.075) / wraps; m.paint(i % 2 ? T.pale : T.c, { gloss: T.gloss, glow: (T.lit || 0) * 0.6 }).lathe([[0.039, y], [0.0465, y + 0.007], [0.0465, y + 0.013], [0.039, y + 0.02]], { sides: 9, warp: (a, q, yy) => [q, yy + 0.008 * Math.sin(a + i * 2)] }); } bar(m, [-0.014, h + 0.1, 0.046], [0.014, h + 0.1, 0.046], 0.0042, T.kind === 'old' ? INK.core : T.glow, 1.8); m.pop(); }
    return { tip: [0, h, 0.16], y0: 0, y1: h + tall };
  },
  // spars like the bones of a hand, a skin between them that lets the light through
  wing(m, g, r, part) {
    const B = stuff(part('spar'), INK.hull3), K = stuff(part('skin'), INK.hull4), n = r.int(3, 5), span = r.range(0.95, 1.2), arch = r.range(0.12, 0.3), back = r.range(0.25, 0.6), notch = r.range(0.12, 0.3), N = 6;
    for (const s of [-1, 1]) { const F = [], root = (i) => [s * 0.045, 0.05 - 0.032 * i, 0]; for (let i = 0; i <= n; i++) { const t = i / n, a = lerp(-0.12, 1.32, t), l = span * lerp(1, 0.5, t) * (i === 1 ? 1.03 : 1), e = [s * Math.cos(a) * l, 0.3 * (1 - t) - Math.sin(a) * l * (0.6 + back), -0.03]; F.push(bezier(root(i), [e[0] * 0.22, e[1] * 0.2 + 0.2 * (1 - t), arch * 0.5], [e[0] * 0.66, e[1] * 0.62 + 0.24 * (1 - t), arch], e, N)); }
      F.forEach((P, i) => shaft(m, P, P.map((_, j) => lerp(i ? 0.0085 : 0.0125, 0.0022, j / N)), { ...B, twist: false, sides: 5 }, r));
      for (let i = 0; i < n; i++) { const rows = []; for (let k = 0; k <= 3; k++) { const u = k / 3, pull = 1 - notch * Math.sin(u * Math.PI); rows.push(F[i].map((p, j) => { const f = (j / N) * pull * N, j0 = Math.min(N - 1, f | 0), w = f - j0, A = F[i], C = F[i + 1], at = (c) => lerp(lerp(A[j0][c], A[j0 + 1][c], w), lerp(C[j0][c], C[j0 + 1][c], w), u); return [at(0), at(1), at(2) + 0.05 * Math.sin(u * Math.PI) * (j / N)]; })); }
        const o = { color: (u, v) => mix(mix(K.dark, K.c, 0.35 + 0.65 * u), K.pale, 0.35 * Math.pow(Math.abs(v * 2 - 1), 3)), mat: (u, v) => ({ gloss: Math.min(0.4, K.gloss), glow: 0.1 + (K.lit || 0) * 0.6 + 0.22 * Math.pow(u, 5), sway: 0 }) }; m.paint(K.c).grid(rows, o); m.grid(rows, { ...o, flip: true }); }
      m.paint(K.kind === 'old' ? INK.core : K.glow, { glow: 2 }).push().translate(...F[0][N]).ball(0.011, { detail: 1 }).pop(); }
    m.paint(INK.hull2, { gloss: 0.35 }).push().translate(0, -0.01, 0).lathe([[0, -0.13], [0.03, -0.09], [0.046, 0.01], [0.034, 0.075], [0, 0.1]], { sides: 7 }).pop(); m.paint(K.kind === 'old' ? INK.core : K.glow, { glow: 1.8 }).push().translate(0, 0.02, 0.044).ball(0.0125, { detail: 1 }).pop(); return { tip: [span, 0.3, 0], y0: -span * (0.6 + back) * 0.5, y1: 0.42 };
  },
};

// weapons: a grip, a frame, a core that feeds it, and an emitter of the edge's own matter from which the light comes out
const haft = (m, a, b, w, S, r) => shaft(m, [[0, a, 0], [0, lerp(a, b, 0.4), 0.004], [0, lerp(a, b, 0.75), 0], [0, b, 0]], [w * 1.1, w, w * 0.9, w], S, r);
Object.assign(MAKE, {
  blade(m, g, r, part) {
    const E = stuff(part('edge'), INK.core), C = stuff(part('core'), INK.warm), F = stuff(part('frame'), INK.hull3), n = r.int(2, 4), l = r.range(0.13, 0.19), w = r.range(0.018, 0.027), bend = r.range(-0.03, 0.03); haft(m, -0.13, 0.06, 0.0145, F, r); for (let i = 0; i < 3; i++) ring(m, -0.1 + i * 0.05, 0.0185, 0.012, F.dark, { gloss: 0.5 }, 7); m.paint(C.c, { gloss: C.gloss, glow: 0.6 }).push().translate(0, 0.075, 0).ball(0.021, { detail: 1 }).pop(); m.paint(C.glow, { glow: 2 }).push().translate(0, 0.075, 0.019).ball(0.008, { detail: 1 }).pop();
    for (const s of [-1, 1]) { shaft(m, [[s * 0.012, 0.055, 0], [s * w * 1.7, 0.09, 0], [s * w * 1.5 + bend * 0.4, 0.09 + l * 0.6, 0], [s * w * 0.7 + bend, 0.09 + l, 0]], [0.009, 0.0105, 0.007, 0.0025], F, r); } for (let i = 0; i < n; i++) { m.push().translate((i - (n - 1) / 2) * 0.012, 0.088 - Math.abs(i - (n - 1) / 2) * 0.006, 0); splinter(m, l * r.range(0.65, 0.9), 0.0085, E, r, 1.1); m.pop(); } return { tip: [bend, 0.09 + l, 0], y0: -0.13, y1: 0.09 + l };
  },
  lance(m, g, r, part) {
    const E = stuff(part('edge'), INK.core), C = stuff(part('core'), INK.warm), F = stuff(part('frame'), INK.hull3), L = r.range(0.5, 0.66), k = r.int(2, 4); haft(m, -0.42, L, 0.012, F, r); for (let i = 0; i < k; i++) { const y = lerp(0.05, L - 0.08, i / (k - 1)); ring(m, y, 0.019, 0.018, C.dark, { gloss: 0.6 }, 7); m.paint(C.glow, { glow: 1.6 }).push().translate(0, y, 0.017).ball(0.0065, { detail: 1 }).pop(); m.paint(C.c, { gloss: C.gloss }).push().translate(0, y, -0.018).ball(0.012, { detail: 1 }).pop(); }
    m.push().translate(0, L - 0.01, 0); splinter(m, r.range(0.17, 0.24), 0.015, E, r, 1.1); m.pop(); for (const s of [-1, 1]) { m.push().translate(s * 0.016, L - 0.03, 0).rotateZ(-s * r.range(0.25, 0.5)); splinter(m, r.range(0.08, 0.12), 0.008, E, r, 0.7); m.pop(); } return { tip: [0, L + 0.18, 0], y0: -0.42, y1: L + 0.2 };
  },
  maul(m, g, r, part) {
    const E = stuff(part('edge'), INK.core), C = stuff(part('core'), INK.warm), F = stuff(part('frame'), INK.hull3), L = r.range(0.42, 0.52), w = r.range(0.055, 0.075), h = r.range(0.05, 0.07); haft(m, -0.26, L, 0.0165, F, r); for (const y of [-0.2, -0.1, 0.1]) ring(m, y, 0.022, 0.016, F.dark, { gloss: 0.5 }, 7); m.paint(F.dark, { gloss: 0.6 }).push().translate(0, L, 0).rotateZ(Math.PI / 2).lathe([[0, -w], [h * 0.7, -w * 0.95], [h * 0.8, 0], [h * 0.7, w * 0.95], [0, w]], { sides: 6 }).pop(); m.paint(C.c, { gloss: C.gloss, glow: 0.5 }).push().translate(0, L + h * 0.75, 0).ball(0.024, { detail: 1 }).pop(); m.paint(C.glow, { glow: 2 }).push().translate(0, L, h * 0.78).ball(0.014, { detail: 1 }).pop();
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; m.push().translate(s * w * 0.85, L + Math.cos(a) * h * 0.42, Math.sin(a) * h * 0.42).rotateZ(-s * Math.PI / 2); splinter(m, r.range(0.06, 0.09), 0.018, E, r, 0.9); m.pop(); } return { tip: [w + 0.07, L, 0], y0: -0.26, y1: L + h };
  },
  plating(m, g, r, part) {
    const S = stuff(part('shell'), INK.hull4), Q = stuff(part('lining'), INK.hull2), W = stuff(part('weave'), INK.bone), n = r.int(3, 4), w = r.range(0.115, 0.14), plate = (y, k, h, z, T) => m.paint(T.c, { gloss: T.gloss }).grid([0, 1, 2].map((j) => Array.from({ length: 7 }, (_, q) => { const u = 1 - q / 6 * 2; return [u * k, y - j * h * 0.5 + (1 - u * u) * 0.018 - (j === 2 ? (1 - Math.abs(u)) * 0.02 : 0), z + (1 - u * u) * 0.045]; })), { color: (u, v) => mix(T.dark, T.pale, 0.3 + 0.6 * v) });
    for (let i = 0; i < n; i++) { const y = 0.24 - i * 0.1, k = w * (1 - i * 0.12); plate(y, k, 0.066, 0.05, S); plate(y - 0.058, k * 0.9, 0.05, 0.036, Q); } for (const s of [-1, 1]) { m.paint(Q.c, { gloss: Q.gloss }).push().translate(s * w * 1.12, 0.215, 0.03).ball(0.05, { detail: 1 }).pop(); shaft(m, [[s * w * 0.62, 0.262, 0.06], [s * w * 0.62, 0.31, 0.0], [s * w * 0.5, 0.25, -0.06]], 0.012, W, r); shaft(m, [[s * w * 1.0, 0.16, 0.05], [s * w * 1.12, 0.1, 0.0], [s * w * 0.95, 0.02, -0.02], [s * w * 0.62, -0.05, 0.03]], 0.011, W, r); } return { tip: [0, 0.26, 0], y0: -0.1, y1: 0.31 };
  },
});
Object.assign(MAKE, bigs({ stuff, ring }));
export function toolGeometry(gear) {
  const id = MAKE[gear?.id] ? gear.id : 'cutter', parts = gear?.parts || [], g = { ...gear, id, parts }, m = new Marked(), r = new Rng(parts.length ? gear.seed >>> 0 : hashStr(`old ${id}`), 'tool'), o = MAKE[id](m, g, r, (slot) => parts.find((p) => p.slot === slot) || null); dress(m);
  return { geometry: m.build({ crease: 38 }), tip: o.tip, grip: [0, 0, 0], length: o.y1 - o.y0 };
}
// the colour of a cutter's light: its head's own, or the pale one everybody sets out with
export function beamColor(gear) { const h = gear?.parts?.find((p) => p.slot === 'head'); return h?.tint ? stuff(h, INK.core).glow : mix(INK.core, INK.pale, 0.35); }
