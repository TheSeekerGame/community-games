// One world, streamed around the eye: ground, plants, ground cover, height maps.
// Everything heavy happens in a few workers; this file decides what is wanted, uploads what
// comes back, and draws it.
//   const p = new Planet({ stage, world, eco }); p.update(dt, t, eye, look, opts); p.dispose()
// Life of a veil that is shut can be asked for: ghosts() shows its outlines, find() where it is, grow() brings it up.
import * as THREE from '../three.js';
import { lit, U, LAYER, cast, GROW, THREAD, HEAR, waveTime, ghostMat, ghostView, ghostGlow } from '../gfx/materials.js';
import { A } from '../gfx/composite.js';
import { Terra } from './terrain.js';
import { groundMaterial, groundLook } from './ground.js';
import { dirOf, faceOf, keyOf } from './cube.js';
import { indices } from './build.js';
import { clamp, cross, norm } from '../core/math.js';
import { Aloft } from './aloft.js';
import { Jobs } from '../core/jobs.js';
import { shift } from '../core/color.js';
import { TINT } from '../essence/tones.js';

const CLASS = [                                               // plants by how far they are worth drawing
  { roles: ['giant'], cell: 620, far: 2600 }, { roles: ['tree'], cell: 155, far: 880 }, { roles: ['shrub', 'stone', 'crystal', 'residue'], cell: 78, far: 250 }, { roles: ['flower', 'fungus', 'reed', 'kelp'], cell: 39, far: 120 },
];
const PLANT = { ...GROW, parsV: GROW.parsV + THREAD.parsV + HEAR.parsV, vert: HEAR.vert + GROW.vert, vertEnd: HEAR.vertEnd + THREAD.vertEnd }, KINDS = { shut: 1, open: 2, bow: 3 };
const LOW = (s) => !!s.scenery && s.kin !== 'drift';      // broad low plants that nobody asks for (life/under.js): they reach far to the side, and may not cover a way in or the eye
const LIFTED = TINT.map((c) => new THREE.Vector3(...shift(c, { l: 0.1, c: 1.15 })));      // a veil's colour, as light
const GHOSTS = 48, RING = 24, BIG = (s) => s.role === 'tree' || s.role === 'giant';
// Who has just drunk a veil open must see the hillside fill. So life behind veils stands thicker than its spec says, in more places, and what
// is small of it a little larger (up to about 1 m). It only ever adds: where a plant stood, and its name in a save, stay as they were
const thicker = (s) => (s.veil < 0 || s.niche.under ? s : { ...s, per: s.per * (BIG(s) ? 1.7 : s.role === 'crystal' ? 2 : 3), niche: { ...s.niche, patch: Math.min(s.niche.patch, BIG(s) ? 0.52 : 0.4) } });
const dense = (s) => (s.role === 'tree' && s.veil < 0 ? s.per * (s.niche.law ? 0.45 : 1 - s.niche.patch) : 0);      // how thick a wood it makes
const larger = (s) => (s.veil < 0 || BIG(s) || s.niche.under ? 1 : clamp(1 / s.size, 1, 2.2));
let POOL = null;                                              // workers outlive worlds
const pool = () => (POOL ||= new Jobs('world worker', () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), { n: clamp(Math.floor((navigator.hardwareConcurrency || 4) / 2) - 1, 1, 3) }));
let WID = 0;

const HOLES = 8;                                               // so many bare places the grass is asked to leave at once
export class Planet {
  constructor({ stage, world, eco, quality = 1 }) {
    this.stage = stage; this.world = world; this.eco = eco; this.terra = new Terra(world); this.R = world.radius; this.quality = quality; this.id = ++WID; this.alive = true;
    this.pool = pool(); this.pool.tell({ type: 'world', world, eco, id: this.id });
    this.group = new THREE.Group(); this.mat = groundMaterial(world); this.nodes = new Map(); this.drawn = new Set(); this.want = []; this.tick = 0; this.keep = 420;      // how many pieces of ground may stay after they are no longer used

    const face = Math.PI / 2 * this.R; this.face = face; this.maxLevel = Math.max(4, Math.round(Math.log2(face / 42))); this.index = new THREE.BufferAttribute(indices().index, 1);
    this.K = 1.3 * quality; this.coverShare = this.ease = this.low = 1; this.roots = []; for (let f = 0; f < 6; f++) this.roots.push(this._node(f, 0, 0, 0));
    this.classes = CLASS.map((c) => ({ ...c, level: Math.max(1, Math.round(Math.log2(face / c.cell))), cells: new Map(), list: [], at: null, species: [], thick: [], large: [] }));
    this.species = []; this.taken = new Set(); this.clears = []; this.sown = []; this.holes = { value: Array.from({ length: HOLES }, () => new THREE.Vector4(0, 0, 0, 0)) }; this._hk = Array(HOLES).fill(null); this._hd = new Float64Array(HOLES); this._f = [0, 0, 0]; this._d = [0, 0, 0]; this._v = new THREE.Vector3();
    this.woods = eco.flora.reduce((n, s) => n + (s.bio ? 0 : dense(s)), 0); { const W = {}; for (const s of eco.flora) for (const b in s.bio || {}) W[b] = (W[b] || 0) + dense(s) * s.bio[b]; this.woods += Math.max(0, ...Object.values(W)); }      // one stands in one biome at a time
    for (const s of [...eco.flora, ...eco.minerals]) if (s.role !== 'tuft') this._species(s, eco.minerals.includes(s));
    for (const s of eco.flora) if (s.site && this.terra.mine) this.sow(s.id, [[this.terra.mine.x, this.terra.mine.y, this.terra.mine.z]]);      // the one thing a type puts at its one place
    this.aloft = world.idea?.aloft ? new Aloft({ stage, world, terra: this.terra }) : null;
    this.near4 = { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }; this.about = Array.from({ length: 5 }, () => [0, 0, 0, 0]); this.night = 0; const R = eco.order?.rare; this.wave = R?.kinds.includes('pulse') ? { ...R.pulse, at: [0, 0, 0], t0: -1e9, next: 0 } : null; this.pulse = { value: new THREE.Vector4() }; this.beats = { value: new THREE.Vector4(1, 0, 0, 0) }; this.beatC = { value: new THREE.Vector3(...(eco.order?.tints?.glow || [1, 1, 1])) }; this.frame0 = null; this.maps = { far: null, near: null, busyFar: false, busyNear: false }; this.cover = null; this._cover(); this.sees = () => true; this.anchor = [0, 0, 0]; this.lastFill = -9; this.now = 0; this.slots = []; this.ghostView = null; this.ghostAt = [0, 0, 0]; this.ghostFill = -9; this.warm = []; this.fillEye = [1e9, 0, 0]; this.fillDir = new THREE.Vector3(); this.clock = { value: 0 }; this.lead = 4; this.coverAt = { F: null, k: 0, half: 0, e: [0, 0, 0], d: new THREE.Vector3(), m: 0 }; this.stats = {};
  }
  _ask(msg, done, transfer) { msg.id = this.id; this.pool.ask(msg, (d) => { if (this.alive) done((!d.stale && d.r) || null); }, transfer); }
  skin(spec, done) { this._ask({ type: 'skin', spec }, done); }      // the skin of a creature (life/fauna.js foresee)
  moment(m, done) { this._ask({ type: 'moment', m }, done); }      // the body of what comes over (moments/body.js)
  get busy() { return this.pool.busy; }

