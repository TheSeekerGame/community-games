// Landmarks, small places and the Answer on rolling hills, seen from eye height.
//   ?scene=ruins&ground=0&world=1000&kind=arch&size=60   one landmark (tone, tone2, seed, dist, side)
//   &mode=walk     landmarks and small places as the game places them, around a walker (vx, vz, look, pitch)
//   &mode=works    S.work(kind, {...}): an old work that moves (hull: 1 a wreck, great: 1 a great one); S.come(true) as if somebody stood by it
//   &mode=small&kind=house     one small place      &mode=answer&rings=3&open=1    the Answer
// Everything is also driven from the page: S.show(kind, {...}), S.cam({ x, z, h, yaw, pitch }), S.light({ h, az, cloud, fog })
import { Noise } from '../../src/core/noise.js';
import { Mesher } from '../../src/gfx/kit.js';
import { lit, U, cast } from '../../src/gfx/materials.js';
import { A } from '../../src/gfx/composite.js';
import { light } from '../../src/gfx/air.js';
import { mix } from '../../src/core/color.js';
import { Bus } from '../../src/core/bus.js';
import { Self } from '../../src/essence/self.js';
import { norm, dot, clamp, smooth, lerp } from '../../src/core/math.js';
import { frame, setFrame, toWorld, turn, patchOf, stoneMat, Glows } from '../../src/ruins/parts.js';
import { buildLandmark, KINDS, Landmarks, GLOW, jointOf } from '../../src/ruins/landmarks.js';

