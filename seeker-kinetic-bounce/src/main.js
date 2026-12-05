// Start-up, the fixed-step loop and the flow of screens:
// loading → title → run → pause → run over, with settings, credits and help, the question
// before a run is given up, the window that shares a result, and the lists of the best.
// The only module that connects simulation, drawing, input and storage.
import { T } from './tuning.js';
import { createRun, step, warpToStage, predictPath, medalFor, nextMedal, clock, sprintMedal, nextSprintMedal, poseAt } from './sim.js';
import { paletteAt, openAt } from './stages.js';
import { makeFb, fitView, fitWindow, col, clear, mix, veil, hash2 } from './render/fb.js';
import { makeSpace, drawSpace } from './render/space.js';
import { loadImages, buildArt, idleFrame } from './render/sprites.js';
import { makeCamera, updateCamera, drawWorld } from './render/world.js';
import { drawAim } from './render/aim.js';
import { createFx, fxEvents, fxTick, shakeY, drawFx, drawFlash, showCard, nudgeOf } from './render/fx.js';
import { makeLight, lightEvents, lightTick, litPalette, drawLight } from './render/light.js';
import { makeHero, heroEvents, drawHero } from './render/hero.js';
import { drawCreatures } from './render/creatures.js';
import { drawHud, drawWindow, drawCard, drawHint, layoutWindow, hitItem, hitHint, hitArrow, hitButton, wrap, HELP, HELP_MENUS, HELP_TOUCH, CREDITS, CREDITS_MORE, CREDIT_PAGES, UI, CARD_STAY, cardOpen, cardBox, textW } from './render/hud.js';
import { drawName, nameSize, drawWord, wordSize } from './render/logo.js';
import { quietRun, TITLE_DROP } from './title.js';
import { practiceRun, createPractice, advance, stepOf } from './practice.js';
import { createInput, KEYS } from './input.js';
import { load, save as saveTo, record, recordDaily, recordSprint, defaults, KEY } from './store.js';
import { lostTo, sights, meet, deeds, note, close, runNotes, dayOf, daySeed, summary, hallOf, codexItems, foundPairs, goalRows, sprinted, GOAL_PAGES, FOUND_PAGES } from './codex.js';
import { createAudio } from './audio.js';
import { resultWords, resultLines, resultText, postUrl, picturePng, feedbackUrl } from './share.js';
import { drawResult, RESULT } from './render/result.js';
import { makeTape, record as tapeRecord, pack, unpack } from './replay.js';
import { Ranks, cleanName, shortAddress, beats, dOf, TOP } from './net/ranks.js';
import { RELAYS, postingKey, Pool } from './net/nostr.js';
import { Room, Lobby, makeCode, cleanCode, aliasOf, MAX_PLAYERS, ICE } from './net/room.js';
import { SEND_EVERY, TINTS, AWAY_MS, stateOf, makeField, hear, forget, ghostAt, others, pullOf, standings } from './together.js';
import { drawGhosts } from './render/ghosts.js';
import { Chain } from './net/chain.js';
import { discover, link as linkWallet } from './net/wallet.js';
import { makeBot, botTick, pullFor, LEVEL_NAMES } from './bots.js';
import { makeCompanion, drawPerched, drawFlyBy, drawLeaving, leave, settle, sighted, drawHover, lead, circle, drawAct } from './render/companion.js';
import { makeIntro, introAt, lineAt, fallPalette, FALL, DROP, HUSH } from './intro.js';
import { drawSurface, drawLine, drawGlare, drawCarried, inkText, halo } from './render/intro.js';
import { nameStyled, blend } from './render/ornament.js';
window.skbBegun = true;                 // boot.js (before the game) is silent from now on

const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const off = document.createElement('canvas'), offCtx = off.getContext('2d');
const sky = document.getElementById('space'), skyCtx = sky.getContext('2d');            // the backdrop behind the picture
const skyOff = document.createElement('canvas'), skyOffCtx = skyOff.getContext('2d');
const msg = document.getElementById('msg');
const PRESS_KEYS = ['Space', 'Enter', 'ArrowUp'];
const OVER_GUARD = 500;                                 // ms: the window at the end of a run hears no launch this long after it opened
const SETTINGS = ['music', 'sound', 'shake', 'softFlash', 'hints', 'post'];
// What the title calls two of its windows. The codex is this game's own, not the Seeker Codex;
// the options have grown beyond settings.
const CODEX_NAME = 'kinetic bounce CODEX', OPTIONS_NAME = 'OPTIONS / EXTRAS';
// The items of the options that switch something, by how their words begin.
const SWITCHES = { 'SCREEN SHAKE': 'shake', 'SCREEN FLASHES': 'softFlash', HINTS: 'hints', 'TOP 10 AUTO': 'post' };
const switchOf = (item) => Object.keys(SWITCHES).find((w) => item.startsWith(`${w} `));
const STEPS = 2;                                        // the first two settings, music and sound, are steps from 0 to 4
let unmuted = null;                                     // the steps M took away, to bring back with the next M (only in this page)
// What the window PRIVACY says: what the game keeps, where it reaches out, and what is public.
const PRIVACY = [
  'Kept in this browser only (other games of this site can read it): best values, codex, options, your name, a wallet link. No account, no cookies, no tracking.', '',
  'TOP 10, SUBMIT and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address. So do the players of a battle royale, and whoever finds its code.', '',
  'What you SUBMIT is public for good: it stays on the relays, also after UNLINK and ERASE. With a wallet linked, TOP 10 AUTO does it for a new best.',
];
const pet = makeCompanion();                            // the scarab that goes through the whole game, only ever seen
let erased = false, privFrom = 'settings';              // the window PRIVACY says that everything was erased; where it was opened from
// The window FEEDBACK: a bug or a wish becomes a prepared issue on GitHub, in a new tab.
const FEEDBACK_SAYS = ['Found a bug, or wish for something? Each opens a prepared issue on GitHub in a new tab.', '', 'You need a GitHub account. What you write there is public.'];
// Fullscreen where the browser offers it (the iPhone does not): the F key and an item in the settings.
const canFull = !!document.fullscreenEnabled;
let fullRetry = false;
// What this browser offers for sharing a picture: its own menu for sharing files (phones,
// mostly), and a clipboard that takes images.
const nav = window.navigator || {}, PNG = 'image/png', PICTURE = 'kinetic-bounce.png';
const canSend = (() => {
  try { return !!nav.share && !!nav.canShare && nav.canShare({ files: [new File([new Uint8Array(1)], PICTURE, { type: PNG })] }); } catch { return false; }
})();
const canCopy = !!(nav.clipboard && nav.clipboard.write) && typeof ClipboardItem === 'function';

// localStorage may be locked; then the game runs on its defaults and saving quietly fails.
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const data = load(storage);
// The game open in two tabs of one browser: they share the storage, and each would write back
// what it read when it opened over what the other has saved since. So the tab that opens, or
// takes the game back with PLAY HERE, says so on a channel between the tabs (nothing of it is
// stored), and every other tab stands aside (screen 'aside'): it lets go of its run and saves
// nothing until the game is taken back there. A browser without such channels has no guard.
const tab = Math.random().toString(36).slice(2, 10);
const tabs = (() => { try { return new BroadcastChannel('seeker-kinetic-bounce'); } catch { return null; } })();
let aside = false;
function here() { try { if (tabs) tabs.postMessage({ here: tab }); } catch { /* closed: there is no other tab to tell */ } }
function save(where, what) { return !aside && saveTo(where, what); }
const audio = createAudio();
audio.set(data.settings);

let view, fb, image, art = null;
let win, wide, wideImage;                              // where picture and backdrop sit in the window; the backdrop's buffer
const space = makeSpace();
let sunk = 0, camWas = 0;                              // how far the backdrop has sunk; the camera a tick ago
let spaceAt = -1, rockAt = 0;                          // the backdrop's last picture: its frame of the clock, and where the spire stood
let st = null, cam = null, fx = null, light = null, hero = null, low = 0;      // light: what the light of the scene remembers; low: the scene is drawn this many pixels lower
let screen = 'loading', back = 'title', backSel = 0, sel = 0, result = null, overAt = 0;
// The run's own copy of the codex: its milestones and numbers count only when the run does.
// notes: its counts for the milestones. cards: panels that wait their turn. mark: the best
// height before this run. daily: the day whose shaft this run climbs ('' for a run of its own).
// counts: whether the run counts at all (one started higher up with ?stage=N does not).
// had: how many entries of the codex were found before this run.
let book = null, notes = null, cards = [], mark = 0, daily = '', passed = false, cause = '', causeBy = '', counts = true, had = 0;
let practice = null;                                     // the practice shaft that is being climbed, or null
let asking = '';                                       // the question on the screen 'ask': 'restart' or 'title'
let last = 0, acc = 0, pressed = false;                 // pressed: the button went down since the last tick
const keysDown = new Set();                             // the launch keys that are down; the button is held while one of them or the pointer is
let pointerDown = false;
let fingers = false;                                    // the last input was a finger: the help speaks of taps
let dropped = false;                                    // a pause has taken the button away: a grip ends without a launch
let chosen = null;                                       // the window last drawn: its screen, its items, the one chosen (within())
let overShown = 0;                                      // when the window at the end of the run opened
// The result that is being shared: { lines: what the window says of it, post: the words of a
// post, line by line, items, png: its picture as a
// file in the making, blob: that file once it is made, note: what the window says about the
// last thing done }. armed: what a tap has chosen in that window; it happens when the pointer lifts.
let share = null, armed = null;
// The intro while it plays (intro.js), or null.
let clip = null;
// Soft changes. fade: the picture that was shown before an input changed the screen, laid over
// the new one for a moment: { from, at, ms }. turn: the same for the world alone, when a new
// scene begins. shown, world: the last picture and the last world drawn, to fade from. glide:
// the scene of the title lies lower than a run; from there the picture glides up: { from, at }.
// dust: the frame in which a window last opened: gold dust rises from its frame.
let fade = null, turn = null, shown = null, world = null, glide = null, dust = -1000;
const FADE = 80, TURN = 320, GLIDE = 450, DUST = 7, AFTER_INTRO = 700;
let ending = null;                                      // where the seeker fell and when: the light sinks there { tick, x, y }
let skySaid = false;                                    // the panel of the open sky has been shown in this run
let acted = '';                                         // the item the input that is being handled has chosen
const BACKS = /^(BACK|HOME|RESUME|LEAVE)$/;             // the items that lead out of a window

