// A room for climbing together, with no server: the players find each other over the free
// Nostr relays (nostr.js) and then talk directly, browser to browser (WebRTC data channels).
// One of them hosts; every guest connects to the host, and the host passes on what a guest
// says to the others. The relays carry only the way into a room: a public room's beacon
// (its code and how many wait in it), a guest's knock and the host's answer.
//
// A room has a code that is easy to say and to remember: two words and a number
// (AMBER-FOX-27). Who knows the code can knock. A public room tells its code to everyone who
// looks at the lobby; a private one is not listed. Knock and answer are sealed with a key made
// from the code (AES-GCM), so that what they hold (how the browsers reach each other) does
// not stand on the relays in the open.
//
// The code is a way to find a room, not a secret: there are 92 160 of them, and name and key
// are plain hashes of the code. Who watches the relays while someone knocks can try them all
// in a moment, find a private room that way, and read knock and answer: the name a player
// gave himself and how his browser is reached, his IP address with it. A code long enough to
// keep that secret could not be said aloud. What the game does instead: a browser signs here
// with a key of its own (main.js, roomKey), not with the key of its entries on the lists, so
// that nothing of a room points to a wallet; and it promises no more than this (README).
//
// The players of a room reach each other directly: each can see the others' IP addresses,
// and a public STUN server is asked for the browser's own public address. The game says so
// before a room is opened or entered.
import { signEvent, checkEvent } from './nostr.js';
import { sha256, hex } from './schnorr.js';

export const ROOM_KIND = 25078;                         // an ephemeral kind: relays pass it on and do not keep it
export const LOBBY_TAG = 'skb-lobby', MAX_PLAYERS = 4, BEACON_S = 4, STALE_S = 13;
// How far two clocks may go apart and the players still find each other: what the relays carry
// is dated by the clock of the one who sends it, and asked for by the clock of the one who
// listens. Everything else counts by the listener's own clock.
export const SKEW_S = 120;
export const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];

const FIRST = ['AMBER', 'ASHEN', 'BOLD', 'BRIGHT', 'CALM', 'CLEAR', 'DEEP', 'DUSK', 'EMBER', 'FROST', 'GOLD', 'GREY', 'HIGH', 'IRON', 'JADE', 'KEEN',
  'LONE', 'LUNAR', 'MILD', 'MOSS', 'NIGHT', 'NORTH', 'PALE', 'QUIET', 'RED', 'SILENT', 'SOLAR', 'STILL', 'SWIFT', 'TIDAL', 'WARM', 'WILD'];
const SECOND = ['ARCH', 'BAT', 'BLOOM', 'CAVE', 'CLIFF', 'CRAG', 'DAWN', 'ECHO', 'FERN', 'FLAME', 'FOG', 'FOX', 'GATE', 'GLOW', 'ICE', 'LAMP',
  'LEDGE', 'MOON', 'MOTH', 'OWL', 'PEAK', 'POOL', 'REEF', 'ROCK', 'ROOT', 'SHAFT', 'SPARK', 'STAR', 'STONE', 'TIDE', 'VINE', 'WELL'];

// A new code. rnd gives numbers from 0 up to 1 (the browser's own dice if none is given).
export function makeCode(rnd = null) {
  const dice = rnd || (() => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296);
  const pick = (list) => list[Math.floor(dice() * list.length)];
  return `${pick(FIRST)}-${pick(SECOND)}-${10 + Math.floor(dice() * 90)}`;
}

// The name of a player who has set none: a word of the codes and a creature or a light of the
// shaft, drawn from his key, so that it stays his and everyone sees the same ('FROST OWL').
// Two players without a name can be told apart by it. key: the public key, in hex.
const KIN = ['BAT', 'CRAB', 'EEL', 'FOX', 'HAWK', 'JELLY', 'MOTE', 'MOTH', 'NEWT', 'OPI', 'OWL', 'RAVEN', 'SPARK', 'SQUID', 'WISP', 'WYRM'];
export function aliasOf(key) {
  const k = String(key || ''), a = parseInt(k.slice(0, 8), 16) || 0, b = parseInt(k.slice(8, 16), 16) || 0;
  return `${FIRST[a % FIRST.length]} ${KIN[b % KIN.length]}`;
}

