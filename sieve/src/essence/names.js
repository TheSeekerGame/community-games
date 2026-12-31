// What things are called: what one sees, in the plainest words there are, "Red Mushroom", "Tall Blue Tree", "Small Gray Walker". A trait that is true (the colour of most of it, else its
// size), and one noun for its kind. Most players learnt English at school, and many not for long: every word here is one of their first two or three years (dev/names.test.mjs has the list).
//   nameSpecies(spec, world)      the same species always the same name, and no two of a world share one
//   nameThing(item, spec, world)  a thing is called like what it was taken from; water, coffee and calls by what they are
//   nameBrew(items)               "Red Flower Coffee"
//   nounOf(spec) colorOf(spec, world)      the two halves
// With capitals, as things are written in games. Whoever says one in a sentence (crew/, ruins/) takes low(name). Rare things have names of their own: craft/finds.js, caves/species.js,
// beasts of the night: beasts/genome.js. Nothing in the game may hang on a name: what must be found again has an id.
import { colorWord, mix } from '../core/color.js';
import { coatOf } from '../life/coat.js';
import { ecologyOf } from './ecology.js';

export const LONG = 21;                                            // the longest a name may be
export const low = (name) => String(name || '').toLowerCase();
const PLANT = { flower: 'Flower', tree: 'Tree', giant: 'Giant Tree', shrub: 'Bush', fungus: 'Mushroom', tuft: 'Grass', reed: 'Water Grass', kelp: 'Sea Plant', crystal: 'Crystal', stone: 'Rock' };
const ANIMAL = { critter: 'Runner', grazer: 'Walker', stalker: 'Hunter', flyer: 'Flyer', drifter: 'Floater', giant: 'Giant', fish: 'Fish', leviathan: 'Sea Giant' }, SWARM = { tide: 'Sea Lights', patter: 'Bugs', choir: 'Swarm' };
const KIND = { wood: 'Tree', heart: 'Giant Tree', fibre: 'Bush', metal: 'Metal' };      // where only the item is left to go by
export function nounOf(s) {
  if (s.medium || s.role === 'fish') return s.pod ? 'Whale' : s.aloft ? 'Sky Giant' : s.swarm ? SWARM[s.swarm] || 'Flies' : ANIMAL[s.role] || 'Animal';
  if (s.ore) return 'Metal'; if (s.loose) return 'Stone'; const n = PLANT[s.role] || KIND[s.role || s.kind] || 'Flower'; return s.niche?.under && s.role !== 'kelp' ? (s.role === 'reed' ? 'Sea Grass' : `Sea ${n}`) : n;
}
// the colour of most of its surface (measured against the bodies themselves: dev/names.test.mjs)
export function hueOf(s, w) { const c = s.colors; if (!c) return s.tint || null; if (c.body) return coatOf(s, w); if (s.ore) return c.glow; if (s.role === 'stone') return w?.pal?.rock || s.tint || c.bark; return s.role === 'flower' ? mix(c.b, c.glow, 0.7) : s.role === 'crystal' ? mix(c.b, c.glow, 0.6) : mix(c.a, c.b, 0.5); }
export const colorOf = (s, w) => { const c = hueOf(s, w); return c ? colorWord(c) : ''; };
// everything it could be called, the best first. How tall is told within its own kind (essence/ecology.js ROLE)
const TALL = { flower: 0.6, tree: 14, giant: 55, shrub: 1.6, fungus: 1.5, tuft: 0.5, reed: 2.2, kelp: 5, crystal: 1.8, stone: 2.2, critter: 0.4, grazer: 2.3, stalker: 2, flyer: 1.4, drifter: 4, fish: 0.6, leviathan: 20 }, FLAT = new Set(['Metal', 'Stone', 'Rock', 'Grass', 'Fish', 'Flies', 'Bugs', 'Sea Lights', 'Whale']);
function* called(s, w) {
  const n = nounOf(s), c = colorOf(s, w), at = TALL[s.medium && s.role === 'giant' ? 'none' : s.role] ?? 40, up = FLAT.has(n) || s.medium ? 'Big' : 'Tall', size = s.size > at ? up : 'Small', other = size === 'Small' ? up : 'Small', all = [[c], [size, c], ['Bright', c], [size], ['Bright'], ['Night', c], ['Night'], [size, 'Bright'], [other, c], [other], ['Wild', c], ['Old', c], ['Wild'], ['Old']];
  if (s.singular) yield `Last ${c} ${n}`; for (const t of all) if ((t[0] !== 'Bright' && t[1] !== 'Bright') || s.glows > 0) { if (t[0] === 'Night' && !s.night) continue; yield [...t, n].filter(Boolean).join(' '); } for (let i = 2; ; i++) yield `${c} ${n} ${i}`;
}
// all of one world, the common before the hidden, so that they have the shortest names. What only stands about (scenery) is never named, so it takes no name from anybody
const worlds = new Map();
export function namesOf(w) {
  const key = `${w.seed}.${w.gen || 0}`; let M = worlds.get(key); if (M) return M; const e = ecologyOf(w), L = [...e.flora, ...e.minerals, ...e.fauna, ...e.fish].filter((s) => !s.scenery && !s.great), had = new Set(); M = new Map(); if (e.singular) L.push(e.singular);
  for (const s of L.map((s, i) => [s.veil >= 0 ? 1 : 0, i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2])) for (const n of called(s, w)) if (n.length <= LONG && !had.has(n)) { had.add(n); M.set(s.id, n); break; }
  if (worlds.size > 160) worlds.delete(worlds.keys().next().value); worlds.set(key, M); return M;
}
export function nameSpecies(spec, world) {
  if (spec.find && spec.name) return spec.name; const n = world?.pal ? namesOf(world).get(spec.id) : null; if (n) return n; if (spec.great) return 'Giant Rock'; return called({ size: 1, ...spec }, world).next().value;
}
export function nameThing(item, spec, world) {
  if (item.kind === 'brew') return item.name || nameBrew([]); if (item.kind === 'water') return 'Water'; if (item.kind === 'answer') return 'Your Flower';
  if (item.kind === 'note') return spec ? `${nameSpecies(spec, world)} Voice` : 'Animal Voice'; if (item.kind === 'graft' || item.planted || spec?.planted) return `${colorOf(spec || item, null)} Garden ${PLANT[spec?.role] || 'Flower'}`.trim();
  return nameSpecies(spec || { ...item, id: item.species, role: item.kind }, world);
}
export const nameBrew = (items = []) => (!items.length ? 'Black Coffee' : `${items[0].name || 'Mixed'} Coffee`);
