// Finds names that are used but never declared: node --expose-internals tools/names.mjs
// (syntax checks cannot see them; they only fail when the line runs). Uses the parser inside node.
import { createRequire } from 'node:module'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
const { parse } = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
const KNOWN = new Set([...Object.getOwnPropertyNames(globalThis), ...'arguments undefined window document NodeFilter navigator location localStorage sessionStorage innerWidth innerHeight devicePixelRatio requestAnimationFrame cancelAnimationFrame addEventListener removeEventListener getComputedStyle self postMessage Image OffscreenCanvas AudioContext OfflineAudioContext webkitAudioContext AudioWorkletNode AudioWorkletProcessor registerProcessor sampleRate currentTime currentFrame AudioBuffer Worker HTMLElement Path2D matchMedia FontFace ImageData createImageBitmap FileReader Element KeyboardEvent PointerEvent ResizeObserver MutationObserver IntersectionObserver screen alert confirm history caches indexedDB onmessage dispatchEvent WorkerGlobalScope Option PeriodicWave require process __dirname'.split(' ')]);
const walk = (d, o = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, o); else if (/\.m?js$/.test(f)) o.push(p); } return o; };
const names = (p, o = []) => { if (!p) return o; switch (p.type) { case 'Identifier': o.push(p.name); break; case 'ObjectPattern': p.properties.forEach((q) => names(q.type === 'RestElement' ? q.argument : q.value, o)); break; case 'ArrayPattern': p.elements.forEach((q) => names(q, o)); break; case 'AssignmentPattern': names(p.left, o); break; case 'RestElement': names(p.argument, o); break; } return o; };
let bad = 0;
for (const file of ['src', 'dev', 'tools'].flatMap((d) => walk(d))) {
  const src = readFileSync(file, 'utf8'); let ast; try { ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }); } catch (e) { console.log(file, e.message); bad++; continue; }
  const isFn = (n) => /Function/.test(n.type), scope = (up, fn) => ({ up, fn, v: new Set() }), fnOf = (s) => { while (!s.fn) s = s.up; return s; };
  const declare = (n, s) => { for (const k in n) { const c = n[k]; if (!c || typeof c !== 'object') continue; for (const x of Array.isArray(c) ? c : [c]) { if (!x?.type) continue; if (x.type === 'VariableDeclaration' && x.kind === 'var') x.declarations.forEach((d) => names(d.id).forEach((i) => s.v.add(i))); if (!isFn(x) && x.type !== 'ClassBody') declare(x, s); } } };
  const block = (list, s) => { for (let x of list) { if (/^Export/.test(x.type) && x.declaration) x = x.declaration; if (x.type === 'VariableDeclaration') x.declarations.forEach((d) => names(d.id).forEach((i) => s.v.add(i))); else if ((x.type === 'FunctionDeclaration' || x.type === 'ClassDeclaration') && x.id) s.v.add(x.id.name); else if (x.type === 'ImportDeclaration') x.specifiers.forEach((q) => s.v.add(q.local.name)); } };
  const see = (name, n, s) => { for (let q = s; q; q = q.up) if (q.v.has(name)) return; if (KNOWN.has(name)) return; bad++; console.log(`${file}:${n.loc.start.line}:${n.loc.start.column + 1}  ${name} is not defined`); };
  const go = (n, s) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach((x) => go(x, s)); return; } switch (n.type) {
    case 'Identifier': return see(n.name, n, s);
    case 'MemberExpression': go(n.object, s); if (n.computed) go(n.property, s); return;
    case 'Property': case 'PropertyDefinition': case 'MethodDefinition': if (n.computed) go(n.key, s); go(n.value, s); return;
    case 'LabeledStatement': return go(n.body, s); case 'BreakStatement': case 'ContinueStatement': case 'ImportDeclaration': case 'MetaProperty': return;
    case 'ExportNamedDeclaration': if (n.declaration) go(n.declaration, s); else if (!n.source) n.specifiers.forEach((q) => see(q.local.name, q, s)); return; case 'ExportAllDeclaration': return;
    case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': { const f = scope(s, true); if (n.id && n.type === 'FunctionExpression') f.v.add(n.id.name); n.params.forEach((p) => names(p).forEach((i) => f.v.add(i))); n.params.forEach((p) => go(p, f)); if (n.body.type === 'BlockStatement') { declare(n.body, f); block(n.body.body, f); go(n.body.body, f); } else go(n.body, f); return; }
    case 'ClassExpression': case 'ClassDeclaration': { const c = scope(s, false); if (n.id) c.v.add(n.id.name); go(n.superClass, s); go(n.body.body, c); return; }
    case 'BlockStatement': case 'StaticBlock': { const b = scope(s, false); block(n.body, b); go(n.body, b); return; }
    case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const b = scope(s, false), h = n.init || n.left; if (h?.type === 'VariableDeclaration') block([h], b); for (const k of ['init', 'left', 'right', 'test', 'update', 'body']) go(n[k], b); return; }
    case 'SwitchStatement': { go(n.discriminant, s); const b = scope(s, false); n.cases.forEach((c) => block(c.consequent, b)); n.cases.forEach((c) => { go(c.test, b); go(c.consequent, b); }); return; }
    case 'CatchClause': { const b = scope(s, false); names(n.param).forEach((i) => b.v.add(i)); go(n.body, b); return; } }
    for (const k in n) if (k !== 'loc' && k !== 'type') { const c = n[k]; if (c && typeof c === 'object') go(c, s); } };
  void fnOf; const top = scope(null, true); declare(ast, top); block(ast.body, top); go(ast.body, top);
}
console.log(bad ? `${bad} to look at` : 'every name is declared'); process.exit(bad ? 1 : 0);
