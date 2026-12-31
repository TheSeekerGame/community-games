// Emptied Rooms: Tally, and moons nobody has landed on. One blade of sunlight falling into a black hall, on dust nobody has stepped in.
// The one cause of all of it: something was counted here and stored in pieces of one size, then taken away. So the rooms are cut and ruled, the niches are all alike and empty, and what is left is dust, which nothing has moved since.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js.
import { mix, shift, scale, luma } from '../../../core/color.js';

export const row = {
  key: 'dust', name: 'Emptied Rooms', since: 1,
  light: { ambient: [0.034, 0.036, 0.041], haze: [0.010, 0.005], fog: [0.008, 0.008, 0.009], exposure: 2.4, beam: true },
  shape: { large: { nave: { w: 3, deep: 34, reach: 150 }, pits: { w: 2, deep: 34, reach: 150 } }, small: { cell: { w: 1, deep: 32 } }, back: ['nave', 'cell'], lobes: false },
  moves: { steps: { always: true, shade: 0.42 } },
  floor: { bump: 0.4 },
  rock: { breaks: ['packed'], bright: 0.3, chroma: 0.55, rough: 0.35, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 0 },
  // dust running down somewhere, seldom, and once in a long while a little of the roof. Nothing else: the steps are the sound of this place
  sound: { now: [{ name: 'cloth', gain: [0.010, 0.030], rate: [0.32, 0.5], every: [9, 26], lp: [700, 1500], room: 0.8, hall: 0.5 }, { name: 'earth', gain: [0.008, 0.018], rate: [0.6, 0.85], every: [50, 140], lp: [260, 480], room: 0.9, hall: 0.7 }] },
  lives: { wild: false, elements: [] },
  end: { kind: 'niches' },
  mouth: { breath: false, lights: false, lamp: false },
};
// what can be taken here: make(key, { name, props, like | things[key] in decor.js, .. }) -> spec
export const finds = (world, make, r) => {
  const rock = world.pal.rock, k = luma(rock), stone = scale(shift(rock, { c: 0.6 }), Math.min(4, 0.3 / Math.max(0.02, k))), pale = mix(stone, [0.66, 0.64, 0.60], 0.6), dark = scale(stone, 0.35), P = (hard, light, springy, live, clear) => ({ hard, light, springy, live, clear }), u = () => r.int(0, 1), C = (a, b, bark = dark) => ({ a, b, bark });
  return [
    make('pins', { name: 'Cave Metal', props: P(4, 0, 3 + u(), 0, 0), size: 1.25, tall: 1.2, wide: 0.3, band: 3, loot: 4, ore: true, grain: 0.35, colors: C([0.17, 0.165, 0.16], [0.34, 0.33, 0.32]) }),
    make('blocks', { name: 'Cave Stone', props: P(5, u(), 0, 0, 1), size: 0.55, tall: 0.5, wide: 0.45, band: 1, loot: 3, loose: true, colors: C(stone, pale) }),
    make('panes', { name: 'White Cave Crystal', role: 'crystal', props: P(3, 2, 0, 0, 4 + u()), size: 0.95, tall: 0.9, wide: 0.42, band: 2, loot: 3, grain: 0, colors: C([0.42, 0.47, 0.50], [0.72, 0.76, 0.78]) }),
    make('sheets', { name: 'Soft Cave Stone', props: P(0, 4 + u(), 3, 0, 1), size: 0.5, tall: 0.35, wide: 0.45, band: 1, loot: 2, loose: true, colors: C(pale, mix(pale, stone, 0.4)) }),
    make('odd', { name: 'Orange Cave Crystal', props: P(4, 4, 4, 0, 3), size: 0.62, tall: 0.5, wide: 0.3, band: 1, loot: 5, loose: true, grain: 0.2, colors: C(mix(world.pal.accent, [0.94, 0.52, 0.10], 0.8), [0.98, 0.82, 0.48]) }),
  ];
};
// dust lies pale on the floor, the ceiling is what it was cut from
export const hues = (world, plan, r, o) => { void world; void plan; const t = r.range(-0.02, 0.02); return { wall: shift(o.rock, { l: -0.09 + t }), wall2: shift(o.rock, { l: 0.01 + t }), floor: shift(o.rock, { l: 0.08 + t, c: 0.8 }), glow: scale(o.rock, 0.3), glow2: scale(o.rock, 0.3) }; };
