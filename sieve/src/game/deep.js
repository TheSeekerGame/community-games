// Out among the suns. One unit of the lattice is UNIT meters, so a system and the wall of suns
// it belongs to are one space: fly out past the last world and you are between the stars; come
// slowly near a sun and you are in its system. Nothing is a cutscene, and the hand can take
// the helm at any moment.
//   deep.on            between suns; deep.pos: where, lattice units (doubles). The ship's own place is then [0, 0, 0]
//   deep.speed         lattice units a second (said to people as light years)
//   deep.aim           the sun the nose points at, or 0; also from inside a system
//   deep.where(out)    where the ship is in the lattice, always
// The course: game.toCourse is the sun marked, game.auto whether the ship is taking you there.
import { CALM } from './flight.js';
import * as THREE from '../three.js';
import { D, PR, COUNT, DEEPEST, nameOf, tierOf, numberAt, nextPrime } from '../core/numbers.js';
import { seedOf } from '../core/hash.js';
import { SunList } from '../space/stars.js';
import { clamp, damp, smooth, len, sub, add } from '../core/math.js';
import { toBody, fromBody, makeSystem } from '../universe/system.js';
import { sunAt, latticeToScene, sceneToLattice, sunLum, starColor, setCam } from '../space/lattice.js';
import { A } from '../gfx/composite.js';
import { artefacts, season } from '../guild/rules.js';

export const UNIT = 2e7;
const LOW = 0.02, HAND = 34, BEND = 2.6, SPOOL = 13, CRUISE = 650;      // by hand: the slowest she goes, the fastest (a better engine: more), how gently it begins, the seconds until all of it. CRUISE: the ship's own best, when she takes one somewhere
export const edgeOf = (tier) => (1.15e6 + Math.max(0, tier - 1) * 0.72e6 + 0.8e6) * 1.4 / UNIT;      // how far a system reaches
const TOUCH = 1.1, LONG = 9000;                                               // a way longer than this is flown faster, the longer it is
const v = new THREE.Vector3(), Q = new THREE.Quaternion();
// a course is a sun's number, or -1, -2, -3: one of the three artefacts of this season
const artOf = (p) => artefacts(season(Date.now() / 1000).n)[-1 - p], spotAt = (p, out) => { if (p >= 0) return sunAt(p, out); const a = artOf(p).at; out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; return out; }, stopAt = (p) => artOf(p).r * 1.55;

