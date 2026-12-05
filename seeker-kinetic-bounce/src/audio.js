// Sound, all made in the browser with Web Audio: no audio files. The effects of the game are
// made here. The music is the soundtrack in src/music/: SEEKER's synthesizer plays the colour of
// the song for the stage in an audio worklet, and this module tells it what the game is doing.
// Every pitch of an effect is 48 Hz × X / 2^N (the Seeker tuning) and comes from pitch(); the
// effects begin on a grid of the piece that plays. Noise is free. Nothing here changes the run.
// The effects are warm bells (FM), voices, falls and noise, made to sit with the song (spec of
// the soundtrack 2, §8): every power-up sounds one run of bells, the big events step the music
// back for a moment.
import { T } from './tuning.js';
import { biomeOf } from './stages.js';
import { makeRng, rand } from './rng.js';
import { TRACKS, trackFor, byNumber, compile } from './music/index.js';
import { createMusic } from './music/player.js';

// The Seeker palette: 48, 54, 57, 63, 72, 84 Hz, repeating at every octave.
export const RATIOS = [1, 9 / 8, 19 / 16, 21 / 16, 3 / 2, 7 / 4];

// Frequency of a step of the palette. Steps beyond the six move into the next octave.
export function pitch(step, octave = 0) {
  const n = RATIOS.length, i = ((step % n) + n) % n;
  return 48 * RATIOS[i] * 2 ** (octave + Math.floor(step / n));
}

// The chord that greets each biome when a stage begins: three steps of the palette.
export const CHORDS = [[0, 2, 4], [0, 1, 4], [0, 3, 5], [1, 4, 5]];

export const MUSIC_LEVEL = 0.5;       // the music under the effects: half of its full level

// The factor of a step of music or sound, 0 (off) to 4 (full). The steps follow the ear: what
// sounds half as loud is about 10 dB less, so 50 % is -10 dB, 25 % -20 dB, 75 % about -4 dB.
export function volume(step) {
  return step > 0 ? Math.min(1, step / 4) ** (0.5 / Math.log10(2)) : 0;
}
export const GRID_STEPS = 12;
// How much louder each kind of effect sounds than in the set first chosen: in the new song the
// user found them lost, except the power-up (round 27 of the listening samples, C). What comes with
// every jump 8 dB louder, the rare events 4 dB, the power-up as it was.
const TOUCH = ['launch', 'land', 'mote', 'wind', 'bounce', 'kick'];
export function louder(type) { return type === 'powerup' ? 1 : 10 ** ((TOUCH.includes(type) ? 8 : 4) / 20); }

// What is heard in the air of each biome now and then, in the order of the biomes: [steps of
// the palette, octave, seconds between two at least and at most, the kind of bell], or null.
// The Deep drips, the Tundra taps like wood, in the Ice Caves glass rings rarely (never higher
// than the bells of the effects), on the Surface nothing. No noise lies under a run: a steady
// rush under everything was all one heard on a phone, where no music covers it, and it
// disturbed (the user, 2026-11-30).
export const AIRS = [
  [[0, 4, 2], 2, 5, 11, 'drip'],
  [[0, 1, 4], 2, 6, 13, 'wood'],
  [[0, 3, 5], 3, 7, 15, 'glass'],
  null,
];
// The wind of the frozen surface, heard in the intro only: noise through two bands
// [frequency, Q, level], its level moving in gusts. It comes and goes with the time constant
// WIND_FADE: two seconds after the scene stops naming it, it is gone.
export const WIND = { bands: [[420, 0.9, 0.045], [1500, 0.8, 0.014]], gust: 0.7 };
export const WIND_FADE = 0.45;

// The formants of the voices: [frequency, Q, level].
const AH = [[750, 6, 1], [1150, 8, 0.5]];
const OO = [[350, 6, 1], [700, 8, 0.3]];         // the effects begin on a twelfth of a beat of the piece that plays
const HOLD = 1;                       // seconds the music stays dulled after the string let go, at most
const MUSIC_TRIES = 3, MUSIC_AGAIN = 4; // a music that fails is tried this often in all, each time this many seconds later

