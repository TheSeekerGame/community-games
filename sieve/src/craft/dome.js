// Domes, the tubes between them and their doors. Pure: no screen, no game. All lengths in meters, in the plot's own frame (craft/build.js),
// angles from +z towards +x, as rotateY has them. Three kinds of pieces, each with a number n and a place x, y (its floor), z:
//   dome   { t: 'dome1'..'dome3', r, door: [len, drop] }     r: degrees, where its own door looks; the door's ramp is len long and goes down by drop
//   tube   { t: 'tube', a, b }      from dome number a to b. Where a tube meets a dome's own door it takes its place
//   door   { t: 'lock', a, r, door }      one more door of dome a
//
//   domeOf(mats, dome) -> D               its own sizes and looks, from its three materials (craft/design.js): m the shell, f the frame, c the core, numbers in mats
//   heightAt(D, d), radiusAt(D, y)        the shell: how high it is d from the middle, how far out at height y
//   openings(plot, dome) -> [{ a, kind, door }]      what there is no wall for
//   solidsOf(plot, piece)      sight(s, a, b)       what one bumps into and stands on; how much of the way from a to b no shell stands in
//   domeAt(plot, t, me, f, ground, low, turn) -> { p, link, why }     where a new one would stand for somebody at me who looks along f; link: the tube to the nearest
//   tubeAt(plot, A, B, ground) -> { p, why }       lockAt(plot, A, angle, ground) -> { p, why }         ground(x, z): how high it is there
import { designOf, radiusIn, heightIn, limbsAt, footOf, planAt } from './design.js';

export const DOMES = { dome1: { R: 3.8, H: 3.7, gores: 10 }, dome2: { R: 5.8, H: 5, gores: 14 }, dome3: { R: 8.4, H: 6.6, gores: 18 } };
export const CY = 0.95, RO = 1.5, RI = 1.38, OUT = 1.3, NEAR = 1.8, FAR = 9, SLOPE = 0.35;      // a tube: its middle over the floor, its radius outside and inside. How far a door stands out. The gap a tube can bridge, and how steep
const P = 0.82, Q = 0.92, TAU = Math.PI * 2, RAD = Math.PI / 180, STEEP = 0.55;
export const isDome = (p) => !!DOMES[p.t];
export const domeOf = (mats, p) => designOf(DOMES[p.t], p.t, mats?.[p.m], mats?.[p.f ?? p.m], mats?.[p.c ?? p.m]);
export const heightAt = (D, d) => (D.prof && d < D.R ? heightIn(D.prof, D.H, d) : d >= D.R ? 0 : D.H * Math.pow(Math.sin(Math.acos(Math.pow(Math.max(0, d) / D.R, 1 / P))), Q));
export const radiusAt = (D, y) => (D.prof ? radiusIn(D.prof, D.H, y) : y >= D.H ? 0 : D.R * Math.pow(Math.cos(Math.asin(Math.pow(Math.max(0, y) / D.H, 1 / Q))), P));
export const turnTo = (a, b) => { const d = ((a - b) % TAU + TAU) % TAU; return d > Math.PI ? d - TAU : d; };
export const apart = (D) => 2 * Math.asin(1.7 / D.R);                   // two openings, at least
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), round = (v) => +v.toFixed(3);

export function openings(plot, p) {
  const out = [], D = DOMES[p.t]; for (const q of plot.d.p) {
    if (q.t === 'tube' && (q.a === p.n || q.b === p.n)) { const o = plot.piece(q.a === p.n ? q.b : q.a); if (o) out.push({ a: angle(p, o), kind: 'tube' }); } else if (q.t === 'lock' && q.a === p.n) out.push({ a: q.r * RAD, kind: 'lock', door: q.door });
  }
  const a = p.r * RAD; if (out.every((o) => Math.abs(turnTo(o.a, a)) >= apart(D) - 1e-6)) out.push({ a, kind: 'door', door: p.door }); return out;
}
// where a tube begins and ends: inside the two walls
export function spanOf(A, B) { const a = angle(A, B), l = dist(A, B), s = DOMES[A.t].R * 0.9, e = l - DOMES[B.t].R * 0.9; return { a, l, s, e, len: e - s, at: (k) => [A.x + Math.sin(a) * (s + (e - s) * k), A.y + (B.y - A.y) * k, A.z + Math.cos(a) * (s + (e - s) * k)] }; }

