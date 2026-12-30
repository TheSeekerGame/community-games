// An older journey (save v3, up to 2026-12-30: gear made of matter with levels on it, refined matter, shots) made into one of now. Pure: it works on a copy, and what it cannot read it leaves as it is.
//   convert(old) -> new save      nobody comes back weaker: every number that was better stays (craft.floor), a weapon grows until it is as strong as it was, no heap gets smaller
//   craft.came = { weapons: [{ kind, was: level, now: upgrades }], cards: how many one can use, tools: how many }      for the page that shows it once. Whoever has shown it sets it to null
import { GOODS, JOIN } from './goods.js';
import { bare, lit, offer, apply, card, total, fresh, KINDS } from './weapon.js';
import { all } from './potion.js';
import { scrapItem } from './scrap.js';
import { beastItem, partItem, hideFor } from '../beasts/matter.js';
import { best } from '../fight/hides.js';

const GROW = { cutter: { speed: 0.12, gain: 0.08 }, plating: { life: 0.16, guard: 0.09 }, rod: { far: 0.05, lure: 0.08 }, lamp: { light: 0.09 }, scanner: { far: 0.12, quick: 0.06 }, boots: { leap: 0.03, pace: 0.02 }, wing: { glide: 0.05 }, bike: { speed: 0.045, leap: 0.05 }, scooter: { swim: 0.07 }, drive: { speed: 0.12 }, jets: { jet: 0.05 }, glove: { pick: 0.1 }, radar: { range: 0.15 }, cooker: { long: 0.05, rich: 0.03 }, builder: { reach: 0.06 }, pocket: { quick: 0.12 } };      // what a level above 4 added
const EDGE = { blade: 1, lance: 1.32, maul: 1.9 }, SHOTS = 1.3, CORE = 1.5;
const CARD = { quill: 'needle', disc: 'disc', wave: 'wave', nova: 'ring', mine: 'mine', bolt: 'bolt', beam: 'bolt', orb: 'ball', moons: 'orbit', brood: 'seek', burr: 'ricochet', spit: 'pool', scythe: 'throw', rain: 'rain', boulder: 'rain', gust: 'push', shard: 'split', swarm: 'split', lance: 'needle', twin: 'repeat', echoing: 'repeat', swift: 'quick', great: 'big', seeking: 'seek', splitting: 'split', hungry: 'drain', bursting: 'burst', lasting: 'pool', heavy: 'hold' };
const WANT = { hard: 'metal', light: 'plant', springy: 'wood', live: 'enemy', clear: 'crystal' };
const L = (x) => (Array.isArray(x) ? x : []), O = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), num = (x, no = 0) => (Number.isFinite(x) ? x : no), each = (o, f) => { if (o && typeof o === 'object') { if (!Array.isArray(o)) f(o); for (const k in o) each(o[k], f); } };
const levelOf = (C, id) => { const e = num(O(C.levels)[id]), G = C.gear[id], P = L(G?.parts); return e > 0 ? 4 + e : !P.length ? 1 : id === 'cutter' ? num(O(G.stats).band, 1) : Math.max(1, Math.min(4, Math.max(...Object.values(O(P[0]?.props)).map((v) => num(v)), 2) - 1)); };
const lifted = (C, id) => { const e = num(O(C.levels)[id]), o = {}; for (const [k, v] of Object.entries(O(C.gear[id].stats))) if (Number.isFinite(v)) o[k] = v * (1 + (GROW[id]?.[k] || 0) * e); if (o.guard) o.guard = Math.min(0.6, o.guard); return o; };

// as many upgrades as it takes to be as strong as before, each one of the three that are really offered: what one had already, then what is good against the same bodies. Past the last one the parts get stronger
function regrow(S, kind, s, had, mat) {
  let w = bare(kind), at; while (total(w) < s && (at = lit(w))) { const three = offer(w, at); w = apply(w, at, three.find((c) => had.has(c)) || three.find((c) => card(c).mat === mat) || three[0]); }
  S.weapons[kind] = w; S.paid[kind] = w.steps; for (const p of w.parts) S.known[p.card] = 1; S.free += w.steps; const R = S.ranks[kind]; for (let i = 0; total(w, S) < s && i < 900; i++) { const p = w.parts[i % w.parts.length]; R[p.id] = (R[p.id] || 0) + 1; } return w.steps;
}

