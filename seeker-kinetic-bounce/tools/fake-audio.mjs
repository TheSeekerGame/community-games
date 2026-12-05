// A sound context made of fakes, for the tests of src/audio.js and src/music/player.js. It
// plays nothing, but it keeps the graph (who is connected to whom), every value and every
// scheduled change of a parameter, and it runs the real entry of the audio worklet
// (src/music/processor.js) with the real conductor: time passes when a test calls run().
// Messages between the main thread and the worklet travel between two blocks of 128 samples.
// For the tests; not part of the game. It sets globals (AudioWorkletNode and those of a worklet).

const REGISTERED = new Map();      // the processors the worklet's entry has registered
const CONTEXTS = new WeakSet();    // the contexts made here
let port = null;                   // the port of the processor that is being made

globalThis.AudioWorkletProcessor = class { constructor() { this.port = port; } };
globalThis.registerProcessor = (name, C) => REGISTERED.set(name, C);
// as in a browser: a node of the worklet takes a context itself, nothing that only looks like one
globalThis.AudioWorkletNode = function (ctx, name, options) {
  if (!CONTEXTS.has(ctx)) throw new TypeError('AudioWorkletNode: parameter 1 is not a context');
  return ctx.worklet(name, options);
};

// worklet: 'real' runs the processors; 'none': the browser has no worklets; 'broken': the module
// does not load. time: the clock at the start.
export function fakeContext({ sampleRate = 48000, worklet = 'real', time = 0 } = {}) {
  const BLOCK = 128;
  let ids = 0, owed = 0;           // owed: the part of a block that run() has not rendered yet
  const toWorklet = [], toMain = [], hosted = [];
  const ctx = {
    sampleRate, currentTime: time, state: 'suspended',
    nodes: [],                      // every node made, in order
    calls: [],                      // every scheduled change of a parameter: { node, param, how, to, at, over }
    log: { osc: [], noise: 0 },     // oscillators that were made, and how many noises were started
    heard: [],                      // per block that was run: { time, peak: [deck 0, deck 1] }
    music: null,                    // the node of the conductor, once it is made; music.sent: the messages it got
    resume() { ctx.state = 'running'; return Promise.resolve(); },
    suspend() { ctx.state = 'suspended'; return Promise.resolve(); },
  };

  const param = (owner, name, value) => {
    const note = (how, to, at, over) => { ctx.calls.push({ node: owner.label, kind: owner.kind, param: name, how, to, at, over, from: p.value }); p.value = to; };
    const p = {
      owner, name, value, inputs: [], isParam: true,
      setValueAtTime(v, at) { note('set', v, at, 0); },
      linearRampToValueAtTime(v, at) { note('line', v, at, at - ctx.currentTime); },
      exponentialRampToValueAtTime(v, at) { note('curve', v, at, at - ctx.currentTime); },
      setTargetAtTime(v, at, constant) { note('target', v, at, constant); },
      cancelScheduledValues() {},
    };
    return p;
  };
  const node = (kind, params = {}, extra = {}) => {
    const n = {
      id: ++ids, kind, label: `${kind}#${ids}`, out: [], started: false, stopped: false,
      connect(dest, output = 0, input = 0) { n.out.push({ dest, output, input }); if (dest.isParam) dest.inputs.push(n); return dest; },
      disconnect() { for (const c of n.out) if (c.dest.isParam) c.dest.inputs = c.dest.inputs.filter((x) => x !== n); n.out = []; },
      start() { n.started = true; }, stop() { n.stopped = true; },
      ...extra,
    };
    for (const [name, value] of Object.entries(params)) n[name] = param(n, name, value);
    ctx.nodes.push(n);
    return n;
  };
  CONTEXTS.add(ctx);
  ctx.destination = node('destination');
  ctx.createGain = () => node('gain', { gain: 1 });
  ctx.createDynamicsCompressor = () => node('compressor', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 });
  ctx.createStereoPanner = () => node('panner', { pan: 0 });
  ctx.createConvolver = () => node('convolver', {}, { buffer: null });
  ctx.createDelay = () => node('delay', { delayTime: 0 });
  ctx.createBiquadFilter = () => node('biquad', { frequency: 350, Q: 1, detune: 0, gain: 0 }, { type: 'lowpass' });
  ctx.createChannelMerger = () => node('merger');
  ctx.createWaveShaper = () => node('shaper', {}, { curve: null, oversample: 'none' });
  ctx.createBuffer = (channels, length) => ({ length, getChannelData: () => new Float32Array(Math.min(length, 64)) });
  ctx.createBufferSource = () => node('noise', {}, { buffer: null, start() { ctx.log.noise++; } });
  ctx.createOscillator = () => {
    const o = node('oscillator', { frequency: 440 }, { type: 'sine', at: null, start(t) { o.started = true; o.at = t ?? ctx.currentTime; } });
    ctx.log.osc.push(o);
    return o;
  };

  if (worklet !== 'none') {
    ctx.audioWorklet = {
      async addModule(url) {
        if (worklet === 'broken') throw new Error('The module of the worklet did not load');
        globalThis.sampleRate = sampleRate;
        await import(url);
      },
    };
  }
  // A node of the worklet, with the real processor behind it.
  ctx.worklet = (name, options = {}) => {
    const C = REGISTERED.get(name);
    if (!C) throw new Error(`No processor "${name}" is registered`);
    const n = node(`worklet:${name}`, {}, { options, sent: [], ended: false });
    n.port = { onmessage: null, postMessage(m) { n.sent.push(m); toWorklet.push({ n, m: structuredClone(m) }); } };
    port = { onmessage: null, postMessage(m) { toMain.push({ n, m: structuredClone(m) }); } };
    globalThis.sampleRate = sampleRate; globalThis.currentTime = ctx.currentTime; globalThis.currentFrame = Math.round(ctx.currentTime * sampleRate);
    n.processor = new C({ processorOptions: structuredClone(options.processorOptions || {}) });
    if (name === 'skb-music') ctx.music = n;
    hosted.push(n);
    return n;
  };
  // Messages travel, in both directions, until none is on its way.
  ctx.deliver = () => {
    for (let round = 0; round < 1000 && (toWorklet.length || toMain.length); round++) {
      for (const { n, m } of toWorklet.splice(0)) if (n.processor.port.onmessage) n.processor.port.onmessage({ data: m });
      for (const { n, m } of toMain.splice(0)) if (n.port.onmessage) n.port.onmessage({ data: m });
    }
  };
  // Lets time pass. While the context does not run, only messages travel.
  ctx.run = (seconds) => {
    ctx.deliver();
    if (ctx.state !== 'running') return;
    owed += (seconds * sampleRate) / BLOCK;
    for (; owed >= 1 - 1e-9; owed--) {
      globalThis.sampleRate = sampleRate; globalThis.currentTime = ctx.currentTime; globalThis.currentFrame = Math.round(ctx.currentTime * sampleRate);
      for (const n of hosted) {
        if (n.ended) continue;
        if (n.kind !== 'worklet:skb-music') { if (n.kind === 'worklet:skb-fx' && !n.processor.process([[]], [[new Float32Array(BLOCK), new Float32Array(BLOCK)]])) n.ended = true; continue; }
        const outputs = n.options.outputChannelCount.map((channels) => Array.from({ length: channels }, () => new Float32Array(BLOCK)));
        n.processor.process([], outputs);
        const peak = [0, 0], half = outputs.length / 2;
        outputs.forEach((o, k) => { for (const ch of o) for (const v of ch) if (Math.abs(v) > peak[k < half ? 0 : 1]) peak[k < half ? 0 : 1] = Math.abs(v); });
        ctx.heard.push({ time: ctx.currentTime, peak });
      }
      ctx.currentTime += BLOCK / sampleRate;
      ctx.deliver();
    }
  };
  // The loudest sample of a deck between two times of the clock.
  ctx.peak = (deck, from, to) => ctx.heard.reduce((p, h) => (h.time >= from && h.time < to ? Math.max(p, h.peak[deck]) : p), 0);
  return ctx;
}
