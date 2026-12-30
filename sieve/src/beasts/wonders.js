// The stranger things the enemies of a world may do, one of them on six worlds in ten (clan.ways.odd), and the two rare ones. Each can happen to any body, so that they cross with all the rest (beasts/clan.js).
//   feud   there are two camps, and they fight each other until one meddles      foeOf(b, T, dt) -> whom it goes for
//   break  its parts come off one after another; with each it does less of one thing and more of another      breaks(b, hit)
//   join   a pack becomes one large body, and comes apart when it is hit hard enough      joins(b, dt) -> true: it is a part of another now, and does nothing of its own
//   land   it carries a piece of the ground, which takes the blows, and under which it lies until one is near (clan-ways.js)
//   Passer something very large that flies over one, and drops pieces      (which: genome.js oldOf; when: wild.js)
// All of it is told: a ring on the ground before anything lands, dust and light before a body changes.
import { clamp, norm, cross, len } from '../core/math.js';
import { far, flat } from '../life/creature-move.js';
import { makeCreature } from '../life/fauna.js';
import { Matrix4 } from '../three.js';
import { MOVES } from './moves.js';
import { STYLES } from './genome.js';

const odd = (b) => b.spec.clan?.ways?.odd, TAU = Math.PI * 2, HOT = [1, 0.22, 0.1], P = [0, 0, 0], D = [0, 0, 0], M4 = new Matrix4(), smooth = (k) => k * k * (3 - 2 * k);

// ---- two camps. Who is struck by you, or has you right before it, forgets the other
export function foeOf(b, T, dt) {
  if (odd(b) !== 'feud' || b.side !== 'wild' || b.form || b.raid || b.spec.where === 'cave') return T; if (T && b.hitBy === T && b.show > 3) b.angry = 9; b.angry = Math.max(0, (b.angry || 0) - dt); const f = b.rival; if (f && (f.dead || f.gone || f.hid || b.angry || far(f.pos, b.pos) > 36)) b.rival = null; if (b.angry || (T && !b.rival && far(T.pos, b.pos) < 9)) return T;
  if (!b.rival && (b.look = (b.look || 0) - dt) < 0) { b.look = 0.8; let m = 26; for (const o of b.F.actors) if (o.side === 'wild' && o.spec && !o.dead && !o.hid && o.spec.camp !== b.spec.camp && odd(o) === 'feud') { const d = far(o.pos, b.pos); if (d < m) { m = d; b.rival = o; } } } return b.rival || T;
}

// ---- what comes off. Land first, then what circles it, then the part that was hit
export function carries(b) { return !!b.c.plan.land && !b.c.pose.lost?.some((q) => q.land); }
export function breaks(b, h) {
  const X = b.c.plan, L = X.loose; if (!L?.length || b.spec.cls === 'small' || b.dead) return; const n = b.broke || 0, N = Math.min(L.length, b.spec.clan.old ? 5 : 3); if (n >= N || b.hp > b.max * (1 - (n + 1) / (N + 1))) return;
  const gone = b.c.pose.lost ||= [], left = L.filter((q) => !gone.some((g) => g.q === q)); if (!left.length) return; let q = left[0]; const own = X.land && q.set[0] === X.land.b, ring = q.ring; if (!own && !ring && h?.pos) { let m = 1e9; for (const o of left) { if (o.ring) continue; b.world(o.mid, P); const d = far(P, h.pos); if (d < m) { m = d; q = o; } } }
  const at = b.world(q.mid, [0, 0, 0]), F = b.F, r = q.r * b.k; b.broke = n + 1; F.remains?.from?.(b, q.set); gone.push({ q, set: q.set, p: q.p, at: q.at, land: own }); b.sph = b.sph.filter((s) => s.leg !== undefined || !q.set.includes(s.bone)); F.burst('shatter', at, b.tint, 0.6 + r); F.burst('blast', at, b.tint, 0.5 + r * 0.4); F.shake(at, 0.25 + b.size * 0.04); b.daze(0.8); if (own) return; if (ring && L.some((o) => !o.ring)) { b.haste = 6; return; }
  // it has lost what it did that with: a shooter its shot, the rest one of their blows. What is left it does faster
  const S = b.spec, L0 = S.moves, fly = L0.filter((m) => MOVES[m]?.flies), drop = fly.at(-1) || L0.at(-1), moves = L0.length > 1 ? L0.filter((m) => m !== drop) : L0; b.whole ||= S; b.spec = { ...S, moves }; b.reach_ = 0; b.shoots = moves.some((m) => MOVES[m]?.flies); if (!b.shoots && b.how.way !== 'melee') b.how = STYLES.brawler; b.speed *= 1.16; b.haste = 5; b.front = 0;
}

