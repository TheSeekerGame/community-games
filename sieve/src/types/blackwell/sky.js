// The sky of Blackwell: gold low down, white above, hardly a cloud, and dust in the last of the light. And its sound: sand on the move all day,
// and a low note out of the dunes when the day goes and the crests let go. At a pool there is nothing but the wind overhead.
import { hex, mix } from '../../core/color.js';
export function sky(w, base) {
  base.cloud = 4; base.fall = 'dust'; base.ring = base.ring2 = 0; base.pillar = Math.max(base.pillar, 0.4); base.bow = 0; base.sheet = 0; base.high = 0;
  base.duskA = mix(hex('#FF9A3C'), base.duskA, 0.15); base.duskB = mix(hex('#8A5A78'), base.duskB, 0.2);
  const note = 62 + (w.seed % 23);      // every world's dunes sing one note, and it is always the same
  base.sound = { beds: [{ noise: 'pink', hz: 3100, q: 0.7, gain: 0.10, wind: 1, sway: 0.8, when: null }, { noise: 'brown', hz: note, q: 16, gain: 0.55, wind: 0.6, sway: 0.7, when: 'night' }, { noise: 'brown', hz: note * 1.5, q: 22, gain: 0.22, wind: 0.8, sway: 1, when: 'night' }] };
  return base;
}
