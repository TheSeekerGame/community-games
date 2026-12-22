// The fork: the one act everything in the game is done by. While it is held, its note and the
// thing's own note beat against each other; as they come together the beating slows, the sway
// between the ears slows with it, and at the match everything is suddenly still and full.
// Letting go there lets the chord out. Letting go too soon is a dull knock.
//
// The beating is made, not left to two loose oscillators: those can come to rest at the
// bottom of a beat, and silence is the wrong reward. Here its depth goes as its speed does.
import { ranked } from '../essence/essence.js';
import { clamp, smooth } from '../core/math.js';
import { near as nearest, inBand, rough, even, intoHall, themeOf, scaleOf, mirror, ROOT } from './tuning.js';
import { MATERIAL, breath, hum, bend } from './instruments.js';
import { to, swell } from './rack.js';

export const beatRate = (near) => 0.18 + 7.2 * Math.pow(1 - clamp(near, 0, 1), 1.2);          // beats a second
export const beatDepth = (near) => 1 - smooth(0.86, 1, near);                                // 1 full, 0 none

// a soft struck-by-breath tone: quick to come, long to go, never a click, never a bell
export function petal(R, f, { when = 0, a = 0.09, r = 2.6, gain = 0.06, pan = 0, bright = 1800, hall = 0.8, dest = null, wave = 'soft', two = true } = {}) {
  if (!R.free(1.1)) return; const ctx = R.ctx, t = Math.max(ctx.currentTime + 0.005, when), e = R.g(0), l = R.g(gain * even(f)), p = ctx.createStereoPanner(), q = R.f('lowpass', bright, 0.4, e), T = a + r * 2.4;
  q.frequency.setValueAtTime(Math.max(f * 1.2, bright * 0.4), t); q.frequency.linearRampToValueAtTime(Math.max(f * 1.6, bright), t + a * 1.6); q.frequency.exponentialRampToValueAtTime(Math.max(f * 1.1, 300), t + T);
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.62, t + a * 0.6); e.gain.linearRampToValueAtTime(1, t + a * 1.5); e.gain.setTargetAtTime(0.0, t + a * 1.7, r * 0.42); e.gain.setValueAtTime(0, t + T); p.pan.value = clamp(pan, -1, 1); e.connect(l); l.connect(p); p.connect(dest || R.forkBus); if (hall) p.connect(R.g(hall * intoHall(f), R.hall));
  for (const d of two && !R.low ? [0, 0.21] : [0]) { const o = ctx.createOscillator(), m = R.g(d ? 0.3 : 0.85, q); o.setPeriodicWave(R.waves[wave]); o.frequency.value = f + d; o.connect(m); o.start(t); o.stop(t + T + 0.02); } R.hold(t + T, p);
}

