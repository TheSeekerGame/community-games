import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun, step, cloneRun } from '../src/sim.js';
import { extend } from '../src/gen.js';
import { stageBase } from '../src/stages.js';
import { lurkAt } from '../src/creatures.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);
const C = T.CREATURES, FOG = ['squid', 'tentacle', 'eel'], CYCLE = T.BREATH * T.BEAT, WARN_AT = (T.BREATH - T.BREATH_SWELL_BEATS - T.BREATH_WARN) * T.BEAT;
// A run with nothing in it but the start block, which does not turn; the flood rises. stage: the stage he is in.
function bare(stage = 8) {
  const st = createRun(7, { mercy: false });
  st.blocks.length = 1; st.motes = []; st.gates = []; st.powerups = []; st.enemies = []; st.hazards = [];
  st.nextId = 2; st.gen.y = -Infinity; st.blocks[0].beats = 0;
  st.stage = stage; st.flood.on = true; st.seeker.invuln = 1e9;
  return st;
}
const run = (st, n) => { const all = []; for (let i = 0; i < n; i++) all.push(...step(st, null)); return all; };
// Sets the flood so that its next warning begins on the next tick, a given distance below the seeker.
function due(st, gap) { st.flood.t = WARN_AT; st.flood.y = st.seeker.y + gap; return st; }

test('the three of the fog: they live everywhere, come later and later, and are never put into the shaft', () => {
  assert.deepEqual(Object.keys(C).filter((k) => C[k].fog), FOG);
  assert.deepEqual(FOG.map((k) => [C[k].biome, C[k].from, C[k].hurts]), [[-1, 4, true], [-1, 6, true], [-1, 8, true]]);
  for (const seed of [1, 2, 3]) {
    const st = createRun(seed, { flood: false }); st.seeker.y = -stageBase(10); extend(st);
    assert.ok(!st.enemies.some((e) => C[e.kind].fog), `seed ${seed}`);
    assert.equal(st.lurk, null);
  }
});

test('with a swell of the flood something comes out of the fog, if the flood is near and the stage knows it; one at a time', () => {
  const st = due(bare(8), 120), ev = step(st, null), rose = ev.find((e) => e.type === 'lurk');
  assert.ok(rose && FOG.includes(rose.kind));
  assert.deepEqual([st.lurk.kind, st.lurk.x, st.lurk.t0, st.lurk.hit], [rose.kind, rose.x, st.clock, false]);
  assert.ok(st.lurk.x >= T.WALL + 26 && st.lurk.x <= T.VIEW_W - T.WALL - 26 && Math.abs(st.lurk.dir) === 1);
  assert.ok(ev.some((e) => e.type === 'swell'), 'on the tick the warning of the swell begins');
  const again = cloneRun(st); again.flood.t = WARN_AT + CYCLE;       // the next warning while it is still there
  assert.deepEqual(step(again, null).filter((e) => e.type === 'lurk'), []);
  assert.deepEqual(step(due(bare(8), T.LURK_NEAR + 5), null).filter((e) => e.type === 'lurk'), [], 'not with the flood far below');
  assert.deepEqual(step(due(bare(3), 120), null).filter((e) => e.type === 'lurk'), [], 'not before stage 4');
  assert.equal(step(due(bare(4), 120), null).find((e) => e.type === 'lurk').kind, 'squid', 'in stage 4 only the squid');
  assert.ok(['squid', 'tentacle'].includes(step(due(bare(6), 120), null).find((e) => e.type === 'lurk').kind));
  const kinds = new Set(), places = new Set();
  for (let n = 0; n < 40; n++) { const s = due(bare(8), 120); s.flood.t += n * CYCLE; const l = step(s, null).find((e) => e.type === 'lurk'); kinds.add(l.kind); places.add(l.x); }
  assert.deepEqual([...kinds].sort(), [...FOG].sort(), 'breath after breath all three turn up');
  assert.ok(places.size > 20, 'at many places');
  const a = step(due(bare(8), 120), null).find((e) => e.type === 'lurk'), b = step(due(bare(8), 120), null).find((e) => e.type === 'lurk');
  assert.deepEqual(a, b, 'the same breath of the same run brings the same thing');
  const bySeed = new Set();
  for (let seed = 1; seed <= 12; seed++) { const s = due(bare(8), 120); s.seed = seed; const l = step(s, null).find((e) => e.type === 'lurk'); bySeed.add(`${l.kind}/${l.x}`); }
  assert.ok(bySeed.size > 8, 'another run, another thing at another place');
});

