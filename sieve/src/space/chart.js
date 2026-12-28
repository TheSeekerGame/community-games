// The chart: the ship's window lets go and you hang over the wall among the suns, on its inner side,
// with the bright edge where sight ends ahead. Drawing back, the other walls come in, then the tip
// closes round you and lets you out over it. Same suns, same light as the sky, in the screen's own
// fine pixels.
//
//   const chart = new Chart({ pipe, stars })
//   chart.open({ p, visited: Set | array of suns, path: [p, ...], reachOf(p), dist(p) })
//        p: the sun you are at. reachOf(p): how far you may fold toward it; dist(p): how far it is
//   each frame instead of the world's own drawing:  const i = chart.update(dt, input); chart.render();
//        input (all optional): { pan: [dx, dy] and turn: [dx, dy] in parts of the picture's height,
//          zoom: + out - in (1 is about a wheel's notch of 100), pointer: [x, y] 0..1 from the top left or null, only: this sun and no other }
//        returns the same object every time: { p, x, y (0..1), dist, reach, reachable, visited, here, zoom, whole 0..1, tier, tone }
//        p = 0 when nothing is under the pointer. With pointer null the sun nearest the middle is taken.
//   chart.pick() -> that object;  chart.focus(p) glide there;  chart.zoomTo(units);  chart.close()
import * as THREE from '../three.js';
import { tierOf, DEEPEST } from '../core/numbers.js';
import { LAYER, U } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { clamp, smooth, damp } from '../core/math.js';
import { hex } from '../core/color.js';
import { toneOf } from '../essence/tones.js';
import { sprites, SunList, ADD } from './stars.js';
import { OUT, L2S, sunAt } from './lattice.js';

export const ZOOM = [7, 1700];
const AHEAD = 1.09, MAXP = 1024, WHITE = hex('#D6EDF5'), WARM = hex('#FFB877');
// flags: 1 can be reached, 2 has been visited, 4 you are here, 8 under the pointer
const MARK = {
  PARS_V: 'uniform float uDimOut, uMark, uTime, uZ, uEven, uRing; varying vec4 vRing;',
  BODY_V: `int fl = int(aFlag + 0.5); vRing = vec4(0.0); bool can = (fl & 1) > 0, seen = (fl & 2) > 0, here = (fl & 4) > 0, on = (fl & 8) > 0;
    float near = 1.0 - smoothstep(uNear * 0.8, uNear, d);
    if (uMark > 0.5) { float far = smoothstep(110.0, 320.0, uZ), k = 0.0; b = 0.0; if (here) { ring = (8.0 + 1.2 * sin(uTime * 1.3)) * uRing; vRing = vec4(${WARM.map((v) => v.toFixed(3))}, 1.0); k = 1.0; } else if (seen && far < 1.0) { ring = 4.6 * uRing; vRing = vec4(${WHITE.map((v) => v.toFixed(3))}, 0.55 * (1.0 - far)); k = 0.5; } if (on) { ring = 11.0 * uRing; vRing = vec4(${WHITE.map((v) => v.toFixed(3))}, 0.9); k = 1.0; }
      if (k > 0.0) b = 0.02; if ((can || seen) && near < 1.0) b += 0.5 * (1.0 - near) / (1.0 + uZ / 160.0); }
    else { b = mix(b, (1.1 + 0.8 * float(tier)) * (1.0 - smoothstep(uNear * 0.62, uNear * 0.95, d)), uEven); b *= can || here ? 1.0 + 1.1 * uDimOut : mix(1.0, 0.34, uDimOut); col = mix(col, uTone[n == 2u ? 0 : int(n & 15u) >> 1] * 1.1, 0.7 * uEven); }`,
  PARS_F: 'varying vec4 vRing;',
  BODY_F: 'if (vK.z > 0.0) c += vRing.rgb * (vRing.a * smoothstep(1.0, 0.15, abs(r - vK.z)));',
};
const PATH_VERT = `attribute float aAge; varying float vAge; uniform mat3 uView; uniform vec2 uTan; uniform float uFarZ; void main(){ vec3 v = uView * position; vAge = aAge; gl_Position = vec4(v.xy / uTan, uFarZ * -v.z, -v.z); }`;
const PATH_FRAG = `precision highp float; varying float vAge; uniform vec3 uCol; uniform float uPow; void main(){ gl_FragColor = vec4(uCol * uPow * (0.16 + 0.84 * vAge * vAge), 0.0); }`;
const Vx = new THREE.Vector3(), Vy = new THREE.Vector3(), Vz = new THREE.Vector3(), Mb = new THREE.Matrix4(), Qa = new THREE.Quaternion();

