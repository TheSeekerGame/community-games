// Bots for the battle royale: seekers that climb the same shaft as the player, each in a run
// of its own, so that a climb can be fought out without anyone else. A bot looks ahead the
// way tools/bot.mjs does (it tries launches in copies of its run), but a little in every tick
// instead of all at once, so that the picture does not stutter. What makes a level: how long
// a bot thinks after it has landed, how often it lets go at the wrong moment, whether it winds
// its rock up as a player does who holds the button, and whether it takes the first launch
// that ends well or looks on for the one that climbs fastest.
// Nothing here is part of a run that counts: the bots draw their chances from Math.random.
import { T } from './tuning.js';
import { createRun, step, cloneRun } from './sim.js';

const NONE = { press: false, hold: false, drop: false }, PRESS = { press: true, hold: false, drop: false };
const HOLD = { press: false, hold: true, drop: false };
const HORIZON = 1100;      // ticks a bot looks ahead: more than two turns of the slowest rock
const FLIGHT = 420;        // the longest flight it follows
const TRIES = 3;           // launches it tries in one tick: it looks ahead six times as fast as time runs

// The levels: think: [least, most] ticks before it begins to look; slip: how often it lets go
// off its moment; off: by how many ticks at most; wind: it holds the button from the moment it
// looks, and lets go to launch; greed: for how many ticks past the first launch that ends well
// it looks on for one that gains more height in less time (0: it takes the first); collect:
// for how many ticks ahead it looks for a launch that takes a power-up on its way and ends
// well, which it then prefers to any other (0: it takes one only by chance).
export const LEVELS = [
  null,
  { name: 'EASY', think: [70, 130], slip: 0.22, off: 16, wind: false, greed: 0, collect: 0 },
  { name: 'NORMAL', think: [24, 56], slip: 0.06, off: 12, wind: false, greed: 16, collect: 192 },
  { name: 'HARD', think: [20, 44], slip: 0.01, off: 6, wind: true, greed: 12, collect: 192 },
];
export const LEVEL_NAMES = ['OFF', 'EASY', 'NORMAL', 'HARD'];

// Launches now, in a copy, and says where the flight ends. first: the input that launches (a
// tap, or the button coming up after it was held). rate: the height won for every tick the
// hop takes, the wait before it (w) and what a landing costs counted in.
const LANDING = 24;
function tryLaunch(st, first, w) {
  const c = cloneRun(st), y0 = c.seeker.y, hearts = c.hearts;
  let fresh = false, air = 0, took = false;
  const watch = (ev) => { for (const e of ev) { if (e.type === 'land') fresh = e.fresh; else if (e.type === 'powerup') took = true; } };
  watch(step(c, first));
  for (; air < FLIGHT && (c.mode === 'fly' || c.mode === 'surge'); air++) watch(step(c, NONE));
  const hurt = hearts - c.hearts, gain = y0 - c.seeker.y, caught = c.mode === 'tether';
  return {
    good: hurt === 0 && (caught || (c.mode === 'ride' && fresh && gain > 12)),
    gift: took && hurt === 0 && (caught || c.mode === 'ride') && gain > -24,      // it takes a power-up and ends on a rock (or at the string), not far below
    value: gain - hurt * 5000 + (caught ? 500 : 0) - (c.mode === 'fly' ? 300 : 0),
    rate: (gain + (caught ? 300 : 0)) / (w + air + LANDING),
  };
}

// A bot in the shaft of a seed. level: 1 to 3. chance: a function like Math.random.
export function makeBot(seed, level, chance = Math.random) {
  const st = createRun(seed >>> 0);
  st.flood.on = true;                                     // as for every player of a climb together
  return { st, level, chance, think: -1, look: null, at: -1 };
}

// One tick of a bot. pull: the height its fog is drawn up to (or null). Returns the events
// of its run.
export function botTick(bot, pull = null) {
  const st = bot.st, L = LEVELS[bot.level];
  if (st.mode === 'dead') return [];
  let press = false, hold = false;
  if (st.mode !== 'ride') { bot.think = -1; bot.look = null; bot.at = -1; }
  else if (bot.at >= 0) { press = !L.wind && bot.at === 0; hold = L.wind && bot.at > 0; bot.at--; }      // it has made up its mind: it waits for its moment (wound: it lets go then)
  else if (bot.think < 0) bot.think = L.think[0] + Math.floor(bot.chance() * (L.think[1] - L.think[0] + 1));
  else if (bot.think > 0) bot.think--;
  else {
    // it looks: a copy of the run waits on, and from every second tick of it a launch is tried
    // (a bot that winds holds the button from this very tick, and so does the copy)
    if (!bot.look) { bot.look = { run: cloneRun(st), w: 0, gone: 0, best: 0, value: -Infinity, hearts: st.hearts, first: -1, pick: -1, rate: -Infinity }; }
    const k = bot.look;
    hold = L.wind;
    let found = -1;
    for (let n = 0; n < TRIES && found < 0; n++) {
      if (k.w) { const a = L.wind ? HOLD : NONE; step(k.run, a); step(k.run, L.wind ? HOLD : NONE); }
      if (k.w >= HORIZON || k.run.mode !== 'ride' || k.run.hearts < k.hearts) { found = k.pick >= 0 ? k.pick : k.best; break; }      // nothing more ends well: the best it saw
      const past = k.first >= 0 && k.w > k.first + L.greed;      // it has looked on long enough for a faster launch
      if (k.first >= 0 && ((past && k.w > L.collect) || k.pick <= k.gone + 2)) { found = k.pick; break; }      // and for a power-up, or its moment is about to pass
      const r = tryLaunch(k.run, L.wind && k.w ? NONE : PRESS, k.w);
      if (r.gift && L.collect && k.w > k.gone + 1) { found = k.w; break; }      // a power-up within reach: that launch it is
      if (past) { k.w += 2; continue; }                   // (past its patience only a power-up counts)
      if (r.good && k.w > k.gone + 1) {                   // (a moment that is past while it still looks is none)
        if (k.first < 0) k.first = k.w;
        if (r.rate > k.rate) { k.rate = r.rate; k.pick = k.w; }
        if (!L.greed) { found = k.w; break; }
      } else if (r.value > k.value) { k.value = r.value; k.best = k.w; }
      k.w += 2;
    }
    k.gone++;
    if (found >= 0) {
      let at = Math.max(0, found - k.gone);               // the moment, counted from the next tick
      if (bot.chance() < L.slip) at = Math.max(0, at + Math.round((bot.chance() * 2 - 1) * L.off));
      bot.at = at; bot.look = null;
    }
  }
  if (pull !== null) st.pull = pull;
  return step(st, hold ? HOLD : press ? PRESS : NONE);
}

// How far below the leader the fog is drawn up to, for a field of runs that are all here.
export function pullFor(runs) {
  let top = Infinity;
  for (const st of runs) if (st.mode !== 'dead') top = Math.min(top, st.seeker.y);
  return top === Infinity ? null : top + T.TOGETHER_LEAD;
}
