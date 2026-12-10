/** Serve a built copy of the game on this computer, with nothing to install.
 *
 *   node serve.mjs [folder] [port]        (as shipped beside a build)
 *   npm run serve -- dist 8081     (from engine/)
 *
 * The build is ordinary static files, but a browser will not run it from a
 * file:// address, so it needs a local web server. This is the smallest one.
 * It listens on this machine only.
 */
import {createServer} from 'node:http';
import {createReadStream, existsSync, statSync} from 'node:fs';
import {extname, join, normalize, resolve} from 'node:path';

const here = import.meta.dirname;
const folder = resolve(process.argv[2] ?? (existsSync(join(here, 'index.html')) ? here : join(here, '../dist')));
const port = Number(process.argv[3] ?? 8080);
if (!existsSync(join(folder, 'index.html'))) { console.error(`No index.html in ${folder}. Build first: npm run build`); process.exit(1); }
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webm': 'video/webm', '.mp4': 'video/mp4', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff'};

createServer((request, response) => {
  let path;
  try { path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)); } catch { response.writeHead(400).end(); return; }
  let file = join(folder, path);
  // Never serve anything outside the build folder.
  if (!file.startsWith(folder)) { response.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { response.writeHead(404, {'content-type': 'text/plain'}).end('Not found'); return; }
  const size = statSync(file).size;
  const headers = {'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes'};
  // Video elements ask for byte ranges.
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
  if (range) {
    const start = range[1] ? Number(range[1]) : Math.max(size - Number(range[2]), 0);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) { response.writeHead(416, {'content-range': `bytes */${size}`}).end(); return; }
    response.writeHead(206, {...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1});
    createReadStream(file, {start, end}).pipe(response);
  } else {
    response.writeHead(200, {...headers, 'content-length': size});
    createReadStream(file).pipe(response);
  }
}).listen(port, '127.0.0.1', () => console.log(`Storybook Game is at http://localhost:${port}/   (serving ${folder}; Ctrl+C to stop)`));
