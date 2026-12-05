// Renders the picture of a result without a browser, for looking at it:
//   node tools/result.mjs [seed] [stage] [sunk] [daily] [sprint]
// The bot climbs from that stage until the run is over; daily is a date for the shaft of a day.
// With sprint (and a daily date) it runs a sprint in that shaft to its end instead.
// Writes shots/result-<seed>-s<stage>[-sprint].png, as large as the game shares it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRun, step, warpToStage, medalFor, sprintTime, sprintMedal } from '../src/sim.js';
import { daySeed } from '../src/codex.js';
import { drawResult, RESULT } from '../src/render/result.js';
import { resultWords } from '../src/share.js';
import { plan } from './bot.mjs';
import { loadArt } from './art.mjs';
import { writePng } from './png.mjs';

const [seed = '1', stage = '1', sunk = '0', daily = '', sprint = ''] = process.argv.slice(2);
const st = createRun(sprint && daily ? daySeed(daily) : Number(seed), { sprint: !!sprint });
warpToStage(st, Number(stage));
let wait = -1, cause = '';
for (let i = 0; i < 400000 && st.mode !== 'dead' && !(st.sprint && st.sprint.done); i++) {
  let press = false;
  // a careless bot: it launches a little late now and then, so the run ends
  if (st.mode === 'ride') { if (wait < 0) wait = plan(st) + (i % 5 === 0 ? 9 : 0); press = wait === 0; wait--; } else wait = -1;
  for (const e of step(st, { press })) if (e.type === 'hurt') cause = e.cause;
}
for (let i = 0; i < 144; i++) step(st, { press: false });      // the seeker dies (or hangs in the string) before the window opens
const result = st.sprint
  ? { sprint: true, time: sprintTime(st), hits: st.sprint.hits, medal: sprintMedal(sprintTime(st)), daily }
  : { score: st.score, height: st.maxM, stage: st.stage, medal: medalFor(st.score), cause, daily };
const pic = drawResult(loadArt(), st, resultWords(result), Number(sunk)), S = RESULT.scale;
const big = new Uint8ClampedArray(pic.w * S * pic.h * S * 4), out = new Uint32Array(big.buffer);
for (let y = 0; y < pic.h * S; y++) for (let x = 0; x < pic.w * S; x++) out[y * pic.w * S + x] = pic.px[Math.floor(y / S) * pic.w + Math.floor(x / S)];
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'shots');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `result-${seed}-s${stage}${sprint ? '-sprint' : ''}.png`);
writePng(file, pic.w * S, pic.h * S, big);
console.log(file, JSON.stringify(result));
