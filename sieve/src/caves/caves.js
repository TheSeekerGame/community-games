// The caves of the world one is at. One is made in a worker as soon as one is a few hundred meters off, so it stands there, whole, long before anybody can
// look in; the ground has a real hole at its mouth and one walks in as over any other ground. Nothing changes at a line: everything goes by how far
// it is back to the open sky (hollow.js way), measured along the air.
//
//   new Caves({ stage, terra, world, bus, planet, game, herd })     update(dt, t, person) after planet.update     dispose()
//   here        the cave one is in, or null       inside: under its roof      deep: so far in that nothing outside can be seen, and none of it is drawn
//   day         1 outside .. 0: how much daylight there is where one stands. The rest asks for it: light(), exposure, wind, rain, sound
//   calm(W)     the weather as it is felt here     lights: for the shared lamps     bump(): has the head met the ceiling?
//   The floor in there comes through terra.ground(), so whoever asks for the ground gets it: feet, dust, falling pieces. Walls: push() free() room() for controller.js
// Says: cave-seen { id, pos }, cave { in, id }.
import * as THREE from '../three.js';
import { lit, cast, LAYER, U } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { clamp, damp, lerp, smooth, norm, len, dot } from '../core/math.js';
import { hash3, unit } from '../core/hash.js';
import { setFrame } from '../ruins/parts.js';
import { cavesNear, frameOf } from './plan.js';
import { Hollow, EDGE } from './hollow.js';
import { Beings, crowd } from './beings.js';
import { cavernOf } from './species.js';
import { thing } from './shapes.js';
import { IN, MINE, WAKE, LAMP, relight, wallMat, starMat, pointsMesh } from './look.js';

