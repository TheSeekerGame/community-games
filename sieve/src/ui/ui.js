// The interface. Almost none: while you walk there is normally nothing on the screen.
//
//   const ui = new UI({ root: document.getElementById('ui'), bus, words, art, chain, iconOf });
//   ui.set({ ... })            every frame or when something changes: what the HUD may show (see hud.js)
//   ui.open(name, data)        boot still terminal pause, and the book: shop forge bag you worlds life words ('codex' = worlds)
//   ui.source(name, () => data)  lets the book turn its own pages (Tab), and lets open(name) go without data
//   ui.refresh(data)           the open window's data changed          ui.close()        close it
//   ui.busy                    a window has the input: the game should hold still and not read keys
//   ui.update(dt, t)           every frame
//   ui.settings                { sound, music, world, look, lines, fov, sensitivity, invert, talk, textSize, calm, touch, mining }; `setting` { key, value } on the bus
// Windows answer through the functions in their data; each file lists what it takes at its top.
import { el, veil } from './dom.js';
import { Nav, focusables } from './nav.js';
import { Hud } from './hud.js';
import { Feed } from './feed.js';
import { Tally } from './tally.js';
import { Touch } from './touch.js';
import { loadSettings, saveSettings } from './settings.js';
import { useWords } from './text.js';
import { Pix, FINE, css } from './pix.js';
import { itemIcon } from './icons.js';
import { artIcon } from './art.js';
import { Boot } from './boot.js';
import { Shop } from './shop.js';
import { Forge } from './forge.js';
import { Kit } from './kit.js';
import { Smith } from './smith.js';
import { Modify } from './modify.js';
import { bench } from './frame.js';
import { Pot } from './pot.js';
import { You } from './you.js';
import { Worlds } from './log.js';
import { Life, Words, Elsewhere } from './codex.js';
import { Still } from './still.js';
import { Storage } from './storage.js';
import { Terminal, headOf } from './terminal.js';
import { PlanetMap } from './map.js';
import { Beside } from './beside.js';
import { Keeps } from './keeps.js';
import { GuildPage } from './guild.js';
import { Pause } from './pause.js';
import { Card } from './card.js';

export const SCREENS = { boot: Boot, shop: Shop, forge: Forge, smith: Smith, modify: Modify, bag: Kit, pot: Pot, you: You, worlds: Worlds, life: Life, words: Words, elsewhere: Elsewhere, still: Still, storage: Storage, terminal: Terminal, pause: Pause, beside: Beside, map: PlanetMap, keeps: Keeps, guild: GuildPage, card: Card };
const NOBUS = { on: () => () => {}, emit() {} };

