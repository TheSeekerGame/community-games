// Nostr, the small part of it the lists of the best need: a key kept in this browser, signed
// events (NIP-01), and a few free public relays, written to and read from together. Events
// are checked here (id and signature) before anything else looks at them.
// Adapted from Low Pass (TheSeekerGame/community-games, lowpass/src/net/nostr.js),
// MIT OR Apache-2.0: the key is kept where the game says, a pool can be stopped, and an
// event's id is worked out anew on every check.
import { sign, verify, publicKey, sha256, hex, unhex } from './schnorr.js';

// Six free, open relays (no account, no payment), the same Low Pass writes to. Every entry
// goes to all of them and is read from all of them: the lists last while any one keeps them.
export const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub', 'wss://nostr.mom', 'wss://relay.nostr.net'];

// The key that signs this browser's entries: made once, kept in the browser, never sent
// anywhere. kept is what the browser holds for the lists ({ sk, … }); returns { sk, pk }.
export function postingKey(kept) {
  if (!kept.sk || !/^[0-9a-f]{64}$/.test(kept.sk)) {
    for (;;) {
      const sk = crypto.getRandomValues(new Uint8Array(32));
      try { publicKey(sk); kept.sk = hex(sk); break; } catch { /* out of range: again */ }
    }
  }
  const sk = unhex(kept.sk);
  return { sk, pk: hex(publicKey(sk)) };
}

export async function eventId(ev) {
  return hex(await sha256(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content])));
}

export async function signEvent(ev, key) {
  const e = { ...ev, pubkey: key.pk, created_at: ev.created_at ?? Math.floor(Date.now() / 1000) };
  e.id = await eventId(e);
  e.sig = hex(await sign(unhex(e.id), key.sk));
  return e;
}

// Whether an event is what its id says and is signed by its key. The id is worked out anew
// every time (it is the hash of everything the event holds), so nothing can ride on the id
// of another event; only the check of the signature, which is the slow part, is remembered.
const signed = new Map();   // id and signature -> boolean
export async function checkEvent(ev) {
  if (!ev || typeof ev.id !== 'string' || typeof ev.sig !== 'string' || typeof ev.pubkey !== 'string') return false;
  if (!Array.isArray(ev.tags) || typeof ev.content !== 'string' || !Number.isInteger(ev.created_at) || !Number.isInteger(ev.kind)) return false;
  try {
    if (!/^[0-9a-f]{64}$/.test(ev.pubkey) || !/^[0-9a-f]{128}$/.test(ev.sig) || (await eventId(ev)) !== ev.id) return false;
    const k = `${ev.id}:${ev.sig}`;
    if (!signed.has(k)) signed.set(k, await verify(unhex(ev.sig), unhex(ev.id), unhex(ev.pubkey)));
    return signed.get(k);
  } catch { return false; }
}

class Relay {
  constructor(url, pool) {
    this.url = url;
    this.pool = pool;
    this.ws = null;
    this.state = 'idle';     // idle | connecting | open | closed
    this.wait = 1000;
    this.timer = null;
    this.pending = new Map(); // event id -> those who wait for its answer
  }
  connect() {
    if (this.pool.stopped || (this.ws && (this.state === 'open' || this.state === 'connecting'))) return;
    this.state = 'connecting';
    let ws;
    try { ws = new WebSocket(this.url); } catch { this.state = 'closed'; this._retry(); return; }
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.state = 'open';
      this.wait = 1000;
      for (const [id, f] of this.pool.subs) this.ask(id, f);
      this.pool._changed();
    };
    ws.onmessage = (m) => {
      if (this.ws !== ws) return;
      let msg;
      try { msg = JSON.parse(m.data); } catch { return; }
      if (!Array.isArray(msg)) return;
      if (msg[0] === 'EVENT' && msg[2]) this.pool._event(msg[2], this, msg[1]);
      else if (msg[0] === 'EOSE') this.pool._eose(msg[1], this);
      else if (msg[0] === 'CLOSED') this.pool._eose(msg[1], this);
      else if (msg[0] === 'OK') {
        const waiting = this.pending.get(msg[1]);
        if (waiting) { this.pending.delete(msg[1]); for (const f of waiting) f({ ok: !!msg[2], why: String(msg[3] || '') }); }
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.state = 'closed';
      this._drop();                                   // whoever waits for an answer of it waits no longer
      this.pool._eoseAll(this);                       // whoever waits for this relay waits no longer
      this.pool._changed();
      this._retry();
    };
    ws.onerror = () => { try { ws.close(); } catch { /* closing */ } };
  }
  _retry() {
    if (this.pool.stopped) return;
    this.timer = setTimeout(() => this.connect(), this.wait);
    this.wait = Math.min(60000, this.wait * 2);
  }
  close() {
    clearTimeout(this.timer);
    const ws = this.ws;
    this.ws = null; this.state = 'closed';
    this._drop();
    if (ws) { try { ws.close(); } catch { /* gone */ } }
  }
  // Asks for what the relay holds. One that has not sent all of it in `quiet` ms counts as done
  // with it, so that nothing waits on it without end; what it sends later is still heard.
  ask(id, filters) {
    const ws = this.ws;
    if (!this.send(['REQ', id, ...filters])) return;
    setTimeout(() => {
      if (this.ws === ws && this.state === 'open' && !(this.pool.ended.get(id) || new Set()).has(this.url)) this.pool._eose(id, this);
    }, this.pool.quiet);
  }
  send(msg) {
    if (this.state === 'open') { try { this.ws.send(JSON.stringify(msg)); return true; } catch { /* closed */ } }
    return false;
  }
  _drop() {
    const all = [...this.pending.values()].flat();
    this.pending.clear();
    for (const f of all) f({ ok: false, why: 'closed' });
  }
  // Resolves with { ok, why } in any case: with the relay's answer, or 'not connected',
  // 'closed', or 'no answer' after `wait` ms. The same event may be on its way twice: both
  // who sent it get the answer.
  publish(ev, wait = this.pool.patience) {
    return new Promise((resolve) => {
      if (!this.send(['EVENT', ev])) { resolve({ ok: false, why: 'not connected' }); return; }
      const waiting = this.pending.get(ev.id) || [];
      waiting.push(resolve);
      this.pending.set(ev.id, waiting);
      setTimeout(() => {
        const now = this.pending.get(ev.id), i = now ? now.indexOf(resolve) : -1;
        if (i < 0) return;
        now.splice(i, 1);
        if (!now.length) this.pending.delete(ev.id);
        resolve({ ok: false, why: 'no answer' });
      }, wait);
    });
  }
}

