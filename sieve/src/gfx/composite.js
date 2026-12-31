// The air, in one full-screen pass over the low-resolution picture: sky, sun, stars,
// aurora, clouds, sea, scattering, fog with shafts. Everything is worked out along each
// pixel's ray against the round world, so it holds from a flower to orbit without a seam.
// The scene's alpha is distance / 100 m (negative: the inside of the ship, left alone).
import * as THREE from '../three.js';
import { U, NOISE_GLSL, SUN_GLSL, MAX_LIGHTS } from './materials.js';
import { cellTexture } from './noise3d.js';

const C = (r = 0, g = 0, b = 0) => ({ value: new THREE.Vector3(r, g, b) });
export const A = {                                             // the air's own uniforms (U holds the shared ones)
  tScene: { value: null }, tStars: { value: null }, uStarRot: { value: new THREE.Matrix3() }, uStarPow: { value: 1 },
  uRight: C(1, 0, 0), uUpv: C(0, 1, 0), uFwd: C(0, 0, -1), uTan: { value: new THREE.Vector2(1, 0.6) }, uRes: { value: new THREE.Vector2(640, 360) },
  uAlt: { value: 10 }, uAirTop: { value: 1800 }, uHr: { value: 260 }, uBetaR: C(), uBetaM: { value: 0 }, uSunI: C(12, 12, 12), uSunCos: { value: 0.9990 }, uSunDisc: C(40, 38, 34), uMs: { value: 0.32 },
  uSigma: { value: 0.0007 }, uHazeH: { value: 420 }, uMist: { value: new THREE.Vector4(0.004, 70, 0.8, 0) }, uFogBase: { value: 0 }, uFogAmb: C(0.5, 0.55, 0.6), uFogSun: C(1, 1, 1),
  uTile: C(), uSea: { value: new THREE.Vector4(0, 0, 0.4, 1) },   // on, height, wave strength, clearness
  uWater: C(0.02, 0.08, 0.1), uAurora: { value: 0 }, uAurKind: { value: 0 }, uFar: { value: new THREE.Vector4(0, 0, 0, 0) }, uFarC: C(), uHigh: { value: new THREE.Vector4(4000, 0, 1, 0) }, uHighC: C(), uMet: { value: new THREE.Vector4(0, 1, 0, 0) }, uMetT: { value: new THREE.Vector4(1, 0, 0, 0) }, uMetC: C(1, 1, 1), uMetL: { value: 0.3 }, uWall: { value: new THREE.Vector4(1, 1, 0, 0) }, uWallC: C(), uWallN: { value: new THREE.Vector2(0, 0) }, uFogFrom: { value: 0 }, uGust: { value: new THREE.Vector4(0, 0, 0, 0) }, uHalo: { value: new THREE.Vector4(0, 0, 0, 0) }, uDuskA: { value: new THREE.Vector4(1, 1, 1, 0) }, uDuskB: C(0, 0, 0), uBowA: C(1, 0.8, 0.7), uBowB: C(0.7, 0.8, 1),  uAur1: C(0.3, 0.9, 0.7), uAur2: C(0.5, 0.3, 0.8),
  uClear: { value: new THREE.Vector4() }, uClearB: { value: new THREE.Vector2() },      // round here (from the eye), this far (m; 0: nowhere), fog hides less: how much less, and only above this height
  uSteps: { value: 12 }, uReflect: { value: 1 }, uSpace: { value: 0 }, uUnder: { value: 0 }, uCloudLit: C(1, 1, 1), uCloudDark: C(0.4, 0.45, 0.5), uFlash: { value: 0 }, uGlim: { value: new THREE.Vector4(0, 0, 0, 0) }, uGlimC: C(0.8, 0.88, 1), uLampFog: { value: 1 }, uMirror: { value: 0 }, uRelief: { value: 1 }, uVeil: { value: new THREE.Vector2(1, 0) }, uCaveAt: { value: new THREE.Vector4(0, 0, 0, 0) }, uCaveN: C(0, 1, 0), uCaveFog: { value: new THREE.Vector4(0, 0, 0, 0.02) },      // uVeil: how much fog stands before the stars (space/sky.js)
};
U.uTile = A.uTile;
A.tCells = { value: cellTexture() }; A.uShore = { value: new THREE.Vector4(0, 1, 0, 0) }; A.uShoreC = C(); A.uAxis = { value: new THREE.Vector4(0, 1, 0, 2) };      // the edge of the sea (planet/planet.js): ice, foam, how much its foam glows by night, and in what colour. uAxis: where its poles are, and from where on they are white

// which way a point of the picture looks, and where that way meets the shells of the round world
export const RAY_GLSL = /* glsl */`
float r0; vec3 up0;

vec3 rayAt(vec2 uv){ vec2 q = (uv * 2.0 - 1.0) * uTan; return normalize(uFwd + uRight * q.x + uUpv * q.y); }
// where a ray from the eye meets a shell of height h over the ground: nearest and farthest, or -1
vec2 shell(vec3 d, float h){
  float mu = dot(up0, d), a = uAlt - h, c = a * (uAlt + h + 2.0 * uR), b = r0 * mu, k = b * b - c;
  if (k < 0.0) return vec2(-1.0);
  k = sqrt(k); float t1 = b > 0.0 ? -b - k : c / (-b + k), t2 = b > 0.0 ? c / (-b - k) : -b + k;
  return vec2(t1, t2);
}
float altAt(float mu, float t){ float q = 2.0 * r0 * mu * t + t * t; return uAlt + q / (sqrt(max(0.0, r0 * r0 + q)) + r0); }
`;
export const MIST_GLSL = /* glsl */`
float mistAt(vec3 p, float h, float dt){                       // dt: how long the piece of the way is it is asked for
  float e = h - uFogBase; if (e > uMist.y * 8.0) return 0.0;   // up there it is a three thousandth of itself
  float m = uMist.x * (e < 0.0 ? 1.0 : exp(-e / uMist.y)); if (m * dt < 0.0015) return m;      // too little of it to be seen: no need to ask where its banks are
  vec3 q = (p + uTile) / 512.0 + vec3(uTime * 0.0011, -uTime * 0.0002, uTime * 0.0007);
  float n = texture(tNoise, q).r * 0.62 + texture(tNoise, q * 3.0 + vec3(0.0, uTime * 0.001, 0.0)).r * 0.38;
  return m * max(0.0, 1.0 + (n - 0.48) * 4.2 * uMist.z);
}`;