export class UI {
  constructor({ root, bus = NOBUS, words = null, art = null, chain = null, iconOf = null, view = document.getElementById('view') } = {}) {
    this.view = view; this.host = root; this.bus = bus; this.art = art; this.chain = chain; this.iconOf = iconOf; this.sources = {}; this.win = null; this.name = null; this.state = {}; this.t = 0;
    this.settings = loadSettings(); this.root = el('div', 'ui', root); this.nav = new Nav(this);
    if (words) useWords(words); else import('./words.js').then(useWords).catch(() => {});       // the writer's, when it is there
    this.touchscreen = !!globalThis.matchMedia?.('(pointer: coarse)').matches;
    this.hud = new Hud(this); this.touch = new Touch(this); this.shade = el('canvas', 'shade', this.root); this.shade.setAttribute('aria-hidden', 'true'); this.stage = el('div', 'stage', this.root); this.feed = new Feed(this); this.tally = new Tally(this); this.show = null;      // show: gfx/showcase.js, when there is a picture to show things over
    addEventListener('keydown', (e) => this._down(e), true); addEventListener('keyup', (e) => this.nav.up(e), true); addEventListener('blur', () => this.nav.up({ code: 'Enter' })); addEventListener('resize', () => this.resize());
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.root.classList.remove('bykeys'); }, { passive: true });
    addEventListener('touchstart', () => { if (!this.touchscreen) { this.touchscreen = true; this.resize(); } }, { passive: true, once: true });
    const tick = () => { if (this.win && performance.now() - (this._at || 0) > 90) { const n = performance.now(), dt = Math.min(0.05, (n - (this._own || n)) / 1000); this._own = n; this.update(dt, this.t + dt, true); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);          // before the game runs, a window keeps its own time
    this.resize(); document.fonts?.ready?.then(() => this.resize(true));
  }
  // the letters of the look one has chosen
  _letters() { const L = FINE.on ? ["20px 'Chakra Petch'"] : ["30px 'Tektur Pixel 30'", "10px 'Seeker Pixel'"]; Promise.all(L.map((f) => document.fonts?.load(f))).then(() => { this.fonts = true; this.resize(true); }).catch(() => {}); }
  get busy() { return !!this.win || !!this.tally?.holds; }
  icon(item) { let c = null; try { c = this.iconOf?.(item); } catch { c = null; } if (!c) return artIcon(item) || itemIcon(item); const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); o.className = 'px'; o.style.width = `calc(var(--u) * ${o.width})`; o.style.height = `calc(var(--u) * ${o.height})`; return o; }
  headOf(token) { return headOf(this, token); }
  source(name, f) { this.sources[name] = f; return this; }

  // the size of one interface pixel: the picture's own, unless that would be too small to read
  resize(force = false) {
    const typing = this.win && /INPUT|TEXTAREA/.test(document.activeElement?.tagName) ? document.activeElement : null; if (typing && !force) { if (!typing._wait) { typing._wait = true; typing.addEventListener('blur', () => this.resize(), { once: true }); } return; }   // a phone's keyboard is not a new window
    const dpr = globalThis.devicePixelRatio || 1, w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight, doc = document.documentElement;
    const given = parseFloat(this.state.px || getComputedStyle(this.host).getPropertyValue('--px')) || Math.max(1, Math.round(h * dpr / (this.settings.lines || 400))) / dpr;
    const least = Math.ceil(1.3 * dpr), more = this.settings.textSize || 0; let k = Math.max(1, least, Math.round(given * dpr)); if (more) k = Math.max(k + more, Math.round(k * (1 + more * 0.3)));
    const tall = h > w * 1.05, W1 = tall ? 270 : 500, H1 = tall ? 560 : 280; while (k > Math.ceil(dpr) && (w * dpr / k < W1 || h * dpr / k < H1)) k--;      // never so large that a window no longer fits
    const u = k / dpr, W = Math.floor(w / u), H = Math.floor(h / u); if (!force && u === this.u && W === this.W && H === this.H && this.touchscreen === this._ts) return;
    this.u = u; this.W = W; this.H = H; this._ts = this.touchscreen; const fine = this.settings.look !== 'pixels', other = fine !== this.fine; this.fine = FINE.on = fine; FINE.k = Math.max(1, Math.round(k)); FINE.v++; doc.classList.toggle('fine', fine); if (other) { this._letters(); for (const f of FINE.looks) f(); } doc.style.setProperty('--u', `${u}px`); doc.style.fontSize = `${u * 10}px`;
    this.root.style.width = `${W * u}px`; this.root.style.height = `${H * u}px`; this.left = Math.floor((w - W * u) / 2 * dpr) / dpr; this.root.style.left = `${this.left}px`;
    this.tall = H > W * 1.05; const c = this.root.classList; c.toggle('tall', this.tall); c.toggle('low', !this.tall && H < 330); c.toggle('slim', !this.tall && W < 620); c.toggle('thin', !this.tall && W < 560); c.toggle('glass', this.touchscreen); c.toggle('calm', this.calm);
    this.root.style.setProperty('--pad', `${Math.max(0, Math.floor((W - 700) / 2)) / 10}rem`);          // on a very wide screen a window keeps together
    this._cursor(); this.hud.resize(); this.touch.resize(); if (this.win) this.reopen();
  }
  get calm() { return !!this.settings.calm || !!(this._rm ??= globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || {}).matches; }
  _cursor() {                                                   // a small pale pointer of the same pixels
    const P = new Pix(9, 13), A = ['x........', 'xx.......', 'xox......', 'xoox.....', 'xooox....', 'xoooox...', 'xooooox..', 'xoooooox.', 'xoooxxxxx', 'xooxx....', 'xox......', 'xx.......', 'x........']; if (FINE.on) P.vec((g) => { g.lineJoin = 'round'; g.beginPath(); for (const [x, y] of [[0.8, 0.9], [0.8, 11.3], [3.3, 8.8], [8, 8.4]]) g.lineTo(x, y); g.closePath(); g.fillStyle = css([226, 230, 224]); g.fill(); g.lineWidth = 0.9; g.strokeStyle = css([7, 8, 12]); g.stroke(); }); else P.ascii(A, { x: [7, 8, 12], o: [226, 230, 224] });
    const dpr = globalThis.devicePixelRatio || 1, k = Math.min(9, Math.round(this.u * dpr)), s = P.into(document.createElement('canvas')), c = document.createElement('canvas'); c.width = 9 * k; c.height = 13 * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, c.width, c.height);
    const url = c.toDataURL(); this.root.style.setProperty('--arrow', `image-set(url("${url}") ${dpr}x) 0 0, auto`);
  }

  set(state) { const s = this.state; for (const k in state) s[k] = state[k]; if (state.px !== undefined && state.px !== this._px) { this._px = state.px; this.resize(); } }
  open(name, data = null, keep) {
    if (name === 'codex') name = 'worlds'; const S = SCREENS[name]; if (!S) throw new Error(`no window called ${name}`);
    data = data || this.sources[name]?.() || {}; const was = this.win, turning = !!was; if (was) this._drop(false);
    if (!was) this.nav.pad.b = []; try { if (this.input?.unlock) this.input.unlock(); else document.exitPointerLock?.(); } catch { /* not locked */ }
    this.name = name; this.data = data; const w = this.win = new S(this, data, keep); w.root.classList.add('win', `win-${name}`); w.root.setAttribute('role', 'dialog'); w.root.setAttribute('aria-modal', 'true'); this.stage.append(w.root); this.root.classList.add('busy');
    if (turning) w.root.classList.add('turned'); w.placed?.(); this._shade(); (w.root.querySelector('[data-first]') || focusables(w.root)[0])?.focus({ preventScroll: true }); this.bus.emit('ui-open', { name }); return w;
  }
  reopen() {                                                    // the same window again, at another size: same place in it
    const n = this.name, d = this.data, k = this.win.keep?.(), was = focusables(this.win.root), at = was.indexOf(document.activeElement); this._drop(false); const S = SCREENS[n], w = this.win = new S(this, d, k); w.root.classList.add('win', `win-${n}`, 'turned'); this.stage.append(w.root); w.placed?.(); this._shade(); const now = focusables(w.root); (at >= 0 && now.length === was.length ? now[at] : w.root.querySelector('[data-first]') || now[0])?.focus({ preventScroll: true });
  }
  refresh(data) { if (!this.win) return; this.data = data || this.sources[this.name]?.() || this.data; if (this.win.refresh) this.win.refresh(this.data); else this.reopen(); }
  _shade() { const f = this.win?.dark; this.shade.classList.toggle('on', !!f); if (f) { const key = `${this.name}|${this.W}|${this.H}`; if (key !== this._sk) { this._sk = key; veil(this.shade, this.W, this.H, f); } } this.least = f ? Math.min(...[0.1, 0.3, 0.5, 0.7, 0.9].flatMap((x) => [0.1, 0.3, 0.5, 0.7, 0.9].map((y) => f(x, y)))) : 0; this._opened = performance.now(); }
  // the window that is open leaves next to nothing of the world behind it to be seen, and has done so since the veil came down
  get veiled() { return !!this.win && this.least > 0.65 && performance.now() - this._opened > 400; }
  _drop(gone) { const w = this.win; this.win = null; w.dispose?.(); if (gone && !this.calm) { w.root.classList.add('gone'); w.root.inert = true; setTimeout(() => w.root.remove(), 260); } else w.root.remove(); }
  close() { if (!this.win) return; bench.here = false; bench.back = null; const n = this.name, d = this.data; this._drop(true); this.name = null; this.data = null; this.shade.classList.remove('on'); this.root.classList.remove('busy'); document.activeElement?.blur?.(); this.bus.emit('ui-close', { name: n }); d?.onClose?.(); }
  back() { if (!this.win || this.win.back?.()) return; if (this.win.stay) return; this.close(); }
  turn(name) { this.bus.emit('ui-move', {}); this.open(name); }                     // a page of the book
  pick() { this.bus.emit('ui-pick', {}); }
  change(k, v) { this.settings[k] = v; saveSettings(this.settings); if (k === 'world') { this.settings.voices = v; this.bus.emit('setting', { key: 'voices', value: v }); } if (k === 'textSize' || k === 'lines' || k === 'calm' || k === 'look') this._later = 2; this.bus.emit('setting', { key: k, value: v }); }

  _down(e) {
    if (this.win) { const r = this.nav.down(e); if (r === 'type') { e.stopImmediatePropagation(); return; } if (r) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (e.code === 'KeyQ' && !e.repeat && !this.state.chart && !this.state.fight?.armed && !this.hud.asking && this.hud.hush()) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  update(dt, t = this.t + dt, own = false) {
    if (!own) this._at = performance.now(); this.t = t;
    if (this._later && --this._later === 0) this.resize(true); if (this.win) { this.nav.poll(performance.now() / 1000); this.win?.update?.(dt, t); } else if (this.hud.speech.cur || this.hud.turned.s) this.nav.hushPad();
    this.hud.update(dt, t); this.touch.update(dt, t); if (!own) { this.show?.begin(); this.tally.update(dt); this.feed.update(dt); }
  }
}
