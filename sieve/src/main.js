// Start here. Builds the game, shows the first screen over the living view, runs the loop.
import { Game } from './game/game.js';
import { wipe } from './game/save.js';
import { Rate } from './game/rate.js';
import { CHEAPER } from './gfx/cheaper.js';
if (/[?&]fresh\b/.test(location.search)) wipe();                // index.html?fresh starts over (for testing)
window.READY = false;
const canvas = document.getElementById('view') || document.querySelector('canvas'), root = document.getElementById('ui') || document.body.appendChild(document.createElement('div'));
const game = window.sieve = new Game(canvas, root);
try {
  await game.load(); game.last = performance.now();
  let hand = 0; if (CHEAPER.still) for (const e of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(e, () => { hand = performance.now(); }, true);
  const rate = new Rate(), loop = (now) => { requestAnimationFrame(loop); game.easy = game.started && ((CHEAPER.aside && !document.hasFocus()) || (CHEAPER.still && now - hand > 20000 && !game.fight?.armed)); if ((game.easy || CHEAPER.sixty) && !rate.due(now, game.easy ? 30 : 60)) return; game.frame(now);      // easy: half as often will do. Never, unless asked for (gfx/cheaper.js)
    if (!window.READY && ++n > 10) window.READY = true; }; let n = 0; requestAnimationFrame(loop); game.face.boot();
} catch (e) { console.error(e); const d = document.createElement('p'); d.style.cssText = 'position:fixed;inset:auto 0 40% 0;text-align:center;color:#8a919e;font:14px system-ui;padding:0 24px'; d.textContent = /webgl|context/i.test(String(e)) ? 'This journey needs WebGL 2. Try a current Chrome, Edge, Firefox or Safari.' : 'Something went wrong on the way up. Reload to try again.'; document.body.append(d); }