export class Fork {
  constructor(R) { this.R = R; this.r = R.r; this.on = null; this.last = -1; this.near = 0; this.beat = { rate: 0, depth: 0, phase: 0, level: 0 }; this.walk = { i: 0, k: 0, f: 0, side: 1 }; this.shortAt = -9; }
  // target, self: chords. pan: where the thing is
  start(target, self, pan = 0) {
    if (this.on) this._quiet(0.05); const R = this.R, ctx = R.ctx, now = ctx.currentTime, T = ranked(target || [1, 0, 0, 0, 0, 0, 0, 0]), f = nearest(T[0] ?? 0, 300), out = R.g(0), p = ctx.createStereoPanner(), tone = R.f('lowpass', 1500, 0.4, out), all = [];
    out.connect(p); p.pan.value = pan * 0.3; p.connect(R.forkBus); const send = R.g(0.35, R.hall); p.connect(send); const osc = (hz, dest, wave = null) => { const o = ctx.createOscillator(); if (wave) o.setPeriodicWave(R.waves[wave]); o.frequency.value = hz; o.connect(dest); o.start(now); all.push(o); return o; };
    // three partials. The k-th beats k times as fast, as two real tones would
    const beats = [[1, 0.62, 0], [2, 0.13, -0.5], [3, 0.05, 0.5]].slice(0, R.low ? 1 : 3).map(([k, g, side]) => {
      const q = ctx.createStereoPanner(), am = R.g(0.5, R.g(g, q)), depth = R.g(0.5, am.gain), sway = R.g(side < 0 ? -0.24 : 0.24, q.pan), l = osc(beatRate(0) * k, depth); q.pan.value = side * 0.5; q.connect(tone); l.connect(sway); osc(f * k, am, k === 1 ? 'hum' : null); return { k, am, l, depth, sway, side: side < 0 ? -1 : 1 };
    });
    // the thing's second nature, under its breath, and at the match what is underneath it all
    const f2 = T[1] !== undefined ? nearest(T[1], f * 1.3) : f * 1.5, two = R.g(0, tone); osc(rough(f, f2) > 0.5 ? f2 * 2 : f2, two, 'hum'); const deep = R.g(0, tone); osc(f / 2, deep, 'sub');
    const air = R.f('bandpass', f * 2, 14), ag = R.g(0.35, tone); R.pink.connect(air); air.connect(ag);
    R.shot('tap', { gain: 0.09, dest: R.forkBus, hall: 0.1, lp: 1400 }, 4); out.gain.setTargetAtTime(0.16, now + 0.01, 0.09);
    this.on = { f, out, p, beats, two, deep, tone, air, ag, all, target: target || [], self, pan, at: now, still: 0 }; this.near = 0; this.beat.phase = 0; this.hold(0, now);
  }
  // hz: the game's own beat, if it keeps one for the eye; otherwise it follows from near
  hold(near, now = this.R.ctx.currentTime, hz = beatRate(near)) {
    const o = this.on; if (!o) return; this.near = near; const d = beatDepth(near), m = smooth(0.8, 1, near), B = this.beat;
    B.phase = (B.phase + (o.then ? (B.rate + hz) / 2 * Math.min(0.2, now - o.then) : 0)) % 1; o.then = now; B.rate = hz; B.depth = d; B.level = 1 - d * 0.5 + d * 0.5 * Math.sin(B.phase * 6.2832);     // for the eye: glow with this and it beats with the sound
    for (const b of o.beats) { to(b.l.frequency, hz * b.k, now, 0.05); to(b.am.gain, 1 - d * 0.5, now, 0.05); to(b.depth.gain, d * 0.5, now, 0.05); to(b.sway.gain, 0.24 * d * b.side, now, 0.05); }
    to(o.out.gain, 0.21 * even(o.f) * (0.72 + 0.28 * near + 0.16 * m), now, 0.1); to(o.two.gain, 0.05 + 0.16 * m, now, 0.15); to(o.deep.gain, 0.4 * m, now, 0.2); to(o.tone.frequency, 900 + 700 * near + 900 * m, now, 0.1); to(o.ag.gain, 0.5 * (1 - near * 0.7), now, 0.15);
  }
  _quiet(tau) { const o = this.on, R = this.R, now = R.ctx.currentTime; if (!o) return; this.on = null; o.out.gain.cancelScheduledValues(now); o.out.gain.setTargetAtTime(0, now, tau); const end = now + tau * 9 + 0.05; o.out.gain.setValueAtTime(0, end); for (const s of o.all) s.stop(end + 0.02); R.hold(end, o.p, [[R.pink, o.air]]); }

