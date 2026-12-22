// The ledger: everything you did that matters, as small plain events, in order. Who you
// are, what you carry and what you planted are replayed from it. Later a server can replay
// it too: a thing is worth what its path is worth, and the path can be checked.
//   add({ type, ... }) stamps { i, t } and saves. Types the game writes:
//   land leave fold | gather brew drink letgo tune-fork tune-heart plant catch | coffee sit
//   met-singular took-note left-note | counted (a Counter took something) gave | read (a remainder) | record (a thing from elsewhere) unearth (a buried case) | invite dismiss | found (an Answer)
import { box } from '../core/keep.js';
const KEY = 'sieve.ledger.v3';
export class Ledger {
  constructor(storage = box()) { this.s = storage; this.events = []; this.subs = new Set(); try { const e = JSON.parse(this.s?.getItem(KEY) || '[]'); this.events = Array.isArray(e) ? e : []; } catch { this.events = []; } }
  add(e) { const v = { i: this.events.length, t: Math.round(Date.now() / 1000), ...e }; this.events.push(v); this._later(); for (const f of this.subs) f(v); return v; }
  on(f) { this.subs.add(f); return () => this.subs.delete(f); }
  count(type, test = null) { let n = 0; for (const e of this.events) if (e.type === type && (!test || test(e))) n++; return n; }
  last(type) { for (let i = this.events.length - 1; i >= 0; i--) if (this.events[i].type === type) return this.events[i]; return null; }
  _later() { if (this.w) return; this.w = setTimeout(() => { this.w = 0; this.flush(); }, 800); }
  flush() { try { this.s?.setItem(KEY, JSON.stringify(this.events)); } catch { /* full or private: play on */ } }
  wipe() { this.events = []; this.flush(); }
}
