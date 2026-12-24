import { hash2 } from '../core/hash.js';
// a guild's sign: seven by seven, the same left and right, grown from its number
const signs = new Map();
export function signRows(n) { let R = signs.get(n); if (R) return R; for (let s = 0; ; s++) { R = Array.from({ length: 7 }, (_, y) => { const h = hash2(n * 97 + s, y + 11), a = [h & 1, h >> 3 & 1, h >> 6 & 1, (h >> 9 & 3) > 0 ? 1 : 0]; return [a[0], a[1], a[2], a[3], a[2], a[1], a[0]]; }); const k = R.flat().reduce((a, b) => a + b, 0); if (k >= 18 && k <= 32 && R[0].includes(1) && R[6].includes(1) && R.some((r) => r[0]) && R.every((r) => r.includes(1))) break; } signs.set(n, R); return R; }
