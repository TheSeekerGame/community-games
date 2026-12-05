import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col } from '../src/render/fb.js';
import { UI, MEDAL_INK, textW, text, wrap, layoutWindow, drawWindow, drawCup } from '../src/render/hud.js';
import { daySeed } from '../src/codex.js';
import { medalFor, sprintMedal, clock } from '../src/sim.js';
import { KEY } from '../src/store.js';
import { pack } from '../src/replay.js';
import { RELAYS, postingKey } from '../src/net/nostr.js';
import { link, checkLink } from '../src/net/wallet.js';
import { buildEntry, readEntry, proves, shortAddress, dayBefore, dOf, TOP } from '../src/net/ranks.js';
import { loadArt } from '../tools/art.mjs';
import { recordRun } from '../tools/bot.mjs';
import { openGame } from '../tools/fake-browser.mjs';
import { fakeRelays, fakeWallet } from '../tools/fake-net.mjs';

// The lists of the best in the game itself: main.js in the browser made of fakes, with relays
// in memory, a wallet with a throwaway key and a chain that is told who holds a seeker
// (tools/fake-net.mjs). The player's clock stands at noon of a fixed day, so the shaft of the
// day is always the same one. Nothing here reaches a real relay, wallet or chain.
const { font } = loadArt();
const SECOND = 12, DAY = '2026-11-29', NOON = `${DAY}T12:00:00`, NOW = Math.floor(new Date(NOON).getTime() / 1000);
const LISTS = 'seeker-kinetic-bounce:lists';
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.face, UI.edge, UI.dim, UI.line].map(col));      // the last: the ways out at a window's foot
const INTRO = { [KEY]: JSON.stringify({ intro: true }) };      // the practice shaft is behind this player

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
const reads = (game, str, x, y, hex) => stands(game, (probe) => text(probe, font, str, x, y, col(hex)), new Set([col(hex)]));
function press(game, ...codes) { for (const code of codes) { game.key(code); game.frames(1); } }
// Whether the end of a run is shown: its title stands where a window with these items has it.
function over(game, title, items) {
  for (let n = 3; n <= 10; n++) {
    const L = layoutWindow(game.picture, font, { title, lines: Array(n).fill('X'), items, foot: 2 });
    if (reads(game, title, (game.picture.w - textW(font, title)) >> 1, L.titleY, UI.bright)) return true;
  }
  return false;
}
// Whether the end of a run offers SUBMIT: the word stands where an item of its window stands.
// (The place of a title alone does not tell three items from four.)
function offers(game, title) {
  for (const items of [OVER_ITEMS, ['RETRY', 'SUBMIT TOP 10', 'LEAVE', 'HOME']]) for (let n = 3; n <= 10; n++) {
    const L = layoutWindow(game.picture, font, { title, lines: Array(n).fill('X'), items, foot: 2 }), r = L.items[items.indexOf('SUBMIT TOP 10')];
    if (reads(game, 'SUBMIT TOP 10', (game.picture.w - textW(font, 'SUBMIT TOP 10')) >> 1, r.y, UI.muted)) return true;
  }
  return false;
}
// What shows() does not look at, because it stands in inks of its own. Whether the cup of row i
// stands in the picture, pixel for pixel; the medal whose light stands after the value of row i
// ('' for none); and the lights of the relays in SUBMIT, as the words the window is told.
function cup(game, win, i, kind) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h), L = layoutWindow(pic, font, win);
  drawCup(probe, L.x + 17, L.rowY + i * 10 + 1, kind);
  let n = 0;
  for (let k = 0; k < probe.px.length; k++) if (probe.px[k]) { if (pic.px[k] !== probe.px[k]) return false; n++; }
  return n > 0;
}
function medalOf(game, win, i) {
  const pic = game.picture, L = layoutWindow(pic, font, win), p = pic.px[(L.rowY + i * 10 + 4) * pic.w + L.x + L.w - 18 + 4];
  return Object.keys(MEDAL_INK).find((m) => col(MEDAL_INK[m]) === p) || '';
}
function lightsOf(game, win) {
  const pic = game.picture, L = layoutWindow(pic, font, win), [word, states] = win.lights, w = textW(font, word) + 6 + states.length * 7 - 3;
  const x = ((pic.w - w) >> 1) + textW(font, word) + 6, inks = new Map([[col(UI.good), 'ok'], [col(UI.heart), 'bad'], [col(UI.bright), 'waiting'], [col(UI.dim), '']]);
  return states.map((_, k) => inks.get(pic.px[(L.lightY + 3) * pic.w + x + k * 7 + 1]));
}
// Lets frames pass, and the net its own time, until something holds.
async function until(game, what, cond, seconds = 12) {
  for (let i = 0; i < seconds * 100; i++) {
    if (cond()) return;
    await new Promise((done) => setTimeout(done, 10));
    game.frames(1);
  }
  assert.fail(`waited in vain for ${what}`);
}
const kept = (game) => JSON.parse(game.store.get(KEY));
const lists = (game) => JSON.parse(game.store.get(LISTS) || '{}');
// Whether the end of a run says these words among its lines, in this ink.
function saidAtEnd(game, words, ink, items = OVER_ITEMS) {
  for (let n = 3; n <= 10; n++) {
    const L = layoutWindow(game.picture, font, { title: 'RUN OVER', lines: Array(n).fill('X'), items, foot: 2 });
    if (reads(game, words, (game.picture.w - textW(font, words)) >> 1, L.lineY + (n - 1) * 11, ink)) return true;
  }
  return false;
}

// The windows as the game draws them.
const OVER_ITEMS = ['RETRY', 'SHARE', 'SUBMIT TOP 10', 'LEAVE', 'HOME'];
// The ways out of a window stand in one row at its foot: BACK, and beside it HOME.
const homed = (win) => ({ ...win, items: [...win.items, 'HOME'], foot: 2 });
const says = (str) => wrap(font, str, 180 - 36);
const ASK = [
  ...says('Only holders of a SEEKER NET seeker enter the lists.'), '',
  ...says('Your wallet shares its address and signs one message. That is free and no transaction: it moves nothing.'), '',
  ...says('Public for good: your address, your name, the result and the inputs of every run you enter.'), '',
];
const SUBMIT = {
  looking: homed({ title: 'SUBMIT - TOP 10', lines: [...ASK, 'LOOKING FOR WALLETS...', ''], items: ['BACK'] }),
  none: homed({ title: 'SUBMIT - TOP 10', lines: [...ASK, 'NO WALLET IN THIS BROWSER', 'Open the game in a wallet app'], items: ['BACK'] }),
  choose: (note = 'CHOOSE YOUR WALLET') => homed({ title: 'SUBMIT - TOP 10', lines: [...ASK, note, ''], items: ['BROWSER WALLET', 'BACK'] }),
  // With a wallet linked: the result, a light for each relay, and the list the run belongs in
  // (here always empty but for the player): before SEND this run with the rank it would take,
  // after it the entry as the list has it. o: { head, medal, rows } where that is not so.
  ready: (as, result, note = ['', ''], first = 'SEND', lights = NONE6, o = {}) => {
    const sprint = result.startsWith('Sprint'), value = sprint ? result.slice(7).split(',')[0] : result.split(' ')[0];
    const head = o.head || (sprint ? 'SPRINT  TODAY' : 'CLIMB  TODAY');
    const rows = first === 'TOP 10'
      ? [{ head }, { rank: '1', name: as, value, medal: o.medal ?? medalFor(Number(value)), own: true, cup: 'gold' }, null, null, null, null, null]
      : [{ head }, null, null, null, null, null, { rank: '1', name: 'THIS RUN', value, own: true }];
    return homed({ title: 'SUBMIT - TOP 10', lines: [`AS ${as}`, result, ...note], lights: ['RELAYS', lights], rows: o.rows || rows, items: [first, 'NAME', 'OTHER WALLET', 'BACK'] });
  },
};
const climbWords = (b) => `${b.score} points, ${b.height} m, stage ${b.stage}`;
function TOP10(page, says2, rows) {
  const head = ['CLIMB  ' + DAY, 'SPRINT  ' + DAY, 'YESTERDAY  ' + dayBefore(DAY), 'CLIMB  ALL TIME'][page];
  const all = [...rows];
  while (all.length < TOP + 1) all.push(null);
  return homed({ title: 'TOP 10', crown: true, pages: true, lines: [head, says2], rows: all, items: [`NEXT: ${['SPRINT TODAY', 'YESTERDAY', 'ALL TIME', 'CLIMB TODAY'][page]}`, 'BACK'] });
}
// The lights of the six relays in SUBMIT, and the first three of a list have a cup.
const NONE6 = Array(6).fill(''), OK6 = Array(6).fill('ok'), SENT6 = ['*ENTERED ON 6 OF 6 RELAYS', ''];
const cupOf = (i) => (i < 3 ? { cup: ['gold', 'silver', 'bronze'][i] } : {});
const row = (i, name, value, own = false) => ({ rank: String(i + 1), name, value: String(value), medal: medalFor(value), own, ...cupOf(i) });
const sprintRow = (i, name, time, own = false) => ({ rank: String(i + 1), name, value: clock(time), medal: sprintMedal(time), own, ...cupOf(i) });

