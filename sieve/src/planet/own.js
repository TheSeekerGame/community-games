// The landforms of the types (src/types/<id>/own.js), called by terrain.js in sample(), after the great shape and before great places and fine relief.
//   own(T, h, x, y, z, cut) -> h      x y z: meters from the middle of the world. It may set T.flat, T.sand and T.mark
//   ready(T) -> state, if there is one: asked once for each world, kept as T.mine
import * as tally from '../types/tally/own.js';
import * as blackwell from '../types/blackwell/own.js';
import * as stillwood from '../types/stillwood/own.js';
import * as underglass from '../types/underglass/own.js';
const OWN = { tally, blackwell, stillwood, underglass };
export function ownOf(T) { const m = OWN[T.land.own?.kind]; if (!m) return null; T.mine = m.ready ? m.ready(T) : null; return m.own; }