// The next point at or after t on a grid that starts at origin.
export function quantize(t, origin, grid) {
  return origin + Math.ceil((t - origin) / grid - 1e-9) * grid;
}

// As SEEKER's studio: 48 kHz where the browser allows it.
function browserContext() {
  const Context = window.AudioContext || window.webkitAudioContext;
  try { return new Context({ sampleRate: 48000 }); } catch { return new Context(); }
}

// resume() and suspend() return a promise in browsers; a refusal must not become an unhandled error.
function quiet(p) { if (p && p.catch) p.catch(() => {}); }

// makeMusic: builds the music on a context (createMusic of src/music/player.js).
export function createAudio(makeContext = browserContext, makeMusic = createMusic) {
  const BEAT = T.BEAT / T.TPS, GRID = T.SFX_GRID / T.TPS, r = makeRng(48), pieces = new Map();
  let ctx = null, dead = false, bus = null;
  let on = { music: 1, sound: 1 };                     // the factors of the steps; 0 is off
  let stage = 1, still = false, duck = false, caught = false, applied = '';
  let music = null, loading = false, gone = false;      // gone: the music failed for good and stays silent; the effects go on
  let tries = 0, againAt = 0;                           // how often the music has failed; when it is tried again
  let asked = -1, ahead = 0;                            // what the music was last told: the piece (0: none), the piece to come
  let held = false, freeAt = 0, dull = 0;               // the music holds its breath; when the string let go; where the low-pass stands
  let origin = 0, moteStep = 0;
  let lift = 1;                                         // louder() of the effect being made
  let hush = 1, hushed = 1;                             // the music steps back by this factor (the intro); what was last applied
  let wind = 0, blown = -1, nextDrop = -1, gustAt = 0;  // the wind the scene names (0 to 1) and what was last applied; when the next drop falls; when the wind's level last moved

  // A piece by its number, as the music takes it.
  function piece(n) {
    if (!pieces.has(n)) pieces.set(n, compile(byNumber(n)));
    return pieces.get(n);
  }

  // Runs fn only when there is a working context; any failure makes the game silent for good.
  function safely(fn) {
    if (!ctx || dead) return;
    try { fn(); } catch { dead = true; }
  }

  function build() {
    ctx = makeContext();
    const out = ctx.createDynamicsCompressor(), master = ctx.createGain();
    const level = ctx.createGain(), tone = ctx.createBiquadFilter(), duck = ctx.createGain(), sound = ctx.createGain();
    master.gain.value = 0.8;
    level.gain.value = 0;
    // The low-pass behind the music. Open it stands at half the sample rate, where it lets
    // everything through untouched. Behind it the gain that the big effects duck.
    dull = ctx.sampleRate / 2;
    tone.type = 'lowpass';
    tone.frequency.value = dull; tone.Q.value = 0.5;
    level.connect(tone); tone.connect(duck); duck.connect(master); sound.connect(master);
    master.connect(out); out.connect(ctx.destination);
    // The echo of the effects: a third of a beat, fed back and darkened, into their bus.
    const echo = ctx.createGain(), delay = ctx.createDelay(1), dark = ctx.createBiquadFilter(), back = ctx.createGain(), wet = ctx.createGain();
    delay.delayTime.value = BEAT / 3;
    dark.type = 'lowpass'; dark.frequency.value = 3000;
    back.gain.value = 0.3; wet.gain.value = 0.35;
    echo.connect(sound); echo.connect(delay); delay.connect(dark); dark.connect(back); back.connect(delay); dark.connect(wet); wet.connect(sound);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rand(r) * 2 - 1;
    // The wind: one noise through two bands into the effects' bus, silent until a scene names
    // it. Its source starts only then: a run never has a noise under it.
    const air = ctx.createGain(), blow = ctx.createBufferSource();
    air.gain.value = 0;
    blow.buffer = noise; blow.loop = true;
    for (const [freq, q, lvl] of WIND.bands) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = lvl;
      blow.connect(f); f.connect(g); g.connect(air);
    }
    air.connect(sound);
    bus = { music: level, tone, duck, sound, echo, noise, air, wind: blow, blowing: false };
    origin = ctx.currentTime + GRID;
  }

  // The music is built when it is first wanted: the worklet loads, and the piece of the stage
  // begins as soon as it is there. If it fails to load, or breaks while it plays, it is let go
  // and tried again MUSIC_AGAIN seconds later, MUSIC_TRIES times in all; then it stays silent.
  // Without a worklet it never sounds. Nothing else is touched: the effects go on.
  function load() {
    if (music || loading || gone || !on.music || ctx.currentTime < againAt) return;
    loading = true;
    try {
      makeMusic(ctx).then((made) => {
        loading = false;
        try {
          made.output.connect(bus.music);
          made.onchange = () => safely(apply);
          made.onerror = () => { if (music === made) safely(() => broke(new Error('the worklet stopped'))); };
          music = made;
          follow();
          safely(apply);
        } catch (err) { broke(err, made); }
      }, (err) => { loading = false; broke(err); });
    } catch (err) { loading = false; broke(err); }
  }

  // The music has failed: it is let go, and tried again a little later, if tries are left.
  function broke(err, made = music) {
    try { if (made && made.output) made.output.disconnect(); } catch { /* not connected */ }
    if (made === music) music = null;
    asked = -1; ahead = 0;
    tries++;
    if (!ctx.audioWorklet) tries = MUSIC_TRIES;           // a browser without worklets has no music to try
    if (tries >= MUSIC_TRIES) gone = true; else againAt = ctx.currentTime + MUSIC_AGAIN;
    try { console.warn(`[music] ${gone ? 'silent' : `tried again in ${MUSIC_AGAIN} s`}: ${(err && err.message) || err}`); } catch { /* no console */ }
  }

  // Tells the music what the game is doing: the piece of the stage, the piece of the next
  // stage while the string holds the seeker. Each only when it has changed. The multiplier is
  // not the music's business: it is heard as an effect.
  function follow() {
    if (!music || gone) return;
    try {
      const want = on.music ? trackFor(stage) : 0;
      if (want !== asked) {
        asked = want; ahead = 0;
        if (want) music.play(piece(want)); else music.stop();
      }
      if (want && caught && ahead !== trackFor(stage + 1)) { ahead = trackFor(stage + 1); music.prepare(piece(ahead)); }
    } catch (err) { broke(err); }
  }

  // The piece that sounds, or null.
  function sounding() {
    let name = null;
    try { name = music && !gone ? music.piece() : null; } catch (err) { broke(err); }
    return (name && TRACKS.find((t) => t.name === name)) || null;
  }

  // Moves the low-pass of the music to a frequency within some seconds, from wherever it is.
  function sweep(to, seconds) {
    const p = bus.tone.frequency, now = ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.exponentialRampToValueAtTime(to, now + seconds);
  }

  // Level and brightness of the music follow the settings and the scene: a window in a run
  // steps it back, Stillness dulls it, and while the string holds the seeker it holds its
  // breath. It breathes again when the piece of the new stage begins, or when the string lets
  // go without a new stage.
  function apply() {
    const now = ctx.currentTime, playing = sounding(), want = on.music && !gone && music ? trackFor(stage) : 0;
    if (caught) held = true;
    else if (held) {
      if (freeAt < 0) freeAt = now;
      if (!want || (playing && playing.number === want) || now - freeAt > HOLD) held = false;
    }
    if (caught || !held) freeAt = -1;
    // (every colour has its fixed level on the faders of its deck: the player sets it)
    const key = `${on.music}|${on.sound}|${still}|${duck}|${held}|${hush}`;
    if (key === applied) return;
    applied = key;
    const gain = on.music * MUSIC_LEVEL * (still ? 0.6 : 1) * (duck ? 0.4 : 1) * (held ? 0.7 : 1) * hush;
    bus.music.gain.setTargetAtTime(gain, now, hush !== hushed ? 0.4 : 0.03);      // out of a hush the music rises, it does not jump
    hushed = hush;
    bus.sound.gain.setTargetAtTime(on.sound, now, 0.02);
    const open = ctx.sampleRate / 2, to = still ? 300 : held ? 400 : open;
    if (to === dull) return;
    // the string draws for a beat of the game, and the filter closes with it; it opens in the
    // moment the new piece begins; Stillness comes and goes more slowly
    sweep(to, to === 400 ? BEAT : dull === 400 && to === open ? 0.03 : 0.6);
    dull = to;
  }

  // The air of the place, once per frame. Where the scene names a wind (the surface of the
  // intro) it blows in gusts, and it dies away when the scene names none. Under a run there
  // is no noise: only now and then something small is heard, of the biome of the stage.
  function breathe() {
    const now = ctx.currentTime;
    if (wind > 0 && !bus.blowing && on.sound && ctx.state === 'running') { bus.wind.start(); bus.blowing = true; }
    if (bus.blowing && (wind !== blown || (wind > 0 && now - gustAt >= 0.25))) {
      gustAt = now; blown = wind;
      const gust = 1 + WIND.gust * (Math.sin(now * 0.37) * 0.6 + Math.sin(now * 0.93 + 1.3) * 0.4);
      bus.air.gain.setTargetAtTime(wind * Math.max(0, gust), now, WIND_FADE);
    }
    if (wind > 0) { nextDrop = -1; return; }            // under the wind nothing drips
    const drops = AIRS[biomeOf(stage)];
    if (!drops || ctx.state !== 'running' || !on.sound) return;
    if (nextDrop < 0) nextDrop = now + 3;
    if (now < nextDrop) return;
    const [steps, octave, least, most, kind] = drops, step = steps[Math.floor(rand(r) * steps.length)], pan = rand(r) * 1.2 - 0.6;
    nextDrop = now + least + rand(r) * (most - least);
    lift = 1;
    if (kind === 'drip') bell(now, pitch(step, octave), { dur: 0.28, vol: 0.035, ratio: 3.5, index: 0.5, glide: 0.75, pan });
    else if (kind === 'wood') bell(now, pitch(step, octave), { dur: 0.16, vol: 0.03, ratio: 4, index: 0.5, pan });
    else bell(now, pitch(step, octave), { dur: 1.3, vol: 0.02, ratio: 2, index: 0.4, pan });
  }

  // A gain that rises to vol in `attack` seconds and dies away by t + dur.
  function envelope(g, t, vol, attack, dur) {
    vol *= lift;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
  }

  function note(freq, t, dur, vol, wave, to, attack = 0.005) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave;
    o.frequency.value = freq;
    envelope(g, t, vol, attack, dur);
    o.connect(g); g.connect(to);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // A bell: a sine whose frequency a second one moves (FM), the movement dying away faster than
  // the tone. ratio: the modulator against the note (4 wood, 2 bell, 1 horn); glide: a factor the
  // pitch moves by in the first part of the tone.
  function bell(t, f, { dur = 1, vol = 0.2, ratio = 2, index = 1.2, pan = 0, to = bus.echo, glide = 0 } = {}) {
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner();
    car.frequency.value = f; mod.frequency.value = f * ratio;
    if (glide) {
      car.frequency.setValueAtTime(f, t); car.frequency.exponentialRampToValueAtTime(f * glide, t + dur * 0.4);
      mod.frequency.setValueAtTime(f * ratio, t); mod.frequency.exponentialRampToValueAtTime(f * ratio * glide, t + dur * 0.4);
    }
    depth.gain.setValueAtTime(f * index, t);
    depth.gain.exponentialRampToValueAtTime(f * index * 0.05, t + dur * 0.5);
    mod.connect(depth); depth.connect(car.frequency);
    envelope(g, t, vol, 0.004, dur);
    p.pan.value = pan;
    car.connect(g); g.connect(p); p.connect(to);
    car.start(t); mod.start(t);
    car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }

  // A voice: a saw through the formants of a vowel ("ah" unless told otherwise).
  function voice(t, f, { dur = 0.9, vol = 0.12, attack = 0.12, pan = 0, vowel = AH } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), sum = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = f;
    for (const [fc, q, a] of vowel) {
      const bp = ctx.createBiquadFilter(), ga = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = fc; bp.Q.value = q; ga.gain.value = a;
      o.connect(bp); bp.connect(ga); ga.connect(sum);
    }
    envelope(g, t, vol, attack, dur);
    p.pan.value = pan;
    sum.connect(g); g.connect(p); p.connect(bus.sound);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // A sine falling from one pitch to another.
  function fall(t, from, to, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.8);
    envelope(g, t, vol, 0.01, dur);
    o.connect(g); g.connect(bus.sound);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // Noise through a band-pass, which may glide to another frequency (sweep) and swell in (attack).
  function hiss(t, dur, vol, freq, { q = 0.8, to = bus.sound, sweep = 0, attack = 0 } = {}) {
    vol *= lift;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = bus.noise;
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(to);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  // A big event steps the music back to `depth` for `hold` seconds, from wherever it is.
  function duckMusic(t, depth, hold) {
    const p = bus.duck.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(depth, t, 0.01);
    p.setTargetAtTime(1, t + hold, 0.18);
  }

  // The grid of the effects: a twelfth of a beat of the piece that plays, counted from its
  // beats. While no music plays: the grid of the game, 1/24 s.
  function grid() {
    let c = null;
    try { c = music && !gone ? music.clock() : null; } catch (err) { broke(err); }
    return c ? { origin: c.time - (c.beat * 60) / c.bpm, step: 60 / c.bpm / GRID_STEPS } : { origin, step: GRID };
  }

  // One effect at time t; the parts of an effect lie whole steps of the grid apart.
  function effect(e, t, step) {
    const s = bus.sound;
    lift = louder(e.type);
    if (e.type === 'launch') { hiss(t, 0.16, 0.06, 500, { q: 1.2, sweep: 1400 }); fall(t, pitch(4, 1), pitch(0, 1), 0.12, 0.05); }
    else if (e.type === 'land') {
      bell(t, pitch(e.fresh ? e.chain % 12 : 0, 2), { dur: 0.3, vol: e.fresh ? 0.11 : 0.05, ratio: 4, index: 0.6, to: s });      // wood, higher up the chain
      if (e.clean) bell(t + step, pitch(e.chain % 12, 3), { dur: 0.35, vol: 0.05, ratio: 2, index: 0.6 });      // a clean landing rings an octave up
    }
    else if (e.type === 'mote') { const n = moteStep++; bell(t, pitch(6 + (n % 6), 3), { dur: 0.14, vol: 0.035, ratio: 2, index: 0.3, pan: ((moteStep % 3) - 1) * 0.3, to: s }); }
    else if (e.type === 'wind') bell(t, pitch(Math.min(e.n, 11), 2), { dur: 0.07, vol: 0.05, ratio: 4, index: 0.5, to: s });      // a wound block ticks, higher with every pulse
    else if (e.type === 'powerup') {      // the same run for every power-up: five bells up the palette, from left to right
      [0, 2, 4, 6, 8].forEach((r, i) => bell(t + i * 2 * step, pitch(r, 3), { dur: i === 4 ? 1.1 : 0.45, vol: 0.16, ratio: 2, index: 0.9, pan: -0.3 + i * 0.15 }));
      duckMusic(t, 0.6, 0.45);
    }
    else if (e.type === 'mult') {      // a horn call a fifth up, higher with every level
      bell(t, pitch(e.mult, 2), { dur: 0.3, vol: 0.15, ratio: 1, index: 0.8, to: s });
      bell(t + 3 * step, pitch(e.mult + 4, 2), { dur: 0.55, vol: 0.15, ratio: 1, index: 0.8 });
    }
    else if (e.type === 'swell') {      // a swell comes: a growl that a phone can carry too
      note(48, t, 1.3, 0.18, 'sine', s, 0.6); note(72, t + 4 * step, 1.1, 0.06, 'sine', s, 0.5);
      hiss(t + 5 * step, 1, 0.05, 180); hiss(t + 4 * step, 1.1, 0.05, 380, { q: 1.5, attack: 0.6 });
    }
    else if (e.type === 'flood') note(pitch(0, 1), t, 0.25, e.gap < T.FLOOD_WARN / 2 ? 0.13 : 0.08, 'triangle', s, 0.03);      // a low pulse, louder when it is close
    else if (e.type === 'bounce' || e.type === 'kick') bell(t, pitch(4, 2), { dur: 0.22, vol: 0.12, ratio: 2, index: 0.8, glide: 1.5, to: s });
    else if (e.type === 'crack') hiss(t, 0.07, 0.07, 1800, { q: 2 });
    else if (e.type === 'shatter') { hiss(t, 0.3, 0.12, 1200, { q: 1 }); fall(t, pitch(0, 1), pitch(0, 0), 0.35, 0.22); }
    else if (e.type === 'chill') { hiss(t, 0.25, 0.1, 3200, { q: 2 }); fall(t, pitch(4, 3), pitch(0, 2), 0.4, 0.16); }      // a wisp: the chain breaks, cold and falling
    else if (e.type === 'eaten') bell(t, pitch(2, 3), { dur: 0.1, vol: 0.11, ratio: 3, index: 0.5, to: s });               // a moth eats a light: a small tick
    else if (e.type === 'wake' && e.kind === 'owl') { bell(t, pitch(0, 0), { dur: 0.5, vol: 0.14, ratio: 1.5, index: 1.2, to: s }); bell(t + 0.18, pitch(0, 0), { dur: 0.6, vol: 0.12, ratio: 1.5, index: 1.2, to: s }); for (const d of [0, 0.18]) bell(t + d, pitch(0, 2), { dur: 0.45, vol: 0.09, ratio: 1.5, index: 1.2, to: s }); }      // an owl wakes: two low calls, with a voice above them that a phone can carry
    else if (e.type === 'frost') { hiss(t, 0.45, 0.15, 4200, { q: 3 }); bell(t, pitch(2, 3), { dur: 0.5, vol: 0.11, ratio: 3.5, index: 0.6, to: s }); }      // rime on a rock: a breath and a glassy ring
    else if (e.type === 'lurk') { hiss(t, 0.7, 0.12, 320, { q: 1.2 }); hiss(t, 0.6, 0.07, 700, { q: 1.2 }); fall(t, pitch(0, 1), pitch(0, 0), 0.6, 0.2); fall(t, pitch(4, 2), pitch(0, 1), 0.5, 0.12); }      // something comes out of the fog: dark, and falling; its upper voice carries on a phone
    else if (e.type === 'slip') fall(t, pitch(2, 2), pitch(0, 1), 0.25, 0.12);                                             // he slips
    else if (e.type === 'beam' && e.state === 'warn') bell(t, pitch(0, 2), { dur: 0.6, vol: 0.16, ratio: 2, index: 1.5, glide: 2, to: s });      // an observer gathers its light: a tone that rises
    else if (e.type === 'beam') { hiss(t, 0.5, 0.11, 900, { q: 2 }); bell(t, pitch(0, 1), { dur: 0.7, vol: 0.12, ratio: 1, index: 2.5, to: s }); }      // and fires
    else if (e.type === 'inhale') hiss(t, 1.2, 0.11, 700, { q: 0.7 });                                                     // an opi breathes in
    else if (e.type === 'wake') fall(t, pitch(4, 3), pitch(2, 2), 0.3, 0.14);                                              // a hawk has seen him: a cry that falls
    else if (e.type === 'fuse') { hiss(t, 0.32, 0.06, 2400, { q: 0.7, sweep: 5200, attack: 0.03 }); bell(t, pitch(4, 3), { dur: 0.1, vol: 0.04, ratio: 4, index: 0.4, to: s }); }      // a bomb is lit: a hiss
    else if (e.type === 'tick') {      // its fuse ticks: wood and a click, a step higher every four ticks
      bell(t, pitch(5 + Math.min(4, Math.floor(e.n / 4)), 3), { dur: 0.06, vol: 0.075, ratio: 4, index: 0.9, to: s });
      hiss(t, 0.02, 0.05, 3600, { q: 2 });
    }
    else if (e.type === 'blast') {      // it blows up: a low boom, a fall and a burst of noise; the music steps back
      note(48, t, 0.9, 0.3, 'sine', s, 0.004);
      fall(t, pitch(0, 1), pitch(0, 0), 0.5, 0.26);
      hiss(t, 0.7, 0.18, 900, { q: 0.6, sweep: 140 });
      duckMusic(t, 0.5, 0.4);
    }
    else if (e.type === 'geyser') hiss(t, 0.5, 0.1, 250, { q: 1, sweep: 1200, attack: 0.15 });
    else if (e.type === 'hurt') {
      fall(t, pitch(2, 1), pitch(0, 0), 0.45, 0.28);
      bell(t, pitch(2, 3), { dur: 0.4, vol: 0.12, ratio: 1, index: 2, glide: 27 / 64, to: s });
      hiss(t, 0.2, 0.08, 400, { q: 0.7 });
      duckMusic(t, 0.5, 0.35);
    }
    else if (e.type === 'shell') { for (const r of [0, 4]) bell(t, pitch(r, 2), { dur: 0.9, vol: 0.13, ratio: 2, index: 1.6 }); bell(t + 2 * step, pitch(4, 3), { dur: 0.7, vol: 0.09, ratio: 2, index: 1 }); hiss(t, 0.12, 0.05, 900); }
    else if (e.type === 'catch') { [0, 4, 8].forEach((r, i) => voice(t, pitch(r, 2), { dur: 0.8, vol: 0.1, attack: 0.25, pan: (i - 1) * 0.35 })); note(pitch(0, 1), t, 0.7, 0.12, 'sine', s, 0.2); }
    else if (e.type === 'stage') {
      CHORDS[biomeOf(e.stage)].forEach((k, i) => bell(t, pitch(k, 2), { dur: 1.6, vol: 0.13, ratio: 2, index: 1.2, pan: (i - 1) * 0.35 }));
      [0, 4].forEach((r, i) => voice(t + 2 * step, pitch(r, 3), { dur: 1.3, vol: 0.08, attack: 0.3, pan: i ? 0.3 : -0.3 }));
      fall(t, pitch(0, 1), pitch(0, 0), 0.6, 0.25);
      duckMusic(t, 0.6, 0.8);
    }
    else if (e.type === 'rift') {       // the intro: the ice breaks open, a low boom and its cracking
      note(48, t, 1.4, 0.26, 'sine', s, 0.02); fall(t, pitch(0, 2), pitch(0, 0), 0.9, 0.2);
      [0, 0.22, 0.47, 0.71, 0.98].forEach((d, i) => hiss(t + d, 0.12, 0.12, 1400 + i * 300, { q: 2 }));
      hiss(t, 1.3, 0.1, 300, { q: 0.7, sweep: 900, attack: 0.1 });
      duckMusic(t, 0.5, 1);
    }
    else if (e.type === 'call') {       // the scarab comes, three bells of the run of the power-ups
      [0, 4, 8].forEach((k, i) => bell(t + i * 3 * step, pitch(k, 3), { dur: i === 2 ? 1.2 : 0.5, vol: 0.1, ratio: 2, index: 0.9, pan: -0.2 + i * 0.2 }));
    }
    else if (e.type === 'leap') { hiss(t, 0.9, 0.09, 1400, { q: 0.8, sweep: 220, attack: 0.1 }); fall(t, pitch(4, 2), pitch(0, 1), 0.8, 0.12); }      // he leaps into the rift
    else if (e.type === 'arrive') {     // and is set down: the chord of the Deep, and two voices over it
      CHORDS[0].forEach((k, i) => bell(t, pitch(k, 2), { dur: 1.8, vol: 0.11, ratio: 2, index: 1.2, pan: (i - 1) * 0.35 }));
      [0, 4].forEach((k, i) => voice(t + 2 * step, pitch(k, 3), { dur: 1.5, vol: 0.07, attack: 0.35, pan: i ? 0.3 : -0.3 }));
    }
    else if (e.type === 'gameover') {
      [4, 2, 0].forEach((r, i) => bell(t + i * 8 * step, pitch(r, 2), { dur: i === 2 ? 2 : 0.6, vol: 0.13, ratio: 1, index: 0.7 }));
      [0, 2, 4].forEach((r, i) => voice(t + 16 * step, pitch(r, 2), { dur: 1.8, vol: 0.07, attack: 0.4, vowel: OO, pan: (i - 1) * 0.3 }));
      duckMusic(t, 0.45, 2);
    }
  }

  return {
    // Call on the first input: browsers only allow sound after a gesture.
    resume() {
      if (dead) return;
      try {
        if (!ctx) build();
        if (ctx.state !== 'running') quiet(ctx.resume());   // also Safari's 'interrupted'
        load();
        follow();
        apply();
      } catch { dead = true; }
    },
    set(settings) {
      on = { music: volume(settings.music), sound: volume(settings.sound) };
      safely(() => { load(); follow(); apply(); });
    },
    // Once per frame, what the game shows: the stage, Stillness, a window over a run (duck),
    // the string holding the seeker. (The multiplier is not the music's business.)
    // hush: the music steps back by this factor (the intro, until the seeker lands); wind: how
    // strongly the wind of the surface blows, 0 to 1 (the intro; without it: none).
    scene(s) {
      stage = s.stage; still = s.still; duck = s.duck; caught = s.caught;
      hush = s.hush ?? 1; wind = Math.max(0, Math.min(1, s.wind ?? 0));
      safely(() => { load(); follow(); apply(); breathe(); });      // load(): a music that failed is tried again when its time has come
    },
    // The sounds of the menus, in the voice of the bells: the choice moves ('move': a tap of
    // wood), an item is chosen ('pick': two bells upward), a window is left ('back': two downward).
    ui(kind) {
      if (!on.sound) return;
      safely(() => {
        if (ctx.state !== 'running') return;
        const t = ctx.currentTime, s = bus.sound;
        lift = 1;
        if (kind === 'move') bell(t, pitch(4, 2), { dur: 0.07, vol: 0.06, ratio: 4, index: 0.5, to: s });
        else if (kind === 'pick') { bell(t, pitch(0, 3), { dur: 0.2, vol: 0.07, ratio: 2, index: 0.7, to: s }); bell(t + 0.07, pitch(4, 3), { dur: 0.4, vol: 0.07, ratio: 2, index: 0.7 }); }
        else if (kind === 'back') { bell(t, pitch(4, 2), { dur: 0.2, vol: 0.06, ratio: 2, index: 0.7, to: s }); bell(t + 0.07, pitch(0, 2), { dur: 0.35, vol: 0.06, ratio: 2, index: 0.7 }); }
      });
    },
    // The sounds of one tick's events, on the grid.
    events(events) {
      if (!events.length || !on.sound) return;
      safely(() => {
        if (ctx.state !== 'running') return;          // a halted clock would pile every sound onto one moment
        const g = grid(), t = quantize(ctx.currentTime, g.origin, g.step);
        for (const e of events) effect(e, e.type === 'tick' ? ctx.currentTime : t, g.step);      // the ticks of a fuse keep their own quickening rhythm
      });
    },
    // A hidden tab: all sound stops, the music where it is. Back in view: it goes on from
    // there. Neither builds a context.
    sleep() { safely(() => { if (ctx.state === 'running') quiet(ctx.suspend()); }); },
    wake() { safely(() => { if (ctx.state !== 'running') quiet(ctx.resume()); }); },
  };
}
