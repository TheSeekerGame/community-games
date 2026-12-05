// The display of a run (the strip at the top of the picture, the bar of the stage in the left
// cave wall, the time bonus in the right one), the panels in a run, and the windows. They wear
// the warm gold of ornament.js.
import { T } from '../tuning.js';
import { stageProgress, stageBonus, sprintTime, clock } from '../sim.js';
import { rect, col } from './fb.js';
import { drawWord, wordSize, nameSize } from './logo.js';
import { textW, text, icon } from './text.js';
import { drawHall, HALL_H } from './hall.js';
import { UI, UI_PX as P, blend, disc, glowText, panel, chosenMark, capStyled, nameStyled, divider, crown, CROWN_H } from './ornament.js';

export { textW, text, icon, UI };

// The strip of the display: 16 px, a line of gold below it. Its texts stand 3 px from the top:
// the multiplier, the stage and the height from the left, the score ending 19 px from the right.
export const HUD_H = 16, HUD_Y = 3;
export const HUD_X = { mult: 38, stage: 56, height: 85, score: 19 };
const HEART = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
// A heart's pixels that lie on its rim: the light of its edge.
const HEART_RIM = HEART.map((row, j) => [...row].map((c, k) => c === '#' && (j === 0 || k === 0 || k === 8 || row[k - 1] !== '#' || row[k + 1] !== '#' || !HEART[j + 1] || HEART[j + 1][k] !== '#')));

// The three buttons of the display, by what a press asks for: a house for the way to the
// title, a turning arrow for a new run, two bars for the pause. House and arrow stand side by
// side left of the score and ask before a run is given up; the pause stands alone at the
// right end, the score between it and them.
export const BUTTON_SIGNS = {
  title: ['...#...', '..###..', '.#####.', '#######', '.#####.', '.##.##.', '.##.##.'],
  restart: ['..###.#', '.#...##', '#...###', '#......', '#.....#', '.#...#.', '..###..'],
  pause: ['.......', '.##.##.', '.##.##.', '.##.##.', '.##.##.', '.##.##.', '.......'],
};
export const BUTTON_X = { title: -80, restart: -65, pause: -15 };      // the left edge of each cap, from the right edge of the picture
export const BUTTON_W = 13, BUTTON_H = 12, BUTTON_Y = 2;

// A button is a cap of gold, 13 by 12 px, with a sign instead of a letter.
function button(fb, rows, x) { capStyled(fb, null, x, BUTTON_Y, BUTTON_W, BUTTON_H, '', rows); }

// Which button a tap at (x, y) means: 'title', 'restart', 'pause' or ''. The targets are larger
// than the caps: 16 px wide each (the pause's 17, up to the edge of the picture), from the top
// edge to 6 px below the display. The score between them is no target.
export function hitButton(fb, x, y) {
  if (y < 0 || y >= HUD_H + 7 || x >= fb.w) return '';
  const r = x - fb.w;
  if (r >= -17) return 'pause';
  if (r >= -82 && r < -66) return 'title';
  if (r >= -66 && r < -50) return 'restart';
  return '';
}

// The progress in the stage: a dark track in the left cave wall from the lower edge of the
// picture up to the display, a light that rises in it, and at its upper end a bar of gold for the string.
function drawProgress(fb, share) {
  const y0 = HUD_H + 6, y1 = fb.h - 5, h = y1 - y0, n = Math.round(share * h);
  rect(fb, 2, y0 - 1, 4, h + 2, P.shadow);
  rect(fb, 3, y0, 2, h, P.dim);
  rect(fb, 3, y1 - n, 2, n, col('#ABE3D9'));
  if (n > 0 && n < h) rect(fb, 3, y1 - n, 2, 1, col('#F0F2E8'));      // the tip of the light
  rect(fb, 1, y0 - 2, 6, 1, P.edge);
}