export class Pool {
  constructor(urls = RELAYS) {
    this.relays = urls.map((u) => new Relay(u, this));
    this.subs = new Map();        // id -> [filters]
    this.where = new Map();       // event id -> Set of relay urls that sent it
    this.ended = new Map();       // sub id -> Set of relay urls that finished sending
    this.onEvent = null;          // (event, relay)
    this.onEose = null;           // (subId, relay)
    this.onChange = null;
    this.started = false;
    this.stopped = false;
    this.patience = 6000;         // ms a relay has for its answer to an event
    this.quiet = 8000;            // ms a relay has to send all it holds for a request
  }
  start() {
    if (this.started) return;
    this.started = true;
    for (const r of this.relays) r.connect();
  }
  // Closes every connection for good: nothing is retried, nothing more is heard.
  stop() {
    this.stopped = true;
    for (const r of this.relays) r.close();
  }
  // Relays that are away are tried now, not when their turn comes.
  wake() {
    if (this.stopped) return;
    for (const r of this.relays) if (r.state === 'closed') { clearTimeout(r.timer); r.connect(); }
  }
  subscribe(id, ...filters) {
    this.subs.set(id, filters);
    for (const r of this.relays) r.ask(id, filters);
  }
  async publish(ev) {
    const results = await Promise.all(this.relays.map((r) => r.publish(ev)));
    for (let i = 0; i < results.length; i++) if (results[i].ok) this._has(ev.id, this.relays[i].url);
    return results;
  }
  // to some relays only (an entry passed on to those that lost it)
  async publishTo(ev, urls) {
    const rs = this.relays.filter((r) => urls.includes(r.url));
    const results = await Promise.all(rs.map((r) => r.publish(ev)));
    rs.forEach((r, i) => { if (results[i].ok) this._has(ev.id, r.url); });
    return results;
  }
  _has(id, url) {
    let w = this.where.get(id);
    if (!w) this.where.set(id, (w = new Set()));
    w.add(url);
  }
  connected() {
    return this.relays.filter((r) => r.state === 'open').length;
  }
  // Whether every relay has either sent all it has for a subscription or is not there.
  settled(id) {
    const e = this.ended.get(id) || new Set();
    return this.relays.every((r) => e.has(r.url));
  }
  _event(ev, relay) {
    if (this.stopped || !ev || !ev.id) return;
    if (relay) this._has(ev.id, relay.url);
    if (this.onEvent) this.onEvent(ev, relay);                // every copy: whoever listens checks it and knows what he has
  }
  _eose(id, relay) {
    if (this.stopped) return;
    let e = this.ended.get(id);
    if (!e) this.ended.set(id, (e = new Set()));
    if (relay) e.add(relay.url);
    if (this.onEose) this.onEose(id, relay);
  }
  _eoseAll(relay) { for (const id of this.subs.keys()) this._eose(id, relay); }
  _changed() { if (!this.stopped && this.onChange) this.onChange(); }
}
