// KINETIC DEEP: the song in its first colour, home in The Deep. A marimba carries the leaping
// melody, a damped celesta plays it with it, softer; a horn of organ pipes answers at the ends of
// the phrases, in the background. A choir strikes the chords, another glows in A2 and C; a low,
// galloping bass with soft pickups; a club kit in triplets.
import { SECTIONS, LEAD } from './song.js';

// The eight layers of every colour, in this order; the other colours change some of their sounds.
export const LAYERS = [
  { id: 'drums', role: 'drums', engine: 'drums', params: { style: 'club', tone: 0.5, decay: 0.35, punch: 0.6, gap: 0.25 }, volume: 0.64, space: 0.15 },
  { id: 'bass', role: 'bass', engine: 'bass', params: { model: 'analog', character: 0.35, cutoff: 0.27, envelope: 0.45, drive: 0.12, decay: 0.25, sub: 0.45 }, octave: -2, gate: 0.85, volume: 0.76, sidechain: 0.6 },
  { id: 'arp', role: 'arp', engine: 'keys', params: { color: 0.12, decay: 1.5, ratio: '1', bell: 0, motion: 0.2, sustain: 0.3 }, follow: true, octave: -1, gate: 0.6, volume: 0.34, pan: -0.25, space: 0.4, sidechain: 0.4 },
  { id: 'hum', role: 'chords', engine: 'choir', params: { vowel: 0.1, size: 0.6, breath: 0.25, ensemble: 0.85, attack: 0.04, release: 0.35 }, follow: false, octave: 0, gate: 0.6, volume: 0.44, pan: 0.1, space: 0.5, sidechain: 0.8 },
  { id: 'glow', role: 'chords', engine: 'choir', params: { vowel: 0.45, size: 0.55, breath: 0.25, ensemble: 0.8, attack: 1, release: 1.8 }, follow: false, octave: 1, gate: 1, volume: 0.66, pan: 0.2, space: 0.65, sidechain: 0.5 },
  { id: 'celesta', role: 'melody', engine: 'keys', params: { color: 0.17, decay: 1.3, ratio: '2', bell: 0.22, motion: 0.2, sustain: 0.2, width: 0.5 }, follow: false, octave: 0, gate: 0.9, volume: 0.6, pan: -0.15, space: 0.45, echo: 0.2, sidechain: 0.1 },
  { id: 'marimba', role: 'melody', engine: 'bells', params: { material: 'wood', tone: 0.45, decay: 1.6, hardness: 0.3, position: 0.3, damping: 0.4, sustain: 0.8, width: 0.5 }, follow: false, octave: 0, gate: 0.9, volume: 0.85, pan: 0.1, space: 0.45, echo: 0.22, sidechain: 0.1 },
  { id: 'horn', role: 'melody', engine: 'organ', params: { family: 'octaves', tone: 0.2, partials: 5, motion: 0.15, attack: 0.02, release: 0.35, width: 0.5 }, follow: false, octave: 0, gate: 0.95, volume: 0.7, pan: -0.3, space: 0.55, echo: 0.2 },
];

// A colour of the song: its title, number, swing and room, and the layers whose sound it changes
// (each replaces what it names of the layer of KINETIC DEEP: a new `params` replaces them whole).
export function colour(number, name, about, { swing, room, sounds = {} }) {
  return {
    number, name, about, style: 'blend',
    tempo: [1, 5], swing, mood: 'seeker', root: 2, room,
    echo: { time: 4, feedback: 0.32, tone: 0.38 }, lead: LEAD,
    layers: LAYERS.map((l) => (sounds[l.id] ? { ...l, ...sounds[l.id] } : l)),
    sections: SECTIONS,
  };
}

export default colour(1, 'KINETIC DEEP', 'The song in The Deep: marimba and damped celesta, a horn answering, choirs, a club kit.', {
  swing: 0.6, room: { size: 0.72, tone: 0.45 },
});
