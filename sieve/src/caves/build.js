// One cave, made whole: how far it is to the nearest rock at every point (a grid of whole numbers, which the feet and the eye ask too, so that
// what one sees is what one walks on), the way back to daylight from everywhere, the skin over it, and what stands and hangs in it. Runs in worker.js.
//
//   buildCave(world, site) -> null | { site, plan (what the game needs of it), grid, way, land, chunks, decor, spots, stars, solids, stand (what stands round the mouth: mouth.js) }
//     grid { x0 y0 z0 nx ny nz s, d: Int16Array }     air is above 0, in 1/FINE m      way: the same at STEP times the size: meters to the open sky, on foot
//     land { x0 z0 nx nz s, h }    the ground above it          chunks [{ at, r, pos, nor, col, lit, index }]     spots: where things can stand, by kind
import { Terra } from '../planet/terrain.js';
import { Builder } from '../planet/build.js';
import { Noise } from '../core/noise.js';
import { mix } from '../core/color.js';
import { hash2, unit } from '../core/hash.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { planOf, frameOf, ZONE, ZONE_Z } from './plan.js';
import { decorOf, furnish } from './decor.js';
import { caveOf, partsOf } from './families.js';
import { huesOf } from './species.js';
import { standOf } from './mouth.js';
import { axisOf, roomAt, wayAt, insideAt, builtAt } from './deep.js';

export const S = 0.65, FINE = 2000, STEP = 2, B = 8, CH = 16, RIM = 2.6;      // size of a cell; how fine a distance is kept; blocks worked out at once; cells to a piece of skin; how far the skin goes on under the ground outside
const smax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)); return Math.max(a, b) + h * h / (4 * k); }, smin = (a, b, k) => -smax(-a, -b, k);

export function buildCave(world, site) {
  const T = new Terra(world), plan = planOf(site, T); if (!plan) return null; const row = plan.family ? caveOf(world, site) : null; const fr = frameOf(site, T.R), F = fieldOf(world, site, plan, T, fr), way = wayOf(F, plan), hues = huesOf(world, plan), D = row ? furnish(world, site, plan, F, way, hues, row) : decorOf(world, site, plan, F, way, hues), chunks = skin(world, plan, F, way, fr, D.glows, hues, D.keys), stand = standOf(world, site, plan, T, hues);
  const { rooms, ways, lip, mood, hall, end, first, kind } = plan, pt = (q) => ({ x: q.x, y: q.y, z: q.z, r: q.r, h: q.h, k: q.k });
  return { site, glows: D.glows, plan: { kind, mood, rock: plan.rock, ...(plan.deep ? { thick: plan.deep.air.thick } : {}), lip, hall: pt(hall), end: pt(end), first: pt(first), rooms: rooms.map(pt), ways: ways.map((w) => ({ a: pt(w.a), b: pt(w.b), r: w.r, h: w.h, loop: !!w.loop })), ...(row ? { family: plan.family, liquids: plan.liquids, zones: plan.zones, treasure: plan.treasure, beam: plan.beam || null, pith: plan.pith, own: plan.own } : null) }, grid: F.grid, way, land: F.land, chunks, decor: D.decor, spots: D.spots, stars: D.stars, lakes: D.lakes, centre: D.centre, heart: D.heart, lashes: D.lashes, solids: [...D.solids, ...stand.solids], stand: { geo: stand.geo, buds: stand.buds }, hues };
}

