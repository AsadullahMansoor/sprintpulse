import { badRequest } from './errors.js';

const MAX_JSON_BYTES = 1024 * 1024; // 1 MiB

/**
 * Send a JSON response with proper headers.
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} payload
 * @param {Record<string, string | string[]>} [extraHeaders]
 */
export function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

/**
 * Parse a request body as JSON up to MAX_JSON_BYTES.
 * @param {import('node:http').IncomingMessage} req
 */
export function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_JSON_BYTES) {
        req.destroy();
        reject(badRequest('Request body exceeds 1 MiB limit'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(badRequest('JSON payload must be an object'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(badRequest('Malformed JSON payload'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

/**
 * Parse the Cookie header into a key/value map.
 * @param {string | undefined} header
 */
export function parseCookies(header) {
  const cookies = {};
  if (!header) {
    return cookies;
  }
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}
