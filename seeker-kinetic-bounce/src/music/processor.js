// The entry of the audio worklet. Three processors:
//   skb-music   the conductor with its two decks: per deck a stereo output for each layer and a
//               mono sidechain output
//   skb-fx      one of SEEKER's worklet effects, inserted on a layer of a deck. It runs until
//               the mixer tells it to end ({ type: 'end' }): then the browser may drop it
//   skb-master  SEEKER's soft clipper and look-ahead limiter (-0.3 dBFS). Not its leveler:
//               every colour has a fixed level (spec of the soundtrack 2, §7)
// The effects and the master are SEEKER's own code, used unchanged. Its own entry
// (worklet/processor.js) is not used: it gives every song of a page the same tempo and beat,
// and this game plays two songs with two tempi during a change. Here every deck has its own.
import { Conductor, STATES } from './conductor.js';
import { WORKLET_EFFECTS, Limiter, masterClip } from '../../vendor/seeker-audio/worklet/dsp/effects.js';

const TICK = 1 / 30;      // seconds between two reports of the position

class Music extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = options.processorOptions || {};
    // what the conductor reports with a frame of its own count also gets the time of the context
    this.base = null;      // the time of the context at the conductor's frame 0
    this.conductor = new Conductor(sampleRate, (m) => this.port.postMessage(m.frame === undefined ? m : { ...m, time: (this.base ?? currentTime) + m.frame / sampleRate }));
    // a render that is written in advance brings its messages along, so they are in place
    // before the first sample
    for (const m of o.messages || []) this.conductor.handle(m);
    this.quiet = !!o.offline;
    this.last = -1;
    this.port.onmessage = (e) => this.conductor.handle(e.data);
  }

  process(_inputs, outputs) {
    const n = outputs[0][0].length;
    this.base = currentTime - this.conductor.frame / sampleRate;
    this.conductor.render(outputs, n);
    if (!this.quiet && currentTime - this.last >= TICK) {
      this.last = currentTime;
      this.port.postMessage({ type: 'tick', time: currentTime + n / sampleRate, ...this.conductor.position() });
    }
    return true;
  }
}

class Fx extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = options.processorOptions || {};
    this.state = STATES[o.deck] || STATES[0];
    this.Effect = WORKLET_EFFECTS[o.type];
    this.fx = this.Effect ? new this.Effect(sampleRate, this.state) : null;
    if (this.fx && o.params) this.fx.setParams(o.params);
    this.silence = new Float32Array(128);
    this.ended = false;
    this.port.onmessage = (e) => { if (e.data && e.data.type === 'end') this.ended = true; };
  }

  process(inputs, outputs) {
    if (this.ended) return false;
    const out = outputs[0], outL = out[0], outR = out[1] || out[0], n = outL.length;
    if (this.silence.length < n) this.silence = new Float32Array(n);
    const inL = (inputs[0] && inputs[0][0]) || this.silence, inR = (inputs[0] && inputs[0][1]) || inL;
    if (!this.fx) { outL.set(inL); if (outR !== outL) outR.set(inR); return true; }
    this.fx.process(inL, inR, outL, outR, n);
    // a sample that is no number would stay in the browser's filters behind this effect for
    // good: drop the block and begin the effect afresh (as SEEKER does)
    for (let i = 0; i < n; i++) {
      if (!(Math.abs(outL[i]) + Math.abs(outR[i]) < 64)) {
        outL.fill(0);
        if (outR !== outL) outR.fill(0);
        const params = this.fx.params;
        this.fx = new this.Effect(sampleRate, this.state);
        this.fx.setParams(params);
        break;
      }
    }
    return true;
  }
}

class Master extends AudioWorkletProcessor {
  constructor() {
    super();
    this.limiter = new Limiter(sampleRate);
  }

  process(inputs, outputs) {
    const out = outputs[0], outL = out[0], outR = out[1] || out[0], n = outL.length, input = inputs[0];
    if (input && input[0]) {
      outL.set(input[0]);
      outR.set(input[1] || input[0]);
      for (let i = 0; i < n; i++) {
        if (!(Math.abs(outL[i]) < 64)) outL[i] = 0;
        if (!(Math.abs(outR[i]) < 64)) outR[i] = 0;
      }
    } else { outL.fill(0); outR.fill(0); }
    masterClip(outL, outR, n);
    this.limiter.process(outL, outR, n);
    return true;
  }
}

registerProcessor('skb-music', Music);
registerProcessor('skb-fx', Fx);
registerProcessor('skb-master', Master);
