// The companion: a scarab of gold with a shell of crystal that carries a point of light
// between its horns. It goes through the whole game without taking part in it: it sits on
// the frames of the windows, now here, now there, perches on a panel in a run, and now and
// then flies through the shaft on wings of light. It is only ever seen. Nothing here touches
// the simulation; everything hangs on a frame count (12 a second), so the same frame draws
// the same picture.
import { col, hash2 } from './fb.js';
import { blend, disc } from './ornament.js';

// 15 x 15, seen from above. K k d: the gold, bright to deep. C c m: the shell, light to dark.
// L: where the light lies on it. h: the dark of the head.
const BODY = [
  '....k.....k....',
  '.....k...k.....',
  '......kKk......',
  '.....kKhKk.....',
  '..k.kdKKKdk.k..',
  '...kkKKKKKkk...',
  '....dkKkKkd....',
  'kk.kCCcdcCCk.kk',
  '..kkCLcdcCmkk..',
  '...kCLcdccmk...',
  '...kCccdccmk...',
  '.kkkCccdcmmkkk.',
  'k...kCcdcmk...k',
  '.....kcdmk.....',
  '......kdk......',
];
export const SCARAB = { w: 15, h: 15 };
const INK = Object.fromEntries(Object.entries({ K: '#FFF1C8', k: '#E3C675', d: '#8C7438', h: '#1A140D', C: '#7FD6C9', c: '#3F9C96', m: '#226662', L: '#E6FFFA' }).map(([k, hex]) => [k, col(hex)]));
const LIGHT = col('#ABE3D9'), SHINE = col('#FFFFFF'), CORE = col('#FFF7DE');

// Draws it with its middle at (cx, cy). glint: 0 to 1, where a line of light crosses its
// shell (below 0: none). fly: its wings of light are out. a: how much of it is there (it
// fades in and out when it comes and goes).
export function drawScarab(fb, cx, cy, { glint = -1, fly = false, frame = 0, a = 1, halo = true } = {}) {
  const x0 = Math.round(cx) - 7, y0 = Math.round(cy) - 7;
  if (halo) for (const [r, al] of [[13, 0.05], [9, 0.07], [6, 0.08]]) disc(fb, x0 + 7.5, y0 + 8.5, r, LIGHT, al * a);      // its own light, soft
  if (fly) {                                            // wings of light: a long leaf and a shorter one each side, beating
    const beat = [0, 1, 2, 1][frame % 4];
    for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {
      const u = i / 10, wide = Math.round(4 * Math.sin(Math.PI * (0.15 + 0.85 * u)));
      for (let t = 0; t < wide; t++) {
        blend(fb, x0 + 7 + side * (3 + i), y0 + 6 + Math.round(u * (1 + beat)) + t - beat, INK.L, 0.42 * (1 - u * 0.6) * a);
        blend(fb, x0 + 7 + side * (2 + i), y0 + 10 + Math.round(u * (3 - beat)) + (t >> 1), LIGHT, 0.3 * (1 - u * 0.6) * a);
      }
    }
  }
  for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) { const ch = BODY[j][i]; if (ch !== '.') blend(fb, x0 + i, y0 + j, INK[ch], a); }
  if (glint >= 0) {                                     // a line of light that crosses the shell from the upper left
    const at = Math.round(glint * 12) + 3;
    for (let j = 7; j < 14; j++) { const i = at - (j - 7); if (i >= 0 && i < 15 && 'CcmL'.includes(BODY[j][i])) blend(fb, x0 + i, y0 + j, SHINE, 0.75 * a); }
  }
  const pulse = 0.75 + 0.25 * Math.sin(frame * 0.6);    // the point of light it carries
  disc(fb, x0 + 7.5, y0 + 0.5, 3.2, LIGHT, 0.22 * pulse * a);
  disc(fb, x0 + 7.5, y0 + 0.5, 1.3, CORE, 0.95 * a);
}

// There is one companion, and it is in one place at a time. What it remembers: where it sits
// (key: a name for the place, '' for nowhere), since when, how often it has moved; when it
// last flew through the shaft; where it was last seen (last: { x, y, frame }), so that it
// flies from there to wherever it goes next instead of appearing twice; and how it is leaving.
export function makeCompanion() { return { key: '', since: 0, visits: 0, flight: -1, flights: 0, nextFlight: -1, last: null, from: null, land: 8, gone: null, hold: 0, act: null }; }

