// An older journey (save v3, up to 2026-12-30: gear made of matter with levels on it, refined matter, shots) made into one of now. Pure: it works on a copy, and what it cannot read it leaves as it is.
//   convert(old) -> new save      no tool comes back weaker: every number that was better stays (craft.floor), no heap gets smaller. Weapons start anew with a bare sword: their parts are won from beasts (the user's choice, 2026-12-30)
import { GOODS, JOIN } from './goods.js';
import { fresh } from './weapon.js';
import { all } from './potion.js';
import { scrapItem } from './scrap.js';
import { beastItem, partItem } from '../beasts/matter.js';

const GROW = { cutter: { speed: 0.12, gain: 0.08 }, plating: { life: 0.16, guard: 0.09 }, rod: { far: 0.05, lure: 0.08 }, lamp: { light: 0.09 }, scanner: { far: 0.12, quick: 0.06 }, boots: { leap: 0.03, pace: 0.02 }, wing: { glide: 0.05 }, bike: { speed: 0.045, leap: 0.05 }, scooter: { swim: 0.07 }, drive: { speed: 0.12 }, jets: { jet: 0.05 }, glove: { pick: 0.1 }, radar: { range: 0.15 }, cooker: { long: 0.05, rich: 0.03 }, builder: { reach: 0.06 }, pocket: { quick: 0.12 } };      // what a level above 4 added
const WANT = { hard: 'metal', light: 'plant', springy: 'wood', live: 'enemy', clear: 'crystal' };
const L = (x) => (Array.isArray(x) ? x : []), O = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), num = (x, no = 0) => (Number.isFinite(x) ? x : no), each = (o, f) => { if (o && typeof o === 'object') { if (!Array.isArray(o)) f(o); for (const k in o) each(o[k], f); } };
const levelOf = (C, id) => { const e = num(O(C.levels)[id]), G = C.gear[id], P = L(G?.parts); return e > 0 ? 4 + e : !P.length ? 1 : id === 'cutter' ? num(O(G.stats).band, 1) : Math.max(1, Math.min(4, Math.max(...Object.values(O(P[0]?.props)).map((v) => num(v)), 2) - 1)); };
const lifted = (C, id) => { const e = num(O(C.levels)[id]), o = {}; for (const [k, v] of Object.entries(O(C.gear[id].stats))) if (Number.isFinite(v)) o[k] = v * (1 + (GROW[id]?.[k] || 0) * e); if (o.guard) o.guard = Math.min(0.6, o.guard); return o; };

export function convert(old) {
  if (!old || old.craft?.v === 2) return old; const d = JSON.parse(JSON.stringify(old)), C = { ...O(d.craft), gear: Object.fromEntries(Object.entries(O(O(d.craft).gear)).filter(([, G]) => G === O(G))) }, F = O(d.fight), known = d.known = O(d.known), bag = d.satchel = L(d.satchel), extra = [];
  // ---- matter: what was refined goes by its plain name, and what refining had eaten comes back
  const back = (o) => { const n = Math.round(num(o.count, 1) * (1.5 ** o.refined - 1)), id = o.root; if (!(n > 0) || id === undefined || !o.props) return; const x = { ...o, uid: id, seed: id, species: id, count: n, props: { ...o.props } }; for (const [p, k] of Object.entries(O(o.up))) if (p in x.props) x.props[p] = Math.max(0, x.props[p] - k); extra.push(x); };
  const things = [bag, L(d.shelf)], plots = Object.values(O(d.worlds)).flatMap((w) => L(w?.built));
  for (const b of plots) {
    const P = L(b?.p).filter((p) => p && typeof p === 'object'), refiner = (n) => P.some((p) => p.t === 'refiner' && p.n === n);
    for (const p of P) if (p.t === 'box') things.push(L(p.s?.L)); else if (p.t === 'refiner' && p.s) { extra.push(...L(p.s.L), ...(p.s.out ? [p.s.out] : [])); delete p.s; } else if (p.t === 'belt' && refiner(p.b) && p.s) { extra.push(...L(p.s.on).map((o) => o?.it).filter(Boolean)); delete p.s; }      // the refiner takes metal now: what it held comes to the bag
  }
  for (const it of [...things.flat(), ...extra]) if (it?.refined > 0) back(it);
  // ---- gear: a mark by its level, a higher one where the old thing had all of that already
  const marks = {}, floor = {}, tints = {}; for (const id in C.gear) {
    const G = C.gear[id], J = JOIN[id] || id, good = GOODS[J], made = L(G.parts).length > 0; if (id === 'refinery' && made) extra.push(scrapItem('hard', 20)); if (!good) continue;
    const s = lifted(C, id), n = levelOf(C, id), has = (k) => Object.entries(k.stats).every(([x, v]) => (x in s ? s[x] >= v : J !== id)); let m = id === 'cutter' ? n : made ? good.own + Math.ceil(n / 4) : good.own; while (J === id && id !== 'cutter' && good.marks[m] && has(good.marks[m])) m++; m = Math.min(good.top, m); marks[J] = Math.max(marks[J] || 0, m);
    if (made) { const f = (floor[J] ||= {}); for (const k in s) if (k !== 'band') f[k] = Math.max(f[k] || 0, s[k]); const t = L(G.parts).find((p) => Array.isArray(p?.tint)); if (t && J === id) tints[J] = [t.tint]; }
  }
  for (const J in floor) { const s = GOODS[J].marks[marks[J] - 1].stats; for (const k in floor[J]) if (floor[J][k] <= (s[k] ?? -1)) delete floor[J][k]; }
  // ---- shots: those one had too many of are parts
  for (const x of L(F.shots)) if (x && typeof x === 'object' && x.n > 1) extra.push(['fire', 'ice', 'shock', 'acid'].includes(x.element) ? partItem(x.element, x.n - 1) : beastItem('plated', false, x.n - 1));
  const cores = Object.values(O(C.cores)).filter(Boolean).length; if (cores) known.cores = num(known.cores) + cores;
  // ---- the rest. What an old machine asked for by a property is a heap now, as many of it
  for (const w of Object.values(O(d.worlds))) for (const a of Object.values(O(w?.asks))) if (a && WANT[a.p] && !a.h) { a.h = WANT[a.p]; delete a.p; delete a.v; }
  for (const it of extra) { const k = it.species ?? it.seed, was = bag.find((x) => x?.kind === it.kind && (x.species ?? x.seed) === k), n = num(it.count, 1), P = d.trip?.pack, id = `${it.kind} ${k}`; if (was) was.count = num(was.count, 1) + n; else bag.push({ ...it, count: n }); if (P && typeof P === 'object') P[id] = num(P[id]) + n; }      // (none of it is lost with what one carries)
  each(d, (o) => { if (!(o.refined > 0)) return; o.name = o.plain || String(o.name || '').replace(/ \+\d+$/, ''); for (const k of ['refined', 'plain', 'of', 'up', 'gave']) delete o[k]; });
  const mixes = {}, M = Object.entries(all()); for (const k in known) if (/^p_/.test(k)) { const q = M.find(([, id]) => id === k.slice(2)); if (q) mixes[q[0]] = 1; } if (d.trip && Array.isArray(d.trip.won)) d.trip.won = d.trip.won.filter((x) => x?.kind !== 'shot');
  d.craft = { v: 2, marks, floor, tints, known: O(O(d.craft).known), parcel: [], mixes, arms: fresh(), potions: O(old.craft).potions }; d.fight = { forms: L(F.forms), laid: F.laid, met: O(F.met), kills: num(F.kills) }; return d;
}
