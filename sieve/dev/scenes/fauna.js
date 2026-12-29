// Creatures on a shelf, all brought to one size, to judge their shapes.
//   dev/viewer.html?scene=fauna&world=1000&cam=16,3,0,2.6&fov=30&lines=720
//   &set=1000,30030   whose creatures (default: this world's)   &role=giant,grazer   only these   &norm=2   height
//   &meek=arch   only bodies of that name (life/meek.js), from many worlds; each: one of every kind; none: only the others
//   &per=7  in a row   &rows=2   &pose=stand|walk|graze|sleep|display|kneel|rush   &turn=0..360 facing   &lod=1   &real=1 true sizes
// window.show({ set, role, pose, turn, lod, skip }) lays out another set; window.step(seconds) moves time on while frozen (&freeze=1)
import { makeWorld } from '../../src/universe/world.js';
import { ecologyOf } from '../../src/essence/ecology.js';
import * as Num from '../../src/core/numbers.js';
import { makeCreature } from '../../src/life/fauna.js';
export async function make({ THREE, add, stage, world, params, onFrame, info }) {
  const o = { meek: params.get('meek') || '', set: params.get('set') || String(world.n), role: params.get('role') || '', norm: Number(params.get('norm') || 2), per: Number(params.get('per') || 7), rows: Number(params.get('rows') || 2), pose: params.get('pose') || 'stand', turn: Number(params.get('turn') || 60), lod: Number(params.get('lod') || 0), skip: 0, real: params.get('real') === '1', light: Number(params.get('light') || .6), gap: Number(params.get('gap') || 1.5) };
  let list = [], time = 0; const frozen = params.get('freeze') === '1';
  const pose = (c, dt) => { const p = o.pose, v = p === 'walk' ? c.walkSpeed : p === 'rush' ? c.runSpeed : 0; c.setPose({ state: p === 'walk' ? 'stand' : p, speed: v, turn: 0, alert: p === 'rush' ? 1 : 0 }); c.light = o.light; c.update(dt, time); };
  const step = (s, dt = 1 / 30) => { for (let k = 0; k < s; k += dt) { time += dt; for (const c of list) pose(c, dt); } };
  window.step = (s) => { step(s); };
  window.show = (q = {}) => {
    Object.assign(o, q); for (const c of list) { stage.remove(c.root); c.dispose(); } list = []; const names = [], roles = o.role ? o.role.split(',') : null; let all = [];
    for (const n of String(o.set).split(',').map(Number)) { const w = makeWorld(n, Num.sunOf(n)), e = ecologyOf(w); for (const s of [...e.fauna, ...(roles?.includes('fish') ? e.fish : []), e.singular]) if (s && (!roles || roles.includes(s.singular ? 'singular' : s.role))) all.push([s, w, n]); }
    if (o.meek === 'none') all = all.filter(([s]) => !s.meek && !s.swarm && !s.aloft);
    else if (o.meek) { all = []; for (let i = 0; all.length < o.per * o.rows + o.skip && i < 600; i++) { const n = 1003 + i * 397, w = makeWorld(n, Num.sunOf(n)); for (const s of ecologyOf(w).fauna) if ((o.meek === 'each' ? s.meek && !all.some((a) => a[0].meek === s.meek) : (s.meek || s.form) === o.meek) && (!roles || roles.includes(s.role))) all.push([s, w, n]); } }
    all = all.slice(o.skip, o.skip + o.per * o.rows); const wide = o.norm * o.gap; let ms = 0;
    all.forEach(([s, w, n], i) => {
      const t0 = performance.now(), c = makeCreature(s, w); ms += performance.now() - t0; const row = Math.floor(i / o.per), m = Math.min(o.per, all.length), k = o.real ? 1 : o.norm / Math.max(c.plan.height, c.plan.length * .62, c.plan.radius * 1.2), air = s.medium !== 'ground';
      c.root.scale.setScalar(k); c.root.rotation.y = o.turn * Math.PI / 180; add(c.root, [(i % o.per - (m - 1) / 2) * wide, row * o.norm * 1.45 + (air ? o.norm * (s.role === 'drifter' ? .78 : s.meek === 'canopy' ? .75 : .5) : 0), 0]); if (o.lod) c.near(false); c.shadow(true); list.push(c); const X = c.plan; names.push(`${i} ${n} ${s.role}${s.singular ? '*' : ''}${s.veil >= 0 ? ' veil' : ''} ${X.kind}${X.n ?? ''} ${X.form ?? (X.headless ? 'pod' + X.pod : X.headKind)} ${X.grows ? X.grows.join('+') : ''} ${s.size.toFixed(1)}m ${c.body.geometry.index.count / 3}t`);
    });
    step(3 + (o.at || 0)); info(o.quiet ? '' : names.join('\n')); return `${all.length} in ${ms.toFixed(0)} ms`;
  };
  console.log(window.show()); window.list = () => list;
  onFrame((dt) => { if (!frozen) step(dt, dt || 1); });
}
