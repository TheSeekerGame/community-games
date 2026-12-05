import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col, mix } from '../src/render/fb.js';
import { HELP, HELP_MENUS, HELP_TOUCH, CREDITS, CREDITS_MORE, HUD_H, HUD_X, HUD_Y, BUTTON_X, BUTTON_W, BUTTON_Y, UI, text, textW, wrap, layoutWindow, drawWindow, drawCard, drawHint } from '../src/render/hud.js';
import { daySeed, emptyCodex, deeds, goalRows, GOAL_PAGES, stepsPassed, tidy, ENTRIES } from '../src/codex.js';
import { createRun, step, cloneRun, nextMedal, clock, sprintMedal, nextSprintMedal } from '../src/sim.js';
import { practiceRun, createPractice, advance, stepOf, STEPS } from '../src/practice.js';
import { MUSIC_LEVEL } from '../src/audio.js';
import { KEY } from '../src/store.js';
import { pngHead } from '../src/png.js';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';
import { fakeRelays } from '../tools/fake-net.mjs';

// main.js runs here in a browser made of fakes. What the game shows is read from the picture
// it puts on the page: a window counts as shown when every pixel of its texts stands where
// drawWindow puts it. A frame is 1/12 s long, so twelve frames are a second of the game.
const art = loadArt(), { font } = art;
const SECOND = 12;
const GIVE_UP = ['This run ends here.', 'It does not count.'];
// How the game works: the second page of the help.
const HOW = { title: 'HOW IT WORKS', lines: [
  '*FREE CLIMB', 'A shaft of your own, as high as you get.',
  '*DAILY CLIMB AND SPRINT', 'One shaft a day, the same for all. The sprint: two stages against the clock.',
  '*POINTS', 'New rocks raise the multiplier, a lost heart breaks it. Each stage pays a time bonus that runs out.',
  '*MEDALS', 'Points: 15000, 40000, 120000.', 'Sprint: 1:25, 1:15, 1:00.',
  '*TOP 10', 'Holders of a SEEKER NET seeker enter their best: link a wallet once, then it goes out by itself (TOP 10 AUTO).',
  '*BATTLE ROYALE', 'Against players or bots: who climbs last wins. Among players there is no pause. Nothing counts there.',
  '*CODEX', 'All you have found and reached.',
].flatMap((p) => wrap(font, p, 180 - 36)), items: ['BACK'] };
// The ways out of a window stand in one row at its foot: BACK, and beside it HOME, which leads
// to the title. Under a paused run there is only BACK.
const out = (win, paused = false) => (paused ? { ...win, foot: 1 } : { ...win, items: [...win.items, 'HOME'], foot: 2 });
const WIN = {
  title: (lines = []) => ({ plain: true, word: 2, name: 4, lines, items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', 'kinetic bounce CODEX', 'OPTIONS / EXTRAS', 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] }),
  pause: { title: 'PAUSED', lines: [], items: ['RESUME', 'RESTART', 'OPTIONS / EXTRAS', 'HOME'] },
  restart: { title: 'RESTART?', lines: GIVE_UP, items: ['RESTART', 'RESUME'] },
  leave: { title: 'GO HOME?', lines: GIVE_UP, items: ['HOME', 'RESUME'] },
  // opened from the title it leads on to the practice shaft; under a run (paused) it has no HOME
  help: (full = false, title = false, paused = !title) => out({ title: 'HELP', lines: [], keys: [...HELP.filter(([keys]) => full || keys[0] !== 'F'), null, ...HELP_MENUS], items: title ? ['HOW IT WORKS', 'PRACTICE', 'BACK'] : ['HOW IT WORKS', 'BACK'] }, paused),
  // three groups, a gap before the second (the name) and the third (FEEDBACK); with fullscreen there is one item more before them
  // from the title the third group ends with INTRO: under a run the intro would end the run
  settings: (items, hints = 'HINTS ON', paused = false, auto = 'TOP 10 AUTO ON') => out({ title: 'OPTIONS / EXTRAS', lines: [], items: [...items, hints, 'NAME: - - -', auto, 'FEEDBACK', 'PRIVACY', ...(paused ? [] : ['INTRO']), 'BACK'], gaps: [items.length + 1, items.length + 3] }, paused),
  // playing alone: a shaft of one's own, and the shaft of the day with its two ways
  single: (day, own = 'NO BEST YET', climb = 'NO BEST YET', sprint = 'NO BEST YET') => out({ title: 'SINGLE PLAYER (PvE)', lines: ['FREE CLIMB  a shaft of your own', own, '', `DAILY  ${day}  one shaft for all`, 'CLIMB  as high as you can', climb, 'SPRINT  two stages on time', sprint], items: ['FREE CLIMB', 'DAILY CLIMB', 'DAILY SPRINT', 'TOP 10', 'BACK'] }),
  credits: out({ title: 'CREDITS', pages: true, lines: CREDITS.flatMap((p) => wrap(font, p, 180 - 36)), items: ['NEXT: THE LISTS', 'BACK'] }),
  // the flood ends the runs of these tests, and none of them ends below an earlier best
  over: (b, last = '*NEW BEST', more = ['LOST TO THE FOG'], title = 'RUN OVER') => ({ title, lines: [`SCORE ${b.score}`, `HEIGHT ${b.height} m`, `STAGE ${b.stage}`, ...next(b.score), last, ...more], items: ['RETRY', 'SHARE', 'LEAVE', 'HOME'], foot: 2 }),
};
// Below a gold medal the end of a run names the next one and what it costs.
function next(score) { const m = nextMedal(score); return m ? [`NEXT: ${m[0].toUpperCase()} AT ${m[1]}`] : []; }
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.face, UI.edge, UI.dim, UI.line].map(col));      // text, muted text, good news, the faces of caps, the gold of frames and diamonds, unlit bars, the ways out at a window's foot

// Whether something stands in the picture: draw(probe) draws it alone into an empty picture,
// and every pixel it paints in one of the inks must be the same in the game's picture.
function stands(game, draw, inks = INKS) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h);
  draw(probe);
  let n = 0;
  for (let i = 0; i < probe.px.length; i++) {
    if (!inks.has(probe.px[i])) continue;
    if (pic.px[i] !== probe.px[i]) return false;
    n++;
  }
  return n > 0;
}

// Whether the picture shows this window with this item chosen.
const shows = (game, win, sel = 0) => stands(game, (probe) => drawWindow(probe, font, win, sel, Math.floor(game.now * 12 / 1000)));

// Whether a text stands in the picture with its cell's top left at (x, y).
const reads = (game, str, x, y, hex) => stands(game, (probe) => text(probe, font, str, x, y, col(hex)), new Set([col(hex)]));

// Whether a field of the display reads exactly this text: in the strip, from column x0 up to
// column x1, the ink stands where the text has it and nowhere else. The score is right-aligned:
// without the "nowhere else", every score that ends in 0 would pass for 0.
function field(game, str, x, hex, x0, x1) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h), ink = col(hex);
  text(probe, font, str, x, HUD_Y, ink);
  let n = 0;
  for (let y = 0; y < HUD_H; y++) for (let i = y * pic.w + x0; i < y * pic.w + x1; i++) {
    if ((pic.px[i] === ink) !== (probe.px[i] === ink)) return false;
    if (probe.px[i] === ink) n++;
  }
  return n > 0;
}

// Whether the picture shows a run with its display: the strip, its line and a button in it.
// A hit lays a bright flash over the whole picture for one frame; the display is still there.
function inRun(game) {
  const pic = game.picture, marks = [[0, UI.panel], [HUD_H * pic.w + 90, UI.line], [(BUTTON_Y + 5) * pic.w + pic.w + BUTTON_X.pause + 1, UI.face]];
  const flashed = (hex) => mix(col(hex), col('#F5FAFD'), 0.85);
  return marks.every(([i, hex]) => pic.px[i] === col(hex)) || marks.every(([i, hex]) => pic.px[i] === flashed(hex));
}
const height = (game, m) => field(game, `${m}m`, HUD_X.height - (textW(font, `${m}m`) >> 1), UI.muted, 70, 100);
// What standing on the first rock of seed 1 brings: the turning rock carries the seeker through
// a point of light within 0.6 s (since plan 35 the shaft of seed 1 has one there). A launch
// would bring height and more points; so after two seconds the score of a seeker who still
// stands is this, not 0.
const STOOD = (() => { const st = createRun(1); for (let i = 0; i < 2 * T.TPS; i++) step(st, null); return st.score; })();
const score = (game, n) => field(game, String(n), game.picture.w - HUD_X.score - textW(font, String(n)), UI.bright, game.picture.w - 52, game.picture.w - 18);
const kept = (game) => JSON.parse(game.store.get(KEY));
const best = (game) => kept(game).best;
// What the seeker has seen is kept at once. Whether nothing else is: no best values, no run counted.
function untouched(game) {
  if (!game.store.has(KEY)) return true;
  const d = kept(game);
  return d.best.score === 0 && d.codex.runs === 0 && Object.keys(d.codex.tally).length === 0 && d.daily.day === '';
}
// How many entries of the codex are found, and the line the end of a run has for those it
// found (had: how many there were before it began).
const foundN = (game) => (game.store.has(KEY) ? kept(game).codex.found.length : 0);
const news = (game, had = 0) => (foundN(game) > had ? [`*${foundN(game) - had} NEW IN THE CODEX`] : []);
// Whether a run has ended and been counted.
const counted = (game) => (game.store.has(KEY) ? kept(game).codex.runs : 0);

// Whether the end of a run is shown: its title stands where every RUN OVER window has it.
function over(game, title = 'RUN OVER') {
  // the window has four to eight lines and, unless the run was one for looking around, SHARE among its items: its height moves its title
  for (const items of [['RETRY', 'SHARE', 'LEAVE', 'HOME'], ['RETRY', 'LEAVE', 'HOME']]) for (let n = 4; n <= 8; n++) {
    const L = layoutWindow(game.picture, font, { title, lines: Array(n).fill('X'), items, foot: 2 });
    if (reads(game, title, (game.picture.w - textW(font, title)) >> 1, L.titleY, UI.bright)) return true;
  }
  return false;
}
// Lets a run go on to its end, for at most that many seconds. Whether it has ended.
function untilOver(game, seconds) {
  for (let i = 0; i < seconds * SECOND && !over(game); i++) game.frames(1);
  return over(game);
}

// Whether a panel with this title and these words stands below the display. A panel opens over
// four frames (a third of a second): before that its words are not there yet.
const PANEL_INKS = new Set([UI.bright, UI.muted].map(col));
// The window of the codex: the vault with the numbers of all runs under its niches, the lines of today below it, and
// the two ways on with how much is his. have: [runs, climbed, chain, found, steps].
function CODEX_WIN(have, lines = []) { return out({ title: 'kinetic bounce CODEX', hall: { runs: have[0], climbed: have[1], chain: have[2] }, lines, items: [`FOUND  (${have[3]}/${ENTRIES.length})`, `MILESTONES  (${have[4]}/89)`, 'TOP 10', 'BACK'] }); }
const panel = (game, title, words) => stands(game, (probe) => drawCard(probe, font, { sign: null, title, text: words }, T.CARD_TICKS >> 1), PANEL_INKS);
// Lets the game run until that panel stands, the run is over or the time is up. Returns whether the panel stood.
function untilPanel(game, title, words, seconds) {
  for (let i = 0; i < seconds * SECOND && !panel(game, title, words) && !over(game); i++) game.frames(1);
  return panel(game, title, words);
}
// What a browser has stored when the game opens.
const stored = (data) => ({ stored: { [KEY]: JSON.stringify(data) } });

// How many pixels of two pictures differ.
const differing = (a, b) => a.reduce((n, v, i) => n + (v !== b[i]), 0);
// The scarab is the one thing the game draws in this gold. How many pixels of it stand in the
// rows from y0 up to y1, and in which row and column their middle lies.
const GOLD = col('#E3C675');
function scarab(game, y0 = 0, y1 = game.picture.h) {
  const pic = game.picture;
  let n = 0, x = 0, y = 0;
  for (let i = y0 * pic.w; i < y1 * pic.w; i++) if (pic.px[i] === GOLD) { n++; x += i % pic.w; y += Math.floor(i / pic.w); }
  return { n, x: n ? x / n : 0, y: n ? y / n : 0 };
}
// How bright the world below the display is: the mean of red, green and blue (0 to 255).
function shade(game) {
  const pic = game.picture, from = (HUD_H + 1) * pic.w;
  let sum = 0;
  for (let i = from; i < pic.px.length; i++) { const q = pic.px[i]; sum += (q & 255) + ((q >>> 8) & 255) + ((q >>> 16) & 255); }
  return sum / (pic.px.length - from) / 3;
}
// Presses keys one after the other, a frame after each.
function press(game, ...codes) { for (const code of codes) { game.key(code); game.frames(1); } }
// Taps an item of the window that is shown.
function tapItem(game, win, i) {
  const r = layoutWindow(game.picture, font, win).items[i];
  game.tap(r.x + 5, r.y + 3);
  game.frames(1);
}
// A game with a run that has just begun.
async function start(options) {
  const game = await openGame(options);
  game.frames(1);
  press(game, 'Enter', 'Enter');                             // SINGLE PLAYER, FREE CLIMB
  assert.ok(inRun(game) && height(game, 0) && score(game, 0), 'a run has begun');
  return game;
}
// One launch and two seconds of flight: the seeker has climbed.
function climb(game) {
  press(game, 'Space');
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && !height(game, 0), 'the seeker has climbed');
}

test('the game opens on the title, and SINGLE PLAYER with FREE CLIMB begins a run', async () => {
  const game = await openGame();
  assert.equal(game.page.msg.hidden, true);
  game.frames(1);
  assert.ok(shows(game, WIN.title()), 'the title with its menu and the way to the help');
  assert.ok(!inRun(game));
  press(game, 'KeyR', 'KeyT');
  assert.ok(shows(game, WIN.title()), 'R and T do nothing on the title');
  press(game, 'Enter', 'Enter');
  assert.ok(inRun(game) && height(game, 0) && score(game, 0));
  assert.equal(game.store.size, 0, 'nothing is stored by starting');
});

test('R and T ask before a run is given up: RESUME is chosen and leads back into the run', async () => {
  const game = await start();
  press(game, 'KeyR');
  assert.ok(shows(game, WIN.restart, 1), 'R: the question, with RESUME chosen');
  assert.ok(!inRun(game), 'the display steps back');
  press(game, 'Space');
  assert.ok(inRun(game) && height(game, 0), 'a press out of the flow of the game ends nothing: the run goes on, not the pause');
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && height(game, 0), 'and the press that chose RESUME launches nothing');
  press(game, 'KeyP', 'KeyT');
  assert.ok(shows(game, WIN.leave, 1), 'T in the pause: the other question');
  press(game, 'KeyR', 'KeyH', 'KeyP', 'ArrowLeft', 'ArrowRight');
  game.tap(4, 4); game.tap(112, 6); game.tap(172, 6); game.tap(90, 290);
  game.blur(); game.hide(); game.show();
  game.frames(1);
  assert.ok(shows(game, WIN.leave, 1), 'the other key, H, P, taps beside the items, on the house and the pause and a lost focus change nothing');
  press(game, 'ArrowUp');
  assert.ok(shows(game, WIN.leave, 0));
  press(game, 'ArrowUp');
  assert.ok(shows(game, WIN.leave, 1), 'the choice wraps around');
  press(game, 'Escape');
  assert.ok(inRun(game) && height(game, 0), 'Esc is RESUME as well: the run goes on where it was');
});