// how the stone breaks here: every world has its own way (kinds.js ROCKS)
function broken(rock, x, y, z, n1, n2, hx = 0, hz = 0) {
  switch (rock) {
    case 'packed': return n1 * 0.42 + Math.max(-0.35, Math.min(0.35, Math.sin(y * 1.15 + n1 * 0.5) * 1.4)) * 0.42;      // flat layers of something fine, pressed hard
    case 'rings': { let q = Math.hypot(x - hx, z - hz) * 1.9 + n1 * 0.85; q += Math.sin(q * 0.31) * 0.9; return n1 * 0.35 + Math.abs(Math.sin(q)) * 0.62 - 0.36 + Math.sin(q * 0.23 + 1) * 0.3; }      // the years of a tree, all of them round the same place (plan.pith): good years are wide, lean ones narrow, and the hard end of each stands out as a rib
    case 'ice': { const a = Math.sin(x * 0.62 + n1 * 1.7) * Math.sin(y * 0.55 + 2) * Math.sin(z * 0.62 - n1 * 1.7); return n1 * 0.75 + Math.abs(a) * 1.5 - 0.45; }      // wide smooth hollows with an edge between two
    case 'shelf': return n1 * 0.9 + n2 * 0.2 + Math.max(-0.5, Math.min(0.5, Math.sin(y * 1.55 + n1 * 1.6) * 1.6)) * 1.1;
    case 'smooth': return n1 * 0.95 + n2 * 0.06;
    case 'cells': return n1 * 0.6 + Math.abs(Math.sin(x * 0.8 + n1 * 2) * Math.sin(y * 0.8 + 1) * Math.sin(z * 0.8 - n1 * 2)) * 2.1 - 0.7;
    case 'columns': { const j = Math.round(z / 1.35), i = Math.round(x / 1.55 + (j & 1) * 0.5); return n1 * 0.8 + (unit(hash2(i, j)) - 0.5) * 1.9; }
    default: return n1 * 0.75 + n2 * 0.2 + Math.sin(y * 1.5 + x * 0.75 + z * 0.3 + n1 * 4.5) * 0.62;
  }
}
// rooms of other forms: box { w, d half its width and depth, yaw } with flat faces, egg, round. flat 0..1: how even the floor is (0 a table). bowl { r, flat, depth }: a hollow in the floor, level from `flat` meters of its middle
function room(q, x, y, z, out, bump) {
  const X = x - q.x, Z = z - q.z, u = Math.hypot(X, Z); let over = y - q.y, wall; if (q.bowl) over += q.bowl.depth * smooth(q.bowl.r, q.bowl.flat, u);
  const f = over - bump * (q.flat ?? 1.3);
  if (q.shape === 'box') { const c = Math.cos(q.yaw || 0), s = Math.sin(q.yaw || 0); wall = Math.min(q.w - Math.abs(X * c - Z * s), q.d - Math.abs(X * s + Z * c), q.h - (y - q.y)) + out * (q.rough ?? 0.5); return smin(wall, f, 0.25); }
  if (q.shape === 'egg') { wall = (1 - Math.hypot(u / q.r, (y - q.y - q.h * 0.42) / (q.h * 0.58))) * Math.min(q.r, q.h * 0.58) + out * (q.rough ?? 0.8); return smin(wall, f - q.r * 0.22 * (u / q.r) ** 2, 0.8); }
  wall = q.shaft ? Math.min(q.r - u, (q.h - over) * 0.8) + out * (q.rough ?? 1.1) : (1 - Math.hypot(u / q.r, (y - q.y - q.h * 0.36) / (q.h * 0.64))) * Math.min(q.r, q.h * 0.64) + out * (q.rough ?? 1.25); if (q.bowl && y < q.y + 1) wall = Math.max(wall, Math.min(3, q.bowl.r - u + 1)); return smin(wall, f, 0.8);
}
export function fieldOf(world, site, plan, T, fr) {
  const N = new Noise(site.seed), { rooms, ways, pillars, rocks, lip, raise, lift, fall, mood, rock, beams } = plan, row = plan.family ? caveOf(world, site) : null, kin = row && partsOf(row), pith = plan.pith || plan.hall, shape = kin?.reshape?.(plan, N) || null, flat = row ? row.floor.bump : 1, bowls = rooms.filter((q) => q.bowl); let x0 = -ZONE - 4, x1 = ZONE + 4, y0 = 1e9, y1 = 0, z0 = ZONE_Z - ZONE - 4, z1 = ZONE_Z + ZONE + 4;
  const blobs = []; for (const q of rooms) { blobs.push(q); for (const l of q.lobes) blobs.push({ x: l.x, z: l.z, y: q.y, r: l.r, h: l.h, hill: q.hill }); } for (const q of blobs) { const r = q.far || q.r; x0 = Math.min(x0, q.x - r - 4); x1 = Math.max(x1, q.x + r + 4); z0 = Math.min(z0, q.z - r - 4); z1 = Math.max(z1, q.z + r + 4); y0 = Math.min(y0, q.y - (q.hill ? 5 : 3.5) - (q.bowl?.depth || 0)); y1 = Math.max(y1, q.y + q.h + (q.r > 20 ? 6 : 4)); }
  const nx = Math.ceil((x1 - x0) / S / B) * B + 1, nz = Math.ceil((z1 - z0) / S / B) * B + 1;
  // the ground: roughly everywhere, finely about the mouth
  const LS = S * 4, lx = Math.ceil(nx / 4) + 2, lz = Math.ceil(nz / 4) + 2, h = new Float32Array(lx * lz), d = [0, 0, 0]; for (let j = 0; j < lz; j++) for (let i = 0; i < lx; i++) h[j * lx + i] = T.alt(fr.dir(x0 + i * LS, z0 + j * LS, d)) - site.alt; const land = { x0, z0, nx: lx, nz: lz, s: LS, h };
  const inZone = (x, z) => Math.hypot(x, z - ZONE_Z) < ZONE + RIM + 1.5, near = new Float32Array(nx * nz).fill(NaN); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + k * S; if (inZone(x, z)) { near[k * nx + i] = T.alt(fr.dir(x, z, d)) - site.alt + raise * lift(x, z); y1 = Math.max(y1, near[k * nx + i] + 2.5); y0 = Math.min(y0, near[k * nx + i] - 2); } }
  for (const o of rocks) y1 = Math.max(y1, o.y + o.ry + 1.5); const ny = Math.ceil((y1 - y0) / S / B) * B + 1, G = new Float32Array(nx * ny * nz).fill(-8), under = (x, z) => { const u = clamp((x - x0) / LS, 0, lx - 1.01), v = clamp((z - z0) / LS, 0, lz - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * lx + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + lx] * (1 - a) + h[k + lx + 1] * a) * b; };
  // every shape and the box it is in
  const box = (o, ax, bx, ay, by, az, bz, m) => { o.b = [ax - m, bx + m, ay - m, by + m, az - m, bz + m]; return o; }, shapes = [...ways.map((w) => box({ w }, Math.min(w.a.x, w.b.x) - w.r, Math.max(w.a.x, w.b.x) + w.r, Math.min(w.a.y, w.b.y) - (w.solid ? 60 : 0), Math.max(w.a.y, w.b.y) + w.h, Math.min(w.a.z, w.b.z) - w.r, Math.max(w.a.z, w.b.z) + w.r, 2.6)), ...blobs.map((q) => box({ q }, q.x - (q.far || q.r), q.x + (q.far || q.r), q.y - (q.bowl?.depth || 0), q.y + q.h, q.z - (q.far || q.r), q.z + (q.far || q.r), q.r > 20 ? 5 : 2.6))], arches = beams.map((o) => ({ ...o, dx: o.b.x - o.a.x, dy: o.b.y - o.a.y, dz: o.b.z - o.a.z }));
  const Dp = plan.deep, ax = Dp ? axisOf(Dp, site) : 0, A_ = { s: Math.sin(ax), c: Math.cos(ax) }, stood = Dp ? [Dp.inner, Dp.over].filter(Boolean) : [];
  const rough = row ? row.rock.rough : Dp ? Dp.hall.rough : mood === 'glass' ? 0.8 : mood === 'drops' ? 1.15 : 1, ledge = mood === 'ribs' ? 0.42 : mood === 'drops' ? 0.12 : 0.24, live = [];
  const at = (x, y, z, L, hg, zone) => {
    let D = -8, core = -8, ramp = 99, wall_ = 99, pool = false; for (const q of bowls) if (Math.hypot(x - q.x, z - q.z) < q.bowl.r && y < q.y + q.h && y > q.y - q.bowl.depth - 4) pool = true; const n1 = N.n(x / 6.3, y / 5.2, z / 6.3), n2 = N.n(x / 2.4 + 9, y / 2.1, z / 2.4), bump = N.n(x / 4.6, 31, z / 4.6) * 0.24 + N.n(x / 1.9, 57, z / 1.9) * 0.08 * flat, out = rock === 'worn' ? (n1 * 1.05 + n2 * 0.38) * rough + Math.sin(y * 2.5 + n1 * 3) * ledge : Dp ? builtAt(Dp.built, x, y, z, n1, n2) * rough : broken(rock, x, y, z, n1, n2, pith.x, pith.z) * rough;
    for (const s of L) {
      if (s.w) {
        const { a, b, r, h: hh, mouth } = s.w, dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1), q = Math.hypot(x - a.x - dx * t, z - a.z - dz * t), f = lerp(a.y, b.y, s.w.t1 === undefined ? t : clamp((t - s.w.t0) / Math.max(0.01, s.w.t1 - s.w.t0), 0, 1)), over = y - f, e = Math.hypot(q / r, (over - hh * 0.4) / (hh * 0.6)), k = mouth ? 0.35 : 0.85, wall = s.w.box ? Math.min(r - q, hh - over) + out * k * 0.5 : (Dp && !mouth ? wayAt(Dp, r, hh, q, over) : (1 - e) * Math.min(r, hh * 0.6) * 1.05) + out * k;
        D = smax(D, smin(wall, over - bump, 0.6), 1.1); const c = Math.min(1.25 - q, 2.6 - over); if (c > core - 1 && c > -2) core = Math.max(core, Math.min(c, over - bump)); if (pool) continue; if (over > -4) ramp = Math.min(ramp, over - bump + Math.max(0, q - r * 0.75) * 1.3); else if (s.w.solid) wall_ = Math.min(wall_, over + n2 * 0.6 + Math.max(0, q - r * 0.75) * 1.3);      // the way lies on rock, also where a deeper room comes under it
      } else if (s.q.shape || s.q.bowl || s.q.flat !== undefined) { const v = room(s.q, x, y, z, out, bump); D = smax(D, v, 1.1); } else { const q = s.q, u = Math.hypot(x - q.x, z - q.z), over = y - q.y - (q.hill ? N.n(x / 13, 90, z / 13) * q.hill * 1.5 : 0), e = Math.hypot(u / q.r, (over - q.h * 0.36) / (q.h * 0.64)), wall = Dp && !q.shaft ? roomAt(Dp, q, A_, x - q.x, z - q.z, over) + out * 1.2 : q.shaft ? Math.min(q.r - u, (q.h - over) * 0.8) + out * 1.1 : (1 - e) * Math.min(q.r, q.h * 0.64) + out * 1.25 + (q.r > 20 ? N.n(x / 21, y / 16 + 7, z / 21) * 3.4 : 0); let R = smin(wall, over - bump * 1.3, 0.8); if (Dp && R > -1.5 && q.r > 6.5 && !q.run) for (const S_ of stood) R = smin(R, Math.max(insideAt(S_, q, A_, x, z, x - q.x, z - q.z, over, wall, n1, Dp.bend), plan.heart && q === plan.hall && S_.what !== 'steps' ? plan.heart.R * 0.9 + 1.4 - u : -9) + n2 * 0.18 * rough, 0.5); D = smax(D, R, Dp ? 0.7 : 1.3); }
    }
    for (const p of pillars) { const u = Math.hypot(x - p.x, z - p.z); if (u > p.r + 5 || y < p.y - 3 || y > p.y + p.h + 3) continue; const v = clamp((y - p.y) / p.h, 0, 1), w = p.whole ? p.r * (0.62 + 1.7 * (v - 0.42) ** 2 * (v < 0.42 ? 2 : 1.6)) : p.r * 1.25 * (1 - clamp((y - p.y) / p.top, 0, 1.4)); D = smin(D, u - w - n2 * 0.22 - Math.sin(y * 3.1 + p.x) * 0.06, 0.9); }
    if (D > -3) for (const o of arches) { const t = clamp(((x - o.a.x) * o.dx + (y - o.a.y) * o.dy + (z - o.a.z) * o.dz) / (o.dx * o.dx + o.dy * o.dy + o.dz * o.dz), 0, 1), q = Math.hypot(x - o.a.x - o.dx * t, y - o.a.y - o.dy * t, z - o.a.z - o.dz * t) - o.r * (1 + 0.9 * (2 * t - 1) ** 4); if (q < 6) D = smin(D, q + n1 * 0.7 + n2 * 0.25, 1.2); }      // stone lying across
    if (shape && z > lip + 3) D = shape(x, y, z, D, n1, n2);
    D = Math.min(D, wall_); if (core > -2) D = Math.max(D, core); D = Math.min(D, ramp);
    D = Math.min(D, hg - y - (zone ? lerp(-9, 1.5, smooth(lip - 0.4, lip + 1.6, z)) : 2.4));      // never through the hill, but at the mouth
    if (zone) {
      const g = y - hg - N.n(x / 1.7, y / 1.7, z / 1.7) * 0.16 * smooth(8, 4, Math.hypot(x, z - ZONE_Z)); let A = Math.max(D, g); if (z < lip + 3.5) { let k = 9; for (const o of rocks) { const c = Math.cos(o.t), s = Math.sin(o.t), u = x - o.x, v = z - o.z, e = Math.hypot((u * c - v * s) / o.rx, (y - o.y) / o.ry, (u * s + v * c) / o.rz); k = smin(k, (e - 1) * Math.min(o.rx, o.ry, o.rz), 0.5); } A = Math.min(A, k + n2 * 0.35); }
      const f = -fall * Math.max(z, -2) - 0.05, over = y - (z > 0 ? f : Math.max(f, hg)), c = Math.min(1.75 - Math.abs(x) + n2 * 0.25, 3 - over, over - bump, z + 5, lip + 4 - z); A = Math.max(A, c); D = A;      // and the way in stays open between them
    }
    return D;
  };
  for (let kz = 0; kz < nz - 1; kz += B) for (let kx = 0; kx < nx - 1; kx += B) for (let ky = 0; ky < ny - 1; ky += B) {
    const ax = x0 + kx * S, bx = ax + B * S, ay = y0 + ky * S, by = ay + B * S, az = z0 + kz * S, bz = az + B * S; live.length = 0; for (const s of shapes) { const b = s.b; if (b[0] < bx && b[1] > ax && b[2] < by && b[3] > ay && b[4] < bz && b[5] > az) live.push(s); }
    const mid = Math.hypot((ax + bx) / 2, (az + bz) / 2 - ZONE_Z), z = mid < ZONE + RIM + 4.5; if (!live.length && !z) continue; const ex = kx + B + (kx + B === nx - 1 ? 1 : 0), ey = ky + B + (ky + B === ny - 1 ? 1 : 0), ez = kz + B + (kz + B === nz - 1 ? 1 : 0);
    for (let k = kz; k < ez; k++) for (let i = kx; i < ex; i++) { const x = x0 + i * S, w = z0 + k * S, hn = near[k * nx + i], zone = hn === hn, hg = zone ? hn : under(x, w); for (let j = ky; j < ey; j++) G[(k * ny + j) * nx + i] = at(x, y0 + j * S, w, live, hg, zone); }
  }
  const q = new Int16Array(G.length); for (let i = 0; i < q.length; i++) q[i] = clamp(G[i], -8, 8) * FINE; return { G, grid: { x0, y0, z0, nx, ny, nz, s: S, d: q }, land, near, under, N };
}