// The lists of the best (net/ranks.js). The game opens no connection before the player opens
// TOP 10 or enters a run, and closes them all when he leaves those windows.
// ?relay=ws://localhost:7777 is a sandbox for trying the lists out: the game reads and writes
// only that relay on this machine, and asks no chain who holds a seeker. What it keeps there
// it keeps apart: nothing of a sandbox ever reaches the public relays.
const sandbox = (() => { const r = new URLSearchParams(location.search).get('relay'); return r && /^ws:\/\/(localhost|127\.0\.0\.1):\d+$/.test(r) ? r : ''; })();
// kept: what this browser keeps for the lists, apart from the game's own entry: the key that
// signs its entries, the wallet linked to it, the player's name, what it has entered, and
// the list for all time as it last stood.
const LISTS_KEY = sandbox ? 'seeker-kinetic-bounce:lists:sandbox' : 'seeker-kinetic-bounce:lists';
const readKept = () => { try { const v = JSON.parse(storage.getItem(LISTS_KEY)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
const kept = readKept();
const keep = () => { if (aside) return; try { storage.setItem(LISTS_KEY, JSON.stringify(kept)); } catch { /* locked: nothing is kept */ } };
if (kept.link && !kept.told) { kept.told = true; keep(); }      // a linked wallet has read what reaches the net: one state for every way into it
const PAGES = ['CLIMB', 'SPRINT', 'YESTERDAY', 'ALL TIME'];
const PAGE_NAMES = ['CLIMB TODAY', 'SPRINT TODAY', 'YESTERDAY', 'ALL TIME'];      // as NEXT names them
const SUBMIT_ASKS = ['Only holders of a SEEKER NET seeker enter the lists.', 'Your wallet shares its address and signs one message. That is free and no transaction: it moves nothing.', 'Public for good: your address, your name, the result and the inputs of every run you enter.'];
const SEND_STEPS = { seeker: 'CHECKING YOUR SEEKER...', relays: 'REACHING THE RELAYS...', sending: 'SENDING...' };
const SUBMIT_TITLE = 'SUBMIT - TOP 10';
const SEND_ERRORS = { link: 'LINK YOUR WALLET FIRST', none: 'THIS ADDRESS HOLDS NO SEEKER', chain: 'THE CHAIN DOES NOT ANSWER', offline: 'NOT ENTERED: NO RELAY TOOK IT', long: 'NOT ENTERED: TOO LONG A RUN' };
// What a relay did with the entry, as a light in the window SUBMIT.
const RELAY_LIGHT = { '': '', waiting: 'waiting', ok: 'ok', refused: 'bad', silent: 'bad', away: '' };
const CUPS = ['gold', 'silver', 'bronze'];
// ranks: the lists at work, while one of their windows is open. tape: the inputs of the run,
// while it may be entered (not one with ?seed=, ?stage= or ?day=, not the practice shaft).
// entry: the run that has ended and may be entered. page: the page of TOP 10; topFrom: the
// window it was opened from. sub: the window SUBMIT: { wallets: those found (null while
// looking), note, busy: something is on its way, sent }.
let wipes = 0;                                          // how often ERASE MY DATA has been chosen: what was asked before it comes back to nothing
let ranks = null, tape = null, entry = null, page = 0, topFrom = 'today', sub = null, goalPage = 0, foundPage = 0, posting = 0;      // posting: entries on their way

// Climbing together (together.js, net/room.js): several players in the same shaft, each in
// his own game, the others as ghosts; the fog follows whoever leads. mp is null until the
// player opens BATTLE ROYALE: { key, lobby: the public rooms, room: the one he is in (or null),
// field: what is known of the others in a climb (or null), names: who began it, note: a line
// for the window, sentAt: when he last said where he is }.
let mp = null;
const SLOTS = 3, PLACES = 8;                            // the lobby shows this many open games to enter at once, the window OPEN GAMES this many
const BOTS = 3;                                         // a climb against bots has up to this many
const GONE = { none: 'NO GAME ANSWERS TO THAT CODE', full: 'THAT GAME IS FULL', begun: 'THEY ARE CLIMBING ALREADY', rules: 'THEY PLAY ANOTHER VERSION', closed: 'THE HOST HAS LEFT', failed: 'NO CONNECTION TO THE HOST' };
// Signing and sealing need crypto.subtle, which a browser gives only to a page under https or
// on localhost: under the PC's address in the home network a room would never open.
const safe = () => typeof crypto === 'object' && !!crypto && !!crypto.subtle;
const NEEDS = 'NEEDS HTTPS OR LOCALHOST';                 // what the lobby, TOP 10, SUBMIT and LINK A WALLET say there
const canMeet = () => safe() && typeof RTCPeerConnection === 'function';

// The picture buffer keeps the internal resolution; the canvas shows it scaled by a whole
// number of device pixels.
function resize() {
  const dpr = window.devicePixelRatio || 1, devW = Math.floor(window.innerWidth * dpr), devH = Math.floor(window.innerHeight * dpr);
  view = fitView(devW, devH);
  fb = makeFb(view.w, view.h);
  image = new ImageData(fb.bytes, fb.w, fb.h);
  off.width = fb.w; off.height = fb.h;
  canvas.width = fb.w * view.scale; canvas.height = fb.h * view.scale;
  canvas.style.width = `${canvas.width / dpr}px`;
  canvas.style.height = `${canvas.height / dpr}px`;
  // The picture sits in the middle of the window. The backdrop covers the whole window with
  // pixels of the same size on the same grid.
  win = fitWindow(devW, devH, view);
  canvas.style.left = `${win.gx / dpr}px`;
  canvas.style.top = `${win.gy / dpr}px`;
  wide = makeFb(win.w, win.h);
  wideImage = new ImageData(wide.bytes, wide.w, wide.h);
  skyOff.width = wide.w; skyOff.height = wide.h;
  sky.width = wide.w * view.scale; sky.height = wide.h * view.scale;
  sky.style.left = `${win.x / dpr}px`;
  sky.style.top = `${win.y / dpr}px`;
  sky.style.width = `${sky.width / dpr}px`;
  sky.style.height = `${sky.height / dpr}px`;
  spaceAt = -1;                                           // the backdrop is drawn anew
}

// The backdrop around the picture, drawn anew on the 12 per second clock of the animations,
// and at once when the spire has moved a pixel: its flanks never lag behind the cave.
function drawBackdrop(now) {
  const at = Math.floor(now * 12 / 1000), rock = cam ? Math.floor(cam.y / 4) : 0;
  if (at === spaceAt && rock === rockAt) return;
  spaceAt = at; rockAt = rock;
  drawSpace(wide, space, win.left, sunk, cam ? cam.y : 0, at);
  skyOffCtx.putImageData(wideImage, 0, 0);
  skyCtx.imageSmoothingEnabled = false;
  skyCtx.drawImage(skyOff, 0, 0, sky.width, sky.height);
}

// The picture f.from laid over the picture that is drawn, less and less, for f.ms. Returns the
// fade while it lasts, then null.
function laid(f, now) {
  if (!f) return null;
  const u = (now - f.at) / f.ms, px = fb.px;
  if (u >= 1 || f.from.length !== px.length) return null;
  const a = u <= 0 ? 1 : 1 - u * u * (3 - 2 * u);
  for (let i = 0; i < px.length; i++) { const q = f.from[i]; if (q !== px[i]) px[i] = mix(px[i], q, a); }
  return f;
}

function present() {
  fade = laid(fade, performance.now());
  if (!shown || shown.length !== fb.px.length) shown = new Uint32Array(fb.px.length);
  shown.set(fb.px);
  offCtx.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
}

// A short message instead of an empty or frozen picture. The sound stops with the game and
// stays off: nothing wakes it again.
let failed = false;
function fail(err) {
  failed = true;
  const text = err && err.message ? err.message : String(err);
  console.error(err);
  msg.hidden = false;
  msg.textContent = /^Could not load/.test(text)
    ? (/^https?:$/.test(location.protocol || '') ? `${text}. Please reload the page.` : `${text}. Start the game through a local server: node tools/serve.mjs`)      // opened as a file, a browser loads no modules
    : `Something went wrong: ${text}`;
  audio.sleep();
}

// The loading screen needs no image: the name is drawn in code.
function drawLoading() {
  clear(fb, col('#0F0E16'));
  const [w, h] = nameSize(4);
  drawName(fb, (fb.w - w) >> 1, (fb.h - h) >> 1, 4, col(UI.bright));
  present();
  drawBackdrop(performance.now());
}

function scene(run, drop = 0) {
  const now = performance.now();
  turn = st && world && world.length === fb.px.length ? { from: world.slice(), at: now, ms: TURN } : null;
  glide = st && low > drop ? { from: low, at: now } : null;      // from the title into a run: the picture glides up
  ending = null;
  st = run; low = drop;
  cam = makeCamera();
  fx = createFx();
  light = makeLight();
  hero = makeHero();
  updateCamera(cam, st, fb.h);
  camWas = cam.y;                                       // a new scene is no climb
}

// Every run gets a new seed; ?seed=123 repeats a run exactly, ?stage=3 starts higher up. The
// shaft of the day has the seed of its date: day is that date, or '' for a run of its own.
// sprint: two stages of that shaft against the clock.
function newRun(day = '', sprint = false) {
  practice = null;
  const query = new URLSearchParams(location.search), fixed = query.get('seed');
  scene(createRun(day ? daySeed(day) : fixed !== null ? Number(fixed) : Math.floor(Math.random() * 2 ** 32), { sprint }));
  if (query.get('stage')) { warpToStage(st, Number(query.get('stage'))); cam.set = false; updateCamera(cam, st, fb.h); }
  result = null; pressed = false; letGo();
  book = structuredClone(data.codex); book.found = data.codex.found; book.counts = data.codex.counts; notes = runNotes(); cards = [];
  mark = sprint ? 0 : data.best.height; daily = day; passed = false; cause = ''; causeBy = ''; skySaid = false;      // a sprint passes no best height
  had = data.codex.found.length;
  counts = !query.has('stage');
  tape = counts && !query.has('seed') && !query.has('day') ? makeTape() : null;      // a run someone chose is not one for the lists
  entry = null; sub = null;
  if (sprint) card('SPRINT', `Shaft of ${day}`);
  else if (day) card("TODAY'S SHAFT", day);
  screen = 'run';
}

// The day whose shaft TODAY climbs: the player's date, or ?day=2026-11-21 for the shaft of
// another day.
function today() {
  const fixed = new URLSearchParams(location.search).get('day');
  return fixed && /^\d{4}-\d{2}-\d{2}$/.test(fixed) ? fixed : dayOf(new Date());
}

// The practice shaft: before the first run, or from the help. Nothing of it counts.
function beginPractice() {
  scene(practiceRun());
  practice = createPractice();
  result = null; pressed = false; letGo();
  book = structuredClone(data.codex); book.found = data.codex.found; book.counts = data.codex.counts; notes = runNotes(); cards = [];
  mark = 0; daily = ''; passed = false; cause = ''; causeBy = ''; counts = false;
  tape = null; entry = null; sub = null;
  screen = 'run';
}

// Its end, by the string or by SKIP: it is not offered again, and a run begins.
function endPractice() {
  data.intro = true;
  save(storage, data);
  newRun();
  card('THE CLIMB BEGINS', 'This one counts');
}

// The first FREE CLIMB leads through the practice shaft, unless the address asks for a certain run.
function firstTime() {
  const query = new URLSearchParams(location.search);
  return !data.intro && !query.has('seed') && !query.has('stage');
}

// A panel that waits until the one before it has closed.
function card(title, text) { cards.push({ title, text }); }

// What the run has reached in this tick goes into its copy of the codex, and what is new is
// said in a panel: a milestone, the best height passed, and a thing seen for the first time
// (unless the hints are off). What he has seen stays seen and what he has found stays found,
// also when the run is given up: that goes into the codex itself and is saved at once.
function chronicle(ev) {
  if (!counts) return;                                  // a run for looking around says nothing and records nothing
  if (!st.sprint) for (const m of note(book, notes, ev, st)) card('MILESTONE', m.name);      // milestones belong to runs
  if (deeds(data.codex, ev, st)) save(storage, data);
  if (st.tick % T.ANIM === 0) {
    const fresh = meet(data.codex, sights(st, cam.y, fb.h));      // a creature or a growth that is seen is found with it
    if (fresh.length) save(storage, data);
    if (data.settings.hints) for (const e of fresh) card(e.name, e.line);
  }
  if (!passed && mark > 0 && st.maxM > mark) { passed = true; card('NEW BEST', `${st.maxM} m`); circle(pet, Math.floor(performance.now() * 12 / 1000)); }      // the scarab circles him
  if (!skySaid && openAt(st.stage, cam.y + fb.h * T.CAM_ANCHOR) > 0.5) { skySaid = true; if (data.settings.hints) card('OPEN SKY', 'The shaft opens to the night'); }
  if (ev.some((e) => e.type === 'light')) card('SHAFT OF LIGHT', 'No flood, no hurry');
  if (cards.length && fx.cardT === 0) { const c = cards.shift(); showCard(fx, null, c.title, c.text); }
}

// The quiet scene, drawn a little lower: the turning rock stays clear of the title's menu.
// Settings, credits and the help opened from the title keep it where it is.
function toTitle() {
  practice = null;
  tape = null; entry = null; sub = null; gate = null;
  closeTogether();
  scene(quietRun(), TITLE_DROP);
  screen = 'title'; sel = 0;
}

// Another tab has opened the game, or taken it back: this one lets go of all it was doing (a
// run, a room, a window) and stands aside. What is still on its way (an entry, a signature)
// arrives, but nothing of it is saved here.
function elsewhere() {
  if (aside) return;
  aside = true;
  toTitle();
  pressed = false; letGo(); keysDown.clear(); pointerDown = false; armed = null;
  screen = 'aside'; sel = 0;
}

// PLAY HERE: the game comes back to this tab. It reads what the other tab has saved, says that
// it is here, and saves on top of that from now on.
function playHere() {
  Object.assign(data, load(storage));
  for (const k of Object.keys(kept)) delete kept[k];
  Object.assign(kept, readKept());
  if (ranks && !posting) { ranks.close(); ranks = null; }      // lists made with what was kept before
  aside = false; unmuted = null;
  here();
  audio.set(data.settings);
  toTitle();
}

// An address that asks for a certain run goes straight to it, as it leads past the practice shaft.
function plain() { const q = new URLSearchParams(location.search); return !q.has('seed') && !q.has('stage'); }

// How the game begins once it has loaded: with the greeting, which asks for a key or a tap
// (sound may only begin with one), and then the intro. It belongs to the game and is its way
// in, every time the page is loaded; any key or tap skips it.
function begin() {
  turn = null; glide = null;
  if (plain()) screen = 'welcome';
}

// The intro: its own quiet scene, in which the seeker will land on the first rock.
function beginIntro() {
  practice = null; tape = null; entry = null; sub = null;
  closeTogether();
  scene(quietRun(), TITLE_DROP);
  turn = null; glide = null;
  clip = makeIntro();
  screen = 'intro'; sel = 0;
}

// Its end. Played to its end, its scene is the scene of the title: the seeker stands where he
// was set down, and the title comes in softly. Skipped, the title begins as it always does.
function endIntro(skipped) {
  clip = null;
  if (skipped) { toTitle(); turn = null; glide = null; } else { screen = 'title'; sel = 0; }
  if (shown) fade = { from: shown.slice(), at: performance.now(), ms: skipped ? 3 * FADE : AFTER_INTRO };
}

// One tick of the intro. On the surface only its clock runs. In the fall the scarab's light
// carries the seeker down the shaft: he is put where the fall has him, and the camera stays on
// him. Then he is let go, and the run of the scene lets him land on the rock like any landing.
function introTick() {
  const c = clip, was = introAt(c.t), at = introAt(++c.t), k = st.seeker;
  const say = (type) => audio.events([{ type }]);
  if (was.rift <= 0 && at.rift > 0) say('rift');
  if (was.call < 0 && at.call >= 0) say('call');
  if (was.leap < 0 && at.leap >= 0) say('leap');
  if (at.part === 'surface') return;
  if (at.part === 'done') { endIntro(false); return; }
  if (at.part === 'fall') {
    st.tick++; st.clock++;
    const p = poseAt(st.blocks[0], st.clock);
    if (was.part === 'surface') k.t0 = st.tick;
    st.mode = 'fly'; k.block = 0; k.from = 0; k.clear = true; k.straight = 0; k.vx = 0; k.vy = 1;
    k.x = p.x; k.y = p.y - DROP - at.depth;
    cam.y = k.y - fb.h * 0.45; cam.set = true; camWas = cam.y;
    c.hover = { x: k.x, y: k.y - 17 };                    // where the scarab will let him go
    fxTick(fx, st); lightTick(light);
    return;
  }
  const ev = step(st, null);
  fxEvents(fx, ev, st, paletteAt(st.stage, k.y), data.settings);
  fxTick(fx, st);
  lightEvents(light, ev, st);
  lightTick(light);
  audio.events(ev);
  updateCamera(cam, st, fb.h);
  camWas = cam.y;
  if (c.landed < 0 && ev.some((e) => e.type === 'land')) {      // he stands: a warm light, the chord of the Deep, and the music is there
    c.landed = c.t;
    lightEvents(light, [{ type: 'powerup', kind: 'attune', x: k.x, y: k.y }], st);
    say('arrive');
  }
}

function open(name) {
  if (name === 'settings' || name === 'credits' || name === 'help' || name === 'codex') { back = screen; backSel = sel; }      // what was chosen there stays chosen
  screen = name; sel = 0; creditPage = 0; chosen = null;
}

function goBack() {
  if (screen === 'share') { screen = 'over'; sel = 1; share = null; }      // SHARE stays chosen; what a finger still holds armed finds the window gone
  else if (screen === 'pause') screen = 'run';
  else if (screen === 'today') { screen = 'title'; sel = 0; }      // SINGLE PLAYER stays chosen
  else if (screen === 'together') { closeTogether(); screen = 'title'; sel = 1; }      // BATTLE ROYALE stays chosen
  else if (screen === 'games') { screen = 'together'; sel = 5; }      // JOIN OPEN GAMES stays chosen
  else if (screen === 'room') { mp.room.leave(); mp.room = null; mp.field = null; mp.note = ''; screen = 'together'; sel = mp.pick || 0; }      // the way into the room stays chosen
  else if (screen === 'bots' && gate) { closeTogether(); screen = 'relays'; sel = windowFor().items.indexOf('AGAINST BOTS'); }      // reached from the notice before the net: there is no lobby behind it
  else if (screen === 'bots') { mp.room = null; mp.field = null; mp.bots = null; mp.note = ''; screen = 'together'; sel = 0; }
  else if (screen === 'top') { screen = topFrom; sel = topFrom === 'submit' ? 0 : topFrom === 'today' ? 3 : 2; }      // TOP 10 stays chosen
  else if (screen === 'submit') { screen = 'over'; if (!sentOnce()) sub = null; sel = windowFor().items.indexOf('SUBMIT TOP 10'); }      // (gone, if a better run of the wallet linked there stands: within() sets the choice right)
  else if (screen === 'settings' || screen === 'credits' || screen === 'help' || screen === 'codex') { screen = back; sel = backSel; }
  else if (screen === 'privacy' && privFrom === 'gate') { screen = 'relays'; sel = windowFor().items.indexOf('PRIVACY'); }      // read: the question again, PRIVACY chosen
  else if (screen === 'privacy' && privFrom === 'title') { screen = 'title'; sel = 5; erased = false; }      // PRIVACY stays chosen
  else if (screen === 'privacy') { screen = 'settings'; sel = windowFor().items.indexOf('PRIVACY'); erased = false; }
  else if (screen === 'feedback') { screen = 'settings'; sel = windowFor().items.indexOf('FEEDBACK'); }
  else if (screen === 'wallet') { screen = 'privacy'; sub = null; sel = Math.max(0, windowFor().items.findIndex((x) => x === 'LINK A WALLET' || x.startsWith('UNLINK '))); }
  else if (screen === 'erase') { screen = 'privacy'; sel = Math.max(0, windowFor().items.indexOf('ERASE MY DATA')); }
  else if (screen === 'unlink') { screen = 'privacy'; sel = Math.max(0, windowFor().items.findIndex((x) => x === 'LINK A WALLET' || x.startsWith('UNLINK '))); }
  else if (screen === 'found' || screen === 'marks') { sel = screen === 'marks' ? 1 : 0; screen = 'codex'; }      // FOUND or MILESTONES stays chosen
  else if (screen === 'relays') { screen = gate.from; sel = gate.sel; gate = null; }
  else if (screen === 'how') { screen = 'help'; sel = 0; }
  else if (screen === 'ask') screen = 'run';            // RESUME, and Esc: the run goes on
  else if (screen === 'over') leaveRun();              // Esc: LEAVE, the first way out at its foot
}

// LEAVE at the end of a run: back to the window the run was begun from, the way in chosen. A run
// of his own leads to SINGLE PLAYER (FREE CLIMB, DAILY CLIMB or DAILY SPRINT chosen); a climb
// together leaves its room and leads to the lobby, the item chosen that led into the room (bots:
// AGAINST BOTS). The bots reached from the notice before the net lead to that notice: there is no
// lobby on that way. HOME leads to the title.
function leaveRun() {
  if (!result || !result.together) { const pick = daily ? (st.sprint ? 2 : 1) : 0; toTitle(); screen = 'today'; sel = pick; return; }
  if (gate) { const g = gate; toTitle(); gate = g; screen = 'relays'; sel = windowFor().items.indexOf('AGAINST BOTS'); return; }
  const bots = !!mp.bots;
  if (!bots) mp.room.leave();
  mp.room = null; mp.field = null; mp.bots = null; mp.note = '';
  practice = null; tape = null; entry = null; sub = null;
  scene(quietRun(), TITLE_DROP);
  screen = 'together'; sel = bots ? 0 : mp.pick || 0;
}

// A question of the browser (prompt). A finger that opened it may never be told to lift: from
// then on every pointer counts as up, so that the next lift lets go (input.release()).
function askBrowser(text, was) {
  let v = null;
  try { v = window.prompt(text, was); } catch { /* no such window here */ }
  input.release(); letGo();
  return v;
}

// The game counts the button as up, whatever the player's fingers do.
function letGo() {
  keysDown.clear();
  pointerDown = false;
}

// A climb among players has no pause: the others climb on, and the fog with them. It can only
// be left. Against bots he plays alone: there the pause stays, and the bots pause with him.
const battle = () => !!(mp && mp.field && !mp.bots);
// Whether the run runs: on its own screen, and in a climb together also under the question
// whether he leaves.
const live = () => screen === 'run' || (screen === 'ask' && battle());

function pause() {
  if (screen !== 'run' || st.mode === 'dead' || battle()) return;
  fx.flash = 0; fx.shake = 0;                           // nothing frozen under the window
  pressed = false; letGo(); dropped = true;             // and no launch waits for the run to go on: a grip ends without one
  open('pause');
}

// The browser window loses its focus, or the page is hidden: a run of his own pauses. A climb
// among players goes on, but a key or finger held now is let go elsewhere and never comes up
// here: the game lets the button go, without a launch.
function away() {
  if (live() && battle()) { pressed = false; letGo(); dropped = true; return; }
  pause();
}

// H: the help, from the title, a pause or the end of a run. A run pauses first, and the
// help closes into the pause: nothing goes on unasked. While the seeker dies, pause()
// refuses and the screen stays the run: H does nothing then, like the pause itself.
function help() {
  if (screen === 'run' && battle()) return;             // nothing stops a climb together
  if (screen === 'run') pause();
  if (screen === 'title' || screen === 'pause' || screen === 'over') { open('help'); sel = windowFor().items.indexOf('BACK'); }      // BACK is chosen: one more key closes it
}

// The question before a run is given up, for a new run ('restart') or for the title ('title').
// A run pauses first. The question has the yes and RESUME, and RESUME is chosen: one more press
// out of the flow of the game ends nothing, it goes straight on with the run (not into the
// pause, even when the pause asked). While the seeker dies, pause() refuses and nothing happens.
function ask(what) {
  if (battle()) {                                       // the climb goes on under the question
    if (screen !== 'run' || st.mode === 'dead' || what !== 'title') return;
    pressed = false; letGo(); dropped = true;
    asking = what; screen = 'ask'; sel = 1;
    return;
  }
  if (screen === 'run') pause();
  if (screen !== 'pause') return;
  asking = what;
  screen = 'ask'; sel = 1;
}

// The yes to that question. A run that is given up sets no best values: nothing is recorded.
function giveUp() {
  if (asking !== 'restart') toTitle();
  else if (practice) beginPractice();                   // the practice shaft from its first rock
  else if (mp && mp.bots) startBots();                  // another climb against the same bots
  else newRun(daily, !!st.sprint);
}

// The window SHARE: the result in two lines, and what this browser can do with the words of a
// post about it and with its picture. Nothing leaves the game before the player chooses an item. The picture
// is made now, so that it lies ready then: browsers allow sharing only inside the player's gesture.
function openShare() {
  const mine = { lines: resultLines(result), post: resultText(result), items: [...(canSend ? ['SHARE IMAGE'] : []), 'POST ON X', ...(canCopy ? ['COPY IMAGE'] : []), 'BACK'], blob: null, note: [] };
  mine.png = picturePng(drawResult(art, st, resultWords(result), sunk), RESULT.scale).then((bytes) => { mine.blob = new Blob([bytes], { type: PNG }); return mine.blob; });
  mine.png.catch(() => {});                             // a picture that could not be made is told when it is asked for
  share = mine; armed = null;
  screen = 'share'; sel = 0;
}

// One of the ways to share. SHARE IMAGE hands picture and words to the menu of the device,
// POST ON X opens a new post with the words, COPY IMAGE puts the picture into the clipboard:
// only that item touches the clipboard. A picture still in the making is waited for.
function shareBy(what) {
  const mine = share, say = (...note) => { mine.note = note; };
  say();
  if (what === 'POST ON X') { window.open(postUrl(mine.post), '_blank', 'noopener'); return; }
  let done;
  try {
    if (what === 'COPY IMAGE') done = nav.clipboard.write([new ClipboardItem({ [PNG]: mine.blob || mine.png })]);
    else {
      const send = (blob) => nav.share({ files: [new File([blob], PICTURE, { type: PNG })], text: mine.post.join('\n') });
      done = mine.blob ? send(mine.blob) : mine.png.then(send);
    }
  } catch (err) {
    done = Promise.reject(err);
  }
  if (what === 'COPY IMAGE') done.then(() => say('*IMAGE COPIED', 'Paste it into your post'), () => say('COPYING FAILED'));
  else done.catch((err) => { if (!err || err.name !== 'AbortError') say('SHARING FAILED'); });      // closing the menu is no failure
}

// BATTLE ROYALE on the title: the lobby. Opening it dials the relays and listens for open games.
// For the bots alone (dial false, from the notice before the net) nobody is dialled, and the
// window that opens is theirs.
function openTogether(dial = true) {
  closeTogether();
  const key = roomKey();
  keep();
  mp = { key, lobby: new Lobby({ pool: new Pool(sandbox ? [sandbox] : RELAYS), rules: T.RULES }), room: null, field: null, bots: null, names: [], note: '', sentAt: 0, frameAt: 0 };
  if (dial && safe()) mp.lobby.open();                    // where nothing can be signed, no game can be entered: nobody is dialled
  screen = dial ? 'together' : 'bots'; sel = dial ? 0 : BOTS;      // START is chosen: the bots of last time stand
}

// The key a browser goes by in rooms: one of its own, made once and kept (rk). What travels over
// the relays for a game is signed with it and not with the key of the lists, so that nothing in
// a room points to the entries of this browser, and through them to a wallet.
function roomKey() {
  const own = { sk: kept.rk }, key = postingKey(own);
  kept.rk = own.sk;
  return key;
}

// Leaves everything of climbing together: the room, the lobby, every connection.
function closeTogether() {
  if (!mp) return;
  if (mp.room) mp.room.leave();
  mp.lobby.pool.stop();
  mp = null;
}

function newRoom() {
  const room = new Room({ pool: new Pool(sandbox ? [sandbox] : RELAYS), key: mp.key, rules: T.RULES, name: nameHere(), rtc: () => new RTCPeerConnection({ iceServers: ICE }) });
  room.onData = heardFrom;
  mp.pick = screen === 'games' ? 5 : sel;                 // the item of the lobby that led here (from OPEN GAMES: JOIN OPEN GAMES)
  mp.room = room; mp.field = null; mp.note = '';
  screen = 'room'; sel = 0;
  return room;
}

// What the others call this player: the name he has set, or else the one his key gives him.
function nameHere() { return kept.name || aliasOf(mp.key.pk); }

// The code of a game is asked for with the browser's own little window, like the name.
function enterCode() {
  const v = askBrowser('The code of the game, like AMBER-FOX-27', '');
  if (v === null || v === undefined) return;
  const code = cleanCode(v);
  if (code) newRoom().join(code); else mp.note = 'THAT IS NO CODE';
}

// The name the others see, asked for like the name on the lists (it is the same one).
function nameTogether() {
  const v = askBrowser('Your name for the others: 2 to 12 letters, digits, spaces or hyphens', kept.name || '');
  if (v === null || v === undefined) return;
  kept.name = cleanName(v); keep();
}

// The name from the settings: the one the lists and the battle royale use, asked for once here.
function nameSelf() {
  const v = askBrowser('Your name on the lists and for other players: 2 to 12 letters, digits, spaces or hyphens', kept.name || '');
  if (v === null || v === undefined) return;
  kept.name = cleanName(v); keep();
}

// The window BATTLE ROYALE: what it is, that the players reach each other directly, three ways in,
// the player's name and the open games: JOIN OPEN GAMES leads to all of them (the item says
// NO OPEN GAMES while there are none, and LISTENING... before the relays answer), and below
// it, set apart, stand the first three to enter at once. Those are always three places, so that
// nothing moves under the player's choice while the lobby changes.
function togetherWindow() {
  const says = (str) => wrap(art.font, str, fb.w - 36), open = mp.lobby.list().slice(0, SLOTS);
  const all = mp.lobby.list().length;
  const state = !safe() ? NEEDS : !canMeet() ? 'THIS BROWSER CANNOT CONNECT' : mp.note;
  const join = all ? 'JOIN OPEN GAMES' : mp.lobby.pool.connected() || !safe() ? 'NO OPEN GAMES' : 'LISTENING...';
  return {
    title: 'BATTLE ROYALE (PvP)',
    lines: [...says('Climb the same shaft at the same time. The fog follows whoever leads. Nothing counts here.'), '', ...says("Players connect directly: they can see each other's IP address."), '', state],
    items: ['AGAINST BOTS', 'HOST A GAME', 'HOST PRIVATELY', 'ENTER A CODE', `NAME: ${nameHere()}`, join, ...Array.from({ length: SLOTS }, (_, i) => (open[i] ? `${open[i].code}  ${open[i].n}/${MAX_PLAYERS}` : '- - -')), 'BACK'],
    gaps: [6],
  };
}

// The window OPEN GAMES: every open game the lobby has heard of, the fullest first.
function gamesWindow() {
  const open = mp.lobby.list().slice(0, PLACES);
  return {
    title: 'OPEN GAMES', lines: [!mp.lobby.pool.connected() ? 'LISTENING...' : open.length ? 'CHOOSE A GAME' : 'NO OPEN GAMES'],
    items: [...Array.from({ length: PLACES }, (_, i) => (open[i] ? `${open[i].code}  ${open[i].n}/${MAX_PLAYERS}` : '- - -')), 'BACK'],
  };
}

// The window of a room: its code, who is in it, and for the host START.
function roomWindow() {
  const r = mp.room;
  if (r.state === 'gone') return { title: 'BATTLE ROYALE (PvP)', lines: [GONE[r.why] || 'THE GAME IS OVER', ''], items: ['BACK'] };
  if (r.state !== 'open' && r.state !== 'in') return { title: 'BATTLE ROYALE (PvP)', lines: [r.code, r.hosting ? 'OPENING...' : 'KNOCKING...'], items: ['LEAVE'] };
  const rows = Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p = r.players[i];
    return p ? { rank: String(i + 1), name: p.name || 'SEEKER', value: p.id === r.me ? 'YOU' : p.host ? 'HOST' : '', own: p.id === r.me } : null;
  });
  const what = r.hosting ? (r.open ? 'OPEN TO ALL' : 'PRIVATE: PASS THE CODE ON') : 'WAITING FOR THE HOST';
  return { title: 'BATTLE ROYALE (PvP)', lines: [`CODE  ${r.code}`, what, mp.note], rows, items: r.hosting ? ['START', 'LEAVE'] : ['LEAVE'] };
}

// Against bots: one to three of them, each with a level of its own. It needs no net and no
// room; a room made of nothing stands in, so that the climb is the same as among players.
function botLevels() {
  const b = Array.isArray(kept.bots) ? kept.bots.slice(0, BOTS).map((n) => (Number.isInteger(n) && n >= 0 && n < LEVEL_NAMES.length ? n : 0)) : [];
  while (b.length < BOTS) b.push(b.length ? 0 : 2);       // the first time: one bot, NORMAL
  return b;
}
function botsWindow() {
  const says = (str) => wrap(art.font, str, fb.w - 36), b = botLevels();
  return {
    title: 'AGAINST BOTS',
    lines: [...says('You and up to three bots in the same shaft. The fog follows whoever leads. Nothing counts here.'), '', mp.note],
    items: [...b.map((n, i) => `BOT ${i + 1}: ${LEVEL_NAMES[n]}`), 'START', 'BACK'],
  };
}
function startBots() {
  const levels = botLevels(), seed = Math.floor(Math.random() * 2 ** 32);
  if (!levels.some((n) => n)) { mp.note = 'CHOOSE AT LEAST ONE BOT'; mp.field = null; screen = 'bots'; sel = 0; return; }
  const bots = levels.map((level, i) => ({ id: `bot${i + 1}`, name: `BOT ${i + 1}`, level })).filter((b) => b.level);
  mp.room = { me: 'me', hosting: true, state: 'open', players: [{ id: 'me', name: kept.name || 'YOU' }, ...bots.map(({ id, name }) => ({ id, name }))], send() {}, lock() {}, leave() {} };
  mp.bots = bots.map((b) => ({ id: b.id, bot: makeBot(seed, b.level), out: false }));
  beginClimb(seed);
}

// The host begins the climb: nobody else comes in, and everyone is told the shaft.
function startClimb() {
  const r = mp.room;
  if (r.state !== 'open') return;
  if (r.players.length < 2) { mp.note = 'NOBODY ELSE IS HERE YET'; return; }
  const seed = Math.floor(Math.random() * 2 ** 32);
  r.lock();
  r.send({ t: 'start', seed });
  beginClimb(seed);
}

// The climb together begins, for the host and for every guest: the same shaft, and its fog
// is awake from the first tick. Nothing of it counts for best values, codex or lists.
function beginClimb(seed) {
  practice = null;
  scene(createRun(seed >>> 0));
  st.flood.on = true;
  result = null; pressed = false; letGo();
  book = structuredClone(data.codex); book.found = data.codex.found; book.counts = data.codex.counts; notes = runNotes(); cards = [];
  mark = 0; daily = ''; passed = false; cause = ''; causeBy = ''; counts = false;
  tape = null; entry = null; sub = null;
  mp.names = mp.room.players.map((p) => ({ ...p })); mp.note = ''; mp.sentAt = 0;
  mp.field = makeField(mp.names.map((p) => p.id).filter((id) => id !== mp.room.me), performance.now(), st.seed);      // a word of another climb is not heard in this one
  showCard(fx, null, 'BATTLE ROYALE (PvP)', 'The fog follows the leader');
  screen = 'run';
}

// What another player of the room said.
function heardFrom(from, msg) {
  if (!mp || !mp.room) return;
  if (msg.t === 'start') {                              // only the host begins a climb, and only for those who wait for it
    const waiting = screen === 'room' || (screen === 'over' && result && result.together);
    if (!mp.room.hosting && mp.room.players[0] && from === mp.room.players[0].id && Number.isFinite(msg.seed) && waiting) beginClimb(msg.seed);
    return;
  }
  if (mp.field) hear(mp.field, from, msg, performance.now());
}

// Once a frame while a climb together is on: says where this player is (about ten times a
// second, also in a pause, and now and then after his end), forgets who has gone silent, and
// ends the climb for the one who is left when all the others are out.
function togetherFrame(now) {
  const r = mp.room, f = mp.field, gap = mp.frameAt ? now - mp.frameAt : 0;
  mp.frameAt = now;
  if (!r || !f) return;
  if (mp.bots) {                                        // bots are here or out, never silent, and nothing is sent
    if (!result && others(f) === 0 && st.mode !== 'dead') { result = { together: true, won: true, score: st.score, height: st.maxM, stage: st.stage, share: false, found: 0 }; overAt = st.tick + T.TPS; }
    return;
  }
  // This page has drawn nothing for a while, so it has said nothing: the others give him up. He is
  // out before he could give them up in turn, on what he has not heard, and see a win that is none.
  if (!result && gap > AWAY_MS && live() && st.mode !== 'dead') {
    result = { together: true, away: true, score: st.score, height: st.maxM, stage: st.stage, share: false, found: 0 };
    if (!f.fell.includes(r.me)) f.fell.push(r.me);
    mp.sentAt = 0; overAt = st.tick;
  }
  if (r.state === 'gone') for (const p of mp.names) if (p.id !== r.me) hear(f, p.id, { t: 'left' }, now);      // without the host nobody hears anybody
  forget(f, now);
  if (now - mp.sentAt >= (result && !result.won ? 1000 : 100)) { mp.sentAt = now; r.send(result && result.away ? { ...stateOf(st), a: false } : stateOf(st)); }      // one who was away says he is out
  if (!result && mp.names.length > 1 && others(f) === 0 && st.mode !== 'dead') {
    result = { together: true, won: true, score: st.score, height: st.maxM, stage: st.stage, share: false, found: 0 };
    overAt = st.tick + T.TPS;
  }
}

// The others of the climb as they are drawn now.
function ghostsNow(now) {
  const out = [];
  mp.names.forEach((pl, i) => {
    const p = mp.field.peers.get(pl.id);
    if (pl.id !== mp.room.me && p && p.cur && !p.gone && p.cur.a) out.push({ ...ghostAt(p, now), tint: TINTS[i % TINTS.length], name: pl.name });
  });
  return out;
}

// The lists at work. Making them opens nothing: that happens with TOP 10 and with SEND.
function lists() {
  if (!ranks) {
    const key = postingKey(kept);
    keep();                                               // the key is made once and kept
    ranks = new Ranks({
      rules: T.RULES, today: dayOf(new Date()), kept, save: keep, key,
      relays: sandbox ? [sandbox] : RELAYS, chain: sandbox ? { balances: async (a) => a.map(() => 1) } : new Chain(),
    });
  }
  return ranks;
}

// The same, asked without making a key: a browser that has none has no link either.
let pkOf = null;
function hasLink() {
  if (!kept.link || !kept.sk) return false;
  if (!pkOf || pkOf.sk !== kept.sk) pkOf = { sk: kept.sk, pk: postingKey(kept).pk };
  return kept.link.key === pkOf.pk;
}

// Whether a wallet is linked to this browser's key. (Asked in every picture of the end of a run:
// it must not make the lists.)
function linked() { return hasLink(); }

// What reaches the net says so before it does, once, and the same on every way into it: TOP 10
// and the battle royale dial public relays as their windows open, SUBMIT TOP 10 and LINK A WALLET
// lead to the wallet, and from there runs are entered. A browser that has linked a wallet has been told. go is what the player
// was about to do. The battle royale holds one thing that reaches nothing, a climb against bots:
// its notice offers it beside CONNECT (bots), so that nobody connects only to get there.
let gate = null, creditPage = 0;
function reach(title, go, bots = false) {
  if (kept.told) { go(); return; }
  gate = { title, go, from: screen, sel, bots };
  screen = 'relays'; sel = 0;
}
function gateWindow() {
  const says = (str) => wrap(art.font, str, fb.w - 36);
  return { title: gate.title, lines: [...says('TOP 10 and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address.'), '', 'Said once. PRIVACY has more.'], items: ['CONNECT', ...(gate.bots ? ['AGAINST BOTS'] : []), ...(gate.from === 'privacy' ? [] : ['PRIVACY']), 'BACK'] };      // PRIVACY to read there, unless that is where one came from
}

// How the game works, in one place: the second page of the help.
function howWindow() {
  const says = (str) => wrap(art.font, str, fb.w - 36), at = (name) => T.MEDALS.find((m) => m[0] === name)[1], time = (name) => clock(T.SPRINT_MEDALS.find((m) => m[0] === name)[1]).replace(/\.0$/, '');
  const lines = [
    '*FREE CLIMB', ...says('A shaft of your own, as high as you get.'),
    '*DAILY CLIMB AND SPRINT', ...says(`One shaft a day, the same for all. The sprint: ${T.SPRINT_STAGES === 2 ? 'two' : T.SPRINT_STAGES} stages against the clock.`),
    '*POINTS', ...says('New rocks raise the multiplier, a lost heart breaks it. Each stage pays a time bonus that runs out.'),
    '*MEDALS', ...says(`Points: ${at('bronze')}, ${at('silver')}, ${at('gold')}.`), ...says(`Sprint: ${time('bronze')}, ${time('silver')}, ${time('gold')}.`),      // each on a line of its own
    '*TOP 10', ...says('Holders of a SEEKER NET seeker enter their best: link a wallet once, then it goes out by itself (TOP 10 AUTO).'),
    '*BATTLE ROYALE', ...says('Against players or bots: who climbs last wins. Among players there is no pause. Nothing counts there.'),
    '*CODEX', ...says('All you have found and reached.'),
  ];
  return { title: 'HOW IT WORKS', lines, items: ['BACK'] };
}

function openTop(from, p) {
  topFrom = from; page = p;
  if (safe()) lists().open();                             // without crypto.subtle no entry could be checked: the window says so
  screen = 'top'; sel = 0;
}

// A row of a list: rank, name (or the address cut short), value, medal; the player's own is marked.
function topRow(e, i, list) {
  return {
    rank: String(i + 1), name: e.name || shortAddress(e.address), value: list === 'sprint' ? clock(e.value) : String(e.value),
    medal: list === 'sprint' ? sprintMedal(e.value) : medalFor(e.value), own: !!kept.link && e.address === kept.link.address,
    ...(i < 3 ? { cup: CUPS[i] } : {}),                   // the first three have a cup where their rank would stand
  };
}

// The window TOP 10: a page for the climbs of today, the sprints of today, the winners of
// yesterday and all time. It always has eleven rows, so that nothing moves while the relays
// answer; the last is the player's own entry when it is not among the ten.
function topWindow() {
  const r = lists(), rows = [];
  let head, done, n;
  if (page === 2) {
    head = `YESTERDAY  ${r.yesterday}`;
    const both = ['climb', 'sprint'].map((l) => [l, r.board(l, r.yesterday)]);
    for (const [l, b] of both) rows.push({ head: l.toUpperCase() }, ...[0, 1, 2].map((i) => (b.rows[i] ? topRow(b.rows[i], i, l) : null)));
    done = both.every(([, b]) => b.done); n = both.reduce((k, [, b]) => k + b.rows.length, 0);
  } else {
    const list = ['climb', 'sprint', '', 'all'][page], day = list === 'all' ? '' : r.today, b = r.board(list, day);
    head = list === 'all' ? 'CLIMB  ALL TIME' : `${PAGES[page]}  ${day}`;
    for (let i = 0; i < TOP; i++) rows.push(b.rows[i] ? topRow(b.rows[i], i, list) : null);
    const mine = r.sent(list, day);
    if (mine && linked() && !b.rows.some((e) => e.address === kept.link.address)) rows.push({ rank: '', name: 'YOUR ENTRY', value: list === 'sprint' ? clock(mine) : String(mine), own: true });
    done = b.done; n = b.rows.length;
  }
  while (rows.length < TOP + 1) rows.push(null);
  const state = r.state();
  const says = !safe() ? NEEDS : state === 'listening' ? 'LISTENING...' : state === 'offline' ? 'NO CONNECTION' : !done ? 'CHECKING...' : r.chainDown ? 'HOLDERS UNCHECKED' : n ? '' : 'NO ENTRIES YET';
  return { title: 'TOP 10', crown: true, pages: true, lines: [head, says], rows, items: [`NEXT: ${PAGE_NAMES[(page + 1) % PAGES.length]}`, 'BACK'] };
}

// The window SUBMIT: enters the run that has just ended in the lists it belongs in. Only who
// holds a SEEKER NET seeker can: the first time it asks for a wallet, which shares its
// address and signs one message that links this browser's key to it. Nothing leaves the game
// before the player chooses a wallet or SEND.
function openSubmit() {
  const stood = sentOnce();
  if (!stood) sub = { wallets: null, note: [], busy: false, sent: false, failed: false, relays: null };      // what was sent, by TOP 10 AUTO or by hand, stays in the window
  screen = 'submit'; sel = linked() && safe() && !kept.name && !stood ? 1 : 0;      // without a name yet, NAME is what is chosen (where nothing can be sent there is only BACK)
  if (!linked() && safe()) findWallets();
}

function findWallets() {
  const mine = sub;
  mine.wallets = null;
  discover().then((list) => { mine.wallets = list.slice(0, 4); }, () => { mine.wallets = []; });
}

const walletName = (w) => w.name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 16) || 'WALLET';

