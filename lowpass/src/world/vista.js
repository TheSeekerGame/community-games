import * as THREE from 'three';
import { COMMON, U, TREES } from '../render/materials.js';
import { FOG } from '../render/pipeline.js';
import { smoothstep, TAU } from '../core/math.js';
import { height, forestDensity, autumn, WATER } from './terrain.js';
import { groundColor } from './chunks.js';
import { HOME, homeDist } from './home.js';

// The forest as it is seen from the Obelisk, which stands far higher over it than the trees
// are grown about the ship (chunks.js: 900 m every way). One mesh, still, laid over the
// crowns about the Obelisk: rings that widen as they go out, each of its squares about as
// large on the screen as the next. Its trees are drawn on it in the shader, one to each
// place a tree would stand, thick and thin as the forest is there. It is made a little at
// a time while the ship is near, kept, and drawn only from high up: there it takes the
// trees' place, so the view from the roof costs less than the forest does from among it.

const SECTORS = 240, REACH = 6400;
const FADE = [3400, 6200];                        // how far off it goes over into the haze
const STEP_MS = 1.5;                              // how long a frame it is worked on, as it is made
const NEARBY = 4500;                              // made once the ship is this near

const VERT = /* glsl */ `
attribute vec3 stand;
varying vec3 vWorld, vGround, vN, vStand;
varying vec2 vPlace;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vPlace = position.xz;
  vGround = color;
  vStand = stand;
  vN = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld, vGround, vN, vStand;
varying vec2 vPlace;
uniform vec2 uShip;
uniform vec3 uSkyHorizon, uFogLow, uConifer, uGold;
uniform float uHigh, uWide, uWater;
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
void main() {
  // under the ship's own trees it takes their place only once they have let go
  float a = mix(uHigh, uWide, smoothstep(740.0, 850.0, length(vWorld.xz - uShip)));
  if (bayer4(gl_FragCoord.xy) >= a) discard;
  vec3 v = normalize(uCamPos - vWorld), n = normalize(vN);
  // far off it goes over into what the sky is under the horizon (pipeline.js), and so has
  // no edge
  float away = smoothstep(${FADE[0]}.0, ${FADE[1]}.0, length(vWorld - uCamPos));
  vec3 haze = mix(uSkyHorizon, uFogLow * 0.9, smoothstep(0.0, 0.25, v.y));
  if (vStand.y < uWater) {
    float fres = pow(1.0 - clamp(v.y, 0.0, 1.0), 4.0);
    vec3 col = mix(vec3(0.045, 0.06, 0.07), mix(uSkyColor * 0.8, uFogColor, 0.55), 0.18 + 0.7 * fres);
    vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
    col += uSunColor * pow(max(dot(r, uSunDir), 0.0), 40.0) * 0.5;
    gl_FragColor = vec4(mix(col, haze, away), 1.0);
    return;
  }
  // how many pixels a tree is: smaller than that, the stand is drawn as a whole
  // (the places drawn a little askew, or they would show their rows)
  vec2 q = vPlace / 6.6 + vec2(soft(vPlace / 17.0), soft(vPlace / 19.0 + 5.2)) * 1.8;
  float px = max(length(dFdx(q)), length(dFdy(q)));
  float near = 1.0 - smoothstep(0.35, 0.95, px), mid = 1.0 - smoothstep(0.35, 0.95, px * 0.2);
  // stands a little thicker and thinner, lighter and darker, than the mesh can say
  float patch0 = soft(vPlace / 31.0) - 0.5, patch1 = soft(vPlace / 97.0 + 7.3) - 0.5;
  // and far off, where no tree is a pixel, a grain as fine as the pixels are, still on the
  // ground (two sizes of it, one going over into the next with the distance)
  float gl = log2(max(1.0, (px + length(vec2(length(dFdx(q)), length(dFdy(q)))) * 0.5) * 1.1)), g0 = floor(gl);
  float grain = mix(hash(floor(q / exp2(g0)) + g0 * 17.0), hash(floor(q / exp2(g0 + 1.0)) + g0 * 17.0 + 17.0), gl - g0) - 0.5;
  float dens = clamp(vStand.x + (patch0 * 0.45 * mid + patch1 * 0.2) * step(0.02, vStand.x), 0.0, 1.0);
  vec2 cell = floor(q);
  float h = hash(cell), h2 = hash(cell + 41.7);
  vec2 f = q - cell - 0.5 - (vec2(h2, fract(h * 7.3)) - 0.5) * 0.35;
  float d = length(f);
  float tree = step(h, dens) * (1.0 - smoothstep(0.3, 0.52, d));
  float cover = mix(smoothstep(0.12, 0.5, dens + grain * 0.4) * 0.86, tree, near);
  // a crown: lit on the side toward the sun, dark at its foot; or the run of them
  vec3 side = normalize(vec3(f.x, 0.16, f.y));
  vec3 flatN = normalize(vec3(n.x * 1.6, 0.9, n.z * 1.6));
  vec3 cn = normalize(mix(flatN, side, near * 0.85));
  float shade = mix(0.8 + (patch0 * mid + patch1) * 0.34 + grain * 0.5, (0.78 + h2 * 0.3) * (1.12 - d * 0.9), near);
  vec3 tint = mix(uConifer, uGold, vStand.z) * shade * lightAt(vWorld, cn, v, 1.0);
  vec3 floorC = vGround * mix(1.0, 0.72, dens) * lightAt(vWorld, n, v, 1.0);
  gl_FragColor = vec4(mix(mix(floorC, tint, cover), haze, away), 1.0);
}
`;

