import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { postingKey, Pool, signEvent } from '../src/net/nostr.js';
import { Room, Lobby, makeCode, cleanCode, aliasOf, keysOf, seal, unseal, ROOM_KIND, LOBBY_TAG, MAX_PLAYERS, STALE_S, SKEW_S, ICE } from '../src/net/room.js';
import { cleanName } from '../src/net/ranks.js';
import { fakeRelays, fakeRtc } from '../tools/fake-net.mjs';

// Rooms for climbing together, on a net made of fakes (tools/fake-net.mjs): relays in memory
// and direct connections that are short texts. Nothing leaves this process.
const URLS = ['wss://one.test', 'wss://two.test'], RULES = 7;
let clock = 1800000000;
const now = () => clock;

function world() {
  const net = fakeRelays(), rtc = fakeRtc();
  globalThis.WebSocket = net.WebSocket;
  const all = [];
  const room = (name, opts = {}) => {
    const r = new Room({ pool: new Pool(URLS), key: postingKey({}), rules: RULES, name, rtc: () => new rtc.RTCPeerConnection({ iceServers: ICE }), now, wait: 400, ...opts });
    r.heard = [];
    r.onData = (from, msg) => r.heard.push([from, msg]);
    all.push(r);
    return r;
  };
  const lobby = () => { const l = new Lobby({ pool: new Pool(URLS), rules: RULES, now }); all.push({ leave: () => l.pool.stop() }); l.open(); return l; };
  return { net, rtc, room, lobby, close: async () => { for (const r of all) await r.leave(); } };
}
async function until(what, cond, ms = 3000) {
  for (let i = 0; i < ms / 5; i++) { if (cond()) return; await new Promise((done) => setTimeout(done, 5)); }
  assert.fail(`waited in vain for ${what}`);
}
const names = (r) => r.players.map((p) => p.name);

test('a code is two words and a number, easy to say; what someone typed is tidied, and what is no code is none', () => {
  const dice = [0, 0.5, 0.99, 0.25, 0.75, 0.1];
  let i = 0;
  assert.equal(makeCode(() => dice[i++ % dice.length]), 'AMBER-LEDGE-99');
  for (let k = 0; k < 200; k++) { const c = makeCode(); assert.match(c, /^[A-Z]+-[A-Z]+-[1-9]\d$/); assert.equal(cleanCode(c), c); }
  assert.ok(new Set(Array.from({ length: 200 }, () => makeCode())).size > 190, 'codes differ');
  assert.equal(cleanCode(' amber fox 27 '), 'AMBER-FOX-27');
  assert.equal(cleanCode('amber-fox-27'), 'AMBER-FOX-27');
  assert.equal(cleanCode('Amber_Fox.27'), 'AMBER-FOX-27');
  for (const no of ['', null, 'AMBER-FOX', 'AMBER-FOX-7', 'AMBER-FOX-07', 'AMBER-FOX-271', 'FOX-AMBER-27', 'AMBER-WOLF-27', 'AMBER-FOX-27-1']) assert.equal(cleanCode(no), '', String(no));
});

test('what is sealed with a code is read with that code and with no other', async () => {
  const a = await keysOf('AMBER-FOX-27'), b = await keysOf('AMBER-FOX-28');
  assert.match(a.name, /^[0-9a-f]{32}$/);
  assert.notEqual(a.name, b.name);
  assert.ok(!a.name.includes('AMBER'), 'the name its knocks travel under does not give the code away');
  const text = await seal({ sdp: 'how to reach me' }, a.key);
  assert.ok(!text.includes('reach'));
  assert.deepEqual(await unseal(text, a.key), { sdp: 'how to reach me' });
  assert.equal(await unseal(text, b.key), null);
  assert.equal(await unseal('nonsense', a.key), null);
  assert.notEqual(await seal({ sdp: 'x' }, a.key), await seal({ sdp: 'x' }, a.key), 'sealed anew every time');
});

test('a public room stands in the lobby with its code and how many wait; guests come in by the code and everyone knows who is there', async () => {
  const w = world(), host = w.room('ANNA'), lobby = w.lobby();
  await host.host('AMBER-FOX-27', true);
  await until('the room', () => host.state === 'open');
  await until('the lobby', () => lobby.list().length === 1);
  assert.deepEqual(lobby.list(), [{ code: 'AMBER-FOX-27', n: 1 }]);
  const ben = w.room('BEN'), cleo = w.room('');
  await ben.join('AMBER-FOX-27');
  await until('ben', () => ben.state === 'in' && names(ben).length === 2);
  await cleo.join('AMBER-FOX-27');
  await until('cleo', () => cleo.state === 'in' && names(cleo).length === 3 && names(ben).length === 3);
  assert.deepEqual(names(host), ['ANNA', 'BEN', '']);
  assert.deepEqual(ben.players, host.players);
  assert.deepEqual(cleo.players, host.players);
  assert.deepEqual(host.players.map((p) => p.host), [true, false, false]);
  assert.deepEqual(host.players.map((p) => p.id), [host.me, ben.me, cleo.me]);
  await until('the count in the lobby', () => lobby.list()[0].n === 3);
  assert.deepEqual(w.rtc.made[0].config.iceServers, ICE, 'the connections are made with the STUN servers the game names');
  await w.close();
});

