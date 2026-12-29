// What stands under the trees and between them, from the knee to over the head: five ways to grow. Scenery, like the grass: nobody
// picks it. essence/ecology.js says which (spec.kin) and lets it stand in the same woods as the trees it belongs to; flora.js grows it.
// One unit is the height, so what lies flat reaches several units to the side.
import { lerp, clamp, TAU, norm } from '../core/math.js';
import { GOLD, UP, mad, mad2, ray, across, facing, mix3, curve, along, leaf, frond, dish, turned } from './plantkit.js';

const SIDE = [0.71, 0, 0.71], core = (L, c, soft, under = 0.3) => { L.core = c; L.soft = soft; L.under = under; };
export const under = {
  // round leaves on thin stalks, one over the other, that leave no light to the ground
  parasols(x) {
    const { g, r, st } = x, m = r.int(7, 12), R = lerp(0.9, 1.5, g.wide), rag = r.chance(0.4) ? r.range(0.3, 0.5) : 0.12, dome = lerp(-0.25, 0.45, r.next()); x.r0 = 0.05; x.wood = 0.16;
    for (let i = 0; i < m; i++) { const a = i * GOLD, q = Math.sqrt((i + 0.2) / m), y = lerp(0.97, 0.42, q) * r.range(0.86, 1.03), p = [Math.sin(a) * q * R + g.sweep * 0.3, y, Math.cos(a) * q * R], s = r.range(0.3, 0.48) * lerp(0.85, 1.25, g.round), u = norm([Math.sin(a) * q * 0.5 + r.gauss() * 0.12, 1, Math.cos(a) * q * 0.5 + r.gauss() * 0.12]), az = r.next() * 6, dc = r.range(-0.1, 0.1); Object.assign(x.axis([[Math.sin(a) * 0.06, -0.03, Math.cos(a) * 0.06], [p[0] * 0.75, y * 0.5, p[2] * 0.75], p], [0.022, 0.018, 0.012], { lvl: 1, w: 0.3 }), { green: true, mid: 2 });
      x.part(s * s, 3, (L, n) => { core(L, mad(p, UP, -s * 2), 0.6, 0.1); const k = clamp(n, 3, 12); dish(L, p, u, s, k, st, { rag, lobes: rag > 0.2 && k >= 8 && !(k & 1), dome, az, dc, ao: lerp(1, 0.8, q), seed: i + 1.3, glow: st.tipGlow * 0.4 }); }, { max: 12 }); }
  },
  // fronds that rise in a ring and bend over: a bowl
  bowl(x) {
    const { g, r, st } = x, m = r.int(7, 11), R = lerp(1.25, 1.75, g.wide), up = r.range(0.95, 1.3), w = lerp(0.2, 0.34, g.cut), sd = r.next() * 6, whole = r.chance(0.55); x.r0 = 0.1; x.wood = 0.02;
    x.part(1, 4, (L, n) => { const k = clamp((n / 4) | 0, 2, m), per = (n / k) | 0, f = Math.sqrt(m / k); for (let i = 0; i < k; i++) { const a = sd + i / k * TAU + 0.2 * Math.sin(i * 5), o = ray(a, 0), e = up + 0.12 * Math.sin(i * 3.1), d = norm([o[0] * Math.cos(e) + g.sweep * 0.5, Math.sin(e), o[2] * Math.cos(e)]), l = R * (1 + 0.14 * Math.sin(i * 2.7)); core(L, [0, 0.9, 0], 0.35, 0); (whole ? leaf : frond)(L, mad([0, -0.03, 0], o, 0.06), d, facing(d), l, w * l * f, per, { ...st, curl: -lerp(1.1, 1.8, g.droop), pk: 0.45, w0: whole ? 0.12 : st.w0, sharp: 1, a0: 0.5, bare: 0.16 }, 0.07 * Math.sin(i * 4.3), 1); } });
  },
  // strips that leap out of the ground and go back into it
  loops(x) {
    const { g, r, st } = x, m = r.int(4, 6), R = lerp(0.8, 1.5, g.wide), wd = lerp(0.07, 0.17, g.round), edge = r.chance(0.5); x.r0 = 0.1; x.wood = 0.02;
    for (let i = 0; i < m; i++) {
      const s = i ? r.range(0.35, 0.95) : 1, a = i * GOLD + r.next(), o = ray(a, 0), W = R * s * r.range(0.6, 1), at = mad([0, -0.05, 0], ray(i * 2.1, 0), i ? 0.25 * Math.sqrt(i) * R : 0), sd = across(o), tw = r.gauss() * 0.5, dc = r.range(-0.1, 0.1);
      x.part(s, 4, (L, n) => { core(L, at, 0.3, 0); const k = clamp(n >> 1, 2, 11); let pr = -1; for (let j = 0; j <= k; j++) { const t = j / k, an = t * Math.PI, p = mad2(at, o, W * (1 - Math.cos(an)) / 2 + g.sweep * 0.2 * Math.sin(an), UP, 1.05 * s * Math.pow(Math.sin(an), 0.75)), z = norm(mad(sd, o, tw * Math.cos(an))), w = wd * (0.35 + 0.65 * Math.sin(an)), c = st.c0 + dc + (st.c1 - st.c0) * Math.sin(an), f = st.flex * Math.sin(an) * 0.7, i0 = L.v(mad(p, z, -w), st.leaf(c), 0.55 + 0.45 * Math.sin(an), f, st.gloss); L.v(mad(p, z, w), st.leaf(c + (edge ? 0.2 : 0)), 0.55 + 0.45 * Math.sin(an), f, st.gloss, st.tipGlow * 0.6); if (pr >= 0) L.q(pr, pr + 1, i0 + 1, i0); pr = i0; } }, { max: 26 });
    }
  },
  // a sheaf of rods, beaded
  spindles(x) {
    const { g, r, st } = x, m = r.int(6, 11), R = lerp(0.25, 0.6, g.wide), bead = lerp(0.045, 0.085, g.swell), nb = r.int(1, 3); x.r0 = 0.12; x.wood = 0.34;
    for (let i = 0; i < m; i++) { const s = i ? r.range(0.42, 0.95) : 0.97, a = i * GOLD, o = ray(a, 0), q = Math.sqrt(i / m) * R, P = [mad([0, -0.04, 0], o, q * 0.35), mad2([0, s * 0.5, 0], o, q * 0.6, [1, 0, 0], g.sweep * 0.1), mad2([0, s, 0], o, q * 1.2, [1, 0, 0], g.sweep * 0.4)]; x.axis(P, [0.026, 0.02, 0.01], { lvl: 1, w: 0.4, soft: true, tone: 0.2 });
      for (let j = 0; j < nb; j++) { const p = along(P, 1 - j * 0.22), k = bead * (1 - j * 0.2) * r.range(0.8, 1.2); x.part(k * 3, 4, (L, n) => { L.core = null; turned(L, mad(p, UP, -k * 1.4), UP, k * 2.8, (v) => [0.36 * Math.sin(v * 3.1), v], n, { C: st.heart ? st.bloom : st.leaf, c0: 0.5, c1: 1, a0: 0.75, gloss: Math.max(0.3, st.gloss), flex: 0.05, glow: st.heart ? (v) => st.heart * v : null }); }, { max: 12, pri: j ? 0.7 : 1 }); } }
  },
  // small flowers, a few to a root, all of one colour: they come by the hundred, in drifts (essence/ecology.js), so each is next to nothing
  drift(x) {
    const { g, r, st } = x, m = r.int(4, 7), R = lerp(0.2, 0.42, g.wide), form = r.int(0, 2), s = lerp(0.15, 0.24, g.round), pet = r.int(4, 6), cup = r.range(-0.5, 0.5), lit = st.heart || 0; x.r0 = 0.05; x.wood = 0.02;
    x.part(1, 2, (L, n) => { const c = n < 8 ? 1 : n < 12 ? 2 : Math.min(m, Math.max(3, (n / 11) | 0)), per = (n / c) | 0, f = Math.min(1.7, Math.sqrt(m / c)); for (let i = 0; i < c; i++) {
      const a = i * GOLD + 1, q = i ? R * Math.sqrt(i / m) : 0, h = i ? lerp(0.95, 0.6, i / m) + 0.06 * Math.sin(i * 5) : 0.97, e = [Math.sin(a) * q * 1.3 + g.sweep * 0.2, h, Math.cos(a) * q * 1.3], tip = form === 1 ? 0.45 : 0.85, u = norm([Math.sin(a) * tip + g.sweep * 0.4, 1, Math.cos(a) * tip]), hd = { ...st, leaf: st.bloom, c0: 0.25, c1: 0.95, a0: 0.75, tipGlow: 0 }, dc = 0.08 * Math.sin(i * 3); L.core = null; let left = per;
      if (per > 2) { const w = 0.017 * f, foot = [Math.sin(a) * q * 0.4, -0.03, Math.cos(a) * q * 0.4], c1 = L.edge(L.v(mad(e, SIDE, -w), st.leaf(0.5), 0.95, 0.06), SIDE, -1, w, w), c2 = L.edge(L.v(mad(e, SIDE, w), st.leaf(0.5), 0.95, 0.06), SIDE, 1, w, w);
        if (per > 7) { L.q(L.edge(L.v(foot, st.leaf(0.1), 0.5), SIDE, -1, 0, w), c1, c2, L.edge(L.v(foot, st.leaf(0.1), 0.5), SIDE, 1, 0, w)); left--; } else L.t(L.v(foot, st.leaf(0.1), 0.5), c1, c2); left--; }      // (its broad end up, where it is seen)
      core(L, mad(e, UP, -0.4), 0.45, 0);
      if (left < 5) { dish(L, e, u, s * f, Math.max(left, 3), hd, { rag: 0.1, dome: cup, az: a, dc, glow: lit * 0.7 }); continue; }
      if (form === 1) turned(L, mad(e, u, -s * 0.2), u, s * 1.7, (v) => [0.42 * Math.pow(v, 0.6), v], left, { C: st.bloom, c0: 0.2, c1: 0.95, a0: 0.6, flex: 0.06, mouth: true, sides: 4, glow: lit ? (v) => lit * (1 - v) : null });
      else { const k = Math.min(pet, left), S = across(u); for (let j = 0; j < k; j++) { const b = j / k * TAU + a, o = norm([Math.sin(b), 0, Math.cos(b)]), d = norm(mad(o, u, 0.35 + cup)); leaf(L, e, d, norm(mad(u, d, -(u[0] * d[0] + u[1] * d[1] + u[2] * d[2]))), s * f, s * f * (form ? 0.3 : 0.44), left >= k * 2 ? 2 : 1, { ...hd, pk: 0.62, curl: 0 }, dc, 1); } }
    } });
  },
  // a stem that fell long ago, and what has settled on it
  log(x) {
    const { g, r, st } = x, l = r.range(3.2, 5.5), rr = r.range(0.3, 0.42), a = r.next() * 6, o = ray(a, 0), sd = across(o), n = 8, P = [], bend = r.gauss() * 0.4; x.r0 = rr; x.sink = 0.08; x.wood = 0.5; x.bend = 0.02;
    for (let j = 0; j <= n; j++) { const t = j / n; P.push(mad2([0, rr * 0.55 - 0.12 * t + 0.1 * Math.sin(t * 5), 0], o, (t - 0.45) * l, sd, bend * Math.sin(t * 3))); } const ax = x.axis(P, P.map((_, j) => rr * (1.12 - 0.42 * j / n) * (1 + 0.08 * Math.sin(j * 2.3))), { lvl: 0, w: 2, trunk: true, tone: 0.3, moss: 0.6, rough: 0.09, ao: 0.9 });
    for (let i = 0; i < 2; i++) { const p = along(P, r.range(0.25, 0.8)), d = norm(mad2(mad([0, 0, 0], sd, r.sign() * 0.7), UP, 0.7, o, 0.4)); x.axis([p, mad(p, d, rr * 1.7), mad2(p, d, rr * 2.2, UP, 0.1)], [rr * 0.34, rr * 0.24, rr * 0.16], { lvl: 1, w: 0.3, tone: 0.35 }); }
    const m = r.int(4, 7); for (let i = 0; i < m; i++) { const p = along(P, r.range(0.08, 0.95)), q = r.range(0.3, 1.1) * r.sign(), w = r.range(0.22, 0.42), f = norm(mad(mad([0, 0, 0], sd, Math.sin(q)), UP, 0.25)), c = mad2(p, sd, Math.sin(q) * rr * 0.92, UP, Math.cos(q) * rr * 0.8); x.part(w, 3, (L, k) => { core(L, mad(c, UP, -1), 0.6, 0.1); leaf(L, c, f, facing(f), w * 1.3, w * 1.1, Math.min(k, 8), { ...st, pk: 0.55, w0: 0.4, sharp: 0.35, curl: 0.5, fold: 0.1, rim: 0.2 }, 0.1, 1); }, { max: 8 }); }
    x.seat(mad(along(P, r.range(0.2, 0.7)), UP, rr * 0.8), UP, Math.min(0.42, 1 - rr), { organ: 'star', stand: 0.4 }); x.seat(mad(along(P, r.range(0.05, 0.9)), UP, rr * 0.8), UP, 0.3, { organ: 'plume', stand: 0.4 });
  },
};
