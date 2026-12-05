import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col } from '../src/render/fb.js';
import { UI, BUTTON_X, BUTTON_Y, wrap, text, textW, layoutWindow, drawWindow, drawCard } from '../src/render/hud.js';
import { KEY } from '../src/store.js';
import { makeBot, botTick, pullFor, LEVELS, LEVEL_NAMES } from '../src/bots.js';
import { createRun, step, cloneRun } from '../src/sim.js';
import { SEND_EVERY, makeField, hear, stateOf, pullOf } from '../src/together.js';
import { plan } from '../tools/bot.mjs';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';
import { fakeRelays } from '../tools/fake-net.mjs';

// The bots of the battle royale: how one climbs, and a climb against them in the game itself
// (main.js in the browser made of fakes). No net is needed for it, and none is there.
const { font } = loadArt();
const SECOND = 12, INTRO = { [KEY]: JSON.stringify({ intro: true }) };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

test('a bot climbs by itself, and never faster than its level thinks', () => {
  for (const level of [1, 3]) {
    const bot = makeBot(4711, level, rng(1));
    assert.equal(bot.st.flood.on, true, 'its fog is awake, as for every player of a climb together');
    let first = -1, launches = 0;
    for (let t = 0; t < 96 * 40 && bot.st.mode !== 'dead'; t++) {
      for (const e of botTick(bot)) if (e.type === 'launch') { launches++; if (first < 0) first = t; }
    }
    assert.ok(launches > 5, `level ${level} launches again and again (${launches})`);
    assert.ok(first >= LEVELS[level].think[0], `level ${level} thinks before its first launch (${first})`);
    assert.ok(bot.st.maxM > 20, `level ${level} gains height (${bot.st.maxM} m)`);
  }
});

test('a higher level thinks shorter and slips less', () => {
  assert.deepEqual(LEVEL_NAMES, ['OFF', 'EASY', 'NORMAL', 'HARD']);
  for (let l = 2; l <= 3; l++) {
    assert.ok(LEVELS[l].think[1] < LEVELS[l - 1].think[0] + 40 && LEVELS[l].think[0] < LEVELS[l - 1].think[0]);
    assert.ok(LEVELS[l].slip < LEVELS[l - 1].slip);
  }
  // over a few shafts the hard one is higher after a minute than the easy one
  let easy = 0, hard = 0, lost = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const a = makeBot(seed * 31, 1, rng(seed)), b = makeBot(seed * 31, 3, rng(seed));
    for (let t = 0; t < 96 * 60; t++) { botTick(a); for (const e of botTick(b)) if (e.type === 'hurt') lost++; }
    easy += a.st.maxM; hard += b.st.maxM;
  }
  assert.ok(hard > easy, `hard ${hard} m, easy ${easy} m`);
  assert.ok(lost <= 4, `and it looks where it launches: a launch that would cost a heart is no good one (the hard one lost ${lost} hearts in these four minutes)`);
});

test('the hard one winds its rock up as a player does and looks on for the launch that climbs fastest: it leaves the normal one behind', () => {
  assert.deepEqual(LEVELS.slice(1).map((l) => l.wind), [false, false, true], 'only the hard one holds the button');
  assert.ok(LEVELS[1].greed === 0 && LEVELS[2].greed > 0 && LEVELS[3].greed > 0, 'the easy one takes the first launch that ends well');
  let normal = 0, hard = 0;
  const grips = [0, 0, 0, 0], held = [0, 0, 0, 0];
  for (let seed = 1; seed <= 4; seed++) {
    const bots = [1, 2, 3].map((level) => makeBot(seed * 31, level, rng(seed)));
    for (let t = 0; t < 96 * 60; t++) {
      for (const bot of bots) {
        const gripped = bot.st.seeker.grip >= 0;
        for (const e of botTick(bot)) if (e.type === 'grip') grips[bot.level]++;
        if (gripped && bot.st.seeker.grip >= 0) held[bot.level]++;
      }
    }
    normal += bots[1].st.maxM; hard += bots[2].st.maxM;
  }
  assert.deepEqual(grips.slice(1, 3), [0, 0], 'easy and normal tap');
  assert.ok(grips[3] > 100 && held[3] > grips[3] * 10, `the hard one takes hold before its launches, and holds on (${grips[3]} times, ${held[3]} ticks)`);
  assert.ok(hard > normal * 1.2, `hard ${hard} m, normal ${normal} m after a minute in four shafts`);
});

