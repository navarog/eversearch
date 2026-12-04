// A static file server that behaves like GitHub Pages for a project site:
// files live under the base path, a folder answers with its index.html, a
// folder without the trailing slash redirects, anything unknown gets 404.html
// with status 404, and text is sent gzipped to a browser that accepts it.
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

/** What GitHub Pages compresses: text, not pictures or fonts. */
const TEXT = /^(text\/|image\/svg|application\/(json|xml|manifest\+json))/;

export function startServer({ dir, basePath, port, host = '127.0.0.1' }) {
  const rootDir = path.resolve(dir);
  const send = (request, response, status, file) => {
    const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Cache-Control': 'max-age=600' };
    if (TEXT.test(type) && /\bgzip\b/.test(String(request.headers['accept-encoding'] ?? ''))) {
      const body = gzipSync(readFileSync(file));
      response.writeHead(status, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': body.length, Vary: 'Accept-Encoding' });
      return response.end(body);
    }
    response.writeHead(status, { ...headers, 'Content-Length': statSync(file).size });
    createReadStream(file).pipe(response);
  };
  const notFound = (request, response) => {
    const page = path.join(rootDir, '404.html');
    if (existsSync(page)) return send(request, response, 404, page);
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('404 Not Found\n');
  };

  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return notFound(request, response);
    }
    if (pathname === '/' && basePath !== '/') {
      response.writeHead(302, { Location: basePath });
      return response.end();
    }
    if (`${pathname}/` === basePath) {
      response.writeHead(301, { Location: basePath + url.search });
      return response.end();
    }
    if (!pathname.startsWith(basePath)) return notFound(request, response);

    const file = path.join(rootDir, pathname.slice(basePath.length));
    if (file !== rootDir && !file.startsWith(rootDir + path.sep)) return notFound(request, response);
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!pathname.endsWith('/')) {
        response.writeHead(301, { Location: `${url.pathname}/${url.search}` });
        return response.end();
      }
      const index = path.join(file, 'index.html');
      return existsSync(index) ? send(request, response, 200, index) : notFound(request, response);
    }
    if (existsSync(file) && !pathname.endsWith('/')) return send(request, response, 200, file);
    return notFound(request, response);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}