// The time bonus of the stage: a light in the right cave wall, the counterpart of the bar of
// the stage. It is whole on the first block and sinks with the time; what is left when the
// string catches the seeker is his. Nearly gone, it pales.
function drawBonus(fb, share) {
  const x = fb.w - 6, y0 = HUD_H + 6, y1 = fb.h - 5, h = y1 - y0, n = Math.round(share * h);
  rect(fb, x, y0 - 1, 4, h + 2, P.shadow);
  rect(fb, x + 1, y0, 2, h, P.dim);
  rect(fb, x + 1, y1 - n, 2, n, col(share < 0.2 ? '#8A919E' : '#D6EDF5'));
  if (n > 0 && n < h) rect(fb, x + 1, y1 - n, 2, 1, col('#F0F2E8'));      // the tip of the light
}

// A small clock: the sign of the hits of a sprint.
const CLOCK = ['..###..', '.#...#.', '#..#..#', '#..##.#', '#.....#', '.#...#.', '..###..'];
const DIAMOND = ['.#.', '###', '.#.'];
export const HURT = '#E06A78';      // the seconds the hits of a sprint have cost

// The hearts: larger than a letter, a rim of light, a soft glow; a lost one an outline in the dark.
function hearts(fb, n, frame) {
  for (let i = 0; i < T.HEARTS; i++) {
    const hx = 3 + i * 11, hy = 4, full = i < n;
    if (full) disc(fb, hx + 4.5, hy + 4, 5.5, P.heart, 0.1 + 0.04 * Math.sin(frame * 0.3 + i));      // its glow, behind it
    for (let j = 0; j < HEART.length; j++) for (let k = 0; k < 9; k++) {
      if (HEART[j][k] !== '#') continue;
      const rim = HEART_RIM[j][k], i0 = (hy + j) * fb.w + hx + k;
      if (full) fb.px[i0] = rim ? P.heartRim : j < 3 && k < 4 ? col('#E27A86') : P.heart;
      else if (rim) fb.px[i0] = P.dim;
    }
  }
}

// skip: the practice shaft is being climbed; one cap SKIP stands where house and arrow are.
// skip 'battle': a climb among players, which can only be left: the house alone.
// In a sprint the time stands where the score does, a clock and the seconds of the hits where
// the hearts are; it has no multiplier and no time bonus, and its bar runs over both stages.
export function drawHud(fb, st, font, fx = null, skip = false) {
  const frame = Math.floor(st.tick / T.ANIM), dark = P.shadow;
  rect(fb, 0, 0, fb.w, HUD_H, P.panel);
  rect(fb, 0, HUD_H, fb.w, 1, P.line);
  for (let i = 0; i < fb.w; i++) blend(fb, i, HUD_H + 1, P.glow, 0.12);
  for (let i = 14; i < fb.w - 8; i += 30) icon(fb, DIAMOND, i, HUD_H - 1, P.edge);
  if (st.sprint) {
    const hits = st.sprint.hits, red = col(HURT);
    icon(fb, CLOCK, 3, 4, hits ? red : P.dim);
    if (hits) text(fb, font, `+${hits * T.SPRINT_PENALTY / T.TPS}s`, 13, HUD_Y, red, dark);
  } else {
    hearts(fb, st.hearts, frame);
    const lit = !!fx && fx.multT > 0, m = `x${st.mult}`;                      // it has just reached a level: bright, and underlined
    glowText(fb, font, m, HUD_X.mult, HUD_Y, lit ? P.bright : st.mult > 1 ? P.good : P.muted, UI.glow, lit ? 0.45 : st.mult > 1 ? 0.3 : 0, dark);
    if (lit) rect(fb, HUD_X.mult, HUD_Y + 10, textW(font, m) - 1, 1, P.good);
  }
  text(fb, font, `S${st.stage}`, HUD_X.stage, HUD_Y, P.muted, dark);
  const height = `${st.maxM}m`;
  text(fb, font, height, HUD_X.height - (textW(font, height) >> 1), HUD_Y, P.muted, dark);
  const score = st.sprint ? clock(sprintTime(st)) : String(st.score);
  glowText(fb, font, score, fb.w - HUD_X.score - textW(font, score), HUD_Y, P.bright, UI.glow, 0.25, dark);
  if (skip === true) cap(fb, font, 'SKIP', fb.w + BUTTON_X.restart + BUTTON_W - capW(font, 'SKIP'), BUTTON_Y);
  if (skip === true) {} else for (const what of skip === 'battle' ? ['title'] : ['title', 'restart']) button(fb, BUTTON_SIGNS[what], fb.w + BUTTON_X[what]);
  if (skip !== 'battle') button(fb, BUTTON_SIGNS.pause, fb.w + BUTTON_X.pause);
  if (st.sprint) drawProgress(fb, Math.min(1, (st.stage - 1 + stageProgress(st)) / T.SPRINT_STAGES));
  else {
    drawProgress(fb, stageProgress(st));
    drawBonus(fb, stageBonus(st).share);
  }
  // active power-ups, beside the bar of the stage: their sign, and a bar that runs out with the time left
  const active = [
    ['shell', st.fx.shell ? 1 : 0], ['attune', st.fx.attune / T.ATTUNE_TICKS],
    ['still', st.fx.still / T.STILL_TICKS], ['visor', st.fx.visor / T.VISOR_TICKS],
  ];
  let x = 13;
  for (const [kind, left] of active) {
    if (left <= 0) continue;
    icon(fb, SIGNS[kind], x, HUD_H + 4, col('#D6EDF5'));
    if (kind !== 'shell') {
      rect(fb, x, HUD_H + 11, 5, 1, P.dim);
      rect(fb, x, HUD_H + 11, Math.ceil(5 * left), 1, P.good);
    }
    x += 10;
  }
  if (fx && fx.cardT > 0) drawCard(fb, font, fx.card, fx.cardT);
}

