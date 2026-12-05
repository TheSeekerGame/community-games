// The conductor: what the audio worklet does with the pieces, as plain logic without anything
// of the browser. Two decks, each with a song of SEEKER's sequencer; only during a change both
// sound. The pieces are colours of one song (spec of the soundtrack 2): the same tempo, the
// same sections, the same notes. The conductor cuts a block of samples wherever something is
// due, so that
//   - a piece moves from section to section on the bar line (and from its last to its first),
//   - a change of colour falls on the next beat of the colour that plays: there the new colour
//     begins at the place the old one has reached, and in four beats one fades out as the other
//     fades in,
// each on its exact sample. SEEKER's drums are rendered a moment ahead of the song (its
// lookahead), so whatever concerns a drum layer is done that much earlier.
//
// The game only says which piece is to sound (play). The conductor finds that piece a deck, has
// the mixer of the main thread dress the deck (dress, answered by ready) and changes to it. So
// conductor and mixer never disagree about a deck, and no piece begins in the mix of another.
import { Deck } from './deck.js';

export const LAYERS = 8;          // SEEKER's limit of layers in a song
export const PORTS = LAYERS + 1;  // outputs of a deck: a stereo pair per layer, then its mono sidechain
export const XFADE = 4;           // beats in which one colour takes over from another
export const FADE = 0.1;          // seconds in which everything fades when the music is switched off
const BAR = 4;                    // beats

// The next line of a grid (in beats) after `beat` that lies at least `need` beats ahead.
export function lineAfter(beat, grid, need) {
  let at = Math.ceil(beat / grid) * grid;
  if (at - beat < need) at += grid;
  return at;
}

// The level of the colour that comes in, x from 0 to 1 through the blend; the one that leaves
// has 1 minus that: the two always add up to the whole, which is right for voices that both
// colours play alike (spec §5.2).
export function blend(x) { return 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x))); }

const holds = (d, track) => !!d.track && d.track.name === track.name;
// a deck on its way out: in a blend, or fading after a stop
const fading = (d) => !!d.ramp && d.ramp.to === 0;

// What a deck's song and its effects share: tempo, beat, palette. One per deck, for good.
export const STATES = [{}, {}];

const newDeck = (i) => ({ i, song: null, track: null, playing: false, section: 0, next: 0, cues: [], leaving: false, ramp: null, worn: false, serial: 0, outs: new Array(PORTS) });

export class Conductor {
  // post: what the conductor reports: { type: 'switched', deck, frame, beat } a piece has begun,
  // on that beat of the song; { type: 'idle', deck } a deck is empty again; { type: 'dress',
  // deck, serial, name } the mixer is to dress a deck for a piece; { type: 'refused', deck } a
  // load was not taken
  constructor(sr, post = () => {}) {
    this.sr = sr; this.post = post;
    this.decks = [newDeck(0), newDeck(1)];
    this.live = -1;       // the deck that plays (in a blend, the one that comes in); -1: none
    this.target = -1;     // the deck a pending change leads to
    this.goal = null;     // the piece that is to sound (play); null: whatever the decks are told
    this.serial = 0;      // counts the pieces the mixer was asked to dress
    this.freed = false;   // a deck has become idle in the stretch just rendered
    this.frame = 0;       // samples rendered so far
    this.pos = 0;         // where in the block a cue is run
    this.script = [];     // [{ at: frame, msg }]: messages of a render that is written in advance
  }

  // Messages of the game: { type: 'play', track }, { type: 'prepare', track }, { type: 'ready',
  // deck, serial }, { type: 'stop' }. Messages of a render that is written in advance, whose
  // mixer is dressed before the first sample: { type: 'load', deck, track }, { type: 'switch',
  // to }, { type: 'script', items }. A track is what compile() of index.js gives; its name tells
  // pieces apart. Anything else is not for the conductor.
  handle(msg) {
    if (msg.type === 'play') { this.goal = msg.track; this.seek(); }
    else if (msg.type === 'prepare') this.prepare(msg.track);
    else if (msg.type === 'ready') this.dressed(msg.deck, msg.serial);
    else if (msg.type === 'load') this.load(msg.deck, msg.track);
    else if (msg.type === 'switch') this.switchTo(msg.to);
    else if (msg.type === 'stop') this.stop();
    else if (msg.type === 'script') this.script = msg.items.slice().sort((a, b) => a.at - b.at);
  }

