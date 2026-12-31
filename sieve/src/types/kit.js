// What the dress of a type is made with (src/types/<id>/dress.js). Pure, no THREE: runs wherever a world is made.
import { hex, mix, shift, blend } from '../core/color.js';
import { clamp, lerp, smooth } from '../core/math.js';
export { hex, mix, shift, blend, clamp, lerp, smooth };
export const OWN = 9;                                          // land.skin.kind of a type that brings a ground of its own (planet/skins.js)
// off with what the general recipe gave it: 'shape' 'great' 'edges' 'cap' 'sheet'. A sheet stands on a pan, so without its shape it goes too
export function drop(w, ...what) { for (const k of what) delete w.land[k]; if (what.includes('shape')) delete w.land.sheet; return w; }
export function dry(w) { w.land.sea = null; delete w.land.shore; w.air.valley = Math.min(w.air.valley, 0.25); if (w.air.falls === 'rain' || w.air.falls === 'snow') w.air.falls = 'none'; return w; }
// nothing lives: no grass, no woods, no poles with plants. What stands there is up to the type's lives.js
export function dead(w) { w.life = 0; return drop(w, 'edges'); }
// a colour set given as { g0: '#..', ... }, tinted by what the world had: k 0 leaves the set as it is, 1 the world's own colours
export function paint(w, set, k = 0.15) { for (const q in set) w.pal[q] = w.pal[q] ? mix(hex(set[q]), w.pal[q], k) : hex(set[q]); return w; }
// the ground of its own: shows, how much of its colour pal.g2 one sees from orbit and on the map where T.mark is 1
export function skin(w, shows = 0.8) { w.land.skin = { kind: OWN, at: 0, cut: 1, shows }; return w; }
