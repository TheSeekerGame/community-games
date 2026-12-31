// A sun and what turns about it. Positions are doubles, in meters, sun at the origin,
// x z the plane of the orbits and y up. Bodies keep still in this frame (nothing here
// needs years); they only turn, which is what makes days.

import { chain, factor, place, nameOf } from '../core/numbers.js';
import { Rng, seedOf } from '../core/hash.js';
import { mix, hex } from '../core/color.js';
import { toneOf, TINT, STILL } from '../essence/tones.js';
import { makeWorld } from './world.js';
import { rotateAbout, TAU } from '../core/math.js';

const TIER_WHITE = [0, .62, .58, .5, .42, .34, .26, .2, .15, .1, .05, 0];

export function makeSystem(p, gen) {      // gen: for all its worlds; left out, each as this player finds it (types.js)
  const ch = chain(p), tier = ch.length - 1, tone = p > 2 ? toneOf(p) : STILL, r = new Rng(seedOf(p), 'system');
  const color = mix(TINT[tone], hex('#FFF6EE'), TIER_WHITE[Math.min(11, tier)]);
  const sun = { p, name: nameOf(p), tier, tone, color, radius: 52000 + tier * 9000, place: place(p) };
  const bodies = [];
  let a = r.next() * TAU;
  ch.slice(1).forEach((n, slot) => {
    const w = makeWorld(n, p, { slot, gen });
    const d = 1.15e6 + slot * 0.72e6 + r.next() * 0.2e6; a += 1.9 + r.next() * 1.2;
    const pos = [Math.cos(a) * d, r.gauss() * 0.05 * d, Math.sin(a) * d];
    const body = { id: `${p}/${slot}`, world: w, pos, phase: r.next(), moons: [], parent: null };
    bodies.push(body);
    if (w.kind === 'land') factor(n).filter((x) => x[0] > 2).slice(-3).forEach(([q], i) => {
      const m = makeWorld(q, p, { moonOf: n, slot: i, gen }), md = w.radius * (4.6 + i * 2.3 + r.next() * 0.8), ma = r.next() * TAU;
      const moon = { id: `${p}/${slot}/${i}`, world: m, pos: [pos[0] + Math.cos(ma) * md, pos[1] + r.gauss() * 0.22 * md, pos[2] + Math.sin(ma) * md], phase: r.next(), moons: [], parent: body };
      body.moons.push(moon); bodies.push(moon);
    });
  });
  return { p, tier, sun, bodies };
}

// how far a body has turned, radians, at clock time t (seconds)
export const turnOf = (body, t) => ((t / body.world.day + body.phase) % 1) * TAU;
// a direction or offset from the system's frame into the turning body's own, and back
export const toBody = (body, v, t) => rotateAbout(v, body.world.axis, -turnOf(body, t));
export const fromBody = (body, v, t) => rotateAbout(v, body.world.axis, turnOf(body, t));