function submitWindow() {
  const says = (str) => wrap(art.font, str, fb.w - 36);
  if (!linked() || !safe()) {
    const w = safe() ? sub.wallets : [], lines = SUBMIT_ASKS.flatMap((p) => [...says(p), '']);
    if (!safe()) lines.push(NEEDS, '');                    // nothing could be signed here
    else if (w === null) lines.push('LOOKING FOR WALLETS...', '');
    else if (!w.length) lines.push('NO WALLET IN THIS BROWSER', 'Open the game in a wallet app');
    else lines.push(sub.note[0] || 'CHOOSE YOUR WALLET', '');
    return { title: SUBMIT_TITLE, lines, items: [...(w || []).map(walletName), 'BACK'] };
  }
  // The list this run belongs in: its first five, and where the player stands. Before SEND
  // that is this run with the rank it would take; after it, the entry as the list has it.
  const r = lists();
  r.open();
  const list = entry.sprint ? 'sprint' : entry.day ? 'climb' : 'all', day = list === 'all' ? '' : entry.day, b = r.board(list, day);
  const worth = (v) => (list === 'sprint' ? clock(v) : String(v));
  const rows = [{ head: list === 'all' ? 'CLIMB  ALL TIME' : `${list.toUpperCase()}  TODAY` }];
  for (let i = 0; i < 5; i++) rows.push(b.rows[i] ? topRow(b.rows[i], i, list) : null);
  const at = b.rows.findIndex((e) => e.address === kept.link.address);
  if (!sub.sent && (at < 0 || beats(list, entry.value, b.rows[at].value))) {
    const would = b.rows.filter((e) => e.address !== kept.link.address && !beats(list, entry.value, e.value)).length + 1;
    rows.push({ rank: would > TOP ? '-' : String(would), name: 'THIS RUN', value: worth(entry.value), own: true });
  } else rows.push(at >= 5 ? topRow(b.rows[at], at, list) : null);
  return {
    title: SUBMIT_TITLE, lines: [`AS ${kept.name || shortAddress(kept.link.address)}`, resultLines(result)[1], sub.note[0] || '', sub.note[1] || ''],
    // every relay as a light: what became of the entry there
    lights: ['RELAYS', (sub.relays || r.pool.relays).map((x) => RELAY_LIGHT[x.state] || '')],
    rows,
    items: [sub.sent ? 'TOP 10' : sub.failed ? 'RETRY SEND' : 'SEND', 'NAME', 'OTHER WALLET', 'BACK'],
  };
}

