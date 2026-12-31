// The fighting figure on the page of the weapons: a small stage of its own, drawn by the game's renderer into the game's canvas, behind the page. While it is there, the world is not drawn (gfx/pipeline.js, guest).
//   new Preview(ui, box)      box: the part of the page the figure stands in; the ground runs on around it      move(box) update(dt) dispose()
//   about({ card } | { head } | null) what it is to show: ui/scenes.js says how
//   set(weapon, look) with(weapon | null: another one, tried on) key('hit' | 'move' | 'dash': what is shown again and again) foes(1 | 5)
//   desk(weapon | null, place): only the weapon, in the air, turning slowly: three parts that come off and on by themselves when they change. null: the figure again      spot(place) -> [x, y] where that part is on the page, in CSS pixels, or null      spin(dx): turned by hand
//   join(f): its three parts come apart and snap together again: f(0) the bottom is on, f(1) the top is on, f(2) done      tall: how much of its box the weapon is high
//   stand(null | true | 'visor' | 'chest' | 'gloves' | 'boots'): the figure by itself, at rest, all of it or seen near where that piece is; it is turned by hand      wear({ visor, chest, gloves, boots } as craft/armor.js looks() gives them, [its gifts])
//   drive(on): one steers it oneself      down(code) -> it was one of its keys      fight, touched(o): for the thumbs of ui/touch.js      labels() what stands on the keys      waits { move, dash } 0..1 still to wait
// What the weapon does is fight/hand.js, as in the game. Here is only what is around it: flat ground, dummies, who presses, the eye. After eight rounds it stands still and nothing is drawn any more.
import * as THREE from '../three.js';
import { Stage } from '../core/stage.js';
import { FIGHT } from '../core/input.js';
import { Rng } from '../core/hash.js';
import { clamp, smooth, norm, cross, TAU } from '../core/math.js';
import { U, lit, cast, casters } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { MINE } from '../caves/look.js';
import { DRAWN } from '../gfx/drawn.js';
import { Effects } from '../gfx/effects.js';
import { Mesher } from '../gfx/kit.js';
import { SeekerBody } from '../seeker/body.js';
import { FightFx } from '../fight/fx.js';
import { Chain, read } from '../fight/chain.js';
import { GRIP } from '../craft/weapon.js';
import { PLACES as THREE_ } from '../craft/trio.js';
import { makeWeapon } from '../fight/looks.js';
import { Hand } from '../fight/hand.js';
import { Fight } from '../game/fight.js';
import { Aim, Follow, lands, steer } from '../fight/aim.js';
import { ELEMENTS, makeShot, ready } from '../fight/shots.js';
import { sceneOf } from './scenes.js';

const R = 2000, UP = [0, 1, 0], RUN = 6.8, PACE = 0.8, ARENA = 10.5, OVER = 0.26, STEEL = [0.19, 0.196, 0.208], DUST = [0.2, 0.165, 0.14], MARK = [0.95, 0.8, 0.55];      // OVER: the eye looks over the left shoulder, for the weapon is on the right
const dice = new Rng(5, 'preview'), rnd = (a = 1, b = 0) => dice.range(b, a), wrap = (a) => a - Math.round(a / TAU) * TAU, V = new THREE.Vector3(), Q = new THREE.Quaternion(), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v4 = (...a) => new THREE.Vector4(...a);
// where the dummies stand, [left, ahead], and for which move
const SPOTS = { near: [[0, 1.95], [1.5, 2.15], [-1.5, 2.15], [0.8, 3.4], [-0.8, 3.4]], far: [[0, 5.4], [1.9, 5.2], [-1.9, 5.2], [1, 6.4], [-1, 6.4]], past: [[0, 2.3], [1.8, 4.5], [-1.8, 4.5], [0.1, 5], [1.2, 6]], round: [[0, 1.95], [1.65, 1.05], [-1.6, 1.1], [1.5, -0.75], [0.1, -1.6]], line: [[0, 2.3], [0.2, 2.95], [-0.2, 3.6], [0.18, 4.25], [-0.12, 4.9]], pile: [[0, 3.8], [1.25, 4], [-1.25, 4], [0.65, 5], [-0.7, 5]], free: [[0, 3], [2.6, 4.2], [-2.8, 3.6], [0.4, 6.4], [5, -1], [-5.4, 0.5], [1, -6]] };
const SNAP = [0.5, 0.8, 1.12];      // join(): when the bottom is on, the top, and when it is over
const MORE = [[1.5, 2.6], [-1.5, 2.7], [0.7, 3.9], [-0.8, 4], [2.6, 1], [-2.6, 1.2]], RED = [1, 0.2, 0.1], CURE = [0.4, 1, 0.6], SHOT = Object.assign(ready(makeShot('orb', { tint: RED })), { n: 1, speed: 7, burst: 0, seek: 0, push: 0 }), ROUNDS = 8;      // MORE: where others stand if there are to be five. SHOT: what a dummy shoots at the figure
const PLACES = { whirl: 'round', lunge: 'line', leap: 'pile', hook: 'pile' };
// what the pad says when no fight is on in the world (core/input.js)
const PADS = { hit: ['hit', 'use', 'fwdT'], move: ['power', 'ring', 'down'], dash: ['dash', 'back', 'run'] }, WAY = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

// warm and dark; the ground runs out into it, so that nothing has an edge but what stands there
const AIR = `precision highp float; varying vec2 vUv; uniform sampler2D tScene; uniform vec3 uRight, uUpv, uFwd, uMid; uniform vec2 uTan; uniform float uWide;
void main(){ vec4 s = texture2D(tScene, vUv); vec2 q = (vUv * 2.0 - 1.0) * uTan; vec3 d = normalize(uFwd + uRight * q.x + uUpv * q.y), p = d * s.a * 100.0 - uMid; vec3 b = mix(vec3(0.0085, 0.0062, 0.0060), vec3(0.0140, 0.0100, 0.0088), smoothstep(-0.7, 0.1, d.y));
  float k = s.a > 500.0 ? 1.0 : smoothstep(0.12, 1.0, length(p.xz) / uWide) * smoothstep(0.5, 0.0, p.y); gl_FragColor = vec4(mix(s.rgb, b, k), 1.0); }`;
// the light of the stage, a warm lamp high on the left, a cool breath from above: put in the place of the world's for one picture, then taken out again. MINE: what the weapon in the hand is given in the world
const SUN = v3(2.9, 2.35, 1.8), SKY = v3(0.30, 0.33, 0.44), HOR = v3(0.26, 0.21, 0.23), GND = v3(0.10, 0.07, 0.06);
const light = (L) => [[MINE.uSunCol, SUN], [MINE.uSkyCol, SKY], [MINE.uHorCol, HOR], [MINE.uGndCol, GND], [U.uSunDir, v3(-0.62, 0.66, -0.25).normalize()], [U.uSunCol, SUN], [U.uSkyCol, SKY], [U.uHorCol, HOR], [U.uGndCol, GND], [U.uCloud, v4(1400, 0, 0, 0)], [U.uFront, v4(1, 0, 0, 0)], [U.uLocalOn, 0], [U.uWind, v4(1, 0, 0, 0.12)], [U.uR, R], [U.uPlanet, v3()], [U.uLightPos, U.uLightPos.value.map(() => v4(0, 0, 0, 0))],
  [A.uTile, v3()], [A.uSigma, 0], [A.uMist, v4(0, 70, 0.8, 0)], [A.uSea, v4(0, 0, 0.4, 1)], [A.uAlt, 3], [L.uExp, 1], [L.uVig, 0.35], [L.uBloom, 0.3], [L.uFade, 0], [L.uWarp, 0], [L.uOther, 0]];