export const COMPOSITE_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
${NOISE_GLSL}
${SUN_GLSL}
uniform float uRelief; uniform vec2 uVeil; uniform vec4 uHalo, uGlim; uniform vec3 uGlimC; uniform vec3 uBowA, uBowB, uDuskB; uniform vec4 uDuskA; uniform vec4 uCaveAt, uCaveFog; uniform vec3 uCaveN; uniform sampler2D tScene; uniform samplerCube tStars; uniform mat3 uStarRot; uniform float uStarPow;
uniform vec3 uRight, uUpv, uFwd, uBetaR, uSunI, uSunDisc, uFogAmb, uFogSun, uTile, uWater, uAur1, uAur2, uSkyCol, uHorCol, uGndCol, uSunCol, uCloudLit, uCloudDark; uniform vec2 uTan, uRes;
uniform float uAlt, uAirTop, uHr, uBetaM, uSunCos, uSigma, uHazeH, uFogBase, uAurora, uAurKind, uTime, uMs, uReflect, uSpace, uUnder, uFlash, uLampFog, uMirror; uniform vec4 uMist, uSea; uniform int uSteps; uniform vec4 uClear; uniform vec2 uClearB; float clearK = 0.0;
uniform vec4 uLightPos[${MAX_LIGHTS}]; uniform vec3 uLightCol[${MAX_LIGHTS}];
varying vec2 vUv;
#ifdef FOGGED
FOG_GLSL
#endif
const float PI = 3.14159265;
${RAY_GLSL}float chap(float x, float mu){ float c = sqrt(1.5708 * x), m = c / ((c - 1.0) * abs(mu) + 1.0); if (mu >= 0.0) return m; float x0 = x * sqrt(max(0.0, 1.0 - mu * mu)); return 2.0 * sqrt(1.5708 * x0) * exp(min(40.0, x - x0)) - m; }

// light scattered by the air between ta and tb; T: what is left of what is behind
vec3 scatter(vec3 d, float ta, float tb, inout vec3 T, float open){
  if (uBetaM + uBetaR.g <= 0.0 || tb <= ta) return vec3(0.0);
  float mu = dot(up0, d), ms = dot(d, uSunDir), sm = dot(up0, uSunDir), od = 0.0, prev = ta; vec3 S = vec3(0.0), be = uBetaR + uBetaM;
  float pr = 0.0597 * (1.0 + ms * ms), g = 0.78, pm = 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * ms, 1.5) * 0.85 + 0.012;
  int N = tb - ta < 5000.0 ? 3 : 8;                              // a short way through clear air is nearly even
  for (int i = 0; i < N; i++) {
    float u = (float(i) + 1.0) / float(N), t1 = ta + (tb - ta) * mix(u, u * u, 0.6), t = 0.5 * (prev + t1), dt = t1 - prev; prev = t1;
    float h = max(0.0, altAt(mu, t)), den = exp(-h / uHr); od += den * dt * 0.5;
    float r = uR + h, m = (r0 * sm + t * ms) / r, os = den * uHr * chap(r / uHr, m);
    vec3 a = exp(-be * (od + os)), b = exp(-be * (od + uHr * den * 1.5)) * smoothstep(-0.28, 0.25, m);
    S += den * dt * ((uBetaR * pr + uBetaM * mix(0.06, pm, open)) * a + be * 0.0796 * uMs * b); od += den * dt * 0.5;
  }
  T *= exp(-be * od);
  return S * uSunI;
}
vec3 skyLite(vec3 d, vec3 up){ float e = dot(d, up), s = max(0.0, dot(d, uSunDir)); return mix(uHorCol, uSkyCol * 1.05, pow(clamp(e, 0.0, 1.0), 0.5)) + uSunCol * (0.03 * pow(s, 8.0) + 0.05 * pow(s, 64.0)); }

// columns of light that stand alone, in three rows one behind the other. Asked for by the way one looks, not marched through: so each is slim, and fades at both its ends
vec3 pillars(vec3 d, float e){
  float fl = sqrt(max(1e-5, 1.0 - e * e)); vec3 f = (d - up0 * e) / fl, s = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float D = i == 0 ? 5500.0 : i == 1 ? 9000.0 : 13500.0, n = float(i) * 0.37, h = altAt(e, D / fl); vec3 q = f * D / 8000.0 + n;
    float a = texture(tNoise, q * 0.17 + uTime * 0.0004).g, base = 3300.0 + 2600.0 * a, x = (h - base) / (4200.0 + 5000.0 * a); if (x <= 0.0 || x >= 1.0) continue;
    float c = texture(tNoise, q + up0 * (x * 0.035 + uTime * 0.0009)).r, l = smoothstep(0.6, 0.84, c) * (0.7 + 0.6 * texture(tNoise, q * 3.1 + up0 * uTime * 0.004).g);
    s += mix(uAur1, uAur2, smoothstep(0.08, 0.6, x)) * l * smoothstep(0.0, 0.28, x) * smoothstep(1.0, 0.35, x) * exp(-x * 1.6) * (2.6 - float(i) * 0.5);
  }
  return s;
}
// light hung high up at night. Seen from above it is lines or spots on the round world, drawn upwards. uAurKind: 0 curtains in folds, 1 one great arc, 2 columns
// that stand alone, 3 a comb of thin sheets. Nothing in it is ever thinner than one step of the march, so it is smooth without any grain.
// However many of them lie behind each other, the sky only glows: the night stays night
vec3 aurora(vec3 d){
  float e = dot(d, up0); if (uAurora < 0.01 || e < 0.03) return vec3(0.0); vec3 s = vec3(0.0), A = vec3(-0.36, 0.48, 0.8); int kind = int(uAurKind + 0.5); float j = 0.25 + 0.5 * bayer8(gl_FragCoord.xy), gap = kind == 1 ? 21000.0 : kind == 3 ? 1900.0 : 6200.0, fine = kind == 3 ? 0.1 : 0.035;
  if (kind == 2) s = pillars(d, e);
  else for (int i = 0; i < 12; i++) {
    float k = (float(i) + j) / 12.0; k *= k; float h = 4600.0 + k * 5200.0, run = 5200.0 * (2.0 * sqrt(k) / 12.0) * sqrt(1.0 - e * e) / (e + 0.05); vec3 u = normalize(d * ((h - uAlt) / (e + 0.05)) - uPlanet), q = u * uR / 45000.0;
    float on = kind == 1 ? 1.0 : smoothstep(kind == 3 ? 0.46 : 0.36, kind == 3 ? 0.7 : 0.62, texture(tNoise, q * 0.9 + 0.3 + uTime * 0.0004).r); if (on <= 0.0) continue;
    float w = texture(tNoise, q * 1.3 + vec3(0.0, uTime * 0.0007, 0.0)).r - 0.5, v = texture(tNoise, q * 5.5 + vec3(uTime * 0.0011, 0.0, 0.0)).r - 0.5, x = asin(clamp(dot(u, A), -1.0, 1.0)) * uR / gap + (w * (kind == 0 ? 2.6 : 5000.0 / gap) + v * (kind == 0 ? 0.42 : 1500.0 / gap)), wd = max(fine, run * 0.75 / gap), f = (abs(fract(x) - 0.5)) / wd; if (f > 2.8) continue;
    float l = exp(-f * f) * min(1.0, fine * 1.8 / wd + 0.12) * 1.5 * on * mix(0.75, 0.3 + 1.1 * texture(tNoise, q * 21.0 + vec3(0.0, uTime * 0.004, uTime * 0.003)).g, smoothstep(420.0, 120.0, run));
    s += mix(uAur1, uAur2, smoothstep(0.05, 0.6, k)) * l * exp(-k * 3.2) * smoothstep(0.0, 0.03, k) * (0.4 + 0.6 * sqrt(k) * 2.0);
  }
  s *= uAurora; return s * 0.11 / (1.0 + 1.2 * max(s.r, max(s.g, s.b))) * smoothstep(0.03, 0.2, e);
}

