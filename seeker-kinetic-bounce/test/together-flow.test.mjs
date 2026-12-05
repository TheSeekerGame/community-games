import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { makeFb, col, mix } from '../src/render/fb.js';
import { UI, HUD_H, BUTTON_X, BUTTON_Y, wrap, drawWindow, drawCard } from '../src/render/hud.js';
import { KEY } from '../src/store.js';
import { RELAYS, postingKey, Pool } from '../src/net/nostr.js';
import { Room, Lobby, MAX_PLAYERS, aliasOf } from '../src/net/room.js';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';
import { fakeRelays, fakeRtc } from '../tools/fake-net.mjs';

// Climbing together in the game itself: main.js in the browser made of fakes meets another
// player, a room that this test drives, over relays in memory and direct connections made
// of fakes (tools/fake-net.mjs). Nothing here reaches a real relay or another machine.
const { font } = loadArt();
const SECOND = 12, INTRO = { [KEY]: JSON.stringify({ intro: true }) };
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.face, UI.edge, UI.dim, UI.line].map(col));      // the last: the ways out at a window's foot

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
const panel = (game, title, words) => stands(game, (probe) => drawCard(probe, font, { sign: null, title, text: words }, T.CARD_TICKS >> 1), new Set([UI.bright, UI.muted].map(col)));
function inRun(game) {
  const pic = game.picture, marks = [[0, UI.panel], [HUD_H * pic.w + 90, UI.line], [(BUTTON_Y + 5) * pic.w + pic.w + BUTTON_X.title + 1, UI.face]];      // the house: a climb together has no other button
  const flashed = (hex) => mix(col(hex), col('#F5FAFD'), 0.85);
  return marks.every(([i, hex]) => pic.px[i] === col(hex)) || marks.every(([i, hex]) => pic.px[i] === flashed(hex));
}
function press(game, ...codes) { for (const code of codes) { game.key(code); game.frames(1); } }
async function until(game, what, cond, seconds = 10) {
  for (let i = 0; i < seconds * 100; i++) {
    if (cond()) return;
    await new Promise((done) => setTimeout(done, 10));
    game.frames(1);
  }
  assert.fail(`waited in vain for ${what}`);
}

// The player of these tests has set no name: he goes by the one his browser's key for rooms (rk) gives him.
const SK = '11'.repeat(32), ME = aliasOf(postingKey({ sk: SK }).pk), KEYED = { ...INTRO, 'seeker-kinetic-bounce:lists': JSON.stringify({ rk: SK }) };

// The windows as the game draws them.
const says = (str) => wrap(font, str, 180 - 36);
const ABOUT = [...says('Climb the same shaft at the same time. The fog follows whoever leads. Nothing counts here.'), '', ...says("Players connect directly: they can see each other's IP address."), ''];
// The ways out stand in one row at the foot of the lobby: BACK, and beside it HOME. One item
// says how the open games stand, and leads to all of them when there are any: LISTENING...,
// NO OPEN GAMES or JOIN OPEN GAMES; below it, set apart, the first three to enter at once.
// state: one of those three, or a note that stands in the line above the items (join: what
// the item says then).
const JOINS = ['LISTENING...', 'NO OPEN GAMES', 'JOIN OPEN GAMES'];
const LOBBY = (state, games = [], name = ME, join = games.length ? JOINS[2] : JOINS[1]) => ({
  title: 'BATTLE ROYALE (PvP)', lines: [...ABOUT, JOINS.includes(state) ? '' : state],
  items: ['AGAINST BOTS', 'HOST A GAME', 'HOST PRIVATELY', 'ENTER A CODE', `NAME: ${name}`, JOINS.includes(state) ? state : join, ...Array.from({ length: 3 }, (_, i) => games[i] || '- - -'), 'BACK', 'HOME'], gaps: [6], foot: 2,
});
// The window of all open games: eight places, so that nothing moves under the player's choice.
const GAMES = (state, games = []) => ({ title: 'OPEN GAMES', lines: [state], items: [...Array.from({ length: 8 }, (_, i) => games[i] || '- - -'), 'BACK', 'HOME'], foot: 2 });
const row = (i, name, value, own = false) => ({ rank: String(i + 1), name, value, own });
const pad = (rows) => [...rows, ...Array(MAX_PLAYERS - rows.length).fill(null)];
const ROOM = (code, what, rows, items, note = '') => ({ title: 'BATTLE ROYALE (PvP)', lines: [`CODE  ${code}`, what, note], rows: pad(rows), items });
const BUSY = (code, what) => ({ title: 'BATTLE ROYALE (PvP)', lines: [code, what], items: ['LEAVE'] });
// At its foot LEAVE (to the lobby) and HOME.
const OVER = (line, rows, items = ['ROOM', 'LEAVE']) => ({ title: 'CLIMB OVER', lines: [line, ''], rows: pad(rows), items: [...items, 'HOME'], foot: 2 });
// A climb together has no pause: it can only be left, and the game asks first, RESUME chosen.
const LEAVE = { title: 'LEAVE?', lines: ['The climb goes on', 'without you.'], items: ['LEAVE', 'RESUME'] };

