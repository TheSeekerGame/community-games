import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/tuning.js';
import { createRun } from '../src/sim.js';
import { BIOMES } from '../src/stages.js';
import { makeFb, col } from '../src/render/fb.js';
import { drawWorld } from '../src/render/world.js';
import { drawCreature, drawCreatures, mothAt } from '../src/render/creatures.js';
import { loadArt } from '../tools/art.mjs';

const art = loadArt(), W = 180, H = 320;
// A run with nothing in it but the start rock and the seeker; the camera holds him at 192.
function scene() {
  const st = createRun(1);
  st.blocks.length = 1; st.motes = []; st.gates = []; st.powerups = []; st.enemies = []; st.hazards = [];
  st.gen.y = -Infinity;
  return st;
}
// One of a kind in the empty scene, 90 px above the seeker. Those that hang on a rock take the start rock.
function make(kind, st, y = -90) {
  const at = st.seeker.y + y, b = st.blocks[0], base = { id: 800, kind, y: at, phase: 0 };
  if (T.CREATURES[kind].fog) return { kind, x: 90, dir: 1, hit: false, at: 0.45 };      // out of the fog: 45 % through its turn
  if (kind === 'hawk') return { ...base, phase: 0.5, t0: -1, off: 0 };
  if (T.CREATURES[kind].cross) return { ...base, phase: 0.5 };
  if (kind === 'spider') return { ...base, block: b.id, ax: 60, ay: at - 40, len: 40, x: 60 };
  if (kind === 'newt') return { ...base, block: b.id, x: b.x, y: b.y, phase: 0.125 };
  if (kind === 'crab') return { ...base, side: 0, x: T.WALL };
  if (kind === 'owl') return { ...base, side: 0, x: T.WALL + T.CREATURES.owl.perch, t0: -1, seen: 0 };
  if (kind === 'void') return { ...base, x: 60, cx: 60, cy: at };
  if (kind === 'observer') return { ...base, side: 0, x: T.WALL + T.CREATURES.observer.off, phase: 0.6 };      // phase 0.6: its beam is on at clock 0
  if (kind === 'opi') return { ...base, side: 0, x: T.WALL };
  return { ...base, x: 60 };
}
// The pixels a creature changes in the picture of the empty scene, in both of its parts. What
// comes out of the fog hangs on the line of the flood, which then lies 70 px below the seeker.
const LINE = 70;
function changed(st, e) {
  const top = Math.round(st.seeker.y) - 192, plain = makeFb(W, H), fb = makeFb(W, H), out = [], fog = T.CREATURES[e.kind].fog, was = st.flood.y;
  if (fog) st.flood.y = st.seeker.y + LINE;
  drawWorld(plain, st, { y: top, set: true }, art, BIOMES[0]);
  drawCreatures(plain, st, top, art, 'glow');
  if (fog) st.lurk = { ...e, t0: st.clock - e.at * T.CREATURES[e.kind].beats * T.BEAT }; else st.enemies = [e];
  drawWorld(fb, st, { y: top, set: true }, art, BIOMES[0]);
  drawCreatures(fb, st, top, art, 'glow');
  st.enemies = []; st.lurk = null; st.flood.y = was;
  for (let i = 0; i < fb.px.length; i++) if (fb.px[i] !== plain.px[i]) out.push({ x: i % W, y: Math.floor(i / W), c: fb.px[i] });
  return out;
}
const reddish = (c) => { const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; return r - g > 90 && r - b > 90; };

test('every kind can be drawn in both parts, at any time of the world clock', () => {
  const st = scene(), fb = makeFb(W, H), top = Math.round(st.seeker.y) - 192;
  for (const kind of Object.keys(T.CREATURES)) {
    const e = make(kind, st);
    for (const clock of [-40, 0, 1, 37.5, 512, 9999, 123456]) {
      st.clock = clock;
      for (const pass of ['body', 'glow']) {
        if (!T.CREATURES[kind].fog) { drawCreature(fb, e, st, top, art, pass); continue; }
        for (const t0 of [0, clock - 30, clock - 400]) { st.lurk = { ...e, t0 }; drawCreatures(fb, st, top, art, pass); }      // before, in and after its turn
        st.lurk = null;
      }
    }
    st.clock = 0;
    assert.ok(changed(st, e).length >= 12, `${kind}: ${changed(st, e).length} pixels`);
  }
  drawCreature(fb, { id: 1, kind: 'unknown', y: 0 }, st, top, art, 'body');      // a kind it does not know is left out
});

