// Walking about. Works in two places through a small environment object, so the same feet
// climb a hill, a ramp and the ship's floor while it crosses space:
//   env: { up(pos, out), level(pos): height of pos, floor(pos): { h, normal, surface, inside } , sea: level or null, g, push(pos, r) }
// WorldEnv: positions from the world's centre. ShipEnv: positions in the ship's own frame.
import * as THREE from '../three.js';
import { clamp, damp, lerp, smooth, len } from '../core/math.js';
import { TIDE, STILL, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';
import { modsOf } from '../essence/pairs.js';

export class WorldEnv {
  constructor(terra, ship, planet) { this.terra = terra; this.ship = ship; this.planet = planet; this.g = terra.world.gravity; this.sea = terra.sea === null ? null : terra.R + terra.sea; this.f = { h: 0, normal: [0, 1, 0], surface: 'soil', inside: false }; this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.trunks = []; this.tick = 0; this.foot = [0, 0, 0]; }
  things() { const T = this._th || (this._th = [null, null, null]), P = this.place?.parts; T[0] = P?.marks || null; T[1] = P?.ruins || null; T[2] = this.place?.game?.gate || null; T[3] = P?.holds || null; T[4] = P?.build || null; T[5] = P?.works || null; T[6] = P?.moments || null; return T; }      // the door only pushes
  up(p, o) { const l = len(p) || 1; o.set(p[0] / l, p[1] / l, p[2] / l); return o; }
  level(p) { return len(p); }
  local(p) { const s = this.ship; return this.v.set(p[0] - s.pos[0], p[1] - s.pos[1], p[2] - s.pos[2]).applyQuaternion(this.q.copy(s.q).invert()); }
  floor(p, eye = false) {      // eye: the ramp counts, the cabin's floor over its head does not
    const T = this.terra, g = T.ground(p), f = this.f, l = len(p); f.h = T.R + g.alt; f.normal[0] = g.normal[0]; f.normal[1] = g.normal[1]; f.normal[2] = g.normal[2]; f.inside = false; const o = T.o, up = (g.normal[0] * p[0] + g.normal[1] * p[1] + g.normal[2] * p[2]) / l;
    f.surface = g.cave ? 'rock' : T.sea !== null && g.alt < T.sea + 0.6 ? 'sand' : up < 0.86 ? 'rock' : T.kind === 'silent' ? 'glass' : T.kind === 'moon' ? 'sand' : g.alt - (T.sea ?? 0) > T.land.snow + 40 ? 'snow' : o.veg > 0.45 ? 'grass' : 'soil';
    for (const x of this.things()) { const h = x?.floor?.(p, 0.7); if (h !== null && h !== undefined && h > f.h - 0.02 && h < l + 0.75) { f.h = h; for (let i = 0; i < 3; i++) f.normal[i] = p[i] / l; f.surface = 'rock'; } }
    const s = this.ship; if (s && s.landed && s.model) { const q = this.local(p); if (Math.abs(q.x) < 14 && Math.abs(q.z) < 16) { let h = s.model.floorAt(q.x, q.z); const K = this.foot; if (eye) { if (h > 1.5) h = null; } else if ((h === null || h === undefined) && K[2] && q.y > 0.55 && Math.hypot(q.x - K[0], q.z - K[1]) < 0.12) h = s.model.floorAt(K[0], K[1]);      /* on the very edge: still standing */ if (h !== null && h !== undefined && q.y > h - (s.spot?.water && h < 0.6 && this.aboard ? 1.5 : 0.75)) {      /* swimming at her, one climbs the ramp */ const w = l + (h - q.y); if (w > f.h - 0.05) { f.h = w; f.normal[0] = p[0] / l; f.normal[1] = p[1] / l; f.normal[2] = p[2] / l; f.surface = 'metal'; f.inside = q.y > 0.9 || h > 0.9; } } } }
    return f;
  }
  // does somebody here, moving along d, swim at the ship?
  homing(p, d) { const s = this.ship; if (!s?.landed || !s.spot?.water) return false; const x = s.pos[0] - p[0], y = s.pos[1] - p[1], z = s.pos[2] - p[2], l = Math.hypot(x, y, z) || 1, m = d.length(); return m > 0.3 && l < 16 && (x * d.x + y * d.y + z * d.z) / l / m > 0.35; }
  // is this point inside the hull? (for the eye)
  sight(a, b) { return Math.min(this.place?.game?.gate?.sight?.(a, b) ?? 1, this.place?.parts?.build?.sight(a, b) ?? 1); }      // how much of the way from a to b is free, 0..1
  hull(p, more = 0) { const s = this.ship; if (!s?.landed) return false; const q = this.local(p); return (q.x / (4.1 + more)) ** 2 + ((q.y - 4) / (3.1 + more)) ** 2 + (q.z / (10.4 + more)) ** 2 < 1; }
  // about how far from the hull, never more than it is; below 0 inside
  gap(p) { const c = this.caves?.room(p) ?? 1e9; return c < 1e8 ? Math.min(c, this._gap(p)) : this._gap(p); }      // or from the rock of a cave
  get caves() { return this.place?.parts?.caves || null; }
  _gap(p) { const s = this.ship; if (!s?.landed) return 1e9; const q = this.local(p); return (Math.hypot(q.x / 4.1, (q.y - 4) / 3.1, q.z / 10.4) - 1) * 3.1; }
  // where the way from a to b meets the hull (`more` meters thicker), 0..1: going in (1: never), or with `out`, a being inside, coming out
  meet(a, b, more, out = false) { const c = out ? 1 : Math.min(this.caves?.free(a, b, more) ?? 1, this.place?.parts?.works?.free(a, b) ?? 1); return c < 1 ? Math.min(c, this._meet(a, b, more, out)) : this._meet(a, b, more, out); }
  _meet(a, b, more, out) { const s = this.ship; if (!s?.landed) return out ? 0 : 1; const q = this.local(a), x = q.x / (4.1 + more), y = (q.y - 4) / (3.1 + more), z = q.z / (10.4 + more); this.local(b); return through(x, y, z, q.x / (4.1 + more) - x, (q.y - 4) / (3.1 + more) - y, q.z / (10.4 + more) - z, out); }
  push(p, r, eye = false) {      // eye: under the ship what stands in the cabin is not in its way, and it has no footing of its own to lose
    const s = this.ship; if (s && s.landed && s.model && !eye) { const q = this.local(p); if (Math.abs(q.x) < 14 && Math.abs(q.z) < 16 && q.y > -1 && q.y < 6) { const x = q.x, z = q.z; if (q.y > 0.8) pushSolids(s.model.solids, q, r, q.y); else duck(s.model, q);
      // no floor there: the hull's side, or off the high part of the ramp. Keep to the last good footing, sliding along it
      const F = s.model, K = this.foot; if (q.y > 0.55 && q.y < 5.5) { const h = F.floorAt(q.x, q.z); if (h !== null && h !== undefined) { if (Math.abs(q.y - h) < 0.9) { K[0] = q.x; K[1] = q.z; K[2] = 1; } } else if (K[2] && Math.hypot(q.x - K[0], q.z - K[1]) < 0.8) { if (F.floorAt(K[0], K[1]) > 1.2) slide(F, K, q); else K[2] = 0; } } else K[2] = 0;
      if (q.x !== x || q.z !== z) { q.applyQuaternion(s.q); p[0] = s.pos[0] + q.x; p[1] = s.pos[1] + q.y; p[2] = s.pos[2] + q.z; } } }
    if (this.planet && (this.tick++ & 7) === 0) this.planet.near(p, 6, this.trunks, true);
    for (const t of this.trunks) { const R = Math.min(t.spec.great ? 40 : 5, (t.sp.radius || 0.2) * t.scale) + r * 0.7; const dx = p[0] - t.pos[0], dy = p[1] - t.pos[1], dz = p[2] - t.pos[2], l = len(p), u = (dx * p[0] + dy * p[1] + dz * p[2]) / l; if (u > t.spec.size * t.scale || u < -2) continue; const ax = dx - p[0] / l * u, ay = dy - p[1] / l * u, az = dz - p[2] / l * u, d = Math.hypot(ax, ay, az); if (d < R && d > 1e-4) { const k = (R - d) / d; p[0] += ax * k; p[1] += ay * k; p[2] += az * k; } }
    for (const x of this.things()) x?.push?.(p, r); this.caves?.push(p, r, eye);
  }
}
// a way from p along d, and the unit ball: how far along it goes in (0 from inside, 1 if never), or comes out (0 from outside)
export function through(px, py, pz, dx, dy, dz, out) {
  const a = dx * dx + dy * dy + dz * dz, b = px * dx + py * dy + pz * dz, c = px * px + py * py + pz * pz - 1, D = b * b - a * c; if (out ? c >= 0 : c < 0) return 0; if (a < 1e-12 || D <= 0) return 1;
  const t = (-b + (out ? 1 : -1) * Math.sqrt(D)) / a; return t >= 0 && t < 1 ? t : 1;
}
// turn a step that has no floor along whatever is in its way, by the least that works
const TURN = [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.35, -1.35];
// on the ground beside the ship: out from where the belly is lower than a head, the way it rises
function duck(F, q) {
  if (!F.belly || Math.abs(q.z) > 9 || Math.abs(q.x) > 4 || (F.floorAt(q.x, q.z) ?? 9) - q.y < 0.75) return; const s = q.x < 0 ? -1 : 1, e = 0.05;
  for (let i = 0; i < 8; i++) { const h = F.belly(q.x, q.z); if (h - q.y > HEAD) return; const gx = Math.max(0, F.belly(Math.abs(q.x) + e, q.z) - h) + 1e-4, gz = F.belly(q.x, q.z + e) - h, l = Math.hypot(gx, gz); q.x += s * gx / l * 0.06; q.z += gz / l * 0.06; }
}
const HEAD = 1.6;
function slide(F, K, q) {
  const dx = q.x - K[0], dz = q.z - K[1], D = F.door; if (D && dx < 0 && K[0] < -1.7 && Math.abs(dz) < -dx * 1.2 && (K[1] < D[0] ? K[1] > D[0] - 0.5 : K[1] > D[1] && K[1] < D[1] + 0.5)) { const z = K[1] < D[0] ? Math.min(D[0], K[1] - dx) : Math.max(D[1], K[1] + dx); for (const x of [K[0], K[0] + 0.03]) if (F.floorAt(x, z) != null) { K[0] = q.x = x; K[1] = q.z = z; return; } }      // against a doorpost: round it
  for (const a of TURN) { const c = Math.cos(a), s = Math.sin(a), x = K[0] + (dx * c - dz * s) * c, z = K[1] + (dx * s + dz * c) * c; if (F.floorAt(x, z) != null) { K[0] = q.x = x; K[1] = q.z = z; return; } } q.x = K[0]; q.z = K[1];
}
function pushSolids(solids, q, r, y) {
  if (!solids) return; for (const s of solids) { if (s.y0 !== undefined && (y > s.y1 || y + 1.6 < s.y0)) continue; if (s.r !== undefined) { const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz), R = s.r + r; if (d < R && d > 1e-4) { q.x += dx / d * (R - d); q.z += dz / d * (R - d); } } else { const [x0, x1, z0, z1] = s.box || s, a = q.x - (x0 - r), b = (x1 + r) - q.x, c = q.z - (z0 - r), d = (z1 + r) - q.z; if (a > 0 && b > 0 && c > 0 && d > 0) { const m = Math.min(a, b, c, d); if (m === a) q.x = x0 - r; else if (m === b) q.x = x1 + r; else if (m === c) q.z = z0 - r; else q.z = z1 + r; } } }
}
export class ShipEnv {
  constructor(model) { this.model = model; this.g = 9; this.sea = null; this.f = { h: 0, normal: [0, 1, 0], surface: 'metal', inside: true }; this.v = new THREE.Vector3(); this.last = [0, 0, 0]; }
  up(p, o) { return o.set(0, 1, 0); }
  level(p) { return p[1]; }
  floor(p) { let h = this.model.floorAt(p[0], p[2]); if (h === null || h === undefined || h < 0.9) { const K = this.K || (this.K = [0, 0]), q = this.v; K[0] = this.last[0]; K[1] = this.last[2]; q.set(p[0], p[1], p[2]); slide(this.model, K, q); p[0] = q.x; p[2] = q.z; h = this.model.floorAt(p[0], p[2]) ?? this.last[1]; if (h > 0.9) { this.last[0] = p[0]; this.last[1] = h; this.last[2] = p[2]; } } else { this.last[0] = p[0]; this.last[1] = h; this.last[2] = p[2]; } this.f.h = h; return this.f; }
  push(p, r) { const q = this.v.set(p[0], p[1], p[2]); pushSolids(this.model.solids, q, r, q.y); p[0] = q.x; p[2] = q.z; }
}

