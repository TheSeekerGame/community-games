// Whose SEEKER NET seekers are yours. A wallet is asked for one thing, its address (eth_requestAccounts),
// and only when a button is pressed. Nothing is signed, nothing is sent, no approval and no network switch is
// ever asked for; which seekers the address holds is then read from the public chain (chain.js holdings).
// Wallets are found through EIP-6963, with window.ethereum as a fallback. Adapted from Low Pass
// (TheSeekerGame/community-games, MIT OR Apache-2.0).
//
//   const w = new Wallet({ chain });  w.address  null | '0x...'     w.tokens  null (not known yet) | [3, 29]
//   w.state  'none' | 'reading' | 'ready' | 'failed'                w.listen(() => {}) -> stop listening
//   await w.discover() -> [{ name, provider }]    await w.connect(provider)    w.look('0x...') any address, read only
//   w.refresh() reads again      w.forget()
import { box } from '../core/keep.js';
const KEY = 'sieve.wallet', ADDRESS = /^0x[0-9a-f]{40}$/;
export const clean = (a) => { const s = String(a || '').trim().toLowerCase(); return ADDRESS.test(s) ? s : null; };
export const short = (a) => (a ? `${a.slice(0, 6)}\u2026${a.slice(-4)}` : '');
const tokensOf = (t) => (Array.isArray(t) ? t.filter((x) => Number.isInteger(x) && x >= 1 && x <= 2222) : null);

export class Wallet {
  constructor({ chain = null, store = null, win = globalThis } = {}) {
    this.chain = chain; this.store = store || shelf(); this.win = win; this.ears = new Set(); this.address = null; this.tokens = null; this.state = 'none'; this.provider = null; this.job = 0;
    let s = null; try { s = this.store.load(); } catch { /* nothing kept */ } if (clean(s?.address)) { this.address = clean(s.address); this.tokens = tokensOf(s.tokens); this.state = this.tokens ? 'ready' : 'none'; }
    this._turned = (list) => { if (!this.address) return; const a = clean(list?.[0]); if (!a) this.forget(); else if (a !== this.address) this._own(a).catch(() => {}); };
  }
  listen(f) { this.ears.add(f); return () => this.ears.delete(f); }
  _say() { for (const f of this.ears) f(this); }

  discover(wait = 350) {
    const W = this.win, found = []; const add = (name, provider) => { if (provider?.request && !found.some((x) => x.provider === provider)) found.push({ name: String(name || 'Wallet').slice(0, 24), provider }); };
    const hear = (e) => add(e.detail?.info?.name, e.detail?.provider); W.addEventListener?.('eip6963:announceProvider', hear); try { W.dispatchEvent?.(new Event('eip6963:requestProvider')); } catch { /* no events here */ }
    return new Promise((ok) => setTimeout(() => { W.removeEventListener?.('eip6963:announceProvider', hear); if (!found.length) add(W.ethereum?.isMetaMask ? 'MetaMask' : 'Browser wallet', W.ethereum); ok(found); }, wait));
  }
  async connect(provider) {
    const a = clean((await provider.request({ method: 'eth_requestAccounts' }))?.[0]); if (!a) throw new Error('no address');
    if (this.provider !== provider) { this.provider?.removeListener?.('accountsChanged', this._turned); this.provider = provider; provider.on?.('accountsChanged', this._turned); } return this._own(a);
  }
  look(address) { const a = clean(address); if (!a) return Promise.reject(new Error('not an address')); return this._own(a); }
  _own(a) { if (a !== this.address) { this.address = a; this.tokens = null; this._keep(); } return this.refresh(); }
  async refresh() {
    const a = this.address, job = ++this.job; if (!a) return null; this.state = 'reading'; this._say();
    try { const t = await this.chain.holdings(a); if (job !== this.job) return this.tokens; this.tokens = t; this.state = 'ready'; this._keep(); }
    catch { if (job !== this.job) return this.tokens; this.state = 'failed'; }
    this._say(); return this.tokens;
  }
  forget() { this.job++; this.provider?.removeListener?.('accountsChanged', this._turned); this.provider = null; this.address = null; this.tokens = null; this.state = 'none'; try { this.store.save(null); } catch { /* not kept */ } this._say(); }
  _keep() { try { this.store.save({ address: this.address, tokens: this.tokens }); } catch { /* not kept */ } }
}
function shelf() { const L = box; return { load() { return JSON.parse(L()?.getItem(KEY) || 'null'); }, save(v) { if (v) L()?.setItem(KEY, JSON.stringify(v)); else L()?.removeItem(KEY); } }; }
