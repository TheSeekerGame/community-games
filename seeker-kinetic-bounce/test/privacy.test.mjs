import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeFb, col } from '../src/render/fb.js';
import { UI, wrap, layoutWindow, drawWindow } from '../src/render/hud.js';
import { KEY } from '../src/store.js';
import { checkLink } from '../src/net/wallet.js';
import { shortAddress } from '../src/net/ranks.js';
import { loadArt } from '../tools/art.mjs';
import { openGame } from '../tools/fake-browser.mjs';
import { fakeRelays, fakeWallet } from '../tools/fake-net.mjs';

// What the game tells the player about his data, what he decides there (whether a new best
// goes out by itself, his name, the wallet that is linked), and that he can erase it.
const { font } = loadArt();
const INKS = new Set([UI.bright, UI.muted, UI.good, UI.face, UI.edge, UI.dim, UI.line].map(col));      // the last: the ways out at a window's foot
const LISTS = 'seeker-kinetic-bounce:lists';
function shows(game, win, sel = 0) {
  const pic = game.picture, probe = makeFb(pic.w, pic.h);
  drawWindow(probe, font, win, sel, Math.floor(game.now * 12 / 1000));
  let n = 0;
  for (let i = 0; i < probe.px.length; i++) {
    if (!INKS.has(probe.px[i])) continue;
    if (pic.px[i] !== probe.px[i]) return false;
    n++;
  }
  return n > 0;
}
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
const says = (p) => wrap(font, p, 180 - 36);
const SAYS = [
  'Kept in this browser only (other games of this site can read it): best values, codex, options, your name, a wallet link. No account, no cookies, no tracking.', '',
  'TOP 10, SUBMIT and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address. So do the players of a battle royale, and whoever finds its code.', '',
  'What you SUBMIT is public for good: it stays on the relays, also after UNLINK and ERASE. With a wallet linked, TOP 10 AUTO does it for a new best.',
].flatMap(says);
// The window from the title, or from the options of the title: what the player decides, and
// the ways out in one row at its foot. o: { auto, name, wallet, note } where they are not as at first.
const PRIVACY = (o = {}) => ({
  title: 'PRIVACY', lines: [...SAYS, o.note || ''],
  items: [`TOP 10 AUTO ${o.auto || 'ON'}`, `NAME: ${o.name || '- - -'}`, o.wallet || 'LINK A WALLET', 'ERASE MY DATA', 'BACK', 'HOME'], foot: 2,
});
// Under a paused run: the switch, and BACK alone.
const PAUSED = { title: 'PRIVACY', lines: [...SAYS, ''], items: ['TOP 10 AUTO ON', 'BACK'], foot: 1 };
const DONE = '*ALL ERASED IN THIS BROWSER';
const ERASE = { title: 'ERASE?', lines: ['Best values, codex, options,', 'name and wallet link', 'in this browser.'], items: ['ERASE', 'BACK'] };      // options: the word of PRIVACY and of the window they are set in
const OPTIONS = (music = 4, name = '- - -', auto = 'ON') => ({
  title: 'OPTIONS / EXTRAS', lines: [],
  items: [`MUSIC#${music}`, 'SOUND#4', 'SCREEN SHAKE ON', 'SCREEN FLASHES FULL', 'HINTS ON', `NAME: ${name}`, `TOP 10 AUTO ${auto}`, 'FEEDBACK', 'PRIVACY', 'INTRO', 'BACK', 'HOME'], gaps: [5, 7], foot: 2,
});
const TITLE = { plain: true, word: 2, name: 4, lines: [], items: ['SINGLE PLAYER (PvE)', 'BATTLE ROYALE (PvP)', 'kinetic bounce CODEX', 'OPTIONS / EXTRAS', 'CREDITS', 'PRIVACY'], hint: ['H', 'HELP'] };
// What the window LINK A WALLET asks, in the words of SUBMIT.
const ASK = ['Only holders of a SEEKER NET seeker enter the lists.', 'Your wallet shares its address and signs one message. That is free and no transaction: it moves nothing.', 'Public for good: your address, your name, the result and the inputs of every run you enter.'].flatMap((p) => [...says(p), '']);
const WALLET = (state, more = '', items = []) => ({ title: 'LINK A WALLET', lines: [...ASK, state, more], items: [...items, 'BACK', 'HOME'], foot: 2 });
const toOptions = (game) => press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
const toPrivacy = (game) => press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // the last item of the title
const fromOptions = (game) => press(game, 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter');      // HOME, BACK, INTRO, PRIVACY
const lists = (game) => JSON.parse(game.store.get(LISTS) || '{}');

test('PRIVACY in the options says what is kept, where the game reaches out and what is public; it fits the smallest picture', async () => {
  const game = await openGame({ search: '?seed=1', height: 300 });
  game.frames(1);
  toOptions(game);
  assert.ok(shows(game, OPTIONS(), 0));
  fromOptions(game);
  assert.ok(shows(game, PRIVACY(), 0), 'the window, its first item chosen');
  for (const tall of [PRIVACY(), PRIVACY({ auto: 'OFF', name: 'WWWWWWWWWWWW', wallet: 'UNLINK 0X1234...ABCD', note: DONE })]) {
    const L = layoutWindow(makeFb(180, 300), font, tall);
    assert.ok(L.y >= 0 && L.y + L.h <= 300, `it is ${L.h} px high`);
  }
  press(game, 'Escape');
  assert.ok(shows(game, OPTIONS(), 8), 'it closes into the options, PRIVACY chosen');
  press(game, 'ArrowLeft');
  assert.ok(shows(game, OPTIONS(), 8), 'an arrow opens nothing');
  assert.deepEqual(game.dialled, [], 'and reading it reaches out to nobody');
});

test('ERASE MY DATA asks first, BACK chosen, and then leaves nothing of the game in the browser', async () => {
  const kept = { best: { score: 5000, height: 120, stage: 2 }, settings: { music: 1 }, intro: true };
  const game = await openGame({ search: '?seed=1', stored: { [KEY]: JSON.stringify(kept), [LISTS]: JSON.stringify({ name: 'ESKABE', sk: 'aa'.repeat(32) }), [`${LISTS}:sandbox`]: '{}', other: 'not ours' } });
  game.frames(1);
  toOptions(game);
  assert.ok(shows(game, OPTIONS(1, 'ESKABE'), 0), 'what was kept, the name among it');
  fromOptions(game);
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');  // ERASE MY DATA
  assert.ok(shows(game, ERASE, 1), 'the question, BACK chosen');
  press(game, 'Enter');
  assert.ok(shows(game, PRIVACY({ name: 'ESKABE' }), 3), 'BACK erases nothing: PRIVACY again, ERASE MY DATA still chosen');
  assert.ok(game.store.has(KEY) && game.store.has(LISTS));
  press(game, 'Enter', 'ArrowUp', 'Enter');                     // ERASE MY DATA once more, and ERASE
  assert.ok(shows(game, PRIVACY({ note: DONE }), 0), 'ERASE says that it is done, and the name is gone');
  assert.deepEqual([...game.store.keys()], ['other'], 'nothing of the game is left, and what is not the game\'s stays');
  press(game, 'Escape');
  assert.ok(shows(game, OPTIONS(4), 8), 'the options are the first ones again, and the name is gone');
  press(game, 'Escape');
  assert.ok(shows(game, TITLE, 3), 'and the title, OPTIONS / EXTRAS chosen, has no best values to show');
});

test('PRIVACY on the title opens the same window and closes to the title, PRIVACY chosen; there too ERASE MY DATA asks first', async () => {
  const kept = { best: { score: 5000, height: 120, stage: 2 }, intro: true };
  const game = await openGame({ search: '?seed=1', stored: { [KEY]: JSON.stringify(kept), [LISTS]: JSON.stringify({ name: 'ESKABE' }) } });
  game.frames(1);
  toPrivacy(game);
  assert.ok(shows(game, PRIVACY({ name: 'ESKABE' }), 0), 'the window, its first item chosen');
  press(game, 'Escape');
  assert.ok(shows(game, { ...TITLE, lines: ['BEST 5000  120 m  STAGE 2'] }, 5), 'Esc: the title, PRIVACY chosen');
  press(game, 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, { ...TITLE, lines: ['BEST 5000  120 m  STAGE 2'] }, 5), 'BACK as well');
  press(game, 'ArrowDown', 'ArrowUp', 'Enter');                 // the menu wraps: down to the first item, up to the last again
  assert.ok(shows(game, PRIVACY({ name: 'ESKABE' }), 0));
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  assert.ok(shows(game, ERASE, 1), 'the question, BACK chosen');
  press(game, 'ArrowUp', 'Enter');
  assert.ok(shows(game, PRIVACY({ note: DONE }), 0), 'ERASE says that it is done');
  assert.deepEqual([...game.store.keys()], [], 'nothing of the game is left');
  press(game, 'Escape');
  assert.ok(shows(game, TITLE, 5), 'and the title has no best values to show');
});