// a second layer, far above the clouds and thin as breath. It stands so high that the sun still reaches it when the ground is dark: then it is the last thing alight.
// uHigh: height, how strong, which kind (1 ripples, 2 combed, 3 veins)
uniform vec4 uHigh; uniform vec3 uHighC;
vec3 high(vec3 d){
  float e = dot(d, up0); if (e < 0.05) return vec3(0.0); vec3 p = d * shell(d, uHigh.x).y, u = normalize(p - uPlanet), q = u * uR * 0.00007 + uTime * vec3(0.00012, 0.0, 0.00007); float m, k, far = length(p);
  if (uHigh.z < 1.5) { m = smoothstep(0.4, 0.68, texture(tNoise, q * 0.9).r); float w = texture(tNoise, q * 2.3 + 0.3).r * 9.0, x = dot(q, vec3(70.0, 25.0, -80.0)) + w; k = 0.3 + 0.7 * mix(0.5, 0.5 + 0.5 * sin(x), smoothstep(26000.0, 9000.0, far)) * (0.6 + 0.8 * texture(tNoise, q * 3.1).g); }
  else if (uHigh.z < 2.5) { vec3 A = vec3(0.6, 0.35, -0.72); vec3 s = q - A * dot(q, A) * 0.93; float bend = texture(tNoise, q * 0.7 + 0.2).r - 0.5; s += bend * 0.25; m = smoothstep(0.42, 0.75, texture(tNoise, s * 1.3).r); k = 0.25 + 1.1 * mix(0.5, texture(tNoise, s * 6.0).g, smoothstep(30000.0, 9000.0, far)); }
  else { float n = abs(texture(tNoise, q * 1.6 + (texture(tNoise, q * 3.7).r - 0.5) * 0.12).r - 0.5), w = 0.034 + far * 1.3e-6; m = smoothstep(0.3, 0.6, texture(tNoise, q * 0.7 + 0.6).r); k = exp(-n * n / (w * w)) * min(1.0, 0.045 / w) * 0.85 + 0.16 * exp(-n * 14.0); }
  return uHighC * (uHigh.y * m * k * smoothstep(0.05, 0.24, e));
}
// what ice and drops in the air do with the sun. uHalo: a ring about it with a bright place on either side, a pillar over a low sun, a bow across from it, a second wider ring
float bell(float x){ return exp(-x * x); }
vec3 halo(vec3 d, float t){
  float s = dot(d, uSunDir), sm = dot(up0, uSunDir), e = dot(d, up0); vec3 c = vec3(0.0);
  if (uHalo.x + uHalo.w > 0.003 && s > 0.5) {
    float r = acos(min(1.0, s)) * 57.2958, side = bell((e - sm) * 24.0), in_ = smoothstep(20.6, 21.8, r), ring = in_ * exp(-max(0.0, r - 21.8) * 0.42);
    c += uHalo.x * mix(uBowA, uBowB, smoothstep(21.0, 24.0, r)) * (ring * 0.8 + in_ * exp(-max(0.0, r - 21.8) * 0.2) * side * 1.9 - (1.0 - in_) * 0.09 * smoothstep(9.0, 20.0, r));
    c += uHalo.w * mix(uBowA, uBowB, smoothstep(44.0, 47.5, r)) * smoothstep(43.6, 45.2, r) * exp(-max(0.0, r - 45.2) * 0.3) * 0.5;
  }
  if (uHalo.y > 0.003 && s > 0.3) { vec3 x = normalize(cross(uSunDir, up0)); float a = dot(d, x), h = e - sm; c += uHalo.y * uBowA * exp(-a * a * 1500.0) * (h > 0.0 ? exp(-h * 5.5) : exp(h * 30.0)) * 1.3; }
  if (uHalo.z > 0.003 && s < -0.5) { float r = acos(min(1.0, -s)) * 57.2958, k = smoothstep(150.0, 1500.0, t) * smoothstep(-0.02, 0.12, e + 0.03); c += uHalo.z * k * (mix(uBowB, uBowA, smoothstep(40.2, 42.6, r)) * smoothstep(39.6, 41.0, r) * smoothstep(43.4, 42.2, r) + 0.3 * mix(uBowA, uBowB, smoothstep(50.5, 53.5, r)) * smoothstep(50.0, 51.4, r) * smoothstep(54.4, 53.0, r) + 0.10 * uBowB * smoothstep(41.0, 38.0, r)); }
  return max(c, vec3(-0.2));
}
// the sun going down: one colour low about it, another in a belt across from it, over the shadow of the world itself. Only on the sky: the fog keeps its own light
vec3 dusk(vec3 c, vec3 d, float cl){
  float e = dot(d, up0), sm = dot(up0, uSunDir), az = dot(normalize(d - up0 * e + 1e-5), normalize(uSunDir - up0 * sm + 1e-5)), k = 0.5 + 0.5 * az, o = 1.0 - k, w = uDuskA.w; e = max(e, 0.0);
  // the vault goes deep, so that what is left of the light has something to stand against. About the sun lies a wide low fan of the one colour, thinning upwards into the other
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), fan = exp(-e * 2.1) * (0.18 + 0.82 * k * k), belt = o * o * bell((e - 0.34) * 4.0), high = smoothstep(0.12, 0.85, e + 0.25 * o);
  vec3 to = mix(uDuskB, uDuskA.rgb, smoothstep(0.16, 0.62, fan));
  c = mix(c, l * to, w * clamp(0.35 + fan * 0.75 + belt * 0.5, 0.0, 0.92)) * (1.0 - w * (1.0 - cl) * (0.3 + 0.3 * high + 0.2 * o * o * exp(-e * e * 90.0)));
  return c + l * w * (uDuskA.rgb * (0.75 * exp(-e * 3.0) * k * k + 0.35 * k * bell((e - 0.36) * 3.6)) + uDuskB * belt * 0.6);
}
// what falls far off, hung under the cloud it comes from: three sheets one behind the other, leaning with the wind, thinner towards the ground
uniform vec4 uFar; uniform vec3 uFarC;
vec3 farFall(vec3 c, vec3 d, float t){
  float e = dot(d, up0), fl = sqrt(max(1e-4, 1.0 - e * e)); if (e < -0.01 || e * 1800.0 > uCloud.x * fl) return c; vec3 f = (d - up0 * e) / fl; float x = dot(f, uFront.xyz), y = dot(f, cross(up0, uFront.xyz)), s = max(0.0, dot(d, uSunDir)), h, dd, r; vec3 lit = uFarC + uSunCol * (0.2 * pow(s, 10.0) + 0.05 * max(0.0, -dot(d, uSunDir)));
  for (int i = 2; i >= 0; i--) {
    dd = i == 0 ? 1800.0 : i == 1 ? 2800.0 : 4400.0; if (dd > t * fl) continue; h = (uAlt + dd * e / fl) / uCloud.x; if (h > 1.0) continue; r = smoothstep(0.1, 0.6, along(uAheadR, uFront.w, dd * x)); if (r <= 0.0) continue;
    vec2 q = vec2(x, y) * dd; float g = float(i) * 0.37, big = texture(tNoise, vec3(q * 0.00011, g + uTime * 0.0006)).r, thin = texture(tNoise, vec3((q + vec2(h * 900.0, 0.0)) * 0.00042, g + h * 0.05 + uTime * 0.0016)).g;
    c = mix(c, lit, uFar.w * r * smoothstep(0.34, 0.62, big) * (0.35 + 1.1 * smoothstep(0.25, 0.75, thin)) * smoothstep(1.0, 0.5, h + (thin - 0.4) * 0.5 * h) * smoothstep(1.0, 0.9, h) * (0.35 + 0.65 * smoothstep(0.0, 0.6, h)) * 0.9);
  }
  return c;
}
// a front of dust, ash or spores, standing on the ground across the way the wind comes. uWall: how far it is, how high, how thick, how soft
// uWallN.x: over how many meters what stands in it goes under (0: at once), .y: how much of its smaller billows is seen, as it is near
uniform vec4 uWall; uniform vec3 uWallC; uniform vec2 uWallN; uniform float uFogFrom; uniform vec4 uGust;
vec3 wall(vec3 c, vec3 d, float t, float mu){
  float k = dot(d, uFront.xyz); if (k < 0.04) return c; float tw = uWall.x / k, tb = tw; if (uWallN.x > 0.0) { vec3 q = d * min(tw, 9000.0); float y0 = dot(q, cross(up0, uFront.xyz)); tb -= min(0.4 * tw, 70.0) * texture(tNoise, vec3(y0 * 0.0031, uTime * 0.004, 0.4)).r * uWallN.y; } if (tb > t || tw > 16000.0) return c; vec3 p = d * tw; float h = altAt(mu, tw) - uFogBase, y = dot(p, cross(up0, uFront.xyz)); if (h > uWall.y * 1.4) return c;
  float T = uTime * 0.004; vec3 q = vec3(y * 0.8 + h * 0.45, h * 1.2 - y * 0.33, y * 0.5 - h * 0.3), v = vec3(T, -T * 2.0, 0.3), o = vec3(0.045, 0.06, -0.02);      // askew to the grain of the noise, or it shows as squares
  float a = texture(tNoise, q * 0.00016 + v.zxx * 0.5).r, b = texture(tNoise, q * 0.0006 + v).r * 0.7 + texture(tNoise, q * 0.0013 + v).r * 0.3, b2 = texture(tNoise, q * 0.0006 + v + o).r * 0.7 + texture(tNoise, q * 0.0013 + v + o).r * 0.3;
  float top = uWall.y * (0.35 + 0.85 * a + 0.55 * (b - 0.5)), al = smoothstep(top, top * (1.0 - uWall.w), h) * uWall.z, s = max(0.0, dot(d, uSunDir));
  vec3 w = uWallC * max(0.2, 0.34 + 0.42 * h / max(top, 1.0) + (b - b2) * 2.6) + uSunCol * (0.03 + 0.3 * pow(s, 8.0)) * uWallC;
  if (uWallN.x > 0.0) {                                        // one that will be here: heads that boil up out of it, nearer ones over farther ones, and a skirt that runs ahead along the ground
    vec3 r = vec3(y * 0.8 + h * 0.55, h * 0.9 - y * 0.4, y * 0.35 + 90.0), m = vec3(0.13, -0.31, 0.21) * uTime * 0.02; float e = texture(tNoise, r * 0.0021 + m).r, f = texture(tNoise, r * 0.0063 + m * 2.0 + e * 0.12).r, e2 = texture(tNoise, r * 0.0021 + m + o * 0.8).r;
    top *= 1.0 + 0.32 * (e - 0.5); al = smoothstep(top, top * (1.0 - uWall.w * 0.5), h + (f - 0.5) * 90.0 * uWallN.y) * uWall.z; w *= max(0.55, 1.0 + ((e - e2) * 2.0 + (f - 0.5) * 0.7) * uWallN.y); w = mix(w * 0.5, w * 1.1, smoothstep(0.0, 0.55, h / max(top, 1.0))); if (uWall.x < 700.0) { float g = texture(tNoise, r * 0.019 + m * 7.0).r * 0.7 + texture(tNoise, r * 0.047 + m * 14.0).r * 0.3, skirt = smoothstep(60.0, 0.0, h - g * 70.0) * smoothstep(500.0, 150.0, uWall.x); w *= max(0.6, 1.0 + (g - 0.48) * 1.3 * smoothstep(700.0, 250.0, uWall.x)); w = mix(w, uWallC * (0.62 + 0.5 * g), skirt * 0.75); }      // close to, smaller heads in the large ones, and dust rolling at its foot
    al *= smoothstep(0.04, 0.42, k) * smoothstep(0.0, uWallN.x, t - tb + (f - 0.4) * uWallN.x); w = mix(uFogAmb, w, exp(-uSigma * tw));
  }
  return mix(c, w, al);
}
// a slow falling light, one at a time: its head, the way it goes, how bright the head and how bright the train it leaves
uniform vec4 uMet, uMetT; uniform vec3 uMetC; uniform float uMetL;
vec3 meteor(vec3 d){
  float s = dot(d, uMet.xyz); if (s < 0.3) return vec3(0.0); float x = dot(d, uMetT.xyz), y = dot(d, cross(uMet.xyz, uMetT.xyz)), px = 2.0 * uTan.y / uRes.y, w = max(0.0011, px * 0.9), b = clamp(-x / uMetL, 0.0, 1.0), wt = w * (0.7 + 1.6 * b);
  float head = exp(-(x * x + y * y) / (w * w * 5.0)) * 5.0 + 0.0009 / (0.0009 + x * x + y * y) * 0.12, train = x < 0.0 ? exp(-y * y / (wt * wt)) * (1.0 - b) * (1.0 - b) * smoothstep(0.0, 0.004, -x) : 0.0;
  return mix(vec3(1.0), uMetC, 0.35) * head * uMet.w + uMetC * train * uMetT.w;
}
vec3 background(vec3 d){
  vec3 c = textureLod(tStars, uStarRot * d, 0.0).rgb * uStarPow;
  float s = dot(d, uSunDir), w = 1.0 - uSunCos;                // the sun: a disc with a darker rim, and its light about it
  float rr = (1.0 - s) / w; c += uSunDisc * (smoothstep(1.04, 0.96, rr) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - min(rr, 1.0)))) + 0.02 / (0.25 + rr * rr * 0.6) * step(0.0, s));
  return c;
}
${MIST_GLSL}
// the sea: found on the ray, never built
uniform sampler3D tCells; uniform vec4 uShore; uniform vec3 uShoreC; uniform vec4 uAxis;
vec3 sea(vec3 d, float tw, vec3 under, float tFloor, bool sky){
  vec3 p = d * tw, up = normalize(p - uPlanet), q = p + uTile; float far = tw * (0.0016 + 0.0004 / max(0.02, abs(dot(d, up))));
  float a = 1.0 / (1.0 + far * 0.35), b = 1.0 / (1.0 + far * 3.0), T = uTime;
  vec2 w1 = vec2(texture(tNoise, q * 7.0 / 512.0 + vec3(T * 0.011, 0.0, T * 0.007)).g, texture(tNoise, q * 7.0 / 512.0 + vec3(0.37 - T * 0.008, 0.5, T * 0.012)).g) - 0.5;
  vec2 w2 = vec2(texture(tNoise, q * 33.0 / 512.0 + vec3(T * 0.05, 0.1, -T * 0.03)).g, texture(tNoise, q * 33.0 / 512.0 + vec3(-T * 0.04, 0.6, T * 0.045)).g) - 0.5;
  vec3 e = normalize(cross(up, vec3(0.31, 0.2, 0.93))), f = cross(up, e); vec2 w = (w1 * a * 0.34 + w2 * b * 0.22) * uSea.z;
  vec3 n = normalize(up + e * w.x + f * w.y);
  float deep = sky ? 400.0 : max(0.0, tFloor - tw), vz = max(0.03, -dot(d, up)), z = deep * vz;
  float fr = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(n, -d)), 5.0); fr = mix(fr, 0.03 + 0.97 * pow(1.0 - vz, 5.0), 0.35) * 0.92; fr = max(fr, uMirror * (1.0 - 0.45 * vz)); if (uMirror > 0.0) fr *= min(1.0, 0.25 + 1.25 * uMirror);      // a sheet that mirrors little is a dark one: oil
  vec3 k = mix(vec3(0.55, 0.2, 0.16), vec3(0.10, 0.045, 0.04), uSea.w); vec3 abs3 = exp(-k * deep);
  float sun = shadowFar4(p, 10.0) * shadowCloud(p);
  vec3 body = uWater * (uSkyCol * 1.3 + uHorCol + uSunCol * 0.25 * sun * max(0.0, dot(up, uSunDir)));
  vec3 c = under * abs3 + body * (1.0 - abs3);
  // shallow water has the colour of its own light in it, in two or three washes as it gets deeper
  float wob = 0.5, edge = 0.0, fine = 1.0 - smoothstep(120.0, 420.0, tw), day = dot(uSunCol, vec3(0.2)) * sun * max(0.0, dot(up, uSunDir)); vec3 lit = uSkyCol * 0.7 + uHorCol * 0.5 + uSunCol * 0.3 * sun * max(0.0, dot(up, uSunDir));
  if (!sky && z < 14.0 && uMirror <= 0.0) {
    wob = texture(tNoise, q * 19.0 / 512.0 + vec3(0.0, T * 0.02, 0.0)).g; float zz = z * (0.8 + 0.4 * wob), wv = 0.06 + far * 0.4, wash = (smoothstep(0.55 - wv, 0.55 + wv, zz) + smoothstep(1.7 - wv, 1.7 + wv, zz) + smoothstep(4.2 - wv * 2.0, 4.2 + wv * 2.0, zz)) / 3.0;
    vec3 hue = uWater / max(uWater.r, max(uWater.g, uWater.b)); c += hue * lit * (0.16 * uSea.w + 0.05) * (1.0 - exp(-z * 1.4)) * exp(-z * 0.32) * (1.0 - 0.35 * wash); c *= 1.0 - 0.10 * wash * exp(-z * 0.2);
  }
  vec3 r = reflect(d, n); if (dot(r, up) < 0.02) r = normalize(r + up * (0.02 - dot(r, up)));
  vec3 refl = skyLite(r, up);
  if (uCloud.y > 0.02) { float tc = (uCloud.x - uAlt) / max(0.05, dot(r, up)); refl = mix(refl, mix(uCloudDark, uCloudLit, 0.4), cloudCover(p + r * tc) * 0.5 * smoothstep(0.03, 0.3, dot(r, up)) * (1.0 - smoothstep(300.0, 2200.0, tw))); }
  if (uMirror > 0.0) refl += textureLod(tStars, uStarRot * r, 0.0).rgb * uStarPow * uVeil.x + uSunDisc * smoothstep(uSunCos - (1.0 - uSunCos) * 0.3, uSunCos + (1.0 - uSunCos) * 0.2, dot(r, uSunDir)) * 0.6;      // a still sheet holds the whole sky
  if ((uReflect > 0.5 || uMirror > 0.0) && uSpace < 0.5) {     // what stands on the far shore, found on the screen
    float t = 1.5 + tw * 0.02; vec3 hit = vec3(0.0); float got = 0.0;
    for (int i = 0; i < 14; i++) {
      vec3 s = p + r * t; float zc = dot(s, uFwd); if (zc < 0.1) break;
      vec2 uv = vec2(dot(s, uRight), dot(s, uUpv)) / zc / uTan * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) break;
      vec4 sc = textureLod(tScene, uv, 0.0); float ds = abs(sc.a) * 100.0, ls = length(s);
      if (sc.a > 0.0 && ds < ls && ls - ds < t * 0.45 + 2.0) { hit = sc.rgb; vec2 ed = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - uv); got = ed.x * ed.y; break; }
      t *= 1.42;
    }
    refl = mix(refl, hit, got * 0.9);
  }
  c = mix(c, refl, fr);
  vec3 H = normalize(uSunDir - d); c += uSunCol * (pow(max(0.0, dot(n, H)), mix(90.0, 500.0, a)) * 6.0 * sun * a + pow(max(0.0, dot(n, H)), 40.0) * 0.12 * sun);
  // foam and ice ask how deep the ground lies, not a plant that stands on it: where the map of heights says it is deep, they stay away
  float zg = z; if (uLocalOn > 0.5 && !sky) { vec2 lu = localUV(p); if (all(greaterThan(lu, vec2(0.01))) && all(lessThan(lu, vec2(0.99)))) { float g = uSea.y - texture(tLocal, lu).r; zg = max(z, mix(g * 0.7 - 0.9, g * 0.95, smoothstep(1.0, 2.4, g))); } }
  // the shore breathes: a front that comes and goes, lace behind it, and now and then a line that rolls in from further out
  if (fine > 0.0 && uMirror <= 0.0 && !sky && zg < 2.2) {
    float beat = sin(T * 0.55 + wob * 7.0), at = 0.17 + 0.09 * beat, wz = 0.018 + far * 0.25 * vz, lace = texture(tCells, q * 131.0 / 512.0 + vec3(T * 0.004, wob * 0.11, 0.0)).r + (texture(tNoise, q * 41.0 / 512.0 + vec3(T * 0.006, 0.0, 0.0)).g - 0.44) * 0.7, roll = fract(T * 0.045 + wob * 0.5 + texture(tNoise, q * 3.0 / 512.0).r), z2 = mix(1.5, 0.28, roll);
    edge = max(smoothstep(0.045 + wz, 0.02, abs(z - at)), smoothstep(at + wz, at - wz, z) * smoothstep(0.20, 0.08, lace * (0.5 + z / at)) * 0.75);
    edge = max(edge, smoothstep(0.05 + wz * 1.5, 0.015, abs(z - z2)) * smoothstep(0.0, 0.25, roll) * smoothstep(1.0, 0.75, roll) * smoothstep(0.46, 0.56, wob) * 0.6) * fine * uShore.y * smoothstep(0.9, 0.4, zg - z);
    c = mix(c, lit * 1.05, edge * 0.8);
    if (uShore.z > 0.0) c += uShoreC * (0.65 * uShore.z * edge * (1.0 - smoothstep(0.03, 0.5, dot(uSunCol + uSkyCol, vec3(0.33)))));
  }
  // ice: a shelf along the shore, broken up further out into floes that get smaller and fewer
  float pole = smoothstep(uAxis.w - 0.03, uAxis.w + 0.03, abs(dot(up, uAxis.xyz)) + (texture(tNoise, q / 512.0).r - 0.5) * 0.03);
  if (uShore.x + pole > 0.0 && !sky) {
    float big = texture(tNoise, q * 5.0 / 512.0 + 0.21).r, ff = 0.03 + far * 0.35, lie = 0.03 + smoothstep(0.6, 9.0, zg / (0.35 + 1.3 * max(uShore.x, pole) * big)) * 0.85; lie = mix(lie, min(lie, 0.10 + 0.5 * big), pole); vec4 ce = texture(tCells, q * 17.0 / 512.0 + (wob - 0.5) * 0.006), c2 = texture(tCells, q * 53.0 / 512.0 + 0.4);
    float a1 = smoothstep(lie, lie + ff, ce.r), a2 = smoothstep(lie + 0.12, lie + 0.12 + ff * 3.0, c2.r) * (1.0 - a1), al = max(a1, a2 * 0.85) * (1.0 - smoothstep(1.2, 5.0, far)), rim = 1.0 - smoothstep(0.02, 0.05 + ff, ce.r - lie);
    vec3 ic = mix(vec3(0.80, 0.88, 0.92), vec3(0.62, 0.76, 0.84), clamp(ce.g * 0.7 + (1.0 - a1) * 0.3, 0.0, 1.0)) * (uSkyCol * 0.75 + uHorCol * 0.35 + uSunCol * (0.75 * sun * max(0.0, dot(up, uSunDir)))) * (0.92 + 0.14 * rim * a1 + 0.12 * (wob - 0.5)); c = mix(c, ic, max(al * 0.94, 0.62 * pole * smoothstep(1.2, 5.0, far)));
  }
  return c;
}

