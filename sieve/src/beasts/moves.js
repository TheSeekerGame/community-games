// What beasts can do to one. Each move is told beforehand, happens, and leaves whoever did it open for a moment: that is when one hits back.
// The answer to a move can be read from how it is told: a ring on the ground: be elsewhere; a line: step aside; a glow at a barrel: keep moving; something raised: go through under it.
//
//   MOVES[id] { near, far (meters between the two, edge to edge), wind, act, rest (seconds), cool, w (how often), pose (POSES), hold (cannot be broken off)
//               start(b)  at the end of the windup      tick(b, k, dt)  while it happens, k 0..1      told(b, k)  every frame of the windup      more: how often it repeats at once }
//   b: beasts/beast.js. It offers: at(forward, side, over) a place before it, T the one it fights, power, F (fight), size, reach; and
//     b.cut({ r, arc, dmg, push, heavy, side, tilt }) b.shoot(k, { aim, n, base, spread }) b.dash(speed, dir) b.leap(to, high) b.boom({ at, r, dmg .. }) b.mark({ .. }) b.pull() b.brood(n)
import { clamp, lerp } from '../core/math.js';

// body at the end of the windup, and while it happens (life/fauna.js ACT)
export const POSES = {
  rear: [{ pitch: -.42, lift: .1, head: -.3, arms: 1, jaw: .5, fwd: -.22 }, { pitch: .28, fwd: .4, arms: -.55, head: .35, jaw: 0 }],
  coil: [{ lift: -.3, pitch: .1, fwd: -.3, jaw: .8, head: -.2, tail: .3 }, { pitch: -.18, fwd: .35, lift: .12, jaw: .9, tail: -.2 }],
  low: [{ pitch: .2, lift: -.14, head: .5, fwd: -.25, neck: .3 }, { pitch: .14, head: .6, neck: .35, fwd: .1 }],
  aim: [{ pitch: -.14, swell: 1, fwd: -.12, head: -.1 }, { pitch: -.24, swell: 0, fwd: -.3, head: .05 }],
  tail: [{ tail: .9, arms: 1, lift: -.12, pitch: .1 }, { tail: .1, arms: -.75, fwd: .25, pitch: .22 }],
  swell: [{ swell: 1, lift: -.18, arms: .3 }, { swell: 0, lift: .16, arms: -.2 }],
  twist: [{ yaw: -.8, lift: -.1, arms: .7 }, { yaw: .5, arms: .4, lift: .05 }],
  stamp: [{ pitch: -.55, lift: .16, fwd: -.15, head: -.2 }, { pitch: .16, lift: -.18, head: .3 }],
  brace: [{ lift: -.22, head: .4, neck: .2, swell: -.4 }, { lift: -.22, head: .45, neck: .2, swell: -.6 }],
};
const cut = (o) => ({ near: 0, far: 2.4, wind: .5, act: .16, rest: .7, cool: 1.4, w: 3, pose: 'rear', ...o });
const gun = (o) => ({ near: 5, far: 26, wind: .65, act: .2, rest: .7, cool: 3, w: 2, pose: 'aim', told: (b, k) => b.glow(k), ...o });
export const MOVES = {
  slash: cut({ start: (b) => b.cut({ r: 1.5, arc: 2.2, dmg: 12, push: 4, side: b.turnabout() }) }),
  cross: cut({ wind: .42, act: .5, rest: .95, cool: 2.4, more: 2, start: (b) => { b.dash(5 + b.size); b.cut({ r: 1.5, arc: 2.0, dmg: 9, push: 3, side: 1 }); }, again: (b) => { b.dash(5 + b.size); b.cut({ r: 1.7, arc: 2.2, dmg: 13, push: 6, side: -1 }); } }),
  reap: cut({ wind: .85, act: .34, rest: 1.2, cool: 4, w: 1.4, pose: 'twist', told: (b, k) => b.mark({ r: b.half + 2.6, kind: 'ring', k }), start: (b) => b.cut({ r: 2.6, arc: 6.2, dmg: 18, push: 7, heavy: 1 }) }),
  bite: cut({ far: 1.7, wind: .36, act: .18, rest: .55, cool: 1.1, pose: 'coil', start: (b) => { b.dash(6); b.cut({ r: 1.0, arc: 1.3, dmg: 11, push: 2, look: 'bite' }); } }),
  pounce: { near: 3, far: 10, wind: .55, act: .6, rest: .85, cool: 3.2, w: 3, pose: 'coil', hold: true, told: (b, k) => { if (k < .7) b.aimAt(.35); b.mark({ at: b.goal, r: b.half + .9, kind: 'ring', k }); }, start: (b) => b.leap(b.goal, 1.4 + b.size * .4), land: (b) => b.boom({ r: b.half + .9, dmg: 14, push: 6 }) },
  charge: { near: 5, far: 20, wind: .8, act: 1.1, rest: 1.3, cool: 5, w: 2.4, pose: 'low', hold: true, told: (b, k) => { if (k < .75) b.aimAt(0); b.mark({ r: 16, kind: 'line', k, wide: b.wide, facing: b.f }); }, start: (b) => { b.hitOnce = false; }, tick: (b, k, dt) => { b.dash(lerp(15, 19, k) * (b.size > 6 ? 1.3 : 1)); b.dust(dt); b.ramming({ dmg: 20, push: 12, heavy: 1.4 }); } },
  toss: cut({ far: 2, wind: .4, act: .18, rest: .8, cool: 2, pose: 'low', start: (b) => b.cut({ r: 1.3, arc: 1.6, dmg: 13, push: 7, up: 1.1, heavy: .8, tilt: 1 }) }),
  thrust: { near: 1, far: 5.5, wind: .5, act: .22, rest: .75, cool: 1.9, w: 3, pose: 'coil', told: (b, k) => { if (k < .8) b.aimAt(0); b.mark({ r: b.half + 5, kind: 'line', k, wide: .5, facing: b.f, power: .5 }); }, start: (b) => { b.hitOnce = false; }, tick: (b) => { b.dash(20); b.ramming({ dmg: 15, push: 5, slim: true }); } },
  stomp: { near: 0, far: 3, wind: .7, act: .2, rest: .8, cool: 3, w: 2, pose: 'stamp', told: (b, k) => b.mark({ r: b.half + 2, kind: 'ring', k }), start: (b) => b.boom({ r: b.half + 2, dmg: 14, push: 9, heavy: 1, ground: true }) },
  kick: cut({ far: 1.6, wind: .3, rest: .5, cool: 1.6, w: 2, pose: 'low', start: (b) => b.cut({ r: 1.1, arc: 1.6, dmg: 8, push: 8 }) }),
  stab: cut({ far: 3.2, wind: .48, act: .14, rest: .8, cool: 1.6, pose: 'tail', told: (b, k) => { if (k < .75) b.aimAt(.15); b.mark({ at: b.goal, r: .9, kind: 'ring', k }); }, start: (b) => b.boom({ at: b.goal, r: .95, dmg: 15, push: 3, stab: true }) }),
  stab3: cut({ far: 3.4, wind: .42, act: .95, rest: 1.35, cool: 4.2, w: 1.6, pose: 'tail', more: 3, told: (b, k) => { if (k < .7) b.aimAt(.2); b.mark({ at: b.goal, r: .9, kind: 'ring', k }); }, start: (b) => b.boom({ at: b.goal, r: .95, dmg: 11, push: 2, stab: true }), between: (b, k) => { if (k < .6) b.aimAt(.2); b.mark({ at: b.goal, r: .9, kind: 'ring', k }); }, again: (b) => b.boom({ at: b.goal, r: .95, dmg: 11, push: 2, stab: true }) }),
  bristle: { near: 0, far: 3.4, wind: .75, act: .2, rest: 1, cool: 5, w: 1.6, pose: 'brace', told: (b, k) => { b.mark({ r: b.half + 3.2, kind: 'ring', k }); b.glow(k * .5); }, start: (b) => { b.boom({ r: b.half + 1.2, dmg: 12, push: 6 }); b.ring(10, 'quill', .55); } },
  gush: { near: 0, far: 3.6, wind: .6, act: .3, rest: .9, cool: 4, w: 1.6, pose: 'swell', told: (b, k) => b.mark({ r: b.half + 2.6, kind: 'cone', arc: 1.3, k, facing: b.f }), start: (b) => { b.boom({ at: b.at(b.half + 1.2), r: 1.9, dmg: 10, push: 4 }); b.puddle(b.at(b.half + 1.4), 1.9, 5); } },
  pulse: { near: 0, far: 5, wind: .8, act: .3, rest: .9, cool: 4, w: 2, pose: 'swell', told: (b, k) => { b.mark({ r: b.half + 4, kind: 'ring', k }); b.glow(k); }, start: (b) => b.boom({ r: b.half + 4, dmg: 15, push: 9, wave: true }) },
  overload: { near: 0, far: 7, wind: 1.7, act: .4, rest: 2.0, cool: 11, w: .8, pose: 'swell', hold: true, told: (b, k) => { b.mark({ r: b.half + 7, kind: 'ring', k }); b.glow(k * 1.6); }, start: (b) => { b.boom({ r: b.half + 7, dmg: 30, push: 14, heavy: 1.5, wave: true }); } },
  shove: cut({ far: 2, wind: .34, act: .2, rest: .5, cool: 1.8, w: 2, pose: 'brace', start: (b) => { b.dash(9); b.cut({ r: 1.3, arc: 2, dmg: 7, push: 13, heavy: .6 }); } }),
  lash: cut({ far: 5.4, wind: .5, act: .2, rest: .65, cool: 1.8, w: 3, pose: 'rear', told: (b, k) => b.mark({ r: b.half + 4.4, kind: 'cone', arc: 1.2, k, facing: b.f }), start: (b) => b.cut({ r: 4.2, arc: 1.2, dmg: 11, push: 3 }) }),
  drag: { near: 3, far: 11, wind: .6, act: .3, rest: .6, cool: 5, w: 1.6, pose: 'rear', told: (b, k) => { if (k < .75) b.aimAt(0); b.mark({ r: 11, kind: 'line', k, wide: .7, facing: b.f }); }, start: (b) => b.pull(11, 8) },
  whirl: { near: 0, far: 7, wind: .6, act: 1.5, rest: 1.1, cool: 5, w: 2, pose: 'twist', hold: true, told: (b, k) => b.mark({ r: b.half + 1.4, kind: 'ring', k }), start: (b) => { b.tickT = 0; }, tick: (b, k, dt) => { b.dash(7.5, b.toward()); b.spin += dt * 16; b.mark({ r: b.half + 1.4, kind: 'ring', k: 1, power: .5 }); if ((b.tickT -= dt) <= 0) { b.tickT = .3; b.cut({ r: 1.4, arc: 6.2, dmg: 8, push: 5, quiet: k > .1 }); } } },
  jet: { near: 4, far: 16, wind: .3, act: .28, rest: .3, cool: 2.6, w: 2, pose: 'coil', start: (b) => { b.side = b.F.r.chance(.5) ? 1 : -1; b.F.burst('dust', b.pos, b.tint, 1.4); }, tick: (b) => b.dash(17, b.flank(b.side)) },
  // from afar
  cutwave: gun({ far: 18, pose: 'rear', wind: .55, start: (b) => { b.cut({ r: 1.5, arc: 2.2, dmg: 10, push: 4 }); b.shoot(1, { base: 'wave' }); } }),
  quake: gun({ far: 22, wind: .9, rest: 1.1, cool: 5, pose: 'stamp', told: (b, k) => { if (k < .8) b.aimAt(0); b.mark({ r: 20, kind: 'cone', arc: .5, k, facing: b.f }); }, start: (b) => { b.boom({ r: b.half + 1.4, dmg: 10, push: 7, ground: true }); b.shoot(1, { base: 'wave', n: 3, spread: .42, level: true }); } }),
  volley: gun({ cool: 2.6, start: (b) => b.shoot(.8, { lead: .5 }) }), fan: gun({ far: 17, cool: 3.6, start: (b) => b.shoot(.6, { n: 5, spread: .8 }) }),
  shell: gun({ far: 34, wind: .9, rest: 1, cool: 4, told: (b, k) => { if (k < .85) b.aimAt(.6); b.mark({ at: b.goal, r: 2.6, kind: 'ring', k }); b.glow(k); }, start: (b) => b.shoot(1.2, { at: b.goal }) }),
  barrage: gun({ far: 34, wind: 1, act: .3, rest: 1.4, cool: 8, w: 1.2, told: (b, k) => { b.aimAt(.3); b.glow(k); }, start: (b) => b.shoot(.7, { base: 'rain', at: b.goal }) }),
  burst: gun({ far: 24, wind: .55, act: .5, rest: .7, cool: 2.8, w: 3, more: 4, start: (b) => b.shoot(.45, { lead: .6 }), again: (b) => b.shoot(.45, { lead: .6 }) }),
  strafe: gun({ far: 22, wind: .4, act: 1.0, rest: .6, cool: 4.4, more: 5, start: (b) => { b.side = b.F.r.chance(.5) ? 1 : -1; b.shoot(.4, { lead: .3 }); }, again: (b) => b.shoot(.4, { lead: .3 }), tick: (b) => b.dash(b.speed * 1.1, b.flank(b.side), true) }),
  lob: gun({ far: 20, wind: .6, cool: 3, told: (b, k) => { if (k < .85) b.aimAt(.7); b.glow(k); b.mark({ at: b.goal, r: 1.7, kind: 'ring', k }); }, start: (b) => b.shoot(1, { base: 'spit', at: b.goal }) }),
  brood: gun({ far: 26, wind: 1.1, rest: 1.4, cool: 10, w: 1, pose: 'swell', start: (b) => b.shoot(.6, { base: 'brood' }) }),
  beam: gun({ near: 3, far: 28, wind: 1.0, act: .3, rest: 1.1, cool: 4.4, told: (b, k) => { if (k < .78) b.aimAt(.1); b.glow(k); b.sight(k); }, start: (b) => b.shoot(1.3, { base: 'beam', at: b.goal, fixed: true }) }),
  sweep: gun({ near: 2, far: 16, wind: .9, act: 1.1, rest: 1.2, cool: 7, w: 1.2, told: (b, k) => { b.glow(k); b.mark({ r: 16, kind: 'cone', arc: 1.5, k, facing: b.f }); }, start: (b) => { b.tickT = 0; b.sweepA = -.75; }, tick: (b, k, dt) => { b.sweepA = lerp(-.75, .75, k); if ((b.tickT -= dt) <= 0) { b.tickT = .1; b.shoot(.5, { base: 'beam', turn: b.sweepA, level: true }); } } }),
  orbs: gun({ wind: .8, cool: 5, start: (b) => b.shoot(.8, { base: 'orb', n: 3, spread: .7 }) }), discs: gun({ far: 20, cool: 3.4, start: (b) => b.shoot(.8, { base: 'disc' }) }),
  // for itself and the others
  guard: { near: 2, far: 24, wind: .25, act: 2.4, rest: .5, cool: 7, w: 1.6, pose: 'brace', start: (b) => { b.guarding = 2.4; }, tick: (b, k) => { b.dash(b.speed * .5, null, true); void k; } },
  call: { near: 4, far: 40, wind: 1.3, act: .3, rest: .9, cool: 16, w: 1, pose: 'swell', told: (b, k) => b.glow(k * 1.2), start: (b) => b.brood(2) },
  rally: { near: 4, far: 40, wind: .8, act: .3, rest: .6, cool: 11, w: 1.2, pose: 'swell', told: (b, k) => { b.mark({ r: 12, kind: 'wave', k, power: .5 }); }, start: (b) => b.rally(12) },
};
export const phase = (m, t, slow) => { const a = m.wind * slow, b = a + m.act, c = b + m.rest * slow; return t < a ? [0, clamp(t / a, 0, 1)] : t < b ? [1, clamp((t - a) / m.act, 0, 1)] : t < c ? [2, clamp((t - b) / (m.rest * slow), 0, 1)] : [3, 1]; };
