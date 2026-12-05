// The pieces as sound, without a browser: SEEKER's sequencer plays each through the conductor,
// and the game's master (SEEKER's clipper and limiter, no leveler) takes the result
// (tools/music-lab.mjs). No effects of Web Audio nodes, no
// reverb, no echo here; those need a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, BARS, levelOf, LOUD } from '../src/music/index.js';
import { HEARD } from '../src/music/heard.js';
import { mix, master, loudness, peak, level } from '../tools/music-lab.mjs';

const once = new Map();
// a piece once through and eight bars more: every change of section and the way back to the start
const played = (t) => {
  if (!once.has(t.name)) once.set(t.name, mix(t, { passes: 1 + 1 / t.sections.length }));
  return once.get(t.name);
};
// how loud a piece is behind the master at a level of 0 dB
const heard = (t) => {
  const key = `${t.name} mastered`;
  if (!once.has(key)) { const m = played(t), out = master(m.left, m.right); once.set(key, loudness(out.left, out.right)); }
  return once.get(key);
};

test('every piece plays through: only sound samples, no hole at any change of section or at the loop', () => {
  for (const t of TRACKS) {
    const m = played(t), what = t.name;
    assert.equal(Math.round(m.seconds * 1000), Math.round(((t.sections.length + 1) * BARS * 240 / m.track.bpm) * 1000));
    for (const ch of [m.left, m.right]) for (let i = 0; i < ch.length; i++) if (!(Math.abs(ch[i]) < 8)) assert.fail(`${what}: sample ${i} is ${ch[i]}`);
    assert.ok(peak(m.left, m.right) > 0.1, `${what} is silent`);
    const bar = 240 / m.track.bpm, all = level(m.left, m.right, 0, m.seconds);
    for (let b = BARS; b <= t.sections.length * BARS; b += BARS) {
      const before = level(m.left, m.right, b * bar - 0.2, b * bar), after = level(m.left, m.right, b * bar, b * bar + 0.2);
      assert.ok(before > all - 20 && after > all - 20, `${what}: a hole at bar ${b + 1}: ${before.toFixed(1)} dB before it, ${after.toFixed(1)} dB after it, the piece ${all.toFixed(1)} dB`);
    }
  }
});

test('at its level every colour is as loud as the approved samples, and the master holds its peaks under the ceiling', () => {
  for (const t of TRACKS) {
    const m = played(t), out = master(m.left, m.right, levelOf(t)), db = loudness(out.left, out.right);
    assert.ok(peak(out.left, out.right) <= 0.9661, `${t.name}: peak ${peak(out.left, out.right)}`);
    assert.ok(Math.abs(db - LOUD) <= 1.5, `${t.name}: ${db.toFixed(1)} dB at its level, ${LOUD} dB wanted`);
  }
});

test('with a fixed level the sections keep their loudness: the breakdown softer than the drive, the first seconds no louder than the piece', () => {
  const t = TRACKS[0], m = played(t), out = master(m.left, m.right, levelOf(t)), bar = 240 / m.track.bpm, SR = 48000;
  const db = (a, b) => loudness(out.left.subarray(Math.round(a * SR), Math.round(b * SR)), out.right.subarray(Math.round(a * SR), Math.round(b * SR)));
  const at = (k) => db(k * 8 * bar, (k + 1) * 8 * bar), whole = db(0, 32 * bar);
  assert.ok(at(2) < at(1) - 1 && at(2) < at(3) - 1, `B ${at(2).toFixed(1)} dB, A2 ${at(1).toFixed(1)} dB, C ${at(3).toFixed(1)} dB`);
  assert.ok(db(0, 7) <= whole, `the first 7 s ${db(0, 7).toFixed(1)} dB, the piece ${whole.toFixed(1)} dB`);
});

test('with their levels the pieces are equally loud behind the master: at most 1.5 dB apart', () => {
  // the levels come from the browser, where the whole signal path is; here SEEKER's master alone
  // must agree with them
  const dbs = TRACKS.map((t) => heard(t) + levelOf(t));
  assert.ok(Math.max(...dbs) - Math.min(...dbs) <= 1.5, `loudness of the pieces with their levels: ${TRACKS.map((t, i) => `${t.name} ${dbs[i].toFixed(1)}`).join(', ')} dB`);
});

test('what the browser measured of a piece is near what the master alone makes of it', () => {
  // a measurement that is older than the piece shows here: more than 2 dB between the two
  for (const t of TRACKS) assert.ok(Math.abs(heard(t) - HEARD[t.name]) <= 2, `${t.name}: ${HEARD[t.name]} dB in src/music/heard.js, ${heard(t).toFixed(1)} dB without a browser; render the piece again`);
});

test('a piece with every layer costs little: under a tenth of a core on the machine of the tests', () => {
  for (const t of TRACKS) {
    const m = played(t);
    assert.ok(m.cpu / m.seconds < 0.1, `${t.name}: ${(100 * m.cpu / m.seconds).toFixed(1)} % of a core`);
  }
});

test('the mix without a browser ducks as the mixer does: a piece without its sidechain comes out louder', () => {
  const t = TRACKS[0], flat = structuredClone(t);
  for (const l of flat.layers) l.sidechain = 0;
  const a = mix(t, { passes: 0.5 }), b = mix(flat, { passes: 0.5 });
  assert.ok(t.layers.some((l) => l.sidechain > 0.5), 'the piece ducks its bass');
  assert.ok(level(b.left, b.right, 0, b.seconds) > level(a.left, a.right, 0, a.seconds) + 0.3, `with the sidechain ${level(a.left, a.right, 0, a.seconds).toFixed(2)} dB, without it ${level(b.left, b.right, 0, b.seconds).toFixed(2)} dB`);
});