// ---- what stands in the way, for solidTop and solidPush of ruins/parts.js
function doorSolids(p, R, a, door) {
  const S = Math.sin(a), C = Math.cos(a), at = (d, o = 0) => ({ x: p.x + S * d + C * o, z: p.z + C * d - S * o }), s = R * 0.9, e = R + OUT, y = p.y, L = [{ ...at((s + e) / 2), w: 2, d: e - s, yaw: a, y0: y - 0.4, y1: y, roof: false }, { ...at((s + e) / 2), w: 2.4, d: e - s, yaw: a, y0: y + CY + RI, y1: y + CY + RO, roof: true }];
  for (const o of [-1.27, 1.27]) L.push({ ...at((s + e) / 2, o), w: 0.3, d: e - s, yaw: a, y0: y - 0.4, y1: y + 1.8 }); if (door) L.push({ ...at(e + door[0] / 2), w: 1.8, d: door[0], yaw: a, y0: y - Math.max(0, door[1]) - 0.5, y1: y, y2: y - door[1] }); return L;
}
export function solidsOf(plot, p) {
  if (p.t === 'lock') { const A = plot.piece(p.a); return A ? doorSolids(A, DOMES[A.t].R, p.r * RAD, p.door) : []; }
  if (p.t === 'tube') {
    const A = plot.piece(p.a), B = plot.piece(p.b); if (!A || !B) return []; const T = spanOf(A, B), m = T.at(0.5), S = Math.sin(T.a), C = Math.cos(T.a), n = Math.max(1, Math.ceil(T.len / 1.6)), d = T.len / n, up = Math.abs(B.y - A.y) / n / 2, k = 0.1 / T.len, L = [{ x: m[0], z: m[2], w: 2, d: T.len + 0.2, yaw: T.a, y0: Math.min(A.y, B.y) - 0.4, y1: A.y - (B.y - A.y) * k, y2: B.y + (B.y - A.y) * k }];
    for (let i = 0; i < n; i++) { const q = T.at((i + 0.5) / n); L.push({ x: q[0], z: q[2], w: 2.4, d, yaw: T.a, y0: q[1] + CY + RI + up, y1: q[1] + CY + RO + up, roof: true }); for (const o of [-1.27, 1.27]) L.push({ x: q[0] + C * o, z: q[2] - S * o, w: 0.3, d, yaw: T.a, y0: q[1] - 0.6, y1: q[1] + 1.8 }); } return L;
  }
  const D = domeOf(plot.d.mats, p), O = openings(plot, p), foot = footOf(D), W = D.R * 0.93, half = Math.asin(1.12 / W), L = [/* nobody goes under one on its feet: too low to stand */ { x: p.x, z: p.z, r: D.R * 0.97, y0: p.y - 20, y1: p.y, floor: true }, { x: p.x, z: p.z, w: D.R * 2, d: D.R * 2, y0: p.y, y1: p.y + D.H, y: p.y, dome: D, open: O.map((o) => o.a) }], E = O.map((o) => ((o.a % TAU) + TAU) % TAU).sort((a, b) => a - b), arcs = E.length ? E.map((a, i) => [a + half, (i + 1 < E.length ? E[i + 1] : E[0] + TAU) - half]) : [[0, TAU]];
  for (const [a, b] of arcs) { if (b - a < 1e-3) continue; const n = Math.ceil((b - a) * W / 1.2), s = (b - a) / n; for (let i = 0; i < n; i++) { const m = a + (i + 0.5) * s, more = Math.max(0, radiusAt(D, 1.2) * planAt(D, m, 1.2) - D.R) * Math.min(1, Math.min(m - a, b - m) / 0.4), U = W + more / 2; L.push({ x: p.x + Math.sin(m) * U, z: p.z + Math.cos(m) * U, w: 2 * U * Math.sin(s / 2) + 0.08, d: 0.3 + more, yaw: m, y0: p.y - 0.5, y1: p.y + 1.7 }); } }
  if (foot) for (const a of limbsAt(D, O.map((o) => o.a))) L.push({ x: p.x + Math.sin(a) * foot[0], z: p.z + Math.cos(a) * foot[0], r: foot[1], y0: p.y - 2.5, y1: p.y + 1.6 });
  for (const o of O) if (o.kind === 'door') L.push(...doorSolids(p, D.R, o.a, o.door)); return L;
}
const through = (s, x, y, z) => y < CY + RI && s.open.some((a) => x * Math.sin(a) + z * Math.cos(a) > 0 && Math.abs(x * Math.cos(a) - z * Math.sin(a)) < RI);
export function sight(s, a, b) {
  const D = s.dome, n = 28, side = (k) => { const x = a[0] + (b[0] - a[0]) * k - s.x, y = a[1] + (b[1] - a[1]) * k - s.y, z = a[2] + (b[2] - a[2]) * k - s.z, d = Math.hypot(x, z); return d >= D.R || y > heightAt(D, d) - EYE ? (through(s, x, y, z) ? 0 : 1) : y < 0.05 ? 1 : -1; }; let was = side(0); for (let i = 1; i <= n; i++) { const v = side(i / n); if (v && was && v !== was) return (i - 1) / n; if (v) was = v; } return 1;
}
const EYE = 0.5;                                                  // the eye keeps this far under a shell, or it would be lifted onto it (solidTop)
export const inside = (s, p) => { const d = Math.hypot(p[0] - s.x, p[2] - s.z), y = p[1] - s.y; return y > -0.6 && d < s.dome.R * 0.97 && y < heightAt(s.dome, d); };
// the highest one can stand there without one's head in the shell
export const headroom = (s, x, z, tall = 1.68) => { const d = Math.hypot(x - s.x, z - s.z); return d < s.dome.R * 0.97 ? s.y + heightAt(s.dome, d) - 0.1 - tall : 1e9; };

