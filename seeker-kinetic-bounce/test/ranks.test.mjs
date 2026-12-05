import test from 'node:test';
import assert from 'node:assert/strict';
import { daySeed } from '../src/codex.js';
import { pack, unpack, MAX_TICKS } from '../src/replay.js';
import { postingKey, signEvent, RELAYS } from '../src/net/nostr.js';
import { link, linkMessage, checkLink, signer } from '../src/net/wallet.js';
import { Ranks, GO, buildEntry, readEntry, proves, cleanName, shortAddress, dOf, dayBefore, daySpan, listsOf, beats, TAG, KIND, TOP } from '../src/net/ranks.js';
import { recordRun } from '../tools/bot.mjs';
import { fakeRelays, fakeWallet, fakeChain } from '../tools/fake-net.mjs';

// The lists run here on a net made of fakes (tools/fake-net.mjs): relays in memory, wallets
// with throwaway keys, a chain that is told who holds a seeker. Nothing leaves this process.
const DAY = '2026-11-29', NOON = Date.parse(`${DAY}T12:00:00Z`) / 1000, RULES = 7;
const URLS = ['wss://one.test', 'wss://two.test', 'wss://three.test'];

// Runs the bot has played, each with its tape as text: three climbs and two sprints in the
// shaft of the day, a climb in a shaft of its own.
function runOf(seed, day, opts) {
  const r = recordRun(seed, opts);
  return r.sprint
    ? { seed, sprint: true, day, value: r.end.time, hits: r.end.hits, height: 0, stage: 0, tape: pack(r.tape) }
    : { seed, sprint: false, day, value: r.end.score, height: r.end.height, stage: r.end.stage, hits: 0, tape: pack(r.tape) };
}
const S = daySeed(DAY);
const LOW = runOf(S, DAY, { toStage: 2 }), HIGH = runOf(S, DAY, { toStage: 3 }), MID = runOf(S, DAY, { toStage: 2, lazy: 40 });
const [FAST, SLOW] = [runOf(S, DAY, { sprint: true }), runOf(S, DAY, { sprint: true, lazy: 200 })].sort((a, b) => a.value - b.value);
const FREE = runOf(4711, '', { toStage: 2 });
const OLD = runOf(daySeed(dayBefore(DAY)), dayBefore(DAY), { toStage: 2 });

const signWith = (wallet, words) => wallet.provider.request({ method: 'personal_sign', params: ['0x' + Buffer.from(words).toString('hex'), wallet.address] });
// A player: a browser with its own key, and a wallet linked to it.
async function player(n, wallet = fakeWallet(n)) {
  const kept = {}, key = postingKey(kept);
  kept.link = await link(wallet.provider, key.pk);
  return { kept, key, wallet, address: wallet.address };
}
// The lists of one browser on the fake net.
function ranksOf(net, chain, who = null, { today = DAY, now = () => NOON, urls = URLS, clock = null } = {}) {
  globalThis.WebSocket = net.WebSocket;
  const kept = who ? who.kept : {};
  const r = new Ranks({ rules: RULES, today, kept, relays: urls, chain, now, key: who ? who.key : postingKey(kept), ...(clock ? { clock } : {}) });
  r.saved = 0; r.save = () => { r.saved++; };
  return r;
}
async function until(what, cond, ms = 4000) {
  for (let i = 0; i < ms / 5; i++) { if (cond()) return; await new Promise((done) => setTimeout(done, 5)); }
  assert.fail(`waited in vain for ${what}`);
}
const settled = (r, list, day = '') => r.state() === 'ready' && r.board(list, day).done && !r.asking;
const names = (r, list, day = '') => r.board(list, day).rows.map((e) => e.name || shortAddress(e.address));

test('the run of the bot that stands for a result is what it is said to be', () => {
  assert.ok(HIGH.value > MID.value && MID.value !== LOW.value && LOW.value > 0, `three scores: ${LOW.value}, ${MID.value}, ${HIGH.value}`);
  assert.ok(FAST.value < SLOW.value, `two times: ${FAST.value}, ${SLOW.value}`);
});

test('a name has 2 to 12 capitals, digits, spaces and hyphens; an address without one is cut short', () => {
  assert.equal(cleanName('  eskabe  '), 'ESKABE');
  assert.equal(cleanName('Mr. <b>X</b> 9'), 'MR BXB 9');
  assert.equal(cleanName('the seeker of the deep'), 'THE SEEKER O');
  assert.equal(cleanName('a  -  b'), 'A - B');
  assert.equal(cleanName('x'), '');
  assert.equal(cleanName(null), '');
  assert.equal(cleanName('http://x.io'), 'HTTPXIO');
  assert.equal(shortAddress('0x12ab34cd56ef7890abcd1234567890abcdef9f3c'), '0X12AB-9F3C');
});

