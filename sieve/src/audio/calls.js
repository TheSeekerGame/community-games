// What creatures say. A voice is read off the body: size gives the pitch and the length, the
// chord gives the mouth, the kind of animal gives the manner. The same animal always speaks
// the same way, never twice exactly. Every voice sits on a tone it is made of.
import { clamp, lerp } from '../core/math.js';
import { Rng } from '../core/hash.js';
import { ranked } from '../essence/essence.js';
import { near } from './tuning.js';

const BRIGHT = [0.1, 0.35, 0.5, 0.4, 0.75, 0.9, 0.2, 1];         // how open each nature makes a mouth
// manner: pitch by size, notes, length, silence between, how far the pitch travels, breath, colour, how loud
const MANNER = {
  grazer: (q, z) => ({ f: 205 / z ** 0.72, n: q.int(1, 2), d: 0.8 + z * 0.3, gap: 0.5, bend: [-0.14, 0, -0.2], air: 0.35, wave: 'voice', lvl: 0.2, form: 1 }),
  critter: (q, z) => ({ f: 520 / z ** 0.55, n: q.int(2, 6), d: q.range(0.06, 0.14), gap: q.range(0.07, 0.22), bend: q.pick([[-0.12, 0.1, 0], [0.16, 0, -0.1], [0, 0.12, 0]]), air: 0.15, wave: 'soft', lvl: 0.075, form: 0 }),
  stalker: (q, z) => ({ f: 92 / z ** 0.35, n: 1, d: q.range(2, 3.4), gap: 1, bend: [-0.1, 0.05, -0.16], air: 0.7, wave: 'bow', lvl: 0.16, form: 1, purr: q.range(17, 26) }),
  flyer: (q, z) => ({ f: 980 / z ** 0.6, n: q.int(1, 4), d: q.range(0.2, 0.55), gap: q.range(0.12, 0.4), bend: q.pick([[0.2, 0, -0.16], [-0.16, 0.04, 0.1], [0, 0.14, -0.2]]), air: 0.3, wave: 'soft', lvl: 0.075, form: 0, flock: true }),
  drifter: (q, z) => ({ f: 520 / z ** 0.4, n: q.int(2, 3), d: q.range(1.8, 3.2), gap: 0.1, bend: [-0.03, 0, 0.03], air: 1, wave: 'hum', lvl: 0.1, form: 0, walk: true }),
  giant: (q, z) => ({ f: clamp(2300 / z, 44, 96), n: q.int(1, 2), d: q.range(4, 6.5), gap: q.range(1, 2.4), bend: [-0.08, 0.02, -0.16], air: 0.5, wave: 'voice', lvl: 0.36, form: 1 }),
  leviathan: (q, z) => ({ f: clamp(3600 / z, 110, 330), n: q.int(2, 4), d: q.range(1.8, 3.8), gap: 0.3, bend: [-0.3, 0.1, -0.35], air: 0.3, wave: 'line', lvl: 0.17, form: 0, walk: true }),
  fish: () => null,
};
export function voiceOf(spec) {
  const q = new Rng(spec.seed ?? spec.id, 'voice'), z = Math.max(spec.swarm ? 0.45 : 0.1, spec.size || 1), m = (MANNER[spec.role] || MANNER.grazer)(q, z); if (!m) return null;
  const T = ranked(spec.chord), top = T[0] ?? 0, open = spec.chord.reduce((s, v, i) => s + v * BRIGHT[i], 0), k = clamp(1.25 - 0.18 * Math.log2(1 + z), 0.5, 1.2);
  return { ...m, f: near(top, m.f), second: T[1] !== undefined ? near(T[1], m.f * 1.2) : near(top, m.f) * 1.5, f1: lerp(280, 760, open) * k, f2: lerp(760, 1900, open) * k * q.range(0.85, 1.15), size: z, dim: spec.temper === 'shy' ? 0.7 : 1, rest: q.range(11, 38) * (spec.role === 'giant' ? 2.2 : 1) };
}

