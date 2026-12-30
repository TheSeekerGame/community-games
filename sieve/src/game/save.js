// What is kept between visits, in this browser: who you are, what you carry, where you were.
// The ledger (essence/ledger.js) keeps the story; this keeps the state, so loading is instant.
import { Self } from '../essence/self.js';
import { convert } from '../craft/convert.js';
import { box, keep, drop } from '../core/keep.js';
const KEY = 'sieve.save.v4', LAST = 'sieve.save.v3';          // v3 is from when gear was made and shots were carried: it is made into one of now while there is no newer one, and stays where it is. v2, from before there was anything to cut or make, too
const read = (k) => { try { const d = JSON.parse(box()?.getItem(k) || 'null'); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch { return null; } };
export const load = () => read(KEY) || convert(read(LAST));
// no room for both: the last one makes way, but only for a new one that can be read again
export function store(o) { if (keep(KEY, o)) return true; const b = box(), was = b?.getItem(LAST); if (!was) return false; try { b.removeItem(LAST); if (keep(KEY, o) && read(KEY)) return true; } catch { /* as below */ } try { b.setItem(LAST, was); } catch { /* there was room for it a moment ago */ } return false; }
const OLD = new Set(['sieve.save.v2', 'sieve.ledger.v2']);
export const wipe = () => drop((k) => k.startsWith('sieve.') && !k.startsWith('sieve.settings') && !k.startsWith('sieve.guild') && !OLD.has(k));      // how loud and how large stays
export function selfFrom(d) { const s = new Self(); if (d && Array.isArray(d.chord) && d.chord.length === s.chord.length && d.chord.every(Number.isFinite)) { s.seed = d.seed; s.chord = d.chord.slice(); s.rings = Array.isArray(d.rings) ? d.rings : []; s.fork = d.fork || s.fork; s.heart = d.heart || s.heart; s.veils = d.veils || s.veils; if (Array.isArray(d.buttons)) s.buttons = d.buttons.filter((t) => t >= 0 && t < s.chord.length); if (d.dose && Array.isArray(d.dose.chord) && d.dose.left > 0) s.dose = d.dose; } return s; }
export const selfTo = (s) => ({ seed: s.seed, chord: s.chord, rings: s.rings, fork: s.fork, heart: s.heart, veils: s.veils, buttons: s.buttons || [], dose: s.dose || null });
