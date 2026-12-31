// The dead giants of Blackwell. They lie on their backs as they sank, half in the sand, and the wind has taken what was between the bones.
//   bwRibs   both rows of ribs of one of them, up out of the sand and in over one another. Some broke, one or two are gone       bwSpine  a back that comes up in a bow and goes under again, with its spines
//   bwSkull  on its side, one eye to the sky       bwSeep  what they have become: bubbles of residue that stand on a pool and never break
//   bwThorn, bwLily  the two plants no other world has
// Nothing here is even: every rib is bent, thinned and broken by its own number, and in the game each stands sunk to another depth (hover, lives.js), turned, scaled and leaning
import { Mesher, bezier } from '../../gfx/kit.js';
import { mix, shift } from '../../core/color.js';
import { Rng } from '../../core/hash.js';
const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// old bone: white where the sun has it, brown towards the sand, black at the root, where the oil still climbs in it
function hues(w) { const b = w.land.own.bone; return { pale: shift(b, { l: 0.05, c: 0.95 }), bone: b, old: mix(b, w.pal.rock, 0.42), root: mix(b, w.pal.g2, 0.82), hole: mix(w.pal.water, w.pal.g2, 0.35) }; }
const stain = (c, h, n, H) => { const k = smooth(-0.02, 0.22, h / H + n); return k < 0.5 ? mix(c.root, c.old, k * 2) : mix(c.old, mix(c.bone, c.pale, smooth(0.3, 0.9, h / H)), k * 2 - 1); };

function bwRibs(s, w) {
  const H = s.size, r = new Rng(s.seed, 'ribs'), c = hues(w), n = 8, long = H * r.range(1.5, 1.8), L = [], gone = r.int(2, 5), sway = r.range(-0.14, 0.14) * H;
  for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
    const u = i / (n - 1), big = (0.5 + 0.5 * sin(Math.PI * (0.16 + 0.72 * u)) ** 0.8) * r.range(0.9, 1.06) * (side > 0 ? 1 : r.range(0.8, 0.96)), q = r.next(), cut = i === gone && side > 0 ? 0 : q < 0.2 ? r.range(0.3, 0.55) : q < 0.36 ? r.range(0.7, 0.85) : 1; if (!cut) continue;
    const z = (u - 0.5) * long + r.range(-0.03, 0.03) * long, x = sway * sin(u * 3), top = H * big, wide = H * 0.4 * (0.75 + 0.35 * sin(Math.PI * u)) * r.range(0.93, 1.07), back = H * (0.1 + 0.16 * u) * r.range(0.6, 1.3);
    const P = bezier([x + side * wide * 0.5, -H * 0.12, z], [x + side * wide * 1.35, top * 0.22, z + back * 0.2], [x + side * wide * 1.2, top * 0.92, z + back * 0.8], [x + side * wide * r.range(0.02, 0.24), top * r.range(0.95, 1.04), z + back * 1.5], 18);
    L.push({ P, cut, th: H * 0.027 * r.range(0.88, 1.12) * (0.75 + 0.35 * big), side, seed: r.range(-0.05, 0.05), big: top * cut });
  }
  const at = (P, t) => { const v = t * 18, i = Math.min(17, v | 0), f = v - i; return P[i].map((a, k) => a + (P[i + 1][k] - a) * f); };
  const large = [...L].sort((a, b) => b.big - a.big), make = (sides, steps, fat, back, many = 99) => { const b = new Mesher(); for (const q of large.slice(0, many)) {
    const pts = [], rad = [], broke = q.cut < 1; for (let i = 0; i <= steps; i++) { const t = i / steps * q.cut; pts.push(at(q.P, t)); rad.push(q.th * fat * (0.8 + 0.75 * sin(Math.PI * Math.min(1, t * 1.15 + 0.12)) - 0.42 * t) * (i === steps ? (broke ? 0.62 : 0.12) : 1)); }
    if (broke) { const a = pts[steps], p = pts[steps - 1]; pts.push(a.map((v, k) => v + (v - p[k]) * 0.22 + (k === 2 ? q.th * 0.5 : 0))); rad.push(0); }
    const S = Array.from({ length: sides }, (_, i) => [sin(i / sides * TAU) * 0.62, cos(i / sides * TAU) * 1.25]); b.tube(pts, rad, { sides, section: S, cap: false, twist: 0.35 * q.side, color: (u, v, p) => (broke && v > 0.97 ? c.old : stain(c, p[1], q.seed + 0.03 * sin(u * TAU * 2 + v * 11), H)) }); }
    // what is left of the back lies between them, just out of the sand
    for (let i = 0; i < back; i++) { const u = (i + 0.5) / back, k = H * 0.05 * (1 + 0.3 * sin(i * 2.4)); b.push().translate(sway * sin(u * 3), -H * 0.012 * (1 + sin(i * 1.7)), (u - 0.5) * long).rotateY(0.2 * sin(i * 3.1)); b.ball(k, { detail: 0, warp: (v) => [v[0] * k * 1.15, v[1] * k * (v[1] > 0 ? 1.5 : 0.6), v[2] * k * 0.75], color: (u2, v2) => mix(c.root, c.old, v2) }); b.pop(); } return b.build({ crease: 55 }); };
  const flat = new Mesher(); for (const q of large.slice(0, 8)) { const fine = flat.count < 90, a = at(q.P, 0.06), m = at(q.P, (fine ? 0.42 : 0.58) * q.cut), m2 = fine ? at(q.P, 0.74 * q.cut) : m, e = at(q.P, q.cut), t = q.th * 1.5, o = (p, k) => [p[0] + k * t * 0.7, p[1], p[2] + k * t]; for (const d of [1, -1]) { flat.quad(o(a, -d), o(a, d), o(m, d), o(m, -d), { color: (u, v) => (v ? c.bone : c.old) }); if (fine) flat.quad(o(m, -d), o(m, d), o(m2, d), o(m2, -d), { color: c.bone }); flat.tri(o(m2, -d), o(m2, d), e, { color: c.bone }); } }
  return { lods: [make(5, 7, 1, 5), make(3, 4, 1.1, 0, 11), flat.build()], height: H, radius: H * 0.1, reach: H * 1.1, hollow: true, wrap: 0.18, feet: L.map((q) => { const p = at(q.P, 0.12); return [p[0], p[2], q.th * 1.3]; }) };
}

