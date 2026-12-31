// node dev/climate.test.mjs: every dangerous storm is announced two minutes before; 150 seconds in the open empty the shield, with a dome half way they do not; weather never takes
// health below a quarter; shelter, hills, plating and potions do what they say; a world without a type has exactly the weather it had
import assert from 'node:assert/strict';
import * as N from '../src/core/numbers.js';
import { makeWorld } from '../src/universe/world.js';
import { Bus } from '../src/core/bus.js';
import { Conditions } from '../src/game/conditions.js';
import { Climate, stormAt, trialAt, DANGERS, WARN, FULL, FILL, GENTLE, RISE, FADE, span } from '../src/game/climate.js';
N.build(); const home = makeWorld(5999, N.sunOf(5999)), typed = (type, seed) => ({ ...home, seed, type }), near = (a, b, d, t) => assert(Math.abs(a - b) <= d, `${t}: ${a}, not ${b}`);

// ---- the clock of storms
for (const type in DANGERS) {
  const R = DANGERS[type], o = {}; let count = 0, shortest = 1e9, longest = 0, gaps = [1e9, 0];
  for (let s = 0; s < 60; s++) {
    const w = typed(type, 1000 + s * 7919); let on = false, begun = null, was = Infinity, said = false, at = 1.7e9 + s * 5e6, told = 0;
    for (let t = at; t < at + 9000; t++) {
      stormAt(w, t, o); assert(o.harsh >= 0 && o.harsh <= 1); assert.equal(o.kind, R.kind); assert(o.harsh === 0 || o.next === 0);
      if (o.next > 0) { if (was !== Infinity && was > 0) near(was - o.next, 1, 1e-3, 'the countdown'); if (o.next <= WARN && !said) { said = true; told = t; } }
      const now = o.harsh > 0; if (now && !on) { if (begun !== null) { const g = t - begun; gaps = [Math.min(gaps[0], g), Math.max(gaps[1], g)]; } if (t - at > WARN) assert(said && t - told >= 120, `announced ${t - told} s before`); begun = t; said = false; count++; } if (!now && on && begun > at + 1) { shortest = Math.min(shortest, t - begun); longest = Math.max(longest, t - begun); } on = now; was = o.next;
    }
  }
  console.log(type.padEnd(11), count, 'storms, each', shortest, 'to', longest, 's, begin every', gaps[0], 'to', gaps[1], 's'); assert(shortest >= R.last[0] - 3 && longest <= R.last[1] + 1); assert(gaps[0] >= R.each[0] - 2 && gaps[1] <= R.each[1] + 2); assert(gaps[1] - gaps[0] > 200);
}
{ const w = typed('blackwell', 77), a = stormAt(w, 1.7e9 + 333), b = stormAt({ ...w }, 1.7e9 + 333); assert.deepEqual(a, b, 'the same for everybody'); for (const x of [home, null, typed('tally', 5), { ...typed('blackwell', 5), air: { ...home.air, density: 0 } }]) { const q = stormAt(x, 1.7e9); assert.equal(q.harsh, 0); assert.equal(q.next, Infinity); assert.equal(q.kind, null); } }
assert.deepEqual([span(125), span(119), span(60), span(33), span(4)], ['2 minutes', '2 minutes', 'a minute', '30 seconds', '10 seconds']);

