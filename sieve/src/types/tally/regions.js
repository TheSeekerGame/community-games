// The regions of a Tally: where the lines were ruled, where time rubbed them out, and what was never ruled (planet/biomes.js)
// at: where it lies by age, cover and height, each 0..1 among the land of its own planet; leave out what does not matter to it. share: of the planet.
// edge: how wide its border is, in meters. pocket: how wide its pockets are. odd: 5 to 12 places on a planet instead of a share. The first is the main one
export const regions = [
  { id: 'ruled', name: 'Ruled plain', at: { age: 0.25, height: 0.35 }, share: 0.55, edge: 60 },
  { id: 'worn', name: 'Worn plain', at: { age: 0.9, height: 0.4 }, share: 0.27, edge: 90 },
  { id: 'unruled', name: 'Unruled hills', at: { age: 0.5, height: 0.95 }, share: 0.18, edge: 60 },
];
