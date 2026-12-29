// Two natures at once: twenty-eight gifts, one for each two of the eight, there while you have at least a little of
// both. None of them makes you better at anything. Each changes one thing about how the world treats you.
//
//   pairsOf(self) -> [entry]   held now, strongest first; at most three, one more for every two buttons on the coat, never over five
//   modsOf(self)  -> { every modifier }   one frozen object until who you are changes, so it may be asked for every frame
//
// They are all made of the few modifiers in NONE. Where two held pairs have the same one, the stronger pair decides.
//
//   modifier  nothing is   what it is, and who does it
//   ---- done here in the project already: seeker/controller.js
//   skim      0            1: water bears you while you keep moving. 2: only while you run, and then you are faster on it
//   breach    0            1: swim up fast and you leave the water like a fish
//   coil      0            1: stand still a while (1.6 s) and the next jump goes over the trees. Says 'coil' {} once when it is ready
//   soar      0            1: run downhill and after a moment the ground lets go of you. Says 'soar' { on }
//   again     0            1: one more jump, taken in the air. Says 'jump' { again: true }
//   fall      1            how fast you may fall, of the usual. Hold down to drop as always
//   mind      1            how much you are noticed, of the usual: it is in player.hush. A step says { soft: true } below 1
//   ---- to be read where these things happen
//   sky       ''           'rain' | 'clear' | 'bolt': what the weather does when you ring outward, for about 90 s
//   reach     1            how far a ring outward carries, times this
//   stop      0            seconds that everything which walks here stands still after a ring outward
//   glimmer   0            within so many meters what is buried shows its place without a ring
//   thin      0            within so many meters things from elsewhere come through without a ring
//   print     ''           'flower' | 'ember': what your footsteps leave behind, on every 'step' outside
//   bite      1            how long one waits for a fish, times this. 0: it bites as the line touches the water
//   grow      1            how fast what you planted comes up, times this
//   twice     0            1: whatever you gather comes as two
//   hours     1            how fast time runs while you sit, times this. Below nought it runs back
//   night     0            0..1 how much of the dark you see through
//   follow    0            how many small ones come along behind you
import { NAME, N, TOUCHED, STILL, TIDE, EMBER, HAZE, GALE, GLASS, LOAM, SPARK } from './tones.js';

export const NONE = Object.freeze({ skim: 0, breach: 0, coil: 0, soar: 0, again: 0, fall: 1, mind: 1, sky: '', reach: 1, stop: 0, glimmer: 0, thin: 0, print: '', bite: 1, grow: 1, twice: 0, hours: 1, night: 0, follow: 0 });

