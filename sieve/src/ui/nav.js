// Moving about a window without a pointer: the arrows (or WASD, or a pad) go to the nearest
// thing in that direction, Enter or E chooses it, Q or Esc goes back, Tab turns the page.
import { dirOf, HOT } from './keys.js';

const LIVE = 'button:not([disabled]), input:not([disabled]), textarea, [tabindex="0"]';
export const focusables = (root) => [...root.querySelectorAll(LIVE)].filter((e) => e.offsetParent !== null && e.tabIndex >= 0 && getComputedStyle(e).visibility !== 'hidden');

export function step(root, dir) {                              // the nearest one that way; true if there was one
  const list = focusables(root), a = root.contains(document.activeElement) ? document.activeElement : null;
  if (!a) { const f = root.querySelector('[data-first]') || list[0]; f?.focus({ preventScroll: true }); return !!f; }
  if (a._slide && (dir === 'left' || dir === 'right')) { a._slide(dir === 'left' ? -1 : 1); return true; }
  const A = a.getBoundingClientRect(), ax = A.left + A.width / 2, ay = A.top + A.height / 2, H = dir === 'left' || dir === 'right', s = dir === 'left' || dir === 'up' ? -1 : 1; let best = null, bd = Infinity;
  for (const e of list) {
    if (e === a) continue; const B = e.getBoundingClientRect();
    const gap = H ? (s > 0 ? B.left - A.right : A.left - B.right) : (s > 0 ? B.top - A.bottom : A.top - B.bottom), mid = ((H ? B.left + B.width / 2 - ax : B.top + B.height / 2 - ay)) * s;
    if (mid <= 1 || gap < -Math.min(H ? A.width : A.height, H ? B.width : B.height) * 0.5) continue;
    const over = H ? Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) : Math.min(A.right, B.right) - Math.max(A.left, B.left), side = over > 0 ? 0 : -over, off = H ? Math.abs(B.top + B.height / 2 - ay) : Math.abs(B.left + B.width / 2 - ax);
    const d = Math.max(0, gap) + side * 3 + off * (over > 0 ? 0.25 : 0.6); if (d < bd) { bd = d; best = e; }
  }
  if (!best && !H && a.closest('.settings')) {                     // the end of a column runs on into the next
    const C = list.filter((e) => e.closest('.settings')).map((e) => [e, e.getBoundingClientRect()]).filter(([, B]) => (B.left - A.left) * s > a.closest('.settings').clientWidth * 0.3); C.sort((p, q) => (Math.abs(p[1].left - A.left) - Math.abs(q[1].left - A.left)) || (p[1].top - q[1].top) * s); best = C[0]?.[0] || null;
  }
  if (best) { best.focus({ preventScroll: true }); best._sel?.(); } return !!best;
}

export class Nav {
  constructor(ui) { this.ui = ui; this.held = null; this.pad = { b: [], dir: null, next: 0 }; }
  // returns true if the key was the interface's
  down(e) {
    const ui = this.ui, w = ui.win, a = document.activeElement, typing = a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && w.root.contains(a), c = e.code;
    if (c === 'Escape' && performance.now() - (ui.input?.lostAt ?? -1e9) < 350) return true;       // the same Esc that let the mouse go
    if (c === 'Escape' && ui.input) ui.input.escAt = performance.now();
    if (typing && a.tagName === 'TEXTAREA') { if (e.isComposing) return 'type'; if (c === 'Escape') { if (!e.repeat) { a.blur(); ui.back(); } return true; } if (c === 'Enter' && !e.shiftKey) { if (!e.repeat) a._enter?.(); return true; } return 'type'; }          // several lines: all keys write, and what is written stays
    if (typing) {
      if (c === 'Escape' || (c === 'KeyQ' && a.inputMode === 'numeric' && !a.value)) { if (e.repeat) return true; if (a.value) { a.value = ''; a.dispatchEvent(new Event('input')); } else { a.blur(); ui.back(); } return true; }
      if (c === 'ArrowUp' || c === 'ArrowDown') { step(w.root, c === 'ArrowUp' ? 'up' : 'down'); return true; }
      if (c === 'Enter') { a._enter?.(); return true; }
      if (c === 'Tab') { step(w.root, e.shiftKey ? 'up' : 'down'); return true; }
      return 'type';
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return 'type';
    if (w.key?.(c, e)) return true;
    if (HOT[c] && !e.repeat && ui.name in ui.sources && HOT[c] in ui.sources) { if (HOT[c] === ui.name) ui.close(); else ui.turn(HOT[c]); return true; }
    const d = dirOf(c);
    if (d) { this.move(d, e.repeat); return true; }
    if (c === 'Tab') { if (w.page) w.page(e.shiftKey ? -1 : 1); else this.move(e.shiftKey ? 'up' : 'down'); return true; }
    if (c === 'Enter' || c === 'KeyE' || c === 'Space') { if (!e.repeat) this.choose(c); return true; }
    if (c === 'Escape' || c === 'KeyQ' || c === 'Backspace') { if (!e.repeat) ui.back(); return true; }
    return !/^F\d+$/.test(c);
  }
  up(e) { if (this.held && ['Enter', 'KeyE', 'Space', 'pad'].includes(e.code)) { this.held.release(); this.held = null; } }
  move(d, held = false) { const w = this.ui.win; this.ui.root.classList.add('bykeys'); const was = document.activeElement; if (w.move?.(d)) return; const on = step(w.root, d); if (document.activeElement !== was) this.ui.bus.emit('ui-move', {}); else if (!on && !held && w.page && (d === 'left' || d === 'right')) w.page(d === 'left' ? -1 : 1); }      // nothing further that way: the next page of the book
  choose(c) {
    const w = this.ui.win; this.ui.root.classList.add('bykeys'); if (c === 'Space' && w.main) { w.main(); return; }
    const a = document.activeElement; if (!a || !w.root.contains(a)) { step(w.root, 'down'); return; }
    if (a.press) { this.held = a; a.press(); } else if (a.tagName === 'INPUT') a.focus(); else a.click();
  }
  hushPad() { const g = globalThis.navigator?.getGamepads?.()?.find?.((x) => x && x.connected), b = !!g?.buttons[1]?.pressed; if (b && !this.wasB && !this.ui.hud.asking) this.ui.hud.hush(); this.wasB = b; }
  // a gamepad, while a window is open; outside windows the game reads it itself
  poll(now) {
    if (this.ui.win?.playing) return;                             // the page reads it itself then
    const g = globalThis.navigator?.getGamepads?.()?.find?.((x) => x && x.connected); if (!g) return; const P = this.pad, b = g.buttons.map((x) => x.pressed), hit = (i) => b[i] && !P.b[i];
    const x = g.axes[0] || 0, y = g.axes[1] || 0, d = b[12] || y < -0.6 ? 'up' : b[13] || y > 0.6 ? 'down' : b[14] || x < -0.6 ? 'left' : b[15] || x > 0.6 ? 'right' : null;
    if (P.b.length) { if (d && (d !== P.dir || now > P.next)) { P.next = now + (d !== P.dir ? 0.34 : 0.11); this.move(d); } if (hit(0)) this.choose('pad'); if (P.b[0] && !b[0]) this.up({ code: 'pad' }); if (hit(1)) this.ui.back(); if (hit(9)) { this.ui.back(); if (this.ui.name === 'pause' && this.ui.win) this.ui.back(); } if (hit(2)) this.choose('Space'); if (hit(4)) this.ui.win?.page?.(-1); if (hit(5)) this.ui.win?.page?.(1); }
    P.dir = d; P.b = b;
  }
}
