// What those who lived here made and used: seats, tables, lights, sleeping pods, wall panels, skiffs. Moulded shells on dark
// frames, a line of light here and there, all of it long left. remainders.js sets them out; each draws into a Kit (parts.js).
// y is given, or the ground is taken. Everything is drawn twice: k.q 1 near, 0 far.
import { mix, shift, INK } from '../core/color.js';
import { bezier } from '../gfx/kit.js';
import { clamp, lerp, TAU } from '../core/math.js';

// a moulded sheet: its middle line P from front (+z) to back [[z, y]...], w wide, t thick; cup: how much its sides curl up
export function sheet(b, P, w, t, { cup = 0, m = 2, taper = 1, ...o } = {}) {
  const n = P.length, up = [], low = []; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], dz = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dz, dy) || 1, q = t / 2; up.push([P[i][0] + dy / l * q, P[i][1] - dz / l * q]); low.push([P[i][0] - dy / l * q, P[i][1] + dz / l * q]); }
  const f = (i) => lerp(1, taper, i / (n - 1)), row = (p, i) => Array.from({ length: m + 1 }, (_, j) => { const u = j / m * 2 - 1; return [u * w / 2 * f(i), p[1] + cup * u * u, p[0] + cup * u * u * 0.4]; }), rows = [...up.map(row), ...low.map((p, i) => row(p, i)).reverse()]; rows.push(rows[0]); b.grid(rows, o);
  for (let i = 0; i < n - 1; i++) { const q = 2 * n - 1 - i, a = [rows[i][m], rows[q][m], rows[q - 1][m], rows[i + 1][m]]; b.quad(...a, o); const c = [rows[i][0], rows[i + 1][0], rows[q - 1][0], rows[q][0]]; b.quad(...c, o); }
  return b;
}
const SEAT = [[0.26, 0.37], [0.21, 0.435], [0.02, 0.42], [-0.15, 0.45], [-0.235, 0.6], [-0.285, 0.84], [-0.27, 0.97]], LONG = [[0.25, 0.34], [0.2, 0.43], [0, 0.42], [-0.15, 0.45], [-0.23, 0.6], [-0.29, 0.83]], FLAT = [[0.24, 0.35], [0.2, 0.43], [0, 0.42], [-0.2, 0.43], [-0.24, 0.35]];
const far = (P) => [P[0], P[2], P[P.length - 1]];