test('TOP 10 AUTO switches in PRIVACY, and the options show the same switch; the name is set there as well', async () => {
  const game = await openGame({ search: '?seed=1', stored: { [KEY]: JSON.stringify({ intro: true }) }, name: ' eskabe ' });
  game.frames(1);
  toPrivacy(game);
  assert.ok(shows(game, PRIVACY(), 0), 'at first a new best goes out by itself, and there is no name');
  press(game, 'Enter');
  assert.ok(shows(game, PRIVACY({ auto: 'OFF' }), 0), 'Enter switches it off');
  assert.equal(JSON.parse(game.store.get(KEY)).settings.post, false, 'and that is kept');
  press(game, 'ArrowRight');
  assert.ok(shows(game, PRIVACY(), 0), 'an arrow switches it too, as in the options');
  press(game, 'ArrowLeft');
  assert.ok(shows(game, PRIVACY({ auto: 'OFF' }), 0) && JSON.parse(game.store.get(KEY)).settings.post === false, 'and the other arrow back');
  press(game, 'ArrowDown', 'Enter');                            // NAME
  assert.equal(game.prompts.length, 1, 'the name is asked for with the browser\'s own window');
  assert.ok(shows(game, PRIVACY({ auto: 'OFF', name: 'ESKABE' }), 1), 'the name he typed, tidied');
  assert.equal(lists(game).name, 'ESKABE');
  press(game, 'Escape', 'ArrowUp', 'ArrowUp', 'Enter');         // the title, and from PRIVACY up to the options
  assert.ok(shows(game, OPTIONS(4, 'ESKABE', 'OFF'), 0), 'the options show the same switch and the same name');
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // TOP 10 AUTO
  assert.ok(shows(game, OPTIONS(4, 'ESKABE', 'ON'), 6), 'switched on again there');
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // PRIVACY
  assert.ok(shows(game, PRIVACY({ name: 'ESKABE' }), 0), 'and PRIVACY, opened from the options of the title, shows it on, with all its items');
  assert.equal(JSON.parse(game.store.get(KEY)).settings.post, true);
  assert.deepEqual(game.dialled, [], 'none of it reaches out to anybody');
});