// rolling hills on a sphere, with water in the low places if the world has a sea
export function fakeTerra(world, seed = 5) {
  const N = new Noise(seed), R = world.radius, sea = globalThis.__dry ? null : world.land.sea, lift = sea === null ? 0 : sea + 9, o = { alt: 0, normal: [0, 1, 0] };
  const alt = (d) => { const x = d[0] * R, y = d[1] * R, z = d[2] * R; return lift + N.fbm(x + 300, y - R, z, 900, 3) * 70 + N.fbm(x, y - R, z + 90, 170, 3) * 12 + N.fbm(x, y - R, z, 24, 2) * 0.8 + 6; };
  const T = { world, R, sea, alt, height: (p) => Math.hypot(...p) - R - alt(norm(p)), depth: (p) => (sea === null ? 0 : Math.max(0, sea - alt(norm(p)))), wet: (d) => clamp(world.wet + (sea === null ? 0 : 0.3 * smooth(20, 0, alt(d) - sea)), 0, 1),
    ground(p) { const u = norm(p), F = frame(u, 0), e = 0.7, h = (a, b) => alt(norm(toWorld(F, [0, 0, 0], [a, R, b]))), h0 = alt(u), dx = (h(e, 0) - h(-e, 0)) / (2 * e), dz = (h(0, e) - h(0, -e)) / (2 * e), n = norm([0, 1, 2].map((i) => F.y[i] - F.x[i] * dx - F.z[i] * dz)); o.alt = h0; o.normal = n; return o; } };
  return T;
}
// the hills as a mesh around the top of the sphere, and the local height map the shadows and the weather read
export function hills(ctx, terra, { crowns = 0, at = [0, 0] } = {}) {
  const { THREE, stage, world } = ctx, R = terra.R, p = world.pal, N = new Noise(8), n = 256, span = 2048, D = new Float32Array(n * n * 4), org = [0, 0, 0], mat = lit(); let mesh = null, F = null;
  const tx = new THREE.DataTexture(D, n, n, THREE.RGBAFormat, THREE.FloatType); tx.minFilter = tx.magFilter = THREE.LinearFilter; U.tLocal.value = tx; U.uLocalInv.value = 1 / span; U.uLocalOn.value = 1;
  const move = (x, z) => {
    const c = norm([x, Math.sqrt(R * R - x * x - z * z), z]), b = new Mesher(), rows = [], NR = 78, NA = 150; F = { x: null, y: c, z: null }; F.x = norm([1 - c[0] * c[0], -c[0] * c[1], -c[0] * c[2]]); F.z = [F.x[1] * c[2] - F.x[2] * c[1], F.x[2] * c[0] - F.x[0] * c[2], F.x[0] * c[1] - F.x[1] * c[0]]; for (let i = 0; i < 3; i++) org[i] = c[i] * R; const dir = (a, e) => norm([0, 1, 2].map((i) => org[i] + F.x[i] * a + F.z[i] * e));
    for (let i = 0; i <= NR; i++) { const r = 0.5 + 5200 * (i / NR) ** 2.7, row = []; for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2, u = dir(Math.sin(a) * r, Math.cos(a) * r), k = R + terra.alt(u); row.push([u[0] * k - org[0], u[1] * k - org[1], u[2] * k - org[2]]); } rows.push(row); }
    b.grid(rows, { wrap: true, flip: true, color: (u, v, q) => mix(mix(p.g0, p.g1, clamp(0.5 + N.fbm(q[0], 0, q[2], 60, 3), 0, 1)), p.sand, terra.sea !== null ? smooth(terra.sea + 2.5, terra.sea + 0.5, Math.hypot(q[0] + org[0], q[1] + org[1], q[2] + org[2]) - R) : 0) });
    if (mesh) { stage.remove(mesh); mesh.geometry.dispose(); } mesh = new THREE.Mesh(b.build({ crease: 80 }), mat); mesh.frustumCulled = false; stage.add(mesh, org.slice());
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = dir(((i + 0.5) / n - 0.5) * span, ((j + 0.5) / n - 0.5) * span), h = terra.alt(u), k = (j * n + i) * 4; D[k] = h; D[k + 1] = crowns && N.fbm(u[0] * R, 0, u[2] * R, 130, 2) > -0.1 ? h + crowns : h - 50; D[k + 2] = 1e5; D[k + 3] = 0.5; } tx.needsUpdate = true;
  }; move(...at);
  const f = () => { const e = stage.eye; U.uLocalOrg.value.set(org[0] - e[0], org[1] - e[1], org[2] - e[2]); U.uLocalE.value.set(...F.x); U.uLocalN.value.set(...F.z); }; f.move = move; return f;
}
// the eye: x, z meters from the top of the sphere, h above the ground (or the water), yaw 0 looks along +z
export function walker(ctx, terra) {
  const v = { x: 0, z: 0, h: 1.65, yaw: 0, pitch: 0, fov: 62, vx: 0, vz: 0 }, P = ctx.params; for (const k in v) if (P.has(k)) v[k] = Number(P.get(k)); const R = terra.R, L = { night: 0, day: 1 }, air = ctx.air, pl = { pos: [0, R, 0], vel: [0, 0, 0], up: [0, 1, 0], facing: [0, 0, 1], speed: 0, mode: 'foot', hush: 0, self: new Self(), lamp: false }, clock = { t: 0, day: 0.25, night: 0, hour: 'day' };
  const keys = new Set(); addEventListener('keydown', (e) => keys.add(e.key)); addEventListener('keyup', (e) => keys.delete(e.key));
  return { v, L, player: pl, clock, step(dt, t) {
    if (keys.has('ArrowUp')) { v.x += Math.sin(v.yaw) * dt * 12; v.z += Math.cos(v.yaw) * dt * 12; } if (keys.has('ArrowLeft')) v.yaw += dt; if (keys.has('ArrowRight')) v.yaw -= dt; v.x += v.vx * dt; v.z += v.vz * dt;
    const u = norm([v.x, Math.sqrt(R * R - v.x * v.x - v.z * v.z), v.z]), g = Math.max(terra.alt(u), v.h > 0 ? terra.sea ?? -1e9 : -1e9), k = R + g; for (let i = 0; i < 3; i++) { const q = u[i] * k; pl.vel[i] = (q - pl.pos[i]) / Math.max(dt, 1e-3); pl.pos[i] = q; pl.up[i] = u[i]; ctx.stage.eye[i] = u[i] * (k + v.h); } pl.speed = Math.hypot(v.vx, v.vz); ctx.stage.place();
    const F = frame(u, 0), z = norm([F.z[0], F.z[1], F.z[2]]), ex = norm([1 - u[0] * u[0], -u[0] * u[1], -u[0] * u[2]]), ez = [ex[1] * u[2] - ex[2] * u[1], ex[2] * u[0] - ex[0] * u[2], ex[0] * u[1] - ex[1] * u[0]], cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), f = [0, 1, 2].map((i) => (ex[i] * Math.sin(v.yaw) + ez[i] * Math.cos(v.yaw)) * cp + u[i] * sp); for (let i = 0; i < 3; i++) pl.facing[i] = f[i];
    const c = ctx.pipe.camera; if (c.fov !== v.fov) { c.fov = v.fov; c.updateProjectionMatrix(); } c.up.set(...u); c.lookAt(...f);
    const s = ctx.sun, a = s.az * Math.PI / 180, ch = Math.sqrt(Math.max(0, 1 - s.h * s.h)), l = light(air, { alt: g + v.h, up: u, sun: [Math.sin(a) * ch, s.h, Math.cos(a) * ch], sunColor: [1, 0.95, 0.9], weather: ctx.weather, aurora: ctx.world.air.aurora, ground: g - 25 });
    if (P.get('sea') === '0' || P.get('dry') === '1') A.uSea.value.x = 0; ctx.pipe.look.uExp.value = l.exposure; L.night = l.night; L.day = l.day; clock.night = l.night; clock.t = t; clock.day = s.h >= 0 ? 0.25 : 0.75; clock.hour = s.h > 0.2 ? 'day' : s.h < -0.12 ? 'night' : 'dusk';
  } };
}
export const lamps = (list, eye) => { for (let i = 0; i < 8; i++) { const l = list[i], P = U.uLightPos.value[i]; if (!l) { P.w = 0; continue; } P.set(l.pos[0] - eye[0], l.pos[1] - eye[1], l.pos[2] - eye[2], l.radius); U.uLightCol.value[i].set(...l.color); } };