function bwSpine(s, w) {
  const H = s.size, r = new Rng(s.seed, 'spine'), c = hues(w), n = 17, long = H * 3.1, bend = r.range(0.25, 0.5) * r.sign(), dip = r.range(0.6, 0.72), J = [];
  for (let i = 0; i < n; i++) { const u = i / (n - 1), a = (u - 0.5) * bend * 2, z = (u - 0.5) * long, x = bend * long * 0.35 * (u - 0.5) ** 2 * 4, hump = sin(Math.PI * clamp(u / dip, 0, 1)) ** 1.3 * 0.42 + (u > dip ? sin(Math.PI * (u - dip) / (1 - dip)) ** 1.5 * 0.11 : 0); J.push({ p: [x, H * (hump - 0.055), z], u, yaw: a * 2.2, up: H * (0.16 + 0.42 * sin(Math.PI * clamp(u * 1.15, 0, 1)) ** 2) * r.range(0.84, 1.08) * (r.chance(0.16) ? 0.45 : 1), k: H * (0.052 + 0.036 * sin(Math.PI * u)), tilt: 0.16 + 0.35 * u + r.range(-0.08, 0.08), l: r.range(0.6, 1), m: r.range(0.6, 1) }); }
  const pitch = (i) => { const a = J[Math.max(0, i - 1)].p, b = J[Math.min(n - 1, i + 1)].p; return -Math.atan2(b[1] - a[1], b[2] - a[2]); };
  const gap = long / (n - 1) * 1.04, make = (l) => { const b = new Mesher(); J.forEach((j, i) => {
    const col = (u, v, p) => mix(c.old, c.pale, 0.25 + 0.7 * smooth(0, j.up, p[1])), k = j.k; b.push().translate(...j.p).rotateY(j.yaw).rotateX(pitch(i));
    if (l === 0) b.push().rotateX(Math.PI / 2).lathe([[k, -gap * 0.5], [k * 0.7, 0], [k, gap * 0.5]], { sides: 7, color: mix(c.root, c.old, 0.75) }).pop(); else if (l === 1 && !(i & 1)) b.box(k * 1.4, k * 1.5, gap * 2, { center: true, color: c.old });
    const e = [0, j.up * cos(j.tilt), -j.up * sin(j.tilt)], m = e.map((v) => v * 0.5); m[2] += k * 0.3;
    if (l === 0) { b.tube([[0, k * 0.4, 0], m, e], [k * 0.75, k * 0.42, k * 0.3], { section: [[0.32, 0], [0, 1], [-0.32, 0], [0, -1]].map(([x, z]) => [z, x]), color: col }); for (const d of [-1, 1]) { const t = k * (d > 0 ? j.l : j.m); b.tube([[d * k * 0.6, 0, 0], [d * k * 1.7, k * 0.35, -k * 0.2], [d * (k * 1.4 + t * 1.9), -k * 0.5 * t / k, -k * 0.9]], [k * 0.36, k * 0.26, 0], { sides: 3, cap: false, color: c.old }); } }
    else if (l === 1) b.tube([[0, 0, 0], e], [k * 0.62, k * 0.3], { sides: 3, cap: false, color: col }); else for (const d of [k, -k]) b.tri([0, 0, d], [0, 0, -d], e, { color: c.bone });
    b.pop(); }); if (l === 2) for (let i = 0; i < n - 4; i += 4) for (const e of [1, -1]) { const a = J[i], d = J[i + 4]; b.quad([a.p[0], a.p[1] - a.k * e, a.p[2]], [d.p[0], d.p[1] - d.k * e, d.p[2]], [d.p[0], d.p[1] + d.k * e, d.p[2]], [a.p[0], a.p[1] + a.k * e, a.p[2]], { color: c.old }); } return b.build({ crease: 45 }); };
  return { lods: [make(0), make(1), make(2)], height: H * 0.9, radius: H * 0.08, reach: H * 1.7, hollow: true, wrap: 0.18, feet: J.filter((j) => j.p[1] < H * 0.16).map((j) => [j.p[0], j.p[2], j.k * 1.2]) };
}

