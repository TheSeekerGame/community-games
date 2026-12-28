// The Seeker, looked at every way.
//   show=line&list=idle,walk,run,...   a row of them, each in a state (see STATES)
//   show=strip&state=walk&n=8&step=0.1 the same one at n moments, step seconds apart, side by side
//   show=one&state=idle                one, alive (turntable: spin=30 degrees a second)
//   yaw=180 turns each (0 faces the eye when cam bearing is 0)   gap=1.1  warm=3 seconds lived before the picture
//   depth=0,3,8&seed=3 grown selves, one depth each    nature=all|0..7 with one nature strong    hold=fork|cup|...
//   windx, windz m/s in the world    inside=1 lit as aboard    cam/fov/lines/sun/fog as in viewer.js
// window.S, for --steps: set(i, state), go(seconds), yaw(degrees), strip(state, step, yaw, lived), change(from, to, step, yaw), cost(),
//   blow(name, secs, step, yaw, motion): a fight pose at n moments, step seconds apart, the blade out; name '' is the ready stance
import { SeekerBody } from '../../src/seeker/body.js';
import { Self, brew } from '../../src/essence/self.js';
import { ranked } from '../../src/essence/essence.js';
import { NAME } from '../../src/essence/tones.js';
import { Rng } from '../../src/core/hash.js';
import { Mesher } from '../../src/gfx/kit.js';
import { lit, U as UNI } from '../../src/gfx/materials.js';
import { bits } from '../../src/seeker/growth.js';
import { toolGeometry } from '../../src/craft/tool-model.js';

export const STATES = {
  idle: {}, walk: { speed: 1.4 }, stroll: { speed: 0.8 }, jog: { speed: 3 }, run: { speed: 5 }, game: { speed: 3.7 }, sprint: { speed: 6.8 }, dash: { speed: 9.4 }, back: { speed: -1 }, turn: { turn: 1.8 }, curve: { speed: 5, turn: 1.6 },
  up: { speed: 1.6, slope: [0.45, 0] }, down: { speed: 1.6, slope: [-0.45, 0] }, side: { speed: 1.4, slope: [0, 0.35] },
  rise: { mode: 'fall', vy: 3.5, speed: 4 }, fall: { mode: 'fall', vy: -7, speed: 3 }, glide: { mode: 'glide', vy: -2.5, speed: 13 }, bank: { mode: 'glide', vy: -2.5, speed: 13, turn: 1.0 },
  tread: { mode: 'swim', speed: 0 }, swim: { mode: 'swim', speed: 1.6 }, dive: { mode: 'swim', speed: 1.8, sub: 1, vy: -0.6 }, climb: { mode: 'climb', vy: 0.8 }, knocked: { mode: 'knocked' },
  sit: { mode: 'sit' }, cross: { mode: 'sit', sit: 'cross' }, seat: { mode: 'seat' },
  ring: { action: 'ring', actionT: 0.5, tool: 'fork' }, reach: { action: 'reach', act: 2.2 }, plant: { action: 'plant', act: 3 }, cast: { action: 'cast', act: 1.5, tool: 'rod' }, reel: { action: 'reel', actionT: 0.5, tool: 'rod' }, drink: { action: 'drink', act: 4, tool: 'cup' }, sitdrink: { mode: 'sit', action: 'drink', act: 4, tool: 'cup' }, pour: { action: 'pour', act: 4, tool: 'thermos' }, read: { action: 'read', actionT: 0.5, tool: 'slate' }, stow: { action: 'stow', act: 1.6 },
  fork: { tool: 'fork' }, cup: { tool: 'cup' }, sitcup: { mode: 'sit', tool: 'cup' }, rod: { tool: 'rod' }, lantern: { tool: 'lantern' }, slate: { tool: 'slate' }, specimen: { tool: 'specimen' }, runfork: { speed: 5, tool: 'fork' },
};
// someone who has drunk `depth` strange things, one after another
export function selfOf(seed, depth, nature = -1) {
  const r = new Rng(seed, 'self'), s = new Self(); for (let i = 0; i < depth; i++) { const chord = new Array(8).fill(0); if (nature >= 0) chord[nature] = 1; else { chord[r.int(1, 7)] += 1; chord[r.int(0, 7)] += r.range(0.2, 0.8); } const t = chord.reduce((a, b) => a + b); s.drink({ seed: r.u32(), chord: chord.map((v) => v / t), depth: i + 1 }); if (nature >= 0) s.chord = chord.map((v, t) => (t === nature ? num1(depth) : t === 0 ? 1 - num1(depth) : 0)); } s._settle && s._settle(depth); if (depth) s.fork = { seed: s.seed, chord: s.chord.slice(), depth, name: '' }; return s;
}
const num1 = (d) => (d > 4 ? 0.62 : 0.30);
const num = (p, k, d) => (p.has(k) ? Number(p.get(k)) : d);