test('normal and hard look for a launch that takes a power-up, and take more of them than they would by chance; the easy one does not look', () => {
  assert.deepEqual(LEVELS.slice(1).map((l) => l.collect > 0), [false, true, true]);
  const taken = (level) => {
    let n = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const bot = makeBot(seed * 31 + 7, level, rng(seed));
      for (let t = 0; t < 96 * 90 && bot.st.mode !== 'dead'; t++) for (const e of botTick(bot)) if (e.type === 'powerup') n++;
    }
    return n;
  };
  for (const level of [2, 3]) {
    const looks = LEVELS[level].collect, with_ = taken(level);
    LEVELS[level].collect = 0;
    let without;
    try { without = taken(level); } finally { LEVELS[level].collect = looks; }
    assert.ok(with_ > without * 1.3, `level ${level}: ${with_} power-ups with looking, ${without} by chance, in six shafts of 90 s`);
  }
});

// What a launch from this moment brings, tried in a copy as a bot tries it: whether it takes a
// power-up, the hearts it costs, the height it wins, the ticks in the air, whether the string
// catches him, and whether it ends well (unhurt on a new rock clearly higher, or at the string).
function flightOf(st) {
  const c = cloneRun(st), y0 = c.seeker.y, hearts = c.hearts;
  let fresh = false, air = 0, took = false;
  const watch = (ev) => { for (const e of ev) { if (e.type === 'land') fresh = e.fresh; else if (e.type === 'powerup') took = true; } };
  watch(step(c, { press: true, hold: false, drop: false }));
  for (; air < 420 && (c.mode === 'fly' || c.mode === 'surge'); air++) watch(step(c, { press: false, hold: false, drop: false }));
  const hurt = hearts - c.hearts, gain = y0 - c.seeker.y, caught = c.mode === 'tether';
  return { took, hurt, gain, air, caught, good: hurt === 0 && (caught || (c.mode === 'ride' && fresh && gain > 12)) };
}

// Every launch of the normal bot, judged from outside. It taps, so its run while it looks is the
// run it rides: what it saw at a moment is what a launch at that moment brings, and this test can
// look at the same moments (every second tick from the tick in which it began to look). With
// chances that never let it slip it launches exactly where it has decided to.
// The shafts are those in which each of these mistakes showed when it was built into bots.js
// (at 1171363: a power-up for a heart in 45, 46 and 57, one far below in the same three, the good
// launch forgotten in 11 and 20, a slower launch taken in every shaft, some thirty times here).
test('the launches of the normal bot, each one judged: no power-up for a heart or far below, never a launch that ends badly while a good one was seen, never a slower one than a good one seen before', () => {
  const NONE = { press: false, hold: false, drop: false };
  let launches = 0, gifts = 0, bad = 0, compared = 0;
  for (const seed of [11, 20, 45, 46, 57]) {
    const bot = makeBot(seed, 2, () => 0.5), where = (t) => `shaft ${seed}, tick ${t}`;
    let began = null, at = 0, looked = 0;
    for (let t = 0; t < 96 * 60 && bot.st.mode !== 'dead'; t++) {
      const looks = bot.st.mode === 'ride' && bot.at < 0 && bot.think === 0;
      if (looks && !began) { began = cloneRun(bot.st); at = t; looked = 0; }
      if (looks) looked++;
      const before = bot.st.mode === 'ride' && bot.at === 0 ? cloneRun(bot.st) : null;
      const launched = botTick(bot).some((e) => e.type === 'launch');
      if (bot.st.mode !== 'ride' && !launched) began = null;      // thrown off its rock while it looked
      if (!launched || !before || !began) continue;
      const mine = flightOf(before), w = t - at;
      launches++;
      if (mine.took) {
        gifts++;
        assert.equal(mine.hurt, 0, `${where(t)}: a launch that takes a power-up costs no heart`);
        assert.ok(mine.caught || mine.gain > -24, `${where(t)}: nor does it end far below (${Math.round(-mine.gain)} px down)`);
      } else {
        // the moments it had looked at: three in every tick of its look, two ticks apart, the last of them perhaps not tried
        const seen = mine.good ? w - 1 : Math.max(w, 6 * (looked - 1) - 2), rate = (r, k) => (r.gain + (r.caught ? 300 : 0)) / (k + r.air + 24);
        const run = cloneRun(began);
        if (!mine.good) bad++;
        for (let k = 0; k <= seen && run.mode === 'ride'; k++) {
          if (k >= 2 && k % 2 === 0) {
            const r = flightOf(run);
            if (r.good && !mine.good) assert.fail(`${where(t)}: it launched into a flight that ends badly (${Math.round(mine.gain)} px up, ${mine.hurt} hearts), though the launch ${k} ticks into its look ends well`);
            if (r.good) { compared++; assert.ok(rate(r, k) <= rate(mine, w) + 1e-9, `${where(t)}: it launched ${w} ticks into its look for ${rate(mine, w).toFixed(3)} px a tick, though the launch ${k} ticks in wins ${rate(r, k).toFixed(3)}`); }
          }
          step(run, NONE);
        }
      }
      began = null;
    }
  }
  // the test still has its teeth: enough launches of every kind were judged
  assert.ok(launches > 120 && gifts >= 10 && compared > 100, `${launches} launches judged, ${gifts} of them for a power-up, ${compared} good launches seen before the one taken`);
  assert.ok(bad < launches / 10, `and it nearly always finds a launch that ends well (${bad} of ${launches} did not)`);
});

