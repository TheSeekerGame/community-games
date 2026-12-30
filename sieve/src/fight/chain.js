// A weapon's shots, walked in flight: forks, what is let go at an end, and a way to fly for every word and everything that carries it. And read(): what each of its keys does.
//   read(weapon) -> { hit, move, dash: Key, crown, el }      Key: { move, mods, el, tree, when, end, then, kids, has(word) }      tree: the shots of it, from growTree()
//   new Chain(F) is the Arms of a fight that knows trees as well      .release(tree, from, dir, { by, side, reach, not, there })      .hit = (beast, h): called for whoever a shot of a tree meets (fight/hand.js)      .E: the Earth of the Hand, for stones and posts
// Directions are vectors; to the side means about the up of the one who fights, and `left`, `ahead` are his plane (F.you.e, F.you.n).
import { clamp, norm, cross, dot, smooth, dist as far, TAU } from '../core/math.js';
import { CARDS, headed } from '../craft/weapon.js';
import { Arms } from './arms.js';
import { rnd } from './bits.js';
import { ELEMENTS, makeShot, ready } from './shots.js';

const BEAM = [0.55, 0.9, 1], Q0 = { x: 0, y: 0, z: 0, w: 1 }, on = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const BASE = { ball: 'orb', needle: 'quill', wave: 'wave', mine: 'mine', bolt: 'bolt', disc: 'disc', ring: 'nova', throw: 'disc', rain: 'orb', post: 'mine' };      // the last three do not fly by themselves: the weapon thrown, stones from above, a post that shoots
const FLY = { ball: [15, 17], needle: [38, 26], wave: [19, 15], mine: [11, 8], bolt: [95, 20], disc: [24, 19], ring: [13, 3], throw: [20, 14], rain: [12, 12], post: [11, 8] };      // metres a second, and how far
const MOST = 64, OPEN = [0.54, 0.40], CUT = [1.6, 1.8], SHARE = 0.4;
// weapon -> the nodes of its tree, each with a shot as Arms flies it (S), made once when the weapon changes. S.dmg is only a share here: Hand.arm() makes it harm
//   N: { what, mods, path: [through forks], S, tint, cut: metres until it opens, kids: [N, N, N] | null, then: N | null, open: how wide }
export function growTree(w) {
  const make = (n, what, mods, path, deep, gone, tail, was) => {
    n = n || {}; const el = n.el || was || '', M = [...new Set([...mods, ...(n.mods || [])])], own = n.what || what || 'ball', has = (m) => M.includes(m), S = { ...ready(makeShot(BASE[own], { element: el, tint: el ? null : BEAM }), {}) }, forks = n.fork?.length ? n.fork : null, N = { what: own, mods: M, path, S, tint: S.tint.slice(), kids: null, then: null, deep, has, open: OPEN[Math.min(deep, 1)], cut: 0 }, [speed, range] = FLY[own];
    Object.assign(S, { n: 1, gap: 0, spread: 0, bounce: 0, speed, dmg: CARDS[own].one * SHARE ** deep * (tail ? 0.7 : 1), push: S.push + (has('push') ? 14 : 0) }); if (deep) { S.size *= 0.86 ** deep; S.burst *= 0.86 ** deep; } if (own === 'bolt') Object.assign(S, { path: 'line', look: 'spark', r: 0.55, size: 0.9 }); if (own === 'ring') { N.ring = { ...S, speed: deep || tail || forks ? 13 : 17, life: deep || tail ? 0.24 : 0.37 }; Object.assign(S, { path: 'line', look: 'seed', r: 0.3, pierce: 0, push: 1, dmg: 0 }); } if (own === 'needle') S.pierce = 1; if (own === 'throw') { M.push('return'); S.look = 'puff'; S.size = 0.12; } S.words = M; if (N.ring) N.ring.words = M;
    if (w.titan) { S.size *= 1.4; S.r *= 1.3; S.burst *= 1.3; } if (has('big')) { S.size *= 1.65; S.r *= 1.4; S.burst *= 1.4; if (N.ring) { N.ring.life *= 1.35; N.ring.size *= 1.5; } } const left = Math.max(4, range - gone); S.life = own === 'mine' ? 1.15 : left / S.speed;
    if (forks) { N.cut = CUT[Math.min(deep, 1)]; N.kids = forks.slice(0, 3).map((k, i) => make(k, own, M, [...path, i], deep + 1, gone + N.cut, false, el)); return N; }      // it only carries the others: what it does by itself, it does where it meets something first
    if (has('orbit')) { Object.assign(S, { path: 'ride', life: own === 'mine' ? 9 : 11, pierce: 999, again: 0.5, burst: 0, chain: 0, dmg: S.dmg * 0.3 }); S.size *= 0.72; } else if (has('return')) { Object.assign(S, { life: 9, pierce: 999, again: 0.5, dmg: S.dmg * 0.6 }); N.blast = S.burst; if (own !== 'mine') { S.burst = 0; if (S.path !== 'crawl') S.path = 'ride'; } } else if (has('ricochet')) { S.life = own === 'mine' ? 1 : (left + 3) / S.speed; N.leaps = 3; if (own === 'ball') { S.path = 'arc'; S.bounce = 4; S.life = 2.2; } if (own === 'mine') N.leaps = 2; else S.pierce = 0; if (own === 'disc' || own === 'needle' || own === 'bolt') S.bounce = 3; }
    if (has('seek') && own !== 'mine' && !has('orbit')) { S.seek = 1; S.life *= 1.3; }
    if (n.end === 'pool') S.linger = 2.4; else if (n.end === 'burst') S.burst = Math.max(S.burst + 0.7, 2.3); else if (n.end && typeof n.end === 'object') N.then = make(n.end, null, [], path, deep, gone + 4, true, el); return N;
  };
  return w.root ? make(w.root, null, [], [], 0, 0, false, w.element) : null;
}
export const walk = (N, f) => { if (!N) return; f(N); N.kids?.forEach((k) => walk(k, f)); walk(N.then, f); };