const seen = (c, x, y, frame) => { c.last = { x, y, frame }; };
const FLUTTER = 150, GLINT = 66, MOVE = 400;
// It sits on the upper edge of a frame, its feet on the line. box: { x, y, w } of the frame, or
// { spots: [[x, y], ...] } where it may sit; key: a name for the window or panel (a new name:
// it comes flying to a new place). inset: how far from the frame's ends it sits; clear: how
// far it keeps from the frame's middle, which carries an arch and a blossom; drop: from how
// far above it comes when it comes from outside (0: from the side, where something stands
// above the frame). Where it was seen a moment ago, it comes from there: over the frame if it
// was no lower than the frame (anywhere: it may come from anywhere, as in a run, where nothing
// is written below; reach: a further say on whether the way from there is free). Sitting, it has no halo: what is written in the window stays as it is.
// Returns where it sits ({ x, y }), or null.
export function drawPerched(fb, c, key, box, frame, { inset = 22, clear = 26, drop = 22, anywhere = false, reach = null } = {}) {
  const fresh = key !== c.key;
  if (fresh) { c.key = key; c.since = frame; c.visits++; c.gone = null; }
  let t = frame - c.since;
  if (t >= MOVE) { c.since = frame; c.visits++; t = 0; }  // after a while it moves along the same frame
  const mid = box.spots ? 0 : box.x + box.w / 2;
  const spots = box.spots || [box.x + inset, box.x + box.w - inset, box.x + inset + 8, box.x + box.w - inset - 8].filter((x) => Math.abs(x - mid) >= clear).map((x) => [x, box.y]);
  if (!spots.length) return null;
  const [x, top] = spots[(hash2(c.visits, 7) >>> 0) % spots.length], y = top - 8;
  const side = box.spots ? (box.side || -1) : x < mid ? -1 : 1, seed = (hash2(c.visits, 3) >>> 0) % 50;
  if (t === 0) {                                        // where does it come from, and how long is the way
    const l = c.last, near = l && frame - l.frame <= 2 && (anywhere || l.y <= y + 2) && (!reach || reach(l)) && Math.hypot(l.x - x, l.y - y) > 3;
    c.from = near ? { x: l.x, y: l.y } : null;
    c.land = near ? Math.max(8, Math.min(24, Math.round(Math.hypot(l.x - x, l.y - y) / 6))) : 8;
  }
  let at = [x, y];
  if (t < c.land) {
    const u = t / c.land;
    if (c.from) {                                       // from where it was: first to a point beside and above its place, then down onto it
      const px = x + side * 16, py = y - 7, k = 0.65;
      at = u < k ? [c.from.x + (px - c.from.x) * (u / k), c.from.y + (py - c.from.y) * (u / k)] : [px + (x - px) * ((u - k) / (1 - k)), py + (y - py) * ((u - k) / (1 - k))];
      drawScarab(fb, at[0], at[1], { fly: true, frame, halo: false });
    } else {                                            // from outside: from above and beside, fading in
      const v = 1 - u;
      at = [x + side * v * v * 30, y - v * drop];
      drawScarab(fb, at[0], at[1], { fly: true, frame, a: Math.min(1, 0.25 + t / 4), halo: false });
    }
  } else {
    const k = (t + seed) % FLUTTER, g = (t + seed) % GLINT;
    drawScarab(fb, x, y, { fly: k >= FLUTTER - 10, frame, glint: g < 7 ? g / 6 : -1, halo: false });      // now and then it spreads its wings where it sits
  }
  seen(c, at[0], at[1], frame);
  return { x, y };
}

const LEAVE = 12, REST = 180;
// It leaves where it sat. From a panel that closes it flies off, and does not come back
// through the shaft at once.
export function leave(c, frame) {
  if (!c.key) return;
  const panel = c.key.startsWith('card ');
  c.key = '';
  // From a window that closes into its run it is simply gone with the window: the run goes on
  // from the very picture it was paused in.
  if (!panel) return;
  c.gone = c.last && frame - c.last.frame <= 2 ? { x: c.last.x, y: c.last.y, at: frame } : null;
  c.hold = frame + REST;
}
// Draws it flying off, if it is. Returns whether it was drawn.
export function drawLeaving(fb, c, frame) {
  const g = c.gone;
  if (!g || frame - g.at >= LEAVE) { c.gone = null; return false; }
  const u = (frame - g.at) / LEAVE, side = g.x < fb.w / 2 ? -1 : 1, x = g.x + side * u * u * 40, y = g.y - u * 26;
  drawScarab(fb, x, y, { fly: true, frame, a: 1 - u * u, halo: false });
  seen(c, x, y, frame);
  return true;
}
// It sits somewhere now: a flight through the shaft that was on its way is over (it has flown
// to its place instead), and the next one waits a while.
export function settle(c, runFrame, frame) {
  if (runFrame - c.flight < FLIGHT) c.flight = runFrame - FLIGHT;
  c.hold = frame + REST;
}

