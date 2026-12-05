// The greeting and the intro in the browser made of fakes: whoever opens the game is asked for
// a key, sees the intro and arrives on the title; any key skips it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col } from '../src/render/fb.js';
import { UI, drawWindow, layoutWindow, text, textW, HUD_H } from '../src/render/hud.js';
import { nameSize } from '../src/render/logo.js';
import { drawLine, inkText } from '../src/render/intro.js';
import { INTRO, LINES, HUSH, RIFT } from '../src/intro.js';
import { NIGHT } from '../src/render/sky.js';
import { MUSIC_LEVEL, pitch } from '../src/audio.js';
import { KEY } from '../src/store.js';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';

const { font } = loadArt();
const SECOND = 12;
const PLAIN = { plain: true, word: 2, name: 4, lines: [], items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', 'kinetic bounce CODEX', 'OPTIONS / EXTRAS', 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] };
const TITLE = PLAIN;
const OPTIONS = { title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL', 'HINTS ON', 'NAME: - - -', 'TOP 10 AUTO ON', 'FEEDBACK', 'PRIVACY', 'INTRO', 'BACK', 'HOME'], gaps: [5, 7], foot: 2 };
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.face, UI.edge, UI.dim, UI.line].map(col));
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
const shows = (game, win, sel = 0) => stands(game, (probe) => drawWindow(probe, font, win, sel, Math.floor(game.now * 12 / 1000)));
const says = (game, n) => stands(game, (probe) => drawLine(probe, font, LINES[n].text, 0.5), new Set([col(UI.bright)]));
const seconds = (game, s) => game.frames(Math.round(s * SECOND));
// Whether a text stands in the picture in this ink, its cell's top left at (x, y).
const reads = (game, str, x, y, hex) => stands(game, (probe) => text(probe, font, str, x, y, col(hex)), new Set([col(hex)]));
// A text that is laid softly over the picture (the greeting's words, the word about skipping)
// has no ink of its own to look for. How far its letters stand out from the shadow they throw
// to their lower right, as the mean of red, green and blue: about nought where no such text is.
function written(game, str, x, y) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h), ink = col(UI.bright), lum = (p) => ((p & 255) + ((p >>> 8) & 255) + ((p >>> 16) & 255)) / 3;
  inkText(probe, font, str, x, y, UI.bright, 1);
  let on = 0, n = 0, off = 0, m = 0;
  for (let j = 0; j < pic.h - 1; j++) for (let i = 0; i < pic.w - 1; i++) {
    if (probe.px[j * pic.w + i] !== ink) continue;
    on += lum(pic.px[j * pic.w + i]); n++;
    const k = (j + 1) * pic.w + i + 1;
    if (probe.px[k] !== ink) { off += lum(pic.px[k]); m++; }
  }
  return n && m ? on / n - off / m : 0;
}
// How many pixels of the picture have the gold of the scarab.
const GOLD = col('#E3C675');
const scarab = (game) => game.picture.px.reduce((n, p) => n + (p === GOLD ? 1 : 0), 0);
// What has sounded so far: every tone and every burst of noise the game has made. The bells
// among them, by their pitch. And the wind: the level it was last told (0: silent).
const heard = (game) => game.sound.ctx.log.osc.length + game.sound.ctx.log.noise;
const bells = (game) => game.sound.ctx.log.osc.filter((o) => o.frequency.inputs.length > 0).map((o) => o.frequency.value);
function wind(game) {
  const ctx = game.sound.ctx, blow = ctx.nodes.find((n) => n.kind === 'noise' && n.loop), air = blow.out[0].dest.out[0].dest.out[0].dest;
  return ctx.calls.filter((c) => c.node === air.label && c.param === 'gain').at(-1).to;
}
// Gold dust beside a window: bright warm sparks in the columns left and right of its frame.
function dust(game, win) {
  const pic = game.picture, L = layoutWindow(pic, font, win);
  let n = 0;
  for (let y = L.y; y < L.y + L.h; y++) for (let x = 0; x < pic.w; x++) {
    if (x >= L.x && x < L.x + L.w) continue;
    const q = pic.px[y * pic.w + x];
    if ((q & 255) > 150 && (q & 255) > ((q >>> 16) & 255) + 40) n++;
  }
  return n;
}
// The mean brightness of a picture (0 to 255).
const brightness = (px) => px.reduce((n, q) => n + (q & 255) + ((q >>> 8) & 255) + ((q >>> 16) & 255), 0) / px.length / 3;

