// The music in the main thread: the graph of Web Audio nodes around the worklet. It is the
// graph of SEEKER's studio with the same values, once per deck, so a section sounds here as its
// link sounds there:
//
//   deck: layer → inserts → duck → fader → pan ─┬→ sum → glue → master (-0.3 dBFS) → output
//         sidechain ─ × −amount ─┘              ├→ space (one room per deck) ─┘
//                                               └→ echo (one per deck) ──────┘
//
// The master is SEEKER's clipper and limiter, without its leveler: every colour has a fixed
// level (index.js, levelOf), on the faders of its deck, so that the sections keep the loudness
// they are written with and the first bar is no louder than the rest. A room belongs to the
// colour, so each deck has one. The conductor in the worklet decides which deck plays which
// piece. Before a piece may begin it asks this mixer to dress the deck for it, and waits for
// the answer.
import { Space, Echo } from '../../vendor/seeker-audio/js/audio/space.js';
import { createEffect } from '../../vendor/seeker-audio/js/audio/fx.js';
import { EFFECTS } from '../../vendor/seeker-audio/js/instruments.js';

const LAYERS = 8, PORTS = LAYERS + 1;      // as in conductor.js, which only the worklet loads
export const PROCESSOR = new URL('./processor.js', import.meta.url);
// Seconds by which the music is heard later than the conductor counts it: the look-ahead of the
// compressor before the master (6 ms in the browsers) and of the master's limiter (3 ms).
export const DELAY = 0.009;

// A deck is dressed while it is silent and may sound a few milliseconds later, so every value
// must be in place at once. SEEKER's own nodes (echo, insert effects) glide to a new value
// whenever the clock of their context has begun to run; they get a view of the context whose
// clock stands at 0, and then set every value exactly, as in a render that is written in advance.
function atOnce(ctx) {
  return new Proxy(ctx, { get(target, key) { if (key === 'currentTime') return 0; const v = target[key]; return typeof v === 'function' ? v.bind(target) : v; } });
}

function put(param, value) { param.cancelScheduledValues(0); param.value = value; }

// An insert effect of a layer: SEEKER's own, from Web Audio nodes or in the worklet. still: the
// view of the context with its clock at 0 (atOnce); a node of the worklet needs the context itself.
function insert(ctx, still, deck, fx, bpm) {
  if (EFFECTS[fx.type].kind !== 'worklet') {
    const e = createEffect(still, fx.type, fx.params);
    e.set(fx.params, bpm);
    return e;
  }
  const node = new AudioWorkletNode(ctx, 'skb-fx', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: { deck, type: fx.type, params: fx.params } });
  // an effect in the worklet runs on until it is told to end, connected or not
  return { input: node, output: node, dispose() { node.port.postMessage({ type: 'end' }); } };
}

// The channel of one layer of one deck.
function strip(ctx, still, node, deck, k, sum, space, echo) {
  const input = ctx.createGain(), duck = ctx.createGain(), side = ctx.createGain(), fader = ctx.createGain();
  const pan = ctx.createStereoPanner(), toSpace = ctx.createGain(), toEcho = ctx.createGain();
  side.gain.value = 0; fader.gain.value = 0; toSpace.gain.value = 0; toEcho.gain.value = 0;
  node.connect(input, deck * PORTS + k, 0);
  node.connect(side, deck * PORTS + LAYERS, 0);
  side.connect(duck.gain);            // the gain of the duck is 1 minus the sidechain times the layer's amount
  input.connect(duck);
  duck.connect(fader); fader.connect(pan); pan.connect(sum);
  pan.connect(toSpace); toSpace.connect(space.input);
  pan.connect(toEcho); toEcho.connect(echo.input);
  let effects = [];
  return {
    // layer: a layer of compile(); null leaves the channel silent and without effects. level: the
    // fixed level of the colour, in dB
    set(layer, bpm, level = 0) {
      input.disconnect();
      for (const e of effects) { e.output.disconnect(); e.dispose(); }
      effects = layer ? layer.fx.filter((f) => f.on).map((f) => insert(ctx, still, deck, f, bpm)) : [];
      let from = input;
      for (const e of effects) { from.connect(e.input); from = e.output; }
      from.connect(duck);
      put(fader.gain, layer ? layer.volume * layer.volume * 1.2 * layer.trim * 10 ** (level / 20) : 0);
      put(pan.pan, layer ? layer.pan : 0);
      put(toSpace.gain, layer ? layer.space * layer.space : 0);
      put(toEcho.gain, layer ? layer.echo * layer.echo * 0.9 : 0);
      put(side.gain, layer ? -layer.sidechain : 0);
    },
  };
}

