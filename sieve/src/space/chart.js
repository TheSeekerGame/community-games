// The chart: the ship's window lets go and you hang over the wall among the suns, on its inner side,
// with the bright edge where sight ends ahead. Drawing back, the other walls come in, then the tip
// closes round you and lets you out over it. Same suns, same light as the sky, in the screen's own
// fine pixels.
//
// Going nearer never stops at a page: the wall of suns, one sun with its worlds, one world as a turning globe (dive.js).
// North, the side of the tip, is up all the way. The zoom rests at each of these stops until one asks again.
//
//   const chart = new Chart({ pipe, stars })
//   chart.open({ p, visited: Set | array of suns, path: [p, ...], reachOf(p), dist(p), here,
//                ways: [[a, b, how often]] flown (or path), known(world) -> { step 0..4, real, ground }, hint(p) -> family or null, spots(world) -> [{ dir, k }], now() -> the clock that turns the worlds,
//                depth: 0 suns 1 system 2 globe, body: key of the body (surfaces.js keyOf), seen: [x, y, z] seen from there (system axes), again: go on where one left,
//                sys: the sun one opens at, if not the one one is at; cross: how many meters lie across the height, where the picture takes over from the ground (map.js) })
//        p: the sun you are at. reachOf(p): how far you may fold toward it; dist(p): how far it is
//   each frame instead of the world's own drawing:  const o = chart.update(dt, input); chart.render();
//        input (all optional): { pan: [dx, dy] and turn: [dx, dy] in parts of the picture's height, zoom: + out - in (1 is about a wheel's notch of 100),
//          hold: the same from a key that is held, in seconds of it, pointer: [x, y] 0..1 from the top left or null, near: how many pixels of the page a pointer may miss by }
//        returns the same object every time: { p, body, x, y (0..1), dist, reach, reachable, visited, here, zoom, whole 0..1, tier, tone,   what is chosen, else what is under the pointer
//          over: { p, body, x, y } what is under the pointer,  depth: 0 1 2,  sys: the sun whose system one is in or 0,  k u: how far into it, 0..1,
//          faint: seconds since one asked for ground that is not known,  ground: true once when one goes on into the ground of a known world }
//        p = 0 when nothing is chosen or under the pointer. With pointer null the sun nearest the middle is taken.
//   chart.choose(p, body)   go to it, at the depth one is at;  chart.go(1 | -1): to the next stop, in or out;  chart.next(dx, dy): choose the next thing that way, false if there is none
//   chart.show(p, key, depth)      to any place, known by its key, at a depth;  chart.level(): straight before the wall again
//   chart.only = f(p) or null      the suns it says no to stand back;  chart.lamp: 0..1 the globe lit evenly, its clouds thin
//   chart.crossing(on, [x, y])     on the way to the ground: north goes up, the globe to where its map will lie (0..1 of the picture), the light even;  chart.scale(): meters across the height, in the middle
//   chart.calm              no flights: each step is a short fade
//   chart.learn()           what is known has changed;   chart.wide(x, y): room for a panel, 0..1 of the width at the right and of the height below
//   chart.pick() -> that object;  chart.focus(p) glide there;  chart.zoomTo(units);  chart.close()
import * as THREE from '../three.js';
import { tierOf, DEEPEST } from '../core/numbers.js';
import { seedOf } from '../core/hash.js';
import { LAYER, U } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { clamp, smooth, damp } from '../core/math.js';
import { hex } from '../core/color.js';
import { toneOf } from '../essence/tones.js';
import { sprites, SunList, ADD } from './stars.js';
import { OUT, L2S, sunAt } from './lattice.js';
import { Dive, UNIT, CLOSEST } from './dive.js';
import { keyOf } from './surfaces.js';
import { veilTint } from './veil.js';

export const ZOOM = [7, 1700];                                   // the suns alone; nearer than the first of these it goes on into a system
const LEAN = 0.26, FARUP = 0.8, SIDE = 1.3, REST = 9, MAXP = 1024, MAXM = 8192, AGAIN = 600, FAR = 140, SIGN = { counted: 1, hollow: 2, harsh: 3, living: 4 }, tint = (f) => `vec3(${veilTint({ family: f }).map((v) => (v * 1.5).toFixed(3))})`, WHITE = hex('#D6EDF5'), WARM = hex('#FFB877');
// flags: 1 can be reached, 2 has been visited, 4 you are here, 8 chosen, 16 under the pointer, 32 stands back (a filter), 64 and up the family of its planet, if one knows of it: 1 to 4
// what one knows is warm: a soft light behind the suns one has been to. The sign of a family is a shape: a ring barren, a square on its corner hollow, a triangle harsh, a leaf living
const MARK = {
  PARS_V: 'uniform float uDimOut, uMark, uTime, uZ, uEven, uRing; varying vec4 vRing; varying vec3 vSign;',
  BODY_V: `int fl = int(aFlag + 0.5), fam = fl >> 6; vRing = vec4(0.0); vSign = vec3(0.0); bool can = (fl & 1) > 0, seen = (fl & 2) > 0, here = (fl & 4) > 0, on = (fl & 8) > 0, back = (fl & 32) > 0;
    float near = 1.0 - smoothstep(uNear * 0.8, uNear, d);
    if (uMark > 0.5) { float far = smoothstep(110.0, 320.0, uZ), k = 0.0; b = 0.0; if (here) { ring = (8.0 + 1.2 * sin(uTime * 1.3)) * uRing; vRing = vec4(${WARM.map((v) => v.toFixed(3))}, 1.0); k = 1.0; } else if ((seen || fam > 0) && far < 1.0) { float cl = 1.0 - smoothstep(30.0, 90.0, uZ); ring = (fam > 0 ? 6.4 : 5.0) * uRing; vSign.x = float(fam); vec3 q = fam == 1 ? ${tint('counted')} : fam == 2 ? ${tint('hollow')} : fam == 3 ? ${tint('harsh')} : ${tint('living')}; vRing = seen ? vec4(fam > 0 ? mix(q, vec3(${WARM.map((v) => v.toFixed(3))}), 0.35) : vec3(${WARM.map((v) => v.toFixed(3))}), 0.75 * (1.0 - far)) : vec4(q, 0.6 * cl); k = 0.5; }
      if (seen || here) vSign.y = 1.0 - smoothstep(200.0, 700.0, uZ); if ((fl & 16) > 0) { vSign.x = 0.0; ring = 9.0 * uRing; vRing = vec4(${WHITE.map((v) => v.toFixed(3))}, 0.4); k = 1.0; } if (on) { vSign.x = 0.0; ring = 11.0 * uRing; vRing = vec4(${WHITE.map((v) => v.toFixed(3))}, 0.9); k = 1.0; } vRing.a *= smoothstep(1.2, 5.0, uZ);
      if (k > 0.0) b = 0.02 * smoothstep(1.2, 5.0, uZ); if ((can || seen) && near < 1.0) b += 0.5 * (1.0 - near) / (1.0 + uZ / 160.0); if (vSign.y > 0.0) { b = max(b, 0.02 * smoothstep(1.2, 5.0, uZ)); vSign.y *= smoothstep(1.2, 5.0, uZ); } if (back) { vRing.a *= 0.18; vSign.y *= 0.1; } vSign.z = ring; if (vSign.y > 0.0) ring = max(ring, 24.0 * uRing); }
    else { b = mix(b, (1.1 + 0.8 * float(tier)) * (1.0 - smoothstep(uNear * 0.62, uNear * 0.95, d)), uEven); b *= can || here ? 1.0 + 1.1 * uDimOut : mix(1.0, 0.34, uDimOut); col = mix(col, uTone[n == 2u ? 0 : int(n & 15u) >> 1] * 1.1, 0.7 * uEven); if (back) b *= 0.10; }`,
  PARS_F: 'varying vec4 vRing; varying vec3 vSign; uniform float uRing;',
  BODY_F: `if (vSign.z > 0.0 && vRing.a > 0.0) { float q = r, R0 = vSign.z; vec2 e = vL.xy; int s = int(vSign.x + 0.5); if (s == 1) q = r * 1.12; else if (s == 2) q = (abs(e.x) + abs(e.y)) * 0.82; else if (s == 3) q = max(abs(e.x) * 0.866 + e.y * 0.5, -e.y) * 1.55 + R0 * 0.02; else if (s == 4) q = length(vec2(abs(e.x) + 0.75 * R0, e.y)) - 0.25 * R0;
    c += vRing.rgb * (vRing.a * smoothstep(1.0, 0.15, abs(q - R0) / (s > 0 ? max(1.0, uRing * 0.7) : 1.0))); }
    if (vSign.y > 0.0) c += vec3(${WARM.map((v) => v.toFixed(3))}) * (vSign.y * 0.055 * exp(-h2 / (uRing * uRing) * 0.012) * edge);`,
};
const PATH_VERT = `attribute float aAge; varying float vAge; uniform mat3 uView; uniform vec2 uTan; uniform float uFarZ; void main(){ vec3 v = uView * position; vAge = aAge; gl_Position = vec4(v.xy / uTan, uFarZ * -v.z, -v.z); }`;
const PATH_FRAG = `precision highp float; varying float vAge; uniform vec3 uCol; uniform float uPow; void main(){ gl_FragColor = vec4(uCol * uPow * (0.16 + 0.84 * vAge * vAge), 0.0); }`;
const Vx = new THREE.Vector3(), Vy = new THREE.Vector3(), Vz = new THREE.Vector3(), Mb = new THREE.Matrix4(), Qa = new THREE.Quaternion();

