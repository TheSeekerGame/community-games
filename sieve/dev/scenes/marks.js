// What upgrades look like on things (craft/marks.js): a row of the same thing, as made of what was found and then of the five refined materials.
//   viewer.html?scene=marks&plan=bike[&n=2][&kind=metal][&gap=2.4]        plan: a plan of craft/plans.js, `lump` what rides on belts, or a piece of craft/build.js
//   viewer.html?scene=marks&plan=icons        every kind of material, its icon with each upgrade once, twice, three times
import { PLANS } from '../../src/craft/plans.js';
import { PROPS } from '../../src/craft/matter.js';
import { toolGeometry } from '../../src/craft/tool-model.js';
import { chunk, itemShape } from '../../src/ruins/built.js';
import { itemIcon } from '../../src/ui/icons.js';
import { lit, cast } from '../../src/gfx/materials.js';
const TINT = { metal: [0.24, 0.26, 0.32], wood: [0.42, 0.24, 0.13], crystal: [0.3, 0.4, 0.6], stone: [0.3, 0.29, 0.27], fibre: [0.35, 0.42, 0.2], heart: [0.5, 0.2, 0.1], fungus: [0.5, 0.3, 0.4], flower: [0.6, 0.3, 0.3], kelp: [0.1, 0.35, 0.3], scrap: [0.5, 0.35, 0.1], fish: [0.3, 0.4, 0.5] };
const of = (kind, p, n) => ({ kind, species: 903, seed: 903, root: 903, tint: TINT[kind], chord: [0, 0, 0, 0, 0, 0, 1, 0], props: { hard: 4, light: 1, springy: 1, live: 2, clear: 1 }, ...(p ? { refined: n, up: { [p]: n } } : {}) });
export async function make({ params, THREE, add, look }) {
  const plan = params.get('plan') || 'bike', kind = params.get('kind') || 'metal', n = Number(params.get('n') || 2), gap = Number(params.get('gap') || 2.4);
  if (plan === 'icons') { const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;background:#0e1016;z-index:9;display:grid;grid-template-columns:repeat(17,72px);gap:2px'; document.body.append(box); for (const k of Object.keys(TINT)) for (const [p, q] of [[null, 0], ...PROPS.flatMap((x) => [1, 2, 3].map((y) => [x, y])), ['two', 0]]) { const it = p === 'two' ? { ...of(k), refined: 3, up: { hard: 1, live: 2 } } : of(k, p, q), c = itemIcon(it); c.style.cssText = 'width:72px;height:60px;object-fit:contain;image-rendering:pixelated'; box.append(c); } return; }
  look({ dist: 9, height: 3, bearing: 0, target: 0.6 });
  [null, ...PROPS].forEach((p, i) => { const it = of(kind, p, n), g = PLANS[plan] ? toolGeometry({ id: plan, seed: 77, stats: { band: 2 }, parts: PLANS[plan].slots.map((s) => ({ slot: s.id, n: s.n, ...it })) }).geometry : plan === 'lump' ? itemShape(it) : chunk({ pieces: [{ t: plan, n: 1, x: 0, y: 0, z: 0, r: 0, m: 0, open: plan.startsWith('dome') ? [{ a: 0.5, kind: 'door' }] : null, feet: [] }], mats: [it], seed: 3, bake: false }).geo; const m = cast(new THREE.Mesh(g, lit())), o = new THREE.Group(); m.rotation.y = Number(params.get('turn') || 0.9); o.add(m); add(o, [(i - 2.5) * gap, 0, 0]); });
}
