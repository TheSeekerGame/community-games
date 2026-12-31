// The caves of the world one is at. One is made in a worker as soon as one is a few hundred meters off, so it stands there, whole, long before anybody can
// look in; the ground has a real hole at its mouth and one walks in as over any other ground. Nothing changes at a line: everything goes by how far
// it is back to the open sky (hollow.js way), measured along the air.
//
//   new Caves({ stage, terra, world, bus, planet, game, herd })     update(dt, t, person) after planet.update     dispose()
//   here        the cave one is in, or null       inside: under its roof      deep: so far in that nothing outside can be seen, and none of it is drawn
//   day         1 outside .. 0: how much daylight there is where one stands. The rest asks for it: light(), exposure, wind, rain, sound
//   calm(W)     the weather as it is felt here     lights: for the shared lamps     bump(): has the head met the ceiling?
//   scan(p, m) -> [site]    the mouths within m meters of p, nearest first: they go on the map, and stand on the screen for a while: signs(list)     known(p, m) those one knows of, for the compass
//   feel(p) -> { on, lift, push [x, y, z], slip, grip, sea, harm, slow }     what the place does to whoever is at p: one object, used again. on: does it do anything (never in the caves as they were). lift m/s up; push m/s; slip 0..1; grip radians one can climb;
//               sea: how far from the middle of the world the water stands there, null where there is none, undefined where the sea outside counts; harm: how much of a full suit shield is gone in a second (climate.js); slow: how much of one's pace what one wades in takes away, 0..1
//   shelter(p)  0 outside, from 2 m in more and more, 1 from 10 m in: how much of heat, cold, rain and wind is kept off
//   any         is there one within a walk of here, or has there been?
//   The floor in there comes through terra.ground(), so whoever asks for the ground gets it: feet, dust, falling pieces. Walls: push() free() room() for controller.js
// Says: cave-seen { id, pos }, cave { in, id }.
import * as THREE from '../three.js';
import { lit, cast, LAYER, U } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { clamp, damp, lerp, smooth, norm, len, dot, copyTo, madTo, times, dist2 as far2 } from '../core/math.js';
import { Jobs } from '../core/jobs.js';
import { hash3, unit, Rng } from '../core/hash.js';
import { Mesher } from '../gfx/kit.js';
import { setFrame, stoneMat } from '../ruins/parts.js';
import { cavesNear, frameOf, realOf, told } from './plan.js';
import { breath, snowy } from './mouth.js';
import { Hollow, EDGE } from './hollow.js';
import { Beings, crowd, mirrored } from './beings.js';
import { cavernOf, findsOf } from './species.js';
import { caveOf, partsOf, FAMILIES } from './families.js';
import { within, porch } from './zones.js';
import { Prints } from './prints.js';
import { Beam, BEAM_LIT, dimBeams } from './beam.js';
import { thing } from './shapes.js';
import { waterMat, lakeGeo } from './water.js';
import { centreFx } from './centre.js';
import { deepOf } from './deep.js';
import { formsOf } from './dress.js';
import { Heart, heartOf } from './heart.js';
import { Stir } from './stir.js';
import { lashesMesh } from './lashes.js';
import { IN, MINE, WAKE, LAMP, FALL, STIR, relight, wallMat, starMat, pointsMesh } from './look.js';

const NEAR = 460, FAR = 640, NEAR_J = 340, FAR_J = 450, MOST = 4, SEEN = 175, KINDS = ['caps', 'reeds', 'glass', 'ore', 'eggs', 'bloom', 'amber', 'heart'], TALL = { caps: 0.55, reeds: 1.2, glass: 1.5, ore: 1.5, eggs: 0.35, bloom: 0.8, amber: 0.6, heart: 1.8 }, WIDE = { caps: 0.16, reeds: 0.1, glass: 0.42, ore: 0.5, eggs: 0.42, bloom: 0.2, amber: 0.35, heart: 0.7 };
const NONE = [], SHUT = { was: 0 }, bodyOf = (f, spec) => { const b = new Mesher(); f(b, new Rng(spec.seed, 'shape'), spec); return mirrored(b.build({ crease: spec.crease ?? 30 })); };
let J = null;                                                 // one worker for all of them; without one (tests) a cave is made here, and each is looked for when it is asked for
const jobs = () => (J ||= new Jobs('cave worker', () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), { lost: (all) => { for (const f of all) f(null); } }));
const answer = (done) => (d) => { if (d?.err) console.error('cave:', d.err); done((d && (d.list || d.cave)) ?? null); };
function ask(world, site, done) { if (!jobs().off) J.ask({ world, site }, answer(done)); else import('./build.js').then((m) => done(m.buildCave(world, site))); }
function look(world, dir, done) { if (!jobs().off) J.ask({ world, dir }, answer(done)); }      // where they are about here (plan.js survey)
// the air of a large space is clear: one sees across it
const hazeOf = (p, [a, b] = p.family ? FAMILIES[p.family].light.haze : [0.024, 0.0095]) => (p.haze ??= lerp(a, b, smooth(12, 34, Math.max(p.hall.r, p.hall.h * 0.9))) * (p.thick || 1));
export class Caves {
  constructor({ stage, terra, world, bus, planet, game, herd = null }) {
    if (deepOf(world)) formsOf(world); this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.planet = planet; this.g = game; this.live = new Map(); this.L = []; this.t = 0; this.here = null; this.inside = false; this.deep = false; this.day = 1; this.eyeDay = 1; this.lights = []; this.alive = true; this.busy = false; this.any = false; this.shows = []; this.kn = []; this.kt = -9; this.asked = null; this.void = new Set(); this.held = null; this.life = cavernOf(world); this.at = [0, 0, 0]; this.said = false; this.gone = planet?.taken?.size || 0; this.drip = 2; this.k = 0; this.hidden = [];
    this._quiet = bus?.on?.('step', (e) => this._print(e)); this.F = { on: false, lift: 0, push: [0, 0, 0], slip: 0, grip: 0, sea: undefined, harm: 0, slow: 0 };
    // the ground, for everybody who asks: in a cave it is the floor of the cave
    const ground = terra.ground, height = terra.height, me = this, G = { alt: 0, normal: [0, 1, 0], cave: true }, O = { alt: 0, normal: [0, 1, 0] }; this._undo = () => { terra.ground = ground; terra.height = height; };
    terra.ground = function (p, eps) {
      if (me.held && far2(p, me.held) < 9) { G.alt = len(me.held) - terra.R; const u = norm(p); copyTo(G.normal, u); return G; } const H = me.of(p); if (!H) return ground.call(this, p, eps); H.ground(p, G); const z = H.zone(p); if (z < EDGE - 2.5) return G;      // near the rim of it the two are led into each other
      if (G.alt + terra.R < len(p) - 6) return G; const g = ground.call(this, p, eps); if (Math.abs(g.alt - G.alt) > 1.2) return G; const k = smooth(EDGE - 2.5, EDGE - 0.2, z); O.alt = lerp(G.alt, g.alt, k); for (let i = 0; i < 3; i++) O.normal[i] = lerp(G.normal[i], g.normal[i], k); O.cave = undefined; return O;
    };
    terra.height = function (p) { const H = me.held ? null : me.of(p); if (!H) return height.call(this, p); return len(p) - terra.R - this.ground(p).alt; };
    if (herd) { const near = herd.near.bind(herd); herd.near = (p, r) => { const c = me.of(p); return c && me.way(p) > 3 ? me.beings(p, r) : near(p, r); }; }
    if (planet) planet.under = (p, r, out, solid) => me._things(p, r, out, solid);
    // was somebody down there when the game was closed? Then he stays where he is until it is there again
    const w = game?.walker; if (w && game.mode === 'foot' && !w.inside && height.call(terra, w.pos) < -1.2) { const s = cavesNear(world, norm(w.pos), 330); if (s.length) { this.held = w.pos.slice(); this.k = 1; this.day = this.eyeDay = 0; } }
  }
  of(p) { for (const c of this.live.values()) if (c.H && c.shown && c.H.holds(p)) return c.H; return null; }
  way(p) { const H = this.of(p); return H ? H.way(p) : 0; }
  // ---- for the feet and the eye
  push(p, r, eye) { const H = this.held ? null : this.of(p); if (H && H.push(p, r, eye)) this.hit = true; }
  bump() { const h = this.hit; this.hit = false; return h; }
  free(a, b, more) { const H = this.held ? null : this.of(a); return H ? H.free(a, b, more) : 1; }
  // may somebody at a step to b (the middle of the body)? From inside only to where there is air of the same cave, and never into its rock
  clear(a, b) { if (this.held) return false; const H = this.of(a), Q = this.of(b); if (H && H.way(a) > 1.5 && Q !== H) return false; return !Q || Q.room(b) > 0.45; }
  room(p) { const H = this.held ? null : this.of(p); return H ? Math.max(0.05, H.room(p)) : 1e9; }