test('a squid lurks, leaps 54 px above the line, hangs and sinks back; it is over after four beats', () => {
  const s = C.squid, l = { kind: 'squid', x: 80, t0: 100, dir: 1 }, turn = s.beats * T.BEAT, at = (u) => lurkAt(l, 100 + u * turn, 500);
  assert.deepEqual([at(0.05).pose, at(0.15).pose, at(0.3).pose, at(0.7).pose], ['idle', 'jump', 'air', 'fall']);
  near(at(0.05).h, 2); near(at(0.4).h, s.high, 1e-6); near(at(0.999).h, 0, 0.3);
  assert.ok(at(0.15).h > at(0.12).h && at(0.6).h < at(0.4).h);
  assert.ok(at(0.3).h > 40 && at(0.39).h > s.high - 1, 'in the air it rises on to its height');
  assert.deepEqual(at(0.4).parts, [[80, 500 - s.high - 4, s.r]]);
  assert.deepEqual([at(0.99).done, at(1).done], [false, true]);
  assert.equal(lurkAt(l, 100 + 0.4 * turn, 430).parts[0][1], 430 - s.high - 4, 'it hangs on the line of the flood');
});

test('a tentacle rises 46 px, sways and sinks, link after link from its foot on the line; an eel leaps in an arc', () => {
  const s = C.tentacle, l = { kind: 'tentacle', x: 60, t0: 0, dir: 1 }, turn = s.beats * T.BEAT;
  const mid = lurkAt(l, turn / 2, 500);
  assert.equal(mid.parts.length, s.links);
  assert.deepEqual(mid.parts[0].slice(0, 2), [60, 500]);
  near(mid.len, s.high);
  for (let i = 1; i < mid.parts.length; i++) { assert.ok(mid.parts[i][2] < mid.parts[i - 1][2]); near(Math.hypot(mid.parts[i][0] - mid.parts[i - 1][0], mid.parts[i][1] - mid.parts[i - 1][1]), s.high * 1.25 / s.links, 1e-6); }
  assert.ok(Math.min(...mid.parts.map((p) => p[1])) < 500 - 30, 'it stands well above the line');
  near(lurkAt(l, turn / 16, 500).len, s.high / 2); near(lurkAt(l, turn * 15 / 16, 500).len, s.high / 2);
  assert.equal(lurkAt(l, turn, 500).done, true);
  const e = C.eel, m = { kind: 'eel', x: 90, t0: 0, dir: 1 }, eturn = e.beats * T.BEAT;
  const early = lurkAt(m, eturn * 0.05, 500), top = lurkAt(m, eturn * 0.5, 500), late = lurkAt(m, eturn * 0.97, 500);
  assert.ok(early.parts.length >= 1 && early.parts.length < e.links, 'its head comes first');
  assert.equal(top.parts.length, e.links);
  near(Math.min(...top.parts.map((p) => p[1])), 500 - e.high, 0.6);
  assert.ok(top.parts.every((p) => p[1] <= 500 + 1e-9 && p[0] >= 90 - e.span / 2 - 1e-9 && p[0] <= 90 + e.span / 2 + 1e-9));
  assert.ok(late.parts.length < e.links && late.parts.every((p) => p[0] > 90), 'its tail goes last, on the far side');
  const back = lurkAt({ ...m, dir: -1 }, eturn * 0.05, 500);
  assert.ok(back.parts[0][0] > 90, 'the other way round it comes from the right');
  near(top.from, 90 - e.span / 2); near(top.to, 90 + e.span / 2);
});

