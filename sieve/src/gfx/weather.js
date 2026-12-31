// What falls and drifts: rain, snow, ash, spores, dust, leaves, pollen, fireflies, mist,
// plankton, lightning. All of it lives on the graphics card in boxes that wrap round the eye
// and are fixed to the world, so nothing is moved here but a few uniforms.
//
//   const w = new Weather({ stage, world, terra?, bus? })
//   w.update(dt, t, eye, up, weather, clock, windVec, { inside })     once a frame, AFTER light() (lightning adds to its light)
//     eye: stage.eye; windVec: direction times strength (0..1), or U.uWind.value; weather, clock: see ARCHITECTURE.md
//     ship: { pos, q } where the ship is: nothing falls inside its hull
//     inside: true aboard the ship (or set w.hole, meters around the eye kept free of everything)
//   far lightning (skies.js, sheet) is light in the clouds alone: no bolt, no thunder
//   slow falling lights at night (skies.js, starEach): drawn by the air pass, behind the clouds. w.shoot() for one now
//   w.strike(dist)  one bolt now;  bus 'thunder' { delay, dist, near 0..1 } is said for the sound
//   WET (from ruins/parts.js) follows the rain: 0 dry .. 1 soaked. Any material may read it.
// Five draw calls at most: fall, splash, drift, veils of mist, bolt.
import * as THREE from '../three.js';
import { U, MAX_LIGHTS } from './materials.js';
import { ADD, shape, many, film } from './sprites.js';
import { V3, F1, GONE, SHOW } from './glsl.js';
import { A } from './composite.js';
import { WET, SNOW, v3 } from '../ruins/parts.js';
import { Terra } from '../planet/terrain.js';
import { Rng, hash2 } from '../core/hash.js';
import { skyOf } from './skies.js';
import { beatOf } from '../universe/idea.js';
import { mix } from '../core/color.js';
import { clamp, damp, lerp, smooth, norm, cross, TAU } from '../core/math.js';

const KIND = { rain: 0, snow: 1, ash: 2, spores: 3, dust: 4, glass: 5, embers: 6, seeds: 7, threads: 8, motes: 9, up: 10, lit: 0 };      // the first five are what the world says falls, the others the forms it has there (skies.js)
//               fall m/s, wind share m/s, flutter m, exposure s, how many of them
const HOW = { rain: [9.5, 5.5, 0, 0.042], snow: [1.15, 3.6, 0.3, 0.02], ash: [0.55, 2.6, 0.5, 0.015], spores: [0.12, 1.2, 0.8, 0.0], dust: [0.25, 11, 0.25, 0.03],
  glass: [2.6, 4.2, 0.12, 0], embers: [0.8, 2.8, 0.45, 0.02], seeds: [0.35, 2.2, 0.6, 0, 0.16], threads: [0.12, 5, 0.5, 0, 0.065], motes: [-0.35, 0.8, 0.3, 0, 0.3], up: [-3.2, 1.2, 0, 0.09, 0.7] };

const PLAIN = { glass: 'snow', embers: 'ash', seeds: 'spores', threads: 'dust', motes: 'none', up: 'rain', lit: 'rain' };

