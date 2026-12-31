// What lies on Tally: stone, crystal and ore as everywhere, no plant and no animal. And where a line goes round a place, what it went round:
// a tall pen of stone still standing, one that broke, or a slab ruled as the plain is. Veins and the few strange trees stand there too (ruins/finds.js)
export function livesOn(w, kit) {
  const out = kit.base(), at = { patch: -1, slope: 2, per: 0.01 };
  out.minerals.push(kit.relic('tallyPen', kit.nat[0], { ...at, size: [19, 25], large: true, stand: 'pen' }), kit.relic('tallyStub', kit.nat[0], { ...at, size: [6, 8], stand: 'stub' }), kit.relic('tallySlab', kit.nat[0], { ...at, size: [3, 4], stand: 'slab' }));
  void w; return out;
}
