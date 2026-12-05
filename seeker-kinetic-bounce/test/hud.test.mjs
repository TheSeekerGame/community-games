import { drawHall, HALL_H } from '../src/render/hall.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun } from '../src/sim.js';
import { stageRoute, stageBase } from '../src/stages.js';
import { makeFb, col, mix } from '../src/render/fb.js';
import { LOGO, WORD, NAME, wordSize, drawWord, nameSize, drawName } from '../src/render/logo.js';
import { SIGNS, HELP, HELP_MENUS, HELP_TOUCH, CREDITS, CREDITS_MORE, BUTTON_SIGNS, BUTTON_X, BUTTON_W, BUTTON_H, BUTTON_Y, HUD_H, HUD_X, HUD_Y, UI, CARD_H, cardOpen, text, textW, wrap, layoutWindow, hitItem, hitHint, hitButton, hitArrow, drawWindow, drawHud } from '../src/render/hud.js';
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
import { loadArt } from '../tools/art.mjs';
import { GOALS, short } from '../src/codex.js';
import { cardBox } from '../src/render/hud.js';

const { font } = loadArt();
const count = (fb, c) => fb.px.reduce((n, v) => n + (v === c), 0);
const WINDOWS = [
  { plain: true, word: 2, name: 4, lines: ['BEST 123456  1234 m  STAGE 12', '*GOLD MEDAL'], items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', 'kinetic bounce CODEX', 'OPTIONS / EXTRAS', 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] },
  { title: 'PAUSED', lines: [], items: ['RESUME', 'RESTART', 'OPTIONS / EXTRAS', 'HOME'] },
  { title: 'RUN OVER', lines: ['SCORE 123456', 'HEIGHT 1234 m', 'STAGE 12', '*SILVER MEDAL', 'NEXT: GOLD AT 120000', 'BEST 234567', "TODAY'S BEST 123456", 'LOST TO A CREATURE', '1234 m BELOW YOUR BEST', '*3 NEW IN THE CODEX', 'TOP 10: YOUR BETTER RUN STANDS'], items: ['RETRY', 'SHARE', 'SUBMIT TOP 10', 'LEAVE', 'HOME'], foot: 2 },      // every line it can have, every item, LEAVE and HOME at its foot
  // the ways out of a window, BACK and HOME, stand in one row at its foot; the options have three groups
  { title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC OFF', 'SOUND OFF', 'SCREEN SHAKE OFF', 'SCREEN FLASHES SOFT', 'HINTS OFF', 'FULLSCREEN OFF', 'NAME: WWWWWWWWWWWW', 'TOP 10 AUTO OFF', 'FEEDBACK', 'PRIVACY', 'BACK', 'HOME'], gaps: [6, 8], foot: 2 },
  { title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC OFF', 'SOUND OFF', 'SCREEN SHAKE OFF', 'SCREEN FLASHES SOFT', 'HINTS OFF', 'NAME: - - -', 'TOP 10 AUTO OFF', 'FEEDBACK', 'PRIVACY', 'BACK'], gaps: [5, 7], foot: 1 },      // under a paused run: BACK alone
  { title: 'CREDITS', items: ['BACK', 'HOME'], foot: 2, lines: CREDITS.flatMap((p) => wrap(font, p, 180 - 36)) },
  { title: 'RESTART?', lines: ['This run ends here.', 'It does not count.'], items: ['RESTART', 'RESUME'] },
  { title: 'GO HOME?', lines: ['This run ends here.', 'It does not count.'], items: ['HOME', 'RESUME'] },
  { title: 'kinetic bounce CODEX', hall: { runs: 37, climbed: 12480, chain: 23 }, lines: ['TODAY 23450  388 m', 'SPRINT 1:34.3'], items: ['FOUND  (36/36)', 'MILESTONES  (89/89)', 'TOP 10', 'BACK', 'HOME'], foot: 2 },
  { title: 'FOUND', lines: ['ROCKS', '*POWER-UP', '*RAIL BLOCK', '*MUSHROOM CAP', '- - -', '- - -', '- - -', 'CREATURES', '*BAT', '- - -', 'ON THE WALLS', '*BLOOD CRYSTALS', '*THORN ROOTS', '- - -', '- - -'], items: ['BACK', 'HOME'], foot: 2 },
  { title: 'MILESTONES', lines: ['*REACH THE TUNDRA CAVES', 'REACH THE ICE CAVES', 'REACH THE SURFACE', 'COME FULL CIRCLE', '*A STAGE UNHURT', 'HALF A TIME BONUS KEPT', 'TEN CLEAN LANDINGS', 'TWENTY WOUND LAUNCHES', '*A CHAIN OF 21', 'A CHAIN OF 50', '1000 M IN ONE RUN', 'EVERY POWER-UP TAKEN'], items: ['BACK', 'HOME'], foot: 2 },
  { title: 'HELP', lines: [], keys: [...HELP, null, ...HELP_MENUS], items: ['BACK'], foot: 1 },                         // in a pause
  { title: 'HELP', lines: [], keys: [...HELP, null, ...HELP_MENUS], items: ['PRACTICE', 'BACK', 'HOME'], foot: 2 },      // from the title
];

test('the short form skB, kept for the icon: 11 by 7 modules, lower-case s without ascender', () => {
  assert.equal(LOGO.length, 7);
  for (const row of LOGO) assert.match(row, /^[#.]{11}$/);
  assert.equal(LOGO[0].slice(0, 3), '...');           // the s is lower: nothing in its top two rows
  assert.equal(LOGO[1].slice(0, 3), '...');
  assert.equal(LOGO[0][4], '#');                      // the k has an ascender
  assert.equal(LOGO[0].slice(8), '##.');              // the B is a capital
});

test('the name: kinetic and bounce in small letters, each 23 modules wide like SEEKER', () => {
  assert.equal(NAME.length, 15);                      // kinetic, an empty row, bounce
  for (const row of NAME) assert.match(row, /^[#.]{23}$/);
  assert.match(NAME[7], /^\.{23}$/);
  assert.equal(NAME[0].length, WORD[0].length);
  // above the small letters rise only the k, the dots of both i and the t; and the b of bounce
  assert.deepEqual([NAME[0], NAME[1]], ['#...#..........#..#....', '#..............#.......']);
  assert.deepEqual([NAME[8], NAME[9]], ['#......................', '#......................']);
  for (const j of [2, 6, 10, 14]) assert.ok(NAME[j].split('#').length - 1 >= 12, `row ${j} is a full line of letters`);
  assert.deepEqual(nameSize(4), [92, 60]);
  const cells = NAME.join('').split('#').length - 1;
  for (const m of [2, 4]) {
    const plate = makeFb(100, 70);
    drawName(plate, 3, 3, m, 9);
    assert.equal(count(plate, 9), cells * m * m, 'drawn in whole modules');
  }
});

test('the title shows the name: SEEKER small and muted, kinetic bounce large in two lines below it', () => {
  assert.equal(WORD.length, 5);
  for (const row of WORD) assert.match(row, /^[#.]{23}$/);
  assert.deepEqual(wordSize(2), [46, 10]);
  const cells = WORD.join('').split('#').length - 1, plate = makeFb(60, 20);
  drawWord(plate, 2, 2, 2, 9);
  assert.equal(count(plate, 9), cells * 4);
  const title = WINDOWS[0], fb = makeFb(180, 300), L = layoutWindow(fb, font, title);
  assert.ok(!title.title, 'no line of text: the name is drawn');
  assert.equal(L.nameY, L.wordY + wordSize(2)[1] + 4, 'the name sits 4 px below SEEKER');
  assert.ok(nameSize(4)[1] > 5 * wordSize(2)[1], 'and is far larger');
  assert.equal(L.h, 200, 'with best values and medal the title is 200 px high');
  drawWindow(fb, font, title, 0, 0);
  const muted = col(UI.muted), wx = (180 - 46) >> 1, nx = (180 - 92) >> 1;
  const lit = (x, y) => { const c = fb.px[y * 180 + x]; return (c & 255) > 200 && ((c >>> 8) & 255) > 180 && ((c >>> 16) & 255) > 130; };
  assert.equal(fb.px[L.wordY * 180 + wx], muted, 'the S of SEEKER, muted');
  assert.equal(fb.px[(L.wordY + 9) * 180 + wx + 45], muted, 'its R ends the word');
  assert.ok(lit(nx, L.nameY), 'the k of kinetic, in warm light');
  assert.ok(lit(nx + 91, L.nameY + 59), 'the e of bounce ends the name');
  for (const win of WINDOWS.slice(1)) {
    const W = layoutWindow(fb, font, win);
    assert.deepEqual([W.wordY, W.nameY], [W.titleY, W.titleY], 'only the title has the name');
  }
  for (const win of WINDOWS) {                           // the windows know no logo: asked for one, they look the same
    const asked = { ...win, logo: 2 }, plain = makeFb(180, 300), stray = makeFb(180, 300);
    drawWindow(plain, font, win, 0, 0);
    drawWindow(stray, font, asked, 0, 0);
    assert.deepEqual(layoutWindow(stray, font, asked), layoutWindow(plain, font, win));
    assert.deepEqual(stray.px, plain.px, 'no window draws the skB logo');
  }
});

test('every power-up has a 5 by 5 sign', () => {
  assert.deepEqual(Object.keys(SIGNS).sort(), [...T.POWERS].sort());
  for (const rows of Object.values(SIGNS)) { assert.equal(rows.length, 5); for (const r of rows) assert.match(r, /^[#.]{5}$/); }
});

test('wrap breaks at spaces and no line is wider than allowed', () => {
  const long = `${CREDITS[2]} ${CREDITS.at(-1)}`;
  const lines = wrap(font, long, 140);
  assert.ok(lines.length > 2);
  for (const l of lines) assert.ok(textW(font, l) <= 140, l);
  assert.equal(lines.join(' '), long);
  assert.deepEqual(wrap(font, 'skB', 140), ['skB']);
  assert.deepEqual(wrap(font, '', 140), [''], 'an empty text is one empty line');
});

test('wrap breaks a word too wide for a line after a slash; every line of an address keeps its mark', () => {
  const at = '*https://creativecommons.org/licenses/by/4.0/', lines = wrap(font, at, 144);
  assert.deepEqual(lines, ['*https://creativecommons.org/licenses/', '*by/4.0/']);
  assert.deepEqual(wrap(font, '*https://github.com/TheSeekerGame/seeker-audio', 144), ['*https://github.com/TheSeekerGame/', '*seeker-audio']);
  assert.deepEqual(wrap(font, '*github.com/a', 144), ['*github.com/a'], 'an address that fits stays whole');
  const words = 'see https://creativecommons.org/licenses/by/4.0/ there', plain = wrap(font, words, 144);
  for (const l of plain) assert.ok(textW(font, l) <= 144, l);
  assert.equal(plain.join('').replace(/ /g, ''), words.replace(/ /g, ''), 'nothing is lost');
  const star = '*' + 'x'.repeat(60);                                     // no slash: the word stays whole
  assert.deepEqual(wrap(font, star, 144), [star]);
});

test('the smallest picture is 180 by 300', () => {
  assert.deepEqual([T.VIEW_W, T.VIEW_MIN_H, T.VIEW_MAX_H], [180, 300, 400]);
});

test('windows fit the smallest and the tallest picture, and no text leaves the window', () => {
  for (const h of [T.VIEW_MIN_H, T.VIEW_MAX_H]) {
    const fb = makeFb(T.VIEW_W, h);
    for (const win of WINDOWS) {
      const L = layoutWindow(fb, font, win);
      assert.ok(L.x >= 0 && L.y >= 0 && L.x + L.w <= fb.w && L.y + L.h <= fb.h, `${win.title || 'the title'} at ${h}`);
      if (win.name) assert.ok(nameSize(win.name)[0] <= L.w - 16, 'the name is too wide');
      for (const text of [win.title, ...win.lines, ...win.items].filter(Boolean)) assert.ok(textW(font, text.replace(/^\*/, '')) <= L.w - 16, `"${text}" is too wide`);      // the star only chooses the colour
      for (const r of L.items) assert.ok(r.x >= L.x && r.x + r.w <= L.x + L.w && r.y >= L.y && r.y + r.h <= L.y + L.h);
      for (let i = 1; i < L.items.length; i++) assert.ok(L.items[i].y >= L.items[i - 1].y + L.items[i - 1].h || (L.items[i].y === L.items[i - 1].y && L.items[i].x >= L.items[i - 1].x + L.items[i - 1].w), 'items do not overlap: each stands below the one before, or beside it in the row at the foot');
    }
  }
});

test('a tap finds the item under it and nothing beside the items', () => {
  const fb = makeFb(180, 320), L = layoutWindow(fb, font, WINDOWS[1]);
  L.items.forEach((r, i) => assert.equal(hitItem(L, r.x + 2, r.y + 2), i));
  assert.equal(hitItem(L, 2, 2), -1);
  assert.equal(hitItem(L, L.x + 2, L.y + 2), -1);
});

test('the targets of the items are made for fingers: as wide as the window, without gaps inside a group, the first and the last 4 px further out', () => {
  for (const win of WINDOWS) {
    const fb = makeFb(180, 320), L = layoutWindow(fb, font, win), n = L.items.length, first = L.items[0], last = L.items[n - 1];
    for (let y = first.y - 5; y < last.y + last.h + 5; y++) {
      const i = hitItem(L, 89, y);                         // left of the middle, where the first way out of a foot lies
      // between two groups of items, and above the foot, a divider has 7 px to itself: a tap there means nothing
      if (i < 0 && L.marks.some((m) => y >= m - 3 && y < m + 4)) continue;
      assert.ok(i >= 0, `${win.title || 'the title'}: row ${y} meets an item`);
      assert.ok(y >= L.items[i].y - 5 && y < L.items[i].y + L.items[i].h + 5, 'the one that lies there');
      if (L.items[i].foot) {                                // the ways out share the row at the foot: each has its part of it
        const row = L.items.filter((r) => r.foot), left = row[0], right = row.at(-1);
        for (const r of row) if (y >= r.y - 1 || L.items.indexOf(r) === 0) assert.deepEqual([hitItem(L, r.x, y), hitItem(L, r.x + r.w - 1, y)], [L.items.indexOf(r), L.items.indexOf(r)], 'each from edge to edge of its part');      // only the very first item of a window reaches further up
        assert.deepEqual([hitItem(L, left.x - 1, y), hitItem(L, right.x + right.w, y)], [-1, -1], 'and not beside them');
      } else assert.deepEqual([hitItem(L, L.x, y), hitItem(L, L.x + L.w - 1, y)], [i, i], 'from edge to edge of the window');
      assert.deepEqual([hitItem(L, L.x - 1, y), hitItem(L, L.x + L.w, y)], [-1, -1], 'and not beside it');
    }
    assert.deepEqual([hitItem(L, 89, first.y - 6), hitItem(L, 89, last.y + last.h + 5), hitItem(L, last.x + 2, last.y + last.h + 5)], [-1, -1, -1]);
    L.items.forEach((r, i) => { const x = r.foot ? r.x + (r.w >> 1) : 90; assert.deepEqual([hitItem(L, x, r.y), hitItem(L, x, r.y + r.h - 1)], [i, i]); });      // a way out is met in its part of the row
  }
});

test('the help for fingers: taps, holding, and the three buttons with their signs', () => {
  assert.deepEqual(HELP_TOUCH.map(([keys]) => keys.join(' ')), ['TAP', 'HOLD', '@pause', '@title', '@restart']);
  for (const [, does] of HELP_TOUCH) assert.match(does, /^[A-Z][a-z]+( [a-z]+)*$/);
  const win = { title: 'HELP', lines: [], keys: HELP_TOUCH, items: ['BACK'] }, bright = col(UI.sign);
  for (const h of [T.VIEW_MIN_H, T.VIEW_MAX_H]) {
    const fb = makeFb(T.VIEW_W, h), L = drawWindow(fb, font, win, 0, 0);
    assert.ok(L.y >= 0 && L.y + L.h <= h);
    // the caps of the three buttons are as wide as they are high, and hold the sign of the button
    for (const [row, name] of [[2, 'pause'], [3, 'title'], [4, 'restart']]) {
      const y0 = L.keyY + row * 14, sign = BUTTON_SIGNS[name], cells = sign.join('').split('#').length - 1;
      let n = 0, x0 = fb.w, x1 = 0;
      for (let y = y0; y < y0 + 11; y++) for (let x = 0; x < 90; x++) if (fb.px[y * fb.w + x] === bright) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      assert.equal(n, cells, `the sign of ${name}`);
      assert.ok(x1 - x0 < 7);
    }
  }
});

test('the multiplier in the display is bright and underlined while it has just reached a level', () => {
  const st = createRun(1), light = col(UI.good), white = col(UI.bright), x0 = HUD_X.mult;
  st.mult = 3;
  const strip = (fx) => { const fb = makeFb(T.VIEW_W, 320); drawHud(fb, st, font, fx); return fb; };
  const calm = strip({ multT: 0, cardT: 0 }), lit = strip({ multT: 5, cardT: 0 }), w = textW(font, 'x3');
  const under = (fb) => { let n = 0; for (let x = x0; x < x0 + w; x++) if (fb.px[(HUD_Y + 10) * fb.w + x] === light) n++; return n; };
  assert.deepEqual([under(calm), under(lit)], [0, w - 1]);
  const inks = (fb, c) => { let n = 0; for (let y = HUD_Y; y < HUD_Y + 10; y++) for (let x = x0; x < x0 + w; x++) if (fb.px[y * fb.w + x] === c) n++; return n; };
  assert.ok(inks(calm, light) > 8 && inks(calm, white) === 0);
  assert.ok(inks(lit, white) === inks(calm, light) && inks(lit, light) === 0, 'the same letters, in white');
  assert.deepEqual([...strip(null).px], [...calm.px], 'without effects it is calm');
});

test('a window is a dark panel; the plain title window leaves the world visible', () => {
  const fb = makeFb(180, 320);
  fb.px.fill(col('#4F7368'));
  const L = drawWindow(fb, font, WINDOWS[1], 0, 0);
  assert.notEqual(fb.px[(L.y + 4) * fb.w + L.x + 4], col('#4F7368'));
  assert.equal(fb.px[2 * fb.w + 2], col('#4F7368'), 'nothing outside the window');
  assert.ok(count(fb, col(UI.bright)) > 40, 'title and chosen item in the bright of the interface');
  fb.px.fill(col('#4F7368'));
  const P = drawWindow(fb, font, WINDOWS[0], 0, 0);
  assert.equal(fb.px[(P.y + 2) * fb.w + P.x + 2], col('#4F7368'));
});

test('the display shows active power-ups with their remaining time', () => {
  const st = createRun(1), plain = makeFb(180, 320), busy = makeFb(180, 320);
  drawHud(plain, st, font);
  st.fx.shell = true; st.fx.still = T.STILL_TICKS / 2;
  drawHud(busy, st, font);
  // below the display, between the bar of the stage (it ends at column 6) and the light of the time bonus (from column 174 on)
  const below = (fb) => fb.px.subarray((HUD_H + 2) * fb.w).reduce((n, v, p) => n + (v !== 0 && p % fb.w > 6 && p % fb.w < fb.w - 6), 0);      // the line of the display glows one row below it
  assert.equal(below(plain), 0, 'without effects nothing below the display but the two bars in the walls');
  assert.ok(below(busy) > 20);
  assert.ok(busy.px.includes(col(UI.good)), 'time bar');
});

// What drawHud paints below the bar of the display, right of the bar of the stage: the bounds and the colours.
function belowBar(fx) {
  const st = createRun(1), fb = makeFb(180, 300), bar = makeFb(180, 300);
  drawHud(bar, st, font);
  drawHud(fb, st, font, fx);
  assert.deepEqual(fb.px.subarray(0, (HUD_H + 2) * 180), bar.px.subarray(0, (HUD_H + 2) * 180), 'the display itself stays as it is');
  const out = { n: 0, x0: 180, x1: -1, y0: 300, y1: -1, colors: new Set() };
  for (let y = HUD_H + 2; y < 300; y++) for (let x = 7; x < 180 - 6; x++) {
    const c = fb.px[y * 180 + x];
    if (c === 0) continue;
    out.n++; out.colors.add(c);
    out.x0 = Math.min(out.x0, x); out.x1 = Math.max(out.x1, x); out.y0 = Math.min(out.y0, y); out.y1 = Math.max(out.y1, y);
  }
  return out;
}

test('the panel of a power-up fits below the display with every text', () => {
  const all = [
    ['SHELL', 'Blocks the next hit'], ['ATTUNEMENT', 'Light counts double'], ['STILLNESS', 'Slows time and flood'], ['VISOR', 'Shows your path'],
    ['SURGE', 'Hurls you upward'], ['HEART', 'One more heart'], ['HEART', '+500'],
  ];
  for (const [title, text] of all) {
    const p = belowBar({ card: { sign: SIGNS.shell, title, text }, cardT: T.CARD_TICKS / 2 });
    assert.ok(p.x0 >= 20 && p.x1 <= 159, `"${text}": from ${p.x0} to ${p.x1}`);
    assert.ok(p.y0 >= HUD_H + 8 && p.y1 <= HUD_H + 50, `"${text}": rows ${p.y0} to ${p.y1}`);      // with the blossom on top and the sparks in its corners
    assert.ok(Math.abs((p.x0 + p.x1 + 1) / 2 - 90) <= 1, `"${text}": centred`);
    for (const hex of [UI.bright, UI.muted, '#F5FAFD', UI.edge]) assert.ok(p.colors.has(col(hex)), `"${text}": ${hex}`);
  }
  const plain = belowBar({ card: { sign: null, title: 'HEART', text: '+500' }, cardT: T.CARD_TICKS / 2 });
  assert.ok(!plain.colors.has(col('#F5FAFD')), 'no sign, no sign colour');
});

test('the panel opens from the middle over four animation frames, without words until it is open, and closes over two', () => {
  const card = { sign: SIGNS.heart, title: 'HEART', text: 'One more heart' };
  const show = (cardT) => belowBar({ card, cardT }), words = (p) => p.colors.has(col(UI.bright)) || p.colors.has(col(UI.muted));
  const open = show(T.CARD_TICKS / 2);
  assert.ok(open.n > 1000 && words(open), `the open panel: ${open.n} pixels`);
  const widths = [0, 1, 2, 3].map((f) => show(T.CARD_TICKS - f * T.ANIM)).map((p) => { assert.ok(!words(p), 'no words while it opens'); return p.x1 - p.x0; });
  for (let i = 1; i < 4; i++) assert.ok(widths[i] > widths[i - 1], `it widens frame by frame: ${widths}`);
  assert.ok(widths[3] < open.x1 - open.x0);
  const four = show(T.CARD_TICKS - 4 * T.ANIM);
  assert.ok(words(four) && four.x1 - four.x0 === open.x1 - open.x0, 'open from the fifth frame on');
  assert.deepEqual([2 * T.ANIM + 1, 2 * T.ANIM, T.ANIM, 1].map(cardOpen), [1, 0.5, 0, 0], 'it closes over the last two frames');
  assert.ok(!words(show(T.ANIM)) && show(T.ANIM).n > 0, 'closing: a narrow panel without words');
  assert.equal(show(0).n, 0, 'and gone when its time is over');
  for (const cardT of [T.CARD_TICKS, T.ANIM]) { const p = show(cardT); assert.ok(p.y1 - p.y0 <= CARD_H + 2, 'it opens across, not downward'); }
});

test('the help window: every key a cap, the caps end at a common edge, what they do stands beside them; the keys of the menus stand below a divider', () => {
  const help = WINDOWS.at(-1), table = [...HELP, ...HELP_MENUS];
  assert.deepEqual(HELP.map(([keys]) => keys.join(' ')), ['SPACE UP TAP', 'HOLD', 'P ESC', 'R', 'T', 'M', 'F', 'H']);
  for (const [, does] of HELP) assert.match(does, /^[A-Z][a-z]+( [a-z]+)*$/);
  assert.deepEqual(HELP_MENUS.map(([keys, does]) => `${keys.join(' ')} = ${does}`), ['UP DOWN ENTER = Menu: choose', 'LEFT RIGHT = Menu: pages, sound', 'ESC = Menu: back'], 'the keys of the menus, each row saying that it speaks of menus');
  assert.deepEqual(help.keys.map((row) => row && row[0][0]), ['SPACE', 'HOLD', 'P', 'R', 'T', 'M', 'F', 'H', null, 'UP', 'LEFT', 'ESC'], 'the keys of a run, a divider, the keys of the menus');
  const ground = col('#4F7368'), slab = col(UI.face), muted = col(UI.muted);
  for (const h of [T.VIEW_MIN_H, T.VIEW_MAX_H]) {
    const fb = makeFb(T.VIEW_W, h);
    fb.px.fill(ground);
    const L = drawWindow(fb, font, help, 0, 0), bare = layoutWindow(fb, font, { ...help, keys: null });
    assert.equal(L.h - bare.h, table.length * 14 + 7 + 6, 'a row every 14 px, 7 px for the divider, and 6 px to the items');
    assert.ok(L.h <= T.VIEW_MIN_H, 'and the window fits the smallest picture');
    const gapY = L.keyY + HELP.length * 14;              // the divider: neither key nor word in its 7 px, the fine line of the groups with its diamond in the middle
    for (let y = gapY; y < gapY + 7; y++) for (let x = 0; x < fb.w; x++) assert.ok(fb.px[y * fb.w + x] !== slab && fb.px[y * fb.w + x] !== muted, `(${x}, ${y}) lies between the two groups`);
    assert.deepEqual([[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => fb.px[(gapY + 1 + dy) * fb.w + 90 + dx]), Array(5).fill(col(UI.edge)), 'the diamond of the divider');
    for (let y = 0; y < fb.h; y++) for (let x = 0; x < fb.w; x++) {
      if (x >= L.x - 4 && x < L.x + L.w + 4 && y >= L.y - 12 && y < L.y + L.h + 4) continue;      // the vine, the arch and the blossom stand on its upper edge, a small blossom on each corner
      assert.equal(fb.px[y * fb.w + x], ground, `(${x}, ${y}) lies outside the window`);
    }
    const rights = [];
    let first = fb.w, last = 0;
    table.forEach((_, i) => {
      const y0 = L.keyY + i * 14 + (i < HELP.length ? 0 : 7), caps = [], words = [];
      for (let y = y0; y < y0 + 14; y++) for (let x = 0; x < fb.w; x++) {
        const c = fb.px[y * fb.w + x];
        if (c === slab) { caps.push(x); assert.ok(y > y0 && y < y0 + 10, `row ${i}: a cap is 11 px high`); }
        if (c === muted) words.push(x);
      }
      assert.ok(caps.length > 30 && words.length > 10, `row ${i} has its keys and what they do`);
      assert.ok(Math.min(...words) > Math.max(...caps) + 8, `row ${i}: the words stand right of the keys`);
      rights.push(Math.max(...caps));
      first = Math.min(first, ...caps); last = Math.max(last, ...words);
    });
    assert.equal(new Set(rights).size, 1, 'the caps end at one edge');
    assert.ok(first - 1 >= L.x + 8 && last <= L.x + L.w - 9, `the table keeps its distance to the window: ${first} to ${last}`);
    assert.ok(Math.abs((first - 1) + last + 1 - fb.w) <= 2, 'and sits in the middle');
  }
});

test('the hint of the title: a key as a cap and a word, at the lower edge, and a tap finds it', () => {
  const ground = col('#4F7368'), title = WINDOWS[0];
  for (const h of [T.VIEW_MIN_H, T.VIEW_MAX_H]) {
    const fb = makeFb(T.VIEW_W, h);
    fb.px.fill(ground);
    const L = drawWindow(fb, font, title, 0, 0), r = L.hint;
    assert.deepEqual([r.y, r.h], [h - 17, 11], 'six pixels above the lower edge');
    assert.ok(Math.abs(2 * r.x + r.w - fb.w) <= 1, 'in the middle');
    assert.equal(fb.px[(r.y + 1) * fb.w + r.x + 1], col(UI.face), 'the key is a cap');
    let word = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (fb.px[y * fb.w + x] === col(UI.muted)) word++;
    assert.ok(word > 20, 'the word beside it, muted');
    for (let y = L.y + L.h; y < fb.h; y++) for (let x = 0; x < fb.w; x++) {
      if (y >= r.y && y < r.y + r.h && x >= r.x - 1 && x <= r.x + r.w) continue;
      assert.equal(fb.px[y * fb.w + x], ground, `(${x}, ${y}): nothing else below the menu`);
    }
    assert.ok(hitHint(L, r.x + 2, r.y + 2));
    assert.ok(hitHint(L, r.x - 10, h - 1) && hitHint(L, r.x + r.w + 10, r.y - 5), 'a generous target');
    assert.ok(!hitHint(L, r.x + 2, r.y - 20) && !hitHint(L, 4, r.y + 2));
    assert.equal(hitItem(L, r.x + 2, r.y + 2), -1, 'the hint is no item');
  }
  for (const win of WINDOWS.slice(1)) {
    const L = layoutWindow(makeFb(180, 300), font, win);
    assert.equal(L.hint, null);
    assert.ok(!hitHint(L, 90, 290), `${win.title} has no hint`);
  }
});

test('the bar of the stage: a dark track in the left wall, a light that rises in it up to the string', () => {
  const ground = col('#4F7368'), dark = col(UI.shadow), line = col(UI.dim), light = col('#ABE3D9'), tip = col('#F0F2E8'), string = col(UI.edge);
  const len = stageRoute(1), top = HUD_H + 6;              // the track runs from row HUD_H + 6 to row h - 6
  for (const h of [T.VIEW_MIN_H, T.VIEW_MAX_H]) {
    const rows = h - 5 - top;
    for (const [share, held] of [[0, false], [0.25, false], [0.5, false], [1, false], [0.9885, true]]) {
      const st = createRun(1), fb = makeFb(T.VIEW_W, h), where = `${h} px high, ${share} of the stage${held ? ', held by the string' : ''}`;
      st.maxM = Math.ceil(share * len / T.M);
      if (held) st.tether = { stage: 1, t: 0, x: 90, y: 0 };
      fb.px.fill(ground);
      drawHud(fb, st, font);
      const at = (x, y) => fb.px[y * fb.w + x];
      const n = held ? rows : Math.round(Math.min(1, st.maxM * T.M / len) * rows);
      // the height counts in whole metres, 12 px of the 2440: that is up to 2 rows of the track
      assert.ok(Math.abs(n - (held ? 1 : share) * rows) <= 2, `${where}: the light is as high as the share of the track, not ${n} rows`);
      for (let x = 1; x <= 6; x++) assert.equal(at(x, top - 2), string, `${where}: the string at the upper end`);
      for (let y = top - 1; y <= h - 5; y++) for (const x of [2, 5]) assert.equal(at(x, y), dark, `${where}: the dark ground at (${x}, ${y})`);
      for (const x of [3, 4]) for (const y of [top - 1, h - 5]) assert.equal(at(x, y), dark, `${where}: the dark ground closes the track at (${x}, ${y})`);
      for (let y = top; y <= h - 6; y++) for (const x of [3, 4]) {
        const first = h - 5 - n;                           // the uppermost row of the light
        const want = y < first ? line : y === first && n < rows ? tip : light;
        assert.equal(at(x, y), want, `${where}: the track at (${x}, ${y})`);
      }
      for (let y = HUD_H + 2; y < h; y++) for (let x = 0; x < 9; x++) {      // (the line of the display glows one row below it)
        const bar = (y === top - 2 && x >= 1 && x <= 6) || (y >= top - 1 && y <= h - 5 && x >= 2 && x <= 5);
        if (!bar) assert.equal(at(x, y), ground, `${where}: (${x}, ${y}) lies beside the bar`);
      }
    }
  }
});

test('the display holds three buttons: the pause alone at the right end, the score between it and the other two', () => {
  const face = col(UI.face), sign = col(UI.sign);
  for (const rows of Object.values(BUTTON_SIGNS)) { assert.equal(rows.length, 7); for (const r of rows) assert.match(r, /^[#.]{7}$/); }
  assert.deepEqual(Object.keys(BUTTON_SIGNS), ['title', 'restart', 'pause']);
  assert.equal(new Set(Object.values(BUTTON_SIGNS).map((r) => r.join())).size, 3, 'three different signs');
  assert.deepEqual([BUTTON_W, BUTTON_H, BUTTON_Y, HUD_H], [13, 12, 2, 16], 'caps of 13 by 12 px in a display 16 px high');
  const st = createRun(1), fb = makeFb(T.VIEW_W, 300);
  Object.assign(st, { stage: 12, maxM: 12345, score: 1842000, mult: 5, hearts: 1 });      // more than a run will ever show
  drawHud(fb, st, font);
  const at = (x, y) => fb.px[y * fb.w + x];
  for (const what of ['title', 'restart', 'pause']) {
    const x0 = fb.w + BUTTON_X[what], sx = x0 + 3, sy = BUTTON_Y + 2;      // the sign stands in the middle of the cap
    let signs = 0, faces = 0;
    for (let y = BUTTON_Y; y < BUTTON_Y + BUTTON_H; y++) for (let x = x0; x < x0 + BUTTON_W; x++) {
      if (at(x, y) === sign) { signs++; assert.equal(BUTTON_SIGNS[what][y - sy]?.[x - sx], '#', `${what}: the sign at (${x}, ${y})`); }
      else if (at(x, y) === face) faces++;
    }
    assert.equal(signs, BUTTON_SIGNS[what].join('').split('#').length - 1, `${what}: the whole sign`);
    assert.ok(faces > 60, `${what}: on a dark face (${faces} px)`);
    assert.notEqual(at(x0, BUTTON_Y), face, `${what}: a rounded corner`);
    assert.notEqual(at(x0 + 4, BUTTON_Y), face, `${what}: a rim of gold on top`);
  }
  // from left to right: hearts, multiplier, stage, height, house and arrow, score, pause; the widest each can be, at least 2 columns apart
  const W = (s) => textW(font, s), boxes = [
    ['hearts', 3, 3 + 2 * 11 + 9], ['multiplier', HUD_X.mult, HUD_X.mult + W('x5')], ['stage', HUD_X.stage, HUD_X.stage + W('S12')],
    ['height', HUD_X.height - (W('12345m') >> 1), HUD_X.height - (W('12345m') >> 1) + W('12345m')],
    ['house and arrow', fb.w + BUTTON_X.title, fb.w + BUTTON_X.restart + BUTTON_W], ['score', fb.w - HUD_X.score - W('1842000'), fb.w - HUD_X.score],
    ['pause', fb.w + BUTTON_X.pause, fb.w + BUTTON_X.pause + BUTTON_W],
  ];
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i][1] - boxes[i - 1][2] >= 1, `${boxes[i - 1][0]} and ${boxes[i][0]} keep apart: ${JSON.stringify(boxes)}`);      // the last column of a glyph's cell is empty
  assert.equal(fb.w - (fb.w + BUTTON_X.pause + BUTTON_W), 2, 'the pause ends 2 px before the edge');
  const has = (hex, x0, x1) => { for (let y = 0; y < HUD_H; y++) for (let x = x0; x < x1; x++) if (at(x, y) === col(hex)) return true; return false; };
  assert.ok(has(UI.good, HUD_X.mult, HUD_X.mult + W('x5')) && has(UI.muted, HUD_X.stage, HUD_X.stage + W('S12')) && has(UI.bright, fb.w - HUD_X.score - W('1842000'), fb.w - HUD_X.score), 'multiplier, stage and score where they belong');
});

test('the display wears gold: a dark strip, a line of gold below it with diamonds on it, larger hearts with a rim of light, a lost one an outline', () => {
  const st = createRun(1), fb = makeFb(T.VIEW_W, 300);
  st.hearts = 2;
  drawHud(fb, st, font);
  const at = (x, y) => fb.px[y * fb.w + x];
  assert.equal(at(1, 1), col(UI.panel), 'the strip');
  assert.equal(at(90, HUD_H), col(UI.line), 'the line below it');
  let diamonds = 0;
  for (let x = 0; x < fb.w; x++) if (at(x, HUD_H) === col(UI.edge)) diamonds++;
  assert.ok(diamonds >= 15, `diamonds on the line: ${diamonds} px`);
  const inHeart = (i, c) => { let n = 0; for (let y = 4; y < 12; y++) for (let x = 3 + 11 * i; x < 12 + 11 * i; x++) if (at(x, y) === col(c)) n++; return n; };
  for (const i of [0, 1]) assert.ok(inHeart(i, UI.heart) > 10 && inHeart(i, UI.heartRim) > 15, `heart ${i}: red inside, a rim of light (${inHeart(i, UI.heart)}, ${inHeart(i, UI.heartRim)})`);
  assert.ok(inHeart(2, UI.heart) === 0 && inHeart(2, UI.dim) > 15, 'the lost heart: only its outline, in the dark');
});

test('windows wear gold: a double line, ornaments above a tall one and sparks on a small one, a lantern behind the chosen item; their light moves with the frame, their words do not', () => {
  const ground = col('#4F7368'), draw = (win, frame, sel = 0) => { const fb = makeFb(180, 320); fb.px.fill(ground); return { fb, L: drawWindow(fb, font, win, sel, frame) }; };
  const pause = WINDOWS[1], { fb, L } = draw(pause, 0);
  const at = (x, y) => fb.px[y * fb.w + x];
  assert.equal(at(L.x + 30, L.y), col(UI.edge), 'a line of gold');
  const lum = (c) => (c & 255) + ((c >>> 8) & 255) + ((c >>> 16) & 255);
  const mid = L.x + (L.w >> 1), low = L.y + L.h - 1;
  assert.ok(lum(at(mid, low - 2)) > lum(at(mid, low - 1)) + 60, 'a deeper line of gold 2 px inside it');
  let above = 0;
  for (let y = L.y - 12; y < L.y; y++) for (let x = L.x; x < L.x + L.w; x++) if (at(x, y) !== ground) above++;
  assert.ok(above > 60, `a vine, an arch and a blossom stand on its upper edge (${above} px)`);
  const r = L.items[0], none = draw(pause, 0, -1).fb;
  let lantern = 0;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const i = y * 180 + x; if (fb.px[i] !== none.px[i] && fb.px[i] !== col(UI.bright)) lantern++; }
  assert.ok(lantern > 200, `a warm light behind the chosen item (${lantern} px)`);
  const other = draw(pause, 7).fb, words = (f) => f.px.map((c) => (c === col(UI.bright) || c === col(UI.muted) ? c : 0));
  assert.notDeepEqual([...other.px], [...fb.px], 'another frame, another light');
  assert.deepEqual([...words(other)], [...words(fb)], 'the words stand still');
  const small = draw({ title: 'RESTART?', lines: [], items: ['RESTART', 'RESUME'] }, 0);
  assert.ok(small.L.h <= 60);
  let top = 0;
  for (let y = small.L.y - 12; y < small.L.y - 3; y++) for (let x = 0; x < 180; x++) if (small.fb.px[y * 180 + x] !== ground) top++;
  assert.ok(top > 0 && top < 40, `a small window has only a small blossom on top (${top} px)`);
});

test('a tap finds the three buttons generously and nothing beside them, not the score', () => {
  const fb = makeFb(T.VIEW_W, 300);
  const taps = [
    [106, 6, 'title'], [121, 6, 'restart'], [172, 6, 'pause'],                      // on the caps
    [98, 0, 'title'], [113, 22, 'title'], [114, 0, 'restart'], [129, 22, 'restart'],   // the corners of the targets
    [163, 0, 'pause'], [179, 22, 'pause'],
    [97, 6, ''], [130, 6, ''], [150, 6, ''], [162, 6, ''],                            // beside them, and the score
    [106, 23, ''], [121, 23, ''], [172, 23, ''], [90, 6, ''], [180, 6, ''], [172, -1, ''],
  ];
  for (const [x, y, what] of taps) assert.equal(hitButton(fb, x, y), what, `a tap at (${x}, ${y})`);
});

test('the signs of the active power-ups stand beside the bar of the stage', () => {
  const st = createRun(1), fb = makeFb(T.VIEW_W, 300), sign = col('#D6EDF5');
  st.fx.shell = true; st.fx.visor = T.VISOR_TICKS;
  drawHud(fb, st, font);
  const xs = [];
  fb.px.forEach((c, p) => { if (c === sign && p % fb.w < fb.w - 6) xs.push(p % fb.w); });      // not the light of the time bonus, which has their colour
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [13, 27], 'two signs, 10 px apart, from column 13 on');
  for (let y = HUD_H + 2; y < fb.h; y++) for (let x = 7; x < 13; x++) assert.equal(fb.px[y * fb.w + x], 0, `(${x}, ${y}): nothing between the bar and the signs`);
});

test('the credits say what the licences ask for: the makers, the licence and its full address, the source, the changes, SEEKER Audio', () => {
  const all = CREDITS.join(' ');
  assert.match(all, /Includes or adapts assets from The Seeker by The Seeker contributors, licensed CC BY 4\.0:/);
  assert.match(all, /Changes were made where applicable\./);
  assert.match(all, /fan-made game .* not an official release/);
  assert.match(all, /PixelFont2 from The Seeker, under the SIL Open Font License 1\.1/);
  assert.match(all, /Music made with SEEKER Audio, licensed MIT or Apache-2\.0:/);
  const licence = CREDITS.indexOf('*https://creativecommons.org/licenses/by/4.0/'), source = CREDITS.indexOf('*https://github.com/TheSeekerGame/the-seeker');
  const audio = CREDITS.indexOf('*https://github.com/TheSeekerGame/seeker-audio');
  assert.ok(licence > 0 && /licensed CC BY 4\.0:$/.test(CREDITS[licence - 1]), 'the address of the licence follows its name');
  assert.ok(source > licence && CREDITS[source - 1] === 'Original project:', 'the address of the original project');
  assert.ok(audio > source && /SEEKER Audio/.test(CREDITS[audio - 1]), 'the address of SEEKER Audio');
  assert.deepEqual(CREDITS.filter((l) => l.startsWith('*')), [CREDITS[licence], CREDITS[source], CREDITS[audio]], 'three addresses, all full');
  const good = col(UI.good), muted = col(UI.muted);
  for (const h of [T.VIEW_MIN_H, T.VIEW_MAX_H]) {
    const fb = makeFb(T.VIEW_W, h), lines = CREDITS.flatMap((p) => wrap(font, p, fb.w - 36));
    assert.equal(lines.length, 21, 'four groups with an empty line between them');
    const parts = lines.filter((l) => l.startsWith('*')).map((l) => l.slice(1));
    assert.equal(parts.length, 6, 'each address breaks once');
    assert.equal(parts.join(''), [licence, source, audio].map((i) => CREDITS[i].slice(1)).join(''), 'the addresses whole, in their order');
    for (const part of parts) assert.ok(textW(font, part) <= fb.w - 36, `${part} fits on its line`);
    const L = drawWindow(fb, font, { title: 'CREDITS', lines, items: ['BACK'] }, 0, 0);
    lines.forEach((line, i) => {
      let marked = 0, plain = 0;
      for (let y = L.lineY + i * 11; y < L.lineY + (i + 1) * 11; y++) for (let x = L.x + 1; x < L.x + L.w - 1; x++) {
        if (fb.px[y * fb.w + x] === good) marked++;
        if (fb.px[y * fb.w + x] === muted) plain++;
      }
      if (line.startsWith('*')) assert.ok(marked > 40 && plain === 0, `"${line}" stands out as an address`);
      else if (line) assert.ok(plain > 20 && marked === 0, `"${line}" is plain text`);
      else assert.equal(marked + plain, 0, `line ${i} is empty`);
    });
  }
});

test('a step of music or sound is a word and four rising bars, as many lit as the step counts', () => {
  const lit = col(UI.good), muted = col(UI.muted), dark = col(UI.dim), bright = col(UI.bright);
  for (const sel of [0, 1]) for (const n of [0, 1, 2, 3, 4]) {
    const fb = makeFb(180, 300), win = { title: 'SETTINGS', lines: [], items: [`MUSIC#${n}`, 'BACK'] };
    const L = drawWindow(fb, font, win, sel, 0), r = L.items[0], on = sel === 0 ? lit : muted;
    const cols = (c) => { const xs = new Set(); for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (fb.px[y * fb.w + x] === c) xs.add(x); return [...xs].sort((a, b) => a - b); };
    const bars = [...cols(on).filter((x) => x > (fb.w >> 1)), ...cols(dark).filter((x) => x > r.x + 1 && x < r.x + r.w - 1)].sort((a, b) => a - b);
    assert.equal(bars.length, 16, `step ${n}: four bars of 4 columns`);
    const litCols = cols(on).filter((x) => bars.includes(x));
    assert.equal(litCols.length, 4 * n, `step ${n}: ${n} lit`);
    if (n) assert.deepEqual(litCols, bars.slice(0, 4 * n), 'lit from the left, the lowest first');
    for (let k = 0; k < 3; k++) assert.equal(bars[4 * k + 4] - bars[4 * k + 3], 3, 'two empty columns between two bars');
    const rows = (x) => { const ys = []; for (let y = r.y; y < r.y + r.h; y++) if ([on, dark].includes(fb.px[y * fb.w + x])) ys.push(y); return ys; };
    for (let k = 0; k < 4; k++) {
      const ys = rows(bars[4 * k]);
      assert.equal(ys.length, 3 + 2 * k, `bar ${k} is ${3 + 2 * k} px high: they rise`);
      assert.equal(ys.at(-1), r.y + 8, `bar ${k} stands on the line of the letters`);
    }
    const word = cols(sel === 0 ? bright : muted).filter((x) => x < bars[0]);
    assert.ok(word.length > 15, 'the word stands left of the bars');
    const left = word[0] - r.x, right = r.x + r.w - 1 - bars.at(-1);
    assert.ok(Math.abs(left - right) <= 1, `word and bars together in the middle (${left}, ${right})`);
    assert.ok(!cols(sel === 0 ? bright : muted).some((x) => x > bars[0] && !bars.includes(x)), 'no number, no sign beside them');
  }
});

test('the time bonus is a light in the right cave wall: whole at first, sinking with the time, pale when nearly gone', () => {
  const light = col('#D6EDF5'), pale = col('#8A919E'), track = col(UI.dim);
  const column = (share, h = 300) => {
    const st = createRun(1), fb = makeFb(T.VIEW_W, h);
    st.stageT = (1 - share) * stageRoute(1) / T.BONUS_PACE * T.TPS;
    drawHud(fb, st, font);
    const xs = new Set(), count = (c) => { let n = 0; for (let y = HUD_H + 1; y < h; y++) for (let x = fb.w - 6; x < fb.w; x++) if (fb.px[y * fb.w + x] === c) { n++; xs.add(x); } return n; };
    return { lit: count(light), dim: count(pale), rest: count(track), xs };
  };
  const whole = column(1), half = column(0.5), low = column(0.1), none = column(0);
  assert.ok(whole.lit > 500 && whole.rest === 0, `whole: the track is all light (${whole.lit} px)`);
  assert.deepEqual([...whole.xs].sort(), [T.VIEW_W - 5, T.VIEW_W - 4], 'two columns wide, 4 px from the edge: the mirror of the bar of the stage');
  assert.ok(Math.abs(half.lit - whole.lit / 2) <= 4 && half.rest > 0, `half: ${half.lit} of ${whole.lit} px`);
  assert.ok(low.lit === 0 && low.dim > 0, 'below a fifth it pales');
  assert.deepEqual([none.lit, none.dim], [0, 0]);
  assert.ok(column(1, 400).lit > whole.lit, 'in a taller picture it is longer');
});

test('the tally of a stage fits its panel, also with a long time and large numbers', () => {
  for (const [title, text] of [['STAGE 2', '0:41  +3500  UNHURT +500'], ['STAGE 99', '12:34  +124500  UNHURT +49500']]) {
    const p = belowBar({ card: { sign: null, title, text }, cardT: T.CARD_TICKS / 2 });
    assert.ok(p.x0 >= 7 && p.x1 < 180 - 6, `${text}: from column ${p.x0} to ${p.x1}, between the two bars`);
  }
});

test('in the practice shaft one cap SKIP stands where house and arrow are, and a tap there means it; the pause stays', () => {
  const st = createRun(1), plain = makeFb(180, 320), skip = makeFb(180, 320), face = col(UI.face), sign = col(UI.sign);
  drawHud(plain, st, font);
  drawHud(skip, st, font, null, true);
  const w = textW(font, 'SKIP') + 6, x0 = 180 + BUTTON_X.restart + BUTTON_W - w, from = 180 + BUTTON_X.title, to = 180 + BUTTON_X.restart + BUTTON_W;
  let letters = 0;
  for (let y = 0; y < HUD_H; y++) for (let x = 0; x < 180; x++) {
    const i = y * 180 + x;
    if (x < from || x >= to) assert.equal(skip.px[i], plain.px[i], `(${x}, ${y}): the rest of the display is as it was, the pause too`);
    else if (x >= x0 && skip.px[i] === sign) letters++;
    else if (x < x0) assert.notEqual(skip.px[i], face, 'nothing is left of house and arrow');
  }
  assert.ok(letters > 20, 'the word in the light of the keys');
  assert.equal(skip.px[(BUTTON_Y + 1) * 180 + x0 + 1], face);
  assert.ok(x0 >= from, 'inside the targets of house and arrow');
  for (const x of [x0, x0 + w - 1]) assert.ok(['title', 'restart'].includes(hitButton(skip, x, 6)), 'a tap on the cap is a tap on house or arrow');
});

test('the display of a sprint: the time where the score stands, a clock and the seconds of the hits where the hearts are, no multiplier, no time bonus, the bar over both stages', () => {
  const st = createRun(1, { sprint: true }), fb = makeFb(T.VIEW_W, 300), run = makeFb(T.VIEW_W, 300);
  st.sprint.ticks = 9055;
  drawHud(fb, st, font);
  drawHud(run, createRun(1), font);
  const t = '1:34.3', bright = col(UI.bright);
  const probe = makeFb(T.VIEW_W, 300);
  text(probe, font, t, fb.w - HUD_X.score - textW(font, t), HUD_Y, bright);
  for (let i = 0; i < probe.px.length; i++) if (probe.px[i] === bright) assert.equal(fb.px[i], bright, `the time at ${i % fb.w}/${Math.floor(i / fb.w)}`);
  const area = (f, x0, x1, c) => { let n = 0; for (let y = 0; y < HUD_H; y++) for (let x = x0; x < x1; x++) if (f.px[y * f.w + x] === col(c)) n++; return n; };
  assert.ok(area(run, 0, 34, UI.heart) > 20 && area(fb, 0, 48, UI.heart) === 0, 'no hearts');
  assert.equal(area(fb, 30, 52, UI.good) + area(fb, 30, 52, UI.muted), 0, 'no multiplier');
  assert.ok(area(fb, 0, 10, UI.dim) > 8, 'a dark clock: no hits yet');
  st.sprint.hits = 2;
  const hit = makeFb(T.VIEW_W, 300);
  drawHud(hit, st, font);
  assert.ok(area(hit, 0, 10, '#E06A78') > 8, 'the clock turns red');
  const red = makeFb(T.VIEW_W, 300);
  text(red, font, '+6s', 13, HUD_Y, col('#E06A78'));
  for (let i = 0; i < red.px.length; i++) if (red.px[i] === col('#E06A78')) assert.equal(hit.px[i], col('#E06A78'), 'the seconds of the hits');
  const wall = (f) => { let n = 0; for (let y = HUD_H + 6; y < f.h - 5; y++) if (f.px[y * f.w + f.w - 5] !== 0) n++; return n; };
  assert.ok(wall(run) > 100 && wall(fb) === 0, 'no light of a time bonus in the right wall');
  // the bar in the left wall: half full at the first string, full at the second
  const lit = (f) => { let n = 0; for (let y = HUD_H + 6; y < f.h - 5; y++) if (f.px[y * f.w + 3] === col('#ABE3D9') || f.px[y * f.w + 3] === col('#F0F2E8')) n++; return n; };
  const half = createRun(1, { sprint: true });
  half.stage = 2; half.maxM = Math.ceil(stageBase(2) / T.M);
  const hb = makeFb(T.VIEW_W, 300);
  drawHud(hb, half, font);
  near(lit(hb), (hb.h - 5 - HUD_H - 6) / 2, 2);
});

// ---- the foot of a window and the groups of its items ----

test('a window with neither foot nor groups is laid out as ever: its items one below the other, 14 px apart, no divider', () => {
  const fb = makeFb(180, 300), win = { title: 'PAUSED', lines: [], items: ['RESUME', 'RESTART', 'OPTIONS / EXTRAS', 'HOME'] }, L = layoutWindow(fb, font, win);
  assert.deepEqual([L.x, L.w, L.h], [8, 164, 8 + 14 + 4 * 14 + 6], 'the padding, the title, four items, the padding below');
  assert.equal(L.y, (300 - L.h) >> 1, 'in the middle of the picture');
  assert.deepEqual(L.items, [0, 1, 2, 3].map((i) => ({ x: 20, y: L.y + 22 + i * 14, w: 140, h: 12 })), 'every item as wide as the window allows, none marked as a way out');
  assert.deepEqual(L.marks, []);
  assert.deepEqual(layoutWindow(fb, font, { ...win, foot: 0, gaps: [] }), L, 'a foot of nothing and no groups change nothing');
});

test('the foot of a window: its last two items stand side by side in one row below the others, set apart by a divider, and the window is 7 px shorter than with them stacked', () => {
  const fb = makeFb(180, 300), win = { title: 'kinetic bounce CODEX', lines: ['RUNS 0   CLIMBED 0 m'], items: ['FOUND', 'MILESTONES', 'TOP 10', 'BACK', 'HOME'] };
  const stacked = layoutWindow(fb, font, win), L = layoutWindow(fb, font, { ...win, foot: 2 });
  const [found, marks, top, back, home] = L.items;
  assert.equal(L.h, stacked.h - 14 + 7, 'one row of items less, and the room above the foot more');
  [found, marks, top].forEach((r, i) => assert.deepEqual([r.x, r.y - L.y, r.w, r.h, r.foot], [20, stacked.items[i].y - stacked.y, 140, 12, undefined], 'the items above the foot stand where they stood'));
  assert.equal(back.y, home.y, 'BACK and HOME share a row');
  assert.equal(back.y, top.y + 14 + 7, 'one row below the last item, and 7 px further down');
  assert.deepEqual([back.x, back.w, home.x, home.w], [20, 70, 90, 70], 'each has half of the width, BACK left of HOME');
  assert.deepEqual([back.h, home.h, back.foot, home.foot], [12, 12, true, true]);
  assert.equal(L.y + L.h, back.y + 14 + 6, 'the window ends below that row as it ends below any last item');
  assert.deepEqual(L.marks, [back.y - 5], 'a divider between the items and the foot');
  assert.deepEqual([L.titleY - L.y, L.lineY - L.y], [stacked.titleY - stacked.y, stacked.lineY - stacked.y], 'nothing above the items moves');
  // one way out alone (under a paused run): the whole row is its own
  const one = layoutWindow(fb, font, { ...win, items: win.items.slice(0, 4), foot: 1 }), plain = layoutWindow(fb, font, { ...win, items: win.items.slice(0, 4) });
  assert.deepEqual([one.items[3].x, one.items[3].w, one.items[3].y - one.items[2].y, one.h], [20, 140, 14 + 7, plain.h + 7]);
  // a window that is all foot has no divider: there is nothing to set it apart from
  const bare = layoutWindow(fb, font, { title: 'FOUND', lines: ['ROCKS'], items: ['BACK', 'HOME'], foot: 2 });
  assert.deepEqual([bare.marks, bare.items[0].y, bare.items[1].y - bare.items[0].y], [[], bare.lineY + 11 + 4 + 7, 0], 'but the room above the row stays');
});

test('a tap tells the ways out at the foot apart by where it lands in their row', () => {
  const fb = makeFb(180, 300), L = layoutWindow(fb, font, { title: 'TOP 10', lines: [], items: ['NEXT: ALL TIME', 'BACK', 'HOME'], foot: 2 }), [next, back, home] = L.items;
  assert.deepEqual([hitItem(L, back.x + 2, back.y + 2), hitItem(L, home.x + 2, home.y + 2)], [1, 2]);
  assert.deepEqual([hitItem(L, back.x, back.y), hitItem(L, back.x + back.w - 1, back.y), hitItem(L, home.x, back.y), hitItem(L, home.x + home.w - 1, back.y)], [1, 1, 2, 2], 'the row is cut in the middle, without a gap between the two');
  assert.deepEqual([hitItem(L, back.x - 1, back.y), hitItem(L, home.x + home.w, back.y)], [-1, -1], 'beside the two there is nothing');
  assert.deepEqual([hitItem(L, back.x + 5, back.y + back.h + 4), hitItem(L, home.x + 5, home.y + home.h + 4)], [1, 2], 'both reach 4 px further down, like any last item');
  assert.deepEqual([hitItem(L, back.x + 5, back.y + back.h + 5), hitItem(L, home.x + 5, home.y - 2)], [-1, -1], 'and no further, nor up into the divider');
  assert.equal(hitItem(L, L.x, next.y), 0, 'the item above them is still met from edge to edge of the window');
});

test('the ways out are written in the gold of the frame, each in the middle of its part; the chosen one is bright like any chosen item', () => {
  const win = { title: 'FOUND', lines: ['ROCKS'], items: ['FOUND', 'BACK', 'HOME'], foot: 2 }, line = col(UI.line), muted = col(UI.muted), bright = col(UI.bright);
  const inks = (sel, r) => { const fb = makeFb(180, 300); drawWindow(fb, font, win, sel, 0); const n = { line: 0, muted: 0, bright: 0 }; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x + 16; x < r.x + r.w - 16; x++) { const v = fb.px[y * fb.w + x]; if (v === line) n.line++; else if (v === muted) n.muted++; else if (v === bright) n.bright++; } return n; };
  const L = layoutWindow(makeFb(180, 300), font, win), [found, back, home] = L.items;
  const quiet = inks(0, back), other = inks(0, home), above = inks(1, found), chosen = inks(1, back);
  assert.ok(quiet.line > 20 && quiet.muted === 0 && quiet.bright === 0, 'BACK, not chosen: the ink of the frame');
  assert.ok(other.line > 20 && other.muted === 0 && other.bright === 0, 'HOME as well');
  assert.ok(above.muted > 20 && above.line === 0, 'an item above the foot, not chosen, is muted as ever');
  assert.ok(chosen.bright > 20 && chosen.line === 0, 'BACK chosen: bright');
  const fb = makeFb(180, 300);
  drawWindow(fb, font, win, 0, 0);
  const span = (r) => { let a = fb.w, b = -1; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (fb.px[y * fb.w + x] === line) { a = Math.min(a, x); b = Math.max(b, x); } return [a, b]; };
  for (const [r, word] of [[back, 'BACK'], [home, 'HOME']]) {
    const [a, b] = span(r), mid = r.x + r.w / 2;
    assert.ok(Math.abs((a + b + 1) / 2 - mid) <= 1.5, `${word} stands in the middle of its part`);
    assert.ok(b - a + 1 <= textW(font, word), 'and is no wider than its letters');
  }
});

test('groups of items: before each a little room and a divider, and nothing else moves', () => {
  const fb = makeFb(180, 300), win = { title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC#4', 'SOUND#4', 'NAME: - - -', 'TOP 10 AUTO ON', 'FEEDBACK', 'PRIVACY'] };
  const plain = layoutWindow(fb, font, win), L = layoutWindow(fb, font, { ...win, gaps: [2, 4] });
  const down = L.items.map((r, i) => (r.y - L.y) - (plain.items[i].y - plain.y));
  assert.deepEqual(down, [0, 0, 7, 7, 14, 14], 'the items after a gap stand 7 px lower, after two 14');
  L.items.forEach((r, i) => assert.deepEqual([r.x, r.w, r.h], [plain.items[i].x, plain.items[i].w, plain.items[i].h]));
  assert.equal(L.h, plain.h + 14, 'the window grows by the two gaps');
  assert.deepEqual(L.marks, [L.items[2].y - 5, L.items[4].y - 5], 'a divider in each gap, 5 px above the item that begins the group');
  assert.deepEqual([L.titleY - L.y, L.lineY - L.y, L.x, L.w], [plain.titleY - plain.y, plain.lineY - plain.y, plain.x, plain.w]);
  // the divider is drawn: a diamond of the frame's gold in the middle of the picture
  const pic = makeFb(180, 300);
  drawWindow(pic, font, { ...win, gaps: [2, 4] }, 0, 0);
  for (const my of L.marks) assert.deepEqual([[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => pic.px[(my + dy) * pic.w + 90 + dx]), Array(5).fill(col(UI.edge)));
  // groups and a foot together, as the options have them
  const both = layoutWindow(fb, font, { ...win, items: [...win.items, 'BACK', 'HOME'], gaps: [2, 4], foot: 2 });
  assert.deepEqual(both.items.slice(0, 6).map((r) => r.y - both.y), L.items.map((r) => r.y - L.y), 'a foot moves no item above it');
  assert.deepEqual(both.marks, [both.items[2].y - 5, both.items[4].y - 5, both.items[6].y - 5], 'three dividers: two between the groups, one above the foot');
  assert.equal(both.h, L.h + 7 + 14);
});

test('the vault of the codex: three niches, a ring with the sign of a run, the seeker at twice his size, three rocks; the numbers under them; a window with it is so much taller', () => {
  const fb = makeFb(180, 300), mark = col('#12FE34'), figure = { w: 3, h: 2, px: Uint32Array.from([mark, 0, mark, mark, mark, mark]) };
  drawHall(fb, font, 40, { runs: 37, climbed: 12480, chain: 23, figure }, 0);
  const at = (x, y) => fb.px[y * fb.w + x], floor = 40 + 46 - 9;      // where the pieces stand: the top of the plinths
  assert.ok([col(UI.bright), col(UI.good)].includes(at(40, floor - 13)), 'the sign of a run in the middle of the left niche');
  assert.equal(at(40 - 10, floor - 13) !== at(40 - 14, floor - 13), true, 'and a ring around it');
  // the figure: every pixel of it twice as wide and twice as high, standing on the plinth of the middle niche
  const x0 = 90 - 3, y0 = floor - 4 + 3;
  assert.deepEqual([at(x0, y0), at(x0 + 1, y0 + 1), at(x0 + 2, y0) === mark, at(x0 + 4, y0), at(x0 + 5, y0 + 3)], [mark, mark, false, mark, mark]);
  const bare = makeFb(180, 300);
  drawHall(bare, font, 40, { runs: 37, climbed: 12480, chain: 23 }, 0);
  assert.notEqual(bare.px[y0 * bare.w + x0], mark, 'without a figure his niche stands empty');
  let rocks = 0;
  for (let y = 40; y < floor; y++) for (let x = 140 - 20; x < 140 + 20; x++) if (at(x, y) !== bare.px[y * bare.w + x]) rocks++;
  assert.equal(rocks, 0, 'the right niche is the same with or without him');
  // the numbers, each in the middle under its niche
  const reads = (str, cx, y, hex) => { const probe = makeFb(180, 300); text(probe, font, str, cx - (textW(font, str) >> 1), y, col(hex)); for (let i = 0; i < probe.px.length; i++) if (probe.px[i] === col(hex) && fb.px[i] !== col(hex)) return false; return true; };
  assert.ok(reads('37', 40, 92, UI.good) && reads('12480 m', 90, 92, UI.good) && reads('23', 140, 92, UI.good), 'the numbers in gold');
  assert.ok(reads('RUNS', 40, 103, UI.muted) && reads('CLIMBED', 90, 103, UI.muted) && reads('CHAIN', 140, 103, UI.muted), 'and what they count below them');
  const win = { title: 'X', lines: [], items: ['A', 'BACK'] };
  assert.equal(layoutWindow(fb, font, { ...win, hall: {} }).h, layoutWindow(fb, font, win).h + HALL_H + 6);
});

// ---- what the flow tests cannot see, because they draw a window with the same code ----

test('the vault has room for its two lines, and the window draws it: nothing of it reaches below the room kept for it, the rocks hang in the third niche', () => {
  const fb = makeFb(180, 300), hall = { runs: 37, climbed: 12480, chain: 23 };
  drawHall(fb, font, 40, hall, 0);
  let low = 0;
  for (let i = 0; i < fb.px.length; i++) if (fb.px[i]) low = Math.floor(i / fb.w);
  assert.ok(low < 40 + HALL_H, `the vault ends inside its ${HALL_H} px (its lowest pixel is ${low - 40} px below its top)`);
  assert.ok(low >= 40 + HALL_H - 6, 'and leaves no more than a little room below the words');
  // three rocks of the shaft on the thread in the right niche: their bodies in the grey-green of the rock
  const body = mix(col('#6F8F86'), col('#000000'), 0.1);
  let rock = 0, elsewhere = 0;
  for (let y = 40; y < 40 + 46; y++) for (let x = 0; x < fb.w; x++) if (fb.px[y * fb.w + x] === body) { if (x >= 140 - 20 && x < 140 + 20) rock++; else elsewhere++; }
  assert.ok(rock >= 75 && elsewhere === 0, `three rocks in the third niche and nowhere else (${rock} pixels of rock there, ${elsewhere} elsewhere)`);
  // the window: the vault below its title, the lines below the vault
  const win = { title: 'kinetic bounce CODEX', hall, lines: ['TODAY 23450  388 m'], items: ['FOUND  (0/36)', 'BACK'] }, pic = makeFb(180, 300), L = drawWindow(pic, font, win, 0, 0);
  const reads = (str, cx, y, hex) => { const probe = makeFb(180, 300); text(probe, font, str, cx - (textW(font, str) >> 1), y, col(hex)); let n = 0; for (let i = 0; i < probe.px.length; i++) if (probe.px[i] === col(hex)) { if (pic.px[i] !== col(hex)) return false; n++; } return n > 0; };
  assert.ok(reads('37', 40, L.hallY + 46 + 6, UI.good) && reads('CLIMBED', 90, L.hallY + 46 + 17, UI.muted), 'the window shows the vault where its layout keeps the room');
  assert.equal(L.lineY, L.hallY + HALL_H + 2, 'and its lines begin below it');
  const bare = makeFb(180, 300);
  drawWindow(bare, font, { ...win, hall: undefined }, 0, 0);
  assert.ok(!bare.px.includes(body), 'a window without a vault has no rocks');
});

test('a window with pages has a small arrow at each side of its title, pointing outward; a tap at an end of the title\'s row turns that way, and nowhere else', () => {
  const fb = makeFb(180, 300), win = { title: 'FOUND', pages: true, lines: ['ROCKS', '- - -', '- - -', '- - -', '- - -', '- - -', '- - -', '- - -'], items: ['NEXT: CREATURES', 'BACK', 'HOME'], foot: 2 };
  const L = drawWindow(fb, font, win, 0, 0), [left, right] = L.arrows, line = col(UI.line), at = (x, y) => fb.px[y * fb.w + x];
  assert.deepEqual([L.arrows.length, left.d, right.d], [2, -1, 1]);
  assert.ok(left.x < 30 && right.x > 150 && left.y === L.titleY + 2 && right.y === left.y, 'one at each end of the row of the title');
  // each a triangle 3 wide and 5 high: its tip (one pixel) at the outer side, its base (five) at the inner
  const column = (x) => [0, 1, 2, 3, 4].filter((j) => at(x, left.y + j) === line).length;
  assert.deepEqual([column(left.x), column(left.x + 1), column(left.x + 2)], [1, 3, 5], 'the left one points left');
  assert.deepEqual([column(right.x), column(right.x + 1), column(right.x + 2)], [5, 3, 1], 'the right one points right');
  // a tap: the whole end of the row is the arrow's
  assert.deepEqual([hitArrow(L, left.x + 1, left.y + 2), hitArrow(L, right.x + 1, right.y + 2)], [-1, 1], 'on the left arrow back, on the right one forward');
  assert.deepEqual([hitArrow(L, L.x, left.y), hitArrow(L, L.x + L.w - 1, left.y)], [-1, 1], 'out to the edges of the window');
  assert.deepEqual([hitArrow(L, left.x + 3 + 13, left.y), hitArrow(L, left.x + 3 + 14, left.y), hitArrow(L, right.x - 14, left.y), hitArrow(L, right.x - 15, left.y), hitArrow(L, 90, left.y)], [-1, 0, 1, 0, 0], '14 px inward and no further: the title itself turns nothing');
  assert.deepEqual([hitArrow(L, left.x, left.y - 6), hitArrow(L, left.x, left.y - 7), hitArrow(L, right.x, right.y + 5 + 5), hitArrow(L, right.x, right.y + 5 + 6)], [-1, 0, 1, 0], '6 px above and below the arrow and no further');
  assert.deepEqual([hitArrow(L, L.x, L.lineY + 3 * 11), hitArrow(L, L.x + L.w - 1, L.lineY + 7 * 11), hitArrow(L, L.x, L.items[0].y)], [0, 0, 0], 'the edge of the lines and items far below the title turns nothing');
  // a window without pages has none: nothing is drawn beside its title, and no tap turns anything
  for (const plain of [{ ...win, pages: false }, { title: 'PAUSED', lines: [], items: ['RESUME', 'HOME'] }, { ...win, title: '' }]) {
    const pic = makeFb(180, 300), P = drawWindow(pic, font, plain, 0, 0);
    assert.deepEqual(P.arrows, [], `"${plain.title}": no arrows`);
    assert.deepEqual([hitArrow(P, left.x + 1, P.titleY + 4), hitArrow(P, right.x + 1, P.titleY + 4)], [0, 0]);
    if (!plain.title) continue;
    let drawn = 0;
    for (const a of [left, right]) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (pic.px[(P.titleY + 2 + j) * pic.w + a.x + i] === line) drawn++;
    assert.equal(drawn, 0, `"${plain.title}": nothing drawn where arrows would stand`);
  }
});

test('help and credits name things as the game does: T and the house lead HOME, and the second page of the credits has the address of Low Pass and of the code that signs', () => {
  const does = (table, key) => table.find(([keys]) => keys.includes(key))[1];
  assert.equal(does(HELP, 'T'), 'Home', 'no window names a title: the way there is called HOME everywhere');
  assert.equal(does(HELP_TOUCH, '@title'), 'Pause and home');
  for (const [, what] of [...HELP, ...HELP_TOUCH]) assert.doesNotMatch(what, /title/i, `"${what}"`);
  const low = CREDITS_MORE.indexOf('*https://theseekergame.github.io/community-games/lowpass/'), sign = CREDITS_MORE.indexOf('*https://github.com/paulmillr/noble-secp256k1');
  assert.ok(low > 0 && /Low Pass/.test(CREDITS_MORE[low - 1]) && /licensed MIT or Apache-2\.0:$/.test(CREDITS_MORE[low - 1]), 'the address of Low Pass follows what is said of it');
  assert.ok(sign > low && /noble-secp256k1 by Paul Miller, licensed MIT:$/.test(CREDITS_MORE[sign - 1]), 'the address of the code that signs');
  assert.deepEqual(CREDITS_MORE.filter((l) => l.startsWith('*')), [CREDITS_MORE[low], CREDITS_MORE[sign]], 'two addresses, both full');
});

// What a goal counts must stand in its name: nothing else in the game says it. And a name must
// leave its row room for any value and for the lights of its steps.
test('the names of the milestones: each says what it counts, and fits its row with any value and the panel of a run', () => {
  assert.deepEqual(GOALS.map((g) => g.name), ['STAGE REACHED', 'CHAIN', 'METRES IN A RUN', 'POINTS IN A RUN', 'DEAD CENTRE IN A RUN', 'WIND-UPS IN A RUN', 'STAGES UNHURT', 'TIME BONUS HALF KEPT', 'RUNS', 'METRES IN ALL', 'DEAD CENTRE IN ALL', 'POINTS IN ALL',
    'DAILY SHAFTS', 'SPRINTS', 'SPRINT MEDAL', 'EMBER BOMBS ESCAPED', 'WINGED ROCKS RIDDEN', 'FAR POWER-UPS TAKEN', 'SHAFTS OF LIGHT', 'CREATURES MET', 'CREATURES PASSED', 'FOG ESCAPED', 'JELLY BOUNCES', 'RANK OF ALL CREATURES']);
  const fb = makeFb(T.VIEW_W, T.VIEW_MIN_H), L = layoutWindow(fb, font, { title: 'MILESTONES', lines: ['THE CLIMB'], rows: Array(12).fill(null), items: ['BACK'] });
  for (const g of GOALS) {
    const lights = L.x + L.w - 10 - g.steps.length * 6 + 2;      // where the first of its lights begins
    const says = g.words ? ['NONE YET', ...g.words] : g.steps.map((s) => `${short(s - 1)} OF ${short(s)}`);
    for (const word of says) { const w = textW(font, `${g.name}  ${word}`); assert.ok(L.x + 10 + w + 6 <= lights, `"${g.name}  ${word}" is ${w} px wide and comes too near its lights`); }
    for (const word of g.words || g.steps.map(short)) assert.ok(cardBox(fb, font, { title: 'MILESTONE', text: `${g.name} ${word}` }).w <= fb.w - 16, `the panel of "${g.name} ${word}" fits the picture`);
  }
});
