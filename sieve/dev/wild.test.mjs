// node dev/wild.test.mjs: who comes to a newcomer. Until the first upgrade one plain beast at a time, small or medium, and nobody for a while after a kill; from then on all the others
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { START } from '../src/game/home-sun.js';
import { Terrain } from '../src/planet/terrain.js';
import { SITE } from '../src/game/opening.js';
import { Wild } from '../src/beasts/wild.js';
import { Rng } from '../src/core/hash.js';
import { norm, len } from '../src/core/math.js';
N.build(); const world = makeSystem(START).bodies.find((b) => b.world.seed === 2907729923).world, terra = new Terrain(world), T = Object.assign(Object.create(terra), { R: world.radius, altAt: (p) => terra.sample(...norm(p)).alt, ground: (p) => ({ normal: norm(p) }), sea: world.land.sea }), at = (d) => norm(d).map((v) => v * (T.R + T.altAt(d))), home = at(SITE.dir), far = (a, b) => len(a.map((v, i) => v - b[i]));
for (const night of [0, 1]) {
  const arms = { known: {}, weapons: { blade: { steps: 0 } } }, g = { t: 1, mode: 'foot', started: true, flight: { landed: true, pos: home }, walker: { pos: home.slice(), speed: 3, vel: { x: 1, y: 0, z: 0, getComponent: () => 0 }, view: { x: 1, y: 0, z: 0 } }, sky: { weather: {} }, work: { C: { arms } } }, F = { g, r: new Rng(5, 'test'), kills: 0, night, terra: T, actors: [], drop(p) { const q = at(p); p.splice(0, 3, ...q); return p; } }, W = new Wild(F, { terra: T, world, memory: {}, parts: {}, planet: { ready: true, skin() {} } }); W.asked = true;
  W.add = (spec, pos, o) => { const b = { side: 'wild', spec, pos, size: spec.size, state: 'idle', dispose() {}, elite: o.elite }; F.actors.push(b); return b; };
  const away = (i) => at(home.map((v, j) => v + [0.9, 0.4, 0][j] * i)); let last = -99, kills = 0;
  for (let i = 0; i < 4000; i++) { g.t += 0.1; g.walker.pos.splice(0, 3, ...away(i * 0.1)); W.update(0.1); const L = F.actors; assert(L.length < 2, 'one at a time'); if (!L[0]) continue; const b = L[0]; b.age = (b.age || 0) + 0.1; assert(['small', 'medium'].includes(b.spec.cls) && !b.elite, `${b.elite} ${b.spec.cls}`); if (b.age < 0.15) { assert(g.t - last > 40, `${g.t - last} s after a kill`); assert(far(b.pos, g.walker.pos) > 58, 'it stands off'); } if (b.age > 8) { L.pop(); W.fell(b); kills++; F.kills++; last = g.t; } }
  assert(kills > 5, `only ${kills} came`); arms.known.wave = arms.weapons.blade.steps = 1; for (let i = 0; i < 900; i++) { g.t += 0.1; W.update(0.1); } assert(F.actors.length > 3, `then all the others: ${F.actors.length}`); assert(!F.actors.some((b) => b.elite), 'but no strong ones'); arms.weapons.blade.steps = 3; let strong = 0; for (let i = 0; i < 200; i++) { W._pack(`x${i}`, W.roster[0], home.slice(), F.r, 1); strong += !!F.actors.pop().elite; } assert(strong > 5, 'these come with the third'); console.log(night ? 'night' : 'day', kills, 'one by one, then', F.actors.length, 'at once');
}
console.log('ok');
