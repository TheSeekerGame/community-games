// How loud every colour is behind the master at a level of 0 dB, in dB (gated and K-weighted),
// as the browser measures it. From these the game takes the level of each colour, which brings
// it to LOUD. Written by `node tools/music.mjs render`; a test checks its form.
export const HEARD = {
  "KINETIC DEEP": -17.5,
  "KINETIC TUNDRA": -16.4,
  "KINETIC ICE": -16.6,
  "KINETIC SURFACE": -17.5,
};
