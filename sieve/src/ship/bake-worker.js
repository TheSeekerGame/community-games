// One piece of the ship's baked light (bake.js), away from the game's own thread.
import { Cells, work } from './bake-core.js';
onmessage = (e) => { const { P, N, M, cells, lamps, o } = e.data, B = work(P, N, M, Cells.from(cells), lamps, o); postMessage({ B, M }, [M.buffer, ...(B || []).map((a) => a.buffer)]); };
