// What happens in the game, written down short. Only after the player has agreed (start.js). One packet about every twenty
// seconds: { s: visit, n: number, t: seconds since the visit began, i?: the device (first packet), r: rows }
//   ['@', t, where, world, meters from the ship, meters gone, frames a second, longest frame ms, picture step, seconds without a touch]
//   ['#', { name: how many times }]      [name, t, what, how many?]      ['!', t, error]
//   ['note', t, text, where] what the player wrote to us, by their own hand (notes.js)
// Never: names, addresses, wallet, seekers' numbers, anything else typed.
const EVERY = 20, QUIET = 120, KEEP = 40, BOX = 'playtest.out', ME = 'playtest.me';
const COUNT = new Set(['jump', 'scan-out', 'cut-glance', 'cut-start', 'ui-pick', 'ui-no', 'gather', 'chunk', 'startle', 'ring-short', 'fight-dash', 'fight-turned', 'fight-move', 'fight-hurt', 'fight-stun', 'fight-armed', 'fight-drawn', 'fight-away', 'potion-gulp', 'pot-in', 'machine-fed']);
const SKIP = new Set(['step', 'cut', 'cut-stop', 'ring-hold', 'ring-start', 'ring-out', 'scan-hold', 'say', 'ui-move', 'touch', 'splash', 'hour', 'weather', 'door', 'ramp', 'engine', 'other-tick', 'giant-step', 'counter-step', 'bite', 'parcel', 'parcel-land', 'parcel-pop', 'pot-boil', 'glide', 'coil', 'idle', 'creature-near', 'veil', 'fight-rouse', 'fight-wind', 'fight-swing', 'fight-fire', 'fight-strike', 'fight-hit', 'fight-mote', 'fight-eased', 'potion', 'potion-broke', 'fight-shatter', 'tally', 'gained', 'home-go']);
const OWN = new Set(['card', 'rank', 'look']);      // what their id says is a name of the game's own
const GOES = ['use', 'ring', 'map', 'bag', 'codex', 'sit', 'view', 'back', 'esc', 'sense', 'land', 'ride', 'alt3', 'run'];
export const clean = (s, n = 60) => String(s ?? '').replace(/ ?@(?=https?:\/\/)/g, ' at ').replace(/https?:\/\/\S*\/(?=[\w.-]+)/g, '').replace(/0x[0-9a-f]{6,}/gi, '0x').replace(/\S+@\S+/g, '@').replace(/\?[^\s:)]*/g, '').slice(0, n);
// Firefox and Safari leave the words of an error out of its stack, and write their lines as name@address
export const told = (x) => { if (!x?.stack) return x; const S = String(x.stack); return x.message && S.split('\n')[0].includes(x.message) ? S : `${x.name}: ${x.message}\n${S}`; };
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, drop(k) { try { localStorage.removeItem(k); } catch { /* nothing there */ } } };
export { store };

