// A SEEKER NET seeker as a small machine, about 0.6 m tall, made from its exact art: the front of
// its monitor pixel for pixel, a real casing behind it, and whatever it carries modelled as the
// thing itself (objects.js). One skinned mesh, one draw call, plus one for all of its lights.
// Grown from the seekers of Soundings and Low Pass (TheSeekerGame/community-games, MIT OR Apache-2.0).
//
//   const bot = new Bot({ interior: false });  await bot.build(token, { activated, stage });
//   scene.add(bot.root)          origin: the middle of its body; +z is its face; it hangs in the air
//   bot.update(dt, t, state)     every field of state is optional:
//     mood      'neutral' | 'curious' | 'wary' | 'pleased' | 'sleepy' | 'startled'
//     home, alarm 0..1 (Beacon, Signal Mast)   flag  which way a Banner flies, radians about its own up
//     speaking  0..1  how loud the present syllable is       gaze  [x, y] -1..1 where the eyes look (its left, up); null = wander
//     lamp      0..1  how much its useful light is on        aim   [x,y,z] scene direction dishes and ears turn to
//     expo      the picture's exposure (pipe.look.uExp): its lights hold back when the eye is wide open
//     wind      0..1   storm 0..1 (Tesla Coil)   sun [x,y,z] scene direction   lag [x,y,z] what floats trails behind by this, in its own frame
//   bot.setLook(look)  bot.setInterior(bool)  bot.setTint([r,g,b])  bot.dissolve = 0..1  bot.light -> { pos, color, radius, power }  bot.dispose()
import * as THREE from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { lit, cast, U, LAYER, FOGU, NOISE_GLSL } from '../gfx/materials.js';
import { hex, toLab, fromLab, mix } from '../core/color.js';
import { Rng } from '../core/hash.js';
import { clamp, damp, TAU } from '../core/math.js';
import * as Art from './art.js';
import { outline, shell, relief, pack } from './voxel.js';
import { OBJECTS, HEADS, FLANKS, BACKS, BONE, CH } from './objects.js';

export const VOX = 0.0172;                                     // meters in one art pixel
const SPRITES = 16, C54 = Art.CELL;
// the collection's colours, a little closer to how painted plastic looks in real light
const painted = new Map();
export const paint = (h) => { let c = painted.get(h); if (!c) { const q = toLab(hex(h)); painted.set(h, c = fromLab([0.055 + q[0] * 0.825, q[1] * 0.98, q[2] * 0.98])); } return c; };
const rgbHex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

// how a face is held: upper lid, lower lid, slant of the upper lid, curve of the lower, height, width, one eye larger, brightness, head tilt
const MOOD = {
  neutral: [0, 0, 0, 0, 1, 1, 0, 1, 0], curious: [0, 0, 0, 0, 1.06, 1, 0.2, 1.08, 0.1], wary: [0.3, 0.1, 0.4, 0, 0.92, 1, 0, 0.95, -0.03],
  pleased: [0, 0.6, 0, 1, 1.05, 1.05, 0, 1.15, 0.05], sleepy: [0.5, 0, -0.12, 0, 0.85, 1, 0, 0.5, -0.05], startled: [0, 0, 0, 0, 1.3, 1.14, 0, 1.4, 0],
};

const PARS = /* glsl */`varying vec3 vScr;`;
const PARS_V = /* glsl */`${PARS} uniform vec4 uArt;`;
const VERT = /* glsl */`
  vScr = vec3(uArt.x + position.x * uArt.z, uArt.y - position.y * uArt.z, floor(vMat.y * 8.0 + 0.5)); vMat.y = 0.0;
  if (vScr.z == 5.0) { float a = vMat.x; transformed += vec3(0.1 * a * a, 0.35 * sin(uTime * 2.0 - a * 3.0) * a, sin(uTime * 3.1 - a * 4.4) * a) * (0.018 + 0.035 * uArt.w); vMat.x = 0.0; }`;
const PARS_F = /* glsl */`${PARS}
uniform sampler2D tFace; uniform vec4 uEyeL, uEyeR, uGaze, uLid, uSize, uVoice, uScrRect; uniform vec3 uPhos, uScrP, uScrN, uScrL; uniform float uCh[9]; uniform float uAwake; uniform vec2 uDots;
vec4 dot54(vec2 p){ ivec2 i = ivec2(floor(p)); if (i.x < 0 || i.y < 0 || i.x > 53 || i.y > 53) return vec4(0.0); return texelFetch(tFace, i, 0); }
vec4 side54(vec2 p){ ivec2 i = ivec2(floor(p)); if (i.x < 0 || i.y < 0 || i.x > 53 || i.y > 53) return vec4(0.0); return texelFetch(tFace, i + ivec2(0, 54), 0); }
// where on the resting picture a point of the living screen looks; z = 0 behind a lid
vec3 faceAt(vec2 p){
  vec2 g = p - uGaze.xy; bool r = g.x > uEyeL.w; vec4 e = r ? uEyeR : uEyeL; float s = r ? 1.0 : -1.0;
  vec2 d = (g - e.xy) / vec2(uSize.x, r ? uSize.z : uSize.y); float ay = d.y / max(e.z, 0.5), ax = clamp(d.x / max(uEyeR.w, 0.5), -1.2, 1.2), on = 1.0;
  if (ay < -1.05 + 2.0 * uLid.x - uLid.z * s * ax * -1.0 && uLid.x + abs(uLid.z) > 0.01) on = 0.0;
  if (uLid.y > 0.01 && ay > 1.05 - 2.0 * uLid.y * (1.0 - uLid.w * 0.75 * ax * ax)) on = 0.0;
  return vec3(e.xy + d, on);
}`;
const FRAG = /* glsl */`
  float ch = floor(vScr.z + 0.5); vec3 scrE = vec3(0.0);
  if (ch > 7.5) {
    vec2 p0 = vScr.xy, fw = fwidth(p0); p0.x += (hash12(vec2(floor(p0.y), floor(uTime * 14.0))) - 0.5) * uVoice.w * 5.0;
    vec2 p = (floor(p0 * 2.0) + 0.5) * 0.5; vec3 f = faceAt(p); vec4 px = dot54(f.xy) * f.z, sd = side54(vScr.xy), hl = side54(f.xy);
    vec2 r = (vScr.xy - uScrRect.xy) / uScrRect.zw; float vg = 1.0 - 0.55 * dot(r, r);
    float line = mix(1.0, 0.78 + 0.22 * step(0.5, fract(p0.y * 1.0)), smoothstep(0.55, 0.2, fw.y)), roll = smoothstep(0.0, 0.12, fract(r.y * 0.35 - uTime * 0.11)) * smoothstep(0.34, 0.12, fract(r.y * 0.35 - uTime * 0.11));
    float pw = uSize.w * (1.0 + 0.35 * uVoice.x);
    scrE = px.rgb * px.a * pw * line * (0.92 + 0.16 * roll);
    scrE += uPhos * uAwake * vg * (0.0035 + 0.006 * roll + hl.g * f.z * 0.1 * pw) * line;
    vec2 m = abs(p0 - uDots); if (uVoice.y > 0.02 && m.y < 0.5) scrE += uPhos * uVoice.y * uSize.w * 0.42 * line * smoothstep(1.4 + 3.2 * uVoice.x, 0.4 + 3.0 * uVoice.x, m.x);   // its voice: one short line under the eyes
    alb = mix(vec3(0.0055, 0.0065, 0.008), vec3(0.42, 0.45, 0.46), sd.r * 0.42); gloss = 0.92; ao *= 0.22 + 0.13 * vg; glow = 0.0;
  } else if (ch > 0.5) glow *= uCh[int(ch)];`;