// Builds the music on a context and returns
//   output          the node behind the master
//   play(track)     this piece is to sound (a piece of compile()): the first at once, any other
//                   from the next beat of the piece that plays
//   prepare(track)  this piece will be asked for soon: the free deck is dressed for it already
//   stop()          nothing is to sound; both decks come to rest
//   piece()         the name of the piece that plays, or null
//   clock()         { time, beat, bpm }: at that time of the context the piece that plays is
//                   heard at that beat; null while nothing plays
//   onchange        called with piece() whenever that changes
//   onerror         called when the worklet has stopped: this music is silent for good
// offline: a render that is written in advance; then `decks` (up to two pieces of compile(), by
// deck) and `script` ([{ at: frame, msg }]) are in place before the first sample, and the
// conductor is told through them alone.
export async function createMusic(ctx, { offline = false, decks = [], script = [] } = {}) {
  await ctx.audioWorklet.addModule(PROCESSOR);
  const messages = decks.map((track, deck) => ({ type: 'load', deck, track })).filter((m) => m.track);
  if (script.length) messages.push({ type: 'script', items: script });
  const node = new AudioWorkletNode(ctx, 'skb-music', {
    numberOfInputs: 0, numberOfOutputs: 2 * PORTS,
    outputChannelCount: Array.from({ length: 2 * PORTS }, (_, k) => (k % PORTS === LAYERS ? 1 : 2)),
    processorOptions: { offline, messages },
  });
  const sum = ctx.createGain(), glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -16; glue.knee.value = 12; glue.ratio.value = 2.2; glue.attack.value = 0.02; glue.release.value = 0.25;
  const master = new AudioWorkletNode(ctx, 'skb-master', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
  sum.connect(glue); glue.connect(master);
  // A processor that throws is stopped by the browser and stays silent: the game is told
  // (onerror), lets this music go and makes it anew.
  node.onprocessorerror = master.onprocessorerror = () => { if (music.onerror) music.onerror(); };
  const still = atOnce(ctx);
  const rigs = [0, 1].map((deck) => {
    const space = new Space(ctx), echo = new Echo(still), toSpace = ctx.createGain();
    space.output.connect(sum);
    toSpace.gain.value = 0.3;
    echo.output.connect(sum);
    echo.output.connect(toSpace); toSpace.connect(space.input);
    return { space, room: '', echo, strips: Array.from({ length: LAYERS }, (_, k) => strip(ctx, still, node, deck, k, sum, space, echo)) };
  });
  const dress = (deck, track) => {
    const rig = rigs[deck], room = `${track.room.size}|${track.room.tone}`;
    // the room at once (it is built in a few milliseconds), and only when it changes: a room
    // built anew loses its reverb
    if (room !== rig.room) { rig.space.prepare(track.room); rig.room = room; }
    rig.echo.set(track.echo, track.bpm);
    rig.strips.forEach((s, k) => s.set(track.layers[k] || null, track.bpm, track.level));
  };
  decks.forEach((track, deck) => { if (track) dress(deck, track); });

  const known = new Map(), wears = [null, null];      // the pieces the game named; the piece each deck is dressed for
  let live = -1, clock = null;
  const send = (msg) => node.port.postMessage(msg);
  const music = {
    output: master,
    onchange: null,
    onerror: null,
    play(track) { known.set(track.name, track); send({ type: 'play', track }); },
    prepare(track) { known.set(track.name, track); send({ type: 'prepare', track }); },
    stop() { send({ type: 'stop' }); },
    piece() { return live >= 0 && wears[live] ? wears[live].name : null; },
    clock() { return clock; },
  };
  const now = (deck) => {
    if (deck === live) return;
    live = deck;
    if (music.onchange) music.onchange(music.piece());
  };
  node.port.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'dress') {
      // the conductor has put a piece into a deck that is silent: dress it, then say so
      const track = known.get(m.name);
      if (!track) return;
      dress(m.deck, track);
      wears[m.deck] = track;
      send({ type: 'ready', deck: m.deck, serial: m.serial });
    } else if (m.type === 'switched') {
      // a piece has begun at that time, on that beat of the song (0 when it begins the song).
      // The reports of the position follow.
      if (wears[m.deck]) clock = { time: m.time + DELAY, beat: m.beat || 0, bpm: wears[m.deck].bpm };
      now(m.deck);
    } else if (m.type === 'tick') {
      clock = m.deck >= 0 ? { time: m.time + DELAY, beat: m.beat, bpm: m.bpm } : null;
      now(m.deck);
    }
  };
  return music;
}
