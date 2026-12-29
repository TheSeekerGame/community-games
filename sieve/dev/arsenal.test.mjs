// The arsenal without a browser: what the page says of a shot, and what may be done to one (src/ui/arsenal.js, src/ui/fight.js, set mod join scrap of src/game/fight.js).
//   node dev/arsenal.test.mjs
import { readFileSync } from 'node:fs';
import { Fight } from '../src/game/fight.js';
import { BASES, TRAITS, ELEMENTS, makeShot, keyOf, ready, stats, words, costOf, canFuse, fuse, modOf } from '../src/fight/shots.js';
import { HIDES, blendOf } from '../src/fight/hides.js';
import { versus, toneOf, moreOf, modded, numbers, EMPTY } from '../src/ui/arsenal.js';
import { styleOf, sideOf, edge } from '../src/ui/fight.js';
import { shotPix, drawHide, drawElement, digitPix, STYLES, HIDE_INK } from '../src/ui/arms-signs.js';
import { Pix } from '../src/ui/pix.js';
import { sum } from '../src/craft/potion.js';
import { HINT } from '../src/ui/words.js';
import { CONTROLS, THUMBS, HOT } from '../src/ui/keys.js';
import { BEASTLY, beastItem } from '../src/beasts/matter.js';
import { UNSAID, SPOKEN } from '../src/crew/voice.js';

let bad = 0, n = 0; const A = (ok, what) => { n++; if (!ok) { bad++; console.error('no:', what); } }, near = (a, b) => Math.abs(a - b) < 1e-6;
// only what those four ask of a game
const make = () => { const said = [], F = Object.create(Fight.prototype); Object.assign(F, { shots: [], slots: [null, null], kitted: 1, g: { potions: { E: sum([]) }, satchel: [], saved: 0, save() { this.saved++; }, work: { changed: false }, face: { contents() {} }, bus: { emit: (t, d) => said.push([t, d?.kind]) } } }); return [F, F.g, said]; };