// The skull: rings from the snout (v 0) to the neck (v 1). Eyes, nostrils and the pit of the cheek are pressed into it and dark
function bwSkull(s, w) {
  const H = s.size, r = new Rng(s.seed, 'skull'), c = hues(w), long = H * 1.75, wide = H * 0.46, turn = r.range(0.35, 0.75) * r.sign(), hook = r.range(0.05, 0.16), crest = r.range(0.12, 0.3);
  const prof = [[0, 0.1, 0.1], [0.05, 0.34, 0.3], [0.16, 0.42, 0.4], [0.3, 0.44, 0.5], [0.42, 0.56, 0.68], [0.52, 0.8, 0.9], [0.62, 0.95, 1], [0.74, 1, 1.02], [0.86, 0.86, 0.92], [0.95, 0.6, 0.7], [1, 0.3, 0.36]], P = (v) => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < v) i++; const a = prof[i], b = prof[i + 1], f = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  const pit = (v, a, v0, a0, sv, sa) => { const x = (v - v0) / sv, y = (Math.abs(a) - a0) / sa; return smooth(1.15, 0.55, Math.sqrt(x * x + y * y)); };
  const skin = (n, m, lod) => { const rows = []; for (let j = 0; j <= m; j++) { const v = j / m, [wx, wy] = P(v), row = []; for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI, eye = pit(v, a, 0.56, 0.95, 0.105, 0.4), nose = pit(v, a, 0.12, 0.42, 0.05, 0.22), cheek = pit(v, a, 0.78, 1.55, 0.1, 0.35), k = 1 - 0.5 * eye - 0.35 * nose - 0.3 * cheek + 0.13 * pit(v, a, 0.5, 0.7, 0.2, 0.2) * (1 - eye), sx = sin(a), sy = cos(a), roof = sy > 0 ? 1 + crest * smooth(0.35, 0.9, v) * smooth(0.5, 0, Math.abs(a)) : 0.55; row.push([sx * wx * wide * k * (1 + 0.12 * cos(2 * a)), sy * wy * H * 0.36 * k * roof - hook * H * (1 - v) ** 3, (0.5 - v) * long]); } rows.push(row); }
    const col = (u, v) => { const a = u * TAU - Math.PI, d = Math.max(pit(v, a, 0.56, 0.95, 0.105, 0.4), pit(v, a, 0.12, 0.42, 0.05, 0.22), 0.8 * pit(v, a, 0.78, 1.55, 0.1, 0.35)); return mix(mix(c.pale, c.old, 0.3 + 0.3 * sin(v * 23 + 3 * sin(a * 2)) * sin(a * 5) + 0.3 * smooth(1, 2.8, Math.abs(a))), c.hole, smooth(0.35, 0.8, d)); };
    const b = new Mesher(); b.translate(0, H * 0.13, 0).rotateZ(turn).rotateX(-0.12); b.grid(rows, { wrap: true, color: col, mat: (u, v) => ({ ao: 1 - 0.35 * pit(v, u * TAU - Math.PI, 0.56, 0.95, 0.105, 0.4) }) });
    if (lod < 2) { const T = lod ? 3 : 9; for (const side of [-1, 1]) { for (let i = 0; i < T; i++) { const v = 0.07 + 0.36 * i / T, [wx, wy] = P(v), x = side * wx * wide * 0.8, y = -wy * H * 0.17 - hook * H * (1 - v) ** 3, l = H * (i === 1 || i === 2 ? 0.26 : 0.09 + 0.04 * sin(i * 2.7 + side)); if (r.chance(0.12)) continue; b.tube([[x, y, (0.5 - v) * long], [x * 1.05, y - l * 0.6, (0.5 - v) * long - l * 0.12], [x * 0.9, y - l, (0.5 - v) * long - l * 0.4]], [H * 0.03, H * 0.022, 0], { sides: lod ? 3 : 4, cap: false, color: c.pale }); }
      // a horn back over the neck, and on one side only half of it
      const hl = side > 0 ? 1 : 0.42, q = bezier([side * wide * 0.5, H * 0.3, -long * 0.18], [side * wide * 1.2, H * 0.62, -long * 0.3], [side * wide * 1.5, H * 0.6, -long * 0.6], [side * wide * 1.25, H * 0.25, -long * 0.8], lod ? 4 : 8), e = Math.max(2, Math.round((q.length - 1) * hl)); b.tube(q.slice(0, e + 1), q.slice(0, e + 1).map((_, i) => H * 0.075 * (1 - i / (q.length - 1) * 0.92)), { sides: lod ? 3 : 6, cap: lod === 0, color: (u, v) => mix(c.old, c.bone, v) }); } } return b.build({ crease: 50 }); };
  return { lods: [skin(22, 18, 0), skin(9, 9, 1), skin(5, 5, 2)], height: H * 0.8, radius: H * 0.4, reach: long * 0.7, wrap: 0.18, feet: [[0, long * 0.3, wide * 0.4], [0, 0, wide * 0.62], [0, -long * 0.28, wide * 0.95]] };
}

