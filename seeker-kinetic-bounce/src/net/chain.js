// Read-only access to SEEKER NET on Robinhood Chain (chain ID 4663) through public RPCs.
// Only eth_call: no transactions, nothing ever written. The one question the game has is
// how many seekers an address holds. Requests are queued (about one a second), retried with
// backoff, and switch to the fallback RPC when one fails, as the collection's README asks.
// Adapted from Low Pass (TheSeekerGame/community-games, lowpass/src/chain/chain.js), MIT OR
// Apache-2.0, which follows TheSeekerGame/collections (MIT OR Apache-2.0): only the reads
// the lists need are left.

export const RPCS = ['https://rpc.mainnet.chain.robinhood.com', 'https://robinhood.drpc.org'];
export const SEEKER_NET = '0x5aC790269A6c71a51Ba68BF6a3a2647F86788792';
export const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11';
const SEL = { aggregate3: '82ad56cb', balanceOf: '70a08231' };
const addr = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const big = (h) => (h ? BigInt('0x' + (h.slice(0, 64) || '0')) : 0n);
const word = (n) => BigInt(n).toString(16).padStart(64, '0');

export class Chain {
  // gap: the least time between two requests, in ms.
  constructor(gap = 1050) {
    this.rpc = 0;
    this.queue = [];
    this.busy = false;
    this.wait = 0;
    this.gap = gap;
    this.lastAt = -Infinity;
  }

  // Ends what is still asked, when the lists close: the request on its way is cut off, the
  // queue is let go with a no, and nothing more is asked.
  stop() {
    this.stopped = true;
    if (this.ctl) this.ctl.abort();
    for (const job of this.queue.splice(0)) job.reject(new Error('stopped'));
  }

  _send(body) {
    if (this.stopped) return Promise.reject(new Error('stopped'));
    return new Promise((resolve, reject) => {
      this.queue.push({ body, resolve, reject, tries: 0 });
      this._pump();
    });
  }

  async _pump() {
    if (this.busy) return;
    this.busy = true;
    while (this.queue.length && !this.stopped) {
      const job = this.queue[0];
      const gap = Math.max(this.gap - (Date.now() - this.lastAt), this.wait);
      if (gap > 0) await new Promise((r) => setTimeout(r, gap));
      if (this.stopped) break;
      this.lastAt = Date.now();
      try {
        const ctl = this.ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 8000);      // then the other RPC is asked
        let res, j;
        try {
          res = await fetch(RPCS[this.rpc], {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...job.body }),
            signal: ctl.signal,
          });
          if (res.status === 429 || res.status >= 500) throw new Error('rpc ' + res.status);
          j = await res.json();                           // the limit holds for the answer's body too
        } finally { clearTimeout(timer); }
        if (j.error) throw Object.assign(new Error(j.error.message || 'rpc error'), { rpcError: true });
        this.queue.shift();
        this.wait = 0;
        job.resolve(j.result);
      } catch (e) {
        if (this.stopped) break;                        // let go already, with a no
        job.tries++;
        this.rpc = (this.rpc + 1) % RPCS.length;
        this.wait = Math.min(60000, Math.max(this.gap * 2, this.wait * 2));
        if (job.tries >= 4 || (e.rpcError && job.tries >= 2)) {
          this.queue.shift();
          this.wait = 0;
          job.reject(e);
        }
      }
    }
    this.busy = false;
  }

  async call(to, data) {
    const r = await this._send({ method: 'eth_call', params: [{ to, data: '0x' + data }, 'latest'] });
    return (r || '0x').slice(2);
  }

  // Multicall3.aggregate3: many reads in one request. calls: [{ target, data }] (hex
  // without 0x). Returns hex results (or null where a call failed).
  async aggregate(calls) {
    const n = calls.length;
    const tuples = calls.map((c) => {
      const bytes = c.data.length / 2;
      const padded = c.data.padEnd(Math.ceil(bytes / 32) * 64, '0');
      return addr(c.target) + word(1) + word(96) + word(bytes) + padded;
    });
    let off = 32 * n;
    const heads = tuples.map((t) => {
      const h = word(off);
      off += t.length / 2;
      return h;
    });
    const hex = await this.call(MULTICALL3, SEL.aggregate3 + word(32) + word(n) + heads.join('') + tuples.join(''));
    const at = (i) => BigInt('0x' + (hex.slice(i * 64, i * 64 + 64) || '0'));
    const base = Number(at(0)) / 32;
    const count = Number(at(base));
    if (count !== n) throw new Error('unexpected answer of the chain');
    const out = [];
    for (let k = 0; k < count; k++) {
      const t = base + 1 + Number(at(base + 1 + k)) / 32;
      const success = at(t) !== 0n;
      const b = t + Number(at(t + 1)) / 32;
      const len = Number(at(b));
      out.push(success ? hex.slice((b + 1) * 64, (b + 1) * 64 + len * 2) : null);
    }
    return out;
  }

  // How many seekers each address holds (balanceOf), in one request.
  async balances(addresses) {
    if (!addresses.length) return [];
    const r = await this.aggregate(addresses.map((a) => ({ target: SEEKER_NET, data: SEL.balanceOf + addr(a) })));
    return addresses.map((a, i) => Number(big(r[i])));
  }
}
