import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col } from '../src/render/fb.js';
import { UI, wrap, drawWindow, layoutWindow } from '../src/render/hud.js';
import { KEY } from '../src/store.js';
import { FEEDBACK, feedbackUrl } from '../src/share.js';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';

// FEEDBACK in the options: a bug or a wish becomes a prepared issue in the repository that
// holds nothing but issues. The game opens the address in a new tab and sends nothing itself.
const { font } = loadArt();
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.line].map(col));      // the last: the ways out at a window's foot
function shows(game, win, sel = 0) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h);
  drawWindow(probe, font, win, sel, Math.floor(game.now * 12 / 1000));
  let n = 0;
  for (let i = 0; i < probe.px.length; i++) { if (!INKS.has(probe.px[i])) continue; if (pic.px[i] !== probe.px[i]) return false; n++; }
  return n > 0;
}
function press(game, ...codes) { for (const code of codes) { game.key(code); game.frames(1); } }
const SAYS = ['Found a bug, or wish for something? Each opens a prepared issue on GitHub in a new tab.', '', 'You need a GitHub account. What you write there is public.'].flatMap((p) => wrap(font, p, 180 - 36));
const WIN = { title: 'FEEDBACK', lines: SAYS, items: ['REPORT A BUG', 'MAKE A WISH', 'BACK', 'HOME'], foot: 2 };      // the ways out in one row at the foot
const OPTIONS = { title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL', 'HINTS ON', 'NAME: - - -', 'TOP 10 AUTO ON', 'FEEDBACK', 'PRIVACY', 'INTRO', 'BACK', 'HOME'], gaps: [5, 7], foot: 2 };

test('the address of a prepared issue: a bug with what helps to find it, a wish without; nothing about the player', () => {
  assert.equal(FEEDBACK, 'https://github.com/eskabe/seeker-kinetic-bounce-feedback/issues/new');
  const bug = new URL(feedbackUrl('bug', { rules: 2, browser: 'Some Browser/1.0 (a machine)', picture: '180 x 320' }));
  assert.equal(bug.origin + bug.pathname, FEEDBACK);
  assert.deepEqual([...bug.searchParams.keys()], ['labels', 'title', 'body']);
  assert.equal(bug.searchParams.get('labels'), 'bug');
  assert.equal(bug.searchParams.get('title'), 'Bug: ');
  assert.equal(bug.searchParams.get('body'), [
    '**What happened?**', '', '', '**What did you expect instead?**', '', '', '**How can it be made to happen again?**', '', '',
    '---', 'SEEKER - kinetic bounce, rules 2', 'Browser: Some Browser/1.0 (a machine)', 'Picture: 180 x 320',
  ].join('\n'));
  const wish = new URL(feedbackUrl('wish', { rules: 2, browser: 'Some Browser/1.0', picture: '180 x 320' }));
  assert.equal(wish.searchParams.get('labels'), 'wish');
  assert.equal(wish.searchParams.get('title'), 'Wish: ');
  assert.equal(wish.searchParams.get('body'), ['**What would you like to see in the game?**', '', '', '**Why would that make it better?**', '', '', '---', 'SEEKER - kinetic bounce, rules 2'].join('\n'), 'a wish says nothing of the browser');
  assert.ok(feedbackUrl('bug', { browser: 'x'.repeat(160) }).length < 2000, 'short enough for an address');
});

test('FEEDBACK in the options: what it does, REPORT A BUG and MAKE A WISH each open their issue in a new tab, and nothing else leaves the game', async () => {
  const game = await openGame({ search: '?seed=1', stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.frames(1);
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');  // OPTIONS / EXTRAS
  press(game, 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter');      // HOME, BACK, INTRO, PRIVACY, FEEDBACK
  assert.ok(shows(game, WIN, 0), 'the window says what happens and that a GitHub account is needed');
  const L = layoutWindow(makeFb(180, 300), font, WIN);
  assert.ok(L.y >= 0 && L.y + L.h <= 300);
  assert.deepEqual(game.opened, [], 'opening the window opens nothing');
  press(game, 'Enter');
  assert.equal(game.opened.length, 1);
  assert.deepEqual([game.opened[0].target, game.opened[0].features], ['_blank', 'noopener'], 'in a new tab that cannot reach back: the game stays where it is');
  const bug = new URL(game.opened[0].url ?? game.opened[0]);
  assert.equal(bug.origin + bug.pathname, FEEDBACK);
  assert.equal(bug.searchParams.get('labels'), 'bug');
  assert.match(bug.searchParams.get('body'), new RegExp(`rules ${T.RULES}\\nBrowser: .*\\nPicture: 180 x \\d+$`));
  assert.ok(shows(game, WIN, 0), 'the window stays');
  press(game, 'ArrowDown', 'Enter');
  assert.equal(new URL(game.opened[1].url ?? game.opened[1]).searchParams.get('labels'), 'wish');
  // a finger: the tab opens when it lifts, as a browser asks
  const r = L.items[0], at = layoutWindow(game.picture, font, WIN).items[0];
  game.pointerDown(at.x + 5, at.y + 3, true);
  game.frames(2);
  assert.equal(game.opened.length, 2, 'a finger that only touches down opens nothing yet');
  game.pointerUp();
  game.frames(1);
  assert.equal(game.opened.length, 3);
  assert.ok(r.w > 0);
  assert.deepEqual(game.refused, [], 'and the browser let every tab open: each was asked for in a gesture');
  assert.deepEqual(game.dialled, [], 'the game itself reaches out to nobody');
  press(game, 'Escape');
  game.frames(1);
  assert.ok(shows(game, OPTIONS, 7), 'Esc closes it into the options, FEEDBACK chosen');
  press(game, 'Escape');                                        // the options close to the title
});