// A game with the net of this test, and the other player: a room of his own on the same net.
async function meet(options = {}) {
  const net = fakeRelays(), rtc = fakeRtc();
  const game = await openGame({ search: '', told: true, net, rtc, stored: KEYED, ...options });
  game.frames(1);
  const other = new Room({ pool: new Pool(RELAYS), key: postingKey({}), rules: T.RULES, name: 'ANNA', rtc: () => new rtc.RTCPeerConnection() });
  other.heard = [];
  other.onData = (from, msg) => other.heard.push(msg);
  return { net, rtc, game, other };
}
// Whether the lobby is shown with item i chosen, whatever the open games are now.
const lobbyAt = (game, i) => [LOBBY('LISTENING...'), LOBBY('NO OPEN GAMES'), LOBBY('JOIN OPEN GAMES', ['AMBER-FOX-27  1/4'])].some((win) => shows(game, win, i));
const toLobby = (game) => press(game, 'ArrowDown', 'Enter', 'ArrowDown');      // the lobby, and HOST A GAME chosen (AGAINST BOTS stands first)
// What the other player says of himself in the climb of a shaft (c), far above or out.
const word = (y, m, a, c) => ({ t: 's', x: 90, y, m, h: 3, a, p: 'u', l: false, c });

test('the first way into the net says so before anything is dialled, once: BACK dials nothing, CONNECT goes on and is kept', async () => {
  const { game } = await meet({ told: false });
  const GATE = (title, bots = false) => ({ title, lines: [...says('TOP 10 and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address.'), '', 'Said once. PRIVACY has more.'], items: ['CONNECT', ...(bots ? ['AGAINST BOTS'] : []), 'PRIVACY', 'BACK', 'HOME'], foot: 2 });
  press(game, 'ArrowDown', 'Enter');
  assert.ok(shows(game, GATE('BATTLE ROYALE (PvP)', true), 0), 'the battle royale: first what it reaches, and the bots, which reach nothing');
  assert.deepEqual(game.dialled, [], 'nothing is dialled yet');
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');  // BACK
  assert.deepEqual(game.dialled, [], 'BACK dials nothing');
  assert.equal(JSON.parse(game.store.get('seeker-kinetic-bounce:lists')).told, undefined, 'and nothing of it is kept');
  press(game, 'ArrowUp', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // SINGLE PLAYER, TOP 10
  assert.ok(shows(game, GATE('TOP 10'), 0), 'TOP 10 says the same, under its own name, and without the bots');
  assert.deepEqual(game.dialled, [], 'and has dialled nothing either');
  press(game, 'Escape');
  press(game, 'Escape', 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter');      // the title, the codex, its TOP 10
  assert.ok(shows(game, GATE('TOP 10'), 0), 'TOP 10 in the codex says it as well');
  assert.deepEqual(game.dialled, [], 'and has dialled nothing');
  press(game, 'Escape');
  press(game, 'Escape', 'ArrowUp', 'Enter', 'Enter');          // the title with the codex chosen, BATTLE ROYALE, CONNECT
  assert.ok(shows(game, LOBBY('LISTENING...'), 0), 'CONNECT goes on into the lobby');
  assert.equal(JSON.parse(game.store.get('seeker-kinetic-bounce:lists')).told, true, 'that it was said is kept');
  press(game, 'Escape', 'Enter');
  assert.ok(shows(game, LOBBY('LISTENING...'), 0), 'the next time the lobby opens at once');
});

test('BATTLE ROYALE on the title opens the lobby: what it is, that players connect directly, three ways in; nothing is dialled before', async () => {
  const { net, game } = await meet();
  assert.deepEqual(game.dialled, [], 'the title dials nothing');
  toLobby(game);
  assert.ok(shows(game, LOBBY('LISTENING...'), 1), 'the lobby, listening');
  await until(game, 'the relays', () => shows(game, LOBBY('NO OPEN GAMES'), 1));
  assert.deepEqual([...new Set(game.dialled)].sort(), [...RELAYS].sort());
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // NO OPEN GAMES
  assert.ok(shows(game, LOBBY('NO OPEN GAMES'), 5), 'without a game the item leads nowhere');
  press(game, 'Escape');
  await until(game, 'the connections to close', () => net.opened() === 0);
  press(game, 'Enter');                                         // BATTLE ROYALE stays chosen
  assert.ok(shows(game, LOBBY('LISTENING...'), 0));
  press(game, 'ArrowUp', 'ArrowUp');
  assert.ok(shows(game, LOBBY('LISTENING...'), 9), 'BACK, the item before HOME');
  press(game, 'Enter');
  await until(game, 'the connections to close', () => net.opened() === 0);
  press(game, 'Enter');
  assert.ok(shows(game, LOBBY('LISTENING...'), 0), 'BACK has led to the title, BATTLE ROYALE chosen there: one more Enter opens the lobby anew');
  assert.equal(game.store.get(KEY), INTRO[KEY], 'looking stores nothing in the game');
});

test('a guest finds an open game in the lobby, comes in, climbs when the host begins, is caught by the fog of the leader, and sees the order of the climb', async () => {
  const { game, other } = await meet();
  await other.host('AMBER-FOX-27', true);
  toLobby(game);
  await until(game, 'the open game', () => shows(game, LOBBY('JOIN OPEN GAMES', ['AMBER-FOX-27  1/4']), 1));
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // JOIN OPEN GAMES
  assert.ok(shows(game, GAMES('CHOOSE A GAME', ['AMBER-FOX-27  1/4']), 0), 'JOIN OPEN GAMES is an item: it shows every open game');
  press(game, 'ArrowDown', 'Enter');                            // a place without a game
  assert.ok(shows(game, GAMES('CHOOSE A GAME', ['AMBER-FOX-27  1/4']), 1), 'an empty place enters nothing');
  press(game, 'Escape');
  assert.ok(shows(game, LOBBY('JOIN OPEN GAMES', ['AMBER-FOX-27  1/4']), 5), 'BACK: the lobby, JOIN OPEN GAMES chosen');
  press(game, 'Enter', 'Enter');                                // JOIN OPEN GAMES, the first of them
  assert.ok(shows(game, BUSY('AMBER-FOX-27', 'KNOCKING...'), 0));
  const here = [row(0, 'ANNA', 'HOST'), row(1, ME, 'YOU', true)];
  await until(game, 'the room', () => shows(game, ROOM('AMBER-FOX-27', 'WAITING FOR THE HOST', here, ['LEAVE']), 0));
  assert.equal(other.players.length, 2);
  // a start from someone who is not the host begins nothing
  other.send({ t: 'start', seed: 5, from: 'someone' });
  other.lock();
  other.send({ t: 'start', seed: 5 });
  await until(game, 'the climb', () => inRun(game));
  for (let i = 0; i < 6 && !panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'); i++) game.frames(1);
  assert.ok(panel(game, 'BATTLE ROYALE (PvP)', 'The fog follows the leader'), 'a panel says what this is');
  await until(game, 'his first words', () => other.heard.filter((m) => m.t === 's').length >= 3);
  const mine = other.heard.find((m) => m.t === 's');
  assert.deepEqual([mine.a, mine.h, mine.m, mine.p], [true, T.HEARTS, 0, 'r'], 'he says where he stands');
  // there is no pause and no restart: P and Esc only ask whether he leaves, and the display has the house alone
  const face = (what) => game.picture.px[(BUTTON_Y + 5) * game.picture.w + game.picture.w + BUTTON_X[what] + 1] === col(UI.face);
  assert.deepEqual([face('title'), face('restart'), face('pause')], [true, false, false], 'no button for a new run, none for a pause');
  press(game, 'KeyR');
  assert.ok(inRun(game), 'R begins nothing anew');
  press(game, 'KeyH');
  assert.ok(inRun(game), 'nor does the help stop the climb');
  // His next words, a few of them: what he says of himself goes out whether his run runs or not,
  // but only a run that runs turns his rock under him.
  const next = async (what, n = 4) => {
    const from = other.heard.length + 1;                        // (one word may still be on its way)
    await until(game, what, () => other.heard.length >= from + n);
    return other.heard.slice(from).filter((m) => m.t === 's');
  };
  const turning = (words) => new Set(words.map((m) => `${m.x} ${m.y} ${m.n}`)).size > 1;
  press(game, 'KeyP');
  assert.ok(shows(game, LEAVE, 1), 'P asks whether he leaves, RESUME chosen');
  assert.ok(turning(await next('his words under the question')), 'the climb goes on under the question: his rock turns on');
  press(game, 'Enter');
  assert.ok(inRun(game), 'RESUME: he climbs on');
  press(game, 'Escape');
  assert.ok(shows(game, LEAVE, 1), 'Esc asks the same');
  press(game, 'Escape');
  assert.ok(inRun(game));
  // a window that loses its focus pauses nothing either
  game.blur();
  game.frames(2);
  assert.ok(turning(await next('his words after the window lost its focus')), 'the browser window loses its focus: the climb goes on');
  // the question takes the button away: a rock he was winding up lets him go nowhere
  game.down('Space');
  game.frames(4);
  press(game, 'KeyP');
  assert.ok(shows(game, LEAVE, 1), 'P while he holds the button');
  game.up('Space');
  const held = await next('his words after the question took the button');
  assert.ok(held.every((m) => m.p === 'r'), `he stands on his rock still: the question launched nothing (${held.map((m) => m.p).join(' ')})`);
  press(game, 'Enter');
  // where pause and arrow stand in a run of his own there is nothing here: a tap there is a tap on the picture, and launches
  game.tap(game.picture.w + BUTTON_X.pause + 5, BUTTON_Y + 5);
  await until(game, 'the launch of a tap where the pause button would stand', () => other.heard.slice(-3).some((m) => m.t === 's' && m.p !== 'r'), 4);
  assert.ok(!shows(game, LEAVE, 1), 'and it asks nothing');
  // a key held while the window loses its focus: its keyup goes elsewhere. The game lets the
  // button go, without a launch, and the next tap launches as ever.
  await until(game, 'him standing again', () => { const s = other.heard.filter((m) => m.t === 's'); return s.length && s[s.length - 1].p === 'r'; }, 6);
  game.down('Space');
  game.frames(4);
  game.blur();
  game.frames(2);
  const away = await next('his words after the window lost its focus while he held the button');
  assert.ok(away.every((m) => m.p === 'r'), `losing the focus launches nothing (${away.map((m) => m.p).join(' ')})`);
  game.tap(game.picture.w >> 1, game.picture.h >> 1);
  await until(game, 'the launch of a tap after the focus was lost', () => other.heard.slice(-3).some((m) => m.t === 's' && m.p !== 'r'), 4);
  // the other one leads far above: the fog comes for him, and he looks at the question all the while
  press(game, 'KeyP');
  assert.ok(shows(game, LEAVE, 1));
  const sounds = game.sound.ctx.nodes.length;                   // every sound is made of new nodes
  const lead = setInterval(() => other.send(word(mine.y - 3000, 500, true, 5)), 60);
  try {
    await until(game, 'the end of his climb', () => other.heard.some((m) => m.t === 's' && m.a === false), 90);
    const fell = other.heard.find((m) => m.t === 's' && m.a === false);      // the geysers threw him a few metres up on the way
    // (measured at 1171363: 118 nodes for the fog's warning, three hearts and his end; a climb that is silent under the question makes none)
    assert.ok(game.sound.ctx.nodes.length >= sounds + 30, `the climb is heard under the question as well: the fog took his hearts aloud (${game.sound.ctx.nodes.length - sounds} nodes of sound were made)`);
    const order = [row(0, 'ANNA', '500 m'), row(1, ME, `${fell.m} m`, true)];
    for (let i = 0; i < 3 * SECOND && !shows(game, OVER('THE OTHERS CLIMB ON', order), 0); i++) game.frames(1);
    assert.ok(!shows(game, LEAVE, 1), 'who is out is asked nothing more: the end of the climb takes the place of the question');
    assert.ok(shows(game, OVER('THE OTHERS CLIMB ON', order), 0), 'the order of the climb: the one who still climbs is first');
    assert.equal(fell.h, 0, 'every heart went to the fog');
    assert.equal(JSON.parse(game.store.get(KEY)).best, undefined, 'nothing of a climb together is kept as a best');
  } finally { clearInterval(lead); }

  // back to the room, another climb: this time the other one falls, and he is the last one climbing
  game.frames(SECOND);
  press(game, 'Enter');
  assert.ok(shows(game, ROOM('AMBER-FOX-27', 'WAITING FOR THE HOST', here, ['LEAVE']), 0), 'ROOM leads back to the room');
  other.send({ t: 'start', seed: 6 });
  await until(game, 'the second climb', () => inRun(game));
  other.send(word(-100, 30, true, 6));
  other.send(word(-100, 30, false, 6));
  await until(game, 'his win', () => shows(game, OVER('*YOU OUTCLIMBED THEM ALL', [row(0, ME, '0 m', true), row(1, 'ANNA', '30 m')]), 0), 20);
  game.frames(SECOND);

  // a third climb: while he dies nothing asks him whether he leaves
  press(game, 'Enter');                                         // ROOM
  other.send({ t: 'start', seed: 7 });
  await until(game, 'the third climb', () => inRun(game) && !shows(game, ROOM('AMBER-FOX-27', 'WAITING FOR THE HOST', here, ['LEAVE']), 0));
  const heard = other.heard.length;
  const fall = () => other.heard.slice(heard).find((m) => m.t === 's' && m.a === false);
  const above = setInterval(() => other.send(word(mine.y - 3000, 500, true, 7)), 60);
  try {
    await until(game, 'the end of his third climb', () => !!fall(), 90);
    press(game, 'KeyP');                                        // he has just lost his last heart; the end is not shown yet
    assert.ok(!shows(game, LEAVE, 1), 'P while he dies asks nothing');
    press(game, 'Escape');
    assert.ok(!shows(game, LEAVE, 1), 'nor does Esc');
    const order = [row(0, 'ANNA', '500 m'), row(1, ME, `${fall().m} m`, true)];
    let frames = 0;
    for (; frames < 3 * SECOND && !shows(game, OVER('THE OTHERS CLIMB ON', order), 0); frames++) game.frames(1);
    assert.ok(shows(game, OVER('THE OTHERS CLIMB ON', order), 0), 'the end of the climb comes by itself');
    assert.ok(frames >= 3, `and both keys came before it, while he died (the end was shown ${frames} frames after them)`);
  } finally { clearInterval(above); }
  game.frames(SECOND);
  press(game, 'ArrowDown', 'Enter');                            // LEAVE
  await until(game, 'the host to see him go', () => other.players.length === 1);
  await until(game, 'the lobby', () => lobbyAt(game, 5));
  assert.ok(!lobbyAt(game, 0), 'LEAVE: out of the room, into the lobby, JOIN OPEN GAMES chosen (the way he came in)');
  await other.leave();
});

test('a player still in the last climb is not heard in the next: his words pull no fog over those who climb again', async () => {
  const { game, rtc, other: anna } = await meet({ name: 'AMBER-FOX-27' });
  const ben = new Room({ pool: new Pool(RELAYS), key: postingKey({}), rules: T.RULES, name: 'BEN', rtc: () => new rtc.RTCPeerConnection() });
  await anna.host('AMBER-FOX-27', false);
  await ben.join('AMBER-FOX-27');
  await until(game, 'BEN in the room', () => ben.state === 'in');
  toLobby(game);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // ENTER A CODE
  await until(game, 'the game in the room', () => anna.players.length === 3);
  const said = [];                                              // what the game says of itself
  anna.onData = (from, m) => { if (m.t === 's' && from !== ben.me) said.push(m); };
  anna.lock();
  anna.send({ t: 'start', seed: 5 });
  await until(game, 'the first climb', () => said.length > 3);
  assert.equal(said.at(-1).c, 5, 'he says which climb he is in');
  // ANNA leads far above until the fog has ended the game's climb; then she falls too, and BEN climbs on in it
  const lead = setInterval(() => anna.send(word(-60000, 500, true, 5)), 60);
  try { await until(game, 'the end of the first climb', () => !said.at(-1).a, 90); } finally { clearInterval(lead); }
  anna.send(word(-60000, 500, false, 5));
  await until(game, 'the second climb', () => { anna.send({ t: 'start', seed: 6 }); return said.at(-1).a && said.at(-1).c === 6; });      // the start is heard once the end of the climb is shown
  // ANNA climbs the second one beside him; BEN, still in the first, tells of his height far above
  const talk = setInterval(() => { anna.send(word(said.at(-1).y, 0, true, 6)); ben.send(word(-40000, 900, true, 5)); }, 60);
  try {
    for (let i = 0; i < 8 * SECOND; i++) { if (i % 4 === 0) await new Promise((done) => setTimeout(done, 10)); game.frames(1); }
    assert.ok(said.at(-1).a && said.at(-1).h === T.HEARTS, `the fog has not come for him: ${said.at(-1).h} hearts after 8 s`);
    assert.ok(inRun(game), 'and he climbs on');
  } finally { clearInterval(talk); }
  await anna.leave(); await ben.leave();
});

// A page that draws nothing says nothing: a tab behind others, a phone with another app in front.
// Who has said nothing for a while the others give up (together.js). Before he could, on his
// return, give them up in turn and see a win that is none, he is out himself and says so.
test('a page that drew nothing for longer than the others wait is out of the climb: it says so, tells the others, and wins nothing', async () => {
  const { game, other } = await meet();
  await other.host('AMBER-FOX-27', true);
  toLobby(game);
  await until(game, 'the open game', () => shows(game, LOBBY('JOIN OPEN GAMES', ['AMBER-FOX-27  1/4']), 1));
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'Enter');      // JOIN OPEN GAMES, the first of them
  await until(game, 'the room', () => other.players.length === 2);
  other.lock();
  other.send({ t: 'start', seed: 5 });
  await until(game, 'the climb', () => inRun(game));
  const heard = () => new Promise((done) => setTimeout(done, 20));      // a word is on its way a moment
  other.send(word(-100, 30, true, 5)); await heard();
  game.frames(SECOND);
  // two seconds without a frame cost nothing
  other.send(word(-100, 30, true, 5)); await heard();
  game.frames(1, 2000);
  game.frames(SECOND);
  assert.ok(inRun(game), 'after two seconds away he climbs on');
  // eight seconds: the others have given him up, and he has heard nothing of ANNA since
  other.send(word(-100, 30, true, 5)); await heard();
  game.hide();
  game.frames(1, 8000);
  game.show();
  const order = [row(0, 'ANNA', '30 m'), row(1, ME, '0 m', true)];
  await until(game, 'the end of his climb', () => shows(game, OVER('YOU WERE AWAY TOO LONG', order), 0), 20);
  assert.ok(!shows(game, OVER('*YOU OUTCLIMBED THEM ALL', order), 0) && !shows(game, OVER('*YOU OUTCLIMBED THEM ALL', [order[1], order[0]]), 0), 'and no win');
  await until(game, 'his word that he is out', () => other.heard.some((m) => m.t === 's' && m.c === 5 && m.a === false));
  await other.leave();
});

test('the host leaves while a guest looks at the end of the climb with LEAVE chosen: LEAVE stays chosen, ROOM gone, and Enter leads into the lobby', async () => {
  const { game, other } = await meet();
  await other.host('AMBER-FOX-27', true);
  toLobby(game);
  await until(game, 'the open game', () => shows(game, LOBBY('JOIN OPEN GAMES', ['AMBER-FOX-27  1/4']), 1));
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'Enter');      // JOIN OPEN GAMES, the first of them
  await until(game, 'the room', () => other.players.length === 2);
  other.lock();
  other.send({ t: 'start', seed: 5 });
  await until(game, 'the climb', () => inRun(game));
  other.send(word(-100, 30, true, 5));
  other.send(word(-100, 30, false, 5));                         // the host is out: the guest is the last one climbing
  const order = [row(0, ME, '0 m', true), row(1, 'ANNA', '30 m')];
  await until(game, 'his win', () => shows(game, OVER('*YOU OUTCLIMBED THEM ALL', order), 0), 20);
  game.frames(SECOND);
  press(game, 'ArrowDown');
  assert.ok(shows(game, OVER('*YOU OUTCLIMBED THEM ALL', order), 1), 'LEAVE is chosen, the second of three');
  await other.leave();                                          // the room is gone: there is no way back into it
  await until(game, 'the window to offer LEAVE and HOME alone', () => shows(game, OVER('*YOU OUTCLIMBED THEM ALL', order, ['LEAVE']), 0));
  assert.ok(!shows(game, OVER('*YOU OUTCLIMBED THEM ALL', order, ['LEAVE']), 1), 'LEAVE stays chosen, not HOME, which stands where it stood');
  press(game, 'Enter');
  assert.equal(game.page.msg.hidden, true, 'Enter on LEAVE does not stop the game');
  await until(game, 'the lobby', () => lobbyAt(game, 5));
  assert.ok(!lobbyAt(game, 0), 'LEAVE has led into the lobby, JOIN OPEN GAMES chosen');
});

test('in a room a browser goes by a key of its own, not by the key that signs its entries on the lists', async () => {
  const LISTS = 'seeker-kinetic-bounce:lists', LISTED = '22'.repeat(32), listed = postingKey({ sk: LISTED }).pk;
  // a browser that has a key for the lists (a wallet may be linked to it), and has never been in a room
  const { game, other } = await meet({ stored: { ...INTRO, [LISTS]: JSON.stringify({ sk: LISTED }) } });
  const seen = [];                                              // every key that signs what the relays carry for this game, but the host's own
  const knock = other._knock.bind(other);
  other._knock = (ev) => { if (ev.pubkey !== other.key.pk) seen.push(ev.pubkey); return knock(ev); };
  await other.host('AMBER-FOX-27', true);
  toLobby(game);
  const kept = () => JSON.parse(game.store.get(LISTS));
  assert.equal(kept().sk, LISTED, 'the key of the lists stays as it is');
  assert.match(kept().rk, /^[0-9a-f]{64}$/, 'the lobby makes a key for rooms, and keeps it');
  assert.notEqual(kept().rk, LISTED);
  const mine = postingKey({ sk: kept().rk }).pk, name = aliasOf(mine);
  await until(game, 'the open game', () => shows(game, LOBBY('JOIN OPEN GAMES', ['AMBER-FOX-27  1/4'], name), 1));      // his name for others comes from that key
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'Enter');      // JOIN OPEN GAMES, the first of them
  await until(game, 'the room', () => other.players.length === 2);
  assert.deepEqual([other.players[1].id, other.players[1].name], [mine.slice(0, 12), name], 'the host knows him by the key for rooms');
  assert.ok(seen.length > 0 && seen.every((pk) => pk === mine), 'his knock was signed with it');
  assert.ok(!seen.includes(listed), 'and none with the key of the lists: nothing in a room points to a wallet');
  press(game, 'Enter');                                         // LEAVE
  await until(game, 'the host to see him go', () => other.players.length === 1);
  press(game, 'Escape');
  press(game, 'Enter');                                         // the title, and the lobby once more
  assert.equal(postingKey({ sk: kept().rk }).pk, mine, 'the key for rooms stays his');
  await other.leave();
});