const COMMON = /* glsl */`
uniform vec3 uTile, uPlanet, uUpv3, uSunDir, uSunCol, uSkyCol, uHorCol, uLocalOrg, uLocalE, uLocalN; uniform mat4 uShip; uniform vec2 uTan, uRes; uniform sampler2D tLocal; uniform highp sampler2D tScene;
uniform float uTime, uR, uLocalInv, uLocalOn, uGround, uSeaAlt, uHole, uSigma; uniform vec4 uMist, uLightPos[${MAX_LIGHTS}]; uniform vec3 uLightCol[${MAX_LIGHTS}], uRight, uUpv, uFwd;
float altOf(vec3 p){ float r0 = length(uPlanet); vec3 up = -uPlanet / r0; float q = 2.0 * r0 * dot(up, p) + dot(p, p); return (r0 - uR) + q / (sqrt(r0 * r0 + q) + r0); }
vec2 landAt(vec3 p){ if (uLocalOn > 0.5) { vec3 d = p - uLocalOrg; vec2 uv = vec2(dot(d, uLocalE), dot(d, uLocalN)) * uLocalInv + 0.5; if (uv.x > 0.01 && uv.x < 0.99 && uv.y > 0.01 && uv.y < 0.99) { vec2 g = textureLod(tLocal, uv, 0.0).rg; vec2 ue = vec2(dot(-uLocalOrg, uLocalE), dot(-uLocalOrg, uLocalN)) * uLocalInv + 0.5; float off = uGround - textureLod(tLocal, ue, 0.0).r; return g + off * exp(-dot(p, p) * 0.0012); } } return vec2(uGround, uGround - 50.0); }
vec3 ahead(float L){ return uFwd * (L * 0.36); }                      // the boxes sit in front of the eye: nothing is spent behind it
vec3 wrap(vec3 s, float L, vec3 off){ vec3 c = ahead(L); return mod(s * L + off - uTile - c, L) - L * 0.5 + c; }
float within(vec3 p, float L){ return smoothstep(0.5, 0.38, length(p - ahead(L)) / L); }
vec3 lampsAt(vec3 p){ vec3 s = vec3(0.0); for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) continue; vec3 d = l.xyz - p; float r2 = dot(d, d), k = max(0.0, 1.0 - r2 / (l.w * l.w)); s += uLightCol[i] * (k * k / (1.0 + r2 * 0.35)); } return s; }
float seen(vec3 p, float d){ vec3 h = pow(abs((uShip * vec4(p, 1.0)).xyz - vec3(0.0, 2.8, 0.1)) / vec3(3.7, 2.4, 8.7), vec3(2.6)); return exp(-d * (uSigma + uMist.x * 0.5)) * step(1.0, h.x + h.y + h.z) * (uHole > 0.0 ? smoothstep(uHole - 2.0, uHole + 1.0, d) : 1.0); }      // it stays dry inside the hull
// how far the picture is along the ray to p (meters), or -1 off the screen
float sceneAt(vec3 p){ float z = dot(p, uFwd); if (z < 0.05) return -1.0; vec2 uv = vec2(dot(p, uRight), dot(p, uUpv)) / z / uTan * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return -1.0; return abs(textureLod(tScene, uv, 0.0).a) * 100.0; }
#define NOWHERE { ${GONE} return; }
`;
const FALL_V = COMMON + /* glsl */`
attribute vec4 iS; attribute vec2 iT; uniform vec3 uOff, uVel, uCam, uTint, uGlowC; uniform float uHarsh, uKind, uAmt, uFlut, uExpo, uBig; uniform vec4 uHue; varying vec2 q; varying vec4 c; varying vec3 hard;      // hard: the shape (0 soft, 1 a streak, 2 a splinter, 3 a seed under its hoop, 4 a thread), its own number, how much of the width a line takes
void main(){
  q = position.xy; c = vec4(0.0); bool drop = uKind < 0.5 || uKind > 9.5; hard = vec3(drop ? 1.0 : 0.0, iS.w * 50.0, 0.1); if (iT.y > uAmt) NOWHERE
  float L = iT.x < 0.5 ? 16.0 : iT.x < 1.5 ? 32.0 : 64.0, k = (7.0 + floor(iS.w * 3.0)) / 8.0, h = fract(iS.w * 7.3), h2 = fract(iS.w * 31.7); vec3 p = wrap(iS.xyz, L, uOff * k);
  if (uFlut > 0.0) p += vec3(sin(uTime * (0.6 + h) + iS.x * 40.0), sin(uTime * 0.5 + h * 30.0) * 0.4, cos(uTime * (0.5 + h2) + iS.y * 40.0)) * uFlut;
  float d = length(p); if (d < 0.35 || dot(p, uFwd) < 0.0) NOWHERE
  vec2 g = landAt(p); float alt = altOf(p), over = alt - g.x; if (over < 0.0 || alt < uSeaAlt) NOWHERE
  vec3 F = p / d, rel = uVel * k - uCam, up = uUpv3; float px = d * uTan.y / uRes.y, edge = within(p, L) * seen(p, d) * (g.y > alt + 1.0 ? 0.35 : 1.0), w, l = 0.0, a = 0.0; vec3 amb = uHorCol * 0.6 + uSkyCol * 0.5, lamp = lampsAt(p), col; float fw = max(0.0, dot(F, uSunDir));
  if (!drop) px = d * uTan.y / min(uRes.y, 460.0);              // the drawn look is finer: there these would be too small to see
  vec3 e = rel * uExpo * 0.5; float el = length(e); if (el > 1.1) e *= 1.1 / el;
  if (drop) { w = max(0.0014, px * 0.9); a = edge * (0.07 + 0.36 * min(1.0, 3.0 / d)) * smoothstep(0.35, 1.4, d) * (0.45 + 0.55 * h); col = amb * 1.25 + uSunCol * (0.03 + 0.5 * pow(fw, 10.0)) + lamp * 1.5; }
  else if (uKind < 1.5) { float r = 0.006 + 0.008 * h * h2 + 0.004 * h; w = max(r, px * 1.15); a = edge * smoothstep(0.35, 1.3, d) * clamp(r * r / (w * w) * 2.6, 0.36, 1.0) * 0.95; col = (amb * 1.15 + uSunCol * (0.16 + 0.35 * pow(fw, 6.0)) + lamp * 0.9); }
  else if (uKind < 2.5) { float r = 0.007 + 0.013 * h * h2, spin = abs(sin(uTime * (1.2 + 2.0 * h) + h2 * 20.0)); w = max(r * (0.35 + 0.65 * spin), px * 1.1); a = edge * smoothstep(0.35, 1.3, d) * clamp(r * r / (w * w) * 2.4, 0.5, 1.0); col = amb * (h > 0.45 ? 1.25 : 0.2) + uSunCol * (h > 0.45 ? 0.14 : 0.03) + lamp * (h > 0.45 ? 0.8 : 0.3); if (h2 > 0.86) { float hot = smoothstep(0.35, 1.0, sin(uTime * 0.7 + h * 60.0)); col = uGlowC * hot * 1.6; a *= 0.55 * hot; w *= 1.2; } }
  else if (uKind < 3.5) { float r = 0.012 + 0.03 * h * h2; w = max(r * 1.8, px * 1.1); float b = 0.55 + 0.45 * sin(uTime * (0.4 + h) + h2 * 50.0); a = edge * 0.16 * b * clamp(r * r / (w * w) * 5.0, 0.25, 1.0); col = uTint * (amb * 1.5 + uSunCol * (0.1 + 0.8 * pow(fw, 5.0)) + lamp) + uGlowC * 0.55 * (1.0 - smoothstep(0.02, 0.6, uSunCol.g)); a *= 2.2; }
  else if (uKind > 4.5) {
    float near = smoothstep(0.35, 1.3, d), dark = 1.0 - smoothstep(0.02, 0.6, uSunCol.g);
    if (uKind < 5.5) { float r = 0.012 + 0.02 * h * h2, an = uTime * (0.7 + 1.1 * h) + h2 * 40.0, face = abs(sin(an)), gl = pow(max(0.0, sin(an * 0.7 + h * 30.0)), 14.0), z = h2 * 6.283 + uTime * (h - 0.5); w = max(r * (0.2 + 0.8 * face), px * 0.8); e = (uRight * cos(z) + uUpv * sin(z)) * max(r * 1.6, px * 1.3); a = edge * near * (0.34 + 0.36 * face + 0.3 * gl) * clamp(r * r / (w * w) * 2.0, 0.45, 1.0); col = amb * (0.85 + 0.6 * face) + uSunCol * (0.12 + 0.4 * pow(fw, 5.0) + 0.7 * gl) + lamp * (0.6 + 1.6 * gl); hard.x = 2.0; }
    else if (uKind < 6.5) { float r = 0.006 + 0.012 * h * h2, hot = smoothstep(0.2, 6.0, over) * smoothstep(-0.5, 0.6, sin(uTime * (0.5 + 0.6 * h) + h2 * 60.0)) * smoothstep(0.25, 0.5, h2); w = max(r, px * mix(1.6, 1.15, dark)) * (1.0 + 0.5 * hot); a = edge * near * mix(clamp(r * r / (w * w) * 2.4, 0.45, 0.9), 1.0, hot); col = mix(amb * (h > 0.6 ? 1.1 : 0.2) + lamp * 0.4, uGlowC * (1.1 + 1.3 * h) * mix(3.2, 1.0, dark), hot); }
    else if (uKind < 7.5) { float r = 0.035 + 0.05 * h * h2; w = max(r, px * 1.4); hard.x = w > px * 3.5 ? 3.0 : 0.0; hard.z = clamp(px * 0.9 / w, 0.07, 0.3); a = edge * near * 0.9 * (hard.x > 1.0 ? 1.0 : clamp(r * r / (w * w), 0.3, 0.8)); e = vec3(0.0); a *= smoothstep(1.5, 3.5, d); col = mix(vec3(0.75), uTint, 0.6) * (amb * 1.5 + uSunCol * (0.15 + 0.8 * pow(fw, 4.0)) + lamp) + uGlowC * 0.4 * dark; }
    else if (uKind < 8.5) { w = 0.05 + 0.07 * h2; e = normalize(uVel + up * (h - 0.5) * 2.0 + uUpv * 0.01) * (0.3 + 0.7 * h); hard.x = 4.0; hard.z = clamp(px * 0.8 / w, 0.03, 1.0); a = edge * near * 0.6 * smoothstep(34.0, 12.0, d) * exp(-over * 0.06); col = amb * 1.5 + uSunCol * (0.12 + 0.9 * pow(fw, 3.0)) + lamp; }
    else { float r = 0.007 + 0.012 * h * h2; w = max(r, px * 1.2); a = edge * near * exp(-over * 0.09) * smoothstep(0.0, 0.6, over) * (0.45 + 0.35 * sin(uTime * (0.3 + 0.5 * h) + h2 * 50.0)) * clamp(r * r / (w * w) * 3.0, 0.4, 1.0); col = mix(amb * 1.7 + uSunCol * (0.1 + 0.5 * pow(fw, 5.0)), uGlowC * 0.9, 0.25 + 0.6 * dark) + lamp * 0.5; }
  }
  else { w = max(0.002, px * 0.95); a = edge * 0.42 * exp(-over * (0.25 + 0.6 * h)) * min(1.0, 9.0 / d); col = uTint * (amb * 1.3 + uSunCol * (0.2 + 0.6 * pow(fw, 5.0)) + lamp); }
  if (uHarsh > 0.0) { if (uKind > 3.5) a = mix(a, edge * 0.5 * exp(-over * 0.05) * min(1.0, 9.0 / d), uHarsh); col *= mix(1.0, h2 > 0.55 ? 1.45 : 0.45, uHarsh * (uKind > 3.5 ? 1.0 : 0.5)); }      // in a dangerous storm it stands out from the air, which has its colour
  w *= uBig; e *= sqrt(uBig); col = mix(col, uHue.rgb * (dot(col, vec3(0.3, 0.5, 0.2)) + 0.02), uHue.w);
  if (a < 0.004) NOWHERE
  vec3 s = normalize(cross(length(e) > 1e-4 ? e : up, F) + 1e-5), t = cross(F, s); c = vec4(col, a); vec3 P = p + e * q.y + t * (w * q.y) + s * (w * q.x); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}`;