test('the yes: the same key once more, or the first item, starts a new run or leads to the title', async () => {
  const game = await start();
  climb(game);
  press(game, 'KeyR', 'KeyR');
  assert.ok(inRun(game) && height(game, 0) && score(game, 0), 'R, R: a new run');
  climb(game);
  press(game, 'KeyP', 'ArrowDown', 'Enter');
  assert.ok(shows(game, WIN.restart, 1), 'RESTART in the pause asks too');
  press(game, 'ArrowUp', 'Enter');
  assert.ok(inRun(game) && height(game, 0) && score(game, 0), 'its first item: a new run');
  climb(game);
  press(game, 'KeyT', 'KeyT');
  assert.ok(shows(game, WIN.title()), 'T, T: the title');
  press(game, 'Enter', 'Enter');
  climb(game);
  press(game, 'Escape', 'ArrowUp', 'Enter');
  assert.ok(shows(game, WIN.leave, 1), 'HOME in the pause asks too');
  press(game, 'Enter');
  assert.ok(inRun(game) && !height(game, 0), 'RESUME, which is chosen: the run goes on, even when the pause asked');
  press(game, 'KeyT', 'ArrowUp', 'Enter');
  assert.ok(shows(game, WIN.title()), 'its first item: the title');
  assert.ok(untouched(game), 'four runs given up: nothing of them is stored');
});

test('in a run the pearls of the aim stand in the shaft, in the light of the display', async () => {
  const game = await start();
  game.frames(4);                                              // the scene of the title has turned into the run (the pearls turn with the rock: in this picture four of them stand whole)
  const pic = game.picture, mint = col('#ABE3D9');
  let n = 0;
  for (let y = HUD_H + 12; y < pic.h; y++) for (let x = T.WALL; x < pic.w - T.WALL; x++) if (pic.px[y * pic.w + x] === mint) n++;
  assert.ok(n >= 4, `${n} pixels of the aim's light`);
});

test('the buttons of the display ask too, and a tap on one launches nothing', async () => {
  const game = await start();
  game.tap(112, 6); game.frames(1);
  assert.ok(shows(game, WIN.leave, 1), 'the house');
  tapItem(game, WIN.leave, 1);
  assert.ok(inRun(game), 'a tap on RESUME: straight back into the run');
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && height(game, 0) && score(game, STOOD), 'back in the run the seeker still stands: the tap on the button was no launch');
  for (const [x, y] of [[98, 0], [113, 0], [98, 22], [113, 22]]) {      // the corners of the house's target
    game.tap(x, y); game.frames(1);
    assert.ok(shows(game, WIN.leave, 1), `a tap at (${x}, ${y})`);
    press(game, 'Escape');
  }
  for (const [x, y] of [[114, 0], [129, 0], [114, 22], [129, 22]]) {      // and of the turning arrow's
    game.tap(x, y); game.frames(1);
    assert.ok(shows(game, WIN.restart, 1), `a tap at (${x}, ${y})`);
    press(game, 'Escape');
  }
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && height(game, 0), 'still no launch');
  game.tap(97, 6);                                          // one pixel beside the buttons: the playfield
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && !height(game, 0), 'a tap beside them launches');
  game.tap(125, 6); game.frames(1);
  tapItem(game, WIN.restart, 0);
  assert.ok(inRun(game) && height(game, 0) && score(game, 0), 'a tap on RESTART: a new run');
  game.tap(125, 23);                                        // one pixel below the turning arrow's target
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && !height(game, 0), 'a tap just below them launches');
});

test('the pause button pauses at once and launches nothing; a tap on the score is no button', async () => {
  const game = await start();
  for (const [x, y] of [[172, 6], [163, 0], [179, 22]]) {
    game.tap(x, y); game.frames(1);
    assert.ok(shows(game, WIN.pause, 0), `a tap at (${x}, ${y}): the pause, nothing asked`);
    press(game, 'Enter');
  }
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && height(game, 0) && score(game, STOOD), 'the seeker still stands: no tap was a launch');
  for (let i = 0; i < 20 && height(game, 0); i++) {       // the score: the playfield; a tap launches where the aim points,
    game.tap(150, 6); game.frames(SECOND);                  // which may lead back onto the same block: tap until he is off
    assert.ok(inRun(game), 'a tap on the score opens no window');
  }
  assert.ok(!height(game, 0), 'a tap on the score launches');
});

test('a run that is given up stores nothing; a run that ends sets the best values, and nothing interrupts its end', async () => {
  const game = await start();
  climb(game);
  press(game, 'KeyR', 'KeyR');
  climb(game);
  game.tap(112, 6); game.frames(1);
  tapItem(game, WIN.leave, 0);
  assert.ok(shows(game, WIN.title()), 'the title shows no best values');
  assert.ok(untouched(game));
  press(game, 'Enter', 'Enter');
  const had = foundN(game);
  press(game, 'Space');                                     // one launch, then the flood takes its three hearts
  for (let i = 0; i < 90 * SECOND && !counted(game); i++) game.frames(1);
  assert.equal(counted(game), 1, 'the run has ended within 90 seconds');
  const b = best(game);
  assert.ok(b.score > 0 && b.height > 0 && b.stage === 1);
  press(game, 'KeyR', 'KeyR', 'KeyT', 'KeyT', 'KeyP', 'Escape', 'KeyH');
  game.tap(112, 6); game.tap(125, 6); game.tap(172, 6); game.blur();
  game.frames(1);
  assert.ok(inRun(game), 'while the seeker dies no window opens');
  game.frames(2 * SECOND);
  const end = WIN.over(b, '*NEW BEST', ['LOST TO THE FOG', ...news(game, had)]);
  assert.ok(shows(game, end, 0), 'the end of the run, with the new best');
  press(game, 'KeyR', 'KeyT');
  assert.ok(shows(game, end, 0), 'R and T do nothing here');
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.help(false, false, false), 1), 'H: the help');
  press(game, 'Escape');
  assert.ok(shows(game, end, 0), 'which closes to the end of the run');
  const was = JSON.stringify(b), bestLine = `BEST ${b.score}  ${b.height} m  STAGE ${b.stage}`;
  press(game, 'Enter');
  assert.ok(inRun(game) && height(game, 0) && score(game, 0), 'RETRY, which is chosen: a new run');
  game.frames(45 * SECOND);                                 // no launch, so the flood waits: longer than the run before lasted
  assert.ok(inRun(game) && height(game, 0), 'the end of the run before does not come back');
  press(game, 'KeyT', 'KeyT');
  assert.ok(shows(game, WIN.title([bestLine])), 'the title shows the best values');
  press(game, 'Enter', 'Enter');
  press(game, 'Space');                                     // the same run once more
  assert.ok(untilOver(game, 90), 'it ends as well');
  assert.ok(shows(game, WIN.over(b, `BEST ${b.score}`), 0), 'with the same score, so this time without a new best');
  assert.equal(JSON.stringify(best(game)), was);
  assert.deepEqual([counted(game), kept(game).codex.climbed], [2, 2 * b.height], 'the codex counts both runs');
  game.frames(SECOND);                                          // the end of a run hears Enter after half a second
  press(game, 'ArrowUp', 'Enter');                              // HOME (Esc is LEAVE)
  assert.ok(shows(game, WIN.title([bestLine])), 'HOME leads from there to the title');
  press(game, 'Enter', 'Enter');
  climb(game);
  climb(game);
  press(game, 'KeyT', 'KeyT');
  assert.equal(JSON.stringify(best(game)), was, 'a later run that is given up leaves the best values as they are');
  assert.deepEqual([counted(game), kept(game).codex.climbed], [2, 2 * b.height], 'and is not counted');
});

test('no launch waits through a pause', async () => {
  for (const pausing of [['KeyP'], ['KeyR'], ['KeyH', 'Escape']]) {
    const game = await start();
    game.key('Space'); game.key(pausing[0]);                // a launch and a pause inside one frame
    game.frames(1);
    for (const code of pausing.slice(1)) press(game, code);
    const asked = pausing[0] === 'KeyR';                    // R asks first, with RESUME chosen
    assert.ok(asked ? shows(game, WIN.restart, 1) : shows(game, WIN.pause, 0), `${pausing[0]} has paused`);
    press(game, 'Enter');                                   // RESUME, in the pause and in the question
    game.frames(2 * SECOND);
    assert.ok(inRun(game) && height(game, 0) && score(game, STOOD), `after ${pausing[0]} and RESUME the seeker still stands`);
  }
  const game = await start();
  game.key('Space'); game.blur();
  game.frames(1);
  assert.ok(shows(game, WIN.pause, 0), 'a window that loses its focus pauses');
  press(game, 'Enter');
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && height(game, 0) && score(game, STOOD), 'and no launch waits there either');
  climb(await start());                                     // without a pause the same press launches, as ever
});

test('the pause: P and Esc, a lost focus and a hidden tab open it; it holds until P or RESUME', async () => {
  const game = await start();
  for (const pause of [() => game.key('KeyP'), () => game.key('Escape'), () => game.blur(), () => game.hide()]) {
    pause(); game.show(); game.frames(1);
    assert.ok(shows(game, WIN.pause, 0));
    game.frames(SECOND);
    assert.ok(shows(game, WIN.pause, 0), 'the pause holds');
    press(game, 'KeyP');
    assert.ok(inRun(game), 'P resumes as well');
  }
  press(game, 'KeyP', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, WIN.settings(['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL'], 'HINTS ON', true), 0), 'the options from the pause, with BACK alone at their foot');
  press(game, 'Escape');
  assert.ok(shows(game, WIN.pause, 2), 'and back into it, OPTIONS / EXTRAS still chosen');
});

test('the help: H opens it on the title, in a run and in the pause, and it closes to where it came from', async () => {
  const game = await openGame();
  game.frames(1);
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.help(false, true), 2), 'the keys, without fullscreen where the browser has none');
  press(game, 'ArrowUp', 'ArrowUp', 'Enter');
  assert.ok(shows(game, out(HOW), 0), 'HOW IT WORKS: the modes, the points and the medals in one place');
  assert.ok(layoutWindow(game.picture, font, out(HOW)).h <= game.picture.h, 'and it fits the smallest picture');
  press(game, 'Enter');
  assert.ok(shows(game, WIN.help(false, true), 0), 'its BACK closes into the help');
  press(game, 'ArrowDown', 'ArrowDown');
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.title()), 'H closes it');
  press(game, 'ArrowDown', 'KeyH', 'ArrowUp', 'ArrowUp', 'Enter');      // the second item of the title chosen; the help, HOW IT WORKS
  assert.ok(shows(game, out(HOW), 0));
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.title(), 1) && !shows(game, WIN.title(), 0), 'H closes HOW IT WORKS too, and the help with it: the title as he left it');
  press(game, 'ArrowUp');
  const hint = layoutWindow(game.picture, font, WIN.title()).hint;
  game.tap(hint.x + 2, hint.y + 2); game.frames(1);
  assert.ok(shows(game, WIN.help(false, true), 2), 'a tap on the hint opens it too');
  press(game, 'Enter');
  assert.ok(shows(game, WIN.title()));
  press(game, 'Enter', 'Enter', 'KeyH');
  assert.ok(shows(game, WIN.help(), 1), 'in a run');
  press(game, 'Escape');
  assert.ok(shows(game, WIN.pause, 0), 'from a run it closes into the pause');
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.help(), 1), 'in the pause');
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.pause, 0), 'and back into it');
  press(game, 'KeyH', 'ArrowUp', 'Enter', 'KeyH');              // the help of the pause, HOW IT WORKS, H
  assert.ok(shows(game, WIN.pause, 0), 'from HOW IT WORKS H leads back into the pause as well');
  const full = await openGame({ fullscreen: true });
  full.frames(1);
  press(full, 'KeyH');
  assert.ok(shows(full, WIN.help(true, true), 2), 'with fullscreen the help names F');
  press(full, 'KeyF');
  assert.equal(full.fullscreen, true, 'F switches to fullscreen');
});

