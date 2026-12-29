// On one world in five: a thing so large that one tells of it. A few kilometres lie between them, and on such a world they are all of one kind.
// They stand among the old works (works.js), which raises, draws, moves and drops them.
//   greatsOf(world).near(dir, meters) -> [site { id: 'G..', ... }]     GREATS: their sizes, and what each is     k.after: drawn when the shade has been baked (what is far larger than the rest)
//
//   thread   a weight as tall as a tower hangs out of the sky, its point over a dark bowl; small cars climb the line it hangs on, and at the end of that something turns
//   halo     a ring of great blocks hangs over the land and turns; a stone below is lit while a block is over it
import { Rng } from '../core/hash.js';
import { mix, INK } from '../core/color.js';
import { lerp, smooth, TAU } from '../core/math.js';
import * as THREE from '../three.js';
import { WIRE } from './parts.js';
import { Cells } from './landmarks.js';
import { T } from './things.js';

export const GREATS = { thread: { s: [84, 120], at: 'high', span: 0.5 }, halo: { s: [90, 130], at: 'flat', span: 1.62 } }, UP = 21;
const memo = new WeakMap(), KEYS = Object.keys(GREATS);      // its draw is not called 'great': the great places of the ground are (universe/world.js), and then the two would only ever come together
export function greatsOf(world) {
  let c = memo.get(world); if (c) return c; const w = new Rng(world.seed, 'great-97'), has = ['land', 'dark', 'moon'].includes(world.kind) && w.chance(0.2), kind = KEYS[w.int(0, 1)], K = GREATS[kind];
  c = new Cells(world, 8200, 0x6ea7, (id, dir, r) => { if (!has || !r.chance(0.7)) return null; const size = lerp(K.s[0], K.s[1], r.next()), tone = r.weighted(world.chord.map((v) => v + 1e-6)); return { id: `G${id}`, dir, kind, size, scale: size, seed: r.u32(), tone, tone2: tone, yaw: r.next() * TAU, at: K.at }; }); c.none = !has; c.spots = new Map(); memo.set(world, c); return c;
}
const ringOf = (b, R, w, d, n, o = {}) => b.lathe([[R - w, -d], [R + w, -d], [R + w * 1.3, 0], [R + w, d], [R - w, d], [R - w, -d]], { sides: n, ...o });
const N = 13;

