// A tiny static server: node tools/serve.mjs [port]. Any static server works too.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg',
};

export function serve(port = 0) {
  return new Promise((done) => {
    const s = createServer(async (req, res) => {
      try {
        const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let file = normalize(join(root, path));
        if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
        const st = await stat(file).catch(() => null);
        if (st && st.isDirectory()) file = join(file, 'index.html');
        const body = await readFile(file);
        res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
        res.end(body);
      } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
    }).listen(port, '127.0.0.1', () => done(s));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await serve(Number(process.env.PORT || process.argv[2] || 8160));
  console.log(`The Sieve at http://localhost:${s.address().port}`);
}
