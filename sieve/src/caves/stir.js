// What happens in the caves of a world now and then (worlds with an idea of their own): something goes through the rock. One kind to a world, put together of axes that cross.
//   stirOf(world) -> { shape: 0 a shell, 1 a sheet, 2 a ball      does: light shade hush (first everything goes dark and still, then light comes back)      from: heart far you      speed, wide, much, pause: [from, to] seconds, times, beat }
//   const s = new Stir(world)      update(dt, { eye, at, hollow, deep, heart, light }) once a frame      now(from) begins it      s.hush 0..1 how dark and still it is      s.say: 'pass' 'wave' 'hush' in the frame in which there is something to hear, s.near how near it is
import { Rng } from '../core/hash.js';
import { damp, lerp, smooth } from '../core/math.js';
import { beatOf } from '../universe/idea.js';
import { STIR } from './look.js';

const memo = new WeakMap();
export function stirOf(world) { let S = memo.get(world); if (!S) { const r = new Rng(world.seed, 'stir'), t = world.idea.tempo, shape = r.pick([0, 0, 1, 2, 2]); memo.set(world, S = { shape, does: r.pick(shape === 2 ? ['light', 'shade', 'shade'] : ['light', 'light', 'hush', 'shade']), from: r.pick(['heart', 'heart', 'far', 'you']), speed: lerp(5, 26, t) * r.range(0.8, 1.2) * (shape === 2 ? 0.55 : 1), wide: r.pick([1.2, 2.6, 5]) * (shape === 2 ? 2.2 : 1), much: r.range(0.8, 1.5), pause: [lerp(60, 25, t), lerp(170, 80, t)], times: r.pick([1, 1, 2, 3, 5]), beat: world.idea.beat }); } return S; }
export class Stir {
  constructor(world) { this.S = stirOf(world); this.r = new Rng((world.seed ^ (performance.now() | 0)) >>> 0, 'when'); this.wait = 10 + 20 * this.r.next(); this.hush = 0; this.L = []; this.say = ''; this.near = 0; this.dark = 0; for (let i = 0; i < 5; i++) this.L.push({ on: false, t: 0, at: [0, 0, 0], n: [1, 0, 0], far: 0, k: 0, v: 0 }); this.p = [0, 0, 0]; this.beat = 0; }
  // begins. from: a place in the world, or null: as this world has it
  now(who, from = null, light = false) {
    const { S, r } = this, H = who.hollow, F = H.F, does = light ? 'light' : S.does, shape = light ? 0 : S.shape; if (does === 'hush') this.dark = 4.5 + 2 * r.next(); const o = from || (S.from === 'heart' && who.heart) || (S.from === 'you' ? who.at : null), a = r.next() * 6.2832, X = [0, 1, 2].map((i) => F.X[i] * Math.sin(a) + F.Z[i] * Math.cos(a));
    this.L.forEach((q, i) => { q.on = i < (light ? 1 : S.times); if (!q.on) return; q.t = -i * (1.6 + 1.2 * beatOf(S.beat, i)) * (S.wide / S.speed + 0.5) - (does === 'hush' ? this.dark : 0); q.k = (does === 'shade' ? -0.95 : S.much) * (i ? 0.45 + 0.55 * beatOf(S.beat, i) : 1); q.shape = shape; q.v = light ? 17 : S.speed; q.wide = light ? 2.4 : S.wide; for (let j = 0; j < 3; j++) { q.n[j] = X[j]; q.at[j] = o ? o[j] : H.mid[j]; } q.far = shape === 0 ? (o ? H.r * 1.4 : H.r) : 2 * H.r; if (shape === 1) q.t -= 0; if (shape === 2) { const side = 6 + q.wide * 0.8, Z = [0, 1, 2].map((j) => F.X[j] * Math.cos(a) - F.Z[j] * Math.sin(a)), s = r.sign(); for (let j = 0; j < 3; j++) q.at[j] = who.at[j] + Z[j] * side * s + F.U[j] * (3 + 5 * r.next()) - X[j] * 42; q.far = 84; } });
  }
  update(dt, who) {
    const { S, r } = this, K = STIR.uEvK.value; this.say = ''; if (who.deep && (this.wait -= dt) <= 0) { this.wait = S.pause[0] + (S.pause[1] - S.pause[0]) * r.next(); this.now(who); if (S.does === 'hush') this.say = 'hush'; }
    this.dark = Math.max(0, this.dark - dt); this.hush = damp(this.hush, this.dark > 0 ? 1 : 0, this.dark > 0 ? 2.2 : 1.1, dt); let on = null; for (const q of this.L) { if (!q.on) continue; const was = q.t; q.t += dt; if (q.t < 0) continue; if (was < 0 && q.shape !== 2) this.say = 'wave'; if (q.t * q.v > q.far) { q.on = false; continue; } if (!on || q.t < on.t) on = q; }      // of several the newest is seen: one shows at a time
    if (!on) { K.x = 0; return; } const E = who.eye, s = on.t * on.v, V = STIR.uEv.value, N = STIR.uEvN.value; if (on.shape === 2) { V.set(on.at[0] + on.n[0] * s - E[0], on.at[1] + on.n[1] * s - E[1], on.at[2] + on.n[2] * s - E[2], 0); this.near = 1 / (1 + Math.max(0, Math.hypot(V.x, V.y, V.z) - 8) / 14); if ((this.beat -= dt) <= 0) { this.beat = 0.9; this.say = 'pass'; } } else V.set(on.at[0] - E[0], on.at[1] - E[1], on.at[2] - E[2], on.shape === 1 ? s - on.far / 2 : s);
    N.set(on.n[0], on.n[1], on.n[2], on.shape); K.set(on.k * smooth(0, 0.5, on.t) * smooth(on.far, on.far * 0.75, s), on.wide);
  }
}