// The panel of a power-up, centred below the display: its sign in a glow and its name, and
// below them what it does. It wears the gold of the windows with sparks in its corners and a
// small blossom on top. It opens from the middle over four animation frames, embers rise in it
// once it is open, and it closes over two. left: the ticks it still has.
export const CARD_Y = HUD_H + 16, CARD_H = 30;
export const CARD_STAY = 2 * T.ANIM + 1;      // the fewest ticks left with which a panel stands open (one that should stay is drawn with at least these)
export function cardOpen(left) {
  const t = T.CARD_TICKS - left;
  return Math.max(0, Math.min(1, Math.floor(t / T.ANIM) / 4, (Math.ceil(left / T.ANIM) - 1) / 2));
}
// Where a panel stands: { x, y, w } of its frame.
export function cardBox(fb, font, card) {
  const w = (Math.max((card.sign ? 9 : 0) + textW(font, card.title), textW(font, card.text)) + 21) & ~1;
  return { x: (fb.w - w) >> 1, y: CARD_Y, w };
}
export function drawCard(fb, font, card, left) {
  const t = T.CARD_TICKS - left, frame = Math.floor(t / T.ANIM), y = CARD_Y, h = CARD_H, dark = P.shadow;
  const signW = card.sign ? 9 : 0, head = signW + textW(font, card.title);
  const w = (Math.max(head, textW(font, card.text)) + 21) & ~1, x = (fb.w - w) >> 1;      // an even width sits exactly in the middle
  const open = cardOpen(left), ow = Math.round(w * (0.35 + 0.65 * open)) & ~1;
  panel(fb, (fb.w - ow) >> 1, y, ow, h, frame, open < 1 ? null : 'small');
  if (open < 1) return;
  const k = frame - 4;                                          // just open: embers rise through it, behind its words
  if (k >= 0 && k < 10) for (let e = 0; e < 6; e++) blend(fb, x + 6 + (Math.imul(e + 1, 2654435761) >>> 0) % (w - 12), y + h - 2 - k * 1.5 - (e % 3), col('#FFC877'), 0.9 * (1 - k / 10));
  const hx = (fb.w - head) >> 1;
  if (card.sign) { disc(fb, hx + 2.5, y + 7.5, 4.5, P.glow, 0.22); icon(fb, card.sign, hx, y + 5, col('#F5FAFD')); }
  glowText(fb, font, card.title, hx + signW, y + 4, P.bright, UI.glow, 0.35, dark);
  text(fb, font, card.text, (fb.w - textW(font, card.text)) >> 1, y + 16, P.muted, dark);
}