export class Chain extends Arms {
  constructor(F) { super(Object.create(F, { harm: { value: (o, h) => { const d = F.harm(o, h); if (h.shot?.words) this.hit?.(o, h); return d; } } })); this.rel = 0; this.hurtBy = new Map(); this.rings = []; this.posts = []; this.E = null; this.hit = null; }
  clear(side) { super.clear(side); this.rings.length = this.posts.length = 0; this.hurtBy.clear(); }
  get up() { return this.F.you.up; }
  turn_(d, a) { const u = this.up, c = Math.cos(a), s = Math.sin(a), x = cross(u, d), k = dot(u, d) * (1 - c); return [0, 1, 2].map((i) => d[i] * c + x[i] * s + u[i] * k); }      // + is to the left of who looks along d
  level(d) { const u = this.up, k = dot(d, u); return norm([d[0] - u[0] * k, d[1] - u[1] * k, d[2] - u[2] * k]); }
  to(a, b) { return this.level([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); }
  bearing(p) { const Y = this.F.you, d = [p[0] - Y.pos[0], p[1] - Y.pos[1], p[2] - Y.pos[2]]; return [Math.atan2(dot(d, Y.e), dot(d, Y.n)), Math.hypot(dot(d, Y.e), dot(d, Y.n))]; }
  round(o, a, r) { const { e, n } = this.F.you, s = Math.sin(a) * r, c = Math.cos(a) * r; return [0, 1, 2].map((i) => o.pos[i] + e[i] * s + n[i] * c); }
  foot(p) { return this.F.drop(p.slice()); }
  last() { return this.L[(this.next - 1 + this.L.length) % this.L.length]; }
  // let the tree go: from a place, along dir. reach: how far ahead the first body is
  release(N, from, dir, { by, side = 'you', reach = 8, not = null, there = false } = {}) { this.go(N, from, dir, { by, side, reach, not, there, rel: ++this.rel, dmg: 1 }); }
  go(N, from, dir, o) {
    const S = N.S, F = this.F, what = N.what, one = !N.kids, flat = this.level(dir); if (N.has('repeat') && !o.twice) F.later(0.24, () => this.go(N, from, dir, { ...o, twice: true, dmg: o.dmg * 0.6 })); if (this.mine() >= MOST) this.oldest((p) => !p.N.has('orbit'));
    if (one && what === 'rain') return this.rain(N, from, flat, o); if (one && what === 'post') return this.post(N, on(from, flat, 1.3)); if (what === 'ring' && one && !N.deep && !o.flown && !N.has('seek')) return this.ring(N, this.foot(o.tail || o.there || !o.by ? from : o.by.pos), o); let at = null, D = dir;
    if (what === 'mine') { const r = Math.min(9, o.reach); at = this.foot(N.has('orbit') && one ? this.round(o.by, this.count(N) * 2.1 + 0.6, 2.1) : on(from, flat, Math.max(1.2, one ? r - 1.1 - (N.has('ricochet') ? 1.5 : 0) + (N.has('return') ? 2.6 : 0) : r - 1))); }
    else if (S.path === 'arc') at = this.foot(on(from, flat, 1.5)); else if (one && S.bounce) D = norm(on(on([0, 0, 0], flat, Math.max(1.2, o.reach * 0.5)), this.up, -Math.max(0.3, F.above(from))));
    if (one && N.has('orbit')) { const L = this.L.filter((p) => p.on && p.N === N); if (L.length > 2) { const p = L.sort((a, b) => b.t - a.t)[0]; p.on = false; F.burst('flash', p.pos, S.tint, 0.4); } }
    if (one && N.has('seek')) { o = { ...o, aim: this.prey(from, o) }; if (what !== 'mine') D = norm(on(this.turn_(dir, N.path.length ? 0.35 * (1 - N.path.at(-1)) || 0.8 : 0.95), this.up, S.path === 'crawl' ? 0 : 0.45)); }
    this._loose({ by: o.by, S, from, dir: D, k: 0, i: 0, up: this.up, at, target: o.aim || null, side: o.side, dmg: o.dmg, N, o: { ...o, dir, from: from.slice() } });
  }
  _loose(q) { super._loose(q); if (q.S.path === 'beam') return; const p = this.last(); p.N = q.N || null; if (!p.N) return; Object.assign(p, { o: q.o, flown: 0, bent: 0, leaps: p.N.leaps || 0, b0: p.bounce, u: 0, gone: false, free: false, last: null, met: [] }); if (q.S.path === 'crawl') { const h = this.F.above(p.pos) - 0.35; for (let j = 0; j < 3; j++) p.was[j] = p.end[j] = p.pos[j] -= this.up[j] * h; } }
  mine() { let n = 0; for (const p of this.L) if (p.on && p.N) n++; return n; }
  count(N) { let n = 0; for (const p of this.L) if (p.on && p.N === N) n++; return n; }
  oldest(f) { let b = null; for (const p of this.L) if (p.on && p.N && f(p) && (!b || p.t > b.t)) b = p; if (b) { b.leaps = 0; this._over(b); } }
  // whom one that springs off goes to: rather to the side and back than on
  aside(p, o) { const v = this.level(p.vel); let b = null, m = 13; for (const a of this.F.actors) { if (a === o || !this.can(p.side, p.by, a) || p.met.includes(a.id)) continue; const l = far(a.mid, p.pos), q = l + 4 * Math.max(0, dot(this.to(p.pos, a.mid), v)); if (q < m) { m = q; b = a; } } return b; }
  // whom one that looks for somebody takes: each of a release another one, as long as there are enough
  prey(p, o) { const L = this.F.actors.filter((a) => this.can(o.side, o.by, a) && a !== o.not && far(a.mid, p) < 30).sort((a, b) => far(a.mid, p) - far(b.mid, p)), used = this.sought?.rel === o.rel ? this.sought : (this.sought = { rel: o.rel, n: 0 }); return L.length ? L[used.n++ % L.length] : o.not || null; }
  // how it flies until the next picture. Only its speed is set, Arms does the rest: so a mod works for whatever carries it
  lead(p, dt) {
    const N = p.N, S = p.S, v = p.vel, P = p.pos, B = p.by, o = p.o, u = this.up, s = Math.hypot(v[0], v[1], v[2]), put = (d, k, h = 0) => { for (let j = 0; j < 3; j++) v[j] = d[j] * k + u[j] * h; }; p.flown += s * dt; if (N.kids) { if (p.flown >= N.cut || (p.t + dt > p.life && !p.rest)) this.part(p); return; }
    const to = (g, most) => { const l = far(g, P) / dt, k = Math.min(1, most / (l || 1)) / dt; for (let j = 0; j < 3; j++) v[j] = (g[j] - P[j]) * k; };
    if (N.what === 'mine') { const T = p.rest && p.t > 0.35 ? (N.has('return') ? B : N.has('seek') ? p.target : null) : null; if (T) { const d = this.to(P, T.pos), q = this.foot(on(P, d, 3.4 * dt)); for (let j = 0; j < 3; j++) P[j] = q[j]; } return; }
    if (N.has('orbit')) {
      if (!p.u) { p.u = 1; [p.an, p.r0] = this.bearing(P); p.h0 = this.F.above(P); p.way = N.path.at(-1) === 2 ? -1 : 1; } const L = this.L.filter((q) => q.on && q.N?.has('orbit') && q.u && q.by === B).sort((a, b) => a.an - b.an), k = L.indexOf(p), n = L.length; let gap = 0; if (n > 1) gap = clamp((L[(k + 1) % n].an + L[(k - 1 + n) % n].an - 2 * p.an + (k === n - 1 ? TAU : 0) - (k === 0 ? TAU : 0)) * 0.5, -1.2, 1.2);
      const f = smooth(0, 0.7, p.t); p.an += dt * (3.3 * p.way + gap); if (Math.abs(p.an) > Math.PI) p.an -= TAU * Math.sign(p.an); to(on(this.round(B, p.an, p.r0 + (1.8 - p.r0) * f), u, p.h0 + (1.12 + 0.12 * Math.sin(p.t * 2.2 + p.ph) - p.h0) * f), 30); return;
    }
    if (N.has('return')) {                                      // a drop-shaped way: out on one side, back on the other
      const l = Math.min(FLY[N.what][1] * 0.8, o.reach + (N.blast ? 0.35 : 1.5)); p.u = Math.min(1, p.u + dt / (2.3 * l / S.speed + 0.25)); const w = p.u, a = Math.sin(Math.PI * w) * l, b = Math.sin(TAU * w) * 0.17 * l, x = this.turn_(o.dir, Math.PI / 2), k = smooth(0.45, 1, w), g = [0, 1, 2].map((j) => o.from[j] + (B.mid[j] - o.from[j]) * k + o.dir[j] * a + x[j] * b); if (S.path === 'crawl') { const h = dot([g[0] - P[0], g[1] - P[1], g[2] - P[2]], u); for (let j = 0; j < 3; j++) g[j] -= u[j] * h; } to(g, 70);
      if (!p.gone && w > 0.5) { p.gone = true; if (N.blast) this._area(p, N.blast, 0.6); } if (w >= 1) { p.on = false; this.F.burst('flash', P, S.tint, 0.6); if (N.then) this.then(p, null); } return;
    }
    if (N.has('ricochet') && S.path === 'arc' && p.bounce < p.b0) { p.b0 = p.bounce; const T = this.nearest(p.side, P, 9, p.last); put(T && !p.free ? this.to(P, T.mid) : this.level(v), 7.6, 4.3); }
    if (N.has('seek') && p.target && !p.target.dead) { const T = p.target.mid, d = norm([T[0] - P[0], T[1] - P[1], T[2] - P[2]]), k = 1 - Math.exp(-dt * (2.2 + p.t * 9) * Math.max(1, S.speed / 14) ** 1.3); for (let j = 0; j < 3; j++) v[j] += (d[j] * S.speed - v[j]) * k; if (S.path === 'crawl') put(this.level(v), S.speed); }
    if (p.t + dt > p.life) { p.leaps = 0; this._over(p); }
  }
  _area(p, r, k, not = null) { const S = p.S; this.area({ by: p.by, side: p.side, at: p.pos.slice(), r, dmg: S.dmg * p.dmg * k, mix: S.mix, push: S.push, element: S.element, tint: S.tint, shot: S, not }); }
  // it opens: three go on from here
  part(p) { const N = p.N, o = p.o, P = p.pos.slice(), n = N.kids.length - 1; p.on = false; this.F.X.glow(P, N.S.tint, 0.9, 1.1); this.F.burst('flash', P, N.S.tint, 0.5); N.kids.forEach((k, i) => this.go(k, P, this.turn_(o.dir, (n ? 1 - i * 2 / n : 0) * N.open), { ...o, twice: false, flown: true, dmg: p.dmg, reach: Math.max(2.2, o.reach - p.flown) })); }
  then(p, o) { let P = p.pos.slice(); const h = this.F.above(P); if (h < 0.8) P = on(P, this.up, 0.8 - h); const T = this.nearest(p.side, P, 12, o), d = T ? this.to(P, T.mid) : this.level(p.o.dir); if (o && p.N.then.what !== 'ring') P = on(o.mid, d, o.half + 0.5); this.go(p.N.then, P, d, { ...p.o, twice: false, tail: true, flown: false, not: o, reach: T ? far(T.pos, P) : 4, dmg: p.dmg }); }
  _over(p, o = null) {
    const N = p.N; if (!N) return super._over(p, o); if (N.kids) return this.part(p); const F = this.F, S = p.S, P = p.pos, u = this.up, met = o; if (!o && N.leaps && N.what === 'ball' && p.t < p.life - 0.03) { o = this.nearest(p.side, P, S.burst * 0.4 + 0.1, p.last); if (!o && p.last && F.above(P) > 0.1 && far(p.last.mid, P) < p.last.half + 1.3) { p.on = true; return; } }      // a ball goes off near somebody, before it meets him
    if (p.leaps > 0 && (o || N.what === 'mine')) {               // it is not over: it springs off, to somebody else if there is one, else aside
      p.leaps--; p.last = o; if (o) p.met.push(o.id); F.burst('hit', P, S.tint, 0.8); if (N.what === 'mine') { p.on = false; this._area(p, S.burst, 0.6); const k = p.leaps; this._loose({ by: p.by, S, from: on(P, u, 0.3), dir: p.o.dir, k: 0, i: 0, up: u, at: this.foot(on(P, this.level(p.o.dir), 2.3)), target: null, side: p.side, dmg: p.dmg * 0.7, N, o: p.o }); this.last().leaps = k; return; }
      const T = o ? this.aside(p, o) : null, d = T ? this.to(P, T.mid) : this.turn_(this.level(p.vel), (p.leaps & 1 ? -1 : 1) * 2.25); p.free = !T; if (S.burst) this._area(p, S.burst * 0.7, 0.5, met); p.on = true; const rise = S.path === 'crawl' ? 0 : S.path === 'arc' ? 5 : T ? dot([T.mid[0] - P[0], T.mid[1] - P[1], T.mid[2] - P[2]], u) / Math.max(0.1, far(T.mid, P)) * S.speed : S.speed * 0.12, k = S.path === 'arc' ? 6.4 : S.speed; for (let j = 0; j < 3; j++) { P[j] += d[j] * ((o?.half || 0) * 0.8 + 0.6); p.vel[j] = d[j] * k + u[j] * rise; } p.pierce = 0; p.hits = o ? 1 : 0; if (o) p.hitId[0] = o.id; if (p.free) p.life = Math.min(p.life, p.t + Math.max(0.2, 5 / S.speed)); return;
    }
    if (N.what === 'ring') { p.on = false; return this.ring(N, this.foot(P), p.o); } super._over(p, o); if (N.then) this.then(p, o);
  }
  // a ring over the ground. Those that turn back, stay, or come again smaller from whom they met
  ring(N, at, o) { const S = N.ring, F = this.F, r = S.speed * S.life, one = (at_, k, w, inward = false) => { const f = () => this.rings.push({ N, at: at_, n: F.normal(at_), r: r * k + 0.6, t: 0, T: S.life * (inward ? 1.3 : 1) * Math.sqrt(k), inward, o, hit: new Set(), dmg: o.dmg * (k < 1 ? 0.5 : 1) }); if (w) F.later(w, f); else f(); }; if (N.has('orbit')) { for (let i = 0; i < 4; i++) one(o.by?.pos || at, 0.34, i * 0.42); return; } one(at, 1, 0); if (N.has('return')) one(at, 1, S.life + 0.05, true); if (N.has('ricochet')) { const T = this.nearest(o.side, at, r + 1), q = T ? this.foot(T.pos) : at; one(q, 0.5, S.life * 0.9); one(q, 0.32, S.life * 1.6); } if (N.then) F.later(S.life, () => this.go(N.then, on(at, this.up, 1), o.dir || F.you.aim, { ...o, tail: true })); if (N.S.linger) this.pool({ side: o.side, by: o.by, at, r: 1.7, secs: N.S.linger, dmg: S.dmg * 0.2, mix: S.mix, element: S.element, tint: S.tint }); }
  _rings(dt) { for (let i = this.rings.length - 1; i >= 0; i--) { const q = this.rings[i], S = q.N.ring; q.t += dt; const f = q.t / q.T; if (f >= 1) { this.rings.splice(i, 1); continue; } const k = q.inward ? 1 - f : 1 - (1 - f) ** 1.5, rr = q.r * k; this.F.X.mark(q.at, q.n, { r: q.r + 0.3, kind: 'wave', k: rr / (q.r + 0.3), color: S.tint, power: 1.9 * (1 - 0.55 * f) }); this.each(q.o.side, (b) => { const d = far(b.pos, q.at) - b.half; if (q.hit.has(b) || d > q.r || (q.inward ? d < rr : d > rr + 0.3)) return; q.hit.add(b); this.F.harm(b, { by: q.o.by, side: q.o.side, dmg: S.dmg * q.dmg, mix: S.mix, element: S.element, push: q.inward ? -S.push : S.push, dir: this.to(q.at, b.pos), pos: b.mid, shot: S }); }); } }
  // stones from above on whoever stands ahead
  rain(N, from, dir, o) { const E = this.E, F = this.F, S = N.S, big = N.has('big'), n = big ? 4 : 6, r = N.deep ? 1.1 : 1.7, T = this.nearest(o.side, on(from, dir, Math.min(6, o.reach)), 7), p = this.foot(T ? T.pos : on(from, dir, 4)); if (!E) return; for (let i = 0; i < n; i++) { const at = this.foot(this.round({ pos: p }, i * 2.4, i ? r * Math.sqrt((i + 0.3) / n) : 0)), s = (big ? 0.62 : 0.36) * rnd(1.2, 0.8); F.later(0.06 + i * 0.07, () => E.P.fall(at, s, E.soil(), () => { const q = E.flat(at); E.crash(q, s * 3); F.shake(at, 0.4); this.area({ by: o.by, side: o.side, at: on(at, this.up, 0.4), r: 0.6 + s, dmg: S.dmg * o.dmg * 0.34, mix: S.mix, element: S.element, push: S.push, tint: S.tint, shot: S, hush: true }); if (N.then && !i) this.go(N.then, on(at, this.up, 1), dir, { ...o, tail: true, reach: 5 }); })); } if (S.linger) this.pool({ side: o.side, by: o.by, at: p, r, secs: S.linger, dmg: S.dmg * 0.2, mix: S.mix, element: S.element, tint: S.tint }); }
  // a post that shoots by itself for four seconds
  post(N, p) { if (this.posts.length > 5) this.posts.shift(); const S = N.S, shot = N.shot ||= growTree({ root: { what: 'needle', mods: N.mods }, element: S.element }); shot.S.dmg = S.dmg / 5; shot.S.mix = S.mix; const at = this.foot(p); this.E?.puff(at, 6, 1.6); this.posts.push({ at, t: 0, wait: 0.3, shot }); }
  _posts(dt) { const F = this.F, u = this.up, IRON = [0.055, 0.053, 0.06]; for (let i = this.posts.length - 1; i >= 0; i--) { const p = this.posts[i]; p.t += dt; const k = smooth(0, 0.15, p.t) * (1 - smooth(3.8, 4.1, p.t)); if (p.t > 4.1) { this.posts.splice(i, 1); continue; } const q = this.E?.stand || Q0; this.E?.P.put(on(p.at, u, 0.42 * k - 0.1), q, [0.16, 1.1, 0.16], IRON); this.E?.P.put(on(p.at, u, k), q, [0.26, 0.2, 0.26], p.shot.S.element ? p.shot.S.tint : IRON); if ((p.wait -= dt) > 0 || p.t > 3.7) continue; p.wait = 0.42; const f = on(p.at, u, 1.05), T = this.nearest('you', f, 16); if (T) this.release(p.shot, f, norm([T.mid[0] - f[0], T.mid[1] - f[1], T.mid[2] - f[2]]), { by: F.you, reach: far(T.mid, f) }); } }
  // the second and further pieces of one release do half to the same body
  _met(p, o, s) { if (!p.N) return super._met(p, o, s); const k = `${p.o.rel}|${o.id}`, was = this.hurtBy.get(k), d = p.dmg; if (was && was !== p) p.dmg *= 0.5; else { if (this.hurtBy.size > 400) this.hurtBy.clear(); this.hurtBy.set(k, p); } const r = super._met(p, o, s); p.dmg = d; return r; }
  update(dt, slow) {
    for (const p of this.L) if (p.on && p.N) this.lead(p, dt); super.update(dt, slow); this._rings(dt); this._posts(dt); const X = this.F.X, E = this.E;
    for (const p of this.L) { if (!p.on || !p.N || p.rest) continue; const N = p.N, S = p.S, e = S.element; if (N.what === 'bolt') X.streak(N.has('orbit') ? p.by.mid : p.was, p.pos, { color: S.tint, wide: 0.085, power: 2.2, life: N.has('orbit') ? 0.07 : 0.3, kind: 'bolt' }); if (!E || !e || (p.bent += dt) < 0.045) continue; p.bent = 0; if (e === 'fire') E.bit(2, 5, p.pos, { out: 0.5, up: 1.1, wide: 0.1, life: 0.42, size: 0.05, color: S.tint }); else E.bit(1, e === 'ice' ? 3 : e === 'acid' ? 1 : 5, p.pos, { out: e === 'shock' ? 2.2 : 0.4, up: 0.3, wide: 0.12, life: e === 'shock' ? 0.16 : 0.6, size: 0.05, color: S.tint }); }
  }
}

// ---- a weapon by its three keys
const SHOTS = new Set(Object.keys(BASE)), DOES = new Set(['whirl', 'lunge', 'slam', 'flurry', 'hook', 'leap']);
class Key { constructor(o) { Object.assign(this, { move: null, mods: [], el: null, tree: null, when: 'blow', end: null, then: null }, o); } has(m) { return this.mods.includes(m); } get on() { return !!(this.move || this.tree || this.tail || this.mods.length || this.end || this.then); } }
// what each key does, its tree of shots grown
export function read(w) {
  const titan = w.crown === 'titan', parts = (n) => { const M = (n.mods || []).filter(Boolean), el = M.filter((m) => ELEMENTS[m]?.tint).at(-1); return { el, mods: M.filter((m) => !ELEMENTS[m]?.tint) }; };
  const shot = (n) => { const p = parts(n), t = n.then; return { what: SHOTS.has(n.do) ? n.do : undefined, el: p.el, mods: p.mods, fork: n.fork?.length ? n.fork.map(shot) : null, end: p.mods.includes('pool') ? 'pool' : p.mods.includes('burst') ? 'burst' : t && SHOTS.has(t.do) ? shot(t) : null }; };
  const key = (n, was, deep = 0) => {
    if (!n) return new Key({ el: was }); const p = parts(n), el = p.el || was, end = p.mods.includes('pool') ? 'pool' : p.mods.includes('burst') ? 'burst' : null; let then = n.then && deep < 3 ? n.then : null; if (SHOTS.has(n.do)) return new Key({ el, tree: growTree({ root: shot(n), element: el, titan }), then: then && DOES.has(then.do) ? key(then, el, deep + 1) : null });
    const mods = [...p.mods]; let tree = null; if (n.fork?.length) { const K = n.fork.filter(Boolean), f = K.filter((k) => SHOTS.has(k.do)); if (f.length) tree = growTree({ root: { what: f[0].do, mods: [], fork: f.map(shot) }, element: el, titan }); if (f.length < K.length) mods.push('split'); for (const k of K) if (!SHOTS.has(k.do)) for (const m of parts(k).mods) if (!mods.includes(m)) mods.push(m); } return new Key({ el, move: DOES.has(n.do) ? n.do : null, mods, end, tree, then: then && !SHOTS.has(then.do) ? key(then, el, deep + 1) : null, kids: mods.includes('split') ? n.fork.filter((k) => k && !SHOTS.has(k.do)).map((k) => { const q = parts(k); return new Key({ el: q.el || el, move: DOES.has(k.do) ? k.do : DOES.has(n.do) ? n.do : null, mods: [...new Set([...p.mods, ...q.mods])], end: q.mods.includes('pool') ? 'pool' : q.mods.includes('burst') ? 'burst' : end, then: k.then ? key(k.then, el, deep + 1) : null }); }) : null, tail: then && SHOTS.has(then.do) ? growTree({ root: shot(then), element: el, titan }) : null });
  };
  const K = headed(w), crown = w.crown || null, hit = key(K.hit, null), move = key(K.move, hit.el), dash = key(K.dash, hit.el); if (hit.tail) { hit.tree = hit.tail; hit.tail = null; hit.when = hit.has('every') ? 'blow' : 'third'; } if (dash.tail) { dash.tree = dash.tail; dash.tail = null; }
  return { hit, move, dash, crown, el: hit.el || move.el || dash.el };
}
