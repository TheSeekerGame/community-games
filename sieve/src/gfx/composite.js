// The air, in one full-screen pass over the low-resolution picture: sky, sun, stars,
// aurora, clouds, sea, scattering, fog with shafts. Everything is worked out along each
// pixel's ray against the round world, so it holds from a flower to orbit without a seam.
// The scene's alpha is distance / 100 m (negative: the inside of the ship, left alone).
import * as THREE from '../three.js';
import { U, NOISE_GLSL, SUN_GLSL, MAX_LIGHTS } from './materials.js';

const C = (r = 0, g = 0, b = 0) => ({ value: new THREE.Vector3(r, g, b) });
export const A = {                                             // the air's own uniforms (U holds the shared ones)
  tScene: { value: null }, tStars: { value: null }, uStarRot: { value: new THREE.Matrix3() }, uStarPow: { value: 1 },
  uRight: C(1, 0, 0), uUpv: C(0, 1, 0), uFwd: C(0, 0, -1), uTan: { value: new THREE.Vector2(1, 0.6) }, uRes: { value: new THREE.Vector2(640, 360) },
  uAlt: { value: 10 }, uAirTop: { value: 1800 }, uHr: { value: 260 }, uBetaR: C(), uBetaM: { value: 0 }, uSunI: C(12, 12, 12), uSunCos: { value: 0.9990 }, uSunDisc: C(40, 38, 34), uMs: { value: 0.32 },
  uSigma: { value: 0.0007 }, uHazeH: { value: 420 }, uMist: { value: new THREE.Vector4(0.004, 70, 0.8, 0) }, uFogBase: { value: 0 }, uFogAmb: C(0.5, 0.55, 0.6), uFogSun: C(1, 1, 1),
  uTile: C(), uSea: { value: new THREE.Vector4(0, 0, 0.4, 1) },   // on, height, wave strength, clearness
  uWater: C(0.02, 0.08, 0.1), uAurora: { value: 0 }, uAur1: C(0.3, 0.9, 0.7), uAur2: C(0.5, 0.3, 0.8),
  uSteps: { value: 12 }, uReflect: { value: 1 }, uSpace: { value: 0 }, uUnder: { value: 0 }, uCloudLit: C(1, 1, 1), uCloudDark: C(0.4, 0.45, 0.5), uFlash: { value: 0 }, uLampFog: { value: 1 }, uMirror: { value: 0 }, uVeil: { value: new THREE.Vector2(1, 0) }, uCaveAt: { value: new THREE.Vector4(0, 0, 0, 0) }, uCaveN: C(0, 1, 0), uCaveFog: { value: new THREE.Vector4(0, 0, 0, 0.02) },      // uVeil: how much fog stands before the stars (space/sky.js)
};
U.uTile = A.uTile;

export const COMPOSITE_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
${NOISE_GLSL}
${SUN_GLSL}
uniform vec2 uVeil; uniform vec4 uCaveAt, uCaveFog; uniform vec3 uCaveN; uniform sampler2D tScene; uniform samplerCube tStars; uniform mat3 uStarRot; uniform float uStarPow;
uniform vec3 uRight, uUpv, uFwd, uBetaR, uSunI, uSunDisc, uFogAmb, uFogSun, uTile, uWater, uAur1, uAur2, uSkyCol, uHorCol, uGndCol, uSunCol, uCloudLit, uCloudDark; uniform vec2 uTan, uRes;
uniform float uAlt, uAirTop, uHr, uBetaM, uSunCos, uSigma, uHazeH, uFogBase, uAurora, uTime, uMs, uReflect, uSpace, uUnder, uFlash, uLampFog, uMirror; uniform vec4 uMist, uSea; uniform int uSteps;
uniform vec4 uLightPos[${MAX_LIGHTS}]; uniform vec3 uLightCol[${MAX_LIGHTS}];
varying vec2 vUv;
const float PI = 3.14159265;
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
float chap(float x, float mu){ float c = sqrt(1.5708 * x), m = c / ((c - 1.0) * abs(mu) + 1.0); if (mu >= 0.0) return m; float x0 = x * sqrt(max(0.0, 1.0 - mu * mu)); return 2.0 * sqrt(1.5708 * x0) * exp(min(40.0, x - x0)) - m; }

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

