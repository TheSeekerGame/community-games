// The shape of Root Halls: a tree upside down. One hollow trunk, a shaft, and hollow roots that fork and grow thinner away from it. The way in is one of the thin ones.
// How thick a root is follows from what hangs on it (thick), so wherever two meet the wider one leads to the trunk: always, not mostly (dev/roots.test.mjs).
//   fork     a long walk from root to wider root; one comes out in the lower part of the trunk        trunk    soon there, high up in it, and all of the ledge below one        rootlet    a small one: the shaft of a young shoot
//   carve[name](c) -> { end, full, treasure, pith, centre, roots [{ way, to, load }], entry }      reshape(plan, N) -> (x, y, z, D, n1, n2) => D      paint(plan, hues, N) -> (x, y, z, up, c) => c      see ../README.md
import { clamp, lerp, smooth, TAU } from '../../../core/math.js';
import { mix, scale } from '../../../core/color.js';

const POWER = 2.2, SLOPE = 0.31, thick = (load) => Math.min(5.3, 1.95 * load ** (1 / POWER)), tall = (r) => Math.max(3.3, r * 1.55), near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// c with the hands for roots. A piece of root is { way, to: the next one toward the trunk, own: what hangs on this piece alone }
function hands(c) {
  const { r, ways, rooms } = c, roots = [], P = (x, y, z) => ({ x, y, z });
  const fits = (a, b, w, skip) => { if (Math.hypot(b.x, b.z) > c.reach || b.y < c.deepest - 0.01) return false; for (const t of [0.35, 0.7, 1]) if (!c.over(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), w * 0.9, tall(w))) return false; return c.clear(a, b, w, skip); };
  const piece = (a, b, to, own, more) => { const w = 1.95; c.way(a, b, w, tall(w), more); const o = { way: ways[ways.length - 1], to, own }; roots.push(o); return o; };
  // a root that goes off from `from`, which is `off` meters wide there, and carries `load` tips at most. -> how many it has got, or 0
  function limb(from, a, load, to, skip, off = 0, tries = 9) {
    const own = 0.16, w = thick(load + own * 2.5); for (let n = 0; n < tries; n++) {
      const h = a + (r.next() - 0.5) * (0.24 + n * 0.16), long = lerp(9, 15, Math.min(1, load / 3)) * r.range(0.85, 1.2) * (n > 5 ? 0.8 : 1) + (off ? 1.5 : 1) * w * 0.6, bend = r.sign() * r.range(0.12, 0.34), l1 = long * r.range(0.45, 0.55), s = r.range(-0.03, 0.17), y = (d) => Math.max(c.deepest, from.y - d * s);
      const p0 = P(from.x + Math.sin(h) * off, from.y, from.z + Math.cos(h) * off), p1 = P(p0.x + Math.sin(h) * l1, y(l1), p0.z + Math.cos(h) * l1), p2 = P(p1.x + Math.sin(h + bend) * (long - l1), y(long), p1.z + Math.cos(h + bend) * (long - l1));
      if (!fits(p0, p1, w, [from, ...skip]) || !fits(p1, p2, w, [p1, from])) continue;
      const A = piece(from, p1, to, own, off ? { t0: off * 0.96 / (off + l1), t1: 1 } : undefined), B = piece(p1, p2, A, own), kids = []; let got = 0;
      if (load >= 2) { const big = Math.ceil(load * r.range(0.5, 0.7)), side = r.sign(), L = [[Math.min(big, load - 1), 0.42], [load - Math.min(big, load - 1), -0.78]]; for (const [m, turn] of L) { const k = limb(p2, h + bend + side * turn * r.range(0.85, 1.2), m, B, [p1]) || (m > 1 && limb(p2, h + bend + side * turn * 1.2, 1, B, [p1])); if (k) kids.push(k); got += k || 0; } }
      if (!got) { B.own += 1; const q = Object.assign(p2, { r: r.range(3.1, 3.9), h: r.range(3.6, 4.4), k: 'pocket', a: h + bend, up: from, lobes: [], flat: 0.7, rough: 0.7 }); rooms.push(q); got = 1; } return got;
    } return 0;
  }
  // now that all of it hangs there: how thick each piece is
  const weigh = () => { for (const o of roots) o.load = 0; for (const o of roots) for (let q = o; q; q = q.to) q.load += o.own; for (const o of roots) { o.way.r = thick(o.load); o.way.h = tall(o.way.r); } };
  return { P, fits, piece, limb, weigh, roots };
}
// joints: how many roots the way in meets before the trunk; far: how long that way is; high: how far over the floor one comes out, at least; sink: how steeply it goes down
function tree(c, { joints, far, high, sink, wide, want, least, loads, sides }) {
  const { r, first, rooms, ways } = c, K = hands(c), bad = { end: first, full: false };
  for (let n = 0; n < 40; n++) {
    const u = n / 39, R = lerp(...wide, u) * r.range(0.98, 1.03), ledge = high > 0, rl = ledge ? R - 1.9 : 0, a = (first.a || 0) + (r.next() - 0.5) * (1.3 + n * 0.12), L = r.range(...far) * (1 - u * 0.25) + first.r * 0.8, d = L + R, x = first.x + Math.sin(a) * d, z = first.z + Math.cos(a) * d; if (Math.hypot(x, z) > c.reach - R || z - R < 13) continue;
    let top = 1e9; for (let i = 0; i < 17; i++) { const t = i / 8 * TAU, q = i === 16 ? 0 : R * (i & 8 ? 0.95 : 0.5); top = Math.min(top, c.H(x + Math.sin(t) * q, z + Math.cos(t) * q)); } top -= 5;
    const F0 = Math.max(c.deepest, top - r.range(...want)), length = L + (ledge ? 0 : R); let ye = first.y - length * sink; const F = ledge ? F0 : Math.max(F0, ye), h = top - F; if (ledge) ye = clamp(ye, F + high, F + h - 9); else ye = F; if (h < lerp(...least, u) || Math.abs(first.y - ye) / (length - first.r) > 0.3 || !c.clear(K.P(x, F, z), K.P(x, F, z), R, [])) continue;
    // the way in, from the first room to the wall of the trunk (or to the middle of its floor), in a slow bend
    const hall = { x, y: F, z, r: R, h, k: 'hall', a, up: null, lobes: [], shaft: true, rough: 0.4, flat: 0.7 }, t0 = Math.atan2(first.x - x, first.z - z), E = ledge ? K.P(x + Math.sin(t0) * rl, ye, z + Math.cos(t0) * rl) : hall, off = r.sign(), pts = [first]; let carry = 1.35, ok = true; const len = near(first, E), X = (E.x - first.x) / len, Z = (E.z - first.z) / len, plan = [];
    for (let i = 1; i <= joints; i++) { const t = i / (joints + (ledge ? 0.7 : 1.6)), s = off * (i & 1 ? 1 : -1) * r.range(1.5, 4.2); pts.push(K.P(first.x + X * len * t + Z * s, lerp(first.y, ye, clamp((len * t - first.r * 0.85) / (len - first.r * 0.85 - (ledge ? 0 : R)), 0, 1)), first.z + Z * len * t - X * s)); } pts.push(E);
    for (let i = 1; i < pts.length && ok; i++) { plan.push(carry += 0.3); ok = K.fits(pts[i - 1], !ledge && i === pts.length - 1 ? K.P(x + Math.sin(t0) * R * 0.9, F, z + Math.cos(t0) * R * 0.9) : pts[i], thick(carry), [pts[i - 1], pts[i]]); carry += sides[i - 1] || 0; } if (!ok) continue;
    rooms.push(hall); const main = []; for (let i = 1; i < pts.length; i++) { const l = near(pts[i - 1], pts[i]); main.push(K.piece(pts[i - 1], pts[i], null, i === 1 ? 1.65 : 0.3, i === 1 ? { t0: first.r * 0.85 / l, t1: 1 } : !ledge && i === pts.length - 1 ? { t0: 0, t1: 1 - R * 0.95 / l } : undefined)); } for (let i = 1; i < main.length; i++) main[i - 1].to = main[i];
    // the ledge, down along the wall
    const s = r.sign(), down = ye - F, arc = ledge ? down / SLOPE / rl : 0, m = Math.max(1, Math.ceil(arc * rl / 4.5)), steps = [E]; if (ledge) { for (let i = 1; i <= m; i++) { const t = t0 + s * arc * i / m, q = K.P(x + Math.sin(t) * rl, ye - down * i / m, z + Math.cos(t) * rl); c.way(steps[i - 1], q, 2.3, 4.4, { ledge: true }); steps.push(q); } c.way(steps[m], hall, 2.1, 3.6, {}); }
    // the other great roots, from the floor of the trunk: not where the ledge comes down in front of them
    const free = (f, w) => { f = ((f % TAU) + TAU) % TAU; if (!ledge) return Math.min(f, TAU - f) > 0.95; for (let q = f; q < arc + 0.45; q += TAU) if (down * (1 - q / arc) < tall(w) + 4.6) return false; return down > tall(w) + 5.5 || TAU - f > 0.62; };
    const used = []; let great = 0, tips = 0; for (const load of loads) for (let t = 0, f = r.next() * TAU; t < 26; t++, f += 0.243) { const w = thick(load + 0.4), gap = (w + 6.5) / R; if (!free(f, w) || used.some(([g, v]) => { const q = Math.abs(((f - g) % TAU + TAU + Math.PI) % TAU - Math.PI); return q < Math.max(gap, v); })) continue; const k = K.limb(hall, t0 + s * f, load, null, steps, R, 3); if (k) { used.push([f, gap]); great++; tips += k; break; } }
    // and those that meet the way in: they point back, as the arms of a Y do
    let met = 0; for (let i = 1; i <= joints; i++) { const q = pts[i], to = Math.atan2(pts[i + 1].x - q.x, pts[i + 1].z - q.z), e = off * (i & 1 ? 1 : -1); for (const g of [e, -e]) { const k = K.limb(q, to + g * r.range(1.75, 2.3), sides[i - 1], main[i], [], 0, 12) || (sides[i - 1] > 1 && K.limb(q, to + g * 2, 1, main[i], [], 0, 8)); if (k) { met++; tips += k; break; } } }
    K.weigh(); for (const w of ways) if (w.b === hall && K.roots.some((o) => o.way === w)) w.h = Math.min(w.h, h * 0.6);
    // the tip farthest from the day is a little wider: there lies what is worth the walk
    const walk = (q) => { let l = 0; for (let k = 0, at = q; k < 40; k++) { const w = ways.find((o) => o.b === at); if (!w) break; l += near(w.a, w.b); at = w.a; } return l; }; let end = hall; for (const q of rooms) if (q.k === 'pocket' && (end === hall || walk(q) > walk(end))) end = q; if (end !== hall) { const w = 5.4; end.k = 'nest'; if (c.over(end.x, end.y, end.z, w, 5.4) && c.clear(end, end, w, [end])) { end.r = w; end.h = 5.2; } }
    return { end, pith: { x, z }, centre: { x, y: F, z, R: ledge ? R * 0.33 : 2.5 }, treasure: end === hall ? undefined : { x: end.x, y: end.y, z: end.z }, roots: K.roots, entry: { x: E.x, y: ye, z: E.z, arc: s * arc, t0 }, full: great >= Math.min(2, loads.length) && met >= Math.min(joints, 1) && tips >= (joints > 0 && ledge ? 4 : 2) };
  } return bad;
}
export const carve = {
  fork: (c) => tree(c, { joints: 3, far: [52, 66], high: 6.5, sink: 0.2, wide: [15.2, 13.7], want: [29, 33], least: [23, 14], loads: [3, 2, 2], sides: [1, 2, 3] }),
  trunk: (c) => tree(c, { joints: 1, far: [19, 27], high: 9, sink: 0.12, wide: [15.6, 13.7], want: [29, 33], least: [25, 15], loads: [4, 3, 2, 2], sides: [2] }),
  rootlet: (c) => tree(c, { joints: 1, far: [12, 17], high: 0, sink: 0.16, wide: [8.4, 6.2], want: [13, 17], least: [11, 7], loads: [2, 1, 1], sides: [1] }),
};