// The signs of the power-ups, on the orbs in the world and in the display.
export const SIGNS = {
  shell: ['.###.', '#...#', '#...#', '#...#', '.###.'],
  attune: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  still: ['##.##', '##.##', '##.##', '##.##', '##.##'],
  visor: ['.....', '#####', '#...#', '#####', '.....'],
  surge: ['..#..', '.###.', '#.#.#', '..#..', '..#..'],
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
};

// Breaks a text at its spaces so that no line is wider than maxW. A word wider than a line (an
// address) breaks after the last slash that still fits. A text marked with a star (an address)
// is measured without it, and every line of it keeps the mark. An empty text is one empty line.
export function wrap(font, str, maxW) {
  const mark = str[0] === '*' ? '*' : '', lines = [];
  let cur = '';
  for (let word of str.slice(mark.length).split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (!cur || textW(font, next) <= maxW) { cur = next; continue; }
    lines.push(cur); cur = word;
  }
  if (cur || !lines.length) lines.push(cur);
  return lines.flatMap((line) => cut(font, line, maxW)).map((line) => mark + line);
}

// A line wider than maxW, cut after the last slash that still fits, as often as needed.
function cut(font, line, maxW) {
  const parts = [];
  while (textW(font, line) > maxW) {
    let i = line.length - 1;
    while (i > 0 && !(line[i - 1] === '/' && textW(font, line.slice(0, i)) <= maxW)) i--;
    if (i <= 0) break;                                    // no slash to break after: the line stays whole
    parts.push(line.slice(0, i)); line = line.slice(i);
  }
  return [...parts, line];
}

// What the credits window says, entry by entry; an empty entry is an empty line, a star marks
// an address. The second group is the attribution The Seeker asks for in its LICENSE.md:
// who made the material, its licence and the address of that licence (CC BY 4.0 wants the
// licence's text or address with the credit), the original project, and that changes were
// made. The addresses stand in full and break after a slash. The third group names SEEKER
// Audio, whose synthesizer plays the music (MIT or Apache-2.0).
export const CREDITS = [
  'SEEKER - kinetic bounce is a fan-made game inspired by the style of The Seeker. It is not an official release.',
  '',
  'Includes or adapts assets from The Seeker by The Seeker contributors, licensed CC BY 4.0:',
  '*https://creativecommons.org/licenses/by/4.0/',
  'Original project:',
  '*https://github.com/TheSeekerGame/the-seeker',
  'Changes were made where applicable.',
  '',
  'Music made with SEEKER Audio, licensed MIT or Apache-2.0:',
  '*https://github.com/TheSeekerGame/seeker-audio',
  '',
  'Font: PixelFont2 from The Seeker, under the SIL Open Font License 1.1.',
];
// The second page of the credits: whose way and whose code the lists of the best use.
export const CREDITS_MORE = [
  "The TOP 10 works like the lists of Low Pass, one of The Seeker's community games: signed entries on public relays, holders checked on the chain. With code from it, licensed MIT or Apache-2.0:",
  '*https://theseekergame.github.io/community-games/lowpass/',
  '',
  'Signatures: noble-secp256k1 by Paul Miller, licensed MIT:',
  '*https://github.com/paulmillr/noble-secp256k1',
];
export const CREDIT_PAGES = ['THE SEEKER', 'THE LISTS'];

const PAD = 8, LINE = 11, ITEM = 14, KEYROW = 14, CAP = 11, ROW = 10, GAP = 7, FOOT_GAP = 7;

// The keys of the game and what they do, for the help window: [keys, what they do].
export const HELP = [
  [['SPACE', 'UP', 'TAP'], 'Launch'],
  [['HOLD'], 'Wind up and let go'],
  [['P', 'ESC'], 'Pause'],
  [['R'], 'Restart'],
  [['T'], 'Home'],
  [['M'], 'Sound on or off'],
  [['F'], 'Fullscreen'],
  [['H'], 'This help'],
];

// The keys of the menus: in the help they stand below those of a run, behind a divider (a row
// that is null). Each says that it speaks of menus: ESC and UP do something else in a run.
export const HELP_MENUS = [
  [['UP', 'DOWN', 'ENTER'], 'Menu: choose'],
  [['LEFT', 'RIGHT'], 'Menu: pages, sound'],
  [['ESC'], 'Menu: back'],
];
// The same for a player without keys. A key that begins with @ is a button of the display,
// drawn with its sign. House and arrow pause first and ask.
export const HELP_TOUCH = [
  [['TAP'], 'Launch'],
  [['HOLD'], 'Wind up and let go'],
  [['@pause'], 'Pause'],
  [['@title'], 'Pause and home'],
  [['@restart'], 'Pause and restart'],
];

