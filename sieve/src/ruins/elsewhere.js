// What a ring shows: things that stand here and are somewhere else, and things somebody
// buried. Nobody sees either until the fork is rung outward; then, as the wave gets to them,
// they come through for a while. What stands elsewhere can be recorded, and stays faintly in
// sight for whoever did. What was buried can be rung up out of the ground, once.
//
//   const X = new Elsewhere({ stage, terra, world, bus, planet, self, kept: [ids], opened: [ids] })
//   X.update(dt, t, player, seats)   seats: a function giving where people used to sit (remainders.near): some of them still do
//   X.ring(pos) -> [{ site, pos, d, name }] what will show. X.near(pos, reach) -> sites in sight and in reach
//   X.record(site)  X.open(site, done): the case comes up and opens; done() -> true once its thing is taken, false shuts it again
//   X.thin -> the nearest thing that has not been seen, if it is close enough to feel, or null      X.light -> { pos, radius, color } | null
//   site: { id, type: 'echo'|'cache', pos, form, seed, tone, chord, size, on 0..1, left (s), kept }
//   treasureOf(seed, sun) -> { world, spec }   what is in a case: something that grows on another world, a real one. sun: the star one digs at; without it, it comes from far away
//   says on the bus: 'thin-air' { pos }, 'echo-seen' { site, dist }, 'cache-seen' { pos }
import * as THREE from '../three.js';
import { Rng, hash2, hash3, hashStr } from '../core/hash.js';
import { mix, shift, INK } from '../core/color.js';
import { lit, cast, fx, U, NOISE_GLSL } from '../gfx/materials.js';
import { SHOW } from '../gfx/glsl.js';
import { A } from '../gfx/composite.js';
import { Mesher } from '../gfx/kit.js';
import { TINT } from '../essence/tones.js';
import { cross, pure, ranked } from '../essence/essence.js';
import { nearness } from '../essence/self.js';
import { ecologyOf } from '../essence/ecology.js';
import { makeSystem } from '../universe/system.js';
import { GEN, HOUR_WORLD, planetOf } from '../universe/types.js';
import { START } from '../game/home-sun.js';
import * as Num from '../core/numbers.js';
import { clamp, damp, lerp, smooth, norm, cross as x3, TAU } from '../core/math.js';
import { Cells } from './landmarks.js';
import { frame, setFrame, toWorld, Glows } from './parts.js';
import { shapeOf, turning, nameOfEcho, FORMS, FAR4 } from './shapes.js';

export const isFree = (form) => FORMS.free.includes(form);
export const SENSE = 240, CELL = 240, FEEL = 42;                 // how far a ring carries; how far apart things are; how near you feel one
const RISE = 2.3;                                                // seconds for a case to come up and open