export class Chart {
  constructor({ pipe, stars }) {
    this.pipe = pipe; this.stars = stars; this.active = false; this.scene = new THREE.Scene(); this.cam = pipe.camera;
    const f = this.field = stars.field({ near: 60, maxNear: 6144, sprite: { extra: MARK } }); f.frame.identity(); Object.assign(f.u, { uDimOut: { value: 0 }, uMark: { value: 0 }, uZ: { value: 20 }, uEven: { value: 0 }, uRing: { value: 1 }, uCol: { value: new THREE.Vector3(...WHITE) }}); this.scene.add(f.root);
    for (const k of ['uDimOut', 'uMark', 'uZ', 'uEven', 'uRing']) f.near.mesh.material.uniforms[k] = f.u[k];
    const mu = { ...f.u, uMark: { value: 1 }, uSize: { value: 1 }, uPower: { value: 1 }, uPix: { value: 1 } }; this.marks = sprites(stars, 2048, { shared: mu, extra: MARK }); this.marks.u = mu; this.marks.mesh.renderOrder = -20; this.scene.add(this.marks.mesh);
    const g = this.pathGeo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aAge', new THREE.BufferAttribute(new Float32Array(MAXP), 1)); g.setDrawRange(0, 0);
    this.line = new THREE.Line(g, new THREE.ShaderMaterial({ name: 'path', ...ADD, uniforms: { ...f.u, uPow: { value: 0.8 } }, vertexShader: PATH_VERT, fragmentShader: PATH_FRAG })); this.line.frustumCulled = false; this.line.layers.set(LAYER.FX); this.line.renderOrder = -25; this.scene.add(this.line);
    this.F = [0, 0, 0]; this.Z = 20; this.Zt = 20; this.yaw = 0; this.pitch = 0.5; this.yawT = 0; this.pitchT = 0.5; this.base = new THREE.Quaternion(); this.baseT = new THREE.Quaternion(); this.quat = new THREE.Quaternion(); this.goal = null; this.eye = [0, 0, 0]; this.vel = [0, 0];
    this.markN = 0; this.pathPos = new Float64Array(MAXP * 3); this.pathN = 0; this.can = new Set(); this.seen = new Set();
    this.out = { p: 0, x: 0, y: 0, dist: 0, reach: 0, reachable: false, visited: false, here: false, zoom: 0, whole: 0, tier: 0, tone: 0 };
  }

