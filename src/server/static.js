import fs from 'node:fs/promises';
import path from 'node:path';
import { sendJson } from './utils/http.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

/**
 * Serve static files from `publicDir`, falling back to `index.html` for client-side routes.
 * @param {string} publicDir
 */
export function createStaticHandler(publicDir) {
  const resolvedRoot = path.resolve(publicDir);

  return async function serveStatic(ctx) {
    if (ctx.pathname.startsWith('/api/')) {
      sendJson(ctx.res, 404, {
        error: { code: 'NOT_FOUND', message: `No route for ${ctx.method} ${ctx.pathname}` }
      });
      return;
    }

    if (ctx.method !== 'GET' && ctx.method !== 'HEAD') {
      sendJson(ctx.res, 405, {
        error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' }
      });
      return;
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(ctx.pathname);
    } catch {
      sendJson(ctx.res, 400, { error: { code: 'BAD_REQUEST', message: 'Malformed URL path' } });
      return;
    }

    if (decodedPath.includes('..') || decodedPath.includes('\0')) {
      sendJson(ctx.res, 403, { error: { code: 'FORBIDDEN', message: 'Access denied' } });
      return;
    }

    const reqPath = decodedPath === '/' ? '/index.html' : decodedPath;
    const candidate = path.resolve(resolvedRoot, `.${reqPath}`);

    // Prevent path traversal outside publicDir
    if (!candidate.startsWith(resolvedRoot + path.sep) && candidate !== resolvedRoot) {
      sendJson(ctx.res, 403, { error: { code: 'FORBIDDEN', message: 'Access denied' } });
      return;
    }

    let filePath = candidate;
    let stat = await safeStat(filePath);
    if (!stat || stat.isDirectory()) {
      filePath = path.join(resolvedRoot, 'index.html');
      stat = await safeStat(filePath);
    }

    if (!stat) {
      sendJson(ctx.res, 404, { error: { code: 'NOT_FOUND', message: 'Asset not found' } });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] ?? 'application/octet-stream';
    const etag = `"${stat.size}-${Math.floor(stat.mtimeMs)}"`;

    if (ctx.req.headers['if-none-match'] === etag) {
      ctx.res.writeHead(304);
      ctx.res.end();
      return;
    }

    const content = await fs.readFile(filePath);
    ctx.res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': content.length,
      ETag: etag,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    if (ctx.method === 'HEAD') {
      ctx.res.end();
      return;
    }
    ctx.res.end(content);
  };
}

async function safeStat(target) {
  try {
    return await fs.stat(target);
  } catch {
    return null;
  }
}
