// Below the suns: one star with its worlds, and one of them as a turning globe. The chart (chart.js) goes on into this
// without a step; here is what is there, where one may rest, and which way one looks. The picture is SystemView's, the
// same as in flight, set into the chart's scene.
//
//   dive.set(p)                the system of sun p (0: none);  dive.S, dive.at: it, and where its sun is (lattice)
//   dive.shown -> [{ body, step, real }]      what may be drawn of it, in order
//   dive.zs, dive.zg(body)     how far off one rests: all orbits in view; a globe
//   dive.shown[i].ground      may one go on into its ground;  spots(world) -> [{ dir, k }]: the small lights on a globe one has been to: 0 found 1 built 2 the ship 3 oneself
//   dive.near5                 the five nearest stars: [{ p, d, at, family }]
//   dive.update(dt, { eye, chosen, k, u, z })  k: 0 at the suns .. 1 at the system; u: 0 at the system .. 1 at the globe
import { makeSystem, toBody } from '../universe/system.js';
import { smooth } from '../core/math.js';
import { SystemView } from './system.js';
import { Surfaces, keyOf } from './surfaces.js';
import { SunList } from './stars.js';
import { sunAt, latticeToScene } from './lattice.js';
import { veilOf, makeVeil, VEIL_R } from './veil.js';
import * as THREE from '../three.js';
import { LAYER } from '../gfx/materials.js';

