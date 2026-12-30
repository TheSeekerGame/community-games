// node dev/found.test.mjs: parts of weapons that people left: one from each place, never one twice, until there are no more
import assert from 'node:assert/strict';
import { Bus } from '../src/core/bus.js';
import { Craft } from '../src/craft/gear.js';
import { Looks, FOUND } from '../src/game/looks.js';
const g = { bus: new Bus(), known: {}, body: { world: { n: 7 } }, work: { C: new Craft() }, save() {} }, got = []; g.looks = new Looks(g); g.bus.on('module', (d) => got.push(d.item.id)); const fell = (cls, cell = '1,2', stay = false) => g.bus.emit('fight-fell', { beast: { spec: { cls }, cell, stay } }), n = () => FOUND.filter((x) => g.work.C.arms.have[x]).length;
fell('large'); assert.equal(n(), 0); fell('mighty'); assert.equal(n(), 1, 'the first giant'); fell('mighty'); assert.equal(n(), 1, 'and no other'); fell('mighty', 'C5boss'); fell('mighty', 'C5boss'); assert.equal(n(), 2, 'a cave, once'); g.body.world = { n: 8 }; fell('mighty', 'C5boss'); assert.equal(n(), 3, 'the same name on another world is another place'); fell('large', 'gV3', true); assert.equal(n(), 4, 'a guard');
g.bus.emit('landmark-near', { site: { id: 'L4' } }); assert.equal(n(), 4); g.bus.emit('landmark-near', { site: { id: 'G4' } }); assert.equal(n(), 5, 'a great ruin'); const kept = JSON.parse(JSON.stringify([g.known, g.work.C.save()])); g.known = kept[0]; g.work.C = new Craft(kept[1]); fell('large', 'gV3', true); assert.equal(n(), 5, 'kept');
for (let i = 0; i < 60; i++) fell('mighty', `X${i}boss`); assert.equal(n(), FOUND.length); assert.equal(new Set(got).size, FOUND.length); assert.equal(got.length, FOUND.length); console.log('ok');