// The lights of the medals in a list of the best.
export const MEDAL_INK = { gold: '#FFD76A', silver: '#C9D3DC', bronze: '#C98A5A' };

// A key is drawn as a small cap of gold.
const capW = (font, key) => (key[0] === '@' ? CAP : textW(font, key) + 6);
const capsW = (font, keys) => keys.reduce((n, key) => n + capW(font, key), 0) + (keys.length - 1) * 3;
function cap(fb, font, key, x, y) {
  const w = capW(font, key);
  capStyled(fb, font, x, y, w, CAP, key[0] === '@' ? '' : key, key[0] === '@' ? BUTTON_SIGNS[key.slice(1)] : null);
  return w;
}

// A hint in the middle of the lower edge of the picture: a key as a cap and a word beside it.
export function hintRect(fb, font, key, word) {
  const w = capW(font, key) + 5 + textW(font, word);
  return { x: (fb.w - w) >> 1, y: fb.h - 17, w, h: CAP };
}

export function drawHint(fb, font, key, word) {
  const r = hintRect(fb, font, key, word);
  text(fb, font, word, r.x + cap(fb, font, key, r.x, r.y) + 5, r.y + 1, P.muted, P.shadow);
  return r;
}

// Where everything of a window goes. A window is { plain?, word?, name?, title?, lines, rows?,
// keys?, items, hint? }. rows is a table (a list of the best): a row is { rank, name, value,
// medal?, own?, cup? }, or { wide, name, lights, own } for a goal with its steps, or { head } for a word above a part of it, or null for an empty one. Only the title screen shows the name: word is the module size of SEEKER,
// small on top, and name that of kinetic bounce, large in two lines below it (0 or missing:
// none). keys is a table of keys and what they do (the help). hint is [key, word]: a key as
// a cap and a word beside it at the lower edge of the picture (the title's way to the help).
// hall: { runs, climbed, chain, figure? }: the vault of the codex, three niches with his numbers under them (render/hall.js).
// gaps: where groups of items begin; foot: how many of the last items are the ways out (BACK,
// HOME), in one row at the foot. crown: the window is a list of the best and has a cup in its laurel above its title.
// A row with cup ('gold', 'silver', 'bronze') has a small cup where its rank would stand: the
// first three of a list. pages: the window has pages, and a small arrow at each side of its title says so
// (the arrow keys turn them, and a tap on an arrow). lights is [word, states]: a word and a small light for each state
// ('ok', 'bad', 'waiting' or '': the relays an entry goes to), in a line under the lines.
export function layoutWindow(fb, font, win) {
  const w = fb.w - 16, x = 8, word = win.word || 0, name = win.name || 0;
  let h = win.plain ? 2 : PAD;                          // the title begins at the very top: its six items need the room
  const wordY = h;
  if (word) h += wordSize(word)[1] + 4;
  const nameY = h;
  if (name) h += nameSize(name)[1] + 8;
  const crownY = h - 3;
  if (win.crown) h += CROWN_H - 3;                      // a list of the best wears a crown above its title
  const titleY = h;
  if (win.title) h += LINE + 3;
  const hallY = h;
  if (win.hall) h += HALL_H + (win.lines.length ? 2 : 6);      // the vault of the codex, above its lines
  const lineY = h;
  if (win.lines.length) h += win.lines.length * LINE + 4;
  const lightY = h;
  if (win.lights) h += ROW + 2;
  const rowY = h;
  if (win.rows) h += win.rows.length * ROW + 4;
  const keyY = h;
  if (win.keys) h += win.keys.reduce((n, row) => n + (row ? KEYROW : GAP), 0) + 6;      // a row that is null is a divider
  // The items: one below the other. gaps: the indices before which a group begins (a little
  // room and a divider). foot: so many of the last items stand side by side in one row, set
  // apart by a divider: the ways out of a window (BACK, HOME).
  const foot = Math.min(win.foot || 0, win.items.length), body = win.items.length - foot, gaps = win.gaps || [], spots = [];
  for (let i = 0; i < body; i++) {
    if (gaps.includes(i)) h += GAP;
    spots.push({ x: x + 12, y: h, w: w - 24, h: ITEM - 2 });
    h += ITEM;
  }
  const footY = h + (foot ? FOOT_GAP : 0);
  for (let k = 0; k < foot; k++) spots.push({ x: x + 12 + Math.round(k * (w - 24) / foot), y: footY, w: Math.round((w - 24) / foot), h: ITEM - 2, foot: true });
  if (foot) h = footY + ITEM;
  h += PAD - 2;
  // The title sits at the top (centred only in what a tall screen adds), so the scene below stays visible.
  const y = win.plain ? (fb.h - T.VIEW_MIN_H) >> 1 : Math.max(0, (fb.h - h) >> 1);
  const hint = win.hint ? hintRect(fb, font, win.hint[0], win.hint[1]) : null;      // at the lower edge of the picture, not of the window
  return {
    x, y, w, h, crownY: y + crownY, wordY: y + wordY, nameY: y + nameY, titleY: y + titleY, hallY: y + hallY, lineY: y + lineY, lightY: y + lightY, rowY: y + rowY, keyY: y + keyY, hint,
    arrows: win.pages && win.title ? [-1, 1].map((d) => ({ d, x: d < 0 ? x + 10 : x + w - 13, y: y + titleY + 2, w: 3, h: 5 })) : [],
    items: spots.map((r) => ({ ...r, y: y + r.y })), marks: [...gaps.filter((i) => i > 0 && i < body).map((i) => y + spots[i].y - 5), ...(foot && body ? [y + footY - 5] : [])],
  };
}

