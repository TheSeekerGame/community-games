// The regions of an Underglass: cover is snow and broken ice on the clear sheet (planet/biomes.js)
// at: where it lies by age, cover and height, each 0..1 among the land of its own planet; leave out what does not matter to it. share: of the planet.
// edge: how wide its border is, in meters. pocket: how wide its pockets are. odd: 5 to 12 places on a planet instead of a share. The first is the main one
export const regions = [
  { id: 'clear', name: 'Clear ice', at: { cover: 0.2, height: 0.35 }, share: 0.48, edge: 40 },
  { id: 'ridges', name: 'Ice ridges', at: { age: 0.8, cover: 0.8 }, share: 0.24, edge: 60 },
  { id: 'open', name: 'Open water', at: { age: 0.15, height: 0.05 }, share: 0.14, edge: 12 },
  { id: 'roofs', name: 'Blue cave roofs', at: { cover: 0.6, height: 0.95 }, share: 0.14, edge: 50 },
];