{ // carried
  const [F, g, said] = make(), a = makeShot('quill'), b = makeShot('orb', { element: 'ice' }), c = makeShot('disc'); for (const s of [a, b, c]) F.take(s); A(F.shotAt(0) === a && F.shotAt(1) === b, 'the first two go into the slots by themselves'); said.length = 0;
  A(F.set(0, c) && F.shotAt(0) === c && F.shotAt(1) === b, 'another one into the first slot'); A(F.kitted === null && g.saved === 1 && said.at(-1).join() === 'fight-kit,set', 'made ready anew, kept, said'); A(!F.set(0, c) && g.saved === 1, 'the same again changes nothing');
  A(F.set(0, b) && F.shotAt(0) === b && F.shotAt(1) === c, 'what is carried in the other slot changes places'); A(F.set(1, null) && F.shotAt(1) === null, 'a slot can be emptied'); A(!F.set(2, a) && !F.set(0, makeShot('mine')), 'no third slot, and nothing one does not have');
}
{ // a material into a socket
  const [F, g, said] = make(), a = makeShot('quill', { element: 'fire' }), it = beastItem('plated', false, 2); F.take(a); g.satchel.push(it); const was = stats(ready(a, {})).damage, told = numbers(a, modded(a, 1, it))[0];
  A(told.was === `${was}` && +told.now > was && told.good, 'it says what would change'); A(a.mods.every((m) => !m), 'saying it changes nothing'); A(F.mod(a, 1, it) && a.mods[1].kind === 'hard' && it.count === 1, 'one piece goes in'); A(`${stats(ready(a, {})).damage}` === told.now, 'and it is what was said'); A(F.shotAt(0) === a && said.at(-1)[1] === 'mod' && g.work.changed, 'it is still carried');
  A(F.mod(a, 2, it) && !g.satchel.length, 'the last piece leaves the satchel'); A(!F.mod(a, 0, it) && !a.mods[0], 'nothing without a material'); const w = { kind: 'water', seed: 1, props: { hard: 0, light: 0, springy: 0, live: 0, clear: 0 } }; g.satchel.push(w); A(!modOf(w) && !F.mod(a, 0, w) && g.satchel.length === 1, 'what does nothing to a shot is not taken'); g.satchel.push(beastItem('dark')); A(!F.mod(a, 3, g.satchel[1]) && !F.mod(makeShot('orb'), 0, g.satchel[1]) && g.satchel.length === 2, 'three sockets, on a shot one has');
  g.satchel.push(beastItem('crystal', true, 1)); A(F.mod(a, 1, g.satchel[2]) && a.mods[1].kind === 'clear' && a.mods[2].kind === 'hard', 'another one takes its place');
}
{ // two into one
  const [F, g, said] = make(), a = makeShot('quill', { element: 'fire' }), b = makeShot('orb', { element: 'ice' }), c = makeShot('moons'); for (const s of [a, b, c]) F.take(s); a.n = 3; A(!F.join(a, a) && !F.join(a, c) && !F.join(a, makeShot('disc')), 'not with itself, not with moons, not with what one does not have'); A(F.shots.length === 3 && !g.saved, 'and then nothing is lost');
  A(F.join(a, b) && F.shots.length === 2 && !F.shots.includes(a) && !F.shots.includes(b), 'both are used up'); const f = F.shots.at(-1); A(f.child?.base === 'orb' && f.n === 1 && F.shotAt(0) === f && F.shotAt(1) === null, 'it takes the place of the one that was carried'); A(said.at(-1)[1] === 'join' && !!F.kit(0).child, 'and can be fired'); A(!F.join(f, c) && !canFuse(f, makeShot('disc')), 'only once');
  const a2 = makeShot('quill', { element: 'fire' }), b2 = makeShot('orb', { element: 'ice' }); F.take(a2); F.take(b2); A(F.join(a2, b2) && F.shots.filter((s) => keyOf(s) === keyOf(f)).length === 1 && f.level === 2, 'the same pair again gains a level'); f.level = 12; const a3 = makeShot('quill', { element: 'fire' }), b3 = makeShot('orb', { element: 'ice' }); F.take(a3); F.take(b3); A(!F.join(a3, b3) && F.shots.includes(a3), 'at the highest level nothing is used up for nothing');
  A(new Set(F.shots.map(keyOf)).size === F.shots.length, 'no two under one key'); A(F.scrap(f) && !F.shots.includes(f) && F.shotAt(0) === null && !F.scrap(f), 'dropped, also out of its slot');
}
{ // taken out by will, changed, put away; forms on their keys
  const [F, g, said] = make(); Object.assign(F, { forms: [], laid: [], drawn: false, armed: false, worn: null, held: null, place: {}, lostT: 0 }); g.mode = 'foot'; g.walker = { pos: [0, 0, 0], mode: 'foot' }; const own = { blade: 1, maul: 1 }; g.work.C = { has: (k) => !!own[k], gear: {}, stat: () => 1 }; F.blade = function () { const L = this.weapons; return { id: L.includes(this.held) ? this.held : L.at(-1) || 'cutter' }; };
  A(F.draw(0) && F.drawn && F.blade().id === 'blade' && F.ready && said.at(-1)[0] === 'fight-drawn', 'one is out, with nobody near'); A(F.draw(1) && F.drawn && F.blade().id === 'maul', 'another key, another weapon'); A(F.draw(1) && !F.drawn && !F.ready && said.at(-1)[0] === 'fight-away', 'the same key puts it away'); A(!F.draw(2), 'no third one'); F.next(1); A(F.drawn && F.blade().id === 'blade', 'the next one'); g.walker.inside = true; A(!F.ready && !F.draw(0), 'not aboard'); g.walker.inside = false; own.blade = own.maul = 0; F.drawn = false; A(F.racks.join() === 'cutter' && F.draw(0) && F.drawn, 'with nothing made it is the cutter');
  const f = [1, 2, 3, 4].map((seed) => ({ spec: { seed } })); F.forms = f; F.laid = [1, 2, 3]; A(F.formAt(1) === 1 && F.lay(1, f[3]) && F.laid.join() === '1,4,3', 'a form onto a key'); A(F.lay(0, f[3]) && F.laid.join() === '4,1,3' && !F.lay(0, f[3]) && !F.lay(3, f[0]), 'two change places'); F.forms = f.slice(1); A(F.formAt(1) === -1, 'one that is gone lies nowhere');
}
{ // levels
  const [F, , said] = make(), a = makeShot('disc'); F.take(a); A(moreOf(a) === 'Level 1. 2 more of the same for level 2', moreOf(a)); F.take(makeShot('disc')); A(moreOf(a).includes('1 more'), moreOf(a)); F.take(makeShot('disc')); A(a.level === 2 && moreOf(a).startsWith('Level 2. 3 more'), moreOf(a)); A(said.map((x) => x[0]).join() === 'fight-shot,fight-shot-again,fight-shot-level', 'each is said'); A(moreOf({ ...a, level: 12 }) === 'Level 12, the highest' && costOf({ level: 12 }) === Infinity, 'the end of it');
}
{ // what beats what
  for (const [id, h] of Object.entries(HIDES)) { const V = versus(blendOf([[h.weak, 1]])), T = versus(blendOf([[h.tough, 1]])); A(near(V.find((x) => x.hide === id).k, 2) && toneOf(2) === 'good', `${id} is weak to ${h.weak}`); A(near(T.find((x) => x.hide === id).k, 0.5) && toneOf(0.5) === 'poor', `${id} is tough to ${h.tough}`); A(V.filter((x) => toneOf(x.k) === 'good').length === 1, 'one thing is good against one'); }
  const V = versus(blendOf([['hard', 1]]), 'fire'); A(V.length === 7 && V[5].element === 'ice' && toneOf(V[5].k) === 'good' && V[6].element === 'fire' && toneOf(V[6].k) === 'poor', 'fire against ice, and against fire'); for (const h in BEASTLY) A(Object.keys(HIDES).some((x) => HIDES[x].weak === BEASTLY[h].prop), `what falls from ${h} is good against something`);
}
{ // words: plain, short, no dashes and no exclamation marks
  const L = [...Object.values(EMPTY), ...Object.entries(HINT).filter(([k]) => k.startsWith('fight-')).map((x) => x[1])]; for (const k in BASES) for (const e in ELEMENTS) for (const t in TRAITS) L.push(...words(makeShot(k, { element: e, traits: [t] })).map((x) => x.t)); for (const l of new Set(L)) A(l && !/[!\u2013\u2014]| - |undefined|NaN/.test(l), `words: ${l}`);
  for (const [k, l] of Object.entries(HINT)) if (k.startsWith('fight-')) A(l.split(' ').length <= 12, `${l.split(' ').length} words: ${l}`); const ids = [...readFileSync(new URL('../src/game/face.js', import.meta.url), 'utf8').matchAll(/hint\('(fight-[a-z]+)'\)/g)].map((m) => m[1]); A(ids.length >= 6, 'hints are asked for'); for (const id of ids) A(HINT[id] || ['keys', 'pad', 'touch'].every((d) => HINT[`${id}.${d}`]), `no words for ${id}`);
  A(HOT.KeyK === 'arsenal' && CONTROLS.flatMap((g) => g[1]).some((r) => r[0].includes('K') && r[1] === 'weapons'), 'K is told'); A(CONTROLS[0][1].some((r) => /fight/.test(r[1])) && THUMBS[0][1].some((r) => /fight/.test(r[1])), 'fighting is told');
}
{ // pictures: every kind of shot, body and element has one of its own
  const see = (P) => P.d.join(), filled = (P) => { let k = 0; for (let i = 3; i < P.d.length; i += 4) if (P.d[i]) k++; return k; }, S = new Set(Object.keys(BASES).map((b) => { const P = shotPix(makeShot(b)); A(filled(P) > 25, `${b} can hardly be seen`); return see(P); })); A(S.size === Object.keys(BASES).length, 'no two kinds of shot look the same'); A(see(shotPix(fuse(makeShot('quill'), makeShot('orb')))) !== see(shotPix(makeShot('quill'))), 'a fused one shows it');
  A(new Set(Object.keys(HIDES).map((h) => see(drawHide(new Pix(11), h, 1, 1, { c: [255, 255, 255] })))).size === 5 && new Set(Object.values(HIDE_INK).map(String)).size === 5, 'five bodies'); A(new Set(['fire', 'ice', 'shock', 'acid', 'stun'].map((e) => see(drawElement(new Pix(11), e, 1, 1, { c: [255, 255, 255] })))).size === 5, 'four elements and being stunned'); for (const s in STYLES) { const P = digitPix(s), w = P.w / 10; A(Number.isInteger(w) && new Set(Array.from({ length: 10 }, (_, d) => { let o = ''; for (let y = 0; y < P.h; y++) for (let x = 0; x < w; x++) o += P.d[(y * P.w + d * w + x) * 4 + 1] > 90 ? 1 : 0; return o; })).size === 10, `digits, ${s}`); }
  A(styleOf({ k: 2, t: 0.3 }) === 'weak' && styleOf({ k: 1, t: 0 }) === 'plain' && styleOf({ k: -1, t: 0 }) === 'tough' && ['fire', 'ice', 'shock', 'acid'].every((e) => styleOf({ k: 0, t: 0, tint: ELEMENTS[e].tint }) === e), 'how a number looks');
  A(sideOf(null) === -1 && sideOf(0) === 0 && sideOf(Math.PI / 2) === 4 && sideOf(-Math.PI / 2) === 12 && sideOf(Math.PI) === 8, 'sides'); const W = 160, H = 90, red = (P, x, y) => P.d[(y * W + x) * 4 + 3], sum = (P, x0, x1, y0, y1) => { let s = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += red(P, x, y); return s; }, P = new Pix(W, H); edge(P, 4); A(sum(P, 150, 160, 20, 70) > 0 && !sum(P, 0, 40, 0, H) && !sum(P, 30, 130, 20, 70), 'from the right: red on the right, nothing in the middle'); edge(P, 0); A(sum(P, 40, 120, 0, 8) > 0 && !sum(P, 40, 120, 80, 90), 'from ahead: above'); edge(P, -1); A(sum(P, 0, 8, 20, 70) > 0 && sum(P, 152, 160, 20, 70) > 0, 'from nowhere: all round');
}
{ // a pad in a fight: other buttons mean other things, and each lets go of what it pressed
  const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) }, el = { addEventListener() {} }; globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {} }; Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true }); const { Input } = await import('../src/core/input.js'), I = new Input(el), step = (i, on) => { if (i >= 0) pad.buttons[i].pressed = on; I.begin(0.016); const o = [...I.pressed].join(); I.end(); return o; }; step(-1); step(-1);
  A(step(2, true) === 'use' && step(2, false) === '' && !I.down.size, 'X uses things'); I.armed = true; A(step(2, true) === 'strike', 'X strikes'); step(2, false); A(step(7, true) === 'shot1' && I.move[1] === 0, 'RT shoots and does not walk'); I.armed = false; step(7, false); A(!I.down.has('shot1') && !I.down.has('fwdT'), 'the fight ends with it held: let go all the same'); I.armed = true; A(step(6, true) === 'alt1', 'LT the second shot'); step(6, false); A(step(5, true).split(',').includes('shift'), 'RB dashes'); step(5, false); A(step(1, true) === 'back', 'B throws back'); step(1, false); A(!I.down.size, 'nothing is left held');
}
{ // every event that is sent is in the table and in the voices' lists
  const src = ['../src/game/fight.js', '../src/beasts/beast.js', '../src/beasts/wild.js', '../src/fight/arms.js'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n'), arch = readFileSync(new URL('../ARCHITECTURE.md', import.meta.url), 'utf8'), E = new Set([...src.matchAll(/said\('([a-z-]+)'/g)].map((m) => `fight-${m[1]}`)); A(E.size > 15, 'events found'); for (const e of E) { A(arch.includes(`\`${e}\``), `not in ARCHITECTURE.md: ${e}`); A(UNSAID.includes(e) || SPOKEN.includes(e), `not in voice.js: ${e}`); }
}
console.log(`${n - bad} of ${n}`); process.exit(bad ? 1 : 0);
