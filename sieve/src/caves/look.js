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

export function wallMat(hues, world) {
  return new THREE.ShaderMaterial({
    name: 'cave', uniforms: { ...U, uAccent: V(world.pal.accent), uGlowA: V(hues.glow), uGlowB: V(hues.glow2), uAmb: IN.uSkyCol, uAmbLow: IN.uGndCol, uWake: WAKE, uFadeIn: { value: 0 }, uSnowFall: { value: 0 }, uWetness: { value: 0 } },
    vertexShader: `attribute vec4 aPos, aNor, aCol, aLit; varying vec3 vP, vN, vC, vL; varying vec4 vG;
      void main(){ vec3 w = (modelMatrix * vec4(aPos.xyz, 1.0)).xyz; vP = w; vN = aNor.xyz; vC = aCol.rgb * aCol.rgb; vL = aLit.rgb * aLit.rgb * 4.0; vG = vec4(aNor.w, aCol.a, aPos.w, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL} ${LIGHT_GLSL}
      uniform vec3 uAccent, uGlowA, uGlowB, uAmb, uAmbLow, uTile; uniform float uWake, uFadeIn, uWetness, uSnowFall; varying vec3 vP, vN, vC, vL; varying vec4 vG;
      void main(){
        if (uFadeIn < 1.0 && uFadeIn <= bayer4(gl_FragCoord.xy)) discard;
        vec3 up = normalize(vP - uPlanet), N = normalize(vN); float d = length(vP), day = vG.z, slope = 1.0 - dot(N, up); vec3 q = vP + uTile;
        float near = 1.0 - smoothstep(14.0, 46.0, d), by = bayer4(gl_FragCoord.xy), lv = max(0.0, floor(log2(max(d, 3.0) / 3.0) + (by - 0.5) * 0.5)), tx = 0.045 * exp2(lv); vec3 s = (floor(q / tx) + 0.5) * tx;
        float n1 = texture(tNoise, q * 3.0 / 512.0).r, n2 = texture(tNoise, s * 13.0 / 512.0).g, n3 = texture(tNoise, s * 61.0 / 512.0).g, n5 = texture(tNoise, s * 9.0 / 512.0).r;
        vec3 alb = vC * (1.0 + (n1 - 0.5) * 0.45 + (n5 * 0.6 + n2 * 0.4 - 0.5) * 0.55 + (n3 - 0.5) * 0.34);
        float steep = smoothstep(0.14, 0.5, slope), alt = dot(q, up); alb *= 1.0 + steep * 0.24 * (sin((alt + (n1 - 0.5) * 5.0 + (n2 - 0.5) * 1.2) * 3.1) * 0.5 + sin((alt + (n1 - 0.5) * 7.0) * 8.7) * 0.32);      // layers of it
        if (near > 0.0) { float e = 0.35; vec3 g = vec3(texture(tNoise, (s + vec3(e, 0., 0.)) * 61.0 / 512.0).g, texture(tNoise, (s + vec3(0., e, 0.)) * 61.0 / 512.0).g, texture(tNoise, (s + vec3(0., 0., e)) * 61.0 / 512.0).g) - n3; g -= N * dot(g, N); N = normalize(N - g * 2.0 * near); }
        float dark = 1.0 - day, wet = dark * smoothstep(0.46, 0.66, n2 * 0.55 + n1 * 0.45 + 0.08 * steep), ao = vG.x; alb *= 1.0 - 0.36 * wet; if (day > 0.6) { alb = mix(alb, vec3(0.72, 0.78, 0.82), uSnowFall * smoothstep(0.6, 1.0, day) * smoothstep(0.5, 0.1, slope) * smoothstep(0.25, 0.6, n2 + uSnowFall * 0.4)); alb *= 1.0 - 0.42 * uWetness * smoothstep(0.7, 1.0, day) * smoothstep(0.35, 0.65, n2 + 0.12 - slope); }
        float nu = dot(N, up); vec3 out_ = nu > 0.0 ? mix(uHorCol, uSkyCol, nu) : mix(uHorCol, uGndCol, -nu), amb = mix(mix(uAmbLow, uAmb, 0.5 + 0.5 * nu), out_, day * (0.35 + 0.65 * day)) * ao;
        float sun = 0.0, nl = dot(N, uSunDir); if (day > 0.45 && nl > 0.0 && uSunCol.g > 0.002) sun = shadowNear(vP, N) * shadowFar(vP + N * 0.4, 7.0, 6) * shadowCloud(vP) * smoothstep(0.45, 0.92, day);
        vec3 lit = amb + uSunCol * (nl * sun * mix(ao, 1.0, 0.6)) + vL * uWake * mix(ao, 1.0, 0.4), V = -vP / d; lit += lampLight(vP, N, 0.16) * mix(ao, 1.0, 0.5); vec3 c = max(alb, vec3(0.0)) * lit;
        if (wet > 0.02) for (int i = 0; i < 3; i++) { vec4 l = uLightPos[i]; if (l.w <= 0.0) continue; vec3 L = l.xyz - vP; float r2 = dot(L, L); if (r2 > l.w * l.w) continue; float h = max(0.0, dot(N, normalize(L / sqrt(r2) + V))); c += uLightCol[i] * (pow(h, 160.0) * wet * wet * 0.22 / (1.0 + r2 * 0.12)); }      // it runs down the walls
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
export const starMat = (h, see = 0.022) => points('cave-stars', `${POINT} void main(){ vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz; float size = iA.w, far = length(p - uLamp.xyz); c = mix(uA, uB, iB.x) * ((0.65 + 0.35 * sin(uTime * (0.5 + iB.y) + iB.y * 50.0)) * uWake * mix(1.0, smoothstep(3.0, 13.0, far), uLamp.w)); ${DRAW} }`, { uA: V(h.glow), uB: V(h.glow2), uSee: { value: see * 0.9 } });
// a cloud of midges made of light. uAt: its middle and how wide it is   uBold: 0 hiding, 1 out
export const moteMat = (s) => points('cave-motes', `${POINT} uniform vec4 uAt; uniform float uBold; void main(){ float h = iB.y, t = uTime * (0.35 + 0.5 * h) * mix(1.7, 1.0, uBold) + h * 80.0; vec3 o = vec3(sin(t * 1.3 + iA.x * 9.0) + 0.45 * sin(t * 3.1 + iA.y * 20.0), 0.7 * sin(t * 1.7 + iA.y * 9.0) + 0.3 * sin(t * 3.7 + iA.z * 20.0), cos(t * 1.1 + iA.z * 9.0) + 0.45 * cos(t * 2.7 + iA.x * 20.0)) * (0.35 + 0.75 * fract(h * 7.31)); vec3 p = (modelMatrix * vec4(uAt.xyz + o * uAt.w, 1.0)).xyz; float size = iA.w; c = mix(uA, uB, iB.x) * ((0.55 + 0.45 * sin(uTime * (2.0 + h * 3.0) + h * 60.0)) * mix(0.18, 1.5, uBold)); ${DRAW} }`, { uA: V(s.colors.glow), uB: V(s.colors.body), uAt: { value: new THREE.Vector4() }, uBold: { value: 0 } });
export function pointsMesh(n, fill, mat) {
  const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) fill(i, a, b); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
}
