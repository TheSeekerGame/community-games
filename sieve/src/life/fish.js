// What lives in the water. A Shoal keeps a few schools in the shallows near the player: dark
// shapes over the sand, now and then a light. Far out, seldom, something very large comes up,
// turns its back to the air, and goes down again. makeFishModel is one fish, for holding a
// catch and for the ship's water column.
//
//   new Shoal({ stage, terra, world, eco, bus });  update(dt, t, player, clock, weather);  dispose()
//   the large slow ones (spec.pod, life/deep.js crest) go in one company at a time, close under the surface; they are not to be fished for
//   shoal.fishAt(pos) -> spec of the school nearest a place in the water (for fishing), or null
//   shoal.lure = [x,y,z] | null       where a float lies: they come and circle it
// Says: leviathan { spec, pos, dist } when one breaks the surface.
import * as THREE from '../three.js';
import { Rng, hash4 } from '../core/hash.js';
import { clamp, lerp, norm, TAU } from '../core/math.js';
import { lit } from '../gfx/materials.js';
import { makeCreature, speciesOf, release, grown } from './fauna.js';
import { makeFishMat } from './creature-mat.js';
import { bearing, flat, far } from './creature-move.js';
import { Cells } from './herd.js';

const D = [0, 0, 0], V = [0, 0, 0], W = [0, 0, 0];
const lines = (X) => ({ mark: X.C.mark, pat: [X.mark.kind, X.mark.scale * 3, X.mark.k, X.mark.off] });
function instanced(src, n) {
  const g = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) if (!k.startsWith('skin')) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.instanceCount = n;
  const A = (k) => { const a = new Float32Array(n * 4), q = new THREE.InstancedBufferAttribute(a, 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return a; }; return { g, pos: A('iPos'), vary: A('iVar'), move: A('aMove') };
}