test('what one says reaches all the others, with who said it; the host passes a guest\'s words on', async () => {
  const w = world(), host = w.room('ANNA'), ben = w.room('BEN'), cleo = w.room('CLEO');
  await host.host('AMBER-FOX-27', false);
  await until('the room', () => host.state === 'open');
  await ben.join('AMBER-FOX-27'); await cleo.join('AMBER-FOX-27');
  await until('all in', () => names(cleo).length === 3 && names(ben).length === 3);
  ben.send({ t: 's', y: 12 });
  await until('ben heard', () => host.heard.length === 1 && cleo.heard.length === 1);
  assert.deepEqual(host.heard, [[ben.me, { t: 's', y: 12 }]]);
  assert.deepEqual(cleo.heard, [[ben.me, { t: 's', y: 12, from: ben.me }]]);
  assert.deepEqual(ben.heard, [], 'nobody hears himself');
  host.send({ t: 'start', seed: 5 });
  await until('the host heard', () => ben.heard.length === 1 && cleo.heard.length === 2);
  assert.deepEqual(ben.heard[0], [host.me, { t: 'start', seed: 5, from: host.me }]);
  // a guest cannot speak as the host, nor say who is in the room
  const others = cleo.players;
  ben.send({ t: 'room', players: [] });
  ben.send({ t: 'start', seed: 9, from: host.me });
  await until('the forgery', () => cleo.heard.length === 3);
  assert.deepEqual(cleo.heard[2][0], ben.me, 'the host names who really spoke');
  assert.deepEqual(cleo.players, others);
  await w.close();
});

test('a private room stands in no lobby, and a wrong code finds nobody', async () => {
  const w = world(), host = w.room('ANNA'), lobby = w.lobby();
  await host.host('AMBER-FOX-27', false);
  await until('the room', () => host.state === 'open');
  await new Promise((done) => setTimeout(done, 60));
  assert.deepEqual(lobby.list(), []);
  assert.equal(w.net.relay(URLS[0]).passed.filter((e) => e.tags.some((t) => t[1] === LOBBY_TAG)).length, 0, 'no beacon at all');
  const lost = w.room('BEN');
  await lost.join('AMBER-FOX-28');
  await until('giving up', () => lost.state === 'gone');
  assert.equal(lost.why, 'none');
  assert.deepEqual(names(host), ['ANNA']);
  await w.close();
});

test('what the relays carry of a room is sealed: neither the code nor how to reach a player stands there', async () => {
  const w = world(), host = w.room('ANNA'), ben = w.room('BEN');
  await host.host('AMBER-FOX-27', false);
  await until('the room', () => host.state === 'open');
  await ben.join('AMBER-FOX-27');
  await until('ben', () => ben.state === 'in');
  const seen = w.net.relay(URLS[0]).passed;
  assert.equal(seen.length, 2, 'a knock and an answer');
  for (const ev of seen) {
    assert.equal(ev.kind, ROOM_KIND);
    const text = JSON.stringify(ev);
    assert.ok(!text.includes('fake-offer') && !text.includes('fake-answer') && !text.includes('AMBER') && !text.includes('BEN'), text);
  }
  assert.equal(w.net.relay(URLS[0]).events.length, 0, 'and no relay keeps any of it');
  await w.close();
});

