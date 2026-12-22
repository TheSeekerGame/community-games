// The seekers of SEEKER NET. ?scene=crew&mode=sheet&tokens=29,2,...&look=a|1..6&cols=8   mode=one&token=3   mode=walk   mode=cabin
import { Bot, modelOf } from '../../src/crew/bot.js';
import { Crew } from '../../src/crew/crew.js';
import * as Art from '../../src/crew/art.js';
import { Mesher } from '../../src/gfx/kit.js';
import { lit, cast, U } from '../../src/gfx/materials.js';
import { INK, hex, mix } from '../../src/core/color.js';
import { Bus } from '../../src/core/bus.js';
Art.setReader(((r) => (n) => r('../' + 'x', n))((_, n) => load(n)));
async function load(name) { const r = await fetch('../assets/seekernet/' + name); if (name.endsWith('.json')) return r.json(); const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return { w: bmp.width, h: bmp.height, rgba: g.getImageData(0, 0, bmp.width, bmp.height).data }; }
export async function make(ctx) {
  const { THREE, params, add, look, onFrame, stage } = ctx, mode = params.get('mode') || 'sheet'; await Art.loadMeta();
  const lk = (params.get('look') || 'a'), LOOK = lk === 'a' ? { activated: true } : { stage: Number(lk) };
  if (mode === 'sheet') {
    const toks = params.get('tokens').split(',').map(Number), cols = Number(params.get('cols') || 6), gap = Number(params.get('gap') || 1), bots = window.bots = [], rows = Math.ceil(toks.length / cols), yaw = Number(params.get('yaw') || 0);
    const dark = params.get('dark') === '1'; if (dark) { const m = new Mesher().paint(hex('#23262d')); m.quad([-30, -5, -1.2], [30, -5, -1.2], [30, 20, -1.2], [-30, 20, -1.2]); add(new THREE.Mesh(m.build(), lit({ interior: true, doubleSide: true })), [0, 0, 0]); }
    for (let i = 0; i < toks.length; i++) { const b = new Bot({ interior: dark }); await b.build(toks[i], params.get('stages') ? (i % 7 === 6 ? { activated: true } : { stage: i % 7 + 1 }) : LOOK); const x = (i % cols - (cols - 1) / 2) * gap, y = 0.7 + (rows - 1 - Math.floor(i / cols)) * gap * 0.95; b.root.rotation.y = yaw; add(b.root, [x, y, 0]); bots.push(b); }
    look({ dist: rows * gap * 1.3 + 0.6, height: 0.6 + rows * gap * 0.5, bearing: 0, target: 0.2 + rows * gap * 0.46 }); window.S = { lamp: 0.3 };
    const MOODS = ['neutral', 'curious', 'wary', 'pleased', 'sleepy', 'startled'];
    onFrame((dt, t) => { if (dark) { U.uCabAmb.value.set(0.05, 0.056, 0.072); U.uSunCol.value.set(0, 0, 0); ctx.pipe.look.uExp.value = 1.6; const E = stage.eye, R = ctx.world.radius, h = rows * gap; for (const [k, x, y, z, r, c] of [[0, -cols * gap * 0.42, h * 0.75, 1.6, 9, [1.5, 0.95, 0.5]], [1, cols * gap * 0.45, h * 0.3, 1.4, 8, [0.2, 0.55, 0.6]]]) { U.uLightPos.value[k].set(x - E[0], R + y - E[1], z - E[2], r); U.uLightCol.value[k].set(...c); } } bots.forEach((b, i) => { if (window.YAW !== undefined) b.root.rotation.y = window.YAW; window.S.expo = ctx.pipe.look.uExp.value; b.update(dt, t, window.MOODS ? { ...window.S, mood: MOODS[i % 6] } : window.S); }); }); console.log('tris', bots.map((b) => b.model.triangles).join(' '));
  }
  if (mode === 'walk') return walk(ctx, LOOK); if (mode === 'cabin') return cabin(ctx, LOOK);
}
const chainOf = (LOOK) => ({ lookOf: () => LOOK, watch() {}, start() {} });

