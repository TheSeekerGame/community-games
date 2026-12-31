// node dev/caves-old.test.mjs: the caves of worlds one has been to are, to the fifth digit, what they were (caves.record.mjs). Run it first after every change to src/caves.
import './old.mjs';
import assert from 'node:assert/strict';
import { sums, old } from './caves.record.mjs';
const was = old(), now = await sums(was.caves), bad = []; for (const o of was.caves) { const b = now.caves[o.name], d = Object.keys(o.sums).filter((p) => o.sums[p] !== b?.[p]); if (d.length) bad.push(`${o.name}: ${d.join(' ')}`); }
assert.deepEqual(now.nets, was.nets, 'they lie where they lay'); assert.equal(bad.length, 0, `changed:\n${bad.join('\n')}`); console.log(`ok  ${was.caves.length} old caves are what they were`);
