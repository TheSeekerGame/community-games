// Still water in a cave: a mirror of what stands over it, clear at its edge, with light in its depth. Drops fall into it and rings run over it; round whoever wades it moves.
//   waterMat(hues, up, top) -> for LAYER.FX, drawn over the finished picture (it takes the picture itself for its mirror)      up: away from the middle of the world there     top: how high the ceiling is over it, where the small lights are
//     thick: residue, black and still, nothing to be seen through it. Where the machine is slow (uReflect 0) it mirrors the lamps alone        dots: are there small lights on the ceiling to be mirrored        over: { value: Vector3 }, daylight that comes through the ceiling
//   lakeGeo(flat list of x z, L) -> the sheet, y = 0; with L (how far from the middle of the world) it follows the round of it
// The mirror is looked for in the picture: a ray goes from the water into it, longer steps the farther it is. What is not in the picture (the ceiling overhead) is made up: dark, with the same small lights
import * as THREE from '../three.js';
import { U, NOISE_GLSL, MAX_LIGHTS } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { WAKE, LAMP } from './look.js';

const V = (c) => ({ value: new THREE.Vector3(...c) });
export function lakeGeo(L, far = 0) { const n = L.length / 8, p = new Float32Array(n * 12), I = new Uint16Array(n * 6); for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { p[i * 12 + k * 3] = L[i * 8 + k * 2]; p[i * 12 + k * 3 + 2] = L[i * 8 + k * 2 + 1]; if (far) p[i * 12 + k * 3 + 1] = -(L[i * 8 + k * 2] ** 2 + L[i * 8 + k * 2 + 1] ** 2) / (2 * far); } I.set([0, 3, 1, 1, 3, 2].map((v) => v + i * 4), i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g; }
export const waterMat = (h, up, top, { thick = false, dots = true, over = null } = {}) => new THREE.ShaderMaterial({
  name: 'cave-water', ...(thick || !dots ? { defines: { ...(thick ? { THICK: 1 } : null), ...(dots ? null : { BARE: 1 }) } } : null), side: THREE.FrontSide, depthWrite: true, uniforms: { tScene: A.tScene, tNoise: U.tNoise, uTime: U.uTime, uLightPos: U.uLightPos, uLightCol: U.uLightCol, uTile: A.uTile, uRight: A.uRight, uUpv: A.uUpv, uFwd: A.uFwd, uTan: A.uTan, uRes: A.uRes, uCaveFog: A.uCaveFog, ...(thick ? { uReflect: A.uReflect } : null), uWake: WAKE, uLamp: LAMP, uUp: V(up), uA: V(h.a), uB: V(h.b), uTop: { value: top }, uOver: over || V([0, 0, 0]) },
  vertexShader: 'varying vec3 vP; varying vec2 vQ; void main(){ vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL}
    uniform highp sampler2D tScene; uniform sampler3D tNoise; uniform float uTime, uWake, uTop; uniform vec4 uLightPos[${MAX_LIGHTS}], uCaveFog, uLamp; uniform vec3 uLightCol[${MAX_LIGHTS}], uTile, uRight, uUpv, uFwd, uUp, uA, uB, uOver; uniform vec2 uTan, uRes; varying vec3 vP; varying vec2 vQ;
    #ifdef THICK
    uniform float uReflect;
    #else
    const float uReflect = 1.0;
    #endif
    vec2 seen(vec3 q){ float z = max(1e-3, dot(q, uFwd)); return vec2(dot(q, uRight), dot(q, uUpv)) / (z * uTan) * 0.5 + 0.5; }
    float far(vec2 uv){ return abs(texture2D(tScene, uv).a) * 100.0; }
    // a drop now and then, in every square at its own time and place; its ring as a slope
    vec2 ring(vec2 q, float size, float n){ vec2 id = floor(q / size); float h = hash12(id + n), T = 4.0 + 7.0 * h, f = uTime / T + h * 37.0, s = fract(f) * T; if (s > 2.4) return vec2(0.0); vec2 c = (id + 0.3 + 0.4 * vec2(hash12(id + floor(f) + n), hash12(id.yx - floor(f) + n))) * size, e = q - c; float r = length(e) + 1e-4, w = r - s * 0.5; return e / r * (cos(w * 26.0) * exp(-w * w * 34.0) * exp(-s * 1.5) * step(r, size * 0.3 + 0.9)); }
    void main(){
      float d = length(vP), by = bayer4(gl_FragCoord.xy); vec3 I = vP / d, q = vP + uTile; vec2 px = gl_FragCoord.xy / uRes;
      // how it moves
      float near = 1.0 - smoothstep(8.0, 34.0, d); vec3 t3 = vec3(0.0, uTime * 0.012, 0.0), w = vec3(texture(tNoise, q * 9.0 / 512.0 + t3).g, texture(tNoise, q * 9.0 / 512.0 - t3 + 0.37).g, 0.0) - 0.5; vec2 g = w.xy * 0.035 + (ring(vQ, 3.1, 1.0) + ring(vQ + 1.7, 4.7, 9.0)) * 0.16 * near;
      #ifdef THICK
      g = w.xy * 0.006;
      #endif
      vec3 l = uLamp.xyz - vP; float lu = dot(l, uUp); vec3 lf = l - uUp * lu; float lr = length(lf) + 1e-3, wade = smoothstep(0.02, -0.15, lu) * exp(-lr * 0.9) * smoothstep(0.15, 0.5, lr); vec3 X = normalize(cross(uUp, vec3(0.31, 0.83, 0.46))), Z = cross(X, uUp), N = normalize(uUp + X * g.x + Z * g.y + lf / lr * (cos(lr * 11.0 - uTime * 5.0) * 0.14 * wade));
      // through it: the bed, bent a little, darker and of the water's own light the deeper it is
      float D0 = far(px), dep = max(0.0, D0 - d), up = max(0.05, -dot(I, uUp)); vec2 pb = clamp(px + (N - uUp).xy * 0.35 * min(1.0, dep) / max(1.0, d * 0.25), 0.002, 0.998); float D1 = far(pb); if (D1 < d) { pb = px; D1 = D0; } dep = max(0.0, D1 - d); vec3 bed = texture2D(tScene, pb).rgb; float deep = dep * up, mixAB = smoothstep(0.4, 0.62, texture(tNoise, q * 2.0 / 512.0 + 0.2).r); vec3 own = mix(uA, uB, mixAB * 0.6);
      float net = 1.0 - abs(texture(tNoise, (vP + I * dep + uTile) * 23.0 / 512.0 + t3 * 3.0).g * 2.0 - 1.0); bed *= 1.0 + smoothstep(0.86, 1.0, net) * 0.7 * exp(-deep * 1.2) * near; vec3 c = bed * mix(vec3(1.0), 0.35 + own * 0.75, 1.0 - exp(-dep * 0.8)) * exp(-dep * 0.62) + own * (0.05 * uWake * (1.0 - exp(-dep * 0.55)));
      #ifdef THICK
      c = own * (0.5 + 0.5 * mixAB); dep = min(dep * 6.0, 1.0);
      #endif
      // the mirror
      vec3 R = reflect(I, N); float ru = dot(R, uUp); if (ru < 0.02) { R = normalize(R + uUp * (0.02 - ru)); ru = 0.02; } vec3 m = vec3(0.0); float got = 0.0, s = 0.3 + 0.3 * by, st = 0.3, was = 0.0, hit = 0.0;
      for (int i = 0; i < 18; i++) { vec3 p = vP + R * s; if (uReflect < 0.5 || dot(p, uFwd) < 0.1) break; vec2 uv = seen(p); if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) break; float a = length(p) - far(uv); if (a > 0.0) { if (a < st * 1.6 + 0.35) { float lo = was, hi = s; for (int j = 0; j < 4; j++) { float k = (lo + hi) * 0.5; vec3 e = vP + R * k; if (length(e) > far(seen(e))) hi = k; else lo = k; } hit = hi; got = 1.0; } else if (a < st * 1.6 + 6.0) { was = s; s += st; st *= 1.27; continue; } if (got > 0.0) break; } was = s; s += st; st *= 1.27; }
      vec3 dim = uCaveFog.rgb * 0.8 + own * 0.008 * uWake; vec2 cp = vQ + vec2(dot(R, X), dot(R, Z)) * (uTop / max(0.08, ru)); 
      #ifdef BARE
      m = dim * 1.2 + uOver; c += own * uOver * (2.2 * (1.0 - exp(-dep * 0.4)));
      #ifdef THICK
      m = dim * 0.45 + uOver;
      #endif
      #else
      { float len_ = uTop / max(0.08, ru); vec3 up_ = dim * (0.7 + 0.9 * texture(tNoise, vec3(cp * 0.012, 0.3)).r); vec2 e = cp / 1.3, id = floor(e); float h = hash12(id), blur = clamp(len_ * 0.02, 0.05, 0.6); vec2 o = e - id - 0.25 - 0.5 * vec2(hash12(id + 3.7), hash12(id + 8.1)); up_ += mix(uA, uB, step(0.86, h)) * (step(0.55, h) * exp(-dot(o, o) / (blur * blur * 0.35)) * 0.5 * (0.6 + 0.4 * sin(uTime * (0.5 + h) + h * 50.0)) * uWake * exp(-len_ * 0.03)); m = up_; }
      #endif
      if (got > 0.0) { vec2 uv = seen(vP + R * hit); vec2 b = smoothstep(vec2(0.0), vec2(0.07, 0.1), uv) * smoothstep(vec2(0.0), vec2(0.07, 0.1), 1.0 - uv); vec3 o = texture2D(tScene, uv).rgb; float left = exp(-hit * uCaveFog.w); m = mix(m, o * left + uCaveFog.rgb * (1.0 - left), b.x * b.y); }
      for (int i = 0; i < 4; i++) { vec4 L = uLightPos[i]; if (L.w <= 0.0) continue; vec3 e = L.xyz - vP; float r2 = dot(e, e); if (r2 > L.w * L.w * 2.0) continue; m += uLightCol[i] * pow(max(0.0, dot(R, e / sqrt(r2))), 1600.0) * 0.45; }
      #ifdef THICK
      float F = 0.34 + 0.64 * pow(1.0 - clamp(-dot(I, N), 0.0, 1.0), 2.0);
      if (uReflect < 0.5) for (int i = 0; i < 3; i++) { vec4 L = uLightPos[i]; if (L.w <= 0.0) continue; vec3 e = L.xyz - vP; m += uLightCol[i] * (pow(max(0.0, dot(R, normalize(e))), 90.0) * 0.16 * max(0.0, 1.0 - length(e) / L.w)); }      // a slow machine: only the lamps, each a soft spot
      #else
      float F = 0.2 + 0.78 * pow(1.0 - clamp(-dot(I, N), 0.0, 1.0), 2.4);
      #endif
      #ifdef THICK
      m *= vec3(0.72, 0.58, 0.44);      // black glass gives back less than water does, and warmer
      #endif
      c = mix(c, m, F * smoothstep(0.0, 0.06, dep));
      c += own * (0.10 * uWake * smoothstep(0.16, 0.0, deep) * (0.5 + 0.5 * by));      // the rim of it
      float left = exp(-d * uCaveFog.w); c = c * left + uCaveFog.rgb * (1.0 - left)
      #ifdef THICK
        * 0.15
      #endif
      ; for (int i = 0; i < ${MAX_LIGHTS}; i++) { vec4 L = uLightPos[i]; if (L.w <= 0.0) continue; float b = dot(L.xyz, I), q2 = max(0.3, dot(L.xyz, L.xyz) - b * b), q1 = sqrt(q2); if (q1 > L.w) continue; c += uLightCol[i] * max(0.0, (atan((min(d, b + L.w) - b) / q1) + atan(b / q1)) / q1) * 0.0032 * (1.0 - q1 / L.w); }
      gl_FragColor = vec4(max(c, vec3(0.0)), d * 0.01);
    }` });
