// The games are at https://theseeker.xyz/ now. A browser keeps a save for the address it was
// made at, and only a page at that address can read it, so this page reads the saves of these
// games and hands them to the new address and to nobody else, after the # of an address, which
// is not sent to any server. Nothing is deleted here. On the other side: moved/ in
// https://github.com/TheSeekerGame/theseeker-xyz
(async () => {
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const NEW = local ? 'http://127.0.0.1:8490/' : 'https://theseeker.xyz/';
  const SAVES = ['lowpass.', 'sieve.', 'playtest:', 'playtest.', 'soundings.', 'dweller.', 'seeker_resonance_vault', 'seeker-kinetic-bounce:'];
  const MOST = 900000;             // characters; some browsers take no longer address than a million

  const bring = new URLSearchParams(location.search).has('bring');
  let path = location.pathname.replace(/^\/community-games\/?/, '').replace(/index\.html$/, '');
  if (!path || path.startsWith('assets/')) path = `games/${path}`;      // the list of games and its pictures
  const to = bring ? '#community' : path + location.search + location.hash;

  const keys = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (SAVES.some((s) => key.startsWith(s))) keys[key] = localStorage.getItem(key);
    }
  } catch { /* no storage here, so no saves */ }

  // the Codex of Low Pass, with its photographs
  const codex = () => new Promise((done) => {
    let fresh = false;
    const ask = indexedDB.open('lowpass');
    ask.onupgradeneeded = () => { fresh = true; ask.transaction.abort(); };      // there was none: leave none behind
    ask.onerror = ask.onblocked = () => done([]);
    ask.onsuccess = () => {
      if (fresh || !ask.result.objectStoreNames.contains('codex')) { done([]); return; }
      const all = ask.result.transaction('codex').objectStore('codex').getAll();
      all.onsuccess = () => done(all.result);
      all.onerror = () => done([]);
    };
  });
  const pack = async (data) => {
    const bytes = new Uint8Array(await new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  let saves = '';
  try {
    if (Object.keys(keys).length) {
      const entries = (await Promise.race([codex(), new Promise((r) => setTimeout(r, 3000, []))])).sort((a, b) => (b.scannedAt || 0) - (a.scannedAt || 0));
      saves = await pack({ keys, codex: entries });
      // too much for an address: the oldest photographs stay behind, what was scanned does not
      for (let n = entries.length; saves.length > MOST && n > 0;) {
        n = Math.floor(n * 0.7);
        for (const e of entries.slice(n)) e.photo = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        saves = await pack({ keys, codex: entries });
      }
      if (saves.length > MOST) saves = '';
    }
  } catch { saves = ''; }

  location.replace(saves || bring ? `${NEW}moved/#to=${encodeURIComponent(`/${to}`)}${bring ? '&bring=1' : ''}${saves ? `&saves=${saves}` : ''}` : NEW + to);
})();