// ---- where they can go
// the ramp of a door that looks along a: as short as it can be without being steep. null: the ground is in the way
function rampOf(p, R, a, ground) { let last = null; for (let l = 1; l <= 12; l += 0.5) { const d = R + OUT + l, h = p.y - ground(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d); if (h < -0.4) return null; last = [l, round(Math.max(0, h))]; if (h <= STEEP * l) return last; } return last[1] > last[0] * 0.8 ? null : last; }
const segment = (x, z, A, B) => { const dx = B.x - A.x, dz = B.z - A.z, k = Math.min(1, Math.max(0, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - A.x - dx * k, z - A.z - dz * k); };
const doorAt = (p, R, a, d = 1) => ({ x: p.x + Math.sin(a) * (R + OUT + d), z: p.z + Math.cos(a) * (R + OUT + d) });
export function tubeAt(plot, A, B, ground) {
  const T = spanOf(A, B), gap = T.l - DOMES[A.t].R - DOMES[B.t].R, m = T.at(0.5), p = { t: 'tube', a: A.n, b: B.n, x: round(m[0]), y: round(m[1]), z: round(m[2]), r: +(T.a / RAD).toFixed(2) }; let why = '';
  if (plot.d.p.some((q) => q.t === 'tube' && ((q.a === A.n && q.b === B.n) || (q.a === B.n && q.b === A.n)))) why = 'There is a tube already'; else if (gap > FAR + 0.01) why = `Too far, ${FAR} m at most`; else if (gap < NEAR - 0.3) why = 'Too close'; else if (Math.abs(B.y - A.y) > SLOPE * T.len + 0.01) why = 'Too steep';
  if (!why) for (const [X, a] of [[A, T.a], [B, T.a + Math.PI]]) for (const o of openings(plot, X)) if (o.kind !== 'door' && Math.abs(turnTo(o.a, a)) < apart(DOMES[X.t])) why = o.kind === 'tube' ? 'Another tube is in the way' : 'A door is in the way';
  if (!why) for (const q of plot.d.p) { if (q === A || q === B) continue; if (isDome(q) && segment(q.x, q.z, A, B) < DOMES[q.t].R + RO + 0.3) why = 'A dome is in the way'; else if (q.t === 'tube') { const C = plot.piece(q.a), E = plot.piece(q.b); if (C && E && crosses(A, B, C, E)) why = 'Another tube is in the way'; } }
  if (!why) { const from = DOMES[A.t].R / T.l, to = 1 - DOMES[B.t].R / T.l; for (let k = 0; k <= 1.001; k += 0.1) { const v = from + (to - from) * k, x = A.x + (B.x - A.x) * v, z = A.z + (B.z - A.z) * v, u = (v * T.l - T.s) / T.len; if (ground(x, z) > A.y + (B.y - A.y) * u + 0.02) why = 'The ground is in the way'; } }
  if (!why && B.n !== undefined && !entries({ d: { p: [...plot.d.p, p] }, piece: (n) => plot.piece(n) }, A.n)) why = 'It would close the last door'; return { p, why };
}
function crosses(A, B, C, D) { if (A === C || A === D || B === C || B === D) return false; const s = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x); return s(A, B, C) * s(A, B, D) < 0 && s(C, D, A) * s(C, D, B) < 0; }
// the doors one can come in by, to dome n and all that is joined to it
export function entries(plot, n) { const seen = new Set([n]), L = [n]; let k = 0; while (L.length) { const p = plot.piece(L.pop()); if (!p) continue; k += openings(plot, p).filter((o) => o.kind !== 'tube').length; for (const q of plot.d.p) if (q.t === 'tube' && (q.a === p.n || q.b === p.n)) { const o = q.a === p.n ? q.b : q.a; if (!seen.has(o)) { seen.add(o); L.push(o); } } } return k; }
export function lockAt(plot, A, a, ground) {
  const D = DOMES[A.t], c = doorAt(A, D.R, a, 0), door = rampOf(A, D.R, a, ground); let why = ''; for (const o of openings(plot, A)) if (Math.abs(turnTo(o.a, a)) < apart(D)) why = o.kind === 'tube' ? 'A tube is in the way' : 'There is a door already'; if (!why && !door) why = 'The ground is in the way'; const m = doorAt(A, D.R, a); if (!why && blocked(plot, m, A)) why = 'Something is in the way';
  return { p: { t: 'lock', a: A.n, x: round(c.x), y: A.y, z: round(c.z), r: +(((a / RAD) % 360 + 360) % 360).toFixed(2), door: door || [1, 0] }, why };
}
const blocked = (plot, m, but) => plot.d.p.some((q) => { if (q === but) return false; if (isDome(q)) return Math.hypot(q.x - m.x, q.z - m.z) < DOMES[q.t].R + 0.6; if (q.t !== 'tube') return false; const A = plot.piece(q.a), B = plot.piece(q.b); return A && B && segment(m.x, m.z, A, B) < RO + 0.8 && A !== but && B !== but; });
export function domeAt(plot, t, me, f, ground, low = -1e9, turn = 0, around = []) {
  const D = DOMES[t], R = D.R, domes = plot ? plot.d.p.filter(isDome) : []; let x = me.x + f.x * (R + 4), z = me.z + f.z * (R + 4), A = null, g = 1e9; for (const q of domes) { const k = Math.hypot(q.x - x, q.z - z) - DOMES[q.t].R - R; if (k < g) { g = k; A = q; } }
  if (A && g < FAR) { const l = Math.hypot(x - A.x, z - A.z), k = Math.max(l, DOMES[A.t].R + R + NEAR), u = l > 0.05 ? { x: (x - A.x) / l, z: (z - A.z) / l } : f; x = A.x + u.x * k; z = A.z + u.z * k; } else A = null;
  let hi = ground(x, z), lo = hi, why = ''; for (const r of [R * 0.5, R * 0.8, R * 1.05]) for (let i = 0; i < 12; i++) { const h = ground(x + Math.sin(i * TAU / 12) * r, z + Math.cos(i * TAU / 12) * r); hi = Math.max(hi, h); lo = Math.min(lo, h); }
  const p = { t, x: round(x), y: round(Math.max(hi + 0.25, low)), z: round(z), r: 0, door: [1, 0] }; if (hi - lo > R * 0.8 + 1.5) why = 'Too steep'; let link = null;
  if (A && !why) { const T = spanOf(A, p), most = SLOPE * T.len; if (A.y - p.y > most) p.y = round(A.y - most); const k = tubeAt(plot, A, p, ground); if (!k.why) link = k.p; }      // where no tube can go it stands by itself
  if (!why) for (const q of plot?.d.p || []) {
    if (isDome(q)) { if (Math.hypot(q.x - x, q.z - z) < DOMES[q.t].R + R + NEAR - 0.05) why = 'Too close to another dome'; else for (const o of openings(plot, q)) { if (o.kind === 'tube' || (link && link.a === q.n && Math.abs(turnTo(o.a, link.r * RAD)) < apart(DOMES[q.t]))) continue; const m = doorAt(q, DOMES[q.t].R, o.a); if (Math.hypot(m.x - x, m.z - z) < R + 0.8) why = 'It would block a door'; } }
    else if (q.t === 'tube') { const C = plot.piece(q.a), E = plot.piece(q.b); if (C && E && segment(x, z, C, E) < R + RO + 0.3) why = 'A tube is in the way'; }
  }
  if (!why) for (const [ax, az, r] of around) if (Math.hypot(ax - x, az - z) < R + r) { why = 'Something is in the way'; break; }
  // its door looks at whoever builds it, or as near to that as it can
  const want = Math.atan2(-f.x, -f.z) + turn * Math.PI / 4, back = link ? Math.atan2(A.x - x, A.z - z) : null; let found = false; for (const o of [0, 1, -1, 2, -2, 3, -3, 4]) { const a = want + o * Math.PI / 4; if (back !== null && Math.abs(turnTo(a, back)) < apart(D)) continue; const d = rampOf(p, R, a, ground); if (!d || (plot && blocked(plot, doorAt(p, R, a), null))) continue; p.r = +(((a / RAD) % 360 + 360) % 360).toFixed(2); p.door = d; found = true; break; } if (!found && !why) why = 'No room for a door'; return { p, link, why };
}
