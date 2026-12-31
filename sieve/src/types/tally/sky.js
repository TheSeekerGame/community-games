// The sky of Tally: air so thin that it is nearly black at noon, no clouds, nothing falls. And its sound: next to nothing, and one low note each time one steps over a line
import { Terrain } from '../../planet/terrain.js';
import { near } from '../../audio/tuning.js';
import { ranked } from '../../essence/essence.js';
export function sky(w, base) {
  Object.assign(base, { ring: 0, ring2: 0, pillar: 0, bow: 0, sheet: 0, high: 0, highPow: 0, fall: 'none' }); const old = w.land.own.age, tone = ranked(w.chord)[0] ?? 0, low = near(tone, 58 - 12 * old); let T = null, was = -1, last = 0;
  base.sound = {
    beds: [{ noise: 'brown', hz: 52, q: 5, gain: 0.5, wind: 0, sway: 0.15, when: null }],
    // the line that is out of step is out of tune as well: a little under all the others
    tick(R, s, now) {
      const P = s.player, p = P.pos; if (!p || s.mode !== 'foot' || P.height > 1.5 || P.indoor > 0.5) { was = -1; return; } T = T || new Terrain(w); const l = Math.hypot(p[0], p[1], p[2]) || 1; T.sample(p[0] / l, p[1] / l, p[2] / l); const Q = T.mine, L = Q.L, k = L.d < 4.5 && Q.hold > 0.25 ? L.k : -1;
      if (k >= 0 && k !== was && now - last > 0.35) { last = now; const odd = L.odd < 180 && Math.abs(L.a - k) > 0.12, f = low * (odd ? 0.944 : 1); R.shot('felt', { arg: 110.25, rate: f / 110.25, gain: 0.2 * Q.hold, lp: 420, dest: R.here, weight: 0.7 }); }
      if (k >= 0 || L.d > 9) was = k;
    },
  };
  return base;
}