// ---- outside, with a stand-in for the player and rolling ground. window.W steers it: { go, sit, threat, night, wind, see }
async function walk(ctx, LOOK) {
  const { THREE, stage, world, onFrame, params, pipe } = ctx, R = world.radius, sea = params.get('water') ? -0.4 : null, hill = (x, z) => 1.6 * Math.sin(x * 0.11) * Math.cos(z * 0.13) + 0.5 * Math.sin(x * 0.31 + z * 0.23) + 0.12 * Math.sin(x * 1.1) * Math.sin(z * 0.9);
  const xz = (d) => [d[0] / d[1] * R, d[2] / d[1] * R], at = (x, z, h) => { const l = Math.hypot(x, R, z), k = (R + h) / l; return [x * k, R * k, z * k]; };
  const terra = { R, sea, world, alt: (d) => hill(...xz(d)), depth: () => 0, height: (p) => Math.hypot(...p) - R - hill(...xz(p)) }; terra.ground = (p) => ({ alt: hill(...xz(p)), normal: [0, 1, 0] });
  { const b = new Mesher(), S = 110, rows = []; for (let j = 0; j <= S; j++) { const row = []; for (let i = 0; i <= S; i++) { const f = (q) => Math.sign(q) * (Math.abs(q) * 24 + Math.pow(Math.abs(q), 3) * 170), x = f(i / S * 2 - 1), z = f(j / S * 2 - 1), q = at(x, z, hill(x, z)); row.push([q[0], q[1] - R, q[2]]); } rows.push(row); } b.grid(rows, { flip: true, color: (u, v, p) => mix(world.pal.g0, world.pal.g1, 0.5 + 0.5 * Math.sin(p[0] * 0.7 + Math.sin(p[2] * 0.9) * 2) * Math.sin(p[2] * 0.37)) }); stage.add(new THREE.Mesh(b.build({ crease: 80 }), lit()), [0, R, 0]); }
  if (sea !== null) { const b = new Mesher().paint(mix(world.pal.water, [0.2, 0.3, 0.35], 0.4), { gloss: 0.9 }); b.quad([-90, 0, 90], [90, 0, 90], [90, 0, -90], [-90, 0, -90]); stage.add(new THREE.Mesh(b.build(), lit()), [0, R + sea, 0]); }
  const me = cast(new THREE.Mesh(new Mesher().paint(INK.gold).lathe([[0.4, 0], [0.32, 0.6], [0.24, 1.1], [0.21, 1.3], [0.05, 1.58], [0, 1.6]], { sides: 12 }).paint(INK.shadow).ball(0.1, { detail: 1 }).build(), lit())), foot = [0, R, 0]; stage.add(me, foot);
  const stone = cast(new THREE.Mesh(new Mesher().paint(world.pal.rock, { gloss: 0.2 }).ball(0.8, { detail: 2, warp: (p) => 1 + 0.2 * Math.sin(p[0] * 4 + p[1] * 3) }).build(), lit())), stoneAt = at(4, 5, hill(4, 5) + 0.4); stage.add(stone, stoneAt);
  const shade = cast(new THREE.Mesh(new Mesher().paint(INK.shadow).tube([[0, 0, 0], [0.1, 1.6, 0], [0, 3.4, 0.1]], [0.16, 0.12, 0.05]).build(), lit())), shadeAt = [0, 0, 0]; stage.add(shade, shadeAt); shade.visible = false;
  const bus = window.bus = new Bus(), crew = window.crew = new Crew({ stage, bus, chain: chainOf(LOOK), ship: null }), W = window.W = { go: 1, sit: 0, threat: 0, night: 0, wind: world.air.wind, see: null, x: 0, z: 0, a: 0, cam: [4.6, 2.1, 0] }; for (const t of (params.get('tokens') || '3').split(',')) await crew.invite(Number(t));
  const V = (a) => new THREE.Vector3(...a), P = { pos: foot, vel: V([0, 0, 0]), up: V([0, 1, 0]), facing: V([0, 0, 1]), speed: 0, mode: 'foot' }, look = V([0, 0, 1]); let near = 9, far = 0, cross = 0, frames = 0;
  onFrame((dt, t) => {
    W.a += W.turn === undefined ? dt * 0.12 * Math.sin(t * 0.3) : dt * W.turn; const sp = P.speed += ((W.go ? W.go * 3.4 : 0) - P.speed) * Math.min(1, dt * 4); W.x += Math.sin(W.a) * sp * dt; W.z += Math.cos(W.a) * sp * dt; const p = at(W.x, W.z, hill(W.x, W.z) + (W.fly || 0)); P.up.set(...p).normalize(); P.facing.set(Math.sin(W.a), 0, Math.cos(W.a)).addScaledVector(P.up, -P.facing.dot(P.up)).normalize(); P.vel.copy(P.facing).multiplyScalar(sp); for (let i = 0; i < 3; i++) foot[i] = p[i]; P.mode = W.sit ? 'sit' : 'foot'; me.scale.y = W.sit ? 0.62 : 1; me.rotation.y = W.a;
    look.lerp(P.facing, 1 - Math.exp(-2 * dt)).normalize(); const c = W.cam, ca = Math.cos(c[2]), sa = Math.sin(c[2]), bx = -(look.x * ca + look.z * sa), bz = -(look.z * ca - look.x * sa), E = stage.eye; for (let i = 0; i < 3; i++) E[i] = p[i] + P.up.getComponent(i) * c[1]; E[0] += bx * c[0]; E[2] += bz * c[0]; { const h = Math.hypot(...E) - R, g = hill(E[0], E[2]) + 0.5; if (h < g) E[1] += g - h; } stage.place(); pipe.camera.up.copy(P.up); pipe.camera.lookAt(p[0] + P.up.x * 1.2 + look.x * 1.5 - E[0], p[1] + P.up.y * 1.2 - E[1], p[2] + P.up.z * 1.2 + look.z * 1.5 - E[2]);
    if (W.threat) { shade.visible = true; const q = at(W.x + Math.sin(W.a + 0.5) * W.threat, W.z + Math.cos(W.a + 0.5) * W.threat, 0); const g = at(q[0], q[2], hill(q[0], q[2])); for (let i = 0; i < 3; i++) shadeAt[i] = g[i]; } else shade.visible = false;
    crew.update(dt, t, { player: P, terra, inside: false, flight: { pos: at(-30, -20, 0), landed: true }, clock: { night: W.night }, weather: { wind: W.wind, storm: W.storm || 0 }, threat: W.threat ? shadeAt : null, interest: W.see ? [{ pos: stoneAt, kind: 'ruin', weight: 30 }] : null, finds: { singular: stoneAt }, expo: pipe.look.uExp.value });
    stage.place(); const l = crew.light(); U.uLightPos.value[0].w = 0; if (l) { U.uLightPos.value[0].set(l.pos[0] - E[0], l.pos[1] - E[1], l.pos[2] - E[2], l.radius); U.uLightCol.value[0].set(...l.color); }
    const m = crew.companion; if (m) { const d = Math.hypot(m.pos[0] - p[0], m.pos[1] - p[1], m.pos[2] - p[2]); if (frames++ > 60) { near = Math.min(near, d); far = Math.max(far, d); const a = V([m.pos[0] - E[0], m.pos[1] - E[1], m.pos[2] - E[2]]), b = V([p[0] - E[0], p[1] - E[1] + 1, p[2] - E[2]]); if (a.angleTo(b) < 0.1 && a.length() < b.length()) cross++; } window.STAT = { near: +near.toFixed(2), far: +far.toFixed(2), crossed: cross, frames, d: +d.toFixed(2), h: +terra.height(m.pos).toFixed(2), look: m.look.what, mood: m.moodNow, side: m.side }; }
  });
}

