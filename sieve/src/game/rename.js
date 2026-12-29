// Names change, journeys stay. What is kept between visits holds things with their names in them (the satchel, boxes, tools, what one knows); when the names of an older version are
// found there, all of them are made anew, here and nowhere else, from what never changes: the ids.
//   renamed(save) -> save, the same object      NAMES: the number of the words in use. Whoever changes how things are called counts it up
import * as Num from '../core/numbers.js';
import { makeWorld } from '../universe/world.js';
import { namesOf, nameThing } from '../essence/names.js';
import { cavernAll } from '../caves/species.js';
import { rosterOf, called } from '../beasts/genome.js';
import { BEASTLY, beastItem } from '../beasts/matter.js';
import { nameOfFind, matterOf, VEINS, GRADES } from '../craft/finds.js';
import { plantOf } from '../craft/grades.js';
import { SCRAP, scrapItem } from '../craft/scrap.js';
import { GIFTS } from '../craft/asks.js';
import { upOf, named } from '../craft/refine.js';
import { EFFECTS, COFFEE } from '../craft/potion.js';
import { nameOfEcho } from '../ruins/shapes.js';
import { titleOf, BASES } from '../fight/shots.js';

export const NAMES = 2;
const EVERYWHERE = () => new Map([...Object.keys(SCRAP).map((k) => scrapItem(k)), ...GIFTS.map((g) => ({ species: g.id, name: g.name })), ...Object.keys(BEASTLY).flatMap((h) => [beastItem(h), beastItem(h, true)])].map((x) => [x.species, x.name]));
// what such things were called before the first change: `made of` keeps only words
const THEN = () => new Map([['old plate', 'hard'], ['old foil', 'light'], ['old spring', 'springy'], ['old cell', 'live'], ['old lens', 'clear']].map(([n, k]) => [n, SCRAP[k].name]).concat(GIFTS.map((g) => [g.key, g.name]), [...VEINS, ...Object.values(GRADES)].map((k) => [k, matterOf(k).name]), [['sky iron', matterOf('star').name]], Object.values(BEASTLY).flatMap((b) => [[`beast ${b.key}`, b.name], [`fine ${b.key}`, `Rare ${b.name}`]])));
const each = (o, f, key = '') => { if (!o || typeof o !== 'object') return; if (!Array.isArray(o)) f(o, key); for (const k in o) each(o[k], f, k); };
export function renamed(save) {
  if (!save || save.names === NAMES) return save; const ids = EVERYWHERE(), said = THEN(), worlds = new Map(), beasts = new Map(), add = (n, sun, moonOf) => { if (n > 0 && sun > 0) worlds.set(`${n}.${moonOf || 0}`, [n, sun, moonOf]); };
  each(save, (o) => { if (o.from && typeof o.from === 'object') add(o.from.n, o.from.sun); }); for (const m of Object.values(save.worlds || {})) add(m?.n, m?.sun, m?.moonOf);
  for (const [n, sun, moonOf] of worlds.values()) try { const w = makeWorld(n, sun, moonOf ? { moonOf } : {}), p = plantOf(w); for (const [id, x] of namesOf(w)) ids.set(id, x); for (const s of cavernAll(w)) ids.set(s.id, s.name); if (p) ids.set(p.id, p.name); } catch { /* a world that is no more: its things are called by what they are */ }
  const night = (f) => { const n = f.world; if (!beasts.has(n)) { let L = []; try { L = rosterOf(makeWorld(n, save.worlds?.[`${n}.0`]?.sun || Num.sunOf(n))); } catch { /* as above */ } beasts.set(n, L); } const s = beasts.get(n).find((x) => (x.id ^ 0x5f0a) >>> 0 === f.spec.id); return s?.name || called(f.spec).next().value; };
  const plain = (o, id) => ids.get(id) || nameOfFind(id) || (o.find || o.kind === 'scrap' ? o.plain || o.name : nameThing({ ...o, refined: 0 }, null, null));
  each(save, (o, key) => {
    if (typeof o.name !== 'string') return; const was = o.name; let now = was;
    if (o.form && o.tone !== undefined && o.id !== undefined && !o.spec) now = nameOfEcho(o.form);      // a strange thing in the book
    else if (o.base && BASES[o.base] && Array.isArray(o.traits)) now = titleOf(o);
    else if (o.spec?.beast) o.spec.name = now = night(o); else if (o.key === COFFEE.key) now = COFFEE.name; else if (EFFECTS[o.id] && o.secs) now = `${EFFECTS[o.id].name} potion`;
    else if (o.spec && !o.kind) now = ids.get(o.spec.id) || nameThing({ kind: o.spec.role }, o.spec, null);      // what grows in the trays, what swims in the tank
    else if (!o.kind && Array.isArray(o.before)) now = 'Coffee';      // what one drank: nobody knows any more what was in it
    else if (o.kind === 'brew' || !o.kind) return; else {
      const own = o.species ?? (o.props && /^\d+$/.test(key) ? +key : o.seed); if (own === undefined) return; if (!o.refined && !upOf(o)) now = plain(o, own); else { const up = upOf(o); o.plain = plain({ ...o, name: o.plain || o.name }, o.root ?? own); o.up = up; now = named(o.plain, o.refined || 1); }
    }
    if (now && now !== was) { said.set(was, now); o.name = now; }
  });
  each(save, (o) => { if (Array.isArray(o.of) && o.of.every((x) => typeof x === 'string')) o.of = o.of.map((x) => said.get(x) || x); if (Array.isArray(o.mods)) for (const m of o.mods) if (m && said.has(m.name)) m.name = said.get(m.name); if (Array.isArray(o.names)) o.names = o.names.map((x) => said.get(x) || x); });
  save.names = NAMES; return save;
}
