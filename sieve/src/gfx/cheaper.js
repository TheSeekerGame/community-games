// Ways to spend much less that change something: the picture, if only by a hair, or how often it is made. The player's Mac and phone stay cool by them.
//   fog     the fog worked out for few rays and taken from a table (mist.js), not twelve steps for every point. Its fine dots are gone
//   even    where the picture is nearly one colour it is brought up to the screen without looking for edges, and not made crisp
//   phone   on a small screen the picture has no more than 1.9 lines for each point of its height: 712 instead of 1000 on a phone held sideways
//   sixty   no more than 60 pictures a second on a screen that can show 120 or 144
//   aside   30 pictures a second while another window has the hands
//   behind  30 pictures of the world a second behind a dark window of the game; the window itself as always
//   still   when nobody has touched anything for 20 seconds, and there is no fight, 30 pictures a second
// Two more are off, since they make thin lines softer:
//   crisp   what makes it crisp comes before it is brought up to the screen, not after: one step over all points of the screen less
//   lines   the drawn picture is worked out in 860 lines instead of 1000, and brought up to the screen as before
// To compare: index.html?cheaper=fog,even has only these two, ?cheaper=none has none
const ON = ['fog', 'even', 'phone', 'sixty', 'aside', 'behind', 'still'], on = (globalThis.location?.search || '').match(/[?&]cheaper=([\w,]*)/)?.[1].split(',') || ON;
export const CHEAPER = Object.fromEntries([...ON, 'crisp', 'lines'].map((k) => [k, on.includes(k)]));
