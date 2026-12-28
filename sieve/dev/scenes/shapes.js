// One beast of the game for each shape there is, one at a time: window.shape(i) shows the i-th, window.SHAPES names them. For pictures of all of them (tools/shot.mjs with --steps).
//   dev/viewer.html?scene=shapes&world=1000&cam=16,2.6,0,1.7&fov=16&lines=720&fog=0
import * as Num from '../../src/core/numbers.js';
import { makeWorld } from '../../src/universe/world.js';
import { rosterOf } from '../../src/beasts/genome.js';
import { makeCreature } from '../../src/life/fauna.js';
export async function make({ add, onFrame }) {
  const all = new Map(), of = (s) => s.body.plan || (s.body.form ? `${s.frame} ${s.body.form}` : s.frame); for (let i = 0; i < 260; i++) { const n = 300 + i * 173, w = makeWorld(n, Num.sunOf(n)); for (const s of rosterOf(w)) { const k = of(s), was = all.get(k), q = (s.cls === 'medium' ? 2 : s.cls === 'large' ? 1 : 0) + Math.min(2, s.arms.length) * .5; if (!was || q > was[2]) all.set(k, [s, w, q]); } }
  const L = [...all].sort((a, b) => (a[0] < b[0] ? -1 : 1)); let now = null, t = 0; const made = new Map();
  window.SHAPES = L.map(([k, [s]]) => ({ k, own: !!s.body.plan, name: s.name, size: s.size, cls: s.cls, air: s.medium === 'air', hide: s.hide, when: s.when, where: s.where }));
  const step = (dt) => { t += dt; if (!now) return; now.setPose({ state: 'stand', speed: 0, alert: .4 }); now.light = .7; now.update(dt, t); };
  window.shape = (i, turn = 58) => { if (now) now.root.visible = false; const [, [s, w]] = L[i]; let c = made.get(i); if (!c) { c = makeCreature(s, w); const X = c.plan, k = 2.5 / Math.max(X.height, X.length * .72, X.radius * 1.35); c.root.scale.setScalar(k); add(c.root, [0, s.medium === 'air' ? 1.1 : 0, 0]); c.shadow(true); made.set(i, c); } now = c; c.root.visible = true; c.root.rotation.y = turn * Math.PI / 180; for (let j = 0; j < 60; j++) step(1 / 30); return L[i][0]; };
  window.shape(0); onFrame((dt) => step(dt));
}