// ---------------------------------------------------------------- where
const memo = new WeakMap();
export function elsewhereOf(world) {
  let c = memo.get(world); if (c) return c; const bare = world.kind === 'silent' || world.kind === 'one', full = bare ? 0.95 : 0.84, own = world.nature.length ? world.chord : pure(0);
  c = new Cells(world, CELL, 0xe15e, (id, dir, r) => {
    if (!r.chance(full)) return null; const seed = r.u32(); if (!bare && r.chance(0.36)) return { id: `C${id}`, type: 'cache', dir, seed, size: 0.9, yaw: r.next() * TAU };
    return echoAt(`E${id}`, dir, r, own, seed, r.chance(bare ? 0.55 : 0.42) ? r.pick(FORMS.free) : r.pick(FORMS.stand));
  }); memo.set(world, c); return c;
}
// its nature is mostly what this place has least of
function echoAt(id, dir, r, own, seed, form) {
  const tone = r.weighted(own.map((v) => (1.05 - v) ** 3)), chord = cross({ seed, chord: own }, { seed: hash2(seed, 5), chord: pure(tone) }, 0.72, 0.5).chord, free = FORMS.free.includes(form), high = { mast: 11, panel: 6.5, beacon: 5, coil: 6.5, probe: 3.2, couch: 3, dish: 6, glider: 6, pod: 4.4, dial: 6, hatch: 4.4, port: 5 }[form] || 4;
  const size = form === 'sitter' ? 1 : free ? r.range(3, 5.5) : high * r.range(0.9, 1.2); return { id, type: 'echo', dir, form, seed, tone, chord, free, size: size * (form !== 'sitter' && r.chance(0.13) ? r.range(3, 6) : 1), yaw: r.next() * TAU };
}
// the flattest spot close by. Things from elsewhere do not mind water: they stand on it.
function settle(s, T) {
  const r = new Rng(s.seed, 'settle'), F = frame(s.dir, 0), sea = T.sea ?? null; let best = null;
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + r.next(), d = i ? 14 + 5 * i : 0, u = norm(toWorld(F, [0, 0, 0], [Math.sin(a) * d, T.R, Math.cos(a) * d])), h = T.alt(u); let lo = h, hi = h; for (let j = 0; j < 3; j++) { const q = T.alt(norm(toWorld(F, [0, 0, 0], [Math.sin(a) * d + Math.sin(j * 2.1) * 3, T.R, Math.cos(a) * d + Math.cos(j * 2.1) * 3]))); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    const depth = sea === null ? -9 : sea - h, v = (hi - lo) + (s.type === 'cache' && depth > 0 ? 0.6 + depth * 0.1 : 0); if (!best || v < best.v) best = { v, u, h, depth };
  }
  if (s.type === 'cache' && best.depth > 26) return false; const wet = s.type === 'echo' && best.depth > 0.3, k = T.R + (wet ? sea : best.h); s.base = best.u.map((c) => c * k); s.F = frame(best.u, s.yaw); s.wet = wet; const up = s.type === 'cache' ? 0.25 : s.free ? s.size * 0.55 + 0.5 : Math.min(1.4, s.size * 0.5);
  s.at = s.free ? s.base.map((c, i) => c + best.u[i] * (s.size * 0.55 + 0.5)) : s.base; s.pos = s.base.map((c, i) => c + best.u[i] * Math.min(up, 2.2)); return true;
}

// ---------------------------------------------------------------- what is in a case
const things = new Map(), HOUR = 192, EMBERS = 191651742;       // the case of the very first door (game/gate.js), and its flower: the third lamp asks for just that one
const takeable = (w) => { const e = ecologyOf(w); return [...e.flora, ...e.minerals].filter((s) => s.take && ['flower', 'crystal', 'fungus', 'shrub'].includes(s.role)); };
const striking = (w, r) => (w.rings ? 1.2 : 0) + (w.kind === 'dark' ? 1.5 : 0) + (w.air.aurora || 0) + Math.abs(w.heat) * 0.6 + w.life * 0.8 + r.next() * 0.8, rare = (L, r) => { const v = L.filter((s) => s.veil >= 0); return r.pick(v.length && r.chance(0.7) ? v : L); };
export function treasureOf(seed, sun = 0) {
  const key = `${seed}.${sun}.${GEN.now}`; let b = things.get(key); if (b) return b; const r = new Rng(seed, 'case');
  if (seed === HOUR) { const world = makeSystem(Num.sunOf(HOUR_WORLD)).bodies.find((o) => o.world.n === HOUR_WORLD).world, spec = ecologyOf(world).flora.find((s) => s.id === EMBERS); b = spec && { v: 0, world, spec }; }
  if (!b && GEN.now) b = kind(r, sun);
  for (let i = 0; i < 40 && !(GEN.now && b) && (i < 5 || !b); i++) {      // as long as no world is of a type: the most striking of five suns
    const p = Num.PR[r.int(300, Num.COUNT - 2)], S = makeSystem(p); for (const o of S.bodies) { const w = o.world; if (w.moonOf || o.parent || !['land', 'dark'].includes(w.kind)) continue; const L = takeable(w); if (!L.length) continue; const spec = rare(L, r), v = striking(w, r); if ((!b || v > b.v) && Num.sunOf(w.n) === w.sun) b = { v, world: w, spec }; }      // only where one can go: some numbers are at home at another sun
  }
  if (things.size > 60) things.clear(); if (b) things.set(key, b); return b;
}
// Where things have types, half of the cases tell of a star near by and half of one far away, and always of a world with life in it, or of one that still tries;
// one in eight of the far ones of a dark world. A living one counts three times as much
function kind(r, sun) {
  const alive = (p) => { if (p === sun || p === START || p < 3) return null; const o = planetOf(p); return o && (o.family === 'living' || o.family === 'harsh') ? { ...o, p, k: o.family === 'living' ? 3 : 1 } : null; };
  const made = (o) => { const w = makeSystem(o.p).bodies.find((x) => !x.parent && x.world.n === o.n).world, L = takeable(w); return L.length ? { world: w, spec: rare(L, r), v: striking(w, r) * (o.k || 1) } : null; };
  if (sun && r.chance(0.5)) { const [x, y, z] = Num.place(sun), L = Num.sunsNear(x, y, z, 40, 4000).filter((s) => { const q = Num.place(s.n); return Math.hypot(q[0] - x, q[1] - y, q[2] - z) <= 40; }).map((s) => alive(s.n)).filter(Boolean); while (L.length) { const i = r.weighted(L.map((o) => o.k)), b = made(L[i]); if (b) return b; L.splice(i, 1); } }
  const far = () => Num.PR[r.int(300, Num.COUNT - 2)]; if (r.chance(0.125)) for (let i = 0; i < 60; i++) { const p = far(), c = Num.chain(p); if (c.length < 3) continue; const b = made({ p, n: c[r.int(1, c.length - 2)] }); if (b) return b; }
  let best = null, met = 0; for (let i = 0; i < 400 && met < 3; i++) { const o = alive(far()), b = o && made(o); if (!b) continue; met++; if (!best || b.v > best.v) best = b; } return best;
}

