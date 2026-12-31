// The mouth of a cave as it is seen from far off: hard layers of rock left standing where the hill wore away, all leaning one way and of another shade than the slope;
// what grows inside grows out here too, along the way in; and the cave breathes: its damp air comes out pale, lit from below, and rises over the trees.
//   standOf(world, site, plan, T, hues) -> { geo, solids, buds: [[x, y, z, size, colour 0|1]] }     pure, runs with build.js in the worker. In the cave's own numbers
//   breath(H, stand, hues, lip, white) -> a mesh for LAYER.FX: the mist, the small lights and the glow at the mouth, all of it one draw call; nothing is sent to it from frame to frame but the wind
import * as THREE from '../three.js';
import { Kit } from '../ruins/parts.js';
import { mix, shift, scale, luma, INK } from '../core/color.js';
import { Rng } from '../core/hash.js';
import { clamp, lerp } from '../core/math.js';
import { U, LAYER } from '../gfx/materials.js';
import { FACE } from '../gfx/glsl.js';
import { A } from '../gfx/composite.js';
import { frameOf } from './plan.js';
import { lamp, shard } from './shapes.js';
import { caveOf, partsOf } from './families.js';

export function standOf(world, site, plan, T, hues) {
  const r = new Rng(site.seed, 'mouth'), k = new Kit({ id: site.id, seed: site.seed, size: 8, h: null }, world, 1), fr = frameOf(site, T.R), d = [0, 0, 0], H = (x, z) => T.alt(fr.dir(x, z, d)) - site.alt + plan.raise * plan.lift(x, z), { lip, w0, h0, mood } = plan, p = world.pal, solids = [], buds = [];
  // darker than a pale slope, paler than a dark one
  const land = snowy(world) ? 0.6 : (luma(p.g0) + luma(p.g1) + luma(p.rock)) / 3, dark = land > 0.16, base = dark ? mix(scale(p.rock, clamp(0.35 * land / Math.max(0.02, luma(p.rock)), 0.2, 1)), INK.shadow, 0.25) : mix(p.rock, INK.bone, 0.68), side = r.sign(), lean = r.range(0.13, 0.24), b = k.b;
  const slab = (x, z, w, h, t) => {
    const g = Math.min(H(x, z), H(x - w / 2, z), H(x + w / 2, z), H(x, z + t), H(x, z - t)), yaw = r.range(-0.22, 0.22), top = Math.max(H(x, z), g); k.slab(x, z, w, h + top - g, t, { yaw, y: g, lean: -side * lean * r.range(0.85, 1.15), leanAt: Math.PI / 2, taper: r.range(0.5, 0.72), sink: 2.2, slant: 0.16, wear: 0.11, rows: 9, bow: r.range(-0.06, 0.06), solid: false, color: shift(base, { l: r.range(-0.025, 0.03) }), mat: { ao: 1, gloss: 0.06 } });
    const n = Math.max(1, Math.round(w / t)); for (let i = 0; i < n; i++) { const o = (i + 0.5) / n * w - w / 2; solids.push({ x: x + Math.cos(yaw) * o, z: z - Math.sin(yaw) * o, y0: g - 2, y1: g + h * 0.7, r: Math.max(t * 0.55, w / n * 0.5) }); }
  };
  // a family has stones of its own (family/<key>/mouth.js stand), or these without what grows
  const row = plan.family ? caveOf(world, site) : null, own = row && partsOf(row).stand; if (own) { own({ k, b, r, H, slab, solids, buds, base, side, lean, hues, plan, world, lip, w0, h0 }); return { geo: k.done({ crease: 26, ground: false }), solids, buds }; }
  const a = w0 + 1.1, S = -side;                                // the tall one leans in over the way
  slab(S * (a + 1.7), lip - 0.4, 3.3, r.range(11, 14), 1.5); slab(-S * (a + 1.4), lip + 0.5, 2.6, r.range(6.5, 8.5), 1.3); slab(S * (a + 4.9), lip + 1.9, 2.7, r.range(7.5, 9.5), 1.2); slab(-S * (a + 4.2), lip + 2.4, 2.3, r.range(4, 5.5), 1.1); slab(S * r.range(0.4, 1.6), lip + 5, 3.6, r.range(5, 7), 1.3); slab(S * (a + 7.7), lip + 3.4, 2, r.range(3.4, 5), 1); slab(-S * (a + 6.6), lip + 0.8, 1.6, r.range(2, 3), 0.9);
  for (let i = 0; i < 6; i++) { const s = i & 1 ? 1 : -1, x = s * (a + r.range(1.4, 5.5)), z = r.range(-7, 1), q = r.range(0.45, 1.25); k.rock(x, H(x, z) + q * 0.15, z, q, { cuts: 8, color: base }); if (q > 0.6) solids.push({ x, z, y0: -20, y1: H(x, z) + q * 0.7, r: q * 0.8 }); }
  if (row && !row.mouth.lights) return { geo: k.done({ crease: 26, ground: false }), solids, buds };
  // what grows in there, out here: close at the mouth, fewer and smaller along the way in
  const grow = (x, z, h, c) => { const y = H(x, z); b.push().translate(x, y - 0.05, z); if (mood === 'caps' || mood === 'drops') lamp(b, r, h, h * r.range(0.34, 0.46), 0.04 + h * 0.035, c, hues); else for (let j = 0; j < 4; j++) { b.push().rotateY(r.next() * 6.28).translate(0, 0, j ? h * 0.12 : 0).rotateX(j ? r.range(0.25, 0.8) : r.range(-0.1, 0.1)); shard(b, r, h * (j ? r.range(0.35, 0.75) : 1), h * 0.09 + 0.03, c, hues); b.pop(); } b.pop(); return y; };
  for (let i = 0; i < 10; i++) { const s = i & 1 ? 1 : -1, x = s * (w0 + r.range(0.3, 1.5)), z = lerp(-1.5, lip + 0.4, i / 9), h = r.range(0.55, 1.35), c = r.chance(0.75) ? 0 : 1; const y = grow(x, z, h, c ? hues.glow2 : hues.glow); buds.push([x, y + h * 0.75, z, 0.10 + h * 0.07, c]); }
  for (let i = 0; i < 12; i++) { const t = i / 11, s = i & 1 ? 1 : -1, x = s * (w0 + 0.2 + t * 1.1 + r.range(0, 0.7)) + Math.sin(t * 3 + site.seed % 7) * t * 1.6, z = -2.5 - t * 17, h = lerp(0.5, 0.2, t) * r.range(0.8, 1.2), c = r.chance(0.8) ? 0 : 1, y = grow(x, z, h, c ? hues.glow2 : hues.glow); buds.push([x, y + h * 0.8, z, 0.11, c]); }
  return { geo: k.done({ crease: 26, ground: false }), solids, buds };
}