// A code as someone typed it: capitals, and anything between its three parts is a hyphen.
// Returns the code, or '' when it is none.
export function cleanCode(raw) {
  const parts = String(raw ?? '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  if (parts.length !== 3 || !FIRST.includes(parts[0]) || !SECOND.includes(parts[1]) || !/^[1-9]\d$/.test(parts[2])) return '';
  return parts.join('-');
}

const b64 = (u8) => btoa(String.fromCharCode(...u8)), unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// What belongs to a code: the name its knocks travel under, and the key that seals them.
export async function keysOf(code) {
  const name = hex(await sha256(`skb-room:${code}`)).slice(0, 32);
  const key = await crypto.subtle.importKey('raw', await sha256(`skb-seal:${code}`), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { name, key };
}
export async function seal(obj, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
  return `${b64(iv)}.${b64(data)}`;
}
// What a sealed text holds, or null when it was not sealed with this key.
export async function unseal(text, key) {
  try {
    const [iv, data] = String(text).split('.').map(unb64);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)));
  } catch { return null; }
}

// The lobby: the public rooms that wait for players, as their hosts tell it. list() gives
// [{ code, n }], the fullest first; onChange is told when it has changed.
export class Lobby {
  constructor({ pool, rules, now = () => Math.floor(Date.now() / 1000) }) {
    Object.assign(this, { pool, rules, now });
    this.rooms = new Map();                             // code -> { n, at }
    this.onChange = null;
  }
  open() {
    this.pool.onEvent = (ev) => { this._event(ev); };
    this.pool.start();
    this.pool.subscribe('lobby', { kinds: [ROOM_KIND], '#t': [LOBBY_TAG], since: this.now() - SKEW_S });
  }
  async _event(ev) {
    if (ev.kind !== ROOM_KIND || !(await checkEvent(ev))) return;
    let b;
    try { b = JSON.parse(ev.content); } catch { return; }
    const code = cleanCode(b && b.code);
    if (!code || b.rules !== this.rules || !Number.isInteger(b.n) || b.n < 0 || b.n > MAX_PLAYERS) return;
    // A beacon is dated by the host's clock, which may run behind or ahead of this one by up to
    // SKEW_S: it counts as heard now, and grows stale STALE_S after the last one, by this clock.
    // One dated further off is no room. Its date only orders the beacons of one host.
    const t = this.now();
    if (Math.abs(ev.created_at - t) > SKEW_S) return;
    const had = this.rooms.get(code);
    if (had && had.stamp > ev.created_at) return;
    if (b.n === 0 || b.n >= MAX_PLAYERS) this.rooms.delete(code);      // closed, begun or full: no longer open
    else this.rooms.set(code, { n: b.n, at: t, stamp: ev.created_at });
    if (this.onChange) this.onChange();
  }
  list() {
    const t = this.now();
    for (const [code, r] of this.rooms) if (t - r.at > STALE_S) this.rooms.delete(code);      // a host that has gone silent
    return [...this.rooms].map(([code, r]) => ({ code, n: r.n })).sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1));
  }
}

// A room. state: 'idle', 'opening' (the host waits for a relay), 'open' (hosting),
// 'knocking' (a guest waits for the host), 'in' (a guest is in), 'gone' (it is over; why
// says why: 'none' nobody answered, 'full', 'begun', 'rules' another state of the game,
// 'closed' the host has left, 'left', 'failed').
//   pool    relays of its own      key     the browser's key (nostr.js)
//   rules   T.RULES                name    what the player is called
//   rtc     makes a connection: () => new RTCPeerConnection(...)
// players: [{ id, name, host }] in the order they came, the host first; me: this player's id.
// onChange() is told when state or players change, onData(from, msg) what another player said.
export class Room {
  constructor({ pool, key, rules, name = '', rtc, now = () => Math.floor(Date.now() / 1000), wait = 12000 }) {
    Object.assign(this, { pool, key, rules, name, rtc, now, wait });
    this.state = 'idle'; this.why = '';
    this.code = ''; this.open = false; this.hosting = false;
    this.me = key.pk.slice(0, 12);
    this.players = [];
    this.links = new Map();                             // id -> { pc, dc }: the host's guests, or the guest's host
    this.locked = false;                                // the climb has begun: nobody else comes in
    this.onChange = null; this.onData = null;
    this.timer = null;
  }

  _set(state, why = '') { this.state = state; this.why = why; if (this.onChange) this.onChange(); }
  _event(tags, content) { return signEvent({ kind: ROOM_KIND, tags, content, created_at: this.now() }, this.key); }

