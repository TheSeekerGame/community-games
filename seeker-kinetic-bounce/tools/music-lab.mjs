// Measuring the pieces without a browser. SEEKER's sequencer, instruments and master are plain
// code, so Node can play a piece through the conductor and look at the samples. What only a
// browser has is missing here: the effects made of Web Audio nodes, reverb, echo and the
// compressor before the master.
import { Conductor, PORTS, LAYERS } from '../src/music/conductor.js';
import { compile, sectionSong } from '../src/music/index.js';
import { measureSpec, measureLayer, trimFor } from '../vendor/seeker-audio/js/audio/balance.js';
import { GatedLoudness } from '../vendor/seeker-audio/js/audio/loudness.js';
import { Limiter, masterClip } from '../vendor/seeker-audio/worklet/dsp/effects.js';

export const SR = 48000;

// The level of every layer of a piece: SEEKER's own balance (the gain that brings a layer to the
// loudness of its role), taken from the section in which the layer is loudest. One level for the
// whole piece, so a section that is written softer stays softer.
export function trims(track) {
  const songs = track.sections.map((_, k) => sectionSong(track, k)), seen = new Map();
  return track.layers.map((_, i) => {
    let db = -Infinity;
    for (const song of songs) {
      const layer = song.layers[i];
      if (!layer.pattern.notes.length) continue;
      const spec = measureSpec(song, layer), key = JSON.stringify(spec);
      if (!seen.has(key)) seen.set(key, measureLayer(spec));
      db = Math.max(db, seen.get(key));
    }
    return Math.round(trimFor(songs[0], songs[0].layers[i], db) * 1000) / 1000;
  });
}

// A piece through the conductor, its layers mixed as the faders and the sidechain mix them.
// passes: how often the whole piece. Returns { left, right, seconds, cpu,
// track }, cpu being the seconds the rendering took.
export function mix(track, { passes = 1 } = {}) {
  const t = compile(track), c = new Conductor(SR);
  const beats = t.sections.reduce((s, x) => s + x.bars * 4, 0) * passes, frames = Math.round((beats * 60 / t.bpm) * SR);
  const left = new Float32Array(frames), right = new Float32Array(frames);
  const outputs = Array.from({ length: 2 * PORTS }, (_, k) => (k % PORTS === LAYERS ? [new Float32Array(128)] : [new Float32Array(128), new Float32Array(128)]));
  c.handle({ type: 'load', deck: 0, track: t });
  c.handle({ type: 'switch', to: 0 });
  const t0 = performance.now();
  for (let done = 0; done < frames; done += 128) {
    const n = Math.min(128, frames - done);
    for (const o of outputs) for (const ch of o) ch.fill(0);
    c.render(n === 128 ? outputs : outputs.map((o) => o.map((ch) => ch.subarray(0, n))), n);
    const duck = outputs[LAYERS][0];
    t.layers.forEach((l, k) => {
      const [L, R] = outputs[k], g = l.volume * l.volume * 1.2 * l.trim;
      for (let s = 0; s < n; s++) {
        const v = g * (1 - l.sidechain * duck[s]);
        left[done + s] += L[s] * v; right[done + s] += R[s] * v;
      }
    });
  }
  return { left, right, seconds: frames / SR, cpu: (performance.now() - t0) / 1000, track: t };
}

// What the game's master makes of a mix at a level (dB): the level, then SEEKER's clipper and
// limiter, which hold the peaks under the ceiling. Returns new arrays.
export function master(left, right, db = 0) {
  const g = 10 ** (db / 20), L = Float32Array.from(left, (v) => v * g), R = Float32Array.from(right, (v) => v * g), limiter = new Limiter(SR);
  for (let p = 0; p < L.length; p += 128) {
    const n = Math.min(128, L.length - p), l = L.subarray(p, p + n), r = R.subarray(p, p + n);
    masterClip(l, r, n); limiter.process(l, r, n);
  }
  return { left: L, right: R };
}

// Gated, K-weighted loudness in dB, as SEEKER measures it.
export function loudness(left, right) {
  const m = new GatedLoudness(SR);
  for (let p = 0; p < left.length; p += 128) { const n = Math.min(128, left.length - p); m.add(left.subarray(p, p + n), right.subarray(p, p + n), n); }
  return m.db;
}

export function peak(left, right) {
  let p = 0;
  for (let i = 0; i < left.length; i++) p = Math.max(p, Math.abs(left[i]), Math.abs(right[i]));
  return p;
}

// The level in dB of the stretch from second a to second b.
export function level(left, right, a, b) {
  let sum = 0, n = 0;
  for (let i = Math.max(0, Math.round(a * SR)); i < Math.min(left.length, Math.round(b * SR)); i++) { sum += left[i] * left[i] + right[i] * right[i]; n += 2; }
  return n ? 10 * Math.log10(sum / n + 1e-12) : -120;
}
