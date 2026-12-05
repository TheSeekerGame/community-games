import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, poseAt } from '../src/sim.js';
import { creatureAt, touching, tend } from '../src/creatures.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const C = T.CREATURES, LEFT = T.WALL, RIGHT = T.VIEW_W - T.WALL;
// A run with nothing in it but the start block, which does not turn; nothing more is generated.
function bare(spin = false) {
  const st = createRun(1, { mercy: false, flood: false });
  st.blocks.length = 1; st.motes = []; st.gates = []; st.powerups = []; st.enemies = []; st.hazards = [];
  st.nextId = 2; st.gen.y = -Infinity; if (!spin) st.blocks[0].beats = 0;
  return st;
}
const run = (st, n) => { const all = []; for (let i = 0; i < n; i++) all.push(...step(st, null)); return all; };
function aloft(st, x, y, vx = 0, vy = 0) { st.mode = 'fly'; Object.assign(st.seeker, { x, y, vx, vy, straight: 0, block: 0, from: 0, clear: true, stung: false }); return st; }
const put = (st, e) => { st.enemies.push({ id: 800, ...e }); return st.enemies.at(-1); };
const hurtIn = (st, n) => { for (let i = 0; i < n; i++) { const h = step(st, null).find((e) => e.type === 'hurt'); if (h) return h; } return null; };

test('the six that lurk: each has its biome and its first stage, and all cost a heart', () => {
  assert.deepEqual(Object.keys(C).filter((k) => C[k].lurk || k === 'hawk').slice(0, 6), ['spider', 'newt', 'crab', 'owl', 'hawk', 'void']);
  assert.deepEqual(['spider', 'newt', 'crab', 'owl', 'hawk', 'void'].map((k) => [C[k].biome, C[k].from, C[k].hurts]), [[2, 3, true], [0, 9, true], [2, 7, true], [0, 5, true], [3, 4, true], [0, 9, true]]);
});

test('a spider swings on its thread below the middle of its rock; only the spider hits, not the thread', () => {
  const e = { id: 1, kind: 'spider', ax: 60, ay: -200, len: 40, phase: 0, x: 60, y: -160 }, turn = C.spider.beats * T.BEAT;
  near(creatureAt(e, 0).x, 60); near(creatureAt(e, 0).y, -160);
  const out = creatureAt(e, turn / 4);                    // at the end of its swing
  near(Math.hypot(out.x - 60, out.y + 200), 40); near(Math.atan2(out.x - 60, out.y + 200), C.spider.swing);
  near(creatureAt(e, 3 * turn / 4).x, 60 - (out.x - 60));
  const st = aloft(bare(), 60, -160 + 2); put(st, e);
  assert.deepEqual([hurtIn(st, 1)?.cause, st.hearts], ['enemy', 2]);
  const thread = aloft(bare(), 60, -185); put(thread, e); thread.seeker.vy = 0;
  assert.equal(hurtIn(thread, 1), null, 'on the thread, 25 px above the spider');
});

test('a newt walks around its rock in six beats and turns with it; where it is, it costs a heart', () => {
  const st = bare(), b = st.blocks[0], e = put(st, { kind: 'newt', block: b.id, x: b.x, y: b.y, phase: 0 }), turn = C.newt.beats * T.BEAT, out = b.w / 2 + C.newt.off;
  const at = (clock) => creatureAt(e, clock, st);
  near(at(0).x, b.x - b.w / 2); near(at(0).y, b.y - out);            // the left end of the top face
  near(at(turn / 8).x, b.x); near(at(turn / 8).y, b.y - out);        // its middle
  near(at(turn / 4 + turn / 8).x, b.x + out); near(at(turn / 4 + turn / 8).y, b.y);      // the middle of the right face
  near(at(turn / 2 + turn / 8).y, b.y + out); near(at(3 * turn / 4 + turn / 8).x, b.x - out);
  near(at(turn).x, at(0).x);
  // the seeker stands on the middle of the top face: the newt reaches him
  const h = hurtIn(st, turn);
  assert.deepEqual([h?.cause, h?.by], ['enemy', 'newt']);
  // with a rock that turns, it turns along
  const spun = bare(true), sb = spun.blocks[0], se = put(spun, { kind: 'newt', block: sb.id, x: sb.x, y: sb.y, phase: 0.125 });
  for (const clock of [0, 100, 333]) { const p = poseAt(sb, clock), q = creatureAt(se, clock, spun), lx = (q.x - p.x) * Math.cos(-p.a) - (q.y - p.y) * Math.sin(-p.a), ly = (q.x - p.x) * Math.sin(-p.a) + (q.y - p.y) * Math.cos(-p.a); assert.ok(Math.max(Math.abs(lx), Math.abs(ly)) <= sb.w / 2 + C.newt.off + 1e-6 && Math.max(Math.abs(lx), Math.abs(ly)) >= sb.w / 2 + C.newt.off - 1e-6, `on the faces of its rock at ${clock}`); }
  // without its rock it is nowhere to be asked
  assert.deepEqual(creatureAt({ kind: 'newt', block: 99, x: 5, y: 6, phase: 0 }, 0, spun), { x: 5, y: 6, right: true, a: 0 });
});