// ---- one body out of many. How they stand in it is the same on all of a world
const GROW = 0.45, SHAPES = ['tower', 'wheel', 'ball', 'arms'], shapeOf = (b) => SHAPES[Math.floor((b.spec.clan.tilt * 997) % 1 * 4)];
function slot(L, B, i, n, s, t, out) {      // [aside, ahead, up] of the i-th, in meters from the feet of the first
  const H = L.c.height * L.k, g = 0.95 + GROW, a = i / n * TAU; switch (B.shape) {
    case 'tower': out[0] = Math.sin(t * 1.3 + i * 0.8) * 0.12 * s * i; out[1] = Math.cos(t * 1.1 + i) * 0.1 * s * i; out[2] = H * 0.75 + s * g * (i + 0.1); break;
    case 'wheel': { const R = Math.max(H * 0.7, s * g * n / TAU + s * 0.35), w = a + t * 1.5; out[0] = 0; out[1] = Math.sin(w) * R; out[2] = R + Math.cos(w) * R; break; }
    case 'ball': { const y = 1 - (i + 0.5) / n * 2, q = Math.sqrt(1 - y * y), w = i * 2.4 + t * 0.7, R = Math.max(H * 0.6, s * 0.62 * Math.sqrt(n)) + s * 0.2; out[0] = Math.sin(w) * q * R; out[1] = Math.cos(w) * q * R; out[2] = R + y * R * 0.9; break; }
    default: if (i === n - 1 && n % 2) { out[0] = 0; out[1] = s * 0.4; out[2] = H * 0.8 + s * g; } else { const k = Math.floor(i / 2) + 1, e = i % 2 ? 1 : -1; out[0] = e * s * g * (0.35 + 0.75 * k); out[1] = s * 0.5 * k * (0.6 + 0.4 * Math.sin(t * 1.7 + e)); out[2] = H * 0.65 + s * 0.35 * k * (1 + Math.sin(t * 1.1 + e * 1.5)) * 0.8; }
  } return out;
}
const O = [0, 0, 0];
export function joins(b, dt) {
  if (odd(b) !== 'join') return false; const F = b.F, L = b.of;
  if (L) { const B = L.band; if (!B || L.dead || L.gone) { apart(b); return false; } const n = B.L.length, k = smooth(clamp(B.t / 0.9, 0, 1)), e = 1 - Math.exp(-dt * (4 + 14 * k)); slot(L, B, b.slot, n, b.c.plan.height * b.k, L.t, O); for (let i = 0; i < 3; i++) P[i] = L.pos[i] + L.x[i] * O[0] + L.f[i] * O[1] + L.up[i] * (O[2] - L.h); for (let i = 0; i < 3; i++) { P[i] = b.pos[i] + (P[i] - b.pos[i]) * e; b.f[i] = L.f[i]; } const l = len(P); for (let i = 0; i < 3; i++) b.up[i] = P[i] / l; b.alt = F.alt(P); b.lift = Math.max(0, l - F.terra.R - b.alt - b.h); b.vy = 0; b.vel[0] = b.vel[1] = b.vel[2] = 0; b._seat(0); b.dist = L.dist; b.state = 'fight'; const c = b.c; c.root.scale.setScalar(b.k * (1 + GROW * k)); c.flash = b.flash; c.want.speed = 0; c.light = 0.75 + 0.5 * F.night; c.alt = b.alt; if (b.dist < 90) c.update(dt, b.t); b._feel(); return true; }
  const B = b.band; if (B) {
    B.t += dt; B.L = B.L.filter((o) => !o.dead && !o.gone && o.of === b); B.L.forEach((o, i) => { o.slot = i; }); if (B.L.length < 2 || B.hurt > B.all * 0.26 || b.stun > 0 || b.frozen > 0 || b.state !== 'fight') { split(b); return false; }
    const k = smooth(clamp(B.t / 0.9, 0, 1)); b.k = B.k * (1 + 0.55 * k); b.half = B.half + B.wide * k; b.power = B.power * (1 + 0.16 * B.L.length * k); if (B.t < 0.95) { b.wait = Math.max(b.wait, 0.6); F.X.mark(b.at(0), b.up, { r: B.half + B.wide + 0.8, kind: 'ring', k, color: b.tint }); F.X.glow(b.mid, b.tint, 1 + 2 * k, 0.6 + k); for (const o of B.L) F.X.tail(o.mid, b.mid, b.tint, 0.05, 1.2 * (1 - k)); } else if (!B.done) { B.done = true; F.shake(b.pos, 0.4); F.burst('blast', b.mid, b.tint, 1.5); F.said('rouse', { by: b, pos: b.pos }); } return false;
  }
  b.alone = Math.max(0, (b.alone ?? 2) - dt); if (b.state !== 'fight' || b.alone || b.hid || b.move || b.elite || b.dist > 30 || b.spec.cls === 'large' || b.spec.cls === 'mighty') return false; if ((b.look = (b.look || 0) - dt) > 0) return false; b.look = 0.5; const N = []; for (const o of F.actors) if (o !== b && o.kin === b.kin && !o.dead && !o.hid && !o.of && !o.band && !o.elite && !((o.alone ?? 2) > 0.5) && far(o.pos, b.pos) < 14) { if (o.state !== 'fight') { if (o.state === 'notice') return false; continue; } if (o.id < b.id) return false; N.push(o); } if (N.length < 2) return false; N.length = Math.min(N.length, 7);
  b.band = { L: N, t: 0, hurt: 0, all: N.reduce((a, o) => a + o.max, b.max), k: b.k, half: b.half, power: b.power, shape: shapeOf(b), wide: b.c.height * 0.45 * Math.sqrt(N.length) }; b._break(); b.wait = 1.4; N.forEach((o, i) => { o.of = b; o.slot = i; o._break(); o.stun = o.frozen = 0; }); return false;
}
// each on its own again: thrown off, and dizzy
function apart(b, from = null) { b.of = null; b.alone = 8; b.stun = Math.max(b.stun, 1.1); b.c.root.scale.setScalar(b.k); if (from) { for (let i = 0; i < 3; i++) D[i] = b.pos[i] - from.pos[i]; flat(D, b.up); const a = b.id * 2.4; for (let i = 0; i < 3; i++) b.vel[i] = (D[i] + b.x[i] * Math.sin(a) + b.f[i] * Math.cos(a)) * 5; b.vy = 3; } }
function split(b) { const B = b.band; b.band = null; b.k = B.k; b.half = B.half; b.power = B.power; b.alone = 9; b._break(); b.stun = Math.max(b.stun, 1.1); for (const o of B.L) if (o.of === b) apart(o, b); b.F.burst('blast', b.mid, b.tint, 2.5); b.F.burst('stun', b.mid, [1, 0.95, 0.7], 2); b.F.shake(b.pos, 0.5); b.F.said('stun', { on: b, pos: b.mid }); }
export function struck(b, d) { const L = b.of || (b.band && b); if (L?.band) L.band.hurt += d; }

