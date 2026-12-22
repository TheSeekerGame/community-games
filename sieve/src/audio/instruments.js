// What the score is played on. Each instrument is a function (rack, pitch, how) that sounds
// one long note and forgets about it. how: { when, a, h, r (swell in, hold, let go, seconds),
// gain, pan, hall (how much of it is far), bright (Hz, the top of its colour), dest, wide,
// back (the other way round: r seconds of growing, and shut in a) }.
// There are no attacks here: everything swells, like something breathing or a bow on glass.
// The eight natures each have a material of their own (MATERIAL), so a chord is heard as
// tones and as what they are made of. The player's own notes are always a voice.
import { swell, backward } from './rack.js';
import { even, intoHall } from './tuning.js';
import { STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from '../essence/tones.js';

const DEF = { a: 5, h: 5, r: 9, gain: 0.05, pan: 0, hall: 0.6, bright: 1200 };
// the shared end of a note: shape, place, the way to the room. Returns the node to play into.
function end(R, f, o, cuts, trim = 1) {
  const now = R.ctx.currentTime, t = Math.max(now + 0.01, o.when ?? now), T = o.a + o.h + o.r, env = R.g(0), lvl = R.g(o.gain * trim * even(f)), p = R.ctx.createStereoPanner();
  env.gain.setValueCurveAtTime((o.back ? backward : swell)(o.a, o.h, o.r), t, T); p.pan.value = Math.max(-1, Math.min(1, o.pan));
  env.connect(lvl); lvl.connect(p); p.connect(o.dest || R.voices); if (o.hall) p.connect(R.g(o.hall * intoHall(f), R.hall)); if (o.far) p.connect(R.g(o.far, R.far));
  R.hold(t + T, p, cuts); return { env, t, T, stop: t + T + 0.05 };
}
const osc = (R, e, f, wave, cents = 0) => { const s = R.ctx.createOscillator(); if (wave) s.setPeriodicWave(R.waves[wave]); s.frequency.value = f; s.detune.value = cents; s.start(e.t); s.stop(e.stop); return s; };
const full = (o) => { const x = { ...DEF, ...o }; return x; };

// soft and plain, two of them a hair apart, its colour opening as it swells and closing after
export function pad(R, f, o) {
  o = full(o); const e = end(R, f, o, null, 0.62), q = R.f('lowpass', o.bright * 0.5, 0.4, e.env), c = Math.max(o.bright, f * 1.6), k = 0.09 + 0.12 * R.r.next();
  if (o.back) { q.frequency.setValueAtTime(Math.max(160, c * 0.3), e.t); q.frequency.exponentialRampToValueAtTime(c, e.t + e.T); } else { q.frequency.setValueAtTime(Math.max(180, c * 0.45), e.t); q.frequency.linearRampToValueAtTime(c, e.t + o.a * 1.2); q.frequency.exponentialRampToValueAtTime(Math.max(160, c * 0.38), e.t + e.T); }
  osc(R, e, f, o.wave || 'pad').connect(R.g(1.25, q)); if (!R.low) osc(R, e, f + k, o.wave || 'pad').connect(R.g(0.5, q));
}
// stone: nearly a pure tone, with another so close that they take half a minute to pass each other
export function hum(R, f, o) { o = full(o); const e = end(R, f, o, null, 0.8); osc(R, e, f, 'hum').connect(R.g(1.25, e.env)); if (!R.low) osc(R, e, f + 0.04 + 0.05 * R.r.next(), 'hum').connect(R.g(0.5, e.env)); }
// water: the pad, its colour rising and falling with a tide
export function tide(R, f, o) {
  o = full(o); const cuts = [], e = end(R, f, o, cuts, 0.7), q = R.f('lowpass', Math.max(o.bright * 0.62, f * 1.3), 1.1, e.env), s = R.sway[R.r.int(0, 2)], k = R.g(900, q.detune); s.connect(k); cuts.push([s, k]);
  osc(R, e, f, 'pad', -1).connect(R.g(1.25, q)); if (!R.low) osc(R, e, f, 'pad', 5).connect(R.g(0.5, q));
}
// a mouth, far away. vowel 0 closed (mm) .. 1 open (ah)
const VOWEL = [[250, 620, 0.10], [330, 760, 0.20], [430, 860, 0.34], [560, 980, 0.5], [660, 1080, 0.6]];
export function voice(R, f, o) {
  o = full(o); const v = Math.max(0, Math.min(3.999, (o.vowel ?? 0.4) * 4)), i = v | 0, x = v - i, V = (k) => VOWEL[i][k] * (1 - x) + VOWEL[i + 1][k] * x;
  // (a note with a partial on the mouth's own resonance would leap out: held back by as much)
  let loud = 0; for (let n = 1; n < 9; n++) { const h = n * f, z = (F, Q) => 1 / Math.hypot(1, Q * (h / F - F / h)); loud += (n ** -1.12 * (0.5 / (1 + (h / Math.max(240, f * 1.15)) ** 2) + 0.95 * z(V(0), 2.2) + V(2) * z(V(1), 5))) ** 2; }
  const cuts = [], e = end(R, f, o, cuts, 1.75 / Math.sqrt(loud));
  const lid = R.f('lowpass', Math.max(f * 1.6, o.bright * 1.1), 0.4, e.env), body = R.f('lowpass', Math.max(240, f * 1.15), 0.3), b = R.g(0.5, lid), f1 = R.f('bandpass', V(0), 2.2), g1 = R.g(0.95, lid), f2 = R.f('bandpass', V(1), 5), g2 = R.g(V(2), lid); body.connect(b); f1.connect(g1); f2.connect(g2);
  const n = R.low ? 1 : o.wide === false ? 2 : 3;
  for (let j = 0; j < n; j++) { const s = osc(R, e, f, 'voice', n === 1 ? 0 : [-5, 6, 0.5][n === 2 ? j * 2 : j]), u = R.vib[(j + (o.i || 0)) % 3], d = R.g(1, s.detune); u.connect(d); cuts.push([u, d]); const m = R.g(n === 1 ? 1.25 : [0.34, 0.3, 0.85][n === 2 ? j * 2 : j]); s.connect(m); m.connect(body); m.connect(f1); m.connect(f2); }
}
// breath with a pitch in it: air through two narrow places
export function breath(R, f, o) {
  o = full(o); const cuts = [], e = end(R, f, o, cuts, 46 * Math.sqrt((o.q ?? 24) / 24)), a = R.f('bandpass', f, o.q ?? 24), b = R.f('bandpass', f, (o.q ?? 24) * 0.6), c = R.f('bandpass', f * 2, 18), k = R.g(0.3, e.env), n = R.g(1); R.pink.connect(n); cuts.push([R.pink, n]);
  n.connect(a); a.connect(b); b.connect(e.env); if (!R.low) { n.connect(c); c.connect(k); }
  if (o.loosen) { a.Q.setValueAtTime(o.q ?? 24, e.t + o.a); a.Q.exponentialRampToValueAtTime(1.2, e.t + e.T); b.Q.setValueAtTime(14, e.t + o.a); b.Q.exponentialRampToValueAtTime(0.8, e.t + e.T); }
}
// wind that has found a hollow: breath, and a whistle inside it that leans a little
export function air(R, f, o) {
  o = full(o); breath(R, f, { ...o, q: 42, gain: o.gain * 0.8 }); if (R.low) return; const cuts = [], e = end(R, f, o, cuts, 0.7), s = osc(R, e, f * 0.986, null); s.frequency.setTargetAtTime(f, e.t + o.a * 0.4, o.a * 0.4); const m = R.g(0.62, e.env), d = R.g(0.55, m.gain); R.bowing.connect(d); cuts.push([R.bowing, d]); s.connect(m);
}
// glass under a wet finger
export function glass(R, f, o) {
  o = full(o); const cuts = [], e = end(R, f, o, cuts, 0.6), m = R.g(0.86, e.env), d = R.g(0.26, m.gain); R.bowing.connect(d); cuts.push([R.bowing, d]);
  osc(R, e, f, null).connect(m); osc(R, e, f + 0.16 + 0.3 * R.r.next(), null).connect(R.g(0.5, m)); if (!R.low && f < 900) osc(R, e, f * 2, null).connect(R.g(0.09, m));
  if (!R.low) { const q = R.f('bandpass', f * 2, 30), g = R.g(0.5, e.env); R.pink.connect(q); cuts.push([R.pink, q]); q.connect(g); }
}
// gut and wood, low and slow, several bows
export function bow(R, f, o) {
  o = full(o); const cuts = [], e = end(R, f, o, cuts, 0.66), q = R.f('lowpass', Math.max(f * 2.2, o.bright * 0.62), 0.5), w = R.f('peaking', 285, 1.1, e.env); w.gain.value = 5; const m = R.g(0.84, w), d = R.g(0.22, m.gain); R.bowing.connect(d); cuts.push([R.bowing, d]); q.connect(m);
  for (const [c, k, w] of R.low ? [[0, 0, 1.2]] : [[-1, 0, 1.2], [7, 1, 0.5]]) { const s = osc(R, e, f, 'bow', c), u = R.g(0.45, s.detune); R.vib[k].connect(u); cuts.push([R.vib[k], u]); s.connect(R.g(w, q)); }
}
// something charged: a thin tone that will not keep still
export function quiver(R, f, o) {
  o = full(o); const cuts = [], e = end(R, f, o, cuts, 1.05), m = R.g(0.62, e.env), d = R.g(0.75, m.gain); R.quiver.connect(d); cuts.push([R.quiver, d]); osc(R, e, f, 'soft').connect(m); if (!R.low) { osc(R, e, f, 'soft', 6).connect(R.g(0.6, m)); if (f < 700) osc(R, e, f * 2, null).connect(R.g(0.11, e.env)); }
}
// a string struck by felt in another room. The only thing in the music that begins
export function felt(R, f, { when = 0, gain = 0.1, pan = 0, hall = 0.9, bright = 1500, dest = null } = {}) {
  const BASE = [110.25, 165.375, 220.5, 330.75, 441, 661.5], b = BASE.reduce((m, x) => Math.abs(Math.log2(x / f)) < Math.abs(Math.log2(m / f)) ? x : m);
  return R.shot('felt', { arg: b, rate: f / b, gain: gain * even(f) * 0.9, pan, hall: hall * intoHall(f), lp: bright, dest: dest || R.voices, when, weight: 1 });
}
// one tone that goes from one pitch to another: `at` seconds in it leaves, and is there about three times `over` later
export function bend(R, from, to, o) {
  o = full(o); const e = end(R, to, o, null, 0.8), q = R.f('lowpass', Math.max(o.bright, to * 1.4), 0.4, e.env), at = e.t + (o.at ?? o.a), k = o.over ?? 0.2; for (const [c, g] of R.low ? [[0, 1.2]] : [[0, 1.05], [5, 0.45]]) { const s = osc(R, e, from, o.wave || 'soft', c); s.frequency.setValueAtTime(from, e.t); s.frequency.setTargetAtTime(to, at, k); s.connect(R.g(g, q)); }
}
// one long line: a single voice that slides from note to note and never quite stops.
// notes: [{ f, t (seconds from the start), d (length), v (0..1) }]
export function line(R, notes, { when, gain = 0.06, pan = 0, hall = 0.9, bright = 1300, slide = 0.22, wave = 'line', dest = null, far = 0, airy = 0.25, trim = 1 } = {}) {
  if (!notes.length) return null; const ctx = R.ctx, t0 = Math.max(ctx.currentTime + 0.02, when ?? 0), last = notes[notes.length - 1], T = last.t + last.d + 3.4, cuts = [];
  const env = R.g(0), lvl = R.g(gain * trim * 0.8), p = ctx.createStereoPanner(), q = R.f('lowpass', bright * 0.7, 0.5, env); p.pan.value = pan; env.connect(lvl); lvl.connect(p); p.connect(dest || R.voices); if (hall) p.connect(R.g(hall, R.hall)); if (far) p.connect(R.g(far, R.far));
  const S = [-3.5, 4].slice(0, R.low ? 1 : 2).map((c, k) => { const s = ctx.createOscillator(); s.setPeriodicWave(R.waves[wave]); s.detune.value = c; const u = R.g(0, s.detune); R.vib[k].connect(u); cuts.push([R.vib[k], u]); s.connect(R.g([1.2, 0.5][k], q)); s.start(t0); s.stop(t0 + T + 0.05); return { s, u }; });
  let bp = null; if (airy && !R.low) { bp = R.f('bandpass', notes[0].f, 9); const g = R.g(airy * 2.2, env); R.pink.connect(bp); cuts.push([R.pink, bp]); bp.connect(g); }
  notes.forEach((n, i) => {
    const a = t0 + n.t, pk = n.v * even(n.f), pv = notes[i - 1], join = pv && n.t - (pv.t + pv.d) < 0.3;
    for (const { s, u } of S) { if (i === 0) s.frequency.setValueAtTime(n.f * 0.985, a); s.frequency.setTargetAtTime(n.f, i ? a - slide * 0.5 : a, slide * (join || !i ? 0.42 : 0.05)); u.gain.setTargetAtTime(0, a - 0.05, 0.12); if (n.d > 1.4) u.gain.setTargetAtTime(1.1, a + n.d * 0.38, 0.6); }
    if (bp) bp.frequency.setTargetAtTime(n.f, a, 0.1);
    env.gain.setTargetAtTime(pk * 0.55, a, join ? 0.22 : 0.34); env.gain.setTargetAtTime(pk, a + n.d * 0.28, n.d * 0.2); env.gain.setTargetAtTime(pk * 0.42, a + n.d * 0.78, n.d * 0.14);
    q.frequency.setTargetAtTime(Math.max(n.f * 1.5, bright), a + n.d * 0.2, n.d * 0.25); q.frequency.setTargetAtTime(Math.max(n.f * 1.2, bright * 0.6), a + n.d * 0.8, n.d * 0.2);
  });
  const e = t0 + last.t + last.d; env.gain.setTargetAtTime(0, e, 0.55); env.gain.setValueAtTime(0, t0 + T); R.hold(t0 + T, p, cuts); return { end: t0 + T, p };
}

export const MATERIAL = []; MATERIAL[STILL] = hum; MATERIAL[TIDE] = tide; MATERIAL[EMBER] = voice; MATERIAL[HAZE] = breath; MATERIAL[GALE] = air; MATERIAL[GLASS] = glass; MATERIAL[LOAM] = bow; MATERIAL[SPARK] = quiver;
export const VOICES = { pad, hum, tide, voice, breath, air, glass, bow, quiver };
