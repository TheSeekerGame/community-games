// The middle and the bottom of a weapon of three parts (craft/trio.js): a limb of a beast, or a rod somebody made, from the hand to where the top sits; and what sits under the hand. The top is a head of fight/looks.js or fight/heads.js. All of it goes into the one mesh of fight/looks.js, whose pieces and colors are used here.
//   middle(M, like, y1)      M: part(id) of craft/trio.js, like: 'blade' | 'lance' | 'maul', how it is held; y1: where the top begins      bottom(L, like)      foot(like) -> y where the bottom begins
// A limb is drawn along y between two heights. It is drawn once between the hand and the top, where one sees it, and thinner behind the hand where both hands hold it.
import { lerp, smooth, TAU } from '../core/math.js';
import { hex } from '../core/color.js';
import { rnd, bones, m, body, edge, trim, dark, cord, iron, steel, black, each, both, brush, blend, worn, part, still, seam, rim, at, rod, post, ring, wound, spin, grip, box, cap, slab } from './looks.js';
import { ORGAN, limb, round, horn, keen, hide, ball, thorn, joint, grown, breath } from './heads.js';

const { sin, cos, abs, max, min, PI, floor } = Math, plain = (c, gloss) => ({ color: hex(c), mat: { gloss, sway: 0, glow: 0 } }), WOOD = plain('#6B4C33', 0.16), STONE = plain('#70746C', 0.12), line = (a, b, n, f = () => 0) => each(n + 1, (i, k) => [f(k), lerp(a, b, k)]).flat();
// [a, b] on y, R how thick, G its genes, fine: the thin one behind the hand
const LIMB = {
  // armored: two or three shells of a leg, each in the mouth of the one before, a knee between them and a spur on it
  plated0(a, b, R, G, fine) {
    const N = fine ? 2 : max(2, Math.round((b - a) / (0.17 + 0.05 * G.count))), h = (b - a) / N, c = hide(); rod(iron, [0, a, 0, 0, b, 0], R * 0.55, 6);
    each(N, (i) => { const y = a + i * h, w = R * (1.12 - 0.14 * i / N) * (i % 2 ? 0.94 : 1.06); limb(round(grown(blend(c, black, 0.2), blend(c, horn(), 0.45), 0.1, 1)), [0, y + h * 0.02, G.bend * 0.01, y + h * 0.2, G.bend * 0.016, y + h * 0.62, 0, y + h * 1.02], [0.7, 1.22, 1.05, 0.72].map((q) => q * w), [0.7, 1.12, 1.16, 0.72].map((q) => q * w), [0.7, 1.12, 1.02, 0.7].map((q) => q * w)); if (fine) return; ring(worn(iron, 0.3), y + 0.006, w * 0.98, 0.016); if (G.grown > 0.35) thorn(horn(), -w * 0.85, y + h * 0.74, 0, [-1, 0.75, 0], 0.04 + 0.05 * G.wave, w * 0.36); both((s) => seam(0, 0.004, w * 0.9 * s, y + h * 0.3, w * 0.9 * s, y + h * 0.7)); });
  },
  // armored: a tail of many rings, a comb along its back
  plated1(a, b, R, G, fine) {
    const h = 0.036 + 0.012 * G.count, N = max(3, Math.round((b - a) / h)), c = hide(), q = (b - a) / N; each(N, (i, k) => { const y = a + i * q, w = R * (fine ? 0.85 : 1.14 - 0.24 * k); post(i % 3 === 1 ? blend(c, horn(), 0.4) : c, [w * 0.72, y - q * 0.1, w * 1.06, y + q * 0.2, w, y + q * 0.75, w * 0.7, y + q * 1.02], 8); if (!fine && i % 2 === (G.seed & 1)) { spin(horn(), [-w * 0.7, y + q * 0.5, 0], [-1, 0.45, 0], [w * 0.42, -0.01, w * 0.3, 0.018, 0, 0.034 + 0.03 * G.wave], 4); } });
  },
  // bone: thin in the middle, two knobs at each end, tied with cord
  flesh0(a, b, R, G, fine) {
    const l = b - a, c = horn(), P = line(a, b, 10, (k) => G.bend * 0.03 * sin(PI * k) * (fine ? 0 : 1)), w = (k) => R * (0.62 + 0.5 * abs(k * 2 - 1) ** 3 + 0.1 * G.thick); limb(round({ ...c, color: (u, v) => { const q = 0.78 + 0.22 * sin(v * 9 + G.wave * 6), e = smooth(0.24, 0, min(v, 1 - v)); return c.color.map((x, i) => lerp(x * q, hide().color[i] * 1.3, e * 0.55)); } }), P, w, (k) => w(k) * 1.12, (k) => w(k) * 0.92); if (fine) return;
    for (const [y, s] of [[a + R * 0.6, 1], [b - R * 0.6, -1]]) both((q) => ball(c, q * R * 0.62, y, 0, R * 0.68, R * 0.8, R * 0.86)); for (const k of G.count > 0.5 ? [0.3, 0.68] : [0.5]) wound(cord, a + l * k - 0.022, a + l * k + 0.022, R * 0.86, 7, 0.009); if (G.grown > 0.6) for (const k of [0.4, 0.55]) thorn(c, -R * 0.5, a + l * k, 0, [-1, 0.5, 0], 0.05, R * 0.32);
  },
  // bone: a spine, one vertebra on another, each with its three spurs
  flesh1(a, b, R, G, fine) {
    const q0 = fine ? 0.04 : 0.047 + 0.014 * G.count, N = max(3, Math.round((b - a) / q0)), q = (b - a) / N, c = horn(); rod(blend(cord, hide(), 0.4), [0, a, 0, 0, b, 0], R * 0.5, 6); each(N, (i, k) => { const y = a + (i + 0.5) * q, w = R * (fine ? 0.8 : 1.08 - 0.2 * k), id = fine ? 0 : part(0, y, 0, (o, t, s, p) => { o.ry = 0.05 * sin(t * 0.9 - i * 0.7) + p * 0.05 * (i % 2 ? 1 : -1); }); void id; post(i % 2 ? c : blend(c, hide(), 0.18), [w * 0.62, y - q * 0.42, w * 0.98, y - q * 0.3, w * 0.8, y, w * 0.98, y + q * 0.3, w * 0.62, y + q * 0.42], 8); if (!fine) { spin(c, [-w * 0.6, y, 0], [-1, 0.5, 0], [w * 0.36, 0, w * 0.22, 0.03, 0, 0.056 + 0.03 * G.wave], 4); both((s) => spin(c, [w * 0.2, y, s * w * 0.6], [0.2, 0.3, s], [w * 0.3, 0, 0, 0.03 + 0.012 * G.thick], 4)); } still(); });
  },
  // crystal: one long piece with six sides, turned about itself, chipped
  crystal0(a, b, R, G, fine) {
    const N = max(3, Math.round((b - a) / 0.09)), S = 5 + (G.count > 0.5), c = [hide(), blend(hide(), keen(), 0.35), horn()], P = each(N + 1, (j, k) => { const w = R * (fine ? 0.75 : 0.95 + 0.26 * sin(k * PI) * (1 + 0.4 * G.thick) + 0.1 * sin(j * 2.3 + G.wave * 5)), t = G.turn * 1.4 * k; return each(S, (i) => { const x = i / S * TAU + t; return [cos(x) * w, lerp(a, b, k), sin(x) * w]; }); });
    each(N, (j) => each(S, (i) => { const n = (i + 1) % S, q = c[(i * 7 + j * 3) % 3], r = c[(i * 5 + j * 2 + 1) % 3]; m.tri(P[j][i], P[j + 1][i], P[j + 1][n], q); m.tri(P[j][i], P[j + 1][n], P[j][n], r); })); if (!fine) each(4, (i) => { const k = 0.18 + 0.2 * i, x = i * 2.4 + G.wave * 6; spin(keen(), [cos(x) * R * 0.8, lerp(a, b, k), sin(x) * R * 0.8], [cos(x), 0.9, sin(x)], [R * 0.36, -0.01, R * 0.42, 0.03, 0, 0.055 + 0.04 * G.grown], 4); });
  },
  // crystal: three long ones side by side, held by two bands
  crystal1(a, b, R, G, fine) {
    const l = b - a, S = fine ? 1 : 3; each(S, (i) => { const x = i / S * TAU + G.turn, r = fine ? 0 : R * 0.62, w = R * (fine ? 0.7 : 0.66), o = [cos(x) * r, a, sin(x) * r]; spin([hide(), horn(), blend(hide(), keen(), 0.5)][i], o, [-0.35 * cos(x) * R / l, 1, -0.35 * sin(x) * R / l], [0, -0.012, w * 0.8, 0.02, w, l * (0.3 + 0.12 * i), w * 0.86, l * 0.8, w * 0.3, l], 5); }); if (!fine) for (const k of [0.24, 0.72]) ring(worn(iron, 0.3), a + l * k, R * 1.26, 0.026);
  },
  // jelly: three wet cords wound about each other
  jelly0(a, b, R, G, fine) {
    const l = b - a, S = fine ? 2 : 3, N = max(6, Math.round(l / 0.035)), n = (0.8 + 1.4 * G.count) * l / 0.4; each(S, (i) => rod([hide(), horn(), blend(hide(), keen(), 0.55)][i], each(N + 1, (j, k) => { const x = i / S * TAU + k * n * TAU, r = R * (fine ? 0.4 : 0.58) * (0.75 + 0.35 * sin(PI * k)); return [cos(x) * r, lerp(a, b, k), sin(x) * r]; }).flat(), R * (fine ? 0.44 : 0.52 + 0.08 * G.thick), 6)); if (!fine) each(3, (i) => { const k = 0.25 + 0.25 * i; joint(0, a + l * k, 0, breath(i, 0.05)); ball(keen(), cos(i * 2.2) * R * 0.7, a + l * k, sin(i * 2.2) * R * 0.7, R * 0.42, R * 0.55); still(); });
  },
  // jelly: a stalk that swells and thins, lights in it
  jelly1(a, b, R, G, fine) {
    const l = b - a, N = max(3, Math.round(l / (0.1 + 0.05 * G.count))), P = line(a, b, N * 4, (k) => (fine ? 0 : G.bend * 0.022 * sin(PI * k))), w = (k) => R * (fine ? 0.7 : 0.72 + 0.4 * abs(sin(k * N * PI)) ** 1.5); limb(round(grown(hide(), blend(hide(), horn(), 0.7))), P, w, w, w); if (!fine) each(N, (i) => { const y = a + l * (i + 0.5) / N; joint(0, y, 0, breath(i * 1.3, 0.07)); each(3, (j) => { const x = j / 3 * TAU + i; ball(keen(), cos(x) * R * 0.94, y, sin(x) * R * 0.94, R * 0.3, R * 0.4); }); still(); });
  },
  // dark: a dry stem full of thorns
  dark0(a, b, R, G, fine) {
    const l = b - a, P = line(a, b, 12, (k) => (fine ? 0 : (G.bend * 0.026 * sin(PI * k) + 0.006 * sin(k * 17)))), w = (k, i) => R * (fine ? 0.66 : 0.8 + 0.2 * sin(i * 2.6 + G.wave * 6)); limb(round(hide()), P, w, (k, i) => w(k, i + 1), (k, i) => w(k, i + 2)); if (!fine) each(max(4, Math.round(l / 0.045)), (i, k) => { const x = i * 2.4 + G.wave * 6, y = lerp(a + 0.03, b - 0.05, k); thorn(grown(hide(), keen(), 0.35, 1), cos(x) * R * 0.7, y, sin(x) * R * 0.7, [cos(x), 0.55, sin(x)], 0.035 + 0.05 * G.grown * (0.5 + 0.5 * sin(i * 3)), R * 0.26); });
  },
  // dark: two vines that hold on to each other
  dark1(a, b, R, G, fine) {
    const l = b - a, N = max(8, Math.round(l / 0.03)), n = (0.7 + G.count) * l / 0.36; each(fine ? 1 : 2, (i) => { rod(i ? horn() : hide(), each(N + 1, (j, k) => { const x = i * PI + k * n * TAU, r = fine ? 0 : R * 0.6; return [cos(x) * r, lerp(a, b, k), sin(x) * r]; }).flat(), each(N + 1, (j) => R * (0.5 + 0.12 * sin(j * 1.7 + i))), 6); }); if (!fine) each(max(3, Math.round(l / 0.08)), (i, k) => { const q = lerp(0.12, 0.86, k), x = q * n * TAU, p = [cos(x) * R * 1.05, a + l * q, sin(x) * R * 1.05]; rod(grown(hide(), keen(), 0.3, 1), [...p, p[0] * 1.9, p[1] + 0.012, p[2] * 1.9, p[0] * 2.1, p[1] + 0.045, p[2] * 2.1], [R * 0.26, R * 0.18, 0.001], 5); });
  },
  // ---- made by hands
  rod(a, b, R) { post(worn(iron, 0.34), [R * 0.86, a, R * 0.86, b], 9); for (const k of [0.3, 0.62]) ring(trim, lerp(a, b, k), R * 1.12, 0.02); },
  pole(a, b, R, G, fine) { const c = { ...WOOD, color: (u, v) => { const k = 0.82 + 0.2 * sin(u * 25 + sin(v * 9) * 2) + 0.1 * sin(v * 40 + u * 6); return WOOD.color.map((x) => x * k); } }; limb(round(c), line(a, b, 10, (k) => 0.004 * sin(k * 11)), () => R * 0.84, () => R * 0.84, () => R * 0.84); if (fine) return; for (const k of [0.2, 0.55]) wound(cord, lerp(a, b, k), lerp(a, b, k) + 0.06, R * 0.96, 8, 0.009); ring(worn(iron, 0.3), b - 0.03, R * 1.12, 0.03); },
  grip(a, b, R) { post(worn(steel, 0.3), [R * 0.8, a, R * 0.8, b], 8); each(max(2, floor((b - a) / 0.05)), (i) => ring(i % 2 ? iron : worn(body, 0.3), a + 0.03 + i * 0.05, R * 1.14, 0.032)); },
  piston(a, b, R, G, fine) { const l = b - a; if (fine) return post(worn(iron, 0.3), [R * 0.8, a, R * 0.8, b], 8); post(worn(body, 0.34), [R * 0.9, a, R * 1.3, a + 0.015, R * 1.3, a + l * 0.5, R * 0.95, a + l * 0.54], 10); each(3, (i) => ring(iron, a + l * (0.1 + 0.16 * i), R * 1.42, 0.016)); both((s) => { rod(steel, [0, a + l * 0.1, s * R * 1.5, 0, a + l * 0.8, s * R * 1.5], R * 0.26, 6); box(iron, 0, a + l * 0.8, s * R * 1.1, 0.024, 0.03, R * 1.3, 0.004); }); part(0, a + l * 0.5, 0, (o, t, s, k) => { o.y = -0.02 * s - k * 0.03; }); ring(trim, a + l * 0.62, R * 1.1, 0.03); still(); post(steel, [R * 0.66, a + l * 0.5, R * 0.66, b], 10); },
};
const G0 = { form: 0, bend: 0, thick: 0, wave: 0.5, count: 0.5, grown: 0, pale: 0.5, seed: 1, turn: 0.3 }, FOOT = { blade: -0.12, lance: -0.7, maul: -0.475 };
export const foot = (like) => FOOT[like];
export function middle(M, like, y1) {
  const f = LIMB[M.hide ? M.hide + M.genes.form : M.id.slice(2)] || LIMB.rod, G = M.genes || G0, long = y1 > 0.5, R = (long ? 0.0265 : 0.031) * (1 + 0.16 * G.thick), y0 = like === 'lance' ? 0.13 : like === 'maul' ? 0.1 : 0.085; still();
  if (like === 'maul') { grip(-0.47, -0.29, 0.0185); f(-0.29, -0.1, 0.022, G, true); grip(-0.1, 0.1, 0.0185); } else if (like === 'lance') { grip(-0.13, 0.13, 0.0165); f(-0.7, -0.13, 0.02, G, true); } else grip(-0.115, 0.085, 0.0168); still();
  f(y0, y1 + 0.012, R, G, false); still(); post(worn(iron, 0.3), [R * 0.8, y0 - 0.004, R * 1.22, y0 + 0.002, R * 1.22, y0 + 0.018, R * 0.8, y0 + 0.028], 9); post(worn(iron, 0.32), [R * 0.8, y1 - 0.034, R * 1.3, y1 - 0.024, R * 1.42, y1 + 0.012, R * 1.1, y1 + 0.026, 0, y1 + 0.026], 9); ring(trim, y1 - 0.006, R * 1.46, 0.012);
}
export function bottom(L, like, y = FOOT[like]) {
  const k = { blade: 1.35, lance: 1.6, maul: 1.75 }[like] * (1 + 0.12 * max(0, L.tier)), r = 0.017; still(); post(worn(iron, 0.3), [0, y - 0.034, r * 0.95, y - 0.034, r * 1.35, y - 0.022, r * 1.35, y - 0.006, r, y], 9);
  if (L.organ === 'cap') { post(worn(steel, 0.3), [0, y - 0.075, r * 0.7, y - 0.07, r * 1.05, y - 0.05, r * 0.95, y - 0.03], 8); return; }
  if (L.organ === 'weight') { m.push().translate(0, y - 0.034 - 0.045 * k, 0).scale(0.044 * k, 0.05 * k, 0.044 * k); m.ball(1, { detail: 1, ...STONE }); m.pop(); ring(worn(iron, 0.3), y - 0.034 - 0.045 * k, 0.046 * k, 0.024 * k); rod(iron, [0, y, 0, 0, y - 0.06, 0], r * 0.7, 6); return; }
  const G = L.genes || G0, N = L.organ === 'plate' ? 4 : L.organ === 'lens' || L.organ === 'core' ? 2 : 2 + (G.count > 0.5), z = L.organ === 'plate' ? 0.012 : N > 2 ? 0.014 : 0.004; rod(iron, [0, y - 0.02, 0, 0, y - 0.03 - 0.12 * k, 0], 0.011 * k, 6);
  each(N, (i) => { m.push().translate(0, y - 0.034, 0).rotateY(i / N * TAU).translate(0, 0, z * k).rotateZ(PI).scale(k * (L.organ === 'plate' ? 0.8 : 1)); ORGAN[L.organ](); m.pop(); }); still(); void rnd; void bones; void slab; void cap; void at; void edge; void dark; void rim;
}