test('settings are kept, and the credits say what the licences ask for', async () => {
  const game = await openGame();
  game.frames(1);
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, WIN.settings(['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL']), 0));
  press(game, 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight');
  assert.ok(shows(game, WIN.settings(['MUSIC#0', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES SOFT']), 3));
  assert.deepEqual(JSON.parse(game.store.get(KEY)).settings, { music: 0, sound: 4, shake: true, softFlash: true, hints: true, post: true });
  press(game, 'KeyM');
  assert.ok(shows(game, WIN.settings(['MUSIC#0', 'SOUND#0', 'SCREEN SHAKE ON', 'SCREEN FLASHES SOFT']), 3), 'M switches all sound off');
  press(game, 'ArrowDown', 'Enter');
  assert.ok(shows(game, WIN.settings(['MUSIC#0', 'SOUND#0', 'SCREEN SHAKE ON', 'SCREEN FLASHES SOFT'], 'HINTS OFF'), 4), 'the fifth item switches the hints');
  assert.equal(kept(game).settings.hints, false);
  press(game, 'ArrowLeft');
  assert.ok(shows(game, WIN.settings(['MUSIC#0', 'SOUND#0', 'SCREEN SHAKE ON', 'SCREEN FLASHES SOFT']), 4), 'and back on');
  press(game, 'Escape');
  const again = await openGame({ stored: Object.fromEntries(game.store) });
  again.frames(1);
  press(again, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(again, WIN.settings(['MUSIC#0', 'SOUND#0', 'SCREEN SHAKE ON', 'SCREEN FLASHES SOFT']), 0), 'the next visit finds them');
  press(again, 'Escape');
  assert.ok(shows(again, WIN.title(), 3), 'the options close to the title, OPTIONS / EXTRAS still chosen');
  press(again, 'ArrowDown', 'Enter');                          // one item on: CREDITS
  assert.ok(shows(again, WIN.credits, 0), 'the credits');
  const more = out({ title: 'CREDITS', pages: true, lines: CREDITS_MORE.flatMap((p) => wrap(font, p, 180 - 36)), items: ['NEXT: THE SEEKER', 'BACK'] });
  press(again, 'Enter');
  assert.ok(shows(again, more, 0), 'their second page: whose way and whose code the lists use');
  assert.ok(/Low Pass/.test(CREDITS_MORE.join(' ')) && /noble-secp256k1/.test(CREDITS_MORE.join(' ')));
  press(again, 'ArrowLeft');
  assert.ok(shows(again, WIN.credits, 0), 'the arrows turn them too');
  for (const win of [WIN.credits, more]) assert.ok(layoutWindow(again.picture, font, win).h <= again.picture.h, 'each page fits the smallest picture');
  press(again, 'Enter', 'Escape', 'Enter');                    // to the second page, out to the title where CREDITS is still chosen, in again
  assert.ok(shows(again, WIN.credits, 0), 'opened again they begin on their first page');
  press(again, 'ArrowDown');
  assert.ok(WIN.credits.lines.includes('*https://creativecommons.org/licenses/') && WIN.credits.lines.includes('*by/4.0/'), 'with the full address of the licence, broken after a slash');
  press(again, 'Enter');
  assert.ok(shows(again, WIN.title(), 4), 'BACK: the title, CREDITS still chosen');
});

test('music and sound in steps: arrows turn them down and up, Enter and a tap count up and wrap, M mutes both and brings them back', async () => {
  const game = await openGame();
  game.frames(1);
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  const at = (music, sound) => WIN.settings([`MUSIC#${music}`, `SOUND#${sound}`, 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL']);
  assert.ok(shows(game, at(4, 4), 0), 'both full at first');
  press(game, 'ArrowRight');
  assert.ok(shows(game, at(4, 4), 0), 'not above full');
  press(game, 'ArrowLeft');
  assert.ok(shows(game, at(3, 4), 0), 'one step down');
  assert.equal(kept(game).settings.music, 3, 'the step is kept as a number');
  press(game, 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
  assert.ok(shows(game, at(0, 4), 0), 'down to off, not below');
  press(game, 'Enter');
  assert.ok(shows(game, at(1, 4), 0), 'Enter: one step up');
  press(game, 'ArrowDown');
  tapItem(game, at(1, 4), 1);
  assert.ok(shows(game, at(1, 0), 1), 'a tap on full: off');
  tapItem(game, at(1, 0), 1);
  assert.ok(shows(game, at(1, 1), 1), 'and up again');
  press(game, 'KeyM');
  assert.ok(shows(game, at(0, 0), 1), 'M: both off');
  assert.deepEqual([kept(game).settings.music, kept(game).settings.sound], [0, 0]);
  press(game, 'KeyM');
  assert.ok(shows(game, at(1, 1), 1), 'M again: the steps from before');
  press(game, 'KeyM', 'ArrowRight', 'KeyM');
  assert.ok(shows(game, at(0, 0), 1), 'a step turned up in between: M mutes, as something is on');
  press(game, 'KeyM');
  assert.ok(shows(game, at(0, 1), 1), 'and brings back that step');
  press(game, 'KeyM', 'ArrowLeft', 'KeyM');
  assert.ok(shows(game, at(4, 4), 1), 'a step set by hand while all is off: the steps M took are forgotten, M brings both to full');
  press(game, 'ArrowDown', 'ArrowRight');
  assert.ok(shows(game, WIN.settings(['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE OFF', 'SCREEN FLASHES FULL']), 2), 'the other items still switch with the arrows');
});

test('S is no key of the game any more: it changes nothing in the picture, on the title or in a run, and the help has no row for it', async () => {
  const pictures = async (keys) => {
    const game = await openGame(), seen = [];
    game.frames(1);
    press(game, ...keys);
    game.frames(2);
    seen.push(game.picture.px.slice());                     // the title
    press(game, 'Enter', 'Enter');
    press(game, ...keys);
    game.frames(2);
    assert.ok(inRun(game) && height(game, 0), 'the run stands as it began');
    seen.push(game.picture.px.slice());                     // a run
    press(game, 'KeyP');
    press(game, ...keys);
    assert.ok(shows(game, WIN.pause, 0));
    seen.push(game.picture.px.slice());                     // the pause
    return seen;
  };
  const withS = await pictures(['KeyS']), without = await pictures(['KeyQ']);      // Q never was a key of the game
  assert.deepEqual(withS.map((px, i) => differing(px, without[i])), [0, 0, 0], 'no panel, no window, nothing: pixel for pixel the picture of a game in which S was not pressed');
  assert.ok(differing(withS[0], withS[1]) > 1000 && differing(withS[1], withS[2]) > 1000, 'and these pictures can differ');
  assert.ok(HELP.every(([keys]) => !keys.includes('S')), 'the help names no S');
  assert.deepEqual(HELP.map(([keys]) => keys[0]), ['SPACE', 'HOLD', 'P', 'R', 'T', 'M', 'F', 'H']);
});

// The level of the music: half (the level of each colour lies on the faders of its deck).
const LEVEL = MUSIC_LEVEL;
const about = (a, b) => Math.abs(a - b) < 1e-9;

test('the music steps back in the pause and in the question', async () => {
  const game = await start();
  game.frames(1);
  assert.ok(about(game.sound.music(), LEVEL), `in a run the music has its level: ${game.sound.music()}`);
  press(game, 'KeyP');
  assert.ok(about(game.sound.music(), 0.4 * LEVEL));
  press(game, 'KeyR');
  assert.ok(about(game.sound.music(), 0.4 * LEVEL), 'in the question as in the pause');
  press(game, 'Escape', 'Enter');
  assert.ok(about(game.sound.music(), LEVEL));
});

test('the stage names the piece: the title plays the first, a run that of its biome, a new run in the same stage changes nothing', async () => {
  const game = await openGame({ search: '?seed=1&stage=3', music: true });
  game.frames(1);
  assert.equal(game.sound.ctx, null, 'no sound before the first input');
  press(game, 'ArrowDown');                                 // the first input, still on the title
  await game.music();
  game.frames(SECOND);
  assert.deepEqual(game.sound.told(), ['play KINETIC DEEP']);
  press(game, 'ArrowUp', 'Enter', 'Enter');                 // a run, begun in stage 3
  assert.ok(inRun(game) && reads(game, 'S3', HUD_X.stage, HUD_Y, UI.muted));
  game.frames(SECOND);
  assert.deepEqual(game.sound.told().slice(1), ['play KINETIC ICE']);
  press(game, 'KeyR', 'KeyR');
  game.frames(SECOND);
  press(game, 'KeyP', 'KeyP', 'KeyH', 'Escape', 'Enter');
  assert.deepEqual(game.sound.told().slice(1), ['play KINETIC ICE'], 'a new run in the same stage, a pause and the help: the piece plays on');
  press(game, 'KeyM');
  assert.deepEqual(game.sound.told().slice(2), ['stop'], 'M: all sound off, the music comes to rest');
  press(game, 'KeyM');
  assert.deepEqual(game.sound.told().slice(3), ['play KINETIC ICE'], 'and on again');
  press(game, 'KeyT', 'KeyT');
  assert.ok(shows(game, WIN.title()));
  game.frames(SECOND);
  assert.deepEqual(game.sound.told().slice(4), ['play KINETIC DEEP'], 'the title again: its piece');
  assert.equal(game.sound.ctx.sampleRate, 48000, 'the sound runs at 48 kHz, as in the studio');
});

test('a run in a later stage begins there again, the tallest picture works the same', async () => {
  const game = await openGame({ search: '?seed=1&stage=3', height: 1300 });
  game.frames(1);
  press(game, 'Enter', 'Enter');
  assert.equal(game.picture.h, 400);
  assert.ok(inRun(game) && reads(game, 'S3', HUD_X.stage, HUD_Y, UI.muted) && !height(game, 0), 'on the first block of stage 3, far up');
  press(game, 'KeyR');
  assert.ok(shows(game, WIN.restart, 1));
  press(game, 'KeyR');
  assert.ok(inRun(game) && reads(game, 'S3', HUD_X.stage, HUD_Y, UI.muted), 'again in stage 3');
});

test('a missing image ends in a message, not in an empty picture', async () => {
  const said = [], error = console.error;
  console.error = (err) => said.push(String(err));          // the game also tells the console
  try {
    const game = await openGame({ missing: 'assets/font/PixelFont2.png' });
    assert.equal(game.page.msg.hidden, false);
    assert.match(game.page.msg.textContent, /^Could not load assets\/font\/PixelFont2\.png\. Start the game through a local server/);
    assert.deepEqual(said, ['Error: Could not load assets/font/PixelFont2.png']);
  } finally {
    console.error = error;
  }
});

// The picture four frames after a run has gone on, when it was held up for `wait` frames
// between the keys of `open` and those of `close`. The seeker is in flight all the while.
async function after(wait, open, close) {
  const game = await start();
  press(game, 'Space');
  game.frames(3);
  press(game, ...open);
  game.frames(wait);
  press(game, ...close);
  assert.ok(inRun(game));
  game.frames(4);
  return game.picture.px.slice();
}

test('under a window the run stands still: however long it was open, the run goes on from the same picture', async () => {
  const windows = [
    ['the pause', ['KeyP'], ['KeyP']],
    ['the question', ['KeyR'], ['Escape', 'Enter']],
    ['the help', ['KeyH'], ['Escape', 'Enter']],
    ['the settings', ['KeyP', 'ArrowDown', 'ArrowDown', 'Enter'], ['Escape', 'KeyP']],      // they close into the pause with OPTIONS / EXTRAS chosen: P resumes
  ];
  for (const [name, open, close] of windows) {
    assert.equal(differing(await after(36, open, close), await after(1, open, close)), 0, `three seconds under ${name} change nothing`);
  }
  assert.ok(differing(await after(36, [], []), await after(1, [], [])) > 1000, 'the same three seconds in the run itself change the picture');
});

test('a run begun in a later stage is for looking around: its end sets no best values', async () => {
  const game = await openGame({ search: '?seed=1&stage=2' });
  game.frames(1);
  press(game, 'Enter', 'Enter');
  press(game, 'Space');
  assert.ok(untilOver(game, 120), 'the run has ended');
  assert.equal(game.store.size, 0, 'and nothing is stored');
});

test('a window that changes its size: the picture follows at once, the question holds, a tap finds RESUME at its new place', async () => {
  const game = await start({ width: 360, height: 780, dpr: 3 });        // a phone, upright
  assert.equal(game.picture.h, 390);
  game.tap(112, 6); game.frames(1);
  assert.ok(shows(game, WIN.leave, 1), 'a tap lands where it is meant, at three device pixels per pixel');
  game.resize(360, 600);
  assert.equal(game.picture.h, 300, 'the picture is drawn anew without waiting for a frame');
  assert.ok(shows(game, WIN.leave, 1), 'the question holds');
  tapItem(game, WIN.leave, 1);
  assert.ok(inRun(game) && height(game, 0) && score(game, 0), 'RESUME, at its new place');
  game.resize(360, 780);
  assert.ok(game.picture.h === 390 && inRun(game), 'in a run as well');
  climb(game);
});

test('with locked storage the game runs on its defaults, and settings still switch', async () => {
  const game = await start({ locked: true });
  press(game, 'KeyP', 'ArrowDown', 'ArrowDown', 'Enter', 'Enter');
  assert.ok(shows(game, WIN.settings(['MUSIC#0', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL'], 'HINTS ON', true), 0), 'a setting switches although nothing can be kept');
  press(game, 'Escape');
  assert.ok(shows(game, WIN.pause, 2), 'the options close into the pause, OPTIONS / EXTRAS still chosen');
  press(game, 'ArrowUp', 'ArrowUp', 'Enter');                  // RESUME
  assert.ok(inRun(game));
  assert.equal(game.store.size, 0);
  assert.equal(game.page.msg.hidden, true, 'and there is no message');
});

test('a failure in the middle of a run ends in a message, and the game asks for no further frame', async () => {
  const said = [], error = console.error;
  console.error = (err) => said.push(String(err));          // the game also tells the console
  try {
    const game = await start();
    game.breakCanvas('The canvas is gone');
    game.frames(1);
    assert.equal(game.page.msg.hidden, false);
    assert.equal(game.page.msg.textContent, 'Something went wrong: The canvas is gone');
    assert.throws(() => game.frames(1), /^Error: The game has stopped: Something went wrong: The canvas is gone$/, 'the loop has ended');
    game.key('Enter'); game.key('KeyP'); game.resize(540, 1300);      // keys are dead, and a new size is taken quietly
    assert.deepEqual(said, ['Error: The canvas is gone']);
  } finally {
    console.error = error;
  }
});

test('a launch that comes as the run ends does not skip its end; half a second later RETRY answers', async () => {
  const game = await start();
  press(game, 'Space');
  assert.ok(untilOver(game, 90), 'the run has ended');
  const b = best(game);
  assert.deepEqual(news(game), ['*1 NEW IN THE CODEX'], 'the growth of the Deep, which he saw');
  const end = WIN.over(b, '*NEW BEST', ['LOST TO THE FOG', '*1 NEW IN THE CODEX']);
  press(game, 'Space', 'Enter');
  tapItem(game, end, 0);
  assert.ok(shows(game, end, 0), 'the window stays, and RETRY stays chosen');
  press(game, 'ArrowDown');
  assert.ok(shows(game, end, 1), 'the other keys work at once');
  press(game, 'ArrowUp');
  game.frames(Math.ceil(0.5 * SECOND));
  press(game, 'Space');
  assert.ok(inRun(game) && height(game, 0) && score(game, 0), 'then the same key begins a new run');
  // the new run stands in its own light: nothing of the dark that sank over the end of the last one lies on it
  game.frames(SECOND);
  const again = shade(game), gold = scarab(game, HUD_H).n;
  const fresh = await start();
  fresh.frames(SECOND);
  assert.ok(Math.abs(again - shade(fresh)) < 0.1 * shade(fresh), `a second in, the world is as bright as that of a first run (${again.toFixed(1)}, a first run ${shade(fresh).toFixed(1)})`);
  assert.equal(gold, 0, 'and the scarab does not hover over a place where nobody fell');
});

test('a tap beside the picture launches in a run and chooses nothing on a window', async () => {
  const game = await openGame();
  game.frames(1);
  game.tapBeside(); game.frames(1);
  assert.ok(shows(game, WIN.title()), 'the title stays');
  press(game, 'Enter', 'Enter');
  assert.ok(inRun(game) && height(game, 0));
  game.tapBeside();
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && !height(game, 0), 'the seeker has launched and climbed');
  press(game, 'KeyP');
  game.tapBeside(); game.frames(1);
  assert.ok(shows(game, WIN.pause), 'the pause holds');
});

test('the button held winds the block up and launches when it comes up; a pause lets go for the player', async () => {
  const game = await start();
  game.down('Space');
  game.frames(2);                                           // 16 ticks: a launch would have carried him 3 m by now
  assert.ok(inRun(game) && height(game, 0), 'while the button is down the seeker stands');
  game.up('Space');
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && !height(game, 0), 'let go, he has launched and climbed');
  const long = await start();
  long.down('Space');
  long.frames(3 * SECOND);
  assert.ok(inRun(long) && height(long, 0), 'held for three seconds he still stands, however the rock turns');
  const again = await start();
  again.down('Space');
  again.frames(3);
  press(again, 'KeyP');
  assert.ok(shows(again, WIN.pause));
  again.up('Space');
  press(again, 'KeyP');
  again.frames(2 * SECOND);
  assert.ok(inRun(again) && height(again, 0), 'the pause took the button: nothing launches after it');
  const other = await start();
  other.down('Space');
  other.frames(3);
  other.up('KeyM');                                         // another key coming up is not the button
  other.frames(SECOND);
  assert.ok(inRun(other) && height(other, 0), 'he still holds on');
});

test('a pause right after a press launches nothing when the run goes on', async () => {
  for (const hz of [60, 144, 12]) {
    const game = await start();
    game.down('Space');
    game.frames(1, 1000 / hz);                              // one frame: one or two ticks at 60 Hz
    press(game, 'Escape');
    assert.ok(shows(game, WIN.pause));
    game.up('Space');
    press(game, 'Escape');
    game.frames(2 * SECOND);
    assert.ok(inRun(game) && height(game, 0), `${hz} Hz: he still stands`);
  }
});

test('two keys held are the button twice: letting one go launches nothing, letting the last go does', async () => {
  const game = await start();
  game.down('Space'); game.frames(1);
  game.down('ArrowUp'); game.frames(1);
  game.up('Space');
  game.frames(1);
  assert.ok(inRun(game) && height(game, 0), 'ArrowUp is still down');
  game.up('ArrowUp');
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && !height(game, 0), 'the last key up: he has launched');
});

test('the codex on the title: the numbers, what was found and the milestones, each window closing into the one before with the item that opened it chosen', async () => {
  const CODEX = CODEX_WIN, none = [0, 0, 0, 0, 0];
  const game = await openGame();
  game.frames(1);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, CODEX(none), 0), 'the third item of the title');
  game.frames(2 * SECOND);
  const frame = layoutWindow(game.picture, font, CODEX(none));
  assert.ok(scarab(game, frame.y - 15, frame.y).n >= 20 && scarab(game, frame.y).n === 0, 'the scarab has flown over from the name and sits on the frame of the window, nothing of it inside');
  // The vault of the game holds the seeker himself: one of the pictures in which he stands idle,
  // twice its size, on the plinth of the middle niche. (The windows of these tests are drawn
  // without him, and shows() looks only at the inks of words: it cannot miss him.)
  const pic = game.picture, floor = frame.hallY + 46 - 9;      // the top of the plinths
  const stood = art.idle.map((sp) => {
    let same = 0, all = 0;
    const x0 = (pic.w >> 1) - sp.w, y0 = floor - 2 * sp.h + 3;
    for (let j = 0; j < 2 * sp.h; j++) for (let i = 0; i < 2 * sp.w; i++) {
      const c = sp.px[(j >> 1) * sp.w + (i >> 1)];
      if (c) { all++; if (pic.px[(y0 + j) * pic.w + x0 + i] === c) same++; }
    }
    return all > 200 ? same / all : 0;
  });
  assert.ok(Math.max(...stood) > 0.95, `the seeker stands in the middle niche, twice his size (the picture of him that fits best fits with ${Math.round(Math.max(...stood) * 100)} % of its pixels)`);
  press(game, 'Enter');
  const blank = out({ title: 'FOUND', pages: true, lines: ['ROCKS', ...Array(4).fill('- - -\t- - -'), 'POWER-UPS', ...Array(3).fill('- - -\t- - -'), 'ON THE WALLS', ...Array(2).fill('- - -\t- - -')], items: ['NEXT: CREATURES', 'BACK'] });      // two in a line
  assert.ok(shows(game, blank, 0), 'nothing found yet: every name is kept back');
  const living = out({ title: 'FOUND', pages: true, lines: ['CREATURES', ...Array(Object.keys(T.CREATURES).length >> 1).fill('- - -\t- - -'), ...(Object.keys(T.CREATURES).length % 2 ? ['- - -'] : [])], items: ['NEXT: ROCKS AND POWERS', 'BACK'] });      // two in a line; an odd one out stands alone
  press(game, 'Enter');
  assert.ok(shows(game, living, 0), 'its second page: what lives in the shaft');
  press(game, 'ArrowRight');
  assert.ok(shows(game, blank, 0), 'the arrows turn its pages too');
  const [left, right] = layoutWindow(game.picture, font, blank).arrows;
  assert.ok(left.d === -1 && right.d === 1 && left.x < 30 && right.x > 150, 'a small arrow at each side of the title says that there are pages');
  for (const tip of [left.x, right.x + 2]) assert.equal(game.picture.px[(left.y + 2) * game.picture.w + tip], col(UI.line), 'its tip points outward, in the ink of the frame');
  game.tap(right.x + 1, right.y + 2, true); game.frames(1);
  assert.ok(shows(game, living, 0), 'a tap on the right one turns forward');
  const back = layoutWindow(game.picture, font, living).arrows[0];      // this page is taller: its title stands elsewhere
  game.tap(back.x + 1, back.y + 2, true); game.frames(1);
  assert.ok(shows(game, blank, 0), 'and on the left one back');
  press(game, 'ArrowLeft');
  assert.ok(shows(game, living, 0));
  press(game, 'Escape');
  assert.ok(shows(game, CODEX(none), 0), 'Esc closes into the codex');
  press(game, 'ArrowDown', 'Enter');
  const goals = (codex, page) => out({ title: 'MILESTONES', pages: true, lines: [GOAL_PAGES[page]], rows: [...goalRows(codex, page), ...Array(12).fill(null)].slice(0, 12), items: [`NEXT: ${GOAL_PAGES[1 - page]}`, 'BACK'] });
  const asked = goals(emptyCodex(), 0);
  assert.ok(shows(game, asked, 0) && asked.rows[1].name === 'CHAIN  0 OF 50', 'the first page: every goal with how far it has come and its next step');
  press(game, 'Enter');
  assert.ok(shows(game, goals(emptyCodex(), 1), 0), 'NEXT turns to the second page');
  press(game, 'ArrowLeft');
  assert.ok(shows(game, asked, 0), 'and an arrow turns back');
  press(game, 'Enter', 'ArrowDown', 'Enter', 'Enter');      // to the second page, BACK into the codex where MILESTONES is still chosen, in once more
  assert.ok(shows(game, asked, 0), 'left on its second page and opened again, it begins with the first');
  press(game, 'ArrowDown');
  press(game, 'Enter');
  assert.ok(shows(game, CODEX(none), 1), 'BACK closes into the codex as well, MILESTONES still chosen');
  tapItem(game, CODEX(none), 0);
  assert.ok(shows(game, blank, 0), 'a tap opens a window too');
  tapItem(game, blank, 1);                                  // BACK, below the item that turns the page
  assert.ok(shows(game, CODEX(none), 0), 'its BACK closes into the codex, FOUND chosen');
  tapItem(game, CODEX(none), 3);
  assert.ok(shows(game, WIN.title(), 2), 'and BACK leads to the title, the codex still chosen');
  assert.equal(game.store.size, 0, 'looking stores nothing');
  const codex = { ...emptyCodex(), runs: 37, climbed: 12480, chain: 23, seen: ['rail', 'bat', 'growth1', 'plate'], found: ['rail', 'surge', 'bat', 'growth1'], marks: ['icecaves', 'chain'] };
  const old = await openGame({ search: '?seed=1&day=2026-11-21', ...stored({ codex, daily: { day: '2026-11-21', score: 23450, height: 388, stage: 3 } }) });
  old.frames(1);
  press(old, 'ArrowDown', 'ArrowDown', 'Enter');
  const some = [37, 12480, 23, 4, 6];                           // the steps: stage 3, a chain of 50, 25 runs, 10000 m
  assert.ok(shows(old, CODEX(some, ['TODAY 23450  388 m']), 0), 'what was stored, with the best of today');
  press(old, 'Enter');
  assert.ok(shows(old, { ...blank, lines: blank.lines.map((l, i) => ({ 1: '*RAIL BLOCK#0\t- - -', 8: '*SURGE#0\t- - -', 10: '- - -\t*THORN ROOTS#0' }[i] || l)) }, 0), 'what was found has its name; the plate that was only seen keeps it back');
  press(old, 'Enter');
  assert.ok(shows(old, { ...living, lines: living.lines.map((l, i) => (i === 1 ? '*BAT#0\t- - -' : l)) }, 0), 'and the bat on the page of the creatures');
  press(old, 'Escape', 'ArrowDown', 'Enter');
  const kept0 = goals(JSON.parse(old.store.get(KEY) || 'null')?.codex ? tidy(JSON.parse(old.store.get(KEY)).codex) : tidy(codex), 0);
  assert.ok(shows(old, kept0, 0) && kept0.rows[0].name === 'STAGE REACHED  3 OF 5' && kept0.rows[1].name === 'CHAIN  50 OF 100', 'what the first milestones had reached is kept as steps');
  const later = await openGame({ search: '?seed=1&day=2026-11-22', ...stored({ codex, daily: { day: '2026-11-21', score: 23450, height: 388, stage: 3 } }) });
  later.frames(1);
  press(later, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(later, CODEX(some), 0), 'a day later the best of that day is not the best of today');
  // the codex closes to the title, whatever window was closed last
  press(later, 'Escape', 'ArrowUp', 'ArrowUp', 'Enter', 'Enter');      // the title with the codex chosen, up to SINGLE PLAYER, FREE CLIMB
  assert.ok(inRun(later), 'a run');
  press(later, 'KeyP', 'ArrowDown', 'ArrowDown', 'Enter', 'Escape', 'KeyT', 'KeyT');      // the settings of a pause, then the title
  press(later, 'ArrowDown', 'ArrowDown', 'Enter', 'Escape');
  assert.ok(shows(later, WIN.title(), 2), 'Esc leads from the codex to the title, the codex chosen: not to the pause, and not to what was chosen there');
});

test('what the seeker meets for the first time is named in a panel, once, and kept at once; HINTS OFF keeps the panels away', async () => {
  const game = await start();
  press(game, 'Space');
  assert.ok(untilPanel(game, 'BLOOD CRYSTALS', 'A touch costs a heart', 60), 'the growth of the Deep comes into the picture');
  assert.deepEqual(kept(game).codex.seen, ['growth0'], 'it is in the codex while the run still goes on');
  assert.deepEqual(kept(game).codex.found, ['growth0'], 'and a growth that was seen is found');
  assert.ok(untouched(game), 'and nothing else is');
  press(game, 'KeyR', 'KeyR', 'Space');                        // the same run once more
  let again = false;
  for (let i = 0; i < 60 * SECOND && !over(game); i++) { game.frames(1); again = again || panel(game, 'BLOOD CRYSTALS', 'A touch costs a heart'); }
  assert.ok(over(game) && !again, 'a run that is given up keeps what was seen: no panel the second time');
  const quiet = await start(stored({ settings: { hints: false } }));
  press(quiet, 'Space');
  let said = false;
  for (let i = 0; i < 60 * SECOND && !over(quiet); i++) { quiet.frames(1); said = said || panel(quiet, 'BLOOD CRYSTALS', 'A touch costs a heart'); }
  assert.ok(over(quiet) && !said, 'with the hints off no panel names it');
  assert.deepEqual(kept(quiet).codex.seen, ['growth0'], 'but it is recorded');
  const around = await openGame({ search: '?seed=1&stage=1' });
  around.frames(1);
  press(around, 'Enter', 'Enter', 'Space');
  assert.ok(!untilPanel(around, 'BLOOD CRYSTALS', 'A touch costs a heart', 60) && over(around), 'a run for looking around says and records nothing');
  assert.equal(around.store.size, 0);
});

test('DAILY CLIMB climbs the shaft of the day: the same for the whole day, with a best of its own', async () => {
  const day = '2026-11-21', SEEN = 6 * SECOND;
  const begin = async (search, item) => {
    const game = await openGame({ search });
    game.frames(1);
    press(game, 'Enter', ...Array(item).fill('ArrowDown'), 'Enter');      // SINGLE PLAYER, then FREE CLIMB or DAILY CLIMB
    return game;
  };
  const game = await begin(`?seed=1&day=${day}`, 1);
  assert.ok(inRun(game) && height(game, 0), 'SINGLE PLAYER and DAILY CLIMB begin a run');
  game.frames(5);
  assert.ok(panel(game, "TODAY'S SHAFT", day), 'a panel says which shaft this is');
  press(game, 'Space');
  game.frames(SEEN);
  const picture = game.picture.px.slice();
  assert.ok(untilOver(game, 120), 'the run ends');
  const b = best(game);
  assert.ok(b.score > 0);
  assert.ok(shows(game, WIN.over(b, '*NEW BEST', ['*BEST OF TODAY', 'LOST TO THE FOG', ...news(game)]), 0), 'the best of today');
  assert.deepEqual(kept(game).daily, { day, score: b.score, height: b.height, stage: b.stage });
  game.frames(SECOND);
  press(game, 'Enter');                                        // RETRY: the same shaft
  assert.ok(inRun(game) && height(game, 0));
  game.frames(5);
  press(game, 'Space');                                        // the same launch at the same moment
  assert.ok(untilOver(game, 120));
  assert.ok(shows(game, WIN.over(b, `BEST ${b.score}`, [`TODAY'S BEST ${b.score}`, 'LOST TO THE FOG']), 0), 'the same shaft gives the same run: no better one');
  game.frames(SECOND);
  press(game, 'Enter');
  press(game, 'KeyR', 'KeyR');                                 // a restart stays in the shaft of the day
  game.frames(5);
  press(game, 'Space');
  assert.ok(untilOver(game, 120));
  assert.ok(shows(game, WIN.over(b, `BEST ${b.score}`, [`TODAY'S BEST ${b.score}`, 'LOST TO THE FOG']), 0), 'a restart climbs the same shaft');
  game.frames(SECOND);
  press(game, 'ArrowUp', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');      // HOME, the codex
  assert.ok(shows(game, CODEX_WIN([3, 3 * b.height, kept(game).codex.chain, kept(game).codex.found.length, stepsPassed(kept(game).codex)], [`TODAY ${b.score}  ${b.height} m`]), 0), 'the codex names it');
  press(game, 'Escape', 'ArrowUp', 'ArrowUp', 'Enter', 'Enter');      // the title with the codex still chosen, up to SINGLE PLAYER, FREE CLIMB
  assert.ok(inRun(game), 'FREE CLIMB after that begins a run of its own');
  game.frames(3);
  assert.ok(!panel(game, "TODAY'S SHAFT", day));
  press(game, 'Escape', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'KeyT');      // to the title without another word
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, CODEX_WIN([3, 3 * b.height, kept(game).codex.chain, kept(game).codex.found.length, stepsPassed(kept(game).codex)], [`TODAY ${b.score}  ${b.height} m`]), 0), 'a run that is given up changes nothing in it');
  // the seed of the day, begun with FREE CLIMB, is the same shaft; seed 1 is another
  const same = await begin(`?seed=${daySeed(day)}`, 0);
  same.frames(5);
  press(same, 'Space');
  same.frames(SEEN);
  assert.equal(differing(same.picture.px, picture), 0, 'the shaft of the day has the seed of its date');
  const other = await begin('?seed=1', 0);
  other.frames(5);
  press(other, 'Space');
  other.frames(SEEN);
  assert.ok(differing(other.picture.px, picture) > 500, 'which is not the seed the address asked for');
  // a panel stays its time, and the next one waits for it
  const queued = await openGame({ search: `?seed=1&day=${day}`, ...stored({ best: { score: 5, height: 1, stage: 1, medal: '' } }) });
  queued.frames(1);
  press(queued, 'Enter', 'ArrowDown', 'Enter');                // SINGLE PLAYER, DAILY CLIMB
  queued.frames(3);
  press(queued, 'Space');
  queued.frames(SECOND);
  assert.ok(panel(queued, "TODAY'S SHAFT", day), 'the best height is passed, and the panel of the day still stands');
  let passedAt = 0;
  for (let i = 0; i < 4 * SECOND && !passedAt; i++) { queued.frames(1); for (let h = 2; h < 30 && !passedAt; h++) if (panel(queued, 'NEW BEST', `${h} m`)) passedAt = h; }
  assert.ok(passedAt > 0, 'the panel of the best height comes when that one has closed');
  const next = await begin('?seed=1&day=2026-11-22', 1);
  next.frames(3);
  press(next, 'Space');
  next.frames(SEEN);
  assert.ok(differing(next.picture.px, picture) > 500, 'and the next day has another shaft');
});

test('the best height before a run: passing it is said in a panel, ending below it at the end of the run', async () => {
  const plain = await start();
  plain.frames(6);                                             // as the run below: the same launch in the same shaft
  press(plain, 'Space');
  let first = false;
  for (let i = 0; i < 5 * SECOND; i++) { plain.frames(1); first = first || panel(plain, 'NEW BEST', '1 m'); }
  assert.ok(!first, 'a first run passes no best height');
  assert.ok(untilOver(plain, 120));
  const run = best(plain);                                     // what this run brings, with nothing stored
  // The line of a best height stands somewhere in the picture, with its name above it.
  const line = (g, h) => { for (let y = HUD_H; y < g.picture.h; y++) if (reads(g, `BEST ${h} m`, T.WALL + 4, y, '#8A919E')) return true; return false; };
  assert.ok(!line(plain, run.height), 'with nothing stored there is no line');
  const game = await start(stored({ best: { score: 999999, height: 5, stage: 1, medal: '' } }));
  game.frames(6);                                              // the run has come out of the scene of the title
  assert.ok(line(game, 5), 'the best height is a line in the shaft');
  press(game, 'Space');
  let m = 0;
  for (let i = 0; i < 20 * SECOND && !m; i++) { game.frames(1); for (let h = 6; h < 40 && !m; h++) if (panel(game, 'NEW BEST', `${h} m`)) m = h; }
  assert.ok(m >= 6 && m <= 12, `the panel names the height at which he passed it (${m} m)`);
  let around = 0;                                              // the panel is open; below it the scarab still circles him
  for (let i = 0; i < 8; i++) { if (scarab(game, 60).n >= 10) around++; game.frames(1); }
  assert.ok(around >= 4, `the scarab circles him as he passes it (seen below the panel in ${around} of 8 pictures)`);
  assert.ok(untilOver(game, 120));
  assert.deepEqual(best(game), { score: 999999, height: run.height, stage: 1, medal: 'gold' });
  assert.ok(run.height > 5);
  assert.ok(shows(game, { title: 'RUN OVER', lines: [`SCORE ${run.score}`, `HEIGHT ${run.height} m`, 'STAGE 1', ...next(run.score), 'BEST 999999', 'LOST TO THE FOG', ...news(game)], items: ['RETRY', 'SHARE', 'LEAVE', 'HOME'], foot: 2 }, 0), 'above the old best height: no line about it');
  game.frames(SECOND);
  press(game, 'ArrowUp', 'Enter');                              // HOME
  game.frames(6);                                              // the scene of the title stands
  assert.ok(shows(game, WIN.title(['BEST 999999  ' + run.height + ' m  STAGE 1', '*GOLD MEDAL'])) && !line(game, 5) && !line(game, run.height), 'the title has no such line');
  const high = await start(stored({ best: { score: 999999, height: 500, stage: 4, medal: '' } }));
  high.frames(6);                                              // the same launch once more
  press(high, 'Space');
  let said = false;
  for (let i = 0; i < 120 * SECOND && !over(high); i++) { high.frames(1); said = said || panel(high, 'NEW BEST', `${m} m`); }
  assert.ok(over(high) && !said, 'a best height out of reach: no panel');
  assert.ok(shows(high, { title: 'RUN OVER', lines: [`SCORE ${run.score}`, `HEIGHT ${run.height} m`, 'STAGE 1', ...next(run.score), 'BEST 999999', 'LOST TO THE FOG', `${500 - run.height} m BELOW YOUR BEST`, ...news(high)], items: ['RETRY', 'SHARE', 'LEAVE', 'HOME'], foot: 2 }, 0), 'the end says how far below it he ended');
});

test('who opens the help with a finger reads of taps and buttons; with a key or the mouse, of keys', async () => {
  const FINGERS = out({ title: 'HELP', lines: [], keys: HELP_TOUCH, items: ['HOW IT WORKS', 'PRACTICE', 'BACK'] });
  const game = await openGame();
  game.frames(1);
  const hint = layoutWindow(game.picture, font, WIN.title()).hint;
  game.tap(hint.x + 2, hint.y + 2, true); game.frames(1);
  assert.ok(shows(game, FINGERS, 2), 'a finger on the hint of the title: BACK is chosen');
  const back = layoutWindow(game.picture, font, FINGERS).items[2];
  game.tap(back.x + 5, back.y + 3, true); game.frames(1);
  assert.ok(shows(game, WIN.title()), 'BACK closes it');
  game.tap(hint.x + 2, hint.y + 2); game.frames(1);
  assert.ok(shows(game, WIN.help(false, true), 2), 'the mouse on the hint: the keys');
  press(game, 'Escape', 'KeyH');
  assert.ok(shows(game, WIN.help(false, true), 2), 'the key H: the keys');
  press(game, 'Escape');
  game.tap(90, 240, true); game.frames(1);                     // a finger below the items chooses nothing
  assert.ok(shows(game, WIN.title()));
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.help(false, true), 2), 'the last input was a key: the keys again');
  press(game, 'Escape');
  tapItem(game, WIN.title(), 0);
  tapItem(game, WIN.single('2026-11-21'), 0);                  // SINGLE PLAYER, FREE CLIMB
  assert.ok(inRun(game));
  game.tap(112, 6, true); game.frames(1);                      // the house, with a finger
  assert.ok(shows(game, WIN.leave, 1), 'in a run a finger finds the buttons as before');
});

// ---- the practice shaft ----

// Whether the panel of a step of the practice shaft stands, and the way out for players with keys.
const says = (game, id) => { const s = STEPS.find((q) => q.id === id); return panel(game, s.title, s.text); };
const skipHint = (game) => stands(game, (probe) => drawHint(probe, font, 'ESC', 'SKIP'), new Set([UI.sign, UI.muted].map(col)));
// A game without a seed in its address, as a player opens it.
// (The greeting and the intro lie behind him: the browser of fakes has pressed their two keys;
// test/intro.test.mjs has them.)
async function fresh(options = {}) {
  const game = await openGame({ search: '', ...options });
  game.frames(1);
  return game;
}

test('the first FREE CLIMB leads through the practice shaft; Esc skips it, and it is not offered again', async () => {
  const game = await fresh();
  press(game, 'Enter', 'Enter');
  game.frames(5);
  assert.ok(says(game, 'launch') && skipHint(game), 'the first step, and the way out');
  assert.ok(reads(game, 'SKIP', game.picture.w + BUTTON_X.restart + BUTTON_W - (textW(font, 'SKIP') + 6) + 3, BUTTON_Y + 1, UI.sign), 'SKIP stands in the display, where house and arrow are');
  assert.ok(height(game, 0) && score(game, 0));
  assert.equal(game.store.size, 0, 'nothing is stored yet');
  game.frames(5 * SECOND);
  assert.ok(says(game, 'launch'), 'it waits for the player');
  press(game, 'Escape');
  assert.ok(inRun(game) && height(game, 0), 'Esc: a run begins');      // its seed is chance: a light on the first rock may already have paid
  game.frames(5);
  assert.ok(panel(game, 'THE CLIMB BEGINS', 'This one counts') && !says(game, 'launch') && !skipHint(game));
  assert.deepEqual([kept(game).intro, untouched(game)], [true, true], 'the practice shaft is done with, and nothing else is stored');
  press(game, 'KeyT', 'KeyT', 'Enter', 'Enter');
  game.frames(5);
  assert.ok(inRun(game) && !says(game, 'launch') && !panel(game, 'THE CLIMB BEGINS', 'This one counts'), 'the next FREE CLIMB begins a run at once');
  const again = await fresh({ stored: Object.fromEntries(game.store) });
  press(again, 'Enter', 'Enter');
  again.frames(5);
  assert.ok(inRun(again) && !says(again, 'launch'), 'and so it stays after the page is opened again');
  const today = await fresh();
  press(today, 'Enter', 'ArrowDown', 'Enter');                  // SINGLE PLAYER, DAILY CLIMB
  today.frames(3);
  assert.ok(inRun(today) && !says(today, 'launch'), 'DAILY CLIMB goes straight to its shaft');
});

test('the practice shaft from the help; SKIP in the display; a pause, a restart and the title in it', async () => {
  const game = await fresh(stored({ intro: true }));
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.help(false, true), 2), 'the help of the title has a second item');
  press(game, 'ArrowUp', 'Enter');
  game.frames(5);
  assert.ok(says(game, 'launch'), 'PRACTICE begins the practice shaft');
  press(game, 'KeyP');
  assert.ok(shows(game, WIN.pause, 0), 'it pauses like a run');
  press(game, 'KeyH');
  assert.ok(shows(game, WIN.help(), 1), 'and the help of a pause leads nowhere else');
  press(game, 'Escape', 'Enter');
  game.frames(2);
  assert.ok(says(game, 'launch'), 'RESUME: the step still stands');
  press(game, 'KeyR', 'KeyR');
  game.frames(5);
  assert.ok(says(game, 'launch') && height(game, 0), 'a restart begins the practice shaft anew');
  game.tap(game.picture.w - 8, 6, true); game.frames(1);
  assert.ok(shows(game, WIN.pause, 0), 'the pause button stays in the practice shaft and pauses it');
  press(game, 'Enter');
  game.frames(2);
  assert.ok(says(game, 'launch'), 'RESUME: the step still stands');
  game.tap(115, 6, true); game.frames(5);
  assert.ok(inRun(game) && !says(game, 'launch') && panel(game, 'THE CLIMB BEGINS', 'This one counts'), 'a finger on SKIP: the run begins');
  assert.ok(!skipHint(game));
  const leave = await fresh();
  press(leave, 'Enter', 'Enter', 'KeyT', 'KeyT');
  assert.ok(shows(leave, WIN.title()), 'T and T: the title');
  assert.equal(leave.store.size, 0);
  press(leave, 'Enter', 'Enter');
  leave.frames(5);
  assert.ok(says(leave, 'launch'), 'left unfinished, it is offered again');
  leave.tap(90, 150, true); leave.frames(1);
  assert.ok(!skipHint(leave) && says(leave, 'launch'), 'with a finger the hint for Esc is gone: SKIP stands in the display');
});