const FALL_F = `precision highp float; varying vec2 q; varying vec4 c; varying vec3 hard; void main(){ float m;
  if (hard.x < 0.5) m = 1.0 - smoothstep(0.35, 1.0, dot(q, q)); else if (hard.x < 1.5) m = 1.0 - q.y * q.y; else if (hard.x < 2.5) m = 1.0 - smoothstep(0.75, 1.0, abs(q.x) + abs(q.y));
  else if (hard.x < 3.5) { float w = hard.z, y = (q.y + 0.72) / 1.2, r = length(vec2(q.x, (q.y - 0.48) * 3.4)); m = max(smoothstep(w * 1.7, w * 0.6, abs(r - 0.8)), smoothstep(w, w * 0.3, abs(abs(q.x) - 0.76 * y)) * step(0.0, y) * step(y, 1.0) * 0.45); m = max(m, max(smoothstep(0.17, 0.1, length(q + vec2(0.0, 0.76))), 0.16 * step(r, 0.8))); }
  else { float x = q.x - 0.72 * sin(q.y * 2.6 + hard.y) * (0.6 + 0.4 * sin(q.y * 1.3 + hard.y * 3.0)); m = smoothstep(hard.z * 1.6, hard.z * 0.3, abs(x)) * (1.0 - q.y * q.y); } float a = c.a * m; if (a < 0.003) discard; gl_FragColor = vec4(c.rgb * a, a); }`;

// where a drop ends: a small crown on the ground, a ring on water. Found on the picture, so it sits on whatever is there.
const SPLASH_V = COMMON + /* glsl */`
attribute vec4 iS; attribute vec2 iT; uniform float uAmt, uLit; uniform vec3 uGlowC; varying vec2 q; varying vec4 c; varying vec2 k; float h1(float n){ return fract(sin(n * 78.233) * 43758.5453); }
void main(){
  q = position.xy; c = vec4(0.0); k = vec2(0.0); if (iT.y > uAmt) NOWHERE
  float rate = 4.2 + iS.w * 2.4, tt = uTime * rate + iS.w * 17.0, n = mod(floor(tt), 997.0), f = fract(tt), L = iT.x < 0.5 ? 8.0 : 32.0; vec3 s = vec3(h1(n + iS.x * 91.0), h1(n * 1.7 + iS.y * 57.0), h1(n * 2.3 + iS.z * 33.0)), p = wrap(s, L, vec3(0.0)); vec3 mid = ahead(L); vec3 up = normalize(p - uPlanet); float alt = altOf(p), g = landAt(p).x; bool wet = uSeaAlt > g; p += up * ((wet ? uSeaAlt : g) - alt);
  float d = length(p); if (d > L || dot(p, uFwd) < 0.1) NOWHERE
  float D = sceneAt(p); if (D < 0.0) NOWHERE
  if (!wet) { if (abs(D - d) > 0.9 + d * 0.3) NOWHERE p *= (D - 0.02) / d; d = D; } else if (D < d) NOWHERE
  float px = d * uTan.y / uRes.y; vec3 amb = uHorCol * 0.7 + uSkyCol * 0.6 + lampsAt(p + up * 0.2) * 1.2 + uSunCol * 0.06; amb += uGlowC * (uLit * (0.5 + 0.9 * iS.x) * (1.0 - smoothstep(0.02, 0.5, uSunCol.g))); float a = seen(p, d) * smoothstep(L * 0.62, L * 0.4, length(p - mid)); k = vec2(wet ? 1.0 : 0.0, f);
  if (wet) { vec3 e = normalize(cross(up, vec3(0.31, 0.2, 0.93))), z = cross(up, e); float r = 0.02 + (0.07 + 0.10 * iS.w) * sqrt(f); r = max(r, px * 1.6); c = vec4(amb, a * (1.0 - f) * (1.0 - f) * 0.46 * min(1.0, 7.0 / d)); gl_Position = projectionMatrix * viewMatrix * vec4(p + up * 0.02 + (e * q.x + z * q.y) * r * 1.15, 1.0); }
  else { vec3 S = normalize(cross(up, p)); float r = max(0.02 + 0.03 * iS.w, px * 3.0), rise = sin(f * 3.14159); c = vec4(amb * 1.15, a * (1.0 - f) * 0.6 * min(1.0, 8.0 / d)); gl_Position = projectionMatrix * viewMatrix * vec4(p + S * q.x * r + up * (q.y * 0.5 + 0.5) * r * 1.4, 1.0); }
}`;
const SPLASH_F = 'precision highp float; varying vec2 q; varying vec4 c; varying vec2 k; void main(){ float m; if (k.x > 0.5) { float r = length(q); m = smoothstep(0.7, 0.88, r) * smoothstep(1.0, 0.92, r); } else { float y = q.y * 0.5 + 0.5, f = k.y, x = q.x; m = smoothstep(0.24, 0.1, abs(y - 0.12)) * smoothstep(0.25 + 0.75 * f, 0.1 + 0.6 * f, abs(x)) * 0.7 + smoothstep(0.24, 0.08, length(vec2(x - 0.5 * f * (fract(c.a * 91.0) - 0.5), (y - 0.15 - 2.6 * f * (1.0 - f)) * 0.9))); } float a = c.a * m; if (a < 0.004) discard; gl_FragColor = vec4(c.rgb * a, a); }';

