// What grows, lies and lives on the worlds of a type (src/types/<id>/lives.js), in place of all that ecology.js would put there. A remnant has none of this.
import { livesOn as bare } from '../types/bare/lives.js';
import { livesOn as tally } from '../types/tally/lives.js';
import { livesOn as blackwell } from '../types/blackwell/lives.js';
import { livesOn as stillwood } from '../types/stillwood/lives.js';
import { livesOn as underglass } from '../types/underglass/lives.js';
const LIVES = { bare, tally, blackwell, stillwood, underglass };
export const livesOf = (w) => LIVES[w.type] || null;
// what every type is given: ecology.js makes spec, beast and at(k); this adds what all of them have in common
export function kitOf(w, { spec, beast, at, nat, veils, GEO, r }) {
  const [t0, t1 = t0, t2 = t1] = nat, all = { wet: [0, 2], high: [0, 2] };
  // a thing of src/types/<id>/relics.js. o as for spec, and besides: hover [lo, hi] m over the ground, own [lo, hi] only where T.mark is between these, way: all turned one way,
  // give or take so many radians. large: seen from far (over 14 m), and one cannot walk through it. role: 'stone' is cut as stone, 'tree' as wood
  const relic = (name, tone, { role = 'stone', large = false, per = 1, hover, own, way, stand, ...o } = {}) => { const s = spec(role, tone, { ...all, slope: 0.6, take: false, glows: 0, great: large, ...o }); s.relic = name; s.per = per; if (hover) s.niche.hover = hover; if (own) s.niche.own = own; if (stand) s.niche.stand = stand; if (way !== undefined) s.niche.way = way; return s; };
  return { spec, beast, at, relic, r, nat: [t0, t1, t2], veils, GEO,
    // stone, crystal, loose stone and ore as on every world, and the life behind the veils, which only a changed player sees. Every type begins with this
    base() {
      const out = { flora: [], minerals: [], fauna: [], fish: [], singular: null, veils }; at(0);
      for (const v of veils) out.flora.push(spec('flower', v, { veil: v, per: 0.55, wet: [0, 1.3], high: [0, 1.1] }), spec(r.pick(['giant', 'tree', 'fungus', 'tree']), v, { veil: v, per: 0.4, patch: 0.7, wet: [0, 1.3], high: [0, 0.95] }));
      out.minerals.push(spec('stone', t0, { ...all, slope: 1.1, geo: GEO.stone }), spec('crystal', t1, { ...all, slope: 1, patch: 0.75, geo: GEO.crystal })); if (veils.length) { const v = veils[veils.length - 1]; out.minerals.push(spec('crystal', v, { ...all, veil: v, slope: 1, patch: 0.7 })); }
      out.minerals.push(spec('stone', t0, { ...all, slope: 1.1, size: [0.45, 0.95], per: 1.1, patch: 0.3, loose: true, geo: GEO.loose }), spec('stone', t1, { ...all, slope: 1.1, size: [1.2, 2.2], per: 0.32, patch: 0.55, ore: true, geo: GEO.ore }));
      for (const v of veils.slice(0, 3)) out.fauna.push(beast(r.pick(['grazer', 'drifter', 'critter', 'flyer']), v, { veil: v })); at(200); return out;      // what a type adds counts its names from here, so that a change in base() renames nothing of it
    } };
}