const NEAR = 460, FAR = 640, KINDS = ['caps', 'reeds', 'glass', 'ore', 'eggs'], TALL = { caps: 0.55, reeds: 1.2, glass: 1.5, ore: 1.5, eggs: 0.35 }, WIDE = { caps: 0.16, reeds: 0.1, glass: 0.42, ore: 0.5, eggs: 0.42 }, far2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
let W = null, job = 0; const open = new Map();
function ask(world, site, done) {                              // one worker for all of them; without one (tests) it is made here
  if (W === null) try { W = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); W.onmessage = (e) => { const f = open.get(e.data.job); open.delete(e.data.job); if (e.data.err) console.error('cave:', e.data.err); f?.(e.data.cave); }; W.onerror = (e) => { console.error('cave worker:', e.message); for (const f of open.values()) f(null); open.clear(); }; } catch { W = false; }
  if (W) { open.set(++job, done); W.postMessage({ job, world, site }); } else import('./build.js').then((m) => done(m.buildCave(world, site)));
}
export class Caves {
  constructor({ stage, terra, world, bus, planet, game, herd = null }) {
    this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.planet = planet; this.g = game; this.live = new Map(); this.L = []; this.t = 0; this.here = null; this.inside = false; this.deep = false; this.day = 1; this.eyeDay = 1; this.lights = []; this.alive = true; this.busy = false; this.void = new Set(); this.held = null; this.life = cavernOf(world); this.at = [0, 0, 0]; this.said = false; this.gone = planet?.taken?.size || 0; this.drip = 2; this.k = 0; this.hidden = [];
    // the ground, for everybody who asks: in a cave it is the floor of the cave
    const ground = terra.ground, height = terra.height, me = this, G = { alt: 0, normal: [0, 1, 0], cave: true }, O = { alt: 0, normal: [0, 1, 0] }; this._undo = () => { terra.ground = ground; terra.height = height; };
    terra.ground = function (p, eps) {
      if (me.held && far2(p, me.held) < 9) { G.alt = len(me.held) - terra.R; const u = norm(p); for (let i = 0; i < 3; i++) G.normal[i] = u[i]; return G; } const H = me.of(p); if (!H) return ground.call(this, p, eps); H.ground(p, G); const z = H.zone(p); if (z < EDGE - 2.5) return G;      // near the rim of it the two are led into each other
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
    const L = cavesNear(this.world, norm(P), NEAR, this.held ? 1e9 : 1, this.L), d = (s) => Math.sqrt(far2(P, s.dir.map((c) => c * (this.terra.R + s.alt)))); let best = null, most = NEAR;
    for (const s of L) { if (this.live.has(s.id) || this.void.has(s.id)) continue; const x = d(s); if (x < most) { most = x; best = s; } }
    if (best && this.g?.place?.parts?.build?.taken) { const m = frameOf(best, this.terra.R).out(0, 0, 5); if (this.g.place.parts.build.taken(m).some((b) => far2(b.pos, m) < 17 * 17)) { this.void.add(best.id); best = null; } }      // somebody has built there: then the ground stays whole
    if (best && !this.busy) { this.busy = true; const c = { site: best, H: null, shown: false, meshes: [], late: [] }; this.live.set(best.id, c); ask(this.world, best, (cave) => { this.busy = false; if (!this.alive) return; if (!cave) { this.live.delete(best.id); this.void.add(best.id); return; } this._raise(c, cave); }); }
    for (const [id, c] of this.live) if (c.H && d(c.site) > FAR && this.here !== c.H) { this._drop(c); this.live.delete(id); }
    if (this.held && !this.busy) { const H = [...this.live.values()].find((c) => c.H && c.H.holds(this.held)); if (H || !best) this.held = null; }
  }
  _raise(c, cave) {
    c.cave = cave; const H = c.H = new Hollow(cave, this.terra.R), h = cave.hues, st = this.stage, G = this.planet?.mat?.uniforms; c.mat = wallMat(h, this.world); if (G) { c.mat.uniforms.uWetness = G.uWetness; c.mat.uniforms.uSnowFall = G.uSnowFall; } c.pos = H.F.out(0, 0, 0); c.lipZ = cave.plan.lip + 0.5; c.lip = H.F.out(0, -0.27 * c.lipZ + 1.9, c.lipZ); c.out = H.F.Z.map((v) => -v);
    const mk = (k) => { const g = new THREE.BufferGeometry(); g.setAttribute('aPos', new THREE.BufferAttribute(k.pos, 4)); g.setAttribute('aNor', new THREE.BufferAttribute(k.nor, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(k.col, 4, true)); g.setAttribute('aLit', new THREE.BufferAttribute(k.lit, 4, true)); g.setIndex(new THREE.BufferAttribute(k.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), k.r); const m = new THREE.Mesh(g, c.mat); m.renderOrder = 1; return [m, k.at]; };
    // the mouth first and all at once, for the ground opens in the same moment; the rest, which nobody can see from here, a few pieces a frame
    const near = cave.chunks.filter((k) => Math.sqrt(far2(k.at, H.mouth)) < k.r + EDGE + 5), rest = cave.chunks.filter((k) => !near.includes(k)); for (const k of near) this._add(c, ...mk(k)); for (const k of rest) c.late.push(() => this._add(c, ...mk(k)));
    c.dmat = lit({ name: 'cave-things', grain: 0.75, uniforms: { ...IN, uGlow: WAKE } }); for (const d of cave.decor) c.late.push(() => { const s = d.geo, g = new THREE.BufferGeometry(); if (s.attributes) g.copy(s); else { for (const k in s.attrs) g.setAttribute(k, new THREE.BufferAttribute(...s.attrs[k])); g.setIndex(new THREE.BufferAttribute(s.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...s.c), s.r); } const m = new THREE.Mesh(g, c.dmat); setFrame(m, { x: H.F.X, y: H.F.U, z: H.F.Z }); this._add(c, m, H.F.out(...d.at)); });
    c.late.push(() => { const n = cave.stars.length / 6; if (!n) return; const S = cave.stars, p = [0, 0, 0], m = pointsMesh(n, (i, a, b) => { H.F.out(S[i * 6], S[i * 6 + 1], S[i * 6 + 2], p); for (let k = 0; k < 3; k++) a[i * 4 + k] = p[k] - H.mid[k]; a[i * 4 + 3] = S[i * 6 + 3]; b[i * 2] = S[i * 6 + 4]; b[i * 2 + 1] = S[i * 6 + 5]; }, starMat(h)); m.layers.set(LAYER.FX); m.renderOrder = 5; this._add(c, m, H.mid); });
    for (const key of KINDS) c.late.push(() => this._sow(c, key)); c.late.push(() => { c.beings = new Beings({ stage: st, cave, hollow: H, life: this.life.life }); const k = c.part; c.part = -1; this._part(c, k || 0); });
    c.sp = []; c.shown = true; c.fade = this.held ? 1 : 0; this.planet?.clear?.(H.mouth, EDGE - 0.5); if (this.held) while (c.late.length) c.late.shift()();
  }
  // from outside nobody sees past the first room, and from far off nothing of what is inside at all: k 0 all of it, 1 as far as the first room, 2 only the mouth
  _part(c, k) { if (c.part === k) return; c.part = k; for (const m of c.meshes) this._cut(c, m); for (const m of c.beings?.meshes || []) m.visible = k < 2; }
  _cut(c, m) { const f = m.userData.off; m.visible = !c.part || (c.part === 1 ? f < 50 : f < EDGE + 9); }
  _add(c, m, at) { this.stage.add(m, at); c.meshes.push(m); m.userData.off = m.frustumCulled ? Math.sqrt(far2(at, c.H.mouth)) - (m.geometry.boundingSphere?.radius || 0) : 45; if (c.part) this._cut(c, m); if (this.deep && this.here !== c.H) m.visible = false; return m; }
  // what one can take: the same kind of thing as planet.near() gives, so that the cutter, the scanner and the hand need not know
  _sow(c, key) {
    const spec = this.life[key], L = c.cave.spots[key]; if (!spec || !L.length) return; const geo = thing(key, spec), mat = lit({ name: 'cave-find', instanced: true, grain: key === 'glass' ? 0 : 0.6, wrap: 0.3, uniforms: { ...IN } }), C = crowd(geo, L.length, mat), F = c.H.F, p = [0, 0, 0], a = C.a;
    const sp = { spec, slot: 0, i: 0, height: TALL[key], radius: WIDE[key], hollow: false, swept: false, lods: [{ G: C.G, m: C.m, mat }] }, cell = { sets: [a], center: c.H.mid, key: c.site.id }; sp.hits = L.map((q, i) => { F.out(q.x, q.y, q.z, p); const id = `${spec.id}:${c.site.id}:${i}`, h = hash3(spec.id, i, c.site.seed), o = i * 8; for (let k = 0; k < 3; k++) a[o + k] = p[k] - c.H.mid[k]; a[o + 3] = this.planet?.taken?.has(id) ? 0 : q.s; a[o + 4] = q.yaw; a[o + 5] = unit(h); a[o + 6] = unit(hash3(h, 1, 2)); a[o + 7] = 1; return { sp, spec, pos: [p[0], p[1], p[2]], scale: q.s, id, cell, i: o, d: 0 }; }); C.b.needsUpdate = true; sp.buf = C.b; c.sp.push(sp); this._add(c, C.m, c.H.mid);
  }
  _drop(c) { for (const m of c.meshes) { cast(m, false); this.stage.remove(m); m.geometry.dispose(); if (m.material !== c.mat && m.material !== c.dmat) m.material.dispose(); } c.mat?.dispose(); c.dmat?.dispose(); c.beings?.dispose(); c.meshes.length = 0; }
  _things(p, r, out, solid) {
    const H = this.of(p); if (!H || H.way(p) < 2) return null; out.length = 0; const c = [...this.live.values()].find((x) => x.H === H);
    for (const sp of c.sp) { const soft = sp.spec.band === 0; if (soft === !!solid) continue; for (const h of sp.hits) { if (h.cell.sets[0][h.i + 3] === 0) continue; const d = Math.sqrt(far2(h.pos, p)); if (d < r + (solid ? sp.radius * h.scale : 0)) { h.d = d; out.push({ ...h, pos: h.pos.slice() }); } } } out.sort((a, b) => a.d - b.d); return out;
  }
  beings(p, r) { const o = this._b || (this._b = []); o.length = 0; for (const c of this.live.values()) if (c.beings && c.H === this.here) for (const b of c.beings.list) { if (b.hidden) continue; const d = Math.sqrt(far2(b.pos, p)); if (d < r + (b.spec.size > 3 ? 2 : 0)) { b.dist = d; o.push(b); } } return o; }

  // ---- every frame
  update(dt, t, who) {
    const g = this.g, P = who.pos, E = this.stage.eye, on = who.mode !== 'seat' && who.mode !== 'cabin' && !who.inside; if ((this.t -= dt) <= 0) { this.t = 0.15; if (who.mode !== 'seat' || who.speed < 300) this._stream(P); }
    let c = null; for (const x of this.live.values()) { if (x.late.length) { for (let i = 0; i < 3 && x.late.length; i++) x.late.shift()(); if (this.deep && x.H !== this.here) this._others(true); } if (x.fade < 1) x.mat.uniforms.uFadeIn.value = x.fade = Math.min(1, x.fade + dt / 0.8); else if (x.mat) x.mat.uniforms.uFadeIn.value = 1; if (on && x.H && x.H.holds(P)) c = x; }
    { const L = this.live.values(); for (const x of L) if (x.H && !this.deep) { const own = x.H.holds(E), k = own && x.H.way(E) > 2 ? 0 : far2(x.H.mouth, E) < 70 * 70 ? 1 : 2; this._part(x, k); } }
    this._holes(); const H = c?.H || null; if (H !== this.here) { this.here = H; this.c = c; if (!H) this.was = 0; } const T = this._T || (this._T = [0, 0, 0]), u = who.up; let w = 0, e = 0;
    if (H) { const k = u ? [u.x ?? u[0], u.y ?? u[1], u.z ?? u[2]] : norm(P); for (let i = 0; i < 3; i++) T[i] = P[i] + k[i] * 1.1; w = H.way(T); } const EH = c && H.holds(E) ? H : null; if (EH) e = EH.way(E); else if (H && w > 6) e = w;
    this.depth = this.held ? 99 : w; this.day = damp(this.day, Math.exp(-this.depth / 6.5), 9, dt); this.eyeDay = damp(this.eyeDay, Math.exp(-(this.held ? 99 : e) / 6.5), 9, dt); this.k = 1 - this.day; this.inside = this.depth > 1.2;
    if (c && on && !this.held) { if (g?.ride?.on && this.depth > 0.8) g.ride.stow(); if (!this.said && this.depth > 5) { this.said = true; this._been(c.site.id); this.bus?.emit('cave', { in: true, id: c.site.id }); } else if (this.said && this.depth < 2) { this.said = false; this.bus?.emit('cave', { in: false, id: c.site.id }); } } else if (!c && this.said) { this.said = false; this.bus?.emit('cave', { in: false }); }
    if (on) for (const x of this.live.values()) if (x.H && !x.seen && far2(x.pos, P) < 30 * 30) { x.seen = true; this.bus?.emit('cave-seen', { id: x.site.id, pos: x.pos }); g?.face?.found?.('cave', x.site.id, x.pos); }
    this._light(dt, H, EH, E, P, who); this._deep(dt, c, EH, E, e);
    if (this.planet && this.planet.taken.size !== this.gone) { this.gone = this.planet.taken.size; for (const x of this.live.values()) for (const s of x.sp || []) s.buf.needsUpdate = true; }
    const L = this.lights; L.length = 0; for (const x of this.live.values()) { if (!x.beings) continue; const near = x.H === H; if (!near && !x.beings.idle) x.beings.idle = true; if (!near) continue; x.beings.idle = false; const b = this._w || (this._w = { at: [0, 0, 0], view: [0, 0], lamp: 0, speed: 0 }); H.F.in(P, b.at); const v = who.look || who.facing, F = H.F; if (v) { const q = [v.x ?? v[0], v.y ?? v[1], v.z ?? v[2]]; b.view[0] = dot(q, F.X); b.view[1] = dot(q, F.Z); const l = Math.hypot(...b.view) || 1; b.view[0] /= l; b.view[1] /= l; } b.lamp = who.lamp || 0; b.speed = who.speed || 0; x.beings.update(dt, t, b); if (x.beings.steps && !this.held) this._tick(x.beings.stepAt); x.beings.lights.sort((p, q) => p.d - q.d); for (let i = 0; i < Math.min(2, x.beings.lights.length); i++) L.push(x.beings.lights[i]); }
    if (H && this.depth > 7 && !this.held && (this.drip -= dt) <= 0) { this.drip = 0.5 + 5 * Math.random() ** 2; const R = g?.sound?.R; R?.shot?.('drip', { gain: 0.03 + 0.09 * Math.random() ** 2, rate: 0.55 + 0.6 * Math.random(), pan: Math.random() * 1.8 - 0.9, lp: 900 + 2600 * Math.random(), dest: R.here, room: 0.6, hall: 0.35 }, 6); }
  }
  _tick(d) { const R = this.g?.sound?.R; R?.shot?.('tap', { gain: 0.05 * clamp(1.3 - d / 18, 0.1, 1), rate: 1.6 + Math.random() * 0.3, lp: 2400, dest: R.here, room: 0.5, hall: 0.25 }, 4); }
  // the pieces of ground at a mouth are drawn by a material with a hole in it
  _holes() {
    const pl = this.planet, M = this.uM || (this.uM = { value: [new THREE.Vector4(), new THREE.Vector4()] }), E = this.stage.eye; let n = 0; const L = this._hl || (this._hl = []); L.length = 0; for (const x of this.live.values()) if (x.shown && n < 2) { const m = x.H.mouth; M.value[n++].set(m[0] - E[0], m[1] - E[1], m[2] - E[2], (EDGE - 0.9) * Math.min(1, x.fade * 3)); L.push(m); } for (; n < 2; n++) M.value[n].w = 0; if (!pl?.drawn || (!L.length && !this.hadHoles)) return; this.hadHoles = L.length > 0;
    for (const q of pl.drawn) { if (!q.mesh) continue; let hit = false; for (const m of L) { const r = q.rad + EDGE; if (far2(q.c, m) < r * r) hit = true; } const base = pl._mat(q.level), H = this.hm || (this.hm = []); if (hit && !H[q.level]) H[q.level] = new THREE.ShaderMaterial({ name: 'ground', defines: { HOLE: 1 }, vertexShader: base.vertexShader, fragmentShader: base.fragmentShader, uniforms: { ...base.uniforms, uMouths: M } }); const want = hit ? H[q.level] : base; if (q.mesh.material !== want) q.mesh.material = want; }
  }
  _light(dt, H, EH, E, P, who) {
    const h = (this.c || this.last)?.cave?.hues; if (this.c) this.last = this.c; const d = this.day, S = U.uSkyCol.value, amb = this._a || (this._a = [0.02, 0.024, 0.032]); if (h) for (let i = 0; i < 3; i++) amb[i] = [0.030, 0.034, 0.043][i] + h.glow[i] * 0.022; IN.uSkyCol.value.set(amb[0], amb[1], amb[2]); IN.uHorCol.value.set(amb[0], amb[1], amb[2]).multiplyScalar(0.8); IN.uGndCol.value.set(amb[0], amb[1], amb[2]).multiplyScalar(0.55); IN.uSunCol.value.set(0, 0, 0); void S;
    // whoever walks here stands in what light there is: the sky's, less and less of it, and what glows near by
    const add = this._g || (this._g = [0, 0, 0]); add[0] = add[1] = add[2] = 0; if (H && d < 0.9) { const a = H.F.in(P, this._q || (this._q = [0, 0, 0])); for (const o of this.c.cave.glows) { const r2 = (o.x - a[0]) ** 2 + (o.y - a[1] - 1) ** 2 + (o.z - a[2]) ** 2; if (r2 > o.r * o.r) continue; const v = (1 - r2 / (o.r * o.r)) ** 2 / (1 + r2 * 0.12) * o.k * 0.4 * WAKE.value; for (let i = 0; i < 3; i++) add[i] += o.c[i] * v; } }
    for (const k of ['uSkyCol', 'uHorCol', 'uGndCol']) { const f = k === 'uGndCol' ? 0.6 : 1, m = MINE[k].value.copy(U[k].value).multiplyScalar(d).addScaledVector(IN[k].value, 1 - d); m.x += add[0] * (1 - d) * f; m.y += add[1] * (1 - d) * f; m.z += add[2] * (1 - d) * f; } MINE.uSunCol.value.copy(U.uSunCol.value).multiplyScalar(smooth(0.45, 0.95, d));
    if ((this.rl = (this.rl || 0) - dt) <= 0) { this.rl = 0.5; const g = this.g; if (g?.body3) relight(g.body3.root); const m = g?.crew?.companion?.bot?.root; if (m) relight(m); }
    const lamp = clamp((who.lamp || 0) * (1 - d) * 1.4, 0, 1); WAKE.value = damp(WAKE.value, H && d < 0.8 ? lerp(1.5, 0.75, lamp) : 1, 1.1, dt); LAMP.value.set(P[0] - E[0], P[1] - E[1], P[2] - E[2], lamp);
    // the air in here, for the last pass: what is not seen through the mouth is seen through the cave's own dark
    const C = A.uCaveAt.value, x = this.c, ed = this.eyeDay; let on = false; if (this.held) { C.set(0, 0, 0, 0.01); on = true; } else if (EH) { const q = EH.F.in(E, this._q || (this._q = [0, 0, 0])); if (q[2] > x.lipZ + 0.15 || EH.way(E) > 7) { C.set(x.lip[0] - E[0], x.lip[1] - E[1], x.lip[2] - E[2], this.deep ? 0.01 : 8); on = true; } } let X = x; if (!on) { C.w = 0; let best = 150 * 150; for (const o of this.live.values()) if (o.shown) { const m = far2(o.lip, E); if (m < best) { best = m; X = o; C.set(o.lip[0] - E[0], o.lip[1] - E[1], o.lip[2] - E[2], -3.6); } } } A.uCaveN.value.set(...(X?.out || [0, 1, 0]));      // above 0 inside, below 0 outside, looking in
    const f = X?.cave?.hues.haze || h?.haze || [0.01, 0.012, 0.016], k = A.uCaveFog.value; k.set(f[0], f[1], f[2], 0.024);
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
  // known.tally.caves: how many different ones one has been in
  _been(id) { const g = this.g; if (!g?.known || !g.memory) return; const M = g.memory(this.world), T = g.known.tally || (g.known.tally = { fish: {}, high: 0, deep: 0 }), L = M.caves || (M.caves = []); if (!L.includes(id)) { L.push(id); T.caves = (T.caves || 0) + 1; } }
  // the mouths near p: nothing should come down on them
  taken(p) { return cavesNear(this.world, norm(p), 1500).map((s) => ({ pos: s.dir.map((c) => c * (this.terra.R + s.alt)), radius: 0 })); }
  // may one build at p, standing at me? '' or why not
  why(p, me) { const H = this.of(me); if (H && H.way(me) > 3) return 'Not in a cave'; for (const c of this.live.values()) if (c.H && far2(c.H.mouth, p) < 17 * 17) return 'Too close to a cave'; return ''; }
  // ---- what the rest of the game asks
  calm(W0) { if (this.k < 0.01) return W0; const c = this._c || (this._c = {}), d = smooth(0.25, 0.95, this.day); Object.assign(c, W0); c.rain = W0.rain * d; c.storm = W0.storm * d; c.wind = W0.wind * lerp(0.08, 1, this.day); if (d <= 0.01) c.falls = 'none'; return c; }
  expose(ex) { return lerp(ex, 2.25, 1 - this.eyeDay); }
  dispose() { this.alive = false; if (this.deep) { this.deep = false; this.planet?.dark?.(false); this._others(false); if (this.g?.pipe) this.g.pipe.shadows = this.shadows ?? true; } this._undo(); if (this.planet) this.planet.under = null; for (const c of this.live.values()) this._drop(c); this.live.clear(); for (const m of this.hm || []) m?.dispose(); relight(this.g?.body3?.root, false); relight(this.g?.crew?.companion?.bot?.root, false); A.uCaveAt.value.w = 0; WAKE.value = 1; }
}
