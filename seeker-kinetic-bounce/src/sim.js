// The simulation: plain data in, plain data out. No DOM, no canvas, no audio, no wall clock.
// y grows downward, so "up" is −y. One step() is one tick (1/96 s).
import { sin, hypot } from './trig.js';
import { creatureAt, touching, tend, lurkAt } from './creatures.js';
import { T } from './tuning.js';
import { hitRect, ridePos, sideNormal } from './geom.js';
import { makeRng } from './rng.js';
import { initWorld, extend } from './gen.js';
import { grade, stageBase, stageRoute, isLight, lightTop } from './stages.js';

export { stageRoute };

const TAU = Math.PI * 2;

// Where a block is at a given time of the shared world clock.
export function poseAt(b, clock) {
  let x = b.x, y = b.y;
  if (b.rail) {
    const o = b.rail.len * tri(clock / (b.rail.beats * T.BEAT) + b.rail.phase);
    if (b.rail.ax === 'x') x += o; else y += o;
  }
  if (b.fly) {                                          // a winged rock: two swings each way that never fall into step
    const t = clock / T.BEAT, f = b.fly;
    x += T.FLYER_X * (0.62 * sin(TAU * (t / f.bx[0] + f.px[0])) + 0.38 * sin(TAU * (t / f.bx[1] + f.px[1])));
    y += T.FLYER_Y * (0.62 * sin(TAU * (t / f.by[0] + f.py[0])) + 0.38 * sin(TAU * (t / f.by[1] + f.py[1])));
  }
  // spin: what winding up has added to the block's own turning (or, while he braces, taken from it)
  const a = (b.beats ? b.phase + b.dir * TAU * clock / (b.beats * T.BEAT) : b.phase) + (b.spin || 0);
  return { x, y, a, hw: b.w / 2, hh: b.h / 2 };
}

// Where a creature is at a given time of the world clock (creatures.js).
export const enemyAt = creatureAt;

// The ticks of a burning fuse, counted from the landing: the first after T.BOMB_TICK[0], each
// gap shorter than the one before, down to T.BOMB_TICK[1]; none in the last moment before the blast.
export const FUSE = (() => {
  const out = [];
  for (let t = T.BOMB_TICK[0], gap = T.BOMB_TICK[0]; t < T.BOMB_TICKS - 4; gap = Math.max(T.BOMB_TICK[1], gap * T.BOMB_EASE), t += gap) out.push(Math.round(t));
  return out;
})();

// How far the fuse of a block has burnt, 0 to 1 (0: it rests, or it is no bomb), and the ticks
// since its last tick (Infinity: none yet). Both for the picture.
export function fuseOf(b) {
  if (!(b.fuse >= 0)) return { burnt: 0, since: Infinity };
  let last = -Infinity;
  for (const t of FUSE) if (t <= b.fuse) last = t;
  return { burnt: Math.min(1, b.fuse / T.BOMB_TICKS), since: b.fuse - last };
}

export function blockById(st, id) {
  for (const b of st.blocks) if (b.id === id) return b;
  return null;
}

export function createRun(seed, opts = {}) {
  const st = {
    seed: seed >>> 0, rng: makeRng(seed), opts: { flood: opts.flood !== false, mercy: opts.mercy !== false, safe: opts.safe === true },      // mercy: the first fall of a run is free; safe: every fall is (the practice shaft)
    // A second stream for what came later (heart heights, enemies, growths on the walls), so
    // the blocks and the route of a seed stay what they were.
    rngExtra: makeRng(seed + 0x9E3779B9),
    // A third one for the creatures alone: what kinds there are and where they live moves no rock, no power-up and no growth.
    rngLife: makeRng(seed + 0x51F15E1D),
    tick: 0, clock: 0, mode: 'ride',
    // stung: a growth on a wall has taken a heart in this flight already
    // grip: the tick on which he took hold with the button down (−1: the button is up)
    // hit: something has hit him since he last stood or launched: the flood spares him once
    seeker: { x: 0, y: 0, vx: 0, vy: 0, straight: 0, block: 0, side: 3, along: 0, from: 0, clear: true, invuln: 0, press: -99, t0: 0, stung: false, grip: -1, hit: false, slip: 0, drawn: 0 },      // slip: how long he has stood on rime; drawn: how far an opi has drawn him in this flight
    blocks: [], motes: [], gates: [], powerups: [], enemies: [], hazards: [], nextId: 1,
    lurk: null,                                         // what has come out of the fog and is still there: { kind, x, t0, dir, hit }
    flood: { y: 0, on: false, t: 0 },                  // t: the clock of its breath, in ticks of rising
    hearts: opts.hearts ?? T.HEARTS, score: 0, chain: 0, mult: 1, baseY: 0, maxM: 0, stage: 1,
    // the time he has spent in his stage, in ticks of its clock (Stillness slows it), and the hearts he has lost in it
    stageT: 0, stageHurt: 0,
    spared: false,       // the flood has let him off once
    route: 0,            // the way to the string of a built shaft, in px (0: the route of his stage)
    tether: null, cata: 0, surge: 0,
    // a sprint: the ticks since the first launch, the hits (3 s each), and whether the last string has caught him
    sprint: opts.sprint ? { ticks: 0, hits: 0, done: false } : null,
    fx: { shell: false, attune: 0, still: 0, visor: 0 },
    gen: null,
  };
  const start = initWorld(st), k = st.seeker;
  k.block = start.id;
  [k.x, k.y] = ridePos(poseAt(start, 0), k.side, k.along, T.R);
  st.baseY = k.y;
  st.flood.y = start.y + T.FLOOD_START;
  extend(st);
  return st;
}

