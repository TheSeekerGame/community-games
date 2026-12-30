// How things are lit. One lighting model for everything, shared uniforms, so a flower, a
// ship and a mountain stand in the same air.
//
// The camera is always at the scene's origin (0,0,0): whatever is drawn is placed relative
// to it (see core/stage.js), so there is no float jitter anywhere in a world 60 km wide.
//
//   lit({ ... })  -> a material for kit.js geometry (attributes: position normal color mat)
//      instanced: true   scattered things: attributes iPos (xyz, scale), iVar (yaw, tint 0..1, hash 0..1, open 0..1)
//      interior: true    inside the ship: cabin light, no fog. Sun still falls through windows.
//      grain: 0..1       bark and stone: fine mottling fixed to the world (still things only)
//      doubleSide, tint: [r,g,b], glow: number (multiplies glow), wrap: 0..1 (soft light through leaves), or what life/flora.js says of a plant:
//        { soft: 0..1 (the same), tall: m, own: 0..1 how far each of them differs from the model, bark: [kind, cells a meter, how deep, how it winds],
//          leaf: [kind, cells a meter, how strong (below 0 dark, above 0 pale), how many round the stem] }
//      fade: [near0, near1, far0, far1]   dithers in between near0..near1, out between far0..far1
//      morph: [a, b]     between a and b meters the thing slides into its next, simpler self (posB norB colB matB, life/slide.js)
//      reach: true       (fade[3], where it is less, ends all of them)  iVar.w is how far this one is seen (dithers out before that); iVar.y above 2: it has just arrived, and dithers in
//      whole: true       never sifted: it is there or it is not. Its shader leaves no point out, so the graphics card need not light what something nearer covers
//   glowMat({...}) -> additive light: halos, beams, motes. Drawn after the fog, depth-tested.
// Skinned meshes work with lit() as they are (THREE.SkinnedMesh).
// Anything that should throw a shadow: cast(mesh).

import * as THREE from '../three.js';

export const LAYER = { WORLD: 0, FX: 1, CAST: 2 };
export const MAX_LIGHTS = 8;
const C = (r = 0, g = 0, b = 0) => ({ value: new THREE.Vector3(r, g, b) });

// uniforms every lit thing shares. Set once a frame by whoever owns the environment.
export const U = {
  uTime: { value: 0 }, uFrame: { value: 0 },
  uPlanet: C(0, -25000, 0),                     // the centre of the world, from the camera
  uSunDir: C(0.4, 0.5, 0.3), uSunCol: C(6, 5.6, 5),
  uSkyCol: C(0.5, 0.6, 0.7), uHorCol: C(0.4, 0.45, 0.5), uGndCol: C(0.12, 0.12, 0.12),     // light from above, around, below
  uCabAmb: C(0.05, 0.06, 0.08), uCabUp: C(0, 1, 0),
  uWind: { value: new THREE.Vector4(1, 0, 0, 0.4) },   // direction (scene space), strength 0..1
  uLightPos: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 0)) },    // xyz, radius (0 = off, and so are all that come after it)
  uLightCol: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
  tShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowTexel: { value: 1 / 1024 }, uShadowGrid: { value: 0.1 },       // uShadowGrid: meters across one point of the shadow map
 
  tPass: { value: null }, uPass: { value: new THREE.Vector4() }, uPassX: { value: new THREE.Vector4() }, uPassY: { value: new THREE.Vector4() },      // the shadow of what goes by overhead (moments/shade.js): how dark (0: nothing there), under which height it falls; across the picture, up it
  tLocal: { value: null }, uLocalOrg: C(), uLocalE: C(1, 0, 0), uLocalN: C(0, 0, 1), uLocalInv: { value: 1 / 2048 }, uLocalOn: { value: 0 }, uLocalTop: { value: 1e9 }, uR: { value: 25000 },
  tNoise: { value: null },
  uCloud: { value: new THREE.Vector4(1400, 0, 0, 0) },       // height, cover 0..1, darkness, kind (gfx/skies.js)
  uCloudOff: C(),
  // the weather up the wind (x 1.6 km, y 4.2 km) and down it (z, w): how much more cloud than here, how much falls. uFront: the way up the wind, and what falls here
  uFront: { value: new THREE.Vector4(1, 0, 0, 0) }, uAheadC: { value: new THREE.Vector4() }, uAheadR: { value: new THREE.Vector4() },
};

