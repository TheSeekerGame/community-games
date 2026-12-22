// The making and the cutting, looked at (src/craft/view.js, tool-model.js, the ore and the loose stones of minerals.js).
//   show=tools  plan=cutter n=8          one plan made of n different sets of things that grow in this world and others; the first is the old worn one
//   show=plans                           every plan once, each made of what is found here
//   show=ore    cols=6 dist=0            stone, ore, loose of `cols` worlds, side by side. dist=30: seen from there
//   show=cut    what=tree|giant|stone|ore|loose|crystal|flower band=1    the Seeker cuts one down, over and over. window.C, for --steps, holds
//        cut(sec, k, how)  has cut for so long and got to k; how: cut, off (beside the seam), dull (too hard)     down(sec)  felled, so much later; again: later still
//        pick(sec)     go(sec)     live(true) lets it run     cam(dist, height, bearing, target)     cost()  ms a frame spent in CutView
//        from= the first world looked at   i= which   tool= number of a made cutter, else the old one   far= how far off one stands

import { ecologyOf } from '../../src/essence/ecology.js';
import { makeWorld } from '../../src/universe/world.js';
import * as Num from '../../src/core/numbers.js';
import { buildFlora } from '../../src/life/flora.js';
import { buildMineral } from '../../src/life/minerals.js';
import { kindOf, propsOf, tintOf, bandOf } from '../../src/craft/matter.js';
import { PLANS, GEAR0 } from '../../src/craft/plans.js';
import { Craft, fits } from '../../src/craft/bench.js';
import { toolGeometry } from '../../src/craft/tool-model.js';
import { lit, cast, U } from '../../src/gfx/materials.js';
import { Rng } from '../../src/core/hash.js';
import { Bus } from '../../src/core/bus.js';
import { SeekerBody } from '../../src/seeker/body.js';
import { CutView } from '../../src/craft/view.js';

const all = (w) => { const e = ecologyOf(w); return [...e.flora, ...e.minerals]; }, item = (s, w) => ({ kind: kindOf(s), species: s.id, seed: s.seed, chord: s.chord, count: 99, name: s.role, tint: tintOf(s, w) });
const make1 = (s, w) => (s.role === 'crystal' || s.role === 'stone' ? buildMineral(s, w) : buildFlora(s, w));
// a thing made of what can be found over many worlds: number i of its kind
function gearOf(id, i, from) {
  if (!i && GEAR0[id]) return GEAR0[id]; const c = new Craft(), r = new Rng(i * 77 + 5, id), picks = {}, L = []; for (let k = 0; k < 9; k++) { const w = makeWorld(from + i * 131 + k * 17, Num.sunOf(from + i * 131 + k * 17)); for (const s of all(w)) if (s.role !== 'tuft') L.push(item(s, w)); }
  for (const s of PLANS[id].slots) { const F = L.filter((x) => fits(s, x)), kinds = [...new Set(F.map((x) => x.kind))], k = kinds[(i + r.int(0, 1)) % kinds.length]; picks[s.id] = r.pick(F.filter((x) => x.kind === k)); } return c.make(id, picks).gear;
}