test('the lists of a run, their names, the day before and the span of a date', () => {
  assert.deepEqual(listsOf({ sprint: false, day: DAY }), ['climb', 'all']);
  assert.deepEqual(listsOf({ sprint: false, day: '' }), ['all']);
  assert.deepEqual(listsOf({ sprint: true, day: DAY }), ['sprint']);
  assert.deepEqual(listsOf({ sprint: true, day: '' }), []);
  assert.equal(dOf(7, 'climb', DAY), 'skb:7:2026-11-29:climb');
  assert.equal(dOf(7, 'all', DAY), 'skb:7:all');
  assert.equal(dayBefore('2026-03-01'), '2026-02-28');
  assert.equal(dayBefore('2027-01-01'), '2026-12-31');
  assert.deepEqual(daySpan(DAY).map((t) => new Date(t * 1000).toISOString()), ['2026-11-28T10:00:00.000Z', '2026-11-30T12:00:00.000Z']);
  assert.ok(beats('climb', 2, 1) && !beats('climb', 1, 1) && beats('sprint', 1, 2) && beats('all', 2, 1));
});

test('the wallet is asked for its address and one signature on a plain message, and for nothing else', async () => {
  const p = await player(1);
  assert.deepEqual(p.wallet.asked.map((a) => a.method), ['eth_requestAccounts', 'personal_sign']);
  const said = new TextDecoder().decode(Uint8Array.from(p.wallet.asked[1].params[0].slice(2).match(/../g).map((h) => parseInt(h, 16))));
  const l = p.kept.link;
  assert.equal(said, linkMessage(p.address, p.key.pk, l));
  assert.match(said, /^SEEKER - kinetic bounce: Top 10\.\n\nPlease sign this message to verify ownership of your wallet and to check for a SEEKER NET\.\n/);
  assert.match(said, /\nSigning is free, requires no gas\.\n/);
  assert.match(said, /\nVersion: 2\nChain ID: 4663\nNonce: [0-9a-f]{16}\nIssued At: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ\nURI: https:\/\/theseekergame\.github\.io\/community-games\/seeker-kinetic-bounce\/$/);
  assert.match(said, /It is not a transaction: it sends nothing, approves nothing and cannot move anything you own\./);
  assert.ok(said.includes(p.address) && said.includes(p.key.pk));
  assert.equal(signer(said, p.kept.link.signature), p.address);
  assert.ok(checkLink(p.address, p.key.pk, l.signature, l));
  // a link signed under the wording before this one stays good: its entries stand
  const before = linkMessage(p.address, p.key.pk, l, 1);
  assert.match(before, /check for a SEEKER NET seeker\.\n[^]*\nVersion: 1\n/);
  const signed = await p.wallet.provider.request({ method: 'personal_sign', params: ['0x' + [...new TextEncoder().encode(before)].map((b) => b.toString(16).padStart(2, '0')).join(''), p.address] });
  assert.notEqual(signed, l.signature);
  assert.ok(checkLink(p.address, p.key.pk, signed, l), 'the earlier wording is still read');
  const other = await player(2);
  assert.notEqual(other.kept.link.nonce, l.nonce, 'every link has a nonce of its own');
  assert.ok(!checkLink(p.address, other.key.pk, l.signature, l), 'the signature holds for one key only');
  assert.ok(!checkLink(other.address, p.key.pk, l.signature, l), 'and for one address only');
  assert.ok(!checkLink(p.address, p.key.pk, l.signature, { ...l, nonce: other.kept.link.nonce }), 'for one nonce only');
  assert.ok(!checkLink(p.address, p.key.pk, l.signature, { ...l, issued: '2026-11-29T00:00:00Z' }), 'for one time only');
  assert.ok(!checkLink(p.address, p.key.pk, l.signature, { ...l, uri: 'https://elsewhere.example/' }), 'for one place only');
  assert.ok(!checkLink(p.address, p.key.pk, l.signature), 'and not under the words of the first days');
  for (const uri of ['https://a.example/\nAddress: 0x00', 'javascript:alert(1)', 'https://' + 'a'.repeat(121)]) {
    const signed = await signWith(p.wallet, linkMessage(p.address, p.key.pk, { ...l, uri }));
    assert.ok(!checkLink(p.address, p.key.pk, signed, { ...l, uri }), `a link may not name ${uri.slice(0, 20)}`);
  }
  const here = await link(fakeWallet(4).provider, p.key.pk, 'http://localhost:8000/', Date.parse('2026-11-29T11:32:00.500Z'));
  assert.deepEqual([here.uri, here.issued], ['http://localhost:8000/', '2026-11-29T11:32:00Z'], 'the message names where and when it was signed');
});

