// The rare things of a world, drawn: rich veins, giant clams with a pearl, keepsakes by the ruins, a fallen star. The rules: craft/finds.js.
//   const F = new Finds({ stage, terra, world, bus, planet, ruins, gone: { id: n }, have: () => [keepsake ids] });   F.update(dt, t, player)
//   F.near(pos, r) -> [{ type: 'vein'|'pearl'|'keep'|'star', id, pos, up, ... }]      F.cut(o)  one layer off a vein, or the star      F.take(o)      F.shut(o)  a clam
//   F.fall(pos, id)   a star comes down there      F.star -> { state: 'falls'|'lies', pos, id } | null      veinsOf(world), spotOf(terra, v), prizesOf(terra) for the map
import * as THREE from '../three.js';
import { Kit, Glows, stoneMat, frame, setFrame, toWorld } from './parts.js';
import { Cells } from './landmarks.js';
import { cast, lit } from '../gfx/materials.js';
import { pieceOf } from '../craft/pieces.js';
import { norm, smooth, lerp, TAU } from '../core/math.js';
import { Rng, hash3 } from '../core/hash.js';
import { rocky } from '../planet/terrain.js';
import { mix } from '../core/color.js';
import { VEINS, matterOf, LAYERS, DEEP, nextOf, GRADES } from '../craft/finds.js';
import { gradesOf, plantOf } from '../craft/grades.js';
import { BAND, lodeKey, lodeMatter, lodesOf } from '../craft/lodes.js';
import { growthsOf, grow } from '../caves/growths.js';
import { heapsOf } from '../craft/scrap.js';
import { beginAt } from '../game/home-sun.js';
import { MODS } from '../craft/tree.js';

