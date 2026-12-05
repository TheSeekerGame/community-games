// The net made of fakes, for the tests of the lists: Nostr relays that live in memory, a
// wallet with a throwaway key, and a chain that says how many seekers an address holds.
// Nothing here reaches a real relay, wallet or chain. For the tests; not part of the game.
import { signAsync, getPublicKey } from '../vendor/noble-secp256k1.js';
import { keccak256, toHex, fromHex } from '../src/net/keccak.js';

function match(ev, f) {
  if (f.ids && !f.ids.includes(ev.id)) return false;
  if (f.kinds && !f.kinds.includes(ev.kind)) return false;
  if (f.authors && !f.authors.includes(ev.pubkey)) return false;
  if (f.since && ev.created_at < f.since) return false;
  if (f.until && ev.created_at > f.until) return false;
  for (const k of Object.keys(f)) {
    if (k[0] !== '#') continue;
    if (!ev.tags.some((t) => t[0] === k.slice(1) && f[k].includes(t[1]))) return false;
  }
  return true;
}

// Relays in memory. Each address is a relay of its own with its own events; a relay keeps
// of a replaceable event (kind 30000 to 39999) only the newest from a key under a name, and
// an ephemeral one (kind 20000 to 29999) it passes on to whoever listens and does not keep,
// as real ones do. passed holds every ephemeral event a relay has seen, for the tests. Returns { WebSocket: the class the game opens, relay(url): { events, down },
// sockets: every socket ever opened, opened(): how many are open now }.
// A relay that is down refuses every connection; one that is slow (ms) opens only after that time;
// one that is mute takes an event and never answers; one that refuses (a reason) takes none;
// one that is deaf takes a request and never answers it (it sends nothing, not even that it has sent all).
export function fakeRelays() {
  const relays = new Map(), sockets = [];
  const relay = (url) => {
    if (!relays.has(url)) relays.set(url, { events: [], passed: [], down: false, slow: 0, mute: false, refuses: '', deaf: false, subs: new Set() });
    return relays.get(url);
  };
  const later = (fn) => setTimeout(fn, 0);
  class WebSocket {
    constructor(url) {
      this.url = url; this.readyState = 0; this.home = relay(url);
      sockets.push(this);
      later(() => {
        if (this.readyState !== 0) return;
        if (this.home.down) { this.readyState = 3; if (this.onerror) this.onerror({}); if (this.onclose) this.onclose({}); return; }
        setTimeout(() => {
          if (this.readyState !== 0) return;
          this.readyState = 1;
          if (this.onopen) this.onopen({});
        }, this.home.slow);
      });
    }
    _tell(msg) { later(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(msg) }); }); }
    send(text) {
      if (this.readyState !== 1) throw new Error('The socket is not open');
      const msg = JSON.parse(text), home = this.home;
      if (msg[0] === 'EVENT') {
        const ev = msg[1], d = (ev.tags.find((t) => t[0] === 'd') || [])[1];
        if (home.mute) return;
        if (home.refuses) { this._tell(['OK', ev.id, false, home.refuses]); return; }
        if (ev.kind >= 30000 && ev.kind < 40000) {
          const old = home.events.findIndex((e) => e.kind === ev.kind && e.pubkey === ev.pubkey && (e.tags.find((t) => t[0] === 'd') || [])[1] === d);
          if (old >= 0 && home.events[old].created_at > ev.created_at) { this._tell(['OK', ev.id, false, 'replaced: have a newer one']); return; }
          if (old >= 0) home.events.splice(old, 1);
        }
        const fleeting = ev.kind >= 20000 && ev.kind < 30000;
        if (fleeting ? !home.passed.some((e) => e.id === ev.id) : !home.events.some((e) => e.id === ev.id)) {
          (fleeting ? home.passed : home.events).push(ev);
          for (const s of home.subs) if (s.sock.readyState === 1 && s.filters.some((f) => match(ev, f))) s.sock._tell(['EVENT', s.id, ev]);
        }
        this._tell(['OK', ev.id, true, '']);
      } else if (msg[0] === 'REQ') {
        const [, id, ...filters] = msg;
        if (home.deaf) return;
        home.subs.add({ sock: this, id, filters });
        const out = home.events.filter((e) => filters.some((f) => match(e, f))).sort((a, b) => b.created_at - a.created_at);
        for (const e of out.slice(0, Math.min(...filters.map((f) => f.limit || 500)))) this._tell(['EVENT', id, e]);
        this._tell(['EOSE', id]);
      }
    }
    close() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      for (const s of this.home.subs) if (s.sock === this) this.home.subs.delete(s);
      later(() => { if (this.onclose) this.onclose({}); });
    }
  }
  return { WebSocket, relay, sockets, opened: () => sockets.filter((s) => s.readyState === 1).length };
}