export class Deep {
  constructor(game) {
    const g = this.g = game; this.on = false; this.pos = [0, 0, 100]; this.speed = 0; this.aim = 0; this.from = 0; this.gear = 0; this.env = 0; this.tick = 0; this.near = 0; this.nearD = 1e9; this.baked = 0; this.pull = 1;
    const f = this.field = g.stars.field({ near: 90 }); this.root = f.root; this.root.userData.at = [0, 0, 0]; this.root.visible = false; g.stage.scene.add(this.root); f.power = 2.2;
    this.lit = { dir: [0, 1, 0], color: [0, 0, 0] }; this.list = new SunList(4096); this.far = new SunList(1024); this.n = 0; this.lp = [1e9, 0, 0]; this.dir = [0, 0, 1]; this.q = [0, 0, 0]; this.sun = [0, 0, 0]; this.w = [0, 0, 0];
    const big = []; for (let i = 0; i < COUNT; i++) if (D[PR[i]] >= 5) big.push(PR[i]); const B = this.big = new SunList(big.length); B.c = big.length; big.forEach((p, i) => { B.n[i] = p; B.t[i] = D[p]; sunAt(p, B.at, i * 3); });     // the great ones can be picked out from anywhere
  }
  // the ship in the system's frame, meters from the sun
  local() { const g = this.g, b = g.body; return b ? add(fromBody(b, g.flight.pos, g.sky.now()), b.pos) : g.flight.pos; }
  where(out = this.w) { if (this.on) { out[0] = this.pos[0]; out[1] = this.pos[1]; out[2] = this.pos[2]; return out; } if (!this.g.sys) return out; sunAt(this.g.sys.p, out); const l = sceneToLattice(this.local()); for (let i = 0; i < 3; i++) out[i] += l[i] / UNIT; return out; }
  // which way the nose points, lattice axes
  nose(out = this.dir) { const g = this.g; v.set(0, 0, 1).applyQuaternion(g.flight.q); let d = [v.x, v.y, v.z]; if (g.body) d = fromBody(g.body, d, g.sky.now()); const l = sceneToLattice(d); out[0] = l[0]; out[1] = l[1]; out[2] = l[2]; return out; }
  distTo(p) { const w = this.where(), s = spotAt(p, this.q); return Math.hypot(s[0] - w[0], s[1] - w[1], s[2] - w[2]); }
  // a place in the scene that lies toward sun p, for a mark on the glass
  toward(p) { const g = this.g, w = this.where(), s = spotAt(p, this.q), d = latticeToScene([s[0] - w[0], s[1] - w[1], s[2] - w[2]]), l = len(d) || 1; let o = [d[0] / l, d[1] / l, d[2] / l]; if (g.body) o = toBody(g.body, o, g.sky.now()); const E = g.stage.eye; return [E[0] + o[0] * 1e9, E[1] + o[1] * 1e9, E[2] + o[2] * 1e9]; }
  // seconds until there, about
  eta(p) { const d = this.distTo(p), c = CRUISE * this.pull * (this.g.guild?.bonus('engine') ? 2 : 1), far = d > LONG ? LONG / c * Math.log(d / LONG) : 0; return this.on ? Math.log(1 + d / 0.05) / 1.9 + Math.max(0, Math.min(d, LONG) / c - 1) + far : 6 + Math.log(1 + Math.min(d, LONG)) * 1.1 + far; }

  // ---- the sun under the nose
  look(dt) {
    void dt; const g = this.g, w = this.where(); this.tick++; if (this.tick % 3) return; const slow = !this.on || this.speed < 90;
    if (!slow) { this.n = 0; this.lp[0] = 1e9; } else if (Math.hypot(w[0] - this.lp[0], w[1] - this.lp[1], w[2] - this.lp[2]) > 4 || g.stars.stale(this.list)) { this.lp = w.slice(); this.n = g.stars.gather(w, 46, this.list); }
    const d = this.nose(), here = g.sys?.p || 0; let best = 0, bs = 1, near = 0, nd = 1e9;
    const scan = (L, n) => { const P = L.at; for (let i = 0; i < n; i++) { const p = L.n[i]; if (p === here) continue; const x = P[i * 3] - w[0], y = P[i * 3 + 1] - w[1], z = P[i * 3 + 2] - w[2], l = Math.sqrt(x * x + y * y + z * z); if (l < nd) { nd = l; near = p; } const c = (x * d[0] + y * d[1] + z * d[2]) / l; if (c < 0.996) continue; const s = Math.acos(Math.min(1, c)) / 0.07 + Math.log(1 + l) * 0.10 - L.t[i] * 0.05 - (p === this.aim ? 0.18 : 0) - (p === g.toCourse ? 0.4 : 0); if (s < bs) { bs = s; best = p; } } };
    scan(this.list, this.n); if (w[2] < 12000) scan(this.big, this.big.c); else if (!near) { near = this.near; nd = this.tick % 30 && near ? this.nearD : this._shore(w); near = this.near || near; }
    const t = this._wall(w, d); if (t > 40) { const q = this.q; for (let i = 0; i < 3; i++) q[i] = w[i] + d[i] * t; const F = this.far, r = clamp(t * 0.035, 5, 34); g.stars.gather(q, r, F); if (F.wants) g.stars.far.wish(q, r); scan(F, F.c); }
    for (const a of artefacts(season(Date.now() / 1000).n)) { const x = a.at[0] - w[0], y = a.at[1] - w[1], z = a.at[2] - w[2], l = Math.hypot(x, y, z); if (l > a.r * 1.9 && Math.acos(clamp((x * d[0] + y * d[1] + z * d[2]) / l, -1, 1)) < Math.max(0.035, Math.atan(a.r * 0.8 / l))) best = -1 - a.i; }      // nothing out here is as large
    this.aim = best; this.near = near; this.nearD = nd; if (this.on && near) g.toSun = near;      // where a new visit would begin
  }

