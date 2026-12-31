// The Seeker, put together. Give it what the body is doing and it does the rest.
//
//   const me = new SeekerBody(); stage.add(me.root, pos);
//   me.update(dt, t, motion); me.setSelf(self); me.hold('fork'); me.setInside(true); me.setButtons([2, 5]);
//
// motion (all in the root's own frame: +z ahead, +y up, +x to the LEFT; origin between the feet):
//   mode   'foot'|'fall'|'glide'|'swim'|'climb'|'sit'|'seat'|'knocked'
//   speed  m/s ahead (or vel: [x, z]), vy m/s up, turn rad/s (positive = to the left), lean -1..1 (positive = left)
//   slope  [pitch, roll] of the ground, radians: positive = higher ahead, higher to the left
//   wind   [x, y, z] m/s        look  [x, y, z] a point to look at, or null
//   ready  true = something hostile is near, the blade is out       hurt 0..1 just hit, from [x, z] where from       pitch  how far up a shot goes, radians
//   action null|'strike1'|'strike2'|'strike3'|'shoot'|'dash'|'ring'|'cut'|'reach'|'cast'|'reel'|'drink'|'pour'|'read'|'plant'|'stow', actionT 0..1
//   ragged 0..1                 how worn the hem is
//   sit    'knees' (default)|'cross'      seatY  height of the seat (0.42)
//   under  true = below the surface in 'swim'   mist  > 0 = thinned out (Haze)
//   wall   distance to the wall in 'climb' (0.30)
// In 'sit' and 'seat' the origin is on the floor under the hips. In 'swim' the surface is WATERLINE above the root.
import { armorParts, bootParts } from '../craft/gear-model.js';
import * as THREE from '../three.js';
import { cast, casters, U } from '../gfx/materials.js';
import { TINT, TIDE, EMBER, HAZE, LOAM, SPARK, STILL } from '../essence/tones.js';
import { INK } from '../core/color.js';
import { damp, clamp, smooth, TAU } from '../core/math.js';
import { unit, hash2 } from '../core/hash.js';
import { Rig, B, NB } from './rig.js';
import { bodyGeometry, mantle, PZ } from './model.js';
import { Animator, WATERLINE, outOf } from './poses.js';
import { Cloak, SCARF } from './cloak.js';
import { Tools } from './tools.js';
import { Motes } from './motes.js';
import { grow, keyOf } from './growth.js';
import { makeUniforms, clothMat } from './look.js';

