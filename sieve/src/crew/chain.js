// SEEKER NET as it is right now, read from Robinhood Chain's public RPCs. Read only: eth_call,
// eth_getLogs and eth_blockNumber, nothing else; no key, nothing is ever written.
// Without a network everything still answers, from the shipped snapshot or what was last seen.
// Adapted from Low Pass, Soundings and SeekerCraft (TheSeekerGame/community-games, MIT OR
// Apache-2.0), which follow the collection's README (TheSeekerGame/collections, MIT OR Apache-2.0).
//
//   const chain = new Chain(); await chain.start();   // resolves with the snapshot; the network is never waited for
//   chain.watch([3, 29]);                // who to read, every 90 s, in one small request with the totals
//   chain.state(3) -> { token, charge, stage 1..6, activated, uplink, discharge, lastMove, live, seen (ms) }
//   chain.lookOf(3) -> { activated, stage, charge }      chain.seenText(3) -> 'live' | 'last seen 3 days ago'
//   chain.onMove = (move) => {}          // { tokens, charge, shared, pool, block, tx, at }: somewhere, seekers changed hands
//   chain.listen((type, data) => {})     // 'state' { token, state }, 'live' { live }, 'move' move, 'activated' { token }
import * as Art from './art.js';
import { box } from '../core/keep.js';

export const RPCS = ['https://rpc.mainnet.chain.robinhood.com', 'https://robinhood.drpc.org'];
export const SEEKER_NET = '0x5aC790269A6c71a51Ba68BF6a3a2647F86788792', MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11';
const RENDERER = '0x83C8AA41d5b45F05AdFE2f4259E290c31e79Cd2D';   // where it was last known to be; renderer() is asked every time
const SEL = { chargesOf: 'f6a7f666', chargeOf: 'de9964e6', statusOf: 'ad35efd4', tokenState: '9745cc3d', accD: '91f9412c', accA: 'db62316d', activatedCount: '06f9e52c', renderer: '8ada6b0f', dischargeOf: '8dc8ec05', uplinkOf: '64a666f6', aggregate3: '82ad56cb', ownerOf: '6352211e', balanceOf: '70a08231' };
export const TOPIC = { transfer: '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef', release: '0xa650bfd24135ef7b22c9b29b082819d1d3cae98bb0ae3ce4553757efe96738ac', activated: '0x3ec796be1be7d03bff3a62b9fa594a60e947c1809bced06d929f145308ae57ce' };
const DAY = 86400000, PER_DAY = 50, BLOCKS_PER_SECOND = 10, KEY = 'sieve.seekernet';
const word = (n) => BigInt(n).toString(16).padStart(64, '0'), addr = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0'), big = (h) => (h ? BigInt('0x' + (h.slice(0, 64) || '0')) : 0n), coin = (v) => Number(v) / 1e18;

export class Chain {
  constructor({ fetch: f = null, now = () => Date.now(), poll = 90000, gap = 1050, store = null } = {}) {
    this.fetch = f || ((...a) => globalThis.fetch(...a)); this.now = now; this.poll = poll; this.gap = gap; this.store = store || shelf();
    this.rpc = 0; this.queue = []; this.busy = false; this.wait = 0; this.last = -1e9; this.renderer = RENDERER; this.live = false; this.totals = null; this.lastPoll = 0;
    this.snap = null; this.known = new Map(); this.aboard = []; this.ears = new Set(); this.onMove = null; this.recent = []; this.seenTx = new Set(); this.timer = null; this.on = false;
  }
  listen(f) { this.ears.add(f); return () => this.ears.delete(f); }
  _say(type, data) { for (const f of this.ears) f(type, data); if (type === 'move' && this.onMove) this.onMove(data); }