  // Opens a room and hosts it. open: it is told to the lobby.
  async host(code, open) {
    Object.assign(this, { code, open, hosting: true });
    this.keys = await keysOf(code);
    this.players = [{ id: this.me, name: this.name, host: true }];
    this._set('opening');
    this.pool.onEvent = (ev) => { this._knock(ev); };
    this.pool.onChange = () => { if (this.state === 'opening' && this.pool.connected()) { this._set('open'); this._beacon(); } };
    this.pool.start();
    this.pool.subscribe('room', { kinds: [ROOM_KIND], '#x': [this.keys.name], since: this.now() - SKEW_S });      // a guest's clock may run behind
    this.timer = setInterval(() => this._beacon(), BEACON_S * 1000);
    if (this.pool.connected()) { this._set('open'); this._beacon(); }
  }

  // The host tells the lobby that the room waits, and how many are in it.
  async _beacon(n = this.locked ? 0 : this.players.length) {
    if (!this.hosting || !this.open || this.state !== 'open') return;
    this.pool.publish(await this._event([['t', LOBBY_TAG]], JSON.stringify({ code: this.code, n, rules: this.rules })));
  }

  // A guest has knocked: the host lets him in, or tells him why not.
  async _knock(ev) {
    if (ev.kind !== ROOM_KIND || this.seen?.has(ev.id) || !(await checkEvent(ev))) return;
    if ((this.seen ||= new Set()).size >= 1000) this.seen.clear();      // what came before is long out of the window of the subscription
    this.seen.add(ev.id);
    const msg = await unseal(ev.content, this.keys.key), id = ev.pubkey.slice(0, 12);
    if (!msg || msg.type !== 'knock' || typeof msg.sdp !== 'string' || this.state !== 'open' || this.links.has(id) || id === this.me) return;
    const no = msg.rules !== this.rules ? 'rules' : this.locked ? 'begun' : this.players.length >= MAX_PLAYERS ? 'full' : '';
    const reply = async (body) => this.pool.publish(await this._event([['x', this.keys.name], ['p', ev.pubkey]], await seal({ ...body, to: ev.pubkey, re: ev.id }, this.keys.key)));      // re: the knock it answers
    if (no) { reply({ type: 'no', why: no }); return; }
    // Knocks that never become a connection: only a few wait at once, each for as long as a
    // guest waits for his answer. Anyone can make keys without end; the host's connections are not.
    if ([...this.links.values()].filter((l) => !l.joined).length >= MAX_PLAYERS) return;
    const pc = this.rtc(), link = { pc, dc: null, name: String(msg.name || '').slice(0, 12) };
    this.links.set(id, link);
    setTimeout(() => { if (this.links.get(id) === link && !link.joined) this._drop(id); }, this.wait);
    pc.ondatachannel = (e) => {
      link.dc = e.channel;
      link.dc.onopen = () => {
        if (link.joined) return;                        // a channel that is open already may say so once more
        link.joined = true;
        if (this.locked || this.players.length >= MAX_PLAYERS) { this._drop(id); return; }
        this.players.push({ id, name: link.name, host: false });
        this._roster(); this._beacon();
        if (this.onChange) this.onChange();
      };
      link.dc.onmessage = (m) => this._heard(id, m.data);
      link.dc.onclose = () => this._drop(id);
      if (link.dc.readyState === 'open') link.dc.onopen();
    };
    pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) this._drop(id); };
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc);
      reply({ type: 'yes', sdp: pc.localDescription.sdp });
    } catch { this._drop(id); }
  }

  // Knocks at a room, as a guest.
  async join(code) {
    Object.assign(this, { code, hosting: false });
    this.keys = await keysOf(code);
    this._set('knocking');
    const pc = this.rtc(), dc = pc.createDataChannel('skb'), link = { pc, dc };
    this.links.set('host', link);
    let knocked = null;                                 // the id of this knock: only an answer to it counts
    dc.onopen = () => { clearTimeout(this.timer); this._set('in'); };
    dc.onmessage = (m) => this._heard('host', m.data);
    dc.onclose = () => { if (this.state === 'in' || this.state === 'knocking') this._end('closed'); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState) && this.state !== 'gone') this._end(this.state === 'in' ? 'closed' : 'failed'); };
    this.pool.onEvent = async (ev) => {
      if (ev.kind !== ROOM_KIND || this.state !== 'knocking' || !(await checkEvent(ev))) return;
      const msg = await unseal(ev.content, this.keys.key);
      if (!msg || msg.to !== this.key.pk || !knocked || msg.re !== knocked) return;      // an answer to an older knock is not for this one
      if (msg.type === 'no') this._end(['full', 'begun', 'rules'].includes(msg.why) ? msg.why : 'failed');
      else if (msg.type === 'yes' && typeof msg.sdp === 'string' && !link.answered) {
        link.answered = true;
        try { await pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp }); } catch { this._end('failed'); }
      }
    };
    this.pool.start();
    this.pool.subscribe('room', { kinds: [ROOM_KIND], '#x': [this.keys.name], '#p': [this.key.pk], since: this.now() - SKEW_S });      // the host's clock may run behind
    this.timer = setTimeout(() => { if (this.state === 'knocking') this._end(link.answered ? 'failed' : 'none'); }, this.wait);      // nobody answered, or the browsers did not reach each other
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      for (let i = 0; i < 50 && !this.pool.connected() && this.state === 'knocking'; i++) await new Promise((r) => setTimeout(r, 100));
      if (this.state !== 'knocking') return;
      const knock = await this._event([['x', this.keys.name]], await seal({ type: 'knock', sdp: pc.localDescription.sdp, name: this.name, rules: this.rules }, this.keys.key));
      knocked = knock.id;
      const took = (await this.pool.publish(knock)).some((r) => r.ok);
      if (!took && this.state === 'knocking') this._end('failed');
    } catch { if (this.state === 'knocking') this._end('failed'); }
  }

  // The host tells everyone who is in the room.
  _roster() { this._tell(null, { t: 'room', players: this.players }); }

  // What came over a channel. The host passes a guest's words on to the other guests.
  _heard(from, text) {
    let msg;
    try { msg = JSON.parse(text); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (this.hosting) {
      if (msg.t === 'room') return;                     // only the host says who is in
      for (const [id, l] of this.links) if (id !== from && l.dc && l.dc.readyState === 'open') l.dc.send(JSON.stringify({ ...msg, from }));
      if (this.onData) this.onData(from, msg);
    } else if (msg.t === 'room' && Array.isArray(msg.players)) {
      this.players = msg.players.slice(0, MAX_PLAYERS).map((p) => ({ id: String(p.id), name: String(p.name || '').slice(0, 12), host: !!p.host }));
      if (this.onChange) this.onChange();
    } else if (this.onData) this.onData(typeof msg.from === 'string' ? msg.from : this.players[0]?.id || 'host', msg);
  }

  _tell(only, msg) {
    const text = JSON.stringify(msg);
    for (const [id, l] of this.links) if ((!only || id === only) && l.dc && l.dc.readyState === 'open') { try { l.dc.send(text); } catch { /* gone */ } }
  }

  // Says something to everyone else in the room.
  send(msg) { this._tell(null, this.hosting ? { ...msg, from: this.me } : msg); }

  // The climb begins: the host lets nobody else in and takes the room out of the lobby.
  lock(on = true) { this.locked = on; this._beacon(); }

  // A guest has gone (the host's side).
  _drop(id) {
    const l = this.links.get(id);
    if (!l) return;
    this.links.delete(id);
    try { l.pc.close(); } catch { /* closed */ }
    const n = this.players.length;
    this.players = this.players.filter((p) => p.id !== id);
    if (this.players.length === n) return;
    this._roster(); this._beacon();
    if (this.onData) this.onData(id, { t: 'left' });
    if (this.onChange) this.onChange();
  }

  _end(why) {
    if (this.state === 'gone') return;
    this._close();
    this._set('gone', why);
  }

  _close() {
    clearTimeout(this.timer); clearInterval(this.timer);
    for (const l of this.links.values()) { try { if (l.dc) l.dc.close(); l.pc.close(); } catch { /* closed */ } }
    this.links.clear();
    this.pool.stop();
  }

  // Leaves the room. A host who leaves closes it for everyone.
  async leave() {
    if (this.state === 'gone' || this.state === 'idle') return;
    if (this.hosting && this.open && this.state === 'open') { try { await this._beacon(0); } catch { /* the beacon just fades */ } }
    this._end('left');
  }
}

// Waits until a connection knows all the ways it can be reached, or two seconds at most.
function gathered(pc) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') { resolve(); return; }
    const done = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); resolve(); } };
    const t = setTimeout(resolve, 2000);
    pc.onicegatheringstatechange = done;
  });
}