// ---- what stands there
// a machine to train on: a heavy foot, one jointed post, three plates of armour about a dark core, and a slit to look out of. Its front is +z
function dummyMesh() {
  const m = new Mesher(), D = [0.03, 0.031, 0.035], C = [0.038, 0.040, 0.047], e = { edge: STEEL }, b = (x, y, z, w, h, d, o = {}) => m.push().translate(x, y, z).box(w, h, d, { bevel: 0.014, ...o }).pop();
  m.paint(D, { gloss: 0.4 }).lathe([[0, 0], [0.31, 0], [0.31, 0.03], [0.24, 0.065], [0.09, 0.08], [0, 0.08]], { sides: 6 }); for (let i = 0; i < 3; i++) { m.paint(C, { gloss: 0.4 }).push().rotateY(i * TAU / 3 + Math.PI); b(0, 0.015, 0.235, 0.085, 0.06, 0.23, e); m.pop(); }
  m.paint(D, { gloss: 0.5 }); b(0, 0.07, 0, 0.085, 0.24, 0.1); m.paint(C, { gloss: 0.55 }).push().translate(-0.09, 0.33, 0).rotateZ(-Math.PI / 2).lathe([[0, 0], [0.058, 0], [0.066, 0.012], [0.066, 0.168], [0.058, 0.18], [0, 0.18]], { sides: 10 }).pop(); m.paint(D, { gloss: 0.5 }); b(0, 0.35, 0, 0.09, 0.2, 0.08); b(0, 0.5, 0, 0.2, 0.08, 0.15);
  b(0, 0.55, 0, 0.3, 0.72, 0.17); b(0, 0.62, -0.13, 0.07, 0.72, 0.06);      // the core, seen in the gaps, and the spine
  for (const x of [-1, 1]) { m.paint(C, { gloss: 0.34 }).push().translate(x * 0.103, 0.56, 0).rotateZ(-x * 0.068); b(0, 0, 0, 0.18, 0.2, 0.25, e); b(0, 0.222, 0, 0.18, 0.61, 0.25, e); b(x * 0.012, 0.3, 0, 0.2, 0.12, 0.13, e); m.pop(); }      // two tall slabs that lean apart, their tops higher than the neck
  m.paint(D, { gloss: 0.4 }); b(0, 1.24, -0.02, 0.08, 0.14, 0.08); m.paint(C, { gloss: 0.4 }); b(0, 1.345, -0.01, 0.125, 0.27, 0.19, { bevel: 0.024, edge: STEEL }); m.paint([1, 0.16, 0.07], { glow: 2.2 }); b(0, 1.49, 0.085, 0.1, 0.022, 0.012, { bevel: 0 });
  return m.build({ crease: 30 });
}
const floorMesh = () => { const n = 28, f = (q) => Math.sign(q) * q * q * 60, L = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => [f(i / n * 2 - 1), 0, f(j / n * 2 - 1)])); return new Mesher().grid(L, { flip: true, color: [0.029, 0.022, 0.020], mat: { gloss: 0.02 } }).build({ crease: 80 }); };
// where one tries it: stones and rings, so that one sees how fast one goes, and a low broken wall where it ends
function arenaMesh() {
  const m = new Mesher(), r = new Rng(9, 'arena'), at = (a, d, y, s) => m.paint(s, { gloss: 0.05 }).push().translate(Math.sin(a) * d, y, Math.cos(a) * d); for (let i = 0; i < 70; i++) { const s = r.range(0.03, 0.09); at(r.next() * TAU, 1.5 + Math.sqrt(r.next()) * 11, s * 0.2, [0.05, 0.041, 0.037]).scale(1, 0.6, 1.2).ball(s, { detail: 0 }).pop(); }
  for (let i = 0; i < 34; i++) { const a = i / 34 * TAU; at(a, ARENA + 0.9, -0.02, [0.055, 0.046, 0.042]).rotateY(a).rotateZ(r.range(-0.1, 0.1)).box(r.range(1.1, 1.8), r.range(0.14, 0.34), r.range(0.3, 0.5), { bevel: 0.05 }).pop(); } for (let i = 0; i < 3; i++) { const q = 2.4 + i * 2.6; m.paint([0.021, 0.0165, 0.0155], { gloss: 0 }).lathe([[q + 0.035, 0.004], [q - 0.035, 0.004]], { sides: 72 }); } return m.build({ crease: 30 });
}

