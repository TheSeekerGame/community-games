// Pitch, from one root. Every note is 55.125 Hz times a whole number over a power of two:
// the eight natures are the odd harmonics 1 .. 15, folded into an octave (essence/tones.js).
// Any chord of them is a piece of one harmonic series, so whatever you become stays in tune
// with wherever you are. What can go wrong is only crowding, and rough() hears that.
import { RATIO, HARMONIC, N } from '../essence/tones.js';
import { Rng } from '../core/hash.js';

export const ROOT = 55.125;
export const tone = (t, oct = 0) => ROOT * RATIO[t] * 2 ** oct;
// the octave of a tone nearest to a pitch (Hz)
export function near(t, hz) { const f = ROOT * RATIO[t]; return f * 2 ** Math.round(Math.log2(hz / f)); }
// every octave of a tone inside a band
export function inBand(t, lo, hi) { const o = []; let f = ROOT * RATIO[t] / 4; while (f < lo * 0.999) f *= 2; for (; f <= hi * 1.001; f *= 2) o.push(f); return o; }
// where a tone sits by nature: as that harmonic of the root, or an octave under it
export const home = (t, down = 1) => ROOT * HARMONIC[t] / 2 ** down;
// how rough two soft tones are together, 0 .. 1 (Plomp and Levelt's curve as Sethares fits it, first partials only)
const pair = (x, y) => { const z = 0.24 * Math.abs(x - y) / (0.021 * Math.min(x, y) + 19); return 5.55 * (Math.exp(-3.51 * z) - Math.exp(-5.75 * z)); };
export const rough = (a, b) => Math.min(1, pair(a, b) + 0.35 * pair(a * 2, b) + 0.35 * pair(a, b * 2));
// quieter as it climbs, a little louder as it sinks: even to the ear
export const even = (f) => Math.min(1.25, Math.max(0.3, Math.pow(230 / f, f > 230 ? 0.55 : 0.15)));
// the same note seen from the other side: every interval turned over, up for down, round the root and its fifth.
// Those two change places, so the ground holds; a bright third comes back as a dark one. (as near to where it was as an octave allows)
const AXIS = ROOT * ROOT * 1.5; export const mirror = (f) => { const x = AXIS / f; return x * 2 ** Math.round(Math.log2(f / x)); };
export const db = (x) => Math.pow(10, x / 20);

// The hall answers some pitches more than others, as any real room does; but every note here is
// one of a few, so each is sent in by as much as makes them all come back alike. What the plate
// gives back for a long note, dB, by octave (110, 220, 441, 882) and tone; measured (audio-lab.js, hallGain).
const BACK = [[5, 4.9, 7.9, 5.4, 5, 4.4, 3.9, 6.7], [7.2, 4.6, 8.4, 6.3, 5.9, 8.5, 6.3, 2.4], [5.7, 4.8, 9.4, 5.5, 3.9, 4.3, 7, 3.1], [3.8, 5, 5, 5, 4.9, 5, 5, 5]];
export function intoHall(f) { const o = Math.floor(Math.log2(f / ROOT) + 0.001), row = BACK[o - 1]; if (!row) return 1; const x = f / ROOT / 2 ** o; let t = 0; for (let i = 1; i < N; i++) if (Math.abs(RATIO[i] - x) < Math.abs(RATIO[t] - x)) t = i; return Math.pow(10, (5 - row[t]) / 20); }

// a melody that belongs to a seed: a few steps on whatever scale it meets, and their lengths
export function themeOf(seed, n0 = 4, n1 = 6) {
  const r = new Rng(seed, 'theme'), n = r.int(n0, n1), steps = [0], beats = [];
  const up = r.chance(0.55) ? 1 : -1; let at = 0;
  for (let i = 1; i < n; i++) {
    const turn = i > n / 2 ? -up : up; let s = turn * r.pick([1, 1, 1, 2, 2, 3]); if (r.chance(0.22)) s = -Math.sign(s);
    if (Math.abs(at + s) > 5) s = -s; at += s; steps.push(s);
  }
  for (let i = 0; i < n; i++) beats.push(i === n - 1 ? r.pick([5, 7]) : r.pick([1.5, 2, 2, 3, 3, 5]));
  return { steps, beats };
}
// a scale: all the tones someone or somewhere has (over a threshold), in a band, rising
export function scaleOf(weights, lo, hi, least = 0.05) {
  const o = []; for (let t = 0; t < N; t++) if (weights[t] >= least) o.push(...inBand(t, lo, hi).map((f) => ({ f, t })));
  return o.sort((a, b) => a.f - b.f);
}
