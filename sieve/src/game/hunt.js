// The rare finds and the player: reaching for them, cutting them, when a star falls, and what whole sets of keepsakes do.
//   hunt.targets(pos, add)     hunt.cut(T), hunt.take(T)     hunt.update(dt)     hunt.marks(dir) for the map     hunt.signs(list) for the screen
//   hunt.count('V')            how many rich veins (V), stars (S), pearls (C) one has had, in all worlds         hunt.kept -> [keepsake ids]
import { cavesNear } from '../caves/plan.js';
import { matterOf, GRADES, KEEPSAKES, SETS, setOf, nextOf, perks, whole, lengthOf } from '../craft/finds.js';
import { veinsOf, spotOf, heldOf, deepOf, sunkOf, lodesIn } from '../ruins/finds.js';
import { remaindersOf } from '../ruins/remainders.js';
import { gradesOf } from '../craft/grades.js';
import { lodeKey, lodesOf } from '../craft/lodes.js';
import { MODS } from '../craft/tree.js';
import { giveMod } from '../craft/trio.js';
import { norm } from '../core/math.js';
import { hash2, Rng } from '../core/hash.js';
import { modThing } from '../craft/modules.js';

const FIRST = 200, EVERY = [420, 780], LASTS = 720;                  // seconds on foot until the first star, then between two; how long one lies there
export class Hunt {
  constructor(game) { this.g = game; this.rng = new Rng((Date.now() ^ 0x51f3) >>> 0, 'fish'); this.next = FIRST; this.t = 0; }
  get tally() { return this.g.known.tally || (this.g.known.tally = { fish: {}, high: 0, deep: 0 }); }
  get kept() { return this.g.known.keep || (this.g.known.keep = []); }
  get perks() { return perks(this.kept); }
  get sets() { return whole(this.kept); }
  get at() { return this.g.place?.parts.finds || null; }
  count(c) { let n = 0; for (const w of Object.values(this.g.worlds || {})) for (const id in w.finds || {}) if (id[0] === c) n++; return n; }

