// The ship as a record of where you have been: what you planted stands in the trays, what you
// caught swims in the water column, what you kept is on the shelf, and the glass knows the weather.
// Also the coffee: which shot plays what, who pours, what colour it is.
import { colorsOf } from '../essence/self.js';
import * as THREE from '../three.js';
import { Mesher } from '../gfx/kit.js';
import { lit } from '../gfx/materials.js';
import { TINT } from '../essence/tones.js';
import { INK, mix, scale } from '../core/color.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { hash2, unit } from '../core/hash.js';
import { buildFlora } from '../life/flora.js';
import { buildMineral } from '../life/minerals.js';
import { blend, hex } from '../core/color.js';

const ROLE = { flower: 'flower', fungus: 'fungus', shrub: 'shrub', crystal: 'crystal', kelp: 'kelp', reed: 'reed', graft: 'flower' };
export const chordColor = (c) => blend(TINT, c.map((x) => x * x + 1e-4));
export class Home {
  constructor(game) { this.g = game; this.models = new Map(); this.trays = new Array(8).fill(null); this.shelf = new Array(12).fill(null); this.fish = []; this.todo = []; this.mat = null; this.dirty = true; }
  refresh() { this.dirty = true; }
  // one lamp for every door you went through, in its colour: the way you came
  bulbs() { const g = this.g, L = g.mods.string; if (!L || !g.ship?.interior) return; if (!this.string) { try { this.string = new L.LampString(g.ship.interior); } catch (e) { console.error('string:', e); return; } } this.string.set(g.path.slice(-40).map((x) => chordColor(x.chord))); }
  _model(spec, tall, mineral) {                                 // a plant or stone, in the cabin's light, at the height wanted
    const key = `${spec.seed}|${tall}`; let m = this.models.get(key); if (m) return m; const w = this.g.body?.world || this.g.lastWorld; if (!w) return null; const r = (mineral ? buildMineral : buildFlora)({ ...spec, size: spec.size || 0.5 }, w); m = new THREE.Mesh(r.lods[0], lit({ interior: true, doubleSide: r.doubleSide, wrap: 0.4 })); m.scale.setScalar(tall / Math.max(0.05, r.height)); const o = new THREE.Group(); o.add(m); this.models.set(key, o); if (this.models.size > 60) this.models.delete(this.models.keys().next().value); return o;
  }
  _keepsake(it) {                                               // what stands on the shelf
    const c = chordColor(it.chord); if (it.kind === 'crystal') return this._model({ ...it, id: it.seed, role: 'crystal', size: 1, glows: 1, colors: it.colors || { a: c, b: mix(c, INK.pale, 0.4), bark: INK.hull3, glow: c } }, 0.17, true);
    const b = new Mesher(), r = unit(hash2(it.seed, 3)); if (it.kind === 'water') { b.paint(scale(c, 0.8), { gloss: 1, glow: 0.35 }).lathe([[0, 0.005], [0.034, 0.006], [0.036, 0.05], [0.030, 0.068], [0, 0.069]], { sides: 10 }).paint(INK.bone, { gloss: 1 }).lathe([[0.012, 0.075], [0.012, 0.105], [0.016, 0.108]], { sides: 8 }).paint(INK.goldDeep).lathe([[0.011, 0.1], [0.012, 0.124], [0, 0.126]], { sides: 7 }); }
    else if (it.kind === 'note' || it.kind === 'answer') { b.paint(INK.hull1, { gloss: 0.6 }).lathe([[0.04, 0], [0.044, 0.012], [0.02, 0.026], [0, 0.028]], { sides: 9 }).paint(c, { glow: 1.6, gloss: 0.8 }); const n = 3 + (it.seed % 6); b.push().translate(0, 0.085, 0).ball(0.036, { detail: 2, warp: (p) => 1 + 0.28 * Math.cos(Math.atan2(p[0], p[2]) * n + p[1] * 3 * r) }).pop(); }
    else if (it.kind === 'fish') return null; else return this._model({ ...it, id: it.seed, role: ROLE[it.kind] || 'flower', size: 0.5, glows: 1, colors: it.colors || { a: c, b: mix(c, INK.pale, 0.4), bark: INK.hull3, glow: c } }, 0.2, false);
    const m = new THREE.Mesh(b.build({ crease: 50 }), lit({ interior: true })); const o = new THREE.Group(); o.add(m); return o;
  }
  update(dt, t) {
    if (this.strung !== this.g.path.length) { this.strung = this.g.path.length; this.bulbs(); } this.string?.update?.(dt, t);
    const g = this.g, S = g.ship; if (!S?.setContents) return; if (g.body) g.lastWorld = g.body.world; const now = Date.now() / 1000;
    if (this.dirty && (g.lastWorld)) { this.dirty = false; this.todo.length = 0; g.garden.forEach((e, i) => this.todo.push(() => { e.spec.colors = colorsOf(e.spec); this.trays[i] = this._model(e.spec, clamp(e.spec.size * 0.6, 0.18, 0.46), e.spec.role === 'crystal'); })); this.shelf.fill(null); g.shelf.slice(0, 12).forEach((it, i) => this.todo.push(() => { this.shelf[i] = this._keepsake(it); })); this.fish.length = 0; g.tank.forEach((f, i) => this.todo.push(() => { const M = g.mods.fish; if (!M?.makeFishModel || !f.spec) return; const m = M.makeFishModel({ ...f.spec, size: Math.min(0.24, 0.1 + (f.spec.size || 0.5) * 0.12) }, g.lastWorld, { interior: true }); this.fish.push({ m, o: m.root || m, a: i * 2.4, h: 0.2 + 0.7 * unit(hash2(f.seed, 1)), v: 0.16 + 0.2 * unit(hash2(f.seed, 2)), r: 0.35 + 0.4 * unit(hash2(f.seed, 3)) }); })); this.todo.push(() => S.setContents({ garden: this.trays, shelf: this.shelf, tank: this.fish.map((x) => x.o) })); }
    if (this.todo.length) { try { this.todo.shift()(); } catch (e) { console.error('home:', e); } }        // one a frame: nothing hitches
    if (g.mode !== 'foot' || g.walker.inside) this._elsewhere(S, dt, t);
    if (!(g.mode !== 'foot' || g.walker.inside)) return; g.garden.forEach((e, i) => { if (this.trays[i]) this.trays[i].scale.setScalar(0.08 + 0.92 * smooth(0, 90, now - e.t)); }); const V = S.slots?.tankVolume; if (V) for (const f of this.fish) { f.a += f.v * dt; const r = V.radius * f.r, y = V.height * (f.h + 0.06 * Math.sin(t * 0.3 + f.a)); f.o.position.set(Math.cos(f.a) * r, y, Math.sin(f.a) * r); f.o.rotation.y = -f.a; f.m.update?.(dt, t); }
  }
  // what you have recorded from elsewhere stands over the table in turn, a hand high, on a small dark plate
  _elsewhere(S, dt, t) {
    const L = this.g.echoes, M = this.g.mods.elsewhere, at = S.anchors?.table?.pos; if (!L?.length || !M || !at || !S.interior) return; const P = this.plate || (this.plate = (() => { const o = new THREE.Group(), b = new Mesher(); b.paint(INK.hull1, { gloss: 0.6 }).lathe([[0.062, 0], [0.066, 0.01], [0.05, 0.018], [0, 0.018]], { sides: 14 }).paint(hex('#91CBDE'), { glow: 1.1 }).disc(0.018, { y: 0.0195, sides: 8 }); o.add(new THREE.Mesh(b.build({ crease: 40 }), lit({ interior: true }))); o.position.set(at[0] + 0.32, at[1], at[2] + 0.02); S.interior.add(o); return { o, ghost: null, i: -1, t: 0, n: 0 }; })());
    P.t += dt; if (L.length !== P.n) { P.n = L.length; P.i = L.length - 1; P.t = 0; P.swap = true; } else if (P.t > 26 && L.length > 1) { P.t = 0; P.i = (P.i + 1) % L.length; P.swap = true; }
    if (P.swap && (!P.ghost || P.on < 0.05)) { P.swap = false; if (P.ghost) { P.o.remove(P.ghost.root); P.ghost.dispose(); } const e = L[P.i], G = P.ghost = new M.Ghost(e, { width: 0.0014, faces: false }), free = M.isFree(e.form), k = free ? 0.085 : e.form === 'sitter' ? 0.16 : 0.2; G.root.scale.setScalar(k); G.root.position.set(0, free ? 0.13 : e.form === 'sitter' ? 0.115 : 0.04, 0); P.o.add(G.root); P.on = 0; }
    if (!P.ghost) return; P.on = clamp((P.on || 0) + (P.swap ? -dt : dt) * 0.8, 0, 1); P.ghost.set(t, P.on, 0.55); P.ghost.root.rotation.y = t * 0.22;
  }
  // the coffee: s = the running scene, k = how far through the shot
  brewing(s, k) { const S = this.g.ship, b = s.shot.brew; if (b) s.brewing = lerp(b[0], b[1], k); else s.brewing = s.i > 0 ? 1 : 0; if (s.shot.pour) { S.placeCup?.('machine'); S.coffee?.pour?.(k, undefined, S.cup); } else if (s.poured !== undefined && s.i > s.poured) { S.coffee?.pour?.(0); S.placeCup?.('table'); s.poured = 1e9; } if (s.shot.pour) s.poured = s.i; }
  drink(b) { const S = this.g.ship, c = b?.parts?.length ? { color: scale(chordColor(b.chord), 0.5), glow: 0.5, tint: chordColor(b.chord) } : { color: [0.012, 0.007, 0.004], glow: 0 }; S.coffee?.setDrink?.(c); S.cup?.setDrink?.(c); }
  glass(W, alt, thick) { const S = this.g.ship; if (!S?.setGlass) return; const G = this._gl || (this._gl = { rain: 0, frost: 0, fog: 0 }), air = thick * smooth(2200, 800, alt); G.rain = W.falls === 'rain' ? W.rain * air : 0; G.frost = Math.min(0.65, (W.falls === 'snow' ? 0.25 + W.rain * 0.4 : 0) * air); G.fog = clamp((W.fog - 1.1) * 0.35, 0, 0.3) * air; S.setGlass(G); }
}
