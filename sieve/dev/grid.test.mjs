// Every window that opens a grid of pictures must call its options by the names the grid listens
// for: a wrong name is no error, the clicks just do nothing (the cooker was published like that once).
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../src/ui/', import.meta.url), text = (f) => readFileSync(new URL(f, dir), 'utf8'), own = text('grid.js'), known = new Set([...own.matchAll(/\bo\.([a-z]\w*)/gi)].map((m) => m[1])); for (const m of own.matchAll(/const \{([^}]*)\} = this\.o/g)) for (const k of m[1].split(',')) known.add(k.trim());
let bad = 0, calls = 0;
for (const f of readdirSync(dir)) if (f.endsWith('.js')) { const s = text(f); for (let i = s.indexOf('new Grid('); i >= 0; i = s.indexOf('new Grid(', i + 1)) {
  calls++; let j = s.indexOf('{', i) + 1, depth = 0, word = '', keys = [], q = null; const end = () => { const k = word.trim().match(/^([A-Za-z_]\w*)\s*(:|\(|$)/); if (k) keys.push(k[1]); word = ''; };
  for (; j < s.length; j++) { const c = s[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === "'" || c === '`' || c === '"') { q = c; word += ' '; continue; } if (depth === 0 && c === '}') break; if (depth === 0 && c === ',') { end(); continue; } if ('([{'.includes(c)) { if (depth === 0) word += c; depth++; continue; } if (')]}'.includes(c)) { depth--; continue; } if (depth === 0) word += c; } end();
  const odd = keys.filter((k) => !known.has(k)); if (odd.length || keys.length < 3) { bad++; console.log(`BAD ${f}: the grid does not know ${odd.join(', ') || 'what it was given'}`); }
} }
if (calls < 5) { bad++; console.log(`BAD only ${calls} grids found`); } console.log(bad ? `${bad} bad` : `${calls} grids, every option known`); process.exit(bad ? 1 : 0);
