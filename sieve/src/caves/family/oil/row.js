// Black Lakes: Blackwell. A black lake, still as glass, with ribs standing out of it like the arches of a cathedral.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js.
// Its light: next to none of its own, a warm dark one can just see shapes in, and a coal of black amber behind the eyes of the Skull. Whatever one brings, the lake gives back (decor.js live)
import { hex, mix, shift, scale, luma } from '../../../core/color.js';
import { clamp } from '../../../core/math.js';

export const row = {
  key: 'oil', name: 'Black Lakes', since: 1,
  light: { ambient: [0.048, 0.033, 0.0185], haze: [0.012, 0.0062], fog: [0.0195, 0.0122, 0.0062], exposure: 2.5 },
  shape: { large: { sandhall: { w: 3, deep: 32, reach: 150 }, basin: { w: 2, deep: 32, reach: 150 } }, small: { sump: { w: 1, deep: 32 } }, back: ['sandhall', 'sump'] },
  moves: { steps: { after: 'oil', count: 45, shade: 0.10 } },
  floor: { bump: 0.35 },
  rock: { breaks: ['smooth'], bright: 0.15, chroma: 0.85, rough: 0.75, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 1, oil: { a: [0.0085, 0.0050, 0.0022], b: [0.016, 0.0095, 0.0042] } },
  // a thick slow drop now and then, sand that trickles, and no echo to either
  sound: { now: [{ name: 'plop', gain: [0.03, 0.08], rate: [0.42, 0.6], every: [5, 14], lp: [380, 800], room: 0.12, hall: 0.02 }, { name: 'earth', gain: [0.012, 0.035], rate: [1.5, 2.1], every: [4, 11], lp: [2600, 5200], room: 0.1, hall: 0 }] },
  lives: { wild: true, elements: [], sleep: true },
  end: { kind: 'skull' },
  mouth: { breath: false, lights: false, lamp: false },
};
const BONE = hex('#D8C8A4');
export const boneOf = (w) => shift(mix(w.land.own?.bone || BONE, BONE, 0.4), { l: -0.06 });
// what can be taken here. The residue and the black amber can be seen, not taken
export const finds = (world, make, r) => {
  void r; const rock = world.pal.rock, dark = shift(rock, { l: -0.14, c: 0.6 }), bone = boneOf(world), black = [0.02, 0.014, 0.008], gold = hex('#C99A55'), C = (a, b, bark = dark, glow = dark) => ({ a, b, bark, glow });
  return [
    make('iron', { name: 'Cave Metal', role: 'stone', props: { hard: 4, light: 0, springy: 3, live: 0, clear: 0 }, size: 1.25, band: 3, loot: 4, ore: true, tall: 1.2, wide: 0.6, colors: C(dark, hex('#8A5A38')) }),
    make('tooth', { name: 'Giant Tooth', role: 'stone', props: { hard: 5, light: 1, springy: 0, live: 1, clear: 1 }, size: 0.95, band: 2, loot: 3, tall: 0.9, wide: 0.35, grain: 0.3, colors: C(shift(bone, { l: 0.05 }), shift(bone, { l: -0.16 }), black) }),
    make('glass', { name: 'Brown Cave Crystal', role: 'crystal', props: { hard: 3, light: 2, springy: 0, live: 0, clear: 5 }, size: 0.75, band: 2, loot: 3, tall: 0.7, wide: 0.45, grain: 0, crease: 12, colors: C(hex('#D9B36A'), hex('#6E4A22'), black) }),
    make('rose', { name: 'Yellow Cave Crystal', role: 'crystal', props: { hard: 2, light: 4, springy: 0, live: 0, clear: 3 }, size: 0.6, band: 1, loot: 3, loose: true, tall: 0.45, wide: 0.45, crease: 20, colors: C(mix(gold, [0.8, 0.7, 0.55], 0.4), gold) }),
    make('hollow', { name: 'Old Bone', role: 'stone', props: { hard: 2, light: 5, springy: 3, live: 1, clear: 0 }, size: 0.7, band: 1, loot: 2, tall: 0.4, wide: 0.5, colors: C(bone, shift(bone, { l: -0.12 }), black) }),
  ];
};
// golden sand on the floor, brown rock over it, and everything near the lake stained
export const hues = (world, plan, r, o) => {
  const sand = mix(world.pal.sand, hex('#D2A057'), 0.55), h = r.range(-0.05, 0.05), wall = mix(o.wall, scale(hex('#7A5636'), clamp(0.15 / luma(hex('#7A5636')), 0.3, 3)), 0.6);
  return { wall: shift(wall, { h }), wall2: shift(wall, { l: 0.07, h }), floor: shift(scale(sand, 0.40 / luma(sand)), { h }), glow: [0.95, 0.46, 0.11], glow2: [0.85, 0.33, 0.07] };
};
