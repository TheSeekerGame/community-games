// Effects: particles, picture shake, flashes, panels. Driven by the events of the
// simulation and never changing the run. It has its own random numbers, so the state of a
// run stays exactly repeatable.
import { T } from '../tuning.js';
import { col, hash2, rect, pset, veil } from './fb.js';
import { makeRng, rand, range } from '../rng.js';
import { ICE, hexMix } from '../stages.js';
import { poseAt, blockById } from '../sim.js';
import { veilTones, powerTones, BOMB } from './world.js';
import { SIGNS } from './hud.js';
import { POWER_NAMES } from '../codex.js';

// What each power-up does, in one short line for its panel.
const EFFECTS = {
  shell: 'Blocks the next hit', attune: 'Light counts double', still: 'Slows time and flood',
  visor: 'Shows your path', surge: 'Hurls you upward', heart: 'One more heart',
};

export function createFx() {
  // rings: impacts that widen. nudge: the block that gives way just now. multT: how long the
  // multiplier in the display stays lit after it has reached a level.
  return { parts: [], rings: [], nudge: null, shake: 0, flash: 0, multT: 0, card: null, cardT: 0, rng: makeRng(48) };
}

// A panel below the display for 3 beats: a sign (or null), a title, and one line below it.
export function showCard(fx, sign, title, text) {
  fx.card = { sign, title, text };
  fx.cardT = T.CARD_TICKS;
}

// glow: it lights what is around it (light.js).
function part(fx, x, y, vx, vy, life, c, grav, size, glow = false) {
  const p = { x, y, vx, vy, life: Math.round(life), c, grav, size };
  if (glow) p.glow = true;
  fx.parts.push(p);
}

// n particles flying apart from one point.
function burst(fx, n, x, y, speed, life, colors, grav = false) {
  for (let i = 0; i < n; i++) {
    const a = range(fx.rng, 0, Math.PI * 2), v = range(fx.rng, speed * 0.3, speed);
    part(fx, x, y, Math.cos(a) * v, Math.sin(a) * v, range(fx.rng, life * 0.5, life), colors[Math.floor(rand(fx.rng) * colors.length)], grav, 1);
  }
}

// A ring that widens from r0 to r1 px in so many ticks and thins out. flat: its height as a
// share of its width (1: a circle).
function ring(fx, x, y, r0, r1, c, ticks = T.RING_TICKS, flat = 1) {
  fx.rings.push({ x, y, r0, r1, t: 0, c, ticks, flat });
}

// The block with this id gives way by px pixels in the direction (dx, dy) and springs back.
function nudge(fx, id, dx, dy, px) {
  const d = Math.hypot(dx, dy);
  if (d > 0) fx.nudge = { id, x: dx / d * px, y: dy / d * px, t: T.NUDGE_TICKS };
}

// Where the block that gives way is drawn just now: { id, x, y } in whole pixels, or null.
export function nudgeOf(fx) {
  const n = fx.nudge;
  if (!n) return null;
  const x = Math.round(n.x * n.t / T.NUDGE_TICKS) + 0, y = Math.round(n.y * n.t / T.NUDGE_TICKS) + 0;      // + 0: never a negative zero
  return x || y ? { id: n.id, x, y } : null;
}

// Chunks of 2 to 3 px in the colours of what broke, falling.
function shards(fx, e, pal) {
  const tones = e.kind === 'ice' ? ICE : e.kind === 'bomb' ? [BOMB.deep, BOMB.body, BOMB.rim] : pal.rock, n = 12, h = Math.min(e.h, 30);
  for (let i = 0; i < n; i++) {
    part(fx, e.x + range(fx.rng, -e.w / 2, e.w / 2), e.y + range(fx.rng, -h / 2, h / 2),
      range(fx.rng, -1, 1), range(fx.rng, -1.6, 0.4), range(fx.rng, 30, 60), tones[i % 3], true, 2 + i % 2);
  }
}

