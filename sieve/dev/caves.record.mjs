// What sixty caves were before the planets got caves of their own (December 2026), folded into sums. caves-old.test.mjs compares with them.
// Write new sums only if old caves are MEANT to change, which breaks what people have kept from them:      node dev/caves.record.mjs write
// Numbers are rounded to 1e-5 first: node 22, node 24 and the browsers do not agree on the last digits of a power.
//   list() -> [{ world, site, name }] (slow)      sumsOf(one) -> { place, rooms, grid, .. }: a number for each part of it, so that a difference says where to look      nets() -> where the caves of each world lie
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
globalThis.window ??= globalThis; globalThis.location ??= { search: '' };
export const JOBS = 3, FILE = new URL('./caves.sums.json', import.meta.url), old = () => JSON.parse(readFileSync(FILE, 'utf8'));
const N = await import('../src/core/numbers.js'), { makeSystem } = await import('../src/universe/system.js'), { START } = await import('../src/game/home-sun.js'), { SITE } = await import('../src/game/opening.js'), { cavesNear, planOf } = await import('../src/caves/plan.js'), { buildCave } = await import('../src/caves/build.js'), { Terra } = await import('../src/planet/terrain.js'), { norm } = await import('../src/core/math.js'), { hashStr } = await import('../src/core/hash.js');
const LARGE = ['warren', 'gallery', 'vault', 'rift', 'tube', 'well', 'comb'], SMALL = ['warren', 'den', 'slit', 'burrow'], DIRS = [SITE.dir, [0, 0.3, 1], [1, 0.2, 0]].map(norm), F = new Float64Array(1), B = new Uint32Array(F.buffer);
const fold = (h, v) => { F[0] = Math.round(v * 1e5) + 0; return Math.imul(Math.imul(h ^ B[0], 0x01000193) ^ B[1], 0x01000193) >>> 0; }, all = (o, h = 7, deep = 0) => { if (typeof o === 'number') return fold(h, o); if (typeof o === 'string') return fold(h, hashStr(o)); if (o === null || o === undefined || typeof o === 'boolean') return fold(h, o ? 1 : 0); if (ArrayBuffer.isView(o)) { for (let i = 0; i < o.length; i++) h = fold(h, o[i]); return h; } if (Array.isArray(o)) { h = fold(h, o.length); for (const v of o) h = all(v, h, deep + 1); return h; } for (const k of Object.keys(o).sort()) if (o[k] !== undefined && typeof o[k] !== 'function') h = all(o[k], fold(h, hashStr(k)), deep + 1); return h; };
const { GEN, SEEN, keyOf } = await import('../src/universe/types.js');
const worlds = () => { N.build(); GEN.now = GEN.home = 0; for (const s of [1009, 5003, 10007, 20011]) for (const b of makeSystem(s).bodies.flatMap((b) => [b, ...(b.moons || [])])) SEEN.add(keyOf(b.world.n, b.world.moonOf, b.world.sun)); const S = makeSystem(START), of = (n, k) => makeSystem(n).bodies.flatMap((b) => [b, ...(b.moons || [])]).map((b) => b.world).filter((w) => w.kind === k); return [S.bodies[0].world, S.bodies.flatMap((b) => [b, ...(b.moons || [])]).map((b) => b.world).find((w) => w.kind === 'moon'), ...[1009, 5003, 10007, 20011].map((n) => of(n, 'land')[0]), of(1009, 'moon')[0] || of(5003, 'moon')[0]].filter(Boolean); };
export function list() {      // on every world some as they stand there, and every sort of cave three times
  const out = []; worlds().forEach((world, n) => {
    const T = new Terra(world), L = DIRS.flatMap((d) => cavesNear(world, d, 1500)), K = L.filter((s) => !s.reach), J = L.filter((s) => s.reach), take = (from, k, kind) => { let i = 0; for (const s of from) { if (i >= k) break; const q = { ...s, ok: undefined, ...(kind ? { kind } : {}) }, p = planOf(q, T); if (!p || (kind && p.kind !== kind)) continue; i++; out.push({ world, site: q, name: `${n} ${s.id} ${kind || 'own'}` }); } };
    take(K, 2); take(J, 2); if (n < 4) { LARGE.forEach((k, i) => (n + i) % 4 !== 3 && take(K.slice(n), 1, k)); SMALL.forEach((k, i) => (n + i) % 4 !== 3 && take(J.slice(n), 1, k)); }
  }); return out;
}
export const nets = () => worlds().map((w) => all(DIRS.flatMap((d) => cavesNear(w, d, 2400).map((s) => [s.id, s.dir, s.yaw, s.alt, s.seed, s.drop]))));
const geo = (g) => ({ i: g.index?.array, ...Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, a.array])) });
export function sumsOf({ world, site }) {
  const c = buildCave(world, site), { ok, ...s } = site; void ok; return Object.fromEntries(Object.entries({ place: s, rooms: c.plan, grid: [c.grid, c.land], way: c.way, spots: c.spots, solids: c.solids, lakes: c.lakes, centre: c.centre, light: [c.glows, c.stars, c.lashes], hues: c.hues, skin: c.chunks, decor: c.decor.map((d) => [d.at, geo(d.geo)]), mouth: [geo(c.stand.geo), c.stand.buds] }).map(([k, v]) => [k, all(v)]));
}
// the whole of it, some processes side by side. The sites themselves are kept with the sums: looking for them takes longer than building them
export async function sums(sites) {
  const part = (i) => new Promise((ok, no) => { let o = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), 'part', String(i)], { stdio: ['pipe', 'pipe', 'inherit'] }); c.stdin.end(JSON.stringify(sites)); c.stdout.on('data', (d) => { o += d; }); c.on('exit', (x) => (x ? no(new Error(`part ${i}`)) : ok(JSON.parse(o)))); }), P = await Promise.all(Array.from({ length: JOBS }, (_, i) => part(i)));
  return { nets: P[0].nets, caves: Object.assign({}, ...P.map((p) => p.caves)) };
}
if (process.argv[2] === 'part') { const k = +process.argv[3], caves = {}, W = worlds(); JSON.parse(readFileSync(0, 'utf8')).forEach((o, i) => { if (i % JOBS === k) caves[o.name] = sumsOf({ world: W[+o.name.split(' ')[0]], site: o.site }); }); process.stdout.write(JSON.stringify({ nets: k ? null : nets(), caves })); }
if (process.argv[2] === 'write') { const t = Date.now(), L = list().map(({ name, site: { ok, ...site } }) => ({ name, site })), t1 = Date.now(), S = await sums(L); writeFileSync(FILE, `{"nets":${JSON.stringify(S.nets)},"caves":[\n${L.map((o) => JSON.stringify({ ...o, sums: S.caves[o.name] })).join(',\n')}\n]}\n`); console.log(`written: ${L.length} caves, looked for in ${((t1 - t) / 1000).toFixed(0)} s, built in ${((Date.now() - t1) / 1000).toFixed(0)} s`); }