test('what hangs on a rock or walks around it is gone when the rock is', () => {
  const st = bare(), b = st.blocks[0];
  b.kind = 'ice'; b.stood = T.ICE_TICKS - 2;
  put(st, { kind: 'spider', block: b.id, ax: b.x, ay: b.y, len: 60, phase: 0, x: b.x, y: b.y + 60 });
  put(st, { id: 801, kind: 'newt', block: b.id, x: b.x, y: b.y, phase: 0.5 });
  put(st, { id: 802, kind: 'bat', y: -900, phase: 0 });
  assert.ok(run(st, 4).some((e) => e.type === 'shatter'));
  assert.deepEqual(st.enemies.map((e) => e.id), [802]);
});

test('a crab on a wall: a heart once a flight and off sideways; while it snaps it reaches further', () => {
  const s = C.crab, e = { id: 1, kind: 'crab', side: 0, x: LEFT, y: -200, phase: 0 };
  assert.equal(creatureAt(e, 0).snap, true); assert.equal(creatureAt(e, s.hold * T.BEAT - 1).snap, true);
  assert.equal(creatureAt(e, s.hold * T.BEAT + 1).snap, false); assert.equal(creatureAt(e, s.beats * T.BEAT + 1).snap, true);
  const calm = { ...creatureAt(e, 100) }, snap = { ...creatureAt(e, 0) };
  assert.equal(touching(e, calm, LEFT + s.d + T.R - 0.5, -200), 'claw');
  assert.equal(touching(e, calm, LEFT + s.d + T.R + 0.5, -200), null);
  assert.equal(touching(e, snap, LEFT + s.d + s.snap + T.R - 0.5, -200), 'claw', 'further while it snaps');
  assert.equal(touching(e, calm, LEFT + 4, -200 - s.h / 2 - T.R - 0.5), null, 'above it');
  const right = { ...e, side: 1, x: RIGHT };
  assert.equal(touching(right, creatureAt(right, 100), RIGHT - s.d - T.R + 0.5, -200), 'claw');
  assert.equal(touching(right, creatureAt(right, 100), RIGHT - s.d - T.R - 0.5, -200), null);
  const st = aloft(bare(), LEFT + s.d + 2, -200, -1, 0); st.clock = 100; put(st, e);
  const ev = step(st, null);
  assert.deepEqual(ev.map((x) => x.type), ['hurt', 'kick']); assert.equal(ev[0].by, 'crab');
  assert.ok(st.seeker.vx > 0, 'thrown away from its wall');
  assert.equal(st.seeker.stung, true);
  st.seeker.invuln = 0; Object.assign(st.seeker, { x: LEFT + s.d + 2, vx: -1 });
  assert.deepEqual(step(st, null).filter((x) => x.type === 'hurt'), [], 'not twice in one flight');
  assert.ok(st.seeker.vx > 0);
  const stands = bare(); stands.blocks[0].x = LEFT + 12; step(stands, null);      // his rock right at the wall: he stands within its reach
  put(stands, { ...e, y: stands.seeker.y });
  assert.equal(touching(e, creatureAt(e, 100), stands.seeker.x, -200), 'claw');
  assert.equal(hurtIn(stands, 2 * s.beats * T.BEAT), null, 'a seeker who stands is not snapped at');
  assert.equal(stands.mode, 'ride');
});

