// What to do next: one plain goal at a time. It teaches what there is to do and locks nothing: whatever is done out of order
// counts too, and is not asked for again. Kept in the save, in game.known.goals.
//
// One that nobody is getting on with steps aside after a while (SLOW) for the next, and comes back when the others are done; `must` ones stay, for the rest leans on them.
//
// Beside them runs a longer list, MORE: things to do in any order, each in a few steps, each step with something for it.
//
//   new Goals(game)      update(dt) ten times in four seconds is enough, it paces itself
//   goals.hud()          { id, text, how: [{ key, hold, text, count }], done, ask: { text, count } } | null         goals.page()   { list: [{ text, done, here }], more } for the pause menu
// Says `goal` { kind: id, text } on the bus when the one on the screen is done.
import { PLANS } from '../craft/plans.js';
import { edible } from '../craft/potion.js';
import { fromWhat, wanted } from '../craft/uses.js';
import { word } from '../craft/matter.js';
import { START } from './home-sun.js';
import { giftItem } from '../craft/asks.js';
import { fill, FROM, MOST } from '../craft/grades.js';
import { GRADES, matterOf } from '../craft/finds.js';

const SLOW = 360, N = { key: 'N', pad: 'LT' }, E = { key: 'E', pad: 'X' }, F = { key: 'F', pad: 'Y' }, L = { key: 'L', pad: 'down' }, M = { key: 'M', pad: 'back' }, H = { key: 'H', pad: 'left' }, SPACE = { key: 'Space', pad: 'RB' };
const worlds = (g) => Object.values(g.worlds || {}).filter((w) => w.visits > 0), built = (g, id) => !!g.work.C.gear[id]?.parts?.length, knew = (g, f) => Object.values(g.work.C.known).some(f);
const B = { key: 'B', pad: 'right' }, HOME = ['lamp', 'table', 'chair', 'bench', 'bed', 'rug', 'shelf', 'plant', 'hearth', 'stand'], helped = (g) => Object.values(g.worlds || {}).flatMap((w) => Object.values(w.asks || {})).filter((a) => a.done).length, made = (g, L, n, more = 0) => [Math.min(n, L.reduce((s, k) => s + (g.known.pieces?.[k] || 0), 0) + more), n];
const slot = (g, i) => { const s = g.goals.shape('cutter')?.slots[i]; return s ? [s.have, s.n] : [0, 1]; };
// on the way to somewhere: what the hands do next, from where one is
const away = (g, there) => (g.mode !== 'helm' ? [{ text: 'Sit in the pilot seat' }] : g.flight.landed ? [{ ...L, text: 'take off' }] : there);
// the long way up: what the next level still lacks and where that is; with all of it at hand, the page that takes it
const LAST = matterOf(GRADES[MOST]), up = (g, n) => { const F = fill(g.work.C.price('cutter') || [], g.work.pool?.() || g.satchel), r = F.find((q) => q.what === 'rare'), L = F.filter((q) => !q.full).map((q) => ({ text: q.what === 'rare' ? (n === FROM ? 'Metal from a rich rock' : matterOf(GRADES[n - 1]).name.replace(/^./, (c) => c.toUpperCase())) : q.what === 'plain' ? 'Metal, one kind' : q.fine ? 'Rare parts of creatures' : 'Parts of creatures', count: `${Math.min(q.have, q.n)}/${q.n}` })); if (r && !r.full && g.work.where) L.push({ text: g.work.where(n - 1) }); return L.length ? L : [{ text: 'Workshop, in the ship: Levels' }]; };
const RISE = Array.from({ length: MOST - FROM + 1 }, (_, i) => FROM + i).map((n) => ({ id: `level${n}`, text: `Bring the cutter to level ${n}`, when: (g) => g.work.C.level('cutter') >= n - 1, has: (g) => g.work.C.level('cutter') >= n, how: (g) => up(g, n) }));
export const GOALS = [
  { id: 'scan', must: true, text: 'Scan the area', on: 'scan-out', has: (g) => built(g, 'cutter'), how: () => [{ ...F, text: 'scan' }] },
  { id: 'stone', must: true, text: 'Collect small stones', of: (g) => slot(g, 0), has: (g) => built(g, 'cutter'), how: () => [{ ...E, hold: true, text: 'cut' }] },
  { id: 'grip', must: true, text: 'Collect wood or water grass, one kind', of: (g) => slot(g, 1), has: (g) => built(g, 'cutter'), how: () => [{ ...E, hold: true, text: 'cut trees' }, { ...E, text: 'pick water grass' }] },
  { id: 'cutter', must: true, text: 'Build a better cutter', plan: 'cutter' },
  { id: 'tow', text: 'Swim with the sea scooter', when: (g) => built(g, 'scooter'), has: (g) => (g.face?._learnt().scoot || 0) >= 0.7, how: () => [{ ...SPACE, hold: true, text: 'in water' }] },
  { id: 'metal', text: 'Cut metal', has: (g) => knew(g, (x) => x.kind === 'metal'), how: () => [{ ...F, text: 'find it' }, { ...E, hold: true, text: 'cut' }, { ...M, text: 'map: most is in the mountains' }] },
  { id: 'pocket', text: 'Build small collectors', plan: 'pocket' },
  { id: 'laid', text: 'Put one next to a rock', of: (g) => made(g, ['pocket'], 1), how: () => [{ ...N, text: 'put it down' }, { text: 'It works while you walk around' }] },
  { id: 'arm', text: 'Build a sword', plan: 'blade', when: (g) => !!g.known.met },
  { id: 'cave', text: 'Go into a cave', when: (g) => !!g.place?.parts.caves?.any, has: (g) => (g.known.tally?.caves || 0) > 0, how: (g) => (g.place?.parts.caves?.known(g.walker.pos, 1100)[0] ? [{ text: 'Walk to the sign' }, { ...M, text: 'map: cave' }] : [{ ...F, text: 'scan to find one' }]) },
  { id: 'potion', text: 'Make a potion', on: 'potion-made', ok: () => true, how: (g) => [{ text: g.satchel.some(edible) ? 'Kitchen, in the ship' : 'Bring plants to the ship' }] },
  { id: 'animal', text: 'Scan an animal', on: 'scanned', has: (g) => knew(g, (x) => x.life), how: () => [{ ...E, hold: true, text: 'stand close' }] },
  { id: 'refine', text: 'Refine a material', on: 'refined', has: (g) => knew(g, (x) => x.refined), how: () => [{ text: 'Workshop, in the ship: Refine' }] },
  { id: 'rod', text: 'Build a fishing rod', plan: 'rod' },
  { id: 'fish', text: 'Catch a fish', on: 'catch', has: (g) => knew(g, (x) => x.kind === 'fish') || [...g.satchel, ...g.shelf].some((x) => x.kind === 'fish'), how: () => [{ ...E, text: 'stand by water' }] },
  { id: 'bike', text: 'Build the hoverbike', plan: 'bike' },
  { id: 'ride', text: 'Ride the hoverbike', on: 'ride', ok: (d) => d.on, how: () => [{ ...H, text: 'get on, outside' }] },
  { id: 'builder', text: 'Build the builder', plan: 'builder' },
  { id: 'dome', text: 'Build a small dome', of: (g) => made(g, ['dome1', 'dome2', 'dome3'], 1), how: () => [{ ...B, text: 'take out the builder, outside' }, { ...E, text: 'build' }] },
  { id: 'collector', text: 'Build a collector near the dome', of: (g) => made(g, ['collector'], 1), how: () => [{ ...B, text: 'builder' }, { key: 'Tab', text: 'machines' }, { text: 'It collects while you are away' }] },
  { id: 'belt', text: 'Connect it to a box by belt', has: (g) => (g.known.pieces?.belt || 0) > 0 && (g.known.pieces?.box || 0) > 0, how: () => [{ text: 'Build a box, then the belt' }] },
  { id: 'gun', text: 'Build a gun on the dome', of: (g) => made(g, ['gun'], 1), how: () => [{ ...B, text: 'builder: roof gun' }, { text: 'It shoots while you are near' }] },
  { id: 'cozy', text: 'Put furniture in it', of: (g) => made(g, HOME, 3), how: () => [{ ...B, text: 'builder' }, { key: 'Tab', text: 'furniture' }, { text: 'Table: workshop. Fireplace: potions' }] },
  { id: 'moon', text: 'Land on a moon', has: (g) => worlds(g).some((w) => w.moonOf), how: (g) => away(g, [{ ...E, text: 'point at a moon' }, { ...L, text: 'land' }]) },
  { id: 'star', text: 'Fly to another star', has: (g) => (!!g.sys && g.sys.p !== START) || worlds(g).some((w) => w.sun !== START), how: (g) => away(g, g.body && g.flight.h < g.body.world.radius * 0.6 ? [{ ...M, text: 'map' }, { ...M, text: 'again: star map' }] : [{ ...M, text: 'star map' }]) },
  { id: 'planet', text: 'Land on a planet there', has: (g) => worlds(g).some((w) => w.sun !== START), how: (g) => away(g, [{ ...E, text: 'point at a planet' }, { ...L, text: 'land' }]) },
  { id: 'drive', text: 'Build a better engine', plan: 'drive' },
  { id: 'artefact', text: 'Fly to an artifact', has: (g) => !!g.known.artefact, how: (g) => away(g, [{ ...M, text: 'open the star map' }, { key: '1', pad: 'Y', text: 'choose one' }]) },
  { id: 'machine', text: 'Help an old machine', has: (g) => helped(g) > 0, how: (g) => [{ text: g.work.asked ? 'Bring what it asks for' : 'They are near ruins' }, { ...F, text: 'find one' }] },
  { id: 'fallen', text: 'Cut a fallen star', has: (g) => g.hunt.count('S') > 0, how: (g) => (g.hunt.at?.star ? [{ ...M, text: 'map: fallen star' }, { ...E, hold: true, text: 'cut' }] : [{ text: 'Walk outside, one will fall soon' }]) },
  { id: 'strong', text: 'Build a stronger cutter', has: (g) => g.work.C.stat('cutter', 'band', 1) >= 4, how: () => [{ text: 'Workshop, in the ship: a head with hard 5' }] },
  { id: 'radar', text: 'Build the ship scanner', plan: 'radar' },
  { id: 'vein', text: 'Cut a rich rock', has: (g) => g.hunt.count('V') > 0, how: () => [{ ...M, text: 'map: rich rock' }, { ...E, hold: true, text: 'cut' }] },
  { id: 'refinery', text: 'Build the refinery', plan: 'refinery' },
  { id: 'joined', text: 'Connect two domes with a tube', of: (g) => made(g, ['tube'], 1), how: () => [{ ...B, text: 'builder' }, { text: 'Build a dome near the first' }] },
  { id: 'refiner', text: 'Build a refiner', of: (g) => made(g, ['refiner'], 1), how: () => [{ text: 'It needs two belts with two materials' }] },
  { id: 'scanner', text: 'Build a better scanner', plan: 'scanner' },
  ...RISE,
  { id: 'diamond', text: 'Cut the Purple Diamond', when: (g) => g.work.C.level('cutter') >= MOST, has: (g) => !!g.work.C.known[LAST.id], how: () => [{ text: 'It stands where you first landed' }] },
];
const life = (g, f = () => true) => Object.values(g.work.C.known).filter((x) => x.life && f(x)).length, suns = (g) => new Set(worlds(g).map((w) => w.sun)).size, fish = (g) => Object.values(g.known.tally?.fish || {});
// each: text(n), the steps, how many one has
export const MORE = [
  { id: 'helped', text: (n) => (n === 1 ? 'Help an old machine' : `Help ${n} old machines`), steps: [3, 8, 20], of: (g) => helped(g) },
  { id: 'stars', text: (n) => `Cut ${n} fallen stars`, steps: [3, 10, 25], of: (g) => g.hunt.count('S') },
  { id: 'veins', text: (n) => `Find ${n} rich rocks`, steps: [3, 10, 25], of: (g) => g.hunt.count('V') },
  { id: 'pearls', text: (n) => (n === 1 ? 'Take a pearl from a giant shell' : `Take ${n} pearls`), steps: [1, 6, 20], of: (g) => g.hunt.count('C') },
  { id: 'keeps', text: (n) => (n === 1 ? 'Find a treasure near ruins' : `Find ${n} treasures`), steps: [1, 6, 12, 24], of: (g) => g.hunt.kept.length },
  { id: 'sets', text: (n) => (n === 1 ? 'Complete a set of treasures' : `Complete ${n} sets of treasures`), steps: [1, 3, 6], of: (g) => g.hunt.sets.length },
  { id: 'caves', text: (n) => `Go into ${n} caves`, steps: [3, 8, 20], of: (g) => g.known.tally?.caves || 0 },
  { id: 'animals', text: (n) => `Scan ${n} kinds of animals`, steps: [5, 15, 40], of: (g) => life(g) },
  { id: 'giants', text: (n) => (n === 1 ? 'Scan a giant animal' : `Scan ${n} giant animals`), steps: [1, 4], of: (g) => life(g, (x) => ['giant', 'colossus', 'leviathan'].includes(x.role)) },
  { id: 'fishes', text: (n) => `Catch ${n} kinds of fish`, steps: [3, 8, 20], of: (g) => fish(g).length },
  { id: 'long', text: (n) => `Catch a fish of ${n} cm`, steps: [100, 200, 300], of: (g) => Math.max(0, ...fish(g)) },
  { id: 'potions', text: (n) => `Make ${n} different potions`, steps: [4, 10, 18], of: (g) => Object.keys(g.known).filter((k) => k.startsWith('p_')).length },
  { id: 'refined', text: (n) => `Refine a material ${n} times`, steps: [2, 3], of: (g) => Math.max(0, ...Object.values(g.work.C.known).map((x) => x.refined || 0)) },
  { id: 'heart', text: () => 'Cut a giant tree', steps: [1], of: (g) => +knew(g, (x) => x.kind === 'heart') },
  { id: 'lands', text: (n) => `Land on ${n} worlds`, steps: [5, 15, 40], of: (g) => worlds(g).length },
  { id: 'suns', text: (n) => `Visit ${n} stars`, steps: [3, 10, 25], of: suns },
  { id: 'high', text: (n) => `Stand ${n} m above the sea`, steps: [300, 600, 900], of: (g) => Math.min(9999, g.known.tally?.high || 0) },
  { id: 'deep', text: (n) => `Dive ${n} m deep`, steps: [20, 50, 100], of: (g) => g.known.tally?.deep || 0 },
  { id: 'pieces', text: (n) => `Build ${n} pieces with the builder`, steps: [40, 150, 500], of: (g) => g.known.pieces?.all || 0, when: (g) => built(g, 'builder') },
  { id: 'loads', text: (n) => (n === 1 ? 'Give materials to an artifact' : `Give ${n} gifts to artifacts`), steps: [1, 7, 30], of: (g) => g.known.loads || 0, when: (g) => !!g.guild?.can },
  { id: 'works', text: (n) => `Have ${n} machines`, steps: [5, 15], of: (g) => made(g, ['collector', 'refiner', 'box'], 99)[0], when: (g) => built(g, 'builder') },
];
const named = (id) => (['lamp', 'scanner', 'drive'].includes(id) ? `Build a better ${PLANS[id].name}` : `Build the ${PLANS[id].name}`);
export class Goals {
  constructor(game) { this.g = game; const k = game.known; this.done = k.goals && typeof k.goals === 'object' ? k.goals : (k.goals = {}); this.aside = k.aside && typeof k.aside === 'object' ? k.aside : (k.aside = {}); this.slow = 0; this.t = 0; this.first = true; this.at = null; this.flash = null; game.bus.on('*', (type, d) => this.heard(type, d || {})); }
  shape(plan) { return (this.L || (this.L = this.g.work.C.shapes(this.g.work.all))).find((s) => s.plan === plan) || null; }
  open(q) { return !this.done[q.id] && (!q.when || q.when(this.g)); }
  // the first that is still open; after the last of them, whatever else one knows how to build
  get now() { const L = GOALS.filter((x) => this.open(x)), q = L.find((x) => !this.aside[x.id]) || L[0]; if (q) return q; const C = this.g.work.C, id = C.ideas.find((p) => !built(this.g, p)); return id ? { id: `make-${id}`, text: named(id), plan: id } : null; }
  // nothing gained on it for a while: the next one, if there is one that has not stepped aside already
  _wait(q, dt) {
    const g = this.g, n = q.of?.(g)[0] ?? (q.plan ? this.shape(q.plan)?.slots.reduce((s, x) => s + Math.min(x.have, x.n), 0) || 0 : 0); if (q.id !== this.was || n > this.had) { this.was = q.id; this.had = n; this.slow = 0; return; } this.slow += dt; if (this.slow < SLOW || q.must) return;
    if (GOALS.some((x) => x.id !== q.id && this.open(x) && !this.aside[x.id])) this.aside[q.id] = 1; this.slow = 0;
  }
  heard(type, d) { if (type === 'fight-hurt' || type === 'fight-fell') this.g.known.met = 1; for (const q of GOALS) if (q.on === type && !this.done[q.id] && (!q.ok || q.ok(d, this.g))) this.finish(q); if (type === 'built') this.t = 0; }
  finish(q) { if (this.done[q.id]) return; const here = !this.first && this.at?.id === q.id; this.done[q.id] = 1; if (here) { this.flash = { text: q.text, t: 2.4 }; this.at = null; this.g.bus.emit('goal', { kind: q.id, text: q.text }); } this.t = 0; }
  update(dt) {
    const g = this.g; if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null; if ((this.t -= dt) > 0) return; this.t = 0.4; this.L = null;
    for (const q of [...GOALS, this.at]) { if (!q || this.done[q.id]) continue; if (q.has?.(g) || (q.plan && built(g, q.plan)) || (q.of && ((n) => n[0] >= n[1])(q.of(g)))) this.finish(q); }
    this._more(); if (this.done.drive && !this.done.fallen && this.at?.id === 'fallen' && g.hunt) g.hunt.next = Math.min(g.hunt.next, 45); this.first = false; if (this.at && !this.done[this.at.id] && !g.ui?.busy) this._wait(this.at, 0.4); const q = this.now; if (q?.id !== this.at?.id) { this.at = q; g.work.changed = true; if (q?.plan && !g.work.C.ideas.includes(q.plan)) { g.work.C.ideas.push(q.plan); g.work.ideas([q.plan], 1); } }
    this.o = q ? this._say(q) : null;
  }
  // the longer list: what is reached is paid at once
  _more() {
    const g = this.g; for (const q of MORE) { let n = null; for (const s of q.steps) { const k = `${q.id}-${s}`; if (this.done[k]) continue; n = n ?? q.of(g); if (n < s) break; const i = MORE.indexOf(q) + q.steps.indexOf(s), it = giftItem(i, 3 + 2 * q.steps.indexOf(s)); g.work.keep(it); this.done[k] = 1; if (!this.first) { g.bus.emit('goal', { kind: k, text: q.text(s) }); g.bus.emit('notice', { text: `${q.text(s)}: done. You get ${it.count} ${it.name}` }); } break; } }
  }
  more() { const g = this.g, L = []; for (const q of MORE) { if (q.when && !q.when(g)) continue; const s = q.steps.find((x) => !this.done[`${q.id}-${x}`]), n = Math.floor(q.of(g)); L.push(s === undefined ? { text: q.text(q.steps[q.steps.length - 1]), done: true, here: false } : { text: `${q.text(s)}${s > 1 ? `, ${Math.min(n, s)}/${s}` : ''}`, done: false, here: false }); } return L.sort((a, b) => a.done - b.done); }
  _say(q) {
    const g = this.g, pad = g.input?.last === 'pad', touch = !!g.ui?.touchscreen; let how, s = q.plan ? this.shape(q.plan) : null;
    if (q.plan) how = !s || s.ready ? [{ text: 'Workshop, in the ship' }] : s.slots.filter((x) => !x.full).map((x) => { return { text: `${x.slot}: ${wanted(x).text}`, count: `${x.have}/${x.n}` }; }); else how = q.how(g);
    const n = q.of?.(g); return { id: q.id, text: n ? `${q.text} ${n[0]}/${n[1]}` : q.text, done: false, how: how.map((h) => ({ text: h.text, count: h.count || '', hold: !!h.hold && !touch, key: touch || !h.key ? '' : pad ? h.pad : h.key })) };
  }
  // an old machine's request stands under the goal, or in its place when there is none left
  hud() {
    const o = this.flash ? { id: 'done', text: this.flash.text, how: [], done: true } : this.o || null, a = this.g.work.asked; if (!a) return o; const count = `${a.have}/${a.n}`; if (!o) return { id: 'ask', text: `Old machine wants ${word(a.prop)} ${a.v}`, how: [{ text: fromWhat(a.prop, a.v), count, hold: false, key: '' }], done: false }; return { ...o, ask: { text: `Old machine: ${word(a.prop)} ${a.v}`, count } };
  }
  _asks() { const g = this.g, L = []; for (const w of Object.values(g.worlds || {})) for (const id in w.asks || {}) { const a = w.asks[id]; if (!a.done) L.push({ text: `${g.face._eco?.(w.n)[0]?.name || 'Old machine'}: ${word(a.p)} ${a.v}, ${a.k}/${a.n}`, done: false, here: false }); } return L.slice(-12); }
  page() { const at = this.at?.id, C = this.g.work.C, main = new Set(GOALS.map((q) => q.plan)); return { list: GOALS.filter((q) => !q.when || q.when(this.g) || this.done[q.id]).map((q) => ({ text: q.text, done: !!this.done[q.id], here: q.id === at })), more: C.ideas.filter((p) => !main.has(p)).map((p) => ({ text: named(p), done: built(this.g, p), here: at === `make-${p}` })), asks: this._asks(), longer: this.done.cutter ? this.more() : [] }; }
}
