// The creatures of the shaft: where each is at a time of the world clock, what of it the
// seeker touches, and how those that answer to him change. What a touch does is the
// simulation's business (sim.js); where they are put is the generator's (gen.js). This file
// decides runs: sine, cosine and length come from trig.js, never from Math.
//
// A creature is a plain object in st.enemies: { id, kind, y, phase } for those that cross the
// shaft from wall to wall, { id, kind, x, y, ... } for those that keep to a place. y is the
// height of its place: what is near, what is passed and what is cleared away hang on it.
import { sin, cos, hypot } from './trig.js';
import { T } from './tuning.js';
import { poseAt, blockById } from './sim.js';

const TAU = 2 * Math.PI;
const frac = (v) => v - Math.floor(v);
const wallX = (side) => (side ? T.VIEW_W - T.WALL : T.WALL);

// Back and forth between the walls, at a time of its own clock.
function across(s, phase, clock) {
  const lo = T.WALL + T.ENEMY_MARGIN, span = T.VIEW_W - 2 * lo, u = clock * s.speed / span + phase, f = u - 2 * Math.floor(u / 2);      // 0 to 2: there and back
  return { x: lo + span * (f < 1 ? f : 2 - f), right: f < 1 };
}

// Where it is. right: it is going to the right (the picture turns it that way). st: the run,
// for those that hang on a rock; without it they are where they were put.
export function creatureAt(e, clock, st = null) {
  const s = T.CREATURES[e.kind];
  if (e.kind === 'hawk') {                              // it hangs on its height and drifts; warned, it stops, dives and climbs back
    if (e.t0 < 0) return { ...across(s, e.phase, clock - e.off), y: e.y, warn: false, dive: false };
    const p = across(s, e.phase, e.t0 - e.off), dt = clock - e.t0, fall = s.drop / s.fall;
    if (dt < s.warn * T.BEAT) return { ...p, y: e.y, warn: true, dive: false };
    if (dt < s.warn * T.BEAT + fall) return { ...p, y: e.y + (dt - s.warn * T.BEAT) * s.fall, warn: false, dive: true };
    return { ...p, y: e.y + s.drop * Math.max(0, 1 - (dt - s.warn * T.BEAT - fall) / (s.rise * T.BEAT)), warn: false, dive: false };
  }
  if (e.kind === 'wyrm') {                              // out of one wall, through the shaft, into the other, and back; its links trail behind its head
    const span = T.VIEW_W + 2 * s.reach, u = clock * s.speed / span + e.phase, f = u - 2 * Math.floor(u / 2), right = f < 1, hx = -s.reach + span * (right ? f : 2 - f), d = right ? -1 : 1;
    const wave = (i) => s.wave * sin(clock * s.wind - i * 0.75), parts = [[hx, e.y + wave(-0.6), s.r]];
    for (let i = 0; i < s.links; i++) parts.push([hx + d * (9 + i * 5.2), e.y + wave(i), s.r - i * 0.36]);
    return { x: hx, y: parts[0][1], right, parts };
  }
  if (s.cross) { const p = across(s, e.phase, clock); return { x: p.x, y: e.y + s.wave * sin(TAU * (clock / (s.beats * T.BEAT) + e.phase)), right: p.right }; }
  if (e.kind === 'jelly') return { x: e.x, y: e.y + s.rise * sin(TAU * (clock / (s.beats * T.BEAT) + e.phase)), right: true };      // it rises and sinks at its place
  if (e.kind === 'spider') {                            // it swings on its thread below the middle of its rock
    const a = s.swing * sin(TAU * (clock / (s.beats * T.BEAT) + e.phase));
    return { x: e.ax + sin(a) * e.len, y: e.ay + cos(a) * e.len, right: true, a };
  }
  if (e.kind === 'newt') {                              // around its rock, turning with it
    const b = st && blockById(st, e.block);
    if (!b) return { x: e.x, y: e.y, right: true, a: 0 };
    const p = poseAt(b, clock), u = frac(clock / (s.beats * T.BEAT) + e.phase) * 4, side = Math.floor(u), along = (u - side) * 2 - 1, hw = p.hw + s.off, hh = p.hh + s.off;
    const [lx, ly] = [[along * p.hw, -hh], [hw, along * p.hh], [-along * p.hw, hh], [-hw, -along * p.hh]][side], c = cos(p.a), n = sin(p.a);
    return { x: p.x + lx * c - ly * n, y: p.y + lx * n + ly * c, right: true, a: p.a + side * Math.PI / 2 };
  }
  if (e.kind === 'crab') return { x: wallX(e.side), y: e.y, right: !e.side, snap: frac(clock / (s.beats * T.BEAT) + e.phase) < s.hold / s.beats };
  if (e.kind === 'owl') {                               // on its perch; woken, it waits a beat and glides to the other wall
    if (e.t0 < 0) return { x: e.x, y: e.y, right: !e.side, warn: false, fly: false };
    const dt = clock - e.t0 - s.warn * T.BEAT;
    if (dt < 0) return { x: e.x, y: e.y, right: !e.side, warn: true, fly: false };
    const u = Math.min(1, dt * s.speed / e.dist);
    return { x: e.x + (e.tx - e.x) * u, y: e.y + (e.ty - e.y) * u, right: e.tx > e.x, warn: false, fly: true };
  }
  if (e.kind === 'void') return { x: e.cx, y: e.cy, right: true };
  if (e.kind === 'observer') {                          // its beam comes and goes on the beat
    const u = frac(clock / (s.beats * T.BEAT) + e.phase) * s.beats;
    return { x: e.x, y: e.y, right: !e.side, beam: u < s.dark ? 'off' : u < s.dark + s.warn ? 'warn' : 'on' };
  }
  if (e.kind === 'opi') return { x: wallX(e.side), y: e.y, right: !e.side, inhale: frac(clock / (s.beats * T.BEAT) + e.phase) >= 0.5 };
  return { x: e.x, y: e.y, right: true };
}