// an eye that looks at the middle from so far round (a) and so high (e)
const from = (Q, a, e) => { const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e); Vx.set(ca, 0, -sa); Vy.set(-sa * se, ce, -ca * se); Vz.set(sa * ce, se, ca * ce); return Q.setFromRotationMatrix(Mb.makeBasis(Vx, Vy, Vz)); };
const wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2), ORIGIN = [0, 0, 0];
export class Chart {
  constructor({ pipe, stars }) {
    this.pipe = pipe; this.stars = stars; this.active = false; this.scene = new THREE.Scene(); this.cam = pipe.camera;
    const f = this.field = stars.field({ near: 60, maxNear: 6144, sprite: { extra: MARK } }); f.frame.identity(); Object.assign(f.u, { uDimOut: { value: 0 }, uMark: { value: 0 }, uZ: { value: 20 }, uEven: { value: 0 }, uRing: { value: 1 }, uCol: { value: new THREE.Vector3(...WHITE) }}); this.scene.add(f.root);
    for (const k of ['uDimOut', 'uMark', 'uZ', 'uEven', 'uRing']) f.near.mesh.material.uniforms[k] = f.u[k];
    const mu = { ...f.u, uMark: { value: 1 }, uSize: { value: 1 }, uPower: { value: 1 }, uPix: { value: 1 } }; this.marks = sprites(stars, MAXM, { shared: mu, extra: MARK }); this.marks.u = mu; this.marks.mesh.renderOrder = -20; this.scene.add(this.marks.mesh);
    const g = this.pathGeo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aAge', new THREE.BufferAttribute(new Float32Array(MAXP), 1)); g.setDrawRange(0, 0);
    this.line = new THREE.LineSegments(g, new THREE.ShaderMaterial({ name: 'path', ...ADD, uniforms: { ...f.u, uPow: { value: 0.8 } }, vertexShader: PATH_VERT, fragmentShader: PATH_FRAG })); this.line.frustumCulled = false; this.line.layers.set(LAYER.FX); this.line.renderOrder = -25; this.scene.add(this.line);
    this.F = [0, 0, 0]; this.Z = 20; this.Zt = 20; this.yaw = 0; this.pitch = 0.5; this.yawT = 0; this.pitchT = 0.5; this.base = new THREE.Quaternion(); this.baseT = new THREE.Quaternion(); this.quat = new THREE.Quaternion(); this.goal = null; this.eye = [0, 0, 0]; this.vel = [0, 0];
    this.wallQ = new THREE.Quaternion(); this.mat = new THREE.Matrix4(); this.qL = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().setFromMatrix3(L2S)); this.qLi = this.qL.clone().invert(); this.dive = new Dive({ pipe, scene: this.scene, stars }); this.farL = new SunList(1024); this.farT = 0; this.wideT = [0, 0]; this.wideA = [0, 0]; this.only = null; this.then = null; this.lamp = this.lampA = 0; this.cross = this.crossT = 0; this.frame = [0, 0]; this.calm = false; this.sel = { p: 0, body: null }; this.free = [0, 0, 0]; this.B = [0, 0, 0]; this.vz = 0; this.markN = 0; this.pathPos = new Float64Array(MAXP * 3); this.pathN = 0; this.can = new Set(); this.seen = new Set();
    this.out = { over: { p: 0, body: null, x: 0, y: 0 }, body: null, depth: 0, sys: 0, k: 0, u: 0, faint: 9, ground: false, p: 0, x: 0, y: 0, dist: 0, reach: 0, reachable: false, visited: false, here: false, zoom: 0, whole: 0, tier: 0, tone: 0 };
  }

  open({ p, sys = p, visited = [], path = [], ways = null, spots = null, reachOf = () => 0, dist = null, here = true, known = () => ({ step: 0, real: false }), hint = null, now = () => performance.now() / 1000, depth = 0, body = null, seen = null, again = false, cross = 0 }) {
    this.active = true; const old = this.left; this.p = p; this.reachOf = reachOf; const h = this.home = sunAt(p); this.dist = dist || ((q) => { const a = sunAt(q, this._t || (this._t = [0, 0, 0])); return Math.hypot(a[0] - h[0], a[1] - h[1], a[2] - h[2]); });
    this.isHere = here; this.seen = new Set(visited); if (here) this.seen.add(p); this.can.clear(); this.hint = hint; this.known = known; this.then = null; this.lamp = this.lampA = 0; this.cross = this.crossT = 0; this.dive.open({ known, hint, now, spots, been: (q) => this.seen.has(q) });
    // what can be reached from here
    const buf = this._buf || (this._buf = new SunList(8192)), n = this.stars.gather(h, 170, buf, true); this.reachMax = 0; for (let i = 0; i < n; i++) { const q = buf.n[i]; if (q === p) continue; const d = this.dist(q); if (d <= reachOf(q)) { this.can.add(q); if (d > this.reachMax) this.reachMax = d; } }
    // marks: where you have been, what is in reach, the nearest first; the last two are for what is chosen and what is under the pointer
    this.markAt = h.slice(); this._marks();
    // the ways one has flown, brighter the oftener
    const P = (ways || path.slice(1).map((q, i) => [path[i], q, 1])).slice(-MAXP / 2); this.pathN = P.length * 2; P.forEach(([a, b, n], i) => { sunAt(a, this.pathPos, i * 6); sunAt(b, this.pathPos, i * 6 + 3); this.pathGeo.attributes.aAge.array.fill(Math.min(1, 0.42 + 0.2 * Math.log2(n)), i * 2, i * 2 + 2); }); this.pathGeo.attributes.aAge.needsUpdate = true; this.pathGeo.setDrawRange(0, this.pathN);
    for (let i = 0; i < 3; i++) { this.F[i] = h[i]; this.B[i] = 0; } this._wall(); this.base.copy(this.baseT); this.sel.p = 0; this.sel.body = null; this.goal = null; this.hop = null; this.cut = null; this.vz = 0; this.vel[0] = this.vel[1] = 0; this.rest = 0; this.yawD = this.elD = 0; this.az = null; this.out.p = this.out.over.p = 0; this.out.body = this.out.over.body = null; this.out.faint = 9;
    this.Z = 1.1; this.Zt = 24; this.yaw = this.yawT = 0; this.pitch = 0.8; this.pitchT = LEAN; this.age = 0; this._turn(0); if (again && old && old.home === p && performance.now() / 1000 - old.t < AGAIN) this._again(old); else if (depth) this._at(sys, body, depth, seen, cross);
    this._fine(true); this.field.near.at[0] = 1e9; return this;
  }
  // straight to a system or a globe. From a little nearer, so that the picture opens
  _at(p, key, depth, seen, cross = 0) {
    const D = this.dive; D.set(p); this.sel.p = p; const b = (key && D.find(key)) || (depth > 1 ? D.main() : null); this.sel.body = b; this._body(); if (depth > 1 && !b) depth = 1; this.Zt = depth > 1 ? D.zg(b) : D.zs; this.Z = this.Zt * (depth > 1 ? 0.8 : 0.55); if (seen && b) { const a = Math.atan2(seen[0], seen[2]); this.elD = Math.asin(clamp(seen[1], -1, 1)) - 0.17; this.side = 1; this.yawD = a - (D.litSide(b) + 0.75); } this.hop = null; this.goal = null; this.vz = 0; sunAt(p, this.F); if (cross && b) { this.Z = this._zOf(b, cross); this.cross = this.crossT = this.lampA = 1; this.age = 1; } this._frame(); this.az = this.azT;
  }
  // from how far one sees so many meters across the height of the picture, in the middle of the globe
  _zOf(b, m) { const D = this.dive; let z = D.zg(b); for (let i = 0; i < 4; i++) { const u = clamp((Math.log(D.zs) - Math.log(z)) / (Math.log(D.zs) - Math.log(D.zg(b))), 0, 1); z = (D.R(b) + m / 2 / Math.tan((62 - 14 * smooth(0.2, 1, u)) * Math.PI / 360)) / UNIT; } return clamp(z, D.zg(b) * CLOSEST / 3.2, D.zs); }
  scale() { const b = this.sel.body, E = this.dive.stage.eye; if (!b) return 0; const x = E[0] - b.pos[0], y = E[1] - b.pos[1], z = E[2] - b.pos[2], d = Math.hypot(x, y, z); return 2 * Math.tan(this.cam.fov * Math.PI / 360) * (d - this.dive.R(b)) * Math.min(1, this.Z * UNIT / d); }
  crossing(on, at) { this.crossT = on ? 1 : 0; if (at) { this.frame[0] = 1 - 2 * at[0]; this.frame[1] = 1 - 2 * at[1]; } }
  // where one has been, what is in reach, what one has heard of; the nearest first. The last two are for what is chosen and what is under the pointer
  _marks() {
    const M = this.marks, p = this.p, near = (L) => [...L].map((q) => [q, this.dist(q)]).sort((a, b) => a[1] - b[1]); let c = 0; const put = (q, f) => { if (c < MAXM - 2) this._mark(c++, q, f | this._more(q)); }; put(p, 4); for (const [q] of near(this.seen)) if (q !== p) put(q, 2 | (this.can.has(q) ? 1 : 0)); for (const [q] of near(this.can)) if (!this.seen.has(q)) put(q, 1);
    for (const [q] of near(this.hint?.all?.() || [])) if (!this.seen.has(q) && !this.can.has(q) && q !== p) put(q, 0); this.markN = c; this._mark(c, this.sel.p, this.sel.p ? 8 : 0); this._mark(c + 1, 0, 0); this._ms = this.sel.p; M.send(this.markAt, c + 2);
  }
  _more(q) { return (this.only && q !== this.p && !this.only(q) ? 32 : 0) | (SIGN[this.hint?.(q)] || 0) << 6; }
  // the filter has changed, or what one has heard of the suns
  again() { this._marks(); this.field.near.at[0] = 1e9; }
  _again(o) { for (const k of ['yaw', 'pitch', 'yawD', 'elD', 'side']) this[k] = o[k]; this.yawT = o.yaw; this.pitchT = o.pitch; for (let i = 0; i < 3; i++) this.F[i] = o.F[i]; this._wall(); this.base.copy(this.baseT); this._turn(0); this.sel.p = o.p; this.Zt = o.Z; this.Z = o.Z * (o.Z < ZOOM[0] ? 0.75 : 0.9); if (o.Z < ZOOM[0] && o.p) { this.dive.set(o.p); this.sel.body = o.key ? this.dive.find(o.key) : null; this._body(); this._frame(); this.az = this.azT; } this.age = 1; }
  _mark(i, q, f) { const L = this.marks.list; L.n[i] = q; L.t[i] = q ? Math.min(15, tierOf(q)) : 0; this.marks.flag.array[i] = f; if (q) sunAt(q, L.at, i * 3); }
  close() { this.active = false; if (this.home) this.left = { t: performance.now() / 1000, home: this.p, p: this.sel.p, key: this.sel.body && keyOf(this.sel.body.world), Z: this.Zt, F: this.F.slice(), yaw: this.yawT, pitch: this.pitchT, yawD: this.yawD, elD: this.elD, side: this.side }; this.dive.set(0); this.pipe.look.uFade.value = 0; this._fine(false); }
  // a finer picture while the chart is open: one pixel for each of the page's, true black, no paper in the light
  _fine(on) {
    const P = this.pipe, L = P.look; if (on && !this.was) { this.was = { lines: P.lines, v: ['uLevels', 'uDither', 'uGrain', 'uBloom'].map((k) => [k, L[k].value]), lift: L.uLift.value.clone() }; const h = P.canvas.parentElement?.clientHeight || innerHeight, r = window.devicePixelRatio || 1; this.lines = P.lines = Math.max(P.lines, h * r / Math.max(1, Math.round(r))); P.flat = true; P.resize(); L.uLevels.value = 255; L.uDither.value = 0.5; L.uGrain.value = 0.004; L.uBloom.value = 0.09; L.uLift.value.set(0.003, 0.004, 0.012); }
    else if (!on && this.was) { const w = this.was; this.was = null; P.flat = false; if (P.lines === this.lines) P.lines = w.lines; P.resize(); for (const [k, v] of w.v) L[k].value = v; L.uLift.value.copy(w.lift); }
  }
  focus(p) { this.goal = sunAt(p); return this; }
  zoomTo(z) { this.Zt = clamp(z, ZOOM[0], ZOOM[1]); return this; }
  wide(x, y = 0) { this.wideT[0] = x; this.wideT[1] = y; }
  level() { this.yawT = 0; this.pitchT = LEAN; this._level(); }
  learn() { this.dive.learn(); if (this.sel.body && !this.dive.has(this.sel.body)) this.sel.body = null; }

  // ---- choosing, and the stops
  get deep() { return this.Zt < ZOOM[0]; }
  get depth() { const D = this.dive; return !this.deep || !D.S ? 0 : this.sel.body && this.Zt < Math.sqrt(D.zs * D.zg(this.sel.body)) ? 2 : 1; }
  // anywhere, in one go. Far off it is a short fade instead of a flight
  show(p, key = null, depth = this.depth) {
    const S = this.sel, D = this.dive, deep = this.deep, old = this.goal || this.F, a = sunAt(p, this.free), far = Math.hypot(a[0] - old[0], a[1] - old[1], a[2] - old[2]) > FAR, jump = far || this.calm; this.rest = 0;
    if (!depth) { if (jump && (far || deep)) this._cutTo(() => { this.Z = this.Zt = deep ? 24 : this.Zt; D.set(0); S.p = p; S.body = null; this.then = key; sunAt(p, this.F); this.goal = null; this.vz = 0; this._level(); }); else { if (deep) this.Zt = 24; S.body = null; S.p = p; this.then = key; this.focus(p); } return this; }
    const go = (cut) => { S.p = p; this.then = key; if (D.p !== p || cut) this._enter(); const b = S.body, z = depth > 1 && b ? D.zg(b) : D.zs; this.Zt = z; if (cut) { this.Z = z; sunAt(p, this.F); this.vz = 0; this.goal = null; this.hop = null; this._level(); } else this.focus(p); };
    if (deep && D.p === p) { const b = key ? D.find(key) : null; this.choose(p, b); if (depth > 1 && b && this.depth < 2) this._to(D.zg(b)); return this; } if (jump) this._cutTo(() => go(true)); else if (deep) { this.choose(p); this.then = key; } else go(false); return this;
  }
  // into the system of the chosen sun, to the world one had in mind, if any
  _enter() { const S = this.sel; this.dive.set(S.p); S.body = (this.then && this.dive.find(this.then)) || null; this._body(); }
  choose(p, body = null) {
    if (p !== this.sel.p || body) this.then = null;
    const S = this.sel, D = this.dive; if (!p) { S.p = 0; S.body = null; return this; } if (!this.deep) { S.p = p; S.body = null; this.focus(p); return this; }
    if (p !== S.p) { if (this.calm) this._cutTo(() => { D.set(p); S.p = p; S.body = null; sunAt(p, this.F); this._body(); this.Z = this.Zt = D.zs; this._level(); }); else { const f = this._F(); this.hop = { t: 0, long: 1.5, from: f.slice(), far: 0, p, out: S.p }; for (let i = 0; i < 3; i++) this.F[i] = f[i]; S.p = p; S.body = null; this.B[0] = this.B[1] = this.B[2] = 0; const a = sunAt(p, this.free); this.hop.far = Math.hypot(a[0] - f[0], a[1] - f[1], a[2] - f[2]); this.Zt = D.zs; this._level(); } return this; }
    if (body !== S.body && (!body || D.has(body))) {
      const was = this.depth, r = S.body && D.zg(S.body); if (this.calm && was === 2) { this._cutTo(() => { S.body = body; this._body(); this.Z = this.Zt = body ? D.zg(body) : D.zs; this._level(); }); return this; }
      const f = this._F().slice(); S.body = body; if (was === 2) { this.Zt = body ? this.Zt * D.zg(body) / r : D.zs; const g = this.B, q = body ? body.pos : ORIGIN; this.hop = { t: 0, long: 0.95, from: f, far: Math.hypot(q[0] - g[0], q[1] - g[1], q[2] - g[2]) / UNIT, p: 0, out: 0 }; this._level(); } this._body();
    } return this;
  }
  _body() { const b = this.sel.body, B = this.B; for (let i = 0; i < 3; i++) B[i] = b ? b.pos[i] : 0; if (b) { const L = this.dive.litSide(b), a = this.az ?? this._az0(); this.side = Math.abs(wrap(L + 0.75 - a)) < Math.abs(wrap(L - 0.75 - a)) ? 1 : -1; } }
  _level() { this.yawD = this.elD = 0; }
  // the next stop inward (1) or outward (-1). A sun or world that nobody has chosen yet is the one nearest to the middle
  go(d) {
    const D = this.dive, S = this.sel, at = this.depth; this.rest = 0; if (d < 0) { if (at === 0) return false; this._to(at === 2 ? D.zs : 24); return true; }
    if (at === 0) { if (!S.p) S.p = this.out.over.p || this._middle(); if (!S.p) return false; this.focus(S.p); this._enter(); this._to(D.zs); return true; }
    if (at === 1) { if (!S.body) { S.body = (this.pointed && this.out.over.body) || D.main(); this._body(); } if (!S.body) return false; this._to(D.zg(S.body)); return true; }
    this._deeper(); return false;
  }
  _to(z) { if (!this.calm) { this.Zt = z; return; } this._cutTo(() => { this.Zt = this.Z = z; if (z < ZOOM[0]) { if (this.sel.p) sunAt(this.sel.p, this.F); } this.goal = null; this.vz = 0; }); }
  _cutTo(f) { if (this.cut && !this.cut.done) this.cut.f(); this.cut = { t: 0, f, done: false }; }
  _deeper() { const b = this.sel.body; if (!b) return; if (this.dive.has(b)?.ground) this.out.ground = true; else if (this.out.faint > 1) this.out.faint = 0; }
  _middle() { const L = this.field.near.list, n = this.field.near.count, F = this.F; let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { const x = L.at[i * 3] - F[0], y = L.at[i * 3 + 1] - F[1], z = L.at[i * 3 + 2] - F[2], d = x * x + y * y + z * z; if (d < bd) { bd = d; best = L.n[i]; } } return best; }
  // the wheel by notches, or a key that is held. At a stop it waits: another notch, or a moment, goes on
  _zoom(dt, notch, hold) {
    const by = notch || hold; if (!by || this.cut) return;
    const D = this.dive, S = this.sel, d = Math.sign(by), Z = this.Zt; if (this.calm && (this.deep || (d < 0 && Z <= REST * 1.001))) { this.wait = (this.wait || 0) + Math.abs(notch) * 0.5 + (hold ? dt : 0); if (this.wait > 0.45 && !this.cut) { this.wait = 0; this.go(-d); } return; }
    // at a stop
    if (this.rest > 0 && d === this.way) { if (Math.abs(this.vz) > 2) return; this.rest -= hold ? dt * 14 : Math.abs(notch); if (this.rest > 0) return; } this.rest = 0; this.way = d;
    const quick = 1 + 2.5 * smooth(70, 18, Z), a = Math.log(Z); let b = a + by * 0.22 * quick * (hold ? 1.18 : 1); const over = this.out.over;
    if (d < 0 && Z > ZOOM[0]) { const p = S.p || over.p; if (p) { const T = sunAt(p, this.free), r = 1 - Math.exp((b - a) * 1.0), F = this.F; if (!S.p) for (let i = 0; i < 3; i++) F[i] += (T[i] - F[i]) * r; } }
    // through the gate: whoever goes nearer than the suns goes to one of them
    if (d < 0 && b < Math.log(ZOOM[0])) { if (!S.p) { S.p = over.p || this._middle(); if (!S.p) { this.Zt = ZOOM[0]; return; } this.focus(S.p); } if (D.p !== S.p && !this.hop) this._enter(); }
    if (D.S && Math.exp(a) < ZOOM[0] && d < 0 && !S.body && b < Math.log(D.zs) - 1e-6) { S.body = (this.pointed && over.body) || (a <= Math.log(D.zs) + 0.01 ? D.main() : null); this._body(); }
    const L = this._stops || (this._stops = [0, 0, 0]); L[0] = REST; L[1] = D.S || S.p ? D.zs : 0; L[2] = S.body ? D.zg(S.body) : 0; for (const z of L) { if (!z) continue; const l = Math.log(z); if ((d < 0 && a > l + 1e-6 && b <= l) || (d > 0 && a < l - 1e-6 && b >= l)) { b = l; this.rest = 2; break; } }
    const least = S.body ? L[2] * CLOSEST / 3.2 : L[1] ? L[1] * 0.35 : ZOOM[0]; if (d < 0 && a <= Math.log(least) + 0.02 && S.body && Math.abs(this.vz) < 0.4) { this.deeper = (this.deeper || 0) + Math.abs(notch) + (hold ? dt * 3 : 0); if (this.deeper > 1) { this.deeper = 0; this._deeper(); } } else this.deeper = 0;
    this.Zt = clamp(Math.exp(b), least, ZOOM[1]);
  }
  // the next thing in a direction of the picture: a world, and only where there is none a near star; or among the suns the next one worth it. Nothing
  // straight that way: whatever lies at all on that side. Near a sun it then goes on round its worlds, so that each can be reached
  next(dx, dy) {
    const o = this.out, x0 = this.sel.body || this.sel.p ? o.x : 0.5, y0 = this.sel.body || this.sel.p ? o.y : 0.5, as = this.cam.aspect; let best = null, bd = 1e9, side = null, sd = 1e9; const one = (p, body, a, far = 1) => { if (!a || (p === this.sel.p && body === this.sel.body)) return; const x = (a[0] - x0) * as, y = a[1] - y0, l = Math.hypot(x, y), c = (x * dx + y * dy) / (l || 1); if (c < 0.05 || l < 0.004) return; if (!body && this.only && !this.only(p)) return; const d = l * (2.2 - c * 1.2) * far; if (c < 0.5) { if (d < sd) { sd = d; side = [p, body]; } } else if (d < bd) { bd = d; best = [p, body]; } };
    if (this.depth) { for (const { body } of this.dive.shown) one(this.dive.p, body, this.place(body)); if (this.depth === 1) for (const x of this.dive.near5) one(x.p, null, this.spot(x.at), 50); } else { const L = this.field.near.list, e = [0, 0, 0]; for (let i = 0; i < this.field.near.count; i++) { for (let j = 0; j < 3; j++) e[j] = L.at[i * 3 + j]; const a = this.spot(e); if (a && a[0] > 0 && a[0] < 1 && a[1] > 0 && a[1] < 1) one(L.n[i], null, a); } }
    if (this.depth && !best?.[1] && !side?.[1]) { const L = this.dive.shown, i = L.findIndex((x) => x.body === this.sel.body), n = L.length; if (n > 1 || (n && i < 0)) best = [this.dive.p, L[i < 0 ? 0 : (i + (dx + dy > 0 ? 1 : -1) + n) % n].body]; } else if (this.depth && !best?.[1]) best = side;
    best ||= side; if (best) this.choose(...best); return !!best;
  }

  // the lie of the wall under the focus: right, up (to the tip), in (to the eye)
  _wall() {
    const F = this.F, x = Math.abs(F[0]), y = Math.abs(F[1]), s = this.side0 = x >= y ? (F[0] >= 0 ? 0 : 2) : F[1] >= 0 ? 1 : 3, n = OUT[s]; Vz.set(-n[0], -n[1], -n[2]); Vy.set(-n[0] * 0.5, -n[1] * 0.5, -1).normalize(); Vy.addScaledVector(Vz, -Vy.dot(Vz)).normalize(); Vx.crossVectors(Vy, Vz); this.baseT.setFromRotationMatrix(Mb.makeBasis(Vx, Vy, Vz)); return s;
  }
  // keep the focus on the pyramid
  _hold() { const F = this.F, most = DEEPEST / 2 - 2e4, m = Math.max(Math.abs(F[0]), Math.abs(F[1])) || 1; if (m > most) { F[0] *= most / m; F[1] *= most / m; } F[2] = 2 * Math.max(0.5, Math.min(m, most)); }

  // where one looks at, lattice: the sun, and from the system on more and more the world one has chosen
  _F() { const D = this.dive, S = this.sel, F = this.F, o = this._fo || (this._fo = [0, 0, 0]); let r = 0; if (this.Z < ZOOM[0] && S.body && D.S) r = 1 - Math.min(1, this.Z / D.zs) * (1 - smooth(0, 1, this.u)); const B = this.B, k = r / UNIT; o[0] = F[0] + B[0] * k; o[1] = F[1] + B[2] * k; o[2] = F[2] - B[1] * k; const h = this.hop; if (h) { const q = h.e; for (let i = 0; i < 3; i++) o[i] = h.from[i] + (o[i] - h.from[i]) * q; } return o; }
  // which way one looks at the suns: off the wall and a little from above; from far off all four walls from the side, the tip up
  _turn(whole) {
    const Q = this.quat; from(Q, this.yaw, this.pitch).premultiply(this.base);
    if (whole > 0) { const n = OUT[this.side0], az = Math.atan2(-n[1], -n[0]) + 0.62 * whole - this.yaw, el = clamp(this.pitch - LEAN + FARUP, -1.4, 1.4), c = Math.cos(el), t = Math.sin(el), x = Math.cos(az), y = Math.sin(az); Vz.set(x * c, y * c, -t); Vy.set(-x * t, -y * t, -c); Vx.crossVectors(Vy, Vz).normalize(); Qa.setFromRotationMatrix(Mb.makeBasis(Vx, Vy, Vz)); Q.slerp(Qa, whole); }
    this.wallQ.copy(Q);
  }
  // the way one looks at the suns, carried over to a system: the same side stays to the right
  _az0() { Vx.set(1, 0, 0).applyQuaternion(this.wallQ).applyQuaternion(this.qL); if (Math.hypot(Vx.x, Vx.z) < 0.25) { Vz.set(0, 0, 1).applyQuaternion(this.wallQ).applyQuaternion(this.qL); return Math.atan2(Vz.x, Vz.z); } return Math.atan2(-Vx.z, Vx.x); }
  // how deep one is, and from which side: k into the system, u on to the globe
  _frame() {
    const D = this.dive, b = this.sel.body, l = Math.log(this.Z); this.k = D.S ? smooth(Math.log(ZOOM[0]), Math.log(D.zs * 1.25), l) : 0; this.u = D.S && b ? clamp((Math.log(D.zs) - l) / (Math.log(D.zs) - Math.log(D.zg(b))), 0, 1) : 0; const s = smooth(0.1, 0.95, this.u);
    if (this.Z >= ZOOM[0] || this.az0 === undefined) this.az0 = this._az0(); const a0 = this.az0, a1 = b ? D.litSide(b) + 0.75 * (this.side || 1) : a0; this.azT = a0 + wrap(a1 - a0) * s + this.yawD; this.el = clamp(0.62 + (0.17 - 0.62) * s + this.elD, -1.5, 1.5);
  }

  update(dt, input = {}) {
    const f = this.field, D = this.dive, F = this.F, S = this.sel; this.age += dt; this.out.faint += dt; if (this.age > 0.25) this._zoom(dt, input.zoom || 0, input.hold || 0);
    if (input.turn) { if (this.deep) { this.yawD -= input.turn[0] * 2.6; this.elD = clamp(this.el + input.turn[1] * 2.2, -1.5, 1.5) - (this.el - this.elD); } else { this.yawT -= input.turn[0] * 2.4; this.pitchT = clamp(this.pitchT + input.turn[1] * 2.0, -1.45, 1.45); } }
    if (this.cut) { const c = this.cut; c.t += dt; if (!c.done && c.t > 0.16) { c.done = true; c.f(); this.az = null; } if (c.t > 0.36) this.cut = null; }
    // nearer and further: a weight that is pushed and comes to rest, so that no stop is a jolt
    const Z0 = this.Z, first = this.age < 3 && !this.deep && Z0 < this.Zt, most = first ? 1.2 + 2 * smooth(0, 1.6, this.age) : 4.7, l0 = Math.log(Z0), want = clamp((Math.log(this.Zt) - l0) * 5, -most, most); this.vz += (want - this.vz) * (1 - Math.exp(-16 * dt)); if (this.calm && this.deep) { this.vz = 0; this.Z = this.Zt; } else this.Z = Math.exp(l0 + this.vz * dt);
    this.yaw = damp(this.yaw, this.yawT, 7, dt); this.pitch = damp(this.pitch, this.pitchT, this.age < 3 ? 1.6 : 7, dt);
    const whole = smooth(0.35 * F[2], 1.3 * F[2] + 300, this.Z);
    // pan along the wall, with a little weight
    if (input.pan && !this.deep) { this.goal = null; this.vel[0] = -input.pan[0] / Math.max(dt, 1e-3); this.vel[1] = input.pan[1] / Math.max(dt, 1e-3); } else { const q = Math.exp(-6 * dt); this.vel[0] *= q; this.vel[1] *= q; }
    if (!this.deep && Math.abs(this.vel[0]) + Math.abs(this.vel[1]) > 1e-4) {
      const w = this.Z * 0.93 * dt * (1 - whole), a = this.vel[0] * w, b = this.vel[1] * w; Vx.set(1, 0, 0).applyQuaternion(this.base); Vy.set(0, 1, 0).applyQuaternion(this.base);
      F[0] += Vx.x * a + Vy.x * b; F[1] += Vx.y * a + Vy.y * b; this._hold();
    }
    if (this.deep && S.p) { sunAt(S.p, this.goal || (this.goal = [0, 0, 0])); const r = Math.min(1, Math.pow(this.Z / Z0, 1.4)) * Math.exp(-3.2 * dt); if (!this.hop) for (let i = 0; i < 3; i++) F[i] = this.goal[i] + (F[i] - this.goal[i]) * r; }
    else if (this.goal) { const k = 1 - Math.exp(-3.2 * dt); let d = 0; for (let i = 0; i < 3; i++) { const q = this.goal[i] - F[i]; F[i] += q * k; d += Math.abs(q); } if (d < 0.01) this.goal = null; }
    if (!this.deep && !this.cut && D.S && this.Z > ZOOM[0]) { D.set(0); S.body = null; this._level(); }
    const h = this.hop; let bump = 0; if (h) { h.t += dt / h.long; const t = Math.min(1, h.t); h.e = t * t * t * (t * (t * 6 - 15) + 10); if (h.p) { if (h.e > 0.5 && D.p !== h.p) { this._enter(); this.Zt = D.zs; } sunAt(h.p, F); } bump = Math.sin(Math.PI * h.e) * h.far * 0.42; if (t >= 1) this.hop = null; }
    this._wall(); this.base.slerp(this.baseT, 1 - Math.exp(-3.5 * dt));
    this.whole = whole; this._turn(whole); if (whole < 0.05) this.yawT = clamp(wrap(this.yawT), -SIDE, SIDE);
    this._frame();
    if (this.k > 0) {                                          // near a sun: from above the plane of its worlds, north up
      this.az = this.az === null ? this.azT : this.az + wrap(this.azT - this.az) * (1 - Math.exp(-9 * dt)); from(Qa, this.az, this.el).premultiply(this.qLi); this.quat.slerp(Qa, this.k);
    } else this.az = null; this.cross = this.calm ? this.crossT : clamp(this.cross + Math.sign(this.crossT - this.cross) * dt / 0.4, Math.min(this.cross, this.crossT), Math.max(this.cross, this.crossT)); const x01 = smooth(0, 1, this.cross); this.lampA = damp(this.lampA, Math.max(this.lamp, this.crossT), 8, dt);
    if (x01 > 0 && S.body && this.k > 0) { const a = S.body.world.axis; Vx.set(1, 0, 0).applyQuaternion(this.quat); Vy.set(0, 1, 0).applyQuaternion(this.quat); this.quat.multiply(Qa.setFromAxisAngle(Vz.set(0, 0, 1), -Math.atan2(Vx.x * a[0] + Vx.y * a[2] - Vx.z * a[1], Vy.x * a[0] + Vy.y * a[2] - Vy.z * a[1]) * x01)); }
    Vz.set(0, 0, 1).applyQuaternion(this.quat);
    const e = this.eye, z = this.Z + bump, C = this._F(), cam = this.cam, fov = 62 - 21 * whole - 14 * smooth(0.2, 1, this.u); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    for (let i = 0; i < 3; i++) e[i] = C[i] + ((i === 2 ? F[2] * 0.7 : 0) - F[i]) * whole + Vz.getComponent(i) * z;
    // room at the side for the panel, once there is something for it to tell
    const W = this.wideA, t = Math.tan(cam.fov * Math.PI / 360) * z; for (let i = 0; i < 2; i++) W[i] = this.age < 0.05 ? this.wideT[i] * this.k : damp(W[i], this.wideT[i] * this.k, 9, dt); const wx = W[0] + (this.frame[0] - W[0]) * x01, wy = W[1] + (this.frame[1] - W[1]) * x01; if (Math.abs(wx) + Math.abs(wy) > 1e-4) { Vx.set(wx * t * cam.aspect, -wy * t, 0).applyQuaternion(this.quat); e[0] += Vx.x; e[1] += Vx.y; e[2] += Vx.z; }
    // the scene has the axes of a system, the suns are turned to it
    cam.quaternion.multiplyQuaternions(this.qL, this.quat); this.mat.makeRotationFromQuaternion(this.quat); cam.position.set(0, 0, 0); cam.updateMatrixWorld(); f.frame.identity(); f.pos[0] = e[0]; f.pos[1] = e[1]; f.pos[2] = e[2];
    const nr = f.nearR = clamp(this.Z * 2.4 + 14, 40, 165); f.u.uDimOut.value = smooth(0.5, 2.5, this.age) * (1 - smooth(300, 1500, this.Z)) * (this.can.size ? 1 : 0); const close = 1 - smooth(60, 260, this.Z), fine = this.pipe.h / 360; f.u.uZ.value = z; f.u.uEven.value = 0.85 * close; f.u.uSize.value = 0.5 + 0.7 * close; f.u.uPix.value = this.marks.u.uPix.value = Math.max(1, fine * 0.7); f.u.uRing.value = Math.max(1, fine) / f.u.uPix.value; f.u.uFarPow.value = (1 - 0.9 * this.k) * (this.only?.near ? 0.4 : 1); f.u.uWallPow.value = (this.wallPow ??= f.u.uWallPow.value) * (1 - this.k); f.power = 2.0 - 1.25 * this.k; this.line.material.uniforms.uPow.value = 0.75 / (1 + this.Z / 500) * (1 - 0.8 * this.k); f.hand[0] = 1500 + 2600 * whole; f.hand[1] = 2400 + 3300 * whole; f.thin = 1300 + 500 * whole;
    if (f.near.follow(e, nr, clamp(this.Z * 0.1, 1.2, 6))) this._list(); if (Math.abs(e[0] - this.markAt[0]) + Math.abs(e[1] - this.markAt[1]) > 4000) { this.markAt = e.slice(); this.marks.send(e, this.markN + 2); } this._path(); this._sky();
    D.still = Math.abs(this.vz) < 0.3 && !this.hop; if (D.S) { const q = D.at, far = Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]); f.u.uSkip.value = far * UNIT < D.S.sun.radius * 330 ? seedOf(D.p) | 0 : 0; D.update(dt, { eye: e, chosen: S.body, k: Math.max(this.k, 0.01), u: this.u, lamp: this.lampA }); } else { f.u.uSkip.value = 0; D.view.root.visible = false; }
    this.pointed = !!input.pointer; this._pick(input.pointer, input.near || 26);
    const L = this.pipe.look; L.uExp.value = 1.0; L.uWarp.value = 0; const cut = this.cut ? 1 - Math.abs(clamp((this.cut.t - 0.16) / (this.cut.t < 0.16 ? 0.16 : 0.2), -1, 1)) : 0; L.uFade.value = Math.max(1 - smooth(0, 0.8, this.age + 0.12 * this.depth), cut); return this.out;
  }
  _list() { const N = this.field.near, a = N.list.n, g = N.flag.array; for (let i = 0; i < N.count; i++) { const q = a[i]; g[i] = (this.can.has(q) ? 1 : 0) | (this.seen.has(q) ? 2 : 0) | (q === this.p ? 4 : 0) | (this.only && q !== this.p && q !== this.sel.p && !this.only(q) ? 32 : 0); } }
  _path() { const a = this.pathGeo.attributes.position, P = this.pathPos, e = this.eye; for (let i = 0; i < this.pathN * 3; i += 3) { a.array[i] = P[i] - e[0]; a.array[i + 1] = P[i + 1] - e[1]; a.array[i + 2] = P[i + 2] - e[2]; } a.needsUpdate = this.pathN > 1; }
  // nothing between the eye and the suns
  _sky() { A.uStarPow.value = 0; A.uBetaR.value.set(0, 0, 0); A.uBetaM.value = 0; A.uSigma.value = 0; A.uMist.value.x = 0; A.uSunDisc.value.set(0, 0, 0); A.uAurora.value = 0; A.uSea.value.x = 0; U.uCloud.value.y = 0; A.uAirTop.value = 1; U.uSunCol.value.set(0, 0, 0); }
  // the nearest thing to the pointer that lies within `most` pixels of the page. What one knows counts as nearer
  _pick(ptr, most) {
    const o = this.out, c = this.cam, D = this.dive, S = this.sel, t = Math.tan(c.fov * Math.PI / 360), tx = t * c.aspect, h = A.uRes.value.y, w = A.uRes.value.x, mx = ptr ? ptr[0] * w : w / 2, my = ptr ? ptr[1] * h : h / 2, e = this.eye, m = this.mat.elements, px = h / (this.pipe.canvas.clientHeight || h), depth = this.depth, V = o.over, was = V.p, wasB = V.body; let best = 0, body = null, bd = ptr ? most : 60, bx = 0, by = 0;
    const star = (q, x, y, z, k) => { x -= e[0]; y -= e[1]; z -= e[2]; const vz = -(x * m[8] + y * m[9] + z * m[10]); if (vz < 1e-7) return; const sx = ((x * m[0] + y * m[1] + z * m[2]) / vz / tx * 0.5 + 0.5) * w, sy = (0.5 - (x * m[4] + y * m[5] + z * m[6]) / vz / t * 0.5) * h; let d = Math.hypot(sx - mx, sy - my) / px; if (d > most && ptr) return; if (this.seen.has(q)) d -= 10; else if (this.can.has(q)) d -= 4; d += k; if (d < bd) { bd = d; best = q; body = null; bx = sx / w; by = sy / h; } };
    if (!D.S) {
      const N = this.field.near, near = N.list, M = this.marks.list; for (let i = 0; i < N.count; i++) star(near.n[i], near.at[i * 3], near.at[i * 3 + 1], near.at[i * 3 + 2], 0); for (let i = 0; i < this.markN; i++) star(M.n[i], M.at[i * 3], M.at[i * 3 + 1], M.at[i * 3 + 2], 0);
      if (ptr && this.Z > 60) { this._distant((mx / w * 2 - 1) * tx, (1 - my / h * 2) * t, most * px * 2 * t / h); const L = this.farL; for (let i = 0; i < L.c; i++) star(L.n[i], L.at[i * 3], L.at[i * 3 + 1], L.at[i * 3 + 2], -Math.min(6, L.t[i]) * 1.5); }      // the great ones are what one sees from there
    } else {
      for (const { body: b } of D.shown) { const a = this.place(b); if (!a) continue; const d = Math.hypot(a[0] * w - mx, a[1] * h - my) / px, r = a[2] * h / px, q = d < r ? -12 + d / r * 2 : d - r - 8; if (q < bd) { bd = q; best = D.p; body = b; bx = a[0]; by = a[1]; } }
      if (this.u < 0.5) { for (const x of D.near5) star(x.p, x.at[0], x.at[1], x.at[2], 0); star(D.p, D.at[0], D.at[1], D.at[2], 0); }
    }
    V.p = best; V.body = body; V.x = bx; V.y = by; const P = S.p || best, B = S.p ? S.body : body; if (S.p) { const a = B ? this.place(B) : this.spot(sunAt(S.p, this.free)); if (a) { bx = a[0]; by = a[1]; } }
    if (P !== o.p) { o.p = P; if (P) { o.dist = this.dist(P); o.reach = this.reachOf(P); o.reachable = !(this.isHere && P === this.p) && o.dist <= o.reach; o.visited = this.seen.has(P); o.here = this.isHere && P === this.p; o.tier = tierOf(P); o.tone = P > 2 ? toneOf(P) : 0; } else { o.dist = o.reach = o.tier = o.tone = 0; o.reachable = o.visited = o.here = false; } }
    if (S.p !== this._ms || was !== best) { this._ms = S.p; this._mark(this.markN, S.p, S.p ? 8 : 0); this._mark(this.markN + 1, best === S.p || body ? 0 : best, 16); this.marks.send(this.markAt, this.markN + 2); }
    o.body = B; o.x = bx; o.y = by; o.zoom = this.Z; o.whole = this.whole; o.depth = depth; o.sys = D.p; o.k = this.k; o.u = this.u; void wasB;
  }
  // suns far off, about where the pointer meets the walls. Looked for a few times a second
  _distant(x, y, a) {
    const n = ++this.farT; if (n % 5) return; const m = this.mat.elements, e = this.eye, d = [m[0] * x + m[4] * y - m[8], m[1] * x + m[5] * y - m[9], m[2] * x + m[6] * y - m[10]], l = Math.hypot(...d), L = this.farL; for (let i = 0; i < 3; i++) d[i] /= l; L.c = 0; let best = 0;
    for (let s = 0; s < 4; s++) { const i = s & 1, k = s < 2 ? 1 : -1, q = k * d[i] - d[2] / 2; if (Math.abs(q) < 1e-6) continue; const t = -(k * e[i] - e[2] / 2) / q; if (t < 20 || (best && t > best)) continue; const z = e[2] + d[2] * t; if (z < 2 || t > 6000 || Math.abs(e[1 - i] + d[1 - i] * t) > z / 2) continue; best = t; }
    if (!best) return; const q = this._dq || (this._dq = [0, 0, 0]); for (let i = 0; i < 3; i++) q[i] = e[i] + d[i] * best; const r = clamp(best * a * 1.2, 5, 34); this.stars.gather(q, r, L); if (L.wants) this.stars.far.wish(q, r);
  }
  pick() { return this.out; }
  // where a place of the lattice is on the picture, 0..1 from the top left; null behind the eye. Off the picture: spot(a, true) gives the way to it, from the middle
  spot(a, way = false) { const c = this.cam, t = Math.tan(c.fov * Math.PI / 360), e = this.eye, m = this.mat.elements, x = a[0] - e[0], y = a[1] - e[1], z = a[2] - e[2], vz = -(x * m[8] + y * m[9] + z * m[10]), X = x * m[0] + y * m[1] + z * m[2], Y = x * m[4] + y * m[5] + z * m[6]; if (way) { const l = Math.hypot(X, Y) || 1; return [X / l, -Y / l]; } return vz < 1e-7 ? null : [X / vz / (t * c.aspect) * 0.5 + 0.5, 0.5 - Y / vz / t * 0.5]; }
  // where a body of the system is, and how large: [x, y, radius in parts of the height]
  place(b) { const D = this.dive; if (!D.S) return null; const q = this._pq || (this._pq = [0, 0, 0]), p = b.pos; q[0] = D.at[0] + p[0] / UNIT; q[1] = D.at[1] + p[2] / UNIT; q[2] = D.at[2] - p[1] / UNIT; const s = this.spot(q); if (!s) return null; const e = this.eye, d = Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]); s[2] = D.R(b) * D.f.swell / UNIT / d / Math.tan(this.cam.fov * Math.PI / 360) / 2; return s; }
  // where a place on it is, by its direction in the axes of the system; null on the far side
  onGlobe(b, d) { const D = this.dive, E = D.stage.eye, R = D.R(b), p = b.pos, x = p[0] + d[0] * R, y = p[1] + d[1] * R, z = p[2] + d[2] * R; if ((E[0] - x) * d[0] + (E[1] - y) * d[1] + (E[2] - z) * d[2] < R * 0.06) return null; const q = this._pq || (this._pq = [0, 0, 0]); q[0] = D.at[0] + x / UNIT; q[1] = D.at[1] + z / UNIT; q[2] = D.at[2] - y / UNIT; return this.spot(q); }
  // the ground in the middle of the globe, in the body's own frame, for the map of it
  under() { const b = this.sel.body; if (!b) return null; const E = this.dive.stage.eye, x = E[0] - b.pos[0], y = E[1] - b.pos[1], z = E[2] - b.pos[2], l = Math.hypot(x, y, z); return this.dive.under(b, [x / l, y / l, z / l]); }
  render() { this.pipe.render(this.scene); }
}
