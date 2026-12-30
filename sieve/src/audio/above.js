// What a moment sounds like (moments/moments.js): one or two long, low notes of the world's own chord as it comes near, and that is all. The larger, the lower and the longer.
import { clamp, lerp } from '../core/math.js';
import { ranked } from '../essence/essence.js';
import { near, ROOT } from './tuning.js';
import { hum, voice, breath, glass, bend } from './instruments.js';

export function above(R, d, pan, chord) {
  const m = d.m, v = m.voice, T = ranked(chord || [1, 0, 0, 0, 0, 0, 0, 0]), now = R.ctx.currentTime, big = clamp(Math.log2(m.size / 20) / 6, 0, 1), field = m.kind === 'field', k = field ? 0.7 : 1, secs = clamp(d.secs || 14, 7, 26), lo = lerp(160, 58, big) * (field ? 2 : 1);
  const o = { a: secs * 0.42, h: secs * 0.12, r: secs * 0.46, pan: pan * 0.6, hall: 1 }; if (m.mute) return;      // no air, no sound
  if (d.stage === 'answer') { const f = near(T[0] ?? 0, lo * 3); hum(R, f, { a: 0.7, h: 0.5, r: 3.6, pan: pan * 0.6, hall: 1.4, gain: 0.06, when: now + 0.5 }); glass(R, near(T[1] ?? T[0] ?? 0, lo * 6), { when: now + 1.1, a: 1.2, h: 0.4, r: 4, gain: 0.02, pan: pan * 0.5, hall: 1.7 }); return; }
  if (d.stage === 'stand') { hum(R, near(T[0] ?? 0, 62), { a: 0.05, h: 0.3, r: 5, pan: pan * 0.4, hall: 1.2, gain: 0.1, when: now }); return; }
  if (d.stage !== 'near') return;
  if (v.kind === 'hum') { hum(R, near(T[0] ?? 0, lo), { ...o, gain: 0.085 * k }); hum(R, near(T[1] ?? 0, lo * 2), { ...o, when: now + secs * 0.2, gain: 0.035 * k, pan: -pan * 0.4 }); }
  else if (v.kind === 'call') for (let i = 0; i < v.n; i++) { const f = near(T[i % Math.max(1, T.length)] ?? 0, lo * lerp(1.6, 2.6, v.low)); bend(R, f * (i % 2 ? 1.06 : 0.9), f, { when: now + i * secs * 0.3, a: 1.6 + big * 2, h: 1.2, r: 4 + big * 4, over: 0.9, at: now * 0 + 0.8, gain: 0.06 * k, wave: 'soft', bright: 700, pan: pan * 0.7, hall: 1.5 }); }
  else if (v.kind === 'glass') for (let i = 0; i < v.n + 1; i++) glass(R, near(T[i % Math.max(1, T.length)] ?? 0, 420 * (1 + i * 0.5)), { when: now + i * secs * 0.16, a: 2.4, h: 1, r: 6, gain: 0.026 * k, pan: clamp(pan * 0.6 + (i % 2 ? 0.3 : -0.3), -1, 1), hall: 1.7 });
  else { voice(R, near(T[0] ?? 0, lo * 2), { ...o, gain: 0.034 * k, vowel: 0.2, bright: 700, wide: false }); }
  if (m.gust > 0.1) breath(R, ROOT * lerp(3, 1.5, big), { ...o, gain: 0.09 * m.gust, q: 1.6, hall: 0.3 });      // the air it pushes before it
}