// What has come out of the fog, at a time of the world clock, with the line of the flood at
// floodY: the circles of its body ([x, y, r]), how far through its turn it is (u), and whether
// that is over. l: { kind, x, t0, dir }. The picture reads pose and len.
export function lurkAt(l, clock, floodY) {
  const s = T.CREATURES[l.kind], u = (clock - l.t0) / (s.beats * T.BEAT), t = clock / T.TPS, parts = [];
  if (l.kind === 'squid') {                             // it lurks, leaps, hangs, and sinks back under its canopy
    const pose = u < 0.1 ? 'idle' : u < 0.2 ? 'jump' : u < 0.4 ? 'air' : 'fall', v = (u - 0.4) / 0.6;
    const h = u < 0.1 ? 2 : u < 0.2 ? 2 + (u - 0.1) * 10 * 30 : u < 0.4 ? 32 + (s.high - 32) * sin((u - 0.2) * 5 * Math.PI / 2) : s.high * Math.max(0, 1 - v * v);
    parts.push([l.x, floodY - h - 4, s.r]);
    return { parts, u, done: u >= 1, pose, h };
  }
  if (l.kind === 'tentacle') {                          // it rises, sways and sinks: a thick foot, a thin tip that curls
    const len = s.high * Math.max(0, Math.min(1, u * 8, (1 - u) * 8)), n = s.links, sway = sin(t * 1.3), curl = 0.5 + 0.5 * sin(t * 0.9 + 1), ds = len * 1.25 / n, side = sway >= 0 ? 1 : -1;
    let cx = l.x, cy = floodY;
    for (let i = 0; i < n; i++) {
      const w = i / (n - 1), tip = Math.max(0, w - 0.55) / 0.45, a = 0.3 * sway * w + 0.12 * sin(w * 5 + t * 0.7) + side * tip * tip * (1.6 + 2.6 * curl);
      parts.push([cx, cy, 4.6 - 3.6 * w]);
      cx += sin(a) * ds; cy -= cos(a) * ds;
    }
    return { parts, u, done: u >= 1, len, side };
  }
  // an eel: its head leads its body along an arc out of the fog and back into it
  const head = u * (1 + s.links * 0.036), at = (v) => [l.x + l.dir * s.span * (v - 0.5), floodY - s.high * 4 * v * (1 - v)];
  for (let k = 0; k < s.links; k++) { const v = head - k * 0.036; if (v >= 0 && v <= 1) { const [x, y] = at(v); parts.push([x, y, 3.3 - k * 0.12, k]); } }
  return { parts, u, done: u >= 1, from: at(0)[0], to: at(1)[0], head };
}

