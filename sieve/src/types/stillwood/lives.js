// What stands and lies on Stillwood. `own` is T.mark, how much of the forest is gone (own.js): stands of one age overlap a little with the next, and the old has gaps.
// Names come from the order of the calls: what has shipped keeps its place, new things go last.
export function livesOn(w, kit) {
  const out = kit.base(), [t0, t1, t2] = kit.nat, F = out.flora, tree = { role: 'tree', patch: 0.2, scale: 260 }, lies = { role: 'tree', patch: 0.25, scale: 170, way: 0.17 }, first = (s) => { s.band = s.relic === 'stillThread' ? 0 : 1; return s; };      // whoever strands here gets wood with his first cutter and fibre by hand
  F.push(...[
    kit.relic('stillPole', t0, { ...tree, size: [7.5, 9.5], per: 135, own: [0, 0.23], slope: 0.55 }),
    kit.relic('stillTrunk', t0, { ...tree, size: [15, 19], per: 46, own: [0.13, 0.5], slope: 0.5 }),
    kit.relic('stillElder', t1, { ...tree, size: [20, 25], per: 11, own: [0.3, 0.8], slope: 0.45 }),
    kit.relic('stillLog', t0, { ...lies, size: [10, 12.5], per: 26, own: [0.33, 0.86], slope: 0.17 }),
    kit.relic('stillCoins', t1, { ...lies, size: [5.5, 7], per: 9, own: [0.45, 0.95], slope: 0.17 }),
    kit.relic('stillStump', t0, { ...tree, size: [1.7, 2.3], per: 60, own: [0.44, 1], slope: 0.5 }),
    kit.relic('stillThread', t2, { role: 'shrub', size: [1.2, 1.7], per: 9, own: [0.02, 0.9], patch: 0.35, scale: 90, take: true, slope: 0.6 }),
  ].map((s) => (s.relic === 'stillElder' ? s : first(s))));
  const bead = kit.relic('stillBead', t1, { size: [1.6, 2.1], per: 1.1, own: [0.3, 0.92], patch: 0.4, scale: 140, slope: 0.25 }); bead.role = bead.fuel = 'residue'; bead.band = 0; bead.find = true; bead.name = 'beads of residue'; bead.colors.glow = [0.62, 0.24, 0.05]; out.minerals.push(bead);
  if (w.land.own.tree) { const one = kit.relic('stillWhole', t0, { role: 'tree', large: true, size: [46, 54], per: 0, slope: 1 }); one.site = true; F.push(one); }      // the one that still stands: planet.js sows it at terra.mine
  return out;
}