// Which item a tap at (x, y) means, or -1. The targets are larger than the slabs, for
// fingers: as wide as the window, without gaps between them, and the first and the last
// reach 4 px further out.
export function hitItem(layout, x, y) {
  const n = layout.items.length;
  if (x < layout.x || x >= layout.x + layout.w) return -1;
  return layout.items.findIndex((r, i) => y >= r.y - 1 - (i ? 0 : 4) && y < r.y + r.h + 1 + (i === n - 1 || r.foot ? 4 : 0) && (!r.foot || (x >= r.x && x < r.x + r.w)));      // items of the foot share a row: each has its part of it
}

// Which way a tap at (x, y) turns the pages of a window: -1, 1, or 0 where no arrow is. The
// arrows are small, so each has the whole end of the title's row.
export function hitArrow(layout, x, y) {
  const a = layout.arrows.find((r) => y >= r.y - 6 && y < r.y + r.h + 6 && (r.d < 0 ? x >= layout.x && x < r.x + r.w + 14 : x >= r.x - 14 && x < layout.x + layout.w));
  return a ? a.d : 0;
}

// The hint is small, so its target is generous: a little to each side and down to the edge.
export function hitHint(layout, x, y) {
  const r = layout.hint;
  return !!r && x >= r.x - 12 && x < r.x + r.w + 12 && y >= r.y - 6;
}

