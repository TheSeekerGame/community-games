// The ship, from outside and from inside.
//   viewer.html?scene=ship&view=out|<an anchor: helm stand door coffee still garden tank shelf bunk bunkEye terminal heart window bench outside>|shot0..6|free
//     at=x,y,z&to=x,y,z   a camera of your own in the ship's frame (view=free)     fov=62
//     alt=0        how high the ship hangs over the ground (m); above 3000 the ground becomes a globe
//     space=1      no air at all: black space and a planet          thr=0 land=1 ramp=1 brew=0 bank=0 fold=0
//     fill=1       stand-in finds on the shelf, plants in the garden, fish in the water, an infusion in the still and the cup
//     grow=depth&chord=0,0,0,0,0,1,0,0    rain= frost= breath=     who=coffee|window|bench|outside|none (a stand-in figure)
// Everything can be changed while it runs: window.V (same names), ctx.sun, ctx.weather.
import { Ship } from '../../src/ship/ship.js';
import { Mesher, bezier } from '../../src/gfx/kit.js';
import { lit, cast, U } from '../../src/gfx/materials.js';
import { A } from '../../src/gfx/composite.js';
import { light, airOf } from '../../src/gfx/air.js';
import { INK, hex, mix, scale } from '../../src/core/color.js';
import { Rng } from '../../src/core/hash.js';
import { norm } from '../../src/core/math.js';
import { TINT } from '../../src/essence/tones.js';