test('the sign of danger: what costs a heart carries red embers, what costs none has no red at all', () => {
  const st = scene();
  for (const [kind, s] of Object.entries(T.CREATURES)) {
    let red = 0;
    for (const clock of [0, 20, 64, 200, 333]) { st.clock = clock; red += changed(st, make(kind, st)).filter((p) => reddish(p.c)).length; }
    if (s.hurts) assert.ok(red >= 5, `${kind} costs a heart: ${red} red pixels in five pictures`);
    else assert.equal(red, 0, `${kind} costs no heart`);
  }
});

test('the bat and the small ones of a swarm have eyes of red embers; every bat of a swarm is drawn where it hits', () => {
  const st = scene(), e = make('bat', st);
  assert.ok(changed(st, e).filter((p) => reddish(p.c)).length >= 2, 'the eyes of the bat glow red');
  const swarm = make('swarm', st), px = changed(st, swarm), top = Math.round(st.seeker.y) - 192;
  const eyes = px.filter((p) => reddish(p.c));
  assert.ok(eyes.length >= 5, `${eyes.length} red eyes`);
  const lo = T.WALL + T.ENEMY_MARGIN, mid = lo + (T.VIEW_W - 2 * lo) * 0.5;      // phase 0.5: in the middle, flying right
  for (const [ox, oy] of T.CREATURES.swarm.flock) assert.ok(px.some((p) => Math.hypot(p.x - (mid + ox), p.y - (swarm.y - top + oy)) <= 5), `a bat at ${ox}/${oy}`);
});

test('a moth stays in its circle and is never still; a wisp and a jelly are drawn where they are touched', () => {
  const st = scene(), moth = make('moth', st), roam = T.CREATURES.moth.roam, seen = new Set();
  for (let t = 0; t < 20; t += 0.05) {
    const [x, y] = mothAt(moth, t);
    assert.ok(Math.hypot(x - moth.x, y - moth.y) <= roam + 3.5, `at ${t.toFixed(2)} s it is ${Math.hypot(x - moth.x, y - moth.y).toFixed(1)} px from its place`);
    seen.add(`${Math.round(x)}/${Math.round(y)}`);
  }
  assert.ok(seen.size > 120, `${seen.size} places in 20 s`);
  const top = Math.round(st.seeker.y) - 192;
  for (const kind of ['wisp', 'jelly']) {
    const e = make(kind, st), px = changed(st, e), mx = px.reduce((a, p) => a + p.x, 0) / px.length;
    assert.ok(Math.abs(mx - e.x) <= 3, `${kind}: drawn around x ${mx.toFixed(1)}, it is at ${e.x}`);
    assert.ok(px.some((p) => Math.abs(p.x - e.x) <= 1 && Math.abs(p.y - (e.y - top)) <= 2), `${kind}: its middle`);
  }
});

test('those that answer to the seeker show it: an owl that is woken, a hawk that dives, a crab that snaps, a void eye that looks at him', () => {
  const st = scene(), top = Math.round(st.seeker.y) - 192;
  st.clock = 500;                                         // late enough for something to have begun before now
  const pixels = (e) => changed(st, e).length, red = (e) => changed(st, e).filter((p) => reddish(p.c)).length;
  const owl = make('owl', st);
  const asleep = red(owl);
  assert.ok(red({ ...owl, t0: st.clock - 10, tx: 160, ty: owl.y, dist: 140 }) > asleep + 10, 'its eyes flare while it warns');
  const flying = { ...owl, t0: st.clock - T.BEAT - 60, tx: 160, ty: owl.y + 40, dist: 150 };
  const px = changed(st, flying), mx = px.reduce((a, p) => a + p.x, 0) / px.length;
  assert.ok(mx > owl.x + 20, `gliding it is drawn on its way, around x ${mx.toFixed(0)}`);
  const wide = (list) => { const body = list.filter((p) => p.c === col('#46383F') || p.c === col('#2B2228')); return Math.max(...body.map((p) => p.x)) - Math.min(...body.map((p) => p.x)); };
  assert.ok(wide(px) > wide(changed(st, owl)) + 8, 'with its wings spread');
  const hawk = make('hawk', st), hover = changed(st, hawk);
  const faintRed = (c) => (c & 255) - ((c >> 8) & 255) > 40 && (c & 255) - ((c >> 16) & 255) > 40;      // its line is thin and comes and goes
  assert.ok(hover.filter((p) => p.y > hawk.y - top + 20 && faintRed(p.c)).length >= 10, 'a line of red hangs below it');
  const dive = changed(st, { ...hawk, t0: st.clock - T.BEAT - 8 });
  assert.ok(dive.every((p) => !(p.y > hawk.y - top + 8 * T.CREATURES.hawk.fall + 30 && faintRed(p.c))), 'diving it has no line');
  assert.ok(Math.min(...dive.map((p) => p.y)) > Math.min(...hover.map((p) => p.y)), 'and is drawn lower');
  const s = T.CREATURES.hawk, rising = changed(st, { ...hawk, t0: st.clock - T.BEAT - s.drop / s.fall - T.BEAT });
  assert.equal(rising.filter((p) => p.y > hawk.y - top + s.drop * 0.75 + 24 && faintRed(p.c)).length, 0, 'on its way back up it has no line either');
  const crab = make('crab', st);                          // phase 0: at clock 0 it snaps
  st.clock = 0; const snapping = changed(st, crab); st.clock = T.BEAT; const calm = changed(st, crab); st.clock = 500;
  assert.ok(Math.max(...snapping.map((p) => p.x)) >= Math.max(...calm.map((p) => p.x)), 'its claws reach out when it snaps');
  const claws = (list) => list.filter((p) => p.c === col('#C2CBD6')).map((p) => `${p.x}/${p.y}`).sort().join(' ');
  assert.notEqual(claws(snapping), claws(calm), 'its claws move');
  const eye = make('void', st);                           // the seeker is to its right
  const right = changed(st, eye).filter((p) => reddish(p.c)), was = st.seeker.x;
  st.seeker.x = 20; const left = changed(st, eye).filter((p) => reddish(p.c)); st.seeker.x = was;
  const mid = (list) => list.reduce((a, p) => a + p.x, 0) / list.length;
  assert.ok(mid(right) > eye.x && mid(left) < eye.x, 'its eye turns to where he is');
  assert.ok(pixels(eye) > 300, 'and its light makes it seen');
});

