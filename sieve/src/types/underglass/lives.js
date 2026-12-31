// What lies and lives on Underglass: hardly a thing alive. A tough shrub in the snow, for fibre, lights on the bed of the sea, and what the ice makes of itself:
// blocks of it (iceBlock, the matter `ice`: seen and named, not taken yet), slabs that a ridge has stood on end, and frost flowers, where open water smokes into the cold
export function livesOn(w, kit) {
  const out = kit.base(), [t0, t1] = kit.nat; for (const s of out.minerals) if (!(s.veil >= 0)) s.niche.own = [0, 0.7];      // clear ice is swept clean: stones lie in the snow, on old ice and on land
  const shrub = kit.spec('shrub', t1, { patch: 0.55, per: 2.2, wet: [0, 2], high: [0, 2] }); shrub.niche.own = [0, 0.42]; out.flora.push(shrub);
  out.minerals.push(kit.spec('crystal', t1, { under: true, slope: 1, per: 1.6, glows: 0.9, deep: 90 }));
  const block = kit.relic('iceBlock', t0, { size: [0.7, 2.3], per: 9, patch: 0.42, scale: 60, slope: 0.9, own: [0.08, 0.6] }); block.fuel = 'ice'; block.band = 1;
  const slab = kit.relic('iceSlab', t0, { size: [5, 9], per: 0.9, patch: 0.45, scale: 160, slope: 0.7, large: true, own: [0.08, 0.5], way: 0.5 }); slab.fuel = 'ice'; slab.band = 1;
  out.minerals.push(block, slab); out.flora.push(kit.relic('iceFlower', t1, { role: 'flower', take: true, size: [0.09, 0.2], per: 420, patch: 0.44, scale: 14, slope: 0.35, own: [0.6, 0.71] })); return out;
}
