// What can still be used of what others left: lying about a few of the small places, one in eight (ruins/scrap.js draws it). Pure. Each piece is very much of one
// thing, more than most of what grows or lies about, so that one piece goes a long way in refining. The same everywhere, so it heaps up.
//   SCRAP[prop] -> { name, props, tint }     scrapItem(prop, n, from) -> item     heapsOf(site) -> [{ id, prop, n, a (radians), d (0..1) }]
import { hash3, hashStr, Rng } from '../core/hash.js';

export const SCRAP = {
  hard: { name: 'Old Metal', props: { hard: 5, light: 1, springy: 0, live: 0, clear: 0 }, tint: [0.2, 0.24, 0.3], tone: 0 },
  light: { name: 'Thin Metal', props: { hard: 0, light: 5, springy: 1, live: 0, clear: 1 }, tint: [0.62, 0.58, 0.46], tone: 4 },
  springy: { name: 'Old Spring', props: { hard: 2, light: 1, springy: 5, live: 0, clear: 0 }, tint: [0.2, 0.42, 0.3], tone: 6 },
  live: { name: 'Old Battery', props: { hard: 1, light: 0, springy: 0, live: 5, clear: 0 }, tint: [0.85, 0.42, 0.12], tone: 7 },
  clear: { name: 'Old Glass', props: { hard: 2, light: 1, springy: 0, live: 0, clear: 5 }, tint: [0.25, 0.6, 0.72], tone: 5 },
};
const KEYS = Object.keys(SCRAP);
export function scrapItem(prop, n = 1, from = null) { const s = SCRAP[prop], id = hashStr(`scrap ${prop}`) >>> 0; return { uid: id, kind: 'scrap', seed: id, species: id, chord: [0, 1, 2, 3, 4, 5, 6, 7].map((t) => (t === s.tone ? 1 : 0)), depth: 1, tone: s.tone, veil: -1, from, count: n, tint: s.tint, props: { ...s.props }, name: s.name }; }
export function heapsOf(site) { const r = new Rng(hash3(site.seed, 0x5c4a, 3), 'scrap'), q = r.next(), n = q < 0.12 ? 1 : 0, out = []; let a = r.next() * 6.283; for (let i = 0; i < n; i++) { a += 6.283 / n + r.range(-0.4, 0.4); out.push({ id: `${site.id}/s${i}`, prop: KEYS[r.int(0, KEYS.length - 1)], n: 1, a, d: r.next() }); } return out; }