export class Shoal {
  constructor({ stage, terra, world, eco, bus }) {
    this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.kinds = terra.sea === null ? [] : eco.fish || []; this.great = terra.sea === null ? null : eco.fauna?.find((s) => s.role === 'leviathan') || null; this.schools = []; this.cells = new Cells(world.radius, 60); this.look = 0; this.last = null; this.lure = null; this.big = null; this.wait = 25; this.r = new Rng(world.seed, 'deep'); this.pods = terra.sea === null ? [] : eco.fauna?.filter((s) => s.pod) || []; this.wide = new Cells(world.radius, 380);
  }
  update(dt, t, player, clock, weather) {
    if (!this.kinds.length && !this.great && !this.pods.length) return; const P = player.pos, night = clock?.night ?? 0;
    this.look -= dt; if (this.look <= 0 || !this.last || far(P, this.last) > 14) { this.look = 2; this.last = P.slice(); this._people(player); }
    for (let i = this.schools.length - 1; i >= 0; i--) { const s = this.schools[i]; this._swim(s, dt, t, player, night); if (s.gone && s.fade <= 0) { this._drop(s); this.schools.splice(i, 1); } }
    this._deep(dt, t, player, night);
  }
  fishAt(pos) { let best = null, d = 60; for (const s of this.schools) { if (s.spec.pod) continue; const k = far(s.pos, pos); if (k < d && !s.gone) { d = k; best = s.spec; } } return best; }
  _people(player) {
    const P = player.pos, self = player.self, sees = (s) => s.veil < 0 || !self || self.sees(s.veil), T = this.terra; for (const s of this.schools) s.gone = !sees(s.spec) || far(s.home, P) > (s.spec.pod ? 520 : 125); if ((player.speed || 0) > 60) return;
    if (this.kinds.length) for (const key of this.cells.around(P, 78)) {
      if (this.schools.length >= 6) break; if (this.schools.some((s) => s.key === key)) continue; const r = new Rng(hash4(this.world.seed, key, 0xf15, 4), 'fish'); if (!r.chance(.62)) continue; const s = r.pick(this.kinds); if (!sees(s)) continue; let at = null;
      for (let k = 0; k < 4 && !at; k++) { const d = this.cells.center(key, r.next(), r.next(), [0, 0, 0]), deep = T.sea - T.alt(d); if (deep > .35 + s.size * .4 && deep < 60) at = [d, deep]; } if (!at) continue; if (!grown(s)) { this.look = .3; return; } this._school(key, s, at, r);
    }
    // and one company of the large slow ones, whose backs are seen from the shore
    if (this.pods.length && !this.schools.some((s) => s.spec.pod)) for (const key of this.wide.around(P, 420)) { const r = new Rng(hash4(this.world.seed, key, 0xc4e, 7), 'pod'), s = r.pick(this.pods); if (!r.chance(.7) || !sees(s)) continue; let at = null; for (let k = 0; k < 14 && !at; k++) { const d = this.wide.center(key, r.next(), r.next(), [0, 0, 0]), deep = T.sea - T.alt(d), l = Math.hypot(...P), m = (T.R + T.sea) * Math.hypot(d[0] - P[0] / l, d[1] - P[1] / l, d[2] - P[2] / l); if (deep > .8 + s.size * .5 && m < 150 && m > 35) at = [d, deep]; } if (!at) continue; if (!grown(s)) break; this._school(`p${key}`, s, at, r); break; }
  }
  _school(key, spec, [d, deep], r) {
    const sp = speciesOf(spec, this.world), X = sp.plan, n = r.int(spec.herd[0], spec.herd[1]), I = instanced(sp.geo[spec.size < .5 ? 1 : 0], n), mat = makeFishMat(spec, lines(X), X.L), mesh = new THREE.Mesh(I.g, mat), low = (Math.abs(key * 0.618034) % 1), top = .35 + spec.size * .6, under = spec.pod ? spec.size * .05 : Math.min(deep * .75, low < .45 ? Math.min(deep * .5, top) : Math.max(top, deep * (.25 + .5 * low))),      /* some near the top, where they are seen from land; others further down */ R = this.terra.sea + this.terra.R - under, pos = d.map((v) => v * R); mesh.frustumCulled = false; mesh.raycast = () => {};
    const s = { key, spec, sp, I, mat, mesh, n, pos: pos.slice(), home: pos, under, fade: 0, gone: false, scare: 0, a: r.range(0, TAU), t0: r.range(0, 99), P: new Float32Array(n * 2), Q: new Float32Array(n * 3), yaw: new Float32Array(n), v: new Float32Array(n), r, rad: (1.2 + spec.size * 2.2) * Math.sqrt(n * .6) + .8 };
    for (let i = 0; i < n; i++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * s.rad; s.P[i * 2] = Math.cos(a) * q; s.P[i * 2 + 1] = Math.sin(a) * q; s.yaw[i] = r.range(0, TAU); s.v[i] = .4; I.vary[i * 4 + 1] = r.next(); I.vary[i * 4 + 2] = .5 + r.range(-.02, .02); I.move[i * 4] = r.range(0, TAU); I.pos[i * 4 + 3] = r.range(.72, 1.2); s.Q[i * 3] = r.range(.6, 1.4); s.Q[i * 3 + 1] = r.range(-.4, .5); }
    this.schools.push(s); this.stage.add(mesh, s.pos, true);
  }
  // a flat little world of its own: x and z along the water, yaw from the shader's own axes
  _swim(s, dt, t, player, night) {
    const T = this.terra, { I, P, yaw, n, spec } = s, l = Math.hypot(...s.pos), up = s.up || (s.up = [0, 0, 0]); s.fade = clamp(s.fade + (s.gone ? -dt : dt) * .7, 0, 1); s.mat.uniforms.uDissolve.value = s.fade; s.mat.uniforms.uGlowing.value.set(lerp(.4, 1.3, night), spec.glows * .8 * night, 0, 0); for (let i = 0; i < 3; i++) up[i] = s.pos[i] / l;
    const dist = far(s.pos, player.pos), e = bearing(up, Math.PI / 2, V), f = bearing(up, 0, W); let tx = Math.cos(t * .11 + s.t0) * s.rad * .7, tz = Math.sin(t * .083 + s.t0 * 1.7) * s.rad * .7, fx = 0, fz = 0; const loud = (.4 + (player.speed || 0)) * (1 - (player.hush || 0));
    const dx = player.pos[0] - s.pos[0], dy = player.pos[1] - s.pos[1], dz = player.pos[2] - s.pos[2], px = dx * e[0] + dy * e[1] + dz * e[2], pz = dx * f[0] + dy * f[1] + dz * f[2]; let lured = false;
    if (this.lure && !spec.pod && far(this.lure, s.pos) < 26) { const a = this.lure, x = a[0] - s.pos[0], y = a[1] - s.pos[1], z = a[2] - s.pos[2]; tx = x * e[0] + y * e[1] + z * e[2]; tz = x * f[0] + y * f[1] + z * f[2]; lured = true; }
    for (let i = 0; i < n; i++) {
      const o = i * 2, w = i * 4, x = P[o], z = P[o + 1], ex = x - px, ez = z - pz, pd = Math.hypot(ex, ez), fear = pd < 2.2 + loud * 1.6 ? 1 : 0, a = lured ? t * .8 * s.Q[i * 3] + i * 2.4 : i * 2.4 + t * .2 * s.Q[i * 3], q = lured ? .8 + (i % 3) * .5 : s.rad * .5; let gx = tx + Math.cos(a) * q - x, gz = tz + Math.sin(a) * q - z; if (fear) { gx = ex; gz = ez; s.scare = 1; }
      const want = Math.atan2(-gx, gz), sp = (fear || s.scare > .5 ? 3.4 : lured ? .7 : .35 + .25 * Math.sin(t * .5 + i)) * Math.sqrt(spec.size + .2) * 1.4; let dw = want - yaw[i]; dw -= Math.round(dw / TAU) * TAU; const turn = clamp(dw * (fear ? 7 : 1.6), -6, 6); yaw[i] += turn * dt; s.v[i] += (Math.max(.08, sp) - s.v[i]) * Math.min(1, dt * (fear ? 6 : 1.2));
      // the shader's yaw: ahead = f cos - e sin
      P[o] += -Math.sin(yaw[i]) * s.v[i] * dt; P[o + 1] += Math.cos(yaw[i]) * s.v[i] * dt; for (let k = 0; k < 3; k++) D[k] = s.pos[k] + e[k] * P[o] + f[k] * P[o + 1]; const L = Math.hypot(D[0], D[1], D[2]);
      if ((i * 7 + (t * 8 | 0)) % 8 === 0) { D[0] /= L; D[1] /= L; D[2] /= L; s.Q[i * 3 + 2] = T.sea - T.alt(D); } const deep = s.Q[i * 3 + 2] || s.under * 2, h = Math.min(s.under * .8, Math.max(-deep + s.under + spec.size * .3, s.Q[i * 3 + 1] * s.under)); if (deep < .3 + spec.size * .3) { yaw[i] += dt * 3; P[o] -= P[o] * dt * .6; P[o + 1] -= P[o + 1] * dt * .6; }
      for (let k = 0; k < 3; k++) I.pos[w + k] = e[k] * P[o] + f[k] * P[o + 1] + up[k] * h; I.vary[w] = yaw[i]; I.move[w + 1] = spec.pod ? .9 : 2.2 + s.v[i] * 4.5 / Math.sqrt(spec.size + .1); if (spec.pod) { const o = Math.sin(t * .37 + i * 1.9); for (let k = 0; k < 3; k++) I.pos[w + k] += up[k] * spec.size * .045 * o; I.move[w + 3] = .05 * Math.cos(t * .37 + i * 1.9); } I.move[w + 2] += (clamp(turn * .12, -.5, .5) - I.move[w + 2]) * Math.min(1, dt * 4);
    }
    s.scare = Math.max(0, s.scare - dt * .5); const a = I.g.attributes; a.iPos.needsUpdate = a.iVar.needsUpdate = a.aMove.needsUpdate = true; s.mesh.visible = s.fade > 0 && dist < (spec.pod ? 560 : 120);
  }
  _drop(s) { this.stage.remove(s.mesh); s.I.g.dispose(); s.mat.dispose(); release(s.sp); }
  // the great one: every few minutes, a long way out where it is deep. It rolls once, or three times.
  _deep(dt, t, player, night) {
    if (!this.great) return; const T = this.terra, B = this.big;
    if (!B) {
      this.wait -= dt; if (this.wait > 0) return; this.wait = 20; const P = player.pos, up = norm(P), r = this.r, L = this.great.size; if (this.great.veil >= 0 && player.self && !player.self.sees(this.great.veil)) return;
      for (let k = 0; k < 8; k++) { const d = bearing(up, r.range(0, TAU)), far_ = r.range(130, 420); for (let i = 0; i < 3; i++) D[i] = P[i] + d[i] * far_; const l = Math.hypot(...D); for (let i = 0; i < 3; i++) D[i] /= l; if (T.sea - T.alt(D) < L * .35 + 3) continue; const c = makeCreature(this.great, this.world, { phase: r.range(0, 6) }), pos = D.map((v) => v * (T.R + T.sea - L * .5)), f = flat(bearing(norm(pos), r.range(0, TAU)), norm(pos)); this.stage.add(c.root, pos, true); this.big = { c, pos, f, up: norm(pos), t: 0, rolls: r.int(1, 3), T: 9 + L * .35, said: false }; return; } return;
    }
    // one roll: up from below, back in the air, tail, gone
    B.t += dt; const L = this.great.size, u = B.t / B.T, v = 1.4 + L * .13, s = Math.sin(Math.PI * u), k = Math.cos(Math.PI * u), h = T.sea - L * .30 + L * .36 * s * Math.max(.2, s), x = [B.up[1] * B.f[2] - B.up[2] * B.f[1], B.up[2] * B.f[0] - B.up[0] * B.f[2], B.up[0] * B.f[1] - B.up[1] * B.f[0]]; let l = 0; for (let i = 0; i < 3; i++) { B.pos[i] += B.f[i] * v * dt; l += B.pos[i] ** 2; } l = Math.sqrt(l); for (let i = 0; i < 3; i++) B.up[i] = B.pos[i] / l; flat(B.f, B.up); for (let i = 0; i < 3; i++) B.pos[i] = B.up[i] * (T.R + h);
    const p = k * .42, cp = Math.cos(p), sp = Math.sin(p); M.set(x[0], B.up[0] * cp - B.f[0] * sp, B.f[0] * cp + B.up[0] * sp, 0, x[1], B.up[1] * cp - B.f[1] * sp, B.f[1] * cp + B.up[1] * sp, 0, x[2], B.up[2] * cp - B.f[2] * sp, B.f[2] * cp + B.up[2] * sp, 0, 0, 0, 0, 1); B.c.root.quaternion.setFromRotationMatrix(M);
    B.c.arc = .5 * Math.max(0, s); B.c.light = lerp(.6, 1.5, night); B.c.fade = clamp(Math.min(B.t, B.T - B.t) * .8, 0, 1); B.c.near(far(B.pos, player.pos) < 160); B.c.want.speed = v; B.c.update(dt, t); if (!B.said && u > .4) { B.said = true; this.bus?.emit('leviathan', { spec: this.great, pos: B.pos.slice(), dist: far(B.pos, player.pos) }); }
    if (u >= 1) { if (--B.rolls > 0) { B.t = 0; return; } this.stage.remove(B.c.root); B.c.dispose(); this.big = null; this.wait = this.r.range(90, 260); }
  }
  dispose() { for (const s of this.schools) this._drop(s); this.schools.length = 0; if (this.big) { this.stage.remove(this.big.c.root); this.big.c.dispose(); this.big = null; } }
}
const M = new THREE.Matrix4();

