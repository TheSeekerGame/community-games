// Nothing leaves without asking. Every way to set off comes through ask() (acts.ask): the card (ui/card.js) says what is true, a second E accepts it,
// a note rises for three seconds, in which Q still cancels, and only then she goes. Nobody else calls game.goTo() or gives the ship a world to fly to.
//   ask(to, from)   to: a sun's number, -1 -2 -3 an artefact, or a body of the system here. from 'map': it was chosen on the star map or in the log, and is locked too. Or { sun, n, moonOf } as the log has it: a world of another star means that star
//   on the ground   it sets a course. The card comes again as soon as she is up (.later)
//   edge()          flown by hand to where the system ends: she is held there (deep.js), and asked where to
import { NOTE } from '../ui/card.js';
import { makeSystem } from '../universe/system.js';
import { toneOf } from '../essence/tones.js';

// What a place is called: the name one gave it, if there is an atlas and it knows one, else its true name
export function placeName(g, to) {
  const sun = typeof to === 'number', id = sun ? `s${to}` : `w${to.world.sun}/${to.world.n}.${to.world.moonOf || 0}`, A = g.atlas; let own = ''; if (!(sun && to < 0)) try { own = typeof A?.name === 'function' ? A.name(id) : A?.name?.[id]; } catch { own = ''; }
  return typeof own === 'string' && own ? own : sun ? g.deep.name(to) : to.world.name;
}

const OUT = 8;                                                 // seconds, about, until she is out from beside a world and on her way
export class Leave {
  constructor(game) { this.g = game; this.to = null; this.left = null; this.later = null; this.pushed = false; this.from = null; }
  get grounded() { return !['fly', 'guided'].includes(this.g.flight.state); }
  _can(to) { const g = this.g; if (!to) return false; if (typeof to === 'number') return to !== g.sys?.p && !(to < 0 && g.guild?.near?.i === -1 - to); return !!g.sys?.bodies.includes(to) && !(to === g.body && (this.grounded || to._k < 1)); }
  ask(to, from = '') {
    const g = this.g, UI = g.ui; if (to && to.sun && !to.world) to = to.sun !== g.sys?.p ? to.sun : g.sys.bodies.find((b) => b.world.n === to.n && (b.world.moonOf || 0) === (to.moonOf || 0)); if (!UI || !this._can(to) || UI.name === 'card') return false; const w = UI.win ? { name: UI.name, data: UI.data, keep: UI.win.keep?.() } : null; this.to = to; this.left = null; this.from = w; this.later = null; if (from === 'map') g.acts.aims.hold(to);
    UI.open('card', { facts: () => this.facts(), left: () => this.left, low: () => g.mode === 'helm' && !g.charting, onGo: () => this.accept(), onStay: () => this.stay(), onClose: () => { if (this.to) this._stop(); } }); return true;
  }
  _stop() { if (this.left !== null) this.g.bus.emit('leave-note', { on: false }); this.to = null; this.left = null; }
  stay() { const UI = this.g.ui, w = this.from; this._stop(); this.from = null; if (w && UI.name === 'card') UI.open(w.name, w.data, w.keep); else UI.close(); }
  accept() {
    const g = this.g, to = this.to; if (!to || this.left !== null) return; this.from = null; if (!this._can(to)) return this.stay();
    if (this.grounded) { this.to = null; g.ui.close(); g.face.closeChart(); if (typeof to === 'number') g.toCourse = to; this.later = to; g.acts.aims.hold(to); g.bus.emit('notice', { text: `Target set: ${placeName(g, to)}. ${g.mode === 'helm' ? 'Lift off to go' : 'Take the helm and lift off'}` }); g.save(); return; }
    this.left = NOTE; g.face.closeChart(); g.bus.emit('leave-note', { on: true, secs: NOTE });
  }
  // every frame, whatever window is open
  update(dt) {
    const g = this.g, UI = g.ui; if (this.to && UI?.name !== 'card') this._stop();
    if (this.to && this.left !== null && (this.left -= dt) <= 0) { const to = this.to; this.to = null; this.left = null; UI.close(); if (this._can(to)) this._go(to); }
    if (this.later && !this.to && g.mode === 'helm' && g.flight.state === 'fly' && !UI?.busy && !g.charting && !g.scene) { const to = this.later; this.later = null; this.ask(to); }
  }
  _go(to) { const g = this.g; g.face.did('go'); if (typeof to === 'number') g.goTo(to); else { g.face.did('world'); g.auto = false; g.flight.course = null; g.course = to; } }

  // no way on without a card. Asked once for each push: the hand has to let go of the throttle before it is asked again
  edge(push) {
    const g = this.g, A = g.acts; if (!push || g.mode !== 'helm' || g.ui?.busy || g.charting || this.pushed) return; this.pushed = true; const h = A.aims.held, to = (typeof h === 'number' && h) || A.aimSun || g.deep.aim; if (!to || !this.ask(to)) g.bus.emit('notice', { text: 'The system ends here. Point at a star to go on' });
  }
  // does the hand want her to go on?
  get pushing() { const g = this.g, I = g.input, on = g.flight.set > 0 || I.down.has('run') || I.move[1] > 0; if (!on && !g.ui?.busy) this.pushed = false; return on; }

  facts() {
    const g = this.g, to = this.to, D = g.deep, S = g.sys, o = this._f || (this._f = {}), sun = typeof to === 'number'; o.grounded = this.grounded; o.to = placeName(g, to); o.home = '';
    if (sun) { const here = S?.p || 0; o.kind = to < 0 ? 'art' : 'jump'; o.from = here ? placeName(g, here) : 'Open space'; o.home = here ? o.from : ''; o.dist = D.distTo(to); o.secs = D.eta(to) + (g.body ? OUT : 0); if (to > 0 && o.p !== to) { o.p = to; o.tone = to > 2 ? toneOf(to) : 0; const L = Object.values(g.worlds).filter((m) => m.sun === to && (m.visits || m.seen)); o.landed = L.filter((m) => m.visits).map((m) => { const b = makeSystem(to).bodies.find((x) => x.world.n === m.n && (x.world.moonOf || 0) === (m.moonOf || 0)); return b ? placeName(g, b) : ''; }).filter(Boolean); o.been = L.length > 0 || !!g.known[`sun${to}`] || g.ledger.events.some((e) => e.type === 'fold' && (e.to === to || e.from === to)); } return o; }
    const w = to.world, m = g.atlas ? g.atlas.entry(w) : null; o.kind = 'hop'; o.p = 0; o.from = g.body ? placeName(g, g.body) : 'Open space'; o.dist = to._d; o.secs = g.face.hopTime(to._d); o.what = w.kind; o.of = to.parent ? placeName(g, to.parent) : ''; o.visits = m?.visits || 0; return o;
  }
}