// What of a creature at p the seeker at (x, y) touches: 'body' (that costs a heart), 'bell'
// (that throws him back), 'wisp' (that takes his chain), 'claw' (a heart, once a flight, and
// off sideways), or null. A moth cannot be touched.
export function touching(e, p, x, y) {
  const s = T.CREATURES[e.kind], dx = x - p.x, dy = y - p.y, within = (ox, oy, r) => (dx - ox) * (dx - ox) + (dy - oy) * (dy - oy) <= r * r;
  if (e.kind === 'moth' || e.kind === 'opi') return null;
  if (e.kind === 'wyrm') return p.parts.some(([px, py, r]) => px > T.WALL && px < T.VIEW_W - T.WALL && (x - px) * (x - px) + (y - py) * (y - py) <= (T.R + r * 0.8) * (T.R + r * 0.8)) ? 'body' : null;      // every link of it, where it is in the shaft
  if (e.kind === 'observer') {
    if (within(0, 0, T.R + s.r)) return 'body';
    return p.beam === 'on' && Math.abs(dy) <= T.R + 1 && (e.side ? dx <= 0 : dx >= 0) ? 'beam' : null;      // from its eye to the other wall
  }
  if (e.kind === 'wisp') return within(0, 0, T.R + s.r) ? 'wisp' : null;
  if (e.kind === 'jelly') {
    const [half, from, to] = s.threads;                 // its threads hang below its bell
    if (dy < from - 1 && within(0, 0, T.R + s.r)) return 'bell';
    return Math.abs(dx) <= half + T.R - 1.5 && dy >= from - 1 && dy <= to + T.R - 1.5 ? 'body' : null;
  }
  if (e.kind === 'crab') {                              // it reaches into the shaft from its wall, further while it snaps
    const d = s.d + (p.snap ? s.snap : 0), x0 = e.side ? p.x - d : p.x, x1 = x0 + d, y0 = p.y - s.h / 2, y1 = p.y + s.h / 2;
    const ex = x - Math.max(x0, Math.min(x1, x)), ey = y - Math.max(y0, Math.min(y1, y));
    return ex * ex + ey * ey <= T.R * T.R ? 'claw' : null;
  }
  if (s.flock) return s.flock.some(([ox, oy]) => within(p.right ? ox : -ox, oy, T.R + s.r)) ? 'body' : null;      // every one of them hits, between them there is room
  return within(0, 0, T.R + s.r) ? 'body' : null;
}