const FLIGHT = 96, GAP = [540, 900];                    // frames: a flight of 8 s, 45 to 75 s apart
// Now and then it flies through the shaft: from one side to the other on a gentle wave,
// between top and bottom (the display at the top and the fog below stay clear). runFrame:
// the frames this run has lasted. Never while it sits somewhere or is just leaving. Returns
// whether it was drawn.
export function drawFlyBy(fb, c, runFrame, frame, top = 34, bottom = fb.h - 60) {
  if (c.nextFlight < 0 || runFrame < c.flight) {        // a new run: the first visit comes after a little while
    c.flights = 0; c.flight = -FLIGHT; c.nextFlight = 180 + (hash2(runFrame + 1, 5) >>> 0) % 240;
  }
  if (c.key || c.gone) return false;                    // it is one, and it is elsewhere
  if (runFrame >= c.nextFlight && frame < c.hold) c.nextFlight = runFrame + 1;      // it has just been seen: a little later
  if (runFrame >= c.nextFlight) {
    c.flight = runFrame; c.flights++;
    c.nextFlight = runFrame + FLIGHT + GAP[0] + (hash2(c.flights, 11) >>> 0) % (GAP[1] - GAP[0]);
  }
  const t = runFrame - c.flight;
  if (t < 0 || t >= FLIGHT) return false;
  const u = t / (FLIGHT - 1), right = (hash2(c.flights, 13) >>> 0) % 2 === 0, base = top + 20 + (hash2(c.flights, 17) >>> 0) % Math.max(1, bottom - top - 40);
  const x = right ? -12 + u * (fb.w + 24) : fb.w + 12 - u * (fb.w + 24);
  const y = Math.max(top, Math.min(bottom, base + 14 * Math.sin(u * Math.PI * 3) - 24 * Math.sin(u * Math.PI)));
  drawScarab(fb, x, y, { fly: true, frame, glint: t % 40 < 7 ? (t % 40) / 6 : -1 });
  seen(c, x, y, frame);
  return true;
}

// Someone else has drawn it (the intro carries the seeker with it): it was seen there.
export function sighted(c, x, y, frame) { c.key = ''; c.gone = null; seen(c, x, y, frame); }

const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
// It flies to a point and hovers there: over the place where the seeker fell. key: a name for
// the place. From where it was seen a moment ago, otherwise from the nearer side of the picture.
export function drawHover(fb, c, key, x, y, frame) {
  if (key !== c.key) {
    const l = c.last, near = l && frame - l.frame <= 2;
    c.key = key; c.since = frame; c.gone = null; c.act = null;
    c.from = near ? { x: l.x, y: l.y } : { x: x < fb.w / 2 ? -12 : fb.w + 12, y: y - 40 };
    c.land = Math.max(8, Math.min(26, Math.round(Math.hypot(c.from.x - x, c.from.y - y) / 6)));
  }
  const t = frame - c.since, u = ease(t / c.land), bob = t >= c.land ? Math.sin((t - c.land) * 0.5) * 1.5 : 0;
  const ax = c.from.x + (x - c.from.x) * u, ay = c.from.y + (y - c.from.y) * u - 10 * Math.sin(u * Math.PI) + bob;
  drawScarab(fb, ax, ay, { fly: true, frame, glint: t % 36 < 7 ? (t % 36) / 6 : -1 });
  seen(c, ax, ay, frame);
  return { x: ax, y: ay };
}

// It leads and it greets. lead: a string has let the seeker go, and it flies ahead of him up
// into the new stage, a trail of sparks behind it. circle: he has passed his best height, and
// it circles him once and a half. Each takes it from wherever it sits.
export const LEAD = 14, CIRCLE = 20;
export function lead(c, frame, x, y) { c.key = ''; c.gone = null; c.act = { kind: 'lead', at: frame, x, y }; }
export function circle(c, frame) { c.key = ''; c.gone = null; c.act = { kind: 'circle', at: frame }; }
// Draws what it is doing, around the seeker at (hx, hy) of the picture. Returns whether it is doing anything.
export function drawAct(fb, c, frame, hx, hy) {
  const a = c.act;
  if (!a) return false;
  const t = frame - a.at, n = a.kind === 'lead' ? LEAD : CIRCLE;
  if (t < 0 || t >= n) { c.act = null; return false; }
  const u = t / n;
  let x, y;
  if (a.kind === 'lead') {                              // up and away, faster and faster, on a small wave
    x = a.x + Math.sin(u * Math.PI * 3) * 7; y = a.y - 14 - u * u * (a.y + 30);
    for (let q = 1; q <= 6; q++) { const sy = y + 6 + q * 4 * (0.5 + u); if (sy < fb.h) blend(fb, x + Math.sin(q * 1.9 + frame) * 2, sy, q % 2 ? LIGHT : CORE, 0.8 - q * 0.11); }
  } else {                                              // around him, coming in and going out a little above him
    const an = -Math.PI / 2 + u * Math.PI * 3, r = 17 * Math.sin(Math.min(1, u * 4) * Math.PI / 2);
    x = hx + Math.cos(an) * r; y = hy - 4 + Math.sin(an) * r * 0.55;
    for (let q = 1; q <= 4; q++) { const b = an - q * 0.28; blend(fb, hx + Math.cos(b) * r, hy - 4 + Math.sin(b) * r * 0.55, q % 2 ? CORE : LIGHT, 0.7 - q * 0.14); }
  }
  drawScarab(fb, x, y, { fly: true, frame, a: a.kind === 'lead' ? Math.min(1, (1 - u) * 4) : 1 });
  seen(c, x, y, frame);
  return true;
}
