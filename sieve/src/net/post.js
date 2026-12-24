// A worker: the guilds' messages over public Nostr relays. Nothing is opened before the first message to it, and that is only sent once a player has said yes (game/guild.js).
// Every message is signed with a key that is used for nothing else; what comes in is checked before anybody hears of it.
// in:  { start: { sk, relays, since, known: [ids], mine: [events] } }   { say: d, code, key } a message to sign and send   { more } ask again now   { stop }
// out: { me }   { got: [{ id, pk, at, d }], event? }   { sent: key, event }   { out: id, relays }   { state: { up, of, ready } }
import { publicKey, sign, verify, sha256, hex, unhex } from './schnorr.js';
export const KIND = 8574, TAG = 'the-sieve-guilds', KEEP = 60 * 86400, PAGE = 400;
const enc = new TextEncoder(), secs = () => Math.floor(Date.now() / 1000);
// a guild's own key comes out of its code, so whoever has the code can show it, and nobody else
export async function keyOf(code) { const k = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('the-sieve-guild/1'), iterations: 60000 }, k, 256)); b[0] &= 127; const pk = hex(publicKey(b)); return { sk: b, pk }; }
const oath = (pk) => sha256(`the-sieve-join/1:${pk}`);
export async function seal(sk, pk, d, at = secs()) { const e = { pubkey: pk, created_at: at, kind: KIND, tags: [['t', TAG], ['expiration', String(at + KEEP)]], content: JSON.stringify(d) }; e.id = hex(await idOf(e)); e.sig = hex(await sign(unhex(e.id), sk)); return e; }
const idOf = (e) => sha256(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]));
export async function joining(d, code, pk) { if (!code) return { ...d, g: '' }; const G = await keyOf(code); return { ...d, g: G.pk, p: hex(await sign(await oath(pk), G.sk)) }; }
export async function open(e) {
  if (!e || e.kind !== KIND || typeof e.content !== 'string' || e.content.length > 600 || !Array.isArray(e.tags) || !e.tags.some((t) => t[0] === 't' && t[1] === TAG) || !/^[0-9a-f]{64}$/.test(e.id) || !/^[0-9a-f]{64}$/.test(e.pubkey) || !/^[0-9a-f]{128}$/.test(e.sig) || !Number.isInteger(e.created_at)) return null;
  let d; try { d = JSON.parse(e.content); } catch { return null; } if (hex(await idOf(e)) !== e.id || !(await verify(unhex(e.sig), unhex(e.id), unhex(e.pubkey)))) return null;
  if (d?.k === 'join' && d.g && !(/^[0-9a-f]{64}$/.test(d.g) && /^[0-9a-f]{128}$/.test(d.p) && await verify(unhex(d.p), await oath(e.pubkey), unhex(d.g)))) return null; if (d?.k === 'join') delete d.p; return { id: e.id, pk: e.pubkey, at: e.created_at, d };
}