// Other players and what they have entered: each a browser key with a wallet linked to it.
async function player(n) {
  const wallet = fakeWallet(n), keptBy = {}, key = postingKey(keptBy);
  return { key, address: wallet.address, link: await link(wallet.provider, key.pk) };
}
function runOf(seed, day, opts) {
  const r = recordRun(seed, opts);
  return r.sprint
    ? { seed, sprint: true, day, value: r.end.time, hits: r.end.hits, height: 0, stage: 0, tape: pack(r.tape) }
    : { seed, sprint: false, day, value: r.end.score, height: r.end.height, stage: r.end.stage, hits: 0, tape: pack(r.tape) };
}
async function enter(net, who, name, list, run, now = NOW) {
  const ev = await buildEntry({ key: who.key, link: who.link, name, rules: T.RULES, list, run, now });
  for (const url of RELAYS) net.relay(url).events.push(ev);
  return ev;
}
const S = daySeed(DAY), Y = dayBefore(DAY);
const LOW = runOf(S, DAY, { toStage: 2 }), HIGH = runOf(S, DAY, { toStage: 3 }), DASH = runOf(S, DAY, { sprint: true });
const FREE = runOf(4711, '', { toStage: 2 }), OLD = runOf(daySeed(Y), Y, { toStage: 2 }), OLD_DASH = runOf(daySeed(Y), Y, { sprint: true });

// A game on the day, the practice shaft behind the player.
async function gameOn(options = {}) {
  const game = await openGame({ search: '', told: true, date: NOON, ...options, stored: { ...INTRO, ...(options.stored || {}) } });
  game.frames(1);
  return game;
}
// Climbs the shaft of the day with one launch, pauses once on the way, and lets the flood end the run.
async function climbToday(game, items = OVER_ITEMS) {
  press(game, 'Enter', 'ArrowDown', 'Enter');                   // SINGLE PLAYER, DAILY CLIMB
  game.frames(5);
  press(game, 'Space');
  game.frames(6);
  press(game, 'KeyP');
  game.frames(3);
  press(game, 'Enter');                                         // RESUME
  for (let i = 0; i < 120 * SECOND && !over(game, 'RUN OVER', items); i++) game.frames(1);
  assert.ok(over(game, 'RUN OVER', items) && (items !== OVER_ITEMS || offers(game, 'RUN OVER')), 'the run has ended, and its window offers SUBMIT');
  game.frames(SECOND);
  return kept(game).daily;
}

test('a run in the shaft of the day ends with SUBMIT among its items, and the game has opened no connection and asked no chain', async () => {
  const net = fakeRelays(), chain = { holders: {} }, game = await gameOn({ net, chain, wallet: fakeWallet(1), told: false });
  const b = await climbToday(game);
  assert.ok(b.score > 0 && b.day === DAY, `a climb of ${b.score} points`);
  assert.deepEqual(game.dialled, [], 'no relay was dialled');
  assert.equal(chain.asked, undefined, 'the chain was not asked');
  assert.equal(game.store.has(LISTS), false, 'and nothing is kept for the lists yet');
});

// What the game says once before it first reaches the net, under the name of what was chosen.
const GATE = (title) => homed({ title, lines: [...says('TOP 10 and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address.'), '', 'Said once. PRIVACY has more.'], items: ['CONNECT', 'PRIVACY', 'BACK'] });

test('SUBMIT TOP 10 is a way into the net like the others: it says so first, once, and BACK leads to the end of the run', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), game = await gameOn({ net, chain: { holders: {} }, wallet, told: false });
  await climbToday(game);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // SUBMIT TOP 10
  assert.ok(shows(game, GATE('SUBMIT - TOP 10'), 0), 'first what it reaches, as before TOP 10 and the battle royale');
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // BACK
  game.frames(2);
  assert.ok(over(game, 'RUN OVER', OVER_ITEMS), 'BACK: the end of the run again');
  assert.equal(game.store.has(LISTS), false, 'and nothing is kept');
  press(game, 'Enter', 'Enter');                                // SUBMIT TOP 10 is still chosen; CONNECT
  assert.ok(shows(game, SUBMIT.looking, 0), 'CONNECT goes on into SUBMIT');
  assert.equal(lists(game).told, true, 'that it was said is kept');
  press(game, 'Escape', 'Enter');
  assert.ok(shows(game, SUBMIT.looking, 0), 'the next time SUBMIT opens at once');
  press(game, 'Escape', 'Escape', 'ArrowDown', 'ArrowDown', 'Enter');      // the end of the run, LEAVE: SINGLE PLAYER with DAILY CLIMB chosen, TOP 10
  await until(game, 'TOP 10 to open at once: it was said already', () => game.dialled.length > 0);
});

test('a browser with a wallet linked has been told: nothing asks it again, not even after the wallet is unlinked', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), mine = {}, key = postingKey(mine);
  const stored = { [LISTS]: JSON.stringify({ ...mine, link: await link(wallet.provider, key.pk) }) };      // linked before the game said it once
  const game = await gameOn({ net, chain: { holders: { [wallet.address]: 1 } }, wallet, told: false, stored });
  press(game, 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // SINGLE PLAYER, TOP 10
  await until(game, 'TOP 10 to open at once', () => game.dialled.length > 0);
  assert.equal(shows(game, GATE('TOP 10'), 0), false);
  const later = await gameOn({ net, wallet, told: false, stored: { [LISTS]: JSON.stringify({ ...lists(game), link: null }) } });      // unlinked since
  assert.equal(lists(game).told, true, 'kept as said');
  press(later, 'ArrowDown', 'Enter');                           // BATTLE ROYALE
  await until(later, 'the lobby to open at once', () => later.dialled.length > 0);
});

