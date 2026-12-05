// KINETIC SURFACE: the song at the Surface, nearest the light. Warm synth chords instead of the
// choir's strikes, a tight kit, the glow of the choir more present.
import { colour } from './01-kinetic-deep.js';

export default colour(4, 'KINETIC SURFACE', 'The song at the Surface: warm synth chords, a tight kit, a brighter glow.', {
  swing: 0.6, room: { size: 0.7, tone: 0.5 },
  sounds: {
    drums: { params: { style: 'tight', tone: 0.48, decay: 0.35, punch: 0.55 } },
    hum: { engine: 'pad', params: { shape: 0.55, interval: 'octave', cutoff: 0.4, motion: 0.3, resonance: 0.15, ensemble: 0.7, attack: 0.01, release: 0.3 } },
    glow: { volume: 0.74 },
  },
});