  // a sun of the wall abreast of the ship, when there is none close by: where the way would begin again. Its distance
  _shore(w) { const x = Math.abs(w[0]), y = Math.abs(w[1]), k = Math.max(2, Math.round(w[2] / 2)), h = clamp(x > y ? w[1] : w[0], -k, k), s = (v) => (v < 0 ? -k : k), p = nextPrime(x > y ? numberAt(s(w[0]), Math.round(h)) : numberAt(Math.round(h), s(w[1]))); if (!p) return 1e9; this.near = p; return this.distTo(p); }
  // how far along the nose the nearest wall of suns is; 0 if there is none
  _wall(w, d) { let best = 0; for (let s = 0; s < 4; s++) { const a = s & 1, k = s < 2 ? 1 : -1, c = k * w[a] - w[2] / 2, e = k * d[a] - d[2] / 2; if (Math.abs(e) < 1e-6) continue; const t = -c / e; if (t < 40 || (best && t > best)) continue; const z = w[2] + d[2] * t; if (z < 2 || t > 5000 || Math.abs(w[1 - a] + d[1 - a] * t) > z / 2) continue; best = t; } return best; }

  // ---- leaving and arriving
  check() {                                                      // every frame inside a system: past its edge?
    const g = this.g, S = g.sys; if (!S || g.body || g.flight.state !== 'fly') return; const p = g.flight.pos, r = len(p) / UNIT, E = edgeOf(S.tier), f0 = g.flight; if (!g.auto) return this._hold(p, r, E, f0); if (r < E * 1.06) return;
    const v0 = g.flight.speed / UNIT; this.where(this.pos); this.on = true; this.from = S.p; g.toSun = S.p; this.sys = S; { const L = this.lit, q = len(p), c = S.sun.color; for (let i = 0; i < 3; i++) { L.dir[i] = -p[i] / q; L.color[i] = c[i] * 7 / 5; } } this.near = S.p; this.nearD = r; this.speed = v0; this.grip(); this._auto = false; this.baked = 0;
    g.known[`sun${S.p}`] = 1; g.sys = null; g.course = null; const f = g.flight; f.course = null; f.pos[0] = f.pos[1] = f.pos[2] = 0; f.vel.set(0, 0, 0); this.root.visible = true; if (g.skyBox) g.skyBox.hidden = true; this.lp[0] = 1e9; this.field.near.at[0] = 1e9; this.field.u.uSkip.value = 0;
    if (g.auto) this.begin(); g.bus.emit('fold', { from: S.p, to: g.auto ? Math.max(0, g.toCourse) : 0, duration: g.auto ? this.eta(g.toCourse) : 0 });
  }
  // by hand there is no way out: from the edge on she slows, and stands still where she would leave. A card asks where to (game/leave.js)
  _hold(p, r, E, f) {
    const q = this.g.acts.leave, push = q.pushing, end = E * 1.06, out = f.vel.x * p[0] + f.vel.y * p[1] + f.vel.z * p[2] > 0; if (r < E || !out) { if (r < end) return; } else f.speed = Math.min(f.speed, 400 + (end - r) * UNIT * 2.2); if (r < end * 0.9995) return;
    const k = Math.min(1, end * 0.9994 / r); for (let i = 0; i < 3; i++) p[i] *= k; f.speed = f.set = f.throttle = 0; f.vel.set(0, 0, 0); q.edge(push);
  }
  // the hand takes over at the speed she has
  grip() { this.gear = this.speed > LOW ? clamp(Math.pow((this.speed - LOW) / (HAND * this.g.flight.fast), 1 / BEND), 0, 1) : 0; }
  begin() { const g = this.g, p = g.toCourse; this.pull = p > 0 && this.distTo(p) <= g.face.reachOf(p) ? 2 : 1; }          // the heart helps, toward its own kind
  // there: into the system of p, from where the ship is
  arrive(p) {
    const g = this.g, s = sunAt(p, this.sun), f = g.flight, l = latticeToScene([this.pos[0] - s[0], this.pos[1] - s[1], this.pos[2] - s[2]]), auto = g.auto && g.toCourse === p, from = this.from;
    this.on = false; this.root.visible = false; g.artefacts?.update(0, 0, { on: false, pos: this.pos, light: this.lit }); if (g.skyBox) g.skyBox.hidden = false; f.pos[0] = l[0] * UNIT; f.pos[1] = l[1] * UNIT; f.pos[2] = l[2] * UNIT; f.speed = Math.min(this.speed * UNIT, 2.5e6); f.set = Math.min(f.set, 0.5); f.throttle = 0.5; this._auto = false; f.course = null; f.held = false; this.speed = 0; this.env = 0; g.pipe.look.uWarp.value = 0; this.lp[0] = 1e9;
    g.enterSystem(p, this.sys); if (from && from !== p) g.ledger.add({ type: 'fold', from, to: p }); if (p === g.toCourse) { g.toCourse = null; g.auto = false; } if (auto) f.overlook(1.75 * Math.max(...g.sys.bodies.map((b) => Math.hypot(b.pos[0], b.pos[1], b.pos[2]))));      // all of it before her: where to next is for the player to say
    g.bus.emit('arrive', { system: g.sys }); g.save();
  }

