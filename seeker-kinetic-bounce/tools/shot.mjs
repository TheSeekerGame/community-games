// Renders one frame without a browser, for looking at the picture:
//   node tools/shot.mjs [seed] [ticks] [viewHeight] [bot | press ticks, comma separated] [stage] [window] [show]
// window is title, today (the window SINGLE PLAYER), pause, over, share, settings (the options; paused: under a paused run), feedback, privacy, link (LINK A WALLET), credits, help, touch (the help for fingers), codex, found, marks, top, sprints, yesterday (pages of
// TOP 10), submit, wallet (SUBMIT before and after a wallet is linked), together, bots, room, climb (climbing together), restart or leave (the last two are the questions before a run is given
// up) and is drawn instead of the display.
// The title brings its own quiet scene: seed and stage do not matter there, ticks turn the rock.
// show puts things into the picture, comma separated:
//   flood=70      the flood that many pixels below the seeker
//   card=shell    the panel of that power-up (shell, attune, still, visor, surge, heart)
//   enemies       a bat and a raven above the seeker
//   growths       three growths on the walls beside and above the seeker
//   bar=0.5       the bar of the stage filled that far (0 to 1)
//   dark          the world without its light and shadow
//   window=1920x930   the whole browser window of that size in device pixels, with the
//                 backdrop around the game; sunk=400 lets the backdrop sink that far
// Writes shots/shot-<seed>-s<stage>-<ticks>[-window][-show].png at three times the size (a whole window: twice).
import { goalRows } from '../src/codex.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRun, step, warpToStage } from '../src/sim.js';
import { paletteAt, stageBase, stageRoute } from '../src/stages.js';
import { makeFb, fitView, fitWindow } from '../src/render/fb.js';
import { makeSpace, drawSpace } from '../src/render/space.js';
import { makeCamera, updateCamera, drawWorld } from '../src/render/world.js';
import { drawAim } from '../src/render/aim.js';
import { T } from '../src/tuning.js';
import { drawHud, drawWindow, wrap, HELP, HELP_MENUS, HELP_TOUCH, CREDITS } from '../src/render/hud.js';
import { createFx, fxEvents, fxTick, drawFx } from '../src/render/fx.js';
import { makeLight, lightEvents, lightTick, litPalette, drawLight } from '../src/render/light.js';
import { drawHero } from '../src/render/hero.js';
import { drawCreatures } from '../src/render/creatures.js';
import { predictPath } from '../src/sim.js';
import { quietRun, TITLE_DROP } from '../src/title.js';
import { plan } from './bot.mjs';
import { loadArt } from './art.mjs';
import { writePng } from './png.mjs';