  open({ p, visited = [], path = [], reachOf = () => 0, dist = null, here = true }) {
    this.active = true; this.p = p; this.reachOf = reachOf; const h = this.home = sunAt(p); this.dist = dist || ((q) => { const a = sunAt(q, this._t || (this._t = [0, 0, 0])); return Math.hypot(a[0] - h[0], a[1] - h[1], a[2] - h[2]); });
    this.isHere = here; this.seen = new Set(visited); if (here) this.seen.add(p); this.can.clear();
    // what can be reached from here
    const buf = this._buf || (this._buf = new SunList(8192)), n = this.stars.gather(h, 170, buf, true); this.reachMax = 0; for (let i = 0; i < n; i++) { const q = buf.n[i]; if (q === p) continue; const d = this.dist(q); if (d <= reachOf(q)) { this.can.add(q); if (d > this.reachMax) this.reachMax = d; } }
    // marks: where you have been, what is in reach
    const M = this.marks; let c = 0; const put = (q, f) => { if (c >= 2046) return; this._mark(c++, q, f); }; put(p, 4); for (const q of this.seen) if (q !== p) put(q, 2 | (this.can.has(q) ? 1 : 0)); for (const q of this.can) if (!this.seen.has(q)) put(q, 1); this.markN = c; this._mark(c, 0, 0); M.send(h, c + 1); this.markAt = h.slice();
    const k = Math.max(0, path.length - MAXP), P = path.slice(k); this.pathN = P.length; P.forEach((q, i) => { sunAt(q, this.pathPos, i * 3); this.pathGeo.attributes.aAge.array[i] = P.length > 1 ? i / (P.length - 1) : 1; }); this.pathGeo.attributes.aAge.needsUpdate = true; this.pathGeo.setDrawRange(0, P.length > 1 ? P.length : 0);
    for (let i = 0; i < 3; i++) this.F[i] = h[i]; this._wall(); this.base.copy(this.baseT); this.Z = 1.1; this.Zt = 24; this.yaw = this.yawT = 0; this.pitch = 1.40; this.pitchT = AHEAD; this.age = 0; this._fine(true); this.goal = null; this.field.near.at[0] = 1e9; this.fade0 = 1; return this;
  }
  _mark(i, q, f) { const L = this.marks.list; L.n[i] = q; L.t[i] = q ? Math.min(15, tierOf(q)) : 0; this.marks.flag.array[i] = f; if (q) sunAt(q, L.at, i * 3); }
  close() { this.active = false; this.pipe.look.uFade.value = 0; this._fine(false); }
  // a finer picture while the chart is open: one pixel for each of the page's, true black, no paper in the light
  _fine(on) {
    const P = this.pipe, L = P.look; if (on && !this.was) { this.was = { lines: P.lines, v: ['uLevels', 'uDither', 'uGrain', 'uBloom'].map((k) => [k, L[k].value]), lift: L.uLift.value.clone() }; const h = P.canvas.parentElement?.clientHeight || innerHeight, r = window.devicePixelRatio || 1; this.lines = P.lines = Math.max(P.lines, h * r / Math.max(1, Math.round(r))); P.flat = true; P.resize(); L.uLevels.value = 255; L.uDither.value = 0.5; L.uGrain.value = 0.004; L.uBloom.value = 0.09; L.uLift.value.set(0.003, 0.004, 0.012); }
    else if (!on && this.was) { const w = this.was; this.was = null; P.flat = false; if (P.lines === this.lines) P.lines = w.lines; P.resize(); for (const [k, v] of w.v) L[k].value = v; L.uLift.value.copy(w.lift); }
  }
  focus(p) { this.goal = sunAt(p); return this; }
  zoomTo(z) { this.Zt = clamp(z, ZOOM[0], ZOOM[1]); return this; }

  // the lie of the wall under the focus: right, up (away from the tip), in (to the eye)
  _wall() {
    const F = this.F, x = Math.abs(F[0]), y = Math.abs(F[1]), s = this.side = x >= y ? (F[0] >= 0 ? 0 : 2) : F[1] >= 0 ? 1 : 3, n = OUT[s]; Vz.set(-n[0], -n[1], -n[2]); Vy.set(n[0] * 0.5, n[1] * 0.5, 1).normalize(); Vy.addScaledVector(Vz, -Vy.dot(Vz)).normalize(); Vx.crossVectors(Vy, Vz); this.baseT.setFromRotationMatrix(Mb.makeBasis(Vx, Vy, Vz)); return s;
  }
  // keep the focus on the pyramid
  _hold() { const F = this.F, most = DEEPEST / 2 - 2e4, m = Math.max(Math.abs(F[0]), Math.abs(F[1])) || 1; if (m > most) { F[0] *= most / m; F[1] *= most / m; } F[2] = 2 * Math.max(0.5, Math.min(m, most)); }