test('an address that asks for a certain run skips the practice shaft', async () => {
  for (const search of ['?seed=5', '?stage=2']) {
    const game = await openGame({ search });
    game.frames(1);
    press(game, 'Enter', 'Enter');
    game.frames(2);
    assert.ok(inRun(game) && !says(game, 'launch'), search);
    assert.equal(game.store.size, 0);
  }
});

test('climbing the practice shaft: the steps follow what the player does, and the string shoots him into his first run', async () => {
  const game = await fresh();
  press(game, 'Enter', 'Enter');
  // The same shaft beside the game, tick for tick: it says when a launch reaches a new rock.
  const st = practiceRun(), p = createPractice();
  const tick = (input) => advance(p, st, step(st, input));
  const frame = (press) => { let done = false; for (let i = 0; i < 8; i++) done = tick({ press: press && i === 0, hold: false, drop: false }) || done; return done; };
  frame(false);                                                // the frame that followed Enter
  const lands = () => {                                        // whether a launch now ends on a new rock or in the string
    const c = cloneRun(st), q = { ...p };
    let fresh = false, over = false;
    for (let i = 0; i < 400 && !fresh && !over; i++) {
      const ev = step(c, { press: i === 0, hold: false, drop: false });
      over = advance(q, c, ev) || c.mode === 'tether';
      fresh = ev.some((e) => e.type === 'land' && e.fresh);
    }
    return fresh || over;
  };
  const seen = ['launch'];
  let done = false;
  for (let f = 0; f < 90 * SECOND && !done; f++) {
    const go = st.mode === 'ride' && lands();
    if (go) game.key('Space');
    game.frames(1);
    done = frame(go);
    const id = stepOf(p).id;
    if (id !== seen.at(-1)) {
      seen.push(id);
      for (let k = 0; k < 4 && !done; k++) { game.frames(1); done = frame(false); }      // it opens
      if (!done) assert.ok(says(game, stepOf(p).id), `the panel of the step ${id} stands`);
    }
  }
  assert.ok(done, `the string has shot him out (steps: ${seen.join(', ')})`);
  assert.deepEqual(seen.slice(0, 3), ['launch', 'wind', 'chain']);
  assert.equal(seen.at(-1), 'string');
  game.frames(5);
  assert.ok(st.score > 1000 && !score(game, st.score), 'the points of the practice shaft are gone');
  assert.ok(inRun(game) && height(game, 0), 'a run has begun, at no height');
  assert.ok(panel(game, 'THE CLIMB BEGINS', 'This one counts'));
  assert.deepEqual([kept(game).intro, untouched(game)], [true, true], 'the practice shaft counts for nothing');
});

