// The sun and the other worlds, seen from wherever you are: moons rising through haze, a
// ringed parent filling a window, the sun as a slow boiling thing when there is no air
// between. Each body is one quad with an exact sphere worked out per pixel.
//
//   const view = new SystemView({ stage, pipe }); view.set(system)
//   view.update(dt, t, { body, air })      after light(): body = the world whose frame we are in, or null in
//                                          open space; t = the clock that turns the worlds; air = 0..1, how much
//                                          air is about the eye (1 on the ground of a world with air)
//   view.opacity(body) -> 0..1             how much of a body is drawn here. Only `body`, the one whose real ground is
//                                          there (planet/), gives way, between 6.6 and 5.2 radii; all others are always whole
//   view.whereIs(body, out)                its centre in the current frame
//   view.sunDir, view.sunAngle             toward the sun, and its radius in the sky: for light()
// For the map (dive.js) the same view, with three things more:
//   new SystemView({ stage, pipe, surfaces }); view.set(system, know)    know(body) -> { real, veil } | null. null: it is not drawn at all; not real: only
//                                          its veil (veil.js), and nothing of the world is read. view.learn(): ask again
//   view.update(dt, t, { swell, lines, chosen, close, lamp })    lamp: 0..1 the night side lit as well, clouds gone; swell: how much larger than true worlds are drawn; lines: 0..1 the orbits; chosen: the body
//                                          in the middle, close: its fine surface is wanted
// Its worlds are drawn as a map draws them (MAP_FRAG): colours set apart (planet/ink.js), hills lit from the upper left wherever the sun is, a clear edge between day and night,
// a night one can still read, thin clouds, lines of latitude, and a clean rim. The flight has none of that: there a world looks as it is (WORLD_FRAG).
import * as THREE from '../three.js';
import { U, LAYER, NOISE_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { smooth, clamp } from '../core/math.js';
import { Jobs } from '../core/jobs.js';
import { mix, scale, hex, shift } from '../core/color.js';
import { frameOf } from './sky.js';
import { CLOUD_FN } from './sky.js';
import { makeVeil, dressVeil, VEIL_R } from './veil.js';

export const HAND = [5.2, 6.6];                                // in radii: nearer the ground is real, further it is painted
const V3 = (a = [0, 0, 0]) => ({ value: new THREE.Vector3(...a) }), M3 = () => ({ value: new THREE.Matrix3() });

const RING_GLSL = /* glsl */`
uniform vec4 uRing; uniform vec3 uRingN;                         // inner, outer (in radii; 0 = none), bands, seed
float ringDens(float r, float wide){                             // wide: how much of a radius one pixel covers; finer bands are left out
  float x = (r - uRing.x) / (uRing.y - uRing.x); if (x < 0.0 || x > 1.0) return 0.0; float px = wide / (uRing.y - uRing.x), kb = 1.0 - smoothstep(0.35, 1.1, px * 8.0 * (2.0 + uRing.z * 0.35)), kc = 1.0 - smoothstep(0.35, 1.1, px * 88.0);
  float a = textureLod(tNoise, vec3(x * 1.3, uRing.w, 0.3), 0.0).r, b = textureLod(tNoise, vec3(x * (2.0 + uRing.z * 0.35), 0.7, uRing.w), 0.0).g, c = textureLod(tNoise, vec3(x * 11.0, 0.2, uRing.w * 1.7), 0.0).g;
  float d = smoothstep(0.25, 0.75, a) * 0.75 + (b - 0.5) * 0.9 * kb + (c - 0.5) * 0.45 * kc + 0.22;
  float g1 = 0.30 + 0.35 * fract(uRing.w * 7.7), g2 = 0.72 + 0.14 * fract(uRing.w * 3.1); d *= mix(0.75, 1.0, smoothstep(0.010, 0.028, abs(x - g1)) + smoothstep(0.03, 0.09, px) * 0.9) * smoothstep(0.010, 0.028 + px, abs(x - g1) + px * 0.5) * (0.15 + 0.85 * smoothstep(0.004, 0.012 + px, abs(x - g2) + px * 0.6));
  return clamp(d, 0.0, 1.0) * smoothstep(0.0, 0.05, x) * smoothstep(1.0, 0.90, x);
}`;
// a quad square to the line of sight, big enough for the sphere and k times more
const BALL_VERT = /* glsl */`uniform vec3 uC; uniform float uRd, uGrow, uFarZ; varying vec3 vOff;
void main(){ float D = length(uC); vec3 f = uC / D, r = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), f)), u = cross(f, r); float s = uRd * uGrow * D / sqrt(max(D * D - uRd * uRd, D * D * 0.02));
  vOff = (r * position.x + u * position.y) * s; gl_Position = projectionMatrix * viewMatrix * vec4(uC + vOff, 1.0); if (uFarZ > 0.5) gl_Position.z = gl_Position.w - 0.1; }`;     // where depth cannot be turned round, at least nothing is cut off
const DEPTH = /* glsl */`uniform mat4 uPV; uniform float uFarZ; float depthOf(vec3 p){ vec4 q = uPV * vec4(p, 1.0); return uFarZ < 0.5 ? q.z / q.w : 1.0 - 0.05 / q.w; }`;

const WORLD_FRAG = /* glsl */`precision highp float; precision highp sampler3D; ${NOISE_GLSL}
uniform sampler3D tNoise; uniform sampler2D tMapA, tMapB; uniform vec3 uC, uSunD, uSunL, uAir, uSet, uAccent, uShineD, uShineC, uAmb, uCloudOffs; uniform float uRd, uTrue, uLod, uAirK, uCover, uLit, uDark, uOpacity, uMapOn, uTime, uSmall, uGain, uSunSee, uPx; uniform mat3 uRot; varying vec3 vOff;
${RING_GLSL} ${DEPTH}
float oct(float c, float px){ return smoothstep(1.6, 5.0, c / px); }                  // a detail this wide (radians) is left out when it nears a pixel
float cover(vec3 n){ vec3 q = n * uTrue * 0.00022 + uCloudOffs, w0 = vec3(texture(tNoise, n * 0.55 + 0.3).g, texture(tNoise, n.zxy * 0.55 + 0.6).g, texture(tNoise, n.yzx * 0.55).g) - 0.5; float big = texture(tNoise, n * 0.37 + uCloudOffs * 0.3 + w0 * 0.25).r;
  vec3 w = q + w0 * vec3(1.6, 0.5, 1.6); float k = uTrue * 0.00088, o2 = oct(1.0 / k, uPx), o3 = oct(0.37 / k, uPx);
  float c = 0.5 + (texture(tNoise, w * 0.36).r - 0.5) * 0.62 + (texture(tNoise, w).r - 0.5) * 0.34 * o2 + (texture(tNoise, w * 2.7 + 0.31).r - 0.5) * 0.2 * o3; float a = 0.74 - uCover * 0.44 - (big - 0.5) * 0.75; return smoothstep(a, a + 0.26, c); }
void main(){
  vec3 P = uC + vOff; float L = length(P); vec3 d = P / L, m = cross(vOff, uC) / L; float h2 = dot(m, m), R2 = uRd * uRd, tc = dot(uC, d), dith = bayer8(gl_FragCoord.xy); if (uOpacity <= dith) discard;
  if (h2 > R2) {                                               // past the edge: only its air, lit
    if (uAirK <= 0.0) discard; float h = sqrt(h2), x = (h - uRd) / uRd; vec3 n = normalize(d * tc - uC); float s = dot(n, uSunD), g = exp(-x / 0.020) * smoothstep(-0.25, 0.45, s) * uAirK, fw = pow(max(0.0, dot(d, uSunD)), 6.0);
    vec3 c = mix(uSet, uAir, smoothstep(-0.05, 0.4, s)) * uSunL * g * (0.50 + 2.2 * fw); if (max(c.r, max(c.g, c.b)) < 0.012 + dith * 0.05) discard; gl_FragDepth = depthOf(d * tc); gl_FragColor = vec4(c, min(480.0 * 100.0, tc * 0.01)); return;
  }
  float s = sqrt(R2 - h2), t = tc - s; vec3 N = normalize(d * t - uC), n = uRot * N; float nv = max(0.0, -dot(N, d)), lat = asin(clamp(n.y, -1.0, 1.0)); vec2 uv = vec2(atan(n.z, n.x) / 6.2831853 + 0.5, lat / 3.1415927 + 0.5);
  vec4 a = textureLod(tMapA, uv, uLod), b = textureLod(tMapB, uv, uLod); vec3 alb = mix(uAmb * 0.0 + vec3(0.25), a.rgb * a.rgb, uMapOn); float wet = b.a, vein = uDark > 0.5 ? a.a : 0.0;
  float gr = 0.5 + (texture(tNoise, n * uTrue / 9000.0).g - 0.5) * 0.6 + (texture(tNoise, n * uTrue / 3100.0).g - 0.5) * 0.5 * oct(400.0 / uTrue, uPx); alb *= 1.0 + (gr - 0.5) * 0.8 * (1.0 - wet);
  vec3 e = normalize(vec3(-n.z, 0.0001, n.x)), f = cross(e, n) ; f = f.y < 0.0 ? -f : f; vec2 sl = (b.rg - 0.5) * 2.0 * uMapOn * (1.0 - wet); vec3 nn = normalize(n - e * sl.x * 0.9 - f * sl.y * 0.9), Nb = transpose(uRot) * nn;
  float nl0 = dot(N, uSunD), nl = dot(Nb, uSunD), soft = uAirK * 0.16, dif = smoothstep(-soft - 0.02, 0.10, nl0) * max(0.0, (nl + soft) / (1.0 + soft)), sh = 1.0;
  if (uRing.y > 0.0) { float dn = dot(uSunD, uRingN), k = -dot(N, uRingN) / (abs(dn) < 1e-4 ? 1e-4 : dn); if (k > 0.0) sh = 1.0 - 0.78 * ringDens(length(N + uSunD * k), uPx * 2.0); }
  vec3 low = mix(vec3(1.0), uSet * 1.7, uAirK * (1.0 - smoothstep(0.0, 0.34, nl0)));                    // evening along the edge of day
  float cv = uCover > 0.02 ? cover(n) : 0.0, cs = cv > 0.0 || uCover > 0.02 ? cover(normalize(n + (uRot * uSunD - n * nl0) * 0.018)) : 0.0;
  vec3 sun = uSunL * low * sh * uSunSee, amb = uAmb + uAir * uSunL * (0.05 * uAirK * smoothstep(-0.12, 0.3, nl0)); float shine = max(0.0, dot(N, uShineD) * 0.8 + 0.2);
  vec3 c = alb * (sun * dif * (1.0 - 0.55 * cs) + amb + uShineC * shine);
  if (wet > 0.01) { vec3 H = normalize(uSunD - d); float g = pow(max(0.0, dot(N, H)), 60.0) * 0.55 + pow(max(0.0, dot(N, H)), 420.0) * 2.2; c += sun * (g * wet * smoothstep(-0.02, 0.12, nl0) * (1.0 - cs)); }
  if (uDark > 0.5) {                                          // light in the cracks of a dark world: a net, thick in places, breathing
    float w1 = texture(tNoise, n * 0.9 + 0.11).r - 0.5, w2 = texture(tNoise, n.zxy * 2.1 + w1).g - 0.5, w3 = texture(tNoise, n * 4.3 + w1 * 0.5).g - 0.5, wd = 0.030 + 2.2 * uPx;
    float room = smoothstep(0.47, 0.68, texture(tNoise, n * 0.62 + 0.5).r), l1 = max(0.0, 1.0 - abs(w1 + w2 * 0.35) / wd), l2 = max(0.0, 1.0 - abs(w2 + w3 * 0.45) / (wd * 1.3)) * oct(0.12, uPx), v = textureLod(tMapA, uv, uLod + 1.5).a;
    float beat = 0.75 + 0.25 * sin(uTime * 0.3 + w1 * 30.0); c += uAccent * (((l1 * l1 * 1.1 + l2 * l2 * 0.55) * room + l1 * 0.10 + v * 0.9 * room + max(0.0, 0.16 - abs(w1 + w2 * 0.35)) * room * 0.5) * beat * (0.35 + 0.65 * nv));
  }
  if (cv > 0.0) { float dc = smoothstep(-0.14, 0.30, nl0) * (0.35 + 0.65 * max(0.0, nl0)); vec3 cc = (uDark > 0.5 ? uAir * 0.20 : mix(vec3(0.60), uAir, 0.12)) * (sun * dc * (1.0 - 0.3 * max(0.0, cs - 0.3)) + amb * 1.6 + uShineC * shine); c = mix(c, cc, cv * (uDark > 0.5 ? 0.6 : 0.86)); }
  if (uAirK > 0.0) {                                           // its air, thicker toward the edge
    float k = uAirK * (0.13 + 0.80 * pow(1.0 - nv, 2.2)); vec3 ac = mix(uSet, uAir, smoothstep(-0.02, 0.40, nl0)) * uSunL * smoothstep(-0.20, 0.38, nl0) * 0.36 * uSunSee; c = c * (1.0 - k * 0.8) + ac * k * mix(1.0, sh, 0.5);
  } else c *= 0.75 + 0.25 * nv;
  gl_FragDepth = depthOf(d * t); gl_FragColor = vec4(max(c, vec3(0.0)) * (uSmall * uGain), min(48000.0, t * 0.01));
}`;

// the same world on the map. What is worked out here is the colour as it shall come out; the last line undoes the film (gfx/pipeline.js)
const MAP_FRAG = /* glsl */`precision highp float; precision highp sampler3D; ${NOISE_GLSL}
uniform sampler3D tNoise; uniform sampler2D tMapA, tMapB; uniform vec3 uC, uSunD, uSunL, uAir, uSet, uAccent, uCloudOffs; uniform float uRd, uTrue, uLod, uAirK, uCover, uDark, uOpacity, uMapOn, uTime, uSmall, uSunSee, uPx, uLamp; uniform mat3 uRot; varying vec3 vOff;
${RING_GLSL} ${DEPTH}
float oct(float c, float px){ return smoothstep(1.6, 5.0, c / px); }
vec3 film(vec3 c){ return -log(1.0 - min(c, vec3(0.96))) / 1.05; }
float line(float x, float every, float w){ float q = abs(fract(x / every + 0.5) - 0.5) * every; return 1.0 - smoothstep(w * 0.4, w * 1.3, q); }
void main(){
  vec3 P = uC + vOff; float L = length(P); vec3 d = P / L, m = cross(vOff, uC) / L; float h2 = dot(m, m), R2 = uRd * uRd, tc = dot(uC, d), dith = bayer8(gl_FragCoord.xy); if (uOpacity <= dith) discard; float px = uPx * 1.2, h = sqrt(h2) / uRd;
  vec3 airC = mix(uSet, uAir, 0.8) / max(0.2, max(uAir.r, max(uAir.g, uAir.b)));
  if (h > 1.0) {                                               // a thin even rim of air, brighter toward the sun; without air a soft last pixel
    vec3 n = normalize(d * tc - uC); float s = smoothstep(-0.35, 0.5, dot(n, uSunD)), x = h - 1.0, g = uAirK > 0.0 ? (0.42 * exp(-x / 0.011) + 0.07 * exp(-x / 0.028)) * mix(0.10, 1.0, max(s, uLamp * 0.5)) * uAirK * pow(max(0.0, 1.0 - x / 0.055), 2.0) : 0.0; vec3 c = film(airC * g); if (max(c.r, max(c.g, c.b)) < 0.0004) discard; gl_FragDepth = depthOf(d * tc); gl_FragColor = vec4(c, min(48000.0, tc * 0.01)); return;
  }
  float t = tc - sqrt(R2 - h2); vec3 N = normalize(d * t - uC), n = uRot * N; float nv = max(0.0, -dot(N, d)), lat = asin(clamp(n.y, -1.0, 1.0)); vec2 uv = vec2(atan(n.z, n.x) / 6.2831853 + 0.5, lat / 3.1415927 + 0.5);
  float lod = uLod + clamp(log2(1.0 / max(nv, 0.12)) - 0.6, 0.0, 2.0); vec4 a = textureLod(tMapA, uv, lod), b = textureLod(tMapB, uv, lod); vec3 alb = mix(vec3(0.18), a.rgb * a.rgb, uMapOn); float wet = b.a * uMapOn, dry = 1.0 - wet;
  // hills: lit from the upper left as on paper, whichever way the globe is turned
  vec3 e = normalize(vec3(-n.z, 0.0001, n.x)), f = cross(e, n); f = f.y < 0.0 ? -f : f; vec2 sl = (b.rg - 0.5) * 2.0 * uMapOn * dry; vec3 nn = normalize(n - e * sl.x * 1.15 - f * sl.y * 1.15), Nb = transpose(uRot) * nn;
  vec3 r0 = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), u0 = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), Lp = normalize(u0 * 0.62 - r0 * 0.62 - d * 0.75); float hill = dot(Nb, Lp) - dot(N, Lp), open = (b.b - 0.5) * 2.0 * uMapOn * dry;
  float fine = 0.0; if (uDark < 0.5) fine = (texture(tNoise, n * uTrue / 2300.0).g - 0.5) * 0.35 * oct(420.0 / uTrue, uPx) + (texture(tNoise, n * uTrue / 900.0).g - 0.5) * 0.3 * oct(170.0 / uTrue, uPx);      // a grain where the picture is finer than the map
  vec3 c = alb * (1.0 + fine * dry) * clamp(1.0 + (hill > 0.0 ? 0.75 : 1.05) * (uAirK > 0.0 ? 1.0 : 1.35) * hill, 0.3, 1.6) * (1.0 + 0.32 * open); c = mix(c, c * vec3(0.86, 0.92, 1.12), clamp(-hill * 0.9, 0.0, 0.6));
  c *= 0.60 + 0.46 * smoothstep(0.0, 0.85, nv * 0.72 + 0.28 * dot(N, Lp));                                 // it is a ball
  if (wet > 0.01) { vec3 H = normalize(Lp - d); c += vec3(0.7, 0.85, 1.0) * wet * 0.05 * pow(max(0.0, dot(N, H)), 14.0); }
  // lines of latitude and longitude, and the equator a little stronger: only a hint, so that one sees how it lies and that it turns
  float gw = 0.9 * uPx / max(nv, 0.25), ln = line(lat, 0.5235988, gw), lo = line((uv.x - 0.5) * 6.2831853, 0.5235988, gw / max(cos(lat), 0.05)) * smoothstep(1.40, 1.25, abs(lat)); float gl = max(max(ln, lo) * 0.5, line(lat, 9.0, gw)) * smoothstep(0.012, 0.005, uPx) * smoothstep(0.1, 0.4, nv); c += (dot(c, vec3(0.3, 0.6, 0.1)) > 0.42 ? -0.16 : 0.22) * gl * (c + 0.02);
  // day and night: a clear edge, a narrow evening, and a night that is dark and blue but not empty
  float nl0 = dot(N, uSunD), sh = 1.0; if (uRing.y > 0.0) { float dn = dot(uSunD, uRingN), k = -dot(N, uRingN) / (abs(dn) < 1e-4 ? 1e-4 : dn); if (k > 0.0) sh = 1.0 - 0.45 * ringDens(length(N + uSunD * k), uPx * 2.0) * (1.0 - uLamp); }
  float day = smoothstep(-0.05, 0.13, nl0) * mix(0.35, 1.0, uSunSee), eve = smoothstep(-0.05, 0.05, nl0) * smoothstep(0.26, 0.05, nl0); vec3 night = c * vec3(0.115, 0.15, 0.235) + vec3(0.002, 0.003, 0.006);
  vec3 lit = c * mix(vec3(1.0), uSunL / max(0.01, max(uSunL.r, max(uSunL.g, uSunL.b))), 0.18) * mix(0.72, 1.0, smoothstep(0.0, 0.7, nl0)) * 1.06 * sh; lit = mix(lit, lit * vec3(1.12, 0.86, 0.70), eve * 0.6); c = mix(mix(night, lit, day), c, uLamp * 0.85);
  if (uDark > 0.5) {                                           // the light in the cracks of a dark world, thinner than in flight, so that the ground is seen as well
    float w1 = texture(tNoise, n * 0.9 + 0.11).r - 0.5, w2 = texture(tNoise, n.zxy * 2.1 + w1).g - 0.5, w3 = texture(tNoise, n * 4.3 + w1 * 0.5).g - 0.5, wd = 0.014 + 2.0 * uPx, room = smoothstep(0.40, 0.62, texture(tNoise, n * 0.62 + 0.5).r);
    float l1 = max(0.0, 1.0 - abs(w1 + w2 * 0.35) / wd), l2 = max(0.0, 1.0 - abs(w2 + w3 * 0.45) / (wd * 1.2)) * oct(0.10, uPx), v = textureLod(tMapA, uv, lod + 1.5).a * uMapOn; c += uAccent * ((l1 * 0.9 + l2 * 0.42) * (0.12 + 0.88 * room) + v * 0.5 * room + max(0.0, 0.10 - abs(w1 + w2 * 0.35)) * room * 0.7) * (0.35 + 0.65 * nv);
  }
  if (uCover > 0.12 && uDark < 0.5) {                          // clouds: a few thin veils, still, thinner still toward the middle where one looks
    vec3 w0 = vec3(texture(tNoise, n * 0.55 + 0.3).g, texture(tNoise, n.zxy * 0.55 + 0.6).g, texture(tNoise, n.yzx * 0.55).g) - 0.5, q = n * 2.1 + uCloudOffs + w0 * vec3(1.5, 0.5, 1.5); float cv = 0.5 + (texture(tNoise, q * 0.36).r - 0.5) * 0.7 + (texture(tNoise, q).r - 0.5) * 0.42 + (texture(tNoise, q * 2.7).r - 0.5) * 0.2; cv = smoothstep(0.80 - uCover * 0.24, 1.02 - uCover * 0.24, cv);
    c = mix(c, vec3(0.90, 0.93, 0.97) * mix(0.10, 1.0, day), cv * (0.16 + 0.30 * (1.0 - nv)) * (1.0 - uLamp));
  }
  if (uAirK > 0.0) { float k = uAirK * 0.62 * pow(1.0 - nv, 3.2) * mix(0.18, 1.0, max(smoothstep(-0.15, 0.4, nl0), uLamp * 0.5)); c = mix(c, airC * 0.62, k); } else c *= smoothstep(0.0, 0.10, nv) * 0.35 + 0.65;
  if (uAirK <= 0.0) { float edge = smoothstep(1.0, 1.0 - px, h); c *= edge; }
  gl_FragDepth = depthOf(d * t); gl_FragColor = vec4(film(max(c, vec3(0.0))) * uSmall, min(48000.0, t * 0.01));
}`;

const RING_VERT = /* glsl */`uniform vec3 uC, uRingE, uRingF; uniform float uRd, uFarZ; uniform vec4 uRing; varying vec3 vQ, vW; void main(){ float r = mix(uRing.x, uRing.y, position.y) / (position.y < 0.5 ? 1.0 : 0.9995); vQ = (uRingE * cos(position.x) + uRingF * sin(position.x)) * r; vW = uC + vQ * uRd; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); if (uFarZ > 0.5) gl_Position.z = gl_Position.w - 0.1; }`;
const RING_FRAG = /* glsl */`precision highp float; precision highp sampler3D; ${NOISE_GLSL} uniform sampler3D tNoise; uniform vec3 uTint, uTint2, uSunD, uSunL, uAmb, uBetaR, uPlanet, uC; uniform vec3 uRingE, uRingF; uniform float uBroken, uOpacity, uInAir, uBetaM, uHr, uAlt, uSigma, uHazeH, uFogBase, uR, uDayDim, uRd; uniform vec2 uVeil; uniform vec4 uMist, uCloud; uniform vec3 uCloudOff; varying vec3 vQ, vW;
${RING_GLSL} ${CLOUD_FN}
void main(){
  float r = length(vQ), a = ringDens(r, fwidth(r)); if (uBroken > 0.5) { vec3 u = vQ / r; vec2 k = vec2(dot(u, uRingE), dot(u, uRingF)); float p = textureLod(tNoise, vec3(k * uBroken * 0.045, uRing.w), 0.0).r * 0.7 + textureLod(tNoise, vec3(k * uBroken * 0.19, r * 0.7), 0.0).g * 0.3; a *= smoothstep(0.47, 0.52, p); }      // in pieces
  if (a < 0.004) discard; vec3 d = normalize(vW), S = uSunD; float along = dot(vQ, S), off = length(vQ - S * along), sh = along < 0.0 ? smoothstep(0.965, 1.02, off) : 1.0;
  float same = dot(uRingN, S) * dot(uRingN, -d), up = abs(dot(uRingN, S)), fw = pow(max(0.0, dot(d, S)), 5.0), grain = 0.86 + 0.28 * textureLod(tNoise, vec3(r * 31.0, 0.4, 0.1), 0.0).g;
  vec3 tint = mix(uTint, uTint2, textureLod(tNoise, vec3(r * 2.3, 0.1, uRing.w), 0.0).r);
  float lit = same > 0.0 ? 0.42 + 0.58 * sqrt(up) : (0.16 + 0.50 * (1.0 - a)); lit *= sh; float tr = 0.9 * fw * (1.0 - a * 0.6);
  float al = clamp(a * 1.1 / (0.25 + abs(dot(uRingN, d)) * 0.9), 0.0, 1.0) * a; vec3 c = tint * uSunL * (lit * grain * 0.85 + tr * sh) * al + tint * uAmb * al;
  if (uInAir > 0.0) {                                          // seen through a world's own air, from under it
    vec3 upv = normalize(-uPlanet); float mu = dot(d, upv), h = max(0.0, uAlt), m = 1.0 / (max(mu, 0.0) + 0.03 + 0.10 * exp(-max(mu, 0.0) * 14.0)), thick = exp(-h / uHr); vec3 T = exp(-(uBetaR + uBetaM) * uHr * thick * m);
    T *= exp(-(uSigma * uHazeH * exp(-max(0.0, h - uFogBase) / uHazeH) + uMist.x * uMist.y * 0.9 * exp(-max(0.0, h - uFogBase) / uMist.y)) * min(m, 14.0) * 0.6 * mix(1.0, uVeil.x, smoothstep(0.0, 0.35, mu)));
    if (uCloud.y > 0.02 && h < uCloud.x && mu > 0.0) T *= 1.0 - min(1.0, 1.25 * cloudCover(d * ((uCloud.x - h) / max(mu, 0.04))) * smoothstep(0.0, 0.09, mu));
    c *= mix(vec3(1.0), T * uDayDim, uInAir); al *= (1.0 - uInAir);
  }
  gl_FragColor = vec4(c, al) * uOpacity;
}`;

const SUN_FRAG = /* glsl */`precision highp float; precision highp sampler3D; ${NOISE_GLSL} uniform sampler3D tNoise; uniform vec3 uC, uCol, uHot; uniform float uRd, uTime, uClose, uTier, uShow; uniform mat3 uRot; varying vec3 vOff; ${DEPTH}
void main(){
  vec3 P = uC + vOff; float L = length(P); vec3 d = P / L, m = cross(vOff, uC) / L; float h2 = dot(m, m), R2 = uRd * uRd; if (h2 > R2 || uShow <= bayer8(gl_FragCoord.xy)) discard; float tc = dot(uC, d), t = tc - sqrt(R2 - h2); vec3 n = uRot * normalize(d * t - uC); float nv = sqrt(max(0.0, 1.0 - h2 / R2)), T = uTime;
  vec3 w = vec3(texture(tNoise, n * 0.7 + T * 0.0011).r, texture(tNoise, n * 0.7 + 0.4 - T * 0.0013).r, texture(tNoise, n * 0.7 + 0.7).g) - 0.5;
  float g1 = texture(tNoise, n * 2.6 + w * 0.5 + vec3(0.0, T * 0.004, 0.0)).g, g2 = texture(tNoise, n * 6.1 + w * 0.8 - vec3(T * 0.007, 0.0, 0.0)).g, big = texture(tNoise, n * 0.55 + w * 0.3).r;
  float cell = 1.0 - smoothstep(0.0, 0.26, abs(g1 - 0.5)), gran = 0.55 + 0.9 * g2 - 0.32 * cell, spot = smoothstep(0.63, 0.76, big + (g1 - 0.5) * 0.25), fil = smoothstep(0.045, 0.0, abs(big - 0.52 + (g1 - 0.5) * 0.12));
  float deep = clamp((uTier - 1.0) / 6.0, 0.0, 1.0), limb = mix(mix(0.32, 1.0, pow(nv, 0.6)), mix(1.55, 0.30, pow(nv, 0.45)), deep);     // the deeper the sun, the more its light has gone to its edge
  float I = gran * limb * (1.0 - 0.72 * spot) + fil * 0.45 * nv; vec3 c = mix(uCol * uCol * 1.6 + uCol * 0.15, mix(uCol, uHot, 0.45), clamp(I * 0.8, 0.0, 1.0)) * I;
  c *= mix(13.0, 1.15, uClose); gl_FragDepth = depthOf(d * t); gl_FragColor = vec4(c, min(48000.0, t * 0.01));
}`;
const CORONA_FRAG = /* glsl */`precision highp float; precision highp sampler3D; ${NOISE_GLSL} uniform sampler3D tNoise; uniform vec3 uC, uCol, uHot; uniform float uRd, uTime, uClose, uTier, uShow, uGrow; varying vec3 vOff;
void main(){
  float D = length(uC), L = length(uC + vOff), r = length(cross(vOff, uC)) / L / uRd, edge = 1.0 - smoothstep(uGrow * 0.55, uGrow * 0.96, r); if (edge <= 0.0 || r < 0.985) discard;
  vec3 q = normalize(vOff); float T = uTime * 0.004, x = r - 1.0, a = texture(tNoise, q * 0.62 + vec3(0.0, T, x * 0.04)).r, b = texture(tNoise, q * 1.7 + vec3(T * 1.7, x * 0.07, 0.0)).g, ray = smoothstep(0.36, 0.78, a * 0.62 + b * 0.38);
  float near = exp(-x * 9.0) * 0.55, far = 0.20 / (0.16 + x * x * 2.2 + x * 0.9) * (0.16 + 1.25 * ray * ray), arc = smoothstep(0.5, 0.8, texture(tNoise, q * 3.1 + vec3(T * 2.0)).g) * exp(-abs(x - 0.05) * 38.0) * 0.8, shells = 0.0;
  for (int i = 1; i < 8; i++) { if (float(i) > uTier - 1.0) break; float s = 1.0 + 0.34 * pow(1.55, float(i)) - 0.30; shells += exp(-abs(r - s) * 46.0 / sqrt(float(i))) * 0.10 / float(i) * (0.4 + b); }     // faint rings, one inside another
  gl_FragColor = vec4((mix(uCol, uHot, exp(-x * 3.0) * 0.6) * (near + far + arc) + uCol * shells) * edge * uShow * mix(0.5, 0.42, uClose), 0.0);
}`;

const DUMMY = (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1); t.needsUpdate = true; return t; })();
const quad = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
let ringGeo = null; function annulus() { if (ringGeo) return ringGeo; const N = 160, p = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; p.push(a, 0, 0, a, 1, 0); if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 3, k, k + 3, k + 2); } } ringGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); ringGeo.setIndex(ix); return ringGeo; }

