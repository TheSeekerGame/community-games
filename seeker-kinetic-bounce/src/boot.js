// Before the game, as a plain script: when the modules of the game do not come together (a file
// that did not load, or after an update an old file from the browser's cache beside a new one),
// main.js never runs, and its own message (fail() there) cannot be shown. The page would stay
// black. Then this one says so. From the moment main.js begins (window.skbBegun) it is silent.
(function () {
  window.addEventListener('error', function (e) {
    var t = e && e.target, msg = document.getElementById('msg');
    if (window.skbBegun || !msg || !msg.hidden) return;
    if (t && t !== window && t.tagName !== 'SCRIPT') return;      // an image or an icon that did not load: the game says what it misses
    msg.hidden = false;
    msg.textContent = location.protocol === 'file:'
      ? 'Start the game through a local server: node tools/serve.mjs'      // a browser loads no modules from a file
      : 'The game could not start. Please reload the page.';
  }, true);
})();
