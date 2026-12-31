// The place itself: wind, what falls, water against its edge, thunder, small things singing,
// the inside of the sea. Levels follow the state the game gives; the details are its own.
// The wind's hollows sit on the world's own tones and move between them.
import { clamp, damp, lerp, smooth } from '../core/math.js';
import { Rng, hash2 } from '../core/hash.js';
import { ranked } from '../essence/essence.js';
import { near } from './tuning.js';
import { swell, to } from './rack.js';
import { skyOf } from '../gfx/skies.js';

const gust = (t, k) => 0.5 + 0.5 * (0.5 * Math.sin(t * 0.29 + k) + 0.3 * Math.sin(t * 0.71 + k * 2.3) * Math.sin(t * 0.113 + k) + 0.2 * Math.sin(t * 1.63 + k * 3.7));

export class Outside {
  constructor(R) {
    this.R = R; this.r = R.r; const P = R.ctx.createStereoPanner.bind(R.ctx), g = (d) => R.g(0, d);
    const body = R.f('lowpass', 240, 0.6), bg = g(R.out), bh = R.f('highpass', 75, 0.6); this.vBody = R.valve(R.brown, bh); bh.connect(body); body.connect(bg); this.body = { f: body, g: bg };
    this.howl = [-0.55, 0.55].map((pan) => { const f = R.f('bandpass', 330, 3.5), v = g(), p = P(); p.pan.value = pan; f.connect(v); v.connect(p); p.connect(R.out); return { f, g: v, at: 0, v: R.valve(R.pink, f) }; });
    const lh = R.f('highpass', 1500), ll = R.f('lowpass', 5200, 0.3), lg = g(R.out); this.vLeaf = R.valve(R.pink, lh); lh.connect(ll); ll.connect(lg); this.leaf = { g: lg, f: ll };
    const rf = R.f('bandpass', 500, 0.8), rg = g(R.here); this.vRush = R.valve(R.pink, rf); rf.connect(rg); this.rush = { f: rf, g: rg };       // air past your own ears
    const df = R.f('lowpass', 170, 0.7), dg = g(R.wet); this.vDeep = R.valve(R.brown, df); df.connect(dg); this.deep = { g: dg };
    this.bed = { ground: R.bed('rain-ground', null, R.out), leaves: R.bed('rain-leaves', null, R.out, { lp: 7000 }), water: R.bed('rain-water', null, R.out), roof: R.bed('rain-roof', null, R.here), roof2: R.bed('rain-roof', null, R.here, { rate: 0.81, lp: 1500 }), stream: R.bed('stream', null, R.out), hush: R.bed('grains', null, R.out, { lp: 5200, hp: 1400, rate: 0.8 }), sand: R.bed('grains', null, R.out, { lp: 3600, rate: 0.62 }), down: R.bed('bubbles', null, R.wet, { lp: 900, rate: 0.8 }) };
    this.small = []; this.own = []; this.waveAt = 0; this.lap = 0; this.drops = []; this.lapAt = 0; this.thunderAt = 0; this.told = false; this.still = 0; this.world = null; this.gliding = 0; this.ajar = 0;
  }
  // the sounds of a type of world (src/types/<id>/sky.js, sound.beds): noise through a narrow door, as wind has it in a place of that shape. Three at most
  //   { noise: 'brown' | 'pink', hz, q, gain, wind 0..1: how much of it comes with the wind, sway 0..1: with each gust, when: null | 'day' | 'night' }
  _own(w) {
    for (const b of this.own || []) { b.v.set(false, this.R.ctx.currentTime); b.g.gain.setTargetAtTime(0, this.R.ctx.currentTime, 0.4); setTimeout(() => { b.v.set(false, Infinity); b.g.disconnect(); }, 4000); } this.own = [];
    for (const o of (w && w.type && skyOf(w).sound?.beds || []).slice(0, 3)) { const f = this.R.f('bandpass', o.hz, o.q ?? 2), g = this.R.g(0, this.R.out); f.connect(g); this.own.push({ o, f, g, v: this.R.valve(this.R[o.noise || 'brown'], f) }); }
  }
  setWorld(w) {
    if (w?.seed === this.world?.seed) return; this.world = w; const now = this.R.ctx.currentTime; for (const c of this.small) c.dying = true; this.dead = (this.dead || []).concat(this.small); this.small = []; this._own(w); if (!w) return;
    this.tones = ranked(w.chord).slice(0, 3); if (!this.tones.length) this.tones = [0];
    if (w.kind === 'land' && w.life > 0.2 && w.heat > -0.55) {
      const r = new Rng(w.seed, 'choir'), warm = clamp(0.75 + w.heat * 0.5, 0.45, 1.3), n = w.life > 0.5 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const t = this.tones[i % this.tones.length], f = near(t, [2350, 1500, 2900][i] * r.range(0.8, 1.2)), when = i === 0 ? 'night' : i === 1 ? r.pick(['dusk', 'night', 'dawn']) : 'day', arg = { seed: hash2(w.seed, 77 + i) % 997, f: Math.round(f), kind: i === 0 ? r.int(0, 1) : i === 2 ? r.int(1, 2) : r.int(0, 2), pace: Math.round(warm * 10) / 10, many: r.int(4, 11) };
        this.small.push({ when, gain: r.range(0.6, 1), bed: this.R.bed('chorus', arg, this.R.out, { lp: 4200 }), key: arg });
      }
    }
    this.waveAt = now + 1; this.thunderAt = now + 8;
  }
  update(dt, s, now) {
    const R = this.R, w = s.world, W = s.weather, P = s.player, aboard = s.aboard, k = s.other || 0, here = 1 - k, und = P.underwater, thin = w && !s.high ? (w.air?.density ?? 1) * here : 0;     // k: on the far side of the door there is no weather, and no air to carry any
    // the way out stands open: some of the country comes in with the light
    this.ajar = damp(this.ajar, aboard && s.ajar ? 1 : 0, s.ajar ? 0.85 : 2.2, dt); const ins = P.indoor * (1 - 0.42 * this.ajar);
    // walls and water between you and it
    const cut = 16000 * Math.pow(420 / 16000, Math.max(ins * 0.96, und, k * 0.94)) * (und > 0.5 ? 0.8 : 1); to(R.shell.frequency, cut, now, 0.12); to(R.shell2.frequency, Math.min(16000, cut * 1.6), now, 0.12); to(R.shellGain.gain, lerp(1, 0.72, ins) * lerp(1, 0.5, und) * lerp(1, 0.3, k), now, 0.15);
    to(R.roomOut.gain, ins * 0.9, now, 0.2); to(R.hereFar.gain, (1 - ins) * (1 - und) * thin * 0.22, now, 0.3); to(R.farOut.gain, thin * (s.falling === 'snow' ? 0.45 : 1) * 1.1, now, 0.5);
    R.roomV?.set(ins > 0.02, now); R.farV?.set(thin > 0 && !R.low, now);
    // wind
    const g1 = gust(now, 1), g2 = gust(now * 1.13, 4), up = smooth(4, 160, P.height), v = clamp(W.wind * (0.72 + 0.4 * up) + up * 0.12 + W.storm * 0.2, 0, 1.2) * thin, tr = s.near.trees, F = s.near.mood, leaf = F ? Math.max(tr, F.grass * 0.62) : tr, hw = F ? F.howl : 1, sm = F ? F.small : 1; this.wind = v * (0.5 + 0.5 * g1); const roar = (W.roar || 0) * thin; this.vBody.set(v > 0.004 || roar > 0.004, now); this.howl.forEach((h) => h.v.set(v > 0.03, now)); this.vLeaf.set(v * leaf > 0.004, now); this.vRush.set(!aboard && thin > 0 && (this.gliding > 0.02 || P.speed > 7), now); this.vDeep.set(und > 0.01 || k > 0.01, now);
    to(this.body.g.gain, 0.72 * Math.pow(v, 1.25) * (0.35 + 0.75 * g1) + 0.8 * roar ** 1.6, now, 0.5); to(this.body.f.frequency, (150 + 420 * v * (0.4 + 0.6 * g1)) * (1 - 0.45 * roar * (1 - 0.8 * (W.harsh || 0))), now, 0.5);      // roar: a dangerous storm, low and even while it is on its way
    this.howl.forEach((h, i) => { if (now > h.at) { h.at = now + this.r.range(4, 10); h.to = near(this.r.pick(this.tones || [0]), (i ? 520 : 330) * (0.7 + v * 0.8)); } to(h.f.frequency, h.to || 330, now, 1.8); to(h.g.gain, 0.8 * hw * Math.pow(v, 1.6) * (i ? g2 : g1) ** 2 * (0.5 + 0.5 * up + 0.3 * tr), now, 0.7); });
    to(this.leaf.g.gain, 0.52 * leaf * Math.pow(v, 1.1) * (0.12 + 0.88 * g2 * g2), now, 0.6); to(this.leaf.f.frequency, 3000 + 2600 * g2, now, 0.6);
    this.gliding += ((s.gliding ? 1 : 0) - this.gliding) * Math.min(1, dt * 2.5); const sp = clamp(P.speed / 34, 0, 1.4); to(this.rush.g.gain, aboard ? 0 : 0.5 * thin * (1 - und) * (this.gliding * (0.25 + sp) + 0.16 * smooth(7, 30, P.speed)), now, 0.2); to(this.rush.f.frequency, 320 + 620 * sp, now, 0.3);
    for (let i = 0; i < this.own.length; i++) { const b = this.own[i], o = b.o, on = !o.when || (o.when === 'night') === (s.clock.hour === 'night'), k = on ? o.gain * lerp(1, v, o.wind ?? 0) * lerp(1, i & 1 ? g2 : g1, o.sway ?? 0.3) * thin * (1 - und) : 0; b.v.set(k > 0.003, now); to(b.g.gain, k, now, 0.8); }
    // what falls
    const a = s.fallAmount * (thin ? here : 0), rain = s.falling === 'rain' ? a : 0, B = this.bed, wt = s.near.water, open = 1 - ins * 0.25;
    B.ground.set(0.5 * Math.pow(rain, 0.8) * (1 - tr * 0.75) * (1 - wt * 0.6) * open, now); B.leaves.set(0.5 * Math.pow(rain, 0.8) * tr * open, now); B.water.set(0.46 * Math.pow(rain, 0.8) * wt * open, now);
    const rf = Math.pow(rain, 0.7) * ins; B.roof.set(0.44 * rf * (0.8 + 0.5 * (gust(now * 0.7, 9) - 0.5)), now, 0.8); B.roof2.set(0.46 * rf * (0.8 + 0.6 * (gust(now * 0.45, 2) - 0.5)), now, 0.8);
    B.hush.set(s.falling === 'snow' ? 0.3 * a * (0.5 + 0.7 * g1) : 0, now, 1); B.sand.set(s.falling === 'dust' ? a * (0.25 + 0.9 * v) * (0.3 + g1) : s.falling === 'ash' || s.falling === 'spores' ? 0.28 * a : 0, now, 1);
    // water
    const calm = 1 - smooth(0.25, 0.75, W.wind); this.lap = Math.pow(wt, 1.5) * (0.4 + 0.6 * calm) * thin * (1 - und); B.stream.set(0.4 * Math.pow(s.near.stream || 0, 1.4) * thin, now, 0.8); B.down.set(und * 0.55, now, 0.3); to(this.deep.g.gain, Math.max(und * 0.42, k * 0.085), now, 0.25);
    this.sea = w && w.land?.sea != null && thin ? Math.pow(wt, 1.4) * (0.35 + 0.65 * smooth(0.1, 0.7, W.wind)) : 0;
    // the small ones. They fall silent when you walk among them, and begin again when you stop
    this.still += ((P.speed < 0.5 && !aboard ? 1 : 0.45) - this.still) * Math.min(1, dt * (P.speed < 0.5 ? 0.16 : 1.2)); const h = s.clock.hour, calmAir = (1 - 0.75 * rain) * (1 - 0.7 * v) * (1 - W.storm) * thin * (1 - und) * (1 - smooth(20, 120, P.height)) * (s.falling === 'snow' ? 0 : 1);
    for (const c of this.small) { const on = c.when === 'night' ? (h === 'night' ? 1 : h === 'dusk' ? 0.55 : h === 'dawn' ? 0.2 : 0) : c.when === 'day' ? (h === 'day' ? 0.7 : h === 'dawn' ? 0.6 : 0.1) : h === c.when ? 1 : h === 'night' ? 0.35 : 0.05; c.bed.set(0.36 * sm * on * c.gain * (w ? 0.35 + 0.65 * w.life : 0) * calmAir * this.still * (0.6 + 0.4 * tr) * (0.75 + 0.5 * (gust(now * 0.4, c.gain * 9) - 0.5)) * (0.18 + 0.82 * smooth(0.3, 0.62, gust(now * 0.083, c.gain * 23))), now, 2); }       // (they come and go, over minutes)
    if (this.dead?.length) { for (const c of this.dead) c.bed.set(0, now, 1.5); this.dead = this.dead.filter((c) => c.bed.on); if (!this.dead.length) for (const k of [...R.loom.done.keys()]) if (k.startsWith('chorus|') && !this.small.some((c) => k === `chorus|${JSON.stringify(c.key)}`)) R.loom.forget(k); }
  }
  // the sky changed. Rain is announced by a few drops that came before the others
  turned(sky, now = this.R.ctx.currentTime) { if (sky === this.sky) return; const was = this.sky; this.sky = sky; if (was === undefined || (sky !== 'rain' && sky !== 'storm') || was === 'rain' || was === 'storm') return; for (let i = 0; i < 11; i++) this.drops.push(now + 0.2 + 7 * Math.pow(this.r.next(), 0.6)); }
  tick(now, s) {
    const r = this.r; if (s.weather.sky !== this.sky) this.turned(s.weather.sky, now); if (this.own.length && !s.high) skyOf(s.world).sound.tick?.(this.R, s, now);
    if (this.drops.length) this.drops = this.drops.filter((t) => { if (t > now + 0.4) return true; if (s.falling === 'rain' && !s.high) { const ins = s.player.indoor > 0.5; this.R.shot(ins ? 'tap' : 'drip', { gain: r.range(0.03, 0.09), rate: r.range(0.75, 1.3), pan: r.range(-0.9, 0.9), lp: ins ? 1100 : 2600, when: t, dest: ins ? this.R.here : this.R.out, far: 0.1, weight: 0.6 }, ins ? 4 : 6); } return false; });
    if (this.lap > 0.02) { if (!(this.lapAt > now - 1)) this.lapAt = now + 0.1; while (this.lapAt < now + 0.45) { this.R.shot('lap', { gain: 0.2 * this.lap * r.range(0.35, 1), rate: r.range(0.78, 1.12), pan: r.range(-0.75, 0.75), dest: this.R.out, far: 0.08, lp: 2400, when: this.lapAt, weight: 0.6 }, 9); this.lapAt += r.range(0.45, 2.1); } }
    if (this.sea > 0.015 && now + 0.5 > this.waveAt) { this._wave(now + 0.05, this.sea); this.waveAt = now + r.range(3.6, 6.8) * (1.2 - 0.3 * s.weather.wind); }
    const st = s.weather.storm; if (st > 0.3 && s.world && !s.high && !this.told && now > this.thunderAt) { this.thunder(r.next() < st * 0.24 ? r.range(300, 900) : r.range(1500, 7500)); this.thunderAt = now + r.range(13, 46) / (0.5 + st); }
  }
  // one wave: it gathers, breaks, and draws back through the stones
  _wave(t, k) {
    const R = this.R, r = this.r, a = r.range(1.8, 3.1), T = a + r.range(5, 7.5), big = r.range(0.6, 1.1), f = R.f('lowpass', 220, 0.5), e = R.g(0), p = R.ctx.createStereoPanner(), l = R.g(0.3 * k * big), x = r.range(-0.6, 0.6); if (!R.free(0.8)) return;
    R.pink.connect(f); f.connect(e); e.connect(l); l.connect(p); p.connect(R.out); f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(900 + 900 * k * big, t + a); f.frequency.exponentialRampToValueAtTime(420, t + T); p.pan.setValueAtTime(x, t); p.pan.linearRampToValueAtTime(-x * 0.6, t + T); e.gain.setValueCurveAtTime(swell(a, 0.25, T - a - 0.25), t, T);
    const h = R.f('highpass', 2100), q = R.g(0), m = R.g(0.12 * k * big, p); R.pink.connect(h); h.connect(q); q.connect(m); q.gain.setValueCurveAtTime(swell(1.6, 0.4, T - a - 0.5), t + a * 0.75, T - a + 1.5); R.hold(t + T + 1.6, p, [[R.pink, f], [R.pink, h]]);
  }
  // as late as it is far (dist in meters)
  thunder(dist = 3000, delay = Math.min(9, dist / 340), pan = 0) { const R = this.R, k = clamp(1 - dist / 9000, 0.08, 1), t = R.ctx.currentTime + 0.02 + delay, close = dist < 1000; R.shot('thunder', { variant: close ? 3 : this.r.int(0, 2), gain: close ? 0.75 : 0.75 * k, rate: this.r.range(0.82, 1.12), lp: close ? 4200 : 180 + 620 * k * k, dest: R.out, pan: pan * 0.45, far: close ? 0.3 : 0.12, when: t, weight: 1.1 }); }
}
