// What one has built, as shapes: every piece made of the matter it was given. Wood is laid in planks, stone in blocks, metal in plates, crystal in
// panes, fibre in reeds. Frame: the plot's own, meters (craft/build.js). Runs in the worker of parts.js as well.
//   chunk({ pieces, mats, seed, bake, flat }) -> { geo, glass }        pieces of craft/build.js; a floor may have `legs`: how far down its four corners go.
//     glass: the panes of domes and tubes (domes.js), or null; with flat they are in geo
//   itemShape(tint) -> geometry      a small lump, for what rides on a belt
import { Mesher } from '../gfx/kit.js';
import { shadeIn } from './parts.js';
import { HOME } from './home.js';
import { WORKS, turning, carrying } from './machines.js';
import { drawDome, drawTube, drawLock, drawMast } from './domes.js';
import { stuff } from '../craft/tool-model.js';
import { Marked, dress, mark, matter } from '../craft/marks.js';
import { TILE, STOREY, WALL, SLAB, THICK, RISE } from '../craft/build.js';
import { isDome } from '../craft/dome.js';
import { Rng, hash3 } from '../core/hash.js';
import { INK, mix } from '../core/color.js';
import { TAU } from '../core/math.js';

const Q = Math.PI / 2;
// Plain and large: one smooth sheet to a tile, vaulted roofs, dark thin joints, cut corners, a fine line of light. The matter shows in the colour and in the grain of a sheet.
const skin = (m) => { const S = stuff(m || { kind: 'stone', tint: [0.3, 0.3, 0.3] }, INK.hull3), Q = { ...S, main: mix(S.c, INK.bone, S.up ? 0.08 : S.kind === 'crystal' ? 0.12 : 0.34), edge: mix(INK.hull1, S.dark, 0.22), line: mix(S.glow, [0.75, 0.9, 1], 0.45), sheen: { wood: 0.35, heart: 0.4, stone: 0.12, metal: 0.75, crystal: 0.95, fibre: 0.1, scrap: 0.55 }[S.kind] ?? 0.4 }; if (Q.up) { Q.sheen = Math.max(Q.sheen, Q.gloss * 0.8); mark(Q, [Q.main, Q.c, Q.dark, Q.pale, Q.edge]); } matter(S.kind, Q.main, Q.c, Q.dark, Q.pale); return Q; };
// the strips a sheet of w by h is made of, side by side without a gap: fine for wood and fibre, a few wide ones for the rest
function grain(S, w, h) { const n = { wood: 0.25, heart: 0.25, fibre: 0.125 }[S.kind], c = n ? Math.max(1, Math.round(w / n)) : Math.max(1, Math.round(w / 2)); return Array.from({ length: c }, (_, i) => [i * w / c, 0, (i + 1) * w / c, h]); }
const tone = (S, r, k = 1) => { const q = { wood: 0.16, heart: 0.16, fibre: 0.2, stone: 0.05, metal: 0.05, crystal: 0.12, scrap: 0.1 }[S.kind] ?? 0.08; return matter(S.kind, mix(S.main, S.dark, r.next() * q * k)); };
const cut = (c, H) => { const [a, b, x, y] = c, [p, q, r, s] = H; if (p >= x || r <= a || q >= y || s <= b) return [c]; return [[a, b, x, q], [a, s, x, y], [a, Math.max(b, q), p, Math.min(y, s)], [r, Math.max(b, q), x, Math.min(y, s)]].filter((v) => v[2] - v[0] > 0.02 && v[3] - v[1] > 0.02); };
// a sheet standing on y = 0 in the xy plane, its middle at x = 0, d thick; holes: [x0, y0, x1, y1, cut corner] from its lower left
function panel(b, S, w, h, d, r, holes = []) {
  let L = grain(S, w, h); for (const H of holes) L = L.flatMap((c) => cut(c, H)); const g = S.kind === 'metal' || S.kind === 'stone' || S.kind === 'scrap' ? 0.007 : 0, glass = S.kind === 'crystal';
  const at = new Map(), of = (x) => { const k = Math.round(x * 100); if (!at.has(k)) at.set(k, tone(S, r)); return at.get(k); }; for (const [x0, y0, x1, y1] of L) b.push().translate((x0 + x1) / 2 - w / 2, (y0 + y1) / 2, 0).paint(of(x0), { gloss: S.sheen, glow: glass ? 0.14 : 0 }).box(x1 - x0 - g * 2, y1 - y0, d, { center: true }).pop();
  // the corners of an opening are cut
  for (const [x0, y0, x1, y1, k] of holes) if (k) for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) { if (y <= 0.01) continue; const X = x - w / 2, A = [X, y], B = [X + sx * k, y], C = [X, y + sy * k], t = d / 2, f = sx * sy > 0; b.paint(S.main, { gloss: S.sheen }); f ? b.tri([...A, t], [...B, t], [...C, t]).tri([...A, -t], [...C, -t], [...B, -t]).quad([...B, t], [...B, -t], [...C, -t], [...C, t]) : b.tri([...A, t], [...C, t], [...B, t]).tri([...A, -t], [...B, -t], [...C, -t]).quad([...C, t], [...C, -t], [...B, -t], [...B, t]); }
}
const beam = (b, S, w, h, d, x, y, z = 0, c = S.edge, mat = { gloss: 0.5 }) => b.push().translate(x, y, z).paint(c, mat).box(w, h, d, { center: true }).pop();
const light = (b, S, w, h, d, x, y, z = 0, k = 1.15) => beam(b, S, w, h, d, x, y, z, S.line, { glow: k });
const slab = (b, S, w, h, d, x, y, z, bevel = 0.04, c = S.main, mat = { gloss: S.sheen }) => b.push().translate(x, y, z).paint(c, mat).box(w, h, d, { bevel }).pop();
// foot and head of a wall: a dark joint each, a line of light over the lower one
function trim(b, S) { beam(b, S, TILE, 0.08, 0.15, 0, 0.04); beam(b, S, TILE, 0.08, 0.15, 0, WALL - 0.04); for (const z of [-1, 1]) light(b, S, 3.7, 0.018, 0.01, 0, 0.115, z * 0.096, 0.8); for (const s of [-1, 1]) beam(b, S, 0.05, WALL, 0.17, s * 1.975, WALL / 2); }
const wall = (b, S, r, holes) => { b.push().translate(0, 0.1, 0); panel(b, S, TILE - 0.1, WALL - 0.2, 0.18, r, holes); b.pop(); trim(b, S); };
const vault = (u) => Math.sin(Math.min(1, Math.max(0, u)) * Q) * RISE;
const SHAPE = {
  floor(b, S, r, p) {
    b.push().rotateX(Q).translate(0, -TILE / 2 + 0.01, 0.06); panel(b, S, TILE - 0.02, TILE - 0.02, 0.12, r); b.pop(); beam(b, S, TILE - 0.12, 0.12, TILE - 0.12, 0, -0.18); const L = p.legs; if (!L) return;
    for (let a = 0; a < 4; a++) { b.push().rotateY(a * Q); light(b, S, 3.2, 0.02, 0.01, 0, -0.17, 1.945, 0.7); b.pop(); } for (const [i, [x, z]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) if (L[i] > SLAB) { const h = L[i] - SLAB; b.push().translate(x * 1.55, -SLAB - h, z * 1.55).paint(S.edge, { gloss: 0.5 }).lathe([[0.2, 0], [0.2, 0.08], [0.07, 0.14], [0.09, h], [0, h]], { sides: 8 }).pop(); }
  },
  wall(b, S, r) { wall(b, S, r); },
  window(b, S, r) { wall(b, S, r, [[0.3, 0.85, 3.6, 2.35, 0.34]]); beam(b, S, 3.3, 0.03, 0.24, 0, 0.94); light(b, S, 2.5, 0.016, 0.24, 0, 2.455, 0, 0.9); for (const x of [-0.55, 0.55]) beam(b, S, 0.025, 1.5, 0.05, x, 1.7); },
  door(b, S, r) { b.push().translate(0, 0.1, 0); panel(b, S, TILE - 0.1, WALL - 0.2, 0.18, r, [[1.15, 0, 2.75, 2.2, 0.32]]); b.pop(); for (const s of [-1, 1]) { beam(b, S, 1.2, 0.08, 0.15, s * 1.4, 0.04); beam(b, S, 0.05, WALL, 0.17, s * 1.975, WALL / 2); for (const z of [-1, 1]) light(b, S, 0.02, 1.86, 0.01, s * 0.87, 1.02, z * 0.095, 1.1); } beam(b, S, TILE, 0.08, 0.15, 0, WALL - 0.04); for (const z of [-1, 1]) light(b, S, 0.9, 0.02, 0.01, 0, 2.38, z * 0.095, 1.1); },
  rail(b, S) { for (const x of [-1.9, 1.9]) beam(b, S, 0.06, 1, 0.06, x, 0.5); b.push().translate(0, 0.14, 0).paint(S.main, { gloss: S.sheen, glow: S.kind === 'crystal' ? 0.14 : 0 }).box(3.6, 0.62, 0.05).pop(); beam(b, S, TILE - 0.1, 0.05, 0.1, 0, 0.99); light(b, S, 3.6, 0.014, 0.052, 0, 0.79, 0, 0.8); },
  gable(b, S, r, p) { const f = p.r & 2 ? -1 : 1, t = 0.09, n = 10, X = (u) => (u * 3.94 - 1.97) * f; b.paint(S.main, { gloss: S.sheen, glow: S.kind === 'crystal' ? 0.14 : 0 }); for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, a = X(u), c = X(v), h = vault(u) - 0.02, k = vault(v) - 0.02, F = [[a, 0, t], [c, 0, t], [c, k, t], [a, h, t]], B = [[c, 0, -t], [a, 0, -t], [a, h, -t], [c, k, -t]]; if (f > 0) b.quad(...F).quad(...B); else b.quad(F[1], F[0], F[3], F[2]).quad(B[1], B[0], B[3], B[2]); if (i === n - 1) f > 0 ? b.quad([c, 0, t], [c, 0, -t], [c, k, -t], [c, k, t]) : b.quad([c, 0, -t], [c, 0, t], [c, k, t], [c, k, -t]); } void r; for (const z of [-1, 1]) light(b, S, 1.7, 0.016, 0.01, 0.9 * f, 0.12, z * 0.095, 0.8); },
  pillar(b, S) { b.paint(S.main, { gloss: S.sheen }).lathe([[0.15, 0], [0.11, 0.14], [0.1, WALL / 2], [0.11, WALL - 0.14], [0.17, WALL], [0, WALL]], { sides: 8 }); b.paint(S.line, { glow: 1 }).push().translate(0, 0.2, 0).lathe([[0.112, 0], [0.116, 0.012], [0.112, 0.024]], { sides: 8 }).pop(); },
  stairs(b, S) { const n = 11; for (let i = 0; i < n; i++) { const y = (i + 1) * STOREY / n, z = -2 + (i + 0.5) * TILE / n; slab(b, S, 2.2, 0.07, TILE / n - 0.03, 0, y - 0.07, z, 0.015); light(b, S, 1.7, 0.012, 0.008, 0, y - 0.045, z - TILE / n / 2 + 0.012, 0.7); } const a = Math.atan2(STOREY, TILE), l = Math.hypot(STOREY, TILE) - 0.2; b.push().translate(0, STOREY / 2 - 0.22, 0).rotateX(-a).paint(S.edge, { gloss: 0.5 }).box(0.34, 0.16, l, { center: true, bevel: 0.03 }).pop(); },
  // a quarter of a vault: two of them back to back are one smooth arch
  roof(b, S) { const c = matter(S.kind, mix(S.main, S.edge, 0.22)), n = 10, o = 0.13, x = TILE / 2 - 0.004, P = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [vault(u), -2 + u * TILE]; }), up = P.map(([y, z]) => [[-x, y + 0.03, z], [x, y + 0.03, z]]), dn = P.map(([y, z]) => [[-x, y + 0.03 - o, z + 0.02], [x, y + 0.03 - o, z + 0.02]]); up[0] = up[0].map(([a, y, z]) => [a, y - 0.05, z - 0.14]); dn[0] = dn[0].map(([a, y, z]) => [a, y - 0.03, z - 0.14]); for (let i = 0; i < n; i++) { b.paint(c, { gloss: S.sheen, glow: S.kind === 'crystal' ? 0.12 : 0 }).quad(up[i][0], up[i + 1][0], up[i + 1][1], up[i][1]); b.paint(mix(S.main, S.edge, 0.5), { gloss: 0.2 }).quad(dn[i][1], dn[i + 1][1], dn[i + 1][0], dn[i][0]); b.paint(S.edge, { gloss: 0.4 }).quad(dn[i][0], dn[i + 1][0], up[i + 1][0], up[i][0]).quad(up[i][1], up[i + 1][1], dn[i + 1][1], dn[i][1]); } b.paint(S.edge).quad(dn[0][1], dn[0][0], up[0][0], up[0][1]).quad(up[n][1], up[n][0], dn[n][0], dn[n][1]); light(b, S, 3.5, 0.02, 0.012, 0, -0.075, -2.146, 1); },
  // over the outer corner of a house: up from two sides to the one corner where +x and +z meet
  // over the outer corner of a house: up from two sides to the one corner where +x and +z meet
  corner(b, S) { const c = matter(S.kind, mix(S.main, S.edge, 0.22)), n = 8, o = 0.13, at = (i, j) => { const u = i / n, v = j / n; return [-2 + u * TILE - (i ? 0 : 0.14), vault(Math.min(u, v)) + 0.03, -2 + v * TILE - (j ? 0 : 0.14)]; }, dn = ([x, y, z]) => [x, y - o, z]; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const A = at(i, j), B = at(i, j + 1), C = at(i + 1, j + 1), D = at(i + 1, j); b.paint(c, { gloss: S.sheen }).tri(A, B, C).tri(A, C, D); b.paint(mix(S.main, S.edge, 0.5), { gloss: 0.2 }).tri(dn(A), dn(C), dn(B)).tri(dn(A), dn(D), dn(C)); if (!i) b.paint(S.edge).quad(dn(A), dn(B), B, A); if (!j) b.paint(S.edge).quad(dn(D), dn(A), A, D); } },
  mast(b, S, r, p) { drawMast(b, S, p.plain); },
  // ---- furniture (home.js)
  ...HOME,
  // ---- machines (machines.js). What turns on them is drawn apart (game/build.js)
  ...WORKS,
  belt(b, S, r, p) { const dx = p.B.x - p.A.x, dz = p.B.z - p.A.z, w = Math.hypot(dx, dz) || 1, y0 = p.A.y + 0.66, y1 = p.B.y + 0.66, W = Math.max(0.2, w - 1.4), up = Math.atan2(y1 - y0, W), L = Math.hypot(W, y1 - y0); b.push().translate(p.A.x + dx / w * 0.7, y0, p.A.z + dz / w * 0.7).rotateY(Math.atan2(dx, dz)).rotateX(-up); carrying(b, S, L, up, (p.feet || []).map(([t, d]) => [Math.min(1, Math.max(0, (t * w - 0.7) / W)) * L, d + 0.08])); b.pop(); },
};

