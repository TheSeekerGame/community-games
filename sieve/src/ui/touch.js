// Hands on glass: a stick where the left thumb lands, looking with the right, and a few round
// buttons that say what they do now. Only on touch screens. Speaks to core/input.js if the game
// gives it (ui.input = input), and says `ui-touch` { press | release | move | look } on the bus.
//   ui.set({ buttons: [{ id: 'jump', label: 'jump' }, ...] })   up to four; ids are the names in core/input.js.
//   Without it: use / ring from state.touch, and jump.
import { el, clear } from './dom.js';

export class Touch {
  constructor(ui) {
    this.ui = ui; this.root = el('div', 'touch', ui.root); this.pad = el('div', 'tpad', this.root); this.stick = el('div', 'tstick', this.root); this.nub = el('i', '', this.stick); this.btns = el('div', 'tbtns', this.root); this.more = el('div', 'tmore', this.root); this.f = new Map(); this.k = ''; this.ship = this._btn(this.root, 'alt2', 'ship'); this.ship.classList.add('tship');
    for (const [id, w] of [['esc', 'pause'], ['bag', 'satchel'], ['map', 'map'], ['sense', 'way']]) { const b = this._btn(this.more, id, w); if (id === 'esc') this.esc = b; else b.classList.add('walk'); } const p = this.pad; p.addEventListener('pointerdown', (e) => this._down(e)); p.addEventListener('pointermove', (e) => this._move(e)); for (const t of ['pointerup', 'pointercancel']) p.addEventListener(t, (e) => this._up(e));
  }
  _say(o) { this.ui.input?.touch?.(o); this.ui.bus.emit('ui-touch', o); }
  _btn(parent, id, label) { const b = el('button', 'tb', parent); b.type = 'button'; el('span', '', b, label); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); b._t = performance.now(); clearTimeout(id === 'sense' ? this.wayT : 0); this._say({ press: id }); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { if (b.classList.contains('down')) { b.classList.remove('down'); if (id === 'sense' && performance.now() - b._t < 350) { clearTimeout(this.wayT); this.wayT = setTimeout(() => this._say({ release: id }), 4000); } else this._say({ release: id }); } }); return b; }
  resize() { this.k = null; }
  _down(e) { if (e.pointerType === 'mouse') return; this.pad.setPointerCapture(e.pointerId); const left = e.clientX < innerWidth * 0.42 && ![...this.f.values()].some((q) => q.left); this.f.set(e.pointerId, { left, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: 0 }); if (left) { const b = this.root.getBoundingClientRect(); this.stick.style.left = `${e.clientX - b.left}px`; this.stick.style.top = `${e.clientY - b.top}px`; this.stick.classList.add('on'); this._nub(0, 0); } }
  _nub(x, y) { this.nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; }
  _move(e) { const q = this.f.get(e.pointerId); if (!q) return; if (q.left) { let x = (e.clientX - q.x0) / 46, y = (e.clientY - q.y0) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this._nub(x, y); this._say({ move: [x, -y] }); } else { this._say({ look: [(e.clientX - q.x) * 1.9, (e.clientY - q.y) * 1.9] }); q.far += Math.abs(e.clientX - q.x) + Math.abs(e.clientY - q.y); q.x = e.clientX; q.y = e.clientY; } }
  _up(e) { const q = this.f.get(e.pointerId); if (!q) return; this.f.delete(e.pointerId); if (q.left) { this.stick.classList.remove('on'); this._say({ move: [0, 0] }); } else if (q.far < 8 && performance.now() - q.t < 260) this.ui.hud.hush(); }
  update() {
    const ui = this.ui, s = ui.state, on = ui.touchscreen && !ui.busy; if (on !== this.on) { this.on = on; this.root.classList.toggle('on', on); if (!on && this.f.size) { this.f.clear(); this.stick.classList.remove('on'); this._say({ move: [0, 0] }); } } if (!on) return; const hm = !!s.home?.away; if (hm !== this.hm && !this.ship.classList.contains('down')) { this.hm = hm; this.ship.classList.toggle('on', hm); }
    if (this.ch !== !!s.chart) { this.ch = !!s.chart; this.esc.firstChild.textContent = this.ch ? 'back' : 'pause'; this.root.classList.toggle('charting', this.ch); }
    const list = s.sit ? [{ id: 'sit', label: 'stand' }] : s.buttons || [...(s.touch ? [{ id: s.touch.id || (s.touch.key === 'F' ? 'ring' : 'use'), label: s.touch.verb }] : []), { id: 'jump', label: 'jump' }], k = list.map((b) => b.id + b.label).join('|'); if (k === this.k) return; if (this.btns.querySelector('.down')) return; this.k = k; clear(this.btns); this.up?.remove(); this.up = null; const q = list.find((b) => b.id === 'build'); if (q) { this._btn(this.more, q.id, q.label); this.up = this.more.lastChild; this.more.prepend(this.up); } for (const b of list.filter((x) => x !== q).slice(0, 4)) this._btn(this.btns, b.id, b.label);
  }
}
