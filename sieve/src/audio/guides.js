// Two things to walk toward by ear. The Answer hums the chord of who you are, two of
// everything, a little apart: the closer you come the slower they beat, until beside it they
// are one. The Singular has a few notes of its own, from its seed, and calls them across the
// country, far apart, bent by the distance. After its note is taken it does not call again.
import { clamp, smooth } from '../core/math.js';
import { ranked } from '../essence/essence.js';
import { rough, near, themeOf, scaleOf, even } from './tuning.js';
import { line } from './instruments.js';
import { to } from './rack.js';

export const answerBeat = (dist) => clamp(dist / 28, 0.07, 7);

export class Guides {
  constructor(R) { this.R = R; this.r = R.r; this.answer = null; this.singAt = 0; this.motif = null; this.gone = false; }
  update(dt, s, now) {
    const R = this.R, A = s.near.answer, S = s.near.singular;
    if (A && s.world && !s.high && !(this.answer && this.answer.over !== R.over)) {      // (through the door it is another hum: what grew there is not behind glass)
      if (!this.answer) this.answer = this._hum(A.chord || s.self?.chord || [1, 0, 0, 0, 0, 0, 0, 0], now); const h = this.answer, d = Math.max(0.5, A.dist), b = answerBeat(d), lvl = Math.pow(1 / (1 + d / 26), 0.85) * (1 - smooth(260, 420, d)) * 0.13 * (1 - 0.55 * s.aboard);
      to(h.out.gain, lvl, now, 0.4); to(h.p.pan, clamp(A.pan || 0, -1, 1) * 0.9 * smooth(1, 9, d), now, 0.15); to(h.tone.frequency, clamp(5200 / (1 + d / 28), 380, 2400), now, 0.3); to(h.far.gain, clamp(0.2 + d / 90, 0.2, 1.4), now, 0.4); for (const [k, x] of h.pairs.entries()) to(x.o2.frequency, x.f + b * (1 + k * 0.27), now, 0.25);
    } else if (this.answer) { const h = this.answer; this.answer = null; h.out.gain.cancelScheduledValues(now); h.out.gain.setTargetAtTime(0, now, 0.9); for (const o of h.all) o.stop(now + 9); R.hold(now + 9, h.p, h.cuts); }
    if (S?.spec) this.setSingular(S.spec); if (S && s.world && !this.gone && !this.told && !s.high && now > this.singAt && s.mode !== 'fold') { this.singAt = now + this.r.range(24, 52) * (S.dist < 60 ? 0.6 : 1); this.call(S, s); }
  }
  _hum(chord, now) {
    const R = this.R, ctx = R.ctx, out = R.g(0), p = ctx.createStereoPanner(), tone = R.f('lowpass', 600, 0.4, out), all = [], cuts = [], T = ranked(chord), fs = []; out.connect(p); p.connect(R.over ? R.wet : R.out); const far = R.g(0.6, R.over ? R.hallIn : R.far); p.connect(far);
    for (const t of T.slice(0, 3)) { let f = near(t, fs.length ? 400 : 260); if (fs.some((x) => rough(x, f) > 0.45)) f *= 2; fs.push(f); } if (fs.length < 2) fs.push(fs[0] * 1.5);
    const pairs = fs.map((f, i) => { const m = R.g([0.5, 0.3, 0.2][i] * even(f), tone), mk = (hz) => { const o = ctx.createOscillator(); o.setPeriodicWave(R.waves.soft); o.frequency.value = hz; o.connect(m); o.start(now); all.push(o); return o; }; mk(f); return { f, o2: mk(f + 3) }; });
    const b = R.f('bandpass', fs[0] * 2, 12), g = R.g(0.9, tone); R.pink.connect(b); cuts.push([R.pink, b]); b.connect(g); return { out, p, tone, far, pairs, all, cuts, over: R.over };
  }
  setSingular(spec) { if (!spec) { this.motif = null; return; } if (this.motif?.id === spec.id) return; const th = themeOf(spec.seed, 3, 5), c = spec.chord.map((v, i) => v + (i === 0 ? 0.1 : 0)); let sc = scaleOf(c, 160, 560, 0.07); if (sc.length < 3) sc = scaleOf(c.map((v, i) => v + (i === 1 ? 0.2 : 0)), 160, 700, 0.07); this.motif = { id: spec.id, th, sc, low: spec.size > 4 }; this.gone = false; this.singAt = this.R.ctx.currentTime + 14; }
  notes(unit = 1.35) { const M = this.motif, n = []; let i = clamp(Math.round(M.sc.length * 0.45), 0, M.sc.length - 1), t = 0; M.th.steps.forEach((s, k) => { let j = i + s; if (j < 0) j = -j; if (j >= M.sc.length) j = 2 * (M.sc.length - 1) - j; i = clamp(j, 0, M.sc.length - 1); const d = M.th.beats[k] * unit * 0.8 * this.r.range(0.95, 1.06); n.push({ f: M.sc[i].f / (M.low && M.sc[i].f > 240 ? 2 : 1), t, d, v: 0.75 + 0.25 * Math.sin(Math.PI * (k + 0.6) / M.th.steps.length) }); t += d; }); return n; }
  call({ dist = 200, pan = 0 } = {}, s, o = {}) { if (!this.motif || this.gone) return; const R = this.R, k = 1 / (1 + dist / 190); if (o.when === undefined && R.ctx.currentTime < (this.calledAt || 0)) return; this.calledAt = R.ctx.currentTime + 7; line(R, o.hurry ? this.notes(0.8).slice(0, 3) : this.notes(), { when: R.ctx.currentTime + 0.1, gain: 0.06 * Math.pow(k, 0.8) + 0.006, pan: clamp(pan, -1, 1) * 0.85, dest: R.out, hall: 0.25, far: 0.35 + 1.5 * (1 - k), bright: 420 + 900 * k, wave: 'line', slide: 0.65, airy: 0.5, ...o }); }
  // you came upon where it had been: its first note, very small, close by
  trace(pan = 0) { if (!this.motif || this.gone) return; const n = this.notes(1.1)[0]; n.d = 1.6; n.v = 0.7; line(this.R, [n], { when: this.R.ctx.currentTime + 0.4, gain: 0.022, pan: pan * 0.5, dest: this.R.out, hall: 0.9, far: 0.5, bright: 900, wave: 'hum', airy: 0.9 }); }
  // it gives its note, or you leave it. stage: rung once, twice, three times
  rung(stage = 1) { this.call({ dist: 40 }, null, { gain: 0.05 + 0.015 * stage, hall: 1, bright: 900 + 200 * stage, when: this.R.ctx.currentTime + 0.9 }); this.singAt = this.R.ctx.currentTime + 40; }
  taken() { if (!this.motif) return; const R = this.R, n = this.notes(2.1); n.forEach((x, i) => { x.v *= 1 - 0.75 * i / n.length; x.f = i === n.length - 1 ? x.f / 2 : x.f; }); line(R, n, { when: R.ctx.currentTime + 1.2, gain: 0.05, hall: 1.4, bright: 520, wave: 'hum', slide: 1.1, airy: 0.9 }); this.gone = true; }
}
