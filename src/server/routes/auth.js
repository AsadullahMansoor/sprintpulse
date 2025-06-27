import { hashPassword, verifyPassword } from '../auth/crypto.js';
import {
  buildSessionCookie,
  requireAuth,
  sanitizeUser,
  SESSION_COOKIE,
  signSessionToken
} from '../auth/session.js';
import { conflict, unauthorized } from '../utils/errors.js';
import { sendJson } from '../utils/http.js';
import { createId, nowIso } from '../utils/id.js';
import { optionalString, requireEmail, requireString } from '../utils/validate.js';

const AVATAR_COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#e11d48', '#0284c7'];

/**
 * Register authentication endpoints on the router.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore, config: ReturnType<import('../config.js').loadConfig> }} deps
 */
export function registerAuthRoutes(router, { store, config }) {
  const maxAgeSec = Math.floor(config.sessionTtlMs / 1000);

  router.post('/api/auth/register', async (ctx) => {
    const name = requireString(ctx.body.name, 'name', { min: 2, max: 80 });
    const email = requireEmail(ctx.body.email);
    const password = requireString(ctx.body.password, 'password', { min: 6, max: 128 });
    const roleTitle = optionalString(ctx.body.title, 'title', 80) || 'Software Engineer';

    const user = await store.transaction((draft) => {
      if (draft.users.some((u) => u.email === email)) {
        throw conflict('An account with this email already exists');
      }
      const created = {
        id: createId('usr'),
        name,
        email,
        title: roleTitle,
        avatarColor: AVATAR_COLORS[draft.users.length % AVATAR_COLORS.length],
        passwordHash: hashPassword(password),
        createdAt: nowIso()
      };
      draft.users.push(created);
      return sanitizeUser(created);
    });

    const token = signSessionToken(
      { userId: user.id, exp: Date.now() + config.sessionTtlMs },
      config.sessionSecret
    );

    sendJson(
      ctx.res,
      201,
      { user, token },
      { 'Set-Cookie': buildSessionCookie(token, maxAgeSec) }
    );
  });

  router.post('/api/auth/login', async (ctx) => {
    const email = requireEmail(ctx.body.email);
    const password = requireString(ctx.body.password, 'password', { min: 1, max: 128 });

    const state = await store.getState();
    const user = state.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw unauthorized('Invalid email or password');
    }

    const token = signSessionToken(
      { userId: user.id, exp: Date.now() + config.sessionTtlMs },
      config.sessionSecret
    );

    sendJson(
      ctx.res,
      200,
      { user: sanitizeUser(user), token },
      { 'Set-Cookie': buildSessionCookie(token, maxAgeSec) }
    );
  });

  router.post('/api/auth/logout', async (ctx) => {
    sendJson(
      ctx.res,
      200,
      { ok: true },
      { 'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` }
    );
  });

  router.get('/api/auth/me', requireAuth, async (ctx) => {
    sendJson(ctx.res, 200, { user: ctx.user });
  });

  router.patch('/api/auth/me', requireAuth, async (ctx) => {
    const name = ctx.body.name !== undefined
      ? requireString(ctx.body.name, 'name', { min: 2, max: 80 })
      : null;
    const title = ctx.body.title !== undefined
      ? requireString(ctx.body.title, 'title', { min: 2, max: 80 })
      : null;

    const updated = await store.transaction((draft) => {
      const target = draft.users.find((u) => u.id === ctx.user.id);
      if (name) {
        target.name = name;
      }
      if (title) {
        target.title = title;
      }
      return sanitizeUser(target);
    });

    sendJson(ctx.res, 200, { user: updated });
  });
}