const memo = new WeakMap(), FAR = 420, matter = (k) => (k.startsWith('mod ') ? lodeMatter(k) : matterOf(k)), off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), COPPER = [1, 0.55, 0.24];
const cells = (w) => { let c = memo.get(w); if (!c) { const some = w.kind === 'land' || w.kind === 'moon' || w.kind === 'dark'; memo.set(w, c = { veins: new Cells(w, 1500, 0x7e1a, (id, dir, r) => (some && r.chance(0.7) ? { id: `V${id}`, dir, seed: r.u32(), kind: VEINS[r.int(0, 2)] } : null)), deep: new Cells(w, 560, 0xdee9, (id, dir, r) => (gradesOf(w).sea && r.chance(0.8) ? { id: `D${id}s`, dir, seed: r.u32(), kind: GRADES[gradesOf(w).sea], sea: true } : null)), held: new Cells(w, 1900, 0x9a4d, (id, dir, r) => (gradesOf(w).guard && r.chance(0.8) ? { id: `D${id}g`, dir, seed: r.u32(), kind: GRADES[gradesOf(w).guard], guard: gradesOf(w).guard } : null)), lodes: new Cells(w, 1700, 0x10de, (id, dir, r) => (lodesOf(w).vein && r.chance(0.6) ? { id: `L${id}v`, dir, seed: r.u32(), kind: lodeKey(lodesOf(w).vein, 'vein') } : null)), sunk: new Cells(w, 900, 0x10df, (id, dir, r) => (lodesOf(w).sea && r.chance(0.6) ? { id: `L${id}s`, dir, seed: r.u32(), kind: lodeKey(lodesOf(w).sea, 'sea'), sea: true } : null)), kept: new Cells(w, 2600, 0x10e0, (id, dir, r) => (lodesOf(w).guard && r.chance(0.75) ? { id: `L${id}g`, dir, seed: r.u32(), kind: lodeKey(lodesOf(w).guard, 'guard'), guard: BAND[lodesOf(w).guard] } : null)), fruit: new Cells(w, 620, 0xf417, (id, dir, r) => (gradesOf(w).plant && r.chance(0.6) ? { id: `T${id}`, dir, seed: r.u32(), kind: 'fruit' } : null)), clams: new Cells(w, 150, 0xc1a3, (id, dir, r) => (w.kind === 'land' && r.chance(0.45) ? { id: `C${id}`, dir, seed: r.u32() } : null)), spots: new Map() }); } return c; };
export const veinsOf = (w) => cells(w).veins, heldOf = (w) => cells(w).held, deepOf = (w) => cells(w).deep, fruitOf = (w) => cells(w).fruit, lodesIn = (w) => { const c = cells(w); return [[c.lodes, spotOf], [c.kept, spotOf], [c.sunk, sunkOf]]; };      // lodesIn: the crystals of modules (craft/lodes.js), each with how to find its spot
const flat = (terra, u, d, most) => { const h = (a) => { const q = aside(u, a, d, terra.R); return terra.sample(q[0], q[1], q[2]).alt; }; return Math.hypot(h(0) - h(Math.PI), h(Math.PI / 2) - h(-Math.PI / 2)) < most; };
// on the floor of the sea, not in the shallows and not where nobody gets to
export function sunkOf(terra, v) { const S = cells(terra.world).spots; let s = S.get(v.id); if (s !== undefined) return s; const r = new Rng(v.seed, 'sunk'), g = v.kind.startsWith('mod ') ? 7 : gradesOf(terra.world).sea, lo = g > 7 ? 22 : 11, hi = g > 7 ? 85 : 55; s = null; if (terra.sea !== null) for (let i = 0; i < 18 && !s; i++) { const u = i ? aside(v.dir, r.next() * TAU, r.range(40, 260), terra.R) : v.dir, a = terra.alt(u), d = terra.sea - a; if (d > lo && d < hi && flat(terra, u, 3, 4)) s = u.map((c) => c * (terra.R + a)); } S.set(v.id, s); return s; }
// on level, dry ground: a strange tree
export function groveOf(terra, v) { const S = cells(terra.world).spots; let s = S.get(v.id); if (s !== undefined) return s; const r = new Rng(v.seed, 'grove'); s = null; if (terra.mine?.lone) { const u = terra.mine.lone(v.dir, 200, v.seed, 'slab'); s = u && u.map((c) => c * (terra.R + terra.alt(u))); S.set(v.id, s); return s; } for (let i = 0; i < 12 && !s; i++) { const u = i ? aside(v.dir, r.next() * TAU, r.range(30, 220), terra.R) : v.dir, a = terra.alt(u); if ((terra.sea === null || a > terra.sea + 1.5) && flat(terra, u, 4, 3)) s = u.map((c) => c * (terra.R + a)); } S.set(v.id, s); return s; }
// the stone of level 12 beside the first landing (game/opening.js): the first thing one sees, and the last one can cut
export const FIRST = { id: 'D12first', seed: 77, kind: GRADES[12], at: [-0.19243, 0.25886, 0.94655], a: 0.91, d: 34 }, HOMELAND = 2907729923;
const aside = (u, a, d, R) => { const F = frame(u, a); return norm([0, 1, 2].map((i) => u[i] + F.z[i] * d / R)); };
// the rockiest place about there, or null if there is none: a vein lies in rock
export function spotOf(terra, v) {
  const S = cells(terra.world).spots; let s = S.get(v.id); if (s !== undefined) return s; const r = new Rng(v.seed, 'vein'); let best = terra.mine?.lone?.(v.dir, 640, v.seed) || null, bk = best ? 9 : 0.12;      /* some types of world have places where such things lie */ for (let i = 0; i < 16; i++) { const u = i ? aside(v.dir, r.next() * TAU, r.range(60, 640), terra.R) : v.dir, o = terra.sample(u[0], u[1], u[2]), k = rocky(o, terra.world.kind) ?? 0.31 + r.next() * 0.3; if (k > bk && !(terra.sea !== null && o.alt < terra.sea + 3)) { const h = (a) => { const q = aside(u, a, 4, terra.R); return terra.sample(q[0], q[1], q[2]).alt; }; if (Math.hypot(h(0) - h(Math.PI), h(Math.PI / 2) - h(-Math.PI / 2)) < 4.4) { bk = k; best = u; } } }
  s = best && best.map((c) => c * (terra.R + terra.alt(best))); S.set(v.id, s); return s;
}