// ---- from the review of packages 4 to 7 ----

test('the end of a run names what took the last heart, not the one before', async () => {
  // The same run beside the game, tick for tick: a launch every so many frames, until a rhythm
  // is found whose last heart goes to something else than the heart before it.
  const play = (every, game = null) => {
    const st = createRun(1), causes = [];
    const frame = (press) => { for (let i = 0; i < 8; i++) for (const e of step(st, { press: press && i === 0, hold: false, drop: false })) if (e.type === 'hurt') causes.push(e.cause); };
    frame(false);                                              // the frame that followed Enter
    for (let f = 0; f < 240 * SECOND && st.mode !== 'dead'; f++) {
      const go = f % every === 0 && st.mode === 'ride';
      if (game) { if (go) game.key('Space'); game.frames(1); }
      frame(go);
    }
    return st.mode === 'dead' ? causes : [];
  };
  let every = 0, causes = [];
  for (let n = 2; n <= 60 && !every; n++) { causes = play(n); if (causes.length === 3 && causes[2] !== causes[1]) every = n; }
  assert.ok(every > 0, 'a rhythm of launches ends a run of seed 1 with two different causes in a row');
  const game = await start();
  play(every, game);
  // the light sinks where he fell: in the moments before the window opens the world grows darker, and the scarab comes to the place
  game.frames(2);                                              // past the flash of the last hit
  const lit = shade(game);
  let came = 0;
  for (let i = 0; i < 13 && !over(game); i++) { game.frames(1); if (scarab(game, HUD_H).n >= 10) came++; }
  assert.ok(!over(game) && came >= 6, `before the window opens the scarab has come to where he fell (seen in ${came} of 13 pictures)`);
  assert.ok(shade(game) < lit * 0.92, `and the light has sunk over the world (its brightness ${lit.toFixed(1)}, then ${shade(game).toFixed(1)})`);
  assert.ok(untilOver(game, 10), 'the game has come to the same end');
  const words = { flood: 'THE FOG', enemy: 'A CREATURE', wall: 'A GROWTH', spike: 'ICICLES' };
  const b = best(game);
  assert.ok(shows(game, WIN.over(b, '*NEW BEST', [`LOST TO ${words[causes[2]]}`, ...news(game)]), 0), `the last heart went to ${causes[2]}, the one before to ${causes[1]}`);
});

test('the line of the best height never lies behind the windows of the title; a run for looking around says nothing', async () => {
  const line = (g, h) => { for (let y = 0; y < g.picture.h; y++) if (reads(g, `BEST ${h} m`, T.WALL + 4, y, '#8A919E')) return true; return false; };
  // a tall picture and a best height of 14 m: there the line lies clear of the display in a run, and above the windows over the quiet scene
  // (and in the shaft of seed 1 no rock and no point of light lies on its label; since plan 36 one lay on that of 16 m)
  const game = await start({ width: 360, height: 780, dpr: 3, ...stored({ best: { score: 500, height: 14, stage: 1, medal: '' } }) });
  game.frames(6);                                              // the run has come out of the scene of the title
  assert.ok(line(game, 14), 'in the run it is there');
  press(game, 'KeyT', 'KeyT');
  game.frames(6);                                              // the run has turned into the scene of the title: what is not there now is not there
  assert.ok(shows(game, WIN.title(['BEST 500  14 m  STAGE 1'])) && !line(game, 14));
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(reads(game, 'kinetic bounce CODEX', (game.picture.w - textW(font, 'kinetic bounce CODEX')) >> 1, layoutWindow(game.picture, font, CODEX_WIN([0, 0, 0, 0, 0])).titleY, UI.bright), 'the codex is open');
  assert.ok(!line(game, 14), 'and no line of a best height lies behind it');
  press(game, 'Escape', 'ArrowDown', 'Enter');                 // the title with the codex still chosen, one item on
  assert.ok(shows(game, WIN.settings(['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL']), 0) && !line(game, 14), 'nor behind the settings');
  const around = await openGame({ search: '?seed=1&stage=2', ...stored({ best: { score: 500, height: 16, stage: 1, medal: '' } }) });
  around.frames(1);
  press(around, 'Enter', 'Enter');
  let said = false;
  for (let i = 0; i < 3 * SECOND; i++) { around.frames(1); for (let h = 140; h <= 165; h++) said = said || panel(around, 'NEW BEST', `${h} m`); }
  assert.ok(inRun(around) && !said, 'begun 150 m up, it passes the best height at once and says nothing of it');
  // the shaft of the day, begun higher up, counts for nothing either: its end has no line about the day
  const day = await openGame({ search: '?seed=1&stage=2&day=2026-11-21' });
  day.frames(1);
  press(day, 'Enter', 'ArrowDown', 'Enter', 'Space');            // SINGLE PLAYER, DAILY CLIMB, a launch
  assert.ok(untilOver(day, 120), 'it ends');
  const anywhere = (g, str) => { for (let y = 0; y < g.picture.h; y++) if (reads(g, str, (g.picture.w - textW(font, str)) >> 1, y, UI.muted)) return true; return false; };
  assert.ok(anywhere(day, 'STAGE 2') && !anywhere(day, "TODAY'S BEST 0"), 'no best of today that was never set');
  assert.equal(day.store.size, 0);
});