// the way each world goes round its sun: a thin line, seen only from between the worlds, brighter near the world itself
const LOOP = 240, circle = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: (LOOP + 1) * 3 }, (_, i) => (i % 3 ? 0 : i / 3 / LOOP * Math.PI * 2)), 3));
const ORBIT_VERT = /* glsl */`uniform vec3 uC, uE, uF; uniform float uFarZ; varying float vA; varying vec3 vP; void main(){ vA = position.x; vP = uC + uE * cos(position.x) + uF * sin(position.x); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); if (uFarZ > 0.5) gl_Position.z = gl_Position.w - 0.1; }`;
const ORBIT_FRAG = /* glsl */`precision highp float; uniform vec3 uCol; uniform float uShow, uLen, uBroken; varying float vA; varying vec3 vP; void main(){ if (uBroken > 0.5 && fract(vA * 14.3239) > 0.42) discard; float k = 0.5 + 0.5 * cos(vA), near = smoothstep(0.02, 0.35, length(vP) / uLen); gl_FragColor = vec4(uCol * uShow * near * (0.10 + 0.34 * pow(k, 5.0)), 0.0); }`;
let maps = null;
function askMap(world, done) {
  maps ||= new Jobs('body map', () => new Worker(new URL('./bodymap.js', import.meta.url), { type: 'module' }), { many: true });
  maps.ask({ world, w: world.kind === 'moon' ? 320 : 448 }, done);
}