// A dummy knows what fight/hand.js asks of a beast. st: 0 stands on a spring, 1 in the air, 2 lies, 3 gets up
class Dummy {
  constructor(P, i, o) { this.P = P; this.i = this.id = i + 1; this.o = o; this.side = 'wild'; this.spec = { cls: 'medium', hide: 'plated' }; this.pos = [0, R, 0]; this.mid = [0, R + 0.95, 0]; this.up = UP; this.half = 0.35; this.reach = 0.95; this.sph = [0.4, 0.95, 1.4].map((h) => ({ p: [0, R + h, 0], r: 0.32, h })); this.f = { b: this, id: this.id, pos: [0, 0], r: 0.36, l: 1, high: 0 }; this.at = [0, 0]; this.home = [0, 0]; this.clear(); }
  show(on) { this.on = this.o.visible = on; this.side = on ? 'wild' : 'none'; }
  clear() { Object.assign(this, { a: [0, 0], w: [0, 0], s: [0, 0], v: [0, 0, 0], dir: [0, 1], st: 0, y: 0.85, th: 0, wth: 0, tm: 0, dead: false, hp: 1, stun: 0, held: 0, pull: null, el: null, elT: 0, crash: 0 }); this.at[0] = this.home[0]; this.at[1] = this.home[1]; }
  fling(v, lift = 0) {
    const l = Math.hypot(v[0], v[2]); this.pull = null; this.held = 0; if (!lift) { if (!this.st) { this.w[0] += v[0] * 1.3; this.w[1] += v[2] * 1.3; this.s[0] += v[0] * 0.22; this.s[1] += v[2] * 0.22; } return true; }
    const d = l > 0.1 ? [v[0] / l, v[2] / l] : this.dir, lean = this.st ? this.th : this.a[0] * d[0] + this.a[1] * d[1]; Object.assign(this, { dir: d, th: lean, wth: 1.6 + l * 0.9, v: [v[0], lift * 1.1, v[2]], st: 1, tm: 0, y: Math.max(this.y, 0.86) }); return true;
  }
  drag(p, secs) { if (this.st) this.st = 0; this.pull = { x: this.at[0], z: this.at[1], p, t: 0, T: secs }; return true; }
  grip(secs) { this.held = secs; return true; }
  daze(secs) { this.stun = Math.max(this.stun, secs); }
  hurt(h, k) { this.hp = Math.max(0, this.hp - k); if (h.element) { this.el = h.element; this.elT = 1.6; } if (this.hp <= 0) this.dead = true; }
  update(dt) {
    const P = this.P, E = P.hand.E, A_ = this.at, d = this.dir, q = this.o.quaternion; let y = 0.85; this.tm += dt; this.held -= dt; this.stun -= dt;
    if ((this.elT -= dt) > 0 && rnd() < dt * 20) E.bit(1, this.el === 'ice' ? 3 : 5, this.mid, { out: 0.4, up: this.el === 'fire' ? 1.6 : 0.3, wide: 0.22, tall: 0.4, life: 0.5, size: 0.045, color: ELEMENTS[this.el]?.tint || STEEL }); if (this.stun > 0 && rnd() < dt * 12) E.bit(3, 5, [A_[0], R + 0.4, A_[1]], { out: 1.6, up: 1.2, life: 0.25, size: 0.022, color: [1, 0.74, 0.4] });
    if (this.st === 1) {
      const v = this.v; v[1] -= 13 * dt; A_[0] += v[0] * dt; A_[1] += v[2] * dt; this.y += v[1] * dt; this.th += this.wth * dt; const low = 0.3 + 0.55 * Math.abs(Math.cos(this.th)); if (this.y < low && v[1] < 0) { const hard = -v[1]; this.y = low; E.puff([A_[0], R, A_[1]], 3, 1 + hard * 0.12); if (hard > 3.6) { v[1] = hard * 0.26; v[0] *= 0.6; v[2] *= 0.6; this.wth *= 0.35; } else { this.st = 2; this.tm = 0; this.to = Math.PI / 2 + Math.round((this.th - Math.PI / 2) / Math.PI) * Math.PI; } }
      if (this.y < 1.9 && Math.hypot(v[0], v[2]) > 2.5) for (const o of P.dummies) { const x = o.at[0] - A_[0], z = o.at[1] - A_[1], l = Math.hypot(x, z); if (o === this || !o.on || o.st || l > 0.62) continue; o.fling([v[0] * 0.6 + x, 0, v[2] * 0.6 + z], 2.2); v[0] *= 0.45; v[2] *= 0.45; }      // whom it meets on its way falls with it
    } else if (this.st === 2) { const k = Math.exp(-dt * 5); this.v[0] *= k; this.v[2] *= k; A_[0] += this.v[0] * dt; A_[1] += this.v[2] * dt; this.th += (this.to - this.th) * (1 - Math.exp(-dt * 14)); this.y += (0.3 - this.y) * (1 - Math.exp(-dt * 16)); if (this.tm > (this.dead ? 1.5 : 0.6)) { if (this.dead) { this.dead = false; this.hp = 1; P.hand.cards.powers.felled.delete(this); } this.st = 3; this.tm = 0; this.wth = 0; this.to = Math.round(this.th / TAU) * TAU; } }
    else if (this.st === 3) { this.wth += (-(this.th - this.to) * 90 - this.wth * 16) * dt; this.th += this.wth * dt; this.y = 0.3 + 0.55 * Math.abs(Math.cos(this.th)); const e = this.th - this.to; if (this.tm > 0.3 && Math.abs(e) < 0.12) { this.st = 0; this.tm = 0; this.a = [d[0] * e, d[1] * e]; this.w = [d[0] * this.wth, d[1] * this.wth]; } }
    else {
      if (this.dead) this.fling([d[0], 0, d[1]], 1); const lean = this.stun > 0 ? 0.34 : 0; for (let i = 0; i < 2; i++) { this.w[i] += (-190 * (this.a[i] - d[i] * lean) - 13 * this.w[i]) * dt; this.a[i] = clamp(this.a[i] + this.w[i] * dt, -0.9, 0.9); A_[i] += this.s[i] * dt * 1.6; this.s[i] *= Math.exp(-dt * 6); }
      const p = this.pull; if (p) { p.t += dt; const f = smooth(0, p.T, p.t), x = A_[0], z = A_[1]; A_[0] = p.x + (p.p[0] - p.x) * f; A_[1] = p.z + (p.p[2] - p.z) * f; this.w[0] -= (A_[0] - x) * 24; this.w[1] -= (A_[1] - z) * 24; if (rnd() < dt * 30) E.puff([A_[0], R, A_[1]], 1, 1.3); if (p.t >= p.T) this.pull = null; }
      else if (this.held <= 0 && this.stun <= 0 && this.tm > (P.free ? 1.2 : 0.2) && (P.free || P.ends)) { const x = this.home[0] - A_[0], z = this.home[1] - A_[1], l = Math.hypot(x, z), s = Math.min(l, dt * (P.free ? 1.4 : Math.max(2, l * 5))); if (l > 0.02) { A_[0] += x / l * s; A_[1] += z / l * s; } }      // back to where it stood
    }
    if (P.free) { const l = Math.hypot(A_[0], A_[1]); if (l > ARENA) { A_[0] *= ARENA / l; A_[1] *= ARENA / l; } }
    if (this.st) { q.setFromAxisAngle(V.set(d[1], 0, -d[0]).normalize(), this.th); V.set(0, 0.85, 0).applyQuaternion(q); y = this.y; } else { const b = Math.hypot(this.a[0], this.a[1]); if (b > 1e-4) q.setFromAxisAngle(V.set(this.a[1] / b, 0, -this.a[0] / b), b); else q.identity(); V.set(0, 0.85, 0); const f = Math.atan2(P.you.pos[0] - A_[0], P.you.pos[2] - A_[1]); this.yaw = this.yaw === undefined ? f : this.yaw + wrap(f - this.yaw) * (1 - Math.exp(-dt * 5)); }
    this.pos[0] = A_[0] - V.x; this.pos[1] = R + y - V.y; this.pos[2] = A_[1] - V.z; q.multiply(Q.setFromAxisAngle(V.set(0, 1, 0), this.yaw || 0)); for (const x of this.sph) { V.set(0, x.h, 0).applyQuaternion(q); for (let i = 0; i < 3; i++) x.p[i] = this.pos[i] + V.getComponent(i); } for (let i = 0; i < 3; i++) this.mid[i] = this.sph[1].p[i];
  }
}

