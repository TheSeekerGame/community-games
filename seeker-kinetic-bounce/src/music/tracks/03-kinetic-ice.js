// KINETIC ICE: the song in the Ice Caves, glassy and wide. A soft vibraphone with a tremolo plays
// the melody with the marimba, the choir's strikes breathe, a soft kit, the widest room.
import { colour } from './01-kinetic-deep.js';

export default colour(3, 'KINETIC ICE', 'The song in the Ice Caves: a soft vibraphone with a tremolo, breathing strikes, a soft kit, a wide room.', {
  swing: 0.6, room: { size: 0.82, tone: 0.5 },
  sounds: {
    drums: { params: { style: 'soft', tone: 0.45, decay: 0.4, punch: 0.4 } },
    hum: { params: { vowel: 0.02, size: 0.55, breath: 0.45, ensemble: 0.9, attack: 0.05, release: 0.5 } },
    celesta: { engine: 'bells', params: { material: 'metal', tone: 0.3, decay: 2.2, hardness: 0.12, position: 0.3, damping: 0.45, sustain: 0.8, width: 0.6 }, fx: [{ type: 'tremolo', params: { rate: '1/8t', depth: 0.3, mode: 'volume' } }] },
  },
});
