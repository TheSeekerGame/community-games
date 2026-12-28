// The analyser's rules: what has been understood, what could come of it, and making it. Pure: no screen, no game.
//
//   const C = new Craft(saved)     what is kept: C.save() -> { gear, ideas, known, rack }
//   C.meet(item)      a material held for the first time -> [plan ids that came to mind], often none
//   C.scanned(role)   a creature scanned -> the same       C.gear[id] -> { id, parts, stats, seed, name }       C.stat('cutter', 'band')
//   C.shapes(items)   what the analyser shows, in order: [{ plan, fresh, slots: [{ slot, needs, n, fits: [items that would do], best: item | null, have, full }], ready, better }]
//   C.preview(plan, picks) -> stats     picks: { slotId: item }      C.make(plan, picks) -> { gear, was, used: [{ item, n }] } | null, and takes the matter out of the items
//   C.sign(items)     what the small sign at the edge of sight is about, or null      C.left(items, plan)   the analyser was closed
//   C.wants(items)    the shape that is nearest to being made: for the analyser itself -> one of shapes() | null
import { PLANS, GEAR0 } from './plans.js';
import { PROPS, propsOf } from './matter.js';
import { upOf } from './refine.js';
import { levelOf, lifted, priceOf, fill, canLevel, FROM } from './grades.js';
import { hash2, hashStr } from '../core/hash.js';