// how far it is to daylight from every place in it, along the air
function wayOf(F, plan) {
  const g = F.grid, s = S * STEP, nx = Math.ceil(g.nx / STEP) + 1, ny = Math.ceil(g.ny / STEP) + 1, nz = Math.ceil(g.nz / STEP) + 1, W = new Float32Array(nx * ny * nz).fill(1e6), air = (i, j, k) => { const a = Math.min(g.nx - 1, i * STEP), b = Math.min(g.ny - 1, j * STEP), c = Math.min(g.nz - 1, k * STEP); return F.G[(c * g.ny + b) * g.nx + a] > 0.05; }; let q = [], next = [];
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = g.x0 + i * s, z = g.z0 + k * s; if (Math.hypot(x, z - ZONE_Z) > ZONE + RIM || z > plan.lip + 2) continue; for (let j = ny - 1; j >= 0 && (j * STEP >= g.ny || air(i, j, k)); j--) { const n = (k * ny + j) * nx + i; W[n] = 0; q.push(n); } }
  const O = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (a || b || c) O.push([a, b, c, Math.hypot(a, b, c) * s]);
  for (let turns = 0; q.length && turns < 900; turns++) { for (const n of q) { const i = n % nx, j = Math.floor(n / nx) % ny, k = Math.floor(n / nx / ny), w = W[n]; for (const [a, b, c, l] of O) { const u = i + a, v = j + b, t = k + c; if (u < 0 || v < 0 || t < 0 || u >= nx || v >= ny || t >= nz) continue; const m = (t * ny + v) * nx + u; if (W[m] <= w + l + 1e-3 || !air(u, v, t)) continue; W[m] = w + l; next.push(m); } } q = [...new Set(next)]; next = []; }
  // the rock next to the air knows it too, and all of it is smooth
  const near = new Float32Array(W.length).fill(1e6); for (let pass = 0; pass < 4; pass++) { near.set(W); for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const n = (k * ny + j) * nx + i; if (W[n] < 1e5) continue; let m = 0, t = 0; for (const o of [1, -1, nx, -nx, nx * ny, -nx * ny]) if (W[n + o] < 1e5) { m += W[n + o]; t++; } if (t) near[n] = m / t; } W.set(near); }
  for (let pass = 0; pass < 2; pass++) { near.set(W); for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const n = (k * ny + j) * nx + i; if (W[n] > 1e5 || W[n] === 0) continue; let m = W[n] * 2, t = 2; for (const o of [1, -1, nx, -nx, nx * ny, -nx * ny]) if (W[n + o] < 1e5) { m += W[n + o]; t++; } near[n] = m / t; } W.set(near); }
  return { x0: g.x0, y0: g.y0, z0: g.z0, nx, ny, nz, s, d: W };
}
export function sampler(g, k = 1, far = null) {                // a value anywhere between the points of a grid
  const { x0, y0, z0, nx, ny, nz, s, d } = g, f = 1 / s; return (x, y, z) => { const a = (x - x0) * f, b = (y - y0) * f, c = (z - z0) * f; if (!(a >= 0 && b >= 0 && c >= 0 && a < nx - 1 && b < ny - 1 && c < nz - 1)) return far; const i = a | 0, j = b | 0, l = c | 0, u = a - i, v = b - j, w = c - l, n = (l * ny + j) * nx + i, m = n + nx * ny; return (((d[n] * (1 - u) + d[n + 1] * u) * (1 - v) + (d[n + nx] * (1 - u) + d[n + nx + 1] * u) * v) * (1 - w) + ((d[m] * (1 - u) + d[m + 1] * u) * (1 - v) + (d[m + nx] * (1 - u) + d[m + nx + 1] * u) * v) * w) * k; };
}

