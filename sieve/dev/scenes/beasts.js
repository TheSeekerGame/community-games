// The beasts of a world on a shelf, or one of them doing something.
//   dev/viewer.html?scene=beasts&world=1000&cam=16,3,0,2.6&fov=30&lines=720
//   &plans=wheel,gantry | all   bodies of beasts/bodies/ instead   &vary=3 of each   &gear=lens,blades   &hide=plated|flesh|crystal|jelly|dark
//   &cls=small,medium   &when=night   &skip=0 &per=6 &rows=2   &norm=2 (0: true sizes)   &turn=60   &pose=stand|walk|rush   &lod=1   &act=arms:1,jaw:1   what a fight does to the body
import * as Num from '../../src/core/numbers.js';
import { makeWorld } from '../../src/universe/world.js';
import { BODY } from '../../src/beasts/bodies/kit.js';
import { rosterOf, beastOf } from '../../src/beasts/genome.js';
import { makeCreature } from '../../src/life/fauna.js';
import { hashStr } from '../../src/core/hash.js';
const plans_ = (g) => g('plans', '');
export async function make({ add, world, params, onFrame, info }) {
  const g = (k, d) => params.get(k) || d, num = (k, d) => Number(g(k, d)), per = num('per', 6), rows = num('rows', 2), norm = num('norm', 2), pose = g('pose', 'stand'), cls = plans_(g) ? '' : g('cls', ''), when = g('when', ''), names = [];
  const act = { yaw: 0, pitch: 0, roll: 0, lift: 0, fwd: 0, neck: 0, head: 0, tail: 0, jaw: 0, arms: 0, swell: 0 }; for (const p of g('act', '').split(',')) { const [k, v] = p.split(':'); if (k in act) act[k] = Number(v); }
  const plans = g('plans', ''), show = plans === 'all' ? Object.keys(BODY) : plans.split(',').filter(Boolean);
  let all = []; if (show.length) for (const p of show) for (let v = 0; v < num('vary', 1); v++) { const s = beastOf(world, 800 + v * 17 + num('seed', 0), { frame: 'strider', cls: g('cls', 'medium'), hide: g('hide', '') || undefined }); s.body = { plan: p, gear: params.get('gear') === null ? [] : g('gear', '').split(',').filter(Boolean) }; s.role = 'own'; s.medium = BODY[p].air ? 'air' : 'ground'; s.name = p; s.id = hashStr(`${p} ${s.id}`) >>> 0; s.arms = s.body.gear; all.push([s, world]); }
  else for (const n of g('set', String(world.n)).split(',').map(Number)) { const w = makeWorld(n, Num.sunOf(n)); for (const s of rosterOf(w)) if ((!cls || cls.split(',').includes(s.cls)) && (!when || s.when === when)) all.push([s, w]); } all = all.slice(num('skip', 0)).slice(0, per * rows);
  const L = all.map(([s, w], i) => { const c = makeCreature(s, w), X = c.plan, row = Math.floor(i / per), m = Math.min(per, all.length), k = norm ? norm / Math.max(X.height, X.length * .62, X.radius * 1.2) : 1, W = (norm || 3) * 1.5; c.root.scale.setScalar(k); c.root.rotation.y = num('turn', 60) * Math.PI / 180; c.act = act; add(c.root, [(i % per - (m - 1) / 2) * W, row * (norm || 3) * 1.45 + (s.medium === 'air' ? (norm || 3) * .6 : 0), 0]); if (params.get('lod')) c.near(false); c.shadow(true); names.push(`${i} ${s.name} ${s.cls} ${s.when}/${s.where} ${s.size.toFixed(1)}m ${s.arms.join('+')} ${s.body.head}`); return c; });
  let t = 0; const step = (dt) => { t += dt; for (const c of L) { c.setPose({ state: pose === 'walk' ? 'stand' : pose, speed: pose === 'walk' ? c.walkSpeed : pose === 'rush' ? c.runSpeed : 0, alert: pose === 'rush' ? 1 : 0 }); c.light = .7; c.update(dt, t); } }; for (let i = 0; i < 90; i++) step(1 / 30); info(names.join('\n')); onFrame((dt) => step(dt));
}