// what lies at the great places of a world (planet/terrain.js _places): a rich vein at each, and at one of them a core. On the top, at the bottom, in the gap, in the middle
export function prizesOf(terra) {
  const S = cells(terra.world).spots; let L = S.get('great'); if (L) return L; L = []; S.set('great', L); const G = terra.land.great, r = new Rng(terra.world.seed, 'prize'), lucky = r.int(0, 2); if (!terra.great) return L;
  terra.great.forEach((p, i) => { const seed = r.u32(), kind = VEINS[r.int(0, 2)], at = (a, b) => norm([0, 1, 2].map((k) => p.d[k] + (p.e[k] * a + p.f[k] * b) / terra.R)), from = G.kind === 'wall' ? [G.wide * 0.3, 0] : [0, 0], dry = (u) => terra.sea === null || terra.alt(u) > terra.sea + 1.5; let u = null;
    for (let k = 0; k < 26 && !u; k++) { const a = r.next() * TAU, d = k * (G.kind === 'wall' ? 0.6 : 1.3), q = at(from[0] + Math.sin(a) * d, from[1] + Math.cos(a) * d); if (dry(q) && flat(terra, q, 4, 4.4)) u = q; } if (!u) for (let k = 0; k < 24 && !u; k++) { const a = r.next() * TAU, d = G.wide * r.range(1.03, 1.12), q = at(Math.sin(a) * d, Math.cos(a) * d); if (dry(q) && flat(terra, q, 4, 4.4)) u = q; }      // a well full of water has it on the rim
    if (u) L.push({ id: `Vg${i}`, core: false, dir: u, seed, kind, pos: u.map((c) => c * (terra.R + terra.alt(u))) }); }); const c = L[lucky % L.length]; if (c) { c.core = true; c.id = `G${c.id}`; } return L;
}