export const NOISE_GLSL = /* glsl */`
float bayer4(vec2 p){ ivec2 i = ivec2(p) & 3; const float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i.x + i.y * 4] + 0.5) / 16.0; }
float bayer8(vec2 p){ return (bayer4(p * 0.5) + bayer4(p) * 16.0 - 0.5) / 16.0; }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

// How many steps has to stand in the loop as a number. As a value handed over, the same points cost 3 to 8 ms a picture more on plants, which hide one another many times over (measured
// on Apple's cards through ANGLE; it seems that a loop the compiler cannot see the end of keeps the card from leaving out what is hidden). In the air, one layer, it makes no difference
const farOf = (steps) => `float shadowFar${steps}(vec3 p, float start){            // march the height map toward the sun
  if (uLocalOn < 0.5) return 1.0;
  float up = dot(normalize(p - uPlanet), uSunDir); if (up > 0.75 || up < -0.04) return 1.0;                   // the sun is high, or down: then it has no light to take away
  float alt = altitudeOf(p), t = start, occ = 0.0, cu = (1.0 - up * up) / (2.0 * uR); if (up > 0.0 && alt + (up + t * cu) * t >= uLocalTop) return 1.0;
  vec2 uv = localUV(p), du = vec2(dot(uSunDir, uLocalE), dot(uSunDir, uLocalN)) * uLocalInv, q = (mix(vec2(0.01), vec2(0.99), step(0.0, du)) - uv) / (du + step(abs(du), vec2(1e-9)) * 1e-9);      // q: how far to the edge of the map
  float far = min(q.x, q.y); if (t > far || any(lessThan(uv, vec2(0.01))) || any(greaterThan(uv, vec2(0.99)))) return 1.0;
  for (int i = 0; i < ${steps}; i++) {
    float a = alt + (up + t * cu) * t; vec3 h = textureLod(tLocal, uv + du * t, 0.0).rgb;
    occ = max(occ, max(smoothstep(0.0, 3.0 + t * 0.03, h.r - a), 0.72 * smoothstep(0.0, 6.0 + t * 0.03, h.g - a)));
    t *= 1.75; if (occ >= 1.0 || t > far || (up > 0.0 && alt + (up + t * cu) * t >= h.b)) break;
  }
  return 1.0 - occ;
}`;
// what blocks the sun: near shadow map, then the height of ground and crowns, then cloud
export const SUN_GLSL = /* glsl */`
uniform highp sampler2DShadow tShadow; uniform mat4 uShadowMat; uniform float uShadowOn, uShadowTexel, uShadowGrid;
uniform sampler2D tLocal; uniform vec3 uLocalOrg, uLocalE, uLocalN; uniform float uLocalInv, uLocalOn, uLocalTop, uR;
uniform highp sampler3D tNoise; uniform vec4 uCloud; uniform vec3 uCloudOff;
uniform vec3 uPlanet, uSunDir;
float altitudeOf(vec3 p){                                  // meters above the sphere, steady in float32
  float r0 = length(uPlanet); vec3 up = -uPlanet / r0;
  float q = 2.0 * r0 * dot(up, p) + dot(p, p);
  return (r0 - uR) + q / (sqrt(r0 * r0 + q) + r0);
}
vec2 localUV(vec3 p){ vec3 d = p - uLocalOrg; return vec2(dot(d, uLocalE), dot(d, uLocalN)) * uLocalInv + 0.5; }
// how thick the cloud is over a place (p from the camera), before it is asked how much of the sky is covered. uCloud.w: which kind (gfx/skies.js).
// What is fine is left out far off, or it would glitter along the horizon
// lo: who only wants to know whether there is any cloud says from how much on it would be one. What can no longer come to that is not asked any further
float cloudN(vec3 p, float lo){
  vec3 u = normalize(p - uPlanet), q = u * uR * 0.00022 + uCloudOff, A = vec3(0.8, 0.0, 0.6); int k = int(uCloud.w + 0.5); float n, far = length(p), f1 = 1.0 - smoothstep(5000.0, 14000.0, far), f2 = 1.0 - smoothstep(2500.0, 8000.0, far);
  // what is drawn out long lies along circles about the axis A: s runs fast across them and slowly along
  vec3 s = q; if (k == 1 || k == 4) { n = k == 4 ? texture(tNoise, q * 0.9 + 0.31).r * 0.42 : texture(tNoise, q * 0.7).r * 0.18; if (n + (k == 4 ? 0.58 : 0.82) < lo) return 0.0;
    s = A * (asin(clamp(dot(u, A), -1.0, 1.0)) * uR * 0.00022 + dot(uCloudOff, A) + (texture(tNoise, q * 0.5).r - 0.5) * (k == 1 ? 0.16 : 0.5)) + (q - A * dot(q, A)) * (k == 1 ? 0.1 : 0.07); }
  if (k == 1) { n += texture(tNoise, s * 2.1).r * 0.52; if (n + 0.3 < lo) return 0.0; n += (f1 > 0.0 ? mix(0.5, texture(tNoise, s * 3.7 + 0.31).g, f1) : 0.5) * 0.2; if (n + 0.1 < lo) return 0.0; return n + (f2 > 0.0 ? mix(0.5, texture(tNoise, q * 7.3).g, f2) : 0.5) * 0.1; }
  if (k == 2) { n = texture(tNoise, q * 0.8).r * 0.46; if (n + 0.54 < lo) return 0.0; n += (f1 > 0.0 ? mix(0.5, texture(tNoise, q * 2.6 + 0.31).g, f1) : 0.5) * 0.42; if (n + 0.12 < lo) return 0.0; return n + (f2 > 0.0 ? mix(0.5, texture(tNoise, q * 8.3).g, f2) : 0.5) * 0.12; }
  if (k == 3) { vec3 l = q - A * dot(q, A) * 0.55; n = texture(tNoise, l * 1.25).r * 0.72; if (n + 0.28 < lo) return 0.0; return n + texture(tNoise, q * 0.6 + 0.31).r * 0.16 + texture(tNoise, l * 2.3 + 0.17).r * 0.12; }
  if (k == 4) { n += (f1 > 0.0 ? mix(0.5, texture(tNoise, s * 2.8).g, f1) : 0.5) * 0.38; if (n + 0.2 < lo) return 0.0; return n + (f2 > 0.0 ? mix(0.5, texture(tNoise, s * 8.0).g, f2) : 0.5) * 0.2; }
  if (k == 5) { n = texture(tNoise, q * 0.8).r; if (n * 0.72 + 0.29 < lo) return 0.0; return n * 0.72 + 0.14 + 0.15 * f1 * sin(dot(q, vec3(0.6, 0.35, -0.8)) * 66.0 + texture(tNoise, q * 1.1 + 0.31).r * 10.0) * smoothstep(0.25, 0.55, n); }
  if (k == 6) { n = texture(tNoise, q * 1.5 + (texture(tNoise, q * 3.0).g - 0.5) * 0.08).r - 0.5; n = sqrt(n * n + 0.0012); return mix(0.5, 0.82 - 2.3 * n, 0.4 + 0.6 * f1) * 0.7 + texture(tNoise, q * 0.7 + 0.31).r * 0.3; }
  n = texture(tNoise, q).r * 0.55; if (n + 0.45 < lo) return 0.0; n += texture(tNoise, q * 2.7 + 0.31).r * 0.3; if (n + 0.15 < lo) return 0.0; return n + (f2 > 0.0 ? mix(0.5, texture(tNoise, q * 7.3 + uCloudOff.zxy).g, f2) : 0.5) * 0.15;
}
float cloudN(vec3 p){ return cloudN(p, -9.0); }
uniform vec4 uFront, uAheadC, uAheadR;
float along(vec4 a, float here, float x){ float k = abs(x); vec2 v = x > 0.0 ? a.xy : a.zw; return here + (v.x - here) * smoothstep(0.0, 2600.0, k) + (v.y - v.x) * smoothstep(1000.0, 5000.0, k); }
float cloudY(vec3 p){ return clamp(uCloud.y + along(uAheadC, 0.0, dot(p, uFront.xyz)), 0.0, 1.0); }
float coverOf(float n, float y){ float a = 0.78 - y * 0.62, w = uCloud.w < 2.5 ? 0.2 : uCloud.w < 3.5 ? 0.27 : uCloud.w < 4.5 ? 0.34 : uCloud.w < 5.5 ? 0.2 : 0.3; return smoothstep(a, a + w, n + (uCloud.w > 2.5 && uCloud.w < 3.5 ? 0.02 : uCloud.w > 5.5 ? 0.04 : 0.0)); }      // whales and lace fade at their edges
float cloudCover(vec3 p){                                  // cover at that place on the cloud shell
  float y = cloudY(p); return coverOf(cloudN(p, 0.73 - y * 0.62), y);      // below this coverOf gives nothing, whatever the kind
}
// n: which way the surface really faces. The point asked for stands off it towards the sun, by as much as four taps and their blur reach
// across on that slope: less, and a leaf the sun only brushes throws shadow on itself, in patches that jump when it sways
float shadowNear(vec3 p, vec3 n){
  if (uShadowOn < 0.5) return 1.0;
  float nl = dot(n, uSunDir); vec4 s = uShadowMat * vec4(p + n * (nl < 0.0 ? -1.0 : 1.0) * (0.02 + 1.6 * uShadowGrid * sqrt(max(0.0, 1.0 - nl * nl))), 1.0); vec3 q = s.xyz;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  float o = uShadowTexel * 0.75;
  float v = texture(tShadow, vec3(q.xy + vec2(-o, -o * 0.4), q.z)) + texture(tShadow, vec3(q.xy + vec2(o * 0.4, -o), q.z)) + texture(tShadow, vec3(q.xy + vec2(o, o * 0.4), q.z)) + texture(tShadow, vec3(q.xy + vec2(-o * 0.4, o), q.z));
  vec2 e = abs(q.xy - 0.5) * 2.0;
  return mix(v * 0.25, 1.0, smoothstep(0.8, 1.0, max(e.x, e.y)));
}
// The map says itself when to stop (b: the highest thing within 130 m of there, uLocalTop: of all of it): what the way to the sun has once passed over cannot shade it any more
${[3, 4, 5, 6].map(farOf).join('\n')}
uniform sampler2D tPass; uniform vec4 uPass, uPassX, uPassY;
float shadowPass(vec3 p){ vec4 q = vec4(p, 1.0); vec2 s = vec2(dot(uPassX, q), dot(uPassY, q)); if (any(lessThan(s, vec2(0.0))) || any(greaterThan(s, vec2(1.0))) || altitudeOf(p) > uPass.y) return 1.0; return 1.0 - uPass.x * textureLod(tPass, s, 1.6).r; }
float shadowSky(vec3 p);
float shadowCloud(vec3 p){ float k = shadowSky(p); return uPass.x > 0.0 && k > 0.0 ? k * shadowPass(p) : k; }
float shadowSky(vec3 p){
  if (uCloud.y < 0.02) return 1.0;
  float up = dot(normalize(p - uPlanet), uSunDir); if (up <= 0.02) return 1.0; float t = (uCloud.x - altitudeOf(p)) / max(up, 0.12);
  return t < 0.0 ? 1.0 : 1.0 - 0.82 * cloudCover(p + uSunDir * t) * smoothstep(0.02, 0.2, up);
}`;

export const LIGHT_GLSL = /* glsl */`
uniform vec3 uSunCol, uSkyCol, uHorCol, uGndCol, uCabAmb, uCabUp; uniform float uTime;
uniform vec4 uLightPos[${MAX_LIGHTS}]; uniform vec3 uLightCol[${MAX_LIGHTS}];
vec3 lampLight(vec3 P, vec3 N, float wrap){
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) break; vec3 d = l.xyz - P; float r2 = dot(d, d); if (r2 > l.w * l.w) continue; float k = 1.0 - r2 / (l.w * l.w); s += uLightCol[i] * (max(0.0, (dot(N, d) / sqrt(r2 + 1e-4) + wrap) / (1.0 + wrap)) * k * k / (1.0 + r2 * 0.35)); }
  return s;
}
// albedo, normal, place, gloss, ao, sun visibility, softness
vec3 shade(vec3 alb, vec3 N, vec3 P, float gloss, float ao, float sun, float wrap){
  vec3 V = -normalize(P);
#ifdef INTERIOR
  float nu = dot(N, uCabUp); vec3 amb = uCabAmb * (0.75 + 0.35 * nu);
#else
  float nu = dot(N, normalize(P - uPlanet));
  vec3 amb = nu > 0.0 ? mix(uHorCol, uSkyCol, nu) : mix(uHorCol, uGndCol, -nu);
#endif
  float nl = dot(N, uSunDir), dif = max(0.0, (nl + wrap) / (1.0 + wrap));
  vec3 lit = amb * ao + uSunCol * (dif * sun * mix(ao, 1.0, 0.6)) + lampLight(P, N, wrap + 0.15) * mix(ao, 1.0, 0.5);
  vec3 col = alb * lit;
  float fr = pow(1.0 - max(0.0, dot(N, V)), 4.0);
  if (gloss > 0.02) { vec3 H = normalize(V + uSunDir); float e = exp2(3.0 + gloss * 7.0); col += uSunCol * (pow(max(0.0, dot(N, H)), e) * (e + 8.0) * 0.012 * gloss * step(0.0, nl) * sun);
#ifdef INTERIOR
    col += uCabAmb * (fr * gloss * 1.2);
#else
    vec3 R = reflect(-V, N); float ru = dot(R, normalize(P - uPlanet)); col += mix(uHorCol, uSkyCol, max(0.0, ru)) * (smoothstep(-0.2, 0.3, ru) * (0.04 + 0.7 * fr) * gloss * ao);
#endif
  }
  col += amb * (fr * 0.16 * ao * (1.0 - gloss));            // a soft pale rim: silhouettes read in the fog
  return col;
}`;

// a scattered thing stands on the round world: turned its own way, leaning a little (needs iPos iVar uPlanet, transformed objectNormal)
const PLACE_GLSL = /* glsl */`  vec3 base = (modelMatrix * vec4(iPos.xyz, 1.0)).xyz, up = normalize(base - uPlanet);
  vec3 e = normalize(cross(abs(up.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), up)), f = cross(up, e);
  float cy = cos(iVar.x), sy = sin(iVar.x); vec3 X = e * cy + f * sy, Z = f * cy - e * sy;
  // a little lean, its own
  up = normalize(up + X * (iVar.z - 0.5) * 0.14 + Z * (fract(iVar.z * 7.31) - 0.5) * 0.14);
  vec3 wp = base + (X * transformed.x + up * transformed.y + Z * transformed.z) * iPos.w;
  vec3 wn = normalize(X * objectNormal.x + up * objectNormal.y + Z * objectNormal.z);
