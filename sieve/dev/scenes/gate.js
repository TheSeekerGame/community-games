// The door on rolling hills. ?scene=gate&ground=0&world=19110&kinds=echo,case,life&tone=2&lit=1,0,0&open=0&shown=1&d=12&side=0
// From the page: S.g the GateLook, S.o { shown, open, other }, S.cam({ x, z, h, yaw, pitch }), S.face(d, side, h) stand before it, S.at(x, z)
import { frame } from '../../src/ruins/parts.js';
import { fakeTerra, hills, walker, lamps } from './ruins.js';
import { GateLook } from '../../src/ruins/gate.js';
import { norm } from '../../src/core/math.js';
export async function make(ctx) {
  globalThis.__dry = ctx.params.get('dry') !== '0'; const { stage, world, params: P } = ctx, terra = fakeTerra(world), local = hills(ctx, terra), W = walker(ctx, terra), num = (k, d) => (P.has(k) ? Number(P.get(k)) : d), list = (k, d) => (P.get(k) || d).split(',');
  const at = (x, z) => { const u = norm([x, Math.sqrt(terra.R ** 2 - x * x - z * z), z]), k = terra.R + terra.alt(u); return u.map((c) => c * k); }, g = new GateLook({ stage, terra, world }), S = window.S = { g, W, at, terra, world, o: { shown: num('shown', 1), open: num('open', 0), other: 0 } }, x0 = num('x', 0), z0 = num('z', 0), base = at(x0, z0), F = frame(norm(base), num('yaw', 0));
  S.stand = (kinds, lit = [0, 0, 0], tones = []) => { const t0 = performance.now(); g.stand({ base, F, lamps: kinds.map((kind, i) => ({ kind, tone: tones[i] ?? (kind === 'life' ? num('tone', 2) : undefined) })), lit: lit.map(Boolean), open: S.o.open > 0.5, size: num('size', 1) }); return `stand ${(performance.now() - t0).toFixed(0)} ms, ${g.triangles} triangles`; }; S.stand(list('kinds', 'echo,case,life'), list('lit', '0,0,0').map(Number), P.has('tones') ? list('tones').map(Number) : []);
  S.face = (d, side = 0, h = 1.65, up = 0) => { const a = F.x, b = F.z, p = [0, 1, 2].map((i) => base[i] + b[i] * d + a[i] * side), q = base.map((c, i) => c - p[i]); W.v.x = p[0]; W.v.z = p[2]; W.v.h = h; W.v.yaw = Math.atan2(q[0], q[2]); W.v.pitch = up; return [d, side]; }; S.face(num('d', 12), num('side', 3), num('h', 1.65), num('pitch', 0.12)); S.cam = (o) => Object.assign(W.v, o); S.light = (h, az) => { ctx.sun.h = h; if (az !== undefined) ctx.sun.az = az; };
  ctx.onFrame((dt, t) => { W.step(dt, t); local(); g.update(dt, t, W.player, S.o); S.each?.(dt, t); lamps([g.light], stage.eye); });
}