  // Where the music is: for the clock of the main thread.
  position() {
    const d = this.decks[this.live];
    return d ? { deck: d.i, beat: STATES[d.i].beat, bpm: STATES[d.i].bpm, section: d.section, frame: this.frame } : { deck: -1, beat: 0, bpm: 0, section: 0, frame: this.frame };
  }

  // A deck a change can lead to: it holds a piece, it is not on its way out, and the mixer wears the piece.
  ready(i) {
    const d = this.decks[i];
    return !!d && !!d.song && !fading(d) && d.worn;
  }

  // A piece into a deck whose mixer the sender has dressed itself. A deck that plays or is on
  // its way out does not take it, and the conductor says so.
  load(i, track) {
    const d = this.decks[i];
    if (!d) return;
    if (i === this.live || fading(d)) { this.post({ type: 'refused', deck: i }); return; }
    this.fill(d, track, true);
  }

  // A piece into a deck that neither plays nor fades. It sounds only after a change to it.
  fill(d, track, worn) {
    const i = d.i;
    const song = new Deck(this.sr, STATES[i]), first = track.sections[0];
    song.handle({ type: 'tuning', palette: track.palette, root: track.root });
    song.handle({ type: 'tempo', tempo: track.tempo, swing: track.swing });
    song.handle({ type: 'harmony', shifts: first.harmony });
    track.layers.forEach((l, k) => song.handle({ type: 'layer', index: k, layer: { engine: l.engine, params: l.params, pattern: first.patterns[k], follow: l.follow, octave: l.octave, gate: l.gate, active: true } }));
    Object.assign(d, { song, track, playing: false, section: 0, next: 0, cues: [], leaving: false, ramp: null, worn });
  }

  // A piece into a deck, and the mixer is asked to dress the deck for it. Until it answers
  // (ready, with the same serial) no change leads there.
  put(d, track) {
    this.fill(d, track, false);
    d.serial = ++this.serial;
    this.post({ type: 'dress', deck: d.i, serial: d.serial, name: track.name });
  }

  dressed(i, serial) {
    const d = this.decks[i];
    if (!d || !d.song || d.serial !== serial || d.worn) return;      // an answer for a piece that is gone
    d.worn = true;
    this.seek();
  }

  // The deck a piece can be put into now: not the one that plays, and none on its way out.
  spare() {
    const a = this.decks[this.live];
    const o = a ? this.decks[1 - a.i] : (this.goal && this.decks.find((d) => !fading(d) && holds(d, this.goal))) || this.decks.find((d) => !fading(d));
    return o && !fading(o) ? o : null;
  }

  // Brings the piece that is to sound nearer: called when the goal changes, when the mixer has
  // dressed a deck and when a deck has become idle. Does nothing where nothing is to be done.
  seek() {
    const g = this.goal, a = this.decks[this.live];
    if (!g) return;
    if (a && holds(a, g)) { if (a.leaving) this.target = a.i; return; }      // it plays: a change on its way is taken back
    const o = this.spare();
    if (!o) return;                                    // the other deck is still on its way out: again when it is idle
    if (holds(o, g)) { if (o.worn) this.switchTo(o.i); return; }
    // another piece into that deck. If a change to what it held is on its way, the deck is no
    // goal until the mixer has dressed it anew: the change waits for that.
    this.put(o, g);
  }