`;

// No two of a kind stand alike: the same model a little taller or lower, wider or closer, turned about itself and leaning from the root up. The foot stays where it is
const OWN_GLSL = /* glsl */`
void ownShape(inout vec3 p, inout vec3 n, vec2 own, float hash){
  float h = clamp(p.y / own.x, 0.0, 1.15); vec4 q = (fract(hash * vec4(13.7, 29.3, 61.1, 97.9)) - 0.5) * own.y; float a = q.x * 2.0 * h, c = cos(a), s = sin(a), b = hash * 44.0;
  mat2 m = mat2(c, -s, s, c); p.xz = m * p.xz * (1.0 + q.y * 0.6 * h); n.xz = m * n.xz; p.y *= 1.0 + q.z * 0.46;
  p.xz += own.x * h * (vec2(cos(b), sin(b)) * (h * q.w * 0.4) + vec2(cos(b * 1.7), sin(b * 1.7)) * (own.y * 0.055 * sin(h * 5.0 + b)));      // a bow, and a slow wave in it
}`;

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 mat;
#ifdef INST
attribute vec4 iPos, iVar;
#endif
#ifdef MORPH
attribute vec3 posB, norB, colB; attribute vec4 matB; uniform vec2 uMorph;
#endif
#ifdef REACH
uniform float uClock;
#endif
#ifdef OWN
uniform vec2 uOwn; varying vec3 vOwn;
${OWN_GLSL}
#endif
uniform vec3 uPlanet; uniform vec4 uWind; uniform float uTime; uniform vec4 uFade;
attribute vec3 color;
varying vec3 vCol, vN, vP; varying vec4 vMat; varying float vFade; varying vec4 vInst;
#ifdef EXTRA_PARS_V
EXTRA_PARS_V
#endif
void main(){
  vec3 transformed = position, objectNormal = normal; vMat = mat; vCol = color; vInst = vec4(0.0); vFade = 1.0;
#ifdef MORPH
  { float k = smoothstep(uMorph.x, uMorph.y, length((modelMatrix * vec4(iPos.xyz, 1.0)).xyz)); transformed = mix(position, posB, k); objectNormal = mix(normal, norB, k); vCol = mix(color, colB, k); vMat = mix(mat, matB, k); }
#endif
  vec3 rest = transformed; vMat.x *= 3.984;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
#ifdef EXTRA_V
  EXTRA_V
#endif
#ifdef INST
  vInst = iVar;
#ifdef OWN
  vOwn = transformed + iVar.z * 37.0 * vec3(1.0, 0.0, 1.0);
#ifdef MORPH
  vInst.x = mix(step(length(normal), 0.75), step(length(norB), 0.75), smoothstep(uMorph.x, uMorph.y, length((modelMatrix * vec4(iPos.xyz, 1.0)).xyz)));
#else
  vInst.x = step(length(normal), 0.75);
#endif
       // 1: a leaf, light comes through it. Their normals are half as long (life/plantkit.js build)
  ownShape(transformed, objectNormal, uOwn, iVar.z);
#endif
${PLACE_GLSL}  float ph = dot(base, vec3(0.071, 0.053, 0.083)) + iVar.z * 6.0;
  float d = length(base);
  vFade = min(smoothstep(uFade.x, uFade.y, d), 1.0 - smoothstep(uFade.z, uFade.w, d));
#ifdef REACH
  { float r = min(iVar.w, uFade.w); vFade = 1.0 - smoothstep(r * 0.82, r, d); }
  if (iVar.y >= 2.0) { float b = floor(iVar.y * 0.5) - 1.0; vInst.y = iVar.y - (b + 1.0) * 2.0; vFade *= smoothstep(0.0, 1.0, mod(uClock * 32.0 - b, 4096.0) / 32.0); }
  { float gr = vFade * (2.0 - vFade); wp = base + (wp - base) * gr; transformed *= gr; vFade = step(0.004, vFade); }      // it comes up out of the ground and goes back into it: sifted by single points it glitters at every step
#endif
#else
  vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz; vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
  float ph = dot((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, vec3(0.071, 0.053, 0.083));
#endif
  if (vMat.y > 0.001) { float g = sin(uTime * 0.9 + ph) * 0.6 + sin(uTime * 2.3 + ph * 2.7 + rest.y * 0.6) * 0.3 + sin(uTime * 5.1 + ph * 5.0 + rest.x * 3.0) * 0.12; wp += uWind.xyz * (vMat.y * uWind.w * (0.45 + 0.75 * g)) * length(transformed) * 0.16; }
#ifdef REACH
  vFade *= smoothstep(uFade.x, uFade.y, length(wp));      // what would hang before the eye thins out (fade, of which only the near half counts here)
#endif
  vP = wp; vN = wn;
#ifdef EXTRA_END_V
  EXTRA_END_V
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
#ifdef WHOLE
  if (vFade < 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
#endif
}`;

