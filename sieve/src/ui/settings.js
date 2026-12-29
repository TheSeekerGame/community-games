// What the player has set, kept in this browser. The game reads ui.settings and hears `setting`.
import { box } from '../core/keep.js';
const KEY = 'sieve.settings.v2';
export const DEFAULTS = { sound: 0.8, music: 0.7, world: 0.8, look: 'drawn', lines: 400, fov: 62, sensitivity: 0.5, invert: false, talk: 2, textSize: 0, calm: false, goals: true, mining: 'near' };
export function loadSettings() { try { return { ...DEFAULTS, ...JSON.parse(box()?.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; } }
export function saveSettings(s) { try { box()?.setItem(KEY, JSON.stringify(s)); } catch { /* private window: play on */ } }
