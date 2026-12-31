// The ship: home. One object, the cabin inside the hull at its true size.
//
//   const ship = new Ship({ bus }); stage.add(ship.root, pos)
//   ship.update(dt, t, state)   state: { throttle, speed, landed, ramp, night, brewing, power, inside, folding, bank, exposure? } (all 0..1 unless said)
//        and for a helm one sees through: lines 0..1 how much of its outline is drawn, bare: true: only that, nothing solid; res: [w, h] of the picture, day 0..1 how bright it is out there
//   ship.anchors.<name> = { pos, dir }, ship.shots = [{ eye, target, fov, seconds, at }]   in the ship's own frame
//   ship.floorAt(x, z) -> height or null; ship.solids -> [x0, x1, z0, z1] boxes and { x, z, r } circles
//   ship.lamps(state) -> for the shared lights; ship.ambient(sky, night) -> for U.uCabAmb
//   ship.setGrowth(chord, depth) ship.setContents({ garden, shelf, tank, still }) ship.setGlass({ rain, frost, fog })
//   ship.coffee (CoffeeMachine) ship.cup (Cup) ship.placeCup('table'|'machine'|null) ship.screen (the terminal: see glass.js)
// Frame: +z nose, +y up, +x left; the origin is on the ground under the middle when landed.
import * as THREE from '../three.js';
import { U, cast, fx, lit } from '../gfx/materials.js';
import { Mesher } from '../gfx/kit.js';
import { hex, INK } from '../core/color.js';
import { clamp, lerp } from '../core/math.js';
import { TINT } from '../essence/tones.js';
import { FLOOR, OPEN, DOOR, halfWidth, holeAt, normal } from './hull.js';
import { shipUniforms, insideMaterial } from './skin.js';
import { Exterior, RAMP, CORE, LEGS, bellyY } from './exterior.js';
import { wayDown } from './ramp.js';
import { buildInterior, LAMP, MACHINE, STILL, FLASKS, WATER, GARDEN, SHELF, REAR, solids } from './interior.js';
import { CoffeeMachine, Cup, CUP_REST, Liquid, glassware } from './coffee.js';
import { panes, waterColumn, bubbles, heart, screen, cabinAir, motes } from './glass.js';
import { Cells, bake } from './bake.js';
import { Analyser, SOLID } from './analyser.js';
import { Outline } from './outline.js';

const WAY = [DOOR.z0 + 0.13, DOOR.z1 - 0.13], F = FLOOR, WARM = [1.0, 0.50, 0.19];
export const ANCHORS = {
  helm: { pos: [0, F + 1.20, 5.50], dir: [0, -0.10, 1], eye: true },    // eye: pos is the eye of someone seated; else it is where feet stand
  stand: { pos: [-0.85, F, 4.55], dir: [0.1, 0, 1] },                  // getting up from the helm
  door: { pos: [-2.05, F, 3.75], dir: [-1, 0, 0] }, rampFoot: { pos: [-RAMP.foot - 0.5, 0, 3.75], dir: [-1, 0, 0] },
  analyser: { pos: [-1.16, F, 4.18], dir: [-0.74, -0.24, 0.58] },     // the light of things that could be made: analyser.js
  coffee: { pos: [-1.86, F, 1.66], dir: [-1, -0.38, 0] }, still: { pos: [-1.86, F, 0.5], dir: [-1, -0.42, 0] },
  garden: { pos: [1.35, F, -2.1], dir: [1, -0.38, 0] }, tank: { pos: [0.45, F, -3.75], dir: [1, -0.16, -0.24] }, shelf: { pos: [-1.35, F, -2.7], dir: [-1, -0.14, 0] },
  bunk: { pos: [-0.55, F, -4.4], dir: [-1, -0.42, 0] }, bunkEye: { pos: [-1.75, F + 0.86, -4.95], dir: [0.55, 0.12, 1], eye: true }, terminal: { pos: [-1.5, F + 1.2, -1.2], dir: [-1, -0.08, 0], eye: true }, heart: { pos: [0, F, -4.5], dir: [0, -0.1, -1] },
  window: { pos: [2.08, F, 2.52], dir: [1, 0, -0.12] },                // to stand with a cup
  bench: { pos: [1.30, F + 1.17, 1.32], dir: [1, -0.12, 0], eye: true },     // seated at the table, facing the glass
  table: { pos: [2.06, F + 0.7355, 1.22], dir: [1, 0, 0] },             // where a cup stands on it
  crew1: { pos: [1.28, F + 0.52, 1.78], dir: [1, 0, 0] }, crew2: { pos: [-1.55, F + 0.46, -1.2], dir: [-0.3, 0, 1] }, crew3: { pos: [1.42, F + 0.44, -4.98], dir: [-1, 0, 0.45] },   // three to sit
  hover1: { pos: [0.85, F + 1.55, -0.35], dir: [0.5, 0, 1] }, hover2: { pos: [-0.9, F + 1.5, 4.7], dir: [0, 0, 1] }, hover3: { pos: [0.95, F + 1.5, -3.1], dir: [-0.6, 0, 1] },
  outside: { pos: [-RAMP.foot - 2.2, 0, 5.2], dir: [-1, 0, 0.2] },
};
// making coffee, seen from outside oneself. at: where the figure stands (an anchor), brew: how far along.
// Twelve seconds: hands, the pour, and then most of it at the glass. The drink comes at 0.3 of the last one (acts.js), at 7.1 s,
// and what grows out there because of it is what the rest is for: so the land has the picture and the figure stands aside
export const SHOTS = [
  { eye: [-1.35, F + 1.50, 2.75], target: [-2.72, F + 1.12, 1.55], fov: 42, seconds: 2.4, at: 'coffee', brew: [0, 0.92] },
  { eye: [-1.62, F + 1.42, 0.55], target: [-2.72, F + 1.08, 1.72], fov: 36, seconds: 2.6, at: 'coffee', brew: [0.92, 1], pour: true },
  { eye: [0.95, F + 1.55, 1.30], target: [3.2, F + 1.45, 2.05], fov: 58, seconds: 7.0, at: 'window' },
];