  // ---- every frame between suns
  update(dt, I, piloted) {
    const g = this.g, f = g.flight, w = this.pos, c = g.auto ? g.toCourse || 0 : 0, swift = g.guild?.bonus('engine') ? 2 : 1; let D0 = 1e9, tier = 0, d = this.nose();
    if (c) {
      const s = spotAt(c, this.sun), x = s[0] - w[0], y = s[1] - w[1], z = s[2] - w[2]; D0 = Math.hypot(x, y, z); if (c > 0) tier = tierOf(c); const e = c > 0 ? edgeOf(tier) : stopAt(c) / 0.75, to = latticeToScene([x / D0, y / D0, z / D0]);
      const C = this._c || (this._c = { pos: [0, 0, 0], radius: 0, hold: 0, way: null }); for (let i = 0; i < 3; i++) C.pos[i] = to[i] * 1e12; f.course = C; const on = f.on;
      const fast = CRUISE * f.fast * this.pull * swift * (piloted && I.held('run') ? 2 : 1) * Math.max(1, D0 / LONG), brake = 1.9 * Math.max(0, D0 - e * 0.75) + 0.03, up = (this.speed + 0.05) * Math.exp(2.7 * dt); this.speed = Math.min(up, brake, fast, on > 0.985 ? 1e9 : 0.6 + 2 * smooth(0.9, 0.985, on)); if (on > 0.97) d = [x / D0, y / D0, z / D0];
      f.throttle = f.set = 0.4 + 0.6 * smooth(0, 6, Math.log(1 + this.speed)); this._auto = true;
    } else {
      f.course = null; if (this._auto) { this._auto = false; f.set = Math.min(CALM, this.gear); }      /* the hand takes over: calmly on */
      const m = piloted ? I.move[1] : 0, hard = piloted && f.lever(dt, m), run = piloted && I.held('run'), go = run ? 1 : f.set;      /* the same throttle as near worlds: it stays where it is set, Space is all of it */ this.gear = piloted ? this.gear + clamp(go - this.gear, -dt * (m < 0 ? 1.6 : 0.8), dt / SPOOL * (1 + 0.6 * f.boost)) : damp(this.gear, 0, 0.9, dt);      /* nobody at the helm: she drifts to a stop */ f.throttle = this.gear; const want = this.gear > 0.004 ? Math.min(LOW + HAND * f.fast * swift * (1 + 0.5 * f.boost) * Math.pow(this.gear, BEND), this._near(w)) : 0; this.speed = damp(this.speed, want, want < this.speed ? (hard ? 4.5 : 2.2) : 3, dt); if (!want && this.speed < 0.004) this.speed = 0;
    }
    const by = !c && g.guild?.near ? g.artefacts?.near(w)?.d ?? 9 : 9; for (let i = 0; i < 3; i++) w[i] += d[i] * Math.min(this.speed * dt, D0); if (by < TOUCH && this.speed > 0 && g.artefacts.near(w).d < by) { const k = Math.min(this.speed * dt, D0); for (let i = 0; i < 3; i++) w[i] -= d[i] * k; this.speed = this.gear = f.set = 0; }      // an artefact is as solid as it looks: up to it, not into it
    w[2] = clamp(w[2], -6600, DEEPEST - 6e4); { const m = Math.max(0, w[2]) / 2 + 6600; w[0] = clamp(w[0], -m, m); w[1] = clamp(w[1], -m, m); }      // down it never ends; away from the walls there is nothing to go to
    // near enough to a sun, and slow enough to mean it: its night is painted, and then we are there
    if (c < 0 && D0 < stopAt(c) + 0.6) { g.auto = false; g.toCourse = null; f.course = null; this.gear = f.set = 0; this._auto = false; this.speed = Math.min(this.speed, 0.3); }
    const p = c > 0 && D0 < Math.max(4, this.speed) ? c : this.speed < 3 && this.nearD < 2 ? this.near : 0; if (p) {
      const s = sunAt(p, this.sun), x = w[0] - s[0], y = w[1] - s[1], z = w[2] - s[2], r = Math.hypot(x, y, z), e = edgeOf(tierOf(p)); if (p !== c) this.nearD = r;
      if (g.skyBox && r < Math.max(e * 5, this.speed * 0.5)) { if (this.baked !== p) { this.baked = p; g.skyBox.bake([s[0] + x / r * e, s[1] + y / r * e, s[2] + z / r * e]); } else if (!g.skyBox.ready) g.skyBox.step(); }
      if (r < e && x * d[0] + y * d[1] + z * d[2] < 0) { if (!g.skyBox || (this.baked === p && g.skyBox.ready)) { this._draw(dt, d); return this.arrive(p); } const k = e / r; w[0] = s[0] + x * k; w[1] = s[1] + y * k; w[2] = s[2] + z * k; }
    }
    this._draw(dt, d);
  }
  _draw(dt, d) {
    const f = this.field, p = this.pos, sp = this.speed; this.env = damp(this.env, clamp(Math.log(Math.max(1, sp / 4)) / Math.log(100), 0, 1), 5, dt); const env = this.env;
    f.pos[0] = p[0]; f.pos[1] = p[1]; f.pos[2] = p[2]; f.frame.identity(); const st = this.g.calm ? 0 : Math.min(sp * 0.04, 5); f.streak[0] = d[0] * st; f.streak[1] = d[1] * st; f.streak[2] = d[2] * st; f.u.uBeta.value.set(d[0], d[1], d[2], this.g.calm ? 0 : 0.3 * env); f.nearR = 90; f.near.follow(p, 90, clamp(sp * 0.05, 3, 20)); this._close(); this._light(dt); this.g.artefacts?.update(dt, this.g.time || performance.now() / 1000, { on: true, pos: p, light: this.lit }); this.g.folding = env > 0.2 ? this : null;
  }
  // the sun we are coming to (or have just left) is not a dot but itself, with its worlds, long before its edge
  _close() {
    const g = this.g, w = this.pos, c = g.auto && g.toCourse > 0 ? g.toCourse : 0, o = this.off || (this.off = [0, 0, 0]); let p = this.sys?.sun.p || 0; const far = (q) => { const s = sunAt(q, this.sun); return Math.hypot(s[0] - w[0], s[1] - w[1], s[2] - w[2]); };
    let r = p ? far(p) : 1e9; if (r > 9) { p = 0; const q = c || (this.speed < 30 ? this.near : 0); if (q && q !== this.sys?.sun.p && (r = far(q)) < 7) { this.sys = makeSystem(q); this.sys.p = q; g.sysView?.set(this.sys); p = q; } else if (this.sys && !p) { this.sys = null; g.sysView?.set(null); } } else if (c && c !== p && r > 0.5 && far(c) < 7) { this.sys = makeSystem(c); this.sys.p = c; g.sysView?.set(this.sys); p = c; r = far(c); }
    const u = this.field.u.uSkip; if (!p) { u.value = 0; return; } const s = sunAt(p, this.sun), l = latticeToScene([w[0] - s[0], w[1] - s[1], w[2] - s[2]]); for (let i = 0; i < 3; i++) o[i] = l[i] * UNIT; u.value = r * UNIT < this.sys.sun.radius * 330 ? seedOf(p) | 0 : 0;      // its disc is wider than its dot
  }
  // the suns close by light the ship
  _light(dt) {
    const L = this.lit, w = this.pos; let x = 0, y = 0, z = 0, r = 0, g = 0, b = 0; const n = Math.min(this.n, 400); for (let i = 0; i < n; i++) { const P = this.list.at, dx = P[i * 3] - w[0], dy = P[i * 3 + 1] - w[1], dz = P[i * 3 + 2] - w[2], d2 = dx * dx + dy * dy + dz * dz + 0.12; if (d2 > 160) continue; const s = this.list.n[i], t = this.list.t[i], k = Math.pow(sunLum(s, t), 0.6) / d2, q = k / Math.sqrt(d2), C = starColor(s, t); x += dx * q; y += dy * q; z += dz * q; r += C[0] * k; g += C[1] * k; b += C[2] * k; }
    const l = Math.hypot(x, y, z) || 1, a = 1 - Math.exp(-dt * 4), s = 5.5 / (1 + 0.35 * (r + g + b)), to = [x / l, -z / l, y / l]; for (let i = 0; i < 3; i++) L.dir[i] += (to[i] - L.dir[i]) * a; const m = len(L.dir) || 1; for (let i = 0; i < 3; i++) L.dir[i] /= m; L.color[0] += (r * s + 0.10 - L.color[0]) * a; L.color[1] += (g * s + 0.11 - L.color[1]) * a; L.color[2] += (b * s + 0.14 - L.color[2]) * a;
  }
  // inside a system the suns around keep moving as you do
  sky() { const k = this.g.skyBox, L = this.g.pipe.look.uLift.value; this.black = damp(this.black || 0, this.on ? 1 : 0, 2, 1 / 60); L.set(0.012, 0.016, 0.026).multiplyScalar(1 - 0.7 * this.black);      /* between suns the dark is darker */
     if (this.on) A.uStarPow.value = 0; else if (k?.ready && this.g.sys) { setCam(k.u, this.where()); k.u.uSkip.value = seedOf(this.g.sys.p) | 0; } }
  name(p) { return p < 0 ? artOf(p).name : nameOf(p); }
  // by hand beside an artefact she goes no faster than one can look
  _near(w) { let most = 1e9; for (const a of artefacts(season(Date.now() / 1000).n)) { const d = Math.hypot(w[0] - a.at[0], w[1] - a.at[1], w[2] - a.at[2]) - a.r * 1.2; most = Math.min(most, 1.6 + Math.max(0, d) * 0.6); } if (most < 9 && this.g.artefacts) most = Math.min(most, 0.25 + 0.6 * Math.max(0, (this.g.artefacts.near(w)?.d ?? 9) - TOUCH * 0.8)); return most; }
}
void Q; void sub;
