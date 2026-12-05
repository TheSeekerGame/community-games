// Stages: which biome, how hard, which elements. Colours are from the palette of the Seeker
// Codex; the climb leads from the warm deep to the frozen surface and then begins again.
import { T } from './tuning.js';

// rock = [dark, mid, lit rim]. sky: the light that falls into the shaft from above (light.js).
// drift: what floats in its air, tones [far, near, rare]: vy in px/s (up is negative), sway in
// px to each side, blink: it only glitters now and then. depth: what lies far behind its rocks
// (render/depth.js).
export const BIOMES = [
  {
    name: 'The Deep',
    bg: '#0F0E16', far: '#1C1D22', wall: '#1C1D22', wallRim: '#2D2E33',
    rock: ['#2D2E33', '#353B44', '#AF634B'], accent: '#654170', glow: '#654170',
    depth: 'veins', sky: '#AF634B', drift: { tones: ['#AF634B', '#D4C69C', '#AD2E41'], vy: -7, sway: 3, blink: false },      // embers rise
  },
  {
    name: 'Tundra Caves',
    bg: '#21252C', far: '#2A2F32', wall: '#353E50', wallRim: '#3E545B',
    rock: ['#3E545B', '#4F7368', '#8CA893'], accent: '#779051', glow: '#8CA893',
    depth: 'spores', sky: '#8CA893', drift: { tones: ['#8CA893', '#C4CED4', '#779051'], vy: -3, sway: 6, blink: false },      // spores float
  },
  {
    name: 'Ice Caves',
    bg: '#181C20', far: '#20242A', wall: '#353E50', wallRim: '#4F5D73',
    rock: ['#4F5D73', '#667389', '#94A6B1'], accent: '#353E50', glow: '#91CBDE',
    depth: 'panes', sky: '#91CBDE', drift: { tones: ['#D6EDF5', '#91CBDE', '#F5FAFD'], vy: 1.5, sway: 1, blink: true },       // glitter rests
  },
  {
    name: 'The Surface',
    bg: '#6C7983', far: '#83909C', wall: '#5D666D', wallRim: '#A1B2BB',
    rock: ['#50607C', '#758399', '#EDF0F1'], accent: '#C4CED4', glow: '#F5FAFD',
    depth: 'openings', sky: '#F5FAFD', drift: { tones: ['#F5FAFD', '#EDF0F1', '#C4CED4'], vy: 16, sway: 5, blink: false },       // snow falls
  },
];

// The shaft of light between the Surface and the Deep: the void and a warm gold, lighter
// than the Seeker's own (#B9A87B), which stays his. column: the light down the middle of the
// backdrop, and how strongly it shows in its middle.
export const LIGHT = {
  name: 'The Light',
  bg: '#151515', far: '#1C1D22', wall: '#2D2E33', wallRim: '#796E58',
  rock: ['#353B44', '#796E58', '#D4C69C'], accent: '#D4C69C', glow: '#D4C69C',
  column: { color: '#B9A87B', strength: 0.16 },
  sky: '#D4C69C', drift: { tones: ['#796E58', '#D4C69C', '#F0F2E8'], vy: -10, sway: 2, blink: false },        // gold rises
};

// Whether a stage begins with a shaft of light: every stage that follows a Surface.
export function isLight(stage) { return stage > 1 && biomeOf(stage) === 0; }

// The y of the highest rock of the shaft of light of a stage; without one, its first block.
export function lightTop(stage) { return -stageBase(stage) - (isLight(stage) ? T.LIGHT_XS.length * T.LIGHT_DY : 0); }

// The light that falls into a stage where it begins: that of its biome, or the gold of a shaft of light.
export function skyOf(stage) { return (isLight(stage) ? LIGHT : BIOMES[biomeOf(stage)]).sky; }

// Two colours mixed: t = 0 gives a, t = 1 gives b.
export const hexMix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('').toUpperCase();

// The colours to draw a stage in, seen from height y (the camera): its biome, and in a stage
// with a shaft of light those of the light, turning into the Deep over its two highest rocks.
export function paletteAt(stage, y) {
  const biome = BIOMES[biomeOf(stage)];
  if (biomeOf(stage) === 3) {                           // the top of a Surface stage: the sky opens
    const open = openAt(stage, y);
    if (open <= 0) return biome;
    return { ...biome, open, bg: hexMix(biome.bg, OPEN.bg, open), far: hexMix(biome.far, OPEN.far, open), glow: hexMix(biome.glow, OPEN.glow, open) };
  }
  if (!isLight(stage)) return biome;
  const top = lightTop(stage), t = Math.min(1, Math.max(0, (top + 2 * T.LIGHT_DY - y) / (2 * T.LIGHT_DY)));
  if (t <= 0) return LIGHT;
  if (t >= 1) return biome;
  const mixed = { name: biome.name, rock: LIGHT.rock.map((c, i) => hexMix(c, biome.rock[i], t)), column: { ...LIGHT.column, strength: LIGHT.column.strength * (1 - t) }, drift: (t < 0.5 ? LIGHT : biome).drift };
  for (const k of ['bg', 'far', 'wall', 'wallRim', 'accent', 'glow', 'sky']) mixed[k] = hexMix(LIGHT[k], biome[k], t);
  return mixed;
}

