// The regions of Stillwood: standing forest, the fallen forest, stumps and ash (planet/biomes.js). What each does to the ground and the trees is one number, T.mark: see own.js
export const regions = [
  { id: 'standing', name: 'Standing forest', at: { age: 0.35, cover: 0.8 }, share: 0.55, edge: 60, pocket: [220, 500] },
  { id: 'fallen', name: 'Fallen forest', at: { age: 0.8, cover: 0.45 }, share: 0.27, edge: 60, pocket: [200, 500] },
  { id: 'stumps', name: 'Stumps and ash', at: { age: 0.5, cover: 0.05 }, share: 0.18, edge: 40 },
];