// Bark, drawn on whatever is wood, close by: 0 furrows, 1 rings, 2 plates, 3 eyes, 4 a skin that has split into lozenges. p in the plant's own meters. -> 0 as it was .. 1 deep in a crack
const BARK_GLSL = /* glsl */`
uniform vec4 uBark; varying vec3 vOwn;
float crack(vec3 q, float w){ return 1.0 - smoothstep(w * 0.4, w, abs(texture(tNoise, q).r - 0.5)); }
float barkOf(vec3 p, float px){
  float a = p.y * uBark.w, c = cos(a), s = sin(a), k = uBark.x, w = 0.02 + px; vec3 q = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c) * uBark.y; vec3 v = q * vec3(0.19, 0.022, 0.19);
  if (k < 0.5) return max(crack(v, w), 0.55 * crack(v * 2.3 + 0.37, w * 1.4));
  if (k < 1.5) { float y = q.y * 0.5 + 0.7 * (texture(tNoise, q * vec3(0.06, 0.012, 0.06)).r - 0.5), f = abs(fract(y) - 0.5) * 2.0, m = texture(tNoise, vec3(0.5, floor(y) * 0.137, 0.2)).g; return smoothstep(0.9 - px * 3.0, 0.99, f) * (0.35 + m) + 0.3 * crack(v * 1.7, w); }
  if (k < 2.5) { float y = q.y * 0.32 + 3.0 * texture(tNoise, v * 0.8 + 0.2).g; return max(crack(v * 1.2, w * 1.2), smoothstep(0.9 - px * 2.0, 0.985, abs(fract(y) - 0.5) * 2.0)); }
  if (k < 3.5) { float n = texture(tNoise, q * vec3(0.11, 0.24, 0.11)).g; return smoothstep(0.70, 0.76, n) * (1.0 - 0.75 * smoothstep(0.79, 0.84, n)); }
  return max(crack(q * vec3(0.13, 0.05, 0.13) + p.yyy * uBark.y * 0.035, w), crack(q * vec3(0.13, 0.05, 0.13) - p.yyy * uBark.y * 0.035 + 0.43, w));
}`;