// what is in the air anyway: 0 fireflies, 1 pollen, 2 leaves, 3 plankton, 4 bubbles
const DRIFT_V = COMMON + /* glsl */`
attribute vec4 iS; attribute vec2 iT; uniform vec3 uOff, uGlowC, uLeafA, uLeafB; uniform float uFire, uPollen, uLeaf, uDeep; varying vec2 q; varying vec4 c; varying vec2 sh;
void main(){
  q = position.xy; c = vec4(0.0); sh = vec2(0.0); float h = fract(iS.w * 7.3), h2 = fract(iS.w * 31.7); vec3 p, up = uUpv3; float d, a = 0.0, w = 0.01; vec3 col = vec3(0.0), amb = uHorCol * 0.6 + uSkyCol * 0.5; vec3 X = uRight, Y = uUpv;
  if (iT.x < 0.5) { if (iT.y > uFire) NOWHERE
    p = wrap(iS.xyz, 32.0, uOff * 0.125); p += vec3(sin(uTime * (0.21 + 0.2 * h) + h2 * 60.0) + 0.5 * sin(uTime * 0.9 + h * 44.0), sin(uTime * 0.37 + h * 50.0), cos(uTime * (0.17 + 0.2 * h2) + h * 60.0) + 0.5 * cos(uTime * 0.8 + h2 * 33.0)) * 1.1; vec2 g = landAt(p); float alt = altOf(p), want = max(g.x, uSeaAlt) + 0.35 + 2.4 * h * h2 + 0.3 * sin(uTime * 0.6 + h * 20.0); p += normalize(p - uPlanet) * (want - alt); d = length(p); float px = d * uTan.y / uRes.y, on = smoothstep(0.1, 0.75, sin(uTime * (0.7 + 0.8 * h) + h2 * 70.0)); w = max(0.10, px * 4.5); a = seen(p, d) * within(p, 32.0) * smoothstep(0.8, 2.5, d) * on * min(1.0, 0.10 / w * 1.5); col = uGlowC * (1.0 + 0.9 * h2); sh = vec2(1.0, 0.0); a *= 0.8; }
  else if (iT.x < 1.5) { if (iT.y > uPollen) NOWHERE
    p = wrap(iS.xyz, 16.0, uOff * 0.25) + vec3(sin(uTime * 0.5 + h * 40.0), sin(uTime * 0.33 + h2 * 40.0), cos(uTime * 0.44 + h * 20.0)) * 0.35; d = length(p); float over = altOf(p) - landAt(p).x; vec3 F = p / d; float fw = max(0.0, dot(F, uSunDir)), px = d * uTan.y / uRes.y; w = max(0.004, px * 1.2); a = seen(p, d) * within(p, 16.0) * smoothstep(0.3, 0.9, d) * step(0.0, over) * exp(-max(0.0, over - 1.5) * 0.25) * (0.06 + 1.1 * pow(fw, 4.0)) * (0.5 + 0.5 * sin(uTime * 2.0 + h * 90.0)); col = uSunCol * 0.95; }
  else if (iT.x < 2.5) { if (iT.y > uLeaf) NOWHERE
    p = wrap(iS.xyz, 32.0, uOff * ((1.0 + floor(h * 3.0)) / 8.0) - uUpv3 * mod(uTime * 0.125, 32.0) * floor(4.0 + h2 * 4.0)); p += vec3(sin(uTime * 1.1 + h * 40.0), 0.0, cos(uTime * 0.9 + h2 * 40.0)) * 0.5; vec2 g = landAt(p); float alt = altOf(p); if (g.y < g.x + 2.5 || alt > g.y || alt < g.x) NOWHERE d = length(p); float r = uTime * (0.8 + 1.4 * h) + h2 * 30.0, r2 = uTime * (0.6 + h2) + h * 20.0; X = vec3(cos(r), sin(r) * 0.6, sin(r) * 0.8); Y = normalize(cross(X, vec3(sin(r2), cos(r2), 0.3))); w = 0.035 + 0.035 * h; w = max(w, d * uTan.y / uRes.y * 1.1); a = seen(p, d) * within(p, 32.0); vec3 N = cross(X, Y); col = mix(uLeafA, uLeafB, h2) * (amb * 1.1 + uSunCol * (0.2 + 0.4 * abs(dot(N, uSunDir))) + lampsAt(p)); sh = vec2(2.0, 0.0); }
  else { if (iT.y > uDeep) NOWHERE
    bool bub = iT.x > 3.5; p = wrap(iS.xyz, bub ? 32.0 : 16.0, bub ? uUpv3 * mod(uTime * 0.5, 32.0) * floor(1.0 + h * 2.0) : uOff * 0.125); p += vec3(sin(uTime * 0.6 + h * 40.0), sin(uTime * 0.3 + h2 * 40.0), cos(uTime * 0.5 + h * 20.0)) * (bub ? 0.12 : 0.3); float alt = altOf(p); if (alt > uSeaAlt - 0.05) NOWHERE d = length(p); float px = d * uTan.y / uRes.y; w = bub ? max(0.014 + 0.035 * h * h2, px * 2.2) : max(0.005 + 0.012 * h * h2 * h, px * 1.25); a = exp(-d * 0.10) * (bub ? 0.8 : 0.75) * smoothstep(0.3, 0.9, d); col = bub ? amb * 1.6 + uSunCol * 0.1 : mix(amb * 1.3 + uSunCol * 0.05, uGlowC * (0.35 + 0.9 * smoothstep(0.4, 1.0, sin(uTime * 0.8 + h * 70.0))), step(0.72, h2)); sh = vec2(bub ? 3.0 : 0.0, 0.0); }
  if (a < 0.004 || dot(p, uFwd) < 0.0) NOWHERE
  c = vec4(col, a); gl_Position = projectionMatrix * viewMatrix * vec4(p + (X * q.x + Y * q.y) * w, 1.0);
}`;
const DRIFT_F = 'precision highp float; varying vec2 q; varying vec4 c; varying vec2 sh; void main(){ float r = dot(q, q), m, solid = 1.0; if (sh.x < 0.5) { m = 1.0 - smoothstep(0.4, 1.0, r); solid = 0.0; } else if (sh.x < 1.5) { m = (exp(-r * 22.0) * 1.5 + exp(-r * 4.0) * 0.16) * max(0.0, 1.0 - r); solid = 0.0; } else if (sh.x < 2.5) { m = step(abs(q.y), 0.52 * (1.0 - q.x * q.x)); } else { float e = sqrt(r); m = smoothstep(0.6, 0.85, e) * smoothstep(1.0, 0.9, e) + smoothstep(0.25, 0.0, length(q - vec2(-0.35, 0.4))) * 0.8; solid = 0.0; } float a = c.a * m; if (a < 0.004) discard; gl_FragColor = vec4(c.rgb * a, a * solid); }';