// One fish. { root, length, height, update(dt, t), swim 0..1, dispose }. Nose along +z, middle at the origin.
// interior: true for the ship (cabin light, no fog). colors on an item or a spec both work.
const VARY = 'varying vec4 vSkin; varying vec3 vB;';
export function makeFishModel(spec, world, { interior = false } = {}) {
  const s = { ...spec, role: spec.role === 'leviathan' ? 'leviathan' : 'fish', medium: 'water', size: spec.size || .5, glows: spec.glows ?? 0, id: spec.id ?? spec.species ?? spec.seed }, sp = speciesOf(s, world), X = sp.plan, m = X.mark, u = { uSwim: { value: 1 }, uBeat: { value: 0 }, uLen: { value: X.L }, uMark: { value: new THREE.Vector4(...X.C.mark, m.kind) }, uPat: { value: new THREE.Vector4(m.scale * 3, m.k, 0, m.off) } };
  const mat = lit({ name: 'catch', interior, wrap: .35, uniforms: u, extra: { parsV: `attribute vec4 aSkin; uniform float uSwim, uBeat, uLen; ${VARY}`, parsF: `uniform vec4 uMark, uPat; ${VARY}`,
    vert: 'vSkin = aSkin; vB = position / uLen; { float z = transformed.z / uLen, w = (0.5 - z) * (0.5 - z), a = uBeat; transformed.x += sin(a + z * 5.0) * w * 0.17 * uSwim * uLen; objectNormal.z += cos(a + z * 5.0) * w * 0.6 * uSwim; transformed += objectNormal * sin(uTime * 2.6 - aSkin.z * 13.0 + z * 6.0) * aSkin.w * uLen * 0.05; }',
    frag: 'float nz = texture(tNoise, vB * 0.21 + uPat.w).r, k = 0.0; int kind = int(uMark.w + 0.1); vec3 q = vB * uPat.x; if (kind == 1) k = smoothstep(0.35, 0.8, 0.5 + 0.5 * sin(vSkin.z * uPat.x * 7.5 + (nz - 0.5) * 8.0)); else if (kind == 2 || kind == 3) k = smoothstep(0.55, 0.7, texture(tNoise, q * 0.09 + uPat.w).r); else if (kind > 3) k = smoothstep(0.06, 0.02, abs(texture(tNoise, q * 0.05 + uPat.w).r - 0.5)); alb = mix(alb * (0.75 + 0.5 * nz), uMark.rgb, k * uPat.y * vSkin.y);' } });
  const mesh = new THREE.Mesh(sp.geo[0], mat), root = new THREE.Object3D(); mesh.raycast = () => {}; root.add(mesh);
  return { root, mesh, spec: s, length: X.length, height: X.height, swim: 1, update(dt, t) { u.uSwim.value = this.swim; u.uBeat.value += dt * (1.5 + 5 * this.swim) / Math.sqrt(X.L + .1) * .8; }, dispose() { root.removeFromParent(); mat.dispose(); release(sp); } };
}