function bwSeep(s, w) {
  const r = new Rng(s.seed, 'seep'), k = s.size, oil = mix(w.pal.water, w.pal.g2, 0.18), L = [[0, 0, 1]]; for (let i = 0; i < 6; i++) { const a = i * 2.4 + r.range(-0.4, 0.4), d = k * r.range(1.1, 2.6); L.push([sin(a) * d, cos(a) * d, r.range(0.25, 0.62)]); }
  const make = (sides, up, many) => { const b = new Mesher(); for (const [x, z, q] of L.slice(0, many)) { const R = k * q, P = []; for (let i = 0; i <= up; i++) { const a = i / up * Math.PI / 2; P.push([Math.max(0, cos(a)) * R * (i === 0 ? 1.12 : 1), sin(a) * R * 0.72 - 0.03]); } b.push().translate(x, 0, z).lathe(P, { sides, color: (u, v) => mix(oil, w.pal.accent, 0.05 + 0.12 * smooth(0.1, 0.5, v) * (1 - v)), mat: { gloss: 1 } }).pop(); } return b.build({ crease: 90 }); };
  return { lods: [make(12, 5, 7), make(7, 4, 5), make(5, 2, 3)], height: k * 0.75, radius: k, reach: k * 3, wrap: 0.05 };
}