export async function make(ctx) {
  const { THREE, add, params: P, look, stage, pipe, world } = ctx, show = P.get('show') || 'tools', num = (k, d) => (P.has(k) ? Number(P.get(k)) : d), label = [];
  if (show === 'tools' || show === 'plans') {
    const id = P.get('plan') || 'cutter', n = show === 'plans' ? 7 : num('n', 8), gap = num('gap', show === 'plans' ? 0 : { cutter: 0.22, scanner: 0.24, lamp: 0.16, rod: 0.3, bag: 0.45, boots: 0.5, wing: 2.4 }[id]), M = lit({ doubleSide: false }); let x = 0;
    for (let i = 0; i < n; i++) { const plan = show === 'plans' ? Object.keys(PLANS)[i] : id, g = gearOf(plan, show === 'plans' ? num('i', 3) : i, num('from', 1000)), T = toolGeometry(g), m = cast(new THREE.Mesh(T.geometry, M)), b = T.geometry.boundingBox, k = show === 'plans' ? 0.5 / Math.max(b.max.x - b.min.x, b.max.y - b.min.y) : 1; m.scale.setScalar(k); m.rotation.y = num('turn', 0.5); add(m, [show === 'plans' ? (i - (n - 1) / 2) * 0.5 : (i - (n - 1) / 2) * gap, 1.5 - (b.max.y + b.min.y) / 2 * k, 0]); label.push(`${plan} ${g.parts.map((p) => p.kind).join('+') || 'old'} ${g.stats.band ? 'bands ' + g.stats.band : ''} ${T.geometry.index.count / 3} tris`); x += gap; }
    void x; pipe.shadowRadius = 4; look({ dist: show === 'plans' ? 3.4 : Math.max(1.1, gap * n * 0.72), height: 1.55, bearing: 0, target: 1.5 }); console.log(label.join('\n'));
  }
  if (show === 'ore') {
    const cols = num('cols', 6), d = num('dist', 0), gx = 3.4; for (let i = 0; i < cols; i++) { const n = num('from', 1000) + i * 37, w = i ? makeWorld(n, Num.sunOf(n)) : world, L = all(w).filter((s) => s.role === 'stone' && !s.niche.under), row = [L.find((s) => !s.ore && !s.loose), L.find((s) => s.ore), L.find((s) => s.loose)];
      row.forEach((s, j) => { if (!s) return; const f = make1(s, w), m = cast(new THREE.Mesh(f.lods[d > 24 ? 2 : d > 8 ? 1 : 0], lit({ grain: 0.75, wrap: f.wrap, doubleSide: f.doubleSide }))); m.rotation.y = i * 1.3; add(m, [(i - (cols - 1) / 2) * gx + (j === 2 ? 0.9 : 0), 0, j === 0 ? -5 : j === 1 ? 0 : 1.6]); label.push(`${w.n} ${s.ore ? 'ore' : s.loose ? 'loose' : 'stone'} ${f.stance} ${s.size.toFixed(1)}m ${f.lods.map((g) => g.index.count / 3).join('/')}`); }); }
    look({ dist: d || cols * 2.1, height: 2.6, bearing: 0, target: 0.7 }); pipe.shadowRadius = 16; console.log(label.join('\n'));
  }
  if (show === 'cut') cut(ctx, num);
}