// The drawing on large leaves, close by, quiet: 0 veins that run outward from the stem and part, 1 a few ribs with branches that thin out, 2 bands from edge to edge. p in the plant's own meters, px: how much
// of it one point covers. -> 0 .. 1 in the line
const LEAF_GLSL = /* glsl */`
uniform vec4 uLeaf;
float leafOf(vec3 p, float px){
  float k = uLeaf.x, s = uLeaf.y, w = 0.022 + px * s * 0.2, r = length(p.xz);
  if (k > 1.5) { float y = r * s * 0.8 + p.y * s * 0.45 + 1.8 * texture(tNoise, p * s * 0.035).r; return smoothstep(0.76 - px * s, 0.9, abs(fract(y) - 0.5) * 2.0); }
  float a = atan(p.z, p.x) / 6.28318;
  if (k < 0.5) { vec3 q = vec3(a * uLeaf.w, r * s * 0.022, p.y * s * 0.03); return max(crack(q, w), 0.6 * crack(vec3(q.x * 2.0 + 0.3, q.y * 1.7, q.z * 2.0), w * 1.3)); }
  // a few ribs that run outward, and branches that leave them slantwise, thin out and are gone before they meet the next rib's; all of it fades to the rim
  float n = texture(tNoise, p * s * 0.03).r - 0.5, f = fract(a * uLeaf.w + n * 0.5) - 0.5, d = abs(f) * 2.0, h = 3.14159 * r * s / uLeaf.w, x = d * h, e = px * s, out_ = clamp(r * s * 0.6 / uLeaf.w, 0.0, 1.0);
  float wr = min(0.16 - 0.1 * out_, 0.3 * h) + e * 0.7, rib = 1.0 - smoothstep(wr * 0.4, wr, x);
  float y = (r + p.y * 0.55) * s * 0.62 - x * 0.55 + n * 1.5 + (f > 0.0 ? 0.5 : 0.0), wb = 0.075 * (1.0 - d) + e * 0.5, b = (1.0 - smoothstep(wb * 0.4, wb, abs(fract(y) - 0.5))) * (1.0 - smoothstep(0.15, 0.85, d)) * smoothstep(0.5, 1.2, h);
  return max(rib, 0.75 * b) * (1.0 - 0.6 * smoothstep(0.6, 1.05, out_));
}`;

const FRAG = /* glsl */`
precision highp float;
${NOISE_GLSL}
${SUN_GLSL}
${LIGHT_GLSL}
uniform vec3 uTint; uniform float uGlow, uWrap, uDissolve;
#ifdef GRAIN
uniform vec3 uTile, uBeds;
#endif
varying vec3 vCol, vN, vP; varying vec4 vMat; varying float vFade; varying vec4 vInst;
#ifdef OWN
${BARK_GLSL}
${LEAF_GLSL}
#endif
#ifdef EXTRA_PARS_F
EXTRA_PARS_F
#endif
void main(){
  float by = bayer4(gl_FragCoord.xy); vec3 flat_ = normalize(cross(dFdx(vP), dFdy(vP)));
#ifndef WHOLE
  if (vFade <= by) discard;
  if (uDissolve < 1.0 && uDissolve <= bayer8(gl_FragCoord.xy)) discard;
#endif
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 alb = vCol * uTint; float glow = vMat.x * uGlow, gloss = vMat.z, ao = vMat.w, wrap = uWrap;
#ifdef INST
  alb *= 0.82 + 0.36 * vInst.y;
#endif
#ifdef GRAIN
  { vec3 gu = normalize(vP - uPlanet), gq = vP + uTile - gu * (altitudeOf(vP) * 0.7); float gd = length(vP); if (gd < 140.0) { float g1 = texture(tNoise, gq * 41.0 / 512.0).g - 0.5, g2 = texture(tNoise, gq * 149.0 / 512.0).g - 0.5; alb *= max(0.0, 1.0 + GRAIN * (g1 * 1.1 * (1.0 - smoothstep(40.0, 140.0, gd)) + g2 * 0.9 * (1.0 - smoothstep(8.0, 34.0, gd)))); }
    if (uBeds.x >= 0.0) {                                      // a stone that came out of the ground goes on with its beds (planet/ground.js)
      vec3 bq = (vP + uTile) / 512.0; float h = altitudeOf(vP) + (texture(tNoise, bq).r - 0.5) * 16.0 + (texture(tNoise, bq * 3.0).r - 0.5) * 5.0, b = h * 0.33 + 0.9 * sin(h * 0.21) + 0.5 * sin(h * 0.083 + 1.0), k = floor(b), e = fract(b), t = fract(k * 0.618034 + 0.13), w = clamp(gd * 0.0014, 0.05, 0.5);
      alb *= 0.84 + 0.32 * mix(t, 0.5, w); alb = mix(alb, uBeds, step(0.72, t) * 0.34 * (1.0 - w)); alb *= 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.09, min(e, 1.0 - e))) * (1.0 - smoothstep(60.0, 320.0, gd));
    } }
#endif
#ifdef OWN
  float px = max(length(dFdx(vOwn)), length(dFdy(vOwn))) * uBark.y * 0.4, wood = uBark.z * (1.0 - smoothstep(0.0, 0.5, vInst.x)); if (wood > 0.01) {      // far off, its mean: the lines may go, the tree does not grow paler
    float far = smoothstep(0.14, 0.045, px), b = 0.2; if (far > 0.0) { b = mix(b, barkOf(vOwn, px) * mix(1.0, 0.4, smoothstep(0.01, 0.08, px)), far); alb *= 1.0 + 0.22 * far * (texture(tNoise, vOwn * uBark.y * vec3(0.05, 0.014, 0.05) + 0.7).g - 0.5); }
    b *= wood; alb *= 1.0 - 0.62 * b; ao *= 1.0 - 0.45 * b; gloss *= 1.0 - b; }
  if (uLeaf.z != 0.0) { float p1 = px / (uBark.y * 0.4), lf = smoothstep(0.32, 0.1, p1 * uLeaf.y); if (lf > 0.0 && vInst.x > 0.5) alb *= 1.0 + uLeaf.z * lf * leafOf(vOwn - vInst.z * 37.0 * vec3(1.0, 0.0, 1.0), p1); }
#endif
#ifdef EXTRA_F
  EXTRA_F
#endif
  float sun = 0.0, leaf = 0.0;
#ifdef OWN
  leaf = vInst.x;
#endif
#ifdef THIN
  leaf = 0.7;
#endif
  if ((dot(N, uSunDir) > -wrap || leaf > 0.1) && uSunCol.g > 0.002) {
    sun = shadowNear(vP, flat_);
#ifndef INTERIOR
    if (sun > 0.0) sun *= shadowFar5(vP + N * 0.5, 14.0); if (sun > 0.0) sun *= shadowCloud(vP);
#endif
  }
  vec3 col = shade(alb, N, vP, gloss, ao, sun, wrap) * (1.0 - min(glow, 1.0) * 0.5) + alb * glow;
#if defined(OWN) || defined(THIN)
  if (leaf > 0.1 && sun > 0.0) {      // the sun behind it: the leaf's own colour, deeper, most of all when one looks toward the sun
    float nb = max(0.0, -dot(N, uSunDir)), to = max(0.0, dot(normalize(vP), uSunDir)); to *= to; col += uSunCol * alb * (alb / (max(alb.r, max(alb.g, alb.b)) + 0.04)) * (leaf * sun * (0.35 + 0.65 * ao) * (nb * 0.7 + (0.14 + 0.6 * nb) * to * to * 2.0));
  }
#endif
#ifdef EXTRA_OUT_F
  EXTRA_OUT_F
#endif
  float d = length(vP) * 0.01;
#ifdef INTERIOR
  d = -d;
#endif
  gl_FragColor = vec4(col, d);
}`;

