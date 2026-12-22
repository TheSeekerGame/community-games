// Says on the bus what changed by itself: the hour, the sky, the ramp, the engine, how long you
// have been standing there. Sound, companions and hints live on these.
export class Herald {
  constructor(game) { this.g = game; this.w = {}; this.idle = 0; this.told = 0; this.held = null; this.heldT = 0; }
  _on(key, v, f) { const was = this.w[key]; if (was === v) return; this.w[key] = v; if (was !== undefined) f(v, was); }
  // a sky has to hold for a few seconds before it counts as a change
  _sky(s, dt) { if (s !== this.held) { this.held = s; this.heldT = 0; } else this.heldT += dt; if (this.heldT > 6) this._on('sky', s, (v, was) => this.g.bus.emit('weather', { sky: v, was })); }
  update(dt) {
    const g = this.g, B = g.bus, f = g.flight, c = g.sky.clock, w = g.walker, I = g.input, near = !!g.body && f.alt < 6000;
    if (near) { this._on('hour', c.hour, (hour) => B.emit('hour', { hour })); this._sky(g.sky.weather.sky, dt); } else { this.w.hour = this.w.sky = undefined; this.held = null; }
    this._on('ramp', f.ramp > 0.5, (open) => { B.emit('ramp', { open }); B.emit('door', { open }); }); this._on('engine', f.state !== 'landed' && !g.folding, (on) => B.emit('engine', { on }));
    const P = g.place, inAir = !!(P && P.air.air.density && f.alt < P.air.top * 1.05); this._on('air', inAir, (on) => { if (on) B.emit('enter-air', { world: g.body.world }); });
    const still = I.idle > 2 && w.speed < 0.2 && f.speed < 30; this.idle = still ? this.idle + dt : 0; if (!still) this.told = 0; for (const s of [90, 300, 900]) if (this.idle > s && this.told < s) { this.told = s; B.emit('idle', { seconds: s }); }
  }
}