// ---- the weather. A world without a type keeps what it had, to the last number: mild or not
const at = (C, t) => { C.now = () => t; }, UP = [0, 1, 0], SUN = [0.3, 0.9, 0.2];
{ const a = new Conditions(), b = new Conditions(); b._harsh = () => {}; for (let i = 0; i < 4000; i++) { const w = i < 2000 ? home : makeWorld(1000, N.sunOf(1000)); for (const c of [a, b]) { at(c, 1.7e9 + i * 3); c.mild = i % 1000 > 500 ? 1 : 0; c.update(w, UP, SUN, true, 0.05); } const x = { ...a.weather }, y = { ...b.weather }; assert.deepEqual(x, y); assert.equal(x.harsh, 0); assert.equal(x.next, Infinity); assert.equal(x.veil + x.lull + x.roar + x.turn, 0); assert.equal(x.haze, 1); } }
for (const type in DANGERS) {
  const C = new Conditions(), w = typed(type, 4242), R = DANGERS[type]; let t0 = 1.7e9; while (!(stormAt(w, t0).next > 200)) t0 += 10; t0 += stormAt(w, t0).next; const see = (t) => { at(C, t0 + t); C.update(w, UP, SUN, true, 0.05); return C.weather; };
  assert(see(-125).ahead.tall > 0.9 && C.weather.ahead.wall > 2000, 'its wall is seen when it is announced'); assert(see(-60).ahead.wall < C.weather.ahead.wall + 1); let q = see(-12); assert(q.roar > 0.6 && q.lull < 0.01 && q.wind > 0.4); q = see(-3); assert(q.lull > 0.9 && q.wind < 0.1 && q.rain < 0.05 && q.harsh === 0, 'all is still before it is here'); q = see(20); assert(q.harsh === 1 && q.veil > 0.99 && q.wind > 0.9 && q.falls === R.falls && q.sky === R.falls); let m = 1e9; for (let t = 10; t < 90; t += 1) m = Math.min(m, see(t).sight); near(m, R.sight, 4, 'sight');
  C.mild = 1; assert.equal(see(20).harsh, 1, 'it does not wait for a quiet morning'); let last = null; for (let t = -230; t < 260; t += 0.1) { const v = see(t); if (last) for (const k of ['veil', 'haze', 'turn', 'harsh']) assert(Math.abs(v[k] - last[k]) < (k === 'haze' ? 0.6 : 0.08), `${k} jumps at ${t}`); last = { ...v }; }
  C.trial('underglass', -30); at(C, C.tried.at + 30); C.update(home, UP, SUN, true, 0.05); assert.equal(C.weather.harsh, 1); C.trial(null); C.update(home, UP, SUN, true, 0.05); assert.equal(C.weather.harsh, 0);
}