const SHADOW_FRAG = /* glsl */`
precision highp float; varying float vFade; ${NOISE_GLSL}
void main(){
#ifndef WHOLE
  if (vFade <= 0.35) discard;
#endif
  gl_FragColor = vec4(1.0); }`;

export function lit(o = {}) {
  const defines = {};
  if (o.instanced) defines.INST = 1;
  if (o.interior) defines.INTERIOR = 1;
  if (o.morph) defines.MORPH = 1;
  if (o.reach) defines.REACH = 1;
  if (o.whole) defines.WHOLE = 1;
  const W = o.wrap?.tall ? o.wrap : null; if (W && o.instanced) defines.OWN = 1; if (o.name === 'cover') defines.THIN = 1;      // grass is all leaf
  if (o.grain) defines.GRAIN = Number(o.grain).toFixed(2);
  // small shader additions: GLSL statements run at that point (see the names in scope above)
  const ex = o.extra || {};
  for (const [k, d] of [['parsV', 'EXTRA_PARS_V'], ['vert', 'EXTRA_V'], ['vertEnd', 'EXTRA_END_V'], ['parsF', 'EXTRA_PARS_F'], ['frag', 'EXTRA_F'], ['out', 'EXTRA_OUT_F']]) if (ex[k]) defines[d] = 1;
  const inject = (src) => src.replace(/^\s*(EXTRA_[A-Z_]+)\s*$/gm, (_, n) => ({ EXTRA_PARS_V: ex.parsV, EXTRA_V: ex.vert, EXTRA_END_V: ex.vertEnd, EXTRA_PARS_F: ex.parsF, EXTRA_F: ex.frag, EXTRA_OUT_F: ex.out }[n] || ''));
  const fade = o.fade || [-2, -1, 1e9, 2e9];
  const uniforms = { ...U, uTint: { value: new THREE.Vector3(...(o.tint || [1, 1, 1])) }, uGlow: { value: o.glow ?? 1 }, uWrap: { value: W ? W.soft : o.wrap ?? 0.12 }, ...(W ? { uOwn: { value: new THREE.Vector2(W.tall, W.own) }, uBark: { value: new THREE.Vector4(...(W.bark || [0, 1, 0, 0])) }, uLeaf: { value: new THREE.Vector4(...(W.leaf || [0, 1, 0, 1])) } } : {}), uFade: { value: new THREE.Vector4(...fade) }, uDissolve: { value: 1 }, ...(o.grain ? { uBeds: { value: new THREE.Vector3(-1, 0, 0) } } : {}), ...(o.morph ? { uMorph: { value: new THREE.Vector2(...o.morph) } } : {}), ...(o.uniforms || {}) };
  const m = new THREE.ShaderMaterial({ name: o.name || 'lit', defines, uniforms, vertexShader: inject(VERT), fragmentShader: inject(FRAG), side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide });
  m.userData.shadow = () => {
    if (!m.userData.sm) { const s = new THREE.ShaderMaterial({ name: 'shadow', defines, uniforms, vertexShader: inject(VERT), fragmentShader: SHADOW_FRAG, side: o.doubleSide ? THREE.DoubleSide : THREE.BackSide, colorWrite: false }); m.userData.sm = s; }
    return m.userData.sm;
  };
  return m;
}

export const casters = new Set();
export function cast(mesh, on = true) { if (on) { casters.add(mesh); mesh.layers.enable(LAYER.CAST); } else { casters.delete(mesh); mesh.layers.disable(LAYER.CAST); } return mesh; }

// ---- light drawn after the fog. fogged = 0..1: how much the fog swallows it with distance.
export const FOGU = { uFogSigma: { value: 0.0008 }, uFogTint: C(0.6, 0.65, 0.7) };
export function glowMat({ color = [1, 1, 1], power = 1, vertexColors = false, kind = 'halo', fogged = 1, side = THREE.DoubleSide, uniforms = {}, vert = '', frag = '', pars = '' } = {}) {
  return new THREE.ShaderMaterial({
    name: 'glow', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, side,
    uniforms: { uTime: U.uTime, uColor: { value: new THREE.Vector3(...color) }, uPower: { value: power }, uFogged: { value: fogged }, ...FOGU, ...uniforms },
    vertexShader: `${pars} ${vertexColors ? 'attribute vec3 color; varying vec3 vC;' : ''} varying vec2 vUv; varying vec3 vP; varying vec3 vN;
      void main(){ vUv = uv; vec3 p = position; ${vertexColors ? 'vC = color;' : ''} ${vert} vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; ${NOISE_GLSL} ${pars.replace(/attribute[^;]*;/g, '')} uniform vec3 uColor; uniform float uPower, uTime, uFogged, uFogSigma; varying vec2 vUv; varying vec3 vP; varying vec3 vN; ${vertexColors ? 'varying vec3 vC;' : ''}
      void main(){ vec2 q = vUv * 2.0 - 1.0; float r2 = dot(q, q); vec3 c = uColor * uPower ${vertexColors ? '* vC' : ''}; float a = ${kind === 'halo' ? 'exp(-r2 * 4.5) * max(0.0, 1.0 - r2)' : '1.0'};
      ${frag}
      a *= mix(1.0, exp(-length(vP) * uFogSigma), uFogged); gl_FragColor = vec4(c * a, 0.0); }`,
  });
}
// a halo that always faces the eye. Add it to anything; scale sets its size in meters.
export function halo(color, power, size, opts = {}) {
  const m = new THREE.Mesh(haloGeo(), glowMat({ color, power, ...opts, vert: `vec4 c0 = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); float sz = length(modelMatrix[0].xyz); vec3 F = normalize(c0.xyz), R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), UU = cross(F, R); vUv = uv; vP = c0.xyz + (R * position.x + UU * position.y) * sz - F * sz * 0.15; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (true) return;` }));
  m.scale.setScalar(size); m.layers.set(LAYER.FX); m.frustumCulled = false; m.renderOrder = 5;
  return m;
}
let _hg = null; const haloGeo = () => _hg || (_hg = new THREE.PlaneGeometry(2, 2));

export const fx = (obj, order = 0) => { obj.traverse((o) => { o.layers.set(LAYER.FX); o.renderOrder = order; }); return obj; };   // draw after the fog

