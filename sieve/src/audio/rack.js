// The rack: the fixed part of the sound (rooms, buses, slow movements everyone shares) and
// the keeper of everything that sounds for a while and ends. Nothing here decides anything.
//
//   music: voices (this side, the other side: one or the other) -> warble (tape) -> dress (a low-pass: walls, water) -> duck -> level --+
//          sends  -> hall (plate) ------^                                                |
//   world: out -> shell (hull, water) -> duck -> level ------------------------------------+-> sum -> glue -> limit -> out
//          far -> open air ---^                                                          |
//          here (your hands, feet, the cabin) -> level, a little of the room ------------+
//          fork, face (interface) --------------------------------------------------------+
import { Loom } from './loom.js';
import { Rng } from '../core/hash.js';
import { db } from './tuning.js';

const CURVES = new Map();
// the shape of a swell: in like breath, held, and out like a room emptying. 0 at both ends.
export function swell(a, h, r) {
  const T = a + h + r, qa = Math.round(a / T * 40), qh = Math.round(h / T * 40), key = qa * 64 + qh; let c = CURVES.get(key);
  if (!c) {
    const M = 160, A = Math.max(0.5, qa) / 40, H = qh / 40, R = Math.max(0.02, 1 - A - H); c = new Float32Array(M);
    for (let i = 0; i < M; i++) { const x = i / (M - 1); c[i] = x < A ? Math.sin(x / A * Math.PI / 2) ** 2 : x < A + H ? 1 : (() => { const y = Math.min(1, (x - A - H) / R); return Math.exp(-2.6 * y) * (0.5 + 0.5 * Math.cos(Math.PI * y)); })(); }
    c[0] = 0; c[M - 1] = 0; CURVES.set(key, c);
  }
  return c;
}
// the same the other way round: r seconds of growing out of nothing, and then a seconds, and it is shut
const BACK = new Map(); export function backward(a, h, r) { const c = swell(a, h, r); let b = BACK.get(c); if (!b) BACK.set(c, b = c.slice().reverse()); return b; }
// move a parameter toward a value; says nothing when it is already going there, and stays where it is if the value is no number
export function to(p, v, now, tau = 0.1) { if (!Number.isFinite(v)) return; const o = p._to; if (o !== undefined && Math.abs(v - o) <= Math.abs(o) * 0.008 + 1e-6) return; p._to = v; p.setTargetAtTime(v, now, tau); }

const VARY = 0.05, TUNED = new Set(['felt', 'count', 'settle', 'stud', 'hinge', 'thunk', 'hum-on', 'hum-off']);   // how far a pitch may stray each time; drawn in key, or a clock

