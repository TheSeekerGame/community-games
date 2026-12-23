// One key for going faster: Space held runs and hurries the ship, tapped it jumps; the ship slows by herself when it is let go.
// And the sign of what can be made says only what one can make now, or what one chose.
import assert from 'node:assert/strict';
const on = {}; let now = 0; globalThis.addEventListener = (t, f) => { (on[t] ||= []).push(f); }; globalThis.document = { addEventListener() {}, pointerLockElement: null, hasFocus: () => true };
Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true }); Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
const { Input } = await import('../src/core/input.js'), { Flight } = await import('../src/game/flight.js'), { Craft } = await import('../src/craft/bench.js');
const I = new Input({ addEventListener() {} }), ev = (t, code) => on[t].forEach((f) => f({ code, preventDefault() {} })), down = (c) => ev('keydown', c), up = (c) => ev('keyup', c); I.wantLock = false;
const frames = (ms, f) => { for (let t = 0; t < ms; t += 16) { I.begin(0.016); f?.(); I.end(); now += 16; } }, seen = (ms) => { let jump = 0, run = 0; frames(ms, () => { jump += I.hit('jump'); run += I.held('run'); }); return { jump, run }; };
I.space = 'walk'; seen(50); down('Space'); let r = seen(100); assert.equal(r.jump, 1, 'standing: a jump at once'); up('Space'); seen(500);
down('KeyW'); seen(50); down('Space'); r = seen(100); assert.deepEqual(r, { jump: 0, run: 0 }, 'walking: it waits to see whether it is a tap'); up('Space'); r = seen(100); assert.deepEqual(r, { jump: 1, run: 0 }, 'a tap jumps'); seen(500);
down('Space'); r = seen(1000); assert.ok(r.run > 45 && r.jump === 0, 'held, one runs'); up('Space'); r = seen(100); assert.ok(r.run > 4, 'and a moment longer'); down('Space'); seen(60); up('Space'); r = seen(60); assert.ok(r.jump === 1 && r.run > 1, 'a running jump'); seen(600); assert.equal(seen(50).run, 0, 'then one walks');
down('ShiftLeft'); assert.ok(seen(50).run, 'Shift still runs'); down('Space'); seen(300); up('Space'); seen(600); assert.ok(seen(50).run, 'and Space does not take it away'); up('ShiftLeft'); up('KeyW'); seen(50); assert.equal(seen(50).run, 0);
down('KeyW'); down('Space'); now += 5; dispatchBlur(); assert.deepEqual(seen(300), { jump: 0, run: 0 }, 'a window left behind holds no key'); function dispatchBlur() { on.blur.forEach((f) => f()); }
// the ship, far from everything (there she gathers speed slowly, by the same amount every second) and near the ground
for (const near of [1e7, 300]) {
  const f = new Flight(); f.pos = [near, 0, 0]; const fly = (s) => { for (let t = 0; t < s; t += 1 / 60) { I.begin(1 / 60); f.update(1 / 60, I, { terra: null, near, air: 0, piloted: true }); I.end(); now += 1000 / 60; } return f.speed; }; I.space = 'fast';
  const still = fly(1); down('KeyW'); const w = fly(4); down('Space'); const fast = fly(5); up('Space'); const back = fly(4); up('KeyW'); const stop = fly(3); down('Space'); const alone = fly(5); up('Space'); const end = fly(3.5);
  assert.ok(still === 0 && w > 1 && fast > w * (near > 1e6 ? 2 : 3) && Math.abs(back - w) < w * 0.1 && stop < w * 0.02 && alone > w * (near > 1e6 ? 1.3 : 3) && end < w * 0.02, `${near}: ${[still, w, fast, back, stop, alone, end].map((x) => x.toFixed(1))}`); console.log(near, 'calm', w.toFixed(0), 'Space', fast.toFixed(0), 'let go', stop.toFixed(2));
}
// the sign
const mat = (seed, kind, props, count) => ({ kind, seed, species: seed, count, props: { hard: 0, light: 0, springy: 0, live: 0, clear: 0, ...props }, tint: [0.5, 0.5, 0.5] });
const C = new Craft(), bag = [mat(1, 'wood', { springy: 3 }, 2)]; C.meet(bag[0]); assert.ok(C.ideas.includes('rod')); assert.equal(C.sign(bag), null, 'nothing to make yet, nothing chosen: no sign');
C.left(bag, 'cutter'); assert.equal(C.sign(bag).plan, 'cutter', 'the one chosen'); bag[0].count = 9; assert.equal(new Craft(C.save()).sign([]).plan, 'cutter', 'kept'); bag.push(mat(2, 'stone', { hard: 3 }, 9)); const s = C.sign(bag); assert.ok(s.plan === 'cutter' && s.ready, 'and it says when it is ready');
C.make('cutter', Object.fromEntries(s.slots.map((q) => [q.slot, q.best])), bag); assert.equal(C.goal, null, 'made: done with'); console.log('ok');
