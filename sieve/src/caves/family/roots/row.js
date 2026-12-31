// Root Halls: Stillwood. You walk inside a root as wide as a street, and the year rings of the tree are the walls.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js.
import { mix, shift } from '../../../core/color.js';

export const row = {
  key: 'roots', name: 'Root Halls', since: 1,
  light: { ambient: [0.040, 0.039, 0.037], haze: [0.016, 0.008], fog: [0.017, 0.017, 0.016], fall: true },      // fall: what is baked into the walls is daylight that comes down the trunk, as bright as the day is (look.js FALL)
  shape: { large: { fork: { w: 3, deep: 40, reach: 160 }, trunk: { w: 2, deep: 40, reach: 160 } }, small: { rootlet: { w: 1, deep: 32 } }, back: ['trunk', 'rootlet'], lobes: false },
  moves: { steps: { always: true, shade: 0.6 } },
  floor: { bump: 0.55 },
  rock: { breaks: ['rings'], bright: 0.25, chroma: 0.5, rough: 0.85, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 0 },
  sound: { now: [{ name: 'tap', gain: [0.004, 0.016], rate: [1.2, 1.9], every: [2, 9], lp: [900, 2200] }, { name: 'creak', gain: [0.006, 0.02], rate: [0.35, 0.6], every: [25, 80], lp: [300, 800] }] },
  lives: { wild: true, elements: ['dark'] },
  end: { kind: 'heartwood' }, crease: 34, skin: 24,      // skin: cells to one piece of it, 16 if left out: larger ones are fewer draw calls
  mouth: { breath: false, lights: false, lamp: false },
};
// what can be taken here. The beads of residue can not, yet: they are only to be seen (decor.js)
export const finds = (world, make) => {
  const rock = world.pal.rock, dark = shift(rock, { l: -0.14, c: 0.6 }), ash = [0.52, 0.51, 0.48], wood = [0.34, 0.24, 0.15], C = (a, b, glow = [0, 0, 0]) => ({ a, b, bark: dark, glow });
  return [
    make('metal', { name: 'Cave Metal', role: 'stone', props: { hard: 4, light: 0, springy: 3, live: 0, clear: 0 }, size: 1.2, tall: 1.1, wide: 0.5, band: 3, loot: 4, ore: true, colors: C(mix(dark, [0.30, 0.16, 0.10], 0.45), [0.42, 0.22, 0.13]) }),
    make('threads', { name: 'Cave Grass', role: 'reed', props: { hard: 1, light: 4, springy: 5, live: 0, clear: 1 }, size: 0.95, wide: 0.2, band: 0, loot: 3, crease: 60, colors: C(ash, [0.70, 0.69, 0.64]) }),
    make('heartwood', { name: 'Stone Wood', role: 'stone', props: { hard: 5, light: 1, springy: 1, live: 0, clear: 1 }, size: 0.62, tall: 0.5, wide: 0.42, band: 1, loot: 3, loose: true, colors: C(wood, [0.60, 0.50, 0.37]) }),
    make('quartz', { name: 'White Cave Crystal', role: 'crystal', props: { hard: 3, light: 2, springy: 0, live: 0, clear: 5 }, like: 'glass', size: 1.15, band: 2, loot: 3, colors: C([0.66, 0.63, 0.58], [0.78, 0.76, 0.71], [0.50, 0.44, 0.35]) }),
    make('leaf', { name: 'Stone Leaf', role: 'crystal', props: { hard: 2, light: 5, springy: 2, live: 0, clear: 4 }, size: 0.8, wide: 0.18, band: 0, loot: 5, crease: 20, colors: C([0.62, 0.55, 0.42], [0.86, 0.80, 0.66]) }),
  ];
};
// grey brown wood that is stone, and ash over it. glow is the ash-grey light of the trunk
export const hues = (world, plan, r, o) => { const warm = r.range(0.3, 0.55), k = 0.9 + 0.2 * r.next(), g = (c) => c.map((v) => v * k), ash = [0.40, 0.39, 0.365]; return { wall: g(mix(o.wall, [0.235, 0.190, 0.145], warm + 0.2)), wall2: g(mix(o.wall2, [0.40, 0.355, 0.295], warm + 0.2)), floor: mix(shift(o.floor, { c: 0.5 }), ash, 0.7), glow: [0.80, 0.81, 0.80], glow2: [0.95, 0.52, 0.14] }; };