vec3 aurora(vec3 d){                                          // slow curtains, each a fold of light hung high up
  float e = dot(d, up0); if (uAurora < 0.01 || e < 0.04) return vec3(0.0); vec3 s = vec3(0.0); float j = bayer8(gl_FragCoord.xy);
  for (int i = 0; i < 10; i++) {
    float k = (float(i) + j) / 10.0, h = 4600.0 + k * 4200.0, t = (h - uAlt) / (e + 0.05); vec3 p = (d * t + uTile) * 0.000022; vec2 q = vec2(dot(p, vec3(0.8, 0.0, 0.6)), dot(p, vec3(-0.6, 0.2, 0.77)));
    float w = texture(tNoise, vec3(q * 0.9, uTime * 0.0009)).r - 0.5, x = q.x + w * 0.42 + 0.05 * sin(q.y * 9.0 + uTime * 0.05), f = abs(fract(x * 2.3) - 0.5), lane = smoothstep(0.13, 0.0, f), wide = smoothstep(0.42, 0.68, texture(tNoise, vec3(q * 0.35 + 0.3, uTime * 0.0006)).r);
    float ray = 0.55 + 0.45 * texture(tNoise, vec3(q.y * 5.0 + w, uTime * 0.006, x * 1.5)).g; s += mix(uAur1, uAur2, k) * lane * wide * ray * exp(-k * 2.1) * smoothstep(0.0, 0.1, k);
  }
  return s * uAurora * 0.34 * smoothstep(0.04, 0.3, e);
}

vec3 background(vec3 d){
  vec3 c = textureLod(tStars, uStarRot * d, 0.0).rgb * uStarPow;
  float s = dot(d, uSunDir), w = 1.0 - uSunCos;                // the sun: a disc with a darker rim, and its light about it
  float rr = (1.0 - s) / w; c += uSunDisc * (smoothstep(1.04, 0.96, rr) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - min(rr, 1.0)))) + 0.02 / (0.25 + rr * rr * 0.6) * step(0.0, s));
  return c;
}
float mistAt(vec3 p, float h){
  vec3 q = (p + uTile) / 512.0 + vec3(uTime * 0.0011, -uTime * 0.0002, uTime * 0.0007);
  float n = texture(tNoise, q).r * 0.62 + texture(tNoise, q * 3.0 + vec3(0.0, uTime * 0.001, 0.0)).r * 0.38;
  float e = h - uFogBase;
  return uMist.x * (e < 0.0 ? 1.0 : exp(-e / uMist.y)) * max(0.0, 1.0 + (n - 0.48) * 4.2 * uMist.z);
}

// the sea: found on the ray, never built
vec3 sea(vec3 d, float tw, vec3 under, float tFloor, bool sky){
  vec3 p = d * tw, up = normalize(p - uPlanet), q = p + uTile; float far = tw * (0.0016 + 0.0004 / max(0.02, abs(dot(d, up))));
  float a = 1.0 / (1.0 + far * 0.35), b = 1.0 / (1.0 + far * 3.0), T = uTime;
  vec2 w1 = vec2(texture(tNoise, q * 7.0 / 512.0 + vec3(T * 0.011, 0.0, T * 0.007)).g, texture(tNoise, q * 7.0 / 512.0 + vec3(0.37 - T * 0.008, 0.5, T * 0.012)).g) - 0.5;
  vec2 w2 = vec2(texture(tNoise, q * 33.0 / 512.0 + vec3(T * 0.05, 0.1, -T * 0.03)).g, texture(tNoise, q * 33.0 / 512.0 + vec3(-T * 0.04, 0.6, T * 0.045)).g) - 0.5;
  vec3 e = normalize(cross(up, vec3(0.31, 0.2, 0.93))), f = cross(up, e); vec2 w = (w1 * a * 0.34 + w2 * b * 0.22) * uSea.z;
  vec3 n = normalize(up + e * w.x + f * w.y);
  float deep = sky ? 400.0 : max(0.0, tFloor - tw), vz = max(0.03, -dot(d, up)), z = deep * vz;
  float fr = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(n, -d)), 5.0); fr = mix(fr, 0.03 + 0.97 * pow(1.0 - vz, 5.0), 0.35) * 0.92; fr = max(fr, uMirror * (1.0 - 0.45 * vz));
  vec3 k = mix(vec3(0.55, 0.2, 0.16), vec3(0.10, 0.045, 0.04), uSea.w); vec3 abs3 = exp(-k * deep);
  float sun = shadowFar(p, 10.0, 4) * shadowCloud(p);
  vec3 body = uWater * (uSkyCol * 1.3 + uHorCol + uSunCol * 0.25 * sun * max(0.0, dot(up, uSunDir)));
  vec3 c = under * abs3 + body * (1.0 - abs3);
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
  // the shore breathes: a thin moving line where it is shallow
  if (!sky && tw < 260.0) { float wob = texture(tNoise, q * 19.0 / 512.0 + vec3(0.0, T * 0.02, 0.0)).g, lap = z + (wob - 0.5) * 0.3 - 0.10 - 0.07 * sin(T * 0.6 + wob * 6.0); c = mix(c, (uSkyCol + uHorCol + uSunCol * sun * 0.35) * 0.55, smoothstep(0.09, 0.0, abs(lap)) * 0.45 * (1.0 - tw / 260.0)); }
  return c;
}