// (any: a place that takes everything, best what is most of one thing)
export const fits = (slot, item) => { if (!item || item.kind === 'water' || item.kind === 'brew' || slot.not?.includes(item.kind)) return false; const p = propsOf(item); return Object.entries(slot.needs).every(([k, v]) => p[k] >= v); };
const goodFor = (slot, item) => { const p = propsOf(item); if (slot.any) return Math.max(...PROPS.map((k) => p[k])) * 10; return Object.keys(slot.needs).reduce((s, k) => s + p[k] * 10, 0) + PROPS.reduce((s, k) => s + p[k], 0); };
export class Craft {
  constructor(d = null) {
    this.gear = { ...JSON.parse(JSON.stringify(GEAR0)), ...(d?.gear || {}) }; this.ideas = Array.isArray(d?.ideas) ? d.ideas.filter((k) => PLANS[k]) : Object.keys(PLANS).filter((k) => PLANS[k].idea === 'start'); this.known = d?.known || {}; this.levels = d?.levels || {}; this.cores = d?.cores || {}; this._full = new Map(); this.rack = Array.isArray(d?.rack) ? d.rack : []; this.seen = new Set(d?.seen || []); this.goal = PLANS[d?.goal] ? d.goal : null; this.passed = new Set(); this.up = null; this.track = d?.track || null;      // track: the material one looks for (ui/materials.js)
    this._think((i) => i?.made && this.gear[i.made]?.parts.length > 0);      // a journey begun before some of these were there
  }
  save() { return { gear: this.gear, ideas: this.ideas, known: this.known, rack: this.rack, seen: [...this.seen], goal: this.goal, track: this.track, levels: this.levels, cores: this.cores }; }
  // what it is made of, and the levels it has on top of that (craft/grades.js): those are never lost, whatever it is made of anew
  stat(id, k, no = 0) { return this.full(id)?.[k] ?? no; }
  full(id) { const s = this.gear[id]?.stats, e = this.levels[id] || 0, k = this.cores[id] || 0; if (!s || (!e && !k)) return s; const c = this._full.get(id); if (c && c.s === s && c.e === e && c.k === k) return c.o; const o = lifted(id, s, e, k); this._full.set(id, { s, e, k, o }); return o; }
  level(id) { return levelOf(this, id); }
  price(id) { const n = this.level(id) + 1; return n >= FROM ? priceOf(id, n) : null; }
  raise(id, items) { const n = this.level(id) + 1, p = this.price(id), F = p && fill(p, items); if (!F || !canLevel(id) || !F.every((q) => q.full)) return null; const was = this.full(id); for (const q of F) for (const [x, m] of q.picks) x.count = (x.count || 1) - m; this.levels[id] = n - 4; return { level: n, was, now: this.full(id) }; }
  has(id) { return !!this.gear[id]; }
  get basic() { return !this.gear.cutter?.parts?.length; }      // still the cutter one set out with: the first thing to do something about
  _think(test) { const out = []; for (const p of Object.values(PLANS)) if (!this.ideas.includes(p.id) && test(p.idea)) { this.ideas.push(p.id); out.push(p.id); } return out; }
  meet(item) { const id = item.species ?? item.seed, p = propsOf(item); if (this.known[id]) return []; this.known[id] = { kind: item.kind, props: p, name: item.name || '', tint: item.tint || null, ...(item.find ? { find: true } : {}), ...(item.refined ? { refined: item.refined, plain: item.plain, of: item.of, up: upOf(item), root: item.root } : {}) }; return this._think((i) => i?.prop && p[i.prop] >= i.least); }
  scanned(role) { return this._think((i) => i?.scan === role); }
  shapes(items) {
    const L = this.ideas.map((id) => {
      const plan = PLANS[id], used = new Map(), slots = plan.slots.map((slot) => { const F = items.filter((x) => fits(slot, x)).sort((a, b) => goodFor(slot, b) - goodFor(slot, a)), left = (x) => (x.count || 1) - (used.get(x) || 0), best = F.find((x) => left(x) >= slot.n) || F.reduce((a, x) => (!a || left(x) > left(a) ? x : a), null), have = best ? Math.max(0, Math.min(slot.n, left(best))) : 0; if (best) used.set(best, (used.get(best) || 0) + have); return { slot: slot.id, needs: slot.needs, n: slot.n, fits: F, best, have, full: have >= slot.n }; });
      const ready = slots.every((s) => s.full), picks = Object.fromEntries(slots.map((s) => [s.slot, s.best])), now = this.full(id), then = ready ? this.preview(id, picks) : null, better = !now ? true : ready ? Object.keys(then).some((k) => k !== 'good' && then[k] > now[k] + 1e-6) : false; return { plan: id, fresh: !this.seen.has(id), slots, ready, better, owned: !!this.gear[id] };
    });
    const at = (s) => (s.plan === 'cutter' && this.basic ? -9 : 0) + (s.ready && s.better ? 0 : s.ready ? 3 : 1) + (s.owned && !s.ready ? 0.5 : 0) - s.slots.reduce((a, q) => a + q.have / q.n, 0) / s.slots.length * 0.9; return L.sort((a, b) => at(a) - at(b));
  }
  parts(id, picks) { return PLANS[id].slots.map((s) => { const x = picks[s.id]; return { slot: s.id, kind: x.kind, species: x.species ?? x.seed, name: x.name || '', props: propsOf(x), tint: x.tint || null, n: s.n, ...(upOf(x) ? { up: upOf(x) } : {}) }; }); }
  preview(id, picks) { return lifted(id, PLANS[id].does(this.parts(id, picks)), this.levels[id], this.cores[id]); }
  can(id, picks) { const need = new Map(); for (const s of PLANS[id].slots) { const x = picks?.[s.id]; if (!x || !fits(s, x)) return false; need.set(x, (need.get(x) || 0) + s.n); } return [...need].every(([x, n]) => (x.count || 1) >= n); }
  make(id, picks, items) {
    if (!this.can(id, picks)) return null; const parts = this.parts(id, picks), gear = { id, parts, stats: PLANS[id].does(parts), seed: parts.reduce((h, p) => hash2(h, p.species), hashStr(id)) }, was = this.gear[id] || null, used = []; if (this.goal === id) this.goal = null;
    for (const s of PLANS[id].slots) { const x = picks[s.id]; x.count = (x.count || 1) - s.n; used.push({ item: x, n: s.n }); } if (items) for (let i = items.length - 1; i >= 0; i--) if ((items[i].count ?? 1) <= 0) items.splice(i, 1);
    if (was?.parts?.length) this.rack.push(was); this.gear[id] = gear; this.seen.add(id); const ideas = this._think((i) => i?.made === id); return { gear, was, used, ideas };
  }
  // what the sign at the edge of sight is about: something that can be made now, or the shape one looked at last in the analyser. Nothing
  // else, so it never changes by itself into something nobody asked for. What was ready and left unmade is not pointed at again
  sign(items) {
    const L = this.shapes(items), R = L.filter((s) => s.ready && s.better); for (const p of this.passed) if (!R.some((s) => s.plan === p)) this.passed.delete(p); const N = R.filter((s) => s.plan === this.goal || !this.passed.has(s.plan)), s = N.find((x) => x.plan === this.goal) || N.find((x) => x.plan === this.up) || N[0] || L.find((x) => x.plan === this.goal && !x.ready) || null; this.up = s?.plan || null; return s;
  }
  left(items, plan) { if (PLANS[plan]) this.goal = plan; for (const s of this.shapes(items)) if (s.ready) this.passed.add(s.plan); }          // the analyser was closed with this one open
  wants(items) { return this.shapes(items).find((s) => !(s.owned && s.ready && !s.better)) || null; }
}