test('the fog of a field of runs is drawn up below whoever leads, and a bot that is out does nothing more', () => {
  const a = makeBot(1, 3, rng(1)), b = makeBot(1, 3, rng(2));
  a.st.seeker.y = -900; b.st.seeker.y = -300;
  assert.equal(pullFor([a.st, b.st]), -900 + T.TOGETHER_LEAD);
  a.st.mode = 'dead';
  assert.equal(pullFor([a.st, b.st]), -300 + T.TOGETHER_LEAD, 'who is out leads nobody');
  assert.deepEqual(botTick(a), []);
  b.st.mode = 'dead';
  assert.equal(pullFor([a.st, b.st]), null);
  // a bot far behind the leader is caught by the fog that follows him
  const slow = makeBot(9, 1, rng(3));
  for (let t = 0; t < 96 * 30 && slow.st.mode !== 'dead'; t++) botTick(slow, slow.st.seeker.y - 3000 + T.TOGETHER_LEAD);
  assert.equal(slow.st.mode, 'dead');
});

// --- in the game ---------------------------------------------------------------------------
function stands(game, draw, inks) {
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
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.face, UI.edge, UI.dim, UI.line].map(col));      // the last: the ways out at a window's foot
const shows = (game, win, sel = 0) => stands(game, (probe) => drawWindow(probe, font, win, sel, Math.floor(game.now * 12 / 1000)), INKS);
const panel = (game, title, words) => stands(game, (probe) => drawCard(probe, font, { sign: null, title, text: words }, T.CARD_TICKS >> 1), new Set([UI.bright, UI.muted].map(col)));
function press(game, ...codes) { for (const code of codes) { game.key(code); game.frames(1); } }
const says = (str) => wrap(font, str, 180 - 36);
const BOTS = (levels, note = '') => ({
  title: 'AGAINST BOTS', lines: [...says('You and up to three bots in the same shaft. The fog follows whoever leads. Nothing counts here.'), '', note],
  items: [...levels.map((l, i) => `BOT ${i + 1}: ${l}`), 'START', 'BACK', 'HOME'], foot: 2,      // the ways out in one row at the foot
});
const lists = (game) => JSON.parse(game.store.get('seeker-kinetic-bounce:lists') || '{}');
// Whether a text stands in the picture in this ink, its cell's top left at (x, y).
const reads = (game, str, x, y, hex) => stands(game, (probe) => text(probe, font, str, x, y, col(hex)), new Set([col(hex)]));

test('AGAINST BOTS in the battle royale: one to three bots, each with its level, kept for the next time', async () => {
  const game = await openGame({ search: '', told: true, net: fakeRelays(), stored: INTRO });      // a browser without direct connections: bots need none
  game.frames(1);
  press(game, 'ArrowDown', 'Enter', 'Enter');                   // BATTLE ROYALE, AGAINST BOTS
  assert.ok(shows(game, BOTS(['NORMAL', 'OFF', 'OFF']), 3), 'the first time one bot, NORMAL, and START is chosen');
  press(game, 'ArrowUp', 'Enter');                              // BOT 3: OFF -> EASY
  assert.ok(shows(game, BOTS(['NORMAL', 'OFF', 'EASY']), 2));
  press(game, 'Enter', 'Enter', 'Enter');                       // -> NORMAL -> HARD -> OFF
  assert.ok(shows(game, BOTS(['NORMAL', 'OFF', 'OFF']), 2), 'after HARD comes OFF');
  assert.deepEqual(lists(game).bots, [2, 0, 0], 'the choice is kept');
  press(game, 'ArrowUp', 'ArrowUp', 'Enter', 'Enter');          // BOT 1: -> HARD -> OFF
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');  // START with nobody
  assert.ok(shows(game, BOTS(['OFF', 'OFF', 'OFF'], 'CHOOSE AT LEAST ONE BOT'), 0), 'without a bot nothing begins');
  press(game, 'Enter', 'Enter', 'Enter');                       // BOT 1: HARD
  assert.ok(shows(game, BOTS(['HARD', 'OFF', 'OFF']), 0), 'and the note goes with the next choice');
  press(game, 'Escape');                                        // back in the lobby
  press(game, 'Enter');
  assert.ok(shows(game, BOTS(['HARD', 'OFF', 'OFF']), 3), 'the bots of last time stand');
});

