// What grows on the bed of the sea beside the kelp: six ways, two to a world (essence/ecology.js, spec.kin). Scenery, like life/under.js, and drawn like it:
// one unit tall, from the same genes. Everything here stands in water: it is held up by it, so threads rise and large things have thin feet.
import { lerp, clamp, TAU, norm } from '../core/math.js';
import { GOLD, UP, mad, mad2, ray, across, facing, mix3, along, leaf, dish, turned, strip } from './plantkit.js';

const core = (L, c, soft, under = 0.3) => { L.core = c; L.soft = soft; L.under = under; };
export const sea = {
  // branches in one plane, set across the current, that part and part again
  lattice(x) {
    const { g, r, st } = x, k = r.int(1, 3), a0 = r.next() * TAU, open = lerp(0.3, 0.55, g.wide), lit = st.heart || 0; x.r0 = 0.05; x.wood = 0.02; x.bend = 0.3;
    for (let f = 0; f < k; f++) {
      const s = f ? r.range(0.45, 0.8) : 1, a = a0 + f * r.range(0.5, 1.4), o = ray(a, 0), z = across(o), q = f ? r.range(0.12, 0.3) : 0, at = mad2([0, -0.03, 0], z, q, o, q * 0.6), sd = r.next() * 9;
      x.part(s * s, 9, (L, n) => {
        const deep = n >= 90 ? 4 : n >= 42 ? 3 : n >= 20 ? 2 : 1, fat = [1, 3, 2.2, 1.5, 1][deep], rise = [0, 0.56, 0.4, 0.3, 0.25][deep] * s; core(L, mad(at, z, -0.6), 0.3, 0);
        const go = (p, an, l, lv, id) => { const w = Math.sin(id * 5.3 + sd), b = an + 0.14 * w, m = mad2(p, UP, Math.cos(an) * l * 0.5, o, Math.sin(an) * l * 0.5), e = mad2(m, UP, Math.cos(b) * l * 0.55, o, Math.sin(b) * l * 0.55), t = 1 - lv / (deep + 1), w0 = 0.02 * s * fat * (0.35 + 0.65 * (lv + 1) / (deep + 1)), end = !lv; strip(L, [p, m, e], w0, end ? 0 : w0 * 0.7, { leaf: end && lit && id % 2 ? (u) => mix3(st.leaf(u), st.glow, u > 0.9 ? 0.8 : 0) : st.leaf }, lerp(0.1, 0.6, t), lerp(0.25, 0.98, t), end && id % 2 ? lit : 0); if (end) return; for (const j of [-1, 1]) go(e, an + j * open * (0.8 + 0.35 * Math.sin(id * 3.1 + j + sd)) + 0.05 * w, l * (0.86 + 0.1 * w), lv - 1, id * 2 + (j > 0 ? 1 : 0)); };
        go(at, 0.1 * Math.sin(sd), rise * 1.02, deep, 1);
      }, { pri: f ? 0.8 : 3 });
    }
  },
  // long ribbons that climb in slow turns, a light at the end of each
  whips(x) {
    const { g, r, st } = x, m = r.int(5, 9), R = lerp(0.05, 0.13, g.wide), wd = lerp(0.012, 0.032, g.round), lit = st.heart || 0; x.r0 = 0.04; x.wood = 0.02; x.bend = 0.75;
    for (let i = 0; i < m; i++) {
      const s = i ? r.range(0.4, 0.95) : 1, a = i * GOLD, q = i ? 0.12 * Math.sqrt(i) : 0, ph = r.next() * TAU, tw = r.range(1.2, 2.6) * r.sign(), P = (t) => [Math.sin(a) * q * (1 + t) + Math.sin(ph + t * tw * TAU * 0.6) * R * t, -0.03 + s * t, Math.cos(a) * q * (1 + t) + Math.cos(ph + t * tw * TAU * 0.6) * R * t], dc = r.range(-0.1, 0.1);
      x.part(s, 3, (L, n) => { L.core = null; const cap = n >= 11 ? 2 : 0, k = clamp((n - cap + 1) >> 1, 1, 10), Q = []; for (let j = 0; j <= k; j++) Q.push(P(j / k)); strip(L, Q, wd * (n < 8 ? 1.7 : 1) * 1.4, wd * 0.5, st, 0.06 + dc, 0.85 + dc, 0); if (cap) { const e = P(1), w = wd * 1.7; const v = [mad(e, UP, -w), mad(e, ray(ph, 0), w), mad(e, UP, w * 2), mad(e, ray(ph, 0), -w)].map((p) => L.v(p, lit ? st.glow : st.bloom(0.9), 1, 0.05, 0.2, lit)); L.q(v[0], v[1], v[2], v[3]); } }, { max: 22, pri: 1 + s });
    }
  },
  // plates, one over the other on a thin stalk, each turned a little further to the light
  plates(x) {
    const { g, r, st } = x, k = r.int(1, 3), rag = r.chance(0.5) ? r.range(0.25, 0.42) : 0.08, dome = r.range(-0.55, 0.3); x.r0 = 0.05; x.wood = 0.2; x.bend = 0.25;
    for (let i = 0; i < k; i++) {
      const s = i ? r.range(0.4, 0.8) : 1, a = i * GOLD + r.next(), o = ray(a, 0), q = i ? r.range(0.2, 0.42) : 0, P = [mad([0, -0.03, 0], o, q * 0.5), mad([0, s * 0.5, 0], o, q * 0.8), mad([0, s * 0.97, 0], o, q)], m = r.int(3, 6), R = lerp(0.24, 0.42, g.wide) * (0.5 + 0.5 * s), up = r.chance(0.5), ph = r.next() * 6; x.axis(P, [0.026, 0.02, 0.012].map((v) => v * (0.6 + 0.4 * s)), { lvl: 0, w: 0.5, soft: true, tone: 0.3, trunk: i === 0, mid: 2 });
      for (let j = 0; j < m; j++) { const v = j / (m - 1), p = along(P, 1 - v * 0.62), w = R * (up ? lerp(1, 0.45, v) : lerp(0.5, 1, v)), u = norm(mad(UP, ray(ph + j * 1.1, 0), 0.24)); x.part(w * w * 6, 3, (L, n) => { core(L, mad(p, UP, -w), 0.5, 0.15); const c = clamp(n, 4, 14); dish(L, p, u, w, rag > 0.2 && c >= 8 ? c & ~1 : c, st, { rag, lobes: rag > 0.2 && c >= 8, dome, az: ph + j, dc: 0.12 * (0.5 - v), ao: lerp(1, 0.75, v), seed: j + 1.7, glow: st.tipGlow * 0.6 || (st.heart ? 0.35 : 0) }); }, { max: 14, pri: 1.4 - v * 0.5 }); }
    }
  },
  // a bow over the ground, and threads that stand up from it
  comb(x) {
    const { g, r, st } = x, k = r.int(2, 4), a0 = r.next() * TAU, lit = st.heart || st.tipGlow || 0; x.r0 = 0.06; x.wood = 0.2; x.bend = 0.35;
    for (let i = 0; i < k; i++) {
      const s = i ? r.range(0.5, 0.85) : 1, o = ray(a0 + i / k * TAU + r.gauss() * 0.3, 0), sd = across(o), W = s * lerp(0.7, 1.3, g.wide), h = s * r.range(0.34, 0.5), P = []; for (let j = 0; j <= 9; j++) { const t = j / 9; P.push(mad2([0, h * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.02)), 0.7) - (j ? 0 : 0.05), 0], o, W * t, sd, 0.12 * Math.sin(t * 5 + i) * W)); }
      x.axis(P, P.map((_, j) => 0.03 * s * (1 - 0.8 * j / 9)), { lvl: 1, w: 0.8, soft: true, tone: 0.25, pri: 1 }); const N = r.int(8, 13);
      x.part(s, 5, (L, n) => { L.core = null; if (n < 40) { const m = n < 12 ? 2 : 4, Q = []; for (let j = 0; j <= m; j++) Q.push(along(P, j / m)); strip(L, Q, 0.034 * s, 0.012 * s, st, 0.15, 0.35); n -= m * 2 - 1; } const c = clamp((n / (n < 9 ? 1 : 3)) | 0, 2, n < 9 ? 5 : N), f = Math.min(1.5, Math.sqrt(N / c)); for (let j = 0; j < c; j++) { const t = lerp(0.12, 0.96, (j + 0.5) / c), p = along(P, t), l = (s - h) * (0.55 + 0.45 * Math.sin(t * 3.1)) * (0.88 + 0.12 * Math.sin(j * 5.1)), d = norm([0.12 * Math.sin(j * 2.1), 1, 0.12 * Math.cos(j * 1.7)]), on = lit && j % 2 === 0; leaf(L, p, d, sd, l, 0.019 * f, Math.min(4, (n / c) | 0), { ...st, pk: 0.72, w0: 0.45, curl: 0.45, fold: 0, vein: 0, c0: 0.3, tipGlow: on ? lit * 0.9 : 0 }, 0.1 * Math.sin(j * 3), 1); } }, { max: 60, pri: 2 });
    }
  },
  // horns grown together at the foot, each bent out its own way and open at the top, where it is lit
  chimneys(x) {
    const { g, r, st } = x, m = r.int(4, 7), w0 = lerp(0.075, 0.13, g.swell), R = lerp(0.14, 0.26, g.wide), lip = r.range(1.7, 2.6), ribs = r.int(3, 5), lit = st.heart ? 0.8 : 0, out = r.range(0.25, 0.6); x.r0 = 0.25; x.wood = 0.02; x.bend = 0.06;
    for (let i = 0; i < m; i++) {
      const s = i ? r.range(0.3, 0.8) : 0.96, a = i * GOLD, o = ray(a, 0), q = R * Math.sqrt(i / m), w = w0 * r.range(0.8, 1.2) * (0.55 + 0.45 * s), dc = r.range(-0.08, 0.12), ph = r.next() * 6, b = out * s * (i ? r.range(0.6, 1.2) : 0.35), at = (v) => mad2([0, -0.05, 0], o, q + b * v * v * 0.8, UP, (s + 0.05) * v);
      const wide = (v) => w * (v < 0.6 ? lerp(1.5, 0.62, Math.sin(v / 0.6 * 1.57)) : lerp(0.62, lip, ((v - 0.6) / 0.4) ** 2.2));
      x.part(s + 0.3, 6, (L, n) => {
        const S = across(o), cup = n >= 14 ? 5 : 0, sides = n >= 34 ? 6 : n >= 20 ? 5 : n >= 14 ? 4 : 3, k = Math.max(1, ((n - cup) / sides / 2) | 0), few = k < 2; let was = -1; core(L, mad(at(0.4), UP, -s * 0.2), 0.45, 0.25);
        for (let j = 0; j <= k; j++) { const v = few ? j : j / k < 0.5 ? j / k * 1.1 : 1 - (1 - j / k) * 0.9, c = at(v), t = Math.min(1, v), F = norm(mad2([0, 0, 0], o, 1, UP, -1.6 * b / (s + 0.05) * v)), y = few && !j ? w * 0.6 : wide(v), row = L.n; for (let z = 0; z < sides; z++) { const h = z / sides * TAU, e = y * (1 + 0.1 * Math.cos(h * ribs + ph)); L.v(mad2(c, S, Math.cos(h) * e, F, Math.sin(h) * e), v > 0.97 && lit ? mix3(st.leaf(st.c1 + dc), st.glow, 0.5) : st.leaf(lerp(st.c0, st.c1, t) + dc), lerp(0.5, 1, t), 0, 0.15, v > 0.97 ? lit * 0.35 : 0); } if (was >= 0) for (let z = 0; z < sides; z++) L.q(was + z, was + (z + 1) % sides, row + (z + 1) % sides, row + z); was = row; }
        if (cup) { L.core = null; const c = at(0.84), e = L.v(c, lit ? st.glow : st.leaf(0), 0.4, 0, 0, lit), i0 = L.n; for (let z = 0; z < sides; z++) L.v(L.P.slice((was + z) * 3, (was + z) * 3 + 3), lit ? st.glow : st.leaf(0.08), 0.55, 0, 0, lit * 0.5); for (let z = 0; z < sides; z++) L.t(e, i0 + (z + 1) % sides, i0 + z); }
      }, { max: 46, pri: 1 + s });
    }
  },
  // swollen things that want to rise, each held by a thread
  floats(x) {
    const { g, r, st } = x, m = r.int(4, 8), R = lerp(0.12, 0.3, g.wide), B = lerp(0.05, 0.095, g.swell), slim = r.range(0.62, 1), rib = r.int(3, 6), lit = st.heart || 0; x.r0 = 0.04; x.wood = 0.02; x.bend = 0.6;
    for (let i = 0; i < m; i++) {
      const s = i ? r.range(0.35, 0.9) : 1, a = i * GOLD, q = i ? R * Math.sqrt(i / m) : 0, b = B * r.range(0.7, 1.25), e = [Math.sin(a) * q + 0.03 * Math.sin(i * 7), s - b * 2.3, Math.cos(a) * q], ph = r.next() * 6;
      x.part(b * 12, 6, (L, n) => { L.core = null; strip(L, [[e[0] * 0.2, -0.03, e[2] * 0.2], mad([e[0] * 0.75, e[1] * 0.5, e[2] * 0.75], ray(ph, 0), 0.03), mad(e, UP, b * 0.2)], 0.007, 0.004, st, 0.1, 0.5); core(L, mad(e, UP, b), 0.25, 0.25); turned(L, e, UP, b * 2.3, (v) => [0.43 * slim * Math.pow(Math.sin(Math.min(0.98, v * 0.95 + 0.03) * Math.PI), 0.7) * (0.6 + 0.5 * v), v], n - 3, { C: st.leaf, c0: 0.3, c1: 0.95, a0: 0.7, gloss: 0.4, flex: 0.04, warp: (v, c) => 1 + 0.08 * Math.cos(c * rib + ph), col: (v) => (lit && v > 0.3 && v < 0.62 ? mix3(st.leaf(0.7), st.glow, 0.75) : st.leaf(lerp(0.3, 0.98, v))), glow: lit ? (v) => (v > 0.3 && v < 0.62 ? lit * 0.7 : 0) : null }); }, { max: 44, pri: 1 + s });
    }
  },
};
