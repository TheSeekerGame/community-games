// The hoverbike: out of nowhere when one wants it, and gone again. It goes where one looks, as the feet do, only much faster;
// Space held is faster still, tapped it jumps. Water is a road like any other. Also the sea scooter, which comes by itself
// when one hurries under water. Both are ordered: the mark says how fast they are.
//   ride.on       is one on the bike       toggle()   H: on or off, if this is a place for it       can()   is it?
//   update(dt, I) instead of the feet while it is on: moves game.walker, so everything else goes on as before
//   pose(at, q)   where the rider sits, for the figure
import * as THREE from '../three.js';
import { clamp, damp, smooth } from '../core/math.js';
import { lit, cast, halo } from '../gfx/materials.js';
import { SEAT } from '../craft/big-model.js';

const HOVER = 0.5, TURN = 2.9, up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3(), q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m = new THREE.Matrix4();
export class Ride {
  constructor(game) { this.g = game; this.on = false; this.k = 0; this.v = 0; this.vy = 0; this.bank = 0; this.pitch = 0; this.q = new THREE.Quaternion(); this.at = [0, 0, 0]; this.sat = [0, 0, 0]; this.models = {}; this.air = false; }
  get gear() { const C = this.g.work.C; return C.parcel?.some((x) => x.id === 'bike') && C.level('bike') < 2 ? null : C.gear.bike || null; }      // the first one only when its parcel is down
  can() { const g = this.g, w = g.walker; return !!this.gear && g.mode === 'foot' && !w.inside && !w.sitting && !g.scene && !g.gate.in && !g.acts.fish && !g.work.on && w.mode !== 'swim' && !w.under && w.surface !== 'metal' && !g.place?.parts.caves?.inside; }
  toggle() { if (this.on) return this.stow(); if (!this.can()) { if (this.gear && !(this.g.walker.mode === 'swim' && this.g.work.C.has('scooter'))) this.g.bus.emit('ui-no', {}); else if (this.g.work.C.has('scooter')) this.g.bus.emit('notice', { text: 'Hold Space in water to use the sea scooter' }); return; } const g = this.g, w = g.walker; this.on = true; this.v = Math.min(8, w.speed); this.vy = 0; this.bank = this.pitch = 0; w.mode = 'foot'; this._pose(1); g.face.did('ride'); g.bus.emit('ride', { on: true, pos: w.pos }); g.fxs?.play?.('land', { pos: w.pos, speed: 5 }); }
  stow() { if (!this.on) return; const g = this.g, w = g.walker; this.on = false; w.ground = false; w.air = 0; w.vy = this.air ? this.vy : 0; const s = w.vel.length(); if (s > 7) w.vel.multiplyScalar(7 / s); g.face.did('ride'); g.bus.emit('ride', { on: false, pos: w.pos }); }
  _model(id) {
    const gear = this.g.work.C.gear[id], M = this.models[id]; if (M && M.gear === gear) return M; if (M) { this.g.stage.remove(M.o); cast(M.mesh, false); M.mesh.geometry.dispose(); } if (!gear || !this.g.mods.toolmodel) return null;
    const mesh = cast(new THREE.Mesh(this.g.mods.toolmodel.gearTool(gear).geometry, lit())), o = new THREE.Group(); o.add(mesh); const n = this.models[id] = { gear, mesh, o, at: [0, 0, 0], glow: null }; if (id === 'bike') { n.glow = halo([0.5, 0.85, 1], 0.2, 0.9); n.glow.position.set(0, 0.42, -0.95); o.add(n.glow); } this.g.stage.add(o, n.at); o.visible = false; return n;
  }
  update(dt, I) {
    const g = this.g, w = g.walker, env = g.env, C = g.work.C, P = w.pos; env.up(P, up); q.setFromUnitVectors(w.up, up); w.view.applyQuaternion(q); w.facing.applyQuaternion(q); w.up.copy(up);
    if (I.look[0]) w.view.applyAxisAngle(up, -I.look[0]); w.view.addScaledVector(up, -w.view.dot(up)).normalize(); w.pitch = clamp(w.pitch - I.look[1], -1.2, 1.1);
    // the hands say where to, the nose comes round to it
    const mx = I.move[0], my = I.move[1], go = Math.min(1, Math.hypot(mx, my)), fast = I.held('run'); b.crossVectors(w.view, up); a.copy(w.view).multiplyScalar(my).addScaledVector(b, mx); let off = 0; if (go > 0.05) { a.normalize(); off = Math.atan2(c.crossVectors(w.facing, a).dot(up), clamp(w.facing.dot(a), -1, 1)); }
    const rate = TURN * (1 - 0.35 * smooth(8, 30, this.v)), turn = clamp(off * 5, -rate, rate); w.facing.applyAxisAngle(up, clamp(turn * dt, -Math.abs(off), Math.abs(off))); w.facing.addScaledVector(up, -w.facing.dot(up)).normalize(); w.turn = turn;
    const slow = Math.abs(off) > 1.9 && this.v > 4 ? 0 : 1 - 0.45 * smooth(0.5, 1.6, Math.abs(off)), top = C.stat('bike', 'speed') * (g.climate?.slow ?? 1) * (fast ? 1 : 0.62) * go * slow; this.push = go * (fast ? 1 : 0.55); let v = this.v = damp(this.v, top, top > this.v ? 0.9 : go > 0.05 ? 2.2 : 1.5, dt); if (v < 0.05 && !go) v = this.v = 0;
    // what lies under it and just ahead: it rises before the hill does
    const sea = env.sea, ground = (d) => { const p = this.p || (this.p = [0, 0, 0]); for (let i = 0; i < 3; i++) p[i] = P[i] + w.facing.getComponent(i) * d; const F = env.floor(p); if (F.surface === 'metal') this.ship = true; return Math.max(F.h, sea ?? -1e9) - (env.level(p) - env.level(P)) * 0; };
    this.ship = false; const h1 = ground(0.9 + v * 0.1), h2 = ground(1.6 + v * 0.32), hb = ground(-0.9), h0 = ground(0), wet = sea !== null && env.floor(P).h < sea; if (this.ship) return this.stow(); const lv = env.level(P), rise = (h2 - h0) / (1.6 + v * 0.32); if (rise > 1.1) this.v = v = Math.min(v, Math.max(2.5, v * Math.exp(-dt * 5 * (rise - 1.1))));      // too steep to rush
    const want = Math.max(h0, (h0 + h1) / 2, h1 - 0.35, h0 + (h2 - h0) * 0.35) + HOVER, gap = lv - want; if (I.hit('jump') && gap < 0.8) { this.vy = Math.sqrt(2 * env.g * C.stat('bike', 'leap')); g.bus.emit('jump', {}); }
    if (gap > 1 || this.vy > 3.5) { this.vy -= env.g * dt; this.air = true; } else { if (this.air && this.vy < -4) { g.bus.emit('touch', { speed: -this.vy * 0.5, surface: wet ? 'water' : w.surface }); g.fxs?.play?.('land', { pos: P, speed: 6 }); } this.air = false; this.vy = damp(this.vy, clamp(-gap * 7, -9, 22), 14, dt); }
    this.vy = Math.max(-28, this.vy); w.vel.copy(w.facing).multiplyScalar(v); const was = [P[0], P[1], P[2]]; for (let i = 0; i < 3; i++) P[i] += w.vel.getComponent(i) * dt + up.getComponent(i) * this.vy * dt; if ((this.tick = (this.tick || 0) + 1) % 3 === 0) env.tick = 0; const px = P[0], py = P[1], pz = P[2]; env.push(P, 0.7); const hit = Math.hypot(P[0] - px, P[1] - py, P[2] - pz); if (hit > 0.02) this.v *= Math.exp(-hit * 6);
    { const F = env.floor(P), low = Math.max(F.h, sea ?? -1e9) + 0.12, l = env.level(P); if (l < low) { const k = (low - l); env.up(P, up); for (let i = 0; i < 3; i++) P[i] += up.getComponent(i) * k; this.vy = Math.max(0, this.vy); } w.surface = wet ? 'water' : F.surface; w.floorH = F.h; }
    w.speed = Math.hypot(P[0] - was[0], P[1] - was[1], P[2] - was[2]) / Math.max(dt, 1e-3); w.ground = !this.air; w.vy = this.air ? this.vy : 0; w.mode = 'foot'; w.inside = false; w.under = false; w.still = v < 0.2 ? w.still + dt : 0; w.hush = 0; w.stride = 0; w.stun = 0;
    this.bank = damp(this.bank, clamp(-turn * v * 0.018, -0.6, 0.6), 6, dt); const tilt = Math.atan2(h1 - hb, 1.8 + v * 0.1); this.pitch = damp(this.pitch, this.air ? clamp(this.vy * 0.03, -0.35, 0.35) : clamp(tilt, -0.7, 0.7), 8, dt); this._pose(dt);
  }
  heard() { const h = this._h || (this._h = { speed: 0, push: 0, air: false }); h.speed = this.v; h.push = this.push || 0; h.air = this.air; return h; }      // for the sound
  _pose(dt) {                                                    // the machine: along the nose, up the slope, into the turn
    const w = this.g.walker, t = this.g.t; void dt; f.copy(w.facing); a.crossVectors(w.up, f).normalize(); m.makeBasis(a, w.up, f); this.q.setFromRotationMatrix(m).multiply(q1.setFromAxisAngle(b.set(1, 0, 0), -this.pitch)).multiply(q1.setFromAxisAngle(b.set(0, 0, 1), this.bank)); const lift = -0.1 + Math.sin(t * 2.1) * 0.018; for (let i = 0; i < 3; i++) this.at[i] = w.pos[i] + w.up.getComponent(i) * lift;
    b.set(SEAT[0], SEAT[1] - 0.5, SEAT[2]).applyQuaternion(this.q); for (let i = 0; i < 3; i++) this.sat[i] = this.at[i] + b.getComponent(i);
  }
  draw(dt) {                                                     // every frame, on or off
    const g = this.g, w = g.walker; this.k = damp(this.k, this.on ? 1 : 0, 9, dt); const M = this.on || this.k > 0.02 ? this._model('bike') : this.models.bike; if (M) { M.o.visible = this.k > 0.02; if (this.on) for (let i = 0; i < 3; i++) M.at[i] = this.at[i]; M.o.quaternion.copy(this.q); M.o.scale.setScalar(Math.max(0.02, this.k)); M.glow.material.uniforms.uPower.value = (0.05 + 0.007 * this.v) * this.k; }
    const swim = g.mode === 'foot' && w.mode === 'swim' && g.work.C.has('scooter') && g.input.held('run') && w.speed > 1, S = swim ? this._model('scooter') : this.models.scooter; this.pulled = swim; if (S) { S.o.visible = swim; if (swim) { a.copy(w.vel).normalize(); b.crossVectors(w.up, a).normalize(); c.crossVectors(a, b); m.makeBasis(b, c, a); S.o.quaternion.setFromRotationMatrix(m); for (let i = 0; i < 3; i++) S.at[i] = w.pos[i] + w.up.getComponent(i) * 1.62 + a.getComponent(i) * 0.82; } }
  }
}
