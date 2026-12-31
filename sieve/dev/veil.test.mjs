// node dev/veil.test.mjs: of a world one does not know the map gives nothing away: no surface is asked for, and the veil is told a family or none, a number
// to vary by, and no more. The small disc in the book the same. And a surface made a few rows at a time is the same surface
import './old.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from '../src/three.js';
import { build, nextPrime } from '../src/core/numbers.js';
import { makeSystem } from '../src/universe/system.js';
import { makeMap, mapRows } from '../src/space/bodymap.js';
import { Surfaces } from '../src/space/surfaces.js';
import { Dive } from '../src/space/dive.js';
import { veilOf, veilTint } from '../src/space/veil.js';
import { veilDisc } from '../src/ui/icons.js';
import { Pix } from '../src/ui/pix.js';
build(); const FAM = ['counted', 'hollow', 'harsh', 'living'];
{ // the veil reads the number, and the family only where there is a hint of it: everything else would throw
  const shut = (o) => new Proxy(o, { get: (t, k) => { assert(k === 'n' || k === 'family', `the veil read ${String(k)}`); return t[k]; } }), seen = new Set(); let read = 0;
  for (let n = 1000; n < 2000; n++) { const w = shut({ n, family: FAM[n % 4] }), a = veilOf(w, 0), b = veilOf(w, 1); assert.deepEqual(a, { family: null, hash: 0 }, 'unknown worlds are all alike'); assert.deepEqual(Object.keys(b).sort(), ['family', 'hash']); assert.equal(b.family, FAM[n % 4]); assert.deepEqual(veilTint(b), veilTint(FAM[n % 4] && { family: FAM[n % 4], hash: 0 })); seen.add(b.hash); read++; }
  assert(seen.size > 990); assert.deepEqual(veilOf({ n: 5 }, 1), { family: null, hash: 0 }, 'old worlds have no family'); console.log(`${read} veils: family and number, nothing else`);
}
const posts = [], worker = { postMessage: (m) => m.world && posts.push(m) }, camera = new THREE.PerspectiveCamera(62, 1.78), dive = new Dive({ pipe: { renderer: { initTexture() {} }, camera, h: 720 }, scene: new THREE.Scene(), stars: { gather: () => 0 } }); dive.surfaces.worker = worker;
const frames = (chosen) => { for (let i = 0; i < 12; i++) dive.update(1 / 60, { eye: [dive.at[0], dive.at[1] - 0.01, dive.at[2]], chosen, k: 1, u: 1 }); };
{ // a thousand unknown places looked at from close by: no surface, no true size, and veils that differ in nothing but the number
  let places = 0; const by = new Map(); for (let p = 200003, i = 0; places < 1000; p = nextPrime(p), i++) {
    dive.open({ known: () => ({ step: i % 2, real: false }), been: () => true, now: () => 0 }); dive.set(p); for (const b of dive.S.bodies) b.world.family = FAM[b.world.n % 4]; dive.learn(); frames(dive.shown[0]?.body); places += dive.shown.length;
    for (const it of dive.view.items) { assert.equal(it.mesh, null); const u = it.veil.material.uniforms, key = `${i % 2 ? it.body.world.family : '-'}|${!!it.body.parent}`, v = JSON.stringify([it.R, u.uTint.value.toArray(), u.uPatch.value]); assert.equal(by.get(key) ?? v, v, 'one veil for each family'); by.set(key, v); }
  }
  assert.equal(posts.length, 0); assert.equal(dive.surfaces.asked, 0); console.log(`${places} unknown places: no surface asked for`);
  dive.open({ known: () => ({ step: 0, real: false }), been: () => false, now: () => 0 }); dive.set(213799); assert.equal(dive.shown.length, 0, 'of a star where nobody was one sees the sun, no more');
  dive.open({ known: () => ({ step: 3, real: true }), been: () => true, now: () => 0 }); dive.set(213799); frames(dive.shown[0].body); assert.equal(posts.length, 1); assert.equal(posts[0].w, 112, 'the rough one first'); assert(posts[0].alone);
}
{ // steps, and a newer choice ends an older one
  const sent = [], S = new Surfaces({ initTexture() {} }, { worker: { postMessage: (m) => sent.push(m) } }), A = { n: 1, sun: 2, kind: 'land' }, B = { n: 3, sun: 2, kind: 'land' }, give = (m) => S._got({ job: m.job, w: m.w, h: m.w / 2, a: new Uint8Array(m.w * m.w * 2), b: new Uint8Array(m.w * m.w * 2) }), run = (L, n = 4) => { for (let i = 0; i < n; i++) { for (const [w, f, c] of L) S.want(w, f, c); S.update(true); } };
  for (const w of [112, 448, 1024]) { run([[A, 2, true]]); assert.equal(sent.at(-1).w, w); give(sent.at(-1)); } run([[A, 2, true]]); assert.equal(S.want(A, 2, true).w, 1024); S.update(true); assert(S.bytes < 9e6);
  run([[B, 2, true]]); const old = sent.at(-1); assert.equal(old.world, B); const C = { n: 5, sun: 2, kind: 'land' }; run([[C, 2, true]]); assert.equal(sent.at(-1).world, C); give(old); run([[C, 2, true]]); assert.equal(S.want(B, 0).w, 0, 'the answer to an old question is thrown away');
  let most = 0; for (let i = 10; i < 60; i++) { const w = { n: i, sun: 9, kind: 'land' }; for (let k = 0; k < 3; k++) { run([[w, 2, true]]); give(sent.at(-1)); } run([[w, 2, true]]); most = Math.max(most, S.bytes); } assert(most < 48e6, `${most}`); console.log(`surfaces: never more than ${(most / 1e6).toFixed(1)} MB`);
}
{ // row by row; the sum was taken from the map as it was before it could stop half way
  const { SEEN, keyOf } = await import('../src/universe/types.js'); SEEN.add(keyOf(makeSystem(200003).bodies[0].world.n, 0, 200003)); const sum = createHash('sha256'); for (const [p, i] of [[213799, 0], [213799, 1], [200003, 0]]) { const w = makeSystem(p).bodies[i].world, a = makeMap(w, 112, 56), g = mapRows(w, 112, 56); let s, n = 0; while (!(s = g.next()).done) n++; assert(n >= 13, 'it stops often'); assert(Buffer.from(a.a).equals(Buffer.from(s.value.a))); assert(Buffer.from(a.b).equals(Buffer.from(s.value.b))); sum.update(a.a).update(a.b); }
  assert.equal(sum.digest('hex').slice(0, 16), 'c989b9cfddbf2b0a'); console.log('row by row: the same bytes');
}
{ // the disc in the book: the same number and family, the same disc, whatever the world is
  let last = null; globalThis.document = { createElement: () => ({ style: {}, classList: { add() {}, toggle() {} } }) }; Pix.prototype.into = function (c) { last = createHash('sha1'); for (const k of Object.keys(this)) if (ArrayBuffer.isView(this[k])) last.update(this[k]); last = last.digest('hex'); return c; };
  const draw = (w, s) => { veilDisc(veilOf(w, s), 28); return last; }, a = draw({ n: 77, radius: 1 }, 0); assert(a); for (let n = 100; n < 140; n++) assert.equal(draw({ n, radius: n, family: 'living' }, 0), a); assert.notEqual(draw({ n: 77, family: 'living' }, 1), a);
  const g = { n: 5, get radius() { throw 0; }, get pal() { throw 0; }, get seed() { throw 0; } }; draw(g, 0); draw(g, 1); console.log('the disc in the book: the same');
}
