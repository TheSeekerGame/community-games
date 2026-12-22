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
  [STILL, TIDE, 'Slack water', 'The fish were waiting. Something bites before the hook has sunk.', { bite: 0 }],
  [STILL, EMBER, 'Long afternoon', 'Sit down, and the sun hurries past without you.', { hours: 6 }],
  [STILL, HAZE, 'Nobody there', 'Your steps make no sound. Whatever lives here looks straight through you.', { mind: 0.1 }],
  [STILL, GALE, 'Held breath', 'Ring, and it goes twice as far as it should.', { reach: 2 }],
  [STILL, GLASS, 'Photograph', 'Ring, and everything that walks stands still until it has passed.', { stop: 9 }],
  [STILL, LOAM, 'Old ground', 'What is buried shows a little light when you walk near it.', { glimmer: 34 }],
  [STILL, SPARK, 'Wound spring', 'Stand still for a moment. The next jump goes over the trees.', { coil: 1 }],
  [TIDE, EMBER, 'Ebbing day', 'Sit down, and the sun goes back the way it came.', { hours: -6 }],
  [TIDE, HAZE, 'Small rain', 'Ring, and it begins to rain.', { sky: 'rain' }],
  [TIDE, GALE, 'Flying fish', 'Swim up as fast as you can. The water does not stop you.', { breach: 1 }],
  [TIDE, GLASS, 'Thin ice', 'Water holds you for as long as you keep walking. Fish come up to see how it is done.', { skim: 1, bite: 0.2 }],
  [TIDE, LOAM, 'Wet season', 'What you plant is up before you have brushed off your knees.', { grow: 15 }],
  [TIDE, SPARK, 'Skipping stone', 'Run at a lake, and you are across it. Stop, and you are in it.', { skim: 2 }],
  [EMBER, HAZE, 'Warm coat', 'Small ones come to walk with you. They think you are a stove.', { follow: 3 }],
  [EMBER, GALE, 'Trail of sparks', 'Your footsteps go on burning for a while. You can see which way you came.', { print: 'ember' }],
  [EMBER, GLASS, 'Lit window', 'You can see in the dark, as if somebody had left a lamp on.', { night: 1 }],
  [EMBER, LOAM, 'Kind feet', 'Flowers open where you have stepped.', { print: 'flower' }],
  [EMBER, SPARK, 'Struck match', 'Ring, and lightning answers from far away.', { sky: 'bolt' }],
  [HAZE, GALE, 'Only weather', 'You pass like a change in the wind. Heads stay down.', { mind: 0.35 }],
  [HAZE, GLASS, 'Second sight', 'Things that are not quite here come out to be looked at.', { thin: 45 }],
  [HAZE, LOAM, 'Drifting spore', 'You come down slowly, and land without a sound.', { fall: 0.14 }],
  [HAZE, SPARK, 'Marsh lights', 'From a long way off, small lights stand over whatever somebody has buried.', { glimmer: 90 }],
  [GALE, GLASS, 'Clean window', 'Ring, and the fog folds itself away.', { sky: 'clear' }],
  [GALE, LOAM, 'Windfall', 'Jump again when there is nothing under you. There will be.', { again: 1 }],
  [GALE, SPARK, 'Kite', 'Run downhill, and after a while the ground lets go.', { soar: 1 }],
  [GLASS, LOAM, 'Two of everything', 'Whatever you pick, there are two. One of them is a reflection.', { twice: 1 }],
  [GLASS, SPARK, 'Flash', 'The dark is thin for you. Ring, and everything that walks in it loses a few seconds.', { night: 0.7, stop: 4 }],
  [LOAM, SPARK, 'The parade', 'Small ones fall in behind you, more of them all the time. Nobody has told them where you are going.', { follow: 7 }],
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
