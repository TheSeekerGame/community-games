// A run as its inputs: the tape. The simulation is deterministic (the same seed and the same
// input on every tick give the same run, in every browser: trig.js), so whoever holds the
// tape can play the run again and see for himself what it came to. The lists of the best
// rest on that: nobody can enter a number he has not played.
import { createRun, step } from './sim.js';

// The longest run a tape may hold, in ticks (three hours), and the longest tape as text.
export const MAX_TICKS = 96 * 60 * 180, MAX_TEXT = 48000;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// A tape is a list of spans: [input, ticks]. An input is three bits: the button went down (1),
// it is held (2), a pause took it away (4).
export function makeTape() { return { spans: [], ticks: 0 }; }

export function codeOf(input) {
  return input ? (input.press ? 1 : 0) | (input.hold ? 2 : 0) | (input.drop ? 4 : 0) : 0;
}

const INPUTS = Array.from({ length: 8 }, (_, c) => ({ press: !!(c & 1), hold: !!(c & 2), drop: !!(c & 4) }));

export function record(tape, input) {
  const code = codeOf(input), last = tape.spans[tape.spans.length - 1];
  if (last && last[0] === code) last[1]++; else tape.spans.push([code, 1]);
  tape.ticks++;
}

// The tape as text: every span as one number (ticks × 8 + input) in groups of seven bits, low
// group first, the eighth bit saying that more follows; the bytes in the letters of base64url.
export function pack(tape) {
  const bytes = [];
  for (const [code, n] of tape.spans) {
    let v = n * 8 + code;
    while (v >= 128) { bytes.push(v % 128 + 128); v = Math.floor(v / 128); }
    bytes.push(v);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += B64[a >> 2] + B64[(a & 3) << 4 | (b ?? 0) >> 4];
    if (b !== undefined) out += B64[(b & 15) << 2 | (c ?? 0) >> 6];
    if (c !== undefined) out += B64[c & 63];
  }
  return out;
}

// The tape of a text, or null when the text is none: foreign letters, a span of no ticks, a
// number that never ends, or more ticks than a tape may hold.
export function unpack(text) {
  if (typeof text !== 'string' || !text.length || text.length > MAX_TEXT || text.length % 4 === 1) return null;
  const bytes = [];
  for (let i = 0; i < text.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => (i + k < text.length ? B64.indexOf(text[i + k]) : -2));
    if (v.includes(-1)) return null;
    bytes.push(v[0] << 2 | v[1] >> 4);
    if (v[2] >= 0) bytes.push((v[1] & 15) << 4 | v[2] >> 2);
    if (v[3] >= 0) bytes.push((v[2] & 3) << 6 | v[3]);
  }
  const tape = makeTape();
  let v = 0, scale = 1;
  for (const b of bytes) {
    v += (b & 127) * scale;
    if (b & 128) { scale *= 128; if (scale > 268435456) return null; continue; }
    const n = Math.floor(v / 8);
    if (n < 1) return null;
    tape.spans.push([v % 8, n]);
    tape.ticks += n;
    if (tape.ticks > MAX_TICKS) return null;
    v = 0; scale = 1;
  }
  return scale === 1 && tape.spans.length ? tape : null;
}

// Plays a tape. A climb ends when the last heart is gone, a sprint when the last string has
// caught the seeker; the tape must end on that very tick, neither sooner nor later. Returns
// what the run came to ({ score, height, stage } or { time, hits }), or null when the tape is
// not that of a whole run.
export function replay(seed, sprint, tape) { return player(seed, sprint, tape)(); }

// The same in goes, for whoever must not be held up by a long tape (a tape may hold three
// hours): play(n) plays at most n ticks more. It returns undefined while the tape has not come
// to its end, then what replay() returns, and the same whenever it is asked again.
export function player(seed, sprint, tape) {
  const st = createRun(seed, { sprint });
  const last = tape.spans.length - 1;
  let s = 0, i = 0, over = false, out = null;             // the span and the tick in it that come next
  const ends = (what) => { over = true; out = what; return out; };
  return function play(n = Infinity) {
    if (over) return out;
    for (; s <= last; s++, i = 0) {
      const [code, len] = tape.spans[s], input = INPUTS[code];
      for (; i < len; i++) {
        if (n-- <= 0) return undefined;
        const end = s === last && i === len - 1;
        for (const e of step(st, input)) {
          if (e.type === 'finish') return ends(end ? { time: e.time, hits: e.hits } : null);      // only a sprint finishes
          if (e.type === 'gameover') return ends(end && !sprint ? { score: e.score, height: e.height, stage: e.stage } : null);
        }
      }
    }
    return ends(null);
  };
}
