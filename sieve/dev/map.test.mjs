// node dev/map.test.mjs: what the hammer wants lies in the mountains, some of it everywhere; and the map tells the truth about where that is
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { Builder } from '../src/planet/build.js';
import { rocky } from '../src/planet/terrain.js';
import { faceOf } from '../src/planet/cube.js';
import { drawMap } from '../src/planet/mapper.js';
import { Ink } from '../src/planet/ink.js';
import { northOn } from '../src/ui/map-draw.js';
import { move, place, north, nextOf } from '../src/ui/map.js';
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
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const [d] = move(c, n, (i + 0.5 - size / 2) * span / size, (size / 2 - j - 0.5) * span / size, R), o = T.sample(...d, span / size * 1.2), k = (j * size + i) * 4, warm = Math.abs(m.rgb[k + 1] / m.rgb[k] - 184 / 255) < 0.012 && Math.abs(m.rgb[k + 2] / m.rgb[k] - 119 / 255) < 0.012; if (warm) { ore++; if (rocky(o, w.kind) < 0.2 || (T.sea !== null && o.alt < T.sea - 5)) wrong++; } } console.log(`${ore} dots of ore, ${wrong} wrong, ${ms.toFixed(0)} ms`); assert(ore > 40 && wrong === 0);
  const whole = drawMap(w, { c, n, span: Math.PI * R * 1.02, size: 40 }); assert.equal(whole.rgb[3], 0); assert.equal(whole.rgb[(20 * 40 + 20) * 4 + 3], 255);
}
{ // it can be read as a map: sea and land far apart in light on every world that has both, high ground apart from low, and the way north is north wherever one has gone
  const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b; let seen = 0; for (let p = 1009, i = 0; i < 60 && seen < 7; i++) {
    p = N.nextPrime(p); const W = makeSystem(p).bodies.find((b) => b.world.kind === 'land')?.world; if (!W) continue; const I = new Ink(W); assert(lum(...I.high.map(Math.sqrt)) - lum(...I.rock.map(Math.sqrt)) > 0.12, `${W.name}: ranges stand out`); if (W.land.sea === null) continue; seen++; for (const s of [I.deep, I.shelf]) assert(lum(...I.low.map(Math.sqrt)) - lum(...s.map(Math.sqrt)) > 0.07, `${W.name}: the sea is darker than the land`); assert(lum(...I.low.map(Math.sqrt)) - lum(...I.deep.map(Math.sqrt)) > 0.2, W.name);
  } assert(seen > 5); let c = norm([0.3, 0.2, 0.9]), n = north(c); for (let i = 0; i < 40; i++) { [c, n] = move(c, n, 900, 300, R); const a = northOn(c, n), [x, y] = place(norm(north(c).map((v, k) => c[k] + v * 0.01)), c, n, R); assert(Math.abs(Math.atan2(x, y) - a) < 0.02, `${a}`); }
}
{ // the arrows: the nearest nearly straight that way, else whatever lies on that side, else nothing; and never the place one is at
  const L = [[0, 0, 'here'], [10, 1, 'near'], [30, 0, 'far'], [2, 9, 'up'], [-4, -20, 'down']]; assert.equal(nextOf(L, 1, 0), 'near'); assert.equal(nextOf(L, 0, 1), 'up'); assert.equal(nextOf(L, 0, -1), 'down'); assert.equal(nextOf(L, -1, 0), 'down', 'nothing straight to the left, but one on that side'); assert.equal(nextOf([[5, 0, 'a']], -1, 0), null); assert.equal(nextOf([[0, 0, 'here']], 1, 0), null);
}
console.log('ok');