export function step(st, input) {
  const ev = [];
  st.tick++;
  if (st.mode === 'dead') return ev;
  const k = st.seeker, fx = st.fx;
  const rate = fx.still > 0 ? T.STILL_RATE : 1;       // Stillness slows the world clock and the flood
  st.clock += rate;
  if (input && input.press) k.press = st.tick;
  if (k.invuln > 0) k.invuln--;
  if (fx.attune > 0) fx.attune--;
  if (fx.still > 0) fx.still--;
  if (fx.visor > 0) fx.visor--;
  // The game takes the button away (a pause): he lets go without a launch, and the press that
  // began the grip, or one buffered in flight, is forgotten with it.
  if (input && input.drop) { k.grip = -1; k.press = -99; }
  burn(st, ev, rate);                                  // a blast comes before what he does in this tick
  if (st.mode === 'ride') ride(st, ev, rate, !!(T.WIND && input && input.hold));
  else if (st.mode === 'fly') fly(st, ev);
  else if (st.mode === 'tether') tether(st, ev);
  else if (st.mode === 'cata') cata(st);
  else if (st.mode === 'surge') surge(st, ev);
  // The time of the stage runs from the first launch on, while he stands, flies or surges; the catapult is free,
  // and so is the shaft of light.
  if (st.flood.on && !inLight(st) && (st.mode === 'ride' || st.mode === 'fly' || st.mode === 'surge')) st.stageT += rate;
  if (st.sprint && st.flood.on && !st.sprint.done) st.sprint.ticks++;      // the clock of a sprint: from the first launch on
  if (st.mode === 'ride' || st.mode === 'fly') creatures(st, ev);      // catapult and Surge are out of reach
  if (st.mode !== 'dead') collect(st, ev);
  flood(st, ev, rate);
  if (st.lurk) haunt(st, ev);
  const m = Math.floor((st.baseY - k.y) / T.M);
  if (m > st.maxM) { st.score += (m - st.maxM) * T.PT_METER * st.mult; st.maxM = m; }
  extend(st);
  if (st.tick % 32 === 0) prune(st);
  return ev;
}

function setMode(st, mode) {
  st.mode = mode;
  st.seeker.t0 = st.tick;
  if (mode !== 'ride') {
    if (st.seeker.grip >= 0) st.seeker.press = -99;     // knocked off a grip: its press does not launch him from the next block
    st.seeker.grip = -1;
  }
}

// hold: the button is down. A press and its release within one tick (hold false with a press)
// is the shortest tap there is: it launches at once.
function ride(st, ev, rate, hold) {
  const k = st.seeker, b = blockById(st, k.block);
  if (!b) { drop(st); return; }
  if (hold && k.grip < 0) { k.grip = st.tick; ev.push({ type: 'grip', x: k.x, y: k.y }); }
  const letGo = k.grip >= 0 && !hold;
  if (k.grip >= 0) wind(st, b, st.tick - k.grip, hold, rate, ev);
  const p = poseAt(b, st.clock);
  [k.x, k.y] = ridePos(p, k.side, k.along, T.R);
  if (letGo || (k.grip < 0 && st.tick - k.press <= T.BUFFER + 1)) { launch(st, b, p, ev, letGo && st.tick - k.grip > T.WIND_TAP); return; }
  if (b.kind === 'ice') {
    b.stood += rate;
    if (b.stood >= T.ICE_TICKS) { shatter(st, b, p, ev); drop(st); }
  }
  if (b.iced > st.clock) {                              // the breath of a frost wyrm lies on it: he holds for a beat, then slips off the side he stands on
    k.slip += rate;
    if (k.slip >= T.SLIP_TICKS) {
      const [nx, ny] = sideNormal(p, k.side);
      k.vx = nx * T.SLIP_PUSH * T.SPEED; k.vy = ny * T.SLIP_PUSH * T.SPEED; k.straight = 0;
      k.from = b.id; k.clear = false; k.block = 0; k.grip = -1; k.slip = 0;
      setMode(st, 'fly');
      ev.push({ type: 'slip', x: k.x, y: k.y });
    }
  } else k.slip = 0;
}

// Winding up. For the first ticks after the button went down the seeker braces and the block
// stands still: the aim stays where it pointed, and a tap launches along it when the button
// comes up. Held longer, the block eases from its own speed to the wound one, in its own
// direction. held: ticks since he took hold.
function wind(st, b, held, hold, rate, ev) {
  const own = b.beats ? b.dir * TAU * rate / (b.beats * T.BEAT) : 0;       // what the world clock turns it in this tick
  if (held <= T.WIND_TAP) { b.spin = (b.spin || 0) - own; return; }
  if (!hold) return;                                                       // let go after winding: this tick it turns on its own
  const full = (b.dir || 1) * TAU * rate / (T.WIND_BEATS * T.BEAT), t = Math.min(1, (held - T.WIND_TAP) / T.WIND_RAMP);
  if (Math.abs(full) > Math.abs(own)) b.spin = (b.spin || 0) + (full - own) * t;
  if ((held - T.WIND_TAP) % T.WIND_PULSE === 1) ev.push({ type: 'wind', x: st.seeker.x, y: st.seeker.y, n: Math.floor((held - T.WIND_TAP) / T.WIND_PULSE) });
}

// The ground is gone: fall without any starting speed.
function drop(st) {
  const k = st.seeker;
  k.vx = 0; k.vy = 0; k.straight = 0; k.block = 0; k.from = 0; k.clear = true;
  setMode(st, 'fly');
}

// wound: the block was wound up when he let go.
function launch(st, b, p, ev, wound = false) {
  const k = st.seeker, [nx, ny] = sideNormal(p, k.side);
  k.vx = nx * T.SPEED; k.vy = ny * T.SPEED; k.straight = T.STRAIGHT;
  k.from = b.id; k.clear = false; k.block = 0; k.press = -99; k.grip = -1; k.hit = false; k.slip = 0; k.drawn = 0;
  st.flood.on = true;
  setMode(st, 'fly');
  ev.push({ type: 'launch', x: k.x, y: k.y, nx, ny, wound, block: b.id });
}

