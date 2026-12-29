// There is one on every world. You do not find it by looking for it: a few prints in the grass,
// lit, and over them a little of the light it goes about in. Come there and that light goes on
// ahead, to the next, and waits. So every step leaves a sign that leads on, until there it stands.
// Come gently and it stays. Ring it three times and it settles and gives its note, if you want it.
// Taken: its light goes into you, and out, for good. Left: it blazes up, and later it comes to your door.
//
//   new Singular({ stage, terra, world, spec, bus, taken });  update(dt, t, player, clock)
//     taken, left   what was done here before: true if its note was taken, or left with it
//   state  'away' 'here' 'wary' 'moving' 'rung' 'offer' 'took' 'left'       stage 0..3    offer  true when it waits for an answer
//   hint   { dir: [x,y,z] along the ground toward it, dist, near 0..1 }     pos, dist, spec, creature (null when far)
//   lamp   { pos, color, radius, power } light it sheds; put it among the scene's lamps when near
//   sign   where the next sign is, or it (null before the first update)     need { tone, amount } what it asks of you, in the colour of its trail
//   hushed set it true to keep all of this quiet: no trail, no call
//   short()  a ring that stopped with a gap: it looks, dims, shakes itself; nothing is lost
//   visit(pos) -> true if its note was left with it: it comes out of the dark and stands by there
//   ring(clean) -> stage 1..3, or 0 if it was wrong     take() -> spec     leave()     dispose()
// Says: singular-sign { kind: 'call'|'print'|'moved', dir, dist, spec }, met-singular. Whoever rings, takes or leaves says
// singular-rung, took-note, left-note.
import * as THREE from '../three.js';
import { Rng } from '../core/hash.js';
import { clamp, lerp, norm, TAU } from '../core/math.js';
import { TINT } from '../essence/tones.js';
import { glowMat, LAYER, U as shared } from '../gfx/materials.js';
import { mix } from '../core/color.js';
import { makeCreature } from './fauna.js';
import { Mover, bearing, onGround, flat, far, needOf } from './creature-move.js';

const PRINTS = 8, SIGNS = 26, OWN = 28, AHEAD = 16, V = [0, 0, 0];
export class Singular {
  constructor({ stage, terra, world, spec, bus, taken = false, left = false }) {
    this.stage = stage; this.terra = terra; this.world = world; this.spec = spec; this.bus = bus; this.took = taken === true || taken === 'took'; this.state = 'away'; this.after = this.took ? 'took' : left || taken === 'left' ? 'left' : null; this.stage_ = 0; this.offer = false; this.r = new Rng(world.seed, 'singular');
    this.pos = null; this.dist = 1e9; this.creature = null; this.mover = null; this.hint = { dir: [0, 0, 1], dist: 1e9, near: 0 }; this.call = 14; this.met = false; this.wild = 0; this.until = 0; this.think = 0; this.go = 0; this.dir = [0, 0, 1]; this.goal = null; this.gone = 0; this.glad = 0; this.wide = 2; this.t = 0; this.drain = this.took ? 1 : 0; this.lit = this.took ? .12 : 1; this.step = 0; this.alarm = 0;
    this.need = needOf({ ...spec, singular: true }); this.next = 0; this.wisp = null; this.burst = 0; this.shorted = 0; this.post = null; this.hushed = false; this.color = mix(mix(spec.colors.glow, [1, .93, .82], .3), TINT[this.need.tone], .55); this.lamp = { pos: [0, 0, 0], color: this.color, radius: 15, power: 0 }; this._makeTrail(); this._makeMotes();
  }
  get rung() { return this.stage_; }
  get taken() { return this.took; }
  get left() { return this.after === 'left'; }
  get sign() { return this.took ? null : !this.creature && this.signs[this.next] ? this.signs[this.next].pos : this.pos; }