// Extra for lit({ instanced }): a stem that would be thinner than a point and a half of the picture is drawn a point and a half wide, square to the eye. Else it comes
// and goes in dots. At most four times its width: a far bank of reeds must not close up. line: which way out from its middle and how far, how wide (life/plantkit.js
// edge); a shape that has none reads zeros here. The uniforms uRes uTan are those of composite.js
export const THREAD = {
  parsV: `attribute vec4 line; uniform vec2 uRes, uTan;
#ifdef MORPH
attribute vec4 lineB;
#endif
`,
  vertEnd: `{ vec4 ln = line;
#ifdef MORPH
  ln = mix(line, lineB, smoothstep(uMorph.x, uMorph.y, length((modelMatrix * vec4(iPos.xyz, 1.0)).xyz)));
#endif
  float ll = length(ln.xyz); if (ll > 0.2 && projectionMatrix[2][3] < -0.5 && dot(transformed, transformed) > 1e-8) {
    float most = exp2(ln.w * 16.0 - 14.0) * iPos.w, w = most * max(0.0, ll * 2.0 - 1.0), need = min(1.5 * -(viewMatrix * vec4(wp, 1.0)).z * uTan.y / uRes.y, most * 4.0);
    vec3 sd = (X * ln.x + up * ln.y + Z * ln.z) / ll, p = sd - wp * (dot(sd, wp) / dot(wp, wp)); float l = length(p); if (l > 0.04) { wp += p / l * max(0.0, need - w * l); vP = wp; } } }`,
};

// Extra for lit({ instanced }): plants that notice who comes near (essence/order.js web). uNear: who is there, from the eye, and how far each is felt, in meters. uHear: what they do (1: they fold up, 2: they
// stand folded until somebody comes, 3: they lean away, 4: nothing), how far folded they stand by themselves (the hour of the day), how much they mind anybody, how tall they are
// uPulse: a wave that goes through all of them, where it began (from the eye) and how far it is; uBeat: how broad, how bright, how far they fold as it passes, 1 if there is one (planet.js _beat)
export const HEAR = {
  parsV: 'uniform vec4 uNear[6]; uniform vec4 uHear, uPulse, uBeat; uniform vec3 uBeatC; vec4 vHear = vec4(0.0); float vBeat = 0.0;\n',
  vert: `if (uHear.x > 0.5) {
    vec3 hp = (modelMatrix * vec4(iPos.xyz, 1.0)).xyz; for (int i = 0; i < 6; i++) if (uNear[i].w > 0.0) { vec3 q = hp - uNear[i].xyz; float k = 1.0 - smoothstep(uNear[i].w * 0.35, uNear[i].w, length(q)); if (k > vHear.w) vHear = vec4(q, k); }
    vHear.w *= uHear.z; float f = uHear.x < 1.5 ? max(uHear.y, vHear.w) : uHear.x < 2.5 ? uHear.y * (1.0 - vHear.w) : uHear.x < 3.5 ? uHear.y : 0.0, h = clamp(transformed.y / uHear.w, 0.0, 1.0), l = length(transformed.xz);
    if (uBeat.w > 0.5) { float d = (length(hp - uPulse.xyz) - uPulse.w) / uBeat.x; vBeat = exp(-d * d) * (d < 0.0 ? 1.0 : exp(-d * d)); f = max(f, vBeat * uBeat.z); vBeat *= uBeat.y * (0.25 + 0.75 * h); }
    f *= smoothstep(0.04, 0.4, h + l / uHear.w * 0.6); transformed.xz *= 1.0 - 0.74 * f; transformed.y += 0.5 * f * l * (1.0 - 0.55 * h); }
  `,
  vertEnd: `if (vBeat > 0.01) { vMat.x += vBeat; vCol = mix(vCol, uBeatC, min(0.85, vBeat)); }
  if (uHear.x > 2.5 && uHear.x < 3.5 && vHear.w > 0.0) { vec3 q = vHear.xyz - up * dot(vHear.xyz, up); float h = clamp(rest.y / uHear.w, 0.0, 1.0), b = vHear.w * h * h * uHear.w * iPos.w * 0.5; wp += normalize(q + 1e-4) * b - up * b * 0.45; vP = wp; }
  `,
};

// ---- life that is somewhere else (planet.js)
// Coming up out of the ground: extra for lit({ instanced }). uBirth: where the wave began (from the eye) and
// its age in seconds, less than 0: nothing is growing. uRise: how long this kind takes to stand up.
export const WAVE = 22, WAVE_NEAR = 120;                      // m/s for the first 120 m, then faster and faster: the far hills do not wait
export const waveTime = (d) => d < WAVE_NEAR ? d / WAVE : WAVE_NEAR / WAVE * (1 + Math.log(d / WAVE_NEAR));
export const GROW = {
  parsV: 'uniform vec4 uBirth; uniform float uRise; varying float vBorn;',
  vert: `vBorn = 0.0;
  if (uBirth.w >= 0.0) {
    float gd = length((modelMatrix * vec4(iPos.xyz, 1.0)).xyz - uBirth.xyz), gx = (uBirth.w - (gd < ${WAVE_NEAR}.0 ? gd / ${WAVE}.0 : ${(WAVE_NEAR / WAVE).toFixed(4)} * (1.0 + log(gd / ${WAVE_NEAR}.0))) - iVar.z * 0.35) / uRise;
    if (gx <= 0.0) transformed = vec3(0.0);
    else {                                                     // a shoot first, then it opens: two springs, the second a little behind
      float hx = max(0.0, gx * 0.9 - 0.16), sy = 1.0 - exp(-2.5 * gx) * (cos(3.1416 * gx) + 0.796 * sin(3.1416 * gx)), sw = 1.0 - exp(-2.1 * hx) * (cos(3.1416 * hx) + 0.668 * sin(3.1416 * hx)), tw = (1.0 - sw) * 1.5, tc = cos(tw), ts = sin(tw);
      transformed = vec3(transformed.x * tc + transformed.z * ts, transformed.y * sy, transformed.z * tc - transformed.x * ts) * vec3(sw, 1.0, sw); objectNormal = vec3(objectNormal.x * tc + objectNormal.z * ts, objectNormal.y, objectNormal.z * tc - objectNormal.x * ts);
      vBorn = smoothstep(0.0, 0.2, gx) * exp(-max(0.0, gx - 0.8) * uRise * 0.65);
    }
  }`,
  parsF: 'uniform vec3 uVeil; varying float vBorn;',
  out: 'if (vBorn > 0.004) col = mix(col, uVeil * (0.5 + 1.5 * dot(uHorCol, vec3(0.3, 0.5, 0.2))) * (0.4 + 0.5 * dot(vCol, vec3(0.4)) + 0.3 * dot(N, normalize(vP - uPlanet))), vBorn * 0.75);',
};