function fly(st, ev) {
  const k = st.seeker;
  if (k.straight > 0) k.straight--;
  else k.vy = Math.min(k.vy + T.GRAV, T.VFALL);
  k.x += k.vx; k.y += k.vy;
  const lo = T.WALL + T.R, hi = T.VIEW_W - T.WALL - T.R;
  if (k.x < lo) { k.x = 2 * lo - k.x; k.vx = -k.vx; }
  else if (k.x > hi) { k.x = 2 * hi - k.x; k.vx = -k.vx; }
  if (growths(st, ev)) return;                // that hit ended the run
  if (gate(st, ev)) return;
  for (const b of st.blocks) {
    if (Math.abs(b.y - k.y) > T.NEAR + (b.fly ? T.FLYER_Y : 0)) continue;
    const p = poseAt(b, st.clock);
    if (b.id === k.from && !k.clear) {          // the block just left: only once it has been cleared
      if (!hitRect(p, k.x, k.y, T.R + T.CLEAR)) k.clear = true;
      continue;
    }
    const h = hitRect(p, k.x, k.y, T.R);
    if (!h) continue;
    if (b.kind === 'cap' || b.kind === 'bumper') bounce(st, b, p, h, ev);      // neither holds: both throw him back
    else if (b.spikes && b.spikes[h.side]) spike(st, b, p, h, ev);
    else land(st, b, p, h, ev);
    return;
  }
}

function land(st, b, p, h, ev) {
  const k = st.seeker, fresh = !b.visited;
  k.block = b.id; k.side = h.side; k.along = h.along; k.vx = 0; k.vy = 0; k.from = 0; k.clear = true; k.stung = false; k.hit = false; k.slip = 0; k.drawn = 0;
  [k.x, k.y] = ridePos(p, k.side, k.along, T.R);
  const was = st.mult;
  if (fresh) { b.visited = true; st.chain++; st.mult = multFor(st.chain); }
  // A landing near the middle of a side is clean. It pays, and the next launch goes out through the middle of the block.
  const clean = fresh && Math.abs(h.along) <= T.CLEAN_R;
  if (clean) st.score += T.PT_CLEAN * st.mult;
  setMode(st, 'ride');
  ev.push({ type: 'land', x: k.x, y: k.y, block: b.id, fresh, chain: st.chain, clean });
  if (st.mult > was) ev.push({ type: 'mult', mult: st.mult, x: k.x, y: k.y });      // the chain has reached the next level
  if (b.gift) {                                         // the power-up that sat on this block is his
    const kind = b.gift;
    b.gift = null;
    power(st, { kind, x: p.x, y: p.y, gift: true }, ev);
  }
  if (fresh && b.kind === 'ice') ev.push({ type: 'crack', x: p.x, y: p.y });
  if (b.kind === 'bomb' && b.fuse < 0) { b.fuse = 0; ev.push({ type: 'fuse', x: p.x, y: p.y, block: b.id }); }      // the landing lights it
}

// The fuses that burn: on the world clock (Stillness slows them), ticking faster and faster;
// three beats after the landing the rock blows up.
function burn(st, ev, rate) {
  let gone = null;
  for (const b of st.blocks) {
    if (!(b.fuse >= 0)) continue;
    const was = b.fuse;
    b.fuse += rate;
    for (let n = 0; n < FUSE.length; n++) if (FUSE[n] > was && FUSE[n] <= b.fuse) ev.push({ type: 'tick', x: b.x, y: b.y, block: b.id, n, left: FUSE.length - 1 - n });
    if (b.fuse >= T.BOMB_TICKS) (gone ||= []).push(b);
  }
  if (gone) for (const b of gone) blast(st, b, ev);
}

// A bomb blows up. The rock is gone for good. Who stands on it loses a heart (the Shell takes
// it) and is thrown off along the normal of his side, straight for a while, then falling.
function blast(st, b, ev) {
  const k = st.seeker, p = poseAt(b, st.clock), on = st.mode === 'ride' && k.block === b.id;
  st.blocks = st.blocks.filter((q) => q !== b);
  st.enemies = st.enemies.filter((e) => e.block !== b.id);      // what hung on it or walked around it is gone with it
  ev.push({ type: 'blast', x: p.x, y: p.y, w: b.w, h: b.h, a: p.a, hit: on });
  if (!on) return;
  const [nx, ny] = sideNormal(p, k.side);
  hurt(st, ev, 'bomb');
  if (st.mode === 'dead') return;
  k.vx = nx * T.SPEED; k.vy = ny * T.SPEED; k.straight = T.BOMB_KICK;
  k.block = 0; k.from = 0; k.clear = true;
  setMode(st, 'fly');
}

// Whether the seeker is in the shaft of light of his stage: above the string below it (the
// catapult brings him in) and not yet on its highest rock (standing there, he is out).
export function inLight(st) {
  const k = st.seeker, top = lightTop(st.stage);
  if (!isLight(st.stage) || k.y <= top - 10 || k.y >= -stageBase(st.stage) + T.FIRST_ABOVE) return false;
  const on = k.block ? blockById(st, k.block) : null;
  return !(on && on.light && on.y <= top);
}

// The phase of the flood's breath: 'calm', 'warn' (the last beats of the calm, before a swell)
// or 'swell', and how far into it (0 to 1).
export function breathOf(flood) {
  const beat = (flood.t || 0) / T.BEAT % T.BREATH, swellAt = T.BREATH - T.BREATH_SWELL_BEATS, warnAt = swellAt - T.BREATH_WARN;
  if (beat >= swellAt) return { phase: 'swell', share: (beat - swellAt) / T.BREATH_SWELL_BEATS };
  if (beat >= warnAt) return { phase: 'warn', share: (beat - warnAt) / T.BREATH_WARN };
  return { phase: 'calm', share: beat / warnAt };
}

