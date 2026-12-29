// Thirteen more ways for wood to stand. Each world has a tree (sometimes a giant) of one of them that is its own, and no two suns
// near each other share one: essence/ecology.js chooses (spec.kin), flora.js grows it. Drawn like the stances there: one unit tall,
// from the same genes, the same organs. What reaches far to the side sinks its other feet (x.sink), for it may stand on a slope.
import { lerp, clamp, TAU, norm, cross } from '../core/math.js';
import { GOLD, UP, mad, mad2, ray, across, facing, mix3, curve, along, heading, leaf, turned } from './plantkit.js';

export const KIN_WEARS = {
  arch: 'pad puff plume star bells', globe: 'burst', bottle: 'puff star chalice pad plume spikes', stilts: 'plume star puff pad streamer', clouds: 'pad puff', mobile: 'star plume puff', pipes: 'star spikes burst', anemone: 'star chalice burst',
};
const thick = (x) => lerp(0.043, 0.016, x.g.slim) * (x.big ? 0.95 : 1) * x.r.range(0.9, 1.2), core = (L, c, soft, under = 0.3) => { L.core = c; L.soft = soft; L.under = under; };

export const kin = {
  // a bow that comes down to the ground again, or several that leap from one foot
  arch(x) {
    const { g, r, big } = x, k = big ? r.int(2, 4) : r.int(1, 3), a0 = r.next() * TAU, r0 = thick(x) * 1.15, n = big ? 20 : 14; x.r0 = r0 * 1.3; x.sink = 0.17; x.wood = 0.42;
    for (let i = 0; i < k; i++) {
      const s = i ? r.range(0.5, 0.85) : 1, o = ray(a0 + i / k * TAU + (i ? r.gauss() * 0.3 : 0), 0), sd = across(o), W = s * lerp(0.46, 0.8, g.wide), wob = (0.05 * g.coil + 0.04 * g.gnarl) * s, P = [];
      for (let j = 0; j <= n; j++) { const t = j / n, an = Math.PI * t; P.push(mad2([0, s * 0.93 * Math.pow(Math.sin(an), 0.72) - (j ? 0 : 0.03) - 0.17 * Math.pow(t, 9), 0], o, W * (1 - Math.cos(an)) / 2, sd, wob * Math.sin(t * TAU + i))); }
      const ax = x.axis(P, P.map((_, j) => r0 * s * lerp(1, 0.52, Math.sin(j / n * Math.PI))), { lvl: 0, w: 1.3, trunk: i === 0, main: true, far: i ? 5 : 8, ribbon: 36, pri: i ? 2 : 9, flare: 0.9, flareH: 0.07, toes: 4, tone: 0.42 });
      for (let j = 0, m = big ? 8 : 5; j < m; j++) { const v = (j + 0.5) / m, t = lerp(0.2, 0.8, v), p = along(P, t); x.seat(mad(p, UP, r0 * 0.5), mad(UP, o, (t - 0.5) * 1.4), s * lerp(0.11, 0.18, g.swell) * (1 - 0.5 * Math.abs(v - 0.5)), { ao: 1 }); }
      for (let j = 0, m = big ? 7 : 4; j < m; j++) { const p = along(P, lerp(0.26, 0.76, (j + r.next()) / m)); x.seat(p, UP, 0.035 * s, { organ: 'curtain', hang: p[1] * r.range(0.2, 0.62), pri: 0.7 }); }
      x.leaves(ax, { t0: 0.1, t1: 0.9, size: 0.06, n: big ? 24 : 12, both: true, w: 0.25 * s, pri: 0.6 });
    }
  },
  // one sheet that winds up a mast without an end
  ramp(x) {
    const { g, r, big } = x, st = x.st, T = x.trunk(0.97, thick(x), thick(x) * 0.3, { taper: 1 }), turns = r.range(2.2, big ? 5 : 3.8) * r.sign(), R = lerp(0.17, 0.36, g.wide), t0 = r.range(0.14, 0.34), env = r.int(0, 2), tilt = lerp(0.3, -0.42, g.droop), a0 = r.next() * TAU, sc = r.chance(0.6) ? r.int(3, 7) : 0, cup = r.range(-0.1, 0.25); x.wood = 0.24;
    const E = (v) => [1 - 0.78 * v, 0.3 + 0.7 * Math.sin(v * 3), 0.42 + 0.58 * Math.sqrt(v)][env];
    x.part(3, 10, (L, n) => {
      const cols = n > 200 ? 3 : n > 100 ? 2 : 1, rows = Math.max(5, (n / cols / 2) | 0); let prev = -1;
      for (let j = 0; j <= rows; j++) {
        const v = j / rows, c = along(T.p, lerp(t0, 0.985, v)), a = a0 + v * turns * TAU, d = ray(a, 0), w = R * E(v) * Math.min(1, 0.12 + v * 7) * (sc ? 1 + (0.07 + 0.16 * g.cut) * Math.cos(a * sc) : 1), row = L.n; core(L, mad(c, UP, -w), 0.7, 0.35);
        for (let i = 0; i <= cols; i++) { const u = i / cols; L.v([c[0] + d[0] * lerp(0.004, w, u) + g.sweep * w * 0.3 * u, c[1] + w * (tilt * u - cup * 4 * u * (1 - u)), c[2] + d[2] * lerp(0.004, w, u)], u === 1 && st.tipGlow ? mix3(st.leaf(st.c1), st.glow, 0.6) : st.leaf(lerp(st.c0, st.c1 + st.rim, u) + (j & 1 ? 0.05 : -0.02)), lerp(st.a0, 1, u), st.flex * u * 0.7, st.gloss, u === 1 ? st.tipGlow * 0.7 : 0); }
        if (prev >= 0) for (let i = 0; i < cols; i++) L.q(prev + i, prev + i + 1, row + i + 1, row + i); prev = row;
      }
    });
    x.seat(along(T.p, 1), UP, 0.06, { pri: 0.8 });
  },
  // hollow pipes, close together, each as high as it likes, their mouths open to the sky
  pipes(x) {
    const { g, r, big } = x, st = x.st, k = big ? r.int(7, 12) : r.int(5, 9), R = lerp(0.12, 0.22, g.wide), w0 = lerp(0.026, 0.05, g.swell) * (big ? 0.9 : 1.1), rib = r.int(4, 6), amp = r.range(0.05, 0.16), soft = r.chance(0.6), lip = r.range(1.15, 1.9), H = [0, 0.2, 0.45, 0.7, 0.86, 0.95, 1], F = [1.05, 0.8, 0.74, 0.8, 0.92, lerp(1, lip, 0.4), lip], out = r.range(0.2, 0.9); x.r0 = R * 0.75; x.wood = 0.78;
    for (let i = 0; i < k; i++) {
      const a = i * GOLD, q = i ? R * Math.sqrt(i / k) : 0, o = ray(a, 0), h = i ? r.range(0.32, 0.93) : 1, w = w0 * (i ? r.range(0.65, 1.2) : 1), P = H.map((t) => { const e = q * (1 + out * t * t) + (i ? 0.05 * out * Math.pow(t, 5) : 0); return [o[0] * e + g.sweep * 0.14 * t * t * h + Math.sin(t * 5 + i) * g.gnarl * 0.02, h * t - (t ? 0 : 0.03), o[2] * e + Math.cos(t * 4 + i * 2) * g.gnarl * 0.02]; }), d = heading(P, 1);
      x.axis(P, F.map((f) => f * w), { lvl: 0, w: 1, trunk: i === 0, main: true, far: i ? 4 : 8, ribbon: 6, pri: i ? 3 - i * 0.1 : 9, ridge: { k: rib, amp, turn: g.coil * 0.6 }, tone: 0.36, soft });
      x.part(w * 2, 4, (L, n) => { L.core = null; const m = n > 9 ? 8 : Math.max(4, Math.min(6, n)), lit = st.heart || 0, S = across(d), Q = cross(d, S), c = mad(P[6], d, -w * 1.5), col = lit ? st.glow : st.leaf(0), e = L.v(c, col, 0.35, 0, 0, lit), i0 = L.n; for (let z = 0; z < m; z++) { const an = z / m * TAU; L.v(mad2(mad(P[6], d, -w * 0.1), S, Math.cos(an) * w * lip * 0.9, Q, Math.sin(an) * w * lip * 0.9), st.leaf(0.12), 0.5, 0, 0, lit * 0.15); } for (let z = 0; z < m; z++) L.t(e, i0 + z, i0 + (z + 1) % m); }, { max: 10, pri: 1.6 });
      if (i % 3 === 1) x.seat(mad(P[2], o, w * 0.8), mad(o, UP, 0.5), w * r.range(1.6, 2.6), { pri: 0.8 });
    }
  },
  // a sphere of threads with something at the end of each
  globe(x) {
    const { g, r, big } = x, k = g.many > 0.52 || big ? r.int(2, 4) : 1, R0 = lerp(0.17, 0.27, g.wide) * (k > 1 ? 0.8 : 1), T = x.trunk(1 - R0 * 2.1, thick(x) * 0.95, thick(x) * 0.5, { taper: 1 }), top = along(T.p, 1); x.wood = 0.26;
    for (let i = 0; i < k; i++) {
      const R = R0 * (i ? r.range(0.5, 0.85) : 1); let c = mad(top, UP, R * 0.98);
      if (i) { const t = r.range(0.45, 0.85), p = along(T.p, t), o = ray(i * GOLD + 1, 0); c = mad2(p, o, R0 * r.range(1.1, 1.6), UP, R0 * r.range(0.4, 1)); x.bough(T, t, mad(c, UP, -R * 0.25), { end: 0.5, thin: 0.6 }); }
      x.seat(c, UP, R, { organ: 'burst', plenty: i === 0, full: true }); if (x.st.heart) x.lamp(c, R * 0.24); else x.seat(c, UP, R * 0.34, { organ: 'puff', pri: 0.7 });
    }
  },
  // a mast with yards, and from the yards things hang on threads and turn
  mobile(x) {
    const { g, r, big } = x, st = x.st, T = x.trunk(0.97, thick(x), thick(x) * 0.35, { taper: 1 }), k = big ? r.int(4, 6) : r.int(3, 4), R = lerp(0.24, 0.42, g.wide), pod = lerp(0.026, 0.05, g.swell), slim = lerp(0.3, 0.62, g.round), t1 = r.range(0.48, 0.66), glow = st.heart || st.tipGlow || 0; x.wood = 0.36; x.r0 *= 1;
    for (let i = 0; i < k; i++) {
      const v = i / Math.max(1, k - 1), p = along(T.p, lerp(0.95, t1, v)), o = ray(i * GOLD + 0.6 + g.sweep, 0), l = R * lerp(0.6, 1.1, v) * r.range(0.85, 1.1), sh = r.range(0.3, 0.75), P = [mad2(p, o, -l * sh, UP, -0.02), mad2(p, o, -l * sh * 0.4, UP, 0.012), mad(p, UP, 0.018), mad2(p, o, l * 0.5, UP, 0.004), mad2(p, o, l, UP, -0.05 * (0.5 + g.droop))], w = T.r[0] * 0.3;
      const ax = x.axis(P, [w * 0.3, w * 0.7, w, w * 0.7, w * 0.25], { lvl: 1, w: 0.45, far: 2, pri: 2, tone: 0.45 }); x.leaves(ax, { t0: 0.05, t1: 0.95, size: 0.045, n: 10, both: true, w: 0.15, pri: 0.5 });
      for (const t of [0.02, 0.2, 0.74, 0.98].slice(0, big ? 4 : r.int(2, 4))) {
        const a = along(P, t), h = Math.min(a[1] * 0.75, r.range(0.1, 0.4)), s = pod * r.range(0.7, 1.25), sd = r.next() * 6;
        x.part(s * 12, 5, (L, n) => { L.core = null; const e = mad(a, UP, -h), S = ray(sd, 0), q = 0.0022; L.t(L.v(mad(a, S, -q), st.bark(0.6), 0.8), L.v(mad(a, S, q), st.bark(0.6), 0.8), L.v(e, st.bark(0.7), 0.9, 0.05)); core(L, mad(e, UP, -s), 0.3, 0.2);
          turned(L, e, [0, -1, 0], s * 2.6, (u) => [slim * 0.62 * Math.pow(Math.sin(Math.min(0.985, u * 0.97 + 0.015) * Math.PI), 0.75) * (0.55 + 0.6 * u), u], n - 1, { C: st.leaf, c0: 0.25, c1: 0.9, a0: 0.75, gloss: Math.max(0.25, st.gloss), flex: 0.06, col: (u) => (glow && u > 0.55 ? mix3(st.leaf(0.9), st.glow, 0.7) : st.leaf(lerp(0.25, 0.9, u))), glow: glow ? (u) => (u > 0.55 ? glow * 0.8 : 0) : null }); }, { max: big ? 70 : 40, pri: 1 });
      }
    }
    x.seat(along(T.p, 1), UP, 0.08, {});
  },
  // a great belly of wood, and on it hardly anything
  bottle(x) {
    const { g, r, big } = x, h = r.range(0.5, 0.74), w = lerp(0.1, 0.17, g.swell) * (big ? 0.85 : 1), T = x.trunk(h, w * 0.66, w * 0.24, { plain: true, swell: r.range(0.6, 1), at: r.range(0.22, 0.5), flare: 0.3, taper: 1.5, k: 0.4, ridge: r.chance(0.5) ? { k: r.int(4, 7), amp: r.range(0.05, 0.13), turn: r.gauss() * 0.5 } : null, band: r.chance(0.4) }), top = along(T.p, 1), k = big ? r.int(8, 13) : r.int(5, 9), R = lerp(0.18, 0.36, g.wide), s = lerp(0.07, 0.13, g.swell); x.r0 = w * 1.05; x.wood = 0.42;
    for (let i = 0; i < k; i++) { const v = (i + 0.5) / k, a = i * GOLD, l = R * lerp(0.35, 1, Math.sqrt(v)), e = [top[0] + Math.sin(a) * l + g.sweep * l * 0.5, lerp(0.95, h + 0.08, v * v) , top[2] + Math.cos(a) * l]; x.bough(T, r.range(0.93, 1), e, { rise: 0.7, sag: -0.1, thin: 0.55, end: 0.35, lvl: 1, w: 0.35 }); x.seat(e, [Math.sin(a) * v, 1, Math.cos(a) * v], s * r.range(0.8, 1.2), { ao: lerp(1, 0.85, v) }); }
  },
  // ribs spread in one plane, like a hand held up
  fan(x) {
    const { g, r, big } = x, st = x.st, k = big ? r.int(2, 4) : r.int(1, 3), R0 = lerp(0.42, 0.6, g.wide), T = x.trunk(1 - R0 * 0.94, thick(x) * 1.1, thick(x) * 0.6, { taper: 1 }), a0 = r.next() * TAU, span = r.range(1.1, 1.75), m = r.int(3, 5) * 2 + 1, slit = lerp(1.06, 0.6, g.cut), cup = r.range(0.05, 0.3), sty = { ...st, pk: 0.84, w0: 0.04, sharp: lerp(0.9, 0.32, g.round), curl: lerp(0.25, -0.55, g.droop), fold: 0.16, rib: 0.18 }, whole = slit > 0.76; x.wood = 0.26;
    // the ribs grown together into one pleated sheet. Its folds run along the same lines at every level, so that nothing gapes while near turns into far
    const sheet = (L, n, dirAt, c, R, sd) => {
      const sub = n >= m * 27 ? 4 : n >= m * 5 ? 2 : 1, K = sub > 1 ? m * sub : clamp(n, 4, m), rows = sub, M = K / sub, kv = sty.curl || 1e-3, deep = lerp(0.1, 0.24, g.cut) + (1.06 - slit) * 0.4;      // each level has every second line of the one before
      const at = (j, i) => { const u = j / sub, b = Math.min(M - 1, Math.floor(u)), p = sub > 1 ? Math.min(1, Math.abs(u - b - 0.5) * 2) : 0.8, q = (u - M / 2) / (M / 2) * (m / (m - 1)), [d, W, l0] = dirAt(q), v = Math.pow(i / rows, 0.85), l = l0 * (1 + 0.05 * Math.sin(b * 5 + sd)) * (1 - deep * Math.pow(p, 2.4)), w = l * v * Math.sin(span / (m - 1)) * 0.5;
        return L.v(mad2(c, d, l * Math.sin(kv * v) / kv, W, l * (1 - Math.cos(kv * v)) / kv + w * v * 0.5 * (0.5 - p)), i === rows && st.tipGlow ? mix3(st.leaf(st.c1), st.glow, Math.min(1, st.tipGlow)) : st.leaf(lerp(st.c0, st.c1 + (st.rim || 0) * v, v) + (b & 1 ? 0.07 : -0.04) - 0.16 * (1 - p) * (1 - v * 0.6)), lerp(st.a0, 1, Math.sqrt(v)) * (1 - 0.12 * p), st.flex * v, st.gloss, i === rows ? st.tipGlow : p < 0.1 ? st.vein * (1 - v * 0.5) : 0); };
      for (let j = 0; j < K; j++) { let a = at(j, 0), b = at(j + 1, 0); for (let i = 1; i <= rows; i++) { const e = at(j, i), h = at(j + 1, i); i === 1 ? L.t(a, e, h) : L.q(a, e, h, b); a = e; b = h; } }
    };
    for (let f = 0; f < k; f++) {
      const R = R0 * (f ? r.range(0.5, 0.75) : 1), t = f ? lerp(0.92, 0.5, f / k) : 1, a = a0 + f * r.range(0.7, 1.6), o = ray(a, 0), F = across(o), tilt = f ? r.range(0.3, 0.7) * (f & 1 ? 1 : -1) : 0, c = along(T.p, t), U = norm(mad(UP, F, tilt)), sd = r.next() * 9;
      const dirAt = (q) => { const an = q * span, d = norm(mad(mad2([0, 0, 0], U, Math.cos(an), o, Math.sin(an)), F, cup * (1 - Math.min(1, Math.abs(q))))); return [d, norm(mad(F, d, -(F[0] * d[0] + F[1] * d[1] + F[2] * d[2]))), R * (1 - 0.16 * q * q)]; };
      x.part(R * R * 5, 6, (L, n) => {
        core(L, mad(c, F, -R), 0.3, 0); if (whole) return sheet(L, n, dirAt, c, R, sd);
        const c1 = n < m * 2 ? Math.max(3, n >> 1) : m, per = (n / c1) | 0; for (let i = 0; i < c1; i++) { const q = (i / (c1 - 1) * 2 - 1), [d, W, l0] = dirAt(q), l = l0 * (1 + 0.05 * Math.sin(i * 5 + sd)); leaf(L, mad(c, d, R * 0.02), d, W, l, l * Math.sin(span / (c1 - 1)) * 1.02 * slit, per, sty, i & 1 ? 0.07 : -0.03, 1); }
      }, { pri: f ? 1 : 3 });
    }
    if (big) for (let i = 0; i < 4; i++) x.seat(along(T.p, r.range(0.5, 0.95)), UP, 0.03, { organ: 'curtain', hang: r.range(0.1, 0.3), pri: 0.6 });
  },
  // hoops about a mast, each with its fringe
  hoops(x) {
    const { g, r, big } = x, st = x.st, T = x.trunk(0.97, thick(x), thick(x) * 0.35, { taper: 1 }), k = big ? r.int(4, 7) : r.int(3, 5), R = lerp(0.17, 0.32, g.wide), env = r.int(0, 2), t0 = r.range(0.36, 0.56), n = big ? 16 : 12, long = lerp(0.3, 0.95, g.long); x.wood = 0.44;
    for (let i = 0; i < k; i++) {
      const v = i / (k - 1), t = lerp(t0, 0.97, v), c = along(T.p, t), q = R * [1 - 0.72 * v, 0.4 + 0.6 * Math.sin(v * 3), 0.4 + 0.6 * v][env], N = norm([r.gauss() * 0.13 + g.sweep * 0.3, 1, r.gauss() * 0.13]), S = across(ray(1, 0), N), F = cross(N, S), at = (a) => mad2(c, S, Math.cos(a) * q, F, Math.sin(a) * q), P = [], w = T.r[0] * lerp(0.42, 0.2, v), a0 = r.next() * 6; for (let j = 0; j <= n; j++) P.push(at(j / n * TAU));
      x.axis(P, P.map(() => w), { lvl: 1, w: 0.8, far: 5, pri: 3 - v, tone: 0.45 }); for (let j = 0; j < 3; j++) x.axis([mad(c, UP, q * 0.12), at(a0 + j / 3 * TAU)], [w * 0.6, w * 0.4], { lvl: 2, w: 0.15, pri: 0.7, tone: 0.45 });
      const hang = q * long * r.range(0.8, 1.2), m0 = big ? 26 : 15; x.part(q * (0.5 + hang), 6, (L, nn) => { core(L, c, 0.55, 0.1); if (nn < 18) return turned(L, c, mad([0, 0, 0], N, -1), 1, (u) => [q * (1 + 0.22 * u), hang * 0.9 * u], nn, { C: st.leaf, c0: st.c0 + 0.1, c1: st.c1, a0: 0.7, gloss: st.gloss, flex: st.flex, mouth: true, foot: true, sides: clamp(nn >> 1, 3, 8) }); const m = clamp(nn >> 1, 2, m0), per = (nn / m) | 0; for (let j = 0; j < m; j++) { const a = j / m * TAU + i, p = at(a), o = norm([p[0] - c[0], 0, p[2] - c[2]]); leaf(L, p, norm([o[0] * 0.3 + g.sweep * 0.5, -1, o[2] * 0.3]), o, hang * (0.8 + 0.3 * Math.sin(j * 4.7)), q * TAU / m * lerp(0.75, 0.42, g.cut), per, { ...st, w0: 0.5, pk: 0.4, sharp: 0.6, curl: 0.35, fold: 0, vein: 0, flex: st.flex * 1.4 }, 0.08 * Math.sin(j * 3), 0.95); } }, { pri: 6 - i });
    }
    x.seat(along(T.p, 1), UP, 0.05, { pri: 0.8 });
  },
  // thin legs, a body high up on them, and a crown on the body
  stilts(x) {
    const { g, r, big } = x, m = big ? r.int(5, 7) : r.int(3, 5), G0 = lerp(0.11, 0.24, g.wide), hj = r.range(0.32, 0.54), hb = r.range(0.16, 0.3), wb = lerp(0.06, 0.12, g.swell), r0 = thick(x) * (big ? 0.8 : 0.72), a0 = r.next() * 6, knee = r.range(-0.2, 0.9); x.r0 = G0 * 0.7; x.sink = 0.12; x.wood = 0.52;
    for (let i = 0; i < m; i++) { const o = ray(a0 + (i + r.range(-0.15, 0.15)) / m * TAU, 0), f = mad(mad([0, -0.1, 0], o, G0 * r.range(0.85, 1.15)), UP, 0), P = curve(f, mad2(f, UP, hj * 0.5, o, G0 * knee * 0.4), mad2([0, 0, 0], o, G0 * knee * 0.8, UP, hj * 0.8), mad2([0, 0, 0], o, wb * 0.35, UP, hj + hb * 0.25), big ? 9 : 7); x.axis(P, P.map((_, j) => r0 * lerp(0.75, 1, j / (P.length - 1))), { lvl: 0, w: 0.7, far: 2, ribbon: 6, pri: 4, tone: 0.35, trunk: i === 0 }); }
    const B = [0, 0.12, 0.32, 0.55, 0.76, 0.92, 1], lean = g.sweep * 0.1, P = B.map((t) => [lean * t * t, hj + hb * t, 0]); const body = x.axis(P, [0.2, 0.72, 1, 0.96, 0.7, 0.42, 0.3].map((v) => v * wb), { lvl: 0, w: 1.1, far: 6, pri: 8, tone: 0.5, main: true, ridge: { k: r.int(4, 7), amp: r.range(0.04, 0.14), turn: r.gauss() }, soft: r.chance(0.3) });
    const top = P[6], h2 = 1 - hj - hb, k = big ? r.int(6, 10) : r.int(3, 6), Rc = lerp(0.14, 0.3, g.wide); x.seat([top[0], Math.min(0.96, top[1] + h2 * 0.5), 0], UP, Math.min(0.24, Math.max(0.11, h2 * 0.62)), { plenty: 1 });
    for (let i = 0; i < k; i++) { const a = i * GOLD, o = ray(a, 0), e = mad2(top, o, Rc * r.range(0.6, 1), UP, h2 * r.range(0.15, 0.75)); x.bough(body, r.range(0.86, 1), e, { rise: 0.6, thin: 0.5, end: 0.4 }); x.seat(e, mad(UP, o, 0.4), Rc * 0.42, { ao: 0.9 }); }
  },
  // a stem that sways to and fro, and at every bend a thick cloud of leaves
  clouds(x) {
    const { g, r, big } = x, amp = lerp(0.05, 0.14, r.next()), wv = r.range(1.2, 2.3), a0 = r.next() * TAU, o0 = ray(a0, 0), n = big ? 18 : 12, r0 = thick(x) * 1.15, H = 0.86, P = [], k = big ? r.int(5, 8) : r.int(3, 5), R = lerp(0.14, 0.22, g.wide) * (big ? 0.85 : 1); x.r0 = r0; x.wood = 0.26;
    for (let j = 0; j <= n; j++) { const t = j / n; P.push(mad([Math.sin(t * 5 + a0) * amp * 0.35 * t + g.sweep * 0.2 * t * t, H * t - (j ? 0 : 0.03), Math.cos(t * 4) * amp * 0.3 * t], o0, amp * Math.sin(t * wv * TAU) * Math.min(1, t * 2.4))); }
    const ax = x.axis(P, P.map((_, j) => r0 * lerp(1, 0.35, Math.pow(j / n, 0.9))), { lvl: 0, w: 1, trunk: true, flare: lerp(0.5, 1.5, g.root), flareH: 0.1, toes: 5, tone: 0.4, moss: r.chance(0.5) ? 0.35 : 0, ridge: r.chance(0.5) ? { k: 4, amp: 0.13, turn: 1 } : null }); if (big || g.root > 0.5) x.roots([0, 0, 0], r0, g.root);
    x.seat(mad(P[n], UP, 0.02), UP, R * 1.1, {}); for (let i = 1; i < k; i++) { const v = i / k, t = lerp(0.95, 0.4, v), p = along(P, t), side = Math.sin(t * wv * TAU) >= 0 ? 1 : -1, o = norm(mad(ray(a0 + (side > 0 ? 0 : Math.PI) + r.gauss() * 0.6, 0), [0, 0, 0], 0)), l = R * r.range(1, 1.6), e = mad2(p, o, l, UP, 0.03); x.bough(ax, Math.max(0, t - 0.06), mad(e, UP, -R * 0.2), { rise: 0.35, sag: 0.05, thin: 0.6 }); x.seat(e, mad(UP, o, 0.15), R * lerp(0.85, 1.2, v) * r.range(0.85, 1.1), { ao: lerp(0.95, 0.78, v) }); }
  },
  // it climbs in circles round nothing
  helix(x) {
    const { g, r, big } = x, st = x.st, k = big || r.chance(0.45) ? 2 : 1, turns = r.range(1.8, big ? 4 : 3.2) * r.sign(), R = lerp(0.09, 0.19, g.wide), a0 = r.next() * TAU, n = big ? 40 : 26, r0 = thick(x) * (k > 1 ? 0.8 : 1), tip = r.range(0.15, 0.6), size = lerp(0.1, 0.17, g.long); x.r0 = R * 0.7; x.wood = 0.5;
    for (let i = 0; i < k; i++) {
      const s = i ? r.range(0.78, 0.95) : 1, P = [], an = (t) => a0 + i * Math.PI + t * turns * TAU; for (let j = 0; j <= n; j++) { const t = j / n, q = R * Math.min(1, 0.25 + t * 4) * lerp(1, tip, t); P.push([Math.sin(an(t)) * q + g.sweep * 0.25 * t * t, s * t - (j ? 0 : 0.03), Math.cos(an(t)) * q]); }
      x.axis(P, P.map((_, j) => r0 * lerp(1, 0.14, Math.pow(j / n, 0.9))), { lvl: 0, w: 1.6, trunk: i === 0, main: true, far: 12, ribbon: 34, pri: i ? 3 : 9, flare: 0.8, flareH: 0.07, tone: 0.42, point: true });
      x.part(1.4, 4, (L, nn) => { const N = big ? 60 : 34, per = nn >= N * 4 ? 4 : 2, m = clamp((nn / per) | 0, 2, N), f = Math.min(2, Math.sqrt(N / m)); for (let j = 0; j < m; j++) { const v = (j + 0.5) / m, t = lerp(0.14, 1, v), p = along(P, t), o = ray(an(t), 0), h = heading(P, t), d = norm([o[0] + h[0] * 0.35 + g.sweep * 0.5, 0.35 - g.droop * 0.7 + h[1] * 0.3, o[2] + h[2] * 0.35]), l = size * lerp(1, 0.5, v) * f * (0.85 + 0.3 * Math.abs(Math.sin(j * 7.1))); core(L, mad(p, o, -l), 0.35, 0.25); leaf(L, p, d, facing(d), l, l * Math.max(st.slim, 0.24), per, st, 0.1 * Math.sin(j * 3.3), 1); } });
    }
    if (st.heart) for (let i = 0; i < 3; i++) x.lamp([0, lerp(0.35, 0.8, i / 2), 0], 0.022);
  },
  // tusks out of the ground, closing on something that is not there
  claw(x) {
    const { g, r, big } = x, k = big ? r.int(6, 9) : r.int(4, 7), open = r.chance(0.4) ? 0.62 : 1, B = lerp(0.17, 0.34, g.wide), tip = r.range(-0.05, 0.16), low = r.range(0.25, 0.5), r0 = thick(x) * 1.25, a0 = r.next() * TAU; x.r0 = B * 0.55; x.wood = 0.62; x.sink = 0.1;
    for (let i = 0; i < k; i++) {
      const s = i ? r.range(0.62, 0.96) : 1, o = ray(a0 + i / k * TAU * open, 0), b = mad([0, -0.09, 0], o, B * 0.62), P = curve(b, mad2(b, UP, low * s, o, B * 0.75), mad2([0, s * 0.8, 0], o, B * 1.2, UP, 0), mad2([g.sweep * 0.15, 0, 0], o, tip, UP, s), big ? 12 : 9);
      const ax = x.axis(P, P.map((_, j) => r0 * lerp(0.8, 1, s) * lerp(1, 0.06, Math.pow(j / (P.length - 1), 1.25))), { lvl: 0, w: 1, trunk: i === 0, main: true, far: i ? 4 : 6, ribbon: 6, pri: i ? 3 - i * 0.05 : 9, tone: 0.5, point: true, band: g.order > 0.55, ridge: g.facet > 0.4 ? { k: 3, amp: 0.14, turn: 0.3 } : null });
      x.leaves(ax, { t0: 0.35, t1: 0.95, size: 0.1, n: big ? 16 : 10, both: r.chance(0.5), side: across(o), w: 0.4, taper: 0.5 }); if (r.chance(0.6)) { const p = along(P, r.range(0.6, 0.85)); x.seat(p, UP, 0.03, { organ: 'curtain', hang: p[1] * r.range(0.25, 0.6), pri: 0.7 }); }
    }
    if (x.st.heart) x.lamp([0, 0.5, 0], 0.05);
  },
  // a short stump, and arms that feel about in the air
  anemone(x) {
    const { g, r, big } = x, h = r.range(0.2, 0.42), w = lerp(0.055, 0.11, g.swell), T = x.trunk(h, w * 0.9, w * 0.8, { plain: true, swell: r.range(-0.2, 0.3), at: 0.5, flare: 0.5, ridge: { k: r.int(4, 7), amp: 0.09, turn: r.gauss() }, k: 0.4 }), top = along(T.p, 1), k = big ? r.int(13, 20) : r.int(8, 13), r1 = lerp(0.013, 0.026, g.swell) * (big ? 0.85 : 1), L0 = 1 - h, S = r.range(0.4, 1.3) * r.sign(), knob = r.range(0.6, 2); x.r0 = w; x.wood = 0.84;
    for (let i = 0; i < k; i++) {
      const v = (i + 0.4) / k, a = i * GOLD, o = ray(a, 0), sd = across(o), l = i ? L0 * lerp(0.95, 0.6, v) * r.range(0.85, 1.05) : L0, out = lerp(0.05, 0.62, Math.sqrt(v)) * lerp(0.75, 1.15, g.wide), b = mad2(top, o, w * 0.75 * Math.sqrt(v), UP, -w * 0.25), e = mad2(b, o, l * out, UP, i ? l * lerp(0.95, 0.5 - g.droop * 0.35, v) : L0 * 0.99), P = curve(b, mad2(b, UP, l * 0.35, o, l * out * 0.7), mad2(e, UP, -l * 0.3, sd, l * 0.3 * S), mad(e, [1, 0, 0], g.sweep * l * 0.4), 8);
      x.axis(P, [1, 0.92, 0.84, 0.76, 0.68, 0.62, 0.6 + 0.2 * knob, 0.55 + 0.4 * knob, 0.1].map((f) => f * r1), { lvl: 0, w: 0.6, far: 2, ribbon: 6, pri: i ? 2 : 4, tone: 0.15, soft: true, point: true, main: true }); if (x.st.heart) x.dot(P[8], r1 * 0.8); else if (i % 3 === 0) x.seat(P[8], heading(P, 1), r1 * 2.6, { pri: 0.9 });
    }
  },
};