export class Ship {
  constructor({ bus = null, bakeLight = true } = {}) {
    this.bus = bus; this.root = new THREE.Group(); const S = this.S = shipUniforms(); this.anchors = ANCHORS; this.shots = SHOTS;
    this.ext = new Exterior(S); this.exterior = this.ext.root; this.root.add(this.exterior);
    const I = this.interior = new THREE.Group(); this.root.add(I); this.lampAt = [LAMP.galley, LAMP.table, LAMP.bunk, LAMP.heart, LAMP.garden, LAMP.helm, LAMP.tank, LAMP.terminal, LAMP.shelf];
    const b = buildInterior(), g = b.build({ crease: 38 }); this.triangles = { interior: b.triangles, exterior: this.ext.triangles };
    if (bakeLight) { const c = new Cells([-3.7, 0.8, -7.2], [3.7, 5.1, 9.1], 0.065, (y, z) => (z > 8.75 ? 0 : z < -6.95 ? 9 : halfWidth(z, y, 0.1))).fill(g); this.ready = Promise.all([this.ext.ready, bake(g, c, this.lampAt, { reach: 0.9, strength: 0.9 })]); } else this.ready = this.ext.ready;      // the light in it, worked out in workers
    this.inMat = insideMaterial(S); this.cabin = cast(new THREE.Mesh(g, this.inMat)); I.add(this.cabin);
    this.lampAt.forEach((l, i) => S.uLampP.value[i].set(l[0], l[1], l[2], l[3]));
    this.coffee = new CoffeeMachine(); this.coffee.root.position.set(...MACHINE); this.coffee.root.rotation.y = Math.PI / 2; I.add(this.coffee.root);
    this.cup = new Cup(); this.cup.root.position.set(...ANCHORS.table.pos); this.cup.root.rotation.y = 2.3; I.add(this.cup.root); this.cup.fill = 0.9;
    this.screen = screen(S); I.add(this.screen); this.heart = heart(S); I.add(this.heart);
    this.analyser = new Analyser({ ship: this, bus }); this.water = waterColumn(S); this.bubbles = bubbles(S); I.add(this.water, this.bubbles);
    this._flasks(I); this.air = cabinAir(S); this.motes = motes(S); I.add(this.air, this.motes);
    this.glass = panes(S); this.root.add(this.glass);
    // places for what the player brings home
    const slot = (p) => { const o = new THREE.Group(); o.position.set(...p); I.add(o); return o; };
    this.slots = { garden: GARDEN.map(slot), shelf: SHELF.map(slot), tank: slot([WATER.pos[0], WATER.pos[1] + 0.05, WATER.pos[2]]), tankVolume: { ...WATER } }; this.slots.shelf.forEach((o) => { o.rotation.y = Math.PI / 2; });
    // how much sun can come in: each opening's middle, its way out, its size
    this.openings = OPEN.filter((o) => o.id !== 'door').map((o) => { const [s, k] = holeAt(o, [0, 0]); return { n: normal(s, k), a: (o.hole[1] - o.hole[0]) * (o.hole[3] - o.hole[2]) * 0.39 * 0.8 }; });
    this._m = new THREE.Matrix4(); this._m3 = new THREE.Matrix3(); this._v = new THREE.Vector3(); this._st = { ramp: 0 }; this._lamps = this.lampAt.slice(0, 6).map((l) => ({ pos: l.slice(0, 3), color: [0, 0, 0], radius: l[3] })); this._out = [0, 1, 2, 3, 4].map(() => ({ pos: [0, 0, 0], color: [0, 0, 0], radius: 0 })); this._amb = [0, 0, 0]; this._steam = [0, 0, 0]; this.flick = 1;
    const sync = () => this._sync(); for (const o of [this.ext.hull, this.cabin, this.glass]) o.onBeforeRender = sync;
    this.update(0, 0, {});
  }
  _flasks(I) {
    const g = new Mesher(); this.vials = [];
    const dyes = [['#7a4a2a', 0.62], ['#2f6a68', 0.5], ['#6f3f63', 0.55], ['#a07a35', 0.35]];
    FLASKS.forEach(([x, y, z, r], i) => {
      const n = 9, pro = []; for (let j = 0; j <= n; j++) { const a = -Math.PI / 2 + j / n * (Math.PI * 0.86); pro.push([Math.max(0.001, Math.cos(a) * r), y + Math.sin(a) * r]); } const neck = [[r * 0.24, y + r * 1.25], [r * 0.24, y + r * 1.9], [r * 0.34, y + r * 1.98]]; g.push().translate(x, 0, z); g.lathe([...pro, ...neck], { sides: 14 }); g.pop();
      const lq = new Liquid(pro.map(([a, c]) => [a * 0.94, y + (c - y) * 0.94]), 12, lit({ interior: true, tint: hex(dyes[i][0]) })); const M = lq.mesh.geometry.attributes.mat; for (let k = 0; k < M.count; k++) M.setX(k, 1 / 3.984); lq.mesh.material.uniforms.uGlow.value = 0.25; lq.mesh.position.set(STILL[0] + x, STILL[1], STILL[2] + z); lq.set(dyes[i][1]); I.add(lq.mesh); this.vials.push(lq);
    });
    this.flasks = new THREE.Mesh(g.build({ crease: 70 }), glassware({ rim: 0.8, fill: 0.03 })); this.flasks.position.set(...STILL); fx(this.flasks, 3); I.add(this.flasks);
  }
  _sync() {                                                     // where the eye is, in the ship's frame
    const S = this.S; this.root.updateWorldMatrix(true, false); S.uL2W.value.setFromMatrix4(this.root.matrixWorld); S.uEyeL.value.set(0, 0, 0).applyMatrix4(this._m.copy(this.root.matrixWorld).invert()); if (S.uUpW) S.uUpW.value.set(0, 1, 0).applyMatrix3(S.uL2W.value);
  }
  // the cup: 'table' under the window, 'machine' beside the carafe (where coffee.pour(p, undefined, ship.cup) fills it), or null: it is in somebody's hand (reparent cup.root)
  placeCup(where) { if (where === this._cupAt) return; this._cupAt = where; if (!where) return; const c = this.cup.root; if (c.parent !== this.interior) this.interior.add(c); const p = where === 'machine' ? [MACHINE[0] + CUP_REST[2], MACHINE[1], MACHINE[2] - CUP_REST[0]] : ANCHORS.table.pos; c.position.set(...p); c.rotation.set(0, where === 'machine' ? 0.5 : 2.3, 0); }
  // ---- light
  _gain(st) { return Math.pow(st.exposure ?? lerp(0.98, 2.7, st.night ?? 0), -0.8) * (st.power ?? 1); }                // lamps look as bright by day and by night
  _colors(st, t) {
    const g = this._gain(st), C = this.S.uLampC.value, br = 0.86 + 0.14 * Math.sin(t * 0.8) * Math.sin(t * 0.31 + 1), fl = 0.94 + 0.06 * Math.sin(t * 9.1) * Math.sin(t * 5.3), fo = 1 + 2.5 * (st.folding || 0), brew = st.brewing || 0, w = WARM;
    C[0].set(w[0], w[1], w[2]).multiplyScalar(3.1 * g); C[1].set(w[0], w[1] * 0.92, w[2] * 0.8).multiplyScalar(0.62 * g * fl); C[2].set(w[0], w[1], w[2]).multiplyScalar(0.95 * g); C[3].set(0.36, 0.68, 0.86).multiplyScalar(1.25 * g * br * fo);
    C[4].set(1.0, 0.76, 0.64).multiplyScalar(1.9 * g); C[5].set(1.0, 0.20, 0.08).multiplyScalar(0.30 * g); C[6].set(0.25, 0.75, 0.72).multiplyScalar(0.55 * g); C[7].set(1.0, 0.52, 0.2).multiplyScalar(0.28 * g); C[8].set(1.0, 0.56, 0.26).multiplyScalar(0.42 * g); if (brew > 0.02) C[0].multiplyScalar(1 + 0.08 * Math.sin(brew * 3.1));
    if (st.inside === false || !st.inside) for (const c of C) c.multiplyScalar(1.7); this.S.uSpill.value.set(w[0], w[1] * 1.05, w[2] * 1.2).multiplyScalar(g * (0.02 + 0.22 * (st.night ?? 0))); const pw = st.power ?? 1, g0 = pw > 0.01 ? g / pw : 0; this.S.uPower.value = clamp(g0 * 1.5, 0.35, 1.3) * pw; this.inMat.uniforms.uGlow.value = clamp(g0 * 1.2, 0.6, 1.1) * pw; return br;
  }
  // up to six lights for whatever moves: aboard, the cabin's; outside, what spills from the ship
  lamps(st = {}) {
    if (st.inside !== false) { this._lamps.forEach((l, i) => { const c = this.S.uLampC.value[i]; l.color[0] = c.x; l.color[1] = c.y; l.color[2] = c.z; }); return this._lamps; }
    const g = this._gain(st), o = this._out, set = (i, x, y, z, r, c, k) => { const l = o[i]; l.pos[0] = x; l.pos[1] = y; l.pos[2] = z; l.radius = k > 0.001 ? r : 0; for (let j = 0; j < 3; j++) l.color[j] = c[j] * k * g; };
    set(0, 4.6, 2.5, 1.4, 7.5, WARM, 1.3); set(1, -4.1, 3.3, 3.75, 6.5, WARM, 0.5 + 1.9 * (st.ramp || 0)); set(2, CORE[0], CORE[1], CORE[2] - 1.0, 9 + 8 * (st.throttle || 0), INK.core, 1.5 + 5 * (st.throttle || 0)); set(3, 0, 1.4, 11.5, 9, [1, 0.8, 0.55], 1.1); set(4, 0, 0.4, -0.5, 5, WARM, 0.45); return o;
  }
  // for U.uCabAmb: what the air of the cabin holds, for things that move in it
  ambient(sky, night = 0) { const u = U.uHorCol.value, g = lerp(1, 0.45, night), a = this._amb, b = this.bounce || 0, s = U.uSunCol.value; a[0] = sky[0] * 0.10 + u.x * 0.07 + 0.030 * g + s.x * b; a[1] = sky[1] * 0.10 + u.y * 0.07 + 0.027 * g + s.y * b; a[2] = sky[2] * 0.10 + u.z * 0.07 + 0.028 * g + s.z * b; return a; }

