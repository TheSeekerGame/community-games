// The analyser, by the door: three claws out of a dark column, and between them the shape that is nearest to being made,
// drawn in light and turning. Bright when it can be made; a slow warm pulse when something new came to mind.
//
//   ship.analyser      made by the ship itself, updated with it. new Analyser({ ship, bus }) hands back the one that is there
//   .set({ plan, ready, fresh, slots })      plan: null for nothing; one of craft.shapes() will do as it is: slots[].best gives it its colours
//   .model = toolGeometry      whatever makes a thing's shape      .at -> [x, y, z] the middle of the light, in the ship's frame
// One stands at ship.anchors.analyser. Listens for `idea` and `built` on the bus: a short flare.
import * as THREE from '../three.js';
import { Mesher, bezier } from '../gfx/kit.js';
import { lit, glowMat, halo, fx, cast } from '../gfx/materials.js';
import { hex, mix, INK } from '../core/color.js';
import { hash2, hashStr } from '../core/hash.js';
import { damp, TAU } from '../core/math.js';
import { toolGeometry } from '../craft/tool-model.js';
import { FLOOR } from './hull.js';

export const PLACE = [-1.80, FLOOR, 4.68], SOLID = { x: PLACE[0], z: PLACE[2], r: 0.19 }, TOP = 1.36;          // in the corner between the door and the console: the way to the helm stays free
const LEAN = { rod: 0.62, cutter: 0.32, scanner: 0.2 }, DISH = 0.93, COOL = INK.core, NEW = [1.0, 0.36, 0.07];
function body() {
  const b = new Mesher(), dark = INK.hull1, mid = INK.hull2, pale = INK.hull4, met = { gloss: 0.6 }; b.paint(dark, { gloss: 0.4 }).lathe([[0.19, 0], [0.19, 0.022], [0.12, 0.05], [0.062, 0.10]], { sides: 12 }); b.paint(mid, met).lathe([[0.062, 0.10], [0.046, 0.30], [0.05, 0.62], [0.085, 0.80], [0.17, DISH - 0.05], [0.205, DISH - 0.02], [0.205, DISH], [0.185, DISH + 0.006]], { sides: 12, warp: (a, r, y) => [r * (1 + 0.05 * Math.cos(a * 3) * (y > 0.2 && y < 0.9 ? 1 : 0)), y] });
  b.paint(INK.void, { gloss: 0.7 }).lathe([[0.185, DISH + 0.006], [0.15, DISH - 0.012], [0.05, DISH - 0.02], [0, DISH - 0.02]], { sides: 18 }); for (const [r, g] of [[0.165, 1.5], [0.098, 0.9]]) b.paint(COOL, { glow: g }).tube(Array.from({ length: 25 }, (_, i) => [Math.sin(i / 24 * TAU) * r, DISH - (r > 0.12 ? 0.003 : 0.014), Math.cos(i / 24 * TAU) * r]), 0.0035, { sides: 4, cap: false });
  for (let i = 0; i < 3; i++) { b.push().rotateY(i / 3 * TAU + 1.19); b.paint(mid, met).tube(bezier([0, DISH - 0.07, 0.15], [0, DISH + 0.02, 0.34], [0, TOP + 0.02, 0.36], [0, TOP + 0.20, 0.235], 9), [0.021, 0.022, 0.019, 0.017, 0.015, 0.013, 0.011, 0.009, 0.007, 0.004], { sides: 5, color: (u, v) => mix(dark, pale, v * v) }); b.paint(COOL, { glow: 1.6 }).push().translate(0, TOP + 0.204, 0.231).ball(0.009, { detail: 1 }).pop(); b.pop(); }          // the claws
  for (let i = 0; i < 3; i++) { b.push().rotateY(i / 3 * TAU + 1.19); b.paint(dark, { gloss: 0.3 }).tube(bezier([0, 0.03, 0.16], [0, 0.22, 0.13], [0, 0.45, 0.10], [0, 0.72, 0.075], 6), 0.011, { sides: 5 }); b.pop(); }
  b.push().rotateY(2.25); b.paint(pale, met).push().translate(0, 0.70, 0.075).rotateX(0.42).box(0.13, 0.085, 0.05, { bevel: 0.012, center: true }).pop(); b.paint(hex('#ffb877'), { glow: 0.9 }).push().translate(0, 0.703, 0.103).rotateX(0.42).box(0.085, 0.014, 0.008, { center: true }).pop(); b.pop(); b.paint(INK.shadow, { gloss: 0.25 }).tube(bezier([-0.10, 0.05, 0.02], [-0.34, 0.0, 0.10], [-0.5, 0.05, 0.12], [-0.66, 0.32, 0.12], 8), 0.012, { sides: 5 }); return b;          // the mouth it is fed through, and its cable
}
// light that also hides a little of what is behind it: seen against a bright window, too
const dense = (m) => { m.blendDst = THREE.OneMinusSrcAlphaFactor; return m; };
export class Analyser {
  constructor({ ship, bus = ship?.bus || null, model = toolGeometry } = {}) {
    if (ship?.analyser) return ship.analyser; this.ship = ship; this.model = model; this.root = new THREE.Group(); this.root.position.set(...PLACE); this.at = [PLACE[0], PLACE[1] + TOP, PLACE[2]]; this.body = cast(new THREE.Mesh(body().build({ crease: 45 }), lit({ interior: true }))); this.root.add(this.body); this.spin = new THREE.Group(); this.spin.position.y = TOP; this.lean = new THREE.Group(); this.spin.add(this.lean); this.root.add(this.spin);
    this.mat = dense(glowMat({ kind: 'flat', fogged: 0, vertexColors: true, color: COOL, power: 0, uniforms: { uGrow: { value: 1 }, uWarm: { value: 0 } }, pars: 'varying vec3 vL; uniform float uGrow, uWarm;', vert: 'vL = (modelMatrix * vec4(position, 0.0)).xyz;', frag: 'float f = 1.0 - min(1.0, abs(dot(normalize(vN), normalize(vP)))), ln = 0.72 + 0.28 * sin(vL.y * 260.0 - uTime * 4.0), sw = exp(-pow((fract(uTime * 0.21) * 1.6 - 0.8) * 0.5 - vL.y, 2.0) * 2600.0); if (vL.y > uGrow * 0.6 - 0.3) discard; a = (0.10 + 1.15 * pow(f, 1.7)) * ln + sw * 0.6; c = mix(uColor, vC * 2.4 + uColor * 0.25, 0.5 * (1.0 - uWarm * 0.85)) * uPower; gl_FragColor = vec4(c * a, min(0.85, 0.3 + a * 0.5) * min(1.0, uPower)); return;' }));
    this.beam = fx(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.155, 0.42, 24, 1, true).translate(0, DISH + 0.21, 0), glowMat({ kind: 'flat', fogged: 0, color: COOL, power: 0, pars: 'varying vec3 vL;', vert: 'vL = position;', frag: `float y = (vL.y - ${DISH}) / 0.42, an = atan(vL.x, vL.z), cc = min(1.0, abs(dot(normalize(vN), normalize(vP)))); a = pow(1.0 - y, 1.8) * (0.35 + 0.65 * cc) * (0.7 + 0.3 * sin(an * 24.0 + uTime * 0.7));` })), 4); this.root.add(this.beam); this.halo = halo(COOL, 0, 0.52, { fogged: 0, frag: 'float r = sqrt(r2), field = smoothstep(1.0, 0.35, r); gl_FragColor = vec4(c * exp(-r2 * 3.0) * field, field * 0.82 * min(1.0, 0.35 + uPower * 2.0)); return;' }); dense(this.halo.material); this.halo.renderOrder = 3; this.halo.position.y = TOP; this.root.add(this.halo);
    this.s = { plan: null, ready: false, fresh: false }; this.k = 0; this.grow = 1; this.kick = 0; this.warm = 0; this.key = ''; const flare = () => { this.kick = 1; }; this.off = bus ? [bus.on('idea', flare), bus.on('built', flare)] : []; ship?.interior?.add(this.root);
  }
  set(s) {
    const o = this.s; o.plan = s?.plan || null; o.ready = !!s?.ready; o.fresh = !!s?.fresh; const parts = (s?.parts || (s?.slots || []).filter((q) => q.best).map((q) => ({ slot: q.slot, kind: q.best.kind, species: q.best.species ?? q.best.seed, tint: q.best.tint, props: q.best.props || {} }))), key = `${o.plan}|${parts.map((p) => `${p.slot}${p.species}`).join()}`; if (key === this.key) return this; this.key = key; if (!o.plan) return this;
    const old = !parts.length && (o.plan === 'cutter' || o.plan === 'scanner' || o.plan === 'lamp'), g = this.model({ id: o.plan, parts: old ? [] : parts.length ? parts : [{ slot: '' }], stats: s.stats || {}, seed: parts.reduce((h, p) => hash2(h, p.species), hashStr(o.plan)) }).geometry, b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), c = b.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.computeBoundingSphere();
    if (!this.mesh) { this.mesh = fx(new THREE.Mesh(g, this.mat), 5); this.mesh.frustumCulled = false; this.lean.add(this.mesh); } else { this.mesh.geometry.dispose(); this.mesh.geometry = g; } this.mesh.scale.setScalar(0.285 / g.boundingSphere.radius); this.lean.rotation.z = -(LEAN[o.plan] || 0); this.grow = 0; return this;
  }
  update(dt, t) {
    const s = this.s, on = s.plan ? 1 : 0, pw = this.ship?.S?.uPower?.value ?? 1, pulse = 0.5 + 0.5 * Math.sin(t * 1.7); this.k = damp(this.k, on * (s.ready ? 1 : 0.42), 3, dt); this.warm = damp(this.warm, s.fresh ? 0.82 + 0.18 * pulse : 0, 6, dt); this.kick = damp(this.kick, 0, 1.6, dt); this.grow = Math.min(1, this.grow + dt * 1.2); this.spin.rotation.y = t * 0.55; const p = (this.k * (s.fresh ? 0.65 + 0.6 * pulse : 1) + this.kick * 0.9) * pw;
    if (this.mesh) this.mesh.visible = on > 0 && p > 0.01; this.mat.uniforms.uGrow.value = this.grow; this.mat.uniforms.uPower.value = p * (3.2 - 2.0 * this.warm); const w = this.mat.uniforms.uWarm.value = this.warm; for (const m of [this.mat, this.beam.material, this.halo.material]) m.uniforms.uColor.value.set(COOL[0] + (NEW[0] - COOL[0]) * w, COOL[1] + (NEW[1] - COOL[1]) * w, COOL[2] + (NEW[2] - COOL[2]) * w); this.beam.material.uniforms.uPower.value = (0.05 + p * 0.22) * pw; this.halo.material.uniforms.uPower.value = p * 0.2; this.body.material.uniforms.uGlow.value = (0.35 + p * 0.75) * pw;
  }
  dispose() { for (const f of this.off) f?.(); this.root.removeFromParent(); }
}