// One thing on flat ground and somebody who cuts it, driven in steps of 1/60 s, so that every picture can be had again
function cut(ctx, num) {
  const { THREE, add, params: P, look, stage, pipe, world, at, onFrame } = ctx, what = P.get('what') || 'tree', R = world.radius, bus = new Bus(), small = ['flower', 'fungus', 'shrub', 'reed'].includes(what);
  let w = world, spec = null; for (let i = 0; i < 400 && !spec; i++) { const n = num('from', world.n) + i * 37; w = i ? makeWorld(n, Num.sunOf(n)) : world; const L = all(w).filter((s) => s.veil < 0 && !s.niche.under && (what === 'ore' ? s.ore : what === 'loose' ? s.loose : s.role === what && !s.ore && !s.loose)); spec = L[num('i', 0) % (L.length || 1)] || null; }
  const f = make1(spec, w), pos = at(0, 0, 0), S = new Float32Array([0, 0, 0, num('scale', 1), num('yaw', 1), 0.5, num('lean', 0.5), 1]), sp = { spec, slot: 0, lods: f.lods, radius: f.radius, height: f.height, swept: f.swept > 0.4 }, hit = { sp, spec, pos, scale: S[3], id: 'one', cell: { sets: [S] }, i: 0, d: 1 };
  const G = new THREE.InstancedBufferGeometry(), g = f.lods[0]; G.index = g.index; for (const k in g.attributes) G.setAttribute(k, g.attributes[k]); G.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, S[3]]), 4)); G.setAttribute('iVar', new THREE.InstancedBufferAttribute(new Float32Array([S[4], S[5], S[6], 0]), 4)); G.instanceCount = 1; const still = cast(new THREE.Mesh(G, lit({ instanced: true, grain: 0.75, doubleSide: f.doubleSide, wrap: f.wrap }))); still.frustumCulled = false; add(still, [0, 0, 0]);
  const terra = { world: w, R, height: (p) => Math.hypot(p[0], p[1], p[2]) - R }, planet = { world: w, terra, near: (p, r, out) => { out.length = 0; hit.d = Math.hypot(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]); if (still.visible) out.push(hit); return out; } }, front = Math.min(f.radius, 3) * S[3], far = num('far', front + 2.1), body = new SeekerBody(), me = at(0, 0, far); stage.add(body.root, me); body.root.rotation.y = Math.PI;
  const view = new CutView({ stage, bus, planet, body }), gear = P.get('tool') ? gearOf('cutter', num('tool', 1), 1000) : GEAR0.cutter, player = { pos: me, up: new THREE.Vector3(0, 1, 0), facing: new THREE.Vector3(0, 0, -1) }, m = { mode: 'foot', speed: 0, action: null, actionT: 0.4, wind: [0, 0, 0], look: null }; view.setTool(gear);
  let t = 0, mode = null, k = 0; const tall = f.height * S[3], hi = Math.min(2.1, Math.max(0.25, tall * 0.8)), hand = at(0.2, 1.15, far - 0.35), D = 1 / 60, cost = []; const place = (a) => { const x = Math.min(front * 0.62, 1.1) * Math.sin(a * 1.13 + 1) * 0.9, y = 0.12 + (hi - 0.12) * (0.5 + 0.42 * Math.sin(a * 0.71)); return at(x, y, Math.sqrt(Math.max(0, front * front - x * x))); };
  const step = () => { t += D; body.hold('cutter'); m.action = mode ? 'ring' : null; m.look = mode ? [0, Math.min(1.2, tall * 0.5), far] : null; view.show(!!mode); const t0 = performance.now(); if (mode === 'cut') { const s = place(t * 0.6 + 2); view.beam({ from: hand, to: s, seam: s, on: true, k, spec }); } else if (mode === 'off') view.beam({ from: hand, to: place(t * 0.6 + 2.5), seam: place(t * 0.6 + 2), on: false, k, spec }); else if (mode === 'dull') { const s = place(1.4); view.beam({ from: hand, to: s, on: false, k: 0, dull: true, spec }); if ((step.n = (step.n || 0) + 1) % 11 === 0) view.glance(s); } else view.beam(null); view.update(D, t, player); cost.push(performance.now() - t0); body.update(D, t, m); U.uLightPos.value[0].w = 0; const l = view.light; if (l) { const e = stage.eye; U.uLightPos.value[0].set(l.pos[0] - e[0], l.pos[1] - e[1], l.pos[2] - e[2], l.radius); U.uLightCol.value[0].set(...l.color); } }, go = (s) => { for (let i = Math.round(s / D); i > 0; i--) step(); };
  const reset = () => { still.visible = true; mode = null; k = 0; for (const h of view.husks) if (h.on) view._bare(h); go(0.5); }; look({ dist: small ? 3 : Math.max(4.6, far + 2.2), height: small ? 1.2 : 2.1, bearing: small ? 60 : 24, target: small ? 0.5 : 1.15 }); pipe.shadowRadius = small ? 6 : Math.max(9, Math.min(tall * 1.2, 60)); console.log(`${w.n} ${spec.role}${spec.ore ? ' ore' : spec.loose ? ' loose' : ''} ${f.stance}/${f.organ} ${tall.toFixed(1)} m, radius ${front.toFixed(2)}, band ${bandOf(spec)}`);
  onFrame((dt) => { if (!frozen) for (let i = Math.max(1, Math.round(dt / D)); i > 0; i--) step(); }); let frozen = P.get('live') !== '1'; go(0.6);
  window.C = { view, go, cut: (s = 2, to = 0.8, how = 'cut') => { reset(); mode = how; const n = Math.round(s / D); for (let i = 1; i <= n; i++) { k = to * i / n; step(); } }, on: (how) => { mode = how; }, down: (s) => { if (still.visible) { view.beam(null); mode = null; window.C.last = view.fell(hit, [0, 0, -1]); still.visible = false; } go(s); return window.C.last; }, pick: (s) => { if (still.visible) { mode = null; view.pick(hit); still.visible = false; } go(s); }, live: (b) => { frozen = !b; }, cam: (d, h, b, y) => { Object.assign(ctx.cam, { dist: d, height: h, bearing: b, target: y }); }, cost: () => { const c = cost.slice(-600).sort((a, b) => a - b); cost.length = 0; return { median: c[c.length >> 1]?.toFixed(3), p95: c[Math.floor(c.length * 0.95)]?.toFixed(3), max: c[c.length - 1]?.toFixed(2) }; } };
}
