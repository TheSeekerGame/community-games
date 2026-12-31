// Things that stand on the worlds of one type and nowhere else (src/types/<id>/relics.js): spec.relic says which. Same shape as buildMineral gives:
//   (spec, world) -> { lods: [geo, geo, geo], height, radius, reach, swept, hollow, doubleSide, wrap }      at most 1,200 / 300 / 60 triangles. Runs in the workers.
// The levels are plain meshes (Mesher.build()): what is seen from near is made to turn into the next one here, unless it is `large`.
// slid: true, when a type has already given its levels the places to slide to (types/stillwood/close.js, for closed skins)
import { slides } from './slide.js';
import { relics as tally } from '../types/tally/relics.js';
import { relics as blackwell } from '../types/blackwell/relics.js';
import { relics as stillwood } from '../types/stillwood/relics.js';
import { relics as underglass } from '../types/underglass/relics.js';
export const RELICS = { ...tally, ...blackwell, ...stillwood, ...underglass };
export function buildRelic(spec, world) { const f = RELICS[spec.relic]; if (!f) throw new Error(`no relic ${spec.relic}`); const o = f(spec, world); if (o.lods.length < 3) throw new Error(`${spec.relic}: three levels are wanted`); return { height: spec.size, radius: 0.3, reach: spec.size, swept: 0, hollow: false, doubleSide: false, wrap: 0.06, feet: [], stance: spec.relic, organ: spec.role, ...o, lods: spec.great || o.slid ? o.lods : slides(o.lods) }; }