  async start() {
    if (this.on) return this; this.on = true;
    try { this.snap = await Art.readFile('snapshot.json'); } catch { this.snap = null; }
    try { for (const s of this.store.load() || []) if (s && s.token && !this.known.has(s.token)) this.known.set(s.token, { ...s, live: false }); } catch { /* an empty shelf */ }
    this._later(200); return this;
  }
  stop() { this.on = false; clearTimeout(this.timer); this.queue.splice(0).forEach((j) => j.no(new Error('stopped'))); }
  _later(ms) { clearTimeout(this.timer); if (!this.on) return; this.timer = setTimeout(() => this._tick(), ms); this.timer.unref?.(); }
  watch(tokens) { const add = tokens.some((t) => !this.aboard.includes(t)); this.aboard = tokens.slice(0, 8); if (add && this.on && this.lastPoll) this._later(300); }

  // ---- what is known now
  state(token) {
    const k = this.known.get(token), s = this.snap, t = this.now(); let b = k;
    if (!b) { const i = token - 1, info = Art.ready() ? Art.info(token) : null; b = s && s.charges[i] !== undefined ? { token, charge: s.charges[i], status: s.status[i], at: s.at, uplink: 0, discharge: 0, lastMove: 0 } : { token, charge: info ? info.startingCharge : 0, status: 0, at: t, uplink: 0, discharge: 0, lastMove: 0 }; }
    const grown = b.status === 0 ? b.charge + PER_DAY * Math.max(0, t - b.at) / DAY : b.charge, activated = b.status === 1 || b.status === 2 || grown >= Art.THRESHOLD;
    return { token, charge: activated ? Math.max(grown, Art.THRESHOLD) : grown, stage: activated ? 6 : Art.stageOf(grown), activated, uplink: b.uplink || 0, discharge: b.discharge || 0, lastMove: b.lastMove || 0, live: this.live && !!k?.live && t - k.at < 10 * 60000, seen: b.at, at: b.at, gone: b.status === 3 };
  }
  of(token) { return this.state(token); }
  lookOf(token) { const s = this.state(token); return { activated: s.activated, stage: s.stage, charge: s.charge }; }
  seenText(token) { const s = this.state(token); if (s.live) return 'live'; const m = Math.max(0, this.now() - s.seen) / 60000, say = (n, w) => `last seen ${n} ${w}${n === 1 ? '' : 's'} ago`; return m < 2 ? 'last seen a moment ago' : m < 60 ? say(Math.round(m), 'minute') : m < 2880 ? say(Math.round(m / 60), 'hour') : say(Math.round(m / 1440), 'day'); }

