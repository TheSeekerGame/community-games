// The little format the companions' words are written in, and the eight temperaments.
//
//   # pool weight mood            a heading: which pool the lines below belong to
//   clerk ?night ~tender: One line. | And the next, after a pause.
//
// Before the colon: whose voice (a temperament, or `any`), then conditions (?name, ?!name, see COND in
// voice.js) and a mood of its own. After it a monologue, its lines parted by " | ". Words in {braces} are
// filled in from the journey; a monologue whose braces cannot be filled is simply not said.
import { hashStr } from '../core/hash.js';

export const TEMPERS = ['clerk', 'poet', 'worrier', 'mechanic', 'mystic', 'skeptic', 'child', 'soldier'];
export const MOODS = ['dry', 'quiet', 'tender', 'uneasy', 'wonder', 'amused', 'proud'];

export function script(...texts) {
  const pools = {}; let P = null;
  for (const text of texts) for (const raw of text.split('\n')) {
    const s = raw.trim(); if (!s || s.startsWith('//')) continue;
    if (s[0] === '#') {
      const [name, w, mood] = s.slice(1).trim().split(/\s{1,}(?=[\d.]+(?:\s|$)|[a-z]+$)/);
      P = pools[name] || (pools[name] = { name, weight: 0.3, mood: 'quiet', entries: [] });
      if (w) P.weight = +w; if (mood) P.mood = mood; continue;
    }
    const m = /^([a-z]+)((?: [?~][!a-z0-9-]+)*): (.+)$/.exec(s);
    if (!m || !P) throw new Error('voice script: ' + s);
    const tags = m[2].trim().split(' ').filter(Boolean), lines = m[3].split(' | ').map((x) => x.trim());
    P.entries.push({ id: hashStr(P.name + m[3]).toString(36), temper: m[1], when: tags.filter((t) => t[0] === '?').map((t) => t.slice(1)), mood: tags.find((t) => t[0] === '~')?.slice(1) || P.mood, lines, slots: [...m[3].matchAll(/\{([A-Za-z]+)\}/g)].map((x) => x[1]) });
  }
  return pools;
}
