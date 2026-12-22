// The loom: draws sounds (draw.js) away from the main thread and hands them back as plain
// arrays. In a worker when it is one; Loom is the side the game talks to.
import { draw } from './draw.js';

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  globalThis.onmessage = (e) => { const { key, name, arg } = e.data; try { const d = draw(name, arg); globalThis.postMessage({ key, rate: d.rate, ch: d.ch }, d.ch.map((c) => c.buffer)); } catch (err) { globalThis.postMessage({ key, error: String(err) }); } };
}

export class Loom {
  constructor(ctx) {
    this.ctx = ctx; this.done = new Map(); this.asked = new Map(); this.queue = [];
    try { this.worker = new Worker(new URL('./loom.js', import.meta.url), { type: 'module' }); this.worker.onmessage = (e) => this._take(e.data); this.worker.onerror = () => this._alone(); } catch { this.worker = null; }
  }
  // the buffer if it is there; otherwise it is asked for, and null for now
  get(name, arg = null, key = arg === null ? name : `${name}|${typeof arg === 'object' ? JSON.stringify(arg) : arg}`) {
    const b = this.done.get(key); if (b) return b; if (!this.asked.has(key)) this.ask(name, arg, key); return null;
  }
  ask(name, arg = null, key = arg === null ? name : `${name}|${typeof arg === 'object' ? JSON.stringify(arg) : arg}`) {
    if (this.asked.has(key)) return this.asked.get(key).p;
    const job = { name, arg, key }; job.p = new Promise((ok) => { job.ok = ok; }); this.asked.set(key, job);
    if (this.worker) this.worker.postMessage({ key, name, arg }); else { this.queue.push(job); this._work(); }
    return job.p;
  }
  forget(key) { this.done.delete(key); this.asked.delete(key); }
  all() { return Promise.all([...this.asked.values()].map((j) => j.p)); }
  _take({ key, rate, ch, error }) {
    const job = this.asked.get(key); if (!job) return; if (error) { console.warn('sound:', key, error); job.ok(null); return; }
    const b = this.ctx.createBuffer(ch.length, ch[0].length, rate); ch.forEach((d, c) => b.copyToChannel(d, c)); this.done.set(key, b); job.ok(b);
  }
  _alone() { this.worker = null; for (const j of this.asked.values()) if (!this.done.has(j.key) && !this.queue.includes(j)) this.queue.push(j); this._work(); }   // no worker here: one at a time, between frames
  _work() { if (this.busy || !this.queue.length) return; this.busy = true; setTimeout(() => { const j = this.queue.shift(); if (j) { try { const d = draw(j.name, j.arg); this._take({ key: j.key, ...d }); } catch (e) { this._take({ key: j.key, error: String(e) }); } } this.busy = false; this._work(); }, 12); }
  close() { this.worker?.terminate(); }
}
