// The three artefacts that hang in the black inside of the pyramid. Their bodies come from artefact-shapes.js by way of a
// worker; here they are hung up, turned, lit and drawn: near by as they are, from afar as a small picture of themselves
// that is taken anew whenever it would look different (so far ones cost two triangles and do not shimmer).
// Seen from inside a system they are painted into the cube of the night, sky.js.
//
//   const a = new Artefacts({ stage, renderer })
//   a.set([{ id, kind, seed, at: [x, y, z] lattice units, r, color: [r, g, b] linear or null, heat: 0..1 }])   cheap to call again
//   a.update(dt, t, { on, pos, light })   each frame; on: between suns, pos: where (lattice units, doubles)
//   a.paint(renderer, target, face, camera, pos)   one side of the cube of a sky; a.version goes up when a sky should be painted over
//   a.near(pos) -> { id, d } the nearest one and how far its surface is, lattice units (the same object each time), or null
//
// Depth: they are drawn where they really are (2e7 m to a unit), so the ship and the worlds of a sun near by are always before them.
import * as THREE from '../three.js';
import { U, NOISE_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { hash2, unit } from '../core/hash.js';
import { clamp } from '../core/math.js';
import { latticeToScene, L2S } from './lattice.js';
import { KINDS, PARTS, SPREAD, BOX, ROOM } from './artefact-shapes.js';
export { KINDS };

const UNIT = 2e7, NEAR = 2.5, FAR = 6, PALE = [0.62, 0.66, 0.74], ROUND = 2600, TILE = 256;      // whole detail nearer than NEAR radii; a picture of it past FAR; seconds to a turn
const kindOf = (k) => KINDS[k] || k, V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });

