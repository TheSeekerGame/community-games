// Other looks for the weapons, found where it is hard to be: the first giant one beats, whoever is strongest in a cave, who guards rare ore, and the great ruin of a world. Each place gives one, once; never the same twice; then there are no more.
//   Kept: work.C.arms.looks (what one has), known.looks { place: 1 } (where one has been given one). Says `look` { id } on the bus. How they look: fight/looks.js
import { hashStr } from '../core/hash.js';

export const FOUND = ['stone', 'ferro', 'graft', 'ring', 'fork', 'sieve', 'rods', 'slab', 'rule', 'wire'];
export class Looks {
  constructor(game) { this.g = game; game.bus.on('fight-fell', (d) => this.fell(d.beast)); game.bus.on('landmark-near', (d) => { if (d.site?.id[0] === 'G') this.give(d.site.id); }); }
  fell(b) { if (!b?.spec) return; if (b.spec.cls === 'mighty') this.give('giant', ''); if (b.stay || /boss$/.test(b.cell || '')) this.give(b.cell); }
  // at: the place, by its name on this world, or anywhere
  give(at, on = `${this.g.body?.world.n}.${this.g.body?.world.moonOf || 0} `) {
    const g = this.g, C = g.work.C, had = g.known.looks || (g.known.looks = {}), k = on + at, left = FOUND.filter((x) => !C.arms.looks.includes(x)); if (had[k] || !left.length) return null; had[k] = 1; const id = left[(hashStr(k) >>> 0) % left.length];
    C.arms = { ...C.arms, looks: [...C.arms.looks, id] }; g.bus.emit('look', { id }); g.bus.emit('notice', { text: 'You found a new look for your weapons' }); g.save(); return id;
  }
}
