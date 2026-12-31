// The drawn look's pictures of things: the bodies themselves (gfx/portrait.js), once drawn, then kept. All of it gives null when the look is pixels or nothing can be drawn,
// and whoever asked draws it by hand then.
//   artIcon(item, n) -> canvas n by n of our pixels      piecePix(item, n, how) toolPix(id, gear | null, n) -> Pix, to be put into other pictures      painter() -> Portrait | null
//   thingArt(item, n) goodArt(id, mark, tints, n) -> canvas      in both looks: in pixels one of the picture's for each of ours      paintGood(ctx, id, mark, tints, x, y, n, turn, room)      a thing of the shop onto a context
//   weaponArt(trio, w, h, lean) armorArt(piece, n) -> canvas
//   item: a species of animal (codex.js asThing), a thing of the satchel, or { kind: 'form' | 'look' } (craft/pieces.js)
import { FINE, Pix, size } from './pix.js';
import { Portrait } from '../gfx/portrait.js';
import { pieceOf } from '../craft/pieces.js';
import { planOf, lay } from '../life/creature-lay.js';
import { itemIcon } from './icons.js';
import { GOODS } from '../craft/goods.js';
import { formOf, LEAN, yawOf } from './forms.js';
import { BufferAttribute } from '../three.js';
import { makeWeapon } from '../fight/looks.js';
import { read } from '../fight/chain.js';
import { build } from '../craft/trio.js';
import { lookOf } from '../craft/armor.js';

let A = null, bad = false; const kept = new Map(); FINE.look(() => kept.clear());
const step = () => (FINE.on ? FINE.k : 1);
function brush() { if (bad) return null; if (A?.lost) { A = null; kept.clear(); } if (!A) try { A = new Portrait(); } catch (e) { bad = true; console.error('portrait:', e); return null; } return A; }
export const painter = () => (FINE.on ? brush() : null);
// a picture that is made once for each key and size
function once(key, n, f) { const q = step(), k = `${key}|${n}|${q}`; let c = kept.get(k); if (!c) { c = document.createElement('canvas'); c.width = c.height = Math.round(n * q); const g = c.getContext('2d'); g.scale(q, q); f(g); if (kept.size > 420) for (const o of [...kept.keys()].slice(0, 120)) kept.delete(o); kept.set(k, c); } return c; }
// how some of them are best looked at
const VIEW = { keepsake: { tilt: 0.75, spin: 0.6 }, bottle: { tilt: 0.12, spin: 0.2 }, vessel: { tilt: 0.24, spin: 0.5 } };
const keyOf = (it) => (`${it.kind}|${it.root ?? it.seed}|${it.tint || ''}|${it.beast || ''}${it.find || VIEW[it.kind] ? it.name : ''}`);
const drawn = (it, n, o = null, P = painter()) => { if (!P) return null; try { return once(`${keyOf(it)}${o ? JSON.stringify(o) : ''}`, n, (g) => P.piece(g, pieceOf(it), 0, 0, n, { ...(VIEW[it.kind] || {}), ...o })); } catch (e) { console.error('icon:', it.kind, e); return null; } };
// an animal is its own body, seen from the side and a little from the front
const animal = (s, n) => { const P = painter(); if (!P) return null; try { return once(`life${s.id}|${s.seed}|${s.role}`, n, (g) => { const o = lay(planOf(s, s.world || null), true); o.computeBoundingBox(); const b = o.boundingBox, x = (b.max.x - b.min.x) / 2, y = (b.max.y - b.min.y) / 2, z = (b.max.z - b.min.z) / 2, flat = y < Math.max(x, z) * 0.34, k = 1.02 / Math.max(y, z * 0.9 + x * 0.44, 1e-3);          // what is flat is seen from above
      o.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2); o.scale(k, k, k); P.piece(g, o, 0, 0, n, { spin: flat ? 0.9 : 1.12, tilt: flat ? 0.95 : 0.12 }); o.dispose(); }); } catch (e) { console.error('animal:', s.role, e); return null; } };
export function artIcon(it, n = 24) { const s = it.medium || it.kind === 'singular' ? animal(it, n) : drawn(it, n); if (!s) return null; return own(s, n); }
const own = (s, n) => { const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c._u = [n, n]; c.classList.add('pic'); return size(c); };
export const thingArt = (it, n) => { const s = drawn(it, n, null, brush()); return own(s || itemIcon(it), n); };
const asPix = (s, n) => s && new Pix(n).vec((c) => c.drawImage(s, 0, 0, n, n));
export const piecePix = (it, n = 22, o = null) => asPix(drawn(it, n, o), n);
// what the shop sells, with its mark, in the color of what paid for it
export function paintGood(g, id, mark, tints, x, y, n, turn = 0.6, room = 0.94) { const P = brush(), wing = id === 'wing'; if (P) try { P.tool(g, formOf(id, mark, tints), x, y, n, { yaw: wing && turn === 0.6 ? 1 : yawOf(id, turn), lean: wing ? 0.42 : LEAN[id] || 0, whole: true, room: wing && room > 0.9 ? 1.7 : room }); } catch (e) { console.error('good:', id, e); } }
const good = (id, mark, tints, n) => once(`good${id}|${mark}|${tints || ''}`, n, (g) => paintGood(g, id, mark, tints, 0, 0, n));
export const goodArt = (id, mark, tints, n) => own(good(id, mark, tints, n), n), toolPix = (id, gear, n = 22) => (painter() && GOODS[id] ? asPix(good(id, gear?.mark || 1, gear?.tints, n), n) : null);
// a whole weapon of three parts, w by h of our pixels, hanging in its frame; lean: how far it lies across
export function weaponArt(trio, w, h, lean = 0) {
  const q = step(), k = `trio${JSON.stringify(trio)}|${w}|${h}|${lean}|${q}`; let c = kept.get(k); if (!c) {
    c = document.createElement('canvas'); c.width = Math.round(w * q); c.height = Math.round(h * q); const g = c.getContext('2d'), P = brush(), S = Math.max(w, h); g.scale(q, q); if (P) try {
      const b = build(trio), m = makeWeapon(b.kind, null, { trio, element: read(b).el || null }); let o = null; m.object.traverse((x) => { if (x.isSkinnedMesh && !o) o = x.geometry; }); o = o.clone(); o.computeBoundingBox(); const B = o.boundingBox, n = o.attributes.position.count, aux = new Float32Array(n * 2).map((_, i) => (i & 1 ? -1 : 0)); o.translate(-(B.min.x + B.max.x) / 2, -(B.min.y + B.max.y) / 2, -(B.min.z + B.max.z) / 2); o.setAttribute('aux', new BufferAttribute(aux, 2));
      const f = { geo: o, h: (B.max.y - B.min.y) / 2, r: Math.max(B.max.x - B.min.x, B.max.z - B.min.z) / 2, n: 0, mid: [0, 1, 2, 3].map(() => [0, 0, 0, 0]) }; P.tool(g, f, (w - S) / 2, (h - S) / 2, S, { yaw: 0.55, lean, whole: true, room: lean ? 0.94 : Math.min(0.96, 0.96 * (w / S) / Math.min(1, f.r / f.h + 0.02)) }); o.dispose(); m.dispose?.();
    } catch (e) { console.error('weapon:', e); } kept.set(k, c);
  }
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); o._u = [w, h]; o.classList.add('pic'); return size(o);
}
const PIECE = { visor: 'visor', chest: 'plating', gloves: 'glove', boots: 'boots' };
// a piece of armor (craft/armor.js)
export const armorArt = (q, n) => { const l = lookOf(q); return goodArt(PIECE[q.at], l.mark, l.tints, n); };
