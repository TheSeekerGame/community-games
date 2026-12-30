// Parts for the weapons that people of before left where it is hard to be: the first giant one beats, whoever is strongest in a cave, who guards rare ore, and the great ruin of a world. Each place gives one, once; never the same twice; then there are no more.
//   Kept: work.C.arms (what one has), known.looks { place: 1 } (where one has been given one). Says `module` { item } on the bus. How they look: fight/looks.js, what they are: craft/trio.js
import { hashStr } from '../core/hash.js';
import { give, has, part } from '../craft/trio.js';
import { partThing } from '../craft/modules.js';

export const FOUND = ['stone', 'ferro', 'graft', 'ring', 'fork', 'sieve', 'rods', 'slab', 'rule', 'wire'].flatMap((l) => ['sword', 'spear', 'hammer'].map((k) => `${k}.${l}`)).filter((x) => x !== 'hammer.stone' && x !== 'sword.slab');
export class Looks {
  constructor(game) { this.g = game; game.bus.on('fight-fell', (d) => this.fell(d.beast)); game.bus.on('landmark-near', (d) => { if (d.site?.id[0] === 'G') this.give(d.site.id); }); }
  fell(b) { if (!b?.spec) return; if (b.spec.cls === 'mighty') this.give('giant', ''); if (b.stay || /boss$/.test(b.cell || '')) this.give(b.cell); }
  // at: the place, by its name on this world, or anywhere
  give(at, on = `${this.g.body?.world.n}.${this.g.body?.world.moonOf || 0} `) {
    const g = this.g, C = g.work.C, had = g.known.looks || (g.known.looks = {}), k = on + at, left = FOUND.filter((x) => !has(C.arms, x)); if (had[k] || !left.length) return null; had[k] = 1; const id = left[(hashStr(k) >>> 0) % left.length];
    C.arms = give(C.arms, id); g.work.changed = true; g.bus.emit('module', { item: partThing(id) }); g.bus.emit('notice', { text: `You found a weapon part: ${part(id).name}` }); g.save(); return id;
  }
}