// The dark flood: rises once the run has begun, faster in later stages and when far below.
// It breathes: calm, then a swell, announced two beats ahead. In the shaft of light it rests.
export function floodStep(st, ev, rate) { flood(st, ev, rate); }
function flood(st, ev, rate) {
  const f = st.flood, k = st.seeker;
  if (f.on && st.opts.flood && !inLight(st)) {
    let v = Math.min(T.FLOOD_MAX, T.FLOOD_BASE + T.FLOOD_STEP * (grade(st.stage) - 1)) / T.TPS;
    if (f.y - k.y > T.FLOOD_FAR) v *= T.FLOOD_CATCHUP;      // far below it catches up, without breathing
    else v *= breathOf(f).phase === 'swell' ? T.BREATH_SWELL : T.BREATH_CALM;
    // Climbing together (st.pull: the height the fog is drawn up to, set from outside; a run of
    // one's own has none): the fog follows whoever leads, and rushes after him.
    if (st.pull != null && f.y > st.pull) v = Math.max(v, T.TOGETHER_RUSH / T.TPS);
    f.y -= v * rate;
    const cycle = T.BREATH * T.BEAT, warnAt = (T.BREATH - T.BREATH_SWELL_BEATS - T.BREATH_WARN) * T.BEAT, was = f.t || 0;
    f.t = was + rate;
    if (Math.floor((was - warnAt) / cycle) !== Math.floor((was - rate - warnAt) / cycle) && st.mode !== 'dead') {      // the tick that begins the warning
      if (f.y - k.y < T.BREATH_NEAR) ev.push({ type: 'swell' });
      rise(st, ev);                                     // and what lives in the fog may come with it
    }
    // Close below him it is heard: a pulse on every beat, and on every half beat at half the distance.
    const gap = f.y - k.y;
    if (st.mode !== 'dead' && gap < T.FLOOD_WARN && st.tick % (gap < T.FLOOD_WARN / 2 ? T.BEAT / 2 : T.BEAT) === 0) ev.push({ type: 'flood', gap });
  }
  if (st.mode !== 'ride' && st.mode !== 'fly') return;      // catapult and Surge are out of reach
  if (k.y + T.R < f.y) return;
  // Costs nothing, the geyser alone: a fall that a hit has caused (he could do nothing about it;
  // once, then he has to land), and the first time the flood reaches him if he has not yet climbed 12 m.
  const struck = k.hit, mercy = !struck && st.opts.mercy && !st.spared && st.maxM < T.FIRST_FALL_M;
  const free = st.opts.safe || struck || mercy;
  k.hit = false;
  if (mercy || st.opts.safe) st.spared = true;
  if (free) k.invuln = Math.max(k.invuln, T.INVULN); else hurt(st, ev, 'flood');
  if (st.mode === 'dead') return;
  // The block he stood on must not catch him again before he has left it.
  if (k.block) { k.from = k.block; k.clear = false; }
  k.block = 0;
  f.y += T.FLOOD_RECEDE;
  const target = geyser(st, rate);
  setMode(st, 'fly');
  ev.push({ type: 'geyser', x: k.x, y: k.y, target, free });
}

// Aims the geyser: an arc without a straight part onto the lowest safe block above the
// seeker, topping out just above it. He stays invulnerable until he is there. With no such
// block in reach the geyser throws him straight up. Returns the id of the target, or 0.
function geyser(st, rate) {
  const k = st.seeker;
  let best = null, bestX = 0, bestY = -Infinity;
  for (const b of st.blocks) {
    if (b.kind !== 'rock' && b.kind !== 'plate') continue;      // caps throw him off, ice gives way
    if (b.spikes && b.spikes.some(Boolean)) continue;
    const p = poseAt(b, st.clock), up = k.y - p.y;
    if (up < T.GEYSER_MIN || up > T.GEYSER_REACH) continue;
    if (p.y > bestY || (p.y === bestY && Math.abs(p.x - k.x) < Math.abs(bestX - k.x))) { best = b; bestX = p.x; bestY = p.y; }
  }
  if (!best) {
    k.vx = 0; k.vy = -T.SPEED; k.straight = T.GEYSER_STRAIGHT;
    return 0;
  }
  // Two passes: a rail block is aimed at where it will be when he arrives.
  let ticks = 0, up = 0, p = null;
  for (let pass = 0; pass < 2; pass++) {
    p = poseAt(best, st.clock + ticks * rate);
    const rise = k.y - (p.y - Math.max(p.hw, p.hh) - T.GEYSER_OVER);
    up = (T.GRAV + Math.sqrt(T.GRAV * T.GRAV + 8 * T.GRAV * rise)) / 2;      // the speed that tops out at this rise
    ticks = up / T.GRAV + Math.sqrt(2 * (T.GEYSER_OVER - T.R) / T.GRAV);     // up to the top, down onto the block
  }
  k.vx = Math.max(-T.VFALL, Math.min(T.VFALL, (p.x - k.x) / ticks));
  k.vy = -up; k.straight = 0;
  k.invuln = Math.max(k.invuln, Math.ceil(ticks) + T.GEYSER_GRACE);
  return best.id;
}

// Growths on the cave walls, met in flight: a heart, and thrown back as by the wall itself.
// While he is invulnerable they only throw him back. Returns true when the hit ended the run.
function growths(st, ev) {
  const k = st.seeker;
  for (const z of st.hazards) {
    if (Math.abs(z.y - k.y) > z.h / 2 + T.R) continue;
    const x0 = z.side ? T.VIEW_W - T.WALL - z.d : T.WALL, x1 = x0 + z.d, y0 = z.y - z.h / 2, y1 = z.y + z.h / 2;
    const dx = k.x - Math.max(x0, Math.min(x1, k.x)), dy = k.y - Math.max(y0, Math.min(y1, k.y));
    if (dx * dx + dy * dy > T.R * T.R) continue;
    const lost = !k.stung && hurt(st, ev, 'wall');      // the walls cost one heart per flight at most
    if (st.mode === 'dead') return true;
    if (lost) k.stung = true;
    // Like the wall, a growth throws him sideways only. Met from above or below he is flung
    // off at flight speed and flies on up or down. Were he thrown back the way he came, a
    // cap above a growth could play him back and forth until the run is over.
    k.vx = (z.side ? -1 : 1) * Math.max(Math.abs(k.vx), dx === 0 ? T.SPEED : T.HAZARD_PUSH);
    if (lost) ev.push({ type: 'kick', x: k.x, y: k.y });
    return false;
  }
  return false;
}