export async function make(ctx) {
  const { THREE, add, onFrame, params: P, look, scene } = ctx; ctx.U0 = UNI;
  const show = P.get('show') || 'one', gap = num(P, 'gap', 1.15), warm = num(P, 'warm', 3), yaw = num(P, 'yaw', 0) * Math.PI / 180, D = 1 / 60, live = P.get('live') !== '0', spin = num(P, 'spin', 0) * Math.PI / 180;
  const names = show === 'line' ? P.get('list').split(',') : show === 'strip' ? Array.from({ length: num(P, 'n', 8) }, () => P.get('state') || 'walk') : [P.get('state') || 'idle'];
  const wind = [num(P, 'windx', 0), 0, num(P, 'windz', 0)], bodies = [], W = [0, 0, 0];
  const motionOf = (b, t) => { const s = b.state, m = { ...s }; if (s.act) m.actionT = (t % (s.act + 0.6)) / s.act > 1 ? (m.action = null, 0) : (t % (s.act + 0.6)) / s.act; const a = b.yaw, c = Math.cos(a), q = Math.sin(a); W[0] = wind[0] * c - wind[2] * q; W[2] = wind[0] * q + wind[2] * c; m.wind = W; return m; };
  const live1 = (b, sec) => { const n = Math.round(sec / D); for (let i = 0; i < n; i++) { b.t += D; b.body.update(D, b.t, motionOf(b, b.t)); } };
  const set = (b, name) => { b.name = name; b.state = STATES[name] || {}; b.body.hold(b.state.tool || P.get('hold') || null, b.state.opts); };
  const setup = P.get('from');                                 // a state to come from: strip shows the change
  for (let i = 0; i < names.length; i++) {
    const body = new SeekerBody(), b = { body, i, t: num(P, 't0', 0), yaw: yaw + (show === 'line' ? num(P, 'yawstep', 0) * Math.PI / 180 * i : 0) }; bodies.push(b);
    const x = (i - (names.length - 1) / 2) * gap; add(body.root, [x, num(P, 'lift', 0), 0]); body.root.rotation.y = b.yaw;
    set(b, setup || names[i]); live1(b, warm); if (setup) { set(b, names[i]); }
    if (show === 'strip') live1(b, i * num(P, 'step', 0.1)); else if (setup) live1(b, num(P, 'after', 0.2));
  }
  const depths = P.has('depth') ? P.get('depth').split(',').map(Number) : null, nature = P.get('nature'), label = [];
  if (depths || nature) bodies.forEach((b, i) => { const d = depths ? depths[i % depths.length] : 6, k = nature === 'all' ? i : nature ? Number(nature) : -1, s = selfOf(num(P, 'seed', 1) + i * 17, d, k); b.self = s; b.body.setSelf(s); live1(b, 1); label.push(`${d}: ${ranked(s.chord).map((t) => `${NAME[t]} ${s.chord[t].toFixed(2)}`).join(' ')}  ${b.body.growth.geometry ? b.body.growth.geometry.userData.triangles : 0} tris`); });
  if (label.length) console.log(label.join(' | '));
  { const m = new Mesher(); bits[2](m, 5, 1); const geo = m.build(); for (const b of bodies) if (b.state.tool === 'specimen') { const o = new THREE.Mesh(geo, lit()); o.scale.setScalar(1.6); b.state.opts = { model: o }; set(b, b.name); live1(b, 0.8); } }
  if (P.get('inside') === '1') bodies.forEach((b) => b.body.setInside(true));
  console.log('body tris', bodies[0].body.body.geometry.userData.triangles, 'cloak', bodies[0].body.cloak.geometry.drawRange.count / 3, 'cost ms', bodies[0].body.cost.toFixed(3));
  look({ dist: show === 'one' ? 3.2 : 1.05 * names.length + 1.5, height: 1.25, bearing: 0, target: 0.95 });
  window.S = { bodies,
    strip: (name, step = 0.1, a = 0, lived = 3) => { bodies.forEach((b, i) => { b.yaw = b.body.root.rotation.y = a * Math.PI / 180; b.t = 10; set(b, name); b.body.reset(); live1(b, lived + i * step); }); },
    change: (from, to, step = 0.08, a = 0) => { bodies.forEach((b, i) => { b.yaw = b.body.root.rotation.y = a * Math.PI / 180; b.t = 10; set(b, from); b.body.reset(); live1(b, 2.4); set(b, to); live1(b, i * step); }); },
    blow: (name, secs, step = 0.04, a = 0, o = {}, t0 = 0) => { const T = toolGeometry({ id: 'cutter', parts: [], seed: 3, stats: { band: 1 } }); bodies.forEach((b, i) => { if (!b.tool) { b.tool = new THREE.Mesh(T.geometry, lit()); b.body.sockets.handR.add(b.tool); } b.yaw = b.body.root.rotation.y = a * Math.PI / 180; set(b, 'idle'); b.body.reset(); b.t = 10; const go = (sec, f) => { for (let q = 0; q < Math.round(sec / D); q++) { b.t += D; b.body.update(D, b.t, { ready: true, wind, ...o, ...f(q * D) }); } }; go(1.5, () => ({})); const T1 = t0 + i * step; go(T1, (t) => (name && t < secs ? { action: name, actionT: t / secs } : {})); const hot = name.startsWith('strike') ? Math.exp(-T1 * 3) : 0; b.body.blade.set(T.tip, 1 * (1 + 0.42 * hot), hot, [0.55, 0.9, 1], 1.1); }); },
    set: (i, n) => set(bodies[i], n), go: (s) => bodies.forEach((b) => live1(b, s)), yaw: (a) => bodies.forEach((b) => { b.yaw = b.body.root.rotation.y = a * Math.PI / 180; }), cost: () => { const b = bodies[0], r = []; for (let k = 0; k < 5; k++) { const t0 = performance.now(); live1(b, 5); r.push(((performance.now() - t0) / 300).toFixed(3)); } return r.join(' '); } };
  // inside=1: a lamp-lit room, as aboard
  if (P.get('inside') === '1') onFrame(() => { UNI.uCabAmb.value.set(0.10, 0.092, 0.095); UNI.uSunCol.value.set(0, 0, 0); const e = scene.position; UNI.uLightPos.value[0].set(1.1, 0.9, -1.4, 7); UNI.uLightCol.value[0].set(2.0, 1.05, 0.45); });
  onFrame((dt, t) => { if (!live || show !== 'one') return; const b = bodies[0]; b.t += dt; b.yaw += spin * dt; b.body.root.rotation.y = b.yaw; b.body.update(dt, b.t, motionOf(b, b.t)); });
}
