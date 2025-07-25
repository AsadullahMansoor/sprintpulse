import { requireAuth } from '../auth/session.js';
import { assertProjectMember } from '../services/access.js';
import { recordActivity } from '../services/activity.js';
import { notFound } from '../utils/errors.js';
import { sendJson } from '../utils/http.js';
import { createId, nowIso } from '../utils/id.js';
import { optionalString, requireNumber } from '../utils/validate.js';

/**
 * Register task time logging endpoints.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore, events?: { publish: Function } }} deps
 */
export function registerTimeLogRoutes(router, { store, events }) {
  router.post('/api/tasks/:taskId/timelogs', requireAuth, async (ctx) => {
    const durationSeconds = requireNumber(ctx.body.durationSeconds, 'durationSeconds', {
      min: 60,
      max: 86_400
    });
    const note = optionalString(ctx.body.note, 'note', 300);

    const { log, projectId } = await store.transaction((draft) => {
      const task = draft.tasks.find((t) => t.id === ctx.params.taskId);
      if (!task) {
        throw notFound('Task not found');
      }
      assertProjectMember(draft, task.projectId, ctx.user.id);

      const startedAt = optionalString(ctx.body.startedAt, 'startedAt', 40) || nowIso();
      const created = {
        id: createId('log'),
        taskId: task.id,
        projectId: task.projectId,
        userId: ctx.user.id,
        userName: ctx.user.name,
        durationSeconds: Math.round(durationSeconds),
        note,
        startedAt,
        createdAt: nowIso()
      };
      draft.timeLogs.push(created);

      const mins = Math.round(created.durationSeconds / 60);
      recordActivity(draft, {
        projectId: task.projectId,
        taskId: task.id,
        actorId: ctx.user.id,
        action: 'timelog.added',
        summary: `${ctx.user.name} logged ${mins}m on ${task.code}`
      });

      return { log: created, projectId: task.projectId };
    });

    events?.publish(projectId, 'timelog.created', { taskId: log.taskId, log });
    sendJson(ctx.res, 201, { timeLog: log });
  });
}
