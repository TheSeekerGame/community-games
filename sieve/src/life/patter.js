// A patch of very small ones on the ground, some hundreds. Each stands about where it stands; now and then a step goes through all of them from one
// side to the other, like wind through grass. They part round the feet of whoever walks among them and close again behind; in the dark
// that lights them. One draw: where each stands is asked of the ground once, a few rows a frame, everything else is done on the graphics card.
//   new Patter(herd, spec, at, r)      update(dt, t, player, herd)      dispose()      spec.swarm = 'patter'; seen from outside it is one more swarm (life/swarm.js)
import * as THREE from '../three.js';
import { clamp, lerp, TAU } from '../core/math.js';
import { hash2 } from '../core/hash.js';
import { lit } from '../gfx/materials.js';
import { coat } from './creature-plan.js';
import { Skin } from './creature-mesh.js';
import { bearing, far } from './creature-move.js';

const G = 19, D = [0, 0, 0];
// one of them, a meter high: three thin legs, a stem, and what it holds up: one reed that bends, two that lean apart, or one up and one back. Only the tips are lit. 36 triangles at most
function one(C, form) {
  const S = new Skin(1), mix = (a, b) => (u) => [0, 1, 2].map((i) => lerp(a[i], b[i], u)), m = (u) => ({ ao: .6 + .4 * u, gloss: .2, thin: .2 }), tip = (u) => clamp((u - .72) / .28, 0, 1), top = (u) => ({ thin: .3, glow: 1.3 * tip(u), ao: .6 + .4 * u }), hue = (a, b) => (u) => mix(mix(a, b)(clamp(u / .72, 0, 1)), C.glow)(tip(u));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, d = [Math.sin(a), Math.cos(a)]; S.blade([[0, .34, 0], [d[0] * .24, 0, d[1] * .24]], [.035, .012], [d[1], 0, -d[0]], { col: mix(C.body, C.dark), mat: m, bone: 0 }); }
  if (form === 0) S.blade([[0, .3, 0], [0, .62, -.09], [0, .9, -.02], [0, 1, .13]], [.03, .05, .022, .012], [1, 0, 0], { col: hue(C.dark, C.body), mat: top, bone: 0 });
  else if (form === 1) for (const s of [-1, 1]) S.blade([[0, .3, 0], [s * .11, .6, -.04], [s * .10, 1 - s * .09, .05]], [.03, .032, .012], [0, .3, .95], { col: hue(C.dark, C.mark), mat: top, bone: 0 });
  else { S.blade([[0, .3, 0], [0, .6, .10], [0, 1, -.10]], [.028, .055, .010], [.5, 0, .87], { col: hue(C.dark, C.mark), mat: top, bone: 0 }); S.blade([[0, .32, 0], [0, .52, -.14], [0, .74, -.32]], [.026, .04, .01], [1, 0, 0], { col: hue(C.dark, C.body), mat: top, bone: 0 }); }
  return S.build();
}
export class Patter {
  constructor(herd, spec, at, r) {
    this.herd = herd; this.spec = spec; this.r = r; this.id = hash2(spec.seed, 91); this.kind = 'swarm'; this.kind_ = 'patter'; this.home = at.slice(); this.at = at.slice(); this.pos = at.slice(); this.dist = 1e9; this.fade = 0; this.gone = false; this.rung = false; this.calm = 0; this.met = false; this.state = 'stand'; this.facing = [0, 0, 1]; this.stir = 0; this.was = null; this.clock = r.range(0, 200);
    const R = this.big = r.range(9, 17), n = this.n = Math.round(R * R * 1.1 * (herd.few || 1)), C = coat(spec, herd.world), T = herd.terra, l = Math.hypot(...at); this.up = at.map((v) => v / l); this.creature = { radius: R * .7, height: spec.size }; this.height = spec.size; this.row = 0; this.H = new Float32Array(G * G); this.e = bearing(this.up, Math.PI / 2, [0, 0, 0]); this.f = bearing(this.up, 0, [0, 0, 0]);
    const src = one(C, r.int(0, 2)), g = this.geo = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) if (!k.startsWith('skin') && k !== 'aSkin') g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.instanceCount = n;
    // thicker in the middle, in a few heaps, and running out at the edge
    const A = (k) => { const a = new Float32Array(n * 4); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); return a; }, P = this.P = A('iPos'), Q = A('iVar'), O = this.O = A('aOwn'), heaps = Array.from({ length: 5 }, () => { const a = r.range(0, TAU), d = Math.sqrt(r.next()) * R * .6; return [Math.cos(a) * d, Math.sin(a) * d, r.range(.25, .5) * R]; });
    this.xz = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const h = heaps[i % 5], a = r.range(0, TAU), d = Math.pow(r.next(), .7) * h[2]; this.xz[i * 2] = h[0] + Math.cos(a) * d; this.xz[i * 2 + 1] = h[1] + Math.sin(a) * d; P[i * 4 + 3] = 1; Q[i * 4 + 1] = r.next(); Q[i * 4 + 2] = .5; O[i * 4 + 2] = r.next(); O[i * 4 + 3] = spec.size * r.range(.6, 1.25); }
    this.mat = lit({ name: 'patter', instanced: true, wrap: .4, uniforms: { uClk: { value: 0 }, uYou: { value: new THREE.Vector4(0, 1e4, 0, 2) }, uWas: { value: new THREE.Vector4(0, 1e4, 0, 1) }, uWay: { value: new THREE.Vector4(1, 0, r.range(.22, .5), r.range(3.5, 7)) }, uLit: { value: 0 } },
      extra: { parsV: 'attribute vec4 aOwn; uniform vec4 uYou, uWas, uWay; uniform float uClk, uLit; varying float vLit;', parsF: 'varying float vLit;',
        vert: `{ float T = uClk + aOwn.z * 0.7, sz = aOwn.w; vec3 b0 = (modelMatrix * vec4(iPos.xyz, 1.0)).xyz, u0 = normalize(b0 - uPlanet), e0 = normalize(cross(abs(u0.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), u0)), f0 = cross(u0, e0);
          vec2 at = vec2(dot(iPos.xyz, e0), dot(iPos.xyz, f0)), o = 0.32 * vec2(sin(T * 0.31 + aOwn.z * 60.0), cos(T * 0.27 + aOwn.z * 47.0));
          // the step that goes through all of them
          float w = pow(max(0.0, sin(uClk * uWay.z * 2.0 - dot(at, uWay.xy) / uWay.w + aOwn.z * 0.5)), 10.0), hop = w * 0.55; o += uWay.xy * (w - 0.5) * 0.18; float th = atan(uWay.x, uWay.y) + 0.9 * sin(T * 0.19 + aOwn.z * 30.0);
          // away from the feet, and only slowly back
          vec3 q = iPos.xyz - uYou.xyz; vec2 v = vec2(dot(q, e0), dot(q, f0)) + o; float l = length(v), k = max(0.0, uYou.w - l) * smoothstep(6.0, 2.0, abs(dot(q, u0))); vec2 go = v / max(l, 0.05) * k; q = iPos.xyz - uWas.xyz; v = vec2(dot(q, e0), dot(q, f0)) + o + go; l = length(v); float k2 = max(0.0, uWas.w - l) * smoothstep(6.0, 2.0, abs(dot(q, u0))); go += v / max(l, 0.05) * k2 * 0.8; o += go;
          float run = min(1.0, (k + k2) * 1.2); hop += run * 0.35 * abs(sin(T * 13.0 + aOwn.z * 50.0)); if (run > 0.02) th = mix(th, atan(go.x, go.y), min(1.0, run * 3.0));
          float c = cos(th), s = sin(th); vec3 p = transformed; p.z += (0.16 * run + 0.05 * sin(T * 0.9 + aOwn.z * 20.0)) * p.y; p.y *= 1.0 - 0.18 * w; p *= sz; objectNormal = vec3(objectNormal.x * c + objectNormal.z * s, objectNormal.y, objectNormal.z * c - objectNormal.x * s); transformed = vec3(p.x * c + p.z * s + o.x, p.y + hop * sz + dot(aOwn.xy, o), p.z * c - p.x * s + o.y);
          vLit = uLit * (0.18 + 0.9 * w + 1.6 * run); }`,
        frag: 'glow *= 0.12 + vLit * 1.5;' } });
    { const a = r.range(0, TAU); this.mat.uniforms.uWay.value.x = Math.cos(a); this.mat.uniforms.uWay.value.y = Math.sin(a); }
    this.root = new THREE.Mesh(g, this.mat); this.root.frustumCulled = false; this.root.visible = false; this.root.raycast = () => {}; herd.stage.add(this.root, this.at, true);
  }
  // three rows of heights a frame, then everybody is put down
  _lay() {
    const T = this.herd.terra, S = this.big * 2.3 / (G - 1), H = this.H, at = this.at, l0 = Math.hypot(...at); if (this.row < G) { for (let k = 0; k < 3 && this.row < G; k++, this.row++) for (let i = 0; i < G; i++) { const x = (i - (G - 1) / 2) * S, z = (this.row - (G - 1) / 2) * S; for (let j = 0; j < 3; j++) D[j] = at[j] + this.e[j] * x + this.f[j] * z; const l = Math.hypot(D[0], D[1], D[2]); for (let j = 0; j < 3; j++) D[j] /= l; const a = T.alt(D); H[this.row * G + i] = T.sea !== null && a < T.sea + .05 ? -1e6 : T.R + a - l0; } return; }
    const P = this.P, O = this.O, X = this.xz, drop = 1 / (2 * l0); for (let i = 0; i < this.n; i++) {
      const x = X[i * 2], z = X[i * 2 + 1], gx = clamp(x / S + (G - 1) / 2, 0, G - 1.001), gz = clamp(z / S + (G - 1) / 2, 0, G - 1.001), a = Math.floor(gx), b = Math.floor(gz), u = gx - a, v = gz - b, h0 = H[b * G + a], h1 = H[b * G + a + 1], h2 = H[(b + 1) * G + a], h3 = H[(b + 1) * G + a + 1], wet = Math.min(h0, h1, h2, h3) < -1e5, h = wet ? 0 : lerp(lerp(h0, h1, u), lerp(h2, h3, u), v), sx = wet ? 0 : lerp(h1 - h0, h3 - h2, v) / S, sz = wet ? 0 : lerp(h2 - h0, h3 - h1, u) / S, y = h - (x * x + z * z) * drop;
      for (let j = 0; j < 3; j++) P[i * 4 + j] = this.e[j] * x + this.f[j] * z + this.up[j] * y; O[i * 4] = sx; O[i * 4 + 1] = sz; if (wet || Math.hypot(sx, sz) > .8) O[i * 4 + 3] = 0;
    }
    this.geo.attributes.iPos.needsUpdate = this.geo.attributes.aOwn.needsUpdate = true; this.laid = true; this.root.visible = true;
  }
  scare(at, rad) { if (far(at, this.pos) < rad + this.big) this.stir = 1; }
  update(dt, t, player, herd) {
    if (!this.laid) { this._lay(); return; } const u = this.mat.uniforms, P = player.pos, a = this.at, foot = !player.inside && player.mode !== 'cabin' && player.mode !== 'seat', sp = player.speed || 0; this.clock += dt * (1 + this.stir); this.stir = Math.max(0, this.stir - dt * .3); this.fade = clamp(this.fade + (this.gone ? -dt : dt) * .4, 0, 1); u.uDissolve.value = this.fade; u.uClk.value = this.clock;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * .8); u.uLit.value = clamp((.1 + (this.spec.glows ? .75 : .4) * Math.max(herd.night, herd.dusk ? .55 : 0)) + (this.flash || 0), 0, 1.5);
    const Y = u.uYou.value, W = this.was || (this.was = [P[0] - a[0], P[1] - a[1], P[2] - a[2]]), k = 1 - Math.exp(-dt * 1.3); Y.set(P[0] - a[0], P[1] - a[1], P[2] - a[2], foot ? lerp(1.3, 2.9, clamp(sp / 6, 0, 1)) * (1 - .5 * clamp(player.hush || 0, 0, 1)) : 0); W[0] += (Y.x - W[0]) * k; W[1] += (Y.y - W[1]) * k; W[2] += (Y.z - W[2]) * k; u.uWas.value.set(W[0], W[1], W[2], foot ? 1.5 : 0);
    // where the nearest of them is, for whoever looks
    let l = 0; for (let i = 0; i < 3; i++) { D[i] = P[i] - a[i]; l += D[i] * this.up[i]; } let d = 0; for (let i = 0; i < 3; i++) { D[i] -= this.up[i] * l; d += D[i] * D[i]; } d = Math.sqrt(d) || 1; const near = Math.min(d, this.big * .5) / d; for (let i = 0; i < 3; i++) this.pos[i] = a[i] + D[i] * near + this.up[i] * this.spec.size; this.dist = far(this.pos, P);
    if (!this.met && d < this.big + 2 && this.fade > .8) { this.met = true; herd.bus?.emit('creature-near', { being: this, spec: this.spec, dist: this.dist }); }
  }
  dispose() { this.herd.stage.remove(this.root); this.geo.dispose(); this.mat.dispose(); }
}
