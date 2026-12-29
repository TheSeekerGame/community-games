// What one has built on a world, and building it. The rules are in craft/build.js and craft/works.js, the shapes in ruins/built.js.
//   Built      a part of the place: draws the plots, is walked on (floor, push), hides the eye (sight), runs the machines (also for the time one was away)
//   Builder    the hands: B takes the builder out and puts it away, E builds, held it goes on, R turns, X other material, C the next part of a dome, F takes down, 1-9 or the wheel choose, Tab the next group
// Kept with the world: memory.built = [{ id, o, yaw, mats, p, next, at }]. All of what a piece took comes back when it is taken down.
import * as THREE from '../three.js';
import { builtMat } from '../ruins/surface.js';
import { frame, setFrame, toWorld, solidTop, solidPush, build, Glows } from '../ruins/parts.js';
import { chunk, rotor, itemShape } from '../ruins/built.js';
import { Plot, PIECES, GROUPS, TILE, STOREY, fitsPiece, middle, keyOf, girth, given, power, rate, hold, traits } from '../craft/build.js';
import { PARTS } from '../craft/design.js';
import { stuff } from '../craft/tool-model.js';
import { mix } from '../core/color.js';
import { DOMES, domeOf, isDome, heightAt, openings, spanOf, headroom, domeAt, tubeAt, lockAt, FAR } from '../craft/dome.js';
import { state, step, run, give, take, offered, lengthOf, stuck, HEAPS } from '../craft/works.js';
import { cast, LAYER } from '../gfx/materials.js';
import { DRAWN, sheet } from '../gfx/drawn.js';
import { bandOf, kindOf, lootOf } from '../craft/matter.js';
import { upOf } from '../craft/refine.js';
import { matterOf } from '../craft/finds.js';
import { veinsOf, spotOf } from '../ruins/finds.js';
import { gunSays, BASE } from './ward.js';
import { clamp, norm, dot, len } from '../core/math.js';
import { hash3 } from '../core/hash.js';

const SEE = 900, WARM = [1, 0.62, 0.3], ROOM = [0.95, 0.76, 0.55], COOL = [0.55, 0.85, 1], AWAY = 4 * 3600, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), cellOf = (p) => { const c = p.t === 'belt' ? [0, 0, 0] : middle(p); return p.t === 'belt' ? 'belts' : `${Math.floor(c[0] / 16)},${Math.floor(c[2] / 16)}`; };
const RED = (it) => ({ ...(it || {}), kind: it?.kind || 'scrap', tint: [0.75, 0.1, 0.06] }), END = (d) => ({ t: d.t, x: d.x, y: d.y, z: d.z, m: d.m, f: d.f, c: d.c });
export const bare = (it) => ({ uid: it.uid, kind: it.kind, seed: it.seed, species: it.species, chord: it.chord, depth: it.depth, tone: it.tone, veil: it.veil, from: it.from || null, tint: it.tint, colors: it.colors, props: it.props, name: it.name, ...(it.find ? { find: true } : {}), ...(it.grade ? { grade: it.grade } : {}), ...(it.refined ? { refined: it.refined, plain: it.plain, of: it.of, up: upOf(it), root: it.root } : {}) });

export class Built {
  constructor({ stage, terra, world, planet, bus, kept, game }) {
    Object.assign(this, { stage, terra, world, planet, bus, kept, game }); this.L = []; this.lights = []; this.glows = null; this.mat = null; this.tick = 0; this.shapes = new Map(); this.riders = []; for (const d of kept) this._open(d);
  }
  _open(d) { const o = { d, plot: new Plot(d), F: frame(norm(d.o), d.yaw), o: d.o, cells: new Map(), dirty: new Set(), turn: new Map(), near: false, t: 0 }; this.L.push(o); for (const p of d.p) o.dirty.add(cellOf(p)); if (d.at) { const s = clamp(Date.now() / 1000 - d.at, 0, AWAY); if (s > 5 && d.p.some((p) => PIECES[p.t].group === 'works')) o.made = run(o.plot, s, this.makes); } for (const c of o.dirty) this._clear(o, c); return o; }
  get makes() { return this.game.work.C.stat('refinery', 'makes', 2); }
  open(pos, yaw) { const d = { id: hash3(pos[0] | 0, pos[1] | 0, pos[2] | 0), o: pos.map((x) => +x.toFixed(3)), yaw: +yaw.toFixed(4), mats: [], p: [], next: 0 }; this.kept.push(d); return this._open(d); }
  close(o) { const i = this.L.indexOf(o); if (i >= 0) this.L.splice(i, 1); const k = this.kept.indexOf(o.d); if (k >= 0) this.kept.splice(k, 1); this._drop(o); }
  local(o, p) { const v = [p[0] - o.o[0], p[1] - o.o[1], p[2] - o.o[2]]; return [dot(v, o.F.x), dot(v, o.F.y), dot(v, o.F.z)]; }
  world3(o, q) { return toWorld(o.F, o.o, q); }
  turned(o, v) { return [dot(v, o.F.x), dot(v, o.F.y), dot(v, o.F.z)]; }
  // how high the ground is there, in the plot's own frame
  ground(o, x, z) { const w = this.world3(o, [x, 0, z]), l = len(w); return this.terra.R + this.terra.alt(w.map((c) => c / l)) - l; }
  _clear(o, c) { if (c === 'belts') return; const A = o.plot.d.p.filter((p) => cellOf(p) === c), P = A.filter((p) => !girth(p)).map(middle); for (const p of A) if (girth(p)) this.planet?.keepClear?.(this.world3(o, [p.x, 0, p.z]), girth(p) + 1.2); if (!P.length) return; const x = P.reduce((s, q) => s + q[0], 0) / P.length, z = P.reduce((s, q) => s + q[2], 0) / P.length, r = Math.max(...P.map((q) => Math.hypot(q[0] - x, q[2] - z))) + 2.9; this.planet?.keepClear?.(this.world3(o, [x, 0, z]), Math.min(14, r)); }
  touch(o, p) { const c = cellOf(p); o.dirty.add(c); if (p.t !== 'belt') { if (PIECES[p.t].slot === 'x') o.dirty.add('belts'); this._clear(o, c); for (const n of [p.a, p.b]) { const d = n && o.plot.piece(n); if (d && isDome(d)) o.dirty.add(cellOf(d)); } } o.v = (o.v || 0) + 1; }

  // the light in a dome, tinted by its core
  _warm(o, i) { const L = o.warm || (o.warm = []); return L[i] || (L[i] = mix(ROOM, stuff(o.d.mats[i]).glow, 0.4)); }