test('an owl wakes when he lands near it, warns for a beat, then glides through where he stood to the other wall and sits there', () => {
  const s = C.owl, st = bare(), k = st.seeker;
  const e = put(st, { kind: 'owl', side: 0, x: LEFT + s.perch, y: k.y - 30, t0: -1, seen: 0 });
  const ev = step(st, null), wake = ev.find((x) => x.type === 'wake');
  assert.deepEqual([wake.kind, e.t0 >= 0], ['owl', true]);
  assert.equal(e.tx, RIGHT - s.perch);
  const slope = (k.y - (k.y - 30)) / (k.x - (LEFT + s.perch));
  near(e.ty, e.y + slope * (e.tx - e.x), 1e-6);
  let p = creatureAt(e, st.clock);
  assert.deepEqual([p.warn, p.fly, p.x], [true, false, LEFT + s.perch], 'it waits a beat');
  assert.equal(run(st, T.BEAT - 2).filter((x) => x.type === 'wake').length, 0, 'the same standing does not wake it twice');
  p = creatureAt(e, st.clock + 2);
  assert.deepEqual([p.warn, p.fly], [false, true]);
  near(Math.hypot(creatureAt(e, e.t0 + T.BEAT + T.TPS).x - e.x, creatureAt(e, e.t0 + T.BEAT + T.TPS).y - e.y), 60, 0.01);      // 60 px/s
  const h = hurtIn(st, 400);
  assert.deepEqual([h?.cause, h?.by], ['enemy', 'owl'], 'he stood still: it took him on its way');
  aloft(st, 90, e.y + 2000, 0, 0); st.seeker.invuln = 1e9;      // he is far away now: let it arrive
  const mid = e.y; run(st, 600);
  assert.deepEqual([e.t0, e.side, e.x], [-1, 1, RIGHT - s.perch], 'it sits on the other wall');
  assert.notEqual(e.y, mid);
  // he stands through its whole glide, unhurt: back on a perch it does not wake again for the same standing
  const stay = bare(); stay.seeker.invuln = 1e9;
  const o = put(stay, { kind: 'owl', side: 0, x: LEFT + s.perch, y: stay.seeker.y - 30, t0: -1, seen: 0 });
  const all = run(stay, 900);
  assert.deepEqual([all.filter((x) => x.type === 'wake').length, o.t0, o.side], [1, -1, 1], 'one landing, one glide');
  // far above or below it sleeps; a seeker in flight does not wake it
  const far = bare(); const f = put(far, { kind: 'owl', side: 1, x: RIGHT - s.perch, y: far.seeker.y - s.near - 2, t0: -1, seen: 0 });
  run(far, 5); assert.equal(f.t0, -1);
  const fly = aloft(bare(), 90, -300, 0, 0); const g = put(fly, { kind: 'owl', side: 1, x: RIGHT - s.perch, y: -300, t0: -1, seen: 0 });
  step(fly, null); assert.equal(g.t0, -1);
  // right above or below it the line would be endless: its reach is capped
  const steep = bare(); steep.seeker.x = LEFT + s.perch + 3; const q = put(steep, { kind: 'owl', side: 0, x: LEFT + s.perch, y: steep.seeker.y - 60, t0: -1, seen: 0 });
  tend(steep, q, []);
  assert.ok(Math.abs(q.ty - q.y) <= s.range + 1e-9);
});