test('SUBMIT asks for a wallet first, links it with one signature, sends the run to the relays, and TOP 10 shows it', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await gameOn({ net, chain, wallet, name: ' eskabe ' });
  const b = await climbToday(game), words = climbWords(b);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // SUBMIT
  assert.ok(shows(game, SUBMIT.looking, 0), 'what it asks of the wallet, what becomes public, and that it looks for wallets');
  assert.equal(game.listens('eip6963:announceProvider'), 1, 'it listens for the wallets of this browser');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  assert.deepEqual(wallet.asked, [], 'the wallet is not asked before the player chooses it');
  assert.deepEqual(game.dialled, [], 'and still no relay is dialled');
  press(game, 'Enter');
  const short = shortAddress(wallet.address);
  await until(game, 'the link', () => shows(game, SUBMIT.ready(short, words), 1));      // no name yet: NAME is chosen
  assert.deepEqual(wallet.asked.map((a) => a.method), ['eth_requestAccounts', 'personal_sign'], 'address and one signature, nothing else');
  const mine = lists(game);
  assert.ok(checkLink(wallet.address, mine.link.key, mine.link.signature, mine.link), 'the link is kept in the browser');
  press(game, 'Enter');                                         // NAME
  assert.equal(game.prompts.length, 1);
  assert.ok(shows(game, SUBMIT.ready('ESKABE', words), 0), 'the name the player typed, tidied, and SEND is chosen');
  assert.equal(lists(game).name, 'ESKABE');
  press(game, 'Enter');                                         // SEND
  assert.ok(shows(game, SUBMIT.ready('ESKABE', words, ['CHECKING YOUR SEEKER...', '']), 0));
  press(game, 'Escape');                                        // he does not wait for it
  assert.ok(saidAtEnd(game, 'TOP 10: SENDING...', UI.muted), 'while the entry is on its way the end of the run says so');
  press(game, 'Enter');                                         // SUBMIT TOP 10 once more: the same window, the entry still on its way
  await until(game, 'the entry on the relays', () => shows(game, SUBMIT.ready('ESKABE', words, SENT6, 'TOP 10', OK6), 0));
  assert.deepEqual([...new Set(game.dialled)].sort(), [...RELAYS].sort(), 'the six relays, and no other address');
  assert.deepEqual(chain.asked, [wallet.address], 'the chain was asked about this address only');
  // what went out: the climb of the day, in its list and in the list for all time
  const out = net.relay(RELAYS[0]).events;
  assert.deepEqual(out.map((e) => e.tags.find((t) => t[0] === 'd')[1]).sort(), [dOf(T.RULES, 'all'), dOf(T.RULES, 'climb', DAY)].sort());
  for (const ev of out) {
    const e = await readEntry(ev, T.RULES, NOW + 600);
    assert.ok(e, 'a true entry');
    assert.deepEqual([e.address, e.name, e.value, e.height, e.stage, e.seed], [wallet.address, 'ESKABE', b.score, b.height, b.stage, S]);
    assert.equal(proves(e), true, 'the tape the game recorded, pause and all, plays to the very result');
  }
  assert.equal(lists(game).sent[dOf(T.RULES, 'climb', DAY)], b.score);
  press(game, 'Enter');                                         // TOP 10
  await until(game, 'the list', () => shows(game, TOP10(0, '', [row(0, 'ESKABE', b.score, true)]), 0));
  press(game, 'Escape');
  assert.ok(shows(game, SUBMIT.ready('ESKABE', words, SENT6, 'TOP 10', OK6), 0), 'TOP 10 closes into the window it came from');
  press(game, 'Escape');
  assert.ok(over(game, 'RUN OVER', OVER_ITEMS), 'and that one into the end of the run');
  // an entry made by hand stands at the end of the run like one TOP 10 AUTO made, and the window keeps it
  assert.ok(saidAtEnd(game, 'TOP 10: ENTERED', UI.good), 'the end of the run says that the run is entered');
  const sentOut = net.relay(RELAYS[0]).events.length;
  press(game, 'Enter');                                         // SUBMIT TOP 10 is still chosen
  await until(game, 'the window to show what became of the entry, with no second SEND', () => shows(game, SUBMIT.ready('ESKABE', words, SENT6, 'TOP 10', OK6), 0));
  press(game, 'Escape');
  assert.equal(net.relay(RELAYS[0]).events.length, sentOut, 'nothing went out again');
  assert.ok(saidAtEnd(game, 'TOP 10: ENTERED', UI.good), 'and the end of the run still says so');
  await until(game, 'the connections to close', () => net.opened() === 0);
});

test('the second time SUBMIT is one button, and a run as good takes the place of the entry', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const first = await gameOn({ net, chain, wallet });
  const b = await climbToday(first);
  press(first, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(first, 'the wallet', () => shows(first, SUBMIT.choose(), 0));
  press(first, 'Enter');
  const short = shortAddress(wallet.address);
  await until(first, 'the link', () => shows(first, SUBMIT.ready(short, climbWords(b)), 1));
  press(first, 'ArrowUp', 'Enter');
  await until(first, 'the entry', () => shows(first, SUBMIT.ready(short, climbWords(b), SENT6, 'TOP 10', OK6), 0));
  const asked = wallet.asked.length;
  // the same browser a little later: the same run again is no better
  const again = await gameOn({ net, chain, wallet, stored: Object.fromEntries(first.store), date: `${DAY}T13:00:00` });
  const b2 = await climbToday(again);
  assert.equal(b2.score, b.score, 'the same shaft and the same inputs: the same run');
  press(again, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(again, SUBMIT.ready(short, climbWords(b2)), 1), 'the wallet is linked: SEND stands at once, and NAME is chosen while there is none');
  press(again, 'ArrowUp', 'Enter');
  await until(again, 'the answer', () => shows(again, SUBMIT.ready(short, climbWords(b2), SENT6, 'TOP 10', OK6), 0));
  assert.equal(wallet.asked.length, asked, 'the wallet is not asked again');
  assert.equal(net.relay(RELAYS[0]).events.length, 2, 'an entry of the same value takes the place of the old one: still two');
});

test('when no relay answers SEND tries once more by itself, and only then says so', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await gameOn({ net, chain, wallet });
  const b = await climbToday(game), short = shortAddress(wallet.address), win = (...more) => SUBMIT.ready(short, climbWords(b), ...more);
  const AWAY = NONE6;                                           // a relay that is not reached has no light
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  press(game, 'Enter');
  await until(game, 'the link', () => shows(game, win(), 1));
  for (const url of RELAYS) net.relay(url).down = true;
  press(game, 'ArrowUp', 'Enter');
  await until(game, 'the second try', () => shows(game, win(['TRYING ONCE MORE...', ''], 'SEND', AWAY), 0));
  await until(game, 'the end of it', () => shows(game, win(['NOT ENTERED: NO RELAY TOOK IT', ''], 'RETRY SEND', AWAY), 0));
  assert.equal(lists(game).sent, undefined, 'nothing is kept as sent');
  // the end of the run says so too, and the window opened again still offers the second try
  press(game, 'Escape'); game.frames(2);
  assert.ok(over(game, 'RUN OVER', OVER_ITEMS) && saidAtEnd(game, 'TOP 10: NOT ENTERED', UI.muted), 'the end of the run says that the run is not entered');
  press(game, 'Enter');                                         // SUBMIT TOP 10 is still chosen
  assert.ok(shows(game, win(['NOT ENTERED: NO RELAY TOOK IT', ''], 'RETRY SEND', AWAY), 0), 'the window stands as it was left');
  press(game, 'Enter');                                         // RETRY SEND, and the relays come back while it waits
  await until(game, 'the second try', () => shows(game, win(['TRYING ONCE MORE...', ''], 'SEND', AWAY), 0));
  for (const url of RELAYS) net.relay(url).down = false;
  await until(game, 'the entry', () => shows(game, win(SENT6, 'TOP 10', OK6), 0));
  assert.equal(net.relay(RELAYS[0]).events.length, 2);
  press(game, 'Escape', 'Escape'); game.frames(2);              // the lists close with their windows: no relay is tried again
});

