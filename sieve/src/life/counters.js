// They come on some nights, in fog, when much has been taken. Tall, thin, black, made of
// straight lines. They do not walk: on every beat they are a little nearer. They go as many
// beats as they have limbs, and then they wait one. The small lights down the front are a tally.
// Close to you they stop, for a few beats, with their arms out: something is owed. Put anything down
// (or be very still, or ring) and it is over. What is given is counted, and something is left where it stood.
//
//   new Counters({ stage, terra, world, bus });  update(dt, t, player, clock, weather, taken)
//     taken: how many things have been gathered here. They may come from a dozen; at most three, not every night.
//   push(pos, strength)   the fork rung with no target: they back away       feed(pos), fed(item) -> true if one took what was given; they leave
//   figures: [{ pos, dist, state }]      nearest -> meters or Infinity       beat: seconds
// Says: counter-near { dist, count }, counter-step { dist, pos, rest }, counted { from }, counter-asks { pos, dist }, counter-gone { fed }, counter-left { pos } where one stood that was given something.
import * as THREE from '../three.js';
import { Rng } from '../core/hash.js';
import { lerp, norm, TAU } from '../core/math.js';
import { cast } from '../gfx/materials.js';
import { Skin } from './creature-mesh.js';
import { Rig, Pose } from './gait.js';
import { skinMat } from './creature-mat.js';
import { bearing, onGround, flat, far, ahead } from './creature-move.js';

const V = [0, 0, 0], X = [0, 0, 0], M = new THREE.Matrix4(), TALLY = 12, ASKS = 7, INK = [.006, .006, .009], EDGE = [.02, .021, .028];
// how many limbs: the smallest odd thing that divides the place, kept to a number that can stand
export const limbsOf = (world) => { const p = world.factors?.find((f) => f[0] > 2)?.[0] ?? 3; return p <= 11 ? p : 3 + 2 * ((p >> 1) % 5); };

