// How the deep looks: the walls (light from the mouth, from what glows, from what one carries), the small lights, and the light that things in there stand in.
//   IN: what `lit()` things that live in a cave are given instead of the sky's light     MINE: the same for whoever walks between day and dark (the figure)
//   wallMat(hues, world)   starMat(hues)   moteMat(spec)
import * as THREE from '../three.js';
import { U, NOISE_GLSL, SUN_GLSL, LIGHT_GLSL } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';

const V = (c = [0, 0, 0]) => ({ value: new THREE.Vector3(...c) });
export const IN = { uSkyCol: V(), uHorCol: V(), uGndCol: V(), uSunCol: V(), uWind: { value: new THREE.Vector4(1, 0, 0, 0) } };
export const MINE = { uSkyCol: V(), uHorCol: V(), uGndCol: V(), uSunCol: V() };
export const WAKE = { value: 1 }, LAMP = { value: new THREE.Vector4(0, 0, 0, 0) };      // how bright what lives there shines; the lamp in the hand: where, how strong
// what somebody wears is lit by where he stands. Back to the sky's own light when `on` is false
export function relight(root, on = true) { root?.traverse?.((o) => { const u = o.material?.uniforms; if (!u) return; for (const k in MINE) if (u[k] === (on ? U : MINE)[k]) u[k] = (on ? MINE : U)[k]; }); }

