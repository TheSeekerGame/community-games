// node dev/seeker.test.mjs : the Seeker's feet stay where they are put, nothing goes astray, and it is cheap.
import { SeekerBody } from '../src/seeker/body.js';
import { B } from '../src/seeker/rig.js';
let bad = 0; const ok = (c, s) => { if (!c) { bad++; console.log('FAIL', s); } else console.log('ok  ', s); };
const D = 1 / 60;
// skating: the ball of a planted foot, followed in the world while the root moves and turns
for (const [name, speed, turn] of [['stroll', 0.8, 0], ['walk', 1.4, 0], ['game walk', 3.7, 0], ['run', 6.8, 0], ['sprint', 9.4, 0], ['curve', 3.7, 1.5], ['back', -1, 0], ['turn in place', 0, 2]]) {
  const b = new SeekerBody(), m = { speed, turn, wind: [0, 0, 0] }; let t = 0, x = 0, z = 0, yaw = 0, slip = 0, n = 0, lift = 0, planted = 0, frames = 0; const last = [null, null], steps = [0, 0];
  for (let i = 0; i < 480; i++) {
    t += D; yaw += b.anim.turn * D; b.update(D, t, m); x += Math.sin(yaw) * b.anim.vz * D; z += Math.cos(yaw) * b.anim.vz * D; for (const s of b.steps) steps[s ? 0 : 1]++;
    if (i < 90) continue; frames++; let on = 0;
    for (let k = 0; k < 2; k++) { const F = b.anim.feet[k], j = (k ? B.toeR : B.toeL) * 3, X = b.rig.p[j], Z = b.rig.p[j + 2], c = Math.cos(yaw), s = Math.sin(yaw), w = [x + X * c + Z * s, z - X * s + Z * c]; if (F.on) { on++; lift = Math.max(lift, b.rig.p[j + 1]); if (last[k]) { slip += Math.hypot(w[0] - last[k][0], w[1] - last[k][1]); n++; } last[k] = w; } else last[k] = null; }
    if (on) planted++;
  }
  const mm = slip / Math.max(1, n) * 60 * 1000; ok(mm < Math.max(60, Math.abs(speed) * 30), `${name}: planted foot slips ${mm.toFixed(0)} mm/s, ball at most ${(lift * 100).toFixed(1)} cm up, steps ${steps}, a foot down ${(planted / frames * 100).toFixed(0)}%`);
}
// nothing goes astray in any state, at uneven frame times
{ const b = new SeekerBody(); let t = 0, worst = 0, r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, S = [{}, { speed: 7 }, { mode: 'fall', vy: -12, speed: 6 }, { mode: 'glide', vy: -2, speed: 13, turn: 1 }, { mode: 'swim', speed: 2 }, { mode: 'climb', vy: 1 }, { mode: 'sit' }, { mode: 'knocked' }, { mode: 'seat' }, { action: 'cast' }, { action: 'drink', mode: 'sit' }, { action: 'ring' }, { action: 'pour' }, { action: 'plant' }];
  for (let i = 0; i < 6000; i++) { const m = S[Math.floor(i / 47) % S.length], dt = rnd() < 0.03 ? 0.1 : 0.004 + rnd() * 0.03; t += dt; b.update(dt, t, { ...m, actionT: (i % 47) / 47, wind: [rnd() * 14 - 7, 0, rnd() * 14 - 7] }); for (const v of b.cloak.P) { if (!(Math.abs(v) < worst)) worst = Number.isFinite(v) ? Math.abs(v) : 1e9; } for (const v of b.rig.m) if (!Number.isFinite(v)) worst = 1e9; }
  ok(worst < 3.2, `6000 rough frames through every state: nothing farther than ${worst.toFixed(2)} m from the root`); }
{ const b = new SeekerBody(), N = 4000; let t = 0; for (let i = 0; i < 1500; i++) { t += D; b.update(D, t, { speed: 5 }); } const c0 = process.cpuUsage(); for (let i = 0; i < N; i++) { t += D; b.update(D, t, { speed: 5, turn: 0.4, wind: [3, 0, 1] }); } const c = process.cpuUsage(c0), ms = (c.user + c.system) / 1000 / N; ok(ms < 0.5, `update costs ${ms.toFixed(3)} ms of processor a frame`); }
process.exit(bad ? 1 : 0);
