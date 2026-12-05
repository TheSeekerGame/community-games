import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFb, col } from '../src/render/fb.js';
import { UI, wrap, drawWindow } from '../src/render/hud.js';
import { KEY, defaults } from '../src/store.js';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';
import { fakeRelays, fakeWallet } from '../tools/fake-net.mjs';

// The game open in two tabs of one browser: they share one storage, and each would write back
// what it read when it opened, over what the other has saved since. So only the tab opened last
// keeps the progress; the other one stands aside until the player takes the game back there.
// The tabs tell each other on a channel of the browser; nothing of that is stored. The other
// tab is played by the test: it speaks on that channel and writes to the storage as a tab of
// the game does.
const { font } = loadArt();
const SECOND = 12, LISTS = 'seeker-kinetic-bounce:lists', CHANNEL = 'seeker-kinetic-bounce';
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.face, UI.edge, UI.dim, UI.line].map(col));
function stands(game, draw) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h);
  draw(probe);
  let n = 0;
  for (let i = 0; i < probe.px.length; i++) {
    if (!INKS.has(probe.px[i])) continue;
    if (pic.px[i] !== probe.px[i]) return false;
    n++;
  }
  return n > 0;
}
const shows = (game, win, sel = 0) => stands(game, (probe) => drawWindow(probe, font, win, sel, Math.floor(game.now * 12 / 1000)));
function press(game, ...codes) { for (const code of codes) { game.key(code); game.frames(1); } }
// Lets frames pass, and a wallet its own time, until something holds.
async function until(game, what, cond, seconds = 12) {
  for (let i = 0; i < seconds * 100; i++) {
    if (cond()) return;
    await new Promise((done) => setTimeout(done, 10));
    game.frames(1);
  }
  assert.fail(`waited in vain for ${what}`);
}
// The window LINK A WALLET with the wallets to choose (as in test/privacy.test.mjs).
const says = (p) => wrap(font, p, 180 - 36);
const ASK = ['Only holders of a SEEKER NET seeker enter the lists.', 'Your wallet shares its address and signs one message. That is free and no transaction: it moves nothing.', 'Public for good: your address, your name, the result and the inputs of every run you enter.'].flatMap((p) => [...says(p), '']);
const CHOOSE = { title: 'LINK A WALLET', lines: [...ASK, 'CHOOSE YOUR WALLET', ''], items: ['BROWSER WALLET', 'BACK', 'HOME'], foot: 2 };
const toPrivacy = (game) => press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // the last item of the title
const ASIDE = { title: 'ANOTHER TAB', lines: ['The game goes on', 'in another tab.', '', 'Only one tab at a time', 'keeps your progress.'], items: ['PLAY HERE'] };
const kept = (game) => JSON.parse(game.store.get(KEY));
// What the other tab has saved: a best of its own, the music turned down, a name for the lists.
const THEIRS = { ...defaults(), best: { score: 50000, height: 900, stage: 6, medal: 'silver' }, intro: true };
THEIRS.settings = { ...THEIRS.settings, music: 1 };

test('a tab of the game says it is here as it opens, and every time it takes the game back; nothing of that is stored', async () => {
  const game = await openGame({ stored: { [KEY]: JSON.stringify({ intro: true }) } });
  assert.equal(game.broadcast.length, 1, 'the tab that opens keeps the game, and says so once');
  const [{ name, data }] = game.broadcast;
  assert.equal(name, CHANNEL);
  assert.match(data.here, /^[0-9a-z]{4,}$/, 'a random word of this tab');
  game.otherTab({ here: 'other' });
  game.frames(2);
  press(game, 'Enter');                                         // PLAY HERE
  assert.deepEqual(game.broadcast.map((b) => b.data), [data, data], 'taken back: the other tab is told, by the same word');
  assert.deepEqual([...game.store.keys()], [KEY], 'no word of the tabs is stored');
});

test('when another tab opens the game, this one stands aside: its run is let go, it saves nothing, and only PLAY HERE leads on', async () => {
  const game = await openGame({ stored: { [KEY]: JSON.stringify({ intro: true }), [LISTS]: JSON.stringify({ name: 'MINE' }) } });
  press(game, 'Enter');                                         // a run of seed 1
  game.frames(SECOND);
  press(game, 'Space');
  game.frames(SECOND);
  // the other tab opens: it says it is here and saves what it has
  game.otherTab({ here: 'other' });
  game.store.set(KEY, JSON.stringify(THEIRS));
  game.store.set(LISTS, JSON.stringify({ name: 'THEIRS' }));
  game.frames(6);
  assert.ok(shows(game, ASIDE, 0), 'this tab says where the game goes on');
  const level = game.sound.music();
  assert.ok(level > 0, `the music of this tab can be heard: ${level}`);
  press(game, 'KeyM', 'KeyH', 'KeyR', 'KeyT', 'KeyP', 'Escape', 'ArrowDown');      // (Enter and Space choose PLAY HERE)
  game.frames(6 * SECOND);
  assert.ok(shows(game, ASIDE, 0), 'no key leads anywhere else: no help, no run, no title');
  assert.equal(game.sound.music(), level, 'M does not even turn the sound of this tab off');
  assert.deepEqual(kept(game), THEIRS, 'nothing is saved over what the other tab has saved: not M, not the run that was let go');
  assert.equal(JSON.parse(game.store.get(LISTS)).name, 'THEIRS');
});

