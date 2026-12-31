// When is it a fight (src/game/fight.js keys, _mark): the attacks stay while anybody near still fights, and nobody goes on looking at an enemy once it is over.
//   node dev/mark.test.mjs
import assert from 'node:assert/strict';
import * as THREE from '../src/three.js';
import { Fight } from '../src/game/fight.js';
import { Aim, Follow } from '../src/fight/aim.js';
import { bare } from '../src/craft/weapon.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), beast = (d, state = 'fight') => ({ id: 5, side: 'wild', dead: false, state, pos: [0, 0, d], mid: [0, 1, d], f: [0, 0, 1], half: 0.6, wide: 0.5, reach: 1, h: 0, low: 0, lift: 0, legs: [], dist: d, spec: { hide: 'plated' } });
const stage = (foes) => {
  const pressed = [], hits = new Set(), w = { pos: [0, 0, 0], up: V(0, 1, 0), view: V(0, 0, 1), facing: V(0, 0, 1), inside: false, sitting: false, mode: 'foot', stun: 0, pitch: 0, eyes: null };
  const g = { mode: 'foot', walker: w, input: { move: [0, 0], look: [0, 0], tap: null, fight: false, last: 'keys', hit: (k) => hits.has(k), held: () => false }, acts: { target: null }, env: {}, work: { C: { arms: { on: 'blade', worn: ['blade', null], weapons: { blade: bare('blade') } }, body: { life: 100, gifts: [] } } }, potions: { E: {} }, ui: {} };
  const F = Object.assign(Object.create(Fight.prototype), { g, stage: {}, you: { pos: w.pos, mid: [0, 1, 0], up: [0, 1, 0], n: [0, 0, 1], e: [1, 0, 0], since: 99, hp: 100, max: 100 }, actors: foes, place: { terra: { height: () => 0 }, parts: {} }, want: 0, aim: new Aim(), follow: new Follow(), cur: null, on: null, rest: 0, moved: 99, dt: 1 / 60, seen: 0, go_: [0, 0], forms: [], armed: true, drawn: false, hand: { press: (k) => pressed.push(k), K: { move: {} }, waits: {}, all: {} } });
  F._scan = () => {}; F.away = () => { F.drawn = false; }; F.said = () => {}; const go = (s) => { for (let i = 0; i < s * 60; i++) { F.armed = F.actors.some((b) => b.state === 'fight' && !b.dead && b.dist < 34); F.keys(); } }; return { F, g, w, go, hits, pressed, bar: () => { const s = {}; F.hud(s); return s.fight; } };
};
{ // one that shoots from far off: it is a fight for as long as it goes on, and every blow is heard
  const b = beast(4), s = stage([b]); s.go(0.5); assert(s.g.input.fight && s.w.eyes, 'close by'); b.pos[2] = b.mid[2] = b.dist = 30; s.go(12); assert(s.g.input.fight, 'and thirty meters away'); assert(s.bar().armed && s.bar().keys, 'the attacks stay on the screen'); s.hits.add('hit'); s.go(0.05); assert(s.pressed.includes('hit'), 'and work'); s.hits.clear();
  b.dead = true; s.go(3); assert(!s.g.input.fight && !s.w.eyes && !s.w.fights, 'then it is over'); }
{ // shot from far off with the weapon put away: the attacks come with the first hit
  const s = stage([beast(31)]); s.go(0.5); assert(!s.g.input.fight, 'not touched yet'); s.F.you.since = 0; s.go(0.1); assert(s.g.input.fight && s.bar().keys, 'hit from thirty meters'); s.F.you.since = 99; s.go(9); assert(s.g.input.fight, 'and it lasts'); }
{ // the weapon in the hand: its attacks are there, and the bar never shows weapons without them
  const s = stage([]); s.F.drawn = true; s.go(5); assert(s.g.input.fight && s.bar().keys, 'drawn'); const t = stage([beast(30)]); t.go(0.1); assert(!t.bar().armed || t.bar().keys, 'no weapons without attacks'); }
{ // into the ship in the middle of it: nobody is looked at any more
  const s = stage([beast(4)]); s.go(0.5); assert(s.w.eyes); s.w.inside = true; s.go(0.1); assert.equal(s.w.eyes, null); assert(!s.w.fights && !s.g.input.fight); }
console.log('ok');