test('a link signed under the words of the first days stays good, and so do its entries', async () => {
  const wallet = fakeWallet(1), kept = {}, key = postingKey(kept);
  const signature = await signWith(wallet, linkMessage(wallet.address, key.pk));
  assert.match(linkMessage(wallet.address, key.pk), /^SEEKER - kinetic bounce: link a posting key to this address\./);
  assert.ok(checkLink(wallet.address, key.pk, signature) && checkLink(wallet.address, key.pk, signature, { address: wallet.address, key: key.pk, signature }));
  const ev = await buildEntry({ key, link: { address: wallet.address, signature }, name: 'OLD', rules: RULES, list: 'climb', run: LOW, now: NOON });
  assert.equal(ev.tags.find((t) => t[0] === 'skb-proof').length, 3);
  const e = await readEntry(ev, RULES, NOON);
  assert.ok(e && e.address === wallet.address && proves(e));
  await assert.rejects(player(3, fakeWallet(3, { refuse: true })), /rejected/);
});

test('an entry comes back from its event as it was made, and its tape proves it', async () => {
  const p = await player(1);
  const ev = await buildEntry({ key: p.key, link: p.kept.link, name: 'ESKABE', rules: RULES, list: 'climb', run: LOW, now: NOON });
  assert.equal(ev.kind, KIND);
  assert.deepEqual(ev.tags.find((t) => t[0] === 'd'), ['d', `skb:${RULES}:${DAY}:climb`]);
  assert.deepEqual(ev.tags.find((t) => t[0] === 't'), ['t', TAG]);
  const e = await readEntry(ev, RULES, NOON);
  assert.deepEqual({ list: e.list, day: e.day, address: e.address, name: e.name, seed: e.seed, value: e.value, height: e.height, stage: e.stage, at: e.at },
    { list: 'climb', day: DAY, address: p.address, name: 'ESKABE', seed: S, value: LOW.value, height: LOW.height, stage: LOW.stage, at: NOON });
  assert.equal(proves(e), true);
  const sprint = await readEntry(await buildEntry({ key: p.key, link: p.kept.link, name: '', rules: RULES, list: 'sprint', run: FAST, now: NOON }), RULES, NOON);
  assert.equal(sprint.value, FAST.value);
  assert.equal(proves(sprint), true);
  const all = await readEntry(await buildEntry({ key: p.key, link: p.kept.link, name: '', rules: RULES, list: 'all', run: FREE, now: NOON }), RULES, NOON);
  assert.equal(all.list, 'all');
  assert.equal(proves(all), true);
});