const [seed = '1', ticks = '0', viewH = '320', how = '', stage = '1', windowName = '', show = ''] = process.argv.slice(2);
const want = Object.fromEntries(show.split(',').filter(Boolean).map((s) => [s.split('=')[0], s.split('=')[1] ?? '']));
const WINDOWS = {
  title: { plain: true, word: 2, name: 4, lines: ['BEST 18420  512 m  STAGE 3', '*SILVER MEDAL'], items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', 'kinetic bounce CODEX', 'OPTIONS / EXTRAS', 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] },
  today: { title: 'SINGLE PLAYER (PvE)', lines: ['FREE CLIMB  a shaft of your own', 'BEST 18420  512 m', '', 'DAILY  2026-11-29  one shaft for all', 'CLIMB  as high as you can', 'BEST 12310  388 m', 'SPRINT  two stages on time', 'NO BEST YET'], items: ['FREE CLIMB', 'DAILY CLIMB', 'DAILY SPRINT', 'TOP 10', 'BACK', 'HOME'], foot: 2 },
  pause: { title: 'PAUSED', lines: [], items: ['RESUME', 'RESTART', 'OPTIONS / EXTRAS', 'HOME'] },
  restart: { title: 'RESTART?', lines: ['This run ends here.', 'It does not count.'], items: ['RESTART', 'RESUME'], sel: 1 },
  leave: { title: 'GO HOME?', lines: ['This run ends here.', 'It does not count.'], items: ['HOME', 'RESUME'], sel: 1 },
  over: { title: 'RUN OVER', lines: ['SCORE 18420', 'HEIGHT 512 m', 'STAGE 3', 'NEXT: BRONZE AT 15000', '*NEW BEST', 'LOST TO THE FOG', '*2 NEW IN THE CODEX'], items: ['RETRY', 'SHARE', 'LEAVE', 'HOME'], foot: 2, sel: 2 },
  share: { title: 'SHARE', lines: ['SEEKER - kinetic bounce', '18420 points, 512 m, stage 3', '', '*IMAGE COPIED', 'Paste it into your post'], items: ['SHARE IMAGE', 'POST ON X', 'COPY IMAGE', 'BACK', 'HOME'], foot: 2, sel: 2 },
  // the ways out of a window, BACK and HOME, stand in one row at its foot (foot); under a paused run there is BACK alone
  settings: { title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC#3', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL', 'HINTS ON', 'FULLSCREEN OFF', 'NAME: ESKABE', 'TOP 10 AUTO ON', 'FEEDBACK', 'PRIVACY', 'BACK', 'HOME'], gaps: [6, 8], foot: 2 },
  paused: { title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC#3', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL', 'HINTS ON', 'NAME: ESKABE', 'TOP 10 AUTO ON', 'FEEDBACK', 'PRIVACY', 'BACK'], gaps: [5, 7], foot: 1 },
  feedback: { title: 'FEEDBACK', lines: ['Found a bug, or wish for something? Each opens a prepared issue on GitHub in a new tab.', '', 'You need a GitHub account. What you write there is public.'], items: ['REPORT A BUG', 'MAKE A WISH', 'BACK', 'HOME'], foot: 2 },
  privacy: { title: 'PRIVACY', lines: ['All you do here is kept in this browser only: no account, no cookies, no tracking.', '', 'TOP 10, SUBMIT and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address.', '', "Players of a battle royale see each other's IP address.", '', 'What you SUBMIT is public for good. With a wallet linked, TOP 10 AUTO does it for a new best.', ''], items: ['TOP 10 AUTO ON', 'NAME: ESKABE', 'UNLINK 0X5AC7-8792', 'ERASE MY DATA', 'BACK', 'HOME'], foot: 2 },
  link: { title: 'LINK A WALLET', lines: ['Only holders of a SEEKER NET seeker enter the lists.', '', 'Your wallet shares its address and signs one message. That is free and no transaction: it moves nothing.', '', 'Public for good: your address, your name, the result and the inputs of every run you enter.', '', 'CHOOSE YOUR WALLET', ''], items: ['METAMASK', 'RABBY WALLET', 'BACK', 'HOME'], foot: 2 },
  credits: { title: 'CREDITS', lines: CREDITS, items: ['BACK', 'HOME'], foot: 2 },
  help: { title: 'HELP', lines: [], keys: [...HELP, null, ...HELP_MENUS], items: ['PRACTICE', 'BACK', 'HOME'], foot: 2, sel: 1 },      // from the title; in a pause it has BACK alone
  touch: { title: 'HELP', lines: [], keys: HELP_TOUCH, items: ['PRACTICE', 'BACK', 'HOME'], foot: 2, sel: 1 },
  codex: { title: 'kinetic bounce CODEX', hall: { runs: 37, climbed: 12480, chain: 23 }, lines: ['TODAY 23450  388 m'], items: ['FOUND  (14/36)', 'MILESTONES  (31/89)', 'TOP 10', 'BACK', 'HOME'], foot: 2 },
  found: { title: 'FOUND', lines: ['ROCKS', '*RAIL BLOCK 137#4\t*MUSHROOM CAP 31#2', '*BUMPER STONE 4#0\t- - -', '*ICICLES 12#1\t*PLATE 58#3', '*EMBER BOMB 26#2\t*WINGED ROCK 2#0', 'POWER-UPS', '*SHELL 14#1\t- - -', '- - -\t*VISOR 3#0', '*SURGE 55#3\t*HEART 9#0', 'CREATURES', '*BAT 104#4\t*MOTH 41#2', 'ON THE WALLS', '*BLOOD CRYSTALS 212#4\t*THORN ROOTS 77#3', '*FROST NEEDLES 8#0\t- - -'], items: ['BACK', 'HOME'], foot: 2 },
  top: { title: 'TOP 10', crown: true, lines: ['CLIMB  2026-11-29', ''], rows: [['ESKABE', 184325, 'gold'], ['0X5AC7-8792', 131220, 'gold'], ['THE DEEP ONE', 96410, 'silver', true], ['ANNA', 61005, 'silver'], ['SEEKER 1585', 40230, 'silver'], ['BEN', 22990, 'bronze'], ['LUNA-9', 15010, 'bronze'], ['MOSS', 9925, ''], ['K', 4410, ''], ['WANDERER', 1205, '']].map(([name, value, medal, own], i) => ({ rank: String(i + 1), name, value: String(value), medal, own })).concat([null]), items: ['NEXT: SPRINT TODAY', 'BACK', 'HOME'], foot: 2 },
  sprints: { title: 'TOP 10', crown: true, lines: ['SPRINT  2026-11-29', 'CHECKING...'], rows: [['ANNA', '0:41.6', 'gold'], ['ESKABE', '0:58.2', 'gold'], ['0X5AC7-8792', '1:09.9', 'silver'], ['BEN', '1:24.0', 'bronze'], ['MOSS', '1:46.3', '']].map(([name, value, medal], i) => ({ rank: String(i + 1), name, value, medal })).concat([null, null, null, null, null, { rank: '', name: 'YOUR ENTRY', value: '2:03.1', own: true }]), items: ['NEXT: YESTERDAY', 'BACK', 'HOME'], foot: 2 },
  yesterday: { title: 'TOP 10', crown: true, lines: ['YESTERDAY  2026-11-28', ''], rows: [{ head: 'CLIMB' }, { rank: '1', name: 'ESKABE', value: '151230', medal: 'gold' }, { rank: '2', name: 'ANNA', value: '88010', medal: 'silver', own: true }, { rank: '3', name: '0X5AC7-8792', value: '31200', medal: 'bronze' }, { head: 'SPRINT' }, { rank: '1', name: 'ANNA', value: '0:44.9', medal: 'gold', own: true }, { rank: '2', name: 'BEN', value: '1:12.5', medal: 'silver' }, null, null, null, null], items: ['NEXT: ALL TIME', 'BACK', 'HOME'], foot: 2 },
  submit: { title: 'SUBMIT - TOP 10', lines: ['Only holders of a SEEKER NET seeker enter the lists.', '', 'Your wallet shares its address and signs one message. That is free and no transaction: it moves nothing.', '', 'Public for good: your address, your name, the result and the inputs of every run you enter.', '', 'CHOOSE YOUR WALLET', ''], items: ['METAMASK', 'RABBY WALLET', 'BACK', 'HOME'], foot: 2 },
  wallet: { title: 'SUBMIT - TOP 10', lines: ['AS ESKABE', '18420 points, 512 m, stage 3', '*ENTERED ON 4 OF 6 RELAYS', 'BLOCKED: EVENT TOO LARGE'], lights: ['RELAYS', ['', 'bad', 'bad', 'ok', 'ok', 'ok', 'ok'].slice(1).concat(['waiting']).slice(0, 6)], rows: [{ head: 'CLIMB  TODAY' }, { rank: '1', name: 'ANNA', value: '184325', medal: 'gold', cup: 'gold' }, { rank: '2', name: '0X5AC7-8792', value: '131220', medal: 'gold', cup: 'silver' }, { rank: '3', name: 'THE DEEP ONE', value: '96410', medal: 'silver', cup: 'bronze' }, { rank: '4', name: 'BEN', value: '61005', medal: 'silver' }, { rank: '5', name: 'SEEKER 1585', value: '40230', medal: 'silver' }, { rank: '7', name: 'ESKABE', value: '18420', medal: 'bronze', own: true }], items: ['TOP 10', 'NAME', 'OTHER WALLET', 'BACK', 'HOME'], foot: 2 },
  together: { title: 'BATTLE ROYALE (PvP)', lines: ['Climb the same shaft at the same time. The fog follows whoever leads. Nothing counts here.', '', "Players connect directly: they can see each other's IP address.", '', ''], items: ['AGAINST BOTS', 'HOST A GAME', 'HOST PRIVATELY', 'ENTER A CODE', 'NAME: ESKABE', 'JOIN OPEN GAMES', 'AMBER-FOX-27  2/4', 'DEEP-OWL-41  1/4', '- - -', 'BACK', 'HOME'], gaps: [6], foot: 2 },
  games: { title: 'OPEN GAMES', lines: ['CHOOSE A GAME'], items: ['AMBER-FOX-27  2/4', 'DEEP-OWL-41  1/4', '- - -', '- - -', '- - -', '- - -', '- - -', '- - -', 'BACK', 'HOME'], foot: 2 },
  bots: { title: 'AGAINST BOTS', lines: ['You and up to three bots in the same shaft. The fog follows whoever leads.', '', ''], items: ['BOT 1: NORMAL', 'BOT 2: HARD', 'BOT 3: OFF', 'START', 'BACK', 'HOME'], foot: 2 },
  room: { title: 'BATTLE ROYALE (PvP)', lines: ['CODE  AMBER-FOX-27', 'OPEN TO ALL', ''], rows: [{ rank: '1', name: 'ESKABE', value: 'YOU', own: true }, { rank: '2', name: 'ANNA', value: '' }, { rank: '3', name: 'SEEKER', value: '' }, null], items: ['START', 'LEAVE'] },
  climb: { title: 'CLIMB OVER', lines: ['*YOU OUTCLIMBED THEM ALL', ''], rows: [{ rank: '1', name: 'ESKABE', value: '412 m', own: true }, { rank: '2', name: 'ANNA', value: '388 m' }, { rank: '3', name: 'SEEKER', value: '120 m' }, null], items: ['ROOM', 'LEAVE', 'HOME'], foot: 2 },
  marks: { title: 'MILESTONES', lines: ['THE CLIMB'], rows: goalRows({ found: [], counts: {}, runs: 37, climbed: 12480, tally: { stage: 5, chain: 67, height: 812, score: 131220, clean: 31, wound: 44, row: 2, swift: 1, cleans: 412, points: 1830000 } }, 0), items: ['NEXT: DAILY AND SPECIAL', 'BACK', 'HOME'], foot: 2 },
  marks2: { title: 'MILESTONES', lines: ['DAILY AND SPECIAL'], rows: [...goalRows({ found: [], counts: {}, runs: 37, climbed: 12480, tally: { days: 9, sprints: 6, sprintMedal: 2, bombs: 27, rides: 1, fars: 100, lights: 3 } }, 1), ...Array(5).fill(null)], items: ['NEXT: THE CLIMB', 'BACK', 'HOME'], foot: 2 },
};
for (const name of ['top', 'sprints', 'yesterday']) { let n = 0; for (const row of WINDOWS[name].rows) { if (!row) continue; if (row.head) { n = 0; continue; } if (n < 3) row.cup = ['gold', 'silver', 'bronze'][n]; n++; } }
const bot = how === 'bot', pressAt = new Set(bot ? [] : how.split(',').filter(Boolean).map(Number));
const quiet = windowName === 'title';                   // the title is drawn over its own quiet scene
const wide = want.window ? want.window.split('x').map(Number) : null;      // the whole window: its size decides the height of the view
const fit = wide ? fitView(wide[0], wide[1]) : null;
const st = quiet ? quietRun() : createRun(Number(seed), bot ? { hearts: 99 } : {}), cam = makeCamera(), fb = makeFb(180, fit ? fit.h : Number(viewH)), art = loadArt();
if (!quiet) warpToStage(st, Number(stage));
updateCamera(cam, st, fb.h);
const fx = createFx(), light = makeLight();
let wait = -1;
for (let i = 1; i <= Number(ticks); i++) {
  let press = pressAt.has(i);
  if (bot && st.mode === 'ride') { if (wait < 0) wait = plan(st); press = wait === 0; wait--; } else if (bot) wait = -1;
  const ev = step(st, { press });
  fxEvents(fx, ev, st, paletteAt(st.stage, st.seeker.y), { shake: false, softFlash: false });
  fxTick(fx, st);
  lightEvents(light, ev, st); lightTick(light);
  updateCamera(cam, st, fb.h);
}
if ('flood' in want) { st.flood.y = st.seeker.y + Number(want.flood); cam.set = false; updateCamera(cam, st, fb.h); }
if ('enemies' in want) {
  st.enemies.push({ id: 9001, kind: 'bat', y: st.seeker.y - 56, phase: 0.3 }, { id: 9002, kind: 'raven', y: st.seeker.y - 112, phase: 1.35 });
}
if ('growths' in want) {
  st.hazards.push(
    { id: 9101, side: 0, y: st.seeker.y - 24, d: 12, h: 16, stage: st.stage },
    { id: 9102, side: 1, y: st.seeker.y - 70, d: 14, h: 18, stage: st.stage },
    { id: 9103, side: 0, y: st.seeker.y - 120, d: 10, h: 12, stage: st.stage },
  );
}
if ('bar' in want) st.maxM = Math.ceil((stageBase(st.stage) + Number(want.bar) * stageRoute(st.stage)) / T.M);      // whole metres, never less than asked for: bar=1 is full
if ('card' in want) {
  fxEvents(fx, [{ type: 'powerup', kind: want.card, x: st.seeker.x, y: st.seeker.y, points: 0 }], st, paletteAt(st.stage, st.seeker.y), { shake: false, softFlash: false });
  fx.parts = [];
  fx.cardT -= 6 * T.ANIM;                               // six animation frames on: the panel is open, embers rise in it
}
const view = { y: cam.y - (quiet ? TITLE_DROP : 0) };   // as in the game: the title's scene is drawn lower
const pal = litPalette(light, st, view.y + fb.h * T.CAM_ANCHOR);
drawWorld(fb, st, view, art, pal);
if (!('dark' in want)) { drawLight(fb, st, view.y, pal, light, false, fx.parts); drawCreatures(fb, st, Math.round(view.y), art, 'glow'); drawHero(fb, st, Math.round(view.y)); }      // as in the game: light and shadow over the world
drawAim(fb, st, view, st.fx.visor > 0 ? predictPath(st) : null);
drawFx(fb, fx, Math.round(view.y));
const win = WINDOWS[windowName];
if (win) {
  win.lines = win.lines.flatMap((l) => wrap(art.font, l, fb.w - 36));
  drawWindow(fb, art.font, win, win.sel || 0, 0);       // the questions come with BACK chosen
} else drawHud(fb, st, art.font, fx);

let pic = fb, S = 3;
if (wide) {                                             // the backdrop, and the game's picture at its place in it; at twice the size
  const win = fitWindow(wide[0], wide[1], fit), all = makeFb(win.w, win.h);
  drawSpace(all, makeSpace(), win.left, Number(want.sunk || 0), cam.y, Math.floor(st.tick / T.ANIM));
  for (let y = 0; y < fb.h; y++) all.px.set(fb.px.subarray(y * fb.w, (y + 1) * fb.w), (win.top + y) * all.w + win.left);
  pic = all; S = 2;
}
const big = new Uint8ClampedArray(pic.w * S * pic.h * S * 4), out = new Uint32Array(big.buffer);
for (let y = 0; y < pic.h * S; y++) for (let x = 0; x < pic.w * S; x++) out[y * pic.w * S + x] = pic.px[Math.floor(y / S) * pic.w + Math.floor(x / S)];
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'shots');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `shot-${seed}-s${stage}-${ticks}${windowName ? `-${windowName}` : ''}${show ? `-${show.replace(/[=,]/g, '-')}` : ''}.png`);
writePng(file, pic.w * S, pic.h * S, big);
console.log(file);