// The wallet is asked for its address and for the one signature.
function chooseWallet(i) {
  const mine = sub, at = wipes;
  if (mine.busy) return;
  mine.busy = true; mine.note = ['ASK YOUR WALLET...'];
  const here = typeof location.origin === 'string' && /^https?:\/\//.test(location.origin) ? location.origin + (location.pathname || '/') : undefined;      // the message names where it is signed
  linkWallet(mine.wallets[i].provider, lists().key.pk, here).then((l) => {
    if (at !== wipes) return;                             // ERASE came between: what the wallet signs now links nothing
    kept.link = l; kept.told = true; keep();
    mine.note = [];
    if (sub === mine && screen === 'submit') sel = kept.name ? 0 : 1;
    if (sub === mine && screen === 'wallet') goBack();      // linked: back in PRIVACY, where it can be unlinked
  }, () => { mine.note = ['THE WALLET SAID NO']; }).finally(() => { mine.busy = false; });
}

function send() {
  const mine = sub, run = entry, at = wipes;      // the run is held: a next one may have begun before the second try
  if (mine.busy) return;
  mine.busy = true; mine.out = true; mine.failed = false; posting++;      // out: a SEND is on its way
  const step = (name) => {
    mine.note = [SEND_STEPS[name]];
    if (name === 'sending') mine.relays = lists().pool.relays.map((r) => ({ url: r.url, state: '', why: '' }));
  };
  const tell = (url, state, why) => {
    const r = mine.relays.find((x) => x.url === url);
    if (r) { r.state = state; r.why = why; }
    if (state === 'refused' || state === 'silent') console.info(`[lists] ${url}: ${state}${why ? ` (${why})` : ''}`);
  };
  // When the chain or the relays do not answer, it tries once more by itself before it says so,
  // also when the player has gone on meanwhile (not after ERASE MY DATA).
  const attempt = (n) => lists().submit(run, step, tell).catch((err) => {
    if (n || at !== wipes || (err.message !== 'chain' && err.message !== 'offline')) throw err;
    mine.note = ['TRYING ONCE MORE...'];
    return new Promise((done) => setTimeout(done, 1500)).then(() => attempt(1));
  });
  attempt(0).then((r) => {
    mine.sent = true;
    // the reason of a relay that refused, in the letters the font has
    const no = (mine.relays || []).find((x) => x.state === 'refused'), why = no ? no.why.toUpperCase().replace(/[^A-Z0-9 :.-]/g, '').trim().slice(0, 26).trim() : '';
    mine.note = r.lists ? [`*ENTERED ON ${r.relays} OF ${r.of} RELAY${r.of === 1 ? '' : 'S'}`, r.kept ? 'One list keeps your better run' : why] : ['*YOUR BETTER RUN STANDS'];
  }, (err) => {
    mine.note = [SEND_ERRORS[err.message] || 'NOT ENTERED: SENDING FAILED'];
    mine.failed = !['none', 'link', 'long'].includes(err.message);      // those three no second try mends
  }).finally(() => { mine.busy = false; mine.out = false; posting--; });
}

