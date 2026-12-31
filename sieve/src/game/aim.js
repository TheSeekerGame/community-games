// What the ship is pointed at, and what she keeps hold of.
//   Calm      the offer: which of the things near the nose is meant. It does not jump: a new one has to be clearly better for a moment, an old one stays a moment longer
//   Aim       the lock on top of it: Tab (LB, a tap) takes hold of the thing nearest to the nose, again of the next, after the last of none.
//             A lock stays while one turns, lands or looks at the map. It ends where it is reached, or with its system
//     .lock   null | { body: id, sun } | { sun }        sun: a sun's number, or -1, -2, -3 for an artefact
//     .held   the same found again this frame: a body of the system here, or a number, or null
// acts.aim (a body) and acts.aimSun (a number) say what E means now, locked or offered, as before.
import * as THREE from '../three.js';
import { len } from '../core/math.js';

const DEG = 180 / Math.PI, v = new THREE.Vector3();
export const RIM = 1.5, CONE = 4, BETTER = 3, TURN = 0.25, KEPT = 0.6, REST = 0.5;      // degrees by which the disc of the one already offered counts as wider, degrees round a body, degrees a new one has to be better, for how long; how long the old one is kept; how long the nose has to rest on a star
const ROUND = 6;                                                             // seconds after which Tab begins again at the nose
// how well the nose fits a body, in degrees, less is better. off: from its middle, size: half its width. On its disc it is meant, and of two discs the smaller one, which lies before the larger
export const fit = (off, size) => (off <= Math.max(size, 0.4) ? Math.min(size, 8) * 0.5 : 4 + off - size);

export class Calm {
  constructor() { this.at = null; this.next = null; this.t = 0; this.gone = 0; }
  // L: [{ id, off, size }], the first n of them -> the id offered, or null
  step(L, n, dt) {
    let best = null, bs = 1e9, mine = 1e9; for (let i = 0; i < n; i++) { const c = L[i]; if (c.off > c.size + CONE) continue; const s = fit(c.id === this.at ? Math.max(0, c.off - RIM) : c.off, c.size); if (s < bs) { bs = s; best = c.id; } if (c.id === this.at) mine = s; }
    if (this.at === null) { this.at = best; this.t = this.gone = 0; return best; }
    this.gone = mine < 1e9 ? 0 : this.gone + dt; if (best !== null && best !== this.at && mine - bs >= BETTER) { if (best !== this.next) { this.next = best; this.t = 0; } this.t += dt; if (this.t >= TURN) { this.at = best; this.next = null; this.gone = 0; } } else this.next = null;
    if (this.gone >= KEPT) this.at = null; return this.at;
  }
}
// the same for stars, which are points: the nose rests on one for half a second, then it is offered
export class Rest {
  constructor() { this.at = 0; this.next = 0; this.t = 0; }
  step(p, dt) { if (p === this.at) { this.next = p; this.t = 0; return p; } if (p !== this.next) { this.next = p; this.t = 0; } this.t += dt; if (this.t >= (p ? REST : KEPT)) { this.at = p; this.t = 0; } return this.at; }
}

