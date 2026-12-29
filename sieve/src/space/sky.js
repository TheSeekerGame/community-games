// The night. All suns from where a sun stands, painted once on the six sides of a cube
// (1024 texels a side) when you arrive, and the suns close by as live points that shimmer
// through the air of a world. The air pass shows the cube (A.tStars, uStarRot, uStarPow).
//
//   const sky = new Sky(renderer, stars); stage.add(sky.root)
//   sky.bake(sunAt(p))            begin; then sky.step() once a frame until it returns true (6 frames; more where no list reaches)
//   sky.bakeNow(sunAt(p))         or all at once
//   sky.things = artefacts         what else hangs out there (artefacts.js): painted over the stars, and again when it has changed
//   sky.update({ frame, night, space })   each frame, after light(): frame = frameOf(body, t) or null in open space
import * as THREE from '../three.js';
import { U, LAYER, SUN_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { turnOf } from '../universe/system.js';
import { L2S } from './lattice.js';
import { sprites } from './stars.js';

const FACES = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]]
  .map(([r, u, f]) => new THREE.Matrix3().set(...r, ...u, -f[0], -f[1], -f[2]));

// the turning of a world: a matrix that takes directions of the system's frame into the body's
export function frameOf(body, t, out = new THREE.Matrix3()) {
  const a = -turnOf(body, t), k = body.world.axis, x = k[0], y = k[1], z = k[2], c = Math.cos(a), s = Math.sin(a), d = 1 - c;
  return out.set(c + x * x * d, x * y * d - z * s, x * z * d + y * s, x * y * d + z * s, c + y * y * d, y * z * d - x * s, x * z * d - y * s, y * z * d + x * s, c + z * z * d);
}
const ID = new THREE.Matrix3();
// How much of the fog stands between the eye and what is beyond the world (1 all of it), and
// how much of the fog's own glow goes with it. Stars and moons glimmer through a bank that
// still hides the hills.
if (!A.uVeil) A.uVeil = { value: new THREE.Vector2(1, 0) };
export const CLOUD_FN = SUN_GLSL.match(/float cloudN[\s\S]*?\nfloat cloudCover[\s\S]*?\n}/)[0];

// what the air does to a sun seen through it
export const AIR_EXTRA = {
  PARS_V: `uniform mat3 uToScene; uniform vec3 uPlanet, uBetaR, uCloudOff; uniform vec4 uCloud, uMist; uniform vec2 uVeil; uniform float uBetaM, uHr, uAlt, uSigma, uHazeH, uFogBase, uR, uTime, uAirTop, uTwinkle; uniform highp sampler3D tNoise; ${CLOUD_FN}`,
  BODY_V: `if (uAlt < uAirTop && uBetaR.g + uBetaM > 0.0) {
    vec3 w = normalize(uToScene * rel), up = normalize(-uPlanet); float mu = dot(w, up), h = max(0.0, uAlt), m = 1.0 / (max(mu, 0.0) + 0.03 + 0.10 * exp(-max(mu, 0.0) * 14.0)), thick = exp(-h / uHr);
    col *= exp(-(uBetaR + uBetaM) * uHr * thick * m); b *= exp(-(uSigma * uHazeH * exp(-max(0.0, h - uFogBase) / uHazeH) + uMist.x * uMist.y * 0.9 * exp(-max(0.0, h - uFogBase) / uMist.y)) * min(m, 14.0) * mix(1.0, uVeil.x, smoothstep(0.0, 0.35, mu)));
    if (uCloud.y > 0.02 && h < uCloud.x && mu > 0.0) b *= 1.0 - min(1.0, 1.25 * cloudCover(w * ((uCloud.x - h) / max(mu, 0.04))) * smoothstep(0.0, 0.09, mu));
    float ph = float(int(n & 0x7fffffffu) % 977) * 0.137, s = textureLod(tNoise, vec3(ph, uTime * 0.21 + ph, ph * 1.7), 0.0).g - 0.5, q = textureLod(tNoise, vec3(uTime * 0.27, ph * 2.3, ph), 0.0).g - 0.5, amp = uTwinkle * thick * min(m, 5.0);
    b *= clamp(1.0 + s * 1.5 * amp, 0.25, 2.2); col *= 1.0 + vec3(q, 0.0, -q) * 0.55 * amp; b *= smoothstep(-0.10, 0.0, mu);
  }`,
};