// How many pixels of warm light lie in the lower part of the picture: the light in the rift.
function warm(game) {
  const pic = game.picture;
  let n = 0;
  for (let i = Math.floor(pic.h * 0.6) * pic.w; i < pic.px.length; i++) { const q = pic.px[i]; if ((q & 255) > 200 && (q & 255) > ((q >>> 16) & 255) + 60) n++; }
  return n;
}

test('the game greets, plays its intro after a key and arrives on the title', async () => {
  const game = await openGame({ search: '', music: true, intro: true });
  game.frames(3);
  assert.ok(!shows(game, TITLE) && !game.sound.ctx, 'the greeting: no menu yet, and no sound before a key');
  const ask = 'TAP OR PRESS ANY KEY', [, nameH] = nameSize(4), askY = ((game.picture.h - nameH) >> 1) + nameH + 30;
  assert.ok(written(game, ask, (game.picture.w - textW(font, ask)) >> 1, askY) > 60, 'below the name it asks for a key or a tap');
  const greeting = game.picture.px.slice();
  seconds(game, 2);
  assert.ok(!shows(game, TITLE), 'it waits for the player');
  assert.equal(game.store.size, 0);
  game.key('Space');
  await game.music();
  let at = 0;
  const to = (s) => { const f = Math.round(s * SECOND); game.frames(f - at); at = f; };      // to second s of the intro, to the frame
  to((LINES[0].from + INTRO.crack) / 2);
  assert.ok(says(game, 0), 'the first line stands over the surface');
  assert.equal(game.picture.px[0], col(NIGHT[0]), 'under the night sky');
  assert.notDeepEqual(game.picture.px.slice(), greeting);
  assert.equal(warm(game), 0, 'the snow lies whole: no rift yet');
  assert.ok(Math.abs(game.sound.music() - MUSIC_LEVEL * HUSH) < 1e-9, 'the music is under it');
  assert.ok(game.sound.music() < MUSIC_LEVEL / 2, 'well under it: less than half as loud');
  assert.ok(written(game, 'ANY KEY SKIPS', 6, game.picture.h - 14) > 60, 'a word at the lower edge says that any key skips it');
  assert.ok(wind(game) > 0.2, 'the wind of the surface blows');
  to(INTRO.crack - 0.25);
  const quiet = heard(game);
  to(INTRO.crack + RIFT / 2);
  assert.ok(heard(game) > quiet, 'the ice is heard as it breaks');
  const half = warm(game);
  assert.ok(half > 0, 'the rift breaks into the picture');
  to(INTRO.crack + RIFT + 0.3);
  assert.ok(warm(game) > half * 1.2, `and breaks on to its far end (${half}, then ${warm(game)} pixels of its light)`);
  to(INTRO.call - 0.25);
  const uncalled = heard(game);
  to(INTRO.call + 0.25);
  assert.ok(heard(game) > uncalled, 'the scarab is heard as it comes: its call');
  to((LINES[1].from + LINES[1].to) / 2);
  assert.ok(says(game, 1) && !says(game, 0), 'the second line: the call');
  to(INTRO.leap - 0.25);
  const standing = heard(game);
  to(INTRO.leap + 0.25);
  assert.ok(heard(game) > standing, 'and the seeker as he leaps');
  to((INTRO.fall + INTRO.land) / 2);
  assert.ok(!says(game, 0) && !says(game, 1) && !says(game, 2), 'the fall has no line');
  assert.ok(scarab(game) > 20, 'the scarab carries him down');
  to((LINES[2].from + LINES[2].to) / 2);
  assert.ok(says(game, 2), 'the last line: the way back is up');
  assert.ok(scarab(game) > 20, 'the scarab has let him go and waits above him');
  assert.equal(wind(game), 0, 'the wind is told to be silent: no noise goes on into the game');
  assert.ok(Math.abs(game.sound.music() - MUSIC_LEVEL) < 1e-9, 'he has landed: the music is there');
  to(INTRO.end + 1);
  assert.ok(shows(game, TITLE), 'the title has come');
  assert.equal(game.store.size, 0, 'nothing of it is stored: the practice shaft still waits, and the next visit begins the same way');
  game.key('ArrowDown'); game.frames(1);
  assert.ok(shows(game, TITLE, 1), 'and it is the title: the choice moves');
});

