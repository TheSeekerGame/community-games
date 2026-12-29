// Keeping the pace. On a machine that is too slow for the picture, first what is missed least goes: SPARE. Only then the picture gets coarser (game.js TIERS).
// All of SPARE together is worth half a millisecond at most and one tier six to eight, so it goes in one step and not one after the other, and on a machine that is far behind
// the first tier goes with it. It comes back the other way round, one by one, when there has been time to spare for a while. A machine that holds its pace never gets here.
//   p.tick(dt)           after each picture: counts, and every five seconds decides
//   p.k[i]               0..1 how much of SPARE[i] is there; it comes and goes in seconds, so nothing pops
// What the world of the moment does not have goes at no cost and without waiting. It comes back after 50 s without a late picture, and what had to go again after 200, then 800: so nothing goes to and fro.
// host: { tier, tiers: how many, setTier(n), has(i): is there any of SPARE[i] here now, store(tier, out) }. No DOM and no graphics in here: dev/pace.test.mjs
export const SPARE = ['high', 'far', 'relief', 'low'];        // thin clouds high up; rain seen far off; the relief of the clouds; what grows low in the woods, further than 40 m off
const SECS = [5, 4, 5, 6], LATE = 0.0225;

export class Pace {
  constructor(host, out = 0) { this.h = host; this.out = Math.max(0, Math.min(SPARE.length, out | 0)); this.k = SPARE.map((_, i) => (i < this.out ? 0 : 1)); this.lost = SPARE.map(() => 0); this.left = Array(host.tiers).fill(0); this.t = this.n = this.late = this.calm = this.settle = 0; this.log = []; this.held = false; }
  // everything there again, for a new choice in the settings
  reset() { this.out = 0; this.lost.fill(0); this.left.fill(0); this.log.length = this.calm = 0; this.held = false; }
  ease(dt) { for (let i = 0; i < SPARE.length; i++) { const to = i < this.out ? 0 : 1, k = this.k[i]; if (k !== to) this.k[i] = to > k ? Math.min(1, k + dt / SECS[i]) : Math.max(0, k - dt / SECS[i]); } }
  tick(dt) {
    if (dt < 0.2) { this.t += dt; this.n++; if (dt > LATE) this.late++; } if (this.t < 5) return; const bad = this.late / this.n, ms = this.t / this.n * 1000; this.t = this.n = this.late = 0;
    if (this.settle > 0) { this.settle--; return; } if (this.held) return; const H = this.h;
    if (bad > 0.35) {
      this.calm = 0; const gone = this._drop(ms > 26 || !this.lost.some(Boolean)); if (gone && ms < 26 || H.tier >= H.tiers - 1) { if (gone) { this.settle = 1; H.store(H.tier, this.out); } return; }
      // two steps down and no faster: it is not the work, the screen or a battery sets the pace. Then back to what looks best
      this.log.push([H.tier, ms]); const was = this.log[this.log.length - 3]; if (was && was[0] === H.tier - 2 && ms < 40 && ms > was[1] * 0.93) { this.held = true; this.out = 0; H.setTier(was[0]); H.store(was[0], 0); return; }
      this.left[H.tier]++; H.setTier(H.tier + 1); this.settle = 1; H.store(H.tier, this.out);
    } else if (bad < 0.04 && (H.tier > 0 || this.out > 0)) {
      const n = H.tier > 0 ? this.left[H.tier - 1] : this.lost[this.out - 1]; if (++this.calm < 10 * 4 ** Math.max(0, n - 1)) return; this.calm = 0;
      if (H.tier > 0) { this.log.length = 0; H.setTier(H.tier - 1); } else this.out--;
      this.settle = 1; H.store(H.tier, this.out);
    } else this.calm = 0;
  }
  // what is here to go: everything, or only the next, when it is known from before that the rest does not have to. -> whether there was anything
  _drop(all) { let found = false; while (this.out < SPARE.length && (all || !found)) { const i = this.out++; if (this.h.has(i)) { found = true; this.lost[i]++; } } return found; }
}