export class Sky {
  constructor(renderer, stars, { size = 1024, near = 90 } = {}) {
    this.renderer = renderer; this.stars = stars; this.size = size; this.face = 6; this.hidden = false; this.pos = [0, 0, 100]; this.ms = 0; this.things = null; this.seen = -1; this.over = 6;
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.texture = this.rt.texture;
    const f = this.field = stars.field({ near, hand: [1500, 2400], maxNear: 4 }); f.thin = 1e9; f.u.uWide.value = 1; f.u.uFarPow.value = 0.8; f.glow.onBeforeRender = () => {};
    f.u.uSpot.value = 3 * 0.003 / (2 / size); f.points.renderOrder = -50; f.near.mesh.visible = false; this.scene = new THREE.Scene(); this.scene.add(f.root); this.cam = new THREE.PerspectiveCamera(90, 1, 0.1, 10); this.cam.layers.set(LAYER.FX);
    // the live ones
    const u = this.u = { ...f.u, ...pick(A, 'uVeil uBetaR uBetaM uHr uAlt uSigma uHazeH uFogBase uMist uAirTop'), ...pick(U, 'uPlanet uCloud uCloudOff uFront uAheadC uAheadR uR uTime'), uToScene: { value: new THREE.Matrix3() }, uTwinkle: { value: 0.16 }, uView: { value: new THREE.Matrix3() }, uTan: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(640, 400) }, uPower: { value: 1 }, uSize: { value: 0.5 }, uPix: { value: 1 } };
    this.points = sprites(stars, 4096, { shared: u, extra: AIR_EXTRA }); this.root = new THREE.Group(); this.root.add(this.points.mesh); this.root.userData.at = [0, 0, 0];
    this.points.mesh.onBeforeRender = (r, s, cam) => { this.points.aim(); const e = cam.matrixWorld.elements, th = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; u.uView.value.set(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]).multiply(u.uToScene.value); u.uTan.value.set(th * cam.aspect, th); u.uRes.value.copy(A.uRes.value); };
  }
  // pos: a lattice place (sunAt(p))
  bake(pos) { this.pos = [pos[0], pos[1], pos[2]]; this.field.pos = this.pos; this.face = 0; this.ms = 0; this.points.at[0] = 1e9; this.since = performance.now(); return this; }
  step() {
    if (this.face > 5) return true; const far = this.stars.far, all = this.field.hand[1]; if (this.face === 0 && far.follow(this.pos, Math.min(all, 1500)) < 1500 && performance.now() - this.since < 5000) return false;      // past the list its suns have to be found first
    const t0 = performance.now(), r = this.renderer, was = r.getRenderTarget(), ac = r.autoClear, m = this._m || (this._m = new THREE.Matrix3()); r.autoClear = false;
    this.field.look(m.copy(FACES[this.face]).multiply(L2S), 1, 1, this.size, this.size); r.setRenderTarget(this.rt, this.face); r.setClearColor(0, 1); r.clear(true, false, false); r.render(this.scene, this.cam); if (this.things) { if (this.face === 0) { this.seen = this.things.version; this.over = 6; } this.things.paint(r, this.rt, this.face, this.cam, this.pos); }
    r.setRenderTarget(was); r.autoClear = ac; if (++this.face === 6) this.points.follow(this.pos, this.field.nearR, 0.001); this.ms += performance.now() - t0; return this.face > 5;
  }
  bakeNow(pos) { this.bake(pos); this.stars.far.fill(pos, 1500); while (!this.step()); return this; }
  get ready() { return this.face > 5; }
  // night 0..1 (1 dark), space: outside any air. The eye opens as it gets dark.
  update({ frame = null, night = 1, space = false, power = 1 } = {}) {
    if (this.things && this.ready && !this.hidden) { if (this.seen !== this.things.version) { this.seen = this.things.version; this.over = 0; } if (this.over < 6) this.things.paint(this.renderer, this.rt, this.over++, this.cam, this.pos); }
    const f = frame || ID, p = this.hidden ? 0 : power * (space ? 2.2 : 0.05 + 0.95 * night * night);
    if (space) A.uVeil.value.set(1, 0); else A.uVeil.value.set(0.55 - 0.2 * night, 0.9 * night);
    A.tStars.value = this.texture; A.uStarRot.value.copy(f).transpose(); A.uStarPow.value = p; this.u.uPower.value = p; this.u.uToScene.value.copy(f).multiply(L2S); this.root.visible = p > 0.002 && this.ready && !this.hidden;
  }
  dispose() { this.rt.dispose(); this.field.dispose(); this.points.mesh.material.dispose(); this.points.geo.dispose(); }
}
const pick = (o, names) => Object.fromEntries(names.split(' ').map((k) => [k, o[k]]));