  targets(pos, add) {
    this.g.pets?.targets(pos, add); for (const o of this.at?.near(pos, 6) || []) {
      const lift = (h) => o.pos.map((c, i) => c + o.up[i] * h); if (o.type === 'keep') add({ type: 'keep', pos: o.pos, reach: 3, name: o.item.name[0].toUpperCase() + o.item.name.slice(1), verb: 'take', bias: 0.6, find: o });
      else if (o.type === 'relic') add({ type: 'relic', pos: lift(1.1), reach: 3.6, bias: 0.7, name: o.thing.name, verb: 'take', find: o });
      else if (o.type === 'core') add({ type: 'core', pos: lift(0.6), reach: 3.4, bias: 0.6, name: 'Rare core', verb: 'take', find: o });
      else if (o.type === 'pearl') add({ type: 'pearl', pos: o.at, reach: 3.2, name: 'Giant shell', verb: o.k > 0.55 ? `take the ${matterOf(o.what).name}` : 'put your hand in', bias: 0.6, find: o });
      else { const spec = o.spec || matterOf(o.type === 'star' ? 'star' : o.kind), R = o.type === 'star' ? 0.9 : o.type === 'fruit' ? 0.5 : 1.2, tall = o.type === 'star' ? 1.1 : 2.4; add({ type: 'cut', pos: lift(tall * 0.55), reach: 4.8, spec, band: spec.band, R, tall, bias: 0.5, hit: { id: `${o.id}/${o.left || 0}`, i: o.left || 0, pos: o.pos, scale: 1, sp: { radius: R, height: tall }, spec, find: o } }); }
    }
  }
  // a core: into a machine, with the builder
  core(T) { const g = this.g, o = T.find; if (!this.at || o.taken) return; g.acts.act('reach', 0.8); this.at.take(o); g.known.cores = (g.known.cores || 0) + 1; g.bus.emit('find', { kind: 'core', pos: o.pos }); g.face.tell('Rare core +1'); g.work.later(2.4, () => g.bus.emit('notice', { text: g.work.C.has('builder') ? 'A core makes a machine twice as fast: builder, point at it, press C' : 'A core makes a machine twice as fast' })); g.save(); }
  // a crystal of a module, cut free: one has the module
  module(id) { const g = this.g, C = g.work.C, m = MODS[id]; C.arms = giveMod(C.arms, id); g.work.changed = true; g.bus.emit('module', { item: modThing(id), mod: id }); g.face.gain(modThing(id), 1, { first: C.arms.mods[id] === 1 }); if (C.arms.mods[id] === 1) g.bus.emit('notice', { text: m.n ? `${m.name}: splits an ability in ${m.n}` : `${m.name}: ${m.say}` }); g.save(); }
  // deep in a large cave lies what belongs to the caves of this world: rare matter, a crystal of a module, or a core
  cave() {
    const P = this.g.place, H = P?.parts.caves?.here, n = P && gradesOf(P.world).cave, mod = P && lodesOf(P.world).cave; if (!H || !n) return null; if (H.rare !== undefined) return H.rare; H.rare = null; const c = H.c, plan = c.plan; if (plan.family) { const t = plan.treasure, core = hash2(c.site.seed, 0xde9) % 3 === 0; return (H.rare = t && { id: `D${c.site.id}c`, seed: c.site.seed, kind: core ? 'core' : GRADES[n], core, pos: H.F.out(t.x, t.y, t.z) }); }      /* a family says itself where it lies */ const q = plan.end?.r > 7 ? plan.end : plan.hall; if (!q || plan.hall.r < 13 ) return null; const which = hash2(c.site.seed, 0xde9) % 5, lode = !!mod && which < 2, core = !lode && which > 3; const r = new Rng(c.site.seed, 'rare');
    for (let i = 0; i < 24; i++) { const a = r.next() * 6.2832, d = q.r * r.range(0.25, 0.62), p = H.F.out(q.x + Math.sin(a) * d, q.y + 1.6, q.z + Math.cos(a) * d); if (!H.holds(p) || H.room(p) < 1.3) continue; const f = this.g.fight.drop(p.slice()); if (Math.hypot(f[0] - p[0], f[1] - p[1], f[2] - p[2]) > 5) continue; H.rare = { id: `${lode ? 'L' : 'D'}${c.site.id}c`, seed: c.site.seed, kind: core ? 'core' : lode ? lodeKey(mod, 'cave') : GRADES[n], core, pos: f }; break; } return H.rare;
  }
  cut(T) { const o = T.hit.find, g = this.g; this.at?.cut(o); g.bus.emit('find', { kind: o.type, pos: o.pos }); if (o.type === 'star') this.next = this._pause(); g.goals.t = 0; }
  take(T) {
    const g = this.g, o = T.find, F = this.at; if (!F || o.taken) return; g.acts.act('reach', 0.8);
    if (o.type === 'pearl') { if (o.k <= 0.55) { F.shut(o); g.bus.emit('ui-no', {}); g.face.tell('It closed'); return; } const s = matterOf(o.what); F.take(o); g.bus.emit('picked', { pos: T.pos, item: g.work.gain(s, 1, 0.35) }); }
    else { const it = nextOf(g.body.world, this.kept) || o.item, had = this.sets.length; this.kept.push(it.id); F.take(o); const set = SETS.find((x) => x.id === it.set), n = KEEPSAKES.filter((k) => k.set === set.id && this.kept.includes(k.id)).length; g.face.tell(`${it.name}, ${set.name.toLowerCase()} set ${n}/4`); if (this.sets.length > had) { g.work.apply(); g.work.later(2.4, () => { g.bus.emit('notice', { text: `${set.name} set complete. ${set.says}` }); g.bus.emit('goal', { kind: `set ${set.id}`, text: set.name }); }); } }
    g.bus.emit('find', { kind: o.type, pos: o.pos }); g.goals.t = 0; g.save();
  }
  _pause() { return this.rng.range(...EVERY); }
  update(dt) {
    const g = this.g, w = g.walker, F = this.at; g.legend?.update(dt); if (F && g.fight?.wild && g.mode === 'foot') for (const o of F.live.values()) if (o.guard && o.d > 45 && o.d < 210) g.fight.wild.guard(o);
    if (g.mode !== 'foot' || w.inside || !F || !g.place) return; const T = g.place.terra, u = norm(w.pos), alt = Math.hypot(...w.pos) - T.R; if ((this.t -= dt) <= 0) { this.t = 1; const y = this.tally; y.high = Math.max(y.high, Math.round(alt - (T.sea ?? 0))); if (T.sea !== null && !g.place.parts.caves?.inside) y.deep = Math.max(y.deep, Math.round(T.sea - alt)); }
    const s = F.star; if (s) { if (s.state === 'lies' && s.t > LASTS) { F.clearStar(); this.next = this._pause(); } return; } if (g.work.C.basic || g.scene || g.ui?.busy || (this.next -= dt) > 0) return; this.drop(F, T, u);
  }
  // somewhere dry, not too steep, a few minutes' walk off, and ahead, so that it is seen
  drop(F, T, u) {
    const g = this.g, w = g.walker, [e, n] = g.place.planet._axes(u), h = Math.atan2(w.view.x * e[0] + w.view.y * e[1] + w.view.z * e[2], w.view.x * n[0] + w.view.y * n[1] + w.view.z * n[2]); for (let i = 0; i < 16; i++) { const a = h + (this.rng.next() - 0.5) * (0.7 + i * 0.2), d = 180 + this.rng.next() * 260, q = norm(u.map((c, j) => c + (e[j] * Math.sin(a) + n[j] * Math.cos(a)) * d / T.R)), G = T.ground(q.map((c) => c * T.R)), up = G.normal[0] * q[0] + G.normal[1] * q[1] + G.normal[2] * q[2]; if (up < 0.9 || (T.sea !== null && G.alt < T.sea + 1)) continue; const k = T.R + T.alt(q); F.fall(q.map((c) => c * k), `S${hash2(Math.floor(Date.now() / 1000), i)}`, a); return true; } this.next = 20; return false;
  }
  // on the screen: where the star lies, until one has it. And the caves one has just found (caves.js)
  signs(L) { this.g.place?.parts.caves?.signs(L); this.g.pocket?.signs(L); this.g.goals?.signs(L); const s = this.at?.star; if (!s || s.state !== 'lies') return; const g = this.g, w = g.walker.pos, d = Math.hypot(s.pos[0] - w[0], s.pos[1] - w[1], s.pos[2] - w[2]); if (d < 7) return; const p = g.face.screen(s.pos.map((c, i) => c + s.up[i] * (3 + d * 0.02))); if (p) { const q = this._q || (this._q = { a: 1, kind: 'metal', band: 0, tint: [1, 0.62, 0.28] }); q.x = p.x; q.y = p.y; q.sign = `fallen star, ${d > 95 ? Math.round(d / 50) * 50 : Math.round(d / 10) * 10} m`; L.push(q); } }
  // what the ship's scanner puts on the map: rich veins and the old machines about here
  marks(dir) {
    const g = this.g, R = Math.max(g.work.C.stat('radar', 'range', 0), g.guild?.bonus('map') ? 9000 : 0), P = g.place, W = g.body?.world, out = [], s = this.at?.star; if (s?.state === 'lies') out.push({ id: s.id, kind: 'star', dir: norm(s.pos) }); { const q = g.legend?.mark(); if (q) out.push(q); } for (const p of P?.terra.great || []) out.push({ id: 'great', kind: 'great', form: P.terra.land.great.kind, dir: p.d });      /* large enough to be seen from space, so they are on it from the start */ if (!R || !P || !W) return out; const gone = P.memory.finds || {}, asks = P.memory.asks || {}, had = new Set((P.memory.found || []).map((x) => x.id));
    for (const v of veinsOf(W).near(dir, R, [])) if ((gone[v.id] || 0) < 3) { const q = spotOf(P.terra, v); if (q) out.push({ id: v.id, kind: 'vein', dir: norm(q) }); } for (const [L, at] of lodesIn(W)) for (const v of L.near(dir, Math.min(R, 3200), [])) if (!gone[v.id]) { const q = at(P.terra, v); if (q) out.push({ id: v.id, kind: 'lode', dir: norm(q) }); } if (g.work.C.level('cutter') >= 4) for (const [L, at] of [[heldOf(W), spotOf], [deepOf(W), sunkOf]]) for (const v of L.near(dir, Math.min(R, 3200), [])) if ((gone[v.id] || 0) < 3) { const q = at(P.terra, v); if (q) out.push({ id: v.id, kind: 'rare', dir: norm(q) }); } for (const m of remaindersOf(W).near(dir, R, [])) if (m.machine && !asks[m.id]?.done && !had.has(m.id) && (P.terra.sea === null || P.terra.alt(m.dir) > P.terra.sea)) out.push({ id: m.id, kind: 'machine', dir: m.dir }); for (const c of cavesNear(W, norm(dir), Math.min(R, 2400))) if (!had.has(c.id) && (c.reach ? c.ok && c.dir[0] * dir[0] + c.dir[1] * dir[1] + c.dir[2] * dir[2] > Math.cos(900 / W.radius) : c.ok !== false)) out.push({ id: c.id, kind: 'cave', dir: c.dir }); return out;
  }
  // a fish has a length, and one remembers the longest of each kind
  fish(spec, r) { const n = lengthOf(spec, r), y = this.tally.fish, was = y[spec.id] || 0; if (n > was) y[spec.id] = n; this.g.goals.t = 0; return was && n > was ? `${n} cm, your longest` : `${n} cm`; }
  page() { const w = this.g.body?.world; return { kept: this.kept, here: w && remaindersOf(w).n ? setOf(w).id : null, worlds: Object.fromEntries(SETS.map((s) => [s.id, []])), sets: this.sets.map((s) => s.id) }; }
}