test('what says that PRIVACY has more leads there: the window to read, and BACK leads to the question again', async () => {
  const net = fakeRelays(), game = await openGame({ search: '', net, stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.frames(1);
  press(game, 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');      // SINGLE PLAYER, TOP 10
  const GATE = { title: 'TOP 10', lines: [...says('TOP 10 and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address.'), '', 'Said once. PRIVACY has more.'], items: ['CONNECT', 'PRIVACY', 'BACK', 'HOME'], foot: 2 };
  const READ = { title: 'PRIVACY', lines: [...SAYS, ''], items: ['TOP 10 AUTO ON', 'BACK', 'HOME'], foot: 2 };      // to read: name, wallet and erasing stand in PRIVACY on the title
  assert.ok(shows(game, GATE, 0), 'the question, with PRIVACY among its items');
  press(game, 'ArrowDown', 'Enter');                            // PRIVACY
  assert.ok(shows(game, READ, 0), 'PRIVACY, to read');
  press(game, 'Escape');
  assert.ok(shows(game, GATE, 1), 'Esc: the question again, PRIVACY chosen');
  press(game, 'Enter', 'ArrowDown', 'Enter');                   // PRIVACY, BACK
  assert.ok(shows(game, GATE, 1), 'BACK as well');
  assert.deepEqual(game.dialled, [], 'reading dials nothing');
  assert.equal(game.store.has(LISTS), false, 'and nothing is kept');
  press(game, 'ArrowUp', 'Enter');                              // CONNECT
  await until(game, 'TOP 10 to dial', () => game.dialled.length > 0);
  assert.equal(lists(game).told, true);
  press(game, 'Escape', 'Escape');                              // the title
  toPrivacy(game);
  assert.ok(shows(game, PRIVACY(), 0), 'PRIVACY on the title is whole as ever');
});

test('LINK A WALLET links with the address and one signature and dials nobody; UNLINK lets the link go and keeps the key', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), chain = { holders: { [wallet.address]: 1 } };
  const game = await openGame({ search: '', net, chain, wallet, stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.frames(1);
  toPrivacy(game);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // LINK A WALLET
  // a wallet is linked to enter runs, and TOP 10 AUTO then does so by itself: it is a way into the net like the others
  const GATE = { title: 'LINK A WALLET', lines: [...says('TOP 10 and BATTLE ROYALE reach public relays, the lists also Robinhood Chain: they see your IP address.'), '', 'Said once. PRIVACY has more.'], items: ['CONNECT', 'BACK', 'HOME'], foot: 2 };
  assert.ok(shows(game, GATE, 0), 'first what the lists reach, as before TOP 10');
  press(game, 'ArrowDown', 'Enter');                            // BACK
  assert.ok(shows(game, PRIVACY(), 2), 'BACK: PRIVACY, LINK A WALLET chosen');
  assert.equal(game.store.has(LISTS), false, 'and nothing is kept');
  press(game, 'Enter', 'Enter');                                // LINK A WALLET, CONNECT
  assert.equal(lists(game).told, true, 'that it was said is kept');
  assert.equal(game.listens('eip6963:announceProvider'), 1, 'now it listens for the wallets of this browser');
  assert.ok(shows(game, WALLET('LOOKING FOR WALLETS...'), 0), 'what it asks of the wallet and what becomes public, in the words of SUBMIT');
  const choose = WALLET('CHOOSE YOUR WALLET', '', ['BROWSER WALLET']);
  await until(game, 'the wallet', () => shows(game, choose, 0));
  assert.deepEqual(wallet.asked, [], 'the wallet is not asked before the player chooses it');
  press(game, 'Enter');
  const unlink = `UNLINK ${shortAddress(wallet.address)}`;
  await until(game, 'the link', () => shows(game, PRIVACY({ wallet: unlink }), 2));      // back in PRIVACY, the wallet's item chosen
  assert.deepEqual(wallet.asked.map((a) => a.method), ['eth_requestAccounts', 'personal_sign'], 'address and one signature, nothing else');
  const mine = lists(game);
  assert.ok(checkLink(wallet.address, mine.link.key, mine.link.signature, mine.link), 'the link is kept in the browser');
  assert.deepEqual(game.dialled, [], 'no relay is dialled');
  assert.equal(chain.asked, undefined, 'and no chain is asked');
  press(game, 'Enter');                                         // UNLINK asks first
  const ASK = { title: 'UNLINK?', lines: ['The link to your wallet', 'in this browser.', 'Your entries stay on the lists.'], items: ['UNLINK', 'BACK'] };
  assert.ok(shows(game, ASK, 1), 'the question, BACK chosen: one more press unlinks nothing');
  press(game, 'Enter');
  assert.ok(shows(game, PRIVACY({ wallet: unlink }), 2), 'BACK: the link stands, its item chosen');
  assert.ok(lists(game).link, 'and is kept');
  press(game, 'Enter', 'Escape');
  assert.ok(shows(game, PRIVACY({ wallet: unlink }), 2), 'Esc answers no as well');
  press(game, 'Enter', 'ArrowUp', 'Enter');                     // UNLINK, and yes
  assert.ok(shows(game, PRIVACY(), 2), 'UNLINK: the item offers to link again');
  assert.equal(lists(game).link, null, 'the link is gone');
  assert.equal(lists(game).sk, mine.sk, 'the key that signs stays');
  assert.equal(wallet.asked.length, 2, 'unlinking asks the wallet nothing');
  // a finger: the wallet is asked when it lifts, as in SUBMIT
  press(game, 'Enter');
  await until(game, 'the wallet', () => shows(game, choose, 0));
  const r = layoutWindow(game.picture, font, choose).items[0];
  game.pointerDown(r.x + 5, r.y + 3, true);
  game.frames(2);
  assert.equal(wallet.asked.length, 2, 'a finger that only touches down asks nothing yet');
  game.pointerUp();
  await until(game, 'the link', () => shows(game, PRIVACY({ wallet: unlink }), 2));
  assert.equal(wallet.asked.length, 4);
  assert.deepEqual(game.dialled, []);
  // a later visit finds the link
  const again = await openGame({ search: '', net, chain, wallet, stored: Object.fromEntries(game.store) });
  again.frames(1);
  toPrivacy(again);
  assert.ok(shows(again, PRIVACY({ wallet: unlink }), 0), 'the next visit names the wallet that is linked');
});

test('ERASE MY DATA while the wallet has not answered yet: a signature that comes later links nothing', async () => {
  const wallet = fakeWallet(1), real = wallet.provider.request.bind(wallet.provider);
  let approve, asking = false;
  const held = new Promise((done) => { approve = done; });
  wallet.provider.request = async (q) => { if (q.method === 'personal_sign') { asking = true; await held; } return real(q); };      // the wallet's window is open, unanswered
  const game = await openGame({ search: '', told: true, wallet, stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.frames(1);
  toPrivacy(game);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');               // LINK A WALLET
  await until(game, 'the wallet', () => shows(game, WALLET('CHOOSE YOUR WALLET', '', ['BROWSER WALLET']), 0));
  press(game, 'Enter');                                         // the wallet is asked
  await until(game, 'the question to the wallet', () => asking);
  press(game, 'Escape');                                        // BACK to PRIVACY, the wallet still unanswered
  press(game, 'ArrowDown', 'Enter', 'ArrowUp', 'Enter');        // ERASE MY DATA, ERASE
  assert.equal(game.store.has(LISTS), false, 'erased');
  approve();                                                    // now the player signs
  for (let i = 0; i < 50; i++) { await new Promise((done) => setTimeout(done, 10)); game.frames(1); }
  assert.equal(game.store.has(LISTS), false, 'the signature that came after ERASE links nothing and keeps nothing');
  assert.ok(shows(game, PRIVACY({ note: DONE }), 0), 'PRIVACY still says that all is erased, and offers to link a wallet');
});

test('LINK A WALLET without a wallet says so, and a wallet that says no links nothing; BACK leads into PRIVACY, the wallet\'s item chosen', async () => {
  const bare = await openGame({ search: '', told: true, stored: { [KEY]: JSON.stringify({ intro: true }) } });
  bare.frames(1);
  toPrivacy(bare);
  press(bare, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(bare, 'the answer', () => shows(bare, WALLET('NO WALLET IN THIS BROWSER', 'Open the game in a wallet app'), 0));
  press(bare, 'Enter');                                         // BACK
  assert.ok(shows(bare, PRIVACY(), 2), 'BACK: PRIVACY, LINK A WALLET chosen');
  const shy = fakeWallet(2, { refuse: true }), game = await openGame({ search: '', told: true, wallet: shy, stored: { [KEY]: JSON.stringify({ intro: true }) } });
  game.frames(1);
  toPrivacy(game);
  press(game, 'ArrowDown', 'ArrowDown', 'Enter');
  await until(game, 'the wallet', () => shows(game, WALLET('CHOOSE YOUR WALLET', '', ['BROWSER WALLET']), 0));
  press(game, 'Enter');
  await until(game, 'its no', () => shows(game, WALLET('THE WALLET SAID NO', '', ['BROWSER WALLET']), 0));
  assert.ok(!lists(game).link, 'nothing is linked');
  press(game, 'Escape');
  assert.ok(shows(game, PRIVACY(), 2), 'Esc closes it into PRIVACY as well');
  assert.deepEqual([bare.dialled, game.dialled], [[], []]);
});

test('from a pause the window is read and TOP 10 AUTO switches, but under a run neither name nor wallet nor erasing is offered, and there is no HOME', async () => {
  const wallet = fakeWallet(1);
  const game = await openGame({ search: '?seed=1', wallet, stored: { [LISTS]: JSON.stringify({ name: 'ESKABE' }) } });
  game.frames(1);
  press(game, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'Escape');      // the options of the title, opened and closed before the run: OPTIONS / EXTRAS stays chosen
  assert.ok(shows(game, TITLE, 3));
  press(game, 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Enter', 'Enter');      // up to SINGLE PLAYER, FREE CLIMB
  game.frames(3);
  press(game, 'KeyP', 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowUp', 'ArrowUp', 'Enter');      // the pause, its options, BACK, PRIVACY
  assert.ok(shows(game, PAUSED, 0), 'what it says, the switch, and BACK alone at its foot');
  assert.ok(!shows(game, PRIVACY({ name: 'ESKABE' }), 0));
  press(game, 'Enter');
  assert.ok(shows(game, { ...PAUSED, items: ['TOP 10 AUTO OFF', 'BACK'] }, 0), 'the switch switches');
  assert.equal(JSON.parse(game.store.get(KEY)).settings.post, false);
  press(game, 'ArrowDown', 'ArrowDown');
  assert.ok(shows(game, { ...PAUSED, items: ['TOP 10 AUTO OFF', 'BACK'] }, 0), 'two items: the choice wraps around');
  press(game, 'ArrowUp', 'Enter');                              // BACK
  const options = OPTIONS(4, 'ESKABE', 'OFF');
  assert.ok(shows(game, { ...options, items: options.items.filter((x) => x !== 'HOME' && x !== 'INTRO'), foot: 1 }, 8), 'into the options of the pause, PRIVACY chosen, which have no HOME either');
  assert.deepEqual(wallet.asked, [], 'and no wallet was asked');
});

test('the README tells the same, with the names of the services', () => {
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const word of ['## Privacy', 'localStorage', 'relay.damus.io', 'rpc.mainnet.chain.robinhood.com', 'stun.l.google.com', 'x.com', 'ERASE MY DATA', 'financial advice']) assert.ok(readme.includes(word), word);
});

test('at an address that is neither https nor localhost LINK A WALLET says what is missing and offers no wallet', async () => {
  const whole = Object.getOwnPropertyDescriptor(globalThis, 'crypto'), mine = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: (a) => mine.getRandomValues(a) } });
  try {
    const game = await openGame({ search: '', told: true, wallet: fakeWallet(1), stored: { [KEY]: JSON.stringify({ intro: true }) } });
    game.frames(1);
    toPrivacy(game);
    press(game, 'ArrowDown', 'ArrowDown', 'Enter');
    assert.ok(shows(game, WALLET('NEEDS HTTPS OR LOCALHOST'), 0), 'it says what is missing');
    game.frames(36);
    assert.ok(shows(game, WALLET('NEEDS HTTPS OR LOCALHOST'), 0) && !shows(game, WALLET('CHOOSE YOUR WALLET', '', ['BROWSER WALLET']), 0), 'and offers no wallet, though there is one');
    assert.equal(game.listens('eip6963:announceProvider'), 0, 'it has not even looked for one');
    press(game, 'Enter');                                         // BACK
    assert.ok(shows(game, PRIVACY(), 2), 'BACK: PRIVACY, LINK A WALLET chosen');
    assert.ok(!lists(game).link, 'nothing is linked');
    assert.deepEqual(game.dialled, []);
  } finally { Object.defineProperty(globalThis, 'crypto', whole); }
});
