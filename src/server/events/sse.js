import { requireAuth } from '../auth/session.js';
import { assertProjectMember } from '../services/access.js';

/**
 * Manage Server-Sent Events (SSE) subscriptions scoped by projectId.
 */
export class EventBroker {
  constructor() {
    /** @type {Map<string, Set<import('node:http').ServerResponse>>} */
    this.channels = new Map();
    this.heartbeat = setInterval(() => {
      for (const clients of this.channels.values()) {
        for (const res of clients) {
          if (!res.writableEnded) {
            res.write(': keepalive\n\n');
          }
        }
      }
    }, 25_000);
    this.heartbeat.unref();
  }

  /**
   * Subscribe an HTTP response stream to a project's live events.
   * @param {string} projectId
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   */
  subscribe(projectId, req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ projectId })}\n\n`);

    let set = this.channels.get(projectId);
    if (!set) {
      set = new Set();
      this.channels.set(projectId, set);
    }
    set.add(res);

    req.on('close', () => {
      set.delete(res);
      if (set.size === 0) {
        this.channels.delete(projectId);
      }
    });
  }

  /**
   * Broadcast an event payload to all clients subscribed to a project.
   * @param {string} projectId
   * @param {string} eventName
   * @param {unknown} data
   */
  publish(projectId, eventName, data) {
    const clients = this.channels.get(projectId);
    if (!clients || clients.size === 0) {
      return;
    }
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) {
      if (res.writableEnded) {
        clients.delete(res);
        continue;
      }
      res.write(frame);
    }
  }

  /**
   * Close all active SSE streams and stop heartbeat timer.
   */
  closeAll() {
    clearInterval(this.heartbeat);
    for (const clients of this.channels.values()) {
      for (const res of clients) {
        if (!res.writableEnded) {
          res.end();
        }
      }
      clients.clear();
    }
    this.channels.clear();
  }
}

/**
 * Register SSE subscription endpoint.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore, events: EventBroker }} deps
 */
export function registerEventRoutes(router, { store, events }) {
  router.get('/api/projects/:projectId/events', requireAuth, async (ctx) => {
    const state = await store.getState();
    assertProjectMember(state, ctx.params.projectId, ctx.user.id);
    events.subscribe(ctx.params.projectId, ctx.req, ctx.res);
  });
}