  // ---- signs. Prints lie along the way it went; light runs through them toward it.
  _makeTrail() {
    const n = SIGNS * PRINTS, g = this.trailGeo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
    const A = (k, s) => { const a = new Float32Array(n * s), q = new THREE.InstancedBufferAttribute(a, s); g.setAttribute(k, q); return a; }; this.tp = A('aPos', 4); this.tx = A('aX', 4); this.tn = A('aN', 4); g.instanceCount = 0; this.count = 0;
    const toes = 3 + (this.world.factors?.find((f) => f[0] > 2)?.[0] ?? 3) % 4;                  // a ring of light, broken in as many places as it has a number for
    this.trailMat = glowMat({ color: this.color, power: this.took ? .12 : 1.1, kind: 'flat', fogged: .7, uniforms: { uNext: { value: 0 } }, pars: 'attribute vec4 aPos, aX, aN; uniform float uNext; varying vec4 vS;', vert: 'vec3 X = aX.xyz, N = aN.xyz, Z = cross(X, N); vec4 q = modelMatrix * vec4(aPos.xyz + (X * position.x + Z * position.z) * aPos.w + N * 0.28, 1.0); vP = q.xyz; vN = N; float n0 = floor(aX.w / 9.0 + 0.01) - uNext; vS = vec4(aX.w, aN.w, n0 < -0.5 ? 0.34 : n0 < 0.5 ? 2.1 : 0.42, 0.0); gl_Position = projectionMatrix * viewMatrix * q; if (true) return;',
      frag: `float an = atan(q.x, q.y), rr = sqrt(r2), arcs = smoothstep(0.10, 0.45, abs(sin(an * ${(toes / 2).toFixed(1)}))), rim = exp(-pow((rr - 0.62) * 9.0, 2.0)) * arcs, heart = exp(-r2 * 26.0) * 0.8;
        float wave = pow(0.5 + 0.5 * sin(uTime * 1.15 - vS.x * 0.55), 5.0); a = (rim + heart + 0.16 * exp(-r2 * 4.0) * max(0.0, 1.0 - r2)) * (0.16 + 0.95 * wave) * vS.y * vS.z * smoothstep(110.0, 55.0, length(vP));` });
    this.trail = new THREE.Mesh(g, this.trailMat); this.trail.frustumCulled = false; this.trail.layers.set(LAYER.FX); this.trail.renderOrder = 4; this.trail.raycast = () => {}; this.anchor = [0, 0, 0]; this.signs = [];
  }
  // lay signs from a to b, with a wander in it
  _lay(a, b) {
    const T = this.terra, r = this.r, d = far(a, b), n = Math.min(SIGNS, Math.max(3, Math.round(d / 38))); if (!this.laid) { this.laid = true; this.stage.add(this.trail, this.anchor, true); } for (let i = 0; i < 3; i++) this.anchor[i] = b[i]; this.signs = []; let c = 0; const f = flat([b[0] - a[0], b[1] - a[1], b[2] - a[2]], norm(a)), sd = [0, 0, 0], u = norm(a); sd[0] = u[1] * f[2] - u[2] * f[1]; sd[1] = u[2] * f[0] - u[0] * f[2]; sd[2] = u[0] * f[1] - u[1] * f[0]; const wob = r.range(0, TAU), wide = Math.min(46, d * .13), step = clamp(this.spec.size * .32, .55, 1.7);
    const place = (t, off, out) => { const w = Math.sin(t * 7 + wob) * wide * Math.sin(Math.PI * clamp(t, 0, 1)) + off; for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * t + sd[i] * w; const l = Math.hypot(...out); for (let i = 0; i < 3; i++) out[i] /= l; const h = T.alt(out); for (let i = 0; i < 3; i++) out[i] *= T.R + h; return out; };
    for (let s = 0; s < n; s++) {
      const t0 = (s + r.range(.1, .5)) / n; let first = null; const p = [0, 0, 0], q = [0, 0, 0]; for (let k = 0; k < PRINTS; k++) { const t = t0 + k * step / d, side = (k % 2 ? 1 : -1) * step * .3; place(t, side, p); if (T.sea !== null && T.depth(p) > .05) continue; place(t + .5 / d, side, q); const z = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), N = T.ground(p).normal, x = [N[1] * z[2] - N[2] * z[1], N[2] * z[0] - N[0] * z[2], N[0] * z[1] - N[1] * z[0]], lx = Math.hypot(...x) || 1, o = c * 4;
        for (let i = 0; i < 3; i++) { this.tp[o + i] = p[i] - b[i]; this.tx[o + i] = -x[i] / lx; this.tn[o + i] = N[i]; } this.tp[o + 3] = clamp(this.spec.size * .16, .34, .7); this.tx[o + 3] = (s * 9 + k); this.tn[o + 3] = Math.sin(Math.PI * (k + .7) / (PRINTS + .4)); c++; first = first || p.slice(); }
      if (first) this.signs.push({ pos: first, seen: false, along: s / n, s });
    }
    this.trailGeo.instanceCount = c; for (const k of ['aPos', 'aX', 'aN']) this.trailGeo.attributes[k].needsUpdate = true; this.next = 0; if (this.signs.length) { this.wisp = this.wisp || this.signs[0].pos.slice(); for (let i = 0; i < 3; i++) this.wisp[i] = this.signs[0].pos[i]; } this._touch();
  }
  // what drifts about it, and hangs a while over the places it touched
  _makeMotes() {
    const n = 96, g = this.moteGeo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); this.mp = new Float32Array(n * 4); this.ms = new Float32Array(n * 4); g.setAttribute('aPos', new THREE.InstancedBufferAttribute(this.mp, 4)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(this.ms, 4)); g.instanceCount = n; for (let i = 0; i < n * 4; i++) this.ms[i] = this.r.next();
    this.moteMat = glowMat({ color: this.color, power: 1.6, fogged: .8, uniforms: { uHere: { value: new THREE.Vector4(0, 0, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uWide: { value: 2 }, uWisp: { value: new THREE.Vector4(0, 0, 0, 0) }, uBurst: { value: 0 }, uClock: shared.uTime }, pars: 'attribute vec4 aPos, aSeed; uniform float uClock; uniform vec4 uHere; uniform vec3 uUp; uniform float uWide, uBurst; uniform vec4 uWisp; varying float vK;',
      vert: `float s = aSeed.x * 6.283, k = uClock * (0.12 + 0.16 * aSeed.y); vec3 E = normalize(cross(uUp, vec3(0.31, 0.2, 0.93))), F2 = cross(uUp, E), c; float life = fract(k * 0.35 + aSeed.z);
        float big = 1.0; if (aPos.w > 1.5) { float a = s + k * 5.0, r = 0.18 + 0.6 * aSeed.w * aSeed.w; c = uWisp.xyz + (E * cos(a) + F2 * sin(a)) * r + uUp * (0.55 + 1.1 * aSeed.z + 0.22 * sin(k * 7.0 + s)); big = 3.4; vK = uWisp.w * (0.7 + 0.45 * sin(k * 9.0 + s)); }
        else if (aPos.w > 0.5) { big = 1.7 + uBurst; float a = s + k * 2.0, r = uWide * (0.55 + 0.75 * aSeed.w) * (1.0 + uBurst * 1.6); c = uHere.xyz + (E * cos(a) + F2 * sin(a)) * r + uUp * (uWide * (0.15 + 1.5 * aSeed.z) + sin(k * 3.0 + s) * 0.35 * uWide * 0.4); vK = uHere.w * (0.35 + 0.65 * sin(k * 5.0 + s) * sin(k * 5.0 + s)); }
        else { c = aPos.xyz + (E * cos(s + k) + F2 * sin(s + k)) * (0.2 + aSeed.w * 1.1) + uUp * (life * 2.4); vK = 0.75 * sin(3.1416 * life) * step(0.01, dot(aPos.xyz, aPos.xyz) + aPos.w); }
        vec4 c0 = modelMatrix * vec4(c, 1.0); vec3 F = normalize(c0.xyz), R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), U2 = cross(F, R); float sz = (0.03 + 0.035 * aSeed.y + length(c0.xyz) * 0.0018) * big; vK *= smoothstep(150.0, 60.0, length(c0.xyz)); vP = c0.xyz + (R * position.x + U2 * position.y) * sz; vN = F; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (true) return;`, frag: 'a *= vK;' });
    this.motes = new THREE.Mesh(g, this.moteMat); this.motes.frustumCulled = false; this.motes.layers.set(LAYER.FX); this.motes.renderOrder = 5; this.motes.raycast = () => {};
  }
  _touch() { const n = 96, own = OWN + AHEAD; for (let i = 0; i < n; i++) { const o = i * 4; if (i < own) { this.mp[o] = this.mp[o + 1] = this.mp[o + 2] = 0; this.mp[o + 3] = i < OWN ? 1 : 2; continue; } const s = this.signs[(i - own) % Math.max(1, this.signs.length)]; this.mp[o + 3] = 0; for (let k = 0; k < 3; k++) this.mp[o + k] = s ? s.pos[k] - this.anchor[k] : 0; } this.moteGeo.attributes.aPos.needsUpdate = true; if (!this.moted) { this.moted = true; this.stage.add(this.motes, this.anchor, true); } this.motes.visible = !this.took; }

  // ---- where it is
  _seat(from, dist0, dist1, turn = null) {
    const T = this.terra, r = this.r, up = norm(from), a0 = turn ?? r.range(0, TAU); for (let k = 0; k < 14; k++) { const p = onGround(T, from, bearing(up, a0 + (k % 2 ? 1 : -1) * k * .37), r.range(dist0, dist1), 0), n = T.ground(p).normal, u = norm(p), flat_ = n[0] * u[0] + n[1] * u[1] + n[2] * u[2]; if ((this.spec.medium === 'air' || T.sea === null || T.depth(p) < .05) && flat_ > .84 - k * .02) return p; } return onGround(T, from, bearing(up, a0), dist0, 0);
  }
  // the light that goes ahead: over the next print until you are there, then on to the one after, and last to where it stands
  _ahead(dt, P) {
    const S = this.signs, w = this.wisp, U = this.moteMat.uniforms.uWisp.value; for (let i = S.length - 1; i >= this.next; i--) if (far(S[i].pos, P) < 10) { this.next = i + 1; break; }
    const s = S[this.next], to = s ? s.pos : this.pos; this.trailMat.uniforms.uNext.value = s ? s.s : 99; if (!w || !to) { U.w = 0; return; }
    const d = far(w, to); if (d > .2) { const k = Math.min(1, dt * clamp(d * 1.2, 2.5, 8.5) / d); for (let i = 0; i < 3; i++) V[i] = w[i] + (to[i] - w[i]) * k; const l = Math.hypot(V[0], V[1], V[2]); for (let i = 0; i < 3; i++) V[i] /= l; const h = Math.max(this.terra.alt(V), this.terra.sea ?? -1e9); for (let i = 0; i < 3; i++) w[i] = V[i] * (this.terra.R + h); }
    const on = this.took || (!s && d < 5) || this.after ? 0 : 2.4; U.set(w[0] - this.anchor[0], w[1] - this.anchor[1], w[2] - this.anchor[2], U.w + (on - U.w) * Math.min(1, dt * 1.5));
  }
  _appear() { const c = this.creature = makeCreature(this.spec, this.world, { phase: 1 }); c.fade = 0; c.drain = this.drain; this.mover = new Mover(this.stage, this.terra, c, this.pos, bearing(norm(this.pos), this.r.range(0, TAU)), { hover: this.spec.medium === 'air' ? this.spec.size * .8 + 1 : null, quick: .8 }); this.pos = this.mover.pos; this.state = this.after || 'here'; this.wide = this.moteMat.uniforms.uWide.value = c.radius * .8 + c.height * .3; }
  _vanish() { this.pos = this.mover.pos.slice(); this.mover.dispose(); this.mover = null; this.creature = null; if (!this.offer) this.state = 'away'; }

  update(dt, t, player, clock) {
    if (!this.spec) return; if (this.hushed !== this._hid) { this._hid = this.hushed; this.trail.visible = !this.hushed; this.motes.visible = !this.hushed && !this.took; } this.t = t; this.P = player.pos; if (this.hushed) { this.lamp.power = 0; return; } const P = player.pos, T = this.terra;
    if (!this.pos) { this.pos = this._seat(P, 420, 780); const up = norm(P), d = flat([this.pos[0] - P[0], this.pos[1] - P[1], this.pos[2] - P[2]], up); this._lay(onGround(T, P, d, 62), this.pos); }
    this.dist = far(P, this.pos); if (this.dist > 2600 && this.state === 'away' && !this.post) { this.pos = null; return; }                       // it does not wait forever where you were not
    const H = this.hint, up = this._up || (this._up = [0, 1, 0]); { const l = Math.hypot(...P); for (let i = 0; i < 3; i++) { up[i] = P[i] / l; H.dir[i] = this.pos[i] - P[i]; } flat(H.dir, up); H.dist = this.dist; H.near = clamp(1 - this.dist / 700, 0, 1); }
    // its call, and the prints you come upon
    if (!this.took) { this.call -= dt; if (this.call <= 0) { this.call = this.r.range(38, 80); if (this.dist < 1500 && this.dist > 30) this.bus?.emit('singular-sign', { kind: 'call', dir: H.dir.slice(), dist: this.dist, spec: this.spec, stage: this.stage_ }); } for (const s of this.signs) if (!s.seen && far(s.pos, P) < 9) { s.seen = true; this.bus?.emit('singular-sign', { kind: 'print', dir: H.dir.slice(), dist: this.dist, spec: this.spec, stage: this.stage_ }); } }
    this._ahead(dt, P); this.burst = Math.max(0, this.burst - dt * .7); this.moteMat.uniforms.uBurst.value = this.burst; { const w = this.trailMat.uniforms.uPower, to = this.took ? .05 : this.after === 'left' ? 1.6 : 1.1; w.value += (to - w.value) * Math.min(1, dt * .6); }
    if (!this.creature && this.dist < 300) this._appear(); else if (this.creature && this.dist > 380) this._vanish();
    const U = this.moteMat.uniforms; { const l = Math.hypot(...this.anchor) || 1; U.uUp.value.set(this.anchor[0] / l, this.anchor[1] / l, this.anchor[2] / l); } if (this.creature) this._live(dt, t, player, clock); else U.uHere.value.w = 0; this.lamp.power = this.creature ? this.lit * .9 * this.creature.fade * (1 - this.drain) : 0;
  }
  _startle(P) {
    const u = norm(this.pos), away = flat([this.pos[0] - P[0], this.pos[1] - P[1], this.pos[2] - P[2]], u), old = this.pos.slice(); let goal = null; for (let k = 0; k < 9 && !goal; k++) { const a = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .4, s = Math.sin(a), c = Math.cos(a), d = [0, 1, 2].map((i) => away[i] * c + (u[(i + 1) % 3] * away[(i + 2) % 3] - u[(i + 2) % 3] * away[(i + 1) % 3]) * s), p = onGround(this.terra, this.pos, d, this.r.range(180, 330), 0); if (this.spec.medium === 'air' || this.terra.sea === null || this.terra.depth(p) < .1) goal = p; }
    this.goal = goal || this._seat(this.pos, 160, 260); this.state = 'moving'; this.alarm = 0; this.until = this.t + 70; this._lay(old, this.goal); this.bus?.emit('singular-sign', { kind: 'moved', dir: away, dist: this.dist, spec: this.spec, stage: this.stage_ }); this.bus?.emit('startle', { spec: this.spec, pos: old, dist: this.dist, singular: true });
  }
  _live(dt, t, player, clock) {
    const c = this.creature, m = this.mover, P = player.pos, d = this.dist, hush = clamp(player.hush || 0, 0, 1), sp = player.speed || 0, reach = c.radius; c.fade = Math.min(1, c.fade + dt * .4); c.near(d < 130); c.shadow(d < 70); this.lit += ((this.took ? .1 : t < this.shorted ? .35 : .95 + .22 * this.stage_ + .2 * (clock?.night ?? 0)) - this.lit) * Math.min(1, dt * .5); c.light = this.lit; this.drain += ((this.took ? 1 : 0) - this.drain) * Math.min(1, dt * .45); c.drain = this.drain;
    if (!this.met && d < 42 && c.fade > .9) { this.met = true; this.bus?.emit('met-singular', { spec: this.spec, stage: this.stage_ }); }
    if (this.state === 'here' || this.state === 'wary' || this.state === 'rung') { const k = (sp > 4.2 ? (sp - 3.4) * 1.2 : 0) * (1 - hush) * (d < 46 ? 1 : 0) + (d < reach + 1.2 && sp > 1.5 ? 1.2 : 0); this.alarm = Math.max(0, this.alarm + dt * (k - .35)); if (this.alarm > 1.5 && this.stage_ < 3) this._startle(P); }
    this.think -= dt; if (this.think <= 0) { this.think = .25; let pose = 'stand', gaze = null, alert = 0; this.go = 0; this.face = false; const to = (p, s = 1) => { for (let i = 0; i < 3; i++) this.dir[i] = (p[i] - this.pos[i]) * s; flat(this.dir, m.up); }, w = c.walkSpeed * .85;
      if (t < this.shorted) { to(P); if (this.shorted - t > .9) { gaze = P; this.face = this.shorted - t > 3; } else pose = 'shake'; }
      else if (this.state === 'visit') { const g = far(this.post, this.pos); if (g > 1.4 + reach * .4) { to(this.post); this.go = clamp(w * 1.5, 1.3, 2.6); if (d < 26) gaze = P; } else { gaze = d < 60 ? P : null; if (d < 60) { to(P); this.face = d > 2; } pose = d < 7 + reach ? 'kneel' : 'stand'; } if (d > 320) { this.post = null; this.state = 'left'; } }
      else if (this.state === 'moving') { const g = far(this.goal, this.pos); if (g < 6 || t > this.until) { this.state = 'here'; this.until = t + 8; } else { to(this.goal); this.go = g > 120 ? c.runSpeed * .7 : w * 1.4; } }
      else if (this.state === 'offer') { gaze = P; pose = 'kneel'; to(P); this.face = d > 3; }
      else if (this.state === 'rung') { gaze = P; to(P); const close = reach + 3.4; if (d > (this.stage_ > 1 ? close + 1 : close + 5)) this.go = w * (this.stage_ > 1 ? .9 : .6); else if (this.stage_ > 1 && (t % 9) < 3) pose = 'display'; else this.face = true; if (d > 60) this.state = 'here'; }
      else if (this.state === 'took') { if (t > this.until) { this.until = t + this.r.range(20, 50); this.goal = this._seat(this.pos, 20, 60); } if (t < this.gone) pose = 'sleep'; else if (this.goal && far(this.goal, this.pos) > 4 && (t % 37) > 8) { to(this.goal); this.go = w * .38; } else pose = 'graze'; }
      else if (this.state === 'left' && t < this.glad) { gaze = P; to(P); this.face = true; pose = 'display'; }
      else if (this.state === 'left' && t < this.until) { gaze = P; to(P); if (d > reach + 6) this.go = w * (d > 20 ? 1.5 : .8); else pose = 'stand'; }                                  // it walks with you a little
      else { if (d < 48 && this.state !== 'left') { this.state = 'wary'; gaze = P; pose = d < 24 ? 'stand' : 'listen'; alert = this.alarm * .5; to(P); this.face = d < 30; } else { if (this.state === 'wary') this.state = 'here'; if (t > (this.roam || 0)) { this.roam = t + this.r.range(16, 40); this.goal = this._seat(this.pos, 8, 30); } if (this.goal && far(this.goal, this.pos) > 3 + reach && (t % 29) > 12) { to(this.goal); this.go = w * .7; } else pose = 'graze'; } }
      if (this.go && this.spec.medium !== 'air' && this.terra.sea !== null) { for (let i = 0; i < 3; i++) V[i] = this.pos[i] + this.dir[i] * (4 + this.go); if (this.terra.depth(V) > c.height * .2) { this.go = 0; if (this.state === 'moving') this.state = 'here'; this.goal = null; } }
      m.gaze(gaze); c.setPose({ state: pose, alert }); }
    m.drive(dt, this.go, this.go || this.face ? this.dir : null, .9); m.move(dt, t); const H = this.moteMat.uniforms.uHere.value; H.set(this.pos[0] - this.anchor[0], this.pos[1] - this.anchor[1], this.pos[2] - this.anchor[2], c.fade * (this.took ? clamp((this.gone - 5 - t) / 2, 0, 1) * 2 : .5 + .3 * this.stage_)); if (this.took && t < this.gone) { const k = clamp(1 - (this.gone - 5 - t) / 3.4, 0, 1), q = k * k; H.x = lerp(H.x, P[0] + m.up[0] * .8 - this.anchor[0], q); H.y = lerp(H.y, P[1] + m.up[1] * .8 - this.anchor[1], q); H.z = lerp(H.z, P[2] + m.up[2] * .8 - this.anchor[2], q); this.moteMat.uniforms.uWide.value = lerp(this.wide, .3, q); } else if (this.took) this.motes.visible = false; const L = this.lamp.pos; for (let i = 0; i < 3; i++) L[i] = this.pos[i] + m.up[i] * c.height * .55;
  }

  // ---- the fork
  ring(clean = 1) {
    if (!this.creature || this.took || this.state === 'moving' || this.state === 'left' || this.offer) return 0; if (clean < .3) { this.alarm += .9; return 0; }
    this.stage_++; this.alarm = 0; this.shorted = 0; this.burst = .5 + .25 * this.stage_; this.lit = 1.3 + .3 * this.stage_; this.state = this.stage_ >= 3 ? 'offer' : 'rung'; this.offer = this.stage_ >= 3; this.think = 0; return this.stage_;
  }
  short() { if (!this.creature || this.took) return; this.shorted = this.t + 4.6; this.alarm = 0; this.think = 0; }
  // later, when a door stands open: it comes out of the dark and waits beside it
  visit(pos) {
    if (!this.spec || this.took || this.after !== 'left') return false; const T = this.terra, up = norm(pos), a = this.r.range(0, TAU), at = (d0) => { for (let k = 0; k < 12; k++) { const p = onGround(T, pos, bearing(up, a + (k % 2 ? 1 : -1) * k * .3), d0, 0); if (this.spec.medium === 'air' || T.sea === null || T.depth(p) < .05) return p; } return null; };
    const post = at(5.5 + this.spec.size * .5), from = at(38); if (!post || !from) return false; this.post = post; this.hushed = false;
    if (!this.creature || far(this.pos, pos) > 80) { if (this.mover) { this.mover.dispose(); this.mover = null; this.creature = null; } this.pos = from; for (let i = 0; i < 3; i++) this.anchor[i] = from[i]; this.signs = []; this.trailGeo.instanceCount = 0; this._touch(); this._appear(); this.mover.put(from, flat([pos[0] - from[0], pos[1] - from[1], pos[2] - from[2]], norm(from))); } this.state = 'visit'; this.burst = 1; this.think = 0; return true;
  }
  take() { if (!this.offer) return null; this.offer = false; this.took = true; this.state = this.after = 'took'; this.until = this.t + 12; this.gone = this.t + 9; this.burst = 1.4; this.goal = null; return this.spec; }
  leave() { if (!this.offer) return; this.offer = false; this.state = this.after = 'left'; this.glad = this.t + 4; this.until = this.t + 75; this.burst = 1.8; this.lit = 2.4; }
  dispose() { if (this.mover) { this.mover.dispose(); this.mover = null; this.creature = null; } if (this.laid) this.stage.remove(this.trail); if (this.moted) this.stage.remove(this.motes); this.trailGeo?.dispose(); this.trailMat?.dispose(); this.moteGeo?.dispose(); this.moteMat?.dispose(); }
}