// Those that answer to the seeker: an owl wakes when he lands near it, a hawk dives when he is
// in its line, a void eye follows him while he stands. Called once a tick, before anything is
// touched. Pushes 'wake' when one of them begins.
export function tend(st, e, ev) {
  const s = T.CREATURES[e.kind], k = st.seeker, clock = st.clock;
  if (e.kind === 'owl') {
    if (e.t0 >= 0) {                                    // on its way: it sits on the other wall once it is there
      if (clock - e.t0 >= s.warn * T.BEAT + e.dist / s.speed) { e.x = e.tx; e.y = e.ty; e.side = 1 - e.side; e.t0 = -1; }
      return;
    }
    if (st.mode !== 'ride') { e.seen = 0; return; }     // every landing near it wakes it anew
    if (k.block === e.seen || Math.abs(k.y - e.y) > s.near) return;
    e.seen = k.block; e.t0 = clock;
    // through the place where he stands, to the other wall; never steeper than its reach
    const tx = wallX(1 - e.side) + (e.side ? s.perch : -s.perch), dx = k.x - e.x, run = (Math.abs(dx) < 12 ? 12 : Math.abs(dx)) * (tx > e.x ? 1 : -1);
    const ty = e.y + Math.max(-s.range, Math.min(s.range, (k.y - e.y) / run * (tx - e.x)));
    e.tx = tx; e.ty = ty; e.dist = hypot(tx - e.x, ty - e.y);
    ev.push({ type: 'wake', kind: 'owl', x: e.x, y: e.y });
  } else if (e.kind === 'hawk') {
    if (e.t0 >= 0) {
      const whole = s.warn * T.BEAT + s.drop / s.fall + s.rise * T.BEAT;
      if (clock - e.t0 >= whole) { e.off += whole; e.t0 = -1; }      // back on its height: it drifts on from where it stopped
      return;
    }
    if (st.mode !== 'ride' && st.mode !== 'fly') return;
    const p = across(s, e.phase, clock - e.off);
    if (Math.abs(k.x - p.x) > s.column || k.y <= e.y || k.y - e.y > s.below) return;
    e.t0 = clock;
    ev.push({ type: 'wake', kind: 'hawk', x: p.x, y: e.y });
  } else if (e.kind === 'wyrm') {                       // its breath: every few beats, on the rock in front of its head
    const turn = Math.floor(clock / (s.puff * T.BEAT) + e.phase);
    if (e.puff === undefined) e.puff = turn;
    if (turn === e.puff) return;
    e.puff = turn;
    const p = creatureAt(e, clock), ax = p.x + (p.right ? s.ahead : -s.ahead);
    if (p.x < T.WALL + 10 || p.x > T.VIEW_W - T.WALL - 10) return;      // inside a wall it breathes on nothing
    let best = null, least = s.breath;
    for (const b of st.blocks) { if (b.kind !== 'rock' && b.kind !== 'plate') continue; const d = hypot(b.x - ax, b.y - p.y); if (d < least) { least = d; best = b; } }
    if (!best) return;
    best.iced = clock + s.frost * T.BEAT;
    ev.push({ type: 'frost', x: best.x, y: best.y, block: best.id });
  } else if (e.kind === 'observer') {                   // nothing to decide: it only says when its beam comes
    const beam = creatureAt(e, clock).beam;
    if (beam === e.s) return;
    e.s = beam;
    if (beam !== 'off' && Math.abs(k.y - e.y) < T.NEAR_SOUND) ev.push({ type: 'beam', state: beam, x: e.x, y: e.y });
  } else if (e.kind === 'void') {
    const dt = clock - (e.c ?? clock); e.c = clock;
    let tx = e.cx, ty = e.cy;                           // while he flies it stays where it is
    if (Math.abs(k.y - e.y) > s.far) { tx = e.x; ty = e.y; }      // he is gone: back to its place
    else if (st.mode === 'ride') { tx = k.x; ty = k.y; }          // he stands: towards him
    const d = hypot(tx - e.cx, ty - e.cy), step = Math.min(d, s.speed * dt);
    if (d > 0) { e.cx += (tx - e.cx) / d * step; e.cy += (ty - e.cy) / d * step; }
    const out = hypot(e.cx - e.x, e.cy - e.y);          // never further from its place than its leash
    if (out > s.leash) { e.cx = e.x + (e.cx - e.x) / out * s.leash; e.cy = e.y + (e.cy - e.y) / out * s.leash; }
  }
}
