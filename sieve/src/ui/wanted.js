// What the goal of now still needs: said of a thing one takes, or of what the scanner found.
//   const W = new Wanted(hud)      W.update(dt)      W.line(item) -> 'Hoverbike II: need 9 more' | ''      W.wants(kind) -> 'For Hoverbike II' | ''
// Everything comes from the page of the shop (game/work.js page): plan and cost.
import { markName } from '../craft/goods.js';
import { heapOf, groupOf, worth } from '../craft/heaps.js';

export class Wanted {
  constructor(hud) { this.hud = hud; this.t = 0; this.L = []; this.name = ''; }
  short(heap) { return this.L.find((q) => q.have < q.n && (q.k === heap || q.k === groupOf(heap))); }
  line(it) { const h = heapOf(it), q = h && this.short(h); if (!q) return ''; q.have += worth(it) * (it.got || 1); this.t = 0; const n = q.n - q.have; return `${this.name}: ${n > 0 ? `need ${n} more` : `enough ${q.name.toLowerCase()}`}`; }
  wants(kind) { const h = heapOf({ kind }); return h && this.short(h) ? `For ${this.name}` : ''; }
  update(dt) { if ((this.t -= dt) > 0) return; this.t = 0.5; const d = this.hud.ui.sources.shop?.(), k = d?.plan && d.craft.next(d.plan); this.L = k ? d.cost : []; this.name = k ? markName(d.plan, k.mark) : ''; }
}