// One forgery for every rule a reader checks without the chain.
test('what is not a true entry is refused, rule by rule', async () => {
  const p = await player(1), q = await player(2);
  const make = (over = {}, run = LOW, list = 'climb') => buildEntry({ key: p.key, link: p.kept.link, name: 'ESKABE', rules: RULES, list, run, now: NOON, ...over });
  const good = await make();
  assert.ok(await readEntry(good, RULES, NOON));
  // 1: the event's own signature
  assert.equal(await readEntry({ ...good, content: good.content + 'A' }, RULES, NOON), null, 'a changed tape under an old signature');
  assert.equal(await readEntry({ ...good, sig: good.sig.replace(/^../, good.sig.startsWith('00') ? '11' : '00') }, RULES, NOON), null, 'a wrong signature');
  // 2: the link of key and address
  assert.equal(await readEntry(await make({ link: q.kept.link }), RULES, NOON), null, "another key's link");
  assert.equal(await readEntry(await make({ link: { address: q.address, signature: p.kept.link.signature } }), RULES, NOON), null, 'the address of someone else');
  // 4: rules, list, day and seed
  assert.equal(await readEntry(good, RULES + 1, NOON), null, 'the rules of another state of the game');
  const retag = async (change) => {
    const tags = good.tags.map((t) => [...t]);
    change(tags);
    return signEvent({ kind: KIND, tags, content: good.content, created_at: NOON }, p.key);
  };
  assert.equal(await readEntry(await retag((t) => { t.find((x) => x[0] === 'd')[1] = `skb:${RULES}:${DAY}:sprint`; }), RULES, NOON), null, 'the name of another list');
  assert.equal(await readEntry(await retag((t) => { t.find((x) => x[0] === 'skb')[2] = String(RULES + 1); }), RULES, NOON), null, 'other rules under the name of these');
  assert.equal(await readEntry(await retag((t) => { t.find((x) => x[0] === 'skb')[4] = dayBefore(DAY); }), RULES, NOON), null, 'another day than its name says');
  assert.equal(await readEntry(await make({}, { ...FREE, day: DAY }), RULES, NOON), null, 'a shaft that is not the one of the day');
  assert.equal(await readEntry(await retag((t) => { t.find((x) => x[0] === 'skb')[6] = '1e9'; }), RULES, NOON), null, 'a value that is no plain number');
  assert.equal(await readEntry(await retag((t) => { t.find((x) => x[0] === 'skb').pop(); }), RULES, NOON), null, 'a field too few');
  // 5: the time
  const [from, to] = daySpan(DAY);
  assert.equal(await readEntry(await make({ now: from - 1 }), RULES, NOON), null, 'written before the day began anywhere');
  assert.equal(await readEntry(await make({ now: to + 3600 }), RULES, to + 7200), null, 'written after the day had ended everywhere');
  assert.equal(await readEntry(await make({ now: NOON + 3600 }), RULES, NOON), null, 'written in the future');
  assert.ok(await readEntry(await make({ now: NOON + 300 }), RULES, NOON), 'a clock a few minutes ahead is no forgery');
  assert.ok(await readEntry(await make({ now: NOON - 400 * 86400 }, FREE, 'all'), RULES, NOON), 'the list for all time has no day to end');
  // 6: the name
  const odd = await readEntry(await make({ name: '<script>' }), RULES, NOON);
  assert.equal(odd.name, '', 'a name of other letters is no name: the address stands for it');
  // 7: the tape
  const more = await readEntry(await make({}, { ...LOW, value: LOW.value + 5 }), RULES, NOON);
  assert.equal(proves(more), false, 'more points than the run came to');
  const higher = await readEntry(await make({}, { ...LOW, height: LOW.height + 1 }), RULES, NOON);
  assert.equal(proves(higher), false, 'more height than the run came to');
  const swapped = await readEntry(await make({}, { ...LOW, tape: HIGH.tape }), RULES, NOON);
  assert.equal(proves(swapped), false, 'the tape of another run');
  const faster = await readEntry(await make({}, { ...FAST, value: FAST.value - 96 }, 'sprint'), RULES, NOON);
  assert.equal(proves(faster), false, 'a second less than the sprint took');
  const none = await readEntry(await make({}, { ...LOW, tape: 'AAAA' }), RULES, NOON);
  assert.equal(proves(none), false, 'a tape that ends no run');
});

test('three players enter their runs, and someone without a wallet reads the lists in order', async () => {
  const net = fakeRelays(), a = await player(1), b = await player(2), c = await player(3);
  const chain = fakeChain({ [a.address]: 1, [b.address]: 2, [c.address]: 1 });
  a.kept.name = 'ANNA'; b.kept.name = 'BEN';
  const ra = ranksOf(net, chain, a), rb = ranksOf(net, chain, b), rc = ranksOf(net, chain, c);
  assert.deepEqual(await ra.submit(LOW), { relays: 3, of: 3, lists: 2, kept: 0 });      // the climb of the day goes into the list of the day and into that for all time
  await rb.submit(HIGH);
  await rc.submit(MID);
  await ra.submit(FAST);
  await rb.submit(SLOW);
  await rc.submit(FREE);
  const reader = ranksOf(net, chain);
  assert.equal(reader.state(), 'listening');
  reader.open();
  await until('the lists', () => settled(reader, 'climb', DAY) && settled(reader, 'all') && reader.board('all').rows.length === 3);
  assert.deepEqual(names(reader, 'climb', DAY), ['BEN', shortAddress(c.address), 'ANNA']);
  assert.deepEqual(reader.board('climb', DAY).rows.map((e) => e.value), [HIGH.value, MID.value, LOW.value]);
  assert.deepEqual(names(reader, 'sprint', DAY), ['ANNA', 'BEN']);
  // all time: an address stands once, with its best: c's free run or its climb of the day
  const best = Math.max(MID.value, FREE.value);
  assert.deepEqual(reader.board('all').rows.map((e) => [e.name || shortAddress(e.address), e.value]).sort((x, y) => y[1] - x[1]),
    [['BEN', HIGH.value], [shortAddress(c.address), best], ['ANNA', LOW.value]].sort((x, y) => y[1] - x[1]));
  assert.deepEqual(reader.board('climb', dayBefore(DAY)).rows, []);
  assert.ok(chain.asked.flat().length > 0, 'the chain was asked who holds a seeker');
  for (const r of [ra, rb, rc, reader]) r.close();
});

