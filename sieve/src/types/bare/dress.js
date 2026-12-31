// A dead world whose type is not built yet (universe/types.js STAND): its ground, colours and air are the idea of the world (universe/idea.js), as on a living one, but nothing grows there.
import { dead } from '../kit.js';
export function dress(w) { dead(w); if (w.air.falls === 'spores') w.air.falls = 'dust'; return w; }