function grow(world, H) {                                       // the body: a post, a plate for a head, struts
  const n = limbsOf(world), legs = Math.ceil(n / 2), arms = n - legs, r = new Rng(world.seed, 'counter'), rig = new Rig(), post = rig.add(-1, [0, H * .52, 0], [0, 1, 0], [0, 0, -1]), neck = rig.add(post, [0, H * .84, 0], [0, 1, 0], [0, 0, -1]), L = [];
  const strut = (parent, a, knee, b, i, leg) => { const u = rig.add(parent, a, [knee[0] - a[0], knee[1] - a[1], knee[2] - a[2]], [0, 0, 1]), v = rig.add(u, knee, [b[0] - knee[0], b[1] - knee[1], b[2] - knee[2]], [0, 0, 1]); L.push({ u, v, a, knee, b, i, leg }); };
  for (let i = 0; i < legs; i++) { const an = (i + (legs === 2 ? .5 : 0)) / legs * TAU + (legs === 2 ? 0 : Math.PI), w = H * (legs === 2 ? .055 : .10), s = Math.sin(an), c = Math.cos(an), k = r.range(.27, .33); strut(post, [s * H * .014, H * .54, c * H * .014], [s * w * 1.25, H * k, c * w * 1.25], [s * w, 0, c * w], i, true); }
  for (let i = 0; i < arms; i++) { const an = arms === 1 ? -Math.PI / 2 : (i + .5) / arms * TAU + (arms === 2 ? 0 : Math.PI / 2), s = Math.sin(an), c = Math.cos(an) * .6, w = H * .062, lo = r.range(.14, .24); strut(post, [s * H * .016, H * .80, c * H * .016], [s * w * 1.5, H * .52, c * w * 1.5], [s * w * 1.15, H * lo, c * w * 1.15 + H * .01], i, false); }
  rig.finish(); const S = new Skin(1), ink = { col: INK, mat: { gloss: .55 } }, bar = (a, b, w0, w1, bone, e = .7) => { const i0 = S.idx.length; S.loft([[...a, w0, w0 * e, w0 * e, 0], [a[0] + (b[0] - a[0]) * .5, a[1] + (b[1] - a[1]) * .5, a[2] + (b[2] - a[2]) * .5, (w0 + w1) * .55, (w0 + w1) * .55 * e, (w0 + w1) * .55 * e, .5], [...b, w1, w1 * e, w1 * e, 1]], { sides: 4, side: [1, 0, 0], ...ink, bone, cap0: .4, cap1: 1.2 }); S.facet(i0); };
  { const i0 = S.idx.length; S.loft([[0, H * .47, 0, .004, .003, .003, 0], [0, H * .55, 0, .022, .015, .015, 1], [0, H * .70, 0, .016, .012, .012, 2], [0, H * .80, 0, .030, .016, .016, 3], [0, H * .84, 0, .010, .008, .008, 4], [0, H * .885, 0, .008, .007, .007, 5]].map((q) => [q[0], q[1], q[2], q[3] * H, q[4] * H, q[5] * H, q[6]]), { sides: 6, ...ink, bone: (c) => (c[6] < 4 ? post : neck) }); S.facet(i0); }
  for (const l of L) { bar(l.a, l.knee, H * .0095, H * .0072, l.u); bar(l.knee, l.b, H * .0082, H * .0026, l.v); S.shard([l.knee[0], l.knee[1] - H * .008, l.knee[2]], [0, 1, 0], H * .02, H * .0105, { sides: 4, mid: .5, ...ink, bone: l.u }); }
  // the head: a plate with as many sides as it has limbs, hollow, a pale thread inside the rim
  { const R = H * .052, y = H * .93, sides = n, ring = (k, z) => Array.from({ length: sides + 1 }, (_, i) => { const a = i / sides * TAU; return [Math.sin(a) * R * k, y + Math.cos(a) * R * k * 1.18, z]; }), t = H * .007, o = { col: INK, mat: { gloss: .6 }, bone: neck }, i0 = S.idx.length; S.sheet([ring(1, t), ring(1, -t)], o); S.sheet([ring(1, t), ring(.66, t)], o); S.sheet([ring(1, -t), ring(.66, -t)], o); S.sheet([ring(.66, t), ring(.66, -t)], { ...o, col: [.55, .6, .62], mat: { glow: .7 } }); S.facet(i0); const c = S.idx.length; S.shard([0, y - R * .3, 0], [0, 1, 0], R * .6, R * .1, { sides: 4, mid: .5, col: EDGE, mat: { gloss: .9 }, bone: neck }); S.facet(c); }
  const body = S.build(), dots = new Skin(1); for (let i = 0; i < TALLY; i++) { const y = H * lerp(.775, .575, i / (TALLY - 1)), w = H * .0072, h = H * .0026, z = H * .0168; const a = dots.n; for (const [x, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) dots.v([x * w, y + q * h, z], [.85, .92, .95], { glow: 1.7 }, post); dots.t(a, a + 1, a + 2); dots.t(a, a + 2, a + 3); }
  return { H, n, rig, L, post, neck, body, dots: dots.build() };
}

export class Counters {
  constructor({ stage, terra, world, bus }) { this.stage = stage; this.terra = terra; this.world = world; this.bus = bus; this.figures = []; this.beat = 1.45; this.r = new Rng(world.seed, 'count'); this.rest = 30; this.last = -1; this.kinds = []; this.quiet = 0; this.limbs = limbsOf(world); }
  get nearest() { let d = Infinity; for (const f of this.figures) d = Math.min(d, f.dist); return d; }
  update(dt, t, player, clock, weather, taken = 0) {
    const P = player.pos, night = clock?.night ?? 0, dark = night > .35 || clock?.hour === 'dusk', fog = (weather?.fog ?? 1) * (.5 + (this.world.air?.fogness ?? .5)), away = player.mode === 'cabin' || player.mode === 'seat' || !!player.inside; this.at = P;
    if (dark !== this.dark) { this.dark = dark; if (dark) this.tonight = this.r.chance(Math.min(.92, .4 + taken * .012)); }
    const many = !this.tonight || taken < 12 ? 0 : taken < 26 ? 1 : taken < 45 ? 2 : 3;
    this.quiet = (player.speed || 0) < .15 && player.mode !== 'glide' ? this.quiet + dt : 0; this.blind = this.quiet > 3.5 || (player.hush || 0) > .62; this.rest -= dt;
    if (dark && !away && fog > .55 && this.figures.length < many && this.rest <= 0) { this._come(player); this.rest = this.r.range(16, 40); }
    const k = Math.floor(t / this.beat), tick = k !== this.last; this.last = k; for (let i = this.figures.length - 1; i >= 0; i--) { const f = this.figures[i]; f.dist = far(f.pos, P); if (tick) this._count(f, k, player, dark, away); this._draw(f, dt, t); if (f.state === 'gone' && f.fade <= 0) { this._drop(f); this.figures.splice(i, 1); if (f.fed) this.bus?.emit('counter-left', { pos: f.pos.slice() }); if (!this.figures.length) { this.rest = Math.max(this.rest, 70); this.bus?.emit('counter-gone', { fed: f.fed || false, pos: f.pos }); } } }
  }
  // the first you know of it: a line in the fog that was not there
  _come(player, dist = 80) {
    const P = player.pos, up = norm(P), r = this.r, f = player.facing ? flat(ahead(player), up) : bearing(up, 0), base = Math.atan2(...(() => { const e = bearing(up, Math.PI / 2), g = bearing(up, 0); return [f[0] * e[0] + f[1] * e[1] + f[2] * e[2], f[0] * g[0] + f[1] * g[1] + f[2] * g[2]]; })());
    for (let k = 0; k < 8; k++) { const p = onGround(this.terra, P, bearing(up, base + r.sign() * r.range(.25, 1.1) + (k > 4 ? Math.PI : 0)), dist * r.range(.92, 1.1), 0); if (this.terra.sea !== null && this.terra.depth(p) > .8) continue; this._stand(p, player); return true; } return false;
  }
  _stand(p, player) {
    const i = this.figures.length, K = this.kinds[i] || (this.kinds[i] = grow(this.world, this.r.range(4.2, 7))), pose = new Pose(K.rig), root = new THREE.Object3D(), mk = (g) => { const m = new THREE.SkinnedMesh(g, skinMat()); m.bindMode = 'detached'; m.skeleton = pose.skeleton; m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, K.H / 2, 0), K.H); m.raycast = () => {}; root.add(m); return m; }, body = mk(K.body), dots = mk(K.dots); cast(body); dots.onBeforeRender = () => K.dots.setDrawRange(0, f.tally * 6); const I = pose.info; I[0] = 0; I[1] = i * 2; I[2] = K.H; I[3] = 0; I[4] = 1; I[12] = 1;
    const f = { K, pose, root, body, dots, pos: p.slice(), to: p.slice(), from: p.slice(), f: [0, 0, 1], up: norm(p), dist: 80, state: 'still', wait: 4 + i * 2, n: 0, tally: 0, fade: 0, at: 1, tilt: [0, 0], tilt0: [0, 0], side: i % 2 ? 1 : -1, foot: 0, pushed: 0, lost: 0, back: 0, asked: 0, held: 0, stride: K.H * .36, shape: new Float32Array(K.L.length * 2), shape0: new Float32Array(K.L.length * 2), fed: false }; this._face(f, player.pos); this.figures.push(f); this.stage.add(root, f.pos, true); this.bus?.emit('counter-near', { dist: far(p, player.pos), count: this.figures.length }); return f;
  }
  _face(f, p) { for (let i = 0; i < 3; i++) f.f[i] = p[i] - f.pos[i]; flat(f.f, f.up); }
  // one beat
  _count(f, k, player, dark, away) {
    const r = this.r, P = player.pos, d = f.dist; for (let i = 0; i < 3; i++) f.from[i] = f.pos[i]; f.tilt0[0] = f.tilt[0]; f.tilt0[1] = f.tilt[1]; f.shape0.set(f.shape); f.at = 0; let step = 0; f.n++;
    if (f.state === 'gone') { step = f.fed ? 0 : -1.7; if (f.fed) { f.tilt[0] = 0; f.tilt[1] = 1.1; this._arms(f, 0); } } else if (!dark) this._go(f); else if (f.back > 0) { f.back--; step = -1.25; this._face(f, P); } else if (away || f.state === 'still') { if (!away && --f.wait <= 0) f.state = 'come'; if (r.chance(.4)) f.tilt[0] = r.sign() * r.range(.12, .42); }
    else if (this.blind && d > 3.2) { f.lost++; f.tilt[0] = (f.lost % 2 ? 1 : -1) * .5; f.tilt[1] = (f.lost % 4 < 2 ? .35 : -.35); if (f.lost > 9) this._go(f); }
    else if (d < 8.5 && d > 2.4 && f.asked < ASKS) { this._face(f, P); f.tilt[0] = 0; f.tilt[1] = .8; if (!f.asked++) this.bus?.emit('counter-asks', { pos: f.pos, dist: d }); this._arms(f, 1); }
    else { f.lost = Math.max(0, f.lost - 1); f.tilt[1] = 0; if (f.n % (this.limbs + 1) === 0) { f.tilt[0] = r.sign() * r.range(.2, .55); this.bus?.emit('counter-step', { dist: d, pos: f.pos, rest: true }); } else { this._face(f, P); step = Math.min(1, Math.max(0, (d - 1.6) / f.stride)); f.tally = Math.min(TALLY, f.tally + (f.n % 3 === 0 ? 1 : 0)); f.tilt[0] *= .4; if (d < 3) { this.bus?.emit('counted', { from: f.pos.slice(), item: null }); for (const o of this.figures) this._go(o); this.rest = r.range(160, 420); step = 0; f.tilt[0] = 0; f.tally = TALLY; } } }
    if (step) { const s = f.stride * step; for (let i = 0; i < 3; i++) V[i] = f.f[i]; onGround(this.terra, f.pos, V, s, 0, f.to); f.foot = 1 - f.foot; this.bus?.emit('counter-step', { dist: d, pos: f.pos, rest: false }); for (let i = 0; i < f.K.L.length; i++) { const l = f.K.L[i], w = (l.i + f.foot) % 2 ? 1 : -1; f.shape[i * 2] = l.leg ? w * .20 * Math.sign(step) : -w * .10; f.shape[i * 2 + 1] = l.leg ? (w > 0 ? -.05 : .30) : -.12 - r.next() * .2; } } else for (let i = 0; i < 3; i++) f.to[i] = f.pos[i];
  }
  _arms(f, k) { f.held = k; for (let i = 0; i < f.K.L.length; i++) if (!f.K.L[i].leg) { f.shape[i * 2] = -1.15 * k; f.shape[i * 2 + 1] = -.3 * k; } else f.shape[i * 2] = f.shape[i * 2 + 1] = 0; }      // held out, open
  _go(f) { if (f.state !== 'gone') { f.state = 'gone'; f.left = 6; } }
  _draw(f, dt, t) {
    f.at = Math.min(1, f.at + dt / .11); const k = f.at * f.at * (3 - 2 * f.at), { K, pose } = f, I = pose.info; for (let i = 0; i < 3; i++) f.pos[i] = f.from[i] + (f.to[i] - f.from[i]) * k; const l = Math.hypot(...f.pos); for (let i = 0; i < 3; i++) f.up[i] = f.pos[i] / l; flat(f.f, f.up);
    const u = f.up, z = f.f; X[0] = u[1] * z[2] - u[2] * z[1]; X[1] = u[2] * z[0] - u[0] * z[2]; X[2] = u[0] * z[1] - u[1] * z[0]; M.set(X[0], u[0], z[0], 0, X[1], u[1], z[1], 0, X[2], u[2], z[2], 0, 0, 0, 0, 1); f.root.quaternion.setFromRotationMatrix(M);
    if (f.state === 'gone') f.fade = Math.max(0, f.fade - dt / (this.beat * 5)); else f.fade = Math.min(1, f.fade + dt / 5); I[0] = f.fade; I[4] = 1; f.dots.visible = f.tally > 0 && !(f.held && f.state !== 'gone' && f.n % 2); f.body.visible = f.fade > 0;
    // bones lie along the struts: pitch swings a leg forward or back from the hip
    pose.turn(K.post, 0, .035 * (f.back > 0 ? -1 : 1), 0); pose.turn(K.neck, 0, lerp(f.tilt0[1], f.tilt[1], k) * .3 + .06, lerp(f.tilt0[0], f.tilt[0], k)); for (let i = 0; i < K.L.length; i++) { const L = K.L[i]; pose.turn(L.u, 0, lerp(f.shape0[i * 2], f.shape[i * 2], k), 0); pose.turn(L.v, 0, lerp(f.shape0[i * 2 + 1], f.shape[i * 2 + 1], k), 0); }
    pose.write();
  }
  push(pos, strength = 1) { let any = false; for (const f of this.figures) { if (f.state === 'gone' || far(f.pos, pos) > 13 + 9 * strength) continue; any = true; f.back = 2 + Math.round(3 * strength); f.pushed += strength; f.tilt[0] = f.side * .6; if (f.pushed > 3.2) { this._go(f); this.rest = Math.max(this.rest, 60); } } return any; }
  fed() { return this.at ? this.feed(this.at, 16) : false; }                 // something was put down near them
  feed(pos, reach = 9) { for (const f of this.figures) if (f.state !== 'gone' && far(f.pos, pos) < reach) { f.fed = true; f.tally = TALLY; this.rest = 300; for (const o of this.figures) this._go(o); return true; } return false; }
  _drop(f) { cast(f.body, false); this.stage.remove(f.root); f.pose.tex.dispose(); }
  dispose() { for (const f of this.figures) this._drop(f); this.figures.length = 0; for (const k of this.kinds) { k.body.dispose(); k.dots.dispose(); } this.kinds.length = 0; }
}