// ---- the last word on the rock
// The hollow trunk is grooved from top to bottom, as rotten wood is, and closes toward the top. Round its foot the wall draws back between the roots
const turn = (x, z) => Math.atan2(x, z);
export function reshape(plan, N) {
  const q = plan.hall; if (!q.shaft) return null; const R = q.r, F = q.y, k = Math.round(R * 1.55), e = plan.entry, v0 = Math.max(0.6, (e.y - F + 9) / q.h);
  return (x, y, z, D, n1, n2) => {
    const X = x - q.x, Z = z - q.z, u = Math.hypot(X, Z); if (u > R + 3.5 || u < R * 0.3 || y < F - 1 || y > F + q.h + 2) return D; const v = (y - F) / q.h, a = turn(X, Z), w = a * k * 0.5 + N.n(X / 9 + 3, y / 19, Z / 9) * 1.4, groove = Math.abs(Math.sin(w)), close = 1 - 0.5 * smooth(v0, 1, v);
    const wall = R * close + groove * 1.6 - 0.5 + n2 * 0.12 - u; if (v > v0) return Math.min(D, wall); return y > F + 0.4 && v < 0.97 && u > R * 0.8 ? Math.max(D, Math.min(wall, y - F - 0.2)) : D;
  };
}
// ash on whatever faces up, the years in groups of paler and darker, and one black year, the same in every root: whoever meets it again knows how far the heart is
export function paint(plan, hues, N) {
  const { x: X, z: Z } = plan.pith, burnt = plan.hall.r + 13.5, coal = scale(hues.wall, 0.22), pale = hues.wall2, warm = mix(hues.wall, [0.36, 0.25, 0.16], 0.5), q = plan.hall;
  return (x, y, z, up, c) => {
    const u = Math.hypot(x - X, z - Z) + N.n(x / 6.3, y / 5.2, z / 6.3) * 0.58, g = 0.5 + 0.5 * Math.sin(u * 0.44 + 1), ash = smooth(0.35, 0.8, up); let o = mix(c, mix(warm, pale, g), 0.62); if (Math.hypot(x - q.x, z - q.z) < q.r + 2.5) o = mix(o, hues.floor, 0.18 * smooth(q.h * 0.2, q.h, y - q.y));
    if (up < -0.3 && y > q.y + q.h * 0.86 && Math.hypot(x - q.x, z - q.z) < q.r * 0.52) return coal;      // behind the opening: decor.js draws the light in it
    const b = smooth(1.5, 0.5, Math.abs(u - burnt)); o = mix(o, coal, b * 0.85); return mix(o, hues.floor, ash * (0.8 - 0.35 * b));
  };
}
export { thick };