test('any key and any tap skips the intro; every visit begins with it, whatever the browser has kept', async () => {
  const game = await openGame({ search: '', intro: true });
  game.frames(2);
  game.tap(90, 150, true);                                   // a finger: into the intro
  seconds(game, 2);
  assert.ok(!shows(game, TITLE));
  assert.ok(written(game, 'TAP TO SKIP', 6, game.picture.h - 14) > 60, 'to a finger the word at the lower edge speaks of a tap');
  game.tap(90, 150, true);                                   // and out of it
  game.frames(4);
  assert.ok(shows(game, TITLE), 'skipped: the title');
  for (const [stored, lines] of [[{ [KEY]: JSON.stringify({ intro: true }) }, []], [{ [KEY]: JSON.stringify({ intro: true, best: { score: 5000, height: 120, stage: 2 } }) }, ['BEST 5000  120 m  STAGE 2']]]) {
    const again = await openGame({ search: '', stored, intro: true }), TITLE = { ...PLAIN, lines };
    again.frames(1);
    seconds(again, 1.5);
    assert.ok(!shows(again, TITLE), 'the greeting waits again');
    again.key('Enter'); again.frames(1);
    assert.ok(!shows(again, TITLE), 'a key: the intro');
    again.key('Enter'); again.frames(4);
    assert.ok(shows(again, TITLE), 'another: the title');
    again.key('ArrowDown'); again.frames(1);
    assert.ok(shows(again, TITLE, 1));
  }
  // skipped, the title comes in over a quarter of a second; an input does not wait for that
  const hasty = await openGame({ search: '', intro: true });
  hasty.frames(2);
  hasty.key('Enter'); hasty.frames(6);
  hasty.key('Enter'); hasty.frames(1);
  assert.ok(!shows(hasty, PLAIN), 'a frame after the skip the intro still shines through the title');
  hasty.key('ArrowDown'); hasty.frames(1);
  assert.ok(shows(hasty, PLAIN, 1), 'an input acts at once and ends the fading');
  // the browser of fakes hands a game over behind both, for every other test
  const past = await openGame({ search: '' });
  assert.ok(shows(past, PLAIN));
});

test('any key means any key: one that is no key of the game leads into the intro and out of it, a key that only modifies does not', async () => {
  const game = await openGame({ search: '', intro: true });
  game.frames(2);
  for (const code of ['ShiftLeft', 'ControlLeft', 'Tab', 'F5']) { game.key(code); game.frames(1); }
  seconds(game, (LINES[0].from + INTRO.crack) / 2);
  assert.ok(!says(game, 0) && !shows(game, TITLE), "Shift, Ctrl, Tab and F5 are the browser's: the greeting still waits");
  game.key('KeyA');
  seconds(game, (LINES[0].from + INTRO.crack) / 2);
  assert.ok(says(game, 0), 'A: the intro plays');
  game.key('ShiftRight'); game.frames(2);
  assert.ok(!shows(game, TITLE), 'Shift skips nothing');
  game.key('Digit7'); game.frames(4);
  assert.ok(shows(game, TITLE), '7: the title');
  game.key('KeyA'); game.frames(1);
  assert.ok(shows(game, TITLE, 0), 'on the title such a key does nothing');
});