export const PAIRS = [
  [STILL, TIDE, 'Easy fishing', 'Fish bite at once.', { bite: 0 }],
  [STILL, EMBER, 'Fast day', 'When you sit, time runs fast.', { hours: 6 }],
  [STILL, HAZE, 'Invisible', 'Animals do not see you.', { mind: 0.1 }],
  [STILL, GALE, 'Big ring', 'Your ring reaches twice as far.', { reach: 2 }],
  [STILL, GLASS, 'Stop', 'When you ring, animals stand still for some seconds.', { stop: 9 }],
  [STILL, LOAM, 'Hidden things', 'Hidden things in the ground shine when you are near.', { glimmer: 34 }],
  [STILL, SPARK, 'Super jump', 'Stand still for a moment. Your next jump is very high.', { coil: 1 }],
  [TIDE, EMBER, 'Time back', 'When you sit, time runs back.', { hours: -6 }],
  [TIDE, HAZE, 'Rain', 'When you ring, it starts to rain.', { sky: 'rain' }],
  [TIDE, GALE, 'Water jump', 'Swim up fast to jump out of the water.', { breach: 1 }],
  [TIDE, GLASS, 'Water walk', 'You can walk on water while you move. Fish bite sooner.', { skim: 1, bite: 0.2 }],
  [TIDE, LOAM, 'Fast plants', 'What you plant grows fast.', { grow: 15 }],
  [TIDE, SPARK, 'Water run', 'You can run on water. If you stop, you sink.', { skim: 2 }],
  [EMBER, HAZE, 'Small friends', 'Small animals walk with you.', { follow: 3 }],
  [EMBER, GALE, 'Fire steps', 'Your steps burn for a while.', { print: 'ember' }],
  [EMBER, GLASS, 'Night eyes', 'You can see in the dark.', { night: 1 }],
  [EMBER, LOAM, 'Flower steps', 'Flowers grow where you walk.', { print: 'flower' }],
  [EMBER, SPARK, 'Lightning', 'When you ring, lightning comes.', { sky: 'bolt' }],
  [HAZE, GALE, 'Quiet steps', 'Animals notice you later.', { mind: 0.35 }],
  [HAZE, GLASS, 'Strange eyes', 'You see strange things more often.', { thin: 45 }],
  [HAZE, LOAM, 'Soft landing', 'You fall slowly.', { fall: 0.14 }],
  [HAZE, SPARK, 'Far lights', 'You see lights over hidden things from far away.', { glimmer: 90 }],
  [GALE, GLASS, 'No fog', 'When you ring, the fog goes away.', { sky: 'clear' }],
  [GALE, LOAM, 'Double jump', 'You can jump once more in the air.', { again: 1 }],
  [GALE, SPARK, 'Take off', 'Run down a hill to fly.', { soar: 1 }],
  [GLASS, LOAM, 'Two for one', 'When you pick something, you get two.', { twice: 1 }],
  [GLASS, SPARK, 'Night stop', 'You see better in the dark. When you ring, animals stop for a moment.', { night: 0.7, stop: 4 }],
  [LOAM, SPARK, 'Many friends', 'Many small animals walk with you.', { follow: 7 }],
].map(([a, b, name, line, mods]) => Object.freeze({ a, b, id: `${NAME[a]}+${NAME[b]}`.toLowerCase(), name, line, mods: Object.freeze(mods) }));

const AT = new Array(N * N).fill(null); for (const p of PAIRS) AT[p.a * N + p.b] = AT[p.b * N + p.a] = p;
export const pairAt = (a, b) => AT[a * N + b];                 // the gift of two natures, in either order
export const mostPairs = (self) => Math.min(5, 3 + ((self?.buttons?.length || 0) >> 1));

const EMPTY = Object.freeze([]), memo = new WeakMap(), amount = (self, t) => (self.have ? self.have(t) : self.chord[t]);
// everything is worked out again only when one of the eight amounts is not what it was. Asking costs eight comparisons
function known(self) {
  if (!self?.chord) return null; let m = memo.get(self), same = !!m; if (!m) memo.set(self, m = { was: new Float64Array(N), most: 0, pairs: EMPTY, mods: NONE });
  const most = mostPairs(self); if (m.most !== most) same = false; m.most = most; for (let t = 0; t < N; t++) { const v = amount(self, t); if (m.was[t] !== v) { m.was[t] = v; same = false; } } if (same) return m;
  const L = []; for (const p of PAIRS) { const x = m.was[p.a], y = m.was[p.b]; if (x >= TOUCHED && y >= TOUCHED) L.push([x * y, p]); }
  m.pairs = Object.freeze(L.sort((x, y) => y[0] - x[0]).slice(0, most).map((x) => x[1])); if (!m.pairs.length) { m.mods = NONE; return m; }
  const o = { ...NONE }; for (let i = m.pairs.length - 1; i >= 0; i--) Object.assign(o, m.pairs[i].mods); m.mods = Object.freeze(o); return m;      // the strongest last, so that it decides
}
export const pairsOf = (self) => known(self)?.pairs || EMPTY;
export const modsOf = (self) => known(self)?.mods || NONE;
