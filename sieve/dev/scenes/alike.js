// What a world has, side by side, for contact sheets of many worlds (dev/sheet.mjs): its plants, its animals or its beasts in one row, each brought to one size, under a plain gray light.
//   dev/viewer.html?scene=alike&world=1000&ground=0&fog=0&cloud=0     window.show({ world, sun, what: 'plants' | 'small' | 'animals' | 'enemies', most: 9 }) -> what they are
import { makeWorld } from '../../src/universe/world.js';
import { ecologyOf } from '../../src/essence/ecology.js';
import { rosterOf } from '../../src/beasts/genome.js';
import { buildFlora } from '../../src/life/flora.js';
import { makeCreature } from '../../src/life/fauna.js';
import { lit } from '../../src/gfx/materials.js';
import * as Num from '../../src/core/numbers.js';
export async function make(ctx) {
  const { THREE, add, stage, pipe, cam, onFrame } = ctx, CELL = 1.16, D = 40; let mine = [], live = [], time = 0; const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.MeshBasicMaterial({ color: 0x565b60 })); back.name = 'back'; add(back, [0, 40, -14]);
  const step = (dt) => { time += dt; for (const c of live) { c.setPose({ state: 'stand', speed: 0, turn: 0, alert: 0 }); c.light = 0.8; c.update(dt, time); } }; onFrame(step);
  window.show = ({ world: n, sun, what = 'plants', most = 9, of = null } = {}) => {      // of: [[world, sun, which of them], ...]: single ones out of many worlds instead
   
    for (const m of mine) { stage.remove(m); m.geometry?.dispose(); } for (const c of live) { stage.remove(c.root); c.dispose(); } mine = []; live = []; const names = [], list = (n, sun) => { const w = makeWorld(n, sun || Num.sunOf(n)), e = ecologyOf(w); let L; if (what === 'plants' || what === 'small') L = e.flora.filter((s) => s.veil < 0 && !s.niche.under && (what === 'plants' ? s.role === 'tree' || s.role === 'giant' : !['tree', 'giant', 'tuft'].includes(s.role) && s.kin !== 'drift'));
    else if (what === 'animals') L = e.fauna.filter((s) => s.veil < 0 && !s.swarm); else { const R = rosterOf(w).filter((s) => s.where !== 'cave'); L = [...R.filter((s) => s.where === 'open' && s.when === 'day'), ...R.filter((s) => s.when === 'any'), ...R.filter((s) => s.when === 'night')]; }
      return L.map((s) => [s, w]); }, L = of ? of.map(([a, b, i]) => list(a, b)[i]) : list(n, sun).slice(0, most); const W = most + 0.3, put = (o, i, k, y) => { o.scale.setScalar(k); add(o, [(i - (most - 1) / 2) * CELL, 40 + y, 0]); };
    L.forEach(([s, w], i) => { if (what === 'plants' || what === 'small') { const f = buildFlora(s, w), m = new THREE.Mesh(f.lods[0], lit({ doubleSide: f.doubleSide, wrap: f.wrap })); mine.push(m); put(m, i, 0.98 / Math.max(s.size, f.reach * 1.75), 0); names.push(`${f.stance}${s.role === 'giant' ? '*' : ''}`); }
      else { const c = makeCreature(s, w), X = c.plan, k = 0.95 / Math.max(X.height, X.length * 0.8, X.radius * 1.8), air = s.medium === 'air'; c.root.rotation.y = 0.95; c.shadow(false); live.push(c); put(c.root, i, k, air ? 0.45 : 0.02); names.push(s.beast ? `${s.body.form || s.frame}/${s.style}` : `${s.meek || X.form || `${X.n} ${X.kind}`}${s.role === 'giant' ? '*' : ''}`); } });
    const asp = innerWidth / innerHeight, h = Math.max(1.12, W * CELL / asp); Object.assign(cam, { dist: D, height: 43, bearing: 0, target: 40.5 }); pipe.camera.fov = 2 * Math.atan(h / 2 / D) * 180 / Math.PI; pipe.camera.updateProjectionMatrix(); for (let i = 0; i < 40; i++) step(1 / 30); return names.join(' ');
  };
  window.show({ world: ctx.world.n });
}