  // what the sun's shadow should be fitted to while the player is aboard: pipe.shadowRadius = 15, pipe.shadowCenter = root position + 2.5 m up
  get shadowRadius() { return 15; }

  // ---- walking
  // ground: the soil she stands on (ramp.js, groundBy), or null for a level place: the ramp goes down until it meets it
  standOn(ground) { const w = this.ext.way = ground ? wayDown(ground) : RAMP; LEGS.forEach(([x, z], i) => { this.ext.stand[i] = ground?.at ? clamp(ground.at(-x - Math.sign(x) * 0.28, z), -4, 0.45) : 0; }); this.anchors.rampFoot.pos[0] = -w.foot - 0.5; this.anchors.rampFoot.pos[1] = w.y; return w; }
  floorAt(x, z) {
    const r = this._st.ramp || 0, a = -x; if (z > DOOR.z0 + 0.12 && z < DOOR.z1 - 0.12 && a > halfWidth(z, F) - 0.3) { if (r < 0.9) return null; if (a <= RAMP.x0) return F + 0.012; if (a > this.ext.way.foot) return null; return Math.max(this.ext.way.y, F - (a - RAMP.x0) * Math.tan(this.ext.way.down)); }
    if (z < REAR + 0.35 || z > 6.7 || Math.abs(x) > halfWidth(z, F) - 0.12 || Math.abs(x) > halfWidth(z, F + 1.7) - 0.16) return null; return F;
  }
  // for somebody on the ground: how high the belly is there, and the way out between the door's posts
  belly(x, z) { return bellyY(x, z); }
  get door() { return (this._st.ramp || 0) < 0.9 ? null : WAY; }
  get solids() { return this._solids || (this._solids = [...solids(), SOLID]); }

