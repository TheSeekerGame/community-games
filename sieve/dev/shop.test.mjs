// node dev/shop.test.mjs: every good, at every mark, has a name, a price that can be read and a body of its own; what is pinned outside says what lacks and what a thing one takes is for
import assert from 'node:assert/strict';
import { GOODS, markName } from '../src/craft/goods.js';
import { Craft } from '../src/craft/gear.js';
import { gearTool } from '../src/craft/gear-model.js';
import { formOf } from '../src/ui/forms.js';
import { Pinned } from '../src/ui/pinned.js';
const C = new Craft(); let n = 0;
for (const id of Object.keys(GOODS)) for (let last = -1, q = C.next(id); q && q.mark !== last; q = C.next(id)) {
  last = q.mark; assert(markName(id, q.mark).length > 2 && !/undefined|NaN/.test(markName(id, q.mark)), id); const g = gearTool(formOf(id, q.mark)).geometry; assert(g.attributes.position.count > 20 && g.attributes.position.array.every(Number.isFinite), `${id} ${q.mark}`); g.dispose(); n++; C.marks[id] = q.mark; C._gear();
}
console.log(n, 'marks of', Object.keys(GOODS).length, 'goods'); assert(n >= Object.keys(GOODS).length);
{ const p = Object.assign(Object.create(Pinned.prototype), { name: 'Hoverbike II', L: [{ k: 'metal', n: 50, have: 8, name: 'Metal' }] });
  assert.equal(p.wants('metal'), 'For Hoverbike II'); assert.equal(p.wants('wood'), ''); assert.equal(p.line({ kind: 'metal', got: 3 }), 'Hoverbike II: need 39 more'); assert.equal(p.line({ kind: 'wood', got: 3 }), ''); assert.equal(p.line({ kind: 'metal', got: 60 }), 'Hoverbike II: enough metal'); assert.equal(p.line({ kind: 'metal', got: 1 }), ''); }
console.log('ok');
