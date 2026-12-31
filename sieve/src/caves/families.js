// Which caves a planet has. Every type of planet has a family of its own; what was there before, and all living worlds, have the caves of kinds.js, decor.js and centre.js: LIVING. Pure.
//   caveOf(world, site) -> row      what a cave of that family is like: ten answers, their defaults are in NEUTRAL below      site.family: look at one before its planet exists (dev/cave.html)
//   partsOf(row) -> { finds, hues, carve, reshape, paint, decor, things, live, raise, fx, stand }      what the four other files of its folder do      null for LIVING, which is asked everywhere first
// A family lives in family/<key>/ and nowhere else: family/README.md says what goes into each file.
import * as dust from './family/dust/index.js';
import * as oil from './family/oil/index.js';
import * as roots from './family/roots/index.js';
import * as ice from './family/ice/index.js';

export const LIVING = Object.freeze({ key: 'living', name: 'Living Halls', since: 0, below: false });
const NEUTRAL = {
  light: { ambient: [0.030, 0.034, 0.043], sky: 0, haze: [0.024, 0.0095], fog: [0.010, 0.012, 0.017], exposure: 2.25, beam: false, fall: false },
  shape: { large: {}, small: {}, back: null, below: false, lobes: false, pillars: false },
  moves: { slip: 0, steps: null },
  floor: { bump: 1 },
  rock: { breaks: ['smooth'], bright: 0.13, chroma: 0.7, rough: 1, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 0 },
  sound: { now: [] },
  lives: { wild: true, elements: [] },
  end: { kind: '' },
  mouth: { breath: true, lights: false, lamp: false },
};
const FOLDERS = { dust, oil, roots, ice }, ROWS = { living: LIVING }; for (const k in FOLDERS) { const r = { key: k, name: k, since: 1, ...FOLDERS[k].row }; for (const a in NEUTRAL) r[a] = { ...NEUTRAL[a], ...FOLDERS[k].row[a] }; r.below = r.shape.below; ROWS[k] = Object.freeze(r); }
// which family belongs to which type of planet. One that is not built yet falls back to the living ones, but no type comes out before its cave
export const TYPES = { tally: 'dust', quarry: 'stairs', powder: 'falls', husk: 'shell', lodestone: 'metal', geode: 'crystal', stillwood: 'roots', saltern: 'salt', blackwell: 'oil', underglass: 'ice', leeward: 'wind', strikeglass: 'strike', kiln: 'fire', lowtide: 'wells', remnant: 'living', bare: 'living', halfway: 'living' };
export const FAMILIES = ROWS;
export function caveOf(world, site = null) {
  if (site?.family) return ROWS[site.family] || LIVING; const gen = world.gen || 0; if (!gen) return LIVING;
  const row = ROWS[world.kind === 'moon' ? 'dust' : TYPES[world.type]]; return row && row.since <= gen ? row : LIVING;
}
export const partsOf = (row) => FOLDERS[row.key] || null;