  // ---- coming and going
  _stream(P) {
    const u = norm(P); if (!this.asked || far2(this.asked, u) * this.terra.R ** 2 > 420 * 420) { this.asked = u; look(this.world, u, (l) => { if (l?.length) told(this.world, l); }); }
    const L = cavesNear(this.world, u, NEAR, this.held ? 1e9 : 1, this.L), d = (s) => Math.sqrt(far2(P, s.dir.map((c) => c * (this.terra.R + s.alt)))); let best = null, most = NEAR;
    for (const s of L) { if (s.ok === false || this.live.has(s.id) || this.void.has(s.id)) continue; const x = d(s) + (s.reach ? NEAR - NEAR_J : 0); if (x < most) { most = x; best = s; } }
    if (best && !this._open(best)) best = null; if (!this.any && best) this.any = true;
    if (best && !this.busy && this.live.size >= MOST) { let w = null, wd = d(best) + 40; for (const [id, c] of this.live) if (c.H && this.here !== c.H && d(c.site) > wd) { wd = d(c.site); w = id; } if (w) { this._drop(this.live.get(w)); this.live.delete(w); } else best = null; }
    if (best && !this.busy) { this.busy = true; const c = { site: best, H: null, shown: false, meshes: [], late: [] }; this.live.set(best.id, c); ask(this.world, best, (cave) => { this.busy = false; if (!this.alive) return; if (!cave) { this.live.delete(best.id); this.void.add(best.id); return; } this._raise(c, cave); }); }
    for (const [id, c] of this.live) if (c.H && d(c.site) > (c.site.reach ? FAR_J : FAR) && this.here !== c.H) { this._drop(c); this.live.delete(id); }
    if (this.held && !this.busy) { const H = [...this.live.values()].find((c) => c.H && c.H.holds(this.held)); if (H || !best) this.held = null; }
  }
  // may the ground open there? Not where somebody has built, where the ship stands, or at what else is there: then it stays whole
  _open(s) {
    if (this.void.has(s.id)) return false; const g = this.g, P = g?.place?.parts, m = frameOf(s, this.terra.R).out(0, 0, 5), at = (p, r) => p && far2(p, m) < r * r; if (P?.build?.taken?.(m).some((b) => at(b.pos, s.reach ? Math.max(17, -16 - b.radius) : 17)) || (s.reach && ((g?.flight?.state === 'landed' && at(g.flight.pos, 34)) || at(g?.gate?.m?.base, 40) || P?.holds?.near?.(m, 34)?.length || g?.place?.memory?.planted?.some((x) => at(x.pos, 15))))) { this.void.add(s.id); return false; } return true;
  }
  _raise(c, cave) {
    c.cave = cave; const H = c.H = new Hollow(cave, this.terra.R), row = c.row = H.row = cave.plan.family ? caveOf(this.world, cave.site) : FAMILIES.living, kin = partsOf(row), h = cave.hues, st = this.stage, G = this.planet?.mat?.uniforms; c.mat = wallMat(h, this.world, cave.plan.rock, kin ? { heart: cave.plan.pith && [cave.plan.pith.x, cave.plan.pith.z], beam: !!row.light.beam, own: kin.walls?.(cave), fall: !!row.light.fall } : {}); { const a = H.F.in(H.mid), u = c.mat.uniforms; u.uMidC.value.set(a[0], cave.site.alt, a[2]); u.uCX.value.set(...H.F.X); u.uCZ.value.set(...H.F.Z); } if (G) { c.mat.uniforms.uWetness = G.uWetness; c.mat.uniforms.uSnowFall = G.uSnowFall; } c.pos = H.F.out(0, 0, 0); c.lipZ = cave.plan.lip + 0.5; c.lip = H.F.out(0, -0.27 * c.lipZ + 1.9, c.lipZ); c.out = H.F.Z.map((v) => -v);
    const mk = (k) => { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', new THREE.BufferAttribute(k.pos, 4)); g.setAttribute('aNor', new THREE.BufferAttribute(k.nor, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(k.col, 4, true)); g.setAttribute('aLit', new THREE.BufferAttribute(k.lit, 4, true)); g.setIndex(new THREE.BufferAttribute(k.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), k.r); const m = new THREE.Mesh(g, c.mat); m.renderOrder = 1; return [m, k.at]; };
    // the mouth first and all at once, for the ground opens in the same moment; the rest, which nobody can see from here, a few pieces a frame
    const near = cave.chunks.filter((k) => Math.sqrt(far2(k.at, H.mouth)) < k.r + EDGE + 5), rest = cave.chunks.filter((k) => !near.includes(k)); for (const k of near) this._add(c, ...mk(k)); for (const k of rest) c.late.push(() => this._add(c, ...mk(k)));
    const day = kin && row.light.beam ? BEAM_LIT : null; c.dmat = lit({ name: 'cave-things', grain: 0.75, uniforms: { ...IN, uGlow: WAKE, ...day?.uniforms }, extra: day?.extra }); for (const d of cave.decor) c.late.push(() => { const s = d.geo, g = new THREE.BufferGeometry(); if (s.attributes) g.copy(s); else { for (const k in s.attrs) g.setAttribute(k, new THREE.BufferAttribute(...s.attrs[k])); g.setIndex(new THREE.BufferAttribute(s.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...s.c), s.r); } const m = new THREE.Mesh(g, c.dmat); setFrame(m, { x: H.F.X, y: H.F.U, z: H.F.Z }); this._add(c, m, H.F.out(...d.at)); });
    c.late.push(() => { const n = cave.stars.length / 6; if (!n) return; const S = cave.stars, p = [0, 0, 0], m = pointsMesh(n, (i, a, b) => { H.F.out(S[i * 6], S[i * 6 + 1], S[i * 6 + 2], p); for (let k = 0; k < 3; k++) a[i * 4 + k] = p[k] - H.mid[k]; a[i * 4 + 3] = S[i * 6 + 3]; b[i * 2] = S[i * 6 + 4]; b[i * 2 + 1] = S[i * 6 + 5]; }, starMat(h, hazeOf(cave.plan), deepOf(this.world)?.air)); m.layers.set(LAYER.FX); m.renderOrder = 5; this._add(c, m, H.mid); });
    for (const o of cave.lakes || []) c.late.push(() => { const at = H.F.out(...o.at), l = len(at), u = at.map((v) => v / l), oil = o.kind === 'oil', m = new THREE.Mesh(lakeGeo(o.L, kin ? l : 0), kin ? waterMat(row.liquid[o.kind] || (oil ? { a: [0.012, 0.007, 0.003], b: [0.022, 0.013, 0.006] } : { a: [0.04, 0.26, 0.38], b: [0.06, 0.36, 0.42] }), u, o.top, { thick: oil, dots: !!row.grows.stars, over: kin.over }) : waterMat({ a: o.c, b: o.c === h.glow ? h.glow2 : h.glow }, u, o.top)); setFrame(m, { x: H.F.X, y: H.F.U, z: H.F.Z }); m.layers.set(LAYER.FX); m.renderOrder = 1; this._add(c, m, at); });
    if (cave.lashes?.length) c.late.push(() => { const L = cave.lashes, F = H.F, p = [0, 0, 0]; for (let i = 0; i < L.length; i += 8) { F.out(L[i], L[i + 1], L[i + 2], p); const [x, y, z] = [L[i + 4], L[i + 5], L[i + 6]]; for (let k = 0; k < 3; k++) { L[i + k] = p[k] - H.mid[k]; L[i + 4 + k] = F.X[k] * x + F.U[k] * y + F.Z[k] * z; } } this._add(c, lashesMesh(L, this.world, h), H.mid); });
    if (cave.centre) c.late.push(() => { const o = cave.centre, at = H.F.out(...o.at), l = len(at), m = (kin ? kin.fx : centreFx)?.(o, at.map((v) => v / l), H.F, hazeOf(cave.plan)); if (m) this._add(c, m, at); });
    c.life = kin ? findsOf(this.world, row) : this.life; if (cave.heart) c.late.push(() => { c.heart = new Heart(cave.heart, heartOf(this.world), H, h); this._add(c, c.heart.mesh, c.heart.at); });
    for (const key of kin ? Object.keys(c.life.finds) : KINDS) c.late.push(() => this._sow(c, key));
    if (kin) { if (cave.plan.beam) c.late.push(() => { c.beam = new Beam(H, cave.plan.beam); this._add(c, c.beam.mesh, c.beam.at); }); if (kin.live) c.late.push(() => { c.alive = kin.live({ cave, hollow: H, row, hues: h, world: this.world, stage: st, IN, bus: this.bus, sound: (name, o) => { const R = this.g?.sound?.R; R?.shot?.(name, { dest: R.here, room: 0.5, hall: 0.3, ...o }, 6); }, add: (m, at, fx) => { if (fx) { m.layers.set(LAYER.FX); m.renderOrder = 5; } setFrame(m, { x: H.F.X, y: H.F.U, z: H.F.Z }); return this._add(c, m, H.F.out(...at)); } }); }); }
    else c.late.push(() => { c.beings = new Beings({ stage: st, cave, hollow: H, life: c.life.life }); const k = c.part; c.part = -1; this._part(c, k || 0); });
    { const o = cave.stand, s = o.geo, g = s.attributes ? s : new THREE.BufferGeometry(); if (!s.attributes) { for (const k in s.attrs) g.setAttribute(k, new THREE.BufferAttribute(...s.attrs[k])); g.setIndex(new THREE.BufferAttribute(s.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...s.c), s.r); } const m = c.stand = new THREE.Mesh(g, stoneMat(this.world, { grain: 0.9, moss: 0.25 })), at = H.F.out(0, 0, 0); m.material.uniforms.uDissolve.value = 0; setFrame(m, { x: H.F.X, y: H.F.U, z: H.F.Z }); this._add(c, cast(m), at); m.userData.off = 0; const b = c.breath = breath(H, o, h, cave.plan.lip, snowy(this.world), kin ? row.mouth : {}); if (b) { this._add(c, b, H.mouth); b.userData.off = 0; } }
    c.sp = []; c.shown = true; c.fade = this.held ? 1 : 0; this.planet?.clear?.(H.mouth, EDGE - 0.5); this.planet?.clear?.(H.F.out(0, 0, -11), 6); /* and a way open before it */ if (this.held) while (c.late.length) c.late.shift()();
  }
  // from outside nobody sees past the first room, and from far off nothing of what is inside at all: k 0 all of it, 1 as far as the first room, 2 only the mouth
  _part(c, k) { if (c.part === k) return; c.part = k; for (const m of c.meshes) this._cut(c, m); for (const m of c.beings?.meshes || []) m.visible = k < 2; }
  _cut(c, m) { const f = m.userData.off; m.visible = !c.part || (c.part === 1 ? f < 50 : f < EDGE + 9); }
  _add(c, m, at) { this.stage.add(m, at, true); c.meshes.push(m); m.userData.off = m.frustumCulled ? Math.sqrt(far2(at, c.H.mouth)) - (m.geometry.boundingSphere?.radius || 0) : 45; if (c.part) this._cut(c, m); if (this.deep && this.here !== c.H) m.visible = false; return m; }
  // what one can take: the same kind of thing as planet.near() gives, so that the cutter, the scanner and the hand need not know
  _sow(c, key) {
    const spec = c.life.finds ? c.life.finds[key] : this.life[key], L = c.cave.spots[key]; if (!spec || !L?.length) return; const like = spec.like || key, geo = !c.life.finds || spec.like ? thing(like, spec) : bodyOf(partsOf(c.row).things[key], spec), day = c.row.light?.beam ? BEAM_LIT : null, mat = lit({ name: 'cave-find', instanced: true, grain: like === 'glass' || like === 'heart' || like === 'amber' ? 0 : spec.grain ?? 0.6, wrap: 0.3, uniforms: { ...IN, ...day?.uniforms }, extra: day?.extra }), C = crowd(geo, L.length, mat), F = c.H.F, p = [0, 0, 0], a = C.a;
    const sp = { spec, slot: 0, i: 0, height: spec.tall ?? TALL[like] ?? spec.size, radius: spec.wide ?? WIDE[like] ?? 0.4, hollow: false, swept: false, lods: [{ G: C.G, m: C.m, mat }] }, cell = { sets: [a], center: c.H.mid, key: c.site.id }; sp.hits = L.map((q, i) => { F.out(q.x, q.y, q.z, p); const id = `${spec.id}:${c.site.id}:${i}`, h = hash3(spec.id, i, c.site.seed), o = i * 8; for (let k = 0; k < 3; k++) a[o + k] = p[k] - c.H.mid[k]; a[o + 3] = this.planet?.taken?.has(id) || (q.held && !c.heart?.done) ? 0 : q.s; a[o + 4] = q.yaw; a[o + 5] = unit(h); a[o + 6] = unit(hash3(h, 1, 2)); a[o + 7] = 1; return { sp, spec, pos: [p[0], p[1], p[2]], scale: q.s, id, cell, i: o, d: 0 }; }); C.b.needsUpdate = true; sp.buf = C.b; c.sp.push(sp); this._add(c, C.m, c.H.mid);
  }
  _drop(c) { for (const m of c.meshes) { cast(m, false); this.stage.remove(m); m.geometry?.dispose?.(); if (m.material !== c.mat && m.material !== c.dmat) { m.material.userData.sm?.dispose(); m.material.dispose(); } } c.mat?.dispose(); c.dmat?.dispose(); c.beings?.dispose(); c.alive?.dispose?.(); c.prints?.dispose(); c.prints = null; c.meshes.length = 0; }
  _things(p, r, out, solid) {
    const H = this.of(p); if (!H || H.way(p) < 2) return null; out.length = 0; const c = [...this.live.values()].find((x) => x.H === H);
    for (const sp of c.sp) { const soft = sp.spec.band === 0; if (soft === !!solid) continue; for (const h of sp.hits) { if (h.cell.sets[0][h.i + 3] === 0) continue; const d = Math.sqrt(far2(h.pos, p)); if (d < r + (solid ? sp.radius * h.scale : 0)) { h.d = d; out.push({ ...h, pos: h.pos.slice() }); } } } out.sort((a, b) => a.d - b.d); return out;
  }
  beings(p, r) { const o = this._b || (this._b = []); o.length = 0; for (const c of this.live.values()) if (c.beings && c.H === this.here) for (const b of c.beings.list) { if (b.hidden) continue; const d = Math.sqrt(far2(b.pos, p)); if (d < r + (b.spec.size > 3 ? 2 : 0)) { b.dist = d; o.push(b); } } return o; }

  // ---- every frame
  update(dt, t, who) {
    const g = this.g, P = who.pos, E = this.stage.eye, on = who.mode !== 'seat' && who.mode !== 'cabin' && !who.inside; if ((this.t -= dt) <= 0) { this.t = 0.15; if (who.mode !== 'seat' || who.speed < 300) this._stream(P); if (on && !this.deep) this._see(P, E, who.look || who.facing); }
    let c = null; for (const x of this.live.values()) { if (x.late.length) { const t0 = performance.now(); for (let i = 0; i < 3 && x.late.length && (!i || performance.now() - t0 < 2); i++) x.late.shift()(); if (this.deep && x.H !== this.here) this._others(true); } /* the ground opens when the shaders of what is behind it are there */ if (!x.warm && x.H) { x.warm = x.tried && x.meshes.every((m) => m.material.visible); x.tried = true; } if (x.fade < 1 && x.warm) x.mat.uniforms.uFadeIn.value = x.fade = Math.min(1, x.fade + dt / 0.8); else if (x.mat && x.fade >= 1) x.mat.uniforms.uFadeIn.value = 1; if (x.mat) { const m = x.H.mid; x.mat.uniforms.uMid.value.set(m[0] - E[0], m[1] - E[1], m[2] - E[2]); } if (x.stand) x.stand.material.uniforms.uDissolve.value = x.fade; if (x.breath) { x.breath.material.uniforms.uFadeIn.value = x.fade; x.breath.visible = !this.deep; } if (on && x.H && x.H.holds(P)) c = x; }
    this._heart(dt, t, c, who); if (c?.cave.plan.rock === 'built' && on && !this.held) this._stirs(dt, c, P, E); else if (this.stir) { STIR.uEvK.value.x = 0; this.stir.hush = 0; }
    { const L = this.live.values(); for (const x of L) if (x.H && !this.deep) { const own = x.H.holds(E), k = own && x.H.way(E) > 2 ? 0 : far2(x.H.mouth, E) < 70 * 70 ? 1 : 2; this._part(x, k); } }
    this._holes(); const H = c?.H || null; if (H !== this.here) { this.here = H; this.c = c; if (!H) this.was = 0; } const T = this._T || (this._T = [0, 0, 0]), u = who.up; let w = 0, e = 0;
    if (H) { const k = u ? [u.x ?? u[0], u.y ?? u[1], u.z ?? u[2]] : norm(P); madTo(T, P, k, 1.1); w = H.way(T); } const EH = c && H.holds(E) ? H : null; if (EH) e = EH.way(E); else if (H && w > 6) e = w;
    this.depth = this.held ? 99 : w; this.day = damp(this.day, Math.exp(-this.depth / 6.5), 9, dt); this.eyeDay = damp(this.eyeDay, Math.exp(-(this.held ? 99 : e) / 6.5), 9, dt); this.k = 1 - this.day; this.inside = this.depth > 1.2;
    if (c && on && !this.held) { if (g?.ride?.on && this.depth > 0.8) g.ride.stow(); if (!this.said && this.depth > 5) { this.said = true; this._been(c.site.id); this.bus?.emit('cave', { in: true, id: c.site.id }); } else if (this.said && this.depth < 2) { this.said = false; this.bus?.emit('cave', { in: false, id: c.site.id }); } } else if (!c && this.said) { this.said = false; this.bus?.emit('cave', { in: false }); }
    if (on) for (const x of this.live.values()) if (x.H && !x.seen && far2(x.pos, P) < 30 * 30) { x.seen = true; this.bus?.emit('cave-seen', { id: x.site.id, pos: x.pos }); g?.face?.found?.('cave', x.site.id, x.pos); }
    this._light(dt, H, EH, E, P, who); this._deep(dt, c, EH, E, e);
    if (this.planet && this.planet.taken.size !== this.gone) { this.gone = this.planet.taken.size; for (const x of this.live.values()) for (const s of x.sp || []) s.buf.needsUpdate = true; }
    this._kin(dt, t, c, EH, E, who);
    const L = this.lights; L.length = 0; if (c?.shine && !this.held) L.push(c.shine); for (const x of this.live.values()) { if (!x.beings) continue; const near = x.H === H; if (!near && !x.beings.idle) x.beings.idle = true; if (!near) continue; x.beings.idle = false; const b = this._w || (this._w = { at: [0, 0, 0], view: [0, 0], lamp: 0, speed: 0 }); H.F.in(P, b.at); const v = who.look || who.facing, F = H.F; if (v) { const q = [v.x ?? v[0], v.y ?? v[1], v.z ?? v[2]]; b.view[0] = dot(q, F.X); b.view[1] = dot(q, F.Z); const l = Math.hypot(...b.view) || 1; b.view[0] /= l; b.view[1] /= l; } b.lamp = who.lamp || 0; b.speed = who.speed || 0; x.beings.update(this.stir?.hush > 0.5 ? 0 : dt, t, b); if (x.beings.steps && !this.held) this._tick(x.beings.stepAt); x.beings.lights.sort((p, q) => p.d - q.d); for (let i = 0; i < Math.min(2, x.beings.lights.length); i++) L.push(x.beings.lights[i]); }
    if (c?.heart && c.heart.light.d < 44) L.push(c.heart.light);
    if (!H || this.depth < 9) { const x = this._first(E); if (x && (x.row.key === 'living' || x.row.mouth.lamp)) { const l = x.lamp || (x.lamp = { pos: x.H.F.out(0, -0.27 * x.lipZ + 1.3, x.lipZ - 1.6), radius: 17, color: x.cave.hues.glow.map((v) => v * 0.55), d: 0 }); L.push(l); } }
    if (H && c.row.key !== 'living') this._heard(dt, c.row); else if (H && this.depth > 7 && !this.held && (this.drip -= dt) <= 0) { this.drip = 0.5 + 5 * Math.random() ** 2; const R = g?.sound?.R; R?.shot?.('drip', { gain: 0.03 + 0.09 * Math.random() ** 2, rate: 0.55 + 0.6 * Math.random(), pan: Math.random() * 1.8 - 0.9, lp: 900 + 2600 * Math.random(), dest: R.here, room: 0.6, hall: 0.35 }, 6); }
  }
  // the heart of the cave one is in. Once it has opened, what it keeps comes up out of the floor
  _heart(dt, t, c, who) {
    const h = c?.heart; if (!h) { this.dim = 0; return; } const w = this._h || (this._h = { at: [0, 0, 0], lamp: 0, speed: 0 }); c.H.F.in(who.pos, w.at); w.lamp = who.lamp || 0; w.speed = who.speed || 0; h.update(dt, t, w); this.dim = h.dim; if (h.first) this._opens(c, h);
    if (h.done && h.up < 1) { h.up = Math.min(1, h.up + dt * 0.7); for (const [key, i] of c.cave.heart.held) { const s = c.sp.find((x) => x.spec.cave === key), o = s?.hits[i]; if (!o || this.planet?.taken?.has(o.id)) continue; o.cell.sets[0][o.i + 3] = o.scale * smooth(0, 1, h.up); s.buf.needsUpdate = true; } }
  }
  // what goes through the rock now and then
  _stirs(dt, c, P, E) {
    const s = this.stir || (this.stir = new Stir(this.world)), w = this._s || (this._s = {}); w.eye = E; w.at = P; w.hollow = c.H; w.deep = this.depth > 22; w.heart = c.heart?.at || null; s.update(dt, w); if (!s.say) return; const R = this.g?.sound?.R, o = { dest: R?.here, room: 0.6, hall: 0.6 };
    if (s.say === 'pass') R?.shot?.('earth', { ...o, gain: 0.16 * s.near, rate: 0.5 + 0.1 * Math.random(), lp: 420 }, 4); else R?.shot?.('exhale', { ...o, gain: s.say === 'hush' ? 0.1 : 0.05, rate: 0.5, lp: 900 }, 3);
  }
  _opens(c, h) { this.stir?.now({ hollow: c.H, at: h.at }, h.light.pos, true); const R = this.g?.sound?.R; for (const [n, g, r] of [['hum-on', 0.12, 0.6], ['earth', 0.12, 0.6]]) R?.shot?.(n, { gain: g, rate: r, lp: 1500, dest: R.here, room: 0.7, hall: 0.7 }, 3); void c; void h; }
  // the mouth nearest to the eye is given one of the shared lamps
  _first(E) { let b = null, m = 110 * 110; for (const x of this.live.values()) if (x.shown) { const d = far2(x.lip, E); if (d < m) { m = d; b = x; } } return b; }
  _tick(d) { const R = this.g?.sound?.R; R?.shot?.('tap', { gain: 0.05 * clamp(1.3 - d / 18, 0.1, 1), rate: 1.6 + Math.random() * 0.3, lp: 2400, dest: R.here, room: 0.5, hall: 0.25 }, 4); }
  // the pieces of ground at a mouth are drawn by a material with a hole in it
  _holes() {
    const pl = this.planet, M = this.uM || (this.uM = { value: times(MOST, () => new THREE.Vector4()) }), E = this.stage.eye;
    if (!this.early && pl?.drawn) for (const q of pl.drawn) if (q.mesh) { this.early = true; this.stage.fresh.push(new THREE.Mesh(q.mesh.geometry, this._holed(pl, q.level, M))); break; }      // its program is long to make: asked for now, not when a mouth comes into sight
    let n = 0; const L = this._hl || (this._hl = []); L.length = 0; for (const x of this.live.values()) if (x.shown && n < MOST) { const m = x.H.mouth; M.value[n++].set(m[0] - E[0], m[1] - E[1], m[2] - E[2], (EDGE - 0.9) * Math.min(1, x.fade * 3)); L.push(m); } for (; n < MOST; n++) M.value[n].w = 0; if (!pl?.drawn || (!L.length && !this.hadHoles)) return; this.hadHoles = L.length > 0;
    for (const q of pl.drawn) { if (!q.mesh) continue; let hit = false; for (const m of L) { const r = q.rad + EDGE; if (far2(q.c, m) < r * r) hit = true; } const want = hit ? this._holed(pl, q.level, M) : pl._mat(q.level); if (q.mesh.material !== want) q.mesh.material = want; }
  }
  _holed(pl, l, M) { const H = this.hm || (this.hm = []), b = pl._mat(l); return H[l] || (H[l] = new THREE.ShaderMaterial({ name: 'ground', defines: { ...b.defines, HOLE: 1 }, vertexShader: b.vertexShader, fragmentShader: b.fragmentShader, uniforms: { ...b.uniforms, uMouths: M } })); }
  _light(dt, H, EH, E, P, who) {
    const h = (this.c || this.last)?.cave?.hues; if (this.c) this.last = this.c; const d = this.day, S = U.uSkyCol.value, amb = this._a || (this._a = [0.02, 0.024, 0.032]); const own = (this.c || this.last)?.row, fam = own && own.key !== 'living' ? own.light : null; if (fam) { const f = U.uSkyCol.value; amb[0] = fam.ambient[0] + f.x * fam.sky; amb[1] = fam.ambient[1] + f.y * fam.sky; amb[2] = fam.ambient[2] + f.z * fam.sky; } else if (h) for (let i = 0; i < 3; i++) amb[i] = [0.030, 0.034, 0.043][i] + h.glow[i] * 0.022; IN.uSkyCol.value.set(amb[0], amb[1], amb[2]); IN.uHorCol.value.set(amb[0], amb[1], amb[2]).multiplyScalar(0.8); IN.uGndCol.value.set(amb[0], amb[1], amb[2]).multiplyScalar(0.55); IN.uSunCol.value.set(0, 0, 0); void S;
    // whoever walks here stands in what light there is: the sky's, less and less of it, and what glows near by
    const add = this._g || (this._g = [0, 0, 0]); add[0] = add[1] = add[2] = 0; if (H && d < 0.9) { const a = H.F.in(P, this._q || (this._q = [0, 0, 0])); for (const o of this.c.cave.glows) { const r2 = (o.x - a[0]) ** 2 + (o.y - a[1] - 1) ** 2 + (o.z - a[2]) ** 2; if (r2 > o.r * o.r) continue; const v = (1 - r2 / (o.r * o.r)) ** 2 / (1 + r2 * 0.12) * o.k * 0.4 * (fam?.fall ? 1 : WAKE.value); if (fam?.fall) for (let i = 0; i < 3; i++) add[i] += o.c[i] * v * FALL.value.getComponent(i); else madTo(add, add, o.c, v); } }
    for (const k of ['uSkyCol', 'uHorCol', 'uGndCol']) { const f = k === 'uGndCol' ? 0.6 : 1, m = MINE[k].value.copy(U[k].value).multiplyScalar(d).addScaledVector(IN[k].value, 1 - d); m.x += add[0] * (1 - d) * f; m.y += add[1] * (1 - d) * f; m.z += add[2] * (1 - d) * f; } MINE.uSunCol.value.copy(U.uSunCol.value).multiplyScalar(smooth(0.45, 0.95, d));
    if ((this.rl = (this.rl || 0) - dt) <= 0) { this.rl = 0.5; const g = this.g; if (g?.body3) relight(g.body3.root); const m = g?.crew?.companion?.bot?.root; if (m) relight(m); }
    const lamp = clamp((who.lamp || 0) * (1 - d) * 1.4, 0, 1); WAKE.value = damp(WAKE.value, (H && d < 0.8 ? lerp(1.5, 0.95, lamp) : 1) * (1 - 0.86 * (this.dim || 0)) * (1 - 0.97 * (this.stir?.hush || 0)), 1.1, dt); LAMP.value.set(P[0] - E[0], P[1] - E[1], P[2] - E[2], lamp);
    // the air in here, for the last pass: what is not seen through the mouth is seen through the cave's own dark
    const C = A.uCaveAt.value, x = this.c; let on = false; if (this.held) { C.set(0, 0, 0, 0.01); on = true; } else if (EH) { const q = EH.F.in(E, this._q || (this._q = [0, 0, 0])); if (q[2] > x.lipZ + 0.15 || EH.way(E) > 7) { C.set(x.lip[0] - E[0], x.lip[1] - E[1], x.lip[2] - E[2], this.deep ? 0.01 : 8); on = true; } } let X = x; if (!on) { C.w = 0; let best = 150 * 150; for (const o of this.live.values()) if (o.shown) { const m = far2(o.lip, E); if (m < best) { best = m; X = o; C.set(o.lip[0] - E[0], o.lip[1] - E[1], o.lip[2] - E[2], -3.6); } } } A.uCaveN.value.set(...(X?.out || [0, 1, 0]));      // above 0 inside, below 0 outside, looking in
    const f = X?.cave?.hues.haze || h?.haze || [0.01, 0.012, 0.016], k = A.uCaveFog.value; k.set(f[0], f[1], f[2], X?.cave ? hazeOf(X.cave.plan) : 0.024);
  }
  // far enough in, nothing out there can be seen: then it is not drawn, and does not cost anything
  _deep(dt, c, EH, E, e) {
    if ((this.dt = (this.dt || 0) - dt) > 0) return; this.dt = 0.12; let deep = false; if (this.held) deep = false; else if (EH && e > 22) { deep = true; const F = EH.F, z = c.lipZ - 0.5; for (const [x, y] of [[0, 1.6], [2, 1.2], [-2, 1.2], [0, 3.4], [0, 0.5]]) if (EH.free(F.out(x, -0.27 * z + y, z, [0, 0, 0]), E, 0) > 0.985) { deep = false; break; } } if (deep === this.deep) return;
    this.deep = deep; this.planet?.dark?.(deep); this._others(deep); if (this.g?.pipe) { if (deep) { this.shadows = this.g.pipe.shadows; this.g.pipe.shadows = false; } else this.g.pipe.shadows = this.shadows ?? true; }
  }
  _others(on) {
    const S = this.stage; if (!on) { for (const o of this.hidden) o.visible = true; this.hidden.length = 0; return; } const mine = new Set(); for (const c of this.live.values()) if (c.H === this.here) { for (const m of c.meshes) mine.add(m); for (const m of c.beings?.meshes || []) mine.add(m); } const g = this.g, own = [g?.body3?.root, g?.ship?.root]; for (const c of this.live.values()) if (c.H !== this.here) for (const m of [...c.meshes, ...(c.beings?.meshes || [])]) if (m.visible) { m.visible = false; this.hidden.push(m); }
    for (const p of Object.values(g?.place?.parts || {})) for (const m of S.items) if (m.visible && !mine.has(m) && !own.includes(m) && (m === p?.root || m === p?.mesh || p?.root === m.parent)) { m.visible = false; this.hidden.push(m); }
  }
  // ---- finding one. A site as a place in the world, a little over the mouth
  _top(s) { return s.top || (s.top = frameOf(s, this.terra.R).out(0, 3.4, 4)); }
  _near(p, m, most, only = null) { const o = []; for (const s of cavesNear(this.world, norm(p), m).filter((s) => !only || only.has(s.id)).sort((a, b) => far2(this._top(a), p) - far2(this._top(b), p))) if (realOf(s, this.terra) && this._open(s)) { o.push(s); if (o.length >= most) break; } return o; }
  _known() { const L = this.g?.memory?.(this.world).found; return new Set(L?.filter((x) => x.kind === 'cave').map((x) => x.id)); }
  scan(p, m) { const L = this._near(p, m, 2), t = this.g.t; for (const s of L) { this.g.face?.found?.('cave', s.id, this._top(s)); this.shows = this.shows.filter((x) => x.s !== s); this.shows.push({ s, t, wait: Math.sqrt(far2(this._top(s), p)) / 110 }); } if (L.length) this.any = true; this.kt = -9; return L; }
  // those one knows of. Looked up again twice a second at most
  known(p, m) { const t = this.g?.t ?? 0; if (Math.abs(t - this.kt) > 0.5) { this.kt = t; const K = this._known(); this.kn = K.size ? this._near(p, m, 3, K) : []; } return this.kn; }
  // on the screen: what the scan found, for a while; and while one is asked to go into a cave, the nearest one knows of
  signs(L) {
    const g = this.g, P = g.walker.pos, t = g.t, S = this.shows; for (let i = S.length - 1; i >= 0; i--) if (t - S[i].t > 40 || t < S[i].t || far2(this._top(S[i].s), P) < 144) S.splice(i, 1); if (this.here || this.held) return; const goal = (g.goals?.at?.id === 'cave' || g.climate?.sign) && this.known(P, 1100)[0]; for (const o of S) if (t - o.t > o.wait) this._sign(L, o.s, P); if (goal && !S.some((o) => o.s === goal)) this._sign(L, goal, P);
  }
  _sign(L, s, P) { const p0 = this._top(s), d = Math.sqrt(far2(p0, P)); if (d < 12) return; const q = s.q || (s.q = { a: 1, kind: 'cave', band: 0, tint: [0.42, 0.78, 0.74], up: norm(p0), at: [0, 0, 0] }), h = 2 + d * 0.03; madTo(q.at, p0, q.up, h); const p = this.g.face.screen(q.at); if (!p) return; const n = d > 300 ? Math.round(d / 50) * 50 : Math.round(d / 10) * 10; if (n !== q.n) { q.n = n; q.sign = `cave, ${n} m`; } q.x = p.x; q.y = p.y; L.push(q); }
  // seen with one's own eyes: looked at for a moment with nothing in between. Then it is on the map
  _see(P, E, look) {
    if (!look) return; const T = this.terra, lx = look.x ?? look[0], ly = look.y ?? look[1], lz = look.z ?? look[2], u = this._u || (this._u = [0, 0, 0]); for (const c of this.live.values()) {
      if (!c.H || !c.shown || c.seen || c.met) continue; const m = this._top(c.site), dx = m[0] - E[0], dy = m[1] - E[1], dz = m[2] - E[2], d = Math.hypot(dx, dy, dz); let ok = d < SEEN && (dx * lx + dy * ly + dz * lz) / d > 0.8 && dx * c.out[0] + dy * c.out[1] + dz * c.out[2] < 0; for (let k = 1; ok && k < 8; k++) { const f = k / 8; u[0] = E[0] + dx * f; u[1] = E[1] + dy * f; u[2] = E[2] + dz * f; const l = len(u); u[0] /= l; u[1] /= l; u[2] /= l; if (T.R + T.alt(u) > l) ok = false; }
      if (!ok) { c.eye = 0; continue; } if ((c.eye = (c.eye || 0) + 1) > 4) { c.met = true; this.any = true; this.g?.face?.found?.('cave', c.site.id, m); }
    }
  }
  // known.tally.caves: how many different ones one has been in
  _been(id) { const g = this.g; if (!g?.known || !g.memory) return; const M = g.memory(this.world), T = g.known.tally || (g.known.tally = { fish: {}, high: 0, deep: 0 }), L = M.caves || (M.caves = []); if (!L.includes(id)) { L.push(id); T.caves = (T.caves || 0) + 1; } }
  // the mouths near p: nothing should come down on them
  taken(p) { return cavesNear(this.world, norm(p), 1200).filter((s) => s.ok !== false).map((s) => ({ pos: s.dir.map((c) => c * (this.terra.R + s.alt)), radius: 0 })); }
  // may one build at p, standing at me? '' or why not
  why(p, me) { const H = this.of(me); if (H && H.way(me) > 3) return 'Not in a cave'; for (const c of this.live.values()) if (c.H && far2(c.H.mouth, p) < 17 * 17) return 'Too close to a cave'; return ''; }
  // ---- what the rest of the game asks
  calm(W0) { if (this.k < 0.01) return W0; const c = this._c || (this._c = {}), d = smooth(0.25, 0.95, this.day); Object.assign(c, W0); c.rain = W0.rain * d; c.storm = W0.storm * d; c.wind = W0.wind * lerp(0.08, 1, this.day); if (d <= 0.01) c.falls = 'none'; return c; }
  expose(ex) { return lerp(ex, (this.c || this.last)?.row?.light?.exposure ?? 2.25, 1 - this.eyeDay); }
  // ---- what a family does besides (families.js)
  _kin(dt, t, c, EH, E, who) {
    if (c !== this._was) { if (this._was?.prints) { this._was.prints.dispose(); this._was.prints = null; } this._was = c; this.black = 0; dimBeams(); } if (!c || c.row.key === 'living') return; c.shine = null; this.up = who.up; this.face = who.facing || who.look;
    if (c.beam) { const l = c.beam.update(dt, E); if (this.depth > 9) c.shine = l; } if (c.alive?.update) { const b = this._w || (this._w = { at: [0, 0, 0], view: [0, 0], lamp: 0, speed: 0 }); c.H.F.in(who.pos, b.at); b.lamp = who.lamp || 0; b.speed = who.speed || 0; const l = c.alive.update(dt, t, b); if (l) c.shine ||= l; }
    if (c.row.below && EH && (this.deep || this.depth > 18)) A.uSea.value.x = 0;      // else the picture would think it is under the sea
  }
  _heard(dt, row) {
    const L = row.sound.now, R = this.g?.sound?.R; if (!L.length || this.held || this.depth < 7) return; const W_ = this._ht || (this._ht = []), r = (a) => a[0] + (a[1] - a[0]) * Math.random(); if (this._hr !== row) { this._hr = row; W_.length = 0; } for (let i = 0; i < L.length; i++) { const s = L[i]; W_[i] ??= r(s.every); if ((W_[i] -= dt) > 0) continue; W_[i] = r(s.every); R?.shot?.(s.name, { gain: r(s.gain), rate: r(s.rate), pan: Math.random() * 1.8 - 0.9, lp: r(s.lp || [1500, 3000]), dest: R.here, room: s.room ?? 0.6, hall: s.hall ?? 0.35 }, 6); }
  }
  // a step in there: its print stays, everywhere (steps.always) or for as many steps as steps.count after one has waded through that liquid (steps.after)
  _print(e) {
    const c = this.c, s = c?.row.moves?.steps; if (!s || !e.pos || !this.face || this.held || this.depth < 3) return; const a = c.H.F.in(e.pos, this._pa || (this._pa = [0, 0, 0])), o = this._liquid(c.cave.plan, a), wet = o && a[1] < o.y - 0.02; if (wet) { if (o.kind === s.after) this.black = s.count || 40; return; } if (!s.always && !(this.black > 0)) return;
    const f = this.face, u = this.up, g = this._fv || (this._fv = [0, 0, 0]), w = this._uv || (this._uv = [0, 0, 0]); g[0] = f.x ?? f[0]; g[1] = f.y ?? f[1]; g[2] = f.z ?? f[2]; w[0] = u.x ?? u[0]; w[1] = u.y ?? u[1]; w[2] = u.z ?? u[2]; c.prints ||= new Prints(this.stage, c.H.mid); c.prints.add(e.pos, w, g, e.left, s.always ? s.shade : lerp(1, s.shade, this.black-- / (s.count || 40)));
  }
  _liquid(plan, a) { for (const o of plan.liquids || NONE) if (Math.hypot(a[0] - o.x, a[2] - o.z) < o.r && a[1] < o.y + 6 && a[1] > o.y - (o.deep || 3) - 3) return o; return null; }
  feel(p) {
    const f = this.F; f.on = false; f.lift = f.slip = f.grip = f.harm = f.slow = 0; f.push[0] = f.push[1] = f.push[2] = 0; f.sea = undefined; const H = this.held ? null : this.of(p); if (!H || H.row.key === 'living') return f; const P = H.c.plan, a = H.F.in(p, this._fa || (this._fa = [0, 0, 0])), row = H.row, F = H.F; f.on = true; if (row.below) f.sea = null;
    const o = this._liquid(P, a); if (o) f.sea = F.L + o.y; const k = 1 - porch(P, a[0], a[1], a[2]); if (k <= 0) return f; const wet = o && a[1] < o.y - 0.1; if (!wet) f.slip = row.moves.slip * k; else { if (o.harm) f.harm = o.harm * k; if (o.slow) f.slow = o.slow * k; } let slide = 0;
    for (const z of P.zones) { const w = within(z, a[0], a[1], a[2]) * k; if (w <= 0) continue; if (z.slip) f.slip = Math.max(f.slip, z.slip * w); if (z.lift) f.lift = Math.max(f.lift, z.lift * w); if (z.grip) f.grip = Math.max(f.grip, z.grip * w); if (z.harm) f.harm = Math.max(f.harm, z.harm * w); if (z.slide && !wet) slide = Math.max(slide, z.slide * w); if (z.push) for (let i = 0; i < 3; i++) f.push[i] += (F.X[i] * z.push[0] + F.U[i] * z.push[1] + F.Z[i] * z.push[2]) * w; }
    if (slide > 0) { const n = H.ground(p, this._fg || (this._fg = { alt: 0, normal: [0, 1, 0] })).normal, l = len(p), c = (n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) / l, s = Math.sqrt(Math.max(0, 1 - c * c)); if (s > 0.12) { const v = slide * (s - 0.12) / s; for (let i = 0; i < 3; i++) f.push[i] += (n[i] - p[i] / l * c) * v; } } return f;
  }
  // may a creature stand there? In a family's cave not in a lake and not in the first room
  dry(p) { const H = this.of(p); if (!H || H.row.key === 'living') return true; const a = H.F.in(p, this._da || (this._da = [0, 0, 0])), o = this._liquid(H.c.plan, a); return !(o && a[1] < o.y - 0.4) && porch(H.c.plan, a[0], a[1], a[2]) <= 0; }
  shelter(p) { if (this.held) return 1; const H = this.of(p); return H ? smooth(2, 10, H.way(p, SHUT)) : 0; }
  dispose() { this.alive = false; this._quiet?.(); if (this.deep) { this.deep = false; this.planet?.dark?.(false); this._others(false); if (this.g?.pipe) this.g.pipe.shadows = this.shadows ?? true; } this._undo(); if (this.planet) this.planet.under = null; for (const c of this.live.values()) this._drop(c); this.live.clear(); for (const m of this.hm || []) m?.dispose(); relight(this.g?.body3?.root, false); relight(this.g?.crew?.companion?.bot?.root, false); A.uCaveAt.value.w = 0; WAKE.value = 1; STIR.uEvK.value.x = 0; }
}