// TOP 10 AUTO: once a wallet is linked, a run that is a new best in one of its lists is sent
// at its end by itself, so that it is not forgotten. The end of the run says how it went, and
// SUBMIT TOP 10 shows all of it.
// Whether a tape can be entered: one longer than a tape may hold (a run of hours) no reader
// takes, so it is not offered.
function fits(t) { return !!unpack(pack(t)); }

function autoPost() {
  if (!entry || !data.settings.post || !safe() || !linked()) return;
  const r = lists(), mine = entry.sprint ? ['sprint'] : entry.day ? ['climb', 'all'] : ['all'];
  if (!mine.some((l) => { const had = r.sent(l, l === 'all' ? '' : entry.day); return !had || beats(l, entry.value, had); })) return;
  sub = { wallets: null, note: [], busy: false, sent: false, failed: false, relays: null, auto: true };
  send();
}
// Whether this run has been sent, by TOP 10 AUTO or by hand with SEND: on its way, entered, or
// failed in a way a second try may mend. Then the window SUBMIT keeps what it shows when it
// closes, and the end of the run says what became of the entry: one state on both ways.
function sentOnce() { return !!sub && (!!sub.auto || !!sub.out || sub.sent || sub.failed); }
// What the end of a run says about it.
function autoLine() { return stands() ? ['TOP 10: YOUR BETTER RUN STANDS'] : !sentOnce() ? [] : [sub.busy ? 'TOP 10: SENDING...' : sub.sent ? '*TOP 10: ENTERED' : 'TOP 10: NOT ENTERED']; }
// Whether this browser has entered a better run in every list this one belongs in: then no
// SEND could enter it, and the end of the run says so instead of offering SUBMIT TOP 10.
function stands() {
  if (!entry || !linked()) return false;
  const sent = kept.sent || {};                           // read where it is kept: this is asked in every picture, and making the lists for it would write each time
  return (entry.sprint ? ['sprint'] : entry.day ? ['climb', 'all'] : ['all']).every((l) => { const had = sent[dOf(T.RULES, l, l === 'all' ? '' : entry.day)]; return had && beats(l, had, entry.value); });
}

// The name on the lists is asked for with the browser's own little window: it works with
// keys and with a finger alike. An empty one leaves the address to stand for the player.
function rename() {
  if (sub.busy) return;                                   // an entry on its way: its lights and its end are not to be lost
  const v = askBrowser('Your name on the lists: 2 to 12 letters, digits, spaces or hyphens', kept.name || '');
  if (v === null || v === undefined) return;
  kept.name = cleanName(v); keep();
  sub.sent = false; sub.failed = false; sub.relays = null;      // the entry can go out again under the new name
  sub.note = kept.name ? [] : ['NO NAME: YOUR ADDRESS STANDS'];
  if (kept.name) sel = 0;                                 // named: SEND is next
}

function otherWallet() {
  if (sub.busy) return;
  kept.link = null; keep();
  sub.sent = false; sub.failed = false; sub.relays = null; sub.note = [];
  sel = 0;
  findWallets();
}

// Erases everything the game keeps in this browser: best values, codex, settings, and for the
// lists the name, the link to a wallet and the key that signs. What was entered in the lists
// stays where it is: that is public and no longer the game's to take back.
function eraseAll() {
  closeTogether();
  wipes++;
  // the lists at work hold what is erased: an entry still on its way comes back to nothing
  if (ranks) { ranks.kept = {}; ranks.save = () => {}; ranks.close(); ranks = null; }
  sub = null;
  try { for (const k of [KEY, 'seeker-kinetic-bounce:lists', 'seeker-kinetic-bounce:lists:sandbox']) storage.removeItem(k); } catch { /* locked: there was nothing to keep */ }
  Object.assign(data, defaults());
  for (const k of Object.keys(kept)) delete kept[k];
  unmuted = null;
  audio.set(data.settings);
  erased = true;
  screen = 'privacy'; sel = 0;
}

// Browsers allow fullscreen only inside a gesture. On touch the gesture is complete when the
// finger lifts, so a refused request is tried once more on the next gesture.
function toggleFull(again = true) {
  if (!canFull) return;
  const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (p && p.catch) p.catch(() => { fullRetry = again; });
}

// What the end of a run offers: a run for looking around is not shared, and only a run the
// game chose the shaft of can be entered in the lists.
// At its foot, like BACK and HOME of every other window, stand LEAVE and HOME (leaveRun()).
function overItems() { return ['RETRY', ...(result.share ? ['SHARE'] : []), ...(entry && !stands() ? ['SUBMIT TOP 10'] : []), 'LEAVE', 'HOME']; }