  // A piece that will be asked for soon (the next stage's, while the string holds the seeker):
  // into the free deck ahead of time, so the change finds it dressed. Only while the piece that
  // is to sound plays; otherwise the free deck is needed for that one.
  prepare(track) {
    const a = this.decks[this.live], o = this.spare();
    if (!o || holds(o, track) || (a && (holds(a, track) || a.leaving)) || (this.goal && !(a && holds(a, this.goal)))) return;
    this.put(o, track);
  }

  // Samples from now until a cue is due. The cut lies just before the beat, never on or after
  // it (the small number is far more than rounding can add): so the song always finds the notes
  // of that beat in the stretch that follows the cue, where they belong.
  wait(d, c) {
    const s = Math.floor((c.beat - STATES[d.i].beat) * (60 / STATES[d.i].bpm) * this.sr - 1e-6) - (c.early ? d.song.lookahead : 0);
    return s > 0 ? s : 0;
  }

  // The next line of the grid (in beats) that the drums can still be told about in time.
  line(d, grid) {
    return lineAfter(STATES[d.i].beat, grid, (d.song.lookahead + 2) / ((60 / STATES[d.i].bpm) * this.sr));
  }

  // A piece begins. Alone: on bar 1 of its first section. From another colour (from: the deck
  // that plays, on `beat`, the beat of the change): at the place that one has reached, its
  // section and the next change of section, swinging as it does to the end of the blend. Its
  // count of beats goes on from where that deck's stands, to the sample, so that both play
  // every note on the same sample.
  begin(i, from = null, beat = 0) {
    const d = this.decks[i], t = d.track, k = from ? from.section % t.sections.length : 0, sec = t.sections[k];
    if (k !== 0) {
      t.layers.forEach((l, n) => d.song.handle({ type: 'pattern', index: n, pattern: sec.patterns[n] }));
      d.song.handle({ type: 'harmony', shifts: sec.harmony });
    }
    d.playing = true; d.section = k; d.next = from ? from.next : sec.bars * BAR; d.cues = []; d.leaving = false;
    if (from) {
      const len = Math.round(XFADE * (60 / STATES[from.i].bpm) * this.sr);
      d.ramp = { from: 0, to: 1, len, left: len, curve: 's' };
      if (from.song.swing !== t.swing) {
        d.song.handle({ type: 'tempo', tempo: t.tempo, swing: from.song.swing });
        // its own swing from the first bar line after the blend; set ahead with the drums, which
        // is safe: no swung note lies in the stretch of the lookahead before a bar line
        const own = Math.ceil((beat + XFADE) / BAR) * BAR;
        d.cues.push({ beat: own, early: true, run: () => d.song.handle({ type: 'tempo', tempo: t.tempo, swing: t.swing }) });
      }
    } else d.ramp = null;
    d.song.playFrom(from ? STATES[from.i].beat : 0);
    this.live = i;
    this.plan(d);
    this.post({ type: 'switched', deck: i, frame: this.frame + this.pos, beat });
  }

  // The two cues of the next change of section: the drums ahead, everything else on the bar line.
  plan(d) {
    const t = d.track;
    if (t.sections.length < 2) return;
    const at = d.next, to = (d.section + 1) % t.sections.length, sec = t.sections[to];
    d.cues.push({ beat: at, early: true, run: () => {
      t.layers.forEach((l, k) => { if (l.drums) d.song.handle({ type: 'pattern', index: k, pattern: sec.patterns[k] }); });
    } });
    d.cues.push({ beat: at, early: false, run: () => {
      t.layers.forEach((l, k) => { if (!l.drums) d.song.handle({ type: 'pattern', index: k, pattern: sec.patterns[k] }); });
      d.song.handle({ type: 'harmony', shifts: sec.harmony });
      d.section = to; d.next = at + sec.bars * BAR;
      this.plan(d);
    } });
  }

