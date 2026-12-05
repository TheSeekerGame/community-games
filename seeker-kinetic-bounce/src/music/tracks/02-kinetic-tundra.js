// KINETIC TUNDRA: the song in the Tundra Caves, earthy. A round metal handpan plays the melody
// with the marimba, a soft wooden marimba rolls instead of the electric piano, short warm
// electric piano chords instead of the choir's strikes, a dusty kit; a little straighter swing.
import { colour } from './01-kinetic-deep.js';

export default colour(2, 'KINETIC TUNDRA', 'The song in the Tundra Caves: a round handpan, a rolling wooden marimba, warm piano chords, a dusty kit.', {
  swing: 0.55, room: { size: 0.6, tone: 0.45 },
  sounds: {
    drums: { params: { style: 'lofi', tone: 0.42, decay: 0.4, punch: 0.5 } },
    arp: { engine: 'bells', params: { material: 'wood', tone: 0.32, decay: 1.2, hardness: 0.2, position: 0.3, damping: 0.45, sustain: 0.8, width: 0.6 } },
    hum: { engine: 'keys', params: { color: 0.2, decay: 0.6, ratio: '1', bell: 0.05, motion: 0.3, sustain: 0.2, width: 0.6 } },
    celesta: { engine: 'bells', params: { material: 'metal', tone: 0.32, decay: 2.2, hardness: 0.1, position: 0.35, damping: 0.55, sustain: 0.8, width: 0.5 } },
  },
});