float occlusion(vec2 uv, vec3 d, float t){
  if (t > 160.0) return 1.0;
  vec2 px = (1.0 + floor(uRes.y / 500.0)) / uRes; vec3 P = d * t;      /* distances are kept in half precision: from one fine pixel to the next they lie, and flat ground gets rings */
  float tx1 = abs(textureLod(tScene, uv + vec2(px.x, 0.0), 0.0).a) * 100.0, tx2 = abs(textureLod(tScene, uv - vec2(px.x, 0.0), 0.0).a) * 100.0, ty1 = abs(textureLod(tScene, uv + vec2(0.0, px.y), 0.0).a) * 100.0, ty2 = abs(textureLod(tScene, uv - vec2(0.0, px.y), 0.0).a) * 100.0;
  vec3 dx = abs(tx1 - t) < abs(tx2 - t) ? rayAt(uv + vec2(px.x, 0.0)) * tx1 - P : P - rayAt(uv - vec2(px.x, 0.0)) * tx2;
  vec3 dy = abs(ty1 - t) < abs(ty2 - t) ? rayAt(uv + vec2(0.0, px.y)) * ty1 - P : P - rayAt(uv - vec2(0.0, px.y)) * ty2;
  vec3 n = normalize(cross(dx, dy)); float R = 0.25 + t * 0.022, sr = clamp(R / t / uTan.y * 0.5, px.y * 2.0, 0.09), o = 0.0, a0 = bayer4(gl_FragCoord.xy) * 6.2832;
  for (int i = 0; i < 6; i++) {
    float a = a0 + float(i) * 2.399963, k = sqrt((float(i) + 0.6) / 6.0); vec2 q = uv + vec2(cos(a) * uTan.y / uTan.x, sin(a)) * sr * k; float ts = abs(textureLod(tScene, q, 0.0).a) * 100.0;
    vec3 v = rayAt(q) * ts - P; float l2 = dot(v, v); o += max(0.0, dot(n, v) / sqrt(l2 + 1e-5) - 0.12) / (1.0 + l2 / (R * R) * 1.5);
  }
  return 1.0 - clamp(o / 6.0 * 2.2, 0.0, 0.8) * (1.0 - smoothstep(90.0, 160.0, t));
}

