import crypto from 'node:crypto';
import { parseCookies } from '../utils/http.js';
import { unauthorized } from '../utils/errors.js';

export const SESSION_COOKIE = 'sp_session';

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

/**
 * Sign a session payload using HMAC-SHA256.
 * @param {{ userId: string, exp: number }} payload
 * @param {string} secret
 */
export function signSessionToken(payload, secret) {
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

/**
 * Verify and decode an HMAC-SHA256 signed session token.
 * @param {string} token
 * @param {string} secret
 * @returns {{ userId: string, exp: number } | null}
 */
export function verifySessionToken(token, secret) {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const dot = token.indexOf('.');
  if (dot <= 0) {
    return null;
  }
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(body));
    if (!decoded?.userId || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Extract session token from Authorization Bearer header or HttpOnly cookie.
 * @param {import('node:http').IncomingMessage} req
 */
export function extractTokenFromRequest(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] ?? null;
}

/**
 * Format Set-Cookie header value for session lifecycle.
 * @param {string} token
 * @param {number} maxAgeSeconds
 */
export function buildSessionCookie(token, maxAgeSeconds) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

/**
 * Middleware that populates `ctx.user` when a valid session exists.
 * @param {{ store: import('../db/store.js').JsonStore, config: { sessionSecret: string } }} deps
 */
export function attachSessionMiddleware({ store, config }) {
  return async (ctx, next) => {
    const token = extractTokenFromRequest(ctx.req);
    ctx.user = null;
    if (token) {
      const verified = verifySessionToken(token, config.sessionSecret);
      if (verified) {
        const state = await store.getState();
        const user = state.users.find((u) => u.id === verified.userId);
        if (user) {
          ctx.user = sanitizeUser(user);
        }
      }
    }
    await next();
  };
}

/**
 * Route guard requiring an authenticated user on `ctx.user`.
 */
export async function requireAuth(ctx, next) {
  if (!ctx.user) {
    throw unauthorized('Please sign in to continue');
  }
  await next();
}

/**
 * Strip sensitive credential fields before returning user objects to clients.
 * @param {Record<string, any>} user
 */
export function sanitizeUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}
