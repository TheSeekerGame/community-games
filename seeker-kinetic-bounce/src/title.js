// The scene under the title, and where it is drawn.
import { T } from './tuning.js';
import { createRun } from './sim.js';

// Below the title the seeker quietly turns on the first rock, and nothing else is there.
export function quietRun() {
  const st = createRun(48, { flood: false });
  st.blocks.length = 1; st.motes = []; st.powerups = []; st.hazards = [];
  st.gen.y = -Infinity;                                 // nothing more is generated
  st.aim = T.AIM_TITLE;                                 // a short aim: the full one would reach under the title's menu
  return st;
}

// The rock turns with the seeker on it and the camera follows the seeker, so the rock rises
// in the picture when he hangs below it. Drawn this many pixels lower, the scene stays clear
// of the title's menu in every view, also with best values and a medal.
export const TITLE_DROP = 60;
