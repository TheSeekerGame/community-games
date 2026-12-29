// All that the modules give away and that is not a function: lists, words, colours, materials, pieces of shaders. By name and not by file, for a thing may move to another module.
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT, game } from '../kit.mjs';
import { open } from '../page.mjs';
export default async function tables(emit) {
  await open({ audio: false }); const src = join(ROOT, 'src'), files = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.js') && !/worker|worklet|^main|^before|noble/.test(f)).sort(), by = new Map(), bad = []; (await game('core/numbers.js')).build();
  for (const f of files) { let m; try { m = await game(relative(src, join(src, f))); } catch (e) { bad.push(`${f}: ${e.message}`); continue; } for (const [k, v] of Object.entries(m)) if (typeof v !== 'function' && f !== 'three.js') { if (!by.has(k)) by.set(k, new Set()); by.get(k).add(v); } }
  emit('modules that do not load', bad); for (const [k, L] of [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1))) [...L].forEach((v, i) => emit(L.size > 1 ? `${k} (${i + 1} of ${L.size})` : k, () => v));
}
