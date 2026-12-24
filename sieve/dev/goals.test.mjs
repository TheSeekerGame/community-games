// node dev/goals.test.mjs: the goals come one after another, count what was done out of order, and can all be reached from the first sun
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { ecologyOf } from '../src/essence/ecology.js';
import { propsOf, bandOf, kindOf } from '../src/craft/matter.js';
import { PLANS } from '../src/craft/plans.js';
import { Craft, fits } from '../src/craft/bench.js';
import { Bus } from '../src/core/bus.js';
import { GOALS, Goals } from '../src/game/goals.js';
import { START } from '../src/game/home-sun.js';
N.build();
const game = (known = {}, saved = null) => { const g = { known, bus: new Bus(), satchel: [], shelf: [], worlds: {}, sys: { p: START }, mode: 'foot', flight: { landed: true }, input: { last: 'keys' }, face: { _learnt: () => ({}) } }; g.work = { C: new Craft(saved), get all() { return g.satchel; }, told: [], ideas(L) { this.told.push(...L); } }; g.goals = new Goals(g); return g; };
const go = (g) => { for (let i = 0; i < 8; i++) g.goals.update(0.5); }, thing = (props, count, kind = 'wood', species = 1) => ({ kind, species, seed: species, chord: [1, 0, 0, 0, 0, 0, 0, 0], count, props: { hard: 0, light: 0, springy: 0, live: 0, clear: 0, ...props } });
const make = (g, id) => { const items = PLANS[id].slots.map((s, i) => thing(s.needs, s.n, 'metal', 50 + i)), picks = Object.fromEntries(PLANS[id].slots.map((s, i) => [s.id, items[i]])), r = g.work.C.make(id, picks, items); assert(r, id); g.bus.emit('built', r); };
{ // all the way through
  const g = game(), said = []; g.bus.on('goal', (d) => said.push(d.kind)); go(g); assert.equal(g.goals.hud().id, 'scan'); assert.equal(g.goals.hud().how[0].key, 'F');
  g.bus.emit('scan-out', {}); go(g); assert.equal(g.goals.hud().text, 'Collect loose stone 0/4'); g.satchel.push(thing({ hard: 3 }, 2, 'stone', 5)); go(g); assert.equal(g.goals.hud().text, 'Collect loose stone 2/4'); g.satchel[0].count = 4; go(g); assert.equal(g.goals.hud().id, 'grip'); g.satchel.push(thing({ springy: 3 }, 3, 'wood', 6)); go(g); assert.equal(g.goals.hud().id, 'cutter'); assert.match(g.goals.hud().how[0].text, /Workshop/);
  make(g, 'cutter'); go(g); assert.equal(g.goals.hud().id, 'metal'); g.work.C.meet(thing({ hard: 4 }, 1, 'metal', 9)); go(g); assert.equal(g.goals.hud().id, 'rod'); assert(g.work.C.ideas.includes('rod') && g.work.told.includes('rod'), 'what is asked for can be built'); assert(g.goals.hud().how.every((h) => h.count || /Workshop/.test(h.text)));
  make(g, 'rod'); go(g); assert.equal(g.goals.hud().id, 'fish'); make(g, 'scooter'); go(g); assert.equal(g.goals.hud().id, 'tow', 'a new scooter is tried out'); g.face._learnt = () => ({ scoot: 0.7 }); go(g); assert.equal(g.goals.hud().id, 'fish');
  g.bus.emit('scanned', {}); g.bus.emit('catch', {}); go(g); assert.equal(g.goals.hud().id, 'meal'); g.bus.emit('meal', { on: true, meal: { key: 'coffee' } }); go(g); assert.equal(g.goals.hud().id, 'meal', 'coffee is no meal'); g.bus.emit('meal', { on: true, meal: { key: 'x' } }); go(g); assert.equal(g.goals.hud().id, 'refine'); g.bus.emit('refined', {}); go(g); assert.equal(g.goals.hud().id, 'hold', 'the animal was scanned already');
  make(g, 'hold'); go(g); make(g, 'bike'); go(g); assert.equal(g.goals.hud().id, 'ride'); g.bus.emit('ride', { on: true }); go(g); assert.equal(g.goals.hud().id, 'moon'); g.worlds.a = { visits: 1, moonOf: 7, sun: START }; go(g); assert.equal(g.goals.hud().id, 'star'); g.mode = 'helm'; go(g); assert.equal(g.goals.hud().how[0].key, 'L'); g.flight.landed = false; go(g); assert.equal(g.goals.hud().how[0].key, 'M');
  g.sys = { p: 7 }; go(g); assert.equal(g.goals.hud().id, 'planet'); g.worlds.b = { visits: 1, sun: 7 }; go(g); assert.equal(g.goals.hud().id, 'drive'); make(g, 'drive'); go(g); assert.equal(g.goals.hud().id, 'scanner'); make(g, 'scanner'); go(g); assert.match(g.goals.hud().id, /^make-/, 'then whatever else can be built'); for (const id of g.work.C.ideas) if (!g.work.C.gear[id]?.parts?.length) make(g, id); go(g); while (g.goals.hud()) { make(g, g.goals.hud().id.slice(5)); go(g); }
  assert(!said.includes('animal') && said.includes('scan') && said.includes('planet')); const P = g.goals.page(); assert(P.list.every((q) => q.done) && P.more.every((q) => q.done)); const h = game(JSON.parse(JSON.stringify(g.known)), JSON.parse(JSON.stringify(g.work.C.save()))); go(h); assert.equal(h.goals.hud(), null, 'kept in the save');
}
{ // a journey begun before there were goals: nothing done is asked for again, and nothing is said about it
  const a = game(); make(a, 'cutter'); make(a, 'rod'); const g = game({}, a.work.C.save()), said = []; g.bus.on('goal', (d) => said.push(d)); go(g); assert.equal(g.goals.hud().id, 'metal'); assert.equal(said.length, 0);
}
{ // every tool among them can be made of what grows and lies under the first sun, in that order
  const from = (W, band0 = 1) => { let band = band0, it = []; for (let k = 0; k < 4; k++) { it = W.flatMap((w) => { const e = ecologyOf(w); return [...e.flora, ...e.minerals]; }).filter((s) => s.veil < 0 && !s.niche.under && s.role !== 'tuft' && bandOf(s) <= band).map((s) => ({ kind: kindOf(s), species: s.id, props: propsOf(s) })); band = Math.max(band, Math.min(4, Math.max(...it.map((x) => propsOf(x).hard)) - 1)); } return it; };
  const B = makeSystem(START).bodies.map((b) => b.world), home = from(B.filter((w) => w.kind === 'land')), all = from(B), can = (id, it) => PLANS[id].slots.every((q) => it.some((x) => fits(q, x))), moon = GOALS.findIndex((q) => q.id === 'moon'); assert(B.some((w) => w.moonOf), 'there is a moon'); assert(home.some((x) => x.kind === 'metal'));
  GOALS.forEach((q, i) => { if (q.plan) assert(can(q.plan, i < moon ? home : all), `${q.plan} can be built by then`); });
}
for (const q of GOALS) assert(!/[!–—]/.test(q.text) && q.text.split(' ').length <= 7); console.log('ok');