// Where the sky opens above a Surface stage: its ground turns to the blue of the evening over a
// fifth of the stage, from OPEN_FROM of its way on. The rocks keep their colours.
export const OPEN = { bg: '#2C3D58', far: '#3B4D66', glow: '#ABE3D9' };
export const OPEN_FROM = 0.5, OPEN_OVER = 0.2;
// How far the sky is open at height y of a stage, 0 to 1 (always 0 outside the Surface).
export function openAt(stage, y) {
  if (biomeOf(stage) !== 3) return 0;
  const u = Math.min(1, Math.max(0, ((-y - stageBase(stage)) / stageLen(stage) - OPEN_FROM) / OPEN_OVER));
  return u * u * (3 - 2 * u);
}

// Elements that look the same in every biome: [dark, mid, lit rim].
export const ICE = ['#465B7D', '#7B92A9', '#C2C9C9'];
export const CAP = ['#61554C', '#696E49', '#8C9245'];

// Growths on the cave walls, one kind per biome, in the order of the biomes. tones are
// [dark, mid, lit]. A growth is a fan of n shards from one root in the rock: base is the
// thickness of a shard at the wall, lean bends the tips up (negative) or down, gnarl makes
// the shards wind, thorns puts small thorns on them. shine: the upper edges catch the light;
// without it the growth stays a dark outline, as it must on the pale ground of the Surface.
export const GROWTHS = [
  { name: 'blood crystals', tones: ['#654170', '#AD2E41', '#AF634B'], n: 3, base: 5, lean: -3, gnarl: 0, thorns: false, shine: true },
  { name: 'thorn roots', tones: ['#49573D', '#779051', '#8CA893'], n: 3, base: 3, lean: 1, gnarl: 1, thorns: true, shine: true },
  { name: 'ice thorns', tones: ['#465B7D', '#7BACBC', '#D6EDF5'], n: 3, base: 4, lean: 2, gnarl: 0, thorns: false, shine: true },
  { name: 'frost needles', tones: ['#282E3C', '#353E50', '#C4CED4'], n: 5, base: 3, lean: 0, gnarl: 0, thorns: false, shine: false },
];

export function biomeOf(stage) { return (stage - 1) % BIOMES.length; }

// How long a stage is, from its first block to the first block of the next.
export function stageLen(stage) { return Math.min(T.STAGE_LEN, T.STAGE_FIRST + T.STAGE_GROW * (stage - 1)); }

// How far above the start of the run the first block of a stage lies.
export function stageBase(stage) {
  let h = 0;
  for (let n = 1; n < stage; n++) h += stageLen(n);
  return h;
}

// The stage a height above the start of the run lies in.
export function stageAt(h) {
  let n = 1, top = stageLen(1);
  while (h >= top) { n++; top += stageLen(n); }
  return n;
}

// How hard a stage is, as a number that grows by 1 with every 240 m climbed to reach it: 1 for
// stage 1, 5.5 at 1080 m. The stages are short at first, but the shaft gets harder with its
// height, not with their count: flood, gaps, quick blocks, enemies and growths all go by this.
export function grade(stage) { return 1 + stageBase(stage) / T.STAGE_LEN; }

// The way of a stage, from its first block up to its string.
export function stageRoute(stage) { return stageLen(stage) - T.FIRST_ABOVE; }

export function difficulty(stage) {
  const t = Math.min(1, (grade(stage) - 1) / (T.HARD_STAGE - 1));
  return {
    gapMin: T.GAP_MIN + (T.GAP_MIN_END - T.GAP_MIN) * t,
    gapMax: T.GAP_MAX + (T.GAP_MAX_END - T.GAP_MAX) * t,
    fast: T.FAST[0] + (T.FAST[1] - T.FAST[0]) * t,
    slow: T.SLOW[0] + (T.SLOW[1] - T.SLOW[0]) * t,
    special: T.SPECIAL[0] + (T.SPECIAL[1] - T.SPECIAL[0]) * t,
  };
}

// The elements found at a level: the number of the stage plus the share of its way that lies
// below. One new element at a time, half a stage apart.
export function pool(level) {
  return ['rail', 'cap', 'bumper', 'ice', 'spike', 'plate', 'bomb'].filter((kind) => level >= T.INTRO[kind]);
}
