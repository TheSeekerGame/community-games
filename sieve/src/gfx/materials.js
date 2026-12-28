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
//      doubleSide, tint: [r,g,b], glow: number (multiplies glow), wrap: 0..1 (soft light through leaves)
//      fade: [near0, near1, far0, far1]   dithers in between near0..near1, out between far0..far1
//      morph: [a, b]     between a and b meters the thing slides into its next, simpler self (posB norB colB matB, life/slide.js)
//      reach: true       iVar.w is how far this one is seen (dithers out before that); iVar.y above 2: it has just arrived, and dithers in
//   glowMat({...}) -> additive light: halos, beams, motes. Drawn after the fog, depth-tested.
//   glassMat({...}) -> see-through panes, drawn after the fog.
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
  uLightPos: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 0)) },    // xyz, radius (0 = off)
  uLightCol: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
  tShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowTexel: { value: 1 / 1024 }, uShadowGrid: { value: 0.1 },       // uShadowGrid: meters across one point of the shadow map
 
  tLocal: { value: null }, uLocalOrg: C(), uLocalE: C(1, 0, 0), uLocalN: C(0, 0, 1), uLocalInv: { value: 1 / 2048 }, uLocalOn: { value: 0 }, uR: { value: 25000 },
  tNoise: { value: null },
  uCloud: { value: new THREE.Vector4(1400, 0, 0, 0) },       // height, cover 0..1, darkness, unused
  uCloudOff: C(),
};

export const NOISE_GLSL = /* glsl */`
float bayer4(vec2 p){ ivec2 i = ivec2(p) & 3; const float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i.x + i.y * 4] + 0.5) / 16.0; }
float bayer8(vec2 p){ return (bayer4(p * 0.5) + bayer4(p) * 16.0 - 0.5) / 16.0; }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

// what blocks the sun: near shadow map, then the height of ground and crowns, then cloud
export const SUN_GLSL = /* glsl */`
uniform highp sampler2DShadow tShadow; uniform mat4 uShadowMat; uniform float uShadowOn, uShadowTexel, uShadowGrid;
uniform sampler2D tLocal; uniform vec3 uLocalOrg, uLocalE, uLocalN; uniform float uLocalInv, uLocalOn, uR;
uniform highp sampler3D tNoise; uniform vec4 uCloud; uniform vec3 uCloudOff;
uniform vec3 uPlanet, uSunDir;
float altitudeOf(vec3 p){                                  // meters above the sphere, steady in float32
  float r0 = length(uPlanet); vec3 up = -uPlanet / r0;
  float q = 2.0 * r0 * dot(up, p) + dot(p, p);
  return (r0 - uR) + q / (sqrt(r0 * r0 + q) + r0);
}
vec2 localUV(vec3 p){ vec3 d = p - uLocalOrg; return vec2(dot(d, uLocalE), dot(d, uLocalN)) * uLocalInv + 0.5; }
float cloudCover(vec3 p){                                  // p from the camera; cover at that place on the cloud shell
  vec3 q = normalize(p - uPlanet) * uR * 0.00022 + uCloudOff;
  float n = texture(tNoise, q).r * 0.55 + texture(tNoise, q * 2.7 + 0.31).r * 0.3 + texture(tNoise, q * 7.3 + uCloudOff.zxy).g * 0.15;
  float a = 0.78 - uCloud.y * 0.62;
  return smoothstep(a, a + 0.2, n);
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
float shadowFar(vec3 p, float start, int steps){            // march the height map toward the sun
  if (uLocalOn < 0.5) return 1.0;
  float alt = altitudeOf(p), up = dot(normalize(p - uPlanet), uSunDir), t = start, occ = 0.0;
  if (up > 0.75) return 1.0;
  for (int i = 0; i < steps; i++) {
    vec3 q = p + uSunDir * t; vec2 uv = localUV(q);
    if (any(lessThan(uv, vec2(0.01))) || any(greaterThan(uv, vec2(0.99)))) break;
    vec2 h = texture(tLocal, uv).rg; float a = alt + up * t + t * t * (1.0 - up * up) / (2.0 * uR);
    occ = max(occ, max(smoothstep(0.0, 3.0 + t * 0.03, h.r - a), 0.72 * smoothstep(0.0, 6.0 + t * 0.03, h.g - a)));
    t *= 1.75;
  }
  return 1.0 - occ;
}
float shadowCloud(vec3 p){
  if (uCloud.y < 0.02) return 1.0;
  float up = dot(normalize(p - uPlanet), uSunDir); float t = (uCloud.x - altitudeOf(p)) / max(up, 0.12);
  return t < 0.0 ? 1.0 : 1.0 - 0.82 * cloudCover(p + uSunDir * t) * smoothstep(0.02, 0.2, up);
}`;

export const LIGHT_GLSL = /* glsl */`
uniform vec3 uSunCol, uSkyCol, uHorCol, uGndCol, uCabAmb, uCabUp; uniform float uTime;
uniform vec4 uLightPos[${MAX_LIGHTS}]; uniform vec3 uLightCol[${MAX_LIGHTS}];
vec3 lampLight(vec3 P, vec3 N, float wrap){
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) continue; vec3 d = l.xyz - P; float r2 = dot(d, d); if (r2 > l.w * l.w) continue; float k = 1.0 - r2 / (l.w * l.w); s += uLightCol[i] * (max(0.0, (dot(N, d) / sqrt(r2 + 1e-4) + wrap) / (1.0 + wrap)) * k * k / (1.0 + r2 * 0.35)); }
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
${PLACE_GLSL}  float ph = dot(base, vec3(0.071, 0.053, 0.083)) + iVar.z * 6.0;
  float d = length(base);
  vFade = min(smoothstep(uFade.x, uFade.y, d), 1.0 - smoothstep(uFade.z, uFade.w, d));