// The creatures. Touching the body of one costs a heart and knocks the seeker away from it,
// even off the block he stands on; nothing of that happens while he is invulnerable, and a
// Shell takes the hit and leaves him where he is. What costs no heart does not ask whether he
// is invulnerable: the bell of a jelly throws him back, a wisp takes his chain, a moth eats
// the lights around it.
function creatures(st, ev) {
  const k = st.seeker;
  for (let i = st.enemies.length - 1; i >= 0; i--) {
    const e = st.enemies[i];
    if (e.kind === 'moth') { feed(st, e, ev); continue; }
    if (e.kind === 'opi') { drawIn(st, e, ev); continue; }
    const s = T.CREATURES[e.kind];
    if (s.range) tend(st, e, ev);                       // an owl, a hawk, a void eye: they answer to him
    if (Math.abs(e.y - k.y) > T.NEAR + (s.range || 0)) continue;
    const p = creatureAt(e, st.clock, st), what = touching(e, p, k.x, k.y);
    if (!what) continue;
    if (what === 'beam') {                              // the beam of an observer: a heart, and he flies or stands on
      if (k.invuln > 0) continue;
      hurt(st, ev, 'enemy', e.kind);
      if (st.mode === 'dead') return;
      continue;
    }
    if (what === 'claw') {                              // a crab on a wall: as a growth there, one heart a flight at most, and off sideways
      if (st.mode !== 'fly') continue;
      const lost = !k.stung && k.invuln <= 0 && hurt(st, ev, 'enemy', e.kind);
      if (st.mode === 'dead') return;
      if (lost) k.stung = true;
      k.vx = (e.side ? -1 : 1) * Math.max(Math.abs(k.vx), T.HAZARD_PUSH);
      if (lost) ev.push({ type: 'kick', x: k.x, y: k.y });
      continue;
    }
    if (what === 'wisp') {                              // the chain breaks: no heart, no knock, and the wisp is gone
      st.enemies.splice(i, 1);
      st.chain = 0; st.mult = 1;
      ev.push({ type: 'chill', x: p.x, y: p.y });
      continue;
    }
    if (what === 'bell') {                              // thrown back as by a mushroom cap, away from the middle of the bell
      if (st.mode !== 'fly') continue;
      const dx = k.x - p.x, dy = k.y - p.y, d = hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, dot = k.vx * nx + k.vy * ny;
      if (dot >= 0) continue;
      const vx = k.vx - 2 * dot * nx, vy = k.vy - 2 * dot * ny, len = hypot(vx, vy);
      k.vx = vx / len * T.SPEED; k.vy = vy / len * T.SPEED; k.straight = T.STRAIGHT;
      ev.push({ type: 'bounce', x: k.x, y: k.y, kind: e.kind });
      continue;
    }
    if (k.invuln > 0) continue;
    if (!hurt(st, ev, 'enemy', e.kind) || st.mode === 'dead') return;
    knock(st, ev, p.x);
    return;
  }
}

// Knocks the seeker away from what hit him at x: sideways, and off the block he stands on.
function knock(st, ev, x) {
  const k = st.seeker, b = st.mode === 'ride' ? blockById(st, k.block) : null;
  k.vx = (k.x < x ? -1 : 1) * T.ENEMY_KNOCK * T.SPEED; k.vy = 0; k.straight = 0;
  if (b) {                                              // off the block, along the side he stood on
    const [nx, ny] = sideNormal(poseAt(b, st.clock), k.side);
    const off = T.ENEMY_LIFT * T.SPEED - Math.min(0, k.vx * nx);      // the knock never points into that side
    k.vx += nx * off; k.vy = ny * off;
    k.from = b.id; k.clear = false; k.block = 0;
  }
  setMode(st, 'fly');
  ev.push({ type: 'kick', x: k.x, y: k.y });
}

// Out of the fog. With a swell of the flood, when the flood is near below the seeker and his
// stage knows such things, one of them comes: which and where follows from the seed of the run
// and the number of the breath, so no random stream is touched. It hangs on the line of the
// flood and rises with it; what of it is above the line costs a heart.
const FOG = Object.keys(T.CREATURES).filter((id) => T.CREATURES[id].fog);
const blend = (a, b) => { let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x165667B1, 0xC2B2AE35); h ^= h >>> 15; h = Math.imul(h, 0x27D4EB2F); return (h ^ (h >>> 13)) >>> 0; };
function rise(st, ev) {
  const f = st.flood;
  if (st.lurk || f.y - st.seeker.y >= T.LURK_NEAR) return;
  const kinds = FOG.filter((id) => st.stage >= T.CREATURES[id].from);
  if (!kinds.length) return;
  const h = blend(st.seed, Math.floor(f.t / (T.BREATH * T.BEAT)));
  st.lurk = { kind: kinds[h % kinds.length], x: T.WALL + 26 + (h >>> 8) % (T.VIEW_W - 2 * T.WALL - 52), t0: st.clock, dir: (h >>> 20) & 1 ? 1 : -1, hit: false };
  ev.push({ type: 'lurk', kind: st.lurk.kind, x: st.lurk.x, y: f.y });
}
function haunt(st, ev) {
  const l = st.lurk, k = st.seeker, p = lurkAt(l, st.clock, st.flood.y);
  if (p.done) {                                         // it is gone: escaped, unless it hit
    if (!l.hit) ev.push({ type: 'passed', kind: l.kind });
    st.lurk = null;
    return;
  }
  if ((st.mode !== 'ride' && st.mode !== 'fly') || k.invuln > 0) return;
  const part = p.parts.find(([x, y, r]) => y < st.flood.y && (k.x - x) * (k.x - x) + (k.y - y) * (k.y - y) <= (T.R + r * 0.8) * (T.R + r * 0.8));
  if (!part) return;
  l.hit = true;
  if (!hurt(st, ev, 'enemy', l.kind) || st.mode === 'dead') return;
  knock(st, ev, part[0]);
}