void main(){
  vec4 s = texture2D(tScene, vUv); r0 = length(uPlanet); up0 = -uPlanet / r0;
  vec3 d = rayAt(vUv); bool sky = s.a > 5e4; float t = sky ? 1e9 : abs(s.a) * 100.0; float mu = dot(up0, d), jit = bayer8(gl_FragCoord.xy);
  vec3 c = s.rgb;
  if (s.a < 0.0) { c *= mix(1.0, occlusion(vUv, d, t), 0.8); gl_FragColor = vec4(c, 1.0); return; }
  // looking into one from outside: past the mouth it is the cave's dark that thickens, not the day's haze
  if (uCaveAt.w < 0.0) { float zc = dot(d, uCaveN), tp = dot(uCaveAt.xyz, uCaveN) / (abs(zc) < 1e-4 ? 1e-4 : zc); vec3 q = d * tp - uCaveAt.xyz; if (zc < 0.0 && t > tp && dot(q, q) < uCaveAt.w * uCaveAt.w && !sky) { tp = max(tp, 0.0); float left = exp(-(t - tp) * uCaveFog.w); c = c * left + uCaveFog.rgb * (1.0 - left); t = max(tp, 0.05); } }
  // inside a cave (src/caves): uCaveAt is its mouth and how wide (0: we are outside). What is seen through the mouth goes on below, the rest stands in the cave's own dark
  if (uCaveAt.w > 0.0) {
    float zc = dot(d, uCaveN), tp = dot(uCaveAt.xyz, uCaveN) / (abs(zc) < 1e-4 ? 1e-4 : zc); vec3 q = d * tp - uCaveAt.xyz;
    if (!(zc > 0.0 && tp > 0.0 && t > tp && dot(q, q) < uCaveAt.w * uCaveAt.w)) {
      if (sky) { c = vec3(0.0); t = 60.0; } else c *= mix(1.0, occlusion(vUv, d, t), 0.75); float left = exp(-t * uCaveFog.w); c = c * left + uCaveFog.rgb * (1.0 - left);
      for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) break; float b = dot(l.xyz, d), q2 = max(0.3, dot(l.xyz, l.xyz) - b * b), q1 = sqrt(q2); if (q1 > l.w) continue; float I = (atan((min(t, b + l.w) - b) / q1) + atan(b / q1)) / q1; c += uLightCol[i] * max(0.0, I) * 0.0032 * (1.0 - q1 / l.w); }
      gl_FragColor = vec4(max(c, vec3(0.0)), 1.0); return;
    }
  }
  bool wet = uSea.x > 0.5; float below = wet ? uSea.y - uAlt : -1.0;      // under water when positive
  if (below > 0.0) {
    if (sky) c = background(d); else c *= mix(1.0, occlusion(vUv, d, t), 0.75);
    vec2 sh = shell(d, uSea.y); float tw = sh.y; bool out_ = tw < t;
    if (out_) { float wob = texture(tNoise, (d * tw + uTile) * 11.0 / 512.0 + vec3(0.0, uTime * 0.03, 0.0)).g; float lens = smoothstep(0.62, 0.78, mu + (wob - 0.5) * 0.2); c = mix(uWater * uSkyCol * 1.5, (uSkyCol + uSunCol * 0.4) * (0.6 + 1.2 * smoothstep(0.55, 0.8, wob)), lens); t = tw; }
    float dep = below + 1.0; vec3 kk = vec3(0.17, 0.062, 0.056) * mix(1.35, 0.62, uSea.w), vis = exp(-kk * t);
    float ray = 0.0; for (int i = 0; i < 6; i++) { vec3 p = d * (min(t, 34.0) * (float(i) + jit) / 6.0); ray += smoothstep(0.55, 0.85, texture(tNoise, ((p + uTile) - uSunDir * (dot(p, up0) / max(0.2, dot(up0, uSunDir)))) * 21.0 / 512.0 + vec3(0.0, uTime * 0.02, 0.0)).g); }
    vec3 amb = uWater * (uSkyCol * 1.6 + uSunCol * (0.16 + 0.35 * ray / 6.0)) * exp(-kk * dep * 0.55) * 1.6;
    c = c * vis + amb * (1.0 - vis); gl_FragColor = vec4(c, 1.0); return;
  }
  float tb0 = t, tw = -1.0; bool dry = sky; if (wet) { vec2 sh = shell(d, uSea.y); if (sh.x > 0.0 && sh.x < t) { tw = t = sh.x; sky = false; } }

  // fog first: near the ground, in banks, lit where the sun gets in. What it hides need not be painted
  float tau = 0.0, fa = -1.0, hTop = 0.0, gone = 1.0, vk = 1.0; vec3 L = vec3(0.0), S = vec3(0.0); bool fog = false, lit = uSpace < 0.5 && uFogSun.r + uFogSun.g + uFogSun.b > 0.0;
  if (uSigma + uMist.x > 0.0) {
    hTop = uFogBase + max(uHazeH * 4.0, uMist.y * 5.0); vec2 f = shell(d, hTop); fa = uAlt > hTop ? f.x : uFogFrom; float fb = min(t, f.y);
    if (f.y > 0.0 && fa >= 0.0 && fb > fa) {
      fog = true; float cs = dot(d, uSunDir), g = 0.72, ph = 0.35 + 0.65 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cs, 1.5) * 0.5;
#ifdef FOGGED                                                  // from what gfx/mist.js has worked out before
      float reach = min(fb, uLayer.z); vec3 F = fogTo(vUv, reach); L = uFogAmb * F.x + uFogSun * (ph * F.y); tau = F.z;
#else
      float inCloud = uCloud.y > 0.02 ? 1.0 - smoothstep(120.0, 420.0, abs(uCloud.x - uAlt)) : 0.0;
      float reach = min(fb - fa, 5.2 / (uSigma + uMist.x * 0.25)), prev = 0.0; int N = min(uSteps, 6 + int(reach * 0.08)); float n = float(N);      // a short way needs few steps
     
      float clNear = lit ? shadowCloud(d * (fa + reach * 0.06)) : 1.0, clFar = lit ? shadowCloud(d * (fa + reach * 0.45)) : 1.0, was = 1.0;
      for (int i = 0; i < N; i++) {
        float u = (float(i) + 1.0) / n, x1 = reach * u * u, x = mix(prev, x1, jit), dt = x1 - prev; prev = x1; float tt = fa + x; vec3 p = d * tt; float h = altAt(mu, tt);
        float den = uSigma * exp(-max(0.0, h - uFogBase) / uHazeH) + (x < 3500.0 ? mistAt(p, h, dt) : 0.0); if (inCloud > 0.0 && x < 700.0) den += inCloud * 0.012 * cloudCover(p) * max(0.0, 1.0 - abs(uCloud.x - h) / 110.0);
        float gu = 1.0; if (uGust.w > 0.0) { vec3 q = (p + uTile - uGust.xyz) / 512.0; float g = texture(tNoise, q * 5.0).r * 0.65 + texture(tNoise, q * 13.0).r * 0.35 - 0.48; den *= max(0.5, 1.0 + g * 5.0 * uGust.w); gu = max(0.35, 1.0 + g * 3.6 * uGust.w); }      // a storm goes by in gusts: thick and thin, light and dark
        float left = exp(-tau), a = left * (1.0 - exp(-den * dt)); if (left < 0.012) break;
        if (a > 0.006 && x < 900.0 && lit) was = shadowFar3(p, 10.0 + 16.0 * jit); else if (x >= 900.0) was = 1.0;       // shafts, where there is fog to show them
        L += a * gu * (uFogAmb * (0.5 + 0.5 * smoothstep(-60.0, 260.0, h - uFogBase + mu * 220.0)) + uFogSun * ph * was * mix(clNear, clFar, u)); tau += den * dt;
      }
#endif
      if (fb - fa > reach) { float x = fb - fa - reach, h = altAt(mu, fa + reach + x * 0.3), den = uSigma * exp(-max(0.0, h - uFogBase) / uHazeH); float a = exp(-tau) * (1.0 - exp(-den * x)); L += a * (uFogAmb * (0.5 + 0.5 * smoothstep(-60.0, 260.0, h - uFogBase + mu * 220.0)) + uFogSun * ph * 0.8); tau += den * x; }
      vk = sky || t > 4e4 ? mix(1.0, uVeil.x, smoothstep(0.0, 0.35, mu)) : 1.0; gone = exp(-tau * vk);
      // what goes by high over the land (moments/) stands out of it a little: a great dark shape long before one sees what it is
      if (uClear.w > 0.0 && !sky && t < 4e4 && altAt(mu, t) > uClearB.y) { float k = uClearB.x * (1.0 - smoothstep(0.8, 1.0, length(d * t - uClear.xyz) / uClear.w)); clearK = max(k, 0.0); if (k > 0.0) { float g1 = exp(-tau * vk * (1.0 - k)); L *= gone < 0.999 ? (1.0 - g1) / (1.0 - gone) : 1.0; gone = g1; } }
    }
  }
  if (fog && gone < 0.012 && fa <= uFogFrom && dot(d, uSunDir) < 0.9) c = L / (1.0 - gone);      // not a hundredth of it comes through: then it may as well be fog
  else {
  if (dry) c = background(d); else c *= mix(1.0, occlusion(vUv, d, tb0), 0.75);
  if (tw > 0.0) c = sea(d, tw, dry ? uWater * uHorCol : c, tb0, dry);
  vec2 top = shell(d, uAirTop); float ta = uAlt > uAirTop ? max(0.0, top.x) : 0.0, tb = min(t, top.y); bool air = top.y > 0.0 && (uAlt <= uAirTop || top.x > 0.0) && ta < t;
  if (sky && air) c += aurora(d);
  if (sky && uMet.w + uMetT.w > 0.002) c += meteor(d);
  vec3 last = uHigh.y > 0.002 && sky ? high(d) : vec3(0.0);
  // clouds: a shell with some depth, lit through
  float clouded = 0.0, shade = 0.0;
  if (uCloud.y > 0.02 && air) {
    vec2 q = shell(d, uCloud.x); float tc = uAlt < uCloud.x ? q.y : q.x;
    if (tc > 0.0 && tc < t && (uAlt >= uCloud.x || sky || tc < t)) {
      vec3 p = d * tc; float n = cloudN(p), cy = cloudY(p), cv = coverOf(n, cy);
      if (cv > 0.01) {
        // its underside in relief: a swelling turned to the sun is light, the far side of it dark, the thick of it darker still
        vec3 u = normalize(p - uPlanet); float sl = dot(u, uSunDir), slope = uRelief > 0.0 ? (cloudN(p + normalize(uSunDir - u * sl * 0.98) * 260.0) - n) * uRelief : 0.0, deep = clamp((n - 0.78 + cy * 0.62) * 2.2, 0.0, 1.0), to = pow(max(0.0, dot(d, uSunDir)), 6.0), dark = clamp(0.12 + deep * 0.8 + slope * (uCloud.w > 2.5 && uCloud.w < 3.5 ? 5.2 : 3.6) + uCloud.z * 0.4, 0.0, 1.0);
        dark = mix(dark, (floor(dark * 4.0) + smoothstep(0.3, 0.7, fract(dark * 4.0))) * 0.25, uCloud.w > 5.5 || (uCloud.w > 2.5 && uCloud.w < 3.5) ? 0.0 : 0.6);      // in few tones, as if washed on. What is smooth stays smooth: on it a tone would end in a line
        // the edge of what is coming: a dark shelf, that rises out of the haze and goes over
        float shelf = uFar.w > 0.0 ? max(0.0, smoothstep(0.08, 0.5, along(uAheadR, uFront.w, dot(p, uFront.xyz)) + (n - 0.5) * 0.4) - smoothstep(0.08, 0.5, uFront.w)) : 0.0; dark = mix(dark, 1.0, shelf * 0.85);
        vec3 cc = mix(uCloudLit * (0.62 + 0.9 * to), uCloudDark, dark); cc += uCloudLit * pow(max(0.0, dot(d, uSunDir)), 24.0) * (1.0 - cv) * 1.6;
        if (uGlim.w > 0.002) { vec3 v = p - uGlim.xyz; float in_ = smoothstep(0.1, 0.62, n - 0.78 + cy * 0.62); cc += uGlimC * uGlim.w * (exp(-dot(v, v) * 6e-7) + 0.35 * exp(-dot(v, v) * 1.2e-7)) * in_ * (1.5 - 0.5 * dark); }      // lit from inside: the thick of it glows, its thin edges stay as they were
        float graze = smoothstep(0.0, 0.09, abs(dot(d, u))); float al = clamp(cv * (uCloud.w > 5.5 || (uCloud.w > 2.5 && uCloud.w < 3.5) ? 1.0 : 1.25), 0.0, uCloud.w > 3.5 && uCloud.w < 4.5 ? 0.72 : 0.97) * graze;
        c = mix(c, cc + uFlash * uCloudLit * cv * 3.0, al); clouded = al; shade = shelf * al;
      }
    }
  }
  vec3 T = vec3(1.0); bool ice = uHalo.x + uHalo.y + uHalo.z + uHalo.w > 0.003 && uAlt < uCloud.x;
  if (air) { S = scatter(d, ta, tb, T, sky ? 1.0 : smoothstep(400.0, 9000.0, t)); if (clearK > 0.0) { T = mix(T, vec3(1.0), clearK * 0.8); S *= 1.0 - clearK * 0.8; } c = c * T + S; if ((sky || t > 4e4) && uDuskA.w > 0.003) c = dusk(c, d, clouded); }
  c += last * T * (1.0 - clouded);
  c *= 1.0 - 0.76 * shade;                                     // the air under it lies in its shadow too
  if (uFar.w > 0.0 && t > 1800.0 && uAlt < uCloud.x) c = farFall(c, d, t);
  if (uWall.z > 0.0 && uWallN.x <= 0.0) c = wall(c, d, t, mu);
  if (ice && (sky || t > 150.0)) { vec3 h = halo(d, t) * (1.0 - shade); c = max(c + (sky || t > 4e4 ? h : max(h, vec3(0.0)) * step(dot(d, uSunDir), 0.0)), vec3(0.0)); }
  }
  if (fog) {
      c = c * gone + L * mix(1.0, vk, uVeil.y);
      // seen from above and past the edge of the world, a ray goes through the fog twice, and half of the lit air stands before the far half of it
      if (sky && fa > 0.0) c += S * max(0.0, mix(exp(-tau * 0.5), 1.0, 0.15) - exp(-tau * vk)) * smoothstep(hTop, max(uAirTop, hTop + 1.0), uAlt);
      // lamps in the fog, in closed form
      for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0 || uLampFog < 0.01) break; float b = dot(l.xyz, d), q2 = max(l.w > 90.0 ? l.w * l.w * 0.004 : 0.04, dot(l.xyz, l.xyz) - b * b), q1 = sqrt(q2); if (q1 > l.w) continue; float I = (atan((min(t, b + l.w) - b) / q1) + atan(b / q1)) / q1; c += uLightCol[i] * max(0.0, I) * uLampFog * min(0.012, uSigma * 4.0 + uMist.x * 1.1 + 0.0006) * (1.0 - q1 / l.w); }
  }
  if (uWall.z > 0.0 && uWallN.x > 0.0) c = wall(c, d, t, mu);      // a dangerous one hides the haze behind it as well
  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
}`;
