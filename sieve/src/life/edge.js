// What grows only where one thing turns into another: at the rim of a wood, in shallow water, on walls of rock, high up, at the poles.
// Scenery like the grass, nobody picks it. essence/ecology.js says which and where (niche.at), planet/build.js finds the place and turns
// each one: +z looks out of the wood, or away from the wall. flora.js grows it. One unit is the height.
import { lerp, clamp, TAU, norm } from '../core/math.js';
import { GOLD, UP, mad, mad2, ray, across, facing, along, leaf, dish, turned, strip } from './plantkit.js';

const OUT = [0, 0, 1], SIDE = [1, 0, 0], core = (L, c, soft, under = 0.3) => { L.core = c; L.soft = soft; L.under = under; };
export const edge = {
  // ---- rim: slats spread in half a wheel on a stalk, all of them held toward the open
  vanes(x) {
    const { g, r, st } = x, m = r.int(1, 2) + 1, slats = r.int(7, 11), open = lerp(1.35, 1.8, g.wide), wd = lerp(0.04, 0.062, g.round), hub = r.range(0.42, 0.56); x.r0 = 0.04; x.wood = 0.12;
    for (let i = 0; i < m; i++) {
      const s = i ? r.range(0.5, 0.78) : 1, o = i ? r.sign() * r.range(0.5, 0.95) : 0, c = [o, hub * s, 0.16 * s + (i ? r.range(-0.2, 0.1) : 0)], R = (1 - hub) * s * 0.99; x.axis([[o * 0.7, -0.03, -0.06], [o * 0.9, c[1] * 0.55, 0], c], [0.026 * s, 0.02 * s, 0.014 * s], { lvl: 1, w: 0.3 });
      x.part(s, 5, (L, n) => { core(L, mad(c, OUT, -0.6), 0.5, 0.1); const k = clamp(Math.round(n / 2), 3, slats), per = Math.max(1, (n / k) | 0), f = Math.sqrt(slats / k); for (let j = 0; j < k; j++) { const a = k > 1 ? (j / (k - 1) * 2 - 1) * open : 0, d = norm([Math.sin(a), Math.cos(a), 0.26]); leaf(L, mad(c, d, R * 0.1), d, norm([0, 0.25, 1]), R * (1 - 0.1 * Math.abs(a)), wd * s * f, per, { ...st, pk: 0.8, w0: 0.3, sharp: 0.22, curl: 0.4, fold: 0, a0: 0.55, flex: st.flex * 0.6 }, 0.12 * Math.cos(j * 3.1), 1); } });
    }
  },
  // stems that lean out of the wood, a closed bud hanging from the end of each
  lanterns(x) {
    const { g, r, st } = x, m = r.int(3, 5), reach = lerp(0.5, 0.95, g.wide), k = lerp(0.06, 0.1, g.swell); x.r0 = 0.06; x.wood = 0.42;
    for (let i = 0; i < m; i++) {
      const s = i ? r.range(0.5, 0.9) : 0.99, o = (i - (m - 1) / 2) * r.range(0.22, 0.34), P = []; for (let j = 0; j <= 7; j++) { const t = j / 7, a = t * 2.35; P.push([o * (0.4 + 0.8 * t), s * Math.sin(Math.min(a, 1.57)) - (a > 1.57 ? s * 0.34 * (1 - Math.cos((a - 1.57) * 1.5)) : 0) - 0.03 * (1 - t), reach * s * (1 - Math.cos(a)) * 0.6]); } x.axis(P, P.map((_, j) => 0.022 * (1.2 - 0.85 * j / 7)), { lvl: 1, w: 0.5, soft: true, tone: 0.2 });
      const e = P[7]; x.part(k * 7, 4, (L, n) => { L.core = null; turned(L, mad(e, UP, 0.02), norm([0, -1, 0.12]), k * s * 3.2, (v) => [0.34 * Math.pow(Math.sin(Math.pow(v, 0.75) * 3.1), 0.8), v], n, { C: st.heart ? st.bloom : st.leaf, c0: 0.35, c1: 1, a0: 0.8, gloss: 0.3, flex: st.flex, sides: 5, glow: st.heart ? (v) => st.heart * v * 0.8 : null }); }, { max: 24, pri: i ? 0.9 : 1 });
    }
  },
  // ---- water: narrow half hoops, one within the other or in a row. A still pan closes each to a whole one
  rings(x) {
    const { g, r, st } = x, m = r.int(3, 5), row = r.chance(0.5), wd = lerp(0.034, 0.06, g.round), lean = r.range(-0.2, 0.2), sq = lerp(0.62, 0.95, g.wide); x.r0 = 0.05; x.wood = 0.02;
    for (let i = 0; i < m; i++) { const R = row ? 1 - 0.13 * i - 0.05 * (i & 1) : 1 - i * lerp(0.2, 0.26, g.many), z = row ? (i - (m - 1) / 2) * 0.42 : 0.05 * i, o = row ? 0.16 * Math.sin(i * 2.3) : 0; if (R < 0.15) break; x.part(R, 4, (L, n) => { L.core = null; const k = clamp(n >> 1, 2, 14), P = []; for (let j = 0; j <= k; j++) { const a = j / k * Math.PI; P.push([o - Math.cos(a) * R * sq, Math.sin(a) * R * 0.99, z + lean * Math.sin(a) * R]); }
      let pr = -1; for (let j = 0; j <= k; j++) { const a = j / k * Math.PI, w = wd * (0.55 + 0.45 * Math.sin(a)), c = st.leaf(0.25 + 0.6 * Math.sin(a) + 0.06 * i), u = [-Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.89], A = L.edge(L.v(mad(P[j], u, -w), c, 1, st.flex * 0.25 * Math.sin(a), 0.3), u, -1, w, wd), B = L.edge(L.v(mad(P[j], u, w), c, 1, st.flex * 0.25 * Math.sin(a), 0.3, st.tipGlow * 0.7), u, 1, w, wd); if (pr >= 0) L.q(pr, pr + 1, B, A); pr = A; } }, { max: 30 }); }
  },
  // rounds afloat about a few buds on stalks. Placed at the height of the water (niche.afloat)
  pads(x) {
    const { g, r, st } = x, m = r.int(6, 10), R = lerp(1.7, 2.6, g.wide), up = r.range(0.05, 0.16), b = r.int(1, 3); x.r0 = 0.04; x.wood = 0.12;
    for (let i = 0; i < m; i++) { const a = i * GOLD + 0.6, q = R * Math.sqrt((i + 0.35) / m), s = r.range(0.42, 0.72) * lerp(1.1, 0.75, i / m), c = [Math.sin(a) * q, 0.035 + 0.012 * (i % 3), Math.cos(a) * q], az = r.next() * 6, dc = r.range(-0.14, 0.12); x.part(s * s, 3, (L, n) => { core(L, mad(c, UP, -3), 0.8, 0); dish(L, c, UP, s, clamp(n, 3, 9), st, { rag: 0.1, dome: -up, az, dc, ao: 1, seed: i + 1.7, glow: st.tipGlow * 0.5 }); }, { max: 9 }); }
    for (let i = 0; i < b; i++) { const s = i ? r.range(0.5, 0.8) : 0.98, a = i * GOLD, p = [Math.sin(a) * 0.3 * i, 0, Math.cos(a) * 0.3 * i], e = [p[0] * 1.4 + g.sweep * 0.2, s * 0.72, p[2] * 1.4]; x.axis([[p[0], -0.05, p[2]], [p[0] * 1.1, s * 0.4, p[2] * 1.1], e], [0.028, 0.022, 0.018], { lvl: 1, w: 0.25, soft: true }); x.part(0.5 * s, 4, (L, n) => { L.core = null; turned(L, e, norm([g.sweep * 0.3, 1, 0]), s * 0.29, (v) => [0.36 * Math.sin(Math.pow(v, 0.7) * 3.05), v], n, { C: st.bloom, c0: 0.2, c1: 0.95, a0: 0.75, gloss: 0.25, flex: st.flex * 0.5, sides: 5, glow: st.heart ? (v) => st.heart * v * 0.6 : null }); }, { max: 18 }); }
  },
  // masts with a few level rounds, wider toward the top
  spools(x) {
    const { g, r, st } = x, m = r.int(2, 4), n0 = r.int(2, 4), w0 = lerp(0.2, 0.32, g.wide); x.r0 = 0.05; x.wood = 0.2;
    for (let i = 0; i < m; i++) { const s = i ? r.range(0.45, 0.85) : 0.99, a = i * GOLD + 1, q = i ? 0.34 * Math.sqrt(i) : 0, p = [Math.sin(a) * q, 0, Math.cos(a) * q], P = [[p[0], -0.04, p[2]], [p[0] * 1.03, s * 0.5, p[2] * 1.03], [p[0] * 1.08 + g.sweep * 0.05, s, p[2] * 1.08]]; x.axis(P, [0.02, 0.016, 0.009], { lvl: 1, w: 0.3 });
      for (let j = 0; j < n0; j++) { const t = lerp(0.42, 0.93, j / (n0 - 1)), c = along(P, t), R = w0 * s * lerp(0.62, 1.2, j / (n0 - 1)) * (j & 1 ? 0.8 : 1); x.part(R * R * 4, 3, (L, n) => { core(L, mad(c, UP, -1), 0.7, 0.05); dish(L, c, norm([0.06 * Math.sin(j * 2 + i), 1, 0.06 * Math.cos(j * 3)]), R, clamp(n, 3, 8), st, { rag: 0.08, dome: -0.12, az: j, dc: 0.07 * Math.sin(j * 2.1 + i), glow: st.tipGlow * 0.5 }); }, { max: 8, pri: 1 - 0.1 * i }); } }
  },
  // ---- cliff: a dark stem lying in a joint of the rock, blunt fins of uneven length out of it, up and away from the wall. Its root is at the bottom
  ledges(x) {
    const { g, r, st } = x, m = r.int(5, 9), wide = lerp(0.7, 1.15, g.long), wd = lerp(0.1, 0.17, g.wide), sty = { ...st, pk: 0.7, w0: 0.3, sharp: 0.3, curl: -0.5, fold: 0.05, rim: 0.03, c0: 0.02, c1: 0.62, vein: 0, flex: 0.02, a0: 0.3 }; x.r0 = 0.06; x.wood = 0.3;
    const P = Array.from({ length: 6 }, (_, i) => { const t = i / 5 * 2 - 1; return [t * wide, 0.05 + 0.05 * Math.sin(i * 2.1) + r.range(-0.02, 0.02), 0.03 - 0.12 * t * t]; }); x.axis(P, [0.03, 0.07, 0.085, 0.08, 0.06, 0.025], { lvl: 1, w: 0.6, tone: 0.1 });
    for (let i = 0; i < m; i++) { const t = (i + r.range(0.2, 0.8)) / m, s = i === (m >> 1) ? 1 : r.range(0.25, 0.85), p = along(P, 0.06 + 0.88 * t), d = norm([r.range(-0.3, 0.3), 0.8, r.range(0.5, 0.95)]), dc = r.range(-0.12, 0.1); x.part(s, 4, (L, n) => { core(L, mad2(p, OUT, -0.7, UP, 0.2), 0.45, 0.2); leaf(L, p, d, facing(d), s * 1.12, wd * s ** 0.6, clamp(n, 2, 12), sty, dc, 1); }, { max: 12, pri: s }); }
  },
  // a fringe out of a joint in the rock, long and short, that falls along the wall and lies close to it. Its root is at the top
  veil(x) {
    const { g, r, st } = x, k = r.int(9, 14), wide = lerp(0.3, 0.5, g.long), sty = { ...st, curl: -0.16, pk: 0.4, w0: 0.6, sharp: 0.55, fold: 0, flex: st.flex * 1.2, a0: 0.35, c0: 0.0, c1: 0.66, vein: 0 }; x.r0 = 0.05; x.wood = 0.3;
    const P = Array.from({ length: 6 }, (_, i) => { const t = i / 5 * 2 - 1; return [t * wide, 0.95 + 0.02 * Math.sin(i * 2.3), 0.06 - 0.1 * t * t]; }); x.axis(P, [0.02, 0.05, 0.065, 0.06, 0.045, 0.018], { lvl: 1, w: 0.4, tone: 0.1 });
    const D = Array.from({ length: k }, (_, i) => ({ t: (i + r.range(0.1, 0.9)) / k, h: i === (k >> 1) ? 0.98 : r.range(0.2, 0.55) + 0.4 * r.next() ** 3, z: r.range(0.05, 0.14), o: r.range(-0.07, 0.07), w: r.range(0.75, 1.3) })), L0 = [...D].sort((a, b) => b.h - a.h);
    x.part(4, 6, (L, n) => { const c = clamp((n / 5) | 0, Math.min(k, n >> 1, 5), k), per = Math.max(2, (n / c) | 0), f = Math.pow(k / c, 0.7); core(L, [0, 0.6, -1], 0.6, 0.1); for (let i = 0; i < c; i++) { const q = L0[i], p = along(P, q.t); leaf(L, mad(p, OUT, q.z), norm([q.o, -1, 0.62]), norm([q.o * 3, 0.5, 1]), q.h * 1.08, 0.04 * f * q.w * lerp(0.8, 1.3, g.round), Math.min(per, 6), { ...sty, tipGlow: i & 1 ? 0 : st.tipGlow || st.dots * 0.6 }, 0.1 * Math.sin(i * 4), 1); } }, { max: 84 });
  },
  // ---- high ground: hard scales laid close over one another, against the wind
  shingle(x) {
    const { g, r, st } = x, rows = 3, R = lerp(1.25, 1.8, g.wide), k0 = r.int(6, 8), sty = { ...st, pk: 0.62, w0: 0.45, sharp: 0.42, curl: -0.6, fold: 0.06, rim: 0.12, vein: 0, flex: 0, a0: 0.55 }; x.r0 = 0.1; x.wood = 0.02; x.sink = 0.13;
    for (let i = 0; i < rows; i++) { const t = i / (rows - 1), k = k0 - i * 2, e = lerp(0.16, 0.9, t), l = R * lerp(0.62, 0.36, t); x.part(k * l, k, (L, n) => { const per = Math.max(1, (n / k) | 0); for (let j = 0; j < k; j++) { const a = (j + i * 0.5) / k * TAU, o = ray(a, 0), p = mad2([0, 0.02 + 0.24 * t, 0], o, R * lerp(0.42, 0.06, t), SIDE, g.sweep * 0.2 * t), d = norm([o[0] * Math.cos(e) + g.sweep * 0.25, Math.sin(e), o[2] * Math.cos(e)]); core(L, mad(p, UP, -1.5), 0.5, 0.15); leaf(L, p, d, facing(d), l * (1 + 0.1 * Math.sin(j * 3.7 + i)), l * 0.55 * 6 / k, Math.min(per, 4), sty, 0.13 * t + 0.07 * Math.sin(j * 2.9), 1); } }, { max: k * 4 }); }
    x.part(0.5, 4, (L, n) => { L.core = null; turned(L, [g.sweep * 0.2, 0.42, 0], UP, 0.56, (v) => [0.3 * (1 - v * 0.75), v], n, { C: st.bloom, c0: 0.3, c1: 0.9, a0: 0.6, sides: 5, glow: st.heart ? (v) => st.heart * v * 0.5 : null }); }, { max: 12, pri: 1.5 });
  },
  // ---- poles: closed husks close together, leaning in, a seam of light in some
  huddle(x) {
    const { g, r, st } = x, m = r.int(5, 9), R = lerp(0.42, 0.66, g.wide), fat = lerp(0.15, 0.23, g.swell), sides = r.int(4, 5), tw = r.gauss() * 0.5; x.r0 = 0.3; x.wood = 0.02;
    for (let i = 0; i < m; i++) { const q = Math.sqrt(i / m) * R * 1.5, a = i * GOLD, s = i ? lerp(0.92, 0.42, i / m) * r.range(0.85, 1.1) : 0.985, p = [Math.sin(a) * q, -0.03, Math.cos(a) * q], d = norm([-Math.sin(a) * q * 0.28 + g.sweep * 0.12, 1, -Math.cos(a) * q * 0.28]), lit = i % 3 === 0; x.part(s, 5, (L, n) => { core(L, mad(p, UP, 0.3), 0.15, 0.1); turned(L, p, d, s / d[1], (v) => [fat * (v < 0.4 ? lerp(0.72, 1, v / 0.4) : Math.pow(Math.cos((v - 0.4) / 0.6 * 1.5708), 0.62)), v], n, { C: st.leaf, c0: 0.12, c1: 0.82, a0: 0.6, gloss: 0.3, flex: 0.01, sides, warp: (v, b) => 1 + 0.16 * Math.cos(b * sides / 2 + tw * v), glow: st.heart && lit ? (v, b) => (v > 0.35 && v < 0.95 && Math.abs((b || 0) - 0) < 0.2 ? st.heart * 0.9 : 0) : null, foot: true }); }, { max: 40 }); }
  },
};