// An opi breathes in half of the time: a seeker in flight near its mouth is drawn towards
// its wall, a little every tick and no more than a share of the flight speed in one flight.
function drawIn(st, e, ev) {
  const s = T.CREATURES.opi, k = st.seeker, p = creatureAt(e, st.clock);
  if (p.inhale !== e.s) { e.s = p.inhale; if (p.inhale && Math.abs(k.y - e.y) < T.NEAR_SOUND) ev.push({ type: 'inhale', x: p.x, y: e.y }); }
  if (!p.inhale || st.mode !== 'fly') return;
  const mx = p.x + (e.side ? -s.mouth[0] : s.mouth[0]), my = e.y + s.mouth[1];
  if (hypot(k.x - mx, k.y - my) > s.reach) return;
  const add = Math.min(s.pull, s.most * T.SPEED - k.drawn);
  if (add <= 0) return;
  k.vx += (e.side ? 1 : -1) * add; k.drawn += add;
}

// A moth eats the point of light nearest to its place, every few beats of the world clock,
// while the seeker is near enough to see it happen.
function feed(st, e, ev) {
  const s = T.CREATURES.moth;
  if (Math.abs(e.y - st.seeker.y) > s.wake) return;
  if (e.next === undefined) e.next = st.clock + s.beats * T.BEAT;
  if (st.clock < e.next) return;
  e.next = st.clock + s.beats * T.BEAT;
  let best = -1, least = s.reach * s.reach;
  for (let i = 0; i < st.motes.length; i++) { const m = st.motes[i], d2 = (m.x - e.x) * (m.x - e.x) + (m.y - e.y) * (m.y - e.y); if (d2 <= least && !m.way) { least = d2; best = i; } }      // never a light that shows a way to a power-up
  if (best < 0) return;
  const [m] = st.motes.splice(best, 1);
  ev.push({ type: 'eaten', x: m.x, y: m.y, by: e.id });
}

// Takes a heart unless the seeker is invulnerable. Returns whether a heart was lost. A hit
// that is not the flood's (also one the Shell takes) is remembered: see flood(). by: the kind
// of creature that hit.
function hurt(st, ev, cause, by = null) {
  const k = st.seeker;
  if (k.invuln > 0) return false;
  if (cause !== 'flood') k.hit = true;
  if (st.fx.shell) {                                  // the Shell takes this hit
    st.fx.shell = false;
    k.invuln = T.INVULN;
    ev.push({ type: 'shell', x: k.x, y: k.y });
    return false;
  }
  if (st.sprint) {                                    // a sprint has no hearts: a hit costs time
    st.sprint.hits++; st.chain = 0; st.mult = 1; st.stageHurt++;
    k.invuln = T.INVULN;
    ev.push(by ? { type: 'hurt', cause, by, hearts: st.hearts, penalty: true } : { type: 'hurt', cause, hearts: st.hearts, penalty: true });
    return true;
  }
  st.hearts--; st.chain = 0; st.mult = 1; st.stageHurt++;
  k.invuln = T.INVULN;
  ev.push(by ? { type: 'hurt', cause, by, hearts: st.hearts } : { type: 'hurt', cause, hearts: st.hearts });
  if (st.hearts <= 0) {
    setMode(st, 'dead');
    ev.push({ type: 'gameover', score: st.score, height: st.maxM, stage: st.stage });
  }
  return true;
}

export function multFor(chain) {
  for (const [need, mult] of T.CHAIN) if (chain >= need) return mult;
  return 1;
}

function prune(st) {
  const limit = st.flood.y + T.PRUNE;
  st.blocks = st.blocks.filter((b) => b.y <= limit);
  st.motes = st.motes.filter((m) => m.y <= limit);
  st.gates = st.gates.filter((g) => g.y <= limit);
  st.powerups = st.powerups.filter((p) => p.y <= limit);
  st.enemies = st.enemies.filter((e) => e.y <= limit);
  st.hazards = st.hazards.filter((z) => z.y <= limit);
}

// Triangle wave between −0.5 and 0.5 with period 1.
function tri(t) {
  const f = t - Math.floor(t);
  return f < 0.5 ? 2 * f - 0.5 : 1.5 - 2 * f;
}

// A deep copy of a run (or of any plain data).
export function cloneRun(v) {
  if (Array.isArray(v)) return v.map(cloneRun);
  if (v && typeof v === 'object') {
    const o = {};
    for (const key in v) o[key] = cloneRun(v[key]);
    return o;
  }
  return v;
}

function collect(st, ev) {
  const k = st.seeker, reach = T.R + T.MOTE_R, pull = st.fx.attune > 0;
  for (let i = st.motes.length - 1; i >= 0; i--) {
    const m = st.motes[i], dx = k.x - m.x, dy = k.y - m.y, d2 = dx * dx + dy * dy;
    if (d2 > reach * reach) {
      if (pull && d2 <= T.ATTUNE_R * T.ATTUNE_R) {    // Attunement draws it closer
        const d = Math.sqrt(d2);
        m.x += dx / d * T.ATTUNE_PULL; m.y += dy / d * T.ATTUNE_PULL;
      }
      continue;
    }
    st.motes.splice(i, 1);
    st.score += T.PT_MOTE * st.mult * (pull ? 2 : 1);     // Attunement: every point of light counts double
    ev.push({ type: 'mote', x: m.x, y: m.y, double: pull });
  }
  if (st.mode === 'tether' || st.mode === 'cata') return;
  const far = T.R + T.POWER_R;
  for (let i = st.powerups.length - 1; i >= 0; i--) {
    const p = st.powerups[i], dx = p.x - k.x, dy = p.y - k.y;
    if (dx * dx + dy * dy > far * far) continue;
    st.powerups.splice(i, 1);
    power(st, p, ev);
  }
}

