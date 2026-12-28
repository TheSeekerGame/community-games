// The sound of a fight without a sound card: every event answers, a crowd stays a crowd and not a wall, nothing is left behind after
// thousands of them, each kind of beast has a voice of its own, and the pulse comes and goes with the danger.   node dev/fight-sound.test.mjs
import assert from 'node:assert/strict';
import { voiceOf } from '../src/audio/fray.js';
import { VARIANTS } from '../src/audio/draw.js';
import { Loom } from '../src/audio/loom.js';
import { Sound } from '../src/audio/sound.js';
import { Bus } from '../src/core/bus.js';
import { HIDES } from '../src/fight/hides.js';
import { FRAMES } from '../src/beasts/genome.js';
import { MOVES } from '../src/beasts/moves.js';
import * as Num from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { PACK, BLOWS } from './audio-lab.js';

const ok = (n) => console.log('ok   ' + n); Num.build(); const W = (n) => makeWorld(n, Num.sunOf(n));
// ---- the stand-in for Web Audio of craft-sound.test.mjs
let made = 0; const num = (...a) => a.forEach((v) => assert.ok(Number.isFinite(v), 'not a number'));
class Param { constructor(v) { this.value = v; } setValueAtTime(v, t) { num(v, t); this.value = v; } linearRampToValueAtTime(v, t) { num(v, t); this.value = v; } exponentialRampToValueAtTime(v, t) { num(v, t); assert.ok(v > 0); this.value = v; } setTargetAtTime(v, t, k) { num(v, t, k); this.value = v; } setValueCurveAtTime(c, t, d) { num(t, d); } cancelScheduledValues(t) { num(t); } }
class Node { constructor() { made++; this.out = new Set(); this.in = new Set(); for (const p of ['gain', 'frequency', 'Q', 'detune', 'pan', 'delayTime', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) this[p] = new Param(1); this.reduction = 0; } connect(d) { assert.ok(d); this.out.add(d); d.in?.add(this); return d; } disconnect(d) { if (d) assert.ok(this.out.has(d), 'was not connected'); for (const x of d ? [d] : [...this.out]) { this.out.delete(x); x.in?.delete(this); } } setPeriodicWave(w) { assert.ok(w); } start(t = 0) { num(t); } stop(t = 0) { num(t); } }
class Ctx { constructor() { this.currentTime = 0; this.sampleRate = 48000; this.state = 'running'; this.destination = new Node(); for (const k of ['Gain', 'BiquadFilter', 'DynamicsCompressor', 'WaveShaper', 'Delay', 'StereoPanner', 'Oscillator', 'BufferSource', 'Convolver']) this['create' + k] = () => new Node(); } createPeriodicWave() { return {}; } }
Loom.prototype.ask = function (name, arg, key = name + (arg ? JSON.stringify(arg) : '')) { this.done.set(key, { duration: 1.2 }); return Promise.resolve(this.done.get(key)); }; Loom.prototype.get = function () { return { duration: 1.2 }; };
const warned = []; console.warn = (...a) => warned.push(a.join(' '));
async function play() {
  const ctx = new Ctx(), bus = new Bus(), s = new Sound({ bus, seed: 4, context: ctx }), st = { mode: 'foot', world: W(1000), self: null, clock: { hour: 'day' }, weather: { wind: 0.2 }, player: { speed: 0, height: 0, eye: [0, 0, 0], right: [1, 0, 0] }, ship: { landed: true, dist: 40 }, near: {} }; s.update(0, 0, st); await s.start(); warned.length = 0;
  s.score.tick = s.score.update = s.outside.tick = () => {}; const G = { ctx, bus, s, st, t: 0, most: 0, k: 0, said: [], go(sec, dt = 1 / 30) { for (let i = 0, n = Math.round(sec / dt); i < n; i++) { ctx.currentTime = G.t += dt; s.update(dt, G.t, st); if (++G.k % 6 === 0) s.tick(); G.most = Math.max(G.most, s.R.live.length); } }, e(k, d) { bus.emit('fight-' + k, d); } }; const shot = s.fray.shot.bind(s.fray); s.fray.shot = (n, o) => { G.said.push([n, o]); assert.ok(VARIANTS[n], 'no such sound: ' + n); return shot(n, o); }; return G;
}
const shared = (R) => [R.pink, R.brown, R.bowing, R.quiver, ...R.vib, ...R.sway].reduce((n, x) => n + x.out.size, 0);

{ const G = await play(); G.go(1); for (const [e, d] of BLOWS) { G.go(3); const k = made; G.e(e, d); assert.ok(made > k, `fight-${e} is silent`); } assert.deepEqual(warned, []); ok(`${BLOWS.length} things that happen in a fight, and each is heard`); }
{ // the same blow is not the same sound; hides differ, weak and tough differ
  const G = await play(); G.go(1); const one = (d) => { G.go(2); G.said.length = 0; G.e('hit', { on: PACK[1], pos: [2, 0, -3], dmg: 10, k: 1, ...d }); return G.said.slice(); }; const names = Object.keys(HIDES).map((hide) => one({ hide })[0][0]); assert.equal(new Set(names).size, names.length, names.join()); const rates = new Set(); for (let i = 0; i < 12; i++) rates.add(one({ hide: 'flesh' })[0][1].rate); assert.equal(rates.size, 12);
  const w = one({ hide: 'plated', k: 1.5 }), t = one({ hide: 'plated', k: 0.5 }); assert.ok(w.some((x) => x[0] === 'crack') && !t.some((x) => x[0] === 'crack') && t[0][1].lp < w[0][1].lp * 0.5 && t[0][1].gain < w[0][1].gain); ok('five hides, five sounds, never twice at one pitch; weak cracks, tough is dull'); }
{ // voices: lower with size, never high, and of their own for every frame and hide
  const v = (o) => voiceOf({ seed: 5, hide: 'flesh', frame: 'hound', size: 1, ...o }), f = [0.5, 1, 2, 5, 12].map((size) => v({ size }).f); for (let i = 1; i < f.length; i++) assert.ok(f[i] < f[i - 1] * 1.01, f.join(' ')); assert.ok(f[0] < 700 && f[4] < 110 && f[4] > 25, f.join(' ')); const all = new Set(); for (const hide of Object.keys(HIDES)) for (const frame of Object.keys(FRAMES)) { const x = v({ hide, frame }); all.add([x.n, x.d.toFixed(3), x.flutter.toFixed(1), x.C.form[0], x.go].join()); } assert.equal(all.size, Object.keys(HIDES).length * Object.keys(FRAMES).length); assert.ok(Object.values(MOVES).every((m) => m.wind > 0)); ok(`${all.size} manners of voice, ${f.map(Math.round).join(', ')} Hz from the smallest to the mighty`); }
{ // the pulse: silent before, there while armed, gone after; off with the ship; nothing new is made in a frame
  const G = await play(), P = G.s.fray.pulse; G.go(2); assert.ok(!P.on && P.out.gain.value === 0); G.e('armed', {}); G.go(5); assert.ok(P.on && P.out.gain.value > 0.05); const n = made; G.go(2); assert.equal(made, n, 'a frame makes nothing'); G.e('eased', {}); G.go(8); assert.ok(!P.on && P.out.gain.value === 0, 'and it goes'); G.e('armed', {}); G.go(4); G.st.mode = 'cabin'; G.go(8); assert.ok(!P.on, 'aboard one is safe'); ok('the pulse comes with the danger and goes after it'); }
{ // everything at once for a long time; then nothing is left of it
  const G = await play(), { s } = G, r = s.R.r; G.go(12); const links = shared(s.R), live = s.R.live.length, here = s.R.here.in.size, out = s.R.out.in.size; let n = 0; G.e('armed', {}); for (; n < 6000; n++) { const [e, d] = r.pick(BLOWS); if (e !== 'down') G.e(e, d); if (n % 3 === 0) G.go(1 / 30); } G.e('eased', {}); G.go(16); assert.ok(G.most <= 54, 'voices ' + G.most); assert.ok(s.R.live.length <= live + 3, 'left ' + s.R.live.length); assert.ok(shared(s.R) <= links + 3, `shared ${links} -> ${shared(s.R)}`); assert.ok(s.R.here.in.size <= here + 6 && s.R.out.in.size <= out + 6); assert.equal(s.fray.push.in.size, 0, 'at the door: ' + s.fray.push.in.size); assert.deepEqual(warned, []); ok(`${n} events, ninety a second: at most ${G.most} voices, none left`); }
{ // rubbish, and nothing at all
  const G = await play(), types = [...new Set(BLOWS.map((b) => b[0]))]; for (const world of [G.st.world, null]) { G.st.world = world; for (const d of [undefined, {}, { pos: [NaN, 0, 0], k: NaN, dmg: NaN, size: NaN, n: NaN, by: {}, on: {}, S: {}, beast: {} }, { by: { spec: {} }, on: null, S: null, beast: null, form: null, pos: null }, { by: { spec: { size: -1, chord: [], hide: 'x', frame: 'x' } }, move: 'x', S: { look: 'x', path: 'x', element: 'x', size: -3 } }]) for (const t of types) { G.e(t, d); G.go(0.2); } } G.s.lowPower(true); for (const [e, d] of BLOWS) { G.e(e, d); G.go(0.3); } assert.deepEqual(warned, []); ok('whatever is missing, nothing breaks'); }
console.log('all well'); process.exit(0);