#ifdef REACH
  vFade = 1.0 - smoothstep(iVar.w * 0.82, iVar.w, d);
  if (iVar.y >= 2.0) { float b = floor(iVar.y * 0.5) - 1.0; vInst.y = iVar.y - (b + 1.0) * 2.0; vFade *= smoothstep(0.0, 1.0, mod(uClock * 32.0 - b, 4096.0) / 32.0); }
  { float gr = vFade * (2.0 - vFade); wp = base + (wp - base) * gr; transformed *= gr; vFade = step(0.004, vFade); }      // it comes up out of the ground and goes back into it: sifted by single points it glitters at every step
#endif
#else
  vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz; vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
  float ph = dot((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, vec3(0.071, 0.053, 0.083));
#endif
  if (vMat.y > 0.001) { float g = sin(uTime * 0.9 + ph) * 0.6 + sin(uTime * 2.3 + ph * 2.7 + rest.y * 0.6) * 0.3 + sin(uTime * 5.1 + ph * 5.0 + rest.x * 3.0) * 0.12; wp += uWind.xyz * (vMat.y * uWind.w * (0.45 + 0.75 * g)) * length(transformed) * 0.16; }
  vP = wp; vN = wn;
#ifdef EXTRA_END_V
  EXTRA_END_V
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const FRAG = /* glsl */`
precision highp float;
${NOISE_GLSL}
${SUN_GLSL}
${LIGHT_GLSL}
uniform vec3 uTint; uniform float uGlow, uWrap, uDissolve;
#ifdef GRAIN
uniform vec3 uTile;
#endif
varying vec3 vCol, vN, vP; varying vec4 vMat; varying float vFade; varying vec4 vInst;
#ifdef EXTRA_PARS_F
EXTRA_PARS_F
#endif
void main(){
  float by = bayer4(gl_FragCoord.xy); vec3 flat_ = normalize(cross(dFdx(vP), dFdy(vP)));
  if (vFade <= by) discard;
  if (uDissolve < 1.0 && uDissolve <= bayer8(gl_FragCoord.xy)) discard;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 alb = vCol * uTint; float glow = vMat.x * uGlow, gloss = vMat.z, ao = vMat.w, wrap = uWrap;
#ifdef INST
  alb *= 0.82 + 0.36 * vInst.y;
#endif
#ifdef GRAIN
  { vec3 gu = normalize(vP - uPlanet), gq = vP + uTile - gu * (altitudeOf(vP) * 0.7); float gd = length(vP); if (gd < 140.0) { float g1 = texture(tNoise, gq * 41.0 / 512.0).g - 0.5, g2 = texture(tNoise, gq * 149.0 / 512.0).g - 0.5; alb *= max(0.0, 1.0 + GRAIN * (g1 * 1.1 * (1.0 - smoothstep(40.0, 140.0, gd)) + g2 * 0.9 * (1.0 - smoothstep(8.0, 34.0, gd)))); } }
#endif
#ifdef EXTRA_F
  EXTRA_F
#endif
  float sun = 0.0;
  if (dot(N, uSunDir) > -wrap && uSunCol.g > 0.002) {
    sun = shadowNear(vP, flat_);
#ifndef INTERIOR
    sun *= shadowFar(vP + N * 0.5, 14.0, 5) * shadowCloud(vP);
#endif
  }
  vec3 col = shade(alb, N, vP, gloss, ao, sun, wrap) * (1.0 - min(glow, 1.0) * 0.5) + alb * glow;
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
void main(){ if (vFade <= 0.35) discard; gl_FragColor = vec4(1.0); }`;

export function lit(o = {}) {
  const defines = {};
  if (o.instanced) defines.INST = 1;
  if (o.interior) defines.INTERIOR = 1;
  if (o.morph) defines.MORPH = 1;
  if (o.reach) defines.REACH = 1;
  if (o.grain) defines.GRAIN = Number(o.grain).toFixed(2);
  // small shader additions: GLSL statements run at that point (see the names in scope above)
  const ex = o.extra || {};
  for (const [k, d] of [['parsV', 'EXTRA_PARS_V'], ['vert', 'EXTRA_V'], ['vertEnd', 'EXTRA_END_V'], ['parsF', 'EXTRA_PARS_F'], ['frag', 'EXTRA_F'], ['out', 'EXTRA_OUT_F']]) if (ex[k]) defines[d] = 1;
  const inject = (src) => src.replace(/^\s*(EXTRA_[A-Z_]+)\s*$/gm, (_, n) => ({ EXTRA_PARS_V: ex.parsV, EXTRA_V: ex.vert, EXTRA_END_V: ex.vertEnd, EXTRA_PARS_F: ex.parsF, EXTRA_F: ex.frag, EXTRA_OUT_F: ex.out }[n] || ''));
  const fade = o.fade || [-2, -1, 1e9, 2e9];
  const uniforms = { ...U, uTint: { value: new THREE.Vector3(...(o.tint || [1, 1, 1])) }, uGlow: { value: o.glow ?? 1 }, uWrap: { value: o.wrap ?? 0.12 }, uFade: { value: new THREE.Vector4(...fade) }, uDissolve: { value: 1 }, ...(o.morph ? { uMorph: { value: new THREE.Vector2(...o.morph) } } : {}), ...(o.uniforms || {}) };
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
export function glowMat({ color = [1, 1, 1], power = 1, map = null, vertexColors = false, kind = 'halo', fogged = 1, side = THREE.DoubleSide, uniforms = {}, vert = '', frag = '', pars = '' } = {}) {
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

export function glassMat({ color = [0.5, 0.6, 0.65], alpha = 0.08, gloss = 1, interior = false } = {}) {
  return new THREE.ShaderMaterial({
    name: 'glass', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...U, uColor: { value: new THREE.Vector3(...color) }, uAlpha: { value: alpha }, uGloss: { value: gloss } },
    vertexShader: 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; uniform vec3 uColor, uSunDir, uSunCol, uSkyCol, uCabAmb; uniform float uAlpha, uGloss; varying vec3 vP, vN;
      void main(){ vec3 V = -normalize(vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float fr = pow(1.0 - max(0.0, dot(N, V)), 4.0);
      vec3 H = normalize(V + uSunDir); vec3 c = uColor * ${interior ? 'uCabAmb' : 'uSkyCol'} * (uAlpha + fr * 0.6) + uSunCol * pow(max(0.0, dot(N, H)), 220.0) * uGloss * 0.6; gl_FragColor = vec4(c, clamp(uAlpha + fr * 0.35, 0.0, 1.0)); }`,
  });
}
export const fx = (obj, order = 0) => { obj.traverse((o) => { o.layers.set(LAYER.FX); o.renderOrder = order; }); return obj; };   // draw after the fog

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
  vertexShader: `attribute vec4 mat, iPos, iVar, iGho; uniform vec3 uPlanet; uniform float uTime, uNow; varying vec3 vP; varying vec4 vG; varying float vH;
    void main(){ float age = uNow - iGho.y, left = iGho.z - uNow, h = position.y / iGho.w, H = iGho.w * iPos.w;
      // a small one stands a little larger the farther off it is, so that its shape can be told; it is its own size close to, and when it goes
      float big = 1.0 + (clamp(length((modelMatrix * vec4(iPos.xyz, 1.0)).xyz) * 0.05 / H, 1.0, 2.5) - 1.0) * smoothstep(0.0, 1.4, left); vec3 transformed = position * big, objectNormal = normal; H *= big;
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