test('who holds no seeker stands in no list, and cannot enter one', async () => {
  const net = fakeRelays(), a = await player(1), b = await player(2);
  const chain = fakeChain({ [a.address]: 1, [b.address]: 1 });
  const ra = ranksOf(net, chain, a), rb = ranksOf(net, chain, b);
  await ra.submit(LOW);
  await rb.submit(HIGH);
  chain.holders[b.address] = 0;                            // b gives the seeker away
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the list', () => settled(reader, 'climb', DAY) && reader.board('climb', DAY).rows.length === 1);
  assert.deepEqual(reader.board('climb', DAY).rows.map((e) => e.address), [a.address]);
  await assert.rejects(rb.submit(MID), /^Error: none$/);
  assert.equal(net.relay(URLS[0]).events.filter((e) => e.pubkey === b.key.pk).length, 2, 'nothing more of b went out');
  for (const r of [ra, rb, reader]) r.close();
});

test('an entry that is not what it claims stands in no list, whoever sent it', async () => {
  const net = fakeRelays(), a = await player(1), b = await player(2);
  const chain = fakeChain({ [a.address]: 1, [b.address]: 1 });
  const ra = ranksOf(net, chain, a), rb = ranksOf(net, chain, b);
  await ra.submit(LOW);
  await rb.submit({ ...MID, value: 999999 });              // a holder who lies about his score
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the list', () => settled(reader, 'climb', DAY) && reader.board('climb', DAY).rows.length === 1);
  assert.deepEqual(reader.board('climb', DAY).rows.map((e) => [e.address, e.value]), [[a.address, LOW.value]]);
  for (const r of [ra, rb, reader]) r.close();
});

// A clock for the playing of tapes that jumps a second with every look: whatever time the lists
// give themselves for playing in one go, it is over after the first piece of a tape.
function jumpy() {
  const clock = () => { clock.looks++; return (clock.t += 1000); };
  clock.looks = 0; clock.t = 0;
  return clock;
}
// Entries of a player's run in the lists it belongs in, laid on the relays as they are: no
// lists of his have read them, so nobody has played their tapes yet.
async function put(net, who, run) {
  for (const list of listsOf(run)) {
    const ev = await buildEntry({ key: who.key, link: who.kept.link, name: who.kept.name || '', rules: RULES, list, run, now: NOON });
    for (const url of URLS) net.relay(url).events.push(ev);
  }
}
// Counts how often the lists take their turn at building themselves.
function turnsOf(r) {
  const settle = r._settle.bind(r), count = { n: 0 };
  r._settle = () => { count.n++; settle(); };
  return count;
}

test('a tape is played a piece at a time, between which the page has its turn; what it proved is remembered by lists made later', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  await put(net, a, HIGH);                                 // one tape, in two entries: the list of the day and that for all time
  const ticks = unpack(HIGH.tape).ticks, clock = jumpy(), reader = ranksOf(net, chain, null, { clock }), turns = turnsOf(reader);
  reader.open();
  await until('the lists', () => settled(reader, 'climb', DAY) && settled(reader, 'all') && reader.board('all').rows.length === 1);
  assert.deepEqual(reader.board('climb', DAY).rows.map((e) => e.value), [HIGH.value], 'played in pieces the tape proves what it proves');
  assert.ok(ticks > 10 * GO, `the tape is long enough to tell: ${ticks} ticks, a piece has ${GO}`);
  assert.ok(turns.n >= 2 * Math.floor(ticks / GO), `no turn played more than one piece of a tape: ${turns.n} turns for two tapes of ${ticks} ticks`);
  // the same entries, read by lists made anew (the window was closed and opened again): nothing is played
  const again = jumpy(), second = ranksOf(net, chain, null, { clock: again });
  second.open();
  await until('the lists once more', () => settled(second, 'climb', DAY) && settled(second, 'all') && second.board('all').rows.length === 1);
  assert.deepEqual(second.board('climb', DAY).rows.map((e) => e.value), [HIGH.value]);
  assert.ok(clock.looks > 0 && again.looks === 0, `the second time no tape is played: the clock of the playing was looked at ${again.looks} times (the first time ${clock.looks} times)`);
  for (const r of [reader, second]) r.close();
});