test('SUBMIT says for every relay what became of the entry there', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await gameOn({ net, chain, wallet });
  const b = await climbToday(game), short = shortAddress(wallet.address), win = (...more) => SUBMIT.ready(short, climbWords(b), ...more);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  press(game, 'Enter');
  await until(game, 'the link', () => shows(game, win(), 1));
  net.relay(RELAYS[0]).down = true; net.relay(RELAYS[1]).mute = true; net.relay(RELAYS[2]).refuses = 'blocked: event too large!';
  press(game, 'ArrowUp', 'Enter');
  const lights = (second) => ['', second, 'bad', 'ok', 'ok', 'ok'];      // not reached, silent, refused, and three that took it
  await until(game, 'the relays that answer at once', () => shows(game, win(['SENDING...', ''], 'SEND', lights('waiting')), 0));
  await until(game, 'the end', () => shows(game, win(['*ENTERED ON 3 OF 6 RELAYS', 'BLOCKED: EVENT TOO LARGE'], 'TOP 10', lights('bad')), 0));
  assert.deepEqual(lightsOf(game, win(['*ENTERED ON 3 OF 6 RELAYS', 'BLOCKED: EVENT TOO LARGE'], 'TOP 10', lights('bad'))), ['', 'bad', 'bad', 'ok', 'ok', 'ok'], 'the lights themselves: dark for the relay that was not reached, red for the silent one and the one that refused, gold for the three that took it');
  press(game, 'Escape', 'Escape'); game.frames(2);
});

test('NAME and OTHER WALLET wait while SEND is on its way: the entry is kept as entered, and NAME works again after it', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await gameOn({ net, chain, wallet, name: 'ACE' });
  const b = await climbToday(game), short = shortAddress(wallet.address), win = (...more) => SUBMIT.ready(short, climbWords(b), ...more);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  press(game, 'Enter');
  await until(game, 'the link', () => shows(game, win(), 1));
  net.relay(RELAYS[0]).mute = true;                             // one relay keeps SEND waiting
  press(game, 'ArrowUp', 'Enter');
  await until(game, 'the relays that answer at once', () => shows(game, win(['SENDING...', ''], 'SEND', ['waiting', 'ok', 'ok', 'ok', 'ok', 'ok']), 0));
  press(game, 'ArrowDown', 'Enter');                            // NAME, while the entry is on its way
  press(game, 'ArrowDown', 'Enter');                            // OTHER WALLET
  assert.deepEqual(game.prompts, [], 'NAME asks for nothing while the entry is on its way');
  assert.ok(lists(game).link, 'OTHER WALLET lets go of nothing while the entry is on its way');
  await until(game, 'the end', () => shows(game, win(['*ENTERED ON 5 OF 6 RELAYS', ''], 'TOP 10', ['bad', 'ok', 'ok', 'ok', 'ok', 'ok']), 2), 25);
  assert.equal(lists(game).sent[dOf(T.RULES, 'climb', DAY)], b.score, 'what went out is kept as entered');
  press(game, 'ArrowUp', 'Enter');                              // NAME, now that nothing is on its way
  assert.equal(game.prompts.length, 1, 'NAME asks now');
  assert.equal(lists(game).name, 'ACE');
  press(game, 'Escape', 'Escape'); game.frames(2);
});

test('ERASE MY DATA while an entry is on its way: what comes back of it keeps nothing in the browser', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await gameOn({ net, chain, wallet });
  const b = await climbToday(game), short = shortAddress(wallet.address), win = (...more) => SUBMIT.ready(short, climbWords(b), ...more);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  press(game, 'Enter');
  await until(game, 'the link', () => shows(game, win(), 1));
  net.relay(RELAYS[0]).mute = true;
  press(game, 'ArrowUp', 'Enter');                              // SEND
  await until(game, 'the relays that answer at once', () => shows(game, win(['SENDING...', ''], 'SEND', ['waiting', 'ok', 'ok', 'ok', 'ok', 'ok']), 0));
  press(game, 'Escape');                                        // the end of the run
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // HOME, beside LEAVE
  press(game, 'ArrowUp', 'Enter');                              // PRIVACY, the last item of the title
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowUp', 'Enter');      // ERASE MY DATA, ERASE
  assert.equal(game.store.has(LISTS), false, 'erased');
  for (let i = 0; i < 1000 && !game.store.has(LISTS); i++) { await new Promise((done) => setTimeout(done, 10)); if (i % 10 === 0) game.frames(1); }      // past the patience with the silent relay
  assert.equal(game.store.has(LISTS), false, 'the entry that comes back keeps nothing: no link, no key, no list it went into');
});

