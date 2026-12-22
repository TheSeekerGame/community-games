// Going under and coming up again, by every way there is.   node dev/swim.test.mjs
import * as THREE from '../src/three.js';
import { Walker, WorldEnv } from '../src/seeker/controller.js';
import { Bus } from '../src/core/bus.js';
let bad = 0; const ok = (c, s) => { if (!c) bad++; console.log(c ? 'ok ' : 'NO ', s); };
const R = 22000, SEA = 4, DEEP = -26, dt = 1 / 60, terra = { R, sea: SEA, kind: 'land', o: { veg: 0 }, land: { snow: 1e9 }, world: { gravity: 9 }, ground: (p) => { const l = Math.hypot(...p); return { alt: DEEP, normal: p.map((v) => v / l) }; } };
const env = new WorldEnv(terra, null, null), D = (w) => R + SEA - 1.28 - Math.hypot(...w.pos);
const start = (tide = 0) => { const w = new Walker(new Bus()); w.place([0, R + SEA - 1.0, 0], new THREE.Vector3(0, 0, 1), env); w.self = { level: (t) => (t === 1 ? tide : 0), amount: () => 0 }; return w; };
const go = (w, s, keys = '', move = [0, 0], pitch = null) => { const I = { move, look: [0, 0], held: (k) => keys.split(' ').includes(k), hit: () => false }; for (let i = 0; i < s * 60; i++) { if (pitch !== null) w.pitch = pitch; w.update(dt, I, env, w.self, null); } return D(w); };
for (const tide of [0, 2]) { const t = tide ? ' (one who walks on water)' : ''; let w = start(tide);
  let d = go(w, 3); ok(tide ? d < -1.2 : Math.abs(d) < 0.15, `left alone one ${tide ? 'stands on' : 'floats at'} the top${t}: ${d.toFixed(2)}`);
  if (!tide) { d = go(w, 3, '', [0, 1], -0.3); ok(Math.abs(d) < 0.15, `swimming while looking a little down stays at the top: ${d.toFixed(2)}`); w = start(); go(w, 1); d = go(w, 3, '', [0, 1], -0.9); ok(d > 3, `looking down and swimming dives: ${d.toFixed(1)} m in 3 s`); }
  w = start(tide); go(w, 1); d = go(w, 3, 'down'); ok(d > 3, `X dives${t}: ${d.toFixed(1)} m`); const h = go(w, 3); ok(Math.abs(h - d) < 1, `and one stays there${t}: ${h.toFixed(1)}`);
  d = go(w, 2, '', [0, 1], 0.9); ok(d < h - 2, `looking up and swimming rises${t}: ${d.toFixed(1)}`); go(w, 20, 'down'); d = D(w); ok(Math.abs(d - (SEA - DEEP - 1.63)) < 0.4, `the bed holds${t}: ${d.toFixed(1)}`); d = go(w, 25, 'jump'); ok(d < 0.3, `Space comes up${t}: ${d.toFixed(2)}`); if (!tide) { d = go(w, 3); ok(Math.abs(d) < 0.15, `and floats: ${d.toFixed(2)}`); } }
{ const w = start(); go(w, 1); const d = go(w, 3, 'sit'); ok(d > 3, `C dives too: ${d.toFixed(1)} m`); }
process.exit(bad ? 1 : 0);