// how the stone shows what it is: the same lines the rock itself is broken along (build.js broken), so that every ledge is a bed of its own. In: y the height, xz the place in the cave's own numbers, n the noise the rock was bent by.
// Out: t how light this bed is, 0..1; e how far to its edge, 1 at the middle; h how much it stands back
const ROCK = {
  worn: `float p = (y * 2.5 + n * 3.0) / 3.1416 * 0.5, k = p * 2.0; t = hash12(vec2(floor(k), 3.0)) * 0.6 + 0.4 * hash12(vec2(floor(k * 3.0), 5.0)); e = abs(fract(k) - 0.5) * 2.0; e = 1.0 - e; w = 0.10; h = 0.5 - 0.5 * sin(y * 2.5 + n * 3.0);`,
  shelf: `float f = y * 1.55 + n * 1.6, k = f / 3.1416, m = k * 3.0; t = hash12(vec2(floor(m), 7.0)); e = 1.0 - abs(fract(m) - 0.5) * 2.0; w = 0.09; h = 0.5 - 0.5 * clamp(sin(f) * 1.6, -1.0, 1.0);`,
  smooth: `float f = y * 0.42 + n * 1.5 + dot(xz, vec2(0.05, 0.03)), g = f * 3.0 + sin(f * 7.0) * 0.6; t = 0.5 + 0.5 * sin(g); e = abs(sin(g * 1.5 + sin(g * 4.0) * 0.4)); w = 0.10; h = 0.0;`,      // like agate
  cells: `float v = abs(sin(xz.x * 0.8 + n * 2.0) * sin(y * 0.8 + 1.0) * sin(xz.y * 0.8 - n * 2.0)); t = smoothstep(0.02, 0.5, v); e = smoothstep(0.0, 0.16, v); w = 0.45; h = 1.0 - t;`,
  columns: `float j = floor(xz.y / 1.35 + 0.5), a = xz.x / 1.55 + mod(j, 2.0) * 0.5, i = floor(a + 0.5); vec2 c = vec2(abs(a - i), abs(xz.y / 1.35 - j)); float o = hash12(vec2(i, j) + 11.0), m = y / (4.0 + 5.0 * o) + o * 5.0 + c.x * 0.12; t = o * 0.8 + 0.2 * hash12(vec2(floor(m), o * 91.0)); e = min(1.0 - max(c.x, c.y) * 2.0, (0.5 - abs(fract(m) - 0.5)) * 7.0); w = 0.05; h = 0.0;`,
  folds: `float f = y * 1.5 + xz.x * 0.75 + xz.y * 0.3 + n * 4.5, m = f / 1.5708; t = 0.75 * step(0.5, fract(m * 0.5)) + 0.25 * hash12(vec2(floor(m * 3.0), 2.0)); e = 1.0 - abs(fract(m) - 0.5) * 2.0; w = 0.07; h = 0.5 - 0.5 * sin(f);`,
}, FACET = { worn: 0.35, shelf: 0.6, smooth: 0, cells: 0.3, columns: 0.8, folds: 0.25 }, SHEEN = { worn: 0.6, shelf: 0.5, smooth: 1.6, cells: 0.8, columns: 0.5, folds: 1.1 };      // how flat its faces are; how wet it shines
export function wallMat(hues, world, rock = 'worn') {
  return new THREE.ShaderMaterial({
    name: 'cave', uniforms: { uMid: V(), uMidC: V(), uCX: V(), uCZ: V(), ...U, uAccent: V(world.pal.accent), uGlowA: V(hues.glow), uGlowB: V(hues.glow2), uAmb: IN.uSkyCol, uAmbLow: IN.uGndCol, uWake: WAKE, uFadeIn: { value: 0 }, uSnowFall: { value: 0 }, uWetness: { value: 0 } },
    vertexShader: `attribute vec4 aPos, aNor, aCol, aLit; varying vec3 vP, vN, vC, vL; varying vec4 vG;
      void main(){ vec3 w = (modelMatrix * vec4(aPos.xyz, 1.0)).xyz; vP = w; vN = aNor.xyz; vC = aCol.rgb * aCol.rgb; vL = aLit.rgb * aLit.rgb * 4.0; vG = vec4(aNor.w, aCol.a, aPos.w, aLit.a * 2.0 - 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL} ${LIGHT_GLSL}
      uniform vec3 uAccent, uGlowA, uGlowB, uAmb, uAmbLow, uTile; uniform vec3 uMid, uMidC, uCX, uCZ; uniform float uWake, uFadeIn, uWetness, uSnowFall; varying vec3 vP, vN, vC, vL; varying vec4 vG;
      void bed(float y, vec2 xz, float n, out float t, out float e, out float w, out float h){ ${ROCK[rock] || ROCK.worn} }
      void main(){
        if (uFadeIn < 1.0 && uFadeIn <= bayer4(gl_FragCoord.xy)) discard;
        vec3 up = normalize(vP - uPlanet), N = normalize(vN); float d = length(vP), day = vG.z, slope = 1.0 - dot(N, up); vec3 q = vP + uTile;
        float near = 1.0 - smoothstep(14.0, 46.0, d);
        float n1 = texture(tNoise, q * 3.0 / 512.0).r, n2 = texture(tNoise, q * 13.0 / 512.0).g, n3 = texture(tNoise, q * 61.0 / 512.0).g;
        vec3 flat_ = normalize(cross(dFdx(vP), dFdy(vP))), o = vP - uMid; if (dot(flat_, N) < 0.0) flat_ = -flat_; float steep = smoothstep(0.14, 0.5, slope), alt = altitudeOf(vP), y = alt - uMidC.y; N = normalize(mix(N, flat_, ${FACET[rock]?.toFixed(2) || '0.3'} * steep * (1.0 - smoothstep(30.0, 70.0, d))));
        // the beds of the stone: each of one shade, with a dark seam between two
        float t, e, w, h; bed(y, vec2(dot(o, uCX) + uMidC.x, dot(o, uCZ) + uMidC.z), vG.w, t, e, w, h); float fine = exp(-d * 0.035), px = d * 0.004; float seam = w > 0.0 ? 1.0 - smoothstep(w * 0.3 + px * 0.3, w + px, e + (n2 - 0.5) * w * 1.2) : 0.0;
        float tone = mix(1.0, 0.66 + 0.78 * t, (0.35 + 0.65 * fine)) * (1.0 - 0.34 * h) * (1.0 - 0.55 * seam * fine); vec3 alb = vC * (1.0 + (n1 - 0.5) * 0.3 + (n3 - 0.5) * 0.22 * near) * mix(1.0 + (n2 - 0.5) * 0.35, tone, steep * (1.0 - smoothstep(0.85, 1.0, day)));
        if (near > 0.0) { float e_ = 0.35; vec3 g = vec3(texture(tNoise, (q + vec3(e_, 0., 0.)) * 31.0 / 512.0).g, texture(tNoise, (q + vec3(0., e_, 0.)) * 31.0 / 512.0).g, texture(tNoise, (q + vec3(0., 0., e_)) * 31.0 / 512.0).g) - texture(tNoise, q * 31.0 / 512.0).g; g -= N * dot(g, N); N = normalize(N - g * 0.7 * near); }
        float dark = 1.0 - day, run = texture(tNoise, (q - up * alt * 0.93) * 27.0 / 512.0).g, wet = dark * smoothstep(0.50, 0.66, run * 0.6 + n1 * 0.4 + 0.05 * steep), ao = vG.x; ao = mix(ao * ao, ao, 0.35); alb *= 1.0 - 0.3 * wet; if (day > 0.6) { alb = mix(alb, vec3(0.72, 0.78, 0.82), uSnowFall * smoothstep(0.6, 1.0, day) * smoothstep(0.5, 0.1, slope) * smoothstep(0.25, 0.6, n2 + uSnowFall * 0.4)); alb *= 1.0 - 0.42 * uWetness * smoothstep(0.7, 1.0, day) * smoothstep(0.35, 0.65, n2 + 0.12 - slope); }
        float nu = dot(N, up); vec3 out_ = nu > 0.0 ? mix(uHorCol, uSkyCol, nu) : mix(uHorCol, uGndCol, -nu), amb = mix(mix(uAmbLow, uAmb, 0.5 + 0.5 * nu), out_, day * (0.35 + 0.65 * day)) * ao;
        float sun = 0.0, nl = dot(N, uSunDir); if (day > 0.45 && nl > 0.0 && uSunCol.g > 0.002) sun = shadowNear(vP, N) * shadowFar6(vP + N * 0.4, 7.0) * shadowCloud(vP) * smoothstep(0.45, 0.92, day);
        vec3 lit = amb + uSunCol * (nl * sun * mix(ao, 1.0, 0.6)) + vL * uWake * mix(ao, 1.0, 0.4), V = -vP / d; lit += lampLight(vP, N, 0.16) * mix(ao, 1.0, 0.5); vec3 c = max(alb, vec3(0.0)) * lit;
        if (wet > 0.02) for (int i = 0; i < 3; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) continue; vec3 L = l.xyz - vP; float r2 = dot(L, L); if (r2 > l.w * l.w) continue; float h = max(0.0, dot(N, normalize(L / sqrt(r2) + V))); c += uLightCol[i] * (pow(h, 36.0) * wet * wet * ${(0.07 * (SHEEN[rock] || 0.6)).toFixed(3)} / (1.0 + r2 * 0.12)); }      // it runs down the walls
        float v = vG.y; if (v > 0.01) { float beat = 0.7 + 0.3 * sin(uTime * 0.4 + n1 * 14.0 + alt * 0.3), j = v + (n2 - 0.5) * 0.3 + (n3 - 0.5) * 0.2 * near; vec3 g = mix(uAccent, mix(uGlowA, uGlowB, smoothstep(0.45, 0.62, n1)), smoothstep(0.7, 0.2, day)); c += g * ((smoothstep(0.80, 1.02, j) * 0.8 + v * v * v * 0.05) * beat * mix(1.0, uWake, dark)); }
        gl_FragColor = vec4(c, d * 0.01);
      }`,
  });
}

