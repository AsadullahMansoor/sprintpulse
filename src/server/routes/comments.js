import { requireAuth } from '../auth/session.js';
import { assertProjectMember } from '../services/access.js';
import { recordActivity } from '../services/activity.js';
import { forbidden, notFound } from '../utils/errors.js';
import { sendJson } from '../utils/http.js';
import { createId, nowIso } from '../utils/id.js';
import { requireString } from '../utils/validate.js';

/**
 * Register task comment endpoints.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore, events?: { publish: Function } }} deps
 */
export function registerCommentRoutes(router, { store, events }) {
  router.post('/api/tasks/:taskId/comments', requireAuth, async (ctx) => {
    const body = requireString(ctx.body.body, 'body', { min: 1, max: 2000 });

    const { comment, projectId } = await store.transaction((draft) => {
      const task = draft.tasks.find((t) => t.id === ctx.params.taskId);
      if (!task) {
        throw notFound('Task not found');
      }
      assertProjectMember(draft, task.projectId, ctx.user.id);

      const created = {
        id: createId('cmt'),
        taskId: task.id,
        projectId: task.projectId,
        authorId: ctx.user.id,
        body,
        createdAt: nowIso()
      };
      draft.comments.push(created);
      recordActivity(draft, {
        projectId: task.projectId,
        taskId: task.id,
        actorId: ctx.user.id,
        action: 'comment.added',
        summary: `${ctx.user.name} commented on ${task.code}`
      });

      return {
        projectId: task.projectId,
        comment: {
          ...created,
          authorName: ctx.user.name,
          authorColor: ctx.user.avatarColor
        }
      };
    });

    events?.publish(projectId, 'comment.created', { taskId: comment.taskId, comment });
    sendJson(ctx.res, 201, { comment });
  });

  router.delete('/api/comments/:id', requireAuth, async (ctx) => {
    const removed = await store.transaction((draft) => {
      const idx = draft.comments.findIndex((c) => c.id === ctx.params.id);
      if (idx === -1) {
        throw notFound('Comment not found');
      }
      const comment = draft.comments[idx];
      const { membership } = assertProjectMember(draft, comment.projectId, ctx.user.id);
      if (comment.authorId !== ctx.user.id && membership.role !== 'admin') {
        throw forbidden('You can only delete your own comments');
      }
      draft.comments.splice(idx, 1);
      return comment;
    });

    events?.publish(removed.projectId, 'comment.deleted', {
      taskId: removed.taskId,
      commentId: removed.id
    });
    sendJson(ctx.res, 200, { deleted: true });
  });
}
