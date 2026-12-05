// Sharing the result of a run: its words, the address that opens a post with them, and the
// picture as a PNG file. Rules and plain data; main.js asks the browser.
import { T } from './tuning.js';
import { CAUSES } from './codex.js';
import { clock } from './sim.js';
import { pngFile } from './png.js';

export const GAME = 'SEEKER - kinetic bounce';

// The hits of a sprint, as they are read: "2 HITS  +6 s".
const hitsOf = (n) => `${n} HIT${n === 1 ? '' : 'S'}  +${n * T.SPRINT_PENALTY / T.TPS} s`;

// What a result says on its picture: big, which stands large with word above it, and the lines
// below; one that begins with * is good news. A run: { score, height, stage, medal, cause, daily },
// daily the day of its shaft or ''. A sprint: { sprint: true, time, hits, medal, daily }.
export function resultWords(result) {
  if (result.sprint) {
    const lines = [`SPRINT  ${result.daily}`];
    if (result.hits) lines.push(hitsOf(result.hits));
    if (result.medal) lines.push(`*${result.medal.toUpperCase()} MEDAL`);
    return { big: clock(result.time), word: 'TIME', lines };
  }
  const lines = [`HEIGHT ${result.height} m   STAGE ${result.stage}`];
  if (result.medal) lines.push(`*${result.medal.toUpperCase()} MEDAL`);
  if (result.cause) lines.push(`LOST TO ${CAUSES[result.cause]}`);
  if (result.daily) lines.push(`TODAY  ${result.daily}`);
  return { big: String(result.score), word: 'SCORE', lines };
}

// What the window SHARE says of a result, in the game's own letters: the post itself carries
// signs and an address that the pixel font has no room for.
export function resultLines(result) {
  if (result.sprint) return [GAME, `Sprint ${clock(result.time)}, shaft of ${result.daily}`];
  return [GAME, `${result.score} points, ${result.height} m, stage ${result.stage}`];
}

// Where the game is to be played once it is published: a post invites others there.
export const HOME = 'https://theseekergame.github.io/community-games/seeker-kinetic-bounce/';
// The signs of a post, written as code points: the sun carries a selector (FE0F) that no editor shows.
const SUN = '☀️', CALENDAR = '\u{1F4C5}', ARM = '\u{1F4AA}', MEDALS = { gold: '\u{1F947}', silver: '\u{1F948}', bronze: '\u{1F949}' };
const WATCH = '\u23F1\uFE0F', FLAG = '\u{1F3C1}', DOT = '\u00B7';

// The words of a post, line by line ('' is an empty line): a greeting, the way through the shaft
// of the day (TODAY or SPRINT) and the medal where there are any, the numbers, and where to play.
export function resultText(result) {
  const lines = [`GM ${SUN}`, `I just played ${GAME}`, ''];
  if (result.sprint) lines.push(`${WATCH} SPRINT ${DOT} shaft of ${result.daily}`);
  else if (result.daily) lines.push(`${CALENDAR} TODAY ${DOT} shaft of ${result.daily}`);
  if (result.medal) lines.push(`${MEDALS[result.medal]} ${result.medal[0].toUpperCase()}${result.medal.slice(1)} medal`);
  if (result.sprint) {
    const n = result.hits;
    lines.push(`${FLAG} ${clock(result.time)}${n ? `, ${n} hit${n === 1 ? '' : 's'} +${n * T.SPRINT_PENALTY / T.TPS} s` : ''}`, '', `try to beat my time: ${HOME}`);
  } else lines.push(`${ARM} ${result.score} points, ${result.height} m, stage ${result.stage}`, '', `try to beat my score: ${HOME}`);
  return lines;
}

// The address that opens a new post on X with these words in it. Nothing is sent by the game:
// the player sees the post and sends it, or does not.
export function postUrl(lines) {
  return `https://x.com/intent/post?text=${encodeURIComponent(lines.join('\n'))}`;
}

// Where the game's players say what is wrong and what they wish for: a repository that holds
// nothing but issues. The address of a new issue with its title and text prepared; the player
// writes the rest there, signed in to GitHub. kind: 'bug' or 'wish'. facts: { rules, browser,
// picture } for a bug: what helps to find it, and nothing about the player.
export const FEEDBACK = 'https://github.com/eskabe/seeker-kinetic-bounce-feedback/issues/new';
export function feedbackUrl(kind, facts = {}) {
  const foot = ['---', `SEEKER - kinetic bounce, rules ${facts.rules ?? '?'}`];
  const body = kind === 'bug'
    ? ['**What happened?**', '', '', '**What did you expect instead?**', '', '', '**How can it be made to happen again?**', '', '', ...foot, `Browser: ${facts.browser || '?'}`, `Picture: ${facts.picture || '?'}`]
    : ['**What would you like to see in the game?**', '', '', '**Why would that make it better?**', '', '', ...foot];
  return `${FEEDBACK}?labels=${kind === 'bug' ? 'bug' : 'wish'}&title=${encodeURIComponent(kind === 'bug' ? 'Bug: ' : 'Wish: ')}&body=${encodeURIComponent(body.join('\n'))}`;
}

// Packs bytes into a zlib stream with the browser's own packer. Every browser that can unpack
// the game's images has it.
export async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// The PNG file of a picture, every pixel scale times as large. pack: see pngFile.
export function picturePng(fb, scale, pack = deflate) {
  const w = fb.w * scale, h = fb.h * scale, big = new Uint8ClampedArray(w * h * 4), px = new Uint32Array(big.buffer);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / scale) * fb.w;
    for (let x = 0; x < w; x++) px[y * w + x] = fb.px[row + Math.floor(x / scale)];
  }
  return pngFile(w, h, big, pack);
}
