// What is kept between visits, in this browser: who you are, what you carry, where you were.
// The ledger (essence/ledger.js) keeps the story; this keeps the state, so loading is instant.
import { Self } from '../essence/self.js';
import { convert } from '../craft/convert.js';
import { box, keep, drop } from '../core/keep.js';
import { KEPT, SEEN, PINS, GEN, keyOf } from '../universe/types.js';
import { START } from './home-sun.js';
import { chain, factor, sunOf } from '../core/numbers.js';
const KEY = 'sieve.save.v4', LAST = 'sieve.save.v3';          // v3 is from when gear was made and shots were carried: it is made into one of now while there is no newer one, and stays where it is. v2, from before there was anything to cut or make, too
const read = (k) => { try { const d = JSON.parse(box()?.getItem(k) || 'null'); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch { return null; } };
export const load = () => read(KEY) || convert(read(LAST));
// no room for both: the last one makes way, but only for a new one that can be read again
export function store(o) { if (keep(KEY, o)) return true; const b = box(), was = b?.getItem(LAST); if (!was) return false; try { b.removeItem(LAST); if (keep(KEY, o) && read(KEY)) return true; } catch { /* as below */ } try { b.setItem(LAST, was); } catch { /* there was room for it a moment ago */ } return false; }
const OLD = new Set(['sieve.save.v2', 'sieve.ledger.v2']);
export const wipe = () => drop((k) => k.startsWith('sieve.') && !k.startsWith('sieve.settings') && !k.startsWith('sieve.guild') && !OLD.has(k));      // how loud and how large stays
// The worlds of a save, each under a key of its own, and by which rules each of them is made (universe/types.js). d: the save or null, events: the ledger
export function worldsOf(d, events = []) {
  KEPT.clear(); SEEN.clear(); PINS.clear(); GEN.home = d ? d.home ?? 0 : GEN.now; const out = rekey(d?.worlds || {}, events), [here, gen] = d?.body ? [keyAt(d.body), d.bodyGen ?? 0] : [];      // a save from before there was `home` keeps the first planet it began on
  // what one has landed on, or a buried case has named, stays what it was for good
  for (const k in out) if (bound(out[k])) { PINS.set(k, out[k].gen ?? 0); if (!out[k].land) KEPT.add(k); }
  for (const k in out) if ((out[k].land || 0) < 2) SEEN.add(k);
  // and where the ship hangs, perhaps low over the ground, it stays so for as long as one is about
  if (here && !PINS.has(here)) { PINS.set(here, gen); const m = out[here] || d.worlds?.[here.split('.').slice(0, 2).join('.')]; if (!gen && m && !m.land) KEPT.add(here); if (m && (m.land || 0) < 2) SEEN.add(here); }
  // A world only seen from space promised nothing: it is like any other, and what was seen there from the air lies elsewhere by the new rules
  for (const k in out) if (!PINS.has(k) && !(out[k].sun === START && !GEN.home) && (out[k].was || 0) !== GEN.now) { for (const q of ['found', 'back', 'caves']) delete out[k][q]; out[k].was = GEN.now; }
  return out;
}
const bound = (m) => !!(m.visits || m.told || m.taken?.length || m.built?.length || m.planted?.length || m.opened?.length);
// Entries used to be found without their sun, so two suns whose planets have the same number shared one. It goes to the sun it names. If one has landed at the other
// as well (the ledger knows), that one gets a copy: which of the two a thing lay on cannot be told any more, so nothing is lost, and from now on they are two
function rekey(worlds, events) {
  const out = {}, two = new Map(); for (const old of [false, true]) for (const [k, m] of Object.entries(worlds)) {
    const q = k.split('.').map(Number); if (!m || typeof m !== 'object' || q.length < 3 !== old) continue; m.n ??= q[0]; m.moonOf ??= q[1] || 0; m.sun ||= q[2] || sunOf(m.moonOf || m.n); out[keyOf(m.n, m.moonOf, m.sun)] ??= m; if (old && m.visits) two.set(k, m); }
  const landed = new Map(); if (two.size) for (const e of events) { const m = e.type === 'land' && two.get(`${e.n}.${e.moonOf || 0}`); if (!m || !e.sun || e.sun === m.sun) continue; const k = keyOf(e.n, e.moonOf, e.sun), c = landed.get(k); if (c) c.visits++; else if (!out[k]) landed.set(k, (out[k] = { ...structuredClone(m), sun: e.sun, visits: 1, first: e.t || m.first })); }
  return out;
}
// where the ship is, as system.js names it: sun/slot or sun/slot/moon
export function keyAt(id) { const [p, slot, i] = String(id).split('/').map(Number), n = chain(p)[slot + 1]; if (!n) return null; if (i === undefined) return keyOf(n, 0, p); const q = factor(n).filter((x) => x[0] > 2).slice(-3)[i]; return q ? keyOf(q[0], n, p) : null; }
export function selfFrom(d) { const s = new Self(); if (d && Array.isArray(d.chord) && d.chord.length === s.chord.length && d.chord.every(Number.isFinite)) { s.seed = d.seed; s.chord = d.chord.slice(); s.rings = Array.isArray(d.rings) ? d.rings : []; s.fork = d.fork || s.fork; s.heart = d.heart || s.heart; s.veils = d.veils || s.veils; if (Array.isArray(d.buttons)) s.buttons = d.buttons.filter((t) => t >= 0 && t < s.chord.length); if (d.dose && Array.isArray(d.dose.chord) && d.dose.left > 0) s.dose = d.dose; } return s; }
export const selfTo = (s) => ({ seed: s.seed, chord: s.chord, rings: s.rings, fork: s.fork, heart: s.heart, veils: s.veils, buttons: s.buttons || [], dose: s.dose || null });