export class Rack {
  constructor(ctx, seed = 1) {
    this.ctx = ctx; this.r = new Rng(seed, 'sound'); this.stray = new Rng(seed, 'stray'); this.loom = new Loom(ctx); this.live = []; this.cap = 40; this.low = false;
    const g = (v = 1, dest = null) => { const n = ctx.createGain(); n.gain.value = v; if (dest) n.connect(dest); return n; };
    const f = (type, hz, q = 0.5, dest = null) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; if (dest) n.connect(dest); return n; };
    this.g = g; this.f = f;
    // ---- the way out. The makeup gain browsers add to a compressor is taken off again.
    this.master = g(0, ctx.destination);
    const clip = ctx.createWaveShaper(); clip.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 4096) * 2 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.22 * Math.tanh((a - 0.7) / 0.22)); }); clip.connect(this.master);
    const post = g(db(-1.7), clip), limit = ctx.createDynamicsCompressor(); limit.threshold.value = -3; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.18; limit.connect(post);
    const g2 = g(db(-3.0), limit), glue = ctx.createDynamicsCompressor(); glue.threshold.value = -17; glue.knee.value = 14; glue.ratio.value = 2; glue.attack.value = 0.03; glue.release.value = 0.4; glue.connect(g2);
    this.sum = g(1, f('highpass', 22, 0.5, glue)); this.limit = limit; this.glue = glue;
    // ---- levels
    this.musicLevel = g(1, this.sum); this.worldLevel = g(1, this.sum); this.hereLevel = g(1, this.sum); this.forkBus = g(1, this.sum); this.face = g(1, this.sum);
    // ---- music
    this.musicDuck = g(1, this.musicLevel); this.dress = f('lowpass', 9000, 0.3, this.musicDuck);
    this.hallOut = g(1, this.dress); this.hallIn = f('highpass', 170, 0.6);     // (the hall never hears the bass: it stays small and in the middle)
    this.warble = ctx.createDelay(0.05); this.warble.delayTime.value = 0.012;
    // two ways in: what is played on this side of the door, and on the other. Crossing fades one out under the other, however long its notes are
    this.sides = [1, 0].map((v) => ({ voices: g(v, this.warble), hall: g(v, this.hallIn) })); this.over = false; this.voices = this.sides[0].voices; this.hall = this.sides[0].hall;
    const tape = ctx.createWaveShaper(); tape.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 2048) * 2 - 1; return Math.tanh(x * 1.6) / 1.6; }); this.warble.connect(tape);
    this.dry = g(0.68, this.dress); tape.connect(this.dry); this.tapeSend = g(0.42, this.hallIn); tape.connect(this.tapeSend);
    // two copies on slow short delays, left and right: width without a chorus's wobble
    const sides = f('highpass', 190, 0.5); tape.connect(sides);
    for (const [base, rate, depth, pan] of [[0.019, 0.071, 0.0021, -0.8], [0.027, 0.053, 0.0026, 0.8]]) { const d = ctx.createDelay(0.08), p = ctx.createStereoPanner(), k = g(0.3, p); d.delayTime.value = base; p.pan.value = pan; sides.connect(d); d.connect(k); p.connect(this.dress); this._osc(rate, depth, d.delayTime); }
    this.wow = this._osc(0.43, 0.00028, this.warble.delayTime); this._osc(0.107, 0.0007, this.warble.delayTime);
    // ---- world
    this.worldDuck = g(1, this.worldLevel); this.shellGain = g(1, this.worldDuck); this.shell = f('lowpass', 16000, 0.4, this.shellGain); this.shell2 = f('lowpass', 16000, 0.4, this.shell);
    this.out = g(1, this.shell2); this.far = f('highpass', 85, 0.5); this.farOut = g(1, this.shell2);
    this.here = g(1, this.hereLevel); this.room = f('highpass', 150, 0.5); this.roomOut = g(0.0, this.hereLevel); this.hereRoom = g(0.5, this.room); this.here.connect(this.hereRoom); this.hereFar = g(0.0, this.far); this.here.connect(this.hereFar);
    this.wet = g(1, this.worldDuck);                             // heard from inside the water: past the shell
    // ---- movements everyone shares
    this.sway = [0.083, 0.109, 0.061].map((hz) => this._osc(hz, 1));                       // slow, -1 .. 1
    this.vib = [4.63, 5.09, 5.41].map((hz, i) => this._osc(hz, [5.5, 4.5, 5][i]));          // cents
    this.quiver = g(1); this.bowing = g(1); this.pink = g(1); this.brown = f('highpass', 42, 0.6);
    const wave = (amp, n = 24) => { const re = new Float32Array(n + 1), im = new Float32Array(n + 1); for (let i = 1; i <= n; i++) im[i] = amp(i) || 0; return ctx.createPeriodicWave(re, im, { disableNormalization: true }); };
    this.waves = {                                               // (each of about the same loudness)
      hum: wave((n) => [0, 1, 0.24, 0.09, 0.03][n]), sub: wave((n) => [0, 1, 0.42, 0.17, 0.09, 0.05, 0.025][n]),
      pad: wave((n) => n <= 10 && 0.82 * (n % 2 ? 1 : 0.68) / n ** 1.45), warm: wave((n) => n <= 8 && 0.8 * (n % 2 ? 1 : 0.5) / n ** 1.35),
      voice: wave((n) => 0.66 / n ** 1.12), bow: wave((n) => n <= 18 && 0.66 * (n % 3 ? 1 : 0.55) / n ** 1.08), soft: wave((n) => n <= 6 && 0.95 / n ** 2.2), line: wave((n) => n <= 9 && 0.9 * [0, 1, 0.34, 0.27, 0.09, 0.07, 0.03, 0.02, 0.01, 0.008][n]),
    };
  }
  _osc(hz, depth, param = null) { const o = this.ctx.createOscillator(), k = this.g(depth); o.frequency.value = hz; o.connect(k); if (param) k.connect(param); o.start(); return k; }

  // k 0 .. 1: how far on the other side of the door. New notes go to whichever side one is more on
  side(k, now) { if (k === this._k) return this.over; this._k = k; for (const [i, S] of this.sides.entries()) { const v = i ? k : 1 - k; to(S.voices.gain, v, now, 0.11); to(S.hall.gain, v, now, 0.11); } if (k > 0.6) this.over = true; else if (k < 0.4) this.over = false; const S = this.sides[this.over ? 1 : 0]; this.voices = S.voices; this.hall = S.hall; return this.over; }

  // a wire that is only there while something goes through it: what is not connected costs nothing
  valve(from, dest) { const v = { on: false, off: 0, set(open, now) { if (open) { this.off = 0; if (!this.on) { this.on = true; from.connect(dest); } } else if (this.on) { if (!this.off) this.off = now + 4; else if (now > this.off) { this.on = false; this.off = 0; from.disconnect(dest); } } } }; return v; }

  // the parts that take a moment: noises, rooms, the plate. Sound works before they are here.
  async load({ all = false } = {}) {
    const ctx = this.ctx, L = this.loom, now = () => ctx.currentTime;
    const loop = (b, dest) => { if (!b) return; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(dest); s.start(now(), this.r.next() * b.duration); return s; };
    const plate = this._plate();
    const first = [L.ask('pink').then((b) => loop(b, this.pink)), L.ask('brown').then((b) => loop(b, this.brown)),
      L.ask('flutter').then((b) => { loop(b, this.bowing); const s = loop(b, this.quiver); if (s) s.playbackRate.value = 1.9; }),
      L.ask('room', { rate: ctx.sampleRate }).then((b) => { if (!b) return; const c = ctx.createConvolver(); c.normalize = false; c.buffer = b; this.roomV = this.valve(this.room, c); c.connect(this.roomOut); }),
      L.ask('air', { rate: ctx.sampleRate }).then((b) => { if (!b) return; const c = ctx.createConvolver(); c.normalize = false; c.buffer = b; this.farV = this.valve(this.far, c); c.connect(this.farOut); }), plate];
    await Promise.all(first); this.loaded = true; if (all) await L.all();
  }
  async _plate() {
    const ctx = this.ctx;
    try {
      await ctx.audioWorklet.addModule(new URL('./plate-worklet.js', import.meta.url));
      const p = new AudioWorkletNode(ctx, 'sieve-plate', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
      this.hallIn.connect(p); p.connect(this.hallOut); this.plate = p;
    } catch (e) { const b = await this.loom.ask('hall', { rate: ctx.sampleRate }); if (b) { const c = ctx.createConvolver(); c.normalize = false; c.buffer = b; this.hallIn.connect(c); c.connect(this.hallOut); } }
  }
  // fewer voices, simpler ones, and no hills to answer: about half the work
  lighten(on) { if (this.low === on) return; this.low = on; this.cap = on ? 18 : 40; }
  shape(p) { const o = this._shape || (this._shape = {}); let ch = false; for (const k in p) if (Math.abs((o[k] ?? 1e9) - p[k]) > 0.012) { ch = true; o[k] = p[k]; } if (ch) this.plate?.port.postMessage(p); }

  // ---------------------------------------------------------------- what sounds, and ends
  // `cuts`: [from, to] pairs to take apart at the end. Shared sources would otherwise hold on
  // to every note that ever listened to them.
  hold(end, last, cuts = null) { this.live.push({ end, last, cuts }); }
  sweep(now) { const L = this.live; let n = 0; for (let i = 0; i < L.length; i++) { const v = L[i]; if (v.end + 0.25 > now) { L[n++] = v; continue; } try { v.last.disconnect(); if (v.cuts) for (const [a, b] of v.cuts) a.disconnect(b); } catch { /* gone already */ } } L.length = n; }
  // is there room for one more? Small things give way first.
  free(weight = 1) { return this.live.length < this.cap * weight; }

  // a sound drawn beforehand, played once: name (a variant is picked, never the same twice running).
  // Each time a little higher or lower (`vary`), so that nothing repeated sounds like a machine. What is tuned to the score stays in tune.
  shot(name, { gain = 0.3, rate = 1, pan = 0, lp = 0, dest = this.here, far = 0, room = 0, hall = 0, when = 0, arg = null, variant = null, secs = 0, weight = 0.9, vary = arg !== null || TUNED.has(name) ? 0 : VARY } = {}, variants = 1) {
    if (!this.free(weight)) return null; const ctx = this.ctx, now = ctx.currentTime;
    let v = variant ?? 0; if (variant === null && variants > 1) { const last = (this._last ||= {}); v = this.r.int(0, variants - 2); if (v >= (last[name] ?? 99)) v++; last[name] = v; }
    const b = this.loom.get(`${name}:${v}`, arg); if (!b) return null; if (vary) rate *= this.stray.range(1 - vary, 1 + vary);
    const t = Math.max(now, when || now), s = ctx.createBufferSource(), k = this.g(gain); s.buffer = b; s.playbackRate.value = rate; let n = s;
    if (lp) { const q = this.f('lowpass', lp); s.connect(q); n = q; } n.connect(k); let end = k;
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); k.connect(p); end = p; }
    end.connect(dest); if (far) end.connect(this.g(far, this.far)); if (room) end.connect(this.g(room, this.room)); if (hall) end.connect(this.g(hall, this.hall));
    s.start(t); const T = secs || b.duration / rate; if (secs) { k.gain.setValueAtTime(gain, t + secs - 0.08); k.gain.linearRampToValueAtTime(0, t + secs); s.stop(t + secs + 0.02); } this.hold(t + T, end); return { s, k, end: t + T };
  }
  // a loop that is only there while it is heard
  bed(name, arg, dest, { lp = 0, hp = 0, rate = 1 } = {}) {
    const R = this, ctx = this.ctx, b = { level: 0, on: null, off: 0, lp: null,
      set(v, now, tau = 0.6) {
        this.level = v;
        if (v > 0.0008 && !this.on) { const buf = R.loom.get(name, arg); if (!buf) return; const s = ctx.createBufferSource(), k = R.g(0); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; let n = s; if (lp) { this.lp = R.f('lowpass', lp); n.connect(this.lp); n = this.lp; } if (hp) { const h = R.f('highpass', hp); n.connect(h); n = h; } n.connect(k); k.connect(dest); s.start(now, R.r.next() * buf.duration); this.on = { s, k }; }
        if (!this.on) return; to(this.on.k.gain, v > 0.0008 ? v : 0, now, tau);
        if (v > 0.0008) this.off = 0; else if (!this.off) this.off = now + tau * 9; else if (now > this.off) { this.on.s.stop(); this.on.k.disconnect(); this.on = null; this.off = 0; }
      } };
    return b;
  }
}