  // ---- asking, one request a second at most, backing off, changing over when one RPC fails
  _send(body) { return new Promise((ok, no) => { this.queue.push({ body, ok, no, tries: 0 }); this._pump(); }); }
  async _pump() {
    if (this.busy) return; this.busy = true;
    while (this.queue.length) {
      const job = this.queue[0], pause = Math.max(this.gap - (performance.now() - this.last), this.wait); if (pause > 0) await new Promise((r) => { const h = setTimeout(r, pause); h.unref?.(); }); if (this.queue[0] !== job) continue;
      this.last = performance.now();
      try {
        if (globalThis.navigator?.onLine === false) throw Object.assign(new Error('offline'), { offline: true });
        const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000); let j;
        try { const r = await this.fetch(RPCS[this.rpc], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...job.body }), signal: ctl.signal }); if (!r.ok) throw new Error('rpc ' + r.status); j = await r.json(); } finally { clearTimeout(timer); }
        if (j.error) throw Object.assign(new Error(j.error.message || 'rpc'), { rpc: true });
        this.queue.shift(); this.wait = 0; job.ok(j.result);
      } catch (e) {
        job.tries++; this.rpc = (this.rpc + 1) % RPCS.length; this.wait = Math.min(60000, Math.max(this.gap * 2, this.wait * 2));
        if (e.offline || job.tries >= (e.rpc ? 2 : 3)) { this.queue.shift(); this.wait = 0; job.no(e); }
      }
    }
    this.busy = false;
  }
  async call(to, data) { return ((await this._send({ method: 'eth_call', params: [{ to, data: '0x' + data }, 'latest'] })) || '0x').slice(2); }
  async aggregate(calls) {                                      // Multicall3.aggregate3: many reads in one request; null where one failed
    const tuples = calls.map((c) => { const n = c.data.length / 2; return addr(c.target) + word(1) + word(96) + word(n) + c.data.padEnd(Math.ceil(n / 32) * 64, '0'); }); let off = 32 * calls.length;
    const heads = tuples.map((t) => { const h = word(off); off += t.length / 2; return h; }), hex = await this.call(MULTICALL3, SEL.aggregate3 + word(32) + word(calls.length) + heads.join('') + tuples.join(''));
    const at = (i) => BigInt('0x' + (hex.slice(i * 64, i * 64 + 64) || '0')), base = Number(at(0)) / 32, n = Number(at(base)), out = []; if (n !== calls.length) throw new Error('short answer');
    for (let k = 0; k < n; k++) { const t = base + 1 + Number(at(base + 1 + k)) / 32, b = t + Number(at(t + 1)) / 32, len = Number(at(b)); out.push(at(t) !== 0n ? hex.slice((b + 1) * 64, (b + 1) * 64 + len * 2) : null); }
    return out;
  }

  // one request: the totals (they change with every move) and everyone aboard
  async read() {
    const N = SEEKER_NET, ids = this.aboard.slice(), calls = [SEL.accD, SEL.accA, SEL.activatedCount, SEL.renderer].map((data) => ({ target: N, data }));
    for (const id of ids) for (const [target, sel] of [[N, SEL.chargeOf], [N, SEL.statusOf], [this.renderer, SEL.dischargeOf], [this.renderer, SEL.uplinkOf], [N, SEL.tokenState]]) calls.push({ target, data: sel + word(id) });
    const r = await this.aggregate(calls), was = this.totals, t = this.now(); if (r[3]) this.renderer = '0x' + r[3].slice(24, 64);
    this.totals = { accD: coin(big(r[0])), accA: coin(big(r[1])), activated: Number(big(r[2])), at: t }; if (!this.live) { this.live = true; this._say('live', { live: true }); }
    ids.forEach((token, k) => { const q = r.slice(4 + k * 5, 9 + k * 5); if (!q[0] && !q[1]) return; const o = this.state(token); this.known.set(token, { token, charge: q[0] ? coin(big(q[0])) : 0, status: q[1] ? Number(big(q[1])) : 0, discharge: q[2] ? coin(big(q[2])) : 0, uplink: q[3] ? coin(big(q[3])) : 0, lastMove: q[4] ? Number(big(q[4])) * 1000 : 0, at: t, live: true }); const s = this.state(token); if (o.stage !== s.stage || o.activated !== s.activated || o.lastMove !== s.lastMove || !o.live) this._say('state', { token, state: s, before: o }); });
    try { this.store.save([...this.known.values()].slice(-24)); } catch { /* nothing kept */ }
    return was && (was.accD !== this.totals.accD || was.accA !== this.totals.accA || was.activated !== this.totals.activated);
  }
  async _tick() {
    const since = this.lastPoll; let wait = this.poll;
    try { const moved = await this.read(); this.lastPoll = this.now(); this.miss = 0; if (moved && since) await this._moves(since); }
    catch { this.lastPoll ||= 1; this.miss = (this.miss || 0) + 1; if (this.live && this.miss > 1) { this.live = false; this._say('live', { live: false }); } wait = Math.min(15 * 60000, this.poll * 2 ** Math.min(4, this.miss - 1)); }
    this._later(wait);
  }
  async _moves(since) {                                         // the totals changed: what happened since we last looked?
    const head = parseInt(await this._send({ method: 'eth_blockNumber', params: [] }), 16), back = Math.min(9000, Math.ceil((this.now() - since) / 1000 * BLOCKS_PER_SECOND * 1.3) + 60);
    const logs = await this._send({ method: 'eth_getLogs', params: [{ address: SEEKER_NET, fromBlock: '0x' + Math.max(0, head - back).toString(16), toBlock: '0x' + head.toString(16), topics: [[TOPIC.transfer, TOPIC.release, TOPIC.activated]] }] });
    for (const e of groupLogs(logs || [])) { if (this.seenTx.has(e.tx + e.kind + (e.token || ''))) continue; this.seenTx.add(e.tx + e.kind + (e.token || '')); if (this.seenTx.size > 400) this.seenTx.delete(this.seenTx.values().next().value); e.at = this.now() - (head - e.block) / BLOCKS_PER_SECOND * 1000; if (e.kind === 'move') { this.recent.unshift(e); this.recent.length = Math.min(20, this.recent.length); this._say('move', e); } else this._say('activated', { token: e.token }); }
  }
  // the seekers an address holds: who holds each of the 2,222, in two requests, and the count to check it by. Burned ones fail quietly
  async holdings(address) {
    const want = address.toLowerCase().replace(/^0x/, ''), out = [], half = Math.ceil(Art.SUPPLY / 2); let count = -1; if (!/^[0-9a-f]{40}$/.test(want)) throw new Error('not an address');
    for (let first = 1; first <= Art.SUPPLY; first += half) {
      const ids = Array.from({ length: Math.min(half, Art.SUPPLY + 1 - first) }, (_, i) => first + i), calls = ids.map((id) => ({ target: SEEKER_NET, data: SEL.ownerOf + word(id) })); calls.push({ target: SEEKER_NET, data: SEL.balanceOf + addr(want) });
      const r = await this.aggregate(calls), n = r.pop(); if (!n) throw new Error('short answer'); count = Number(big(n)); r.forEach((h, k) => { if (h && h.slice(24, 64).toLowerCase() === want) out.push(ids[k]); });
    }
    if (out.length !== count) throw new Error('short answer'); return out;
  }
  // everyone's charge at once (about 285 KB): only when a player opens the list
  async refreshAll() {
    const hex = await this.call(SEEKER_NET, SEL.chargesOf + word(1) + word(Art.SUPPLY)).catch(() => null); if (!hex) return false; const at = (i) => BigInt('0x' + (hex.slice(i * 64, i * 64 + 64) || '0')), c = Number(at(0)) / 32, s = Number(at(1)) / 32, n = Number(at(c)); if (n < Art.SUPPLY) return false;
    this.snap = { at: this.now(), charges: Array.from({ length: n }, (_, i) => coin(at(c + 1 + i))), status: Array.from({ length: n }, (_, i) => Number(at(s + 1 + i))) }; return true;
  }
}

