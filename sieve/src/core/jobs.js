// Questions to workers. Each goes out with a number (msg.job) and the answer brings it back, so it finds whoever asked, in whatever order they come.
//   const J = new Jobs('cave', () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }));      the URL stays with who knows the file
//   J.ask(msg, done, transfer)      to the worker with the least to do; done(what it said), once; with { many } until it says `last`
//   J.tell(msg)      to all of them, nobody waits      J.busy      questions still open      J.off      there are no workers here (tests): ask in another way
// { n } so many workers; { lost(waiting) } when one breaks: the done functions that will never be called. Without it they simply wait.
export class Jobs {
  constructor(name, make, { n = 1, many = false, lost = null } = {}) {
    this.name = name; this.w = []; this.load = []; this.open = new Map(); this.job = 0; this.many = many; this.lost = lost; this.off = false;
    try { for (let i = 0; i < n; i++) this._hire(make(), i); } catch { this.off = true; }
  }
  _hire(w, i) {
    this.w.push(w); this.load.push(0);
    w.onmessage = ({ data }) => { const f = this.open.get(data.job); if (!this.many || data.last) { this.load[i]--; this.open.delete(data.job); } f?.(data); };
    w.onerror = (e) => { console.error(`${this.name}:`, e.message, e.filename, e.lineno); if (!this.lost) return; const all = [...this.open.values()]; this.open.clear(); this.load.fill(0); this.lost(all); };
  }
  ask(msg, done, transfer = []) { const L = this.load; let b = 0; for (let i = 1; i < L.length; i++) if (L[i] < L[b]) b = i; msg.job = ++this.job; L[b]++; this.open.set(msg.job, done); this.w[b].postMessage(msg, transfer); }
  tell(msg) { for (const w of this.w) w.postMessage(msg); }
  get busy() { let n = 0; for (const l of this.load) n += l; return n; }
}
