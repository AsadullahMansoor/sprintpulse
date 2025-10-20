import { AppError } from './utils/errors.js';
import { readJsonBody, sendJson } from './utils/http.js';

/**
 * Sliding-window in-memory rate limiter keyed by client IP for API routes.
 * @param {{ windowMs: number, max: number }} opts
 */
export function rateLimitMiddleware({ windowMs = 60_000, max = 180 } = {}) {
  /** @type {Map<string, number[]>} */
  const buckets = new Map();

  return async (ctx, next) => {
    if (!ctx.pathname.startsWith('/api/')) {
      await next();
      return;
    }

    const ip = ctx.req.socket?.remoteAddress ?? 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (buckets.get(ip) ?? []).filter((t) => t > cutoff);

    if (timestamps.length >= max) {
      ctx.res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      throw new AppError(429, 'Too many requests, please slow down', 'RATE_LIMITED');
    }

    timestamps.push(now);
    buckets.set(ip, timestamps);
    await next();
  };
}

/**
 * Set baseline security headers on every response.
 */
export function securityHeadersMiddleware() {
  return async (ctx, next) => {
    ctx.res.setHeader('X-Content-Type-Options', 'nosniff');
    ctx.res.setHeader('X-Frame-Options', 'DENY');
    ctx.res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    ctx.res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
    );
    await next();
  };
}

/**
 * Log completed HTTP requests with status and latency.
 * @param {ReturnType<import('./logger.js').createLogger>} logger
 */
export function requestLoggerMiddleware(logger) {
  return async (ctx, next) => {
    const startedAt = Date.now();
    try {
      await next();
    } finally {
      logger.info('http_request', {
        method: ctx.method,
        path: ctx.pathname,
        status: ctx.res.statusCode,
        durationMs: Date.now() - startedAt
      });
    }
  };
}

/**
 * Parse JSON bodies for mutating API methods.
 */
export function jsonBodyMiddleware() {
  return async (ctx, next) => {
    const needsBody = ctx.method === 'POST' || ctx.method === 'PUT' || ctx.method === 'PATCH';
    if (needsBody && ctx.pathname.startsWith('/api/')) {
      const contentType = ctx.req.headers['content-type'] ?? '';
      if (!contentType || contentType.includes('application/json')) {
        ctx.body = await readJsonBody(ctx.req);
      } else {
        ctx.body = {};
      }
    } else {
      ctx.body = {};
    }
    await next();
  };
}

/**
 * Catch thrown AppError or unexpected failures and format clean JSON error responses.
 * @param {ReturnType<import('./logger.js').createLogger>} logger
 */
export function errorHandlerMiddleware(logger) {
  return async (ctx, next) => {
    try {
      await next();
    } catch (err) {
      if (ctx.res.headersSent) {
        ctx.res.end();
        return;
      }
      if (err instanceof AppError) {
        sendJson(ctx.res, err.status, {
          error: {
            code: err.code,
            message: err.message,
            ...(err.details ? { details: err.details } : {})
          }
        });
        return;
      }
      logger.error('unhandled_error', {
        message: err?.message ?? 'Unknown error',
        stack: err?.stack
      });
      sendJson(ctx.res, 500, {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected internal error occurred'
        }
      });
    }
  };
}