// Mushroom cap and bumper stone: no clinging. The flight is mirrored at the face, at full speed. A cap makes it
// straight again; the stone does not, as the wall does not: between it and a wall he cannot fly to and fro for ever.
function bounce(st, b, p, h, ev) {
  const k = st.seeker, [nx, ny] = sideNormal(p, h.side), dot = k.vx * nx + k.vy * ny;
  if (dot >= 0) return;
  const vx = k.vx - 2 * dot * nx, vy = k.vy - 2 * dot * ny, len = hypot(vx, vy);
  k.vx = vx / len * T.SPEED; k.vy = vy / len * T.SPEED;
  if (b.kind === 'cap') k.straight = T.STRAIGHT;
  k.from = b.id; k.clear = false;
  ev.push({ type: 'bounce', x: k.x, y: k.y, kind: b.kind });
}

// Icicles: a heart, and off again along the normal. Thrown off even while invulnerable.
function spike(st, b, p, h, ev) {
  const k = st.seeker, [nx, ny] = sideNormal(p, h.side);
  hurt(st, ev, 'spike');
  if (st.mode === 'dead') return;
  k.vx = nx * T.SPEED; k.vy = ny * T.SPEED; k.straight = T.SPIKE_KICK;
  k.from = b.id; k.clear = false;
  ev.push({ type: 'kick', x: k.x, y: k.y });
}

function shatter(st, b, p, ev) {
  st.blocks = st.blocks.filter((q) => q !== b);
  st.enemies = st.enemies.filter((e) => e.block !== b.id);      // what hung on it or walked around it is gone with it
  ev.push({ type: 'shatter', kind: b.kind, x: p.x, y: p.y, w: b.w, h: b.h, a: p.a });
}

// The lowest string that has not fired yet.
function nextGate(st) {
  for (const g of st.gates) if (!g.open) return g;
  return null;
}

// In flight: the string catches the seeker, the ceiling behind it throws him back.
// Returns true when he has been caught.
function gate(st, ev) {
  const k = st.seeker, g = nextGate(st);
  if (!g) return false;
  if (Math.abs(k.y - g.y) <= T.R) {
    st.tether = { stage: g.stage, t: 0, x: k.x, y: k.y };
    k.vx = 0; k.vy = 0; k.block = 0; k.from = 0; k.clear = true;
    setMode(st, 'tether');
    ev.push({ type: 'catch', x: k.x, y: k.y });
    if (st.sprint && g.stage >= T.SPRINT_STAGES) {      // the end of a sprint: the string holds him
      st.sprint.done = true;
      ev.push({ type: 'finish', ticks: st.sprint.ticks, hits: st.sprint.hits, time: sprintTime(st) });
    }
    return true;
  }
  const ceil = g.y - T.CEIL_GAP;
  if (k.y < g.y && k.y - T.R < ceil) { k.y = 2 * (ceil + T.R) - k.y; k.vy = Math.abs(k.vy); }
  return false;
}

// One beat: the string draws the seeker to the middle and down, then lets go.
function tether(st, ev) {
  const k = st.seeker, t = st.tether, g = st.gates.find((q) => q.stage === t.stage);
  t.t++;
  const u = t.t / T.BEAT, e = u * u * (3 - 2 * u);
  k.x = t.x + (T.VIEW_W / 2 - t.x) * e;
  k.y = t.y + (g.y + T.TETHER_PULL - t.y) * e;
  if (t.t < T.BEAT) return;
  if (st.sprint && st.sprint.done) { t.t = T.BEAT; return; }      // at the end of a sprint it does not let go
  // What the stage pays: for reaching its string, for the time left, and for coming through unhurt.
  const time = stageBonus(st), unhurt = st.stageHurt ? 0 : T.PT_UNHURT * st.stage, bonus = T.PT_STAGE * st.stage + time.points;
  const seconds = st.stageT / T.TPS;
  g.open = true;
  st.score += bonus + unhurt;
  st.stage++;
  st.stageT = 0; st.stageHurt = 0;
  if (isLight(st.stage)) ev.push({ type: 'light', stage: st.stage });
  st.tether = null;
  st.cata = T.CATA_TICKS;
  k.vx = 0; k.vy = -T.CATA_SPEED;
  setMode(st, 'cata');
  ev.push({ type: 'shatter', kind: 'ceiling', x: T.VIEW_W / 2, y: g.y - T.CEIL_GAP, w: T.VIEW_W, h: T.CEIL_H, a: 0 });
  ev.push({ type: 'stage', stage: st.stage, bonus, time: time.points, share: time.share, seconds, unhurt });
}

// One beat straight up through the broken ceiling. Then a normal flight with a new straight part.
function cata(st) {
  const k = st.seeker;
  k.y += k.vy;
  if (--st.cata > 0) return;
  k.vy = -T.SPEED; k.straight = T.STRAIGHT; k.from = 0; k.clear = true;
  const g = st.gates.find((q) => q.stage === st.stage - 1), first = g && blockById(st, g.first);
  if (first) st.flood.y = Math.min(st.flood.y, first.y + T.FLOOD_START);
  setMode(st, 'fly');
}

// For looking at later stages, in screenshots and with ?stage=3 in the game: puts the seeker on
// the first block of a stage.
export function warpToStage(st, stage) {
  stage = Math.floor(stage);
  if (!(stage > 1 && stage <= 99)) return;      // also ignores ?stage=abc (NaN)
  const k = st.seeker;
  k.y = -stageBase(stage);
  extend(st);
  for (const g of st.gates) if (g.stage < stage) g.open = true;
  const first = blockById(st, st.gates.find((g) => g.stage === stage - 1).first);
  first.visited = true;
  k.block = first.id; k.side = 3; k.along = 0; k.vx = 0; k.vy = 0; k.from = 0; k.clear = true;
  [k.x, k.y] = ridePos(poseAt(first, st.clock), k.side, k.along, T.R);
  st.stage = stage;
  st.maxM = Math.floor((st.baseY - k.y) / T.M);
  st.flood.y = first.y + T.FLOOD_START;
  setMode(st, 'ride');
  prune(st);
}