test('a frost wyrm is drawn link by link and never over the walls; its breath lies on a rock as rime with a rim that shrinks', () => {
  const st = scene(), top = Math.round(st.seeker.y) - 192, s = T.CREATURES.wyrm, e = make('wyrm', st), oneWay = (T.VIEW_W + 2 * s.reach) / s.speed;
  e.phase = 0;
  for (const clock of [0, 60, oneWay / 2, oneWay - 40, oneWay + 40]) {
    st.clock = clock;
    const px = changed(st, e);
    for (const p of px) assert.ok(p.x >= T.WALL && p.x < T.VIEW_W - T.WALL, `at clock ${clock} it is drawn over a wall at ${p.x}/${p.y}`);
    if (clock === oneWay / 2) assert.ok(Math.max(...px.map((p) => p.x)) - Math.min(...px.map((p) => p.x)) > 55, 'in the shaft its whole length shows');
  }
  st.clock = 100;
  const b = st.blocks[0], plain = makeFb(W, H), rimed = makeFb(W, H), late = makeFb(W, H), cam = { y: top, set: true };
  drawWorld(plain, st, cam, art, BIOMES[2]); drawCreatures(plain, st, top, art, 'glow');
  b.iced = st.clock + s.frost * T.BEAT;
  drawWorld(rimed, st, cam, art, BIOMES[2]); drawCreatures(rimed, st, top, art, 'glow');
  b.iced = st.clock + 0.25 * s.frost * T.BEAT;
  drawWorld(late, st, cam, art, BIOMES[2]); drawCreatures(late, st, top, art, 'glow');
  const diff = (a, c) => a.px.reduce((n, v, i) => n + (v !== c.px[i]), 0), FROST = col('#D6EDF5'), rim = (fb) => fb.px.reduce((n, v) => n + (v === FROST), 0);
  assert.ok(diff(plain, rimed) > 400, 'rime lies over the whole rock');
  assert.ok(rim(rimed) > rim(late) * 2 && rim(late) > 5, `its rim shrinks as it thaws: ${rim(rimed)} and ${rim(late)} pixels`);
  b.iced = st.clock - 1;
  drawWorld(late, st, cam, art, BIOMES[2]); drawCreatures(late, st, top, art, 'glow');
  assert.equal(diff(plain, late), 0, 'thawed, it is the rock it was');
});

