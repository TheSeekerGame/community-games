// Every move of every weapon on the ground of real worlds: it ends where one can stand, never up a cliff or in deep water, and never further than it says.   node dev/ground.test.mjs [spots]
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { Rng } from '../src/core/hash.js';
import { norm, cross, dot, len } from '../src/core/math.js';
import { makeWorld } from '../src/universe/world.js';
import { Terra } from '../src/planet/terrain.js';
import { Fight } from '../src/game/fight.js';
import { bare, apply, MOVES, KINDS } from '../src/craft/weapon.js';
import { Arena } from './arena.mjs';

N.build?.(); const n = +process.argv[2] || 400, r = new Rng(7, 'ground'), D = 1 / 60, at = (p, d, k) => p.map((v, i) => v + d[i] * k); let tried = 0, ran = 0, short = 0, high = 0, wet = 0;
const armed = KINDS.flatMap((k) => MOVES.map((m) => [k, m, apply({ ...bare(k), steps: 9 }, 'move', m)])).filter((x) => x[2]);
for (let w = 0; w < 40; w++) {
  const id = 200 + w * 311, world = makeWorld(id, N.sunOf(id)), terra = new Terra(world), F = { terra, wall: () => false, g: { env: { gap: () => 9 } } }, free = (a, b, air) => Fight.prototype._free.call(F, a, b, air);
  for (let i = 0; i < n / 40; i++) {
    let p = null; for (let k = 0; k < 40 && !p; k++) { const q = norm([r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)]); for (let j = 0; j < 3; j++) q[j] *= terra.R; Fight.prototype.drop.call(F, q); if (free(q, q)) p = q; } if (!p) continue;
    const [kind, name, W] = armed[tried++ % armed.length], u = norm(p), e = norm(cross(u, Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), f = cross(e, u), A = new Arena([[0, 4]]), Y = A.Y, was = p.slice(); A.L.length = 0; Y.pos = p; Y.up = u; Y.n = f; Y.e = e; Y.go = [0, 1];
    Object.assign(A.W, { free, drop: (q) => Fight.prototype.drop.call(F, q), normal: (q) => terra.ground(q).normal.slice(), high: len }); A.arm(W); A.hand.press('move'); const flat = () => { const l = terra.ground(p).alt; return terra.sea === null || l > terra.sea - 1.3; };
    for (let t = 0; t < 3 && (t < 0.1 || A.hand.busy); t += D) { const o = A.hand.update(D); if (t > 0) Y.go = [0, 0]; if (o.thrust) for (let j = 0; j < 3; j++) p[j] += o.thrust[j] * D; const l = len(p), fl = l - terra.height(p), h = Math.max(fl, o.level ?? 0) + o.lift, up = h - fl; high = Math.max(high, up); for (let j = 0; j < 3; j++) { p[j] *= h / l; Y.mid[j] = p[j] + u[j]; } assert(h > 0 && Number.isFinite(h)); }
    const g = terra.ground(p), way = Math.hypot(...p.map((v, j) => v - was[j])), steep = dot(g.normal, norm(p)); ran = Math.max(ran, way); if (way < 1) short++; if (!flat()) wet++; assert(steep > 0.7, `${id} ${kind} ${name} ends on a slope of ${steep.toFixed(2)}`); assert(way < 9, `${kind} ${name} ${way}`); A.dispose();
  }
}
{ // beside the ship: a leap may go along her or away, never through her into the cabin
  const { WorldEnv: Env } = await import('../src/seeker/controller.js'), T3 = await import('../src/three.js'), id = 200, terra = new Terra(makeWorld(id, N.sunOf(id))), E = Object.create(Env.prototype), R = terra.R, F = { terra, wall: () => false, g: { env: E } }; let flat = null;
  for (let i = 0; i < 400 && !flat; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 200, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], g = terra.ground(d.map((c) => c * R)); if (g.alt > (terra.sea ?? -1e9) + 3 && g.normal.reduce((s, c, j) => s + c * d[j], 0) > 0.995) flat = d.map((c) => c * (R + g.alt)); }
  const up = new T3.Vector3(...flat).normalize(), q = new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, 1, 0), up), v = new T3.Vector3(), at = (x, z) => { v.set(x, 0, z).applyQuaternion(q); const p = flat.map((c, i) => c + [v.x, v.y, v.z][i]), k = 1 - terra.height(p) / Math.hypot(...p); return p.map((c) => c * k); };
  E.v = new T3.Vector3(); E.q = new T3.Quaternion(); E.ship = { landed: true, pos: flat, q }; let through = 0, away = 0; const free = (a, b) => Fight.prototype._free.call(F, a, b, true);
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = Math.cos(a) * 7, z = Math.sin(a) * 13; for (const m of [0, -0.4, -1]) through += free(at(x, z), at(x * m, z * m)); away += free(at(x, z), at(x * 1.4, z * 1.4)); }
  assert.equal(through, 0, 'a leap goes into the ship or through her'); assert.ok(away > 14, `away from her one may leap (${away})`); }
console.log(`${tried} moves on 40 worlds: the longest ${ran.toFixed(1)} m, ${short} stay on their spot, the highest ${high.toFixed(1)} m, ${wet} end in deep water`); assert.equal(wet, 0); console.log('ok');
