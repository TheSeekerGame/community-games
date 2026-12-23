// How a packet is made small and shut, and opened again by whoever has the key: JSON, deflate, AES-256-GCM. The key comes from the
// player's own random number and the reader's public one (ECDH on secp256k1), so nobody on the way can read it.
import { getSharedSecret } from './noble-secp256k1.js';
import { sha256, hex, unhex } from './schnorr.js';
export const READER = '8877d0a1abc9f08b7dad8ec5cdbd4c3d61bbb3ab575b3409b10952f670be8a41', KIND = 8573, TAG = 'sieve-playtest', DAYS = 90;
export const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://relay.nostr.net', 'wss://relay.damus.io', 'wss://offchain.pub'];
const through = async (u8, T, most) => { const s = new Blob([u8]).stream().pipeThrough(T).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await s.read(); if (done) break; n += value.length; if (n > most) { s.cancel(); throw new Error('too long'); } out.push(value); } const o = new Uint8Array(n); let i = 0; for (const x of out) { o.set(x, i); i += x.length; } return o; };
export async function keyFor(sk, pub) { const x = getSharedSecret(hex(sk), '02' + pub).slice(1, 33), t = new TextEncoder().encode('sieve-playtest/1'), b = new Uint8Array(t.length + 32); b.set(t); b.set(x, t.length); return crypto.subtle.importKey('raw', await sha256(b), 'AES-GCM', false, ['encrypt', 'decrypt']); }
export async function shut(key, data) { const z = await through(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw'), 1e6), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, z)), o = new Uint8Array(13 + c.length); o[0] = 1; o.set(iv, 1); o.set(c, 13); let s = ''; for (const b of o) s += String.fromCharCode(b); return btoa(s); }
export async function open(key, text) { const o = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)); if (o[0] !== 1) throw new Error('unknown'); const z = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.slice(1, 13) }, key, o.slice(13))); return JSON.parse(new TextDecoder().decode(await through(z, new DecompressionStream('deflate-raw'), 3e5))); }
export { unhex, hex };
