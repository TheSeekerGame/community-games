// A bot that plays by trying launches in copies of the run. It proves that a generated world
// can be climbed; it is not part of the game.
import { step, cloneRun, createRun } from '../src/sim.js';
import { makeTape, record } from '../src/replay.js';

const NONE = { press: false }, PRESS = { press: true };
const HORIZON = 1100;      // ticks to look ahead: more than two turns of the slowest block
const FLIGHT = 420;        // longest flight that is followed

// Launches now, in a copy, and reports where the flight ends.
function tryLaunch(st) {
  const c = cloneRun(st), y0 = c.seeker.y, hearts = c.hearts;
  let fresh = false;
  step(c, PRESS);
  for (let i = 0; i < FLIGHT && (c.mode === 'fly' || c.mode === 'surge'); i++) {
    for (const e of step(c, NONE)) if (e.type === 'land') fresh = e.fresh;
  }
  const hurt = hearts - c.hearts, gain = y0 - c.seeker.y, caught = c.mode === 'tether';
  return {
    good: hurt === 0 && (caught || (c.mode === 'ride' && fresh && gain > 12)),
    value: gain - hurt * 5000 + (caught ? 500 : 0) - (c.mode === 'fly' ? 300 : 0),
  };
}

// How many ticks to wait before pressing: the first wait that ends well, else the best found.
export function plan(st) {
  const wait = cloneRun(st);
  let best = 0, bestValue = -Infinity;
  for (let w = 0; w < HORIZON; w += 2) {
    if (w) { step(wait, NONE); step(wait, NONE); }
    if (wait.mode !== 'ride' || wait.hearts < st.hearts) break;      // the ice gave way, or waiting on would hurt
    const r = tryLaunch(wait);
    if (r.good) return w;
    if (r.value > bestValue) { bestValue = r.value; best = w; }
  }
  return best;
}

// Plays until the given stage is reached. Returns whether it got there.
export function playRun(st, toStage, maxTicks = 400000) {
  let wait = -1;
  while (st.stage < toStage && st.mode !== 'dead' && st.tick < maxTicks) {
    let press = false;
    if (st.mode === 'ride') {
      if (wait < 0) wait = plan(st);
      press = wait === 0;
      wait--;
    } else wait = -1;
    step(st, press ? PRESS : NONE);
  }
  return st.stage >= toStage;
}

// Lets the bot play a run and keeps its inputs on a tape (src/replay.js): a climb up to a
// stage, where it stands until the flood ends the run, or a sprint to its end. lazy: on its
// third rock it waits this many ticks longer, which makes another run of the same shaft.
// Returns { seed, sprint, tape, end: what the run came to, ticks }.
export function recordRun(seed, { sprint = false, toStage = 99, lazy = 0, maxTicks = 400000, each = null } = {}) {
  const st = createRun(seed, { sprint }), tape = makeTape();
  let wait = -1, end = null, rides = 0;
  while (!end && st.tick < maxTicks) {
    let press = false;
    if (st.mode === 'ride' && st.stage < toStage) {
      if (wait < 0) { wait = plan(st); if (++rides === 3 && lazy) { for (let i = 0; i < lazy; i++) { record(tape, null); step(st, null); if (each) each(st); } wait = plan(st); } }
      press = wait === 0;
      wait--;
    } else wait = -1;
    const input = { press, hold: false, drop: false };
    record(tape, input);
    for (const e of step(st, input)) {
      if (e.type === 'gameover') end = { score: e.score, height: e.height, stage: e.stage };
      if (e.type === 'finish') end = { time: e.time, hits: e.hits };
    }
    if (each) each(st);
  }
  return { seed, sprint, tape, end, ticks: st.tick };
}