test('a hawk drifts on its height; a seeker in its line makes it dive a beat later and climb back', () => {
  const s = C.hawk, lo = T.WALL + T.ENEMY_MARGIN;
  const e = { id: 1, kind: 'hawk', y: -400, phase: 0.5, t0: -1, off: 0 };
  near(creatureAt(e, T.TPS).x - creatureAt(e, 0).x, 20, 0.05);       // 20 px/s
  assert.equal(creatureAt(e, 50).y, -400);
  const st = aloft(bare(), creatureAt(e, 1).x, -400 + 100, 0, 0); st.seeker.invuln = 1e9; put(st, e);
  const hawk = st.enemies[0];
  assert.ok(step(st, null).some((x) => x.type === 'wake' && x.kind === 'hawk'));
  const x0 = creatureAt(hawk, st.clock).x;
  Object.assign(st.seeker, { vx: 0, vy: 0, y: -300 }); st.mode = 'cata'; st.cata = 1e6;      // he hangs still, out of reach
  let p = creatureAt(hawk, hawk.t0 + T.BEAT - 1); assert.deepEqual([p.warn, p.dive, p.y, p.x], [true, false, -400, x0], 'a beat of warning, where it stopped');
  p = creatureAt(hawk, hawk.t0 + T.BEAT + 8); assert.deepEqual([p.warn, p.dive], [false, true]); near(p.y, -400 + 8 * s.fall);
  near(creatureAt(hawk, hawk.t0 + T.BEAT + s.drop / s.fall).y, -400 + s.drop, 1e-6);
  near(creatureAt(hawk, hawk.t0 + T.BEAT + s.drop / s.fall + s.rise * T.BEAT / 2).y, -400 + s.drop / 2, 1e-6);
  const whole = T.BEAT + s.drop / s.fall + s.rise * T.BEAT;
  st.clock = hawk.t0 + whole + 1; tend(st, hawk, []);
  assert.equal(hawk.t0, -1); near(hawk.off, whole);
  near(creatureAt(hawk, st.clock).x, x0, 0.5);            // it drifts on from where it stopped
  // not when he is beside its line, above it, or too far below
  for (const [dx, dy] of [[s.column + 2, 60], [0, -10], [0, s.below + 5]]) {
    const o = aloft(bare(), creatureAt(e, 1).x + dx, -400 + dy, 0, 0); o.seeker.invuln = 1e9; put(o, { ...e });
    step(o, null); assert.equal(o.enemies[0].t0, -1, `${dx}/${dy}`);
  }
  // in its dive it hits
  const hit = bare(); put(hit, { ...e, y: hit.seeker.y - 100 });      // he stands 100 px below it, in its line
  const h = hurtIn(hit, 2 * T.BEAT);
  assert.deepEqual([h?.cause, h?.by], ['enemy', 'hawk']);
  assert.ok(lo > 0);
});

test('a void eye drifts towards a seeker who stands, stops while he flies, keeps to its leash and goes home when he is gone', () => {
  const s = C.void, st = bare(), k = st.seeker;
  const e = put(st, { kind: 'void', x: 30, y: k.y - 40, cx: 30, cy: k.y - 40 });
  run(st, T.TPS);
  const d0 = Math.hypot(30 - k.x, 40), d1 = Math.hypot(e.cx - k.x, e.cy - k.y);
  near(d0 - d1, 14, 0.2);                                 // 14 px/s
  aloft(st, k.x, k.y - 30, 0, -1); st.seeker.invuln = 1e9;      // he flies: it stays
  const [sx, sy] = [e.cx, e.cy]; run(st, 5);
  assert.equal(st.mode, 'fly');
  assert.deepEqual([e.cx, e.cy], [sx, sy]);
  aloft(st, 90, e.y + s.far + 10, 0, 0); run(st, 150);      // he is gone (and falls further away): it goes home, 14 px in a second and a half
  near(e.cx, 30, 1e-6); near(e.cy, e.y, 1e-6);
  const long = bare(); const v = put(long, { kind: 'void', x: 20, y: long.seeker.y - 120, cx: 20, cy: long.seeker.y - 120 });      // he stands further away than its leash reaches
  long.seeker.invuln = 1e9; run(long, 30 * T.TPS);
  near(Math.hypot(v.cx - v.x, v.cy - v.y), s.leash, 1e-6);
  const near1 = bare(); put(near1, { kind: 'void', x: 60, y: near1.seeker.y - 20, cx: 60, cy: near1.seeker.y - 20 });
  const h = hurtIn(near1, 6 * T.TPS);
  assert.deepEqual([h?.cause, h?.by], ['enemy', 'void'], 'who waits is reached');
  // Stillness slows it with the world clock
  const slow = bare(); const w = put(slow, { kind: 'void', x: 30, y: slow.seeker.y - 40, cx: 30, cy: slow.seeker.y - 40 }); slow.fx.still = T.STILL_TICKS;
  run(slow, T.TPS);
  near(Math.hypot(30 - slow.seeker.x, 40) - Math.hypot(w.cx - slow.seeker.x, w.cy - slow.seeker.y), 14 * T.STILL_RATE, 0.2);
});
