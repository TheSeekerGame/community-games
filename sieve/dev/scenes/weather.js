// Weather over rolling hills with a few stand-in trees, a lamp and a stone.
//   ?scene=weather&ground=0&world=4389&falls=rain&rain=0.8&storm=0&wind=0.4&sun=0.2     (also h, yaw, pitch, vx, vz of the walker)
// From the page: S.sky({ falls, rain, storm, wind, cloud, fog }), S.light({ h, az }), S.cam({...}), S.w.strike(900)
import { fakeTerra, hills, walker, lamps } from './ruins.js';
import { Weather } from '../../src/gfx/weather.js';
import { Kit, stoneMat, setFrame, frame, patchOf, Glows, toWorld } from '../../src/ruins/parts.js';
import { buildLandmark, GLOW } from '../../src/ruins/landmarks.js';
import { buildRemainder } from '../../src/ruins/remainders.js';
import { Mesher, bezier } from '../../src/gfx/kit.js';
import { lit, cast, U } from '../../src/gfx/materials.js';
import { Rng } from '../../src/core/hash.js';
import { Bus } from '../../src/core/bus.js';
import { norm } from '../../src/core/math.js';
export async function make(ctx) {
  globalThis.__dry = ctx.params.get('dry') === '1'; const { THREE, stage, world, params: P } = ctx, num = (k, d) => (P.has(k) ? Number(P.get(k)) : d), terra = fakeTerra(world), local = hills(ctx, terra, { crowns: 11 }), W = walker(ctx, terra), bus = new Bus(), S = window.S = { terra, W, bus, world };
  const w = S.w = new Weather({ stage, world, terra, bus }), sky = { falls: P.get('falls') || world.air.falls, rain: num('rain', 0), storm: num('storm', 0), wind: num('wind', world.air.wind) }, wv = [0, 0, 0]; Object.assign(ctx.weather, sky);
  S.sky = (o) => { Object.assign(ctx.weather, o); }; S.cam = (o) => Object.assign(W.v, o); S.light = ({ h, az }) => { if (h !== undefined) ctx.sun.h = h; if (az !== undefined) ctx.sun.az = az; };
  const at = (x, z) => { const u = norm([x, Math.sqrt(terra.R ** 2 - x * x - z * z), z]), k = terra.R + terra.alt(u); return { pos: [u[0] * k, u[1] * k, u[2] * k], up: u }; }, r = new Rng(4, 'trees'), p = world.pal;
  // trees where the crown map says there are trees
  const b = new Mesher().paint(p.bark).tube(bezier([0, -0.5, 0], [0, 3, 0], [0.5, 7, 0], [0.2, 11, 0.3], 5), [0.34, 0.26, 0.2, 0.13, 0.08, 0.03]); for (let i = 0; i < 5; i++) b.push().translate(0.2, 3.2 + i * 1.6, 0).paint(i % 2 ? p.f0 : p.f1, { sway: 0.4 }).lathe([[2.7 - i * 0.42, 0], [1.1 - i * 0.17, 0.9], [0, 2.3]], { sides: 7, mat: (u, v) => ({ ao: 0.4 + v * 0.6, sway: 0.3 }) }).pop(); const g = b.build(), G = new THREE.InstancedBufferGeometry(), pos = [], va = []; for (let i = 0; i < 700; i++) { const x = r.gauss() * 260, z = r.gauss() * 260, q = at(x, z), D = U.tLocal.value.image.data, u = Math.floor((x / 2048 + 0.5) * 256), v = Math.floor((z / 2048 + 0.5) * 256), k = (v * 256 + u) * 4; if (D[k + 1] < D[k] || Math.hypot(x, z) < 5 || (terra.sea !== null && terra.alt(q.up) < terra.sea + 1)) continue; pos.push(q.pos[0], q.pos[1] - terra.R, q.pos[2], r.range(0.6, 1.4)); va.push(r.next() * 6.28, r.next(), r.next(), 1); }
  G.index = g.index; for (const k of ['position', 'normal', 'color', 'mat']) G.setAttribute(k, g.attributes[k]); G.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 4)); G.setAttribute('iVar', new THREE.InstancedBufferAttribute(new Float32Array(va), 4)); G.instanceCount = pos.length / 4; const tm = cast(new THREE.Mesh(G, lit({ instanced: true }))); tm.frustumCulled = false; stage.add(tm, [0, terra.R, 0]);
  const glows = new Glows(stage, 32); let L = []; glows.begin([0, terra.R, 0]); const put = (m, q, F) => { const x = setFrame(cast(new THREE.Mesh(m.lods[0], stoneMat(world, m.reads ? { grain: 0.55, fine: 2.4, moss: 0.55 } : {}))), F); stage.add(x, q.pos); for (const e of m.glow) { glows.add(toWorld(F, q.pos, e.p), e.color, e.size, e.power); if (e.lamp && L.length < 5) L.push({ pos: toWorld(F, q.pos, e.p), radius: 11, color: e.color.map((c) => c * 0.6) }); } return x; }, T = world.nature.length ? world.nature : [0];
  if (P.get('things') !== '0') { let q = at(1, 9), F = frame(q.up, 0.5 - Math.PI / 2); S.near = put(buildRemainder({ kind: P.get('small') || 'bench', size: 7, seed: 7, tone: T[0], tone2: T[0], h: patchOf(terra, q.pos, F, 17, 15) }, world), q, F); q = at(-40, 120); F = frame(q.up, 0.5 - Math.PI / 2); put(buildLandmark({ kind: P.get('big') || 'arch', size: 55, seed: 7, tone: T[0], tone2: T[0], h: patchOf(terra, q.pos, F, 100, 17) }, world), q, F); } glows.end();
  ctx.onFrame((dt, t) => { W.step(dt, t); local(); glows.u.uNight.value = 0.12 + 0.88 * W.L.night; lamps(L, stage.eye); const k = ctx.weather.wind; wv[0] = 0.8 * k; wv[2] = 0.6 * k; U.uWind.value.w = k; if (!S.off) w.update(dt, t, stage.eye, W.player.up, ctx.weather, W.clock, wv); });
}
