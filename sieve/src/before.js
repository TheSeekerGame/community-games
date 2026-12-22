// Before anything else is here: one quiet line, and what to say if nothing comes.
(function () {
  var line = document.getElementById('quietly'), said = false;
  var late = setTimeout(function () { if (!document.querySelector('.ui')) line.textContent = 'Loading'; }, 900);
  function fail(text) { if (said || document.querySelector('.win')) return; said = true; clearTimeout(late); line.textContent = text; }
  if (location.protocol === 'file:') fail('The Sieve has to be served, not opened as a file. Any static server will do.');
  else { var c = document.createElement('canvas'); if (!c.getContext('webgl2')) fail('This browser cannot draw it. It needs WebGL 2.'); }
  addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') fail('Part of it did not arrive. Try again in a moment.'); }, true);
  var seen = new MutationObserver(function () { if (document.querySelector('.ui')) { clearTimeout(late); line.remove(); seen.disconnect(); } }); seen.observe(document.getElementById('ui'), { childList: true });
})();