  // Another colour: on the next beat of the one that plays the other begins, there, and the two
  // blend. A further change before that only names another goal; the goal that plays means no
  // change. A deck that is empty, on its way out or not yet dressed is no goal: asking for it
  // changes nothing.
  switchTo(to) {
    if (!this.ready(to)) return;
    const a = this.decks[this.live];
    if (!a) { this.begin(to); return; }
    this.target = to;
    if (a.leaving || to === a.i) return;
    const at = this.line(a, 1);
    a.leaving = true;
    a.cues.push({ beat: at, early: false, run: () => {
      const t = this.target;
      a.leaving = false; this.target = -1;
      if (t === a.i || !this.ready(t)) return;          // the change was taken back, or its deck is not dressed
      this.begin(t, a, at);
      const len = this.decks[t].ramp.len;
      a.ramp = { from: 1, to: 0, len, left: len, curve: 's' };      // it plays on through the blend
    } });
  }

  // MUSIC OFF: what sounds fades in a tenth of a second from where it stands, a piece that waits
  // is dropped, nothing is to sound. Every deck that held a piece reports idle: a dropped one at
  // once, the others after their fade.
  stop() {
    this.goal = null;
    for (const d of this.decks) {
      if (d.playing) {
        const len = Math.round(FADE * this.sr), from = this.level(d, 0);
        d.song.stop();
        d.playing = false; d.cues = []; d.leaving = false;
        d.ramp = { from, to: 0, len, left: len, curve: 'line' };
      } else if (d.song && !fading(d)) { d.song = null; d.track = null; this.post({ type: 'idle', deck: d.i }); }
    }
    this.live = -1; this.target = -1;
  }

  // The level of a deck `s` samples into the stretch that is being rendered.
  level(d, s) {
    const r = d.ramp;
    if (!r) return 1;
    const x = Math.min(1, (r.len - r.left + s) / r.len);
    return r.from + (r.to - r.from) * (r.curve === 's' ? blend(x) : x);
  }

  // One block. outputs: per deck eight stereo pairs [L, R] and one mono sidechain [S], deck 0 first.
  render(outputs, n) {
    while (this.script.length && this.script[0].at <= this.frame) this.handle(this.script.shift().msg);
    let pos = 0;
    while (pos < n) {
      // the cues of every deck that plays: in a blend the one on its way out changes its section too
      let cut = n, due = null;
      for (const d of this.decks) if (d.playing) for (const c of d.cues) {
        const w = pos + this.wait(d, c);
        if (w < cut) { cut = w; due = [d, c]; }
      }
      if (cut > pos) this.renderDecks(outputs, pos, cut, n);
      this.pos = cut;
      // a deck whose blend ended in that stretch has no cues left
      const k = due ? due[0].cues.indexOf(due[1]) : -1;
      if (k >= 0) due[0].cues.splice(k, 1)[0].run();
      if (this.freed) { this.freed = false; this.seek(); }      // a deck is free: the piece that waits for one
      pos = cut;
    }
    this.pos = 0;
    this.frame += n;
  }

  renderDecks(outputs, from, to, n) {
    const whole = from === 0 && to === n, m = to - from;
    for (const d of this.decks) {
      if (!d.song || !(d.playing || fading(d))) continue;
      for (let k = 0; k < PORTS; k++) {
        const o = outputs[d.i * PORTS + k];
        d.outs[k] = whole ? o : o.map((ch) => ch.subarray(from, to));
      }
      d.song.render(d.outs, m);
      const r = d.ramp;
      if (!r) continue;
      // a deck in a blend or fading: the layers, not the sidechain
      for (let s = 0; s < m; s++) {
        const g = this.level(d, s);
        for (let k = 0; k < LAYERS; k++) for (const ch of d.outs[k]) ch[s] *= g;
      }
      r.left -= m;
      if (r.left > 0) continue;
      if (r.to > 0) { d.ramp = null; continue; }        // in at full
      if (d.playing) d.song.stop();
      Object.assign(d, { song: null, track: null, playing: false, cues: [], ramp: null });
      this.freed = true;
      this.post({ type: 'idle', deck: d.i, frame: this.frame + to });
    }
  }
}