const VERT = /* glsl */`
attribute vec4 aPos, nor, vis, seam; uniform mat3 uTurn; uniform vec3 uOff; uniform vec2 uDepth; uniform float uR, uBeat; uniform vec4 uPart[${PARTS * 2}];
varying vec3 vP, vN, vD; varying vec4 vS, vV; varying float vCore;
vec3 about(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void main(){
  vec3 p = aPos.xyz * ${SPREAD.toFixed(1)}, n = nor.xyz; int i = int(aPos.w * 32767.0 / 256.0 + 0.5); vP = p * uR;
  if (i > 0) { vec4 a = uPart[i * 2], b = uPart[i * 2 + 1]; float w = uBeat * (0.05 + 0.05 * b.w) + b.w * 40.0, l = length(b.xyz); vec3 k = normalize(b.yzx + vec3(0.01, 0.02, 0.03)); float g = a.w * (0.8 + 0.5 * sin(w * 0.7)); p = a.xyz + about(p - a.xyz, k, g) + b.xyz * (1.0 + 0.16 * sin(w)); n = about(n, k, g); }
  p *= 1.0 + 0.006 * sin(uBeat * 0.23 + dot(p, vec3(2.1, 1.7, 2.6)));      // it breathes, hardly
  vN = n; vS = seam * (0.25 * uR); vV = vis; vCore = nor.w; vec3 w = uTurn * (p * uR); vD = w + uOff; vec4 q = viewMatrix * vec4(vD, 0.0); gl_Position = projectionMatrix * vec4(q.xyz, 1.0);
  gl_Position.z = uDepth.y > 1.5 ? gl_Position.w - 2.0 * uDepth.x : uDepth.y > 0.5 ? uDepth.x : gl_Position.w * (1.0 - 1e-3 / (1.0 + gl_Position.w * 0.02));
}`;
const FRAG = /* glsl */`precision highp float; precision highp sampler3D; ${NOISE_GLSL}
uniform sampler3D tNoise; uniform vec3 uKey, uFill, uUp, uKeyC, uFillC, uAmb, uGlow, uEye, uSeed; uniform float uPx, uHeat, uBeat, uAlpha; uniform vec2 uFade;
varying vec3 vP, vN, vD; varying vec4 vS, vV; varying float vCore;
float slope(float s, float fp){ return clamp(length(vec2(dFdx(s), dFdy(s))) / fp, 0.12, 1.0); }      // a seam is as wide where its number grows slowly
float seamAt(float s, float w, float fp){ return clamp((w - abs(s)) / fp + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / fp); }
float steps(float h){ return floor(h) + smoothstep(0.0, 0.12, fract(h)); }
void main(){
  float by = bayer4(gl_FragCoord.xy); if (by < uFade.x || by >= uFade.y) discard;
  float d = length(vD), fp = max(d * uPx, 0.004); vec3 p = vP + uSeed, V = -vD / d;
  float k2 = 1.0 - smoothstep(0.12, 0.6, fp), k3 = 1.0 - smoothstep(0.025, 0.1, fp), n1 = texture(tNoise, p * 0.043).g - 0.5, h2 = 0.0, e2 = 0.0, h3 = 0.0, e3 = 0.0, g3 = 0.0;
  // the skin has come off in thin leaves, larger and smaller ones: steps, each with a lit edge and a shadow, as the light falls
  vec3 N = normalize(vN), F = normalize(cross(dFdx(vP), dFdy(vP))); F *= sign(dot(F, vN)); N = normalize(mix(N, F, 0.2 * k2)); vec3 S = uKey - N * dot(N, uKey);
  if (k2 > 0.0) { vec2 q = texture(tNoise, p * 0.11).rg; h2 = steps(q.g * 7.0); e2 = (h2 - steps(texture(tNoise, (p + S * max(0.16, fp * 1.2)) * 0.11).g * 7.0)) * k2; }
  if (k3 > 0.0) { vec3 o = vec3(vS.x * 0.95, vS.y * 0.17, dot(p, vec3(0.05, 0.07, 0.06))); vec2 q = texture(tNoise, o).rg; h3 = steps(q.g * 7.0); g3 = (texture(tNoise, p.yzx * 0.9).g - 0.5) * k3; e3 = (h3 - steps(texture(tNoise, o + vec3(max(0.04, fp * 1.2), 0.0, 0.004)).g * 7.0)) * k3; }      // the small ones lie along the lines of growth
  { float q = mix(0.35, 1.0, smoothstep(0.004, 0.03, fp)); e2 *= q; e3 *= q; if (fp < 0.02) g3 += (texture(tNoise, p * 4.3).g - 0.5) * (1.0 - smoothstep(0.008, 0.02, fp)); }      // hard by it is grain, not lines
  float core = smoothstep(0.32, 0.6, vCore), jag = n1 * 0.2 + g3 * 0.12, leaf = sin(vS.z * 38.0 + g3 * 5.0) * (1.0 - smoothstep(0.03, 0.10, fp));      // where it is broken one sees the leaves from the side
  float fine = abs(fract(vS.x * 2.6 + g3 * 0.4) - 0.5) * 2.0; fine = smoothstep(0.0, 0.25, fine) * (1.0 - smoothstep(0.05, 0.16, fp)) + smoothstep(0.05, 0.16, fp) * 0.88;
  float tone = 0.060 * (1.0 + 0.7 * n1) * (0.86 + 0.28 * fract(h2 * 0.37)) * (0.75 + 0.25 * fine) * (1.0 + g3 * 0.7); tone = mix(tone, 0.034 + 0.026 * leaf, core);
  // lines of growth: dark all along, alight here and there
  float a = seamAt(vS.x / slope(vS.x, fp) + jag, 0.06, fp), b = seamAt(vS.y / slope(vS.y, fp) + jag * 0.8, 0.04, fp), line = max(a, b * 0.8) * (1.0 - core * 0.6); tone *= 1.0 - 0.85 * line;
  float see = clamp(vV.w, 0.0, 1.0), k = max(0.0, vV.w + dot(vV.xyz, uKey)), f = max(0.0, vV.w + dot(vV.xyz, uFill)); k = smoothstep(0.26, 0.88, k);
  float nv = max(0.0, dot(N, V)), nl = max(0.0, dot(N, uKey)), emb = clamp(1.0 + (e2 > 0.0 ? 0.3 : 0.6) * e2 + (e3 > 0.0 ? 0.25 : 0.5) * e3, 0.15, 1.7); vec3 H = normalize(V + uKey); vec3 L = uKeyC * (nl * k * emb) + (uFillC * (max(0.0, dot(N, uFill) + 0.25) * f) + uAmb * (see * see * (1.0 + 0.8 * dot(N, uUp)))) * (1.0 - 0.5 * min(1.0, abs(e2) + abs(e3) * 0.7)) * (0.7 + 0.6 * fract(h2 * 0.37 + 0.2)) + vec3(0.9, 1.0, 1.1) * (nv * 1.7 * (0.5 + 0.5 * emb) / (1.0 + d * d * 0.03));      // and the lamp of whoever comes near
  vec3 c = vec3(1.0, 0.99, 0.97) * tone * L + uKeyC * (pow(max(0.0, dot(N, H)), 12.0) * 0.055 * k * emb * (1.0 - core) * (1.0 - line)) + uFillC * (pow(1.0 - nv, 4.0) * 0.10 * see);
  float run = texture(tNoise, p * 0.031 + vec3(0.0, uBeat * (0.004 + 0.02 * uHeat), 0.0)).g, on = smoothstep(0.50, 0.68, run), beat = 1.0 + uHeat * 0.8 * sin(uBeat * 2.1 + run * 30.0);
  float deep = pow(1.0 - see, 3.0), hot = max(a, b * 0.6) * on * 1.6 + deep * (0.02 + 0.11 * on) + core * (0.04 + 0.2 * max(0.0, leaf)) * on; hot += 0.05 * on * smoothstep(0.1, 0.6, fp);
  c += uGlow * (hot * beat * (0.6 + 1.2 * uHeat));
  gl_FragColor = vec4(c, uAlpha);
}`;
// the picture of a far one, on a square that faces the eye
const FLAT_V = 'uniform vec3 uOff, uAx, uAy; uniform vec2 uDepth; varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; vec4 q = viewMatrix * vec4(uOff + uAx * position.x + uAy * position.y, 0.0); gl_Position = projectionMatrix * vec4(q.xyz, 1.0); gl_Position.z = uDepth.y > 0.5 ? uDepth.x : gl_Position.w * (1.0 - 1e-3 / (1.0 + gl_Position.w * 0.02)); }';
const FLAT_F = `precision highp float; ${NOISE_GLSL} uniform sampler2D tPic; uniform vec2 uFade; uniform float uGain; varying vec2 vUv; void main(){ vec4 c = texture2D(tPic, vUv);
#ifdef BAKE
  gl_FragColor = vec4(c.rgb * uGain, c.a);
#else
  float by = bayer4(gl_FragCoord.xy); if (by < uFade.x || by >= uFade.y || c.a < 0.06 + 0.88 * bayer4(gl_FragCoord.yx + 1.0)) discard; gl_FragColor = vec4(c.rgb / c.a, 4.9e4);
#endif
}`;