test('a full room, a climb that has begun and another state of the game turn a guest away, each with its reason', async () => {
  const w = world(), host = w.room('H');
  await host.host('AMBER-FOX-27', true);
  await until('the room', () => host.state === 'open');
  const other = w.room('X', { rules: RULES + 1 });
  await other.join('AMBER-FOX-27');
  await until('the refusal', () => other.state === 'gone');
  assert.equal(other.why, 'rules');
  for (let i = 1; i < MAX_PLAYERS; i++) await w.room(`G${i}`).join('AMBER-FOX-27');
  await until('a full room', () => host.players.length === MAX_PLAYERS);
  const late = w.room('LATE');
  await late.join('AMBER-FOX-27');
  await until('the refusal', () => late.state === 'gone');
  assert.equal(late.why, 'full');
  const lobby = w.lobby();
  clock += 5;
  await host._beacon();
  await new Promise((done) => setTimeout(done, 40));
  assert.deepEqual(lobby.list(), [], 'a full room is no longer offered');
  await w.close();

  const v = world(), h2 = v.room('H'), g = v.room('G');
  await h2.host('DEEP-OWL-41', true);
  await until('the room', () => h2.state === 'open');
  const lobby2 = v.lobby();
  await g.join('DEEP-OWL-41');
  await until('the guest', () => g.state === 'in');
  await until('the lobby', () => lobby2.list().length === 1);
  clock += 1;
  h2.lock();
  await until('the lobby', () => lobby2.list().length === 0);
  const after = v.room('AFTER');
  await after.join('DEEP-OWL-41');
  await until('the refusal', () => after.state === 'gone');
  assert.equal(after.why, 'begun');
  await v.close();
});

test('a guest who leaves is gone for all; a host who leaves closes the room and takes it out of the lobby', async () => {
  const w = world(), host = w.room('ANNA'), ben = w.room('BEN'), cleo = w.room('CLEO'), lobby = w.lobby();
  await host.host('AMBER-FOX-27', true);
  await until('the room', () => host.state === 'open');
  await ben.join('AMBER-FOX-27'); await cleo.join('AMBER-FOX-27');
  await until('all in', () => names(cleo).length === 3 && names(ben).length === 3);
  await ben.leave();
  assert.deepEqual([ben.state, ben.why], ['gone', 'left']);
  await until('the others know', () => names(host).length === 2 && names(cleo).length === 2);
  assert.deepEqual(names(cleo), ['ANNA', 'CLEO']);
  assert.deepEqual(host.heard.at(-1), [ben.me, { t: 'left' }]);
  clock += 1;
  await until('the lobby', () => lobby.list().length === 1 && lobby.list()[0].n === 2);
  clock += 1;
  await host.leave();
  await until('the guest', () => cleo.state === 'gone');
  assert.equal(cleo.why, 'closed');
  await until('the lobby', () => lobby.list().length === 0);
  await w.close();
});

test('a room whose host has gone silent leaves the lobby by itself, and one of another state of the game never stands there', async () => {
  const w = world(), host = w.room('ANNA'), other = w.room('X', { rules: RULES + 1 }), lobby = w.lobby();
  await host.host('AMBER-FOX-27', true);
  await other.host('DEEP-OWL-41', true);
  await until('the rooms', () => host.state === 'open' && other.state === 'open');
  await until('the lobby', () => lobby.list().length === 1);
  assert.deepEqual(lobby.list().map((r) => r.code), ['AMBER-FOX-27']);
  clock += STALE_S + 1;
  assert.deepEqual(lobby.list(), []);
  await w.close();
});

test('a beacon from the future: far ahead it never stands in the lobby, a little ahead it counts as now and grows stale like any other', async () => {
  const w = world(), far = w.room('FAR', { now: () => clock + 600 }), near = w.room('NEAR', { now: () => clock + 10 }), lobby = w.lobby();
  await far.host('DEEP-OWL-41', true);
  await near.host('AMBER-FOX-27', true);
  await until('the rooms', () => far.state === 'open' && near.state === 'open');
  await until('the lobby', () => lobby.list().length >= 1);
  await new Promise((done) => setTimeout(done, 50));
  assert.deepEqual(lobby.list().map((r) => r.code), ['AMBER-FOX-27'], 'a beacon dated ten minutes ahead is no room');
  clock += STALE_S + 1;
  assert.deepEqual(lobby.list(), [], 'the one a little ahead has gone stale STALE_S after it was heard, by the clock of the lobby');
  await w.close();
});

test('knocks that never become a connection: the host keeps only a few waiting, lets them go after a while, and a real guest comes in after', async () => {
  const w = world(), host = w.room('ANNA'), ben = w.room('BEN'), code = 'AMBER-FOX-27';
  await host.host(code, false);
  await until('the room', () => host.state === 'open');
  const keys = await keysOf(code), ws = new w.net.WebSocket(URLS[0]);
  await new Promise((done) => { ws.onopen = done; });
  ws.onmessage = () => {};
  for (let i = 0; i < 40; i++) {
    const offer = new w.rtc.RTCPeerConnection({});              // stands for an offer the stranger never finishes
    const ev = await signEvent({ kind: ROOM_KIND, tags: [['x', keys.name]], content: await seal({ type: 'knock', sdp: `fake-offer ${offer.id}`, name: 'X', rules: RULES }, keys.key), created_at: now() }, postingKey({}));
    ws.send(JSON.stringify(['EVENT', ev]));
  }
  await new Promise((done) => setTimeout(done, 150));
  assert.ok(host.links.size <= MAX_PLAYERS, `forty knocks from forty keys: the host keeps ${host.links.size} connections waiting`);
  await until('the waiting ones let go', () => host.links.size === 0, 3000);
  await ben.join(code);
  await until('the guest', () => ben.state === 'in');
  assert.deepEqual(names(host), ['ANNA', 'BEN']);
  ws.close();
  await w.close();
});