  // ---- what the player changes
  fit(gear) { this.ext.fit(gear); }
  wear(tint, badge) { this.ext.wear(tint, badge); }
  simple(on) { this.flasks.visible = !on; for (const v of this.vials) v.mesh.visible = !on; }                     // the still's glass is put away until it is of use
  setGrowth(chord, depth) { this.ext.setGrowth(chord, depth); }
  setGlass({ rain, frost, fog } = {}) { const w = this.S.uWet.value; if (rain !== undefined) w.x = rain; if (frost !== undefined) w.y = frost; if (fog !== undefined) w.z = fog; }
  // garden: up to 8, shelf: up to 12: Object3D (its base at 0) or null. tank: Object3D[] (the game swims them inside slots.tankVolume). still: up to 4 { color, level, glow }
  setContents({ garden, shelf, tank, still } = {}) {
    const fill = (slots, list) => slots.forEach((s, i) => { const o = list[i] || null; if (s.children[0] === o) return; s.clear(); if (o) s.add(o); });
    if (garden) fill(this.slots.garden, garden); if (shelf) fill(this.slots.shelf, shelf); if (tank) { this.slots.tank.clear(); for (const o of tank) if (o) this.slots.tank.add(o); }
    if (still) this.vials.forEach((v, i) => { const q = still[i]; v.set(q ? clamp(q.level ?? 0.6, 0, 1) : 0); if (q) { v.mesh.material.uniforms.uTint.value.set(...(q.color || TINT[0])); v.mesh.material.uniforms.uGlow.value = q.glow ?? 0.25; } });
  }