// a thorn bush, all of it bent the way the wind goes: bare stems out of one root, and thorns on them longer than a hand
function bwThorn(s, w) {
  const H = s.size, r = new Rng(s.seed, 'thorn'), { a, b, bark } = s.colors, L = []; for (let i = 0; i < 9; i++) { const f = i * 2.4 + r.range(-0.4, 0.4), out = H * r.range(0.35, 0.95), up = H * r.range(0.5, 1), k = r.range(-0.5, 0.5); L.push({ P: bezier([0, -0.08, 0], [sin(f) * out * 0.35, up * 0.75, cos(f) * out * 0.35], [sin(f + k) * out * 0.8, up * 1.05, cos(f + k) * out * 0.8], [sin(f + k * 2) * out * 1.25, up * r.range(0.45, 0.95), cos(f + k * 2) * out * 1.25], 8), t: H * r.range(0.018, 0.03), f }); }
  const make = (n, step, thorns) => { const b_ = new Mesher(); for (const q of L.slice(0, n)) { const P = q.P.filter((_, i) => i % step === 0); b_.tube(P, P.map((_, i) => q.t * (step > 2 ? 1.5 : 1) * (1 - 0.85 * i / (P.length - 1))), { sides: 3, cap: false, color: (u, v) => mix(bark, a, v) });
    for (let i = 0; i < thorns; i++) { const j = 2 + i % 6, p = q.P[j], d = i * 2.4 + q.f, l = H * (0.09 + 0.05 * sin(i * 4.1)), g = q.t * 0.7, e = [p[0] + sin(d) * l, p[1] + l * 0.55, p[2] + cos(d) * l], n0 = [cos(d) * g, 0, -sin(d) * g]; for (const m of [1, -1]) b_.tri([p[0] + n0[0] * m, p[1], p[2] + n0[2] * m], [p[0] - n0[0] * m, p[1], p[2] - n0[2] * m], e, { color: b }); } } return b_.build({ crease: 60 }); };
  return { lods: [make(9, 1, 12), make(7, 4, 4), make(5, 4, 0)], height: H * 0.9, radius: 0.12, reach: H * 1.2, wrap: 0.3 };
}
// the lily of the pools: one stem, one cup of six petals that opens at the sky, nearly black, with an ember down in the throat
function bwLily(s) {
  const H = s.size, r = new Rng(s.seed, 'lily'), { a, b, bark, glow } = s.colors, cup = H * 0.3, bow = H * 0.07, top = [bow, H * 0.72, 0], leaf = r.range(0, 6);
  const make = (n, up, stem, leaves) => { const m = new Mesher(), rows = []; m.tube(bezier([0, -0.05, 0], [0, H * 0.3, 0], [bow * 1.6, H * 0.5, 0], top, stem), Array.from({ length: stem + 1 }, () => H * 0.016), { sides: 3, cap: false, color: bark });
    for (let j = 0; j <= up; j++) { const v = j / up, row = []; for (let i = 0; i < n; i++) { const f = i / n * TAU, pet = 0.5 + 0.5 * cos(f * 6), R = cup * (0.07 + 0.8 * v ** 1.9 * (1 - 0.4 * (1 - pet) * v)); row.push([top[0] + sin(f) * R, top[1] + cup * (1.05 * v - 0.32 * v ** 5 * (0.5 + pet)) - cup * 0.25 * v * v * (1 - pet), cos(f) * R]); } rows.push(row); }
    const col = (inside) => (u, v) => (inside ? mix(mix(glow, a, smooth(0.05, 0.45, v)), b, smooth(0.6, 1, v)) : mix(bark, b, smooth(0, 0.35, v))); m.grid(rows, { wrap: true, color: col(false) }); m.grid(rows.map((q) => q.map((p) => [top[0] + (p[0] - top[0]) * 0.94, p[1] + H * 0.008, p[2] * 0.94])), { wrap: true, flip: true, color: col(true), mat: (u, v) => ({ glow: 0.8 * smooth(0.4, 0.05, v) }) });
    for (let i = 0; i < leaves; i++) { const f = leaf + i * 2.2, l = H * (0.42 - 0.07 * i); m.blade([[0, 0, 0], [sin(f) * l * 0.5, l * 0.45, cos(f) * l * 0.5], [sin(f) * l, l * 0.3, cos(f) * l]], [H * 0.02, H * 0.045, 0], [cos(f), 0, -sin(f)], { color: (u, v) => mix(bark, b, v) }); } return m.build({ crease: 70 }); };
  return { lods: [make(24, 6, 5, 3), make(12, 3, 2, 2), make(6, 1, 1, 0)], height: H, radius: 0.05, reach: H * 0.5, wrap: 0.35 };
}
export const relics = { bwRibs, bwSpine, bwSkull, bwSeep, bwThorn, bwLily };