// a point of light that is never thinner than a pixel. iA: place, size    iB: colour 0 or 1, its own time
const POINT = `attribute vec4 iA; attribute vec2 iB; uniform float uTime, uWake; uniform vec2 uTan, uRes; uniform vec4 uLamp; varying vec2 q; varying vec3 c; uniform vec3 uA, uB; uniform float uSee;`;
const DRAW = `float d = length(p); vec3 F = p / d, R = normalize(cross(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), F)), W = cross(F, R); float s = max(size * 3.2, d * uTan.y / uRes.y * 2.6); q = position.xy; c *= min(1.0, size * 3.2 / s * 1.5) * exp(-d * uSee); gl_Position = projectionMatrix * viewMatrix * vec4(p + (R * q.x + W * q.y) * s - F * min(0.2, s), 1.0);`;
const GLOW_F = 'precision highp float; varying vec2 q; varying vec3 c; void main(){ float r = dot(q, q); if (r > 1.0) discard; gl_FragColor = vec4(c * ((exp(-r * 5.0) * 0.2 + exp(-r * 42.0)) * (1.0 - r)), 0.0); }';
const points = (name, vert, uniforms) => new THREE.ShaderMaterial({ name, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uTime: U.uTime, uWake: WAKE, uTan: A.uTan, uRes: A.uRes, uLamp: LAMP, uSee: { value: 0.022 }, ...uniforms }, vertexShader: vert, fragmentShader: GLOW_F });
// the ceiling's own stars: they go out where a lamp comes near, and come back behind it
export const starMat = (h, see = 0.022) => points('cave-stars', `${POINT} void main(){ vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz; float size = iA.w, far = length(p - uLamp.xyz); float lead = step(1.5, iB.y); c = mix(uA, uB, iB.x) * (mix(0.65 + 0.35 * sin(uTime * (0.5 + iB.y) + iB.y * 50.0), 0.28 + 1.3 * pow(0.5 + 0.5 * sin((iB.y - 2.0) * 0.36 + uTime * 1.5), 7.0), lead) * uWake * mix(1.0, smoothstep(3.0, 13.0, far), uLamp.w * (1.0 - 0.75 * lead))); ${DRAW} }`, { uA: V(h.glow), uB: V(h.glow2), uSee: { value: see * 0.9 } });
// a cloud of midges made of light. uAt: its middle and how wide it is   uBold: 0 hiding, 1 out
export const moteMat = (s) => points('cave-motes', `${POINT} uniform vec4 uAt; uniform float uBold; void main(){ float h = iB.y, t = uTime * (0.35 + 0.5 * h) * mix(1.7, 1.0, uBold) + h * 80.0; vec3 o = vec3(sin(t * 1.3 + iA.x * 9.0) + 0.45 * sin(t * 3.1 + iA.y * 20.0), 0.7 * sin(t * 1.7 + iA.y * 9.0) + 0.3 * sin(t * 3.7 + iA.z * 20.0), cos(t * 1.1 + iA.z * 9.0) + 0.45 * cos(t * 2.7 + iA.x * 20.0)) * (0.35 + 0.75 * fract(h * 7.31)); vec3 p = (modelMatrix * vec4(uAt.xyz + o * uAt.w, 1.0)).xyz; float size = iA.w; c = mix(uA, uB, iB.x) * ((0.55 + 0.45 * sin(uTime * (2.0 + h * 3.0) + h * 60.0)) * mix(0.18, 1.5, uBold)); ${DRAW} }`, { uA: V(s.colors.glow), uB: V(s.colors.body), uAt: { value: new THREE.Vector4() }, uBold: { value: 0 } });
export function pointsMesh(n, fill, mat) {
  const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) fill(i, a, b); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
}