function windowOf() {
  const s = data.settings, b = data.best, onOff = (v) => (v ? 'ON' : 'OFF');
  if (screen === 'title') {
    const lines = b.score > 0 ? [`BEST ${b.score}  ${b.height} m  STAGE ${b.stage}`] : [];
    if (b.medal) lines.push(`*${b.medal.toUpperCase()} MEDAL`);
    // The name: SEEKER small and muted on top, kinetic bounce large in two lines below it.
    // The hint: at the lower edge the way to the help.
    return { plain: true, word: 2, name: 4, lines, items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', CODEX_NAME, OPTIONS_NAME, 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] };
  }
  if (screen === 'today') {                              // playing alone: a shaft of one's own, and the shaft of the day with its two ways
    const day = today(), d = data.daily, s = data.sprint, own = data.best.score > 0 ? `BEST ${data.best.score}  ${data.best.height} m` : 'NO BEST YET';
    const climb = d.day === day && d.score > 0 ? `BEST ${d.score}  ${d.height} m` : 'NO BEST YET';
    const sprint = s.day === day && s.time > 0 ? `BEST ${clock(s.time)}` : 'NO BEST YET';
    return {
      title: 'SINGLE PLAYER (PvE)',
      lines: ['FREE CLIMB  a shaft of your own', own, '', `DAILY  ${day}  one shaft for all`, 'CLIMB  as high as you can', climb, 'SPRINT  two stages on time', sprint],
      items: ['FREE CLIMB', 'DAILY CLIMB', 'DAILY SPRINT', 'TOP 10', 'BACK'],
    };
  }
  if (screen === 'together') return togetherWindow();
  if (screen === 'games') return gamesWindow();
  if (screen === 'room') return roomWindow();
  if (screen === 'bots') return botsWindow();
  if (screen === 'pause') return mp && mp.field
    ? { title: 'PAUSED', lines: ['The bots wait for you.'], items: ['RESUME', 'RESTART', OPTIONS_NAME, 'HOME'] }      // against bots: he plays alone, and may begin anew
    : { title: 'PAUSED', lines: [], items: ['RESUME', 'RESTART', OPTIONS_NAME, 'HOME'] };
  if (screen === 'ask' && battle()) return { title: 'LEAVE?', lines: ['The climb goes on', 'without you.'], items: ['LEAVE', 'RESUME'] };
  if (screen === 'ask') {
    const restart = asking === 'restart';
    return { title: restart ? 'RESTART?' : 'GO HOME?', lines: ['This run ends here.', 'It does not count.'], items: [restart ? 'RESTART' : 'HOME', 'RESUME'] };
  }
  if (screen === 'over' && result.together) {             // the order of the climb, as it stands now: others may still be climbing
    const order = standings(mp.field, { id: mp.room.me, m: result.height, a: false }, mp.names);      // who is left when all others are out is first: they all are among the fallen, he is not
    const rows = Array.from({ length: MAX_PLAYERS }, (_, i) => (order[i] ? { rank: String(i + 1), name: order[i].name || 'SEEKER', value: `${order[i].m} m`, own: order[i].me } : null));
    const says = result.away ? 'YOU WERE AWAY TOO LONG' : result.won ? '*YOU OUTCLIMBED THEM ALL' : others(mp.field) ? (mp.bots ? 'THE BOTS OUTCLIMBED YOU' : 'THE OTHERS CLIMB ON') : `LOST TO ${lostTo(result.cause, result.by)}`;
    return { title: 'CLIMB OVER', lines: [says, ''], rows, items: [...(mp.bots ? ['AGAIN', 'BOTS'] : mp.room.state === 'gone' ? [] : ['ROOM']), 'LEAVE', 'HOME'], foot: 2 };
  }
  if (screen === 'over' && result.sprint) {
    const lines = [`TIME ${clock(result.time)}`], next = nextSprintMedal(result.time), n = result.hits;
    if (n) lines.push(`${n} HIT${n === 1 ? '' : 'S'}  +${n * T.SPRINT_PENALTY / T.TPS} s`);
    if (result.medal) lines.push(`*${result.medal.toUpperCase()} MEDAL`);
    if (next) lines.push(`NEXT: ${next[0].toUpperCase()} AT ${clock(next[1])}`);
    if (result.daily) lines.push(result.dailyBest ? '*BEST OF TODAY' : `TODAY'S BEST ${clock(data.sprint.time)}`, `SHAFT OF ${result.daily}`);
    if (result.found > 0) lines.push(`*${result.found} NEW IN THE CODEX`);
    lines.push(...autoLine());
    return { title: 'SPRINT OVER', lines, items: overItems(), foot: 2 };
  }
  if (screen === 'over') {
    const lines = [`SCORE ${result.score}`, `HEIGHT ${result.height} m`, `STAGE ${result.stage}`], next = nextMedal(result.score);
    if (result.medal) lines.push(`*${result.medal.toUpperCase()} MEDAL`);
    if (next) lines.push(`NEXT: ${next[0].toUpperCase()} AT ${next[1]}`);      // what the next medal costs: the game names it nowhere else
    lines.push(result.newBest ? '*NEW BEST' : `BEST ${b.score}`);
    if (result.daily) lines.push(result.dailyBest ? '*BEST OF TODAY' : `TODAY'S BEST ${data.daily.score}`);
    if (result.cause) lines.push(`LOST TO ${lostTo(result.cause, result.by)}`);
    if (result.below > 0) lines.push(`${result.below} m BELOW YOUR BEST`);
    if (result.found > 0) lines.push(`*${result.found} NEW IN THE CODEX`);
    lines.push(...autoLine());
    return { title: 'RUN OVER', lines, items: overItems(), foot: 2 };
  }
  if (screen === 'share') {                               // the result in the game's own letters; below it room for what the last item brought, so that no item moves
    return { title: 'SHARE', lines: [...share.lines, '', share.note[0] || '', share.note[1] || ''], items: share.items };
  }
  if (screen === 'settings') {
    // three groups: sound and picture; the player (his name is the one of the lists and of the
    // battle royale); what leads elsewhere
    const items = [`MUSIC#${s.music}`, `SOUND#${s.sound}`, `SCREEN SHAKE ${onOff(s.shake)}`, `SCREEN FLASHES ${s.softFlash ? 'SOFT' : 'FULL'}`, `HINTS ${onOff(s.hints)}`];
    if (canFull) items.push(`FULLSCREEN ${onOff(!!document.fullscreenElement)}`);
    const n = items.length;
    // the intro can be seen again from the title (under a run it would end the run)
    return { title: OPTIONS_NAME, lines: [], items: [...items, `NAME: ${kept.name || '- - -'}`, `TOP 10 AUTO ${onOff(s.post)}`, 'FEEDBACK', 'PRIVACY', ...(back === 'title' ? ['INTRO'] : []), 'BACK'], gaps: [n, n + 2] };
  }
  if (screen === 'feedback') return { title: 'FEEDBACK', lines: FEEDBACK_SAYS.flatMap((p) => wrap(art.font, p, fb.w - 36)), items: ['REPORT A BUG', 'MAKE A WISH', 'BACK'] };
  if (screen === 'privacy') {
    // What it says, and below it what the player decides: whether a new best goes out by
    // itself, and, from the title only (a run would go on with what is gone), his name, the
    // wallet that is linked or may be, and erasing all of it.
    const lines = PRIVACY.flatMap((p) => wrap(art.font, p, fb.w - 36)), free = privFrom === 'title' || (privFrom === 'settings' && back === 'title');      // from the question before the net it is read only
    const mine = free ? [`NAME: ${kept.name || '- - -'}`, hasLink() ? `UNLINK ${shortAddress(kept.link.address)}` : 'LINK A WALLET', 'ERASE MY DATA'] : [];
    return { title: 'PRIVACY', lines: [...lines, erased ? '*ALL ERASED IN THIS BROWSER' : ''], items: [`TOP 10 AUTO ${onOff(s.post)}`, ...mine, 'BACK'] };
  }
  if (screen === 'wallet') {                               // linking a wallet ahead of the first SUBMIT: the same words, the same one signature
    const w = safe() ? sub.wallets : [], lines = [...SUBMIT_ASKS.flatMap((p) => [...wrap(art.font, p, fb.w - 36), ''])];
    if (!safe()) lines.push(NEEDS, '');
    else if (w === null) lines.push('LOOKING FOR WALLETS...', '');
    else if (!w.length) lines.push('NO WALLET IN THIS BROWSER', 'Open the game in a wallet app');
    else lines.push(sub.note[0] || 'CHOOSE YOUR WALLET', '');
    return { title: 'LINK A WALLET', lines, items: [...(w || []).map(walletName), 'BACK'] };
  }
  if (screen === 'aside') return { title: 'ANOTHER TAB', lines: ['The game goes on', 'in another tab.', '', 'Only one tab at a time', 'keeps your progress.'], items: ['PLAY HERE'] };
  if (screen === 'unlink') return { title: 'UNLINK?', lines: ['The link to your wallet', 'in this browser.', 'Your entries stay on the lists.'], items: ['UNLINK', 'BACK'] };
  if (screen === 'erase') {
    return { title: 'ERASE?', lines: ['Best values, codex, options,', 'name and wallet link', 'in this browser.'], items: ['ERASE', 'BACK'] };
  }
  if (screen === 'top') return topWindow();
  if (screen === 'submit') return submitWindow();
  if (screen === 'codex') {                               // the cave of achievements: the vault with his numbers, and how much he has found
    const f = Math.floor(performance.now() * 12 / 1000) >> 1;
    return { title: CODEX_NAME, hall: { ...hallOf(data.codex), figure: art.idle[idleFrame(2 + f % 10)] }, lines: summary(data.codex, data.daily, today(), data.sprint), items: [...codexItems(data.codex), 'TOP 10', 'BACK'] };
  }
  if (screen === 'relays') return gateWindow();
  if (screen === 'how') return howWindow();
  if (screen === 'found') return { title: 'FOUND', pages: true, lines: foundPairs(data.codex, foundPage), items: [`NEXT: ${FOUND_PAGES[(foundPage + 1) % FOUND_PAGES.length].name}`, 'BACK'] };
  if (screen === 'marks') return { title: 'MILESTONES', pages: true, lines: [GOAL_PAGES[goalPage]], rows: [...goalRows(data.codex, goalPage), ...Array(12).fill(null)].slice(0, 12), items: [`NEXT: ${GOAL_PAGES[(goalPage + 1) % GOAL_PAGES.length]}`, 'BACK'] };      // twelve rows on every page: nothing moves
  // the help leaves fullscreen out where the browser does not offer it; who plays with a finger reads of taps and buttons
  if (screen === 'help') return { title: 'HELP', lines: [], keys: fingers ? HELP_TOUCH : [...HELP.filter(([keys]) => canFull || keys[0] !== 'F'), null, ...HELP_MENUS], items: back === 'title' ? ['HOW IT WORKS', 'PRACTICE', 'BACK'] : ['HOW IT WORKS', 'BACK'] };      // from the title it leads to the practice shaft
  return { title: 'CREDITS', pages: true, lines: (creditPage ? CREDITS_MORE : CREDITS).flatMap((p) => wrap(art.font, p, fb.w - 36)), items: [`NEXT: ${CREDIT_PAGES[(creditPage + 1) % CREDIT_PAGES.length]}`, 'BACK'] };
}

// A step of music (i = 0) or sound (1), held between off and full. A step set by hand forgets
// what M took away.
function setStep(i, v) {
  data.settings[SETTINGS[i]] = Math.max(0, Math.min(4, v));
  unmuted = null;
  save(storage, data);
  audio.set(data.settings);
}

// Switches a setting that is on or off, and keeps it.
function flip(name) {
  data.settings[name] = !data.settings[name];
  save(storage, data);
  audio.set(data.settings);
}

// The ways out of a window stand at its foot, set apart: BACK, and beside it HOME, which leads
// to the title from wherever one is. Under a run there is only BACK: HOME would end the run,
// and the pause asks before it does that.
function footed(win) {
  if (screen === 'title' || screen === 'erase' || screen === 'unlink' || screen === 'ask' || win.items.at(-1) !== 'BACK') return win;
  const under = back === 'pause' && (screen === 'settings' || screen === 'help' || screen === 'how' || screen === 'feedback' || (screen === 'privacy' && privFrom === 'settings'));
  return under ? { ...win, foot: 1 } : { ...win, items: [...win.items, 'HOME'], foot: 2 };
}
function windowFor() { return footed(windowOf()); }
// The items of a window can become fewer under the player's choice (a room that is gone takes
// ROOM from the end of a climb, a better run that stands takes SUBMIT TOP 10 from the end of a
// run): the choice stays among the items, on the last one where it stood past them.
// At the end of a run the chosen item goes with its word: LEAVE stays LEAVE when ROOM or SUBMIT TOP 10
// goes before it.
function within(win) {
  const items = win.items.join('\n');
  if (screen === 'over' && chosen && chosen.screen === screen && chosen.items !== items && chosen.sel === sel) { const j = win.items.indexOf(chosen.item); if (j >= 0) sel = j; }
  sel = Math.max(0, Math.min(sel, win.items.length - 1));
  chosen = { screen, items, sel, item: win.items[sel] };
  return win;
}

function activate(i) {
  acted = windowFor().items[i] || '?';
  if (screen !== 'title' && screen !== 'pause' && screen !== 'ask' && screen !== 'over' && windowFor().items[i] === 'HOME') { toTitle(); return; }
  if (screen === 'title') [() => { screen = 'today'; sel = 0; }, () => reach('BATTLE ROYALE (PvP)', openTogether, true), () => open('codex'), () => open('settings'), () => open('credits'), () => { privFrom = 'title'; screen = 'privacy'; sel = 0; erased = false; }][i]();
  else if (screen === 'together') {
    mp.note = '';                                       // what was said of the last thing done (THAT IS NO CODE) goes with the next
    if (i === SLOTS + 6) goBack();
    else if (i === 0) { screen = 'bots'; sel = BOTS; }      // START is chosen: the bots of last time stand
    else if (i === 4) nameTogether();
    else if (!canMeet()) return;
    else if (i === 1 || i === 2) newRoom().host(makeCode(), i === 1);
    else if (i === 3) enterCode();
    else if (i === 5) { if (mp.lobby.list().length) { mp.note = ''; screen = 'games'; sel = 0; } }      // without a game there is nothing to join
    else { const game = mp.lobby.list()[i - 6]; if (game) newRoom().join(game.code); }
  } else if (screen === 'games') {
    const game = mp.lobby.list()[i];
    if (i === PLACES) goBack();
    else if (game && i < PLACES) newRoom().join(game.code);
  } else if (screen === 'bots') {
    if (i < BOTS) { const b = botLevels(); b[i] = (b[i] + 1) % LEVEL_NAMES.length; kept.bots = b; keep(); mp.note = ''; }
    else if (i === BOTS) startBots();
    else goBack();
  } else if (screen === 'room') {
    const item = windowFor().items[i];
    if (item === 'START') startClimb(); else goBack();
  }
  else if (screen === 'today') [() => (firstTime() ? beginPractice() : newRun()), () => newRun(today()), () => newRun(today(), true), () => reach('TOP 10', () => openTop('today', 0)), goBack][i]();
  else if (screen === 'codex') [() => { screen = 'found'; sel = 0; foundPage = 0; }, () => { screen = 'marks'; sel = 0; goalPage = 0; }, () => reach('TOP 10', () => openTop('codex', 3)), goBack][i]();
  else if (screen === 'top') [() => { page = (page + 1) % PAGES.length; }, goBack][i]();
  else if (screen === 'submit') {
    const item = windowFor().items[i];
    if (item === 'BACK') goBack();
    else if (!linked()) chooseWallet(i);
    else ({ SEND: send, 'RETRY SEND': send, 'TOP 10': () => openTop('submit', entry.sprint ? 1 : entry.day ? 0 : 3), NAME: rename, 'OTHER WALLET': otherWallet })[item]();
  }
  else if (screen === 'marks' && i === 0) goalPage = (goalPage + 1) % GOAL_PAGES.length;
  else if (screen === 'found' && i === 0) foundPage = (foundPage + 1) % FOUND_PAGES.length;
  else if (screen === 'found' || screen === 'marks') goBack();
  else if (screen === 'pause') [goBack, () => ask('restart'), () => open('settings'), () => ask('title')][i]();
  else if (screen === 'ask') [giveUp, goBack][i]();
  else if (screen === 'over') ({
    RETRY: () => newRun(daily, !!st.sprint), SHARE: openShare, 'SUBMIT TOP 10': () => reach(SUBMIT_TITLE, openSubmit), HOME: toTitle, LEAVE: leaveRun,
    ROOM: () => { if (mp.room.hosting) mp.room.lock(false); mp.note = ''; screen = 'room'; sel = 0; },      // back to the room, for another climb
    AGAIN: startBots, BOTS: () => { mp.field = null; mp.bots = null; mp.note = ''; screen = 'bots'; sel = BOTS; },
  })[windowFor().items[i]]();
  else if (screen === 'share') { if (share.items[i] === 'BACK') goBack(); else shareBy(share.items[i]); }
  else if (screen === 'relays') { if (i === 0) { const g = gate; gate = null; kept.told = true; keep(); g.go(); } else if (windowFor().items[i] === 'AGAINST BOTS') openTogether(false); else if (windowFor().items[i] === 'PRIVACY') { privFrom = 'gate'; screen = 'privacy'; sel = 0; erased = false; } else goBack(); }
  else if (screen === 'help' && windowFor().items[i] === 'HOW IT WORKS') { screen = 'how'; sel = 0; }
  else if (screen === 'how') goBack();
  else if (screen === 'help' && windowFor().items[i] === 'PRACTICE') beginPractice();
  else if (screen === 'credits' && i === 0) turnPage(1);
  else if (screen === 'credits' || screen === 'help') goBack();
  else if (screen === 'settings') {
    if (i < STEPS) setStep(i, (data.settings[SETTINGS[i]] + 1) % 5);       // Enter and a tap count up, from full to off
    else if (switchOf(windowFor().items[i])) flip(SWITCHES[switchOf(windowFor().items[i])]);
    else if (windowFor().items[i].startsWith('FULLSCREEN ')) toggleFull();
    else if (windowFor().items[i].startsWith('NAME: ')) nameSelf();
    else if (windowFor().items[i] === 'INTRO') beginIntro();
    else if (windowFor().items[i] === 'FEEDBACK') { screen = 'feedback'; sel = 0; }
    else if (windowFor().items[i] === 'PRIVACY') { privFrom = 'settings'; screen = 'privacy'; sel = 0; erased = false; }
    else goBack();
  } else if (screen === 'feedback') {
    if (i === 2) goBack();
    else window.open(feedbackUrl(i === 0 ? 'bug' : 'wish', { rules: T.RULES, browser: String(nav.userAgent || '').slice(0, 160), picture: `${fb.w} x ${fb.h}` }), '_blank', 'noopener');
  } else if (screen === 'privacy') {
    const item = windowFor().items[i];
    if (item.startsWith('TOP 10 AUTO ')) flip('post');
    else if (item.startsWith('NAME: ')) nameSelf();
    else if (item === 'LINK A WALLET') reach('LINK A WALLET', () => { sub = { wallets: null, note: [], busy: false }; screen = 'wallet'; sel = 0; if (safe()) findWallets(); });      // linked, TOP 10 AUTO enters runs by itself
    else if (item.startsWith('UNLINK ')) { screen = 'unlink'; sel = 1; }      // it asks first, BACK chosen
    else if (item === 'ERASE MY DATA') { screen = 'erase'; sel = 1; }       // BACK is chosen before anything is erased
    else goBack();
  } else if (screen === 'wallet') { if (windowFor().items[i] === 'BACK') goBack(); else chooseWallet(i); }
  else if (screen === 'erase') [eraseAll, goBack][i]();
  else if (screen === 'unlink') { if (i === 0) { kept.link = null; keep(); } goBack(); }      // the key that signs stays: a wallet can be linked again
}

// Turns the pages of the window that has some, forward (1) or back (-1).
function turnPage(d) {
  if (screen === 'top') page = (page + PAGES.length + d) % PAGES.length;
  else if (screen === 'marks') goalPage = (goalPage + GOAL_PAGES.length + d) % GOAL_PAGES.length;
  else if (screen === 'found') foundPage = (foundPage + FOUND_PAGES.length + d) % FOUND_PAGES.length;
  else if (screen === 'credits') creditPage = (creditPage + CREDIT_PAGES.length + d) % CREDIT_PAGES.length;
}

function handle(a) {
  if (screen === 'loading') return;
  if (screen === 'welcome' || screen === 'intro') {       // any key and any tap: into the intro, or out of it
    if (a.type === 'up') return;
    audio.resume();
    fingers = a.type === 'tap' ? !!a.touch : false;
    if (screen === 'welcome') beginIntro(); else endIntro(true);
    return;
  }
  if (a.type !== 'up' && fade && fade.ms > FADE) fade = null;      // an input ends a slow fade: what it chooses is seen at once
  if (a.type === 'up') {                                // the button comes up: a wound block lets the seeker go
    if (a.code !== undefined) keysDown.delete(a.code);
    else {
      pointerDown = false;
      const go = armed;                                 // and what a tap chose in the window SHARE happens
      armed = null;
      if (go) go();
    }
    return;
  }
  audio.resume();                                       // sound may only begin after the first input
  fingers = a.type === 'tap' ? !!a.touch : false;
  if (screen === 'aside') {                             // another tab has the game: only PLAY HERE (and the full screen) does anything
    if (a.type === 'key' && a.code === 'KeyF') toggleFull();
    else if (a.type === 'tap' ? hitItem(layoutWindow(fb, art.font, windowFor()), a.x, a.y) === 0 : a.code === 'Enter' || a.code === 'Space') { acted = 'PLAY HERE'; playHere(); }
    return;
  }
  if (a.type === 'key' && a.code === 'KeyM') {          // M switches all sound off or on
    const s = data.settings;
    if (s.music || s.sound) { unmuted = { music: s.music, sound: s.sound }; s.music = 0; s.sound = 0; }
    else { Object.assign(s, unmuted || { music: 4, sound: 4 }); unmuted = null; }
    save(storage, data);
    audio.set(data.settings);
    return;
  }
  if (a.type === 'key' && a.code === 'KeyF') { toggleFull(); return; }
  if (a.type === 'key' && a.code === 'KeyH') {          // H: the help; pressed again it closes, from HOW IT WORKS too
    if (screen === 'how') goBack();
    if (screen === 'help') goBack(); else help();
    return;
  }
  if (a.type === 'key' && (a.code === 'KeyR' || a.code === 'KeyT')) {      // R: a new run, T: the title; both ask first
    const what = a.code === 'KeyR' ? 'restart' : 'title';
    if (battle() && what === 'restart') return;            // a climb among players cannot begin anew for one alone
    if (screen === 'run' || screen === 'pause') ask(what);
    else if (screen === 'ask' && asking === what) giveUp();                // the same key once more is the yes
    return;
  }
  if (screen === 'run') {
    let button = a.type === 'tap' ? hitButton(fb, a.x, a.y) : '';          // a tap on a button launches nothing
    if (battle() && button !== 'title') button = '';                       // a climb among players has the house alone
    if (battle() && (a.code === 'Escape' || a.code === 'KeyP')) ask('title');      // and no pause: both keys ask whether he leaves
    else if (button === 'pause') pause();                                       // the pause, in the practice shaft too
    else if (practice && (button || a.code === 'Escape')) endPractice();   // SKIP stands where house and arrow are
    else if (button) ask(button);
    else if (a.type === 'tap') { pressed = true; pointerDown = true; }
    else if (PRESS_KEYS.includes(a.code)) { pressed = true; keysDown.add(a.code); }
    else if (a.code === 'Escape' || a.code === 'KeyP') pause();
    return;
  }
  // A launch that comes just as the run ends must not choose RETRY unseen.
  if (screen === 'over' && performance.now() - overShown < OVER_GUARD && (a.type === 'tap' || a.code === 'Enter' || a.code === 'Space')) return;
  const panel = within(windowFor()), n = panel.items.length;      // not "win": that is where the picture sits in the browser's window
  if (a.type === 'tap') {
    const L = layoutWindow(fb, art.font, panel), i = hitItem(L, a.x, a.y);
    armed = null;
    // Sharing needs the player's whole gesture, and with a finger that is complete only when it
    // lifts: a tap on such an item acts then.
    // A wallet is asked the same way.
    const whole = (screen === 'share' || screen === 'feedback' || screen === 'wallet' || (screen === 'submit' && !linked())) && panel.items[i] !== 'BACK' && panel.items[i] !== 'HOME', here = screen;
    if (i >= 0 && whole) { sel = i; armed = () => { if (screen === here) activate(i); }; }
    else if (i >= 0) { sel = i; activate(i); }          // a tap beside the items does nothing,
    else if (hitArrow(L, a.x, a.y)) turnPage(hitArrow(L, a.x, a.y));      // an arrow beside the title turns the pages
    else if (hitHint(L, a.x, a.y)) help();              // but one on the hint of the title opens the help
    return;
  }
  if (a.code === 'ArrowUp') sel = (sel + n - 1) % n;
  else if (a.code === 'ArrowDown') sel = (sel + 1) % n;
  else if (a.code === 'Enter' || a.code === 'Space') activate(sel);
  else if ((a.code === 'ArrowLeft' || a.code === 'ArrowRight') && panel.pages) turnPage(a.code === 'ArrowLeft' ? -1 : 1);      // the pages of the lists, of FOUND and of the milestones
  else if ((a.code === 'ArrowLeft' || a.code === 'ArrowRight') && screen === 'privacy' && windowFor().items[sel].startsWith('TOP 10 AUTO ')) activate(sel);      // its switch, as in the options
  else if ((a.code === 'ArrowLeft' || a.code === 'ArrowRight') && screen === 'settings' && sel < STEPS) setStep(sel, data.settings[SETTINGS[sel]] + (a.code === 'ArrowLeft' ? -1 : 1));
  else if ((a.code === 'ArrowLeft' || a.code === 'ArrowRight') && screen === 'settings' && (switchOf(windowFor().items[sel]) || windowFor().items[sel].startsWith('FULLSCREEN '))) activate(sel);   // every other item that switches
  else if (a.code === 'Escape' || (a.code === 'KeyP' && screen === 'pause')) goBack();
}

function tick() {
  if (mp && mp.bots && mp.field && live()) {              // the bots climb while the player's run runs, and say where they are as players do
    const pull = pullFor([st, ...mp.bots.map((b) => b.bot.st)]), now = performance.now();
    for (const b of mp.bots) {
      if (b.out) continue;
      botTick(b.bot, pull);
      if (b.bot.st.mode === 'dead' || st.tick % SEND_EVERY === 0) hear(mp.field, b.id, stateOf(b.bot.st), now);
      b.out = b.bot.st.mode === 'dead';
    }
  }
  if (mp && mp.field && live()) st.pull = pullOf(mp.field, st.seeker.y);      // the fog follows whoever leads
  const input = { press: screen === 'run' && pressed, hold: screen === 'run' && (pointerDown || keysDown.size > 0), drop: dropped };
  if (tape && !result) tapeRecord(tape, input);           // every input of a run that may be entered, up to the tick that ends it
  const ev = step(st, input);
  pressed = false; dropped = false;
  fxEvents(fx, ev, st, paletteAt(st.stage, st.seeker.y), data.settings);
  fxTick(fx, st);
  lightEvents(light, ev, st);
  heroEvents(hero, ev, st);
  lightTick(light);
  if (live()) audio.events(ev);
  updateCamera(cam, st, fb.h);
  if (screen === 'run' && st.mode !== 'dead' && !practice) chronicle(ev);
  sunk += Math.max(0, Math.min(3, camWas - cam.y)) * T.SPACE_FOLLOW;      // the backdrop sinks a little faster while he climbs
  camWas = cam.y;
  // What took a heart last: the end of the run names it. The hit that takes the last heart
  // comes in the same tick as the end, so it is read here and not while the run is chronicled.
  for (const e of ev) if (e.type === 'hurt') { cause = e.cause; causeBy = e.by || ''; }
  // A string has let him go: the scarab flies ahead of him into the new stage.
  if (screen === 'run' && !practice && ev.some((e) => e.type === 'stage')) lead(pet, Math.floor(performance.now() * 12 / 1000), st.seeker.x, st.seeker.y - (cam.y - low));
  for (const e of ev) {
    if (e.type !== 'finish') continue;                  // the second string has caught him: the end of a sprint
    result = { sprint: true, time: e.time, hits: e.hits, medal: sprintMedal(e.time), daily: counts ? daily : '', share: counts, found: counts ? data.codex.found.length - had : 0 };
    if (tape && fits(tape)) entry = { seed: st.seed, sprint: true, day: daily, value: e.time, hits: e.hits, height: 0, stage: 0, tape: pack(tape) };
    tape = null;
    autoPost();
    if (counts && daily) { result.dailyBest = recordSprint(data, daily, result); sprinted(data.codex, result.medal); save(storage, data); }
    overAt = st.tick + 1.5 * T.TPS;                     // he hangs in the string a moment
  }
  for (const e of ev) {
    if (e.type !== 'gameover') continue;
    if (result && (result.won || result.away)) { tape = null; continue; }      // all the others were out first: he has won, whatever takes him before the window opens (or he was out already, away)
    result = { score: e.score, height: e.height, stage: e.stage, medal: medalFor(e.score), cause, by: causeBy, daily: counts ? daily : '', share: counts, below: Math.max(0, mark - e.height), found: counts ? data.codex.found.length - had : 0 };
    if (mp && mp.field) { Object.assign(result, { together: true, share: false }); mp.field.fell.push(mp.room.me); mp.sentAt = 0; }      // out of the climb together
    else ending = { tick: st.tick, x: st.seeker.x, y: st.seeker.y };      // where he fell the light sinks, and the scarab comes
    if (tape && e.score > 0 && fits(tape)) entry = { seed: st.seed, sprint: false, day: daily, value: e.score, height: e.height, stage: e.stage, hits: 0, tape: pack(tape) };
    tape = null;
    autoPost();
    // Runs started higher up with ?stage=N are for looking around: they set no best values
    // and leave the codex as it was.
    result.newBest = counts && record(data, result);
    if (counts) {
      if (daily) result.dailyBest = recordDaily(data, daily, result);
      close(book, notes, st, daily);
      book.seen = data.codex.seen; book.found = data.codex.found; book.counts = data.codex.counts;
      data.codex = book;
      save(storage, data);
    }
    overAt = st.tick + 1.5 * T.TPS;                     // let the death animation play
  }
  if (live() && result && st.tick >= overAt) { open('over'); overShown = performance.now(); }
  if (practice && screen === 'run' && advance(practice, st, ev)) endPractice();      // the string has shot him out of the practice shaft
}

// How far below its place the scene is drawn now: the scene of the title lies lower, and a run
// that begins from it glides up to its place.
function lowNow(now) {
  if (!glide) return low;
  const u = (now - glide.at) / GLIDE;
  if (u >= 1) { glide = null; return low; }
  return Math.round(low + (glide.from - low) * (1 - u * u * (3 - 2 * u)));
}

// The greeting before the intro: the name where the loading showed it, the scarab on it, and
// the word that asks for a key or a tap.
function drawWelcome(now) {
  const frame = Math.floor(now * 12 / 1000), [w, h] = nameSize(4), x = (fb.w - w) >> 1, y = (fb.h - h) >> 1, [ww, wh] = wordSize(2);
  clear(fb, col('#0F0E16'));
  halo(fb, fb.w / 2, y + h / 2, 96, col(UI.glow), 0.1 + 0.03 * Math.sin(frame * 0.2));
  drawWord(fb, (fb.w - ww) >> 1, y - wh - 8, 2, col(UI.muted));
  nameStyled(fb, x, y, 4, frame);
  drawPerched(fb, pet, 'welcome', { spots: [[x + 6, y]], side: -1 }, frame, { anywhere: true });
  const word = 'TAP OR PRESS ANY KEY';
  inkText(fb, art.font, word, (fb.w - textW(art.font, word)) >> 1, y + h + 30, UI.bright, 0.6 + 0.4 * Math.sin(frame * 0.5));
  present();
}

// The intro: its surface is a picture of its own; the fall and the arrival are the scene of
// the title, drawn as the game draws every scene, in the colours of the shaft at that depth.
function drawIntro(now) {
  const at = introAt(clip.t), frame = Math.floor(now * 12 / 1000);
  if (at.part === 'surface') drawSurface(fb, art, Math.floor(clip.t / T.ANIM), { rift: at.rift, call: at.call, leap: at.leap, shake: data.settings.shake ? at.shake : 0 });
  else {
    const top = { y: cam.y - low + shakeY(fx, st.tick) }, k = st.seeker;
    const pal = at.part === 'fall' ? fallPalette(at.depth) : litPalette(light, st, top.y + fb.h * T.CAM_ANCHOR);
    drawWorld(fb, st, top, art, pal, 0, nudgeOf(fx));
    drawLight(fb, st, top.y, pal, light, data.settings.softFlash, fx.parts);
    drawHero(fb, st, Math.round(top.y), hero);
    drawFx(fb, fx, Math.round(top.y));
    if (at.part === 'fall') { const q = drawCarried(fb, k.x, k.y - Math.round(top.y), frame); sighted(pet, q.x, q.y, frame); }
    else if (clip.hover) drawHover(fb, pet, 'arrive', clip.hover.x + 16, clip.hover.y - Math.round(top.y) - 6, frame);      // it waits above him
  }
  if (at.glare > 0) drawGlare(fb, at.glare * (data.settings.softFlash ? 0.35 : 0.9));
  const l = lineAt(at.s);
  if (l) drawLine(fb, art.font, l[0], l[1]);
  const skip = fingers ? 'TAP TO SKIP' : 'ANY KEY SKIPS';
  inkText(fb, art.font, skip, 6, fb.h - 14, UI.muted, 0.55);
  present();
}

// Gold dust that rises from the frame of a window that has just opened. age: frames since then.
function drawDust(L, age) {
  const u = age / DUST, good = col(UI.good), spark = col(UI.spark);
  for (let i = 0; i < 40; i++) {
    const h = hash2(i, 61), side = h % 4, along = ((h >>> 3) % 1000) / 1000, out = 2 + u * (3 + (h >>> 14) % 10), rise = u * (2 + (h >>> 20) % 7);
    const x = side === 2 ? L.x - out : side === 3 ? L.x + L.w - 1 + out : L.x + along * L.w, y = side === 0 ? L.y - out : side === 1 ? L.y + L.h - 1 + out * 0.5 : L.y + along * L.h - rise;
    blend(fb, x, y, i % 3 ? good : spark, (1 - u) * 0.9);
    if (i % 4 === 0) blend(fb, x, y - 1, good, (1 - u) * 0.4);
  }
}

function draw() {
  const now = performance.now();
  if (screen === 'welcome') { drawWelcome(now); return; }
  if (screen === 'intro') { drawIntro(now); return; }
  const shaken = { y: cam.y - lowNow(now) + shakeY(fx, st.tick) };
  const path = screen === 'run' && st.fx.visor > 0 ? predictPath(st) : null;
  // The line of the best height belongs to a run: the quiet scene of the title has none, also behind the windows opened from it.
  // The colours follow the camera through a shaft of light, and turn from those of the last stage after a string.
  const pal = litPalette(light, st, shaken.y + fb.h * T.CAM_ANCHOR);
  drawWorld(fb, st, shaken, art, pal, low ? 0 : mark, nudgeOf(fx));
  drawLight(fb, st, shaken.y, pal, light, data.settings.softFlash, fx.parts);      // light and shadow over the world, below everything else
  drawCreatures(fb, st, Math.round(shaken.y), art, 'glow');      // what shines on the creatures
  drawHero(fb, st, Math.round(shaken.y), hero);         // his glow and what shines on him: the light never dims it
  drawAim(fb, st, shaken, path);                          // the aim is light itself: the light never dims it
  if (mp && mp.field) drawGhosts(fb, art, art.font, ghostsNow(now), Math.round(shaken.y), Math.floor(now * 12 / 1000));
  drawFx(fb, fx, Math.round(shaken.y));
  const frame = Math.floor(now * 12 / 1000);
  // The end of a run: in the moments before its window opens the light sinks. The world dims
  // into a warm dark, and where the seeker fell a golden light stays.
  const fallen = ending ? { x: ending.x, y: ending.y - Math.round(shaken.y), s: Math.min(1, (st.tick - ending.tick) / (1.5 * T.TPS)) } : null;
  if (fallen) {
    const e = fallen.s * fallen.s * (3 - 2 * fallen.s);
    veil(fb, 0, 0, fb.w, fb.h, col('#120A06'), 0.34 * e);
    halo(fb, fallen.x, fallen.y, 24, col(UI.good), 0.34 * e * (0.85 + 0.15 * Math.sin(frame * 0.4)));
  }
  // A new scene turns softly out of the one before, under the display and the windows.
  turn = laid(turn, now);
  if (!world || world.length !== fb.px.length) world = new Uint32Array(fb.px.length);
  world.set(fb.px);
  // The companion looks in on a run now and then (not on the practice shaft, where every eye is on the steps).
  // There is one companion, and it is drawn before the display, the panels and the windows:
  // wherever it flies, nothing that is written is ever covered by it. While it sits on a panel
  // it is not in the shaft, and when the panel closes it flies off from there. It comes to
  // where the seeker fell; it leads him out of a string and circles him at a new best.
  const carded = screen === 'run' && !practice && fx.cardT > 0 && cardOpen(fx.cardT) >= 1, runFrame = Math.floor(st.tick / T.ANIM);
  if (screen === 'run') {
    if (fallen && !practice) drawHover(fb, pet, 'fallen', fallen.x, fallen.y - 18, frame);
    else if (!practice && drawAct(fb, pet, frame, st.seeker.x, st.seeker.y - Math.round(shaken.y))) settle(pet, runFrame, frame);
    else if (carded) { settle(pet, runFrame, frame); drawPerched(fb, pet, `card ${fx.card.title}`, cardBox(fb, art.font, fx.card), frame, { inset: 9, clear: 9, drop: 0, anywhere: true }); }
    else if (!practice) { leave(pet, frame); if (!drawLeaving(fb, pet, frame)) drawFlyBy(fb, pet, runFrame, frame); }
    // A window never lies over the display: the display steps back while a window is open.
    drawHud(fb, st, art.font, fx, practice ? true : battle() ? 'battle' : false);
    if (practice) {                                       // what the step says, and for players with keys the way out
      const s = stepOf(practice);
      drawCard(fb, art.font, { sign: null, title: s.title, text: s.text }, Math.max(CARD_STAY, T.CARD_TICKS - practice.t));
      if (!fingers) drawHint(fb, art.font, 'ESC', 'SKIP');
    }
  } else {
    // on the frame of a window; on the title on the first letter of the name
    const win = within(windowFor()), L = layoutWindow(fb, art.font, win);
    pet.act = null;
    if (win.plain) drawPerched(fb, pet, 'title', { spots: [[((fb.w - nameSize(win.name)[0]) >> 1) + 6, L.nameY]], side: -1 }, frame, { anywhere: true });
    else drawPerched(fb, pet, screen, { x: L.x, y: L.y, w: L.w }, frame, { anywhere: true });
    if (!win.plain && frame - dust < DUST && frame >= dust) drawDust(L, frame - dust);
    drawWindow(fb, art.font, win, sel, frame);
  }
  drawFlash(fb, fx, data.settings.softFlash);
  present();
}

function frame(now) {
  if (failed) return;                                     // after a failure nothing runs on
  try {
    const passed = now - last;
    acc += passed * T.TPS / 1000;
    last = now;
    sunk += Math.max(0, Math.min(100, passed)) / 1000 * T.SPACE_DRIFT;      // the backdrop drifts on every screen, also in a pause
    let n = Math.min(T.MAX_CATCHUP, Math.floor(acc));
    acc -= n;
    if (acc > T.MAX_CATCHUP) acc = 0;                     // after a long pause the gap is not replayed
    if (live() || screen === 'title') for (; n > 0; n--) tick();
    else if (screen === 'intro') for (; n > 0 && clip; n--) introTick();
    if (ranks && !posting && screen !== 'top' && screen !== 'submit' && screen !== 'wallet') { ranks.close(); ranks = null; }      // the lists close with their windows
    if (mp) togetherFrame(now);
    const running = screen === 'run';
    // What the music follows: the stage names its piece (the title is stage 1, and the end of a
    // run keeps the stage it ended in); only a run has more than the ground of a piece; a window
    // over a run steps the music back; while the string holds the seeker it holds its breath.
    // The intro has the music under it until the seeker lands, and the wind of the surface,
    // which dies away as he falls.
    const told = clip ? introAt(clip.t) : null;
    audio.scene({
      stage: st.stage, still: running && st.fx.still > 0,
      duck: screen === 'pause' || screen === 'ask' || ((screen === 'settings' || screen === 'help' || screen === 'privacy' || screen === 'feedback') && back === 'pause'),
      caught: st.mode === 'tether' && !(st.sprint && st.sprint.done),      // the string that holds him at the goal of a sprint is no catch: SPRINT OVER sounds in full
      ...(told ? { hush: clip.landed < 0 ? HUSH : 1, wind: told.part === 'surface' ? 1 : told.part === 'fall' ? Math.min(1, told.depth / FALL) : 0 } : {}),
    });
    draw();
    drawBackdrop(now);
  } catch (err) {
    fail(err);                                            // the loop ends here: no next frame
    return;
  }
  requestAnimationFrame(frame);
}

// Actions are handled inside the browser's own event, not a frame later: only there do
// browsers allow fullscreen and the start of sound.
function drain() {
  if (failed) return;
  try {
    for (const a of input.take()) act(a);
  } catch (err) {
    fail(err);
  }
}

// One action of the player: what it does, the soft change of the picture when it changes the
// screen, and the sound of the menus.
function act(a) {
  const was = screen, chosen = sel;
  acted = '';
  handle(a);
  if (a.type === 'up' || was === 'loading') return;
  const now = performance.now();
  if (screen !== was) {                             // the picture before turns softly into the new one; a window that opens throws gold dust
    if (shown && !(fade && fade.ms > FADE)) fade = { from: shown.slice(), at: now, ms: FADE };
    if (screen !== 'run' && screen !== 'title' && screen !== 'intro' && screen !== 'welcome') dust = Math.floor(now * 12 / 1000);
  }
  if (was === 'run' && screen === 'run') return;    // a launch has its own sound
  if (screen !== was || acted) audio.ui(was !== 'run' && (a.code === 'Escape' || BACKS.test(acted)) ? 'back' : 'pick');      // out of a run every key opens something
  else if (sel !== chosen) audio.ui('move');
}

const input = createInput(canvas, () => view, drain);
window.addEventListener('resize', () => {
  if (failed) {                                           // nothing runs on, but picture and backdrop keep their place: the name, as while loading
    try { resize(); drawLoading(); } catch { /* the message stays as it is */ }
    return;
  }
  resize();
  if (art) { draw(); drawBackdrop(performance.now()); } else drawLoading();
});
window.addEventListener('blur', away);
// Another tab says that it has the game now.
if (tabs) tabs.onmessage = (e) => {
  const who = e && e.data && e.data.here;
  if (failed || typeof who !== 'string' || who === tab) return;
  try { elsewhere(); } catch (err) { fail(err); }
};
here();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { away(); audio.sleep(); } else if (!failed) audio.wake();
});
// The greeting and the intro take any key, as they say: also one that is no key of the game
// (those the input passes on itself). The browser keeps its own: keys with Ctrl, Alt or Cmd,
// the function keys, Tab, and the keys that only modify.
window.addEventListener('keydown', (e) => {
  if (failed || (screen !== 'welcome' && screen !== 'intro') || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (KEYS.includes(e.code) || /^(Shift|Control|Alt|Meta|OS|Tab|CapsLock|F\d+$)/.test(e.code || 'F0')) return;
  try { act({ type: 'key', code: e.code }); } catch (err) { fail(err); }
});
// Browsers allow sound to start only inside a real gesture; on touch that is when the finger lifts.
for (const type of ['pointerup', 'touchend', 'keydown']) {
  window.addEventListener(type, () => {
    if (failed) return;
    audio.resume();
    if (fullRetry) { fullRetry = false; toggleFull(false); }
  });
}
resize();
drawLoading();
loadImages().then((images) => {
  art = buildArt(images);
  toTitle();
  begin();
  last = performance.now();
  requestAnimationFrame(frame);
}).catch(fail);