export function device(gl = null) {
  const u = navigator.userAgent, touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, small = Math.min(screen.width, screen.height), pick = (L) => { for (const [n, r] of L) { const m = u.match(r); if (m) return m[1] ? `${n} ${m[1]}` : n; } return 'other'; }; let gpu = '';
  try { const x = gl?.getExtension('WEBGL_debug_renderer_info'); gpu = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '').replace(/^ANGLE \((.*)\)$/, '$1').replace(/Direct3D.*|OpenGL.*|\(0x[^)]*\)|, *(D3D|Unspecified).*/g, '').slice(0, 48).trim(); } catch { /* it does not say */ }
  return { d: touch ? (small < 600 ? 'phone' : 'tablet') : 'computer', os: pick([['iOS', /iPhone|iPad/], ['Android', /Android/], ['Windows', /Windows/], ['ChromeOS', /CrOS/], ['Mac', /Mac/], ['Linux', /Linux/]]), b: pick([['Edge', /Edg\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Firefox', /Firefox\/(\d+)/], ['Chrome', /Chrome\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]]), w: innerWidth, h: innerHeight, x: Math.round(devicePixelRatio * 10) / 10, c: navigator.hardwareConcurrency || 0, m: navigator.deviceMemory || 0, g: gpu };
}
export const me = () => { const m = store.get(ME); if (m?.sk) return m; const b = crypto.getRandomValues(new Uint8Array(32)); b[0] &= 127; const n = { sk: Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''), visits: 0 }; store.set(ME, n); return n; };

// which game this really is: the page may be new and the game's files still old ones out of the browser's memory. When were the files made that are in use, the oldest and the newest of them, in seconds; [] when nobody can say
export async function filesOf(names, get = (u) => fetch(u, { cache: 'force-cache' })) {
  const all = names.filter((u) => /\/src\/.*\.js$/.test(u.split('?')[0])), step = Math.max(1, all.length / 24), some = []; for (let i = 0; i < all.length; i += step) some.push(all[Math.floor(i)]);
  const T = (await Promise.all(some.map(async (u) => { try { const r = await get(u), t = Date.parse(r.headers.get('last-modified') || ''); r.body?.cancel?.(); return t / 1000; } catch { return NaN; } }))).filter((t) => t > 0); return T.length ? [Math.min(...T), Math.max(...T)] : [];
}

export class Watch {
  constructor(g, post, { version = '', files = [] } = {}) {
    this.g = g; this.post = post; this.t0 = performance.now(); const m = me(); m.visits++; store.set(ME, m); this.s = Math.random().toString(36).slice(2, 7); this.n = 0; this.rows = []; this.by = new Map(); this.sums = {}; this.sent = 0; this.f = { n: 0, t: 0, worst: 0 }; this.gone = 0; this.at = null; this.idle = 0; this.errs = new Set(); this.off = false; this.last = 0;
    this.info = { ...device(g.pipe?.renderer?.getContext?.()), v: version, f: files, visit: m.visits, save: g.saved ? 1 : 0 };
    // what an earlier visit could not send any more: a tab that died says so here, because it never said goodbye
    this.out = (store.get(BOX) || []).filter((p) => p?.r); for (const p of this.out) if (p.open) { delete p.open; if (p.r[p.r.length - 1]?.[0] !== 'hide') p.r.push(['cut-short', p.r.reduce((a, r) => Math.max(a, +r[1] || 0), p.t)]); } this.out = this.out.filter((p) => p.r.length); for (const p of this.out) this.post({ n: `${p.s}.${p.n}`, data: p }); this.keep();
    this.stop = g.bus.on('*', (type, d) => this.event(type, d)); const err = (x) => this.error(x); this.h = [['error', (e) => err(e.error ? told(e.error) : e.message)], ['unhandledrejection', (e) => err(told(e.reason))], ['pagehide', () => this.leave()], ['keydown', () => { this.idle = 0; }], ['pointerdown', () => { this.idle = 0; }], ['pointermove', () => { this.idle = 0; }]]; for (const [k, f] of this.h) addEventListener(k, f, true);
    this.vis = () => { if (document.hidden) this.leave(); else this.row('show'); }; document.addEventListener('visibilitychange', this.vis); this.say = console.error; console.error = (...a) => { this.say.apply(console, a); err(a.map(told).join(' ')); };
    g.canvas?.addEventListener('webglcontextlost', () => { this.row('picture-lost'); this.flush(); }); this.tick = setInterval(() => this.second(), 1000); const frame = (now) => { if (this.off) return; const dt = now - (this.last || now); this.last = now; if (!document.hidden && dt > 0 && dt < 60000 && (dt < 1000 || document.hasFocus())) { this.f.n++; this.f.t += dt; this.f.worst = Math.max(this.f.worst, dt); if (dt > 1500 && this.f.n > 1) this.row('hang', Math.round(dt)); } requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  }
  get t() { return Math.round((performance.now() - this.t0) / 1000); }
  row(name, what = null) { const k = `${name}|${what}`, was = this.by.get(k); if (was) { was[3] = (was[3] || 1) + 1; return; } if (this.rows.length > 80) return; const r = what === null ? [name, this.t] : [name, this.t, what]; if (what === null) r[2] = 0; this.by.set(k, r); this.rows.push(r); }
  add(name, n = 1) { this.sums[name] = (this.sums[name] || 0) + n; }
  event(type, d = {}) {
    if (type === 'guild' || (type === 'notice' && d?.guild)) return;      // who somebody is among the guilds is not ours to know here
    if (this.off || SKIP.has(type)) return; if (COUNT.has(type)) { this.add(type); return; } const s = d.spec || d.being?.spec, w = d.world || d.system;
    const what = type === 'notice' ? clean(d.text) : type === 'setting' ? `${clean(d.key, 14)} ${clean(d.value, 8)}` : type === 'ui-open' || type === 'ui-close' ? clean(d.name || this.g.ui?.name, 14) : d.plan || d.gear?.id || (OWN.has(type) ? d.id : null) || (s ? (s.ore ? 'ore' : s.loose ? 'loose stone' : s.role) : null) || (typeof d.item === 'object' && d.item?.kind) || (type === 'invite' || type === 'dismiss' ? null : d.kind) || (w ? w.n || w.p || w.sun?.p || null : null) || (d.on === false ? 'off' : d.ok === false ? 'no' : null);
    this.row(type, typeof what === 'string' || typeof what === 'number' ? what : null);
  }
  error(x) { const s = clean(String(x).split('\n').slice(0, 3).join(' < ').replace(/\s+/g, ' '), 220); if (!s || this.errs.has(s) || this.errs.size > 20) return; this.errs.add(s); this.rows.push(['!', this.t, s]); }
  where() { const g = this.g, w = g.walker; if (!g.started) return 'menu'; if (g.ui?.busy) return `in ${g.ui.name || 'a window'}`; if (g.scene) return 'scene'; if (g.charting) return 'chart'; if (g.deep?.on) return g.auto ? 'stars, autopilot' : 'stars'; if (g.mode === 'helm') return g.flight.landed ? 'helm, landed' : g.body ? 'flying' : 'space'; if (g.mode === 'cabin' || w.inside) return 'aboard'; return g.ride?.on ? 'hoverbike' : w.mode === 'swim' ? 'water' : 'on foot'; }
  second() {
    if (this.off) return; const g = this.g, P = g.mode === 'foot' ? g.walker.pos : g.flight.pos; this.idle++; if (g.input) for (const a of GOES) { const on = g.input.down.has(a); if (on && !this[`_${a}`]) this.add(`key ${a}`); this[`_${a}`] = on; }
    if (this.at && this.at.m === g.mode) { const d = Math.hypot(P[0] - this.at.p[0], P[1] - this.at.p[1], P[2] - this.at.p[2]); if (d < 200 && g.mode === 'foot') this.gone += d; } this.at = { m: g.mode, p: [P[0], P[1], P[2]] }; const since = this.t - this.sent; if (this.t % 5 === 0) this.keep(); if (document.hidden) return; if (since >= QUIET || (since >= EVERY && this.idle < EVERY)) this.flush();
  }
  packet() {
    const g = this.g, f = this.f, foot = g.mode === 'foot', far = foot ? Math.round(Math.hypot(...[0, 1, 2].map((i) => g.walker.pos[i] - g.flight.pos[i]))) : 0, r = this.rows.slice(); r.push(['@', this.t, this.where(), g.body?.world.n || g.sys?.p || 0, far, Math.round(this.gone), f.t ? Math.round(f.n / f.t * 1000) : 0, Math.round(f.worst), g.tier || 0, this.idle]); const at = this.eyes(); if (at) r.push(['at', this.t, at]); if (Object.keys(this.sums).length) r.push(['#', { ...this.sums }]); return { s: this.s, n: this.n, t: this.sent, ...(this.n ? {} : { i: this.info }), r };
  }
  keep() { const L = this.out.slice(-KEEP); if (!this.off && (this.rows.length || Object.keys(this.sums).length || !this.n)) L.push({ ...this.packet(), open: 1 }); store.set(BOX, L); }
  flush() { if (this.off) return; const p = this.packet(); this.out.push(p); if (this.out.length > KEEP) this.out.shift(); this.n++; this.rows = []; this.by.clear(); this.sums = {}; this.f = { n: 0, t: 0, worst: 0 }; this.gone = 0; this.sent = this.t; this.keep(); this.post({ n: `${p.s}.${p.n}`, data: p }); }
  // what the player wrote to us, and where they were when they did. True once a relay has it
  // what one looks at on a page of making
  eyes() { const U = this.g.ui, id = U?.name === 'shop' ? U.win?.sel : U?.name === 'forge' ? U.win?.pick : null; return id ? `${U.name} ${id}` : ''; }
  place() { const g = this.g; return [this.where(), this.eyes(), g.goals?.at?.id ? `goal ${g.goals.at.id}` : ''].filter(Boolean).join('; '); }
  tell(text, at = '') { if (this.off) return Promise.resolve(false); this.rows.push(['note', this.t, String(text).slice(0, 600), at]); const n = `${this.s}.${this.n}`; return new Promise((r) => { (this.hear = this.hear || new Map()).set(n, r); this.flush(); }); }
  // the relays have it, or not: then it is tried again with the next one
  answer({ n, ok }) { if (ok && this.hear?.has(n)) { this.hear.get(n)(true); this.hear.delete(n); } const i = this.out.findIndex((p) => `${p.s}.${p.n}` === n); if (i < 0) return; if (ok) { this.out.splice(i, 1); this.keep(); } else setTimeout(() => { const p = this.out.find((q) => `${q.s}.${q.n}` === n); if (p && !this.off) this.post({ n, data: p }); }, 45000); }
  leave() { if (this.off || this.t === this.left) return; this.left = this.t; this.row('hide'); const a = this.idle; this.idle = 0; this.flush(); this.idle = a; }
  end() { this.off = true; this.stop?.(); clearInterval(this.tick); console.error = this.say; for (const [k, f] of this.h) removeEventListener(k, f, true); document.removeEventListener('visibilitychange', this.vis); this.out = []; store.drop(BOX); store.drop(ME); }
}