export function convert(old) {
  if (!old || old.craft?.v === 2) return old; const d = JSON.parse(JSON.stringify(old)), C = { ...O(d.craft), gear: Object.fromEntries(Object.entries(O(O(d.craft).gear)).filter(([, G]) => G === O(G))) }, F = O(d.fight), known = d.known = O(d.known), bag = d.satchel = L(d.satchel), extra = [], S = fresh(), came = { weapons: [], cards: 0, tools: 0 };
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
  came.tools = Object.keys(floor).length;
  for (const J in floor) { const s = GOODS[J].marks[marks[J] - 1].stats; for (const k in floor[J]) if (floor[J][k] <= (s[k] ?? -1)) delete floor[J][k]; }
  // ---- shots: each is a card one can use from now on, those one had too many of are parts
  const had = new Set(), learn = (x) => { if (!x || typeof x !== 'object') return; for (const c of [CARD[x.base], ...L(x.traits).map((t) => CARD[t]), x.element]) if (c && card(c)) had.add(c); learn(x.child); }, shots = L(F.shots).filter((x) => x && typeof x === 'object'), worn = L(F.slots).some(Boolean);
  for (const x of shots) { learn(x); if (x.n > 1) extra.push(['fire', 'ice', 'shock', 'acid'].includes(x.element) ? partItem(x.element, x.n - 1) : beastItem('plated', false, x.n - 1)); } for (const c of had) S.known[c] = 1;
  // ---- weapons
  const own = KINDS.filter((k) => L(C.gear[k]?.parts).length && num(O(C.gear[k].stats).edge) > 0); for (const k of own.length ? own : worn ? ['blade'] : []) {
    const G = C.gear[k], e = num(O(C.levels)[k]), P = O(L(G?.parts).find((p) => p?.slot === 'edge')?.props), s = (G ? G.stats.edge / EDGE[k] * 1.24 ** e * (O(C.cores)[k] ? CORE : 1) : 1) * (worn ? SHOTS : 1), now = regrow(S, k, s, had, hideFor(best({ hard: 0, light: 0, springy: 0, live: 0, clear: 0, ...P }))); if (G) came.weapons.push({ kind: k, was: levelOf(C, k), now });
  }
  S.on = own.includes(F.held) ? F.held : own[own.length - 1] || 'blade'; came.cards = Object.keys(S.known).length; const cores = Object.values(O(C.cores)).filter(Boolean).length; if (cores) known.cores = num(known.cores) + cores;
  // ---- the rest. What an old machine asked for by a property is a heap now, as many of it
  for (const w of Object.values(O(d.worlds))) for (const a of Object.values(O(w?.asks))) if (a && WANT[a.p] && !a.h) { a.h = WANT[a.p]; delete a.p; delete a.v; }
  for (const it of extra) { const k = it.species ?? it.seed, was = bag.find((x) => x?.kind === it.kind && (x.species ?? x.seed) === k), n = num(it.count, 1), P = d.trip?.pack, id = `${it.kind} ${k}`; if (was) was.count = num(was.count, 1) + n; else bag.push({ ...it, count: n }); if (P && typeof P === 'object') P[id] = num(P[id]) + n; }      // (none of it is lost with what one carries)
  each(d, (o) => { if (!(o.refined > 0)) return; o.name = o.plain || String(o.name || '').replace(/ \+\d+$/, ''); for (const k of ['refined', 'plain', 'of', 'up', 'gave']) delete o[k]; });
  const mixes = {}, M = Object.entries(all()); for (const k in known) if (/^p_/.test(k)) { const q = M.find(([, id]) => id === k.slice(2)); if (q) mixes[q[0]] = 1; } if (d.trip && Array.isArray(d.trip.won)) d.trip.won = d.trip.won.filter((x) => x?.kind !== 'shot');
  d.craft = { v: 2, marks, floor, tints, known: O(O(d.craft).known), parcel: [], pin: null, mixes, arms: S, potions: O(old.craft).potions, came: came.weapons.length || came.tools || shots.length ? came : null }; d.fight = { forms: L(F.forms), laid: F.laid, met: O(F.met), kills: num(F.kills) }; return d;
}
