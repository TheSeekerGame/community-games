// A friend at the base. By day, when one is at home, a peaceful animal of that world comes up to have a look; whoever gives it a plant three times has it for good. It lives by the dome, and now and then it has found something.
// Nothing asks for it and nothing tells of it: the button says "give" to whoever has a plant, that is all.
//   new Pets(game)      update(dt, t)      targets(pos, add)      use(T)      place.memory.pets = { [plot id]: { spec, got, at } }
import { makeCreature, grown } from '../life/fauna.js';
import { Mover, onGround, bearing, far, flat } from '../life/creature-move.js';
import { ecologyOf } from '../essence/ecology.js';
import { slotOf } from '../craft/potion.js';
import { matterOf, VEINS, GRADES } from '../craft/finds.js';
import { bandOf, kindOf } from '../craft/matter.js';
import { hash2, Rng } from '../core/hash.js';
import { norm } from '../core/math.js';

const COMES = 70, STAYS = 150, FINDS = [480, 840], NEED = 3, D = [0, 0, 0];
export class Pets {
  constructor(game) { this.g = game; this.r = new Rng((Date.now() ^ 0x9e7) >>> 0, 'pets'); this.live = null; this.t = 0; this.next = COMES; }
  // what may come: small and mild, and on its feet
  _kind(w, id = null) { const L = (ecologyOf(w).fauna || []).filter((s) => ['critter', 'grazer'].includes(s.role) && s.size < 4 && s.medium !== 'water' && s.medium !== 'air' && !(s.veil >= 0)); return id ? L.find((s) => s.id === id) || null : L.length ? L[hash2(w.seed, 0x9e7) % L.length] : null; }
  _gone() { const L = this.live; if (!L) return; this.live = null; L.m?.dispose?.(); }
  update(dt, t) {
    const g = this.g, P = g.place, W = g.ward, L = this.live; if (L && (L.place !== P || g.mode === 'helm')) { this._gone(); return; } if (!P?.living || !g.walker?.pos) return; const w = g.walker;
    if ((this.t -= dt) <= 0) { this.t = 1; const d = W.D.reduce((a, x) => (!a || far(x.pos, w.pos) < far(a.pos, w.pos) ? x : a), null), M = P.memory.pets || (P.memory.pets = {}); if (!d || far(d.pos, w.pos) > (L ? 170 : 110)) { if (L) this._gone(); return; } const own = M[d.o.d.id]; if (!L) { if (own) this._bring(d, this._kind(g.body.world, own.spec), own); else if (g.fight.night < 0.3 && !g.fight.armed && g.mode === 'foot' && far(d.pos, w.pos) < 45 && !P.parts.caves?.inside && (this.next -= 1) <= 0) this._bring(d, this._kind(g.body.world), null); } }
    if (L) this._live(L, dt, t);
  }
  _bring(d, spec, own) {
    if (!spec || !grown(spec)) { this.next = 20; return; } const g = this.g, T = g.place.terra, u = norm(d.pos), a = this.r.next() * 6.2832, at = onGround(T, d.pos, bearing(u, a), d.R + (own ? 5 : 34), 0); if (T.sea !== null && T.depth(at) > 0.1) { this.next = 15; return; }
    let c; try { c = makeCreature(spec, g.body.world, { phase: this.r.next() }); } catch (e) { console.error('pet:', e); this.next = 1e9; return; } c.fade = own ? 1 : 0; this.live = { place: g.place, d, spec, own, c, m: new Mover(g.stage, T, c, at, bearing(u, a + 3), { hover: null, quick: 1 }), to: null, wait: 0, fed: 0, left: STAYS, glad: 0 };
  }
  _live(L, dt, t) {
    const g = this.g, m = L.m, c = L.c, w = g.walker, u = norm(m.pos), near = far(m.pos, w.pos), T = g.place.terra; c.fade = Math.min(1, (c.fade ?? 1) + dt * 0.7); L.glad = Math.max(0, L.glad - dt); if (!L.own && !(L.glad > 0)) { L.left -= dt; if (L.left < 0) { L.to = onGround(T, L.d.pos, flat([0, 1, 2].map((i) => m.pos[i] - L.d.pos[i]), u), 90, 0); if (far(m.pos, L.d.pos) > 70) { this._gone(); this.next = 240; return; } } }
    let dir = null, speed = 0; if (near < 4.5 && L.left > 0) { for (let i = 0; i < 3; i++) D[i] = w.pos[i] - m.pos[i]; dir = flat(D.slice(), u); speed = 0; } else { if (L.left > 0 && (!L.to || (L.wait -= dt) < 0)) { L.wait = this.r.range(4, 11); const a = this.r.next() * 6.2832, r = L.d.R + this.r.range(3.2, 9); L.to = onGround(T, L.d.pos, bearing(norm(L.d.pos), a), r, 0); } if (L.to) { for (let i = 0; i < 3; i++) D[i] = L.to[i] - m.pos[i]; if (Math.hypot(...D) > 1.2) { dir = flat(D.slice(), u); speed = c.runSpeed * (L.left < 0 ? 0.6 : 0.32); } } }
    // round the dome, not through it
    if (dir && speed) { const x = [0, 1, 2].map((i) => m.pos[i] - L.d.pos[i]), l = Math.hypot(...x); if (l < L.d.R + 2.6) { const o = flat(x, u), s = [u[1] * o[2] - u[2] * o[1], u[2] * o[0] - u[0] * o[2], u[0] * o[1] - u[1] * o[0]], k = s[0] * dir[0] + s[1] * dir[1] + s[2] * dir[2] < 0 ? -1 : 1; if (o[0] * dir[0] + o[1] * dir[1] + o[2] * dir[2] < 0.2) dir = flat([0, 1, 2].map((i) => s[i] * k + o[i] * 0.7), u); } }
    m.drive(dt, speed, dir, 2.4); m.move(dt, t); L.dist = near; if (L.own && !L.own.has && Date.now() / 1000 > L.own.at) L.own.has = this._found(L);
    if (L.own?.has) g.place.parts.build?.shine?.([0, 1, 2].map((i) => m.pos[i] + u[i] * (L.spec.size * 1.1 + 0.5)));
  }
  // what it has found: mostly something ordinary, now and then a splinter of what one's cutter needs next
  _found(L) { const g = this.g, n = g.work.C.level('cutter'), e = ecologyOf(g.body.world), r = this.r; if (r.chance(0.22)) { const s = n >= 5 ? matterOf(GRADES[Math.min(12, n)]) : matterOf(VEINS[r.int(0, 2)]); return { it: g.work.matter(s, 1) }; } const P = [...e.flora, ...e.minerals].filter((s) => s.role !== 'tuft' && s.role !== 'giant' && !s.scenery && !(s.veil >= 0) && !s.niche?.under && bandOf(s) <= 3 && kindOf(s)); return { it: g.work.matter(r.pick(P), r.int(2, 5)) }; }
  _plant() { return this.g.satchel.filter((x) => slotOf(x) === 'plant' && !x.find && x.kind !== 'fish').sort((a, b) => (b.count || 1) - (a.count || 1))[0] || null; }
  targets(pos, add) {
    const L = this.live; if (!L) return; const g = this.g, name = g.face.nameSpecies(L.spec, g.body.world), at = L.m.pos.map((c, i) => c + L.m.up[i] * L.spec.size * 0.6); if (L.own) { if (L.own.has) add({ type: 'pet', pos: at, reach: 4 + L.spec.size, bias: 1.6, name, verb: `take ${L.own.has.it.name}`, L }); return; } const p = this._plant(); if (p && !(L.glad > 0)) add({ type: 'pet', pos: at, reach: 4 + L.spec.size, bias: 1.6, name, verb: `give ${p.name}`, L });
  }
  use(T) {
    const g = this.g, L = T.L; if (L !== this.live) return; g.acts.act('reach', 0.9); if (L.own?.has) { const it = L.own.has.it; g.work.keep(it); g.face.tell(`${it.name} +${it.count}`); g.bus.emit('gather', { item: it, spec: null, world: g.body.world, first: false }); L.own.has = null; L.own.at = Date.now() / 1000 + this.r.range(...FINDS); g.save(); return; }
    const p = this._plant(); if (!p) return; p.count = (p.count || 1) - 1; g.work._spent(); L.fed++; L.glad = 5; L.left = Math.max(L.left, 60); g.fight.burst('heal', L.m.pos.map((c, i) => c + L.m.up[i] * L.spec.size), [1, 0.8, 0.45], 0.8); g.bus.emit('pet', { fed: L.fed, pos: L.m.pos, spec: L.spec, stays: L.fed >= NEED });
    if (L.fed >= NEED) { const M = g.place.memory.pets || (g.place.memory.pets = {}); L.own = M[L.d.o.d.id] = { spec: L.spec.id, at: Date.now() / 1000 + 240, has: null }; L.left = 1e9; g.face.tell('It stays with you'); g.save(); }
  }
}
