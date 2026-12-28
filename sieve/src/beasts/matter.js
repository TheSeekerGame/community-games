// What can be used of a beast: one thing for each kind of body, the same everywhere, so that it heaps up. Each is most of what another kind of body is weak to (fight/hides.js):
// plate cracks plates, sinew from flesh rings crystal, splinters of crystal burn the dark, dark tissue runs through jelly, membrane of jelly cuts flesh. Large and strong ones leave the better sort.
//   beastItem(hide, fine, n, from) -> item for the satchel      BEASTLY[hide] -> { name, prop }
import { hashStr } from '../core/hash.js';

export const BEASTLY = {
  plated: { name: 'plate', prop: 'hard', props: { hard: 4, light: 0, springy: 1, live: 1, clear: 0 }, tint: [0.26, 0.29, 0.33], tone: 0 },
  flesh: { name: 'sinew', prop: 'springy', props: { hard: 0, light: 2, springy: 4, live: 1, clear: 0 }, tint: [0.42, 0.16, 0.13], tone: 6 },
  crystal: { name: 'splinter', prop: 'clear', props: { hard: 3, light: 0, springy: 0, live: 1, clear: 4 }, tint: [0.4, 0.66, 0.78], tone: 5 },
  jelly: { name: 'membrane', prop: 'light', props: { hard: 0, light: 4, springy: 2, live: 0, clear: 2 }, tint: [0.3, 0.55, 0.5], tone: 4 },
  dark: { name: 'dark tissue', prop: 'live', props: { hard: 1, light: 1, springy: 0, live: 4, clear: 0 }, tint: [0.12, 0.09, 0.2], tone: 7 },
};
// which kind of body it came from
export const hideOf = (it) => Object.keys(BEASTLY).find((h) => it?.name?.endsWith(BEASTLY[h].name)) || null;
export function beastItem(hide, fine = false, n = 1, from = null) {
  const B = BEASTLY[hide] || BEASTLY.plated, id = hashStr(`beast ${B.name} ${fine ? 2 : 1}`) >>> 0, props = { ...B.props }; if (fine) props[B.prop] = 5;
  return { uid: id, kind: 'scrap', seed: id, species: id, chord: [0, 1, 2, 3, 4, 5, 6, 7].map((t) => (t === B.tone ? 1 : 0)), depth: 1, tone: B.tone, veil: -1, from, count: n, tint: fine ? B.tint.map((c) => Math.min(1, c * 1.5 + 0.05)) : B.tint, props, beast: true, name: `${fine ? 'fine' : 'beast'} ${B.name}` };
}
