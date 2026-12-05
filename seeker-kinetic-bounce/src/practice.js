// The practice shaft: a short climb before the first run that shows how the game is played.
// Nothing in it costs a heart and nothing of it counts. It is a built world for the same
// simulation, and a row of steps that each say one thing and wait until the player has done it.
import { T } from './tuning.js';
import { createRun } from './sim.js';
import { addBlock } from './gen.js';

const LEVEL = 62, LEVELS = 7;                           // px between the rows of rocks, and how many rows
const BELOW = 160;                                      // the fog waits this far below the highest point he has reached

// The shaft: the first rock, seven rows of large slow rocks (two at the sides, then one in the
// middle, in turns), and the string above them.
export function practiceRun() {
  const st = createRun(7, { flood: false, safe: true });
  st.blocks.length = 1; st.motes = []; st.powerups = []; st.enemies = []; st.hazards = []; st.gates = [];
  st.gen.y = -Infinity;                                 // nothing more is generated
  for (let i = 1; i <= LEVELS; i++) {
    const y = -i * LEVEL, dir = i % 2 ? 1 : -1;
    if (i % 2) {
      addBlock(st, { x: 52, y, w: 34, beats: 8, dir, phase: 0.4 * i, route: true });
      addBlock(st, { x: 128, y, w: 34, beats: 8, dir: -dir, phase: 0.9 * i, route: true });
    } else addBlock(st, { x: 90, y, w: 38, beats: 8, dir, phase: 0.6 * i, route: true });
  }
  const string = -LEVELS * LEVEL - 70;
  const first = addBlock(st, { x: 90, y: string - T.FIRST_ABOVE, w: T.START_SIZE, beats: T.START_BEATS, dir: 1, stage: 2, route: true });
  st.gates.push({ stage: 1, y: string, first: first.id, open: false });
  st.route = st.baseY - string;                         // the bar of the stage is full at this string
  st.flood.y = st.baseY + BELOW;
  return st;
}

// What each step says, in the two lines of a panel, and when it is done.
export const STEPS = [
  { id: 'launch', title: 'TAP OR PRESS SPACE', text: 'when the marks point at a rock' },
  { id: 'wind', title: 'HOLD TO WIND UP', text: 'The rock turns faster. Let go!' },
  { id: 'chain', title: 'THE CHAIN', text: 'New rocks raise the multiplier' },
  { id: 'walls', title: 'LEFT: THE STAGE', text: 'Right: its time bonus, sinking' },
  { id: 'fog', title: 'THE FOG RISES', text: 'In a run its touch costs a heart' },
  { id: 'geyser', title: 'A GEYSER', text: 'throws you back onto a rock' },
  { id: 'string', title: 'THE STRING', text: 'Fly into it to end the stage' },
];
const READ = 3 * T.BEAT;                                // two seconds: the least a panel stays

export function createPractice() {
  return { step: 0, t: 0, lands: 0 };                   // t: ticks in this step; lands: new rocks reached in it
}

export function stepOf(p) { return STEPS[p.step]; }

function go(p, st, id) {
  p.step = STEPS.findIndex((s) => s.id === id); p.t = 0; p.lands = 0;
  // The fog rises only while its step lasts: from close below, at its usual pace.
  st.opts.flood = id === 'fog';
  if (id === 'fog') { st.flood.on = true; st.flood.y = Math.min(st.flood.y, st.seeker.y + 60); }
}

// Once per tick of the simulation, with its events. Returns true when the string has shot the
// seeker out of the shaft: the practice is over.
export function advance(p, st, events) {
  const id = STEPS[p.step].id, has = (type, test = () => true) => events.some((e) => e.type === type && test(e));
  if (has('stage')) return true;
  p.t++;
  if (has('land', (e) => e.fresh)) p.lands++;
  // The fog is never farther below than this, however high he has come: a fall never costs much.
  st.flood.y = Math.min(st.flood.y, st.baseY - st.maxM * T.M + BELOW);
  // The time bonus stays whole until its step speaks of it; from then on it sinks.
  if (p.step < STEPS.findIndex((s) => s.id === 'walls')) st.stageT = 0;
  if (st.mode === 'tether') { if (id !== 'string') go(p, st, 'string'); return false; }
  if (id === 'launch' && p.lands > 0) go(p, st, 'wind');
  else if (id === 'wind' && (has('launch', (e) => e.wound) || p.lands >= 3)) go(p, st, 'chain');      // wound up, or climbing on without it
  else if (id === 'chain' && p.t >= READ && st.mult >= 2) go(p, st, 'walls');
  else if (id === 'walls' && p.t >= 5 * T.BEAT) go(p, st, 'fog');
  else if (id === 'fog' && has('geyser')) go(p, st, 'geyser');
  else if (id === 'fog' && p.lands >= 3) go(p, st, 'string');                                           // he has climbed away from it
  else if (id === 'geyser' && p.t >= READ) go(p, st, 'string');
  return false;
}