// The sign of a rank, a small diamond: bronze, silver, gold, and the fourth shines.
const RANK_INK = [null, '#C0834A', '#B9C2CC', '#F2C14E', '#FFF1C8'];
export function drawRank(fb, cx, cy, rank, frame = 0) {
  const ink = col(RANK_INK[rank]);
  if (rank === 4) disc(fb, cx + 0.5, cy + 0.5, 3.5, P.glow, 0.25 + 0.1 * Math.sin(frame * 0.5));
  for (const [dx, dy] of [[0, -2], [-1, -1], [0, -1], [1, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) rect(fb, cx + dx, cy + dy, 1, 1, ink);
}

// A small cup, 7 x 7, for the first three of a list: its light part and its shade.
const CUP = ['1111111', '1211101', '0121110', '0011100', '0001000', '0011100', '0111110'];
const CUP_INK = { gold: ['#F2C14E', '#FFF1C8'], silver: ['#B9C2CC', '#FFFFFF'], bronze: ['#C0834A', '#F0C29A'] };
export function drawCup(fb, x, y, kind) {
  const [body, shine] = CUP_INK[kind].map(col);
  CUP.forEach((line, j) => { for (let i = 0; i < 7; i++) if (line[i] !== '0') rect(fb, x + i, y + j, 1, 1, line[i] === '2' ? shine : body); });
}

// An item WORD#n: the word and four rising bars beside it, n of them lit (a step of music or
// sound, 0 to 4), together in the middle. The bars are 4 px wide, 3 to 9 px high, 2 px apart,
// their feet on the line of the letters.
function drawStep(fb, font, word, n, y, chosen) {
  const w = textW(font, word) + 4 + 4 * 4 + 3 * 2, x = (fb.w - w) >> 1;
  if (chosen) glowText(fb, font, word, x, y, P.bright, UI.chosen, 0.3, P.shadow);
  else text(fb, font, word, x, y, P.muted, P.shadow);
  for (let k = 0; k < 4; k++) {
    const h = 3 + 2 * k, bx = x + textW(font, word) + 4 + 6 * k;
    rect(fb, bx, y + 9 - h, 4, h, k < n ? (chosen ? P.good : P.muted) : P.dim);
  }
}

// Draws a window and returns its layout. sel is the chosen item; frame (12 per second) moves
// its light: the glints on its ornaments, the lantern behind the chosen item, the shimmer of
// the name. A window of more than 60 px has the large ornaments, a smaller one the small.
// Between two groups: a fine line with a diamond in its middle.
function groupLine(fb, my) {
  for (let i = 8; i <= 34; i++) for (const s of [-1, 1]) blend(fb, (fb.w >> 1) + s * i, my, P.edge2, 0.9 * (1 - (i - 8) / 34));
  for (const [dx, dy] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]) rect(fb, (fb.w >> 1) + dx, my + dy, 1, 1, P.edge);
}

export function drawWindow(fb, font, win, sel, frame = 0) {
  const L = layoutWindow(fb, font, win), dark = P.shadow;
  const centreX = (str) => (fb.w - textW(font, str)) >> 1;
  if (!win.plain) panel(fb, L.x, L.y, L.w, L.h, frame, L.h > 60 ? 'big' : 'small');
  if (win.word) drawWord(fb, (fb.w - wordSize(win.word)[0]) >> 1, L.wordY, win.word, P.muted);       // SEEKER steps back
  if (win.name) {                                                                                    // kinetic bounce is the name
    nameStyled(fb, (fb.w - nameSize(win.name)[0]) >> 1, L.nameY, win.name, frame);
    divider(fb, L.nameY + nameSize(win.name)[1] + 4, frame);
  }
  if (win.crown) crown(fb, fb.w >> 1, L.crownY, frame);
  if (win.title) glowText(fb, font, win.title, centreX(win.title), L.titleY, P.bright, UI.glow, 0.35, dark);
  for (const a of L.arrows) for (let i = 0; i < 3; i++) rect(fb, a.d < 0 ? a.x + i : a.x + 2 - i, a.y + 2 - i, 1, 1 + 2 * i, P.line);      // a small triangle that points outward
  if (win.hall) drawHall(fb, font, L.hallY, win.hall, frame);
  win.lines.forEach((line, i) => {
    const y = L.lineY + i * LINE;
    if (line.includes('\t')) {                            // two halves side by side, each in the middle of its half
      line.split('\t').forEach((part, k) => {
        // a half may end in #n: the rank of what it names, a small sign after it (0: none)
        const rank = /#([0-4])$/.exec(part), word = part.replace(/^\*/, '').replace(/#[0-4]$/, ''), sign = rank && rank[1] !== '0' ? 7 : 0;
        const x = L.x + Math.round(L.w * (k ? 0.75 : 0.25)) - ((textW(font, word) + sign) >> 1);
        if (part.startsWith('*')) glowText(fb, font, word, x, y, P.good, UI.good, 0.22, dark);
        else text(fb, font, word, x, y, P.muted, dark);
        if (sign) drawRank(fb, x + textW(font, word) + 4, y + 4, Number(rank[1]), frame);
      });
      return;
    }
    if (line.startsWith('*')) glowText(fb, font, line.slice(1), centreX(line.slice(1)), y, P.good, UI.good, 0.22, dark);
    else text(fb, font, line, centreX(line), y, P.muted, dark);
  });
  if (win.lights) {
    const [word, states] = win.lights, w = textW(font, word) + 6 + states.length * 7 - 3;
    let x = (fb.w - w) >> 1;
    text(fb, font, word, x, L.lightY, P.muted, dark);
    x += textW(font, word) + 6;
    for (const s of states) {
      const ink = s === 'ok' ? P.good : s === 'bad' ? col(UI.heart) : s === 'waiting' && frame % 6 < 3 ? P.bright : P.dim;
      rect(fb, x, L.lightY + 2, 4, 4, ink);
      x += 7;
    }
  }
  if (win.rows) win.rows.forEach((row, i) => {
    // the rank ends at one edge, the name begins right of it, the value ends at the right; a medal is a small light after it
    const y = L.rowY + i * ROW;
    if (!row) return;
    if (row.head) { text(fb, font, row.head, centreX(row.head), y, P.muted, dark); return; }
    if (row.wide) {                                     // a goal: its words from the left edge, a light for each of its steps at the right
      text(fb, font, row.name, L.x + 10, y, row.own ? P.good : P.bright, dark);
      row.lights.forEach((lit, n) => rect(fb, L.x + L.w - 10 - (row.lights.length - n) * 6 + 2, y + 3, 4, 4, lit ? P.good : P.dim));
      return;
    }
    const ink = row.own ? P.good : P.bright, rx = L.x + L.w - 18;
    if (row.cup) drawCup(fb, L.x + 17, y + 1, row.cup);
    else text(fb, font, row.rank, L.x + 24 - textW(font, row.rank), y, row.own ? P.good : P.muted, dark);
    text(fb, font, row.name, L.x + 29, y, ink, dark);
    text(fb, font, row.value, rx - textW(font, row.value), y, ink, dark);
    if (row.medal) rect(fb, rx + 3, y + 3, 3, 4, col(MEDAL_INK[row.medal]));
  });
  if (win.keys) {
    // the caps of every row end at one edge, what they do begins 8 px right of it; the table sits in the middle
    const table = win.keys.filter(Boolean), keysW = Math.max(...table.map(([keys]) => capsW(font, keys))), doesW = Math.max(...table.map(([, does]) => textW(font, does)));
    const edgeX = ((fb.w - (keysW + 8 + doesW)) >> 1) + keysW;
    let y = L.keyY;
    for (const row of win.keys) {
      if (!row) { groupLine(fb, y + 1); y += GAP; continue; }      // between two groups of keys
      const [keys, does] = row;
      let x = edgeX - capsW(font, keys);
      for (const key of keys) x += cap(fb, font, key, x, y) + 3;
      text(fb, font, does, edgeX + 8, y + 1, P.muted, dark);
      y += KEYROW;
    }
  }
  for (const my of L.marks) groupLine(fb, my);            // between the groups of items
  L.items.forEach((r, i) => {
    const chosen = i === sel, step = /^(.+)#([0-4])$/.exec(win.items[i]);
    const word = step ? step[1] : win.items[i], wordW = step ? textW(font, word) + 4 + 4 * 4 + 3 * 2 : textW(font, word);
    if (chosen) chosenMark(fb, r, wordW, frame);
    if (r.foot) {                                       // a way out: in the gold of the frame, in its part of the row
      const wx = r.x + ((r.w - wordW) >> 1);
      if (chosen) glowText(fb, font, word, wx, r.y, P.bright, UI.chosen, 0.3, dark);
      else text(fb, font, word, wx, r.y, P.line, dark);
    } else if (step) drawStep(fb, font, word, Number(step[2]), r.y, chosen);
    else if (chosen) glowText(fb, font, word, centreX(word), r.y, P.bright, UI.chosen, 0.3, dark);
    else text(fb, font, word, centreX(word), r.y, P.muted, dark);
  });
  if (L.hint) drawHint(fb, font, win.hint[0], win.hint[1]);
  return L;
}