// ---------------------------------------------------------------- how they look
const COMMON = 'uniform mat4 uTurn; uniform float uOn, uTime, uSeed, uShow; uniform vec2 uTan, uRes; varying float vT, vH; vec3 flat4(vec4 p){ vec4 q = uTurn * p; float k = ' + FAR4.toFixed(2) + ' / (' + FAR4.toFixed(2) + ' - q.w); vT = clamp(q.w * 1.6 + 0.5, 0.0, 1.0); vec3 o = q.xyz * k; vH = o.y; float slip = 1.0 - uOn; o.x += sin(floor(o.y * 21.0) * 12.9 + floor(uTime * 11.0) * 4.1 + uSeed) * slip * slip * 0.35; return o; }';
const LINE_V = `attribute vec4 aA, aB, aE; ${COMMON} varying float vS, vG, vD; void main(){ vec3 a = (modelMatrix * vec4(flat4(aA), 1.0)).xyz; float ta = vT, ha = vH; vec3 b = (modelMatrix * vec4(flat4(aB), 1.0)).xyz; vT = mix(ta, vT, aE.x); vH = mix(ha, vH, aE.x);
  vec3 p = mix(a, b, aE.x), d = b - a; float l = length(d), D = length(p); d = l > 1e-5 ? d / l : vec3(0.0, 1.0, 0.0); vec3 S = cross(d, p / max(D, 1e-3)); S /= max(length(S), 1e-3); float px = D * uTan.y / uRes.y, w = max(aE.z, px * 0.95); p += S * aE.y * w * 1.9 + d * (aE.x * 2.0 - 1.0) * w * 0.5; vS = aE.y; vG = aE.w * clamp(aE.z / w * 1.5, 0.4, 1.0); vD = D; ${SHOW} }`;
