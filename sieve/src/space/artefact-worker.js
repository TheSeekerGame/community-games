// Grows the bodies of the artefacts off the main thread, one at a time. In: { job, kind, seed }. Out: what grow() gives, or err.
import { grow } from './artefact-shapes.js';
onmessage = (e) => { const { job, kind, seed } = e.data; try { const g = grow(kind, seed); postMessage({ job, g }, [g.parts.buffer, g.dist.buffer, ...g.lods.flatMap((l) => [l.index.buffer, l.pos.buffer, l.nor.buffer, l.vis.buffer, l.seam.buffer])]); } catch (x) { postMessage({ job, err: String(x?.stack || x) }); } };
