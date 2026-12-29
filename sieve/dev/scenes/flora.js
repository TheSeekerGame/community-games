// Plants and stones, looked at. window.show({ ... }) changes the view without a reload (use it from --steps).
//   mode=one    role=tree i=0            one species of the world, large
//   mode=sheet  role=tree cols=12 page=0 many species over many worlds, a row for every nature (Still at the top)
//   mode=kin    cols=8 lod=0 big=0       the thirteen of life/kin.js, one to a row, over many worlds; list=vanes,rings: others, grown as shrubs
//   mode=only   role=tree only=bolt,spire cols=8   one way to stand in a row, over many worlds
//   mode=lods   role=tree cols=6         the three levels side by side, at the same size
//   mode=slide  role=tree kin=arch,fan         how near turns into far: seven steps for each plant, a row each (life/slide.js)
//   mode=forest seed=1 veils=0           this world's own flora on flat ground, instanced
//   mode=close  roles=flower,fungus (or kin=log,mat)  the small ones of this world as the player sees them, a few meters off
// also: sun, az, fog, cloud (as in the viewer), cam="dist,height,bearing,target", fov, wind
import { ecologyOf, KIN } from '../../src/essence/ecology.js';
import { buildFlora } from '../../src/life/flora.js';
import { buildMineral } from '../../src/life/minerals.js';
import { makeWorld } from '../../src/universe/world.js';
import { NAME } from '../../src/essence/tones.js';
import * as Num from '../../src/core/numbers.js';
import { lit, cast, casters } from '../../src/gfx/materials.js';
import { Rng } from '../../src/core/hash.js';