  update(dt, t, state) {
    const st = this._st = state, inside = !!st.inside, d = this.root.position.length(), far = !inside && d > 60;
    const bare = !!st.bare; if (st.lines > 0.003 && !this.outline) { this.outline = new Outline(); this.root.add(this.outline.mesh); } this.outline?.set(st.lines || 0, st.res?.[0], st.res?.[1], st.exposure, st.day || 0); this.exterior.visible = !bare;
    this.interior.visible = !far && !bare; this.glass.visible = !far && !bare; this.air.visible = this.motes.visible = inside; this.ext.update(dt, t, st, far); this.air.material.uniforms.uThick.value = 1 - 0.85 * (st.space || 0) * (st.helm || 0); if (far) return;
    this._sync(); const S = this.S, br = this._colors(st, t), g = this._gain(st), sky = U.uSkyCol.value, hor = U.uHorCol.value, sun = U.uSunCol.value, sd = this._v.copy(U.uSunDir.value).applyMatrix3(this._m3.copy(S.uL2W.value).transpose());
    let flux = 0; for (const o of this.openings) flux += o.a * Math.max(0, o.n[0] * sd.x + o.n[1] * sd.y + o.n[2] * sd.z); this.bounce = 0.0020 * flux;
    S.uAmb.value.set(sky.x * 0.028 + hor.x * 0.028 + sun.x * this.bounce + 0.013 * g, sky.y * 0.028 + hor.y * 0.028 + sun.y * this.bounce * 0.86 + 0.0115 * g, sky.z * 0.028 + hor.z * 0.028 + sun.z * this.bounce * 0.7 + 0.0125 * g);
    const s = this._steam, w = S.uLampC.value[0]; s[0] = hor.x * 0.34 + w.x * 0.07; s[1] = hor.y * 0.34 + w.y * 0.07; s[2] = hor.z * 0.34 + w.z * 0.07;
    this.coffee.update(dt, t, st.brewing || 0, s, clamp(g * 1.3, 0.4, 1.2)); this.cup.update(dt, t, s); this.analyser.update(dt, t);
    const h = this.heart.userData, p = S.uPower.value; h.seed.material.uniforms.uPower.value = 1.15 * br * p; h.h.material.uniforms.uPower.value = 0.42 * br * p; h.gm.uniforms.uPower.value = 0.62 * br * p; h.seed.rotation.y = t * 0.12; h.seed.scale.setScalar(0.95 + 0.07 * br);
  }
}