const SEWN = Array.from({ length: 8 }, (_, i) => mantle(0.1, 0.30 + i * 0.088, 0.012));                       // where the buttons are
const TOOL_OF = { ring: 'fork', cut: 'none', cast: 'rod', reel: 'rod', drink: 'cup', pour: 'thermos', read: 'slate' };      // what an action brings out by itself
const HAZY = [0.62, 0.52, 0.72], WET = [0.55, 0.78, 0.86], v = new Float64Array(3);
const FROM = [[B.clavL, 0.1], [B.armL, 0.1], [B.clavR, -0.1], [B.armR, -0.1]];      // from inside the hood the sleeves come up from under the picture: where they are cut off is never seen
export class SeekerBody {
  constructor() {
    this.root = new THREE.Group(); this.root.name = 'seeker'; this.rig = new Rig(); this.anim = new Animator(this.rig); this.cloak = new Cloak(this.rig); this.u = makeUniforms(); this.inside = false; this.tool = null; this.opts = null; this.thin = 1; this.buttons = [];
    this.mats = { out: [clothMat(this.u), clothMat(this.u, { cloak: true })], in: null };
    this.skeleton = new THREE.Skeleton(Array.from({ length: NB }, () => new THREE.Bone()), Array.from({ length: NB }, () => new THREE.Matrix4())); this.skeleton.update = () => {}; this.skeleton.computeBoneTexture(); this.rig.m = this.skeleton.boneMatrices; for (let i = 0; i < NB; i++) this.rig.m[i * 16 + 15] = 1;
    this.body = this._skinned(bodyGeometry(), this.mats.out[0]); this.cloth = new THREE.Mesh(this.cloak.geometry, this.mats.out[1]); this.cloth.frustumCulled = false; cast(this.cloth); this.root.add(this.body, this.cloth);
    this.tools = new Tools(this.rig, this.u); this.sockets = this.tools.sockets; this.fp = false; this.motes = new Motes(); this.root.add(this.tools.root, this.motes.mesh); this.grown = null; this.growth = null;
    this.env = { vel: [0, 0], vy: 0, turn: 0, wind: [0, 0, 0], mode: 'foot', groundY: (x, z) => this.anim.groundY(x, z), seat: -1, open: 0, openL: 0, grab: 0, sub: 0 }; this.cost = 0; this.pulse = 0; this.wasRinging = false; this.bits = Array.from({ length: 26 }, (_, i) => ({ t: unit(hash2(i, 5)) * 3, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, k: 0 })); this.steps = this.anim.steps; this.boots = this.shod = null;
  }
  _skinned(g, m) { const s = new THREE.SkinnedMesh(g, m); s.bindMode = THREE.DetachedBindMode; s.skeleton = this.skeleton; s.bindMatrix.identity(); s.bindMatrixInverse.identity(); s.frustumCulled = false; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); return cast(s); }
  // aboard, the light is the cabin's
  setInside(on) { on = !!on; if (on === this.inside) return; this.inside = on; if (on && !this.mats.in) this.mats.in = [clothMat(this.u, { interior: true }), clothMat(this.u, { cloak: true, interior: true })]; const m = this.mats[on ? 'in' : 'out']; this.body.material = m[0]; this.cloth.material = m[1]; if (this.grown) this.grown.material = m[0]; for (const o of [this.boots, this.armor]) if (o) o.material = this.tools._solid(on); this.tools.setInside(on); }
  // gear: { mark, tints } of the boots one wears, or null. One stands as much higher as their soles are thick
  setBoots(gear) { if (gear === this.shod) return; this.shod = gear; if (this.boots) { casters.delete(this.boots); this.root.remove(this.boots); this.boots.geometry.dispose(); this.boots = null; } this.anim.sole = 0; if (!gear) return; const p = bootParts(gear.mark, gear.tints); this.anim.sole = p.lift; this.boots = this._skinned(p.geometry, this.tools._solid(this.inside)); this.boots.visible = !this.fp; this.root.add(this.boots); }
  // all four at once, as craft/armor.js looks() gives them
  wears(L) { const b = JSON.stringify(L?.boots || null); if (b !== this.shoes) { this.shoes = b; this.setBoots(L?.boots || null); } this.setArmor(L && { visor: L.visor, chest: L.chest, gloves: L.gloves }); }
  // the rest of the armor: { visor, chest, gloves }, each { mark, tints } or null
  setArmor(L) { const k = JSON.stringify(L || null); if (k === this.clad) return; this.clad = k; if (this.armor) { casters.delete(this.armor); this.root.remove(this.armor); this.armor.geometry.dispose(); this.armor = null; } const g = L && armorParts(L); if (!g) return; this.armor = this._skinned(g, this.tools._solid(this.inside)); this.armor.visible = !this.fp; this.root.add(this.armor); }
  // null|'fork'|'cup'|'thermos'|'rod'|'lantern'|'slate'|'specimen'. opts: { model } for a specimen, { line: [x,y,z]|null } for the rod
  // the buttons one has been given, [tone, ...], in the order they came: down the front of the coat, and each one's
  // light again on the webbing of the pack, two and two, because it is from behind that one mostly sees oneself
  setButtons(tones) { this.buttons.length = 0; for (const t of tones || []) if (TINT[t] && this.buttons.length < 8) this.buttons.push(t); }
  hold(tool, opts = null) { this.tool = tool || null; this.opts = opts; }
  setTone(chord) { this.tools.setTone(chord); }
  setBeat(hz) { this.tools.beat = hz * TAU; }                  // while ringing: how fast the note beats against the thing's own (0 = still, matched)
  ring(k = 1) { this.anim.release(k); this.cloak.ring(k); this.pulse = k; }      // the note goes out through the body (done by itself when action 'ring' ends)
  // seen from inside the hood: the arms and what they hold, nothing else of oneself, and no shadow of it
  setFirst(on) { if (on === this.fp) return; this.fp = this.anim.fp = on; this.anim.first = true; if (!this.arms) { const g = new THREE.BufferGeometry(), b = this.body.geometry; for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.userData.arms); this.arms = this._skinned(g, this.mats.out[0]); cast(this.arms, false); this.root.add(this.arms); } this.arms.visible = on; for (const o of [this.body, this.grown, this.boots, this.armor, this.cloth, this.motes.mesh]) if (o) o.visible = !on; if (!on) this.reset(); }
  reset() { this.cloak.reset(); this.anim.first = true; }      // after a jump in place: no trailing
  set groundAt(f) { this.anim.groundAt = f; }                  // optional (x, z) -> height of the ground in the root's frame: steps, stones
  // who you have become
  setSelf(self) {
    if (!self) return; if (self.fork) this.tools.setTone(self.fork.depth ? self.fork.chord : null); const key = keyOf(self); if (this.growth && this.growth.key === key) return;
    const g = this.growth = grow(self), n = g.nat; this.u.uNatA.value.set(n[0], n[1], n[2], n[3]); this.u.uNatB.value.set(n[4], n[5], n[6], n[7]);
    if (this.grown) { casters.delete(this.grown); this.root.remove(this.grown); this.grown.geometry.dispose(); this.grown = null; } if (g.geometry) { this.grown = this._skinned(g.geometry, this.mats[this.inside ? 'in' : 'out'][0]); this.root.add(this.grown); }
    this.cloak.setRibbons([...SCARF, ...g.ribbons]);
  }

  update(dt, t, motion) {
    const t0 = performance.now(), A = this.anim, e = this.env, O = A.out, mode = motion.mode || 'foot', act = motion.action || null; dt = Math.min(dt, 0.1);
    this._orbs(t); A.update(dt, t, motion, act ? TOOL_OF[act] || this.tool : this.tool);
    if (this.wasRinging && act !== 'ring') { this.cloak.ring(1); this.pulse = 1; } this.wasRinging = act === 'ring'; this.pulse = Math.max(0, this.pulse - dt * 1.1); this.u.uPulse.value = this.pulse; this.u.uHem.value = 0.05 + 0.30 * (motion.ragged || 0);
    e.vel[0] = A.vx; e.vel[1] = mode === 'sit' || mode === 'seat' ? 0 : A.vz; e.vy = mode === 'foot' ? 0 : motion.vy || 0; e.turn = A.turn; e.mode = mode; e.sub = motion.sub || motion.under ? 1 : 0; const w = motion.wind; if (w) { e.wind[0] = w[0]; e.wind[1] = w[1]; e.wind[2] = w[2]; } else e.wind[0] = e.wind[1] = e.wind[2] = 0; e.seat = mode === 'seat' ? motion.seatY ?? 0.42 : -1; e.open = O[13]; e.openL = act || this.tool === 'cup' ? O[13] : O[13] * 0.3; e.grab = mode === 'glide' ? 1 : 0;
    const worn = this.tools.pack = mode !== 'seat'; this.u.uPack.value = worn ? 1 : 0; this.u.uHand.value.set(0.085 - 0.075 * clamp(outOf(O, 0), 0, 1), 0.085 - 0.075 * clamp(outOf(O, 1), 0, 1)); this.thin = damp(this.thin, motion.mist > 0 ? 0.30 : 1, 4, dt); this.u.uDissolve.value = this.thin > 0.985 ? 1 : this.thin;
    this.tools.update(dt, t, this.tool, this.opts, act, motion.actionT || 0, O, motion); this.rig.skin(); if (this.fp) { this.tools.fork.visible = false; const m = this.rig.m; for (const [b, x] of FROM) { m[b * 16 + 12] += x; m[b * 16 + 13] -= 0.5; m[b * 16 + 14] -= 0.2; } this.skeleton.boneTexture.needsUpdate = true; return; } this.cloak.update(dt, t, e); this._motes(dt, t, motion); this.skeleton.boneTexture.needsUpdate = true;
    this.cost += (performance.now() - t0 - this.cost) * 0.05;
  }
  _orbs(t) {                                                   // the small things that keep a far-gone one company
    const g = this.growth, r = this.rig; if (!g || !g.orbs) return; r.at(v, 0, B.chest, 0, 1.44, -0.30); for (let i = 0; i < g.orbs; i++) { const b = B.orb0 + i, a = t * 0.22 * g.side + i * TAU / g.orbs + 0.4, R = 0.235 + 0.02 * i, k = b * 3; const x = v[0] + Math.sin(a) * R, y = v[1] + 0.10 + 0.13 * Math.cos(a) + 0.02 * Math.sin(t * 0.9 + i * 2), z = v[2] - 0.05 + 0.05 * Math.cos(a * 2); r.p[k] = x; r.p[k + 1] = y; r.p[k + 2] = z; const h = t * 0.35 + i; r.q[b * 4] = 0.12 * Math.sin(h); r.q[b * 4 + 1] = Math.sin(h) * 0.99; r.q[b * 4 + 2] = 0; r.q[b * 4 + 3] = Math.cos(h); }
  }
  _motes(dt, t, m) {
    const M = this.motes, r = this.rig, S = this.sockets, g = this.growth, C = INK.pale, W = INK.warm, T = this.u.uTone.value, br = 0.9 + 0.1 * Math.sin(t * 1.5), K = this.inside ? 0.6 : 0.42 + 0.58 * smooth(0.02, 0.22, U.uHorCol.value.y); M.begin(); M.k = K;      // the eye opens at night: halos need less this.u.uLamp.value = L;
    const h = S.head.position; M.add(h.x, h.y, h.z, 0.075, C[0] * 0.13, C[1] * 0.14, C[2] * 0.15);
    r.at(v, 0, B.pack, -0.030, 1.214, -0.292); const worn = this.tools.pack; if (worn) M.add(v[0], v[1], v[2], 0.085, C[0] * 0.075 * br, C[1] * 0.08 * br, C[2] * 0.09 * br);
    const l = S.lamp.position, held = this.tools.shown === 'lantern', fl = 0.94 + 0.06 * Math.sin(t * 7.3) * Math.sin(t * 3.1); if (held || worn) M.add(l.x, l.y, l.z, held ? 0.62 : 0.17, W[0] * (held ? 0.45 : 0.20) * fl, W[1] * (held ? 0.45 : 0.20) * fl, W[2] * (held ? 0.45 : 0.20) * fl);
    this.u.uLa.value.set(l.x, l.y, l.z, held ? 0.075 * fl : worn ? 0.021 * fl : 0);
    const c = S.core.position, q = this.tools.ring; this.u.uLb.value.set(c.x, c.y, c.z, this.tools.fork.visible ? 0.002 + 0.042 * q : 0); if (this.tools.fork.visible) M.add(c.x, c.y, c.z, 0.10 + 0.28 * q, T.x * (0.10 + 0.5 * q), T.y * (0.10 + 0.5 * q), T.z * (0.10 + 0.5 * q)); if (this.pulse > 0.02) { r.at(v, 0, B.chest, 0, 1.2, 0); const p = this.pulse * this.pulse; M.add(v[0], v[1], v[2], 0.5 + (1 - this.pulse) * 1.6, T.x * p * 0.35, T.y * p * 0.35, T.z * p * 0.35); }
    if (this.thin < 0.98) { const a = 1 - this.thin; for (let i = 0; i < 12; i++) { const p = (t * 0.5 + i * 0.618) % 1; this.cloak.hem((i * 0.377) % 1, v, 0, (i * 0.29) % 1); M.add(v[0], v[1] + p * 0.1, v[2], 0.16 + 0.2 * p, HAZY[0] * a * 0.05, HAZY[1] * a * 0.05, HAZY[2] * a * 0.05, 3); } }
    for (let i = 0; i < this.buttons.length; i++) {
      const T = TINT[this.buttons[i]], k = (0.92 + 0.08 * Math.sin(t * 1.1 + i * 1.9)), f = SEWN[i]; r.at(v, 0, B.chest, f[0], f[1], f[2]); M.add(v[0], v[1], v[2], 0.030, T[0] * k * 1.5, T[1] * k * 1.5, T[2] * k * 1.5);
      if (worn) { r.at(v, 0, B.pack, i & 1 ? 0.064 : -0.064, 1.176 - (i >> 1) * 0.046, PZ - 0.074); M.add(v[0], v[1], v[2], 0.032, T[0] * k * 1.7, T[1] * k * 1.7, T[2] * k * 1.7); }
    }
    if (g && g.depth) this._shed(dt, t, m, g);
    M.end();
  }
  // what falls from the hem: drops, sparks, embers, spores; and the mist it is becoming
  _shed(dt, t, m, g) {
    const M = this.motes, n = g.nat, sw = this.anim.speed, wx = this.env.wind[0] - this.anim.vx, wz = this.env.wind[2] - this.anim.vz, turn = this.anim.turn * dt, c0 = Math.cos(turn), s0 = Math.sin(turn), H = this.cloak; let tot = n[TIDE] + n[EMBER] + n[LOAM] + n[SPARK]; const count = tot > 0 ? Math.min(this.bits.length, Math.round(5 + 9 * tot)) : 0;
    for (let i = 0; i < count; i++) {
      const b = this.bits[i]; b.t -= dt;
      if (b.t < 0) { this.seq = (this.seq || 0) + 1; const a = unit(hash2(this.seq, 11)), u = unit(hash2(this.seq, 12)), c = unit(hash2(this.seq, 13)); let q = a * tot, k = TIDE; for (const T of [TIDE, EMBER, LOAM, SPARK]) { if (q < n[T]) { k = T; break; } q -= n[T]; } b.k = k; H.hem(0.05 + u * 0.9, v, 0, k === TIDE ? 1 : 0.55 + 0.45 * c); b.x = v[0]; b.y = v[1]; b.z = v[2]; b.vx = (c - 0.5) * 0.2; b.vz = (a - 0.5) * 0.2; b.vy = k === TIDE ? 0 : k === SPARK ? 0.5 * c : 0.10 + 0.12 * c; b.life = b.t = k === TIDE ? 0.55 : k === SPARK ? 0.35 + c * 0.5 : 2.2 + 2 * c; b.s = 0.6 + 0.8 * u; b.gap = 0; }
      const k = b.k; if (k === undefined || !b.life) continue; const f = clamp(b.t / b.life, 0, 1), air = k === TIDE ? 0.2 : 1.6; if (k === TIDE) b.vy -= 9 * dt; else if (k === SPARK) { b.vy -= 3 * dt; } b.vx += (wx * 0.6 - b.vx - (k === TIDE ? 0 : 0)) * air * dt; b.vz += (wz * 0.6 - b.vz) * air * dt; b.x += (b.vx - (k === TIDE ? this.anim.vx : 0)) * dt; b.z += (b.vz - (k === TIDE ? this.anim.vz : 0)) * dt; b.y += b.vy * dt; const X = b.x * c0 - b.z * s0; b.z = b.x * s0 + b.z * c0; b.x = X; if (b.y < this.anim.groundY(b.x, b.z)) { b.t = Math.min(b.t, 0); continue; }
      const T = TINT[k], a = Math.min(1, (1 - f) * 8) * (k === TIDE ? 0.5 : Math.min(1, f * 2.5)), e = k === SPARK ? 2.6 * (0.4 + 0.6 * Math.abs(Math.sin(t * 31 + i * 9))) : k === EMBER ? 1.5 : k === LOAM ? 0.7 : 0.7, Z = k === TIDE ? WET : T; M.add(b.x, b.y, b.z, (k === TIDE ? 0.035 : k === SPARK ? 0.010 : 0.013) * b.s, Z[0] * a * e, Z[1] * a * e, Z[2] * a * e, k === TIDE ? 2 : 1);
    }
    if (n[HAZE] > 0.02) { const k = Math.round(5 + 9 * n[HAZE]), a = n[HAZE]; for (let i = 0; i < k; i++) { const p = (t * (0.16 + 0.05 * (i % 3)) + i * 0.377) % 1, u = (i * 0.618 + Math.floor(t * (0.16 + 0.05 * (i % 3)) + i * 0.377) * 0.27) % 1; H.hem((u + 0.13 * i) % 1, v, 0, 0.90); const f = Math.sin(Math.PI * p), s = (0.09 + 0.20 * p) * (0.8 + 0.5 * a); M.add(v[0] + wx * 0.05 * p, v[1] - 0.03 + 0.10 * p, v[2] + wz * 0.05 * p, s, HAZY[0] * f * a * 0.034, HAZY[1] * f * a * 0.034, HAZY[2] * f * a * 0.034, 3); } }
    if (n[SPARK] > 0.02 && this.tools.pack) for (const w of g.wisps) { this.rig.at(v, 0, B.pack, w.at[0], w.at[1], w.at[2]); const T = TINT[SPARK], k = 0.45 + 0.25 * Math.sin(t * 2.3 + w.at[0] * 40); M.add(v[0], v[1], v[2], 0.06, T[0] * k * 0.6, T[1] * k * 0.6, T[2] * k * 0.6); }
    void sw; void smooth; void STILL;
  }
  dispose() { for (const o of [this.body, this.cloth, this.grown, this.arms]) if (o) { casters.delete(o); o.geometry.dispose(); } this.tools.dispose(); }
}
SeekerBody.WATERLINE = WATERLINE;