const FACES = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];      // as in sky.js
const _m = new THREE.Matrix4(), _r = new THREE.Matrix3(), _e = new THREE.Euler(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _q = new THREE.Vector3(), L2S4 = new THREE.Matrix4().setFromMatrix3(L2S);
let quad = null; const square = () => quad || (quad = new THREE.PlaneGeometry(2, 2));

class One {                                                     // one of them
  constructor(o, depth) {
    this.id = o.id; this.kind = kindOf(o.kind); this.seed = o.seed >>> 0; this.at = o.at.slice(); this.r = o.r; this.off = [0, 0, 0]; this.d = 1e9; this.lods = [null, null, null]; this.shape = null; this.state = 0; this.seen = [0, 0, 0]; this.seenPx = 0; this.taken = 0; this.dirty = true;
    const h = (i) => unit(hash2(this.seed, i)), a = h(1) * 6.283; this.tilt = [h(2) * 6.283, h(3) * 6.283, h(4) * 6.283]; this.way = h(5) < 0.5 ? -1 : 1; this.key = new THREE.Vector3(...latticeToScene([Math.cos(a), Math.sin(a), 0.35 - 0.8 * h(6)])).normalize();
    this.turn = new THREE.Matrix3(); this.inv = new THREE.Matrix3();
    const u = this.u = { tNoise: U.tNoise, uBeat: { value: 0 }, uTurn: { value: this.turn }, uOff: V3(), uDepth: { value: depth }, uR: { value: this.r }, uPart: { value: Array.from({ length: PARTS * 2 }, () => new THREE.Vector4()) }, uKey: V3(), uFill: V3(), uUp: V3(), uKeyC: V3(6.8, 6.7, 6.5), uFillC: V3(0.46, 0.48, 0.55), uAmb: V3(0.05, 0.052, 0.062), uGlow: V3(), uEye: V3(), uSeed: V3(h(7) * 40, h(8) * 40, h(9) * 40), uPx: { value: 0.003 }, uHeat: { value: 0 }, uAlpha: { value: 4.9e4 } };
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; const none = new THREE.BufferGeometry(); this.mesh = [0, 1, 2].map(() => { const m = new THREE.Mesh(none, new THREE.ShaderMaterial({ name: 'artefact', vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...u, uFade: { value: new THREE.Vector2(0, 1) } } })); m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; this.group.add(m); return m; });
    this.ax = V3(); this.ay = V3(); const f = this.fu = { uOff: u.uOff, uAx: this.ax, uAy: this.ay, uDepth: u.uDepth, tPic: { value: null }, uFade: { value: new THREE.Vector2(0, 1) }, uGain: { value: 1 } }; this.flat = new THREE.Mesh(square(), new THREE.ShaderMaterial({ name: 'artefact far', vertexShader: FLAT_V, fragmentShader: FLAT_F, uniforms: f, side: THREE.DoubleSide })); this.flat.frustumCulled = false; this.flat.visible = false; this.flat.matrixAutoUpdate = false; this.group.add(this.flat); this.tint(o);
  }
  // colour and heat; true if a sky painted before should be painted again
  tint(o) { const c = o.color, g = this.u.uGlow.value, k = c || PALE, p = c ? 1 : 0.22, w = (o.heat || 0), was = [g.x, g.y, g.z, this.u.uHeat.value]; g.set(k[0] * p, k[1] * p, k[2] * p); this.u.uHeat.value = w; const now = [g.x, g.y, g.z, w], far = was.reduce((s, v, i) => s + Math.abs(v - now[i]), 0) > 0.12; if (far) this.dirty = true; return far; }
  same(o) { return o.id === this.id && kindOf(o.kind) === this.kind && o.seed >>> 0 === this.seed && o.r === this.r && o.at.every((v, i) => v === this.at[i]); }
  take(g) { this.shape = g; const P = this.u.uPart.value; for (let i = 0; i < PARTS * 2; i++) P[i].fromArray(g.parts, i * 4); this.state = 2; }
  geo(i) {
    const m = this.mesh[i]; if (this.lods[i]) return m; const l = this.shape.lods[i], g = this.lods[i] = new THREE.BufferGeometry(), at = (k, a) => { const b = new THREE.BufferAttribute(a, 4, true); b.onUpload(function () { this.array = null; }); g.setAttribute(k, b); }; at('aPos', l.pos); at('nor', l.nor); at('vis', l.vis); at('seam', l.seam); g.setIndex(new THREE.BufferAttribute(l.index, 1)); if (l.lumps) { this.lumps = l.lumps; this.short = l.index.BYTES_PER_ELEMENT; } g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9); this.shape.lods[i] = null; m.geometry = g; return m;
  }
  // of the whole one only what is in sight
  cull() {
    const m = this.mesh[0], L = this.lumps, n = L.length / 6; if (!m.isBatchedMesh) Object.assign(m, { isBatchedMesh: true, _multiDrawStarts: new Int32Array(n), _multiDrawCounts: new Int32Array(n), _multiDrawCount: 0, _multiDrawInstances: null, _matricesTexture: null, _indirectTexture: null, _colorsTexture: null }); const s = this.short, r = this.r, e = this.turn.elements, o = this.u.uOff.value, F = A.uFwd.value, R = A.uRight.value, Y = A.uUpv.value, tx = A.uTan.value.x, ty = A.uTan.value.y, sx = Math.sqrt(1 + tx * tx), sy = Math.sqrt(1 + ty * ty); let c = 0;
    for (let i = 0; i < n * 6; i += 6) { const a = L[i + 2] * r, b = L[i + 3] * r, d = L[i + 4] * r, q = L[i + 5] * r * 1.02 + 0.6, x = e[0] * a + e[3] * b + e[6] * d + o.x, y = e[1] * a + e[4] * b + e[7] * d + o.y, z = e[2] * a + e[5] * b + e[8] * d + o.z, w = x * F.x + y * F.y + z * F.z; if (w < -q || Math.abs(x * R.x + y * R.y + z * R.z) - w * tx > q * sx || Math.abs(x * Y.x + y * Y.y + z * Y.z) - w * ty > q * sy) continue; m._multiDrawStarts[c] = L[i] * 3 * s; m._multiDrawCounts[c++] = L[i + 1] * 3; } m._multiDrawCount = c;
  }
  // where it is from an eye at pos (lattice units), and how it stands now
  aim(pos) {
    const o = this.off, now = Date.now() / 1000; for (let i = 0; i < 3; i++) o[i] = this.at[i] - pos[i]; this.d = Math.hypot(o[0], o[1], o[2]); this.u.uOff.value.set(o[0], -o[2], o[1]); this.u.uBeat.value = now % 100000;
    _e.set(this.tilt[0], this.tilt[1] + this.way * (now % ROUND) / ROUND * Math.PI * 2, this.tilt[2], 'YXZ'); this.turn.setFromMatrix4(_m.makeRotationFromEuler(_e)); this.inv.copy(this.turn).transpose(); { const e = _x.copy(this.u.uOff.value).divideScalar(-(this.d || 1)), c = e.dot(this.key), k = _y.copy(this.key).addScaledVector(e, -c); if (k.lengthSq() < 0.01) k.set(-e.y, e.x, 0.1); k.normalize(); this.u.uKey.value.copy(k).multiplyScalar(0.92).addScaledVector(e, 0.5 + 0.2 * c).normalize().applyMatrix3(this.inv); }      /* always from the side, so that its shape is seen */ { const e = _x.copy(this.u.uOff.value).divideScalar(-(this.d || 1)); this.u.uFill.value.copy(_y).multiplyScalar(-0.8).addScaledVector(e, 0.25).add(_z.set(0, -0.45, 0)).normalize().applyMatrix3(this.inv); this.u.uUp.value.set(0, 1, 0).applyMatrix3(this.inv); }
  }
  free() { for (const g of this.lods) g?.dispose(); for (const m of this.mesh) m.material.dispose(); this.flat.material.dispose(); this.pic?.dispose(); }
}