test('browsers that do not reach each other give up and say so', async () => {
  const w = world(), host = w.room('ANNA'), ben = w.room('BEN');
  w.rtc.blocked = true;
  await host.host('AMBER-FOX-27', false);
  await until('the room', () => host.state === 'open');
  await ben.join('AMBER-FOX-27');
  await until('giving up', () => ben.state === 'gone');
  assert.equal(ben.why, 'failed');
  assert.deepEqual(names(host), ['ANNA']);
  await w.close();
});

test('who has set no name goes by one that his key gives him: two words of the shaft, always the same for a key, fit to be a name', () => {
  const keys = Array.from({ length: 300 }, (_, i) => createHash('sha256').update(`key ${i}`).digest('hex'));
  for (const k of keys) {
    const a = aliasOf(k);
    assert.match(a, /^[A-Z]{3,6} [A-Z]{3,5}$/, a);
    assert.ok(a.length <= 12 && cleanName(a) === a, `${a} is a name as a player may set it`);
    assert.equal(aliasOf(k), a, 'the same key, the same name');
  }
  assert.ok(new Set(keys.map(aliasOf)).size > 150, `keys seldom share one (${new Set(keys.map(aliasOf)).size} names for 300 keys)`);
  assert.notEqual(aliasOf('00'.repeat(32)), aliasOf('ff'.repeat(32)));
});

test('clocks that go apart: as long as they agree within SKEW_S, a guest comes in, whichever clock runs behind', async () => {
  assert.ok(SKEW_S >= 60 && SKEW_S <= 300, `a clock may be off by a minute or two, not by hours: ${SKEW_S} s`);
  for (const [h, g] of [[0, -90], [0, 90], [-90, 0], [90, 0]]) {
    const w = world(), host = w.room('ANNA', { now: () => clock + h }), ben = w.room('BEN', { now: () => clock + g });
    await host.host('AMBER-FOX-27', false);
    await until('the room', () => host.state === 'open');
    await ben.join('AMBER-FOX-27');
    await until(`the guest (host clock ${h} s, guest clock ${g} s)`, () => ben.state !== 'knocking');
    assert.equal(ben.state, 'in', `host clock ${h} s, guest clock ${g} s: ${ben.why}`);
    assert.deepEqual(names(host), ['ANNA', 'BEN']);
    await w.close();
  }
});

test('the lobby shows a room whose host runs behind or ahead within SKEW_S, and lets it go STALE_S after it last heard of it, by its own clock', async () => {
  for (const off of [-90, 90]) {
    const w = world(), host = w.room('ANNA', { now: () => clock + off }), lobby = w.lobby();
    await host.host('AMBER-FOX-27', true);
    await until('the room', () => host.state === 'open');
    await until(`the room in the lobby (host clock ${off} s)`, () => lobby.list().length === 1);
    clock += STALE_S - 1;
    assert.equal(lobby.list().length, 1, 'still fresh by the clock of the lobby');
    clock += 2;
    assert.deepEqual(lobby.list(), [], 'gone silent: stale by the clock of the lobby');
    await w.close();
  }
});

test('a guest takes only the answer to his own knock: an answer to another, sealed with the code and addressed to him, changes nothing', async () => {
  const w = world(), ben = w.room('BEN'), code = 'AMBER-FOX-27';
  await ben.join(code);                                          // nobody hosts: no true answer comes
  const keys = await keysOf(code), ws = new w.net.WebSocket(URLS[0]);
  await new Promise((done) => { ws.onopen = done; });
  ws.onmessage = () => {};
  const old = await signEvent({ kind: ROOM_KIND, tags: [['x', keys.name], ['p', ben.key.pk]], content: await seal({ type: 'no', why: 'full', to: ben.key.pk, re: 'f'.repeat(64) }, keys.key), created_at: now() }, postingKey({}));
  ws.send(JSON.stringify(['EVENT', old]));
  await until('the end of the knock', () => ben.state !== 'knocking');
  assert.equal(ben.why, 'none', 'nobody answered this knock: the answer to an older one is not his');
  ws.close();
  await w.close();
});