export async function make(ctx) {
  globalThis.__dry = ctx.params.get('dry') === '1'; const { THREE, stage, world, params: P } = ctx, terra = fakeTerra(world), local = hills(ctx, terra), W = walker(ctx, terra), bus = new Bus(), num = (k, d) => (P.has(k) ? Number(P.get(k)) : d), S = window.S = { terra, W, bus, world, KINDS };
  S.cam = (o) => { Object.assign(W.v, o); }; S.go = (p, back = 0) => { local.move(p[0], p[2]); W.v.x = p[0] - Math.sin(W.v.yaw) * back; W.v.z = p[2] - Math.cos(W.v.yaw) * back; }; S.light = ({ h, az, ...w }) => { if (h !== undefined) ctx.sun.h = h; if (az !== undefined) ctx.sun.az = az; Object.assign(ctx.weather, w); };
  const mode = P.get('mode') || 'land', T = world.nature.length ? world.nature : [0]; let shown = [], glows = new Glows(stage, 64), tick = [];
  const clear = () => { for (const m of shown) { cast(m, false); stage.remove(m); } shown = []; };
  const at = (x, z) => { const u = norm([x, Math.sqrt(terra.R ** 2 - x * x - z * z), z]), k = terra.R + terra.alt(u); return { pos: [u[0] * k, u[1] * k, u[2] * k], up: u }; };
  // one landmark `dist` in front of the eye
  S.show = (kind, o = {}) => {
    clear(); const size = o.size ?? num('size', 50), dist = o.dist ?? size * ({ terraces: 4.2, kilns: 3, bridge: 2.6, ribs: 2.4 }[kind] || 1.9), a = o.side ?? 0, x = W.v.x + Math.sin(W.v.yaw + a) * dist, z = W.v.z + Math.cos(W.v.yaw + a) * dist, q = at(x, z), F = frame(q.up, (o.yaw ?? 0.45) - Math.PI / 2), site = { id: 'x', kind, size, scale: size, seed: o.seed ?? num('seed', 7), tone: o.tone ?? num('tone', T[0]), tone2: o.tone2 ?? num('tone2', T[1] ?? T[0]), wet: o.wet, h: patchOf(terra, q.pos, F, size * 1.6 + 20, 17) };
    const t = performance.now(), m = buildLandmark(site, world), far = o.far ?? dist > 700, g = m.lods[far ? 1 : 0], x3 = setFrame(cast(new THREE.Mesh(g, stoneMat(world, { joint: jointOf(site) }))), F); x3.material.uniforms.uGlow.value = GLOW(W.L.night); stage.add(x3, q.pos); shown.push(x3); glows.u.uNight.value = 0.12 + 0.88 * W.L.night; glows.begin(q.pos); for (const l of m.glow) glows.add(toWorld(F, q.pos, l.p), l.color, l.size, l.power); glows.end();
    return `${kind} ${g.index.count / 3} tris, h ${m.height.toFixed(0)} r ${m.radius.toFixed(0)}, ${(performance.now() - t).toFixed(0)} ms`;
  };
  ctx.onFrame((dt, t) => { W.step(dt, t); local(); for (const f of tick) f(dt, t); });
  if (mode === 'land') { W.step(0.016, 0); if (P.get('kind') !== 'none') console.log(S.show(P.get('kind') || 'arch', { dist: P.has('dist') ? num('dist') : undefined, side: num('side', 0) })); }
  if (mode === 'walk') { const L = S.L = new Landmarks({ stage, terra, world, bus }); tick.push((dt, t) => L.update(dt, t, W.player, W.clock)); }
  if (mode !== 'land') await more(ctx, S, tick, mode, num);
}
async function more(ctx, S, tick, mode, num) {
  const { THREE, stage, world, params: P } = ctx, { terra, W, bus } = S, at = (x, z) => { const u = norm([x, Math.sqrt(terra.R ** 2 - x * x - z * z), z]), k = terra.R + terra.alt(u); return { pos: [u[0] * k, u[1] * k, u[2] * k], up: u }; };
  if (mode === 'small') {                                       // one small place, a few steps in front
    const { buildRemainder } = await import('../../src/ruins/remainders.js'), G = new Glows(stage, 64); let shown = [], L = []; const T = world.nature.length ? world.nature : [0];
    S.small = (kind, o = {}) => { for (const m of shown) { cast(m, false); stage.remove(m); } shown = []; const d = o.dist ?? 9, a = o.side ?? 0, q = at(W.v.x + Math.sin(W.v.yaw + a) * d, W.v.z + Math.cos(W.v.yaw + a) * d), F = frame(q.up, (o.yaw ?? 0.5) - Math.PI / 2), site = { id: 'x', kind, size: 7, seed: o.seed ?? 7, tone: o.tone ?? T[0], tone2: o.tone2 ?? T[1] ?? T[0], machine: !!o.machine, h: patchOf(terra, q.pos, F, 17, 15) }, t = performance.now(), m = buildRemainder(site, world);
      const put = (g, pos) => { const x = setFrame(cast(new THREE.Mesh(g, stoneMat(world, { grain: 0.55, fine: 2.4, moss: 0.55 }))), F); x.material.uniforms.uGlow.value = GLOW(W.L.night); stage.add(x, pos); shown.push(x); return x; }; put(m.lods[o.far ? 1 : 0], q.pos); if (o.machine) put(m.machine[0], toWorld(F, q.pos, [2.4, 0, 1])); G.u.uNight.value = 0.16 + 0.84 * W.L.night; G.begin(q.pos); for (const l of m.glow) G.add(toWorld(F, q.pos, l.p), l.color, l.size, l.power); G.end();
      L = m.glow.filter((g) => g.lamp).slice(0, 5).map((g) => ({ pos: toWorld(F, q.pos, g.p), radius: 9, color: g.color.map((v) => v * 0.55 * g.power) })); return `${kind} ${m.lods.map((g) => g.index.count / 3).join('/')} ${(performance.now() - t).toFixed(0)} ms`; };
    tick.push(() => lamps(L, stage.eye)); W.step(0.016, 0); if (P.get('kind')) console.log(S.small(P.get('kind')));
  }
  if (mode === 'works') {
    const { Works } = await import('../../src/ruins/works.js'), X = S.X = new Works({ stage, terra, world, bus }), T = world.nature.length ? world.nature : [0]; X._look = () => {}; let clock = W.clock;
    S.work = async (kind, o = {}) => { for (const [id, q] of [...X.live]) X._drop(id, q); const d = o.dist ?? 80, a = o.side ?? 0, q = at(W.v.x + Math.sin(W.v.yaw + a) * d, W.v.z + Math.cos(W.v.yaw + a) * d), s = { id: o.great ? 'G0' : o.hull ? 'X0' : 'W0', kind, size: o.size ?? 34, seed: o.seed ?? 7, tone: o.tone ?? T[0], tone2: o.tone2 ?? T[1] ?? T[0], yaw: 0 }; q.F = frame(q.up, o.yaw ?? 0.4); await X._raise(s, q); const l = [...X.live.values()][0]; l.seen = 1; l.k2 = o.far ? 0 : 1; return `${kind} ${l.meshes.map((m) => m.geometry.index.count / 3)} r ${l.radius.toFixed(0)} h ${l.height.toFixed(0)} glow ${l.glow.length} bones ${l.pivots.length}`; };
    tick.push((dt, t) => { X.update(dt, t + (S.skip || 0), S.come === undefined ? W.player : { ...W.player, pos: (S.come && [...X.live.values()][0]?.F && [...X.live.values()][0].pos) || W.player.pos }, clock); lamps(X.light ? [X.light] : [], stage.eye); }); W.step(0.016, 0);
  }
  if (mode === 'fx') {                                          // one-shot effects around the walker, seen from behind at a few steps
    const { Effects } = await import('../../src/gfx/effects.js'), f = S.fx = new Effects({ stage, terra, bus }), Me = { ...W.player, pos: [0, 0, 0], facing: [0, 0, 1], speed: 0 }; S.me = Me; S.meAt = (x, z) => { const q = at(x, z); for (let i = 0; i < 3; i++) { Me.pos[i] = q.pos[i]; Me.up[i] = q.up[i]; } return q.pos; }; S.meAt(num('mx', 0), num('mz', 4)); S.at = at;
    const b = new Mesher().paint([0.03, 0.03, 0.04]).lathe([[0.26, 0], [0.22, 0.8], [0.2, 1.3], [0.1, 1.5], [0.13, 1.62], [0, 1.78]], { sides: 10 }); const body = cast(new THREE.Mesh(b.build(), lit())); stage.add(body, Me.pos); S.body = body; tick.push((dt, t) => { f.update(dt, t, Me); S.each?.(dt, t); lamps(f.lights, stage.eye); }); W.step(0.016, 0);
  }
  if (mode === 'answer') {                                      // the Answer in front of the eye, for someone with `rings` rings
    const { Answer } = await import('../../src/life/answer.js'), { gather, brew } = await import('../../src/essence/self.js'), { ecologyOf } = await import('../../src/essence/ecology.js'), eco = ecologyOf(world); let a = null;
    S.answer = async (rings = 3, salt = 1, d = 3.2) => { a?.dispose(); const me = W.player.self = new Self(); for (let i = 0; i < rings; i++) me.drink(brew([gather(me, eco.flora[(i * 3 + salt) % eco.flora.length], world), gather(me, eco.flora[(i * 5 + salt * 2) % eco.flora.length], world)])); const u = W.player.up; a = S.a = new Answer({ stage, terra, world, self: me, bus, from: at(0, 0).pos, range: [4, 26] }); for (let i = 0; i < 200 && !a.form; i++) await new Promise((r) => setTimeout(r, 20)); const l = a.pos, away = d; W.v.x = l[0] - Math.sin(W.v.yaw) * away; W.v.z = l[2] - Math.cos(W.v.yaw) * away; return { rings: me.rings.length, chord: me.chord.map((v) => +v.toFixed(2)), tris: a.form?.tris }; };
    S.step = (d) => { const l = a.pos; W.v.x = l[0] - Math.sin(W.v.yaw) * d; W.v.z = l[2] - Math.cos(W.v.yaw) * d; }; S.force = (o) => { a.open = o; a.still = o; };
    tick.push((dt, t) => { if (!a) return; W.player.speed = 0; a.update(dt, t, W.player); lamps([a.light], stage.eye); }); W.step(0.016, 0);
  }
  if (mode === 'walk') {
    const { Remainders } = await import('../../src/ruins/remainders.js'), R = S.R = new Remainders({ stage, terra, world, bus }); tick.push((dt, t) => { R.update(dt, t, W.player, W.clock); lamps(R.lights, stage.eye); }); const said = S.said = []; bus.on('*', (k, d) => said.push(k));
    S.find = async (kind, test = () => true) => { const all = kind === 'mark' ? S.L.cells.near([0, 1, 0], 9000) : R.cells.near([0, 1, 0], 9000); all.sort((a, b) => b.dir[1] - a.dir[1]); for (const s of all) { if (kind !== 'mark' && kind !== 'any' && s.kind !== kind) continue; if (!test(s)) continue; const q = kind === 'mark' ? S.L.place(s) : R._settle(s); if (!q) continue; S.go(q.pos, 0); return { kind: s.kind, size: Math.round(s.size), machine: !!s.machine, pos: q.pos, z: q.F.z, x: q.F.x }; } return null; };
  }
}
