// The ground's own material: the shared light (materials.js) on the streamed mesh, with
// grain, strata, pebbles, wet and veins worked out per pixel so nothing needs a texture file.
import * as THREE from '../three.js';
import { U, NOISE_GLSL, SUN_GLSL, LIGHT_GLSL } from '../gfx/materials.js';

export function groundMaterial(world) {
  const p = world.pal, v = (c) => ({ value: new THREE.Vector3(...c) });
  return new THREE.ShaderMaterial({
    name: 'ground', uniforms: { ...U, uMorph: { value: new THREE.Vector2(1e9, 2e9) }, uAccent: v(p.accent), uRock: v(p.rock), uWetness: { value: 0 }, uSnowFall: { value: 0 }, uStrata: { value: world.kind === 'land' ? 1 : 0.3 }, uSeaH: { value: world.land.sea ?? -1e5 }, uPulse: { value: 1 } },
    vertexShader: `attribute vec4 aPos, aNor, aCol; uniform vec3 uPlanet; uniform vec2 uMorph; varying vec3 vP, vN, vC; varying vec2 vG;
      void main(){ vec3 w = (modelMatrix * vec4(aPos.xyz, 1.0)).xyz; float m = smoothstep(uMorph.x, uMorph.y, length(w)); w += normalize(w - uPlanet) * (aPos.w * m); vP = w; vN = aNor.xyz; vC = aCol.rgb * aCol.rgb; vG = vec2(aNor.w, aCol.a); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `precision highp float; precision highp sampler3D; ${NOISE_GLSL} ${SUN_GLSL} ${LIGHT_GLSL}
      uniform vec3 uAccent, uRock, uTile; uniform float uWetness, uSnowFall, uStrata, uSeaH, uPulse; varying vec3 vP, vN, vC; varying vec2 vG;
      #ifdef HOLE
      uniform vec4 uMouths[2];                                 // the way into a cave (src/caves): its own skin begins there
      #endif
      void main(){
        #ifdef HOLE
        for (int i = 0; i < 2; i++) if (uMouths[i].w > 0.0 && length(vP - uMouths[i].xyz) < uMouths[i].w - 0.7 * bayer4(gl_FragCoord.xy)) discard;
        #endif
        vec3 up = normalize(vP - uPlanet), N = normalize(vN); float d = length(vP), slope = 1.0 - dot(N, up); vec3 q = vP + uTile;
        float n1 = texture(tNoise, q * 3.0 / 512.0).r, near = 1.0 - smoothstep(18.0, 70.0, d), mid = 1.0 - smoothstep(160.0, 900.0, d), by = bayer4(gl_FragCoord.xy);
        // grain in texels fixed to the ground, twice as large each time the distance doubles
        float lv = max(0.0, floor(log2(max(d, 3.0) / 3.0) + (by - 0.5) * 0.5)), tx = 0.045 * exp2(lv); vec3 s = (floor(q / tx) + 0.5) * tx;
        float n2 = texture(tNoise, s * 13.0 / 512.0).g, n3 = texture(tNoise, s * 61.0 / 512.0).g, n4 = fract(sin(dot(floor(q / tx), vec3(12.9898, 78.233, 37.719))) * 43758.5453), n5 = texture(tNoise, s * 9.0 / 512.0).r;
        float clump = smoothstep(0.42, 0.62, n5 * 0.6 + n2 * 0.4), c3 = smoothstep(0.38, 0.62, n3);
        vec3 alb = vC * (1.0 + (n1 - 0.5) * 0.45 * mid + (clump - 0.5) * 0.22 * mid + (c3 - 0.5) * 0.2 * (0.35 + 0.65 * near) + (n4 - 0.5) * 0.2 * mid);
        alb = mix(alb, alb * vec3(1.07, 1.0, 0.92), (n1 - 0.5) * 1.4);
        // strata in the steep places
        float st = smoothstep(0.16, 0.42, slope) * uStrata, alt = altitudeOf(vP); float band = sin((alt + (n1 - 0.5) * 26.0 + (n2 - 0.5) * 5.0) * 0.55) * 0.5 + sin((alt + (n1 - 0.5) * 18.0) * 1.9) * 0.3; alb *= 1.0 + band * 0.26 * st * mid;
        float gloss = vG.x, ao = 1.0;
        if (near > 0.0) {                                       // pebbles and small relief
          float e = 0.35; vec3 g = vec3(texture(tNoise, (s + vec3(e, 0., 0.)) * 61.0 / 512.0).g, texture(tNoise, (s + vec3(0., e, 0.)) * 61.0 / 512.0).g, texture(tNoise, (s + vec3(0., 0., e)) * 61.0 / 512.0).g) - n3; g -= N * dot(g, N); N = normalize(N - g * (0.8 + st * 1.5) * near);
          float peb = smoothstep(0.66, 0.70, texture(tNoise, s * 97.0 / 512.0).g) * (1.0 - smoothstep(14.0, 40.0, d)); alb = mix(alb, uRock * (0.8 + n3), peb * 0.7); ao -= (0.5 - n3) * 0.35 * near;
        }
        float wetLine = alt - uSeaH; if (wetLine > 0.0) { float w = max(uWetness * smoothstep(0.35, 0.65, n2 + 0.12 - slope), smoothstep(0.9, 0.1, wetLine)); alb *= 1.0 - 0.42 * w; gloss = max(gloss, w * (0.35 + 0.5 * smoothstep(0.55, 0.75, n1) * uWetness)); }
        alb = mix(alb, vec3(0.72, 0.78, 0.82), uSnowFall * smoothstep(0.5, 0.1, slope) * smoothstep(0.25, 0.6, n2 + uSnowFall * 0.4));
        float sun = 0.0; if (dot(N, uSunDir) > -0.1 && uSunCol.g > 0.002) sun = shadowNear(vP, N) * shadowFar(vP + N * 0.4, 7.0, 6) * shadowCloud(vP);
        vec3 c = shade(max(alb, vec3(0.0)), N, vP, clamp(gloss, 0.0, 1.0), clamp(ao, 0.3, 1.0), sun, 0.06);
        float v = vG.y; if (v > 0.01) { float beat = 0.72 + 0.28 * sin(uTime * 0.35 + n1 * 9.0); float j = v + (n2 - 0.5) * 0.22 + (n3 - 0.5) * 0.16 * near; c += uAccent * ((smoothstep(0.86, 1.02, j) * 1.9 + v * v * v * 0.16) * beat * uPulse); }
        gl_FragColor = vec4(c, d * 0.01);
      }`,
  });
}