test('an address with two entries that are not true has no further entry played: what is unplayed does not count', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), k1 = await player(1, wallet), k2 = await player(1, wallet), k3 = await player(1, wallet), b = await player(2);
  const chain = fakeChain({ [wallet.address]: 1, [b.address]: 1 });
  await put(net, k1, { ...MID, value: 999999 });           // a holder with a changed game: two browsers, two scores nobody played
  await put(net, k2, { ...MID, value: 999998 });
  await put(net, k3, LOW);                                 // and a third browser with a true run, below the false ones
  await put(net, b, MID);
  const clock = jumpy(), reader = ranksOf(net, chain, null, { clock });
  reader.open();
  await until('the lists', () => settled(reader, 'climb', DAY) && settled(reader, 'all') && reader.board('all').rows.length === 1);
  assert.deepEqual(reader.board('climb', DAY).rows.map((e) => [e.address, e.value]), [[b.address, MID.value]], 'after two false entries the third of that address is not played, true or not');
  assert.deepEqual(reader.board('all').rows.map((e) => [e.address, e.value]), [[b.address, MID.value]], 'in no list');
  // played were the two false ones of the day and the honest tape twice (the day and all time):
  // four tapes of about one length, not eight; a piece takes two looks at the clock
  const pieces = Math.ceil(unpack(MID.tape).ticks / GO);
  assert.ok(clock.looks >= 4 * 2 * (pieces - 1), `the tapes that had to be played were played (${clock.looks} looks at the clock, a tape has ${pieces} pieces)`);
  assert.ok(clock.looks < 5 * 2 * pieces, `the false entries in the list for all time and the third browser's cost nothing: ${clock.looks} looks at the clock, a tape has ${pieces} pieces`);
  reader.close();
});

test('an address with two browsers stands once, with its best', async () => {
  const net = fakeRelays(), wallet = fakeWallet(1), home = await player(1, wallet), phone = await player(1, wallet);
  assert.notEqual(home.key.pk, phone.key.pk);
  const chain = fakeChain({ [wallet.address]: 1 });
  const r1 = ranksOf(net, chain, home), r2 = ranksOf(net, chain, phone);
  await r1.submit(LOW);
  await r2.submit(HIGH);
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the list', () => settled(reader, 'climb', DAY) && reader.board('climb', DAY).rows.length === 1);
  assert.deepEqual(reader.board('climb', DAY).rows.map((e) => e.value), [HIGH.value]);
  for (const r of [r1, r2, reader]) r.close();
});

test('a worse run does not take the place of a better one this browser has entered', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const r = ranksOf(net, chain, a);
  await r.submit(HIGH);
  assert.equal(r.sent('climb', DAY), HIGH.value);
  assert.deepEqual(await r.submit(LOW), { relays: 0, of: 3, lists: 0, kept: 2 });
  assert.equal(net.relay(URLS[0]).events.length, 2, 'the two entries of the better run stand');
  assert.ok(net.relay(URLS[0]).events.every((e) => e.tags.find((t) => t[0] === 'skb')[6] === String(HIGH.value)));
  await r.submit(SLOW);
  assert.deepEqual(await r.submit(FAST), { relays: 3, of: 3, lists: 1, kept: 0 }, 'a faster sprint does take the place of a slower one');
  assert.equal(r.sent('sprint', DAY), FAST.value);
  assert.ok(r.saved >= 3, 'what was sent is kept in the browser');
  r.close();
});

test('entering needs a linked wallet, an answer of the chain and a relay', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const nobody = ranksOf(net, chain);
  await assert.rejects(nobody.submit(LOW), /^Error: link$/);
  const stolen = ranksOf(net, chain, { kept: { link: a.kept.link }, key: postingKey({}) });
  await assert.rejects(stolen.submit(LOW), /^Error: link$/, "a link made for another browser's key");
  const r = ranksOf(net, chain, a);
  chain.down = true;
  await assert.rejects(r.submit(LOW), /^Error: chain$/);
  chain.down = false;
  for (const url of URLS) net.relay(url).down = true;
  await assert.rejects(r.submit(LOW), /^Error: offline$/);
  assert.equal(r.sent('climb', DAY), 0, 'what no relay took is not kept as sent');
  for (const x of [nobody, stolen, r]) x.close();
});