export function draw(b, p, mats, seed = 1, g = b) {
  const S = skin(mats[p.m]), from = b.seg.length, r = new Rng(hash3(seed, (p.i ?? p.n ?? 0) * 7 + (p.k ?? 0) * 31, (p.j ?? 0) * 13 + (p.r & 1)), p.t); b.push(); if (p.t === 'belt') { SHAPE.belt(b, S, r, p); b.pop(); if (S.up) dress(b, from, 500); return; } const round = p.t === 'tube' ? drawTube : p.t === 'lock' ? drawLock : isDome(p) ? drawDome : null; if (round) { round(b, g, S, p, { mats, skin: (i) => skin(mats[i]) }); b.pop(); return; }
  if (p.x !== undefined) b.translate(p.x, p.y, p.z).rotateY(p.r * Math.PI / 180); else { const y = p.k * STOREY; if (p.t === 'pillar') b.translate(p.i * TILE - 2, y, p.j * TILE - 2); else if (p.t === 'floor') b.translate(p.i * TILE, y, p.j * TILE); else if (p.t === 'stairs' || p.t === 'roof' || p.t === 'corner') b.translate(p.i * TILE, y, p.j * TILE).rotateY(p.r * Q); else if (p.r & 1) b.translate(p.i * TILE - 2, y, p.j * TILE).rotateY(-Q); else b.translate(p.i * TILE, y, p.j * TILE - 2); }
  SHAPE[p.t](b, S, r, p); b.pop(); if (S.up) dress(b, from, 1400);
}
export function chunk({ pieces, mats, seed = 1, bake = true, flat = false }) { const b = new Marked(), g = flat ? b : new Mesher(); for (const p of pieces) draw(b, p, mats, seed, g); if (bake && b.count) shadeIn(b, null, 1); return { geo: b.build({ crease: 30 }), glass: !flat && g.count ? g.build({ crease: 30 }) : null }; }
export function rotor(t, mat) { const b = new Marked(); turning(t, b, skin(mat)); return dress(b, 0, 450).build({ crease: 30 }); }
export function itemShape(it) { const b = new Marked(), S = stuff(it, INK.hull3), r = new Rng((it.root ?? it.seed ?? it.species ?? 5) >>> 0, 'lump'); if (S.kind === 'wood' || S.kind === 'heart') b.push().rotateX(Q).paint(S.c, { gloss: 0.1 }).lathe([[0, -0.17], [0.09, -0.17], [0.09, 0.17], [0, 0.17]], { sides: 8 }).pop(); else b.paint(S.c, { gloss: S.gloss, glow: S.lit ? 0.3 : 0 }).ball(0.13, { detail: 1, warp: (p) => 0.8 + 0.35 * Math.abs(Math.sin(p[0] * 3 + r.a) * Math.cos(p[2] * 4 + p[1] * 3)) }); return dress(b).build({ crease: 20 }); }
