import { requireAuth } from '../auth/session.js';
import { assertProjectMember } from '../services/access.js';
import { recordActivity } from '../services/activity.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { sendJson } from '../utils/http.js';
import { createId, nowIso } from '../utils/id.js';
import { optionalString, requireString } from '../utils/validate.js';

function hydrateSprint(sprint, state) {
  const sprintTasks = state.tasks.filter((t) => t.sprintId === sprint.id);
  const totalPoints = sprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
  const completedPoints = sprintTasks
    .filter((t) => t.status === 'done')
    .reduce((sum, t) => sum + (t.storyPoints || 0), 0);

  return {
    ...sprint,
    metrics: {
      totalTasks: sprintTasks.length,
      completedTasks: sprintTasks.filter((t) => t.status === 'done').length,
      totalPoints,
      completedPoints
    }
  };
}

function optionalDate(value, field) {
  const date = optionalString(value, field, 10);
  if (!date) {
    return null;
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw badRequest(`${field} must be a valid date in YYYY-MM-DD format`);
  }
  return date;
}

/**
 * Register sprint lifecycle routes for a project.
 * @param {import('../router.js').Router} router
 * @param {{ store: import('../db/store.js').JsonStore, events?: { publish: Function } }} deps
 */
export function registerSprintRoutes(router, { store, events }) {
  router.get('/api/projects/:projectId/sprints', requireAuth, async (ctx) => {
    const state = await store.getState();
    assertProjectMember(state, ctx.params.projectId, ctx.user.id);
    const sprints = state.sprints
      .filter((s) => s.projectId === ctx.params.projectId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((s) => hydrateSprint(s, state));
    sendJson(ctx.res, 200, { sprints });
  });

  router.post('/api/projects/:projectId/sprints', requireAuth, async (ctx) => {
    const name = requireString(ctx.body.name, 'name', { min: 2, max: 80 });
    const goal = optionalString(ctx.body.goal, 'goal', 400);
    const startDate = optionalDate(ctx.body.startDate, 'startDate');
    const endDate = optionalDate(ctx.body.endDate, 'endDate');
    if (startDate && endDate && startDate > endDate) {
      throw badRequest('startDate must be on or before endDate');
    }

    const sprint = await store.transaction((draft) => {
      assertProjectMember(draft, ctx.params.projectId, ctx.user.id);
      const created = {
        id: createId('spr'),
        projectId: ctx.params.projectId,
        name,
        goal,
        status: 'planned',
        startDate,
        endDate,
        startedAt: null,
        completedAt: null,
        createdAt: nowIso()
      };
      draft.sprints.push(created);
      recordActivity(draft, {
        projectId: created.projectId,
        actorId: ctx.user.id,
        action: 'sprint.created',
        summary: `${ctx.user.name} created sprint ${created.name}`
      });
      return hydrateSprint(created, draft);
    });

    events?.publish(sprint.projectId, 'sprint.updated', { sprint });
    sendJson(ctx.res, 201, { sprint });
  });

  router.post('/api/sprints/:id/start', requireAuth, async (ctx) => {
    const sprint = await store.transaction((draft) => {
      const target = draft.sprints.find((s) => s.id === ctx.params.id);
      if (!target) {
        throw notFound('Sprint not found');
      }
      assertProjectMember(draft, target.projectId, ctx.user.id);
      if (target.status !== 'planned') {
        throw conflict('Only planned sprints can be started');
      }
      const alreadyActive = draft.sprints.find(
        (s) => s.projectId === target.projectId && s.status === 'active'
      );
      if (alreadyActive) {
        throw conflict(`Sprint "${alreadyActive.name}" is already active`);
      }

      target.status = 'active';
      target.startedAt = nowIso();
      if (!target.startDate) {
        target.startDate = target.startedAt.slice(0, 10);
      }
      if (!target.endDate) {
        const twoWeeks = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
        target.endDate = twoWeeks.toISOString().slice(0, 10);
      }

      recordActivity(draft, {
        projectId: target.projectId,
        actorId: ctx.user.id,
        action: 'sprint.started',
        summary: `${ctx.user.name} started sprint ${target.name}`
      });
      return hydrateSprint(target, draft);
    });

    events?.publish(sprint.projectId, 'sprint.updated', { sprint });
    sendJson(ctx.res, 200, { sprint });
  });

  router.post('/api/sprints/:id/complete', requireAuth, async (ctx) => {
    const moveIncompleteToBacklog = ctx.body.moveIncompleteToBacklog !== false;

    const sprint = await store.transaction((draft) => {
      const target = draft.sprints.find((s) => s.id === ctx.params.id);
      if (!target) {
        throw notFound('Sprint not found');
      }
      assertProjectMember(draft, target.projectId, ctx.user.id);
      if (target.status !== 'active') {
        throw conflict('Only an active sprint can be completed');
      }

      target.status = 'completed';
      target.completedAt = nowIso();

      if (moveIncompleteToBacklog) {
        for (const task of draft.tasks) {
          if (task.sprintId === target.id && task.status !== 'done') {
            task.sprintId = null;
            task.updatedAt = nowIso();
          }
        }
      }

      recordActivity(draft, {
        projectId: target.projectId,
        actorId: ctx.user.id,
        action: 'sprint.completed',
        summary: `${ctx.user.name} completed sprint ${target.name}`
      });
      return hydrateSprint(target, draft);
    });

    events?.publish(sprint.projectId, 'sprint.updated', { sprint });
    sendJson(ctx.res, 200, { sprint });
  });
}
