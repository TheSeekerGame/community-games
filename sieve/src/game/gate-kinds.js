// The three lamps over a world's door: what each may ask for, and the colour of its light.
import { TINT, EMBER } from '../essence/tones.js';
import { shift } from '../core/color.js';
const c = (t, l = 0.08, k = 1.2) => shift(TINT[t], { l, c: k });
export const KINDS = {
  echo: { color: [0.42, 0.78, 0.95] },                           // something from elsewhere, recorded
  case: { color: [0.96, 0.84, 0.36] },   // something buried, rung up
  life: { color: null },                                         // something alive one could not see: its own nature's colour
  note: { color: [0.62, 0.42, 0.85] },                           // the note of a creature
  made: { color: c(EMBER, 0.02, 1.3) },                          // two things in one cup, drunk
  grow: { color: [0.42, 0.72, 0.3] },                            // something you planted, gathered
  words: { color: [0.86, 0.84, 0.74] },                          // words somebody left, read
  fish: { color: [0.2, 0.66, 0.62] },                            // a fish, caught
  sit: { color: [0.5, 0.75, 0.45] },                             // sat down beside somebody
};
// dark, a lamp hints at its kind; once lit it burns in the nature of the thing that lit it
export const toneColor = (t) => c(t);
export const colorOf = (l) => (l.tone !== undefined && l.tone !== null ? c(l.tone) : KINDS[l.kind]?.color || c(0));
// one new kind a door, in this order; the first door has its own three
export const FIRST = ['echo', 'case', 'life'], LATER = ['made', 'note', 'fish', 'grow', 'words', 'sit'];