test('a finger beside the picture keeps the help for fingers', async () => {
  const game = await openGame();
  game.frames(1);
  game.tapBeside(true); game.frames(1);
  const hint = layoutWindow(game.picture, font, WIN.title()).hint;
  game.tap(hint.x + 2, hint.y + 2, true); game.frames(1);
  assert.ok(shows(game, out({ title: 'HELP', lines: [], keys: HELP_TOUCH, items: ['HOW IT WORKS', 'PRACTICE', 'BACK'] }), 2));
  game.tapBeside(true); game.frames(1);
  assert.ok(shows(game, out({ title: 'HELP', lines: [], keys: HELP_TOUCH, items: ['HOW IT WORKS', 'PRACTICE', 'BACK'] }), 2), 'a finger on the backdrop changes nothing in it');
  game.tapBeside(); game.frames(1);
  assert.ok(shows(game, WIN.help(false, true), 2), 'the mouse there: the keys');
});

// ---- after the test of the final state ----

test('what the seeker does is found at once, and the end of the run says how much is new; the next run finds nothing new', async () => {
  // The same run beside the game, tick for tick. He climbs: a launch on the first frame on
  // which it ends on a new rock higher up, unhurt. Once he has landed on something to find, was
  // thrown off a cap or took a power-up he stops, and the flood ends the run.
  const lands = (st) => {
    const c = cloneRun(st), y0 = c.seeker.y, hearts = c.hearts;
    let fresh = false;
    step(c, { press: true, hold: false, drop: false });
    for (let i = 0; i < 420 && c.mode === 'fly'; i++) for (const e of step(c, { press: false, hold: false, drop: false })) if (e.type === 'land') fresh = e.fresh;
    return c.hearts === hearts && c.mode === 'ride' && fresh && y0 - c.seeker.y > 12;
  };
  const play = (game = null) => {
    const st = createRun(1), codex = emptyCodex();
    let seenInGame = true;
    const frame = (press) => { for (let i = 0; i < 8; i++) deeds(codex, step(st, { press: press && i === 0, hold: false, drop: false }), st); };
    frame(false);                                              // the frame that followed Enter
    for (let f = 0; f < 360 * SECOND && st.mode !== 'dead'; f++) {
      const go = st.mode === 'ride' && !codex.found.length && lands(st), known = codex.found.length;
      if (game) { if (go) game.key('Space'); game.frames(1); }
      frame(go);
      if (game && codex.found.length > known) seenInGame = seenInGame && codex.found.every((id) => kept(game).codex.found.includes(id));
    }
    return st.mode === 'dead' ? { done: codex.found, seenInGame } : { done: [] };
  };
  const done = play().done;
  assert.ok(done.length > 0, 'a run of seed 1 that finds something by doing, and then ends in the flood');
  const game = await start();
  assert.ok(play(game).seenInGame, `what he did (${done.join(', ')}) was in the store while the run went on`);
  assert.ok(untilOver(game, 10), 'the game has come to the same end');
  const all = kept(game).codex.found;
  assert.ok(done.every((id) => all.includes(id)) && all.length >= done.length, 'with what he saw besides (a growth left below him is done, too)');
  const lines = (g) => { const b = best(g); return [`SCORE ${b.score}`, `HEIGHT ${b.height} m`, `STAGE ${b.stage}`, ...next(b.score)]; };
  const shown = (g, tail) => ['FOG', 'A CREATURE', 'A GROWTH', 'ICICLES'].some((c) => shows(g, { title: 'RUN OVER', lines: [...lines(g), ...tail(c)], items: ['RETRY', 'SHARE', 'LEAVE', 'HOME'], foot: 2 }, 0));
  assert.ok(shown(game, (c) => ['*NEW BEST', `LOST TO ${c === 'FOG' ? 'THE FOG' : c}`, `*${all.length} NEW IN THE CODEX`]), `the end of the run counts them: ${all.length}`);
  game.frames(SECOND);
  press(game, 'Enter');                                        // the same run once more
  play(game);
  assert.ok(untilOver(game, 10));
  assert.deepEqual(kept(game).codex.found, all);
  assert.ok(shown(game, (c) => [`BEST ${best(game).score}`, `LOST TO ${c === 'FOG' ? 'THE FOG' : c}`]), 'nothing new this time: no such line');
});

// ---- sharing a result ----

// A run that has ended: its last window stands and hears keys again. It is the first run of
// this browser, so its result is the best there is.
async function ended(options) {
  const game = await start(options);
  press(game, 'Space');
  assert.ok(untilOver(game, 120), 'the run has ended');
  game.frames(SECOND);
  return game;
}
// What the window SHARE says of the result, and the words of the post it shares: a run of
// its own without a medal has neither a day nor a medal to name.
const SAYS = (game) => { const b = best(game); return ['SEEKER - kinetic bounce', `${b.score} points, ${b.height} m, stage ${b.stage}`]; };
const POST = (game, more = []) => {
  const b = best(game);
  return ['GM ☀️', 'I just played SEEKER - kinetic bounce', '', ...more, `\u{1F4AA} ${b.score} points, ${b.height} m, stage ${b.stage}`, '', 'try to beat my score: https://theseekergame.github.io/community-games/seeker-kinetic-bounce/'];
};
const SHARE = (game, items, note = ['', '']) => out({ title: 'SHARE', lines: [...SAYS(game), '', ...note], items });
const END = (game) => WIN.over(best(game), '*NEW BEST', ['LOST TO THE FOG', ...news(game)]);
// Lets what the browser does in its own time come to an end: the picture is packed, a promise kept.
async function settle(game) {
  for (let i = 0; i < 30; i++) await new Promise((done) => setTimeout(done, 1));
  game.frames(1);
}
// The size of a PNG file in a blob.
async function sizeOf(blob) {
  assert.equal(blob.type, 'image/png');
  const head = pngHead(new Uint8Array(await blob.arrayBuffer()));
  return [head.w, head.h];
}

test('the end of a run offers SHARE between RETRY and HOME; POST ON X opens a new post with the words and touches nothing else', async () => {
  const game = await ended();
  assert.ok(shows(game, END(game), 0));
  press(game, 'ArrowDown', 'Enter');
  const win = SHARE(game, ['POST ON X', 'BACK']);
  assert.ok(shows(game, win, 0), 'a browser that can neither share files nor copy images still posts the words');
  await settle(game);
  assert.deepEqual([game.opened, game.shared, game.copied, game.refused], [[], [], [], []], 'nothing leaves the game before an item is chosen');
  press(game, 'Enter');
  assert.equal(game.opened.length, 1);
  const url = new URL(game.opened[0].url);
  assert.equal(url.origin + url.pathname, 'https://x.com/intent/post');
  assert.equal(url.searchParams.get('text'), POST(game).join('\n'));
  assert.deepEqual([game.opened[0].target, game.opened[0].features], ['_blank', 'noopener']);
  assert.deepEqual([game.shared, game.copied, game.refused], [[], [], []]);
  assert.ok(shows(game, win, 0), 'the window stays');
  press(game, 'Escape');
  assert.ok(shows(game, END(game), 1), 'Esc closes it to the end of the run, SHARE stays chosen');
  press(game, 'Enter', 'ArrowDown', 'Enter');
  assert.ok(shows(game, END(game), 1), 'and so does BACK');
  tapItem(game, END(game), 1);
  assert.ok(shows(game, win, 0), 'a tap opens it too');
  tapItem(game, win, 1);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, WIN.title([`BEST ${best(game).score}  ${best(game).height} m  STAGE 1`])), 'HOME is the fourth item now, beside LEAVE at the foot');
  // a run for looking around has nothing to share
  const around = await openGame({ search: '?seed=1&stage=2' });
  around.frames(1);
  press(around, 'Enter', 'Enter', 'Space');
  assert.ok(untilOver(around, 120));
  around.frames(SECOND);
  press(around, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(around, WIN.title()), 'its third item is HOME');
  // a run in the shaft of the day names the day in its post
  const day = await openGame({ search: '?seed=1&day=2026-11-21' });
  day.frames(1);
  press(day, 'Enter', 'ArrowDown', 'Enter', 'Space');            // SINGLE PLAYER, DAILY CLIMB, a launch
  assert.ok(untilOver(day, 120));
  day.frames(SECOND);
  press(day, 'ArrowDown', 'Enter', 'Enter');
  assert.equal(new URL(day.opened[0].url).searchParams.get('text'), POST(day, ['\u{1F4C5} TODAY \u00B7 shaft of 2026-11-21']).join('\n'));
});

test('COPY IMAGE puts the picture of the result into the clipboard, only then, and says so', async () => {
  const game = await ended({ clipboard: true });
  press(game, 'ArrowDown', 'Enter');
  const items = ['POST ON X', 'COPY IMAGE', 'BACK'];
  assert.ok(shows(game, SHARE(game, items), 0), 'a browser whose clipboard takes images has the item');
  await settle(game);
  press(game, 'Enter');
  assert.deepEqual([game.opened.length, game.copied.length], [1, 0], 'POST ON X leaves the clipboard alone');
  press(game, 'ArrowDown', 'Enter');
  assert.equal(game.copied.length, 1);
  const data = game.copied[0][0].data;
  assert.deepEqual(Object.keys(data), ['image/png']);
  assert.ok(data['image/png'] instanceof Blob, 'the picture lay ready');
  assert.deepEqual(await sizeOf(data['image/png']), [1200, 675]);
  await settle(game);
  assert.ok(shows(game, SHARE(game, items, ['*IMAGE COPIED', 'Paste it into your post']), 1), 'the window says what to do with it');
  press(game, 'ArrowUp', 'Enter');
  assert.ok(shows(game, SHARE(game, items), 0) && !shows(game, SHARE(game, items, ['*IMAGE COPIED', 'Paste it into your post']), 0), 'another item takes the note away');
  assert.deepEqual([game.opened.length, game.copied.length, game.refused.length], [2, 1, 0]);
  // chosen before the picture is made, it is waited for
  const hasty = await ended({ clipboard: true });
  press(hasty, 'ArrowDown', 'Enter', 'ArrowDown');
  hasty.key('Enter');
  assert.equal(hasty.copied.length, 1);
  assert.ok(hasty.copied[0][0].data['image/png'] instanceof Promise, 'still in the making');
  assert.deepEqual(await sizeOf(await hasty.copied[0][0].data['image/png']), [1200, 675]);
  await settle(hasty);
  assert.ok(shows(hasty, SHARE(hasty, items, ['*IMAGE COPIED', 'Paste it into your post']), 1));
  // a clipboard that refuses
  const shut = await ended({ clipboard: 'fail' });
  press(shut, 'ArrowDown', 'Enter');
  await settle(shut);
  press(shut, 'ArrowDown', 'Enter');
  await settle(shut);
  assert.ok(shows(shut, SHARE(shut, items, ['COPYING FAILED', '']), 1));
});

test('SHARE IMAGE hands the picture and the words to the menu of the device; closing that menu is no failure', async () => {
  const items = ['SHARE IMAGE', 'POST ON X', 'COPY IMAGE', 'BACK'];
  const game = await ended({ share: true, clipboard: true });
  press(game, 'ArrowDown', 'Enter');
  assert.ok(shows(game, SHARE(game, items), 0), 'where the browser can share files it comes first');
  await settle(game);
  press(game, 'Enter');
  assert.equal(game.shared.length, 1);
  assert.deepEqual(Object.keys(game.shared[0]).sort(), ['files', 'text']);
  assert.equal(game.shared[0].text, POST(game).join('\n'));
  assert.equal(game.shared[0].files.length, 1);
  assert.equal(game.shared[0].files[0].name, 'kinetic-bounce.png');
  assert.deepEqual(await sizeOf(game.shared[0].files[0]), [1200, 675]);
  await settle(game);
  assert.ok(shows(game, SHARE(game, items), 0), 'shared: the window has nothing to add');
  assert.deepEqual([game.opened, game.copied, game.refused], [[], [], []]);
  const closed = await ended({ share: 'abort' });
  press(closed, 'ArrowDown', 'Enter');
  await settle(closed);
  press(closed, 'Enter');
  await settle(closed);
  assert.equal(closed.shared.length, 1);
  assert.ok(shows(closed, SHARE(closed, ['SHARE IMAGE', 'POST ON X', 'BACK']), 0) && !shows(closed, SHARE(closed, ['SHARE IMAGE', 'POST ON X', 'BACK'], ['SHARING FAILED', '']), 0), 'the player closed the menu: nothing is said');
  const broken = await ended({ share: 'fail' });
  press(broken, 'ArrowDown', 'Enter');
  await settle(broken);
  press(broken, 'Enter');
  await settle(broken);
  assert.ok(shows(broken, SHARE(broken, ['SHARE IMAGE', 'POST ON X', 'BACK'], ['SHARING FAILED', '']), 0));
});

test('a tap in the window SHARE acts when the pointer lifts: only then is a finger\'s gesture complete', async () => {
  const items = ['SHARE IMAGE', 'POST ON X', 'COPY IMAGE', 'BACK'];
  for (const touch of [true, false]) {
    const game = await ended({ share: true, clipboard: true });
    press(game, 'ArrowDown', 'Enter');
    await settle(game);
    const win = SHARE(game, items), at = (i) => { const r = layoutWindow(game.picture, font, win).items[i]; return [r.x + 5, r.y + 3]; };
    const done = () => [game.shared.length, game.opened.length, game.copied.length];
    for (const [i, after] of [[1, [0, 1, 0]], [2, [0, 1, 1]], [0, [1, 1, 1]]]) {
      const before = done();
      game.pointerDown(...at(i), touch);
      game.frames(1);
      assert.deepEqual(done(), before, `${items[i]}: nothing yet while the ${touch ? 'finger' : 'button'} is down`);
      game.pointerUp();
      assert.deepEqual(done(), after, `${items[i]}: on lifting`);
      await settle(game);
    }
    assert.deepEqual(game.refused, [], 'the browser refused nothing: all of it came inside a gesture');
    // a finger that is down when the window closes shares nothing when it lifts
    game.pointerDown(...at(1), touch);
    game.key('Escape');
    game.pointerUp();
    game.frames(1);
    assert.deepEqual(done(), [1, 1, 1]);
    assert.ok(shows(game, END(game), 1));
    // BACK acts at once, like every other item of the game
    press(game, 'Enter');
    game.pointerDown(...at(3), touch);
    game.frames(1);
    assert.ok(shows(game, END(game), 1), 'BACK needs no gesture');
    game.pointerUp();
    game.frames(1);
    assert.ok(shows(game, END(game), 1));
    assert.deepEqual(done(), [1, 1, 1]);
  }
});