test('a run longer than a tape may hold is not sent: no reader would count it, and SEND says so before it asks the chain or a relay', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const r = ranksOf(net, chain, a), long = { ...LOW, tape: pack({ spans: [[0, MAX_TICKS], ...unpack(LOW.tape).spans] }) };
  await assert.rejects(r.submit(long), /^Error: long$/);
  assert.deepEqual(chain.asked, [], 'the chain is not asked');
  assert.deepEqual(URLS.map((u) => net.relay(u).events.length), [0, 0, 0], 'nothing reaches a relay');
  assert.equal(r.sent('climb', DAY), 0);
  assert.deepEqual(await r.submit(LOW), { relays: 3, of: 3, lists: 2, kept: 0 }, 'a run of the length a tape holds goes out');
  r.close();
});

test('sending waits for nothing without end, waits for relays that are slow to open, and a relay that comes later gets the entry', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const stuck = ranksOf(net, { balances: () => new Promise(() => {}) }, a);
  stuck.patience = 60;
  await assert.rejects(stuck.submit(LOW), /^Error: chain$/, 'a chain that never answers');
  stuck.close();
  const r = ranksOf(net, chain, a), steps = [];
  net.relay(URLS[1]).slow = 200; net.relay(URLS[2]).down = true;
  assert.deepEqual(await r.submit(LOW, (s) => steps.push(s)), { relays: 2, of: 3, lists: 2, kept: 0 }, 'the slow relay was waited for');
  assert.deepEqual(steps, ['seeker', 'relays', 'sending']);
  assert.equal(net.relay(URLS[2]).events.length, 0);
  net.relay(URLS[2]).down = false;                              // the pool tries it again after a second
  await until('the relay that came later', () => net.relay(URLS[2]).events.length === 2, 6000);
  await new Promise((done) => setTimeout(done, 50));
  assert.equal(net.relay(URLS[0]).events.length, 2, 'and nobody got it twice');
  r.close();
  const b = await player(2), hasty = ranksOf(net, fakeChain({ [b.address]: 1 }), b);
  hasty.gather = 0;
  net.relay(URLS[0]).slow = net.relay(URLS[1]).slow = net.relay(URLS[2]).slow = 100;
  await assert.rejects(hasty.submit(LOW), /^Error: offline$/, 'without the wait nothing is open yet');
  hasty.close();
});

test('sending tells what becomes of the entry on every relay, and a relay that never answers holds nothing up', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const r = ranksOf(net, chain, a), told = {};
  r.pool.patience = 150;
  r.open();
  await until('the relays', () => r.pool.connected() === 3);
  net.relay(URLS[1]).mute = true; net.relay(URLS[2]).refuses = 'blocked: too large';
  const t = Date.now();
  const out = await r.submit(LOW, () => {}, (url, state, why) => { (told[url] ||= []).push(why ? `${state} ${why}` : state); });
  assert.deepEqual(out, { relays: 1, of: 3, lists: 2, kept: 0 });
  assert.deepEqual(told, { [URLS[0]]: ['waiting', 'ok'], [URLS[1]]: ['waiting', 'silent no answer'], [URLS[2]]: ['waiting', 'refused blocked: too large'] });
  assert.ok(Date.now() - t < 1000, 'both lists go out at once, and the silent relay costs its time once');
  // the same event on its way to a relay twice: both who sent it get the answer
  net.relay(URLS[1]).mute = false;
  const ev = await buildEntry({ key: a.key, link: a.kept.link, name: '', rules: RULES, list: 'climb', run: HIGH, now: NOON + 5 });
  const twice = await Promise.all([r.pool.relays[1].publish(ev), r.pool.relays[1].publish(ev)]);
  assert.deepEqual(twice.map((x) => x.ok), [true, true]);
  // a relay that goes away while it is waited for is not waited for
  net.relay(URLS[0]).mute = true;
  r.pool.patience = 5000;
  const gone = r.pool.relays[0].publish(await buildEntry({ key: a.key, link: a.kept.link, name: '', rules: RULES, list: 'climb', run: HIGH, now: NOON + 6 }));
  r.pool.relays[0].ws.close();
  assert.deepEqual(await gone, { ok: false, why: 'closed' });
  r.close();
});

test('with one relay down the lists still stand; with all down they say so', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const r = ranksOf(net, chain, a);
  net.relay(URLS[1]).down = true;
  assert.deepEqual(await r.submit(LOW), { relays: 2, of: 3, lists: 2, kept: 0 });
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the list', () => settled(reader, 'climb', DAY) && reader.board('climb', DAY).rows.length === 1);
  assert.equal(reader.state(), 'ready');
  for (const url of URLS) net.relay(url).down = true;
  const alone = ranksOf(net, chain);
  alone.open();
  await until('the answer', () => alone.state() === 'offline');
  for (const x of [r, reader, alone]) x.close();
});