export class SystemView {
  constructor({ stage, pipe, surfaces = null }) {
    this.surfaces = surfaces; this.know = null; this.stage = stage; this.pipe = pipe; this.root = new THREE.Group(); this.root.userData.at = [0, 0, 0]; stage.scene.add(this.root); this.items = []; this.system = null;
    this.F = new THREE.Matrix3(); this.G = new THREE.Matrix3(); this.uPV = { value: new THREE.Matrix4() }; this.farZ = { value: pipe.reversed ? 0 : 1 }; this.sunDir = [0, 1, 0]; this.sunAngle = 0.04; this.t = 0;
    const shared = { tNoise: U.tNoise, uTime: U.uTime, uPV: this.uPV, uFarZ: this.farZ }; this.shared = shared;
    const s = this.sunU = { ...shared, uC: V3(), uRd: { value: 1 }, uGrow: { value: 1.02 }, uCol: V3(), uHot: V3(), uClose: { value: 0 }, uTier: { value: 1 }, uShow: { value: 1 }, uRot: M3() };
    const mk = (geo, m, layer, order) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.layers.set(layer); o.renderOrder = order; this.root.add(o); return o; }; this.mk = mk;
    this.sun = mk(quad, new THREE.ShaderMaterial({ name: 'sun', side: THREE.DoubleSide, uniforms: s, vertexShader: BALL_VERT, fragmentShader: SUN_FRAG }), LAYER.WORLD, 10);
    this.corona = mk(quad, new THREE.ShaderMaterial({ name: 'corona', side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...s, uGrow: { value: 5 } }, vertexShader: BALL_VERT, fragmentShader: CORONA_FRAG }), LAYER.FX, -20);
  }
  set(system, know = null) {
    if (system && system === this.system) return this; this.know = know; for (const it of this.items) { if (it.veil) { this.root.remove(it.veil); it.veil.material.dispose(); } if (it.mesh) { this.root.remove(it.mesh); it.mesh.material.dispose(); } if (it.ring) { this.root.remove(it.ring); it.ring.material.dispose(); } if (it.loop) { this.root.remove(it.loop); it.loop.material.dispose(); } it.maps.forEach((m) => m.dispose()); it.dead = true; }
    this.items = []; this.system = system; if (!system) return this;
    const sc = system.sun.color, k = 1 / Math.max(...sc); this.sunI = sc.map((v) => v * k); this.sunU.uCol.value.set(...scale(shift(sc, { c: 1.25 }), k)); this.sunU.uHot.value.set(...mix(sc, hex('#FFF4E6'), 0.62)); this.sunU.uTier.value = system.tier;
    for (const b of system.bodies) { const it = this.surfaces ? this._known(b) : this._item(b); if (it) this.items.push(it); } return this;
  }
  // the map's own: a place for the body, its veil before it, and the world itself only if one knows it
  _known(b) {
    const k = this.know(b); if (!k) return null; const it = k.real ? this._item(b) : { body: b, at: [0, 0, 0], dist: 1e9, opacity: 1, maps: [], asked: true, dead: false, R: b.parent ? VEIL_R.moon : VEIL_R.planet, ring: null, u: null, mesh: null };
    if (!k.real && !b.parent) this._loop(it, b); it.veil = dressVeil(makeVeil(this.farZ), k.veil); this.root.add(it.veil); it.focus = 0; it.blur = 5; it.w = 0; if (it.loop) it.loop.material.uniforms.uBroken.value = k.real ? 0 : 1; return it;
  }
  learn() { const S = this.system, was = this.items; if (!S || !this.know) return; this.system = null; this.set(S, this.know); for (const it of this.items) { const o = was.find((x) => x.body === it.body); if (o?.u && it.u) { it.focus = o.focus; it.blur = o.blur; it.w = 0; if (o.w) { it.w = -1; it.blur = 0; } } } }
  _item(body) {
    const w = body.world, p = w.pal, dark = w.kind === 'dark', R = w.radius, airK = w.air.density ? (dark ? 0.4 : w.kind === 'silent' ? 0.55 : 0.55 + 0.45 * w.air.haze) : 0, seed = (w.seed % 9973) / 9973, V = (c) => ({ value: new THREE.Vector3(...c) });
    const rings = w.rings, ring = { value: new THREE.Vector4(rings ? rings.inner : 0, rings ? rings.outer : 0, rings ? rings.bands : 0, seed) }, air = mix(p.sky, [1, 1, 1], 0.12);
    const u = { ...this.shared, uC: V3(), uRd: { value: R }, uTrue: { value: R }, uGrow: { value: airK ? 1.13 : 1.01 }, tMapA: { value: DUMMY }, tMapB: { value: DUMMY }, uMapOn: { value: 0 }, uLod: { value: 0 }, uSunD: V3(), uSunL: V(this.sunI.map((v) => v * 3.7)), uAir: V(air), uSet: V(mix(mix(p.sky, hex('#E08A5A'), 0.72), p.fog, 0.2)), uAccent: V(scale(p.accent, 1)), uShineD: V3([0, 1, 0]), uShineC: V3(), uAmb: V([0.010, 0.012, 0.018]), uCloudOffs: V([seed * 3, seed * 7, seed]), uAirK: { value: airK }, uPx: { value: 0.01 }, uCover: { value: airK ? w.air.cloud * 0.9 : 0 }, uDark: { value: dark ? 1 : 0 }, uOpacity: { value: 1 }, uSmall: { value: 1 }, uGain: { value: 1 }, uSunSee: { value: 1 }, uLamp: { value: 0 }, uRot: M3(), uRing: ring, uRingN: V3([0, 1, 0]) };
    const it = { body, u, at: [0, 0, 0], dist: 1e9, opacity: 1, maps: [], asked: false, dead: false, R, ring: null };
    it.mesh = this.mk(quad, new THREE.ShaderMaterial({ name: 'world', side: THREE.DoubleSide, uniforms: u, vertexShader: BALL_VERT, fragmentShader: this.surfaces ? MAP_FRAG : WORLD_FRAG }), LAYER.WORLD, 12);
    if (rings) {
      const f = it.ringU = { ...u, uRingE: V3(), uRingF: V3(), uTint: V(mix(rings.tint, hex('#D8CFC4'), 0.35)), uTint2: V(mix(shift(rings.tint, { l: -0.1, h: 0.3 }), p.rock, 0.3)), uBroken: { value: rings.broken || 0 }, uInAir: { value: 0 }, uDayDim: { value: 1 }, uVeil: A.uVeil, uOpacity: { value: 1 } }; for (const k of ['uBetaR', 'uBetaM', 'uHr', 'uAlt', 'uSigma', 'uHazeH', 'uFogBase', 'uMist']) f[k] = A[k]; for (const k of ['uPlanet', 'uCloud', 'uCloudOff', 'uFront', 'uAheadC', 'uAheadR', 'uR']) f[k] = U[k];
      it.ring = this.mk(annulus(), new THREE.ShaderMaterial({ name: 'ring', side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: f, vertexShader: RING_VERT, fragmentShader: RING_FRAG }), LAYER.FX, -10);
    }
    if (!body.parent) this._loop(it, body); return it;
  }
  _loop(it, body) {                                             // the ring lies as flat as the place of the world allows
    const P = new THREE.Vector3(...body.pos), side = new THREE.Vector3(0, 1, 0).cross(P).setLength(P.length()), o = it.loop = new THREE.Line(circle, new THREE.ShaderMaterial({ name: 'orbit', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...this.shared, uC: V3(), uE: { value: P }, uF: { value: side }, uLen: { value: P.length() }, uCol: V3(mix(this.sunI, [0.7, 0.8, 0.9], 0.6)), uShow: { value: 0 }, uBroken: { value: 0 } }, vertexShader: ORBIT_VERT, fragmentShader: ORBIT_FRAG }));
      o.frustumCulled = false; o.matrixAutoUpdate = false; o.layers.set(LAYER.FX); o.renderOrder = -15; o.visible = false; this.root.add(o);
  }
  _map(it) {
    it.asked = true; askMap(it.body.world, (m) => {
      if (it.dead) return; const mk = (d) => { const t = new THREE.DataTexture(d, m.w, m.h); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
      it.maps.forEach((t) => t.dispose()); it.maps = [mk(m.a), mk(m.b)]; it.u.tMapA.value = it.maps[0]; it.u.tMapB.value = it.maps[1]; it.u.uMapOn.value = 1; it.mapW = m.w;
    });
  }
  get ready() { return this.items.every((i) => i.maps.length || !i.mesh.visible); }
  opacity(body) { for (const i of this.items) if (i.body === body) return i.opacity; return 0; }
  whereIs(body, out = [0, 0, 0]) { for (const i of this.items) if (i.body === body) { out[0] = i.at[0]; out[1] = i.at[1]; out[2] = i.at[2]; } return out; }

  update(dt, t, frame = {}) {
    const S = this.system; if (!S) return; this.t = t; const cur = frame.body || null, eye = this.stage.eye, F = this.F, e = F.elements, cam = this.pipe.camera, o = cur ? cur.pos : frame.at || ZERO, inAir = frame.air ?? 0;
    if (cur) frameOf(cur, t, F); else F.identity(); cam.updateMatrixWorld(); this.uPV.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const px = 2 * Math.tan(cam.fov * Math.PI / 360) / cam.zoom / A.uRes.value.y, put = (p, v) => { const x = p[0] - o[0], y = p[1] - o[1], z = p[2] - o[2]; v[0] = e[0] * x + e[3] * y + e[6] * z; v[1] = e[1] * x + e[4] * y + e[7] * z; v[2] = e[2] * x + e[5] * y + e[8] * z; };
    // the sun
    put(ZERO, SUN); const sx = SUN[0] - eye[0], sy = SUN[1] - eye[1], sz = SUN[2] - eye[2], sd = Math.hypot(sx, sy, sz), sr = S.sun.radius, su = this.sunU; this.sunDir[0] = sx / sd; this.sunDir[1] = sy / sd; this.sunDir[2] = sz / sd; this.sunAngle = Math.asin(Math.min(1, sr / sd));
    su.uC.value.set(sx, sy, sz); su.uRd.value = sr; su.uClose.value = smooth(14, 90, sr / sd / px); su.uShow.value = 1 - smooth(0.05, 0.4, inAir); su.uRot.value.copy(F).transpose(); A.uSunDisc.value.multiplyScalar(1 - 0.985 * su.uClose.value * su.uShow.value); this.sun.visible = this.corona.visible = su.uShow.value > 0.01;
    // the worlds
    this.loops = clamp((this.loops || 0) + (cur || frame.at ? -dt : dt) * 0.7, 0, 1); for (const it of this.items) if (it.loop) { const l = it.loop, u = l.material.uniforms; l.visible = !cur && !frame.at && this.loops > 0.01; u.uC.value.set(sx, sy, sz); u.uShow.value = this.loops * (frame.lines ?? 1); }
    for (const it of this.items) {
      const b = it.body, u = it.u, R = it.R; put(b.pos, it.at); if (it.veil && !this._veiled(it, dt, eye, px, frame)) continue; const x = it.at[0] - eye[0], y = it.at[1] - eye[1], z = it.at[2] - eye[2], D = it.dist = Math.hypot(x, y, z), rp = R / D / px, op = it.opacity = b === cur ? Math.max(smooth(HAND[0], HAND[1], D / R), 1 - (it.hand = it.hand >= 1 || !frame.near ? it.hand || 0 : Math.min(1, (it.hand || 0) + dt * 1.6))) : (it.hand = 0, 1);      // painted until the near ground is there, then over to it
      it.mesh.visible = op > 0.004 && D > R * 1.2 && rp > 0.12 && (!it.veil || it.w > 0); const grow = frame.swell || 1; u.uC.value.set(x, y, z); u.uOpacity.value = op; u.uGain.value = 1 + 0.7 * inAir;
      const lx = SUN[0] - it.at[0], ly = SUN[1] - it.at[1], lz = SUN[2] - it.at[2], ld = Math.hypot(lx, ly, lz); u.uSunD.value.set(lx / ld, ly / ld, lz / ld);
      if (it.mesh.visible) {
        const big = Math.max(R * grow, 1.1 * px * D); u.uRd.value = big; u.uSmall.value = Math.min(1, Math.max(0.35, (R / big) ** 2 * 1.6)); if (!it.asked && rp > 1.2 && !it.veil) this._map(it);
        u.uPx.value = 1 / Math.max(1, rp * grow); u.uLod.value = Math.max(it.veil ? it.blur : 0, Math.log2((it.mapW || 512) / (Math.PI * 2 * Math.max(1, rp * grow)))); frameOf(b, t, this.G); u.uRot.value.copy(F).transpose().premultiply(this.G);
        // another world's shadow, and the light it throws back
        let see = 1, shine = 0; for (const j of this.items) { if (j === it || !j.u) continue; const q = it.at[0] - j.at[0], r = it.at[1] - j.at[1], s = it.at[2] - j.at[2], d2 = q * q + r * r + s * s; if (d2 > (j.R * 14) ** 2) continue; const al = (q * lx + r * ly + s * lz) / ld, pr = Math.sqrt(Math.max(0, d2 - al * al)); if (al < 0) see *= 1 - smooth(j.R + R * 0.8, j.R - R * 0.8, pr);
          const g = (j.R * j.R / d2) * 0.5 * (1 - al / Math.sqrt(d2)); if (g > shine) { const dd = Math.sqrt(d2), k = g * 0.9, gc = j.body.world.pal.g1; shine = g; u.uShineD.value.set(-q / dd, -r / dd, -s / dd); u.uShineC.value.set(gc[0] * k * this.sunI[0], gc[1] * k * this.sunI[1], gc[2] * k * this.sunI[2]); } }
        if (!shine) u.uShineC.value.set(0, 0, 0); u.uSunSee.value = see; u.uLamp.value = frame.lamp || 0;
      }
      if (it.ring) {
        const a = b.world.rings.axis || b.world.axis, n = u.uRingN.value.set(e[0] * a[0] + e[3] * a[1] + e[6] * a[2], e[1] * a[0] + e[4] * a[1] + e[7] * a[2], e[2] * a[0] + e[5] * a[1] + e[8] * a[2]), f = it.ringU, own = b === cur && D < R * HAND[1]; it.ring.visible = rp > 0.8;
        f.uRingE.value.set(n.y, -n.x, 0).normalize(); f.uRingF.value.crossVectors(n, f.uRingE.value); f.uInAir.value = own || cur ? inAir : 0; f.uDayDim.value = 1.25 - 0.35 * smooth(-0.05, 0.25, cur ? (this.sunDir[0] * eye[0] + this.sunDir[1] * eye[1] + this.sunDir[2] * eye[2]) / Math.max(1, Math.hypot(eye[0], eye[1], eye[2])) : 0);
      }
    }
  }
  // its veil, and the lens finding its focus: every finer surface begins as blurred as the one before it. False: there is nothing behind the veil
  _veiled(it, dt, eye, px, frame) {
    const x = it.at[0] - eye[0], y = it.at[1] - eye[1], z = it.at[2] - eye[2], D = it.dist = Math.hypot(x, y, z), k = it.veil.material.uniforms, mine = it.body === frame.chosen, R = it.R * (frame.swell || 1), rp = R / D / px;
    if (it.u) { const e = this.surfaces.want(it.body.world, mine && frame.close ? 3 : mine || rp > 26 ? 1 : 0, mine); if (e.w !== it.w) { if (e.w) { it.blur = it.w > 0 ? Math.max(0, it.blur + Math.log2(e.w / it.w)) : it.w ? 0 : 4.5; it.u.tMapA.value = e.maps[0]; it.u.tMapB.value = e.maps[1]; it.u.uMapOn.value = 1; it.mapW = e.w; } else { it.u.uMapOn.value = 0; it.u.tMapA.value = it.u.tMapB.value = DUMMY; it.focus = 0; } it.w = e.w; } else if (e.maps && it.u.tMapA.value !== e.maps[0]) { it.u.tMapA.value = e.maps[0]; it.u.tMapB.value = e.maps[1]; } it.blur = Math.max(0, it.blur * Math.exp(-6 * dt) - 0.25 * dt); it.focus = clamp(it.focus + (it.w ? dt : -dt) / 0.45, 0, 1); }
    it.veil.visible = it.focus < 1 && D > R * 1.2; if (it.veil.visible) { const s = SUN, a = 1 - smooth(0, 1, it.focus); it.veil.renderOrder = -5 - Math.min(1, D / 1e8); k.uC.value.set(x, y, z); k.uRd.value = Math.max(R * (it.u ? 1.12 : 1), 3 * px * D); k.uShow.value = a; const lx = s[0] - it.at[0], ly = s[1] - it.at[1], lz = s[2] - it.at[2], l = Math.hypot(lx, ly, lz); k.uSunD.value.set(lx / l, ly / l, lz / l); }
    return !!it.u;
  }
  dispose() { this.set(null); this.stage.scene.remove(this.root); this.sun.material.dispose(); this.corona.material.dispose(); }
}
const ZERO = [0, 0, 0], SUN = [0, 0, 0];