  // ---- drawing: a cell of sixteen meters at a time, made in the worker; what was just put there is drawn alone until that is ready
  _material() { if (!this.mat) { this.mat = builtMat(this.world, { grain: 0.35, fine: 2, moss: 0 }); this.mat.uniforms.uDissolve.value = 1; } return this.mat; }
  _pane() { if (!this.glass) { this.glass = builtMat(this.world, { grain: 0.05, fine: 2, moss: 0 }); this.glass.uniforms.uDissolve.value = 0.17; } return this.glass; }
  pieceArgs(o, p) {
    if (isDome(p)) { const R = DOMES[p.t].R * 0.84; return { ...p, open: openings(o.plot, p), feet: Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4; return clamp(p.y - this.ground(o, p.x + Math.sin(a) * R, p.z + Math.cos(a) * R) + 0.2, 0, 14); }) }; }
    if (p.t === 'lock') { const A = o.plot.piece(p.a); return A ? { ...p, A: END(A) } : null; }
    if (p.t === 'tube') { const A = o.plot.piece(p.a), B = o.plot.piece(p.b); if (!A || !B) return null; const T = spanOf(A, B); return { ...p, A: END(A), B: END(B), feet: T.len < 3 ? [] : [0.3, 0.7].map((k) => { const q = T.at(k); return [k, q[1] - this.ground(o, q[0], q[2]) + 0.2]; }).filter(([, h]) => h > 0.5 && h < 12) }; }
    if (p.t === 'floor' && p.k <= 0) { const y = p.k * STOREY; return { ...p, legs: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => clamp(y - this.ground(o, p.i * TILE + a * 1.82, p.j * TILE + b * 1.82) + 0.25, 0, 14)) }; } if (p.t === 'belt') { const A = o.plot.piece(p.a), B = o.plot.piece(p.b); if (!A || !B) return null; const w = Math.hypot(B.x - A.x, B.z - A.z), n = Math.floor(w / 5), feet = []; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t, y = A.y + (B.y - A.y) * t + 0.58, h = o.plot.ray([x, y - 0.05, z], [0, -1, 0], 6), g = h ? h.y : this.ground(o, x, z); if (y - g > 0.15 && y - g < 12) feet.push([t, y - g]); } return { ...p, A: { x: A.x, y: A.y, z: A.z }, B: { x: B.x, y: B.y, z: B.z }, feet }; } return p.t === 'stand' ? p : p.s ? { ...p, s: undefined } : p; }
  // drawn before all else: indoors the walls hide most of the world, and what is hidden need not be painted (2 ms)
  _put(o, geo, glass = null) { const m = new THREE.Mesh(geo, this._material()); m.renderOrder = -1; setFrame(m, o.F); this.stage.add(m, o.o, true); cast(m); if (glass) { const w = m.userData.glass = new THREE.Mesh(glass, this._pane()); setFrame(w, o.F); this.stage.add(w, o.o, true); this._sheer(w); } return m; }
  _sheer(w) { w.material = DRAWN.on ? sheet() : this._pane(); w.layers.set(DRAWN.on ? LAYER.FX : LAYER.WORLD); }      // in pixels a pane is dots, drawn it is laid over
  _rid(m) { if (!m) return; cast(m, false); this.stage.remove(m); m.geometry.dispose(); const w = m.userData.glass; if (w) { this.stage.remove(w); w.geometry.dispose(); } }
  loose(o, p) { const a = this.pieceArgs(o, p); if (!a) return; const g = chunk({ pieces: [a], mats: o.d.mats, seed: o.d.id, bake: false }); (o.loose || (o.loose = [])).push({ m: this._put(o, g.geo, g.glass), v: o.v, c: cellOf(p) }); }
  async _cell(o, c) {
    const v = o.v || 0, P = o.d.p.filter((p) => cellOf(p) === c).map((p) => this.pieceArgs(o, p)).filter(Boolean); o.dirty.delete(c); this.busy = (this.busy || 0) + 1; let g = null, w = null; try { if (P.length) { const r = await build('./built.js', 'chunk', [{ pieces: P, mats: o.d.mats, seed: o.d.id }]); g = r.geo; w = r.glass; } } catch (e) { console.error('built:', e); } this.busy--;
    if (this.gone || !this.L.includes(o)) { g?.dispose(); w?.dispose(); return; } this._rid(o.cells.get(c)); if (g) o.cells.set(c, this._put(o, g, w)); else o.cells.delete(c); if (o.loose) o.loose = o.loose.filter((l) => l.c !== c || l.v > v || (this._rid(l.m), false));
  }
  _drop(o) { for (const m of o.cells.values()) this._rid(m); for (const l of o.loose || []) this._rid(l.m); for (const m of o.turn.values()) this._rid(m); o.cells.clear(); o.turn.clear(); o.loose = null; for (const c of new Set(o.d.p.map(cellOf))) o.dirty.add(c); }
  update(dt, t, player) {
    const p = player.pos; this.tick++; this.lights.length = 0; let G = null; let ride = 0; if (this.sheer !== DRAWN.on) { this.sheer = DRAWN.on; for (const o of this.L) { for (const m of o.cells.values()) if (m.userData.glass) this._sheer(m.userData.glass); for (const l of o.loose || []) if (l.m.userData.glass) this._sheer(l.m.userData.glass); } }
    for (const o of this.L) {
      const d = far(p, o.o); if (d > SEE * 1.15) { if (o.cells.size) this._drop(o); this._run(o, dt); continue; } if (o.dirty.size && (this.busy || 0) < 2) this._cell(o, o.dirty.values().next().value); this._run(o, dt); if (d > 160) continue; if (!G) G = (this.glows || (this.glows = new Glows(this.stage, 48, { night: false }))).begin(p);
      const Q = this.local(o, p); for (const x of o.d.p) {
        if (isDome(x)) { const D = domeOf(o.d.mats, x), l = Math.hypot(x.x - Q[0], x.z - Q[2]); if (l < 45) this.lights.push({ pos: this.world3(o, [x.x, x.y + Math.min(D.H * 0.62, DOMES[x.t].H * 0.8), x.z]), color: this._warm(o, x.c ?? x.m), radius: D.R * 2.1, d: Math.max(0, l - D.R) }); continue; }
        if (x.t === 'mast') { G.add(this.world3(o, [x.x, x.y + 9, x.z]), COOL, 1.1, 0.9); continue; }
        if (x.t === 'lamp' || x.t === 'hearth') { const q = [x.x, x.y + (x.t === 'lamp' ? 1.55 : 0.35), x.z], w = this.world3(o, q), fl = x.t === 'hearth' ? 0.8 + 0.2 * Math.sin(t * 9 + x.n) * Math.sin(t * 5.3 + x.n * 2) : 1; G.add(w, WARM, x.t === 'lamp' ? 0.6 : 0.8, 0.8 * fl); const l = Math.hypot(q[0] - Q[0], q[1] - Q[1], q[2] - Q[2]); if (l < 45) this.lights.push({ pos: w, color: WARM.map((c) => c * (x.t === 'lamp' ? 0.75 : 0.9) * fl), radius: 10, d: l }); }
        else if (x.t === 'collector' || x.t === 'refiner' || x.t === 'pocket') { let m = o.turn.get(x.n); if (!m) { m = new THREE.Mesh(rotor(x.t, o.d.mats[x.m]), this._material()); /* what turns */ this.stage.add(m, this.world3(o, [x.x, x.y + (x.t === 'collector' ? 0.02 : x.t === 'pocket' ? 0.63 : 1.36), x.z]), true); setFrame(m, o.F); m.userData.q = m.quaternion.clone(); cast(m); o.turn.set(x.n, m); } if (x.core) G.add(this.world3(o, [x.x, x.y + (x.t === 'collector' ? 1.65 : 1.2), x.z]), WARM, 1.5, 1); const s = state(x), on = x.t !== 'refiner' ? s.it && s.n < hold(o.plot, x) : s.t > 0; if (on) { m.userData.a = (m.userData.a || 0) + dt * (x.t === 'collector' ? 2.4 : 3.4) * Math.min(2.5, rate(o.plot, x)); m.quaternion.copy(m.userData.q).multiply(SPIN.setFromAxisAngle(UP, m.userData.a)); } }
        else if (x.t === 'gun') this._gun(o, x, dt, G);
        else if (x.t === 'belt') { const a = o.plot.piece(x.a), b = o.plot.piece(x.b); if (!a || !b) continue; const W = Math.hypot(b.x - a.x, b.z - a.z) || 1; for (const r of state(x).on) { if (ride >= 40) break; const k = (0.7 + (W - 1.4) * r.k) / W; this._rider(ride++, r.it, this.world3(o, [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * r.k + 0.79, a.z + (b.z - a.z) * k]), o); } }
      }
      for (const [n, m] of o.turn) if (!o.plot.piece(n)) { this._rid(m); o.turn.delete(n); }
    }
    for (let i = ride; i < this.riders.length; i++) this.riders[i].visible = false; if (this.lights.length > 4) { this.lights.sort((a, b) => a.d - b.d); this.lights.length = 4; } if (this.shines?.length && !G) G = (this.glows || (this.glows = new Glows(this.stage, 48, { night: false }))).begin(p); if (this.shines) { for (const q of this.shines) G.add(q, WARM, 0.5, 0.9); this.shines.length = 0; } if (G) G.end(); else if (this.glows) { this.glows.begin(p); this.glows.end(); }
  }
  // a gun looks where it shoots, or outwards when there is nobody
  _gun(o, x, dt, G) {
    const at = this.world3(o, [x.x, x.y + 0.78, x.z]), S = this.game.ward?.gun(o, x), A = o.plot.piece(x.a); let m = o.turn.get(x.n); if (!m) { m = new THREE.Mesh(rotor('gun', o.d.mats[x.m]), this._material()); this.stage.add(m, at, true); cast(m); m.userData.at = at; m.userData.d = null; o.turn.set(x.n, m); }
    const r = x.r * Math.PI / 180, u = o.F.y, out = [0, 1, 2].map((i) => o.F.x[i] * Math.sin(r) + o.F.z[i] * Math.cos(r)), to = S?.aim ? norm([0, 1, 2].map((i) => S.aim[i] - at[i])) : out, d = m.userData.d || (m.userData.d = out.slice()), k = 1 - Math.exp(-dt * (S?.aim ? 12 : 1.5)); for (let i = 0; i < 3; i++) d[i] += (to[i] - d[i]) * k; const z = norm(d), X = norm([u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]), y = [z[1] * X[2] - z[2] * X[1], z[2] * X[0] - z[0] * X[2], z[0] * X[1] - z[1] * X[0]]; setFrame(m, { x: X, y, z }); if (S) S.kick = Math.max(0, (S.kick || 0) - dt * 5); const c = (S?.kick || 0) * 0.16; for (let i = 0; i < 3; i++) m.userData.at[i] = at[i] - z[i] * c; if (A?.tank) G.add(at, A.tank.potion.tint, 0.9, 0.9);
  }
  // unseen: only the machines
  work(dt) { for (const o of this.L) this._run(o, dt); }
  _run(o, dt) { o.t += dt; if (o.t < 0.25) return; step(o.plot, Math.min(o.t, 1), this.makes); o.t = 0; o.d.at = Math.round(Date.now() / 1000); }
  _rider(i, it, pos, o) { const k = it.species ?? it.seed; let g = this.shapes.get(k); if (!g) this.shapes.set(k, g = itemShape(it)); let m = this.riders[i]; if (!m) { m = this.riders[i] = new THREE.Mesh(g, this._material()); m.userData.at = [0, 0, 0]; this.stage.add(m, m.userData.at); } m.geometry = g; m.visible = true; const a = m.userData.at; a[0] = pos[0]; a[1] = pos[1]; a[2] = pos[2]; setFrame(m, o.F); }

  // ---- under one's feet, and in one's way
  floor(p, reach = 0.7) { let best = null; const l = len(p); for (const o of this.L) { if (Math.abs(p[0] - o.o[0]) > 400 || far(p, o.o) > 400) continue; const q = this.local(o, p), h = solidTop(o.plot.solids(q[0], q[2]), q, reach); if (h > -1e8) { const w = l + h - q[1]; if (best === null || w > best) best = w; } } return best; }
  push(p, r) {
    for (const o of this.L) { if (Math.abs(p[0] - o.o[0]) > 400 || far(p, o.o) > 400) continue; const q = this.local(o, p), S = o.plot.solids(q[0], q[2]); if (!S.length) continue; const x = q[0], y = q[1], z = q[2]; solidPush(S, q, r);
      for (const s of S) if (s.dome) { if (y > s.y - 0.6 && y < headroom(s, x, z) + 1) q[1] = Math.min(q[1], Math.max(s.y, headroom(s, q[0], q[2]))); } else if (s.roof) { if (s.y0 > y + 0.9 && y + 1.68 > s.y0 && Math.hypot(q[0] - s.x, q[2] - s.z) < 1.3) q[1] = Math.min(q[1], s.y0 - 1.68); } else if (!s.soft && !s.r && s.y0 > y + 0.9 && y + 1.68 > s.y0 && Math.abs(q[0] - s.x) < s.w / 2 && Math.abs(q[2] - s.z) < s.d / 2) q[1] = Math.min(q[1], s.y0 - 1.68);      /* the ceiling, for whoever jumps under it */
      if (q[0] !== x || q[1] !== y || q[2] !== z) { const w = this.world3(o, q); p[0] = w[0]; p[1] = w[1]; p[2] = w[2]; } }
  }
  sight(a, b) { let k = 1; for (const o of this.L) if (far(a, o.o) < 300) k = Math.min(k, o.plot.sight(this.local(o, a), this.local(o, b))); return k; }
  // where a ship may not come down: around every piece
  taken(p) { const L = []; for (const o of this.L) if (far(p, o.o) < 3000) for (const q of o.d.p) if (q.t !== 'belt') L.push({ pos: this.world3(o, middle(q)), radius: -31 - girth(q) }); return L; }
  // what stands on this world, by name, and where one would come to stand in it: on a floor, clear of walls and furniture; without a floor, beside it
  homes() { return this.L.filter((o) => o.d.p.length > 2 || o.d.p.some(isDome)).map((o) => { const n = (f) => o.d.p.filter(f).length, w = n((p) => PIECES[p.t].group === 'works'), C = o.d.p.filter((p) => p.t !== 'belt').map(middle), c = [0, 1, 2].map((i) => C.reduce((s, q) => s + q[i], 0) / C.length); return { id: o.d.id, o, name: n(isDome) ? 'Base' : n((p) => p.t === 'roof' || p.t === 'corner') ? 'House' : w * 2 > o.d.p.length ? 'Machines' : 'Building', c, pos: this.world3(o, [c[0], 0, c[2]]) }; }); }
  arrive(h) {
    const o = h.o, c = h.c; let best = null, bd = 1e9; for (const f of o.d.p) if ((f.t === 'floor' && f.k >= 0) || isDome(f)) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const m = isDome(f) ? [f.x, f.y, f.z] : middle(f), q = [m[0] + a, m[1], m[2] + b], was = q.slice(); if (o.plot.sight([q[0], q[1] + 1.6, q[2]], [q[0], q[1] + 0.3, q[2]]) < 1) continue; solidPush(o.plot.solids(q[0], q[2]), q, 0.5); if (Math.hypot(q[0] - was[0], q[1] - was[1], q[2] - was[2]) > 0.01) continue; const d = Math.hypot(q[0] - c[0], q[2] - c[2]) + (f.k || 0) * 30 + (o.plot.under([q[0], q[1] + 0.1, q[2]]) ? 0 : 12); if (d < bd) { bd = d; best = q; } }
    if (!best) { let x = c[0], z = c[2] - 3; for (let i = 0; i < 24; i++) { const q = [x, this.ground(o, x, z), z], w = q.slice(); solidPush(o.plot.solids(x, z), q, 0.6); if (Math.hypot(q[0] - w[0], q[2] - w[2]) < 0.01) break; z -= 1; } best = [x, this.ground(o, x, z), z]; }
    const to = Math.hypot(c[0] - best[0], c[2] - best[2]) > 0.8 ? [c[0], best[1], c[2]] : [best[0], best[1], best[2] + 1], p = this.world3(o, [best[0], best[1] + 0.05, best[2]]); return { pos: p, look: norm(this.world3(o, to).map((x, i) => x - p[i])) };
  }
  indoors(p) { for (const o of this.L) if (far(p, o.o) < 300 && o.plot.indoors(this.local(o, p))) return true; return false; }
  under(p) { return this.L.some((o) => far(p, o.o) < 300 && o.plot.under(this.local(o, p))); }
  // ---- what E does here
  targets(pos, reach, add) {
    for (const o of this.L) { if (far(pos, o.o) > 300) continue; const q = this.local(o, pos); for (const x of o.d.p) {
      if (this.game.ward && isDome(x) && Math.hypot(x.x - q[0], x.z - q[2]) < DOMES[x.t].R + 4 && Math.abs(x.y - q[1]) < 4) { this.game.ward.targets(o, x, add, null); continue; } const s = PIECES[x.t]; if (s.slot !== 'x' || Math.abs(x.x - q[0]) > 4 || Math.abs(x.z - q[2]) > 4 || Math.abs(x.y - q[1]) > 3) continue; const at = (h) => this.world3(o, [x.x, x.y + h, x.z]); if (x.t === 'chair' || x.t === 'bench' || x.t === 'bed') { const a = x.r * Math.PI / 180; add({ type: 'seat', pos: at(0.47), reach: reach + 0.6, bias: 0.4, ruin: { pos: at(0.47), seat: true, facing: [0, 1, 2].map((i) => o.F.x[i] * Math.sin(a) + o.F.z[i] * Math.cos(a)) } }); }
      else if (x.t === 'hearth') add({ type: 'hearth', pos: at(0.7), reach: reach + 0.8, bias: 0.6, name: 'Hearth', verb: 'brew' }); else if (x.t === 'lure') this.game.ward?.targets(o, x, add, at); else if (x.t === 'table') add({ type: 'works', pos: at(0.8), reach: reach + 0.9, bias: 0.4, name: 'Workshop', verb: 'open' }); else if (x.t === 'box') add({ type: 'chest', pos: at(0.6), reach: reach + 0.8, bias: 0.6, name: 'Box', verb: 'open', o, x });
      else if (x.t === 'pocket') { const it = offered(x); add({ type: 'output', pos: at(0.35), reach: reach + 0.8, bias: 0.5, name: `Small collector: ${state(x).it?.name || ''}`, verb: it ? `take ${it.count} ${it.name}` : 'pick up', o, x }); }
      else if (x.t === 'collector' || x.t === 'refiner') { const it = offered(x), st = state(x); add({ type: 'output', pos: at(1), reach: reach + 1, bias: 0.6, name: x.t === 'collector' ? `Collector: ${st.it?.name || 'nothing here'}` : `Refiner: ${st.L.length === 2 ? st.L.map((y) => y.name).join(' + ') : 'bring two materials by belt'}`, verb: it ? `take ${it.count} ${it.name}` : '', o, x }); }
    } }
  }
  // a light over somebody's head, for this one moment (game/pet.js)
  shine(p) { (this.shines || (this.shines = [])).push(p); }
  // machines that stand still, near by, and why
  stuck(pos, r, out) { out.length = 0; for (const o of this.L) { if (o.d.pocket || far(pos, o.o) > 120) continue; const q = this.local(o, pos); for (const x of o.d.p) { if (PIECES[x.t].group !== 'works' || Math.hypot(x.x - q[0], x.z - q[2]) > r) continue; const s = stuck(o.plot, x); if (s) out.push({ ...s, pos: this.world3(o, [x.x, x.y + (x.t === 'box' ? 1.2 : 2.5), x.z]) }); } } return out; }
  get size() { return this.L.reduce((s, o) => s + o.d.p.length, 0); }
  dispose() { this.gone = true; for (const o of this.L) { o.d.at = Math.round(Date.now() / 1000); this._drop(o); } for (const m of this.riders) this.stage.remove(m); for (const g of this.shapes.values()) g.dispose(); this.glows?.dispose(); this.mat?.userData.sm?.dispose(); this.mat?.dispose(); this.glass?.userData.sm?.dispose(); this.glass?.dispose(); this.L.length = 0; }
}
const SPIN = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export class Builder {
  bare(it) { return bare(it); }
  constructor(game) { this.g = game; this.on = false; this.group = 'build'; this.sel = { build: 'dome1', home: 'lamp', works: 'collector' }; this.turn = 0; this.mkey = ''; this.part = 'm'; this.mix = {}; this.c = null; this.from = null; this.holo = null; this.wait = 0; this.t = 0; this.cache = new Map(); }
  get can() { return this.g.work.C.has('builder'); }
  get B() { return this.g.place?.parts.build || null; }
  get type() { return this.sel[this.group]; }
  // the furniture and the machines come with the first room, the refiner with the refinery
  get groups() { const n = this.count, W = n.collector || n.box || n.floor || this._first1 || this.g.goals?.done?.roof || this.g.work.C.has('refinery'); return GROUPS.filter(([id]) => id === 'build' || W); }
  get count() { return this.g.known.pieces || (this.g.known.pieces = {}); }
  toggle(on = !this.on) { const g = this.g; if (on && (!this.can || g.mode !== 'foot' || g.walker.inside || !this.B || g.ride?.on)) return false; if (on === this.on) return true; this.on = on; this.from = null; g.work.stop(); g.acts.target = null; g.walker.sitting = false; this._show(null); g.bus.emit(on ? 'ui-open' : 'ui-close', { name: 'build' }); if (!on) g.save(); return true; }

  // ---- matter: what one carries, and what lies in the boxes of the plot one is at
  heaps(part = PIECES[this.type].parts ? this.part : null) { const M = new Map(), at = this.o, L = [...this.g.satchel]; if (at) for (const x of at.d.p) if (x.t === 'box') L.push(...state(x).L); for (const it of L) { if (!fitsPiece(this.type, it, part)) continue; const k = `${it.kind}${it.species ?? it.seed}`, h = M.get(k); if (h) h.count += it.count || 1; else M.set(k, { k, it, count: it.count || 1 }); } return [...M.values()].sort((a, b) => b.count - a.count); }
  // the three a dome is of: what was chosen, or else what there is most of and is not in it yet. used: how many of a heap the parts before it take
  trio(extra = 0) {
    const P = PIECES[this.type].parts, used = new Map(), out = []; for (const [id, name] of PARTS) { const n = P[id] + (id === 'm' ? extra : 0), H = this.heaps(id), left = (h) => h.count - (used.get(h.k) || 0), h = H.find((x) => x.k === this.mix[id]) || H.find((x) => !used.has(x.k) && left(x) >= n) || H.find((x) => left(x) >= n) || H[0] || null, has = h ? left(h) : 0; if (h) used.set(h.k, (used.get(h.k) || 0) + n); out.push({ id, name, n, h, has: Math.max(0, has) }); } return out;
  }
  _lack(T) { const x = T.find((q) => !q.h || q.has < q.n); if (!x) return ''; const S = PIECES[this.type]; return x.h ? `The ${x.name} needs ${x.n}, you have ${x.has}` : x.id === 'f' && S.needs ? `The frame needs material with ${Object.entries(S.needs).map(([a, b]) => `${a} ${b}`).join(', ')}` : 'Needs wood, stone, metal or crystal'; }
  get matter() { const D = PIECES[this.type].parts; if (D) return this.trio().find((x) => x.id === this.part).h; const H = this.heaps(), n = PIECES[this.type].n; return H.find((h) => h.k === this.mkey) || H.find((h) => h.count >= n) || H[0] || null; }
  pay(h, n) { const g = this.g, same = (x) => `${x.kind}${x.species ?? x.seed}` === h.k, L = [g.satchel]; if (this.o) for (const x of this.o.d.p) if (x.t === 'box') L.push(state(x).L); for (const A of L) for (let i = A.length - 1; i >= 0 && n > 0; i--) if (same(A[i])) { const m = Math.min(n, A[i].count || 1); A[i].count = (A[i].count || 1) - m; n -= m; if (A[i].count <= 0) A.splice(i, 1); } g.work.changed = true; g.face.contents(); return n <= 0; }
  _mat(o, it) { const k = `${it.kind}${it.species ?? it.seed}`; let i = o.d.mats.findIndex((m) => `${m.kind}${m.species ?? m.seed}` === k); if (i < 0) { o.d.mats.push(bare(it)); i = o.d.mats.length - 1; } return i; }

  // ---- a frame of it. -> true: the hands are taken
  update(dt) {
    const g = this.g, I = g.input, w = g.walker; if (!this.on) return false; if (g.mode !== 'foot' || w.inside || !this.B || g.ride?.on || g.scene) { this.toggle(false); return false; } this.t += dt; this.wait -= dt; w.sitting = false;
    if (I.hit('back')) { if (this.from) this.from = null; else { this.toggle(false); return true; } } const Gs = this.groups, L = this.list; if (I.hit('sense') || (I.last === 'pad' && I.hit('codex'))) { this.group = Gs[(Gs.findIndex(([id]) => id === this.group) + 1) % Gs.length][0]; this.from = null; g.bus.emit('ui-move', {}); }
    let k = L.indexOf(this.type); const was = k; if (I.wheel) { this.roll = (this.roll || 0) + I.wheel; if (Math.abs(this.roll) >= 1) { k = (k + Math.sign(this.roll) + L.length) % L.length; this.roll = 0; } } for (let i = 0; i < 10; i++) if (I.hit(`n${i}`) && i < L.length) k = i; if (I.last === 'pad' && (I.hit('view') || I.hit('sit'))) k = (k + (I.hit('sit') ? 1 : L.length - 1)) % L.length; if (k !== was) this.choose(L[k]);
    if (I.hit('alt1')) { this.turn++; g.bus.emit('ui-move', {}); } if (I.hit('down')) { const H = this.heaps(), i = H.findIndex((h) => h.k === (this.matter?.k || '')); if (H.length) { const k = H[(i + 1) % H.length].k; if (PIECES[this.type].parts) { for (const x of this.trio()) if (x.h) this.mix[x.id] = x.h.k; this.mix[this.part] = k; } else this.mkey = k; } g.bus.emit('ui-move', {}); }
    if (!PIECES[this.type].parts && this.coreable && I.hit(I.last === 'pad' ? 'land' : 'sit')) this.core();
    if (PIECES[this.type].parts && (I.hit(I.last === 'pad' ? 'land' : 'sit'))) this.pick(PARTS[(PARTS.findIndex(([id]) => id === this.part) + 1) % PARTS.length][0]);
    this._aim(); const c = this.c; if (I.down.has('ring')) { if ((I.hit('ring') || this.wait <= 0) && this.hitPiece) { this.wait = 0.32; this.remove(this.hitPiece.o, this.hitPiece.p); } else if (I.hit('ring')) g.bus.emit('ui-no', {}); this.lack = ''; }
    else if (I.hit('use') || (I.down.has('use') && this.wait <= 0 && this.held === this.type && c?.ok && PIECES[this.type].old)) { this.held = this.type; this.wait = I.hit('use') ? 0.34 : 0.1; if (c?.ok) this.place(c); else if (I.hit('use')) { g.bus.emit('ui-no', {}); if (c?.why) g.face.tell(c.why); } } if (!I.down.has('use')) this.held = null; g.acts.lookAt = c?.w || null; return true;
  }
  pick(id) { this.part = id; this.g.bus.emit('ui-move', {}); }
  get list() { const has = this.g.known.keep?.length; return Object.keys(PIECES).filter((id) => PIECES[id].group === this.group && !PIECES[id].old && !PIECES[id].hid && (id !== 'stand' || has) && (id !== 'refiner' || this.count.refiner || this.g.work.C.has('refinery')) && ((id !== 'tube' && id !== 'lock' && id !== 'mast' && id !== 'gun') || this._first1) && (id !== 'lure' || this.count.gun || this.count.lure)); }
  // what goes with a dome is shown when there has been one
  get _first1() { const n = this.count; return n.dome1 || n.dome2 || n.dome3 || this.g.goals?.done?.dome; }
  choose(id) { this.sel[this.group] = id; this.from = null; this.g.bus.emit('ui-move', {}); }

  // ---- where it would stand
  _aim() {
    const g = this.g, B = this.B, w = g.walker, E = g.stage.eye, L = g._look; this.c = null; this.hitPiece = null; let o = null, od = 1e9; for (const q of B.L) { if (q.d.pocket) continue; const d = this._reach(q, w.pos); if (d < od) { od = d; o = q; } } this.o = od < 26 ? o : null; const t = this.type, slot = PIECES[t].slot, h = this.matter, dir = [L.x, L.y, L.z]; let c = null, n = PIECES[t].n;
    if (slot === 'o') c = this._dome(this.o, dir); if ('lkg'.includes(slot) && !this.o?.d.p.some(isDome)) c = { o: this.o, p: null, why: 'Build a dome first' };
    if (this.o) { const e = B.local(o, E), d = B.turned(o, dir), me = B.local(o, w.pos); this.hitPiece = this._pointed(o, e, d, me);
      const H = this.hitPiece; if (!c && slot === 'x' && PIECES[t].group === 'works' && H?.p.t === t && H.a < 0.1 && h) { const p = H.p, same = p.m === this._peek(o, h); if (!same || this.turn === 0) c = { o, p, swap: p, c: [p.x, p.y, p.z], w: B.world3(o, [p.x, p.y, p.z]), why: same ? 'It is made of this. Choose another material' : '' }; }
      if (c) { /* where a dome goes is known, and what is made anew stands already */ } else if (slot === 'b') c = this._belt(o, e, d, me); else if (slot === 'l') c = this._tube(o, d, me); else if (slot === 'k') c = this._lock(o, d, me); else if (slot === 'g') c = this._roof(o, me); else if (slot !== 'x' && slot !== 'o') { const face = Math.round(Math.atan2(d[0], d[2]) / (Math.PI / 2)); let best = 0.62; for (const s of o.plot.spots(t, me, g.work.C.stat('builder', 'reach', 11), this.turn, face)) { if (s.same && s.old.m === this._peek(o, h)) continue; const v = [s.c[0] - e[0], s.c[1] - e[1], s.c[2] - e[2]], l = Math.hypot(...v) || 1, a = Math.acos(clamp(dot(v, d) / l, -1, 1)) + l * 0.012 + (s.old ? 0.07 : 0); if (a < best) { best = a; c = { o, p: s }; } } } }
    if (!c && slot === 'x') c = this._loose(o && od < 26 ? o : null, E, dir); if (!c && t === 'floor' && (!this.o || od > 12)) c = this._first(E, dir);
    if (c) { const p = c.p; n = c.n || n; if (c.o && p && p.x === undefined && slot !== 'b') { c.c = middle(p); c.w = B.world3(c.o, c.c); if (slot === 'f') { const top = Math.max(...[[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([a, b]) => B.ground(c.o, c.c[0] + a * 1.7, c.c[2] + b * 1.7))); if (top > c.c[1] - 0.02) c.why = 'The ground is in the way'; } } if (c.w && g.flight.state === 'landed' && far(c.w, g.flight.pos) < (slot === 'x' ? 6 : 9 + (p ? girth(p) : 0))) c.why = 'Too close to the ship'; if (PIECES[t].parts) { c.T = this.trio(c.link ? PIECES.tube.n : 0); const lack = this._lack(c.T); if (lack) c.why = lack; } else if (!h || h.count < n) c.why = h ? `Needs ${n}, you have ${h.count}` : PIECES[t].needs ? `Needs material with ${Object.entries(PIECES[t].needs).map(([a, b]) => `${a} ${b}`).join(', ')}` : 'Needs wood, stone, metal or crystal'; const cw = c.w && g.place.parts.caves?.why?.(c.w, w.pos); if (cw) c.why = cw; c.ok = !c.why; }
    this.c = c; this._show(c);
  }
  _peek(o, h) { if (!h) return -1; return o.d.mats.findIndex((m) => `${m.kind}${m.species ?? m.seed}` === h.k); }
  // ---- domes: the new one stands before the one who builds it, and a tube joins it to the nearest when that is near enough
  _plan(v, dir) { const d = this.B.turned(v, dir), l = Math.hypot(d[0], d[2]) || 1; return { x: d[0] / l, z: d[2] / l }; }
  _dome(o, dir) {
    const g = this.g, B = this.B, w = g.walker, T = g.place.terra, t = this.type, v = o || { o: w.pos.map((x) => x / len(w.pos) * (T.R + T.alt(norm(w.pos)))), F: frame(norm(w.pos), 0) }, me = B.local(v, w.pos), at = { x: me[0], z: me[2] }, low = T.sea !== null ? T.sea + T.R - len(v.o) + 0.5 : -1e9, around = (o?.d.p || []).filter((p) => PIECES[p.t].slot !== 'b' && !PIECES[p.t].slot.match(/[olkg]/)).map((p) => { const m = middle(p); return [m[0], m[2], PIECES[p.t].slot === 'x' ? 1 : 3]; });
    const c = domeAt(o?.plot || null, t, at, this._plan(v, dir), (x, z) => B.ground(v, x, z), low, this.turn, around), p = c.p, w3 = B.world3(v, [p.x, p.y, p.z]); return { o: o || null, ...(o ? {} : { fresh: { pos: v.o.slice(), ang: 0 }, virtual: v }), p, link: c.link, c: [p.x, p.y, p.z], w: w3, why: c.why, n: PIECES[t].n + (c.link ? PIECES.tube.n : 0) };
  }
  // the dome one is in or by, and the one looked at
  _near(o, me) { let A = null, b = 1e9; for (const q of o.d.p) if (isDome(q)) { const k = Math.hypot(q.x - me[0], q.z - me[2]) - DOMES[q.t].R; if (k < b) { b = k; A = q; } } return A; }
  _tube(o, d, me) { const A = this._near(o, me); let B = null, best = 0.7; for (const q of o.d.p) if (isDome(q) && q !== A) { const x = q.x - me[0], z = q.z - me[2], l = Math.hypot(x, z), a = Math.acos(clamp((x * d[0] + z * d[2]) / (l * Math.hypot(d[0], d[2]) || 1), -1, 1)); if (a < best && l < FAR + DOMES[A.t].R * 2 + DOMES[q.t].R + 6) { best = a; B = q; } } if (!B) return { o, p: null, why: 'Look at another dome' }; const c = tubeAt(o.plot, A, B, (x, z) => this.B.ground(o, x, z)); return { o, p: c.p, c: [c.p.x, c.p.y, c.p.z], w: this.B.world3(o, [c.p.x, c.p.y, c.p.z]), why: c.why }; }
  // where the look, seen from above, meets the wall of the dome; from outside: the side one stands at
  _lock(o, d, me) { const A = this._near(o, me), R = DOMES[A.t].R, x = me[0] - A.x, z = me[2] - A.z, l = Math.hypot(d[0], d[2]) || 1, u = d[0] / l, v = d[2] / l, k = x * u + z * v, q = k * k - (x * x + z * z - R * R), out = x * x + z * z > R * R; if (Math.hypot(x, z) > R + 8) return { o, p: null, why: 'Go to a dome' }; const s = q < 0 ? null : out ? -k - Math.sqrt(q) : -k + Math.sqrt(q), a = s === null || s < 0 ? Math.atan2(x, z) : Math.atan2(x + u * s, z + v * s), c = lockAt(o.plot, A, a, (i, j) => this.B.ground(o, i, j)); return { o, p: c.p, c: [c.p.x, c.p.y, c.p.z], w: this.B.world3(o, [c.p.x, c.p.y, c.p.z]), why: c.why }; }
  // the next free place on the roof of the dome one is by; with none left, the oldest gun there is made anew
  _roof(o, me) {
    const A = this._near(o, me); if (Math.hypot(me[0] - A.x, me[2] - A.z) > DOMES[A.t].R + 10) return { o, p: null, why: 'Go to a dome' }; const N = BASE[A.t].guns, L = o.d.p.filter((p) => p.t === 'gun' && p.a === A.n), m = this._peek(o, this.matter); if (L.length >= N) { const old = L.find((p) => p.m !== m); return { o, p: old || L[0], swap: old || L[0], c: [L[0].x, L[0].y, L[0].z], w: this.B.world3(o, [(old || L[0]).x, (old || L[0]).y, (old || L[0]).z]), why: old ? '' : N > 1 ? 'Its roof is full' : 'One gun is all a small dome holds' }; }
    let i = 0; while (L.some((p) => p.i === i)) i++; const D = domeOf(o.d.mats, A), r = A.r + 180 + i * 360 / N, d = N > 1 ? D.R * 0.42 : 0, a = r * Math.PI / 180, p = { t: 'gun', a: A.n, i, x: +(A.x + Math.sin(a) * d).toFixed(3), y: +(A.y + heightAt(D, d)).toFixed(3), z: +(A.z + Math.cos(a) * d).toFixed(3), r: ((r % 360) + 360) % 360 }; return { o, p, c: [p.x, p.y, p.z], w: this.B.world3(o, [p.x, p.y, p.z]), why: '' };
  }
  _reach(o, p) { const q = this.B.local(o, p); let b = 1e9; for (const x of o.d.p) { if (x.t === 'belt') continue; const c = middle(x), d = Math.max(0, Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) - (isDome(x) ? DOMES[x.t].R : 0)); if (d < b) b = d; if (b < 5) return b; } return b; }
  _pointed(o, e, d, me) { let best = 0.3, r = null; for (const p of o.d.p) { const c = p.t === 'belt' ? this._half(o, p) : middle(p); if (!c || Math.hypot(c[0] - me[0], c[1] - me[1], c[2] - me[2]) > 11 + (isDome(p) ? DOMES[p.t].R : 0)) continue; const v = [c[0] - e[0], c[1] - e[1], c[2] - e[2]], l = Math.hypot(...v) || 1; let q = Math.acos(clamp(dot(v, d) / l, -1, 1)); if (PIECES[p.t].group === 'works' && p.t !== 'belt') for (const h of [0.6, 1.2]) { const z = [v[0], v[1] + h, v[2]], m = Math.hypot(...z) || 1; q = Math.min(q, Math.max(0, Math.acos(clamp(dot(z, d) / m, -1, 1)) - 0.5 / m)); } const a = q + l * 0.012; if (a < best) { best = a; r = { o, p, c, a: q }; } } return r; }
  _half(o, p) { const a = o.plot.piece(p.a), b = o.plot.piece(p.b); return a && b ? [(a.x + b.x) / 2, (a.y + b.y) / 2 + 0.7, (a.z + b.z) / 2] : null; }
  // where the look meets the ground, not far
  _soil(E, d, max = 15) { const T = this.g.place.terra; for (let l = 1; l < max; l += 0.35) { const p = E.map((c, i) => c + d[i] * l), r = len(p); if (r < T.R + T.alt(p.map((c) => c / r))) return { p, l }; } return null; }
  _ahead(d, m) { const p = this.g.walker.pos, u = norm(p), k = dot(d, u), f = norm(d.map((c, i) => c - u[i] * k)); return p.map((c, i) => c + f[i] * m); }
  _first(E, d) {
    const g = this.g, B = this.B, T = g.place.terra, w = g.walker; let s = this._soil(E, d); if (!s || far(s.p, w.pos) > 9) { s = { p: this._ahead(d, 4.5) }; } const u = norm(s.p), F0 = frame(u, 0), ang = Math.atan2(-dot(d, F0.x), dot(d, F0.z)) + this.turn * Math.PI / 12, F = frame(u, ang);
    let hi = -1e9, lo = 1e9; for (const [a, b] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = norm(u.map((c, i) => c * T.R + (F.x[i] * a + F.z[i] * b) * 2)), h = T.alt(q); hi = Math.max(hi, h); lo = Math.min(lo, h); } if (T.sea !== null) hi = Math.max(hi, T.sea + 0.5); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = norm(u.map((c, k) => c * T.R + (F.x[k] * Math.sin(a) + F.z[k] * Math.cos(a)) * 6)); hi = Math.max(hi, Math.min(T.alt(q), T.alt(u) + 1.4)); } const pos = u.map((c) => c * (T.R + hi + 0.16)), v = { o: pos, F, d: { id: 1, mats: [], p: [] }, plot: null }; return { o: null, fresh: { pos, ang, F }, virtual: v, p: { t: 'floor', i: 0, j: 0, k: 0, r: 0 }, c: [0, 0, 0], w: pos, why: hi - lo > 6 ? 'Too steep' : '' };
  }
  _loose(o, E, d) {
    const g = this.g, B = this.B, w = g.walker, t = this.type; let soil = this._soil(E, d); if (!soil || far(soil.p, w.pos) > 10) soil = { p: this._ahead(d, 4.5), l: 15 }; let q = null, y = 0; if (o) { const e = B.local(o, E), dl = B.turned(o, d), r = o.plot.ray(e, dl, soil ? soil.l + 0.6 : 15); if (r && r.floor) q = [r.x, r.y, r.z]; else if (soil && !r) { const s = B.local(o, soil.p), m = B.local(o, w.pos); q = [s[0], Math.max(B.ground(o, s[0], s[2]), solidTop(o.plot.solids(s[0], s[2]).filter((x) => !x.soft && !x.dome && !x.roof), [s[0], m[1], s[2]], 0.5)), s[2]]; }      /* looking level: on the floor one stands on */ }
    if (q) { const s = PIECES[t].group === 'works' ? 2 : 4; q[0] = Math.round(q[0] * s) / s; q[2] = Math.round(q[2] * s) / s; const p = { t, x: q[0], y: +q[1].toFixed(3), z: q[2], r: 0 }, at = B.world3(o, q); p.r = this._yaw(o, d, t); return this._works({ o, p, c: q, w: at, why: far(at, w.pos) > 10 ? 'Too far' : '' }, at); }
    if (o || !soil || far(soil.p, w.pos) > 10) return null; const u = norm(soil.p), T = g.place.terra, pos = u.map((c) => c * (T.R + T.alt(u))), F = frame(u, 0), v = { o: pos, F }; return this._works({ o: null, fresh: { pos, ang: 0, F }, virtual: v, p: { t, x: 0, y: 0, z: 0, r: this._yaw(v, d, t) }, c: [0, 0, 0], w: pos, why: '' }, pos);
  }
  // it faces the one who builds it, in steps
  _yaw(o, d, t) { const l = this.B.turned(o, d), a = Math.atan2(-l[0], -l[2]) * 180 / Math.PI, turn = t === 'collector' ? 0 : this.turn; return ((Math.round(a / 45) * 45 + turn * 45) % 360 + 360) % 360; }
  _works(c, at) { if (this.type === 'collector') { const L = this.sources(at); c.src = L.length ? L[this.turn % L.length] : null; if (!c.src) c.why = c.why || 'Nothing to collect here'; } else if (this.type === 'stand') { const out = new Set(); for (const o of this.B.L) for (const p of o.d.p) if (p.t === 'stand') out.add(p.s); const K = (this.g.known.keep || []).filter((k) => !out.has(k)); if (K.length) c.p.s = K[((this.turn % K.length) + K.length) % K.length]; else c.why = 'All your keepsakes stand already'; } return c; }
  // what a collector there could collect: the ore of a vein, or the kinds there are most of around it
  sources(at) {
    const k = at.map((c) => Math.round(c / 2)).join(); if (this.sk === k && this.sl) return this.sl; const g = this.g, P = g.place, W = g.body.world, T = P.terra, out = []; for (const v of veinsOf(W).near(norm(at), 700, [])) { const q = spotOf(T, v); if (q && far(q, at) < 6) { out.push({ spec: matterOf(v.kind), every: 8, vein: true }); break; } }
    if (!out.length) { const M = new Map(); for (const h of [...P.planet.near(at, 26, [], 'cut'), ...P.planet.near(at, 26, [])]) { const s = h.spec; if (s.role === 'tuft' || s.role === 'giant' || s.find || bandOf(s) > 3 || !['wood', 'stone', 'metal', 'crystal', 'fibre', 'flower', 'fungus', 'kelp'].includes(kindOf(s))) continue; const m = M.get(s.id) || { spec: s, n: 0 }; m.n += Math.max(1, lootOf(s)); M.set(s.id, m); } for (const m of [...M.values()].sort((a, b) => b.n - a.n).slice(0, 4)) out.push({ spec: m.spec, every: 9 + 3 * bandOf(m.spec) }); } this.sk = k; this.sl = out; return out;
  }
  _belt(o, e, d, me) { let best = 0.35, r = null; for (const p of o.d.p) { if (!['box', 'collector', 'refiner'].includes(p.t) || p === this.from) continue; if (this.from ? p.t === 'collector' : false) continue; const v = [p.x - e[0], p.y + 0.8 - e[1], p.z - e[2]], l = Math.hypot(...v) || 1, a = Math.acos(clamp(dot(v, d) / l, -1, 1)); if (a < best && Math.hypot(p.x - me[0], p.y - me[1], p.z - me[2]) < 16) { best = a; r = p; } } if (!r) return this.from ? { o, p: null, why: 'Point at a box or a refiner' } : { o, p: null, why: 'Point at a machine or a box' }; const at = this.B.world3(o, [r.x, r.y + 0.8, r.z]); if (!this.from || !o.plot.piece(this.from.n)) return { o, first: r, p: null, c: [r.x, r.y, r.z], w: at }; const l = lengthOf(this.from, r), twin = o.d.p.some((q) => q.t === 'belt' && q.a === this.from.n && q.b === r.n); return { o, p: { t: 'belt', a: this.from.n, b: r.n }, c: [r.x, r.y, r.z], w: at, why: twin ? 'There is a belt already' : l > 40 ? 'Too far, 40 m at most' : Math.abs(this.from.y - r.y) > l * 0.9 ? 'Too steep' : '' }; }

  // ---- doing it
  place(c) {
    const g = this.g, B = this.B, t = this.type, S = PIECES[t], h = this.matter; if (!h) return; if (c.swap) return this._swap(c, h); if (c.first) { this.from = c.first; g.bus.emit('ui-pick', {}); return; } if (!c.p) return; let o = c.o; if (!o) o = this.o = B.open(c.fresh.pos, c.fresh.ang); const p = c.p, slot = PIECES[t].slot, q = 'olkg'.includes(slot) ? { ...p } : p.x !== undefined ? { t, x: p.x, y: p.y, z: p.z, r: p.r } : t === 'belt' ? { t, a: p.a, b: p.b } : { t, i: p.i, j: p.j, k: p.k, r: p.r }; if (c.T) { for (const x of c.T) { q[x.id] = this._mat(o, x.h.it); this.mix[x.id] = x.h.k; } } else q.m = this._mat(o, h.it); if (p.s) q.s = p.s;
    if (c.T) { for (const x of c.T) { this.pay(x.h, x.n); if (x.has < x.n * 2) delete this.mix[x.id]; } } else if (!this.pay(h, c.n || S.n)) return; if (c.src) { const it = bare(g.work.matter(c.src.spec, 1)); q.s = { it, every: c.src.every, t: 0, n: 0 }; } const old = o.plot.get(keyOf(q)); if (old) this._back(o, old); o.plot.put(q); B.touch(o, q); if (old) B.touch(o, old); B.loose(o, q); if (c.link) { const l = { ...c.link, b: q.n, m: q.m }; o.plot.put(l); B.touch(o, l); B.loose(o, l); this.count.tube = (this.count.tube || 0) + 1; } if (t === 'belt') this.from = null; const n = this.count; n[t] = (n[t] || 0) + 1; n.all = (n.all || 0) + 1; g.acts.act('reach', 0.45); g.bus.emit('piece', { kind: t, matter: h.it.kind, pos: B.world3(o, p.x !== undefined ? [p.x, p.y, p.z] : t === 'belt' ? this._half(o, q) : middle(q)), on: true }); g.goals.t = 0; this.saved = false; g.work.later(4, () => g.save());
  }
  // a machine made anew where it stands: the old matter comes back, what it holds and what it does stays
  _swap(c, h) { const g = this.g, B = this.B, o = c.o, p = c.swap, was = { ...o.d.mats[p.m], count: PIECES[p.t].n }; if (!this.pay(h, PIECES[p.t].n)) return; p.m = this._mat(o, h.it); g.work.keep(was); o.plot.v++; B.touch(o, p); const m = o.turn.get(p.n); if (m) { B._rid(m); o.turn.delete(p.n); } g.acts.act('reach', 0.45); g.bus.emit('piece', { kind: p.t, matter: h.it.kind, pos: c.w, on: true }); this.saved = false; g.work.later(4, () => g.save()); }
  // what such a machine would do, and what the one there does now
  _works_(c, h) { const t = this.type, o = c?.o, pl = o?.plot, p = c?.p; if (!p || !h || (t !== 'collector' && t !== 'refiner')) return ''; const at = pl || { d: { mats: [], p: [] }, power: () => 1 }, every = t === 'refiner' ? 9 : c.swap ? p.s?.every || 10 : c.src?.every || 10, per = (m) => 60 / every * rate(at, p, m) * (1 + (t === 'collector' ? traits(m).extra : 0)) * (t === 'refiner' ? this.B.makes : 1), say = (m) => [Math.round(per(m) * 10) / 10, hold(at, p, m)], b = say(h.it), a = c.swap && !c.why ? say(o.d.mats[p.m]) : null, two = (i) => (a && a[i] !== b[i] ? `${a[i]} \u2192 ${b[i]}` : `${b[i]}`); return `${two(0)} a minute, holds ${two(1)}`; }
  // a rare core doubles what comes out of a machine; it goes in and out as often as one likes
  get coreable() { const H = this.hitPiece; return !!H && (H.p.t === 'collector' || H.p.t === 'refiner') && (!!H.p.core || this.g.known.cores > 0); }
  core() { const g = this.g, p = this.hitPiece.p, K = g.known; if (p.core) { delete p.core; K.cores = (K.cores || 0) + 1; } else { K.cores--; p.core = 1; } g.acts.act('reach', 0.5); g.face.tell(p.core ? 'Core inside: twice as much' : 'Core taken out'); g.bus.emit('core', { kind: p.t, on: !!p.core, pos: this.hitPiece.c && this.B.world3(this.hitPiece.o, this.hitPiece.c) }); g.save(); }
  _back(o, p) { if (p.core) this.g.known.cores = (this.g.known.cores || 0) + 1; const I = given(p).map(([i, n]) => ({ ...o.d.mats[i], count: n })), L = p.s && typeof p.s === 'object' ? [...(p.s.L || []), ...(p.s.out ? [p.s.out] : []), ...(p.t === 'collector' && p.s.n >= 1 ? [{ ...p.s.it, count: p.s.n }] : []), ...(p.s.on || []).map((x) => ({ ...x.it, count: 1 }))] : []; for (const x of [...I, ...L]) this.g.work.keep({ ...x }); }
  remove(o, p) {
    const g = this.g, B = this.B;
    if (isDome(p) && this._full(o, p)) { g.bus.emit('ui-no', {}); g.face.tell('Take down what is in it first'); return; }
    this._back(o, p); const at = p.t === 'belt' ? this._half(o, p) : middle(p), n = this.count; for (const b of o.plot.cut(p)) { this._back(o, b); B.touch(o, b); if (b.t !== 'belt') n[b.t] = Math.max(0, (n[b.t] || 0) - 1); } n[p.t] = Math.max(0, (n[p.t] || 0) - 1); B.touch(o, p); if (at) g.bus.emit('piece', { kind: p.t, matter: o.d.mats[p.m]?.kind, pos: B.world3(o, at), on: false }); if (!o.d.p.length) { B.close(o); this.o = null; } this.hitPiece = null; g.work.changed = true; g.work.later(4, () => g.save());
  }
  _full(o, p) { const R = DOMES[p.t].R; return o.d.p.some((q) => PIECES[q.t].slot === 'x' && Math.hypot(q.x - p.x, q.z - p.z) < R && Math.abs(q.y - p.y) < 0.6); }
  // ---- the ghost of it: the piece itself, half there; red where it cannot stand, and red over what F would take
  _show(c) {
    const B = this.B, g = this.g, down = g.input?.down.has('ring'), H = this.holo || (this.holo = { a: null, b: null, c: null, d: null }); const put = (slot, key, o, make, to = null) => { let x = H[slot]; if (x && x.key === key) { x.m.visible = true; if (to) { setFrame(x.m, to.F); x.m.userData.at = to.at; } return; } if (x) { x.at.stage.remove(x.m); x.m.geometry.dispose(); x.m.material.userData.sm?.dispose(); x.m.material.dispose(); H[slot] = null; } if (!key || !B) return; const m = new THREE.Mesh(make(), builtMat(g.body.world, { grain: 0.2, moss: 0 })); m.material.uniforms.uDissolve.value = 0.62; m.material.uniforms.uGlow.value = 1.6; setFrame(m, to ? to.F : o.F); g.stage.add(m, to ? to.at : o.o); H[slot] = { key, m, at: g }; };
    // mat: what it would be of; null: red, and of what it is of
    const one = (p, mat, o) => () => { const a = o.d && o.plot ? B.pieceArgs(o, p) : p, L = o.d?.mats || [], mats = mat ? [...L, mat] : [...L, null].map(RED); return chunk({ pieces: a ? [{ ...a, m: mat || p.m === undefined ? L.length : p.m }] : [], mats, seed: o.d?.id || 1, bake: false }).geo; };
    // a dome is made once and moved about with the look, its door at 0; the tube to it is made anew
    if (c?.p && this.on && !down && isDome(c.p)) {
      const o = c.o || c.virtual, p = c.p, T = c.T.map((x) => x.h?.it), a = p.r * Math.PI / 180, s = Math.sin(a), k = Math.cos(a), F = { x: o.F.x.map((v, i) => v * k - o.F.z[i] * s), y: o.F.y, z: o.F.x.map((v, i) => v * s + o.F.z[i] * k) }, door = [p.door[0], Math.round(p.door[1] * 4) / 4], M = `${c.T.map((x) => x.h?.k).join()}${c.ok ? '' : ' no'}`, L = o.d?.mats || [], n = L.length, mats = (c.ok ? (x) => x : (x) => x.map(RED))([...L, ...T]), me = { t: p.t, n: 0, x: 0, y: 0, z: 0, r: 0, m: n, f: n + 1, c: n + 2 };
      put('a', `${p.t}|${M}`, o, () => chunk({ pieces: [{ ...me, door, bare: true, feet: [] }], mats, seed: 1, bake: false }).geo, { F, at: c.w });
      put('d', `${p.t}|${door}|${M}`, o, () => chunk({ pieces: [{ ...me, t: 'lock', A: me, door }], mats, seed: 1, bake: false }).geo, { F, at: c.w });
      const l = c.link, A = l && o.plot?.piece(l.a); put('c', A ? `${l.a}|${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}|${M}` : '', o, () => chunk({ pieces: [{ ...l, n: 0, m: n, A: END(A), B: { ...me, x: p.x, y: p.y, z: p.z }, feet: [] }], mats, seed: 1, bake: false }).geo);
    } else if (put('c', '', null), put('d', '', null), c?.p && this.on && !down) { const o = c.o || c.virtual, mat = c.ok ? this.matter?.it : null, p = { ...c.p, legs: undefined }; put('a', `${c.p.x ?? ''},${c.p.y ?? ''},${c.p.z ?? ''}|${JSON.stringify([p.t, p.i, p.j, p.k, p.r, p.a, p.b, p.s])}|${c.ok ? this.matter?.k : 'no'}|${c.o ? c.o.d.id : o.o.map((x) => x.toFixed(1))}`, o, one(p, mat, c.o || o)); } else put('a', '', null);
    const h = this.on && down ? this.hitPiece : null; if (h) put('b', `x${keyOf(h.p)}${h.o.d.id}`, h.o, one(h.p, null, h.o)); else put('b', '', null);
  }
  leave() { this.on = false; this._show(null); this.o = this.c = this.hitPiece = this.from = null; }

  // ---- machines and boxes, opened
  chest(T) { const g = this.g, s = state(T.x), data = () => { g.ui.source('storage', data); return { mine: g.satchel, kept: s.L, store: HEAPS, name: 'In the box', title: 'Box', onMove: (it, into) => this._move(it, into, T.x) }; }; g.ui?.open('storage', data()); }
  _move(it, into, x) { const g = this.g, s = state(x), A = into ? g.satchel : s.L, i = A.indexOf(it); if (i < 0) return false; if (into) { const m = give(x, bare(it), it.count || 1); if (!m) return false; it.count = (it.count || 1) - m; if (it.count <= 0) A.splice(i, 1); } else { g.work.keep({ ...it }); A.splice(i, 1); s.at = 0; } g.work.changed = true; g.face.contents(); g.save(); return true; }
  takeOut(T) { const g = this.g, it = offered(T.x); if (!it) { g.bus.emit('ui-no', {}); return; } const out = take(T.x, it.count); g.work.keep(out); g.acts.act('reach', 0.8); g.face.tell(`${out.name} +${out.count}`); g.bus.emit('picked', { pos: T.pos, item: out }); g.bus.emit('gather', { item: out, spec: null, world: g.body?.world, first: false }); g.save(); }

  // ---- for the screen
  _three(c) { if (!PIECES[this.type].parts) return {}; const T = c?.T || this.trio(), x = T.find((q) => q.id === this.part); return { parts: T.map((q) => ({ id: q.id, name: q.name, n: q.n, it: q.h?.it || null, few: q.has < q.n })), part: this.part, n: x.n, mat: x.h ? { it: x.h.it, count: x.has } : null, pick: (id) => this.pick(id) }; }
  hud() {
    if (!this.on) return null; const t = this.type, S = PIECES[t], h = this.matter, c = this.c; return { groups: this.groups, group: this.group, go: (id) => { this.group = id; this.from = null; this.g.bus.emit('ui-move', {}); }, list: this.list.map((id) => ({ id, name: PIECES[id].name })), sel: t, name: S.name, n: c?.n || S.n, does: t === 'collector' && c?.src ? `${c.src.spec.find ? c.src.spec.name : this.g.face.nameSpecies(c.src.spec, this.g.body.world)}: ${this._works_(c, h)}` : t === 'gun' && h ? `${c?.swap && !c.why ? 'In place of the one there. ' : ''}${gunSays(h.it)}` : c?.swap ? this._works_(c, h) : t === 'refiner' ? `${S.does}. ${this._works_(c, h)}` : t === 'belt' && this.from ? 'Now choose where to' : S.does || '', mat: h ? { it: h.it, count: h.count } : null, ...this._three(c), more: this.heaps().length > 1, why: c?.why || '', core: this.coreable ? (this.hitPiece.p.core ? 'take the core out' : 'put a core in, twice as much') : '', turn: t === 'collector' ? 'other material' : t === 'stand' ? 'other keepsake' : 'turn', turns: t !== 'belt' && t !== 'tube' && t !== 'lock' && t !== 'gun' && t !== 'pillar' && (t !== 'floor' || !this.o) && !['wall', 'window', 'door', 'rail'].includes(t) };
  }
}