export const BUILD = {
  thread(k, S) {
    const r = k.on('thread'), b = k.b, g = k.G(0, 0), c = mix(k.pal.stone, k.pal.dark, 0.25), pale = mix(k.pal.stone, k.pal.pale, 0.3), f = T.frame(k), y0 = g + 5.5, W = S * r.range(0.115, 0.14), sides = r.int(3, 4) * 2, R = S * 0.3, n = 12; k.meta = { S, low: g + S * 1.2, high: g + S * (UP - 0.6), hold: R + 10 };
    k.bone([0, 0, 0]); const P = [[0, 0], [0.16, 0.06], [0.62, 0.27], [0.97, 0.47], [1, 0.5], [0.94, 0.53], [0.94, 0.56], [1, 0.58], [0.72, 0.8], [0.4, 0.95], [0.4, 0.98], [0.52, 0.99], [0.52, 1.03], [0.2, 1.06], [0.1, 1.18]]; b.push().translate(0, y0, 0).paint(c, { gloss: 0.3 }).lathe((k.q ? P : P.filter((_, i) => i % 2 === 0 || i === 13)).map(([x, y]) => [x * W, y * S]), { sides, color: (u, v) => (k.q && v > 0.36 && v < 0.42 ? k.pal.hole : null) });
    if (k.q) { b.paint(k.pal.accent, { glow: 1.2 }).lathe([[W * 0.95, S * 0.54], [W * 0.95, S * 0.55]], { sides }); b.paint(f, { gloss: 0.4 }); for (let i = 0; i < sides; i++) { const a = i / sides * TAU, s = Math.sin(a), e = Math.cos(a); b.tube([[s * W * 0.3, S * 0.12, e * W * 0.3], [s * W * 0.99, S * 0.465, e * W * 0.99]], [S * 0.0025, S * 0.005], { sides: 4, cap: false }); b.tube([[s * W * 1.0, S * 0.585, e * W * 1.0], [s * W * 0.41, S * 0.945, e * W * 0.41]], [S * 0.005, S * 0.003], { sides: 4, cap: false }); } } b.pop(); k.light([0, y0 + S * 0.545, 0], k.pal.accent, W * 2.6, 0.7); k.light([0, y0, 0], k.pal.accent, S * 0.03, 1); k.still();
    // the bowl under its point, and low fins about it that light up one after another
    b.push().translate(0, g, 0).paint(k.tint(pale), { gloss: 0.1 }).lathe([[R * 1.1, -4], [R * 1.05, 0.2], [R * 0.98, 0.4], [R * 0.9, 0.34], [R * 0.84, 0.16], [R * 0.3, 0.12]], { sides: k.q ? 26 : 12, color: (u, v) => mix(b.c, k.pal.dark, 0.6 * smooth(0.6, 1, v)) }).paint(k.pal.hole, { ao: 0.4, gloss: 0.6 }).disc(R * 0.31, { y: 0.13, sides: k.q ? 26 : 12 }); if (k.q) b.paint(k.pal.accent, { glow: 0.8 }).lathe([[R * 0.33, 0.15], [R * 0.32, 0.15]], { sides: 26 }); b.pop(); k.solids.push({ x: 0, z: 0, r: R * 1.05, y0: -30, y1: g + 0.14 });
    for (let i = 0; i < n; i++) { k.on('fin', i); const a = i / n * TAU, x = Math.sin(a) * R * 1.22, z = Math.cos(a) * R * 1.22, h = S * 0.06 * k.r.range(0.9, 1.1); k.slab(x, z, h * 0.32, h, h * 0.7, { yaw: a, rows: 3, taper: 0.4, wear: 0.015, slant: 0.05 }); k.light([x * 0.94, k.G(x, z) + h * 0.66, z * 0.94], k.pal.accent, 1.8, 1, { climb: i / n }); }
    for (const [y, q] of [[0, 0.16], [0.16, 0.5], [0.34, 1], [0.58, 0.9], [0.8, 0.6]]) k.solids.push({ x: 0, z: 0, r: Math.max(0.6, W * q), y0: y0 + S * y, y1: y0 + S * (y + 0.24) });
    T.bench(k, Math.sin(0.26) * R * 0.92, Math.cos(0.26) * R * 0.92, 0.26 + Math.PI, 1.9, g + 0.16, true);
    k.after = () => {
      b.paint(k.pal.dark, { gloss: 0.2, sway: WIRE }).tube(Array.from({ length: 9 }, (_, i) => [0, g + S * lerp(1.2, UP, (i / 8) ** 1.6), 0]), [S * 0.009, S * 0.007, S * 0.006], { sides: k.q ? 5 : 3, cap: false });
      for (let i = 0; i < 3; i++) { k.bone([0, 0, 0]); b.paint(f, { gloss: 0.5 }).lathe([[S * 0.012, -S * 0.09], [S * 0.034, -S * 0.05], [S * 0.034, S * 0.05], [S * 0.012, S * 0.09]], { sides: 6 }).paint(k.pal.accent, { glow: 1.3 }).lathe([[S * 0.0355, -S * 0.012], [S * 0.0355, S * 0.012]], { sides: 6 }); k.light([0, 0, 0], k.pal.accent, S * 0.13, 1.1); }
      const top = g + S * UP; k.bone([0, top, 0]); b.push().translate(0, top, 0).paint(c, { gloss: 0.3 }); ringOf(b, S * 0.62, S * 0.03, S * 0.05, k.q ? 30 : 14); b.paint(f, { gloss: 0.4 }).lathe([[0, -S * 0.12], [S * 0.07, -S * 0.04], [S * 0.07, S * 0.06], [0, S * 0.22]], { sides: 7 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.tube([[0, 0, 0], [Math.sin(a) * S * 0.6, 0, Math.cos(a) * S * 0.6]], S * 0.012, { sides: 4, cap: false }); k.light([Math.sin(a) * S * 0.64, top, Math.cos(a) * S * 0.64], k.pal.warm, S * 0.12, 0.8); } b.pop(); k.still(); };
  },
  halo(k, S) {
    const r = k.on('halo'), b = k.b, g = k.G(0, 0), H = g + S, R = S * 1.3, c = mix(k.pal.stone, k.pal.pale, 0.2), f = T.frame(k), gone = r.int(0, N - 1); k.meta = { R, hold: 30 };
    for (let i = 0; i < N; i++) { if (i === gone) { k.bone([0, H, 0]); continue; } k.on('block', i); const m = k.q ? 5 : 2, part = i === (gone + 5) % N ? 0.55 : 1, half = TAU / N * 0.5 * 0.9, a0 = i / N * TAU, w = S * k.r.range(0.07, 0.085), h = S * k.r.range(0.05, 0.066); k.bone([0, H, 0]); b.push().translate(0, H, 0); const sec = [[-1, -0.55], [-0.6, -1], [0.7, -1], [1, -0.4], [1, 0.5], [0.5, 1], [-0.7, 1], [-1, 0.5]], rows = Array.from({ length: m + 1 }, (_, j) => { const a = a0 + lerp(-half, half * (part < 1 ? 0.1 : 1), j / m), e = j === 0 || j === m ? 0.86 : 1; return sec.map(([x, y], q) => { const d = part < 1 && j === m ? k.n(q * 1.7, i, 2) * 0.07 : 0; return [Math.sin(a + d) * (R + x * w * e), y * h * e, Math.cos(a + d) * (R + x * w * e)]; }); });
      b.paint(k.tint(c, 0.025), { gloss: 0.1 }).grid(rows, { wrap: true, color: (u, v) => (u > 0.3 && u < 0.7 ? b.c : mix(b.c, k.pal.dark, 0.2)) }); for (const [j, fl] of [[0, false], [m, true]]) { const a = a0 + lerp(-half, half * (part < 1 ? 0.1 : 1), j / m); b._fan(rows[j], [Math.sin(a) * R, 0, Math.cos(a) * R], fl, j ? 1 : 0, { color: mix(c, k.pal.dark, 0.5) }); }
      if (part === 1) { const q = R - w * 1.02; b.paint(k.pal.accent, { glow: 1.1 }).grid([-0.1, 0.1].map((y) => Array.from({ length: m + 1 }, (_, j) => { const a = a0 + lerp(-half, half, lerp(0.14, 0.86, j / m)); return [Math.sin(a) * q, y * h, Math.cos(a) * q]; })), { flip: true }); k.light([Math.sin(a0) * q * 0.99, H, Math.cos(a0) * q * 0.99], k.pal.accent, S * 0.1, 0.55); if (k.q) for (const e of [-0.55, 0, 0.55]) { const a = a0 + half * e; b.paint(f, { gloss: 0.4 }).push().translate(Math.sin(a) * R, -h * 1.02, Math.cos(a) * R).rotateY(a).box(S * 0.022, h * 0.16, w * 1.1, { center: true }).pop(); } } b.pop(); }
    // in its middle a dark seed, and right under it a plate in the ground
    k.bone([0, H, 0]); b.push().translate(0, H, 0).paint(k.pal.metal, { gloss: 0.7 }).lathe([[0, -S * 0.13], [S * 0.045, -S * 0.02], [S * 0.045, S * 0.015], [0, S * 0.08]], { sides: 6 }).paint(k.pal.accent, { glow: 1.4 }).lathe([[S * 0.0475, -S * 0.008], [S * 0.0475, S * 0.004]], { sides: 6 }).pop(); k.light([0, H, 0], k.pal.accent, S * 0.2, 0.9); k.still();
    b.push().translate(0, g, 0).paint(k.tint(c), { gloss: 0.1 }).lathe([[S * 0.11, -4], [S * 0.105, 0.5], [S * 0.09, 0.62], [S * 0.05, 0.5], [0, 0.5]], { sides: k.q ? 18 : 9 }); if (k.q) b.paint(k.pal.accent, { glow: 0.8 }).lathe([[S * 0.086, 0.625], [S * 0.083, 0.62]], { sides: 18 }); b.pop(); k.light([0, g + 1, 0], k.pal.accent, S * 0.07, 0.5); k.solids.push({ x: 0, z: 0, r: S * 0.105, y0: -30, y1: g + 0.55 });
    const q = S * 0.42; for (let i = 0; i < N; i++) { k.on('stone', i); const a = (i + 0.5) / N * TAU, x = Math.sin(a) * q, z = Math.cos(a) * q, h = S * 0.035 * k.r.range(0.9, 1.15) + 0.6; k.slab(x, z, h * 0.8, h, h * 0.42, { yaw: a, rows: 2, wear: 0.02, taper: 0.7, slant: 0.12 }); k.light([x * 0.95, k.G(x, z) + h * 0.72, z * 0.95], k.pal.accent, 1.9, 1, { over: a }); }
    T.bench(k, 0, S * 0.2, Math.PI, 1.9, null, true);
  },
};

const Y1 = new THREE.Vector3(0, 1, 0);
export const MOVE = {
  thread(o, t) { const { low, high } = o.meta; for (let i = 0; i < 3; i++) { const x = (t / 150 + i / 3 + o.ph / TAU) % 1; o.bones[i + 2].position.y = lerp(low, high, x * x * (3 - 2 * x)); } o.bones[1].quaternion.setFromAxisAngle(Y1, t * 0.03); o.bones[5].quaternion.setFromAxisAngle(Y1, t * 0.05); },
  halo(o, t) { o.turn = (t * 0.018 + o.ph) % TAU; for (let i = 0; i < N; i++) { const b = o.bones[i + 1]; b.quaternion.setFromAxisAngle(Y1, o.turn); b.position.y = o.pivots[i + 1][1] + Math.sin(t * 0.21 + i * 1.7) * o.site.size * 0.014; } const s = o.bones[N + 1]; s.quaternion.setFromAxisAngle(Y1, -t * 0.12); s.position.y = o.pivots[N + 1][1] + Math.sin(t * 0.3) * o.site.size * 0.01; },
};
// how strong a stone of the halo is lit: while one of the blocks is over it
export const overIt = (o, a) => { let d = (a - o.turn) / TAU * N; d -= Math.round(d); return smooth(0.42, 0.1, Math.abs(d)); };

