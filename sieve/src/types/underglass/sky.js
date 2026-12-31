// The sky of Underglass: rings round the sun and a pillar over it, from splinters of ice in the air, thin high cloud, and curtains of light all night. And its sound, all of it
// from below: the lid groans as the sea moves under it, a thin wind runs over it, and now and then a crack goes, near or far, and its note falls away through the ice
import { hash2, unit } from '../../core/hash.js';
import { hex, mix } from '../../core/color.js';
export function sky(w, base) {
  Object.assign(base, { cloud: 4, aurora: w.seed % 3 ? 0 : 3, ring: 1, ring2: 0.6, pillar: 0.7, bow: 0, sheet: 0, high: 1, highPow: 0.35, fall: 'glass' }); base.duskA = mix(base.duskA, hex('#F2A27A'), 0.7); base.duskB = mix(base.duskB, hex('#7F8FD0'), 0.7);
  let at = 0, n = 0;
  base.sound = {
    beds: [{ noise: 'brown', hz: 44, q: 11, gain: 0.55, wind: 0, sway: 1, when: null }, { noise: 'brown', hz: 97, q: 18, gain: 0.3, wind: 0, sway: 1, when: null }, { noise: 'pink', hz: 2300, q: 1.1, gain: 0.07, wind: 1, sway: 0.7, when: null }],
    tick(R, s, now) {
      const P = s.player; if (!P?.pos || s.mode !== 'foot' || P.height > 30 || P.indoor > 0.5) { at = now + 5; return; } if (!at) at = now + 6; if (now < at) return; const k = unit(hash2(w.seed, ++n)), q = unit(hash2(w.seed + 7, n)), far = k * k; at = now + 7 + 26 * q;
      for (let i = 0; i < 4; i++) R.shot('felt', { arg: 110.25, rate: (5.2 - 3 * k) * [1, 0.71, 0.5, 0.36][i], gain: 0.10 * (1 - 0.6 * far) / (1 + i * 0.35), lp: 2600 - 1700 * far, pan: q * 1.6 - 0.8, hall: 0.7, when: now + 0.03 + i * i * 0.022 + i * 0.03, dest: R.here, weight: 0.5 }); },
  };
  return base;
}
