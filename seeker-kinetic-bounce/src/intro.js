// The intro: how a seeker of Theorem comes into the shaft. On the frozen surface the scarab
// rises from a rift in the ice and circles him; he leaps after it; its light carries him down
// through the four biomes; it sets him down on the first rock, where the title waits. This
// module holds its times and what each moment shows; main.js plays it and draws it. Nothing of
// it is a run.
import { T } from './tuning.js';
import { BIOMES, OPEN, hexMix } from './stages.js';

// Its parts, in seconds from its start: the surface lies quiet with the seeker alone on it;
// the rift breaks into the picture from below (it takes RIFT seconds); the scarab's call; the
// leap; the fall down the shaft; and the arrival (the seeker is let go, lands, and the title comes).
export const INTRO = { crack: 2.6, call: 4.6, leap: 7.5, fall: 8, land: 12.4, end: 14.8 };
export const RIFT = 1.3;
export const LINES = [
  { from: 0.4, to: 2.9, text: 'A SEEKER OF THEOREM. A FROZEN WORLD.' },
  { from: 4.8, to: 7.7, text: 'SOMETHING BELOW IS CALLING.' },
  { from: 12.6, to: 14.7, text: 'THE WAY BACK IS UP.' },
];
const JOLTS = 5;                                        // the rift breaks open in this many jolts
export const FALL = 2000;                               // px: how far above the first rock the fall begins
export const DROP = 64;                                 // px above the rock's middle where the scarab lets him go
export const HUSH = 0.35;                               // the music under the intro, until he lands

export function makeIntro() { return { t: 0, landed: -1 }; }

// Where the intro is at tick t: { part: 'surface' | 'fall' | 'arrive' | 'done', s: seconds,
// rift: how far the rift has broken into the picture (0 to 1, in jolts: ice does not open
// evenly), shake: how far the ground shakes while it does (px),
// call, leap: how far the scarab's visit and the seeker's leap have gone (−1: not yet),
// u: how far the fall has gone, depth: px still to fall, glare: the bright moment between the
// rift and the shaft }.
export function introAt(t) {
  const s = t / T.TPS, part = s < INTRO.fall ? 'surface' : s < INTRO.land ? 'fall' : s < INTRO.end ? 'arrive' : 'done';
  const span = (a, b) => (s < a ? -1 : Math.min(1, (s - a) / (b - a)));
  const u = Math.max(0, span(INTRO.fall, INTRO.land)), left = 1 - u;
  const b = Math.max(0, span(INTRO.crack, INTRO.crack + RIFT)), jolt = Math.min(1, Math.floor(b * JOLTS) / JOLTS + Math.min(1, (b * JOLTS % 1) * 3) / JOLTS);
  return {
    rift: jolt, shake: b > 0 && b < 1 && (b * JOLTS % 1) < 0.34 ? 2 - Math.floor((b * JOLTS % 1) * 6) : 0,
    part, s, call: span(INTRO.call, INTRO.leap), leap: span(INTRO.leap, INTRO.fall), u, depth: FALL * left * left,
    glare: Math.max(0, 1 - Math.abs(s - INTRO.fall) / (s < INTRO.fall ? 0.3 : 0.6)),
  };
}

// The line that stands at second s, and how far its time has gone: [text, 0 to 1], or null.
export function lineAt(s) {
  const l = LINES.find((q) => s >= q.from && s < q.to);
  return l ? [l.text, (s - l.from) / (l.to - l.from)] : null;
}

// The colours of the shaft so far above the first rock: the Surface with its open sky at the
// top, then the Ice Caves, the Tundra Caves and the Deep, each turning into the next.
const SPAN = FALL / 4, TURN = 110;
export function fallPalette(depth) {
  const i = Math.max(0, Math.min(3, Math.floor(depth / SPAN))), here = BIOMES[i], into = depth - i * SPAN;
  let pal = here;
  if (i < 3 && into > SPAN - TURN) {                    // near the biome above: its colours come in
    const t = (into - (SPAN - TURN)) / TURN, above = BIOMES[i + 1];
    pal = { ...(t < 0.5 ? here : above), rock: here.rock.map((c, k) => hexMix(c, above.rock[k], t)) };
    for (const k of ['bg', 'far', 'wall', 'wallRim', 'accent', 'glow', 'sky']) pal[k] = hexMix(here[k], above[k], t);
  }
  if (i === 3) {                                        // the top of the fall: under the open sky
    const open = Math.min(1, Math.max(0, (into - SPAN * 0.25) / (SPAN * 0.5)));
    if (open > 0) pal = { ...pal, open, bg: hexMix(pal.bg, OPEN.bg, open), far: hexMix(pal.far, OPEN.far, open), glow: hexMix(pal.glow, OPEN.glow, open) };
  }
  return pal;
}
