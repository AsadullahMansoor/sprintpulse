import http from 'node:http';
import { URL } from 'node:url';
import { attachSessionMiddleware } from './auth/session.js';
import { loadConfig } from './config.js';
import { JsonStore } from './db/store.js';
import { EventBroker, registerEventRoutes } from './events/sse.js';
import { createLogger } from './logger.js';
import {
  errorHandlerMiddleware,
  jsonBodyMiddleware,
  rateLimitMiddleware,
  requestLoggerMiddleware,
  securityHeadersMiddleware
} from './middleware.js';
import { registerAnalyticsRoutes } from './routes/analytics.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerCommentRoutes } from './routes/comments.js';
import { registerProjectRoutes } from './routes/projects.js';
import { registerSprintRoutes } from './routes/sprints.js';
import { registerTaskRoutes } from './routes/tasks.js';
import { registerTimeLogRoutes } from './routes/timelogs.js';
import { Router } from './router.js';
import { createStaticHandler } from './static.js';
import { sendJson } from './utils/http.js';

/**
 * Create and configure the HTTP application instance.
 * @param {{ config?: ReturnType<typeof loadConfig> }} [opts]
 */
export async function createApp(opts = {}) {
  const config = opts.config ?? loadConfig();
  const logger = createLogger(config.logLevel);
  const store = new JsonStore(config.dbPath);
  await store.init();
  const events = new EventBroker();

  const router = new Router();
  router.use(errorHandlerMiddleware(logger));
  router.use(securityHeadersMiddleware());
  router.use(rateLimitMiddleware({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitMax
  }));
  router.use(requestLoggerMiddleware(logger));
  router.use(jsonBodyMiddleware());
  router.use(attachSessionMiddleware({ store, config }));

  router.get('/api/health', async (ctx) => {
    sendJson(ctx.res, 200, { status: 'ok', uptime: process.uptime() });
  });

  const deps = { store, config, logger, events };
  registerAuthRoutes(router, deps);
  registerProjectRoutes(router, deps);
  registerSprintRoutes(router, deps);
  registerTaskRoutes(router, deps);
  registerCommentRoutes(router, deps);
  registerTimeLogRoutes(router, deps);
  registerAnalyticsRoutes(router, deps);
  registerEventRoutes(router, deps);

  const serveStatic = createStaticHandler(config.publicDir);

  const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const ctx = {
      req,
      res,
      method: (req.method ?? 'GET').toUpperCase(),
      pathname: parsedUrl.pathname,
      query: parsedUrl.searchParams,
      params: {},
      body: {},
      user: null
    };

    await router.dispatch(ctx, () => serveStatic(ctx));
  });

  server.on('close', () => {
    events.closeAll();
  });

  return { server, store, config, logger, router, events };
}