test('a host opens a game, sees who comes, and begins the climb for all; alone he begins nothing', async () => {
  const { net, game, other } = await meet();
  toLobby(game);
  await until(game, 'the relays', () => shows(game, LOBBY('NO OPEN GAMES'), 1));
  press(game, 'Enter');                                         // HOST A GAME
  const lobby = new Lobby({ pool: new Pool(RELAYS), rules: T.RULES });
  lobby.open();
  await until(game, 'the game in the lobby', () => lobby.list().length === 1);
  const { code } = lobby.list()[0];
  assert.match(code, /^[A-Z]+-[A-Z]+-\d\d$/);
  const alone = [row(0, ME, 'YOU', true)];
  await until(game, 'the room', () => shows(game, ROOM(code, 'OPEN TO ALL', alone, ['START', 'LEAVE']), 0));
  press(game, 'Enter');
  assert.ok(shows(game, ROOM(code, 'OPEN TO ALL', alone, ['START', 'LEAVE'], 'NOBODY ELSE IS HERE YET'), 0), 'START alone begins nothing');
  await other.join(code);
  const both = [row(0, ME, 'YOU', true), row(1, 'ANNA', '')];
  await until(game, 'the guest', () => shows(game, ROOM(code, 'OPEN TO ALL', both, ['START', 'LEAVE'], 'NOBODY ELSE IS HERE YET'), 0));
  await until(game, 'the count in the lobby', () => lobby.list()[0].n === 2);
  press(game, 'Enter');                                         // START
  assert.ok(inRun(game), 'the host climbs');
  await until(game, 'the start for the guest', () => other.heard.some((m) => m.t === 'start'));
  const start = other.heard.find((m) => m.t === 'start');
  assert.ok(Number.isInteger(start.seed) && start.seed >= 0 && start.seed < 2 ** 32, 'everyone is told the shaft');
  await until(game, 'the lobby to forget the game', () => lobby.list().length === 0, 20);
  press(game, 'KeyT', 'KeyT');                                  // the host gives up: the room closes for all
  await until(game, 'the guest to be told', () => other.state === 'gone');
  assert.equal(other.why, 'closed');
  lobby.pool.stop();
  await until(game, 'the connections to close', () => net.opened() === 0);
});

