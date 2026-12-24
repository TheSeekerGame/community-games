// What is kept between visits, in this browser: who you are, what you carry, where you were.
// The ledger (essence/ledger.js) keeps the story; this keeps the state, so loading is instant.
import { Self } from '../essence/self.js';
import { box, keep, drop } from '../core/keep.js';
const KEY = 'sieve.save.v3';                                  // v2 is from before there was anything to cut or make. It stays where it is, untouched
export function load() { try { const d = JSON.parse(box()?.getItem(KEY) || 'null'); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch { return null; } }
export const store = (o) => keep(KEY, o);
const OLD = new Set(['sieve.save.v2', 'sieve.ledger.v2']);
export const wipe = () => drop((k) => k.startsWith('sieve.') && !k.startsWith('sieve.settings') && !k.startsWith('sieve.guild') && !OLD.has(k));      // how loud and how large stays
export function selfFrom(d) { const s = new Self(); if (d && Array.isArray(d.chord) && d.chord.length === s.chord.length && d.chord.every(Number.isFinite)) { s.seed = d.seed; s.chord = d.chord.slice(); s.rings = Array.isArray(d.rings) ? d.rings : []; s.fork = d.fork || s.fork; s.heart = d.heart || s.heart; s.veils = d.veils || s.veils; if (Array.isArray(d.buttons)) s.buttons = d.buttons.filter((t) => t >= 0 && t < s.chord.length); if (d.dose && Array.isArray(d.dose.chord) && d.dose.left > 0) s.dose = d.dose; } return s; }
export const selfTo = (s) => ({ seed: s.seed, chord: s.chord, rings: s.rings, fork: s.fork, heart: s.heart, veils: s.veils, buttons: s.buttons || [], dose: s.dose || null });
