// What the biome one stands in does to air and sound: more or less mist and haze, how much wood and grass there is for the wind to go through, how many small ones sing.
//   new Mood(terra)   update(dt, eye)   mist haze trees grass small howl: factors, 1 as everywhere; trees and grass 0..1, or -1 where the world has no biomes. They follow slowly, over a border and in time
import { biomeAt, biomesOf } from './biomes.js';
//                 mist  haze  trees grass small howl
const FEEL = {
  tall: [1.25, 1.1, 1, 0, 0.8, 0.35], glades: [0.9, 1, 0.45, 0.4, 1.1, 0.8], grass: [0.6, 0.85, 0.05, 1, 0.9, 1.1], fen: [2.6, 1.35, 0.1, 0.55, 1.5, 0.6], thorn: [0.25, 0.7, 0.06, 0.05, 1.25, 1.2], heath: [0.6, 0.72, 0.03, 0.35, 0.45, 1.6], snow: [1, 0.9, 0.5, 0, 0.12, 0.7],
  moss: [1.9, 1.2, 0.1, 0.1, 0.25, 0.3], giant: [1.5, 1.1, 0.8, 0.1, 1, 0.5], bloom: [0.8, 0.9, 0.05, 0.4, 1.4, 0.9], burnt: [1.1, 1.3, 0.12, 0, 0.08, 1.4], lantern: [1.9, 1.2, 0.6, 0.05, 1.3, 0.4],
}, PLAIN = [1, 1, 0, 0, 1, 1], KEYS = ['mist', 'haze', 'trees', 'grass', 'small', 'howl'];
export class Mood {
  constructor(terra) { this.T = terra; this.on = biomesOf(terra.world).length > 0 && (!terra.world.type || terra.world.type === 'remnant'); this.o = {}; this.to = PLAIN.slice(); this.at = [1e9, 0, 0]; this.fresh = true; this.id = null; this.mist = this.haze = this.small = this.howl = 1; this.trees = this.grass = -1; }
  update(dt, eye) {
    if (!this.on) return; const A = this.at, to = this.to;
    if (Math.abs(A[0] - eye[0]) + Math.abs(A[1] - eye[1]) + Math.abs(A[2] - eye[2]) > 6) { A[0] = eye[0]; A[1] = eye[1]; A[2] = eye[2]; const o = biomeAt(this.T, eye[0], eye[1], eye[2], this.o), a = FEEL[o.bio] || PLAIN, b = FEEL[o.bio2] || a, k = o.edge * 0.5, up = Math.min(1, Math.max(0, (Math.hypot(eye[0], eye[1], eye[2]) - this.T.R - 900) / 1500)); this.id = o.bio; for (let i = 0; i < 6; i++) to[i] = (a[i] + (b[i] - a[i]) * k) * (1 - up) + PLAIN[i] * up; }      // from high up it is one air
    const f = this.fresh ? 1 : 1 - Math.exp(-dt / 2.2); this.fresh = false; for (let i = 0; i < 6; i++) { const q = KEYS[i]; this[q] += (to[i] - this[q]) * f; }
  }
}
