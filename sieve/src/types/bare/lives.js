// What lies on a dead world without a type of its own: stone, crystal and ore as everywhere, and one or two kinds of great rock, in groups far apart. No plant and no animal.
export function livesOn(w, kit) {
  const out = kit.base(), r = kit.r; for (let i = 0, n = r.int(1, 2); i < n; i++) { const lo = r.range(14, 28), s = kit.spec('stone', kit.nat[i], { wet: [0, 2], high: [0, 1.3], slope: 0.45, size: [lo, lo * r.range(1.2, 1.7)], great: true, take: false, glows: 0 }); s.per = r.range(0.04, 0.1); Object.assign(s.niche, { patch: r.range(0.42, 0.58), scale: r.range(900, 2200), wade: r.range(2, 9) }); out.minerals.push(s); }
  void w; return out;
}