test('the world stands in light and shadow, in a run and under the title; the display and the windows are never dimmed', async () => {
  const game = await openGame();
  game.frames(2);
  // the outermost column is cave wall from top to bottom: one colour as it is drawn, bright above and dark below in the light
  const lum = (p) => (p & 255) + ((p >>> 8) & 255) + ((p >>> 16) & 255);
  const wall = (pic, y) => lum(pic.px[y * pic.w + pic.w - 1]);
  let pic = game.picture;
  assert.ok(wall(pic, pic.h - 2) < wall(pic, 2) - 20, `the scene of the title: ${wall(pic, 2)} above, ${wall(pic, pic.h - 2)} below`);
  assert.ok(shows(game, WIN.title()), 'its words are as bright as ever');
  press(game, 'Enter', 'Enter');
  game.frames(6);                                              // the scene of the title has turned into the run
  pic = game.picture;
  assert.ok(inRun(game), 'the display is drawn over the light');
  assert.ok(wall(pic, pic.h - 2) < wall(pic, HUD_H + 3) - 20, `a run: ${wall(pic, HUD_H + 3)} above, ${wall(pic, pic.h - 2)} below`);
  // a window over the run: the light rests with the run
  press(game, 'KeyP');
  const L = layoutWindow(game.picture, font, WIN.pause), outside = (px) => px.filter((_, i) => { const y = Math.floor(i / game.picture.w); return y < L.y - 46 || y >= L.y + L.h + 4; });      // above the frame the companion comes flying and settles: that is the window's own life
  const paused = outside(game.picture.px.slice());
  game.frames(SECOND);
  assert.deepEqual(outside(game.picture.px.slice()), paused, 'nothing moves under a window (the window has its own light: its glints, its lantern, the companion on its frame)');
});

// ---- playing alone: FREE CLIMB, and the shaft of the day with DAILY CLIMB and DAILY SPRINT ----

// The end of a sprint, as its window says it.
function SPRINT_OVER(s, day, best = '*BEST OF TODAY', more = []) {
  const lines = [`TIME ${clock(s.time)}`];
  if (s.hits) lines.push(`${s.hits} HIT${s.hits === 1 ? '' : 'S'}  +${3 * s.hits} s`);
  const medal = sprintMedal(s.time), next = nextSprintMedal(s.time);
  if (medal) lines.push(`*${medal.toUpperCase()} MEDAL`);
  if (next) lines.push(`NEXT: ${next[0].toUpperCase()} AT ${clock(next[1])}`);
  lines.push(best, `SHAFT OF ${day}`, ...more);
  return { title: 'SPRINT OVER', lines, items: ['RETRY', 'SHARE', 'LEAVE', 'HOME'], foot: 2 };
}
// The time in the display, where the score stands in a run.
const time = (game, t) => field(game, t, game.picture.w - HUD_X.score - textW(font, t), UI.bright, game.picture.w - 52, game.picture.w - 18);

test('SINGLE PLAYER opens its window: FREE CLIMB with the best of all runs, the date of the daily shaft, CLIMB and SPRINT with the best of today for each; Esc and BACK lead back to the title', async () => {
  const day = '2026-11-21', game = await openGame({ search: `?seed=1&day=${day}` });
  game.frames(1);
  press(game, 'Enter');
  assert.ok(shows(game, WIN.single(day), 0), 'the window, FREE CLIMB chosen');
  press(game, 'Escape');
  assert.ok(shows(game, WIN.title(), 0), 'Esc: the title, SINGLE PLAYER still chosen');
  press(game, 'Enter', 'ArrowUp', 'Enter');
  assert.ok(shows(game, WIN.title(), 0), 'BACK as well');
  assert.equal(game.store.size, 0, 'looking stores nothing');
  const known = await openGame({ search: `?seed=1&day=${day}`, ...stored({ best: { score: 30000, height: 410, stage: 3, medal: 'bronze' }, daily: { day, score: 23450, height: 388, stage: 3 }, sprint: { day, time: 9055, hits: 1 } }) });
  known.frames(1);
  press(known, 'Enter');
  assert.ok(shows(known, WIN.single(day, 'BEST 30000  410 m', 'BEST 23450  388 m', 'BEST 1:34.3'), 0), 'the best of all runs, and the best of today for each way');
  const later = await openGame({ search: '?seed=1&day=2026-11-22', ...stored({ daily: { day, score: 23450, height: 388, stage: 3 }, sprint: { day, time: 9055, hits: 1 } }) });
  later.frames(1);
  press(later, 'Enter');
  assert.ok(shows(later, WIN.single('2026-11-22'), 0), 'yesterday\'s best is not today\'s');
});

