// Builds caves beside the game: { job, world, site } -> { job, cave }. And finds out where they are, for { job, world, dir } -> { job, list } (plan.js survey)
import { buildCave } from './build.js';
import { survey } from './plan.js';
let home = null;
const raw = (g, t) => { const o = { index: g.index.array, attrs: {}, r: g.boundingSphere.radius, c: g.boundingSphere.center.toArray() }; t.add(o.index.buffer); for (const k in g.attributes) { const a = g.attributes[k]; o.attrs[k] = [a.array, a.itemSize, a.normalized]; t.add(a.array.buffer); } return o; };
onmessage = (e) => {
  if (e.data.dir) { if (home?.seed !== e.data.world.seed || home.kind !== e.data.world.kind) home = e.data.world; let list = [], err = null; try { list = survey(home, e.data.dir); } catch (x) { err = String(x?.stack || x); } postMessage({ job: e.data.job, list, err }); return; }
  const { job, world, site } = e.data, t = new Set(); let cave = null, err = null; try { cave = buildCave(world, site); } catch (x) { err = String(x?.stack || x); }
  if (cave) { cave.decor = cave.decor.map((d) => ({ at: d.at, geo: raw(d.geo, t) })); cave.stand.geo = raw(cave.stand.geo, t); t.add(cave.grid.d.buffer); t.add(cave.way.d.buffer); t.add(cave.stars.buffer); t.add(cave.lashes.buffer); for (const c of cave.chunks) for (const k of ['pos', 'nor', 'col', 'lit', 'index']) t.add(c[k].buffer); } postMessage({ job, cave, err }, [...t]);
};