test('SCREEN SHAKE OFF keeps the ground still while the rift breaks, and SCREEN FLASHES SOFT dims the bright moment of the leap', async () => {
  // the intro up to the leap, once as the options stand at first and once with both switched: every picture while the rift breaks, and the bright moment
  const play = async (stored) => {
    const game = await openGame({ search: '', intro: true, stored });
    game.frames(2);
    game.key('Space');
    const crack = Math.round(INTRO.crack * SECOND), breaking = Math.ceil(RIFT * SECOND) + 1, ground = [];
    game.frames(crack);
    for (let i = 0; i < breaking; i++) { game.frames(1); ground.push(game.picture.px.slice()); }
    game.frames(Math.round(INTRO.fall * SECOND) - crack - breaking);
    return { ground, glare: brightness(game.picture.px), w: game.picture.w, h: game.picture.h };
  };
  const full = await play({}), calm = await play({ [KEY]: JSON.stringify({ settings: { shake: false, softFlash: true } }) }), { w, h } = full;
  // between the line at the top and the word at the lower edge the picture is the surface alone
  const lower = (a, b, dy) => { for (let i = 60 * w; i < (h - 30) * w; i++) if (a[i + dy * w] !== b[i]) return false; return true; };
  const shaken = full.ground.filter((px, i) => !lower(px, calm.ground[i], 0));
  assert.ok(shaken.length >= 3, `with SCREEN SHAKE ON the ground shakes as the rift breaks (${shaken.length} pictures)`);
  for (const [i, px] of full.ground.entries()) assert.ok(lower(px, calm.ground[i], 0) || lower(px, calm.ground[i], 1) || lower(px, calm.ground[i], 2), 'it is the same picture a pixel or two lower: with SCREEN SHAKE OFF the ground is still');
  assert.ok(full.glare > 180 && calm.glare < full.glare - 50, `with SCREEN FLASHES SOFT the bright moment between the rift and the shaft is far less bright (${full.glare.toFixed(0)}, soft ${calm.glare.toFixed(0)})`);
});

test('an address that asks for a certain run has no greeting, no intro and no fading', async () => {
  for (const search of ['?seed=1', '?stage=2']) {
    const game = await openGame({ search });
    game.frames(1);
    assert.ok(shows(game, TITLE), search);
    assert.equal(game.store.size, 0);
  }
});

