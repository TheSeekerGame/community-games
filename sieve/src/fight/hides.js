// What a beast is made of, and what hurts it. The same five words as for materials (craft/matter.js), so that whoever knows a material knows what it is
// good against. One sees which of the five a beast is; the scanner says it in words. Pure.
//
//   HIDES[id]           { name, weak, tough, says, mat (what falls from it), props }      each is weak to one property and shrugs off another, all round in a circle
//   blendOf([[prop, weight] ..]) -> { hard, light, springy, live, clear } adding up to 1      what a weapon or a shot is, in parts
//   against(mix, hide, element, own) -> factor      0.4 .. 2.2      element of the blow, and the beast's own
import { PROPS } from '../craft/matter.js';

export const HIDES = {
  plated: { name: 'plated', weak: 'hard', tough: 'light', says: 'Thick plates. Something harder cracks them', mat: 'plate' },
  flesh: { name: 'flesh', weak: 'light', tough: 'springy', says: 'Soft all over. A light, quick edge cuts it', mat: 'sinew' },
  crystal: { name: 'crystal', weak: 'springy', tough: 'clear', says: 'Brittle. A springy blow rings through it', mat: 'splinter' },
  jelly: { name: 'jelly', weak: 'live', tough: 'hard', says: 'Mostly water. Electricity runs through it', mat: 'membrane' },
  dark: { name: 'dark', weak: 'clear', tough: 'live', says: 'Swallows light. Clear things burn it', mat: 'dark tissue' },
};
export const WEAK = 2, TOUGH = 0.5, OPPOSITE = { fire: 'ice', ice: 'fire', shock: 'acid', acid: 'shock' };
export function blendOf(L) { const o = { hard: 0, light: 0, springy: 0, live: 0, clear: 0 }; let s = 0; for (const [p, w] of L) if (o[p] !== undefined && w > 0) { o[p] += w; s += w; } if (s > 0) for (const p of PROPS) o[p] /= s; else o.hard = 1; return o; }
export function against(mix, hide, element = '', own = '') { const H = HIDES[hide]; let k = 1; if (H && mix) k = 1 + (WEAK - 1) * mix[H.weak] - (1 - TOUGH) * mix[H.tough]; if (element && own) k *= element === own ? 0.4 : OPPOSITE[element] === own ? 1.5 : 1; return k; }
export const best = (mix) => PROPS.reduce((a, p) => (mix[p] > mix[a] ? p : a), 'hard');
export const goodOn = (prop) => Object.values(HIDES).find((h) => h.weak === prop)?.name || '';
export const poorOn = (prop) => Object.values(HIDES).find((h) => h.tough === prop)?.name || '';
