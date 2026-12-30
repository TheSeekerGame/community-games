import { Builder, tufts } from './build.js';
// the plant makers load beside the ground, so ground never waits for them
const makers = Promise.all([import('../life/flora.js'), import('../life/minerals.js')]).then(([f, m]) => [f.buildFlora, m.buildMineral]).catch(async () => { const { Mesher } = await import('../gfx/kit.js'); const f = (s) => { const g = (n) => new Mesher().paint(s.colors.bark).tube([[0, -0.2, 0], [0, s.size * 0.5, 0]], [s.size * 0.03, s.size * 0.015], { sides: 4 }).paint(s.colors.a, { sway: 0.5, glow: s.glows * 0.6 }).push().translate(0, s.size * 0.25, 0).lathe([[s.size * 0.22, 0], [0, s.size * 0.75]], { sides: n }).pop().build(); return { lods: [g(9), g(6), g(3)], height: s.size, radius: s.size * 0.04, doubleSide: true, wrap: 0.4 }; }; return [f, f]; });
let B = null, id = 0;
const raw = (g) => { const o = { index: g.index.array, attrs: {}, radius: g.boundingSphere?.radius || 1 }; for (const k in g.attributes) { const a = g.attributes[k]; o.attrs[k] = { array: a.array, size: a.itemSize, norm: a.normalized }; } return o; };
onmessage = async (e) => {
  const m = e.data; let r, t = [];
  if (m.type === 'world') { B = new Builder(m.world, m.eco); id = m.id; return; }
  if (m.id !== id) { postMessage({ job: m.job, id: m.id, stale: true }); return; }
  if (m.type === 'chunk') { r = B.chunk(m.face, m.level, m.ix, m.iy); t = [r.pos.buffer, r.nor.buffer, r.col.buffer, r.more.buffer]; }
  else if (m.type === 'scatter') { r = B.scatter(m.face, m.level, m.ix, m.iy, m.species); t = r.sets.map((s) => s.buffer); }
  else if (m.type === 'map') { r = B.map(m.org, m.E, m.N, m.span, m.res, m.near); t = [r.map.buffer]; }
  else if (m.type === 'plant') { try { const W = B.world, [buildFlora, buildMineral] = await makers, p = (m.mineral ? buildMineral : buildFlora)(m.spec, W); r = { ...p, lods: p.lods.map(raw) }; if (m.carpet) for (const a of r.carpet = m.carpet.map((c) => tufts(c[0], c[1]))) t.push(a.buffer); for (const l of r.lods) { t.push(l.index.buffer); for (const k in l.attrs) t.push(l.attrs[k].array.buffer); } } catch (err) { r = { error: String(err && err.stack || err) }; } }
  else if (m.type === 'skin') { try { const W = B.world, { skins } = await import('../life/creature-lay.js'); r = skins(m.spec, W).map((g) => { const o = raw(g), b = g.boundingBox; o.lo = [b.min.x, b.min.y, b.min.z]; o.hi = [b.max.x, b.max.y, b.max.z]; t.push(o.index.buffer); for (const k in o.attrs) t.push(o.attrs[k].array.buffer); return o; }); } catch { r = null; } }
  else if (m.type === 'moment') { try { const { growth } = await import('../moments/body.js'); r = growth(m.m); for (const k in r.b.attrs) t.push(r.b.attrs[k].buffer); t.push(r.b.index.buffer); for (const d of [r.d, r.d2]) if (d) t.push(d.buffer); } catch (err) { console.error(err); r = null; } }
  postMessage({ job: m.job, id: m.id, r }, [...new Set(t)]);
};