const SEEN = `${NOISE_GLSL} uniform vec3 uC1, uC2, uInk; uniform float uGain, uSigma; uniform vec4 uMist; float through(vec2 f, float h){ float n = hash12(floor(f * 0.5) + floor(uTime * 9.0) * 0.37); return smoothstep(n * 0.85, n * 0.85 + 0.15, uOn * 1.02) * (0.82 + 0.18 * sin(h * 46.0 - uTime * 3.1)); }`;
const LINE_F = `precision highp float; uniform float uOn, uTime, uShow; varying float vT, vH, vS, vG, vD; ${SEEN} void main(){ float a = (exp(-vS * vS * 7.0) + 0.16 * (1.0 - vS * vS)) * vG * through(gl_FragCoord.xy, vH) * uShow * exp(-vD * (uSigma + uMist.x * 0.2) * 0.6); if (a < 0.004) discard; gl_FragColor = vec4(mix(uC1, uC2, vT) * a * uGain, min(0.75, a * 0.4)); }`;
const FACE_V = `attribute vec4 aA; ${COMMON} varying vec3 vP; void main(){ vP = (modelMatrix * vec4(flat4(aA), 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const FACE_F = `precision highp float; uniform float uOn, uTime, uShow; varying float vT, vH; varying vec3 vP; ${SEEN} void main(){ vec3 N = normalize(cross(dFdx(vP), dFdy(vP)) + 1e-9); float f = 1.0 - abs(dot(N, normalize(vP))); f = 0.10 + 0.9 * f * f * f; float a = through(gl_FragCoord.xy, vH) * uShow * exp(-length(vP) * uSigma * 0.6); gl_FragColor = vec4((mix(uC1, uC2, vT) * f * 0.20 * uGain + uInk * 0.10) * a, a * (0.10 + 0.10 * f)); }`;
const OVER = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const buffer = (g, n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
export function drawn(S, width) {                                // a shape -> two geometries: its lines, its faces
  const a = [], b = [], e = [], I = [], P = []; let n = 0; for (const [i, j, k] of S.E) { for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { a.push(...S.V[i]); b.push(...S.V[j]); e.push(end, side, width * Math.min(1.5, 0.6 + 0.4 * k), k); P.push(0, 0, 0); } I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4; }
  const L = new THREE.BufferGeometry(); buffer(L, 'position', P, 3); buffer(L, 'aA', a, 4); buffer(L, 'aB', b, 4); buffer(L, 'aE', e, 4); L.setIndex(I); let F = null;
  if (S.F.length) { const f = [], J = [], Q = []; let m = 0; for (const q of S.F) { for (const i of q) { f.push(...S.V[i]); Q.push(0, 0, 0); } J.push(m, m + 1, m + 2); if (q[2] !== q[3]) J.push(m, m + 2, m + 3); m += 4; } F = new THREE.BufferGeometry(); buffer(F, 'position', Q, 3); buffer(F, 'aA', f, 4); F.setIndex(J); } return { L, F };
}
// one thing from elsewhere as an object to put anywhere: also over the table aboard
export class Ghost {
  constructor({ form, seed, tone, chord }, { width = 0.02, gain = 1, faces = true } = {}) {
    const r = ranked(chord), c1 = shift(TINT[r[0] ?? tone], { l: 0.12, c: 1.2 }), c2 = mix(shift(TINT[r[1] ?? r[0] ?? tone], { l: 0.1, c: 1.1 }), INK.pale, 0.25), S = shapeOf(form, seed, tone), G = drawn(S, width); this.form = form; this.seed = seed; this.color = c1; this.root = new THREE.Group(); this.M = new Float32Array(16);
    const v = (c) => ({ value: new THREE.Vector3(...c) }); this.u = { uTurn: { value: new THREE.Matrix4() }, uOn: { value: 0 }, uShow: { value: 1 }, uSeed: { value: seed % 97 }, uTime: U.uTime, uTan: A.uTan, uRes: A.uRes, uSigma: A.uSigma, uMist: A.uMist, uGain: { value: gain }, uC1: v(c1), uC2: v(c2), uInk: v(INK.shadow) };
    const add = (g, vs, fs) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'elsewhere', ...OVER, uniforms: this.u, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; this.root.add(m); return m; }; if (G.F && faces) add(G.F, FACE_V, FACE_F); this.lines = add(G.L, LINE_V, LINE_F); fx(this.root, 4);
  }
  set(t, on, gain) { turning(this.form, this.seed, t, this.M); this.u.uTurn.value.fromArray(this.M); this.u.uOn.value = on; if (gain !== undefined) this.u.uGain.value = gain; this.root.visible = on > 0.01; }
  dispose() { for (const m of this.root.children) { m.geometry.dispose(); m.material.dispose(); } }
}
// the case: a chest somebody carried a long way, or an urn. body and lid; the lid's hinge is its nought
function caseOf(kind, pal) {
  const wood = shift(mix(pal.bark, INK.bone, 0.22), { c: 0.8 }), iron = mix(INK.hull2, pal.rock, 0.3), glow = pal.accent, b = new Mesher(), l = new Mesher();
  if (kind) {
    const c = mix(INK.bone, pal.sand, 0.5), band = mix(c, pal.accent2, 0.6); b.paint(c, { gloss: 0.35 }).lathe([[0.13, 0], [0.24, 0.14], [0.27, 0.3], [0.2, 0.46], [0.13, 0.52], [0.15, 0.56], [0.12, 0.56], [0.11, 0.42]], { sides: 14, color: (u, v) => (v > 0.34 && v < 0.5 ? band : c) }); b.paint(glow, { glow: 1.2 }).disc(0.12, { y: 0.44, sides: 10 }); l.paint(band, { gloss: 0.35 }).lathe([[0.17, 0], [0.17, 0.03], [0.05, 0.08], [0.035, 0.12], [0.05, 0.15], [0, 0.17]], { sides: 12 }); return { b, l, hinge: [0, 0.56, 0], open: [0.34, -0.5, 0.1, 1.9] };
  }
  const w = 0.72, h = 0.34, d = 0.44; for (const s of [-1, 1]) { b.push().translate(0, 0, s * (d / 2 - 0.02)).paint(wood).box(w, h, 0.04, { bevel: 0.008 }).pop(); b.push().translate(s * (w / 2 - 0.02), 0, 0).paint(shift(wood, { l: -0.03 })).box(0.04, h, d).pop(); } b.paint(wood).box(w, 0.04, d); b.paint(glow, { glow: 1.1 }).box(w - 0.1, 0.02, d - 0.1, { y: 0.12 });
  for (const s of [-1, 1]) { b.push().translate(s * 0.22, -0.004, 0).paint(iron, { gloss: 0.4 }).box(0.05, h + 0.008, d + 0.02); b.pop(); b.push().translate(s * (w / 2 + 0.01), h * 0.6, 0).paint(iron, { gloss: 0.4 }).tube([[0, 0, -0.07], [s * 0.05, -0.02, -0.05], [s * 0.05, -0.02, 0.05], [0, 0, 0.07]], 0.012, { sides: 4 }).pop(); }
  const arch = Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI; return [Math.sin(a) * 0.12, d / 2 - Math.cos(a) * d / 2]; }); for (const [x0, x1, c, k] of [[-w / 2, w / 2, wood, 0], [-0.245, -0.195, iron, 0.012], [0.195, 0.245, iron, 0.012]]) { l.paint(c, { gloss: k ? 0.4 : 0.05 }); l.grid(arch.map(([y, z]) => [[x0, y + k, z], [x1, y + k, z]]), { flip: true }); l.grid(arch.map(([y, z]) => [[x0, y - 0.02, z], [x1, y - 0.02, z]]), { flip: false }); } for (const s of [-1, 1]) { l.paint(shift(wood, { l: -0.04 })); for (let i = 1; i < 5; i++) { const [y0, z0] = arch[0], p = [s * w / 2, arch[i][0], arch[i][1]], q = [s * w / 2, arch[i + 1][0], arch[i + 1][1]], o = [s * w / 2, y0, z0]; if (s > 0) l.tri(o, p, q); else l.tri(o, q, p); } }
  l.push().translate(0, -0.04, d + 0.012).paint(iron, { gloss: 0.5 }).box(0.09, 0.12, 0.02).pop(); return { b, l, hinge: [0, h, -d / 2], open: null };
}

export class Elsewhere {
  constructor({ stage, terra, world, bus = null, planet = null, self = null, kept = [], opened = [] }) {
    this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.planet = planet; this.self = self; this.cells = elsewhereOf(world); this.kept = new Set(kept); this.opened = new Set(opened); this.sites = new Map(); this.found = []; this.wait = 0; this.thin = null; this.felt = new Set(); this.light = null; this._l = { pos: [0, 0, 0], radius: 12, color: [0, 0, 0] }; this.glows = new Glows(stage, 40, { night: false }); this.cases = [null, null];
  }
  _site(s) { let o = this.sites.get(s.id); if (o) return o; o = { ...s, on: 0, left: 0, lag: 0, dist: 1e9, kept: this.kept.has(s.id), ghost: null, rise: this.opened.has(s.id) ? RISE + 1 : 0, box: null }; if (s.type === 'cache') { o.done = this.opened.has(s.id); o.spec = { id: s.seed, seed: s.seed, chord: this.world.nature.length ? this.world.chord : pure(0), size: 0.9 }; } else { o.name = nameOfEcho(s.form, s.seed); o.spec = { id: s.seed, seed: s.seed, chord: s.chord, size: s.size }; } if (!s.base && !settle(o, this.terra)) o.gone = true; this.sites.set(s.id, o); return o; }
  // the ones who used to sit in the places people left: some of them never got up
  _sitters(p, seats) {
    for (const q of seats?.() || []) { if (!q.seat || q.what === 'bed') continue; const k = `S${q.place?.id ?? ''}`; if (this.sites.has(k) || this.felt.has(k)) continue; const h = hash3(hashStr(k), this.world.seed, 9), r = new Rng(h, 'sitter'); this.felt.add(k); if (!r.chance(0.7)) continue; const own = this.world.nature.length ? this.world.chord : pure(0), s = echoAt(k, null, r, own, h, 'sitter'), y = norm(q.up || q.pos), f = q.facing ? norm(q.facing) : frame(y, 0).z, x = norm(x3(y, f)), z = x3(x, y); s.size = 1; s.base = s.at = q.pos.slice(); s.F = { x, y, z }; s.pos = q.pos.map((c, i) => c + y[i] * 0.4); this._site(s); }
  }
  // one more, put here on purpose: { id, type, dir, seed, form? }
  add(e) { if (this.sites.has(e.id)) return; const r = new Rng(e.seed, 'added'), own = this.world.nature.length ? this.world.chord : pure(0), o = this._site(e.type === 'cache' ? { ...e, size: 0.9, yaw: r.next() * TAU } : echoAt(e.id, e.dir, r, own, e.seed, e.form || r.pick(FORMS.stand))); if (o.gone) return; o.stay = true; }
  // every site within r, nearest first, shown or not
  all(p, r) { for (const s of this.cells.near(norm(p), Math.min(r, SENSE), this.found)) this._site(s); const out = []; for (const o of this.sites.values()) if (!o.gone) { const d = Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1], o.pos[2] - p[2]); if (d < r) { o.dist = d; out.push(o); } } return out.sort((a, b) => a.dist - b.dist); }
  ring(p, reach = 1) {
    const far = SENSE * reach, out = [], d0 = norm(p); for (const s of this.cells.near(d0, far, this.found)) this._site(s);
    for (const o of this.sites.values()) { if (o.gone || o.done || o.rise) continue; const d = Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1], o.pos[2] - p[2]); if (d > far) continue; o.dist = d; if (!o.kept) { o.left = Math.max(o.left, 15 + 16 * (this.self ? nearness(this.self, o.spec) : 0.5) + d / 9); if (o.on < 0.05) o.lag = d / 60; } out.push({ site: o, pos: o.pos, d, kept: o.kept, name: o.kept ? o.name : o.type === 'cache' ? 'something in the ground' : 'something strange' }); } return out.sort((a, b) => a.d - b.d);
  }
  near(p, reach) { const out = this._n || (this._n = []); out.length = 0; for (const o of this.sites.values()) if (!o.gone && !o.kept && !o.done && !o.rise && o.on > 0.35) { const d = Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1], o.pos[2] - p[2]); if (d < reach + Math.min(5, o.size * 0.45)) out.push(o); } return out; }
  hold(o) { o.left = Math.max(o.left, 3); }                       // it does not leave while you are at it
  record(o) { o.kept = true; o.flash = 1; this.kept.add(o.id); }
  open(o, done) { o.rise = 0.001; o.finish = done; }

  update(dt, t, player, seats = null) {
    const p = player.pos; this.wait -= dt; if (this.wait <= 0 && (player.speed || 0) < 60) {
      this.wait = 0.5; for (const s of this.cells.near(norm(p), SENSE + 40, this.found)) if (!this.sites.has(s.id)) { this._site(s); break; } this._sitters(p, seats);
      if (this.bare || this.glimmer) for (const o of this.sites.values()) if (!o.gone && !o.kept && !o.done && !o.rise) { const d = Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1], o.pos[2] - p[2]); if (d < (o.type === 'cache' ? this.glimmer : this.bare)) o.left = Math.max(o.left, 4); }      /* some people need no ring */
      let best = null, bd = FEEL; for (const [id, o] of this.sites) { if (!o.gone) o.dist = Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1], o.pos[2] - p[2]); if (o.gone ? this.sites.size > 90 : o.dist > SENSE * 1.7 && !o.stay) { this._forget(o); this.sites.delete(id); if (id[0] === 'S') this.felt.delete(id); continue; } if (!o.gone && !o.kept && !o.done && !o.rise && o.left <= 0 && o.dist < bd) { bd = o.dist; best = o; } }
      if (best && best !== this.thin && !this.felt.has(best.id)) { this.felt.add(best.id); this.bus?.emit('thin-air', { pos: best.pos }); } this.thin = best;
    }
    const day = clamp(0.3 + (U.uHorCol.value.y + U.uSkyCol.value.y) * 0.8 + U.uSunCol.value.y * 0.09, 0.3, 2.6), G = this.glows.begin(p); let lamp = null, lit0 = 0;
    for (const o of this.sites.values()) {
      if (o.gone) continue; if (o.lag > 0) o.lag -= dt; else if (o.left > 0 && !(o.stay && this.patient)) o.left -= dt;      /* patient: at the first door, what has been shown waits */
      const want = o.kept ? 0.62 : o.left > 0 && o.lag <= 0 ? smooth(0, 3, o.left) * 0.7 + 0.3 : 0, was = o.on; o.on = o.rise && o.type === 'cache' ? damp(o.on, 0, 3, dt) : damp(o.on, want, want > o.on ? 1.9 : 1.3, dt); o.flash = Math.max(0, (o.flash || 0) - dt * 0.45);
      if (was < 0.5 && o.on >= 0.5 && !o.kept && !o.told) { o.told = true; this.bus?.emit(o.type === 'echo' ? 'echo-seen' : 'cache-seen', { site: o, pos: o.pos, dist: o.dist }); }
      if (o.type === 'cache') { this._case(o, dt, t, day, G); continue; }
      if (o.on > 0.01 && o.dist < SENSE * 1.6) { if (!o.ghost) { const g = o.ghost = new Ghost(o, { width: clamp(0.011 * Math.sqrt(o.size), 0.012, 0.045) }); setFrame(g.root, o.F); g.root.scale.setScalar(o.free ? o.size * 0.5 : o.size); this.stage.add(g.root, o.at); } o.ghost.set(t, o.on, day * (o.kept ? 0.55 : 1) * (1 + 2.2 * o.flash)); const c = o.ghost.color; G.add(o.base, c, 0.5 + o.size * 0.35, 0.28 * o.on * day); const k = o.on * (1 + o.flash * 2) / (6 + o.dist); if (k > lit0) { lit0 = k; lamp = o; } }
      else if (o.ghost) { this._forget(o); }
    }
    // where the air is thin: a few motes that belong to nothing
    if (this.thin) { const o = this.thin, F = o.F, k = smooth(FEEL, FEEL * 0.4, Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1], o.pos[2] - p[2])) * day, c = o.type === 'cache' ? this.world.pal.accent : TINT[o.tone], q = this._q || (this._q = [0, 0, 0]); for (let i = 0; i < 6; i++) { const a = i * 2.4 + t * 0.13, f = (t * 0.11 + i * 0.37) % 1, r = 0.35 + 0.5 * ((i * 0.618) % 1); toWorld(F, o.base, [Math.sin(a) * r, 0.1 + f * (o.type === 'cache' ? 0.8 : 2), Math.cos(a) * r], q); G.add(q, c, 0.07, k * 0.9 * Math.sin(f * Math.PI)); } }
    G.end(); if (lamp) { const L = this._l, k = lamp.on * (1 + lamp.flash * 2) * 0.55; for (let i = 0; i < 3; i++) { L.pos[i] = lamp.pos[i]; L.color[i] = lamp.ghost.color[i] * k; } L.radius = 9 + Math.min(16, lamp.size * 2); this.light = L; } else this.light = null;
  }
  // under the ground a shape and a thread of light; then the thing itself
  _case(o, dt, t, day, G) {
    if (o.on > 0.01 && !o.rise) { const F = o.F, c = this.world.pal.accent, q = this._q2 || (this._q2 = [0, 0, 0]); for (let i = 0; i < 9; i++) { const y = 0.2 + i * 0.62 + 0.3 * ((t * 0.5) % 1); toWorld(F, o.base, [Math.sin(t * 0.8 + i) * 0.05, y, Math.cos(t * 0.8 + i) * 0.05], q); G.add(q, c, 0.62 - i * 0.045, 1.1 * o.on * day * (1 - i / 9)); } G.add(o.base, c, 1.5, 1.0 * o.on * day); }
    if (!o.rise || o.dist > SENSE) { if (o.box) this._forget(o); return; }
    if (!o.box) { const k = o.seed % 3 === 0 ? 1 : 0, C = this.cases[k] || (this.cases[k] = (() => { const x = caseOf(k, this.world.pal); return { bg: x.b.build({ crease: 40 }), lg: x.l.build({ crease: 40 }), hinge: x.hinge, open: x.open, mat: lit({ doubleSide: true, grain: 0.4 }) }; })()), root = new THREE.Group(), body = cast(new THREE.Mesh(C.bg, C.mat)), lid = cast(new THREE.Mesh(C.lg, C.mat)); lid.position.set(...C.hinge); root.add(body, lid); setFrame(root, o.F); o.at2 = o.base.slice(); this.stage.add(root, o.at2); o.box = { root, lid, C }; root.rotateZ(((o.seed >>> 3) % 9 - 4) * 0.022); this.planet?.keepClear?.(o.base, 1.5); }
    if (o.rise < RISE + 0.9) o.rise += dt; const up = smooth(0, 1.3, o.rise), op = smooth(1.35, RISE, o.rise), shake = (1 - up) * 0.03 * Math.sin(t * 47), B = o.box; for (let i = 0; i < 3; i++) o.at2[i] = o.base[i] + o.F.y[i] * lerp(-0.75, -0.05, up) + o.F.x[i] * shake; if (B.C.open) { const [x, y, z, a] = B.C.open; B.lid.position.set(B.C.hinge[0] + x * op, B.C.hinge[1] + y * op + Math.sin(op * Math.PI) * 0.3, B.C.hinge[2] + z * op); B.lid.rotation.z = -a * op; } else B.lid.rotation.x = -1.9 * op;
    if (o.finish && o.rise >= RISE - 0.35) { const f = o.finish; o.finish = null; if (f()) { o.done = true; this.opened.add(o.id); } else { o.rise = 0; o.left = 12; this._forget(o); } }
  }
  _forget(o) { if (o.ghost) { this.stage.remove(o.ghost.root); o.ghost.dispose(); o.ghost = null; } if (o.box) { for (const m of o.box.root.children) cast(m, false); this.stage.remove(o.box.root); o.box = null; } }
  dispose() { for (const o of this.sites.values()) this._forget(o); this.sites.clear(); this.glows.dispose(); for (const C of this.cases) if (C) { C.bg.dispose(); C.lg.dispose(); C.mat.dispose(); } this.thin = this.light = null; }
}

