// What was ordered comes down from the sky in one parcel, near whoever ordered it. It belongs to one from the moment it is paid for; what has not come down yet is in work.C.parcel and is sent again after loading.
//   new Parcel(game)      send(ids)      update(dt) every frame      spot() -> { pos, normal } | null: free, even ground in sight near one, not in water, a cave or a dome      clear() on leaving a world      at: where it stands, or null
//   It waits until one is outside. No spot for LATE seconds: the goods fly in from above without it.
//   bus: `parcel` { what: 'fall' | 'slam' | 'open' | 'sit' | 'row' | 'home', i, pos }, `parcel-land` { pos }, `parcel-pop` { id, i }, `built` { gear: { id, mark, tints } } as each thing reaches one
// Its frame while it is here: y up out of the ground, z away from whoever ordered it. Times in seconds from the moment it was called down.
import * as THREE from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { lit, cast } from '../gfx/materials.js';
import { hex } from '../core/color.js';
import { clamp, lerp, smooth, norm, cross, dot, len } from '../core/math.js';
import { gearTool } from '../craft/gear-model.js';
import { markName } from '../craft/goods.js';

const { sin, cos, max, min, exp, hypot, PI, sqrt } = Math, DEG = PI / 180, k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1), out3 = (t) => 1 - (1 - t) ** 3, back = (t) => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2;
const FALL = 0.42, BOOM = 1.12, SLAM = 1.36, OPEN = 1.54, FIRST = 1.66, HANG = 0.42, FLY = 0.34, FROM = [30, 42, 84], LATE = 20, PALE = [0.92, 0.95, 0.94], COLD = [0.82, 0.95, 1];

// ---- the thing itself: a heavy narrow body of plain grey machinery under two flat blades, one pale and one dark, each a single plate on an arm hinged behind the crown.
// Measures in u: the body is 22 high, an arm 10, a blade 27. The blades move in the plane of x and y
const u_ = 0.115, ARM = 10, BLADE = 27, HINGE = [3.6, 21.6], TIP = [17.6, -1.2], SEGS = 6, G1 = hex('#33383f'), G2 = hex('#2a2e35'), G3 = hex('#1e2126'), G4 = hex('#131519'), VOID = hex('#0b0c10'), MET = { gloss: 0.35 }, MATT = { gloss: 0 };
const BODY = [[G2, [0, 7.2, 6.2, 1.6], [1.7, 7.2, 6.2, 1.6]], [VOID, [1.6, 5.2, 4.6, 1.2], [2.9, 5.2, 4.6, 1.2]], [G3, [2.8, 6, 5.2, 1.4], [3.9, 6, 5.2, 1.4]], [VOID, [3.8, 5.4, 4.8, 1.2], [4.9, 5.4, 4.8, 1.2]], [G3, [4.8, 6.1, 5.3, 1.5], [7.2, 7.3, 6.2, 1.7], [15.2, 7.6, 6.4, 1.7]], [VOID, [15.1, 7, 5.9, 1.5], [15.9, 7, 5.9, 1.5]],
  [G2, [15.8, 8.7, 7.2, 1.9], [17.5, 8.7, 7.2, 1.9], [18.4, 7.4, 6.2, 1.8]], [G3, [18.3, 4.6, 4.4, 1.2], [20.6, 4.2, 4, 1.2], [21.4, 2.6, 2.6, 0.8]], [G4, [21.3, 1.2, 1.2, 0.3], [22.4, 1.2, 1.2, 0.3]]];          // from below: colour, then rows of [height, half width, half depth, corner]