// how high one looks and from how far, to see that piece of armor
const NEAR = { visor: [1.5, 2.5], chest: [1.12, 3.4], gloves: [0.98, 3.4], boots: [0.32, 2.9] };
export class Preview {
  constructor(ui, box) {
    this.ui = ui; const S = this.stage = new Stage(), pipe = this.pipe = ui.view.pipe, me = this; this.scene = S.scene; this.own = light(pipe.look); this.mid = { value: v3() }; this.wide = { value: 9 }; this.air = new THREE.ShaderMaterial({ name: 'backdrop', vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: AIR, depthTest: false, depthWrite: false, uniforms: { tScene: A.tScene, uRight: A.uRight, uUpv: A.uUpv, uFwd: A.uFwd, uTan: A.uTan, uMid: this.mid, uWide: this.wide } });
    this.t = 5; this.acts = []; this.free = false; this.count = 1; this.asked = 'hit'; this.keys = new Set(); this.now = new Set(); this.vel = [0, 0]; this.topic = this.act = null; this.hurtT = this.cured = this.slowT = 0; this.jolt = this.stopT = this.yaw = this.lookT = 0; this.tilt = 0.62; this.aim = new Aim(); this.follow = new Follow(); this.rect = [0, 0, 1, 1]; this.vp = new THREE.Matrix4();
    const Y = this.you = { id: 0, side: 'you', pos: [0, R, 0], mid: [0, R + 1, 0], up: UP, e: [1, 0, 0], n: [0, 0, 1], go: [0, 0], cur: null, held: { hit: false, move: false }, facing: [0, 1], aim: [0, 0, 1], hp: 100, max: 100, reach: 1, sph: [{ p: [0, R + 1, 0], r: 0.4 }], muzzle(o = [0, 0, 0]) { o[0] = this.pos[0] + this.aim[0] * 0.5; o[1] = this.mid[1] + 0.25; o[2] = this.pos[2] + this.aim[2] * 0.5; return o; } }; const mat = lit({ name: 'floor' }), solid = (g, m, at) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return S.add(o, at); };
    this.floor = solid(floorMesh(), mat, [0, R, 4]); this.arena = solid(arenaMesh(), mat, [0, R, 0]); this.arena.visible = false; this.X = new FightFx(S); this.fxs = new Effects({ stage: S, terra: { world: { pal: { g0: DUST, g1: DUST, sand: DUST, bark: DUST, rock: DUST, f0: DUST, f1: DUST, f2: DUST, accent: MARK } }, R, sea: null, alt: () => 0, ground: () => ({ alt: 0, normal: UP }) } });
    const near = [], W = { you: Y, X: this.X, fxs: this.fxs, dust: DUST, drop: (p) => { p[1] = R; return p; }, normal: () => UP, high: (p) => p[1], room: () => 9, free: (p, q) => !me.free || Math.hypot(q[0], q[2]) < ARENA, later: (s, f) => { me.acts.push({ s, f }); }, stop: (s) => { me.stopT = Math.max(me.stopT, s); }, jolt: (k) => { me.jolt = Math.max(me.jolt, k * 0.09); }, foes() { near.length = 0; for (const d of me.dummies) if (d.on) { const f = d.f; f.pos[0] = d.at[0] - Y.pos[0]; f.pos[1] = d.at[1] - Y.pos[2]; f.l = Math.hypot(f.pos[0], f.pos[1]); f.dead = d.dead; f.high = Math.max(0, d.y - 0.85); near.push(f); } return near.sort((a, b) => a.l - b.l); }, harm: (b, h) => me._harm(b, h), heal: (n) => me._heal(n), said: (t) => { if (me.act && !me.free && (t === 'gift' || t === 'burst' || t === 'guard' || t === 'turned')) me.slowT = 0.55; } };
    // what flies asks a whole fight, game/fight.js: here is as much of it as it asks for
    const F = this.F = { you: Y, actors: [Y], r: dice, X: this.X, g: { fxs: this.fxs }, dustC: DUST, above: (p) => p[1] - R, normal: () => UP, wall: () => false, drop: W.drop, later: W.later, shake: (p, k) => W.jolt(k), said() {}, harm: W.harm, burst: Fight.prototype.burst, ringOut: Fight.prototype.ringOut }; this.arms = W.arms = new Chain(F);
    this.body = new SeekerBody(); this.face = 0; this.at = [0, R, 0]; S.add(this.body.root, this.at); this.m = { mode: 'foot', ready: true, ground: true, speed: 0, vel: [0, 0], vy: 0, turn: 0, wind: [0.4, 0, 0], action: null, actionT: 0, slope: [0, 0] }; this.hand = new Hand(W, this.body); this.W = W; this.dm = lit({ name: 'dummy', wrap: 0.2 }); const g = dummyMesh(); this.dummies = Array.from({ length: 7 }, (_, i) => { const o = cast(new THREE.Mesh(g, this.dm)); o.frustumCulled = false; const d = new Dummy(this, i, o); S.add(o, d.pos); F.actors.push(d); return d; }); cast(this.arena);
    this.ro = new ResizeObserver(() => this._measure()); this.move(box); this.off = [ui.bus.on('ui-touch', (o) => { if (o.look && this.free) this._turn(o.look[0] * 0.0022, o.look[1] * 0.0022); })]; const up = (e) => this.keys.delete(e.code), blur = () => this.keys.clear(); addEventListener('keyup', up); addEventListener('blur', blur); this.off.push(() => { removeEventListener('keyup', up); removeEventListener('blur', blur); }); pipe.guest = this;
  }
  // the box on the page, as part of the canvas; and in it the mouse turns the view, a click chooses a dummy
  move(box) {
    this.ro.disconnect(); this.box = box; this.ro.observe(box); let from = null; box.onpointerdown = (e) => { if (this.free || this.table || this.posed) { from = [e.clientX, e.clientY]; box.setPointerCapture(e.pointerId); } }; box.onpointermove = (e) => { if (from && this.posed) { this.posed.yaw += e.movementX * 0.011; this.wake(); } else if (from && this.table) this.spin(e.movementX * 0.012); else if (from && this.free) this._turn(e.movementX * 0.004, e.movementY * 0.003); }; box.onpointerup = (e) => { if (from && this.free && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6) this.ui.input.tap = [e.clientX, e.clientY]; from = null; }; this._measure();
  }
  _measure() { const b = this.box.getBoundingClientRect(), c = this.ui.view.getBoundingClientRect(); if (b.width < 8 || b.height < 8 || !c.width) return; this.rect = [(b.left - c.left) / c.width, (b.top - c.top) / c.height, b.width / c.width, b.height / c.height]; this.as = b.width / b.height; if (!this.table) this.cam = this.fit = null; this.wake(); }
  wake() { this.loops = 0; this.still = false; }
  set(w, look) { const k = JSON.stringify([w, look]); if (k === this.k0) return; this.k0 = k; this.base = { ...w, look }; this.other = null; this.k1 = 'null'; this._arm(); }
  with(w) { const k = JSON.stringify(w || null); if (k === this.k1) return; this.k1 = k; this.other = w ? { ...w, look: this.base.look } : null; this._arm(); }
  key(k) { if (k === this.asked) return; this.asked = k; this._begin(true); }
  about(t) { const k = JSON.stringify(t || null); if (k === this.k2) return; this.k2 = k; this.topic = t || null; this._begin(true); }
  foes(n) { if (n === this.count) return; this.count = n; this._begin(true); }
  _arm() { this.hand.arm(this.other || this.base); if (!this.free) this._begin(true); this.wake(); }

  // ---- the weapon by itself. Each part is a body of its own in the same frame, so that a new one can come to its place while the others stay
  desk(w, at = null) {
    if (!w) { if (this.table) { this.table = null; for (const q of Object.values(this.lies)) q.w.dispose(); this.lies = {}; this.lean.removeFromParent(); this.stage.remove(this.lean); this._people(true); this.own.find((q) => q[0] === U.uSunDir)[1].set(-0.62, 0.66, -0.25).normalize(); this.cam = this.fit = null; this.wake(); } return; }
    if (!this.table) { this.lies = {}; this.table = { t: 0, far: 0, mid: 0, yaw: 0.5, push: 0, open: 0 }; this.turn = new THREE.Group(); this.lean = new THREE.Group(); this.lean.add(this.turn); this.stage.add(this.lean, [0, R + 30, 0]); this._people(false); this.own.find((q) => q[0] === U.uSunDir)[1].set(-0.5, 0.62, 0.6).normalize(); this.cam = [Math.PI, 0.02, 5, 0, 30, 0, 400, 0, 0]; }
    this.table.at = at; const el = read(w).el || null, K = `${w.kind}|${w.trio.mid}`; for (const p of THREE_) {
      const key = p === 'mid' ? `${K}` : p === 'top' ? `${K}|${w.trio.top}|${el}` : `${GRIP[w.kind]}|${w.kind}|${w.trio.low}`, id = w.trio[p], old = this.lies[p]; if (old?.key === key) continue; if (old) { old.w.object.removeFromParent(); old.w.dispose(); } const q = makeWeapon(w.kind, null, { trio: w.trio, element: el, only: p }), g = new THREE.Group(); g.add(q.object); this.turn.add(g); this.stage.fresh.push(g); const P = q.object.children[0].geometry.attributes.position; let lo = 9, hi = -9; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; } if (q.lash) hi = lo + 0.95;
      this.lies[p] = { key, id, w: q, g, lo, hi, born: !old || old.id === id ? 1 : 0 };
    } this.still = false;
  }
  _people(on) { this.body.root.visible = this.floor.visible = on; for (const d of this.dummies) d.o.visible = on && d.on; if (!on) { this.hand.stop(); this.arms.clear(); this.acts.length = 0; } }
  join(f) { if (this.table) this.table.join = { t: 0, n: 0, f }; }
  spin(x) { if (this.table) { this.table.yaw += x; this.table.push = 1.6; } }
  _desk(dt) {
    const T = this.table, L = this.lies, calm = this.ui.calm, J = T.join, long = J ? L.top.hi - L.low.lo : 0; T.t += dt; if (J) { J.t += dt; while (J.n < 3 && J.t >= SNAP[J.n]) J.f(J.n++); if (J.n > 2) return; }
    const apart = (p) => { if (!J) return 0; const s = clamp((J.t - SNAP[p === 'low' ? 0 : 1]) / 0.13 + 1, 0, 1); return long * 0.24 * smooth(0, 0.24, J.t) * (1 - s * s * s); }, kick = (i) => (J && J.t > SNAP[i] ? Math.exp((SNAP[i] - J.t) * 13) * long * 0.05 : 0); if ((T.push -= dt) < 0) T.yaw += dt * (calm ? 0.12 : 0.42); T.open += ((T.at ? 1 : 0) - T.open) * (1 - Math.exp(-dt * 9)); for (const p of THREE_) { const q = L[p]; q.born = calm ? 1 : Math.min(1, q.born + dt * 3); const e = (1 - q.born) ** 3 * 0.5, gap = (T.at === p ? 0.05 * T.open : 0) + (p === 'mid' ? 0 : apart(p)); q.g.position.set(p === 'mid' ? e : 0, p === 'top' ? e + gap : p === 'low' ? -e - gap : 0, 0); q.w.update(dt, 0, 1); }
    const lo = L.low.lo, hi = L.top.hi, H = hi - lo, much = Math.max(H * 1.1, (L.top.w.lash ? 1.5 : 1.0) / this.as, 1.35) / 2 / Math.tan(13 * Math.PI / 180), k = T.far ? 1 - Math.exp(-dt * (J ? 11 : 6)) : 1; T.far += (much * (1 + (apart('low') + apart('top')) / (H || 1) * 0.8) - T.far) * k; this.tall = H / 2 / Math.tan(13 * Math.PI / 180) / T.far; T.mid += ((lo + hi) / 2 - T.mid) * k; this.turn.rotation.y = T.yaw; this.turn.position.y = -T.mid + kick(0) - kick(1) + (calm ? 0 : Math.sin(T.t * 1.3) * 0.012 * H); this.lean.rotation.z = -0.1; this.cam = this.fit = [Math.PI, 0.02, T.far, 0, 30, 0, 400, 0, 0]; this.dirty = true;
  }
  spot(p, joint) { const q = this.lies?.[p]; if (!this.table || !q || !this.cam) return null; const y = joint ? (p === 'top' ? q.lo : q.hi) : p === 'top' ? q.lo + (q.hi - q.lo) * 0.42 : p === 'mid' ? (Math.max(q.lo, 0.1) + q.hi) / 2 : (q.lo + q.hi) / 2; V.set(0, y, 0).applyMatrix4(this.turn.matrixWorld).applyMatrix4(this.vp); const c = this.ui.view.getBoundingClientRect(); return [c.left + (V.x + 1) / 2 * c.width, c.top + (1 - V.y) / 2 * c.height]; }

  // ---- the round: the key is pressed as a hand does it, then all go back to where they stood
  // what flies is shown at those far off, for near by nobody sees it, and at once by the third blow, which sends it; but if the card tried on is about the blow itself, somebody stands near
  stand(on) { this.hand.show(!on || on === true); if (on && this.posed) { this.posed.at = on; return; } if (!on && !this.posed) return; this.posed = on ? { yaw: 0, at: on } : null; this.box.style.cursor = on ? 'grab' : ''; this.hand.stop(); this.arms.clear(); this.acts.length = 0; this.act = null; this._bars(); const Y = this.you; Y.pos[0] = Y.pos[2] = Y.go[0] = Y.go[1] = this.vel[0] = this.vel[1] = this.face = 0; Y.held.hit = Y.held.move = false; Y.cur = null; this.body.reset(); for (const d of this.dummies) d.show(false); this.rests = false; this.spots = 'none'; this.cam = this.fit = null; this.ease = 1; this.wake(); if (!on) this._begin(true); }
  wear(L, gifts = []) { this.body.wears(L); const k = JSON.stringify(gifts); if (k === this.k3) return; this.k3 = k; this.W.body = () => gifts; if (this.base) this._arm(); }
  _begin(anew = false) {
    if (this.free || this.posed || !this.hand.K) return; const H = this.hand, k = this.show = this.asked === 'move' && !H.K.move.on ? 'hit' : this.asked, K = H.K[k], B = this.other && read(this.base)[k], blow = B && k === 'hit' && (B.mods.join() !== K.mods.join() || B.move !== K.move), S = this.act = sceneOf(this.topic, k, { special: H.K.move.on, shot: !!K.tree, thrust: GRIP[H.kind] === 'lance' && H.kind !== 'scythe', close: H.kind === 'claws' }), spots = S ? JSON.stringify(S.at) : K.tree ? (blow ? 'past' : 'far') : PLACES[K.move] || (k === 'dash' ? 'line' : 'near'), Y = this.you, D = this.dummies; this.s = 0; this.step = 0; this.ends = false; this.tape = S?.tape || [k]; this.wide_ = !!K.tree && !S?.own; if (anew) { this.loops = 0; this.still = false; this.ease = 1; }
    if (anew || spots !== this.spots) { this.spots = spots; H.stop(); this.arms.clear(); this.acts.length = 0; Y.pos[0] = Y.pos[2] = this.vel[0] = this.vel[1] = 0; this.face = 0; this.body.reset(); const n = Math.max(this.count, !K.tree && (K.has('chase') || K.has('throw') || K.has('push') || K.has('tie') || K.has('crash') || K.has('spread')) ? 3 : 1); const L = S ? [...S.at, ...MORE.filter(([x, z]) => S.at.every((q) => Math.hypot(q[0] - x, q[1] - z) > 0.9))].slice(0, Math.max(S.at.length, this.count)) : SPOTS[spots].slice(0, n); D.forEach((d, i) => { const s = L[i]; d.show(!!s); if (s) { d.home = s; d.clear(); } }); this.frame = S ? 'scene' : K.tree ? 'wide' : spots === 'round' ? 'round' : spots === 'near' ? 'close' : 'long'; this.fit = null; }
    // every round begins alike: who is about to fall, who is stunned, how the figure feels
    Y.hp = 100 * (S?.life ?? 1); if (S) { this.aim.drop(); Y.cur = null; this.aim.choose(this.dummies[0].id); H.cards.renew(); H.cards.powers.n = S.start || 0; if (S.nth) H.cards.gifts.n = S.nth; if (S.meter) H.waits.move = 0; D.forEach((d, i) => { d.hp = i < (S.weak || 0) ? 0.01 : 9; d.dead = false; d.stun = i < (S.cold || 0) ? 3.4 : 0; }); if (S.laid) H.cards.pool([0, R, 2.4], 1.2, 6, 0, ''); } this._bars();
  }
  // one thing of the tape begins. -> what is done once it is over
  _do(w) {
    const H = this.hand, h = this.you.held, go = this.you.go; H.since = 0; this.pressed = w === 'shot' ? null : w === 'dash' || w === 'turn' ? 'dash' : w === 'move' ? 'move' : 'hit'; if (w === 'hit') h.hit = true; else if (w === 'one' || w === 'meet') H.press('hit'); else if (w === 'move') { H.press('move'); h.move = true; } else if (w === 'dash') { go[1] = 1; H.press('dash'); } if (w === 'shot' || w === 'turn') this._shoot(); else if (w === 'meet') this.acts.push({ s: 0.02, f: () => this._shoot(0.05) }); this.s1 = this.s; this.late = w === 'turn';
  }
  // the first of them shoots at the figure: a light gathers before him, then it flies
  _shoot(wait = 0.3) { const b = this.dummies[0], Y = this.you, from = () => { const l = Math.hypot(b.at[0] - Y.pos[0], b.at[1] - Y.pos[2]) || 1; return [b.at[0] + (Y.pos[0] - b.at[0]) / l * 0.4, R + 1.15, b.at[1] + (Y.pos[2] - b.at[1]) / l * 0.4]; }; for (let i = 0; i < wait * 20; i++) this.acts.push({ s: i * 0.05, f: () => this.X.glow(from(), RED, 0.3 + i * 0.12, 1 + i * 0.2) }); this.acts.push({ s: wait, f: () => { const p = from(); this.arms.fire(b, SHOT, p, norm([Y.mid[0] - p[0], Y.mid[1] - p[1], Y.mid[2] - p[2]]), { side: 'wild', target: Y, dmg: 1 }); } }); }
  _heal(n) { const Y = this.you; Y.hp = Math.min(Y.max, Y.hp + n); this.cured = 0.5; }
  _round(dt) {
    const H = this.hand, h = this.you.held, k = this.show, go = this.you.go; this.s += dt; go[0] = go[1] = 0; if (this.step === 0 && this.s > 0.3) { this.step = 1; H.waits.move = H.waits.dash = 0; H.combo = this.wide_ && k === 'hit' && this.spots !== 'past' && !this.act?.all ? 2 : 0; this.i = 0; this._do(this.tape[0]); }
    else if (this.step === 1) { const t = this.s - this.s1, w = this.tape[this.i]; if (this.late && t > 0.5) { this.late = false; go[1] = 1; H.press('dash'); } if (h.hit && H.combo === 0 && H.act && t > 0.1 && !(H.act.hold > 0 && H.act.hold < 0.5)) h.hit = false; if (t > 0.75) h.move = false; if (t > (w === 'shot' ? 0.95 : w === 'turn' ? 0.7 : 0.15) && !h.hit && !H.busy && !H.plan.length) { if (++this.i < this.tape.length) this._do(this.tape[this.i]); else { this.step = 2; this.s1 = this.s; } } }
    else if (this.step === 2) { const t = this.s - this.s1 - (this.act?.rest || 0), far = Math.hypot(this.you.pos[0], this.you.pos[2]); if (t > 0.7) { this.ends = true; if (far > 0.05) { go[0] = -this.you.pos[0] / far * Math.min(0.5, far); go[1] = -this.you.pos[2] / far * Math.min(0.5, far); } } if (t > 5 || (t > 1.2 && far < 0.12 && this.dummies.every((d) => !d.on || (!d.st && Math.hypot(d.at[0] - d.home[0], d.at[1] - d.home[1]) < 0.12)))) { if (++this.loops >= ROUNDS) this.rests = true; this._begin(); } }
  }

  // ---- one steers it oneself
  drive(on) {
    if (on) this.desk(null);
    if (on === this.free) return; this.free = on; const Y = this.you; this.keys.clear(); this.now.clear(); this.hand.stop(); this.arms.clear(); this.acts.length = 0; Y.held.hit = Y.held.move = false; this.arena.visible = on; this.act = null; Y.hp = Y.max; this._bars(); this.aim.drop(); Y.cur = null; this.yaw = 0; this.tilt = 0.62; this.rests = false; this.wake(); this.ease = 1; if (!on) { this._begin(true); return; }
    Y.pos[0] = Y.pos[2] = this.face = 0; this.frame = 'free'; this.fit = null; this.spots = 'free'; this.dummies.forEach((d, i) => { d.show(true); d.home = SPOTS.free[i]; d.clear(); });
  }
  down(c) { const n = FIGHT[c]; this.keys.add(c); if (n) this.hand.press(n === 'power' ? 'move' : n); return !!n || c in WAY; }
  _turn(x, y) { this.yaw = wrap(this.yaw - x); this.tilt = clamp(this.tilt + y, 0.2, 0.95); this.lookT = 0; }
  _steer(dt) {
    const Y = this.you, H = this.hand, I = this.ui.input, m = [I.tm[0], I.tm[1]], K = this.keys, on = (k) => PADS[k].some((n) => I.down.has(n)); if (I.last === 'pad') { m[0] += I.ax[0]; m[1] -= I.ax[1]; if (I.ax[2] || I.ax[3]) this._turn(I.ax[2] * dt * 2.6, I.ax[3] * dt * 2); } for (const c of K) if (WAY[c]) { m[0] += WAY[c][0]; m[1] += WAY[c][1]; } const l = Math.hypot(m[0], m[1]); if (l > 1) { m[0] /= l; m[1] /= l; }
    for (const k in PADS) { const d = on(k); if (d && !this.now.has(k)) H.press(k); this.now[d ? 'add' : 'delete'](k); } const holds = (k, n) => this.now.has(k) || [...K].some((c) => FIGHT[c] === n); Y.held.hit = holds('hit', 'hit'); Y.held.move = holds('move', 'power'); this.lookT += dt;
    const T = I.tap; I.tap = null; if (T) { let best = null, far = 46; const w = this.ui.view.clientWidth, h = this.ui.view.clientHeight, E = this.stage.eye; for (const d of this.dummies) { V.set(d.mid[0] - E[0], d.mid[1] - E[1], d.mid[2] - E[2]).applyMatrix4(this.vp); const q = Math.hypot((V.x + 1) / 2 * w - T[0], (1 - V.y) / 2 * h - T[1]); if (V.z < 1 && q < far && !d.dead) { far = q; best = d; } } if (best) this.aim.choose(best.id); }
    const see = this.yaw - OVER, way = (a) => { const s = Math.sin(see + a), c = Math.cos(see + a), k = l || 1; return [(s * m[1] - c * m[0]) / k, (c * m[1] + s * m[0]) / k]; }, alone = this.lookT > 1.2, pushed = l > 0.2 ? way(0) : null, turn = steer(m[0], see, this.aim.cur, alone), c = Y.cur = this.aim.update(dt, { me: { r: 0.35, kind: H.kind, far: H.far, busy: H.busy }, foes: this.W.foes(), look: [Math.sin(see), Math.cos(see)], pushed, way: pushed && way(turn), hand: this.lookT, pressed: !!H.ask, holding: Y.held.hit });      // up on the screen is where the eye looks
    const g = pushed ? way(turn) : null, k = Math.min(1, l); Y.go[0] = g ? g[0] * k : 0; Y.go[1] = g ? g[1] * k : 0; this.yaw = wrap(this.yaw + this.follow.update(dt, { yaw: see, cur: c, push: m, hand: this.lookT, touch: this.ui.touchscreen, reduce: this.ui.calm, much: 1 }) * dt);
    if (c) { const S = this.spot ||= [0, R, 0], b = c.f.b.at, f = this.spotOf === c.f.id ? 1 - Math.exp(-dt * 22) : 1; this.spotOf = c.f.id; S[0] += (b[0] - S[0]) * f; S[2] += (b[1] - S[2]) * f; this.X.mark(S, UP, { r: 0.6, kind: 'thin', color: MARK, power: lands(H.kind, c) || H.far ? 1 : 0.4 }); } else this.spotOf = null;
  }
  get waits() { const H = this.hand; return { move: H.waits.move / H.all.move, dash: H.waits.dash / H.all.dash }; }
  get fight() { const H = this.hand; return { move: H.K?.move.on ? { name: 'special', left: H.waits.move, all: H.all.move } : null, dash: { left: H.waits.dash, all: H.all.dash } }; }
  labels() { return this.ui.input?.last === 'pad' ? { hit: 'X', power: 'Y', dash: 'B', walk: 'stick' } : { hit: 'E', power: 'F', dash: 'Space', walk: 'WASD' }; }

  // ---- time. The rounds thirty times a second, trying it oneself in every picture
  update(dt) {
    if (this.table) { this.due = (this.due || 0) + dt; if (this.due > 0.022 && this.as) { this._desk(Math.min(0.06, this.due)); this.due = 0; } return; }
    if (this.still || !this.hand.K) return; this.due = (this.due || 0) + dt; if (!this.free && this.due < 0.03) return; const real = Math.min(0.06, this.due); this.due = 0; if (this.rests && this.step === 0) { if ((this.ease *= Math.exp(-real * 7)) < 0.03) { this.still = true; this.rests = false; return; } }
    let s = real * (this.free ? 1 : PACE) * this.ease; if (this.stopT > 0) { this.stopT -= real; s *= 0.08; } else if ((this.slowT -= real) > 0) s *= 0.4;      // what a module does is over in a moment: time goes slower while it happens
    this._step(Math.max(s, 1e-4)); this._look(real); this.dirty = true;
  }
  _step(dt) {
    this.t += dt; this.hurtT -= dt; this.cured -= dt; const L = this.acts; for (let i = L.length - 1; i >= 0; i--) if ((L[i].s -= dt) <= 0) L.splice(i, 1)[0].f(); if (this.posed) this.you.cur = null; else if (this.free) this._steer(dt); else { this._round(dt); this.you.cur = this.spots === 'far' || (this.act && this.wide_) ? null : this.aim.update(dt, { me: { r: 0.35, kind: this.hand.kind, far: this.hand.far, busy: this.hand.busy }, foes: this.W.foes(), look: [0, 1], pushed: null, hand: 9, pressed: true, holding: false }); }
    this._walk(dt); for (const d of this.dummies) if (d.on) d.update(dt); this.arms.update(dt, 1); this.out = this.hand.update(dt); this.X.update(dt); this.fxs.update(dt, this.t, { pos: this.you.pos, up: UP, facing: this.you.aim, speed: 0, mode: 'foot' }); this.jolt = Math.max(0, this.jolt - dt * 0.35);
  }
  _walk(dt) {
    const Y = this.you, P = Y.pos, o = this.out, v = this.vel, m = this.m, was = this.face; if (o?.thrust) { v[0] = o.thrust[0]; v[1] = o.thrust[2]; } else { const k = 1 - Math.exp(-dt * 14); for (const i of [0, 1]) v[i] += (Y.go[i] * RUN - v[i]) * k; } P[0] += v[0] * dt; P[2] += v[1] * dt; const lift = o?.lift || 0;
    if (!this.hand.busy) for (const d of this.dummies) { const x = P[0] - d.at[0], z = P[2] - d.at[1], l = Math.hypot(x, z); if (d.on && d.st !== 1 && d.st !== 2 && l < 0.62 && l > 1e-3) { P[0] += x / l * (0.62 - l); P[2] += z / l * (0.62 - l); } } if (this.free) { const l = Math.hypot(P[0], P[2]); if (l > ARENA) { P[0] *= ARENA / l; P[2] *= ARENA / l; } }
    const c = Y.cur, to = o?.face ? null : !this.free ? 0 : c && c.gap < 7 ? Math.atan2(c.n[0], c.n[1]) : Math.hypot(v[0], v[1]) > 0.3 ? Math.atan2(v[0], v[1]) : was; this.face = to === null ? Math.atan2(o.face[0], o.face[2]) : wrap(was + wrap(to - was) * (1 - Math.exp(-dt * 14))); const s = Math.sin(this.face), k = Math.cos(this.face); Y.facing[0] = Y.aim[0] = s; Y.facing[1] = Y.aim[2] = k;
    this.at[0] = P[0]; this.at[1] = R + lift; this.at[2] = P[2]; Y.mid[0] = P[0]; Y.mid[1] = R + 1 + lift; Y.mid[2] = P[2]; for (let i = 0; i < 3; i++) Y.sph[0].p[i] = Y.mid[i]; m.vel[0] = clamp(v[0] * k - v[1] * s, -9, 9); m.vel[1] = clamp(v[0] * s + v[1] * k, -9, 9); m.speed = Math.min(9, Math.hypot(v[0], v[1])); m.turn = clamp(wrap(this.face - was) / dt, -9, 9); m.action = null; this.hand.motion(m); this.body.root.rotation.y = this.face; this.body.update(dt, this.t, m);
  }
  _harm(b, h) {
    if (b === this.you) { if (this.hand.guard(h)) return 0; b.hp = Math.max(6, b.hp - 20); this.jolt = 0.06; this.X.glow(b.mid, RED, 1.3, 1.6); this.X.streak(h.pos || b.mid, b.mid.map((c, i) => c + (h.dir?.[i] || 0) * 0.6), { color: RED, wide: 0.12, power: 1.6, life: 0.14, kind: 'spark' }); this.hurtT = 0.4; return h.dmg; }
    if (h.drain) this._heal(h.dmg * h.drain); const d = h.dir || UP, p = h.pos || b.mid; b.hurt(h, h.dmg / (3.4 * 14 * (this.hand.force.hit || 1) * { blade: 1, lance: 1.2, maul: 3 }[GRIP[this.hand.kind]])); if (!h.small) this.X.streak([0, 1, 2].map((i) => p[i] - d[i] * 0.3), [0, 1, 2].map((i) => p[i] + d[i] * 0.7), { color: [1, 0.95, 0.85], wide: 0.09, power: 1.5, life: 0.1, kind: 'spark' }); return h.dmg; }

  // ---- the eye: held still, and so far off that all of it is in its box, whatever its shape. From one place to another it glides
  // -> [bearing, height (radians), distance, x, y, z it looks at, how wide the ground is seen, and about where: z, x]
  _fit() {
    const as = this.as, F = this.frame, q = clamp((as - 1) / 1.4, 0, 1), many = this.dummies[1].on, K = this.hand.K[this.show], heavy = this.hand.kind === 'maul', p = this.you.pos; let az, el, B, c;
    if (this.posed) { const [y, d] = NEAR[this.posed.at] || [0.88, 5.6]; return [0.26 - this.posed.yaw, 0.05, d * Math.max(1, 0.88 / as), 0, y, 0, 11, 0, 0]; }
    if (F === 'free') { const s = Math.sin(this.yaw), k = Math.cos(this.yaw), up = as < 1; return [Math.PI - this.yaw + OVER, this.tilt + (up ? 0.06 : 0), up ? 13.5 : 11.2, p[0] + s * 2.2, up ? -0.7 : 0.9, p[2] + k * 2.2, 11, p[2] + k * 2.5, p[0] + s * 2.5]; }
    if (F === 'scene') {
      const S = this.act || {}, L = this.dummies.filter((d) => d.on).map((d) => d.home), z1 = Math.max(S.to || 0, ...L.map((q) => q[1])), a = S.from || 0, z0 = Math.min(a - 0.7, ...L.map((q) => q[1] - 0.5)), w = Math.max(...L.map((q) => Math.abs(q[0]))), long = z1 - a > 3.9, h = K.move === 'leap' && this.show === 'move' ? 3.5 : heavy ? 3 : 2.15; az = (long ? 122 : 130) - 16 * q; el = (w > 1.7 || L.length > 3 ? 27 : 20) - 5 * q; c = [0, 1, (z0 + z1) / 2];
      B = [[0, h, a + 0.1], [0, 0, z0], [0, h, a + Math.min(z1 - a, 1.8)], ...L.flatMap(([x, z]) => [[x - 0.55, 0, z], [x + 0.55, 0, z + 0.3], [x, 1.9, z]]), ...(S.to ? [[0, h, S.to + 0.4], [0, 0, S.to + 0.4]] : []), ...(S.lift ? [[L[0][0], S.lift, L[0][1]]] : []), ...(S.wide ? [[-3.6, 0, S.wide], [3.6, 0, S.wide], [0, 3.4, S.wide], [0, 0, S.wide + 3.6], [0, 0, S.wide - 3.6]] : [])];
    } else if (F === 'wide') { az = 156 - 40 * q ** 0.8; el = 30 - 8 * q; B = [[0, 1.9, 0], [1.5, 0.9, 0], [-1.5, 0.9, 0], [0, 0, -1.2], [2.2, 0, 5.2], [-2.2, 0, 5.2], [2.2, 1.9, 5.2], [-2.2, 1.9, 5.2], [1.2, 2, 6.5], [-1.2, 2, 6.5]]; c = [0, 1, 3]; }
    else if (F === 'long') { const L = this.spots === 'line', z = L ? 6 : many ? 5.6 : 4.9, x = many ? 1.3 : 0.7, h = K.move === 'leap' ? 3.5 : 1.95; az = L ? 124 - 18 * q : 134 - 22 * q; el = L ? 20 - 5 * q : 22 - 7 * q; B = [[0, h - (h > 2 ? 0.7 : 0), 0], [0, 0, -0.75], [0, h, z * 0.42], [x, 0, z * 0.5], [-x, 0, z * 0.5], [x, 0.4, z], [-x, 0.4, z], [0, 1.6, z]]; c = [0, 1, z / 2]; }
    else if (F === 'round') { const r = many ? 2.2 : 1.7; az = 134; el = 31; B = [[0, 2, 0.4], [r, 0, 0.5], [-r, 0, 0.5], [0, 0, 0.5 + r], [0, 0, 0.5 - r], [r * 0.7, 1.3, 0.5 + r * 0.7], [-r * 0.7, 1.3, 0.5 - r * 0.7]]; for (const d of this.dummies) if (d.on) B.push([d.home[0] * 1.12, 2.15, d.home[1] * 1.12], [d.home[0] * 1.12, 0, d.home[1] * 1.12]); c = [0, 1, 0.5]; }
    else { const M = heavy && (K.move || this.show === 'hit'), h = M ? 3.05 : 2.15, z = M ? 3.9 : 3.3; az = 120; el = 15; B = [[0, h, 0.2], [0, 0, M ? -1.7 : -0.6], [0, 0, z], [0, 1.9, z], [-0.7, 0.9, -1], ...(many ? [[-1.9, 0.6, 2.2], [1.9, 1.3, 2.4], [0.8, 1.6, 3.9], [-0.8, 0, 3.9]] : [[-1.3, 0.8, 1.4], [1.3, 0.9, 1.6]])]; c = [0, 1, many ? 1.8 : 1.4]; }
    if (F !== 'wide') { if (K.has('lift')) B.push([0, 3.9, 1.8]); if (K.has('long')) B.push([-2, 1, 1.4], [2, 1, 1.4]); if (heavy) B.push([0, 0, -1.6]); } const mid = c[2]; az *= Math.PI / 180; el *= Math.PI / 180; const D = [-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], f = D.map((v) => -v), r = norm(cross(f, UP)), u = cross(r, f), th = Math.tan(Math.PI * 13 / 180); let d = 14;
    for (let k = 0; k < 12; k++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of B) { const e = [0, 1, 2].map((i) => p[i] - c[i] - D[i] * d), dot = (a) => e[0] * a[0] + e[1] * a[1] + e[2] * a[2], z = dot(f) * th, x = dot(r) / z / as, y = dot(u) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const mx = (x0 + x1) / 2 * th * as * d, my = (y0 + y1) / 2 * th * d; for (let i = 0; i < 3; i++) c[i] += r[i] * mx + u[i] * my; d *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.93; }
    return [az, el, d, ...c, F === 'wide' ? 9.5 : F === 'scene' ? 7 + mid * 0.7 : F === 'long' ? 6 + mid * 0.7 : 7, mid, 0];
  }
  // over the figure's head: its health and how full the Special is, where that is what a module is about, and the key it presses, where it presses more than one
  _bars() {
    const S = this.act, k = S ? `${!!S.bar}${!!S.meter}` : ''; if (this.barsAre === k && (!k || this.bars?.parentNode === this.box)) return; this.barsAre = k; this.bars?.remove(); this.bars = null; if (!S?.bar && !S?.meter) return; const E = this.bars = document.createElement('div'); E.className = 'pvb'; for (const [on, n, t] of [[S.bar, 'life', 'Health'], [S.meter, 'full', 'Special']]) if (on) { const r = document.createElement('div'), s = document.createElement('span'), i = document.createElement('i'), u = document.createElement('u'); r.className = n; s.textContent = t; i.append(u); r.append(s, i); E.append(r); E[n] = u; } this.box.append(E);
  }
  _place() {
    const E = this.bars; if (!E) return; const Y = this.you, e = this.stage.eye, W = this.ui.view.clientWidth, H = this.ui.view.clientHeight, k = (this.rect[2] * W) / (this.box.offsetWidth || 1) || 1; V.set(Y.pos[0] - e[0], this.at[1] + 2.2 - e[1], Y.pos[2] - e[2]).applyMatrix4(this.vp); E.style.transform = `translate(${Math.max((E.offsetWidth || 150) / 2 + 6, ((V.x + 1) / 2 * W - this.rect[0] * W) / k)}px, ${((1 - V.y) / 2 * H - this.rect[1] * H) / k}px) translate(-50%, -100%)`;
    if (E.life) { E.life.style.width = `${Y.hp}%`; E.life.parentNode.className = this.hurtT > 0 ? 'hurt' : this.cured > 0 ? 'cured' : ''; } if (E.full) { const w = this.hand.waits.move / (this.hand.all.move || 1); E.full.style.width = `${100 * (1 - Math.min(1, w))}%`; }
  }
  _look(real) { if (!this.as) return; if (!this.fit || this.free || this.posed) this.fit = this._fit(); const C = this.cam ||= this.fit.slice(); for (let i = 0; i < 9; i++) C[i] += (i ? this.fit[i] - C[i] : wrap(this.fit[i] - C[i])) * (this.free && !i ? 1 : 1 - Math.exp(-real * (this.free && i > 2 ? 9 : 5))); }
  // ---- the picture: asked for by pipe.render() in place of the world. What was the world's is put back afterwards
  _swap() { for (const o of this.own) { const was = o[0].value; o[0].value = o[1]; o[1] = was; } }
  draw(pipe) {
    if (!this.dirty || !this.cam) return; this.dirty = false; const [az, el, d, x, y, z, wide, mz, mx] = this.cam, S = this.stage, E = S.eye, c = pipe.camera, [l, t, w, h] = this.rect, j = this.jolt, sh = j * Math.sin(this.t * 71); E[0] = x - Math.sin(az) * Math.cos(el) * d; E[1] = R + y + Math.sin(el) * d + sh; E[2] = z + Math.cos(az) * Math.cos(el) * d + j * 0.6 * Math.cos(this.t * 53);
    const was = { fov: c.fov, at: pipe.shadowCenter, r: pipe.shadowRadius, eye: pipe.eye, dusk: DRAWN.dusk }; Q.copy(c.quaternion); V.copy(c.up); this._swap(); this.X.uGain.value = 1; S.place(); c.fov = 26; c.setViewOffset(pipe.w * w, pipe.h * h, -l * pipe.w, -t * pipe.h, pipe.w, pipe.h); c.up.set(0, 1, 0); c.lookAt(x - E[0], y + R + sh - E[1], z - E[2]); c.updateMatrixWorld(); this.vp.copy(c.matrixWorldInverse).premultiply(c.projectionMatrix);
    this._place(); this.mid.value.set(mx - E[0], R - E[1], mz - E[2]); this.wide.value = wide; pipe.shadowCenter = this.mid.value; pipe.shadowRadius = 9; pipe.eye = E; DRAWN.dusk = 0.85; if (S.fresh.length) pipe.prepare(S.fresh);
    try { pipe.render(S.scene); } finally { this._swap(); pipe.shadowCenter = was.at; pipe.shadowRadius = was.r; pipe.eye = was.eye; DRAWN.dusk = was.dusk; c.fov = was.fov; c.up.copy(V); c.quaternion.copy(Q); c.view = null; c.aspect = pipe.w / pipe.h; c.updateProjectionMatrix(); }
  }
  dispose() { this.desk(null); this.pipe.guest = null; this.bars?.remove(); for (const f of this.off) f?.(); this.ro.disconnect(); this.hand.dispose(); for (const d of this.dummies) casters.delete(d.o); casters.delete(this.arena); for (const o of [this.floor, this.arena, this.dummies[0].o]) { o.geometry.dispose(); o.material.dispose(); } this.air.dispose(); this.X.dispose(); this.fxs.dispose(); this.body.root.traverse((o) => o.geometry?.dispose()); this.body.skeleton.dispose(); this.body.dispose(); }
}
