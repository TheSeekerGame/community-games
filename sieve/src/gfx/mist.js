// The fog of the drawn look, worked out for few rays instead of for each point of the picture. What stands between the eye and a thing depends only on which way
// one looks and how far, and it is soft: so it is asked for every EACH points at LAYERS distances, each a third further than the last, and kept in one small
// picture, tile by tile. composite.js (FOGGED) then takes from it what lies before each point, at that point's own distance: no edge of any thing is in it, and none can blur.
// The sums are those of the march in composite.js, which the pixel look goes on using, and this look too from above the fog.
//   new Mist(pipe)    .able(): whether it holds here and now    .draw(): once a picture, before the air
import * as THREE from '../three.js';
import { U, NOISE_GLSL, SUN_GLSL } from './materials.js';
import { A, RAY_GLSL, MIST_GLSL } from './composite.js';

const EACH = 12, LAYERS = 20, COLS = 5, FIRST = 8, STEPS = 4;      // FIRST: the nearest distance in it, in meters. Before it the fog is even
const FS = 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }';
const HEAD = `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL}
uniform vec3 uRight, uUpv, uFwd, uTile; uniform vec2 uTan; uniform float uAlt, uSigma, uHazeH, uFogBase, uTime; uniform vec4 uMist; uniform vec2 uCell; uniform vec4 uLayer;
${RAY_GLSL} ${MIST_GLSL}
float farOf(float k){ return k < 0.0 ? 0.0 : uLayer.x * exp(k * uLayer.y); }      // how far tile k reaches
`;
export const FOG_GLSL = /* glsl */`
uniform sampler2D tFog; uniform vec2 uCell; uniform vec4 uLayer;                  // uLayer: the first distance, ln of the step from one to the next, the last distance
vec3 fogAt(vec2 uv, float k){ float r = floor(k / ${COLS}.0); return texture2D(tFog, (vec2(k - r * ${COLS}.0, r) + (uv * (uCell - 1.0) + 0.5) / uCell) / vec2(${COLS}.0, ${LAYERS / COLS}.0)).rgb; }
vec3 fogTo(vec2 uv, float x){                                 // light that comes from the sky, from the sun, how thick: all of it up to x
  float k = x <= uLayer.x ? 0.0 : min(${LAYERS - 1}.0, ceil(log(x / uLayer.x) / uLayer.y - 1e-4)), x1 = uLayer.x * exp(k * uLayer.y), x0 = k > 0.5 ? uLayer.x * exp((k - 1.0) * uLayer.y) : 0.0; vec3 b = fogAt(uv, k), a = k > 0.5 ? fogAt(uv, k - 1.0) : vec3(0.0);
  float f = clamp((x - x0) / (x1 - x0), 0.0, 1.0), t = b.z - a.z, g = t > 1e-3 ? (1.0 - exp(-f * t)) / (1.0 - exp(-t)) : f; return vec3(mix(a.xy, b.xy, g), mix(a.z, b.z, f));
}`;
// one tile, one piece of the way: how thick it is, how much of the sky and how much of the sun gets there, and whether a cloud stands before the sun at its far end
const PIECE = `${HEAD} uniform vec3 uFogSun; uniform float uSpace;
void main(){
  r0 = length(uPlanet); up0 = -uPlanet / r0; vec2 p = floor(gl_FragCoord.xy), T = floor(p / uCell); float k = T.y * ${COLS}.0 + T.x, x0 = farOf(k - 1.0), x1 = farOf(k), dt = (x1 - x0) / ${STEPS}.0; vec3 d = rayAt((p - T * uCell) / (uCell - 1.0)); float mu = dot(up0, d);
  bool lit = uSpace < 0.5 && uFogSun.r + uFogSun.g + uFogSun.b > 0.0; float inCloud = uCloud.y > 0.02 ? 1.0 - smoothstep(120.0, 420.0, abs(uCloud.x - uAlt)) : 0.0, all_ = 0.0, amb = 0.0, sun = 0.0;
  for (int i = 0; i < ${STEPS}; i++) {
    float x = x0 + dt * (float(i) + 0.5), h = altAt(mu, x), den = uSigma * exp(-max(0.0, h - uFogBase) / uHazeH), was = 1.0; vec3 q = d * x; if (x < 3500.0) den += mistAt(q, h, dt); if (inCloud > 0.0 && x < 700.0) den += inCloud * 0.012 * cloudCover(q) * max(0.0, 1.0 - abs(uCloud.x - h) / 110.0);
    if (lit && x < 900.0) was = shadowFar3(q, 10.0 + 16.0 * fract((float(i) + 0.5) * 0.618));
    all_ += den; amb += den * (0.5 + 0.5 * smoothstep(-60.0, 260.0, h - uFogBase + mu * 220.0)); sun += den * was;
  }
  float n = 1.0 / max(all_, 1e-9); gl_FragColor = vec4(all_ * dt, amb * n, sun * n, lit ? shadowCloud(d * x1) : 1.0);
}`;
// the pieces put together, from the eye to the far end of each
const SUM = `${HEAD} uniform sampler2D tPiece; uniform float uSteps;
vec4 at(vec2 c, float k){ float r = floor(k / ${COLS}.0); return texelFetch(tPiece, ivec2(c + vec2(k - r * ${COLS}.0, r) * uCell), 0); }
float cloudAt(vec2 c, float x){ float k = clamp(log(x / uLayer.x) / uLayer.y, 0.0, ${LAYERS - 1}.0), i = floor(k); return mix(at(c, i).a, at(c, min(${LAYERS - 1}.0, i + 1.0)).a, k - i); }
void main(){
  vec2 p = floor(gl_FragCoord.xy), T = floor(p / uCell), c = p - T * uCell; float k = T.y * ${COLS}.0 + T.x, end = farOf(k), near = cloudAt(c, end * 0.06), far = cloudAt(c, end * 0.45), tau = 0.0, was = 1.0, n = min(uSteps, 6.0 + floor(end * 0.08)); vec2 s = vec2(0.0);
  for (int i = 0; i < ${LAYERS}; i++) { float j = float(i); if (j > k) break; vec4 q = at(c, j); float e = exp(-tau), a = e * (1.0 - exp(-q.x)), x0 = farOf(j - 1.0), x1 = farOf(j), m = 0.5 * (x0 + x1);
    was = mix(was, q.z, smoothstep(0.0045, 0.0075, e * q.x / (x1 - x0) * 2.0 * sqrt(m * end) / n));      // the march looks for the sun only where one of its steps has fog enough to show it
    s += a * vec2(q.y, was * mix(near, far, sqrt(m / end))); tau += q.x; }
  gl_FragColor = vec4(s, tau, 1.0);
}`;