// what the trees of a place come to, from above: dark conifers, gold where a stand has turned
const CONIFER = 0x374a4e, GOLD = 0xa67c33;
const _g = new THREE.Color();

export class Vista {
  constructor(scene) {
    this.scene = scene;
    this.mesh = null;
    this.high = 0;            // 0..1: how far it has taken the trees' place under the ship
    this.wide = 0;            // and beyond them
    this.uniforms = { ...U, uShip: { value: new THREE.Vector2() }, uHigh: { value: 0 }, uWide: { value: 0 }, uWater: { value: WATER }, uSkyHorizon: FOG.uSkyHorizon, uFogLow: FOG.uFogLow, uConifer: { value: new THREE.Color(CONIFER) }, uGold: { value: new THREE.Color(GOLD) } };
    // the rings: close at first, wider as they go out
    const r = [0];
    while (r[r.length - 1] < REACH) r.push(r[r.length - 1] + Math.max(28, r[r.length - 1] * (TAU / SECTORS)));
    this.rings = r;
    this.next = 0;
    this.total = r.length * SECTORS;
  }

  // a little more of it: for so many milliseconds
  _make(ms) {
    const N = this.total;
    if (!this.pos) {
      this.pos = new Float32Array(N * 3); this.ground = new Float32Array(N * 3); this.stand = new Float32Array(N * 3);
    }
    for (const until = performance.now() + ms; this.next < N; this.next++) {
      if (this.next % 32 === 0 && performance.now() > until) return;
      const k = this.next, r = this.rings[Math.floor(k / SECTORS)], a = ((k % SECTORS) / SECTORS) * TAU;
      const u = Math.sin(a) * r, v = Math.cos(a) * r, x = HOME.x + u, z = HOME.z + v;
      const h = height(x, z), e = 9, dens = forestDensity(x, z, h);
      const steep = Math.hypot(height(x + e, z) - h, height(x, z + e) - h) / e;
      const full = dens * (1 - smoothstep(0.75, 1.15, h > 40 ? steep : 0));
      // (over the crowns, a little under their tips: the trees come up through it)
      this.pos.set([u, Math.max(h, WATER) + full * 13, v], k * 3);
      _g.setHex(groundColor(x, z, h, steep, dens));
      this.ground.set([_g.r, _g.g, _g.b], k * 3);
      // (how thick the forest is, how high the ground, how far the stand has turned)
      this.stand.set([full, h, autumn(x, z) * 0.75], k * 3);
    }
    this._build();
  }

  _build() {
    const g = new THREE.BufferGeometry(), R = this.rings.length, index = [];
    for (let i = 0; i < R - 1; i++) for (let s = 0; s < SECTORS; s++) {
      const a = i * SECTORS + s, b = i * SECTORS + ((s + 1) % SECTORS), c = a + SECTORS, d = b + SECTORS;
      if (i) index.push(a, c, b);
      index.push(b, c, d);
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.ground, 3));
    g.setAttribute('stand', new THREE.BufferAttribute(this.stand, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, vertexColors: true }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.scene.add(this.mesh);
    this.pos = this.ground = this.stand = null;
  }

  // ship: where it is; eye: the camera (render space); world: its trees step back for this.
  // Called once the camera has moved. Returns how far one is up out of the forest, 0..1.
  update(ship, eye, world, cam) {
    const ex = eye.x + world.origin.x, ez = eye.z + world.origin.z, d = homeDist(ex, ez);
    if (!this.mesh && d < NEARBY) this._make(ship.y > 300 ? Infinity : STEP_MS);
    // how high over the crowns the eye is
    const up = this.mesh && d < 1500 ? eye.y - Math.max(height(ex, ez), WATER) - 20 : 0;
    this.wide = smoothstep(70, 200, up);
    this.high = smoothstep(300, 520, up);
    TREES.uHigh.value = this.high;
    // (the trees' detail goes by how far off they are, and from up here that is down)
    TREES.uLift.value = Math.max(0, up - 120);
    world.hidden = this.high >= 1;
    if (this.mesh) {
      this.mesh.visible = this.wide > 0;
      this.mesh.position.set(HOME.x - world.origin.x, 0, HOME.z - world.origin.z);
      this.uniforms.uShip.value.set(ship.x - world.origin.x, ship.z - world.origin.z);
      this.uniforms.uHigh.value = this.high;
      this.uniforms.uWide.value = this.wide;
    }
    // the haze and the fog thin with height: from up there one sees the forest, far off
    const thin = smoothstep(120, 800, up);
    U.uHaze.value *= 1 - 0.88 * thin;
    U.uFogDensity.value *= 1 - 0.72 * thin;
    FOG.uAbove.value = this.wide;
    const far = this.wide > 0 ? 7200 : 2600;
    if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); }
    return this.wide;
  }
}