const isMineral = (s) => s.role === 'crystal' || s.role === 'stone', make1 = (s, w) => (isMineral(s) ? buildMineral(s, w) : buildFlora(s, w));
const all = (w) => { const e = ecologyOf(w); return [...e.flora, ...e.minerals]; };
const bank = {};                                                  // role -> tone -> [[spec, world]...]
function species(role, tone, count, skip = 0) {
  const b = (bank[role] ||= { n: 1000, by: Array.from({ length: 8 }, () => []) });
  while (b.by[tone].length < count + skip && b.n < 60000) { b.n += 7; const w = makeWorld(b.n, Num.sunOf(b.n)); for (const s of all(w)) if (s.role === role) b.by[s.tone].push([s, w]); }
  return b.by[tone].slice(skip, skip + count);
}
export async function make(ctx) {
  const { THREE, add, params, stage, pipe, cam, world, rng } = ctx; let mine = [];
  const mat = (g, o = {}) => lit({ doubleSide: g.doubleSide, wrap: g.wrap, ...o }), put = (o, p) => { mine.push(o); add(o, p); return o; };
  const ground = [...stage.items], R = world.radius;
  const view = (d, h, b, t, fov) => { Object.assign(cam, { dist: d, height: h, bearing: b, target: t }); pipe.camera.fov = fov; pipe.camera.updateProjectionMatrix(); };
  window.show = (o = {}) => {
    const q = { mode: params.get('mode') || 'one', role: params.get('role') || 'tree', i: +(params.get('i') || 0), cols: +(params.get('cols') || 12), page: +(params.get('page') || 0), veils: 0, ...o };
    for (const m of mine) { casters.delete(m); stage.remove(m); m.geometry?.dispose(); } mine = []; const t0 = performance.now(); let note = '';
    if (q.sun !== undefined) ctx.sun.h = q.sun; if (q.az !== undefined) ctx.sun.az = q.az; if (q.fog !== undefined) ctx.weather.fog = q.fog; if (q.cloud !== undefined) ctx.weather.cloud = q.cloud;
    for (const g of ground) g.visible = q.mode === 'one' || q.mode === 'forest' || q.mode === 'close'; pipe.shadowRadius = 70;
    if (q.mode === 'one') {
      const L = all(world).filter((s) => s.role === q.role), s = L[q.i % L.length], f = make1(s, world), m = cast(new THREE.Mesh(f.lods[q.lod || 0], mat(f))); put(m, [0, 0, 0]);
      const d = Math.max(s.size, f.reach * 1.7); view(d * 1.75, s.size * 0.42, 30, s.size * 0.48, 40); pipe.shadowRadius = d * 1.6;
      note = `${world.n} ${s.role} ${NAME[s.tone]} ${f.stance || ''}/${f.organ || ''} ${s.size.toFixed(1)}m  ${f.lods.map((g) => g.index.count / 3).join('/')}`;
    }
    if (q.mode === 'sheet' || q.mode === 'lods') {
      const cols = q.cols, cell = 1.12, rows = q.mode === 'lods' ? (q.rows || 5) : 8, W = q.mode === 'lods' ? cols * 3 : cols, asp = innerWidth / innerHeight, notes = [];
      for (let y = 0; y < rows; y++) {
        const tone = q.tone ?? y, L = q.mode === 'lods' ? species(q.role, y % 8, cols, q.page * cols) : species(q.role, tone, cols, q.page * cols + (q.tone === undefined ? 0 : y * cols));
        L.forEach(([s, w], i) => { const f = make1(s, w), k = 0.98 / Math.max(s.size, f.reach * 1.75), M = mat(f); notes.push(`${y},${i} ${s.id % 10000} ${f.stance || ''}/${f.organ || ''}`);
          (q.mode === 'lods' ? f.lods : [f.lods[q.lod || 0]]).forEach((g, l) => { const m = new THREE.Mesh(g, M); m.scale.setScalar(k); m.rotation.y = q.turn || 0; const cx = q.mode === 'lods' ? i * 3 + l : i; put(m, [(cx - (W - 1) / 2) * cell, 40 + (rows - 1 - y) * cell * 1.02, 0]); }); });
      }
      const D = 40, h = Math.max(rows * cell * 1.04, W * cell / asp); view(D, 40 + rows * cell * 0.5 + 3, 0, 40 + rows * cell * 0.5 - 0.06, 2 * Math.atan(h / 2 / D) * 180 / Math.PI); note = NAME.join(' '); window.notes = notes;
    }
    if (q.mode === 'kin') {
      const KINS = q.list ? String(q.list).split(',') : KIN, cols = q.cols, half = Math.ceil(KINS.length / 2), W = cols * 2, cell = 1.12, D = 40, notes = []; KINS.forEach((k, y) => { for (let i = 0; i < cols; i++) { const [s0, w] = species(q.list ? 'shrub' : q.big ? 'giant' : 'tree', i % 8, 1, (i >> 3) + y + q.page * 3)[0], s = { ...s0, kin: k }, f = make1(s, w), z = 0.98 / Math.max(s.size, f.reach * 1.75), m = new THREE.Mesh(f.lods[q.lod || 0], mat(f)); m.scale.setScalar(z); m.rotation.y = q.turn || 0; put(m, [(i + (y >= half ? cols : 0) - (W - 1) / 2) * cell, 40 + (half - 1 - y % half) * cell * 1.02, 0]); notes.push(`${k} ${f.organ}`); } });
      const h = Math.max(half * cell * 1.04, W * cell / (innerWidth / innerHeight)); view(D, 40 + half * cell * 0.5 + 3, 0, 40 + half * cell * 0.5 - 0.06, 2 * Math.atan(h / 2 / D) * 180 / Math.PI); window.notes = notes;
    }
    if (q.mode === 'only') {
      const want = String(q.only || 'bolt,spire,flag').split(','), cols = q.cols, notes = [], cell = 1.12, D = 40, rows = want.length; want.forEach((k, y) => { let got = 0; for (let n = 1000 + q.page * 7001; got < cols && n < 1e5; n += 7) { const w = makeWorld(n, Num.sunOf(n)); for (const s of all(w)) { if (got >= cols || s.role !== q.role || s.veil >= 0 || (q.sea !== undefined && !!s.niche.under !== !!q.sea)) continue; const f = make1(q.form ? { ...s, form: k } : s, w); if (f.stance !== k && s.kin !== k) continue; const z = 0.98 / Math.max(s.size, f.reach * 1.75), m = new THREE.Mesh(f.lods[q.lod || 0], mat(f)); m.scale.setScalar(z); put(m, [(got - (cols - 1) / 2) * cell, 40 + (rows - 1 - y) * cell * 1.02, 0]); notes.push(`${k} ${n} ${f.organ} ${s.size.toFixed(1)}`); got++; } } });
      const h = Math.max(rows * cell * 1.04, cols * cell / (innerWidth / innerHeight)); view(D, 40 + rows * cell * 0.5 + 3, 0, 40 + rows * cell * 0.5 - 0.06, 2 * Math.atan(h / 2 / D) * 180 / Math.PI); window.notes = notes;
    }
    if (q.mode === 'slide') {
      const rows = q.rows || 5, cell = 1.12, X = [0, 0.35, 0.5, 0.65, 1, 0.5, 1], W = X.length * 2, D = 40, L = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((t) => species(q.role, t, 2, q.page * 2)).slice(0, rows * 2).map(([s, w], i) => [q.kin ? { ...s, kin: String(q.kin).split(',')[i % String(q.kin).split(',').length] } : s, w]);
      L.forEach(([s, w], n) => { const f = make1(s, w), k = 0.98 / Math.max(s.size, f.reach * 1.75), y = n >> 1; X.forEach((x, i) => { const g = f.lods[i < 5 ? 0 : 1], G = new THREE.InstancedBufferGeometry(); G.index = g.index; for (const a in g.attributes) G.setAttribute(a, g.attributes[a]); G.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, k]), 4)); G.setAttribute('iVar', new THREE.InstancedBufferAttribute(new Float32Array([0, 0.5, 0.5, 1]), 4)); G.instanceCount = 1;
        const m = new THREE.Mesh(G, mat(f, { instanced: true, morph: [0, 1] })), c = (n & 1) * X.length + i; m.frustumCulled = false; m.onBeforeRender = () => { const d = m.getWorldPosition(new THREE.Vector3()).length(); m.material.uniforms.uMorph.value.set(d - x, d - x + 1); m.material.uniformsNeedUpdate = true; }; put(m, [(c - (W - 1) / 2) * cell, 40 + (rows - 1 - y) * cell * 1.02, 0]); }); });
      const h = Math.max(rows * cell * 1.04, W * cell / (innerWidth / innerHeight)); view(D, 40 + rows * cell * 0.5 + 3, 0, 40 + rows * cell * 0.5 - 0.06, 2 * Math.atan(h / 2 / D) * 180 / Math.PI);
    }
    if (q.mode === 'close') {
      const roles = String(q.roles || 'flower,fungus,tuft,shrub').split(','), L = q.kin ? String(q.kin).split(',').map((kin, i) => ({ ...all(world).filter((s) => s.role === 'shrub')[i % 2], kin, size: 0.7, seed: (q.seed || 1) * 977 + i * 31 })) : all(world).filter((s) => roles.includes(s.role) && s.size < 3), r = new Rng(q.seed || 1, 'close'), sum = L.map((s) => { const f = make1(s, world); return [s, f, Math.max(0.35, Math.min(f.reach * 2.1, 2.4))]; }), W = sum.reduce((a, x) => a + x[2], 0); let x = -W / 2;
      for (const [s, f, w] of sum) { x += w / 2; for (let i = 0; i < (s.size < 1 ? 4 : 1); i++) { const m = cast(new THREE.Mesh(f.lods[0], mat(f))), k = i ? r.range(0.6, 0.95) : 1; m.scale.setScalar(k); m.rotation.y = r.next() * 6; put(m, [x + (i ? r.gauss() * w * 0.5 : 0), 0, i ? -r.range(0.2, 1.6) : 0]); } x += w / 2; }
      view(Math.max(2.6, W * 0.62), 1.35, 0, 0.42, 50); pipe.shadowRadius = 9; note = L.map((s) => `${s.role} ${NAME[s.tone]}${s.veil >= 0 ? ' veil' : ''} ${s.size.toFixed(2)}m`).join('\n');
    }
    if (q.mode === 'forest') {
      const r = new Rng(q.seed || 1, 'forest'), L = all(world).filter((s) => !s.niche.under && (q.veils || s.veil < 0) && (!q.role || !o.role || s.role === o.role)); view(...(q.view || [0.1, 1.9, 200, 1.95, 62])); const e = [Math.sin(cam.bearing * Math.PI / 180) * cam.dist, Math.cos(cam.bearing * Math.PI / 180) * cam.dist];
      const far = { tree: 700, giant: 900, shrub: 220, tuft: 70, flower: 60, fungus: 90, reed: 60, crystal: 160, stone: 220 }, cut = { tree: [34, 120], giant: [120, 380], shrub: [18, 60], tuft: [12, 35], flower: [9, 28], fungus: [14, 45], reed: [14, 40], crystal: [16, 60], stone: [18, 70] };
      for (const s of L) {
        const f = make1(s, world), D = far[s.role], per = s.per * (s.role === 'tuft' ? 9 : s.role === 'flower' ? 1.5 : 1), n = Math.min(60000, Math.PI * D * D / 1e4 * per | 0), P = [[], [], []], V = [[], [], []], ph = r.next() * 9, sc = 2.2 / s.niche.scale;
        for (let i = 0; i < n; i++) { const a = r.next() * 6.283, d = Math.sqrt(r.next()) * D, x = Math.sin(a) * d, z = Math.cos(a) * d, pat = 0.5 + 0.5 * Math.sin(x * sc * 3 + ph + 2 * Math.sin(z * sc * 2.1)) * Math.sin(z * sc * 2.6 + ph * 2); if (pat < s.niche.patch * 0.8 || d < (s.role === 'giant' ? 26 : s.role === 'tree' ? 7 : 1.2) + f.radius) continue; const l = d < cut[s.role][0] ? 0 : d < cut[s.role][1] ? 1 : 2, k = 0.72 + 0.5 * r.next(); P[l].push(x, -(x * x + z * z) / 2 / R, z, k); V[l].push(f.swept > 0.4 ? r.gauss() * 0.35 : r.next() * 6.283, r.next(), r.next(), 0); }
        f.lods.forEach((g, l) => { if (!P[l].length) return; const G = new THREE.InstancedBufferGeometry(); G.index = g.index; for (const k in g.attributes) G.setAttribute(k, g.attributes[k]); G.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(P[l]), 4)); G.setAttribute('iVar', new THREE.InstancedBufferAttribute(new Float32Array(V[l]), 4)); G.instanceCount = P[l].length / 4; const m = new THREE.Mesh(G, mat(f, { instanced: true })); m.frustumCulled = false; if (l < 2) cast(m); put(m, [0, 0, 0]); });
        note += `${s.role} ${NAME[s.tone]} ${f.stance || ''}/${f.organ || ''} ${s.size.toFixed(1)}m x${n}\n`;
      }
    }
    if (q.cam) { const v = String(q.cam).split(',').map(Number); Object.assign(cam, { dist: v[0], height: v[1], bearing: v[2], target: v[3] }); } if (q.fov) { pipe.camera.fov = q.fov; pipe.camera.updateProjectionMatrix(); }
    if (params.get('info') === '1' || q.note) ctx.info(note); else ctx.info('');
    return `${note} ${(performance.now() - t0).toFixed(0)} ms`;
  };
  window.show(params.has('cam') ? { cam: params.get('cam') } : {});
}
