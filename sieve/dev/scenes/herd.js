// Creatures where they live: rolling hills on the round world, a scripted player, the eye at 1.7 m.
//   dev/viewer.html?scene=herd&world=1000&with=herd,fish,singular,counters&sun=0.2&fog=1.4&sea=1&night=...
//   window.me = { x, z, yaw, pitch, speed, eye, mode, hush, taken }   where the player stands and looks, degrees
//   window.ground(x, z) lays the ground anew round a place: it is fine near its middle and coarse far out, so do it before a picture far from the start
//   window.step(seconds) runs the world on; window.find(role|state) turns the eye to the nearest such being; window.LOG events
import { ecologyOf } from '../../src/essence/ecology.js';
import { Herd } from '../../src/life/herd.js';
import { Shoal } from '../../src/life/fish.js';
import { Singular } from '../../src/life/singular.js';
import { Counters } from '../../src/life/counters.js';
import { Bus } from '../../src/core/bus.js';
import { Self } from '../../src/essence/self.js';
import { Noise } from '../../src/core/noise.js';
import { lit } from '../../src/gfx/materials.js';
import { mix } from '../../src/core/color.js';
import { Mesher, bezier } from '../../src/gfx/kit.js';
import { cast } from '../../src/gfx/materials.js';

// a small stand-in for the ground: { world, R, sea, alt, ground, height, depth, wet }
export function fakeTerra(world, { sea = null, high = 1 } = {}) {
  const R = world.radius, N = new Noise(world.seed), o = { alt: 0, normal: [0, 1, 0] }, h = (x, z) => (N.n(x / 210, 3, z / 210) * 15 + N.n(x / 70, 9, z / 70) * 3.6 + N.n(x / 19, 5, z / 19) * .5) * high * Math.min(1, .25 + Math.hypot(x, z) / 90);
  const alt = (d) => h(d[0] * R, d[2] * R);
  return { world, R, sea, alt, h, wet: () => .5, height: (p) => { const l = Math.hypot(...p); return l - R - alt([p[0] / l, p[1] / l, p[2] / l]); }, depth: (p) => { if (sea === null) return 0; const l = Math.hypot(...p); return Math.max(0, sea - alt([p[0] / l, p[1] / l, p[2] / l])); },
    ground: (p) => { const l = Math.hypot(...p), x = p[0] / l * R, z = p[2] / l * R, a = h(x, z), nx = -(h(x + .6, z) - h(x - .6, z)) / 1.2, nz = -(h(x, z + .6) - h(x, z - .6)) / 1.2, k = Math.hypot(nx, 1, nz); o.alt = a; o.normal[0] = nx / k; o.normal[1] = 1 / k; o.normal[2] = nz / k; return o; } };
}
export async function make(ctx) {
  const { THREE, stage, world, params, onFrame, pipe, add, sun, weather } = ctx, sea = params.get('sea') === '1' ? -1.2 : null, terra = fakeTerra(world, { sea, high: Number(params.get('hills') || 1) }), R = terra.R, eco = ecologyOf(world), bus = new Bus(), wants = (params.get('with') || 'herd').split(','), only = params.get('only');
  if (only) eco.fauna = eco.fauna.filter((s) => only.split(',').some((o) => o === s.role || o === s.meek || o === s.form || o === s.swarm || (o === 'meek' && s.meek))); window.LOG = []; window.eco = eco; bus.on('*', (type, d) => { window.LOG.push(`${type} ${d.spec?.role || ''}${d.dist ? ' ' + d.dist.toFixed(0) + 'm' : ''}${d.kind ? ' ' + d.kind : ''}`); });
  let land = null; const lay = window.ground = (cx = 0, cz = 0) => { if (land) { stage.remove(land); land.geometry.dispose(); } const b = new Mesher(), S = 170, ext = 1500, rows = [], f = (q) => Math.sign(q) * Math.pow(Math.abs(q), 2.1) * ext, p = world.pal; for (let j = 0; j <= S; j++) { const row = []; for (let i = 0; i <= S; i++) { const x = cx + f(i / S * 2 - 1), z = cz + f(j / S * 2 - 1), y = Math.sqrt((R + terra.h(x, z)) ** 2 - x * x - z * z) - R; row.push([x, y, z]); } rows.push(row); } b.grid(rows, { flip: true, color: (u, v, q) => mix(mix(p.g0, p.g1, .5 + .5 * Math.sin(q[0] * .21 + Math.sin(q[2] * .3) * 2) * Math.sin(q[2] * .17)), p.sand, sea !== null && q[1] < sea + 1 ? .8 : 0) }); stage.add(land = new THREE.Mesh(b.build({ crease: 85 }), lit()), [0, R, 0]); }; lay();
  if (params.get('trees') !== '0') { const m = lit(); for (let i = 0; i < 46; i++) { const a = i * 2.4 + 1, r = 26 + i * 9, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 7 + (i * 7 % 5) * 2.2, y = terra.h(x, z) - r * r / (2 * R); if (sea !== null && y < sea + .4) continue; const b = new Mesher().paint(world.pal.bark).tube(bezier([0, -1, 0], [0, h * .3, 0], [.4, h * .7, 0], [.3, h, .3], 6), [.4, .28, .2, .16, .12, .08, .05]); b.paint(world.pal.f0, { sway: .3 }); for (let k = 0; k < 5; k++) b.push().translate(Math.sin(k * 2.1) * 1.1 + .2, h * (.62 + k * .09), Math.cos(k * 2.1) * 1.1).ball(1.9 - k * .2, { detail: 1, warp: (q) => [q[0] * (1.9 - k * .2), q[1] * .7, q[2] * (1.9 - k * .2)] }).pop(); stage.add(cast(new THREE.Mesh(b.build({ crease: 60 }), m)), [x, R + y, z]); } }
  const self = new Self(); if (params.get('sees')) { self.chord = self.chord.map((v, i) => (params.get('sees').split(',').includes(String(i)) ? .4 : 0)); }
  const me = window.me = { x: 0, z: 0, yaw: 0, pitch: 2, speed: 0, eye: 1.7, inside: false, mode: 'foot', hush: 0, taken: 0 }, player = { pos: [0, R, 0], vel: [0, 0, 0], up: [0, 1, 0], facing: [0, 0, 1], speed: 0, mode: 'foot', hush: 0, self, lamp: 0 }, clock = { t: 0, day: 0, night: 0, hour: 'day' }, wx = { cloud: weather.cloud, fog: weather.fog, storm: 0, wind: .3, falls: 'none', rain: 0, sky: 'clear' };
  const o = { stage, terra, world, eco, bus }, parts = [], w = window; if (wants.includes('herd')) parts.push(w.herd = new Herd(o)); if (wants.includes('fish')) parts.push(w.shoal = new Shoal(o)); if (wants.includes('singular') && eco.singular) parts.push(w.singular = new Singular({ ...o, spec: eco.singular, taken: params.get('took') === '1' })); if (wants.includes('counters')) parts.push(w.counters = new Counters(o));
  let time = 0; const put = () => { const l = Math.hypot(me.x, R, me.z), k = R + terra.h(me.x / l * R, me.z / l * R); player.pos[0] = me.x / l * k; player.pos[1] = R / l * k; player.pos[2] = me.z / l * k; const a = me.yaw * Math.PI / 180; player.facing[0] = Math.sin(a); player.facing[1] = 0; player.facing[2] = Math.cos(a); player.speed = me.speed; player.mode = me.mode; player.hush = me.hush; const h = sun.h; clock.night = Math.max(0, Math.min(1, (.05 - h) / .2)); clock.hour = h > .22 ? 'day' : h > -.12 ? 'dusk' : 'night'; };
  const step = (dt) => { time += dt; if (me.speed) { me.x += player.facing[0] * me.speed * dt; me.z += player.facing[2] * me.speed * dt; } put(); clock.t = time; for (const p of parts) p === w.herd || p === w.shoal ? p.update(dt, time, player, clock, wx) : p === w.singular ? p.update(dt, time, player, clock) : p.update(dt, time, player, clock, wx, me.taken); };
  w.step = (s, dt = 1 / 30) => { const t0 = performance.now(); let n = 0; for (let k = 0; k < s; k += dt) { step(dt); n++; } return +((performance.now() - t0) / n).toFixed(3); };
  w.aim = (p, up = 1.5) => { const dx = p[0] - player.pos[0], dz = p[2] - player.pos[2], d = Math.hypot(dx, dz); me.yaw = Math.atan2(dx, dz) * 180 / Math.PI; me.pitch = Math.atan2(p[1] + up - player.pos[1] - me.eye, d) * 180 / Math.PI; put(); return Math.round(d); };
  w.find = (q, up) => { const L = w.herd.beings.filter((b) => b.spec.role === q || b.state === q || b.spec.temper === q).sort((a, b) => a.dist - b.dist); if (!L.length) return 'none'; const b = L[0]; w.IT = b; return `${b.spec.role} ${b.state} ${w.aim(b.pos, up ?? b.height * .55)}m ${b.height.toFixed(1)}m tall`; };
  w.standBy = (b, dist, a = 40) => { const f = b.facing, t = a * Math.PI / 180, x = f[0] * Math.cos(t) + f[2] * Math.sin(t), z = f[2] * Math.cos(t) - f[0] * Math.sin(t); me.x = b.pos[0] + x * dist; me.z = b.pos[2] + z * dist; put(); step(.034); step(.034); w.aim(b.pos, (b.height || b.creature?.height || 2) * .55); return `${b.spec.role} ${b.state || ''}`; };
  w.surface = () => { const g = w.shoal; if (!g?.great) return 'none here'; for (let i = 0; i < 40 && !g.big; i++) { g.wait = 0; step(.05); } if (!g.big) return 'no deep water'; const b = g.big; for (let i = 0; i < 400 && b.t < b.T * .46; i++) step(.05); me.x = b.pos[0] + 26; me.z = b.pos[2] + 20; me.eye = Math.max(3, sea + 5 - terra.h(me.x, me.z)); put(); w.aim(b.pos, 1); return `${b.c.plan.form} ${b.c.length.toFixed(0)}m old ${b.c.plan.grows}`; };
  w.tally = () => { const c = {}; for (const b of w.herd.beings) { const k = `${b.spec.role}:${b.state}`; c[k] = (c[k] || 0) + 1; } if (w.herd.flock) c.flock = w.herd.flock.n; return c; };
  put(); const live = params.get('freeze') !== '1'; step(.03);
  onFrame((dt) => { if (live) step(dt); const y = me.eye, u = Math.hypot(...player.pos), k = (u + y) / u; for (let i = 0; i < 3; i++) stage.eye[i] = player.pos[i] * k; stage.place(); const a = me.yaw * Math.PI / 180, p = me.pitch * Math.PI / 180, c = pipe.camera; c.lookAt(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)); c.updateMatrixWorld(); const A = window.__A.A; A.uAlt.value = Math.hypot(...stage.eye) - R; if (sea !== null) { A.uSea.value.x = 1; A.uSea.value.y = sea; A.uFogBase.value = sea; } });
  window.sun = sun; window.wx = weather;
}