test('a relay that takes the request and never answers holds the lists up for a few seconds only', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  await ranksOf(net, chain, a).submit(LOW);
  net.relay(URLS[2]).deaf = true;
  const reader = ranksOf(net, chain), was = reader.pool.quiet;
  assert.ok(was >= 4000 && was <= 10000, `a relay has ${was} ms to send what it holds`);
  reader.pool.quiet = 300;
  reader.open();
  await until('the entry', () => reader.board('climb', DAY).rows.length === 1);
  assert.equal(reader.state(), 'listening', 'while the silent relay still has time');
  await until('the end of the wait', () => settled(reader, 'climb', DAY));
  assert.equal(reader.pool.connected(), 3, 'the silent relay stays connected: what it says later is still heard');
  reader.close();
});

test('when the chain does not answer the lists are shown and say that holders are unchecked', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const r = ranksOf(net, chain, a);
  await r.submit(LOW);
  chain.down = true;
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the list', () => reader.chainDown && reader.board('climb', DAY).rows.length === 1);
  assert.equal(reader.board('climb', DAY).rows[0].value, LOW.value, 'the tape is still played');
  for (const x of [r, reader]) x.close();
});

test('the lists of yesterday are read with those of today', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const early = ranksOf(net, chain, a, { today: dayBefore(DAY), now: () => NOON - 86400 });
  await early.submit(OLD);
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the lists', () => settled(reader, 'climb', dayBefore(DAY)) && settled(reader, 'all') && reader.board('climb', dayBefore(DAY)).rows.length === 1);
  assert.deepEqual(reader.board('climb', DAY).rows, []);
  assert.equal(reader.board('all').rows.length, 1, 'and yesterday\'s climb stands in the list for all time');
  for (const x of [early, reader]) x.close();
});

test('closing the lists closes every connection, and nothing is opened before they are asked for', async () => {
  const net = fakeRelays(), chain = fakeChain();
  const r = ranksOf(net, chain);
  assert.equal(net.sockets.length, 0, 'making the lists opens nothing');
  r.open();
  await until('the connections', () => net.opened() === URLS.length);
  r.close();
  await until('their end', () => net.opened() === 0);
  await new Promise((done) => setTimeout(done, 1200));
  assert.equal(net.sockets.length, URLS.length, 'and none is tried again');
});

test('the list for all time is kept in the browser and passed on to a relay that has lost it', async () => {
  const net = fakeRelays(), a = await player(1), chain = fakeChain({ [a.address]: 1 });
  const r = ranksOf(net, chain, a);
  await r.submit(FREE);
  r.close();
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the list', () => settled(reader, 'all') && reader.board('all').rows.length === 1 && (reader.kept.cache || []).length === 1);
  assert.ok(reader.saved > 0);
  reader.close();
  for (const url of URLS) net.relay(url).events.length = 0;      // every relay loses everything
  const again = ranksOf(net, chain, { kept: reader.kept, key: postingKey(reader.kept) });
  again.open();
  await until('the list from what was kept', () => settled(again, 'all') && again.board('all').rows.length === 1);
  await until('the entry on the relays again', () => URLS.every((url) => net.relay(url).events.length === 1));
  assert.equal(net.relay(URLS[2]).events[0].pubkey, a.key.pk, 'unchanged, still signed by its author');
  again.close();
});

test('a list shows ten addresses at most', async () => {
  const net = fakeRelays(), chain = fakeChain(), all = [];
  for (let n = 1; n <= TOP + 2; n++) {
    const p = await player(n);
    chain.holders[p.address] = 1;
    const r = ranksOf(net, chain, p);
    await r.submit(n % 2 ? LOW : MID);
    all.push(r);
  }
  const reader = ranksOf(net, chain);
  reader.open();
  await until('the list', () => settled(reader, 'climb', DAY) && reader.board('climb', DAY).rows.length === TOP);
  const rows = reader.board('climb', DAY).rows;
  assert.ok(rows.every((e, i) => !i || rows[i - 1].value >= e.value), 'in order');
  assert.equal(new Set(rows.map((e) => e.address)).size, TOP);
  for (const r of [...all, reader]) r.close();
});

test('the game writes to the six relays Low Pass writes to', () => {
  assert.deepEqual(RELAYS, ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub', 'wss://nostr.mom', 'wss://relay.nostr.net']);
});