  // ---- ground
  _node(face, level, ix, iy) {
    const n = 2 ** level, d = dirOf(face, (ix + 0.5) / n * 2 - 1, (iy + 0.5) / n * 2 - 1, [0, 0, 0]), size = this.face / n, r = this.R + (level > 3 ? this.terra.sample(d[0], d[1], d[2], size / 8).alt : 0);
    return { face, level, ix, iy, size, c: [d[0] * r, d[1] * r, d[2] * r], rad: size * 0.74 + Math.min(500, size * 0.5), hi: 900, mesh: null, kids: null, asked: false, used: 0, key: keyOf(face, level, ix, iy) };
  }
  _kids(n) { if (!n.kids) n.kids = [0, 1, 2, 3].map((k) => this._node(n.face, n.level + 1, n.ix * 2 + (k & 1), n.iy * 2 + (k >> 1))); return n.kids; }
  _dist(n, e) { const x = n.c[0] - e[0], y = n.c[1] - e[1], z = n.c[2] - e[2]; return Math.max(0, Math.sqrt(x * x + y * y + z * z) - n.rad); }
  _build(n) {
    n.asked = true;
    this._ask({ type: 'chunk', face: n.face, level: n.level, ix: n.ix, iy: n.iy }, (r) => {
      if (!r) { n.asked = false; return; }
      const g = new THREE.BufferGeometry(); g.setAttribute('aPos', new THREE.BufferAttribute(r.pos, 4)); g.setAttribute('aNor', new THREE.BufferAttribute(r.nor, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(r.col, 4, true)); g.setAttribute('aMore', new THREE.BufferAttribute(r.more, 4, true)); g.setIndex(this.index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r.radius);
      const m = new THREE.Mesh(g, this._mat(n.level)); m.renderOrder = 1;      /* after all that stands on it or in front of it: what is covered is not lit */
      n.c = r.center; n.rad = r.radius; n.hi = r.hi; n.mesh = m; n.used = this.tick; m.userData.at = r.center; this.nodes.set(n.key, n); this.came = true;
    });
  }
  // one material for each size of piece: the same program and the same uniforms but for where it melts into the next size
  _mat(l) {
    const M = this.mats || (this.mats = []); if (!M.length) for (let i = this.maxLevel; i >= 0; i--) { M[i] = new THREE.ShaderMaterial({ name: 'ground', defines: { ...this.mat.defines }, vertexShader: this.mat.vertexShader, fragmentShader: this.mat.fragmentShader, uniforms: { ...this.mat.uniforms, uMorph: { value: new THREE.Vector2(1e9, 2e9) } } }); }
    return M[l];
  }
  _melt() { if (this.K === this._mk || !this.mats) return; this._mk = this.K; for (let l = 1; l < this.mats.length; l++) { const par = this.K * this.face / 2 ** l * 2; this.mats[l].uniforms.uMorph.value.set(par * 0.62, par * 0.94); } }
  _visit(n, e) {
    const d = this._dist(n, e); if (d > this.horizon + Math.sqrt(2 * this.R * Math.max(0, n.hi - this.floor)) || d > this.fogFar) return true;
    let split = n.level < this.maxLevel && d < n.size * this.K && n.level < this.capLevel;
    if (split) { let ok = true; for (const k of this._kids(n)) { k.used = this.tick; /* all four hold the place of n, even one out of sight */ if (!k.mesh) { ok = false; if (!k.asked) this.want.push([this._dist(k, e) / k.size - k.level * 0.01, k]); } } if (ok) { for (const k of n.kids) this._visit(k, e); n.used = this.tick; return true; } }
    if (n.mesh) { n.used = this.tick; this.show.push(n); } else if (!n.asked) this.want.push([-1, n]);
  }
  _ground(e, speed) {
    // a step of less than 0.3 m changes nothing here, if nothing has come and nothing is missing; looked at again three times a second all the same
    const G = this._ge || (this._ge = [1e9, 0, 0, 0, 0]); if (!this.came && this.show && this.want.length === 0 && this.tick - G[3] < 20 && G[4] === this.K && (this.tick & 63) !== 0 && Math.abs(G[0] - e[0]) + Math.abs(G[1] - e[1]) + Math.abs(G[2] - e[2]) < 0.3) return;
    this.came = false; G[0] = e[0]; G[1] = e[1]; G[2] = e[2]; G[3] = this.tick; G[4] = this.K;
    const alt = Math.hypot(e[0], e[1], e[2]) - this.R, low = this.floor = this.world.land.own && this.terra.sea !== null ? this.terra.sea - 12 : -200, up = Math.max(2, low > -200 ? alt - low : alt); this.horizon = Math.sqrt(2 * this.R * up + up * up);      /* floor: the lowest one can see. On a type with a sea it is the sea, and less ground is drawn past the horizon */ const q = this.fast ? 0.8 : 1; this.fast = speed > 700 * q ? (speed > 3000 * q ? 3 : 1) : 0; this.capLevel = this.fast ? this.maxLevel - this.fast : 99;
    this.show = this.show || []; this.show.length = 0; this.want.length = 0; for (const r of this.roots) this._visit(r, e);
    this._melt(); for (const n of this.show) { n.shown = this.tick; if (!this.drawn.has(n)) { this.drawn.add(n); this.stage.add(n.mesh, n.mesh.userData.at); } } for (const n of this.drawn) if (n.shown !== this.tick) { this.drawn.delete(n); if (n.mesh) this.stage.remove(n.mesh); }
    this.want.sort((a, b) => a[0] - b[0]); let room = this.pool.w.length * 3 - this.busy; for (const [, n] of this.want) { if (room-- <= 0) break; this._build(n); }
    if ((this.tick & 63) === 0 && this.nodes.size > this.keep) for (const [k, n] of this.nodes) if (n.level > 0 && this.tick - n.used > 400) { this.stage.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; n.asked = false; this.nodes.delete(k); if (this.nodes.size < this.keep * 0.8) break; }
  }
  get ready() { return this.show && this.show.length > 0 && this.want.length === 0 && this.busy <= 1; }

  // ---- plants
  _species(spec, mineral) {
    const ci = spec.great ? 0 : CLASS.findIndex((c) => c.roles.includes(spec.role)); if (ci < 0) return; const C = this.classes[ci], sp = { spec, slot: C.species.length, cls: C, lods: null, on: spec.veil < 0, k: spec.veil < 0 ? 1 : 0, i: this.species.length, wave: null, birth: { value: new THREE.Vector4(0, 0, 0, -1) }, hear: { value: new THREE.Vector4(KINDS[spec.hears] || (spec.nightly ? 1 : spec.pulse ? 4 : 0), 0, spec.hears ? 1 : 0, spec.size) }, rise: clamp(0.5 + 0.16 * Math.sqrt(spec.size), 0.55, 1.7), ghost: null }; C.species.push(spec); C.thick.push(thicker(spec)); C.large.push(larger(spec)); this.species.push(sp);
    this._ask({ type: 'plant', spec, mineral }, (r) => { if (!r || r.error) { if (r) console.error('plant', spec.role, spec.id, r.error); return; } this._models(sp, r); });
  }
  _models(sp, r) {
    const s = sp.spec, tall = s.size * larger(s), far = sp.cls.far * (s.role === 'tree' ? clamp(s.size / 13, 0.6, 1) : s.role === 'giant' ? 1 : clamp(0.55 + tall * 0.35, 0.5, 1)), crowd = s.role === 'tree' ? clamp(1.24 - 0.0145 * (0.65 * dense(s) + 0.35 * this.woods), 0.7, 1) : 1, d1 = Math.min(far * 0.3, s.great ? 150 : clamp(tall * 2.3, 8, 70)) * crowd, d2 = Math.min(far * 0.62, clamp(tall * 8.5, 24, s.great ? 700 : 300)) * crowd; sp.d = [d1, d2, far]; const d3 = r.lods[3] ? clamp(tall * 19 * crowd, d2 * 1.5, far * 0.6) : 1e9;      // crowd: in a very dense wood one stands before the other, and near turns into far sooner
    sp.last = d3;      /* from here on the fourth level, where there is one */ const slide = sp.slide = [[d1 * 0.45, d1], [Math.min(d1 * 1.2 + 4, d2 * 0.7), d2], r.lods[3] ? [d3 * 0.62, d3] : null, null]; sp.height = r.height; sp.radius = r.radius; sp.hollow = !!r.hollow; sp.feet = r.feet?.length ? r.feet : null; sp.swept = r.swept > 0.4 && !s.niche?.at;      // swept: all lean downwind
    const small = s.scenery && this.world.land?.edges && tall < 1.6;      // of what is that low only what stands close throws a shadow one can see
    sp.lods = r.lods.map((g, i) => {
      const G = new THREE.InstancedBufferGeometry(); for (const k in g.attrs) G.setAttribute(k, new THREE.BufferAttribute(g.attrs[k].array, g.attrs[k].size, g.attrs[k].norm)); G.setIndex(new THREE.BufferAttribute(g.index, 1)); G.instanceCount = 0;
      const sure = !LOW(s) || i > 0, look = { name: 'plant', instanced: true, glow: sp.spec.niche?.under && sp.spec.glows ? 5 : 1, grain: 0.75, doubleSide: r.doubleSide, wrap: r.wrap ?? 0.35, morph: g.attrs.posB ? slide[i] : null, reach: true, fade: LOW(s) ? [0.9, 2.4, 1e9, 2e9] : null, extra: PLANT, uniforms: { uRes: A.uRes, uTan: A.uTan, uClock: this.clock, uBirth: sp.birth, uRise: { value: sp.rise }, uNear: this.near4, uHear: sp.hear, uPulse: this.pulse, uBeat: this.beats, uBeatC: this.beatC, uVeil: { value: LIFTED[s.veil] || LIFTED[0] }, ...(s.great && s.beds !== false ? { uBeds: { value: new THREE.Vector3(...this.world.pal.g1) } } : {}) } }, mat = lit({ ...look, whole: sure && s.veil < 0 });
      const all = sure && s.veil >= 0 ? lit({ ...look, whole: true, uniforms: mat.uniforms }) : null;      // all: the same once its veil is open, and nothing of it need be sifted any more
      const m = new THREE.Mesh(G, all && sp.k >= 1 ? all : mat); m.frustumCulled = false; m.visible = false; this.stage.add(m, this.anchor); if (i < (small ? 1 : 2) && s.role !== 'kelp') cast(m); if (all) { const f = new THREE.Mesh(G, all); f.userData.casts = i < (small ? 1 : 2); this.stage.fresh.push(f); } return { m, G, mat, all, cap: 0, n: 0, buf: null, arr: null, cold: true };
    }); sp.full = [d1, d2, d3]; if (this.ease < 1) this._ease(sp); if (this.low < 1 && s.scenery) this._lower(sp); this.lastFill = -9; if (s.veil >= 0) this._ghostModel(sp);
  }
  _room(L, n) {
    if (L.cap >= n) return; L.cap = Math.ceil(n * 1.4 + 32); L.cold = true; const old = L.arr; L.arr = new Float32Array(L.cap * 8); if (old) L.arr.set(old); const b = new THREE.InstancedInterleavedBuffer(L.arr, 8, 1); b.setUsage(THREE.DynamicDrawUsage); L.buf = b; L.G.setAttribute('iPos', new THREE.InterleavedBufferAttribute(b, 4, 0)); L.G.setAttribute('iVar', new THREE.InterleavedBufferAttribute(b, 4, 4)); L.G._maxInstanceCount = undefined;
  }
  _cells(C, e, speed) {
    if (!C.species.length) return; const n = 2 ** C.level, size = this.face / n, el = Math.hypot(e[0], e[1], e[2]), alt = el - this.R; if (C.at && Math.hypot(C.at[0] - e[0], C.at[1] - e[1], C.at[2] - e[2]) < size * 0.3 && !C.dirty) return; if (speed > (C.far > 500 ? 700 : 60) || alt > C.far * 1.5 + 700) { if (alt > C.far * 1.5 + 900) { C.list.length = 0; } return; }
    C.at = [e[0], e[1], e[2]]; C.dirty = false; C.list.length = 0; const reach = C.far * 1.12, seen = new Set(), want = [];
    // walk a grid on the tangent plane and collect the nodes under it: exact across cube edges
    const u = [e[0] / el, e[1] / el, e[2] / el], [E, N] = this._axes(u), st = size * 0.62, k = Math.ceil(reach / st), p = this._d;
    for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const a = i * st, b = j * st; if (a * a + b * b > (reach + size) ** 2) continue; for (let q = 0; q < 3; q++) p[q] = u[q] * this.R + E[q] * a + N[q] * b; faceOf(p, this._f); const f = this._f[0], x = clamp(Math.floor((this._f[1] + 1) / 2 * n), 0, n - 1), y = clamp(Math.floor((this._f[2] + 1) / 2 * n), 0, n - 1), key = keyOf(f, C.level, x, y); if (seen.has(key)) continue; seen.add(key); let c = C.cells.get(key); if (!c) { c = { key, sets: null, center: null, radius: size, f, x, y, asked: false }; C.cells.set(key, c); } c.used = this.tick; C.list.push(c); if (!c.asked) want.push([a * a + b * b, c]); }
    want.sort((a, b) => a[0] - b[0]); for (const [, c] of want) { c.asked = true; this._ask({ type: 'scatter', face: c.f, level: C.level, ix: c.x, iy: c.y, species: C.thick }, (r) => { if (!r) { c.asked = false; return; } c.sets = r.sets; c.born = this.now; c.center = r.center; c.radius = r.radius; this._sow(c, C); C.large.forEach((m, j) => { if (m > 1) for (let S = c.sets[j], i = 3; i < S.length; i += 8) S[i] *= m; }); for (const k of this.clears) this._clear(c, C, k); this._gone(c, C); this.lastFill = Math.min(this.lastFill, this.now - 0.22); }); }
    if (C.cells.size > C.list.length * 3 + 60) for (const [k2, c] of C.cells) if (c.sets && this.tick - c.used > 900) C.cells.delete(k2);
  }
  _axes(u) { const t = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; let x = t[1] * u[2] - t[2] * u[1], y = t[2] * u[0] - t[0] * u[2], z = t[0] * u[1] - t[1] * u[0]; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; return [[x, y, z], [u[1] * z - u[2] * y, u[2] * x - u[0] * z, u[0] * y - u[1] * x]]; }
  // which plants, in which detail, are worth drawing from here: sorted into buffers a few times a second, each into one.
  // What is a little too far for a level gets the finer one (lead: as far as one gets before the next time), which by then looks
  // the same as the coarser: so nothing is ever caught between two levels, however fast one runs past it
  _fill(e, look, cosHalf) {
    this.lastFill = this.now; this.fillEye[0] = e[0]; this.fillEye[1] = e[1]; this.fillEye[2] = e[2]; this.fillDir.copy(look); this.anchor[0] = e[0]; this.anchor[1] = e[1]; this.anchor[2] = e[2]; const lx = look.x, ly = look.y, lz = look.z, sinHalf = Math.sqrt(1 - cosHalf * cosHalf); const lead = this.lead, swept = this.world.air.windDir; let total = 0;
    for (const sp of this.species) { if (!sp.lods) continue; const [L0, L1, L2, L3 = L2] = sp.lods, [d1, d2, d3] = sp.d, g2 = (sp.last + lead) ** 2, b2 = (d1 + lead) ** 2, e2 = (d2 + lead) ** 2, f2 = (d3 + lead) ** 2, tall = sp.height * 1.3 + 3; L0.n = L1.n = L2.n = L3.n = 0; if (sp.k <= 0 || (sp.spec.scenery && this.ease < 1)) { for (const L of sp.lods) { L.G.instanceCount = 0; L.m.visible = false; } continue; }
      const thin = sp.spec.role === 'tree' ? d3 * 0.5 : 1e9;
      for (const c of sp.cls.list) { if (!c.sets) continue; const S = c.sets[sp.slot]; if (!S || !S.length) continue; const cx = c.center[0] - e[0], cy = c.center[1] - e[1], cz = c.center[2] - e[2], cr = c.radius + tall, cd = Math.hypot(cx, cy, cz); if (cd - cr > d3 + lead) continue; if (cd > cr) { const along = cx * lx + cy * ly + cz * lz, across = Math.sqrt(Math.max(0, cd * cd - along * along)); if (across * cosHalf - along * sinHalf > cr) continue; }
        const n = S.length, age = this.now - c.born, young = age < 1.5 && this.now > 1 ? 2 + 2 * Math.floor((c.born * 32) % 4096) : 0;
        for (let i = 0; i < n; i += 8) {
          const s = S[i + 3]; if (s === 0) continue; const x = S[i] + cx, y = S[i + 1] + cy, z = S[i + 2] + cz, q = x * x + y * y + z * z; if (q > f2) continue; if (q > 900) { const along = x * lx + y * ly + z * lz; if (Math.sqrt(q - along * along + 1e-3) * cosHalf - along * sinHalf > tall * 1.2 + 4) continue; }
          const far = thin > 1e8 ? d3 : Math.min(d3, thin + (1.35 - S[i + 6]) / 0.85 * (d3 - thin)); if (q > thin * thin && q > (far + lead) * (far + lead)) continue;      // a far forest is thinner: each tree of it has its own distance to be seen from
          const L = q < b2 ? L0 : q < e2 ? L1 : q < g2 ? L2 : L3; if (L.n >= L.cap) this._room(L, L.n + 1); const o = L.n++ * 8, A = L.arr; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = s; A[o + 4] = sp.swept ? swept + (S[i + 4] - 3.14) * 0.12 : S[i + 4]; A[o + 5] = young ? young + Math.min(0.999, S[i + 5]) : S[i + 5]; A[o + 6] = S[i + 6]; A[o + 7] = far;
        } }
      for (const L of sp.lods) { L.G.instanceCount = L.n; L.m.visible = L.n > 0; if (L.n) { L.buf.clearUpdateRanges(); L.buf.addUpdateRange(0, L.n * 8); L.buf.needsUpdate = true; } total += L.n; } }
    this.stats.plants = total;
  }