float occlusion(vec2 uv, vec3 d, float t){
  if (t > 160.0) return 1.0;
  vec2 px = 1.0 / uRes; vec3 P = d * t;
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
      for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) continue; float b = dot(l.xyz, d), q2 = max(0.3, dot(l.xyz, l.xyz) - b * b), q1 = sqrt(q2); if (q1 > l.w) continue; float I = (atan((min(t, b + l.w) - b) / q1) + atan(b / q1)) / q1; c += uLightCol[i] * max(0.0, I) * 0.007 * (1.0 - q1 / l.w); }
      gl_FragColor = vec4(max(c, vec3(0.0)), 1.0); return;
    }
  }
  if (sky) c = background(d); else c *= mix(1.0, occlusion(vUv, d, t), 0.75);

  bool wet = uSea.x > 0.5; float below = wet ? uSea.y - uAlt : -1.0;      // under water when positive
  if (below > 0.0) {
    vec2 sh = shell(d, uSea.y); float tw = sh.y; bool out_ = tw < t;
    if (out_) { float wob = texture(tNoise, (d * tw + uTile) * 11.0 / 512.0 + vec3(0.0, uTime * 0.03, 0.0)).g; float lens = smoothstep(0.62, 0.78, mu + (wob - 0.5) * 0.2); c = mix(uWater * uSkyCol * 1.5, (uSkyCol + uSunCol * 0.4) * (0.6 + 1.2 * smoothstep(0.55, 0.8, wob)), lens); t = tw; }
    float dep = below + 1.0; vec3 kk = vec3(0.17, 0.062, 0.056) * mix(1.35, 0.62, uSea.w), vis = exp(-kk * t);
    float ray = 0.0; for (int i = 0; i < 6; i++) { vec3 p = d * (min(t, 34.0) * (float(i) + jit) / 6.0); ray += smoothstep(0.55, 0.85, texture(tNoise, ((p + uTile) - uSunDir * (dot(p, up0) / max(0.2, dot(up0, uSunDir)))) * 21.0 / 512.0 + vec3(0.0, uTime * 0.02, 0.0)).g); }
    vec3 amb = uWater * (uSkyCol * 1.6 + uSunCol * (0.16 + 0.35 * ray / 6.0)) * exp(-kk * dep * 0.55) * 1.6;
    c = c * vis + amb * (1.0 - vis); gl_FragColor = vec4(c, 1.0); return;
  }
  if (wet) { vec2 sh = shell(d, uSea.y); if (sh.x > 0.0 && sh.x < t) { c = sea(d, sh.x, sky ? uWater * uHorCol : c, t, sky); t = sh.x; sky = false; } }

  vec2 top = shell(d, uAirTop); float ta = uAlt > uAirTop ? max(0.0, top.x) : 0.0, tb = min(t, top.y); bool air = top.y > 0.0 && (uAlt <= uAirTop || top.x > 0.0) && ta < t;
  if (sky && air) c += aurora(d);
  // clouds: a shell with some depth, lit through
  if (uCloud.y > 0.02 && air) {
    vec2 q = shell(d, uCloud.x); float tc = uAlt < uCloud.x ? q.y : q.x;
    if (tc > 0.0 && tc < t && (uAlt >= uCloud.x || sky || tc < t)) {
      vec3 p = d * tc; float cv = cloudCover(p);
      if (cv > 0.01) {
        vec3 u = normalize(p - uPlanet); float sl = dot(u, uSunDir), thick = cv - 0.55 * cloudCover(p + normalize(uSunDir - u * sl * 0.6) * 220.0);
        float ph = 0.55 + 0.45 * pow(max(0.0, dot(d, uSunDir)), 6.0) * 2.2; vec3 cc = mix(uCloudLit * ph, uCloudDark, clamp(0.35 + thick * 1.1 + uCloud.z * 0.5, 0.0, 1.0)); cc += uCloudLit * pow(max(0.0, dot(d, uSunDir)), 24.0) * (1.0 - cv) * 1.6;
        float graze = smoothstep(0.0, 0.09, abs(dot(d, u))); float al = clamp(cv * 1.25, 0.0, 0.97) * mix(0.0, 1.0, graze);
        c = mix(c, cc + uFlash * uCloudLit * cv * 3.0, al);
      }
    }
  }
  vec3 T = vec3(1.0), S = vec3(0.0);
  if (air) { S = scatter(d, ta, tb, T, sky ? 1.0 : smoothstep(400.0, 9000.0, t)); c = c * T + S; }

  // fog: near the ground, in banks, lit where the sun gets in
  if (uSigma + uMist.x > 0.0) {
    float hTop = uFogBase + max(uHazeH * 4.0, uMist.y * 5.0); vec2 f = shell(d, hTop); float fa = uAlt > hTop ? f.x : 0.0, fb = min(t, f.y);
    if (f.y > 0.0 && fa >= 0.0 && fb > fa) {
      float cs = dot(d, uSunDir), g = 0.72, ph = 0.35 + 0.65 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cs, 1.5) * 0.5, tau = 0.0; vec3 L = vec3(0.0);
      float inCloud = uCloud.y > 0.02 ? 1.0 - smoothstep(120.0, 420.0, abs(uCloud.x - uAlt)) : 0.0;
      float reach = min(fb - fa, 5.2 / (uSigma + uMist.x * 0.25)), prev = 0.0; float n = float(uSteps);
      float clNear = uSpace > 0.5 ? 1.0 : shadowCloud(d * (fa + reach * 0.06)), clFar = uSpace > 0.5 ? 1.0 : shadowCloud(d * (fa + reach * 0.45)), was = 1.0;
      for (int i = 0; i < uSteps; i++) {
        float u = (float(i) + 1.0) / n, x1 = reach * u * u, x = mix(prev, x1, jit), dt = x1 - prev; prev = x1; float tt = fa + x; vec3 p = d * tt; float h = altAt(mu, tt);
        float den = uSigma * exp(-max(0.0, h - uFogBase) / uHazeH) + (x < 3500.0 ? mistAt(p, h) : 0.0); if (inCloud > 0.0 && x < 700.0) den += inCloud * 0.012 * cloudCover(p) * max(0.0, 1.0 - abs(uCloud.x - h) / 110.0);
        float left = exp(-tau), a = left * (1.0 - exp(-den * dt)); if (left < 0.012) break;
        if (a > 0.006 && x < 900.0 && uSpace < 0.5) was = shadowFar(p, 10.0 + 16.0 * jit, 3); else if (x >= 900.0) was = 1.0;       // shafts, where there is fog to show them
        L += a * (uFogAmb * (0.5 + 0.5 * smoothstep(-60.0, 260.0, h - uFogBase + mu * 220.0)) + uFogSun * ph * was * mix(clNear, clFar, u)); tau += den * dt;
      }
      if (fb - fa > reach) { float x = fb - fa - reach, h = altAt(mu, fa + reach + x * 0.3), den = uSigma * exp(-max(0.0, h - uFogBase) / uHazeH); float a = exp(-tau) * (1.0 - exp(-den * x)); L += a * (uFogAmb * (0.5 + 0.5 * smoothstep(-60.0, 260.0, h - uFogBase + mu * 220.0)) + uFogSun * ph * 0.8); tau += den * x; }
      float vk = sky || t > 4e4 ? mix(1.0, uVeil.x, smoothstep(0.0, 0.35, mu)) : 1.0; c = c * exp(-tau * vk) + L * mix(1.0, vk, uVeil.y);
      // seen from above and past the edge of the world, a ray goes through the fog twice, and half of the lit air stands before the far half of it
      if (sky && fa > 0.0) c += S * max(0.0, mix(exp(-tau * 0.5), 1.0, 0.15) - exp(-tau * vk)) * smoothstep(hTop, max(uAirTop, hTop + 1.0), uAlt);
      // lamps in the fog, in closed form
      for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0 || uLampFog < 0.01) continue; float b = dot(l.xyz, d), q2 = max(0.04, dot(l.xyz, l.xyz) - b * b), q1 = sqrt(q2); if (q1 > l.w) continue; float I = (atan((min(t, b + l.w) - b) / q1) + atan(b / q1)) / q1; c += uLightCol[i] * max(0.0, I) * uLampFog * min(0.012, uSigma * 4.0 + uMist.x * 1.1 + 0.0006) * (1.0 - q1 / l.w); }
    }
  }
  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
}`;
