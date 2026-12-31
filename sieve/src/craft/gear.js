// What one owns: a mark for every good (craft/goods.js), the weapons as they have grown (craft/weapon.js), the potions one knows. Pure: no screen, no game.
//   const C = new Craft(saved)      C.save()      C.marks { id: mark }      C.arms: the store of craft/trio.js      C.known { species: { kind, name .. } }: had in hand, and animals scanned      C.parcel [{ id, mark }] ordered, not yet come down
//   C.stat(id, key, no) the better of the mark's number and C.floor, what an older save had      C.has(id) C.level(id) C.basic: still the cutter one set out with
//   C.next(id) -> what comes next (goods.js), or null      C.open() -> ids the shop shows      C.order(ids, items, { id: [r, g, b] }) -> bool: pays for all of them out of items, or for none. A colour that was not chosen is that of the material there is most of
//   C.body: what the armor one wears comes to: life, leap, pace, pick, gifts
//   C.gear[id] -> { id, mark, tints }      what the models are drawn from
import { GOODS, JOIN, next, open } from './goods.js';
import { have, bill, pay } from './heaps.js';
import { propsOf } from './matter.js';
import { fresh, levelOf, lift, part } from './trio.js';
import { body, old } from './armor.js';

export class Craft {
  constructor(d = null) { if (d?.v !== 2) d = {}; const o = (k) => d[k] || {}; this.marks = Object.fromEntries(Object.entries(GOODS).filter(([id, G]) => (o('marks')[id] ?? G.own) > 0).map(([id, G]) => [id, Math.min(G.top, o('marks')[id] ?? G.own)])); this.floor = o('floor'); this.tints = o('tints'); this.known = o('known'); this.mixes = o('mixes'); this.parcel = (d.parcel || []).filter((e) => GOODS[e.id]); this.arms = lift(d.arms) || fresh(); if (!d.arms?.gear) for (const [at, m] of old(d.marks)) { const A = this.arms, k = String(A.next); this.arms = { ...A, next: A.next + 1, gear: { ...A.gear, [k]: { at, m, p: null } }, wears: { ...A.wears, [at]: k } }; }      /* armor was once bought in the shop */ this._gear(); }
  save() { return { v: 2, marks: this.marks, floor: this.floor, tints: this.tints, known: this.known, parcel: this.parcel, mixes: this.mixes, arms: this.arms }; }
  _gear() { this.gear = Object.fromEntries(Object.keys(this.marks).map((id) => [id, { id, mark: this.marks[id], tints: this.tints[id] || null, parts: [] }])); }
  // what the armor one wears comes to (craft/armor.js)
  get body() { const A = this.arms; if (this.bOf !== A) { this.bOf = A; this.b_ = body(A, (id) => levelOf(A, id), (id) => part(id)?.glow); } return this.b_; }
  level(id) { return this.marks[JOIN[id] || id] || 0; }
  has(id) { return this.level(id) > 0; }
  stat(id, k, no = 0) { const J = JOIN[id] || id, v = GOODS[J]?.marks[this.level(J) - 1]?.stats[k], f = this.floor[J]?.[k]; return v === undefined ? f ?? no : f === undefined ? v : Math.max(v, f); }
  get basic() { return this.marks.cutter < 2; }
  next(id) { return next(id, this.marks); }
  open() { return open(this.marks); }
  // two marks of one good at once are two entries of the same id
  order(ids, items, tints = {}) { const M = { ...this.marks }, L = [], T = {}; for (const id of ids) { const k = GOODS[id] && next(id, M); if (!k) return false; M[id] = k.mark; L.push(...k.price); } const sum = {}; for (const [h, n] of L) sum[h] = (sum[h] || 0) + n; for (const id of new Set(ids)) if (tints[id]) T[id] = [tints[id]]; else { const x = items.filter((y) => y.tint && have([y], next(id, this.marks).price[0][0])).sort((a, b) => (b.count || 1) - (a.count || 1))[0]; if (x) T[id] = [x.tint]; } if (!pay(items, bill(Object.entries(sum)))) return false; for (const id of ids) this.parcel.push({ id, mark: M[id] }); this.marks = M; Object.assign(this.tints, T); this._gear(); return true; }
  // held for the first time -> true
  meet(it) { const id = it.species ?? it.seed; if (this.known[id]) return false; this.known[id] = { kind: it.kind, props: propsOf(it), name: it.name || '', tint: it.tint || null, ...(it.find ? { find: true } : {}) }; return true; }
}