// One move is one transaction's transfers (one or several seekers) and the charge it shared. Mints are left out.
export function groupLogs(logs) {
  const txs = new Map(), out = [], id = (h) => Number(BigInt(h));
  for (const l of logs) {
    const t0 = l.topics[0], block = parseInt(l.blockNumber, 16), tx = l.transactionHash; if (t0 === TOPIC.activated) { out.push({ kind: 'activated', token: id(l.topics[1]), block, tx }); continue; }
    let m = txs.get(tx); if (!m) { txs.set(tx, m = { kind: 'move', tx, block, tokens: [], charge: 0, shared: 0, pool: null, mint: false }); out.push(m); }
    if (t0 === TOPIC.transfer) { if (BigInt(l.topics[1]) === 0n) m.mint = true; const t = id(l.topics[3]); if (!m.tokens.includes(t)) m.tokens.push(t); }
    else if (t0 === TOPIC.release) { const d = l.data.slice(2); m.charge += coin(BigInt('0x' + d.slice(0, 64))); m.shared = Math.max(m.shared, Number(BigInt('0x' + d.slice(64, 128)))); m.pool = BigInt('0x' + d.slice(128, 192)) !== 0n ? 'activated' : 'dormant'; }
  }
  return out.filter((e) => e.kind !== 'move' || (!e.mint && e.tokens.length)).sort((a, b) => a.block - b.block);
}
function shelf() { return { load() { try { return JSON.parse(box()?.getItem(KEY) || 'null'); } catch { return null; } }, save(v) { try { box()?.setItem(KEY, JSON.stringify(v)); } catch { /* not kept */ } } }; }