test('INTRO in the options plays it again from the title and leads back to the title', async () => {
  const game = await openGame();
  game.frames(1);
  for (const code of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter']) { game.key(code); game.frames(1); }
  assert.ok(shows(game, OPTIONS, 0));
  for (const code of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter']) { game.key(code); game.frames(1); }      // HOME, BACK, INTRO
  seconds(game, (LINES[0].from + INTRO.crack) / 2);
  assert.ok(says(game, 0), 'the intro plays');
  game.key('Escape'); game.frames(4);
  assert.ok(shows(game, TITLE), 'a key: the title');
});

test('a window that an input opens comes softly: the picture before it fades out within 80 ms', async () => {
  const game = await openGame();
  game.frames(1);
  for (const code of ['ArrowDown', 'ArrowDown', 'ArrowDown']) { game.key(code); game.frames(1); }
  const before = bells(game).length;
  game.key('Enter');
  assert.deepEqual(bells(game).slice(before), [pitch(0, 3), pitch(4, 3)], 'choosing an item sounds: two bells, upward');
  game.frames(1, 30);
  assert.ok(!shows(game, OPTIONS, 0), 'after 30 ms the title still shines through');
  game.frames(1, 55);
  assert.ok(shows(game, OPTIONS, 0), 'after 85 ms the window stands alone');
  const sparks = dust(game, OPTIONS);
  assert.ok(sparks >= 8, `gold dust rises from the frame of the window that has just opened (${sparks} sparks beside it)`);
  // the choice inside a window moves without any fading
  game.key('ArrowDown');
  assert.deepEqual(bells(game).slice(before + 2), [pitch(4, 2)], 'the choice moves with a tap of wood');
  game.frames(1, 10);
  assert.ok(shows(game, OPTIONS, 1));
  game.frames(SECOND);
  assert.ok(dust(game, OPTIONS) <= sparks - 8, `a second later the dust has settled (${dust(game, OPTIONS)} sparks)`);
  game.key('Escape');
  assert.deepEqual(bells(game).slice(before + 3), [pitch(4, 2), pitch(0, 2)], 'and the way back sounds downward');
  // out of a run Esc opens the pause: that sounds like opening, and Esc out of the pause like the way back
  game.frames(1);
  assert.ok(shows(game, TITLE, 3), 'the options have closed to the title, OPTIONS / EXTRAS still chosen');
  for (const code of ['ArrowUp', 'ArrowUp', 'ArrowUp']) { game.key(code); game.frames(1); }      // up to SINGLE PLAYER
  game.key('Enter'); game.frames(1); game.key('Enter'); game.frames(2);      // SINGLE PLAYER, FREE CLIMB
  const run = bells(game).length;
  game.key('Escape');
  assert.deepEqual(bells(game).slice(run), [pitch(0, 3), pitch(4, 3)], 'Esc in a run: the pause opens, upward');
  game.frames(1);
  game.key('Escape');
  assert.deepEqual(bells(game).slice(run + 2), [pitch(4, 2), pitch(0, 2)], 'Esc in the pause: back into the run, downward');
});

test('a run begins softly out of the scene of the title, under a display that stands at once', async () => {
  const game = await openGame();
  game.frames(1);
  game.key('Enter'); game.frames(1);
  const before = game.picture.px.slice(), w = game.picture.w, h = game.picture.h;      // the window SINGLE PLAYER over the scene of the title
  game.key('Enter'); game.frames(1, 85);
  assert.equal(game.picture.px[HUD_H * w + 90], col(UI.line), 'the display stands after 85 ms');
  // the lowest fifth of the picture lies below every window: there the world is seen (and the foot of the window before). A
  // pixel differs when one of its colours is more than 12 of 255 away from what it was.
  const far = (p, q) => Math.max(Math.abs((p & 255) - (q & 255)), Math.abs(((p >>> 8) & 255) - ((q >>> 8) & 255)), Math.abs(((p >>> 16) & 255) - ((q >>> 16) & 255))) > 12;
  const differing = (px) => { let n = 0; for (let i = Math.floor(h * 0.8) * w; i < h * w; i++) if (far(px[i], before[i])) n++; return n / (h * w * 0.2); };
  const first = differing(game.picture.px);
  assert.ok(first < 0.15, `then the world is still nearly that of the title (${(first * 100).toFixed(1)} % differ)`);
  game.frames(8);
  const later = differing(game.picture.px);
  assert.ok(later > first + 0.05, `two thirds of a second later it is the run's own, glided up to its place (${(later * 100).toFixed(1)} % differ)`);
  // The two told apart by the line of the best height, which only a run has, in an ink of its own. While the world of the
  // title still turns into that of the run the line is not there in its ink; and once it is, it stands lower than at its
  // place, because the picture glides up from where the scene of the title lay.
  const lined = await openGame({ stored: { [KEY]: JSON.stringify({ intro: true, best: { score: 9, height: 5, stage: 1, medal: '' } }) } });
  const lineY = () => { for (let y = HUD_H; y < lined.picture.h; y++) if (reads(lined, 'BEST 5 m', T.WALL + 4, y, '#8A919E')) return y; return -1; };
  lined.frames(1);
  lined.key('Enter'); lined.frames(1);
  lined.key('Enter'); lined.frames(1, 85);
  assert.equal(lineY(), -1, 'after 85 ms the world of the run does not stand alone yet: that of the title turns into it');
  lined.frames(3);
  const early = lineY();
  lined.frames(1);
  const next = lineY();
  assert.ok(early > 0 && next > 0 && early - next >= 5, `a third of a second in, the world has turned and still glides up to its place (the line of the best height at row ${early}, a frame later at ${next})`);
});