// large soft things: 0 wisps of mist, 1 curtains of rain or snow far off, 2 dust along the ground, 3 cloud going by
const VEIL_V = COMMON + /* glsl */`
attribute vec4 iS; attribute vec2 iT; uniform vec3 uOff, uWindDir, uCam, uFogAmb, uFogSun, uTint; uniform float uSteam, uWisp, uCurtain, uDust, uFly, uSpeed; varying vec2 q; varying vec4 c; varying vec4 z;
void main(){
  q = position.xy; c = vec4(0.0); z = vec4(0.0); float h = fract(iS.w * 7.3), h2 = fract(iS.w * 31.7); vec3 p, X, Y, up = uUpv3; float d, a, fw, st = 0.0;
  if (iT.x < 0.5) { if (iT.y > uWisp) NOWHERE
    p = wrap(iS.xyz, 128.0, uOff * 0.25); vec2 g = landAt(p); st = uSteam * smoothstep(uSeaAlt - 0.1, uSeaAlt - 0.6, g.x); if (uSteam > 0.0 && st <= 0.0) NOWHERE up = normalize(p - uPlanet); float H = (2.2 + 4.2 * h) * (1.0 + 1.4 * st), W = 9.0 + 15.0 * h2; p += up * (max(g.x, uSeaAlt) + H * 0.42 + 2.2 * h2 - altOf(p)); d = length(p); X = normalize(cross(up, p)) * W; Y = up * H; a = (0.20 + 0.16 * h) * (1.0 + 1.6 * st) * within(p, 128.0) * smoothstep(3.0, 16.0, d); z = vec4(0.0, h * 9.0, 2.4, 6.0); }
  else if (iT.x < 1.5) { if (iT.y > uCurtain) NOWHERE
    p = wrap(iS.xyz, 256.0, uOff * 0.5); up = normalize(p - uPlanet); float H = 26.0 + 20.0 * h, W = 20.0 + 26.0 * h2; p += up * (uGround + H * 0.7 - altOf(p)); d = length(p); vec3 lean = normalize(up * 9.0 - uWindDir * 5.0); X = normalize(cross(up, p)) * W; Y = lean * H; a = 0.15 * within(p, 256.0) * smoothstep(14.0, 40.0, d); z = vec4(1.0, h * 9.0, 3.0, 12.0); }
  else if (iT.x < 2.5) { if (iT.y > uDust) NOWHERE
    p = wrap(iS.xyz, 64.0, uOff); vec2 g = landAt(p); up = normalize(p - uPlanet); float H = 0.35 + 0.95 * h * h2, W = 7.0 + 13.0 * h2; p += up * (g.x + H * 0.62 - altOf(p)); d = length(p); X = normalize(uWindDir - up * dot(uWindDir, up) + 1e-4) * W; Y = up * H; if (g.x < uSeaAlt) NOWHERE a = 0.55 * within(p, 64.0) * smoothstep(1.0, 4.0, d); z = vec4(2.0, h * 9.0, 2.0, 0.7); }
  else { if (iT.y > uFly) NOWHERE
    p = wrap(iS.xyz, 128.0, vec3(0.0)); d = length(p); X = normalize(uCam) * min(60.0, uSpeed * 0.10 + 4.0); Y = normalize(cross(p, X)) * (0.25 + 1.3 * h * h); a = 0.13 * smoothstep(64.0, 40.0, d) * smoothstep(4.0, 14.0, d); z = vec4(3.0, h * 9.0, 1.5, 9.0); }
  if (a < 0.004) NOWHERE
  fw = max(0.0, dot(p / d, uSunDir)); vec3 L = uFogAmb * 1.12 + uFogSun * (0.7 + 3.0 * pow(fw, 6.0)) + lampsAt(p) * 0.6; L *= 1.0 - 0.5 * st;      // steam over open water stands dark in the white, and further off than the rest is seen
  if (iT.x > 1.5 && iT.x < 2.5) L = (uTint + 0.12) * (uHorCol * 1.3 + uSkyCol * 0.6 + uSunCol * (0.3 + 0.7 * pow(fw, 5.0))) + lampsAt(p) * 0.4; if (uHole > 0.0) a *= smoothstep(uHole, uHole + 8.0, d);
  c = vec4(L, a * mix(1.0, exp(-d * (uSigma + uMist.x * 0.4)), 0.8 - 0.45 * st)); vec3 P = p + X * q.x + Y * q.y; if (iT.x > 1.5 && iT.x < 2.5) P += up * (landAt(P).x - landAt(p).x); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); z.w = length(P) * 1.0; z.y += d < 0.0 ? 1.0 : 0.0;
}`;
const VEIL_F = /* glsl */`precision highp float; precision highp sampler3D; uniform sampler3D tNoise; uniform highp sampler2D tScene; uniform vec2 uRes; uniform float uTime, uFall; varying vec2 q; varying vec4 c; varying vec4 z;
void main(){
  vec2 e = 1.0 - q * q; float n, m, soft;
  if (z.x < 0.5) { n = texture(tNoise, vec3(q.x * 0.36 + z.y, q.y * 0.16 + z.y * 0.7, uTime * 0.012)).r * 0.65 + texture(tNoise, vec3(q.x * 1.1 - uTime * 0.006 + z.y, q.y * 0.5, z.y + uTime * 0.02)).r * 0.35; m = e.x * e.x * e.y * smoothstep(0.34, 0.76, n); soft = 5.0; }
  else if (z.x < 1.5) { n = texture(tNoise, vec3(q.x * 1.5 + z.y, q.y * 0.07 + uTime * uFall, z.y)).g * 0.6 + texture(tNoise, vec3(q.x * 0.3 + z.y, q.y * 0.12 + uTime * uFall * 0.4, z.y)).r * 0.4; m = e.x * e.x * e.y * smoothstep(0.38, 0.75, n); soft = 14.0; }
  else if (z.x < 2.5) { n = texture(tNoise, vec3(q.x * 0.55 - uTime * 0.22 + z.y, q.y * 0.3 + z.y, uTime * 0.05)).g * 0.55 + texture(tNoise, vec3(q.x * 0.2 - uTime * 0.1 + z.y, q.y * 0.16, z.y)).r * 0.45; m = e.x * smoothstep(-1.0, -0.5, q.y) * (0.5 - 0.5 * q.y) * smoothstep(0.4, 0.72, n) * 1.5; soft = 0.8; }
  else { n = texture(tNoise, vec3(q.x * 0.5 + z.y, q.y * 0.2 + z.y, 0.3)).r; m = e.x * e.x * e.y * smoothstep(0.3, 0.7, n); soft = 10.0; }
  float D = abs(texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a) * 100.0; float a = c.a * m * smoothstep(0.0, soft, D - z.w); if (a < 0.003) discard; gl_FragColor = vec4(c.rgb * a, a); }`;

const BOLT_V = `attribute vec4 aB; uniform float uPick, uTall, uSide; uniform vec2 uTan, uRes; varying float v; varying float s; void main(){ if (abs(aB.w - uPick) > 0.1) { ${GONE} return; } vec3 o = modelMatrix[3].xyz, up = normalize(modelMatrix[1].xyz), S = normalize(cross(up, o)) * uSide; vec3 p = o + up * position.y * uTall + S * position.x * uTall; float px = length(p) * uTan.y / uRes.y; p += (S * aB.x + up * aB.y) * max(uTall * 0.0014, px * 2.0) * max(aB.z, 0.55); v = position.y; s = position.z; ${SHOW} }`;
const BOLT_F = 'precision highp float; uniform float uPow, uGrow; uniform vec3 uCol; varying float v; varying float s; void main(){ if (1.0 - v > uGrow) discard; gl_FragColor = vec4(uCol * uPow * s, 0.0); }';

const seeds = (n, tag, kinds) => { const r = new Rng(0x5a1d, tag), s = new Float32Array(n * 4), k = new Float32Array(n * 2); let i = 0; for (const [kind, m] of kinds) for (let j = 0; j < m; j++, i++) { for (let e = 0; e < 4; e++) s[i * 4 + e] = r.next(); k[i * 2] = kind; k[i * 2 + 1] = (j + 0.5) / m; } return [s, k]; };