  update(dt, input = {}) {
    const f = this.field, Z0 = this.Z; this.age += dt;
    if (input.zoom) this.Zt = clamp(this.Zt * Math.exp(input.zoom * 0.22), ZOOM[0], ZOOM[1]); if (input.turn) { this.yawT -= input.turn[0] * 2.4; this.pitchT = clamp(this.pitchT + input.turn[1] * 2.0, -0.35, 1.45); }
    const open = smooth(0, 1.6, this.age); this.Z = Math.exp(damp(Math.log(Z0), Math.log(this.Zt), this.age < 3 ? 1.0 + open : 4.5, dt)); this.yaw = damp(this.yaw, this.yawT, 7, dt); this.pitch = damp(this.pitch, this.pitchT, this.age < 3 ? 1.6 : 7, dt);
    const F = this.F, whole = smooth(0.35 * F[2], 1.3 * F[2] + 300, this.Z);
    // pan along the wall, with a little weight
    if (input.pan) { this.goal = null; this.vel[0] = -input.pan[0] / Math.max(dt, 1e-3); this.vel[1] = input.pan[1] / Math.max(dt, 1e-3); } else { const q = Math.exp(-6 * dt); this.vel[0] *= q; this.vel[1] *= q; }
    if (Math.abs(this.vel[0]) + Math.abs(this.vel[1]) > 1e-4) {
      const w = this.Z * 0.93 * dt * (1 - whole), c = Math.cos(this.yaw), s = Math.sin(this.yaw), a = (this.vel[0] * c - this.vel[1] * s) * w, b = (this.vel[0] * s + this.vel[1] * c) * w; Vx.set(1, 0, 0).applyQuaternion(this.base); Vy.set(0, 1, 0).applyQuaternion(this.base);
      F[0] += Vx.x * a + Vy.x * b; F[1] += Vx.y * a + Vy.y * b; this._hold();
    }
    if (this.goal) { const k = 1 - Math.exp(-3.2 * dt); let d = 0; for (let i = 0; i < 3; i++) { const q = this.goal[i] - F[i]; F[i] += q * k; d += Math.abs(q); } if (d < 0.01) this.goal = null; }
    this._wall(); this.base.slerp(this.baseT, 1 - Math.exp(-3.5 * dt));
    // the eye: off the wall, leaning back so that the far edge lies ahead
    this.whole = whole; const lean = this.pitch, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), sp = Math.sin(lean), cp = Math.cos(lean);
    Vz.set(sy * sp, -cy * sp, cp).applyQuaternion(this.base).normalize(); Vy.set(-sy * cp, cy * cp, sp).applyQuaternion(this.base); Vx.crossVectors(Vy, Vz).normalize(); this.quat.setFromRotationMatrix(Mb.makeBasis(Vx, Vy, Vz));
    if (whole > 0) {                                           // from far off: down the middle, a corner of the far edge ahead
      const n = OUT[this.side], az = Math.atan2(-n[1], -n[0]) + 0.7 * whole - this.yaw, el = clamp(0.40 + (this.pitch - AHEAD) * 0.8, -0.9, 0.9), c = Math.cos(el), t = Math.sin(el), x = Math.cos(az), y = Math.sin(az); Vz.set(-x * t, -y * t, -c); Vy.set(x * c, y * c, -t); Vx.crossVectors(Vy, Vz).normalize(); Qa.setFromRotationMatrix(Mb.makeBasis(Vx, Vy, Vz)); this.quat.slerp(Qa, whole); Vz.set(0, 0, 1).applyQuaternion(this.quat);
    }
    const e = this.eye; for (let i = 0; i < 3; i++) e[i] = F[i] + ((i === 2 ? F[2] * 0.7 : 0) - F[i]) * whole + Vz.getComponent(i) * this.Z;
    // the picture is in lattice axes: the field looks at them as they are
    const cam = this.cam, fov = 62 - 21 * whole; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.quaternion.copy(this.quat); cam.position.set(0, 0, 0); cam.updateMatrixWorld(); f.frame.copy(L2S).transpose(); f.pos[0] = e[0]; f.pos[1] = e[1]; f.pos[2] = e[2];
    const nr = f.nearR = clamp(this.Z * 2.4 + 14, 40, 165); f.u.uDimOut.value = smooth(0.5, 2.5, this.age) * (1 - smooth(300, 1500, this.Z)) * (this.can.size ? 1 : 0); const close = 1 - smooth(60, 260, this.Z), fine = this.pipe.h / 360; f.u.uZ.value = this.Z; f.u.uEven.value = 0.85 * close; f.u.uSize.value = 0.5 + 0.7 * close; f.u.uPix.value = this.marks.u.uPix.value = Math.max(1, fine * 0.7); f.u.uRing.value = Math.max(1, fine) / f.u.uPix.value; f.u.uFarPow.value = 1; f.power = 2.0; this.line.material.uniforms.uPow.value = 0.75 / (1 + this.Z / 500); f.hand[0] = 1500 + 2600 * whole; f.hand[1] = 2400 + 3300 * whole; f.thin = 1300 + 500 * whole;
    if (f.near.follow(e, nr, clamp(this.Z * 0.1, 1.2, 6))) this._list(); if (Math.abs(e[0] - this.markAt[0]) + Math.abs(e[1] - this.markAt[1]) > 4000) { this.markAt = e.slice(); this.marks.send(e, this.markN + 1); } this._path(); this._sky(); this._pick(input.pointer, input.only);
    const L = this.pipe.look; L.uExp.value = 1.0; L.uWarp.value = 0; L.uFade.value = 1 - smooth(0, 0.8, this.age); return this.out;
  }
  _list() { const N = this.field.near, a = N.list.n, g = N.flag.array; for (let i = 0; i < N.count; i++) { const q = a[i]; g[i] = (this.can.has(q) ? 1 : 0) | (this.seen.has(q) ? 2 : 0) | (q === this.p ? 4 : 0); } }
  _path() { const a = this.pathGeo.attributes.position, P = this.pathPos, e = this.eye; for (let i = 0; i < this.pathN * 3; i += 3) { a.array[i] = P[i] - e[0]; a.array[i + 1] = P[i + 1] - e[1]; a.array[i + 2] = P[i + 2] - e[2]; } a.needsUpdate = this.pathN > 1; }
  // nothing between the eye and the suns
  _sky() { A.uStarPow.value = 0; A.uBetaR.value.set(0, 0, 0); A.uBetaM.value = 0; A.uSigma.value = 0; A.uMist.value.x = 0; A.uSunDisc.value.set(0, 0, 0); A.uAurora.value = 0; A.uSea.value.x = 0; U.uCloud.value.y = 0; A.uAirTop.value = 1; U.uSunCol.value.set(0, 0, 0); }
  _pick(ptr, only = 0) {
    const o = this.out, c = this.cam, t = Math.tan(c.fov * Math.PI / 360), tx = t * c.aspect, h = A.uRes.value.y, w = A.uRes.value.x, mx = ptr ? ptr[0] * w : w / 2, my = ptr ? ptr[1] * h : h / 2, e = this.eye, m = c.matrixWorld.elements; const px = Math.max(1, h / 360); let best = 0, bd = only ? 1e9 : ptr ? 26 : 60, bx = 0, by = 0;
    const scan = (L, n) => { const pos = L.at, codes = L.n; for (let i = 0; i < n; i++) { if (only && codes[i] !== only) continue; const x = pos[i * 3] - e[0], y = pos[i * 3 + 1] - e[1], z = pos[i * 3 + 2] - e[2], vz = -(x * m[8] + y * m[9] + z * m[10]); if (vz < 0.05) continue; const sx = ((x * m[0] + y * m[1] + z * m[2]) / vz / tx * 0.5 + 0.5) * w, sy = (0.5 - (x * m[4] + y * m[5] + z * m[6]) / vz / t * 0.5) * h, q = codes[i]; let d = Math.hypot(sx - mx, sy - my) / px + vz / this.Z * 2.5; if (d > bd + 9) continue; if (this.can.has(q)) d *= 0.75; if (this.seen.has(q)) d *= 0.85; if (d < bd) { bd = d; best = q; bx = sx / w; by = sy / h; } } };
    if (this.Z < 150) scan(this.field.near.list, this.field.near.count); scan(this.marks.list, this.markN);
    if (best !== o.p) { this._mark(this.markN, best, best ? 8 : 0); this.marks.send(this.markAt, this.markN + 1); o.p = best; if (best) { o.dist = this.dist(best); o.reach = this.reachOf(best); o.reachable = !(this.isHere && best === this.p) && o.dist <= o.reach; o.visited = this.seen.has(best); o.here = this.isHere && best === this.p; o.tier = tierOf(best); o.tone = best > 2 ? toneOf(best) : 0; } else { o.dist = o.reach = o.tier = o.tone = 0; o.reachable = o.visited = o.here = false; } }
    o.x = bx; o.y = by; o.zoom = this.Z; o.whole = this.whole;
  }
  pick() { return this.out; }
  // where a place of the lattice is on the picture, 0..1 from the top left; null behind the eye
  spot(a) { const c = this.cam, t = Math.tan(c.fov * Math.PI / 360), e = this.eye, m = c.matrixWorld.elements, x = a[0] - e[0], y = a[1] - e[1], z = a[2] - e[2], vz = -(x * m[8] + y * m[9] + z * m[10]); return vz < 0.05 ? null : [(x * m[0] + y * m[1] + z * m[2]) / vz / (t * c.aspect) * 0.5 + 0.5, 0.5 - (x * m[4] + y * m[5] + z * m[6]) / vz / t * 0.5]; }
  render() { this.pipe.render(this.scene); }
}
