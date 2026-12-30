// Keys, mouse, pad and touch, reduced to a few intentions. Read once a frame:
//   i.move [x, y] -1..1    i.look [dx, dy] radians this frame    i.held(name)  i.hit(name)  i.let(name)   i.wheel
// Space is one key for going faster: held, it is `run`, on foot and at the helm alike; tapped, or pressed while standing, in the air
// or in water, it is `jump`. i.space says which of these the moment calls for: 'walk' | 'both' | 'fast' | 'jump'. Shift is `run` too.
// fight (game/fight.js sets it): three keys mean `hit`, `power` and `dash`: E F Space, J K L, the mouse, X Y B or the triggers of a pad; and one always runs. What a key means is settled when it goes down and stays so until it is let go:
// nobody gathers, scans, jumps or dashes by a key held over the border of a fight. After it a held dash is running, a held hit nothing
// On a pad in a fight: left and right another weapon, down puts it away; else, on foot, RT takes it out
// X is `down` in water and `sip0`, the first potion, everywhere else; Z, `flask`, is the second. On a pad in a fight: up and the right stick. tap: where glass was touched for a moment, [x, y], until somebody takes it
// Names: use jump run sit view ring back map bag inside land sense up down alt1..3. The touch layer calls i.touch(...).
const KEYS = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'bwd', ArrowDown: 'bwd', KeyA: 'lft', ArrowLeft: 'lft', KeyD: 'rgt', ArrowRight: 'rgt', Space: 'space', ShiftLeft: 'shift', ShiftRight: 'shift', KeyE: 'use', Enter: 'use', KeyF: 'ring', KeyC: 'sit', KeyV: 'view', KeyQ: 'back', Escape: 'esc', KeyM: 'map', KeyK: 'arms', KeyO: 'shop', Tab: 'sense', KeyI: 'bag', KeyB: 'build', Digit1: 'n0', Digit2: 'n1', Digit3: 'n2', Digit4: 'n3', Digit5: 'n4', Digit6: 'n5', Digit7: 'n6', Digit8: 'n7', Digit9: 'n8', Digit0: 'n9', KeyJ: 'codex', KeyL: 'land', KeyX: 'down', ControlLeft: 'down', KeyR: 'alt1', KeyT: 'alt2', KeyG: 'alt3', KeyZ: 'flask', KeyP: 'photo', KeyH: 'ride', KeyN: 'pocket', KeyU: 'hud',
};
const PAD = { 0: 'jump', 1: 'back', 2: 'use', 3: 'ring', 4: 'sense', 5: 'run', 6: 'down', 7: 'fwdT', 8: 'map', 9: 'esc', 10: 'view', 11: 'sit', 12: 'bag', 13: 'land', 14: 'alt1', 15: 'codex' }, PAD_FIGHT = { 1: 'dash', 2: 'hit', 3: 'power', 4: 'alt1', 5: 'dash', 6: 'power', 7: 'hit', 11: 'flask', 12: 'sip0', 13: 'arm', 14: 'prevarm', 15: 'nextarm' };
export const FIGHT = { KeyE: 'hit', KeyF: 'power', Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyJ: 'hit', KeyK: 'power', KeyL: 'dash' };
export class Input {
  constructor(el) {
    this.el = el; this.down = new Set(); this.pressed = new Set(); this.freed = new Set(); this.move = [0, 0]; this.look = [0, 0]; this.wheel = 0; this._d = [0, 0]; this._w = 0; this.sens = 1; this.invert = false; this.fine = 1; this.enabled = true; this.locked = false; this.tm = [0, 0]; this.padWas = {}; this.last = 'keys'; this.idle = 0; this.pointer = [0, 0]; this.dragging = false; this.ax = [0, 0, 0, 0]; this.loose = 0; this.space = 'jump'; this.sp = null; this.still = 0; this.fast = false; this.as = {}; this.fight_ = false; this.tap = null;
    addEventListener('keydown', (e) => { const a = (this.fight_ && FIGHT[e.code]) || KEYS[e.code]; if (!a) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; if (this.enabled && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault(); this.last = 'keys'; this.idle = 0; if (this.again && this.enabled && e.code !== 'Escape') this.lock(); if (e.repeat) return; this.as[e.code] = a; if (a === 'space') this._space(); else this.press(a); if (e.code === 'KeyX') this.press('sip0'); });
    addEventListener('keyup', (e) => { const a = this.as[e.code]; this.as[e.code] = null; if (a === 'space') this._unspace(); else if (a) this.release(a); if (e.code === 'KeyX') this.release('sip0'); }); addEventListener('blur', () => { this.sp = null; this.still = 0; this.fast = false; for (const a of [...this.down]) this.release(a); });
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; this.dragging = true; this.idle = 0; if (this.enabled && !this.locked && this.wantLock) { try { const p = el.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* fine without */ } } const i = e.button === 0 ? 0 : e.button === 2 ? 1 : -1; if (this.locked && i >= 0) this.press(this.as[`m${i}`] = (this.fight_ ? ['hit', 'power'] : ['use', 'ring'])[i]); });
    addEventListener('pointerup', (e) => { this.dragging = false; const k = e.button === 0 ? 'm0' : 'm1'; if (this.as[k]) this.release(this.as[k]); this.as[k] = null; }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) this.lockAt = performance.now(); if (was && !this.locked && !this.freeing && performance.now() - (this.lockAt ?? -1e9) > 600 && this.enabled && document.hasFocus()) { this.lostAt = performance.now(); this.pressed.add('esc'); } this.freeing = false; this.loose = 0; });
    addEventListener('pointerdown', (e) => { if (e.target?.closest?.('button')) return; this.pointer[0] = e.clientX; this.pointer[1] = e.clientY; }, true);
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' && e.target?.closest?.('button')) return; if (e.pointerType === 'mouse') this.last = this.last === 'pad' ? 'keys' : this.last; if (this.enabled && !this.locked && !this.dragging && e.pointerType === 'mouse') this.loose = Math.min(300, this.loose + Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0)); this.pointer[0] = e.clientX; this.pointer[1] = e.clientY; if (!this.enabled || e.pointerType === 'touch') return; if (this.locked || this.dragging) { this._d[0] += e.movementX || 0; this._d[1] += e.movementY || 0; this.idle = 0; } });
    el.addEventListener('wheel', (e) => { if (this.enabled && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); this._d[0] += e.deltaX * 0.8; return; /* two fingers sideways turn the view, without a click first */ } this._w += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 60); this.idle = 0; }, { passive: false }); this.wantLock = true;
  }
  get fight() { return this.fight_; }
  set fight(on) { if (on === this.fight_) return; this.fight_ = on; if (on) return; const runs = this.down.has('dash'); for (const k of ['hit', 'power', 'dash']) this.release(k); for (const k in this.as) if (this.as[k] === 'dash') this.as[k] = 'shift'; if (runs) this.press('shift'); }
  press(a) { if (!this.down.has(a)) { this.down.add(a); this.pressed.add(a); } }
  release(a) { if (this.down.delete(a)) this.freed.add(a); }
  _going() { return this.down.has('fwd') || this.down.has('bwd') || this.down.has('lft') || this.down.has('rgt'); }
  _space() { if (this.sp) return; const now = performance.now(), m = this.space, go = this._going(); this.sp = { t: now, jump: m === 'jump' || m === 'both' || (m === 'walk' && !go), run: m === 'fast' || (m === 'both' && go) }; if (this.sp.jump) this.press('jump'); if (now < this.still) this.still = now + 400; }
  _unspace() { const s = this.sp, now = performance.now(); if (!s) return; this.sp = null; if (s.jump) this.release('jump'); else if (!s.run && this.space === 'walk') this.pressed.add('jump'); if (s.run && this.space !== 'fast') this.still = now + 300; }      // a tap; and whoever ran goes on for a moment, so that a tap then is a running jump
  _faster() {
    const s = this.sp, now = performance.now(); if (s && this.enabled) { if (this.space === 'fast') { s.run = true; if (s.jump) { s.jump = false; this.release('jump'); } } else if (this.space !== 'jump' && !s.run && this._going() && now - s.t > 180) s.run = true; }
    const on = this.fight_ || !!s?.run || this.down.has('shift') || now < this.still; if (on !== this.fast) { this.fast = on; if (on) this.press('run'); else this.release('run'); }
  }
  // hold the pointer again after a window; a browser may say no, then a click does it
  // not on the same Esc that closed a window: to the browser that key means let go, and it would. The next key or click does it
  lock() { if (!this.wantLock || this.locked || this.last !== 'keys') return; this.again = performance.now() - (this.escAt ?? -1e9) < 500; if (this.again) return; try { const p = this.el.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* a click will do it */ } }
  unlock() { if (document.pointerLockElement) { this.freeing = true; document.exitPointerLock(); } }
  touch({ move, look, press, release }) { this.last = 'touch'; this.idle = 0; if (move) this.tm = move; if (look) { this._d[0] += look[0]; this._d[1] += look[1]; } if (press) this.press(press); if (release) this.release(release); }
  held(a) { return this.enabled && this.down.has(a); }
  hit(a) { return this.enabled && this.pressed.has(a); }
  let(a) { return this.freed.has(a); }
  raw(a) { return this.pressed.has(a); }                        // pressed even while a window is open
  begin(dt) {                                                  // once a frame, before anything reads it
    if (this.enabled && !this.was) this.pressed.clear(); this.was = this.enabled; this._faster(); const k = this.enabled, g = (navigator.getGamepads && [...navigator.getGamepads()].find((p) => p && p.connected)) || null; let mx = (this.held('rgt') ? 1 : 0) - (this.held('lft') ? 1 : 0), my = (this.held('fwd') ? 1 : 0) - (this.held('bwd') ? 1 : 0), lx = this._d[0] * 0.0022, ly = this._d[1] * 0.0022;
    if (g) { const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86), a = g.axes.map(dz); for (let i = 0; i < 4; i++) this.ax[i] = a[i] || 0; if (a.some((v) => v)) { this.last = 'pad'; this.idle = 0; } mx += a[0] || 0; my -= a[1] || 0; lx += (a[2] || 0) * dt * 2.6 * this.fine; ly += (a[3] || 0) * dt * 2 * this.fine; g.buttons.forEach((b, i) => { const w = this.padWas[i], n = w || (this.fight_ && PAD_FIGHT[i]) || PAD[i]; if (!n || b.pressed === !!w) return; this.padWas[i] = b.pressed ? n : ''; this.last = 'pad'; this.idle = 0; b.pressed ? this.press(n) : this.release(n); }); }
    if (this.held('fwdT') && !this.fight_) my += 1; this.loose = Math.max(0, this.loose - dt * 60);
    if (k) { mx += this.tm[0]; my += this.tm[1]; } const l = Math.hypot(mx, my); this.move[0] = k ? (l > 1 ? mx / l : mx) : 0; this.move[1] = k ? (l > 1 ? my / l : my) : 0; this.look[0] = k ? lx * this.sens : 0; this.look[1] = k ? ly * this.sens * (this.invert ? -1 : 1) : 0; this.wheel = k ? this._w : 0; this._d[0] = this._d[1] = this._w = 0; this.idle += dt;
  }
  end() { this.pressed.clear(); this.freed.clear(); }
}