export class Finds {
  constructor(o) { Object.assign(this, o); this.c = cells(this.world); this.live = new Map(); this.L = []; this.f1 = []; this.f2 = []; this.wait = 0; this.star = null; this.glows = new Glows(this.stage, 64, { night: false }); this.sky = null; }
  _add(id, o) { this.live.set(id, { id, ...o }); }
  _mesh(geo, F, pos, grain = 0.5) { const m = new THREE.Mesh(geo, stoneMat(this.world, { grain, fine: 2, moss: 0.1 })); m.material.uniforms.uDissolve.value = 1; setFrame(m, F); this.stage.add(m, pos, true); cast(m); return m; }
  _free(o) { for (const m of o.meshes || []) { cast(m, false); this.stage.remove(m); m.geometry.dispose(); m.material.userData.sm?.dispose(); m.material.dispose(); } o.meshes = null; }
  _drop(id) { const o = this.live.get(id); if (o) { this._free(o); this.live.delete(id); } }
  update(dt, t, player) {
    const p = player.pos, T = this.terra, u = norm(p); this.wait -= dt; if (this.wait <= 0) { this.wait = 0.5; this._look(p, u, T); } const G = this.glows.begin(p);
    for (const o of this.live.values()) {
      o.d = off(p, o.pos); if (o.type === 'vein') { const c = o.spec.colors.glow, k = o.spec.mod ? 1.2 + 0.25 * Math.sin(t * 1.3 + o.pos[0]) : o.left / LAYERS; for (const g of o.g) G.add(g, c, 1.4 * k + 0.4, (0.3 + 0.12 * Math.sin(t * 0.9 + g[0])) * k); if (o.d > 60) G.add(o.top, c, o.spec.mod ? 11 : 7, o.spec.mod ? 0.55 : 0.34); }
      else if (o.type === 'core') { if (!o.taken) G.add(o.at, COPPER, 0.9, 0.7 + 0.25 * Math.sin(t * 1.7)); }
      else if (o.type === 'fruit') { const c = o.spec.colors.glow; for (const g of o.g) G.add(g, c, 1.1, 0.34 + 0.1 * Math.sin(t * 0.8 + g[0])); if (o.d > 50) G.add(o.top, c, 5, 0.3); }
      else if (o.type === 'pearl') { o.still = Math.max(0, o.still - dt); const s = (t + o.ph) % 5.2, want = o.still > 0 || o.taken ? 0 : smooth(0, 0.8, s) * (1 - smooth(2.5, 3.1, s)); o.k += (want - o.k) * Math.min(1, dt * (want < o.k ? 9 : 4)); this._gape(o); if (!o.taken && o.k > 0.15) G.add(o.at, matterOf(o.what).colors.glow, 0.32, o.k * 0.9); }
      else if (o.type === 'relic') { const c = o.thing.tint, up = o.up, h = 1.15 + 0.07 * Math.sin(t * 1.4); setFrame(o.meshes[1], frame(up, t * 0.6)); for (let i = 0; i < 3; i++) o.at[i] = o.pos[i] + up[i] * h; G.add(o.at, c, 1.5, 0.22 + 0.06 * Math.sin(t * 2.1)); for (let i = 0; i < 16; i++) { const y = ((i + t * 0.3) % 16) / 16; G.add(o.pos.map((x, j) => x + up[j] * (3 + y * y * 90)), COPPER, 1.2 + y * 9, 2.2 * (1 - y) * smooth(0, 0.08, y)); } }
      else if (o.type === 'keep') G.add(o.pos, COPPER, 0.3, 0.12 + 0.12 * Math.max(0, Math.sin(t * 1.3 + o.ph)));
    }
    G.end(); if (this.star) this._sky(dt, t, (this.sky || (this.sky = new Glows(this.stage, 40, { night: false, mist: 0.12 }))).begin(p), p); else if (this.sky?.n) this.sky.begin(p); this.sky?.end();
  }
  _look(p, u, T) {
    for (const v of this.c.veins.near(u, FAR + 680, this.f1)) { const left = LAYERS - (this.gone[v.id] || 0); if (this.live.has(v.id) || left <= 0) continue; const q = spotOf(T, v); if (q && off(p, q) < FAR) { this._vein(v, q, left); break; } }
    const put = (v, q, far, guard = 0) => { const left = LAYERS - (this.gone[v.id] || 0); if (!q || left <= 0 || this.live.has(v.id) || off(p, q) > far) return false; this._vein(v, q, left, guard); return true; };
    if (this.world.seed === HOMELAND) { const q = this.first || (this.first = (() => { const w = aside(norm(this.world.gen ? beginAt(this.world).dir : FIRST.at), FIRST.a, FIRST.d, T.R); return w.map((c) => c * (T.R + T.alt(w))); })()); put(FIRST, q, FAR); }
    { const q = this.legend?.(); if (q && !this.live.has(q.id) && !this.gone[q.id] && off(p, q.pos) < 760) { if (q.relic) this._relic(q); else this._vein(q, q.pos, 1); } }
    for (const v of prizesOf(T)) if (v.core) { if (!this.live.has(v.id) && !this.gone[v.id] && off(p, v.pos) < 260) this._core(v); } else put(v, v.pos, FAR);
    for (const v of this.c.held.near(u, FAR + 680, this.f1)) if (!this.live.has(v.id) && put(v, spotOf(T, v), FAR, v.guard)) break;
    for (const C of [this.c.lodes, this.c.kept]) for (const v of C.near(u, FAR + 680, this.f1)) if (!this.live.has(v.id) && put(v, spotOf(T, v), FAR, v.guard)) break;
    if (T.sea !== null && T.alt(u) < T.sea + 20) for (const v of this.c.sunk.near(u, 520, this.f1)) if (!this.live.has(v.id) && put(v, sunkOf(T, v), 220)) break;
    if (T.sea !== null && T.alt(u) < T.sea + 20) for (const v of this.c.deep.near(u, 520, this.f1)) if (!this.live.has(v.id) && put(v, sunkOf(T, v), 220)) break;
    for (const v of this.c.fruit.near(u, 640, this.f1)) { if (this.live.has(v.id) || this.gone[v.id]) continue; const q = groveOf(T, v); if (q && off(p, q) < 380) { this._tree(v, q); break; } }
    { const c = this.cave?.(); if (c?.core) { if (!this.live.has(c.id) && !this.gone[c.id]) this._core(c); } else if (c) put(c, c.pos, 260); }
    if (T.sea !== null && T.alt(u) < T.sea + 12) for (const c of this.c.clams.near(u, 80, this.f2)) { if (this.live.has(c.id) || this.gone[c.id]) continue; const deep = T.sea - T.alt(c.dir); if (deep < 1.8 || deep > 60) continue; this._clam(c, deep); break; }
    for (const [id, o] of this.ruins?.live || []) { const k = `K${id}`; if (!o.meshes || o.dist > 130 || this.live.has(k) || this.gone[k] || o.site.machine || heapsOf(o.site).length || new Rng(hash3(o.site.seed, 0x6b, 2), 'keep').next() > 0.3) continue; const it = nextOf(this.world, this.have()); if (!it || [...this.live.values()].some((x) => x.item === it)) continue; this._keep(k, o, it); break; }
    for (const [id, o] of this.live) if (off(p, o.pos) > (o.type === 'relic' || o.v?.heart ? 900 : o.type === 'vein' || o.type === 'fruit' ? FAR * 1.2 : o.type === 'keep' ? 190 : o.type === 'star' ? 1e9 : 110)) this._drop(id);
  }
  // a core: a ball of plates that hangs over the ground and turns
  _core(c) { const up = norm(c.pos), F = frame(up, 0), k = new Kit({ id: c.id, seed: c.seed, size: 1, h: null, tone: 0 }, this.world, 1), b = k.b; for (let i = 0; i < 12; i++) { const y = 1 - (i + 0.5) / 6, a = i * 2.4, r = Math.sqrt(1 - y * y); b.push().translate(Math.sin(a) * r * 0.24, y * 0.24, Math.cos(a) * r * 0.24).rotateY(a).rotateX(-Math.asin(y)).paint([0.09, 0.1, 0.12], { gloss: 0.9 }).box(0.15, 0.15, 0.05, { center: true, bevel: 0.015 }).pop(); } b.paint([1, 0.72, 0.3], { glow: 2.4 }).ball(0.2, { detail: 1 }); const at = c.pos.map((x, i) => x + up[i] * 0.75); this._add(c.id, { type: 'core', pos: c.pos, at, up, F, meshes: [this._mesh(k.done({ crease: 30, ground: false }), F, at, 0.2)] }); }
  // the strange tree of this world: as tall as three people, and it shines
  _tree(v, pos) { const m = plantOf(this.world), up = norm(pos), F = frame(up, v.seed % 7), k = new Kit({ id: v.id, seed: v.seed, size: 3, h: null, tone: 0 }, this.world, 1), r = new Rng(v.seed, 'tree'), c = m.colors.glow, L = growthsOf(this.world), G = { ...L[2 + this.world.seed % 2], pale: 0.5, thick: 1.5, wide: 1.25 }, h = r.range(5, 7), at = grow(k.b, r, G, h, { wall2: k.pal.dark, glow: c, glow2: mix(c, [1, 1, 1], 0.25) }); this._add(v.id, { type: 'fruit', pos, up, F, v, spec: m, h, meshes: [this._mesh(k.done({ crease: 40 }), F, pos, 0.6)], g: at.slice(0, 6).map((q) => toWorld(F, pos, [q.x, q.y, q.z])), top: toWorld(F, pos, [0, h, 0]) }); this.planet?.keepClear?.(pos, 2.2); }
  _vein(v, pos, left, guard = 0) { const up = norm(pos), F = frame(up, v.seed % 7), k = new Kit({ id: v.id, seed: v.seed, size: 3, h: null, tone: 0 }, this.world, 1), spec = v.heart ? { ...matter(v.kind), name: 'Heart of the Rock' } : matter(v.kind), at = spec.mod ? lode(k, spec) : vein(k, v.kind, left), m = this._mesh(k.done({ crease: 30 }), F, pos, 0.8); this._add(v.id, { type: 'vein', pos, up, F, kind: v.kind, spec, v, left, guard, meshes: [m], g: at.map((q) => toWorld(F, pos, q)), top: toWorld(F, pos, [0, 2.4, 0]) }); this.planet?.keepClear?.(pos, 2.6); }
  _clam(c, deep) {
    const T = this.terra, k = T.R + T.alt(c.dir), pos = c.dir.map((x) => x * k), r = new Rng(c.seed, 'clam'), F = frame(c.dir, r.next() * TAU), size = r.range(1.05, 1.6), kit = () => new Kit({ id: c.id, seed: c.seed, size: 1, h: null, tone: 1 }, this.world, 1), low = kit(), lid = kit(); shell(low, size, false); shell(lid, size, true);
    const o = { type: 'pearl', what: deep > DEEP ? 'black' : 'pearl', pos, up: F.y, F, size, ph: r.next() * 9, k: 0, still: 0, hinge: toWorld(F, pos, [0, 0.2 * size, -0.5 * size]), at: toWorld(F, pos, [0, 0.24 * size, 0.06]) }; o.meshes = [this._mesh(low.done({ crease: 50 }), F, pos), this._mesh(lid.done({ crease: 50, ground: false }), F, o.hinge)]; this._add(c.id, o); this._gape(o); this.planet?.keepClear?.(pos, 1.2);
  }
  _gape(o) { const a = -0.06 - o.k * 0.95, c = Math.cos(a), s = Math.sin(a), F = o.F, G = o.G || (o.G = { x: F.x, y: [0, 0, 0], z: [0, 0, 0] }); for (let i = 0; i < 3; i++) { G.y[i] = F.y[i] * c + F.z[i] * s; G.z[i] = F.z[i] * c - F.y[i] * s; } setFrame(o.meshes[1], G); }
  // what lies on the highest peak: a part of a weapon that hangs over a foot of old stone. A light over it is seen from far off
  _relic(q) {
    const up = norm(q.pos), F = frame(up, q.seed % 7), k = new Kit({ id: q.id, seed: q.seed, size: 1, h: null, tone: 0 }, this.world, 1), b = k.b; for (let i = 0; i < 6; i++) { const r = k.on('foot', i), a = i / 6 * TAU; k.rock(Math.sin(a) * 0.75, r.range(-0.2, 0.05), Math.cos(a) * 0.75, r.range(0.3, 0.5), { cuts: 8, color: k.pal.dark }); } b.push().translate(0, -0.3, 0).paint(mix(k.pal.dark, [0.3, 0.3, 0.33], 0.4), { gloss: 0.5 }).lathe([[0.62, 0], [0.56, 0.5], [0.4, 0.66], [0, 0.68]], { sides: 7 }).pop();
    const part = new THREE.Mesh(pieceOf(q.thing).clone(), lit({ name: 'relic', wrap: 0.3, doubleSide: true, glow: 1.3 })); part.scale.setScalar(0.85); setFrame(part, F); const at = q.pos.map((c, i) => c + up[i] * 1.15); this.stage.add(part, at, true); cast(part); this._add(q.id, { type: 'relic', thing: q.thing, pos: q.pos, up, F, at, meshes: [this._mesh(k.done({ crease: 30 }), F, q.pos, 0.6), part] }); this.planet?.keepClear?.(q.pos, 2.2);
  }
  _keep(id, o, item) { const r = new Rng(hash3(o.site.seed, 5, 77), 'keep at'), a = r.next() * TAU, d = Math.min(o.radius, 9) * 0.55 + 1.8, u = norm(toWorld(o.F, o.pos, [Math.sin(a) * d, 0, Math.cos(a) * d])), h = this.terra.R + this.terra.alt(u); if (this.terra.sea !== null && h - this.terra.R < this.terra.sea + 0.1) { this.gone[id] = 1; return; } const pos = u.map((c) => c * h), F = frame(u, a * 2), k = new Kit({ id, seed: o.site.seed, size: 1, h: null, tone: 0 }, this.world, 1); keepsake(k, item); this._add(id, { type: 'keep', item, pos: pos.map((c, i) => c + u[i] * 0.42), up: u, ph: a, meshes: [this._mesh(k.done({ crease: 40 }), F, pos, 0.3)] }); this.planet?.keepClear?.(pos, 1.1); }
  // ---- a star: a light comes down on a slant, strikes, and lies there smoking
  fall(pos, id, a = 0) { const up = norm(pos), F = frame(up, a); this.star = { id, pos, up, F, state: 'falls', t: 0, T: 3.4, from: null }; this.bus?.emit('star-fall', { pos }); }
  _sky(dt, t, G, p) {
    const s = this.star; if (!s) return; s.t += dt; if (!s.from) s.from = [[1000, 470, 900], [-1000, 470, 900], [1000, 470, -900], [-1000, 470, -900]].map((q) => toWorld(s.F, s.pos, q)).sort((a, b) => off(b, p) - off(a, p))[0]; if (s.state === 'falls') { const at = (k) => s.from.map((c, i) => lerp(c, s.pos[i], k)), k = Math.min(1, (s.t / s.T) ** 1.25); for (let i = 0; i < 16; i++) { const q = k - i * 0.018 * (0.4 + k); if (q > 0) G.add(at(q), i ? mix(COPPER, [0.6, 0.7, 1], i / 16) : [1, 0.95, 0.85], i ? 26 - i * 1.2 : 34, (i ? 6 : 14) * (1 - i / 17)); }
      if (k >= 1) { s.state = 'lies'; s.t = 0; const k2 = new Kit({ id: s.id, seed: hash3(s.id.length, 7, s.pos[0] | 0), size: 1.4, h: null, tone: 2 }, this.world, 1); crater(k2); this._add(s.id, { type: 'star', pos: s.pos, up: s.up, meshes: [this._mesh(k2.done({ crease: 30 }), s.F, s.pos, 0.9)] }); this.planet?.keepClear?.(s.pos, 5); this.bus?.emit('star-land', { pos: s.pos, dist: off(p, s.pos) }); } return; }
    const h = Math.max(0.25, 1 - s.t / 500); G.add(toWorld(s.F, s.pos, [0, 0.7, 0]), COPPER, 3.2, 2.4 * h + 0.3 * Math.sin(t * 5)); for (let i = 0; i < 14; i++) { const y = ((i + t * 0.35) % 14) / 14; G.add(toWorld(s.F, s.pos, [Math.sin(y * 7 + t * 0.2) * y * 5, 2 + y * 110, Math.cos(y * 5) * y * 4]), COPPER, 2 + y * 13, 3.2 * h * (1 - y) * smooth(0, 0.08, y) + 0.1); }
  }
  clearStar() { const s = this.star; this.star = null; if (s) this._drop(s.id); }
  near(pos, r, out = this.L) { out.length = 0; for (const o of this.live.values()) if (o.meshes && !o.taken && off(pos, o.pos) < r) out.push(o); return out; }
  cut(o) { if (o.type === 'star') { this.gone[o.id] = 1; this.clearStar(); return; } this.gone[o.id] = o.spec?.mod ? LAYERS : (this.gone[o.id] || 0) + 1; this._drop(o.id); const left = LAYERS - this.gone[o.id]; if (left > 0 && o.type === 'vein') this._vein(o.v, o.pos, left, o.guard); }
  take(o) { this.gone[o.id] = 1; if (o.type === 'pearl') { o.taken = true; o.still = 9; } else if (o.type === 'core' || o.type === 'relic') this._drop(o.id); else for (const [id, x] of [...this.live]) if (x.type === 'keep') this._drop(id); }
  shut(o) { o.still = 4.5; }
  dispose() { for (const id of [...this.live.keys()]) this._drop(id); this.star = null; this.glows.dispose(); this.sky?.dispose(); }
}

