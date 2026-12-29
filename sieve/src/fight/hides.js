// What a beast is made of, and what hurts it. The same five words as for materials (craft/matter.js), so that whoever knows a material knows what it is
// good against. One sees which of the five a beast is; the scanner says it in words. Pure.
//
//   HIDES[id]           { name, weak, tough, says }      each is weak to one property and shrugs off another, all round in a circle
//   blendOf([[prop, weight] ..]) -> { hard, light, springy, live, clear } adding up to 1      what a weapon or a shot is, in parts
//   against(mix, hide, element, own) -> factor      0.4 .. 2.2      element of the blow, and the beast's own
import { PROPS } from '../craft/matter.js';

export const HIDES = {
  plated: { name: 'armored', weak: 'hard', tough: 'light', says: 'It has thick armor. Hard weapons break it' },
  flesh: { name: 'soft', weak: 'light', tough: 'springy', says: 'It is soft. Light weapons cut it' },
  crystal: { name: 'crystal', weak: 'springy', tough: 'clear', says: 'It breaks like glass. Elastic weapons break it' },
  jelly: { name: 'jelly', weak: 'live', tough: 'hard', says: 'It is mostly water. Electric weapons hurt it' },
  dark: { name: 'dark', weak: 'clear', tough: 'live', says: 'It is dark. Clear weapons burn it' },
};
export const WEAK = 2, TOUGH = 0.5, OPPOSITE = { fire: 'ice', ice: 'fire', shock: 'acid', acid: 'shock' };
export function blendOf(L) { const o = { hard: 0, light: 0, springy: 0, live: 0, clear: 0 }; let s = 0; for (const [p, w] of L) if (o[p] !== undefined && w > 0) { o[p] += w; s += w; } if (s > 0) for (const p of PROPS) o[p] /= s; else o.hard = 1; return o; }
export function against(mix, hide, element = '', own = '') { const H = HIDES[hide]; let k = 1; if (H && mix) k = 1 + (WEAK - 1) * mix[H.weak] - (1 - TOUGH) * mix[H.tough]; if (element && own) k *= element === own ? 0.4 : OPPOSITE[element] === own ? 1.5 : 1; return k; }
export const best = (mix) => PROPS.reduce((a, p) => (mix[p] > mix[a] ? p : a), 'hard');
export const goodOn = (prop) => Object.values(HIDES).find((h) => h.weak === prop)?.name || '';
export const poorOn = (prop) => Object.values(HIDES).find((h) => h.tough === prop)?.name || '';
// what sets a strong one apart (beasts/beast.js ELITES), said before its name
export const ELITE_WORD = { armoured: 'Tough', quick: 'Fast', shielded: 'Shielded', mending: 'Healing', twin: 'Double', burning: 'Burning' };