// A wallet with a throwaway key (n picks one of many). It answers the two things the game
// may ask for and keeps every request in asked; anything else it refuses. refuse: it turns
// the signature down, as a player who closes the wallet's window does.
export function fakeWallet(n = 1, { refuse = false } = {}) {
  const priv = keccak256(new TextEncoder().encode(`kinetic bounce test wallet ${n}`));
  const address = '0x' + toHex(keccak256(getPublicKey(priv, false).slice(1))).slice(24);
  const asked = [];
  const provider = {
    isMetaMask: false,
    async request({ method, params }) {
      asked.push({ method, params });
      if (method === 'eth_requestAccounts') return [address];
      if (method === 'personal_sign') {
        if (refuse) throw Object.assign(new Error('User rejected the request.'), { code: 4001 });
        const body = fromHex(params[0]);
        const hash = keccak256(new Uint8Array([...new TextEncoder().encode(`\x19Ethereum Signed Message:\n${body.length}`), ...body]));
        const sig = await signAsync(hash, priv);
        return '0x' + toHex(sig.toCompactRawBytes()) + (27 + sig.recovery).toString(16);
      }
      throw new Error(`The game must never ask a wallet for ${method}`);
    },
  };
  return { address, provider, asked };
}

// A chain that knows who holds seekers. holders: { address: count }. down: it does not answer.
// It keeps every list of addresses it was asked about in asked.
export function fakeChain(holders = {}) {
  const chain = {
    holders, down: false, asked: [],
    async balances(addresses) {
      chain.asked.push([...addresses]);
      if (chain.down) throw new Error('The chain does not answer');
      return addresses.map((a) => chain.holders[a.toLowerCase()] || 0);
    },
  };
  return chain;
}

// What a public RPC answers to the one question the game asks the chain: how many seekers
// each of some addresses holds, through Multicall3 (body: the request as the game sends it).
// The answer is the list of results as the chain encodes it: for each call whether it
// succeeded and its 32 bytes.
export function rpcAnswer(body, holders) {
  const word = (n) => BigInt(n).toString(16).padStart(64, '0'), all = rpcAnswer.addresses(body), n = all.length;
  const heads = all.map((_, k) => word(32 * n + 128 * k));
  const tuples = all.map((a) => word(1) + word(64) + word(32) + word(holders[a] || 0));
  return '0x' + word(32) + word(n) + heads.join('') + tuples.join('');
}
// The addresses such a request asks about, lowercase. Anything but a read is refused.
rpcAnswer.addresses = (body) => {
  const msg = JSON.parse(body);
  if (msg.method !== 'eth_call') throw new Error(`The game must never ask the chain for ${msg.method}`);
  return [...msg.params[0].data.matchAll(/70a08231000000000000000000000000([0-9a-f]{40})/g)].map((m) => '0x' + m[1]);
};

// Direct connections between browsers, made of fakes: the class the game makes connections
// with. An offer and its answer are short texts that name the two ends; when the answer has
// come back, both ends of the data channel open. blocked: the browsers do not reach each
// other (a strict network): offers and answers pass, nothing opens. made: every connection.
export function fakeRtc() {
  const made = [], net = { made, blocked: false };
  class Channel {
    constructor() { this.readyState = 'connecting'; this.peer = null; }
    send(text) {
      if (this.readyState !== 'open') throw new Error('The channel is not open');
      const p = this.peer;
      setTimeout(() => { if (p.readyState === 'open' && p.onmessage) p.onmessage({ data: text }); }, 0);
    }
    close() {
      if (this.readyState === 'closed') return;
      this.readyState = 'closed';
      const p = this.peer;
      setTimeout(() => {
        if (this.onclose) this.onclose({});
        if (p && p.readyState !== 'closed') { p.readyState = 'closed'; if (p.onclose) p.onclose({}); }
      }, 0);
    }
  }
  net.RTCPeerConnection = class {
    constructor(config) { this.config = config; this.iceGatheringState = 'complete'; this.connectionState = 'new'; this.localDescription = null; this.id = made.push(this); }
    createDataChannel() { this.dc = new Channel(); return this.dc; }
    async createOffer() { return { type: 'offer', sdp: `fake-offer ${this.id}` }; }
    async createAnswer() { return { type: 'answer', sdp: `fake-answer ${this.id} to ${this.remote}` }; }
    async setLocalDescription(d) { this.localDescription = d; }
    async setRemoteDescription(d) {
      if (d.type === 'offer') {
        const m = /^fake-offer (\d+)$/.exec(d.sdp);
        if (!m || !made[m[1] - 1]) throw new Error('no such offer');
        this.remote = Number(m[1]);
        return;
      }
      const m = /^fake-answer (\d+) to (\d+)$/.exec(d.sdp);
      if (!m || Number(m[2]) !== this.id) throw new Error('an answer to another offer');
      if (net.blocked) return;
      const other = made[m[1] - 1], a = this.dc, b = new Channel();
      a.peer = b; b.peer = a; other.dc = b;
      setTimeout(() => {
        if (a.readyState === 'closed') return;
        a.readyState = 'open'; b.readyState = 'open';
        this.connectionState = 'connected'; other.connectionState = 'connected';
        if (other.ondatachannel) other.ondatachannel({ channel: b });
        if (a.onopen) a.onopen({});
        if (b.onopen) b.onopen({});                     // a real browser tells the receiving end too, though it is open already
      }, 0);
    }
    close() { this.connectionState = 'closed'; if (this.dc) this.dc.close(); }
  };
  return net;
}
