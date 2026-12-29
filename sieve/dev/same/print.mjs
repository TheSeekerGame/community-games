// Exact fingerprints of whatever the game makes, and the first place where two of them differ.
//   print(value) -> [hash of the values, hash of the order of keys]      every number by its bits, so 0 and -0 are two things
//   plain(value) -> the same as data only, which can be written down and compared       differ(a, b) -> null or { path, was, now, more }
// Of THREE's objects only what shapes the picture is taken (no uuid, id, version). Words of shaders without comments and spaces. Functions only as "there is one".
import { createHash } from 'node:crypto';

const SKIP = new Set(['uuid', 'id', 'version', 'needsUpdate', '_listeners', 'onUpdate', 'onUploadCallback', 'onDispose', '__version', 'updateRanges', 'usage', 'gpuType']);
export function bare(s) {                                       // a shader without comments, spaces and line breaks; lines with # stay lines
  let o = ''; for (const l of s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n')) { const t = l.replace(/\/\/.*$/, '').replace(/\s+/g, ' ').trim(); if (!t) continue; if (t[0] === '#') o += `${o && !o.endsWith('\n') ? '\n' : ''}${t}\n`; else o += (o && /\w$/.test(o) ? ' ' : '') + t.replace(/ ?([-+*/=<>!&|?:;,(){}[\]]) ?/g, '$1'); } return o;
}
let lib = null; export const setLib = (L) => { lib = L; };        // THREE.ShaderLib, to see what onBeforeCompile makes of it

const texture = (t) => ({ tex: t.constructor.name, image: Array.isArray(t.image) ? t.image.map(image) : image(t.image), wrap: [t.wrapS, t.wrapT, t.wrapR], filter: [t.magFilter, t.minFilter], format: t.format, type: t.type, internal: t.internalFormat, mips: t.generateMipmaps, flip: t.flipY, space: t.colorSpace, aniso: t.anisotropy, offset: t.offset?.toArray(), repeat: t.repeat?.toArray(), target: t.isRenderTargetTexture ? 1 : undefined });
const image = (i) => (!i ? null : i.data && i.width ? { data: i.data, width: i.width, height: i.height, depth: i.depth } : i);
const attribute = (a) => (a.isInterleavedBufferAttribute ? { array: a.data.array, stride: a.data.stride, offset: a.offset, itemSize: a.itemSize, normalized: a.normalized, each: a.data.meshPerAttribute } : { array: a.array, itemSize: a.itemSize, normalized: a.normalized, each: a.meshPerAttribute });
const geometry = (g) => { const o = { geo: 1, attributes: {}, index: g.index ? g.index.array : null, groups: g.groups, range: [g.drawRange.start, g.drawRange.count === Infinity ? -1 : g.drawRange.count], instances: g.instanceCount === Infinity ? -1 : g.instanceCount, box: g.boundingBox && [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()], sphere: g.boundingSphere && [...g.boundingSphere.center.toArray(), g.boundingSphere.radius], userData: g.userData }; for (const k in g.attributes) o.attributes[k] = attribute(g.attributes[k]); return o; };
function uniforms(U) { const o = {}; for (const k in U) o[k] = U[k] && typeof U[k] === 'object' && 'value' in U[k] ? U[k].value : U[k]; return o; }
function material(m) {
  const o = { mat: m.type, defines: m.defines || {} }; for (const k of Object.keys(m)) if (!SKIP.has(k) && !k.startsWith('_') && !['type', 'name', 'defines', 'uniforms', 'vertexShader', 'fragmentShader', 'onBeforeCompile', 'customProgramCacheKey', 'uniformsGroups'].includes(k) && !k.startsWith('is')) o[k] = m[k];
  if (m.vertexShader) { o.vertexShader = bare(m.vertexShader); o.fragmentShader = bare(m.fragmentShader); } if (m.uniforms) o.uniforms = uniforms(m.uniforms); if (m.color) o.color = [m.color.r, m.color.g, m.color.b];
  if (Object.hasOwn(m, 'onBeforeCompile')) { const L = lib?.[{ MeshBasicMaterial: 'basic', MeshLambertMaterial: 'lambert', MeshStandardMaterial: 'standard', MeshPhongMaterial: 'phong', PointsMaterial: 'points', MeshDepthMaterial: 'depth' }[m.type]], S = { vertexShader: m.vertexShader || L?.vertexShader || '', fragmentShader: m.fragmentShader || L?.fragmentShader || '', uniforms: { ...(m.uniforms || {}) }, defines: { ...m.defines } }; m.onBeforeCompile(S, { capabilities: {} }); o.made = { vert: bare(S.vertexShader), frag: bare(S.fragmentShader), uniforms: uniforms(S.uniforms) }; o.key = m.customProgramCacheKey ? 1 : 0; }
  return o;
}
function object(m) {
  const o = { obj: m.type, name: m.name || undefined, position: m.position.toArray(), turn: [m.quaternion.x, m.quaternion.y, m.quaternion.z, m.quaternion.w], scale: m.scale.toArray(), visible: m.visible, order: m.renderOrder, layers: m.layers.mask, culled: m.frustumCulled, auto: m.matrixAutoUpdate, casts: m.castShadow, userData: m.userData };
  if (m.geometry) o.geometry = m.geometry; if (m.material) o.material = m.material; for (const k of ['customDepthMaterial', 'instanceMatrix', 'instanceColor']) if (m[k]) o[k] = m[k]; if (m.isInstancedMesh) o.count = m.count; if (!m.matrixAutoUpdate) o.matrix = m.matrix.elements; if (m.children.length) o.children = m.children; return o;
}
// one step from a thing of the game to plain data; everything else walks through this
function step(v) {
  if (v.isBufferGeometry) return geometry(v); if (v.isMaterial) return material(v); if (v.isTexture) return texture(v); if (v.isObject3D) return object(v); if (v.isBufferAttribute || v.isInterleavedBufferAttribute) return attribute(v); if (v.isWebGLRenderTarget) return { target: [v.width, v.height, v.depth], textures: v.textures, depth: v.depthTexture };
  if (v.isVector2 || v.isVector3 || v.isVector4 || v.isQuaternion || v.isColor) return v.toArray(); if (v.isMatrix4 || v.isMatrix3) return v.elements;
  if (typeof v.printed === 'function') return v.printed(); if (v instanceof Map) return [...v]; if (v instanceof Set) return { set: [...v] }; if (v instanceof ArrayBuffer) return new Uint8Array(v); return v;
}
const isTyped = (v) => ArrayBuffer.isView(v) && !(v instanceof DataView), odd = (v) => v instanceof Promise || v instanceof WeakMap || v instanceof WeakSet || v instanceof RegExp;
const keysOf = (v) => Object.keys(v).filter((k) => v[k] !== undefined && !SKIP.has(k));

class Sink { constructor() { this.h = createHash('sha1'); this.b = Buffer.allocUnsafe(1 << 16); this.n = 0; }
  room(k) { if (this.n + k > this.b.length) { this.h.update(this.b.subarray(0, this.n)); this.n = 0; } }
  tag(t) { this.room(1); this.b[this.n++] = t; } num(v) { this.room(9); this.b[this.n++] = 1; this.n = this.b.writeDoubleLE(v !== v ? NaN : v, this.n); }
  str(s) { const l = Buffer.byteLength(s); this.room(5); this.b[this.n++] = 2; this.n = this.b.writeUInt32LE(l, this.n); if (l > this.b.length) { this.room(this.b.length); this.h.update(s); } else { this.room(l); this.n += this.b.write(s, this.n); } }
  raw(v) { this.str(v.constructor.name); this.num(v.length); this.room(this.b.length); this.h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); }
  end() { this.h.update(this.b.subarray(0, this.n)); return this.h.digest('base64').slice(0, 14); } }
