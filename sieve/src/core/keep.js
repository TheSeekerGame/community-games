// What stays in this browser between visits. The browser may refuse (private window, blocked,
// full) or hand back rubbish: then the fallback, never an error.
// Another page with the same game may keep a journey of its own: SIEVE_SHELF is put before every name
export function box() { try { const L = globalThis.localStorage || null, p = globalThis.SIEVE_SHELF; return L && p ? { getItem: (k) => L.getItem(p + k), setItem: (k, v) => L.setItem(p + k, v), removeItem: (k) => L.removeItem(p + k), names: () => Object.keys(L).filter((k) => k.startsWith(p)).map((k) => k.slice(p.length)) } : L; } catch { return null; } }
export function kept(key, or = null) { try { const v = JSON.parse(box()?.getItem(key) ?? 'null'); return v === null || v === undefined || (Array.isArray(or) !== Array.isArray(v)) || (or !== null && typeof or !== typeof v) ? or : v; } catch { return or; } }
export function keep(key, v) { try { const b = box(); if (!b) return false; b.setItem(key, JSON.stringify(v)); return true; } catch { return false; } }
export function drop(test) { try { const b = box(); for (const k of b.names?.() || Object.keys(b)) if (test(k)) b.removeItem(k); } catch { /* nothing kept */ } }