export const UNIT = 2e7, GLOBE = 3.2, CLOSEST = 1.6;            // meters to a light year; in radii: where a globe rests, how near one may come
const WIDE = 1.5e6, NONE = [], SPOTS = 420;
const DOT_V = `attribute float aK; uniform vec3 uC; uniform mat3 uRot; uniform float uRd, uPx, uShow, uFarZ; varying vec4 vCol; void main(){ vec3 n = position * uRot, p = uC + n * uRd * 1.003; float up = dot(n, -normalize(p)), k = floor(aK + 0.5); vCol = vec4(k > 0.5 ? vec3(1.0, 0.72, 0.47) : vec3(0.67, 0.89, 0.85), 1.0) * uShow * smoothstep(0.02, 0.22, up) * (k > 0.5 ? 1.0 : 0.62); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); if (uFarZ > 0.5) gl_Position.z = gl_Position.w - 0.1; if (vCol.a < 0.01) gl_Position = vec4(2.0, 2.0, 0.0, 1.0); gl_PointSize = (k > 2.5 ? 9.0 : k > 0.5 ? 7.0 : 4.2) * uPx; }`;
const DOT_F = `precision highp float; varying vec4 vCol; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0, c = smoothstep(0.62, 0.42, r), e = smoothstep(1.0, 0.70, r); gl_FragColor = vec4(vCol.rgb * c, max(c, e * 0.75) * vCol.a); }`;
export class Dive {
  constructor({ pipe, scene, stars }) {
    this.pipe = pipe; this.stars = stars; this.stage = { scene, eye: [0, 0, 0] }; this.surfaces = new Surfaces(pipe.renderer); this.view = new SystemView({ stage: this.stage, pipe, surfaces: this.surfaces }); this.p = 0; this.S = null; this.at = [0, 0, 0]; this.shown = NONE; this.near5 = NONE; this.buf = new SunList(2048); this.f = { swell: 1, lines: 1, chosen: null, close: false }; this.view.root.visible = false; const V = makeVeil(this.view.farZ); V.visible = false; scene.add(V);
    const g = this.dotG = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPOTS * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(SPOTS), 1).setUsage(THREE.DynamicDrawUsage)); this.dots = new THREE.Points(g, new THREE.ShaderMaterial({ name: 'spots', transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uC: { value: new THREE.Vector3() }, uRot: { value: new THREE.Matrix3() }, uRd: { value: 1 }, uPx: { value: 1 }, uShow: { value: 0 }, uFarZ: this.view.farZ }, vertexShader: DOT_V, fragmentShader: DOT_F })); this.dots.frustumCulled = false; this.dots.layers.set(LAYER.FX); this.dots.renderOrder = 5; this.dots.visible = false; this.dotB = null; this.dotN = 0; scene.add(this.dots);       // so that its shader is made while the game loads
  }
  // known(world) -> { step 0..4, real };  been(p): has one been to this sun
  open({ known, been, hint, now, spots }) { this.known = known; this.spots = spots; this.dotB = null; this.been = been; this.hint = hint; this.now = now; this.set(0); }
  // a world stands here if one has been to its sun, or knows at least a hint of it. Of an unknown star one sees the sun, no more
  look(b) { const k = this.known(b.world); if (!k.real && k.step < 1 && !this.been(this.p) && (b.parent || !this.hint?.(this.p))) return null; return { real: k.real, step: k.step, ground: k.ground ?? k.real, veil: k.real ? { family: null, hash: 0 } : veilOf(b.world, k.step) }; }
  set(p) {
    if (p === this.p) return; this.p = p; if (!p) { this.S = null; this.shown = this.near5 = NONE; this.view.set(null); this.view.root.visible = false; return; }
    const S = this.S = makeSystem(p); sunAt(p, this.at); this.view.set(S, (b) => this.look(b)); this.view.loops = 0; this._shown();
    const L = this.buf, h = this.at; let n = 0; for (const r of [12, 24, 60]) { n = this.stars.gather(h, r, L); if (n > 5) break; } const q = []; for (let i = 0; i < n; i++) if (L.n[i] !== p) q.push({ p: L.n[i], d: Math.hypot(L.at[i * 3] - h[0], L.at[i * 3 + 1] - h[1], L.at[i * 3 + 2] - h[2]) }); this.near5 = q.sort((a, b) => a.d - b.d).slice(0, 5); for (const x of this.near5) { x.at = sunAt(x.p); x.family = this.hint?.(x.p) || null; }
  }
  _shown() { this.shown = this.S.bodies.map((body) => { const k = this.look(body); return k && { body, step: k.step, real: k.real, ground: k.ground }; }).filter(Boolean); let r = 0; for (const { body: b } of this.shown) if (!b.parent) r = Math.max(r, Math.hypot(b.pos[0], b.pos[1], b.pos[2])); this.wide = r ? r * 1.08 : WIDE; }
  learn() { this.dotB = null; for (const x of this.near5) x.family = this.hint?.(x.p) || null; if (this.p) { this.view.learn(); this._shown(); } }
  has(body) { return this.shown.find((x) => x.body === body) || null; }
  find(key) { return this.shown.find((x) => keyOf(x.body.world) === key)?.body || null; }
  // the world one would mean without pointing: the living one if it is known, else the first
  main() { const L = this.shown; return (L.find((x) => x.real && x.body.world.kind === 'land') || L.find((x) => x.step > 0 && !x.body.parent) || L.find((x) => !x.body.parent) || L[0])?.body || null; }
  R(body) { return this.has(body)?.real ? body.world.radius : body.parent ? VEIL_R.moon : VEIL_R.planet; }
  zg(body) { return GLOBE * Math.max(1, 0.88 / this.pipe.camera.aspect) * this.R(body) / UNIT; }
  get zs() { return this.wide / UNIT * Math.max(1.95, 1.4 / (0.6 * this.pipe.camera.aspect)); }

  update(dt, { eye, chosen, k, u, lamp = 0 }) {
    this.surfaces.update(this.still); const V = this.view; V.root.visible = !!this.S && k > 0; if (!V.root.visible) { this.dots.visible = false; return; } const o = latticeToScene([eye[0] - this.at[0], eye[1] - this.at[1], eye[2] - this.at[2]]), E = this.stage.eye; for (let i = 0; i < 3; i++) E[i] = o[i] * UNIT;
    const f = this.f; f.swell = 1 + 1.5 * (1 - smooth(0.15, 0.85, u)); f.lines = smooth(0.35, 1, k) * (1 - 0.75 * smooth(0.5, 1, u)) * 1.5; f.chosen = chosen; f.close = u > 0.6; f.lamp = lamp; V.update(dt, this.now(), f); this._dots(chosen, smooth(0.55, 0.95, u));
  }
  // one's own places on the globe in the middle
  _dots(b, show) {
    if (b !== this.dotB) { this.dotB = b; const L = (b && this.has(b)?.real && this.spots?.(b.world)) || NONE, g = this.dotG, P = g.attributes.position, K = g.attributes.aK; let n = 0; for (const s of L) { if (n >= SPOTS) break; P.array.set(s.dir, n * 3); K.array[n++] = s.k; } P.needsUpdate = K.needsUpdate = true; g.setDrawRange(0, n); this.dotN = n; }
    const it = this.dotN && show > 0 && this.view.items.find((x) => x.body === b), o = this.dots; o.visible = !!it?.u && it.focus > 0.5; if (!o.visible) return; const u = o.material.uniforms, q = it.u; u.uC.value.copy(q.uC.value); u.uRot.value.copy(q.uRot.value); u.uRd.value = q.uRd.value; u.uPx.value = Math.max(1, this.pipe.h / 520); u.uShow.value = show;
  }
  // which way from the middle of a body its lit side is, as an angle about the axis of the orbits
  litSide(b) { return Math.atan2(-b.pos[0], -b.pos[2]); }
  // the place of the ground under the eye, in the body's own frame
  under(body, dir) { return toBody(body, dir, this.now()); }
}
