// The drawn look's pictures of things: the bodies themselves (gfx/portrait.js), once drawn, then kept. All of it gives null when the look is pixels or nothing can be drawn,
// and whoever asked draws it by hand then.
//   artIcon(item, n) -> canvas n by n of our pixels      piecePix(item, n, how) toolPix(id, gear | null, n) -> Pix, to be put into other pictures      painter() -> Portrait | null
//   item: a species of animal (codex.js asThing), a thing of the satchel, or { kind: 'shot', shot }
import { FINE, Pix, size } from './pix.js';
import { Portrait } from '../gfx/portrait.js';
import { pieceOf } from '../craft/pieces.js';
import { upOf } from '../craft/refine.js';
import { planOf, lay } from '../life/creature-lay.js';
import { toolGeometry } from '../craft/tool-model.js';
import { PLANS } from '../craft/plans.js';
import { formOf, LEAN, yawOf } from './forms.js';

let A = null, bad = false; const kept = new Map(); FINE.look(() => kept.clear());
export function painter() { if (!FINE.on || bad) return null; if (A?.lost) { A = null; kept.clear(); } if (!A) try { A = new Portrait(); } catch (e) { bad = true; console.error('portrait:', e); return null; } return A; }
// a picture that is made once for each key and size
function once(key, n, f) { const k = `${key}|${n}|${FINE.k}`; let c = kept.get(k); if (!c) { c = document.createElement('canvas'); c.width = c.height = Math.round(n * FINE.k); const g = c.getContext('2d'); g.scale(FINE.k, FINE.k); f(g); if (kept.size > 420) for (const o of [...kept.keys()].slice(0, 120)) kept.delete(o); kept.set(k, c); } return c; }
// how some of them are best looked at
const VIEW = { keepsake: { tilt: 0.75, spin: 0.6 }, bottle: { tilt: 0.12, spin: 0.2 }, vessel: { tilt: 0.24, spin: 0.5 } };
const keyOf = (it) => (it.kind === 'shot' ? `shot${it.shot.base}${it.shot.tint}` : `${it.kind}|${it.root ?? it.seed}|${it.tint || ''}|${Object.entries(upOf(it) || {})}|${it.beast || ''}${it.find || VIEW[it.kind] ? it.name : ''}`);
const drawn = (it, n, o = null) => { const P = painter(); if (!P) return null; try { return once(`${keyOf(it)}${o ? JSON.stringify(o) : ''}`, n, (g) => P.piece(g, pieceOf(it), 0, 0, n, { up: upOf(it), ...(VIEW[it.kind] || {}), ...o })); } catch (e) { console.error('icon:', it.kind, e); return null; } };
// an animal is its own body, seen from the side and a little from the front
const animal = (s, n) => { const P = painter(); if (!P) return null; try { return once(`life${s.id}|${s.seed}|${s.role}`, n, (g) => { const o = lay(planOf(s, s.world || null), true); o.computeBoundingBox(); const b = o.boundingBox, x = (b.max.x - b.min.x) / 2, y = (b.max.y - b.min.y) / 2, z = (b.max.z - b.min.z) / 2, flat = y < Math.max(x, z) * 0.34, k = 1.02 / Math.max(y, z * 0.9 + x * 0.44, 1e-3);          // what is flat is seen from above
      o.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2); o.scale(k, k, k); P.piece(g, o, 0, 0, n, { spin: flat ? 0.9 : 1.12, tilt: flat ? 0.95 : 0.12 }); o.dispose(); }); } catch (e) { console.error('animal:', s.role, e); return null; } };
export function artIcon(it, n = 24) { const s = it.medium || it.kind === 'singular' ? animal(it, n) : drawn(it, n); if (!s) return null; const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c._u = [n, n]; return size(c); }
const asPix = (s, n) => s && new Pix(n).vec((c) => c.drawImage(s, 0, 0, n, n));
export const piecePix = (it, n = 22, o = null) => asPix(drawn(it, n, o), n);
const PLAIN = { kind: 'metal', species: 7, seed: 7, tint: [0.34, 0.38, 0.43], props: {} };
export function toolPix(id, gear, n = 22) {
  const P = painter(); if (!P || !PLANS[id]) return null; const L = gear?.parts?.length ? gear.parts : PLANS[id].slots.map((s) => ({ ...PLAIN, slot: s.id })), picks = Object.fromEntries(L.map((p) => [p.slot, p]));
  try { return asPix(once(`tool${id}|${L.map((p) => `${p.kind}${p.species ?? p.seed}${p.tint}`)}|${gear?.stats?.band || 0}`, n, (g) => P.tool(g, formOf(toolGeometry, id, picks, gear?.stats), 0, 0, n, { yaw: yawOf(id, 0.6), lean: LEAN[id] || 0, whole: true, room: 0.98 })), n); } catch (e) { console.error('tool:', id, e); return null; }
}
