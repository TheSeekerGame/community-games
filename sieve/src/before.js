// Before anything else is here: one quiet line, and what to say if nothing comes.
(function () {
  var line = document.getElementById('quietly'), said = false;
  var late = setTimeout(function () { if (!document.querySelector('.ui')) line.textContent = 'Loading'; }, 900);
  function fail(text) { if (said || document.querySelector('.win')) return; said = true; clearTimeout(late); line.textContent = text; }
  if (location.protocol === 'file:') fail('The game cannot start from a file. Open it through a web server.');
  else { var c = document.createElement('canvas'); if (!c.getContext('webgl2')) fail('This browser cannot show the game. It needs WebGL 2.'); }
  addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') fail('A part of the game did not load. Reload the page.'); }, true);
  var seen = new MutationObserver(function () { if (document.querySelector('.ui')) { clearTimeout(late); line.remove(); seen.disconnect(); } }); seen.observe(document.getElementById('ui'), { childList: true });
})();
