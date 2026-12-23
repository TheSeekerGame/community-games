// node dev/map.test.mjs: what the hammer wants lies in the mountains, some of it everywhere; and the map tells the truth about where that is
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Builder } from '../src/planet/build.js';
import { rocky } from '../src/planet/terrain.js';
import { faceOf } from '../src/planet/cube.js';
import { drawMap } from '../src/planet/mapper.js';
import { move, place, north } from '../src/ui/map.js';
import { norm, dot } from '../src/core/math.js';
import { START } from '../src/game/home-sun.js';
N.build(); const w = makeSystem(START).bodies.find((b) => b.world.kind === 'land').world, eco = ecologyOf(w), M = eco.minerals.filter((s) => s.niche.geo && s.veil < 0), B = new Builder(w, eco), T = B.T, R = w.radius;
{ // ten kinds of ground of each sort
  const lvl = Math.round(Math.log2(Math.PI / 2 * R / 78)), n = 2 ** lvl, got = { plain: new Map(), high: new Map() }, count = { plain: 0, high: 0 }; assert.equal(M.length, 4, 'stone, crystal, loose stone, metal');
  for (let i = 0; i < 60000 && (count.plain < 120 || count.high < 120); i++) { const y = 1 - 2 * ((i * 0.618) % 1), r = Math.sqrt(1 - y * y), d = [Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r], o = T.sample(...d); if (T.sea !== null && o.alt < T.sea + 20) continue; const k = rocky(o, w.kind), q = k < 0.1 ? 'plain' : k > 0.8 ? 'high' : null; if (!q || count[q] >= 120) continue; count[q]++; const f = faceOf(d, [0, 0, 0]), at = (v) => Math.min(n - 1, Math.floor((v + 1) / 2 * n)); B.scatter(f[0], lvl, at(f[1]), at(f[2]), M).sets.forEach((s, j) => got[q].set(j, (got[q].get(j) || 0) + s.length / 8)); }
  M.forEach((s, j) => { const a = got.plain.get(j), b = got.high.get(j), name = s.ore ? 'metal' : s.loose ? 'loose stone' : s.role; console.log(name.padEnd(12), 'plains', a, ' mountains', b); assert(a > 0, `${name} is on the plains too`); assert(b > a * (s.loose ? 1.2 : 2.5), `${name} is mostly in the mountains`); });
}
{ // there and back
  const c = norm([-0.19, 0.26, 0.95]), n = north(c); assert(Math.abs(dot(c, n)) < 1e-9); for (const [x, y] of [[300, 0], [0, 900], [-4000, 2500], [20000, -9000]]) { const [d, m] = move(c, n, x, y, R), [X, Y] = place(d, c, n, R); assert(Math.hypot(X - x, Y - y) < 0.5, `${x} ${y}: ${X} ${Y}`); assert(Math.abs(dot(d, m)) < 1e-9 && Math.abs(Math.hypot(...m) - 1) < 1e-9); }
  let a = c, m = n; for (let i = 0; i < 400; i++) [a, m] = move(a, m, 0, 400, R); assert(Math.abs(Math.hypot(...a) - 1) < 1e-9, 'over the pole without a jump');
}
{ // the picture: sea is sea, ore where the rock is, black beyond the edge of the world
  const c = norm([-0.19243, 0.25886, 0.94655]), n = north(c), size = 96, span = 22000, t = performance.now(), m = drawMap(w, { c, n, span, size }), ms = performance.now() - t; let ore = 0, wrong = 0; assert.equal(m.rgb.length, size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const [d] = move(c, n, (i + 0.5 - size / 2) * span / size, (size / 2 - j - 0.5) * span / size, R), o = T.sample(...d, span / size * 1.2), k = (j * size + i) * 4, warm = m.rgb[k] > m.rgb[k + 2] * 1.6; if (warm) { ore++; if (rocky(o, w.kind) < 0.2 || (T.sea !== null && o.alt < T.sea - 5)) wrong++; } } console.log(`${ore} dots of ore, ${wrong} wrong, ${ms.toFixed(0)} ms`); assert(ore > 40 && wrong === 0);
  const whole = drawMap(w, { c, n, span: Math.PI * R * 1.02, size: 40 }); assert.equal(whole.rgb[3], 0); assert.equal(whole.rgb[(20 * 40 + 20) * 4 + 3], 255);
}
console.log('ok');