const OUT = /* glsl */`
  if (ch > 7.5) col += scrE; else { vec3 l = uScrP - vP; float r2 = dot(l, l); l *= inversesqrt(r2 + 1e-6); col += alb * uScrL * (max(0.0, dot(N, l) * 0.8 + 0.2) * max(0.0, 0.15 - dot(l, uScrN)) / (1.0 + r2 * 70.0)) * ao; }`;

// Its shadow: the map's texels are larger than its parts, so it is cast from a little further down the light and never falls on itself.
const SHV = /* glsl */`#include <common>
#include <skinning_pars_vertex>
uniform vec3 uSunDir;
void main(){ vec3 transformed = position;
#include <skinbase_vertex>
#include <skinning_vertex>
gl_Position = projectionMatrix * viewMatrix * vec4((modelMatrix * vec4(transformed, 1.0)).xyz - uSunDir * 0.4, 1.0); }`;
let shadowMat = null; const casting = () => (shadowMat ||= new THREE.ShaderMaterial({ name: 'seeker-shadow', uniforms: { uSunDir: U.uSunDir }, vertexShader: SHV, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', colorWrite: false, side: THREE.DoubleSide }));

// every small light of one seeker in one draw: halos, rings, arcs, beams
const FXV = /* glsl */`attribute float aI; uniform vec4 uA[${SPRITES}], uB[${SPRITES}], uC[${SPRITES}]; varying vec2 vQ; varying vec4 vC; varying vec3 vP; varying float vW;
void main(){ int i = int(aI + 0.5); vec4 A = uA[i], B = uB[i]; vC = uC[i]; vQ = position.xy; vW = B.w; vec3 p = A.xyz, up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (A.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vP = vec3(0.0); return; }
  if (vC.w < 0.5) { vec3 F = normalize(p), R = normalize(cross(up, F)); float l = length(p), k = 1.0 - min(0.4, l * 0.35) / l; p = p * k + (R * vQ.x + cross(F, R) * vQ.y) * A.w * k; }   // drawn nearer, the same size: its own body does not cut it
  else if (vC.w < 1.5) { vec3 n = normalize(B.xyz), e = normalize(cross(abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), n)); p += (e * vQ.x + cross(n, e) * vQ.y) * A.w; }
  else { float s = vQ.y * 0.5 + 0.5; vec3 q = p + B.xyz * s, S = normalize(cross(B.xyz, q)); p = q + S * vQ.x * (vC.w < 2.5 ? A.w : mix(A.w, A.w * B.w, s)); }
  vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const FXF = /* glsl */`precision highp float; ${NOISE_GLSL} varying vec2 vQ; varying vec4 vC; varying vec3 vP; varying float vW; uniform float uTime, uFogged, uFogSigma;
void main(){ float r2 = dot(vQ, vQ), a;
  if (vC.w < 0.5) a = (exp(-r2 * 5.0) - 0.0067) * step(r2, 1.0);
  else if (vC.w < 1.5) { float r = sqrt(r2), w = 0.05 + 0.16 * (1.0 - vW); a = vW <= 0.0 ? exp(-r2 * 4.0) * max(0.0, 1.0 - r2) : exp(-pow((r - 0.8) / w, 2.0)) * step(r, 1.0) + 0.25 * exp(-r2 * 5.0) * (1.0 - vW); }
  else if (vC.w < 2.5) { float s = vQ.y * 0.5 + 0.5, t = floor(uTime * 22.0), e = 4.0 * s * (1.0 - s), x = 0.0; for (int i = 0; i < 3; i++) { float f = 4.0 * exp2(float(i)), k = s * f + t * 7.3 + vW * 31.0; x += mix(hash12(vec2(floor(k), t)), hash12(vec2(floor(k) + 1.0, t)), fract(k)) * exp2(-float(i)) - 0.5 * exp2(-float(i)); } float d = abs(vQ.x - x * 0.9 * e); a = (exp(-d * 26.0) + 0.16 * exp(-d * 5.0)) * step(0.35, hash12(vec2(t, vW))); }
  else { float s = vQ.y * 0.5 + 0.5; a = pow(max(0.0, 1.0 - vQ.x * vQ.x), 2.4) * pow(1.0 - s, 1.7) * smoothstep(0.0, 0.03, s); }
  a *= mix(1.0, exp(-length(vP) * uFogSigma), uFogged); gl_FragColor = vec4(vC.rgb * a, 0.0); }`;
let quads = null;
function quadGeo() {
  if (quads) return quads; const p = [], q = [], idx = []; for (let i = 0; i < SPRITES; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, 0); q.push(i); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  quads = new THREE.BufferGeometry(); quads.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); quads.setAttribute('aI', new THREE.Float32BufferAttribute(q, 1)); quads.setIndex(idx); return quads;
}

// ---- from pixels to a body. Returns geometry and all that must be known to move it. The same for every look.
const models = new Map();
export async function modelOf(token) {
  if (models.has(token)) return models.get(token);
  const bytes = await Art.cell(token), m = makeModel(token, Art.decode(token, bytes, { activated: true }), Art.info(token));
  models.set(token, m); if (models.size > 24) models.delete(models.keys().next().value); return m;   // kept to come back quickly; the GPU's copy goes with the bot
}
export function makeModel(token, px, info) {
  for (const q of px) if (q) q.hex = rgbHex(q.color);
  const { base: geo, shift: [dx, dy], colorway: W, traits: T } = info, rng = new Rng(token, 'model'), Wb = geo.wb, Hl = geo.hl, D = Math.round(Wb * 1.35) + 2, zf = D / 2;
  const at = (x, y) => (x < 0 || y < 0 || x >= C54 || y >= C54 ? null : px[y * C54 + x]), cls = (x, y) => (x - dx < 0 || y - dy < 0 || x - dx >= C54 || y - dy >= C54 ? '.' : geo.mask[(y - dy) * C54 + x - dx]);
  const isF = (x, y) => { const q = at(x, y); return !!q && (q.part === 5 || (q.part === 2 && cls(x, y) === 'f' && q.hex !== '#48557e')); };
  let x0 = 99, x1 = -1, y0 = 99, y1 = -1, sx0 = 99, sx1 = -1, sy0 = 99, sy1 = -1; const scr = new Uint8Array(C54 * C54), todo = [];
  for (let y = 0; y < C54; y++) for (let x = 0; x < C54; x++) if (isF(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (at(x, y).screen || at(x, y).part === 5) { scr[y * C54 + x] = 1; todo.push([x, y]); } }
  while (todo.length) { const [x, y] = todo.pop(); for (const [a, c] of [[x + 1, y], [x - 1, y], [x, y - 1], [x, y + 1]]) if (isF(a, c) && !scr[c * C54 + a] && at(a, c).hex === '#ffffff') { scr[c * C54 + a] = 1; todo.push([a, c]); } }   // the glare is on the glass
  for (let y = 0; y < C54; y++) for (let x = 0; x < C54; x++) if (scr[y * C54 + x]) { sx0 = Math.min(sx0, x); sx1 = Math.max(sx1, x); sy0 = Math.min(sy0, y); sy1 = Math.max(sy1, y); }
  const cx = (x0 + (T.Base === 'Side Car' ? x1 - 8 : x1) + 1) / 2, cy = (y0 + y1 + 1) / 2, top = cy - y0, bot = cy - y1 - 1, X = (x) => x - cx, Y = (y) => cy - y;
  const C = paint, k = { C, T: C(W.T), B: C(W.B), D: C(W.D), S: C(W.S), P: C(W.P), X: C(W.X) }, dark = mix(k.D, C('#0b0f16'), 0.45), rub = C('#1a1c20'), b = new Mesher(), pivots = Array.from({ length: 8 }, () => [0, 0, 0]), spots = {};
  b.setBone(BONE.BODY); b.scale(VOX);

  // the front, pixel by pixel, each at its own height
  const role = {}; for (const r of ['T', 'S', 'D', 'B', 'P', 'X']) role[W[r]] = r; const hood = T.Base === 'Hood', tier = T.Base === 'Twin Tier', glass = new Set(['#3a7581', '#82b7b4']);
  const near = (x, y, f) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => isF(x + a, y + c) && f(x + a, y + c)), ring = (x, y) => glass.has(at(x, y).hex) && !scr[y * C54 + x] && x >= sx0 - 3 && x <= sx1 + 3 && y >= sy0 - 3 && y <= sy1 + 3;
  const cell = (i, j) => {
    const x = i, y = C54 - 1 - j; if (!isF(x, y)) return null; const q = at(x, y), h0 = q.hex, r = role[h0]; let h = 0, c = C(h0), m = { gloss: 0.3 }, rel = y - y0;
    if (scr[y * C54 + x]) return { skip: true, h: -1, key: 's', c };
    if (ring(x, y)) { h = -0.45; m = { gloss: 0.6 }; } else if (h0 === '#000000') { h = near(x, y, ring) ? -0.12 : -0.8; c = near(x, y, ring) ? dark : C('#07090d'); m = {}; }
    else if (h0 === '#ffffff') { h = 0.25; c = C('#eaf2f4'); m = { glow: 0.55, sway: CH.GLYPH }; } else if (r === 'X') { h = 0.4; m = { gloss: 0.5, glow: 1.1, sway: CH.SIGN }; } else if (h0 === '#d5f8fc') { h = 0.7; m = { gloss: 0.6 }; }
    else if (h0 === '#8ea6db') { c = k.B; } else if (r === 'P' && T.Base === 'Brackets') h = 1; else if (r === 'P' && T.Base === 'Radio') h = 0.35;
    if (hood && rel < 4) h += 3.2; else if (hood && h0 === '#000000') h = -0.3; if (tier && rel > 16) h += 1.8; if (T.Base === 'Codex Header' && rel < 4) h += 0.45;
    return { c, h, key: `${h0}${m.glow || 0}`, mat: m };
  };
  b.push().translate(-cx, cy - C54, 0); relief(b, cell, C54, C54, zf);
  const O = outline((i, j) => isF(i, C54 - 1 - j), C54, C54); for (const t of O.fill) b.tri(...t.map((p) => [p[0], p[1], zf - 0.02]), { color: k.B, mat: { gloss: 0.3 } });
  shell(b, O.pts, zf, D, { side: k.B, lid: k.T, under: k.D, dark }); b.pop();
  { const ux0 = X(sx0) - 0.6, ux1 = X(sx1 + 1) + 0.6, uy0 = Y(sy1 + 1) - 0.6, uy1 = Y(sy0) + 0.6, n = 6, rows = []; for (let j = 0; j <= n; j++) { const r = []; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / n * 2 - 1; r.push([(ux0 + ux1) / 2 + u * (ux1 - ux0) / 2, (uy0 + uy1) / 2 + v * (uy1 - uy0) / 2, zf - 1.05 + 0.75 * (1 - u * u) * (1 - v * v)]); } rows.push(r); } b.grid(rows, { color: [0.01, 0.01, 0.012], mat: (u, v) => ({ sway: CH.SCREEN, gloss: 0.9, ao: 0.75 + 0.25 * Math.min(1, 6 * Math.min(u, 1 - u, v, 1 - v)) }) }); }

  // behind it: the tube's housing, vents, screws, sockets, feet, a cable for a tail
  const scx = (X(sx0) + X(sx1 + 1)) / 2, scy = (Y(sy0) + Y(sy1 + 1)) / 2, hw = (sx1 - sx0 + 5) / 2, hh = Math.min((sy1 - sy0 + 4) / 2, top - scy - 1.6, scy - bot - 1.6), Dn = Math.round(D * 0.5), back = mix(k.B, dark, 0.42), zb = -D / 2;
  const sect = (s, z, bev = 1.6) => { const w = hw * s, h = hh * s, e = bev * s; return [[w, -h + e], [w, h - e], [w - e, h], [-w + e, h], [-w, h - e], [-w, -h + e], [-w + e, -h], [w - e, -h]].map(([a, c]) => [a + scx, c + scy, z]); };
  b.paint(back, { gloss: 0.25 }).grid([sect(0.6, zb - Dn - 0.5), sect(0.68, zb - Dn), sect(0.78, zb - Dn * 0.62), sect(0.8, zb - Dn * 0.6), sect(1, zb - 0.6), sect(1.03, zb + 0.6)], { wrap: true, color: (u, v, p) => (p[1] > scy + hh * 0.7 ? mix(back, k.T, 0.3) : back), mat: (u, v, p) => ({ gloss: 0.25, ao: p[1] < scy - hh * 0.5 ? 0.6 : 0.62 + 0.38 * clamp((zb - p[2]) / 3, 0, 1) }) });
  { const s = sect(0.6, zb - Dn - 0.5); for (let i = 1; i < 7; i++) b.tri(s[0], s[i + 1], s[i], { color: mix(back, dark, 0.4), mat: { gloss: 0.2 } }); }
  const slot = { color: C('#0a0c11'), mat: { ao: 0.5 } }, hwAt = (z) => 1 - (zb - z) / Dn * 0.26;
  for (let i = 0; i < 4; i++) { const z = zb - 1.4 - i * 1.05; if (z < zb - Dn * 0.56) break; const s = hwAt(z), w = hw * s - 2.4, y = scy + hh * s + 0.03; b.quad([scx - w, y, z], [scx + w, y, z], [scx + w, y, z - 0.5], [scx - w, y, z - 0.5], slot); for (const q of [-1, 1]) { const xx = scx + q * (hw * s + 0.04), h = hh * s - 2, P = [[xx, scy - h, z - 0.5], [xx, scy + h, z - 0.5], [xx, scy + h, z], [xx, scy - h, z]]; b.quad(...(q > 0 ? P : P.reverse()), slot); } }
  let lx0 = 99, lx1 = -99; for (let x = x0; x <= x1; x++) if (isF(x, y0)) { lx0 = Math.min(lx0, X(x)); lx1 = Math.max(lx1, X(x + 1)); }
  for (let x = lx0 + 2; x < lx1 - 2.5; x += 1.6) b.quad([x, top + 0.47, zb + 4.6], [x + 0.7, top + 0.47, zb + 4.6], [x + 0.7, top + 0.44, zb + 1.8], [x, top + 0.44, zb + 1.8], slot);
  { let ya = 99, yb = -99; for (let y = y0; y <= y1; y++) if (isF(x0, y) && isF(x1, y)) { ya = Math.min(ya, Y(y + 1)); yb = Math.max(yb, Y(y)); } const h = Math.min(4.2, (yb - ya) / 2 - 1.5), m = Math.min((ya + yb) / 2 + 2, yb - h - 1); if (h > 1.5 && T.Base !== 'Brackets') for (const [xx, s] of [[X(x0) - 0.44, -1], [X(x1 + 1) + 0.44, 1]]) for (let i = 0; i < 3; i++) { const z = zb + 2.6 + i * 1.3, P = [[xx, m - h, z], [xx, m + h, z], [xx, m + h, z + 0.6], [xx, m - h, z + 0.6]]; b.quad(...(s > 0 ? P : P.reverse()), slot); } }
  const zr = zb - Dn - 0.52, plate = (x, y, w, h, c, m) => b.quad([scx + x + w, scy + y, zr], [scx + x, scy + y, zr], [scx + x, scy + y + h, zr], [scx + x + w, scy + y + h, zr], { color: c, mat: m });
  plate(-1, 0.2, 3.4, 1.8, C('#d3d39c'), {}); plate(-0.6, 0.9, 2.2, 0.35, C('#30446c'), {}); plate(-3.4, 0.4, 1.5, 1.5, slot.color, { ao: 0.5 }); plate(-3.4, -2.2, 1.5, 1.5, slot.color, { ao: 0.5 }); plate(0.2, -2, 0.9, 0.9, k.X, { glow: 1.1, sway: CH.SIGN });
  for (const s of [-1, 1]) for (const z of [zb + 2, zf - 3]) b.push().translate(s < 0 ? X(x0) + 4 : -X(x0) - 4, bot - 1.1, z).paint(rub, {}).box(2.6, 1, 2, { bevel: 0.25 }).pop();
  b.push().translate(0, bot - 0.3, 0).paint(dark, { gloss: 0.4, ao: 0.7 }).lathe([[3.4, -1.5], [4.7, -1.3], [5.3, 0]], { sides: 14 }).paint(C('#d5f8fc'), { glow: 0.9, sway: 0.87 }).lathe([[0, -1.1], [2.4, -1.15], [3.4, -1.5]], { sides: 14 }).pop();
  b.setBone(BONE.TAIL); pivots[BONE.TAIL] = [scx + hw * 0.3, scy - hh * 0.35, zr]; { const [px_, py_, pz_] = pivots[BONE.TAIL], pts = [[0, 0, 0.6], [0.1, -0.2, -1.8], [0.5, -2, -3.4], [1.1, -5, -3.4], [1.2, -7.4, -2.3], [0.7, -9, -2.7]].map((p) => [p[0] + px_, p[1] + py_, p[2] + pz_]); b.paint(rub, { gloss: 0.3 }).tube(pts, 0.42, { sides: 6 }); b.push().translate(pts[5][0], pts[5][1] - 1.9, pts[5][2]).paint(rub, { gloss: 0.3 }).box(1.5, 2, 1.1, { bevel: 0.35 }).paint(C('#b9a87b'), { gloss: 0.6 }).box(0.3, 0.9, 0.5, { y: -0.8 }).pop(); }

  // what it carries, each where the art has it
  const group = [[], [], [], [], []]; for (let y = 0; y < C54; y++) for (let x = 0; x < C54; x++) { const q = at(x, y); if (q && q.part !== 2 && q.part < 5) group[q.part].push([x, y]); }
  const span = (l) => l.reduce((a, [x, y]) => [Math.min(a[0], x), Math.max(a[1], x + 1), Math.min(a[2], y), Math.max(a[3], y + 1)], [99, -99, 99, -99]), v3 = new THREE.Vector3();
  const local = (p) => { v3.set(...p).applyMatrix4(b.m); return [v3.x / VOX, v3.y / VOX, v3.z / VOX]; };
  const kit = (bone, o = {}) => ({ ...k, side: 1, bone, spin: (p) => { b.setBone(BONE.SPIN); pivots[BONE.SPIN] = local(p); }, spot: (n, p) => { spots[o.name ? n + o.name : n] = { bone: b.curBone, p: local(p) }; }, ...o });
  let high = top;
  if (T.Head && HEADS[T.Head]) { const s = span(group[4]), x = clamp((s[0] + s[1]) / 2 + Wb / 2 - cx, lx0 + 5, Math.max(lx0 + 5, lx1 - 5)); pivots[BONE.HEAD] = pivots[BONE.SPIN] = [x, top + 0.4, 0]; b.setBone(BONE.HEAD); b.push().translate(x, top + 0.4, 0); HEADS[T.Head](b, kit(BONE.HEAD)); b.pop(); high = top + s[3] - s[2]; }
  if (T.Flank && FLANKS[T.Flank]) for (const side of FLANKS[T.Flank].sides) {
    const l = group[3].filter(([x]) => (side < 0 ? x < cx - Wb / 2 : x >= cx - Wb / 2)); if (!l.length) continue; const s = span(l), y = clamp(cy - ((s[2] + s[3]) / 2 + Hl / 2), bot + 5, top - 6); let ex = 0; for (let yy = Math.floor(cy - y) - 1; yy <= cy - y + 1; yy++) for (let x = 0; x < C54; x++) if (isF(x, yy)) ex = side < 0 ? Math.min(ex, X(x)) : Math.max(ex, X(x + 1));
    const bone = side < 0 ? BONE.LEFT : BONE.RIGHT; pivots[bone] = [ex + side * 0.4, y, 0]; b.setBone(bone); b.push().translate(ex + side * 0.4, y, 0); FLANKS[T.Flank].make(b, kit(bone, { side, name: side < 0 ? 'L' : 'R' })); b.pop();
  }
  if (T.Back && BACKS[T.Back]) { const s = span(group[1]), x = clamp((s[0] + s[1]) / 2 + Wb - cx, X(x0) + 4, -X(x0) - 4); pivots[BONE.BACK] = [x, top, zb - 2.2]; b.setBone(BONE.BACK); b.push().translate(x, top, zb - 2.2); BACKS[T.Back](b, kit(BONE.BACK)); b.pop(); high = Math.max(high, top + 12); }
  const ob = OBJECTS[T['Floating Object']]; let low = bot;
  if (ob) { const s = span(group[0]), f = group[0].filter(([, y]) => y >= s[3] - 2), g = span(f), x = clamp((g[0] + g[1]) / 2 - cx, -6, 6), z = zf + 3 + ob.d / 2, y = bot - 3.4 - ob.h; pivots[BONE.OBJECT] = [x, y + ob.h / 2, z]; b.setBone(BONE.OBJECT); b.push().translate(x, y, z); ob.make(b, kit(BONE.OBJECT)); b.pop(); low = y; spots.object = { bone: BONE.OBJECT, p: [x, y - 0.6, z], w: ob.w, d: ob.d }; }
  spots.screen = { bone: 0, p: [scx, scy, zf + 0.6] }; spots.hover = { bone: 0, p: [0, bot - 2, 0] };

  // the face at rest: where its eyes are, and its lit pixels
  const eyes = []; for (let y = 0; y < C54; y++) for (let x = 0; x < C54; x++) if (at(x, y)?.part === 5) eyes.push([x, y]);
  const cols = [...new Set(eyes.map((e) => e[0]))].sort((a, c) => a - c), gaps = []; cols.forEach((c, i) => { if (i && c - cols[i - 1] > 1) gaps.push((c + cols[i - 1] + 1) / 2); });
  const E = span(eyes.length ? eyes : [[sx0, sy0]]), split = gaps.length === 1 && Math.abs(gaps[0] - (E[0] + E[1]) / 2) < 2.1 ? gaps[0] : null, part = (l) => { const s = span(l); return [(s[0] + s[1]) / 2, (s[2] + s[3]) / 2, (s[3] - s[2]) / 2, (s[1] - s[0]) / 2]; };
  const L = part(split ? eyes.filter((e) => e[0] < split) : eyes.length ? eyes : [[26, 26]]), R = split ? part(eyes.filter((e) => e[0] >= split)) : L;
  const geometry = pack(b), size = { top: high * VOX, bottom: low * VOX, width: (x1 - x0 + 1) * VOX, depth: (D + Dn) * VOX, body: [bot * VOX, top * VOX] };
  return { token, geometry, pivots, spots, size, triangles: b.triangles, art: [cx, cy], screen: [sx0, sy0, sx1 + 1, sy1 + 1], scr, eyes: { L, R, split }, traits: T, colorway: W, seed: rng.next(), zf };
}

// lit pixels above, what is on the glass below: glare in r, a soft glow round the lit pixels in g
function faceTexture(px, scr, tex) {
  const d = tex ? tex.image.data : new Uint8Array(C54 * C54 * 2 * 4), on = new Float32Array(C54 * C54); d.fill(0); const sum = [0, 0, 0, 0];
  for (let i = 0; i < C54 * C54; i++) { const q = px[i]; if (!q) continue; if (q.part === 5) { const c = hex(rgbHex(q.color)); on[i] = Math.max(...c); d.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], i * 4); sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; sum[3]++; } else if (scr[i] && !q.screen) d[(i + C54 * C54) * 4] = 255; }
  for (let y = 0; y < C54; y++) for (let x = 0; x < C54; x++) { let s = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = x + i, c = y + j; if (a >= 0 && c >= 0 && a < C54 && c < C54) s += on[c * C54 + a] * Math.exp(-(i * i + j * j) / 6); } d[((y + C54) * C54 + x) * 4 + 1] = Math.min(255, s * 40); }
  if (!tex) { tex = new THREE.DataTexture(d, C54, C54 * 2, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; } tex.needsUpdate = true; const n = Math.max(1, sum[3]); tex.userData = { mean: [sum[0] / n, sum[1] / n, sum[2] / n], n: sum[3] }; return tex;
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), V4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }), V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const expoGuess = () => { const c = U.uSkyCol.value; return 2.7 - 1.7 * clamp((c.x * 0.2 + c.y * 0.7 + c.z * 0.1 - 0.03) / 0.3, 0, 1); };   // about what gfx/air.js would set
export class Bot {
  constructor({ interior = false, shadow = true } = {}) {
    this.interior = interior; this.shadow = shadow; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.token = 0; this.look = { activated: false, stage: 1 }; this.mesh = null;
    this.u = { uTint: V3(1, 1, 1), uGlow: { value: 1 }, uDissolve: { value: 1 }, tFace: { value: null }, uArt: V4(), uEyeL: V4(), uEyeR: V4(), uGaze: V4(), uLid: V4(), uSize: V4(1, 1, 1, 1), uVoice: V4(), uScrRect: V4(), uPhos: V3(), uScrP: V3(), uScrN: V3(), uScrL: V3(), uCh: { value: new Float32Array(9).fill(1) }, uAwake: { value: 1 }, uDots: { value: new THREE.Vector2() } };
    const extra = { parsV: PARS_V, vert: VERT, parsF: PARS_F, frag: FRAG, out: OUT }; this.mats = [lit({ name: 'seeker', extra, uniforms: this.u }), lit({ name: 'seeker-aboard', interior: true, extra, uniforms: this.u })]; for (const m of this.mats) m.userData.shadow = casting;
    const arr = () => ({ value: Array.from({ length: SPRITES }, () => new THREE.Vector4()) }); this.f = { uA: arr(), uB: arr(), uC: arr(), uTime: U.uTime, uFogged: { value: interior ? 0 : 1 }, uFogSigma: FOGU.uFogSigma };
    this.fx = new THREE.Mesh(quadGeo(), new THREE.ShaderMaterial({ name: 'seeker-lights', uniforms: this.f, vertexShader: FXV, fragmentShader: FXF, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation })); this.fx.frustumCulled = false; this.fx.layers.set(LAYER.FX); this.fx.renderOrder = 4; this.fx.matrixAutoUpdate = false; this.root.add(this.fx);
    this.m = MOOD.neutral.slice(); this.gaze = [0, 0]; this.want = [0, 0]; this.open = 1; this.talk = 0; this.tint = [1, 1, 1]; this.light = { pos: [0, 0, 0], color: [0, 0, 0], radius: 0, power: 0 }; this.beam = { pos: [0, 0, 0], dir: [0, 0, 1], on: 0 }; this.lamp = 0; this.spinV = 0.6; this.spinA = 0; this.aimA = 0; this.next = { blink: 2, look: 1, arc: 0 }; this.blinkT = 9; this.mood = 'neutral'; this.state = {};
  }
  get dissolve() { return this.u.uDissolve.value; } set dissolve(v) { this.u.uDissolve.value = v >= 1 ? 1 : v; }
  setInterior(v) { this.interior = v; this.f.uFogged.value = v ? 0 : 1; if (this.mesh) { this.mesh.material = this.mats[v ? 1 : 0]; cast(this.mesh, this.shadow && !v); } }
  setTint(c) { this.tint = c; this._tone(); }

  async build(token, look = this.look) {
    this.token = token; await Art.loadMeta(); const [m, bytes] = await Promise.all([modelOf(token), Art.cell(token)]); if (this.token !== token || this.dead) return false;
    this.model = m; this.bytes = bytes; this.traits = m.traits; this.r = new Rng(token, 'life'); this.phase = m.seed * 60;
    if (this.mesh) { this.body.remove(this.mesh); cast(this.mesh, false); this.mesh.skeleton.dispose(); }
    const mesh = this.mesh = new THREE.SkinnedMesh(m.geometry, this.mats[this.interior ? 1 : 0]), bones = this.bones = m.pivots.map((p) => { const o = new THREE.Bone(); o.position.set(p[0] * VOX, p[1] * VOX, p[2] * VOX); return o; });
    bones[BONE.SPIN].position.sub(bones[BONE.HEAD].position); this.rest = bones.map((o) => o.position.clone()); bones.forEach((o, i) => { if (i === BONE.SPIN) bones[BONE.HEAD].add(o); else mesh.add(o); });
    mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.boundingSphere = m.geometry.boundingSphere.clone(); mesh.boundingSphere.radius += 0.08; mesh.boundingBox = m.geometry.boundingBox; this.body.add(mesh); cast(mesh, this.shadow && !this.interior);
    this.spots = Object.entries(m.spots).map(([name, s]) => { const p = new THREE.Vector3(...s.p).multiplyScalar(VOX); const pv = m.pivots[s.bone]; p.sub(_v.set(pv[0] * VOX, pv[1] * VOX, pv[2] * VOX)); return { ...s, name, p, w: new THREE.Vector3() }; }); this.spot = Object.fromEntries(this.spots.map((s) => [s.name, s]));
    const u = this.u, [sx0, sy0, sx1, sy1] = m.screen, { L, R, split } = m.eyes; u.uArt.value.set(m.art[0], m.art[1], 1 / VOX, 0); u.uScrRect.value.set((sx0 + sx1) / 2, (sy0 + sy1) / 2, (sx1 - sx0) / 2, (sy1 - sy0) / 2);
    this.eyeAt = { L, R, split: split ?? 99 }; this.setLook(look); return true;
  }
  setLook(look) {
    this.look = { activated: !!look.activated, stage: look.stage || (look.activated ? 6 : 1), charge: look.charge }; if (!this.bytes) return;
    const u = this.u, m = this.model, px = Art.decode(this.token, this.bytes, this.look), tex = u.tFace.value = faceTexture(px, m.scr, u.tFace.value), on = this.look.activated;
    if (on) { const { L, R, split } = this.eyeAt; u.uEyeL.value.set(L[0], L[1], L[2], split); u.uEyeR.value.set(R[0], R[1], R[2], Math.max(L[3], R[3])); u.uDots.value.set(Math.round((L[0] + R[0]) / 2) + 0.5, m.screen[3] - 1.5); }
    else { let a = 99, b = -99, c = 99, d = -99; px.forEach((q, i) => { if (q?.part === 5) { const x = i % C54, y = (i / C54) | 0; a = Math.min(a, x); b = Math.max(b, x + 1); c = Math.min(c, y); d = Math.max(d, y + 1); } }); if (b < 0) { a = b = m.screen[0] + 6; c = d = m.screen[1] + 6; } u.uEyeL.value.set((a + b) / 2, (c + d) / 2, (d - c) / 2, 99); u.uEyeR.value.copy(u.uEyeL.value); u.uEyeR.value.w = (b - a) / 2; u.uDots.value.set(Math.round((a + b) / 2) + 0.5, m.screen[3] - 1.5); }
    const e = tex.userData.mean, p = mix(tex.userData.n ? e : [0.2, 0.3, 0.3], hex('#82b7b4'), 0.45); u.uPhos.value.set(...p); this.phos = p; this._tone();
  }
  _tone() { const k = Art.ready() ? 0.2 + 0.8 * Art.shadeOf(this.look) : 1; this.u.uTint.value.set(this.tint[0] * k, this.tint[1] * k, this.tint[2] * k); }

  update(dt, t, s = this.state) {
    if (!this.mesh) return; this.state = s; const u = this.u, m = this.m, r = this.r, on = this.look.activated, ex = this.ex = Math.pow(Math.max(0.5, s.expo || expoGuess()), -0.8), life = on ? 1 : 0.25 + 0.11 * this.look.stage, B = this.bones, R0 = this.rest, ph = this.phase, wind = s.wind || 0, mood = MOOD[s.mood] ? s.mood : 'neutral';
    if (mood !== this.mood) { if (mood === 'startled') u.uVoice.value.w = 0.6; this.mood = mood; this.next.blink = Math.min(this.next.blink, mood === 'startled' ? 1.2 : 0.05); }
    const tgt = MOOD[mood], rate = mood === 'startled' ? 22 : mood === 'sleepy' ? 1.6 : 6; for (let i = 0; i < 9; i++) m[i] = damp(m[i], tgt[i], rate, dt);
    // blinks, and a gaze that rests on something or wanders
    this.next.blink -= dt; this.blinkT += dt; if (this.next.blink < 0) { this.blinkT = 0; this.next.blink = r.chance(0.16) ? 0.28 : r.range(2.6, 6.5) * (mood === 'sleepy' ? 0.7 : 1); }
    const bl = mood === 'sleepy' ? 0.5 : 0.085, open = this.blinkT < bl ? 1 - this.blinkT / bl : this.blinkT < bl * 2.4 ? (this.blinkT - bl) / (bl * 1.4) : 1;
    if (s.gaze) { this.want[0] = clamp(s.gaze[0], -1, 1); this.want[1] = clamp(s.gaze[1], -1, 1); } else if ((this.next.look -= dt) < 0) { this.next.look = r.range(1.4, 5); const c = r.chance(0.45); this.want[0] = c ? 0 : r.range(-0.9, 0.9); this.want[1] = c ? 0 : r.range(-0.5, 0.4); }
    const g = this.gaze; for (let i = 0; i < 2; i++) { const d = this.want[i] - g[i]; if (Math.abs(d) > 0.08 || this.move) g[i] = damp(g[i], this.want[i], 16, dt); } const reach = Math.min(3, u.uScrRect.value.z - 2 - Math.max(u.uEyeR.value.w, Math.abs(u.uEyeR.value.x - u.uEyeL.value.x) / 2)) * (on ? 1 : 0.6);
    u.uGaze.value.set(Math.round(g[0] * reach * 2) / 2, Math.round(-g[1] * 1.6 * 2) / 2, 0, 0);
    this.talk = damp(this.talk, s.speaking > 0 ? 1 : 0, 10, dt); const loud = s.speaking || 0; u.uVoice.value.set(loud, this.talk * (on ? 1 : 0.55), 0, damp(u.uVoice.value.w, 0, 7, dt));
    const hL = u.uEyeL.value.z, minY = 0.5 / Math.max(0.5, hL), sy = Math.max(minY, m[4] * (on ? open : 1)), pw = (on ? 2.1 : 0.4 + 0.1 * this.look.stage) * m[7] * (1 + loud * 0.25) * ex * (on ? 1 : 0.82 + 0.18 * Math.sin(t * 0.7 + ph));
    u.uSize.value.set(m[5], sy, sy * (1 + m[6]), pw); u.uLid.value.set(on ? m[0] : 0, on ? m[1] : 0, on ? m[2] : 0, m[3]); u.uAwake.value = on ? 1 : 0.35 + 0.07 * this.look.stage;

    // the parts, each in its own time. Nothing hurries.
    const T = this.traits, br = Math.sin(t * TAU / 5 + ph), slow = Math.sin(t * 0.43 + ph * 1.7), still = life;
    this.body.position.y = br * 0.01 * (0.5 + 0.5 * still); this.body.rotation.z = slow * 0.012 + m[8] + wind * 0.035 * Math.sin(t * 1.3 + ph); this.body.rotation.x = Math.sin(t * 0.31 + ph) * 0.012 + wind * 0.02 * Math.sin(t * 0.9 + ph * 3);
    const lag = s.lag, o = B[BONE.OBJECT], or = R0[BONE.OBJECT]; o.position.set(or.x + (lag ? lag[0] : 0) + Math.sin(t * 0.37 + ph) * 0.006, or.y + (lag ? lag[1] : 0) + Math.sin(t * 0.83 + ph * 2.1) * 0.011 * still, or.z + (lag ? lag[2] : 0)); o.rotation.set(0.05 + Math.sin(t * 0.53 + ph) * 0.035, Math.sin(t * 0.29 + ph) * 0.05, Math.sin(t * 0.61 + ph * 1.3) * 0.04);
    const h = B[BONE.HEAD]; h.rotation.z = Math.sin(t * 0.7 + ph) * 0.022 * still + wind * 0.05 * Math.sin(t * 2.3 + ph); h.rotation.x = Math.sin(t * 0.47 + ph) * 0.015 + loud * 0.02;
    const lift = (mood === 'pleased' ? 0.3 : mood === 'startled' ? 0.42 : mood === 'sleepy' ? -0.16 : 0) * still; this.lift = damp(this.lift || 0, lift, mood === 'startled' ? 14 : 3, dt); const fl = 0.03 * Math.sin(t * 0.9 + ph) * still;
    const Lf = B[BONE.LEFT], Rf = B[BONE.RIGHT], sway = T.Flank === 'Robot Arms' ? 0.09 * Math.sin(t * 1.1 + ph) + loud * 0.12 : 0; Lf.rotation.set(sway, 0, -(this.lift + fl) - wind * 0.05); Rf.rotation.set(-sway, 0, this.lift + fl * 0.8 + wind * 0.05); Lf.position.y = R0[BONE.LEFT].y + fl * 0.12; Rf.position.y = R0[BONE.RIGHT].y - fl * 0.1;
    const Bk = B[BONE.BACK]; Bk.rotation.z = Math.sin(t * 0.6 + ph * 2) * 0.012 + wind * 0.04 * Math.sin(t * 1.9 + ph); if (s.flag !== undefined && s.flag !== null) { let d = (s.flag - Bk.rotation.y) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; Bk.rotation.y += d * (1 - Math.exp(-1.5 * dt)); }
    if (T.Flank === 'Solar Wings') { let a = 0; if (s.sun) { _v.set(s.sun[0], s.sun[1], s.sun[2]).applyQuaternion(this.root.getWorldQuaternion(_q).invert()); a = _v.z > 0 ? Math.atan2(-_v.y, _v.z) : Math.atan2(_v.y, -_v.z); } this.wing = damp(this.wing || 0, clamp(a, -1.1, 1.1), 0.8, dt); Lf.rotation.x = Rf.rotation.x = this.wing; }
    const tl = B[BONE.TAIL]; tl.rotation.set(0.12 * Math.sin(t * 0.66 + ph) - (lag ? clamp(lag[2] * 5, -0.7, 0.5) : 0), 0.25 * Math.sin(t * 0.41 + ph), 0.14 * Math.sin(t * 0.52 + ph * 1.9) + (lag ? clamp(lag[0] * 4, -0.5, 0.5) : 0));
    u.uArt.value.w = 0.15 + wind; this.root.updateWorldMatrix(true, false);
    const sp = B[BONE.SPIN], head = T.Head;
    if (head === 'Propeller') { this.spinV = damp(this.spinV, (1.6 + (s.lift || 0) * 9 + (mood === 'startled' ? 9 : 0) + wind * 4) * life, 1.4, dt); this.spinA = (this.spinA + this.spinV * dt) % TAU; sp.rotation.y = this.spinA; }
    else if (head === 'Dish' || head === 'Rabbit Ears' || head === 'Periscope' || head === 'Sonic Emitter') {
      let a = head === 'Periscope' ? g[0] * 0.9 + 0.35 * Math.sin(t * 0.23 + ph) : head === 'Dish' ? t * 0.12 + ph : 0.12 * Math.sin(t * 0.4 + ph); if (s.aim && head !== 'Sonic Emitter') { _v.set(...s.aim).applyQuaternion(this.root.getWorldQuaternion(_q).invert()); a = Math.atan2(_v.x, _v.z); }
      let d = (a - this.aimA) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.aimA += d * (1 - Math.exp(-1.6 * dt)); sp.rotation.y = this.aimA; if (head === 'Rabbit Ears') sp.rotation.x = s.aim ? 0.16 + 0.05 * Math.sin(t * 2.2) : 0.03 * Math.sin(t * 0.8 + ph);
    } else if (head === 'Work Lamp') { sp.rotation.y = damp(sp.rotation.y, g[0] * 0.35, 3, dt); sp.rotation.x = damp(sp.rotation.x, 0.02 - g[1] * 0.2, 3, dt); }

    // small lights
    this.lamp = damp(this.lamp, s.lamp ?? 0.25, 2, dt); const c = u.uCh.value, lp = this.lamp, beat = 0.5 + 0.5 * Math.sin(t * 1.9 + ph), flash = head === 'Beacon' ? Math.pow(Math.max(0, Math.sin(this.beat = (this.beat || ph) + dt * (1.35 + 4.5 * (s.home || 0)))), 6) : 0;
    c[1] = (0.35 + 0.65 * (Math.sin(t * 1.1 + ph * 3) > -0.2 ? 1 : 0.2)) * life * 1.3; c[2] = (head === 'Beacon' ? 0.25 + 2.6 * flash : head === 'Work Lamp' ? 0.25 + 3.2 * lp : 0.35 + 1.5 * lp + 0.25 * beat) * (0.4 + 0.6 * life); c[3] = life * (0.5 + loud * 2.2 * (0.5 + 0.5 * Math.sin(t * 31)) + 0.25 * beat);
    c[4] = life * (T.Back === 'Signal Mast' ? 0.15 + 1.6 * (Math.sin(t * (s.alarm > 0.5 ? 9 : 2.1) + ph) > (s.alarm > 0.5 ? 0 : 0.75) ? 1 : 0) : T.Back === 'Tesla Coil' ? 0.5 + (s.storm || 0) * 2 : T.Back === 'Battery Pack' ? 0.5 + 0.6 * beat : 0.7 + 0.6 * beat); c[6] = life * (0.7 + 0.5 * loud + 0.08 * Math.sin(t * 9 + ph)); c[5] = 1; for (let i = 1; i < 7; i++) c[i] *= 0.35 + 0.65 * ex; c[7] = life * ex * (0.9 + 0.35 * br + (s.lift || 0));
    this.mesh.updateWorldMatrix(false, true); for (const q of this.spots) q.w.copy(q.p).applyMatrix4(B[q.bone].matrixWorld);
    const e = this.mesh.matrixWorld.elements, sc = this.spot.screen.w, P = this.phos, a = pw * life * this.dissolve; u.uScrP.value.set(sc.x + e[8] * 0.03, sc.y + e[9] * 0.03, sc.z + e[10] * 0.03); u.uScrN.value.set(e[8], e[9], e[10]); u.uScrL.value.set(P[0] * a * 0.9, P[1] * a * 0.9, P[2] * a * 0.9);
    this._lights(dt, t, s, a, lp * (0.4 + 0.6 * life), flash, br, beat, loud, life);
  }

  _lights(dt, t, s, a, lp, flash, br, beat, loud, life) {
    const { uA, uB, uC } = this.f, P = this.phos, e = this.mesh.matrixWorld.elements, S = this.spot, T = this.traits, dim = this.dissolve * this.ex; let n = 0;
    const put = (w, size, r, g, b, kind = 0, bx = 0, by = 0, bz = 0, bw = 0) => { if (n >= SPRITES || r + g + b < 0.002) return; uA.value[n].set(w.x, w.y, w.z, size); uB.value[n].set(bx, by, bz, bw); uC.value[n].set(r * dim, g * dim, b * dim, kind); n++; };
    const L = this.light; let q;
    put(_w.copy(S.screen.w).addScaledVector(_v.set(e[8], e[9], e[10]), 0.05), 0.3, P[0] * a * 0.03, P[1] * a * 0.03, P[2] * a * 0.03);
    const hv = life * (0.075 + 0.02 * br + 0.1 * (s.lift || 0)); put(S.hover.w, 0.13, P[0] * hv * 1.6, P[1] * hv * 1.6, P[2] * hv * 1.6, 1, e[4], e[5], e[6], 0.55); put(_w.copy(S.hover.w).addScaledVector(_v.set(e[4], e[5], e[6]), -0.03), 0.15, P[0] * hv * 0.55, P[1] * hv * 0.55, P[2] * hv * 0.55);
    if ((q = S.object)) { const o = life * 0.05 * (1 + 0.3 * beat); put(q.w, q.w_ || (q.w_ = Math.max(q.d, 9) * 0.5 * VOX * 1.5), 0.45 * o, 0.6 * o, 1.0 * o, 1, e[4], e[5], e[6], 0.4); }
    L.pos[0] = S.screen.w.x + e[8] * 0.12; L.pos[1] = S.screen.w.y; L.pos[2] = S.screen.w.z + e[10] * 0.12; L.color[0] = P[0]; L.color[1] = P[1]; L.color[2] = P[2]; L.power = 0.2 * a; L.radius = 2.2; this.beam.on = 0;
    const h = S.lamp?.w;
    if (h) switch (T.Head) {
      case 'Beacon': put(h, 0.27, 0.7 * flash * life, 0.11 * flash * life, 0.1 * flash * life); put(h, 0.09, 0.3 * life, 0.05 * life, 0.05 * life); break;
      case 'Dish': put(h, 0.05, 0.25 * life, 0.2 * life, 0.08 * life); break;
      case 'Ice Crystals': put(h, 0.22, 0.08 * lp, 0.14 * lp, 0.17 * lp); break;
      case 'Mushrooms': put(h, 0.26, 0.1 * lp, 0.24 * lp, 0.19 * lp); L.color[0] = P[0] * 0.5 + 0.25; L.color[1] = P[1] * 0.5 + 0.5; L.color[2] = P[2] * 0.5 + 0.42; L.power += 0.3 * lp; L.radius += lp; break;
      case 'Rabbit Ears': put(h, 0.05, 0.15 * life, 0.2 * life, 0.24 * life); put(S.lamp2.w, 0.05, 0.15 * life, 0.2 * life, 0.24 * life); if (s.aim) put(h, 0.03, 0.2, 0.3, 0.4, 2, S.lamp2.w.x - h.x, S.lamp2.w.y - h.y, S.lamp2.w.z - h.z, 0.7); break;
      case 'Work Lamp': { const to = _w.copy(S.lampTo.w).sub(h).normalize(), k = lp * lp; put(h, 0.2, 0.5 * lp, 0.44 * lp, 0.34 * lp); { const l = _v.copy(h).normalize().dot(to), f = k * Math.pow(Math.max(0, 1 - l * l), 0.7); put(h, 0.045, 0.1 * f, 0.088 * f, 0.066 * f, 3, to.x * 2.6, to.y * 2.6, to.z * 2.6, 13); } const M = this.beam; M.on = lp; M.pos[0] = h.x; M.pos[1] = h.y; M.pos[2] = h.z; M.dir[0] = to.x; M.dir[1] = to.y; M.dir[2] = to.z; break; }
    }
    if ((q = S.warm)) put(q.w, 0.2, 0.09 * lp, 0.04 * lp, 0.015 * lp);
    if (loud > 0.02) for (const k of ['wave', 'waveL', 'waveR']) if ((q = S[k])) { const f = (t * 1.6) % 1; put(q.w, 0.05 + f * 0.12, P[0] * loud * 0.25 * (1 - f), P[1] * loud * 0.25 * (1 - f), P[2] * loud * 0.25 * (1 - f), 1, e[8], e[9], e[10], 0.9); }
    for (const k of ['jetL', 'jetR']) if ((q = S[k])) { const j = life * (0.3 + 0.7 * (s.lift || 0) + 0.06 * Math.sin(t * 17 + this.phase)), l = -(0.12 + 0.12 * (s.lift || 0)); put(q.w, 0.022, 0.35 * j, 0.6 * j, 0.7 * j, 3, e[4] * l, e[5] * l, e[6] * l, 1.6); put(q.w, 0.07, 0.1 * j, 0.18 * j, 0.2 * j); }
    if ((q = S.puff)) for (let i = 0; i < 2; i++) { const w = i ? S.puff2.w : q.w, f = (t * 0.22 + i * 0.5 + this.phase) % 1, k = 0.05 * life * f * (1 - f) * 4 * (0.4 + (s.lift || 0)); put(_w.copy(w).addScaledVector(_v.set(e[4], e[5], e[6]), f * 0.2), 0.03 + f * 0.09, k, k * 1.05, k * 1.1); }
    if ((q = S.back)) { const c = this.u.uCh.value[4]; if (T.Back === 'Signal Mast') put(q.w, 0.14, 0.45 * c, 0.07 * c, 0.07 * c); else if (T.Back === 'Tesla Coil') { const st = s.storm || 0; put(q.w, 0.12 + 0.12 * st, 0.1 * c, 0.2 * c, 0.24 * c); if ((this.next.arc -= dt) < 0) { this.next.arc = this.r.range(0.12, 0.5); this.arc = this.r.chance(0.1 + 0.85 * st) ? this.r.range(0.05, 0.3) : 0; this.arcTo = [this.r.range(-1, 1), this.r.range(0.2, 1.2), this.r.range(-1, 1)]; } if ((this.arc -= dt) > 0) for (const k of ['arcA', 'arcB']) { const w = S[k].w, z = k === 'arcA' ? -1 : 1; put(w, 0.05, 0.6, 0.95, 1.05, 2, e[0] * z * 0.13 + this.arcTo[0] * 0.07, 0.07 * this.arcTo[1], e[2] * z * 0.13 + this.arcTo[2] * 0.07, 0.3 + z * 0.2); } } else put(q.w, 0.16, 0.05 * c, 0.11 * c, 0.1 * c); }
    for (let i = n; i < SPRITES; i++) uA.value[i].w = 0;
  }
  dispose() { this.dead = true; if (this.mesh) { cast(this.mesh, false); this.mesh.skeleton.dispose(); this.mesh.geometry.dispose(); } this.root.removeFromParent(); this.u.tFace.value?.dispose(); for (const m of this.mats) m.dispose(); this.fx.material.dispose(); }
}