test('what of it is above the line costs a heart and knocks him away; who escapes it has passed it', () => {
  for (const kind of FOG) {
    const st = bare(8), k = st.seeker, s = C[kind];
    st.blocks[0].y -= 300; step(st, null);               // far from the origin of the world: it hangs on the line of the flood, not at a height of its own
    assert.ok(k.y < -280);
    st.flood.y = k.y + (kind === 'squid' ? 54 : 30); st.clock = 1000;      // the squid at its height is where he stands
    // at its height, right below him; the eel so that the rising half of its arc goes through him
    st.lurk = kind === 'eel' ? { kind, x: k.x + 14, t0: st.clock, dir: 1, hit: false } : { kind, x: k.x, t0: st.clock - 0.5 * s.beats * T.BEAT, dir: 1, hit: false };
    st.flood.on = false; k.invuln = 0;
    let ev = [];
    for (let i = 0; i < 200 && !ev.some((e) => e.type === 'hurt'); i++) ev = step(st, null);
    const h = ev.find((e) => e.type === 'hurt');
    assert.deepEqual([h?.cause, h?.by, st.hearts], ['enemy', kind, 2], kind);
    assert.ok(ev.some((e) => e.type === 'kick') && st.mode === 'fly', `${kind}: he is knocked off his rock`);
    assert.equal(st.lurk.hit, true);
    k.invuln = 1e9; st.mode = 'cata'; st.cata = 1e9;
    const rest = run(st, Math.ceil(s.beats * T.BEAT));
    assert.equal(st.lurk, null, `${kind}: its turn ends`);
    assert.deepEqual(rest.filter((e) => e.type === 'passed'), [], `${kind}: it hit, so it was not escaped`);
  }
  const st = bare(8); st.flood.y = st.seeker.y + 200; st.flood.on = false; st.clock = 50;
  st.lurk = { kind: 'squid', x: 30, t0: 50, dir: 1, hit: false };
  const ev = run(st, C.squid.beats * T.BEAT + 2);
  assert.deepEqual(ev.filter((e) => e.type === 'passed'), [{ type: 'passed', kind: 'squid' }]);
  assert.equal(st.lurk, null);
  // what is below the line hits nothing: a seeker level with the foot of a tentacle that has not risen yet
  const low = bare(8); low.flood.on = false; low.flood.y = low.seeker.y + 7; low.seeker.invuln = 0; low.clock = 10;
  low.lurk = { kind: 'tentacle', x: low.seeker.x, t0: 60, dir: 1, hit: false };      // all of it lies on the line still, 7 px below him: within its reach, and he is not in the flood
  assert.deepEqual(lurkAt(low.lurk, 10, low.flood.y).parts.map((p) => p[1] - low.flood.y), Array(C.tentacle.links).fill(0));
  assert.deepEqual(run(low, 3).filter((e) => e.type === 'hurt'), []);
  // while he blinks it cannot hit him, and he has escaped it all the same
  const blink = bare(8), bk = blink.seeker; blink.flood.on = false; blink.flood.y = bk.y + 54; blink.clock = 1000; bk.invuln = 1e9;
  blink.lurk = { kind: 'squid', x: bk.x, t0: 1000 - 0.5 * C.squid.beats * T.BEAT, dir: 1, hit: false };
  const after = run(blink, Math.ceil(0.5 * C.squid.beats * T.BEAT) + 2);
  assert.deepEqual([blink.hearts, after.filter((e) => e.type === 'passed').length, blink.lurk], [3, 1, null]);
  // the Shell takes it
  const shell = bare(8), k = shell.seeker; shell.flood.on = false; shell.flood.y = k.y + 30; shell.clock = 1000; k.invuln = 0; shell.fx.shell = true;
  shell.lurk = { kind: 'squid', x: k.x, t0: 1000 - 0.35 * C.squid.beats * T.BEAT, dir: 1, hit: false };
  let got = [];
  for (let i = 0; i < 250 && !got.some((e) => e.type === 'shell'); i++) got = step(shell, null);      // it sinks back through where he stands
  assert.deepEqual([shell.hearts, shell.fx.shell, shell.mode], [3, false, 'ride']);
});

test('a run with something out of the fog can be copied and plays on the same', () => {
  const st = due(bare(8), 120); step(st, null);
  const copy = cloneRun(st);
  assert.deepEqual(copy.lurk, st.lurk); assert.notEqual(copy.lurk, st.lurk);
  for (let i = 0; i < 300; i++) assert.deepEqual(step(copy, null), step(st, null));
});