test('DAILY SPRINT: the same shaft against the clock, the time where the score stands; the second string ends it, its window says the time and keeps the best of today; RETRY begins a new sprint, a sprint given up stores nothing', async () => {
  const day = '2026-11-21', game = await openGame({ search: `?seed=1&day=${day}` });
  game.frames(1);
  press(game, 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');      // SINGLE PLAYER, DAILY SPRINT
  assert.ok(inRun(game) && height(game, 0), 'a sprint has begun');
  game.frames(5);
  assert.ok(panel(game, 'SPRINT', `Shaft of ${day}`), 'a panel says what this is');
  assert.ok(time(game, '0:00.0'), 'the clock waits for the first launch');
  press(game, 'Space');
  game.frames(2 * SECOND);
  assert.ok(time(game, '0:02.0') || time(game, '0:02.1'), 'two seconds later');
  // blind: a press every second and a half; the flood throws him up again, a hit costs time, never a run
  // (with a press every second he circles below the string of this shaft for ever)
  // frame by frame, the row in which the scarab's gold stands below the display (or none)
  const flown = [];
  const watch = (n) => { for (let f = 0; f < n; f++) { game.frames(1); const at = scarab(game, HUD_H); flown.push(at.n >= 10 ? at.y : null); } };
  for (let i = 0; i < 400 && !over(game, 'SPRINT OVER'); i++) { game.key('Space'); watch(SECOND + 6); }
  assert.ok(over(game, 'SPRINT OVER'), 'the second string has ended it');
  // when the first string lets him go the scarab flies ahead of him, up and away: nothing else of it rises so fast for so long
  let rising = 0, most = 0;
  for (let i = 1; i < flown.length; i++) { rising = flown[i] !== null && flown[i - 1] !== null && flown[i - 1] - flown[i] >= 5 ? rising + 1 : 0; most = Math.max(most, rising); }
  assert.ok(most >= 4, `out of the first string the scarab led him: ${most} pictures in a row, each at least 5 px higher than the one before`);
  const s = kept(game).sprint;
  assert.equal(s.day, day);
  assert.ok(s.time > 2 * 60 * T.TPS * 0.3, `a time of ${clock(s.time)}`);
  assert.ok(shows(game, SPRINT_OVER(s, day, '*BEST OF TODAY', news(game)), 0), 'its time, its medal, the best of today, the shaft, what it found');
  assert.equal(counted(game), 0, 'a sprint is no run of the codex');
  game.frames(SECOND);
  // the string holds him at the goal, but the end of the sprint is no catch: the music sounds in full
  const tone = game.sound.ctx.nodes.find((n) => n.kind === 'biquad');
  assert.ok(about(game.sound.music(), LEVEL), `SPRINT OVER: the music at its level (${game.sound.music()})`);
  assert.ok(tone.frequency.value > 10000, `and not dulled (low-pass at ${Math.round(tone.frequency.value)} Hz)`);
  press(game, 'ArrowDown', 'Enter');                             // SHARE
  assert.ok(shows(game, out({ title: 'SHARE', lines: ['SEEKER - kinetic bounce', `Sprint ${clock(s.time)}, shaft of ${day}`, '', '', ''], items: ['POST ON X', 'BACK'] }), 0), 'the window SHARE names the sprint');
  press(game, 'Enter');                                          // POST ON X
  const post = new URL(game.opened.at(-1).url).searchParams.get('text');
  assert.ok(post.includes(`SPRINT \u00B7 shaft of ${day}`) && post.includes(`\u{1F3C1} ${clock(s.time)}`) && post.includes('try to beat my time:'), post);
  press(game, 'Escape', 'ArrowUp', 'Enter');                     // back, RETRY
  assert.ok(inRun(game) && height(game, 0), 'RETRY: a new sprint');
  game.frames(5);
  assert.ok(time(game, '0:00.0') && panel(game, 'SPRINT', `Shaft of ${day}`), 'in the same shaft, the clock at nought');
  press(game, 'Space');
  game.frames(SECOND);
  press(game, 'KeyR', 'KeyR');                                   // given up
  assert.deepEqual(kept(game).sprint, s, 'a sprint given up stores nothing');
  assert.ok(time(game, '0:00.0'), 'and R begins a sprint again');
});

// ---- the end of a run: LEAVE and HOME at its foot ----

test('the end of a run has LEAVE and HOME at its foot: LEAVE, and Esc, lead back to SINGLE PLAYER with the way the run was begun chosen; HOME to the title', async () => {
  const day = '2026-11-21', game = await ended({ search: `?seed=1&day=${day}` });
  assert.ok(shows(game, END(game), 0), 'RETRY, SHARE, and at the foot LEAVE and HOME');
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // LEAVE
  const own = () => `BEST ${best(game).score}  ${best(game).height} m`;
  assert.ok(shows(game, WIN.single(day, own()), 0), 'LEAVE: SINGLE PLAYER, FREE CLIMB chosen');
  press(game, 'Enter', 'Space');                                // FREE CLIMB again
  assert.ok(untilOver(game, 120), 'the second run has ended');
  game.frames(SECOND);
  press(game, 'Escape');
  assert.ok(shows(game, WIN.single(day, own()), 0), 'Esc is LEAVE');
  press(game, 'ArrowDown', 'Enter', 'Space');                   // DAILY CLIMB
  assert.ok(untilOver(game, 120), 'the climb of the day has ended');
  game.frames(SECOND);
  press(game, 'ArrowUp', 'ArrowUp', 'Enter');                   // up from RETRY: HOME, then LEAVE
  const d = kept(game).daily;
  assert.ok(shows(game, WIN.single(day, own(), `BEST ${d.score}  ${d.height} m`), 1) && !shows(game, WIN.single(day, own(), `BEST ${d.score}  ${d.height} m`), 0), 'LEAVE: SINGLE PLAYER, DAILY CLIMB chosen');
  press(game, 'Enter', 'Space');                                // DAILY CLIMB again
  assert.ok(untilOver(game, 120));
  game.frames(SECOND);
  press(game, 'ArrowUp', 'Enter');                              // HOME
  assert.ok(shows(game, WIN.title([`BEST ${best(game).score}  ${best(game).height} m  STAGE ${best(game).stage}`]), 0), 'HOME: the title, its first item chosen');
});

// ---- the ways out of a window: BACK and HOME at its foot ----

test('HOME at the foot of a window leads straight to the title, its first item chosen, from however deep; the lists it leaves behind close', async () => {
  const net = fakeRelays(), game = await openGame({ search: '?seed=1', told: true, date: '2026-11-21T12:00:00', net, chain: { holders: {} } });
  game.frames(1);
  const goals = out({ title: 'MILESTONES', pages: true, lines: [GOAL_PAGES[0]], rows: [...goalRows(emptyCodex(), 0), ...Array(12).fill(null)].slice(0, 12), items: [`NEXT: ${GOAL_PAGES[1]}`, 'BACK'] });
  press(game, 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'Enter');      // kinetic bounce CODEX, MILESTONES
  assert.ok(shows(game, goals, 0), 'the milestones, two windows deep');
  press(game, 'ArrowDown', 'ArrowDown');
  assert.ok(shows(game, goals, 2), 'the arrow walks on from BACK to HOME');
  press(game, 'ArrowDown');
  assert.ok(shows(game, goals, 0), 'and round to the first item');
  press(game, 'ArrowUp', 'Enter');                              // HOME
  assert.ok(shows(game, WIN.title(), 0), 'not the codex: the title, its first item chosen');
  press(game, 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'Enter', 'Escape');
  assert.ok(shows(game, CODEX_WIN([0, 0, 0, 0, 0]), 1), 'Esc is still BACK: one window up, MILESTONES chosen');
  press(game, 'Escape');
  assert.ok(shows(game, WIN.title(), 2), 'and once more: the title, the codex chosen (only HOME leads to its first item)');
  // SINGLE PLAYER, TOP 10: the lists are open, and HOME, tapped, closes them on its way
  press(game, 'ArrowUp', 'ArrowUp', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  const top = (state) => out({ title: 'TOP 10', crown: true, pages: true, lines: ['CLIMB  2026-11-21', state], rows: Array(11).fill(null), items: ['NEXT: SPRINT TODAY', 'BACK'] });
  assert.ok(shows(game, top('LISTENING...'), 0), 'TOP 10 inside SINGLE PLAYER listens');
  for (let i = 0; i < 500 && !shows(game, top('NO ENTRIES YET'), 0); i++) { await new Promise((done) => setTimeout(done, 10)); game.frames(1); }
  assert.ok(shows(game, top('NO ENTRIES YET'), 0) && net.opened() > 0, 'the relays have answered: connections are open');
  tapItem(game, top('NO ENTRIES YET'), 2);                      // HOME, the right half of the foot
  assert.ok(shows(game, WIN.title(), 0), 'a tap on HOME: the title, its first item chosen, not SINGLE PLAYER with TOP 10');
  for (let i = 0; i < 500 && net.opened() > 0; i++) { await new Promise((done) => setTimeout(done, 10)); game.frames(1); }
  assert.equal(net.opened(), 0, 'and the lists have closed behind it');
  // a tap on BACK, the left half of the same row, leads one window up
  press(game, 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  tapItem(game, top('LISTENING...'), 1);
  assert.ok(shows(game, WIN.single('2026-11-21'), 3), 'BACK: SINGLE PLAYER, TOP 10 chosen');
  tapItem(game, WIN.single('2026-11-21'), 5);
  assert.ok(shows(game, WIN.title(), 0), 'and HOME from there');
  assert.ok(!game.store.has(KEY), 'looking around stores nothing of the game: no best values, no codex, no settings');
});

test('a window that closes with BACK or Esc leaves the item that opened it chosen: on the title, in the codex, in the pause, and after the help', async () => {
  const game = await openGame();
  game.frames(1);
  const none = CODEX_WIN([0, 0, 0, 0, 0]), options = ['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL'];
  // BACK stands before HOME at the foot: up from the first item is HOME, once more BACK
  const viaBack = (g) => press(g, 'ArrowUp', 'ArrowUp', 'Enter');
  assert.ok(shows(game, WIN.title(), 0), 'the title, its first item chosen');
  press(game, 'ArrowDown');
  for (const [i, win, name] of [[2, none, 'kinetic bounce CODEX'], [3, WIN.settings(options), 'OPTIONS / EXTRAS'], [4, WIN.credits, 'CREDITS']]) {
    press(game, 'ArrowDown');                                   // one item on
    assert.ok(shows(game, WIN.title(), i) && WIN.title().items[i] === name, `${name} is chosen`);
    press(game, 'Enter');
    assert.ok(shows(game, win, 0), `${name} opens, its first item chosen`);
    press(game, 'Escape');
    assert.ok(shows(game, WIN.title(), i) && !shows(game, WIN.title(), 0), `Esc: the title, ${name} still chosen, not its first item`);
    press(game, 'Enter');
    assert.ok(shows(game, win, 0));
    assert.equal(win.items.at(-2), 'BACK');
    viaBack(game);
    assert.ok(shows(game, WIN.title(), i) && !shows(game, WIN.title(), 0), `BACK: the title, ${name} still chosen`);
  }
  // inside the codex: FOUND and MILESTONES
  press(game, 'ArrowUp', 'ArrowUp', 'Enter');
  assert.ok(shows(game, none, 0), 'the codex');
  const found = out({ title: 'FOUND', pages: true, lines: ['ROCKS', ...Array(4).fill('- - -\t- - -'), 'POWER-UPS', ...Array(3).fill('- - -\t- - -'), 'ON THE WALLS', ...Array(2).fill('- - -\t- - -')], items: ['NEXT: CREATURES', 'BACK'] });
  const goals = out({ title: 'MILESTONES', pages: true, lines: [GOAL_PAGES[0]], rows: [...goalRows(emptyCodex(), 0), ...Array(12).fill(null)].slice(0, 12), items: [`NEXT: ${GOAL_PAGES[1]}`, 'BACK'] });
  for (const [i, title, win] of [[0, 'FOUND', found], [1, 'MILESTONES', goals]]) {
    const open = () => shows(game, win, 0);
    press(game, ...Array(i).fill('ArrowDown'), 'Enter');
    assert.ok(open(), `${title} is open`);
    press(game, 'Escape');
    assert.ok(shows(game, none, i) && (i === 0 || !shows(game, none, 0)), `Esc: the codex, ${title} chosen`);
    press(game, 'Enter');
    assert.ok(open());
    viaBack(game);                                              // NEXT, BACK, HOME: up twice is BACK
    assert.ok(shows(game, none, i) && (i === 0 || !shows(game, none, 0)), `BACK: the codex, ${title} chosen`);
    press(game, ...Array(i).fill('ArrowUp'));
  }
  press(game, 'Escape');
  assert.ok(shows(game, WIN.title(), 2), 'and the codex still closes to the title with itself chosen');
  // the help, opened with H while the third item is chosen
  for (const close of ['Escape', 'KeyH', 'Enter']) {
    press(game, 'KeyH');
    assert.ok(shows(game, WIN.help(false, true), 2), 'the help, BACK chosen');
    press(game, close);
    assert.ok(shows(game, WIN.title(), 2) && !shows(game, WIN.title(), 0), `the help closes with ${close}: the third item of the title is still chosen`);
  }
  // the options of a pause
  press(game, 'ArrowUp', 'ArrowUp', 'Enter', 'Enter');          // SINGLE PLAYER, FREE CLIMB
  assert.ok(inRun(game), 'a run');
  const paused = WIN.settings(options, 'HINTS ON', true);
  press(game, 'KeyP', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, paused, 0), 'the options of the pause');
  press(game, 'Escape');
  assert.ok(shows(game, WIN.pause, 2) && !shows(game, WIN.pause, 0), 'Esc: the pause, OPTIONS / EXTRAS chosen');
  press(game, 'Enter', 'ArrowUp', 'Enter');                     // in again; BACK is alone at the foot, the last item
  assert.ok(shows(game, WIN.pause, 2) && !shows(game, WIN.pause, 0), 'BACK: the pause, OPTIONS / EXTRAS chosen');
  press(game, 'KeyH', 'Escape');
  assert.ok(shows(game, WIN.pause, 2), 'and the help of the pause closes with it still chosen');
});

test('under a paused run the options and the help have BACK alone at their foot, no HOME; the HOME of the pause asks GO HOME? first', async () => {
  const game = await start();
  climb(game);
  press(game, 'KeyP', 'ArrowDown', 'ArrowDown', 'Enter');
  const items = ['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL'], options = WIN.settings(items, 'HINTS ON', true);
  assert.deepEqual([options.items.at(-1), options.items.includes('HOME'), options.foot], ['BACK', false, 1]);
  assert.ok(shows(game, options, 0), 'the options of a pause: BACK alone in the row at the foot');
  assert.ok(!shows(game, WIN.settings(items), 0), 'not the options of the title, with HOME beside it');
  press(game, 'ArrowUp');
  assert.ok(shows(game, options, 9), 'up from the first item: BACK, the last one');
  press(game, 'Enter');
  assert.ok(shows(game, WIN.pause, 2), 'BACK leads into the pause, OPTIONS / EXTRAS chosen');
  press(game, 'Enter');
  const back = layoutWindow(game.picture, font, options).items[9];
  game.tap(back.x + back.w - 3, back.y + 3); game.frames(1);  // the right end of the row, where HOME would stand
  assert.ok(shows(game, WIN.pause, 2), 'the whole row at the foot is BACK: a tap at its right end leads into the pause too');
  press(game, 'Enter', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter');      // the options again: BACK, PRIVACY, FEEDBACK
  const feedback = { title: 'FEEDBACK', lines: ['Found a bug, or wish for something? Each opens a prepared issue on GitHub in a new tab.', '', 'You need a GitHub account. What you write there is public.'].flatMap((p) => wrap(font, p, 180 - 36)), items: ['REPORT A BUG', 'MAKE A WISH', 'BACK'] };
  assert.ok(shows(game, out(feedback, true), 0) && !shows(game, out(feedback), 0), 'FEEDBACK under a paused run has BACK alone as well: a HOME there would end the run unasked');
  press(game, 'Escape', 'Escape');
  assert.ok(shows(game, WIN.pause, 2), 'and it closes through the options into the pause');
  press(game, 'KeyH');
  const help = WIN.help();
  assert.deepEqual([help.items, help.foot], [['HOW IT WORKS', 'BACK'], 1]);
  assert.ok(shows(game, help, 1), 'the help of a pause: BACK alone');
  press(game, 'ArrowDown');
  assert.ok(shows(game, help, 0), 'HOW IT WORKS is the other item');
  press(game, 'Enter');
  assert.ok(shows(game, out(HOW, true), 0) && !shows(game, out(HOW), 0), 'HOW IT WORKS under a paused run has BACK alone as well');
  press(game, 'Escape');
  assert.ok(shows(game, help, 0), 'it closes into the help');
  press(game, 'ArrowDown', 'Enter');
  assert.ok(shows(game, WIN.pause, 2), 'the help closes into the pause with what was chosen when H opened it');
  press(game, 'ArrowDown', 'Enter');                            // HOME, the last item of the pause
  assert.ok(shows(game, WIN.leave, 1), 'HOME in the pause asks GO HOME? first, RESUME chosen');
  press(game, 'Enter');
  assert.ok(inRun(game) && !height(game, 0), 'RESUME: the run is not lost, it goes on at its height');
  press(game, 'KeyP', 'ArrowUp', 'Enter', 'ArrowUp', 'Enter');  // HOME, and HOME again as the yes
  assert.ok(shows(game, WIN.title(), 0), 'the yes leads to the title');
  assert.ok(untouched(game), 'and the run that was given up is not kept');
});

test('the options stand in three groups, a gap before NAME and before FEEDBACK; SCREEN SHAKE, SCREEN FLASHES, HINTS and TOP 10 AUTO switch with Enter and with the arrows, and are kept', async () => {
  const game = await openGame();
  game.frames(1);
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  const win = (o = {}) => WIN.settings(['MUSIC#4', 'SOUND#4', `SCREEN SHAKE ${o.shake || 'ON'}`, `SCREEN FLASHES ${o.softFlash || 'FULL'}`], `HINTS ${o.hints || 'ON'}`, false, `TOP 10 AUTO ${o.post || 'ON'}`);
  const first = win();
  assert.deepEqual([first.gaps, first.items[5], first.items[7]], [[5, 7], 'NAME: - - -', 'FEEDBACK'], 'the groups begin with NAME and with FEEDBACK');
  assert.ok(shows(game, first, 0));
  assert.ok(!shows(game, { ...first, gaps: [] }, 0), 'without the gaps the picture would be another');
  const L = layoutWindow(game.picture, font, first);
  assert.deepEqual(L.items.slice(1, 11).map((r, i) => r.y - L.items[i].y), [14, 14, 14, 14, 21, 14, 21, 14, 14, 21], '7 px more before NAME, before FEEDBACK and above the foot');
  assert.deepEqual(L.marks, [L.items[5].y - 5, L.items[7].y - 5, L.items[10].y - 5], 'a divider in each gap and one above the foot');
  // each switch: Enter switches it, an arrow back, the other arrow once more; what it reads is what is kept
  const SWITCHES = [[2, 'shake', 'OFF', false], [3, 'softFlash', 'SOFT', true], [4, 'hints', 'OFF', false], [6, 'post', 'OFF', false]], now = {};
  let at = 0;
  for (const [i, key, word, value] of SWITCHES) {
    for (; at < i; at++) press(game, 'ArrowDown');
    press(game, 'Enter');
    assert.ok(shows(game, win({ ...now, [key]: word }), i), `Enter switches ${first.items[i]}`);
    assert.equal(kept(game).settings[key], value, 'and it is kept at once');
    press(game, 'ArrowLeft');
    assert.ok(shows(game, win(now), i), 'the left arrow switches it back');
    assert.equal(kept(game).settings[key], !value);
    press(game, 'ArrowRight');
    assert.ok(shows(game, win({ ...now, [key]: word }), i), 'the right arrow switches it again');
    tapItem(game, win({ ...now, [key]: word }), i);
    tapItem(game, win(now), i);
    assert.ok(shows(game, win({ ...now, [key]: word }), i), 'and a tap, twice, leaves it as it is');
    now[key] = word;
  }
  assert.deepEqual(kept(game).settings, { music: 4, sound: 4, shake: false, softFlash: true, hints: false, post: false });
  press(game, 'ArrowUp', 'ArrowLeft', 'ArrowRight');           // NAME is no switch: an arrow asks for nothing
  assert.deepEqual(game.prompts, []);
  assert.ok(shows(game, win(now), 5));
  const again = await openGame({ stored: Object.fromEntries(game.store) });
  again.frames(1);
  press(again, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(again, win(now), 0), 'the next visit finds all four as they were left');
  // where the browser offers fullscreen its switch ends the first group, and the gaps stand one item further down
  const full = await openGame({ fullscreen: true });
  full.frames(1);
  press(full, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  const wide = (on) => out({ title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL', 'HINTS ON', `FULLSCREEN ${on}`, 'NAME: - - -', 'TOP 10 AUTO ON', 'FEEDBACK', 'PRIVACY', 'INTRO', 'BACK'], gaps: [6, 8] });
  assert.ok(shows(full, wide('OFF'), 0));
  press(full, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(full, wide('ON'), 5) && full.fullscreen, 'FULLSCREEN switches with Enter');
  press(full, 'ArrowRight');
  assert.ok(shows(full, wide('OFF'), 5) && !full.fullscreen, 'and with an arrow');
});

test('a step of a milestone passed in a run is said in a panel, once; a run that is given up keeps none of it, a run that ends keeps it', async () => {
  const goals = (codex) => out({ title: 'MILESTONES', pages: true, lines: [GOAL_PAGES[0]], rows: [...goalRows(codex, 0), ...Array(12).fill(null)].slice(0, 12), items: [`NEXT: ${GOAL_PAGES[1]}`, 'BACK'] });
  const said = (g) => panel(g, 'MILESTONE', 'METRES IN ALL 2500');
  // all his runs so far have climbed 2499 m: the first metre of this one passes the first step of METRES IN ALL
  const before = { codex: { climbed: 2499 } };
  assert.equal(stepsPassed(tidy(before.codex)), 0, 'no step is passed before the run');
  const game = await start(stored(before));
  let early = false;
  for (let i = 0; i < 2 * SECOND; i++) { game.frames(1); early = early || said(game); }
  assert.ok(height(game, 0) && !early, 'he stands on the first rock, 0 m up: nothing is said yet');
  press(game, 'Space');
  let heard = false;
  for (let i = 0; i < 30 * SECOND && !heard; i++) { game.frames(1); heard = said(game); }
  assert.ok(heard, 'the metre that passes the step: a panel names the milestone and its step');
  assert.ok(!height(game, 0), 'he has gained height by then');
  press(game, 'KeyT', 'KeyT');                                 // he gives the run up
  game.frames(6);                                              // the scene of the title stands
  assert.ok(shows(game, WIN.title()), 'on the title, without a best');
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, CODEX_WIN([0, 2499, 0, tidy(kept(game).codex).found.length, 0])), 'the codex counts no run, no metre and no step of it');
  press(game, 'ArrowDown', 'Enter');
  const asked = goals(tidy(before.codex));
  assert.deepEqual([asked.rows[2].name, asked.rows[9].name], ['METRES IN A RUN  0 OF 500', 'METRES IN ALL  2499 OF 2500']);
  assert.ok(shows(game, asked, 0), 'and its goals stand where they stood');
  press(game, 'Escape', 'Escape', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // out to the title with the codex still chosen, one item on: OPTIONS / EXTRAS, HINTS: all he has is stored anew
  assert.equal(kept(game).settings.hints, false, 'a switch stores everything');
  assert.deepEqual([kept(game).codex.runs, kept(game).codex.climbed, kept(game).codex.tally], [0, 2499, {}], 'nothing of the run that was given up is in it');
  // the same run, let go on to its end
  const whole = await start(stored(before));
  whole.frames(2 * SECOND);
  press(whole, 'Space');
  let times = 0, was = false;
  for (let i = 0; i < 120 * SECOND && !over(whole); i++) { whole.frames(1); const now = said(whole); if (now && !was) times++; was = now; }
  assert.ok(over(whole), 'the run ends');
  assert.equal(times, 1, 'the panel came once');
  const c = kept(whole).codex, b = best(whole);
  assert.ok(b.height >= 1);
  assert.deepEqual([c.runs, c.climbed, c.tally.height], [1, 2499 + b.height, b.height], 'the run is counted with its metres');
  assert.deepEqual([c.tally.stage, b.stage >= 1], [b.stage, true], 'and the stage it ended in is a stage reached, the first one too');
  assert.ok(stepsPassed(tidy(c)) >= 1, 'and the step stays passed');
  whole.frames(SECOND);
  press(whole, 'ArrowUp', 'Enter');                             // HOME
  whole.frames(6);
  press(whole, 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'Enter');      // kinetic bounce CODEX, MILESTONES
  const now = goals(tidy(c));
  assert.equal(now.rows[9].name, `METRES IN ALL  ${2499 + b.height} OF 10K`);
  assert.ok(shows(whole, now, 0), 'the goal shows its first light');
});

test('a finger that opens a prompt (NAME) and whose lift the browser never tells: the next tap in a run still launches', async () => {
  for (const forget of [true, false]) await liftLost(forget);
});
async function liftLost(forget) {
  const options = ['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL'];
  const game = await openGame({ name: 'FINGER' });
  game.frames(1);
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // OPTIONS / EXTRAS
  const win = WIN.settings(options), r = layoutWindow(game.picture, font, win).items[5];
  assert.equal(win.items[5], 'NAME: - - -');
  game.pointerDown(r.x + 5, r.y + 3, true);                  // NAME: the prompt opens under the finger
  game.frames(1);
  assert.equal(game.prompts.length, 1, 'the name was asked');
  game.loseLift(forget);                                    // and the browser never says that the finger lifted
  press(game, 'Escape', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter', 'Enter');      // the title, SINGLE PLAYER, FREE CLIMB
  assert.ok(inRun(game) && height(game, 0), 'a run has begun');
  game.tap(90, 200, true);                                  // a finger in the run: it winds, and its lift launches
  game.frames(2 * SECOND);
  assert.ok(inRun(game) && !height(game, 0), `the lift was heard: the seeker has climbed (${forget ? 'the browser forgot the finger' : 'the browser still holds it'})`);
}