  // ---- maps of the heights around, for shadows, shafts and ground cover
  _maps(e, speed) {
    const el = Math.hypot(e[0], e[1], e[2]), M = this.maps; if (el - this.R > 6000 || speed > 700) { if (el - this.R > 9000) U.uLocalOn.value = 0; return; }
    if (!this.frame0 || Math.hypot(this.frame0.o[0] - e[0], this.frame0.o[1] - e[1], this.frame0.o[2] - e[2]) > 5000) { const u = [e[0] / el, e[1] / el, e[2] / el], [E, N] = this._axes(u); this.frame0 = { o: u.map((v) => v * this.R), E, N, u }; M.far?.tex.dispose(); M.near?.tex.dispose(); M.far = M.near = null; }
    const F = this.frame0, rel = [e[0] - F.o[0], e[1] - F.o[1], e[2] - F.o[2]], a = rel[0] * F.E[0] + rel[1] * F.E[1] + rel[2] * F.E[2], b = rel[0] * F.N[0] + rel[1] * F.N[1] + rel[2] * F.N[2];
    const ask = (key, span, res, move, near) => { const cur = M[key], busy = key + 'Busy'; if (M[busy] || (cur && Math.abs(cur.a - a) < move && Math.abs(cur.b - b) < move)) return; M[busy] = true; const st = span / res, ca = Math.round(a / st) * st, cb = Math.round(b / st) * st, org = [0, 1, 2].map((i) => F.o[i] + F.E[i] * ca + F.N[i] * cb), alt = near ? this.terra.altAt(org) : 0;
      this._ask({ type: 'map', org, E: F.E, N: F.N, span, res, near: near ? { alt } : null }, (r) => { M[busy] = false; if (!r || F !== this.frame0) return; const t = new THREE.DataTexture(half4(r.map), res, res, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; if (M[key]) M[key].tex.dispose(); if (r.dye) { const D = this.dye?.value; if (D) { const was = this.dyed; this.dyed = r.dye; if (!was) D.set(...r.dye); } } M[key] = { tex: t, high: r.high, top: THREE.DataUtils.fromHalfFloat(toHalf(cl(r.top ?? 0))) + 0.01, a: ca, b: cb, org, span, alt, F }; }); };
    ask('far', 2240, 160, 220, false); if (speed < 40 && el - this.R - this.terra.altAt(e) < 60 && this.cover) ask('near', 128, 128, 9, true);
    const m = M.far; if (m) { U.tLocal.value = m.tex; U.uLocalOrg.value.set(m.org[0] - e[0], m.org[1] - e[1], m.org[2] - e[2]); U.uLocalE.value.set(...F.E); U.uLocalN.value.set(...F.N); U.uLocalInv.value = 1 / m.span; U.uLocalOn.value = 1; U.uLocalTop.value = m.top; } else U.uLocalOn.value = 0;
  }
  // grass and the like: a carpet that follows the eye, placed on the ground by the shader
  _cover() { const L = this.eco.flora.filter((x) => x.role === 'tuft'); L.slice(0, 2).forEach((s) => this._carpet(s, this.eco.flora.some((q) => q.bio))); }      // where there are two kinds, the near map tells which stands where (build.js map)
  _carpet(s, two) {
    const q = this.quality, rings = [[8.5, 0.4 / Math.sqrt(q), 0.7, 0], [20, 0.5 / Math.sqrt(q), 0.78, 8], [56, 1.1 / Math.sqrt(q), 1.15, 18.5]]; this._ask({ type: 'plant', spec: s, mineral: false, carpet: rings }, (r) => {
      if (!r || r.error) { if (r) console.error('cover', r.error); return; }
      const mk = (g, a, [reach, step, scale, inner]) => {
        const n = Math.floor(reach * 2 / step);
        const G = new THREE.InstancedBufferGeometry(); for (const kk in g.attrs) G.setAttribute(kk, new THREE.BufferAttribute(g.attrs[kk].array, g.attrs[kk].size, g.attrs[kk].norm)); G.setIndex(new THREE.BufferAttribute(g.index, 1)); G.setAttribute('aCell', new THREE.InstancedBufferAttribute(a, 4)); G.instanceCount = n * n;
        const u = { tNear: { value: null }, uOrg: { value: new THREE.Vector3() }, uOrgAlt: { value: 0 }, uEye2: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uSpan: { value: 128 }, uWrapL: { value: n * step }, uReach: { value: reach }, uInner: { value: inner }, uScale: { value: scale }, uHigh: { value: s.high ? 1 : 0 }, uDye: this.dye || (this.dye = { value: new THREE.Vector4(0, 0, 0, 0) }), uHoles: this.holes }, E = U.uLocalE, N = U.uLocalN;
        const mat = lit({ name: 'cover', whole: true, doubleSide: true, wrap: 0.5, uniforms: { ...u, uCE: E, uCN: N }, extra: {
          parsV: `attribute vec4 aCell; uniform sampler2D tNear; uniform vec3 uOrg, uCE, uCN; uniform vec2 uEye2, uShift; uniform vec4 uHoles[${HOLES}]; uniform float uScale, uHigh, uOrgAlt, uSpan, uWrapL, uReach, uInner, uR; varying float vTone;`,
          vertEnd: `vec2 c = mod(aCell.xy - uShift, uWrapL) - uWrapL * 0.5, ab = c; vec2 uvN = ab / uSpan + 0.5 + uEye2 / uSpan; float dd = length(c);
            vec4 mp = texture2D(tNear, uvN); float want = smoothstep(0.12, 0.7, mp.g + (mp.a - 0.5) * 0.5); float keep = step(aCell.z, want) * step(0.02, uvN.x) * step(uvN.x, 0.98) * step(0.02, uvN.y) * step(uvN.y, 0.98);
            ${two ? 'float kind = fract(aCell.z * 7.31 + aCell.w * 3.7); keep *= uHigh > 0.5 ? step(kind, mp.b * 1.001 - 0.001) : step(mp.b, kind);' : ''}
            float sc = keep * (0.55 + 0.75 * aCell.w) * (0.55 + 0.6 * want) * (1.0 - smoothstep(uReach * 0.72, uReach, dd)) * (uInner > 0.0 ? smoothstep(uInner * 0.72, uInner, dd) : 1.0) * uScale;
            vec3 pl = uOrg + uCE * (ab.x + uEye2.x) + uCN * (ab.y + uEye2.y), upC = normalize(pl - uPlanet); float r1 = length(uPlanet), qq = 2.0 * dot(-uPlanet, pl) + dot(pl, pl), h = (r1 - uR) + qq / (sqrt(r1 * r1 + qq) + r1);
            vec3 b0 = pl + upC * (uOrgAlt + mp.r - h - 0.02); sc *= smoothstep(0.7, 2.6, length(b0)); for (int i = 0; i < ${HOLES}; i++) if (uHoles[i].w > 0.0) sc *= smoothstep(max(uHoles[i].w * 0.8, uHoles[i].w - 1.5), min(uHoles[i].w * 1.05, uHoles[i].w + 1.0), length(b0 - uHoles[i].xyz)); float yaw = aCell.w * 6.2832 + aCell.z * 9.0, cy = cos(yaw), sy = sin(yaw); vec3 X = uCE * cy + uCN * sy, Z = uCN * cy - uCE * sy; vec3 tp = transformed; float bend = 0.18 + 0.55 * uWind.w * (0.6 + 0.4 * sin(uTime * 1.7 + dot(pl.xz, vec2(0.21, 0.17)) + aCell.z * 2.0) + 0.25 * sin(uTime * 4.3 + aCell.z * 17.0));
            wp = b0 + (X * tp.x + upC * tp.y + Z * tp.z) * sc + uWind.xyz * (bend * mat.y * tp.y * sc * 0.6); wn = normalize(mix(X * objectNormal.x + upC * objectNormal.y + Z * objectNormal.z, upC, 0.65)); vP = wp; vN = wn; vTone = mp.a * 0.6 + aCell.z * 0.4; if (sc < 0.01) wp = vec3(0.0, 0.0, 0.0) - uPlanet * 9.0;`,
          parsF: `varying float vTone;${two ? ' uniform vec4 uDye;' : ''}`, frag: `${two ? 'alb = mix(alb, uDye.rgb * (0.75 + 0.9 * dot(alb, vec3(0.33))), uDye.a); ' : ''}alb *= 0.72 + 0.62 * vTone;` } });
        const m = new THREE.Mesh(G, mat); m.frustumCulled = false; m.visible = false; this.stage.scene.add(m); return { m, u, G, all: n * n, high: !!s.high, two };
      };
      const more = rings.map((k, i) => () => { const c = mk(r.lods[i], r.carpet[i], k), q = c.G.attributes.aCell; c.cells = q.array.slice(); q.setUsage(THREE.DynamicDrawUsage); return c; }); this.weave = [...(this.weave || []), ...more]; this.woven = this.woven || this.cover || [];      // one ring of it in a frame (update)
    });
  }
  // how much of the ground cover there is, 0..1 (game.js setTier). On a slow machine (below 0.7) also none of what grows low under the trees, and near plants turn into far ones sooner
  thinCover(k) { this.coverShare = k; const z = k < 0.7 ? 0.65 : 1; if (z === this.ease) return; this.ease = z; this.lastFill = -9; for (const sp of this.species) if (sp.lods) this._ease(sp); }
  // 0..1: how far off what grows low in the woods is still there (game/pace.js); at 0 no further than 40 m. Each plant goes back into the ground
  thinLow(k) { if (k === this.low) return; this.low = k; for (const sp of this.species) if (sp.spec.scenery && sp.lods) this._lower(sp); }
  _lower(sp) { const d = sp.d[2], a = Math.min(40, d); for (const L of sp.lods) L.mat.uniforms.uFade.value.w = this.low < 1 ? a + (d - a) * this.low : 2e9; }
  _ease(sp) { const z = this.ease, f = sp.full; sp.d[0] = f[0] * z; sp.d[1] = f[1] * z; sp.last = f[2] * z; sp.slide.forEach((q, i) => { if (q) sp.lods[i].mat.uniforms.uMorph?.value.set(q[0] * z, q[1] * z); }); }      // (a relic has no shape to slide into, so no uMorph)
  // only the tufts that may be in the picture before the next time: not behind the eye, not past where they end. Seen from above, so that hills do not matter:
  // half: how far to the side the picture reaches; m: how far one may get until then. Cells wrap, so one near the rim counts on both sides
  _coverFill(e, look, half) {
    const M = this.maps.near, Z = this.coverAt; if (!this.cover || !M || !this.cover.some((c) => c.m.visible)) return; if (Z.F === M.F && Z.k === this.coverShare && half < Z.half + 0.02 && Math.hypot(e[0] - Z.e[0], e[1] - Z.e[1], e[2] - Z.e[2]) < Z.m * 0.8 && look.dot(Z.d) > 0.975) return;
    Z.F = M.F; Z.k = this.coverShare; Z.half = half; Z.e[0] = e[0]; Z.e[1] = e[1]; Z.e[2] = e[2]; Z.d.copy(look); Z.m = this.lead; const F = M.F, m = this.lead + 0.6, le = look.x * F.E[0] + look.y * F.E[1] + look.z * F.E[2], ln = look.x * F.N[0] + look.y * F.N[1] + look.z * F.N[2], lh = Math.hypot(le, ln), sf = Math.sin(half) / Math.max(lh, 1e-6), all = half > 1.45 || sf >= 0.99, x = le / lh, y = ln / lh, cf = all ? 0 : Math.sqrt(1 - sf * sf);
    const ra = [e[0] - M.org[0], e[1] - M.org[1], e[2] - M.org[2]], pa = M.a + ra[0] * F.E[0] + ra[1] * F.E[1] + ra[2] * F.E[2], pb = M.b + ra[0] * F.N[0] + ra[1] * F.N[1] + ra[2] * F.N[2];
    for (const c of this.cover) {
      if (!c.m.visible) continue; const A = c.cells, q = c.G.attributes.aCell, B = q.array, L = c.u.uWrapL.value, iL = 1 / L, h = L / 2, r1 = (c.u.uReach.value + m) ** 2, r0 = Math.max(0, c.u.uInner.value * 0.72 - m) ** 2, end = Math.floor(c.all * this.coverShare) * 4; let o = 0;
      const sees = (u, v) => { const d = u * u + v * v; if (d > r1 || d < r0) return false; if (all) return true; const f = u * x + v * y, s = Math.abs(u * y - v * x); return s * cf - f * sf <= m; };
      for (let i = 0; i < end; i += 4) { let u = A[i] - pa, v = A[i + 1] - pb; u -= Math.floor(u * iL) * L + h; v -= Math.floor(v * iL) * L + h; const u2 = u > h - m ? u - L : u < m - h ? u + L : u, v2 = v > h - m ? v - L : v < m - h ? v + L : v; if (!(sees(u, v) || (u2 !== u && sees(u2, v)) || (v2 !== v && (sees(u, v2) || (u2 !== u && sees(u2, v2)))))) continue; B[o] = A[i]; B[o + 1] = A[i + 1]; B[o + 2] = A[i + 2]; B[o + 3] = A[i + 3]; o += 4; }
      c.G.instanceCount = o / 4; if (o) { q.clearUpdateRanges(); q.addUpdateRange(0, o); q.needsUpdate = true; }
    }
  }
  // meters from the middle of a map, along the ground. Its origin lies at the height of the sea, so straight through space nothing would grow above 90 m: generation 0 has it so, and keeps it
  _aside(M, e) { const F = M.F, x = e[0] - M.org[0], y = e[1] - M.org[1], z = e[2] - M.org[2]; return Math.hypot(x * F.E[0] + y * F.E[1] + z * F.E[2], x * F.N[0] + y * F.N[1] + z * F.N[2]); }
  _coverUpdate(e) {
    { const H = this.holes.value, K = this._hk, D = this._hd; let n = 0; for (const k of this.clears) { if (k.within) continue; const q = Math.hypot(k.pos[0] - e[0], k.pos[1] - e[1], k.pos[2] - e[2]) - k.r; if (q > 70 || (n === HOLES && q >= D[n - 1])) continue; let i = n < HOLES ? n++ : n - 1; for (; i > 0 && D[i - 1] > q; i--) { D[i] = D[i - 1]; K[i] = K[i - 1]; } D[i] = q; K[i] = k; }      // the nearest, by their edge: in a furnished base there are more of them than the grass can ask about
      for (let i = 0; i < HOLES; i++) if (i < n) { const k = K[i]; H[i].set(k.pos[0] - e[0], k.pos[1] - e[1], k.pos[2] - e[2], k.r > 20 ? k.r : k.r * 0.85); } else H[i].w = 0; }
    const M = this.maps.near; if (!this.cover) return; if (this.dyed) { const D = this.dye.value, k = 0.02; D.x += (this.dyed[0] - D.x) * k; D.y += (this.dyed[1] - D.y) * k; D.z += (this.dyed[2] - D.z) * k; D.w += (this.dyed[3] - D.w) * k; } const off = !M || (this.world.gen ? this._aside(M, e) : Math.hypot(e[0] - M.org[0], e[1] - M.org[1], e[2] - M.org[2])) > 90; for (const c of this.cover) { const on = !off && M.F === this.frame0 && (!c.two || (c.high ? M.high[1] > 0 : M.high[0] < 1)); if (on !== c.m.visible) { c.m.visible = on; this.coverAt.F = null; } if (!on) continue; const F = M.F, u = c.u, ra = [e[0] - M.org[0], e[1] - M.org[1], e[2] - M.org[2]]; u.tNear.value = M.tex; u.uOrg.value.set(-ra[0], -ra[1], -ra[2]); u.uOrgAlt.value = M.alt; u.uSpan.value = M.span;
      // plane coordinates measured from the map's centre; cells wrap on the fixed frame so they stay put
      const a = ra[0] * F.E[0] + ra[1] * F.E[1] + ra[2] * F.E[2], b = ra[0] * F.N[0] + ra[1] * F.N[1] + ra[2] * F.N[2]; u.uEye2.value.set(a, b); const L = u.uWrapL.value; u.uShift.value.set((((M.a + a) % L) + L) % L, (((M.b + b) % L) + L) % L); }
  }

  update(dt, t, eye, look, { speed = 0, fov = 62, aspect = 1.6, fogFar = 1e9, wet = 0, snow = 0 } = {}) {
    this.tick++; this.now = t; this.aloft?.update(eye); if (this.unseen) return; if (this.weave && this.tick & 1) { this.woven.push(this.weave.shift()()); if (!this.weave.length) { this.cover = this.woven; this.weave = this.woven = null; } } this.fogFar = fogFar; this._ground(eye, speed); const half = Math.atan(Math.tan(fov * Math.PI / 360) * Math.hypot(1, aspect)) + 0.24;
    const C = this.classes[this.tick % this.classes.length]; this._cells(C, eye, speed); this._maps(eye, speed);
    let ch = false; for (const sp of this.species) { const to = this.sees(sp.spec.veil) ? 1 : 0; if (sp.k !== to) { sp.k = to > sp.k ? Math.min(1, sp.k + dt / 5) : Math.max(0, sp.k - dt / 3); if (sp.lods) for (const L of sp.lods) { L.mat.uniforms.uDissolve.value = sp.k; if (L.all) L.m.material = sp.k < 1 ? L.mat : L.all; } ch = ch || sp.k === 0 || sp.k <= dt; } if (sp.wave) this._wave(sp, eye); }
    const mv = Math.hypot(eye[0] - this.fillEye[0], eye[1] - this.fillEye[1], eye[2] - this.fillEye[2]); const since = t - this.lastFill, to = look.dot(this.fillDir); this.clock.value = t; this.lead = clamp(3 + speed * 0.35, 3, 40); if (ch || since > 0.2 && (mv > this.lead * 0.5 || to < 0.994 || since > 1.5) || mv > this.lead * 0.8 || to < 0.975) this._fill(eye, look, Math.cos(Math.min(1.5, half)));
    this._hear(eye); this._warm(speed); this._ghostUpdate(eye); this._coverUpdate(eye); this._coverFill(eye, look, half); this.mat.uniforms.uWetness.value = wet; this.mat.uniforms.uSnowFall.value = snow; groundLook(this.mat); const h = this.world.land.shore; if (!h) { A.uShore.value.set(0, 0, 0, 0); A.uAxis.value.w = 2; } else {      // no shore of its own: not the ice of the world before
      A.uShore.value.set(h.ice, h.foam, h.glow, 0); A.uShoreC.value.set(...this.world.pal.accent); const x = this.world.axis; A.uAxis.value.set(x[0], x[1], x[2], this.world.land.cap ?? 2); }
  }
  // who is about, for plants that mind: the one who looks first, then up to five others ([x y z, how far it is felt], written by life/herd.js, 0: nobody)
  // a world that is one being (essence/wonder.js pulse): every so often a wave of light goes out through all that grows, from its oldest stem near here or from whoever stands in it
  _beat(eye) {
    const W = this.wave, t = this.now; if (t > W.next) { const q = W.from === 'old' ? this.find(eye, 900, (s) => s.pulse && s.role === 'giant') || this.find(eye, 300, (s) => s.pulse && s.role === 'tree') : null; for (let i = 0; i < 3; i++) W.at[i] = q ? q.pos[i] : eye[i]; W.t0 = t; W.next = t + Math.max(W.every, 1100 / W.fast * 0.6); }
    this.pulse.value.set(W.at[0] - eye[0], W.at[1] - eye[1], W.at[2] - eye[2], (t - W.t0) * W.fast); this.beats.value.set(W.wide, W.lit * (0.35 + 0.65 * this.night), W.fold, 1);
  }
  _hear(eye) { if (this.wave) this._beat(eye); const N = this.near4.value; N[0].set(0, 0, 0, 7); this.about.forEach((a, i) => N[i + 1].set(a[0] - eye[0], a[1] - eye[1], a[2] - eye[2], a[3])); for (const sp of this.species) if (sp.hear.value.x) { const s = sp.spec, n = this.night; sp.hear.value.y = s.hears === 'open' ? 0.72 - (s.nightly ? 0.72 * n : 0) : s.nightly ? 0.92 * (1 - n) : 0; } }
  // deep in a cave none of it can be seen: it stays, and is not drawn
  dark(on) { if (!!on === !!this.unseen) return; this.unseen = !!on; for (const n of this.drawn) if (n.mesh) n.mesh.visible = !on; if (on) { for (const sp of this.species) for (const L of sp.lods || []) L.m.visible = false; for (const c of this.cover || []) c.m.visible = false; } else { this.lastFill = -9; this._ge = null; } }
  // the plants within r of pos that can be gathered (or, solid: trunks and rocks): fills out with { sp, spec, pos, scale, id, cell, i, d }
  near(pos, r, out, solid = false) {
    if (this.under) { const o = this.under(pos, r, out, solid); if (o) return o; }      /* down in a cave: what is there (src/caves) */ out.length = 0; for (const sp of this.species) { if (sp.k < 0.5 || (sp.spec.great ? solid !== true : solid && sp.hollow) || (solid === 'fuel' ? !sp.spec.fuel : solid ? !['tree', 'giant', 'stone', 'crystal'].includes(sp.spec.role) : !sp.spec.take && sp.spec.role !== 'reed')) continue; for (const c of sp.cls.list) { if (!c.sets) continue; const S = c.sets[sp.slot]; if (!S || !S.length) continue; const cx = c.center[0] - pos[0], cy = c.center[1] - pos[1], cz = c.center[2] - pos[2]; if (Math.hypot(cx, cy, cz) > c.radius + r) continue; for (let i = 0; i < S.length; i += 8) { if (S[i + 3] === 0) continue; const x = S[i] + cx, y = S[i + 1] + cy, z = S[i + 2] + cz, d = Math.hypot(x, y, z), ex = solid ? (sp.radius || 0.3) * S[i + 3] : 0; if (sp.wave && !this._up(sp, pos[0] + x, pos[1] + y, pos[2] + z)) continue; if (sp.feet) { if (d < r + ex + sp.height * S[i + 3]) this._feet(sp, S, i, pos, x, y, z, r, c, out); continue; } if (d < r + ex) out.push({ sp, spec: sp.spec, pos: [pos[0] + x, pos[1] + y, pos[2] + z], scale: S[i + 3], id: `${sp.spec.id}:${c.key}:${S[i + 7]}`, cell: c, i, d }); } } }
    out.sort((a, b) => a.d - b.d); return out;
  }
  // the legs of a stone one can walk through, each as if it stood alone. The turn is that of the shader (gfx/materials.js PLACE_GLSL)
  _feet(sp, S, i, pos, x, y, z, r, c, out) {
    const p = [pos[0] + x, pos[1] + y, pos[2] + z], l = Math.hypot(p[0], p[1], p[2]), u = [p[0] / l, p[1] / l, p[2] / l], E = norm(cross(Math.abs(u[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], u)), F = cross(u, E), cs = Math.cos(S[i + 4]), sn = Math.sin(S[i + 4]), k = S[i + 3];
    for (const f of sp.feet) { const a = (f[0] * cs - f[1] * sn) * k, b = (f[0] * sn + f[1] * cs) * k, q = p.map((v, j) => v + E[j] * a + F[j] * b), d = Math.hypot(q[0] - pos[0], q[1] - pos[1], q[2] - pos[2]); if (d < r + f[2] * k) out.push({ sp: { spec: sp.spec, radius: f[2], height: sp.height }, spec: sp.spec, pos: q, scale: k, id: `${sp.spec.id}:${c.key}:${S[i + 7]}`, cell: c, i, d }); }
  }
  // the nearest plant or crystal for which test(spec) is true, drawn or not, its veil open or shut. Sees as far as cells have been scattered:
  // giants 2800 m, trees 950, shrubs stones crystals 270, flowers fungi reeds 130 from the eye
  find(pos, radius, test) {
    let best = radius, B = null, bi = 0, bs = null; for (const sp of this.species) { if (!test(sp.spec)) continue; for (const c of sp.cls.cells.values()) { const S = c.sets && c.sets[sp.slot]; if (!S || !S.length) continue; const cx = c.center[0] - pos[0], cy = c.center[1] - pos[1], cz = c.center[2] - pos[2]; if (Math.hypot(cx, cy, cz) - c.radius > best) continue; for (let i = 0; i < S.length; i += 8) { if (S[i + 3] === 0) continue; const d = Math.hypot(S[i] + cx, S[i + 1] + cy, S[i + 2] + cz); if (d < best) { best = d; B = c; bi = i; bs = sp; } } } }
    if (!B) return null; const S = B.sets[bs.slot]; return { pos: [S[bi] + B.center[0], S[bi + 1] + B.center[1], S[bi + 2] + B.center[2]], spec: bs.spec, d: best, id: `${bs.spec.id}:${B.key}:${S[bi + 7]}` };
  }

  // ---- life that is not here for you: outlines of it, and its coming
  _shut(sp) { return sp.spec.veil >= 0 && sp.k < 0.3 && !sp.wave && !this.sees(sp.spec.veil); }
  // a ring has gone out from pos: what stands within radius behind a shut veil shows its outline as the wave passes (24 m/s), for secs.
  // only: [tones], to show no others. -> { n, tones: [the natures shown, most first] }
  ghosts(pos, radius = 60, secs = 12, only = null) { return this._outlines(pos, radius, (sp) => this._shut(sp) && (!only || only.includes(sp.spec.veil)), !!only, (d) => d / RING, () => secs); }
  _outlines(pos, radius, test, one, when, stay) {
    const T = this.terra, under = T.sea !== null && T.depth(pos) > 0.5, L = this.fillDir, small = [], big = [], many = [0, 0, 0, 0, 0, 0, 0, 0];
    for (const sp of this.species) {
      const s = sp.spec, large = BIG(s); if (!sp.ghost || !test(sp) || !!s.niche.under !== under) continue; const r = s.role === 'giant' ? radius * 4 : large ? radius * 1.5 : radius;
      for (const c of sp.cls.cells.values()) { const S = c.sets && c.sets[sp.slot]; if (!S || !S.length) continue; const cx = c.center[0] - pos[0], cy = c.center[1] - pos[1], cz = c.center[2] - pos[2]; if (Math.hypot(cx, cy, cz) > c.radius + r) continue;
        for (let i = 0; i < S.length; i += 8) { if (S[i + 3] === 0) continue; const x = S[i] + cx, y = S[i + 1] + cy, z = S[i + 2] + cz, d = Math.hypot(x, y, z); if (d > r || d < 1.2 || (large && d < 9)) continue;
          (large ? big : small).push({ sp, S, c, i, x, y, z, d, v: s.veil, w: d * (1.15 - 0.4 * (x * L.x + y * L.y + z * L.z) / d) * (s.role === 'crystal' || s.role === 'fungus' ? 0.6 : 1) }); if (!large) many[s.veil] += 1 / (8 + d); } }      // what lies the way one looks comes first
    }
    // mostly one colour: the nature there is most of close by. The others only hint that there is more
    const rank = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => many[b] - many[a]), share = one ? 40 : 0, room = many.map((_, v) => share || [26, 6, 3, 0, 0, 0, 0, 0][rank.indexOf(v)]), pick = [], by = (a, b) => a.w - b.w; small.sort(by); big.sort(by);
    const far = (h, m) => pick.every((q) => Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z) > m), put = (h, m) => { if (pick.length < 40 && room[h.v] > 0 && !pick.includes(h) && far(h, m)) { room[h.v]--; pick.push(h); } };
    const full = room.slice(); [[0, 0.25], [0.25, 0.55], [0.55, 1]].forEach(([a, b], k) => { for (let v = 0; v < 8; v++) room[v] = Math.ceil(full[v] * [0.4, 0.75, 1][k]) - pick.filter((q) => q.v === v).length; for (const h of small) if (h.d >= a * radius && h.d < b * radius) put(h, 0.8 + h.d * 0.07); });
    for (let k = 0; k < 2; k++) { const h = big.find((q) => !pick.includes(q) && full[q.v] > 0 && (k || q.v === rank[0] || !many[rank[0]]) && far(q, 14)); if (h) pick.push(h); }
    for (const h of pick) { const t = this.now + when(h.d); this._ghost(h.sp, h.c, h.S, h.i, t, t + stay(h.sp)); }
    const seen = [0, 0, 0, 0, 0, 0, 0, 0]; for (const h of pick) seen[h.v]++; return { n: pick.length, tones: rank.filter((v) => seen[v]).sort((a, b) => seen[b] - seen[a]) };
  }
  _ghost(sp, c, S, i, t0, t1) {
    const id = `${sp.spec.id}:${c.key}:${S[i + 7]}`; let g = this.slots.find((q) => q.id === id && q.t1 > this.now + 1.6); if (g) { g.t1 = Math.max(g.t1, t1); this.ghostFill = -9; return; }      // still standing there: it stays longer
    if (this.slots.length >= GHOSTS) { g = this.slots.reduce((a, b) => (a.t1 < b.t1 ? a : b)); this.slots.splice(this.slots.indexOf(g), 1); }
    this.slots.push({ id, sp, S, i, t0, t1, x: S[i] + c.center[0], y: S[i + 1] + c.center[1], z: S[i + 2] + c.center[2], s: S[i + 3], hush: false }); this.ghostFill = -9;
  }
  // the same leaves as the plant itself, with a place of their own for the few that show
  _ghostModel(sp) {
    if (!this.ghostView) this._ghostStage(); sp.ghost = [0, 1].map((l) => {
      const G = new THREE.InstancedBufferGeometry(), src = sp.lods[l].G; for (const k in src.attributes) if (k !== 'iPos' && k !== 'iVar') G.setAttribute(k, src.attributes[k]); G.setIndex(src.index); return this._few(G, this.ghostMat, this.ghostScene);
    });
  }
  _few(G, mat, to) {
    G.instanceCount = 0; const arr = new Float32Array(GHOSTS * 12), b = new THREE.InstancedInterleavedBuffer(arr, 12, 1); b.setUsage(THREE.DynamicDrawUsage); ['iPos', 'iVar', 'iGho'].forEach((k, j) => G.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, j * 4)));
    const m = new THREE.Mesh(G, mat); m.frustumCulled = false; m.visible = false; m.layers.set(LAYER.FX); to.add(m); return { m, G, arr, b, n: 0, cold: true };
  }
  _ghostStage() {
    this.ghostScene = new THREE.Scene(); this.ghostMat = ghostMat({ tScene: A.tScene }); const mat = ghostView({ uTones: { value: LIFTED }, uSigma: A.uSigma }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const v = this.ghostView = new THREE.Mesh(g, mat), S = this.ghostScene, clear = new THREE.Color(), size = new THREE.Vector2(); v.frustumCulled = false; v.visible = false; v.layers.set(LAYER.FX); v.renderOrder = -9; this.stage.scene.add(v);
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.glow = this._few(q, ghostGlow({ uTones: { value: LIFTED }, uSigma: A.uSigma, uNow: this.ghostMat.uniforms.uNow }), this.stage.scene); this.glow.m.renderOrder = -8;
    v.onBeforeRender = (r, scene, cam) => {      // first the small picture of what is not there
      const to = r.getRenderTarget(), w = to ? to.width : r.getDrawingBufferSize(size).x, h = to ? to.height : size.y; if (!this.ghostRT) this.ghostRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); if (this.ghostRT.width !== w || this.ghostRT.height !== h) this.ghostRT.setSize(w, h);
      r.getClearColor(clear); const a = r.getClearAlpha(); r.setRenderTarget(this.ghostRT); r.setClearColor(0x000000, 0); r.state.buffers.depth.setMask(true); r.state.buffers.color.setMask(true); r.clear(true, true, false); r.render(S, cam); r.setRenderTarget(to); r.setClearColor(clear, a); mat.uniforms.tGhost.value = this.ghostRT.texture;
    };
  }
  _ghostUpdate(e) {
    const V = this.ghostView, Q = this.slots; if (!V) return; const now = this.now; let end = 0;
    for (let i = Q.length - 1; i >= 0; i--) { const g = Q[i]; if ((g.S[g.i + 3] === 0 || (g.sp.k > 0.05 && !g.hush)) && g.t1 > now + 1) { g.t1 = now + 1; this.ghostFill = -9; } if (g.t1 <= now) { Q.splice(i, 1); this.ghostFill = -9; } else end = 1; }      // taken, built over, or here after all
    if (!end && !this.ghostWarm) { if (V.visible) { V.visible = false; for (const sp of this.species) if (sp.ghost) for (const G of sp.ghost) G.m.visible = false; this.glow.m.visible = false; } this.ghostZero = undefined; return; }
    V.visible = true; if (this.ghostZero === undefined) this.ghostZero = now; this.ghostMat.uniforms.uNow.value = now - this.ghostZero; const at = this.ghostAt;
    if (end && (now - this.ghostFill > 0.3 || Math.hypot(e[0] - at[0], e[1] - at[1], e[2] - at[2]) > 40)) {
      this.ghostFill = now; at[0] = e[0]; at[1] = e[1]; at[2] = e[2]; for (const sp of this.species) if (sp.ghost) sp.ghost[0].n = sp.ghost[1].n = 0; this.glow.n = 0;
      for (const g of Q) { const x = g.x - e[0], y = g.y - e[1], z = g.z - e[2], G = g.sp.ghost[Math.hypot(x, y, z) < g.sp.d[0] ? 0 : 1], a = G.arr, o = G.n++ * 12; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = g.s; a[o + 4] = g.sp.swept ? this.world.air.windDir + (g.S[g.i + 4] - 3.14) * 0.12 : g.S[g.i + 4]; a[o + 5] = g.S[g.i + 5]; a[o + 6] = g.S[g.i + 6]; a[o + 7] = 0; a[o + 8] = g.sp.spec.veil; a[o + 9] = g.t0 - this.ghostZero; a[o + 10] = g.t1 - this.ghostZero; a[o + 11] = g.sp.height; if (g.sp.height * g.s < 4) { const W = this.glow; W.arr.set(a.subarray(o, o + 12), W.n++ * 12); } }
      for (const sp of this.species) if (sp.ghost) for (const G of sp.ghost) this._sent(G); this._sent(this.glow);
    }
    this.ghostScene.position.set(at[0] - e[0], at[1] - e[1], at[2] - e[2]); this.glow.m.position.copy(this.ghostScene.position);
  }
  _sent(G) { G.G.instanceCount = G.n; G.m.visible = G.n > 0; if (G.n) { G.b.clearUpdateRanges(); G.b.addUpdateRange(0, G.n * 12); G.b.needsUpdate = true; } }
  // these veils have just opened: their life comes up out of the ground, in a wave outward from pos. What has been open for a while stays as it is
  grow(pos, tones) {
    this._outlines(pos, 60, (sp) => tones.includes(sp.spec.veil) && sp.k <= 0.6, true, (d) => Math.max(0, waveTime(d) - 0.8), (sp) => 1.6 + sp.rise);      // a line runs ahead of it, and is filled
    for (const sp of this.species) {
      const v = sp.spec.veil; if (v < 0 || !tones.includes(v) || sp.k > 0.6) continue; const w = sp.wave = { pos: [pos[0], pos[1], pos[2]], t0: this.now, end: 0 }; w.end = waveTime(sp.d ? sp.d[2] + 60 : sp.cls.far) + sp.rise * 5; sp.k = 1; if (sp.lods) for (const L of sp.lods) { L.mat.uniforms.uDissolve.value = 1; if (L.all) L.m.material = L.all; }
      sp.birth.value.w = 0; for (const g of this.slots) if (g.sp === sp) { g.hush = true; g.t1 = this.now + waveTime(Math.hypot(g.x - pos[0], g.y - pos[1], g.z - pos[2])) + 0.8 + sp.rise; }      // an outline waits until it is filled
    }
    this.lastFill = this.ghostFill = -9;
  }
  _wave(sp, e) { const w = sp.wave, a = this.now - w.t0, b = sp.birth.value; if (a > w.end || sp.k <= 0) { sp.wave = null; b.w = -1; return; } b.set(w.pos[0] - e[0], w.pos[1] - e[1], w.pos[2] - e[2], a); }
  _up(sp, x, y, z) { const w = sp.wave, p = w.pos; return this.now - w.t0 > waveTime(Math.hypot(x - p[0], y - p[1], z - p[2])) + 0.35 + sp.rise * 0.6; }
  // A veil opens all at once, so what is behind it is made ready while nobody looks: room for its plants, and each
  // model drawn once with no size, one a frame, so that the graphics card has seen it before it matters
  _warm(speed) {
    for (const x of this.warm) { x.m.visible = x.n > 0; x.G.instanceCount = x.n; } this.warm.length = 0; this.ghostWarm = false; if (speed > 60 || (this.tick & 1) || !this.species.length) return;
    const sp = this.species[(this.tick >> 1) % this.species.length]; if (!sp.lods || sp.spec.veil < 0) return;
    if (sp.k <= 0) { const [d1, d2, d3] = sp.d, e = this.fillEye, a = (d1 + 12) ** 2, b = d1 * d1, c2 = (d2 + 12) ** 2, f = d2 * d2, g = d3 * d3; let n0 = 0, n1 = 0, n2 = 0; for (const c of sp.cls.list) { const S = c.sets && c.sets[sp.slot]; if (!S) continue; const x = c.center[0] - e[0], y = c.center[1] - e[1], z = c.center[2] - e[2]; for (let i = 0; i < S.length; i += 8) { const q = (S[i] + x) ** 2 + (S[i + 1] + y) ** 2 + (S[i + 2] + z) ** 2; if (q > g) continue; if (q < a) n0++; if (q > b && q < c2) n1++; if (q > f) n2++; } } this._room(sp.lods[0], n0 + 1); this._room(sp.lods[1], n1 + 1); for (let i = 2; i < sp.lods.length; i++) this._room(sp.lods[i], n2 + 1); }
    for (const L of sp.lods) if (L.cold && L.n === 0 && sp.k <= 0) { L.cold = false; L.arr.fill(0, 0, 8); L.buf.needsUpdate = true; this._once(L); return; }
    if (!this.slots.length) { if (this.glow.cold) { this.glow.cold = false; this._once(this.glow); this.ghostWarm = true; return; } for (const L of sp.ghost) if (L.cold) { L.cold = false; this._once(L); this.ghostWarm = true; return; } }
  }
  _once(L) { L.G.instanceCount = 1; L.m.visible = true; this.warm.push(L); }
  _gone(c, C) { if (this.taken.size) C.species.forEach((s, j) => { const S = c.sets[j], pre = `${s.id}:${c.key}:`; for (let i = 0; i < S.length; i += 8) if (this.taken.has(pre + S[i + 7])) S[i + 3] = 0; }); }
  // some of a kind by hand, at these directions from the world's centre. To be said before anything has grown. They are taken, and stay taken, like all the others
  sow(id, dirs) { dirs.forEach((d, i) => this.sown.push({ id, d, i })); }
  _sow(c, C) {
    const n = 2 ** C.level; for (const s of this.sown) {
      const j = C.species.findIndex((x) => x.id === s.id); if (j < 0) continue; faceOf(s.d, this._f); const at = (v) => clamp(Math.floor((v + 1) / 2 * n), 0, n - 1); if (this._f[0] !== c.f || at(this._f[1]) !== c.x || at(this._f[2]) !== c.y) continue;
      const h = (k) => { const v = Math.sin((s.i + 1) * k) * 43758.5453; return v - Math.floor(v); }, r = this.R + this.terra.alt(s.d) - 0.05, S = new Float32Array(c.sets[j].length + 8); S.set(c.sets[j]); S.set([s.d[0] * r - c.center[0], s.d[1] * r - c.center[1], s.d[2] * r - c.center[2], 1.15 + 0.4 * h(12.99), h(78.23) * 6.283, h(37.72), h(93.98), 9000 + s.i], S.length - 8); c.sets[j] = S;
    }
  }
  take(hit) { hit.cell.sets[hit.sp.slot][hit.i + 3] = 0; this.taken.add(hit.id); this.lastFill = -9; }
  // nothing grows here (the ship's landing place, the floor of a ruin). The last 24 are kept.
  // tall: meters within which no tree stands either, where that is more
  keepClear(pos, r, tall = r) { const K = this.clears; if (K.some((k) => Math.hypot(k.pos[0] - pos[0], k.pos[1] - pos[1], k.pos[2] - pos[2]) < 1 && k.r >= r && k.tall >= tall)) return; const k = { pos: [pos[0], pos[1], pos[2]], r, tall }; K.push(k); if (K.length > 56) K.shift(); for (const a of K) a.within = K.some((b) => b !== a && !b.within && b.r > a.r && Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) + a.r < b.r + 0.5); for (const C of this.classes) for (const c of C.cells.values()) this._clear(c, C, k); this.lastFill = -9; }
  clear(pos, r) { this.keepClear(pos, r); }
  _clear(c, C, k) { if (!c.sets) return; const cx = c.center[0] - k.pos[0], cy = c.center[1] - k.pos[1], cz = c.center[2] - k.pos[2]; if (Math.hypot(cx, cy, cz) > c.radius + k.tall + 20) return; C.species.forEach((s, j) => { const S = c.sets[j], R = s.role === 'tree' ? k.tall + s.size * 0.28 : s.role === 'giant' ? k.tall + s.size * 0.2 : s.great ? k.tall + s.size * 0.7 : k.r + (LOW(s) ? s.size * 1.4 : 0); for (let i = 0; i < S.length; i += 8) if (Math.hypot(S[i] + cx, S[i + 1] + cy, S[i + 2] + cz) < (S[i + 7] >= 9000 ? k.r * 0.6 : R)) S[i + 3] = 0; }); }      // what was laid by hand may lie nearer
  dispose() {
    if (this.ghostView) { this.stage.scene.remove(this.ghostView); this.stage.scene.remove(this.glow.m); this.glow.G.dispose(); this.glow.m.material.dispose(); this.ghostView.geometry.dispose(); this.ghostView.material.dispose(); this.ghostMat.dispose(); this.ghostRT?.dispose(); for (const sp of this.species) if (sp.ghost) for (const G of sp.ghost) G.G.dispose(); }
    this.aloft?.dispose(); this.alive = false; for (const n of this.nodes.values()) if (n.mesh) { this.stage.remove(n.mesh); n.mesh.geometry.dispose(); } this.mat.dispose(); for (const m of this.mats || []) m.dispose();
    for (const sp of this.species) if (sp.lods) for (const L of sp.lods) { cast(L.m, false); this.stage.remove(L.m); L.G.dispose(); for (const m of [L.mat, L.all]) if (m) { m.dispose(); m.userData.sm?.dispose(); } } for (const c of this.cover || this.woven || []) { this.stage.scene.remove(c.m); c.G.dispose(); c.m.material.dispose(); } for (const k of ['far', 'near']) this.maps[k]?.tex.dispose(); U.uLocalOn.value = 0;
  }
}
const toHalf = THREE.DataUtils.toHalfFloat, cl = (v) => Math.max(-65000, Math.min(65000, v));
const half4 = (a) => { const o = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = toHalf(cl(a[i])); return o; };
