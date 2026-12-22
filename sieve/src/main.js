// Start here. Builds the game, shows the first screen over the living view, runs the loop.
import { Game } from './game/game.js';
import { wipe } from './game/save.js';
if (/[?&]fresh\b/.test(location.search)) wipe();                // index.html?fresh starts over (for testing)
window.READY = false;
const canvas = document.getElementById('view') || document.querySelector('canvas'), root = document.getElementById('ui') || document.body.appendChild(document.createElement('div'));
const game = window.sieve = new Game(canvas, root);
try {
  await game.load(); game.last = performance.now();
  const loop = (now) => { game.frame(now); requestAnimationFrame(loop); if (!window.READY && ++n > 10) window.READY = true; }; let n = 0; requestAnimationFrame(loop); game.face.boot();
} catch (e) { console.error(e); const d = document.createElement('p'); d.style.cssText = 'position:fixed;inset:auto 0 40% 0;text-align:center;color:#8a919e;font:14px system-ui;padding:0 24px'; d.textContent = /webgl|context/i.test(String(e)) ? 'This journey needs WebGL 2. Try a current Chrome, Edge, Firefox or Safari.' : 'Something went wrong on the way up. Reload to try again.'; document.body.append(d); }
