import { requireAuth } from '../auth/session.js';
import { assertProjectMember } from '../services/access.js';
import { computeProjectAnalytics } from '../services/analytics.js';
import { sendJson } from '../utils/http.js';

/**
 * Register project analytics endpoints.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore }} deps
 */
export function registerAnalyticsRoutes(router, { store }) {
  router.get('/api/projects/:projectId/analytics', requireAuth, async (ctx) => {
    const state = await store.getState();
    const { project } = assertProjectMember(state, ctx.params.projectId, ctx.user.id);
    const analytics = computeProjectAnalytics(state, project);
    sendJson(ctx.res, 200, { analytics });
  });
}