// ---- aboard: a small dark room with a window, a lamp, and a few places to be
async function cabin(ctx, LOOK) {
  const { THREE, stage, world, onFrame, params, pipe } = ctx, R = world.radius, F = 1.6, root = new THREE.Group(), org = [0, R + 0.2, 0], b = new Mesher(), wood = hex('#4a3527'), pad = hex('#2b3038'), W = 2.6, L = 6; stage.add(root, org);
  b.paint(wood, { gloss: 0.3 }); b.quad([-W, F, L], [W, F, L], [W, F, -L], [-W, F, -L], { mat: { ao: 0.9 } }); b.paint(pad); for (const s of [-1, 1]) b.quad([s * W, F, s * L], [s * W, F, -s * L], [s * W, F + 2.4, -s * L], [s * W, F + 2.4, s * L]); b.quad([-W, F + 2.4, -L], [W, F + 2.4, -L], [W, F + 2.4, L], [-W, F + 2.4, L]); b.quad([-W, F, -L], [W, F, -L], [W, F + 2.4, -L], [-W, F + 2.4, -L]); b.box(1.2, 0.8, 3, { y: 0 }); b.push().translate(-2, F, 1).box(1.1, 0.9, 3, { bevel: 0.04 }).pop(); b.push().translate(2, F, -2).box(1, 0.5, 2.2, { bevel: 0.04 }).pop(); for (const x of [-1.7, 1.7]) b.push().translate(x, F, L).box(1.8, 2.4, 0.2).pop(); b.push().translate(0, F, L).box(3.4, 0.7, 0.3).pop(); b.push().translate(0, F + 2, L).box(3.4, 0.4, 0.2).pop();
  root.add(new THREE.Mesh(b.build(), lit({ interior: true, doubleSide: true })));
  const dir = (x, y, z) => [x, y, z], ship = { root, anchors: { crew: [{ pos: [-0.2, F, 4.7], dir: dir(0, 0, 1), name: 'window' }, { pos: [1.4, F, 3.2], dir: dir(-1, 0, 0.3), name: 'table' }, { pos: [-1.4, F, 2.9], dir: dir(-1, 0, 0), name: 'terminal' }, { pos: [1.2, F, -1.4], dir: dir(1, 0, 0), name: 'garden' }, { pos: [0.4, F, -4], dir: dir(0, 0, -1), name: 'heart' }] }, floorAt: () => F, solids: [] };
  const bus = window.bus = new Bus(), crew = window.crew = new Crew({ stage, bus, chain: chainOf(LOOK), ship }); for (const t of (params.get('tokens') || '3,7,14').split(',')) await crew.invite(Number(t)); window.CAM = [0.9, F + 1.55, 1.2, -0.6, F + 1.25, 5]; window.W = { night: 0 };
  onFrame((dt, t) => {
    const c = window.CAM, E = stage.eye; E[0] = c[0]; E[1] = org[1] + c[1]; E[2] = c[2]; stage.place(); pipe.camera.up.set(0, 1, 0); pipe.camera.lookAt(c[3] - c[0], c[4] - c[1], c[5] - c[2]); const d = Math.max(U.uSkyCol.value.x, U.uSkyCol.value.y, U.uSkyCol.value.z); U.uCabAmb.value.set(0.035 + d * 0.05, 0.04 + d * 0.055, 0.055 + d * 0.06);
    pipe.look.uExp.value = Math.min(2, Math.max(1.05, pipe.look.uExp.value)); crew.update(dt, t, { inside: true, eye: E, clock: { night: window.W.night }, expo: pipe.look.uExp.value });
    const put = (i, x, y, z, r, col) => { U.uLightPos.value[i].set(x - E[0], org[1] + y - E[1], z - E[2], r); U.uLightCol.value[i].set(...col); }; put(0, -2, F + 1.8, 1.2, 5, [1.5, 0.95, 0.5]); put(1, 0, F + 1.2, -5, 5, [0.25, 0.7, 0.75]); const l = crew.light(); if (l) { U.uLightPos.value[2].set(l.pos[0] - E[0], l.pos[1] - E[1], l.pos[2] - E[2], l.radius); U.uLightCol.value[2].set(...l.color); }
  });
}
