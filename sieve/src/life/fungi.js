// Fungi that are a world's own: five ways to grow beside the old families in flora.js (caps, shelves, corals ...). essence/ecology.js
// says which (spec.form), by where the sun is, so that neighbours never share one. One unit tall, like everything flora.js grows.
import { lerp, clamp, TAU, norm } from '../core/math.js';
import { GOLD, UP, mad, mad2, ray, across, facing, along, leaf, dish, turned } from './plantkit.js';

const core = (L, c, soft, under = 0.3) => { L.core = c; L.soft = soft; L.under = under; };
export const fungi = {
  // a hollow ball of bands that wind over each other, and something lit inside
  cage(x) {
    const { g, r, st } = x, one = r.int(3, 4), tw = r.range(0.5, 1.1), wd = lerp(0.06, 0.1, g.swell), R = lerp(0.36, 0.5, g.wide), sq = r.range(0.6, 0.9), h = 1 - 0.1, lit = st.heart || 0.5, a0 = r.next() * 6; x.r0 = 0.2; x.wood = 0.02; x.bend = 0.03;
    const at = (a, v) => { const e = Math.pow(Math.sin(lerp(0.12, 0.94, v) * Math.PI), sq) * R; return [Math.sin(a) * e, 0.02 + h * v + 0.08 * Math.sin(v * 3.14), Math.cos(a) * e]; };
    x.part(1, 8, (L, n) => {
      if (n < 22) { core(L, [0, 0.5, 0], 0.7, 0.3); return turned(L, [0, 0, 0], UP, 1, (v) => [R * Math.pow(Math.sin(lerp(0.12, 0.9, v) * 3.14), sq), v], n, { C: st.leaf, c0: st.c0, c1: st.c1, a0: 0.5, foot: true, sides: 4 }); }
      const heart = n >= 60 ? 16 : 6, set = n >= 60 ? one : 2, k = clamp(((n - heart) / (set * 2) / 2) | 0, 2, 9), fat = n >= 60 ? 1 : 1.5;
      for (const s of [-1, 1]) for (let i = 0; i < set; i++) { const a1 = a0 + i / set * TAU; let was = -1; for (let j = 0; j <= k; j++) { const v = j / k, a = a1 + s * tw * (v - 0.5) * Math.PI, p = at(a, v), q = at(a + s * 0.05, v + 0.03), d = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), o = norm([p[0], (p[1] - 0.5) * 0.9, p[2]]), S = norm([o[1] * d[2] - o[2] * d[1], o[2] * d[0] - o[0] * d[2], o[0] * d[1] - o[1] * d[0]]), w = wd * fat * (1.25 - 0.5 * Math.sin(v * 3.14)); core(L, [0, 0.45, 0], 0.5, 0.2); const m = mad(p, o, s * 0.012), c = lerp(st.c0 + 0.1, st.c1, v), i0 = L.v(mad(m, S, -w), st.leaf(c), lerp(0.5, 1, v), 0, st.gloss); L.v(mad(m, S, w), st.leaf(c + 0.12), lerp(0.5, 1, v), 0, st.gloss); if (was >= 0) L.q(was, was + 1, i0 + 1, i0); was = i0; } }
      L.core = null; turned(L, [0, 0.24, 0], UP, 0.4, (v) => [0.42 * Math.sin(Math.min(0.97, v) * 3.14), v], heart, { C: st.bloom, c0: 0.5, c1: 1, a0: 0.8, sides: heart > 6 ? 4 : 3, glow: () => lit * 0.8 });
    });
  },
  // a sheet set on edge that winds round itself, with a pale lip
  folds(x) {
    const { g, r, st } = x, k = r.int(3, 5), deep = r.range(0.3, 0.5), R = lerp(0.42, 0.72, g.wide), a0 = r.next() * 6, flare = r.range(0.12, 0.3), wave = r.range(0.05, 0.14), inner = r.chance(0.7); x.r0 = 0.25; x.wood = 0.02; x.bend = 0.05;
    const ring = (s, tall, turn, w) => x.part(w, 6, (L, n) => {
      const rows = n >= 40 ? 2 : 1, m = clamp((n / rows / 2) | 0, 3, k * 6), P = (i, v) => { const t = i / m * TAU, e = R * s * (1 + deep * Math.cos(t * k + turn)) * (0.62 + v * v * flare * 2), a = t + a0 + 0.22 * Math.sin(t * k + turn) * v; return [Math.sin(a) * e, -0.04 + (tall * (1 - wave * (1 + Math.sin(t * k * 2 + 1 + turn))) + 0.04) * v, Math.cos(a) * e]; };
      core(L, [0, -0.2, 0], 0.25, 0); let was = -1; for (let j = 0; j <= rows; j++) { const v = j / rows, u = rows > 1 && j === 1 ? 0.72 : v, i0 = L.n; for (let i = 0; i < m; i++) { const top = j === rows, f = Math.cos(i / m * TAU * k + turn); L.v(P(i, u), top ? st.leaf(st.c1 + 0.2 + st.rim) : st.leaf(lerp(st.c0, st.c1, u) + 0.1 * f), top ? 1 : lerp(0.42, 0.85, u) * (0.85 + 0.15 * f), top ? 0.03 : 0, st.gloss, top ? (st.tipGlow || 0) * 0.5 : 0); } if (was >= 0) for (let i = 0; i < m; i++) L.q(was + i, was + (i + 1) % m, i0 + (i + 1) % m, i0 + i); was = i0; }
    }, { pri: s });
    ring(1, r.range(0.6, 0.78), 0, 1.2); if (inner) ring(0.52, 1, 2, 0.9); else x.part(0.7, 6, (L, n) => { core(L, [0, 0.3, 0], 0.4, 0.3); turned(L, [0, -0.04, 0], UP, 1.04, (v) => [R * 0.4 * Math.pow(Math.max(0, 1 - v), 0.6) + 0.03, v], n, { C: st.leaf, c0: st.c0, c1: st.c1 + 0.1, a0: 0.4, foot: true, sides: n > 24 ? 6 : 4 }); });
  },
  // a ball lifted off the ground on rays that have bent back under it
  star(x) {
    const { g, r, st } = x, m = r.int(5, 8), hc = r.range(0.3, 0.42), R = lerp(0.62, 0.95, g.wide), b = r.range(0.24, 0.31), a0 = r.next() * 6, wid = R * lerp(2.6, 3.6, g.round) / m, neck = r.chance(0.5); x.r0 = 0.2; x.wood = 0.02; x.bend = 0.03;
    x.part(1.3, 3, (L, n) => { const c = n < m * 2 ? Math.max(3, (n / 2) | 0) : m, per = clamp((n / c) | 0, 1, 12), f = m / c; for (let i = 0; i < c; i++) { const a = a0 + i / c * TAU, o = ray(a, 0), e = 0.62, d = norm(mad(o, UP, e)), len = R * (1 + 0.12 * Math.sin(i * 5.3)) * 1.35; core(L, [0, -0.3, 0], 0.4, 0); leaf(L, mad([0, hc * 0.72, 0], o, 0.03), d, norm(mad(UP, o, -e)), len, wid * 0.5 * Math.min(1.6, f), per, { ...st, curl: -2.1, pk: 0.36, w0: 0.6, sharp: 0.9, fold: 0.18, flex: 0, vein: 0, tipGlow: 0, a0: 0.75 }, 0.1 * (i & 1), 1); } });
    x.part(1, 6, (L, n) => { core(L, [0, hc + b, 0], 0.4, 0.4); const s = 1 - hc; turned(L, [0, hc, 0], UP, s, (v) => [b / s * (v > 0.8 ? lerp(0.62, 0.16, (v - 0.8) / 0.2) : Math.pow(Math.sin(lerp(neck ? 0.1 : 0.25, 0.8, v / 0.8) * 3.14), 0.7)), v], n, { C: st.bloom, c0: 0.1, c1: 0.85, a0: 0.6, gloss: Math.max(0.15, st.gloss), foot: true, sides: n >= 60 ? 8 : n >= 24 ? 6 : 4, glow: (v) => (v > 0.96 ? (st.heart || 0.35) : 0) }); });
  },
  // plates threaded on one leaning stem, no two the same width, each with a dark hollow under it
  steps(x) {
    const { g, r, st } = x, m = r.int(4, 6), lean = r.gauss() * 0.12 + g.sweep * 0.2, a0 = r.next() * 6, o = ray(a0, 0), R = lerp(0.24, 0.42, g.wide), form = r.int(0, 2), side = r.range(0.2, 0.75), cup = r.range(-0.35, 0.3); x.r0 = 0.08;
    const T = x.axis([[0, -0.04, 0], mad2([0, 0, 0], o, lean * 0.3 + 0.04, UP, 0.35), mad2([0, 0, 0], o, lean * 0.7 - 0.04, UP, 0.7), mad([0, 0.985, 0], o, lean)], [0.06, 0.045, 0.038, 0.02], { lvl: 0, w: 0.7, tone: 0.6, trunk: true, far: 2 });
    for (let i = 0; i < m; i++) { const v = (i + 0.6) / (m - 0.4), e = [1 - 0.65 * v, 0.55 + 0.45 * Math.sin(v * 3.1), 0.45 + 0.5 * v][form] * r.range(0.85, 1.12), w = R * e, p = along(T.p, lerp(0.22, 1, v)), a = a0 + i * Math.PI + r.gauss() * 0.4, c = mad(p, ray(a, 0), w * side), u = norm(mad(UP, ray(a, 0), 0.18)), dc = r.range(-0.08, 0.08), ph = r.next() * 5;
      x.part(w * w * 4 + 0.05, 3, (L, n) => { core(L, mad(c, UP, -w), 0.6, 0.1); const k = n >= 20 ? 11 : n >= 12 ? 8 : clamp(n, 3, 6), thick = n >= k * 2; dish(L, c, u, w, k, st, { rag: 0.14, dome: cup, az: ph, dc: dc + 0.08, ao: 1, seed: i + 2 }); if (thick) { core(L, mad(c, UP, w), 0.4, 0); const e = L.v(mad(c, UP, -w * 0.42), st.leaf(0), 0.35, 0, 0, (st.k !== undefined ? 0.5 : 0) * (st.heart || 0)), rim = L.n - 1 - k; for (let z = 0; z < k; z++) L.v(L.P.slice((rim + z) * 3, (rim + z) * 3 + 3), st.leaf(0.2), 0.6); for (let z = 0; z < k; z++) L.t(e, e + 1 + (z + 1) % k, e + 1 + z); } }, { max: 24, pri: 1 + w }); }
  },
  // clubs that bend away from each other, thin at the foot, swollen and blunt at the end
  fingers(x) {
    const { g, r, st } = x, m = r.int(5, 9), R = lerp(0.1, 0.22, g.wide), w0 = lerp(0.045, 0.07, g.swell), out = r.range(0.5, 1.1), head = r.range(1.9, 3); x.r0 = 0.15; x.wood = 0.02; x.bend = 0.12;
    for (let i = 0; i < m; i++) { const s = i ? r.range(0.3, 0.88) : 0.97, a = i * GOLD, o = ray(a, 0), q = R * Math.sqrt(i / m), b = out * s * (i ? 0.35 + 0.65 * q / R : 0.2), dc = r.range(-0.08, 0.1), w = w0 * r.range(0.8, 1.2), tw = r.range(-0.15, 0.15), at = (v) => mad2([-0.02 * tw, -0.04, 0], o, q + b * (v * v * v * 0.7 + tw * Math.sin(v * 3)), UP, (s + 0.04) * v);
      x.part(s * w * 12, 2, (L, n) => { if (n < 9) { const c = at(0.5), t = at(1), d = norm([t[0] - c[0], t[1] - c[1], t[2] - c[2]]); core(L, mad(c, UP, -0.1), 0.35, 0.2); return leaf(L, at(0), d, facing(d), s * 1.04, w * head * 1.2, Math.min(n, 4), { ...st, curl: 0, pk: 0.86, w0: 0.4, sharp: 0.5, fold: 0, flex: 0, vein: 0, tipGlow: 0 }, dc, 1); }
        const N = n < 15 ? 1 : n < 28 ? 3 : 4, sides = n < 20 ? 3 : n < 35 ? 4 : 5, S = across(o), V = N === 1 ? [0, 0.86] : N === 3 ? [0, 0.68, 0.9] : [0, 0.5, 0.8, 0.95]; core(L, mad(at(0.5), UP, -0.1), 0.35, 0.2); let was = -1;
        for (const v of V) { const c = at(v), e = w * lerp(0.7, head, v ** 4) * (v > 0.93 ? 0.62 : 1), i0 = L.n; for (let z = 0; z < sides; z++) { const h = z / sides * TAU; L.v(mad2(c, S, Math.cos(h) * e, o, Math.sin(h) * e), st.leaf(lerp(st.c0, st.c1, v) + dc), lerp(0.45, 1, v), 0.02 * v, 0.15); } if (was >= 0) for (let z = 0; z < sides; z++) L.q(was + z, was + (z + 1) % sides, i0 + (z + 1) % sides, i0 + z); was = i0; }
        const t = L.v(at(1), st.heart ? st.glow : st.leaf(st.c1 + 0.1), 1, 0.02, 0.2, (st.heart || 0) * 0.7); for (let z = 0; z < sides; z++) L.t(was + z, was + (z + 1) % sides, t); }, { max: 40, pri: s }); }
  },
};