test('an observer shows its beam only when it is on, from its eye to the other wall; an opi bows down when it breathes in', () => {
  const st = scene(), top = Math.round(st.seeker.y) - 192, s = T.CREATURES.observer, e = make('observer', st), turn = s.beats * T.BEAT;
  const beamRow = (px) => px.filter((p) => p.y === e.y - top + 1 && reddish(p.c));      // the red edge of its beam, a row below its pale middle
  e.phase = 0;
  st.clock = 10; assert.equal(beamRow(changed(st, e)).length, 0, 'dark');
  st.clock = (s.dark + s.warn) * T.BEAT + 20;
  const on = beamRow(changed(st, e));
  assert.ok(on.length > 100 && Math.max(...on.map((p) => p.x)) >= T.VIEW_W - T.WALL - 3, `the beam reaches the other wall: ${on.length} pixels`);
  assert.ok(on.every((p) => p.x > e.x), 'and goes away from its own wall');
  const flipped = { ...e, side: 1, x: T.VIEW_W - T.WALL - s.off };
  assert.ok(beamRow(changed(st, flipped)).every((p) => p.x < flipped.x));
  st.clock = turn + 10; assert.equal(beamRow(changed(st, e)).length, 0);
  const opi = make('opi', st), o = T.CREATURES.opi, lowest = (clock) => { st.clock = clock; return Math.max(...changed(st, opi).filter((p) => p.x < 60).map((p) => p.y)); };
  opi.phase = 0;
  const resting = lowest(20), bowed = lowest(0.5 * o.beats * T.BEAT + 200);
  assert.ok(bowed > resting + 8, `breathing in it reaches ${bowed - resting} px further down`);
  const body = (clock) => { st.clock = clock; const fb = makeFb(W, H); drawCreature(fb, opi, st, top, art, 'body'); let low = 0; fb.px.forEach((v, i) => { if (v) low = Math.max(low, Math.floor(i / W)); }); return low; };
  assert.ok(body(0.5 * o.beats * T.BEAT + 200) > body(20) + 8, 'its body bows, not only the air before its mouth');
  st.clock = 20; assert.ok(changed(st, opi).every((p) => p.x >= T.WALL), 'it grows out of its wall, not into it');
});

test('out of the fog: a squid hangs above the line, a tentacle stands on it, an eel arcs over it; the fog smokes and has eyes', () => {
  const st = scene(), top = Math.round(st.seeker.y) - 192, line = 192 + LINE, C = T.CREATURES;
  const at = (kind, u, o = {}) => changed(st, { kind, x: 90, dir: 1, hit: false, at: u, ...o });
  const span = (px) => [Math.min(...px.map((p) => p.y)), Math.max(...px.map((p) => p.y)), Math.min(...px.map((p) => p.x)), Math.max(...px.map((p) => p.x))];
  // the squid: low while it lurks, at its height in the air, with its red mark
  const lurking = at('squid', 0.05), high = at('squid', 0.4);
  assert.ok(span(lurking)[0] > line - 16, `lurking it is at the line: ${span(lurking)[0]}`);
  assert.ok(span(high)[0] < line - C.squid.high && span(high)[0] > line - C.squid.high - 24, `in the air it is ${line - span(high)[0]} px above the line`);
  assert.ok(high.some((p) => reddish(p.c)) && high.every((p) => Math.abs(p.x - 90) <= 14));
  // the tentacle: nothing before it rises, then from the line up to its height, red along one side
  assert.equal(at('tentacle', 0).length, 0);
  const tent = at('tentacle', 0.5), [ty0, ty1] = span(tent);
  assert.ok(ty0 < line - 30 && ty0 > line - C.tentacle.high - 12 && ty1 >= line - 8, `it stands from ${line - ty1} to ${line - ty0} px above the line`);
  assert.ok(tent.filter((p) => reddish(p.c)).length >= 4, 'red marks run up it');
  assert.ok(at('tentacle', 0.03).length < tent.length / 2, 'rising it is shorter');
  // the eel: its head first on the near side, all of it at the top of its arc, turned the way it leaps
  const eel = at('eel', 0.5), [ey0, , ex0, ex1] = span(eel);
  assert.ok(ey0 <= line - C.eel.high + 2 && ey0 > line - C.eel.high - 12, `its arc is ${line - ey0} px high`);
  assert.ok(ex0 >= 90 - C.eel.span / 2 - 8 && ex1 <= 90 + C.eel.span / 2 + 8);
  assert.ok(eel.length > 300, `its body is a chain of links: ${eel.length} pixels`);
  const early = at('eel', 0.08), back = at('eel', 0.08, { dir: -1 });
  assert.ok(span(early)[3] < 90 && span(back)[2] > 90, 'it comes from the left, or from the right');
  assert.ok(early.length < eel.length);
  // the fog itself: with its line in the picture it smokes above it and red eyes open in it; out of the picture there is nothing
  const eyes = (gap) => {
    let n = 0;
    for (const clock of [0, 150, 300, 450, 600, 750]) {
      st.clock = clock; st.flood.y = st.seeker.y + gap;
      const a = makeFb(W, H), b = makeFb(W, H);
      drawWorld(a, st, { y: top, set: true }, art, BIOMES[0]); drawWorld(b, st, { y: top, set: true }, art, BIOMES[0]);
      drawCreatures(b, st, top, art, 'glow');
      for (let i = 0; i < a.px.length; i++) if (a.px[i] !== b.px[i]) { assert.ok(Math.floor(i / W) >= 192 + gap + 3, 'its eyes are in the fog, below its line'); if (reddish(b.px[i])) n++; }
    }
    return n;
  };
  assert.ok(eyes(LINE) >= 6, 'eyes of red embers');
  assert.equal(eyes(400), 0);
  st.clock = 0;
});