export class Post {
  constructor(tell) { this.tell = tell; this.socks = new Map(); this.known = new Set(); this.bad = new Set(); this.mine = new Map(); this.line = []; this.busy = false; this.on = false; }
  start({ sk, relays, since, known = [], mine = [] }) { this.sk = unhex(sk); this.pk = hex(publicKey(this.sk)); this.since = since; for (const id of known) this.known.add(id); for (const e of mine) this.mine.set(e.id, e); this.on = true; this.tell({ me: this.pk }); for (const u of relays) this.sock(u); }
  stop() { this.on = false; for (const s of this.socks.values()) { clearTimeout(s.t); s.ws?.close(); } this.socks.clear(); }
  state() { const L = [...this.socks.values()]; this.tell({ state: { up: L.filter((s) => s.up).length, of: L.length, ready: L.some((s) => s.whole) } }); }
  sock(url, fails = 0) {
    if (!this.on) return; const s = { url, up: false, whole: false, has: new Set(), t: 0, fails, n: 0 }; this.socks.set(url, s); let ws; try { ws = s.ws = new WebSocket(url); } catch { return; } const no = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => { clearTimeout(no); s.up = true; s.fails = 0; this.ask(s); this.state(); }; ws.onerror = () => {}; ws.onclose = () => { clearTimeout(no); if (!this.on || this.socks.get(url) !== s) return; s.up = s.whole = false; this.state(); s.t = setTimeout(() => this.sock(url, s.fails + 1), Math.min(300, 4 * 2 ** s.fails) * 1000 * (0.7 + Math.random() * 0.6)); };
    ws.onmessage = (m) => { let d; try { d = JSON.parse(m.data); } catch { return; } if (d[0] === 'EVENT') { const e = d[2]; if (e?.id) { s.has.add(e.id); s.n++; if (Number.isInteger(e.created_at)) s.low = Math.min(s.low, e.created_at); this.take(e); } } else if (d[0] === 'EOSE') this.end(s, d[1]); else if (d[0] === 'OK') { if (d[2]) { s.has.add(d[1]); this.tell({ out: d[1], relays: [...this.socks.values()].filter((x) => x.has.has(d[1])).length }); } } };
  }
  put(s, a) { try { if (s.ws.readyState === 1) s.ws.send(JSON.stringify(a)); } catch { /* it comes back by itself */ } }
  // what is new from now on in one asking that stays open, what has been in others, a page at a time, from the latest back
  ask(s) { const f = { kinds: [KIND], '#t': [TAG] }; this.put(s, ['REQ', 'new', { ...f, since: secs() - 120 }]); s.n = 0; s.low = secs() + 900; this.put(s, ['REQ', 'old', { ...f, since: this.since, limit: PAGE }]); }
  end(s, id) {
    if (id !== 'old' && !/^old/.test(id)) return; this.put(s, ['CLOSE', id]); if (s.n >= PAGE * 0.2 && s.low > this.since && s.low !== s.was && (s.pages = (s.pages || 0) + 1) < 40) { s.was = s.low; s.n = 0; this.put(s, ['REQ', `old${s.pages}`, { kinds: [KIND], '#t': [TAG], since: this.since, until: s.low, limit: PAGE }]); return; }
    s.whole = true; for (const e of this.mine.values()) if (!s.has.has(e.id)) this.put(s, ['EVENT', e]); this.idle(() => this.state());      // what one has said oneself and this one does not have, it is told again
  }
  idle(f) { if (this.busy) this.line.push(f); else f(); }
  async take(e) { if (this.known.has(e.id) || this.bad.has(e.id)) return; this.known.add(e.id); this.line.push(e); if (this.busy) return; this.busy = true; let out = []; const flush = () => { if (out.length) this.tell({ got: out }); out = []; }; while (this.line.length) { const x = this.line.shift(); if (typeof x === 'function') { flush(); x(); continue; } const m = await open(x).catch(() => null); if (m) out.push(m); else { this.known.delete(x.id); this.bad.add(x.id); } if (out.length > 40) flush(); } flush(); this.busy = false; }
  async say(d, code, key) { const full = d.k === 'join' ? await joining(d, code, this.pk) : d, e = await seal(this.sk, this.pk, full); this.mine.set(e.id, e); this.known.add(e.id); const m = await open(e); this.tell({ sent: key, event: e, got: [m] }); for (const s of this.socks.values()) if (s.up) this.put(s, ['EVENT', e]); }
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { const P = new Post((m) => postMessage(m)); let turn = Promise.resolve(); onmessage = ({ data: d }) => { turn = turn.then(async () => { if (d.start) P.start(d.start); else if (d.say) await P.say(d.say, d.code, d.key); else if (d.more) for (const s of P.socks.values()) { if (s.up) P.ask(s); } else if (d.stop) P.stop(); }).catch((e) => postMessage({ failed: d.key || '', why: String(e?.message || e) })); }; }