const up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), want = new THREE.Vector3(), n = new THREE.Vector3(), nu = new THREE.Vector3(), q = new THREE.Quaternion();
export class Walker {
  constructor(bus) {
    this.bus = bus; this.pos = [0, 0, 0]; this.vel = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0); this.facing = new THREE.Vector3(0, 0, 1); this.view = new THREE.Vector3(0, 0, 1); this.pitch = -0.08; this.mode = 'foot'; this.speed = 0; this.vy = 0; this.ground = true; this.air = 0; this.turn = 0; this.hush = 0; this.stride = 0; this.left = false; this.surface = 'soil'; this.inside = false; this.breath = 1; this.lift = 1; this.cool = 0; this.mist = 0; this.slope = [0, 0]; this.sitting = false; this.stun = 0; this.floorH = 0; this.depth = 0; this.wantRun = false; this.still = 0; this.soft = false; this.skimT = 0; this.coiled = false; this.sprung = false; this.spent = false; this.leap = 0; this.wing = 0; this.sail = 0; this.eyes = this.face = null; this.fights = false; this.rise = 0; this.high = null;      // eyes: in a fight one looks at whom one fights, wherever one runs (game/fight.js). face: turned exactly so; rise: held so far off the ground, high: and never lower than that (fight/hand.js)
  }
  place(pos, facing, env) { this.pos[0] = pos[0]; this.pos[1] = pos[1]; this.pos[2] = pos[2]; env.up(this.pos, this.up); this.facing.copy(facing).addScaledVector(this.up, -facing.dot(this.up)).normalize(); this.view.copy(this.facing); this.vel.set(0, 0, 0); this.vy = 0; this.ground = true; this.moved = true; this.skimT = this.leap = this.wing = this.sail = this.still = 0; this.sprung = this.coiled = false; }
  step(P, inside) { this.bus.emit('step', { surface: this.wetFeet ? 'water' : this.surface, speed: this.speed, left: this.left, pos: P, inside, soft: this.soft }); }
  update(dt, input, env, self, weather) {
    env.up(this.pos, up); q.setFromUnitVectors(this.up, up); this.view.applyQuaternion(q); this.facing.applyQuaternion(q); this.up.copy(up);
    if (input.look[0]) this.view.applyAxisAngle(up, -input.look[0]); this.view.addScaledVector(up, -this.view.dot(up)).normalize(); this.pitch = clamp(this.pitch - input.look[1], -1.35, 1.25);
    env.aboard = !!env.homing && this.mode === 'swim' && env.homing(this.pos, this.vel); const L = (t) => self.level(t), F = env.floor(this.pos), down = input.held('down') || (this.mode === 'swim' && input.held('sit')); this.surface = F.surface; this.inside = F.inside; const lv = env.level(this.pos), here = F.inside ? null : env.caves?.feel?.(this.pos), fe = here?.on ? here : null, sea = F.inside ? null : fe && fe.sea !== undefined ? fe.sea : env.sea,      /* fe: what the cave one is in does to one (src/caves/caves.js feel) */ moving = Math.hypot(input.move[0], input.move[1]); this.floorH = F.h; this.cool = Math.max(0, this.cool - dt); this.mist = Math.max(0, this.mist - dt); this.stun = Math.max(0, this.stun - dt); const M = modsOf(self), onFoot = !F.inside && !this.sitting; this.soft = M.mind < 1; this.leap = this.vy > 0 ? Math.max(0, this.leap - dt) : 0;
    // water
    const deep = sea !== null && F.surface !== 'metal' ? sea - F.h : 0, skims = M.skim && moving > 0.05 && this.speed > (M.skim > 1 ? 5 : 1.2) && (M.skim < 2 || input.held('run')); this.skimT = skims ? 0.4 : Math.max(0, this.skimT - dt); const onTop = L(TIDE) >= 2 || this.skimT > 0, walkOn = onTop && !down && !this.dive && lv > sea - 0.62, bed = L(STILL) >= 1 && self.amount(STILL) < 0.95 && input.held('down'); this.depth = Math.max(0, deep); let floor = F.h; if (deep > 0 && walkOn) { floor = sea; this.surface = 'water'; } const held = this.rise > 0 || this.high !== null || this.wasHeld; this.wasHeld = this.rise > 0 || this.high !== null; if (held) floor = Math.max(floor, this.high ?? 0) + this.rise; const swim = this.leap <= 0 && deep > 1.25 && !walkOn && lv < sea - (onTop ? 0.6 : 0.9) && !(bed && lv < F.h + 0.4);
    if (this.sitting) { if (moving > 0.4 || input.hit('jump')) this.sitting = false; this.vel.multiplyScalar(Math.exp(-dt * 8)); }
    // where the hands ask to go
    a.copy(this.view); b.crossVectors(a, up); want.set(0, 0, 0).addScaledVector(a, input.move[1]).addScaledVector(b, input.move[0]); const run = input.held('run'); let top = F.inside ? (run ? 3.4 : 2.1) : (run ? 6.8 + (L(SPARK) >= 1 ? 2.6 : 0) + (L(SPARK) >= 2 ? 2.4 : 0) : 3.7) * (this.gear?.pace || 1) * (this.beastly || 1); if (this.mist > 0) top = 11; if (M.skim > 1 && walkOn && deep > 0.3 && run) top += 2.5; if (!F.inside) top += 6.5 * this.wing; if (swim) top = (run ? 4.4 * (this.gear?.tow || 1) : 2.9) * (L(TIDE) >= 1 ? 2.1 : 1) * (this.gear?.swim || 1); if (deep > 0.35 && !swim && !walkOn) top *= lerp(1, 0.55, smooth(0.3, 1.2, deep)); if (fe?.slow && !swim) top *= 1 - fe.slow * smooth(0.1, 0.7, deep); if (this.sitting || this.stun > 0) top = 0;
    n.set(F.normal[0], F.normal[1], F.normal[2]); const steep = Math.acos(clamp(n.dot(up), -1, 1)), climbs = Math.max(L(LOAM) >= 2 ? 1.45 : 0.86, fe?.grip || 0); want.multiplyScalar(top * (swim && this.under ? Math.max(0.2, Math.cos(this.pitch)) : 1));
    if (this.ground && steep > 0.35 && !F.inside) { const uphill = -want.dot(nu.copy(n).addScaledVector(up, -n.dot(up))) / (top || 1); if (uphill > 0) want.multiplyScalar(1 - 0.55 * smooth(0.35, climbs, steep) * Math.min(1, uphill * 3)); }
    // downhill, running: the feet are needed less and less, and then not at all
    if (M.soar || this.sail > 0) { const sp = this.vel.length(), fallsAway = sp > 3 && !swim ? this.vel.dot(n) / sp / Math.max(0.3, n.dot(up)) : 0, go = M.soar && onFoot && run && moving > 0.05 && fallsAway > 0.09; this.wing = clamp(this.wing + (go ? dt / 1.3 : -dt / 0.9), 0, 1); if (go && this.ground && this.wing > 0.85 && deep <= 0) { this.sail = 0.7; this.ground = false; this.air = 0; this.vy = 3; this.bus.emit('soar', { on: true }); } else if (this.sail > 0) { this.sail = go ? 0.7 : run && moving > 0.05 && !swim ? this.sail - dt : 0; if (this.sail <= 0 || this.ground) { this.sail = 0; this.bus.emit('soar', { on: false }); } } this.drop = -sp * fallsAway; } else this.wing = 0;
    if (this.mode === 'glide') { const sp = 8 + (L(GALE) >= 2 ? 5 : 0); want.copy(this.facing).multiplyScalar(sp).addScaledVector(b, input.move[0] * 3); }
    // ice under the feet: they take hold slowly, and it runs downhill by itself. What pushes carries one along, on the ground, in water and in the air
    const slip = fe && this.ground && !swim ? fe.slip : 0; if (slip > 0) { const s = nu.copy(n).addScaledVector(up, -n.dot(up)).length(); if (s > 0.02) { nu.multiplyScalar(1 / s); const w = -want.dot(nu), v = 5 * slip * s; want.addScaledVector(nu, w > 0.5 ? Math.min(v, w * 0.55) : v); } }      /* who wants up gets up, slower */ if (fe) { want.x += fe.push[0]; want.y += fe.push[1]; want.z += fe.push[2]; } this.slides = slip;
    const acc = this.ground ? (moving > 0.05 ? 9 : 11) * (1 - slip) + 0.55 * slip : swim ? 2.6 : 1.8; this.vel.x = damp(this.vel.x, want.x, acc, dt); this.vel.y = damp(this.vel.y, want.y, acc, dt); this.vel.z = damp(this.vel.z, want.z, acc, dt); this.vel.addScaledVector(up, -this.vel.dot(up));
    if (this.ground && steep > climbs && !F.inside) { nu.copy(n).addScaledVector(up, -n.dot(up)).normalize(); this.vel.addScaledVector(nu, dt * 26 * (steep - climbs + 0.15) * (slip > 0 ? acc / 9 : 1)); }
    if (weather && !F.inside && !this.ground && weather.wind > 0.5 && env.windVec) this.vel.addScaledVector(env.windVec, dt * weather.wind * 2);
    // up and down
    const wasGround = this.ground; let h = lv - floor;
    if (swim) {      // you go where you look; hands off, you hang where you are, or float if the top is near
      let rise = (input.held('jump') && !(run && moving > 0.05 && this.pitch < -0.25) ? 2.8 : 0) - (down ? 2.8 : 0); if (moving > 0.05 && (this.under || (this.pitch < -0.55 && input.move[1] > 0))) rise += input.move[1] * top * Math.sin(this.pitch); this.dive = this.under || rise < -0.3; const lo = F.h + 0.35; if (!this.dive) rise = clamp((Math.max(lo, onTop ? sea : sea - 1.28) - lv) * 1.8, -2.6, 2.6); else if (lv < lo + 0.3) rise = Math.max(rise, (lo - lv) * 3); if (this.mode !== 'swim' && this.vy < -3) this.bus.emit('splash', { size: clamp(-this.vy / 9, 0.3, 1) }); this.vy = damp(this.vy, rise, 4, dt); if (!onTop && lv > sea - 1.28 && this.vy > 0 && this.under === false) this.vy = Math.min(this.vy, 0.6); this.ground = false; this.air = 0; this.mode = 'swim'; if (M.breach && this.vy > 1.7 && lv > sea - 1.9 && moving > 0.05 && this.pitch > 0.25) { this.leap = 1.2; this.vy = Math.sqrt(2 * env.g * (run ? 7.5 : 4.5)); this.vel.multiplyScalar(1.5); this.sprung = true; this.bus.emit('splash', { size: 0.9 }); this.bus.emit('breach', {}); } this.under = lv < sea - 1.75; }
    else {
      this.dive = false; if (this.mode === 'swim') this.mode = 'foot'; this.under = sea !== null && lv + 1.5 < sea; const g = env.g * (this.under ? 0.25 : 1);
      const ready = !!M.coil && onFoot && this.ground && this.still > 1.6; if (ready && !this.coiled) this.bus.emit('coil', {}); this.coiled = ready;
      if (this.ground && (input.hit('jump')) && !this.sitting && this.stun <= 0) { this.sprung = ready; this.vy = ready ? Math.sqrt(2 * env.g * 15) : Math.sqrt(2 * env.g * ((this.gear?.leap || 1) * 1.25 + (L(GALE) >= 1 ? 0.6 : 0) + (L(SPARK) >= 1 ? 0.3 : 0) + (this.ease?.jump || 0) * 1.5)); if (env.g < 4) this.vy = Math.max(this.vy, 3.4); this.ground = false; this.air = 0; this.bus.emit('jump', {}); }
      if (this.ground) this.spent = false; else if (M.again && !this.spent && this.air > 0.12 && this.sail <= 0 && !this.under && input.hit('jump')) { this.spent = true; this.vy = Math.max(this.vy, Math.sqrt(2 * env.g * 2.4)); this.air = 0; this.bus.emit('jump', { again: true }); }
      if (!this.ground) { const slow = M.fall < 1 && !down && !this.under && !F.inside && this.vy < 0; if (this.sail > 0) this.vy = damp(this.vy, this.drop + (1.5 - h) * 2.2, 6, dt); else if (fe?.lift > 0) this.vy = damp(this.vy, fe.lift, 1.6, dt); else this.vy -= g * (slow ? 0.4 : 1) * dt; this.air += dt; const gl = (L(GALE) >= 1 || this.gear?.glide) && input.held('jump') && this.air > 0.28 && this.vy < 1.5; if (gl) { if (this.mode !== 'glide') { this.mode = 'glide'; this.bus.emit('glide', { on: true }); } const rise = L(GALE) >= 2 && this.lift > 0; this.vy = damp(this.vy, rise ? 4.4 : -1.5 / (this.gear?.glide || 1) * (1 - (this.ease?.glide || 0) * 1.5), 3, dt); if (rise) this.lift -= dt / 5; } else if (this.mode === 'glide') { this.mode = 'foot'; this.bus.emit('glide', { on: false }); } this.vy = Math.max(this.vy, slow ? -16 * M.fall : -16); }
      if (this.ground && h > 0.55 && !held) { this.ground = false; this.air = 0; this.vy = 0; }
    }
    if (this.thrust) this.vel.set(this.thrust[0], this.thrust[1], this.thrust[2]); if (this.chill > 0) this.vel.multiplyScalar(Math.exp(-dt * 5)); const P = this.pos, mv = dt; P[0] += this.vel.x * mv + up.x * this.vy * dt; P[1] += this.vel.y * mv + up.y * this.vy * dt; P[2] += this.vel.z * mv + up.z * this.vy * dt; if (this.mist <= 0) env.push(P, 0.34); else env.caves?.push(P, 0.34);      /* as thin as mist, yet not through the rock of a cave */ if (env.caves?.bump() && this.vy > 0) this.vy = 0;
    const F2 = env.floor(P); let fl = F2.h; if (walkOn && sea !== null && sea > fl && env.level(P) > sea - 0.6) fl = sea; if (held) fl = Math.max(fl, this.high ?? 0) + this.rise; h = env.level(P) - fl;
    if (!swim) { if (this.ground && h > 0.55 && !held) { this.ground = false; this.air = 0; this.vy = 0; } else if (this.ground) { const k = -h * (h > 0 || held ? 1 : Math.min(1, dt * 16)); move(P, up, k); this.vy = 0; } else if (h <= 0 && this.vy <= 0.5) { move(P, up, -h); this.ground = true; this.lift = 1; if (this.mode === 'glide') { this.mode = 'foot'; this.bus.emit('glide', { on: false }); } this.bus.emit('touch', { speed: -this.vy, surface: this.surface }); if (this.vy < -13 && !this.sprung) this.stun = 0.35; this.sprung = false; this.vy = 0; } } else if (h < 0.3) move(P, up, 0.3 - h);
    // facing, stride, quiet
    const sp = this.vel.length(), look = this.eyes; this.speed = sp; let tw = 0; if (this.face) this.facing.set(this.face[0], this.face[1], this.face[2]); else if ((sp > 0.25 || look) && !this.sitting) { if (look) nu.set(look[0], look[1], look[2]); else nu.copy(this.vel).divideScalar(sp); const c = clamp(this.facing.dot(nu), -1, 1), s = b.crossVectors(this.facing, nu).dot(up), ang = Math.atan2(s, c), st = clamp(ang, -1, 1) * (1 - Math.exp(-dt * 11)); this.facing.applyAxisAngle(up, st); tw = st / Math.max(dt, 1e-3); } this.facing.addScaledVector(up, -this.facing.dot(up)).normalize(); this.turn = damp(this.turn, tw, 8, dt);
    if (this.ground && sp > 0.4 && (slip < 0.3 || moving > 0.05)) { this.stride += sp * dt; const every = 0.62 + sp * 0.115; if (this.stride > every) { this.stride = 0; this.left = !this.left; if (!this.feet) this.step(P, F2.inside); } } this.wetFeet = deep > 0.05 && sea !== null && F2.h <= sea;      // feet: the figure is in view and reports its own steps
    n.set(F2.normal[0], F2.normal[1], F2.normal[2]); this.slope[0] = this.ground ? Math.asin(clamp(-n.dot(this.facing), -1, 1)) : 0; b.crossVectors(this.facing, up); this.slope[1] = this.ground ? Math.asin(clamp(n.dot(b), -1, 1)) : 0;
    this.still = sp < 0.2 ? this.still + dt : 0; const calm = this.sitting ? 0.85 : sp < 0.3 ? 0.55 : sp < 3.9 ? 0.25 : 0; const quiet = clamp(calm + (L(HAZE) >= 1 ? 0.35 : 0) + (this.ease?.hush || 0) + (weather && weather.fog > 1.2 ? 0.15 : 0) + (this.mist > 0 ? 1 : 0), 0, 1); this.hush = damp(this.hush, 1 - (1 - quiet) * M.mind, 2, dt); void wasGround;
  }
  // the strongest gift that is an act: a step through (Glass), thinning out (Haze), a burst (Spark)
  gift(self, env) {
    if (this.cool > 0 || this.sitting || this.inside) return null; const c = [GLASS, HAZE, SPARK].filter((t) => self.level(t) >= 2).sort((x, y) => self.have(y) - self.have(x))[0]; if (c === undefined) return null;
    if (c === GLASS) { const from = this.pos.slice(); let best = null; for (let d = 12; d >= 4; d -= 2) { const p = [0, 1, 2].map((i) => this.pos[i] + this.view.getComponent(i) * d), h = env.floor(p).h, l = env.level(this.pos); if (h < l + 5 && !env.f.inside) { const u = env.up(p, nu); move(p, u, h - env.level(p) + 0.05); if (env.caves && !env.caves.clear(from, [p[0] + u.x, p[1] + u.y, p[2] + u.z])) continue; best = p; break; } } if (!best) return null; this.pos[0] = best[0]; this.pos[1] = best[1]; this.pos[2] = best[2]; this.cool = 2.2; this.moved = true; this.bus.emit('blink', { from, to: best }); return 'glass'; }
    if (c === HAZE) { this.mist = 3.5; this.cool = 8; this.bus.emit('mist', {}); return 'haze'; }
    this.vel.addScaledVector(this.view, 15); this.vy = Math.max(this.vy, 2.5); this.ground = false; this.air = 0.3; this.cool = 3; this.bus.emit('burst', {}); return 'spark';
  }
}
function move(P, u, k) { P[0] += u.x * k; P[1] += u.y * k; P[2] += u.z * k; }