function figure(THREE) {                                         // 1.75 m, hooded, for scale only
  const b = new Mesher(), g = INK.gold; b.lathe([[0.27, 0.05], [0.25, 0.35], [0.21, 0.8], [0.19, 1.1], [0.215, 1.32], [0.17, 1.42], [0.10, 1.47]], { sides: 16, warp: (a, r, y) => [r * (1 + 0.07 * Math.sin(a * 7 + y * 3) * (1.3 - y)), y], color: (u, v) => mix(INK.goldDeep, g, v) });
  b.push().translate(0, 1.56, 0.01); b.lathe([[0.10, -0.12], [0.135, -0.04], [0.14, 0.05], [0.10, 0.15], [0.03, 0.2], [0, 0.205]], { sides: 14, color: g }); b.paint(INK.shadow).push().translate(0, 0.0, 0.055).scale(0.1, 0.12, 0.09); b.ball(1, { detail: 2 }); b.pop(); b.pop();
  for (const s of [-1, 1]) { b.tube(bezier([s * 0.2, 1.33, 0], [s * 0.27, 1.1, 0.02], [s * 0.22, 1.0, 0.12], [s * 0.08, 1.12, 0.27], 6), [0.07, 0.065, 0.06, 0.055, 0.05, 0.045, 0.04], { sides: 7, color: mix(INK.goldDark, g, 0.4) }); b.tube([[s * 0.1, 0.3, 0], [s * 0.1, 0.06, 0.02]], 0.06, { color: INK.shadow }); b.push().translate(s * 0.1, 0, 0.05); b.paint(INK.shadow).box(0.1, 0.07, 0.24, { bevel: 0.02 }); b.pop(); }
  const m = cast(new THREE.Mesh(b.build({ crease: 50 }), lit({ interior: true, wrap: 0.3 }))); const o = cast(new THREE.Mesh(m.geometry, lit({ wrap: 0.3 }))); const r = new THREE.Group(); r.add(m, o); r.userData = { in: m, out: o }; return r;
}
export async function make(ctx) {
  const { THREE, stage, pipe, world, params: P, onFrame, at, info } = ctx, num = (k, d) => (P.has(k) ? Number(P.get(k)) : d), vec = (k) => (P.has(k) ? P.get(k).split(',').map(Number) : null);
  const t0 = performance.now(), ship = new Ship({}); console.log(`ship built in ${Math.round(performance.now() - t0)} ms`, JSON.stringify(ship.triangles)); window.ship = ship;
  const V = window.V = { view: P.get('view') || 'out', at: vec('at'), to: vec('to'), fov: num('fov', 62), alt: num('alt', 0), space: num('space', 0), thr: num('thr', 0), land: num('land', 1), ramp: num('ramp', 1), brew: num('brew', 0), bank: num('bank', 0), fold: num('fold', 0), grow: num('grow', 0), chord: vec('chord') || [0, 0, 0, 0, 0, 0, 1, 0], rain: num('rain', 0), frost: num('frost', 0), breath: num('breath', 0), who: P.get('who') || 'none', pour: num('pour', 0), roll: 0, exp: null, cupAt: 'table' };
  const pos = at(0, 0, 0); stage.add(ship.root, pos); const ground = [...stage.items][0]; ctx.look({ dist: 17, height: 4.2, bearing: 38, target: 2.6 });
  // a country to look at: hills, trees, stones, far mountains
  const R = new Rng(5, 'land'), land = [], mat = lit(), put = (b, p, o) => { const m = cast(new THREE.Mesh(b.build(o), mat)); ctx.add(m, p); land.push(m); };
  for (let i = 0; i < 46; i++) { const a = R.range(0, 6.283), r = 17 + 150 * R.next() ** 1.6, h = R.range(7, 19), b = new Mesher().paint(world.pal.bark).tube(bezier([0, 0, 0], [R.range(-1, 1), h * 0.3, 0], [R.range(-1.5, 1.5), h * 0.7, 0], [0, h, R.range(-1, 1)], 6), [0.4, 0.3, 0.22, 0.17, 0.12, 0.08, 0.03]); for (let k = 0; k < 5; k++) { const y = h * (0.4 + k * 0.13); b.push().translate(0, y, 0).lathe([[2.5 - k * 0.42, 0], [1.1 - k * 0.18, 0.7], [0, 1.9]], { sides: 8, warp: (q, rr, yy) => [rr * (1 + 0.25 * Math.sin(q * 3 + k)), yy - rr * 0.18], color: (u, v) => mix(world.pal.f0, world.pal.f1, v) }).pop(); } put(b, [Math.sin(a) * r, -0.2, Math.cos(a) * r]); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.4, r = 420 + 260 * R.next(), h = R.range(70, 210), w = h * R.range(1, 1.7); put(new Mesher().lathe([[w * 1.4, 0], [w * 0.75, h * 0.4], [w * 0.35, h * 0.75], [w * 0.08, h]], { sides: 22, warp: (q, rr, y) => [rr * (1 + 0.22 * Math.sin(q * 3 + i) + 0.12 * Math.sin(q * 7 + y * 0.05)), y * (1 + 0.1 * Math.sin(q * 5))], color: (u, v) => mix(world.pal.g0, world.pal.rock, 0.3 + v * 0.7) }), [Math.sin(a) * r, -8, Math.cos(a) * r], { crease: 60 }); }
  for (let i = 0; i < 30; i++) { const a = R.range(0, 6.283), r = R.range(9, 60), q = R.range(0.3, 1.5); put(new Mesher().paint(world.pal.rock, { gloss: 0.2 }).ball(q, { detail: 2, warp: (p) => 1 + 0.2 * Math.sin(p[0] * 4 + i) + 0.12 * Math.sin(p[2] * 7) }), [Math.sin(a) * r, q * 0.1, Math.cos(a) * r]); }
  // the globe, for when the ship is high; and a planet for black space
  let globe = null, ball = null; const globeOf = (r, seed) => { const b = new Mesher(), rows = []; for (let j = 0; j <= 90; j++) { const row = []; for (let i = 0; i < 140; i++) { const a = -i / 140 * 6.283, e = (j / 90 - 0.5) * Math.PI; row.push([Math.cos(e) * Math.sin(a) * r, Math.sin(e) * r, Math.cos(e) * Math.cos(a) * r]); } rows.push(row); } const f = (p) => { const [x, y, z] = p.map((v) => v / r * 3.1 + seed); return Math.sin(x * 2.1 + Math.sin(y * 3.7) * 1.3) * Math.sin(y * 1.9 + Math.sin(z * 2.9) * 1.4) + 0.5 * Math.sin(x * 6 + z * 5) * Math.sin(y * 7 + x * 3); }; b.grid(rows, { wrap: true, color: (u, v, p) => { const h = f(p); return h > 0.1 ? mix(world.pal.g0, world.pal.sand, Math.min(1, h)) : mix(world.pal.water, world.pal.g0, 0.15); } }); return new THREE.Mesh(b.build({ crease: 90 }), lit()); };
  // a few stars
  { const n = 256, faces = []; for (let f = 0; f < 6; f++) { const d = new Uint8Array(n * n * 4); for (let i = 0; i < 520; i++) { const k = (R.int(0, n - 1) * n + R.int(0, n - 1)) * 4, m = 40 + 215 * R.next() ** 5, w = R.next(); d[k] = m * (0.8 + 0.2 * w); d[k + 1] = m * 0.88; d[k + 2] = m * (1 - 0.2 * w); d[k + 3] = 255; } faces.push({ data: d, width: n, height: n }); } const t = new THREE.CubeTexture(faces.map((f) => new THREE.DataTexture(f.data, n, n))); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; A.tStars.value = t; }
  const man = figure(THREE); ship.root.add(man); const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), eyeL = new THREE.Vector3(), toL = new THREE.Vector3(), center = new THREE.Vector3(); pipe.shadowCenter = center; const airG = airOf(world);
  let grown = '';
  if (num('fill', 0)) {
    const mk = (f) => { const b = new Mesher(); f(b); return cast(new THREE.Mesh(b.build({ crease: 35 }), lit({ interior: true, wrap: 0.3 }))); };
    const flower = (i) => mk((b) => { const c = TINT[i % 8], h = 0.22 + 0.2 * R.next(); b.tube([[0, 0, 0], [0.02, h * 0.6, 0], [0, h, 0.02]], [0.009, 0.007, 0.005], { sides: 5, color: world.pal.f0 }); b.push().translate(0, h, 0.02); b.lathe([[0.01, 0], [0.07, 0.05], [0.09, 0.09], [0.03, 0.05], [0, 0.04]], { sides: 7, color: (u, v) => mix(c, INK.pale, v * 0.4), mat: { glow: 0.35 } }); b.pop(); for (const s of [-1, 1]) b.blade([[0, h * 0.3, 0], [s * 0.08, h * 0.5, 0.02], [s * 0.15, h * 0.42, 0.03]], [0.01, 0.03, 0.002], [0, 0.2, 1], { color: world.pal.f1 }); });
    const find = (i) => mk((b) => { const c = TINT[(i * 3) % 8]; if (i % 3 === 0) for (let k = 0; k < 4; k++) { b.push().rotateY(k * 1.7).rotateX(0.35 * (k > 0)); b.lathe([[0.025, 0], [0.03, 0.10 + 0.03 * k], [0, 0.17]], { sides: 5, color: c, mat: { gloss: 0.9, glow: 0.25 } }); b.pop(); } else if (i % 3 === 1) b.lathe([[0, 0], [0.05, 0], [0.07, 0.05], [0.04, 0.10], [0.03, 0.13], [0.04, 0.15]], { sides: 12, color: mix(c, INK.bone, 0.4), mat: { gloss: 0.5 } }); else b.push().translate(0, 0.05, 0).scale(1.2, 0.8, 1).ball(0.06, { detail: 2, warp: (p) => 1 + 0.15 * Math.sin(p[0] * 9 + i), color: mix(c, world.pal.rock, 0.6), mat: { gloss: 0.4 } }).pop(); });
    const fish = [0, 1, 2, 3].map((i) => { const o = mk((b) => b.tube([[0, 0, -0.09], [0, 0, -0.05], [0, 0, 0], [0, 0, 0.05], [0, 0, 0.075]], [0.022, 0.008, 0.024, 0.022, 0.004], { sides: 7, section: null, color: TINT[(i * 2 + 1) % 8], mat: { gloss: 0.6, glow: 0.25 } })); o.scale.x = 0.5; return o; });
    ship.setContents({ garden: Array.from({ length: 8 }, (_, i) => flower(i)), shelf: Array.from({ length: 12 }, (_, i) => (i === 5 || i === 10 ? null : find(i))), tank: fish, still: [{ color: scale(TINT[5], 0.6), level: 0.7, glow: 0.6 }, { color: scale(TINT[2], 0.6), level: 0.5, glow: 0.3 }, null, { color: scale(TINT[7], 0.6), level: 0.4, glow: 0.8 }] }); ship.cup.setDrink({ color: scale(TINT[5], 0.35), glow: 0.5, tint: [0.7, 0.95, 1.1] });
    onFrame((dt, t) => fish.forEach((o, i) => { const a = t * (0.25 + i * 0.06) * (i % 2 ? 1 : -1) + i * 2, r = 0.14 + 0.04 * i; o.position.set(Math.sin(a) * r, 0.5 + i * 0.3 + 0.08 * Math.sin(t * 0.4 + i), Math.cos(a) * r); o.rotation.y = a + (i % 2 ? 1 : -1) * Math.PI / 2; }));
  }
  onFrame((dt, t) => {
    const up = norm(pos), R0 = world.radius; const p0 = at(0, V.alt, 0); pos[0] = p0[0]; pos[1] = p0[1]; pos[2] = p0[2]; ship.root.rotation.set(0, 0, V.roll);
    const high = V.alt > 3000 || V.space; ground.visible = !high; for (const o of land) { o.visible = !high; }
    if (high && !V.space && !globe) { globe = globeOf(R0 - 60, 1.7); stage.add(globe, [0, 0, 0]); } if (globe) globe.visible = high && !V.space;
    if (V.space && !ball) { ball = globeOf(3000, 4.2); stage.add(ball, [0, 0, 0]); } if (ball) { ball.visible = !!V.space; const d = V.ballAt || [6200, -1500, 1500]; ball.userData.at = [pos[0] + d[0], pos[1] + d[1], pos[2] + d[2]]; }
    const inside = V.view !== 'out'; let eye, to; const a = ship.anchors[V.view];
    if (V.view.startsWith('shot')) { const s = ship.shots[+V.view.slice(4)]; eye = s.eye; to = s.target; pipe.camera.fov = s.fov; V.who = s.at; }
    else if (a) { eye = [a.pos[0], a.pos[1] + (a.eye ? 0 : 1.62), a.pos[2]]; to = [eye[0] + a.dir[0], eye[1] + a.dir[1], eye[2] + a.dir[2]]; pipe.camera.fov = V.fov; }
    else if (V.view === 'free') { eye = V.at; to = V.to; pipe.camera.fov = V.fov; }
    if (eye) {
      ship.root.updateMatrix(); q.copy(ship.root.quaternion); eyeL.set(...eye).applyQuaternion(q); toL.set(...to).applyQuaternion(q); stage.eye = [pos[0] + eyeL.x, pos[1] + eyeL.y, pos[2] + eyeL.z]; stage.place(); const c = pipe.camera; c.up.set(0, 1, 0).applyQuaternion(q); c.lookAt(toL.x - eyeL.x, toL.y - eyeL.y, toL.z - eyeL.z);
    } else if (V.alt) { const c = pipe.camera, k = ctx.cam, b = k.bearing * Math.PI / 180; stage.eye = [pos[0] + Math.sin(b) * k.dist, pos[1] + k.height, pos[2] + Math.cos(b) * k.dist]; stage.place(); c.up.set(0, 1, 0); c.lookAt(pos[0] - stage.eye[0], pos[1] + k.target - stage.eye[1], pos[2] - stage.eye[2]); pipe.camera.fov = V.fov; } else { stage.place(); pipe.camera.fov = V.fov; }
    pipe.camera.updateProjectionMatrix();
    const sa = ctx.sun.az * Math.PI / 180, ch = Math.sqrt(Math.max(0, 1 - ctx.sun.h ** 2)), L = light(V.space ? null : airG, { alt: Math.max(1.5, stage.eye[1] - R0), up, sun: [Math.sin(sa) * ch, ctx.sun.h, Math.cos(sa) * ch], sunColor: [1, 0.95, 0.9], weather: ctx.weather, aurora: world.air.aurora }); if (V.space) A.uAlt.value = 1e6; A.uSea.value.x = 0;
    const night = V.space ? 0.1 : L.night, exp = V.exp ?? L.exposure; pipe.look.uExp.value = exp; const isIn = inside && V.view !== 'outside' && !(V.view === 'free' && Math.abs(eye[0]) > 3.4) && V.view !== 'shot5';
    pipe.shadowRadius = isIn ? 15 : 28; if (V.shadow) pipe.shadowRadius = V.shadow; center.copy(ship.root.position).addScaledVector(v3.set(up[0], up[1], up[2]), 2.5);
    ship.setGlass({ rain: V.rain, frost: V.frost, fog: V.breath }); const key = V.chord + '|' + V.grow; if (key !== grown) { grown = key; ship.setGrowth(V.chord, V.grow); }
    const st = { throttle: V.thr, speed: V.thr * 100, landed: V.land, ramp: V.ramp, night, brewing: V.brew, power: 1, inside: isIn, folding: V.fold, bank: V.bank, exposure: exp }; ship.update(dt, t, st);
    ship.placeCup(V.cupAt); if (V.cupAt === 'machine') { if (V.pour < 0.3) ship.cup.fill = 0; ship.coffee.pour(V.pour, undefined, ship.cup); }
    const amb = ship.ambient([U.uSkyCol.value.x, U.uSkyCol.value.y, U.uSkyCol.value.z], night); U.uCabAmb.value.set(...amb); U.uCabUp.value.set(0, 1, 0).applyQuaternion(ship.root.quaternion);
    m4.compose(ship.root.position, ship.root.quaternion, v3.set(1, 1, 1)); const ls = ship.lamps(st); for (let i = 0; i < 8; i++) { const l = ls[i]; if (!l) { U.uLightPos.value[i].w = 0; continue; } v3.set(...l.pos).applyMatrix4(m4); U.uLightPos.value[i].set(v3.x, v3.y, v3.z, l.radius); U.uLightCol.value[i].set(...l.color); }
    const w = ship.anchors[V.who]; man.visible = !!w; if (w) { man.position.set(...w.pos); man.rotation.y = Math.atan2(w.dir[0], w.dir[2]); man.userData.in.visible = V.who !== 'outside'; man.userData.out.visible = V.who === 'outside'; }
    window.INFO = `${pipe.renderer.info.render.calls} calls ${pipe.renderer.info.render.triangles} tris`;
  });
}