test('a private game is entered by its code; what is no code is told, and a browser without direct connections says so', async () => {
  const { game, other } = await meet({ name: ' amber fox 27 ' });
  await other.host('AMBER-FOX-27', false);
  toLobby(game);
  await until(game, 'the relays', () => shows(game, LOBBY('NO OPEN GAMES'), 1));      // a private game is not in the lobby
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // ENTER A CODE
  assert.equal(game.prompts.length, 1);
  const here = [row(0, 'ANNA', 'HOST'), row(1, ME, 'YOU', true)];
  await until(game, 'the room', () => shows(game, ROOM('AMBER-FOX-27', 'WAITING FOR THE HOST', here, ['LEAVE']), 0));
  press(game, 'Enter');                                         // LEAVE
  await until(game, 'the host to see him go', () => other.players.length === 1);
  assert.ok(shows(game, LOBBY('NO OPEN GAMES'), 3), 'LEAVE leads back to the lobby, ENTER A CODE chosen: the way he came in');
  await other.leave();

  const odd = await meet({ name: 'let me in' });
  toLobby(odd.game);
  press(odd.game, 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(odd.game, LOBBY('THAT IS NO CODE', [], ME, 'LISTENING...'), 3));
  // the name the others see is set here, tidied like the name on the lists, and kept
  press(odd.game, 'ArrowDown', 'Enter');
  assert.ok(shows(odd.game, LOBBY('LISTENING...', [], 'LET ME IN'), 4) && !shows(odd.game, LOBBY('THAT IS NO CODE', [], 'LET ME IN', 'LISTENING...'), 4), 'and what was said of the code goes with the next thing he does');
  assert.equal(JSON.parse(odd.game.store.get('seeker-kinetic-bounce:lists')).name, 'LET ME IN');
  await odd.other.host('DEEP-OWL-41', true);
  await until(odd.game, 'the open game', () => shows(odd.game, LOBBY('JOIN OPEN GAMES', ['DEEP-OWL-41  1/4'], 'LET ME IN'), 4));
  press(odd.game, 'ArrowDown', 'ArrowDown', 'Enter');           // past JOIN OPEN GAMES: the first game below it, entered at once
  await until(odd.game, 'the host to know his name', () => odd.other.players.length === 2);
  assert.equal(odd.other.players[1].name, 'LET ME IN');
  await odd.other.leave();

  const net = fakeRelays(), old = await openGame({ search: '', told: true, net, stored: KEYED });      // no direct connections
  old.frames(1);
  toLobby(old);
  assert.ok(shows(old, LOBBY('THIS BROWSER CANNOT CONNECT', [], ME, 'LISTENING...'), 1));
  press(old, 'Enter');
  assert.ok(shows(old, LOBBY('THIS BROWSER CANNOT CONNECT', [], ME, 'LISTENING...'), 1), 'and hosts nothing');

  // An address that is neither https nor localhost (the PC's address in the home network, say): the browser
  // gives a page there no crypto.subtle, and nothing could be signed or sealed. The lobby says so and hosts nothing.
  const whole = Object.getOwnPropertyDescriptor(globalThis, 'crypto'), mine = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: (a) => mine.getRandomValues(a) } });
  try {
    const plain = await meet();
    toLobby(plain.game);
    assert.ok(shows(plain.game, LOBBY('NEEDS HTTPS OR LOCALHOST', [], ME, 'NO OPEN GAMES'), 1), 'it says what is missing, and that there is no game to enter here');
    assert.deepEqual(plain.game.dialled, [], 'nobody is dialled: no game could be entered from here');
    press(plain.game, 'Enter');
    assert.ok(shows(plain.game, LOBBY('NEEDS HTTPS OR LOCALHOST', [], ME, 'NO OPEN GAMES'), 1), 'and opens no room that would never open');
    assert.deepEqual(plain.game.dialled, []);
  } finally { Object.defineProperty(globalThis, 'crypto', whole); }
});