  cancel() { this._quiet(0.09); }                               // walked away from: it simply stops
  // let go. clean 0 .. 1; ok: was it enough
  release(clean = 0, ok = true, place = null, what = null) {
    const o = this.on, R = this.R, r = this.r, now = R.ctx.currentTime, target = o?.target || what || [1, 0, 0, 0, 0, 0, 0, 0], pan = o?.pan || 0, f = o?.f || nearest(ranked(target)[0] ?? 0, 300);
    if (!ok && now - this.shortAt < 1.2) { this._quiet(0.3); return; }     // (it has been said: not enough of you)
    if (!ok) { this._quiet(0.035); R.shot('knock', { gain: 0.44, dest: R.forkBus, room: 0.2, lp: 900, pan: pan * 0.3, rate: r.range(0.92, 1.06) }, 4); return; }
    this._quiet(0.22 + 0.25 * clean); const c = clamp(clean, 0, 1), calm = R.free(0.6), n = calm ? 2 + Math.round(3 * c) : 2, notes = this._open(target, f, n); let turn = r.int(0, 2); if (turn === this.last) turn = (turn + 1) % 3; this.last = turn;
    // which way it opens is never the same twice running: from below, from the middle, all at once
    const order = turn === 0 ? notes : turn === 1 ? notes.slice().sort((a, b) => Math.abs(Math.log2(a / f)) - Math.abs(Math.log2(b / f))) : notes, gap = turn === 2 ? 0.012 : r.range(0.045, 0.085);
    order.forEach((x, i) => petal(R, x, { when: now + 0.02 + i * gap, a: r.range(0.06, 0.1) + i * 0.014, r: (1.5 + 2.2 * c) * r.range(0.85, 1.15), gain: (0.044 + 0.066 * c) * (x < 180 ? 0.9 : 1) / (1 + i * 0.07), pan: pan * 0.4 + (i / Math.max(1, n - 1) - 0.5) * (0.5 + 0.9 * c) * (i % 2 ? 1 : -1), bright: 1100 + 1500 * c, hall: 0.55 + 0.75 * c }));
    if (!calm) return;
    hum(R, f / 2 > 90 ? f / 2 : f, { when: now + 0.02, a: 0.16, h: 0.15, r: 1.6 + 2.4 * c, gain: 0.07 * (0.4 + 0.6 * c), hall: 0.4, dest: R.forkBus });
    if (c > 0.35) { breath(R, f * 2, { when: now + 0.02, a: 0.28, h: 0.1, r: 1.2 + 1.8 * c, gain: 0.045 * c, q: 7, loosen: true, hall: 1.2, dest: R.forkBus, pan: pan * 0.4 }); }
    // clean enough, and the thing answers in its own voice; rarely, the whole place does
    if (c > 0.8) { const t = ranked(target)[0] ?? 0, g = nearest(t, 520); (g > 240 ? MATERIAL[t] : hum)(R, g, { when: now + 0.35, a: 0.9, h: 0.5, r: 4.5, gain: 0.034 * c, hall: 1.4, pan: -pan * 0.5 + r.range(-0.3, 0.3), bright: 1800, vowel: 0.6 }); }
    if (c > 0.93 && place && r.chance(0.12)) ranked(place).slice(0, 3).forEach((t, i) => petal(R, nearest(t, 420), { when: now + 1.5 + i * 0.3, a: 0.5, r: 3, gain: 0.02, pan: (i - 1) * 0.9, hall: 1.8, bright: 1100 }));
  }
  _open(chord, f, n) {                                           // the thing's chord, spread upward from its own note without crowding
    const T = ranked(chord), o = [f]; const all = []; for (const [i, t] of T.entries()) for (const x of inBand(t, f * 0.98, 1500)) all.push({ x, w: i * 0.35 + Math.abs(Math.log2(x / (f * 2.2))) * 0.5 }); if (T.length < 3) for (const h of [2, 3, 4]) all.push({ x: f * h, w: 1 + h * 0.3 });
    all.sort((a, b) => a.w - b.w); for (const { x } of all) if (o.length < n && !o.some((y) => Math.abs(y - x) < 1 || rough(x, y) > 0.42)) o.push(x); return o.sort((a, b) => a - b);
  }
  // you are not enough of what it asks for. The beating slows, almost stands, and cannot; and what is missing is heard, hollow
  short(tone = null, pan = 0) {
    const o = this.on, R = this.R, now = R.ctx.currentTime; this.shortAt = now; if (o) { this.on = null; pan = o.pan; const T = 2.1; for (const b of o.beats) { for (const [q, v, k] of [[b.l.frequency, 0.55 * b.k, 0.3], [b.am.gain, 0.72, 0.4], [b.depth.gain, 0.28, 0.4]]) { q._to = undefined; q.setTargetAtTime(v, now, k); } b.l.frequency.setTargetAtTime(2.6 * b.k, now + 1.25, 0.25); }
      for (const g of [o.two, o.deep]) g.gain.setTargetAtTime(0, now, 0.25); o.tone.frequency.setTargetAtTime(620, now + 0.6, 0.5); o.out.gain.setTargetAtTime(0, now + 1.15, 0.3); o.out.gain.setValueAtTime(0, now + T + 1.6); for (const s of o.all) s.stop(now + T + 1.65); R.hold(now + T + 1.6, o.p, [[R.pink, o.air]]); }
    if (tone === null || tone === undefined) return; const f = nearest(tone, 400), w = now + (o ? 0.9 : 0.05); breath(R, f, { when: w, a: 0.8, h: 0.3, r: 2.2, gain: 0.05, q: 30, hall: 1.1, pan: pan * 0.4, dest: R.forkBus }); bend(R, f, f * 0.972, { when: w + 0.1, a: 0.7, h: 0.1, r: 1.7, at: 1.1, over: 0.5, gain: 0.016, bright: 700, hall: 0.9, pan: pan * 0.4, wave: 'hum', dest: R.forkBus });
  }
  // a push with nothing in front of it: one low wave, going outward. Nothing is done more often, so it is a tune:
  // each push is the next note of your own theme, on what you and this place are made of; and now and then a hill has the one after it.
  //   who: { seed, you, place (chords), trees 0..1, wide (heard across the valley), clash(f) 0..1 }
  out({ seed = 1, you = null, place = null, trees = 0, wide = 0, clash = null } = {}) {
    const R = this.R, r = this.r, ctx = R.ctx, now = ctx.currentTime + 0.01, over = R.over, W = this.walk, calm = R.free(0.55), y = you || [1, 0, 0, 0, 0, 0, 0, 0], sc = scaleOf(y.map((v, i) => v * 0.6 + (place?.[i] || 0) * 0.4 + (i === 0 ? 0.14 : i === 1 ? 0.1 : 0)), 160, 420, 0.05), n = sc.length;
    if (W.seed !== seed) { W.seed = seed; W.theme = themeOf(seed); W.k = 0; W.i = n >> 1; } const step = () => { const s = W.theme.steps[W.k++ % W.theme.steps.length] || r.sign(), at = Math.min(W.i, n - 1); let i = at + s; if (i < 0) i = -i; if (i >= n) i = 2 * (n - 1) - i; i = clamp(i, 0, n - 1); if (sc[i].f === W.f || clash?.(sc[i].f) > 0.6) i = i + 1 < n && sc[i + 1].f !== W.f ? i + 1 : i > 0 && sc[i - 1].f !== W.f ? i - 1 : i; W.i = i; return W.f = sc[i].f; };
    const f0 = W.at0 = step(), f = over ? mirror(f0) : f0, many = W.many = Math.max(0, (W.many || 0) - (now - (W.t ?? now)) / 6) + 1, big = r.range(0.88, 1.08) * Math.max(0.6, 1 - 0.055 * (many - 1)), o = ctx.createOscillator(), e = R.g(0), p = R.g(1, R.forkBus), T = 2.6, low = ROOT * (over ? 1 : r.pick([1, 1, 1.5])), fall = r.range(0.42, 0.68); W.side = -W.side; W.t = now;          // (one after another they come softer: the ear is there already)
    // the push itself
    o.setPeriodicWave(R.waves.sub); o.frequency.setValueAtTime(low * r.range(2.1, 2.7), now); o.frequency.exponentialRampToValueAtTime(low, now + fall); o.connect(e); e.connect(p); p.connect(R.g(0.5, R.hall)); p.connect(R.g(0.7, R.far)); e.gain.setValueAtTime(0, now); e.gain.linearRampToValueAtTime(0.19 * big, now + 0.07); e.gain.setTargetAtTime(0, now + 0.1, r.range(0.28, 0.38)); e.gain.setValueAtTime(0, now + T); o.start(now); o.stop(now + T + 0.02); R.hold(now + T, p);
    // the air it moves, from here to both sides, one a little before the other
    for (const s of [-1, 1]) { const late = s === W.side ? r.range(0.02, 0.07) : 0, t = now + late, top = r.range(820, 1350), q = R.f('lowpass', 160, 0.6), g = R.g(0), pn = ctx.createStereoPanner(); R.pink.connect(q); q.connect(g); g.connect(pn); pn.connect(R.forkBus); pn.connect(R.g(0.5, R.far)); q.frequency.setValueAtTime(140, now); q.frequency.exponentialRampToValueAtTime(top, t + r.range(0.24, 0.36)); q.frequency.exponentialRampToValueAtTime(170, t + r.range(1.3, 1.8)); pn.pan.setValueAtTime(0, now); pn.pan.linearRampToValueAtTime(s * r.range(0.8, 1), t + r.range(0.6, 0.9)); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.17 * big, t + 0.17); g.gain.setTargetAtTime(0, t + 0.21, r.range(0.3, 0.42)); g.gain.setValueAtTime(0, now + T); R.hold(now + T, pn, [[R.pink, q]]); }
    // the fork's own note, going out after it
    petal(R, f, { when: now + 0.01, a: 0.06, r: r.range(1.3, 1.9), gain: 0.075 * big, pan: -0.18 * W.side, bright: r.range(950, 1400), hall: 0.9, wave: 'hum' }); if (!calm) return;
    petal(R, f * 1.5 > 520 ? f / 2 : f * (r.chance(0.5) ? 1.5 : 2), { when: now + r.range(0.1, 0.2), a: 0.14, r: 1.4, gain: 0.02 * big, pan: 0.35 * W.side, bright: 1300, hall: 1.2 });
    // what it passes through, away from you
    if (trees > 0.08 && !over) { const h = R.f('highpass', 1700), l = R.f('lowpass', 4600, 0.3), g = R.g(0), pn = ctx.createStereoPanner(), t = now + 0.22; R.pink.connect(h); h.connect(l); l.connect(g); g.connect(R.g(0.05 * Math.min(1, trees * 1.4) * big, pn)); pn.connect(R.forkBus); pn.pan.setValueAtTime(-0.3 * W.side, t); pn.pan.linearRampToValueAtTime(0.7 * W.side, t + 1.5); l.frequency.setValueAtTime(4600, t); l.frequency.exponentialRampToValueAtTime(1900, t + 1.6); g.gain.setValueCurveAtTime(swell(0.3, 0.1, 1.5), t, 1.9); R.hold(t + 1.95, pn, [[R.pink, h]]); }
    // and a hill, sometimes, has the next note already
    if (!over && (wide || r.chance(0.4))) { const m = wide ? 3 : r.chance(0.2) ? 2 : 1; let at = now + r.range(0.95, 1.5); for (let i = 0; i < m; i++) { const x = step(); petal(R, x * 2 < 640 ? x * 2 : x, { when: at, a: 0.3, r: 2.4, gain: 0.013 * (wide ? 1.7 : 1), pan: r.range(0.4, 0.95) * r.sign(), bright: 900, hall: 1.9 }); at += r.range(0.5, 0.9); } }
  }
}
