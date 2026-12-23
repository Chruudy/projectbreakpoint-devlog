// @ts-check
// Serves _site/ on http://localhost:4173 for checking a build before it is published.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '_site');
const port = Number(process.env.PORT ?? 4173);
const TYPES = /** @type {Record<string, string>} */ ({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
});

/**
 * Maps a request path to a file inside _site, or null if it would leave it.
 * @param {string} urlPath
 */
function toFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const path = resolve(root, normalize(`.${decoded.endsWith('/') ? `${decoded}index.html` : decoded}`));
  return path === root || path.startsWith(root + sep) ? path : null;
}

createServer(async (req, res) => {
  const file = toFile(req.url ?? '/');
  try {
    if (!file) throw new Error('outside');
    const found = (await stat(file)).isDirectory() ? join(file, 'index.html') : file;
    const body = await readFile(found);
    res.writeHead(200, { 'content-type': TYPES[extname(found).toLowerCase()] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}).listen(port, () => console.log(`Serving _site/ on http://localhost:${port}/`));
