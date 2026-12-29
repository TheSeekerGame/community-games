// Heads of the flower a world has for itself: six that are no flower one knows, beside the eight of flora.js (HEAD). essence/ecology.js says which
// (spec.form). A head is drawn at the end e of a stem that looks along t and leans to o; R: how large; pst: the style of its petals; f: how many, how loose.
import { lerp, clamp, TAU, norm } from '../core/math.js';
import { UP, mad, mad2, ray, across, facing, leaf, dish, turned } from './plantkit.js';

const core = (L, c, soft, under = 0.15) => { L.core = c; L.soft = soft; L.under = under; }, perp = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pearl = (L, p, d, r, n, st, glow = 1) => { L.core = null; turned(L, mad(p, d, -r), d, r * 2, (v) => [0.5 * Math.sin(lerp(0.06, 0.95, v) * 3.14), v], n, { C: st.bloom, c0: 0.5, c1: 1, a0: 0.75, gloss: 0.35, sides: n >= 16 ? 5 : n >= 8 ? 4 : 3, glow: st.heart ? () => st.heart * glow : null }); };
export const heads = {
  // a hoop stood on edge, and a bead held in the middle of it
  orbit(x, { e, o, R, pst, f, q }) {
    const st = x.st, r0 = R * 0.92, w = R * q.range(0.13, 0.3), gap = q.chance(0.5) ? q.range(0.5, 1.1) : 0, n0 = norm(mad(o, UP, q.range(-0.2, 0.5))), S = across(n0), F = perp(n0, S), c = mad(e, UP, r0 * 0.86), bead = R * q.range(0.24, 0.36), flat = q.chance(0.5), two = q.chance(0.4);
    x.part(R * 6, 6, (L, n) => {
      const hn = n >= 44 ? 16 : n >= 16 ? 6 : 0, k = clamp(((n - hn) >> 1) - (n > 20 ? 1 : 0), 4, 18), a0 = -Math.PI / 2 + gap / 2, a1 = TAU - gap; core(L, mad(c, UP, -R), 0.3); let was = -1; for (let j = 0; j <= k; j++) { const a = a0 + a1 * j / k, d = mad2([0, 0, 0], S, Math.cos(a), F, -Math.sin(a)), p = mad(c, d, r0), z = flat ? d : n0, t = Math.sin(j / k * 3.14), ww = w * (gap ? 0.25 + 0.75 * t : 1) * (two ? 0.75 + 0.35 * Math.cos(a * 4) : 1), i0 = L.v(mad(p, z, -ww), pst.leaf(0.2 + 0.5 * t), 0.85, 0.08, pst.gloss); L.v(mad(p, z, ww), pst.leaf(0.95), 1, 0.08, pst.gloss, pst.tipGlow * 0.6); if (was >= 0) L.q(was, was + 1, i0 + 1, i0); was = i0; }
      if (hn) pearl(L, c, UP, bead, hn, st); if (n > 20) { L.core = null; L.t(L.v(mad(e, S, -R * 0.03), st.leaf(0.5), 0.8, 0.08), L.v(mad(e, S, R * 0.03), st.leaf(0.5), 0.8, 0.08), L.v(c, st.leaf(0.7), 1, 0.08)); } });
  },
  // open cups on one mast, one over the other
  mast(x, { e, t, o, R, pst, f, q }) {
    const st = x.st, m = q.int(3, 5), open = q.range(0.5, 1.25), d = norm(mad(t, UP, 0.8)), tall = R * q.range(1.9, 2.6), pet = q.int(4, 6), form = q.chance(0.5);
    x.part(R * 7, 4, (L, n) => { const c = n < 10 ? 2 : m, per = Math.max(3, (n / c) | 0); for (let i = 0; i < c; i++) { const v = i / c, s = R * (form ? lerp(0.62, 0.26, v) : lerp(0.3, 0.6, v)) * (c < m ? 1.2 : 1), p = mad2(e, d, tall * (v - 0.35), o, R * 0.06 * Math.sin(i * 2)), k = per >= pet * 2 ? pet * 2 : clamp(per, 3, 8); core(L, mad(p, UP, -s), 0.4); dish(L, p, d, s, k, { ...pst, c0: 0.15 }, { rag: per >= pet * 2 ? 0.42 : 0.1, lobes: per >= pet * 2 ? 1 : 0, dome: -open, az: i * 0.7, dc: v * 0.2, glow: 0 }); } if (n >= 60) pearl(L, mad(e, d, tall * 0.62), d, R * 0.13, 6, st); });
  },
  // half a wheel, pleated, stood up on its rim
  fan(x, { e, o, R, pst, f, q }) {
    const st = x.st, m = q.int(7, 11), wide = q.range(1.9, 3.6), S = across(o), pl = q.range(0.06, 0.15), rag = q.range(0, 0.35), back = q.range(-0.2, 0.35), hollow = q.chance(0.45) ? q.range(0.25, 0.45) : 0.06;
    x.part(R * 6, 4, (L, n) => { const rows = n >= m * 4 ? 2 : 1, k = clamp((n / rows / 2) | 0, 2, m) * 1; core(L, mad(e, o, -R), 0.35); let was = -1; const F = norm(mad(UP, o, back)); for (let j = 0; j <= rows; j++) { const v = j / rows, i0 = L.n; for (let i = 0; i <= k; i++) { const h = (i / k - 0.5) * wide, l = R * 1.25 * lerp(hollow, 1 - (j === rows && i & 1 ? rag : 0), v), z = (i & 1 ? 1 : -1) * pl * R * v; L.v(mad(mad2(e, S, Math.sin(h) * l, F, Math.cos(h) * l), o, z + R * 0.25 * v * v), pst.leaf(lerp(0.05, 0.85, v) + (i & 1 ? 0.12 : 0)), lerp(0.6, 1, v), 0.1 * v, pst.gloss, v === 1 ? pst.tipGlow * 0.7 : 0); } if (was >= 0) for (let i = 0; i < k; i++) L.q(was + i, was + i + 1, i0 + i + 1, i0 + i); was = i0; } if (n >= 70 && st.heart) pearl(L, mad(e, UP, R * 0.05), UP, R * 0.14, 6, st); });
  },
  // all its petals let out to one side, one longer than the other
  comet(x, { e, o, R, pst, f, q }) {
    const st = x.st, m = q.int(5, 8), lift = q.range(-0.1, 0.55), long = q.range(1.7, 2.5), S = across(o), bend = q.range(-1.5, -0.5), w = q.range(0.16, 0.28);
    x.part(R * 6, 3, (L, n) => { const hn = n >= 50 ? 16 : n >= 16 ? 6 : 0, c = Math.min(m, Math.max(2, (n - hn) >> 1)), per = ((n - hn) / c) | 0; for (let i = 0; i < c; i++) { const u = c > 1 ? i / (c - 1) - 0.5 : 0, d = norm(mad2(mad([0, 0, 0], o, 1), S, u * 1.1, UP, lift + 0.35 * Math.cos(u * 5) - 0.2)), l = R * long * (1 - 0.8 * u * u) * (i & 1 ? 0.8 : 1); core(L, mad(e, UP, -R), 0.35); leaf(L, e, d, facing(d), l, R * w * Math.sqrt(m / c), Math.min(per, 12), { ...pst, curl: bend, pk: 0.62, w0: 0.25, sharp: 0.8 }, 0.12 * (i & 1), 1); } if (hn) pearl(L, mad(e, o, -R * 0.05), norm(mad([0, 0, 0], o, -1)), R * 0.27, hn, st); });
  },
  // two shells on one hinge, ajar, with a light between them
  cleft(x, { e, o, R, pst, f, q }) {
    const st = x.st, ajar = q.range(0.35, 0.85), deep = q.range(0.3, 0.6), rib = q.int(4, 6), tilt = norm(mad(UP, o, q.range(0.1, 0.7))), S = across(o), N = perp(tilt, S), long = q.range(1.1, 1.6);
    x.part(R * 6, 4, (L, n) => { const hn = n >= 50 ? 16 : n >= 14 ? 6 : 0, half = (n - hn) >> 1, rows = half >= 24 ? 2 : 1, k = clamp((half / (rows * 2 - (rows === 1 ? 1 : 0))) | 0, 2, rib * 2); for (const s of [-1, 1]) { const ax = norm(mad(tilt, N, s * ajar)), out = norm(mad(N, tilt, -s * ajar)); core(L, mad(e, N, -s * R), 0.35); const c0 = L.v(e, pst.leaf(0.05), 0.6, 0, pst.gloss); let was = -1; for (let j = 1; j <= rows; j++) { const v = j / rows, i0 = L.n; for (let i = 0; i <= k; i++) { const h = (i / k - 0.5) * 2.5, y = R * long * v * (0.86 + 0.14 * Math.cos(h * 2)) * (i & 1 && j === rows ? 0.9 : 1); L.v(mad(mad2(e, ax, Math.cos(h) * y, S, Math.sin(h) * y * 0.8), out, s * R * deep * Math.sin(v * 2.6) * Math.cos(h * 0.9)), pst.leaf(lerp(0.2, 0.9, v) + (i & 1 ? 0.1 : 0)), lerp(0.75, 1, v), 0.08 * v, pst.gloss, v === 1 ? pst.tipGlow * 0.5 : 0); } for (let i = 0; i < k; i++) was < 0 ? L.t(c0, i0 + i, i0 + i + 1) : L.q(was + i, was + i + 1, i0 + i + 1, i0 + i); was = i0; } } if (hn) pearl(L, mad(e, tilt, R * 0.6), tilt, R * 0.26, hn, st); });
  },
  // a band that winds up off the stem into the air, wide at the foot and drawn out to nothing
  coil(x, { e, t, o, R, pst, f, q }) {
    const st = x.st, turns = q.range(1.3, 2.4), r0 = R * q.range(0.6, 0.85), tall = R * q.range(1.5, 2.4), w = R * q.range(0.22, 0.36), s = q.sign(), grow = q.chance(0.4), a0 = q.next() * 6;
    x.part(R * 6, 4, (L, n) => { const hn = n >= 60 ? 6 : 0, k = clamp((n - hn) >> 1, 2, Math.round(turns * 11)); let was = -1; for (let j = 0; j <= k; j++) { const v = j / k, a = a0 + s * v * turns * TAU, e1 = r0 * (grow ? 0.25 + 0.75 * v : 1 - 0.65 * v), d = ray(a, 0), p = mad2(e, d, e1 * Math.min(1, v * 5), UP, tall * v - R * 0.15), ww = w * Math.pow(Math.sin(lerp(0.12, grow ? 0.8 : 0.99, v) * 3.14), 0.7), z = norm(mad(UP, d, 0.55)), i0 = (core(L, mad(e, UP, tall * v - R * 0.2), 0.4), L.v(mad(p, z, -ww), pst.leaf(0.05 + 0.5 * v), 0.72, 0.1 * v, pst.gloss)); L.v(mad(p, z, ww), pst.leaf(0.5 + 0.45 * v), 1, 0.1 * v, pst.gloss, pst.tipGlow * v * 0.7); if (was >= 0) L.q(was, was + 1, i0 + 1, i0); was = i0; } if (hn) pearl(L, mad(e, UP, tall * 0.45), UP, R * 0.16, hn, st); });
  },
};