// The time a stage took, as m:ss.
export function clock(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function fxEvents(fx, events, st, pal, settings) {
  for (const e of events) {
    if (e.type === 'land') {
      // more sparks the higher the multiplier; a new block rings, a clean landing wider and paler
      const m = st.mult || 1, b = blockById(st, e.block);
      burst(fx, 4 + (e.fresh ? 2 * (m - 1) : 0), e.x, e.y, 0.8, 16, ['#D6EDF5', pal.rock[2]]);
      if (e.fresh) ring(fx, e.x, e.y, 2, e.clean ? 10 : 7, e.clean ? '#ABE3D9' : pal.rock[2]);
      if (e.clean) burst(fx, 6, e.x, e.y, 1.3, 14, ['#F0F2E8', '#ABE3D9']);      // a clean landing: a wreath of pale sparks
      if (b) { const p = poseAt(b, st.clock); nudge(fx, b.id, p.x - e.x, p.y - e.y, 2); }      // the block gives way under him
    } else if (e.type === 'launch') {
      burst(fx, e.wound ? 7 : 3, e.x, e.y, e.wound ? 0.9 : 0.5, 20, [pal.rock[0], pal.rock[1]], true);
      if (e.block) nudge(fx, e.block, -e.nx, -e.ny, e.wound ? 2 : 1);              // and kicks back as he leaves
      if (e.wound && settings.shake) fx.shake = Math.max(fx.shake, T.ANIM);          // a wound launch jolts the picture for a frame
    } else if (e.type === 'mult') {
      ring(fx, e.x, e.y, 4, 18, '#ABE3D9');
      burst(fx, 6 + 2 * e.mult, e.x, e.y, 1.6, 22, ['#ABE3D9', '#F0F2E8']);
      fx.multT = T.BEAT;
    }
    else if (e.type === 'mote') burst(fx, 2, e.x, e.y, 0.6, 12, ['#D6EDF5', pal.glow]);
    else if (e.type === 'bounce' && e.kind === 'jelly') { burst(fx, 6, e.x, e.y, 1.1, 18, ['#FFF1C8', '#D4E0E3']); ring(fx, e.x, e.y, 3, 16, '#FFF1C8'); }      // the bell of a jelly: pale light
    else if (e.type === 'bounce' || e.type === 'kick') burst(fx, 4, e.x, e.y, 1, 14, ['#8C9245', '#D6EDF5']);
    else if (e.type === 'chill') { burst(fx, 12, e.x, e.y, 1.5, 26, ['#D6EDF5', '#91CBDE', '#F5FAFD']); ring(fx, e.x, e.y, 3, 22, '#D6EDF5'); }      // a wisp breaks, and the chain with it
    else if (e.type === 'eaten') burst(fx, 4, e.x, e.y, 0.7, 16, ['#F2D98A', '#FFF1C8']);      // a moth has eaten a light
    else if (e.type === 'wake') ring(fx, e.x, e.y, 4, 20, '#FF5A3C');                           // an owl or a hawk has seen him
    else if (e.type === 'frost') { burst(fx, 10, e.x, e.y, 1.3, 24, ['#D6EDF5', '#91CBDE', '#F5FAFD']); ring(fx, e.x, e.y, 4, 22, '#D6EDF5'); }      // the breath of a wyrm lies on a rock
    else if (e.type === 'slip') burst(fx, 6, e.x, e.y, 1, 16, ['#D6EDF5', '#F5FAFD']);          // he slips off the rime
    else if (e.type === 'lurk') { burst(fx, 10, e.x, e.y, 1.4, 24, ['#654170', '#9A7AAC', '#1B1424']); ring(fx, e.x, e.y, 4, 24, '#9A7AAC'); }      // something breaks the fog
    else if (e.type === 'wind') burst(fx, 2 + Math.min(3, e.n), e.x, e.y, 0.9, 12, ['#ABE3D9', pal.rock[2]]);
    else if (e.type === 'crack') burst(fx, 4, e.x, e.y, 0.6, 20, ICE, true);
    else if (e.type === 'fuse') for (let i = 0; i < 6; i++) part(fx, e.x + range(fx.rng, -3, 3), e.y + range(fx.rng, -3, 3), range(fx.rng, -0.6, 0.6), range(fx.rng, -1, -0.2), range(fx.rng, 10, 18), i % 2 ? BOMB.spark : BOMB.hot, false, 1, true);
    else if (e.type === 'tick') part(fx, e.x + range(fx.rng, -5, 5), e.y - 8, range(fx.rng, -0.2, 0.2), range(fx.rng, -0.9, -0.4), 14, e.left < 4 ? BOMB.hot : BOMB.spark, false, 1, true);
    else if (e.type === 'blast') {
      // a ring of fire and one of light, embers flying apart, and the dark chunks of the rock
      ring(fx, e.x, e.y, 4, 30, BOMB.spark, 16);
      ring(fx, e.x, e.y, 2, 18, '#FFE6B8', 10);
      for (let i = 0; i < 26; i++) {
        const a = range(fx.rng, 0, Math.PI * 2), v = range(fx.rng, 0.8, 2.4);
        part(fx, e.x, e.y, Math.cos(a) * v, Math.sin(a) * v - 0.4, range(fx.rng, 18, 40), [BOMB.hot, BOMB.spark, BOMB.halo][i % 3], true, 1, true);
      }
      shards(fx, { ...e, kind: 'bomb' }, pal);
      if (settings.shake) fx.shake = Math.max(fx.shake, 3 * T.ANIM);
    }
    else if (e.type === 'shatter' && e.kind === 'ceiling') {
      // the veil above the string comes apart: wisps of it drift off to the sides and thin out
      const tones = veilTones(pal, st.stage - 1);
      for (let i = 0; i < 40; i++) part(fx, range(fx.rng, T.WALL, T.VIEW_W - T.WALL), e.y - range(fx.rng, -6, 46), range(fx.rng, -1.3, 1.3), range(fx.rng, -0.5, 0.2), range(fx.rng, 24, 56), tones[i % 3], false, 2 + i % 2);
    } else if (e.type === 'shatter') shards(fx, e, pal);
    else if (e.type === 'shell') burst(fx, 10, e.x, e.y, 1.4, 20, ['#D6EDF5', '#91CBDE']);
    else if (e.type === 'geyser') {
      for (let i = 0; i < 16; i++) part(fx, e.x + range(fx.rng, -6, 6), e.y + 6, range(fx.rng, -0.3, 0.3), range(fx.rng, -3.2, -1.2), 40, i % 3 ? '#010202' : '#8A919E', true, 2);
    } else if (e.type === 'hurt') {
      if (settings.shake) fx.shake = 3 * T.ANIM;
      fx.flash = T.ANIM;
    } else if (e.type === 'powerup') {
      burst(fx, 10, e.x, e.y, 1.2, 18, ['#F5FAFD', powerTones(e.kind)[2]]);      // its flame flies apart
      showCard(fx, SIGNS[e.kind], POWER_NAMES[e.kind], e.points ? `+${e.points}` : EFFECTS[e.kind]);
    } else if (e.type === 'stage') {
      // the tally of the stage just finished, under the name of the new one
      showCard(fx, null, `STAGE ${e.stage}`, `${clock(e.seconds)}  +${e.bonus}${e.unhurt ? `  UNHURT +${e.unhurt}` : ''}`);
      if (settings.shake) fx.shake = 4 * T.ANIM;
      if ((e.stage - 1) % 4 === 0) fx.flash = T.ANIM;       // a new cycle begins in the Deep
      // the string has let go: a flat double ring widens across the shaft, and sparks in the
      // light of the new stage sink through the broken ceiling
      const g = st.gates.find((q) => q.stage === e.stage - 1), x = st.seeker.x, y = g ? g.y : st.seeker.y;
      const long = Math.round(1.2 * T.BEAT), sky = pal.sky || '#F0F2E8';
      ring(fx, x, y, 8, 152, '#F5FAFD', long, 0.45);
      ring(fx, x, y, 6.4, 121.6, hexMix(sky, '#F0F2E8', 0.3), long, 0.45);
      for (let i = 0; i < 46; i++) part(fx, range(fx.rng, T.WALL, T.VIEW_W - T.WALL), y - T.CEIL_GAP - range(fx.rng, 0, 60), range(fx.rng, -0.4, 0.4), range(fx.rng, 0.3, 1.2), range(fx.rng, 50, 120), i % 3 ? sky : '#F0F2E8', false, 1, true);
    }
  }
}

// Once per simulation tick.
export function fxTick(fx, st) {
  let dead = false;
  for (const p of fx.parts) {
    if (p.grav) p.vy += T.GRAV;
    p.x += p.vx; p.y += p.vy;
    if (--p.life <= 0) dead = true;
  }
  if (dead) fx.parts = fx.parts.filter((p) => p.life > 0);
  if (fx.rings.length) { for (const r of fx.rings) r.t++; fx.rings = fx.rings.filter((r) => r.t < r.ticks); }
  if (fx.nudge && --fx.nudge.t <= 0) fx.nudge = null;
  if (fx.multT > 0) fx.multT--;
  if (fx.shake > 0) fx.shake--;
  if (fx.flash > 0) fx.flash--;
  if (fx.cardT > 0) fx.cardT--;
  const flying = st.mode === 'fly' || st.mode === 'cata' || st.mode === 'surge';
  if (flying && st.tick % 2 === 0) part(fx, st.seeker.x, st.seeker.y, 0, 0, 14, st.mode === 'surge' ? '#FFD08A' : st.tick % 4 ? '#F2D98A' : '#FFF1C8', false, 1, true);      // a trail of light
}

// Vertical offset of the picture, at most T.SHAKE_MAX px, changing once per animation frame.
export function shakeY(fx, tick) {
  if (fx.shake <= 0) return 0;
  const amp = Math.min(T.SHAKE_MAX, Math.ceil(fx.shake / T.ANIM));
  return hash2(Math.floor(tick / T.ANIM), 99) % (2 * amp + 1) - amp;
}

export function drawFx(fb, fx, top) {
  for (const r of fx.rings) {
    const u = r.t / r.ticks, rad = r.r0 + (r.r1 - r.r0) * u, n = Math.max(8, Math.round(rad * 4)), c = col(r.c);
    for (let i = 0; i < n; i++) {
      if (u > 0.5 && i % 2) continue;                       // it thins out as it widens
      if (r.flat < 1 && u > 0.75 && i % 4) continue;        // and the wide ring of a string once more
      const a = i * Math.PI * 2 / n;
      pset(fb, Math.round(r.x + Math.cos(a) * rad), Math.round(r.y + Math.sin(a) * rad * r.flat) - top, c);
    }
  }
  for (const p of fx.parts) rect(fb, Math.floor(p.x), Math.floor(p.y) - top, p.size, p.size, col(p.c));
}

// One bright frame over the whole picture; soft = the setting that tones flashes down.
export function drawFlash(fb, fx, soft) {
  if (fx.flash > 0) veil(fb, 0, 0, fb.w, fb.h, col('#F5FAFD'), soft ? 0.25 : 0.85);
}
