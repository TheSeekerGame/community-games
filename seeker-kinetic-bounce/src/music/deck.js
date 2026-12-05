// A deck's song: SEEKER's song, able to begin anywhere in a piece. When the colour of the song
// changes, the new colour begins at the place the old one has reached (spec of the soundtrack 2,
// §5), not at its first beat. SEEKER's own song only begins at beat 0: its play sets the beat to
// 0, and the first stretch of its drums (rendered ahead into their delay, so that the first hit
// lands on time) is that after beat 0. This deck sets the beat where it is told and renders that
// first stretch after it. SEEKER's code stays as it is; what is overridden here is its preroll.
import { Song, MAX_LAYERS } from '../../vendor/seeker-audio/worklet/dsp/song.js';

export class Deck extends Song {
  // Plays from `beat` on, as play does from beat 0.
  playFrom(beat) {
    this.handle({ type: 'play' });
    this.ctx.beat = beat;
    this.start = beat;
  }

  // SEEKER's preroll (song.js, prerollDrums), with the stretch after the beat the deck begins on.
  prerollDrums(samplesPerBeat) {
    const from = this.start || 0;
    this.preroll = false;
    const size = this.lookahead, lead = size / samplesPerBeat, sc = this.sidechain;
    sc.fill(0, 0, size);
    this.gapBase = this.clock;
    for (let i = 0; i < MAX_LAYERS; i++) {
      const layer = this.layers[i];
      if (!layer?.look) continue;
      this.preL.fill(0);
      this.preR.fill(0);
      this.collect(layer, from, from + lead, from, samplesPerBeat, size);
      layer.until = from + lead;
      this.renderLayer(i, layer, this.preL, this.preR, size);
      layer.look.prime(this.preL, this.preR);
    }
    this.scLine.prime(sc, sc);
    sc.fill(0, 0, size);
  }
}