// ---------------------------------------------------------------- shapes, in the place's own frame. All of them stand in the ground
function vein(k, kind, left) {
  const m = matterOf(kind), c = m.colors.glow, at = [], q = m.role === 'crystal', n = 3 + left * 2; for (let i = 0; i < 4 + left; i++) { const r = k.on('base', i), a = r.next() * TAU, d = r.range(0.2, 1.5); k.rock(Math.sin(a) * d, r.range(-0.3, 0.15), Math.cos(a) * d, r.range(0.45, 0.8), { cuts: 8, color: k.pal.dark }); }
  for (let i = 0; i < n; i++) {
    const r = k.on('spike', i), a = i * 2.4 + r.range(-0.3, 0.3), d = i ? r.range(0.35, 1.15) : 0, h = (i ? r.range(1.2, 2.7) : 3.5) * (0.5 + 0.17 * left), w = h * (q ? 0.13 : 0.2) * r.range(0.8, 1.2), b = k.b; b.push().translate(Math.sin(a) * d, -0.2, Math.cos(a) * d).rotateY(r.next() * TAU).rotateX(d * r.range(0.25, 0.5)); b.paint(q ? mix(c, [0.8, 0.9, 1], m.grade ? 0.08 : 0.25) : mix(k.pal.dark, c, 0.3), { glow: q ? 0.35 : 0.05, gloss: 0.85 }).lathe([[w * 0.8, 0], [w, h * 0.3], [w * (q ? 0.92 : 0.75), h * 0.78], [0, h]], { sides: q ? 6 : 5 });
    if (!q) b.paint(c, { glow: 1.1, gloss: 0.8 }).lathe([[w * 0.93, h * 0.42], [w * 1.03, h * 0.47], [w * 0.95, h * 0.53]], { sides: 5 }); b.pop(); at.push([Math.sin(a) * d * 1.2, h * 0.7, Math.cos(a) * d * 1.2]);
  } return at.slice(0, 5);
}
// a crystal of a module: one clear body held up by claws of rock, with a girdle round it; a prism has as many bodies as it makes of one
function lode(k, m) {
  const c = m.colors.glow, n = MODS[m.mod].n || 1, at = [], b = k.b; for (let i = 0; i < 7; i++) { const r = k.on('base', i), a = i / 7 * TAU + r.range(-0.2, 0.2), d = r.range(0.5, 1.3); k.rock(Math.sin(a) * d, r.range(-0.3, 0.1), Math.cos(a) * d, r.range(0.4, 0.75), { cuts: 8, color: k.pal.dark }); }
  for (let i = 0; i < 4; i++) { const r = k.on('claw', i), a = i / 4 * TAU + r.range(-0.2, 0.2); b.push().translate(Math.sin(a) * 0.72, -0.1, Math.cos(a) * 0.72).rotateY(a).rotateX(-0.28).paint(k.pal.dark, { gloss: 0.4 }).lathe([[0.2, 0], [0.17, 0.7], [0.1, 1.3], [0, r.range(1.6, 2.1)]], { sides: 5 }).pop(); }
  for (let i = 0; i < n; i++) {
    const a = n > 1 ? (i / (n - 1) - 0.5) * (0.5 + n * 0.22) : 0, h = n > 1 ? 2.5 - Math.abs(a) * 0.35 : 3.1, w = n > 1 ? 0.27 : 0.46; b.push().translate(0, 0.35, 0).rotateZ(-a); b.paint(mix(c, [0.85, 0.92, 1], 0.15), { glow: 0.55, gloss: 0.95 }).lathe([[0.02, 0], [w * 0.8, h * 0.24], [w, h * 0.52], [w * 0.72, h * 0.78], [0, h]], { sides: 6 }).paint(c, { glow: 1.5, gloss: 0.8 }).lathe([[w * 1.0, h * 0.49], [w * 1.12, h * 0.52], [w * 1.0, h * 0.55]], { sides: 6 }).pop(); at.push([Math.sin(a) * h * 0.6, 0.35 + Math.cos(a) * h * 0.6, 0]);
  } return at;
}
function shell(k, s, lid) { const c = mix(k.pal.bone, k.pal.tint, 0.25), n = 9, m = 7, g = (y0) => Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n * 4 + 1 }, (_, i) => { const a = -Math.PI * 0.62 + i / (n * 4) * Math.PI * 1.24, v = j / m, rib = 1 + 0.07 * Math.cos(i * Math.PI / 2) * v, d = 1.05 * s * v * rib, y = (Math.sin(v * Math.PI * 0.5) * 0.02 + (1 - v * v) * 0.3) * s * y0 + 0.045 * s * Math.cos(i * Math.PI / 2) * v; return [Math.sin(a) * d * 0.95, y + (lid ? 0 : 0.2 * s), Math.cos(a) * d - 0.5 * s * (lid ? 0 : 1)]; })); const b = k.b; b.paint(c, { gloss: 0.35 }).grid(g(lid ? 1 : -1), { flip: !lid, color: (u, v) => mix(k.pal.dark, c, 0.3 + 0.7 * Math.abs(Math.sin(v * 16))) }); b.paint(mix(c, [0.9, 0.7, 0.75], 0.5), { gloss: 0.9 }).grid(g(lid ? 0.8 : -0.8), { flip: lid }); if (!lid) b.paint(mix(k.pal.tint, [0.6, 0.25, 0.4], 0.5), { gloss: 0.7 }).push().translate(0, 0.12 * s, 0.05).scale(1, 0.25, 0.8).ball(0.42 * s, { detail: 1 }).pop(); }
function keepsake(k, item) { const b = k.b, r = k.on('keep'), c = mix(k.pal.rust, [0.75, 0.5, 0.22], 0.55); k.rock(0, 0.02, 0, 0.42, { sy: 0.75, cuts: 9, color: k.pal.stone }); b.push().translate(0, 0.33, 0).rotateY(r.next() * TAU).paint(c, { gloss: 0.8, glow: 0.12 }); if (Array.isArray(item.form)) b.lathe(item.form, { sides: 14 }); else for (const [x, y, z, w, h, d] of item.form.b) b.push().translate(x, y, z).box(w, h, d, { center: true, bevel: Math.min(w, h, d) * 0.2 }).pop(); b.pop(); }
function crater(k) { for (let i = 0; i < 13; i++) { const r = k.on('ring', i), a = i / 13 * TAU + r.range(-0.15, 0.15), d = r.range(1.9, 2.5); k.rock(Math.sin(a) * d, r.range(-0.15, 0.1), Math.cos(a) * d, r.range(0.35, 0.7), { cuts: 7, color: k.pal.dark }); } const b = k.b, m = matterOf('star').colors.glow; k.rock(0, 0.35, 0, 0.85, { cuts: 9, color: [0.035, 0.03, 0.03] }); for (let i = 0; i < 9; i++) { const r = k.on('hot', i), a = r.next() * TAU, e = r.range(0.1, 1.2); b.push().translate(Math.sin(a) * Math.cos(e) * 0.66, 0.4 + Math.sin(e) * 0.5, Math.cos(a) * Math.cos(e) * 0.66).rotateY(a).rotateX(-e).paint(m, { glow: 2 }).box(r.range(0.06, 0.22), 0.05, 0.05, { center: true }).pop(); } }