export class Calls {
  constructor(R) { this.R = R; this.r = R.r; this.seen = new Map(); this.voices = new Map(); this.farAt = 20; this.world = null; this.fauna = []; }
  setWorld(w, eco) { this.world = w; this.seen.clear(); this.voices.clear(); this.fauna = (eco?.fauna || []).filter((f) => f.veil < 0 && !f.pod); this.farAt = this.R.ctx.currentTime + this.r.range(12, 30); }
  voice(spec) { const k = spec.id ?? spec.seed; let v = this.voices.get(k); if (v === undefined) { v = voiceOf(spec); this.voices.set(k, v); } return v; }

  // near: [{ dist, pan, spec, call }]. call: a number that changes, or true, when it speaks. If it is left out, they speak when they like.
  update(near, now, s) {
    for (const c of near) {
      if (!c?.spec) continue; const key = c.being?.id ?? c.id ?? c.spec.id, o = this.seen.get(key); if (!o) { this.seen.set(key, { call: c.call, next: now + this.r.range(2, 12), at: now }); if (c.call === true) this.speak(c.spec, c); continue; } o.at = now;
      if (c.call !== undefined && c.call !== null) { if (c.call !== o.call) { if (c.call) this.speak(c.spec, c); o.call = c.call; } } else if (now > o.next) { const v = this.voice(c.spec); o.next = now + (v?.rest || 30) * this.r.range(0.6, 1.5); this.speak(c.spec, c); }
    }
    if (this.seen.size > 40) for (const [k, o] of this.seen) if (now - o.at > 60) this.seen.delete(k);
    // and now and then, from somewhere out there, something you will not see
    if (now > this.farAt) { const w = this.world, h = s.clock.hour; this.farAt = now + this.r.range(24, 75) / (w ? 0.5 + w.life : 1); if (w && !s.high && !s.aboard && !(s.other > 0.2) && s.player.height < 150 && s.player.underwater < 0.5 && s.weather.storm < 0.5 && this.fauna.length) { const l = this.fauna.map((f) => (f.role === 'leviathan' && !s.near.water ? 0 : f.night === (h === 'night' || h === 'dusk') ? 2.5 : 0.7)), f = this.fauna[this.r.weighted(l)]; this.speak(f, { dist: this.r.range(110, 420) * (f.role === 'giant' ? 2.5 : 1), pan: this.r.range(-0.9, 0.9) }); } }
  }
  speak(spec, { dist = 10, pan = 0, startle = false, quiet = 1 } = {}) {
    const R = this.R, r = this.r, v = this.voice(spec), now = R.ctx.currentTime;
    if (!v) { R.shot('plop', { gain: 0.1 / (1 + dist / 6), pan, dest: R.out }, 3); return; }
    this._sing(v, now + 0.03, dist, pan, quiet, startle, 1);
    if (v.flock && dist < 200 && !startle) for (let i = 0, n = r.int(0, 3); i < n; i++) this._sing(v, now + r.range(0.25, 1.8), dist * r.range(1.1, 1.8), clamp(pan + r.range(-0.4, 0.4), -1, 1), quiet * 0.7, false, r.range(0.96, 1.05));
    else if ((spec.herd?.[1] || 1) > 3 && r.chance(0.35)) this._sing(v, now + r.range(1.2, 3.4), dist * 1.5, clamp(pan + r.range(-0.5, 0.5), -1, 1), quiet * 0.6, false, r.range(0.95, 1.06));
  }
  _sing(v, t, dist, pan, quiet, startle, detune) {
    const R = this.R, r = this.r; if (!R.free(v.size > 9 ? 1.1 : 0.7)) return; const ctx = R.ctx, ref = 5 + v.size * 4.5, lvl = 0.6 * v.lvl * v.dim * quiet * ref / (ref + dist) * (startle ? 1.15 : 1), cuts = []; if (lvl < 0.0012) return;
    const n = startle ? Math.min(2, v.n) : Math.max(1, v.n + r.int(-1, 1) * (v.n > 2 ? 1 : 0)), env = R.g(0), damp = R.f('lowpass', clamp(9000 / (1 + dist / 32), 260, 9000), 0.3), out = R.g(lvl), p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1) * 0.9; env.connect(damp); damp.connect(out); out.connect(p); p.connect(R.out); p.connect(R.g(clamp(0.15 + dist / 90, 0.15, 1.5) * (v.size > 9 ? 1 : 0.8), R.far));
    const o = ctx.createOscillator(); o.setPeriodicWave(R.waves[v.wave]); let head = env; if (v.purr) { const am = R.g(0.55, env), l = ctx.createOscillator(), d = R.g(0.45, am.gain); l.frequency.value = v.purr * r.range(0.92, 1.08); l.connect(d); l.start(t); this._stop = l; head = am; }
    if (v.form) { const b = R.f('lowpass', Math.max(170, v.f * 2.4), 0.4, head), f1 = R.f('bandpass', v.f1, 3), g1 = R.g(0.9, head), f2 = R.f('bandpass', v.f2, 5), g2 = R.g(0.4, head); o.connect(b); o.connect(f1); f1.connect(g1); o.connect(f2); f2.connect(g2); f1.frequency.setValueAtTime(v.f1 * 0.7, t); f1.frequency.linearRampToValueAtTime(v.f1 * 1.1, t + v.d * 0.4); f1.frequency.linearRampToValueAtTime(v.f1 * 0.75, t + v.d); } else o.connect(R.g(0.8, head));
    let bp = null; if (v.air > 0.1 && !R.low) { bp = R.f('bandpass', v.f * (v.form ? 3 : 1), v.form ? 1.4 : 9); const g = R.g(v.air * (v.form ? 0.6 : 1.5), head); R.pink.connect(bp); cuts.push([R.pink, bp]); bp.connect(g); }
    let x = t, f = v.f * detune; for (let i = 0; i < n; i++) {
      const d = v.d * r.range(0.85, 1.2) * (startle ? 0.5 : 1), b = v.bend, k = (startle ? 1.22 : 1) * (1 + r.range(-0.015, 0.015)), base = v.walk ? (i % 2 ? v.second * detune : f) : f * (i === n - 1 && n > 2 ? 0.94 : 1);
      const M = 28, C = new Float32Array(M), at = r.range(0.28, 0.46), q1 = r.range(3, 7), q2 = r.next() * 6; for (let j = 0; j < M; j++) { const y = j / (M - 1), e = y < at ? 0.5 - 0.5 * Math.cos(Math.PI * y / at) : 0.5 - 0.5 * Math.cos(Math.PI * (y - at) / (1 - at)); C[j] = base * k * (1 + (y < at ? b[0] + (b[1] - b[0]) * e : b[1] + (b[2] - b[1]) * e) + (d > 0.4 ? 0.006 * Math.sin(y * d * q1 * 6.28 + q2) * y + 0.004 * Math.sin(y * 31 + q2) : 0)); }
      if (i === 0) o.frequency.value = C[0]; o.frequency.setValueCurveAtTime(C, x, d * 0.995);     // (curved, and never quite steady: a throat, not a ruler)
      const a = Math.min(d * 0.35, 0.9); env.gain.setValueAtTime(0, x); env.gain.linearRampToValueAtTime(1 - i * 0.08, x + a); env.gain.linearRampToValueAtTime(0.7, x + d * 0.6); env.gain.linearRampToValueAtTime(0, x + d); if (bp) bp.frequency.setTargetAtTime(base * (v.form ? 3 : 1), x, 0.1); x += d + v.gap * r.range(0.8, 1.25);
    }
    o.start(t); o.stop(x + 0.05); this._stop?.stop(x + 0.05); this._stop = null; R.hold(x + 0.05, p, cuts);
  }
}