// the skin: one corner in every cell the rock goes through, joined to its neighbours. Colour, shade and what light there is are put into the corners
function skin(world, plan, F, way, fr, glows, hues, keys = []) {
  const row = plan.family ? caveOf(world, plan.site) : null, paint = row && partsOf(row).paint?.(plan, hues, F.N) || null, sees = (row && partsOf(row).sees?.(plan, F)) || null, veins = !row || row.rock.veins, CS = row?.skin || (plan.deep ? 26 : CH), { G, grid, near, N } = F, { x0, y0, z0, nx, ny, nz } = grid, W = sampler(way, 1, 0), D = sampler({ ...grid, d: G }, 1, -8), P = [], NN = [], C = [], L = [], BN = [], cell = new Map(), cells = [], u = [0, 0, 0], V8 = new Float32Array(8), mouthOnly = (x, y, z) => Math.hypot(x, z - ZONE_Z);
  const Bd = new Builder(world, { flora: [] }), tc = new Uint8Array(4), tn = new Int8Array(4), out3 = [0, 0, 0], { X, U, Z } = fr, stone = world.pal.rock;
  // where the stone itself shines, by world: old veins, cracks that run as its pattern does, rings about the great hall, the floor alone, or a net
  const L_ = plan.deep?.light, ax = plan.deep ? axisOf(plan.deep, plan.site) : 0, sn = Math.sin(ax), cs = Math.cos(ax), Hq = plan.hall, line = (v, g, wide) => { const m = Math.abs(v / g - Math.round(v / g)) * g; return smooth(wide, wide * 0.25, m); }, veinAt = (x, y, z, up_, v, w) => { if (!L_.veins) return 0; const n = N.n(x / 7, y / 7 + 3, z / 7) * 1.6; let o = 0; switch (L_.run) { case 'lines': o = line(x * sn + z * cs + n, 9, 0.75) * smooth(-0.35, 0.2, N.n(x / 15, y / 9, z / 15)); break; case 'rings': o = line(Math.hypot(x - Hq.x, y - Hq.y, z - Hq.z) + n * 0.7, 8, 0.8) * (0.4 + 0.6 * w); break; case 'floor': o = up_ > 0.5 ? smooth(0.12, 0, v) : smooth(0.05, 0, v) * w * 0.5; break; case 'net': o = Math.max(line(x * sn + z * cs + n, 6.5, 0.6), line(x * cs - z * sn + n, 6.5, 0.6), line(y + n, 6.5, 0.6)) * smooth(0, 0.35, N.n(x / 15, y / 12, z / 15)); break; default: o = smooth(0.1, 0, v) * w * (up_ > 0.75 ? 0.4 : 1); } return Math.min(1, o * L_.veins); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const n = (k * ny + j) * nx + i, m = n + nx * ny; const a0 = G[n], a7 = G[m + nx + 1]; if (a0 <= -7.9 && a7 <= -7.9) continue; V8[0] = a0; V8[1] = G[n + 1]; V8[2] = G[n + nx]; V8[3] = G[n + nx + 1]; V8[4] = G[m]; V8[5] = G[m + 1]; V8[6] = G[m + nx]; V8[7] = a7; let q = 0; for (let e = 0; e < 8; e++) if (V8[e] > 0) q |= 1 << e; if (q === 0 || q === 255) continue;
    let sx = 0, sy = 0, sz = 0, t = 0; for (let e = 0; e < 12; e++) { const a = EDGE[e * 2], b = EDGE[e * 2 + 1]; if ((V8[a] > 0) === (V8[b] > 0)) continue; const f = V8[a] / (V8[a] - V8[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * f; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * f; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * f; t++; }
    let x = x0 + (i + sx / t) * S, y = y0 + (j + sy / t) * S, z = z0 + (k + sz / t) * S; const hn = near[Math.round((z - z0) / S) * nx + Math.round((x - x0) / S)], zone = mouthOnly(x, y, z), open = hn === hn && y > hn - 1.3; if (open && zone > ZONE + RIM) continue;      // the hill's own skin is drawn by planet.js
    cell.set(n, P.length / 3); cells.push(n); const e = 0.45; let gx = D(x + e, y, z) - D(x - e, y, z), gy = D(x, y + e, z) - D(x, y - e, z), gz = D(x, y, z + e) - D(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    let ao = 1; { let o = 0; for (const r of [0.7, 1.5, 3]) o += clamp((r - Math.max(0, D(x + gx * r, y + gy * r, z + gz * r))) / r, 0, 1) / 3; ao = clamp(1.12 - o * 0.95, 0.16, 1); } const depth = Math.max(0, W(x + gx * 0.7, y + gy * 0.7, z + gz * 0.7) || 0), day = Math.exp(-depth / 6.5);
    // what the ground looks like out there, and by and by what it looks like in here
    const n1 = N.n(x / 9, y / 5, z / 9), n2 = N.n(x / 3 + 5, y / 1.6, z / 3), base = mix(hues.wall, hues.wall2, clamp(0.5 + n1 * 0.8 + n2 * 0.25 + (gy > 0.6 ? 0.2 : 0), 0, 1)), floor = smooth(0.55, 0.9, gy), wall = mix(base, hues.floor, floor * 0.75); let c = wall, vein = 0;
    if (open || depth < 9) { fr.dir(x, z, u); const o = Bd.T.sample(u[0], u[1], u[2]); Bd.alt[0] = o.alt; Bd.info[0] = o.moist; Bd.info[1] = o.high; Bd.info[2] = o.veg; Bd.info[3] = o.patch; Bd.info[4] = o.vein; Bd._coat(u[0], u[1], u[2]); Bd._color(0, tc, tn, 0, open ? gy : 0.5); const g = [(tc[0] / 255) ** 2, (tc[1] / 255) ** 2, (tc[2] / 255) ** 2]; c = mix(wall, open ? g : mix(g, stone, 0.5), open ? smooth(ZONE - 9, ZONE - 5, zone) * (1 - smooth(0.35, 0.6, 1 - gy)) + (1 - smooth(ZONE - 9, ZONE - 5, zone)) * 0.55 : smooth(9, 1, depth) * 0.7); if (open && zone > ZONE - 5) c = mix(c, g, smooth(ZONE - 5, ZONE - 2, zone)); vein = tc[3] / 255 * smooth(ZONE - 7, ZONE - 3, zone); }
    if (depth > 8 && veins) { const v = Math.abs(N.n(x / 5.5, y / 5.5, z / 5.5 + 40) + 0.35 * N.n(x / 1.8, y / 1.8 + 7, z / 1.8)), w = smooth(0.12, 0.42, N.n(x / 17 + 3, y / 14, z / 17)); vein = Math.max(vein, plan.deep ? veinAt(x, y, z, gy, v, w) * smooth(8, 20, depth) : smooth(0.1, 0.0, v) * w * smooth(8, 20, depth) * (gy > 0.75 ? 0.4 : 1)); }
    if (paint && !open) c = mix(c, paint(x, y, z, gy, c), smooth(3, 9, depth));
    if (sees) vein = open ? 0 : sees(x, y, z, gx, gy, gz, D);
    for (const q of keys) { const e = Math.hypot(q[0] - x, (q[1] - y) * 0.75, q[2] - z) / q[3]; if (e < 1.3) vein = Math.max(vein, smooth(1.25, 0.15, e + 0.5 * N.n(x / 1.5, y / 1.5, z / 1.5 + 9)) * 1.02); }
    // light from what glows, as far as nothing stands between
    let lr = 0, lg = 0, lb = 0; for (const o of glows) { const dx = o.x - x, dy = o.y - y, dz = o.z - z, r2 = dx * dx + dy * dy + dz * dz; if (r2 > o.r * o.r) continue; const r = Math.sqrt(r2) + 1e-3, nl = (dx * gx + dy * gy + dz * gz) / r; let v = Math.max(0, (nl + 0.25) / 1.25) * (1 - r2 / (o.r * o.r)) ** 2 / (1 + r2 * 0.12) * o.k; if (v < 0.004) continue; const far = keys.length && r > 5 ? 9 : 5; for (let h = 1; h < far; h++) { const f = h / far; if (D(x + gx * 0.5 + dx * f, y + gy * 0.5 + dy * f, z + gz * 0.5 + dz * f) < -0.25) { v *= far > 5 ? 0.12 : 0.35; break; } } lr += o.c[0] * v; lg += o.c[1] * v; lb += o.c[2] * v; }
    if (open && zone > ZONE - 1.2) y -= smooth(ZONE - 1.2, ZONE + RIM, zone) * 0.85;      // and it goes down under the ground around it
    P.push(x, y, z); NN.push(gx, gy, gz); C.push(c[0], c[1], c[2], vein); L.push(lr, lg, lb, ao, open ? 1 : day); BN.push(N.n(x / 6.3, y / 5.2, z / 6.3));
  }
  // faces, sorted into pieces
  const parts = new Map(), quad = (n, a, b, c, d, f) => { const p = cell.get(a), q = cell.get(b), r = cell.get(c), s = cell.get(d); if (p === undefined || q === undefined || r === undefined || s === undefined) return; const i = n % nx, j = Math.floor(n / nx) % ny, k = Math.floor(n / nx / ny), key = (Math.floor(k / CS) * 64 + Math.floor(j / CS)) * 64 + Math.floor(i / CS); let g = parts.get(key); if (!g) parts.set(key, g = []); const dd = (u, v) => (P[u * 3] - P[v * 3]) ** 2 + (P[u * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[v * 3 + 2]) ** 2; if (dd(p, r) < dd(q, s)) f ? g.push(p, q, r, p, r, s) : g.push(p, r, q, p, s, r); else f ? g.push(p, q, s, q, r, s) : g.push(p, s, q, q, s, r); };
  const xy = nx * ny; for (const n of cells) { const a = G[n] > 0; if ((G[n + 1] > 0) !== a) quad(n, n, n - nx, n - nx - xy, n - xy, !a); if ((G[n + nx] > 0) !== a) quad(n, n, n - xy, n - xy - 1, n - 1, !a); if ((G[n + xy] > 0) !== a) quad(n, n, n - 1, n - 1 - nx, n - nx, !a); }
  const chunks = []; for (const I of parts.values()) {
    const seen = new Map(), idx = new Uint32Array(I.length); let a = 0, b = 0, c = 0; for (const v of I) if (!seen.has(v)) { seen.set(v, seen.size); a += P[v * 3]; b += P[v * 3 + 1]; c += P[v * 3 + 2]; } const n = seen.size, at = fr.out(a / n, b / n, c / n, [0, 0, 0]), pos = new Float32Array(n * 4), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), lit = new Uint8Array(n * 4); let r = 0;
    for (const [v, i] of seen) { fr.out(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], out3); let d = 0; for (let e = 0; e < 3; e++) { const q = out3[e] - at[e]; pos[i * 4 + e] = q; d += q * q; nor[i * 4 + e] = (X[e] * NN[v * 3] + U[e] * NN[v * 3 + 1] + Z[e] * NN[v * 3 + 2]) * 127; } r = Math.max(r, d); pos[i * 4 + 3] = L[v * 5 + 4]; nor[i * 4 + 3] = L[v * 5 + 3] * 127; for (let e = 0; e < 3; e++) { col[i * 4 + e] = Math.sqrt(clamp(C[v * 4 + e], 0, 1)) * 255; lit[i * 4 + e] = Math.sqrt(clamp(L[v * 5 + e] / 4, 0, 1)) * 255; } col[i * 4 + 3] = C[v * 4 + 3] * 255; lit[i * 4 + 3] = clamp(BN[v] * 0.5 + 0.5, 0, 1) * 255; /* what the beds of the stone were bent by: look.js */ }
    for (let i = 0; i < I.length; i++) idx[i] = seen.get(I[i]); chunks.push({ at, r: Math.sqrt(r), pos, nor, col, lit, index: n < 65536 ? new Uint16Array(idx) : idx });
  }
  return chunks;
}
const EDGE = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