const _sq = new THREE.Quaternion(), _sp = new THREE.Vector3();
export class Weather {
  constructor({ stage, world, terra = null, bus = null }) {
    this.stage = stage; this.world = world; this.sky = skyOf(world); this.glim = -1; this.gNext = 4; this.gAt = [0, 0, 0]; this.gd = [0, 0, 0]; this.gp = [0.4, 1]; this.gPow = 0; this.r2 = new Rng(world.seed, 'glim'); this.r3 = new Rng(world.seed, 'shoot'); this.met = -1; this.mNext = this.sky.starEach * this.r3.range(0.2, 1); this.mRun = this.sky.starRun; this.mA = [0, 1, 0]; this.mT = [1, 0, 0]; A.uMetC.value.set(...mix(world.pal.accent, [1, 0.9, 0.8], 0.25)); this.terra = terra || new Terra(world); this.bus = bus; this.hole = 0; this.up = [0, 1, 0]; this.wd = [0, 0, 0]; this.amt = 0; this.falls = 'none'; this.vel = [0, 0, 0]; this.was = null; this.next = 6; this.bolt = -1; this.r = new Rng(hash2(world.seed, 0x57), 'sky'); this.off = [0, 0, 0]; this.wOff = [0, 0, 0]; this.root = new THREE.Group(); this.meshes = []; this.at = [0, 0, 0];
    const p = world.pal, S = this.S = { uTile: A.uTile, uPlanet: U.uPlanet, uUpv3: V3([0, 1, 0]), uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uHorCol: U.uHorCol, uLocalOrg: U.uLocalOrg, uLocalE: U.uLocalE, uLocalN: U.uLocalN, uTan: A.uTan, uRes: A.uRes, tLocal: U.tLocal, tScene: A.tScene, uTime: U.uTime, uR: U.uR, uLocalInv: U.uLocalInv, uLocalOn: U.uLocalOn, uGround: F1(0), uSeaAlt: F1(-1e5), uHole: F1(0), uShip: { value: new THREE.Matrix4().makeTranslation(0, -1e4, 0) }, uSigma: A.uSigma, uMist: A.uMist, uLightPos: U.uLightPos, uLightCol: U.uLightCol, uRight: A.uRight, uUpv: A.uUpv, uFwd: A.uFwd, uCam: V3(), uGlowC: V3(p.accent), tNoise: U.tNoise };
    const quad = new THREE.PlaneGeometry(2, 2), make = (name, n, kinds, vert, frag, uniforms, order) => { const [iS, iT] = seeds(n, name, kinds), m = film(name, many(quad, n, { iS, iT }), vert, frag, { ...S, ...uniforms }, order); m.userData.at = null; stage.scene.add(m); this.meshes.push(m); return m; };
    this.fall = make('fall', 12000, [[0, 3600], [1, 4200], [2, 4200]], FALL_V, FALL_F, this.fu = { uOff: V3(), uVel: V3(), uTint: V3(), uHarsh: F1(0), uKind: F1(0), uAmt: F1(0), uFlut: F1(0), uExpo: F1(0), uBig: F1(1), uHue: { value: new THREE.Vector4(1, 1, 1, 0) } }, 9);
    this.splash = make('splash', 1000, [[0, 380], [1, 620]], SPLASH_V, SPLASH_F, this.su = { uAmt: F1(0), uLit: F1(0) }, 3);
    this.drift = make('drift', 1420, [[0, 240], [1, 420], [2, 130], [3, 520], [4, 110]], DRIFT_V, DRIFT_F, this.du = { uOff: V3(), uLeafA: V3(mix(p.f0, p.f1, 0.5)), uLeafB: V3(p.f2), uFire: F1(0), uPollen: F1(0), uLeaf: F1(0), uDeep: F1(0) }, 8);
    this.veil = make('veil', 132, [[0, 40], [1, 24], [2, 44], [3, 24]], VEIL_V, VEIL_F, this.vu = { uOff: V3(), uWindDir: V3([1, 0, 0]), uFogAmb: A.uFogAmb, uFogSun: A.uFogSun, uTint: V3(mix(p.sand, p.g1, 0.4)), uSteam: F1(0), uWisp: F1(0), uCurtain: F1(0), uDust: F1(0), uFly: F1(0), uSpeed: F1(0), uFall: F1(0.2) }, 2);
    const Y = world.air.way; if (Y) { const g = p.accent, l = Math.max(0.05, 0.3 * g[0] + 0.5 * g[1] + 0.2 * g[2]); this.fu.uBig.value = Y.size; this.fu.uHue.value.set(g[0] / l, g[1] / l, g[2] / l, Y.hue); }
    this._bolts(); this.fu.uTint.value.set(...mix(p.sand, p.g1, 0.35)); this.spore = mix(p.accent, p.f1, 0.4); this.dust = mix(p.sand, p.g1, 0.35); this.glow = p.accent; this.warm = mix(p.accent, [1, 0.32, 0.08], 0.75); this.flash = 0; this.pulse = [0, 0, 0];
  }
  _bolts() {
    const r = new Rng(99, 'bolt'), P = [], B = [], I = []; let n = 0; const line = (pts, w, b, v) => { for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, t = i / (pts.length - 1); for (const s of [-1, 1]) { P.push(pts[i][0], pts[i][1], b * (1 - t * 0.55)); B.push(-dy / l * s, dx / l * s, w * (1 - t * 0.6), v); } if (i) { I.push(n - 2, n - 1, n, n - 1, n + 1, n); } n += 2; } };
    for (let v = 0; v < 4; v++) { let x = 0; const main = [[0, 1]], m = 22; for (let i = 1; i <= m; i++) { x += r.gauss() * 0.045 + (v - 1.5) * 0.006; main.push([x, 1 - i / m]); } line(main, 1, 1, v); for (let b = 0; b < 6; b++) { const i = r.int(3, m - 6), s = r.sign(), k = r.int(4, 9); let [bx, by] = main[i]; const pts = [[bx, by]]; for (let j = 0; j < k; j++) { bx += s * r.range(0.008, 0.045); by -= r.range(0.012, 0.045); if (by < 0.02) break; pts.push([bx, by]); } if (pts.length > 2) line(pts, 0.55, 0.42, v); } }
    const g = shape({ position: [P, 3], aB: [B, 4] }, I); this.bu = { uPick: F1(0), uTall: F1(1200), uSide: F1(1), uPow: F1(0), uGrow: F1(1), uCol: V3([0.8, 0.88, 1]), uTan: A.uTan, uRes: A.uRes }; const m = this.boltMesh = film('bolt', g, BOLT_V, BOLT_F, this.bu, 1, ADD); this.boltAt = [0, 0, 0]; this.stage.add(m, this.boltAt);
  }
  strike(dist = null) {
    const e = this.stage.eye, l = Math.hypot(...e), up = [e[0] / l, e[1] / l, e[2] / l], R = this.world.radius, r = this.r, D = dist ?? lerp(500, 3600, r.next() ** 0.8), f = A.uFwd.value, a = r.chance(0.62) ? r.gauss() * 0.55 : r.next() * TAU; let z = [f.x, f.y, f.z]; const k = z[0] * up[0] + z[1] * up[1] + z[2] * up[2]; z = norm([z[0] - up[0] * k, z[1] - up[1] * k, z[2] - up[2] * k]); const x = cross(up, z), c = Math.cos(a), s = Math.sin(a), p = norm([0, 1, 2].map((i) => e[i] + (z[i] * c + x[i] * s) * D)), g = Math.max(this.terra.alt(p), this.world.land.sea ?? -1e9);
    for (let i = 0; i < 3; i++) this.boltAt[i] = p[i] * (R + g); this.boltMesh.quaternion.setFromUnitVectors(_y, _q.set(p[0], p[1], p[2])); this.bu.uPick.value = r.int(0, 3); this.bu.uSide.value = r.sign(); this.bu.uTall.value = Math.max(300, this.world.air.cloudHeight - g); this.bolt = 0; this.reach = smooth(4200, 500, D); this.pulse[0] = r.range(0.1, 0.17); this.pulse[1] = this.pulse[0] + r.range(0.07, 0.2); this.pulse[2] = r.range(0.35, 0.9); this.bus?.emit('thunder', { delay: D / 340, dist: D, near: this.reach });
  }
  // one falling light: from a place high in the sky, a third of the way round it, never straight down
  shoot() {
    const r = this.r3, up = this.up, a = r.next() * TAU, h = r.range(0.35, 0.8), t = Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], E = norm(cross(t, up)), N = cross(up, E), k = Math.sqrt(1 - h * h), A = this.mA, T = this.mT, side = r.sign() * r.range(0.75, 1), dn = -Math.sqrt(1 - side * side);
    for (let i = 0; i < 3; i++) A[i] = (E[i] * Math.cos(a) + N[i] * Math.sin(a)) * k + up[i] * h; const S = norm(cross(up, A)), D = cross(A, S); for (let i = 0; i < 3; i++) T[i] = S[i] * side + D[i] * (D[0] * up[0] + D[1] * up[1] + D[2] * up[2] > 0 ? dn : -dn);
    this.met = 0; this.mLen = this.sky.starSlow * r.range(0.8, 1.25); this.mArc = r.range(0.5, 1.0); this.mPow = r.range(0.5, 1);
  }
  _shoot(dt, on) {
    const m = A.uMet.value, q = A.uMetT.value; if (this.met < 0) { m.w = q.w = 0; if (on > 0.05 && this.sky.starEach && (this.mNext -= dt) <= 0) { this.shoot(); this.mNext = --this.mRun > 0 ? this.r3.range(1, 5) : (this.mRun = this.sky.starRun, this.sky.starEach * this.r3.range(0.5, 1.5)); } return; }
    const b = (this.met += dt) / this.mLen, x = Math.min(1, b), an = this.mArc * x * (1.15 - 0.15 * x), c = Math.cos(an), s = Math.sin(an), P = this.mA, T = this.mT, k = on * this.mPow; m.x = P[0] * c + T[0] * s; m.y = P[1] * c + T[1] * s; m.z = P[2] * c + T[2] * s; q.x = T[0] * c - P[0] * s; q.y = T[1] * c - P[1] * s; q.z = T[2] * c - P[2] * s;
    m.w = b < 1 ? k * smooth(0, 0.12, b) * (0.7 + 0.5 * b) * smooth(1, 0.9, b) * 0.6 : 0; q.w = k * 0.5 * smooth(0, 0.15, b) * smooth(1.9, 0.9, b); A.uMetL.value = Math.max(0.02, Math.min(0.42, an)); if (b > 1.9) this.met = -1;
  }
  update(dt, t, eye, up, W, clock, wind, o = null) {
    up = v3(up, this.up); const wv = wind || U.uWind.value, wk = wv.w ?? 1; v3(wv, this.wd); const hole = Math.max(this.hole, o?.inside ? 7 : 0);
    const w = this.world, S = this.S, a = w.air, sea = w.land.sea, l = Math.hypot(eye[0], eye[1], eye[2]), alt = l - w.radius; S.uUpv3.value.set(up[0], up[1], up[2]); S.uHole.value = hole; if (o?.ship) { const Q = _sq.copy(o.ship.q).invert(), M = S.uShip.value; _sp.set(eye[0] - o.ship.pos[0], eye[1] - o.ship.pos[1], eye[2] - o.ship.pos[2]).applyQuaternion(Q); M.makeRotationFromQuaternion(Q).setPosition(_sp); } const ground = this.terra.alt(up); S.uGround.value = ground; const wet = sea !== null && sea !== undefined && A.uSea.value.x > 0.5; S.uSeaAlt.value = wet ? sea : -1e5; const under = wet && alt < sea, deep = under ? 1 : 0;
    // how the eye moves, for streaks
    if (!this.was) this.was = eye.slice(); const V = this.vel, inv = 1 / Math.max(dt, 1e-3); let sp = 0; for (let i = 0; i < 3; i++) { let v = (eye[i] - this.was[i]) * inv; if (Math.abs(v) > 3000) v = 0; V[i] = damp(V[i], v, 14, dt); this.was[i] = eye[i]; sp += V[i] * V[i]; } sp = Math.sqrt(sp); const cap = sp > 26 ? 26 / sp : 1; S.uCam.value.set(V[0] * cap, V[1] * cap, V[2] * cap);
    const wx = this.wd[0] * wk, wy = this.wd[1] * wk, wz = this.wd[2] * wk, ws = Math.min(1, Math.hypot(wx, wy, wz)), air = a.density > 0 && alt < a.height * 0.6;
    // what is falling: one kind fades before the next begins
    const own = !(W.harsh > 0 || W.next < 80) && (W.falls ?? 'none') === (a.falls ?? 'none') ? this.sky.fall : W.falls, want = own === 'none' ? 'none' : own, amount = !air || !(want in KIND) ? 0 : want === 'motes' ? W.still ? 0 : smooth(0.3, 0.6, W.cloud ?? 0) : clamp(W.rain ?? 0, 0, 1); if (want !== this.falls) { this.amt = damp(this.amt, 0, 1.6, dt); if (this.amt < 0.02 || !(this.falls in KIND)) { this.falls = want; this.amt = 0; } } else this.amt = damp(this.amt, amount, 0.9, dt); const form = this.falls in KIND ? this.falls : 'rain', how = HOW[form] || HOW.rain, kind = PLAIN[form] || form, raining = kind === 'rain' ? this.amt : 0, high = smooth(a.cloudHeight + 250, a.cloudHeight - 100, alt);
    const f = this.fu, amt = this.amt * high * (1 - deep); this.fall.visible = amt > 0.01; f.uAmt.value = (kind === 'rain' ? amt : amt ** 0.7) * (how[4] ?? 1); f.uKind.value = KIND[form]; this.su.uLit.value = form === 'lit' ? 1 : 0; f.uFlut.value = how[2]; f.uExpo.value = how[3]; const Y = a.way; let vf = how[0], vw = how[1] * (0.35 + ws), gust = 1 + 0.25 * Math.sin(t * 0.31) + 0.15 * Math.sin(t * 0.83 + 1); let dx = ws > 0.01 ? wx / ws : 0, dy = ws > 0.01 ? wy / ws : 0, dz = ws > 0.01 ? wz / ws : 0;
    if (Y && own === this.sky.fall) {      // the ways of a world's own (universe/idea.js airs): how it moves has nothing to do with what it is
      f.uAmt.value *= Y.many; const u = t / Y.beat; switch (Y.move) {
        case 'up': vf *= -0.7; break; case 'slow': vf *= 0.22; vw *= 0.4; break; case 'breath': vf *= Math.cos(u * 3.1416) * 0.9; break;                        // up and down again, like something breathing
        case 'halt': { const b = beatOf(Y.gate, Math.floor(u)), g = b > 0.5 ? 1 : 0.03, q = smooth(0, 0.12, u - Math.floor(u)), was = beatOf(Y.gate, Math.floor(u) - 1) > 0.5 ? 1 : 0.03, m = was + (g - was) * q; vf *= m; vw *= m; break; }      // it stands still in the air, and goes on
        case 'sweep': vf *= 0.12; vw = Math.max(vw * 1.6, how[1] * 0.9 + 3); break;
        case 'turn': { const c = Math.cos(u), s = Math.sin(u), x = up[1] * dz - up[2] * dy, y = up[2] * dx - up[0] * dz, z = up[0] * dy - up[1] * dx; dx = dx * c + x * s; dy = dy * c + y * s; dz = dz * c + z * s; vw *= 1.4; }      // the wind goes round
      } }
    const k = vw * (Y ? Math.max(0.35, ws) : ws) * gust * (kind === 'dust' ? 1.4 : 1.5);
    f.uVel.value.set(dx * k - up[0] * vf, dy * k - up[1] * vf, dz * k - up[2] * vf); const O = this.off, v = f.uVel.value; O[0] = mod(O[0] + v.x * dt, 512); O[1] = mod(O[1] + v.y * dt, 512); O[2] = mod(O[2] + v.z * dt, 512); f.uOff.value.set(O[0], O[1], O[2]); const tint = kind === 'spores' ? this.spore : this.dust; f.uTint.value.set(...tint); S.uGlowC.value.set(...(kind === 'ash' && this.amt > 0.05 ? this.warm : this.glow));
    { const G = this.gu || (this.gu = [0, 0, 0]), m = 17 * (0.3 + ws) * dt, k = f.uHarsh.value = W.veil || 0; G[0] = mod(G[0] + dx * m, 512); G[1] = mod(G[1] + dy * m, 512); G[2] = mod(G[2] + dz * m, 512); A.uGust.value.set(G[0], G[1], G[2], k); }
    this.splash.visible = raining > 0.03 && form !== 'up' && !deep && alt - ground < 60; this.su.uAmt.value = Math.min(1, raining * 1.15);
    const Q = this.wOff, q = 1.1 + 2.4 * ws; Q[0] = mod(Q[0] + dx * q * dt, 1024); Q[1] = mod(Q[1] + dy * q * dt, 1024); Q[2] = mod(Q[2] + dz * q * dt, 1024);
    // what is there anyway
    const n = clock?.night ?? 0, D = this.du, low = alt - ground < 80, life = w.kind === 'dark' ? 0.8 : w.life, sunY = U.uSunDir.value.x * up[0] + U.uSunDir.value.y * up[1] + U.uSunDir.value.z * up[2], dry = kind === 'none' ? 1 : 1 - Math.min(1, this.amt * 1.6); D.uOff.value.set(Q[0], Q[1], Q[2]); D.uFire.value = low && !deep && life > 0.25 ? n * dry * clamp(life * 1.2 - 0.15, 0, 1) * smooth(-0.75, -0.3, w.heat) * (w.kind === 'dark' ? 1 : 0.8) : 0; D.uPollen.value = low && !deep ? smooth(-0.03, 0.05, sunY) * smooth(0.75, 0.3, sunY) * dry * clamp(life * 1.3 - 0.2, 0, 1) * (1 - 0.8 * (W.cloud ?? 0)) : 0; D.uLeaf.value = low && !deep && U.uLocalOn.value > 0.5 && w.life > 0.25 ? clamp(0.18 + ws * 1.1, 0, 1) : 0; D.uDeep.value = deep; this.drift.visible = D.uFire.value + D.uPollen.value + D.uLeaf.value + deep > 0.01;
    const X = this.vu, mist = smooth(0.25, 0.9, w.wet) * (0.35 + 0.65 * Math.max(smooth(0.35, 0.02, Math.abs(sunY)), n * 0.6)) * clamp(0.45 + (W.fog ?? 1) * 0.4, 0, 1); X.uOff.value.set(Q[0], Q[1], Q[2]); X.uWindDir.value.set(dx || 1, dy, dz); X.uSteam.value = wet && kind === 'snow' ? W.veil || 0 : 0; X.uWisp.value = low && !deep && air ? Math.max(mist, X.uSteam.value) : 0; X.uCurtain.value = low && !deep ? clamp((kind === 'rain' ? 1 : kind === 'snow' ? 0.8 : 0) * this.amt * 1.2 - 0.1, 0, 1) * high : 0; X.uFall.value = kind === 'rain' ? 0.42 : 0.05;
    X.uDust.value = low && !deep && air ? clamp(Math.max(kind === 'dust' ? this.amt * 1.2 : 0, a.falls === 'dust' || w.wet < 0.3 ? (ws - 0.35) * 1.3 : 0, kind === 'snow' ? this.amt * (ws - 0.2) : 0), 0, 1) : 0; const tn = kind === 'snow' && this.amt > 0.05 ? w.pal.snow : this.dust; X.uTint.value.set(...tn); const cl = Math.abs(alt - a.cloudHeight); X.uFly.value = air ? smooth(25, 90, sp) * smooth(60, 260, alt - ground) * (0.25 + 0.75 * smooth(420, 60, cl) * clamp((W.cloud ?? 0.3) * 1.6, 0, 1)) : 0; X.uSpeed.value = sp; this.veil.visible = X.uWisp.value + X.uCurtain.value + X.uDust.value + X.uFly.value > 0.01;
    if (kind === 'dust' || X.uDust.value > 0.02) { const m = 9 * (0.4 + ws) * dt; this.dOff = this.dOff || [0, 0, 0]; const E = this.dOff; E[0] = mod(E[0] + dx * m, 512); E[1] = mod(E[1] + dy * m, 512); E[2] = mod(E[2] + dz * m, 512); }
    WET.value = W.wet ?? damp(WET.value, raining, raining > WET.value ? 0.12 : 0.02, dt); SNOW.value = W.snow ?? 0;
    // lightning
    const storm = air && !deep ? clamp(W.storm ?? 0, 0, 1) : 0; if (storm > 0.15 && high > 0.5) { this.next -= dt; if (this.next <= 0) { this.next = lerp(26, 6, storm) * (0.35 + this.r.next() * 1.3); this.strike(); } }
    let fl = 0; if (this.bolt >= 0) { const b = this.bolt += dt, P = this.pulse; fl = Math.exp(-b * 16) + (b > P[0] ? 0.8 * Math.exp(-(b - P[0]) * 13) : 0) + (b > P[1] ? P[2] * Math.exp(-(b - P[1]) * 6.5) : 0); this.bu.uGrow.value = b * 26; this.bu.uPow.value = Math.min(1.2, fl) * (3 + 6 * this.reach) * Math.exp(-Math.min(3, l2(this.boltAt, eye) * A.uSigma.value * 0.55)); this.boltMesh.visible = b < 0.55 && fl > 0.05; if (b > 1.6) { this.bolt = -1; this.boltMesh.visible = false; } }
    this._shoot(dt, air && !deep ? smooth(0.6, 0.95, clock?.night ?? 0) : 0);
    // far off, and only its light in the clouds: it swells and goes three times in two seconds, slowly enough for the eye
    const G = A.uGlim.value, far = air && !deep && high > 0.5 ? this.sky.sheet * smooth(0.12, 0.35, W.cloud ?? 0) * (0.25 + 0.75 * n) : 0;
    if (this.glim >= 0) { const b = this.glim += dt, P = this.gp, hump = (x, w) => { const k = Math.max(0, x) / w; return k * Math.exp(1 - k); }; const e = b < 5 ? hump(b, 0.2) * 0.7 + hump(b - P[0], 0.18) + hump(b - P[1], 0.32) * 0.8 : 0; G.set(this.gAt[0] - eye[0], this.gAt[1] - eye[1], this.gAt[2] - eye[2], e * this.gPow); if (b > 5) { this.glim = -1; G.w = 0; } }
    else if (far > 0.05 && (this.gNext -= dt) <= 0) { const r = this.r2, D = r.range(2600, 7500), an = r.next() * TAU; v3(U.uWind.value, this.gd); const x = cross(up, this.gd), lx = Math.hypot(...x) || 1, z = cross(x, up), H = w.radius + a.cloudHeight; let L = 0; for (let i = 0; i < 3; i++) { this.gAt[i] = eye[i] + (x[i] * Math.cos(an) + z[i] * Math.sin(an)) / lx * D; L += this.gAt[i] ** 2; } L = H / Math.sqrt(L); for (let i = 0; i < 3; i++) this.gAt[i] *= L; this.glim = 0; this.gp = [r.range(0.6, 0.85), r.range(1.4, 2)]; this.gPow = (0.10 + 0.5 * Math.min(1, luma3(A.uCloudLit.value))) * r.range(0.7, 1.2); this.gNext = lerp(24, 7, far) * r.range(0.5, 1.5); }
    if (this.bolt >= 0 && fl > 0.003) { G.set(this.boltAt[0] - eye[0] + up[0] * this.bu.uTall.value, this.boltAt[1] - eye[1] + up[1] * this.bu.uTall.value, this.boltAt[2] - eye[2] + up[2] * this.bu.uTall.value, Math.min(1, this.bolt * 14) * Math.exp(-this.bolt * 3.2) * (0.3 + luma3(A.uCloudLit.value))); this.glim = -1; }      /* one swell for the whole bolt, or it would flicker */ else if (this.glim < 0) G.w = 0;
    this.flash = W.flash = fl; const g = fl * (0.10 + 0.42 * (this.reach || 0)); A.uFlash.value = fl > 0.003 ? fl * (0.4 + 0.5 * (this.reach || 0)) * 0.22 / Math.max(0.01, luma3(A.uCloudLit.value)) : 0; if (g > 0.002) { addc(U.uSkyCol.value, g * 0.9); addc(U.uHorCol.value, g * 0.75); addc(A.uFogAmb.value, g * 0.42); }
  }
  dispose() { for (const m of this.meshes) { this.stage.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } this.stage.remove(this.boltMesh); this.boltMesh.geometry.dispose(); this.boltMesh.material.dispose(); A.uFlash.value = A.uGust.value.w = 0; A.uGlim.value.w = A.uMet.value.w = A.uMetT.value.w = 0; WET.value = 0; }
}
const _y = new THREE.Vector3(0, 1, 0), _q = new THREE.Vector3(), mod = (v, m) => v - Math.floor(v / m) * m, l2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), luma3 = (v) => 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z, addc = (v, k) => { v.x += 0.78 * k; v.y += 0.88 * k; v.z += 1.0 * k; };