test('PLAY HERE reads what the other tab has saved, and from then on this tab saves on top of it', async () => {
  const game = await openGame({ stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.otherTab({ here: 'other' });
  game.store.set(KEY, JSON.stringify(THEIRS));
  game.store.set(LISTS, JSON.stringify({ name: 'THEIRS' }));
  game.frames(6);
  assert.ok(shows(game, ASIDE, 0));
  game.tap(90, 200);                                            // a tap beside the item does nothing
  game.frames(2);
  assert.ok(shows(game, ASIDE, 0));
  press(game, 'Enter');                                         // PLAY HERE
  game.frames(6);
  assert.ok(!shows(game, ASIDE, 0), 'the title again');
  press(game, 'KeyM');                                          // M: everything silent, and saved
  const now = kept(game);
  assert.deepEqual(now.best, THEIRS.best, 'the best of the other tab stays');
  assert.deepEqual([now.settings.music, now.settings.sound], [0, 0]);
  press(game, 'KeyM');
  assert.deepEqual([kept(game).settings.music, kept(game).settings.sound], [1, 4], 'and M brings back the steps the other tab had set');
  assert.equal(JSON.parse(game.store.get(LISTS)).name, 'THEIRS', 'what is kept for the lists is read again, too');
});

test('what another tab saves while this one keeps the game, a word of this tab itself, or nonsense on the channel changes nothing here', async () => {
  const game = await openGame({ stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.store.set(KEY, JSON.stringify(THEIRS));                  // a tab that stands aside saves nothing; an old version of the game might
  game.otherTab(game.broadcast[0].data);
  for (const odd of [null, {}, { here: 5 }, 'here']) game.otherTab(odd);
  game.otherTab({ here: 'other' }, 'another-game');             // the channel of another game
  game.frames(6);
  assert.ok(!shows(game, ASIDE, 0));
  press(game, 'KeyM');
  assert.deepEqual(kept(game).best, defaults().best, 'this tab saves what it has');
});

test('M taken back: after PLAY HERE, M brings back the steps the other tab had, not those this tab took away before', async () => {
  const mine = { ...defaults(), intro: true }, theirs = { ...defaults(), intro: true };
  mine.settings = { ...mine.settings, music: 2, sound: 3 };
  theirs.settings = { ...theirs.settings, music: 0, sound: 0 };          // M was pressed over there
  const game = await openGame({ stored: { [KEY]: JSON.stringify(mine) } });
  press(game, 'KeyM');                                          // M here: 2 and 3 are taken away
  assert.deepEqual([kept(game).settings.music, kept(game).settings.sound], [0, 0]);
  game.otherTab({ here: 'other' });
  game.store.set(KEY, JSON.stringify(theirs));
  game.frames(6);
  press(game, 'Enter');                                         // PLAY HERE
  game.frames(6);
  press(game, 'KeyM');
  assert.deepEqual([kept(game).settings.music, kept(game).settings.sound], [4, 4], 'what M takes away is known only where it was pressed: here M finds nothing to bring back, so all is full');
});

test('a wallet that signs while this tab stands aside links nothing here; after PLAY HERE this tab keeps on top of what the other tab kept', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  let sign, asked = false, signed = false;
  const later = new Promise((done) => { sign = done; }), ask = wallet.provider.request;
  wallet.provider.request = async (a) => { if (a.method === 'personal_sign') { asked = true; await later; const r = await ask(a); signed = true; return r; } return ask(a); };
  const game = await openGame({ search: '', net, chain, wallet, told: true, name: 'NEWNAME', stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.frames(1);
  toPrivacy(game);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // LINK A WALLET
  await until(game, 'the wallet', () => shows(game, CHOOSE, 0));
  press(game, 'Enter');                                         // BROWSER WALLET: it is asked to sign
  await until(game, 'the question to sign', () => asked);
  const THEIRS_LISTS = { told: true, name: 'THEIRS' };
  game.otherTab({ here: 'other' });
  game.store.set(LISTS, JSON.stringify(THEIRS_LISTS));
  game.frames(2);
  assert.ok(shows(game, ASIDE, 0));
  sign();                                                       // the wallet signs only now
  await until(game, 'the signature', () => signed);
  for (let i = 0; i < 5; i++) { await new Promise((done) => setTimeout(done, 10)); game.frames(1); }
  assert.deepEqual(JSON.parse(game.store.get(LISTS)), THEIRS_LISTS, 'the link that came is not kept over what the other tab keeps');
  assert.ok(shows(game, ASIDE, 0), 'and this tab still stands aside');
  press(game, 'Enter');                                         // PLAY HERE
  game.frames(6);
  toPrivacy(game);
  press(game, 'ArrowDown', 'Enter');                            // NAME: kept at once
  const now = JSON.parse(game.store.get(LISTS));
  assert.equal(now.name, 'NEWNAME');
  assert.equal(now.told, true);
  assert.equal(now.link, undefined, 'kept on top of what the other tab kept, not of the link that came while this tab stood aside');
});