// Outlines of what is not here for you. The plants themselves are drawn into a small picture of their own
// (which nature, how strongly, how far, which plant), and ghostView finds the edges in it: a line one pixel
// wide whatever the shape, hollow inside, with a breath of light on both sides. Both are only drawn while there are any.
// per plant: iPos, iVar as above, iGho (nature 0..7, born at, gone at, height in m)
export const ghostMat = (uniforms) => new THREE.ShaderMaterial({
  name: 'ghost', side: THREE.DoubleSide, uniforms: { ...U, uNow: { value: 0 }, ...uniforms },
  vertexShader: `attribute vec4 mat, iPos, iVar, iGho; uniform vec3 uPlanet; uniform float uTime, uNow; varying vec3 vP; varying vec4 vG; varying float vH; ${OWN_GLSL}
    void main(){ float age = uNow - iGho.y, left = iGho.z - uNow, h = position.y / iGho.w, H = iGho.w * iPos.w;
      // a small one stands a little larger the farther off it is, so that its shape can be told; it is its own size close to, and when it goes
      float big = 1.0 + (clamp(length((modelMatrix * vec4(iPos.xyz, 1.0)).xyz) * 0.05 / H, 1.0, 2.5) - 1.0) * smoothstep(0.0, 1.4, left); vec3 transformed = position, objectNormal = normal; ownShape(transformed, objectNormal, vec2(iGho.w, 1.0), iVar.z); transformed *= big; H *= big;
${PLACE_GLSL}
      wp += (X * sin(uTime * 0.55 + iVar.z * 40.0) + Z * cos(uTime * 0.43 + iVar.z * 23.0)) * (mat.y * 0.05 * H * h);           // it moves, but not in this wind
      float draw = clamp(age / (0.5 + 0.12 * sqrt(H)), 0.0, 1.0);                                             // drawn from the ground up
      vH = h - draw * 1.15; vP = wp; vG = vec4(iGho.x + 1.0, smoothstep(0.0, 1.6, left) * (0.72 + 1.3 * exp(-age * 1.9) + 0.28 * sin(h * 5.0 - uTime * 1.1 + iVar.z * 30.0)) * mix(0.45, 1.0, smoothstep(0.0, 0.3, h)), length(base), 0.1 + 0.9 * iVar.z);
      gl_Position = projectionMatrix * viewMatrix * vec4(age > 0.0 && left > 0.0 ? wp : base, 1.0); }`,
  fragmentShader: `precision highp float; uniform sampler2D tScene; varying vec3 vP; varying vec4 vG; varying float vH;
    void main(){ if (vH > 0.0) discard; float s = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a * 100.0, d = length(vP), over = d - s; if (s < 0.0 || over > 1.6) discard;      // the ship's inside, or something nearer; grass only dims it
      gl_FragColor = vec4(vG.x, max(0.0, vG.y) * (over > 0.1 + d * 0.01 ? 0.5 : 1.0), d, vG.w); }`,
});
export const ghostView = (uniforms) => new THREE.ShaderMaterial({
  name: 'ghosts', transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uHorCol: U.uHorCol, tGhost: { value: null }, uTones: { value: [] }, ...uniforms },
  vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `precision highp float; uniform sampler2D tGhost; uniform vec3 uTones[8], uHorCol; uniform float uSigma;
    ivec2 hi; vec4 G(ivec2 p){ return texelFetch(tGhost, clamp(p, ivec2(0), hi), 0); }
    void main(){ ivec2 p = ivec2(gl_FragCoord.xy); hi = textureSize(tGhost, 0) - 1; vec4 s = G(p), q = s; float line = 0.0, soft = 0.0, w = 0.0;
      for (int i = 0; i < 4; i++) { ivec2 o = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1); vec4 n = G(p + o);
        if (s.x > 0.5) { if (n.x < 0.5) line = 1.0; else if (n.z - s.z > 0.05 + s.z * 0.012) line = max(line, abs(n.w - s.w) > 0.002 ? 0.9 : 0.4 * smoothstep(26.0, 6.0, s.z)); }
        for (int j = 2; j <= 4; j += 2) { vec4 m = G(p + o * j + ivec2(o.y, o.x) * (j / 2)); float k = j == 2 ? 0.16 : 0.09; if (s.x > 0.5) { if (m.x < 0.5) soft += k; } else if (m.x > 0.5) { soft += k * m.y; if (m.y > q.y) q = m; } } if (s.x < 0.5 && n.x > 0.5) { soft += 0.1 * n.y; if (n.y > q.y) q = n; } }
      if (q.x < 0.5) discard;
      vec3 c = uTones[int(q.x - 0.5)]; float air = mix(1.0, exp(-q.z * uSigma), 0.6), lum = 0.3 + 1.6 * dot(uHorCol, vec3(0.3, 0.5, 0.2)), k = s.x > 0.5 ? q.y : 1.0;
      float light = s.x > 0.5 ? line + soft * 0.3 + 0.05 : soft * 0.32, hide = s.x > 0.5 ? line * 0.8 + 0.16 : soft * 0.1;
      gl_FragColor = vec4(c * (lum * light * k * air), min(0.95, hide * min(1.0, k)) * air); }`,
});
// a flower is a few pixels wide from twenty steps away: a breath of its colour stands about it, so that it is found
export const ghostGlow = (uniforms) => new THREE.ShaderMaterial({
  name: 'ghost-glow', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { ...U, uNow: { value: 0 }, uTones: { value: [] }, ...uniforms },
  vertexShader: `attribute vec4 iPos, iVar, iGho; uniform vec3 uPlanet, uTones[8], uHorCol; uniform float uTime, uNow, uSigma; varying vec2 vQ; varying vec4 vC; varying float vLow;
    void main(){ vec3 b = (modelMatrix * vec4(iPos.xyz, 1.0)).xyz, up = normalize(b - uPlanet); float age = uNow - iGho.y, left = iGho.z - uNow, H = iGho.w * iPos.w, d = length(b); H *= clamp(d * 0.05 / H, 1.0, 2.5); float sz = 0.35 + 0.8 * H; b += up * H * 0.62; vLow = H * 0.62 / sz;      // it thins out toward the ground, or the ground would cut it
      vec3 F = normalize(b), R = normalize(cross(up, F)), Y = cross(F, R); float k = smoothstep(0.0, 0.9, age) * smoothstep(0.0, 1.6, left) * (0.75 + 0.9 * exp(-age * 1.6) + 0.25 * sin(uTime * 0.8 + iVar.z * 40.0)) * mix(1.0, exp(-d * uSigma), 0.6) * mix(0.4, 1.0, smoothstep(4.0, 14.0, d)) * smoothstep(1.0, 3.0, d);
      vQ = position.xy; vC = vec4(uTones[int(iGho.x + 0.5)] * (0.3 + 1.6 * dot(uHorCol, vec3(0.3, 0.5, 0.2))), 1.0) * k; gl_Position = projectionMatrix * viewMatrix * vec4(age > 0.0 && left > 0.0 ? b + (R * position.x + Y * position.y) * sz : b, 1.0); }`,
  fragmentShader: 'precision highp float; varying vec2 vQ; varying vec4 vC; varying float vLow; void main(){ float r = dot(vQ, vQ); if (r > 1.0) discard; float a = exp(-r * 3.5) * (1.0 - r) * smoothstep(-vLow, 0.1, vQ.y); gl_FragColor = vec4(vC.rgb * a * 0.21, min(1.0, vC.a) * a * 0.15); }',
});