const MANY = 26, VS = `attribute vec4 iA, iB; uniform vec3 uA, uB, uUp, uOut, uSkyCol, uHorCol, uSunCol; uniform vec4 uWind, uMist; uniform float uTime, uSig, uFadeIn, uPale; uniform vec2 uTan, uRes; varying vec2 q; varying vec4 c; varying vec4 k;
void main(){
  q = position.xy; vec3 p = (modelMatrix * vec4(iA.xyz, 1.0)).xyz, tint = mix(uA, uB, iB.z); float size = iA.w, h = iB.y, kind = iB.x, day = smoothstep(0.03, 0.4, dot(uSkyCol + uHorCol, vec3(0.2126, 0.7152, 0.0722)) + uSunCol.g * 0.1); vec3 col; float a = 0.0;
  if (kind < 0.5) {                                            // breath
    float s = fract(uTime * 0.026 + h), up = 58.0 * pow(s, 1.12), w = 6.2832 * fract(h * 7.31); vec3 sd = cross(uUp, uOut);
    p += uOut * (4.5 * (1.0 - exp(-s * 9.0))) + uUp * up + (uWind.xyz - uUp * dot(uWind.xyz, uUp)) * ((4.0 + uWind.w * 20.0) * s * s) + sd * (sin(uTime * 0.13 + s * 7.0 + h * 2.0) * 3.4 * s + cos(w) * (0.7 + 2.6 * s)) + uOut * (sin(uTime * 0.11 + s * 5.0) * 2.6 + sin(w) * 2.2) * s; size = mix(1.6, 10.5, pow(s, 0.85));
    a = mix(0.32, 0.58, day) * smoothstep(0.0, mix(0.08, 0.22, day), s) * pow(1.0 - s, 1.15); col = (uSkyCol + uHorCol * 1.1 + uSunCol * 0.2) * mix(1.0, uPale, day) + tint * mix(0.62 * exp(-s * 2.0) + 0.05, 0.3 * exp(-s * 1.2), day);
  } else if (kind < 1.5) { col = tint * ((0.6 + 0.4 * sin(uTime * 1.1 + iB.w)) * mix(1.5, 2.6, day)); size *= 3.2; }      // a small light; they brighten one after another toward the mouth
  else col = tint * mix(0.55, 0.42, day) * (0.92 + 0.08 * sin(uTime * 0.5 + h * 6.0));                  // the glow in the mouth
  float d = length(p), s = max(size, kind > 0.5 && kind < 1.5 ? d * uTan.y / uRes.y * 2.8 : 0.0), fog = exp(-d * (uSig + uMist.x * 0.25) * 0.25) * uFadeIn; ${FACE}
  if (kind < 0.5 || kind > 1.5) fog *= smoothstep(4.0, 18.0, d); else col *= min(1.0, size / s * 1.6);
  c = vec4(col * fog, a * fog); if (kind < 0.5) c.rgb *= a; k = vec4(d, max(0.3, size * 0.6), kind, h); gl_Position = projectionMatrix * viewMatrix * vec4(p + (R * q.x + W * q.y) * s - F * min(0.3, s * 0.3), 1.0);
}`, FS = `precision highp float; precision highp sampler3D; uniform highp sampler2D tScene; uniform sampler3D tNoise; uniform float uTime; varying vec2 q; varying vec4 c; varying vec4 k;
void main(){
  float r = dot(q, q); if (r > 1.0) discard; float D = abs(texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a) * 100.0, soft = clamp((D - k.x) / k.y + 0.75, 0.0, 1.0); if (soft <= 0.0) discard;
  float g; if (k.z < 0.5) { float n = texture(tNoise, vec3(q * 0.05 + k.w * 9.0, uTime * 0.003 + k.w)).r; g = exp(-r * 2.2) * (1.0 - r) * smoothstep(0.34, 0.66, n + 0.1 - r * 0.14); } else if (k.z < 1.5) g = (exp(-r * 5.0) * 0.22 + exp(-r * 38.0)) * (1.0 - r); else g = exp(-r * 3.5) * (1.0 - r);
  gl_FragColor = c * (g * soft);
}`;
let quad = null;
export const snowy = (w) => w.kind === 'land' && w.heat < -0.4;      // all is white there: then the stones are dark, and the breath has to be brighter than a white sky
export function breath(H, stand, hues, lip, white = false, { breath: puffs = true, lamp: glow = true } = {}) {
  const PUFFS = puffs ? MANY : 0, n = PUFFS + stand.buds.length + (glow ? 1 : 0); if (!n) return null; const a = new Float32Array(n * 4), b = new Float32Array(n * 4), F = H.F, p = [0, 0, 0], org = H.mouth, put = (i, x, y, z, s, kind, h, c, t) => { F.out(x, y, z, p); a.set([p[0] - org[0], p[1] - org[1], p[2] - org[2], s], i * 4); b.set([kind, h, c, t], i * 4); }, floor = -0.27 * lip;
  for (let i = 0; i < PUFFS; i++) put(i, 0, floor + 1.8, lip - 0.6, 2, 0, (i * 0.618034) % 1, 0, 0); stand.buds.forEach(([x, y, z, s, c], i) => put(PUFFS + i, x, y, z, s, 1, (i * 0.37) % 1, c, z * 0.42)); if (glow) put(n - 1, 0, floor + 1.7, lip + 0.6, 5.2, 2, 0.4, 0, 0);
  quad ||= new THREE.PlaneGeometry(2, 2); const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const V = (v) => ({ value: new THREE.Vector3(...v) }), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'cave-breath', transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: VS, fragmentShader: FS,
    uniforms: { uA: V(hues.glow), uB: V(hues.glow2), uUp: V(F.U), uOut: V(F.Z.map((v) => -v)), uFadeIn: { value: 0 }, uPale: { value: white ? 1.7 : 1.2 }, uTime: U.uTime, uWind: U.uWind, uSkyCol: U.uSkyCol, uHorCol: U.uHorCol, uSunCol: U.uSunCol, tNoise: U.tNoise, uSig: A.uSigma, uMist: A.uMist, uTan: A.uTan, uRes: A.uRes, tScene: A.tScene } })); m.frustumCulled = false; m.layers.set(LAYER.FX); m.renderOrder = 6; return m;
}