// ---- something flies over. It wants nothing of one: it goes its way from one edge of the land to the other, right over whoever is there, and pieces of it come down
export class Passer {
  constructor(F, spec, world, over) {
    this.F = F; this.spec = spec; this.side = 'wild'; this.c = makeCreature(spec, world); this.size = spec.size; this.tint = spec.colors.glow; this.power = 1; this.o = over.slice(); const u = norm(over), e = norm(cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), n = cross(u, e), a = F.r.next() * TAU; this.u = u; this.d = e.map((v, i) => v * Math.cos(a) + n[i] * Math.sin(a)); this.far = 230 + this.size * 4; this.s = -this.far; this.v = 11 + this.size * 0.22; this.t = 0; this.alt = F.alt(over); this.pos = over.slice(); this.mid = this.pos; this.up = u.slice(); this.f = this.d.slice(); this.fell = 0; this.next = 0; this.many = this.size > 45 ? 9 : 5; this.R = len(over); F.stage.add(this.c.root, this.pos); this.c.shadow(true); this.c.near(true); this.update(0, 0);
  }
  update(dt, t) {
    this.s += this.v * dt; this.t += dt; const F = this.F, a = this.s / F.terra.R, c = Math.cos(a), s = Math.sin(a), U = this.up, f = this.f, R0 = F.terra.R; for (let i = 0; i < 3; i++) { U[i] = this.u[i] * c + this.d[i] * s; f[i] = this.d[i] * c - this.u[i] * s; P[i] = U[i] * R0; } this.alt += (Math.max(F.alt(P), F.terra.sea ?? -1e9) - this.alt) * Math.min(1, dt * 0.5); const h = R0 + this.alt + 16 + this.size * 0.95 + Math.sin(this.t * 0.5) * this.size * 0.05; for (let i = 0; i < 3; i++) this.pos[i] = U[i] * h; const x = cross(U, f); M4.set(x[0], U[0], f[0], 0, x[1], U[1], f[1], 0, x[2], U[2], f[2], 0, 0, 0, 0, 1); this.c.root.quaternion.setFromRotationMatrix(M4); this.c.want.speed = Math.min(this.v, this.c.runSpeed); this.c.light = 0.7 + 0.5 * F.night; this.c.update(dt * 0.6, t);
    if (!this.said && this.s > -90) { this.said = true; F.said('rouse', { by: this, pos: this.pos, size: this.size }); } const Y = F.you, near = far(Y.pos, this.pos) - h + R0 + this.alt; if (this.s > -14 - this.size * 0.3 && this.fell < this.many && near < 60 && (this.next -= dt) < 0) { this.next = 0.45; this._drop(this.fell++); } if (this.s > this.far) this.gone = true;
  }
  _drop(i) {
    const F = this.F, Y = F.you, a = F.r.next() * TAU, r = F.r.range(3, 15), at = [0, 1, 2].map((j) => Y.pos[j]), e = norm(cross(this.up, this.d)); for (let j = 0; j < 3; j++) at[j] += (this.d[j] * Math.cos(a) + e[j] * Math.sin(a)) * r; F.drop(at); const up = norm(at), T = 1.15, R = 1.5; let n = 0; const from = this.pos.slice(), f = () => { const k = ++n / 34; F.X.mark(at, up, { r: R, kind: 'ring', k: Math.min(1, k), color: HOT }); const q = k * k, p = at.map((v, j) => v + (from[j] - v) * (1 - q)); F.X.glow(p, this.tint, 0.5, 1.6); if (n < 34) F.later(T / 34, f); else { F.burst('blast', at, this.tint, 1.6); F.burst('dust', at, null, 2); F.shake(at, 0.3); F.arms.area({ by: this, side: 'wild', at: at.map((v, j) => v + up[j] * 0.5), r: R, dmg: 10, mix: null, element: '', tint: this.tint, push: 6 }); if (i === 2) F.wild?.leaves?.(this, at.map((v, j) => v + up[j] * 0.6), up); } }; f();
  }
  dispose() { this.F.stage.remove(this.c.root); this.c.dispose(); }
}
