// The regions of a Blackwell: cover is sand (planet/biomes.js)
// at: where it lies by age, cover and height, each 0..1 among the land of its own planet; leave out what does not matter to it. share: of the planet.
// edge: how wide its border is, in meters. pocket: how wide its pockets are. odd: 5 to 12 places on a planet instead of a share. The first is the main one
export const regions = [
  { id: 'dunes', name: 'Dune sea', at: { cover: 0.85, height: 0.55 }, share: 0.46, edge: 100 },
  { id: 'pools', name: 'Pool basins', at: { cover: 0.55, height: 0.05 }, share: 0.22, edge: 60 },
  { id: 'gravel', name: 'Gravel with bones', at: { cover: 0.1, height: 0.7 }, share: 0.2, edge: 100 },
  { id: 'river', name: 'Dry river', at: { cover: 0.15, height: 0.1 }, share: 0.12, edge: 40 },
];