test('without a wallet SUBMIT says so; a wallet that says no and an address without a seeker send nothing', async () => {
  const net = fakeRelays();
  const bare = await gameOn({ net, chain: { holders: {} } });
  await climbToday(bare);
  press(bare, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(bare, 'the answer', () => shows(bare, SUBMIT.none, 0));
  press(bare, 'Enter');
  assert.ok(over(bare, 'RUN OVER', OVER_ITEMS), 'BACK leads to the end of the run, SUBMIT still chosen');

  const shy = fakeWallet(2, { refuse: true }), refused = await gameOn({ net, chain: { holders: { [shy.address]: 1 } }, wallet: shy });
  await climbToday(refused);
  press(refused, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(refused, 'the wallet', () => shows(refused, SUBMIT.choose(), 0));
  press(refused, 'Enter');
  await until(refused, 'its no', () => shows(refused, SUBMIT.choose('THE WALLET SAID NO'), 0));
  assert.equal(lists(refused).link, undefined);

  const poor = fakeWallet(3), chain = { holders: {} }, none = await gameOn({ net, chain, wallet: poor });
  const b = await climbToday(none);
  press(none, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(none, 'the wallet', () => shows(none, SUBMIT.choose(), 0));
  press(none, 'Enter');
  await until(none, 'the link', () => shows(none, SUBMIT.ready(shortAddress(poor.address), climbWords(b)), 1));
  press(none, 'ArrowUp', 'Enter');
  await until(none, 'the refusal', () => shows(none, SUBMIT.ready(shortAddress(poor.address), climbWords(b), ['THIS ADDRESS HOLDS NO SEEKER', '']), 0));
  assert.equal(net.relay(RELAYS[0]).events.length, 0, 'and nothing was written');
  // OTHER WALLET lets the link go
  press(none, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(none, 'the choice again', () => shows(none, SUBMIT.choose(), 0));
  assert.equal(lists(none).link, null);
});

test('a finger on a wallet asks it when the finger lifts, and a tap turns the pages of TOP 10', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await gameOn({ net, chain, wallet });
  const b = await climbToday(game);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  const at = (win, i) => { const r = layoutWindow(game.picture, font, win).items[i]; return [r.x + 5, r.y + 3]; };
  game.pointerDown(...at(SUBMIT.choose(), 0), true);
  game.frames(2);
  assert.deepEqual(wallet.asked, [], 'a finger that only touches down asks nothing yet');
  game.pointerUp();
  const short = shortAddress(wallet.address), ready = SUBMIT.ready(short, climbWords(b));
  await until(game, 'the link', () => shows(game, ready, 1));
  game.tap(...at(ready, 0), true);                               // SEND
  const sent = SUBMIT.ready(short, climbWords(b), SENT6, 'TOP 10', OK6);
  await until(game, 'the entry', () => shows(game, sent, 0));
  game.tap(...at(sent, 0), true);                                // TOP 10
  const mine = [row(0, short, b.score, true)];
  await until(game, 'the list', () => shows(game, TOP10(0, '', mine), 0));
  game.tap(...at(TOP10(0, '', mine), 0), true);                  // NEXT: SPRINT
  await until(game, 'the next page', () => shows(game, TOP10(1, 'NO ENTRIES YET', []), 0));
  game.tap(...at(TOP10(1, 'NO ENTRIES YET', []), 1), true);      // BACK
  game.frames(1);
  assert.ok(shows(game, sent, 0), 'BACK closes into SUBMIT');
});

test('TOP 10 in the window SINGLE PLAYER: the lists of others, page by page, read by someone without a wallet', async () => {
  const net = fakeRelays(), a = await player(11), b = await player(12), c = await player(13);
  await enter(net, a, 'ANNA', 'climb', LOW); await enter(net, a, 'ANNA', 'all', LOW);
  await enter(net, b, '', 'climb', HIGH); await enter(net, b, '', 'all', HIGH);
  await enter(net, c, 'CLEO', 'all', FREE);
  await enter(net, a, 'ANNA', 'sprint', DASH);
  await enter(net, c, 'CLEO', 'climb', OLD, NOW - 86400); await enter(net, c, 'CLEO', 'sprint', OLD_DASH, NOW - 86400);
  await enter(net, c, 'CHEAT', 'climb', { ...LOW, value: 999999 });      // a holder who lies
  const stranger = await player(14);
  await enter(net, stranger, 'NOBODY', 'climb', HIGH);                    // someone who holds no seeker
  const chain = { holders: { [a.address]: 1, [b.address]: 1, [c.address]: 2 } };
  const game = await gameOn({ net, chain });
  press(game, 'Enter');                                         // SINGLE PLAYER
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');  // TOP 10
  assert.ok(shows(game, TOP10(0, 'LISTENING...', []), 0), 'it listens first');
  const bName = shortAddress(b.address);
  await until(game, 'the climbs of today', () => shows(game, TOP10(0, '', [row(0, bName, HIGH.value), row(1, 'ANNA', LOW.value)]), 0));
  const climbs = TOP10(0, '', [row(0, bName, HIGH.value), row(1, 'ANNA', LOW.value)]);
  assert.ok(cup(game, climbs, 0, 'gold') && cup(game, climbs, 1, 'silver'), 'the first has a cup of gold where its rank would stand, the second one of silver');
  assert.ok(!cup(game, climbs, 1, 'gold') && !cup(game, climbs, 2, 'bronze'), 'each its own, and an empty row none');
  assert.deepEqual([medalOf(game, climbs, 0), medalOf(game, climbs, 1)], [medalFor(HIGH.value), medalFor(LOW.value)], 'and after each value the light of the medal its points earn');
  assert.ok(net.opened() > 0);
  press(game, 'Enter');                                         // NEXT: SPRINT
  await until(game, 'the sprints of today', () => shows(game, TOP10(1, '', [sprintRow(0, 'ANNA', DASH.value)]), 0));
  press(game, 'ArrowRight');
  const yesterday = [{ head: 'CLIMB' }, row(0, 'CLEO', OLD.value), null, null, { head: 'SPRINT' }, sprintRow(0, 'CLEO', OLD_DASH.value), null, null];
  await until(game, 'the winners of yesterday', () => shows(game, TOP10(2, '', yesterday), 0));
  assert.ok(sprintMedal(OLD_DASH.value) && medalFor(OLD_DASH.value) !== sprintMedal(OLD_DASH.value), 'a sprint whose time earns a medal that its ticks, read as points, would not');
  assert.equal(medalOf(game, TOP10(2, '', yesterday), 5), sprintMedal(OLD_DASH.value), 'a sprint wears the light of the medal its time earns');
  assert.ok(cup(game, TOP10(2, '', yesterday), 1, 'gold') && cup(game, TOP10(2, '', yesterday), 5, 'gold'), 'and each of yesterday\'s winners a cup of gold');
  press(game, 'ArrowRight');
  const all = [[bName, HIGH.value], ['ANNA', LOW.value], ['CLEO', FREE.value]].sort((x, y) => y[1] - x[1]);      // yesterday's climb was entered only in its day
  await until(game, 'all time', () => shows(game, TOP10(3, '', all.map(([n, v], i) => row(i, n, v))), 0));
  press(game, 'ArrowRight');
  assert.ok(shows(game, TOP10(0, '', [row(0, bName, HIGH.value), row(1, 'ANNA', LOW.value)]), 0), 'and round to the first page');
  press(game, 'ArrowLeft');
  assert.ok(shows(game, TOP10(3, '', all.map(([n, v], i) => row(i, n, v))), 0), 'the left arrow goes the other way');
  assert.equal(game.store.get(KEY), INTRO[KEY], 'reading stores nothing in the game');
  press(game, 'ArrowDown', 'Enter');                            // BACK
  const single = homed({ title: 'SINGLE PLAYER (PvE)', lines: ['FREE CLIMB  a shaft of your own', 'NO BEST YET', '', `DAILY  ${DAY}  one shaft for all`, 'CLIMB  as high as you can', 'NO BEST YET', 'SPRINT  two stages on time', 'NO BEST YET'], items: ['FREE CLIMB', 'DAILY CLIMB', 'DAILY SPRINT', 'TOP 10', 'BACK'] });
  assert.ok(shows(game, single, 3), 'BACK leads to the window SINGLE PLAYER, TOP 10 chosen');
  await until(game, 'the connections to close', () => net.opened() === 0);
  assert.equal(lists(game).link, undefined, 'a reader needs no wallet');
});

test('TOP 10 in the codex opens on the list for all time; with no relay there it says so, with no chain it says that too', async () => {
  const net = fakeRelays(), a = await player(11);
  await enter(net, a, 'ANNA', 'all', FREE);
  const game = await gameOn({ net });                           // no chain answers
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // CODEX
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // TOP 10
  await until(game, 'the list without the chain', () => shows(game, TOP10(3, 'HOLDERS UNCHECKED', [row(0, 'ANNA', FREE.value)]), 0), 30);
  press(game, 'Escape');
  const off = await gameOn({});                                 // no relay answers
  press(off, 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');
  await until(off, 'the answer', () => shows(off, TOP10(3, 'NO CONNECTION', []), 0));
  const empty = await gameOn({ net: fakeRelays(), chain: { holders: {} } });
  press(empty, 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');
  await until(empty, 'the answer', () => shows(empty, TOP10(3, 'NO ENTRIES YET', []), 0));
});

test('a sprint is entered with its time, a free run only in the list for all time', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await gameOn({ net, chain, wallet });
  const SPRINT_ITEMS = OVER_ITEMS;
  press(game, 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');      // SINGLE PLAYER, DAILY SPRINT
  game.frames(5);
  for (let i = 0; i < 400 && !over(game, 'SPRINT OVER', SPRINT_ITEMS); i++) { press(game, 'Space'); game.frames(SECOND - 1); }
  assert.ok(over(game, 'SPRINT OVER', SPRINT_ITEMS) && offers(game, 'SPRINT OVER'), 'the sprint has ended, and its window offers SUBMIT');
  game.frames(SECOND);
  const s = kept(game).sprint, words = `Sprint ${clock(s.time)}, shaft of ${DAY}`, short = shortAddress(wallet.address);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  press(game, 'Enter');
  await until(game, 'the link', () => shows(game, SUBMIT.ready(short, words), 1));
  press(game, 'ArrowUp', 'Enter');
  await until(game, 'the entry', () => shows(game, SUBMIT.ready(short, words, SENT6, 'TOP 10', OK6, { medal: sprintMedal(s.time) }), 0));
  const out = net.relay(RELAYS[0]).events;
  assert.deepEqual(out.map((e) => e.tags.find((t) => t[0] === 'd')[1]), [dOf(T.RULES, 'sprint', DAY)]);
  const e = await readEntry(out[0], T.RULES, NOW + 600);
  assert.deepEqual([e.value, e.hits], [s.time, s.hits]);
  assert.equal(proves(e), true, 'the tape of the sprint plays to its time');
  press(game, 'Enter');                                         // TOP 10 opens on the sprints
  await until(game, 'the list', () => shows(game, TOP10(1, '', [sprintRow(0, short, s.time, true)]), 0));

  // a run of its own, begun with FREE CLIMB
  const free = await gameOn({ net, chain, wallet, stored: Object.fromEntries(game.store) });
  press(free, 'Enter', 'Enter');
  free.frames(5);
  press(free, 'Space');
  for (let i = 0; i < 120 * SECOND && !over(free, 'RUN OVER', OVER_ITEMS) && !over(free, 'RUN OVER', ['RETRY', 'SHARE', 'LEAVE', 'HOME']); i++) free.frames(1);
  free.frames(SECOND);
  const b = kept(free).best;
  if (b.score > 0) {                                            // its shaft is drawn by chance: a run without a point is not entered
    assert.ok(offers(free, 'RUN OVER'));
    // the wallet is linked and TOP 10 AUTO is on: a new best goes out by itself, and the end of the run says so
    const sentAll = () => net.relay(RELAYS[0]).events.some((ev) => ev.tags.find((t) => t[0] === 'd')[1] === dOf(T.RULES, 'all'));
    await until(free, 'the entry that went out by itself', sentAll);
    const said = (words, ink) => { for (let n = 3; n <= 10; n++) { const L = layoutWindow(free.picture, font, { title: 'RUN OVER', lines: Array(n).fill('X'), items: OVER_ITEMS, foot: 2 }); if (reads(free, words, (free.picture.w - textW(font, words)) >> 1, L.lineY + (n - 1) * 11, ink)) return true; } return false; };
    await until(free, 'the end of the run to say so', () => said('TOP 10: ENTERED', UI.good));
    press(free, 'ArrowDown', 'ArrowDown', 'Enter');             // SUBMIT TOP 10 shows what became of it
    await until(free, 'the entry', () => shows(free, SUBMIT.ready(short, climbWords(b), SENT6, 'TOP 10', OK6, { head: 'CLIMB  ALL TIME' }), 0));
    assert.equal(wallet.asked.length, 2, 'the wallet was not asked again');
    const mine = net.relay(RELAYS[0]).events.filter((ev) => ev.tags.find((t) => t[0] === 'd')[1] === dOf(T.RULES, 'all'));
    assert.equal(mine.length, 1, 'one entry, in the list for all time');
    const f = await readEntry(mine[0], T.RULES, NOW + 600);
    assert.equal(proves(f), true);
    assert.equal(f.day, '');
  } else assert.ok(!offers(free, 'RUN OVER'), 'no SUBMIT for a run without a point');
});

test('a run someone chose is not for the lists: with ?seed=, ?day= or ?stage= the end of a run has no SUBMIT', async () => {
  for (const search of ['?seed=1', `?day=${DAY}`, '?stage=2']) {
    const game = await gameOn({ search });
    if (search.startsWith('?day')) press(game, 'Enter', 'ArrowDown', 'Enter'); else press(game, 'Enter', 'Enter');      // DAILY CLIMB, or FREE CLIMB
    game.frames(5);
    press(game, 'Space');
    const items = search === '?stage=2' ? ['RETRY', 'LEAVE', 'HOME'] : ['RETRY', 'SHARE', 'LEAVE', 'HOME'];
    for (let i = 0; i < 120 * SECOND && !over(game, 'RUN OVER', items); i++) game.frames(1);
    assert.ok(over(game, 'RUN OVER', items), `${search}: the run ends without SUBMIT`);
    assert.ok(!offers(game, 'RUN OVER'));
    press(game, 'ArrowDown', 'ArrowDown', 'Enter');             // where SUBMIT would stand is HOME, or nothing
    assert.ok(!reads(game, 'SUBMIT - TOP 10', (game.picture.w - textW(font, 'SUBMIT - TOP 10')) >> 1, layoutWindow(game.picture, font, SUBMIT.looking).titleY, UI.bright), 'and no window SUBMIT opens');
  }
});

test('?relay= with a relay on this machine is a sandbox: only that relay is dialled and no chain is asked; any other address is ignored', async () => {
  const net = fakeRelays(), chain = { holders: {} };
  const game = await gameOn({ search: '?relay=ws://localhost:7777', net, chain });
  press(game, 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');      // CODEX, TOP 10
  await until(game, 'the answer', () => shows(game, TOP10(3, 'NO ENTRIES YET', []), 0));
  assert.deepEqual(game.dialled, ['ws://localhost:7777']);
  assert.equal(chain.asked, undefined);
  // what a sandbox keeps, it keeps apart: an entry made there is never passed on to the public relays
  const wallet = fakeWallet(1), play = await gameOn({ search: '?relay=ws://localhost:7777', net, chain, wallet });
  const b = await climbToday(play);
  press(play, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(play, 'the wallet', () => shows(play, SUBMIT.choose(), 0));
  press(play, 'Enter');
  await until(play, 'the link', () => shows(play, SUBMIT.ready(shortAddress(wallet.address), climbWords(b), ['', ''], 'SEND', ['']), 1));
  press(play, 'ArrowUp', 'Enter');
  await until(play, 'the entry', () => shows(play, SUBMIT.ready(shortAddress(wallet.address), climbWords(b), ['*ENTERED ON 1 OF 1 RELAY', ''], 'TOP 10', ['ok']), 0));
  press(play, 'Enter');
  await until(play, 'the list', () => shows(play, TOP10(0, '', [row(0, shortAddress(wallet.address), b.score, true)]), 0));
  assert.equal(play.store.has(LISTS), false, 'nothing under the name the public lists keep their things under');
  assert.ok(JSON.parse(play.store.get(`${LISTS}:sandbox`)).link, 'the sandbox has its own');
  assert.equal(net.relay(RELAYS[0]).events.length, 0);
  const far = await gameOn({ search: '?relay=wss://relay.elsewhere.example', net, chain });
  press(far, 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');
  await until(far, 'the answer', () => shows(far, TOP10(3, 'NO ENTRIES YET', []), 0));
  assert.deepEqual([...new Set(far.dialled)].sort(), [...RELAYS].sort(), 'a relay elsewhere is not taken from the address');
});

test('TOP 10 AUTO: when the chain fails the first try, the second goes out with the same run, also after RETRY has begun the next one', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const first = await gameOn({ net, chain, wallet });
  await climbToday(first);
  press(first, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(first, 'the wallet', () => shows(first, SUBMIT.choose(), 0));
  press(first, 'Enter');
  await until(first, 'the link', () => lists(first).link);
  // the chain does not answer the first four questions (the whole first try), then it does
  let asked = 0;
  Object.defineProperty(chain, 'down', { get() { asked++; return asked <= 4; } });
  const auto = await gameOn({ net, chain, wallet, stored: Object.fromEntries(first.store) });
  const b = await climbToday(auto);
  assert.ok(asked < 4, 'the first try is still on its way');
  press(auto, 'Enter');                                         // RETRY: the next run begins at once
  await until(auto, 'the entry of the run before', () => net.relay(RELAYS[0]).events.length === 2, 30);
  const tapes = net.relay(RELAYS[0]).events.map((e) => readEntry(e, T.RULES, NOW));
  assert.deepEqual((await Promise.all(tapes)).map((e) => e && e.value), [b.score, b.score], 'it is the run that ended, in both of its lists');
  await until(auto, 'what it has sent to be kept', () => lists(auto).sent && lists(auto).sent[dOf(T.RULES, 'climb', DAY)] === b.score);
});

test('TOP 10 AUTO: with a wallet linked a new best is sent at the end of the run by itself; switched off, or without a new best, nothing goes out', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const first = await gameOn({ net, chain, wallet });
  await climbToday(first);
  press(first, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(first, 'the wallet', () => shows(first, SUBMIT.choose(), 0));
  press(first, 'Enter');
  await until(first, 'the link', () => lists(first).link);
  assert.equal(net.relay(RELAYS[0]).events.length, 0, 'linking sends nothing');
  const linked = Object.fromEntries(first.store);
  // the next day's shaft, the switch off: the run ends and nothing goes out
  const off = { ...linked, [KEY]: JSON.stringify({ ...JSON.parse(linked[KEY]), settings: { post: false } }) };
  const quiet = await gameOn({ net, chain, wallet, stored: off });
  await climbToday(quiet);
  quiet.frames(3 * SECOND);
  await new Promise((done) => setTimeout(done, 100));
  assert.equal(net.relay(RELAYS[0]).events.length, 0, 'TOP 10 AUTO OFF: nothing is sent');
  assert.deepEqual(quiet.dialled, [], 'and nobody is dialled');
  // the switch on, as it is at first: the run is sent by itself, to both of its lists
  const auto = await gameOn({ net, chain, wallet, stored: linked });
  const b = await climbToday(auto);
  await until(auto, 'the entry that went out by itself', () => net.relay(RELAYS[0]).events.length === 2);
  await until(auto, 'what it has sent to be kept', () => lists(auto).sent && lists(auto).sent[dOf(T.RULES, 'climb', DAY)] === b.score);
  assert.equal(wallet.asked.length, 2, 'the wallet is not asked again');
  // the same run once more is no new best: nothing more goes out
  const same = await gameOn({ net, chain, wallet, stored: Object.fromEntries(auto.store), date: `${DAY}T13:00:00` });
  const at = net.relay(RELAYS[0]).events.map((e) => e.id).join();
  await climbToday(same);
  same.frames(3 * SECOND);
  await new Promise((done) => setTimeout(done, 100));
  assert.equal(net.relay(RELAYS[0]).events.map((e) => e.id).join(), at, 'a run as good as the entry is not sent again by itself');
  // a run worse than what stands in all of its lists: the end of the run says that the better
  // one stands, and offers no SUBMIT TOP 10, which could enter nothing
  const high = JSON.parse(auto.store.get(LISTS));
  for (const l of ['climb', 'all']) high.sent[dOf(T.RULES, l, l === 'all' ? '' : DAY)] = b.score + 1000;
  const worse = await gameOn({ net, chain, wallet, stored: { ...Object.fromEntries(auto.store), [LISTS]: JSON.stringify(high) }, date: `${DAY}T13:30:00` });
  const NO_SUBMIT = ['RETRY', 'SHARE', 'LEAVE', 'HOME'];
  await climbToday(worse, NO_SUBMIT);
  worse.frames(3 * SECOND);
  assert.ok(over(worse, 'RUN OVER', NO_SUBMIT), 'no SUBMIT TOP 10 where the better run stands');
  const stood = (words) => { for (let n = 3; n <= 10; n++) { const L = layoutWindow(worse.picture, font, { title: 'RUN OVER', lines: Array(n).fill('X'), items: NO_SUBMIT, foot: 2 }); if (reads(worse, words, (worse.picture.w - textW(font, words)) >> 1, L.lineY + (n - 1) * 11, UI.muted)) return true; } return false; };
  assert.ok(stood('TOP 10: YOUR BETTER RUN STANDS'), 'and the end of the run says why');
  assert.equal(net.relay(RELAYS[0]).events.map((e) => e.id).join(), at, 'nothing goes out');
  // a better run stands in one of its two lists only (the list of the day), and in the other one as good:
  // nothing goes out by itself, but the better run does not stand everywhere, and SUBMIT TOP 10 is offered
  const half = JSON.parse(auto.store.get(LISTS));
  half.sent[dOf(T.RULES, 'climb', DAY)] = b.score + 1000;
  const partly = await gameOn({ net, chain, wallet, stored: { ...Object.fromEntries(auto.store), [LISTS]: JSON.stringify(half) }, date: `${DAY}T13:45:00` });
  await climbToday(partly);                                     // (it ends with SUBMIT among its items, or this fails)
  partly.frames(3 * SECOND);
  assert.ok(over(partly, 'RUN OVER', OVER_ITEMS) && offers(partly, 'RUN OVER'), 'SUBMIT TOP 10 stays where the better run stands in one list only');
  const half2 = (words) => { for (let n = 3; n <= 10; n++) { const L = layoutWindow(partly.picture, font, { title: 'RUN OVER', lines: Array(n).fill('X'), items: OVER_ITEMS, foot: 2 }); if (reads(partly, words, (partly.picture.w - textW(font, words)) >> 1, L.lineY + (n - 1) * 11, UI.muted)) return true; } return false; };
  assert.ok(!half2('TOP 10: YOUR BETTER RUN STANDS'), 'and the end of the run does not say that it stands');
  assert.equal(net.relay(RELAYS[0]).events.map((e) => e.id).join(), at, 'nothing goes out');
  // a sprint goes out by itself as well, and its end says what became of it
  const dash = await gameOn({ net, chain, wallet, stored: Object.fromEntries(same.store), date: `${DAY}T14:00:00` });
  press(dash, 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');      // SINGLE PLAYER, DAILY SPRINT
  dash.frames(5);
  for (let i = 0; i < 400 && !over(dash, 'SPRINT OVER', OVER_ITEMS); i++) { press(dash, 'Space'); dash.frames(SECOND - 1); }
  assert.ok(over(dash, 'SPRINT OVER', OVER_ITEMS), 'the sprint has ended');
  const told = (words, ink) => { for (let n = 2; n <= 10; n++) { const L = layoutWindow(dash.picture, font, { title: 'SPRINT OVER', lines: Array(n).fill('X'), items: OVER_ITEMS, foot: 2 }); if (reads(dash, words, (dash.picture.w - textW(font, words)) >> 1, L.lineY + (n - 1) * 11, ink)) return true; } return false; };
  await until(dash, 'the end of the sprint to say that it went out', () => told('TOP 10: ENTERED', UI.good));
  assert.ok(net.relay(RELAYS[0]).events.some((e) => e.tags.find((t) => t[0] === 'd')[1] === dOf(T.RULES, 'sprint', DAY)), 'and it stands in the list of the sprints of the day');
  // Esc is LEAVE, the first way out at the foot: back to SINGLE PLAYER, DAILY SPRINT chosen
  press(dash, 'Escape');
  const k = kept(dash), single = homed({ title: 'SINGLE PLAYER (PvE)', lines: ['FREE CLIMB  a shaft of your own', k.best.score > 0 ? `BEST ${k.best.score}  ${k.best.height} m` : 'NO BEST YET', '', `DAILY  ${DAY}  one shaft for all`, 'CLIMB  as high as you can', k.daily.day === DAY && k.daily.score > 0 ? `BEST ${k.daily.score}  ${k.daily.height} m` : 'NO BEST YET', 'SPRINT  two stages on time', `BEST ${clock(k.sprint.time)}`], items: ['FREE CLIMB', 'DAILY CLIMB', 'DAILY SPRINT', 'TOP 10', 'BACK'] });
  assert.ok(shows(dash, single, 2) && !shows(dash, single, 1) && !shows(dash, single, 0), 'LEAVE: SINGLE PLAYER, DAILY SPRINT chosen');
});

test('a wallet linked in SUBMIT finds a better run standing: SUBMIT TOP 10 leaves the end of the run, and BACK leaves an item chosen that Enter can take', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  // what this browser entered before its wallet was unlinked: a better run in both lists of a climb of the day
  const sent = Object.fromEntries(['climb', 'all'].map((l) => [dOf(T.RULES, l, l === 'all' ? '' : DAY), 999999]));
  const game = await gameOn({ net, chain, wallet, stored: { [LISTS]: JSON.stringify({ told: true, sent }) } });
  await climbToday(game);                                       // no wallet is linked: SUBMIT TOP 10 is offered
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, SUBMIT.choose(), 0));
  press(game, 'Enter');
  await until(game, 'the link', () => lists(game).link);
  // BACK leads to the end of the run, where the better run stands now and SUBMIT TOP 10, the item
  // that was chosen, is gone; Enter comes at once, before a picture is drawn in between
  game.key('Escape');
  game.key('Enter');
  assert.equal(game.page.msg.hidden, true, 'Enter does not stop the game');
  game.frames(6);
  press(game, 'KeyP');
  assert.ok(shows(game, { title: 'PAUSED', lines: [], items: ['RESUME', 'RESTART', 'OPTIONS / EXTRAS', 'HOME'] }, 0), 'the first item was chosen, RETRY: a new run is on, and P pauses it');
});

test('the end of a run with a wallet linked rests: while its window stands nothing is written to the browser and nobody is dialled', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } }, mine = {}, key = postingKey(mine);
  const stored = {
    [KEY]: JSON.stringify({ intro: true, settings: { post: false } }),      // TOP 10 AUTO off: nothing has a reason to go out
    [LISTS]: JSON.stringify({ ...mine, told: true, link: await link(wallet.provider, key.pk) }),
  };
  const game = await gameOn({ net, chain, wallet, stored });
  await climbToday(game);                                       // SUBMIT TOP 10 is offered: the wallet is linked, and no better run stands
  let writes = 0;
  const set = game.store.set.bind(game.store);
  game.store.set = (k, v) => { writes++; return set(k, v); };
  game.frames(5 * SECOND);
  assert.equal(writes, 0, 'five seconds of the window RUN OVER write nothing');
  assert.deepEqual(game.dialled, [], 'and dial nobody');
  assert.ok(over(game, 'RUN OVER', OVER_ITEMS) && offers(game, 'RUN OVER'), 'the window stands as it stood');
});

test('the name is set in the options, for the lists and for other players alike', async () => {
  const game = await gameOn({ net: fakeRelays(), name: ' eskabe ' });
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // OPTIONS / EXTRAS
  const settings = (name) => homed({ title: 'OPTIONS / EXTRAS', lines: [], items: ['MUSIC#4', 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL', 'HINTS ON', `NAME: ${name}`, 'TOP 10 AUTO ON', 'FEEDBACK', 'PRIVACY', 'INTRO', 'BACK'], gaps: [5, 7] });
  assert.ok(shows(game, settings('- - -'), 0));
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // NAME, the first of its group
  assert.equal(game.prompts.length, 1);
  assert.ok(shows(game, settings('ESKABE'), 5), 'the name he typed, tidied');
  assert.equal(lists(game).name, 'ESKABE');
  assert.deepEqual(game.dialled, [], 'naming oneself reaches out to nobody');
  press(game, 'ArrowDown', 'Enter');                            // TOP 10 AUTO
  assert.ok(shows(game, { ...settings('ESKABE'), items: settings('ESKABE').items.map((x) => (x === 'TOP 10 AUTO ON' ? 'TOP 10 AUTO OFF' : x)) }, 6));
  assert.equal(kept(game).settings.post, false);
});

// An address that is neither https nor localhost (the PC's address in the home network, say): the browser
// gives a page there no crypto.subtle, so no entry could be checked or signed. As the lobby does, the
// lists say what is missing instead of listening for ever, and nothing is dialled.
test('at an address that is neither https nor localhost TOP 10 and SUBMIT say what is missing, offer no wallet and dial nobody', async () => {
  // a browser that has linked a wallet elsewhere (under https), for the second half
  const purse = fakeWallet(2), keptThere = {}, bound = await link(purse.provider, postingKey(keptThere).pk), signed = purse.asked.length;
  const whole = Object.getOwnPropertyDescriptor(globalThis, 'crypto'), mine = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: (a) => mine.getRandomValues(a) } });
  try {
    const net = fakeRelays(), game = await gameOn({ net, chain: { holders: {} }, wallet: fakeWallet(1) });
    press(game, 'Enter');                                         // SINGLE PLAYER
    press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');  // TOP 10
    assert.ok(shows(game, TOP10(0, 'NEEDS HTTPS OR LOCALHOST', []), 0), 'TOP 10 says what is missing');
    game.frames(3 * SECOND);
    assert.ok(shows(game, TOP10(0, 'NEEDS HTTPS OR LOCALHOST', []), 0), 'and goes on saying it');
    press(game, 'Enter');
    assert.ok(shows(game, TOP10(1, 'NEEDS HTTPS OR LOCALHOST', []), 0), 'on every page');
    press(game, 'ArrowDown', 'Enter', 'Escape');                  // BACK, and out of SINGLE PLAYER
    await climbToday(game);
    press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // SUBMIT TOP 10
    const plain = homed({ title: 'SUBMIT - TOP 10', lines: [...ASK, 'NEEDS HTTPS OR LOCALHOST', ''], items: ['BACK'] });
    assert.ok(shows(game, plain, 0), 'SUBMIT says the same');
    game.frames(3 * SECOND);
    assert.ok(shows(game, plain, 0) && !shows(game, SUBMIT.choose(), 0), 'and offers no wallet, though there is one');
    assert.equal(game.listens('eip6963:announceProvider'), 0, 'it has not even looked for one');
    press(game, 'Enter');
    assert.ok(over(game, 'RUN OVER', OVER_ITEMS), 'BACK leads to the end of the run');
    assert.deepEqual(game.dialled, [], 'no relay was dialled');
    assert.equal(lists(game).link, undefined, 'and nothing is linked');
    // With a wallet linked it is the same: TOP 10 AUTO sends nothing at the end of the run and says nothing
    // of it, and SUBMIT offers no SEND that could sign nothing.
    const chain = { holders: { [purse.address]: 1 } };
    const tied = await gameOn({ net, chain, wallet: purse, stored: { [LISTS]: JSON.stringify({ ...keptThere, link: bound }) } });
    await climbToday(tied);
    tied.frames(3 * SECOND);
    await new Promise((done) => setTimeout(done, 100));
    const told = (words, ink) => { for (let n = 3; n <= 10; n++) { const L = layoutWindow(tied.picture, font, { title: 'RUN OVER', lines: Array(n).fill('X'), items: OVER_ITEMS, foot: 2 }); if (reads(tied, words, (tied.picture.w - textW(font, words)) >> 1, L.lineY + (n - 1) * 11, ink)) return true; } return false; };
    assert.ok(!told('TOP 10: SENDING...', UI.muted) && !told('TOP 10: NOT ENTERED', UI.muted) && !told('TOP 10: ENTERED', UI.good), 'TOP 10 AUTO has tried nothing: the end of the run says nothing of the lists');
    assert.deepEqual([tied.dialled, chain.asked || []], [[], []], 'no relay was dialled and no chain asked');
    press(tied, 'ArrowDown', 'ArrowDown', 'Enter');               // SUBMIT TOP 10
    tied.frames(2);
    const missing = () => shows(tied, plain, 0);
    assert.ok(missing(), 'SUBMIT with a wallet linked says what is missing too, and has its ways out alone: no SEND');
    tied.frames(3 * SECOND);
    await new Promise((done) => setTimeout(done, 100));
    assert.ok(missing());
    assert.deepEqual([tied.dialled, net.relay(RELAYS[0]).events.length, purse.asked.length - signed], [[], 0, 0], 'nothing is dialled, nothing sent, and the wallet is not asked');
    assert.deepEqual(lists(tied).link, bound, 'the link stays as it is');
  } finally { Object.defineProperty(globalThis, 'crypto', whole); }
});

// Suspected bug in src/main.js, found while the tests were sharpened on 2026-12-02 and not fixed:
// openSubmit() chooses the second item for a browser with a wallet linked and no name (there it
// is NAME). At an address without crypto.subtle the window has only BACK and HOME, and the
// second is HOME: one Enter leads to the title instead of back to the end of the run.
test('at such an address SUBMIT opens with BACK chosen, also for a browser with a wallet linked and no name', async () => {
  const purse = fakeWallet(2), keptThere = {}, bound = await link(purse.provider, postingKey(keptThere).pk);
  const whole = Object.getOwnPropertyDescriptor(globalThis, 'crypto'), mine = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: (a) => mine.getRandomValues(a) } });
  try {
    const game = await gameOn({ net: fakeRelays(), chain: { holders: { [purse.address]: 1 } }, wallet: purse, stored: { [LISTS]: JSON.stringify({ ...keptThere, link: bound }) } });
    await climbToday(game);
    press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // SUBMIT TOP 10
    game.frames(2);
    assert.ok(shows(game, homed({ title: 'SUBMIT - TOP 10', lines: [...ASK, 'NEEDS HTTPS OR LOCALHOST', ''], items: ['BACK'] }), 0), 'BACK is chosen');
    press(game, 'Enter');
    assert.ok(over(game, 'RUN OVER', OVER_ITEMS), 'and leads to the end of the run');
  } finally { Object.defineProperty(globalThis, 'crypto', whole); }
});
