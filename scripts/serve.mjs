import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const useDist = process.argv.includes('--dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp',
};

export async function startServer(port = 4173) {
  const server = createServer(async (request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const source = !useDist && pathname.startsWith('/src/');
      const base = resolve(root, useDist ? 'dist' : source ? 'src' : 'public');
      const requested = source ? pathname.slice(5) : pathname.slice(1) || 'index.html';
      const file = resolve(base, requested);
      const fromBase = relative(base, file);
      const type = types[extname(file)];
      if (fromBase === '..' || fromBase.startsWith('..' + sep) || !type) {
        response.writeHead(404).end();
        return;
      }
      const content = await readFile(file);
      response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' })
        .end(request.method === 'HEAD' ? undefined : content);
    } catch {
      response.writeHead(404).end();
    }
  });
  return new Promise((resolveServer, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolveServer(server));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await startServer(process.env.PORT ? Number(process.env.PORT) : 4173);
  console.log(`校集已启动 http://127.0.0.1:${server.address().port}/`);
}