export class Aim {
  constructor(game) { this.g = game; this.lock = null; this.held = null; this.calm = new Calm(); this.star = new Rest(); this.L = []; this.n = 0; this.round = new Set(); this.at = -99; game.bus?.on('ui-touch', (d) => { if (d.tap) this.tap(d.tap[0], d.tap[1]); }); }
  // take hold of a body of this system or of a sun; null lets go
  hold(to) { const g = this.g; this.lock = !to ? null : typeof to === 'number' ? { sun: to } : { body: to.id, sun: g.sys.p }; this.held = to || null; }
  is(to) { return !!to && this.held === to; }
  // find it again, or find that it is done with
  _find() {
    const g = this.g, L = this.lock; if (!L) return this.held = null; if (L.body === undefined) { if (L.sun === g.sys?.p) this.lock = null; return this.held = this.lock ? L.sun : null; }
    const b = g.sys?.p === L.sun ? g.sys.bodies.find((x) => x.id === L.body) : null; if (!b || (b === g.body && b._k < 1)) this.lock = null; return this.held = this.lock ? b : null;
  }
  // the bodies one could mean, with their angles from the nose
  _bodies(hit) {
    const g = this.g, f = g.flight, L = this.L; this.n = 0; if (!g.sys) return; const fx = v.set(0, 0, 1).applyQuaternion(f.q).x, fy = v.y, fz = v.z, R = g.body?.world.radius, wall = hit ? Math.hypot(hit[0] * R - f.pos[0], hit[1] * R - f.pos[1], hit[2] * R - f.pos[2]) : 1e18;
    for (const b of g.sys.bodies) { if (b === g.body ? b._k < 3.4 : b._d > wall) continue; const p = g.inFrame(b.pos), x = p[0] - f.pos[0], y = p[1] - f.pos[1], z = p[2] - f.pos[2], l = Math.hypot(x, y, z) || 1, o = L[this.n] || (L[this.n] = { id: null, off: 0, size: 0 }); this.n++; o.id = b; o.off = Math.acos(Math.max(-1, Math.min(1, (x * fx + y * fy + z * fz) / l))) * DEG; o.size = Math.asin(Math.min(1, b.world.radius / l)) * DEG; }
  }
  // every frame at the helm: what E means
  update(dt) {
    const g = this.g, A = g.acts, f = g.flight, D = g.deep; A.aim = null; A.aimSun = 0; const held = this._find(); if (f.landed || f.state !== 'fly') return; const hit = g.body ? A._faces() : null; this._bodies(hit);
    const b = this.calm.step(this.L, this.n, dt), day = g.place && g.place.air.air.density && f.alt < g.place.air.top && g.sky.clock.night < 0.6;
    // out in the dark there is always one to go to; looking into this system, not past it, there is none
    let s = b || hit || day ? 0 : g.face.byDoor() || D.aim || (D.on ? g.toCourse || D.near || D.from : 0); if (s && g.sys && !g.body && s !== g.toCourse) { const l = len(f.pos) || 1; v.set(0, 0, 1).applyQuaternion(f.q); if (-(v.x * f.pos[0] + v.y * f.pos[1] + v.z * f.pos[2]) / l > 0.8) s = 0; } s = this.star.step(s, dt); if (b) s = 0;
    const ahead = g.guild?.ahead && !g.auto; if (held) { if (typeof held === 'number') A.aimSun = ahead ? 0 : held; else A.aim = held; } else { A.aim = b; A.aimSun = ahead || s === g.sys?.p ? 0 : s; }
  }
  // all that Tab goes through, the nearest to the nose first
  _all() {
    const g = this.g, f = g.flight, D = g.deep; this._bodies(g.body ? g.acts._faces() : null); const L = []; for (let i = 0; i < this.n; i++) L.push([this.L[i].id, Math.max(0, this.L[i].off - this.L[i].size)]);
    const E = g.stage.eye, n = new THREE.Vector3(0, 0, 1).applyQuaternion(f.q); for (const p of new Set([g.acts.aimSun, D.aim, g.toCourse, ...(D.on ? [D.near, D.from] : [])])) { if (!p || p === g.sys?.p) continue; const q = D.toward(p); v.set(q[0] - E[0], q[1] - E[1], q[2] - E[2]); L.push([p, v.angleTo(n) * DEG]); }
    return L.sort((a, b) => a[1] - b[1]);
  }
  next() {
    const g = this.g; if (g.flight.state !== 'fly') return; if (g.t - this.at > ROUND) { this.round.clear(); if (this.held) this.round.add(this.held); } this.at = g.t;
    const q = this._all().find(([x]) => !this.round.has(x)); if (!q) { this.round.clear(); g.bus.emit(this.held ? 'ui-move' : 'ui-no', {}); this.hold(null); return; } this.round.add(q[0]); this.hold(q[0]); g.bus.emit('ui-pick', {}); g.face.did('lock');
  }
  // a finger on the glass: the body under it, the smaller one before the larger. Again on the same one: let go
  tap(x, y) {
    const g = this.g, f = g.flight; if (g.mode !== 'helm' || g.charting || g.ui?.busy || g.first?.on || f.state !== 'fly') return; let best = null, bd = 1e9;
    const at = (id, p, R) => { const s = g.face.screen(p); if (!s) return; const d = Math.hypot(s.x - x, s.y - y), r = Math.max(26, s.px * R), k = d + r * 0.5; if (d < r && k < bd) { bd = k; best = id; } };
    this._bodies(g.body ? g.acts._faces() : null); for (let i = 0; i < this.n; i++) at(this.L[i].id, g.inFrame(this.L[i].id.pos), this.L[i].id.world.radius); if (!best) for (const p of [g.acts.aimSun, g.deep.aim]) if (p) at(p, g.deep.toward(p), 0);
    if (!best) return; const off = this.is(best); this.hold(off ? null : best); g.bus.emit(off ? 'ui-move' : 'ui-pick', {}); if (!off) g.face.did('lock');
  }
}
