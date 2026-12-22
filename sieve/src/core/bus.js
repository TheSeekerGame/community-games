// What happened, said once, for whoever cares (sound, voices, interface, ledger).
export class Bus {
  constructor() { this.m = new Map(); }
  on(type, f) { let s = this.m.get(type); if (!s) this.m.set(type, s = new Set()); s.add(f); return () => s.delete(f); }
  emit(type, data = {}) { const s = this.m.get(type); if (s) for (const f of [...s]) f(data); const a = this.m.get('*'); if (a) for (const f of [...a]) f(type, data); }
}