export class Artefacts {
  static KINDS = KINDS;
  constructor({ stage, renderer }) {
    this.stage = stage; this.renderer = renderer; this.list = []; this.version = 0; this.root = new THREE.Group(); this.root.name = 'artefacts'; this.root.visible = false; stage.add(this.root, stage.eye); this.out = { id: null, d: 1e9 }; this.worker = null; this.job = 0; this.jobs = new Map(); this.ms = 0; this.later = 0;
    const gl = renderer.getContext(), x = gl.getExtension('EXT_clip_control'), rev = !!x && gl.getParameter(x.CLIP_DEPTH_MODE_EXT) === x.ZERO_TO_ONE_EXT; this.depth = new THREE.Vector2(0.05 / UNIT, rev ? 1 : 0); this.close = new THREE.Vector2();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.eye = new THREE.PerspectiveCamera(30, 1, 0.1, 10); this.eye.matrixAutoUpdate = false; this.side = new THREE.PerspectiveCamera(90, 1, 0.1, 10); this.side.matrixAutoUpdate = false;
  }
  set(list) {
    const was = this.list; this.list = list.map((o) => { const a = was.find((k) => k.same(o)); if (a) { if (a.tint(o) && a.shape) this.version++; return a; } this.version++; const n = new One(o, this.depth); this.root.add(n.group); this.stage.fresh?.push(n.group); return n; });
    for (const a of was) if (!this.list.includes(a)) { this.root.remove(a.group); a.free(); }
  }
  // grow whatever has no body yet; true when all are there
  _ask() {
    let all = true; for (const a of this.list) { if (a.state === 2) continue; all = false; if (a.state) continue; a.state = 1; if (!this.worker) { this.worker = new Worker(new URL('./artefact-worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = (e) => { const { job, g, err } = e.data, o = this.jobs.get(job); this.jobs.delete(job); if (err) console.error('artefact:', err); else if (o && this.list.includes(o)) { o.take(g); this.version++; } if (!this.jobs.size) { this.worker.terminate(); this.worker = null; } }; this.worker.onerror = (e) => console.error('artefacts:', e.message, e.filename, e.lineno); } this.jobs.set(++this.job, a); this.worker.postMessage({ job: this.job, kind: a.kind, seed: a.seed }); }
    return all;
  }
  update(dt, t, { on, pos }) {
    if (!on || !this.list.length) { this.root.visible = false; return; } const t0 = performance.now(); this.root.visible = true; this._ask(); let took = false; const px = 2 * A.uTan.value.y / Math.max(100, A.uRes.value.y);
    for (const a of this.list) {
      if (a.state !== 2) continue; a.aim(pos); a.u.uPx.value = px; const k = a.d / a.r, m = a.mesh; const f0 = clamp((k - NEAR) / 0.5, 0, 1), f1 = clamp((k - FAR) / 1.2, 0, 1);      // how much of each: whole, plain, picture
      const show = (i, lo, hi) => { m[i].visible = hi > lo; if (hi > lo) { a.geo(i); m[i].material.uniforms.uFade.value.set(lo, hi); } }; show(0, f0, 1); if (f0 < 1) a.cull(); show(1, f1, f0); if (a.lods[2]) m[2].visible = false;
      a.flat.visible = f1 > 0; if (f1 > 0) { a.fu.uFade.value.set(0, f1); if (!took && this._stale(a, px)) { this._picture(a, px); took = true; } a.flat.visible = !!a.pic; if (!a.pic) show(1, 0, 1); }
    }
    this.ms = performance.now() - t0;
  }
  // would its picture look different by now
  _stale(a, px) { if (!a.pic || a.dirty) return true; const o = a.off, s = a.seen, d = a.d, size = 2 * a.r / d / px, move = Math.hypot(o[0] / d - s[0], o[1] / d - s[1], o[2] / d - s[2]) * size; return move > 0.5 || Math.abs(size / a.seenPx - 1) > 0.12 || performance.now() - a.taken > 900; }
  // its picture from where the eye is. size: how many pixels it is wide there
  _picture(a, px) {
    const r = this.renderer, was = r.getRenderTarget(), ac = r.autoClear, s = a.r * 1.32; if (!a.pic) { a.pic = new THREE.WebGLRenderTarget(TILE, TILE, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true }); a.fu.tPic.value = a.pic.texture; }
    const E = this.eye, th = s / Math.sqrt(Math.max(1, a.d * a.d - s * s)); _z.copy(a.u.uOff.value).divideScalar(-a.d); _x.set(0, 1, 0); if (Math.abs(_z.y) > 0.97) _x.set(1, 0, 0); _x.cross(_z).normalize(); _y.copy(_z).cross(_x); E.matrixWorld.makeBasis(_x, _y, _z); E.matrixWorldInverse.copy(E.matrixWorld).invert(); E.projectionMatrix.set(1 / th, 0, 0, 0, 0, 1 / th, 0, 0, 0, 0, 0, 0.1, 0, 0, -1, 0); E.matrixWorldAutoUpdate = false;
    const size = 2 * a.r / a.d / px, i = size > 34 ? 1 : 2, m = a.geo(i), vis = m.visible, u = m.material.uniforms, f = u.uFade.value, fx = f.x, fy = f.y; f.set(0, 1); a.u.uAlpha.value = 1; a.u.uDepth.value = this.close.set(Math.max(0.05, a.d - s) * 0.9, this.depth.y > 0.5 ? 1 : 2);      /* its own depth: this buffer is a coarse one */ a.u.uPx.value = 2 * th / TILE; a.group.remove(m); this.scene.add(m); m.visible = true; const st = r.state.buffers; r.autoClear = false; r.setRenderTarget(a.pic); st.depth.setMask(true); st.color.setMask(true); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(this.scene, E);
    this.scene.remove(m); a.group.add(m); m.visible = vis; f.set(fx, fy); a.u.uAlpha.value = 4.9e4; a.u.uDepth.value = this.depth; a.u.uPx.value = px; r.setRenderTarget(was); r.autoClear = ac; a.ax.value.copy(_x).multiplyScalar(th * a.d); a.ay.value.copy(_y).multiplyScalar(th * a.d); a.seen = [a.off[0] / a.d, a.off[1] / a.d, a.off[2] / a.d]; a.seenPx = size; a.taken = performance.now(); a.dirty = false;
  }
  // one side of the cube of a sky that is being baked at pos, over its stars. What has no body yet is asked for, not at once (a world is being made just then): version goes up when it comes
  paint(renderer, target, face, camera, pos) {
    if (!this.list.length) return; if (!this.later && this.list.some((a) => !a.state)) this.later = setTimeout(() => { this.later = 0; this._ask(); }, 9000); const S = this.side, px = 2 / target.width, [R, Up, F] = FACES[face], r = this.renderer; let any = false;
    S.projectionMatrix.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.1, 0, 0, -1, 0); S.matrixWorld.makeBasis(_x.fromArray(R), _y.fromArray(Up), _z.set(-F[0], -F[1], -F[2])); S.matrixWorldInverse.copy(S.matrixWorld).invert(); S.matrixWorldAutoUpdate = false;
    for (const a of this.list) {
      if (a.state !== 2) continue; const u = a.u.uPx.value; a.aim(pos); const o = a.u.uOff.value; if (o.x * F[0] + o.y * F[1] + o.z * F[2] < -a.r * 1.4) continue; const e = a.r * 1.5, f = o.x * F[0] + o.y * F[1] + o.z * F[2] + e; if (Math.abs(o.x * R[0] + o.y * R[1] + o.z * R[2]) > f + e || Math.abs(o.x * Up[0] + o.y * Up[1] + o.z * Up[2]) > f + e) continue;
      if (this.baked !== target || a.bakedAt !== pos || a.dirty || !a.pic) { this._picture(a, px); a.bakedAt = pos; } if (!this.stamp) { this.stamp = new THREE.Mesh(square(), new THREE.ShaderMaterial({ name: 'artefact night', defines: { BAKE: 1 }, vertexShader: FLAT_V, fragmentShader: FLAT_F, uniforms: { uOff: { value: null }, uAx: { value: null }, uAy: { value: null }, tPic: { value: null }, uDepth: { value: this.depth }, uFade: { value: new THREE.Vector2(0, 1) }, uGain: { value: 1 / 2.2 } }, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.stamp.frustumCulled = false; }
      const q = this.stamp.material.uniforms; q.uOff.value = o; q.uAx.value = a.ax.value; q.uAy.value = a.ay.value; q.tPic.value = a.pic.texture; this.stamp.material.uniformsNeedUpdate = true; const was = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(target, face); this.scene.add(this.stamp); r.render(this.scene, S); this.scene.remove(this.stamp); r.setRenderTarget(was); r.autoClear = ac; a.u.uPx.value = u; any = true;
    }
    this.baked = target; return any;
  }
  near(pos) {
    const O = this.out; O.id = null; O.d = 1e9; for (const a of this.list) {
      const x = a.at[0] - pos[0], y = a.at[1] - pos[1], z = a.at[2] - pos[2], l = Math.hypot(x, y, z); let d = l - a.r; if (a.shape && l < a.r * 2) {      // near: from the room about it, in its own frame
        a.aim(pos); _q.copy(a.u.uOff.value).negate().applyMatrix3(a.inv).divideScalar(a.r); const c = 2 * BOX / ROOM, G = a.shape.dist, B = BOX - c / 2, g = [_q.x, _q.y, _q.z], e = g.map((v) => clamp(v, -B, B)), i = e.map((v) => clamp(Math.floor((v + B) / c), 0, ROOM - 2)), f = e.map((v, k) => (v + B) / c - i[k]); let s = 0; for (let k = 0; k < 8; k++) { const X = k & 1, Y = k >> 1 & 1, Z = k >> 2; s += G[((i[2] + Z) * ROOM + i[1] + Y) * ROOM + i[0] + X] * (X ? f[0] : 1 - f[0]) * (Y ? f[1] : 1 - f[1]) * (Z ? f[2] : 1 - f[2]); } d = (s / 100 + Math.hypot(g[0] - e[0], g[1] - e[1], g[2] - e[2])) * a.r;
      }
      if (d < O.d) { O.d = d; O.id = a.id; }
    } return O.id === null ? null : O;
  }
  dispose() { clearTimeout(this.later); for (const a of this.list) a.free(); this.list = []; this.worker?.terminate(); this.worker = null; this.jobs.clear(); this.stamp?.material.dispose(); this.stage.remove(this.root); }
}