export const T = {
  shell: (k, d = 0.035) => k.tint(mix(k.pal.pale, k.pal.metal, 0.3), d),                   // what things are moulded of
  frame: (k) => k.tint(mix(k.pal.metal, INK.hull1, 0.35), 0.02),                            // what holds them
  chair(k, x, z, yaw, s = 1, y = null, fallen = false, c = T.shell(k), few = false) {
    const b = k.b; y ??= k.G(x, z); if (!k.q && s < 0.8) return; b.push().translate(x, y, z).rotateY(yaw); if (fallen) b.translate(0, 0.24 * s, 0.1).rotateX(-1.45).rotateZ(0.25); b.scale(s); b.paint(c, { gloss: 0.3 }); sheet(b, k.q ? SEAT : far(SEAT), 0.48, 0.045, { cup: k.q ? 0.035 : 0, m: k.q && s > 0.8 && !few ? 2 : 1, taper: 0.8 });
    b.paint(T.frame(k), { gloss: 0.4 }).lathe(k.q ? [[0.19, 0], [0.18, 0.025], [0.045, 0.05], [0.035, 0.4]] : [[0.15, 0], [0.03, 0.4]], { sides: k.q ? (few ? 6 : 8) : 3 }); b.pop();
  },
  stool(k, x, z, y = null) { const b = k.b; y ??= k.G(x, z); b.push().translate(x, y, z).paint(T.frame(k), { gloss: 0.4 }).lathe([[0.17, -0.03], [0.16, 0.03], [0.06, 0.08], [0.06, 0.36]], { sides: k.q ? 9 : 4 }).paint(T.shell(k), { gloss: 0.3 }).lathe([[0.05, 0.35], [0.2, 0.4], [0.215, 0.44], [0.18, 0.47], [0, 0.455]], { sides: k.q ? 11 : 5 }).pop(); },
  // a slab on one or two feet, with a line of light let into it
  table(k, x, z, w, d, yaw = 0, y = null, h = 0.74, inlay = false) {
    const b = k.b, c = T.shell(k); y ??= k.G(x, z); b.push().translate(x, y, z).rotateY(yaw).paint(c, { gloss: 0.3 }).box(w, 0.06, d, { y: h - 0.06, bevel: k.q ? 0.028 : 0 }); const n = Math.max(1, Math.round(w / 1.7)), f = T.frame(k); b.paint(f, { gloss: 0.4 });
    if (k.q) b.box(w * 0.86, 0.05, d * 0.62, { y: h - 0.11 }); for (let i = 0; i < n; i++) { b.push().translate((i - (n - 1) / 2) * w / n, 0, 0); b.grid([[-0.2, 0.17, 0.42], [0.05, 0.15, 0.36], [h * 0.5, 0.045, 0.14], [h - 0.1, 0.1, 0.4]].map(([yy, a, e]) => [[a, yy, e * d], [a, yy, -e * d], [-a, yy, -e * d], [-a, yy, e * d]]), { wrap: true }); b.pop(); }
    if (inlay && k.q) b.paint(k.pal.accent, { glow: 0.55 }).box(w * 0.8, 0.006, 0.022, { y: h - 0.002 }).box(0.022, 0.006, d * 0.7, { y: h - 0.002 }); b.pop(); k.solids.push({ x, z, w, d, yaw, y0: y, y1: y + h }); return y + h;
  },
  cup(k, x, y, z, s = 1, full = 0) { const b = k.b, c = k.tint(k.pal.clay, 0.04); b.push().translate(x, y, z).scale(s).paint(c, { gloss: 0.5 }); b.lathe(k.q ? [[0.034, 0], [0.04, 0.01], [0.04, 0.078], [0.048, 0.084], [0.048, 0.104], [0.037, 0.104], [0.03, 0.05]] : [[0.04, 0], [0.047, 0.1], [0, 0.07]], { sides: k.q ? 7 : 5 }); if (full) b.paint(full === 2 ? k.pal.accent : INK.shadow, { gloss: 0.9, glow: full === 2 ? 0.5 : 0 }).disc(0.036, { y: 0.085, sides: 8 }); b.pop(); },
  plate(k, x, y, z) { if (!k.q) return; k.b.push().translate(x, y, z).rotateY(k.r.gauss() * 0.06).paint(k.tint(k.pal.bone, 0.03), { gloss: 0.4 }).box(0.27, 0.016, 0.19, { bevel: 0.006 }).paint(k.pal.dark).push().translate(-0.05, 0.0162, 0).box(0.11, 0.002, 0.13).pop().pop(); },
  // a sealed canister
  jug(k, x, y, z, s = 1) { const b = k.b; b.push().translate(x, y, z).scale(s).paint(k.tint(mix(k.pal.clay, k.pal.accent2, 0.3)), { gloss: 0.45 }).lathe(k.q ? [[0.075, 0], [0.088, 0.015], [0.088, 0.07], [0.08, 0.075], [0.08, 0.095], [0.088, 0.1], [0.088, 0.2], [0.06, 0.24]] : [[0.085, 0], [0.08, 0.24]], { sides: k.q ? 10 : 5 }).paint(k.pal.metal, { gloss: 0.5 }).lathe([[0.045, 0.23], [0.045, 0.27], [0.058, 0.275], [0.058, 0.31], [0, 0.315]], { sides: k.q ? 8 : 4 }); b.pop(); },
  // light in a glass between two caps
  lantern(k, x, y, z, s = 1, color = k.pal.warm, power = 0.75) {
    const b = k.b; if (!k.q) { b.paint(color, { glow: 1.6 }).push().translate(x, y, z).box(0.1 * s, 0.26 * s, 0.1 * s).pop(); k.light([x, y + 0.13 * s, z], color, 0.62 * s, power, { lamp: 1 }); return; }
    b.push().translate(x, y, z).scale(s).paint(T.frame(k), { gloss: 0.5 }).lathe([[0.07, 0], [0.085, 0.012], [0.085, 0.04], [0.05, 0.052]], { sides: 8 }).lathe([[0.05, 0.222], [0.085, 0.234], [0.085, 0.262], [0.05, 0.285], [0, 0.285]], { sides: 8 }).paint(color, { glow: 1.6 }).lathe([[0.046, 0.05], [0.052, 0.07], [0.052, 0.205], [0.046, 0.224]], { sides: 8 }); b.paint(T.frame(k), { gloss: 0.5 }); for (let i = 0; i < 3; i++) b.push().rotateY(i * 2.1 + 0.5).translate(0, 0.13, 0.068).box(0.012, 0.2, 0.012, { center: true }).pop(); b.pop(); k.light([x, y + 0.13 * s, z], color, 0.62 * s, power, { lamp: 1 });
  },
  // a thin mast with a rod of light at its top
  post(k, x, z, h, lean = 0, color = k.pal.warm, lit = true) {
    const b = k.b, y = k.G(x, z), a = k.r.next() * TAU, dx = Math.sin(a) * lean, dz = Math.cos(a) * lean, L = Math.min(0.5, 0.2 + h * 0.13), at = (v) => [x + dx * v, y + v, z + dz * v], f = T.frame(k); b.paint(f, { gloss: 0.4 }).tube([at(-0.4), at(h - 0.02)], [0.036, 0.026], { sides: k.q ? 6 : 3, cap: false }); if (k.q) b.push().translate(x, y, z).lathe([[0.15, -0.05], [0.14, 0.03], [0.05, 0.06]], { sides: 7 }).pop();
    b.paint(lit ? color : k.pal.dark, lit ? { glow: 1.6 } : { gloss: 0.6 }).tube([at(h), at(h + L)], 0.034, { sides: k.q ? 6 : 3, cap: !k.q }); if (k.q) { b.paint(f, { gloss: 0.5 }); for (const v of [h - 0.03, h + L - 0.01]) b.tube([at(v), at(v + 0.045)], 0.052, { sides: 7 }); } if (lit) k.light(at(h + L / 2), color, 0.68, 0.75, { lamp: 1 }); return at(h + L);
  },
  bench(k, x, z, yaw, w = 1.6, y = null, back = true, worn = 0) {
    const b = k.b, P = back ? LONG : FLAT; y ??= k.G(x, z); b.push().translate(x, y, z).rotateY(yaw).rotateZ(worn).paint(T.shell(k), { gloss: 0.3 }); sheet(b, k.q ? P : far(P), w, 0.05, { m: k.q ? 3 : 1, cup: 0.012 }); const f = T.frame(k); b.paint(f, { gloss: 0.4 });
    for (const s of k.q ? [-1, 1] : [0]) b.push().translate(s * (w / 2 - 0.26), 0, -0.02).grid([[-0.2, 0.05, 0.2], [0.04, 0.05, 0.19], [0.22, 0.03, 0.07], [0.41, 0.03, 0.15]].map(([yy, a, e]) => [[a, yy, e], [a, yy, -e], [-a, yy, -e], [-a, yy, e]]), { wrap: true }).pop(); if (k.q) b.paint(k.pal.accent, { glow: 0.5 }).push().translate(0, 0.375, 0.205).box(w * 0.7, 0.012, 0.012).pop(); b.pop();
    k.seats.push({ p: [x, y + 0.465, z], yaw, what: 'bench' }); k.solids.push({ x, z, w, d: 0.4, yaw, y0: y, y1: y + 0.45 });
  },
  // what one slept in: a long shell, its lid up
  bed(k, x, z, yaw, y = null) {
    const b = k.b, c = T.shell(k), n = k.q ? 10 : 3, soft = k.pal.cloth; y ??= k.G(x, z); b.push().translate(x, y, z).rotateY(yaw);
    const S = [[0.6, 0.5], [0.52, 0.55], [0.47, 0.47], [0, 0.5], [-0.47, 0.47], [-0.52, 0.55], [-0.6, 0.5], [-0.56, 0.22], [-0.3, 0.06], [0.3, 0.06], [0.56, 0.22]], f = (t) => 1 - 0.5 * Math.abs(t) ** 4.5, rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1, q = f(t); return S.map(([sx, sy], j) => [sx * q, sy + (j > 1 && j < 5 ? 0.03 * k.n(sx * 5, i * 0.7, 3) + (t < -0.62 ? 0.06 : 0) : j > 6 ? 0.18 * Math.abs(t) ** 5 : 0), t * 1.14]); });
    b.paint(c, { gloss: 0.35 }).grid(rows, { wrap: true, color: (u, v) => { const j = Math.round(u * 11); return j >= 2 && j <= 4 ? (v < 0.24 ? k.pal.bone : soft) : c; }, mat: (u) => { const j = Math.round(u * 11); return { gloss: j >= 2 && j <= 4 ? 0 : 0.35 }; } }); b._fan(rows[n], [0, 0.3, 1.14], true, 1, { color: c }); b._fan(rows[0], [0, 0.3, -1.14], false, 0, { color: c });
    b.paint(T.frame(k), { gloss: 0.4 }); for (const s of [-1, 1]) b.push().translate(0, -0.15, s * 0.62).box(0.62, 0.28, 0.16).pop();
    // the lid, on its hinge along one side
    b.push().translate(-0.56, 0.54, 0).rotateZ(1.18); const m = k.q ? 6 : 2, lid = (o) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1, q = f(t); return Array.from({ length: m + 1 }, (_, j) => { const u = j / m; return [0.58 + (u - 0.5) * 1.12 * q, Math.sin(u * Math.PI) * 0.34 * q + o, t * 1.12]; }); }); b.paint(c, { gloss: 0.4 }).grid(lid(0.03), { flip: true }); b.paint(mix(k.pal.dark, k.pal.accent2, 0.2), { gloss: 0.7 }).grid(lid(0)); if (k.q) { b.paint(k.pal.accent, { glow: 0.9 }).tube(Array.from({ length: 5 }, (_, i) => [0.3, 0.255, -0.7 + i * 0.35]), 0.012, { sides: 4 }); } b.pop(); b.pop();
    k.light([x - Math.cos(yaw) * 0.5, y + 0.95, z + Math.sin(yaw) * 0.5], k.pal.accent, 0.8, 0.25); k.seats.push({ p: [x + Math.sin(yaw) * 0.6, y + 0.56, z + Math.cos(yaw) * 0.6], yaw, what: 'bed' }); k.solids.push({ x, z, w: 1.15, d: 2.2, yaw, y0: y, y1: y + 0.5 });
  },
  // a wall of cast panels between ribs from A to B, broken along the top. gaps: [{ a, b, y0, y1 }] in meters along it
  wall(k, ax, az, bx, bz, h, { gaps = [], ruin = 0.5, thick = 0.3, y = null, color = k.pal.stone, low = 0.3 } = {}) {
    const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), b = k.b, s = k.r.next() * 99, base = y ?? Math.min(k.G(ax, az), k.G(bx, bz)), top = (d) => h * (1 - ruin * clamp(0.5 + 0.9 * k.n(d * 0.42 + s, s, 0) + 0.25 * k.n(d * 1.7, s, 1), 0, 1 - low)), foot = y === null ? -0.6 : 0, N = Math.max(1, Math.round(L / 1.3)), cut = [...new Set([...Array.from({ length: N + 1 }, (_, i) => i / N * L), ...gaps.flatMap((g) => [g.a, g.b])])].filter((v) => v >= 0 && v <= L).sort((p, q) => p - q), c0 = mix(color, k.pal.pale, 0.3); b.push().translate(ax, base, az).rotateY(yaw);
    const Z = thick / 2, piece = (x0, x1, y0, ta, tm, tb, broken) => {        // its top runs through three heights
      const m = (x0 + x1) / 2, P = [[x0, y0], [m, y0], [x1, y0]], Q = [[x0, ta], [m, tm], [x1, tb]]; for (let i = 0; i < 2; i++) { const [a, e] = [P[i], P[i + 1]], [f, g] = [Q[i], Q[i + 1]]; b.quad([a[0], a[1], Z], [e[0], e[1], Z], [g[0], g[1], Z], [f[0], f[1], Z]).quad([e[0], e[1], -Z], [a[0], a[1], -Z], [f[0], f[1], -Z], [g[0], g[1], -Z]).quad([f[0], f[1], Z], [g[0], g[1], Z], [g[0], g[1], -Z], [f[0], f[1], -Z]); if (y0 > foot) b.quad([a[0], a[1], -Z], [e[0], e[1], -Z], [e[0], e[1], Z], [a[0], a[1], Z]); }
      b.quad([x1, y0, Z], [x1, y0, -Z], [x1, tb, -Z], [x1, tb, Z]).quad([x0, y0, -Z], [x0, y0, Z], [x0, ta, Z], [x0, ta, -Z]);
      const hh = Math.min(ta, tm, tb) - Math.max(0, y0), w = x1 - x0; if (k.q && !broken && hh > 0.7 && w > 0.7) { const c = b.c; b.paint(shift(c, { l: 0.02 }), { gloss: 0.12 }); for (const e of [-1, 1]) b.push().translate(m, Math.max(0, y0) + 0.14, e * Z).box(w - 0.34, hh - 0.3, 0.07, { bevel: 0.03 }).pop(); }
    };
    for (let i = 0; i < cut.length - 1; i++) {
      const x0 = cut[i], x1 = cut[i + 1], m = (x0 + x1) / 2; if (x1 - x0 < 0.08) continue; const g = gaps.find((v) => m > v.a && m < v.b), j = k.q ? 0.16 : 0, ta = Math.max(0.12, top(x0 + 0.05) + j * k.n(i * 3.1, s, 2)), tb = Math.max(0.12, top(x1 - 0.05) + j * k.n(i * 2.3, s, 4)), tm = Math.max(0.1, top(m) + j * 1.5 * k.n(i * 1.7, s, 6)); b.paint(k.tint(c0, 0.035), { gloss: 0.12 });
      if (!g) piece(x0, x1, foot, ta, tm, tb); else { if (g.y0 > 0.1) piece(x0, x1, foot, Math.min(ta, g.y0), Math.min(tm, g.y0), Math.min(tb, g.y0), true); if (Math.min(ta, tb, tm) > g.y1 + 0.12) piece(x0, x1, g.y1, ta, tm, tb, true); }
    }
    const f = T.frame(k); for (let i = 0; i <= N; i++) { const d = i / N * L, t = top(clamp(d, 0.05, L - 0.05)); if (gaps.some((g) => d > g.a + 0.02 && d < g.b - 0.02) || (!k.q && i % 2)) continue; const e = t + (i % 3 === 1 ? 0.55 : 0.12) * (0.4 + Math.abs(k.n(i * 4.1, s, 8))); b.paint(f, { gloss: 0.35 }).push().translate(d, foot, 0).rotateZ(k.n(i, s, 9) * 0.05).box(0.13, e - foot, thick * 1.55).pop(); }
    if (k.q) for (const g of gaps) { const hi = Math.min(g.y1, Math.max(0.3, top((g.a + g.b) / 2))), lo = Math.max(0, g.y0); b.paint(f, { gloss: 0.35 }); for (const e of [g.a, g.b]) b.push().translate(e, lo, 0).box(0.09, hi - lo, thick * 1.35).pop(); if (g.y0 > 0.1) b.push().translate((g.a + g.b) / 2, g.y0 - 0.05, 0).box(g.b - g.a + 0.1, 0.09, thick * 1.35).pop(); if (hi === g.y1) b.push().translate((g.a + g.b) / 2, g.y1 - 0.04, 0).box(g.b - g.a + 0.1, 0.1, thick * 1.35).pop(); } b.pop();
    const cy = Math.cos(yaw), sy = Math.sin(yaw), put = (p, q) => { if (q - p < 0.3) return; const m = (p + q) / 2; k.solids.push({ x: ax + cy * m, z: az - sy * m, w: q - p, d: thick, yaw, y0: base - 1, y1: base + Math.max(0.4, top(m)) }); }; let from = 0; for (const g of gaps.filter((v) => v.y0 < 0.5).sort((p, q) => p.a - q.a)) { put(from, g.a); from = g.b; } for (let p = from; p < L; p += 1.8) put(p, Math.min(L, p + 1.8)); return base;
  },
  // a small craft that went close over the ground, or the water: a flat hull, an open place to sit, a runner on each side
  boat(k, x, z, yaw, L, roll = 0.3, y = null) {
    const b = k.b, n = k.q ? 12 : 5, m = k.q ? 12 : 6, W = L * 0.15, D = L * 0.075, c = T.shell(k), band = mix(c, k.pal.accent2, 0.45), low = mix(k.pal.dark, c, 0.3); y ??= k.G(x, z); b.push().translate(x, y + D * 0.55, z).rotateY(yaw).rotateZ(roll).rotateX(k.r.gauss() * 0.06 - 0.03);
    const wide = (t) => W * (t > 0 ? Math.sqrt(Math.max(0, 1 - t ** 2.3)) * 0.98 + 0.02 : 1 - 0.32 * t * t), hull = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1, w = wide(t), d = D * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 3))); return Array.from({ length: m }, (_, j) => { const a = j / m * TAU, ca = Math.cos(a), sa = Math.sin(a); return [ca * w, (sa > 0 ? sa * d * 0.8 : sa * d) + D * 0.35 * t * t * (t > 0 ? 1.3 : 0.6), t * L / 2]; }); });
    b.paint(c, { gloss: 0.35 }).grid(hull, { wrap: true, color: (u, v) => { const e = Math.round(u * m); return e > m / 2 ? low : v > 0.7 && v < 0.8 ? band : c; } }); b._fan(hull[n], [0, D * 0.45, L / 2], true, 1, { color: c }); b._fan(hull[0], [0, D * 0.2, -L / 2], false, 0, { color: k.pal.hole });
    // the place to sit, let into it, and what is left of the glass
    const o = [0, D * 0.72, -L * 0.02]; b.push().translate(...o).scale(W * 0.62, 1, L * 0.17); b.paint(k.pal.hole, { ao: 0.4 }).disc(1, { y: 0.055, sides: k.q ? 12 : 6 }); b.paint(T.frame(k), { gloss: 0.5 }).lathe([[1.12, -0.05], [1.14, 0.07], [1.02, 0.11], [0.98, 0.05]], { sides: k.q ? 14 : 6 }); b.pop();
    if (k.q) { b.paint(T.frame(k), { gloss: 0.5 }); for (const [q, e] of [[0.13, 1], [0.05, k.r.range(0.5, 1)]]) b.tube(Array.from({ length: 7 }, (_, i) => { const a = (i / 6 * e) * Math.PI; return [Math.cos(a) * W * 0.66, D * 0.75 + Math.sin(a) * L * 0.1, q * L + Math.sin(a) * -L * 0.03]; }), 0.022, { sides: 4 }); b.paint(T.shell(k), { gloss: 0.3 }).push().translate(0, D * 0.55, -L * 0.1).scale(0.9); sheet(b, SEAT.map(([p, q]) => [p, q * 0.75 - 0.12]), W * 0.8, 0.05, { cup: 0.03 }); b.pop(); }
    for (const s of [-1, 1]) { const sx = s * W * 1.75, z0 = -L * 0.34, z1 = L * 0.2; b.paint(c, { gloss: 0.35 }).tube([[sx, -D * 0.3, z0], [sx, -D * 0.32, z0 + L * 0.1], [sx, -D * 0.3, z1 - L * 0.12], [sx, -D * 0.1, z1]], [D * 0.3, D * 0.42, D * 0.36, 0.02], { sides: k.q ? 7 : 4 }); if (k.q) { b.paint(T.frame(k), { gloss: 0.4 }); for (const e of [-0.24, 0.04]) b.tube([[s * W * 0.7, 0, e * L], [sx, -D * 0.2, e * L - 0.05]], [0.05, 0.035], { sides: 5 }); b.paint(k.pal.accent, { glow: 0.7 }).push().translate(sx, -D * 0.3, z0 - 0.012).rotateX(-Math.PI / 2).disc(D * 0.17, { sides: 7 }).pop(); } }
    if (k.q) { b.paint(T.frame(k), { gloss: 0.4 }).push().translate(0, D * 0.9, -L * 0.42).rotateX(-0.35).box(0.05, L * 0.11, L * 0.1).pop(); } b.pop();
    k.seats.push({ p: [x, y + D * 1.15, z], yaw, what: 'boat' }); k.solids.push({ x, z, w: W * 1.8, d: L * 0.8, yaw, y0: y - 1, y1: y + D * 1.0 });
  },
  // words: a wedge of dark glass on a foot, its lines still faintly lit
  tablet(k, x, z, yaw, i = 0) {
    const b = k.b, y = k.G(x, z); if (k.q) { b.push().translate(x, y, z).rotateY(yaw).paint(T.shell(k), { gloss: 0.3 }).grid([[-0.25, 0.17, 0.15], [0.1, 0.15, 0.12], [0.34, 0.11, 0.09], [0.46, 0.27, 0.16]].map(([yy, a, e]) => [[a, yy, e], [a, yy, -e], [-a, yy, -e], [-a, yy, e]]), { wrap: true }); b.translate(0, 0.5, 0).rotateX(0.62).paint(T.shell(k), { gloss: 0.3 }).box(0.64, 0.07, 0.46, { bevel: 0.025, y: -0.03 }); b.paint(mix(INK.hull1, k.pal.rock, 0.12), { gloss: 0.8 }).box(0.55, 0.012, 0.37, { y: 0.036 }); b.paint(k.pal.accent, { glow: 0.4 }); for (let j = 0; j < 4; j++) { const w = 0.42 * k.r.range(0.5, 1); b.push().translate(-0.21 + w / 2, 0.047, -0.12 + j * 0.08).box(w, 0.004, 0.016).pop(); } b.pop(); }
    else k.block(x, y - 0.2, z, 0.5, 0.75, 0.34, { yaw, color: k.pal.pale }); k.reads.push({ kind: 'tablet', i, p: [x, y + 0.6, z] }); k.light([x, y + 0.75, z], k.pal.accent, 0.5, 0.2); k.solids.push({ x, z, r: 0.35, y0: y - 1, y1: y + 0.6 });
  },
  voice(k, p, i = 0) { k.reads.push({ kind: 'voice', i, p }); k.light(p, k.pal.accent2, 0.3, 0.3); },
  // boots, side by side
  shoes(k, x, z, yaw, y = null, s = 1) { if (!k.q) return; y ??= k.G(x, z); for (const e of [-1, 1]) k.b.push().translate(x, y, z).rotateY(yaw + e * 0.06).translate(e * 0.09 * s, 0, 0).scale(s).paint(T.shell(k), { gloss: 0.25 }).lathe([[0.052, 0], [0.06, 0.06], [0.05, 0.12], [0.052, 0.25], [0.064, 0.26], [0.064, 0.3], [0.048, 0.3], [0, 0.1]], { sides: 7, warp: (a, r, yy) => [r * (1 + (yy < 0.09 ? 1.05 : 0) * Math.max(0, Math.cos(a)) ** 2), yy], color: (u, v) => (v < 0.15 || (v > 0.55 && v < 0.75) ? k.pal.dark : null) }).pop(); },
  // a short plinth, five or six sided
  plinth(k, x, z, r, h, { y = null, sides = 6, color = null, tilt = 0 } = {}) { const b = k.b; y ??= k.G(x, z); b.push().translate(x, y, z).rotateY(k.r.next() * TAU).rotateZ(tilt).paint(color || k.tint(mix(k.pal.stone, k.pal.pale, 0.35), 0.05), { gloss: 0.1 }).lathe(k.q ? [[r * 1.08, -0.35], [r, h * 0.55], [r * 1.0, h - r * 0.12], [r * 0.88, h], [0, h]].slice(sides > 6 ? 0 : 1).map((v, i) => (i || sides > 6 ? v : [r * 1.04, -0.35])) : [[r, -0.3], [r, h], [0, h]], { sides: k.q ? sides : 4 }).pop(); return y + h; },
};
