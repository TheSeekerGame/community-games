// What grows and what walks: every way of standing, every plan of a body, every weapon, each for a few seeds, as whole geometries.
import { game, worlds as list, nameOf, spread } from '../kit.mjs';
const seen = (most) => { const n = new Map(); return (k) => { const v = n.get(k) || 0; if (v >= most) return false; n.set(k, v + 1); return true; }; };
async function* wide(from, tries) { const L = await list(); yield* L; const N = await game('core/numbers.js'), { makeWorld } = await game('universe/world.js'); for (let i = 0; i < tries; i++) { const n = from + i * 397; yield makeWorld(n, N.sunOf(n)); } }

export async function plants(emit) {
  const { ecologyOf } = await game('essence/ecology.js'), { buildFlora, budgetOf } = await game('life/flora.js'), { buildMineral } = await game('life/minerals.js'), { slides } = await game('life/slide.js'), once = seen(4), first = seen(1);
  for await (const w of wide(1003, 420)) {
    const e = ecologyOf(w); for (const [kind, L] of [['plant', e.flora], ['stone', e.minerals]]) for (const [i, s] of L.entries()) {
      const k = [s.role, s.kin, s.form, s.niche.at, s.niche.under && 'under', s.scenery && 'low', s.veil >= 0 && 'veiled', s.great && 'great', s.ore && 'ore', s.loose && 'loose', w.kind === 'land' ? '' : w.kind].filter(Boolean).join(' '), fresh = once(k); if (!fresh && i % 97 !== w.n % 97) continue;
      const f = (kind === 'plant' ? buildFlora : buildMineral)(s, w), id = `${nameOf(w)}: ${kind} ${i}, ${k}`; emit(id, () => ({ ...f, budget: budgetOf(s) })); if (first(s.role + (s.kin || ''))) emit(`${id}, near into far`, () => slides(f.lods, [0, 1, 1, 1], s.role === 'giant').map((g) => g));
    }
  }
}
const planned = (X) => { const { world, spec, ...o } = X; return o; };
export async function animals(emit) {
  const { ecologyOf } = await game('essence/ecology.js'), { planOf, lay } = await game('life/creature-lay.js'), { makeCreature, speciesOf } = await game('life/fauna.js'), { makeFishModel } = await game('life/fish.js'), { limbsOf } = await game('life/counters.js'), once = seen(4), alive = seen(1);
  for await (const w of wide(1003, 420)) {
    const e = ecologyOf(w), L = [...e.fauna, ...(e.fish || []), ...(e.singular ? [e.singular] : [])]; for (const [i, s] of L.entries()) {
      const k = [s.role, s.meek, s.form, s.body?.kind, s.body?.n, s.swarm, s.pod && 'pod', s.temper].filter((x) => x !== undefined && x !== false && x !== null).join(' '); if (!once(k)) continue; const id = `${nameOf(w)}: ${i} ${k}`; if (s.swarm) { emit(`${id} (many small)`, s); continue; }
      const X = planOf(s, w); emit(`${id}, its plan`, () => planned(X)); emit(`${id}, skin`, () => lay(X, false)); emit(`${id}, skin from afar`, () => lay(X, true)); if (s.role === 'fish' && alive('model')) emit(`${id}, in the hand`, () => { const m = makeFishModel(s, w); m.update?.(0.1, 1); return m.root; });
      if (alive(`${s.role} ${s.meek || s.body?.kind || s.form || ''}`)) { emit(`${id}, colours`, () => { const p = speciesOf(s, w); return { glow: p.glow, colors: p.colors, mat: p.mat }; }); walks(emit, id, makeCreature(s, w), [['stand', 0], ['graze', 0], ['walk', 1], ['rush', 2], ['sleep', 0], ['display', 0]]); }
    } if (alive(`limbs ${w.kind}`)) emit(`${nameOf(w)}: what counters are made of`, () => limbsOf(w));
  }
}
// a body in all it does: where its bones are, each tenth step
function walks(emit, id, c, states) {
  const bones = () => [c.body.skeleton.boneMatrices ? Float32Array.from(c.body.skeleton.boneMatrices) : 0, c.root.position.toArray(), c.root.quaternion.toArray(), c.light, c.alert]; let t = 0;
  for (const [state, go] of states) emit(`${id}, moving: ${state}`, () => { const o = []; for (let i = 0; i < 60; i++) { t += 1 / 30; c.setPose({ state: state === 'walk' ? 'stand' : state, speed: go === 1 ? c.walkSpeed || 1 : go === 2 ? c.runSpeed || 3 : 0, turn: i > 30 ? 0.6 : 0, alert: go === 2 ? 1 : i / 90, look: i % 40 > 20 ? [2, 1, 5] : null }); c.update(1 / 30, t); if (i % 10 === 9) o.push(bones()); } return o; });
}
export async function beasts(emit) {
  const { rosterOf, beastOf, FRAMES, ARMED, hidesOf, dangerOf } = await game('beasts/genome.js'), { BODY } = await game('beasts/bodies/kit.js'), { planOf, lay } = await game('life/creature-lay.js'), { makeCreature } = await game('life/fauna.js'), { MOVES, POSES, phase } = await game('beasts/moves.js'), { BEASTLY, beastItem, hideOf } = await game('beasts/matter.js'), { hashStr } = await game('core/hash.js'), N = await game('core/numbers.js'), { makeWorld } = await game('universe/world.js'); N.build();
  const w = makeWorld(1000, N.sunOf(1000)), w2 = makeWorld(30030, N.sunOf(30030)), HIDES = ['plated', 'flesh', 'crystal', 'jelly', 'dark'], both = (id, s, W) => { const X = planOf(s, W); emit(`${id}, its plan`, () => planned(X)); emit(`${id}, skin`, () => lay(X, false)); emit(`${id}, skin from afar`, () => lay(X, true)); };
  emit('moves', () => [MOVES, POSES, Object.keys(MOVES).map((k) => [0, 0.1, 0.3, 0.7, 1.2, 2].map((t) => phase(MOVES[k], t, 1.1)))]); emit('frames and weapons', () => [FRAMES, ARMED]); emit('matter', () => Object.keys(BEASTLY).flatMap((h) => [beastItem(h, true, 20), beastItem(h, false, 3), hideOf(beastItem(h, true, 20))]));
  const own = (p, W, i, o) => { const s = beastOf(W, 800 + i * 17, { frame: 'strider', ...o }); s.body = { plan: p, gear: o.gear || [] }; s.role = 'own'; s.medium = BODY[p].air ? 'air' : 'ground'; s.name = p; s.id = hashStr(`${p} ${s.id}`) >>> 0; s.arms = s.body.gear; return s; };
  for (const [i, p] of Object.keys(BODY).entries()) { emit(`body ${p}: about it`, () => { const { ...o } = BODY[p]; return o; }); for (const [j, W] of [w, w2].entries()) both(`body ${p} ${j}`, own(p, W, i + j, { cls: ['small', 'medium', 'large', 'mighty'][(i + j * 2) % 4], hide: HIDES[(i + j) % 5], gear: j ? Object.keys(ARMED).slice(i % 15, i % 15 + 2) : [] }), W); const c = makeCreature(own(p, w, i, { cls: 'medium', hide: 'plated' }), w); c.act = { yaw: 0.2, pitch: 0.1, roll: 0.1, lift: 0.2, fwd: 0.3, neck: 0.4, head: 0.2, tail: 0.5, jaw: 0.8, arms: 0.7, swell: 0.3 }; walks(emit, `body ${p}`, c, [['stand', 0], ['walk', 1], ['rush', 2]]); }
  for (const f in FRAMES) if (!FRAMES[f].plan) for (const form of FRAMES[f].forms || ['']) for (let j = 0; j < 2; j++) { const s = beastOf(j ? w2 : w, 900 + j, { frame: f, cls: j ? 'large' : 'medium' }); if (form) s.body.form = form; both(`frame ${f} ${form} ${j}`, s, j ? w2 : w); }
  for (const [i, g] of Object.keys(ARMED).entries()) for (let j = 0; j < 2; j++) { const s = beastOf(w, 940 + i, { frame: j ? 'hound' : 'floater', cls: 'medium' }); s.body.gear = [g]; s.arms = [g]; both(`weapon ${g} on a ${j ? 'hound' : 'floater'}`, s, w); }
  let k = 0; for await (const W of wide(300, 60)) { emit(`${nameOf(W)}: who fights here`, () => [rosterOf(W), hidesOf(W), dangerOf(W)]); if (k++ % 9 === 0) for (const [i, s] of rosterOf(W).slice(0, 4).entries()) both(`${nameOf(W)}: beast ${i}`, s, W); }
}