// ---- the shield
const game = (type = 'blackwell', o = {}) => {
  const bus = new Bus(), said = [], g = { bus, said, started: true, mode: 'foot', known: { storm: 1 }, housed: false, roofed: false, flight: { landed: true, h: 0 }, walker: { inside: false, pos: [0, 5000, 0] }, env: { windVec: { x: 1, y: 0, z: 0 } }, work: { C: { stat: (a, b, no) => (a === 'plating' && b === 'guard' ? o.guard || 0 : no) } }, potions: { on: [] }, fight: { you: { hp: 100, max: 100, since: 99 } }, place: { terra: { alt: (d) => (o.hill ? o.hill(d) : 0) }, parts: {} }, sky: { weather: { harsh: 0, next: Infinity }, row: type ? DANGERS[type] : null }, ...o.g }; bus.on('notice', (d) => said.push(d.text)); bus.on('storm', (d) => said.push(d.on ? 'on' : 'off')); g.climate = new Climate(g); return g;
};
const run = (g, secs, harsh, f = null, dt = 0.05) => { for (let t = 0; t < secs - 1e-6; t += dt) { g.sky.weather.harsh = harsh; g.sky.weather.next = harsh ? 0 : 500; f?.(t); g.climate.update(dt); } return g.climate.shield; };
{ const g = game(); near(run(g, FULL / 2, 1), 50, 0.2, 'half the time'); near(run(g, FULL / 2, 1), 0, 0.2, 'an open walk of 150 s'); assert.equal(g.fight.you.hp, 100); run(g, 20, 1); near(g.fight.you.hp, 80, 0.4, 'a hundredth a second'); assert(g.fight.you.since <= 1, 'nothing heals meanwhile'); run(g, 600, 1); assert.equal(g.fight.you.hp, 25); g.fight.you.hp = 12; run(g, 60, 1); assert.equal(g.fight.you.hp, 12, 'and it neither takes nor gives below'); assert.equal(run(g, FILL + 0.1, 0), 100); }
{ const g = game(); let least = 100; run(g, FULL, 1, (t) => { g.housed = t > 70 && t < 80; least = Math.min(least, g.climate.shield); }); assert(least > 50 && g.climate.shield > 50, 'with a dome half way'); assert.equal(g.fight.you.hp, 100); }
// a whole storm, the longest, as the clock gives it
{ const g = game(), o = {}, C = g.climate; let low = 100; for (let t = -130; t < 200; t += 0.05) { trialAt('blackwell', 0, t, o); g.sky.weather.harsh = o.harsh; g.sky.weather.next = o.next; C.update(0.05); low = Math.min(low, C.shield); } assert(low < 1, `it is as good as gone: ${low}`); near(g.fight.you.hp, 79, 2, "the longest storm there is, stood through in the open"); assert.deepEqual(g.said, ['Sandstorm in 2 minutes', 'on', 'off'], 'one line, once'); assert.equal(C.sign, null); assert.equal(C.shield, 100); }
// what keeps it out
for (const [name, set] of [['aboard', (g) => { g.walker.inside = true; }], ['at the helm', (g) => { g.mode = 'helm'; }], ['housed', (g) => { g.housed = true; }], ['cave', (g) => { g.place.parts.caves = { shelter: () => 1 }; }], ['cave without shelter()', (g) => { g.place.parts.caves = { inside: true, depth: 12 }; }]]) { const g = game(); g.climate.shield = 20; set(g); assert.equal(run(g, 8, 1), 100, name); }
{ const g = game(); g.place.parts.caves = { shelter: () => 0.5 }; near(run(g, FULL, 1), 50, 0.3, 'half way in'); }
{ const g = game('blackwell', { hill: (d) => (d[0] < -0.0015 ? 9 : 0) }); near(run(g, FULL, 1), 100 - 100 / 3, 0.4, 'behind a hill'); g.env.windVec.x = -1; run(g, 1, 1); assert.equal(g.climate.lee, false, 'on its other side'); }
{ const g = game('blackwell', { guard: 0.4 }); near(run(g, FULL, 1), 40, 0.3, 'plating'); const h = game('blackwell', { guard: 0.95 }); near(run(h, FULL, 1), 60, 0.3, 'plating, at most'); }
{ const g = game(); g.potions.on.push({ id: 'skin' }); near(run(g, FULL, 1), 50, 0.3, 'stone skin'); g.bus.emit('potion', { potion: { id: 'fire' }, on: true }); assert(g.climate.shield < 51); g.bus.emit('potion', { potion: { id: 'ice' }, on: true }); assert.equal(g.climate.shield, 100, 'ice in the heat'); const h = game('underglass'); run(h, 60, 1); h.bus.emit('potion', { potion: { id: 'fire' }, on: true }); assert.equal(h.climate.shield, 100, 'fire in the cold'); }
// the first landing: it looks as bad as it is, and does nothing for six minutes. Whoever has stood in one is not spared
{ const g = game('blackwell', { g: { known: {} } }); assert.equal(run(g, GENTLE - 1, 1), 100); assert(run(g, 30, 1) < 85); assert.equal(g.known.storm, undefined); run(g, 1, 0); assert.equal(g.known.storm, 1); assert(g.said[0].startsWith('Sandstorm. The ship')); const h = game('blackwell', { g: { known: {} } }); run(h, 60, 1); run(h, 10, 0); assert(run(h, 60, 1) < 61, 'the second time it counts'); }
// a cave's own harm, on a world without any weather too, and never below a quarter
{ const g = game(null); g.place.parts.caves = { shelter: () => 1, feel: () => ({ harm: 5 }) }; near(run(g, 30, 0), 0, 0.4, 'cold water'); run(g, 400, 0); assert.equal(g.fight.you.hp, 25); assert.equal(g.climate.sign, null); }
// what is shown: nothing while it is whole
{ const g = game(), s = {}; g.climate.hud(s); assert.equal(s.shield, null); run(g, 10, 1); g.climate.hud(s); assert(s.shield.k < 0.95 && s.shield.down && !s.shield.empty); assert(g.climate.slow < 0.7); }
{ const g = game(null, { g: { place: null } }); run(g, 5, 0); assert.deepEqual(g.said, []); } void RISE; void FADE;
console.log('ok');
