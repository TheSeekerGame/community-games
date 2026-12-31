export const START = 213799;                                   // the sun everyone sets out from: Favek Dam, bell-trees over still water, rings and three moons
// Where on its planet a journey begins, by the generation of that world (universe/types.js): on the hillside everybody knows, and on the larger one of generation 1.
// The second was chosen among some two thousand: a glade under giant parasols, trees at hand, water 300 m off, a cave at 230 m, mountains with ore behind. dir, head: which way she faces, hour: share of a day after sunrise
export const SITES = [{ dir: [-0.19243, 0.25886, 0.94655], head: 2.356, hour: 0.075 }, { dir: [0.67103, -0.73746, 0.07666], head: 2.356, hour: 0.075 }], beginAt = (w) => SITES[Math.min(w.gen || 0, SITES.length - 1)];