// A power-up works the moment it is touched.
function power(st, p, ev) {
  const k = st.seeker, fx = st.fx;
  let points = 0;
  if (p.kind === 'shell') fx.shell = true;
  else if (p.kind === 'attune') fx.attune = T.ATTUNE_TICKS;
  else if (p.kind === 'still') fx.still = T.STILL_TICKS;
  else if (p.kind === 'visor') fx.visor = T.VISOR_TICKS;
  else if (p.kind === 'heart') {
    if (st.sprint) st.sprint.hits = Math.max(0, st.sprint.hits - 1);      // in a sprint it takes a penalty back
    else if (st.hearts < T.HEARTS) st.hearts++;
    else { points = T.PT_HEART; st.score += points; }
  } else if (p.kind === 'surge') {
    st.surge = T.SURGE_DIST;
    k.from = k.block; k.clear = k.block === 0;        // the block he stands on is not "in the way"
    k.block = 0; k.vx = 0; k.vy = -T.SURGE_SPEED;
    setMode(st, 'surge');
  }
  ev.push({ type: 'powerup', kind: p.kind, x: p.x, y: p.y, points, gift: !!p.gift });
}

// Surge: straight up at three times the flight speed. Blocks in the way shatter; the string
// of the tether catapult still catches the seeker.
function surge(st, ev) {
  const k = st.seeker;
  k.y -= T.SURGE_SPEED;
  st.surge -= T.SURGE_SPEED;
  if (gate(st, ev)) { st.surge = 0; return; }
  for (const b of st.blocks.slice()) {
    if (Math.abs(b.y - k.y) > T.NEAR + (b.fly ? T.FLYER_Y : 0)) continue;
    const p = poseAt(b, st.clock), hit = hitRect(p, k.x, k.y, T.R + T.CLEAR);
    if (b.id === k.from && !k.clear) { if (!hit) k.clear = true; continue; }
    if (!hit) continue;
    shatter(st, b, p, ev);
    st.score += T.PT_SURGE;
  }
  if (st.surge > 0) return;
  afterSurge(st);
}

// The Surge has broken what stood in its way, so the way back up from below may be gone. It
// sets the seeker down as a geyser does: on the lowest safe block above him, untouchable until
// he is there. Without such a block he flies on as after a launch. The flood follows him, as
// after the catapult: what he has left behind lies under it.
function afterSurge(st) {
  const k = st.seeker;
  k.from = 0; k.clear = true;
  if (!geyser(st, st.fx.still > 0 ? T.STILL_RATE : 1)) { k.vx = 0; k.vy = -T.SPEED; k.straight = T.STRAIGHT; }
  st.flood.y = Math.min(st.flood.y, k.y + T.FLOOD_START);
  setMode(st, 'fly');
}

// The flight a launch would take right now, one point every 4 ticks, up to the first hit.
// ends: the flight meets something within the look ahead (a block, the string, a cap, an
// enemy, a geyser), and the last point is where. Works on a copy; the run is not touched.
export function predictPath(st) {
  if (st.mode !== 'ride') return { points: [], ends: false };
  const c = cloneRun(st), points = [];
  step(c, { press: true });
  for (let i = 0; i < T.VISOR_LOOK && c.mode === 'fly'; i++) {
    const ev = step(c, null);
    if (i % 4 === 0 || c.mode !== 'fly') points.push([c.seeker.x, c.seeker.y]);
    if (ev.some((e) => e.type === 'bounce' || e.type === 'kick' || e.type === 'geyser')) return { points, ends: true };
  }
  return { points, ends: c.mode !== 'fly' };
}

// The time of a sprint in ticks: its clock and 3 s for every hit.
export function sprintTime(st) { return st.sprint.ticks + st.sprint.hits * T.SPRINT_PENALTY; }

// A time in ticks as it is read: minutes, seconds and tenths, cut, not rounded (1:34.3).
export function clock(ticks) {
  const tenths = Math.floor(ticks * 10 / T.TPS), s = Math.floor(tenths / 10) % 60;
  return `${Math.floor(tenths / 600)}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}

// The medal of a sprint by its time, and the next one above it with the time it asks for ([name, ticks]; null after gold).
export function sprintMedal(time) {
  for (const [name, need] of T.SPRINT_MEDALS) if (time <= need) return name;
  return '';
}
export function nextSprintMedal(time) {
  const above = T.SPRINT_MEDALS.filter(([, need]) => need < time);
  return above.length ? above.at(-1) : null;
}

export function medalFor(score) {
  for (const [name, need] of T.MEDALS) if (score >= need) return name;
  return '';
}

// The medal above a score and what it costs, [name, points]; null above gold.
export function nextMedal(score) {
  const above = T.MEDALS.filter(([, need]) => need > score);
  return above.length ? above.at(-1) : null;
}

// How much of his stage the seeker has climbed: 0 on its first block, 1 at its string. It goes
// by the highest point he has reached, so it never falls back. While the string holds him it
// is 1: the catch itself comes a little below the string.
export function stageProgress(st) {
  if (st.tether) return 1;
  const climbed = st.maxM * T.M - stageBase(st.stage);
  return Math.max(0, Math.min(1, climbed / (st.route || stageRoute(st.stage))));
}

// The time bonus of the stage he is in: the share that is left and the points it is worth now.
// It is whole on the first block and runs out evenly; at the pace BONUS_PACE it is gone at the string.
export function stageBonus(st) {
  const share = Math.max(0, 1 - st.stageT / T.TPS * T.BONUS_PACE / (st.route || stageRoute(st.stage)));
  return { share, points: Math.round(share * (T.PT_TIME[0] + T.PT_TIME[1] * st.stage) / 10) * 10 };
}