export class Mist {
  constructor(pipe) {
    this.pipe = pipe; this.cell = { value: new THREE.Vector2() }; this.layer = { value: new THREE.Vector4(FIRST, 1, 1, 0) }; this.tFog = { value: null }; this.tPiece = { value: null }; this.steps = { value: 12 };
    const sm = (name, f, u) => new THREE.ShaderMaterial({ name, vertexShader: FS, fragmentShader: f, uniforms: { ...U, ...A, uCell: this.cell, uLayer: this.layer, ...u }, depthTest: false, depthWrite: false });
    this.piece = sm('mist', PIECE, {}); this.sum = sm('mist-sum', SUM, { tPiece: this.tPiece, uSteps: this.steps }); this.uniforms = { tFog: this.tFog, uCell: this.cell, uLayer: this.layer };
  }
  // from above it a ray enters the fog somewhere on its way, and there it is not soft: then point by point, as in the pixel look
  able() { return A.uSigma.value + A.uMist.value.x > 0 && A.uAlt.value < A.uFogBase.value + Math.max(A.uHazeH.value * 4, A.uMist.value.y * 5) - 1; }
  draw() {
    const P = this.pipe, w = Math.ceil(P.w / EACH) + 1, h = Math.ceil(P.h / EACH) + 1, L = this.layer.value; if (!this.a || this.cell.value.x !== w || this.cell.value.y !== h) { this.dispose(); const t = () => new THREE.WebGLRenderTarget(w * COLS, h * LAYERS / COLS, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }); this.a = t(); this.b = t(); this.cell.value.set(w, h); this.tPiece.value = this.a.texture; this.tFog.value = this.b.texture; }
    L.z = Math.max(FIRST * 4, 5.2 / (A.uSigma.value + A.uMist.value.x * 0.25)); L.y = Math.log(L.z / FIRST) / (LAYERS - 1); this.steps.value = A.uSteps.value; P._full(this.piece, this.a); P._full(this.sum, this.b);
  }
  dispose() { this.a?.dispose(); this.b?.dispose(); this.a = this.b = null; }
}