// A climb against bots needs no net. A browser that has not yet read what the battle royale
// reaches finds the bots in that notice itself, beside CONNECT: nobody is dialled on that way,
// and nothing is kept as said.
test('AGAINST BOTS stands in the notice before the net: the bots are reached without any connection, BACK leads to the notice again, and nothing is kept as said', async () => {
  const game = await openGame({ search: '', net: fakeRelays(), stored: { ...INTRO, 'seeker-kinetic-bounce:lists': JSON.stringify({ bots: [3, 0, 0] }) } });
  game.frames(1);
  const GATE = { title: 'BATTLE ROYALE (PvP)', lines: [...says('TOP 10 and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address.'), '', 'Said once. PRIVACY has more.'], items: ['CONNECT', 'AGAINST BOTS', 'PRIVACY', 'BACK', 'HOME'], foot: 2 };
  const TITLE = { plain: true, word: 2, name: 4, lines: [], items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', 'kinetic bounce CODEX', 'OPTIONS / EXTRAS', 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] };
  press(game, 'ArrowDown', 'Enter');
  assert.ok(shows(game, GATE, 0), 'the notice before the battle royale names the bots beside CONNECT');
  press(game, 'ArrowDown', 'Enter');                            // AGAINST BOTS
  assert.ok(shows(game, BOTS(['HARD', 'OFF', 'OFF']), 3), 'the window of the bots, START chosen');
  press(game, 'Escape');
  assert.ok(shows(game, GATE, 1) && !shows(game, GATE, 0), 'BACK leads to the notice, AGAINST BOTS still chosen');
  press(game, 'ArrowDown', 'Enter', 'Escape');                  // PRIVACY to read, and back
  assert.ok(shows(game, GATE, 2) && !shows(game, GATE, 0), 'from PRIVACY the notice again, PRIVACY chosen');
  press(game, 'ArrowUp', 'Enter', 'Enter');                     // AGAINST BOTS, START
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  assert.ok(panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'), 'a climb against the bot begins');
  // he never launches: the bot climbs away, its fog takes his hearts
  const OVER = { title: 'CLIMB OVER', lines: ['THE BOTS OUTCLIMBED YOU', ''], rows: [null, null, null, null], items: ['AGAIN', 'BOTS', 'LEAVE', 'HOME'], foot: 2 };
  let over = false;
  for (let i = 0; i < 180 * SECOND && !over; i++) { game.frames(1); over = shows(game, OVER, 0); }
  assert.ok(over, 'the climb ends as every climb against bots');
  game.frames(SECOND);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // LEAVE
  assert.ok(shows(game, GATE, 1) && !shows(game, GATE, 0), 'LEAVE leads to the notice, AGAINST BOTS chosen: there is no lobby on this way');
  press(game, 'Enter', 'Enter');                                // once more against the bot
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  press(game, 'KeyP', 'ArrowUp', 'Enter');                      // the pause, its last item: HOME
  assert.ok(shows(game, { title: 'GO HOME?', lines: ['This run ends here.', 'It does not count.'], items: ['HOME', 'RESUME'] }, 1), 'HOME of the pause asks GO HOME?');
  press(game, 'ArrowUp', 'Enter');                              // HOME
  game.frames(8);
  press(game, 'ArrowDown', 'Enter');
  assert.ok(shows(game, GATE, 0), 'from the title the battle royale says its notice again: it was not said for good');
  press(game, 'Escape');
  game.frames(8);
  assert.ok(shows(game, TITLE, 1) && !shows(game, TITLE, 0), 'BACK of the notice: the title, BATTLE ROYALE chosen');
  assert.deepEqual(game.dialled, [], 'on all these ways no relay was dialled');
  assert.equal(lists(game).told, undefined, 'and nothing is kept as said');
  // the notice he came through is forgotten at home: once the browser has been told (here: in
  // another tab, and the game comes back to this one), the bots stand behind the lobby again
  press(game, 'Enter', 'ArrowDown', 'Enter', 'Enter');          // the notice, AGAINST BOTS, START
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  press(game, 'KeyT', 'KeyT');                                  // home
  game.frames(8);
  game.store.set('seeker-kinetic-bounce:lists', JSON.stringify({ ...lists(game), told: true }));
  game.otherTab({ here: 'other' });
  game.frames(2);
  press(game, 'Enter');                                         // PLAY HERE
  game.frames(8);
  press(game, 'ArrowDown', 'Enter', 'Enter');                   // BATTLE ROYALE: the lobby at once; its AGAINST BOTS
  assert.ok(shows(game, BOTS(['HARD', 'OFF', 'OFF']), 3), 'the bots, from the lobby now');
  press(game, 'Escape');
  assert.ok(!shows(game, GATE, 1) && !shows(game, GATE, 0), 'their BACK leads into the lobby, not to a notice of before');
  press(game, 'Enter');
  assert.ok(shows(game, BOTS(['HARD', 'OFF', 'OFF']), 3), 'where AGAINST BOTS is still chosen');
});

test('a climb against bots: they climb, the fog follows them, and who stands still is out; BOTS leads to their window', async () => {
  const game = await openGame({ search: '', told: true, net: fakeRelays(), stored: { ...INTRO, 'seeker-kinetic-bounce:lists': JSON.stringify({ bots: [3, 3, 0] }) } });
  game.frames(1);
  press(game, 'ArrowDown', 'Enter', 'Enter');
  assert.ok(shows(game, BOTS(['HARD', 'HARD', 'OFF']), 3));
  press(game, 'Enter');                                         // START
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  assert.ok(panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'), 'a panel says what this is');
  // against bots he plays alone: there is a pause, and the bots pause with him; and the climb can begin anew, as a run of his own can
  const face = (what) => game.picture.px[(BUTTON_Y + 5) * game.picture.w + game.picture.w + BUTTON_X[what] + 1] === col(UI.face);
  assert.deepEqual([face('title'), face('restart'), face('pause')], [true, true, true], 'house, a new climb, pause');
  press(game, 'KeyR');
  assert.ok(shows(game, { title: 'RESTART?', lines: ['This run ends here.', 'It does not count.'], items: ['RESTART', 'RESUME'] }, 1), 'R asks first, RESUME chosen');
  game.frames(4 * SECOND);
  press(game, 'KeyR');                                          // the same key once more is the yes
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  assert.ok(panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'), 'another climb against the same bots, from the first rock');
  press(game, 'KeyP');
  const PAUSED = { title: 'PAUSED', lines: ['The bots wait for you.'], items: ['RESUME', 'RESTART', 'OPTIONS / EXTRAS', 'HOME'] };      // HOME, as the question it leads to says
  assert.ok(shows(game, PAUSED, 0), 'the pause offers the new climb too, and the bots wait');
  game.frames(240 * SECOND);                                    // far longer than they would need to outclimb him
  assert.ok(shows(game, PAUSED, 0), 'they have waited: nothing ended meanwhile');
  press(game, 'KeyP');
  // he never launches: the bots climb away, their fog takes his hearts
  const OVER = (line) => ({ title: 'CLIMB OVER', lines: [line, ''], rows: [null, null, null, null], items: ['AGAIN', 'BOTS', 'LEAVE', 'HOME'], foot: 2 });
  let over = false;
  for (let i = 0; i < 180 * SECOND && !over; i++) { game.frames(1); over = shows(game, OVER('THE BOTS OUTCLIMBED YOU'), 0); }
  assert.ok(over, 'the bots outclimbed him: the pause did not make them leave, and the order of the climb is shown');
  // the order itself: both bots above him, each with the height it has reached (they were heard of, as players are)
  const L = layoutWindow(game.picture, font, OVER('THE BOTS OUTCLIMBED YOU')), right = L.x + L.w - 18, row = (i) => L.rowY + i * 10;
  const named = (i, name, ink) => reads(game, name, L.x + 29, row(i), ink);
  // the height a row names: the largest "n m" that stands at its right end (a height ending in 0 also holds "0 m", never the other way round)
  const metres = (i) => { let m = 0; for (let n = 1; n < 1000; n++) if (reads(game, `${n} m`, right - textW(font, `${n} m`), row(i), UI.bright)) m = n; return m; };
  // (who still climbs stands before who is out, and of those out the last one out first: a bot that fell early may stand below him)
  const where = (name, ink) => [0, 1, 2].find((i) => named(i, name, ink)), rows = [where('BOT 1', UI.bright), where('BOT 2', UI.bright), where('YOU', UI.good)];
  assert.deepEqual([...rows].sort(), [0, 1, 2], `the two bots and he stand in the first three rows, he in the ink of his own row (${rows})`);
  assert.ok(rows[2] > 0, 'a bot stands first: they outclimbed him');
  assert.ok(metres(rows[0]) > 0 && metres(rows[1]) > 0, `each bot with the height it has reached (${metres(rows[0])} m, ${metres(rows[1])} m)`);
  assert.equal(JSON.parse(game.store.get(KEY)).best, undefined, 'nothing of it is kept as a best');
  game.frames(SECOND);
  press(game, 'ArrowDown', 'Enter');                            // BOTS
  assert.ok(shows(game, BOTS(['HARD', 'HARD', 'OFF']), 3), 'BOTS: their window again, START chosen');
  press(game, 'Enter');                                         // START
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  assert.ok(panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'), 'another climb against the same bots');
  press(game, 'KeyT', 'KeyT');                                  // gives up: to the title
  game.frames(2);
  press(game, 'ArrowDown', 'Enter', 'Enter');                   // from the title into the battle royale again
  assert.ok(shows(game, BOTS(['HARD', 'HARD', 'OFF']), 3));
});

// --- he outclimbs them -----------------------------------------------------------------------
// To outclimb a bot the test has to climb. It does so as tools/bot.mjs does, in a run of its
// own beside the game: the same shaft, the same bot, the same inputs, tick for tick, as tick()
// of main.js has them. For that it must know two things the game does not show.
// The ticks of a frame: main.js runs as many as the time since the last frame holds and keeps
// the rest. A frame after a long gap drops that rest; half a tick later every frame of n ticks'
// length runs exactly n ticks (up to T.MAX_CATCHUP). To be done where no tick runs: on a window.
const TICK = 1000 / T.TPS;
function inStep(game) { game.frames(1, 1000); game.frames(1, TICK / 2); }
// The shaft and the bot: both come from Math.random, the seed with the first number drawn when
// the climb begins, the bot's chances with all later ones. For that one key Math.random is
// another: its first number is u, and whoever keeps the function gets 1e9 from then on. A bot
// with such chances thinks for ever before its first launch: it stands on the first rock until
// the fog has all its hearts.
function beginWith(game, u) {
  const real = Math.random;
  let drawn = 0;
  Math.random = () => (drawn++ === 0 ? u : 1e9);
  try { game.key('Enter'); } finally { Math.random = real; }
  return Math.floor(u * 2 ** 32) >>> 0;
}

test('he climbs on while the fog takes the last bot: the end says that he outclimbed them all, and he stands first', async () => {
  const game = await openGame({ search: '', told: true, net: fakeRelays(), stored: { ...INTRO, 'seeker-kinetic-bounce:lists': JSON.stringify({ bots: [1, 0, 0] }) } });
  game.frames(1);
  press(game, 'ArrowDown', 'Enter', 'Enter');
  assert.ok(shows(game, BOTS(['EASY', 'OFF', 'OFF']), 3));
  inStep(game);
  const seed = beginWith(game, Math.random()), where = `shaft ${seed}`;      // START
  // the run beside the game
  const me = createRun(seed), bot = makeBot(seed, 1, () => 1e9), field = makeField(['bot1'], 0);
  me.flood.on = true;
  let out = false;
  const tick = (input) => {
    const pull = pullFor([me, bot.st]);
    if (!out) {
      botTick(bot, pull);
      if (bot.st.mode === 'dead' || me.tick % SEND_EVERY === 0) hear(field, 'bot1', stateOf(bot.st), 0);
      out = bot.st.mode === 'dead';
    }
    me.pull = pullOf(field, me.seeker.y);
    step(me, input);
  };
  const OVER = (line, rows) => ({ title: 'CLIMB OVER', lines: [line, ''], rows, items: ['AGAIN', 'BOTS', 'LEAVE', 'HOME'], foot: 2 });
  const ended = () => ['*YOU OUTCLIMBED THEM ALL', 'THE BOTS OUTCLIMBED YOU', 'LOST TO THE FOG'].some((line) => shows(game, OVER(line, [null, null, null, null]), 0));
  let wait = -1, on = 0, won = null, early = false, shown = false;
  for (let f = 0; f < 300 * SECOND && !shown; f++) {
    // on a rock he looks for the tick of a launch that ends well, waits for it, and taps
    if (me.mode !== 'ride' || me.seeker.block !== on) wait = -1;
    if (me.mode === 'ride' && wait < 0) { wait = plan(me); on = me.seeker.block; }
    const tap = me.mode === 'ride' && wait === 0, n = me.mode === 'ride' && wait > 0 ? Math.min(wait, T.MAX_CATCHUP) : T.MAX_CATCHUP;
    if (tap) game.key('Space');
    game.frames(1, n * TICK);
    for (let i = 0; i < n; i++) tick({ press: tap && i === 0, hold: false, drop: false });
    wait = tap ? -1 : wait - n;
    assert.notEqual(me.mode, 'dead', `${where}: the climber of this test fell after ${me.tick} ticks, ${me.maxM} m up, the bot ${out ? 'out' : 'still there'}`);
    shown = ended();
    if (!won && out) won = { height: me.maxM, tick: me.tick, bot: bot.st.maxM };      // the frame in which the game finds nobody else climbing
    if (!won && shown) early = true;
  }
  assert.ok(won, `${where}: the bot is out at last (after ${me.tick} ticks it has ${bot.st.hearts} hearts)`);
  assert.ok(!early, `${where}: no end while the bot still climbed`);
  assert.ok(shown, `${where}: the climb ends when the last bot is out`);
  assert.ok(me.tick - won.tick >= T.TPS && me.tick - won.tick < 2 * T.TPS, `${where}: a second after it (${me.tick - won.tick} ticks)`);
  assert.ok(won.height > won.bot, `${where}: he was the higher one (${won.height} m, the bot ${won.bot} m)`);
  const rows = [{ rank: '1', name: 'YOU', value: `${won.height} m`, own: true }, { rank: '2', name: 'BOT 1', value: `${won.bot} m`, own: false }, null, null];
  assert.ok(shows(game, OVER('*YOU OUTCLIMBED THEM ALL', rows), 0), `${where}: it says that he outclimbed them all, he first with ${won.height} m, the bot below him with ${won.bot} m`);
  assert.ok(!shows(game, OVER('THE BOTS OUTCLIMBED YOU', [null, null, null, null]), 0) && !shows(game, OVER('LOST TO THE FOG', [null, null, null, null]), 0), 'and nothing else');
  const L = layoutWindow(game.picture, font, OVER('*YOU OUTCLIMBED THEM ALL', rows));
  assert.ok(reads(game, 'YOU', L.x + 29, L.rowY, UI.good) && reads(game, 'BOT 1', L.x + 29, L.rowY + 10, UI.bright), 'his row is the first, in the ink of his own');
  assert.equal(JSON.parse(game.store.get(KEY)).best, undefined, 'nothing of it is kept as a best');
  game.frames(SECOND);
  press(game, 'Enter');                                         // AGAIN
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  assert.ok(panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'), 'AGAIN begins another climb against the same bot');
});

// --- a win stands ------------------------------------------------------------------------------
// The run beside the game as a thing of its own, so that it can be copied and tried ahead: he,
// a bot that stands (see beginWith), and what he has heard of it, moved on as tick() of main.js does.
function beside(seed) {
  const m = { me: createRun(seed), bot: makeBot(seed, 1, () => 1e9), field: makeField(['bot1'], 0), out: false };
  m.me.flood.on = true;
  return m;
}
function besideTick(m, tap) {
  const pull = pullFor([m.me, m.bot.st]);
  if (!m.out) {
    botTick(m.bot, pull);
    if (m.bot.st.mode === 'dead' || m.me.tick % SEND_EVERY === 0) hear(m.field, 'bot1', stateOf(m.bot.st), 0);
    m.out = m.bot.st.mode === 'dead';
  }
  m.me.pull = pullOf(m.field, m.me.seeker.y);
  step(m.me, { press: tap, hold: false, drop: false });
}
const copyOf = (m) => ({ me: cloneRun(m.me), bot: { ...m.bot, st: cloneRun(m.bot.st) }, field: structuredClone(m.field), out: m.out });

// A climb in which he wins and falls at once: he climbs, then stands still from a frame on,
// so that the fog takes the bot's last heart first and his own last heart within the second
// before the end is shown. Looked for frame by frame, each time by trying it in a copy.
// Returns the frames ({ tap, n }) up to the one in which he falls, and how the climb stood in
// the frame in which the bot was out; or null when this shaft has no such climb.
function winThenFall(seed) {
  const m = beside(seed), frames = [], LAST = T.TPS - 2 * T.MAX_CATCHUP;      // well inside the second
  let wait = -1, on = 0;
  while (m.me.mode !== 'dead' && !m.out && m.me.tick < 60 * T.TPS) {
    const c = copyOf(m), rest = [];
    let won = null, fell = -1;
    while (c.me.mode !== 'dead' && c.me.tick < m.me.tick + 60 * T.TPS && (!won || c.me.tick < won.tick + T.TPS)) {
      for (let i = 0; i < T.MAX_CATCHUP && c.me.mode !== 'dead'; i++) { besideTick(c, false); if (c.me.mode === 'dead') fell = c.me.tick; }
      rest.push({ tap: false, n: T.MAX_CATCHUP });
      if (!won && c.out && c.me.mode !== 'dead') won = { tick: c.me.tick, height: c.me.maxM, bot: c.bot.st.maxM };
    }
    if (won && fell > won.tick && fell <= won.tick + LAST) return { frames: [...frames, ...rest], won, fell };
    if (m.me.mode !== 'ride' || m.me.seeker.block !== on) wait = -1;
    if (m.me.mode === 'ride' && wait < 0) { wait = plan(m.me); on = m.me.seeker.block; }
    const tap = m.me.mode === 'ride' && wait === 0, n = m.me.mode === 'ride' && wait > 0 ? Math.min(wait, T.MAX_CATCHUP) : T.MAX_CATCHUP;
    for (let i = 0; i < n; i++) besideTick(m, tap && i === 0);
    wait = tap ? -1 : wait - n;
    frames.push({ tap, n });
  }
  return null;
}

test('the last bot is out and he loses his last heart in the second before the end is shown: he has outclimbed them all, and it stays so', async () => {
  // a shaft that has such a climb (most have none: the fog must take both within a second, the bot first)
  let way = null, u = 0, tried = 0;
  for (; tried < 400 && !way; tried++) { u = Math.random(); way = winThenFall(Math.floor(u * 2 ** 32) >>> 0); }
  assert.ok(way, `no shaft of ${tried} has a climb in which he wins and falls within a second`);
  const game = await openGame({ search: '', told: true, net: fakeRelays(), stored: { ...INTRO, 'seeker-kinetic-bounce:lists': JSON.stringify({ bots: [1, 0, 0] }) } });
  game.frames(1);
  press(game, 'ArrowDown', 'Enter', 'Enter');
  assert.ok(shows(game, BOTS(['EASY', 'OFF', 'OFF']), 3));
  inStep(game);
  const seed = beginWith(game, u), where = `shaft ${seed}`, { won, fell } = way;      // START
  const OVER = (line, rows = [null, null, null, null]) => ({ title: 'CLIMB OVER', lines: [line, ''], rows, items: ['AGAIN', 'BOTS', 'LEAVE', 'HOME'], foot: 2 });
  const LINES = ['*YOU OUTCLIMBED THEM ALL', 'THE BOTS OUTCLIMBED YOU', ...['THE FOG', 'A CREATURE', 'A GROWTH', 'ICICLES', 'AN EMBER BOMB'].map((c) => `LOST TO ${c}`)];
  const ended = () => LINES.filter((line) => shows(game, OVER(line), 0));
  for (const f of way.frames) {
    assert.deepEqual(ended(), [], `${where}: no end before he fell`);
    if (f.tap) game.key('Space');
    game.frames(1, f.n * TICK);
  }
  // the bot was out in tick won.tick, he fell in tick fell, inside the second after it
  assert.ok(fell > won.tick && fell < won.tick + T.TPS, `${where}: ${fell - won.tick} ticks after the bot`);
  let says = [];
  for (let i = 0; i < 4 * SECOND && !says.length; i++) { game.frames(1); says = ended(); }
  game.frames(2);                                               // the window has faded in
  says = ended();
  assert.deepEqual(says, ['*YOU OUTCLIMBED THEM ALL'], `${where}: the bot was out in tick ${won.tick}, he lost his last heart in tick ${fell}; the end says ${JSON.stringify(says)}`);
  const rows = [{ rank: '1', name: 'YOU', value: `${won.height} m`, own: true }, { rank: '2', name: 'BOT 1', value: `${won.bot} m`, own: false }, null, null];
  assert.ok(shows(game, OVER('*YOU OUTCLIMBED THEM ALL', rows), 0), `${where}: he stands first with the ${won.height} m he had when the bot was out, the bot below him with ${won.bot} m`);
  const L = layoutWindow(game.picture, font, OVER('*YOU OUTCLIMBED THEM ALL', rows));
  assert.ok(reads(game, 'YOU', L.x + 29, L.rowY, UI.good) && reads(game, 'BOT 1', L.x + 29, L.rowY + 10, UI.bright), 'his row is the first');
  game.frames(SECOND);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // LEAVE
  press(game, 'Enter');                                         // the item chosen there
  assert.ok(shows(game, BOTS(['EASY', 'OFF', 'OFF']), 3), 'LEAVE led into the lobby, AGAINST BOTS chosen: Enter opens the bots');
});
