// Under the Ice: Underglass. You look up, and the thing that was frozen under your feet now lies over your head, with daylight round it.
// Everywhere it is clear ice with day behind it, except where somebody lies in it. One cause for all of it: a sea froze from above in one night, so the light comes from above and blue, the water is still open below, and the ice, which has never settled, groans.
// The ten answers as data. What each word means and what it is if left out: ../README.md and NEUTRAL in ../../families.js
const C = (a, b, glow = a, bark = a) => ({ a, b, glow, bark });

export const row = {
  key: 'ice', name: 'Under the Ice', since: 1, crease: 24,
  light: { ambient: [0.006, 0.010, 0.015], sky: 0.10, haze: [0.012, 0.0055], fog: [0.006, 0.014, 0.020], exposure: 1.9 },
  shape: { large: { fjord: { w: 3, deep: 60, reach: 160 }, crevasse: { w: 2, deep: 60, reach: 160 } }, small: { cleft: { w: 1, deep: 50 } }, back: ['fjord', 'cleft'], below: true },
  moves: { slip: 0.75 },
  floor: { bump: 0.15 },
  rock: { breaks: ['ice'], bright: 0.4, chroma: 0.9, rough: 0.7, veins: false },
  grows: { drips: 0, stars: 0, lashes: 0 },
  liquid: { chance: 1, water: { a: [0.03, 0.20, 0.27], b: [0.03, 0.15, 0.24] } },
  // it groans: long and low, far off mostly; now and then something gives with a crack
  sound: { now: [
    { name: 'creak', gain: [0.05, 0.16], rate: [0.24, 0.42], every: [9, 26], lp: [260, 620], room: 0.5, hall: 0.9 }, { name: 'grind', gain: [0.02, 0.06], rate: [0.3, 0.45], every: [25, 60], lp: [180, 360], room: 0.4, hall: 0.9 },
    { name: 'crack', gain: [0.01, 0.05], rate: [0.35, 0.8], every: [18, 55], lp: [900, 2400], room: 0.4, hall: 0.9 }, { name: 'lap', gain: [0.015, 0.05], rate: [0.7, 1.05], every: [6, 17], lp: [700, 1600] },
  ] },
  lives: { wild: true, elements: ['ice'] },
  end: { kind: 'eye' },
  mouth: { breath: true, lights: false, lamp: false },
};
// what can be taken here. Old ice is seen and not taken: it stands in decor.js, for as fuel it comes with the ships
export function finds(world, make, r) {
  const warm = r.chance(0.5), petal = warm ? [0.86, 0.52, 0.62] : [0.62, 0.56, 0.90], v = () => r.int(0, 1); return [
    make('bloom', { name: 'Cave Flower', role: 'flower', props: { hard: 0, light: 3 + v(), springy: 3, live: 4 + v(), clear: 2 }, size: 0.5, band: 0, loot: 2, glows: 1, tall: 0.45, wide: 0.2, grain: 0.3, colors: C(petal, [0.92, 0.94, 0.90], [0.98, 0.84, 0.52], [0.16, 0.24, 0.24]) }),
    make('metal', { name: 'Cave Metal', role: 'stone', props: { hard: 4, light: 0, springy: 3, live: 0, clear: 0 }, like: 'ore', size: 1.3, band: 3, loot: 4, ore: true, colors: C([0.10, 0.11, 0.13], [0.42, 0.24, 0.14], [0.30, 0.14, 0.06], [0.09, 0.09, 0.10]) }),
    make('hard', { name: 'Cave Stone', role: 'stone', props: { hard: 5, light: 1, springy: 0, live: 0, clear: 1 }, size: 0.5, band: 1, loot: 3, loose: true, tall: 0.35, wide: 0.4, colors: C([0.10, 0.12, 0.13], [0.30, 0.33, 0.33]) }),
    make('clear', { name: 'Blue Cave Crystal', role: 'crystal', props: { hard: 3, light: 2, springy: 0, live: 0, clear: 5 }, size: 1.1, band: 2, loot: 3, grain: 0, tall: 1.1, wide: 0.35, crease: 20, colors: C([0.42, 0.72, 0.80], [0.85, 0.96, 0.98]) }),
    make('light', { name: 'White Ice Crystal', role: 'crystal', props: { hard: 1, light: 5, springy: 2, live: 0, clear: 3 }, size: 0.7, band: 1, loot: 2, grain: 0.1, tall: 0.65, wide: 0.3, colors: C([0.84, 0.92, 0.95], [0.55, 0.78, 0.88]) }),
  ];
}
// each cave a little greener or bluer than the next
export const hues = (world, plan, r, o) => { const g = r.range(-1, 1), k = (a, i) => a * (1 + g * [-0.10, 0.05, -0.03][i]); void o; return { wall: [0.15, 0.36, 0.46].map(k), wall2: [0.42, 0.62, 0.70].map(k), floor: [0.44, 0.60, 0.66].map(k), glow: [0.30, 0.80, 0.95].map(k), glow2: [0.98, 0.78, 0.48], haze: row.light.fog }; };