export function print(value) {
  const S = new Sink(), K = new Sink(), up = []; let n = 0;
  const go = (v) => {
    if (++n > 4e7) throw new Error('too much to print: take less of it'); switch (typeof v) { case 'number': S.num(v); return; case 'string': S.str(v); return; case 'boolean': S.tag(v ? 3 : 4); return; case 'undefined': S.tag(5); return; case 'function': S.tag(6); return; case 'bigint': S.str(`${v}n`); return; case 'symbol': S.tag(7); return; } if (v === null) { S.tag(8); return; }
    if (isTyped(v)) { S.raw(v); return; } if (odd(v)) { S.tag(9); return; } const at = up.lastIndexOf(v); if (at >= 0) { S.tag(10); S.num(up.length - at); return; } up.push(v); const p = step(v);
    if (isTyped(p)) S.raw(p); else if (Array.isArray(p)) { S.tag(11); S.num(p.length); for (let i = 0; i < p.length; i++) go(p[i]); }
    else { const k = keysOf(p); for (const x of k) K.str(x); K.tag(12); k.sort(); S.tag(13); S.num(k.length); for (const x of k) { S.str(x); go(p[x]); } } up.pop();
  }; go(value); return [S.end(), K.end()];
}
export function plain(value) {
  const up = []; const go = (v) => { switch (typeof v) { case 'function': return '<function>'; case 'symbol': return '<symbol>'; case 'bigint': return `${v}n`; case 'object': break; default: return v; } if (v === null) return v; if (isTyped(v)) return v.slice(); if (odd(v)) return `<${v.constructor.name}>`; const at = up.lastIndexOf(v); if (at >= 0) return `<${up.length - at} up>`; up.push(v); const p = step(v); let o; if (isTyped(p)) o = p.slice(); else if (Array.isArray(p)) o = Array.from(p, go); else { o = {}; for (const k of keysOf(p)) o[k] = go(p[k]); } up.pop(); return o; }; return go(value);
}
const word = (v) => { if (v === undefined) return 'nothing'; if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v); if (typeof v === 'string') return JSON.stringify(v.length > 160 ? `${v.slice(0, 160)}...` : v); if (isTyped(v)) return `${v.constructor.name}(${v.length})`; const s = JSON.stringify(v, (k, x) => (isTyped(x) ? `${x.constructor.name}(${x.length})` : Object.is(x, -0) ? '-0' : x)); return s && s.length > 160 ? `${s.slice(0, 160)}...` : s; };
const line = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; const s = Math.max(0, i - 40); return [`...${a.slice(s, i + 80)}`, `...${b.slice(s, i + 80)}`, i]; };
// are these the same triangles in another order (or with another first corner)?
function shuffled(a, b) { const rows = (g) => { const I = g.index, A = Object.keys(g.attributes).sort().map((k) => g.attributes[k]), n = A[0].array.length / A[0].itemSize, at = (i) => A.map((x) => Array.from(x.array.subarray(i * x.itemSize, (i + 1) * x.itemSize)).join()).join(';'), L = [], m = I ? I.length : n; for (let i = 0; i + 2 < m; i += 3) { const t = [0, 1, 2].map((k) => at(I ? I[i + k] : i + k)), f = t.indexOf(t.slice().sort()[0]); L.push(t.slice(f).concat(t.slice(0, f)).join('|')); } return L.sort(); }; try { const x = rows(a), y = rows(b); return x.length === y.length && x.every((v, i) => v === y[i]); } catch { return false; } }
export function differ(a, b, path = '') {
  if (Object.is(a, b)) return null; const D = (more) => ({ path: path || '(itself)', was: word(a), now: word(b), more }); if (typeof a !== typeof b || a === null || b === null) return D(); if (typeof a === 'string') { const [x, y, i] = line(a, b); return { path: path || '(itself)', was: JSON.stringify(x), now: JSON.stringify(y), more: `from letter ${i}` }; } if (typeof a !== 'object') return D(Math.abs(a - b) ? `off by ${Math.abs(a - b)}` : '');
  if (isTyped(a) || isTyped(b)) { if (a.constructor !== b.constructor) return D(); let f = -1, n = 0; const l = Math.min(a.length, b.length); for (let i = 0; i < l; i++) if (!Object.is(a[i], b[i])) { if (f < 0) f = i; n++; } if (f < 0) return a.length === b.length ? null : { ...D('the rest is the same') }; return { path: `${path}[${f}]`, was: word(a[f]), now: word(b[f]), more: `${n} of ${l} numbers differ${a.length === b.length ? '' : `, and ${a.length} are now ${b.length}`}` }; }
  if (Array.isArray(a) !== Array.isArray(b)) return D(); if (Array.isArray(a)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const d = differ(a[i], b[i], `${path}[${i}]`); if (d) return a.length === b.length ? d : { ...d, more: `${d.more ? `${d.more}; ` : ''}${a.length} are now ${b.length}` }; } return a.length === b.length ? null : { path: `${path}.length`, was: String(a.length), now: String(b.length), more: `the first one more: ${word((a.length > b.length ? a : b)[Math.min(a.length, b.length)])}` }; }
  const k = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort(); for (const x of k) { const d = differ(a[x], b[x], path ? `${path}.${x}` : x); if (d) return a.geo && b.geo && shuffled(a, b) ? { ...d, more: `${d.more || ''}; the SAME triangles, in another order` } : d; } return null;
}
// where two things with equal values name their keys in another order
export function orders(a, b, path = '') { if (!a || !b || typeof a !== 'object' || isTyped(a)) return null; if (Array.isArray(a)) { for (let i = 0; i < a.length; i++) { const d = orders(a[i], b[i], `${path}[${i}]`); if (d) return d; } return null; } const x = Object.keys(a).join(), y = Object.keys(b).join(); if (x !== y) return { path: path || '(itself)', was: x.slice(0, 200), now: y.slice(0, 200), more: 'the values are equal, only the keys come in another order' }; for (const k in a) { const d = orders(a[k], b[k], path ? `${path}.${k}` : k); if (d) return d; } return null; }