const BITS = [[-4.3, 7.6, 3, 6.8, 6.35, 1, G1], [0.1, 6.2, 4.6, 8.6, 6.35, 1, G1], [-4.3, 11.4, 1.6, 0.5, 6.9, 0.2, VOID], [4.6, 6.9, 1.9, 8, 6.3, 0.3, VOID], [-1.6, 16.1, 5, 0.9, 7.2, 0.3, VOID], ...[-4.6, 0, 4.6].map((x) => [x, 0, 2.2, 0.9, 6.25, 0.4, VOID])];          // on both its faces: x, y, width, height, z, depth
function bodyGeo() {
  const b = new Mesher().scale(u_ * 0.8, u_ * 1.1, u_ * 0.86), ring = ([y, w, d, c]) => [[w - c, y, d], [w, y, d - c], [w, y, -d + c], [w - c, y, -d], [-w + c, y, -d], [-w, y, -d + c], [-w, y, d - c], [-w + c, y, d]];
  for (const [c, ...L] of BODY) { const R = L.map(ring), a = R[0], z = R.at(-1); b.paint(c, c === VOID ? MATT : MET).grid(R, { wrap: true }); for (let i = 1; i < 7; i++) { b.tri(a[0], a[i + 1], a[i]); b.tri(z[0], z[i], z[i + 1]); } }
  for (const f of [1, -1]) { for (const [x, y, w, h, z, d, c] of BITS) b.push().translate(x, y, f * z).paint(c, c === VOID ? MATT : MET).box(w, h, d, { bevel: d > 0.5 ? 0.25 : 0 }).pop(); b.push().translate(HINGE[0] * f / 0.8, HINGE[1] / 1.1, 4.6).rotateX(PI / 2).paint(G4, { gloss: 0.5 }).lathe([[0, -1.2], [1.9, -1.2], [1.9, 1], [0, 1]], { sides: 10 }).pop(); }
  return b.build({ crease: 12 });
}
const segGeo = (k) => new Mesher().scale(u_ * 0.8, u_ * 1.1, u_ * 0.86).translate(4.6, 7.35 + k * 1.22, -6.5).paint(COLD, { glow: 2.6 }).box(1.15, 0.98, 0.16).build();
// a flat plate: stations along it as [x, outer edge, inner edge, half thickness]; its two halves meet in a ridge, the inner one darker
function plateGeo(L, outer, inner) { const b = new Mesher().scale(u_), R = L.map(([x, o, i, t]) => [[x, o, 0], [x, 0, t], [x, i, 0], [x, 0, -t]]); for (let k = 0; k < L.length - 1; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.paint(i % 3 ? inner : outer, { gloss: 0.45 }).quad(R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]); } return b.build({ crease: 8 }); }
const ARMS = [[-1, 0, 0, 0.3], [0, 1.6, -1.5, 0.8], [ARM - 1.5, 1.9, -1.5, 0.7], [ARM - 0.6, 0, 0, 0.3]], BLADES = [[-1.5, 0, 0, 0.15], [-0.2, 2.45, -2, 0.6], [8.5, 3.6, -2.7, 0.65], [BLADE - 1, 0.95, -0.7, 0.18], [BLADE, 0, 0, 0.01]], TINTS = [['#dfe8e7', '#93a3a6', '#eef5f4', '#a9babc'], ['#3a3f46', '#1e2126', '#474d55', '#24272d']];
// the angles, in degrees from pointing outward, that put a blade's tip where it holds the ground, its knee out and up; the body stands `up` u high
function reach(up, out = 0, high = 0) { const dx = TIP[0] + out - HINGE[0], dy = TIP[1] + high - HINGE[1] - up, d = min(hypot(dx, dy), ARM + BLADE - 0.01), a = Math.atan2(dy, dx) + Math.acos(clamp((ARM * ARM + d * d - BLADE * BLADE) / (2 * ARM * d), -1, 1)); return [a / DEG, Math.atan2(dy - ARM * sin(a), dx - ARM * cos(a)) / DEG]; }
const keys = (L, t) => { if (t <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (t < L[i][0]) { const k = (t - L[i - 1][0]) / (L[i][0] - L[i - 1][0]); return L[i][1].map((v, n) => lerp(L[i - 1][1][n], v, k)); } return L.at(-1)[1]; };
const CLOSED = [101, 91], STROKE = [[0, [50, 34]], [0.05, [40, 48]], [0.10, [-30, -8]], [0.145, [-62, -70]], [0.18, [-78, -93]], [0.24, [-80, -92]], [0.29, [-40, -70]], [0.34, [20, -6]], [0.38, [50, 34]]], ROW = [0.34, 0.72, 1.08];
class Machine {
  constructor(mat) {
    const mk = (g, p) => { const q = new THREE.Mesh(g, mat); this.all.push(q); p.add(q); return q; }, B = this.b = new THREE.Group(); this.all = []; mk(bodyGeo(), B); this.segs = Array.from({ length: SEGS }, (_, k) => mk(segGeo(k), B));
    this.arms = [1, -1].map((s, i) => { const T = TINTS[i].map(hex), side = new THREE.Group(), o = new THREE.Group(), e = new THREE.Group(); side.position.set(s * HINGE[0] * u_, HINGE[1] * u_, 5.6 * u_); side.scale.x = s; B.add(side); side.add(o); mk(plateGeo(ARMS, T[0], T[1]), o); e.position.set((ARM - 1) * u_, 0, 0.9 * u_); o.add(e); mk(plateGeo(BLADES, T[2], T[3]), e); return { o, e }; });
  }
  show(on) { this.b.visible = on; for (const m of this.all) cast(m, on); }
  pose([a, b], shake = 0) { this.arms.forEach((w, i) => { const q = shake * (i ? 1 : -1); w.o.rotation.z = (a + q * 0.4) * DEG; w.e.rotation.z = (b - a + q) * DEG; }); }
  lit(k) { const n = Math.ceil(k * SEGS - 1e-6); this.segs.forEach((m, i) => { m.visible = i < n; }); }
}

// where to look for a place: [turned from where one looks, how far, how even: the least a normal may point up]. What is in sight comes first, on steep ground too
const TRY = [[0.3, -0.3, 0, 0.6, -0.6], [1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7, PI]].flatMap((A) => [0.92, 0.79].flatMap((n) => [7.5, 9.5, 12, 6, 15].flatMap((d) => A.map((a) => [a, d, n])))), ROUND = Array.from({ length: 6 }, (_, i) => [sin(i / 3 * PI), cos(i / 3 * PI)]), T_ = [];
// where a thing goes: how high on the figure. The better engine goes to the ship
const HIGH = { boots: 0.15, plating: 1.25, wing: 1.35 };
const DIR = new THREE.Vector3(...FROM).normalize(), UP = new THREE.Vector3(0, 1, 0), FLAT = new THREE.Quaternion(), M4 = new THREE.Matrix4(), V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

export class Parcel {
  constructor(game) { this.g = game; this.T = -1; this.wait = 1.2; this.late = 0; this.i = 0; this.goods = []; }
  send() { this.wait = 0.5; this.late = 0; }
  get at() { return this.T >= 0 && this.b.visible ? this.o : null; }
  // ---- where
  ready() { const g = this.g, w = g.walker, P = g.place?.parts; return !!g.place?.living && g.mode === 'foot' && !w.inside && !g.scene && !g.gate?.in && !g.ui?.busy && !P.caves?.inside && !P.build?.indoors(w.pos); }
  spot() { for (const q of TRY) { const s = this._try(...q); if (s) return s; } return null; }
  _try(turn, d, least) {
    if (Math.abs(turn) < 0.7) turn *= this._slim(); const g = this.g, w = g.walker, T = g.place.terra, P = g.place.parts, E = g.env, a = w.pos, u = norm(a), v = [w.view.x, w.view.y, w.view.z], k = dot(v, u), f = norm(v.map((c, i) => c - u[i] * k)), r = cross(f, u), at = (x, z, up = 0) => { const p = a.map((c, i) => c + r[i] * x + f[i] * z), h = T.R + T.altAt(p) + up, l = len(p); return p.map((c) => c / l * h); };
    const X = sin(turn) * d, Z = cos(turn) * d, p = at(X, Z), G = T.ground(p), n = [...G.normal], q = norm(p), alt = G.alt, my = len(a) - T.R; if (dot(n, q) < least || (T.sea !== null && alt < T.sea + 0.3) || Math.abs(alt - my) > 0.6 * d + 1) return null;
    for (const [x, z] of ROUND) { const c = at(X + x * 2, Z + z * 2); if (Math.abs(dot(c, n) - dot(p, n)) > 0.34 || (T.sea !== null && len(c) - T.R < T.sea)) return null; }          // even, as far as the blades reach
    const eye = a.map((c, i) => c + u[i] * 1.6), top = p.map((c, i) => c + q[i] * 1.4); for (const s of [0.3, 0.5, 0.7]) if (T.altAt(eye.map((c, i) => lerp(c, top[i], s))) + T.R > lerp(len(eye), len(top), s)) return null;          // no hill between
    if (E.gap(top) < 2.8 || E.sight(eye, top) < 1 || P.build?.under(top) || E.floor(top).h > T.R + alt + 0.1) return null; for (const h of g.place.planet.near(p, 9, T_, true)) if (h.d < 2.1 + (h.sp.radius || 0.2) * h.scale) return null;
    return { pos: p, normal: n };
  }
  _slim() { return clamp(this.g.pipe?.camera.aspect ?? 1, 0.4, 1); }          // on a narrow screen all of it stays nearer to the middle
  // ---- it is called down. s: the place, or null: only what it brings, from above
  _begin(s) {
    const g = this.g, w = g.walker, C = g.work.C, mat = this.mat ||= lit(), o = this.o = s ? s.pos : [...w.pos], u = norm(o), R = this.root ||= new THREE.Group(), m = this.m ||= new Machine(mat); this.b = m.b; const Y = s ? norm(s.normal) : u, view = s ? o.map((c, i) => c - w.pos[i]) : [w.view.x, w.view.y, w.view.z], k = dot(view, Y), Z = norm(view.map((c, i) => c - Y[i] * k)), X = cross(Y, Z);
    this.ax = [X, Y, Z]; this.u = Y; R.quaternion.setFromRotationMatrix(M4.makeBasis(V[0].set(...X), V[1].set(...Y), V[2].set(...Z))); R.add(m.b); m.show(false); m.pose(CLOSED); m.lit(1); g.stage.add(R, o); this.bare = !s; this.did = 0; this.stand = 0; this.rowed = -1;
    const n = C.parcel.length; this.beat = n > 2 ? min(0.2, 0.9 / (n - 1)) : 0.27; this.last = FIRST + (n - 1) * this.beat; this.off = this.last + 0.9; this.T = s ? 0 : FIRST - 0.4; const me = this.local(w.pos), wide = min(1.35, 6 / max(1, n - 1)) * this._slim(); this.size = n > 4 ? 0.8 : 1.15;
    this.goods = C.parcel.map((e, i) => { const geo = gearTool({ ...C.gear[e.id], mark: e.mark }).geometry, b = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox), c = b.getCenter(V[0]), d = b.getSize(V[1]), q = new THREE.Mesh(geo, mat), h = new THREE.Group(), side = i - (n - 1) / 2; q.position.copy(c).negate(); h.add(q); h.visible = false; R.add(h);
      return { e, i, h, q, big: max(d.x, d.y, d.z), t: FIRST + i * this.beat, p: [0, 0, 0], tail: [], from: s ? [0, 0.7, -0.5] : [side * 2, 24, 12], hang: [me[0] * 0.5 + side * wide, 3.55 + (n > 2 ? 0.3 * (i & 1) : 0), me[2] * 0.6] }; });
    if (s) this._say('fall');
  }
  local(p) { const d = [p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]]; return this.ax.map((a) => dot(a, d)); }
  world(x, y, z) { const [X, Y, Z] = this.ax; return this.o.map((c, i) => c + X[i] * x + Y[i] * y + Z[i] * z); }
  _say(what, i = 0) { this.g.bus.emit('parcel', { what, i, pos: this.o }); }
  // each step of it once, in its order
  _once(n, t, f) { if (this.did === n && this.T >= t) { this.did++; f(); } }
  update(dt) {
    const g = this.g, L = g.work.C.parcel; if (this.T >= 0) return this._run(dt); if (!L.length || !this.ready()) return; if ((this.wait -= dt) > 0) return;
    let s = null; if (g.walker.speed < 9) for (let k = 0; k < 6 && !s; k++) s = this._try(...TRY[this.i++ % TRY.length]); if (s || (this.late += dt) > LATE) { this.i = this.late = 0; this._begin(s); }
  }
  _run(dt) {
    const g = this.g, T = this.T += dt, F = g.fight?.place ? g.fight : null, m = this.m, b = m.b, S = T - BOOM, up = this.u, o = this.o; if (!this.bare) {
      if (F && T < BOOM) F.X.mark(o, up, { r: 2.6, kind: 'ring', k: 1 - k01(T, 0.1, BOOM) ** 2, color: PALE, power: 1.3 * out3(k01(T, 0, 0.3)) });
      if (T > FALL && !b.visible && T < this.off) m.show(true); let y = 0;
      if (S < 0) { const k = k01(T, FALL, BOOM), h = 1 - k ** 1.35; b.position.set(FROM[0] * h, FROM[1] * h, FROM[2] * h); b.quaternion.setFromUnitVectors(UP, DIR).slerp(FLAT, 0.55 + 0.45 * smooth(0.8, 1, k)); m.pose(CLOSED, Math.floor(T * 30) & 1 ? 2.2 : -2.2); if (F && k > 0) { const e = min(1, h + 0.5 * k); F.X.tail(this.world(FROM[0] * h, FROM[1] * h + 1.4, FROM[2] * h), this.world(FROM[0] * e, FROM[1] * e, FROM[2] * e), PALE, 0.5, 0.9); } }
      this._once(0, BOOM, () => { g.bus.emit('parcel-land', { pos: o }); if (F) { F.stop = max(F.stop, 0.05); F.shake(o, 1); } g.fxs?.play('ship-land', { pos: o, scale: 0.34 }); this._clods(26, 5, 7); }); this._once(1, SLAM, () => { this._say('slam'); F?.shake(o, 0.7); this._clods(10, 3, 3); }); this._once(2, OPEN, () => this._say('open')); this._once(3, this.last + 0.35, () => this._say('sit'));
      if (S >= 0) {          // the blades fly on over and down, and drive their tips into the ground. It stands up on them, for each thing a push higher, and lets it out of its foot; then it sits back
        if (F) { if (S < 0.6) F.X.mark(o, up, { r: 9, kind: 'wave', k: 0.08 + 0.9 * out3(S / 0.6), color: PALE, power: (1 - S / 0.6) ** 1.5 }); F.X.mark(o, up, { r: 3.4, kind: 'crack', k: min(1, S * 12), arc: 2, wide: 0, color: PALE, power: 1 - k01(T, this.off + 1, this.off + 1.75) }); }
        const a = SLAM - BOOM, Q = T - this.off, on = smooth(OPEN - 0.02, OPEN + 0.10, T) * (1 - smooth(this.last + 0.22, this.last + 0.36, T)); y = 0.74 * on; let out = 0; for (const x of this.goods) { y += 0.42 * exp(-(((T - x.t) / 0.07) ** 2)) * on; if (T > x.t) out++; } m.lit(1 - out / this.goods.length);
        const hold = reach(y / u_); let pose = keys([[0.03, CLOSED], [0.10, [62, 74]], [0.155, [22, 52]], [0.20, [6, 4]], [a, hold]], S); this.stand = on * (y + 0.1); b.rotation.set(0, 0, 0.035 * exp(-S * 14) * cos(S * 46)); b.position.set(0, y - 0.05 * min(1, S * 30), 0);
        if (Q > 0) {          // for a moment nothing. The blades let go, and it rows itself up in hard strokes
          let h = 0, n = -1; ROW.forEach((q, i) => { if (Q <= q) return; const e = Q - q; n = i; h += i < 2 ? (1.5 + i * 1.7) * out3(min(1, e / 0.36)) : 3 * e + 62 * e * e; }); pose = n < 0 ? keys([[0.10, hold], [0.15, reach(0, 4, 5)], [0.20, [18, -30]], [0.26, [42, 14]], [0.33, [50, 34]]], Q) : keys(n < 2 ? STROKE : STROKE.slice(0, 6), Q - ROW[n]);
          if (n > this.rowed) { this.rowed = n; this._say('row', n); F?.shake(o, 0.16); g.fxs?.play('land', { pos: o, speed: 9 - 2 * n }); } b.position.set(-0.2 * h, h, 0.26 * h); b.rotation.set(-0.12 * k01(Q, 0.34, 0.9), 0, 0); if (Q > 1.75) m.show(false);
        }
        m.pose(pose, S < a ? 0 : 3 * exp(-(S - a) * 16) * sin((S - a) * 90)); if (F && this.stand > 0.05) { F.X.tail(this.world(0, 0, 0), this.world(0, this.stand, 0), COLD, 0.55, 0.9 * on); F.X.glow(this.world(0, 0.1, -0.5), COLD, 1.3, 0.7 * on); }
      }
      this._lamp(this.stand);
    }
    let left = 0; for (const x of this.goods) if (!x.done && !this._good(x, T, F)) left++; if (!left && (this.bare || T > this.off + 1.75)) this._end();
  }
  _clods(n, out, up) { const E = this.g.fxs, w = this.g.place.world; E?._axes(this.o); E?.burst(n, 3, this.o, { out, up, life: 0.8, size: 0.09, color: w.pal.g0.map((c) => c * 0.8), a: 1, drag: 0.4, wide: 0.5 }); }
  // its light, among those that burn here
  _lamp(k) { const E = this.g.fxs, l = this.light ||= { pos: [0, 0, 0], radius: 5.5, color: [0, 0, 0] }; if (!E) return; const i = E.lights.indexOf(l); if (k > 0.02) { l.pos = this.world(0, 0.35 + k * 0.5, -0.5); COLD.forEach((c, j) => { l.color[j] = c * 5 * min(1, k); }); if (i < 0) E.lights.unshift(l); } else if (i >= 0) E.lights.splice(i, 1); }
  // out of the parcel, up, it hangs a moment to be seen, and home -> is it there
  _good(x, T, F) {
    const g = this.g, w = g.walker, d = T - x.t, n = this.goods.length, ship = x.e.id === 'drive' && g.flight.landed && len(g.flight.pos.map((c, i) => c - w.pos[i])) < 200, t1 = this.bare ? 0.55 : 0.34, t2 = t1 + HANG + min(0.08, this.beat * 0.4) * (n - 1 - x.i), size = this.size / x.big, p = x.p; if (d < 0) return false;
    if (!x.h.visible) { x.h.visible = true; cast(x.q); if (!this.bare) x.from[1] = this.stand + 0.1; g.bus.emit('parcel-pop', { id: x.e.id, i: x.i }); } let s = size;
    if (d < t1) { const k = d / t1, e = out3(k), h = this.bare ? 0 : sin(k * PI); for (let i = 0; i < 3; i++) p[i] = lerp(x.from[i], x.hang[i], e); p[1] -= 0.25 * h; p[2] -= 0.5 * h; s *= lerp(0.25, 1, back(min(1, k * 1.2))); }
    else if (d < t2) { for (let i = 0; i < 3; i++) p[i] = x.hang[i]; p[1] += 0.05 * sin((d - t1) * 7); }
    else {
      const k = min(1, (d - t2) / (ship ? 0.6 : FLY)), e = k * k * (1.6 - 0.6 * k), to = this.local(ship ? g.flight.pos : w.pos), high = ship ? 4 : HIGH[x.e.id] ?? 1.05, U = this.ax.map((a) => a[0] * w.up.x + a[1] * w.up.y + a[2] * w.up.z); for (let i = 0; i < 3; i++) p[i] = lerp(x.hang[i], to[i] + U[i] * high, e); p[1] += (ship ? 1.6 : 0.35) * sin(k * PI); s = lerp(size, min(size, ship ? size : 0.5), e);
      if (k >= 1) { x.done = true; this._drop(x); const L = g.work.C.parcel, i = L.indexOf(x.e); if (i >= 0) L.splice(i, 1); this._say('home', x.i); F?.burst('heal', this.world(...p), PALE, 0.7); g.bus.emit('built', { gear: { ...g.work.C.gear[x.e.id], mark: x.e.mark } }); return true; }
    }
    x.h.position.set(p[0], p[1], p[2]); x.h.scale.setScalar(s); x.h.rotation.set(0.12, PI + d * 4.4, 0); if (F) { const at = this.world(...p), E = x.tail; F.X.glow(at, PALE, 0.7 * s * x.big, d > t1 && d < t2 ? 0.22 : 0.4); if (E.length > 2 && (d < t1 || d > t2)) F.X.tail(at, E[0], PALE, 0.1, 0.8); E.push(at); if (E.length > 6) E.shift(); } return false;
  }
  _drop(x) { cast(x.q, false); this.root.remove(x.h); x.q.geometry.dispose(); }
  _end() { const g = this.g, N = this.goods.map((x) => markName(x.e.id, x.e.mark)); this.clear(); g.face?.tell(N.length > 2 ? `You have ${N.length} new things` : `You have ${N.join(' and ')}`); g.save(); }
  // whatever has not reached one yet comes again
  clear() { if (this.T >= 0) { for (const x of this.goods) if (!x.done) this._drop(x); this.m.show(false); this._lamp(0); this.g.stage.remove(this.root); } this.goods = []; this.T = -1; this.wait = 1.2; this.late = 0; }
}
